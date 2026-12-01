/** Hand-picked titles for the home page. IMDb ids, shown in this order. */
/** The Belgian flag: three vertical bands, black, yellow, red (official colours). */
const BELGIAN_FLAG =
  'linear-gradient(90deg, #000 0 33.4%, #fdda24 33.4% 66.6%, #ef3340 66.6% 100%)';
/** The Dutch flag: three horizontal bands, red, white, blue (official colours). */
const DUTCH_FLAG = 'linear-gradient(180deg, #ae1c28 0 33.4%, #fff 33.4% 66.6%, #21468b 66.6% 100%)';

export interface Collection {
  id: string;
  /** Emoji that sums up the theme, shown in a badge in the theme colour. */
  emoji: string;
  /**
   * Optional flags drawn in CSS instead of the emoji (CSS backgrounds, back to front).
   * Flag emoji do not show on Windows (it renders "BE" as letters), so we paint them.
   */
  flags?: readonly string[];
  title: string;
  /** Short name for the theme tiles (fits on a phone). */
  short: string;
  /** Badge colours (gradient from → to), each theme its own hue within the brand palette. */
  tint: readonly [string, string];
  subtitle: string;
  ids: readonly string[];
}

export const COLLECTIONS: readonly Collection[] = [
  {
    id: 'movies',
    emoji: '🎬',
    title: 'Iconische films',
    short: 'Iconische films',
    tint: ['#ff7a1a', '#ffb347'],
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
    emoji: '📺',
    title: 'Series om te bingen',
    short: 'Bingeseries',
    tint: ['#3d6bff', '#7aa5ff'],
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
    emoji: '🚀',
    title: 'Verbluffende sciencefiction',
    short: 'Sciencefiction',
    tint: ['#7b5cff', '#b18cff'],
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
    emoji: '🇧🇪🇳🇱',
    // Back to front: NL smaller in the background, BE in front as the main flag.
    flags: [DUTCH_FLAG, BELGIAN_FLAG],
    title: 'Talent uit de Lage Landen',
    short: 'Lage Landen',
    tint: ['#e6a100', '#ffd166'],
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
    emoji: '🎨',
    title: 'Animatie voor groot en klein',
    short: 'Animatie',
    tint: ['#14a8e6', '#6fd6ff'],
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
    emoji: '🕵️',
    title: 'Spannende misdaadseries',
    short: 'Misdaad',
    tint: ['#4f5f8f', '#8796c4'],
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
  {
    id: 'comedy',
    emoji: '😂',
    title: 'Komedie',
    short: 'Komedie',
    tint: ['#7cbf33', '#bfe57a'],
    subtitle: 'Gegarandeerd lachen',
    ids: [
      'tt2278388', // The Grand Budapest Hotel
      'tt0107048', // Groundhog Day
      'tt0425112', // Hot Fuzz
      'tt8946378', // Knives Out
      'tt0118715', // The Big Lebowski
      'tt4468740', // Paddington 2
      'tt2584384', // Jojo Rabbit
      'tt0829482', // Superbad
      'tt1478338', // Bridesmaids
      'tt0071853', // Monty Python and the Holy Grail
    ],
  },
  {
    id: 'horror',
    emoji: '👻',
    title: 'Horror',
    short: 'Horror',
    tint: ['#d93b40', '#ff7a7a'],
    subtitle: 'Met het licht aan kijken',
    ids: [
      'tt5052448', // Get Out
      'tt7784604', // Hereditary
      'tt0081505', // The Shining
      'tt6644200', // A Quiet Place
      'tt0078748', // Alien
      'tt1457767', // The Conjuring
      'tt3235888', // It Follows
      'tt2321549', // The Babadook
      'tt8772262', // Midsommar
      'tt10638522', // Talk to Me
    ],
  },
  {
    id: 'romance',
    emoji: '💘',
    title: 'Romantiek',
    short: 'Romantiek',
    tint: ['#ff4f81', '#ff97b4'],
    subtitle: 'Voor een avond in de zetel',
    ids: [
      'tt3783958', // La La Land
      'tt0112471', // Before Sunrise
      'tt13238346', // Past Lives
      'tt2194499', // About Time
      'tt0338013', // Eternal Sunshine of the Spotless Mind
      'tt0414387', // Pride & Prejudice
      'tt0125439', // Notting Hill
      'tt5726616', // Call Me by Your Name
      'tt0332280', // The Notebook
      'tt9059760', // Normal People
    ],
  },
  {
    id: 'documentary',
    emoji: '🌍',
    title: 'Documentaires',
    short: 'Docu’s',
    tint: ['#1f9d66', '#5fd39c'],
    subtitle: 'Echte verhalen, straffer dan fictie',
    ids: [
      'tt5491994', // Planet Earth II
      'tt7775622', // Free Solo
      'tt8420184', // The Last Dance
      'tt12888462', // My Octopus Teacher
      'tt9253866', // Our Planet
      'tt1424432', // Senna
      'tt6333060', // Icarus
      'tt2545118', // Blackfish
      'tt7681902', // Won't You Be My Neighbor?
      'tt5189670', // Making a Murderer
    ],
  },
  {
    id: 'war',
    emoji: '🎖️',
    title: 'Oorlog & geschiedenis',
    short: 'Oorlog',
    tint: ['#7d6e43', '#b7a46a'],
    subtitle: 'Verhalen die je niet vergeet',
    ids: [
      'tt15398776', // Oppenheimer
      'tt8579674', // 1917
      'tt0108052', // Schindler's List
      'tt0120815', // Saving Private Ryan
      'tt0185906', // Band of Brothers
      'tt5013056', // Dunkirk
      'tt1016150', // All Quiet on the Western Front
      'tt0253474', // The Pianist
      'tt2119532', // Hacksaw Ridge
      'tt0091251', // Come and See
    ],
  },
  {
    id: 'fantasy',
    emoji: '🐉',
    title: 'Fantasy',
    short: 'Fantasy',
    tint: ['#a744d1', '#dc8cf2'],
    subtitle: 'Draken, magie en andere werelden',
    ids: [
      'tt0120737', // The Lord of the Rings: The Fellowship of the Ring
      'tt0457430', // Pan's Labyrinth
      'tt6710474', // Everything Everywhere All at Once
      'tt0241527', // Harry Potter and the Sorcerer's Stone
      'tt0093779', // The Princess Bride
      'tt0944947', // Game of Thrones
      'tt11198330', // House of the Dragon
      'tt5180504', // The Witcher
      'tt5580390', // The Shape of Water
      'tt0486655', // Stardust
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

/** Every theme on the home page, in the order of the rows. */
export const ALL_THEMES: readonly Collection[] = [...COLLECTIONS, ...MORE_COLLECTIONS];
