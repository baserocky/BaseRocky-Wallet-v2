import { doc, onSnapshot, setDoc, getDoc, deleteField, type Firestore } from 'firebase/firestore';
import {
  QRISMerchantConfig,
  ProtocolFeeConfig,
  FuturesConfig,
  PresaleCampaign,
  DAppItem,
  Token,
  SystemFeatureFlags,
  DEFAULT_SYSTEM_FEATURES,
  BotDevFeeConfig,
  FuturesMarketPair,
  BuyOrderRecord,
  WithdrawalOrderRecord,
  SlotEngineConfig,
  CustomerSupportConfig,
  SupportTicket,
  EarnGlobalConfig,
  EarnStakePosition,
  LoanGlobalConfig,
  LoanPositionRecord,
  StockMarketAdminConfig,
  FuturesMarketAdminConfig,
  PulseIndexConfig,
  LimboConfig,
  PlinkoConfig,
  ChickenConfig,
  KenoConfig,
  UserGameRtpOverride
} from '../types';
import { safeSavePresaleCampaignsToStorage } from './imageCompressor';
import { applyServerPriceOverrides, syncFuturesPairLocks } from './liveMarket';
import { applyStockMarketAdminConfig } from './stockMarketService';
import { applyFuturesMarketAdminConfig } from './futuresMarketControlService';
import {
  mergeIncomingOffChainIdrLedger,
  resolveOffChainIdrAddressVariants,
  type OffChainIdrLedgerMap
} from './offChainIdrService';
import {
  PULSE_INDEX_CONFIG_STORAGE_KEY,
  PULSE_INDEX_CONFIG_UPDATED_EVENT,
  normalizePulseIndexConfig,
  USER_RTP_OVERRIDES_STORAGE_KEY,
  USER_RTP_OVERRIDES_UPDATED_EVENT,
  normalizeUserRtpOverridesMap
} from './pulseIndexService';
import {
  LIMBO_CONFIG_STORAGE_KEY,
  LIMBO_CONFIG_UPDATED_EVENT,
  normalizeLimboConfig
} from './limboService';
import {
  PLINKO_CONFIG_STORAGE_KEY,
  PLINKO_CONFIG_UPDATED_EVENT,
  normalizePlinkoConfig
} from './plinkoService';
import {
  CHICKEN_CONFIG_STORAGE_KEY,
  CHICKEN_CONFIG_UPDATED_EVENT,
  normalizeChickenConfig
} from './chickenService';
import {
  KENO_CONFIG_STORAGE_KEY,
  KENO_CONFIG_UPDATED_EVENT,
  normalizeKenoConfig
} from './kenoService';
import {
  SLOT_ENGINE_CONFIG_STORAGE_KEY,
  SLOT_ENGINE_CONFIG_UPDATED_EVENT,
  normalizeSlotEngineConfig
} from './slotEngineService';
import { persistAuxDataToDurableStore } from './vaultPersistence';
import { adminFetch, apiFetch, isAdminSessionActiveSync, parseValidApiJson } from './adminAuthService';
import {
  applyBalanceResetEpochIfNewer,
  getIncomingBalanceAssetMetaTs,
  mergeServerBalanceMeta,
  shouldAcceptIncomingBalanceEntry
} from './gameWalletBridge';
import {
  firebaseAuth,
  firestoreDb as db,
  isVerifiedAdminFirebaseUser,
  subscribeFirebaseAuth,
  OperationType,
  handleFirestoreError,
  testConnection
} from './firebaseClient';

if (typeof window !== 'undefined') {
  void testConnection();
}

const FORBIDDEN_PUBLIC_DEV_CONTROL_KEYS = new Set([
  'masterDeveloperPin',
  'adminPasscodeHash',
  'accountBalances',
  'depositOrders',
  'withdrawalOrders',
  'supportTickets',
  'earnPositions',
  'loanPositions',
  'userRtpOverrides'
]);

const PUBLIC_DEV_CONTROL_PRIORITY_KEYS = [
  'updatedAt',
  'sectionTimestamps',
  'hideDeveloperMode',
  'activeCampaignId',
  'systemFeatures',
  'qrisConfig',
  'protocolFee',
  'futuresConfig',
  'futuresMarketConfig',
  'stockMarketConfig',
  'pulseIndexConfig',
  'limboConfig',
  'plinkoConfig',
  'chickenConfig',
  'kenoConfig',
  'slotEngineConfig',
  'priceOverrides',
  'customFuturesPairs',
  'customTokens',
  'presaleCampaigns',
  'customDApps',
  'botDevFeeConfig',
  'tokenCreationFees',
  'earnConfig',
  'loanConfig',
  'supportConfig',
  'aiGuardianConfig',
  'referralIdrConfig',
  'deletedFuturesPairSymbols',
  'lastUpdatedBy'
];

function stripPublicUnsafeValues<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripPublicUnsafeValues(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, any> = {};
    Object.entries(input as Record<string, any>).forEach(([k, v]) => {
      if (k.length >= 4 && k.startsWith('__') && k.endsWith('__')) return;
      if (v !== undefined && !(typeof v === 'number' && !Number.isFinite(v))) {
        out[k] = stripPublicUnsafeValues(v);
      }
    });
    return out as T;
  }
  return input;
}

export function sanitizePublicDeveloperControlPayload<T extends Record<string, any>>(
  input: T,
  fallbackNowTs?: number
): Partial<T> {
  const out: Record<string, any> = {};
  const rawObj = input && typeof input === 'object' ? input : {};
  Object.entries(rawObj).forEach(([key, val]) => {
    if (FORBIDDEN_PUBLIC_DEV_CONTROL_KEYS.has(key)) return;
    if (key.length >= 4 && key.startsWith('__') && key.endsWith('__')) return;
    if (val === undefined || (typeof val === 'number' && !Number.isFinite(val))) return;
    if (key === 'protocolFee' && val && typeof val === 'object') {
      const { ownerMasterPin: _omitPin, ...safeFee } = val as Record<string, any>;
      out[key] = stripPublicUnsafeValues(safeFee);
      return;
    }
    out[key] = stripPublicUnsafeValues(val);
  });

  const resolvedTs =
    typeof out.updatedAt === 'number' && Number.isFinite(out.updatedAt) && out.updatedAt > 0
      ? out.updatedAt
      : (fallbackNowTs || Date.now());
  out.updatedAt = resolvedTs;

  const keys = Object.keys(out);
  if (keys.length > 40) {
    const trimmed: Record<string, any> = {};
    PUBLIC_DEV_CONTROL_PRIORITY_KEYS.forEach((pk) => {
      if (pk in out && Object.keys(trimmed).length < 40) {
        trimmed[pk] = out[pk];
      }
    });
    keys.forEach((k) => {
      if (!(k in trimmed) && Object.keys(trimmed).length < 40) {
        trimmed[k] = out[k];
      }
    });
    return trimmed as Partial<T>;
  }
  return out as Partial<T>;
}

function fitDeveloperControlDocWithinLimit(docData: Record<string, any>): Record<string, any> {
  const estimateSize = (obj: Record<string, any>) => {
    try {
      return JSON.stringify(obj).length;
    } catch {
      return 0;
    }
  };

  if (estimateSize(docData) <= 800_000) return docData;

  const slimDoc: Record<string, any> = { ...docData };
  const stripInlineImages = (arr: any[]) =>
    arr.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const copy = { ...item };
      if (typeof copy.logoUrl === 'string' && copy.logoUrl.startsWith('data:image')) copy.logoUrl = '';
      if (typeof copy.bannerImageUrl === 'string' && copy.bannerImageUrl.startsWith('data:image')) copy.bannerImageUrl = '';
      if (typeof copy.icon === 'string' && copy.icon.startsWith('data:image')) copy.icon = '';
      return copy;
    });

  (['customTokens', 'customFuturesPairs', 'presaleCampaigns', 'campaigns', 'customDApps'] as const).forEach((k) => {
    if (Array.isArray(slimDoc[k])) {
      slimDoc[k] = stripInlineImages(slimDoc[k]);
    }
  });

  if (estimateSize(slimDoc) <= 800_000) return slimDoc;

  // Bulky arrays already reside in their dedicated collection docs (custom_tokens, futures_pairs, presale_campaigns, dapps)
  (['customTokens', 'customFuturesPairs', 'presaleCampaigns', 'campaigns', 'customDApps'] as const).forEach((k) => {
    if (estimateSize(slimDoc) > 800_000 && k in slimDoc) {
      delete slimDoc[k];
    }
  });
  return slimDoc;
}

/**
 * Cleanly writes `system_config/developer_control` WITHOUT `{ merge: true }`
 * after merging existing allowed public fields and scrubbing any legacy forbidden keys.
 * Prevents Firestore `7 PERMISSION_DENIED` on `{ merge: true }` when legacy documents
 * contain old private/secret fields or exceed 40 keys.
 */
export async function safeSyncCleanDeveloperControlDoc(
  firestore: Firestore,
  patch: Record<string, any>,
  nowTs: number = Date.now()
): Promise<void> {
  const devDocRef = doc(firestore, 'system_config', 'developer_control');
  let existingData: Record<string, any> = {};
  try {
    const snap = await getDoc(devDocRef);
    if (snap.exists()) {
      existingData = (snap.data() || {}) as Record<string, any>;
    }
  } catch {
    // Proceed with incoming clean patch if read fails transiently
  }

  const sanitizedExisting = sanitizePublicDeveloperControlPayload(existingData, nowTs);
  const sanitizedPatch = sanitizePublicDeveloperControlPayload(patch, nowTs);
  const mergedSectionTs = {
    ...((sanitizedExisting.sectionTimestamps && typeof sanitizedExisting.sectionTimestamps === 'object')
      ? sanitizedExisting.sectionTimestamps
      : {}),
    ...((sanitizedPatch.sectionTimestamps && typeof sanitizedPatch.sectionTimestamps === 'object')
      ? sanitizedPatch.sectionTimestamps
      : {})
  };

  const mergedDoc = sanitizePublicDeveloperControlPayload(
    {
      ...sanitizedExisting,
      ...sanitizedPatch,
      ...(Object.keys(mergedSectionTs).length > 0 ? { sectionTimestamps: mergedSectionTs } : {}),
      updatedAt: nowTs
    },
    nowTs
  );
  const finalDoc = fitDeveloperControlDocWithinLimit(mergedDoc);
  await setDoc(devDocRef, finalDoc);
}

function isGenericAccountBalanceKey(key?: string): boolean {
  const k = String(key || '').trim().toLowerCase();
  if (!k) return true;
  return (
    /^acc_\d+(_\d+)?$/i.test(k) ||
    /^account[-_]?\d+$/i.test(k) ||
    k === 'default_account' ||
    k === 'guest' ||
    k === 'undefined' ||
    k === 'null'
  );
}

function isProtectedRealSource(src?: string): boolean {
  const s = String(src || '').trim().toLowerCase();
  return (
    s === 'admin_inject' ||
    s === 'manual_adjust' ||
    s === 'gateway_qris' ||
    s === 'deposit_approve' ||
    s === 'loan_disburse' ||
    s === 'referral_bonus' ||
    s === 'onchain' ||
    s === 'rpc_sync' ||
    s === 'solana_rpc' ||
    s === 'withdraw_reject' ||
    s === 'gateway_withdraw'
  );
}

function isFakeLegacyBalanceValue(
  upperSym: string,
  valStr: string,
  normNet?: string,
  lastSource?: string
): boolean {
  if (isProtectedRealSource(lastSource)) return false;
  const num = parseFloat(String(valStr ?? '0').replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return false;
  const net = String(normNet || '').trim().toLowerCase();
  if (upperSym === 'BROCK' && num === 50000) return true;
  if (upperSym === 'ETH' && num === 0.5) return true;
  if (upperSym === 'BNB' && num === 0.5) return true;
  if (upperSym === 'USDC' && (num === 50 || num === 64412 || (net === 'solana' && num === 150))) return true;
  if (upperSym === 'USDT' && (num === 25 || num === 180000)) return true;
  if (upperSym === 'SOL' && num === 2.5) return true;
  return false;
}

function normalizeSyncNetworkId(raw: any): string {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || s === 'all') return 'base-mainnet';
  if (s === 'eth' || s === 'eth-mainnet' || s === 'ethereum' || s === 'ethereum-mainnet' || s === 'ethereum mainnet' || s === 'erc20' || s === '1' || s === 'mainnet') return 'ethereum';
  if (s === 'base' || s === 'base-chain') return 'base-mainnet';
  if (s === 'bsc' || s === 'bnb') return 'bsc';
  if (s === 'polygon' || s === 'matic' || s === 'pol') return 'polygon';
  if (s === 'arbitrum' || s === 'arb') return 'arbitrum';
  if (s === 'optimism' || s === 'op') return 'optimism';
  if (s === 'avalanche' || s === 'avax') return 'avalanche';
  if (s === 'sol' || s === 'solana') return 'solana';
  return s;
}

function getIncomingMetaRecord(
  incomingBalanceMeta: Record<string, any> | null | undefined,
  accKey: string,
  netKey: string,
  upperSym: string
): { updatedAt: number; lastSource?: string } | null {
  if (!incomingBalanceMeta || typeof incomingBalanceMeta !== 'object') return null;
  const lowerAcc = String(accKey || '').trim().toLowerCase();
  const normNet = normalizeSyncNetworkId(netKey);
  const rawNetLower = String(netKey || '').trim().toLowerCase();
  const accEntry = incomingBalanceMeta[lowerAcc] || incomingBalanceMeta[accKey];
  if (!accEntry || typeof accEntry !== 'object') return null;
  const netEntry = accEntry[normNet] || accEntry[netKey] || (rawNetLower ? accEntry[rawNetLower] : undefined);
  if (!netEntry || typeof netEntry !== 'object') return null;
  const rec = netEntry[upperSym] ?? netEntry[upperSym.toLowerCase()];
  if (!rec) return null;
  const ts = typeof rec === 'number' ? rec : Number((rec as any)?.updatedAt || 0);
  const src = typeof rec === 'object' && typeof (rec as any)?.lastSource === 'string' ? (rec as any).lastSource : undefined;
  return { updatedAt: Number.isFinite(ts) && ts > 0 ? ts : 0, ...(src ? { lastSource: src } : {}) };
}

function sanitizeAndMergeAccountBalances(
  current: any,
  incoming: any,
  incomingUpdatedAt?: number,
  incomingBalanceMeta?: Record<string, any> | null
): Record<string, any> {
  const out: Record<string, any> = {};
  const acceptedMeta: Record<string, any> = {};
  const applySource = (src: any, checkIncomingProtection: boolean) => {
    if (!src || typeof src !== 'object') return;
    Object.entries(src).forEach(([accKey, netMap]) => {
      if (isGenericAccountBalanceKey(accKey) || !netMap || typeof netMap !== 'object') return;
      Object.entries(netMap as Record<string, any>).forEach(([netKey, tokMap]) => {
        if (String(netKey || '').toLowerCase() === 'all' || !tokMap || typeof tokMap !== 'object') return;
        const normNet = normalizeSyncNetworkId(netKey);
        const entries = Object.entries(tokMap as Record<string, any>).sort(([a], [b]) => {
          const aUpper = a === a.toUpperCase() ? 0 : 1;
          const bUpper = b === b.toUpperCase() ? 0 : 1;
          return bUpper - aUpper; // lowercase first so exact uppercase overwrites
        });
        entries.forEach(([sym, bal]) => {
          const upperSym = String(sym || '').toUpperCase().trim();
          const valStr = String(bal);
          const metaRec = checkIncomingProtection
            ? getIncomingMetaRecord(incomingBalanceMeta, accKey, normNet, upperSym)
            : null;
          if (!upperSym || isFakeLegacyBalanceValue(upperSym, valStr, normNet, metaRec?.lastSource)) return;
          if (checkIncomingProtection) {
            const incAssetTs = metaRec?.updatedAt || getIncomingBalanceAssetMetaTs(incomingBalanceMeta, accKey, normNet, upperSym);
            if (metaRec?.lastSource === 'admin_purge') {
              const lowerAcc = accKey.trim().toLowerCase();
              if (!acceptedMeta[lowerAcc]) acceptedMeta[lowerAcc] = {};
              if (!acceptedMeta[lowerAcc][normNet]) acceptedMeta[lowerAcc][normNet] = {};
              acceptedMeta[lowerAcc][normNet][upperSym] = { updatedAt: incAssetTs || Date.now(), lastSource: 'admin_purge' };
              if (out[accKey]?.[netKey]?.[upperSym] !== undefined) {
                delete out[accKey][netKey][upperSym];
              }
              return;
            }
            if (!shouldAcceptIncomingBalanceEntry(accKey, normNet, upperSym, incAssetTs, incomingUpdatedAt)) {
              return;
            }
            if (incAssetTs > 0) {
              const lowerAcc = accKey.trim().toLowerCase();
              if (!acceptedMeta[lowerAcc]) acceptedMeta[lowerAcc] = {};
              if (!acceptedMeta[lowerAcc][normNet]) acceptedMeta[lowerAcc][normNet] = {};
              acceptedMeta[lowerAcc][normNet][upperSym] = {
                updatedAt: incAssetTs,
                ...(metaRec?.lastSource ? { lastSource: metaRec.lastSource } : {})
              };
            }
          }
          if (!out[accKey]) out[accKey] = {};
          if (!out[accKey][netKey]) out[accKey][netKey] = {};
          Object.keys(out[accKey][netKey]).forEach(existingSym => {
            if (existingSym !== upperSym && existingSym.toUpperCase() === upperSym) {
              delete out[accKey][netKey][existingSym];
            }
          });
          out[accKey][netKey][upperSym] = valStr;
        });
      });
    });
  };
  applySource(current, false);
  applySource(incoming, true);
  if (Object.keys(acceptedMeta).length > 0) {
    mergeServerBalanceMeta(acceptedMeta);
  }
  return out;
}

export interface GlobalDeveloperControlPayload {
  systemFeatures?: SystemFeatureFlags;
  qrisConfig?: QRISMerchantConfig;
  protocolFee?: ProtocolFeeConfig;
  futuresConfig?: FuturesConfig;
  hideDeveloperMode?: boolean;
  priceOverrides?: Record<string, { priceUsd: number; change24h: number }>;
  presaleCampaigns?: PresaleCampaign[];
  activeCampaignId?: string;
  customTokens?: Token[];
  customDApps?: DAppItem[];
  botDevFeeConfig?: BotDevFeeConfig;
  customFuturesPairs?: FuturesMarketPair[];
  deletedFuturesPairSymbols?: string[];
  deletedFuturesPairSymbolsReplaceAll?: boolean;
  depositOrders?: BuyOrderRecord[];
  withdrawalOrders?: WithdrawalOrderRecord[];
  accountBalances?: Record<string, any>;
  offChainIdr?: OffChainIdrLedgerMap;
  balanceMeta?: Record<string, any>;
  balanceResetEpoch?: number;
  tokenCreationFees?: Record<string, any>;
  slotEngineConfig?: SlotEngineConfig;
  supportConfig?: CustomerSupportConfig;
  supportTickets?: SupportTicket[];
  earnConfig?: EarnGlobalConfig;
  earnPositions?: EarnStakePosition[];
  loanConfig?: LoanGlobalConfig;
  loanPositions?: LoanPositionRecord[];
  stockMarketConfig?: StockMarketAdminConfig;
  futuresMarketConfig?: FuturesMarketAdminConfig;
  pulseIndexConfig?: PulseIndexConfig;
  limboConfig?: LimboConfig;
  plinkoConfig?: PlinkoConfig;
  chickenConfig?: ChickenConfig;
  kenoConfig?: KenoConfig;
  userRtpOverrides?: Record<string, UserGameRtpOverride>;
  aiGuardianConfig?: any;
  referralIdrConfig?: any;
  updatedAt?: number;
  lastUpdatedBy?: string;
}

