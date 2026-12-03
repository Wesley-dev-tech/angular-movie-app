import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { createApp } from '../src/app.ts';
import { notFound } from '../src/errors.ts';
import { JsonFileFavorites } from '../src/favorites.ts';
import type { MovieSource, SearchQuery } from '../src/omdb.ts';
import { JsonFileRatings } from '../src/ratings.ts';
import { MovieLocalizer, type Translator } from '../src/translate.ts';
import type { MovieDetail, SearchResult } from '../src/types.ts';

// ── fakes: no network, no OMDb quota ──────────────────────────────
const matrix: MovieDetail = {
  imdbId: 'tt0133093',
  title: 'The Matrix',
  year: '1999',
  type: 'movie',
  poster: 'https://example.test/matrix.jpg',
  rated: 'R',
  released: '31 Mar 1999',
  runtime: '136 min',
  genres: ['Action', 'Sci-Fi'],
  directors: ['Lana Wachowski', 'Lilly Wachowski'],
  writers: [],
  actors: ['Keanu Reeves'],
  plot: 'A hacker learns the truth.',
  languages: ['English'],
  countries: ['United States'],
  awards: 'Won 4 Oscars.',
  ratings: [],
  metascore: 73,
  imdbRating: 8.7,
  imdbVotes: 2_000_000,
  boxOffice: null,
  totalSeasons: null,
};

class FakeMovies implements MovieSource {
  searches: SearchQuery[] = [];
  async search(query: SearchQuery): Promise<SearchResult> {
    this.searches.push(query);
    const items = [
      {
        imdbId: `tt00000${query.search.length}0`,
        title: query.search,
        year: '2008',
        type: 'movie',
        poster: null,
      },
    ];
    return { items, total: 1, page: query.page, totalPages: 1 };
  }
  async details(imdbId: string): Promise<MovieDetail> {
    if (imdbId !== matrix.imdbId) throw notFound('Deze titel werd niet gevonden.');
    return matrix;
  }
}

class FakeTranslator implements Translator {
  readonly name = 'DeepL' as const;
  calls = 0;
  async translate(texts: string[]): Promise<string[]> {
    this.calls++;
    return texts.map((t) => `[nl] ${t}`);
  }
}

// ── server ───────────────────────────────────────────────────────
const movies = new FakeMovies();
const translator = new FakeTranslator();
const app = createApp({
  movies,
  favorites: new JsonFileFavorites(),
  ratings: new JsonFileRatings(),
  localizer: new MovieLocalizer(translator),
});
const server = app.listen(0);
let base = '';

