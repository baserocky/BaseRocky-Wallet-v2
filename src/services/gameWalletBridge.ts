import { ethers } from 'ethers';
import { NetworkId, Token } from '../types';
import { getAllNetworks, normalizeNetworkId } from './networks';
import { DEFAULT_PRICES, getLivePricesSnapshot, LivePriceData } from './liveMarket';
import { deriveSolanaAddress } from './solana';

export type GameBetCurrency =
  | 'IDR'
  | 'USDT'
  | 'USD'
  | 'EUR'
  | 'CAD'
  | 'CNY'
  | 'INR'
  | 'SGD'
  | 'MYR'
  | 'GBP'
  | 'JPY'
  | 'AUD'
  | 'DEMO'
  | (string & {});

export type WalletFundingSource = 'ALL_NETWORKS' | string; // `${networkId}::${symbol}`

export interface GameCurrencyMeta {
  code: GameBetCurrency;
  badge: string;
  flag: string;
  symbol: string;
  nameId: string;
  nameEn: string;
  badgeBgClass: string;
  minBet: number;
  defaultBet: number;
  autoStepMin: number;
  isInteger: boolean;
  isFiat: boolean;
}

export const GAME_CURRENCY_LIST: GameCurrencyMeta[] = [
  {
    code: 'IDR',
    badge: 'ID',
    flag: '🇮🇩',
    symbol: 'Rp',
    nameId: 'Rupiah Indonesia',
    nameEn: 'Indonesian Rupiah',
    badgeBgClass: 'bg-rose-600 text-white',
    minBet: 100,
    defaultBet: 5000,
    autoStepMin: 100,
    isInteger: true,
    isFiat: true
  },
  {
    code: 'USDT',
    badge: '₮',
    flag: '₮',
    symbol: '$',
    nameId: 'Tether (USDT)',
    nameEn: 'Tether (USDT)',
    badgeBgClass: 'bg-emerald-500 text-black',
    minBet: 0.01,
    defaultBet: 0.5,
    autoStepMin: 0.01,
    isInteger: false,
    isFiat: false
  },
  {
    code: 'USD',
    badge: '$',
    flag: '🇺🇸',
    symbol: '$',
    nameId: 'Dolar AS (USD)',
    nameEn: 'US Dollar (USD)',
    badgeBgClass: 'bg-sky-400 text-black',
    minBet: 0.01,
    defaultBet: 0.5,
    autoStepMin: 0.01,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'EUR',
    badge: '€',
    flag: '🇪🇺',
    symbol: '€',
    nameId: 'Euro (EUR)',
    nameEn: 'Euro (EUR)',
    badgeBgClass: 'bg-indigo-400 text-black',
    minBet: 0.01,
    defaultBet: 0.5,
    autoStepMin: 0.01,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'CAD',
    badge: 'C$',
    flag: '🇨🇦',
    symbol: 'CA$',
    nameId: 'Dolar Kanada',
    nameEn: 'Canadian Dollar',
    badgeBgClass: 'bg-red-500 text-white',
    minBet: 0.01,
    defaultBet: 0.5,
    autoStepMin: 0.01,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'CNY',
    badge: '¥',
    flag: '🇨🇳',
    symbol: '¥',
    nameId: 'Yuan Tiongkok',
    nameEn: 'Chinese Yuan',
    badgeBgClass: 'bg-red-600 text-amber-200',
    minBet: 0.05,
    defaultBet: 2,
    autoStepMin: 0.05,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'INR',
    badge: '₹',
    flag: '🇮🇳',
    symbol: '₹',
    nameId: 'Rupee India',
    nameEn: 'Indian Rupee',
    badgeBgClass: 'bg-orange-500 text-white',
    minBet: 1,
    defaultBet: 25,
    autoStepMin: 1,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'SGD',
    badge: 'S$',
    flag: '🇸🇬',
    symbol: 'S$',
    nameId: 'Dolar Singapura',
    nameEn: 'Singapore Dollar',
    badgeBgClass: 'bg-teal-400 text-black',
    minBet: 0.01,
    defaultBet: 0.5,
    autoStepMin: 0.01,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'MYR',
    badge: 'RM',
    flag: '🇲🇾',
    symbol: 'RM',
    nameId: 'Ringgit Malaysia',
    nameEn: 'Malaysian Ringgit',
    badgeBgClass: 'bg-amber-400 text-black',
    minBet: 0.05,
    defaultBet: 1,
    autoStepMin: 0.05,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'GBP',
    badge: '£',
    flag: '🇬🇧',
    symbol: '£',
    nameId: 'Poundsterling',
    nameEn: 'British Pound',
    badgeBgClass: 'bg-purple-400 text-black',
    minBet: 0.01,
    defaultBet: 0.5,
    autoStepMin: 0.01,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'JPY',
    badge: '¥',
    flag: '🇯🇵',
    symbol: '¥',
    nameId: 'Yen Jepang',
    nameEn: 'Japanese Yen',
    badgeBgClass: 'bg-pink-400 text-black',
    minBet: 10,
    defaultBet: 100,
    autoStepMin: 10,
    isInteger: true,
    isFiat: true
  },
  {
    code: 'AUD',
    badge: 'A$',
    flag: '🇦🇺',
    symbol: 'A$',
    nameId: 'Dolar Australia',
    nameEn: 'Australian Dollar',
    badgeBgClass: 'bg-blue-500 text-white',
    minBet: 0.01,
    defaultBet: 0.5,
    autoStepMin: 0.01,
    isInteger: false,
    isFiat: true
  },
  {
    code: 'DEMO',
    badge: 'D',
    flag: '🎮',
    symbol: 'Rp',
    nameId: 'Demo (Gratis)',
    nameEn: 'Demo (Practice)',
    badgeBgClass: 'bg-[#00f0ff] text-black',
    minBet: 100,
    defaultBet: 5000,
    autoStepMin: 100,
    isInteger: true,
    isFiat: false
  }
];

