/**
 * Sakura Atelier — Collision & Momentum Studio
 * Versioned relative-path offline cache service worker (GitHub Pages subpath-safe).
 * Preserves localStorage saved scenes and user progress across updates.
 */

const CACHE_NAME = 'sakura-cms-cache-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './assets/sakura-icon.svg',
  './assets/shells/cart-ivory.png',
  './assets/shells/puck-ceramic.png',
  './assets/shells/clay-lump.png',
  './assets/shells/cradle-sphere.png',
  './assets/shells/oak-rail-texture.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    }),
  );
});
