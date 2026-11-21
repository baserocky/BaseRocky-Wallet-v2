import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  runTransaction,
  writeBatch,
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
  markFirestoreQuotaExhausted,
  syncServerFirestoreQuotaStatus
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
const STORAGE_TOKEN_CREATION_FEES_KEY = 'baserocky_token_creation_fees_v1';
const STORAGE_EARN_CONFIG_KEY = 'baserocky_earn_config_v1';
const STORAGE_LOAN_CONFIG_KEY = 'baserocky_loan_config_v1';
const STORAGE_CUSTOM_TOKENS_KEY = 'baserocky_custom_tokens_v2';
const STORAGE_DAPPS_KEY = 'baserocky_custom_dapps_v2';
const STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY = 'baserocky_custom_futures_pairs_ts_v1';
const STORAGE_CUSTOM_PRICES_KEY = 'baserocky_custom_token_prices';
const STORAGE_STOCK_ADMIN_CONFIG_KEY = 'baserocky_stock_market_admin_config_v1';
const STORAGE_FUTURES_ADMIN_CONFIG_KEY = 'baserocky_futures_market_admin_config_v1';

const STORAGE_DEV_ACK_TS_KEY = 'baserocky_dev_control_acked_ts_v1';

function markServerSyncAcknowledged(serverUpdatedAt?: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_DEV_TS_KEY);
    const ackNum = Number(serverUpdatedAt || Date.now());
    if (Number.isFinite(ackNum) && ackNum > 0) {
      localStorage.setItem(STORAGE_DEV_ACK_TS_KEY, String(ackNum));
    }
  } catch {}
}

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

/**
 * Notify Express backend (primary authoritative persistence + coalesced Firestore sync)
 * and broadcast locally. Returns true if the Express server persisted the update.
 */
async function syncServerAndLocal(
  patch: Partial<GlobalDeveloperControlPayload>,
  nowTs: number
): Promise<boolean> {
  let serverSaved = false;
  try {
    const cleanPatch = stripUndefinedDeep(patch);
    localStorage.setItem(STORAGE_DEV_TS_KEY, nowTs.toString());
    if (Array.isArray(cleanPatch.customFuturesPairs)) {
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, nowTs.toString());
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: { ...cleanPatch, updatedAt: nowTs } }));

    const res = await fetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cleanPatch, updatedAt: nowTs }),
      keepalive: true
    });
    if (res.ok) {
      serverSaved = true;
      let ackTs: unknown = nowTs;
      try {
        const data = await res.json();
        if (data?.updatedAt) ackTs = data.updatedAt;
        if (data?.firestoreQuotaUntil) {
          syncServerFirestoreQuotaStatus(data.firestoreQuotaUntil);
        }
      } catch {}
      markServerSyncAcknowledged(ackTs);
    }

    if (Array.isArray(cleanPatch.customFuturesPairs)) {
      await fetch('/api/admin/futures-pairs/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairs: cleanPatch.customFuturesPairs }),
        keepalive: true
      }).catch(() => {});
    }
  } catch {}
  return serverSaved;
}

/**
 * UNIFIED ATOMIC MARKET & PRICE CONTROL PERSISTENCE
 * Saves priceOverrides, futuresMarketConfig, stockMarketConfig, customFuturesPairs, and customTokens
 * in ONE single sequential server request without parallel Promise.all race conditions.
 */
