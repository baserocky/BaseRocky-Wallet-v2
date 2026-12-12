import { FuturesMarketPair } from '../types';
import { adminFetch, isAdminSessionActiveSync } from './adminAuthService';
import { isServerRpcProxyAvailable } from './networks';

export interface LivePriceData {
  symbol: string;
  priceUsd: number;
  change24h: number;
  high24h?: number;
  low24h?: number;
  volume24h?: number;
  marketCapUsd?: number;
  liquidityUsd?: number;
  pairAddress?: string;
  chainId?: string;
  contractAddress?: string;
  source?: string;
  direction?: 'up' | 'down' | 'neutral';
  lastUpdated?: number;
}

export const FUTURES_PAIRS_CATALOG: FuturesMarketPair[] = [
  {
    symbol: 'BTC/USDT',
    baseSymbol: 'BTC',
    name: 'Bitcoin Perpetual',
    maxLeverage: 125,
    fundingRate: 0.0001,
    volume24hUsd: '4.2B',
    openInterestUsd: 850000000,
    pricePrecision: 1,
    isPopular: true,
    verificationBadge: 'gold'
  },
  {
    symbol: 'ETH/USDT',
    baseSymbol: 'ETH',
    name: 'Ethereum Perpetual',
    maxLeverage: 100,
    fundingRate: 0.00012,
    volume24hUsd: '2.1B',
    openInterestUsd: 420000000,
    pricePrecision: 2,
    isPopular: true,
    verificationBadge: 'gold'
  },
  {
    symbol: 'SOL/USDT',
    baseSymbol: 'SOL',
    name: 'Solana Perpetual',
    maxLeverage: 75,
    fundingRate: 0.00015,
    volume24hUsd: '950M',
    openInterestUsd: 190000000,
    pricePrecision: 2,
    isPopular: true,
    verificationBadge: 'blue'
  },
  {
    symbol: 'BROCK/USDT',
    baseSymbol: 'BROCK',
    name: 'BaseRocky Perpetual',
    maxLeverage: 50,
    fundingRate: 0.0002,
    volume24hUsd: '45M',
    openInterestUsd: 12000000,
    pricePrecision: 6,
    isPopular: true,
    verificationBadge: 'gold'
  },
  {
    symbol: 'BNB/USDT',
    baseSymbol: 'BNB',
    name: 'BNB Perpetual',
    maxLeverage: 75,
    fundingRate: 0.0001,
    volume24hUsd: '410M',
    openInterestUsd: 85000000,
    pricePrecision: 2,
    verificationBadge: 'green'
  },
  {
    symbol: 'ARB/USDT',
    baseSymbol: 'ARB',
    name: 'Arbitrum Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00012,
    volume24hUsd: '185M',
    openInterestUsd: 38000000,
    pricePrecision: 4
  },
  {
    symbol: 'DOGE/USDT',
    baseSymbol: 'DOGE',
    name: 'Dogecoin Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00018,
    volume24hUsd: '320M',
    openInterestUsd: 65000000,
    pricePrecision: 5
  },
  {
    symbol: 'PEPE/USDT',
    baseSymbol: 'PEPE',
    name: 'Pepe Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00025,
    volume24hUsd: '180M',
    openInterestUsd: 42000000,
    pricePrecision: 8
  },
  {
    symbol: 'QQQ/USDT',
    baseSymbol: 'QQQ',
    name: 'Invesco QQQ Trust Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00012,
    volume24hUsd: '46.38B',
    openInterestUsd: 210000000,
    pricePrecision: 2,
    isPopular: true,
    verificationBadge: 'blue'
  },
  {
    symbol: 'SPY/USDT',
    baseSymbol: 'SPY',
    name: 'SPDR S&P 500 ETF Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00010,
    volume24hUsd: '42.79B',
    openInterestUsd: 310000000,
    pricePrecision: 2,
    isPopular: true,
    verificationBadge: 'blue'
  },
  {
    symbol: 'NVDA/USDT',
    baseSymbol: 'NVDA',
    name: 'NVIDIA Corp Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00015,
    volume24hUsd: '33.63B',
    openInterestUsd: 450000000,
    pricePrecision: 2,
    isPopular: true,
    verificationBadge: 'blue'
  },
  {
    symbol: 'AAPL/USDT',
    baseSymbol: 'AAPL',
    name: 'Apple Inc Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00008,
    volume24hUsd: '15.20B',
    openInterestUsd: 190000000,
    pricePrecision: 2,
    isPopular: true,
    verificationBadge: 'blue'
  },
  {
    symbol: 'TSLA/USDT',
    baseSymbol: 'TSLA',
    name: 'Tesla Inc Perpetual',
    maxLeverage: 50,
    fundingRate: 0.00018,
    volume24hUsd: '28.40B',
    openInterestUsd: 280000000,
    pricePrecision: 2,
    isPopular: true,
    verificationBadge: 'blue'
  }
];

export const DEFAULT_PRICES: Record<string, LivePriceData> = {
  BTC: { symbol: 'BTC', priceUsd: 81014.00, change24h: 2.45, high24h: 82500, low24h: 79800, volume24h: 4200000000 },
  ETH: { symbol: 'ETH', priceUsd: 2650.00, change24h: 1.82, high24h: 2720, low24h: 2590, volume24h: 2100000000 },
  SOL: { symbol: 'SOL', priceUsd: 182.50, change24h: 5.64, high24h: 188.0, low24h: 174.2, volume24h: 950000000 },
  BROCK: { symbol: 'BROCK', priceUsd: 0.00045, change24h: 12.50, high24h: 0.00049, low24h: 0.00041, volume24h: 45000000 },
  BNB: { symbol: 'BNB', priceUsd: 740.20, change24h: 1.25, high24h: 755.0, low24h: 730.0, volume24h: 410000000 },
  BONK: { symbol: 'BONK', priceUsd: 0.0000215, change24h: 3.40, high24h: 0.0000228, low24h: 0.0000201, volume24h: 95000000 },
  ARB: { symbol: 'ARB', priceUsd: 0.78, change24h: -1.25, high24h: 0.82, low24h: 0.76, volume24h: 185000000 },
  DOGE: { symbol: 'DOGE', priceUsd: 0.142, change24h: 3.12, high24h: 0.148, low24h: 0.138, volume24h: 320000000 },
  PEPE: { symbol: 'PEPE', priceUsd: 0.0000105, change24h: 8.40, high24h: 0.0000112, low24h: 0.0000098, volume24h: 180000000 },
  QQQ: { symbol: 'QQQ', priceUsd: 679.89, change24h: 0.45, high24h: 682.10, low24h: 674.20, volume24h: 46380000000 },
  SPY: { symbol: 'SPY', priceUsd: 754.37, change24h: 0.38, high24h: 756.80, low24h: 749.50, volume24h: 42790000000 },
  NVDA: { symbol: 'NVDA', priceUsd: 162.85, change24h: -2.01, high24h: 168.40, low24h: 161.50, volume24h: 33630000000 },
  MU: { symbol: 'MU', priceUsd: 778.31, change24h: 0.94, high24h: 782.00, low24h: 769.40, volume24h: 30970000000 },
  AMD: { symbol: 'AMD', priceUsd: 534.06, change24h: 1.85, high24h: 539.20, low24h: 524.10, volume24h: 20540000000 },
  SPCX: { symbol: 'SPCX', priceUsd: 139.11, change24h: 1.42, high24h: 141.00, low24h: 136.50, volume24h: 15500000000 },
  AAPL: { symbol: 'AAPL', priceUsd: 356.27, change24h: 0.62, high24h: 359.10, low24h: 352.40, volume24h: 15200000000 },
  SNDK: { symbol: 'SNDK', priceUsd: 885.01, change24h: 1.15, high24h: 892.00, low24h: 874.20, volume24h: 12800000000 },
  TSLA: { symbol: 'TSLA', priceUsd: 390.22, change24h: 2.15, high24h: 396.50, low24h: 382.10, volume24h: 28400000000 },
  MSFT: { symbol: 'MSFT', priceUsd: 523.88, change24h: 0.88, high24h: 527.40, low24h: 518.90, volume24h: 19200000000 },
  GOOGL: { symbol: 'GOOGL', priceUsd: 295.77, change24h: 0.74, high24h: 298.50, low24h: 292.10, volume24h: 16800000000 },
  AMZN: { symbol: 'AMZN', priceUsd: 266.66, change24h: 1.12, high24h: 269.40, low24h: 263.10, volume24h: 21500000000 },
  META: { symbol: 'META', priceUsd: 641.69, change24h: 1.48, high24h: 648.00, low24h: 634.50, volume24h: 18900000000 },
  COIN: { symbol: 'COIN', priceUsd: 127.65, change24h: 2.40, high24h: 131.20, low24h: 124.80, volume24h: 14100000000 },
  POL: { symbol: 'POL', priceUsd: 0.42, change24h: 0.85, high24h: 0.44, low24h: 0.41, volume24h: 65000000 },
  MATIC: { symbol: 'MATIC', priceUsd: 0.42, change24h: 0.85, high24h: 0.44, low24h: 0.41, volume24h: 65000000 },
  BASE: { symbol: 'BASE', priceUsd: 2650.00, change24h: 1.82, high24h: 2720, low24h: 2590, volume24h: 2100000000 },
  TRX: { symbol: 'TRX', priceUsd: 0.25, change24h: 1.15, high24h: 0.26, low24h: 0.24, volume24h: 480000000 },
  AVAX: { symbol: 'AVAX', priceUsd: 35.40, change24h: 2.10, high24h: 36.8, low24h: 34.1, volume24h: 320000000 },
  FTM: { symbol: 'FTM', priceUsd: 0.65, change24h: 1.40, high24h: 0.68, low24h: 0.62, volume24h: 95000000 },
  WBTC: { symbol: 'WBTC', priceUsd: 81014.00, change24h: 2.45, high24h: 82500, low24h: 79800, volume24h: 420000000 },
  WETH: { symbol: 'WETH', priceUsd: 2650.00, change24h: 1.82, high24h: 2720, low24h: 2590, volume24h: 380000000 },
  DAI: { symbol: 'DAI', priceUsd: 1.00, change24h: 0.00, high24h: 1.001, low24h: 0.999, volume24h: 210000000 },
  USDT: { symbol: 'USDT', priceUsd: 1.00, change24h: 0.01, high24h: 1.002, low24h: 0.998, volume24h: 15000000000 },
  USDC: { symbol: 'USDC', priceUsd: 1.00, change24h: -0.01, high24h: 1.001, low24h: 0.999, volume24h: 8000000000 }
};

export const STORAGE_CUSTOM_PRICES_KEY = 'baserocky_custom_token_prices';
export const STORAGE_PRICE_LOCKS_KEY = 'baserocky_token_price_locks_v1';
export const STORAGE_LIVE_QUOTES_CACHE_KEY = 'baserocky_last_live_quotes_v1';
const STORAGE_FUTURES_MARKET_CFG_KEY = 'baserocky_futures_market_admin_config_v1';

// In-memory runtime state: all DEFAULT_PRICES start strictly tagged as 'baseline' (never verified live)
const currentLivePrices: Record<string, LivePriceData> = Object.fromEntries(
  Object.entries(DEFAULT_PRICES).map(([k, v]) => [k, { ...v, source: 'baseline' }])
);
const lastGlobalLivePrices: Record<string, LivePriceData> = {};
const lockedPrices: Record<string, boolean> = {};
const pairLockedPrices: Record<string, boolean> = {};
const baseAnchorPrices: Record<string, number> = {};
const lastExternalQuoteMeta: Record<string, { priceUsd: number; lastMovedAt: number }> = {};
const lastAppliedServerOverrides: Record<string, { priceUsd: number; change24h: number; isLocked: boolean; updatedAt?: number }> = {};
let storageInitialized = false;
let futuresGlobalAutoSyncEnabled = true;
let activeCryptoFetchPromise: Promise<Record<string, LivePriceData>> | null = null;
let liveCachePersistTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePersistLiveQuotesCache(): void {
  if (typeof window === 'undefined' || liveCachePersistTimer) return;
  liveCachePersistTimer = setTimeout(() => {
    liveCachePersistTimer = null;
    try {
      const compact: Record<string, LivePriceData> = {};
      Object.entries(lastGlobalLivePrices).forEach(([sym, q]) => {
        if (q && Number.isFinite(q.priceUsd) && q.priceUsd > 0 && q.source && q.source !== 'baseline') {
          compact[sym] = q;
        }
      });
      localStorage.setItem(STORAGE_LIVE_QUOTES_CACHE_KEY, JSON.stringify(compact));
    } catch {}
  }, 1200);
}