const STORAGE_SETTINGS_KEY = 'baserocky_settings_v2';
const STORAGE_SYSTEM_FEATURES_KEY = 'baserocky_system_features_v1';
const STORAGE_QRIS_KEY = 'baserocky_qris_config_v2';
const STORAGE_PROTOCOL_FEE_KEY = 'baserocky_protocol_fee_v1';
const STORAGE_FUTURES_CONFIG_KEY = 'baserocky_futures_config_v2';
const STORAGE_CUSTOM_PRICES_KEY = 'baserocky_custom_token_prices';
const STORAGE_PRESALE_CAMPAIGNS_KEY = 'baserocky_presale_campaigns_v2';
export const STORAGE_ACTIVE_PRESALE_ID_KEY = 'baserocky_active_presale_campaign_id';
const STORAGE_CUSTOM_DAPPS_KEY = 'baserocky_custom_dapps';
const STORAGE_CUSTOM_TOKENS_KEY = 'baserocky_custom_tokens_v2';
const STORAGE_BOT_DEV_FEE_KEY = 'baserocky_bot_dev_fee_v1';
const STORAGE_CUSTOM_FUTURES_PAIRS_KEY = 'baserocky_custom_futures_pairs_v1';
const STORAGE_BUY_ORDERS_KEY = 'baserocky_buy_orders';
const STORAGE_WITHDRAW_ORDERS_KEY = 'baserocky_withdraw_orders';
const STORAGE_BALANCES_KEY = 'baserocky_balances_v2';
export const STORAGE_TOKEN_CREATION_FEES_KEY = 'baserocky_token_creation_fees_v1';
export const TOKEN_CREATION_FEES_UPDATED_EVENT = 'token_creation_fees_updated';
const STORAGE_SUPPORT_CONFIG_KEY = 'tapdex_customer_support_config_v2';
const STORAGE_SUPPORT_TICKETS_KEY = 'tapdex_customer_support_tickets_v2';
const STORAGE_EARN_CONFIG_KEY = 'baserocky_earn_config_v1';
const STORAGE_EARN_POSITIONS_KEY = 'baserocky_earn_positions_v1';
const STORAGE_LOAN_CONFIG_KEY = 'baserocky_loan_config_v1';
const STORAGE_LOAN_POSITIONS_KEY = 'baserocky_loan_positions_v1';
const STORAGE_STOCK_ADMIN_CONFIG_KEY = 'baserocky_stock_market_admin_config_v1';
const STORAGE_FUTURES_ADMIN_CONFIG_KEY = 'baserocky_futures_market_admin_config_v1';
const STORAGE_PULSE_INDEX_CONFIG_KEY = PULSE_INDEX_CONFIG_STORAGE_KEY;
const STORAGE_USER_RTP_OVERRIDES_KEY = USER_RTP_OVERRIDES_STORAGE_KEY;

// Robust JSON parser that handles balanced braces and ignores corrupted trailing text from LiteSpeed/cPanel
export const robustJsonParse = (raw: string): any => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    let depth = 0;
    let inString = false;
    let escape = false;
    let startIdx = -1;
    for (let i = 0; i < trimmed.length; i++) {
      const char = trimmed[i];
      if (escape) { escape = false; continue; }
      if (char === '\\') { escape = true; continue; }
      if (char === '"' && !escape) { inString = !inString; continue; }
      if (!inString) {
        if (char === '{' || char === '[') {
          if (depth === 0) startIdx = i;
          depth++;
        } else if (char === '}' || char === ']') {
          depth--;
          if (depth === 0 && startIdx !== -1) {
            const candidate = trimmed.substring(startIdx, i + 1);
            try {
              return JSON.parse(candidate);
            } catch {}
          }
        }
      }
    }
  }
  return null;
};

export const safeMergeWithdrawalOrders = (incoming: WithdrawalOrderRecord[], current: WithdrawalOrderRecord[] = []): WithdrawalOrderRecord[] => {
  const map = new Map<string, WithdrawalOrderRecord>();
  current.forEach(c => {
    const k = c.id || c.orderId;
    if (k) map.set(k, c);
  });
  const statusPriority: Record<string, number> = {
    'pending': 1,
    'processing': 2,
    'completed': 3,
    'failed': 3,
    'rejected': 3
  };
  incoming.forEach(inc => {
    const k = inc.id || inc.orderId;
    if (!k) return;
    const cur = map.get(k);
    if (!cur) {
      map.set(k, inc);
    } else {
      const curScore = statusPriority[cur.status] || 0;
      const incScore = statusPriority[inc.status] || 0;
      const higherOrder = incScore >= curScore ? { ...cur, ...inc } : { ...inc, ...cur };
      map.set(k, higherOrder);
    }
  });
  return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export const safeMergeDepositOrders = (incoming: BuyOrderRecord[], current: BuyOrderRecord[] = []): BuyOrderRecord[] => {
  const map = new Map<string, BuyOrderRecord>();
  current.forEach(c => {
    const k = c.id || c.orderId;
    if (k) map.set(k, c);
  });
  const statusPriority: Record<string, number> = {
    'pending': 1,
    'processing': 2,
    'completed': 3,
    'failed': 3,
    'rejected': 3
  };
  incoming.forEach(inc => {
    const k = inc.id || inc.orderId;
    if (!k) return;
    const cur = map.get(k);
    if (!cur) {
      map.set(k, inc);
    } else {
      const curScore = statusPriority[cur.status] || 0;
      const incScore = statusPriority[inc.status] || 0;
      const higherOrder = incScore >= curScore ? { ...cur, ...inc } : { ...inc, ...cur };
      map.set(k, higherOrder);
    }
  });
  return Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export const safeMergeSupportTickets = (incoming: SupportTicket[], current: SupportTicket[] = []): SupportTicket[] => {
  const map = new Map<string, SupportTicket>();
  const statusRank: Record<string, number> = {
    open: 1,
    in_progress: 2,
    resolved: 3,
    closed: 4
  };
  current.forEach((t) => {
    if (t?.id) map.set(t.id, t);
  });
  incoming.forEach((inc) => {
    if (!inc?.id) return;
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, inc);
      return;
    }
    const msgMap = new Map<string, any>();
    (Array.isArray(cur.messages) ? cur.messages : []).forEach((m) => {
      if (m?.id) msgMap.set(m.id, m);
    });
    (Array.isArray(inc.messages) ? inc.messages : []).forEach((m) => {
      if (m?.id) msgMap.set(m.id, m);
    });
    const mergedMessages = Array.from(msgMap.values()).sort((a, b) => Number(a?.timestamp || 0) - Number(b?.timestamp || 0));
    const curUpdated = Number(cur.updatedAt || 0);
    const incUpdated = Number(inc.updatedAt || 0);
    const newer = incUpdated >= curUpdated ? inc : cur;
    const older = incUpdated >= curUpdated ? cur : inc;
    const chosenStatus = (statusRank[newer.status] || 0) >= (statusRank[older.status] || 0) ? newer.status : older.status;
    map.set(inc.id, {
      ...older,
      ...newer,
      status: chosenStatus,
      messages: mergedMessages,
      updatedAt: Math.max(curUpdated, incUpdated, Number(mergedMessages[mergedMessages.length - 1]?.timestamp || 0))
    });
  });
  return Array.from(map.values()).sort((a, b) => Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0));
};

const STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY = 'baserocky_custom_futures_pairs_ts_v1';
const STORAGE_DELETED_FUTURES_PAIRS_KEY = 'baserocky_deleted_futures_pairs_v1';
const STORAGE_DELETED_FUTURES_PAIRS_TS_KEY = 'baserocky_deleted_futures_pairs_ts_v1';

const FIRESTORE_QUOTA_UNTIL_KEY = 'baserocky_firestore_quota_until_v1';
export const FIRESTORE_CONSOLE_UPGRADE_URL =
  'https://console.firebase.google.com/project/ai-studio-baserockywallet-ca9e1749-4981-4833-b281-65e87c03c072/firestore/databases/ai-studio-baserockywallet-ca9e1749-4981-4833-b281-65e87c03c072/data?openUpgradeDialog=true';
let lastQuotaWarnLogAt = 0;
const lastClientFirestoreHashes: Record<string, string> = {};

export const getNextFirestoreQuotaResetMs = (): number => {
  const now = new Date();
  let resetUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 8, 5, 0);
  if (resetUtc <= now.getTime() + 60 * 60 * 1000) {
    resetUtc += 24 * 60 * 60 * 1000;
  }
  return resetUtc;
};

export const isFirestoreQuotaError = (err: any): boolean => {
  if (!err) return false;
  const code = err?.code;
  const msg = String(err?.message || err || '');
  return (
    code === 'resource-exhausted' ||
    code === 8 ||
    /resource[_-]?exhausted|quota limit exceeded|free daily write units/i.test(msg)
  );
};

export const getFirestoreQuotaPausedUntil = (): number => {
  try {
    const until = Number(localStorage.getItem(FIRESTORE_QUOTA_UNTIL_KEY) || 0);
    return until > Date.now() ? until : 0;
  } catch {
    return 0;
  }
};

export const isFirestoreWritePaused = (): boolean => {
  return getFirestoreQuotaPausedUntil() > Date.now();
};

export const syncServerFirestoreQuotaStatus = (untilMs?: number): void => {
  try {
    const numUntil = Number(untilMs || 0);
    if (numUntil > Date.now()) {
      const current = getFirestoreQuotaPausedUntil();
      if (numUntil > current) {
        localStorage.setItem(FIRESTORE_QUOTA_UNTIL_KEY, String(numUntil));
        window.dispatchEvent(
          new CustomEvent('baserocky-firestore-quota-status', {
            detail: { paused: true, until: numUntil, consoleUrl: FIRESTORE_CONSOLE_UPGRADE_URL }
          })
        );
      }
    }
  } catch {}
};

export const markFirestoreQuotaExhausted = (customUntilMs?: number): void => {
  const until = customUntilMs && customUntilMs > Date.now() ? customUntilMs : getNextFirestoreQuotaResetMs();
  try {
    localStorage.setItem(FIRESTORE_QUOTA_UNTIL_KEY, String(until));
    window.dispatchEvent(
      new CustomEvent('baserocky-firestore-quota-status', {
        detail: { paused: true, until, consoleUrl: FIRESTORE_CONSOLE_UPGRADE_URL }
      })
    );
  } catch {}
  if (Date.now() - lastQuotaWarnLogAt > 300_000) {
    lastQuotaWarnLogAt = Date.now();
    console.warn('[Global Dev Sync] Firestore daily write quota exceeded; pausing cloud writes until tomorrow reset. Local & server persistence remain active.');
  }
};

const isReservedFirestoreKey = (k: string): boolean => {
  return k.length >= 4 && k.startsWith('__') && k.endsWith('__');
};

