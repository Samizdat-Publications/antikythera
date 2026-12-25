// The exhibit's edge cache, for the main page's models (see ../exhibit/models/[[path]].js). Vite puts a hash in their
// names, so tools/build-pages.mjs reads those off the build and routes exactly these files here; the page's scripts
// and styles stay plain static files, which Cloudflare caches by itself.
export { onRequest } from '../exhibit/models/[[path]].js';