function hydrateLiveQuotesCache(overwriteBaselineOnly: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_LIVE_QUOTES_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    Object.entries(parsed).forEach(([sym, q]: [string, any]) => {
      const upper = sym.toUpperCase().trim();
      const price = Number(q?.priceUsd || 0);
      const src = typeof q?.source === 'string' ? q.source : '';
      if (!upper || !Number.isFinite(price) || price <= 0 || !src || src === 'baseline') return;
      const quoteObj: LivePriceData = {
        ...q,
        symbol: upper,
        priceUsd: price,
        change24h: Number.isFinite(Number(q?.change24h)) ? Number(q.change24h) : 0,
        source: src,
        lastUpdated: Number(q?.lastUpdated || 0)
      };
      if (!lastGlobalLivePrices[upper]) {
        lastGlobalLivePrices[upper] = quoteObj;
      }
      const existing = currentLivePrices[upper];
      if (!lockedPrices[upper] && !pairLockedPrices[upper] && (!existing || existing.source === 'baseline' || overwriteBaselineOnly)) {
        currentLivePrices[upper] = quoteObj;
        baseAnchorPrices[upper] = price;
      }
    });
  } catch {}
}

function syncAutoSyncFlagFromStorage(): boolean {
  if (typeof window === 'undefined') return futuresGlobalAutoSyncEnabled;
  try {
    const raw = localStorage.getItem(STORAGE_FUTURES_MARKET_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.globalAutoSyncEnabled === 'boolean') {
        futuresGlobalAutoSyncEnabled = parsed.globalAutoSyncEnabled;
      }
    }
  } catch {}
  return futuresGlobalAutoSyncEnabled;
}

export function setFuturesGlobalAutoSyncEnabled(enabled: boolean): void {
  futuresGlobalAutoSyncEnabled = Boolean(enabled);
}

export function isFuturesGlobalAutoSyncEnabled(): boolean {
  return syncAutoSyncFlagFromStorage();
}

export function getLastGlobalLivePrice(symbol: string): LivePriceData | null {
  const sym = (symbol || '').toUpperCase().trim();
  return lastGlobalLivePrices[sym] || null;
}

function readFuturesAdminOverridesMap(): Record<string, { mode?: string; manualPriceUsd?: number; change24h?: number; updatedAt?: number }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_FUTURES_MARKET_CFG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && parsed.overrides && typeof parsed.overrides === 'object') ? parsed.overrides : {};
  } catch {
    return {};
  }
}

function readLockedCustomPairsSet(): Set<string> {
  const locked = new Set<string>();
  if (typeof window === 'undefined') return locked;
  try {
    const ovMap = readFuturesAdminOverridesMap();
    Object.entries(ovMap).forEach(([k, ov]) => {
      if (ov?.mode === 'locked') locked.add(k.toUpperCase().trim());
    });
    const rawPairs = localStorage.getItem('baserocky_custom_futures_pairs_v1') || localStorage.getItem('baserocky_custom_futures_pairs');
    if (rawPairs) {
      const parsed = JSON.parse(rawPairs);
      if (Array.isArray(parsed)) {
        parsed.forEach((p: any) => {
          const base = String(p?.baseSymbol || p?.symbol?.split('/')?.[0] || '').toUpperCase().trim();
          if (!base) return;
          const ovMode = ovMap[base]?.mode;
          if (
            ovMode !== 'live' &&
            (p?.isPriceLocked === true ||
              p?.priceMovementMode === 'locked' ||
              (p?.isCustom && p?.isPriceLocked !== false && (!p?.priceMovementMode || p?.priceMovementMode === 'locked')))
          ) {
            locked.add(base);
          }
        });
      }
    }
  } catch {}
  return locked;
}

function hasActiveLocalPendingEdit(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const ts = Number(localStorage.getItem('baserocky_dev_control_local_timestamp_v1') || 0);
    if (!Number.isFinite(ts) || ts <= 0 || ts > Date.now() + 3600_000) return false;
    return Date.now() - ts < 120_000;
  } catch {
    return false;
  }
}

// Initialize state from localStorage with explicit persistent lock support
function initFromStorage(overwriteExistingPrices: boolean = false): void {
  if (typeof window === 'undefined') return;
  try {
    hydrateLiveQuotesCache(!storageInitialized);
    let explicitLocks: Record<string, boolean> = {};
    try {
      const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
      if (rawLocks) explicitLocks = JSON.parse(rawLocks) || {};
    } catch {}
    const futuresOvMap = readFuturesAdminOverridesMap();

    const saved = localStorage.getItem(STORAGE_CUSTOM_PRICES_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([sym, data]: [string, any]) => {
          const upperSym = sym.toUpperCase().trim();
          const price = typeof data?.priceUsd === 'number' ? data.priceUsd : Number(data) || 0;
          const change = typeof data?.change24h === 'number' ? Number(data.change24h.toFixed(2)) : 0;
          const futOv = futuresOvMap[upperSym];
          const isLocked = explicitLocks[upperSym] !== undefined
            ? Boolean(explicitLocks[upperSym])
            : data?.isLocked !== undefined
              ? Boolean(data.isLocked)
              : data?.isPriceLocked !== undefined
                ? Boolean(data.isPriceLocked)
                : false;

          // If futures market explicitly switched this symbol to live mode at same/newer timestamp, clear stale override
          const futOvTs = Number(futOv?.updatedAt || 0);
          const dataTs = Number(data?.updatedAt || 0);
          if (futOv?.mode === 'live' && (!isLocked || futOvTs >= dataTs)) {
            lockedPrices[upperSym] = false;
            pairLockedPrices[upperSym] = false;
            explicitLocks[upperSym] = false;
            return;
          }

          lockedPrices[upperSym] = isLocked;
          if (!baseAnchorPrices[upperSym] && price > 0) {
            baseAnchorPrices[upperSym] = price;
          }

          // Only overwrite in-memory price on initial boot, when explicitly requested, when missing, or when locked
          if (overwriteExistingPrices || !storageInitialized || !currentLivePrices[upperSym] || isLocked) {
            currentLivePrices[upperSym] = {
              symbol: upperSym,
              priceUsd: price,
              change24h: change,
              high24h: Math.max(price * 1.02, currentLivePrices[upperSym]?.high24h || price),
              low24h: Math.min(price * 0.98, currentLivePrices[upperSym]?.low24h || price),
              volume24h: currentLivePrices[upperSym]?.volume24h || 1000000,
              source: isLocked ? 'admin_locked' : 'baseline',
              lastUpdated: Number(data?.updatedAt || 0) || Date.now()
            };
          }
        });
      }
    }

    // Apply any explicit unlock/lock preferences & locked futures overrides
    Object.entries(explicitLocks).forEach(([sym, lk]) => {
      const u = sym.toUpperCase().trim();
      const futOv = futuresOvMap[u];
      if (futOv?.mode === 'live') {
        lockedPrices[u] = false;
      } else {
        lockedPrices[u] = Boolean(lk);
      }
    });
    Object.entries(futuresOvMap).forEach(([sym, ov]) => {
      const upperSym = sym.toUpperCase().trim();
      if (!upperSym || !ov || typeof ov !== 'object') return;
      if (ov.mode === 'locked' && typeof ov.manualPriceUsd === 'number' && ov.manualPriceUsd >= 0) {
        lockedPrices[upperSym] = true;
        pairLockedPrices[upperSym] = true;
        if (overwriteExistingPrices || !storageInitialized || !currentLivePrices[upperSym]) {
          currentLivePrices[upperSym] = {
            ...(currentLivePrices[upperSym] || {}),
            symbol: upperSym,
            priceUsd: ov.manualPriceUsd,
            change24h: typeof ov.change24h === 'number' ? Number(ov.change24h.toFixed(2)) : (currentLivePrices[upperSym]?.change24h || 0),
            high24h: Math.max(ov.manualPriceUsd * 1.01, currentLivePrices[upperSym]?.high24h || ov.manualPriceUsd),
            low24h: Math.min(ov.manualPriceUsd * 0.99, currentLivePrices[upperSym]?.low24h || ov.manualPriceUsd),
            volume24h: currentLivePrices[upperSym]?.volume24h || 1000000,
            source: 'admin_locked',
            lastUpdated: Number(ov.updatedAt || 0) || Date.now()
          };
        }
      }
    });
    storageInitialized = true;
  } catch (err) {
    console.error('Error loading custom token prices from localStorage:', err);
  }
}

initFromStorage(true);

// Subscribers
type PriceSubscriber = (prices: Record<string, LivePriceData>) => void;
const subscribers = new Set<PriceSubscriber>();

function notifySubscribers(): void {
  const snapshot = { ...currentLivePrices };
  subscribers.forEach(cb => {
    try {
      cb(snapshot);
    } catch (e) {
      console.error('Error in price subscriber callback:', e);
    }
  });
}

export function getCustomPriceOverrides(): Record<string, { priceUsd: number; change24h: number; isLocked?: boolean; updatedAt?: number }> {
  if (typeof window === 'undefined') return {};
  try {
    let explicitLocks: Record<string, boolean> = {};
    try {
      const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
      if (rawLocks) explicitLocks = JSON.parse(rawLocks) || {};
    } catch {}

    const saved = localStorage.getItem(STORAGE_CUSTOM_PRICES_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        const result: Record<string, { priceUsd: number; change24h: number; isLocked?: boolean; updatedAt?: number }> = {};
        Object.entries(parsed).forEach(([key, val]: [string, any]) => {
          const sym = key.toUpperCase().trim();
          const isLocked = explicitLocks[sym] !== undefined
            ? Boolean(explicitLocks[sym])
            : val?.isLocked !== undefined
              ? Boolean(val.isLocked)
              : val?.isPriceLocked !== undefined
                ? Boolean(val.isPriceLocked)
                : lockedPrices[sym] !== undefined
                  ? Boolean(lockedPrices[sym])
                  : false;

          result[sym] = {
            priceUsd: typeof val?.priceUsd === 'number' ? val.priceUsd : Number(val) || 0,
            change24h: typeof val?.change24h === 'number' ? val.change24h : 0,
            isLocked,
            ...(typeof val?.updatedAt === 'number' ? { updatedAt: val.updatedAt } : {})
          };
        });
        return result;
      }
    }
  } catch {}
  return {};
}

