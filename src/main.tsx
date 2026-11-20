import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './index.css';

// Handle dynamic chunk preload errors across deploys by flushing stale caches once
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const flag = sessionStorage.getItem('baserocky_preload_recovered');
      if (!flag) {
        sessionStorage.setItem('baserocky_preload_recovered', '1');
        const cacheStorage = typeof window !== 'undefined' ? (window as any).caches : undefined;
        if (cacheStorage && typeof cacheStorage.keys === 'function') {
          cacheStorage
            .keys()
            .then((keys: string[]) => Promise.all(keys.map((k) => cacheStorage.delete(k))))
            .finally(() => {
              window.location.reload();
            });
          return;
        }
        window.location.reload();
      }
    } catch {}
  });
}

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(
      <StrictMode>
        <AppErrorBoundary scopeName="main">
          <App />
        </AppErrorBoundary>
      </StrictMode>,
    );
    if (typeof window !== 'undefined') {
      (window as any).__BASEROCKY_APP_MOUNTED__ = true;
    }
  } catch (err) {
    console.error('[BaseRocky Boot] Fatal mount error:', err);
  }
}

// Register PWA Service Worker for Mobile, Offline, & Background Push Notifications
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const registerSW = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        console.log('[BaseRocky SW] Service worker active:', reg.scope);
        // Proactively check for updated service worker so mobile clients flush old v13 caches
        reg.update().catch(() => {});

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                newWorker.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          }
        });

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          import('./services/webPushService').then((m) => {
            m.WebPushService.subscribeUser().catch(() => {});
          }).catch(() => {});
        }
      })
      .catch((err) => {
        console.log('[BaseRocky SW] Registration notice:', err);
      });
  };

  if (document.readyState === 'complete') {
    registerSW();
  } else {
    window.addEventListener('load', registerSW);
  }
}
