import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { HttpError } from '../src/errors.ts';
import { Limiter, mapLimited } from '../src/limit.ts';
import type { MovieSource, SearchQuery } from '../src/omdb.ts';
import { PosterCheck } from '../src/poster-check.ts';
import type { MovieDetail, SearchResult } from '../src/types.ts';
import { WholeSearch } from '../src/whole-search.ts';

/** A poster host: an address with "dead" in it is gone (404), "busy" answers 503. */
function posterHost() {
  const asked: string[] = [];
  const fetchFn = (async (url: string) => {
    asked.push(url);
    const status = url.includes('dead') ? 404 : url.includes('busy') ? 503 : 200;
    return new Response(null, { status });
  }) as unknown as typeof fetch;
  return { fetchFn, asked };
}

/**
 * A fake OMDb with `pages` pages of ten titles per search word. Every third title has a dead
 * poster. `fail(page)` may throw for a page.
 */
class FakeMovies implements MovieSource {
  asked: SearchQuery[] = [];
  fail: (query: SearchQuery, attempt: number) => Error | undefined = () => undefined;
  private readonly attempts = new Map<string, number>();
  private readonly pages: number;

  constructor(pages: number) {
    this.pages = pages;
  }

  async search(query: SearchQuery): Promise<SearchResult> {
    this.asked.push(query);
    const id = `${query.search}/${query.page}`;
    const attempt = (this.attempts.get(id) ?? 0) + 1;
    this.attempts.set(id, attempt);
    const error = this.fail(query, attempt);
    if (error) throw error;
    const items =
      query.page > this.pages
        ? []
        : Array.from({ length: 10 }, (_, i) => {
            const n = (query.page - 1) * 10 + i;
            return {
              imdbId: `tt-${query.search}-${n}`,
              title: `${query.search} ${n}`,
              year: query.year ?? '2020',
              type: query.type ?? 'movie',
              poster: `https://img.test/${n % 3 === 2 ? 'dead' : 'ok'}/${query.search}-${n}.jpg`,
            };
          });
    return { items, total: this.pages * 10, page: query.page, totalPages: this.pages };
  }

  async details(): Promise<MovieDetail> {
    throw new Error('not used');
  }
}

const setup = (pages: number) => {
  const movies = new FakeMovies(pages);
  const host = posterHost();
  let now = 0;
  const search = new WholeSearch({
    movies,
    posters: new PosterCheck({ fetchFn: host.fetchFn }),
    now: () => now,
  });
  return { movies, host, search, pass: (ms: number) => (now += ms) };
};