export function setCustomTokenPrice(
  symbol: string,
  price: number,
  change24h: number = 0,
  lock: boolean = true,
  options?: { skipServerSync?: boolean; skipLocalTimestamp?: boolean; updatedAt?: number }
): void {
  const sym = (symbol || '').toUpperCase().trim();
  if (!sym) return;

  const validPrice = typeof price === 'number' && !isNaN(price) && price >= 0 ? price : 0;
  const validChange = typeof change24h === 'number' && !isNaN(change24h) ? change24h : 0;
  const isLocked = lock !== false;
  const nowTs = options?.updatedAt && Number.isFinite(options.updatedAt) ? options.updatedAt : Date.now();

  lockedPrices[sym] = isLocked;
  pairLockedPrices[sym] = isLocked;
  if (validPrice > 0) {
    baseAnchorPrices[sym] = validPrice;
  }

  currentLivePrices[sym] = {
    ...(currentLivePrices[sym] || {}),
    symbol: sym,
    priceUsd: validPrice,
    change24h: validChange,
    high24h: Math.max(validPrice * 1.01, (currentLivePrices[sym]?.high24h || validPrice)),
    low24h: Math.min(validPrice * 0.99, (currentLivePrices[sym]?.low24h || validPrice)),
    volume24h: currentLivePrices[sym]?.volume24h || 25000000,
    source: isLocked ? 'admin_locked' : (currentLivePrices[sym]?.source || 'baseline'),
    lastUpdated: nowTs
  };

  // Persist to localStorage immediately with modification timestamp so polling never overwrites it
  if (typeof window !== 'undefined') {
    try {
      let explicitLocks: Record<string, boolean> = {};
      try {
        const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
        if (rawLocks) explicitLocks = JSON.parse(rawLocks) || {};
      } catch {}
      explicitLocks[sym] = isLocked;
      localStorage.setItem(STORAGE_PRICE_LOCKS_KEY, JSON.stringify(explicitLocks));

      const overrides = getCustomPriceOverrides();
      overrides[sym] = {
        priceUsd: validPrice,
        change24h: validChange,
        isLocked,
        updatedAt: nowTs
      };
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(overrides));
      if (!options?.skipLocalTimestamp) {
        localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(nowTs));
      }

      if (isLocked && validPrice > 0) {
        window.dispatchEvent(new CustomEvent('admin-price-tick', {
          detail: { symbol: sym, price: validPrice, timestamp: nowTs }
        }));
      }
    } catch (err) {
      console.error('Error saving custom price override:', err);
    }
  }

  // Sync to server backend with keepalive unless caller coordinates a single unified atomic save
  if (!options?.skipServerSync && isAdminSessionActiveSync() && typeof fetch !== 'undefined') {
    adminFetch('/api/prices/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: sym, priceUsd: validPrice, change24h: validChange, isLocked, isPriceLocked: isLocked, updatedAt: nowTs }),
      keepalive: true
    }).catch(() => {});
  }

  notifySubscribers();
}

export function removeCustomTokenPrice(
  symbol: string,
  options?: { skipServerSync?: boolean; skipLocalTimestamp?: boolean; skipResync?: boolean }
): void {
  const sym = (symbol || '').toUpperCase().trim();
  if (!sym) return;

  const nowTs = Date.now();
  delete lockedPrices[sym];
  delete pairLockedPrices[sym];

  if (DEFAULT_PRICES[sym]) {
    currentLivePrices[sym] = { ...DEFAULT_PRICES[sym], source: 'baseline' };
  } else {
    delete currentLivePrices[sym];
  }

  if (typeof window !== 'undefined') {
    try {
      let explicitLocks: Record<string, boolean> = {};
      try {
        const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
        if (rawLocks) explicitLocks = JSON.parse(rawLocks) || {};
      } catch {}
      delete explicitLocks[sym];
      localStorage.setItem(STORAGE_PRICE_LOCKS_KEY, JSON.stringify(explicitLocks));

      const overrides = getCustomPriceOverrides();
      delete overrides[sym];
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(overrides));
      if (!options?.skipLocalTimestamp) {
        localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(nowTs));
      }
    } catch {}
  }

  if (!options?.skipServerSync && isAdminSessionActiveSync() && typeof fetch !== 'undefined') {
    adminFetch(`/api/prices/overrides/${encodeURIComponent(sym)}`, {
      method: 'DELETE',
      keepalive: true
    }).catch(() => {});
  }

  notifySubscribers();
}

export function applyServerPriceOverrides(
  overrides: Record<string, any> | undefined | null,
  replaceAll = false
): void {
  if (!overrides || typeof overrides !== 'object') return;

  let prevStoredOverrides: Record<string, { priceUsd: number; change24h: number; isLocked?: boolean; updatedAt?: number }> = {};
  let prevExplicitLocks: Record<string, boolean> = {};
  if (typeof window !== 'undefined') {
    try {
      const rawCustom = localStorage.getItem(STORAGE_CUSTOM_PRICES_KEY);
      if (rawCustom) prevStoredOverrides = JSON.parse(rawCustom) || {};
    } catch {}
    try {
      const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
      if (rawLocks) prevExplicitLocks = JSON.parse(rawLocks) || {};
    } catch {}
  }

  const effectiveReplaceAll = replaceAll && !hasActiveLocalPendingEdit();
  let existingOverrides: Record<string, { priceUsd: number; change24h: number; isLocked?: boolean; updatedAt?: number }> = effectiveReplaceAll ? {} : { ...prevStoredOverrides };
  let explicitLocks: Record<string, boolean> = effectiveReplaceAll ? {} : { ...prevExplicitLocks };
  const futuresOvMap = readFuturesAdminOverridesMap();

  if (effectiveReplaceAll) {
    Object.keys(lockedPrices).forEach(k => delete lockedPrices[k]);
    Object.keys(pairLockedPrices).forEach(k => delete pairLockedPrices[k]);
    Object.keys(lastAppliedServerOverrides).forEach(k => delete lastAppliedServerOverrides[k]);
    // Restore global, default, or custom-pair baseline prices for symbols removed from server overrides
    let storedCustomPairs: any[] = [];
    if (typeof window !== 'undefined') {
      try {
        const rawPairs = localStorage.getItem('baserocky_custom_futures_pairs_v1') || localStorage.getItem('baserocky_custom_futures_pairs');
        if (rawPairs) {
          const parsed = JSON.parse(rawPairs);
          if (Array.isArray(parsed)) storedCustomPairs = parsed;
        }
      } catch {}
    }

    Object.keys(prevStoredOverrides).forEach(k => {
      const upperK = k.toUpperCase().trim();
      if (!overrides[upperK]) {
        if (lastGlobalLivePrices[upperK] && lastGlobalLivePrices[upperK].priceUsd > 0) {
          currentLivePrices[upperK] = { ...lastGlobalLivePrices[upperK] };
          baseAnchorPrices[upperK] = lastGlobalLivePrices[upperK].priceUsd;
        } else if (DEFAULT_PRICES[upperK]) {
          currentLivePrices[upperK] = { ...DEFAULT_PRICES[upperK], source: 'baseline' };
          baseAnchorPrices[upperK] = DEFAULT_PRICES[upperK].priceUsd;
        } else {
          const pairMatch = storedCustomPairs.find((p: any) =>
            String(p?.baseSymbol || p?.symbol?.split('/')?.[0] || '').toUpperCase().trim() === upperK
          );
          const initP = Number(pairMatch?.initialPriceUsd || 0);
          if (Number.isFinite(initP) && initP > 0) {
            baseAnchorPrices[upperK] = initP;
            currentLivePrices[upperK] = {
              symbol: upperK,
              priceUsd: initP,
              change24h: 0,
              high24h: initP * 1.02,
              low24h: initP * 0.98,
              volume24h: 850000,
              source: 'baseline'
            };
          } else {
            delete currentLivePrices[upperK];
            delete baseAnchorPrices[upperK];
          }
        }
      }
    });
  }

  let changed = false;
  Object.entries(overrides).forEach(([sym, item]: [string, any]) => {
    const upperSym = String(sym || '').toUpperCase().trim();
    if (!upperSym || !item || typeof item !== 'object') return;
    const priceNum = Number(item.priceUsd);
    if (!Number.isFinite(priceNum) || priceNum < 0) return;
    const changeNum = Number(item.change24h);
    const validChange = Number.isFinite(changeNum) ? Number(changeNum.toFixed(2)) : 0;
    const now = Date.now();
    const maxValidTs = now + 3600_000;
    const rawSrvTs = Number(item.updatedAt || 0);
    const serverItemTs = rawSrvTs > maxValidTs ? now : rawSrvTs;
    const localItem = prevStoredOverrides[upperSym];
    const rawLocalTs = Number(localItem?.updatedAt || 0);
    const localItemTs = rawLocalTs > maxValidTs ? 0 : rawLocalTs;

    // Only protect fresher local edit against stale snapshot when an active local pending edit exists
    if (!effectiveReplaceAll && hasActiveLocalPendingEdit() && localItem && localItemTs > 0 && serverItemTs > 0 && serverItemTs < localItemTs) {
      return;
    }

    const futOv = futuresOvMap[upperSym];
    const isItemLocked = item.isLocked !== undefined
      ? Boolean(item.isLocked)
      : item.isPriceLocked !== undefined
        ? Boolean(item.isPriceLocked)
        : (prevExplicitLocks[upperSym] !== undefined ? Boolean(prevExplicitLocks[upperSym]) : Boolean(lockedPrices[upperSym]));

    // Do not let stale override entries override newer LIVE futures market mode or live feeds
    const futOvTs = futOv?.updatedAt && futOv.updatedAt <= maxValidTs ? Number(futOv.updatedAt) : 0;
    if (futOv?.mode === 'live' && (!isItemLocked || futOvTs >= serverItemTs)) {
      lockedPrices[upperSym] = false;
      pairLockedPrices[upperSym] = false;
      explicitLocks[upperSym] = false;
      delete existingOverrides[upperSym];
      return;
    }

    const prevServer = lastAppliedServerOverrides[upperSym];
    const serverChanged = !prevServer ||
      prevServer.priceUsd !== priceNum ||
      prevServer.change24h !== validChange ||
      prevServer.isLocked !== isItemLocked ||
      serverItemTs > (prevServer.updatedAt || 0);

    lastAppliedServerOverrides[upperSym] = {
      priceUsd: priceNum,
      change24h: validChange,
      isLocked: isItemLocked,
      updatedAt: Math.max(serverItemTs, prevServer?.updatedAt || 0)
    };

    if (priceNum > 0) {
      baseAnchorPrices[upperSym] = priceNum;
    }

    lockedPrices[upperSym] = isItemLocked;
    pairLockedPrices[upperSym] = isItemLocked;
    explicitLocks[upperSym] = isItemLocked;
    existingOverrides[upperSym] = {
      priceUsd: priceNum,
      change24h: validChange,
      isLocked: isItemLocked,
      ...(serverItemTs > 0 || localItemTs > 0 ? { updatedAt: Math.max(serverItemTs, localItemTs) } : {})
    };

    const existingPrice = currentLivePrices[upperSym];
    const existingIsRealFeed = Boolean(
      existingPrice?.source &&
      ['binance', 'dexscreener', 'coingecko', 'yahoo'].includes(existingPrice.source)
    );
    const hasGlobalFeed =
      existingIsRealFeed ||
      Boolean(lastGlobalLivePrices[upperSym] && lastGlobalLivePrices[upperSym].priceUsd > 0);
    // Locked admin overrides ALWAYS apply; unlocked overrides never overwrite active real-time global feeds
    const needsPriceUpdate = isItemLocked
      ? true
      : (!hasGlobalFeed && (!existingPrice || serverChanged));

    if (needsPriceUpdate) {
      if (!existingPrice || existingPrice.priceUsd !== priceNum || existingPrice.change24h !== validChange || serverChanged) {
        currentLivePrices[upperSym] = {
          ...(currentLivePrices[upperSym] || {}),
          symbol: upperSym,
          priceUsd: priceNum,
          change24h: validChange,
          high24h: Math.max(priceNum, currentLivePrices[upperSym]?.high24h || priceNum * 1.02),
          low24h: Math.min(priceNum, currentLivePrices[upperSym]?.low24h && currentLivePrices[upperSym].low24h! > 0 ? currentLivePrices[upperSym].low24h! : priceNum * 0.98),
          volume24h: currentLivePrices[upperSym]?.volume24h || 10000000,
          source: isItemLocked ? 'admin_locked' : 'baseline',
          lastUpdated: serverItemTs || Date.now()
        };
        changed = true;
      }
    }
  });

  if (typeof window !== 'undefined' && (changed || effectiveReplaceAll)) {
    try {
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(existingOverrides));
      localStorage.setItem(STORAGE_PRICE_LOCKS_KEY, JSON.stringify(explicitLocks));
    } catch {}
  }

  if (changed || effectiveReplaceAll) {
    notifySubscribers();
  }
}