const stripUndefinedDeep = <T,>(input: T): T => {
  if (Array.isArray(input)) {
    return input.map(item => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, any> = {};
    Object.entries(input as Record<string, any>).forEach(([k, v]) => {
      if (isReservedFirestoreKey(k)) return;
      if (v !== undefined && !(typeof v === 'number' && !Number.isFinite(v))) {
        out[k] = stripUndefinedDeep(v);
      }
    });
    return out as T;
  }
  return input;
};

const LOCAL_EDIT_GUARD_WINDOW_MS = 120000; // 2-minute lock protects against stale background overwrite

const sanitizeSyncTimestamp = (ts: unknown): number => {
  const num = Number(ts || 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const maxAllowed = Date.now() + 3600_000;
  if (num > maxAllowed) {
    return Date.now();
  }
  return num;
};

const readClampedLocalTimestamp = (key: string): number => {
  try {
    const raw = Number(localStorage.getItem(key) || 0);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    const maxAllowed = Date.now() + 3600_000;
    if (raw > maxAllowed) {
      const clamped = Date.now();
      localStorage.setItem(key, String(clamped));
      return clamped;
    }
    return raw;
  } catch {
    return 0;
  }
};

export const subscribeToDeveloperControl = (
  onUpdate: (data: GlobalDeveloperControlPayload) => void
): (() => void) => {
  let unsubscribeFirestore = () => {};
  let unsubscribePresale = () => {};
  let unsubscribeDApps = () => {};
  let unsubscribeTokens = () => {};
  let unsubscribeBotConfig = () => {};
  let unsubscribeFuturesPairs = () => {};
  let unsubscribeDepositOrders = () => {};
  let unsubscribeWithdrawalOrders = () => {};
  let unsubscribeBalances = () => {};
  let unsubscribeQris = () => {};
  let unsubscribeSystemFeatures = () => {};
  let unsubscribeTokenFees = () => {};
  let unsubscribeProtocolFee = () => {};
  let unsubscribePriceOverrides = () => {};
  let unsubscribeFuturesConfig = () => {};
  let unsubscribeEarnConfig = () => {};
  let unsubscribeLoanConfig = () => {};
  let unsubscribeStockMarketConfig = () => {};
  let unsubscribeFuturesMarketConfig = () => {};
  let unsubscribePulseIndexConfig = () => {};
  let unsubscribeSupportConfig = () => {};
  let unsubscribeSupportTickets = () => {};
  let unsubscribeFirebaseAuthListener = () => {};

  // Monotonic helper: Safely discard stale incoming updates during unsaved local edits or strictly older snapshots
  const shouldDiscardIncomingUpdate = (incomingUpdatedAt: number | undefined): boolean => {
    const incTs = sanitizeSyncTimestamp(incomingUpdatedAt);
    const ackedTs = readClampedLocalTimestamp('baserocky_dev_control_acked_ts_v1');
    if (ackedTs > 0 && incTs > 0 && incTs < ackedTs) {
      return true;
    }
    const lastLocalDevChange = readClampedLocalTimestamp('baserocky_dev_control_local_timestamp_v1');
    const lastPresaleSave = readClampedLocalTimestamp('baserocky_presale_last_saved_timestamp');
    const effectiveLocalTs = Math.max(lastLocalDevChange, lastPresaleSave);
    if (!effectiveLocalTs) return false;
    const isRecentLocal = Date.now() - effectiveLocalTs < LOCAL_EDIT_GUARD_WINDOW_MS;
    if (!isRecentLocal) return false;
    if (incTs === 0 || incTs < effectiveLocalTs) {
      return true;
    }
    return false;
  };

  // Section-level hash cache so unchanged payloads never spam events or React state updates
  const sectionHashMap: Record<string, string> = {};
  const hasSectionChanged = (section: string, value: any): boolean => {
    try {
      const nextJson = JSON.stringify(value);
      if (sectionHashMap[section] === nextJson) return false;
      sectionHashMap[section] = nextJson;
      return true;
    } catch {
      return true;
    }
  };

  const setJsonIfChanged = (key: string, value: any): boolean => {
    try {
      const nextJson = JSON.stringify(value);
      if (localStorage.getItem(key) === nextJson) return false;
      localStorage.setItem(key, nextJson);
      return true;
    } catch {
      return false;
    }
  };

  // Monotonic guard for global game RTP configs so stale Firestore/static snapshots never revert newer admin RTP edits
  const applyIncomingGameConfig = <T extends { updatedAt?: number }>(
    storageKey: string,
    eventName: string,
    normalizeFn: (raw: any) => T,
    incomingRaw: any,
    explicitSectionTs?: number
  ): boolean => {
    if (!incomingRaw || typeof incomingRaw !== 'object') return false;
    const normalized = normalizeFn(incomingRaw);
    const incomingTs = sanitizeSyncTimestamp(normalized.updatedAt || explicitSectionTs || 0);
    let localTs = 0;
    try {
      const rawLocal = localStorage.getItem(storageKey);
      if (rawLocal) {
        const parsedLocal = JSON.parse(rawLocal);
        localTs = sanitizeSyncTimestamp(parsedLocal?.updatedAt || 0);
      }
    } catch {}
    const isClockSkewedLocal = localTs > Date.now() + 60_000;
    if (!isClockSkewedLocal && localTs > 0 && incomingTs > 0 && incomingTs < localTs) {
      return false;
    }
    if (!isClockSkewedLocal && localTs > 0 && incomingTs === 0) {
      return false;
    }
    if (setJsonIfChanged(storageKey, normalized)) {
      window.dispatchEvent(new CustomEvent(eventName, { detail: normalized }));
      return true;
    }
    return false;
  };

  // Authoritative monotonic guard + merge for customFuturesPairs & deletedSymbols so stale snapshots never delete newly listed coins or restore deleted ones
  const applyIncomingCustomFuturesPairs = (
    incomingPairs: FuturesMarketPair[] | undefined,
    incomingPairsTs: number,
    hasExplicitSectionTs: boolean,
    incomingDeletedSymbols?: string[],
    deletedIsAuthoritative: boolean = false
  ): FuturesMarketPair[] | undefined => {
    if (!Array.isArray(incomingPairs)) return undefined;

    const localPairsTs = readClampedLocalTimestamp(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY);
    const localDeletedTs = readClampedLocalTimestamp(STORAGE_DELETED_FUTURES_PAIRS_TS_KEY);
    const clampedIncomingPairsTs = sanitizeSyncTimestamp(incomingPairsTs);

    // If local timestamp is strictly newer than incoming, reject stale incoming snapshot
    if (localPairsTs > 0 && (clampedIncomingPairsTs === 0 || clampedIncomingPairsTs < localPairsTs)) {
      return undefined;
    }
    // If update came from monolithic developer_control WITHOUT an explicit customFuturesPairs sectionTimestamp
    // and we already have a local pairs timestamp, do not let unrelated developer_control writes overwrite pairs
    if (!hasExplicitSectionTs && localPairsTs > 0) {
      return undefined;
    }

    let deletedSet = new Set<string>();
    let prevDeletedJson = '';
    try {
      const rawDel = localStorage.getItem(STORAGE_DELETED_FUTURES_PAIRS_KEY);
      if (rawDel) {
        prevDeletedJson = rawDel;
        const parsed = JSON.parse(rawDel);
        if (Array.isArray(parsed)) {
          deletedSet = new Set(parsed.map((s: string) => String(s).toUpperCase().trim()).filter(Boolean));
        }
      }
    } catch {}

    let deletedChanged = false;
    if (Array.isArray(incomingDeletedSymbols)) {
      const normalizedIncoming = new Set<string>();
      incomingDeletedSymbols.forEach((rawSym: string) => {
        const clean = String(rawSym || '').toUpperCase().trim();
        if (!clean) return;
        const base = clean.replace('/USDT', '');
        normalizedIncoming.add(clean);
        normalizedIncoming.add(base);
        normalizedIncoming.add(`${base}/USDT`);
      });

      if (deletedIsAuthoritative && clampedIncomingPairsTs > 0 && clampedIncomingPairsTs > localDeletedTs) {
        deletedSet = normalizedIncoming;
        const nextDelArr = Array.from(deletedSet);
        const nextDelJson = JSON.stringify(nextDelArr);
        if (nextDelJson !== prevDeletedJson) {
          deletedChanged = true;
        }
        try {
          localStorage.setItem(STORAGE_DELETED_FUTURES_PAIRS_KEY, nextDelJson);
          localStorage.setItem(STORAGE_DELETED_FUTURES_PAIRS_TS_KEY, String(clampedIncomingPairsTs));
          void persistAuxDataToDurableStore('deletedFuturesPairs', nextDelArr);
        } catch {}
      } else if (
        normalizedIncoming.size > 0 &&
        (clampedIncomingPairsTs === 0 || localDeletedTs === 0 || clampedIncomingPairsTs >= localDeletedTs)
      ) {
        const beforeSize = deletedSet.size;
        normalizedIncoming.forEach((s) => deletedSet.add(s));
        if (deletedSet.size !== beforeSize) {
          deletedChanged = true;
          const nextDelArr = Array.from(deletedSet);
          try {
            localStorage.setItem(STORAGE_DELETED_FUTURES_PAIRS_KEY, JSON.stringify(nextDelArr));
            if (clampedIncomingPairsTs > localDeletedTs) {
              localStorage.setItem(STORAGE_DELETED_FUTURES_PAIRS_TS_KEY, String(clampedIncomingPairsTs));
            }
            void persistAuxDataToDurableStore('deletedFuturesPairs', nextDelArr);
          } catch {}
        }
      }
    }

    const isDeleted = (p: FuturesMarketPair) => {
      const sym = (p?.symbol || '').toUpperCase().trim();
      const base = (p?.baseSymbol || '').toUpperCase().trim();
      const withoutUsdt = sym.replace('/USDT', '');
      return deletedSet.has(sym) || deletedSet.has(base) || deletedSet.has(withoutUsdt) || deletedSet.has(`${base}/USDT`);
    };

    const map = new Map<string, FuturesMarketPair>();
    incomingPairs.forEach(p => {
      const clean = stripUndefinedDeep(p);
      const symKey = (clean?.symbol || '').toUpperCase().trim();
      if (symKey && !isDeleted(clean)) {
        map.set(symKey, clean);
      }
    });

    // Preserve any locally-created pair that is newer than incomingPairsTs or created in the last 10 minutes
    const now = Date.now();
    let preservedLocal = false;
    try {
      const curRaw = localStorage.getItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY) || localStorage.getItem('baserocky_custom_futures_pairs');
      if (curRaw) {
        const curArr = JSON.parse(curRaw);
        if (Array.isArray(curArr)) {
          curArr.forEach((lp: FuturesMarketPair) => {
            const cleanLp = stripUndefinedDeep(lp);
            const symKey = (cleanLp?.symbol || '').toUpperCase().trim();
            if (!symKey || map.has(symKey) || isDeleted(cleanLp)) return;
            const createdTs = Number(cleanLp.createdAt || 0);
            if ((createdTs > clampedIncomingPairsTs) || (createdTs > 0 && now - createdTs < 10 * 60 * 1000)) {
              map.set(symKey, cleanLp);
              preservedLocal = true;
            }
          });
        }
      }
    } catch {}

    const merged = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    syncFuturesPairLocks(merged);
    const nextJson = JSON.stringify(merged);
    const pairsChanged = nextJson !== localStorage.getItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY);
    if (pairsChanged) {
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, nextJson);
      localStorage.setItem('baserocky_custom_futures_pairs', nextJson);
      void persistAuxDataToDurableStore('customFuturesPairs', merged);
    }
    if (!preservedLocal && clampedIncomingPairsTs > localPairsTs) {
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(clampedIncomingPairsTs));
    }
    if (pairsChanged || deletedChanged) {
      window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: merged }));
    }
    return merged;
  };

  // 1. Firebase Firestore Real-Time Listeners across all devices & domains (baserocky.com, APK, web)
  if (db) {
    try {
      // Main developer_control document
      const docRef = doc(db, 'system_config', 'developer_control');
      unsubscribeFirestore = onSnapshot(
        docRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data() as GlobalDeveloperControlPayload;
            if (data) {
              if (shouldDiscardIncomingUpdate(data.updatedAt)) {
                return;
              }
              if (!hasSectionChanged('developer_control', data)) {
                return;
              }
              if (data.systemFeatures && setJsonIfChanged(STORAGE_SYSTEM_FEATURES_KEY, data.systemFeatures)) {
                window.dispatchEvent(new CustomEvent('system-features-updated', { detail: data.systemFeatures }));
              }
              if (data.qrisConfig) {
                setJsonIfChanged(STORAGE_QRIS_KEY, data.qrisConfig);
              }
              if (data.protocolFee) {
                setJsonIfChanged(STORAGE_PROTOCOL_FEE_KEY, data.protocolFee);
              }
              if (data.futuresConfig) {
                setJsonIfChanged(STORAGE_FUTURES_CONFIG_KEY, data.futuresConfig);
              }
              if (data.priceOverrides) {
                applyServerPriceOverrides(data.priceOverrides);
              }
              if (data.presaleCampaigns && Array.isArray(data.presaleCampaigns) && data.presaleCampaigns.length > 0 && hasSectionChanged('presale_from_dev', data.presaleCampaigns)) {
                safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, data.presaleCampaigns);
              }
              if (data.activeCampaignId && localStorage.getItem(STORAGE_ACTIVE_PRESALE_ID_KEY) !== data.activeCampaignId) {
                localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, data.activeCampaignId);
                window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: data.activeCampaignId }));
              }
              if (data.customDApps && Array.isArray(data.customDApps) && setJsonIfChanged(STORAGE_CUSTOM_DAPPS_KEY, data.customDApps)) {
                window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: data.customDApps }));
              }
              if (data.customTokens && Array.isArray(data.customTokens) && data.customTokens.length > 0 && setJsonIfChanged(STORAGE_CUSTOM_TOKENS_KEY, data.customTokens)) {
                try {
                  localStorage.setItem('baserocky_custom_tokens', JSON.stringify(data.customTokens));
                } catch {}
                void persistAuxDataToDurableStore('customTokens', data.customTokens);
                window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: data.customTokens }));
              }
              if (data.botDevFeeConfig && setJsonIfChanged(STORAGE_BOT_DEV_FEE_KEY, data.botDevFeeConfig)) {
                window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: data.botDevFeeConfig }));
              }
              let sanitizedData: GlobalDeveloperControlPayload = data;
              if (data.customFuturesPairs && Array.isArray(data.customFuturesPairs)) {
                const secTsMap = (data as any).sectionTimestamps || {};
                const explicitPairTs = Number(secTsMap.customFuturesPairs || 0);
                const incDeleted = (data as any).deletedFuturesPairSymbols;
                const acceptedPairs = applyIncomingCustomFuturesPairs(
                  data.customFuturesPairs,
                  explicitPairTs || Number(data.updatedAt || 0),
                  explicitPairTs > 0 || Object.keys(secTsMap).length === 0,
                  Array.isArray(incDeleted) ? incDeleted : undefined,
                  Array.isArray(incDeleted) && (explicitPairTs > 0 || Object.keys(secTsMap).length === 0)
                );
                if (acceptedPairs) {
                  sanitizedData = { ...data, customFuturesPairs: acceptedPairs };
                } else {
                  const { customFuturesPairs: _omit, ...rest } = data;
                  sanitizedData = rest;
                }
              }
              if (data.depositOrders && Array.isArray(data.depositOrders) && setJsonIfChanged(STORAGE_BUY_ORDERS_KEY, data.depositOrders)) {
                window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: data.depositOrders }));
              }
              if (data.withdrawalOrders && Array.isArray(data.withdrawalOrders) && setJsonIfChanged(STORAGE_WITHDRAW_ORDERS_KEY, data.withdrawalOrders)) {
                window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: data.withdrawalOrders }));
              }
              if (data.tokenCreationFees && typeof data.tokenCreationFees === 'object' && setJsonIfChanged(STORAGE_TOKEN_CREATION_FEES_KEY, data.tokenCreationFees)) {
                window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: data.tokenCreationFees }));
              }
              if (data.earnConfig && typeof data.earnConfig === 'object' && setJsonIfChanged(STORAGE_EARN_CONFIG_KEY, data.earnConfig)) {
                window.dispatchEvent(new CustomEvent('earn-config-updated', { detail: data.earnConfig }));
              }
              if (data.loanConfig && typeof data.loanConfig === 'object' && setJsonIfChanged(STORAGE_LOAN_CONFIG_KEY, data.loanConfig)) {
                window.dispatchEvent(new CustomEvent('loan-config-updated', { detail: data.loanConfig }));
              }
              if (data.stockMarketConfig && typeof data.stockMarketConfig === 'object' && hasSectionChanged('dev_stock_market', data.stockMarketConfig)) {
                applyStockMarketAdminConfig(data.stockMarketConfig, { saveLocal: true, resyncLive: true, isRemoteSync: true });
              }
              if (data.futuresMarketConfig && typeof data.futuresMarketConfig === 'object' && hasSectionChanged('dev_futures_market', data.futuresMarketConfig)) {
                applyFuturesMarketAdminConfig(data.futuresMarketConfig, { saveLocal: true, resyncLive: true, isRemoteSync: true });
              }
              if (data.pulseIndexConfig && typeof data.pulseIndexConfig === 'object' && hasSectionChanged('dev_pulse_index', data.pulseIndexConfig)) {
                applyIncomingGameConfig(
                  STORAGE_PULSE_INDEX_CONFIG_KEY,
                  PULSE_INDEX_CONFIG_UPDATED_EVENT,
                  normalizePulseIndexConfig,
                  data.pulseIndexConfig,
                  Number((data as any).sectionTimestamps?.pulseIndexConfig || 0)
                );
              }
              if (data.limboConfig && typeof data.limboConfig === 'object' && hasSectionChanged('dev_limbo', data.limboConfig)) {
                applyIncomingGameConfig(
                  LIMBO_CONFIG_STORAGE_KEY,
                  LIMBO_CONFIG_UPDATED_EVENT,
                  normalizeLimboConfig,
                  data.limboConfig,
                  Number((data as any).sectionTimestamps?.limboConfig || 0)
                );
              }
              if (data.plinkoConfig && typeof data.plinkoConfig === 'object' && hasSectionChanged('dev_plinko', data.plinkoConfig)) {
                applyIncomingGameConfig(
                  PLINKO_CONFIG_STORAGE_KEY,
                  PLINKO_CONFIG_UPDATED_EVENT,
                  normalizePlinkoConfig,
                  data.plinkoConfig,
                  Number((data as any).sectionTimestamps?.plinkoConfig || 0)
                );
              }
              if (data.chickenConfig && typeof data.chickenConfig === 'object' && hasSectionChanged('dev_chicken', data.chickenConfig)) {
                applyIncomingGameConfig(
                  CHICKEN_CONFIG_STORAGE_KEY,
                  CHICKEN_CONFIG_UPDATED_EVENT,
                  normalizeChickenConfig,
                  data.chickenConfig,
                  Number((data as any).sectionTimestamps?.chickenConfig || 0)
                );
              }
              if (data.kenoConfig && typeof data.kenoConfig === 'object' && hasSectionChanged('dev_keno', data.kenoConfig)) {
                applyIncomingGameConfig(
                  KENO_CONFIG_STORAGE_KEY,
                  KENO_CONFIG_UPDATED_EVENT,
                  normalizeKenoConfig,
                  data.kenoConfig,
                  Number((data as any).sectionTimestamps?.kenoConfig || 0)
                );
              }
              if (data.slotEngineConfig && typeof data.slotEngineConfig === 'object' && hasSectionChanged('dev_slot_engine', data.slotEngineConfig)) {
                applyIncomingGameConfig(
                  SLOT_ENGINE_CONFIG_STORAGE_KEY,
                  SLOT_ENGINE_CONFIG_UPDATED_EVENT,
                  normalizeSlotEngineConfig,
                  data.slotEngineConfig,
                  Number((data as any).sectionTimestamps?.slotEngineConfig || 0)
                );
              }
              if (data.userRtpOverrides && typeof data.userRtpOverrides === 'object' && hasSectionChanged('dev_user_rtp', data.userRtpOverrides)) {
                const normalizedMap = normalizeUserRtpOverridesMap(data.userRtpOverrides);
                if (setJsonIfChanged(STORAGE_USER_RTP_OVERRIDES_KEY, normalizedMap)) {
                  window.dispatchEvent(new CustomEvent(USER_RTP_OVERRIDES_UPDATED_EVENT, { detail: normalizedMap }));
                }
              }
              if (data.supportConfig && typeof data.supportConfig === 'object' && setJsonIfChanged(STORAGE_SUPPORT_CONFIG_KEY, data.supportConfig)) {
                window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'config', config: data.supportConfig } }));
              }
              if (data.aiGuardianConfig && typeof data.aiGuardianConfig === 'object') {
                const cfgChanged = setJsonIfChanged('baserocky_ai_guardian_config_v1', data.aiGuardianConfig);
                const threatsChanged = Array.isArray(data.aiGuardianConfig.customThreats)
                  ? setJsonIfChanged('baserocky_ai_guardian_threats_v1', data.aiGuardianConfig.customThreats)
                  : false;
                if (cfgChanged || threatsChanged) {
                  window.dispatchEvent(new CustomEvent('baserocky_ai_guardian_updated', { detail: { type: 'config', config: data.aiGuardianConfig } }));
                }
              }
              if (data.referralIdrConfig && typeof data.referralIdrConfig === 'object') {
                if (setJsonIfChanged('baserocky_referral_idr_config_v1', data.referralIdrConfig)) {
                  window.dispatchEvent(new CustomEvent('baserocky_referral_idr_updated', { detail: data.referralIdrConfig }));
                }
              }
              if (Array.isArray(data.supportTickets)) {
                let curTickets: SupportTicket[] = [];
                try {
                  const rawT = localStorage.getItem(STORAGE_SUPPORT_TICKETS_KEY);
                  if (rawT) curTickets = JSON.parse(rawT);
                } catch {}
                const mergedTickets = safeMergeSupportTickets(data.supportTickets, curTickets);
                if (setJsonIfChanged(STORAGE_SUPPORT_TICKETS_KEY, mergedTickets)) {
                  window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'tickets', tickets: mergedTickets } }));
                }
              }
              onUpdate(sanitizedData);
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Firestore onSnapshot error:', err);
          }
        }
      );

      // Dedicated listener for presale campaigns
      const presaleDocRef = doc(db, 'system_config', 'presale_campaigns');
      unsubscribePresale = onSnapshot(
        presaleDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const pData = snapshot.data();
            if (pData && Array.isArray(pData.campaigns) && pData.campaigns.length > 0) {
              if (shouldDiscardIncomingUpdate(pData.updatedAt) || !hasSectionChanged('snap_presale', pData)) {
                return;
              }
              safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, pData.campaigns);
              if (pData.activeCampaignId && localStorage.getItem(STORAGE_ACTIVE_PRESALE_ID_KEY) !== pData.activeCampaignId) {
                localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, pData.activeCampaignId);
                window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: pData.activeCampaignId }));
              }
              onUpdate({
                presaleCampaigns: pData.campaigns,
                activeCampaignId: pData.activeCampaignId || undefined,
                updatedAt: pData.updatedAt
              });
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Presale snapshot error:', err);
          }
        }
      );

      // Dedicated listener for DApps
      const dappsDocRef = doc(db, 'system_config', 'dapps');
      unsubscribeDApps = onSnapshot(
        dappsDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const dData = snapshot.data();
            if (dData && Array.isArray(dData.dapps)) {
              if (shouldDiscardIncomingUpdate(dData.updatedAt) || !hasSectionChanged('snap_dapps', dData.dapps)) {
                return;
              }
              if (setJsonIfChanged(STORAGE_CUSTOM_DAPPS_KEY, dData.dapps)) {
                window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: dData.dapps }));
              }
              onUpdate({ customDApps: dData.dapps, updatedAt: dData.updatedAt });
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] DApps snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Custom Tokens
      const tokensDocRef = doc(db, 'system_config', 'custom_tokens');
      unsubscribeTokens = onSnapshot(
        tokensDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const tData = snapshot.data();
            if (tData && Array.isArray(tData.tokens) && tData.tokens.length > 0) {
              if (shouldDiscardIncomingUpdate(tData.updatedAt) || !hasSectionChanged('snap_tokens', tData.tokens)) {
                return;
              }
              if (setJsonIfChanged(STORAGE_CUSTOM_TOKENS_KEY, tData.tokens)) {
                try {
                  localStorage.setItem('baserocky_custom_tokens', JSON.stringify(tData.tokens));
                } catch {}
                void persistAuxDataToDurableStore('customTokens', tData.tokens);
                window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: tData.tokens }));
              }
              onUpdate({ customTokens: tData.tokens, updatedAt: tData.updatedAt });
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Custom tokens snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Bot Dev Fee Config
      const botDocRef = doc(db, 'system_config', 'bot_config');
      unsubscribeBotConfig = onSnapshot(
        botDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const bData = snapshot.data() as BotDevFeeConfig;
            if (bData && typeof bData.feePercent === 'number') {
              if (shouldDiscardIncomingUpdate((bData as any).updatedAt) || !hasSectionChanged('snap_bot', bData)) {
                return;
              }
              if (setJsonIfChanged(STORAGE_BOT_DEV_FEE_KEY, bData)) {
                window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: bData }));
              }
              onUpdate({ botDevFeeConfig: bData });
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Bot config snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Custom Futures Pairs
      const pairsDocRef = doc(db, 'system_config', 'futures_pairs');
      unsubscribeFuturesPairs = onSnapshot(
        pairsDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const fpData = snapshot.data();
            if (fpData && Array.isArray(fpData.pairs)) {
              const incomingTs = Number(fpData.updatedAt || 0);
              const snapPayload = { pairs: fpData.pairs, deletedSymbols: fpData.deletedSymbols || [] };
              if (shouldDiscardIncomingUpdate(incomingTs) || !hasSectionChanged('snap_futures_pairs', snapPayload)) {
                return;
              }
              const accepted = applyIncomingCustomFuturesPairs(
                fpData.pairs,
                incomingTs,
                true,
                Array.isArray(fpData.deletedSymbols) ? fpData.deletedSymbols : undefined,
                Array.isArray(fpData.deletedSymbols)
              );
              if (accepted) {
                onUpdate({
                  customFuturesPairs: accepted,
                  ...(Array.isArray(fpData.deletedSymbols) ? { deletedFuturesPairSymbols: fpData.deletedSymbols } : {}),
                  updatedAt: incomingTs
                });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Futures pairs snapshot error:', err);
          }
        }
      );

      // Private Admin-only listeners (deposit_orders, withdrawal_orders, account_balances, support_tickets)
      // attached dynamically only when verified Admin Google Auth (defibonk@gmail.com) is active.
      const attachPrivateAdminListeners = () => {
        unsubscribeDepositOrders();
        unsubscribeWithdrawalOrders();
        unsubscribeBalances();
        unsubscribeSupportTickets();

        if (!isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
          unsubscribeDepositOrders = () => {};
          unsubscribeWithdrawalOrders = () => {};
          unsubscribeBalances = () => {};
          unsubscribeSupportTickets = () => {};
          return;
        }

        const depDocRef = doc(db, 'system_config', 'deposit_orders');
        unsubscribeDepositOrders = onSnapshot(
          depDocRef,
          (snapshot) => {
            if (snapshot.exists()) {
              const depData = snapshot.data();
              if (depData && Array.isArray(depData.orders)) {
                let currentOrders: BuyOrderRecord[] = [];
                try {
                  const raw = localStorage.getItem(STORAGE_BUY_ORDERS_KEY);
                  if (raw) currentOrders = JSON.parse(raw);
                } catch {}
                const merged = safeMergeDepositOrders(depData.orders, currentOrders);
                if (setJsonIfChanged(STORAGE_BUY_ORDERS_KEY, merged)) {
                  window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: merged }));
                  onUpdate({ depositOrders: merged, updatedAt: depData.updatedAt });
                }
              }
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, 'system_config/deposit_orders');
          }
        );

        const wdDocRef = doc(db, 'system_config', 'withdrawal_orders');
        unsubscribeWithdrawalOrders = onSnapshot(
          wdDocRef,
          (snapshot) => {
            if (snapshot.exists()) {
              const wdData = snapshot.data();
              if (wdData && Array.isArray(wdData.orders)) {
                let currentOrders: WithdrawalOrderRecord[] = [];
                try {
                  const raw = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
                  if (raw) currentOrders = JSON.parse(raw);
                } catch {}
                const merged = safeMergeWithdrawalOrders(wdData.orders, currentOrders);
                if (setJsonIfChanged(STORAGE_WITHDRAW_ORDERS_KEY, merged)) {
                  window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: merged }));
                  onUpdate({ withdrawalOrders: merged, updatedAt: wdData.updatedAt });
                }
              }
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, 'system_config/withdrawal_orders');
          }
        );

        const balDocRef = doc(db, 'system_config', 'account_balances');
        unsubscribeBalances = onSnapshot(
          balDocRef,
          (snapshot) => {
            if (snapshot.exists()) {
              const balData = snapshot.data();
              if (balData && Number(balData.balanceResetEpoch || 0) > 0) {
                applyBalanceResetEpochIfNewer(Number(balData.balanceResetEpoch));
              }
              if (balData && balData.offChainIdr && typeof balData.offChainIdr === 'object') {
                mergeIncomingOffChainIdrLedger(balData.offChainIdr, Number(balData.balanceResetEpoch || 0) || undefined);
              }
              if (balData && balData.balances && typeof balData.balances === 'object') {
                try { localStorage.removeItem('baserocky_account_balances_v2'); } catch {}
                const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
                let currentParsed: any = {};
                try { if (currentRaw) currentParsed = JSON.parse(currentRaw); } catch {}
                const merged = sanitizeAndMergeAccountBalances(
                  currentParsed,
                  balData.balances,
                  Number(balData.updatedAt || 0),
                  balData.balanceMeta
                );
                if (setJsonIfChanged(STORAGE_BALANCES_KEY, merged)) {
                  window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
                  onUpdate({
                    accountBalances: merged,
                    ...(balData.offChainIdr && typeof balData.offChainIdr === 'object' ? { offChainIdr: balData.offChainIdr } : {}),
                    balanceMeta: balData.balanceMeta,
                    balanceResetEpoch: Number(balData.balanceResetEpoch || 0) || undefined,
                    updatedAt: balData.updatedAt
                  });
                }
              }
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, 'system_config/account_balances');
          }
        );

        const supportTicketsDocRef = doc(db, 'system_config', 'support_tickets');
        unsubscribeSupportTickets = onSnapshot(
          supportTicketsDocRef,
          (snapshot) => {
            if (snapshot.exists()) {
              const stData = snapshot.data();
              const incomingList = Array.isArray(stData?.tickets) ? stData.tickets : (Array.isArray(stData?.supportTickets) ? stData.supportTickets : null);
              if (incomingList) {
                let curTickets: SupportTicket[] = [];
                try {
                  const rawT = localStorage.getItem(STORAGE_SUPPORT_TICKETS_KEY);
                  if (rawT) curTickets = JSON.parse(rawT);
                } catch {}
                const merged = safeMergeSupportTickets(incomingList, curTickets);
                if (setJsonIfChanged(STORAGE_SUPPORT_TICKETS_KEY, merged)) {
                  window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'tickets', tickets: merged } }));
                  onUpdate({ supportTickets: merged, updatedAt: stData?.updatedAt || Date.now() });
                }
              }
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, 'system_config/support_tickets');
          }
        );
      };

      attachPrivateAdminListeners();
      unsubscribeFirebaseAuthListener = subscribeFirebaseAuth(() => {
        attachPrivateAdminListeners();
      });

      // Dedicated listener for QRIS / Deposit Gateway configuration
      const qrisDocRef = doc(db, 'system_config', 'qris');
      unsubscribeQris = onSnapshot(
        qrisDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const qData = snapshot.data() as QRISMerchantConfig;
            if (qData && qData.merchantName) {
              const qrisTs = Number((qData as any).updatedAt || 0);
              if (shouldDiscardIncomingUpdate(qrisTs)) {
                return;
              }
              const qrisStr = JSON.stringify(qData);
              if (qrisStr !== localStorage.getItem(STORAGE_QRIS_KEY)) {
                localStorage.setItem(STORAGE_QRIS_KEY, qrisStr);
                localStorage.setItem('baserocky_qris_config_v1', qrisStr);
                localStorage.setItem('baserocky_qris_config_v2', qrisStr);
                window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: qData }));
                onUpdate({ qrisConfig: qData, updatedAt: qrisTs || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] QRIS snapshot error:', err);
          }
        }
      );

      // Dedicated listener for System Features (Deposit, Withdraw, Maintenance Toggles)
      const featDocRef = doc(db, 'system_config', 'system_features');
      unsubscribeSystemFeatures = onSnapshot(
        featDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const fData = snapshot.data();
            if (fData && (fData.features || fData.depositEnabled !== undefined)) {
              const featTs = Number(fData.updatedAt || 0);
              if (shouldDiscardIncomingUpdate(featTs)) {
                return;
              }
              const rawIncoming = ((fData.features || fData) || {}) as Partial<SystemFeatureFlags>;
              let curParsed: Partial<SystemFeatureFlags> = {};
              try {
                const curRaw = localStorage.getItem(STORAGE_SYSTEM_FEATURES_KEY);
                if (curRaw) curParsed = robustJsonParse(curRaw) || {};
              } catch {}
              const mergedFeatures: SystemFeatureFlags = {
                ...DEFAULT_SYSTEM_FEATURES,
                ...curParsed,
                ...rawIncoming
              };
              if (setJsonIfChanged(STORAGE_SYSTEM_FEATURES_KEY, mergedFeatures)) {
                window.dispatchEvent(new CustomEvent('system-features-updated', { detail: mergedFeatures }));
                onUpdate({ systemFeatures: mergedFeatures, updatedAt: featTs || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] System Features snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Token Creation Fees
      const feesDocRef = doc(db, 'system_config', 'token_creation_fees');
      unsubscribeTokenFees = onSnapshot(
        feesDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const fData = snapshot.data();
            const fees = fData?.fees || fData?.tokenCreationFees;
            if (fees && typeof fees === 'object') {
              if (shouldDiscardIncomingUpdate(fData.updatedAt)) {
                return;
              }
              if (setJsonIfChanged(STORAGE_TOKEN_CREATION_FEES_KEY, fees)) {
                window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: fees }));
                onUpdate({ tokenCreationFees: fees, updatedAt: fData.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Token fees snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Protocol Fee & Monetization
      const feeDocRef = doc(db, 'system_config', 'protocol_fee');
      unsubscribeProtocolFee = onSnapshot(
        feeDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const pData = snapshot.data();
            const fee = pData?.protocolFee || pData?.fee;
            if (fee && typeof fee === 'object') {
              if (shouldDiscardIncomingUpdate(pData.updatedAt)) {
                return;
              }
              if (setJsonIfChanged(STORAGE_PROTOCOL_FEE_KEY, fee)) {
                window.dispatchEvent(new CustomEvent('protocol-fee-updated', { detail: fee }));
                onUpdate({ protocolFee: fee, updatedAt: pData?.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Protocol Fee snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Price Overrides
      const poDocRef = doc(db, 'system_config', 'price_overrides');
      unsubscribePriceOverrides = onSnapshot(
        poDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const poData = snapshot.data();
            const poMap = poData?.overrides || poData?.priceOverrides;
            if (poMap && typeof poMap === 'object') {
              if (shouldDiscardIncomingUpdate(poData.updatedAt) || !hasSectionChanged('snap_price_overrides', poMap)) {
                return;
              }
              applyServerPriceOverrides(poMap, true);
              onUpdate({ priceOverrides: poMap, updatedAt: poData.updatedAt || Date.now() });
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Price overrides snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Futures Config
      const futCfgDocRef = doc(db, 'system_config', 'futures_config');
      unsubscribeFuturesConfig = onSnapshot(
        futCfgDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const futData = snapshot.data();
            const cfg = futData?.futuresConfig || futData;
            if (cfg && typeof cfg === 'object' && !shouldDiscardIncomingUpdate(futData.updatedAt)) {
              if (setJsonIfChanged(STORAGE_FUTURES_CONFIG_KEY, cfg)) {
                window.dispatchEvent(new CustomEvent('futures-config-updated', { detail: cfg }));
                onUpdate({ futuresConfig: cfg, updatedAt: futData.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Futures config snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Bunga & Earn Staking Config
      const earnDocRef = doc(db, 'system_config', 'earn_config');
      unsubscribeEarnConfig = onSnapshot(
        earnDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const eData = snapshot.data();
            const cfg = (eData?.earnConfig || eData) as EarnGlobalConfig;
            if (cfg && cfg.pools && !shouldDiscardIncomingUpdate(eData?.updatedAt)) {
              if (setJsonIfChanged(STORAGE_EARN_CONFIG_KEY, cfg)) {
                window.dispatchEvent(new CustomEvent('earn-config-updated', { detail: cfg }));
                onUpdate({ earnConfig: cfg, updatedAt: eData?.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Earn config snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Crypto Loan Config
      const loanDocRef = doc(db, 'system_config', 'loan_config');
      unsubscribeLoanConfig = onSnapshot(
        loanDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const lData = snapshot.data();
            const cfg = (lData?.loanConfig || lData) as LoanGlobalConfig;
            if (cfg && cfg.borrowAssets && !shouldDiscardIncomingUpdate(lData?.updatedAt)) {
              if (setJsonIfChanged(STORAGE_LOAN_CONFIG_KEY, cfg)) {
                window.dispatchEvent(new CustomEvent('loan-config-updated', { detail: cfg }));
                onUpdate({ loanConfig: cfg, updatedAt: lData?.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Loan config snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Global & IDX Stock Market Control
      const stockDocRef = doc(db, 'system_config', 'stock_market_config');
      unsubscribeStockMarketConfig = onSnapshot(
        stockDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const sData = snapshot.data();
            const cfg = (sData?.stockMarketConfig || sData) as StockMarketAdminConfig;
            if (cfg && typeof cfg === 'object' && !shouldDiscardIncomingUpdate(sData?.updatedAt)) {
              if (hasSectionChanged('snap_stock_market', cfg)) {
                applyStockMarketAdminConfig(cfg, { saveLocal: true, resyncLive: true, isRemoteSync: true });
                onUpdate({ stockMarketConfig: cfg, updatedAt: sData?.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Stock Market config snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Global & Manual Futures Market Control
      const futuresMarketDocRef = doc(db, 'system_config', 'futures_market_config');
      unsubscribeFuturesMarketConfig = onSnapshot(
        futuresMarketDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const fmData = snapshot.data();
            const cfg = (fmData?.futuresMarketConfig || fmData) as FuturesMarketAdminConfig;
            if (cfg && typeof cfg === 'object' && !shouldDiscardIncomingUpdate(fmData?.updatedAt)) {
              if (hasSectionChanged('snap_futures_market', cfg)) {
                applyFuturesMarketAdminConfig(cfg, { saveLocal: true, resyncLive: true, isRemoteSync: true });
                onUpdate({ futuresMarketConfig: cfg, updatedAt: fmData?.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Futures Market config snapshot error:', err);
          }
        }
      );

      // Dedicated listener for Pulse Index Up/Down RTP Control
      const pulseIndexDocRef = doc(db, 'system_config', 'pulse_index_config');
      unsubscribePulseIndexConfig = onSnapshot(
        pulseIndexDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const piData = snapshot.data();
            const cfg = (piData?.pulseIndexConfig || piData) as PulseIndexConfig;
            if (cfg && typeof cfg === 'object' && !shouldDiscardIncomingUpdate(piData?.updatedAt)) {
              const normalized = normalizePulseIndexConfig(cfg);
              if (
                hasSectionChanged('snap_pulse_index', normalized) &&
                applyIncomingGameConfig(
                  STORAGE_PULSE_INDEX_CONFIG_KEY,
                  PULSE_INDEX_CONFIG_UPDATED_EVENT,
                  normalizePulseIndexConfig,
                  normalized,
                  Number(piData?.updatedAt || 0)
                )
              ) {
                onUpdate({ pulseIndexConfig: normalized, updatedAt: piData?.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Pulse Index config snapshot error:', err);
          }
        }
      );

      // Dedicated real-time 24/7 listener for Customer Support Config
      const supportCfgDocRef = doc(db, 'system_config', 'support_config');
      unsubscribeSupportConfig = onSnapshot(
        supportCfgDocRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const scData = snapshot.data();
            const cfg = (scData?.supportConfig || scData) as CustomerSupportConfig;
            if (cfg && typeof cfg === 'object' && !shouldDiscardIncomingUpdate(scData?.updatedAt)) {
              if (setJsonIfChanged(STORAGE_SUPPORT_CONFIG_KEY, cfg)) {
                window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'config', config: cfg } }));
                onUpdate({ supportConfig: cfg, updatedAt: scData?.updatedAt || Date.now() });
              }
            }
          }
        },
        (err) => {
          if ((err as any)?.code !== 'permission-denied') {
            console.warn('[Global Dev Sync] Support config snapshot error:', err);
          }
        }
      );

      // support_tickets listener is handled inside attachPrivateAdminListeners() when Admin Google Auth is active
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

  const safeParseJson = robustJsonParse;

  let isPolling = false;

  // 3. Lightweight fallback polling from backend API and Firestore document
  const pollServerAndFirestore = async () => {
    if (isPolling) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    isPolling = true;

    try {
      // Check if the user has locally modified Developer Control settings on this device
      const lastLocalDevChange = readClampedLocalTimestamp('baserocky_dev_control_local_timestamp_v1');

      const ts = Date.now();
      const endpointsToTry = [
        `/api/config?_t=${ts}`,
        `/api/config.php?_t=${ts}`,
        `/api/config.json?_t=${ts}`
      ];

      let loadedFromServer = false;

      for (const url of endpointsToTry) {
        try {
          const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timeoutId = controller ? setTimeout(() => controller.abort(), 2500) : null;
          const res = await apiFetch(url, {
            cache: 'no-store',
            credentials: 'include',
            signal: controller ? controller.signal : undefined
          }).finally(() => {
            if (timeoutId) clearTimeout(timeoutId);
          });
        if (res.ok) {
          const text = await res.text();
          const data = safeParseJson(text);
          if (data && (data.success || data.qrisConfig || data.systemFeatures || data.campaigns || data.accountBalances || data.supportConfig || data.supportTickets)) {
            loadedFromServer = true;
            if (data.firestoreQuotaUntil) {
              syncServerFirestoreQuotaStatus(data.firestoreQuotaUntil);
            }
            const incomingUpdatedAt = Number(data.updatedAt || 0);

            // Guard: Only skip if user made an in-flight local edit within the last 2 minutes and server data is older or unversioned
            if (shouldDiscardIncomingUpdate(incomingUpdatedAt)) {
              break;
            }

            if (!hasSectionChanged('poll_api_config', data)) {
              break;
            }

            if (data.systemFeatures && setJsonIfChanged(STORAGE_SYSTEM_FEATURES_KEY, data.systemFeatures)) {
              window.dispatchEvent(new CustomEvent('system-features-updated', { detail: data.systemFeatures }));
            }
            if (data.qrisConfig && setJsonIfChanged(STORAGE_QRIS_KEY, data.qrisConfig)) {
              window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: data.qrisConfig }));
            }
            if (data.protocolFee && setJsonIfChanged(STORAGE_PROTOCOL_FEE_KEY, data.protocolFee)) {
              try {
                const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
                const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
                parsedSettings.protocolFee = { ...parsedSettings.protocolFee, ...data.protocolFee };
                localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(parsedSettings));
              } catch {}
              window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: data.protocolFee }));
            }
            if (data.futuresConfig && setJsonIfChanged(STORAGE_FUTURES_CONFIG_KEY, data.futuresConfig)) {
              window.dispatchEvent(new CustomEvent('futures-config-updated', { detail: data.futuresConfig }));
            }
            if (data.aiGuardianConfig && typeof data.aiGuardianConfig === 'object') {
              const cfgChanged = setJsonIfChanged('baserocky_ai_guardian_config_v1', data.aiGuardianConfig);
              const threatsChanged = Array.isArray(data.aiGuardianConfig.customThreats)
                ? setJsonIfChanged('baserocky_ai_guardian_threats_v1', data.aiGuardianConfig.customThreats)
                : false;
              if (cfgChanged || threatsChanged) {
                window.dispatchEvent(new CustomEvent('baserocky_ai_guardian_updated', { detail: { type: 'config', config: data.aiGuardianConfig } }));
              }
            }
            if (data.referralIdrConfig && typeof data.referralIdrConfig === 'object') {
              if (setJsonIfChanged('baserocky_referral_idr_config_v1', data.referralIdrConfig)) {
                window.dispatchEvent(new CustomEvent('baserocky_referral_idr_updated', { detail: data.referralIdrConfig }));
              }
            }
            if (data.priceOverrides) {
              applyServerPriceOverrides(data.priceOverrides, true);
            }
            const presaleList = Array.isArray(data.presaleCampaigns) && data.presaleCampaigns.length > 0 ? data.presaleCampaigns : null;
            const genericList = Array.isArray(data.campaigns) && data.campaigns.length > 0 ? data.campaigns : null;
            let campaigns = presaleList || genericList;
            if (presaleList && genericList) {
              const presaleTs = Number(presaleList[0]?.updatedAt || 0);
              const genericTs = Number(genericList[0]?.updatedAt || 0);
              campaigns = presaleTs >= genericTs ? presaleList : genericList;
            }

            if (Array.isArray(campaigns) && campaigns.length > 0 && hasSectionChanged('poll_presale', campaigns)) {
              safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, campaigns);
              window.dispatchEvent(new CustomEvent('baserocky-presale-campaigns-updated', { detail: campaigns }));
            }
            if (data.activeCampaignId && typeof data.activeCampaignId === 'string' && localStorage.getItem(STORAGE_ACTIVE_PRESALE_ID_KEY) !== data.activeCampaignId) {
              localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, data.activeCampaignId);
              window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: data.activeCampaignId }));
            }
            if (Array.isArray(data.customDApps) && data.customDApps.length > 0 && setJsonIfChanged(STORAGE_CUSTOM_DAPPS_KEY, data.customDApps)) {
              window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: data.customDApps }));
            }
            if (Array.isArray(data.customTokens) && data.customTokens.length > 0 && setJsonIfChanged(STORAGE_CUSTOM_TOKENS_KEY, data.customTokens)) {
              try {
                localStorage.setItem('baserocky_custom_tokens', JSON.stringify(data.customTokens));
              } catch {}
              void persistAuxDataToDurableStore('customTokens', data.customTokens);
              window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: data.customTokens }));
            }
            let acceptedPairs: FuturesMarketPair[] | undefined;
            if (Array.isArray(data.customFuturesPairs)) {
              const pairSecTs = Number(data.sectionTimestamps?.customFuturesPairs || data.updatedAt || 0);
              const serverDelSyms = Array.isArray((data as any).deletedFuturesPairSymbols)
                ? (data as any).deletedFuturesPairSymbols
                : undefined;
              acceptedPairs = applyIncomingCustomFuturesPairs(
                data.customFuturesPairs,
                pairSecTs,
                true,
                serverDelSyms,
                Array.isArray(serverDelSyms)
              );
            }
            if (Number((data as any).balanceResetEpoch || 0) > 0) {
              applyBalanceResetEpochIfNewer(Number((data as any).balanceResetEpoch));
            }
            if (data.offChainIdr && typeof data.offChainIdr === 'object') {
              mergeIncomingOffChainIdrLedger(data.offChainIdr, Number((data as any).balanceResetEpoch || 0) || undefined);
            }
            if (data.accountBalances && typeof data.accountBalances === 'object') {
              try { localStorage.removeItem('baserocky_account_balances_v2'); } catch {}
              const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
              let currentParsed: any = {};
              try { if (currentRaw) currentParsed = JSON.parse(currentRaw); } catch {}
              const balSecTs = Number((data as any).sectionTimestamps?.accountBalances || data.updatedAt || 0);
              const merged = sanitizeAndMergeAccountBalances(
                currentParsed,
                data.accountBalances,
                balSecTs,
                (data as any).balanceMeta
              );
              if (setJsonIfChanged(STORAGE_BALANCES_KEY, merged)) {
                window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
              }
            }
            if (data.tokenCreationFees && typeof data.tokenCreationFees === 'object' && setJsonIfChanged(STORAGE_TOKEN_CREATION_FEES_KEY, data.tokenCreationFees)) {
              window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: data.tokenCreationFees }));
            }
            if (Array.isArray(data.depositOrders)) {
              let currentOrders: BuyOrderRecord[] = [];
              try {
                const raw = localStorage.getItem(STORAGE_BUY_ORDERS_KEY);
                if (raw) currentOrders = JSON.parse(raw);
              } catch {}
              const merged = safeMergeDepositOrders(data.depositOrders, currentOrders);
              if (setJsonIfChanged(STORAGE_BUY_ORDERS_KEY, merged)) {
                window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: merged }));
              }
            }
            if (Array.isArray(data.withdrawalOrders)) {
              let currentOrders: WithdrawalOrderRecord[] = [];
              try {
                const raw = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
                if (raw) currentOrders = JSON.parse(raw);
              } catch {}
              const merged = safeMergeWithdrawalOrders(data.withdrawalOrders, currentOrders);
              if (setJsonIfChanged(STORAGE_WITHDRAW_ORDERS_KEY, merged)) {
                window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: merged }));
              }
            }
            if (data.earnConfig && typeof data.earnConfig === 'object' && setJsonIfChanged(STORAGE_EARN_CONFIG_KEY, data.earnConfig)) {
              window.dispatchEvent(new CustomEvent('earn-config-updated', { detail: data.earnConfig }));
            }
            if (data.loanConfig && typeof data.loanConfig === 'object' && setJsonIfChanged(STORAGE_LOAN_CONFIG_KEY, data.loanConfig)) {
              window.dispatchEvent(new CustomEvent('loan-config-updated', { detail: data.loanConfig }));
            }
            if (data.stockMarketConfig && typeof data.stockMarketConfig === 'object' && hasSectionChanged('poll_stock_market', data.stockMarketConfig)) {
              applyStockMarketAdminConfig(data.stockMarketConfig, { saveLocal: true, resyncLive: true, isRemoteSync: true });
            }
            if (data.futuresMarketConfig && typeof data.futuresMarketConfig === 'object' && hasSectionChanged('poll_futures_market', data.futuresMarketConfig)) {
              applyFuturesMarketAdminConfig(data.futuresMarketConfig, { saveLocal: true, resyncLive: true, isRemoteSync: true });
            }
            if (data.pulseIndexConfig && typeof data.pulseIndexConfig === 'object' && hasSectionChanged('poll_pulse_index', data.pulseIndexConfig)) {
              applyIncomingGameConfig(
                STORAGE_PULSE_INDEX_CONFIG_KEY,
                PULSE_INDEX_CONFIG_UPDATED_EVENT,
                normalizePulseIndexConfig,
                data.pulseIndexConfig,
                Number(data.sectionTimestamps?.pulseIndexConfig || 0)
              );
            }
            if (data.limboConfig && typeof data.limboConfig === 'object' && hasSectionChanged('poll_limbo', data.limboConfig)) {
              applyIncomingGameConfig(
                LIMBO_CONFIG_STORAGE_KEY,
                LIMBO_CONFIG_UPDATED_EVENT,
                normalizeLimboConfig,
                data.limboConfig,
                Number(data.sectionTimestamps?.limboConfig || 0)
              );
            }
            if (data.plinkoConfig && typeof data.plinkoConfig === 'object' && hasSectionChanged('poll_plinko', data.plinkoConfig)) {
              applyIncomingGameConfig(
                PLINKO_CONFIG_STORAGE_KEY,
                PLINKO_CONFIG_UPDATED_EVENT,
                normalizePlinkoConfig,
                data.plinkoConfig,
                Number(data.sectionTimestamps?.plinkoConfig || 0)
              );
            }
            if (data.chickenConfig && typeof data.chickenConfig === 'object' && hasSectionChanged('poll_chicken', data.chickenConfig)) {
              applyIncomingGameConfig(
                CHICKEN_CONFIG_STORAGE_KEY,
                CHICKEN_CONFIG_UPDATED_EVENT,
                normalizeChickenConfig,
                data.chickenConfig,
                Number(data.sectionTimestamps?.chickenConfig || 0)
              );
            }
            if (data.kenoConfig && typeof data.kenoConfig === 'object' && hasSectionChanged('poll_keno', data.kenoConfig)) {
              applyIncomingGameConfig(
                KENO_CONFIG_STORAGE_KEY,
                KENO_CONFIG_UPDATED_EVENT,
                normalizeKenoConfig,
                data.kenoConfig,
                Number(data.sectionTimestamps?.kenoConfig || 0)
              );
            }
            if (data.slotEngineConfig && typeof data.slotEngineConfig === 'object' && hasSectionChanged('poll_slot_engine', data.slotEngineConfig)) {
              applyIncomingGameConfig(
                SLOT_ENGINE_CONFIG_STORAGE_KEY,
                SLOT_ENGINE_CONFIG_UPDATED_EVENT,
                normalizeSlotEngineConfig,
                data.slotEngineConfig,
                Number(data.sectionTimestamps?.slotEngineConfig || 0)
              );
            }
            if (data.userRtpOverrides && typeof data.userRtpOverrides === 'object' && hasSectionChanged('poll_user_rtp', data.userRtpOverrides)) {
              const normalizedMap = normalizeUserRtpOverridesMap(data.userRtpOverrides);
              if (setJsonIfChanged(STORAGE_USER_RTP_OVERRIDES_KEY, normalizedMap)) {
                window.dispatchEvent(new CustomEvent(USER_RTP_OVERRIDES_UPDATED_EVENT, { detail: normalizedMap }));
              }
            }
            if (data.supportConfig && typeof data.supportConfig === 'object' && setJsonIfChanged(STORAGE_SUPPORT_CONFIG_KEY, data.supportConfig)) {
              window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'config', config: data.supportConfig } }));
            }
            let mergedPollTickets: SupportTicket[] | undefined;
            if (Array.isArray(data.supportTickets)) {
              let curTickets: SupportTicket[] = [];
              try {
                const rawT = localStorage.getItem(STORAGE_SUPPORT_TICKETS_KEY);
                if (rawT) curTickets = JSON.parse(rawT);
              } catch {}
              mergedPollTickets = safeMergeSupportTickets(data.supportTickets, curTickets);
              if (setJsonIfChanged(STORAGE_SUPPORT_TICKETS_KEY, mergedPollTickets)) {
                window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'tickets', tickets: mergedPollTickets } }));
              }
            }
            onUpdate({
              systemFeatures: data.systemFeatures,
              qrisConfig: data.qrisConfig,
              protocolFee: data.protocolFee,
              futuresConfig: data.futuresConfig,
              earnConfig: data.earnConfig,
              loanConfig: data.loanConfig,
              stockMarketConfig: data.stockMarketConfig,
              futuresMarketConfig: data.futuresMarketConfig,
              pulseIndexConfig: data.pulseIndexConfig,
              limboConfig: data.limboConfig,
              plinkoConfig: data.plinkoConfig,
              chickenConfig: data.chickenConfig,
              kenoConfig: data.kenoConfig,
              slotEngineConfig: data.slotEngineConfig,
              userRtpOverrides: data.userRtpOverrides,
              supportConfig: data.supportConfig,
              ...(mergedPollTickets ? { supportTickets: mergedPollTickets } : {}),
              priceOverrides: data.priceOverrides,
              presaleCampaigns: Array.isArray(campaigns) && campaigns.length > 0 ? campaigns : undefined,
              activeCampaignId: (data.activeCampaignId && typeof data.activeCampaignId === 'string') ? data.activeCampaignId : undefined,
              customDApps: data.customDApps,
              customTokens: data.customTokens,
              ...(acceptedPairs ? { customFuturesPairs: acceptedPairs } : {}),
              accountBalances: data.accountBalances,
              tokenCreationFees: data.tokenCreationFees,
              depositOrders: data.depositOrders,
              withdrawalOrders: data.withdrawalOrders,
              hideDeveloperMode: data.hideDeveloperMode,
              updatedAt: data.updatedAt
            });
            break; // Successfully loaded latest config
          }
        }
      } catch {
        // try next endpoint
      }
    }

    // Direct Firestore fallback ONLY when /api/config could not be reached (e.g. offline APK)
    if (!loadedFromServer && db) {
      try {
        const isCloudAdmin = isVerifiedAdminFirebaseUser(firebaseAuth.currentUser);
        const settled = await Promise.allSettled([
          getDoc(doc(db, 'system_config', 'developer_control')),
          getDoc(doc(db, 'system_config', 'presale_campaigns')),
          getDoc(doc(db, 'system_config', 'dapps')),
          getDoc(doc(db, 'system_config', 'custom_tokens')),
          getDoc(doc(db, 'system_config', 'bot_config')),
          getDoc(doc(db, 'system_config', 'futures_pairs')),
          isCloudAdmin ? getDoc(doc(db, 'system_config', 'deposit_orders')) : Promise.resolve(null),
          isCloudAdmin ? getDoc(doc(db, 'system_config', 'withdrawal_orders')) : Promise.resolve(null),
          isCloudAdmin ? getDoc(doc(db, 'system_config', 'account_balances')) : Promise.resolve(null),
          getDoc(doc(db, 'system_config', 'qris')),
          getDoc(doc(db, 'system_config', 'system_features')),
          getDoc(doc(db, 'system_config', 'token_creation_fees')),
          getDoc(doc(db, 'system_config', 'protocol_fee')),
          getDoc(doc(db, 'system_config', 'futures_config')),
          getDoc(doc(db, 'system_config', 'futures_market_config')),
          getDoc(doc(db, 'system_config', 'price_overrides')),
          getDoc(doc(db, 'system_config', 'support_config')),
          isCloudAdmin ? getDoc(doc(db, 'system_config', 'support_tickets')) : Promise.resolve(null),
          getDoc(doc(db, 'system_config', 'stock_market_config')),
          getDoc(doc(db, 'system_config', 'pulse_index_config'))
        ]);
        const getSnap = (idx: number) => (settled[idx]?.status === 'fulfilled' ? (settled[idx] as PromiseFulfilledResult<any>).value : null);
        const snap = getSnap(0);
        const presaleSnap = getSnap(1);
        const dappsSnap = getSnap(2);
        const tokensSnap = getSnap(3);
        const botSnap = getSnap(4);
        const pairsSnap = getSnap(5);
        const depSnap = getSnap(6);
        const wdSnap = getSnap(7);
        const balSnap = getSnap(8);
        const qrisSnap = getSnap(9);
        const featSnap = getSnap(10);
        const tokenFeesSnap = getSnap(11);
        const protoFeeSnap = getSnap(12);
        const futConfigSnap = getSnap(13);
        const futMarketSnap = getSnap(14);
        const poSnap = getSnap(15);
        const supportCfgSnap = getSnap(16);
        const supportTicketsSnap = getSnap(17);
        const stockMarketSnap = getSnap(18);
        const pulseIndexSnap = getSnap(19);
        if (snap && snap.exists()) {
          const data = snap.data() as GlobalDeveloperControlPayload;
          if (data && !shouldDiscardIncomingUpdate(data.updatedAt)) {
            if (data.priceOverrides) {
              applyServerPriceOverrides(data.priceOverrides);
            }
            if (data.futuresMarketConfig && typeof data.futuresMarketConfig === 'object') {
              applyFuturesMarketAdminConfig(data.futuresMarketConfig, { saveLocal: true, resyncLive: true, isRemoteSync: true });
            }
            if (data.pulseIndexConfig && typeof data.pulseIndexConfig === 'object') {
              applyIncomingGameConfig(
                STORAGE_PULSE_INDEX_CONFIG_KEY,
                PULSE_INDEX_CONFIG_UPDATED_EVENT,
                normalizePulseIndexConfig,
                data.pulseIndexConfig,
                Number((data as any).sectionTimestamps?.pulseIndexConfig || 0)
              );
            }
            if (data.limboConfig && typeof data.limboConfig === 'object') {
              applyIncomingGameConfig(
                LIMBO_CONFIG_STORAGE_KEY,
                LIMBO_CONFIG_UPDATED_EVENT,
                normalizeLimboConfig,
                data.limboConfig,
                Number((data as any).sectionTimestamps?.limboConfig || 0)
              );
            }
            if (data.plinkoConfig && typeof data.plinkoConfig === 'object') {
              applyIncomingGameConfig(
                PLINKO_CONFIG_STORAGE_KEY,
                PLINKO_CONFIG_UPDATED_EVENT,
                normalizePlinkoConfig,
                data.plinkoConfig,
                Number((data as any).sectionTimestamps?.plinkoConfig || 0)
              );
            }
            if (data.chickenConfig && typeof data.chickenConfig === 'object') {
              applyIncomingGameConfig(
                CHICKEN_CONFIG_STORAGE_KEY,
                CHICKEN_CONFIG_UPDATED_EVENT,
                normalizeChickenConfig,
                data.chickenConfig,
                Number((data as any).sectionTimestamps?.chickenConfig || 0)
              );
            }
            if (data.kenoConfig && typeof data.kenoConfig === 'object') {
              applyIncomingGameConfig(
                KENO_CONFIG_STORAGE_KEY,
                KENO_CONFIG_UPDATED_EVENT,
                normalizeKenoConfig,
                data.kenoConfig,
                Number((data as any).sectionTimestamps?.kenoConfig || 0)
              );
            }
            if (data.slotEngineConfig && typeof data.slotEngineConfig === 'object') {
              applyIncomingGameConfig(
                SLOT_ENGINE_CONFIG_STORAGE_KEY,
                SLOT_ENGINE_CONFIG_UPDATED_EVENT,
                normalizeSlotEngineConfig,
                data.slotEngineConfig,
                Number((data as any).sectionTimestamps?.slotEngineConfig || 0)
              );
            }
            if (data.userRtpOverrides && typeof data.userRtpOverrides === 'object') {
              const normalizedMap = normalizeUserRtpOverridesMap(data.userRtpOverrides);
              if (setJsonIfChanged(STORAGE_USER_RTP_OVERRIDES_KEY, normalizedMap)) {
                window.dispatchEvent(new CustomEvent(USER_RTP_OVERRIDES_UPDATED_EVENT, { detail: normalizedMap }));
              }
            }
            if (data.aiGuardianConfig && typeof data.aiGuardianConfig === 'object') {
              const cfgChanged = setJsonIfChanged('baserocky_ai_guardian_config_v1', data.aiGuardianConfig);
              const threatsChanged = Array.isArray(data.aiGuardianConfig.customThreats)
                ? setJsonIfChanged('baserocky_ai_guardian_threats_v1', data.aiGuardianConfig.customThreats)
                : false;
              if (cfgChanged || threatsChanged) {
                window.dispatchEvent(new CustomEvent('baserocky_ai_guardian_updated', { detail: { type: 'config', config: data.aiGuardianConfig } }));
              }
            }
            if (data.referralIdrConfig && typeof data.referralIdrConfig === 'object') {
              if (setJsonIfChanged('baserocky_referral_idr_config_v1', data.referralIdrConfig)) {
                window.dispatchEvent(new CustomEvent('baserocky_referral_idr_updated', { detail: data.referralIdrConfig }));
              }
            }
            let sanitizedData = data;
            if (Array.isArray(data.customFuturesPairs)) {
              const secTsMap = (data as any).sectionTimestamps || {};
              const explicitPairTs = Number(secTsMap.customFuturesPairs || 0);
              const incDeleted = (data as any).deletedFuturesPairSymbols;
              const accepted = applyIncomingCustomFuturesPairs(
                data.customFuturesPairs,
                explicitPairTs || Number(data.updatedAt || 0),
                explicitPairTs > 0 || Object.keys(secTsMap).length === 0,
                Array.isArray(incDeleted) ? incDeleted : undefined,
                Array.isArray(incDeleted) && (explicitPairTs > 0 || Object.keys(secTsMap).length === 0)
              );
              if (accepted) {
                sanitizedData = { ...data, customFuturesPairs: accepted };
              } else {
                const { customFuturesPairs: _omit, ...rest } = data;
                sanitizedData = rest;
              }
            }
            onUpdate(sanitizedData);
          }
        }
        if (presaleSnap && presaleSnap.exists()) {
          const pData = presaleSnap.data();
          if (pData && Array.isArray(pData.campaigns) && pData.campaigns.length > 0 && !shouldDiscardIncomingUpdate(pData.updatedAt)) {
            safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, pData.campaigns);
            if (pData.activeCampaignId && typeof pData.activeCampaignId === 'string') {
              localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, pData.activeCampaignId);
              window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: pData.activeCampaignId }));
            }
            onUpdate({
              presaleCampaigns: pData.campaigns,
              activeCampaignId: pData.activeCampaignId || undefined,
              updatedAt: pData.updatedAt
            });
          }
        }
        if (dappsSnap && dappsSnap.exists()) {
          const dData = dappsSnap.data();
          if (dData && Array.isArray(dData.dapps) && !shouldDiscardIncomingUpdate(dData.updatedAt)) {
            localStorage.setItem(STORAGE_CUSTOM_DAPPS_KEY, JSON.stringify(dData.dapps));
            window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: dData.dapps }));
            onUpdate({ customDApps: dData.dapps, updatedAt: dData.updatedAt });
          }
        }
        if (tokensSnap && tokensSnap.exists()) {
          const tData = tokensSnap.data();
          if (tData && Array.isArray(tData.tokens) && tData.tokens.length > 0 && !shouldDiscardIncomingUpdate(tData.updatedAt)) {
            const tokStr = JSON.stringify(tData.tokens);
            localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, tokStr);
            localStorage.setItem('baserocky_custom_tokens', tokStr);
            void persistAuxDataToDurableStore('customTokens', tData.tokens);
            window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: tData.tokens }));
            onUpdate({ customTokens: tData.tokens, updatedAt: tData.updatedAt });
          }
        }
        if (botSnap && botSnap.exists()) {
          const bData = botSnap.data() as BotDevFeeConfig;
          if (bData && typeof bData.feePercent === 'number' && !shouldDiscardIncomingUpdate((bData as any).updatedAt)) {
            localStorage.setItem(STORAGE_BOT_DEV_FEE_KEY, JSON.stringify(bData));
            window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: bData }));
            onUpdate({ botDevFeeConfig: bData });
          }
        }
        if (pairsSnap && pairsSnap.exists()) {
          const fpData = pairsSnap.data();
          const fpTs = Number(fpData?.updatedAt || 0);
          if (fpData && Array.isArray(fpData.pairs) && !shouldDiscardIncomingUpdate(fpTs)) {
            const accepted = applyIncomingCustomFuturesPairs(
              fpData.pairs,
              fpTs,
              true,
              Array.isArray(fpData.deletedSymbols) ? fpData.deletedSymbols : undefined,
              Array.isArray(fpData.deletedSymbols)
            );
            if (accepted) {
              onUpdate({
                customFuturesPairs: accepted,
                ...(Array.isArray(fpData.deletedSymbols) ? { deletedFuturesPairSymbols: fpData.deletedSymbols } : {}),
                updatedAt: fpTs
              });
            }
          }
        }
        if (depSnap && depSnap.exists()) {
          const depData = depSnap.data();
          if (depData && Array.isArray(depData.orders)) {
            let currentOrders: BuyOrderRecord[] = [];
            try {
              const raw = localStorage.getItem(STORAGE_BUY_ORDERS_KEY);
              if (raw) currentOrders = JSON.parse(raw);
            } catch {}
            const merged = safeMergeDepositOrders(depData.orders, currentOrders);
            localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(merged));
            window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: merged }));
            onUpdate({ depositOrders: merged, updatedAt: depData.updatedAt });
          }
        }
        if (wdSnap && wdSnap.exists()) {
          const wdData = wdSnap.data();
          if (wdData && Array.isArray(wdData.orders)) {
            let currentOrders: WithdrawalOrderRecord[] = [];
            try {
              const raw = localStorage.getItem(STORAGE_WITHDRAW_ORDERS_KEY);
              if (raw) currentOrders = JSON.parse(raw);
            } catch {}
            const merged = safeMergeWithdrawalOrders(wdData.orders, currentOrders);
            localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(merged));
            window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: merged }));
            onUpdate({ withdrawalOrders: merged, updatedAt: wdData.updatedAt });
          }
        }
        if (balSnap && balSnap.exists()) {
          const balData = balSnap.data();
          if (balData && Number(balData.balanceResetEpoch || 0) > 0) {
            applyBalanceResetEpochIfNewer(Number(balData.balanceResetEpoch));
          }
          if (balData && balData.offChainIdr && typeof balData.offChainIdr === 'object') {
            mergeIncomingOffChainIdrLedger(balData.offChainIdr, Number(balData.balanceResetEpoch || 0) || undefined);
          }
          if (balData && balData.balances && typeof balData.balances === 'object') {
            try { localStorage.removeItem('baserocky_account_balances_v2'); } catch {}
            const currentRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
            let currentParsed: any = {};
            try { if (currentRaw) currentParsed = JSON.parse(currentRaw); } catch {}
            const merged = sanitizeAndMergeAccountBalances(
              currentParsed,
              balData.balances,
              Number(balData.updatedAt || 0),
              balData.balanceMeta
            );
            if (setJsonIfChanged(STORAGE_BALANCES_KEY, merged)) {
              window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
              onUpdate({
                accountBalances: merged,
                ...(balData.offChainIdr && typeof balData.offChainIdr === 'object' ? { offChainIdr: balData.offChainIdr } : {}),
                balanceMeta: balData.balanceMeta,
                balanceResetEpoch: Number(balData.balanceResetEpoch || 0) || undefined,
                updatedAt: balData.updatedAt
              });
            }
          }
        }
        if (qrisSnap && qrisSnap.exists()) {
          const qData = qrisSnap.data() as QRISMerchantConfig;
          if (qData && qData.merchantName) {
            const qrisTs = Number((qData as any).updatedAt || 0);
            if (!shouldDiscardIncomingUpdate(qrisTs)) {
              const qrisStr = JSON.stringify(qData);
              localStorage.setItem(STORAGE_QRIS_KEY, qrisStr);
              localStorage.setItem('baserocky_qris_config_v1', qrisStr);
              localStorage.setItem('baserocky_qris_config_v2', qrisStr);
              window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: qData }));
              onUpdate({ qrisConfig: qData, updatedAt: qrisTs || Date.now() });
            }
          }
        }
        if (featSnap && featSnap.exists()) {
          const fData = featSnap.data();
          if (fData && (fData.features || fData.depositEnabled !== undefined)) {
            const featTs = Number(fData.updatedAt || 0);
            if (!shouldDiscardIncomingUpdate(featTs)) {
              const feat = (fData.features || fData) as SystemFeatureFlags;
              localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(feat));
              window.dispatchEvent(new CustomEvent('system-features-updated', { detail: feat }));
              onUpdate({ systemFeatures: feat, updatedAt: featTs || Date.now() });
            }
          }
        }
        if (tokenFeesSnap && tokenFeesSnap.exists()) {
          const tfData = tokenFeesSnap.data();
          const fees = tfData?.fees || tfData?.tokenCreationFees;
          if (fees && typeof fees === 'object' && !shouldDiscardIncomingUpdate(tfData.updatedAt)) {
            localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(fees));
            window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: fees }));
            onUpdate({ tokenCreationFees: fees, updatedAt: tfData.updatedAt || Date.now() });
          }
        }
        if (protoFeeSnap && protoFeeSnap.exists()) {
          const pfData = protoFeeSnap.data();
          const fee = pfData?.protocolFee || pfData?.fee;
          if (fee && typeof fee === 'object' && !shouldDiscardIncomingUpdate(pfData.updatedAt)) {
            localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, JSON.stringify(fee));
            window.dispatchEvent(new CustomEvent('protocol-fee-updated', { detail: fee }));
            onUpdate({ protocolFee: fee, updatedAt: pfData.updatedAt || Date.now() });
          }
        }
        if (futConfigSnap && futConfigSnap.exists()) {
          const futData = futConfigSnap.data();
          const cfg = futData?.futuresConfig || futData;
          if (cfg && typeof cfg === 'object' && !shouldDiscardIncomingUpdate(futData.updatedAt)) {
            localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(cfg));
            onUpdate({ futuresConfig: cfg, updatedAt: futData.updatedAt || Date.now() });
          }
        }
        if (futMarketSnap && futMarketSnap.exists()) {
          const fmData = futMarketSnap.data();
          const fmCfg = fmData?.futuresMarketConfig || fmData;
          if (fmCfg && typeof fmCfg === 'object' && !shouldDiscardIncomingUpdate(fmData.updatedAt)) {
            applyFuturesMarketAdminConfig(fmCfg, { saveLocal: true, resyncLive: true, isRemoteSync: true });
            onUpdate({ futuresMarketConfig: fmCfg as any, updatedAt: fmData.updatedAt || Date.now() });
          }
        }
        if (stockMarketSnap && stockMarketSnap.exists()) {
          const smData = stockMarketSnap.data();
          const smCfg = smData?.stockMarketConfig || smData;
          if (smCfg && typeof smCfg === 'object' && !shouldDiscardIncomingUpdate(smData.updatedAt)) {
            applyStockMarketAdminConfig(smCfg, { saveLocal: true, resyncLive: true, isRemoteSync: true });
            onUpdate({ stockMarketConfig: smCfg as any, updatedAt: smData.updatedAt || Date.now() });
          }
        }
        if (pulseIndexSnap && pulseIndexSnap.exists()) {
          const piData = pulseIndexSnap.data();
          const piCfg = piData?.pulseIndexConfig || piData;
          if (piCfg && typeof piCfg === 'object' && !shouldDiscardIncomingUpdate(piData.updatedAt)) {
            const normalized = normalizePulseIndexConfig(piCfg);
            if (setJsonIfChanged(STORAGE_PULSE_INDEX_CONFIG_KEY, normalized)) {
              window.dispatchEvent(new CustomEvent(PULSE_INDEX_CONFIG_UPDATED_EVENT, { detail: normalized }));
            }
            onUpdate({ pulseIndexConfig: normalized, updatedAt: piData.updatedAt || Date.now() });
          }
        }
        if (poSnap && poSnap.exists()) {
          const poData = poSnap.data();
          const poMap = poData?.overrides || poData?.priceOverrides;
          if (poMap && typeof poMap === 'object' && !shouldDiscardIncomingUpdate(poData.updatedAt)) {
            applyServerPriceOverrides(poMap, true);
            onUpdate({ priceOverrides: poMap, updatedAt: poData.updatedAt || Date.now() });
          }
        }
        if (supportCfgSnap && supportCfgSnap.exists()) {
          const scData = supportCfgSnap.data();
          const scCfg = (scData?.supportConfig || scData) as CustomerSupportConfig;
          if (scCfg && typeof scCfg === 'object' && !shouldDiscardIncomingUpdate(scData?.updatedAt)) {
            if (setJsonIfChanged(STORAGE_SUPPORT_CONFIG_KEY, scCfg)) {
              window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'config', config: scCfg } }));
              onUpdate({ supportConfig: scCfg, updatedAt: scData?.updatedAt || Date.now() });
            }
          }
        }
        if (supportTicketsSnap && supportTicketsSnap.exists()) {
          const stData = supportTicketsSnap.data();
          const incomingList = Array.isArray(stData?.tickets) ? stData.tickets : (Array.isArray(stData?.supportTickets) ? stData.supportTickets : null);
          if (incomingList) {
            let curTickets: SupportTicket[] = [];
            try {
              const rawT = localStorage.getItem(STORAGE_SUPPORT_TICKETS_KEY);
              if (rawT) curTickets = JSON.parse(rawT);
            } catch {}
            const merged = safeMergeSupportTickets(incomingList, curTickets);
            if (setJsonIfChanged(STORAGE_SUPPORT_TICKETS_KEY, merged)) {
              window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'tickets', tickets: merged } }));
              onUpdate({ supportTickets: merged, updatedAt: stData?.updatedAt || Date.now() });
            }
          }
        }
      } catch (err) {
        // quiet fallback
      }
    }
  } catch (err) {
    // quiet outer fallback
  } finally {
    isPolling = false;
  }
};

  pollServerAndFirestore();
  const intervalId = setInterval(pollServerAndFirestore, 10000);

  return () => {
    unsubscribeFirestore();
    unsubscribePresale();
    unsubscribeDApps();
    unsubscribeTokens();
    unsubscribeBotConfig();
    unsubscribeFuturesPairs();
    unsubscribeDepositOrders();
    unsubscribeWithdrawalOrders();
    unsubscribeBalances();
    unsubscribeQris();
    unsubscribeSystemFeatures();
    unsubscribeTokenFees();
    unsubscribeProtocolFee();
    unsubscribePriceOverrides();
    unsubscribeFuturesConfig();
    unsubscribeEarnConfig();
    unsubscribeLoanConfig();
    unsubscribeStockMarketConfig();
    unsubscribeFuturesMarketConfig();
    unsubscribePulseIndexConfig();
    unsubscribeSupportConfig();
    unsubscribeSupportTickets();
    unsubscribeFirebaseAuthListener();
    window.removeEventListener('developer-control-synced', handleLocalEvent);
    clearInterval(intervalId);
  };
};

