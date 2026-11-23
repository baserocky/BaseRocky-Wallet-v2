import {
  AssetVerificationBadge,
  FuturesMarketAdminConfig,
  FuturesMarketPair,
  FuturesOverrideControl
} from '../types';
import {
  DEFAULT_PRICES,
  FUTURES_PAIRS_CATALOG,
  fetchLiveCryptoPrices,
  getCachedPrice,
  getCustomPriceOverrides,
  getLastGlobalLivePrice,
  isTokenPriceLocked,
  setCustomTokenPrice,
  setFuturesGlobalAutoSyncEnabled,
  setTokenPriceLock
} from './liveMarket';
import { getCustomFuturesPairs, stripUndefinedDeep } from './tradingBotService';

export const STORAGE_FUTURES_ADMIN_CONFIG_KEY = 'baserocky_futures_market_admin_config_v1';

const STOCK_PERP_SYMBOLS = new Set(['QQQ', 'SPY', 'NVDA', 'MU', 'AMD', 'SPCX', 'AAPL', 'SNDK', 'TSLA', 'MSFT', 'GOOGL', 'AMZN', 'META', 'COIN', 'GLD', 'SLV', 'USO', 'TLT']);

export const DEFAULT_FUTURES_MARKET_ADMIN_CONFIG: FuturesMarketAdminConfig = {
  globalAutoSyncEnabled: true,
  overrides: {},
  updatedAt: 0
};

function sanitizeClientTimestamp(ts: any, fallback = 0): number {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  const maxAllowed = Date.now() + 3600_000;
  return num > maxAllowed ? Date.now() : num;
}

function roundFuturesPrice(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (price >= 100) return Number(price.toFixed(2));
  if (price >= 1) return Number(price.toFixed(4));
  if (price >= 0.01) return Number(price.toFixed(5));
  if (price >= 0.0001) return Number(price.toFixed(6));
  return Number(price.toPrecision(8));
}

export function normalizeFuturesMarketConfig(
  raw?: Partial<FuturesMarketAdminConfig> | null
): FuturesMarketAdminConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanOverrides: Record<string, FuturesOverrideControl> = {};

  if (src.overrides && typeof src.overrides === 'object') {
    Object.entries(src.overrides).forEach(([k, v]) => {
      const sym = String(k || '').toUpperCase().replace('/USDT', '').trim();
      if (!sym || !v || typeof v !== 'object') return;
      const srcVal = v.globalSource;
      const validSource =
        srcVal === 'auto' ||
        srcVal === 'binance' ||
        srcVal === 'yahoo' ||
        srcVal === 'dexscreener' ||
        srcVal === 'coingecko'
          ? srcVal
          : undefined;

      const rawBadge = (v as any).verificationBadge;
      const validBadge: AssetVerificationBadge | undefined =
        rawBadge === 'none' || rawBadge === 'blue' || rawBadge === 'green' || rawBadge === 'gold'
          ? rawBadge
          : undefined;

      const isLockedMode = v.mode === 'locked';
      cleanOverrides[sym] = {
        symbol: sym,
        mode: isLockedMode ? 'locked' : 'live',
        ...(isLockedMode && typeof v.manualPriceUsd === 'number' && Number.isFinite(v.manualPriceUsd) && v.manualPriceUsd >= 0
          ? { manualPriceUsd: v.manualPriceUsd }
          : {}),
        ...(isLockedMode && typeof v.change24h === 'number' && Number.isFinite(v.change24h)
          ? { change24h: Number(v.change24h.toFixed(2)) }
          : {}),
        ...(validSource ? { globalSource: validSource } : {}),
        ...(typeof v.globalSymbol === 'string' && v.globalSymbol.trim()
          ? { globalSymbol: v.globalSymbol.trim().toUpperCase() }
          : {}),
        ...(typeof v.isPopular === 'boolean' ? { isPopular: v.isPopular } : {}),
        ...(validBadge ? { verificationBadge: validBadge } : {}),
        ...(typeof v.hidden === 'boolean' ? { hidden: v.hidden } : {}),
        ...(typeof v.updatedAt === 'number' ? { updatedAt: sanitizeClientTimestamp(v.updatedAt, Date.now()) } : {})
      };
    });
  }

  return {
    globalAutoSyncEnabled: src.globalAutoSyncEnabled !== false,
    overrides: cleanOverrides,
    updatedAt: typeof src.updatedAt === 'number' ? sanitizeClientTimestamp(src.updatedAt, 0) : 0
  };
}

