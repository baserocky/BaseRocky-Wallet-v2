import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  runTransaction,
  writeBatch,
  onSnapshot,
  getDoc,
  setDoc,
  Firestore
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  SystemFeatureFlags,
  DEFAULT_SYSTEM_FEATURES,
  QRISMerchantConfig,
  ProtocolFeeConfig,
  FuturesConfig,
  PresaleCampaign,
  FuturesMarketPair,
  BotDevFeeConfig,
  Token,
  EarnGlobalConfig,
  LoanGlobalConfig,
  StockMarketAdminConfig,
  FuturesMarketAdminConfig
} from '../types';
import {
  GlobalDeveloperControlPayload,
  isFirestoreQuotaError,
  isFirestoreWritePaused,
  markFirestoreQuotaExhausted
} from './globalDeveloperSyncService';
import { applyStockMarketAdminConfig } from './stockMarketService';
import { applyFuturesMarketAdminConfig } from './futuresMarketControlService';

// Initialize Firebase App & Firestore with explicit database ID
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const firestoreDbId = (firebaseConfig as any).firestoreDatabaseId || (firebaseConfig as any).databaseId;

let dbInstance: Firestore | null = null;
try {
  dbInstance = firestoreDbId ? getFirestore(app, firestoreDbId) : getFirestore(app);
} catch (err) {
  console.warn('[Admin Atomic Firestore] Firestore initialization error:', err);
}

export const getAdminFirestoreDb = (): Firestore | null => dbInstance;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('[Admin Firestore Error]:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Local Storage Keys for fast local reactivity
const STORAGE_SYSTEM_FEATURES_KEY = 'baserocky_system_features_v1';
const STORAGE_QRIS_KEY = 'baserocky_qris_config_v2';
const STORAGE_DEV_TS_KEY = 'baserocky_dev_control_local_timestamp_v1';
const STORAGE_CUSTOM_FUTURES_PAIRS_KEY = 'baserocky_custom_futures_pairs_v1';
const STORAGE_FUTURES_PAIRS_LOCAL_KEY = 'baserocky_custom_futures_pairs';
const STORAGE_PRESALE_CAMPAIGNS_KEY = 'baserocky_presale_campaigns_v2';
const STORAGE_PROTOCOL_FEE_KEY = 'baserocky_protocol_fee_v1';
const STORAGE_FUTURES_CONFIG_KEY = 'baserocky_futures_config_v2';
const STORAGE_BOT_DEV_FEE_KEY = 'baserocky_bot_dev_fee_v1';
const STORAGE_TOKEN_CREATION_FEES_KEY = 'baserocky_token_creation_fees_v1';
const STORAGE_EARN_CONFIG_KEY = 'baserocky_earn_config_v1';
const STORAGE_LOAN_CONFIG_KEY = 'baserocky_loan_config_v1';

const STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY = 'baserocky_custom_futures_pairs_ts_v1';

function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map(item => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, any> = {};
    Object.entries(input as Record<string, any>).forEach(([k, v]) => {
      if (k.length >= 4 && k.startsWith('__') && k.endsWith('__')) return;
      if (v !== undefined && !(typeof v === 'number' && !Number.isFinite(v))) {
        out[k] = stripUndefinedDeep(v);
      }
    });
    return out as T;
  }
  return input;
}

// Helper to notify Express backend & broadcast locally
async function syncServerAndLocal(patch: Partial<GlobalDeveloperControlPayload>, nowTs: number) {
  try {
    const cleanPatch = stripUndefinedDeep(patch);
    localStorage.setItem(STORAGE_DEV_TS_KEY, nowTs.toString());
    if (Array.isArray(cleanPatch.customFuturesPairs)) {
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, nowTs.toString());
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: { ...cleanPatch, updatedAt: nowTs } }));

    // Send to Express server in background
    fetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cleanPatch, updatedAt: nowTs }),
      keepalive: true
    }).catch(() => {});

    if (Array.isArray(cleanPatch.customFuturesPairs)) {
      fetch('/api/admin/futures-pairs/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairs: cleanPatch.customFuturesPairs }),
        keepalive: true
      }).catch(() => {});
    }
  } catch {}
}

/**
 * 1. ATOMIC FEATURE FLAG TOGGLE
 * Performs an atomic Firestore transaction to read the current state directly
 * from Cloud Firestore, inverts or updates the requested flag, and writes it back atomically.
 * This mathematically eliminates update gaps, race conditions, and polling reverts.
 */
