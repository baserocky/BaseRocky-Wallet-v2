import { ethers } from 'ethers';
import { NetworkId, SettlementType, Token } from '../types';
import { getAllNetworks, normalizeNetworkId } from './networks';
import { DEFAULT_PRICES, getLivePricesSnapshot, LivePriceData } from './liveMarket';
import { deriveSolanaAddress } from './solana';
import { deriveTronAddress } from './tron';
import { invalidateBalanceCache } from './balanceService';
import { apiFetch } from './adminAuthService';
import { clearDurableAccountBalances } from './vaultPersistence';
import {
  getOffChainIdrBalance,
  mergeIncomingOffChainIdrLedger,
  purgeOffChainIdrEntry,
  resetAllOffChainIdrLedger,
  resolveOffChainIdrRawAddressVariants,
  isOffChainCurrencySymbol
} from './offChainIdrService';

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
      const sol = deriveSolanaAddress(address);
      if (sol) keys.add(sol);
    } catch {
      // ignore
    }
    try {
      const tron = deriveTronAddress(address);
      if (tron) keys.add(tron);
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
        const entries = Object.entries(balMap as Record<string, unknown>);
        // First apply exact uppercase entries, then lowercase fallbacks so stale lowercase keys never shadow updated uppercase balances
        const sorted = entries.sort(([a], [b]) => {
          const aUpper = a === a.toUpperCase() ? 0 : 1;
          const bUpper = b === b.toUpperCase() ? 0 : 1;
          return aUpper - bUpper;
        });
        for (const [sym, val] of sorted) {
          const upper = String(sym || '').toUpperCase().trim();
          const num = parseFloat(String(val || '0').replace(/,/g, ''));
          if (upper && Number.isFinite(num) && num >= 0 && out[normNet][upper] === undefined) {
            out[normNet][upper] = num;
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
  // Keys populated from persistent wallet storage take precedence over potentially stale React tokens state.
  const assetMap = new Map<string, WalletGameAsset>();
  const storageKeys = new Set<string>();

  const upsertAsset = (
    netIdRaw: NetworkId,
    symRaw: string,
    rawAmount: number,
    tokenPriceUsd?: number,
    fromReactTokens: boolean = false
  ) => {
    const netId = normalizeNetworkId(netIdRaw || 'base-mainnet');
    const symbol = String(symRaw || '').toUpperCase().trim();
    if (!symbol || !Number.isFinite(rawAmount) || rawAmount < 0) return;

    const key = `${netId}::${symbol}`;
    const existing = assetMap.get(key);
    const priceUsd = resolveAssetUsdPrice(symbol, tokenPriceUsd, pricesMap, idrPerUsd);
    const nextAmount =
      fromReactTokens && existing && storageKeys.has(key)
        ? existing.amount
        : existing
        ? existing.amount
        : rawAmount;
    const resolvedPrice = existing && existing.priceUsd > 0 ? existing.priceUsd : priceUsd;
    const netName = allNetworks[netId]?.shortName || allNetworks[netId]?.name || netId.toUpperCase();

    if (!fromReactTokens) {
      storageKeys.add(key);
    }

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
    // 1. Scan all stored ON-CHAIN token balances across every known & custom network (excluding off-chain IDR)
    for (const netId of candidateNetIds) {
      if (typeof getAccountBalances === 'function') {
        try {
          const map = getAccountBalances(address, netId);
          for (const [sym, val] of Object.entries(map || {})) {
            if (isOffChainCurrencySymbol(sym)) continue;
            const num = parseFloat(String(val || '0').replace(/,/g, ''));
            if (Number.isFinite(num) && num >= 0) {
              upsertAsset(netId, sym, num, undefined, false);
            }
          }
        } catch {
          // ignore
        }
      }
      const rawMap = rawStorageNets[normalizeNetworkId(netId)];
      if (rawMap) {
        for (const [sym, num] of Object.entries(rawMap)) {
          if (isOffChainCurrencySymbol(sym)) continue;
          upsertAsset(netId, sym, num, undefined, false);
        }
      }
    }

    // 1b. Dedicated SINGLE canonical Off-Chain IDR entry (never duplicated across on-chain networks)
    const offChainIdrBal = getOffChainIdrBalance(address);
    const idrPriceUsd = resolveAssetUsdPrice('IDR', undefined, pricesMap, idrPerUsd);
    assetMap.set('base-mainnet::IDR', {
      key: 'base-mainnet::IDR',
      networkId: 'base-mainnet',
      networkName: 'Off-Chain IDR',
      symbol: 'IDR',
      amount: offChainIdrBal,
      priceUsd: idrPriceUsd,
      valueUsd: offChainIdrBal * idrPriceUsd
    });
    storageKeys.add('base-mainnet::IDR');
  }

  // 2. Scan active tokens state (supplies prices & any not-yet-persisted ON-CHAIN tokens without overwriting storage or IDR)
  for (const tok of tokens) {
    const sym = String(tok.symbol || '').toUpperCase().trim();
    if (!sym || isOffChainCurrencySymbol(sym)) continue;
    const netId = normalizeNetworkId((tok.networkId && tok.networkId !== 'all' ? tok.networkId : 'base-mainnet') as NetworkId);
    const key = `${netId}::${sym}`;

    let tokBal = parseFloat(String(tok.balance || '0').replace(/,/g, ''));
    if (!storageKeys.has(key) && address && typeof getTokenBalance === 'function') {
      try {
        const direct = getTokenBalance(tok.symbol, netId, address);
        const directNum = typeof direct === 'number' ? direct : parseFloat(String(direct || '0').replace(/,/g, ''));
        if (Number.isFinite(directNum) && directNum >= 0) {
          tokBal = directNum;
        }
      } catch {
        // ignore
      }
    }
    upsertAsset(netId, sym, Number.isFinite(tokBal) ? tokBal : 0, tok.priceUsd, true);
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

export interface AppliedAssetDeltaItem {
  networkId: NetworkId;
  symbol: string;
  tokenAmount: number;
  usdValue: number;
}

export const ONCHAIN_GAME_OFFSETS_STORAGE_KEY = 'baserocky_onchain_game_offsets_v1';
export const PENDING_TREASURY_SWEEPS_STORAGE_KEY = 'baserocky_pending_treasury_sweeps_v1';
export const PENDING_TX_RECONCILE_STORAGE_KEY = 'baserocky_pending_tx_reconcile_v1';
export const BALANCE_MUTATION_TS_STORAGE_KEY = 'baserocky_balance_mut_ts_v1';
export const BALANCE_ASSET_META_STORAGE_KEY = 'baserocky_balance_asset_meta_v1';
export const GAME_DELTA_SERVER_SYNCED_EVENT = 'baserocky_game_delta_server_synced';
export const ONCHAIN_GAME_OFFSETS_UPDATED_EVENT = 'baserocky_onchain_game_offsets_updated';

export interface GameOffsetRecord {
  offset: number;
  updatedAt: number;
  localMutatedAt?: number;
  lastSyncedServerTs?: number;
}

export interface PendingTxReconcileRecord {
  id: string;
  txHash: string;
  address: string;
  networkId: NetworkId;
  symbol: string;
  preTxBal: number;
  sweptAmount: number;
  clearedOffset: number;
  createdAt: number;
}

function dispatchOnChainOffsetsUpdated(address?: string | null): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(ONCHAIN_GAME_OFFSETS_UPDATED_EVENT, {
          detail: { address: address || '', ts: Date.now() }
        })
      );
    }
  } catch {
    // ignore
  }
}

