import { TestBed } from '@angular/core/testing';
import { MovieApi } from './movie-api';
import { WholeSearch } from './movie.models';

describe('MovieApi: a whole search', () => {
  /** The addresses asked for, and for each one a way to answer it. */
  let asked: string[];
  let answer: ((body: WholeSearch) => void)[];
  let api: MovieApi;

  const terms = { query: 'batman', type: '' as const, year: '' };
  const titles = (count: number): WholeSearch => ({
    items: Array.from({ length: count }, (_, i) => ({
      imdbId: `tt${i}`,
      title: `Title ${i}`,
      year: '2020',
      type: 'movie',
      poster: null,
    })),
    total: count,
    complete: count > 46,
  });

  beforeEach(() => {
    asked = [];
    answer = [];
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      asked.push(url);
      return new Promise<Response>((resolve, reject) => {
        answer.push((body) => resolve(new Response(JSON.stringify(body))));
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      });
    });
    api = TestBed.inject(MovieApi);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('asks the server for a quick answer, with the filters', async () => {
    const quick = api.wholeSearch({ query: 'the dark', type: 'movie', year: '2008' }, true);
    expect(asked).toEqual(['/api/search?search=the+dark&type=movie&year=2008&quick=1']);
    answer[0]!(titles(46));
    expect((await quick).complete).toBe(false);
  });

  it('keeps the beginning and the whole search: neither is asked for twice', async () => {
    const quick = api.wholeSearch(terms, true);
    answer[0]!(titles(46));
    await quick;
    expect(api.cachedWholeSearch(terms)).toBeUndefined();
    expect((await api.wholeSearch(terms, true)).total).toBe(46);

    const whole = api.wholeSearch(terms, false);
    answer[1]!(titles(186));
    await whole;
    expect(api.cachedWholeSearch(terms)?.total).toBe(186);
    expect((await api.wholeSearch(terms, true)).total).toBe(186); // quick now gives all
    expect(asked).toEqual(['/api/search?search=batman&quick=1', '/api/search?search=batman']);
  });

  it('a quick answer that is already the whole search is kept as such', async () => {
    const quick = api.wholeSearch(terms, true);
    answer[0]!(titles(186));
    await quick;
    expect(api.cachedWholeSearch(terms)?.total).toBe(186);
  });

  it('two callers share one request for the whole search', async () => {
    const first = api.wholeSearch(terms, false);
    const second = api.wholeSearch(terms, false);
    expect(asked.length).toBe(1);
    answer[0]!(titles(186));
    expect((await first).total).toBe(186);
    expect((await second).total).toBe(186);
  });

  it('a quick request can be called off', async () => {
    const stop = new AbortController();
    const quick = api.wholeSearch(terms, true, stop.signal);
    stop.abort();
    await expect(quick).rejects.toBeDefined();
  });
});
