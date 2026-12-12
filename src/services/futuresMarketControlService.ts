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
import { getStoredAppLanguage } from './i18n';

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
  // Legacy custom tokens with undefined lock/movement fields default to locked; explicitly unlocked ('organic' / false) stay live
  if (pair.isCustom && pair.isPriceLocked !== false && !pair.priceMovementMode) {
    return 'locked';
  }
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

export interface ListingNetworkOption {
  id: string;
  label: string;
  shortLabel: string;
}

export const LISTING_NETWORK_OPTIONS: ListingNetworkOption[] = [
  { id: 'solana', label: 'Solana (SPL)', shortLabel: 'Solana' },
  { id: 'base-mainnet', label: 'Base Mainnet (ETH)', shortLabel: 'Base' },
  { id: 'ethereum', label: 'Ethereum (ERC-20)', shortLabel: 'Ethereum' },
  { id: 'bsc', label: 'BNB Smart Chain (BEP-20)', shortLabel: 'BSC' },
  { id: 'arbitrum', label: 'Arbitrum One', shortLabel: 'Arbitrum' },
  { id: 'polygon', label: 'Polygon PoS', shortLabel: 'Polygon' },
  { id: 'optimism', label: 'Optimism (OP Mainnet)', shortLabel: 'Optimism' },
  { id: 'avalanche', label: 'Avalanche C-Chain', shortLabel: 'Avalanche' },
  { id: 'sui', label: 'Sui Network', shortLabel: 'Sui' },
  { id: 'ton', label: 'TON Network', shortLabel: 'TON' },
  { id: 'tron', label: 'TRON (TRC-20)', shortLabel: 'TRON' },
  { id: 'bitcoin', label: 'Bitcoin Network', shortLabel: 'Bitcoin' }
];

export function normalizeListingNetworkId(raw?: string): string {
  const low = String(raw || '').toLowerCase().trim();
  if (!low) return '';
  if (low === 'solana' || low === 'sol') return 'solana';
  if (low === 'base' || low === 'base-mainnet') return 'base-mainnet';
  if (low === 'bsc' || low === 'bsc-mainnet' || low === 'bnb' || low === 'binance' || low === 'binance-smart-chain') return 'bsc';
  if (low === 'ethereum' || low === 'eth' || low === 'mainnet') return 'ethereum';
  if (low === 'arbitrum' || low === 'arbitrum-one' || low === 'arb') return 'arbitrum';
  if (low === 'polygon' || low === 'polygon-pos' || low === 'matic' || low === 'pol') return 'polygon';
  if (low === 'optimism' || low === 'optimistic-ethereum' || low === 'op') return 'optimism';
  if (low === 'avalanche' || low === 'avax' || low === 'avalanche-c-chain') return 'avalanche';
  if (low === 'sui' || low === 'sui-network') return 'sui';
  if (low === 'ton' || low === 'the-open-network') return 'ton';
  if (low === 'tron' || low === 'trx') return 'tron';
  if (low === 'bitcoin' || low === 'btc') return 'bitcoin';
  return low;
}

export function getListingNetworkLabel(raw?: string): string {
  const norm = normalizeListingNetworkId(raw);
  const found = LISTING_NETWORK_OPTIONS.find(o => o.id === norm);
  return found ? found.label : (raw ? raw.toUpperCase() : 'Auto');
}

