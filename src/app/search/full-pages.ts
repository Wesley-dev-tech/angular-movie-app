/*
 * Full pages and real numbers: a page of results always fills its rows, and "Pagina 2 van 5"
 * is true from the first moment and never changes afterwards.
 *
 * The API answers in pages of its own size, and titles drop out on the way: the server leaves
 * out titles without a poster, and many posters OMDb points to no longer exist. Shown as they
 * come, such pages leave empty places, and a number of pages taken from the API's total turns
 * out too high as soon as you page on.
 *
 * So one search is read as a whole (a Feed: every API page there is), its posters are checked,
 * and only then is it cut into pages here: a page is as many titles as fill whole rows of the
 * grid, on every screen. Only the very last page may end early.
 *
 * No Angular in this file: plain data in, plain data out.
 */

/** What a feed keeps of a title: its id, to recognise doubles and hidden titles. */
interface Identified {
  imdbId: string;
}

/** One page as the API returns it. */
export interface ApiPage<T extends Identified> {
  items: T[];
  totalPages: number;
  /** Browsing by type or year: is there a next page? (A search says it with totalPages.) */
  hasMore?: boolean;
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

/** API pages requested side by side: a search with many results is read in such batches. */
const BATCH = 50;

/**
 * All results of one search, read from the API page by page and kept as one list. It reads at
 * most `limit` API pages: what it holds then is all there is to page through.
 */
export class Feed<T extends Identified> {
  /** Every title read so far, in order, each one once. */
  readonly items: T[] = [];
  private readonly ids = new Set<string>();
  /** Titles whose poster is not checked yet (see settle). */
  private readonly open = new Set<T>();
  /** API pages read so far. */
  pages = 0;
  /** True when nothing more will be read: the API has no further page, or the limit is reached. */
  done = false;
  /** How many API pages there are, when the API says so (a search); browsing only says "more". */
  private known = Infinity;

  constructor(private readonly limit: number) {}

  /**
   * Takes in API page `n`. Pages are taken in order, each one once: any other page is ignored
   * (two loads of the same search can overlap). Returns whether it was taken in.
   */
  add(n: number, page: ApiPage<T>): boolean {
    if (this.done || n !== this.pages + 1) return false;
    for (const item of page.items) {
      if (this.ids.has(item.imdbId)) continue;
      this.ids.add(item.imdbId);
      this.items.push(item);
      this.open.add(item);
    }
    this.pages = n;
    if (page.hasMore === undefined) this.known = page.totalPages;
    const last = page.hasMore === undefined ? n >= page.totalPages : !page.hasMore;
    this.done = last || n >= this.limit;
    return true;
  }

  /**
   * API page `n` could not be read (OMDb has a few broken records): go on without it, like
   * an empty page. Returns whether it was the page that was due.
   */
  skip(n: number): boolean {
    if (this.done || n !== this.pages + 1) return false;
    this.pages = n;
    this.done = n >= Math.min(this.limit, this.known);
    return true;
  }

  /** How many API pages are still to be read (browsing only knows "more": up to the limit). */
  get left(): number {
    return this.done ? 0 : Math.max(1, Math.min(this.limit, this.known) - this.pages);
  }

  /** How many API pages to request next: the first one alone, then a batch side by side. */
  pagesToFetch(): number {
    return this.pages === 0 ? 1 : Math.min(this.left, BATCH);
  }

  /** The titles whose poster still has to be checked. */
  unchecked(): T[] {
    return [...this.open];
  }

  /**
   * The posters of `checked` are checked: the titles in `gone` have none that loads, so they
   * leave the feed for good. What stays can be counted on.
   */
  settle(checked: readonly T[], gone: ReadonlySet<string>): void {
    for (const item of checked) this.open.delete(item);
    if (gone.size === 0) return;
    const kept = this.items.filter((item) => !gone.has(item.imdbId));
    this.items.length = 0;
    this.items.push(...kept);
  }

  /**
   * Are the first `count` titles certain already (read, poster checked)? Then the pages they
   * fill can be shown while the rest of the search is still being read: they will not change.
   */
  firm(count: number, hidden: ReadonlySet<string>): boolean {
    let certain = 0;
    for (const item of this.items) {
      if (hidden.has(item.imdbId)) continue;
      if (this.open.has(item)) return false;
      if (++certain >= count) return true;
    }
    return false;
  }

  /** True when everything is read and checked: the numbers of view() are final. */
  get ready(): boolean {
    return this.done && this.open.size === 0;
  }

  /** Page `page` of `size` titles, without the hidden ones. Past the end it gives the last page. */
  view(page: number, size: number, hidden: ReadonlySet<string>): PageView<T> {
    const shown = hidden.size ? this.items.filter((item) => !hidden.has(item.imdbId)) : this.items;
    const totalPages = Math.max(1, Math.ceil(shown.length / size));
    const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
    return {
      items: shown.slice((current - 1) * size, current * size),
      total: shown.length,
      page: current,
      totalPages,
    };
  }
}
