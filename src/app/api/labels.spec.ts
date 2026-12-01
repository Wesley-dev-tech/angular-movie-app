import { formatDate, genreLabel, typeLabel } from './labels';

describe('Dutch labels', () => {
  it('translates media types', () => {
    expect(typeLabel('movie')).toBe('Film');
    expect(typeLabel('series')).toBe('Serie');
    expect(typeLabel('episode')).toBe('Aflevering');
    expect(typeLabel('something-new')).toBe('something-new');
  });

  it('translates genres and keeps unknown ones', () => {
    expect(genreLabel('Sci-Fi')).toBe('Sciencefiction');
    expect(genreLabel('Adventure')).toBe('Avontuur');
    expect(genreLabel('Unknown')).toBe('Unknown');
  });

  it('formats OMDb dates in Dutch', () => {
    expect(formatDate('31 Mar 1999')).toBe('31 maart 1999');
    expect(formatDate(null)).toBeNull();
    expect(formatDate('not a date')).toBe('not a date');
  });
});