describe('whole search', () => {
  test('reads every page and leaves out titles whose poster is gone', async () => {
    const { movies, search } = setup(30);
    const result = await search.read({ search: 'batman' }, false);
    assert.equal(movies.asked.length, 30);
    assert.equal(result.complete, true);
    assert.equal(result.total, 200); // 300 titles, every third poster is dead
    assert.equal(result.items.length, 200);
    assert.ok(result.items.every((m) => m.poster?.includes('/ok/')));
    assert.deepEqual(
      result.items.slice(0, 3).map((m) => m.title),
      ['batman 0', 'batman 1', 'batman 3'],
    );
  });

  test('passes the filters on with every page', async () => {
    const { movies, search } = setup(2);
    await search.read({ search: 'batman', type: 'series', year: '2008' }, false);
    assert.deepEqual(movies.asked, [
      { search: 'batman', type: 'series', year: '2008', page: 1 },
      { search: 'batman', type: 'series', year: '2008', page: 2 },
    ]);
  });

  test('a quick answer reads only the beginning of a search with many results', async () => {
    const { movies, search } = setup(30);
    const result = await search.read({ search: 'batman' }, true);
    assert.deepEqual(
      movies.asked.map((q) => q.page),
      [1, 2, 3, 4, 5],
    );
    assert.equal(result.complete, false);
    assert.equal(result.items.length, 34); // 50 titles, 16 dead posters
  });

  test('a quick answer reads all of a small search', async () => {
    const { movies, search } = setup(11);
    const result = await search.read({ search: 'amelie' }, true);
    assert.equal(movies.asked.length, 11);
    assert.equal(result.complete, true);
  });

  test('a quick answer gives the whole search once that is known', async () => {
    const { movies, search } = setup(30);
    await search.read({ search: 'batman' }, true);
    const whole = await search.read({ search: 'batman' }, false);
    const before = movies.asked.length;
    const quick = await search.read({ search: 'Batman' }, true); // capitals make no difference
    assert.equal(quick.complete, true);
    assert.equal(quick.total, whole.total);
    assert.equal(movies.asked.length, before);
  });

  test('a search that was read is kept for a day, then read again', async () => {
    const { movies, host, search, pass } = setup(3);
    await search.read({ search: 'dune' }, false);
    const posters = host.asked.length;
    await search.read({ search: 'dune' }, false);
    assert.equal(movies.asked.length, 3);
    pass(24 * 60 * 60 * 1000 + 1);
    await search.read({ search: 'dune' }, false);
    assert.equal(movies.asked.length, 6);
    assert.equal(host.asked.length, posters); // the posters are remembered
  });

  test('nothing found is an empty answer, not an error', async () => {
    const { search } = setup(0);
    assert.deepEqual(await search.read({ search: 'qqqq' }, false), {
      items: [],
      total: 0,
      complete: true,
    });
  });

  test('a page that fails once is tried again', async () => {
    const { movies, search } = setup(3);
    movies.fail = (query, attempt) =>
      query.page === 2 && attempt === 1
        ? new HttpError(502, 'UPSTREAM_UNAVAILABLE', 'OMDb is niet bereikbaar.')
        : undefined;
    const result = await search.read({ search: 'dune' }, false);
    assert.equal(result.total, 20);
    assert.equal(movies.asked.filter((q) => q.page === 2).length, 2);
  });

  test('goes on without a page OMDb itself cannot give', async () => {
    const { movies, search } = setup(3);
    movies.fail = (query) =>
      query.page === 2 ? new HttpError(502, 'UPSTREAM_ERROR', 'OMDb gaf een fout.') : undefined;
    const result = await search.read({ search: 'dune' }, false);
    assert.equal(result.complete, true);
    assert.equal(result.total, 13); // pages 1 and 3: 20 titles, 7 dead posters
  });

  test('out of quota ends the search, unless an older answer is there', async () => {
    const { movies, search, pass } = setup(3);
    const limit = new HttpError(503, 'UPSTREAM_LIMIT', 'De daglimiet van OMDb is bereikt.');
    movies.fail = (query) => (query.page === 3 ? limit : undefined);
    await assert.rejects(search.read({ search: 'dune' }, false), /daglimiet/);

    movies.fail = () => undefined;
    const fresh = await search.read({ search: 'dune' }, false);
    pass(24 * 60 * 60 * 1000 + 1);
    movies.fail = () => limit;
    assert.deepEqual(await search.read({ search: 'dune' }, false), fresh);
  });

  test('a wrong request is passed on as it is', async () => {
    const { movies, search } = setup(3);
    movies.fail = () => new HttpError(422, 'TOO_MANY_RESULTS', 'Te veel resultaten.');
    await assert.rejects(search.read({ search: 'ba' }, true), /Te veel resultaten/);
  });
});

describe('whole search: browsing without a title', () => {
  test('reads ten discover pages, four words each', async () => {
    const { movies, search } = setup(5);
    const result = await search.read({ type: 'series' }, false);
    assert.equal(movies.asked.length, 40);
    assert.ok(movies.asked.every((q) => q.type === 'series'));
    assert.equal(result.complete, true);
    assert.equal(new Set(result.items.map((m) => m.imdbId)).size, result.items.length);
    assert.ok(result.items.length > 200);
  });

  test('a quick answer reads two discover pages', async () => {
    const { movies, search } = setup(5);
    const result = await search.read({ year: '2008' }, true);
    assert.equal(movies.asked.length, 8);
    assert.equal(result.complete, false);
  });

  test('stops where discover says there is no more', async () => {
    const { movies, search } = setup(0); // nothing for any word: one sparse page, no next one
    const result = await search.read({ type: 'episode' }, false);
    assert.equal(movies.asked.length, 20); // the sparse first page takes in all words
    assert.deepEqual(result, { items: [], total: 0, complete: true });
  });
});