export function syncFuturesPairLocks(
  pairs: Array<{ baseSymbol?: string; symbol?: string; isPriceLocked?: boolean; priceMovementMode?: string; initialPriceUsd?: number }>
): void {
  if (!Array.isArray(pairs)) return;
  let explicitLocks: Record<string, boolean> = {};
  if (typeof window !== 'undefined') {
    try {
      const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
      if (rawLocks) explicitLocks = JSON.parse(rawLocks) || {};
    } catch {}
  }

  let updated = false;
  pairs.forEach(p => {
    const base = String(p?.baseSymbol || p?.symbol?.split('/')[0] || '').toUpperCase().trim();
    if (!base) return;
    const pairLocked = Boolean(p?.isPriceLocked) || p?.priceMovementMode === 'locked';
    pairLockedPrices[base] = pairLocked;

    if (explicitLocks[base] === undefined) {
      lockedPrices[base] = pairLocked;
    }

    if (!currentLivePrices[base] && typeof p?.initialPriceUsd === 'number' && p.initialPriceUsd > 0) {
      baseAnchorPrices[base] = p.initialPriceUsd;
      currentLivePrices[base] = {
        symbol: base,
        priceUsd: p.initialPriceUsd,
        change24h: 0,
        high24h: p.initialPriceUsd * 1.02,
        low24h: p.initialPriceUsd * 0.98,
        volume24h: 850000,
        source: 'baseline'
      };
      updated = true;
    } else if (currentLivePrices[base] && !baseAnchorPrices[base] && currentLivePrices[base].priceUsd > 0) {
      baseAnchorPrices[base] = currentLivePrices[base].priceUsd;
    }
  });

  if (updated) {
    notifySubscribers();
  }
}

export function syncCustomTokenBaselines(
  tokens: Array<{ symbol?: string; priceUsd?: number; change24h?: number }>
): void {
  if (!Array.isArray(tokens) || tokens.length === 0) return;
  let updated = false;
  tokens.forEach((tok) => {
    const sym = String(tok?.symbol || '').toUpperCase().trim();
    const price = Number(tok?.priceUsd || 0);
    if (!sym || !Number.isFinite(price) || price <= 0) return;
    if (lockedPrices[sym] || pairLockedPrices[sym] || isTokenPriceLocked(sym)) return;
    if (lastGlobalLivePrices[sym] && lastGlobalLivePrices[sym].priceUsd > 0) return;
    if (!currentLivePrices[sym] || currentLivePrices[sym].priceUsd <= 0) {
      const chg = Number(tok?.change24h);
      baseAnchorPrices[sym] = price;
      currentLivePrices[sym] = {
        symbol: sym,
        priceUsd: price,
        change24h: Number.isFinite(chg) ? Number(chg.toFixed(2)) : 0,
        high24h: price * 1.02,
        low24h: price * 0.98,
        volume24h: 250000,
        source: 'baseline'
      };
      updated = true;
    }
  });
  if (updated) {
    notifySubscribers();
  }
}

export function adjustTokenPriceByPercent(
  symbol: string,
  deltaPercent: number,
  options?: { skipServerSync?: boolean }
): { newPrice: number; newChange: number } {
  const sym = (symbol || '').toUpperCase().trim();
  const current = currentLivePrices[sym] || DEFAULT_PRICES[sym] || { symbol: sym, priceUsd: 1.0, change24h: 0 };
  const currentPrice = current.priceUsd;
  const currentChange = current.change24h || 0;

  const multiplier = 1 + deltaPercent / 100;
  const rawNext = Math.max(0, currentPrice * multiplier);
  const newPrice = rawNext === 0
    ? 0
    : currentPrice < 0.0001
      ? Number(rawNext.toPrecision(8))
      : Number(rawNext.toFixed(currentPrice < 1 ? 6 : 2));
  const newChange = Number((currentChange + deltaPercent).toFixed(2));

  setCustomTokenPrice(sym, newPrice, newChange, true, options);
  return { newPrice, newChange };
}

export function setTokenPriceLock(
  symbol: string,
  locked: boolean,
  options?: { skipServerSync?: boolean; skipResync?: boolean; skipLocalTimestamp?: boolean; updatedAt?: number }
): void {
  const sym = (symbol || '').toUpperCase().trim();
  if (!sym) return;

  const nowTs = options?.updatedAt && Number.isFinite(options.updatedAt) ? options.updatedAt : Date.now();
  lockedPrices[sym] = locked;
  pairLockedPrices[sym] = locked;

  let currentPrice = currentLivePrices[sym]?.priceUsd || DEFAULT_PRICES[sym]?.priceUsd || 0;
  let currentChange = currentLivePrices[sym]?.change24h || DEFAULT_PRICES[sym]?.change24h || 0;

  if (!locked) {
    // Switching back to Global / Live Market: restore cached global quote if available
    // and clear manual override entry so stale manual price never blocks live feed
    const cachedGlobal = lastGlobalLivePrices[sym];
    if (cachedGlobal && cachedGlobal.priceUsd > 0) {
      currentLivePrices[sym] = { ...cachedGlobal };
      baseAnchorPrices[sym] = cachedGlobal.priceUsd;
      currentPrice = cachedGlobal.priceUsd;
      currentChange = cachedGlobal.change24h;
    }

    if (typeof window !== 'undefined') {
      try {
        let explicitLocks: Record<string, boolean> = {};
        try {
          const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
          if (rawLocks) explicitLocks = JSON.parse(rawLocks) || {};
        } catch {}
        explicitLocks[sym] = false;
        localStorage.setItem(STORAGE_PRICE_LOCKS_KEY, JSON.stringify(explicitLocks));

        const overrides = getCustomPriceOverrides();
        delete overrides[sym];
        localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(overrides));
        if (!options?.skipLocalTimestamp) {
          localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(nowTs));
        }

        if (!options?.skipServerSync && isAdminSessionActiveSync()) {
          adminFetch(`/api/prices/overrides/${encodeURIComponent(sym)}`, {
            method: 'DELETE',
            keepalive: true
          }).catch(() => {});
        }

        window.dispatchEvent(new CustomEvent('price-lock-changed', {
          detail: { symbol: sym, isLocked: false, timestamp: nowTs }
        }));
      } catch (e) {
        console.warn('Error unlocking price to global:', e);
      }
    }

    notifySubscribers();
    if (!options?.skipResync && syncAutoSyncFlagFromStorage()) {
      void fetchLiveCryptoPrices(true);
    }
    return;
  }

  if (typeof window !== 'undefined') {
    try {
      // 1. Update explicit locks map
      let explicitLocks: Record<string, boolean> = {};
      try {
        const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
        if (rawLocks) explicitLocks = JSON.parse(rawLocks) || {};
      } catch {}
      explicitLocks[sym] = true;
      localStorage.setItem(STORAGE_PRICE_LOCKS_KEY, JSON.stringify(explicitLocks));

      // 2. Update custom price overrides map
      const overrides = getCustomPriceOverrides();
      if (overrides[sym]) {
        overrides[sym].isLocked = true;
        overrides[sym].updatedAt = nowTs;
        currentPrice = overrides[sym].priceUsd;
        currentChange = overrides[sym].change24h;
      } else {
        overrides[sym] = {
          priceUsd: currentPrice,
          change24h: currentChange,
          isLocked: true,
          updatedAt: nowTs
        };
      }
      localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(overrides));
      if (!options?.skipLocalTimestamp) {
        localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(nowTs));
      }

      // 3. Immediately sync to server backend unless caller coordinates a single unified atomic save
      if (!options?.skipServerSync && isAdminSessionActiveSync()) {
        adminFetch('/api/prices/overrides', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            symbol: sym,
            priceUsd: currentPrice,
            change24h: currentChange,
            isLocked: true,
            isPriceLocked: true,
            updatedAt: nowTs
          }),
          keepalive: true
        }).catch(e => console.warn('Failed to sync price lock to server:', e));
      }

      // 4. Dispatch event for instant multi-component reactivity
      window.dispatchEvent(new CustomEvent('price-lock-changed', {
        detail: { symbol: sym, isLocked: true, timestamp: nowTs }
      }));
    } catch (e) {
      console.warn('Error in setTokenPriceLock:', e);
    }
  }

  notifySubscribers();
}

export function isTokenPriceLocked(symbol: string): boolean {
  const sym = (symbol || '').toUpperCase().trim();
  if (!sym) return false;

  if (typeof window !== 'undefined') {
    try {
      const futOv = readFuturesAdminOverridesMap()[sym];
      if (futOv?.mode === 'locked') {
        lockedPrices[sym] = true;
        return true;
      }
      if (futOv?.mode === 'live') {
        lockedPrices[sym] = false;
        return false;
      }
      const rawLocks = localStorage.getItem(STORAGE_PRICE_LOCKS_KEY);
      if (rawLocks) {
        const parsed = JSON.parse(rawLocks);
        if (parsed && parsed[sym] !== undefined) {
          const val = Boolean(parsed[sym]);
          lockedPrices[sym] = val;
          return val;
        }
      }
      const overrides = getCustomPriceOverrides();
      if (overrides[sym] && overrides[sym].isLocked !== undefined) {
        const val = Boolean(overrides[sym].isLocked);
        lockedPrices[sym] = val;
        return val;
      }
      if (readLockedCustomPairsSet().has(sym)) {
        lockedPrices[sym] = true;
        return true;
      }
    } catch {}
  }

  if (lockedPrices[sym] !== undefined) return Boolean(lockedPrices[sym]);
  return Boolean(pairLockedPrices[sym]);
}

export function getCachedPrice(symbol: string): LivePriceData | null {
  const sym = (symbol || '').toUpperCase().trim();
  return currentLivePrices[sym] ?? DEFAULT_PRICES[sym] ?? null;
}

export function getAllPrices(): Record<string, number> {
  const result: Record<string, number> = {};
  Object.entries(currentLivePrices).forEach(([sym, data]) => {
    result[sym] = data.priceUsd;
  });
  return result;
}

export function getLivePricesSnapshot(): Record<string, LivePriceData> {
  initFromStorage(false);
  return { ...currentLivePrices };
}

function isValidMarketContract(addr?: string): boolean {
  const clean = (addr || '').trim();
  if (!clean || clean.length < 20) return false;
  if (/^0x0+$/i.test(clean)) return false;
  return /^0x[a-fA-F0-9]{40}$/.test(clean) || /^[1-9A-HJ-NP-Za-km-z]{32,48}$/.test(clean);
}