export async function atomicToggleFeatureFlag(
  key: keyof SystemFeatureFlags,
  explicitValue?: boolean
): Promise<SystemFeatureFlags> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/system_features';

  const fallbackLocal = async (): Promise<SystemFeatureFlags> => {
    let curFeatures: SystemFeatureFlags = { ...DEFAULT_SYSTEM_FEATURES };
    try {
      const stored = localStorage.getItem(STORAGE_SYSTEM_FEATURES_KEY);
      if (stored) curFeatures = { ...curFeatures, ...JSON.parse(stored) };
    } catch {}
    curFeatures[key] = explicitValue !== undefined ? explicitValue : !curFeatures[key];
    localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(curFeatures));
    window.dispatchEvent(new CustomEvent('system-features-updated', { detail: curFeatures }));
    await syncServerAndLocal({ systemFeatures: curFeatures }, nowTs);
    return curFeatures;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const featRef = doc(db, 'system_config', 'system_features');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const updatedFeatures = await runTransaction(db, async (transaction) => {
      const featSnap = await transaction.get(featRef);
      const devSnap = await transaction.get(devDocRef);

      let currentFeatures: SystemFeatureFlags = { ...DEFAULT_SYSTEM_FEATURES };

      if (featSnap.exists()) {
        const data = featSnap.data();
        const existing = (data.features || data) as Partial<SystemFeatureFlags>;
        currentFeatures = { ...currentFeatures, ...existing };
      } else if (devSnap.exists()) {
        const devData = devSnap.data();
        if (devData.systemFeatures) {
          currentFeatures = { ...currentFeatures, ...devData.systemFeatures };
        }
      }

      const nextVal = explicitValue !== undefined ? explicitValue : !currentFeatures[key];
      const nextFeatures: SystemFeatureFlags = {
        ...currentFeatures,
        [key]: nextVal
      };

      // Atomic multi-doc write inside the transaction
      transaction.set(
        featRef,
        stripUndefinedDeep({
          features: nextFeatures,
          ...nextFeatures,
          updatedAt: nowTs
        }),
        { merge: true }
      );

      transaction.set(
        devDocRef,
        stripUndefinedDeep({
          systemFeatures: nextFeatures,
          sectionTimestamps: { systemFeatures: nowTs },
          updatedAt: nowTs
        }),
        { merge: true }
      );

      return nextFeatures;
    });

    // Mirror to local cache and server
    try {
      localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(updatedFeatures));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updatedFeatures }));
    } catch {}
    await syncServerAndLocal({ systemFeatures: updatedFeatures }, nowTs);

    return updatedFeatures;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * 2. ATOMIC FULL FEATURE FLAGS UPDATE
 * Writes the whole feature flags record atomically across both system_features and developer_control.
 */
export async function atomicUpdateFeatureFlags(
  features: Partial<SystemFeatureFlags>
): Promise<SystemFeatureFlags> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/system_features';

  const fallbackLocal = async (): Promise<SystemFeatureFlags> => {
    let cur: SystemFeatureFlags = { ...DEFAULT_SYSTEM_FEATURES };
    try {
      const stored = localStorage.getItem(STORAGE_SYSTEM_FEATURES_KEY);
      if (stored) cur = { ...cur, ...JSON.parse(stored) };
    } catch {}
    const merged = { ...cur, ...features };
    localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent('system-features-updated', { detail: merged }));
    await syncServerAndLocal({ systemFeatures: merged }, nowTs);
    return merged;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const featRef = doc(db, 'system_config', 'system_features');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const result = await runTransaction(db, async (tx) => {
      const featSnap = await tx.get(featRef);
      let currentFeatures: SystemFeatureFlags = { ...DEFAULT_SYSTEM_FEATURES };

      if (featSnap.exists()) {
        const d = featSnap.data();
        const existing = (d.features || d) as Partial<SystemFeatureFlags>;
        currentFeatures = { ...currentFeatures, ...existing };
      }

      const merged: SystemFeatureFlags = {
        ...currentFeatures,
        ...features
      };

      tx.set(featRef, stripUndefinedDeep({ features: merged, ...merged, updatedAt: nowTs }), { merge: true });
      tx.set(devDocRef, stripUndefinedDeep({ systemFeatures: merged, sectionTimestamps: { systemFeatures: nowTs }, updatedAt: nowTs }), { merge: true });

      return merged;
    });

    try {
      localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(result));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: result }));
    } catch {}
    await syncServerAndLocal({ systemFeatures: result }, nowTs);

    return result;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 3. ATOMIC QRIS CONFIGURATION UPDATE
 * Atomic write to system_config/qris and system_config/developer_control
 */
export async function atomicUpdateQRISConfig(
  qrisConfig: QRISMerchantConfig
): Promise<QRISMerchantConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/qris';

  const fallbackLocal = async (): Promise<QRISMerchantConfig> => {
    localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(qrisConfig));
    window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: qrisConfig }));
    await syncServerAndLocal({ qrisConfig }, nowTs);
    return qrisConfig;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const qrisRef = doc(db, 'system_config', 'qris');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(qrisRef, stripUndefinedDeep({ ...qrisConfig, updatedAt: nowTs }), { merge: true });
    batch.set(devDocRef, stripUndefinedDeep({ qrisConfig, sectionTimestamps: { qrisConfig: nowTs }, updatedAt: nowTs }), { merge: true });
    await batch.commit();

    try {
      localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(qrisConfig));
      window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: qrisConfig }));
    } catch {}
    await syncServerAndLocal({ qrisConfig }, nowTs);

    return qrisConfig;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 4. ATOMIC CUSTOM FUTURES PAIR ADDITION
 * Reads system_config/futures_pairs atomically, unshifts or updates the pair, and commits atomically.
 */
