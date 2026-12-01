import { Injectable, inject } from '@angular/core';
import { MovieApi } from './movie-api';
import { Favorite, FavoritePatch, MovieSummary, UserRating } from './movie.models';

/**
 * Where the user's own data (favorites and star ratings) lives. Two implementations:
 *
 * - `ApiUserData`: the Filmkompas REST API (/api/favorites, /api/ratings), used locally
 *   with the Express server and its JSON files.
 * - `BrowserUserData`: localStorage, used by the public online version (Vercel): every
 *   visitor keeps their own list, and nobody can change someone else's.
 *
 * The stores (FavoritesStore, RatingsStore) only talk to this class; app.config picks the
 * implementation (the Vercel build sets USER_DATA_IN_BROWSER).
 */
export abstract class UserData {
  abstract listFavorites(signal?: AbortSignal): Promise<Favorite[]>;
  abstract addFavorite(movie: MovieSummary): Promise<Favorite>;
  abstract updateFavorite(imdbId: string, patch: FavoritePatch): Promise<Favorite>;
  abstract removeFavorite(imdbId: string): Promise<void>;
  abstract listRatings(signal?: AbortSignal): Promise<UserRating[]>;
  abstract setRating(movie: MovieSummary, stars: number): Promise<UserRating>;
  abstract removeRating(imdbId: string): Promise<void>;
}

/** The REST API. */
@Injectable()
export class ApiUserData extends UserData {
  private readonly api = inject(MovieApi);

  listFavorites(signal?: AbortSignal): Promise<Favorite[]> {
    return this.api.listFavorites(signal);
  }
  addFavorite(movie: MovieSummary): Promise<Favorite> {
    return this.api.addFavorite(movie.imdbId);
  }
  updateFavorite(imdbId: string, patch: FavoritePatch): Promise<Favorite> {
    return this.api.updateFavorite(imdbId, patch);
  }
  removeFavorite(imdbId: string): Promise<void> {
    return this.api.removeFavorite(imdbId);
  }
  listRatings(signal?: AbortSignal): Promise<UserRating[]> {
    return this.api.listRatings(signal);
  }
  setRating(movie: MovieSummary, stars: number): Promise<UserRating> {
    return this.api.setRating(movie.imdbId, stars);
  }
  removeRating(imdbId: string): Promise<void> {
    return this.api.removeRating(imdbId);
  }
}

const FAVORITES_KEY = 'filmkompas.favorites';
const RATINGS_KEY = 'filmkompas.ratings';

/** The visitor's browser (localStorage). Same answers as the REST API, newest first. */
@Injectable()
export class BrowserUserData extends UserData {
  async listFavorites(): Promise<Favorite[]> {
    return read<Favorite>(FAVORITES_KEY);
  }

  async addFavorite(movie: MovieSummary): Promise<Favorite> {
    const list = read<Favorite>(FAVORITES_KEY);
    const existing = list.find((f) => f.imdbId === movie.imdbId);
    if (existing) return existing;
    const now = new Date().toISOString();
    const { imdbId, title, year, type, poster } = movie;
    const added: Favorite = {
      imdbId,
      title,
      year,
      type,
      poster,
      note: '',
      watched: false,
      addedAt: now,
      updatedAt: now,
    };
    write(FAVORITES_KEY, [added, ...list]);
    return added;
  }

  async updateFavorite(imdbId: string, patch: FavoritePatch): Promise<Favorite> {
    const list = read<Favorite>(FAVORITES_KEY);
    const current = list.find((f) => f.imdbId === imdbId);
    if (!current) throw new Error('Deze favoriet bestaat niet meer.');
    const updated: Favorite = { ...current, ...patch, updatedAt: new Date().toISOString() };
    write(
      FAVORITES_KEY,
      list.map((f) => (f.imdbId === imdbId ? updated : f)),
    );
    return updated;
  }

  async removeFavorite(imdbId: string): Promise<void> {
    write(
      FAVORITES_KEY,
      read<Favorite>(FAVORITES_KEY).filter((f) => f.imdbId !== imdbId),
    );
  }

  async listRatings(): Promise<UserRating[]> {
    return read<UserRating>(RATINGS_KEY);
  }

  async setRating(movie: MovieSummary, stars: number): Promise<UserRating> {
    const list = read<UserRating>(RATINGS_KEY);
    const existing = list.find((r) => r.imdbId === movie.imdbId);
    const now = new Date().toISOString();
    const { imdbId, title, year, type, poster } = movie;
    const saved: UserRating = {
      imdbId,
      title,
      year,
      type,
      poster,
      stars,
      ratedAt: existing?.ratedAt ?? now,
      updatedAt: now,
    };
    write(RATINGS_KEY, [saved, ...list.filter((r) => r.imdbId !== imdbId)]);
    return saved;
  }

  async removeRating(imdbId: string): Promise<void> {
    write(
      RATINGS_KEY,
      read<UserRating>(RATINGS_KEY).filter((r) => r.imdbId !== imdbId),
    );
  }
}

/** A stored list, or [] when there is none yet (or it cannot be read). */
function read<T>(key: string): T[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function write<T>(key: string, list: readonly T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    throw new Error('Je browser liet niet toe om dit te bewaren.');
  }
}
