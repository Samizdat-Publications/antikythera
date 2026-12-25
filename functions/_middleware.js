// One public address: antikytheraexhibit.com, which serves the main page at /, the exhibit at /exhibit/
// and the landing page at /landing (the Pages build puts web/apart/dist at the root, web/dist in
// exhibit/ and site/index.html at landing.html, see tools/build-pages.mjs). www, the misspelled
// antikytherexhibit.com and the old pages.dev address forward there. Only the routes listed in
// _routes.json reach this function: the page entries plus the videos, the narration and the exhibit's
// heavy files. Preview deployments (<hash>.antikythera-5fq.pages.dev) are left alone.
const HOME = 'antikytheraexhibit.com';
const PERMANENT = new Set([`www.${HOME}`, 'antikytherexhibit.com', 'www.antikytherexhibit.com']);

// The exhibit was the page at / until it moved to /exhibit/, and it keeps its whole state in its query, so
// every view anybody has shared is an address like /?view=back&years=12. These are the names it reads
// (readUrl and stateUrl in web/src/main.ts, the rest in web/src/scene/viewer.ts and web/index.html); a
// request to / with any of them goes on to the exhibit, query and all. The main page must therefore
// not use one of these names in an address of its own.
const STATE = ['epoch', 'years', 'view', 'inside', 'apart', 'sky', 'expose', 'lib', 'survives', 'theme', 'webgl', 'quality', 'fps', 'trails', 'hdri'];

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  const fromPagesDev = url.hostname === 'antikythera-5fq.pages.dev';
  if (fromPagesDev || PERMANENT.has(url.hostname)) {
    url.hostname = HOME;
    url.protocol = 'https:';
    url.port = '';
    // 302 from pages.dev (easy to undo), 301 for the other names (permanent).
    return Response.redirect(url.toString(), fromPagesDev ? 302 : 301);
  }
  // the landing page's older addresses: /about, /landing/ and ?landing on the root
  if (url.pathname === '/about' || url.pathname === '/landing/' || (url.pathname === '/' && url.searchParams.has('landing'))) {
    return Response.redirect(`${url.origin}/landing`, 301);
  }
  // 302, because a browser keeps a 301 for good and this one may have to be undone
  if (url.pathname === '/' && STATE.some((name) => url.searchParams.has(name))) {
    return Response.redirect(`${url.origin}/exhibit/${url.search}`, 302);
  }
  return next();
}
