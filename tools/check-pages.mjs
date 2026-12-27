#!/usr/bin/env node
/**
 * Checks a served copy of site-dist/: the three pages, every redirect, every file and every address the pages ask
 * for, addresses with nothing at them, byte ranges, cache headers, and what the two service workers do. Build first
 * (tools/build-pages.mjs), then:
 *
 *   npx wrangler@4 pages dev site-dist --port 8790
 *   node tools/check-pages.mjs                                    in a second terminal
 *   node tools/check-pages.mjs https://antikytheraexhibit.com     or a preview address, after a deployment
 *
 * What to expect of each file is read from site-dist/, so the deployment checked must be the one built there.
 * Without the 404.html Pages would answer an address it does not know with the main page and a 200, so a status alone
 * proves nothing: every file is also held to its type.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'site-dist');
const base = (process.argv[2] ?? 'http://localhost:8790').replace(/\/$/, '');
const HOME = 'https://antikytheraexhibit.com';

let passed = 0;
const failures = [];
function check(what, ok, got = '') {
  if (ok) passed++;
  else failures.push(got === '' ? what : `${what}  (got ${got})`);
}
function report() {
  console.log(`${base}: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures) console.log(`  FAILED  ${f}`);
  process.exitCode = failures.length ? 1 : 0;
}
// a server that is not there or a file that is missing stops the run, but not without saying what had failed by then
process.on('uncaughtException', (err) => {
  failures.push(`stopped early: ${err.message}${err.cause ? `, ${err.cause.code ?? err.cause.message}` : ''}`);
  report();
});

const ask = (address, init = {}) => fetch(new URL(address, `${base}/`), { redirect: 'manual', ...init });
const text = async (address) => (await ask(address)).text();
const local = (file) => fs.readFileSync(path.join(dist, file));
const listed = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => path.relative(dir, path.join(d.parentPath, d.name)).replaceAll('\\', '/'));
const all = async (items, fn) => {
  const queue = [...items];
  await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await fn(queue.shift()); }));
};

const TYPES = {
  html: 'text/html', css: 'text/css', js: 'application/javascript', json: 'application/json', txt: 'text/plain', xml: 'application/xml',
  webmanifest: 'application/manifest+json', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg',
  mp4: 'video/mp4', glb: 'model/gltf-binary', zip: 'application/zip',
};
/** The address answers with the file it names: a 200 of the right type, and not the main page standing in for it. */
async function isFile(address, why) {
  const res = await ask(address, { method: 'HEAD' });
  const type = (res.headers.get('Content-Type') ?? '').split(';')[0];
  const want = TYPES[/\.(\w+)(?:\?.*)?$/.exec(address)?.[1] ?? 'html'];
  check(`${address} is served${why ? ` (${why})` : ''}`, res.status === 200 && (want ? type === want || (want === TYPES.js && type === 'text/javascript') || (want === TYPES.xml && type === 'text/xml') : type !== 'text/html'), `${res.status} ${type}`);
}

// ---- after a deployment, wait until every server has it. A clip asked for by its new number while a server still has the
// old version is stored there under that number for a week, and visitors then get the old clip
if (!/localhost|127\.0\.0\.1/.test(base)) {
  const build = local('build.txt').toString().trim(), end = Date.now() + 90_000;
  for (let same = 0; same < 4;) {
    const said = await Promise.all(Array.from({ length: 8 }, () => text(`/build.txt?ask=${Math.random()}`).catch(() => '')));
    same = said.every((t) => t.trim() === build) ? same + 1 : 0;
    if (Date.now() > end) throw new Error('this build has not reached every server after 90 seconds: is it the one deployed?');
    if (same < 4) await new Promise((r) => setTimeout(r, 2000));
  }
}

