import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, onSnapshot, setDoc, getDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { QRISMerchantConfig, ProtocolFeeConfig, FuturesConfig, PresaleCampaign, DAppItem, Token, SystemFeatureFlags } from '../types';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
let db: any = null;
try {
  db = getFirestore(app);
} catch (e) {
  console.warn('[Global Dev Sync] Firestore init warning:', e);
}

export interface GlobalDeveloperControlPayload {
  systemFeatures?: SystemFeatureFlags;
  qrisConfig?: QRISMerchantConfig;
  protocolFee?: ProtocolFeeConfig;
  futuresConfig?: FuturesConfig;
  hideDeveloperMode?: boolean;
  masterDeveloperPin?: string;
  priceOverrides?: Record<string, { priceUsd: number; change24h: number }>;
  presaleCampaigns?: PresaleCampaign[];
  customTokens?: Token[];
  customDApps?: DAppItem[];
  updatedAt?: number;
  lastUpdatedBy?: string;
}

const STORAGE_SYSTEM_FEATURES_KEY = 'baserocky_system_features_v1';
const STORAGE_QRIS_KEY = 'baserocky_qris_config_v2';
const STORAGE_PROTOCOL_FEE_KEY = 'baserocky_protocol_fee_v2';
const STORAGE_FUTURES_CONFIG_KEY = 'baserocky_futures_config_v2';
const STORAGE_CUSTOM_PRICES_KEY = 'baserocky_custom_token_prices';
const STORAGE_PRESALE_CAMPAIGNS_KEY = 'baserocky_presale_campaigns_v2';

export const subscribeToDeveloperControl = (
  onUpdate: (data: GlobalDeveloperControlPayload) => void
): (() => void) => {
  let unsubscribeFirestore = () => {};
  let unsubscribePresale = () => {};

  // 1. Firebase Firestore Real-Time Listener across all devices & domains (baserocky.com, APK, web)
  if (db) {
    try {
      const docRef = doc(db, 'system_config', 'developer_control');
      unsubscribeFirestore = onSnapshot(
        docRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data() as GlobalDeveloperControlPayload;
            if (data) {
              // Persist locally for offline instant loading
              if (data.systemFeatures) {
                localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(data.systemFeatures));
              }
              if (data.qrisConfig) {
                localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(data.qrisConfig));
              }
              if (data.protocolFee) {
                localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(data.protocolFee));
              }
              if (data.futuresConfig) {
                localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(data.futuresConfig));
              }
              if (data.priceOverrides) {
                localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(data.priceOverrides));
              }
              if (data.presaleCampaigns && Array.isArray(data.presaleCampaigns) && data.presaleCampaigns.length > 0) {
                localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(data.presaleCampaigns));
              }
              onUpdate(data);
            }
          }
        },
        (err) => {
          console.warn('[Global Dev Sync] Firestore onSnapshot error:', err);
        }
      );

      // Dedicated listener for presale campaigns collection
      const presaleDocRef = doc(db, 'system_config', 'presale_campaigns');
      unsubscribePresale = onSnapshot(
        presaleDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const pData = snapshot.data();
            if (pData && Array.isArray(pData.campaigns) && pData.campaigns.length > 0) {
              localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(pData.campaigns));
              onUpdate({ presaleCampaigns: pData.campaigns, updatedAt: pData.updatedAt });
            }
          }
        },
        (err) => {
          console.warn('[Global Dev Sync] Presale snapshot error:', err);
        }
      );
    } catch (e) {
      console.warn('[Global Dev Sync] Firestore subscription error:', e);
    }
  }

  // 2. Window Custom Event for immediate local reactive sync
  const handleLocalEvent = (event: Event) => {
    const customEvt = event as CustomEvent<GlobalDeveloperControlPayload>;
    if (customEvt.detail) {
      onUpdate(customEvt.detail);
    }
  };

  window.addEventListener('developer-control-synced', handleLocalEvent);

  // 3. Fallback polling from backend API and Firestore document
  const pollServerAndFirestore = async () => {
    // Endpoints to check for live server configuration across PHP (LiteSpeed), Express, and baserocky.com
    const endpointsToTry = [
      '/api/config.php',
      '/api/config',
      'https://baserocky.com/api/config.php'
    ];

    for (const url of endpointsToTry) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const data = await res.json();
            if (data && (data.success || data.qrisConfig || data.systemFeatures || data.campaigns)) {
              if (data.systemFeatures) {
                localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(data.systemFeatures));
              }
              if (data.qrisConfig) {
                localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(data.qrisConfig));
              }
              if (data.protocolFee) {
                localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(data.protocolFee));
              }
              if (data.futuresConfig) {
                localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(data.futuresConfig));
              }
              if (data.priceOverrides) {
                localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(data.priceOverrides));
              }
              const campaigns = data.campaigns || data.presaleCampaigns;
              if (Array.isArray(campaigns) && campaigns.length > 0) {
                localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(campaigns));
              }
              onUpdate({
                systemFeatures: data.systemFeatures,
                qrisConfig: data.qrisConfig,
                protocolFee: data.protocolFee,
                futuresConfig: data.futuresConfig,
                priceOverrides: data.priceOverrides,
                presaleCampaigns: Array.isArray(campaigns) && campaigns.length > 0 ? campaigns : undefined,
                masterDeveloperPin: data.masterDeveloperPin,
                hideDeveloperMode: data.hideDeveloperMode,
                updatedAt: data.updatedAt
              });
              break; // Successfully loaded latest config
            }
          }
        }
      } catch {
        // try next endpoint
      }
    }

    // Direct Firestore fetch (crucial for newly installed or updated APKs)
    if (db) {
      try {
        const [snap, presaleSnap] = await Promise.all([
          getDoc(doc(db, 'system_config', 'developer_control')),
          getDoc(doc(db, 'system_config', 'presale_campaigns'))
        ]);
        if (snap.exists()) {
          const data = snap.data() as GlobalDeveloperControlPayload;
          if (data) {
            onUpdate(data);
          }
        }
        if (presaleSnap.exists()) {
          const pData = presaleSnap.data();
          if (pData && Array.isArray(pData.campaigns) && pData.campaigns.length > 0) {
            localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(pData.campaigns));
            onUpdate({ presaleCampaigns: pData.campaigns, updatedAt: pData.updatedAt });
          }
        }
      } catch (err) {
        // quiet fallback
      }
    }
  };

  pollServerAndFirestore();
  const intervalId = setInterval(pollServerAndFirestore, 3000);

  return () => {
    unsubscribeFirestore();
    unsubscribePresale();
    window.removeEventListener('developer-control-synced', handleLocalEvent);
    clearInterval(intervalId);
  };
};

