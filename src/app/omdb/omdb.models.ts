/** Media type filter supported by OMDb (`type=` parameter). Empty string = all types. */
export type MediaType = '' | 'movie' | 'series' | 'episode';

/** One item from the `Search` array of `?s=` responses. */
export interface MovieSummary {
  Title: string;
  Year: string;
  imdbID: string;
  Type: Exclude<MediaType, ''> | 'game';
  Poster: string; // URL or "N/A"
}

/** Successful `?s=` response. OMDb returns 10 items per page. */
export interface SearchSuccess {
  Response: 'True';
  Search: MovieSummary[];
  totalResults: string; // OMDb sends this as a string
}

export interface Rating {
  Source: string;
  Value: string;
}

/** Successful `?i=` / `?t=` response. Missing values are the literal string "N/A". */
export interface MovieDetail {
  Response: 'True';
  Title: string;
  Year: string;
  Rated: string;
  Released: string;
  Runtime: string;
  Genre: string;
  Director: string;
  Writer: string;
  Actors: string;
  Plot: string;
  Language: string;
  Country: string;
  Awards: string;
  Poster: string;
  Ratings: Rating[];
  Metascore: string;
  imdbRating: string;
  imdbVotes: string;
  imdbID: string;
  Type: string;
  DVD?: string;
  BoxOffice?: string;
  Production?: string;
  Website?: string;
  totalSeasons?: string;
}

/** Every failed request (bad key, not found, too many results…) looks like this. */
export interface OmdbError {
  Response: 'False';
  Error: string;
}

/** Normalised search result the UI works with. */
export interface SearchPage {
  items: MovieSummary[];
  total: number;
  page: number;
  totalPages: number;
}

export const OMDB_PAGE_SIZE = 10;
/** OMDb only serves pages 1..100. */
export const OMDB_MAX_PAGE = 100;

/** Thrown for OMDb-level errors so the UI can show the API's own message. */
export class OmdbApiError extends Error {
  constructor(
    message: string,
    readonly kind: 'invalid-key' | 'not-found' | 'too-many' | 'limit' | 'other',
  ) {
    super(message);
    this.name = 'OmdbApiError';
  }
}
