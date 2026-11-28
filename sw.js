// Offline cache. Bump VERSION whenever game files change.
const VERSION = 'tile-takeover-v3';
const FILES = [
  './', './index.html', './css/style.css', './manifest.webmanifest', './icons/icon.svg',
  './js/util.js', './js/config.js', './js/grid.js', './js/player.js', './js/effects.js', './js/bot.js',
  './js/game.js', './js/input.js', './js/sprites.js', './js/render.js', './js/audio.js', './js/storage.js', './js/vendor/peerjs.min.js', './js/net.js', './js/mirror.js', './js/multiplayer.js', './js/ui.js', './js/main.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first (so updates show up), cache as fallback when offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
