import express from 'express';
import { createApp } from './app.ts';
import { JsonFileFavorites } from './favorites.ts';
import { OmdbClient, omdbKeysFromEnv } from './omdb.ts';
import { JsonFileRatings } from './ratings.ts';
import { DeepLTranslator, MovieLocalizer } from './translate.ts';

/**
 * The API as one Vercel function (bundled by scripts/vercel-build.mjs). Same app as
 * main.ts, adapted to serverless:
 *
 * - no listen() and no warm-up timer: Vercel starts and stops instances itself
 * - the only writable folder is /tmp, so the OMDb and translation caches live there for as
 *   long as an instance lives
 * - movie answers (search, discover, details) are cached by Vercel's CDN for a day, so most
 *   visitors never reach OMDb or DeepL; a new deploy clears that cache. Browsers still
 *   revalidate (Cache-Control: no-cache from app.ts), so they never show a stale answer.
 * - favorites and ratings are kept in each visitor's browser in the online version
 *   (USER_DATA_IN_BROWSER); the endpoints still exist, but are not used there.
 *
 * Keys come from Vercel's environment variables: OMDB_API_KEY, plus OMDB_API_KEY_2,
 * OMDB_API_KEY_3 ... for extra keys (each may also hold several, separated by commas; when one
 * is used up for the day the next is taken), and DEEPL_API_KEY (optional).
 */
const tmp = (name: string) => `/tmp/filmkompas-${name}`;
const omdbKey = omdbKeysFromEnv(process.env);
const deeplKey = process.env['DEEPL_API_KEY'] ?? '';

const app = createApp({
  movies: new OmdbClient({
    apiKey: omdbKey,
    cacheFile: tmp('omdb-cache.json'),
    usageFile: tmp('omdb-usage.json'),
    dailyBudget: 900,
  }),
  favorites: new JsonFileFavorites(tmp('favorites.json')),
  ratings: new JsonFileRatings(tmp('ratings.json')),
  localizer: new MovieLocalizer(
    deeplKey ? new DeepLTranslator({ apiKey: deeplKey }) : undefined,
    tmp('translations.json'),
  ),
});

const CDN_CACHE = 'max-age=86400, stale-while-revalidate=604800';
const cacheable = /^\/api\/(movies|discover)(\/|\?|$)/;

const handler = express();
handler.disable('x-powered-by');
handler.use((req, res, next) => {
  if (req.method === 'GET' && cacheable.test(req.url)) {
    res.set('Vercel-CDN-Cache-Control', CDN_CACHE);
  }
  next();
});
handler.use(app);

export default handler;
