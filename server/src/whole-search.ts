import { discover } from './discover.ts';
import { HttpError } from './errors.ts';
import { JsonCollection } from './json-collection.ts';
import { mapLimited } from './limit.ts';
import type { MovieSource } from './omdb.ts';
import { PosterCheck } from './poster-check.ts';
import type { Store } from './shared-store.ts';
import type { MediaType, MovieSummary, WholeSearchResult } from './types.ts';

/*
 * A whole search in one answer.
 *
 * OMDb answers ten titles at a time, and titles drop out on the way (no poster, or one that
 * no longer exists). To show full pages and a real number of pages, the app needs the whole
 * search. It used to read that itself: up to 100 requests to this server and a few hundred
 * to the image host, for every search, on every phone. Now the server reads it, once, and
 * every visitor gets it in one answer.
 *
 * - a search by title: every page OMDb has (at most SEARCH_PAGES, OMDb's own limit)
 * - browsing by type or year, without a title: BROWSE_PAGES pages of discover.ts
 *
 * A whole search can cost many OMDb requests ("batman" 66, the broadest words 100). The app
 * asks while somebody is still typing, so it first asks for a quick answer: the whole search
 * when that is known already or small, otherwise only its first few pages, enough for the
 * first page on screen. It asks for the rest once the typing has stopped.
 */

/** OMDb has at most this many pages for a search (see MAX_PAGE in omdb.ts). */
const SEARCH_PAGES = 100;
/** Browsing has no natural end: this many discover pages (4 OMDb requests each). */
const BROWSE_PAGES = 10;
/** A quick answer reads only this many pages of a search that is not small. */
const QUICK_SEARCH_PAGES = 5;
const QUICK_BROWSE_PAGES = 2;
/** A search with at most this many pages is small: also a quick answer reads all of it. */
const SMALL = 11;
/** Pages asked for side by side. */
const SIDE_BY_SIDE = 50;
/** A search that took longer than this to read (ms) is mentioned in the log. */
const SLOW_MS = 1000;
/** How long a search that was read counts as fresh (ms). */
const FRESH_MS = 24 * 60 * 60 * 1000;

export interface WholeQuery {
  /** The title to search for; without it this is browsing by type and/or year. */
  search?: string;
  type?: MediaType;
  year?: string;
}

/** A search that was read, with the time (ms) until which it counts as fresh. */
export interface CachedSearch {
  key: string;
  expires: number;
  value: WholeSearchResult;
}

export interface WholeSearchOptions {
  movies: MovieSource;
  posters?: PosterCheck;
  /** Where searches that were read are kept (memory when left out). */
  cache?: Store<CachedSearch>;
  freshMs?: number;
  now?: () => number;
}

/** One page of titles, from a search or from discover. */
interface Page {
  items: MovieSummary[];
  /** False when this is the last page there is. */
  more: boolean;
}

export class WholeSearch {
  private readonly movies: MovieSource;
  private readonly posters: PosterCheck;
  private readonly cache: Store<CachedSearch>;
  private readonly freshMs: number;
  private readonly now: () => number;

  constructor(options: WholeSearchOptions) {
    this.movies = options.movies;
    this.posters = options.posters ?? new PosterCheck();
    this.cache = options.cache ?? new JsonCollection<CachedSearch>((entry) => entry.key);
    this.freshMs = options.freshMs ?? FRESH_MS;
    this.now = options.now ?? Date.now;
  }

  /**
   * Every title of the search that can be shown. With `quick`, a search that is neither known
   * nor small is answered with its first pages only (`complete` is false then).
   */
  async read(query: WholeQuery, quick: boolean, signal?: AbortSignal): Promise<WholeSearchResult> {
    const key = keyOf(query);
    const quickKey = `${key}#quick`;
    const whole = await this.cache.get(key);
    if (whole && whole.expires > this.now()) return whole.value;
    const part = quick ? await this.cache.get(quickKey) : undefined;
    if (part && part.expires > this.now()) return part.value;

    try {
      const value = await this.compute(query, quick, signal);
      const expires = this.now() + this.freshMs;
      await this.cache.set({ key: value.complete ? key : quickKey, expires, value });
      return value;
    } catch (err) {
      // Out of quota or unreachable: an older answer beats an error page.
      const stale = whole ?? part;
      const upstream = err instanceof HttpError && err.status >= 500;
      if (stale && upstream && !signal?.aborted) return stale.value;
      throw err;
    }
  }