export async function atomicSaveMarketPriceControl(payload: {
  priceOverrides?: Record<string, any>;
  priceOverridesReplaceAll?: boolean;
  futuresMarketConfig?: FuturesMarketAdminConfig;
  stockMarketConfig?: StockMarketAdminConfig;
  customFuturesPairs?: FuturesMarketPair[];
  customTokens?: Token[];
}): Promise<boolean> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const maxAllowedTs = nowTs + 3600_000;
  const cleanPayload = stripUndefinedDeep(payload);

  const normalizedOverrides: Record<string, any> | undefined = cleanPayload.priceOverrides
    ? (() => {
        const out: Record<string, any> = {};
        Object.entries(cleanPayload.priceOverrides).forEach(([sym, val]: [string, any]) => {
          const cleanSym = (sym || '').toUpperCase().trim();
          if (!cleanSym || !val || typeof val !== 'object') return;
          const isLocked = val.isLocked !== undefined
            ? Boolean(val.isLocked)
            : val.isPriceLocked !== undefined
              ? Boolean(val.isPriceLocked)
              : false;
          const rawTs = Number(val.updatedAt || 0);
          const safeTs = Number.isFinite(rawTs) && rawTs > 0 && rawTs <= maxAllowedTs ? rawTs : nowTs;
          out[cleanSym] = {
            priceUsd: typeof val.priceUsd === 'number' ? val.priceUsd : (Number(val.priceUsd) || 0),
            change24h: typeof val.change24h === 'number' ? val.change24h : (Number(val.change24h) || 0),
            isLocked,
            isPriceLocked: isLocked,
            updatedAt: safeTs
          };
        });
        return out;
      })()
    : undefined;

  const sectionTimestamps: Record<string, number> = {};
  if (normalizedOverrides) sectionTimestamps.priceOverrides = nowTs;
  if (cleanPayload.futuresMarketConfig) {
    cleanPayload.futuresMarketConfig = { ...cleanPayload.futuresMarketConfig, updatedAt: nowTs };
    sectionTimestamps.futuresMarketConfig = nowTs;
  }
  if (cleanPayload.stockMarketConfig) {
    cleanPayload.stockMarketConfig = { ...cleanPayload.stockMarketConfig, updatedAt: nowTs };
    sectionTimestamps.stockMarketConfig = nowTs;
  }
  if (Array.isArray(cleanPayload.customFuturesPairs)) {
    sectionTimestamps.customFuturesPairs = nowTs;
  }
  if (Array.isArray(cleanPayload.customTokens)) {
    sectionTimestamps.customTokens = nowTs;
  }

  try {
    localStorage.setItem(STORAGE_DEV_TS_KEY, String(nowTs));
    if (normalizedOverrides) {
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(normalizedOverrides));
    }
    if (cleanPayload.futuresMarketConfig) {
      localStorage.setItem(STORAGE_FUTURES_ADMIN_CONFIG_KEY, JSON.stringify(cleanPayload.futuresMarketConfig));
    }
    if (cleanPayload.stockMarketConfig) {
      localStorage.setItem(STORAGE_STOCK_ADMIN_CONFIG_KEY, JSON.stringify(cleanPayload.stockMarketConfig));
    }
    if (Array.isArray(cleanPayload.customFuturesPairs)) {
      const pairsJson = JSON.stringify(cleanPayload.customFuturesPairs);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, pairsJson);
      localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, pairsJson);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    }
    if (Array.isArray(cleanPayload.customTokens)) {
      const tokensJson = JSON.stringify(cleanPayload.customTokens);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, tokensJson);
      localStorage.setItem('baserocky_custom_tokens', tokensJson);
    }
    window.dispatchEvent(
      new CustomEvent('developer-control-synced', {
        detail: {
          ...(normalizedOverrides ? { priceOverrides: normalizedOverrides } : {}),
          ...(cleanPayload.futuresMarketConfig ? { futuresMarketConfig: cleanPayload.futuresMarketConfig } : {}),
          ...(cleanPayload.stockMarketConfig ? { stockMarketConfig: cleanPayload.stockMarketConfig } : {}),
          ...(cleanPayload.customFuturesPairs ? { customFuturesPairs: cleanPayload.customFuturesPairs } : {}),
          ...(cleanPayload.customTokens ? { customTokens: cleanPayload.customTokens } : {}),
          updatedAt: nowTs
        }
      })
    );
  } catch {}

  const requestBody: Record<string, any> = {
    updatedAt: nowTs,
    sectionTimestamps
  };
  if (normalizedOverrides) {
    requestBody.priceOverrides = normalizedOverrides;
    if (cleanPayload.priceOverridesReplaceAll) {
      requestBody.priceOverridesReplaceAll = true;
    }
  }
  if (cleanPayload.futuresMarketConfig) requestBody.futuresMarketConfig = cleanPayload.futuresMarketConfig;
  if (cleanPayload.stockMarketConfig) requestBody.stockMarketConfig = cleanPayload.stockMarketConfig;
  if (Array.isArray(cleanPayload.customFuturesPairs)) requestBody.customFuturesPairs = cleanPayload.customFuturesPairs;
  if (Array.isArray(cleanPayload.customTokens)) requestBody.customTokens = cleanPayload.customTokens;

  let serverSaved = false;
  try {
    const res = await fetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      keepalive: true
    });
    if (res.ok) {
      serverSaved = true;
      let ackTs: unknown = nowTs;
      try {
        const resJson = await res.json();
        if (resJson?.updatedAt) ackTs = resJson.updatedAt;
        if (resJson?.firestoreQuotaUntil) {
          syncServerFirestoreQuotaStatus(resJson.firestoreQuotaUntil);
        }
      } catch {}
      markServerSyncAcknowledged(ackTs);
    }

    if (Array.isArray(cleanPayload.customFuturesPairs)) {
      await fetch('/api/admin/futures-pairs/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairs: cleanPayload.customFuturesPairs }),
        keepalive: true
      }).catch(() => {});
    }
  } catch {}

  if (serverSaved) {
    return true;
  }

  if (!db || isFirestoreWritePaused()) {
    return false;
  }

  try {
    const batch = writeBatch(db);
    const devDocRef = doc(db, 'system_config', 'developer_control');
    batch.set(
      devDocRef,
      stripUndefinedDeep({
        ...(normalizedOverrides ? { priceOverrides: normalizedOverrides } : {}),
        ...(cleanPayload.futuresMarketConfig ? { futuresMarketConfig: cleanPayload.futuresMarketConfig } : {}),
        ...(cleanPayload.stockMarketConfig ? { stockMarketConfig: cleanPayload.stockMarketConfig } : {}),
        ...(Array.isArray(cleanPayload.customFuturesPairs) ? { customFuturesPairs: cleanPayload.customFuturesPairs } : {}),
        ...(Array.isArray(cleanPayload.customTokens) ? { customTokens: cleanPayload.customTokens } : {}),
        sectionTimestamps,
        updatedAt: nowTs
      }),
      { merge: true }
    );
    if (normalizedOverrides) {
      batch.set(
        doc(db, 'system_config', 'price_overrides'),
        stripUndefinedDeep({ overrides: normalizedOverrides, updatedAt: nowTs }),
        { merge: !cleanPayload.priceOverridesReplaceAll }
      );
    }
    if (cleanPayload.futuresMarketConfig) {
      batch.set(
        doc(db, 'system_config', 'futures_market_config'),
        stripUndefinedDeep({ futuresMarketConfig: cleanPayload.futuresMarketConfig, updatedAt: nowTs }),
        { merge: true }
      );
    }
    if (cleanPayload.stockMarketConfig) {
      batch.set(
        doc(db, 'system_config', 'stock_market_config'),
        stripUndefinedDeep({ stockMarketConfig: cleanPayload.stockMarketConfig, updatedAt: nowTs }),
        { merge: true }
      );
    }
    if (Array.isArray(cleanPayload.customFuturesPairs)) {
      batch.set(
        doc(db, 'system_config', 'futures_pairs'),
        stripUndefinedDeep({ pairs: cleanPayload.customFuturesPairs, updatedAt: nowTs }),
        { merge: true }
      );
    }
    if (Array.isArray(cleanPayload.customTokens)) {
      batch.set(
        doc(db, 'system_config', 'custom_tokens'),
        stripUndefinedDeep({ tokens: cleanPayload.customTokens, updatedAt: nowTs }),
        { merge: true }
      );
    }
    await batch.commit();
    return true;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
    }
    return false;
  }
}

