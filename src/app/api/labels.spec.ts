import { formatDate, genreLabel, scoreLabel, typeLabel, yearLabel } from './labels';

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
    expect(formatDate('31 Mar 1999')).toBe('31/03/1999');
    expect(formatDate(null)).toBeNull();
    expect(yearLabel('2022-')).toBe('sinds 2022');
    expect(yearLabel('2008-2013')).toBe('2008-2013');
    expect(scoreLabel(9)).toBe('9,0');
    expect(scoreLabel(8.6)).toBe('8,6');
    expect(formatDate('not a date')).toBe('not a date');
  });
});