export async function atomicAddCustomFuturesPair(
  pair: FuturesMarketPair
): Promise<FuturesMarketPair[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/futures_pairs';
  const cleanPair = stripUndefinedDeep({
    ...pair,
    createdAt: pair.createdAt || nowTs
  });
  const cleanPairSym = (cleanPair.symbol || '').toUpperCase().trim();

  const getLocalNonDeletedPairs = (): FuturesMarketPair[] => {
    try {
      const deletedRaw = localStorage.getItem('baserocky_deleted_futures_pairs_v1');
      const deletedSet = new Set<string>(
        deletedRaw ? (JSON.parse(deletedRaw) || []).map((s: string) => String(s).toUpperCase().trim()) : []
      );
      const raw = localStorage.getItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY) || localStorage.getItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr
        .map(p => stripUndefinedDeep(p))
        .filter((p: FuturesMarketPair) => {
          const sym = (p?.symbol || '').toUpperCase().trim();
          const base = (p?.baseSymbol || '').toUpperCase().trim();
          return sym && !deletedSet.has(sym) && !deletedSet.has(base) && !deletedSet.has(`${base}/USDT`);
        });
    } catch {
      return [];
    }
  };

  const fallbackLocal = async (): Promise<FuturesMarketPair[]> => {
    const current = getLocalNonDeletedPairs();
    const filtered = current.filter(p => (p.symbol || '').toUpperCase().trim() !== cleanPairSym);
    filtered.unshift(cleanPair);
    const json = JSON.stringify(filtered);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
    localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: filtered }));
    await syncServerAndLocal({ customFuturesPairs: filtered }, nowTs);
    return filtered;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const pairsRef = doc(db, 'system_config', 'futures_pairs');
    const devDocRef = doc(db, 'system_config', 'developer_control');
    const localPairs = getLocalNonDeletedPairs();

    const resultPairs = await runTransaction(db, async (tx) => {
      const [snap, devSnap] = await Promise.all([tx.get(pairsRef), tx.get(devDocRef)]);
      let currentPairs: FuturesMarketPair[] = [];

      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.pairs)) currentPairs = d.pairs;
      } else if (devSnap.exists()) {
        const devData = devSnap.data();
        if (Array.isArray(devData?.customFuturesPairs)) {
          currentPairs = devData.customFuturesPairs;
        }
      }

      // Preserve any locally added pairs that haven't been saved to Firestore yet
      const map = new Map<string, FuturesMarketPair>();
      currentPairs.forEach(p => {
        const cleaned = stripUndefinedDeep(p);
        const sym = (cleaned?.symbol || '').toUpperCase().trim();
        if (sym) map.set(sym, cleaned);
      });
      localPairs.forEach(lp => {
        const sym = (lp?.symbol || '').toUpperCase().trim();
        if (sym && !map.has(sym)) {
          map.set(sym, lp);
        }
      });

      const filtered = Array.from(map.values()).filter(
        p => (p.symbol || '').toUpperCase().trim() !== cleanPairSym
      );
      filtered.unshift(cleanPair);
      const cleanResult = stripUndefinedDeep(filtered);

      tx.set(pairsRef, { pairs: cleanResult, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, {
        customFuturesPairs: cleanResult,
        sectionTimestamps: { customFuturesPairs: nowTs },
        updatedAt: nowTs
      }, { merge: true });

      return cleanResult;
    });

    try {
      const json = JSON.stringify(resultPairs);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
      localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
      window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: resultPairs }));
    } catch {}
    await syncServerAndLocal({ customFuturesPairs: resultPairs }, nowTs);

    return resultPairs;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 5. ATOMIC CUSTOM FUTURES PAIR DELETION
 * Atomically removes a pair from Firestore.
 */
