import express from 'express';
import { randomUUID } from 'node:crypto';
import { createApp } from './app.ts';
import { JsonFileFavorites } from './favorites.ts';
import { OmdbClient, omdbKeysFromEnv, type CacheEntry } from './omdb.ts';
import { JsonFileRatings } from './ratings.ts';
import { SharedStore, hasRuntimeCache } from './shared-store.ts';
import { MovieLocalizer, deeplFromEnv, type CachedTranslation } from './translate.ts';
import { WholeSearch, type CachedSearch } from './whole-search.ts';

/**
 * The API as one Vercel function (bundled by scripts/vercel-build.mjs). Same app as
 * main.ts, adapted to serverless:
 *
 * - no listen() and no warm-up timer: Vercel starts and stops instances itself
 * - the answers of OMDb and the translations of DeepL are kept in Vercel's Runtime Cache
 *   (shared-store.ts): every instance shares them and a new deploy keeps them. A file in
 *   /tmp, the only writable folder, would live as long as one instance and be gone after
 *   every deploy, so everything would be fetched (and counted against the quota) again.
 * - a whole search that was read (whole-search.ts) is kept there as well, for a day
 * - movie answers (search, discover, details) are also cached by Vercel's CDN for a day, so
 *   most visitors never reach the function; a new deploy clears that cache, and the function
 *   then answers from the Runtime Cache. Browsers still revalidate (Cache-Control: no-cache
 *   from app.ts), so they never show a stale answer.
 * - favorites and ratings are kept in each visitor's browser in the online version
 *   (USER_DATA_IN_BROWSER); the endpoints still exist, but are not used there.
 *
 * Keys come from Vercel's environment variables: OMDB_API_KEY, plus OMDB_API_KEY_1,
 * OMDB_API_KEY_2 ... for extra keys (each may also hold several, separated by commas; when one
 * is used up for the day the next is taken), and DEEPL_API_KEY with DEEPL_API_KEY_1, ... in
 * the same way (optional: without any, plots stay in English).
 */
const tmp = (name: string) => `/tmp/filmkompas-${name}`;
const omdbKey = omdbKeysFromEnv(process.env);
/** How long the Runtime Cache keeps an item at most (s). OMDb answers say themselves when
 * they are no longer fresh (CacheEntry.expires); an older one still helps when OMDb is out. */
const KEEP_SECONDS = 30 * 24 * 60 * 60;

const movies = new OmdbClient({
  apiKey: omdbKey,
  cache: new SharedStore<CacheEntry>((e) => e.key, 'omdb', KEEP_SECONDS),
  // The count per key lives in memory: a file in /tmp is not shared between instances
  // either, and OMDb itself says when a key is used up.
  dailyBudget: 900,
});

const app = createApp({
  movies,
  search: new WholeSearch({
    movies,
    cache: new SharedStore<CachedSearch>((e) => e.key, 'search', KEEP_SECONDS),
  }),
  favorites: new JsonFileFavorites(tmp('favorites.json')),
  ratings: new JsonFileRatings(tmp('ratings.json')),
  localizer: new MovieLocalizer(
    deeplFromEnv(process.env),
    new SharedStore<CachedTranslation>((t) => t.key, 'deepl', KEEP_SECONDS),
  ),
});

/** What one visit to /api/health/cache leaves behind for the next one. */
interface Probe {
  key: string;
  at: string;
  instance: string;
  deployment: string;
}
const instance = randomUUID();
const deployment = process.env['VERCEL_DEPLOYMENT_ID'] ?? '';
const probe = new SharedStore<Probe>((p) => p.key, 'probe', KEEP_SECONDS);

const CDN_CACHE = 'max-age=86400, stale-while-revalidate=604800';
const cacheable = /^\/api\/(search|movies|discover)(\/|\?|$)/;

const handler = express();
handler.disable('x-powered-by');
handler.use((req, res, next) => {
  if (req.method === 'GET' && cacheable.test(req.url)) {
    res.set('Vercel-CDN-Cache-Control', CDN_CACHE);
  }
  next();
});
/**
 * Is the Runtime Cache there, and does it really outlive an instance and a deploy? Each visit
 * reads what the previous one left and leaves its own. No ids in the answer, only whether
 * the previous visit was answered by another instance or another deployment.
 */
handler.get('/api/health/cache', async (_req, res) => {
  const previous = await probe.get('probe');
  await probe.set({ key: 'probe', at: new Date().toISOString(), instance, deployment });
  res.set('Cache-Control', 'no-store').json({
    runtimeCache: hasRuntimeCache(),
    previous: previous
      ? {
          at: previous.at,
          otherInstance: previous.instance !== instance,
          otherDeployment: previous.deployment !== deployment,
        }
      : null,
  });
});
handler.use(app);

export default handler;
