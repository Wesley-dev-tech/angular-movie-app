import { keysFromEnv } from './env-keys.ts';
import { createHash } from 'node:crypto';
import { HttpError, notFound } from './errors.ts';
import type { MediaType, MovieDetail, MovieSummary, SearchResult } from './types.ts';
import { JsonCollection } from './json-collection.ts';
import type { Store } from './shared-store.ts';
import { noDashes } from './text.ts';

const BASE_URL = 'https://www.omdbapi.com/';
const PAGE_SIZE = 10;
const MAX_PAGE = 100;
/**
 * How long a key that OMDb turned down is left alone (ms). OMDb does not say when its day
 * starts again, so a key at its limit is simply tried once an hour: it is back in use within
 * the hour of its reset, at the price of one refused request per hour.
 */
const REST_MS = 3_600_000;
/** A title that always exists (The Shawshank Redemption): the request that tests a key. */
const PROBE_ID = 'tt0111161';
/** How long an answer of keyReport() is kept (ms), so asking often cannot use up a key. */
const KEY_REPORT_MS = 5 * 60_000;

export interface SearchQuery {
  search: string;
  type?: MediaType;
  year?: string;
  page: number;
}

/** What the routes need from OMDb. An interface, so tests can swap in a fake. */
export interface MovieSource {
  search(query: SearchQuery, signal?: AbortSignal): Promise<SearchResult>;
  details(imdbId: string, signal?: AbortSignal): Promise<MovieDetail>;
  /** What OMDb answers to each key right now (for GET /api/health/omdb). */
  keyReport?(): Promise<KeyReport>;
}

/**
 * What OMDb answers to one key: it works, its daily limit is reached, OMDb refuses it (wrong
 * or not activated yet), or OMDb itself could not be reached.
 */
export type KeyState = 'ok' | 'limit' | 'invalid' | 'unreachable';

/** The state of every key, in the order they are used. Never a key itself. */
export interface KeyReport {
  keys: KeyState[];
  working: number;
  checkedAt: string;
}

// ── raw OMDb shapes ─────────────────────────────────────────────
interface RawSummary {
  Title: string;
  Year: string;
  imdbID: string;
  Type: string;
  Poster: string;
}

interface RawDetail extends RawSummary {
  Rated: string;
  Released: string;
  Runtime: string;
  Genre: string;
  Director: string;
  Writer: string;
  Actors: string;
  Plot: string;
  Language: string;
  Country: string;
  Awards: string;
  Ratings?: { Source: string; Value: string }[];
  Metascore: string;
  imdbRating: string;
  imdbVotes: string;
  BoxOffice?: string;
  totalSeasons?: string;
}

type RawResponse<T> = (T & { Response: 'True' }) | { Response: 'False'; Error: string };

/** Requests made with one key on one (UTC) day; the key itself is stored as a short hash. */
interface Usage {
  id: string;
  count: number;
}

/** One answer of OMDb, with the time (ms) until which it counts as fresh. */
export interface CacheEntry {
  key: string;
  expires: number;
  value: unknown;
}

/**
 * All OMDb keys from the environment, in order: OMDB_API_KEY, OMDB_API_KEY_1, OMDB_API_KEY_2,
 * ... (see env-keys.ts). Returns them comma-separated, as OmdbOptions expects.
 */
export function omdbKeysFromEnv(env: Record<string, string | undefined>): string {
  return keysFromEnv(env, 'OMDB_API_KEY').join(',');
}

export interface OmdbOptions {
  /** One key, or several separated by commas: when one hits its daily limit the next is used. */
  apiKey: string;
  /** How long a response is cached, in ms. Saves the 1,000 requests/day quota. */
  ttlMs?: number;
  /**
   * JSON file for the cache, so a server restart does not fetch everything again (and burn
   * the daily quota). Without it the cache lives in memory only (tests).
   */
  cacheFile?: string;
  /**
   * Another place for the cache, instead of cacheFile: on Vercel a store that every instance
   * shares and that is kept across deploys (shared-store.ts).
   */
  cache?: Store<CacheEntry>;
  /**
   * Most requests per key per UTC day (default 900: a margin below OMDb's free 1,000).
   * At the budget the key is not used again that day; the cache answers instead.
   */
  dailyBudget?: number;
  /** JSON file for the request counts, so a restart does not reset them. */
  usageFile?: string;
  fetchFn?: typeof fetch;
}

/**
 * OMDb client with a TTL cache (kept on disk when cacheFile is given) and normalised
 * responses. When OMDb is out of quota or unreachable, an expired cached answer is served
 * instead of an error: titles that were seen before keep working.
 */
