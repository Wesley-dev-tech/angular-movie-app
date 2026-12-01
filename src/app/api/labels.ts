/** Dutch labels and formatting for values that come from the API. */

export const LOCALE = 'nl-BE';

const TYPE_LABELS: Record<string, string> = {
  movie: 'Film',
  series: 'Serie',
  episode: 'Aflevering',
  game: 'Game',
};

export function typeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type;
}

/** OMDb sends dates like "31 Mar 1999"; show them as "31 maart 1999". */
export function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value} UTC`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const GENRES: Record<string, string> = {
  Action: 'Actie',
  Adventure: 'Avontuur',
  Animation: 'Animatie',
  Biography: 'Biografie',
  Comedy: 'Komedie',
  Crime: 'Misdaad',
  Documentary: 'Documentaire',
  Drama: 'Drama',
  Family: 'Familie',
  Fantasy: 'Fantasy',
  'Film-Noir': 'Film noir',
  'Game-Show': 'Spelprogramma',
  History: 'Geschiedenis',
  Horror: 'Horror',
  Music: 'Muziek',
  Musical: 'Musical',
  Mystery: 'Mysterie',
  News: 'Nieuws',
  'Reality-TV': 'Realityreeks',
  Romance: 'Romantiek',
  'Sci-Fi': 'Sciencefiction',
  Short: 'Kortfilm',
  Sport: 'Sport',
  'Talk-Show': 'Praatprogramma',
  Thriller: 'Thriller',
  War: 'Oorlog',
  Western: 'Western',
};

export function genreLabel(genre: string): string {
  return GENRES[genre] ?? genre;
}
