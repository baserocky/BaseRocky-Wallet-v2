import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Register PWA Service Worker for Mobile, Offline, & Background Push Notifications
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const registerSW = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        console.log('[BaseRocky SW] Service worker active:', reg.scope);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          import('./services/webPushService').then((m) => {
            m.WebPushService.subscribeUser().catch(() => {});
          });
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