function readEffectiveFuturesPairSourceMap(): Map<string, { globalSource?: string; globalSymbol?: string; contractAddress?: string; networkId?: string; mode?: string }> {
  const map = new Map<string, { globalSource?: string; globalSymbol?: string; contractAddress?: string; networkId?: string; mode?: string }>();
  FUTURES_PAIRS_CATALOG.forEach(p => {
    const clean = String(p.baseSymbol || '').toUpperCase().trim();
    if (!clean) return;
    map.set(clean, {
      globalSource: p.globalSource,
      globalSymbol: p.globalSymbol,
      contractAddress: p.contractAddress,
      networkId: p.networkId
    });
  });

  if (typeof window !== 'undefined') {
    try {
      const rawPairs = localStorage.getItem('baserocky_custom_futures_pairs_v1') || localStorage.getItem('baserocky_custom_futures_pairs');
      if (rawPairs) {
        const parsed = JSON.parse(rawPairs);
        if (Array.isArray(parsed)) {
          parsed.forEach((p: any) => {
            const clean = String(p?.baseSymbol || p?.symbol?.split('/')?.[0] || '').toUpperCase().trim();
            if (!clean) return;
            const prev = map.get(clean) || {};
            map.set(clean, {
              ...prev,
              ...(p?.globalSource ? { globalSource: p.globalSource } : {}),
              ...(p?.globalSymbol ? { globalSymbol: p.globalSymbol } : {}),
              ...(p?.contractAddress ? { contractAddress: p.contractAddress } : {}),
              ...(p?.networkId ? { networkId: p.networkId } : {}),
              ...(p?.isPriceLocked === true || p?.priceMovementMode === 'locked' ? { mode: 'locked' } : {})
            });
          });
        }
      }
      const rawFutCfg = localStorage.getItem(STORAGE_FUTURES_MARKET_CFG_KEY);
      if (rawFutCfg) {
        const futCfg = JSON.parse(rawFutCfg);
        const ovMap = (futCfg && futCfg.overrides) || {};
        Object.entries(ovMap).forEach(([k, ov]: [string, any]) => {
          const clean = String(k || '').toUpperCase().trim();
          if (!clean || !ov || typeof ov !== 'object') return;
          const prev = map.get(clean) || {};
          map.set(clean, {
            ...prev,
            ...(ov.globalSource ? { globalSource: ov.globalSource } : {}),
            ...(ov.globalSymbol ? { globalSymbol: ov.globalSymbol } : {}),
            ...(ov.mode ? { mode: ov.mode } : {})
          });
        });
      }
    } catch {}
  }

  return map;
}