export const FIAT_DISPLAY_CURRENCIES: GameCurrencyMeta[] = GAME_CURRENCY_LIST.filter(c => c.isFiat);

export interface CoreWalletCoinCatalogItem {
  symbol: string;
  name: string;
  defaultNetworkId: NetworkId;
  badgeText: string;
  colorClass: string;
}

export const CORE_WALLET_COIN_CATALOG: CoreWalletCoinCatalogItem[] = [
  { symbol: 'USDT', name: 'Tether USD', defaultNetworkId: 'base-mainnet', badgeText: '₮', colorClass: 'bg-[#26a17b] text-white' },
  { symbol: 'IDR', name: 'Rupiah Indonesia', defaultNetworkId: 'base-mainnet', badgeText: 'ID', colorClass: 'bg-rose-600 text-white' },
  { symbol: 'BNB', name: 'BNB Smart Chain', defaultNetworkId: 'bsc', badgeText: 'B', colorClass: 'bg-[#f3ba2f] text-black' },
  { symbol: 'SOL', name: 'Solana', defaultNetworkId: 'solana', badgeText: '◎', colorClass: 'bg-gradient-to-br from-[#00ffa3] to-[#dc1fff] text-black' },
  { symbol: 'POL', name: 'Polygon (POL)', defaultNetworkId: 'polygon', badgeText: 'P', colorClass: 'bg-[#8247e5] text-white' },
  { symbol: 'TRX', name: 'TRON (TRX)', defaultNetworkId: 'bsc', badgeText: 'T', colorClass: 'bg-[#ef0027] text-white' },
  { symbol: 'ETH', name: 'Ethereum', defaultNetworkId: 'ethereum', badgeText: 'Ξ', colorClass: 'bg-[#627eea] text-white' },
  { symbol: 'BTC', name: 'Bitcoin', defaultNetworkId: 'base-mainnet', badgeText: '₿', colorClass: 'bg-[#f7931a] text-white' },
  { symbol: 'USDC', name: 'USD Coin', defaultNetworkId: 'base-mainnet', badgeText: '$', colorClass: 'bg-[#2775ca] text-white' },
  { symbol: 'AVAX', name: 'Avalanche', defaultNetworkId: 'avalanche', badgeText: 'A', colorClass: 'bg-[#e84142] text-white' },
  { symbol: 'FTM', name: 'Fantom', defaultNetworkId: 'fantom', badgeText: 'F', colorClass: 'bg-[#1969ff] text-white' },
  { symbol: 'BROCK', name: 'BaseRocky', defaultNetworkId: 'base-mainnet', badgeText: 'R', colorClass: 'bg-emerald-400 text-black' }
];

export const GAME_BET_CURRENCY_STORAGE_KEY = 'baserocky_game_bet_currency_v1';
export const GAME_FUNDING_SOURCE_STORAGE_KEY = 'baserocky_game_funding_source_v1';
export const WALLET_DISPLAY_PREFS_STORAGE_KEY = 'baserocky_wallet_display_prefs_v1';
export const WALLET_DISPLAY_PREFS_EVENT = 'baserocky-wallet-display-prefs-updated';
const STORAGE_BALANCES_KEY = 'baserocky_balances_v2';

export interface WalletDisplayPreferences {
  hideZeroBalances: boolean;
  displayInFiat: boolean;
  preferredFiat: GameBetCurrency;
}

