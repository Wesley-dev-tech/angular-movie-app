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
