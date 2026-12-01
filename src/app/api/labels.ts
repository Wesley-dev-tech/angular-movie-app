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

/** An IMDb score with one decimal, the Belgian way: 9 → "9,0", 8.6 → "8,6". */
export function scoreLabel(score: number): string {
  return score.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** "2008-2013" stays; a series still running ("2022-") reads "sinds 2022". */
export function yearLabel(year: string): string {
  const open = /^(\d{4})\s*[-–]\s*$/.exec(year);
  return open ? `sinds ${open[1]}` : year;
}

/** OMDb sends dates like "31 Mar 1999"; show them as "31/03/1999". */
export function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value} UTC`);
  if (Number.isNaN(date.getTime())) return value;
  // 18/02/2022: the usual Belgian notation, compact and easy to scan.
  return date.toLocaleDateString(LOCALE, {
    day: '2-digit',
    month: '2-digit',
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

/*
 * Languages and countries: OMDb sends English names ("Japanese", "United Kingdom").
 * We look up the code behind each English name with Intl.DisplayNames and ask the
 * same API for the Dutch name. The lookup tables are built once, on first use.
 */

/** OMDb names that Intl doesn't know (historic countries, old spellings). null = hide. */
const COUNTRY_OVERRIDES: Record<string, string | null> = {
  'united states': 'Verenigde Staten',
  usa: 'Verenigde Staten',
  'united kingdom': 'Verenigd Koninkrijk',
  uk: 'Verenigd Koninkrijk',
  'west germany': 'West-Duitsland',
  'east germany': 'Oost-Duitsland',
  'soviet union': 'Sovjet-Unie',
  ussr: 'Sovjet-Unie',
  'czech republic': 'Tsjechië',
  czechoslovakia: 'Tsjecho-Slowakije',
  yugoslavia: 'Joegoslavië',
  'federal republic of yugoslavia': 'Joegoslavië',
  'serbia and montenegro': 'Servië en Montenegro',
  turkey: 'Turkije',
  'hong kong': 'Hongkong',
  macao: 'Macau',
  macau: 'Macau',
  palestine: 'Palestina',
  'occupied palestinian territory': 'Palestina',
  'ivory coast': 'Ivoorkust',
  burma: 'Myanmar',
  'republic of north macedonia': 'Noord-Macedonië',
  korea: 'Korea',
  'netherlands antilles': 'Nederlandse Antillen',
  'u.s. virgin islands': 'Amerikaanse Maagdeneilanden',
  none: null,
};

const LANGUAGE_OVERRIDES: Record<string, string | null> = {
  mandarin: 'Mandarijn',
  'min nan': 'Minnan',
  hokkien: 'Hokkien',
  shanghainese: 'Shanghainees',
  tagalog: 'Tagalog',
  filipino: 'Filipijns',
  flemish: 'Vlaams',
  farsi: 'Perzisch',
  'sign language': 'Gebarentaal',
  aboriginal: 'Aboriginaltalen',
  'greek, ancient (to 1453)': 'Oudgrieks',
  'ancient (to 1453)': 'Oudgrieks',
  'serbo-croatian': 'Servo-Kroatisch',
  haitian: 'Haïtiaans Creools',
  romany: 'Romani',
  none: null,
};

/** Three-letter codes for languages that have no two-letter code but do show up on IMDb. */
const EXTRA_LANGUAGE_CODES = [
  'yue',
  'cmn',
  'nan',
  'hak',
  'wuu',
  'ase',
  'bfi',
  'grc',
  'ang',
  'enm',
  'fro',
  'non',
  'gsw',
  'haw',
  'tlh',
  'fil',
  'nds',
  'chr',
  'lkt',
  'moh',
  'sco',
  'arc',
  'egy',
  'akk',
  'sux',
  'syc',
  'ain',
  'kok',
  'mai',
  'bho',
  'awa',
  'hmn',
  'ceb',
  'ilo',
  'war',
  'tpi',
  'kab',
  'rom',
  'lad',
  'nap',
  'scn',
  'vec',
  'ast',
  'crh',
  'ckb',
  'ber',
  'zun',
  'nah',
  'que',
  'cre',
  'oji',
  'mic',
];

type NameMap = Map<string, string>;

/** English name (lower case) → Dutch name, for every code Intl can name in both languages. */
function buildMap(type: 'region' | 'language', codes: string[]): NameMap {
  const map: NameMap = new Map();
  try {
    const english = [
      new Intl.DisplayNames(['en'], { type }),
      new Intl.DisplayNames(['en'], { type, style: 'short' }),
    ];
    const dutch = new Intl.DisplayNames([LOCALE], { type });
    for (const code of codes) {
      try {
        const nl = dutch.of(code);
        if (!nl || nl.toLowerCase() === code.toLowerCase()) continue;
        for (const names of english) {
          const en = names.of(code);
          if (!en || en.toLowerCase() === code.toLowerCase() || en.startsWith('Unknown')) continue;
          const key = en.toLowerCase();
          if (!map.has(key)) map.set(key, capitalize(nl));
        }
      } catch {
        // Invalid or unsupported code: skip it.
      }
    }
  } catch {
    // No Intl.DisplayNames in this browser: every name falls back to the original.
  }
  return map;
}

function letterCodes(upper: boolean): string[] {
  const a = upper ? 65 : 97;
  const codes: string[] = [];
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) codes.push(String.fromCharCode(a + i, a + j));
  }
  return codes;
}

function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase(LOCALE) + value.slice(1);
}

let countries: NameMap | undefined;
let languages: NameMap | undefined;

/** "United Kingdom" → "Verenigd Koninkrijk". Unknown names stay as they are; "None" → null. */
export function countryLabel(name: string): string | null {
  const key = name.trim().toLowerCase();
  if (Object.hasOwn(COUNTRY_OVERRIDES, key)) return COUNTRY_OVERRIDES[key];
  countries ??= buildMap('region', letterCodes(true));
  return countries.get(key) ?? name;
}

/** "Japanese" → "Japans". Unknown names stay as they are; "None" → null. */
export function languageLabel(name: string): string | null {
  const key = name.trim().toLowerCase();
  if (Object.hasOwn(LANGUAGE_OVERRIDES, key)) return LANGUAGE_OVERRIDES[key];
  languages ??= buildMap('language', [...letterCodes(false), ...EXTRA_LANGUAGE_CODES]);
  return languages.get(key) ?? name;
}
