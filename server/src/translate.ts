import { createHash } from 'node:crypto';
import { JsonCollection } from './json-collection.ts';
import type { Store } from './shared-store.ts';
import type { LocalizedMovieDetail, MovieDetail } from './types.ts';
import { keysFromEnv } from './env-keys.ts';
import { noDashes } from './text.ts';

/** Translates English text to Dutch. */
export interface Translator {
  readonly name: 'DeepL';
  translate(texts: string[]): Promise<string[]>;
}

export interface DeepLOptions {
  apiKey: string;
  fetchFn?: typeof fetch;
}

/**
 * DeepL API client. Free keys end in ":fx" and use the api-free host.
 * Docs: https://developers.deepl.com/docs/api-reference/translate
 */
export class DeepLTranslator implements Translator {
  readonly name = 'DeepL' as const;
  private readonly apiKey: string;
  private readonly fetchFn: typeof fetch;
  private readonly url: string;

  constructor({ apiKey, fetchFn }: DeepLOptions) {
    this.apiKey = apiKey;
    this.fetchFn = fetchFn ?? fetch;
    this.url = apiKey.endsWith(':fx')
      ? 'https://api-free.deepl.com/v2/translate'
      : 'https://api.deepl.com/v2/translate';
  }

  async translate(texts: string[]): Promise<string[]> {
    const res = await this.fetchFn(this.url, {
      method: 'POST',
      headers: {
        Authorization: `DeepL-Auth-Key ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: texts, source_lang: 'EN', target_lang: 'NL' }),
    });
    if (!res.ok) throw new DeepLError(res.status);
    const body = (await res.json()) as { translations: { text: string }[] };
    return body.translations.map((t) => t.text);
  }
}

/** An error answer from DeepL, with its HTTP status. */
export class DeepLError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`DeepL answered HTTP ${status}`);
    this.status = status;
  }
}

/**
 * Several DeepL keys, used in order: when a key's monthly quota is used up (HTTP 456) or the
 * key is refused (403), it rests and the next one translates. Any other failure is passed on
 * (the localizer then keeps the English text).
 */
export class RotatingTranslator implements Translator {
  readonly name = 'DeepL' as const;
  private readonly resting = new Map<Translator, number>();
  private readonly translators: Translator[];
  private readonly now: () => number;

  constructor(translators: Translator[], now: () => number = Date.now) {
    this.translators = translators;
    this.now = now;
  }

  async translate(texts: string[]): Promise<string[]> {
    let lastError: unknown = new Error('No DeepL key available');
    for (const translator of this.translators) {
      if ((this.resting.get(translator) ?? 0) > this.now()) continue;
      try {
        return await translator.translate(texts);
      } catch (err) {
        const status = err instanceof DeepLError ? err.status : 0;
        if (status !== 456 && status !== 403) throw err;
        // Out of quota: a day (the quota is monthly, so it is simply tried again daily).
        this.resting.set(translator, this.now() + (status === 456 ? 86_400_000 : 3_600_000));
        lastError = err;
      }
    }
    throw lastError;
  }
}

/**
 * A translator for the DeepL keys in the environment (DEEPL_API_KEY, DEEPL_API_KEY_1, ...),
 * or undefined when there are none: then plots stay in English.
 */
export function deeplFromEnv(env: Record<string, string | undefined>): Translator | undefined {
  const keys = keysFromEnv(env, 'DEEPL_API_KEY');
  if (keys.length === 0) return undefined;
  return new RotatingTranslator(keys.map((apiKey) => new DeepLTranslator({ apiKey })));
}

export interface CachedTranslation {
  key: string; // sha1 of the English text
  nl: string;
}

/**
 * Puts plot and awards of a title into Dutch. Every text is translated once and kept
 * (in a JSON file, or in the store that is passed in), so the DeepL quota is only spent on
 * titles nobody opened before.
 * Without a translator, or when DeepL fails, the English texts are returned as they are.
 */
export class MovieLocalizer {
  private readonly translator: Translator | undefined;
  private readonly cache: Store<CachedTranslation>;

  /** @param cache a JSON file, or a store of its own (on Vercel: shared-store.ts) */
  constructor(translator: Translator | undefined, cache?: string | Store<CachedTranslation>) {
    this.translator = translator;
    this.cache =
      cache === undefined || typeof cache === 'string'
        ? new JsonCollection<CachedTranslation>((t) => t.key, cache)
        : cache;
  }

  async localize(movie: MovieDetail): Promise<LocalizedMovieDetail> {
    const english = { ...movie, plotOriginal: null, translatedBy: null };
    if (!this.translator) return english;

    const sources = [movie.plot, movie.awards].filter((t): t is string => !!t);
    if (sources.length === 0) return english;

    try {
      const dutch = await this.translateAll(sources);
      const nl = (text: string | null) => (text ? noDashes(dutch.get(text) ?? text) : null);
      return {
        ...movie,
        plot: nl(movie.plot),
        awards: nl(movie.awards),
        plotOriginal: movie.plot,
        translatedBy: this.translator.name,
      };
    } catch (err) {
      console.warn(`Translation failed, using English: ${(err as Error).message}`);
      return english;
    }
  }

  private async translateAll(texts: string[]): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    const missing: string[] = [];
    for (const text of texts) {
      const hit = await this.cache.get(hash(text));
      if (hit) result.set(text, hit.nl);
      else missing.push(text);
    }
    if (missing.length > 0 && this.translator) {
      const translated = await this.translator.translate(missing);
      for (const [i, text] of missing.entries()) {
        const nl = translated[i] ?? text;
        result.set(text, nl);
        await this.cache.set({ key: hash(text), nl });
      }
    }
    return result;
  }
}

const hash = (text: string) => createHash('sha1').update(text).digest('hex');