function loadLocalFuturesAdminConfig(): FuturesMarketAdminConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_FUTURES_MARKET_ADMIN_CONFIG };
  try {
    const raw = localStorage.getItem(STORAGE_FUTURES_ADMIN_CONFIG_KEY);
    if (raw) {
      return normalizeFuturesMarketConfig(JSON.parse(raw));
    }
  } catch {}
  return { ...DEFAULT_FUTURES_MARKET_ADMIN_CONFIG };
}

let futuresAdminConfig: FuturesMarketAdminConfig = loadLocalFuturesAdminConfig();
setFuturesGlobalAutoSyncEnabled(futuresAdminConfig.globalAutoSyncEnabled);

export function getFuturesMarketAdminConfig(): FuturesMarketAdminConfig {
  return futuresAdminConfig;
}

export function resolveFuturesPairMode(
  pair: Pick<FuturesMarketPair, 'baseSymbol' | 'symbol' | 'isPriceLocked' | 'priceMovementMode' | 'isCustom'>,
  cfg: FuturesMarketAdminConfig = futuresAdminConfig
): 'live' | 'locked' {
  const base = String(pair.baseSymbol || pair.symbol || '').toUpperCase().replace('/USDT', '').trim();
  const ov = cfg.overrides?.[base];
  if (ov?.mode === 'locked' || ov?.mode === 'live') {
    return ov.mode;
  }
  if (isTokenPriceLocked(base)) return 'locked';
  if (pair.isPriceLocked || pair.priceMovementMode === 'locked') return 'locked';
  // Custom tokens default strictly to Admin-controlled unless explicitly switched to 'live'
  if (pair.isCustom) return 'locked';
  return 'live';
}

export function resolveAssetVerificationBadge(
  pair: Pick<FuturesMarketPair, 'baseSymbol' | 'symbol' | 'verificationBadge' | 'isPopular'>,
  cfg: FuturesMarketAdminConfig = futuresAdminConfig
): AssetVerificationBadge {
  const base = String(pair.baseSymbol || pair.symbol || '').toUpperCase().replace('/USDT', '').trim();
  const ov = cfg.overrides?.[base];
  if (ov?.verificationBadge) {
    return ov.verificationBadge;
  }
  if (pair.verificationBadge) {
    return pair.verificationBadge;
  }
  if (pair.isPopular) {
    return 'blue';
  }
  return 'none';
}

export function getAssetVerificationBadgeBySymbol(
  symbol: string,
  cfg: FuturesMarketAdminConfig = futuresAdminConfig
): AssetVerificationBadge {
  const base = String(symbol || '').toUpperCase().replace('/USDT', '').trim();
  if (!base) return 'none';
  const ov = cfg.overrides?.[base];
  if (ov?.verificationBadge) return ov.verificationBadge;
  const custom = getCustomFuturesPairs().find(
    (p) => (p.baseSymbol || '').toUpperCase().trim() === base
  );
  if (custom) return resolveAssetVerificationBadge(custom, cfg);
  const def = FUTURES_PAIRS_CATALOG.find(
    (p) => (p.baseSymbol || '').toUpperCase().trim() === base
  );
  if (def) return resolveAssetVerificationBadge(def, cfg);
  return 'none';
}

export function getFuturesGlobalFeedLabel(
  pair: Pick<FuturesMarketPair, 'baseSymbol' | 'symbol' | 'globalSource' | 'globalSymbol' | 'contractAddress'>,
  cfg: FuturesMarketAdminConfig = futuresAdminConfig
): string {
  const base = String(pair.baseSymbol || pair.symbol || '').toUpperCase().replace('/USDT', '').trim();
  const ov = cfg.overrides?.[base];
  const src = ov?.globalSource || pair.globalSource || 'auto';
  if (src === 'yahoo' || (src === 'auto' && STOCK_PERP_SYMBOLS.has(base))) {
    return 'Yahoo Finance (US/ETF)';
  }
  if (src === 'dexscreener' || (src === 'auto' && Boolean(pair.contractAddress))) {
    return 'DexScreener On-Chain';
  }
  if (src === 'coingecko') {
    return 'CoinGecko Global';
  }
  if (src === 'binance') {
    return 'Binance Spot/Perps';
  }
  return 'Auto Global Feed';
}