export class OmdbClient implements MovieSource {
  private readonly keys: string[];
  /** Key → time it may be tried again (after its daily limit or a rejection). */
  private readonly resting = new Map<string, number>();
  private readonly dailyBudget: number;
  private readonly usage: JsonCollection<Usage>;
  private readonly ttlMs: number;
  private readonly fetchFn: typeof fetch;
  private readonly cache: Store<CacheEntry>;
  private lastReport: { at: number; report: KeyReport } | undefined;

  constructor(options: OmdbOptions) {
    this.keys = options.apiKey
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    if (this.keys.length === 0) throw new Error('OMDB_API_KEY is not set');
    this.ttlMs = options.ttlMs ?? 3 * 24 * 60 * 60_000; // titles rarely change
    this.cache =
      options.cache ?? new JsonCollection<CacheEntry>((e) => e.key, options.cacheFile);
    this.dailyBudget = options.dailyBudget ?? 900;
    this.usage = new JsonCollection<Usage>((u) => u.id, options.usageFile);
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async search(query: SearchQuery, signal?: AbortSignal): Promise<SearchResult> {
    const params: Record<string, string> = { s: query.search, page: String(query.page) };
    if (query.type) params['type'] = query.type;
    if (query.year) params['y'] = query.year;

    try {
      const raw = await this.get<{ Search: RawSummary[]; totalResults: string }>(params, signal);
      const total = Number(raw.totalResults) || 0;
      return {
        // Only titles with a poster: the app never shows an empty frame.
        items: dedupe(raw.Search.map(toSummary)).filter((m) => m.poster),
        total,
        page: query.page,
        totalPages: Math.min(Math.ceil(total / PAGE_SIZE), MAX_PAGE),
      };
    } catch (err) {
      // For a search, "nothing found" is a valid empty result, not a 404.
      if (err instanceof HttpError && err.status === 404) {
        return { items: [], total: 0, page: query.page, totalPages: 0 };
      }
      throw err;
    }
  }

  async details(imdbId: string, signal?: AbortSignal): Promise<MovieDetail> {
    const raw = await this.get<RawDetail>({ i: imdbId, plot: 'full' }, signal);
    return toDetail(raw);
  }

  private async get<T>(params: Record<string, string>, signal?: AbortSignal): Promise<T> {
    const url = new URL(BASE_URL);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const cacheKey = url.search; // without the key

    const hit = await this.cache.get(cacheKey);
    if (hit && hit.expires > Date.now()) return hit.value as T;

    try {
      const body = await this.fetchWithAnyKey<T>(url, signal);
      await this.cache.set({ key: cacheKey, expires: Date.now() + this.ttlMs, value: body });
      return body;
    } catch (err) {
      // Out of quota or unreachable: an older answer beats an error page.
      const stale = err instanceof HttpError && err.status >= 500 && hit;
      if (stale && !signal?.aborted) return hit.value as T;
      throw err;
    }
  }

  /** Is this title cached and still fresh? (used to warm the cache without double fetches) */
  async isCached(imdbId: string): Promise<boolean> {
    const url = new URL(BASE_URL);
    url.searchParams.set('i', imdbId);
    url.searchParams.set('plot', 'full');
    const hit = await this.cache.get(url.search);
    return !!hit && hit.expires > Date.now();
  }

  /**
   * Asks OMDb about every key with one small request each: does it work, is its daily limit
   * reached, or is it refused? The answer is kept for a few minutes. A key that works again
   * is taken back into use at once.
   */
  async keyReport(): Promise<KeyReport> {
    const last = this.lastReport;
    if (last && Date.now() - last.at < KEY_REPORT_MS) return last.report;
    const keys = await Promise.all(this.keys.map((key) => this.keyState(key)));
    const report: KeyReport = {
      keys,
      working: keys.filter((state) => state === 'ok').length,
      checkedAt: new Date().toISOString(),
    };
    this.lastReport = { at: Date.now(), report };
    return report;
  }

  private async keyState(key: string): Promise<KeyState> {
    const url = new URL(BASE_URL);
    url.searchParams.set('i', PROBE_ID);
    url.searchParams.set('apikey', key);
    try {
      await this.fetchFromOmdb<RawDetail>(url);
    } catch (err) {
      const code = err instanceof HttpError ? err.code : '';
      if (code === 'UPSTREAM_LIMIT') return 'limit';
      if (code === 'UPSTREAM_AUTH') return 'invalid';
      // "Not found" is still an answer to a key that OMDb accepts.
      if (code !== 'NOT_FOUND') return 'unreachable';
    }
    this.resting.delete(key);
    return 'ok';
  }

  /**
   * Tries the keys in turn. A key is skipped when it reached its daily budget (counted here,
   * kept on disk: it rests until the next UTC day) or when OMDb turned it down (its limit is
   * reached or it is refused: it is tried again after REST_MS).
   */
  private async fetchWithAnyKey<T>(base: URL, signal?: AbortSignal): Promise<T> {
    let lastError: unknown = new HttpError(503, 'UPSTREAM_LIMIT', 'De daglimiet van OMDb is bereikt.');
    for (const key of this.keys) {
      if ((this.resting.get(key) ?? 0) > Date.now()) continue;
      if (!(await this.spend(key))) {
        this.resting.set(key, nextUtcDay());
        continue;
      }
      const url = new URL(base);
      url.searchParams.set('apikey', key);
      try {
        return await this.fetchFromOmdb<T>(url, signal);
      } catch (err) {
        const code = err instanceof HttpError ? err.code : '';
        if (code !== 'UPSTREAM_LIMIT' && code !== 'UPSTREAM_AUTH') throw err;
        this.resting.set(key, Date.now() + REST_MS);
        lastError = err;
      }
    }
    throw lastError;
  }

  /** Counts one request for this key today; false when the daily budget is used up. */
  private async spend(key: string): Promise<boolean> {
    const day = new Date().toISOString().slice(0, 10);
    const id = `${day}:${createHash('sha256').update(key).digest('hex').slice(0, 8)}`;
    const count = (await this.usage.get(id))?.count ?? 0;
    if (count >= this.dailyBudget) {
      console.warn(`OMDb key ${id.slice(11)} reached its daily budget (${this.dailyBudget}).`);
      return false;
    }
    await this.usage.set({ id, count: count + 1 });
    if (count + 1 === Math.floor(this.dailyBudget * 0.8)) {
      console.warn(`OMDb key ${id.slice(11)} used 80% of its daily budget.`);
    }
    return true;
  }

  private async fetchFromOmdb<T>(url: URL, signal?: AbortSignal): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchFn(url, { signal });
    } catch (err) {
      if (signal?.aborted) throw err;
      throw new HttpError(502, 'UPSTREAM_UNAVAILABLE', 'OMDb is niet bereikbaar.');
    }

