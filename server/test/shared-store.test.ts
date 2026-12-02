import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import { OmdbClient, type CacheEntry } from '../src/omdb.ts';
import { SharedStore, hasRuntimeCache } from '../src/shared-store.ts';
import { MovieLocalizer, type CachedTranslation, type Translator } from '../src/translate.ts';

const CONTEXT = Symbol.for('@vercel/request-context');
const globals = globalThis as Record<symbol, unknown>;

interface Item {
  key: string;
  value: number;
}

/** Puts a fake Runtime Cache where Vercel puts the real one, and returns what it holds. */
function fakeRuntimeCache(failing = false) {
  const items = new Map<string, unknown>();
  const options: unknown[] = [];
  globals[CONTEXT] = {
    get: () => ({
      cache: {
        async get(key: string) {
          if (failing) throw new Error('cache down');
          return items.get(key) ?? null;
        },
        async set(key: string, value: unknown, option: unknown) {
          if (failing) throw new Error('cache down');
          items.set(key, value);
          options.push(option);
        },
      },
    }),
  };
  return { items, options };
}

afterEach(() => {
  delete globals[CONTEXT];
});

describe('shared store', () => {
  test('without a Runtime Cache the items live in memory', async () => {
    const store = new SharedStore<Item>((i) => i.key, 'test', 60);
    assert.equal(hasRuntimeCache(), false);
    assert.equal(await store.get('a'), undefined);
    await store.set({ key: 'a', value: 1 });
    assert.deepEqual(await store.get('a'), { key: 'a', value: 1 });
  });

  test('with a Runtime Cache another instance finds what this one stored', async () => {
    const cache = fakeRuntimeCache();
    assert.equal(hasRuntimeCache(), true);
    await new SharedStore<Item>((i) => i.key, 'test', 60).set({ key: 'a', value: 1 });
    const other = new SharedStore<Item>((i) => i.key, 'test', 60);
    assert.deepEqual(await other.get('a'), { key: 'a', value: 1 });
    assert.equal(await other.get('b'), undefined);
    assert.deepEqual(cache.options, [{ ttl: 60, name: 'test' }]);
  });

  test('stores with another namespace do not see each other, keys are hashed', async () => {
    const cache = fakeRuntimeCache();
    await new SharedStore<Item>((i) => i.key, 'one', 60).set({ key: '?s=a b&page=1', value: 1 });
    assert.equal(await new SharedStore<Item>((i) => i.key, 'two', 60).get('?s=a b&page=1'), undefined);
    assert.match([...cache.items.keys()][0] ?? '', /^one:[0-9a-f]{64}$/);
  });

  test('a failing cache counts as empty and never throws', async () => {
    fakeRuntimeCache(true);
    const store = new SharedStore<Item>((i) => i.key, 'test', 60);
    assert.deepEqual(await store.set({ key: 'a', value: 1 }), { key: 'a', value: 1 });
    assert.equal(await store.get('a'), undefined);
  });
});

describe('shared store in use', () => {
  const movie = {
    Response: 'True',
    imdbID: 'tt0816692',
    Title: 'Interstellar',
    Year: '2014',
    Type: 'movie',
    Poster: 'N/A',
    Plot: 'A team travels through a wormhole.',
  };

  test('a title one instance fetched costs another instance no OMDb request', async () => {
    fakeRuntimeCache();
    let calls = 0;
    const fetchFn = (async () => {
      calls++;
      return new Response(JSON.stringify(movie));
    }) as unknown as typeof fetch;
    const instance = () =>
      new OmdbClient({
        apiKey: 'k',
        fetchFn,
        cache: new SharedStore<CacheEntry>((e) => e.key, 'omdb', 60),
      });
    await instance().details('tt0816692');
    assert.equal((await instance().details('tt0816692')).title, 'Interstellar');
    assert.equal(calls, 1);
  });

  test('a text one instance translated costs another instance no DeepL request', async () => {
    fakeRuntimeCache();
    let calls = 0;
    const translator: Translator = {
      name: 'DeepL',
      async translate(texts) {
        calls++;
        return texts.map((t) => `nl:${t}`);
      },
    };
    const instance = () =>
      new MovieLocalizer(
        translator,
        new SharedStore<CachedTranslation>((t) => t.key, 'deepl', 60),
      );
    const client = new OmdbClient({
      apiKey: 'k',
      fetchFn: (async () => new Response(JSON.stringify(movie))) as unknown as typeof fetch,
    });
    const detail = await client.details('tt0816692');
    await instance().localize(detail);
    const again = await instance().localize(detail);
    assert.equal(again.plot, 'nl:A team travels through a wormhole.');
    assert.equal(calls, 1);
  });
});