export async function atomicDeleteCustomFuturesPair(
  pairSymbol: string
): Promise<FuturesMarketPair[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/futures_pairs';
  const cleanSym = (pairSymbol || '').toUpperCase().trim();
  const withoutUsdt = cleanSym.replace('/USDT', '');
  const withUsdt = `${withoutUsdt}/USDT`;

  const matchesTarget = (p: FuturesMarketPair) => {
    const pSym = (p?.symbol || '').toUpperCase().trim();
    const pBase = (p?.baseSymbol || '').toUpperCase().trim();
    return pSym === cleanSym || pSym === withoutUsdt || pSym === withUsdt || pBase === cleanSym || pBase === withoutUsdt;
  };

  const fallbackLocal = async (): Promise<FuturesMarketPair[]> => {
    let current: FuturesMarketPair[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY) || localStorage.getItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY);
      if (raw) current = JSON.parse(raw);
    } catch {}
    const filtered = stripUndefinedDeep(current.filter(p => !matchesTarget(p)));
    const json = JSON.stringify(filtered);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
    localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: filtered }));
    await syncServerAndLocal({ customFuturesPairs: filtered }, nowTs);
    return filtered;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const pairsRef = doc(db, 'system_config', 'futures_pairs');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultPairs = await runTransaction(db, async (tx) => {
      const [snap, devSnap] = await Promise.all([tx.get(pairsRef), tx.get(devDocRef)]);
      let currentPairs: FuturesMarketPair[] = [];

      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.pairs)) currentPairs = d.pairs;
      } else if (devSnap.exists()) {
        const devData = devSnap.data();
        if (Array.isArray(devData?.customFuturesPairs)) {
          currentPairs = devData.customFuturesPairs;
        }
      }

      const filtered = stripUndefinedDeep(currentPairs.filter(p => !matchesTarget(p)));

      tx.set(pairsRef, { pairs: filtered, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, {
        customFuturesPairs: filtered,
        sectionTimestamps: { customFuturesPairs: nowTs },
        updatedAt: nowTs
      }, { merge: true });

      return filtered;
    });

    try {
      const json = JSON.stringify(resultPairs);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
      localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
      window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: resultPairs }));
    } catch {}
    await syncServerAndLocal({ customFuturesPairs: resultPairs }, nowTs);

    return resultPairs;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 6. ATOMIC PRESALE CAMPAIGN SAVE
 * Atomically merges or inserts a campaign record into presale_campaigns.
 */
export async function atomicSavePresaleCampaign(
  campaign: PresaleCampaign,
  makeActive: boolean = true
): Promise<PresaleCampaign[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/presale_campaigns';

  const fallbackLocal = async (): Promise<PresaleCampaign[]> => {
    let current: PresaleCampaign[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
      if (raw) current = JSON.parse(raw);
    } catch {}
    const idx = current.findIndex(c => c.id === campaign.id);
    if (idx >= 0) current[idx] = campaign;
    else current.unshift(campaign);
    localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(current));
    window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: current }));
    await syncServerAndLocal({ presaleCampaigns: current, activeCampaignId: makeActive ? campaign.id : undefined }, nowTs);
    return current;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const presaleRef = doc(db, 'system_config', 'presale_campaigns');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultCampaigns = await runTransaction(db, async (tx) => {
      const snap = await tx.get(presaleRef);
      let current: PresaleCampaign[] = [];

      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.campaigns)) current = d.campaigns;
      }

      const idx = current.findIndex(c => c.id === campaign.id);
      if (idx >= 0) {
        current[idx] = { ...current[idx], ...campaign, updatedAt: nowTs };
      } else {
        current.unshift({ ...campaign, updatedAt: nowTs });
      }

      const payload: any = { campaigns: current, updatedAt: nowTs };
      if (makeActive) payload.activeCampaignId = campaign.id;

      tx.set(presaleRef, payload, { merge: true });
      tx.set(devDocRef, {
        campaigns: current,
        presaleCampaigns: current,
        ...(makeActive ? { activeCampaignId: campaign.id } : {}),
        updatedAt: nowTs
      }, { merge: true });

      return current;
    });

    try {
      localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(resultCampaigns));
      window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: resultCampaigns }));
    } catch {}
    await syncServerAndLocal({ presaleCampaigns: resultCampaigns, activeCampaignId: makeActive ? campaign.id : undefined }, nowTs);

    return resultCampaigns;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 7. ATOMIC PROTOCOL FEE & MONETIZATION
 */
export async function atomicUpdateProtocolFee(
  protocolFee: ProtocolFeeConfig
): Promise<ProtocolFeeConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/protocol_fee';

  const fallbackLocal = async (): Promise<ProtocolFeeConfig> => {
    localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(protocolFee));
    window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: protocolFee }));
    await syncServerAndLocal({ protocolFee }, nowTs);
    return protocolFee;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const feeRef = doc(db, 'system_config', 'protocol_fee');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(feeRef, { protocolFee, fee: protocolFee, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { protocolFee, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    try {
      localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(protocolFee));
      window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: protocolFee }));
    } catch {}
    await syncServerAndLocal({ protocolFee }, nowTs);

    return protocolFee;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 8. ATOMIC FUTURES CONFIG
 */
export async function atomicUpdateFuturesConfig(
  futuresConfig: FuturesConfig
): Promise<FuturesConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/futures_config';

  const fallbackLocal = async (): Promise<FuturesConfig> => {
    localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(futuresConfig));
    window.dispatchEvent(new CustomEvent('futures-config-updated', { detail: futuresConfig }));
    await syncServerAndLocal({ futuresConfig }, nowTs);
    return futuresConfig;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const futRef = doc(db, 'system_config', 'futures_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(futRef, { futuresConfig, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { futuresConfig, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    try {
      localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(futuresConfig));
      window.dispatchEvent(new CustomEvent('futures-config-updated', { detail: futuresConfig }));
    } catch {}
    await syncServerAndLocal({ futuresConfig }, nowTs);

    return futuresConfig;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 9. ATOMIC TOKEN CREATION FEES
 */
