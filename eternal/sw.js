/* ETERNAL :: offline shell. Navigation = network-first with cached fallback; assets = cache-first. */
const VERSION = 'eternal-v10';
const SHELL = [
  './', './index.html', './app.css', './manifest.webmanifest',
  './js/core.js', './js/audio.js', './js/art.js', './js/art2.js', './js/bg2.js', './js/engine.js',
  './js/era1.js', './js/era2.js', './js/era3.js', './js/era4.js',
  './js/era5.js', './js/era6.js', './js/era7.js', './js/boss.js', './js/ui.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((file) => new Request(new URL(file, self.registration.scope), {cache: "reload"})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== VERSION && k.indexOf('eternal-') === 0).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(req, copy));
      return res;
    }).catch(() => hit))
  );
});
