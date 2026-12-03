import { Injectable, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MovieApi, SearchParams, abortableDelay } from '../api/movie-api';
import { ApiError, MediaType, MovieDetail, MovieSummary, SearchResult } from '../api/movie.models';
import { ALL_THEMES } from '../showcase/collections';
import { Feed, pageSize } from './full-pages';
import { PosterCheck } from './poster-check';

const DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;
/** About this many titles on a page of search results; browsing by type or year shows more. */
const SEARCH_PAGE = 10;
const BROWSE_PAGE = 30;
/**
 * A search is read as a whole: every page the API has (it stops at 100, the server's
 * limit). Only then is the number above the grid real ("Pagina 2 van 46") and does it stay as
 * it is; reading on later would mean guessing first and correcting afterwards. The first page
 * is shown as soon as it is certain, the number of pages when everything is read.
 *
 * It is also what a search can cost at OMDb: one request per API page for a title (a specific
 * title a few, "batman" 66, the broadest words 100), four per API page when browsing by type
 * or year. Browsing has no natural end (OMDb has no list of "all films": the server searches
 * 20 common title words, see its discover.ts), so it is kept to ten API pages: every group of
 * words twice, 40 requests, about 14 pages of titles. After that the answers come from the
 * caches: this session, the server, and on Vercel the CDN for a day.
 */
const SEARCH_API_PAGES = 100;
const BROWSE_API_PAGES = 10;
/**
 * A search with more API pages than BROAD_FROM still to read is a broad one. It is read in
 * two steps, so it neither keeps you waiting nor costs much while you are still typing:
 *
 * 1. its first NEAR_PAGES API pages at once. Titles drop out on the way (no poster, or one
 *    that no longer exists), so one API page rarely fills a page of the grid; these few do,
 *    and that page is shown as soon as it is certain.
 * 2. the rest, for the real number of pages, only after BROAD_WAIT_MS: if the typing goes on,
 *    the many requests of a half-typed word ("ba", "bat": up to 100 each) are never sent.
 */
const BROAD_FROM = 10;
const NEAR_PAGES = 5;
const BROAD_WAIT_MS = 600;
/** Searches whose results are kept, so going back to one costs no request. */
const FEED_LIMIT = 20;
/** A load never asks for more rounds of API pages than this (a safety net, not a limit). */
const MAX_ROUNDS = 8;

/** What the search loader works from: the search itself, the page, and how to cut it. */
interface PageParams {
  query: string;
  type: MediaType;
  year: string;
  page: number;
  size: number;
  hidden: ReadonlySet<string>;
}

/** A full page of results, with the search and the page size it belongs to. */
interface ResultPage extends SearchResult {
  terms: string;
  size: number;
  partial: boolean;
}

/**
 * All search state lives here as signals. It is provided in root, so the query,
 * filters and results survive navigating to a detail page and back.
 */
@Injectable({ providedIn: 'root' })
export class SearchStore {
  private readonly api = inject(MovieApi);

  // ── user input ──────────────────────────────────────────────
  readonly query = signal('');
  readonly type = signal<MediaType>('');
  readonly year = signal('');
  /** Selected theme (collection id) from the type dropdown; '' = none. */
  readonly theme = signal('');

  /** The selected theme's collection, if any. */
  readonly themeCollection = computed(() => ALL_THEMES.find((t) => t.id === this.theme()));

  private readonly trimmedQuery = computed(() => this.query().trim());
  /** The year filter, only when it is a complete 4-digit year. */
  readonly validYear = computed(() => (/^\d{4}$/.test(this.year()) ? this.year() : ''));

  /** The search and its filters as one key: results belong to exactly one of these. */
  private readonly terms = computed(() => {
    const query = this.mode() === 'search' ? this.trimmedQuery() : '';
    return termsKey(query, this.type(), this.validYear());
  });

  /** Back to page 1 whenever the query or a filter changes. */
  readonly page = linkedSignal({
    source: () => [this.trimmedQuery(), this.type(), this.validYear(), this.theme()] as const,
    computation: () => 1,
    equal: () => false,
  });

