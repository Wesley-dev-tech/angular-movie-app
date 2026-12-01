import { JsonCollection } from './json-collection.ts';
import type { Favorite, MovieSummary } from './types.ts';

export interface FavoriteRepository {
  list(): Promise<Favorite[]>;
  get(imdbId: string): Promise<Favorite | undefined>;
  /** Returns undefined when the favorite already exists. */
  add(movie: MovieSummary, note?: string): Promise<Favorite | undefined>;
  update(
    imdbId: string,
    patch: { note?: string; watched?: boolean },
  ): Promise<Favorite | undefined>;
  remove(imdbId: string): Promise<boolean>;
}

/** Favorites stored in a JSON file (or in memory when no file is given). */
export class JsonFileFavorites implements FavoriteRepository {
  private readonly store: JsonCollection<Favorite>;

  constructor(file?: string) {
    this.store = new JsonCollection<Favorite>((f) => f.imdbId, file);
  }

  async list(): Promise<Favorite[]> {
    return (await this.store.values()).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }

  get(imdbId: string): Promise<Favorite | undefined> {
    return this.store.get(imdbId);
  }

  async add(movie: MovieSummary, note = ''): Promise<Favorite | undefined> {
    if (await this.store.get(movie.imdbId)) return undefined;
    const now = new Date().toISOString();
    return this.store.set({ ...movie, note, watched: false, addedAt: now, updatedAt: now });
  }

  async update(
    imdbId: string,
    patch: { note?: string; watched?: boolean },
  ): Promise<Favorite | undefined> {
    const current = await this.store.get(imdbId);
    if (!current) return undefined;
    return this.store.set({
      ...current,
      ...(patch.note !== undefined && { note: patch.note }),
      ...(patch.watched !== undefined && { watched: patch.watched }),
      updatedAt: new Date().toISOString(),
    });
  }

  remove(imdbId: string): Promise<boolean> {
    return this.store.delete(imdbId);
  }
}