export const broadcastDeveloperControlGlobally = async (
  payload: GlobalDeveloperControlPayload
): Promise<{ restOk: boolean; firestoreOk: boolean }> => {
  // Sanitize oversized base64 images so payload remains lightweight (< 25KB)
  const sanitizeItem = (item: any) => {
    if (!item || typeof item !== 'object') return item;
    const cloned = { ...item };
    if (typeof cloned.logoUrl === 'string' && cloned.logoUrl.length > 50000 && cloned.logoUrl.startsWith('data:image')) {
      cloned.logoUrl = '';
    }
    if (typeof cloned.bannerImageUrl === 'string' && cloned.bannerImageUrl.length > 100000 && cloned.bannerImageUrl.startsWith('data:image')) {
      cloned.bannerImageUrl = '';
    }
    if (typeof cloned.icon === 'string' && cloned.icon.length > 50000 && cloned.icon.startsWith('data:image')) {
      cloned.icon = '';
    }
    return cloned;
  };

  const nowTs = Date.now();
  const sanitizedFuturesPairs = payload.customFuturesPairs ? payload.customFuturesPairs.map(sanitizeItem) : undefined;
  const sanitizedTokens = payload.customTokens ? payload.customTokens.map(sanitizeItem) : undefined;
  const sanitizedCampaigns = payload.presaleCampaigns ? payload.presaleCampaigns.map(sanitizeItem) : undefined;
  const sanitizedDApps = payload.customDApps ? payload.customDApps.map(sanitizeItem) : undefined;

  const sectionTimestamps: Record<string, number> = {};
  if (payload.systemFeatures) sectionTimestamps.systemFeatures = nowTs;
  if (payload.qrisConfig) sectionTimestamps.qrisConfig = nowTs;
  if (payload.protocolFee) sectionTimestamps.protocolFee = nowTs;
  if (payload.futuresConfig) sectionTimestamps.futuresConfig = nowTs;
  if (payload.priceOverrides) sectionTimestamps.priceOverrides = nowTs;
  if (sanitizedCampaigns || payload.activeCampaignId) sectionTimestamps.campaigns = nowTs;
  if (sanitizedDApps) sectionTimestamps.dapps = nowTs;
  if (sanitizedTokens) sectionTimestamps.customTokens = nowTs;
  if (payload.botDevFeeConfig) sectionTimestamps.botConfig = nowTs;
  if (sanitizedFuturesPairs || payload.customFuturesPairs) sectionTimestamps.customFuturesPairs = nowTs;
  if (payload.depositOrders) sectionTimestamps.depositOrders = nowTs;
  if (payload.withdrawalOrders) sectionTimestamps.withdrawalOrders = nowTs;
  if (payload.accountBalances) sectionTimestamps.accountBalances = nowTs;
  if (payload.tokenCreationFees) sectionTimestamps.tokenCreationFees = nowTs;
  if (payload.earnConfig) sectionTimestamps.earnConfig = nowTs;
  if (payload.earnPositions) sectionTimestamps.earnPositions = nowTs;
  if (payload.loanConfig) sectionTimestamps.loanConfig = nowTs;
  if (payload.loanPositions) sectionTimestamps.loanPositions = nowTs;
  if (payload.stockMarketConfig) sectionTimestamps.stockMarketConfig = nowTs;
  if (payload.futuresMarketConfig) sectionTimestamps.futuresMarketConfig = nowTs;
  if (payload.pulseIndexConfig) sectionTimestamps.pulseIndexConfig = nowTs;
  if (payload.limboConfig) sectionTimestamps.limboConfig = nowTs;
  if (payload.plinkoConfig) sectionTimestamps.plinkoConfig = nowTs;
  if (payload.chickenConfig) sectionTimestamps.chickenConfig = nowTs;
  if (payload.kenoConfig) sectionTimestamps.kenoConfig = nowTs;
  if (payload.slotEngineConfig) sectionTimestamps.slotEngineConfig = nowTs;
  if (payload.userRtpOverrides) sectionTimestamps.userRtpOverrides = nowTs;
  if (payload.supportConfig) sectionTimestamps.supportConfig = nowTs;
  if (payload.supportTickets) sectionTimestamps.supportTickets = nowTs;
  if (payload.aiGuardianConfig) sectionTimestamps.aiGuardianConfig = nowTs;
  if (payload.referralIdrConfig) sectionTimestamps.referralIdrConfig = nowTs;
  if (typeof payload.hideDeveloperMode === 'boolean') sectionTimestamps.coreConfig = nowTs;

  const fullPayload = stripUndefinedDeep({
    ...payload,
    ...(sanitizedFuturesPairs ? { customFuturesPairs: sanitizedFuturesPairs } : {}),
    ...(sanitizedTokens ? { customTokens: sanitizedTokens } : {}),
    ...(sanitizedCampaigns ? { presaleCampaigns: sanitizedCampaigns, campaigns: sanitizedCampaigns } : {}),
    ...(sanitizedDApps ? { customDApps: sanitizedDApps } : {}),
    ...(Object.keys(sectionTimestamps).length > 0 ? { sectionTimestamps } : {}),
    updatedAt: nowTs
  }) as GlobalDeveloperControlPayload;

  // 1. Instantly persist to localStorage so current device and local UI update with 0ms latency
  try {
    localStorage.setItem('baserocky_dev_control_local_timestamp_v1', nowTs.toString());

    if (payload.systemFeatures) {
      localStorage.setItem(STORAGE_SYSTEM_FEATURES_KEY, JSON.stringify(payload.systemFeatures));
      try {
        const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
        const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
        parsedSettings.systemFeatures = { ...parsedSettings.systemFeatures, ...payload.systemFeatures };
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(parsedSettings));
      } catch {}
    }
    if (payload.qrisConfig) {
      const qrisStr = JSON.stringify(payload.qrisConfig);
      localStorage.setItem(STORAGE_QRIS_KEY, qrisStr);
      localStorage.setItem('baserocky_qris_config_v1', qrisStr);
      localStorage.setItem('baserocky_qris_config_v2', qrisStr);
      window.dispatchEvent(new CustomEvent('qris-config-updated', { detail: payload.qrisConfig }));
    }
    if (payload.protocolFee) {
      const feeStr = JSON.stringify(payload.protocolFee);
      localStorage.setItem(STORAGE_PROTOCOL_FEE_KEY, feeStr);
      localStorage.setItem('baserocky_protocol_fee_v1', feeStr);
      localStorage.setItem('baserocky_protocol_fee_v2', feeStr);
      try {
        const rawSettings = localStorage.getItem(STORAGE_SETTINGS_KEY);
        const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
        parsedSettings.protocolFee = { ...parsedSettings.protocolFee, ...payload.protocolFee };
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(parsedSettings));
      } catch {}
      window.dispatchEvent(new CustomEvent('baserocky-protocol-fee-updated', { detail: payload.protocolFee }));
    }
    if (payload.futuresConfig) {
      localStorage.setItem(STORAGE_FUTURES_CONFIG_KEY, JSON.stringify(payload.futuresConfig));
    }
    if (payload.priceOverrides) {
      applyServerPriceOverrides(payload.priceOverrides);
    }
    if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
      safeSavePresaleCampaignsToStorage(STORAGE_PRESALE_CAMPAIGNS_KEY, payload.presaleCampaigns);
    }
    if (payload.activeCampaignId) {
      localStorage.setItem(STORAGE_ACTIVE_PRESALE_ID_KEY, payload.activeCampaignId);
      window.dispatchEvent(new CustomEvent('active-campaign-updated', { detail: payload.activeCampaignId }));
    }
    if (payload.customDApps && Array.isArray(payload.customDApps)) {
      localStorage.setItem(STORAGE_CUSTOM_DAPPS_KEY, JSON.stringify(payload.customDApps));
      window.dispatchEvent(new CustomEvent('custom-dapps-updated', { detail: payload.customDApps }));
    }
    if (payload.customTokens && Array.isArray(payload.customTokens)) {
      const tokensStr = JSON.stringify(payload.customTokens);
      localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, tokensStr);
      localStorage.setItem('baserocky_custom_tokens', tokensStr);
      localStorage.setItem('baserocky_custom_tokens_v2', tokensStr);
      void persistAuxDataToDurableStore('customTokens', payload.customTokens);
      window.dispatchEvent(new CustomEvent('custom-tokens-updated', { detail: payload.customTokens }));
    }
    if (payload.botDevFeeConfig) {
      localStorage.setItem(STORAGE_BOT_DEV_FEE_KEY, JSON.stringify(payload.botDevFeeConfig));
      window.dispatchEvent(new CustomEvent('bot-dev-fee-updated', { detail: payload.botDevFeeConfig }));
    }
    if (payload.customFuturesPairs && Array.isArray(payload.customFuturesPairs)) {
      const cleanLocalPairs = stripUndefinedDeep(payload.customFuturesPairs);
      syncFuturesPairLocks(cleanLocalPairs);
      const pairsJson = JSON.stringify(cleanLocalPairs);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, pairsJson);
      localStorage.setItem('baserocky_custom_futures_pairs', pairsJson);
      localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_TS_KEY, String(nowTs));
      void persistAuxDataToDurableStore('customFuturesPairs', cleanLocalPairs);
      window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: cleanLocalPairs }));
    }
    if (payload.depositOrders && Array.isArray(payload.depositOrders)) {
      localStorage.setItem(STORAGE_BUY_ORDERS_KEY, JSON.stringify(payload.depositOrders));
      window.dispatchEvent(new CustomEvent('deposit-orders-updated', { detail: payload.depositOrders }));
    }
    if (payload.withdrawalOrders && Array.isArray(payload.withdrawalOrders)) {
      localStorage.setItem(STORAGE_WITHDRAW_ORDERS_KEY, JSON.stringify(payload.withdrawalOrders));
      window.dispatchEvent(new CustomEvent('withdrawal-orders-updated', { detail: payload.withdrawalOrders }));
    }
    if (payload.tokenCreationFees && typeof payload.tokenCreationFees === 'object') {
      localStorage.setItem(STORAGE_TOKEN_CREATION_FEES_KEY, JSON.stringify(payload.tokenCreationFees));
      window.dispatchEvent(new CustomEvent(TOKEN_CREATION_FEES_UPDATED_EVENT, { detail: payload.tokenCreationFees }));
    }
    if (payload.supportConfig) {
      localStorage.setItem(STORAGE_SUPPORT_CONFIG_KEY, JSON.stringify(payload.supportConfig));
      window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'config', config: payload.supportConfig } }));
    }
    if (payload.supportTickets && Array.isArray(payload.supportTickets)) {
      localStorage.setItem(STORAGE_SUPPORT_TICKETS_KEY, JSON.stringify(payload.supportTickets));
      window.dispatchEvent(new CustomEvent('tapdex_customer_support_updated', { detail: { type: 'tickets', tickets: payload.supportTickets } }));
    }
    if (payload.offChainIdr && typeof payload.offChainIdr === 'object') {
      mergeIncomingOffChainIdrLedger(payload.offChainIdr);
    }
    if (payload.accountBalances && typeof payload.accountBalances === 'object') {
      try {
        const curRaw = localStorage.getItem(STORAGE_BALANCES_KEY);
        const curParsed = curRaw ? JSON.parse(curRaw) : {};
        const merged = sanitizeAndMergeAccountBalances(curParsed, payload.accountBalances, nowTs, payload.balanceMeta);
        localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
      } catch {}
    }
    if (payload.earnConfig && typeof payload.earnConfig === 'object') {
      localStorage.setItem(STORAGE_EARN_CONFIG_KEY, JSON.stringify(payload.earnConfig));
      window.dispatchEvent(new CustomEvent('earn-config-updated', { detail: payload.earnConfig }));
    }
    if (payload.earnPositions && Array.isArray(payload.earnPositions)) {
      localStorage.setItem(STORAGE_EARN_POSITIONS_KEY, JSON.stringify(payload.earnPositions));
      window.dispatchEvent(new CustomEvent('earn-positions-updated', { detail: payload.earnPositions }));
    }
    if (payload.loanConfig && typeof payload.loanConfig === 'object') {
      localStorage.setItem(STORAGE_LOAN_CONFIG_KEY, JSON.stringify(payload.loanConfig));
      window.dispatchEvent(new CustomEvent('loan-config-updated', { detail: payload.loanConfig }));
    }
    if (payload.loanPositions && Array.isArray(payload.loanPositions)) {
      try {
        const curRaw = localStorage.getItem(STORAGE_LOAN_POSITIONS_KEY);
        const curList = curRaw ? JSON.parse(curRaw) : [];
        const byId = new Map<string, any>();
        if (Array.isArray(curList)) curList.forEach((p: any) => { if (p?.id) byId.set(p.id, p); });
        payload.loanPositions.forEach((inc: any) => {
          if (!inc?.id) return;
          const prev = byId.get(inc.id);
          if (!prev) {
            byId.set(inc.id, inc);
            return;
          }
          const terminal = new Set(['repaid', 'rejected', 'liquidated']);
          const prevTs = Math.max(prev.repaidAt || 0, prev.liquidatedAt || 0, prev.lastInterestCalcAt || 0, prev.approvedAt || 0, prev.createdAt || 0);
          const incTs = Math.max(inc.repaidAt || 0, inc.liquidatedAt || 0, inc.lastInterestCalcAt || 0, inc.approvedAt || 0, inc.createdAt || 0);
          const winner = (terminal.has(inc.status) && !terminal.has(prev.status))
            ? inc
            : (terminal.has(prev.status) && !terminal.has(inc.status))
            ? prev
            : (incTs >= prevTs ? inc : prev);
          const loser = winner === inc ? prev : inc;
          byId.set(inc.id, { ...loser, ...winner });
        });
        const mergedLoans = Array.from(byId.values()).sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
        localStorage.setItem(STORAGE_LOAN_POSITIONS_KEY, JSON.stringify(mergedLoans));
        window.dispatchEvent(new CustomEvent('loan-positions-updated', { detail: mergedLoans }));
      } catch {}
    }
    if (payload.stockMarketConfig && typeof payload.stockMarketConfig === 'object') {
      localStorage.setItem(STORAGE_STOCK_ADMIN_CONFIG_KEY, JSON.stringify(payload.stockMarketConfig));
      applyStockMarketAdminConfig(payload.stockMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
    }
    if (payload.futuresMarketConfig && typeof payload.futuresMarketConfig === 'object') {
      localStorage.setItem(STORAGE_FUTURES_ADMIN_CONFIG_KEY, JSON.stringify(payload.futuresMarketConfig));
      applyFuturesMarketAdminConfig(payload.futuresMarketConfig, { saveLocal: true, resyncLive: false, isRemoteSync: true });
    }
    if (payload.pulseIndexConfig && typeof payload.pulseIndexConfig === 'object') {
      const normalized = normalizePulseIndexConfig(payload.pulseIndexConfig);
      localStorage.setItem(STORAGE_PULSE_INDEX_CONFIG_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent(PULSE_INDEX_CONFIG_UPDATED_EVENT, { detail: normalized }));
    }
    if (payload.limboConfig && typeof payload.limboConfig === 'object') {
      const normalizedLimbo = normalizeLimboConfig(payload.limboConfig);
      localStorage.setItem(LIMBO_CONFIG_STORAGE_KEY, JSON.stringify(normalizedLimbo));
      window.dispatchEvent(new CustomEvent(LIMBO_CONFIG_UPDATED_EVENT, { detail: normalizedLimbo }));
    }
    if (payload.plinkoConfig && typeof payload.plinkoConfig === 'object') {
      const normalizedPlinko = normalizePlinkoConfig(payload.plinkoConfig);
      localStorage.setItem(PLINKO_CONFIG_STORAGE_KEY, JSON.stringify(normalizedPlinko));
      window.dispatchEvent(new CustomEvent(PLINKO_CONFIG_UPDATED_EVENT, { detail: normalizedPlinko }));
    }
    if (payload.chickenConfig && typeof payload.chickenConfig === 'object') {
      const normalizedChicken = normalizeChickenConfig(payload.chickenConfig);
      localStorage.setItem(CHICKEN_CONFIG_STORAGE_KEY, JSON.stringify(normalizedChicken));
      window.dispatchEvent(new CustomEvent(CHICKEN_CONFIG_UPDATED_EVENT, { detail: normalizedChicken }));
    }
    if (payload.kenoConfig && typeof payload.kenoConfig === 'object') {
      const normalizedKeno = normalizeKenoConfig(payload.kenoConfig);
      localStorage.setItem(KENO_CONFIG_STORAGE_KEY, JSON.stringify(normalizedKeno));
      window.dispatchEvent(new CustomEvent(KENO_CONFIG_UPDATED_EVENT, { detail: normalizedKeno }));
    }
    if (payload.slotEngineConfig && typeof payload.slotEngineConfig === 'object') {
      const normalizedSlot = normalizeSlotEngineConfig(payload.slotEngineConfig);
      localStorage.setItem(SLOT_ENGINE_CONFIG_STORAGE_KEY, JSON.stringify(normalizedSlot));
      window.dispatchEvent(new CustomEvent(SLOT_ENGINE_CONFIG_UPDATED_EVENT, { detail: normalizedSlot }));
    }
    if (payload.userRtpOverrides && typeof payload.userRtpOverrides === 'object') {
      const normalizedMap = normalizeUserRtpOverridesMap(payload.userRtpOverrides);
      localStorage.setItem(STORAGE_USER_RTP_OVERRIDES_KEY, JSON.stringify(normalizedMap));
      window.dispatchEvent(new CustomEvent(USER_RTP_OVERRIDES_UPDATED_EVENT, { detail: normalizedMap }));
    }
    if (payload.aiGuardianConfig && typeof payload.aiGuardianConfig === 'object') {
      localStorage.setItem('baserocky_ai_guardian_config_v1', JSON.stringify(payload.aiGuardianConfig));
      if (Array.isArray(payload.aiGuardianConfig.customThreats)) {
        localStorage.setItem('baserocky_ai_guardian_threats_v1', JSON.stringify(payload.aiGuardianConfig.customThreats));
      }
      window.dispatchEvent(new CustomEvent('baserocky_ai_guardian_updated', { detail: { type: 'config', config: payload.aiGuardianConfig } }));
    }
    if (payload.referralIdrConfig && typeof payload.referralIdrConfig === 'object') {
      localStorage.setItem('baserocky_referral_idr_config_v1', JSON.stringify(payload.referralIdrConfig));
      window.dispatchEvent(new CustomEvent('baserocky_referral_idr_updated', { detail: payload.referralIdrConfig }));
    }
    window.dispatchEvent(new CustomEvent('developer-control-synced', { detail: fullPayload }));
  } catch {}

  const hasServerAdmin = isAdminSessionActiveSync();
  const hasGoogleAdmin = isVerifiedAdminFirebaseUser(firebaseAuth.currentUser);
  if (!hasServerAdmin && !hasGoogleAdmin) {
    return { restOk: false, firestoreOk: false };
  }

  const syncTasks: Promise<any>[] = [];

  // Helper for reliable authenticated fetch with 12000ms timeout
  const fastFetch = (url: string, options: RequestInit = {}) => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;
    return adminFetch(url, {
      ...options,
      signal: controller ? controller.signal : undefined
    }).finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    }).catch(() => null);
  };

  // 2. Lightweight Save to Server REST API (which also handles immediate server-side Firestore sync)
  let restSucceeded = false;
  let serverFirestoreSynced = false;
  let authDenied = false;
  const restPromise = hasServerAdmin
    ? (async () => {
        try {
          const postRequests: Promise<any>[] = [];
          const jsonPayload = JSON.stringify(fullPayload);

          const primarySavePromise = fastFetch('/api/admin/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: jsonPayload
          }).then(async (res) => {
            if (res && (res.status === 401 || res.status === 403)) {
              authDenied = true;
            } else {
              const ackJson = await parseValidApiJson(res);
              if (ackJson) {
                restSucceeded = true;
                // Only trust server Firestore sync when explicitly confirmed true (older servers omit this field)
                serverFirestoreSynced = ackJson?.firestoreSynced === true;
                localStorage.removeItem('baserocky_dev_control_local_timestamp_v1');
                localStorage.setItem('baserocky_dev_control_acked_ts_v1', String(ackJson?.updatedAt || nowTs));
                if (Array.isArray(ackJson?.customFuturesPairs)) {
                  const pJson = JSON.stringify(ackJson.customFuturesPairs);
                  localStorage.setItem(STORAGE_CUSTOM_FUTURES_PAIRS_KEY, pJson);
                  localStorage.setItem('baserocky_custom_futures_pairs', pJson);
                  void persistAuxDataToDurableStore('customFuturesPairs', ackJson.customFuturesPairs);
                }
                if (Array.isArray(ackJson?.customTokens)) {
                  const tJson = JSON.stringify(ackJson.customTokens);
                  localStorage.setItem(STORAGE_CUSTOM_TOKENS_KEY, tJson);
                  localStorage.setItem('baserocky_custom_tokens', tJson);
                  void persistAuxDataToDurableStore('customTokens', ackJson.customTokens);
                }
              }
            }
            return res;
          });
          postRequests.push(primarySavePromise);

          // Dedicated presale sync endpoint
          if (payload.presaleCampaigns && Array.isArray(payload.presaleCampaigns)) {
            postRequests.push(
              fastFetch('/api/presale/campaigns', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  campaigns: fullPayload.presaleCampaigns,
                  activeCampaignId: payload.activeCampaignId
                })
              })
            );
          }

          await Promise.allSettled(postRequests);
        } catch (e) {
          console.warn('[Global Dev Sync] Server REST save failed:', e);
        }
      })()
    : Promise.resolve();
  syncTasks.push(restPromise);

  // 3. Direct Cloud Push to Firestore ONLY when verified Google Admin (defibonk@gmail.com) is authenticated
  let firestoreSucceeded = false;
  if (db && isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    const firestoreFallbackPromise = (async () => {
      await restPromise.catch(() => {});
      if (
        (restSucceeded && serverFirestoreSynced) ||
        authDenied ||
        isFirestoreWritePaused() ||
        !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)
      ) {
        return;
      }
      try {
        const writeTasks: Array<{ key: string; docId: string; hash: string; execute: () => Promise<any> }> = [];
        const queueClientDoc = (key: string, docId: string, hashData: any, docPayload: any) => {
          let nextHash = '';
          try {
            nextHash = JSON.stringify(stripUndefinedDeep(hashData)) || '';
          } catch {
            nextHash = String(nowTs);
          }
          if (lastClientFirestoreHashes[key] === nextHash) return;
          writeTasks.push({
            key,
            docId,
            hash: nextHash,
            execute: () => setDoc(doc(db, 'system_config', docId), stripUndefinedDeep(docPayload), { merge: true })
          });
        };

        if (fullPayload.protocolFee) {
          const { ownerMasterPin: _omitPin, ...safeProtocolFee } = fullPayload.protocolFee as any;
          queueClientDoc('protocolFee', 'protocol_fee', safeProtocolFee, {
            protocolFee: safeProtocolFee,
            fee: safeProtocolFee,
            updatedAt: nowTs
          });
        }
        if (fullPayload.futuresConfig) {
          queueClientDoc('futuresConfig', 'futures_config', fullPayload.futuresConfig, {
            futuresConfig: fullPayload.futuresConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.qrisConfig) {
          queueClientDoc('qrisConfig', 'qris', fullPayload.qrisConfig, {
            ...fullPayload.qrisConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.systemFeatures) {
          queueClientDoc('systemFeatures', 'system_features', fullPayload.systemFeatures, {
            features: fullPayload.systemFeatures,
            updatedAt: nowTs
          });
        }
        if (fullPayload.presaleCampaigns && Array.isArray(fullPayload.presaleCampaigns)) {
          queueClientDoc('campaigns', 'presale_campaigns', { campaigns: fullPayload.presaleCampaigns, activeCampaignId: fullPayload.activeCampaignId }, {
            campaigns: fullPayload.presaleCampaigns,
            ...(fullPayload.activeCampaignId ? { activeCampaignId: fullPayload.activeCampaignId } : {}),
            updatedAt: nowTs
          });
        }
        if (fullPayload.customDApps && Array.isArray(fullPayload.customDApps)) {
          queueClientDoc('dapps', 'dapps', fullPayload.customDApps, {
            dapps: fullPayload.customDApps,
            updatedAt: nowTs
          });
        }
        if (fullPayload.customTokens && Array.isArray(fullPayload.customTokens)) {
          queueClientDoc('customTokens', 'custom_tokens', fullPayload.customTokens, {
            tokens: fullPayload.customTokens,
            updatedAt: nowTs
          });
        }
        if (fullPayload.botDevFeeConfig) {
          queueClientDoc('botConfig', 'bot_config', fullPayload.botDevFeeConfig, {
            ...fullPayload.botDevFeeConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.customFuturesPairs && Array.isArray(fullPayload.customFuturesPairs)) {
          let effectiveDeleted: string[] = Array.isArray(fullPayload.deletedFuturesPairSymbols)
            ? fullPayload.deletedFuturesPairSymbols
            : [];
          if (!Array.isArray(fullPayload.deletedFuturesPairSymbols)) {
            try {
              const rawDel = localStorage.getItem(STORAGE_DELETED_FUTURES_PAIRS_KEY);
              if (rawDel) {
                const parsedDel = JSON.parse(rawDel);
                if (Array.isArray(parsedDel)) effectiveDeleted = parsedDel;
              }
            } catch {}
          }
          queueClientDoc(
            'customFuturesPairs',
            'futures_pairs',
            { pairs: fullPayload.customFuturesPairs, deletedSymbols: effectiveDeleted },
            {
              pairs: fullPayload.customFuturesPairs,
              deletedSymbols: effectiveDeleted,
              updatedAt: nowTs
            }
          );
        }
        if (fullPayload.depositOrders && Array.isArray(fullPayload.depositOrders)) {
          queueClientDoc('depositOrders', 'deposit_orders', fullPayload.depositOrders, {
            orders: fullPayload.depositOrders,
            updatedAt: nowTs
          });
        }
        if (fullPayload.withdrawalOrders && Array.isArray(fullPayload.withdrawalOrders)) {
          queueClientDoc('withdrawalOrders', 'withdrawal_orders', fullPayload.withdrawalOrders, {
            orders: fullPayload.withdrawalOrders,
            updatedAt: nowTs
          });
        }
        if (fullPayload.accountBalances && typeof fullPayload.accountBalances === 'object') {
          const cleanBal = sanitizeAndMergeAccountBalances({}, fullPayload.accountBalances, nowTs, fullPayload.balanceMeta);
          queueClientDoc('accountBalances', 'account_balances', { cleanBal, offChainIdr: fullPayload.offChainIdr || null }, {
            balances: cleanBal,
            ...(fullPayload.offChainIdr && typeof fullPayload.offChainIdr === 'object' ? { offChainIdr: fullPayload.offChainIdr } : {}),
            ...(fullPayload.balanceMeta && typeof fullPayload.balanceMeta === 'object' ? { balanceMeta: fullPayload.balanceMeta } : {}),
            updatedAt: nowTs
          });
        }
        if (fullPayload.tokenCreationFees && typeof fullPayload.tokenCreationFees === 'object') {
          queueClientDoc('tokenCreationFees', 'token_creation_fees', fullPayload.tokenCreationFees, {
            fees: fullPayload.tokenCreationFees,
            tokenCreationFees: fullPayload.tokenCreationFees,
            updatedAt: nowTs
          });
        }
        if (fullPayload.priceOverrides && typeof fullPayload.priceOverrides === 'object') {
          queueClientDoc('priceOverrides', 'price_overrides', fullPayload.priceOverrides, {
            overrides: fullPayload.priceOverrides,
            updatedAt: nowTs
          });
        }
        if (fullPayload.earnConfig && typeof fullPayload.earnConfig === 'object') {
          queueClientDoc('earnConfig', 'earn_config', fullPayload.earnConfig, {
            earnConfig: fullPayload.earnConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.earnPositions && Array.isArray(fullPayload.earnPositions)) {
          queueClientDoc('earnPositions', 'earn_positions', fullPayload.earnPositions, {
            positions: fullPayload.earnPositions,
            updatedAt: nowTs
          });
        }
        if (fullPayload.loanConfig && typeof fullPayload.loanConfig === 'object') {
          queueClientDoc('loanConfig', 'loan_config', fullPayload.loanConfig, {
            loanConfig: fullPayload.loanConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.loanPositions && Array.isArray(fullPayload.loanPositions)) {
          queueClientDoc('loanPositions', 'loan_positions', fullPayload.loanPositions, {
            positions: fullPayload.loanPositions,
            updatedAt: nowTs
          });
        }
        if (fullPayload.stockMarketConfig && typeof fullPayload.stockMarketConfig === 'object') {
          queueClientDoc('stockMarketConfig', 'stock_market_config', fullPayload.stockMarketConfig, {
            stockMarketConfig: fullPayload.stockMarketConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.futuresMarketConfig && typeof fullPayload.futuresMarketConfig === 'object') {
          queueClientDoc('futuresMarketConfig', 'futures_market_config', fullPayload.futuresMarketConfig, {
            futuresMarketConfig: fullPayload.futuresMarketConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.pulseIndexConfig && typeof fullPayload.pulseIndexConfig === 'object') {
          queueClientDoc('pulseIndexConfig', 'pulse_index_config', fullPayload.pulseIndexConfig, {
            pulseIndexConfig: fullPayload.pulseIndexConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.supportConfig && typeof fullPayload.supportConfig === 'object') {
          queueClientDoc('supportConfig', 'support_config', fullPayload.supportConfig, {
            supportConfig: fullPayload.supportConfig,
            updatedAt: nowTs
          });
        }
        if (fullPayload.supportTickets && Array.isArray(fullPayload.supportTickets)) {
          queueClientDoc('supportTickets', 'support_tickets', fullPayload.supportTickets, {
            tickets: fullPayload.supportTickets,
            updatedAt: nowTs
          });
        }

        const publicMainPayload = sanitizePublicDeveloperControlPayload(fullPayload, nowTs);
        const hasGameRtpConfigPatch = Boolean(
          publicMainPayload.pulseIndexConfig ||
          publicMainPayload.limboConfig ||
          publicMainPayload.plinkoConfig ||
          publicMainPayload.chickenConfig ||
          publicMainPayload.kenoConfig ||
          publicMainPayload.slotEngineConfig
        );
        if (
          writeTasks.length > 0 ||
          hasGameRtpConfigPatch ||
          typeof publicMainPayload.hideDeveloperMode === 'boolean' ||
          Boolean(publicMainPayload.activeCampaignId) ||
          Boolean(publicMainPayload.aiGuardianConfig) ||
          Boolean(publicMainPayload.referralIdrConfig)
        ) {
          writeTasks.push({
            key: '__main__',
            docId: 'developer_control',
            hash: '',
            execute: () => safeSyncCleanDeveloperControlDoc(db, publicMainPayload, nowTs)
          });
        }

        if (writeTasks.length === 0) return;

        for (const task of writeTasks) {
          if (isFirestoreWritePaused()) break;
          try {
            await task.execute();
            if (task.key !== '__main__') {
              lastClientFirestoreHashes[task.key] = task.hash;
            }
            if (task.key === '__main__') {
              firestoreSucceeded = true;
            }
          } catch (err) {
            if (isFirestoreQuotaError(err)) {
              markFirestoreQuotaExhausted();
              break;
            }
            handleFirestoreError(err, OperationType.WRITE, `system_config/${task.docId}`);
          }
        }
      } catch (e) {
        if (isFirestoreQuotaError(e)) {
          markFirestoreQuotaExhausted();
        } else {
          handleFirestoreError(e, OperationType.WRITE, 'system_config');
        }
      }
    })();
    syncTasks.push(firestoreFallbackPromise);
  }

  // 4. Ensure network sync has sufficient time to complete (up to 4500ms) before UI returns
  await Promise.race([
    Promise.allSettled(syncTasks),
    new Promise((resolve) => setTimeout(resolve, 4500))
  ]);

  return {
    restOk: restSucceeded,
    firestoreOk: firestoreSucceeded || serverFirestoreSynced
  };
};

export const saveOffChainIdrEntryToFirestore = async (
  ledgerPatch: OffChainIdrLedgerMap,
  updatedAt: number = Date.now(),
  mirrorAccountBalances?: Record<string, any>
): Promise<{ ok: boolean; error?: string }> => {
  if (!ledgerPatch || typeof ledgerPatch !== 'object' || Object.keys(ledgerPatch).length === 0) {
    return { ok: false, error: 'Data Off-Chain IDR kosong.' };
  }
  if (!db || !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return { ok: false, error: 'Login Google Admin (defibonk@gmail.com) diperlukan.' };
  }
  const ts = Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now();
  try {
    await setDoc(
      doc(db, 'system_config', 'account_balances'),
      stripUndefinedDeep({
        offChainIdr: ledgerPatch,
        ...(mirrorAccountBalances && typeof mirrorAccountBalances === 'object'
          ? { balances: mirrorAccountBalances }
          : {}),
        updatedAt: ts
      }),
      { merge: true }
    );
    delete lastClientFirestoreHashes['accountBalances'];
    return { ok: true };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, 'system_config/account_balances');
    return { ok: false, error: err?.message || 'Gagal menyimpan Off-Chain IDR ke Firestore' };
  }
};

export const replaceGlobalAccountBalancesInFirestore = async (params: {
  balances: Record<string, any>;
  offChainIdr?: OffChainIdrLedgerMap;
  balanceMeta?: Record<string, any>;
  balanceResetEpoch?: number;
}): Promise<{ ok: boolean; error?: string }> => {
  if (!db || !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return { ok: false, error: 'Login Google Admin (defibonk@gmail.com) diperlukan untuk mengganti data Firestore.' };
  }
  const nowTs = Date.now();
  const cleanBalances = sanitizeAndMergeAccountBalances({}, params.balances || {}, nowTs, params.balanceMeta);
  const nextEpoch = Number(params.balanceResetEpoch || 0);
  try {
    let resolvedOffChainIdr: OffChainIdrLedgerMap = {};
    if (params.offChainIdr && typeof params.offChainIdr === 'object') {
      resolvedOffChainIdr = params.offChainIdr;
    } else {
      try {
        const curSnap = await getDoc(doc(db, 'system_config', 'account_balances'));
        if (curSnap.exists()) {
          const curData = curSnap.data() || {};
          if (curData.offChainIdr && typeof curData.offChainIdr === 'object') {
            resolvedOffChainIdr = curData.offChainIdr as OffChainIdrLedgerMap;
          }
        }
      } catch {}
    }
    // Full replace (merge: false) so removed/zeroed fake balances (e.g. Solana USDC, stale IDR) are permanently deleted from Firestore!
    await setDoc(
      doc(db, 'system_config', 'account_balances'),
      stripUndefinedDeep({
        balances: cleanBalances,
        offChainIdr: resolvedOffChainIdr,
        balanceMeta: params.balanceMeta && typeof params.balanceMeta === 'object' ? params.balanceMeta : {},
        ...(nextEpoch > 0 ? { balanceResetEpoch: nextEpoch } : {}),
        updatedAt: nowTs
      }),
      { merge: false }
    );
    // Strip any legacy duplicate accountBalances field from developer_control & publish balanceResetEpoch only when global reset requested.
    await setDoc(
      doc(db, 'system_config', 'developer_control'),
      {
        accountBalances: deleteField(),
        balanceMeta: deleteField(),
        ...(nextEpoch > 0 ? { balanceResetEpoch: nextEpoch } : {}),
        updatedAt: nowTs
      },
      { merge: true }
    );
    delete lastClientFirestoreHashes['accountBalances'];
    return { ok: true };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, 'system_config/account_balances');
    return { ok: false, error: err?.message || 'Gagal memperbarui Firestore' };
  }
};

export const purgeGlobalAccountBalancesDirect = async (params: {
  mode: 'asset' | 'wallet' | 'all';
  targetAddresses?: string[];
  networkId?: string;
  symbol?: string;
  ts?: number;
}): Promise<{
  ok: boolean;
  balances: Record<string, any>;
  offChainIdr?: OffChainIdrLedgerMap;
  balanceMeta: Record<string, any>;
  balanceResetEpoch?: number;
  error?: string;
}> => {
  const nowTs = Number(params.ts || Date.now());
  const mode = params.mode;
  const targetAddrSet = new Set<string>(
    (params.targetAddresses || []).map(a => String(a || '').trim().toLowerCase()).filter(Boolean)
  );
  const rawTargetNetLower = String(params.networkId || '').trim().toLowerCase();
  const targetNet = rawTargetNetLower ? normalizeSyncNetworkId(rawTargetNetLower) : '';
  const targetSym = String(params.symbol || '').toUpperCase().trim();

  if (!db || !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return {
      ok: false,
      balances: {},
      balanceMeta: {},
      error: 'Login Google Admin (defibonk@gmail.com) diperlukan untuk membersihkan Firestore.'
    };
  }

  try {
    let curBalances: Record<string, any> = {};
    let curOffChainIdr: OffChainIdrLedgerMap = {};
    let curMeta: Record<string, any> = {};
    let curEpoch = 0;

    if (mode !== 'all') {
      const snap = await getDoc(doc(db, 'system_config', 'account_balances'));
      if (snap.exists()) {
        const d = snap.data();
        if (d?.balances && typeof d.balances === 'object') curBalances = { ...d.balances };
        if (d?.offChainIdr && typeof d.offChainIdr === 'object') curOffChainIdr = JSON.parse(JSON.stringify(d.offChainIdr));
        if (d?.balanceMeta && typeof d.balanceMeta === 'object') curMeta = JSON.parse(JSON.stringify(d.balanceMeta));
        if (Number(d?.balanceResetEpoch || 0) > 0) curEpoch = Number(d.balanceResetEpoch);
      }
    }

    const setMeta = (addr: string, net: string, sym: string) => {
      const lowerA = String(addr || '').trim().toLowerCase();
      const normN = normalizeSyncNetworkId(net || 'base-mainnet');
      const upperS = String(sym || '').toUpperCase().trim();
      if (!lowerA || !upperS) return;
      if (!curMeta[lowerA] || typeof curMeta[lowerA] !== 'object') curMeta[lowerA] = {};
      if (!curMeta[lowerA][normN] || typeof curMeta[lowerA][normN] !== 'object') curMeta[lowerA][normN] = {};
      curMeta[lowerA][normN][upperS] = { updatedAt: nowTs, lastSource: 'admin_purge' };
    };

    let nextBalances: Record<string, any> = {};
    let nextEpoch = curEpoch;

    if (mode === 'all') {
      nextBalances = {};
      curMeta = {};
      nextEpoch = nowTs;
    } else if (mode === 'wallet') {
      Object.entries(curBalances).forEach(([k, netMap]) => {
        if (targetAddrSet.has(k.trim().toLowerCase())) {
          if (netMap && typeof netMap === 'object') {
            Object.entries(netMap as Record<string, any>).forEach(([nKey, tokMap]) => {
              if (tokMap && typeof tokMap === 'object') {
                Object.keys(tokMap as Record<string, any>).forEach(sKey => setMeta(k, nKey, sKey));
              }
            });
          }
          return;
        }
        nextBalances[k] = netMap;
      });
    } else if (mode === 'asset' && targetSym) {
      Object.entries(curBalances).forEach(([k, netMap]) => {
        const matchAddr = targetAddrSet.size === 0 || targetAddrSet.has(k.trim().toLowerCase());
        if (!netMap || typeof netMap !== 'object') return;
        const nextNetMap: Record<string, any> = {};
        Object.entries(netMap as Record<string, any>).forEach(([nKey, tokMap]) => {
          const rawNLower = String(nKey || '').trim().toLowerCase();
          const normN = normalizeSyncNetworkId(rawNLower);
          const matchNet =
            targetSym === 'IDR'
              ? true
              : (!targetNet || normN === targetNet || (rawTargetNetLower && rawNLower === rawTargetNetLower));
          if (!tokMap || typeof tokMap !== 'object') return;
          const nextTokMap: Record<string, any> = {};
          Object.entries(tokMap as Record<string, any>).forEach(([sKey, v]) => {
            if (matchAddr && matchNet && sKey.toUpperCase().trim() === targetSym) {
              setMeta(k, normN, targetSym);
              return;
            }
            nextTokMap[sKey] = v;
          });
          if (Object.keys(nextTokMap).length > 0) nextNetMap[nKey] = nextTokMap;
        });
        if (Object.keys(nextNetMap).length > 0) nextBalances[k] = nextNetMap;
      });
      targetAddrSet.forEach(a => {
        if (targetNet) setMeta(a, targetNet, targetSym);
      });
    }

    if (mode === 'all') {
      curOffChainIdr = {};
    } else if (mode === 'wallet') {
      targetAddrSet.forEach(a => {
        resolveOffChainIdrAddressVariants(a).forEach(v => {
          curOffChainIdr[v] = { balance: 0, updatedAt: nowTs, lastSource: 'admin_purge' };
        });
      });
    } else if (mode === 'asset' && targetSym === 'IDR') {
      if (targetAddrSet.size === 0) {
        Object.keys(curOffChainIdr).forEach(k => {
          curOffChainIdr[k] = { balance: 0, updatedAt: nowTs, lastSource: 'admin_purge' };
        });
      } else {
        targetAddrSet.forEach(a => {
          resolveOffChainIdrAddressVariants(a).forEach(v => {
            curOffChainIdr[v] = { balance: 0, updatedAt: nowTs, lastSource: 'admin_purge' };
          });
        });
      }
    }

    const fsRes = await replaceGlobalAccountBalancesInFirestore({
      balances: nextBalances,
      offChainIdr: curOffChainIdr,
      balanceMeta: curMeta,
      balanceResetEpoch: nextEpoch || undefined
    });
    if (!fsRes.ok) {
      return { ok: false, balances: nextBalances, offChainIdr: curOffChainIdr, balanceMeta: curMeta, balanceResetEpoch: nextEpoch || undefined, error: fsRes.error };
    }
    return {
      ok: true,
      balances: nextBalances,
      offChainIdr: curOffChainIdr,
      balanceMeta: curMeta,
      balanceResetEpoch: nextEpoch || undefined
    };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, 'system_config/account_balances');
    return { ok: false, balances: {}, balanceMeta: {}, error: err?.message || 'Gagal membersihkan Firestore' };
  }
};

export const fetchGlobalAccountBalancesFromFirestore = async (): Promise<{
  ok: boolean;
  balances: Record<string, any>;
  offChainIdr: OffChainIdrLedgerMap;
  balanceMeta: Record<string, any>;
  balanceResetEpoch: number;
  error?: string;
}> => {
  if (!db || !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return {
      ok: false,
      balances: {},
      offChainIdr: {},
      balanceMeta: {},
      balanceResetEpoch: 0,
      error: 'Login Google Admin diperlukan untuk membaca daftar wallet dari Cloud Firestore.'
    };
  }
  try {
    const snap = await getDoc(doc(db, 'system_config', 'account_balances'));
    if (!snap.exists()) {
      return { ok: true, balances: {}, offChainIdr: {}, balanceMeta: {}, balanceResetEpoch: 0 };
    }
    const d = snap.data() || {};
    return {
      ok: true,
      balances: d.balances && typeof d.balances === 'object' ? d.balances : {},
      offChainIdr: d.offChainIdr && typeof d.offChainIdr === 'object' ? (d.offChainIdr as OffChainIdrLedgerMap) : {},
      balanceMeta: d.balanceMeta && typeof d.balanceMeta === 'object' ? d.balanceMeta : {},
      balanceResetEpoch: Number(d.balanceResetEpoch || 0) || 0
    };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.GET, 'system_config/account_balances');
    return {
      ok: false,
      balances: {},
      offChainIdr: {},
      balanceMeta: {},
      balanceResetEpoch: 0,
      error: err?.message || 'Gagal membaca daftar saldo dari Firestore'
    };
  }
};

export const forceSaveReferralIdrConfigToFirestore = async (
  config: Record<string, any>
): Promise<{ ok: boolean; error?: string }> => {
  if (!db || !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return { ok: false, error: 'Login Google Admin (defibonk@gmail.com) diperlukan untuk menyimpan ke Cloud Firestore.' };
  }
  const nowTs = Number(config?.updatedAt || Date.now());
  const normalized = { ...config, updatedAt: nowTs };
  try {
    try {
      localStorage.setItem('baserocky_referral_idr_config_v1', JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent('baserocky_referral_idr_updated', { detail: normalized }));
    } catch {}
    await safeSyncCleanDeveloperControlDoc(
      db,
      {
        referralIdrConfig: normalized,
        sectionTimestamps: { referralIdrConfig: nowTs }
      },
      nowTs
    );
    return { ok: true };
  } catch (err: any) {
    if (isFirestoreQuotaError(err)) {
      markFirestoreQuotaExhausted();
    } else {
      handleFirestoreError(err, OperationType.WRITE, 'system_config/developer_control');
    }
    return { ok: false, error: err?.message || 'Gagal menyimpan konfigurasi ke Cloud Firestore' };
  }
};

export const fetchReferralIdrConfigFromFirestore = async (): Promise<Record<string, any> | null> => {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'system_config', 'developer_control'));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    if (data.referralIdrConfig && typeof data.referralIdrConfig === 'object') {
      try {
        localStorage.setItem('baserocky_referral_idr_config_v1', JSON.stringify(data.referralIdrConfig));
      } catch {}
      return data.referralIdrConfig as Record<string, any>;
    }
    return null;
  } catch {
    return null;
  }
};

export const fetchLoanConfigFromFirestore = async (): Promise<Record<string, any> | null> => {
  if (!db) return null;
  try {
    const [lcSnap, devSnap] = await Promise.all([
      getDoc(doc(db, 'system_config', 'loan_config')).catch(() => null),
      getDoc(doc(db, 'system_config', 'developer_control')).catch(() => null)
    ]);
    const lcRaw = lcSnap && lcSnap.exists() ? (lcSnap.data() || {}) : null;
    const lcObj = lcRaw ? (lcRaw.loanConfig && typeof lcRaw.loanConfig === 'object' ? lcRaw.loanConfig : lcRaw) : null;
    const devRaw = devSnap && devSnap.exists() ? (devSnap.data() || {}) : null;
    const devObj = devRaw && devRaw.loanConfig && typeof devRaw.loanConfig === 'object' ? devRaw.loanConfig : null;
    if (lcObj && devObj) {
      return Number(lcObj.updatedAt || 0) >= Number(devObj.updatedAt || 0) ? lcObj : devObj;
    }
    return lcObj || devObj || null;
  } catch {
    return null;
  }
};

export const fetchLoanPositionsFromFirestore = async (): Promise<{ ok: boolean; positions: any[]; error?: string }> => {
  if (!db || !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return { ok: false, positions: [], error: 'Login Google Admin diperlukan untuk membaca posisi pinjaman dari Firestore.' };
  }
  try {
    const snap = await getDoc(doc(db, 'system_config', 'loan_positions'));
    if (!snap.exists()) return { ok: true, positions: [] };
    const data = snap.data() || {};
    return {
      ok: true,
      positions: Array.isArray(data.positions) ? data.positions : []
    };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.GET, 'system_config/loan_positions');
    return { ok: false, positions: [], error: err?.message || 'Gagal membaca posisi pinjaman dari Firestore' };
  }
};

export const saveLoanPositionsToFirestore = async (positions: any[]): Promise<{ ok: boolean; error?: string }> => {
  if (!db || !isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
    return { ok: false, error: 'Login Google Admin diperlukan.' };
  }
  try {
    await setDoc(
      doc(db, 'system_config', 'loan_positions'),
      stripUndefinedDeep({
        positions: Array.isArray(positions) ? positions : [],
        updatedAt: Date.now()
      }),
      { merge: true }
    );
    return { ok: true };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, 'system_config/loan_positions');
    return { ok: false, error: err?.message || 'Gagal menyimpan posisi pinjaman ke Firestore' };
  }
};

export const saveQRISConfigGlobally = async (config: QRISMerchantConfig): Promise<void> => {
  await broadcastDeveloperControlGlobally({ qrisConfig: config });
};

export const globalDeveloperSyncService = {
  broadcastUpdate: broadcastDeveloperControlGlobally,
  subscribe: subscribeToDeveloperControl,
  saveQRIS: saveQRISConfigGlobally,
  fetchAccountBalances: fetchGlobalAccountBalancesFromFirestore,
  replaceAccountBalances: replaceGlobalAccountBalancesInFirestore,
  purgeAccountBalancesDirect: purgeGlobalAccountBalancesDirect,
  forceSaveReferralIdrConfig: forceSaveReferralIdrConfigToFirestore,
  fetchReferralIdrConfig: fetchReferralIdrConfigFromFirestore,
  fetchLoanConfig: fetchLoanConfigFromFirestore,
  fetchLoanPositions: fetchLoanPositionsFromFirestore,
  saveLoanPositions: saveLoanPositionsToFirestore
};
