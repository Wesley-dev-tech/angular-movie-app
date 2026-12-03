# Filmkompas

Your compass for films and series. Filmkompas is a film and series database as an installable web app (PWA): search while you type, browse by theme and year, keep favourites and give your own star ratings. It is built in Angular 22 with signals only (no RxJS). The app consumes its own REST API in Node and Express, and that API in turn consumes two external APIs: the [OMDb API](https://www.omdbapi.com) for the film data and the [DeepL API](https://www.deepl.com/pro-api) to translate plots and awards into Dutch. DeepL is optional: without a DeepL key the API skips it and those texts stay in English.

The interface is in Dutch (nl-BE).

**[Open the live app](https://filmkompas.vercel.app)**

## What's in the app

- **Home:** a rotating spotlight (_In de kijker_) and 12 themes as tiles and as scrolling rows: iconic films, series, science fiction, the Low Countries, animation, crime, comedy, horror, romance, documentaries, war and fantasy.
- **Search:** results while you type, for films, series and episodes, with posters. A page of results always fills its rows, on every screen, and the number of pages is real: a search is read as a whole and titles whose poster no longer exists are left out before anything is shown.
- **Filters:** by type, theme and year, also without a search term ("Series from 2008", "Horror").
- **Detail page:** IMDb score, Metascore, the plot in Dutch (translated with DeepL), cast and crew, and trivia.
- **Favourites:** save a title, tick it off as _watched_ and add a note.
- **Ratings:** give a title 1 to 5 stars yourself.
- **My lists:** separate pages for favourites and ratings, plus a back-to-top button.
- **Installable:** add it to the home screen of an iPhone or Android phone and it opens like an app.

Filmkompas is responsive and has its own house style, see [docs/huisstijl.md](docs/huisstijl.md). The colour palette comes from [Coolors](https://coolors.co/palette/606c38-283618-fefae0-dda15e-bc6c25): olive, forest green, cream, caramel and copper, and no colour outside it.

## Built with

- [Angular 22](https://angular.dev/) with signals only, standalone components and the new control flow
- [Node](https://nodejs.org/) 24+ and [Express 5](https://expressjs.com/) for the REST API, in TypeScript that Node runs directly
- [OMDb API](https://www.omdbapi.com) for the data and posters
- [DeepL API](https://www.deepl.com/pro-api) for the Dutch plots (optional)
- [Phosphor Icons](https://phosphoricons.com) (duotone), only the icons that are used
- Plus Jakarta Sans via Google Fonts
- Colour palette from [Coolors](https://coolors.co)
- Angular service worker for the PWA
- [Vitest](https://vitest.dev/) for the app and the Node test runner for the API
- [Vercel](https://vercel.com/) for hosting, with esbuild to bundle the API

## Getting started

You need **Node 24 or newer** (the server runs TypeScript directly with Node).

```bash
git clone https://github.com/Wesley-dev-tech/angular-movie-app.git
cd angular-movie-app
npm install
npm --prefix server install
```

Set the API keys:

```bash
cp server/.env.example server/.env
# OMDB_API_KEY  -> free at https://www.omdbapi.com/apikey.aspx
# DEEPL_API_KEY -> optional, free at https://www.deepl.com/pro-api (ends in :fx)
#                  without it the plots stay in English
```

Start the API and the app in two terminals:

```bash
npm run api   # REST API on http://localhost:3000/api
npm start     # Angular on http://localhost:4200 (passes /api on to port 3000)
```

The keys live **only on the server** (`server/.env`, not in git). The browser never sees them.

Other scripts:

```bash
npm run build              # production build
npm --prefix server start  # serves the API and the built app together
npm test                   # Angular unit tests (Vitest)
npm run test:api           # API tests (Node test runner, with a fake OMDb: no real requests)
```

## Online (Vercel)

The app runs on Vercel from this repository: the Angular build as static files and the Express API as one serverless function. Every push to `main` goes live automatically.

- `scripts/vercel-build.mjs` builds the app (`--configuration production,vercel`) and bundles the API (`server/src/vercel.ts`) with esbuild.
- Online, favourites and ratings are kept in the browser of each visitor (localStorage), so everyone has their own list. Locally they go to the REST API.
- Search results and titles are cached for a day on the Vercel CDN (cleared on every deploy), so most visitors never reach the function.
- The answers of OMDb and the translations of DeepL are kept in Vercel's [Runtime Cache](https://vercel.com/docs/runtime-cache) (`server/src/shared-store.ts`): every instance of the function shares them and a new deploy keeps them, so a deploy does not cost the OMDb quota again. `GET /api/health/cache` shows whether it works.
- The keys are environment variables in the Vercel project: `OMDB_API_KEY` and `DEEPL_API_KEY`, with extra keys as `OMDB_API_KEY_1`, `OMDB_API_KEY_2`, ... and `DEEPL_API_KEY_1`, `DEEPL_API_KEY_2`, ... (or several in one variable, separated by commas). When one key is used up, the next one is taken.
- A test branch (preview deployment) without its own `OMDB_API_KEY` uses the API of the live site, so it still shows titles.

## REST API

All answers are JSON. Errors always have the shape `{ "error": { "code", "message" } }`.

| Method | Path | What |
| --- | --- | --- |
| `GET` | `/api/health/omdb` | The state of every OMDb key: `ok`, `limit`, `invalid` or `unreachable` (never the key) |
| `GET` | `/api/search?search=&type=&year=&quick=` | A whole search in one answer: every title with a poster that exists. With `search` by title, without it browsing by `type` and/or `year`. `quick=1` gives only the beginning of a search with many results (`complete: false`) |
| `GET` | `/api/movies?search=&type=&year=&page=` | One page of ten of a search by title (at least 2 characters) |
| `GET` | `/api/discover?type=&year=&page=` | Browse by type and/or year, without a title |
| `GET` | `/api/movies/:imdbId` | Details, with plot and awards in Dutch |
| `GET` | `/api/favorites` | All favourites |
| `POST` | `/api/favorites` | `{ imdbId, note? }` gives `201` (`409` if it already exists) |
| `GET` | `/api/favorites/:imdbId` | One favourite |
| `PATCH` | `/api/favorites/:imdbId` | `{ note?, watched? }` |
| `DELETE` | `/api/favorites/:imdbId` | `204` |
| `GET` | `/api/ratings` | All your ratings |
| `GET` | `/api/ratings/:imdbId` | One rating |
| `PUT` | `/api/ratings/:imdbId` | `{ stars: 1-5 }` gives `201` the first time, `200` after that |
| `DELETE` | `/api/ratings/:imdbId` | `204` |

The Angular app never calls OMDb or DeepL directly: it only consumes these endpoints (`src/app/api/movie-api.ts`). Why an API of its own between the app and OMDb and DeepL?

- The **keys** of OMDb and DeepL stay on the server.
- OMDb is slow (0.3 to 7 s per request). The server **caches** answers for 6 hours, so the second time takes about 1 ms.
- DeepL translations are **cached** too (`server/src/translate.ts`), so the same text is translated only once.
- OMDb fields are **cleaned up**: camelCase, `null` instead of `"N/A"`, lists instead of text.
- OMDb cannot search without a title. `/api/discover` solves that by combining a few common title words with your filters.
- OMDb answers ten titles at a time, and many of its poster addresses are dead. `/api/search` reads a **whole search** on the server (every page, posters checked) and gives it in one answer, so a phone sends one or two requests for a search instead of dozens (`server/src/whole-search.ts`).

## Signals, no RxJS

All state and all async data run through signals:

| Needed for | Used |
| --- | --- |
| Input and state | `signal`, `computed` |
| Derived state you can also set yourself | `linkedSignal` (for example the page back to 1 on a new search term) |
| Fetching data | `resource()` with `fetch` and `AbortSignal`: old requests are cancelled |
| Debounce while typing | the loader waits 250 ms; typing on cancels the wait |
| Saving (POST/PUT/PATCH/DELETE) | `syncQueue()`: a signal queue with `resource` and `effect`, one change at a time, in order, optimistic in the UI |
| Route parameters | `input()` via `withComponentInputBinding()` |
| DOM elements | `viewChild()` |
| Templates | only `@if`, `@for`, `@switch`, `@let`, `@defer` |

The code has no `import ... from 'rxjs'`, `subscribe`, `HttpClient`, `*ngFor` or `NgModule` anywhere. (The `rxjs` package is still in `package.json` because Angular needs it internally.)

## Project structure

```text
src/app/
  api/              MovieApi (fetch client with cache), models, syncQueue, Dutch labels, prefetch
  brand/            Logo (compass), icons and posters
  search/           Home and search: SearchStore, SearchPage, MovieCard
  showcase/         Rows, spotlight, ScrollRow, collections
  movie-detail/     Detail page
  favorites/        FavoritesStore, heart button
  ratings/          RatingsStore, stars
  my-list/          Favourites and ratings pages
server/src/
  app.ts            Express routes and error handling
  omdb.ts           OMDb client with cache and normalisation
  discover.ts       Browsing by type and year
  translate.ts      DeepL and translation cache
  favorites.ts, ratings.ts, json-collection.ts   storage in server/data/*.json
  vercel.ts         Entry point for the Vercel function
scripts/            Vercel build
docs/               House style
```

## Privacy

There is no account and no login. Online, favourites and ratings stay in the browser of the visitor and are gone when the browser data is cleared. Only these requests leave the device:

- **Search and details:** to the Filmkompas API on Vercel, which asks OMDb and DeepL. The API keys are never sent to the browser.
- **Posters:** loaded directly from the image server that OMDb points to (Amazon).
- **Font:** Plus Jakarta Sans is loaded from Google Fonts.

## How it was made

I made the decisions and approved every step. The code was written together with Claude (Anthropic) as an AI assistant. Nothing was committed or published without my approval.

## Third-party licences

| Package | Licence | Used for |
| --- | --- | --- |
| Angular | MIT | the app |
| Express | MIT | the REST API |
| Phosphor Icons | MIT | icons (in `src/app/brand/phosphor.ts`) |
| Plus Jakarta Sans | SIL OFL 1.1 | all text |
| OMDb API | CC BY-NC 4.0 | film data and posters |

## Licence

The source can be read here, but it is not open source: nobody may use, copy or distribute it without my permission. The licences of the libraries, icons, font and data above still apply to those parts.

## Author

Wesley Bogaerts, Full Stack & AI automation student at SyntraPXL.
See more of my work in my [portfolio](https://wesley-dev-tech.github.io/).
