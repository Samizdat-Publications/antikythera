#!/usr/bin/env node
/**
 * Builds site-dist/ for the Cloudflare Pages project `antikythera` (antikytheraexhibit.com) out of three sites:
 *
 *   /           the main page       web/apart/dist   (`npm run apart:build` in web/)
 *   /exhibit/   the exhibit         web/dist         (`npm run build` in web/)
 *   /landing    the landing page    site/            (index.html goes in as landing.html, which Pages serves at /landing)
 *
 * and site/root/, the files that only work at the top of a domain: robots.txt, sitemap.xml, the _headers rules, the
 * 404.html that answers any address with nothing at it (without one Pages answers those with the main page and a 200)
 * and the sw.js that retires the worker the exhibit had here before it moved. No two sources may write the same file.
 *
 *   node tools/build-pages.mjs
 *   npx wrangler@4 pages dev site-dist --port 8790        then, beside it: node tools/check-pages.mjs
 *   npx wrangler@4 pages deploy site-dist --project-name antikythera --branch main
 *
 * The showcase kit's finish-site.mjs writes the landing videos' routes and sizes; this script then adds the _headers
 * rules, the redirects from the exhibit's old addresses at the root, and the routes that go through functions/: the
 * page entries (functions/_middleware.js), the narration, for byte ranges (functions/exhibit/audio/), and the model,
 * skies and data and the main page's own models, which functions/exhibit/models/ and its re-exports keep in the edge
 * cache.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'site-dist');
const main = path.join(root, 'web/apart/dist');
const web = path.join(root, 'web/dist');
const site = path.join(root, 'site');
const top = path.join(site, 'root');
const kit = path.resolve(root, '../../Github Hub/kit/tools/finish-site.mjs');

if (!fs.existsSync(path.join(main, 'index.html'))) throw new Error('web/apart/dist is empty: run `npm run apart:build` in web/ first');
if (!fs.existsSync(path.join(web, 'index.html'))) throw new Error('web/dist is empty: run `npm run build` in web/ first');

// A returning visitor's first visit after a deployment is answered by the previous service worker, from its own shelf.
// Only a new address gets them the new machine, so the page and the worker ask for it by the start of its SHA-1.
const bundles = fs.readdirSync(path.join(web, 'assets')).filter((n) => n.endsWith('.js')).map((n) => fs.readFileSync(path.join(web, 'assets', n), 'utf8')).join('');
for (const [where, text] of [['web/src/main.ts', bundles], ['web/public/sw.js', fs.readFileSync(path.join(web, 'sw.js'), 'utf8')]]) {
  for (const glb of ['antikythera.glb', 'fragment_a.glb']) {
    const print = createHash('sha1').update(fs.readFileSync(path.join(web, 'models', glb))).digest('hex').slice(0, 8);
    if (!text.includes(`models/${glb}?v=${print}`)) throw new Error(`${where} must ask for models/${glb}?v=${print}: the model has changed`);
  }
}

/** Every file under a folder, as forward-slash paths from it. */
const filesIn = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => path.relative(dir, path.join(d.parentPath, d.name)).replaceAll('\\', '/'));

// the whole plan first, so a clash stops the build before anything is written; compared without case, as Windows would
const plan = new Map();
function place(from, to = '', { skip = () => false, rename = (f) => f } = {}) {
  for (const f of filesIn(from)) {
    if (skip(f)) continue;
    const dest = to + rename(f);
    const src = path.join(from, f);
    const taken = plan.get(dest.toLowerCase());
    if (taken) throw new Error(`${path.relative(root, src)} and ${path.relative(root, taken.src)} would both be ${dest} in site-dist`);
    plan.set(dest.toLowerCase(), { src, dest });
  }
}
place(main);
place(web, 'exhibit/');
place(site, '', { skip: (f) => f.startsWith('root/'), rename: (f) => (f === 'index.html' ? 'landing.html' : f) });
place(top, '', { skip: (f) => f === '_headers' });
// Pages reads these at the top of the deployment and nowhere else; this script writes them
for (const { src, dest } of plan.values()) {
  if (/(^|\/)_(headers|redirects|routes\.json)$/.test(dest)) throw new Error(`${path.relative(root, src)} would have no effect: header rules go in site/root/_headers, redirects and routes in this script`);
}

