const CACHE_NAME = 'baserocky-wallet-v4-eth';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/baserocky.png',
  '/baserocky-192.png',
  '/baserocky-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) => {
        return Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        );
      })
    ])
  );
});

// Network-First with Cache Fallback for dynamic Web3 App
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Jangan cache panggilan API internal & RPC Web3
  if (url.pathname.startsWith('/api/') || event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Simpan salinan di cache jika respons valid
        if (response && response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then((cached) => {
          return cached || caches.match('/');
        });
      })
  );
});

// Background Push Notification Event (Saat HP terkunci atau aplikasi diminimalkan)
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: 'BaseRocky Alert', body: event.data.text() };
    }
  }

  const title = data.title || '🎯 BaseRocky: Sinyal 100x On-Chain Terdeteksi!';
  const options = {
    body: data.body || 'Token memecoin baru dengan dev aman (0 rug) ditemukan di DEX!',
    icon: '/baserocky-192.png',
    badge: '/baserocky-192.png',
    silent: false,
    vibrate: [200, 100, 200],
    tag: data.tag || 'baserocky-signal-' + Date.now(),
    renotify: true,
    data: {
      url: data.url || '/',
      timestamp: Date.now()
    },
    actions: [
      { action: 'open_radar', title: '🔍 Buka Radar' },
      { action: 'snipe', title: '⚡ Snipe $10' }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Listener untuk pesan internal dari aplikasi (misal: Tes Notifikasi Latar Belakang / Status Bar HP)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data;
    const finalTitle = title || 'BaseRocky Wallet';
    const finalOptions = {
      icon: '/baserocky-192.png',
      badge: '/baserocky-192.png',
      vibrate: [200, 100, 200],
      silent: false,
      requireInteraction: true,
      tag: 'baserocky-alert-' + Date.now(),
      renotify: true,
      data: {
        url: '/',
        timestamp: Date.now()
      },
      ...options
    };

    event.waitUntil(
      self.registration.showNotification(finalTitle, finalOptions).catch((err) => {
        console.warn('[SW] showNotification error:', err);
      })
    );
  }
});

// Penanganan Klik Notifikasi di Notification Tray HP
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Jika ada jendela aplikasi yang terbuka, fokuskan
      for (const client of clientList) {
        if ('focus' in client) {
          if (event.action === 'snipe') {
            client.postMessage({ type: 'QUICK_SNIPE_ACTION', payload: event.notification.data });
          }
          return client.focus();
        }
      }
      // Jika aplikasi tertutup, buka jendela baru
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
