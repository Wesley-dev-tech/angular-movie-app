> English version: [README.md](../README.md)

# Filmkompas

> Jouw kompas voor film & series

Filmkompas is een film- en seriedatabank in **Angular 22**, gebouwd met **alleen signals**
(geen RxJS), met een eigen **REST API** in **Node/Express** die de
[OMDb API](https://www.omdbapi.com) aanspreekt.

## Wat kan de app?

- **Zoeken terwijl je typt** naar films, series en afleveringen, met posters; een pagina
  resultaten vult altijd haar rijen, op elk scherm, en het aantal pagina's klopt van bij het
  begin (titels zonder werkende poster vallen vooraf weg)
- **Filteren op type, thema en jaar**, ook zonder zoekterm ("Series uit 2008", "Horror")
- **Startpagina** met een roterende _In de kijker_, 12 thema's als tegels en als rijen
  (iconische films, series, sciencefiction, Lage Landen, animatie, misdaad, komedie,
  horror, romantiek, docu's, oorlog, fantasy)
- **Detailpagina** met IMDb-score, Metascore, verhaal (in het Nederlands via DeepL), makers en weetjes
- **Favorieten** bewaren, aanvinken als _gezien_ en een notitie toevoegen
- **Zelf een score geven** van 1 tot 5 sterren
- Aparte pagina's **Favorieten** en **Scores**, plus een knop _terug naar boven_
- Volledig **Nederlandstalig** (nl-BE), **responsive** en met een eigen
  [huisstijl](huisstijl.md)

## Opstarten

Je hebt **Node 24 of nieuwer** nodig (de server draait TypeScript rechtstreeks met Node).

```bash
# 1. Pakketten installeren
npm install
npm --prefix server install

# 2. Sleutels instellen
cp server/.env.example server/.env
#    OMDB_API_KEY  -> gratis via https://www.omdbapi.com/apikey.aspx
#    DEEPL_API_KEY -> optioneel, gratis via https://www.deepl.com/pro-api (eindigt op :fx)
#                     zonder deze sleutel blijven de beschrijvingen in het Engels

# 3. Starten (twee terminals)
npm run api     # REST API op http://localhost:3000/api
npm start       # Angular op http://localhost:4200 (stuurt /api door naar poort 3000)
```

De API-sleutels staan **alleen op de server** (`server/.env`, niet in git). De browser krijgt ze nooit te zien.

**Productie:** `npm run build`, daarna serveert `npm --prefix server start` zowel de API als de gebouwde app.

## Testen

```bash
npm test          # Angular-unittests (Vitest)
npm run test:api  # API-tests (Node test runner, met een nep-OMDb: geen echte verzoeken)
```

## Online (Vercel)

De app staat op **Vercel**: de Angular-build als statische bestanden en de Express-API als
één serverless functie, uit deze repository. Elke push naar `main` gaat automatisch online.

- `scripts/vercel-build.mjs` bouwt de app (`--configuration production,vercel`) en bundelt de
  API (`server/src/vercel.ts`) met esbuild.
- **Favorieten en scores** staan online in de browser van elke bezoeker (localStorage): ieder
  zijn eigen lijst. Lokaal gaan ze zoals voorheen naar de REST API.
- Zoekresultaten en titels worden een dag op Vercels CDN bewaard (gewist bij elke deploy),
  zodat de meeste bezoekers OMDb en DeepL niet aanspreken.
- De sleutels staan als omgevingsvariabelen in het Vercel-project: `OMDB_API_KEY` (meerdere
  sleutels gescheiden door komma's) en `DEEPL_API_KEY`.

## REST API

Alle antwoorden zijn JSON. Fouten hebben altijd de vorm `{ "error": { "code", "message" } }`.

| Methode  | Pad                                     | Wat                                                    |
| -------- | --------------------------------------- | ------------------------------------------------------ |
| `GET`    | `/api/movies?search=&type=&year=&page=` | Zoeken op titel (min. 2 tekens)                        |
| `GET`    | `/api/discover?type=&year=&page=`       | Bladeren op type en/of jaar, zonder titel              |
| `GET`    | `/api/movies/:imdbId`                   | Details, met verhaal en prijzen in het Nederlands      |
| `GET`    | `/api/favorites`                        | Alle favorieten                                        |
| `POST`   | `/api/favorites`                        | `{ imdbId, note? }` → `201` (`409` als hij al bestaat) |
| `GET`    | `/api/favorites/:imdbId`                | Eén favoriet                                           |
| `PATCH`  | `/api/favorites/:imdbId`                | `{ note?, watched? }`                                  |
| `DELETE` | `/api/favorites/:imdbId`                | `204`                                                  |
| `GET`    | `/api/ratings`                          | Al je scores                                           |
| `GET`    | `/api/ratings/:imdbId`                  | Eén score                                              |
| `PUT`    | `/api/ratings/:imdbId`                  | `{ stars: 1–5 }` → `201` de eerste keer, daarna `200`  |
| `DELETE` | `/api/ratings/:imdbId`                  | `204`                                                  |

Waarom een eigen API tussen de app en OMDb?

- De **sleutels** blijven op de server.
- OMDb is traag (0,3 tot 7 s per verzoek). De server **cachet** antwoorden 6 uur, dus een
  tweede keer duurt het ongeveer 1 ms.
- OMDb-velden worden **opgeschoond**: camelCase, `null` in plaats van `"N/A"`, lijsten in plaats van tekst.
- OMDb kan niet zoeken zonder titel. `/api/discover` lost dat op door een paar veelvoorkomende
  titelwoorden met je filters te combineren.

## Signals, geen RxJS

Alle toestand en alle asynchrone data lopen via signals:

| Nodig voor                                    | Gebruikt                                                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Invoer en toestand                            | `signal`, `computed`                                                                                                   |
| Afgeleide toestand die je ook zelf kan zetten | `linkedSignal` (bv. pagina terug naar 1 bij een nieuwe zoekterm)                                                       |
| Data ophalen                                  | `resource()` met `fetch` + `AbortSignal`: oude verzoeken worden afgebroken                                             |
| Debounce tijdens het typen                    | de loader wacht 250 ms; wie verder typt breekt die wachttijd af                                                        |
| Bewaren (POST/PUT/PATCH/DELETE)               | `syncQueue()`: een signal-wachtrij + `resource` + `effect`, één wijziging tegelijk, in volgorde, optimistisch in de UI |
| Route-parameters                              | `input()` via `withComponentInputBinding()`                                                                            |
| DOM-elementen                                 | `viewChild()`                                                                                                          |
| Templates                                     | alleen `@if`, `@for`, `@switch`, `@let`, `@defer`                                                                      |

In de code staat geen enkele `import … from 'rxjs'`, `subscribe`, `HttpClient`, `*ngFor` of `NgModule`.
(Het pakket `rxjs` staat wel in `package.json`, omdat Angular het intern nog nodig heeft.)

## Structuur

```
src/app/
  api/          MovieApi (fetch-client met cache), modellen, syncQueue, NL-labels, prefetch
  brand/        Logo (kompas) en Icon (SVG-iconen)
  search/       startpagina + zoeken: SearchStore, SearchPage, MovieCard
  showcase/     rijen, In de kijker, ScrollRow, collecties
  movie-detail/ detailpagina
  favorites/    FavoritesStore, hartjesknop
  ratings/      RatingsStore, sterren
  my-list/      Favorieten- en Scores-pagina
server/src/
  app.ts        Express-routes + foutafhandeling
  omdb.ts       OMDb-client met cache en normalisatie
  discover.ts   bladeren op type/jaar
  translate.ts  DeepL + vertaalcache
  favorites.ts, ratings.ts, json-collection.ts   opslag in server/data/*.json
docs/huisstijl.md   logo, kleuren, typografie
```

Gegevens en posters: [OMDb API](https://www.omdbapi.com) (CC BY-NC 4.0).