export async function atomicUpdateTokenCreationFees(
  fees: Record<string, any>
): Promise<Record<string, any>> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/token_creation_fees';

  const fallbackLocal = async (): Promise<Record<string, any>> => {
    localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(fees));
    window.dispatchEvent(new CustomEvent('token_creation_fees_updated', { detail: fees }));
    await syncServerAndLocal({ tokenCreationFees: fees }, nowTs);
    return fees;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const feeRef = doc(db, 'system_config', 'token_creation_fees');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(feeRef, { fees, tokenCreationFees: fees, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { tokenCreationFees: fees, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    try {
      localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(fees));
      window.dispatchEvent(new CustomEvent('token_creation_fees_updated', { detail: fees }));
    } catch {}
    await syncServerAndLocal({ tokenCreationFees: fees }, nowTs);

    return fees;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 10. ATOMIC GENERAL DEVELOPER CONTROL BATCH / TRANSACTION
 * Commits a comprehensive multi-field atomic write across Firestore documents
 */
export async function atomicSaveDeveloperControl(
  payload: Partial<GlobalDeveloperControlPayload>
): Promise<void> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/developer_control';

  if (!db || isFirestoreWritePaused()) {
    await syncServerAndLocal(payload, nowTs);
    return;
  }

  try {
    const devDocRef = doc(db, 'system_config', 'developer_control');
    const batch = writeBatch(db);
    const cleanPayload = stripUndefinedDeep(payload);
    const secTs: Record<string, number> = {};
    if (cleanPayload.systemFeatures) secTs.systemFeatures = nowTs;
    if (cleanPayload.qrisConfig) secTs.qrisConfig = nowTs;
    if (cleanPayload.protocolFee) secTs.protocolFee = nowTs;
    if (cleanPayload.futuresConfig) secTs.futuresConfig = nowTs;
    if (cleanPayload.customFuturesPairs) secTs.customFuturesPairs = nowTs;
    if (cleanPayload.presaleCampaigns) secTs.campaigns = nowTs;
    if (cleanPayload.tokenCreationFees) secTs.tokenCreationFees = nowTs;
    if (cleanPayload.customTokens) secTs.customTokens = nowTs;
    if (cleanPayload.customDApps) secTs.dapps = nowTs;
    if (cleanPayload.priceOverrides) secTs.priceOverrides = nowTs;

    batch.set(devDocRef, stripUndefinedDeep({ ...cleanPayload, sectionTimestamps: secTs, updatedAt: nowTs }), { merge: true });

    if (cleanPayload.systemFeatures) {
      batch.set(doc(db, 'system_config', 'system_features'), { features: cleanPayload.systemFeatures, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.qrisConfig) {
      batch.set(doc(db, 'system_config', 'qris'), { ...cleanPayload.qrisConfig, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.protocolFee) {
      batch.set(doc(db, 'system_config', 'protocol_fee'), { protocolFee: cleanPayload.protocolFee, fee: cleanPayload.protocolFee, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.futuresConfig) {
      batch.set(doc(db, 'system_config', 'futures_config'), { futuresConfig: cleanPayload.futuresConfig, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.customFuturesPairs) {
      batch.set(doc(db, 'system_config', 'futures_pairs'), { pairs: cleanPayload.customFuturesPairs, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.presaleCampaigns) {
      batch.set(doc(db, 'system_config', 'presale_campaigns'), {
        campaigns: cleanPayload.presaleCampaigns,
        ...(cleanPayload.activeCampaignId ? { activeCampaignId: cleanPayload.activeCampaignId } : {}),
        updatedAt: nowTs
      }, { merge: true });
    }
    if (cleanPayload.tokenCreationFees) {
      batch.set(doc(db, 'system_config', 'token_creation_fees'), { fees: cleanPayload.tokenCreationFees, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.earnConfig) {
      batch.set(doc(db, 'system_config', 'earn_config'), { earnConfig: cleanPayload.earnConfig, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.loanConfig) {
      batch.set(doc(db, 'system_config', 'loan_config'), { loanConfig: cleanPayload.loanConfig, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.stockMarketConfig) {
      batch.set(doc(db, 'system_config', 'stock_market_config'), { stockMarketConfig: cleanPayload.stockMarketConfig, updatedAt: nowTs }, { merge: true });
    }
    if (cleanPayload.futuresMarketConfig) {
      batch.set(doc(db, 'system_config', 'futures_market_config'), { futuresMarketConfig: cleanPayload.futuresMarketConfig, updatedAt: nowTs }, { merge: true });
    }

    await batch.commit();
    await syncServerAndLocal(cleanPayload, nowTs);
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      await syncServerAndLocal(payload, nowTs);
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

const STORAGE_CUSTOM_TOKENS_KEY = 'baserocky_custom_tokens_v2';
const STORAGE_DAPPS_KEY = 'baserocky_custom_dapps_v2';

/**
 * 11. ATOMIC CUSTOM TOKEN ADD / UPDATE
 * Commits token directly to Cloud Firestore system_config/custom_tokens and developer_control.
 * This guarantees the token (e.g. SG) appears globally across all user devices.
 */
export async function atomicAddCustomToken(token: Token): Promise<Token[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/custom_tokens';

  const fallbackLocal = async (): Promise<Token[]> => {
    let current: Token[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY);
      if (raw) current = JSON.parse(raw);
    } catch {}
    const filtered = current.filter(t => !(t.address.toLowerCase() === token.address.toLowerCase() && t.networkId === token.networkId));
    const next = [...filtered, token];
    localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: next }));
    await syncServerAndLocal({ customTokens: next }, nowTs);
    return next;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const tokensRef = doc(db, 'system_config', 'custom_tokens');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultTokens = await runTransaction(db, async (tx) => {
      const snap = await tx.get(tokensRef);
      let current: Token[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.tokens)) current = d.tokens;
      }
      const filtered = current.filter(t => !(t.address.toLowerCase() === token.address.toLowerCase() && t.networkId === token.networkId));
      const next = [...filtered, token];

      tx.set(tokensRef, { tokens: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { customTokens: next, updatedAt: nowTs }, { merge: true });

      return next;
    });

    try {
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(resultTokens));
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: resultTokens }));
    } catch {}
    await syncServerAndLocal({ customTokens: resultTokens }, nowTs);

    return resultTokens;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 12. ATOMIC CUSTOM TOKEN DELETE
 */
export async function atomicDeleteCustomToken(address: string, networkId: string): Promise<Token[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/custom_tokens';

  const fallbackLocal = async (): Promise<Token[]> => {
    let current: Token[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY);
      if (raw) current = JSON.parse(raw);
    } catch {}
    const next = current.filter(t => !(t.address.toLowerCase() === address.toLowerCase() && t.networkId === networkId));
    localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: next }));
    await syncServerAndLocal({ customTokens: next }, nowTs);
    return next;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const tokensRef = doc(db, 'system_config', 'custom_tokens');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultTokens = await runTransaction(db, async (tx) => {
      const snap = await tx.get(tokensRef);
      let current: Token[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.tokens)) current = d.tokens;
      }
      const next = current.filter(t => !(t.address.toLowerCase() === address.toLowerCase() && t.networkId === networkId));

      tx.set(tokensRef, { tokens: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { customTokens: next, updatedAt: nowTs }, { merge: true });

      return next;
    });

    try {
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(resultTokens));
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: resultTokens }));
    } catch {}
    await syncServerAndLocal({ customTokens: resultTokens }, nowTs);

    return resultTokens;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 13. ATOMIC PRESALE DELETE
 */
export async function atomicDeletePresaleCampaign(id: string): Promise<PresaleCampaign[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/presale_campaigns';

  const fallbackLocal = async (): Promise<PresaleCampaign[]> => {
    let current: PresaleCampaign[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
      if (raw) current = JSON.parse(raw);
    } catch {}
    const next = current.filter(c => c.id !== id);
    localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: next }));
    await syncServerAndLocal({ presaleCampaigns: next }, nowTs);
    return next;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const presaleRef = doc(db, 'system_config', 'presale_campaigns');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(presaleRef);
      let current: PresaleCampaign[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.campaigns)) current = d.campaigns;
      }
      const next = current.filter(c => c.id !== id);
      tx.set(presaleRef, { campaigns: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { campaigns: next, presaleCampaigns: next, updatedAt: nowTs }, { merge: true });
      return next;
    });

    try {
      localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(result));
      window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: result }));
    } catch {}
    await syncServerAndLocal({ presaleCampaigns: result }, nowTs);
    return result;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 14. ATOMIC DAPP ADD / UPDATE
 */