const CLIENT_COINGECKO_ID_MAP: Record<string, { id: string; name: string; net?: string; native?: boolean }> = {
  BTC: { id: 'bitcoin', name: 'Bitcoin', net: 'bitcoin', native: true },
  ETH: { id: 'ethereum', name: 'Ethereum', net: 'ethereum', native: true },
  SOL: { id: 'solana', name: 'Solana', net: 'solana', native: true },
  BNB: { id: 'binancecoin', name: 'BNB', net: 'bsc', native: true },
  UNI: { id: 'uniswap', name: 'Uniswap', net: 'ethereum' },
  AAVE: { id: 'aave', name: 'Aave', net: 'ethereum' },
  LINK: { id: 'chainlink', name: 'Chainlink', net: 'ethereum' },
  MKR: { id: 'maker', name: 'Maker', net: 'ethereum' },
  INJ: { id: 'injective-protocol', name: 'Injective', net: 'ethereum' },
  SUI: { id: 'sui', name: 'Sui', net: 'sui', native: true },
  AVAX: { id: 'avalanche-2', name: 'Avalanche', net: 'avalanche', native: true },
  ARB: { id: 'arbitrum', name: 'Arbitrum', net: 'arbitrum', native: true },
  OP: { id: 'optimism', name: 'Optimism', net: 'optimism', native: true },
  MATIC: { id: 'matic-network', name: 'Polygon', net: 'polygon', native: true },
  POL: { id: 'polygon-ecosystem-token', name: 'Polygon', net: 'polygon', native: true },
  DOGE: { id: 'dogecoin', name: 'Dogecoin', net: 'bsc' },
  PEPE: { id: 'pepe', name: 'Pepe', net: 'ethereum' },
  SHIB: { id: 'shiba-inu', name: 'Shiba Inu', net: 'ethereum' },
  BONK: { id: 'bonk', name: 'Bonk', net: 'solana' },
  WIF: { id: 'dogwifcoin', name: 'dogwifhat', net: 'solana' },
  FLOKI: { id: 'floki', name: 'FLOKI', net: 'ethereum' },
  TON: { id: 'the-open-network', name: 'Toncoin', net: 'ton', native: true },
  NEAR: { id: 'near', name: 'NEAR Protocol', net: 'ethereum' },
  ADA: { id: 'cardano', name: 'Cardano', net: 'bsc' },
  XRP: { id: 'ripple', name: 'XRP', net: 'bsc' },
  TRX: { id: 'tron', name: 'TRON', net: 'tron', native: true },
  LTC: { id: 'litecoin', name: 'Litecoin', net: 'bsc' },
  DOT: { id: 'polkadot', name: 'Polkadot', net: 'ethereum' },
  ZEC: { id: 'zcash', name: 'Zcash', net: 'bsc' },
  APT: { id: 'aptos', name: 'Aptos', net: 'ethereum' },
  TIA: { id: 'celestia', name: 'Celestia', net: 'ethereum' },
  SEI: { id: 'sei-network', name: 'Sei', net: 'ethereum' },
  FET: { id: 'fetch-ai', name: 'Artificial Superintelligence Alliance', net: 'ethereum' },
  RENDER: { id: 'render-token', name: 'Render', net: 'solana' },
  WLD: { id: 'worldcoin-wld', name: 'Worldcoin', net: 'optimism' },
  JUP: { id: 'jupiter-exchange-solana', name: 'Jupiter', net: 'solana' },
  PYTH: { id: 'pyth-network', name: 'Pyth Network', net: 'solana' },
  ENA: { id: 'ethena', name: 'Ethena', net: 'ethereum' },
  PENDLE: { id: 'pendle', name: 'Pendle', net: 'arbitrum' },
  ONDO: { id: 'ondo-finance', name: 'Ondo', net: 'ethereum' },
  TAO: { id: 'bittensor', name: 'Bittensor', net: 'ethereum' },
  STX: { id: 'blockstack', name: 'Stacks', net: 'ethereum' },
  HYPE: { id: 'hyperliquid', name: 'Hyperliquid', net: 'arbitrum' },
  XAUT: { id: 'tether-gold', name: 'Tether Gold', net: 'ethereum' },
  PAXG: { id: 'pax-gold', name: 'PAX Gold', net: 'ethereum' },
  CAKE: { id: 'pancakeswap-token', name: 'PancakeSwap', net: 'bsc' },
  CRV: { id: 'curve-dao-token', name: 'Curve DAO', net: 'ethereum' },
  LDO: { id: 'lido-dao', name: 'Lido DAO', net: 'ethereum' },
  SNX: { id: 'havven', name: 'Synthetix', net: 'optimism' },
  SUSHI: { id: 'sushi', name: 'Sushi', net: 'ethereum' },
  DYDX: { id: 'dydx-chain', name: 'dYdX', net: 'ethereum' },
  GMX: { id: 'gmx', name: 'GMX', net: 'arbitrum' },
  COMP: { id: 'compound-governance-token', name: 'Compound', net: 'ethereum' },
  ATOM: { id: 'cosmos', name: 'Cosmos Hub', net: 'ethereum' },
  FIL: { id: 'filecoin', name: 'Filecoin', net: 'ethereum' },
  ICP: { id: 'internet-computer', name: 'Internet Computer', net: 'ethereum' },
  VET: { id: 'vechain', name: 'VeChain', net: 'bsc' },
  ALGO: { id: 'algorand', name: 'Algorand', net: 'ethereum' },
  HBAR: { id: 'hedera-hashgraph', name: 'Hedera', net: 'ethereum' },
  TRUMP: { id: 'official-trump', name: 'OFFICIAL TRUMP', net: 'solana' },
  PENGU: { id: 'pudgy-penguins', name: 'Pudgy Penguins', net: 'solana' },
  BRETT: { id: 'based-brett', name: 'Brett', net: 'base-mainnet' },
  AERO: { id: 'aerodrome-finance', name: 'Aerodrome Finance', net: 'base-mainnet' },
  VIRTUAL: { id: 'virtual-protocol', name: 'Virtuals Protocol', net: 'base-mainnet' },
  DEGEN: { id: 'degen-base', name: 'Degen', net: 'base-mainnet' },
  TOSHI: { id: 'toshi', name: 'Toshi', net: 'base-mainnet' },
  BGB: { id: 'bitget-token', name: 'Bitget Token', net: 'ethereum' },
  MNT: { id: 'mantle', name: 'Mantle', net: 'ethereum' },
  OKB: { id: 'okb', name: 'OKB', net: 'ethereum' },
  XMR: { id: 'monero', name: 'Monero', net: 'bitcoin' }
};

