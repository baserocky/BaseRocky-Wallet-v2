const CACHE_NAME = 'baserocky-wallet-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Pass through fetch for dynamic Web3 RPC & API calls
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
