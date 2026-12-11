import {
  doc,
  runTransaction,
  writeBatch,
  Firestore
} from 'firebase/firestore';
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
  syncServerFirestoreQuotaStatus,
  sanitizePublicDeveloperControlPayload,
  safeSyncCleanDeveloperControlDoc
} from './globalDeveloperSyncService';
import { applyStockMarketAdminConfig } from './stockMarketService';
import { applyFuturesMarketAdminConfig } from './futuresMarketControlService';
import { persistAuxDataToDurableStore } from './vaultPersistence';
import { adminFetch, parseValidApiJson } from './adminAuthService';
import {
  firebaseAuth,
  firestoreDb,
  isVerifiedAdminFirebaseUser,
  OperationType,
  FirestoreErrorInfo,
  handleFirestoreError
} from './firebaseClient';

export { OperationType, handleFirestoreError };
export type { FirestoreErrorInfo };

export const getAdminFirestoreDb = (): Firestore | null => firestoreDb;

function canAttemptDirectFirestoreWrite(db: Firestore | null): db is Firestore {
  return Boolean(db && !isFirestoreWritePaused() && isVerifiedAdminFirebaseUser(firebaseAuth.currentUser));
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

function readLocalDeletedFuturesPairsList(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('baserocky_deleted_futures_pairs_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(new Set(parsed.map((s: any) => String(s || '').toUpperCase().trim()).filter(Boolean)));
      }
    }
  } catch {}
  return [];
}

function syncMergedConfigArraysToLocal(data: any, ts: number): void {
  if (!data || typeof data !== 'object' || typeof window === 'undefined') return;
  try {
    const incomingDel = Array.isArray(data.deletedFuturesPairSymbols)
      ? data.deletedFuturesPairSymbols
      : (Array.isArray(data.deletedSymbols) ? data.deletedSymbols : null);
    if (Array.isArray(incomingDel)) {
      const cleanDel = Array.from(new Set(incomingDel.map((s: any) => String(s || '').toUpperCase().trim()).filter(Boolean)));
      localStorage.setItem('baserocky_deleted_futures_pairs_v1', JSON.stringify(cleanDel));
      localStorage.setItem('baserocky_deleted_futures_pairs_ts_v1', String(ts));
      void persistAuxDataToDurableStore('deletedFuturesPairs', cleanDel);
    }
    const mergedPairs = Array.isArray(data.customFuturesPairs)
      ? data.customFuturesPairs
      : (Array.isArray(data.pairs) ? data.pairs : null);
    if (Array.isArray(mergedPairs)) {
      const cleanPairs = stripUndefinedDeep(mergedPairs);
      const pairsJson = JSON.stringify(cleanPairs);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, pairsJson);
      localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, pairsJson);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(ts));
      void persistAuxDataToDurableStore('customFuturesPairs', cleanPairs);
      window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: cleanPairs }));
    } else if (Array.isArray(incomingDel)) {
      window.dispatchEvent(new CustomEvent('futures-pairs-updated'));
    }
    const mergedTokens = Array.isArray(data.customTokens)
      ? data.customTokens
      : (Array.isArray(data.allTokens) ? data.allTokens : null);
    if (Array.isArray(mergedTokens)) {
      const cleanTokens = stripUndefinedDeep(mergedTokens);
      const tokensJson = JSON.stringify(cleanTokens);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, tokensJson);
      localStorage.setItem('baserocky_custom_tokens', tokensJson);
      void persistAuxDataToDurableStore('customTokens', cleanTokens);
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: cleanTokens }));
    }
  } catch {}
}

function trimArrayInlineImagesIfOversized<T extends Record<string, any>>(arr: T[], maxBytes: number = 850_000): T[] {
  try {
    if (JSON.stringify(arr).length <= maxBytes) return arr;
    return arr.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const copy: Record<string, any> = { ...item };
      if (typeof copy.logoUrl === 'string' && copy.logoUrl.startsWith('data:image')) copy.logoUrl = '';
      if (typeof copy.bannerImageUrl === 'string' && copy.bannerImageUrl.startsWith('data:image')) copy.bannerImageUrl = '';
      if (typeof copy.icon === 'string' && copy.icon.startsWith('data:image')) copy.icon = '';
      return copy as T;
    });
  } catch {
    return arr;
  }
}

export function isCloudGlobalWriteReady(): boolean {
  return canAttemptDirectFirestoreWrite(getAdminFirestoreDb());
}

let lastAtomicSaveError: string | null = null;
let lastAtomicCloudSynced = true;
let lastCloudSyncedAt = 0;

export function getLastAtomicSaveError(): string | null {
  return lastAtomicSaveError;
}

function setLastAtomicSaveError(msg: string | null): void {
  lastAtomicSaveError = msg;
}

export function getLastAtomicCloudSynced(): boolean {
  return lastAtomicCloudSynced;
}

export function getLastCloudSyncedAt(): number {
  return lastCloudSyncedAt;
}

function setLastAtomicCloudSynced(synced: boolean, syncedAt?: number): void {
  lastAtomicCloudSynced = synced;
  if (synced) {
    lastCloudSyncedAt = syncedAt || Date.now();
  }
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('baserocky-cloud-sync-status', {
          detail: { cloudSynced: synced, syncedAt: lastCloudSyncedAt }
        })
      );
    } catch {}
  }
}

/**
 * Notify Express backend (primary authoritative persistence + immediate Firestore sync)
 * and broadcast locally. Returns detailed server + Firestore sync status.
 */
async function syncServerAndLocalDetailed(
  patch: Partial<GlobalDeveloperControlPayload> & Record<string, any>,
  nowTs: number
): Promise<{ ok: boolean; firestoreSynced: boolean; authDenied?: boolean; data?: any; errorDetail?: string }> {
  let serverSaved = false;
  let firestoreSynced = false;
  let authDenied = false;
  let errorDetail: string | undefined;
  let responseData: any = null;
  try {
    const cleanPatch = stripUndefinedDeep(patch);
    localStorage.setItem(STORAGE_DEV_TS_KEY, nowTs.toString());
    if (Array.isArray(cleanPatch.customFuturesPairs)) {
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, nowTs.toString());
      void persistAuxDataToDurableStore('customFuturesPairs', cleanPatch.customFuturesPairs);
    }
    if (Array.isArray(cleanPatch.customTokens)) {
      void persistAuxDataToDurableStore('customTokens', cleanPatch.customTokens);
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: { ...cleanPatch, updatedAt: nowTs } }));

    const res = await adminFetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cleanPatch, updatedAt: nowTs })
    });
    if (res.status === 401 || res.status === 403) {
      authDenied = true;
      errorDetail = res.status === 401
        ? 'Sesi Admin server berakhir (HTTP 401). Silakan masuk ulang PIN Developer.'
        : 'Akses ditolak server (HTTP 403).';
    } else {
      const parsedJson = await parseValidApiJson(res);
      if (parsedJson) {
        serverSaved = true;
        responseData = parsedJson;
        let ackTs: unknown = nowTs;
        if (responseData?.updatedAt) ackTs = responseData.updatedAt;
        if (responseData?.firestoreQuotaUntil) {
          syncServerFirestoreQuotaStatus(responseData.firestoreQuotaUntil);
        }
        firestoreSynced = responseData?.firestoreSynced !== false;
        syncMergedConfigArraysToLocal(responseData, Number(ackTs) || nowTs);
        markServerSyncAcknowledged(ackTs);
      } else {
        errorDetail = `Respons server tidak valid (HTTP ${res.status}).`;
      }
    }
  } catch (err: any) {
    errorDetail = err?.message || 'Gagal terhubung ke server backend.';
  }
  return { ok: serverSaved, firestoreSynced, authDenied, data: responseData, errorDetail };
}