export function loadWalletDisplayPrefs(): WalletDisplayPreferences {
  try {
    const raw = localStorage.getItem(WALLET_DISPLAY_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const fiatCand = String(parsed?.preferredFiat || 'IDR').toUpperCase();
      const validFiat = FIAT_DISPLAY_CURRENCIES.some(c => c.code === fiatCand) ? fiatCand : 'IDR';
      return {
        hideZeroBalances: Boolean(parsed?.hideZeroBalances),
        displayInFiat: parsed?.displayInFiat !== undefined ? Boolean(parsed.displayInFiat) : true,
        preferredFiat: validFiat
      };
    }
  } catch {
    // ignore
  }
  return {
    hideZeroBalances: false,
    displayInFiat: true,
    preferredFiat: 'IDR'
  };
}

export function saveWalletDisplayPrefs(prefs: WalletDisplayPreferences): void {
  try {
    localStorage.setItem(WALLET_DISPLAY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent(WALLET_DISPLAY_PREFS_EVENT, { detail: prefs }));
  } catch {
    // ignore
  }
}

export function isFiatGameCurrency(code: string): boolean {
  const upper = String(code || '').toUpperCase();
  return FIAT_DISPLAY_CURRENCIES.some(c => c.code === upper);
}

const CRYPTO_COIN_STYLE_MAP: Record<string, { badge: string; badgeBgClass: string; name: string }> = {
  BTC: { badge: '₿', badgeBgClass: 'bg-[#f7931a] text-white', name: 'Bitcoin' },
  WBTC: { badge: '₿', badgeBgClass: 'bg-[#f7931a] text-white', name: 'Wrapped BTC' },
  ETH: { badge: 'Ξ', badgeBgClass: 'bg-[#627eea] text-white', name: 'Ethereum' },
  WETH: { badge: 'Ξ', badgeBgClass: 'bg-[#627eea] text-white', name: 'Wrapped ETH' },
  BNB: { badge: 'B', badgeBgClass: 'bg-[#f3ba2f] text-black', name: 'BNB' },
  SOL: { badge: '◎', badgeBgClass: 'bg-[#14f195] text-black', name: 'Solana' },
  POL: { badge: 'P', badgeBgClass: 'bg-[#8247e5] text-white', name: 'Polygon' },
  MATIC: { badge: 'P', badgeBgClass: 'bg-[#8247e5] text-white', name: 'Polygon' },
  TRX: { badge: 'T', badgeBgClass: 'bg-[#ef0027] text-white', name: 'TRON' },
  USDC: { badge: '$', badgeBgClass: 'bg-[#2775ca] text-white', name: 'USD Coin' },
  AVAX: { badge: 'A', badgeBgClass: 'bg-[#e84142] text-white', name: 'Avalanche' },
  FTM: { badge: 'F', badgeBgClass: 'bg-[#1969ff] text-white', name: 'Fantom' },
  BROCK: { badge: 'R', badgeBgClass: 'bg-emerald-400 text-black', name: 'BaseRocky' },
  LTC: { badge: 'Ł', badgeBgClass: 'bg-slate-300 text-black', name: 'Litecoin' },
  DOGE: { badge: 'Ð', badgeBgClass: 'bg-amber-400 text-black', name: 'Dogecoin' },
  XRP: { badge: '✕', badgeBgClass: 'bg-slate-600 text-white', name: 'Ripple' }
};

function computeCleanCryptoStep(targetUsd: number, priceUsd: number): number {
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) return 0.0001;
  const raw = targetUsd / priceUsd;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / pow;
  const nice = norm >= 5 ? 5 : norm >= 2 ? 2 : 1;
  return Number((nice * pow).toPrecision(2));
}

export function getGameCurrencyMeta(code: string): GameCurrencyMeta {
  const upper = String(code || 'IDR').toUpperCase().trim();
  const known = GAME_CURRENCY_LIST.find(c => c.code === upper);
  if (known) return known;

  const coinStyle = CRYPTO_COIN_STYLE_MAP[upper];
  const priceUsd = resolveAssetUsdPrice(upper) || 1;
  const minBet = computeCleanCryptoStep(0.01, priceUsd);
  const defaultBet = computeCleanCryptoStep(0.5, priceUsd);

  return {
    code: upper,
    badge: coinStyle?.badge || upper.slice(0, 2),
    flag: coinStyle?.badge || upper.slice(0, 2),
    symbol: '',
    nameId: coinStyle?.name || upper,
    nameEn: coinStyle?.name || upper,
    badgeBgClass: coinStyle?.badgeBgClass || 'bg-cyan-500 text-black',
    minBet,
    defaultBet,
    autoStepMin: minBet,
    isInteger: false,
    isFiat: false
  };
}

