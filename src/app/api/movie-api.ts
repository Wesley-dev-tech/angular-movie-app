import { Injectable } from '@angular/core';
import {
  ApiError,
  Favorite,
  FavoritePatch,
  MediaType,
  MovieDetail,
  UserRating,
  WholeSearch,
} from './movie.models';

/** Same origin: `ng serve` proxies /api to the Express server (proxy.conf.json). */
const BASE = '/api';

/** One search: a title (empty when browsing by type or year) and its filters. */
export interface SearchTerms {
  query: string;
  type: MediaType;
  year: string;
}

/** Max cached details kept in the browser. */
const CACHE_LIMIT = 200;
/** Max whole searches kept in the browser (one can hold a few hundred titles). */
const SEARCH_LIMIT = 30;

/**
 * Promise-based client for our REST API on native fetch.
 * It holds no UI state: components and stores call it only from resource()
 * loaders. It does keep a small response cache, because OMDb can take seconds.
 */
@Injectable({ providedIn: 'root' })
export class MovieApi {
  /** Whole searches that are in, by query string. */
  private readonly searches = new Map<string, WholeSearch>();
  /** Quick answers that hold only the beginning of a search. */
  private readonly beginnings = new Map<string, WholeSearch>();
  /** Whole searches still on their way, so two callers share one request. */
  private readonly reading = new Map<string, Promise<WholeSearch>>();
  /** Details, including requests still in flight, so a prefetch and a page share one request. */
  private readonly detailCache = new Map<string, Promise<MovieDetail>>();

  /** The whole search, if it was read before (no request, no waiting). */
  cachedWholeSearch(terms: SearchTerms): WholeSearch | undefined {
    return this.searches.get(searchKey(terms));
  }

  /**
   * Every title of a search in one answer. With `quick`, the server answers at little cost:
   * the whole search when it knows it already or it is small, otherwise its beginning
   * (`complete` is false then). Without a title it is browsing by type and/or year.
   *
   * A quick request is called off by `signal` (somebody is still typing). The request for
   * the whole search is not: it is asked for only once the typing has stopped, and paging on
   * meanwhile should not start it all over.
   */
  async wholeSearch(terms: SearchTerms, quick: boolean, signal?: AbortSignal): Promise<WholeSearch> {
    const key = searchKey(terms);
    const known = this.searches.get(key);
    if (known) return known;
    if (!quick) return this.readWhole(key);

    const begun = this.beginnings.get(key);
    if (begun) return begun;
    const answer = await request<WholeSearch>(`${BASE}/search?${key}&quick=1`, { signal });
    remember(answer.complete ? this.searches : this.beginnings, key, answer, SEARCH_LIMIT);
    return answer;
  }

  private readWhole(key: string): Promise<WholeSearch> {
    let reading = this.reading.get(key);
    if (!reading) {
      reading = request<WholeSearch>(`${BASE}/search?${key}`, {})
        .then((answer) => {
          remember(this.searches, key, answer, SEARCH_LIMIT);
          this.beginnings.delete(key);
          return answer;
        })
        .finally(() => this.reading.delete(key));
      this.reading.set(key, reading);
    }
    return reading;
  }

  /**
   * Shared, cached details request. It is not cancelled by the caller's signal:
   * another caller (prefetch or page) may be waiting for the same answer.
   */
  details(imdbId: string): Promise<MovieDetail> {
    let pending = this.detailCache.get(imdbId);
    if (!pending) {
      // no-store: never reuse an old browser-cached answer (e.g. an English plot from
      // before translation was switched on). This in-memory cache already avoids repeats.
      pending = request<MovieDetail>(`${BASE}/movies/${encodeURIComponent(imdbId)}`, {
        cache: 'no-store',
      });
      remember(this.detailCache, imdbId, pending);
      // Do not keep failures: the next attempt should try again.
      pending.catch(() => this.detailCache.delete(imdbId));
    }
    return pending;
  }

  listFavorites(signal?: AbortSignal): Promise<Favorite[]> {
    return request<Favorite[]>(`${BASE}/favorites`, { signal });
  }

  addFavorite(imdbId: string, signal?: AbortSignal): Promise<Favorite> {
    return request<Favorite>(`${BASE}/favorites`, { method: 'POST', body: { imdbId }, signal });
  }

  updateFavorite(imdbId: string, patch: FavoritePatch, signal?: AbortSignal): Promise<Favorite> {
    return request<Favorite>(`${BASE}/favorites/${encodeURIComponent(imdbId)}`, {
      method: 'PATCH',
      body: patch,
      signal,
    });
  }

  removeFavorite(imdbId: string, signal?: AbortSignal): Promise<void> {
    return request<void>(`${BASE}/favorites/${encodeURIComponent(imdbId)}`, {
      method: 'DELETE',
      signal,
    });
  }

  listRatings(signal?: AbortSignal): Promise<UserRating[]> {
    return request<UserRating[]>(`${BASE}/ratings`, { signal });
  }

  /** Creates or replaces the rating (PUT is idempotent). */
  setRating(imdbId: string, stars: number): Promise<UserRating> {
    return request<UserRating>(`${BASE}/ratings/${encodeURIComponent(imdbId)}`, {
      method: 'PUT',
      body: { stars },
    });
  }

  removeRating(imdbId: string): Promise<void> {
    return request<void>(`${BASE}/ratings/${encodeURIComponent(imdbId)}`, { method: 'DELETE' });
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  cache?: RequestCache;
}

async function request<T>(
  url: string,
  { method = 'GET', body, signal, cache }: RequestOptions,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      signal,
      cache,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError('De server is niet bereikbaar. Draait de API?', 0, 'NETWORK');
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = data?.error;
    throw new ApiError(
      error?.message ?? `Het verzoek is mislukt (HTTP ${res.status}).`,
      res.status,
      error?.code ?? 'HTTP_ERROR',
    );
  }
  return data as T;
}

/** Resolves after `ms`, or rejects at once when the signal aborts. Used to debounce typing. */
export function abortableDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const id = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(id);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

/** The query string of a search: the title (left out when browsing) and the filters. */
function searchKey({ query, type, year }: SearchTerms): string {
  const qs = new URLSearchParams(query ? { search: query } : {});
  if (type) qs.set('type', type);
  if (year) qs.set('year', year);
  return qs.toString();
}

/** Insert into a Map used as a small LRU-ish cache (drops the oldest entry). */
function remember<V>(cache: Map<string, V>, key: string, value: V, limit = CACHE_LIMIT): void {
  if (cache.size >= limit) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
}