export function inferQuickNetworkFromInput(symbolOrPair: string, contractAddress?: string): string | null {
  const addr = String(contractAddress || '').trim();
  if (addr) {
    if (addr.includes('::') || (/^0x[a-fA-F0-9]{64}$/.test(addr))) {
      return 'sui';
    }
    if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(addr)) {
      return 'tron';
    }
    if (!addr.startsWith('0x') && /^[1-9A-HJ-NP-Za-km-z]{32,48}$/.test(addr)) {
      return 'solana';
    }
    if (/^(EQ|UQ)[A-Za-z0-9_-]{46}$/.test(addr)) {
      return 'ton';
    }
  }
  const cleanSym = String(symbolOrPair || '')
    .toUpperCase()
    .replace('/USDT', '')
    .replace('/USD', '')
    .replace(/[^A-Z0-9._-]/g, '')
    .trim();
  const baseSym = cleanSym.endsWith('USDT') && cleanSym.length > 5 ? cleanSym.slice(0, -4) : cleanSym;
  if (baseSym && CLIENT_COINGECKO_ID_MAP[baseSym]?.net) {
    return CLIENT_COINGECKO_ID_MAP[baseSym].net!;
  }
  return null;
}

const CLIENT_DEX_SLUG_TO_NET: Record<string, string> = {
  solana: 'solana',
  ethereum: 'ethereum',
  eth: 'ethereum',
  base: 'base-mainnet',
  bsc: 'bsc',
  arbitrum: 'arbitrum',
  polygon: 'polygon',
  optimism: 'optimism',
  avalanche: 'avalanche',
  ton: 'ton',
  sui: 'sui',
  tron: 'tron'
};

const CLIENT_CG_PLAT_TO_NET: Record<string, string> = {
  ethereum: 'ethereum',
  base: 'base-mainnet',
  solana: 'solana',
  'binance-smart-chain': 'bsc',
  'arbitrum-one': 'arbitrum',
  'polygon-pos': 'polygon',
  'optimistic-ethereum': 'optimism',
  avalanche: 'avalanche',
  sui: 'sui',
  'the-open-network': 'ton',
  tron: 'tron',
  bitcoin: 'bitcoin'
};