export function loadSavedGameCurrency(fallback: GameBetCurrency = 'IDR'): GameBetCurrency {
  try {
    const saved = localStorage.getItem(GAME_BET_CURRENCY_STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.toUpperCase().trim() as GameBetCurrency;
    }
  } catch {
    // ignore
  }
  return fallback;
}

export function savePreferredGameCurrency(currency: GameBetCurrency): void {
  try {
    localStorage.setItem(GAME_BET_CURRENCY_STORAGE_KEY, currency);
  } catch {
    // ignore
  }
}

export function loadSavedFundingSource(): WalletFundingSource {
  try {
    const saved = localStorage.getItem(GAME_FUNDING_SOURCE_STORAGE_KEY);
    if (saved && saved.trim()) return saved;
  } catch {
    // ignore
  }
  return 'ALL_NETWORKS';
}

export function savePreferredFundingSource(source: WalletFundingSource): void {
  try {
    localStorage.setItem(GAME_FUNDING_SOURCE_STORAGE_KEY, source);
  } catch {
    // ignore
  }
}

export function getCurrencyPerUsd(currency: string, idrPerUsd: number = 16350): number {
  const safeIdr = Number.isFinite(idrPerUsd) && idrPerUsd > 1000 ? idrPerUsd : 16350;
  const upper = String(currency || 'IDR').toUpperCase().trim();
  switch (upper) {
    case 'IDR':
    case 'DEMO':
      return safeIdr;
    case 'USDT':
    case 'USD':
    case 'USDC':
      return 1;
    case 'EUR':
      return 0.92;
    case 'CAD':
      return 1.38;
    case 'CNY':
      return 7.25;
    case 'INR':
      return 84.5;
    case 'SGD':
      return 1.35;
    case 'MYR':
      return 4.45;
    case 'GBP':
      return 0.78;
    case 'JPY':
      return 155;
    case 'AUD':
      return 1.52;
    default: {
      const coinPriceUsd = resolveAssetUsdPrice(upper, undefined, undefined, safeIdr);
      return coinPriceUsd > 0 ? 1 / coinPriceUsd : 1;
    }
  }
}

export function convertUsdToGameCurrency(
  usdAmount: number,
  currency: GameBetCurrency | string,
  idrPerUsd: number = 16350
): number {
  if (!Number.isFinite(usdAmount) || usdAmount === 0) return 0;
  return usdAmount * getCurrencyPerUsd(currency, idrPerUsd);
}

export function convertGameCurrencyToUsd(
  amount: number,
  currency: GameBetCurrency | string,
  idrPerUsd: number = 16350
): number {
  if (!Number.isFinite(amount) || amount === 0) return 0;
  return amount / getCurrencyPerUsd(currency, idrPerUsd);
}

export function convertGameCurrencyToIdr(
  amount: number,
  currency: GameBetCurrency | string,
  idrPerUsd: number = 16350
): number {
  const safeIdr = Number.isFinite(idrPerUsd) && idrPerUsd > 1000 ? idrPerUsd : 16350;
  if (currency === 'IDR' || currency === 'DEMO') return amount;
  return convertGameCurrencyToUsd(amount, currency, safeIdr) * safeIdr;
}

export function convertBetweenGameCurrencies(
  amount: number,
  fromCurrency: GameBetCurrency | string,
  toCurrency: GameBetCurrency | string,
  idrPerUsd: number = 16350
): number {
  if (fromCurrency === toCurrency) return amount;
  const usd = convertGameCurrencyToUsd(amount, fromCurrency, idrPerUsd);
  return convertUsdToGameCurrency(usd, toCurrency, idrPerUsd);
}

export function roundGameCurrencyAmount(
  amount: number,
  currency: GameBetCurrency | string,
  betAmountForScale: number = 1
): number {
  if (!Number.isFinite(amount)) return 0;
  const upper = String(currency || 'IDR').toUpperCase().trim();
  if (upper === 'IDR' || upper === 'DEMO' || upper === 'JPY') {
    return Math.round(amount);
  }
  const isCrypto = !isFiatGameCurrency(upper) && upper !== 'USDT';
  const scale = isCrypto
    ? 100_000_000
    : betAmountForScale > 0 && betAmountForScale < 0.05
    ? 1_000_000
    : 10_000;
  return Math.round(amount * scale) / scale;
}

export function formatGameBalanceText(amount: number, currency: GameBetCurrency | string): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const upper = String(currency || 'IDR').toUpperCase().trim();
  if (upper === 'IDR' || upper === 'DEMO') {
    return Math.round(safe).toLocaleString('id-ID');
  }
  if (upper === 'JPY') {
    return Math.round(safe).toLocaleString('en-US');
  }
  if (!isFiatGameCurrency(upper)) {
    // Crypto balances use crisp 8-decimal Stake style (or 4-8 decimals for larger values)
    return safe.toLocaleString('en-US', {
      minimumFractionDigits: safe === 0 || safe < 1 ? 8 : 4,
      maximumFractionDigits: 8
    });
  }
  return safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: safe > 0 && safe < 1 ? 4 : 2
  });
}