before(() => {
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
after(() => server.close());

const call = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(base + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
};

// ── tests ────────────────────────────────────────────────────────
describe('movies', () => {
  test('search validates its input', async () => {
    assert.equal((await call('GET', '/movies?search=a')).status, 400);
    assert.equal((await call('GET', '/movies?search=matrix&year=99')).status, 400);
    assert.equal((await call('GET', '/movies?search=matrix&type=book')).status, 400);
    assert.equal((await call('GET', '/movies?search=matrix&page=0')).status, 400);
  });

  test('search passes filters on', async () => {
    const res = await call('GET', '/movies?search=matrix&type=movie&year=1999&page=2');
    assert.equal(res.status, 200);
    assert.deepEqual(movies.searches.at(-1), {
      search: 'matrix',
      type: 'movie',
      year: '1999',
      page: 2,
    });
  });

  test('a whole search validates its input', async () => {
    assert.equal((await call('GET', '/search')).status, 400);
    assert.equal((await call('GET', '/search?search=a')).status, 400);
    assert.equal((await call('GET', '/search?search=matrix&quick=yes')).status, 400);
    assert.equal((await call('GET', '/search?type=book')).status, 400);
  });

  test('a whole search answers with every title and says whether that is all', async () => {
    const res = await call('GET', '/search?search=matrix&type=movie&quick=1');
    assert.equal(res.status, 200);
    // The fake titles have no poster, so none can be shown.
    assert.deepEqual(res.body, { items: [], total: 0, complete: true });
    assert.deepEqual(movies.searches.at(-1), {
      search: 'matrix',
      type: 'movie',
      year: undefined,
      page: 1,
    });
  });

  test('discover needs a type or a year', async () => {
    const res = await call('GET', '/discover');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  test('discover merges several word searches', async () => {
    const res = await call('GET', '/discover?year=2008');
    assert.equal(res.status, 200);
    assert.equal(res.body.total, null);
    assert.equal(typeof res.body.hasMore, 'boolean');
    assert.ok(res.body.items.length > 0);
  });

  test('a sparse discover page takes in the rest and offers no next page', async () => {
    const before = movies.searches.length;
    const res = await call('GET', '/discover?type=episode');
    assert.equal(res.status, 200);
    assert.equal(res.body.hasMore, false, 'no page 2 that would turn out empty');
    assert.equal(res.body.totalPages, 1);
    assert.equal(movies.searches.length - before, 20, 'all words were searched for this page');
  });

  test('details come back in Dutch and are translated only once', async () => {
    const first = await call('GET', '/movies/tt0133093');
    assert.equal(first.status, 200);
    assert.equal(first.body.plot, '[nl] A hacker learns the truth.');
    assert.equal(first.body.awards, '[nl] Won 4 Oscars.');
    assert.equal(first.body.plotOriginal, 'A hacker learns the truth.');
    assert.equal(first.body.translatedBy, 'DeepL');

    const callsBefore = translator.calls;
    await call('GET', '/movies/tt0133093');
    assert.equal(translator.calls, callsBefore, 'second request is served from the cache');
  });

  test('unknown or malformed ids', async () => {
    assert.equal((await call('GET', '/movies/tt9999999')).status, 404);
    assert.equal((await call('GET', '/movies/abc')).status, 400);
  });
});

describe('favorites', () => {
  test('full CRUD flow', async () => {
    const created = await call('POST', '/favorites', { imdbId: 'tt0133093', note: 'klassieker' });
    assert.equal(created.status, 201);
    assert.equal(created.headers.get('location'), '/api/favorites/tt0133093');
    assert.equal(created.body.title, 'The Matrix');
    assert.equal(created.body.watched, false);

    assert.equal((await call('POST', '/favorites', { imdbId: 'tt0133093' })).status, 409);

    const patched = await call('PATCH', '/favorites/tt0133093', { watched: true });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.watched, true);
    assert.equal(patched.body.note, 'klassieker');

    assert.equal((await call('GET', '/favorites')).body.length, 1);
    assert.equal((await call('DELETE', '/favorites/tt0133093')).status, 204);
    assert.equal((await call('DELETE', '/favorites/tt0133093')).status, 404);
  });

  test('rejects bad input', async () => {
    assert.equal((await call('POST', '/favorites', { imdbId: 'tt9999999' })).status, 404);
    assert.equal((await call('POST', '/favorites', '{not json')).status, 400);
    assert.equal((await call('POST', '/favorites', [1, 2])).status, 400);
    assert.equal((await call('PATCH', '/favorites/tt0133093', {})).status, 400);
  });
});

describe('ratings', () => {
  test('PUT creates (201) then replaces (200)', async () => {
    const first = await call('PUT', '/ratings/tt0133093', { stars: 4 });
    assert.equal(first.status, 201);
    assert.equal(first.body.stars, 4);

    const second = await call('PUT', '/ratings/tt0133093', { stars: 5 });
    assert.equal(second.status, 200);
    assert.equal(second.body.stars, 5);
    assert.equal(second.body.ratedAt, first.body.ratedAt, 'first rating date is kept');

    assert.equal((await call('GET', '/ratings/tt0133093')).body.stars, 5);
  });

  test('only whole stars from 1 to 5', async () => {
    for (const stars of [0, 6, 2.5, '4', null]) {
      assert.equal(
        (await call('PUT', '/ratings/tt0133093', { stars })).status,
        400,
        `stars=${stars}`,
      );
    }
  });

  test('DELETE removes the rating', async () => {
    assert.equal((await call('DELETE', '/ratings/tt0133093')).status, 204);
    assert.equal((await call('GET', '/ratings/tt0133093')).status, 404);
  });
});

test('unknown API routes answer with JSON 404', async () => {
  const res = await call('GET', '/nope');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'NOT_FOUND');
});