/**
 * 1. ATOMIC FEATURE FLAG TOGGLE
 */
export async function atomicToggleFeatureFlag(
  key: keyof SystemFeatureFlags,
  explicitValue?: boolean
): Promise<SystemFeatureFlags> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/system_features';

  let curFeatures: SystemFeatureFlags = { ...DEFAULT_SYSTEM_FEATURES };
  try {
    const stored = localStorage.getItem(STORAGE_SYSTEM_FEATURES_KEY);
    if (stored) curFeatures = { ...curFeatures, ...JSON.parse(stored) };
  } catch {}
  curFeatures[key] = explicitValue !== undefined ? explicitValue : !curFeatures[key];

  try {
    localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(curFeatures));
    window.dispatchEvent(new CustomEvent('system-features-updated', { detail: curFeatures }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ systemFeatures: curFeatures }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return curFeatures;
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

    try {
      localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(updatedFeatures));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: updatedFeatures }));
    } catch {}
    return updatedFeatures;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      markFirestoreQuotaExhausted();
      return curFeatures;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * 2. ATOMIC FULL FEATURE FLAGS UPDATE
 */
export async function atomicUpdateFeatureFlags(
  features: Partial<SystemFeatureFlags>
): Promise<SystemFeatureFlags> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/system_features';

  let cur: SystemFeatureFlags = { ...DEFAULT_SYSTEM_FEATURES };
  try {
    const stored = localStorage.getItem(STORAGE_SYSTEM_FEATURES_KEY);
    if (stored) cur = { ...cur, ...JSON.parse(stored) };
  } catch {}
  const merged: SystemFeatureFlags = { ...cur, ...features };

  try {
    localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent('system-features-updated', { detail: merged }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ systemFeatures: merged }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return merged;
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

      const nextMerged: SystemFeatureFlags = {
        ...currentFeatures,
        ...features
      };

      tx.set(featRef, stripUndefinedDeep({ features: nextMerged, ...nextMerged, updatedAt: nowTs }), { merge: true });
      tx.set(devDocRef, stripUndefinedDeep({ systemFeatures: nextMerged, sectionTimestamps: { systemFeatures: nowTs }, updatedAt: nowTs }), { merge: true });

      return nextMerged;
    });

    try {
      localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(result));
      window.dispatchEvent(new CustomEvent('system-features-updated', { detail: result }));
    } catch {}
    return result;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return merged;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 3. ATOMIC QRIS CONFIGURATION UPDATE
 */
