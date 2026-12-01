import { Injectable, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { ApiKeyStore } from '../omdb/api-key.store';
import { OmdbClient, SearchParams, abortableDelay } from '../omdb/omdb.client';
import { MediaType, OmdbApiError, SearchPage } from '../omdb/omdb.models';

const DEBOUNCE_MS = 400;
const MIN_QUERY_LENGTH = 2;

/**
 * All search state lives here as signals. It is provided in root, so the query,
 * filters and results survive navigating to a detail page and back.
 */
@Injectable({ providedIn: 'root' })
export class SearchStore {
  private readonly client = inject(OmdbClient);
  private readonly apiKey = inject(ApiKeyStore);

  // ── user input ──────────────────────────────────────────────
  readonly query = signal('');
  readonly type = signal<MediaType>('');
  readonly year = signal('');

  private readonly trimmedQuery = computed(() => this.query().trim());
  private readonly validYear = computed(() => (/^\d{4}$/.test(this.year()) ? this.year() : ''));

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

  // ── async data ──────────────────────────────────────────────
  private lastTerms = '';

  /**
   * The search itself. Whenever `params` changes, Angular aborts the in-flight
   * loader (via `abortSignal`) and starts a new one. The loader first waits
   * DEBOUNCE_MS, so typing quickly aborts during the wait and no request is sent.
   * Paging skips the wait, because a click should respond at once.
   */
  readonly results = resource({
    params: (): SearchParams | undefined => {
      const query = this.trimmedQuery();
      if (!this.apiKey.hasKey() || query.length < MIN_QUERY_LENGTH) return undefined;
      // Read the key so a new key re-runs the search.
      this.apiKey.key();
      return { query, type: this.type(), year: this.validYear(), page: this.page() };
    },
    loader: async ({ params, abortSignal }) => {
      const terms = `${params.query}|${params.type}|${params.year}`;
      if (terms !== this.lastTerms) await abortableDelay(DEBOUNCE_MS, abortSignal);
      this.lastTerms = terms;
      return this.client.search(params, abortSignal);
    },
  });

  /** Keeps the previous page visible while the next one loads, so nothing flickers. */
  readonly visible = linkedSignal<{ status: string; page: SearchPage | undefined }, SearchPage | undefined>({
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
    if (err instanceof OmdbApiError) return err;
    return new OmdbApiError('Could not reach OMDb. Check your connection.', 'other');
  });

  // ── actions ─────────────────────────────────────────────────
  goToPage(page: number): void {
    const total = this.visible()?.totalPages ?? 1;
    this.page.set(Math.min(Math.max(1, page), total));
  }

  reset(): void {
    this.query.set('');
    this.type.set('');
    this.year.set('');
  }
}
