import { columnsOf, pageOf, pageSize } from './full-pages';

interface Title {
  imdbId: string;
}

const NONE: ReadonlySet<string> = new Set();

/** Titles `from`..`to` of a search (ids "t1", "t2", ...). */
function titles(from: number, to: number): Title[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({ imdbId: `t${from + i}` }));
}

const ids = (items: Title[]) => items.map((item) => item.imdbId);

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

describe('pageOf', () => {
  it('gives the real number of pages', () => {
    // "minions": 25 titles at OMDb, of which 13 can be shown.
    const all = titles(1, 25).filter((_, i) => i % 2 === 0);
    const first = pageOf(all, 1, 10, NONE);
    expect(first.total).toBe(13);
    expect(first.totalPages).toBe(2);
    expect(first.items.length).toBe(10);
    const second = pageOf(all, 2, 10, NONE);
    expect(second.totalPages).toBe(2);
    expect(ids(second.items)).toEqual(['t21', 't23', 't25']);
  });

  it('fills every page but the last, on every grid', () => {
    const all = titles(1, 47);
    for (const columns of [2, 3, 4, 5, 6]) {
      const size = pageSize(columns, 10);
      const pages = pageOf(all, 1, size, NONE).totalPages;
      const seen: string[] = [];
      for (let page = 1; page <= pages; page++) {
        const view = pageOf(all, page, size, NONE);
        if (page < pages) expect(view.items.length).toBe(size);
        seen.push(...ids(view.items));
      }
      expect(seen.length).toBe(47);
      expect(new Set(seen).size).toBe(47);
    }
  });

  it('leaves out a hidden title and moves the next one up', () => {
    const view = pageOf(titles(1, 20), 1, 10, new Set(['t3']));
    expect(view.items.length).toBe(10);
    expect(ids(view.items)).not.toContain('t3');
    expect(ids(view.items).at(-1)).toBe('t11');
    expect(view.total).toBe(19);
  });

  it('shows the last page when the asked page is beyond the end', () => {
    const view = pageOf(titles(1, 10), 5, 10, NONE);
    expect(view.page).toBe(1);
    expect(view.totalPages).toBe(1);
    expect(view.items.length).toBe(10);
  });

  it('an empty answer is one empty page', () => {
    expect(pageOf([], 1, 10, NONE)).toEqual({ items: [], total: 0, page: 1, totalPages: 1 });
  });
});