    const body = (await res.json().catch(() => null)) as RawResponse<T> | null;
    if (!body)
      throw new HttpError(502, 'UPSTREAM_ERROR', `OMDb antwoordde met HTTP ${res.status}.`);
    if (body.Response === 'False') throw mapOmdbError(body.Error);
    return body;
  }
}

/** Midnight UTC after now: when our own count of a key's requests starts again. */
function nextUtcDay(): number {
  const d = new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}

function mapOmdbError(message: string): HttpError {
  const m = message.toLowerCase();
  if (m.includes('not found') || m.includes('incorrect imdb id')) {
    return notFound('Deze titel werd niet gevonden.');
  }
  if (m.includes('too many results')) {
    return new HttpError(
      422,
      'TOO_MANY_RESULTS',
      'Te veel resultaten. Maak je zoekopdracht specifieker.',
    );
  }
  if (m.includes('api key')) {
    // The server is misconfigured; do not blame the client.
    return new HttpError(502, 'UPSTREAM_AUTH', 'De server heeft geen geldige OMDb API-sleutel.');
  }
  if (m.includes('limit')) {
    return new HttpError(503, 'UPSTREAM_LIMIT', 'De daglimiet van OMDb is bereikt.');
  }
  return new HttpError(502, 'UPSTREAM_ERROR', `OMDb gaf een fout: ${message}`);
}

// ── normalisation ───────────────────────────────────────────────
const known = (v: string | undefined): string | null => (v && v !== 'N/A' ? v : null);
const list = (v: string | undefined): string[] =>
  known(v)
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean) ?? [];
const num = (v: string | undefined): number | null => {
  const s = known(v);
  if (s === null) return null;
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

function toSummary(raw: RawSummary): MovieSummary {
  return {
    imdbId: raw.imdbID,
    title: noDashes(raw.Title),
    year: noDashes(raw.Year),
    type: raw.Type,
    poster: known(raw.Poster),
  };
}

function toDetail(raw: RawDetail): MovieDetail {
  return {
    ...toSummary(raw),
    rated: known(raw.Rated),
    released: known(raw.Released),
    runtime: known(raw.Runtime),
    genres: list(raw.Genre),
    directors: list(raw.Director),
    writers: list(raw.Writer),
    actors: list(raw.Actors),
    plot: noDashes(known(raw.Plot)),
    languages: list(raw.Language),
    countries: list(raw.Country),
    awards: noDashes(known(raw.Awards)),
    ratings: (raw.Ratings ?? []).map((r) => ({ source: r.Source, value: r.Value })),
    metascore: num(raw.Metascore),
    imdbRating: num(raw.imdbRating),
    imdbVotes: num(raw.imdbVotes),
    boxOffice: known(raw.BoxOffice),
    totalSeasons: num(raw.totalSeasons),
  };
}

/** OMDb sometimes repeats an imdbID within one page. */
function dedupe(items: MovieSummary[]): MovieSummary[] {
  const seen = new Set<string>();
  return items.filter((it) => !seen.has(it.imdbId) && !!seen.add(it.imdbId));
}
