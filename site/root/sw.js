// The last word of the exhibit's first service worker.
//
// Until the exhibit moved to /exhibit/ it lived at the root of this domain, and its worker (this very
// address, /sw.js, answering for the whole domain) kept some twenty megabytes of it in a cache named
// antikythera-v9 or an earlier number. The root now belongs to another page, which has no worker. The
// exhibit has its own at /exhibit/sw.js, answering for /exhibit/ and keeping antikythera-exhibit-v*.
//
// A browser that still has the old worker asks for this file again whenever its owner opens a page here.
// It finds this in the old one's place: it empties the old shelves, takes itself off the list, and is
// gone. It answers no requests, claims no page and reloads nobody. New visitors never meet it, because
// no page registers it. Leave it in place for good: a browser may come back after a year.
//
// What a returning visitor meets, case by case:
//
// 1. Opens / online. The old worker answers, but it asks the network first for any page, so the new main
//    page appears at once. Its scripts have new names under /assets/, which the old worker does not have,
//    so they come from the network too. Behind the page the browser fetches this file, and the old
//    worker and its shelves are gone before the next visit.
// 2. Opens / offline. If they have not been back online since the change, nothing here has run: the old
//    worker opens the old exhibit from its shelf, whole, as it always did. If they have, the old copy is
//    gone and / needs a network; the exhibit opens offline from /exhibit/ once it has been visited there.
// 3. Opens an old shared link, such as /?view=back. Online, the old worker passes the server's redirect
//    through as it stands (it keeps only plain 200s), so the visitor lands on /exhibit/?view=back with
//    the view intact. Offline, it is case 2: the old worker drops the query to find the page, and the old
//    page reads the query itself.
// 4. Opens /exhibit/ first. The old worker answers for that address too, since its reach is the whole
//    domain: the page network first, everything under it straight from the network, because its shelves
//    are all named from the root (/models/ is not /exhibit/models/). The visit also brings this file in.
//    A few seconds after the machine has assembled the page registers /exhibit/sw.js, whose narrower
//    reach wins for /exhibit/ from then on. Either worker may finish first: this one only ever deletes
//    antikythera-v<number>, never the exhibit's new shelf, and taking itself off the list does not
//    touch the other's registration.
// 5. Has the old exhibit open in a tab at the time. The page keeps running. What it had yet to fetch
//    (the narration, the fragment) it asks for at the old addresses, which the server forwards.

const OLD = /^antikythera-v\d+$/;

self.addEventListener("install", () => { self.skipWaiting(); });

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (OLD.test(name)) await caches.delete(name);
    await self.registration.unregister();
  })());
});
