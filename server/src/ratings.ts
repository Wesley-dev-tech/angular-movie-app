import { JsonCollection } from './json-collection.ts';
import type { MovieSummary, UserRating } from './types.ts';

export interface RatingRepository {
  list(): Promise<UserRating[]>;
  get(imdbId: string): Promise<UserRating | undefined>;
  /** Creates or replaces the rating. `created` tells the route to answer 201 or 200. */
  upsert(movie: MovieSummary, stars: number): Promise<{ rating: UserRating; created: boolean }>;
  remove(imdbId: string): Promise<boolean>;
}

/** The user's own star ratings (1–5), stored in a JSON file. */
export class JsonFileRatings implements RatingRepository {
  private readonly store: JsonCollection<UserRating>;

  constructor(file?: string) {
    this.store = new JsonCollection<UserRating>((r) => r.imdbId, file);
  }

  async list(): Promise<UserRating[]> {
    return (await this.store.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  get(imdbId: string): Promise<UserRating | undefined> {
    return this.store.get(imdbId);
  }

  async upsert(
    movie: MovieSummary,
    stars: number,
  ): Promise<{ rating: UserRating; created: boolean }> {
    const current = await this.store.get(movie.imdbId);
    const now = new Date().toISOString();
    const rating = await this.store.set({
      ...movie,
      stars,
      ratedAt: current?.ratedAt ?? now,
      updatedAt: now,
    });
    return { rating, created: !current };
  }

  remove(imdbId: string): Promise<boolean> {
    return this.store.delete(imdbId);
  }
}