function collectDescriptors(
  cfg: FuturesMarketAdminConfig = futuresAdminConfig
): Array<{ baseSymbol: string; globalSource?: string; globalSymbol?: string; contractAddress?: string; networkId?: string }> {
  const map = new Map<string, { baseSymbol: string; globalSource?: string; globalSymbol?: string; contractAddress?: string; networkId?: string }>();
  const custom = getCustomFuturesPairs();
  const all = [...custom, ...FUTURES_PAIRS_CATALOG];

  all.forEach((p) => {
    const base = String(p.baseSymbol || p.symbol || '').toUpperCase().replace('/USDT', '').trim();
    if (!base) return;
    if (resolveFuturesPairMode(p, cfg) === 'locked') return;
    const ov = cfg.overrides?.[base];
    map.set(base, {
      baseSymbol: base,
      globalSource: ov?.globalSource || p.globalSource || 'auto',
      globalSymbol: ov?.globalSymbol || p.globalSymbol || '',
      contractAddress: p.contractAddress || '',
      networkId: p.networkId || ''
    });
  });

  Object.entries(cfg.overrides || {}).forEach(([k, ov]) => {
    const base = k.toUpperCase().trim();
    if (!base) return;
    if (ov?.mode === 'locked' || isTokenPriceLocked(base)) {
      map.delete(base);
      return;
    }
    const existing = map.get(base);
    map.set(base, {
      baseSymbol: base,
      globalSource: ov.globalSource || existing?.globalSource || 'auto',
      globalSymbol: ov.globalSymbol || existing?.globalSymbol || '',
      contractAddress: existing?.contractAddress || '',
      networkId: existing?.networkId || ''
    });
  });

  return Array.from(map.values());
}

export interface ExchangeTokenLookupCandidate {
  symbol: string;
  pairSymbol: string;
  name: string;
  logoUrl?: string;
  priceUsd: number;
  change24h: number;
  high24h?: number;
  low24h?: number;
  volumeRawUsd?: number;
  volume24hUsd: string;
  marketCapUsd?: number;
  liquidityUsd?: number;
  networkId: string;
  contractAddress?: string;
  decimals: number;
  maxLeverage: number;
  globalSource: 'binance' | 'coingecko' | 'dexscreener' | 'yahoo';
  globalSymbol: string;
  sourceLabel: string;
}

