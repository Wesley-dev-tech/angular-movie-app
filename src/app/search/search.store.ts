import { Injectable, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MovieApi, SearchTerms, abortableDelay } from '../api/movie-api';
import { ApiError, MediaType, MovieDetail, MovieSummary, SearchResult } from '../api/movie.models';
import { ALL_THEMES } from '../showcase/collections';
import { pageOf, pageSize } from './full-pages';

const DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;
/** About this many titles on a page of search results; browsing by type or year shows more. */
const SEARCH_PAGE = 10;
const BROWSE_PAGE = 30;
/**
 * A search is read as a whole, by the server (GET /api/search): every title that can be
 * shown, in one answer. Only then is the number above the grid real ("Pagina 2 van 19") and
 * does it stay as it is. The list is cut into pages here (full-pages.ts), so paging on costs
 * no request at all.
 *
 * A whole search can cost the server many requests at OMDb when nobody searched it before
 * (a specific title a few, "batman" 66, the broadest words 100), so it is asked for in two
 * steps:
 *
 * 1. a quick answer: the whole search when the server knows it already or it is small,
 *    otherwise its beginning. That fills the first pages, which are shown at once.
 * 2. the rest, for the real number of pages, only after REST_WAIT_MS without typing: the many
 *    requests of a half-typed word ("ba", "bat") are never sent.
 */
const REST_WAIT_MS = 600;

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

  /**
   * The asked page of a search that is still being read, as soon as that page is certain:
   * it is shown at once, so a search with many results does not keep you waiting.
   */
  private readonly early = signal<ResultPage | undefined>(undefined);

  // ── async data ──────────────────────────────────────────────
  private lastTerms = '';
  /** The search whose rest was asked for after the pause: paging on does not wait again. */
  private restAsked = '';

  /**
   * The search itself. Whenever `params` changes, Angular aborts the running
   * loader (via `abortSignal`) and starts a new one. The loader first waits
   * DEBOUNCE_MS, so fast typing aborts during the wait and sends no request.
   * Paging skips the wait, because a click should respond at once.
   * Without a title it is browsing by type and/or year.
   *
   * The server gives the whole search, without the titles whose poster is gone, and it is cut
   * into full pages here (full-pages.ts). So every page of a search is there at once, with a
   * number of pages that is right and stays.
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
      const search: SearchTerms = { query, type, year };
      const cut = (titles: readonly MovieSummary[], partial: boolean): ResultPage => ({
        ...pageOf(titles, page, size, hidden),
        terms,
        size,
        partial,
      });

      // Read before: every page of this search is there at once. Paging also skips the wait.
      const known = this.api.cachedWholeSearch(search);
      if (known) return cut(known.items, false);
      if (terms !== this.lastTerms) await abortableDelay(DEBOUNCE_MS, abortSignal);
      this.lastTerms = terms;

      const quick = await this.api.wholeSearch(search, true, abortSignal);
      if (quick.complete) return cut(quick.items, false);

      // Only the beginning so far. The asked page is shown when it is a full one: the titles
      // on it are final, only the number of pages is not known yet.
      const begun = cut(quick.items, true);
      if (begun.page === page && begun.items.length === size) this.early.set(begun);

      // A title is typed, and the typing may still go on (browsing is picked from a menu).
      if (query && this.restAsked !== terms) await abortableDelay(REST_WAIT_MS, abortSignal);
      this.restAsked = terms;
      const whole = await this.api.wholeSearch(search, false);
      // That request is not called off with this load (see MovieApi): a load that was, stops here.
      if (abortSignal.aborted) throw abortSignal.reason;
      this.early.set(undefined);
      return cut(whole.items, false);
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
   * While a search loads: its own asked page as soon as that is certain (see `early`), and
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