export const broadcastDeveloperControlGlobally = async (
  payload: GlobalDeveloperControlPayload
): Promise<void> => {
  const fullPayload: GlobalDeveloperControlPayload = {
    ...payload,
    updatedAt: Date.now()
  };

  // 1. Instantly persist to localStorage so current device and local UI update with 0ms latency
  try {
    if (payload.systemFeatures) {
      localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(payload.systemFeatures));
    }
    if (payload.qrisConfig) {
      localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(payload.qrisConfig));
    }
    if (payload.protocolFee) {
      localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(payload.protocolFee));
    }
    if (payload.futuresConfig) {
      localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(payload.futuresConfig));
    }
    if (payload.priceOverrides) {
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(payload.priceOverrides));
    }
    if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
      localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(payload.presaleCampaigns));
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: fullPayload }));
  } catch {}

  const syncTasks: Promise<any>[] = [];

  // 2. Parallel Save to PHP and Express Server REST APIs
  const restPromise = (async () => {
    try {
      const postRequests: Promise<any>[] = [];

      // Save to PHP backend on LiteSpeed (baserocky.com)
      postRequests.push(
        fetch('/api/config.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fullPayload)
        }).catch(() => {})
      );

      // Also push to baserocky.com directly if current origin differs
      if (typeof window !== 'undefined' && !window.location.hostname.includes('baserocky.com')) {
        postRequests.push(
          fetch('https://baserocky.com/api/config.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fullPayload)
          }).catch(() => {})
        );
      }

      // Express Server REST endpoints
      if (payload.systemFeatures || payload.qrisConfig || payload.protocolFee || payload.futuresConfig || payload.masterDeveloperPin || payload.presaleCampaigns) {
        postRequests.push(
          fetch('/api/admin/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemFeatures: payload.systemFeatures,
              qrisConfig: payload.qrisConfig,
              protocolFee: payload.protocolFee,
              futuresConfig: payload.futuresConfig,
              masterDeveloperPin: payload.masterDeveloperPin,
              presaleCampaigns: payload.presaleCampaigns
            })
          }).catch(() => {})
        );
      }

      if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
        postRequests.push(
          fetch('/api/admin/presale/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ campaigns: payload.presaleCampaigns })
          }).catch(() => {})
        );
      }

      if (payload.qrisConfig) {
        postRequests.push(
          fetch('/api/admin/qris/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qrisConfig: payload.qrisConfig })
          }).catch(() => {})
        );
      }

      if (payload.futuresConfig) {
        postRequests.push(
          fetch('/api/admin/futures/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ futuresConfig: payload.futuresConfig })
          }).catch(() => {})
        );
      }

      await Promise.allSettled(postRequests);
    } catch (e) {
      console.warn('[Global Dev Sync] Server REST save failed:', e);
    }
  })();
  syncTasks.push(restPromise);

  // 3. Parallel Save to Firestore (Real-time Cloud Push to all external APKs & devices)
  if (db) {
    const firestorePromise = (async () => {
      try {
        const docRef = doc(db, 'system_config', 'developer_control');
        const setDocPromise = setDoc(docRef, fullPayload, { merge: true });

        let qrisPromise: Promise<any> = Promise.resolve();
        if (payload.qrisConfig) {
          const qrisRef = doc(db, 'system_config', 'qris');
          qrisPromise = setDoc(qrisRef, payload.qrisConfig, { merge: true });
        }

        let presalePromise: Promise<any> = Promise.resolve();
        if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
          const presaleRef = doc(db, 'system_config', 'presale_campaigns');
          presalePromise = setDoc(presaleRef, {
            campaigns: payload.presaleCampaigns,
            updatedAt: Date.now()
          }, { merge: true });
        }

        await Promise.allSettled([setDocPromise, qrisPromise, presalePromise]);
      } catch (e) {
        console.warn('[Global Dev Sync] Firestore save failed:', e);
      }
    })();
    syncTasks.push(firestorePromise);
  }

  // 4. Responsive timeout race (max 1.5s): UI responds quickly and never hangs, while network tasks complete in background
  await Promise.race([
    Promise.allSettled(syncTasks),
    new Promise((resolve) => setTimeout(resolve, 1500))
  ]);
};

export const globalDeveloperSyncService = {
  broadcastUpdate: broadcastDeveloperControlGlobally,
  subscribe: subscribeToDeveloperControl
};
