// Offline cache. Bump VERSION on every release so phones pick up the update.
const VERSION = 'khabsanj-web-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'app.css', 'app.js', 'analyzer.js', 'audio.js', 'charts.js', 'db.js', 'i18n.js', 'model.js', 'tracker.js', 'display.ttf', 'medium.ttf', 'bodybold.ttf', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'keepawake.mp4'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // network first (fresh updates), cache fallback (offline at night)
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