// The exhibit's files used to stand at the root, and shared links, link previews and the pages and workers of earlier
// visits still ask for them there. Everything it ships goes on being answered at its old address by a redirect, but
// for the page itself (functions/_middleware.js), its worker (site/root/sw.js) and its hashed bundles.
const moved = fs.readdirSync(web, { withFileTypes: true }).filter((d) => !['index.html', 'sw.js', 'assets'].includes(d.name));
for (const d of moved) {
  const name = d.name.toLowerCase();
  const clash = [...plan.entries()].find(([dest]) => dest === name || dest.startsWith(`${name}/`));
  if (clash) throw new Error(`${path.relative(root, clash[1].src)} stands at /${clash[1].dest}, an old address of the exhibit's that must redirect to /exhibit/${d.name}`);
}

fs.rmSync(out, { recursive: true, force: true });
for (const { src, dest } of plan.values()) {
  fs.mkdirSync(path.dirname(path.join(out, dest)), { recursive: true });
  fs.copyFileSync(src, path.join(out, dest));
}

execFileSync(process.execPath, [kit, out, '--root', root], { stdio: 'inherit' });

// a fresh id per build, so functions/exhibit/models/ never answers a new deployment from the old one's edge cache
const build = Date.now().toString(36);
fs.writeFileSync(path.join(root, 'functions/build.json'), `${JSON.stringify({ id: build })}\n`);
fs.writeFileSync(path.join(out, 'build.txt'), `${build}\n`);          // tools/check-pages.mjs waits for this one before it asks for anything else

const headers = path.join(out, '_headers');
fs.writeFileSync(headers, `${fs.readFileSync(path.join(top, '_headers'), 'utf8').replaceAll('\r\n', '\n').trimEnd()}\n${fs.readFileSync(headers, 'utf8')}`);

// 302 and not 301: a browser keeps a 301 for good, and if the exhibit ever went back to the root that would send
// returning visitors to an address with nothing at it
fs.writeFileSync(path.join(out, '_redirects'), `${moved.map((d) => (d.isDirectory() ? `/${d.name}/* /exhibit/${d.name}/:splat 302` : `/${d.name} /exhibit/${d.name} 302`)).join('\n')}\n`);

// the main page's models by the names Vite gave them this time, and nothing else in /assets/: a function call is only
// worth paying for on the files Cloudflare does not cache by itself
const models = [...plan.values()].map(({ dest }) => dest).filter((f) => /^assets\/.*\.glb$/.test(f)).map((f) => `/${f}`);

const routesFile = path.join(out, '_routes.json');
const routes = JSON.parse(fs.readFileSync(routesFile, 'utf8'));
routes.include = [
  '/', '/about', '/landing', '/landing/', '/exhibit', '/exhibit/',
  '/exhibit/audio/*', '/exhibit/models/*', '/exhibit/hdri/*', '/exhibit/data/*', ...models,
  ...routes.include,
];
fs.writeFileSync(routesFile, JSON.stringify(routes, null, 1));

const sizesFile = path.join(root, 'functions/media/sizes.json');
const sizes = JSON.parse(fs.readFileSync(sizesFile, 'utf8'));
for (const f of fs.readdirSync(path.join(out, 'exhibit/audio')).filter((f) => f.endsWith('.mp3'))) {
  sizes[`/exhibit/audio/${f}`] = fs.statSync(path.join(out, 'exhibit/audio', f)).size;
}
fs.writeFileSync(sizesFile, `${JSON.stringify(sizes, null, 1)}\n`);
console.log(`site-dist: main page at /, exhibit at /exhibit/, landing at /landing, ${moved.length} old addresses redirected, ${routes.include.length} routes through functions`);
