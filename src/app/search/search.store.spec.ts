import { TestBed } from '@angular/core/testing';
import { MovieApi, SearchTerms } from '../api/movie-api';
import { WholeSearch } from '../api/movie.models';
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

describe('SearchStore: how a search is read', () => {
  /** What was asked of the API, in order. */
  let asked: string[];
  /** How many titles the search has in all. */
  let size: number;
  let store: SearchStore;

  const titles = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      imdbId: `tt${i}`,
      title: `Title ${i}`,
      year: '2020',
      type: 'movie',
      poster: `https://img.example/${i}.jpg`,
    }));

  /** True: whole answers stay away until release() is called. */
  let hold: boolean;
  let release: () => void;
  const whole = new Map<string, WholeSearch>();

  /**
   * A server that knows no search yet: a quick answer gives at most the first 46 titles.
   * Like MovieApi it remembers a whole search that is in.
   */
  const api = {
    cachedWholeSearch: ({ query }: SearchTerms) => whole.get(query),
    wholeSearch: async ({ query }: SearchTerms, quick: boolean): Promise<WholeSearch> => {
      asked.push(`${quick ? 'quick' : 'whole'} ${query}`);
      if (!quick && hold) await new Promise<void>((resolve) => (release = resolve));
      const items = titles(quick ? Math.min(size, 46) : size);
      const answer = { items, total: items.length, complete: items.length === size };
      if (answer.complete) whole.set(query, answer);
      return answer;
    },
  };

  beforeEach(() => {
    asked = [];
    size = 186;
    hold = false;
    whole.clear();
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [{ provide: MovieApi, useValue: api }] });
    store = TestBed.inject(SearchStore);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Lets the loader run for `ms`. */
  async function pass(ms: number): Promise<void> {
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
  }

  it('shows the first page from a quick answer, and asks for the rest after a pause', async () => {
    store.query.set('batman');
    await pass(249);
    expect(asked).toEqual([]); // still typing, perhaps

    await pass(1);
    expect(asked).toEqual(['quick batman']);
    expect(store.visible()?.items.length).toBe(10); // the first page is on screen
    expect(store.busy()).toBe(true); // the number of pages is not known yet

    await pass(599);
    expect(asked).toEqual(['quick batman']);

    await pass(1);
    expect(asked).toEqual(['quick batman', 'whole batman']);
    expect(store.busy()).toBe(false);
    expect(store.visible()?.totalPages).toBe(19);
  });

  it('a search the quick answer holds completely needs one request', async () => {
    size = 13;
    store.query.set('minions');
    await pass(250);
    expect(asked).toEqual(['quick minions']);
    expect(store.busy()).toBe(false);
    expect(store.visible()?.totalPages).toBe(2);
    await pass(1000);
    expect(asked).toEqual(['quick minions']);
  });

  it('a half-typed word never gets to the whole search', async () => {
    store.query.set('ba');
    await pass(250 + 300); // its quick answer is in, the pause has begun
    store.query.set('bat');
    await pass(250 + 300);
    store.query.set('batman');
    await pass(250 + 600);
    expect(asked).toEqual(['quick ba', 'quick bat', 'quick batman', 'whole batman']);
  });

  it('browsing by type is picked from a menu: no pause before the rest', async () => {
    store.type.set('series');
    await pass(250);
    expect(asked).toEqual(['quick ', 'whole ']);
    expect(store.busy()).toBe(false);
  });

  it('paging on once the rest is asked for does not wait again', async () => {
    store.query.set('batman');
    await pass(250 + 600);
    expect(asked).toEqual(['quick batman', 'whole batman']);
    expect(store.visible()?.totalPages).toBe(19); // on screen, as the page shows it
    hold = true; // the next whole answer stays away for now
    store.hide('tt3'); // a poster did not load after all: the page is cut again
    store.goToPage(2);
    await pass(1);
    expect(store.visible()?.page).toBe(2);
    expect(store.visible()?.items.length).toBe(10);
  });

  it('paging on while only the beginning is in shows that page, and waits once more', async () => {
    hold = true;
    store.query.set('batman');
    await pass(250 + 300); // first page on screen, the pause has begun
    store.goToPage(2);
    await pass(1);
    expect(store.visible()?.page).toBe(2); // a full page of the beginning
    expect(store.busy()).toBe(true);
    await pass(599);
    expect(asked.at(-1)).toBe('whole batman');
    release();
    await pass(1);
    expect(store.busy()).toBe(false);
    expect(store.visible()?.totalPages).toBe(19);
  });
});
