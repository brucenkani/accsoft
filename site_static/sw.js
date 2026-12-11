/* BizManager service worker (bizmanager.co.za only).
 * Rules, in order of importance:
 *  1. Company data is never kept here: /api/ requests (saves, sign-in, payments) and anything that is not a GET go
 *     straight to the server, untouched.
 *  2. The app page is always fetched fresh from the server, so an update on the server reaches everyone at once.
 *     A copy of the app page itself (the program, never any company data) is kept so that a till can keep selling
 *     when the connection drops; without a till on the device, the app shows a small "you are offline" page.
 *  3. Only fixed files (fonts, chart and PDF libraries, icons) are kept, in a cache named after the version;
 *     each release replaces them.
 * Emergency: replace this file on the server with pwa-off/sw.js and every browser removes it on its next visit. */
const VERSION = '1.29.1';
const CACHE = 'afs-static-' + VERSION;
const PRECACHE = ["/offline.html", "/favicon.svg", "/manifest.webmanifest", "/assets/app-bad09aa2af08.js", "/assets/xlsx.full.min.js", "/assets/chart.umd.js", "/assets/icon-192.png", "/assets/icon-512.png", "/assets/fonts/IBMPlexMono-Medium.woff2", "/assets/fonts/IBMPlexMono-Regular.woff2", "/assets/fonts/PublicSans-Bold.woff2", "/assets/fonts/PublicSans-Medium.woff2", "/assets/fonts/PublicSans-Regular.woff2", "/assets/fonts/PublicSans-SemiBold.woff2", "/assets/fonts/SourceSerif4-Bold.woff2", "/assets/fonts/SourceSerif4-It.woff2", "/assets/fonts/SourceSerif4-Regular.woff2", "/assets/fonts/SourceSerif4-Semibold.woff2"];
const PAGE = 'afs-page';   // the last app page served, for a till without a connection
self.addEventListener('install', e => {
  e.waitUntil(Promise.all([
    caches.open(CACHE).then(c => Promise.all(PRECACHE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))),
    fetch(new Request('/', { cache: 'reload' })).then(res => { if (res.ok && /text\/html/.test(res.headers.get('Content-Type') || '')) return caches.open(PAGE).then(c => c.put('/', res)); }).catch(() => {})
  ]));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('afs-static-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/download/') || url.pathname === '/sw.js') return;
  if (req.mode === 'navigate') {
    const app = url.pathname === '/' || url.pathname === '/index.html';
    e.respondWith(fetch(req).then(res => {
      if (app && res.ok && res.type === 'basic' && /text\/html/.test(res.headers.get('Content-Type') || '')) { const copy = res.clone(); e.waitUntil(caches.open(PAGE).then(c => c.put('/', copy)).catch(() => {})); }
      return res;
    }).catch(() => (app ? caches.open(PAGE).then(c => c.match('/')) : Promise.resolve(null)).then(hit => hit || caches.match('/offline.html')).then(r => r || new Response('You are offline.', { headers: { 'Content-Type': 'text/plain' } }))));
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname === '/favicon.svg' || url.pathname === '/manifest.webmanifest') {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok && res.type === 'basic') c.put(req, res.clone()); return res; }))));
  }
});