async function syncServerAndLocal(
  patch: Partial<GlobalDeveloperControlPayload> & Record<string, any>,
  nowTs: number
): Promise<boolean> {
  const res = await syncServerAndLocalDetailed(patch, nowTs);
  return res.ok;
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
  customFuturesPairsReplaceAll?: boolean;
  deletedFuturesPairSymbols?: string[];
  deletedFuturesPairSymbolsReplaceAll?: boolean;
  customTokens?: Token[];
  customTokensReplaceAll?: boolean;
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
  if (Array.isArray(cleanPayload.customFuturesPairs) || Array.isArray(cleanPayload.deletedFuturesPairSymbols)) {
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
      void persistAuxDataToDurableStore('customFuturesPairs', cleanPayload.customFuturesPairs);
    }
    if (Array.isArray(cleanPayload.customTokens)) {
      const tokensJson = JSON.stringify(cleanPayload.customTokens);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, tokensJson);
      localStorage.setItem('baserocky_custom_tokens', tokensJson);
      void persistAuxDataToDurableStore('customTokens', cleanPayload.customTokens);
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
  if (Array.isArray(cleanPayload.customFuturesPairs)) {
    requestBody.customFuturesPairs = cleanPayload.customFuturesPairs;
    if (cleanPayload.customFuturesPairsReplaceAll) {
      requestBody.customFuturesPairsReplaceAll = true;
    }
  }
  if (Array.isArray(cleanPayload.deletedFuturesPairSymbols)) {
    requestBody.deletedFuturesPairSymbols = cleanPayload.deletedFuturesPairSymbols;
    if (cleanPayload.deletedFuturesPairSymbolsReplaceAll) {
      requestBody.deletedFuturesPairSymbolsReplaceAll = true;
    }
  }
  if (Array.isArray(cleanPayload.customTokens)) {
    requestBody.customTokens = cleanPayload.customTokens;
    if (cleanPayload.customTokensReplaceAll) {
      requestBody.customTokensReplaceAll = true;
    }
  }

  let serverSaved = false;
  let firestoreSynced = false;
  let authDenied = false;
  let effectivePairs = cleanPayload.customFuturesPairs;
  let effectiveTokens = cleanPayload.customTokens;
  setLastAtomicSaveError(null);
  try {
    const res = await adminFetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });
    if (res.status === 401 || res.status === 403) {
      authDenied = true;
      setLastAtomicSaveError(
        res.status === 401
          ? 'Sesi Admin server berakhir (HTTP 401). Tutup panel dan login ulang Sandi Pengembang.'
          : 'Akses ditolak server (HTTP 403). Periksa asal/origin koneksi server.'
      );
    } else {
      const resJson = await parseValidApiJson(res);
      if (resJson) {
        serverSaved = true;
        let ackTs: unknown = nowTs;
        if (resJson?.updatedAt) ackTs = resJson.updatedAt;
        if (resJson?.firestoreQuotaUntil) {
          syncServerFirestoreQuotaStatus(resJson.firestoreQuotaUntil);
        }
        firestoreSynced = resJson?.firestoreSynced !== false;
        if (Array.isArray(resJson?.customFuturesPairs)) {
          effectivePairs = resJson.customFuturesPairs;
        }
        if (Array.isArray(resJson?.customTokens)) {
          effectiveTokens = resJson.customTokens;
        }
        syncMergedConfigArraysToLocal(resJson, Number(ackTs) || nowTs);
        markServerSyncAcknowledged(ackTs);
      } else {
        setLastAtomicSaveError(`Server mengembalikan respons tidak valid (HTTP ${res.status}).`);
      }
    }
  } catch (err: any) {
    setLastAtomicSaveError(
      err?.message && err.message !== 'Failed to fetch'
        ? `Gagal menghubungi server: ${err.message}`
        : 'Gagal menghubungi server backend (/api/admin/config). Periksa koneksi internet atau URL server.'
    );
  }

  const canWriteCloudDirect = canAttemptDirectFirestoreWrite(db);
  if (authDenied && !canWriteCloudDirect) {
    setLastAtomicCloudSynced(false);
    return false;
  }

  if (serverSaved && firestoreSynced) {
    setLastAtomicCloudSynced(true, nowTs);
    return true;
  }
  if (!canWriteCloudDirect) {
    setLastAtomicCloudSynced(false);
    return serverSaved;
  }

  let activePath = 'system_config';
  try {
    const batch = writeBatch(db);
    let hasDomainWrites = false;
    const safePairs = Array.isArray(effectivePairs) ? trimArrayInlineImagesIfOversized(effectivePairs) : undefined;
    const safeTokens = Array.isArray(effectiveTokens) ? trimArrayInlineImagesIfOversized(effectiveTokens) : undefined;

    if (normalizedOverrides) {
      activePath = 'system_config/price_overrides';
      hasDomainWrites = true;
      batch.set(
        doc(db, 'system_config', 'price_overrides'),
        stripUndefinedDeep({ overrides: normalizedOverrides, updatedAt: nowTs }),
        { merge: !cleanPayload.priceOverridesReplaceAll }
      );
    }
    if (cleanPayload.futuresMarketConfig) {
      activePath = 'system_config/futures_market_config';
      hasDomainWrites = true;
      batch.set(
        doc(db, 'system_config', 'futures_market_config'),
        stripUndefinedDeep({ futuresMarketConfig: cleanPayload.futuresMarketConfig, updatedAt: nowTs })
      );
    }
    if (cleanPayload.stockMarketConfig) {
      activePath = 'system_config/stock_market_config';
      hasDomainWrites = true;
      batch.set(
        doc(db, 'system_config', 'stock_market_config'),
        stripUndefinedDeep({ stockMarketConfig: cleanPayload.stockMarketConfig, updatedAt: nowTs })
      );
    }
    if (Array.isArray(safePairs)) {
      activePath = 'system_config/futures_pairs';
      hasDomainWrites = true;
      const localDelSyms = readLocalDeletedFuturesPairsList();
      batch.set(
        doc(db, 'system_config', 'futures_pairs'),
        stripUndefinedDeep({ pairs: safePairs, deletedSymbols: localDelSyms, updatedAt: nowTs })
      );
    }
    if (Array.isArray(safeTokens)) {
      activePath = 'system_config/custom_tokens';
      hasDomainWrites = true;
      batch.set(
        doc(db, 'system_config', 'custom_tokens'),
        stripUndefinedDeep({ tokens: safeTokens, updatedAt: nowTs })
      );
    }
    if (hasDomainWrites) {
      await batch.commit();
    }

    // Update & scrub legacy forbidden keys on developer_control outside the primary domain batch
    const localDelForDev = Array.isArray(safePairs) ? readLocalDeletedFuturesPairsList() : undefined;
    await safeSyncCleanDeveloperControlDoc(
      db,
      stripUndefinedDeep({
        ...(normalizedOverrides ? { priceOverrides: normalizedOverrides } : {}),
        ...(cleanPayload.futuresMarketConfig ? { futuresMarketConfig: cleanPayload.futuresMarketConfig } : {}),
        ...(cleanPayload.stockMarketConfig ? { stockMarketConfig: cleanPayload.stockMarketConfig } : {}),
        ...(Array.isArray(safePairs) ? { customFuturesPairs: safePairs, deletedFuturesPairSymbols: localDelForDev } : {}),
        ...(Array.isArray(safeTokens) ? { customTokens: safeTokens } : {}),
        sectionTimestamps,
        updatedAt: nowTs
      }),
      nowTs
    ).catch((devErr) => {
      if (isFirestoreQuotaError(devErr)) {
        markFirestoreQuotaExhausted();
      } else {
        console.warn('[atomicSaveMarketPriceControl] Clean developer_control mirror sync warning:', devErr);
      }
    });

    setLastAtomicCloudSynced(true, nowTs);
    return true;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      setLastAtomicCloudSynced(false);
      return serverSaved;
    }
    setLastAtomicCloudSynced(false);
    if (serverSaved) return true;
    handleFirestoreError(err, OperationType.WRITE, activePath);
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

  const syncRes = await syncServerAndLocalDetailed({ systemFeatures: curFeatures }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return curFeatures;
  }

  try {
    const featRef = doc(db, 'system_config', 'system_features');

    const updatedFeatures = await runTransaction(db, async (transaction) => {
      const featSnap = await transaction.get(featRef);

      let currentFeatures: SystemFeatureFlags = { ...DEFAULT_SYSTEM_FEATURES };
      if (featSnap.exists()) {
        const data = featSnap.data();
        const existing = (data.features || data) as Partial<SystemFeatureFlags>;
        currentFeatures = { ...currentFeatures, ...existing };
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
          updatedAt: nowTs
        })
      );

      return nextFeatures;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      {
        systemFeatures: updatedFeatures,
        sectionTimestamps: { systemFeatures: nowTs },
        updatedAt: nowTs
      },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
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

  const syncRes = await syncServerAndLocalDetailed({ systemFeatures: merged }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return merged;
  }

  try {
    const featRef = doc(db, 'system_config', 'system_features');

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

      tx.set(featRef, stripUndefinedDeep({ features: nextMerged, updatedAt: nowTs }));

      return nextMerged;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      {
        systemFeatures: result,
        sectionTimestamps: { systemFeatures: nowTs },
        updatedAt: nowTs
      },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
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

  const syncRes = await syncServerAndLocalDetailed({ qrisConfig }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return qrisConfig;
  }

  try {
    const qrisRef = doc(db, 'system_config', 'qris');
    const batch = writeBatch(db);
    batch.set(qrisRef, stripUndefinedDeep({ ...qrisConfig, updatedAt: nowTs }));
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      {
        qrisConfig,
        sectionTimestamps: { qrisConfig: nowTs },
        updatedAt: nowTs
      },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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
  let nextLocalPairs = localPairs.filter(p => (p.symbol || '').toUpperCase().trim() !== cleanPairSym);
  nextLocalPairs.unshift(cleanPair);

  try {
    const json = JSON.stringify(nextLocalPairs);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
    localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    void persistAuxDataToDurableStore('customFuturesPairs', nextLocalPairs);
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: nextLocalPairs }));
  } catch {}

  let serverSaved = false;
  let firestoreSynced = false;
  let authDenied = false;
  let serverErrMsg = '';
  setLastAtomicSaveError(null);
  try {
    const res = await adminFetch('/api/admin/futures-pairs/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pair: cleanPair })
    });
    if (res.status === 401 || res.status === 403) {
      authDenied = true;
      serverErrMsg = res.status === 401
        ? 'Sesi Admin server berakhir (HTTP 401). Tutup panel dan login ulang Sandi Pengembang.'
        : 'Akses ditolak server (HTTP 403).';
      setLastAtomicSaveError(serverErrMsg);
    } else {
      const resJson = await parseValidApiJson(res);
      if (resJson) {
        serverSaved = true;
        firestoreSynced = resJson?.firestoreSynced !== false;
        if (resJson?.firestoreQuotaUntil) {
          syncServerFirestoreQuotaStatus(resJson.firestoreQuotaUntil);
        }
        if (Array.isArray(resJson?.pairs)) {
          nextLocalPairs = stripUndefinedDeep(resJson.pairs);
          syncMergedConfigArraysToLocal(resJson, Number(resJson?.updatedAt) || nowTs);
        }
        markServerSyncAcknowledged(resJson?.updatedAt || nowTs);
      } else {
        serverErrMsg = `Server gagal menyimpan pair (HTTP ${res.status}).`;
        setLastAtomicSaveError(serverErrMsg);
      }
    }
  } catch (e: any) {
    serverErrMsg = e?.message || 'Gagal menghubungi server backend (/api/admin/futures-pairs/upsert).';
    setLastAtomicSaveError(serverErrMsg);
  }

  const canWriteCloud = canAttemptDirectFirestoreWrite(db);
  if (serverSaved && firestoreSynced) {
    setLastAtomicCloudSynced(true, nowTs);
    return nextLocalPairs;
  }
  if (serverSaved && !canWriteCloud) {
    setLastAtomicCloudSynced(false);
    return nextLocalPairs;
  }

  if (!serverSaved && !canWriteCloud) {
    setLastAtomicCloudSynced(false);
    throw new Error(serverErrMsg || 'Gagal menyimpan pair baru ke server. Pastikan sesi Admin aktif.');
  }

  try {
    const pairsRef = doc(db!, 'system_config', 'futures_pairs');
    const cleanPairBase = cleanPairSym.replace('/USDT', '');
    const dropDeleted = new Set([cleanPairSym, cleanPairBase, `${cleanPairBase}/USDT`]);

    const txOut = await runTransaction(db!, async (tx) => {
      const snap = await tx.get(pairsRef);
      let currentPairs: FuturesMarketPair[] = [];
      let currentDeleted: string[] = readLocalDeletedFuturesPairsList();

      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.pairs)) currentPairs = d.pairs;
        if (Array.isArray(d.deletedSymbols)) {
          currentDeleted = Array.from(
            new Set([...currentDeleted, ...d.deletedSymbols.map((s: any) => String(s || '').toUpperCase().trim())].filter(Boolean))
          );
        }
      }

      const nextDeleted = currentDeleted.filter((s) => !dropDeleted.has(String(s || '').toUpperCase().trim()));
      const deletedSet = new Set(nextDeleted);
      const isSymDeleted = (p: FuturesMarketPair) => {
        const sym = (p?.symbol || '').toUpperCase().trim();
        const base = (p?.baseSymbol || '').toUpperCase().trim();
        const withoutUsdt = sym.replace('/USDT', '');
        return deletedSet.has(sym) || deletedSet.has(base) || deletedSet.has(withoutUsdt) || deletedSet.has(`${base}/USDT`);
      };

      const map = new Map<string, FuturesMarketPair>();
      currentPairs.forEach(p => {
        const cleaned = stripUndefinedDeep(p);
        const sym = (cleaned?.symbol || '').toUpperCase().trim();
        if (sym && !isSymDeleted(cleaned)) map.set(sym, cleaned);
      });
      nextLocalPairs.forEach(lp => {
        const sym = (lp?.symbol || '').toUpperCase().trim();
        if (sym && !map.has(sym) && !isSymDeleted(lp)) {
          map.set(sym, lp);
        }
      });

      const filtered = Array.from(map.values()).filter(
        p => (p.symbol || '').toUpperCase().trim() !== cleanPairSym
      );
      filtered.unshift(cleanPair);
      const cleanResult = trimArrayInlineImagesIfOversized(stripUndefinedDeep(filtered));

      tx.set(pairsRef, { pairs: cleanResult, deletedSymbols: nextDeleted, updatedAt: nowTs });

      return { pairs: cleanResult, deletedSymbols: nextDeleted };
    });

    await safeSyncCleanDeveloperControlDoc(
      db!,
      {
        customFuturesPairs: txOut.pairs,
        deletedFuturesPairSymbols: txOut.deletedSymbols,
        sectionTimestamps: { customFuturesPairs: nowTs },
        updatedAt: nowTs
      },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

    syncMergedConfigArraysToLocal(
      { customFuturesPairs: txOut.pairs, deletedFuturesPairSymbols: txOut.deletedSymbols },
      nowTs
    );
    setLastAtomicCloudSynced(true, nowTs);
    return txOut.pairs;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      setLastAtomicCloudSynced(false);
      if (serverSaved) return nextLocalPairs;
      throw new Error(serverErrMsg || 'Kuota tulis Firestore habis & server tidak merespons.');
    }
    setLastAtomicCloudSynced(false);
    if (serverSaved) return nextLocalPairs;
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
  let nextLocalPairs = stripUndefinedDeep(current.filter(p => !matchesTarget(p)));

  const updatedDeletedList = Array.from(
    new Set([...readLocalDeletedFuturesPairsList(), cleanSym, withoutUsdt, withUsdt].filter(Boolean))
  );

  try {
    localStorage.setItem('baserocky_deleted_futures_pairs_v1', JSON.stringify(updatedDeletedList));
    localStorage.setItem('baserocky_deleted_futures_pairs_ts_v1', String(nowTs));
    void persistAuxDataToDurableStore('deletedFuturesPairs', updatedDeletedList);

    const json = JSON.stringify(nextLocalPairs);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, json);
    localStorage.setItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY, json);
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    void persistAuxDataToDurableStore('customFuturesPairs', nextLocalPairs);
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: nextLocalPairs }));
  } catch {}

  let serverSaved = false;
  let firestoreSynced = false;
  let authDenied = false;
  let serverErrMsg = '';
  setLastAtomicSaveError(null);
  try {
    const delRes = await adminFetch('/api/futures/delete-pair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: cleanSym })
    });
    if (delRes.status === 401 || delRes.status === 403) {
      authDenied = true;
      serverErrMsg = delRes.status === 401
        ? 'Sesi Admin server berakhir (HTTP 401). Tutup panel dan login ulang Sandi Pengembang.'
        : 'Akses ditolak server (HTTP 403).';
      setLastAtomicSaveError(serverErrMsg);
    } else {
      const delJson = await parseValidApiJson(delRes);
      if (delJson) {
        serverSaved = true;
        firestoreSynced = delJson?.firestoreSynced !== false;
        if (Array.isArray(delJson?.pairs)) {
          nextLocalPairs = stripUndefinedDeep(delJson.pairs);
        }
        syncMergedConfigArraysToLocal(delJson, Number(delJson?.updatedAt) || nowTs);
        markServerSyncAcknowledged(delJson?.updatedAt || nowTs);
      } else {
        serverErrMsg = `Server gagal menghapus pair (HTTP ${delRes.status}).`;
        setLastAtomicSaveError(serverErrMsg);
      }
    }
  } catch (e: any) {
    serverErrMsg = e?.message || 'Gagal menghubungi server backend (/api/futures/delete-pair).';
    setLastAtomicSaveError(serverErrMsg);
  }

  if (!serverSaved && !authDenied) {
    const fallback = await syncServerAndLocalDetailed(
      {
        customFuturesPairs: nextLocalPairs,
        customFuturesPairsReplaceAll: true,
        deletedFuturesPairSymbols: updatedDeletedList
      },
      nowTs
    );
    serverSaved = fallback.ok;
    firestoreSynced = fallback.firestoreSynced;
    if (fallback.authDenied) {
      authDenied = true;
    }
    if (!serverSaved && fallback.errorDetail) {
      serverErrMsg = fallback.errorDetail;
      setLastAtomicSaveError(serverErrMsg);
    }
  }

  const canWriteCloud = canAttemptDirectFirestoreWrite(db);
  if (serverSaved && firestoreSynced) {
    setLastAtomicCloudSynced(true, nowTs);
    return nextLocalPairs;
  }
  if (serverSaved && !canWriteCloud) {
    setLastAtomicCloudSynced(false);
    return nextLocalPairs;
  }

  if (!serverSaved && !canWriteCloud) {
    setLastAtomicCloudSynced(false);
    throw new Error(serverErrMsg || 'Gagal menghapus pair secara permanen di server. Pastikan sesi Admin aktif.');
  }

  try {
    const pairsRef = doc(db!, 'system_config', 'futures_pairs');

    const txOut = await runTransaction(db!, async (tx) => {
      const snap = await tx.get(pairsRef);
      let currentPairs: FuturesMarketPair[] = [];
      let currentDeleted: string[] = [...updatedDeletedList];

      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.pairs)) currentPairs = d.pairs;
        if (Array.isArray(d.deletedSymbols)) {
          currentDeleted = Array.from(
            new Set([...currentDeleted, ...d.deletedSymbols.map((s: any) => String(s || '').toUpperCase().trim())].filter(Boolean))
          );
        }
      }

      const deletedSet = new Set(currentDeleted);
      const filtered = trimArrayInlineImagesIfOversized(
        stripUndefinedDeep(
          currentPairs.filter((p) => {
            if (matchesTarget(p)) return false;
            const sym = (p?.symbol || '').toUpperCase().trim();
            const base = (p?.baseSymbol || '').toUpperCase().trim();
            return !deletedSet.has(sym) && !deletedSet.has(base) && !deletedSet.has(`${base}/USDT`);
          })
        )
      );

      tx.set(pairsRef, { pairs: filtered, deletedSymbols: currentDeleted, updatedAt: nowTs });

      return { pairs: filtered, deletedSymbols: currentDeleted };
    });

    await safeSyncCleanDeveloperControlDoc(
      db!,
      {
        customFuturesPairs: txOut.pairs,
        deletedFuturesPairSymbols: txOut.deletedSymbols,
        sectionTimestamps: { customFuturesPairs: nowTs },
        updatedAt: nowTs
      },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

    syncMergedConfigArraysToLocal(
      { customFuturesPairs: txOut.pairs, deletedFuturesPairSymbols: txOut.deletedSymbols },
      nowTs
    );
    setLastAtomicCloudSynced(true, nowTs);
    return txOut.pairs;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      setLastAtomicCloudSynced(false);
      if (serverSaved) return nextLocalPairs;
      throw new Error(serverErrMsg || 'Kuota tulis Firestore habis & server tidak merespons.');
    }
    setLastAtomicCloudSynced(false);
    if (serverSaved) return nextLocalPairs;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * 5B. ATOMIC RESTORE DEFAULT FUTURES PAIRS
 */