export function formatGameMoneyWithUnit(amount: number, currency: GameBetCurrency | string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const upper = String(currency || 'IDR').toUpperCase().trim();
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const meta = getGameCurrencyMeta(upper);

  if (upper === 'IDR' || upper === 'DEMO') {
    return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
  }
  if (upper === 'JPY') {
    return `${sign}¥${Math.round(abs).toLocaleString('en-US')}`;
  }
  if (upper === 'USDT') {
    const dec = abs > 0 && abs < 1 ? 4 : 2;
    return `${sign}$${abs.toFixed(dec)} USDT`;
  }
  if (!meta.isFiat) {
    const dec = abs === 0 ? 4 : abs < 0.01 ? 8 : abs < 1 ? 6 : 4;
    return `${sign}${abs.toFixed(dec)} ${upper}`;
  }
  const dec = abs > 0 && abs < 1 ? 4 : 2;
  return `${sign}${meta.symbol}${abs.toFixed(dec)} ${upper}`;
}

export function formatBetEquivalentPreview(
  betAmount: number,
  currency: GameBetCurrency | string,
  idrPerUsd: number = 16350
): string {
  const safe = Number.isFinite(betAmount) && betAmount > 0 ? betAmount : 0;
  const usd = convertGameCurrencyToUsd(safe, currency, idrPerUsd);
  if (currency === 'IDR' || currency === 'DEMO') {
    return `≈ ${usd.toFixed(4)} USDT`;
  }
  const idrEq = Math.round(usd * (idrPerUsd > 1000 ? idrPerUsd : 16350));
  if (currency === 'USDT' || currency === 'USD') {
    return `≈ Rp ${idrEq.toLocaleString('id-ID')}`;
  }
  return `≈ $${usd.toFixed(2)} · Rp ${idrEq.toLocaleString('id-ID')}`;
}

export interface WalletGameAsset {
  key: string; // `${networkId}::${symbol}`
  networkId: NetworkId;
  networkName: string;
  symbol: string;
  amount: number;
  priceUsd: number;
  valueUsd: number;
}

export interface WalletGamePortfolio {
  assets: WalletGameAsset[];
  positiveAssets: WalletGameAsset[];
  totalUsd: number;
}

const PRICE_SYMBOL_ALIAS: Record<string, string> = {
  MATIC: 'POL',
  WPOL: 'POL',
  WMATIC: 'POL',
  WETH: 'ETH',
  WBNB: 'BNB',
  BTCB: 'BTC',
  WBTC: 'BTC',
  WSOL: 'SOL',
  WAVAX: 'AVAX',
  WFTM: 'FTM',
  USDT0: 'USDT',
  'USD₮': 'USDT',
  BUSD: 'USDT',
  FDUSD: 'USDT',
  DAI: 'USDC'
};

export function resolveAssetUsdPrice(
  symbol: string,
  tokenPriceUsd?: number,
  livePricesMap?: Record<string, LivePriceData>,
  idrPerUsd: number = 16350
): number {
  const upper = String(symbol || '').toUpperCase().trim();
  const safeIdr = Number.isFinite(idrPerUsd) && idrPerUsd > 1000 ? idrPerUsd : 16350;
  if (!upper) return 0;
  if (upper === 'IDR') return 1 / safeIdr;
  if (upper === 'USDT' || upper === 'USDC' || upper === 'DAI' || upper === 'BUSD' || upper === 'FDUSD') {
    return 1;
  }
  if (Number.isFinite(tokenPriceUsd) && Number(tokenPriceUsd) > 0) {
    return Number(tokenPriceUsd);
  }
  const live = livePricesMap || getLivePricesSnapshot();
  const directLive = live[upper]?.priceUsd;
  if (Number.isFinite(directLive) && Number(directLive) > 0) return Number(directLive);

  const alias = PRICE_SYMBOL_ALIAS[upper];
  if (alias) {
    const aliasLive = live[alias]?.priceUsd;
    if (Number.isFinite(aliasLive) && Number(aliasLive) > 0) return Number(aliasLive);
    const aliasDef = DEFAULT_PRICES[alias]?.priceUsd;
    if (Number.isFinite(aliasDef) && Number(aliasDef) > 0) return Number(aliasDef);
  }

  const defDirect = DEFAULT_PRICES[upper]?.priceUsd;
  if (Number.isFinite(defDirect) && Number(defDirect) > 0) return Number(defDirect);

  // Conservative fallback for custom/meme tokens so balances are never lost
  if (upper === 'TRX') return 0.25;
  return 0;
}

