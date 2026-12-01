import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { FrankfurterRates } from './currency.ts';
import { JsonFileFavorites } from './favorites.ts';
import { OmdbClient } from './omdb.ts';
import { JsonFileRatings } from './ratings.ts';
import { DeepLTranslator, MovieLocalizer } from './translate.ts';

const port = Number(process.env['PORT'] ?? 3000);
const apiKey = process.env['OMDB_API_KEY'] ?? '';

if (!apiKey) {
  console.error(
    'OMDB_API_KEY is missing. Copy server/.env.example to server/.env and add your key.',
  );
  process.exit(1);
}

/** A file in server/data/ (gitignored). */
const dataPath = (name: string) => fileURLToPath(new URL(`../data/${name}`, import.meta.url));

const deeplKey = process.env['DEEPL_API_KEY'] ?? '';
if (!deeplKey) {
  console.warn('DEEPL_API_KEY is not set: plots stay in English. See server/.env.example.');
}
const staticDir = fileURLToPath(new URL('../../dist/movie-search/browser', import.meta.url));

const app = createApp({
  movies: new OmdbClient({ apiKey }),
  favorites: new JsonFileFavorites(dataPath('favorites.json')),
  ratings: new JsonFileRatings(dataPath('ratings.json')),
  localizer: new MovieLocalizer(
    deeplKey ? new DeepLTranslator({ apiKey: deeplKey }) : undefined,
    dataPath('translations.json'),
  ),
  rates: new FrankfurterRates(),
  staticDir,
});

app.listen(port, () => {
  console.log(`Filmkompas API listening on http://localhost:${port}/api`);
});
