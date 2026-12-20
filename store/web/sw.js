/* Accounting Software, web version: service worker. It makes the app installable and quick to open.
 *  1. Company data is never kept here: everything under api/ and anything that is not a GET goes straight to the server.
 *  2. The pages and the accounting program files are fetched fresh when there is a connection, so an update reaches
 *     everyone at once. A copy is kept only so the app can still open its sign-in page, and say so, with no connection.
 *  3. The big program files carry a version in their address (?v=), so each version is kept and not downloaded twice. */
const VERSION = '__V__';
const CACHE = 'afs-web-' + VERSION;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(['./', 'logo.png', 'icons/icon-192.png', 'manifest.webmanifest'].map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('afs-web-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== self.location.origin) return;
  if (/\/api\//.test(url.pathname) || url.pathname.endsWith('/sw.js')) return;
  const versioned = url.search.indexOf('v=') > -1 && /\.js$/.test(url.pathname);
  if (versioned) {   // cache first: this exact version never changes
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  e.respondWith(fetch(req).then(res => { if (res.ok && (req.mode === 'navigate' || /\.(css|png|woff2|webmanifest)$/.test(url.pathname))) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
    .catch(() => caches.open(CACHE).then(c => c.match(req).then(hit => hit || (req.mode === 'navigate' ? c.match('./') : undefined) || Response.error()))));
});