  readonly tooShort = computed(() => {
    const q = this.trimmedQuery();
    return q.length > 0 && q.length < MIN_QUERY_LENGTH;
  });

  readonly hasFilters = computed(
    () => !!this.type() || !!this.validYear() || !!this.themeCollection(),
  );

  /**
   * - `theme`: a theme is chosen: its titles, narrowed by what you type and the year
   * - `search`: a title is typed (type/year narrow it down)
   * - `discover`: no title, but a type and/or year is set: browse by filter
   * - `home`: nothing set: show the curated rows
   */
  readonly mode = computed<'theme' | 'search' | 'discover' | 'home'>(() => {
    if (this.themeCollection()) return 'theme';
    const q = this.trimmedQuery();
    if (q.length >= MIN_QUERY_LENGTH) return 'search';
    if (q.length === 0 && this.hasFilters()) return 'discover';
    return 'home';
  });

  // ── full pages ──────────────────────────────────────────────
  /** How many posters stand on one row of the results grid (measured by the search page). */
  readonly columns = signal(2);

  /** Titles on one page: always whole rows of the grid, so no row ends half empty. */
  readonly pageSize = computed(() =>
    pageSize(this.columns(), this.mode() === 'discover' ? BROWSE_PAGE : SEARCH_PAGE),
  );

  /**
   * Titles whose poster did not load after all, although the check found it (rare): their
   * card is hidden, so they are left out of the pages.
   */
  private readonly hidden = signal<ReadonlySet<string>>(new Set());

  /** Finds the posters that no longer exist, before a search is shown (poster-check.ts). */
  private readonly posters = new PosterCheck();

  /** The results read so far, per search (see full-pages.ts). */
  private readonly feeds = new Map<string, Feed<MovieSummary>>();

  /**
   * The asked page of a search that is still being read, as soon as that page is certain:
   * it is shown at once, so a search with many results does not keep you waiting.
   */
  private readonly early = signal<ResultPage | undefined>(undefined);

  // ── async data ──────────────────────────────────────────────
  private lastTerms = '';

