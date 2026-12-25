// Keeps the heavy files, the exhibit's and the main page's, in Cloudflare's edge cache.
//
// Cloudflare caches by file extension, and .glb, .json and .hdr are not on its list, so the model,
// the eclipse canons and the skies came from the Pages asset store on every request. Read cold, after
// a few quiet minutes, the store gave the 13 MB model at a few hundred KB/s: half a minute or more
// before the machine appeared, on a line that fetches the same file warm in a second and a half.
// This function answers from the data centre's cache instead and fills it on a miss.
//
// The cache key carries the build id (functions/build.json, written by tools/build-pages.mjs on every
// build), so a new deployment never gets the old model; the visitor's own copy is still revalidated
// against its ETag as before, and the service worker's shelf works as it did. Routed here for
// /exhibit/models/*, /exhibit/hdri/* and /exhibit/data/* (see _routes.json); the other two folders
// re-export this. The same files' old addresses at the root are redirected here by _redirects.
//
// ../../assets/ re-exports it too, for the main page's own models, each routed by name. Vite puts a hash
// in those names, so a browser keeps them a year without asking, as _headers says of all of /assets/.
//
// A range is cut by the function that cuts the videos; the asset store by itself ignores one.

import build from '../../build.json';
import { onRequest as ranged } from '../../media/[[path]].js';

const KEEP = 'public, max-age=31536000';

export async function onRequest(context) {
  const { request, next, waitUntil } = context;
  if (request.method !== 'GET' || request.headers.has('Range')) return ranged(context);
  const url = new URL(request.url);
  const forBrowser = url.pathname.startsWith('/assets/') ? `${KEEP}, immutable` : 'public, max-age=0, must-revalidate';
  const key = new Request(`${url.origin}${url.pathname}?build=${build.id}`);
  const cache = caches.default;
  let res = await cache.match(key);
  const hit = Boolean(res);
  if (!res) {
    const fresh = await next();
    if (fresh.status !== 200) return fresh;
    const stored = new Response(fresh.body, fresh);
    stored.headers.set('Cache-Control', KEEP);
    res = stored.clone();
    waitUntil(cache.put(key, stored));
  }
  const etag = res.headers.get('ETag');
  const bare = (tag) => tag?.replace(/^W\//, '');            // Cloudflare marks the tag of a file it compressed on the way with W/
  if (etag && bare(request.headers.get('If-None-Match')) === bare(etag)) {
    return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': forBrowser } });
  }
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', forBrowser);
  out.headers.set('X-Edge-Cache', hit ? 'hit' : 'miss');
  return out;
}