export async function atomicUpdateQRISConfig(
  qrisConfig: QRISMerchantConfig
): Promise<QRISMerchantConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/qris';

  try {
    localStorage.setItem(STORAGE_QRIS_KEY, JSON.stringify(qrisConfig));
    window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: qrisConfig }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ qrisConfig }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return qrisConfig;
  }

  try {
    const qrisRef = doc(db, 'system_config', 'qris');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(qrisRef, stripUndefinedDeep({ ...qrisConfig, updatedAt: nowTs }), { merge: true });
    batch.set(devDocRef, stripUndefinedDeep({ qrisConfig, sectionTimestamps: { qrisConfig: nowTs }, updatedAt: nowTs }), { merge: true });
    await batch.commit();

    return qrisConfig;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return qrisConfig;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 4. ATOMIC CUSTOM FUTURES PAIR ADDITION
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

  const localPairs = getLocalNonDeletedPairs();
  const nextLocalPairs = localPairs.filter(p => (p.symbol || '').toUpperCase().trim() !== cleanPairSym);
  nextLocalPairs.unshift(cleanPair);

  try {
    const json = JSON.stringify(nextLocalPairs);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
    localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: nextLocalPairs }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ customFuturesPairs: nextLocalPairs }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return nextLocalPairs;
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

      const map = new Map<string, FuturesMarketPair>();
      currentPairs.forEach(p => {
        const cleaned = stripUndefinedDeep(p);
        const sym = (cleaned?.symbol || '').toUpperCase().trim();
        if (sym) map.set(sym, cleaned);
      });
      nextLocalPairs.forEach(lp => {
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
    return resultPairs;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocalPairs;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 5. ATOMIC CUSTOM FUTURES PAIR DELETION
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

  let current: FuturesMarketPair[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY) || localStorage.getItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY);
    if (raw) current = JSON.parse(raw);
  } catch {}
  const nextLocalPairs = stripUndefinedDeep(current.filter(p => !matchesTarget(p)));

  try {
    const json = JSON.stringify(nextLocalPairs);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
    localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: nextLocalPairs }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ customFuturesPairs: nextLocalPairs }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return nextLocalPairs;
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
    return resultPairs;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocalPairs;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 6. ATOMIC PRESALE CAMPAIGN SAVE
 */