// ---- the pages, their headers and what they say about their own address
const PAGES = [
  ['/', 'index.html', `${HOME}/`],
  ['/exhibit/', 'exhibit/index.html', `${HOME}/exhibit/`],
  ['/landing', 'landing.html', `${HOME}/landing`],
];
for (const [address, file, canonical] of PAGES) {
  const res = await ask(address);
  const html = await res.text();
  check(`${address} is a page`, res.status === 200 && res.headers.get('Content-Type')?.startsWith('text/html'), res.status);
  check(`${address} is ${file}`, html.includes(/<title>.*?<\/title>/s.exec(local(file).toString())[0]));
  check(`${address} is asked for again each time`, /max-age=0/.test(res.headers.get('Cache-Control')), res.headers.get('Cache-Control'));
  check(`${address} has nosniff`, res.headers.get('X-Content-Type-Options') === 'nosniff');
  check(`${address} has the referrer policy`, res.headers.get('Referrer-Policy') === 'strict-origin-when-cross-origin');
  const meta = (name) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1];
  check(`${address} canonical`, new RegExp(`<link rel="canonical" href="${canonical}"`).test(html));
  check(`${address} og:url`, meta('og:url') === canonical, meta('og:url'));
  check(`${address} has a title, a description and a colour`, meta('og:title') && meta('description') && meta('theme-color'));
  for (const name of ['og:image', 'twitter:image']) {
    const image = meta(name);
    if (!image && name === 'twitter:image' && address === '/landing') continue;             // it leaves this one to og:image
    check(`${address} ${name} is on the domain`, image?.startsWith(`${HOME}/`), image);
    if (image) await isFile(image.slice(HOME.length), `${name} of ${address}`);
  }
  const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (address !== '/landing') check(`${address} JSON-LD gives its address`, ld && JSON.parse(ld).url === canonical, ld ? JSON.parse(ld).url : 'none');

  // everything the page points at on its own site, and everything its stylesheets and scripts ask for after that
  const refs = new Set([...html.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)].map((m) => m[1].replaceAll('&amp;', '&')).filter((r) => !/^(#|data:|https?:|mailto:)/.test(r)));
  check(`${address} points at files`, refs.size > 3, refs.size);
  for (const ref of refs) {
    const at = new URL(ref, base + address);
    at.hash = '';
    await isFile(at.href.slice(base.length), `asked for by ${address}`);
    if (!/\.(js|css)$/.test(at.pathname)) continue;
    const code = (await text(at.pathname)).replace(/url\("data:[^"]*"\)/g, '');              // a picture written into a stylesheet has url()s of its own
    const inner = new Set([
      ...[...code.matchAll(/url\(["']?([^"')]+)["']?\)/g)].filter((m) => !m[1].includes('${')).map((m) => new URL(m[1], at).href),                                                 // stylesheets
      ...[...code.matchAll(/["'`](?:\.\/|assets\/)?([\w.-]+-[\w-]{8}\.(?:js|css|glb|json|jpg|png|hdr|woff2))["'`]/g)].map((m) => new URL(m[1], at).href), // hashed files beside it
      ...[...code.matchAll(/["'`](\.\/(?:models|hdri|data|textures|still|icons|audio)\/[\w./-]+(?:\?v=\w+)?)["'`]/g)].map((m) => new URL(m[1], base + address).href), // public files
    ].filter((u) => u.startsWith(`${base}/`)));
    for (const u of inner) await isFile(u.slice(base.length), `asked for by ${at.pathname}`);
    if (at.pathname.startsWith('/assets/') && at.pathname.endsWith('.js')) check('the main page asks for its models', [...inner].filter((u) => u.endsWith('.glb')).length > 0);
    if (at.pathname.startsWith('/exhibit/assets/index') && at.pathname.endsWith('.js')) check('the exhibit asks for its model by its fingerprint', [...inner].some((u) => /\/exhibit\/models\/antikythera\.glb\?v=[0-9a-f]{8}$/.test(u)));
  }
}

// ---- every file of the build, at its own address
const files = listed(dist).filter((f) => !/^_(headers|redirects|routes\.json)$/.test(f) && !f.endsWith('.html'));
await all(files, (f) => isFile(`/${f}`));
for (const f of files.filter((f) => /^(exhibit\/)?assets\//.test(f))) {
  const cc = (await ask(`/${f}`, { method: 'HEAD' })).headers.get('Cache-Control');
  check(`/${f} is kept a year`, cc === 'public, max-age=31536000, immutable', cc);
}

// ---- redirects
async function redirects(from, to, status) {
  const res = await ask(from);
  const where = res.headers.get('Location');
  const got = where && new URL(where, base + from).href.slice(base.length);
  check(`${from} goes to ${to} with a ${status}`, res.status === status && got === to, `${res.status} ${got}`);
}
await redirects('/exhibit', '/exhibit/', 308);
await redirects('/exhibit?view=back&years=3', '/exhibit/?view=back&years=3', 308);
await redirects('/about', '/landing', 301);
await redirects('/landing/', '/landing', 301);
await redirects('/?landing', '/landing', 301);
await redirects('/?epoch=205bc&years=-12.5000&view=back&inside=1', '/exhibit/?epoch=205bc&years=-12.5000&view=back&inside=1', 302);
check('/ with a query that is not the exhibit\'s stays', (await ask('/?utm_source=x&fbclid=y')).status === 200);
check('/exhibit/ keeps its own query', (await ask('/exhibit/?view=back&theme=manuscript')).status === 200);

// every name the exhibit reads from its address, found in its source, so that a new one cannot be forgotten
const source = [...listed(path.join(root, 'web/src')).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => path.join(root, 'web/src', f)), path.join(root, 'web/index.html')].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const names = new Set([...source.matchAll(/(?:\bq|URLSearchParams\(location\.search\))\.get\("(\w+)"\)/g), ...source.matchAll(/^\s*set\("(\w+)", /gm)].map((m) => m[1]));
check('the exhibit\'s address names are found in its source', names.size >= 15, [...names].join(' '));
for (const name of names) await redirects(`/?${name}=1`, `/exhibit/?${name}=1`, 302);

// every file the exhibit ships, at the address it had when it stood at the root
await all(files.filter((f) => f.startsWith('exhibit/') && !/^exhibit\/(assets\/|sw\.js)/.test(f)), async (f) => {
  await redirects(`/${f.slice('exhibit/'.length)}`, `/${f}`, 302);
});
await redirects('/og.jpg?v=3', '/exhibit/og.jpg?v=3', 302);

// the other names for the site, followed through the code itself, since a local server only has one name
const { onRequest } = await import(pathToFileURL(path.join(root, 'functions/_middleware.js')).href);
const { default: worker } = await import(pathToFileURL(path.join(root, 'worker/redirect.js')).href);
async function arrives(from, to, first) {
  let at = from;
  const hops = [];
  for (let i = 0; i < 5; i++) {
    const request = new Request(at);
    const res = new URL(at).hostname.endsWith('.workers.dev') ? worker.fetch(request) : await onRequest({ request, next: () => null });
    if (!res) break;
    hops.push(res.status);
    at = res.headers.get('Location');
  }
  check(`${from} arrives at ${to}`, at === to && hops[0] === first, `${at} by ${hops.join(', ')}`);
}
await arrives('https://antikythera.stewartgregerson.workers.dev/', `${HOME}/`, 301);
await arrives('https://antikythera.stewartgregerson.workers.dev/?view=back&years=3', `${HOME}/exhibit/?view=back&years=3`, 301);
await arrives('https://www.antikytheraexhibit.com/', `${HOME}/`, 301);
await arrives('https://www.antikytheraexhibit.com/exhibit/?sky=1', `${HOME}/exhibit/?sky=1`, 301);
await arrives('http://antikytherexhibit.com/?theme=manuscript', `${HOME}/exhibit/?theme=manuscript`, 301);
await arrives('https://www.antikytherexhibit.com/about', `${HOME}/landing`, 301);
await arrives('https://antikythera-5fq.pages.dev/?inside=1', `${HOME}/exhibit/?inside=1`, 302);
await arrives('https://0a1b2c3d.antikythera-5fq.pages.dev/', 'https://0a1b2c3d.antikythera-5fq.pages.dev/', undefined);

// ---- addresses with nothing at them, at the root, under the exhibit, in the folders functions answer for and beside
// a page's own address: a real 404 each time, and the same page
const missing = local('404.html').toString();
const ours = (html) => html.replace(/<script>window\.__CF\$cv\$params.*?<\/script>/s, '');      // Cloudflare adds its bot check to pages on the domain
const alike = (a, b) => a.replace(/\s+/g, ' ') === b.replace(/\s+/g, ' ');
for (const address of ['/nothing-here', '/nothing/here/at-all', '/exhibit/nothing-here', '/exhibit/nothing/here?view=back', '/landing/nothing', '/landings',
  '/assets/nothing.js', '/assets/nothing.glb', '/exhibit/assets/nothing.js', '/exhibit/models/nothing.glb', '/exhibit/data/nothing.json', '/exhibit/audio/nothing.mp3', '/media/nothing.mp4']) {
  const res = await ask(address);
  check(`${address} is a 404 with the page for it`, res.status === 404 && res.headers.get('Content-Type')?.startsWith('text/html') && alike(ours(await res.text()), missing), `${res.status} ${res.headers.get('Location') ?? ''}`);
}
const lost = await ask('/models/nothing.glb', { redirect: 'follow' });
check('an old address with nothing behind it ends in a 404', lost.status === 404, lost.status);
const ways = [...missing.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((r) => !r.startsWith('https:'));
check('the 404 page only has absolute addresses, since it is served at any depth', ways.every((r) => r.startsWith('/')), ways.join(' '));
check('the 404 page links to the main page and the exhibit', ways.includes('/') && ways.includes('/exhibit/'), ways.join(' '));
check('the 404 page needs no script', !/<script/i.test(missing));
for (const way of ways) await isFile(way, 'asked for by the 404 page');

// ---- byte ranges, for the narration, the videos and the models
// a clip is asked for with the number the landing page puts after it: Cloudflare keeps the bare address a week, old clip and all
const clipNumber = local('landing.html').toString().match(/\.mp4(\?v=\d+)/)?.[1];
check('the landing page numbers its clips', Boolean(clipNumber));
await all(files.filter((f) => /^(exhibit\/audio\/.*\.mp3|media\/.*\.mp4|(exhibit\/models|assets)\/.*\.glb)$/.test(f)), async (f) => {
  const whole = local(f), address = f.endsWith('.mp4') ? `/${f}${clipNumber}` : `/${f}`;
  for (const [range, from, to] of [['0-1', 0, 2], ['1000-1999', 1000, 2000], [`${whole.length - 5}-`, whole.length - 5, whole.length], ['-100', whole.length - 100, whole.length]]) {
    const res = await ask(address, { headers: { Range: `bytes=${range}` } });
    const body = Buffer.from(await res.arrayBuffer());
    check(`/${f} bytes=${range}`, res.status === 206 && res.headers.get('Content-Range') === `bytes ${from}-${to - 1}/${whole.length}` && body.equals(whole.subarray(from, to)), `${res.status} ${res.headers.get('Content-Range')} ${body.length} bytes`);
  }
  const past = await ask(address, { headers: { Range: `bytes=${whole.length}-` } });
  check(`/${f} refuses a range past its end`, past.status === 416, past.status);
});
const old = await ask('/audio/tour_welcome.mp3', { redirect: 'follow', headers: { Range: 'bytes=0-1' } });
check('a range asked for at an old address is answered', old.status === 206 && (await old.arrayBuffer()).byteLength === 2, old.status);

// ---- the edge cache for the heavy files of the exhibit and of the main page
const models = files.filter((f) => /^assets\/.*\.glb$/.test(f));
check('the main page ships models', models.length > 0);
for (const f of ['exhibit/models/antikythera.glb', 'exhibit/models/fragment_a.glb', 'exhibit/hdri/studio_small_09_1k.hdr', 'exhibit/data/gears.json', ...models]) {
  const keep = f.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate';
  const res = await ask(`/${f}`);
  const body = Buffer.from(await res.arrayBuffer());
  check(`/${f} comes through the edge cache, whole`, res.status === 200 && res.headers.has('X-Edge-Cache') && body.equals(local(f)), `${res.status} ${res.headers.get('X-Edge-Cache')} ${body.length} bytes`);
  check(`/${f} tells the browser how long to keep it`, res.headers.get('Cache-Control') === keep, res.headers.get('Cache-Control'));
  // the copy is put in the cache behind the first answer, so it may take a moment to be there
  let hit;
  for (let i = 0; i < 5 && !hit; i++) {
    if (i) await new Promise((done) => setTimeout(done, 500));
    const next = await ask(`/${f}`);
    if (Buffer.from(await next.arrayBuffer()).equals(body) && next.headers.get('X-Edge-Cache') === 'hit') hit = next;
  }
  check(`/${f} is answered from the edge cache the next time, whole and alike`, hit && ['Content-Type', 'Cache-Control', 'ETag'].every((h) => hit.headers.get(h) === res.headers.get(h)));
  const again = await ask(`/${f}`, { headers: { 'If-None-Match': res.headers.get('ETag') } });
  // Cloudflare drops the header from some of its 304s; the browser then goes by the one it already has
  check(`/${f} answers 304 to a browser that has it`, again.status === 304 && [keep, null].includes(again.headers.get('Cache-Control')), `${again.status} ${again.headers.get('Cache-Control')}`);
  const weak = await ask(`/${f}`, { headers: { 'If-None-Match': `W/${res.headers.get('ETag').replace(/^W\//, '')}` } });
  check(`/${f} answers 304 to a browser that has a compressed copy`, weak.status === 304, weak.status);
}
const routed = JSON.parse(local('_routes.json')).include.filter((r) => r.startsWith('/assets')).sort();
check('of /assets/ only the models are routed through a function', routed.join() === models.map((f) => `/${f}`).sort().join(), routed.join());
for (const f of files.filter((f) => f.startsWith('assets/') && !f.endsWith('.glb'))) {
  check(`/${f} is served without a function`, !(await ask(`/${f}`, { method: 'GET' })).headers.has('X-Edge-Cache'));
}

// ---- the manifest, the map and the robots file
const manifestAt = `${HOME}/exhibit/manifest.webmanifest`;
const manifest = JSON.parse(await text('/exhibit/manifest.webmanifest'));
for (const key of ['start_url', 'scope']) check(`the manifest's ${key} is /exhibit/`, new URL(manifest[key], manifestAt).pathname === '/exhibit/', manifest[key]);
// the exhibit was installed from / before it moved, and an app is known by its id: keeping the old one lets the
// browser move an installed exhibit to /exhibit/ instead of taking this for a second app
check('the manifest keeps the id the exhibit was installed under', new URL(manifest.id, HOME).href === `${HOME}/`, manifest.id);
for (const icon of manifest.icons) await isFile(new URL(icon.src, manifestAt).pathname, 'an icon of the manifest');
const map = [...(await text('/sitemap.xml')).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
check('the sitemap lists the three pages', map.join() === PAGES.map((p) => p[2]).join(), map.join());
check('robots.txt points at the sitemap', (await text('/robots.txt')).includes(`Sitemap: ${HOME}/sitemap.xml`));

// ---- the service workers, run here against a pretend browser that has met both sites before
async function run(address, { online = true } = {}) {
  const shelves = new Map(['antikythera-v8', 'antikythera-v9', 'antikythera-exhibit-v1', 'somebody-elses'].map((n) => [n, new Map()]));
  const on = {};
  const did = [];
  const at = (req) => new URL(typeof req === 'string' ? req : req.url, base + address).href;
  const open = async (name) => {
    if (!shelves.has(name)) shelves.set(name, new Map());
    const shelf = shelves.get(name);
    return {
      add: async (req) => { shelf.set(at(req), `shelved ${at(req)}`); },
      put: async (req, res) => { shelf.set(at(req), res); },
      match: async (req) => shelf.get(at(req)),
    };
  };
  const self = {
    addEventListener: (type, fn) => { on[type] = fn; },
    skipWaiting: () => did.push('skipWaiting'),
    clients: { claim: async () => did.push('claim') },
    registration: { unregister: async () => did.push('unregister') },
  };
  vm.runInNewContext(await text(address), {
    self, URL, Request, Promise, location: new URL(base + address),
    caches: { open, keys: async () => [...shelves.keys()], delete: async (n) => shelves.delete(n) },
    fetch: async (req) => { if (!online) throw new TypeError('offline'); return new Response(`network ${at(req)}`); },
  });
  const fire = async (type, extra = {}) => {
    const waits = [];
    let answer;
    on[type]?.({ waitUntil: (p) => waits.push(p), respondWith: (p) => { answer = p; }, ...extra });
    const res = await answer;
    await Promise.all(waits);
    return res;
  };
  await fire('install');
  await fire('activate');
  const asked = (address2, mode = 'no-cors') => fire('fetch', { request: { method: 'GET', mode, url: base + address2 } });
  return { on, did, shelves, asked };
}

const retired = await run('/sw.js');
check('/sw.js clears the old shelves and no others', [...retired.shelves.keys()].join() === 'antikythera-exhibit-v1,somebody-elses', [...retired.shelves.keys()].join());
check('/sw.js takes over at once, unregisters and does nothing more', retired.did.join() === 'skipWaiting,unregister', retired.did.join());
check('/sw.js answers no requests', !retired.on.fetch);

const exhibit = await run('/exhibit/sw.js', { online: false });
const shelfName = [...exhibit.shelves.keys()].find((n) => /^antikythera-exhibit-v\d+$/.test(n));
check('/exhibit/sw.js keeps its own shelf and clears its older ones and no others', [...exhibit.shelves.keys()].sort().join() === [shelfName, 'somebody-elses'].sort().join() && shelfName !== 'antikythera-exhibit-v1', [...exhibit.shelves.keys()].join());
check('/exhibit/sw.js takes over at once', exhibit.did.join() === 'skipWaiting,claim', exhibit.did.join());
const shelf = [...exhibit.shelves.get(shelfName).keys()].map((u) => u.slice(base.length));
check('/exhibit/sw.js shelves only what is under /exhibit/', shelf.length > 10 && shelf.every((u) => u.startsWith('/exhibit/')), shelf.join(' '));
for (const u of shelf) await isFile(u, 'on the exhibit\'s shelf');
const model = shelf.find((u) => u.includes('/models/antikythera.glb'));
check('the exhibit opens off the network, whatever view was asked for', await exhibit.asked('/exhibit/?view=back&years=3', 'navigate') === `shelved ${base}/exhibit/`);
check('its model comes off the shelf', await exhibit.asked(model) === `shelved ${base}${model}`);
check('its narration is left to the browser', await exhibit.asked('/exhibit/audio/tour_welcome.mp3') === undefined);
check('the main page\'s files are left alone', await exhibit.asked('/assets/index.js') === undefined && await exhibit.asked('/models/fragment_a.glb') === undefined);

report();