export async function fetchLiveCryptoPrices(
  force: boolean = false,
  extraDescriptors?: Array<{ baseSymbol: string; globalSource?: string; globalSymbol?: string; contractAddress?: string; networkId?: string }>
): Promise<Record<string, LivePriceData>> {
  const isTargetedFetch = Array.isArray(extraDescriptors) && extraDescriptors.length > 0;
  if (!isTargetedFetch && activeCryptoFetchPromise && !force) {
    return activeCryptoFetchPromise;
  }

  const runFetch = async (): Promise<Record<string, LivePriceData>> => {
    const autoSync = syncAutoSyncFlagFromStorage();
    const lockedCustomSet = readLockedCustomPairsSet();
    const effectiveConfigMap = readEffectiveFuturesPairSourceMap();

    // Gather custom futures pairs + overrides descriptors from localStorage if not explicitly passed
    let descriptors: Array<{ baseSymbol: string; globalSource?: string; globalSymbol?: string; contractAddress?: string; networkId?: string }> = (extraDescriptors || []).filter(
      d => {
        const clean = String(d?.baseSymbol || '').toUpperCase().trim();
        if (clean) {
          const prev = effectiveConfigMap.get(clean) || {};
          effectiveConfigMap.set(clean, {
            ...prev,
            ...(d.globalSource ? { globalSource: d.globalSource } : {}),
            ...(d.globalSymbol ? { globalSymbol: d.globalSymbol } : {}),
            ...(d.contractAddress ? { contractAddress: d.contractAddress } : {}),
            ...(d.networkId ? { networkId: d.networkId } : {})
          });
        }
        return clean && !lockedCustomSet.has(clean) && !isTokenPriceLocked(clean);
      }
    );
    if (!isTargetedFetch && typeof window !== 'undefined') {
      try {
        const rawPairs = localStorage.getItem('baserocky_custom_futures_pairs_v1') || localStorage.getItem('baserocky_custom_futures_pairs');
        const rawFutCfg = localStorage.getItem(STORAGE_FUTURES_MARKET_CFG_KEY);
        const futCfg = rawFutCfg ? JSON.parse(rawFutCfg) : null;
        const ovMap = (futCfg && futCfg.overrides) || {};

        const seen = new Set<string>();
        const pushDesc = (base: string, src?: string, gSym?: string, addr?: string, netId?: string) => {
          const clean = String(base || '').toUpperCase().trim();
          if (!clean || seen.has(clean)) return;
          if (lockedCustomSet.has(clean) || isTokenPriceLocked(clean) || ovMap[clean]?.mode === 'locked') return;
          seen.add(clean);
          descriptors.push({
            baseSymbol: clean,
            globalSource: ovMap[clean]?.globalSource || src || 'auto',
            globalSymbol: ovMap[clean]?.globalSymbol || gSym || '',
            contractAddress: addr || '',
            networkId: netId || ''
          });
        };

        if (rawPairs) {
          const parsedPairs = JSON.parse(rawPairs);
          if (Array.isArray(parsedPairs)) {
            parsedPairs.forEach((p: any) => {
              const base = p?.baseSymbol || String(p?.symbol || '').split('/')[0];
              const ovMode = ovMap[String(base || '').toUpperCase().trim()]?.mode;
              if (
                ovMode !== 'live' &&
                (p?.isPriceLocked === true ||
                  p?.priceMovementMode === 'locked' ||
                  (p?.isCustom && p?.isPriceLocked !== false && (!p?.priceMovementMode || p?.priceMovementMode === 'locked')))
              ) {
                return;
              }
              pushDesc(base, p?.globalSource, p?.globalSymbol, p?.contractAddress, p?.networkId);
            });
          }
        }
        FUTURES_PAIRS_CATALOG.forEach(p => {
          pushDesc(p.baseSymbol, p.globalSource, p.globalSymbol, p.contractAddress, p.networkId);
        });
        Object.entries(ovMap).forEach(([k, ov]: [string, any]) => {
          if (ov && ov.mode !== 'locked' && (ov.globalSource || ov.globalSymbol)) {
            pushDesc(k, ov.globalSource, ov.globalSymbol);
          }
        });
      } catch {}
    }

    const knownBinanceBases = new Set([
      'BTC', 'ETH', 'SOL', 'BNB', 'LTC', 'TRX', 'ZEC', 'DOT', 'DOGE', 'PEPE', 'ARB', 'BONK',
      'XRP', 'ADA', 'AVAX', 'SUI', 'OP', 'LINK', 'WIF', 'FLOKI', 'SHIB', 'TON', 'NEAR', 'POL', 'MATIC',
      'UNI', 'HYPE', 'XMR', 'AAVE', 'MKR', 'INJ', 'CAKE', 'APT', 'TIA', 'SEI', 'FET', 'RENDER', 'WLD', 'JUP',
      'PYTH', 'ENA', 'PENDLE', 'ONDO', 'TAO', 'STX', 'IMX', 'GRT', 'LDO', 'CRV', 'SNX', 'COMP', 'SUSHI',
      'GMX', 'DYDX', 'STRK', 'ZK', 'EIGEN', 'FTM', 'XLM', 'ALGO', 'FIL', 'HBAR', 'BCH', 'ICP', 'ETC',
      'KAS', 'MEME', 'ANT', 'FIGHT'
    ]);

    const CLIENT_COINGECKO_ID_MAP: Record<string, string> = {
      BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', BNB: 'binancecoin', LTC: 'litecoin',
      DOGE: 'dogecoin', PEPE: 'pepe', ARB: 'arbitrum', BONK: 'bonk', XRP: 'ripple',
      ADA: 'cardano', AVAX: 'avalanche-2', SUI: 'sui', OP: 'optimism', LINK: 'chainlink',
      WIF: 'dogwifcoin', FLOKI: 'floki', SHIB: 'shiba-inu', TON: 'the-open-network', NEAR: 'near',
      POL: 'polygon-ecosystem-token', MATIC: 'matic-network', TRX: 'tron', ZEC: 'zcash', DOT: 'polkadot',
      HYPE: 'hyperliquid', XMR: 'monero', XAUT: 'tether-gold', UNI: 'uniswap', AAVE: 'aave',
      MKR: 'maker', INJ: 'injective-protocol', APT: 'aptos', TIA: 'celestia', SEI: 'sei-network',
      FET: 'fetch-ai', RENDER: 'render-token', WLD: 'worldcoin-wld', JUP: 'jupiter-exchange-solana',
      PYTH: 'pyth-network', ENA: 'ethena', PENDLE: 'pendle', ONDO: 'ondo-finance', TAO: 'bittensor',
      STX: 'blockstack', IMX: 'immutable-x', GRT: 'the-graph', LDO: 'lido-dao', CRV: 'curve-dao-token',
      SNX: 'havven', COMP: 'compound-governance-token', SUSHI: 'sushi', CAKE: 'pancakeswap-token',
      GMX: 'gmx', DYDX: 'dydx-chain', STRK: 'starknet', ZK: 'zksync', EIGEN: 'eigenlayer',
      ATOM: 'cosmos', FIL: 'filecoin', ETC: 'ethereum-classic', BCH: 'bitcoin-cash', ALGO: 'algorand',
      VET: 'vechain', ICP: 'internet-computer', FTM: 'fantom', SAND: 'the-sandbox', MANA: 'decentraland',
      AXS: 'axie-infinity', ENS: 'ethereum-name-service', RUNE: 'thorchain', KAS: 'kaspa',
      PENGU: 'pudgy-penguins', TRUMP: 'official-trump', VIRTUAL: 'virtual-protocol', AERO: 'aerodrome-finance',
      BGB: 'bitget-token', MNT: 'mantle', DAI: 'dai', OKB: 'okb', CRO: 'crypto-com-chain'
    };

    const STOCK_SKIP_SYMBOLS = new Set([
      'QQQ', 'SPY', 'NVDA', 'MU', 'AMD', 'SPCX', 'AAPL', 'SNDK', 'TSLA', 'MSFT', 'GOOGL', 'AMZN', 'META', 'COIN',
      'GLD', 'SLV', 'USO', 'TLT', 'BBCA', 'BBRI', 'BMRI', 'BBNI', 'AMMN', 'BREN', 'TLKM', 'ASII', 'GOTO',
      'BRIS', 'ADRO', 'ANTM', 'ICBP', 'INDF', 'UNVR', 'KLBF'
    ]);

    const applyGlobalQuoteEntry = (
      sym: string,
      q: {
        priceUsd: number;
        change24h: number;
        high24h?: number;
        low24h?: number;
        volume24h?: number;
        marketCapUsd?: number;
        liquidityUsd?: number;
        pairAddress?: string;
        chainId?: string;
        contractAddress?: string;
        source?: string;
      }
    ) => {
      const upper = sym.toUpperCase().trim();
      if (!upper || !Number.isFinite(q.priceUsd) || q.priceUsd <= 0) return;

      const isLockedNow = lockedPrices[upper] || pairLockedPrices[upper] || isTokenPriceLocked(upper) || lockedCustomSet.has(upper);
      if (isLockedNow) {
        return;
      }

      // Enforce source isolation so Binance/DexScreener/CoinGecko/Yahoo never overwrite explicitly pinned pairs
      const cfg = effectiveConfigMap.get(upper);
      const pinnedSource = cfg?.globalSource;
      if (pinnedSource && pinnedSource !== 'auto' && q.source) {
        if (pinnedSource === 'dexscreener' && q.source !== 'dexscreener') return;
        if (pinnedSource === 'coingecko' && q.source === 'binance') return;
        if (pinnedSource === 'yahoo' && q.source !== 'yahoo') return;
      } else if (
        cfg?.contractAddress &&
        isValidMarketContract(cfg.contractAddress) &&
        !knownBinanceBases.has(upper) &&
        q.source === 'binance'
      ) {
        return;
      }

      const now = Date.now();
      const prevExt = lastExternalQuoteMeta[upper];
      const extMovedSignificantly = !prevExt || (Math.abs(q.priceUsd - prevExt.priceUsd) / Math.max(prevExt.priceUsd, 1e-12)) >= 0.0004;
      if (extMovedSignificantly) {
        lastExternalQuoteMeta[upper] = { priceUsd: q.priceUsd, lastMovedAt: now };
      } else if (!prevExt) {
        lastExternalQuoteMeta[upper] = { priceUsd: q.priceUsd, lastMovedAt: now };
      }

      const prev = currentLivePrices[upper];
      const isIlliquidDexStagnant =
        !extMovedSignificantly &&
        prev &&
        prev.priceUsd > 0 &&
        (q.source === 'dexscreener' || prev.source === 'dexscreener') &&
        (q.volume24h || prev.volume24h || 0) < 50000 &&
        now - (lastExternalQuoteMeta[upper]?.lastMovedAt || now) > 2000;

      const effectivePrice = isIlliquidDexStagnant ? prev.priceUsd : q.priceUsd;
      const effectiveChange =
        isIlliquidDexStagnant && q.change24h === 0 && prev.change24h !== 0
          ? prev.change24h
          : (Number.isFinite(q.change24h) ? Number(q.change24h.toFixed(2)) : 0);

      const isDexSource = q.source === 'dexscreener';
      const prevPrice = prev?.priceUsd || effectivePrice;
      const nextDirection: 'up' | 'down' | 'neutral' =
        effectivePrice > prevPrice
          ? 'up'
          : effectivePrice < prevPrice
            ? 'down'
            : (prev?.direction || 'neutral');

      const quoteObj: LivePriceData = {
        symbol: upper,
        priceUsd: effectivePrice,
        change24h: effectiveChange,
        high24h: Math.max(q.high24h && q.high24h > 0 ? q.high24h : effectivePrice * 1.02, prev?.high24h || effectivePrice),
        low24h: q.low24h && q.low24h > 0 ? Math.min(q.low24h, effectivePrice) : effectivePrice * 0.98,
        volume24h: q.volume24h && q.volume24h > 0 ? q.volume24h : (prev?.volume24h || 10000000),
        ...(q.marketCapUsd && q.marketCapUsd > 0 ? { marketCapUsd: q.marketCapUsd } : prev?.marketCapUsd ? { marketCapUsd: prev.marketCapUsd } : {}),
        ...(isDexSource && q.liquidityUsd && q.liquidityUsd > 0 ? { liquidityUsd: q.liquidityUsd } : (isDexSource && prev?.liquidityUsd ? { liquidityUsd: prev.liquidityUsd } : {})),
        ...(isDexSource && q.pairAddress ? { pairAddress: q.pairAddress } : (isDexSource && prev?.pairAddress ? { pairAddress: prev.pairAddress } : {})),
        ...(isDexSource && q.chainId ? { chainId: q.chainId } : (isDexSource && prev?.chainId ? { chainId: prev.chainId } : {})),
        ...(q.contractAddress ? { contractAddress: q.contractAddress } : (isDexSource && prev?.contractAddress ? { contractAddress: prev.contractAddress } : {})),
        ...(q.source ? { source: q.source } : {}),
        direction: nextDirection,
        lastUpdated: now
      };

      lastGlobalLivePrices[upper] = { ...quoteObj, priceUsd: q.priceUsd };
      schedulePersistLiveQuotesCache();
      if (!autoSync) return;

      if (!isIlliquidDexStagnant || !baseAnchorPrices[upper]) {
        baseAnchorPrices[upper] = q.priceUsd;
      }
      currentLivePrices[upper] = quoteObj;
    };

    // 1. Hydrate server overrides FIRST in parallel with global quotes when proxy is reachable
    let serverOk = false;
    let quotesPayload: Record<string, any> | null = null;
    if (typeof fetch !== 'undefined' && isServerRpcProxyAvailable()) {
      const extraParam = descriptors
        .filter(d => d.baseSymbol)
        .slice(0, 120)
        .map(d => `${d.baseSymbol}:${d.globalSource || 'auto'}:${d.globalSymbol || ''}:${d.contractAddress || ''}:${d.networkId || ''}`)
        .join(',');
      const url = extraParam
        ? `/api/futures/quotes?extra=${encodeURIComponent(extraParam)}`
        : '/api/futures/quotes';

      const [ovRes, qRes] = await Promise.all([
        fetch('/api/prices/overrides', { cache: 'no-store', signal: AbortSignal.timeout(4000) }).catch(() => null),
        fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5500) }).catch(() => null)
      ]);

      try {
        if (ovRes && ovRes.ok) {
          const ovCt = (ovRes.headers.get('content-type') || '').toLowerCase();
          const ovData = ovCt.includes('json') ? await ovRes.json().catch(() => null) : null;
          if (ovData && ovData.overrides) {
            applyServerPriceOverrides(ovData.overrides, !isTargetedFetch);
          }
        }
      } catch {}

      try {
        if (qRes && qRes.ok) {
          const qCt = (qRes.headers.get('content-type') || '').toLowerCase();
          const sData = qCt.includes('json') ? await qRes.json().catch(() => null) : null;
          if (sData?.success && sData?.quotes && typeof sData.quotes === 'object') {
            serverOk = true;
            quotesPayload = sData.quotes;
          }
        }
      } catch {}
    }

    initFromStorage(false);

    const targetedSymbolsSet = isTargetedFetch
      ? new Set(descriptors.map(d => d.baseSymbol.toUpperCase().trim()))
      : null;

    if (quotesPayload) {
      Object.entries(quotesPayload).forEach(([sym, q]: [string, any]) => {
        const upper = sym.toUpperCase().trim();
        if (!q || typeof q !== 'object') return;
        if (targetedSymbolsSet && !targetedSymbolsSet.has(upper) && currentLivePrices[upper]) {
          return;
        }
        applyGlobalQuoteEntry(upper, {
          priceUsd: Number(q.priceUsd),
          change24h: Number(q.change24h || 0),
          high24h: Number(q.high24h || 0),
          low24h: Number(q.low24h || 0),
          volume24h: Number(q.volumeRawUsd || q.volume24h || 0),
          marketCapUsd: Number(q.marketCapUsd || 0),
          liquidityUsd: Number(q.liquidityUsd || 0),
          pairAddress: q.pairAddress,
          chainId: q.chainId,
          contractAddress: q.contractAddress,
          source: q.source
        });
      });
    }

    // 2. Universal Direct Client Fallback (covers Android Capacitor APK where /api/* is unavailable + any symbol missed by server)
    const candidateSyms = new Set<string>();
    descriptors.forEach(d => {
      const s = String(d.baseSymbol || '').toUpperCase().trim();
      if (s) candidateSyms.add(s);
    });
    if (!isTargetedFetch) {
      knownBinanceBases.forEach(s => candidateSyms.add(s));
      effectiveConfigMap.forEach((_, s) => candidateSyms.add(s));
    }

    const directBinanceTickerToSyms = new Map<string, string[]>();
    const directCoingeckoTargets: Array<{ sym: string; cgId: string }> = [];
    const directDexTargets: Array<{ sym: string; contractAddress?: string; networkId?: string; query?: string }> = [];
    const nowFallbackMs = Date.now();

    candidateSyms.forEach((sym) => {
      if (!sym || sym === 'USDT' || sym === 'BROCK') return;
      if (targetedSymbolsSet && !targetedSymbolsSet.has(sym)) return;
      if (lockedCustomSet.has(sym) || lockedPrices[sym] || pairLockedPrices[sym] || isTokenPriceLocked(sym)) return;

      const cfg = effectiveConfigMap.get(sym);
      if (cfg?.mode === 'locked' || cfg?.globalSource === 'yahoo') return;
      if (!cfg?.globalSource && STOCK_SKIP_SYMBOLS.has(sym)) return;
      if (sym === 'USDC' && cfg?.globalSource !== 'binance') return;

      const freshServerQuote = Boolean(serverOk && quotesPayload && quotesPayload[sym] && Number(quotesPayload[sym]?.priceUsd) > 0);
      if (freshServerQuote) return;

      const lastGlobal = lastGlobalLivePrices[sym];
      const isGlobalStillFresh = !force && serverOk && lastGlobal && nowFallbackMs - (lastGlobal.lastUpdated || 0) <= 15000;
      const throttleWindow = !force && !serverOk && lastGlobal && nowFallbackMs - (lastGlobal.lastUpdated || 0) <= 2500;
      if (isGlobalStillFresh || throttleWindow) return;

      const src = cfg?.globalSource || 'auto';
      const hasValidContract = isValidMarketContract(cfg?.contractAddress);
      const rawGSym = String(cfg?.globalSymbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

      if (src === 'dexscreener' || (src === 'auto' && hasValidContract && !knownBinanceBases.has(sym))) {
        directDexTargets.push({
          sym,
          contractAddress: hasValidContract ? cfg?.contractAddress : undefined,
          networkId: cfg?.networkId,
          query: cfg?.globalSymbol || sym
        });
        return;
      }

      if (src === 'coingecko') {
        const cgId = (cfg?.globalSymbol || CLIENT_COINGECKO_ID_MAP[sym] || sym).toLowerCase();
        directCoingeckoTargets.push({ sym, cgId });
        return;
      }

      const isExplicitBinance = src === 'binance';
      const isKnownBinance = knownBinanceBases.has(sym);
      const looksLikeBinanceUsdtPair = src === 'auto' && rawGSym.endsWith('USDT') && !hasValidContract;
      if (isExplicitBinance || isKnownBinance || looksLikeBinanceUsdtPair) {
        const baseOrPair = rawGSym || sym;
        const pairTicker = baseOrPair.endsWith('USDT') ? baseOrPair : `${baseOrPair}USDT`;
        const arr = directBinanceTickerToSyms.get(pairTicker) || [];
        arr.push(sym);
        directBinanceTickerToSyms.set(pairTicker, arr);
        return;
      }

      if (CLIENT_COINGECKO_ID_MAP[sym]) {
        directCoingeckoTargets.push({ sym, cgId: CLIENT_COINGECKO_ID_MAP[sym] });
      } else {
        directDexTargets.push({
          sym,
          contractAddress: hasValidContract ? cfg?.contractAddress : undefined,
          networkId: cfg?.networkId,
          query: cfg?.globalSymbol || sym
        });
      }
    });

    const resolvedDirectSyms = new Set<string>();

    // 2A. Direct Binance Spot (vision -> api) + USD-M Futures (fapi) fallback with strict delisted/stale closeTime filtering
    if (directBinanceTickerToSyms.size > 0) {
      const binanceSymbols = Array.from(directBinanceTickerToSyms.keys());
      const resolvedTickers = new Set<string>();
      const acceptSpotTickerItem = (item: any) => {
        const ticker = String(item?.symbol || '').toUpperCase().trim();
        const price = parseFloat(item?.lastPrice);
        const change = parseFloat(item?.priceChangePercent);
        const high = parseFloat(item?.highPrice);
        const low = parseFloat(item?.lowPrice);
        const vol = parseFloat(item?.quoteVolume);
        const closeTime = Number(item?.closeTime || 0);
        const isStale = closeTime > 0 && (Date.now() - closeTime > 6 * 3600_000);
        if (!ticker || !Number.isFinite(price) || price <= 0 || !Number.isFinite(vol) || vol < 1000 || isStale) {
          return;
        }
        resolvedTickers.add(ticker);
        const targetSyms = directBinanceTickerToSyms.get(ticker) || [ticker.replace('USDT', '')];
        targetSyms.forEach((s) => {
          resolvedDirectSyms.add(s);
          applyGlobalQuoteEntry(s, {
            priceUsd: price,
            change24h: Number.isFinite(change) ? change : 0,
            high24h: Number.isFinite(high) && high > 0 ? high : price * 1.02,
            low24h: Number.isFinite(low) && low > 0 ? low : price * 0.98,
            volume24h: vol,
            source: 'binance'
          });
        });
      };

      const perpOnlyTickers = new Set(['KASUSDT', 'HYPEUSDT', 'XMRUSDT', 'ANTUSDT']);
      try {
        const spotBatchCandidates = binanceSymbols.filter(t => !perpOnlyTickers.has(t));
        const chunkSize = 40;
        for (let i = 0; i < spotBatchCandidates.length; i += chunkSize) {
          const chunk = spotBatchCandidates.slice(i, i + chunkSize);
          let chunkOk = false;
          for (const host of ['https://data-api.binance.vision', 'https://api.binance.com']) {
            const url = `${host}/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(chunk))}`;
            const bRes = await fetch(url, { signal: AbortSignal.timeout(3500) }).catch(() => null);
            if (bRes && bRes.ok) {
              const parsed = await bRes.json().catch(() => null);
              if (Array.isArray(parsed) && parsed.length > 0) {
                parsed.forEach(acceptSpotTickerItem);
                chunkOk = true;
                break;
              }
            }
          }
          if (!chunkOk) {
            await Promise.allSettled(
              chunk.map(async (ticker) => {
                for (const host of ['https://data-api.binance.vision', 'https://api.binance.com']) {
                  const r = await fetch(`${host}/api/v3/ticker/24hr?symbol=${encodeURIComponent(ticker)}`, {
                    signal: AbortSignal.timeout(2500)
                  }).catch(() => null);
                  if (r && r.ok) {
                    const item = await r.json().catch(() => null);
                    if (item?.symbol) {
                      acceptSpotTickerItem(item);
                      return;
                    }
                  }
                }
              })
            );
          }
        }

        // Single bulk call to Binance USD-M Futures (fapi) resolves ALL perp-only or spot-delisted coins (XMR, HYPE, KAS, ANT, etc.)
        const missingSpotTickers = binanceSymbols.filter(t => !resolvedTickers.has(t));
        if (missingSpotTickers.length > 0) {
          const missingSet = new Set(missingSpotTickers);
          const fRes = await fetch('https://fapi.binance.com/fapi/v1/ticker/24hr', {
            signal: AbortSignal.timeout(3800)
          }).catch(() => null);
          if (fRes && fRes.ok) {
            const fList = await fRes.json().catch(() => null);
            if (Array.isArray(fList)) {
              const nowFapiMs = Date.now();
              fList.forEach((item: any) => {
                const ticker = String(item?.symbol || '').toUpperCase().trim();
                if (!missingSet.has(ticker)) return;
                const price = parseFloat(item?.lastPrice);
                const change = parseFloat(item?.priceChangePercent);
                const high = parseFloat(item?.highPrice);
                const low = parseFloat(item?.lowPrice);
                const vol = parseFloat(item?.quoteVolume);
                const closeTime = Number(item?.closeTime || 0);
                const isStaleFapi = closeTime > 0 && (nowFapiMs - closeTime > 6 * 3600_000);
                if (!Number.isFinite(price) || price <= 0 || isStaleFapi) return;
                const targetSyms = directBinanceTickerToSyms.get(ticker) || [ticker.replace('USDT', '')];
                targetSyms.forEach((s) => {
                  resolvedDirectSyms.add(s);
                  applyGlobalQuoteEntry(s, {
                    priceUsd: price,
                    change24h: Number.isFinite(change) ? change : 0,
                    high24h: Number.isFinite(high) && high > 0 ? high : price * 1.02,
                    low24h: Number.isFinite(low) && low > 0 ? low : price * 0.98,
                    volume24h: Number.isFinite(vol) && vol > 0 ? vol : 1000000,
                    source: 'binance'
                  });
                });
              });
            }
          }
        }

        // Any still-unresolved Binance symbol with a CoinGecko ID or DEX contract queues for 2B/2C
        directBinanceTickerToSyms.forEach((syms) => {
          syms.forEach((s) => {
            if (!resolvedDirectSyms.has(s)) {
              const cfg = effectiveConfigMap.get(s);
              if (CLIENT_COINGECKO_ID_MAP[s]) {
                directCoingeckoTargets.push({ sym: s, cgId: CLIENT_COINGECKO_ID_MAP[s] });
              } else if (cfg?.globalSource !== 'binance') {
                directDexTargets.push({
                  sym: s,
                  contractAddress: isValidMarketContract(cfg?.contractAddress) ? cfg?.contractAddress : undefined,
                  networkId: cfg?.networkId,
                  query: cfg?.globalSymbol || s
                });
              }
            }
          });
        });
      } catch {}
    }

    // 2B & 2C. Direct CoinGecko + Direct DexScreener fallbacks (essential on Android APK where /api/* proxy is absent)
    await Promise.allSettled([
      (async () => {
        if (directCoingeckoTargets.length === 0) return;
        const ids = Array.from(new Set(directCoingeckoTargets.map(t => t.cgId))).slice(0, 60);
        try {
          const cgRes = await fetch(
            `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids.join(','))}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true&include_market_cap=true`,
            { signal: AbortSignal.timeout(4000) }
          ).catch(() => null);
          if (cgRes && cgRes.ok) {
            const cgData = await cgRes.json().catch(() => null);
            directCoingeckoTargets.forEach((t) => {
              const entry = cgData?.[t.cgId];
              const price = Number(entry?.usd);
              if (Number.isFinite(price) && price > 0) {
                resolvedDirectSyms.add(t.sym);
                applyGlobalQuoteEntry(t.sym, {
                  priceUsd: price,
                  change24h: Number(entry?.usd_24h_change || 0) || 0,
                  volume24h: Number(entry?.usd_24h_vol || 0) || 0,
                  marketCapUsd: Number(entry?.usd_market_cap || 0) || 0,
                  source: 'coingecko'
                });
              }
            });
          }
        } catch {}
        // If any CoinGecko target missed and has a DEX contract/symbol, queue for DexScreener
        directCoingeckoTargets.forEach((t) => {
          if (!resolvedDirectSyms.has(t.sym)) {
            const cfg = effectiveConfigMap.get(t.sym);
            if (cfg && (isValidMarketContract(cfg.contractAddress) || cfg.globalSource !== 'coingecko')) {
              directDexTargets.push({
                sym: t.sym,
                contractAddress: isValidMarketContract(cfg.contractAddress) ? cfg.contractAddress : undefined,
                networkId: cfg.networkId,
                query: cfg.globalSymbol || t.sym
              });
            }
          }
        });
      })(),
      (async () => {
        const uniqueDex = directDexTargets.filter((t, i, arr) => arr.findIndex(x => x.sym === t.sym) === i);
        const cap = isTargetedFetch ? uniqueDex.length : (!serverOk ? 18 : 10);
        if (cap <= 0 || uniqueDex.length === 0) return;

        const mapNetToDexChain = (net?: string): string => {
          const n = String(net || '').toLowerCase();
          if (n.includes('sol')) return 'solana';
          if (n.includes('base')) return 'base';
          if (n.includes('bsc') || n.includes('bnb')) return 'bsc';
          if (n.includes('eth')) return 'ethereum';
          if (n.includes('arb')) return 'arbitrum';
          if (n.includes('pol') || n.includes('matic')) return 'polygon';
          if (n.includes('op')) return 'optimism';
          if (n.includes('avax')) return 'avalanche';
          return '';
        };

        await Promise.allSettled(
          uniqueDex.slice(0, cap).map(async (t) => {
            try {
              const targetNet = mapNetToDexChain(t.networkId);
              const url = t.contractAddress
                ? `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(t.contractAddress)}`
                : `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(t.query || t.sym)}`;
              const r = await fetch(url, { signal: AbortSignal.timeout(3500) }).catch(() => null);
              if (!r || !r.ok) return;
              const j = await r.json().catch(() => null);
              const pairs = Array.isArray(j?.pairs) ? j.pairs : [];
              const addrLow = (t.contractAddress || '').toLowerCase();
              const valid = pairs.filter((p: any) => {
                if (!p || !p.pairAddress || !(parseFloat(p?.priceUsd || '0') > 0)) return false;
                const pChain = String(p?.chainId || '').toLowerCase();
                if (targetNet && pChain !== targetNet) return false;
                if (addrLow) return String(p?.baseToken?.address || '').toLowerCase() === addrLow;
                return String(p?.baseToken?.symbol || '').toUpperCase().trim() === t.sym;
              });
              if (valid.length === 0) return;
              valid.sort((a: any, b: any) => {
                const liqDiff = Number(b?.liquidity?.usd || 0) - Number(a?.liquidity?.usd || 0);
                return liqDiff !== 0 ? liqDiff : Number(b?.volume?.h24 || 0) - Number(a?.volume?.h24 || 0);
              });
              const best = valid[0];
              const price = parseFloat(best?.priceUsd);
              if (!Number.isFinite(price) || price <= 0) return;
              applyGlobalQuoteEntry(t.sym, {
                priceUsd: price,
                change24h: parseFloat(best?.priceChange?.h24 ?? 0) || 0,
                volume24h: parseFloat(best?.volume?.h24 ?? 0) || 0,
                marketCapUsd: parseFloat(best?.marketCap ?? best?.fdv ?? 0) || 0,
                liquidityUsd: parseFloat(best?.liquidity?.usd ?? 0) || 0,
                pairAddress: best?.pairAddress,
                chainId: best?.chainId,
                contractAddress: best?.baseToken?.address || t.contractAddress,
                source: 'dexscreener'
              });
            } catch {}
          })
        );
      })()
    ]);

    notifySubscribers();
    return { ...currentLivePrices };
  };

  if (isTargetedFetch) {
    return runFetch();
  }

  activeCryptoFetchPromise = runFetch().finally(() => {
    activeCryptoFetchPromise = null;
  });
  return activeCryptoFetchPromise;
}

