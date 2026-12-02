import { ApiPage, Feed, columnsOf, pageSize } from './full-pages';

interface Title {
  imdbId: string;
}

const NONE: ReadonlySet<string> = new Set();

/** An API page of a search with titles `from`..`to` (ids "t1", "t2", ...). */
function apiPage(from: number, to: number, extra: Partial<ApiPage<Title>> = {}): ApiPage<Title> {
  const items = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({
    imdbId: `t${from + i}`,
  }));
  return { items, totalPages: 10, ...extra };
}

const ids = (items: Title[]) => items.map((item) => item.imdbId);

/** Everything read so far counts as checked, and the titles in `gone` have no poster. */
function settle(feed: Feed<Title>, ...gone: string[]): void {
  feed.settle(feed.unchecked(), new Set(gone));
}

describe('pageSize', () => {
  it('is always whole rows of the grid, at least about the asked number', () => {
    expect([2, 3, 4, 5, 6, 7].map((columns) => pageSize(columns, 10))).toEqual([
      10, 12, 12, 10, 12, 14,
    ]);
    expect([2, 3, 4, 5, 6].map((columns) => pageSize(columns, 30))).toEqual([30, 30, 32, 30, 30]);
    for (let columns = 1; columns <= 12; columns++) {
      expect(pageSize(columns, 10) % columns).toBe(0);
      expect(pageSize(columns, 10)).toBeGreaterThanOrEqual(10);
    }
  });

  it('survives a column count that makes no sense', () => {
    expect(pageSize(0, 10)).toBe(10);
    expect(pageSize(Number.NaN, 10)).toBe(10);
  });
});

describe('columnsOf', () => {
  const grid = (tops: number[], width = 100) => ({
    children: tops.map((offsetTop) => ({ offsetTop, offsetWidth: width })) as unknown as Element[],
  });

  it('counts the items on the first row', () => {
    expect(columnsOf(grid([0, 0, 28, 28, 56, 56]))).toBe(2);
    expect(columnsOf(grid([0, 0, 0, 0, 0, 28, 28, 28, 28, 28, 56, 56]))).toBe(5);
  });

  it('is 0 for a grid that is not laid out', () => {
    expect(columnsOf(grid([]))).toBe(0);
    expect(columnsOf(grid([0, 0, 0], 0))).toBe(0);
  });
});

