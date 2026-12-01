import type { MovieSource } from './omdb.ts';
import type { DiscoverResult, MediaType, MovieSummary, SearchResult } from './types.ts';

/**
 * OMDb can only search by title, so "everything from 2008" or "all series" is not
 * possible directly. Discover works around that: it searches a few very common title
 * words with the given filters, in parallel, and merges the hits.
 *
 * Each discover page uses WORDS_PER_PAGE words. After all words are used, it moves on
 * to the next OMDb page of the same words.
 */
const WORDS = [
  'love',
  'man',
  'night',
  'day',
  'life',
  'world',
  'time',
  'last',
  'dark',
  'city',
  'black',
  'dead',
  'house',
  'red',
  'first',
  'big',
  'war',
  'king',
  'blood',
  'boy',
] as const;
const WORDS_PER_PAGE = 4;
const GROUPS = WORDS.length / WORDS_PER_PAGE;
export const MAX_DISCOVER_PAGE = 50;

export interface DiscoverQuery {
  type?: MediaType;
  year?: string;
  page: number;
}

export async function discover(
  source: MovieSource,
  { type, year, page }: DiscoverQuery,
  signal?: AbortSignal,
): Promise<DiscoverResult> {
  const group = (page - 1) % GROUPS;
  const omdbPage = Math.floor((page - 1) / GROUPS) + 1;
  const words = WORDS.slice(group * WORDS_PER_PAGE, (group + 1) * WORDS_PER_PAGE);

  const settled = await Promise.allSettled(
    words.map((search) => source.search({ search, type, year, page: omdbPage }, signal)),
  );
  const pages = settled
    .filter((r): r is PromiseFulfilledResult<SearchResult> => r.status === 'fulfilled')
    .map((r) => r.value);

  // Some words make OMDb fail (it has a few broken records); only give up if all failed.
  if (pages.length === 0) {
    const firstError = settled.find((r) => r.status === 'rejected');
    throw (firstError as PromiseRejectedResult).reason;
  }

  const items = withPostersFirst(dedupe(interleave(pages.map((p) => p.items))));
  const moreOmdbPages = pages.some((p) => p.totalPages > omdbPage);
  const hasMore = page < MAX_DISCOVER_PAGE && (group < GROUPS - 1 || moreOmdbPages);

  return { items, total: null, page, totalPages: hasMore ? page + 1 : page, hasMore };
}

/** [a1, a2], [b1, b2] -> [a1, b1, a2, b2]: mixes the words for variety. */
function interleave<T>(lists: T[][]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) if (i < list.length) out.push(list[i]!);
  }
  return out;
}

function dedupe(items: MovieSummary[]): MovieSummary[] {
  const seen = new Set<string>();
  return items.filter((it) => !seen.has(it.imdbId) && !!seen.add(it.imdbId));
}

/** Stable: keeps the order, but titles with a poster come first. */
function withPostersFirst(items: MovieSummary[]): MovieSummary[] {
  return [...items.filter((i) => i.poster), ...items.filter((i) => !i.poster)];
}
