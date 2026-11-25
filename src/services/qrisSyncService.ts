import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { QRISMerchantConfig } from '../types';
import {
  isFirestoreQuotaError,
  isFirestoreWritePaused,
  markFirestoreQuotaExhausted
} from './globalDeveloperSyncService';
import { adminFetch } from './adminAuthService';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const firestoreDbId = (firebaseConfig as any).firestoreDatabaseId || (firebaseConfig as any).databaseId;
let db: any = null;
try {
  db = firestoreDbId ? getFirestore(app, firestoreDbId) : getFirestore(app);
} catch (e) {
  console.warn('[QRIS Sync] Firestore initialization warning:', e);
}

const LOCAL_STORAGE_KEY = 'baserocky_qris_config_v2';

export const subscribeToQRISConfig = (onUpdate: (config: QRISMerchantConfig) => void): (() => void) => {
  let unsubscribeFirestore = () => {};

  // 1. Listen via Firestore Realtime Listener
  if (db) {
    try {
      const qrisDocRef = doc(db, 'system_config', 'qris');
      unsubscribeFirestore = onSnapshot(
        qrisDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data() as QRISMerchantConfig;
            if (data && data.merchantName) {
              const nextJson = JSON.stringify(data);
              if (nextJson !== localStorage.getItem(LOCAL_STORAGE_KEY)) {
                localStorage.setItem(LOCAL_STORAGE_KEY, nextJson);
                onUpdate(data);
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[QRIS Sync] Firestore onSnapshot warning:', err);
          }
        }
      );
    } catch (e) {
      console.warn('[QRIS Sync] Firestore subscription error:', e);
    }
  }

  // 2. Listen via Local Storage & Custom Window Events (instant multi-tab / same device sync)
  const handleCustomEvent = (event: Event) => {
    const customEvt = event as CustomEvent<QRISMerchantConfig>;
    if (customEvt.detail) {
      onUpdate(customEvt.detail);
    }
  };

  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key === LOCAL_STORAGE_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue);
        if (parsed && typeof parsed === 'object') {
          onUpdate(parsed);
        }
      } catch {}
    }
  };

  window.addEventListener('qris-config-updated', handleCustomEvent);
  window.addEventListener('storage', handleStorageEvent);

  // 3. Fallback Periodic Polling from server and Firestore
  let isPolling = false;
  const pollServer = async () => {
    if (isPolling) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    isPolling = true;
    let loadedFromServer = false;
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const data = await res.json();
        if (data && data.success && data.qrisConfig) {
          loadedFromServer = true;
          const nextJson = JSON.stringify(data.qrisConfig);
          if (nextJson !== localStorage.getItem(LOCAL_STORAGE_KEY)) {
            localStorage.setItem(LOCAL_STORAGE_KEY, nextJson);
            onUpdate(data.qrisConfig);
          }
        }
      }
    } catch {}

    if (!loadedFromServer && db) {
      try {
        const snap = await getDoc(doc(db, 'system_config', 'qris'));
        if (snap.exists()) {
          const cfg = snap.data() as QRISMerchantConfig;
          if (cfg && cfg.merchantName) {
            const nextJson = JSON.stringify(cfg);
            if (nextJson !== localStorage.getItem(LOCAL_STORAGE_KEY)) {
              localStorage.setItem(LOCAL_STORAGE_KEY, nextJson);
              onUpdate(cfg);
            }
          }
        }
      } catch {}
    }
    isPolling = false;
  };

  pollServer();
  const intervalId = setInterval(pollServer, 15000);

  return () => {
    unsubscribeFirestore();
    window.removeEventListener('qris-config-updated', handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
    clearInterval(intervalId);
  };
};

export const saveQRISConfigGlobally = async (config: QRISMerchantConfig): Promise<void> => {
  // Update localStorage immediately
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: config }));
  } catch {}

  // Save to Express Server API first (which coalesces server-side persistence)
  let serverSaved = false;
  let authDenied = false;
  try {
    const res = await adminFetch('/api/admin/qris/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrisConfig: config }),
      keepalive: true
    });
    if (res && (res.status === 401 || res.status === 403)) {
      authDenied = true;
    } else if (res && res.ok) {
      serverSaved = true;
    }
  } catch (err) {
    console.warn('[QRIS Sync] Failed to post to Express backend:', err);
  }

  // Fallback direct Firestore push only if backend REST failed (not auth-denied) and quota is not exhausted
  if (!serverSaved && !authDenied && db && !isFirestoreWritePaused()) {
    try {
      const qrisDocRef = doc(db, 'system_config', 'qris');
      await setDoc(qrisDocRef, config, { merge: true });
    } catch (e) {
      if (isFirestoreQuotaError(e)) {
        markFirestoreQuotaExhausted();
      } else {
        console.warn('[QRIS Sync] Failed to save config to Firestore:', e);
      }
    }
  }
};