  /**
   * The search itself. Whenever `params` changes, Angular aborts the running
   * loader (via `abortSignal`) and starts a new one. The loader first waits
   * DEBOUNCE_MS, so fast typing aborts during the wait and sends no request.
   * Paging skips the wait, because a click should respond at once.
   * Without a title, the API's discover endpoint is used (see MovieApi).
   *
   * The API's own pages are not shown as they come. The whole search is read first (a few
   * API pages), titles whose poster is gone are left out, and the rest is cut into full
   * pages (full-pages.ts). So the first answer takes a little longer, and after that every
   * page of this search is there at once, with a number of pages that is right and stays.
   */
  readonly results = resource({
    params: (): PageParams | undefined => {
      const mode = this.mode();
      if (mode === 'home' || mode === 'theme') return undefined;
      const query = mode === 'search' ? this.trimmedQuery() : '';
      return {
        query,
        type: this.type(),
        year: this.validYear(),
        page: this.page(),
        size: this.pageSize(),
        hidden: this.hidden(),
      };
    },
    loader: async ({ params, abortSignal }): Promise<ResultPage> => {
      const { query, type, year, page, size, hidden } = params;
      const terms = termsKey(query, type, year);
      // No title means browsing by type or year.
      const feed = this.feedFor(terms, query ? SEARCH_API_PAGES : BROWSE_API_PAGES);
      const apiPage = (n: number): SearchParams => ({ query, type, year, page: n });
      const cut = (partial: boolean): ResultPage => ({
        ...feed.view(page, size, hidden),
        terms,
        size,
        partial,
      });
      // Read before: every page of this search is there at once.
      if (feed.ready) return cut(false);

      // Seen before? Answer at once. Paging also skips the wait.
      const mustAsk = !feed.done && !this.api.cachedSearch(apiPage(feed.pages + 1));
      if (mustAsk && terms !== this.lastTerms) await abortableDelay(DEBOUNCE_MS, abortSignal);
      this.lastTerms = terms;

      // The posters of what is read are checked while the reading goes on.
      const checks: Promise<void>[] = [];
      const inCheck = new Set<MovieSummary>();
      const offerEarly = () => {
        const certain = !abortSignal.aborted && !feed.ready && feed.firm(page * size, hidden);
        if (certain) this.early.set(cut(true));
      };
      const checkPosters = () => {
        const fresh = feed.unchecked().filter((title) => !inCheck.has(title));
        if (fresh.length === 0) return;
        for (const title of fresh) inCheck.add(title);
        const check = this.posters.missing(fresh, abortSignal).then((gone) => {
          feed.settle(fresh, gone);
          offerEarly();
        });
        check.catch(() => undefined); // a search that was called off; the await below reports it
        checks.push(check);
      };
      checkPosters();

      // Read it all: the first API page alone (it tells how many there are), then the rest
      // in large batches side by side. A broad search reads its first few pages before it
      // waits (see NEAR_PAGES), so the page that is asked for can be shown meanwhile.
      let waited = false;
      for (let round = 0; round < MAX_ROUNDS && !feed.done; round++) {
        const from = feed.pages + 1;
        const broad = from > 1 && feed.left > BROAD_FROM && !this.api.cachedSearch(apiPage(from));
        const near = broad && feed.pages < NEAR_PAGES;
        if (broad && !near && !waited) {
          // Once per load, and only here: set any earlier, a new search never waited at all.
          waited = true;
          await abortableDelay(BROAD_WAIT_MS, abortSignal);
        }

        const count = near ? NEAR_PAGES - feed.pages : feed.pagesToFetch();
        const numbers = Array.from({ length: count }, (_, i) => from + i);
        const answers = await Promise.allSettled(
          numbers.map((n) => this.api.search(apiPage(n), abortSignal)),
        );
        if (abortSignal.aborted) throw abortSignal.reason;
        answers.forEach((answer, i) => {
          const n = numbers[i]!;
          if (answer.status === 'fulfilled') feed.add(n, answer.value);
          // OMDb has a few broken records: one bad page in the middle is passed over. Any
          // other failure (the first page, no network, the daily limit) ends the search.
          else if (n > 1 && isBrokenPage(answer.reason)) feed.skip(n);
          else throw answer.reason;
        });
        checkPosters();
      }

      await Promise.all(checks);
      this.early.set(undefined);
      return cut(false);
    },
  });

  /**
   * All titles of the chosen theme. MovieApi caches details, so titles you saw in the
   * home rows come back at once. A title that fails to load is simply left out.
   */
  private readonly themeTitles = resource({
    params: () => this.themeCollection()?.ids,
    loader: async ({ params }) => {
      const settled = await Promise.allSettled(params.map((id) => this.api.details(id)));
      return settled
        .filter((r): r is PromiseFulfilledResult<MovieDetail> => r.status === 'fulfilled')
        .map((r) => r.value);
    },
  });

  /** The theme's titles, narrowed locally by the typed text and the year filter. */
  private readonly themeResult = computed<SearchResult | undefined>(() => {
    if (!this.themeTitles.hasValue()) return undefined;
    const needle = normalise(this.trimmedQuery());
    const year = this.validYear();
    const type = this.type();
    const items = this.themeTitles
      .value()
      .filter((m) => !needle || normalise(m.title).includes(needle))
      .filter((m) => !year || coversYear(m.year, Number(year)))
      .filter((m) => !type || m.type === type);
    return { items, total: items.length, page: 1, totalPages: 1 };
  });

  /**
   * While a search loads: its own first page as soon as that is certain (see `early`), and
   * until then the previous results, so nothing flickers.
   */
  private readonly searchVisible = linkedSignal<
    {
      status: string;
      page: ResultPage | undefined;
      early: ResultPage | undefined;
      terms: string;
      asked: number;
      size: number;
    },
    ResultPage | undefined
  >({
    source: () => ({
      status: this.results.status(),
      page: this.results.hasValue() ? this.results.value() : undefined,
      early: this.early(),
      terms: this.terms(),
      asked: this.page(),
      size: this.pageSize(),
    }),
    computation: ({ status, page, early, terms, asked, size }, previous) => {
      if (status !== 'loading' && status !== 'reloading') return page;
      if (page) return page;
      const fits = early?.terms === terms && early.page === asked && early.size === size;
      return fits ? early : previous?.value;
    },
  });