  private async compute(
    query: WholeQuery,
    quick: boolean,
    signal?: AbortSignal,
  ): Promise<WholeSearchResult> {
    const started = performance.now();
    const { pages, complete } = query.search
      ? await this.searchPages({ ...query, search: query.search }, quick, signal)
      : await this.browsePages(query, quick, signal);
    const read = performance.now();

    const seen = new Set<string>();
    const titles = pages
      .flatMap((page) => page.items)
      .filter((title) => !seen.has(title.imdbId) && !!seen.add(title.imdbId));
    // Asked for already while the pages came in (see `taken`): this mostly waits for the rest.
    const gone = await this.posters.missing(titles, signal);
    const items = titles.filter((title) => !gone.has(title.imdbId));

    const ms = Math.round(performance.now() - started);
    if (ms > SLOW_MS) {
      const pagesMs = Math.round(read - started);
      console.info(
        `Search ${keyOf(query)}${quick ? ' (quick)' : ''} took ${ms} ms: ${pages.length} pages ` +
          `in ${pagesMs} ms, ${titles.length} posters ready ${ms - pagesMs} ms later.`,
      );
    }
    return { items, total: items.length, complete };
  }

  /** A page that came in: its posters are asked for at once, while other pages are still read. */
  private taken<P extends Page>(page: P, signal?: AbortSignal): P {
    this.posters.warm(page.items, signal);
    return page;
  }

  /** The first page alone (it tells how many there are), then the rest side by side. */
  private async searchPages(
    query: WholeQuery & { search: string },
    quick: boolean,
    signal?: AbortSignal,
  ): Promise<{ pages: Page[]; complete: boolean }> {
    const page = async (n: number): Promise<Page & { totalPages: number }> => {
      const result = await this.movies.search({ ...query, page: n }, signal);
      const more = n < result.totalPages;
      return this.taken({ items: result.items, more, totalPages: result.totalPages }, signal);
    };
    const first = await page(1);
    const total = Math.min(first.totalPages, SEARCH_PAGES);
    const last = quick && total > SMALL ? QUICK_SEARCH_PAGES : total;
    const rest = await this.readPages(numbers(2, last), page);
    return { pages: [first, ...rest], complete: last >= total };
  }

  /** Discover pages, until one says there is no more or the limit is reached. */
  private async browsePages(
    query: WholeQuery,
    quick: boolean,
    signal?: AbortSignal,
  ): Promise<{ pages: Page[]; complete: boolean }> {
    const limit = quick ? QUICK_BROWSE_PAGES : BROWSE_PAGES;
    const page = async (n: number): Promise<Page> => {
      const result = await discover(this.movies, { ...query, page: n }, signal);
      return this.taken({ items: result.items, more: result.hasMore }, signal);
    };
    const first = await page(1);
    const rest = first.more ? await this.readPages(numbers(2, limit), page) : [];
    const pages = [first, ...rest];
    // Pages are asked for side by side: what comes after the last page there is, is dropped.
    const end = pages.findIndex((p) => !p.more);
    if (end >= 0) return { pages: pages.slice(0, end + 1), complete: true };
    return { pages, complete: limit >= BROWSE_PAGES };
  }

  /**
   * Reads the pages side by side. A page that fails at OMDb's end is tried once more; when
   * OMDb then again answers with an error of its own (it has a few broken records), the
   * search goes on without that page. Anything else (no quota, no network) ends the search.
   */
  private readPages<P extends Page>(
    pages: readonly number[],
    read: (n: number) => Promise<P>,
  ): Promise<Page[]> {
    return mapLimited(pages, SIDE_BY_SIDE, async (n): Promise<Page> => {
      try {
        return await read(n);
      } catch (err) {
        if (!(err instanceof HttpError) || err.status !== 502) throw err;
      }
      try {
        return await read(n);
      } catch (err) {
        if (err instanceof HttpError && err.code === 'UPSTREAM_ERROR') {
          return { items: [], more: true };
        }
        throw err;
      }
    });
  }
}

/** The numbers from `from` up to and including `to` (none when `to` is smaller). */
function numbers(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}

/** One key per search. OMDb does not tell capitals from small letters, so neither does this. */
function keyOf({ search, type, year }: WholeQuery): string {
  return `${(search ?? '').toLowerCase()}|${type ?? ''}|${year ?? ''}`;
}
