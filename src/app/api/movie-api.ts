import { Injectable } from '@angular/core';
import {
  ApiError,
  Favorite,
  FavoritePatch,
  MediaType,
  MovieDetail,
  SearchResult,
  UserRating,
} from './movie.models';

/** Same origin: `ng serve` proxies /api to the Express server (proxy.conf.json). */
const BASE = '/api';

export interface SearchParams {
  query: string;
  type: MediaType;
  year: string;
  page: number;
}

/** Max cached search pages / details kept in the browser. */
const CACHE_LIMIT = 200;

/**
 * Promise-based client for our REST API on native fetch.
 * It holds no UI state: components and stores call it only from resource()
 * loaders. It does keep a small response cache, because OMDb can take seconds.
 */
@Injectable({ providedIn: 'root' })
export class MovieApi {
  /** Finished search pages, by query string. */
  private readonly searchCache = new Map<string, SearchResult>();
  /** Details, including requests still in flight, so a prefetch and a page share one request. */
  private readonly detailCache = new Map<string, Promise<MovieDetail>>();

  /** Cached search page, if this exact search was done before (no request, no debounce). */
  cachedSearch(params: SearchParams): SearchResult | undefined {
    return this.searchCache.get(searchKey(params));
  }

  async search(params: SearchParams, signal?: AbortSignal): Promise<SearchResult> {
    const key = searchKey(params);
    const hit = this.searchCache.get(key);
    if (hit) return hit;
    const result = await request<SearchResult>(`${BASE}/${key}`, { signal });
    remember(this.searchCache, key, result);
    return result;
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

/**
 * Path + query string for a search. Without a title it becomes a discover request
 * (browse by type and/or year), because OMDb itself can only search by title.
 */
function searchKey({ query, type, year, page }: SearchParams): string {
  const qs = new URLSearchParams(query ? { search: query } : {});
  if (type) qs.set('type', type);
  if (year) qs.set('year', year);
  qs.set('page', String(page));
  return `${query ? 'movies' : 'discover'}?${qs}`;
}

/** Insert into a Map used as a small LRU-ish cache (drops the oldest entry). */
function remember<V>(cache: Map<string, V>, key: string, value: V): void {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
}