export function subscribeToLivePrices(callback: (prices: Record<string, LivePriceData>) => void): () => void {
  subscribers.add(callback);
  callback({ ...currentLivePrices });
  return () => {
    subscribers.delete(callback);
  };
}

export function applyLivePriceMicroTick(): Record<string, LivePriceData> {
  const stableCoins = new Set(['USDT', 'USDC']);
  const autoSync = syncAutoSyncFlagFromStorage();
  const lockedCustomSet = readLockedCustomPairsSet();
  const now = Date.now();

  // Map unlocked custom futures pairs & their movement modes so illiquid DEX / custom organic coins tick smoothly
  const customPairModes = new Map<string, string>();
  if (typeof window !== 'undefined') {
    try {
      const rawPairs = localStorage.getItem('baserocky_custom_futures_pairs_v1') || localStorage.getItem('baserocky_custom_futures_pairs');
      if (rawPairs) {
        const parsed = JSON.parse(rawPairs);
        if (Array.isArray(parsed)) {
          parsed.forEach((p: any) => {
            const base = String(p?.baseSymbol || p?.symbol?.split('/')?.[0] || '').toUpperCase().trim();
            if (!base) return;
            if (!lockedCustomSet.has(base) && !isTokenPriceLocked(base)) {
              customPairModes.set(base, String(p?.priceMovementMode || 'organic'));
            }
          });
        }
      }
    } catch {}
  }

  let changed = false;

  Object.keys(currentLivePrices).forEach(sym => {
    if (lockedPrices[sym] || pairLockedPrices[sym] || lockedCustomSet.has(sym) || stableCoins.has(sym) || isTokenPriceLocked(sym)) {
      return;
    }

    const item = currentLivePrices[sym];
    if (!item || item.priceUsd <= 0) return;

    const globalRef = lastGlobalLivePrices[sym];
    const extMeta = lastExternalQuoteMeta[sym];
    const extMovedRecently = extMeta ? (now - extMeta.lastMovedAt <= 3500) : false;

    if (globalRef && globalRef.priceUsd > 0 && autoSync && extMovedRecently) {
      if (item.priceUsd !== globalRef.priceUsd || item.change24h !== globalRef.change24h) {
        const prevPrice = item.priceUsd;
        item.priceUsd = globalRef.priceUsd;
        item.change24h = globalRef.change24h;
        item.direction = globalRef.priceUsd > prevPrice ? 'up' : globalRef.priceUsd < prevPrice ? 'down' : item.direction || 'neutral';
        item.lastUpdated = globalRef.lastUpdated || now;
        item.high24h = Math.max(globalRef.high24h || globalRef.priceUsd, globalRef.priceUsd);
        item.low24h = globalRef.low24h && globalRef.low24h > 0 ? Math.min(globalRef.low24h, globalRef.priceUsd) : globalRef.priceUsd;
        changed = true;
      }
      return;
    }

    // Only apply organic micro-ticks when there is no active global exchange feed (custom tokens or genuinely illiquid < $50k DEX pools)
    const effectivePairMetaMap = readEffectiveFuturesPairSourceMap();
    const pairSourceMeta = effectivePairMetaMap.get(sym);
    const isGlobalCexAsset =
      pairSourceMeta?.globalSource === 'binance' ||
      pairSourceMeta?.globalSource === 'coingecko' ||
      pairSourceMeta?.globalSource === 'yahoo' ||
      Boolean(DEFAULT_PRICES[sym] && sym !== 'BROCK');
    const moveMode = customPairModes.get(sym);
    const effectiveSource = globalRef?.source || item.source || '';
    const isLiquidExternalFeed =
      Boolean(globalRef && globalRef.priceUsd > 0) &&
      (effectiveSource === 'binance' ||
        effectiveSource === 'yahoo' ||
        effectiveSource === 'coingecko' ||
        (effectiveSource === 'dexscreener' && (globalRef?.volume24h || item.volume24h || 0) >= 50000));
    if (isLiquidExternalFeed || isGlobalCexAsset) return;

    const isIlliquidDex = effectiveSource === 'dexscreener' && ((globalRef?.volume24h || item.volume24h || 0) < 50000);
    const shouldOrganicTick = Boolean(moveMode && moveMode !== 'locked') || (!globalRef && sym !== 'BROCK' && !DEFAULT_PRICES[sym]) || isIlliquidDex;
    if (!shouldOrganicTick || !autoSync) return;

    const anchor = baseAnchorPrices[sym] && baseAnchorPrices[sym] > 0 ? baseAnchorPrices[sym] : (globalRef?.priceUsd || item.priceUsd);
    if (!baseAnchorPrices[sym] && anchor > 0) baseAnchorPrices[sym] = anchor;

    const volAmplitude =
      moveMode === 'stable'
        ? 0.0004
        : moveMode === 'high_volatility'
          ? 0.0032
          : moveMode === 'pump'
            ? 0.0022
            : 0.0016;
    const maxDeviation =
      moveMode === 'stable'
        ? 0.012
        : moveMode === 'high_volatility'
          ? 0.12
          : moveMode === 'pump'
            ? 0.10
            : 0.045;

    const driftBias = moveMode === 'pump' ? 0.08 : 0;
    const relFromAnchor = anchor > 0 ? (item.priceUsd - anchor) / anchor : 0;
    const meanReversion = -relFromAnchor * 0.18;
    const pctStep = ((Math.random() - 0.5) * 2 + driftBias) * volAmplitude + meanReversion * volAmplitude;
    const rawNext = item.priceUsd * (1 + pctStep);
    const clampedNext = Math.max(anchor * (1 - maxDeviation), Math.min(anchor * (1 + maxDeviation), rawNext));
    const nextPrice =
      anchor < 0.0001
        ? Number(clampedNext.toPrecision(6))
        : anchor < 1
          ? Number(clampedNext.toFixed(6))
          : anchor < 100
            ? Number(clampedNext.toFixed(4))
            : Number(clampedNext.toFixed(2));

    if (nextPrice > 0 && Math.abs(nextPrice - item.priceUsd) > 1e-12) {
      const prevPrice = item.priceUsd;
      const anchorDeltaPct = anchor > 0 ? ((nextPrice - anchor) / anchor) * 100 : 0;
      const baseChange = globalRef?.change24h || 0;
      item.priceUsd = nextPrice;
      item.change24h = Number((baseChange + anchorDeltaPct).toFixed(2));
      item.direction = nextPrice > prevPrice ? 'up' : nextPrice < prevPrice ? 'down' : item.direction || 'neutral';
      item.high24h = Math.max(item.high24h || nextPrice, nextPrice);
      item.low24h = item.low24h && item.low24h > 0 ? Math.min(item.low24h, nextPrice) : nextPrice;
      item.lastUpdated = now;
      changed = true;
    }
  });

  if (changed) {
    notifySubscribers();
  }

  return { ...currentLivePrices };
}

