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
/** Fewer titles than this (about one row) counts as a sparse page. */
const SPARSE = 10;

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

  const pages = await searchWords(source, words, { type, year, page: omdbPage }, signal);
  let items = dedupe(interleave(pages.map((p) => p.items)));

  /*
   * A sparse page (e.g. episodes, or an old year): fewer than a row of titles. Then the
   * remaining words of this OMDb page are searched now and merged into THIS page, and there
   * is no next page. So the pager never offers a page that turns out to be empty.
   */
  if (items.length < SPARSE && group < GROUPS - 1) {
    const rest = WORDS.slice((group + 1) * WORDS_PER_PAGE);
    const more = await searchWords(source, rest, { type, year, page: omdbPage }, signal).catch(
      () => [],
    );
    items = dedupe([...items, ...interleave(more.map((p) => p.items))]);
    return { items, total: null, page, totalPages: page, hasMore: false };
  }

  const moreOmdbPages = pages.some((p) => p.totalPages > omdbPage);
  const hasMore =
    items.length >= SPARSE && page < MAX_DISCOVER_PAGE && (group < GROUPS - 1 || moreOmdbPages);

  return { items, total: null, page, totalPages: hasMore ? page + 1 : page, hasMore };
}

/** Searches each word in parallel; fails only if every word failed. */
async function searchWords(
  source: MovieSource,
  words: readonly string[],
  query: { type?: MediaType; year?: string; page: number },
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const settled = await Promise.allSettled(
    words.map((search) => source.search({ search, ...query }, signal)),
  );
  const pages = settled
    .filter((r): r is PromiseFulfilledResult<SearchResult> => r.status === 'fulfilled')
    .map((r) => r.value);
  // Some words make OMDb fail (it has a few broken records); only give up if all failed.
  if (pages.length === 0) {
    const firstError = settled.find((r) => r.status === 'rejected');
    throw (firstError as PromiseRejectedResult).reason;
  }
  return pages;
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
