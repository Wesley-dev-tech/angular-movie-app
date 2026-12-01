import { createHash } from 'node:crypto';
import { JsonCollection } from './json-collection.ts';
import type { LocalizedMovieDetail, MovieDetail } from './types.ts';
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
    if (!res.ok) throw new Error(`DeepL answered HTTP ${res.status}`);
    const body = (await res.json()) as { translations: { text: string }[] };
    return body.translations.map((t) => t.text);
  }
}

interface CachedTranslation {
  key: string; // sha1 of the English text
  nl: string;
}

/**
 * Puts plot and awards of a title into Dutch. Every text is translated once and kept
 * in a JSON file, so the DeepL quota is only spent on titles nobody opened before.
 * Without a translator, or when DeepL fails, the English texts are returned as they are.
 */
export class MovieLocalizer {
  private readonly translator: Translator | undefined;
  private readonly cache: JsonCollection<CachedTranslation>;

  constructor(translator: Translator | undefined, cacheFile?: string) {
    this.translator = translator;
    this.cache = new JsonCollection<CachedTranslation>((t) => t.key, cacheFile);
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