function getRawWalletStorageNetworksForAddress(address?: string): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  if (!address) return out;
  try {
    const raw = localStorage.getItem(STORAGE_BALANCES_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return out;

    const keys = new Set<string>([address, address.toLowerCase()]);
    if (ethers.isAddress(address)) keys.add(ethers.getAddress(address));
    try {
      keys.add(deriveSolanaAddress(address));
    } catch {
      // ignore
    }

    for (const accKey of keys) {
      const netTree = parsed[accKey];
      if (!netTree || typeof netTree !== 'object') continue;
      for (const [netId, balMap] of Object.entries(netTree)) {
        if (!balMap || typeof balMap !== 'object') continue;
        const normNet = normalizeNetworkId(netId as NetworkId);
        if (!out[normNet]) out[normNet] = {};
        for (const [sym, val] of Object.entries(balMap as Record<string, unknown>)) {
          const upper = String(sym || '').toUpperCase().trim();
          const num = parseFloat(String(val || '0').replace(/,/g, ''));
          if (upper && Number.isFinite(num) && num >= 0) {
            const prev = out[normNet][upper] ?? 0;
            if (num > prev) out[normNet][upper] = num;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return out;
}

export function collectAllWalletGameAssets(params: {
  address?: string | null;
  tokens?: Token[];
  getAccountBalances?: (accAddressKey: string, networkId: NetworkId) => Record<string, string>;
  getTokenBalance?: (symbolOrToken: string | Token, networkId?: NetworkId, accKey?: string) => number | string;
  livePrices?: Record<string, LivePriceData>;
  idrPerUsd?: number;
}): WalletGamePortfolio {
  const { address, tokens = [], getAccountBalances, getTokenBalance, livePrices, idrPerUsd = 16350 } = params;
  const allNetworks = getAllNetworks();
  const pricesMap = livePrices || getLivePricesSnapshot();

  const rawStorageNets = address ? getRawWalletStorageNetworksForAddress(address) : {};
  const candidateNetIds = Array.from(
    new Set<NetworkId>([
      'base-mainnet',
      'ethereum',
      'bsc',
      'polygon',
      'solana',
      'arbitrum',
      'optimism',
      'avalanche',
      'fantom',
      'linea',
      'scroll',
      'morph',
      ...(Object.keys(allNetworks) as NetworkId[]),
      ...(Object.keys(rawStorageNets) as NetworkId[]),
      ...tokens.map(t => t.networkId).filter((n): n is NetworkId => Boolean(n && n !== 'all'))
    ])
  );

  // De-duplicated map keyed by `${normNetId}::${upperSymbol}`
  const assetMap = new Map<string, WalletGameAsset>();

  const upsertAsset = (netIdRaw: NetworkId, symRaw: string, rawAmount: number, tokenPriceUsd?: number) => {
    const netId = normalizeNetworkId(netIdRaw || 'base-mainnet');
    const symbol = String(symRaw || '').toUpperCase().trim();
    if (!symbol || !Number.isFinite(rawAmount) || rawAmount < 0) return;

    const key = `${netId}::${symbol}`;
    const existing = assetMap.get(key);
    const priceUsd = resolveAssetUsdPrice(symbol, tokenPriceUsd, pricesMap, idrPerUsd);
    const nextAmount = existing ? Math.max(existing.amount, rawAmount) : rawAmount;
    const resolvedPrice = existing && existing.priceUsd > 0 ? existing.priceUsd : priceUsd;
    const netName = allNetworks[netId]?.shortName || allNetworks[netId]?.name || netId.toUpperCase();

    assetMap.set(key, {
      key,
      networkId: netId,
      networkName: netName,
      symbol,
      amount: nextAmount,
      priceUsd: resolvedPrice,
      valueUsd: nextAmount * resolvedPrice
    });
  };

  if (address) {
    // 1. Scan all stored balances across every known & custom network
    for (const netId of candidateNetIds) {
      if (typeof getAccountBalances === 'function') {
        try {
          const map = getAccountBalances(address, netId);
          for (const [sym, val] of Object.entries(map || {})) {
            const num = parseFloat(String(val || '0').replace(/,/g, ''));
            if (Number.isFinite(num) && num >= 0) {
              upsertAsset(netId, sym, num);
            }
          }
        } catch {
          // ignore
        }
      }
      const rawMap = rawStorageNets[normalizeNetworkId(netId)];
      if (rawMap) {
        for (const [sym, num] of Object.entries(rawMap)) {
          upsertAsset(netId, sym, num);
        }
      }
    }
  }

  // 2. Scan active tokens state (includes native gas tokens BNB, SOL, POL, ETH, AVAX, FTM + TRX, BTC, USDT, USDC, BROCK, IDR, etc.)
  for (const tok of tokens) {
    const sym = String(tok.symbol || '').toUpperCase().trim();
    if (!sym) continue;
    const netId = (tok.networkId && tok.networkId !== 'all' ? tok.networkId : 'base-mainnet') as NetworkId;

    let tokBal = parseFloat(String(tok.balance || '0').replace(/,/g, ''));
    if (address && typeof getTokenBalance === 'function') {
      try {
        const direct = getTokenBalance(tok.symbol, netId, address);
        const directNum = typeof direct === 'number' ? direct : parseFloat(String(direct || '0').replace(/,/g, ''));
        if (Number.isFinite(directNum) && directNum > tokBal) {
          tokBal = directNum;
        }
      } catch {
        // ignore
      }
    }
    upsertAsset(netId, sym, Number.isFinite(tokBal) ? tokBal : 0, tok.priceUsd);
  }

  const assets = Array.from(assetMap.values()).sort((a, b) => {
    const aPos = a.valueUsd > 1e-8 ? 1 : 0;
    const bPos = b.valueUsd > 1e-8 ? 1 : 0;
    if (aPos !== bPos) return bPos - aPos;
    if (Math.abs(b.valueUsd - a.valueUsd) > 1e-6) return b.valueUsd - a.valueUsd;
    return b.amount - a.amount;
  });

  const positiveAssets = assets.filter(a => a.amount > 0 && a.valueUsd > 0);
  const totalUsd = positiveAssets.reduce((sum, a) => sum + a.valueUsd, 0);

  return { assets, positiveAssets, totalUsd };
}

export function getAvailableBalanceInCurrency(params: {
  portfolio: WalletGamePortfolio;
  fundingSource: WalletFundingSource;
  betCurrency: GameBetCurrency;
  demoBalanceIdr: number;
  idrPerUsd: number;
}): number {
  const { portfolio, fundingSource, betCurrency, demoBalanceIdr, idrPerUsd } = params;
  if (betCurrency === 'DEMO') return Math.max(0, demoBalanceIdr);

  if (fundingSource && fundingSource !== 'ALL_NETWORKS') {
    const picked = portfolio.assets.find(a => a.key === fundingSource);
    if (!picked) return 0;
    if (picked.symbol === betCurrency) return picked.amount;
    return convertUsdToGameCurrency(picked.valueUsd, betCurrency, idrPerUsd);
  }

  // ALL_NETWORKS: combined value of all wallet networks/coins converted into betCurrency
  return convertUsdToGameCurrency(portfolio.totalUsd, betCurrency, idrPerUsd);
}

export function getFundingSourceDisplayLabel(
  fundingSource: WalletFundingSource,
  portfolio: WalletGamePortfolio,
  isId: boolean
): string {
  if (!fundingSource || fundingSource === 'ALL_NETWORKS') {
    return isId ? 'Semua Jaringan Wallet' : 'All Wallet Networks';
  }
  const picked = portfolio.assets.find(a => a.key === fundingSource);
  if (!picked) {
    const [net, sym] = fundingSource.split('::');
    return `${sym || ''} (${net || ''})`;
  }
  return `${picked.symbol} · ${picked.networkName}`;
}

export interface AppliedAssetTarget {
  networkId: NetworkId;
  symbol: string;
}

/**
 * Applies a real-wallet debit (bet) or credit (payout) across multi-chain balances
 * in the exact converted USD value of `deltaCurrencyAmount`.
 */
export async function applyMultiChainGameDelta(params: {
  address?: string | null;
  fundingSource: WalletFundingSource;
  betCurrency: GameBetCurrency;
  deltaCurrencyAmount: number;
  idrPerUsd: number;
  portfolio: WalletGamePortfolio;
  manualAdjustUserBalance: (
    targetAddress: string,
    networkId: NetworkId,
    tokenSymbol: string,
    amountChange: number,
    reason?: string
  ) => Promise<void> | void;
  refreshBalances?: () => void;
  note: string;
  preferredCreditTarget?: AppliedAssetTarget | null;
}): Promise<{ ok: boolean; primaryTarget: AppliedAssetTarget | null }> {
  const {
    address,
    fundingSource,
    betCurrency,
    deltaCurrencyAmount,
    idrPerUsd,
    portfolio,
    manualAdjustUserBalance,
    refreshBalances,
    note,
    preferredCreditTarget
  } = params;

  if (!address || betCurrency === 'DEMO' || !Number.isFinite(deltaCurrencyAmount) || deltaCurrencyAmount === 0) {
    return { ok: true, primaryTarget: preferredCreditTarget || null };
  }

  const safeIdr = Number.isFinite(idrPerUsd) && idrPerUsd > 1000 ? idrPerUsd : 16350;
  const deltaUsdAbs = Math.abs(convertGameCurrencyToUsd(deltaCurrencyAmount, betCurrency, safeIdr));

  // DEBIT (Bet Placement)
  if (deltaCurrencyAmount < 0) {
    let candidates: WalletGameAsset[] = [];

    if (fundingSource && fundingSource !== 'ALL_NETWORKS') {
      const specific = portfolio.positiveAssets.find(a => a.key === fundingSource);
      if (specific) candidates = [specific];
    } else {
      const rankAsset = (a: WalletGameAsset): number => {
        if (a.symbol === betCurrency) return 0; // Exact currency match first (e.g. IDR or USDT)
        if (a.symbol === 'IDR' || a.symbol === 'USDT' || a.symbol === 'USDC' || a.symbol === 'DAI') return 1;
        return 2; // Crypto gas & multi-chain coins (BNB, SOL, POL, TRX, ETH, BTC, etc.)
      };
      candidates = [...portfolio.positiveAssets].sort((a, b) => {
        const ra = rankAsset(a);
        const rb = rankAsset(b);
        if (ra !== rb) return ra - rb;
        return b.valueUsd - a.valueUsd;
      });
    }

    let remainingUsd = deltaUsdAbs;
    let primaryTarget: AppliedAssetTarget | null = null;

    for (const asset of candidates) {
      if (remainingUsd <= 1e-8) break;
      if (asset.priceUsd <= 0 || asset.amount <= 0) continue;

      let deductTokens = 0;
      if (asset.symbol === betCurrency && remainingUsd === deltaUsdAbs) {
        const directAmount = Math.abs(deltaCurrencyAmount);
        deductTokens = Math.min(asset.amount, directAmount);
        remainingUsd = Math.max(0, remainingUsd - deductTokens * asset.priceUsd);
      } else {
        const takeUsd = Math.min(asset.valueUsd, remainingUsd);
        deductTokens = Math.min(asset.amount, takeUsd / asset.priceUsd);
        remainingUsd = Math.max(0, remainingUsd - takeUsd);
      }

      if (deductTokens > 0) {
        if (!primaryTarget) {
          primaryTarget = { networkId: asset.networkId, symbol: asset.symbol };
        }
        await manualAdjustUserBalance(
          address,
          asset.networkId,
          asset.symbol,
          -deductTokens,
          `${note} [${asset.symbol}]`
        );
      }
    }

    if (typeof refreshBalances === 'function') {
      refreshBalances();
    }
    return { ok: remainingUsd <= 1e-4, primaryTarget };
  }

  // CREDIT (Winnings / Payout)
  let targetAsset: WalletGameAsset | undefined;

  if (preferredCreditTarget) {
    targetAsset = portfolio.assets.find(
      a => a.networkId === preferredCreditTarget.networkId && a.symbol === preferredCreditTarget.symbol
    );
  }
  if (!targetAsset && fundingSource && fundingSource !== 'ALL_NETWORKS') {
    targetAsset = portfolio.assets.find(a => a.key === fundingSource);
  }
  if (!targetAsset && !isFiatGameCurrency(betCurrency)) {
    targetAsset = portfolio.assets.find(a => a.symbol === betCurrency);
  }
  if (!targetAsset && (betCurrency === 'IDR' || betCurrency === 'USDT')) {
    targetAsset = portfolio.assets.find(a => a.symbol === betCurrency);
  }

  const targetNetworkId: NetworkId =
    targetAsset?.networkId || preferredCreditTarget?.networkId || 'base-mainnet';
  const targetSymbol: string =
    targetAsset?.symbol ||
    preferredCreditTarget?.symbol ||
    (betCurrency === 'IDR' ? 'IDR' : isFiatGameCurrency(betCurrency) ? 'USDT' : betCurrency);

  const targetPriceUsd =
    targetAsset?.priceUsd && targetAsset.priceUsd > 0
      ? targetAsset.priceUsd
      : resolveAssetUsdPrice(targetSymbol, undefined, undefined, safeIdr) || 1;

  const creditTokens =
    targetSymbol === betCurrency
      ? deltaCurrencyAmount
      : deltaUsdAbs / Math.max(1e-9, targetPriceUsd);

  await manualAdjustUserBalance(
    address,
    targetNetworkId,
    targetSymbol,
    creditTokens,
    `${note} [${targetSymbol}]`
  );

  if (typeof refreshBalances === 'function') {
    refreshBalances();
  }

  return {
    ok: true,
    primaryTarget: { networkId: targetNetworkId, symbol: targetSymbol }
  };
}