function formatCompactUsdClient(vol: number): string {
  if (!Number.isFinite(vol) || vol <= 0) return '$1.5M';
  if (vol >= 1_000_000_000) return `$${(vol / 1_000_000_000).toFixed(2)}B`;
  if (vol >= 1_000_000) return `$${(vol / 1_000_000).toFixed(2)}M`;
  if (vol >= 1_000) return `$${(vol / 1_000).toFixed(1)}K`;
  return `$${Math.round(vol)}`;
}

async function lookupExchangeTokenClientFallback(
  rawQuery: string,
  networkHint?: string
): Promise<ExchangeTokenLookupCandidate[]> {
  const cleanHint = normalizeListingNetworkId(networkHint);
  const looksLikeContract =
    (rawQuery.startsWith('0x') && rawQuery.length >= 24) ||
    (!rawQuery.includes(' ') && rawQuery.length >= 28 && !rawQuery.includes('/'));

  const normalizedTicker = looksLikeContract
    ? rawQuery
    : rawQuery
        .toUpperCase()
        .replace('/USDT', '')
        .replace('/USD', '')
        .replace(/[^A-Z0-9._-]/g, '')
        .trim();

  const baseSymbolGuess = !looksLikeContract && normalizedTicker.endsWith('USDT') && normalizedTicker.length > 5
    ? normalizedTicker.slice(0, -4)
    : normalizedTicker;

  const candidates: ExchangeTokenLookupCandidate[] = [];
  let binanceResult: any = null;
  let cgTopCoin: any = null;
  let cgList: any[] = [];
  let dexPairs: any[] = [];

  const knownCg = !looksLikeContract ? CLIENT_COINGECKO_ID_MAP[baseSymbolGuess] : undefined;

  await Promise.allSettled([
    // 1. Binance Vision / Binance Global / Binance US
    (async () => {
      if (looksLikeContract || !baseSymbolGuess || baseSymbolGuess.length > 16) return;
      const pairTicker = `${baseSymbolGuess}USDT`;
      const urls = [
        `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(pairTicker)}`,
        `https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=${encodeURIComponent(pairTicker)}`,
        `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(pairTicker)}`,
        `https://api.binance.us/api/v3/ticker/24hr?symbol=${encodeURIComponent(pairTicker)}`
      ];
      for (const u of urls) {
        try {
          const r = await fetch(u, { signal: AbortSignal.timeout(4000) });
          if (r.ok) {
            const j = await r.json();
            const p = parseFloat(j?.lastPrice);
            const vol = parseFloat(j?.quoteVolume || '0') || 0;
            if (Number.isFinite(p) && p > 0 && vol >= 1000) {
              binanceResult = {
                ticker: pairTicker,
                symbol: baseSymbolGuess,
                priceUsd: p,
                change24h: Number((parseFloat(j?.priceChangePercent || '0') || 0).toFixed(2)),
                high24h: parseFloat(j?.highPrice || '0') || p * 1.02,
                low24h: parseFloat(j?.lowPrice || '0') || p * 0.98,
                volumeRawUsd: Math.round(vol)
              };
              break;
            }
          }
        } catch {}
      }
    })(),

    // 2. CoinGecko (direct known ID in parallel + search + detail for primary match)
    (async () => {
      if (looksLikeContract) return;
      const directDetailPromise = knownCg
        ? fetch(
            `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(knownCg.id)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`,
            { signal: AbortSignal.timeout(4500) }
          ).then(r => (r.ok ? r.json() : null)).catch(() => null)
        : Promise.resolve(null);

      const directMarketsPromise = knownCg
        ? fetch(
            `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(knownCg.id)}&order=market_cap_desc&sparkline=false&price_change_percentage=24h`,
            { signal: AbortSignal.timeout(4500) }
          ).then(r => (r.ok ? r.json() : null)).catch(() => null)
        : Promise.resolve(null);

      let matchedCoins: any[] = [];
      try {
        const sr = await fetch(
          `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(baseSymbolGuess || rawQuery)}`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (sr.ok) {
          const sj = await sr.json();
          matchedCoins = Array.isArray(sj?.coins) ? sj.coins : [];
        }
      } catch {}

      const [detailRes, directMkt] = await Promise.all([directDetailPromise, directMarketsPromise]);
      if (detailRes) cgTopCoin = detailRes;
      if (Array.isArray(directMkt) && directMkt.length > 0) cgList = directMkt;

      const sortedExact = matchedCoins
        .filter((c: any) => String(c?.symbol || '').toUpperCase().trim() === baseSymbolGuess)
        .sort((a: any, b: any) => (Number(a?.market_cap_rank || 999999) - Number(b?.market_cap_rank || 999999)));
      const primaryId = knownCg?.id || sortedExact[0]?.id || matchedCoins[0]?.id;

      const topIds = Array.from(
        new Set([
          primaryId,
          ...sortedExact.slice(0, 4).map((c: any) => c.id),
          ...matchedCoins.slice(0, 3).map((c: any) => c.id)
        ].filter(Boolean))
      ).slice(0, 5);

      await Promise.all([
        (cgList.length === 0 && topIds.length > 0)
          ? fetch(
              `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(topIds.join(','))}&order=market_cap_desc&sparkline=false&price_change_percentage=24h`,
              { signal: AbortSignal.timeout(4500) }
            ).then(async (mr) => {
              if (mr.ok) {
                const md = await mr.json();
                if (Array.isArray(md)) cgList = md;
              }
            }).catch(() => {})
          : Promise.resolve(),
        (!cgTopCoin && primaryId)
          ? fetch(
              `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(primaryId)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`,
              { signal: AbortSignal.timeout(4500) }
            ).then(async (dr) => {
              if (dr.ok) cgTopCoin = await dr.json();
            }).catch(() => {})
          : Promise.resolve()
      ]);
    })(),

    // 3. DexScreener
    (async () => {
      const url = looksLikeContract
        ? `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(rawQuery)}`
        : `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(baseSymbolGuess || rawQuery)}`;
      try {
        const dr = await fetch(url, { signal: AbortSignal.timeout(4500) });
        if (dr.ok) {
          const dj = await dr.json();
          if (Array.isArray(dj?.pairs)) dexPairs = dj.pairs;
        }
      } catch {}
    })()
  ]);

  const sortedDexPairs = Array.isArray(dexPairs)
    ? [...dexPairs]
        .filter((p: any) => p && parseFloat(p?.priceUsd || '0') > 0 && p?.baseToken?.symbol)
        .sort((a: any, b: any) => {
          const cleanLow = rawQuery.toLowerCase();
          const aExact = looksLikeContract
            ? (String(a.baseToken?.address || '').toLowerCase() === cleanLow ? 1 : 0)
            : (String(a.baseToken?.symbol || '').toUpperCase().trim() === baseSymbolGuess ? 1 : 0);
          const bExact = looksLikeContract
            ? (String(b.baseToken?.address || '').toLowerCase() === cleanLow ? 1 : 0)
            : (String(b.baseToken?.symbol || '').toUpperCase().trim() === baseSymbolGuess ? 1 : 0);
          if (aExact !== bExact) return bExact - aExact;
          return Number(b?.liquidity?.usd || 0) - Number(a?.liquidity?.usd || 0);
        })
    : [];

  const exactDexTop = sortedDexPairs.find(
    (p: any) => String(p?.baseToken?.symbol || '').toUpperCase().trim() === baseSymbolGuess
  );

  const extractPlatform = (
    platforms: Record<string, string> | undefined,
    assetPlatformId?: string | null,
    symUpper?: string
  ): { networkId: string; contractAddress?: string } => {
    const cleanSym = (symUpper || baseSymbolGuess || '').toUpperCase().trim();
    const knownMeta = CLIENT_COINGECKO_ID_MAP[cleanSym];

    // 1. Native Layer-1 coin (BTC, ETH, SOL, BNB, AVAX, SUI, TON, TRX, etc.) unless caller strictly requested a bridged network hint
    if (knownMeta?.native && knownMeta.net && !cleanHint) {
      return { networkId: knownMeta.net };
    }

    // 2. CoinGecko's official home chain (`asset_platform_id`) when no explicit manual network hint is forced
    const homePlatKey = String(assetPlatformId || '').toLowerCase().trim();
    const homeNet = homePlatKey ? CLIENT_CG_PLAT_TO_NET[homePlatKey] : undefined;
    if (homeNet && !cleanHint) {
      const homeAddr = platforms && typeof platforms === 'object' ? platforms[homePlatKey] : undefined;
      return {
        networkId: homeNet,
        ...(typeof homeAddr === 'string' && homeAddr.trim().length >= 20 ? { contractAddress: homeAddr.trim() } : {})
      };
    }

    if (platforms && typeof platforms === 'object') {
      const pref = [
        ...(cleanHint ? [cleanHint] : []),
        ...(homeNet ? [homeNet] : []),
        ...(knownMeta?.net ? [knownMeta.net] : []),
        'ethereum', 'base-mainnet', 'arbitrum', 'bsc', 'polygon', 'optimism', 'solana', 'avalanche', 'sui', 'ton', 'tron'
      ];
      for (const net of pref) {
        for (const [k, addr] of Object.entries(platforms)) {
          if (CLIENT_CG_PLAT_TO_NET[k] === net && typeof addr === 'string' && addr.trim().length >= 20) {
            return { networkId: net, contractAddress: addr.trim() };
          }
        }
      }
      for (const [k, addr] of Object.entries(platforms)) {
        if (CLIENT_CG_PLAT_TO_NET[k] && typeof addr === 'string' && addr.trim().length >= 20) {
          return { networkId: CLIENT_CG_PLAT_TO_NET[k], contractAddress: addr.trim() };
        }
      }
    }

    if (cleanHint) return { networkId: cleanHint };
    if (knownMeta?.net) return { networkId: knownMeta.net };
    if (exactDexTop) {
      const dexNet = CLIENT_DEX_SLUG_TO_NET[String(exactDexTop.chainId || '').toLowerCase()];
      if (dexNet) {
        return {
          networkId: dexNet,
          ...(exactDexTop.baseToken?.address ? { contractAddress: String(exactDexTop.baseToken.address).trim() } : {})
        };
      }
    }
    return { networkId: 'ethereum' };
  };

  const topCgMarket = cgList.find((c: any) => String(c?.symbol || '').toUpperCase() === baseSymbolGuess) || cgList[0];

  if (!looksLikeContract && (binanceResult || cgTopCoin || topCgMarket)) {
    const cgPrice = Number(cgTopCoin?.market_data?.current_price?.usd ?? topCgMarket?.current_price ?? 0);
    const cgChange = Number(cgTopCoin?.market_data?.price_change_percentage_24h ?? topCgMarket?.price_change_percentage_24h ?? 0);
    const cgVol = Number(cgTopCoin?.market_data?.total_volume?.usd ?? topCgMarket?.total_volume ?? 0);
    const cgMcap = Number(cgTopCoin?.market_data?.market_cap?.usd ?? topCgMarket?.market_cap ?? 0);

    const symUpper = String(binanceResult?.symbol || cgTopCoin?.symbol || topCgMarket?.symbol || baseSymbolGuess).toUpperCase().trim();
    const coinName = String(cgTopCoin?.name || topCgMarket?.name || knownCg?.name || symUpper).trim();
    const logo =
      cgTopCoin?.image?.large ||
      cgTopCoin?.image?.small ||
      topCgMarket?.image ||
      `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/${symUpper.toLowerCase()}.png`;
    const { networkId: platNet, contractAddress: platAddr } = extractPlatform(
      cgTopCoin?.platforms,
      cgTopCoin?.asset_platform_id,
      symUpper
    );
    const effPrice = binanceResult?.priceUsd || cgPrice || 0;
    if (effPrice > 0) {
      const effVol = binanceResult?.volumeRawUsd || cgVol || 1500000;
      candidates.push({
        symbol: symUpper,
        pairSymbol: `${symUpper}/USDT`,
        name: `${coinName} Perpetual`,
        logoUrl: logo,
        priceUsd: effPrice,
        change24h: binanceResult ? binanceResult.change24h : Number((cgChange || 0).toFixed(2)),
        high24h: binanceResult?.high24h || effPrice * 1.02,
        low24h: binanceResult?.low24h || effPrice * 0.98,
        volumeRawUsd: effVol,
        volume24hUsd: formatCompactUsdClient(effVol),
        ...(cgMcap > 0 ? { marketCapUsd: Math.round(cgMcap) } : {}),
        networkId: platNet,
        ...(platAddr ? { contractAddress: platAddr } : {}),
        decimals: platNet === 'solana' || platNet === 'sui' || platNet === 'ton' ? 9 : 18,
        maxLeverage: binanceResult ? 50 : 20,
        globalSource: binanceResult ? 'binance' : 'coingecko',
        globalSymbol: binanceResult ? binanceResult.ticker : String(cgTopCoin?.id || topCgMarket?.id || knownCg?.id || symUpper.toLowerCase()),
        sourceLabel: binanceResult
          ? (cgTopCoin || topCgMarket || knownCg ? 'Binance + CoinGecko' : 'Binance Exchange')
          : 'CoinGecko Global'
      });
    }
  }

  cgList.slice(0, 4).forEach((c: any) => {
    const s = String(c?.symbol || '').toUpperCase().trim();
    const p = Number(c?.current_price || 0);
    if (!s || p <= 0) return;
    if (candidates.some(x => x.symbol === s && x.globalSource !== 'dexscreener')) return;
    const inferredNet =
      cleanHint ||
      CLIENT_COINGECKO_ID_MAP[s]?.net ||
      (exactDexTop && String(exactDexTop.baseToken?.symbol || '').toUpperCase() === s
        ? CLIENT_DEX_SLUG_TO_NET[String(exactDexTop.chainId || '').toLowerCase()]
        : undefined) ||
      'ethereum';
    candidates.push({
      symbol: s,
      pairSymbol: `${s}/USDT`,
      name: `${c.name || s} Perpetual`,
      logoUrl: c.image || undefined,
      priceUsd: p,
      change24h: Number((Number(c.price_change_percentage_24h || 0) || 0).toFixed(2)),
      volumeRawUsd: Math.round(Number(c.total_volume || 0) || 1000000),
      volume24hUsd: formatCompactUsdClient(Number(c.total_volume || 0) || 1000000),
      marketCapUsd: Number(c.market_cap || 0) > 0 ? Math.round(Number(c.market_cap)) : undefined,
      networkId: inferredNet,
      decimals: inferredNet === 'solana' || inferredNet === 'sui' ? 9 : 18,
      maxLeverage: 20,
      globalSource: 'coingecko',
      globalSymbol: String(c.id || s.toLowerCase()),
      sourceLabel: 'CoinGecko'
    });
  });

  if (sortedDexPairs.length > 0) {
    sortedDexPairs.slice(0, 4).forEach((p: any) => {
      const s = String(p.baseToken.symbol || '').toUpperCase().trim();
      const addr = String(p.baseToken.address || '').trim();
      const price = parseFloat(p.priceUsd);
      const chg = parseFloat(p.priceChange?.h24 || '0') || 0;
      const vol = parseFloat(p.volume?.h24 || '0') || 0;
      const liq = parseFloat(p.liquidity?.usd || '0') || 0;
      const mcap = parseFloat(p.marketCap ?? p.fdv ?? '0') || 0;
      const net = CLIENT_DEX_SLUG_TO_NET[String(p.chainId || '').toLowerCase()] || cleanHint || 'ethereum';
      if (!s || price <= 0) return;
      const duplicate = candidates.some(
        x =>
          x.symbol === s &&
          ((addr && x.contractAddress?.toLowerCase() === addr.toLowerCase()) ||
            (!looksLikeContract && x.globalSource === 'binance'))
      );
      if (duplicate) return;
      candidates.push({
        symbol: s,
        pairSymbol: `${s}/USDT`,
        name: `${p.baseToken?.name || s} Perpetual`,
        logoUrl: p?.info?.imageUrl || undefined,
        priceUsd: price,
        change24h: Number(chg.toFixed(2)),
        volumeRawUsd: vol > 0 ? Math.round(vol) : undefined,
        volume24hUsd: vol > 0 ? formatCompactUsdClient(vol) : '$500K',
        ...(mcap > 0 ? { marketCapUsd: Math.round(mcap) } : {}),
        ...(liq > 0 ? { liquidityUsd: Math.round(liq) } : {}),
        networkId: net,
        ...(addr ? { contractAddress: addr } : {}),
        decimals: net === 'solana' ? 6 : 18,
        maxLeverage: liq > 500_000 ? 50 : 20,
        globalSource: 'dexscreener',
        globalSymbol: addr || s,
        sourceLabel: `DexScreener (${String(p.chainId || 'DEX').toUpperCase()})`
      });
    });
  }

  return candidates.slice(0, 6);
}

export async function lookupExchangeToken(
  query: string,
  networkId?: string
): Promise<{ success: boolean; query: string; bestMatch: ExchangeTokenLookupCandidate | null; candidates: ExchangeTokenLookupCandidate[]; error?: string }> {
  const cleanQ = String(query || '').trim();
  if (!cleanQ) {
    return {
      success: false,
      query: '',
      bestMatch: null,
      candidates: [],
      error: getStoredAppLanguage() === 'id' ? 'Masukkan simbol atau alamat kontrak token.' : 'Enter a token symbol or contract address.'
    };
  }

  const normalizedHint = normalizeListingNetworkId(networkId);
  const params = new URLSearchParams({ q: cleanQ });
  if (normalizedHint) {
    params.set('networkId', normalizedHint);
  }

  const sanitizeCandidate = (c: ExchangeTokenLookupCandidate): ExchangeTokenLookupCandidate => ({
    ...c,
    networkId: normalizeListingNetworkId(c.networkId) || 'ethereum'
  });

  let serverFailed = false;
  let serverError: string | undefined;
  try {
    const res = await fetch(`/api/markets/lookup?${params.toString()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5500)
    });
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json().catch(() => null) : null;
    if (res.ok && data?.success && data.bestMatch) {
      const list = (Array.isArray(data.candidates) ? data.candidates : [data.bestMatch]).map(sanitizeCandidate);
      return {
        success: true,
        query: cleanQ,
        bestMatch: sanitizeCandidate(data.bestMatch),
        candidates: list
      };
    }
    if (res.ok && data?.success && !data.bestMatch) {
      serverFailed = true; // Try client direct multi-exchange fallback too
    } else {
      serverFailed = true;
      serverError = data?.error;
    }
  } catch {
    serverFailed = true;
  }

  if (serverFailed) {
    try {
      const clientCandidates = (await lookupExchangeTokenClientFallback(cleanQ, normalizedHint || undefined)).map(sanitizeCandidate);
      if (clientCandidates.length > 0) {
        return {
          success: true,
          query: cleanQ,
          bestMatch: clientCandidates[0],
          candidates: clientCandidates
        };
      }
    } catch {}
  }

  return {
    success: false,
    query: cleanQ,
    bestMatch: null,
    candidates: [],
    error: serverError || 'Token tidak ditemukan di bursa.'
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

  const prevSerialized = JSON.stringify(stripUndefinedDeep(futuresAdminConfig));
  const nextSerialized = JSON.stringify(stripUndefinedDeep(normalized));
  const didConfigChange = prevSerialized !== nextSerialized;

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
  let anyUnlockedFromOverride = false;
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
      if ((isTokenPriceLocked(sym) || Boolean(localPo)) && (ovTs === 0 || ovTs >= localPoTs)) {
        anyUnlockedFromOverride = true;
        setTokenPriceLock(sym, false, {
          skipServerSync: true,
          skipResync: true,
          skipLocalTimestamp: isRemoteSync,
          updatedAt: ovTs || Date.now()
        });
      }
    }
  });

  if (saveLocal && didConfigChange && typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_FUTURES_ADMIN_CONFIG_KEY, nextSerialized);
      if (!isRemoteSync) {
        localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(Date.now()));
      }
    } catch {}
  }

  if ((didConfigChange || anyUnlockedFromOverride || !isRemoteSync) && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('futures-market-config-updated', { detail: normalized }));
    window.dispatchEvent(new CustomEvent('futures-pairs-updated', { detail: getCustomFuturesPairs() }));
  }

  if ((resyncLive || anyUnlockedFromOverride) && normalized.globalAutoSyncEnabled) {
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
