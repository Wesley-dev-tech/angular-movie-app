import { Injectable, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { ApiError, MovieSummary, UserRating } from '../api/movie.models';
import { syncQueue } from '../api/sync-queue';
import { UserData } from '../api/user-data';

type Mutation =
  | { kind: 'set'; imdbId: string; movie: MovieSummary; stars: number }
  | { kind: 'remove'; imdbId: string };

/** Short Dutch word per star count, shown next to the stars. */
export const STAR_WORDS = ['', 'Slecht', 'Matig', 'Oké', 'Goed', 'Geweldig'] as const;

/**
 * The user's own star ratings (1–5), signal-driven like the favorites:
 * a resource for the list, a linkedSignal as optimistic local copy, a syncQueue to save.
 */
@Injectable({ providedIn: 'root' })
export class RatingsStore {
  private readonly data = inject(UserData);

  private readonly list = resource({
    loader: ({ abortSignal }) => this.data.listRatings(abortSignal),
  });

  readonly items = linkedSignal<UserRating[]>(() =>
    this.list.hasValue() ? this.list.value() : [],
  );
  /** imdbId -> stars, for quick lookups in cards and the detail page. */
  readonly starsById = computed(() => new Map(this.items().map((r) => [r.imdbId, r.stars])));
  readonly count = computed(() => this.items().length);
  readonly loading = this.list.isLoading;

  readonly error = signal('');

  private readonly sync = syncQueue<Mutation, UserRating | null>({
    send: (m) => this.send(m),
    onDone: (_m, saved, rest) => {
      if (saved && !rest.some((m) => m.imdbId === saved.imdbId)) {
        this.items.update((list) => list.map((r) => (r.imdbId === saved.imdbId ? saved : r)));
      }
    },
    onError: (_m, err) => {
      this.error.set(err instanceof ApiError ? err.message : 'Je score bewaren is mislukt.');
      this.list.reload();
    },
  });
  readonly saving = this.sync.pending;

  starsFor(imdbId: string): number {
    return this.starsById().get(imdbId) ?? 0;
  }

  rate(movie: MovieSummary, stars: number): void {
    const now = new Date().toISOString();
    const { imdbId, title, year, type, poster } = movie;
    this.items.update((list) => {
      const existing = list.find((r) => r.imdbId === imdbId);
      const next: UserRating = {
        imdbId,
        title,
        year,
        type,
        poster,
        stars,
        ratedAt: existing?.ratedAt ?? now,
        updatedAt: now,
      };
      return [next, ...list.filter((r) => r.imdbId !== imdbId)];
    });
    this.error.set('');
    this.sync.push({ kind: 'set', imdbId, movie, stars });
  }

  clear(imdbId: string): void {
    this.items.update((list) => list.filter((r) => r.imdbId !== imdbId));
    this.error.set('');
    this.sync.push({ kind: 'remove', imdbId });
  }

  private async send(m: Mutation): Promise<UserRating | null> {
    if (m.kind === 'set') return this.data.setRating(m.movie, m.stars);
    try {
      await this.data.removeRating(m.imdbId);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404)) throw err; // 404: already gone
    }
    return null;
  }
}