export async function atomicRestoreDefaultFuturesPairs(): Promise<FuturesMarketPair[]> {
  const db = getAdminFirestoreDb();
  const nowTs = Date.now();
  const path = 'system_config/futures_pairs';

  let currentPairs: FuturesMarketPair[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY) || localStorage.getItem(STORAGE_FUTURES_PAIRS_LOCAL_KEY);
    if (raw) currentPairs = JSON.parse(raw);
  } catch {}

  try {
    localStorage.removeItem('baserocky_deleted_futures_pairs_v1');
    localStorage.setItem('baserocky_deleted_futures_pairs_ts_v1', String(nowTs));
    localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
    void persistAuxDataToDurableStore('deletedFuturesPairs', []);
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: currentPairs }));
  } catch {}

  let serverSaved = false;
  let firestoreSynced = false;
  let serverErrMsg = '';
  setLastAtomicSaveError(null);
  try {
    const res = await adminFetch('/api/admin/futures-pairs/restore-defaults', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (res.status === 401 || res.status === 403) {
      serverErrMsg = res.status === 401
        ? 'Sesi Admin server berakhir (HTTP 401). Tutup panel dan login ulang Sandi Pengembang.'
        : 'Akses ditolak server (HTTP 403).';
      setLastAtomicSaveError(serverErrMsg);
    } else {
      const json = await parseValidApiJson(res);
      if (json) {
        serverSaved = true;
        firestoreSynced = json?.firestoreSynced !== false;
        if (Array.isArray(json?.pairs)) {
          currentPairs = stripUndefinedDeep(json.pairs);
        }
        syncMergedConfigArraysToLocal(json, Number(json?.updatedAt) || nowTs);
        markServerSyncAcknowledged(json?.updatedAt || nowTs);
      } else {
        serverErrMsg = `Server gagal memulihkan koin bawaan (HTTP ${res.status}).`;
        setLastAtomicSaveError(serverErrMsg);
      }
    }
  } catch (e: any) {
    serverErrMsg = e?.message || 'Gagal menghubungi server backend (/api/admin/futures-pairs/restore-defaults).';
    setLastAtomicSaveError(serverErrMsg);
  }

  const canWriteCloud = canAttemptDirectFirestoreWrite(db);
  if (serverSaved && firestoreSynced) {
    setLastAtomicCloudSynced(true, nowTs);
    return currentPairs;
  }
  if (serverSaved && !canWriteCloud) {
    setLastAtomicCloudSynced(false);
    return currentPairs;
  }

  if (!serverSaved && !canWriteCloud) {
    setLastAtomicCloudSynced(false);
    throw new Error(serverErrMsg || 'Gagal memulihkan koin bawaan di server. Pastikan sesi Admin aktif.');
  }

  try {
    const pairsRef = doc(db!, 'system_config', 'futures_pairs');
    const resultPairs = await runTransaction(db!, async (tx) => {
      const snap = await tx.get(pairsRef);
      let cloudPairs: FuturesMarketPair[] = currentPairs;
      if (snap.exists() && Array.isArray(snap.data()?.pairs)) {
        cloudPairs = snap.data()!.pairs;
      }
      const cleanResult = trimArrayInlineImagesIfOversized(stripUndefinedDeep(cloudPairs));
      tx.set(pairsRef, { pairs: cleanResult, deletedSymbols: [], updatedAt: nowTs });
      return cleanResult;
    });

    await safeSyncCleanDeveloperControlDoc(
      db!,
      {
        customFuturesPairs: resultPairs,
        deletedFuturesPairSymbols: [],
        sectionTimestamps: { customFuturesPairs: nowTs },
        updatedAt: nowTs
      },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

    syncMergedConfigArraysToLocal({ customFuturesPairs: resultPairs, deletedFuturesPairSymbols: [] }, nowTs);
    setLastAtomicCloudSynced(true, nowTs);
    return resultPairs;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      setLastAtomicCloudSynced(false);
      if (serverSaved) return currentPairs;
      throw new Error(serverErrMsg || 'Kuota tulis Firestore habis & server tidak merespons.');
    }
    setLastAtomicCloudSynced(false);
    if (serverSaved) return currentPairs;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Push authoritative server/local market catalog, deletions, tokens & price configs to Cloud Firestore.
 * Called automatically on verified Google Admin sign-in or via "Sync Cloud" in Admin Panel.
 */
export async function syncCurrentCatalogToCloudFirestore(): Promise<{
  ok: boolean;
  pairsCount: number;
  deletedCount: number;
  error?: string;
}> {
  const db = getAdminFirestoreDb();
  if (!db) {
    return { ok: false, pairsCount: 0, deletedCount: 0, error: 'Firestore belum aktif.' };
  }
  if (isFirestoreWritePaused()) {
    return { ok: false, pairsCount: 0, deletedCount: 0, error: 'Kuota tulis harian Firestore sedang penuh hingga besok.' };
  }
  if (!isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return { ok: false, pairsCount: 0, deletedCount: 0, error: 'Login Google Admin (defibonk@gmail.com) diperlukan untuk Sync Global.' };
  }

  const nowTs = Date.now();
  let serverData: any = null;
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = controller ? setTimeout(() => controller.abort(), 3500) : null;
    const res = await adminFetch(`/api/config?_t=${nowTs}`, {
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    }).finally(() => {
      if (tid) clearTimeout(tid);
    });
    serverData = await parseValidApiJson(res);
  } catch {}

  const readJson = <T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };
  const readNum = (key: string): number => {
    try {
      const n = Number(localStorage.getItem(key) || 0);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  };

  // Resolve authoritative deletedSymbols + customFuturesPairs between server disk & local browser
  const localPairs: FuturesMarketPair[] = readJson(
    STORAGE_CUSTOM_FUTURES_PAIRS_KEY,
    readJson(STORAGE_FUTURES_PAIRS_LOCAL_KEY, [])
  );
  const localDeleted = readLocalDeletedFuturesPairsList();
  const localDeletedTs = readNum('baserocky_deleted_futures_pairs_ts_v1');
  const localPairsTs = readNum(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY);

  const serverPairs: FuturesMarketPair[] = Array.isArray(serverData?.customFuturesPairs) ? serverData.customFuturesPairs : [];
  const serverDeletedRaw: string[] = Array.isArray(serverData?.deletedFuturesPairSymbols) ? serverData.deletedFuturesPairSymbols : [];
  const serverPairsTs = Number(serverData?.sectionTimestamps?.customFuturesPairs || serverData?.updatedAt || 0);

  const normalizeDel = (arr: string[]) => {
    const s = new Set<string>();
    arr.forEach((raw) => {
      const clean = String(raw || '').toUpperCase().trim();
      if (!clean) return;
      const base = clean.replace('/USDT', '');
      s.add(clean);
      s.add(base);
      s.add(`${base}/USDT`);
    });
    return s;
  };

  let finalDeletedSet: Set<string>;
  if (localDeletedTs > serverPairsTs) {
    finalDeletedSet = normalizeDel(localDeleted);
  } else if (serverPairsTs > localDeletedTs && Array.isArray(serverData?.deletedFuturesPairSymbols)) {
    finalDeletedSet = normalizeDel(serverDeletedRaw);
  } else {
    finalDeletedSet = normalizeDel([...localDeleted, ...serverDeletedRaw]);
  }
  const finalDeletedList = Array.from(finalDeletedSet);

  const isDeletedPair = (p: FuturesMarketPair) => {
    const sym = String(p?.symbol || '').toUpperCase().trim();
    const base = String(p?.baseSymbol || '').toUpperCase().trim();
    const withoutUsdt = sym.replace('/USDT', '');
    return finalDeletedSet.has(sym) || finalDeletedSet.has(base) || finalDeletedSet.has(withoutUsdt) || finalDeletedSet.has(`${base}/USDT`);
  };

  const pairMap = new Map<string, FuturesMarketPair>();
  const primaryPairs = serverPairsTs > localPairsTs ? serverPairs : localPairs;
  const secondaryPairs = serverPairsTs > localPairsTs ? localPairs : serverPairs;
  secondaryPairs.forEach((p) => {
    const clean = stripUndefinedDeep(p);
    const key = String(clean?.symbol || '').toUpperCase().trim();
    if (key && !isDeletedPair(clean)) pairMap.set(key, clean);
  });
  primaryPairs.forEach((p) => {
    const clean = stripUndefinedDeep(p);
    const key = String(clean?.symbol || '').toUpperCase().trim();
    if (key && !isDeletedPair(clean)) pairMap.set(key, clean);
  });

  const finalPairs = trimArrayInlineImagesIfOversized(
    Array.from(pairMap.values()).sort((a, b) => Number(b?.createdAt || 0) - Number(a?.createdAt || 0))
  );

  // Also grab latest tokens, priceOverrides, market configs
  const localTokens: Token[] = readJson(STORAGE_CUSTOM_TOKENS_KEY, []);
  const serverTokens: Token[] = Array.isArray(serverData?.customTokens) ? serverData.customTokens : [];
  const tokenMap = new Map<string, Token>();
  const tokKey = (t: Token) => `${(t.networkId || 'base-mainnet').toLowerCase()}_${(t.address || t.symbol || '').toLowerCase()}`;
  serverTokens.forEach((t) => tokenMap.set(tokKey(t), stripUndefinedDeep(t)));
  localTokens.forEach((t) => tokenMap.set(tokKey(t), stripUndefinedDeep(t)));
  const finalTokens = trimArrayInlineImagesIfOversized(Array.from(tokenMap.values()));

  const localPriceOverrides = readJson<Record<string, any>>(STORAGE_CUSTOM_PRICES_KEY, {});
  const serverPriceOverrides = (serverData?.priceOverrides && typeof serverData.priceOverrides === 'object')
    ? serverData.priceOverrides
    : {};
  const finalPriceOverrides: Record<string, any> = {};
  Object.entries({ ...serverPriceOverrides, ...localPriceOverrides }).forEach(([sym, val]: [string, any]) => {
    const cleanSym = String(sym || '').toUpperCase().trim();
    if (!cleanSym || !val || typeof val !== 'object') return;
    if (finalDeletedSet.has(cleanSym) || finalDeletedSet.has(`${cleanSym}/USDT`)) return;
    const isLocked = val.isLocked !== undefined ? Boolean(val.isLocked) : Boolean(val.isPriceLocked);
    finalPriceOverrides[cleanSym] = stripUndefinedDeep({
      priceUsd: typeof val.priceUsd === 'number' ? val.priceUsd : (Number(val.priceUsd) || 0),
      change24h: typeof val.change24h === 'number' ? val.change24h : (Number(val.change24h) || 0),
      isLocked,
      isPriceLocked: isLocked,
      updatedAt: Number(val.updatedAt || nowTs)
    });
  });

  const localFutCfg = readJson<FuturesMarketAdminConfig | null>(STORAGE_FUTURES_ADMIN_CONFIG_KEY, null);
  const serverFutCfg = (serverData?.futuresMarketConfig && typeof serverData.futuresMarketConfig === 'object')
    ? serverData.futuresMarketConfig
    : null;
  const finalFutCfg = Number(localFutCfg?.updatedAt || 0) >= Number(serverFutCfg?.updatedAt || 0)
    ? (localFutCfg || serverFutCfg)
    : (serverFutCfg || localFutCfg);

  const localStockCfg = readJson<StockMarketAdminConfig | null>(STORAGE_STOCK_ADMIN_CONFIG_KEY, null);
  const serverStockCfg = (serverData?.stockMarketConfig && typeof serverData.stockMarketConfig === 'object')
    ? serverData.stockMarketConfig
    : null;
  const finalStockCfg = Number(localStockCfg?.updatedAt || 0) >= Number(serverStockCfg?.updatedAt || 0)
    ? (localStockCfg || serverStockCfg)
    : (serverStockCfg || localStockCfg);

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'system_config', 'futures_pairs'),
      stripUndefinedDeep({ pairs: finalPairs, deletedSymbols: finalDeletedList, updatedAt: nowTs })
    );
    batch.set(
      doc(db, 'system_config', 'custom_tokens'),
      stripUndefinedDeep({ tokens: finalTokens, updatedAt: nowTs })
    );
    batch.set(
      doc(db, 'system_config', 'price_overrides'),
      stripUndefinedDeep({ overrides: finalPriceOverrides, updatedAt: nowTs })
    );
    if (finalFutCfg) {
      batch.set(
        doc(db, 'system_config', 'futures_market_config'),
        stripUndefinedDeep({ futuresMarketConfig: { ...finalFutCfg, updatedAt: nowTs }, updatedAt: nowTs })
      );
    }
    if (finalStockCfg) {
      batch.set(
        doc(db, 'system_config', 'stock_market_config'),
        stripUndefinedDeep({ stockMarketConfig: { ...finalStockCfg, updatedAt: nowTs }, updatedAt: nowTs })
      );
    }
    await batch.commit();

    const sectionTimestamps: Record<string, number> = {
      customFuturesPairs: nowTs,
      customTokens: nowTs,
      priceOverrides: nowTs,
      ...(finalFutCfg ? { futuresMarketConfig: nowTs } : {}),
      ...(finalStockCfg ? { stockMarketConfig: nowTs } : {})
    };

    await safeSyncCleanDeveloperControlDoc(
      db,
      stripUndefinedDeep({
        customFuturesPairs: finalPairs,
        deletedFuturesPairSymbols: finalDeletedList,
        customTokens: finalTokens,
        priceOverrides: finalPriceOverrides,
        ...(finalFutCfg ? { futuresMarketConfig: { ...finalFutCfg, updatedAt: nowTs } } : {}),
        ...(finalStockCfg ? { stockMarketConfig: { ...finalStockCfg, updatedAt: nowTs } } : {}),
        sectionTimestamps,
        updatedAt: nowTs
      }),
      nowTs
    );

    // Ensure local container server also matches the freshly published cloud catalog
    void adminFetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customFuturesPairs: finalPairs,
        customFuturesPairsReplaceAll: true,
        deletedFuturesPairSymbols: finalDeletedList,
        deletedFuturesPairSymbolsReplaceAll: true,
        customTokens: finalTokens,
        customTokensReplaceAll: true,
        priceOverrides: finalPriceOverrides,
        priceOverridesReplaceAll: true,
        ...(finalFutCfg ? { futuresMarketConfig: { ...finalFutCfg, updatedAt: nowTs } } : {}),
        ...(finalStockCfg ? { stockMarketConfig: { ...finalStockCfg, updatedAt: nowTs } } : {}),
        sectionTimestamps,
        updatedAt: nowTs
      })
    }).catch(() => {});

    syncMergedConfigArraysToLocal(
      {
        customFuturesPairs: finalPairs,
        deletedFuturesPairSymbols: finalDeletedList,
        customTokens: finalTokens
      },
      nowTs
    );
    try {
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(finalPriceOverrides));
    } catch {}
    markServerSyncAcknowledged(nowTs);
    setLastAtomicCloudSynced(true, nowTs);
    return { ok: true, pairsCount: finalPairs.length, deletedCount: finalDeletedList.length };
  } catch (err: any) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
    }
    setLastAtomicCloudSynced(false);
    return {
      ok: false,
      pairsCount: finalPairs.length,
      deletedCount: finalDeletedList.length,
      error: err?.message || 'Gagal menulis ke Cloud Firestore.'
    };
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

  const syncRes = await syncServerAndLocalDetailed(
    { presaleCampaigns: localList, activeCampaignId: makeActive ? campaign.id : undefined },
    nowTs
  );
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return localList;
  }

  try {
    const presaleRef = doc(db, 'system_config', 'presale_campaigns');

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

      const payload: any = { campaigns: trimArrayInlineImagesIfOversized(current), updatedAt: nowTs };
      if (makeActive) payload.activeCampaignId = campaign.id;

      tx.set(presaleRef, stripUndefinedDeep(payload));

      return current;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      stripUndefinedDeep({
        presaleCampaigns: trimArrayInlineImagesIfOversized(resultCampaigns),
        ...(makeActive ? { activeCampaignId: campaign.id } : {}),
        updatedAt: nowTs
      }),
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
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

  const syncRes = await syncServerAndLocalDetailed({ protocolFee }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return protocolFee;
  }

  try {
    const feeRef = doc(db, 'system_config', 'protocol_fee');
    const { ownerMasterPin: _omitPin, ...safeProtocolFee } = protocolFee as any;

    const batch = writeBatch(db);
    batch.set(feeRef, stripUndefinedDeep({ protocolFee: safeProtocolFee, fee: safeProtocolFee, updatedAt: nowTs }));
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      stripUndefinedDeep({ protocolFee: safeProtocolFee, updatedAt: nowTs }),
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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

  const syncRes = await syncServerAndLocalDetailed({ futuresConfig }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return futuresConfig;
  }

  try {
    const futRef = doc(db, 'system_config', 'futures_config');
    const batch = writeBatch(db);
    batch.set(futRef, stripUndefinedDeep({ futuresConfig, updatedAt: nowTs }));
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      stripUndefinedDeep({ futuresConfig, updatedAt: nowTs }),
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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

  const syncRes = await syncServerAndLocalDetailed({ tokenCreationFees: fees }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return fees;
  }

  try {
    const feeRef = doc(db, 'system_config', 'token_creation_fees');
    const batch = writeBatch(db);
    batch.set(feeRef, stripUndefinedDeep({ fees, tokenCreationFees: fees, updatedAt: nowTs }));
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      stripUndefinedDeep({ tokenCreationFees: fees, updatedAt: nowTs }),
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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

  const syncRes = await syncServerAndLocalDetailed(cleanPayload, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return;
  }

  try {
    const batch = writeBatch(db);
    let hasDedicatedWrites = false;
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

    if (cleanPayload.systemFeatures) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'system_features'), { features: cleanPayload.systemFeatures, updatedAt: nowTs });
    }
    if (cleanPayload.qrisConfig) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'qris'), { ...cleanPayload.qrisConfig, updatedAt: nowTs });
    }
    if (cleanPayload.protocolFee) {
      hasDedicatedWrites = true;
      const { ownerMasterPin: _omitPin, ...safeFee } = cleanPayload.protocolFee as any;
      batch.set(doc(db, 'system_config', 'protocol_fee'), { protocolFee: safeFee, fee: safeFee, updatedAt: nowTs });
    }
    if (cleanPayload.futuresConfig) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'futures_config'), { futuresConfig: cleanPayload.futuresConfig, updatedAt: nowTs });
    }
    if (cleanPayload.customFuturesPairs) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'futures_pairs'), { pairs: trimArrayInlineImagesIfOversized(cleanPayload.customFuturesPairs), updatedAt: nowTs });
    }
    if (cleanPayload.presaleCampaigns) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'presale_campaigns'), {
        campaigns: trimArrayInlineImagesIfOversized(cleanPayload.presaleCampaigns),
        ...(cleanPayload.activeCampaignId ? { activeCampaignId: cleanPayload.activeCampaignId } : {}),
        updatedAt: nowTs
      });
    }
    if (cleanPayload.tokenCreationFees) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'token_creation_fees'), { fees: cleanPayload.tokenCreationFees, updatedAt: nowTs });
    }
    if (cleanPayload.earnConfig) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'earn_config'), { earnConfig: cleanPayload.earnConfig, updatedAt: nowTs });
    }
    if (cleanPayload.loanConfig) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'loan_config'), { loanConfig: cleanPayload.loanConfig, updatedAt: nowTs });
    }
    if (cleanPayload.stockMarketConfig) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'stock_market_config'), { stockMarketConfig: cleanPayload.stockMarketConfig, updatedAt: nowTs });
    }
    if (cleanPayload.futuresMarketConfig) {
      hasDedicatedWrites = true;
      batch.set(doc(db, 'system_config', 'futures_market_config'), { futuresMarketConfig: cleanPayload.futuresMarketConfig, updatedAt: nowTs });
    }

    if (hasDedicatedWrites) {
      await batch.commit();
    }

    const safeDevPayload = sanitizePublicDeveloperControlPayload({ ...cleanPayload, sectionTimestamps: secTs, updatedAt: nowTs }, nowTs);
    await safeSyncCleanDeveloperControlDoc(db, stripUndefinedDeep(safeDevPayload), nowTs);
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
  const cleanToken = stripUndefinedDeep(token);

  let current: Token[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY) || localStorage.getItem('baserocky_custom_tokens');
    if (raw) current = JSON.parse(raw);
  } catch {}
  const targetNet = (cleanToken.networkId || 'base-mainnet').toLowerCase();
  const targetKey = (cleanToken.address || cleanToken.symbol || '').toLowerCase();
  const filtered = current.filter(
    t => !(((t.address || t.symbol || '').toLowerCase() === targetKey) && ((t.networkId || 'base-mainnet').toLowerCase() === targetNet))
  );
  let nextLocal = [...filtered, cleanToken];

  try {
    const json = JSON.stringify(nextLocal);
    localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
    localStorage.setItem('baserocky_custom_tokens', json);
    void persistAuxDataToDurableStore('customTokens', nextLocal);
    window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: nextLocal }));
  } catch {}

  let serverSaved = false;
  let firestoreSynced = false;
  let authDenied = false;
  try {
    const res = await adminFetch('/api/custom-tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cleanToken)
    });
    if (res.status === 401 || res.status === 403) {
      authDenied = true;
    } else {
      const resJson = await parseValidApiJson(res);
      if (resJson) {
        serverSaved = true;
        firestoreSynced = resJson?.firestoreSynced !== false;
        if (Array.isArray(resJson?.allTokens)) {
          nextLocal = stripUndefinedDeep(resJson.allTokens);
          syncMergedConfigArraysToLocal(resJson, nowTs);
        }
        markServerSyncAcknowledged(nowTs);
      }
    }
  } catch {}

  if ((serverSaved && firestoreSynced) || authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return nextLocal;
  }

  try {
    const tokensRef = doc(db, 'system_config', 'custom_tokens');

    const resultTokens = await runTransaction(db, async (tx) => {
      const snap = await tx.get(tokensRef);
      let cloudCurrent: Token[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.tokens)) cloudCurrent = d.tokens;
      }
      const cloudFiltered = cloudCurrent.filter(
        t => !(((t.address || t.symbol || '').toLowerCase() === targetKey) && ((t.networkId || 'base-mainnet').toLowerCase() === targetNet))
      );
      const next = trimArrayInlineImagesIfOversized(stripUndefinedDeep([...cloudFiltered, cleanToken]));

      tx.set(tokensRef, { tokens: next, updatedAt: nowTs });

      return next;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      { customTokens: resultTokens, sectionTimestamps: { customTokens: nowTs }, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

    try {
      const json = JSON.stringify(resultTokens);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
      localStorage.setItem('baserocky_custom_tokens', json);
      void persistAuxDataToDurableStore('customTokens', resultTokens);
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: resultTokens }));
    } catch {}
    return resultTokens;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocal;
    }
    if (serverSaved) return nextLocal;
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
  const targetAddr = (address || '').toLowerCase();
  const targetNet = (networkId || 'base-mainnet').toLowerCase();

  let current: Token[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_TOKENS_KEY) || localStorage.getItem('baserocky_custom_tokens');
    if (raw) current = JSON.parse(raw);
  } catch {}
  let nextLocal = current.filter(
    t => !((t.address || '').toLowerCase() === targetAddr && (targetNet === 'all' || (t.networkId || 'base-mainnet').toLowerCase() === targetNet))
  );

  try {
    const json = JSON.stringify(nextLocal);
    localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
    localStorage.setItem('baserocky_custom_tokens', json);
    void persistAuxDataToDurableStore('customTokens', nextLocal);
    window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: nextLocal }));
  } catch {}

  let serverSaved = false;
  let firestoreSynced = false;
  let authDenied = false;
  try {
    const res = await adminFetch(
      `/api/custom-tokens/${encodeURIComponent(address)}?networkId=${encodeURIComponent(networkId || 'all')}`,
      { method: 'DELETE', keepalive: true }
    );
    if (res.status === 401 || res.status === 403) {
      authDenied = true;
    } else {
      const resJson = await parseValidApiJson(res);
      if (resJson) {
        serverSaved = true;
        firestoreSynced = resJson?.firestoreSynced !== false;
        if (Array.isArray(resJson?.tokens)) {
          nextLocal = stripUndefinedDeep(resJson.tokens);
          syncMergedConfigArraysToLocal({ customTokens: nextLocal }, nowTs);
        }
        markServerSyncAcknowledged(nowTs);
      }
    }
  } catch {}

  if (!serverSaved && !authDenied) {
    const fallback = await syncServerAndLocalDetailed(
      { customTokens: nextLocal, customTokensReplaceAll: true },
      nowTs
    );
    serverSaved = fallback.ok;
    firestoreSynced = fallback.firestoreSynced;
    if (fallback.authDenied) authDenied = true;
  }

  if ((serverSaved && firestoreSynced) || authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return nextLocal;
  }

  try {
    const tokensRef = doc(db, 'system_config', 'custom_tokens');

    const resultTokens = await runTransaction(db, async (tx) => {
      const snap = await tx.get(tokensRef);
      let cloudCurrent: Token[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.tokens)) cloudCurrent = d.tokens;
      }
      const next = trimArrayInlineImagesIfOversized(
        stripUndefinedDeep(
          cloudCurrent.filter(
            t => !((t.address || '').toLowerCase() === targetAddr && (targetNet === 'all' || (t.networkId || 'base-mainnet').toLowerCase() === targetNet))
          )
        )
      );

      tx.set(tokensRef, { tokens: next, updatedAt: nowTs });

      return next;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      { customTokens: resultTokens, sectionTimestamps: { customTokens: nowTs }, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

    try {
      const json = JSON.stringify(resultTokens);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, json);
      localStorage.setItem('baserocky_custom_tokens', json);
      void persistAuxDataToDurableStore('customTokens', resultTokens);
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: resultTokens }));
    } catch {}
    return resultTokens;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
      return nextLocal;
    }
    if (serverSaved) return nextLocal;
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

  const syncRes = await syncServerAndLocalDetailed({ presaleCampaigns: nextLocal }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return nextLocal;
  }

  try {
    const presaleRef = doc(db, 'system_config', 'presale_campaigns');

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(presaleRef);
      let cloudCurrent: PresaleCampaign[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.campaigns)) cloudCurrent = d.campaigns;
      }
      const next = trimArrayInlineImagesIfOversized(stripUndefinedDeep(cloudCurrent.filter(c => c.id !== id)));
      tx.set(presaleRef, { campaigns: next, updatedAt: nowTs });
      return next;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      { presaleCampaigns: result, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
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

  const syncRes = await syncServerAndLocalDetailed({ customDApps: nextLocal }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return nextLocal;
  }

  try {
    const dappsRef = doc(db, 'system_config', 'dapps');

    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(dappsRef);
      let cloudCurrent: any[] = [];
      if (snap.exists()) {
        const d = snap.data();
        if (Array.isArray(d.dapps)) cloudCurrent = d.dapps;
      }
      const cloudFiltered = cloudCurrent.filter(d => d.id !== dapp.id);
      const next = trimArrayInlineImagesIfOversized(stripUndefinedDeep([...cloudFiltered, dapp]));
      tx.set(dappsRef, { dapps: next, updatedAt: nowTs });
      return next;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      { customDApps: result, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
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
  let authDenied = false;
  try {
    const res = await adminFetch('/api/prices/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ overrides: normalized, replaceAll })
    });
    if (res.status === 401 || res.status === 403) {
      authDenied = true;
    } else {
      const data = await parseValidApiJson(res);
      if (data) {
        serverSaved = true;
        let ackTs: unknown = nowTs;
        if (data?.updatedAt) ackTs = data.updatedAt;
        const srvMap = data?.overrides || data?.priceOverrides;
        if (srvMap && typeof srvMap === 'object') {
          finalMap = srvMap;
        }
        markServerSyncAcknowledged(ackTs);
      }
    }
  } catch {}

  try {
    localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(finalMap));
    if (!serverSaved && !authDenied) {
      localStorage.setItem(STORAGE_DEV_TS_KEY, String(nowTs));
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: { priceOverrides: finalMap, updatedAt: nowTs } }));
  } catch {}

  if (serverSaved || authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return finalMap;
  }

  const syncRes = await syncServerAndLocalDetailed({ priceOverrides: finalMap }, nowTs);
  if (syncRes.ok || syncRes.authDenied) {
    return finalMap;
  }

  try {
    const poRef = doc(db, 'system_config', 'price_overrides');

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
      tx.set(poRef, stripUndefinedDeep({ overrides: mergedMap, updatedAt: nowTs }));
      return mergedMap;
    });

    await safeSyncCleanDeveloperControlDoc(
      db,
      stripUndefinedDeep({ priceOverrides: resultMap, sectionTimestamps: { priceOverrides: nowTs }, updatedAt: nowTs }),
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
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
  let authDenied = false;
  try {
    const res = await adminFetch('/api/admin/earn/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ earnConfig: cleanCfg }),
      keepalive: true
    });
    if (res.status === 401 || res.status === 403) authDenied = true;
    else if (await parseValidApiJson(res)) serverSaved = true;
  } catch {}

  if (authDenied) {
    return cleanCfg;
  }

  const syncRes = await syncServerAndLocalDetailed({ earnConfig: cleanCfg }, nowTs);
  if (serverSaved || syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return cleanCfg;
  }

  try {
    const ecRef = doc(db, 'system_config', 'earn_config');
    const batch = writeBatch(db);
    batch.set(ecRef, { earnConfig: cleanCfg, updatedAt: nowTs });
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      { earnConfig: cleanCfg, sectionTimestamps: { earnConfig: nowTs }, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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
  let authDenied = false;
  try {
    const res = await adminFetch('/api/admin/loan/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loanConfig: cleanCfg }),
      keepalive: true
    });
    if (res.status === 401 || res.status === 403) authDenied = true;
    else if (await parseValidApiJson(res)) serverSaved = true;
  } catch {}

  if (authDenied) {
    return cleanCfg;
  }

  const syncRes = await syncServerAndLocalDetailed({ loanConfig: cleanCfg }, nowTs);
  if (serverSaved || syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return cleanCfg;
  }

  try {
    const lcRef = doc(db, 'system_config', 'loan_config');
    const batch = writeBatch(db);
    batch.set(lcRef, { loanConfig: cleanCfg, updatedAt: nowTs });
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      { loanConfig: cleanCfg, sectionTimestamps: { loanConfig: nowTs }, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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

  const syncRes = await syncServerAndLocalDetailed({ stockMarketConfig: cleanCfg }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return cleanCfg;
  }

  try {
    const smRef = doc(db, 'system_config', 'stock_market_config');
    const batch = writeBatch(db);
    batch.set(smRef, { stockMarketConfig: cleanCfg, updatedAt: nowTs });
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      { stockMarketConfig: cleanCfg, sectionTimestamps: { stockMarketConfig: nowTs }, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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

  const syncRes = await syncServerAndLocalDetailed({ futuresMarketConfig: cleanCfg }, nowTs);
  if (syncRes.ok || syncRes.authDenied || !canAttemptDirectFirestoreWrite(db)) {
    return cleanCfg;
  }

  try {
    const fmRef = doc(db, 'system_config', 'futures_market_config');
    const batch = writeBatch(db);
    batch.set(fmRef, { futuresMarketConfig: cleanCfg, updatedAt: nowTs });
    await batch.commit();

    await safeSyncCleanDeveloperControlDoc(
      db,
      { futuresMarketConfig: cleanCfg, sectionTimestamps: { futuresMarketConfig: nowTs }, updatedAt: nowTs },
      nowTs
    ).catch((e) => {
      if (isFirestoreQuotaError(e)) markFirestoreQuotaExhausted();
    });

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
  restoreDefaultFuturesPairsAtomic?: () => Promise<FuturesMarketPair[]>;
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
