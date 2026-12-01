import { Injectable, inject, resource, signal } from '@angular/core';
import { MovieApi, abortableDelay } from './movie-api';

/** Hover must last this long before we prefetch, so sweeping the mouse over a grid costs nothing. */
const HOVER_INTENT_MS = 150;

/**
 * Loads a title's details in the background while the user hovers or focuses its card.
 * Purely signal-driven: a card sets `target`, and the resource below does the work.
 * MovieApi caches the (shared) request, so the detail page opens without waiting.
 */
@Injectable({ providedIn: 'root' })
export class PrefetchStore {
  private readonly api = inject(MovieApi);

  /** The imdbId the user is pointing at, if any. */
  readonly target = signal<string | undefined>(undefined);

  private readonly prefetch = resource({
    params: () => this.target(),
    loader: async ({ params, abortSignal }) => {
      // A new target aborts this wait; once the request starts it is shared and cached.
      await abortableDelay(HOVER_INTENT_MS, abortSignal);
      return this.api.details(params);
    },
  });
}
