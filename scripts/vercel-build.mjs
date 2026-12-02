// Builds Filmkompas for Vercel with the Build Output API (.vercel/output):
//   static/                the Angular app (production + "vercel": favorites in the browser)
//   functions/api.func/    the Express API, bundled into one file by esbuild
//   config.json            routes: /api/* -> the function, files as-is, the rest -> index.html
// Run by Vercel (vercel.json "buildCommand"); also works locally: node scripts/vercel-build.mjs
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const out = '.vercel/output';
const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

rmSync(out, { recursive: true, force: true });

// 1. The app.
run('npx ng build --configuration production,vercel');
cpSync('dist/movie-search/browser', `${out}/static`, { recursive: true });

// 2. The API as one Node function.
const fn = `${out}/functions/api.func`;
mkdirSync(fn, { recursive: true });
await build({
  entryPoints: ['server/src/vercel.ts'],
  outfile: `${fn}/index.mjs`,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Express is CommonJS: give the ESM bundle a require() for Node's built-in modules.
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  logLevel: 'info',
});
writeFileSync(
  `${fn}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false }, null, 2),
);
writeFileSync(`${fn}/package.json`, JSON.stringify({ type: 'module' }));

// 3. Routes.
/*
 * The API keys are set for the live site. A test branch (a Vercel "preview" deployment)
 * that has no OMDB_API_KEY of its own cannot start the function, so the app would load no
 * titles at all. Such a preview borrows the API of the live site instead: /api/* is passed
 * on to it. Give the Preview environment its own key in Vercel and it uses its own function
 * again (needed to try out changes to the server on a branch).
 */
const LIVE_SITE = 'https://filmkompas.vercel.app';
const borrowLiveApi = !process.env.OMDB_API_KEY && process.env.VERCEL_ENV !== 'production';
const apiRoute = borrowLiveApi
  ? { src: '^/api(/.*)?$', dest: `${LIVE_SITE}/api$1` }
  : { src: '^/api(?:/.*)?$', dest: '/api' };
console.log(borrowLiveApi ? `\nNo OMDB_API_KEY here: /api goes to ${LIVE_SITE}` : '\n/api: own function');

writeFileSync(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        // The service worker and its manifest must never be cached, or updates stall.
        { src: '^/(ngsw-worker\\.js|ngsw\\.json|safety-worker\\.js)$', headers: { 'cache-control': 'no-cache' }, continue: true },
        apiRoute,
        { handle: 'filesystem' },
        // Angular routes (/title/..., /favorieten, /scores): the app handles them.
        { src: '^/(.*)$', dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
);
console.log(`\nVercel output ready in ${out}`);