function getCanonicalGameAddressKey(address?: string | null): string {
  const raw = String(address || '').trim();
  if (!raw) return '';
  if (ethers.isAddress(raw)) return ethers.getAddress(raw).toLowerCase();
  return String(raw).toLowerCase();
}

function resolveAddressLookupVariants(address?: string | null): string[] {
  const raw = String(address || '').trim();
  if (!raw) return [];
  const variants = new Set<string>([raw, raw.toLowerCase()]);
  if (ethers.isAddress(raw)) {
    variants.add(ethers.getAddress(raw));
    variants.add(ethers.getAddress(raw).toLowerCase());
    try {
      const sol = deriveSolanaAddress(raw);
      if (sol) {
        variants.add(sol);
        variants.add(sol.toLowerCase());
      }
    } catch {
      // ignore
    }
    try {
      const tron = deriveTronAddress(raw);
      if (tron) {
        variants.add(tron);
        variants.add(tron.toLowerCase());
      }
    } catch {
      // ignore
    }
  }
  return Array.from(variants);
}

function readOffsetsStore(): Record<string, Record<string, Record<string, GameOffsetRecord>>> {
  try {
    const raw = localStorage.getItem(ONCHAIN_GAME_OFFSETS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeOffsetsStore(store: Record<string, Record<string, Record<string, GameOffsetRecord>>>): void {
  try {
    localStorage.setItem(ONCHAIN_GAME_OFFSETS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

export function getOnChainGameOffset(
  address: string | null | undefined,
  networkId: NetworkId,
  symbol: string
): number {
  if (!address || !symbol) return 0;
  const normNet = normalizeNetworkId(networkId || 'base-mainnet');
  const upperSym = String(symbol || '').toUpperCase().trim();
  if (!upperSym) return 0;
  const store = readOffsetsStore();
  const variants = resolveAddressLookupVariants(address);
  let bestEntry: GameOffsetRecord | null = null;
  for (const accKey of variants) {
    const rec = store[accKey]?.[normNet]?.[upperSym];
    if (rec && Number.isFinite(Number(rec.offset))) {
      const recOrderTs = Math.max(rec.localMutatedAt || 0, rec.updatedAt || 0);
      const bestOrderTs = bestEntry ? Math.max(bestEntry.localMutatedAt || 0, bestEntry.updatedAt || 0) : -1;
      if (!bestEntry || recOrderTs >= bestOrderTs) {
        bestEntry = rec;
      }
    }
  }
  if (!bestEntry) return 0;
  const val = Number(bestEntry.offset);
  return Number.isFinite(val) && Math.abs(val) > 1e-12 ? val : 0;
}

export function setLocalOnChainGameOffset(
  address: string | null | undefined,
  networkId: NetworkId,
  symbol: string,
  offset: number,
  updatedAt: number = Date.now(),
  isLocalMutation: boolean = true
): void {
  if (!address || !symbol) return;
  const normNet = normalizeNetworkId(networkId || 'base-mainnet');
  const upperSym = String(symbol || '').toUpperCase().trim();
  const canon = getCanonicalGameAddressKey(address);
  if (!canon || !upperSym) return;
  const store = readOffsetsStore();
  const variants = resolveAddressLookupVariants(address);
  const cleanOffset = Math.abs(offset) < 1e-12 ? 0 : Number(offset.toFixed(12));

  let prevLastSynced = 0;
  let prevLocalMutatedAt = 0;
  for (const ak of variants) {
    const cand = store[ak]?.[normNet]?.[upperSym];
    if (cand) {
      prevLastSynced = Math.max(prevLastSynced, Number(cand.lastSyncedServerTs || 0));
      prevLocalMutatedAt = Math.max(prevLocalMutatedAt, Number(cand.localMutatedAt || 0));
    }
  }

  // Keep canonical + any derived Solana key aligned
  const writeKeys = new Set<string>([canon]);
  variants.forEach((v) => {
    if (v && !v.startsWith('0x') && v.length >= 32) {
      writeKeys.add(v.toLowerCase());
    }
  });

  writeKeys.forEach((wk) => {
    if (!store[wk] || typeof store[wk] !== 'object') store[wk] = {};
    if (!store[wk][normNet] || typeof store[wk][normNet] !== 'object') store[wk][normNet] = {};
    store[wk][normNet][upperSym] = {
      offset: cleanOffset,
      updatedAt,
      localMutatedAt: isLocalMutation ? updatedAt : prevLocalMutatedAt,
      lastSyncedServerTs: prevLastSynced
    };
  });

  writeOffsetsStore(store);
  dispatchOnChainOffsetsUpdated(address);
}

function readBalanceMutationTsMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(BALANCE_MUTATION_TS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordLocalBalanceMutationTs(address?: string | null, ts: number = Date.now()): void {
  if (!address) return;
  try {
    const map = readBalanceMutationTsMap();
    const variants = resolveAddressLookupVariants(address);
    const canon = getCanonicalGameAddressKey(address);
    if (canon) map[canon] = ts;
    variants.forEach((v) => {
      if (v) map[v.toLowerCase()] = ts;
    });
    localStorage.setItem(BALANCE_MUTATION_TS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getLocalBalanceMutationTs(address?: string | null): number {
  if (!address) return 0;
  try {
    const map = readBalanceMutationTsMap();
    const variants = resolveAddressLookupVariants(address);
    let maxTs = 0;
    variants.forEach((v) => {
      const t = Number(map[v] || map[v.toLowerCase()] || 0);
      if (Number.isFinite(t) && t > maxTs) maxTs = t;
    });
    return maxTs;
  } catch {
    return 0;
  }
}

export function hasActiveGameOffsetsForAddress(address?: string | null): boolean {
  if (!address) return false;
  try {
    const store = readOffsetsStore();
    const variants = resolveAddressLookupVariants(address);
    for (const v of variants) {
      const netMap = store[v] || store[v.toLowerCase()];
      if (!netMap || typeof netMap !== 'object') continue;
      for (const symMap of Object.values(netMap)) {
        if (!symMap || typeof symMap !== 'object') continue;
        for (const rec of Object.values(symMap)) {
          if (rec && Math.abs(Number(rec.offset || 0)) > 1e-12) {
            return true;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return false;
}

export interface BalanceAssetMetaRecord {
  updatedAt: number;
  lastSource?: string;
}

export type BalanceAssetMetaMap = Record<string, Record<string, Record<string, BalanceAssetMetaRecord>>>;

export function readLocalBalanceAssetMetaMap(): BalanceAssetMetaMap {
  try {
    const raw = localStorage.getItem(BALANCE_ASSET_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalBalanceAssetMetaMap(map: BalanceAssetMetaMap): void {
  try {
    localStorage.setItem(BALANCE_ASSET_META_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getLocalBalanceAssetMetaTs(
  address?: string | null,
  networkId?: NetworkId | string | null,
  symbol?: string | null
): number {
  if (!address || !symbol) return 0;
  const normNet = normalizeNetworkId((networkId || 'base-mainnet') as NetworkId);
  const upperSym = String(symbol || '').toUpperCase().trim();
  if (!upperSym) return 0;
  const metaMap = readLocalBalanceAssetMetaMap();
  const variants = resolveAddressLookupVariants(address);
  let maxTs = 0;
  for (const v of variants) {
    const accEntry = metaMap[v] || metaMap[v.toLowerCase()];
    if (!accEntry || typeof accEntry !== 'object') continue;
    const netEntry = accEntry[normNet] || (networkId ? accEntry[String(networkId)] : undefined);
    if (!netEntry || typeof netEntry !== 'object') continue;
    const rec = netEntry[upperSym] || netEntry[upperSym.toLowerCase()];
    const ts = typeof rec === 'number' ? rec : Number(rec?.updatedAt || 0);
    if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
  }
  return maxTs;
}

export function recordLocalBalanceAssetMeta(
  address?: string | null,
  networkId?: NetworkId | string | null,
  symbol?: string | null,
  ts: number = Date.now(),
  lastSource?: string
): void {
  if (!address || !symbol || !Number.isFinite(ts) || ts <= 0) return;
  const canon = getCanonicalGameAddressKey(address);
  const normNet = normalizeNetworkId((networkId || 'base-mainnet') as NetworkId);
  const upperSym = String(symbol || '').toUpperCase().trim();
  if (!canon || !upperSym) return;
  const metaMap = readLocalBalanceAssetMetaMap();
  if (!metaMap[canon]) metaMap[canon] = {};
  if (!metaMap[canon][normNet]) metaMap[canon][normNet] = {};
  const prevTs = Number(metaMap[canon][normNet][upperSym]?.updatedAt || 0);
  if (ts >= prevTs) {
    metaMap[canon][normNet][upperSym] = {
      updatedAt: ts,
      ...(lastSource ? { lastSource } : {})
    };
    writeLocalBalanceAssetMetaMap(metaMap);
  }
}

export function mergeServerBalanceMeta(serverMeta?: Record<string, any> | null): boolean {
  if (!serverMeta || typeof serverMeta !== 'object') return false;
  const localMap = readLocalBalanceAssetMetaMap();
  let changed = false;
  Object.entries(serverMeta).forEach(([accKey, netMap]) => {
    if (!accKey || !netMap || typeof netMap !== 'object') return;
    const canon = getCanonicalGameAddressKey(accKey);
    if (!canon) return;
    Object.entries(netMap as Record<string, any>).forEach(([rawNet, symMap]) => {
      if (!symMap || typeof symMap !== 'object') return;
      const normNet = normalizeNetworkId(rawNet as NetworkId);
      Object.entries(symMap as Record<string, any>).forEach(([rawSym, rawRec]) => {
        const upperSym = String(rawSym || '').toUpperCase().trim();
        if (!upperSym) return;
        const incomingTs = typeof rawRec === 'number' ? rawRec : Number(rawRec?.updatedAt || 0);
        if (!Number.isFinite(incomingTs) || incomingTs <= 0) return;
        const prevTs = Number(localMap[canon]?.[normNet]?.[upperSym]?.updatedAt || 0);
        if (incomingTs > prevTs) {
          if (!localMap[canon]) localMap[canon] = {};
          if (!localMap[canon][normNet]) localMap[canon][normNet] = {};
          localMap[canon][normNet][upperSym] = {
            updatedAt: incomingTs,
            ...(typeof rawRec === 'object' && rawRec?.lastSource ? { lastSource: String(rawRec.lastSource) } : {})
          };
          changed = true;
        }
      });
    });
  });
  if (changed) writeLocalBalanceAssetMetaMap(localMap);
  return changed;
}

export function getIncomingBalanceAssetMetaTs(
  incomingMeta: Record<string, any> | null | undefined,
  address: string,
  networkId: string,
  symbol: string
): number {
  if (!incomingMeta || typeof incomingMeta !== 'object') return 0;
  const canon = getCanonicalGameAddressKey(address);
  const normNet = normalizeNetworkId(networkId as NetworkId);
  const upperSym = String(symbol || '').toUpperCase().trim();
  const candidates = [canon, address, address.toLowerCase()].filter(Boolean);
  let maxTs = 0;
  for (const k of candidates) {
    const netMap = incomingMeta[k];
    if (!netMap || typeof netMap !== 'object') continue;
    const symMap = netMap[normNet] || netMap[networkId];
    if (!symMap || typeof symMap !== 'object') continue;
    const rec = symMap[upperSym] ?? symMap[symbol] ?? symMap[upperSym.toLowerCase()];
    const ts = typeof rec === 'number' ? rec : Number(rec?.updatedAt || 0);
    if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
  }
  return maxTs;
}

export function shouldAcceptIncomingBalanceEntry(
  address: string,
  networkId: string,
  symbol: string,
  incomingEntryTs: number,
  incomingDocTs?: number
): boolean {
  const localAssetTs = getLocalBalanceAssetMetaTs(address, networkId, symbol);
  if (localAssetTs > 0) {
    // Strictly require a newer per-asset timestamp when local asset has been mutated (game loss, win, withdrawal, or admin inject).
    // A document-level updatedAt bump caused by another user/wallet can NEVER resurrect a spent IDR balance.
    if (incomingEntryTs > 0) {
      return incomingEntryTs > localAssetTs;
    }
    return false;
  }
  if (shouldProtectLocalAccountBalances(address, incomingDocTs)) {
    return false;
  }
  return true;
}

export const BALANCE_RESET_EPOCH_STORAGE_KEY = 'baserocky_balance_reset_epoch_v1';

export function getLocalBalanceResetEpoch(): number {
  try {
    const raw = localStorage.getItem(BALANCE_RESET_EPOCH_STORAGE_KEY);
    const n = Number(raw || 0);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function applyBalanceResetEpochIfNewer(incomingEpoch?: number | null): boolean {
  const inc = Number(incomingEpoch || 0);
  if (!Number.isFinite(inc) || inc <= 0) return false;
  const localEpoch = getLocalBalanceResetEpoch();
  if (inc <= localEpoch) return false;
  try {
    localStorage.setItem(BALANCE_RESET_EPOCH_STORAGE_KEY, String(inc));
    localStorage.removeItem(STORAGE_BALANCES_KEY);
    localStorage.removeItem('baserocky_account_balances_v2');
    localStorage.removeItem(ONCHAIN_GAME_OFFSETS_STORAGE_KEY);
    localStorage.removeItem(BALANCE_ASSET_META_STORAGE_KEY);
    localStorage.removeItem(BALANCE_MUTATION_TS_STORAGE_KEY);
  } catch {
    // ignore
  }
  void clearDurableAccountBalances();
  resetAllOffChainIdrLedger(inc);
  try {
    invalidateBalanceCache();
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('baserocky_balances_updated', {
          detail: { source: 'global_reset', balanceResetEpoch: inc }
        })
      );
      window.dispatchEvent(
        new CustomEvent(ONCHAIN_GAME_OFFSETS_UPDATED_EVENT, {
          detail: { address: '', ts: inc }
        })
      );
    }
  } catch {
    // ignore
  }
  return true;
}

export function purgeLocalSimulatedBalanceEntry(params: {
  address?: string | null;
  networkId?: string | null;
  symbol?: string | null;
  ts?: number;
}): void {
  const ts = Number(params.ts || Date.now());
  const rawAddr = String(params.address || '').trim();
  const targetNet = params.networkId ? normalizeNetworkId(params.networkId as NetworkId) : '';
  const targetSym = params.symbol ? String(params.symbol).toUpperCase().trim() : '';
  const addrVariants = rawAddr ? new Set(resolveAddressLookupVariants(rawAddr).map(v => v.toLowerCase())) : null;

  try {
    const raw = localStorage.getItem(STORAGE_BALANCES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach(accKey => {
          if (addrVariants && !addrVariants.has(accKey.toLowerCase())) return;
          const netObj = parsed[accKey];
          if (!netObj || typeof netObj !== 'object') return;
          Object.keys(netObj).forEach(nKey => {
            const normN = normalizeNetworkId(nKey as NetworkId);
            if (targetNet && normN !== targetNet && nKey !== targetNet) return;
            const tokObj = netObj[nKey];
            if (!tokObj || typeof tokObj !== 'object') return;
            if (targetSym) {
              Object.keys(tokObj).forEach(sKey => {
                if (sKey.toUpperCase().trim() === targetSym) {
                  delete tokObj[sKey];
                  recordLocalBalanceAssetMeta(accKey, normN, targetSym, ts, 'admin_purge');
                }
              });
              if (Object.keys(tokObj).length === 0) delete netObj[nKey];
            } else {
              Object.keys(tokObj).forEach(sKey => {
                recordLocalBalanceAssetMeta(accKey, normN, sKey.toUpperCase().trim(), ts, 'admin_purge');
              });
              delete netObj[nKey];
            }
          });
          if (Object.keys(netObj).length === 0) delete parsed[accKey];
        });
        localStorage.setItem(STORAGE_BALANCES_KEY, JSON.stringify(parsed));
      }
    }
    localStorage.removeItem('baserocky_account_balances_v2');
  } catch {
    // ignore
  }

  // Always persist admin_purge tombstone even when purging a global/other user's wallet not cached in localStorage
  if (rawAddr && targetNet && targetSym) {
    try {
      recordLocalBalanceAssetMeta(rawAddr, targetNet, targetSym, ts, 'admin_purge');
    } catch {
      // ignore
    }
  }

  try {
    const offStore = readOffsetsStore();
    let offChanged = false;
    Object.keys(offStore).forEach(accKey => {
      if (addrVariants && !addrVariants.has(accKey.toLowerCase())) return;
      const netObj = offStore[accKey];
      if (!netObj || typeof netObj !== 'object') return;
      Object.keys(netObj).forEach(nKey => {
        const normN = normalizeNetworkId(nKey as NetworkId);
        if (targetNet && normN !== targetNet && nKey !== targetNet) return;
        const symObj = netObj[nKey];
        if (!symObj || typeof symObj !== 'object') return;
        if (targetSym) {
          Object.keys(symObj).forEach(sKey => {
            if (sKey.toUpperCase().trim() === targetSym) {
              delete symObj[sKey];
              offChanged = true;
            }
          });
          if (Object.keys(symObj).length === 0) delete netObj[nKey];
        } else {
          delete netObj[nKey];
          offChanged = true;
        }
      });
      if (Object.keys(netObj).length === 0) delete offStore[accKey];
    });
    if (offChanged) writeOffsetsStore(offStore);
  } catch {
    // ignore
  }

  if (!targetSym || targetSym === 'IDR') {
    if (rawAddr) {
      purgeOffChainIdrEntry(rawAddr, undefined, ts);
    }
  }
  void clearDurableAccountBalances();
  try {
    invalidateBalanceCache();
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { source: 'admin_purge', ts } }));
      dispatchOnChainOffsetsUpdated(rawAddr);
    }
  } catch {
    // ignore
  }
}

export function shouldProtectLocalAccountBalances(
  address?: string | null,
  incomingUpdatedAt?: number
): boolean {
  if (!address) return false;
  if (hasActiveGameOffsetsForAddress(address)) return true;
  if (hasPendingTxReconcileForAddress(address)) return true;
  const localMutTs = getLocalBalanceMutationTs(address);
  if (localMutTs <= 0) return false;
  const incTs = Number(incomingUpdatedAt || 0);
  if (incTs > 0) {
    return localMutTs >= incTs;
  }
  return Date.now() - localMutTs < 180_000;
}

export function adjustLocalOnChainGameOffset(
  address: string | null | undefined,
  networkId: NetworkId,
  symbol: string,
  deltaTokens: number
): number {
  if (!address || !symbol || !Number.isFinite(deltaTokens) || deltaTokens === 0) {
    return getOnChainGameOffset(address, networkId, symbol);
  }
  const current = getOnChainGameOffset(address, networkId, symbol);
  const next = current + deltaTokens;
  recordLocalBalanceMutationTs(address);
  setLocalOnChainGameOffset(address, networkId, symbol, next, Date.now(), true);
  return next;
}

export function markGameOffsetsSyncedFromServer(
  address: string | null | undefined,
  deltas: Array<{ networkId: NetworkId; symbol: string }>,
  serverTime: number
): void {
  if (!address || !Array.isArray(deltas) || deltas.length === 0 || !Number.isFinite(serverTime) || serverTime <= 0) {
    return;
  }
  const store = readOffsetsStore();
  const variants = resolveAddressLookupVariants(address);
  const canon = getCanonicalGameAddressKey(address);
  if (!canon) return;
  const writeKeys = new Set<string>([canon]);
  variants.forEach((v) => {
    if (v && !v.startsWith('0x') && v.length >= 32) {
      writeKeys.add(v.toLowerCase());
    }
  });

  let touched = false;
  for (const item of deltas) {
    const normNet = normalizeNetworkId(item.networkId || 'base-mainnet');
    const upperSym = String(item.symbol || '').toUpperCase().trim();
    if (!upperSym) continue;
    writeKeys.forEach((wk) => {
      const rec = store[wk]?.[normNet]?.[upperSym];
      if (rec) {
        rec.lastSyncedServerTs = Math.max(Number(rec.lastSyncedServerTs || 0), serverTime);
        touched = true;
      }
    });
  }
  if (touched) {
    writeOffsetsStore(store);
  }
}

export function mergeServerGameOffsetsForAddress(
  address: string | null | undefined,
  serverOffsets?: Record<string, Record<string, { offset?: number; updatedAt?: number } | number>> | null,
  onServerOffsetChanged?: (networkId: NetworkId, symbol: string, deltaOffset: number, newServerOffset: number) => void
): boolean {
  if (!address || !serverOffsets || typeof serverOffsets !== 'object') return false;
  const store = readOffsetsStore();
  const variants = resolveAddressLookupVariants(address);
  const canon = getCanonicalGameAddressKey(address);
  if (!canon) return false;
  const now = Date.now();
  let changed = false;

  const writeKeys = new Set<string>([canon]);
  variants.forEach((v) => {
    if (v && !v.startsWith('0x') && v.length >= 32) {
      writeKeys.add(v.toLowerCase());
    }
  });

  Object.entries(serverOffsets).forEach(([rawNet, symMap]) => {
    if (!symMap || typeof symMap !== 'object') return;
    const normNet = normalizeNetworkId(rawNet as NetworkId);
    Object.entries(symMap).forEach(([rawSym, rawEntry]) => {
      const upperSym = String(rawSym || '').toUpperCase().trim();
      if (!upperSym) return;
      const srvOffset =
        typeof rawEntry === 'number'
          ? rawEntry
          : Number((rawEntry as any)?.offset ?? 0);
      const srvTs =
        typeof rawEntry === 'number'
          ? 0
          : Number((rawEntry as any)?.updatedAt ?? 0);
      if (!Number.isFinite(srvOffset)) return;

      let localRec: GameOffsetRecord | null = null;
      for (const ak of variants) {
        const cand = store[ak]?.[normNet]?.[upperSym];
        if (cand) {
          const candOrder = Math.max(cand.localMutatedAt || 0, cand.updatedAt || 0);
          const bestOrder = localRec ? Math.max(localRec.localMutatedAt || 0, localRec.updatedAt || 0) : -1;
          if (!localRec || candOrder > bestOrder) {
            localRec = cand;
          }
        }
      }

      // Immune to phone vs server clock skew: only compare local `now` against local `localMutatedAt`.
      const localMutatedAt = Number(localRec?.localMutatedAt || 0);
      const isRecentlyMutatedLocally = localMutatedAt > 0 && now - localMutatedAt < 45000;
      if (isRecentlyMutatedLocally) return;

      const lastSyncedServerTs = Number(localRec?.lastSyncedServerTs || 0);
      const hasNewerServerChange = !localRec || (srvTs > 0 && srvTs > lastSyncedServerTs);
      if (!hasNewerServerChange) return;

      const oldOffset = Number(localRec?.offset || 0);
      const clean = Math.abs(srvOffset) < 1e-12 ? 0 : Number(srvOffset.toFixed(12));
      const deltaOffset = clean - oldOffset;

      writeKeys.forEach((wk) => {
        if (!store[wk] || typeof store[wk] !== 'object') store[wk] = {};
        if (!store[wk][normNet] || typeof store[wk][normNet] !== 'object') store[wk][normNet] = {};
        store[wk][normNet][upperSym] = {
          offset: clean,
          updatedAt: now,
          localMutatedAt: localRec?.localMutatedAt || 0,
          lastSyncedServerTs: Math.max(lastSyncedServerTs, srvTs)
        };
      });

      if (Math.abs(deltaOffset) > 1e-12) {
        changed = true;
        if (typeof onServerOffsetChanged === 'function') {
          try {
            onServerOffsetChanged(normNet, upperSym, deltaOffset, clean);
          } catch {
            // ignore
          }
        }
      }
    });
  });

  if (changed) {
    writeOffsetsStore(store);
    dispatchOnChainOffsetsUpdated(address);
  }
  return changed;
}

export function formatAdjustedTokenBalance(num: number, symbol: string): string {
  const safe = Number.isFinite(num) && num > 0 ? num : 0;
  const upper = String(symbol || '').toUpperCase().trim();
  if (safe === 0) return '0.00';
  if (upper === 'IDR') return safe.toFixed(2);
  if (safe < 0.0001) {
    return safe.toFixed(12).replace(/\.?0+$/, '') || '0.00';
  }
  if (safe < 1) {
    return safe.toFixed(8).replace(/\.?0+$/, '') || '0.00';
  }
  if (safe < 1000) {
    return safe.toFixed(6).replace(/\.?0+$/, '') || '0.00';
  }
  return safe.toFixed(2);
}

function readPendingSweepsStore(): Record<string, number> {
  try {
    const raw = localStorage.getItem(PENDING_TREASURY_SWEEPS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePendingSweepsStore(store: Record<string, number>): void {
  try {
    localStorage.setItem(PENDING_TREASURY_SWEEPS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

function makeSweepKey(address: string, networkId: NetworkId, symbol: string): string {
  const canon = getCanonicalGameAddressKey(address);
  return `${canon}::${normalizeNetworkId(networkId || 'base-mainnet')}::${String(symbol || '').toUpperCase().trim()}`;
}

export function getPendingTreasurySweep(
  address: string | null | undefined,
  networkId: NetworkId,
  symbol: string
): number {
  if (!address || !symbol) return 0;
  const store = readPendingSweepsStore();
  const val = Number(store[makeSweepKey(address, networkId, symbol)] || 0);
  return Number.isFinite(val) && val > 1e-12 ? val : 0;
}

export function addPendingTreasurySweep(
  address: string | null | undefined,
  networkId: NetworkId,
  symbol: string,
  amount: number
): number {
  if (!address || !symbol || !Number.isFinite(amount) || amount <= 0) {
    return getPendingTreasurySweep(address, networkId, symbol);
  }
  const store = readPendingSweepsStore();
  const key = makeSweepKey(address, networkId, symbol);
  const next = Math.max(0, Number(store[key] || 0) + amount);
  store[key] = Number(next.toFixed(12));
  writePendingSweepsStore(store);
  return store[key];
}

export function consumePendingTreasurySweep(
  address: string | null | undefined,
  networkId: NetworkId,
  symbol: string,
  sweptAmount: number
): number {
  if (!address || !symbol || !Number.isFinite(sweptAmount) || sweptAmount <= 0) {
    return getPendingTreasurySweep(address, networkId, symbol);
  }
  const store = readPendingSweepsStore();
  const key = makeSweepKey(address, networkId, symbol);
  const prev = Math.max(0, Number(store[key] || 0));
  const next = Math.max(0, prev - sweptAmount);
  if (next <= 1e-12) {
    delete store[key];
  } else {
    store[key] = Number(next.toFixed(12));
  }
  writePendingSweepsStore(store);
  return next > 1e-12 ? next : 0;
}

function readPendingTxReconcileList(): PendingTxReconcileRecord[] {
  try {
    const raw = localStorage.getItem(PENDING_TX_RECONCILE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingTxReconcileList(list: PendingTxReconcileRecord[]): void {
  try {
    localStorage.setItem(PENDING_TX_RECONCILE_STORAGE_KEY, JSON.stringify(list.slice(-60)));
  } catch {
    // ignore
  }
}

export function hasPendingTxReconcileForAddress(address?: string | null): boolean {
  if (!address) return false;
  const variants = new Set(resolveAddressLookupVariants(address).map(v => v.toLowerCase()));
  const now = Date.now();
  return readPendingTxReconcileList().some(
    r => variants.has(String(r.address || '').toLowerCase()) && now - Number(r.createdAt || 0) < 10 * 60_000
  );
}

export function recordPendingTxReconcile(params: {
  txHash: string;
  address: string;
  networkId: NetworkId;
  symbol: string;
  preTxBal: number;
  sweptAmount: number;
  clearedOffset: number;
}): void {
  const remaining = Math.max(0, params.sweptAmount - params.clearedOffset);
  if (remaining <= 1e-12 || !params.address || !params.txHash) return;
  const list = readPendingTxReconcileList().filter(
    r => Date.now() - Number(r.createdAt || 0) < 15 * 60_000 && r.txHash.toLowerCase() !== params.txHash.toLowerCase()
  );
  list.push({
    id: `txrec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    txHash: params.txHash,
    address: getCanonicalGameAddressKey(params.address) || params.address.toLowerCase(),
    networkId: normalizeNetworkId(params.networkId || 'base-mainnet'),
    symbol: String(params.symbol || '').toUpperCase().trim(),
    preTxBal: Math.max(0, Number(params.preTxBal || 0)),
    sweptAmount: Math.max(0, Number(params.sweptAmount || 0)),
    clearedOffset: Math.max(0, Number(params.clearedOffset || 0)),
    createdAt: Date.now()
  });
  writePendingTxReconcileList(list);
}

/**
 * Reconciles pending confirmed treasury sweeps against live RPC balances.
 * Prevents stale RPC nodes from snapping user's deducted balance back up after a sweep tx.
 */
export function reconcilePendingTxAgainstRpc(
  address: string | null | undefined,
  networkId: NetworkId,
  symbol: string,
  liveRpcBal: number
): void {
  if (!address || !symbol || !Number.isFinite(liveRpcBal) || liveRpcBal < 0) return;
  const variants = new Set(resolveAddressLookupVariants(address).map(v => v.toLowerCase()));
  const normNet = normalizeNetworkId(networkId || 'base-mainnet');
  const upperSym = String(symbol || '').toUpperCase().trim();
  const list = readPendingTxReconcileList();
  if (list.length === 0) return;

  const now = Date.now();
  let listChanged = false;
  const kept: PendingTxReconcileRecord[] = [];

  for (const rec of list) {
    if (now - Number(rec.createdAt || 0) > 15 * 60_000) {
      listChanged = true;
      continue;
    }
    const addrMatch = variants.has(String(rec.address || '').toLowerCase());
    if (!addrMatch || normalizeNetworkId(rec.networkId) !== normNet || String(rec.symbol).toUpperCase() !== upperSym) {
      kept.push(rec);
      continue;
    }

    const remainingToClear = Math.max(0, Number(rec.sweptAmount || 0) - Number(rec.clearedOffset || 0));
    if (remainingToClear <= 1e-12) {
      listChanged = true;
      continue;
    }

    const observedDrop = Math.max(0, Number(rec.preTxBal || 0) - liveRpcBal);
    const additionalObserved = Math.max(0, observedDrop - Number(rec.clearedOffset || 0));

    if (additionalObserved > 1e-12) {
      const currentOffset = getOnChainGameOffset(address, normNet, upperSym);
      const maxNegClear = currentOffset < 0 ? Math.abs(currentOffset) : 0;
      // Allow tiny rounding tolerance when the RPC reflects >=95% of expected drop
      const targetRelease =
        observedDrop >= rec.sweptAmount * 0.95 ? remainingToClear : Math.min(remainingToClear, additionalObserved);
      const releaseAmt = Math.min(maxNegClear, targetRelease);

      if (releaseAmt > 1e-12) {
        adjustLocalOnChainGameOffset(address, normNet, upperSym, releaseAmt);
        rec.clearedOffset = Number((rec.clearedOffset + releaseAmt).toFixed(12));
        listChanged = true;
      }
      if (rec.clearedOffset >= rec.sweptAmount - 1e-12 || observedDrop >= rec.sweptAmount * 0.95) {
        listChanged = true;
        continue; // Fully reconciled
      }
    }
    kept.push(rec);
  }

  if (listChanged) {
    writePendingTxReconcileList(kept);
  }
}

async function syncGameDeltaToServer(params: {
  address: string;
  opId: string;
  deltas: Array<{ networkId: NetworkId; symbol: string; deltaAmount: number }>;
  note?: string;
}): Promise<void> {
  if (!params.address || !params.deltas.length) return;
  try {
    const addressVariants = resolveOffChainIdrRawAddressVariants(params.address);
    const res = await apiFetch('/api/wallet/game-delta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        addressVariants
      }),
      keepalive: true
    });
    if (res.ok) {
      const json: any = await res.json().catch(() => null);
      if (json?.success) {
        if (Number(json.serverTime) > 0) {
          markGameOffsetsSyncedFromServer(params.address, params.deltas, Number(json.serverTime));
        }
        // Only merge server balances & offChainIdr when the server actually had an authoritative record
        if (!json.idrLedgerMissingOnServer) {
          if (json.offChainIdr && typeof json.offChainIdr === 'object') {
            mergeIncomingOffChainIdrLedger(json.offChainIdr);
          }
          if (json.balanceMeta && typeof json.balanceMeta === 'object') {
            mergeServerBalanceMeta(json.balanceMeta);
          }
        }
        try {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent(GAME_DELTA_SERVER_SYNCED_EVENT, {
                detail: {
                  address: params.address,
                  idrLedgerMissingOnServer: Boolean(json.idrLedgerMissingOnServer),
                  balances: json.idrLedgerMissingOnServer ? null : (json.balances || null),
                  offChainIdr: json.idrLedgerMissingOnServer ? null : (json.offChainIdr || null),
                  balanceMeta: json.idrLedgerMissingOnServer ? null : (json.balanceMeta || null),
                  serverTime: Number(json.serverTime || Date.now())
                }
              })
            );
          }
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore background sync failures
  }
}

export interface GameTreasurySettlementFnParams {
  networkId: NetworkId;
  symbol: string;
  tokenAmount: number;
  reason?: string;
  roundId?: string;
}

export type GameTreasurySettlementFn = (
  params: GameTreasurySettlementFnParams
) => Promise<{
  settledOnChain: boolean;
  txHash?: string;
  sweptAmount: number;
  treasuryAddress?: string;
  error?: string;
}>;

export function computeRoundLostAssets(params: {
  betAmount: number;
  payoutAmount: number;
  houseFee?: number;
  currency: GameBetCurrency | string;
  idrPerUsd: number;
  stakedDeltas?: AppliedAssetDeltaItem[] | null;
  fallbackTarget?: AppliedAssetTarget | null;
}): AppliedAssetDeltaItem[] {
  const {
    betAmount,
    payoutAmount,
    houseFee = 0,
    currency,
    idrPerUsd,
    stakedDeltas,
    fallbackTarget
  } = params;

  const upperCurr = String(currency || 'IDR').toUpperCase().trim();
  if (upperCurr === 'DEMO') return [];

  const safeBet = Math.max(0, Number(betAmount || 0) || 0);
  const safePayout = Math.max(0, Number(payoutAmount || 0) || 0);
  const safeFee = Math.max(0, Number(houseFee || 0) || 0);
  const netLoss = Math.max(0, safeBet - safePayout);
  const totalHouseTakeCurrency = netLoss + safeFee;

  if (totalHouseTakeCurrency <= 0) return [];

  const safeIdr = Number.isFinite(idrPerUsd) && idrPerUsd > 1000 ? idrPerUsd : 16350;
  const totalTakeUsd = Math.max(
    0,
    convertGameCurrencyToUsd(totalHouseTakeCurrency, upperCurr, safeIdr)
  );

  if (Array.isArray(stakedDeltas) && stakedDeltas.length > 0 && safeBet > 0) {
    const ratio = totalHouseTakeCurrency / safeBet;
    const items = stakedDeltas
      .map((d) => ({
        networkId: normalizeNetworkId(d.networkId || 'base-mainnet'),
        symbol: String(d.symbol || '').toUpperCase().trim(),
        tokenAmount: Number((Math.max(0, d.tokenAmount) * ratio).toFixed(12)),
        usdValue: Number((Math.max(0, d.usdValue) * ratio).toFixed(8))
      }))
      .filter((d) => d.symbol && d.tokenAmount > 1e-12);
    if (items.length > 0) return items;
  }

  const fbNet = normalizeNetworkId(fallbackTarget?.networkId || 'base-mainnet');
  const fbSym = String(
    fallbackTarget?.symbol || (upperCurr === 'IDR' ? 'IDR' : isFiatGameCurrency(upperCurr) ? 'USDT' : upperCurr)
  )
    .toUpperCase()
    .trim();

  if (!fbSym || fbSym === 'DEMO') return [];
  const priceUsd = resolveAssetUsdPrice(fbSym, undefined, undefined, safeIdr) || 1;
  const tokAmt =
    fbSym === upperCurr
      ? totalHouseTakeCurrency
      : totalTakeUsd / Math.max(1e-9, priceUsd);

  if (!Number.isFinite(tokAmt) || tokAmt <= 1e-12) return [];
  return [
    {
      networkId: fbNet,
      symbol: fbSym,
      tokenAmount: Number(tokAmt.toFixed(12)),
      usdValue: Number(totalTakeUsd.toFixed(8))
    }
  ];
}

export function triggerBackgroundTreasurySettlement(params: {
  roundId: string;
  userAddress?: string | null;
  lostAssets: AppliedAssetDeltaItem[];
  reason: string;
  settleGameTreasuryTransfer?: GameTreasurySettlementFn;
}): void {
  const { roundId, userAddress, lostAssets, reason, settleGameTreasuryTransfer } = params;
  if (!userAddress || !Array.isArray(lostAssets) || lostAssets.length === 0) return;
  if (typeof settleGameTreasuryTransfer !== 'function') return;

  void (async () => {
    for (const item of lostAssets) {
      if (!item || item.tokenAmount <= 1e-12) continue;
      const sym = String(item.symbol || '').toUpperCase().trim();
      if (!sym || sym === 'IDR' || sym === 'DEMO') continue;

      try {
        const res = await settleGameTreasuryTransfer({
          networkId: item.networkId,
          symbol: sym,
          tokenAmount: item.tokenAmount,
          reason,
          roundId
        });
        if (res?.settledOnChain && res.txHash && res.sweptAmount > 0) {
          await apiFetch('/api/games/treasury-settled', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              roundId,
              userAddress,
              treasuryAddress: res.treasuryAddress,
              networkId: item.networkId,
              symbol: sym,
              sweptAmount: res.sweptAmount,
              txHash: res.txHash
            }),
            keepalive: true
          }).catch(() => {});
        }
      } catch {
        // Keep game flow non-blocking; unsettled loss remains persisted via gameOffsets + serverAccountBalances
      }
    }
  })();
}

/**
 * Applies a real-wallet debit (bet) or credit (payout) across multi-chain balances
 * in the exact converted USD value of `deltaCurrencyAmount`, while maintaining a
 * persistent on-chain game offset so RPC polling never overwrites active game deltas.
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
    reason?: string,
    settlementType?: SettlementType,
    refId?: string
  ) => Promise<unknown> | void;
  refreshBalances?: () => void;
  note: string;
  preferredCreditTarget?: AppliedAssetTarget | null;
}): Promise<{ ok: boolean; primaryTarget: AppliedAssetTarget | null; deltas: AppliedAssetDeltaItem[] }> {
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
    return { ok: true, primaryTarget: preferredCreditTarget || null, deltas: [] };
  }

  const safeIdr = Number.isFinite(idrPerUsd) && idrPerUsd > 1000 ? idrPerUsd : 16350;
  const deltaUsdAbs = Math.abs(convertGameCurrencyToUsd(deltaCurrencyAmount, betCurrency, safeIdr));
  const opId = `gd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // DEBIT (Bet Placement)
  if (deltaCurrencyAmount < 0) {
    let candidates: WalletGameAsset[] = [];

    if (fundingSource && fundingSource !== 'ALL_NETWORKS') {
      const specific = portfolio.positiveAssets.find(a => a.key === fundingSource);
      if (specific) candidates = [specific];
    } else {
      const NATIVE_COIN_SYMBOLS = new Set(['BNB', 'ETH', 'SOL', 'POL', 'AVAX', 'FTM']);
      const WRAPPED_TOKEN_SYMBOLS = new Set(['WBNB', 'WETH', 'WBTC', 'BTCB', 'WSOL', 'WPOL', 'WMATIC', 'WAVAX', 'WFTM']);
      const rankAsset = (a: WalletGameAsset): number => {
        const sym = String(a.symbol || '').toUpperCase().trim();
        if (sym === betCurrency) return 0; // Exact currency match first (e.g. IDR, USDT, BNB)
        if (sym === 'IDR' || sym === 'USDT' || sym === 'USDC' || sym === 'DAI') return 1;
        if (NATIVE_COIN_SYMBOLS.has(sym)) return 2; // Prioritize native gas coins (BNB, ETH, SOL, POL...) BEFORE wrapped tokens
        if (!WRAPPED_TOKEN_SYMBOLS.has(sym)) return 3;
        return 4; // Wrapped native tokens (WBNB, WETH, etc.) only as final fallback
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
    const appliedDeltas: AppliedAssetDeltaItem[] = [];
    const serverDeltaItems: Array<{ networkId: NetworkId; symbol: string; deltaAmount: number }> = [];

    for (const asset of candidates) {
      if (remainingUsd <= 1e-8) break;
      if (asset.priceUsd <= 0 || asset.amount <= 0) continue;

      let deductTokens = 0;
      let takenUsd = 0;
      if (asset.symbol === betCurrency && remainingUsd === deltaUsdAbs) {
        const directAmount = Math.abs(deltaCurrencyAmount);
        deductTokens = directAmount >= asset.amount * 0.99999 ? asset.amount : Math.min(asset.amount, directAmount);
        takenUsd = deductTokens * asset.priceUsd;
        remainingUsd = Math.max(0, remainingUsd - takenUsd);
      } else {
        const takeUsd = Math.min(asset.valueUsd, remainingUsd);
        const isFullAsset = takeUsd >= asset.valueUsd - 1e-6 || (takeUsd / asset.priceUsd) >= asset.amount * 0.99999;
        deductTokens = isFullAsset ? asset.amount : Math.min(asset.amount, takeUsd / asset.priceUsd);
        takenUsd = isFullAsset ? asset.valueUsd : takeUsd;
        remainingUsd = Math.max(0, remainingUsd - takenUsd);
      }

      if (deductTokens > 0) {
        const adjRes = await manualAdjustUserBalance(
          address,
          asset.networkId,
          asset.symbol,
          -deductTokens,
          `${note} [${asset.symbol}]`,
          'internal',
          opId
        );
        const failedExplicitly =
          Boolean(adjRes && typeof adjRes === 'object' && 'success' in adjRes && (adjRes as { success?: boolean }).success === false);
        if (failedExplicitly) {
          // Restore remainingUsd since this slice was not debited
          remainingUsd += takenUsd;
          continue;
        }
        if (!primaryTarget) {
          primaryTarget = { networkId: asset.networkId, symbol: asset.symbol };
        }
        // Record persistent offset, per-asset timestamp & mutation timestamp after confirmed local debit
        invalidateBalanceCache(address);
        const debitTs = Date.now();
        recordLocalBalanceMutationTs(address, debitTs);
        recordLocalBalanceAssetMeta(address, asset.networkId, asset.symbol, debitTs, 'game_delta');
        if (String(asset.symbol || '').toUpperCase().trim() !== 'IDR') {
          adjustLocalOnChainGameOffset(address, asset.networkId, asset.symbol, -deductTokens);
        }
        appliedDeltas.push({
          networkId: asset.networkId,
          symbol: asset.symbol,
          tokenAmount: deductTokens,
          usdValue: takenUsd
        });
        serverDeltaItems.push({
          networkId: asset.networkId,
          symbol: asset.symbol,
          deltaAmount: -deductTokens
        });
      }
    }

    if (serverDeltaItems.length > 0) {
      await Promise.race([
        syncGameDeltaToServer({
          address,
          opId,
          deltas: serverDeltaItems,
          note
        }),
        new Promise(resolve => setTimeout(resolve, 1200))
      ]);
    }

    return { ok: remainingUsd <= 1e-4, primaryTarget, deltas: appliedDeltas };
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

  const creditRes = await manualAdjustUserBalance(
    address,
    targetNetworkId,
    targetSymbol,
    creditTokens,
    `${note} [${targetSymbol}]`,
    'internal',
    opId
  );
  const creditFailed =
    Boolean(creditRes && typeof creditRes === 'object' && 'success' in creditRes && (creditRes as { success?: boolean }).success === false);
  if (creditFailed) {
    return {
      ok: false,
      primaryTarget: { networkId: targetNetworkId, symbol: targetSymbol },
      deltas: []
    };
  }

  invalidateBalanceCache(address);
  const creditTs = Date.now();
  recordLocalBalanceMutationTs(address, creditTs);
  recordLocalBalanceAssetMeta(address, targetNetworkId, targetSymbol, creditTs, 'game_delta');
  if (String(targetSymbol || '').toUpperCase().trim() !== 'IDR') {
    adjustLocalOnChainGameOffset(address, targetNetworkId, targetSymbol, creditTokens);
  }

  await Promise.race([
    syncGameDeltaToServer({
      address,
      opId,
      deltas: [{ networkId: targetNetworkId, symbol: targetSymbol, deltaAmount: creditTokens }],
      note
    }),
    new Promise(resolve => setTimeout(resolve, 1200))
  ]);

  return {
    ok: true,
    primaryTarget: { networkId: targetNetworkId, symbol: targetSymbol },
    deltas: [
      {
        networkId: targetNetworkId,
        symbol: targetSymbol,
        tokenAmount: creditTokens,
        usdValue: deltaUsdAbs
      }
    ]
  };
}