export async function lookupExchangeToken(
  query: string,
  networkId?: string
): Promise<{ success: boolean; query: string; bestMatch: ExchangeTokenLookupCandidate | null; candidates: ExchangeTokenLookupCandidate[]; error?: string }> {
  const cleanQ = String(query || '').trim();
  if (!cleanQ) {
    return { success: false, query: '', bestMatch: null, candidates: [], error: 'Masukkan simbol atau alamat kontrak token.' };
  }
  const params = new URLSearchParams({ q: cleanQ });
  if (networkId && networkId.trim()) {
    params.set('networkId', networkId.trim());
  }
  const res = await fetch(`/api/markets/lookup?${params.toString()}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000)
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    return {
      success: false,
      query: cleanQ,
      bestMatch: null,
      candidates: [],
      error: data?.error || 'Token tidak ditemukan di bursa.'
    };
  }
  return {
    success: true,
    query: cleanQ,
    bestMatch: data.bestMatch || null,
    candidates: Array.isArray(data.candidates) ? data.candidates : []
  };
}

export async function syncFuturesGlobalMarketNow(): Promise<void> {
  if (typeof window === 'undefined') return;
  const descriptors = collectDescriptors(futuresAdminConfig);
  await fetchLiveCryptoPrices(true, descriptors);
}

export function applyFuturesMarketAdminConfig(
  incomingCfg: Partial<FuturesMarketAdminConfig> | null | undefined,
  options: { saveLocal?: boolean; resyncLive?: boolean; isRemoteSync?: boolean } = {}
): FuturesMarketAdminConfig {
  const { saveLocal = true, resyncLive = true, isRemoteSync = false } = options;
  const normalized = normalizeFuturesMarketConfig(incomingCfg);
  const prevOverrides = futuresAdminConfig.overrides || {};
  const existingOverrides = getCustomPriceOverrides();
  const cfgFallbackTs = sanitizeClientTimestamp(normalized.updatedAt, 0);

  // Guard against stale futuresMarketConfig overriding genuinely newer local manual edits only when not passively hydrating from server
  if (!isRemoteSync) {
    Object.entries(normalized.overrides).forEach(([sym, ov]) => {
      const localPo = existingOverrides[sym];
      const localPoTs = sanitizeClientTimestamp(localPo?.updatedAt, 0);
      const ovTs = sanitizeClientTimestamp(ov.updatedAt, cfgFallbackTs);
      if (localPo && localPo.isLocked && localPoTs > ovTs && ov.mode === 'live') {
        normalized.overrides[sym] = {
          ...ov,
          mode: 'locked',
          manualPriceUsd: localPo.priceUsd >= 0 ? localPo.priceUsd : ov.manualPriceUsd,
          change24h: Number.isFinite(localPo.change24h) ? localPo.change24h : ov.change24h,
          updatedAt: localPoTs
        };
      }
    });
  }

  futuresAdminConfig = normalized;
  setFuturesGlobalAutoSyncEnabled(normalized.globalAutoSyncEnabled);

  // Unlock symbols that explicitly transitioned from locked -> live
  Object.keys(prevOverrides).forEach((sym) => {
    const wasLocked = prevOverrides[sym]?.mode === 'locked';
    const nextOv = normalized.overrides[sym];
    const isNowLocked = nextOv?.mode === 'locked';
    const localPoTs = sanitizeClientTimestamp(existingOverrides[sym]?.updatedAt, 0);
    const nextOvTs = sanitizeClientTimestamp(nextOv?.updatedAt, cfgFallbackTs);
    if (wasLocked && !isNowLocked && (nextOvTs === 0 || nextOvTs >= localPoTs)) {
      setTokenPriceLock(sym, false, {
        skipServerSync: true,
        skipResync: true,
        skipLocalTimestamp: isRemoteSync,
        updatedAt: nextOvTs || Date.now()
      });
    }
  });

  // Apply explicit overrides to liveMarket
  Object.entries(normalized.overrides).forEach(([sym, ov]) => {
    const localPo = existingOverrides[sym];
    const localPoTs = sanitizeClientTimestamp(localPo?.updatedAt, 0);
    const ovTs = sanitizeClientTimestamp(ov.updatedAt, cfgFallbackTs);

    if (ov.mode === 'locked') {
      if (localPo && localPo.isLocked && localPoTs > ovTs && localPo.priceUsd >= 0) {
        return;
      }
      const cachedQuote = getCachedPrice(sym);
      const fallbackPrice =
        cachedQuote?.priceUsd ??
        DEFAULT_PRICES[sym]?.priceUsd ??
        1;
      const targetPrice =
        typeof ov.manualPriceUsd === 'number' && ov.manualPriceUsd >= 0
          ? ov.manualPriceUsd
          : fallbackPrice;
      const targetChange =
        typeof ov.change24h === 'number' && Number.isFinite(ov.change24h)
          ? ov.change24h
          : (cachedQuote?.change24h || 0);

      // Avoid redundant writes during passive polling when nothing changed
      if (
        isRemoteSync &&
        isTokenPriceLocked(sym) &&
        localPo?.isLocked &&
        localPo.priceUsd === targetPrice &&
        Number(localPo.change24h || 0) === Number(targetChange || 0) &&
        cachedQuote?.priceUsd === targetPrice
      ) {
        return;
      }

      setCustomTokenPrice(sym, targetPrice, targetChange, true, {
        skipServerSync: true,
        skipLocalTimestamp: isRemoteSync,
        updatedAt: ovTs || Date.now()
      });
    } else if (ov.mode === 'live') {
      if ((isTokenPriceLocked(sym) || (localPo && !localPo.isLocked)) && (ovTs === 0 || ovTs >= localPoTs)) {
        setTokenPriceLock(sym, false, {
          skipServerSync: true,
          skipResync: true,
          skipLocalTimestamp: isRemoteSync,
          updatedAt: ovTs || Date.now()
        });
      }
    }
  });

  if (saveLocal && typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_FUTURES_ADMIN_CONFIG_KEY, JSON.stringify(stripUndefinedDeep(normalized)));
      if (!isRemoteSync) {
        localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(Date.now()));
      }
    } catch {}
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('futures-market-config-updated', { detail: normalized }));
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: getCustomFuturesPairs() }));
  }

  if (resyncLive && normalized.globalAutoSyncEnabled) {
    void syncFuturesGlobalMarketNow();
  }

  return futuresAdminConfig;
}

export function buildUpdatedFuturesPairModeConfig(
  baseSymbol: string,
  mode: 'live' | 'locked',
  manualInput?: { priceUsd?: number; change24h?: number },
  metadataPatch?: Partial<Pick<FuturesOverrideControl, 'globalSource' | 'globalSymbol' | 'isPopular' | 'verificationBadge' | 'hidden'>>
): FuturesMarketAdminConfig {
  const sym = (baseSymbol || '').toUpperCase().replace('/USDT', '').trim();
  const prevOv = futuresAdminConfig.overrides[sym] || { symbol: sym, mode: 'live' as const };
  const cached = getCachedPrice(sym);
  const cachedGlobal = getLastGlobalLivePrice(sym);
  const nowTs = Date.now();

  let nextOv: FuturesOverrideControl = {
    ...prevOv,
    ...(metadataPatch || {}),
    symbol: sym,
    mode,
    updatedAt: nowTs
  };

  if (mode === 'locked') {
    const hasExplicitPrice =
      manualInput?.priceUsd !== undefined &&
      Number.isFinite(manualInput.priceUsd) &&
      manualInput.priceUsd >= 0;
    const rawUsd = hasExplicitPrice
      ? Number(manualInput!.priceUsd)
      : (cached?.priceUsd ?? cachedGlobal?.priceUsd ?? DEFAULT_PRICES[sym]?.priceUsd ?? 1);
    const usdVal = hasExplicitPrice ? rawUsd : roundFuturesPrice(rawUsd);
    const c24 =
      manualInput?.change24h !== undefined && Number.isFinite(manualInput.change24h)
        ? Number(manualInput.change24h.toFixed(2))
        : Number((cached?.change24h ?? prevOv.change24h ?? 0).toFixed(2));

    nextOv = {
      ...nextOv,
      manualPriceUsd: usdVal,
      change24h: c24
    };
  } else {
    delete nextOv.manualPriceUsd;
    delete nextOv.change24h;
  }

  const nextCfg: FuturesMarketAdminConfig = {
    ...futuresAdminConfig,
    updatedAt: nowTs,
    overrides: {
      ...futuresAdminConfig.overrides,
      [sym]: nextOv
    }
  };

  return applyFuturesMarketAdminConfig(nextCfg, {
    saveLocal: true,
    resyncLive: mode === 'live'
  });
}

export function buildUpdatedFuturesPairMetadataConfig(
  baseSymbol: string,
  patch: Partial<Pick<FuturesOverrideControl, 'globalSource' | 'globalSymbol' | 'isPopular' | 'verificationBadge' | 'hidden'>>
): FuturesMarketAdminConfig {
  const sym = (baseSymbol || '').toUpperCase().replace('/USDT', '').trim();
  const prevOv = futuresAdminConfig.overrides[sym] || {
    symbol: sym,
    mode: isTokenPriceLocked(sym) ? ('locked' as const) : ('live' as const)
  };

  const nextOv: FuturesOverrideControl = {
    ...prevOv,
    ...patch,
    symbol: sym,
    updatedAt: Date.now()
  };

  if (nextOv.mode !== 'locked') {
    delete nextOv.manualPriceUsd;
    delete nextOv.change24h;
  }

  if (patch.globalSymbol !== undefined && !patch.globalSymbol.trim()) {
    delete nextOv.globalSymbol;
  }

  const nextCfg: FuturesMarketAdminConfig = {
    ...futuresAdminConfig,
    updatedAt: Date.now(),
    overrides: {
      ...futuresAdminConfig.overrides,
      [sym]: nextOv
    }
  };

  return applyFuturesMarketAdminConfig(nextCfg, {
    saveLocal: true,
    resyncLive: Boolean(patch.globalSource || patch.globalSymbol !== undefined)
  });
}

export function initFuturesMarketControlService(): void {
  if (typeof window === 'undefined') return;
  futuresAdminConfig = loadLocalFuturesAdminConfig();
  applyFuturesMarketAdminConfig(futuresAdminConfig, { saveLocal: false, resyncLive: true, isRemoteSync: true });
}
