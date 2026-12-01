import { Injectable } from '@angular/core';
import {
  ApiError,
  Favorite,
  FavoritePatch,
  MediaType,
  MovieDetail,
  SearchResult,
} from './movie.models';

/** Same origin: `ng serve` proxies /api to the Express server (proxy.conf.json). */
const BASE = '/api';

export interface SearchParams {
  query: string;
  type: MediaType;
  year: string;
  page: number;
}

/**
 * Promise-based client for our REST API on native fetch.
 * It holds no state: components and stores call it only from resource() loaders,
 * passing the resource's AbortSignal so stale requests are cancelled.
 */
@Injectable({ providedIn: 'root' })
export class MovieApi {
  search({ query, type, year, page }: SearchParams, signal?: AbortSignal): Promise<SearchResult> {
    const qs = new URLSearchParams({ search: query, page: String(page) });
    if (type) qs.set('type', type);
    if (year) qs.set('year', year);
    return request<SearchResult>(`${BASE}/movies?${qs}`, { signal });
  }

  details(imdbId: string, signal?: AbortSignal): Promise<MovieDetail> {
    return request<MovieDetail>(`${BASE}/movies/${encodeURIComponent(imdbId)}`, { signal });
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
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(
  url: string,
  { method = 'GET', body, signal }: RequestOptions,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError('Could not reach the server. Is the API running?', 0, 'NETWORK');
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = data?.error;
    throw new ApiError(
      error?.message ?? `Request failed (HTTP ${res.status}).`,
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