describe('Feed', () => {
  it('reads the first API page alone, then in batches, up to its limit', () => {
    const feed = new Feed<Title>(100);
    expect(feed.pagesToFetch()).toBe(1);
    feed.add(1, apiPage(1, 10, { totalPages: 66 }));
    expect(feed.left).toBe(65);
    expect(feed.pagesToFetch()).toBe(50);
    for (let n = 2; n <= 51; n++) feed.add(n, apiPage(n * 10 - 9, n * 10, { totalPages: 66 }));
    expect(feed.pagesToFetch()).toBe(15); // the last batch is what is left
    for (let n = 52; n <= 66; n++) feed.add(n, apiPage(n * 10 - 9, n * 10, { totalPages: 66 }));
    expect(feed.done).toBe(true);
    expect(feed.items.length).toBe(660);
  });

  it('stops at its limit, whatever the API has', () => {
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 10, { totalPages: 66 }));
    expect(feed.pagesToFetch()).toBe(4);
    for (let n = 2; n <= 5; n++) feed.add(n, apiPage(n * 10 - 9, n * 10, { totalPages: 66 }));
    expect(feed.done).toBe(true);
    expect(feed.add(6, apiPage(51, 60, { totalPages: 66 }))).toBe(false);
    expect(feed.items.length).toBe(50);
  });

  it('goes on without an API page that could not be read', () => {
    const feed = new Feed<Title>(100);
    feed.add(1, apiPage(1, 10, { totalPages: 3 }));
    expect(feed.skip(3)).toBe(false); // not its turn
    expect(feed.skip(2)).toBe(true);
    expect(feed.done).toBe(false);
    feed.add(3, apiPage(21, 25, { totalPages: 3 }));
    expect(feed.done).toBe(true);
    expect(feed.items.length).toBe(15);
    // Also when it is the last one.
    const other = new Feed<Title>(100);
    other.add(1, apiPage(1, 10, { totalPages: 2 }));
    other.skip(2);
    expect(other.done).toBe(true);
  });

  it('reads no further than the API has pages', () => {
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 10, { totalPages: 3 }));
    expect(feed.pagesToFetch()).toBe(2);
    feed.add(2, apiPage(11, 20, { totalPages: 3 }));
    expect(feed.done).toBe(false);
    feed.add(3, apiPage(21, 21, { totalPages: 3 }));
    expect(feed.done).toBe(true);
  });

  it('browsing goes on while the API says there is more', () => {
    const more = { totalPages: 2, hasMore: true };
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 38, more));
    expect(feed.pagesToFetch()).toBe(4); // the API only says "more": take all the limit allows
    feed.add(2, apiPage(39, 75, more));
    feed.add(3, apiPage(76, 80, { totalPages: 3, hasMore: false }));
    expect(feed.done).toBe(true);
    expect(feed.items.length).toBe(80);
  });

  it('is ready only when everything is read and every poster is checked', () => {
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 10, { totalPages: 2 }));
    settle(feed);
    expect(feed.ready).toBe(false); // one API page to go
    feed.add(2, apiPage(11, 14, { totalPages: 2 }));
    expect(feed.ready).toBe(false); // read, but four posters unchecked
    expect(ids(feed.unchecked())).toEqual(['t11', 't12', 't13', 't14']);
    settle(feed);
    expect(feed.ready).toBe(true);
  });

  it('knows when its first pages are certain, while the rest is still being read', () => {
    const feed = new Feed<Title>(100);
    feed.add(1, apiPage(1, 10, { totalPages: 66 }));
    expect(feed.firm(10, NONE)).toBe(false); // posters not checked yet
    settle(feed, 't4');
    expect(feed.firm(9, NONE)).toBe(true);
    expect(feed.firm(10, NONE)).toBe(false); // only nine left: page 1 is not full yet
    feed.add(2, apiPage(11, 20, { totalPages: 66 }));
    expect(feed.firm(10, NONE)).toBe(false); // the tenth is read, but unchecked
    settle(feed);
    expect(feed.firm(10, NONE)).toBe(true);
    // What is shown now is exactly what page 1 will be when everything is read.
    const early = ids(feed.view(1, 10, NONE).items);
    for (let n = 3; n <= 66; n++) feed.add(n, apiPage(n * 10 - 9, n * 10, { totalPages: 66 }));
    settle(feed, 't25', 't300');
    expect(ids(feed.view(1, 10, NONE).items)).toEqual(early);
  });

  it('gives the real number of pages, once and for all', () => {
    // "minions": three API pages, but twelve of the 25 titles have a poster that is gone.
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 10, { totalPages: 3 }));
    feed.add(2, apiPage(11, 20, { totalPages: 3 }));
    feed.add(3, apiPage(21, 25, { totalPages: 3 }));
    settle(feed, ...[2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24].map((n) => `t${n}`));

    const first = feed.view(1, 10, NONE);
    expect(first.total).toBe(13);
    expect(first.totalPages).toBe(2);
    expect(first.items.length).toBe(10);
    const second = feed.view(2, 10, NONE);
    expect(second.totalPages).toBe(2);
    expect(ids(second.items)).toEqual(['t21', 't23', 't25']);
  });

  it('fills every page but the last, on every grid', () => {
    const feed = new Feed<Title>(5);
    for (let n = 1; n <= 5; n++) feed.add(n, apiPage(n * 10 - 9, n * 10, { totalPages: 66 }));
    settle(feed, 't3', 't17', 't18');
    for (const columns of [2, 3, 4, 5, 6]) {
      const size = pageSize(columns, 10);
      const pages = feed.view(1, size, NONE).totalPages;
      const seen: string[] = [];
      for (let page = 1; page <= pages; page++) {
        const view = feed.view(page, size, NONE);
        if (page < pages) expect(view.items.length).toBe(size);
        seen.push(...ids(view.items));
      }
      expect(seen.length).toBe(47);
      expect(new Set(seen).size).toBe(47);
    }
  });

  it('leaves out a hidden title and moves the next one up', () => {
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 10, { totalPages: 2 }));
    feed.add(2, apiPage(11, 20, { totalPages: 2 }));
    settle(feed);
    const view = feed.view(1, 10, new Set(['t3']));
    expect(view.items.length).toBe(10);
    expect(ids(view.items)).not.toContain('t3');
    expect(ids(view.items).at(-1)).toBe('t11');
    expect(view.total).toBe(19);
  });

  it('keeps every title once, also when API pages overlap', () => {
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 10));
    feed.add(2, apiPage(8, 17));
    expect(feed.items.length).toBe(17);
  });

  it('takes API pages in order, each one once', () => {
    const feed = new Feed<Title>(5);
    expect(feed.add(2, apiPage(11, 20))).toBe(false);
    expect(feed.add(1, apiPage(1, 10))).toBe(true);
    expect(feed.add(1, apiPage(1, 10))).toBe(false);
    expect(feed.pages).toBe(1);
    expect(feed.items.length).toBe(10);
  });

  it('shows the last page when the asked page is beyond the end', () => {
    const feed = new Feed<Title>(5);
    feed.add(1, apiPage(1, 10, { totalPages: 1 }));
    settle(feed);
    const view = feed.view(5, 10, NONE);
    expect(view.page).toBe(1);
    expect(view.totalPages).toBe(1);
    expect(view.items.length).toBe(10);
  });

  it('an empty answer is one empty page', () => {
    const feed = new Feed<Title>(5);
    feed.add(1, { items: [], totalPages: 0 });
    expect(feed.ready).toBe(true);
    expect(feed.view(1, 10, NONE)).toEqual({ items: [], total: 0, page: 1, totalPages: 1 });
  });
});
