import { Injectable, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MovieApi, SearchParams, abortableDelay } from '../api/movie-api';
import { ApiError, MediaType, SearchResult } from '../api/movie.models';

const DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;

/**
 * All search state lives here as signals. It is provided in root, so the query,
 * filters and results survive navigating to a detail page and back.
 */
@Injectable({ providedIn: 'root' })
export class SearchStore {
  private readonly api = inject(MovieApi);

  // ── user input ──────────────────────────────────────────────
  readonly query = signal('');
  readonly type = signal<MediaType>('');
  readonly year = signal('');

  private readonly trimmedQuery = computed(() => this.query().trim());
  /** The year filter, only when it is a complete 4-digit year. */
  readonly validYear = computed(() => (/^\d{4}$/.test(this.year()) ? this.year() : ''));

  /** Back to page 1 whenever the query or a filter changes. */
  readonly page = linkedSignal({
    source: () => [this.trimmedQuery(), this.type(), this.validYear()] as const,
    computation: () => 1,
    equal: () => false,
  });

  readonly tooShort = computed(() => {
    const q = this.trimmedQuery();
    return q.length > 0 && q.length < MIN_QUERY_LENGTH;
  });

  readonly hasFilters = computed(() => !!this.type() || !!this.validYear());

  /**
   * - `search`: a title is typed (type/year narrow it down)
   * - `discover`: no title, but a type and/or year is set: browse by filter
   * - `home`: nothing set: show the curated rows
   */
  readonly mode = computed<'search' | 'discover' | 'home'>(() => {
    const q = this.trimmedQuery();
    if (q.length >= MIN_QUERY_LENGTH) return 'search';
    if (q.length === 0 && this.hasFilters()) return 'discover';
    return 'home';
  });

  // ── async data ──────────────────────────────────────────────
  private lastTerms = '';

  /**
   * The search itself. Whenever `params` changes, Angular aborts the running
   * loader (via `abortSignal`) and starts a new one. The loader first waits
   * DEBOUNCE_MS, so fast typing aborts during the wait and sends no request.
   * Paging skips the wait, because a click should respond at once.
   * Without a title, the API's discover endpoint is used (see MovieApi).
   */
  readonly results = resource({
    params: (): SearchParams | undefined => {
      const mode = this.mode();
      if (mode === 'home') return undefined;
      const query = mode === 'search' ? this.trimmedQuery() : '';
      return { query, type: this.type(), year: this.validYear(), page: this.page() };
    },
    loader: async ({ params, abortSignal }) => {
      const terms = `${params.query}|${params.type}|${params.year}`;
      const cached = this.api.cachedSearch(params);
      // Seen before? Answer at once. Paging also skips the wait.
      if (!cached && terms !== this.lastTerms) await abortableDelay(DEBOUNCE_MS, abortSignal);
      this.lastTerms = terms;
      if (cached) return cached;
      return this.api.search(params, abortSignal);
    },
  });

  /** Keeps the previous page visible while the next one loads, so nothing flickers. */
  readonly visible = linkedSignal<
    { status: string; page: SearchResult | undefined },
    SearchResult | undefined
  >({
    source: () => ({
      status: this.results.status(),
      page: this.results.hasValue() ? this.results.value() : undefined,
    }),
    computation: ({ status, page }, previous) =>
      status === 'loading' || status === 'reloading' ? (page ?? previous?.value) : page,
  });

  readonly loading = this.results.isLoading;

  readonly error = computed(() => {
    const err = this.results.error();
    if (!err) return undefined;
    return err instanceof ApiError ? err : new ApiError('Er ging iets mis.', 0, 'UNKNOWN');
  });

  // ── actions ─────────────────────────────────────────────────
  goToPage(page: number): void {
    const total = this.visible()?.totalPages ?? 1;
    this.page.set(Math.min(Math.max(1, page), total));
  }

  /** Back to the start: no title, no filters, so the home rows show again. */
  reset(): void {
    this.query.set('');
    this.clearFilters();
  }

  clearFilters(): void {
    this.type.set('');
    this.year.set('');
  }
}