describe('poster check', () => {
  const titles = (...names: string[]) =>
    names.map((name) => ({
      imdbId: name,
      poster: name === 'none' ? null : `https://img.test/${name}.jpg`,
    }));

  test('a poster that is not there is missing, one that answers is not', async () => {
    const host = posterHost();
    const check = new PosterCheck({ fetchFn: host.fetchFn });
    const gone = await check.missing(titles('ok-1', 'dead-1', 'none', 'ok-2'));
    assert.deepEqual([...gone].sort(), ['dead-1', 'none']);
  });

  test('a host that is too busy says nothing about the poster: the title stays', async () => {
    const host = posterHost();
    const check = new PosterCheck({ fetchFn: host.fetchFn });
    assert.deepEqual([...(await check.missing(titles('ok-1', 'busy-1')))], []);
  });

  test('no answer in time: the title stays', async () => {
    const never = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as unknown as typeof fetch;
    const check = new PosterCheck({ fetchFn: never, timeoutMs: 20 });
    // The timer of the check itself does not keep Node awake; a server is awake anyway.
    const awake = setTimeout(() => undefined, 5000);
    assert.deepEqual([...(await check.missing(titles('ok-1')))], []);
    clearTimeout(awake);
  });

  test('as long as no poster was reached, nothing is called gone', async () => {
    const host = posterHost();
    const check = new PosterCheck({ fetchFn: host.fetchFn });
    assert.deepEqual([...(await check.missing(titles('dead-1', 'dead-2', 'none')))], ['none']);
    await check.missing(titles('ok-1'));
    assert.deepEqual([...(await check.missing(titles('dead-1', 'dead-2')))].sort(), [
      'dead-1',
      'dead-2',
    ]);
  });

  test('an address is asked for once', async () => {
    const host = posterHost();
    const check = new PosterCheck({ fetchFn: host.fetchFn });
    await check.missing(titles('ok-1', 'dead-1'));
    await check.missing(titles('ok-1', 'dead-1', 'ok-2'));
    assert.equal(host.asked.length, 3);
  });

  test('posters asked for ahead are not asked for again, also while still on their way', async () => {
    const host = posterHost();
    const check = new PosterCheck({ fetchFn: host.fetchFn });
    check.warm(titles('ok-1', 'dead-1'));
    const gone = await check.missing(titles('ok-1', 'dead-1'));
    assert.deepEqual([...gone], ['dead-1']);
    assert.equal(host.asked.length, 2);
  });

  test('never asks for more posters side by side than its limit', async () => {
    let running = 0;
    let most = 0;
    const slow = (async () => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 2));
      running--;
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;
    const check = new PosterCheck({ fetchFn: slow, sideBySide: 3 });
    check.warm(titles('a', 'b', 'c', 'd'));
    await check.missing(titles('e', 'f', 'g', 'h', 'a'));
    assert.equal(most, 3);
  });

  test('a search that is called off is not answered', async () => {
    const host = posterHost();
    const check = new PosterCheck({ fetchFn: host.fetchFn });
    const stop = new AbortController();
    stop.abort();
    await assert.rejects(check.missing(titles('ok-1'), stop.signal));
  });
});

describe('Limiter', () => {
  test('hands a free place to the one waiting longest', async () => {
    const turns = new Limiter(1);
    const order: string[] = [];
    const task = (name: string) => async () => {
      order.push(name);
      await new Promise((resolve) => setTimeout(resolve, 1));
    };
    await Promise.all([turns.run(task('a')), turns.run(task('b')), turns.run(task('c'))]);
    assert.deepEqual(order, ['a', 'b', 'c']);
  });

  test('a task that fails gives its place back', async () => {
    const turns = new Limiter(1);
    await assert.rejects(turns.run(async () => Promise.reject(new Error('no'))), /no/);
    assert.equal(await turns.run(async () => 'next'), 'next');
  });
});

describe('mapLimited', () => {
  test('keeps the order and never runs more than the limit side by side', async () => {
    let running = 0;
    let most = 0;
    const out = await mapLimited([5, 1, 4, 2, 3], 2, async (n) => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, n));
      running--;
      return n * 10;
    });
    assert.deepEqual(out, [50, 10, 40, 20, 30]);
    assert.equal(most, 2);
  });

  test('fails when a task fails, and starts no new ones', async () => {
    const started: number[] = [];
    await assert.rejects(
      mapLimited([1, 2, 3, 4], 1, async (n) => {
        started.push(n);
        if (n === 2) throw new Error('no');
      }),
      /no/,
    );
    assert.deepEqual(started, [1, 2]);
  });
});
