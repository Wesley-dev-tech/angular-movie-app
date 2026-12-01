# Filmkompas

> Your compass for movies and series

Filmkompas is a Dutch-language movie and series finder. The frontend is built with
**Angular 22** using **signals only** (no RxJS in the app code), and it talks to its own
**Express REST API**, which sits in front of the [OMDb API](https://www.omdbapi.com).
Plot summaries are translated into Dutch with [DeepL](https://www.deepl.com).

_Nederlandstalige versie: [docs/README.nl.md](docs/README.nl.md)_

<!-- screenshots: add docs/screenshots/home.png etc. -->

> Screenshots will be added here (home page, search, detail page, favorites).

## Features

- **Live search** for movies, series and episodes while you type, with a 250 ms debounce;
  outdated requests are aborted, both in the browser and on the server.
- **Filters** by type, year and theme. You can also browse without a title
  (e.g. "series from 2008") through `/api/discover`.
- **Home page** with a rotating spotlight, themed rows (iconic movies, binge-worthy series,
  sci-fi, talent from Belgium and the Netherlands, animation, crime, comedy, horror, …) and
  theme tiles. Rows further down load only when scrolled into view.
- **Detail page** with an IMDb score ring, Metascore, the plot in Dutch, cast and crew,
  awards and other facts.
- **Favorites**: save a title, mark it as watched and add a personal note.
- **Ratings**: give a title 1 to 5 stars.
- Separate **Favorites** and **Scores** pages.
- Details are prefetched when you hover a card, so the detail page usually opens instantly.
- **Responsive** and touch friendly (swipeable rows, phone and tablet layouts).
- Fully **Dutch UI** (`nl-BE` formatting for numbers and dates).
- Its own brand identity: logo, colours, typography and icons, documented in the
  [brand guide](docs/huisstijl.md) (in Dutch).

## Tech stack

| Layer    | Technology                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| Frontend | Angular 22: standalone components, signals, zoneless change detection, `OnPush` everywhere, lazy-loaded routes          |
| Testing  | Vitest + jsdom (Angular), `node:test` (API)                                                                             |
| Backend  | Node.js 24+ running TypeScript natively (no build step), Express 5                                                      |
| Data     | [OMDb API](https://www.omdbapi.com) for titles and posters; JSON files for favorites, ratings and the translation cache |
| Language | [DeepL API Free](https://www.deepl.com/pro-api) for Dutch plot translations (optional)                                  |
| Icons    | [Phosphor Icons](https://phosphoricons.com) SVG data (duotone, bold for buttons), generated into `phosphor.ts`          |
| Tooling  | TypeScript 6, Prettier                                                                                                  |

## Signals, no RxJS

All state and all asynchronous data in the frontend go through Angular signals:

| Need                                    | API used                                                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Input and state                         | `signal`, `computed`                                                                                        |
| Derived state you can also set yourself | `linkedSignal` (e.g. back to page 1 when the query or a filter changes)                                     |
| Fetching data                           | `resource()` with `fetch` and its `AbortSignal`, so stale requests are cancelled                            |
| Debounce while typing                   | the resource loader waits 250 ms first; a new keystroke aborts that wait                                    |
| Saving (POST/PUT/PATCH/DELETE)          | `syncQueue()`: a signal queue + `resource` + `effect`; one change at a time, in order, optimistic in the UI |
| Route parameters                        | `input()` via `withComponentInputBinding()`                                                                 |
| DOM elements                            | `viewChild()`                                                                                               |
| Lazy home rows                          | `@defer (on viewport)`                                                                                      |
| Templates                               | built-in control flow only: `@if`, `@for`, `@switch`, `@let`, `@defer`                                      |

There is no `import … from 'rxjs'`, `subscribe`, `HttpClient`, `*ngFor` or `NgModule` in
the code. `rxjs` is still listed in `package.json` only because Angular itself depends on it.

The write path is worth a look: [`sync-queue.ts`](src/app/api/sync-queue.ts) sends
favorites and ratings changes to the server one by one, using nothing but a signal, a
`resource` and an `effect`.

## Architecture

```
Browser
  └─ Angular app (signals, resource + fetch)
        │  /api/*   (same origin; `ng serve` proxies to :3000 in development)
        ▼
     Express API (Node 24)
        ├─ OMDb API      titles, posters, details   (in-memory cache, 6 h)
        ├─ DeepL API     plot + awards → Dutch      (optional)
        └─ server/data/*.json   favorites, ratings, translation cache
```

Why an API in between instead of calling OMDb from the browser?

- **API keys stay on the server** (`server/.env`, not in git). The browser never sees them.
- **OMDb is slow** (0.3 to 7 s per request). The server caches responses for 6 hours, so a
  repeat request takes about 1 ms. It also helps with the free tier's 1,000 requests a day.
- **Normalised responses**: camelCase fields, `null` instead of `"N/A"`, lists instead of
  comma-separated strings, numbers instead of strings.
- **Discover**: OMDb can only search by title. `/api/discover` combines a set of very common
  title words with your filters, runs those searches in parallel and merges the results.
- **Translations are cached**: each text is sent to DeepL once and stored, so the free quota
  is only spent on titles nobody opened before.

## Getting started

**Prerequisites:** Node.js 24 or newer (the server runs TypeScript directly with Node).

```bash
# 1. Install dependencies (frontend and server)
npm install
npm --prefix server install

# 2. Configure API keys
cp server/.env.example server/.env
#    OMDB_API_KEY   required, free: https://www.omdbapi.com/apikey.aspx
#    DEEPL_API_KEY  optional, free: https://www.deepl.com/pro-api (free keys end in :fx)
#                   without it, plots stay in English

# 3. Run (two terminals)
npm run api     # REST API on http://localhost:3000/api
npm start       # Angular on http://localhost:4200 (proxies /api to port 3000)
```

Then open <http://localhost:4200>.

**Production:** run `npm run build`, then `npm --prefix server start`. The Express server
serves both the API and the built app (with an SPA fallback) on one port.

## Tests

```bash
npm test          # Angular unit tests (Vitest): 14 tests
npm run test:api  # API tests (node:test) against a fake OMDb and translator: 12 tests
```

The API tests never hit the real OMDb or DeepL, so they need no keys.

## REST API

All responses are JSON. Errors always have the shape
`{ "error": { "code": "...", "message": "..." } }` (messages are in Dutch).

| Method   | Path                                    | Body                  | Responses                                                     |
| -------- | --------------------------------------- | --------------------- | ------------------------------------------------------------- |
| `GET`    | `/api/health`                           |                       | `200` `{ "status": "ok" }`                                    |
| `GET`    | `/api/movies?search=&type=&year=&page=` |                       | `200`; `400` (search under 2 chars); `422` (too many results) |
| `GET`    | `/api/discover?type=&year=&page=`       |                       | `200`; `400` (neither `type` nor `year`, or page > 50)        |
| `GET`    | `/api/movies/:imdbId`                   |                       | `200` (plot and awards in Dutch); `400`; `404`                |
| `GET`    | `/api/favorites`                        |                       | `200`                                                         |
| `POST`   | `/api/favorites`                        | `{ imdbId, note? }`   | `201` + `Location`; `400`; `404` (unknown title); `409`       |
| `GET`    | `/api/favorites/:imdbId`                |                       | `200`; `404`                                                  |
| `PATCH`  | `/api/favorites/:imdbId`                | `{ note?, watched? }` | `200`; `400` (neither field sent); `404`                      |
| `DELETE` | `/api/favorites/:imdbId`                |                       | `204`; `404`                                                  |
| `GET`    | `/api/ratings`                          |                       | `200`                                                         |
| `GET`    | `/api/ratings/:imdbId`                  |                       | `200`; `404`                                                  |
| `PUT`    | `/api/ratings/:imdbId`                  | `{ stars: 1–5 }`      | `201` + `Location` the first time, then `200`; `400`; `404`   |
| `DELETE` | `/api/ratings/:imdbId`                  |                       | `204`; `404`                                                  |

- `type` is `movie`, `series` or `episode`; `year` is four digits; `page` is 1–100
  (1–50 for discover). `note` is at most 500 characters; `stars` is a whole number.
- Malformed JSON gives `400 INVALID_JSON`; an unknown `/api` route gives a JSON `404`.
- Upstream problems: `502` (OMDb unreachable or invalid server key), `503` (OMDb daily limit).

## Project structure

```
src/app/
  api/           MovieApi (fetch client with cache), models, syncQueue, Dutch labels, prefetch
  brand/         Logo (compass) and Icon (SVG icons)
  search/        home + search: SearchStore, SearchPage, MovieCard
  showcase/      themed rows, spotlight, ScrollRow, curated collections
  movie-detail/  detail page
  favorites/     FavoritesStore, heart button
  ratings/       RatingsStore, stars
  my-list/       Favorites and Scores pages
server/src/
  app.ts         Express routes + error handling
  omdb.ts        OMDb client with cache and normalisation
  discover.ts    browse by type/year
  translate.ts   DeepL client + translation cache
  favorites.ts, ratings.ts, json-collection.ts   storage in server/data/*.json
server/test/     API tests (node:test)
docs/            brand guide (huisstijl.md), Dutch README
```

## Deployment

The app runs on **Vercel**: the Angular build as static files and the Express API as one
serverless function, from this same repository. Every push to `main` deploys.

- `vercel.json` installs the app and the server and runs `scripts/vercel-build.mjs`, which
  writes Vercel's Build Output API: the app (`ng build --configuration production,vercel`),
  the API bundled by esbuild from `server/src/vercel.ts`, and the routes (`/api/*` to the
  function, every other path to the app).
- **Favorites and ratings** live in each visitor's browser (localStorage) in the online
  version, so every visitor has their own list. Locally they go to the REST API as before.
  The `vercel` build configuration switches this (`USER_DATA_IN_BROWSER`).
- **Caching:** search, discover and title details are cached on Vercel's CDN for a day
  (cleared on every deploy), so most visitors never reach OMDb or DeepL. The OMDb and
  translation caches of a running function live in `/tmp`.
- **Keys** are environment variables in the Vercel project: `OMDB_API_KEY` (several keys
  separated by commas) and `DEEPL_API_KEY` (optional; without it plots stay in English).

## Credits

- Movie data and posters: [OMDb API](https://www.omdbapi.com) (CC BY-NC 4.0).
- Icons: [Phosphor Icons](https://phosphoricons.com), MIT.
- Dutch translations: [DeepL API](https://www.deepl.com/pro-api).
- Built as a course project at Syntra.

## License

No license specified yet.
