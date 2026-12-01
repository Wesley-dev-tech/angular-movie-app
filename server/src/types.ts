/**
 * Public shapes of the REST API. OMDb's PascalCase fields and "N/A" strings are
 * normalised to camelCase and null, so the frontend never sees OMDb quirks.
 */

export type MediaType = 'movie' | 'series' | 'episode';
export const MEDIA_TYPES: readonly MediaType[] = ['movie', 'series', 'episode'];

export interface MovieSummary {
  imdbId: string;
  title: string;
  year: string;
  type: string;
  poster: string | null;
}

export interface SearchResult {
  items: MovieSummary[];
  total: number;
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
}

export interface Favorite extends MovieSummary {
  note: string;
  watched: boolean;
  addedAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

export interface NewFavorite {
  imdbId: string;
  note?: string;
}

export interface FavoritePatch {
  note?: string;
  watched?: boolean;
}

/** Every error response has this body. */
export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Result of GET /api/discover: like a search page, but without a known total. */
export interface DiscoverResult extends Omit<SearchResult, 'total'> {
  total: null;
  hasMore: boolean;
}