export async function atomicSavePresaleCampaign(
  campaign: PresaleCampaign,
  makeActive: boolean = true
): Promise<PresaleCampaign[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/presale_campaigns';

  let localList: PresaleCampaign[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
    if (raw) localList = JSON.parse(raw);
  } catch {}
  const idx = localList.findIndex(c => c.id === campaign.id);
  const stampedCampaign = { ...campaign, updatedAt: nowTs };
  if (idx >= 0) localList[idx] = { ...localList[idx], ...stampedCampaign };
  else localList.unshift(stampedCampaign);

  try {
    localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(localList));
    window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: localList }));
  } catch {}

  const serverSaved = await syncServerAndLocal(
    { presaleCampaigns: localList, activeCampaignId: makeActive ? campaign.id : undefined },
    nowTs
  );
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return localList;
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

      const foundIdx = current.findIndex(c => c.id === campaign.id);
      if (foundIdx >= 0) {
        current[foundIdx] = { ...current[foundIdx], ...campaign, updatedAt: nowTs };
      } else {
        current.unshift({ ...campaign, updatedAt: nowTs });
      }

      const payload: any = { campaigns: current, updatedAt: nowTs };
      if (makeActive) payload.activeCampaignId = campaign.id;

      tx.set(presaleRef, stripUndefinedDeep(payload), { merge: true });
      tx.set(devDocRef, stripUndefinedDeep({
        campaigns: current,
        presaleCampaigns: current,
        ...(makeActive ? { activeCampaignId: campaign.id } : {}),
        updatedAt: nowTs
      }), { merge: true });

      return current;
    });

    try {
      localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(resultCampaigns));
      window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: resultCampaigns }));
    } catch {}
    return resultCampaigns;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return localList;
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

  try {
    localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(protocolFee));
    window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: protocolFee }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ protocolFee }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return protocolFee;
  }

  try {
    const feeRef = doc(db, 'system_config', 'protocol_fee');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(feeRef, stripUndefinedDeep({ protocolFee, fee: protocolFee, updatedAt: nowTs }), { merge: true });
    batch.set(devDocRef, stripUndefinedDeep({ protocolFee, updatedAt: nowTs }), { merge: true });
    await batch.commit();

    return protocolFee;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return protocolFee;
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

  try {
    localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(futuresConfig));
    window.dispatchEvent(new CustomEvent('futures-config-updated', { detail: futuresConfig }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ futuresConfig }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return futuresConfig;
  }

  try {
    const futRef = doc(db, 'system_config', 'futures_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(futRef, stripUndefinedDeep({ futuresConfig, updatedAt: nowTs }), { merge: true });
    batch.set(devDocRef, stripUndefinedDeep({ futuresConfig, updatedAt: nowTs }), { merge: true });
    await batch.commit();

    return futuresConfig;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return futuresConfig;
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

  try {
    localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(fees));
    window.dispatchEvent(new CustomEvent('token_creation_fees_updated', { detail: fees }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ tokenCreationFees: fees }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return fees;
  }

  try {
    const feeRef = doc(db, 'system_config', 'token_creation_fees');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(feeRef, stripUndefinedDeep({ fees, tokenCreationFees: fees, updatedAt: nowTs }), { merge: true });
    batch.set(devDocRef, stripUndefinedDeep({ tokenCreationFees: fees, updatedAt: nowTs }), { merge: true });
    await batch.commit();

    return fees;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return fees;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 10. ATOMIC GENERAL DEVELOPER CONTROL BATCH / TRANSACTION
 */
export async function atomicSaveDeveloperControl(
  payload: Partial<GlobalDeveloperControlPayload>
): Promise<void> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/developer_control';
  const cleanPayload = stripUndefinedDeep(payload);

  const serverSaved = await syncServerAndLocal(cleanPayload, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return;
  }

  try {
    const devDocRef = doc(db, 'system_config', 'developer_control');
    const batch = writeBatch(db);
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
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 11. ATOMIC CUSTOM TOKEN ADD / UPDATE
 */
export async function atomicAddCustomToken(token: Token): Promise<Token[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/custom_tokens';

  let current: Token[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY);
    if (raw) current = JSON.parse(raw);
  } catch {}
  const filtered = current.filter(t => !(t.address.toLowerCase() === token.address.toLowerCase() && t.networkId === token.networkId));
  const nextLocal = [...filtered, token];

  try {
    localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(nextLocal));
    window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: nextLocal }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ customTokens: nextLocal }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return nextLocal;
  }

  try {
    const tokensRef = doc(db, 'system_config', 'custom_tokens');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultTokens = await runTransaction(db, async (tx) => {
      const snap = await tx.get(tokensRef);
      let cloudCurrent: Token[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.tokens)) cloudCurrent = d.tokens;
      }
      const cloudFiltered = cloudCurrent.filter(t => !(t.address.toLowerCase() === token.address.toLowerCase() && t.networkId === token.networkId));
      const next = stripUndefinedDeep([...cloudFiltered, token]);

      tx.set(tokensRef, { tokens: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { customTokens: next, updatedAt: nowTs }, { merge: true });

      return next;
    });

    try {
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(resultTokens));
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: resultTokens }));
    } catch {}
    return resultTokens;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocal;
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

  let current: Token[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY);
    if (raw) current = JSON.parse(raw);
  } catch {}
  const nextLocal = current.filter(t => !(t.address.toLowerCase() === address.toLowerCase() && t.networkId === networkId));

  try {
    localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(nextLocal));
    window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: nextLocal }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ customTokens: nextLocal }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return nextLocal;
  }

  try {
    const tokensRef = doc(db, 'system_config', 'custom_tokens');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultTokens = await runTransaction(db, async (tx) => {
      const snap = await tx.get(tokensRef);
      let cloudCurrent: Token[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.tokens)) cloudCurrent = d.tokens;
      }
      const next = stripUndefinedDeep(
        cloudCurrent.filter(t => !(t.address.toLowerCase() === address.toLowerCase() && t.networkId === networkId))
      );

      tx.set(tokensRef, { tokens: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { customTokens: next, updatedAt: nowTs }, { merge: true });

      return next;
    });

    try {
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, JSON.stringify(resultTokens));
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: resultTokens }));
    } catch {}
    return resultTokens;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocal;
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

  let current: PresaleCampaign[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_PRESALE_CAMPAIGNS_KEY);
    if (raw) current = JSON.parse(raw);
  } catch {}
  const nextLocal = current.filter(c => c.id !== id);

  try {
    localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(nextLocal));
    window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: nextLocal }));
  } catch {}

  const serverSaved = await syncServerAndLocal({ presaleCampaigns: nextLocal }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return nextLocal;
  }

  try {
    const presaleRef = doc(db, 'system_config', 'presale_campaigns');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(presaleRef);
      let cloudCurrent: PresaleCampaign[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.campaigns)) cloudCurrent = d.campaigns;
      }
      const next = stripUndefinedDeep(cloudCurrent.filter(c => c.id !== id));
      tx.set(presaleRef, { campaigns: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { campaigns: next, presaleCampaigns: next, updatedAt: nowTs }, { merge: true });
      return next;
    });

    try {
      localStorage.setItem(STORAGE_PRESALE_CAMPAIGNS_KEY, JSON.stringify(result));
      window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: result }));
    } catch {}
    return result;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocal;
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

  let current: any[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_DAPPS_KEY);
    if (raw) current = JSON.parse(raw);
  } catch {}
  const filtered = current.filter(d => d.id !== dapp.id);
  const nextLocal = [...filtered, dapp];

  try {
    localStorage.setItem(STORAGE_DAPPS_KEY, JSON.stringify(nextLocal));
  } catch {}

  const serverSaved = await syncServerAndLocal({ customDApps: nextLocal }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return nextLocal;
  }

  try {
    const dappsRef = doc(db, 'system_config', 'dapps');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(dappsRef);
      let cloudCurrent: any[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.dapps)) cloudCurrent = d.dapps;
      }
      const cloudFiltered = cloudCurrent.filter(d => d.id !== dapp.id);
      const next = stripUndefinedDeep([...cloudFiltered, dapp]);
      tx.set(dappsRef, { dapps: next, updatedAt: nowTs }, { merge: true });
      tx.set(devDocRef, { customDApps: next, dapps: next, updatedAt: nowTs }, { merge: true });
      return next;
    });

    try {
      localStorage.setItem(STORAGE_DAPPS_KEY, JSON.stringify(result));
    } catch {}
    return result;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocal;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 15. ATOMIC PRICE OVERRIDES UPDATE
 */
