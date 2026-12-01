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

/** Rows further down the page; they load only when scrolled into view (@defer). */
export const MORE_COLLECTIONS: readonly Collection[] = [
  {
    id: 'scifi',
    icon: '🚀',
    title: 'Verbluffende sciencefiction',
    subtitle: 'Andere werelden, grote vragen',
    ids: [
      'tt1856101', // Blade Runner 2049
      'tt2543164', // Arrival
      'tt0470752', // Ex Machina
      'tt3659388', // The Martian
      'tt1631867', // Edge of Tomorrow
      'tt0206634', // Children of Men
      'tt1798709', // Her
      'tt1454468', // Gravity
      'tt1136608', // District 9
      'tt2798920', // Annihilation
    ],
  },
  {
    id: 'lowlands',
    icon: '🎞️', // not a flag: Windows shows flag emoji as letters
    title: 'Talent uit de Lage Landen',
    subtitle: 'Belgische en Nederlandse films en series',
    ids: [
      'tt9660502', // Close
      'tt1821593', // Rundskop
      'tt2024519', // The Broken Circle Breakdown
      'tt8254556', // Girl
      'tt0389557', // Zwartboek
      'tt3544218', // Belgica
      'tt1075110', // De helaasheid der dingen
      'tt0812243', // Ex Drummer
      'tt7263154', // Undercover
      'tt5197860', // Tabula Rasa
      'tt7605396', // De Twaalf
      'tt3823996', // Professor T.
    ],
  },
  {
    id: 'animation',
    icon: '🎨',
    title: 'Animatie voor groot en klein',
    subtitle: 'Van Ghibli tot Pixar',
    ids: [
      'tt4633694', // Spider-Man: Into the Spider-Verse
      'tt2380307', // Coco
      'tt0245429', // Spirited Away
      'tt1049413', // Up
      'tt0910970', // WALL·E
      'tt2096673', // Inside Out
      'tt0347149', // Howl's Moving Castle
      'tt0096283', // My Neighbor Totoro
      'tt0382932', // Ratatouille
      'tt11126994', // Arcane
    ],
  },
  {
    id: 'crime',
    icon: '🕵️',
    title: 'Spannende misdaadseries',
    subtitle: 'Eén aflevering is er nooit één',
    ids: [
      'tt0306414', // The Wire
      'tt0141842', // The Sopranos
      'tt3032476', // Better Call Saul
      'tt2356777', // True Detective
      'tt5290382', // Mindhunter
      'tt2802850', // Fargo
      'tt2707408', // Narcos
      'tt2442560', // Peaky Blinders
      'tt2303687', // Line of Duty
      'tt5071412', // Ozark
    ],
  },
];

/** Titles that take turns in the "In de kijker" spotlight. */
export const SPOTLIGHT_IDS: readonly string[] = [
  'tt15239678', // Dune: Part Two
  'tt11280740', // Severance
  'tt0816692', // Interstellar
  'tt7366338', // Chernobyl
  'tt4633694', // Spider-Man: Into the Spider-Verse
];

export interface QuickBrowse {
  label: string;
  type: '' | 'movie' | 'series';
  year: string;
}

/** Shortcuts that set the type/year filters (browse via /api/discover). */
export const QUICK_BROWSE: readonly QuickBrowse[] = [
  { label: 'Films uit', type: 'movie', year: '2024' },
  { label: 'Series uit', type: 'series', year: '2023' },
  { label: 'Films uit', type: 'movie', year: '2010' },
  { label: 'Klassiekers uit', type: 'movie', year: '1994' },
  { label: 'Series uit', type: 'series', year: '2008' },
  { label: 'Alles uit', type: '', year: '1999' },
];
