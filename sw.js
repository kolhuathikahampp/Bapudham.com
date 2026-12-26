// index.html badlein to yahan version badha dein (v1 -> v2)
const PREFIX = 'bapudham-';
const CACHE = PREFIX + 'v3';
const FILES = ['./', './index.html', './manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(k => k.startsWith(PREFIX) && k !== CACHE)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Saved page turant kholo, peeche se naya page save karo
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const cache = caches.open(CACHE);
  const fresh = cache.then(c => fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) return c.put(e.request, res.clone()).then(() => res);
    return res;
  }));
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(cache
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(hit => hit || fresh));
});
