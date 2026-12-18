// Service worker: makes the game installable and keeps the big assets (models, terrain, sounds) cached.
// Pages and code are network-first (so a new deploy shows up), assets cache-first.
const CACHE = 'nah-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/ws/')) return;
  if (u.pathname.startsWith('/media/') || u.pathname.startsWith('/api/')) return;   // films: straight from the network (the game downloads the intro whole, then plays it from memory)
  const asset = u.pathname.startsWith('/assets/');
  e.respondWith(asset
    ? caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) caches.open(CACHE).then(c => c.put(e.request, res.clone())); return res; }))
    : fetch(e.request).then(res => { if (res.ok) { const c2 = res.clone(); caches.open(CACHE).then(c => c.put(e.request, c2)); } return res; }).catch(() => caches.match(e.request)));
});
