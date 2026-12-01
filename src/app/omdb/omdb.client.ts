import { Injectable, inject } from '@angular/core';
import { ApiKeyStore } from './api-key.store';
import {
  MediaType,
  MovieDetail,
  OMDB_MAX_PAGE,
  OMDB_PAGE_SIZE,
  OmdbApiError,
  OmdbError,
  SearchPage,
  SearchSuccess,
} from './omdb.models';

const BASE_URL = 'https://www.omdbapi.com/';

export interface SearchParams {
  query: string;
  type: MediaType;
  year: string;
  page: number;
}

/**
 * Thin promise-based OMDb client built on native `fetch`.
 * Every call accepts an AbortSignal so a `resource()` can cancel stale requests
 * when the user keeps typing. No HttpClient, no RxJS.
 */
@Injectable({ providedIn: 'root' })
export class OmdbClient {
  private readonly apiKey = inject(ApiKeyStore);

  async search({ query, type, year, page }: SearchParams, signal?: AbortSignal): Promise<SearchPage> {
    const data = await this.get<SearchSuccess>(
      { s: query, type, y: year, page: String(page) },
      signal,
    );
    const total = Number(data.totalResults) || 0;
    return {
      items: dedupe(data.Search),
      total,
      page,
      totalPages: Math.min(Math.ceil(total / OMDB_PAGE_SIZE), OMDB_MAX_PAGE),
    };
  }

  details(imdbId: string, signal?: AbortSignal): Promise<MovieDetail> {
    return this.get<MovieDetail>({ i: imdbId, plot: 'full' }, signal);
  }

  /** Checks a key with one cheap lookup before it is saved. Throws OmdbApiError when invalid. */
  async verifyKey(key: string): Promise<void> {
    await this.get({ i: 'tt0111161' }, undefined, key);
  }

  private async get<T>(
    params: Record<string, string>,
    signal?: AbortSignal,
    key = this.apiKey.key(),
  ): Promise<T> {
    const url = new URL(BASE_URL);
    url.searchParams.set('apikey', key);
    for (const [name, value] of Object.entries(params)) {
      if (value) url.searchParams.set(name, value);
    }

    const res = await fetch(url, { signal });
    // OMDb answers 401 for a bad key but still with a JSON body, so read the body first.
    const body = (await res.json().catch(() => null)) as (T & { Response: 'True' }) | OmdbError | null;

    if (!body) throw new OmdbApiError(`OMDb request failed (HTTP ${res.status}).`, 'other');
    if (body.Response === 'False') throw toApiError((body as OmdbError).Error);
    return body as T;
  }
}

function toApiError(message: string): OmdbApiError {
  const m = message.toLowerCase();
  if (m.includes('api key')) return new OmdbApiError(message, 'invalid-key');
  if (m.includes('not found')) return new OmdbApiError(message, 'not-found');
  if (m.includes('too many')) return new OmdbApiError(message, 'too-many');
  if (m.includes('limit')) return new OmdbApiError(message, 'limit');
  return new OmdbApiError(message, 'other');
}

/** OMDb occasionally returns the same imdbID twice on a page, which would break `track`. */
function dedupe<T extends { imdbID: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((it) => !seen.has(it.imdbID) && seen.add(it.imdbID));
}

/** Resolves after `ms`, or rejects immediately when the signal aborts. Used to debounce typing. */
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

export const hasPoster = (poster: string | undefined): poster is string =>
  !!poster && poster !== 'N/A';
