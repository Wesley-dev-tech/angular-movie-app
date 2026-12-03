import express, { type ErrorRequestHandler, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { MAX_DISCOVER_PAGE, discover } from './discover.ts';
import type { FavoriteRepository } from './favorites.ts';
import { HttpError, badRequest, conflict, notFound } from './errors.ts';
import type { MovieSource } from './omdb.ts';
import type { RatingRepository } from './ratings.ts';
import { MovieLocalizer } from './translate.ts';
import type { ApiErrorBody } from './types.ts';
import * as v from './validate.ts';
import { WholeSearch } from './whole-search.ts';

export interface AppDeps {
  movies: MovieSource;
  favorites: FavoriteRepository;
  ratings: RatingRepository;
  /** Reads a whole search in one go; left out, one is made that keeps its answers in memory. */
  search?: WholeSearch;
  /** Puts plots into Dutch; without it the English OMDb texts are returned. */
  localizer?: MovieLocalizer;
  /** Optional folder with the built Angular app, served for every non-API route. */
  staticDir?: string;
}

export function createApp({
  movies,
  favorites,
  ratings,
  search = new WholeSearch({ movies }),
  localizer = new MovieLocalizer(undefined),
  staticDir,
}: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  /**
   * Does OMDb accept our keys right now? Per key only its state ("ok", "limit", "invalid" or
   * "unreachable"), never the key. Tells a used-up daily limit from a wrong key at a glance.
   */
  api.get('/health/omdb', async (_req, res) => {
    const report = await movies.keyReport?.();
    res.set('Cache-Control', 'no-store').json(report ?? { keys: [], working: 0, checkedAt: null });
  });

  /**
   * A whole search in one answer: every title that can be shown, so the app can cut it into
   * full pages with a real number of pages (whole-search.ts). With a title it is a search,
   * with only a type and/or a year it is browsing. `quick=1` asks for an answer at little
   * cost: all of it when that is known or small, otherwise the beginning (`complete: false`).
   */
  api.get('/search', async (req, res) => {
    const query = {
      search: v.optionalSearchTerm(req.query['search']),
      type: v.mediaType(req.query['type']),
      year: v.year(req.query['year']),
    };
    if (!query.search && !query.type && !query.year) {
      throw badRequest('Geef een "search", een "type" of een "year" op.');
    }
    const quick = v.flag(req.query['quick'], 'quick');
    const result = await search.read(query, quick, abortOnClose(req, res));
    res.set('Cache-Control', 'no-cache');
    // The beginning of a search is not for the CDN (Vercel's own header, set in vercel.ts):
    // it would keep answering with the beginning for a day, also once the whole is known.
    if (!result.complete) res.set('Vercel-CDN-Cache-Control', 'no-store');
    res.json(result);
  });

  // ── movies (read-only proxy over OMDb) ───────────────────────
  api.get('/movies', async (req, res) => {
    const query = {
      search: v.searchTerm(req.query['search']),
      type: v.mediaType(req.query['type']),
      year: v.year(req.query['year']),
      page: v.page(req.query['page']),
    };
    const result = await movies.search(query, abortOnClose(req, res));
    res.set('Cache-Control', 'no-cache').json(result);
  });

  /** Browse by type and/or year without a title (OMDb cannot do that by itself). */
  api.get('/discover', async (req, res) => {
    const query = {
      type: v.mediaType(req.query['type']),
      year: v.year(req.query['year']),
      page: v.page(req.query['page'], MAX_DISCOVER_PAGE),
    };
    if (!query.type && !query.year) {
      throw badRequest('Geef minstens een "type" of een "year" op om te ontdekken.');
    }
    const result = await discover(movies, query, abortOnClose(req, res));
    res.set('Cache-Control', 'no-cache').json(result);
  });

  api.get('/movies/:imdbId', async (req, res) => {
    const id = v.imdbId(req.params['imdbId']);
    const movie = await movies.details(id, abortOnClose(req, res));
    // no-cache: the text can change (e.g. once a DeepL key is added); the server cache is fast anyway.
    res.set('Cache-Control', 'no-cache').json(await localizer.localize(movie));
  });

  // ── favorites (CRUD) ─────────────────────────────────────────
  api.get('/favorites', async (_req, res) => {
    res.json(await favorites.list());
  });

  api.get('/favorites/:imdbId', async (req, res) => {
    const id = v.imdbId(req.params['imdbId']);
    const favorite = await favorites.get(id);
    if (!favorite) throw notFound(`${id} staat niet bij je favorieten.`);
    res.json(favorite);
  });

  api.post('/favorites', async (req, res) => {
    const body = v.object(req.body);
    const id = v.imdbId(body['imdbId']);
    const note = v.optionalNote(body['note']);
    if (await favorites.get(id)) throw conflict(`${id} staat al bij je favorieten.`);

    // Look the title up, so we store real data (and unknown ids give a 404).
    const movie = await movies.details(id);
    const created = await favorites.add(
      {
        imdbId: movie.imdbId,
        title: movie.title,
        year: movie.year,
        type: movie.type,
        poster: movie.poster,
      },
      note,
    );
    if (!created) throw conflict(`${id} staat al bij je favorieten.`);
    res.status(201).location(`/api/favorites/${id}`).json(created);
  });

  api.patch('/favorites/:imdbId', async (req, res) => {
    const id = v.imdbId(req.params['imdbId']);
    const body = v.object(req.body);
    const patch = {
      note: v.optionalNote(body['note']),
      watched: v.optionalBoolean(body['watched'], 'watched'),
    };
    if (patch.note === undefined && patch.watched === undefined) {
      throw badRequest('Stuur minstens "note" of "watched" mee.');
    }
    const updated = await favorites.update(id, patch);
    if (!updated) throw notFound(`${id} staat niet bij je favorieten.`);
    res.json(updated);
  });

  api.delete('/favorites/:imdbId', async (req, res) => {
    const id = v.imdbId(req.params['imdbId']);
    if (!(await favorites.remove(id))) throw notFound(`${id} staat niet bij je favorieten.`);
    res.status(204).end();
  });

  // ── ratings (the user's own 1–5 stars) ───────────────────────
  api.get('/ratings', async (_req, res) => {
    res.json(await ratings.list());
  });

  api.get('/ratings/:imdbId', async (req, res) => {
    const id = v.imdbId(req.params['imdbId']);
    const rating = await ratings.get(id);
    if (!rating) throw notFound(`Je gaf ${id} nog geen score.`);
    res.json(rating);
  });

  /** PUT is idempotent: rating the same title again replaces the score. */
  api.put('/ratings/:imdbId', async (req, res) => {
    const id = v.imdbId(req.params['imdbId']);
    const stars = v.stars(v.object(req.body)['stars']);
    const movie = await movies.details(id); // real title data; unknown id -> 404
    const { rating, created } = await ratings.upsert(
      {
        imdbId: movie.imdbId,
        title: movie.title,
        year: movie.year,
        type: movie.type,
        poster: movie.poster,
      },
      stars,
    );
    if (created) res.status(201).location(`/api/ratings/${id}`);
    res.json(rating);
  });

  api.delete('/ratings/:imdbId', async (req, res) => {
    const id = v.imdbId(req.params['imdbId']);
    if (!(await ratings.remove(id))) throw notFound(`Je gaf ${id} nog geen score.`);
    res.status(204).end();
  });

  api.use((req, _res, next) => {
    next(
      new HttpError(404, 'NOT_FOUND', `Geen route voor ${req.method} ${req.baseUrl}${req.path}.`),
    );
  });

  app.use('/api', api);

  // ── production: serve the Angular build with an SPA fallback ─
  if (staticDir && existsSync(join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }));
    app.get('/{*path}', (_req, res) => res.sendFile(join(staticDir, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

/**
 * Aborts the upstream OMDb request when the browser cancels its request
 * (the Angular resource() aborts stale searches while the user types).
 */
function abortOnClose(_req: Request, res: Response): AbortSignal {
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });
  return controller.signal;
}

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  // Client went away (e.g. an aborted search): nobody to answer.
  if (res.destroyed) return;

  let status = 500;
  let body: ApiErrorBody = { error: { code: 'INTERNAL', message: 'Er ging iets mis.' } };

  if (err instanceof HttpError) {
    status = err.status;
    body = { error: { code: err.code, message: err.message, details: err.details } };
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    body = {
      error: { code: 'INVALID_JSON', message: 'De body van het verzoek is geen geldige JSON.' },
    };
  } else {
    console.error(err);
  }

  res.status(status).json(body);
};
