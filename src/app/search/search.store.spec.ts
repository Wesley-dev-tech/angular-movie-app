import { TestBed } from '@angular/core/testing';
import { MovieApi, SearchParams } from '../api/movie-api';
import { SearchResult } from '../api/movie.models';
import { SearchStore } from './search.store';

describe('SearchStore', () => {
  let store: SearchStore;

  beforeEach(() => {
    store = TestBed.inject(SearchStore);
  });

  it('starts on the home view', () => {
    expect(store.mode()).toBe('home');
  });

  it('searches once a title has at least 2 characters', () => {
    store.query.set('b');
    expect(store.mode()).toBe('home');
    expect(store.tooShort()).toBe(true);

    store.query.set('ba');
    expect(store.mode()).toBe('search');
  });

  it('browses (discover) with only a type or a year', () => {
    store.type.set('series');
    expect(store.mode()).toBe('discover');

    store.type.set('');
    store.year.set('20');
    expect(store.mode()).toBe('home'); // not a full year yet

    store.year.set('2008');
    expect(store.mode()).toBe('discover');
  });

  it('goes back to page 1 when the query or a filter changes', () => {
    store.query.set('batman');
    store.page.set(3);
    store.type.set('movie');
    expect(store.page()).toBe(1);
  });

  it('picks a theme from the type dropdown, even with text typed', () => {
    store.query.set('the');
    store.theme.set('horror');
    expect(store.mode()).toBe('theme');
    expect(store.themeCollection()?.title).toBe('Horror');
    store.clearFilters();
    expect(store.mode()).toBe('search');
  });

  it('ignores an unknown theme id', () => {
    store.theme.set('does-not-exist');
    expect(store.mode()).toBe('home');
  });

  it('reset() clears title and filters', () => {
    store.query.set('alien');
    store.type.set('movie');
    store.year.set('1979');
    store.theme.set('horror');
    store.reset();
    expect(store.mode()).toBe('home');
    expect([store.query(), store.type(), store.year()]).toEqual(['', '', '']);
  });
});

describe('SearchStore: how a broad search is read', () => {
  /** The API pages asked for, in order. */
  let asked: number[];
  let store: SearchStore;

  /** A search with 100 API pages of ten titles; every poster exists. */
  const api = {
    cachedSearch: () => undefined,
    search: async ({ page }: SearchParams): Promise<SearchResult> => {
      asked.push(page);
      const items = Array.from({ length: 10 }, (_, i) => ({
        imdbId: `tt${page}-${i}`,
        title: `Title ${page}-${i}`,
        year: '2020',
        type: 'movie' as const,
        poster: `https://img.example/${page}-${i}.jpg`,
      }));
      return { items, total: 1000, page, totalPages: 100 };
    },
  };

  beforeEach(() => {
    asked = [];
    vi.useFakeTimers();
    vi.stubGlobal('fetch', async () => new Response(null, { status: 200 }));
    TestBed.configureTestingModule({ providers: [{ provide: MovieApi, useValue: api }] });
    store = TestBed.inject(SearchStore);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Lets the loader run for `ms`. */
  async function pass(ms: number): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
  }

  it('shows the first page from a few API pages, and reads the rest after a pause', async () => {
    store.query.set('batman');
    await pass(249);
    expect(asked).toEqual([]); // still typing, perhaps

    await pass(1);
    expect(asked).toEqual([1, 2, 3, 4, 5]); // no pause before these
    expect(store.visible()?.items.length).toBe(10); // the first page is on screen
    expect(store.busy()).toBe(true); // the number of pages is not known yet

    await pass(599);
    expect(asked.length).toBe(5);

    await pass(1);
    expect(asked.length).toBe(100);
    expect(store.busy()).toBe(false);
    expect(store.visible()?.totalPages).toBe(100);
  });

  it('a half-typed word never gets to the many requests', async () => {
    store.query.set('ba');
    await pass(250 + 300); // its first pages are in, the pause has begun
    store.query.set('bat');
    await pass(250 + 300);
    store.query.set('batman');
    await pass(250 + 600);
    // 5 for "ba", 5 for "bat", and only "batman" is read as a whole.
    expect(asked.length).toBe(5 + 5 + 100);
  });
});
