/** Hand-picked titles for the home page. IMDb ids, shown in this order. */
export interface Collection {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  ids: readonly string[];
}

export const COLLECTIONS: readonly Collection[] = [
  {
    id: 'movies',
    icon: '🎬',
    title: 'Iconische films',
    subtitle: 'Films die iedereen minstens één keer gezien moet hebben',
    ids: [
      'tt1375666', // Inception
      'tt0816692', // Interstellar
      'tt0468569', // The Dark Knight
      'tt6751668', // Parasite
      'tt15239678', // Dune: Part Two
      'tt0110912', // Pulp Fiction
      'tt0245429', // Spirited Away
      'tt0133093', // The Matrix
      'tt2582802', // Whiplash
      'tt0211915', // Amélie
    ],
  },
  {
    id: 'series',
    icon: '📺',
    title: 'Series om te bingen',
    subtitle: 'Maak je weekend maar vrij',
    ids: [
      'tt0903747', // Breaking Bad
      'tt11280740', // Severance
      'tt7366338', // Chernobyl
      'tt4574334', // Stranger Things
      'tt7660850', // Succession
      'tt3581920', // The Last of Us
      'tt5753856', // Dark
      'tt0944947', // Game of Thrones
      'tt0386676', // The Office
      'tt1475582', // Sherlock
    ],
  },
];
