// Offline: gem appen lokalt, men hent altid nyeste version når der er net
const CACHE = 'statik-v10';
const FILER = ['./', './index.html', './manifest.webmanifest', './ikon-192.png', './ikon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILER))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const kopi = r.clone(); caches.open(CACHE).then(c => c.put(e.request, kopi)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