  /** What the results grid shows: the theme's titles or the search/discover page. */
  readonly visible = computed<SearchResult | undefined>(() =>
    this.mode() === 'theme' ? this.themeResult() : this.searchVisible(),
  );

  readonly loading = computed(() =>
    this.mode() === 'theme' ? this.themeTitles.isLoading() : this.results.isLoading(),
  );

  /**
   * True while the grid still shows something else than what was asked: another search or
   * another page. The same page of the same search cut again (the window got another width,
   * a poster did not load after all) is not stale: the grid stays as it is.
   */
  readonly stale = computed(() => {
    if (!this.loading()) return false;
    if (this.mode() === 'theme') return true;
    const shown = this.searchVisible();
    if (!shown || shown.terms !== this.terms()) return true;
    return shown.page !== Math.min(this.page(), shown.totalPages);
  });

  /**
   * True while what was asked for is still being read: the titles of a theme, or a search of
   * which nothing is shown yet, or only its first page. The compass turns in front of the page
   * meanwhile (brand/busy.ts); for a search the page line and the pager wait as well, because
   * the number of pages is not known yet.
   */
  readonly busy = computed(() => {
    if (!this.loading()) return false;
    if (this.mode() === 'theme') return true;
    const shown = this.searchVisible();
    return !shown || shown.partial || shown.terms !== this.terms();
  });

  readonly error = computed(() => {
    const err = this.mode() === 'theme' ? this.themeTitles.error() : this.results.error();
    if (!err) return undefined;
    return err instanceof ApiError ? err : new ApiError('Er ging iets mis.', 0, 'UNKNOWN');
  });

  // ── actions ─────────────────────────────────────────────────
  goToPage(page: number): void {
    const total = this.visible()?.totalPages ?? 1;
    this.page.set(Math.min(Math.max(1, page), total));
  }

  /**
   * The results grid got another number of columns (another screen, a turned phone, a
   * resized window): pages become another size. The first title on screen stays on screen.
   */
  setColumns(columns: number): void {
    if (columns < 1 || columns === this.columns()) return;
    const first = ((this.visible()?.page ?? 1) - 1) * this.pageSize();
    this.columns.set(columns);
    this.page.set(Math.floor(first / this.pageSize()) + 1);
  }

  /** This title's poster did not load: leave it out, the next title takes its place. */
  hide(imdbId: string): void {
    if (this.hidden().has(imdbId)) return;
    this.hidden.update((ids) => new Set(ids).add(imdbId));
  }

  /** The feed of one search; the oldest one makes room when there are too many. */
  private feedFor(terms: string, limit: number): Feed<MovieSummary> {
    let feed = this.feeds.get(terms);
    if (!feed) {
      if (this.feeds.size >= FEED_LIMIT) {
        const oldest = this.feeds.keys().next().value;
        if (oldest !== undefined) this.feeds.delete(oldest);
      }
      feed = new Feed<MovieSummary>(limit);
      this.feeds.set(terms, feed);
    }
    return feed;
  }

  /** Back to the start: no title, no filters, so the home rows show again. */
  reset(): void {
    this.query.set('');
    this.clearFilters();
  }

  clearFilters(): void {
    this.type.set('');
    this.year.set('');
    this.theme.set('');
  }
}

/** A page OMDb itself could not give (not: no network, no quota, a wrong request). */
function isBrokenPage(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'UPSTREAM_ERROR';
}

/** One key per search: the title (empty when browsing), the type and the year. */
function termsKey(query: string, type: MediaType, year: string): string {
  return `${query}|${type}|${year}`;
}

/** Lower case without accents, so "amelie" finds "Amélie". */
function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** "1999", "2008–2013" or "2014–" (still running): does it include `year`? */
function coversYear(range: string, year: number): boolean {
  const [from, to] = range.split(/[–-]/).map((part) => part.trim());
  const start = Number(from);
  const end = to === undefined ? start : to === '' ? new Date().getFullYear() : Number(to);
  return year >= start && year <= end;
}
