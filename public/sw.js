const CACHE_NAME = 'baserocky-wallet-v25-pwa-apk-install-fix';
// Never precache '/' or '/index.html' eagerly so users never get trapped on stale HTML pointing to old hashed JS chunks.
const STATIC_ASSETS = [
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
      return Promise.all(
        STATIC_ASSETS.map((asset) => cache.add(asset).catch(() => {}))
      );
    }).catch(() => {})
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
            return Promise.resolve(true);
          })
        );
      })
    ])
  );
});

function isNavigationRequest(request) {
  return (
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html')
  );
}

function shouldBypassServiceWorker(url, request) {
  if (request.method !== 'GET') return true;
  if (url.origin !== self.location.origin) return true;

  const p = url.pathname;
  // Bypass API calls, Vite dev/HMR endpoints, source modules, and immutable hashed JS/CSS chunks
  if (
    p.startsWith('/api/') ||
    p.startsWith('/download/') ||
    p.startsWith('/@') ||
    p.startsWith('/src/') ||
    p.startsWith('/node_modules/') ||
    p.startsWith('/assets/') ||
    p === '/sw.js' ||
    p === '/manifest.json' ||
    /\.apk(\?.*)?$/i.test(p) ||
    /\.(js|mjs|ts|tsx|jsx|css|map)(\?.*)?$/i.test(p)
  ) {
    return true;
  }

  return false;
}

self.addEventListener('fetch', (event) => {
  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  if (shouldBypassServiceWorker(url, event.request)) {
    return;
  }

  // 1. HTML Navigations: Always hit network first with no-store; never cache stale HTML or return HTML for non-HTML assets
  if (isNavigationRequest(event.request)) {
    event.respondWith(
      fetch(new Request(event.request, { cache: 'no-store' }))
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const ct = response.headers.get('content-type') || '';
            if (ct.includes('text/html')) {
              const responseToCache = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put('/index.html', responseToCache).catch(() => {});
              });
            }
          }
          return response;
        })
        .catch(() => {
          return caches.match('/index.html').then((cached) => {
            return (
              cached ||
              new Response(
                '<!doctype html><html><body style="background:#0c0e12;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px;"><div><h2>Koneksi Terputus</h2><p>Pastikan internet aktif lalu muat ulang aplikasi.</p><button onclick="location.reload()" style="padding:12px 20px;border-radius:12px;border:none;background:#0052fe;color:#fff;font-weight:bold;cursor:pointer;">Muat Ulang</button></div></body></html>',
                { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
              )
            );
          });
        })
    );
    return;
  }

  // 2. Non-HTML static assets (images, icons, manifest): network-first, ONLY match exact request (never '/' HTML)
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache).catch(() => {});
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then((cached) => {
          return cached || Response.error();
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
        .then((res) => res.json())
        .then((data) => {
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
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data;
    const finalTitle = title || 'BaseRocky Wallet';
    const iconUrl = new URL(options?.icon || '/notification-logo.png', self.location.origin).href;
    const badgeUrl = new URL(options?.badge || '/notification-badge-96.png', self.location.origin).href;

    const finalOptions = {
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
      for (const client of clientList) {
        if ('focus' in client) {
          if (event.action === 'snipe') {
            client.postMessage({ type: 'QUICK_SNIPE_ACTION', payload: event.notification.data });
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
