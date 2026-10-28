const CACHE_NAME = 'baserocky-wallet-v13-fullscreen-pwa';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/splash.png',
  '/notification-logo.png',
  '/notification-icon-192.png',
  '/notification-badge-96.png',
  '/notification-badge-transparent.png',
  '/baserocky.png',
  '/baserocky-192.png',
  '/baserocky-512.png',
  '/pwa-maskable-192.png',
  '/pwa-maskable-512.png',
  '/baserocky.svg',
  '/favicon.png',
  '/apple-touch-icon.png'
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

// Background Push Notification Event (Saat HP terkunci atau aplikasi ditutup/keluar)
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { title: 'BaseRocky Wallet', body: event.data.text() };
    }
  }

  const title = data.title || 'BaseRocky Wallet';
  const body = data.body || 'Notifikasi transaksi baru di BaseRocky.';
  const iconUrl = new URL(data.icon || '/notification-logo.png', self.location.origin).href;
  const badgeUrl = new URL(data.badge || '/notification-badge-96.png', self.location.origin).href;

  const options = {
    body: body,
    icon: iconUrl,
    badge: badgeUrl,
    silent: false,
    vibrate: [300, 100, 300, 100, 400],
    tag: data.tag || 'baserocky-push-' + Date.now(),
    renotify: true,
    data: {
      url: data.url || '/',
      timestamp: Date.now()
    }
  };

  event.waitUntil(
    self.registration.showNotification(title, options).catch((err) => {
      console.warn('[SW] showNotification error, falling back to minimal notification:', err);
      return self.registration.showNotification(title, {
        body: body,
        icon: iconUrl,
        badge: badgeUrl
      });
    })
  );
});

// Background Sync / Periodic Sync ketika HP berada di latar belakang
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'baserocky-background-check') {
    event.waitUntil(
      fetch('/api/push/pending-alerts')
        .then(res => res.json())
        .then(data => {
          if (data && data.alerts && data.alerts.length > 0) {
            const alert = data.alerts[0];
            return self.registration.showNotification(alert.title, {
              body: alert.body,
              icon: new URL('/notification-logo.png', self.location.origin).href,
              badge: new URL('/notification-badge-96.png', self.location.origin).href,
              tag: 'sync-' + Date.now()
            });
          }
        })
        .catch(() => {})
    );
  }
});

// Listener untuk pesan internal dari aplikasi (misal: Tes Notifikasi Latar Belakang / Status Bar HP)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data;
    const finalTitle = title || 'BaseRocky Wallet';
    const iconUrl = new URL(options?.icon || '/notification-logo.png', self.location.origin).href;
    const badgeUrl = new URL(options?.badge || '/notification-badge-96.png', self.location.origin).href;

    const finalOptions = {
      icon: iconUrl,
      badge: badgeUrl,
      vibrate: [200, 100, 200],
      silent: false,
      requireInteraction: true,
      tag: 'baserocky-alert-' + Date.now(),
      renotify: true,
      data: {
        url: '/',
        timestamp: Date.now()
      },
      ...options,
      icon: iconUrl,
      badge: badgeUrl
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
