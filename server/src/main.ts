import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { OmdbClient } from './omdb.ts';

const port = Number(process.env['PORT'] ?? 3000);
const apiKey = process.env['OMDB_API_KEY'] ?? '';

if (!apiKey) {
  console.error('OMDB_API_KEY is missing. Copy server/.env.example to server/.env and add your key.');
  process.exit(1);
}

const staticDir = fileURLToPath(new URL('../../dist/movie-search/browser', import.meta.url));

const app = createApp({
  movies: new OmdbClient({ apiKey }),
  staticDir,
});

app.listen(port, () => {
  console.log(`Reelfinder API listening on http://localhost:${port}/api`);
});
