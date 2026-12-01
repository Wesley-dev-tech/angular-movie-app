import { readFile } from 'node:fs/promises';
import type { OmdbClient } from './omdb.ts';

/**
 * Keeps every title of the home page in the disk cache, so the home page loads even when
 * OMDb is out of quota. The ids come from the app's own theme list (one source of truth).
 *
 * Runs at start-up and then every hour; it fetches only titles that are not cached (or
 * expired), one at a time, and stops for this round at the first error (e.g. no quota).
 */
export async function curatedIds(collectionsFile: string): Promise<string[]> {
  const source = await readFile(collectionsFile, 'utf8');
  return [...new Set(source.match(/tt\d{7,9}/g) ?? [])];
}

export async function warmCache(movies: OmdbClient, ids: string[]): Promise<number> {
  let fetched = 0;
  for (const id of ids) {
    if (await movies.isCached(id)) continue;
    try {
      await movies.details(id);
      fetched++;
    } catch (err) {
      console.warn(`Cache warm-up paused after ${fetched} titles: ${(err as Error).message}`);
      break;
    }
  }
  return fetched;
}

export function keepWarm(movies: OmdbClient, collectionsFile: string, everyMs = 3_600_000): void {
  const run = async () => {
    try {
      const ids = await curatedIds(collectionsFile);
      const n = await warmCache(movies, ids);
      if (n > 0) console.log(`Cache warm-up: ${n} titles added.`);
    } catch (err) {
      console.warn(`Cache warm-up failed: ${(err as Error).message}`);
    }
  };
  void run();
  setInterval(run, everyMs).unref();
}