export async function atomicUpdatePriceOverrides(
  overrides: Record<string, { priceUsd: number; change24h: number; isLocked?: boolean; isPriceLocked?: boolean; updatedAt?: number }>,
  replaceAll: boolean = false
): Promise<Record<string, any>> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const maxAllowedTs = nowTs + 3600_000;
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
    const rawTs = Number(val.updatedAt || 0);
    const safeTs = Number.isFinite(rawTs) && rawTs > 0 && rawTs <= maxAllowedTs ? rawTs : nowTs;
    normalized[cleanSym] = {
      priceUsd: typeof val.priceUsd === 'number' ? val.priceUsd : (Number(val.priceUsd) || 0),
      change24h: typeof val.change24h === 'number' ? val.change24h : (Number(val.change24h) || 0),
      isLocked,
      isPriceLocked: isLocked,
      updatedAt: safeTs
    };
  });

  let finalMap: Record<string, any> = normalized;
  let serverSaved = false;
  try {
    const res = await fetch('/api/prices/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ overrides: normalized, replaceAll }),
      keepalive: true
    });
    if (res.ok) {
      serverSaved = true;
      let ackTs: unknown = nowTs;
      try {
        const data = await res.json();
        if (data?.updatedAt) ackTs = data.updatedAt;
        const srvMap = data?.overrides || data?.priceOverrides;
        if (srvMap && typeof srvMap === 'object') {
          finalMap = srvMap;
        }
      } catch {}
      markServerSyncAcknowledged(ackTs);
    }
  } catch {}

  try {
    localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(finalMap));
    if (!serverSaved) {
      localStorage.setItem(STORAGE_DEV_TS_KEY, String(nowTs));
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: { priceOverrides: finalMap, updatedAt: nowTs } }));
  } catch {}

  if (serverSaved || !db || isFirestoreWritePaused()) {
    return finalMap;
  }

  const configSaved = await syncServerAndLocal({ priceOverrides: finalMap }, nowTs);
  if (configSaved) {
    return finalMap;
  }

  try {
    const poRef = doc(db, 'system_config', 'price_overrides');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const resultMap = await runTransaction(db, async (tx) => {
      let mergedMap: Record<string, any> = {};
      if (!replaceAll) {
        const snap = await tx.get(poRef);
        if (snap.exists()) {
          const d = snap.data();
          const cur = d?.overrides || d?.priceOverrides;
          if (cur && typeof cur === 'object') {
            mergedMap = { ...cur };
          }
        }
      }
      mergedMap = { ...mergedMap, ...normalized };
      tx.set(poRef, stripUndefinedDeep({ overrides: mergedMap, updatedAt: nowTs }), { merge: !replaceAll });
      tx.set(devDocRef, stripUndefinedDeep({ priceOverrides: mergedMap, sectionTimestamps: { priceOverrides: nowTs }, updatedAt: nowTs }), { merge: true });
      return mergedMap;
    });

    return resultMap;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return finalMap;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 16. ATOMIC EARN CONFIG UPDATE
 */
export async function atomicUpdateEarnConfig(
  earnConfig: EarnGlobalConfig
): Promise<EarnGlobalConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/earn_config';
  const cleanCfg = stripUndefinedDeep({ ...earnConfig, updatedAt: nowTs });

  try {
    localStorage.setItem(STORAGE_EARN_CONFIG_KEY, JSON.stringify(cleanCfg));
    window.dispatchEvent(new CustomEvent('earn-config-updated', { detail: cleanCfg }));
  } catch {}

  let serverSaved = false;
  try {
    const res = await fetch('/api/admin/earn/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ earnConfig: cleanCfg }),
      keepalive: true
    });
    if (res.ok) serverSaved = true;
  } catch {}

  const configSaved = await syncServerAndLocal({ earnConfig: cleanCfg }, nowTs);
  if (serverSaved || configSaved || !db || isFirestoreWritePaused()) {
    return cleanCfg;
  }

  try {
    const ecRef = doc(db, 'system_config', 'earn_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(ecRef, { earnConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { earnConfig: cleanCfg, sectionTimestamps: { earnConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return cleanCfg;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 17. ATOMIC LOAN CONFIG UPDATE
 */
export async function atomicUpdateLoanConfig(
  loanConfig: LoanGlobalConfig
): Promise<LoanGlobalConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/loan_config';
  const cleanCfg = stripUndefinedDeep({ ...loanConfig, updatedAt: nowTs });

  try {
    localStorage.setItem(STORAGE_LOAN_CONFIG_KEY, JSON.stringify(cleanCfg));
    window.dispatchEvent(new CustomEvent('loan-config-updated', { detail: cleanCfg }));
  } catch {}

  let serverSaved = false;
  try {
    const res = await fetch('/api/admin/loan/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loanConfig: cleanCfg }),
      keepalive: true
    });
    if (res.ok) serverSaved = true;
  } catch {}

  const configSaved = await syncServerAndLocal({ loanConfig: cleanCfg }, nowTs);
  if (serverSaved || configSaved || !db || isFirestoreWritePaused()) {
    return cleanCfg;
  }

  try {
    const lcRef = doc(db, 'system_config', 'loan_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(lcRef, { loanConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { loanConfig: cleanCfg, sectionTimestamps: { loanConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return cleanCfg;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 18. ATOMIC STOCK MARKET CONFIG UPDATE
 */
export async function atomicUpdateStockMarketConfig(
  stockMarketConfig: StockMarketAdminConfig
): Promise<StockMarketAdminConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/stock_market_config';
  const cleanCfg = stripUndefinedDeep({ ...stockMarketConfig, updatedAt: nowTs });

  applyStockMarketAdminConfig(cleanCfg, { saveLocal: true, resyncLive: true });

  const serverSaved = await syncServerAndLocal({ stockMarketConfig: cleanCfg }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return cleanCfg;
  }

  try {
    const smRef = doc(db, 'system_config', 'stock_market_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(smRef, { stockMarketConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { stockMarketConfig: cleanCfg, sectionTimestamps: { stockMarketConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return cleanCfg;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 19. ATOMIC FUTURES MARKET CONFIG UPDATE
 */
export async function atomicUpdateFuturesMarketConfig(
  futuresMarketConfig: FuturesMarketAdminConfig
): Promise<FuturesMarketAdminConfig> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/futures_market_config';
  const cleanCfg = stripUndefinedDeep({ ...futuresMarketConfig, updatedAt: nowTs });

  applyFuturesMarketAdminConfig(cleanCfg, { saveLocal: true, resyncLive: cleanCfg.globalAutoSyncEnabled });

  const serverSaved = await syncServerAndLocal({ futuresMarketConfig: cleanCfg }, nowTs);
  if (serverSaved || !db || isFirestoreWritePaused()) {
    return cleanCfg;
  }

  try {
    const fmRef = doc(db, 'system_config', 'futures_market_config');
    const devDocRef = doc(db, 'system_config', 'developer_control');

    const batch = writeBatch(db);
    batch.set(fmRef, { futuresMarketConfig: cleanCfg, updatedAt: nowTs }, { merge: true });
    batch.set(devDocRef, { futuresMarketConfig: cleanCfg, sectionTimestamps: { futuresMarketConfig: nowTs }, updatedAt: nowTs }, { merge: true });
    await batch.commit();

    return cleanCfg;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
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
