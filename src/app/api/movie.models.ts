/**
 * Shapes returned by our own REST API (server/src/types.ts).
 * The server normalises OMDb: camelCase fields, null instead of "N/A".
 */

/** Media type filter. Empty string = all types. */
export type MediaType = '' | 'movie' | 'series' | 'episode';

export interface MovieSummary {
  imdbId: string;
  title: string;
  year: string;
  type: string;
  poster: string | null;
}

/**
 * A whole search in one answer (GET /api/search): every title that can be shown. The app
 * cuts it into pages itself.
 */
export interface WholeSearch {
  items: MovieSummary[];
  total: number;
  /** False for a quick answer with only the beginning of a search with many results. */
  complete: boolean;
}

/** One page of a search, as the results grid shows it. */
export interface SearchResult {
  items: MovieSummary[];
  total: number | null;
  /**
   * Set by the app, not by the API: true while the rest of this search is still being read.
   * The titles of this page are final, the number of pages is not known yet.
   */
  partial?: boolean;
  page: number;
  totalPages: number;
}

export interface Rating {
  source: string;
  value: string;
}

export interface MovieDetail extends MovieSummary {
  rated: string | null;
  released: string | null;
  runtime: string | null;
  genres: string[];
  directors: string[];
  writers: string[];
  actors: string[];
  plot: string | null;
  languages: string[];
  countries: string[];
  awards: string | null;
  ratings: Rating[];
  metascore: number | null;
  imdbRating: number | null;
  imdbVotes: number | null;
  boxOffice: string | null;
  totalSeasons: number | null;
  /** English OMDb plot when `plot` holds a Dutch translation. */
  plotOriginal: string | null;
  /** Who translated plot and awards, or null when they are the English originals. */
  translatedBy: 'DeepL' | null;
}

export interface Favorite extends MovieSummary {
  note: string;
  watched: boolean;
  addedAt: string;
  updatedAt: string;
}

export interface FavoritePatch {
  note?: string;
  watched?: boolean;
}

/** Error thrown for any non-2xx answer; `code` comes from the API's error body. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** The user's own score of a title: 1 to 5 stars. */
export interface UserRating extends MovieSummary {
  stars: number;
  ratedAt: string;
  updatedAt: string;
}
