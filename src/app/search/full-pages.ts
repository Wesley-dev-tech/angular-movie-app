/*
 * Full pages and real numbers: a page of results always fills its rows, and "Pagina 2 van 5"
 * is true from the first moment and never changes afterwards.
 *
 * OMDb answers ten titles at a time, and titles drop out on the way: some have no poster, and
 * many posters OMDb points to no longer exist. Shown as they come, such pages leave empty
 * places, and a number of pages taken from OMDb's total turns out too high as soon as you
 * page on.
 *
 * So the server reads one search as a whole and leaves those titles out (GET /api/search),
 * and only then is the list cut into pages here: a page is as many titles as fill whole rows
 * of the grid, on every screen. Only the very last page may end early.
 *
 * No Angular in this file: plain data in, plain data out.
 */

/** What is needed of a title here: its id, to leave out hidden titles. */
interface Identified {
  imdbId: string;
}

/** One full page, as the results grid shows it. */
export interface PageView<T extends Identified> {
  items: T[];
  /** How many titles there are in all. */
  total: number;
  /** The page shown: the page asked for, or the last one when that is beyond the end. */
  page: number;
  totalPages: number;
}

/**
 * As many titles as fill whole rows: the first multiple of `columns` that is at least `about`.
 * pageSize(2, 10) = 10, pageSize(4, 10) = 12, pageSize(5, 10) = 10, pageSize(6, 10) = 12.
 */
export function pageSize(columns: number, about: number): number {
  const cols = Math.max(1, Math.floor(columns) || 1);
  return cols * Math.max(1, Math.ceil(about / cols));
}

/**
 * How many items stand on the first row of a grid: that is its number of columns. The grid
 * must hold enough children to fill one row (the page's hidden ruler holds twelve).
 * 0 when the grid is not laid out (hidden).
 */
export function columnsOf(grid: { children: ArrayLike<Element> }): number {
  const cells = Array.from(grid.children) as HTMLElement[];
  const first = cells[0];
  if (!first || first.offsetWidth === 0) return 0;
  return cells.filter((cell) => cell.offsetTop === first.offsetTop).length;
}

/**
 * Page `page` of `size` titles out of all titles of a search, without the hidden ones (titles
 * whose poster did not load after all). Past the end it gives the last page.
 */
export function pageOf<T extends Identified>(
  titles: readonly T[],
  page: number,
  size: number,
  hidden: ReadonlySet<string>,
): PageView<T> {
  const shown = hidden.size ? titles.filter((title) => !hidden.has(title.imdbId)) : titles;
  const totalPages = Math.max(1, Math.ceil(shown.length / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  return {
    items: shown.slice((current - 1) * size, current * size),
    total: shown.length,
    page: current,
    totalPages,
  };
}