export async function atomicSaveDApp(dapp: any): Promise<any[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/dapps';

  const fallbackLocal = async (): Promise<any[]> => {
    let current: any[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_DAPPS_KEY);
      if (raw) current = JSON.parse(raw);
    } catch {}
    const filtered = current.filter(d => d.id !== dapp.id);
    const next = [...filtered, dapp];
    localStorage.setItem(STORAGE_DAPPS_KEY, JSON.stringify(next));
    await syncServerAndLocal({ customDApps: next }, nowTs);
    return next;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const dappsRef = doc(db, 'system_config', 'dapps');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(dappsRef);
      let current: any[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.dapps)) current = d.dapps;
      }
      const filtered = current.filter(d => d.id !== dapp.id);
      const next = [...filtered, dapp];
      tx.set(dappsRef, { dapps: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { customDApps: next, dapps: next, updatedAt: nowTs }, { merge: true });
      return next;
    });

    try {
      localStorage.setItem(STORAGE_DAPPS_KEY, JSON.stringify(result));
    } catch {}
    await syncServerAndLocal({ customDApps: result }, nowTs);
    return result;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 15. ATOMIC PRICE OVERRIDES UPDATE
 */
export async function atomicUpdatePriceOverrides(
  overrides: Record<string, { priceUsd: number; change24h: number; isLocked?: boolean; isPriceLocked?: boolean }>,
  replaceAll: boolean = false
): Promise<Record<string, any>> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/price_overrides';

  const normalized: Record<string, any> = {};
  Object.entries(overrides || {}).forEach(([sym, val]) => {
    const cleanSym = (sym || '').toUpperCase().trim();
    if (!cleanSym || !val || typeof val !== 'object') return;
    const isLocked = val.isLocked !== undefined
      ? Boolean(val.isLocked)
      : val.isPriceLocked !== undefined
        ? Boolean(val.isPriceLocked)
        : false;
    normalized[cleanSym] = {
      priceUsd: typeof val.priceUsd === 'number' ? val.priceUsd : (Number(val.priceUsd) || 0),
      change24h: typeof val.change24h === 'number' ? val.change24h : (Number(val.change24h) || 0),
      isLocked,
      isPriceLocked: isLocked,
      updatedAt: nowTs
    };
  });

  const fallbackLocal = async (): Promise<Record<string, any>> => {
    fetch('/api/prices/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ overrides: normalized, replaceAll }),
      keepalive: true
    }).catch(() => {});
    await syncServerAndLocal({ priceOverrides: normalized }, nowTs);
    return normalized;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const poRef = doc(db, 'system_config', 'price_overrides');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultMap = await runTransaction(db, async (tx) => {
      let finalMap: Record<string, any> = {};
      if (!replaceAll) {
        const snap = await tx.get(poRef);
        if (snap.exists()) {
          const d = snap.data();
          const cur = d?.overrides || d?.priceOverrides;
          if (cur && typeof cur === 'object') {
            finalMap = { ...cur };
          }
        }
      }
      finalMap = { ...finalMap, ...normalized };
      tx.set(poRef, stripUndefinedDeep({ overrides: finalMap, updatedAt: nowTs }), { merge: !replaceAll });
      tx.set(devDocRef, stripUndefinedDeep({ priceOverrides: finalMap, sectionTimestamps: { priceOverrides: nowTs }, updatedAt: nowTs }), { merge: true });
      return finalMap;
    });

    fetch('/api/prices/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ overrides: resultMap, replaceAll }),
      keepalive: true
    }).catch(() => {});
    await syncServerAndLocal({ priceOverrides: resultMap }, nowTs);
    return resultMap;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function atomicUpdateEarnConfig(
  earnConfig: EarnGlobalConfig
): Promise<EarnGlobalConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/earn_config';
  const cleanCfg = stripUndefinedDeep({ ...earnConfig, updatedAt: nowTs });

  const fallbackLocal = async (): Promise<EarnGlobalConfig> => {
    localStorage.setItem(STORAGE_EARN_CONFIG_KEY, JSON.stringify(cleanCfg));
    window.dispatchEvent(new CustomEvent('earn-config-updated', { detail: cleanCfg }));
    fetch('/api/admin/earn/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ earnConfig: cleanCfg }),
      keepalive: true
    }).catch(() => {});
    await syncServerAndLocal({ earnConfig: cleanCfg }, nowTs);
    return cleanCfg;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const ecRef = doc(db, 'system_config', 'earn_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(ecRef, { earnConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { earnConfig: cleanCfg, sectionTimestamps: { earnConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    try {
      localStorage.setItem(STORAGE_EARN_CONFIG_KEY, JSON.stringify(cleanCfg));
      window.dispatchEvent(new CustomEvent('earn-config-updated', { detail: cleanCfg }));
    } catch {}

    fetch('/api/admin/earn/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ earnConfig: cleanCfg }),
      keepalive: true
    }).catch(() => {});
    await syncServerAndLocal({ earnConfig: cleanCfg }, nowTs);

    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function atomicUpdateLoanConfig(
  loanConfig: LoanGlobalConfig
): Promise<LoanGlobalConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/loan_config';
  const cleanCfg = stripUndefinedDeep({ ...loanConfig, updatedAt: nowTs });

  const fallbackLocal = async (): Promise<LoanGlobalConfig> => {
    localStorage.setItem(STORAGE_LOAN_CONFIG_KEY, JSON.stringify(cleanCfg));
    window.dispatchEvent(new CustomEvent('loan-config-updated', { detail: cleanCfg }));
    fetch('/api/admin/loan/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loanConfig: cleanCfg }),
      keepalive: true
    }).catch(() => {});
    await syncServerAndLocal({ loanConfig: cleanCfg }, nowTs);
    return cleanCfg;
  };

  if (!db || isFirestoreWritePaused()) {
    return fallbackLocal();
  }

  try {
    const lcRef = doc(db, 'system_config', 'loan_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(lcRef, { loanConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { loanConfig: cleanCfg, sectionTimestamps: { loanConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    try {
      localStorage.setItem(STORAGE_LOAN_CONFIG_KEY, JSON.stringify(cleanCfg));
      window.dispatchEvent(new CustomEvent('loan-config-updated', { detail: cleanCfg }));
    } catch {}

    fetch('/api/admin/loan/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loanConfig: cleanCfg }),
      keepalive: true
    }).catch(() => {});
    await syncServerAndLocal({ loanConfig: cleanCfg }, nowTs);

    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fallbackLocal();
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function atomicUpdateStockMarketConfig(
  stockMarketConfig: StockMarketAdminConfig
): Promise<StockMarketAdminConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/stock_market_config';
  const cleanCfg = stripUndefinedDeep({ ...stockMarketConfig, updatedAt: nowTs });

  // Apply immediately to local stock service & live market price locks
  applyStockMarketAdminConfig(cleanCfg, { saveLocal: true, resyncLive: true });

  if (!db || isFirestoreWritePaused()) {
    await syncServerAndLocal({ stockMarketConfig: cleanCfg }, nowTs);
    return cleanCfg;
  }

  try {
    const smRef = doc(db, 'system_config', 'stock_market_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(smRef, { stockMarketConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { stockMarketConfig: cleanCfg, sectionTimestamps: { stockMarketConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    await syncServerAndLocal({ stockMarketConfig: cleanCfg }, nowTs);
    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      await syncServerAndLocal({ stockMarketConfig: cleanCfg }, nowTs);
      return cleanCfg;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function atomicUpdateFuturesMarketConfig(
  futuresMarketConfig: FuturesMarketAdminConfig
): Promise<FuturesMarketAdminConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/futures_market_config';
  const cleanCfg = stripUndefinedDeep({ ...futuresMarketConfig, updatedAt: nowTs });

  applyFuturesMarketAdminConfig(cleanCfg, { saveLocal: true, resyncLive: cleanCfg.globalAutoSyncEnabled });

  if (!db || isFirestoreWritePaused()) {
    await syncServerAndLocal({ futuresMarketConfig: cleanCfg }, nowTs);
    return cleanCfg;
  }

  try {
    const fmRef = doc(db, 'system_config', 'futures_market_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(fmRef, { futuresMarketConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { futuresMarketConfig: cleanCfg, sectionTimestamps: { futuresMarketConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    await syncServerAndLocal({ futuresMarketConfig: cleanCfg }, nowTs);
    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      await syncServerAndLocal({ futuresMarketConfig: cleanCfg }, nowTs);
      return cleanCfg;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export interface AdminAtomicPersistenceController {
  isSaving: boolean;
  activeTxCount: number;
  lastTxSuccessAt: number | null;
  lastTxError: string | null;
  toggleFeatureAtomic: (key: keyof SystemFeatureFlags, explicitValue?: boolean) => Promise<SystemFeatureFlags>;
  updateFeaturesAtomic: (features: Partial<SystemFeatureFlags>) => Promise<SystemFeatureFlags>;
  updateQRISAtomic: (qrisConfig: QRISMerchantConfig) => Promise<QRISMerchantConfig>;
  addFuturesPairAtomic: (pair: FuturesMarketPair) => Promise<FuturesMarketPair[]>;
  deleteFuturesPairAtomic: (pairSymbol: string) => Promise<FuturesMarketPair[]>;
  savePresaleCampaignAtomic: (campaign: PresaleCampaign, makeActive?: boolean) => Promise<PresaleCampaign[]>;
  deletePresaleCampaignAtomic: (id: string) => Promise<PresaleCampaign[]>;
  updateProtocolFeeAtomic: (protocolFee: ProtocolFeeConfig) => Promise<ProtocolFeeConfig>;
  updateFuturesConfigAtomic: (futuresConfig: FuturesConfig) => Promise<FuturesConfig>;
  updateEarnConfigAtomic: (earnConfig: EarnGlobalConfig) => Promise<EarnGlobalConfig>;
  updateLoanConfigAtomic: (loanConfig: LoanGlobalConfig) => Promise<LoanGlobalConfig>;
  updateTokenCreationFeesAtomic: (fees: Record<string, any>) => Promise<Record<string, any>>;
  addCustomTokenAtomic: (token: Token) => Promise<Token[]>;
  deleteCustomTokenAtomic: (address: string, networkId: string) => Promise<Token[]>;
  saveDAppAtomic: (dapp: any) => Promise<any[]>;
  updatePriceOverridesAtomic: (overrides: Record<string, { priceUsd: number; change24h: number; isLocked?: boolean; isPriceLocked?: boolean }>, replaceAll?: boolean) => Promise<Record<string, any>>;
  saveDeveloperControlAtomic: (payload: Partial<GlobalDeveloperControlPayload>) => Promise<void>;
  testConnection: () => Promise<boolean>;
}
