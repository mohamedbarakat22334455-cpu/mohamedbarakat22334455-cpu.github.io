/* اجري يا وحش — offline shell.
   Navigations go network-first so a published update is picked up as soon as
   the phone is online, with the cached shell as the offline fallback.
   Everything else is cache-first (the whole game is a fixed set of files). */

const VERSION = 'v3.1.0';
const PREFIX = 'run-ya-wahsh-';
const CACHE = PREFIX + VERSION;

const SHELL = [
  './',
  './index.html',
  './style.css',
  './game.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    /* cache: 'reload' bypasses the browser's HTTP cache. GitHub Pages serves
       these files with max-age=600, so without it a fresh worker can re-cache
       an asset the HTTP cache still holds from the previous build. */
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  /* only ever our own caches. This origin holds other apps, and a worker that
     clears everything on activate takes them out with it. */
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) =>
        (k.indexOf(PREFIX) === 0 && k !== CACHE) ? caches.delete(k) : null)))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* the game makes no external calls */

  if (req.mode === 'navigate') {
    event.respondWith(
      /* revalidate the shell with the server, never take a cached HTML copy */
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match('./index.html'))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