export async function syncServerPriceOverrides(): Promise<void> {
  try {
    const res = await fetch('/api/prices/overrides', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data?.overrides) {
      applyServerPriceOverrides(data.overrides, true);
    }
  } catch {}
}

export function upsertRealTimeDexQuote(
  symbol: string,
  quote: {
    priceUsd: number;
    change24h?: number;
    high24h?: number;
    low24h?: number;
    volume24h?: number;
    marketCapUsd?: number;
    liquidityUsd?: number;
    pairAddress?: string;
    chainId?: string;
    contractAddress?: string;
    source?: string;
  }
): void {
  const upper = (symbol || '').toUpperCase().replace('/USDT', '').trim();
  if (!upper || !quote || !Number.isFinite(quote.priceUsd) || quote.priceUsd <= 0) return;

  const effSource = quote.source || 'dexscreener';
  const effectiveCfg = readEffectiveFuturesPairSourceMap().get(upper);
  if (effectiveCfg?.globalSource && effectiveCfg.globalSource !== 'auto') {
    if (effectiveCfg.globalSource === 'dexscreener' && effSource !== 'dexscreener') return;
    if (effectiveCfg.globalSource === 'coingecko' && effSource === 'binance') return;
    if (effectiveCfg.globalSource === 'yahoo' && effSource !== 'yahoo') return;
  }

  const isDexSrc = effSource === 'dexscreener';
  const prev = currentLivePrices[upper];
  const prevPrice = prev?.priceUsd || quote.priceUsd;
  const quoteObj: LivePriceData = {
    symbol: upper,
    priceUsd: quote.priceUsd,
    change24h: Number.isFinite(quote.change24h) ? Number(Number(quote.change24h).toFixed(2)) : (prev?.change24h || 0),
    high24h: quote.high24h && quote.high24h > 0 ? quote.high24h : Math.max(prev?.high24h || 0, quote.priceUsd),
    low24h: quote.low24h && quote.low24h > 0 ? quote.low24h : (prev?.low24h && prev.low24h > 0 ? Math.min(prev.low24h, quote.priceUsd) : quote.priceUsd * 0.98),
    volume24h: quote.volume24h && quote.volume24h > 0 ? quote.volume24h : (prev?.volume24h || 1000000),
    ...(quote.marketCapUsd && quote.marketCapUsd > 0 ? { marketCapUsd: quote.marketCapUsd } : prev?.marketCapUsd ? { marketCapUsd: prev.marketCapUsd } : {}),
    ...(isDexSrc && quote.liquidityUsd && quote.liquidityUsd > 0 ? { liquidityUsd: quote.liquidityUsd } : (isDexSrc && prev?.liquidityUsd ? { liquidityUsd: prev.liquidityUsd } : {})),
    ...(isDexSrc && quote.pairAddress ? { pairAddress: quote.pairAddress } : (isDexSrc && prev?.pairAddress ? { pairAddress: prev.pairAddress } : {})),
    ...(isDexSrc && quote.chainId ? { chainId: quote.chainId } : (isDexSrc && prev?.chainId ? { chainId: prev.chainId } : {})),
    ...(quote.contractAddress ? { contractAddress: quote.contractAddress } : (isDexSrc && prev?.contractAddress ? { contractAddress: prev.contractAddress } : {})),
    source: effSource,
    direction: quote.priceUsd > prevPrice ? 'up' : quote.priceUsd < prevPrice ? 'down' : (prev?.direction || 'neutral'),
    lastUpdated: Date.now()
  };

  const futuresOvLocked = readFuturesAdminOverridesMap()[upper]?.mode === 'locked';
  if (
    !syncAutoSyncFlagFromStorage() ||
    lockedPrices[upper] ||
    pairLockedPrices[upper] ||
    isTokenPriceLocked(upper) ||
    futuresOvLocked ||
    readLockedCustomPairsSet().has(upper)
  ) {
    return;
  }

  const now = Date.now();
  const prevExt = lastExternalQuoteMeta[upper];
  const extMoved = !prevExt || (Math.abs(quote.priceUsd - prevExt.priceUsd) / Math.max(prevExt.priceUsd, 1e-12)) >= 0.0004;
  if (extMoved) {
    lastExternalQuoteMeta[upper] = { priceUsd: quote.priceUsd, lastMovedAt: now };
  }

  const isIlliquidStagnantDex =
    effSource === 'dexscreener' &&
    !extMoved &&
    prev &&
    prev.priceUsd > 0 &&
    (quote.volume24h || prev.volume24h || 0) < 50000 &&
    now - (lastExternalQuoteMeta[upper]?.lastMovedAt || now) > 2000;

  if (isIlliquidStagnantDex) {
    // Keep live micro-ticked price moving while updating liquidity/volume metadata & freshness timestamp
    lastGlobalLivePrices[upper] = quoteObj;
    currentLivePrices[upper] = {
      ...prev,
      ...(quoteObj.volume24h ? { volume24h: quoteObj.volume24h } : {}),
      ...(quoteObj.marketCapUsd ? { marketCapUsd: quoteObj.marketCapUsd } : {}),
      ...(quoteObj.liquidityUsd ? { liquidityUsd: quoteObj.liquidityUsd } : {}),
      ...(quoteObj.pairAddress ? { pairAddress: quoteObj.pairAddress } : {}),
      ...(quoteObj.chainId ? { chainId: quoteObj.chainId } : {}),
      ...(quoteObj.contractAddress ? { contractAddress: quoteObj.contractAddress } : {}),
      source: effSource,
      lastUpdated: now
    };
    schedulePersistLiveQuotesCache();
    notifySubscribers();
    return;
  }

  lastGlobalLivePrices[upper] = quoteObj;
  baseAnchorPrices[upper] = quote.priceUsd;
  currentLivePrices[upper] = quoteObj;
  schedulePersistLiveQuotesCache();
  notifySubscribers();
}

export function syncExternalStockPricesToLiveMarket(
  quotes: Record<string, { priceUsd: number; change24h: number; high24h?: number; low24h?: number; volumeRawUsd?: number }>
): void {
  if (!quotes || typeof quotes !== 'object') return;
  let updated = false;
  Object.entries(quotes).forEach(([sym, q]) => {
    const upper = sym.toUpperCase().trim();
    if (!upper || !q || !Number.isFinite(q.priceUsd) || q.priceUsd <= 0) return;

    const prevStockPrice = currentLivePrices[upper]?.priceUsd || q.priceUsd;
    const stockDir: 'up' | 'down' | 'neutral' =
      q.priceUsd > prevStockPrice
        ? 'up'
        : q.priceUsd < prevStockPrice
          ? 'down'
          : (currentLivePrices[upper]?.direction || 'neutral');

    const quoteObj: LivePriceData = {
      symbol: upper,
      priceUsd: q.priceUsd,
      change24h: Number((q.change24h || 0).toFixed(2)),
      high24h: q.high24h || currentLivePrices[upper]?.high24h || q.priceUsd * 1.02,
      low24h: q.low24h || currentLivePrices[upper]?.low24h || q.priceUsd * 0.98,
      volume24h: q.volumeRawUsd || currentLivePrices[upper]?.volume24h || 100000000,
      source: 'yahoo',
      direction: stockDir,
      lastUpdated: Date.now()
    };
    lastGlobalLivePrices[upper] = quoteObj;

    if (lockedPrices[upper] || pairLockedPrices[upper] || isTokenPriceLocked(upper)) return;
    baseAnchorPrices[upper] = q.priceUsd;
    currentLivePrices[upper] = quoteObj;
    updated = true;
  });
  if (updated) {
    schedulePersistLiveQuotesCache();
    notifySubscribers();
  }
}
