/* eslint-disable no-undef -- la liste des fichiers est remplie à la construction */
// Service worker de la version iPhone : garde l'appli entière sur le téléphone (elle s'ouvre sans
// réseau) et installe chaque nouvelle version d'un bloc, jamais à moitié.
// VERSION et FICHIERS sont remplis par scripts/construire-web.mjs.
const VERSION = '1ca05a5ac80b';
const FICHIERS = ["_expo/static/css/animated-icon.module-eec65aa47fc61787231f45ae14d688f6.css","_expo/static/css/global-87fd0564cfa78f37afcb8d7603e15d75.css","_expo/static/js/web/__common-be40cee1a4eadea5a5037f5a29936833.js","_expo/static/js/web/__expo-metro-runtime-ed4c1cfa6193d76fc294130e42bd1916.js","_expo/static/js/web/_layout-37968ea0c5f9986c671f294765664f79.js","_expo/static/js/web/coach-5d0824e5a1ba0a0bd25a112b00b768ba.js","_expo/static/js/web/entry-430d8134454fc213803da9f409ccb307.js","_expo/static/js/web/index-a6f6966c5105c26d70340c3e0caa0e9d.js","_expo/static/js/web/profil-1980ee2d9c6dcf0b2cf22c9897eb1034.js","_expo/static/js/web/repas-6e4d8b1089aabb1b0c61c5705cb4d08a.js","_expo/static/js/web/sport-979dcbdac60f2c4f343bc982a3583355.js","assets/assets/images/expo-logo.5ee5db91d59518c45ebcc99a2f5afc57.png","assets/assets/images/icon.eddd64bb70d0e50e1c4bdf3d8c9f8815.png","assets/assets/images/logo-glow.dbca075a49dc45e550c5d2e3e9601039.png","assets/assets/images/tabIcons/coach.1d4b1062bbda3ebc2be8c1fe7ac52e2b.png","assets/assets/images/tabIcons/coach.1d4b1062bbda3ebc2be8c1fe7ac52e2b@2x.png","assets/assets/images/tabIcons/coach.1d4b1062bbda3ebc2be8c1fe7ac52e2b@3x.png","assets/assets/images/tabIcons/flamme.b0a3f3bf72271183de9b034d7d4f3464.png","assets/assets/images/tabIcons/flamme.b0a3f3bf72271183de9b034d7d4f3464@2x.png","assets/assets/images/tabIcons/flamme.b0a3f3bf72271183de9b034d7d4f3464@3x.png","assets/assets/images/tabIcons/profil.b4de5a1360e2bb7dee7cb7099afb34f8.png","assets/assets/images/tabIcons/profil.b4de5a1360e2bb7dee7cb7099afb34f8@2x.png","assets/assets/images/tabIcons/profil.b4de5a1360e2bb7dee7cb7099afb34f8@3x.png","assets/assets/images/tabIcons/repas.9356e4a36d0969a70022b50df265b607.png","assets/assets/images/tabIcons/repas.9356e4a36d0969a70022b50df265b607@2x.png","assets/assets/images/tabIcons/repas.9356e4a36d0969a70022b50df265b607@3x.png","assets/assets/images/tabIcons/sport.b5ecd00c00c663f4410369c5ae395939.png","assets/assets/images/tabIcons/sport.b5ecd00c00c663f4410369c5ae395939@2x.png","assets/assets/images/tabIcons/sport.b5ecd00c00c663f4410369c5ae395939@3x.png","assets/node_modules/expo-router/assets/arrow_down.017bc6ba3fc25503e5eb5e53826d48a8.png","assets/node_modules/expo-router/assets/error.d1ea1496f9057eb392d5bbf3732a61b7.png","assets/node_modules/expo-router/assets/file.19eeb73b9593a38f8e9f418337fc7d10.png","assets/node_modules/expo-router/assets/forward.d8b800c443b8972542883e0b9de2bdc6.png","assets/node_modules/expo-router/assets/pkg.ab19f4cbc543357183a20571f68380a3.png","assets/node_modules/expo-router/assets/react-navigation/elements/back-icon-mask.0a328cd9c1afd0afe8e3b1ec5165b1b4.png","assets/node_modules/expo-router/assets/react-navigation/elements/back-icon.35ba0eaec5a4f5ed12ca16fabeae451d.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@2x.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@3x.png","assets/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55@4x.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@2x.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@3x.png","assets/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7@4x.png","assets/node_modules/expo-router/assets/react-navigation/elements/search-icon.286d67d3f74808a60a78d3ebf1a5fb57.png","assets/node_modules/expo-router/assets/sitemap.412dd9275b6b48ad28f5e3d81bb1f626.png","assets/node_modules/expo-router/assets/unmatched.20e71bdf79e3a97bf55fd9e164041578.png","favicon.ico","icones/apple-touch-icon.png","icones/icone-192.png","icones/icone-512.png","./","manifest.json","zxing_reader.wasm"];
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
