import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { JsonFileFavorites } from './favorites.ts';
import { OmdbClient, omdbKeysFromEnv } from './omdb.ts';
import { JsonFileRatings } from './ratings.ts';
import { MovieLocalizer, deeplFromEnv } from './translate.ts';
import { keepWarm } from './warm.ts';

const port = Number(process.env['PORT'] ?? 3000);
// OMDB_API_KEY, plus OMDB_API_KEY_1, OMDB_API_KEY_2 ... for extra keys (see env-keys.ts).
const apiKey = omdbKeysFromEnv(process.env);

if (!apiKey) {
  console.error(
    'OMDB_API_KEY is missing. Copy server/.env.example to server/.env and add your key.',
  );
  process.exit(1);
}

/** A file in server/data/ (gitignored). */
const dataPath = (name: string) => fileURLToPath(new URL(`../data/${name}`, import.meta.url));

// DEEPL_API_KEY, plus DEEPL_API_KEY_1, DEEPL_API_KEY_2 ... for extra keys (see env-keys.ts).
const translator = deeplFromEnv(process.env);
if (!translator) {
  console.warn('DEEPL_API_KEY is not set: plots stay in English. See server/.env.example.');
}
const staticDir = fileURLToPath(new URL('../../dist/movie-search/browser', import.meta.url));

const movies = new OmdbClient({
  apiKey,
  cacheFile: dataPath('omdb-cache.json'),
  usageFile: dataPath('omdb-usage.json'),
  dailyBudget: 900,
});

const app = createApp({
  movies,
  favorites: new JsonFileFavorites(dataPath('favorites.json')),
  ratings: new JsonFileRatings(dataPath('ratings.json')),
  localizer: new MovieLocalizer(
    translator,
    dataPath('translations.json'),
  ),
  staticDir,
});

app.listen(port, () => {
  console.log(`Filmkompas API listening on http://localhost:${port}/api`);
  // Every home-page title in the disk cache, so the home page loads even without quota.
  keepWarm(movies, fileURLToPath(new URL('../../src/app/showcase/collections.ts', import.meta.url)));
});
