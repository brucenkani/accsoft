/* BizManager: switch the installed-app support off. Put this file in place of public_html/sw.js.
   Every browser that had it removes it and its stored files on the next visit; the site keeps working normally. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('afs-static-') || k === 'afs-page').map(k => caches.delete(k)))).then(() => self.registration.unregister()).then(() => self.clients.matchAll()).then(cs => cs.forEach(c => c.navigate(c.url)))); });
