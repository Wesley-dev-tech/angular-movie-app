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
writeFileSync(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        // The service worker and its manifest must never be cached, or updates stall.
        { src: '^/(ngsw-worker\\.js|ngsw\\.json|safety-worker\\.js)$', headers: { 'cache-control': 'no-cache' }, continue: true },
        { src: '^/api(?:/.*)?$', dest: '/api' },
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
