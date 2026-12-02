import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { OmdbClient } from '../src/omdb.ts';

const movie = {
  Response: 'True',
  imdbID: 'tt0816692',
  Title: 'Interstellar',
  Year: '2014',
  Type: 'movie',
  Poster: 'N/A',
};

/** A fake OMDb: answers from the list in order, then keeps repeating the last answer. */
function fakeFetch(...answers: object[]) {
  let calls = 0;
  const fn = (async () => {
    const body = answers[Math.min(calls, answers.length - 1)];
    calls++;
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  return { fn, calls: () => calls };
}

describe('OMDb cache', () => {
  test('a cached title is not fetched again', async () => {
    const omdb = fakeFetch(movie);
    const client = new OmdbClient({ apiKey: 'k', fetchFn: omdb.fn });
    await client.details('tt0816692');
    await client.details('tt0816692');
    assert.equal(omdb.calls(), 1);
  });

  test('out of quota: the expired cached title is served instead of an error', async () => {
    const omdb = fakeFetch(movie, { Response: 'False', Error: 'Request limit reached!' });
    const client = new OmdbClient({ apiKey: 'k', ttlMs: -1, fetchFn: omdb.fn });
    await client.details('tt0816692');
    const again = await client.details('tt0816692');
    assert.equal(again.title, 'Interstellar');
    assert.equal(omdb.calls(), 2);
  });
});

describe('several API keys', () => {
  test('when the first key hits its limit, the next key is used', async () => {
    const used: string[] = [];
    const fn = (async (url: URL) => {
      const key = new URL(url).searchParams.get('apikey') ?? '';
      used.push(key);
      const body = key === 'a' ? { Response: 'False', Error: 'Request limit reached!' } : movie;
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    const client = new OmdbClient({ apiKey: 'a, b', fetchFn: fn });
    assert.equal((await client.details('tt0816692')).title, 'Interstellar');
    assert.deepEqual(used, ['a', 'b']);
    // The used-up key rests: the next request goes straight to the second key.
    await client.details('tt1375666');
    assert.deepEqual(used, ['a', 'b', 'b']);
  });
});

describe('key report', () => {
  /** A fake OMDb that answers per key: a = limit, b = refused, c = works, d = no answer. */
  function perKey() {
    const used: string[] = [];
    const fn = (async (url: URL) => {
      const key = new URL(url).searchParams.get('apikey') ?? '';
      used.push(key);
      if (key === 'd') throw new Error('network down');
      const body =
        key === 'a'
          ? { Response: 'False', Error: 'Request limit reached!' }
          : key === 'b'
            ? { Response: 'False', Error: 'Invalid API key!' }
            : movie;
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    return { fn, used };
  }

  test('tells per key whether it works, is at its limit or is refused', async () => {
    const omdb = perKey();
    const client = new OmdbClient({ apiKey: 'a,b,c,d', fetchFn: omdb.fn });
    const report = await client.keyReport();
    assert.deepEqual(report.keys, ['limit', 'invalid', 'ok', 'unreachable']);
    assert.equal(report.working, 1);
    assert.doesNotMatch(JSON.stringify(report), /"[abcd]"/); // states only, never a key
  });

  test('is kept for a while: asking again sends no new requests', async () => {
    const omdb = perKey();
    const client = new OmdbClient({ apiKey: 'a,c', fetchFn: omdb.fn });
    await client.keyReport();
    await client.keyReport();
    assert.deepEqual(omdb.used, ['a', 'c']);
  });

  test('a key that works again is used again at once', async () => {
    let limited = true;
    const used: string[] = [];
    const fn = (async (url: URL) => {
      const key = new URL(url).searchParams.get('apikey') ?? '';
      used.push(key);
      const refused = key === 'a' && limited;
      const body = refused ? { Response: 'False', Error: 'Request limit reached!' } : movie;
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    const client = new OmdbClient({ apiKey: 'a,b', fetchFn: fn });
    await client.details('tt0816692'); // a is refused and rests, b answers
    limited = false;
    await client.keyReport(); // a answers again
    await client.details('tt1375666');
    assert.deepEqual(used, ['a', 'b', 'a', 'b', 'a']);
  });
});

describe('daily budget', () => {
  test('a key is not used beyond its budget; the cache answers instead', async () => {
    const omdb = fakeFetch(movie);
    const client = new OmdbClient({ apiKey: 'k', ttlMs: -1, dailyBudget: 1, fetchFn: omdb.fn });
    await client.details('tt0816692'); // 1st request: within budget
    const again = await client.details('tt0816692'); // budget used: stale cache, no request
    assert.equal(again.title, 'Interstellar');
    assert.equal(omdb.calls(), 1);
    await assert.rejects(client.details('tt1375666'), /daglimiet/); // not cached: clear error
    assert.equal(omdb.calls(), 1);
  });
});

describe('search results', () => {
  test('titles without a poster are left out', async () => {
    const page = {
      Response: 'True',
      totalResults: '2',
      Search: [
        { imdbID: 'tt1', Title: 'With', Year: '2020', Type: 'movie', Poster: 'https://img/1.jpg' },
        { imdbID: 'tt2', Title: 'Without', Year: '2020', Type: 'movie', Poster: 'N/A' },
      ],
    };
    const client = new OmdbClient({ apiKey: 'k', fetchFn: fakeFetch(page).fn });
    const result = await client.search({ search: 'x', page: 1 });
    assert.deepEqual(result.items.map((m) => m.title), ['With']);
  });
});

describe('OMDb keys from the environment', () => {
  test('OMDB_API_KEY first, then OMDB_API_KEY_1, _2 ... in number order', async () => {
    const { omdbKeysFromEnv } = await import('../src/omdb.ts');
    const env = {
      OMDB_API_KEY_10: 'j',
      OMDB_API_KEY_2: 'b, c',
      OMDB_API_KEY: 'a',
      OMDB_API_KEY_1: 'z',
      OMDB_API_KEY_3: 'd',
      OMDB_API_KEY_X: 'ignored',
      DEEPL_API_KEY: 'ignored',
    };
    assert.equal(omdbKeysFromEnv(env), 'a,z,b,c,d,j');
  });

  test('works without OMDB_API_KEY itself', async () => {
    const { omdbKeysFromEnv } = await import('../src/omdb.ts');
    assert.equal(omdbKeysFromEnv({ OMDB_API_KEY_2: 'b', OMDB_API_KEY_1: 'a' }), 'a,b');
  });

  test('empty and double keys are left out', async () => {
    const { omdbKeysFromEnv } = await import('../src/omdb.ts');
    assert.equal(omdbKeysFromEnv({ OMDB_API_KEY: 'a,,a', OMDB_API_KEY_2: ' ' }), 'a');
    assert.equal(omdbKeysFromEnv({}), '');
  });
});
