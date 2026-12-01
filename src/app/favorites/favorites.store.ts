import { Injectable, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { ApiError, Favorite, FavoritePatch, MovieSummary } from '../api/movie.models';
import { syncQueue } from '../api/sync-queue';
import { UserData } from '../api/user-data';

/** One change waiting to be saved (REST API locally, the browser online). */
type Mutation =
  | { kind: 'add'; imdbId: string; movie: MovieSummary }
  | { kind: 'update'; imdbId: string; patch: FavoritePatch }
  | { kind: 'remove'; imdbId: string };

/**
 * Favorites, fully signal-driven:
 * - `list` (resource) loads the saved favorites (UserData: REST API or browser)
 * - `items` (linkedSignal) is the local copy; changes show at once (optimistic)
 *   and it resets whenever the list reloads from the server
 * - changes are saved one by one through a syncQueue
 */
@Injectable({ providedIn: 'root' })
export class FavoritesStore {
  private readonly data = inject(UserData);

  private readonly list = resource({
    loader: ({ abortSignal }) => this.data.listFavorites(abortSignal),
  });

  readonly items = linkedSignal<Favorite[]>(() => (this.list.hasValue() ? this.list.value() : []));
  readonly ids = computed(() => new Set(this.items().map((f) => f.imdbId)));
  readonly count = computed(() => this.items().length);
  readonly loading = this.list.isLoading;
  readonly loadError = computed(() =>
    this.list.error() ? 'Je favorieten konden niet geladen worden.' : '',
  );

  /** Last failed change, shown as a message. */
  readonly error = signal('');

  private readonly sync = syncQueue<Mutation, Favorite | null>({
    send: (m) => this.send(m),
    onDone: (_m, saved, rest) => {
      // Take the server's version, unless a newer local change for it is still queued.
      if (saved && !rest.some((m) => m.imdbId === saved.imdbId)) {
        this.items.update((list) => list.map((f) => (f.imdbId === saved.imdbId ? saved : f)));
      }
    },
    onError: (_m, err) => {
      this.error.set(err instanceof ApiError ? err.message : 'Je favorieten bewaren is mislukt.');
      this.list.reload(); // resync with what the server really has
    },
  });
  readonly saving = this.sync.pending;

  has(imdbId: string): boolean {
    return this.ids().has(imdbId);
  }

  toggle(movie: MovieSummary): void {
    if (this.has(movie.imdbId)) this.remove(movie.imdbId);
    else this.add(movie);
  }

  add(movie: MovieSummary): void {
    if (this.has(movie.imdbId)) return;
    const now = new Date().toISOString();
    const { imdbId, title, year, type, poster } = movie;
    this.items.update((list) => [
      { imdbId, title, year, type, poster, note: '', watched: false, addedAt: now, updatedAt: now },
      ...list,
    ]);
    this.push({ kind: 'add', imdbId, movie });
  }

  update(imdbId: string, patch: FavoritePatch): void {
    this.items.update((list) => list.map((f) => (f.imdbId === imdbId ? { ...f, ...patch } : f)));
    this.push({ kind: 'update', imdbId, patch });
  }

  remove(imdbId: string): void {
    this.items.update((list) => list.filter((f) => f.imdbId !== imdbId));
    this.push({ kind: 'remove', imdbId });
  }

  dismissError(): void {
    this.error.set('');
  }

  private push(mutation: Mutation): void {
    this.error.set('');
    this.sync.push(mutation);
  }

  /** Sends one change. Already-done states (409 on add, 404 on remove) count as success. */
  private async send(m: Mutation): Promise<Favorite | null> {
    try {
      switch (m.kind) {
        case 'add':
          return await this.data.addFavorite(m.movie);
        case 'update':
          return await this.data.updateFavorite(m.imdbId, m.patch);
        case 'remove':
          await this.data.removeFavorite(m.imdbId);
          return null;
      }
    } catch (err) {
      const alreadyDone =
        err instanceof ApiError &&
        ((m.kind === 'add' && err.status === 409) || (m.kind === 'remove' && err.status === 404));
      if (alreadyDone) return null;
      throw err;
    }
  }
}
