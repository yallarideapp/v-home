// The helper behind the shop when it is an app on a phone. Everything is asked from the network
// first, so a new price or a new version is seen at once; what was kept answers only when there is no
// connection. It never touches /api/ (prices, orders, accounts) or the admin panel, which has its own.
const FILES = 'vhome-shop-8534fbce82';
const PHOTOS = 'vhome-photos';
const MOST_PHOTOS = 160;
const HOME = new URL('./', self.location).href;
const PAGE = ['app.js?v=8534fbce82', 'styles.css?v=8534fbce82', 'boot.js?v=8534fbce82', 'assets/brand/logo.svg', 'assets/brand/name.svg', 'assets/brand/name-light.svg', 'assets/brand/logo-light.svg', 'assets/brand/favicon.svg'];

self.addEventListener('install', (event) => event.waitUntil((async () => {
  await (await caches.open(FILES)).addAll([new Request(HOME, { cache: 'reload' }), ...PAGE]);
  await self.skipWaiting();
})()));
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  // Other sites may live on the same address (the public preview does), so only its own are removed.
  for (const name of await caches.keys()) if (name.startsWith('vhome-shop-') && name !== FILES) await caches.delete(name);
  await self.clients.claim();
})()));

async function keep(box, key, answer) {
  const kept = await caches.open(box);
  await kept.put(key, answer);
  if (box !== PHOTOS) return;
  const all = await kept.keys();
  for (const old of all.slice(0, Math.max(0, all.length - MOST_PHOTOS))) await kept.delete(old);
}
async function answer(event, key, box) {
  try {
    const fresh = await fetch(event.request);
    if (box && fresh.status === 200 && !fresh.redirected) event.waitUntil(keep(box, key, fresh.clone()).catch(() => {}));
    return fresh;
  } catch { return (await caches.match(key)) || Response.error(); }
}
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !(url.origin + url.pathname).startsWith(HOME)) return;
  const at = (url.origin + url.pathname).slice(HOME.length);
  if (/^(api|admin)(\/|$)/.test(at)) return;
  if (request.mode === 'navigate') {
    // Any page of the shop opens from the kept home page, and only the home page is kept: an address
    // may carry a password link, and a product page carries its price.
    const home = at === '' || at === 'index.html';
    if (home || !/\.[a-z0-9]+$/i.test(at)) event.respondWith(answer(event, HOME, home && FILES));
  } else if (/^assets\/(products|full|cut|frame|store)\//.test(at)) event.respondWith(answer(event, request, PHOTOS));
  else if (/^(assets\/|(app|boot)\.js$|styles\.css$)/.test(at)) event.respondWith(answer(event, request, FILES));
});
