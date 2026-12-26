/* فاتورتي — service worker: التطبيق والصفحات بيفتحوا من غير نت */
const CACHE = 'fatorti-v3';
const BASE = '/fatorti/';
const ASSETS = [BASE, BASE + 'index.html', BASE + 'guide/', BASE + 'app.css', BASE + 'app.js',
  BASE + 'qrcode.js', BASE + 'manifest.json', BASE + 'icon-192.png', BASE + 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(
    ASSETS.map((u) => c.add(u).catch(() => {}))
  )).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(location.origin)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp));
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match(BASE))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    if (hit) return hit;
    return fetch(req).then((res) => {
      if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }
      return res;
    }).catch(() => caches.match(BASE));
  }));
});
