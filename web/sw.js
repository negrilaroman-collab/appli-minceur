/* eslint-disable no-undef -- la liste des fichiers est remplie à la construction */
// Service worker de la version iPhone : garde l'appli entière sur le téléphone (elle s'ouvre sans
// réseau) et installe chaque nouvelle version d'un bloc, jamais à moitié.
// VERSION et FICHIERS sont remplis par scripts/construire-web.mjs.
const VERSION = '__VERSION__';
const FICHIERS = __FICHIERS__;
const PREFIXE = 'appli-minceur-';
const CACHE = PREFIXE + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'no-cache' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const nom of await caches.keys()) if (nom.startsWith(PREFIXE) && nom !== CACHE) await caches.delete(nom);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'appliquer') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  // Gemini, Open Food Facts… : on ne touche qu'aux fichiers de l'appli.
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const trouve = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
      return trouve ?? fetch(request);
    })(),
  );
});
