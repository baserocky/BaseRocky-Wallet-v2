import { StockAsset, StockMarketAdminConfig, StockOverrideControl } from '../types';
import {
  getCustomPriceOverrides,
  isTokenPriceLocked,
  removeCustomTokenPrice,
  setCustomTokenPrice,
  syncExternalStockPricesToLiveMarket
} from './liveMarket';
import { isServerRpcProxyAvailable } from './networks';
import { getConfiguredBackendUrl } from './adminAuthService';

const STORAGE_FAVORITES_KEY = 'baserocky_stock_favorites_v1';
const STORAGE_CUSTOM_PRICES_KEY = 'baserocky_stock_prices_v1';
const STORAGE_STOCK_ADMIN_CONFIG_KEY = 'baserocky_stock_market_admin_config_v1';
const STORAGE_STOCK_LIVE_QUOTES_KEY = 'baserocky_stock_live_quotes_cache_v1';
const STORAGE_STOCK_LOGO_CACHE_KEY = 'baserocky_stock_logo_cache_v1';

const sanitizeClientTimestamp = (ts: unknown): number => {
  const num = Number(ts || 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  const maxAllowed = Date.now() + 3600_000;
  return num > maxAllowed ? Date.now() : num;
};

export const STOCK_LOGO_UPDATED_EVENT = 'stock-logo-updated';

export const STOCK_TV_SLUG_MAP: Record<string, string> = {
  QQQ: 'invesco',
  SPY: 'spdr-sandp500-etf-tr',
  NVDA: 'nvidia',
  MU: 'micron-technology',
  AMD: 'advanced-micro-devices',
  SPCX: 'spacex',
  AAPL: 'apple',
  SNDK: 'sandisk',
  TSLA: 'tesla',
  MSFT: 'microsoft',
  GOOGL: 'alphabet',
  AMZN: 'amazon',
  META: 'meta-platforms',
  COIN: 'coinbase',
  GLD: 'spdr-gold-trust',
  SLV: 'ishares',
  USO: 'uscf-fund',
  TLT: 'ishares',
  BBCA: 'bank-central-asia',
  BBRI: 'bank-rakyat-indonesia',
  BMRI: 'bank-mandiri',
  BBNI: 'bank-negara-indonesia-persero-tbk',
  AMMN: 'amman-min-inter-rp-1285',
  BREN: 'barito-pacific',
  TLKM: 'telekom-indonesia',
  ASII: 'astra-international',
  GOTO: 'goto-gojek-tokopedia-rp-1',
  BRIS: 'bank-syariah-indonesia',
  ADRO: 'adaro-energy-tbk',
  ANTM: 'antam',
  ICBP: 'indofood-cbp',
  INDF: 'indofood',
  UNVR: 'unilever',
  KLBF: 'kalbe-farma'
};

export const STOCK_TV_TICKER_MAP: Record<string, string> = {
  QQQ: 'NASDAQ:QQQ',
  SPY: 'AMEX:SPY',
  NVDA: 'NASDAQ:NVDA',
  MU: 'NASDAQ:MU',
  AMD: 'NASDAQ:AMD',
  SPCX: 'NASDAQ:SPCX',
  AAPL: 'NASDAQ:AAPL',
  SNDK: 'NASDAQ:SNDK',
  TSLA: 'NASDAQ:TSLA',
  MSFT: 'NASDAQ:MSFT',
  GOOGL: 'NASDAQ:GOOGL',
  AMZN: 'NASDAQ:AMZN',
  META: 'NASDAQ:META',
  COIN: 'NASDAQ:COIN',
  GLD: 'AMEX:GLD',
  SLV: 'AMEX:SLV',
  USO: 'AMEX:USO',
  TLT: 'NASDAQ:TLT',
  BBCA: 'IDX:BBCA',
  BBRI: 'IDX:BBRI',
  BMRI: 'IDX:BMRI',
  BBNI: 'IDX:BBNI',
  AMMN: 'IDX:AMMN',
  BREN: 'IDX:BREN',
  TLKM: 'IDX:TLKM',
  ASII: 'IDX:ASII',
  GOTO: 'IDX:GOTO',
  BRIS: 'IDX:BRIS',
  ADRO: 'IDX:ADRO',
  ANTM: 'IDX:ANTM',
  ICBP: 'IDX:ICBP',
  INDF: 'IDX:INDF',
  UNVR: 'IDX:UNVR',
  KLBF: 'IDX:KLBF'
};

export const DEFAULT_STOCK_MARKET_ADMIN_CONFIG: StockMarketAdminConfig = {
  enabled: true,
  globalAutoSyncEnabled: true,
  tradingFeePercent: 0.08,
  maxLeverage: 50,
  usdIdrOverride: 0,
  overrides: {},
  customStocks: [],
  updatedAt: 0
};

export const INITIAL_STOCKS: StockAsset[] = [
  {
    symbol: 'QQQ',
    name: 'QQQ - Invesco',
    fullName: 'Invesco QQQ Trust Series 1',
    category: 'etf',
    priceUsd: 679.89,
    change24h: 0.63,
    changeUsd: 4.26,
    volume24h: '$46.38B',
    volumeRawUsd: 46380000000,
    high24h: 682.10,
    low24h: 674.50,
    week52High: 762.86,
    week52Low: 555.60,
    marketCap: '$445.78B',
    sharesOutstanding: '712.53M',
    peRatio: 31.63,
    eps: 20.88,
    dividendYield: '0.58%',
    beta: 1.15,
    is24x7: true,
    logoBgColor: '#0a3880',
    turnoverRank: 1,
    isPopular: true
  },
  {
    symbol: 'SPY',
    name: 'S&P 500 - SPDR',
    fullName: 'SPDR S&P 500 ETF Trust',
    category: 'etf',
    priceUsd: 754.37,
    change24h: 0.55,
    changeUsd: 4.13,
    volume24h: '$42.79B',
    volumeRawUsd: 42790000000,
    high24h: 756.80,
    low24h: 749.90,
    week52High: 772.40,
    week52Low: 510.20,
    marketCap: '$582.10B',
    sharesOutstanding: '980.20M',
    peRatio: 28.40,
    eps: 26.05,
    dividendYield: '1.24%',
    beta: 1.00,
    is24x7: true,
    logoBgColor: '#005f54',
    turnoverRank: 2,
    isPopular: true
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA',
    fullName: 'NVIDIA Corporation',
    category: 'stock',
    priceUsd: 162.85,
    change24h: 1.42,
    changeUsd: 2.28,
    volume24h: '$33.63B',
    volumeRawUsd: 33630000000,
    high24h: 165.10,
    low24h: 160.20,
    week52High: 210.40,
    week52Low: 98.50,
    marketCap: '$3.99T',
    sharesOutstanding: '24.50B',
    peRatio: 54.20,
    eps: 3.33,
    dividendYield: '0.03%',
    beta: 1.68,
    is24x7: true,
    logoBgColor: '#123807',
    turnoverRank: 3,
    isPopular: true
  },
  {
    symbol: 'MU',
    name: 'Micron',
    fullName: 'Micron Technology, Inc.',
    category: 'stock',
    priceUsd: 778.31,
    change24h: 0.94,
    changeUsd: 7.25,
    volume24h: '$30.97B',
    volumeRawUsd: 30970000000,
    high24h: 782.40,
    low24h: 768.20,
    week52High: 810.00,
    week52Low: 410.50,
    marketCap: '$77.80B',
    sharesOutstanding: '1.11B',
    peRatio: 24.10,
    eps: 28.86,
    dividendYield: '0.45%',
    beta: 1.25,
    is24x7: false,
    logoBgColor: '#004780',
    turnoverRank: 4,
    isPopular: true
  },
  {
    symbol: 'AMD',
    name: 'AMD',
    fullName: 'Advanced Micro Devices, Inc.',
    category: 'stock',
    priceUsd: 534.06,
    change24h: 2.31,
    changeUsd: 12.06,
    volume24h: '$20.54B',
    volumeRawUsd: 20540000000,
    high24h: 539.50,
    low24h: 525.10,
    week52High: 560.00,
    week52Low: 280.00,
    marketCap: '$740.50B',
    sharesOutstanding: '1.62B',
    peRatio: 42.80,
    eps: 10.67,
    dividendYield: '0.00%',
    beta: 1.72,
    is24x7: false,
    logoBgColor: '#191919',
    turnoverRank: 5,
    isPopular: true
  },
  {
    symbol: 'SPCX',
    name: 'SpaceX',
    fullName: 'SpaceX Exploration Index ETF',
    category: 'etf',
    priceUsd: 139.11,
    change24h: 2.37,
    changeUsd: 3.22,
    volume24h: '$15.5B',
    volumeRawUsd: 15500000000,
    high24h: 141.20,
    low24h: 135.60,
    week52High: 165.00,
    week52Low: 85.00,
    marketCap: '$210.00B',
    sharesOutstanding: '1.52B',
    peRatio: 68.40,
    eps: 2.01,
    dividendYield: '0.00%',
    beta: 1.85,
    is24x7: true,
    logoBgColor: '#0b111e',
    turnoverRank: 6,
    isPopular: true
  },
  {
    symbol: 'AAPL',
    name: 'Apple',
    fullName: 'Apple Inc.',
    category: 'stock',
    priceUsd: 356.27,
    change24h: 0.40,
    changeUsd: 1.42,
    volume24h: '$15.2B',
    volumeRawUsd: 15200000000,
    high24h: 358.50,
    low24h: 353.10,
    week52High: 372.00,
    week52Low: 220.00,
    marketCap: '$5.38T',
    sharesOutstanding: '15.10B',
    peRatio: 34.80,
    eps: 9.91,
    dividendYield: '0.52%',
    beta: 1.05,
    is24x7: true,
    logoBgColor: '#1c1c1e',
    turnoverRank: 7,
    isPopular: true
  },
  {
    symbol: 'SNDK',
    name: 'SanDisk',
    fullName: 'SanDisk / Western Digital Corporation',
    category: 'stock',
    priceUsd: 885.01,
    change24h: 1.85,
    changeUsd: 16.07,
    volume24h: '$12.8B',
    volumeRawUsd: 12800000000,
    high24h: 891.00,
    low24h: 868.00,
    week52High: 920.00,
    week52Low: 510.00,
    marketCap: '$135.30B',
    sharesOutstanding: '152.90M',
    peRatio: 29.50,
    eps: 28.46,
    dividendYield: '0.90%',
    beta: 1.40,
    is24x7: false,
    logoBgColor: '#8a0000',
    turnoverRank: 8,
    isPopular: false
  },
  {
    symbol: 'TSLA',
    name: 'Tesla',
    fullName: 'Tesla, Inc.',
    category: 'stock',
    priceUsd: 390.22,
    change24h: 3.85,
    changeUsd: 14.47,
    volume24h: '$28.4B',
    volumeRawUsd: 28400000000,
    high24h: 394.80,
    low24h: 382.10,
    week52High: 425.00,
    week52Low: 138.00,
    marketCap: '$1.25T',
    sharesOutstanding: '3.20B',
    peRatio: 82.50,
    eps: 3.62,
    dividendYield: '0.00%',
    beta: 2.10,
    is24x7: true,
    logoBgColor: '#6b0000',
    turnoverRank: 9,
    isPopular: true
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft',
    fullName: 'Microsoft Corporation',
    category: 'stock',
    priceUsd: 523.88,
    change24h: 1.15,
    changeUsd: 5.95,
    volume24h: '$19.2B',
    volumeRawUsd: 19200000000,
    high24h: 527.00,
    low24h: 518.50,
    week52High: 545.00,
    week52Low: 385.00,
    marketCap: '$3.89T',
    sharesOutstanding: '7.43B',
    peRatio: 35.10,
    eps: 12.77,
    dividendYield: '0.72%',
    beta: 0.95,
    is24x7: true,
    logoBgColor: '#005885',
    turnoverRank: 10,
    isPopular: true
  },
  {
    symbol: 'GOOGL',
    name: 'Google',
    fullName: 'Alphabet Inc. (Class A)',
    category: 'stock',
    priceUsd: 295.77,
    change24h: 0.82,
    changeUsd: 2.41,
    volume24h: '$16.8B',
    volumeRawUsd: 16800000000,
    high24h: 298.50,
    low24h: 292.20,
    week52High: 315.00,
    week52Low: 130.00,
    marketCap: '$3.67T',
    sharesOutstanding: '12.40B',
    peRatio: 24.60,
    eps: 7.58,
    dividendYield: '0.44%',
    beta: 1.08,
    is24x7: true,
    logoBgColor: '#1d428a',
    turnoverRank: 11,
    isPopular: true
  },
  {
    symbol: 'AMZN',
    name: 'Amazon',
    fullName: 'Amazon.com, Inc.',
    category: 'stock',
    priceUsd: 266.66,
    change24h: 1.44,
    changeUsd: 3.79,
    volume24h: '$21.5B',
    volumeRawUsd: 21500000000,
    high24h: 269.00,
    low24h: 262.50,
    week52High: 280.00,
    week52Low: 155.00,
    marketCap: '$2.80T',
    sharesOutstanding: '10.50B',
    peRatio: 41.20,
    eps: 5.15,
    dividendYield: '0.00%',
    beta: 1.18,
    is24x7: true,
    logoBgColor: '#7a4200',
    turnoverRank: 12,
    isPopular: true
  },
  {
    symbol: 'META',
    name: 'Meta',
    fullName: 'Meta Platforms, Inc.',
    category: 'stock',
    priceUsd: 641.69,
    change24h: 2.18,
    changeUsd: 13.69,
    volume24h: '$18.9B',
    volumeRawUsd: 18900000000,
    high24h: 648.00,
    low24h: 632.00,
    week52High: 675.00,
    week52Low: 390.00,
    marketCap: '$1.62T',
    sharesOutstanding: '2.53B',
    peRatio: 28.90,
    eps: 21.29,
    dividendYield: '0.33%',
    beta: 1.22,
    is24x7: true,
    logoBgColor: '#00438a',
    turnoverRank: 13,
    isPopular: true
  },
  {
    symbol: 'COIN',
    name: 'Coinbase',
    fullName: 'Coinbase Global, Inc.',
    category: 'stock',
    priceUsd: 127.65,
    change24h: 1.80,
    changeUsd: 2.26,
    volume24h: '$14.1B',
    volumeRawUsd: 14100000000,
    high24h: 130.50,
    low24h: 124.20,
    week52High: 340.00,
    week52Low: 110.00,
    marketCap: '$31.85B',
    sharesOutstanding: '249.50M',
    peRatio: 48.20,
    eps: 5.70,
    dividendYield: '0.00%',
    beta: 2.95,
    is24x7: true,
    logoBgColor: '#0035a8',
    turnoverRank: 14,
    isPopular: true
  },
  {
    symbol: 'GLD',
    name: 'Gold SPDR',
    fullName: 'SPDR Gold Shares ETF',
    category: 'commodity',
    priceUsd: 355.45,
    change24h: 0.45,
    changeUsd: 1.59,
    volume24h: '$12.3B',
    volumeRawUsd: 12300000000,
    high24h: 357.20,
    low24h: 352.80,
    week52High: 375.00,
    week52Low: 185.00,
    marketCap: '$103.54B',
    sharesOutstanding: '291.30M',
    peRatio: 0,
    eps: 0,
    dividendYield: '0.00%',
    beta: 0.15,
    is24x7: true,
    logoBgColor: '#8a6200',
    turnoverRank: 15,
    isPopular: false
  },
  {
    symbol: 'SLV',
    name: 'Silver Trust',
    fullName: 'iShares Silver Trust ETF',
    category: 'commodity',
    priceUsd: 44.13,
    change24h: 1.12,
    changeUsd: 0.49,
    volume24h: '$8.6B',
    volumeRawUsd: 8600000000,
    high24h: 44.60,
    low24h: 43.40,
    week52High: 48.50,
    week52Low: 21.50,
    marketCap: '$23.31B',
    sharesOutstanding: '528.30M',
    peRatio: 0,
    eps: 0,
    dividendYield: '0.00%',
    beta: 0.45,
    is24x7: true,
    logoBgColor: '#475569',
    turnoverRank: 16,
    isPopular: false
  },
  {
    symbol: 'USO',
    name: 'Oil Fund',
    fullName: 'United States Oil Fund LP',
    category: 'commodity',
    priceUsd: 145.58,
    change24h: -0.85,
    changeUsd: -1.25,
    volume24h: '$6.4B',
    volumeRawUsd: 6400000000,
    high24h: 147.80,
    low24h: 144.20,
    week52High: 162.00,
    week52Low: 64.00,
    marketCap: '$3.62B',
    sharesOutstanding: '24.90M',
    peRatio: 0,
    eps: 0,
    dividendYield: '0.00%',
    beta: 0.65,
    is24x7: true,
    logoBgColor: '#042f2e',
    turnoverRank: 17,
    isPopular: false
  },
  {
    symbol: 'TLT',
    name: '20+ Year Treasury',
    fullName: 'iShares 20+ Year Treasury Bond ETF',
    category: 'etf',
    priceUsd: 79.38,
    change24h: 0.22,
    changeUsd: 0.17,
    volume24h: '$9.8B',
    volumeRawUsd: 9800000000,
    high24h: 80.10,
    low24h: 78.80,
    week52High: 101.50,
    week52Low: 76.40,
    marketCap: '$49.89B',
    sharesOutstanding: '628.50M',
    peRatio: 0,
    eps: 0,
    dividendYield: '3.82%',
    beta: 0.35,
    is24x7: true,
    logoBgColor: '#064e3b',
    turnoverRank: 18,
    isPopular: false
  },
  // =====================================
  // SAHAM INDONESIA (BURSA EFEK INDONESIA / IDX)
  // =====================================
  {
    symbol: 'BBCA',
    name: 'Bank Central Asia',
    fullName: 'PT Bank Central Asia Tbk (IDX: BBCA)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.3068,
    priceIdr: 5600,
    change24h: 0.45,
    changeUsd: 0.0014,
    volume24h: '$98.4M',
    volumeRawUsd: 98400000,
    high24h: 0.3123,
    low24h: 0.3014,
    week52High: 0.6697,
    week52Low: 0.2950,
    marketCap: '$37.82B',
    sharesOutstanding: '123.28B',
    peRatio: 23.40,
    eps: 0.026,
    dividendYield: '2.85%',
    beta: 0.88,
    is24x7: true,
    logoBgColor: '#003d99',
    turnoverRank: 19,
    isPopular: true
  },
  {
    symbol: 'BBRI',
    name: 'Bank Rakyat Indonesia',
    fullName: 'PT Bank Rakyat Indonesia (Persero) Tbk (IDX: BBRI)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.1699,
    priceIdr: 3100,
    change24h: 0.65,
    changeUsd: 0.0011,
    volume24h: '$112.6M',
    volumeRawUsd: 112600000,
    high24h: 0.1726,
    low24h: 0.1671,
    week52High: 0.3945,
    week52Low: 0.1600,
    marketCap: '$25.75B',
    sharesOutstanding: '151.56B',
    peRatio: 11.20,
    eps: 0.024,
    dividendYield: '7.10%',
    beta: 1.04,
    is24x7: true,
    logoBgColor: '#00529c',
    turnoverRank: 20,
    isPopular: true
  },
  {
    symbol: 'BMRI',
    name: 'Bank Mandiri',
    fullName: 'PT Bank Mandiri (Persero) Tbk (IDX: BMRI)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.2137,
    priceIdr: 3900,
    change24h: 0.78,
    changeUsd: 0.0017,
    volume24h: '$89.2M',
    volumeRawUsd: 89200000,
    high24h: 0.2164,
    low24h: 0.2110,
    week52High: 0.4587,
    week52Low: 0.2050,
    marketCap: '$19.94B',
    sharesOutstanding: '93.33B',
    peRatio: 10.80,
    eps: 0.036,
    dividendYield: '5.52%',
    beta: 0.98,
    is24x7: true,
    logoBgColor: '#003366',
    turnoverRank: 21,
    isPopular: true
  },
  {
    symbol: 'BBNI',
    name: 'Bank Negara Indonesia',
    fullName: 'PT Bank Negara Indonesia (Persero) Tbk (IDX: BBNI)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.1973,
    priceIdr: 3600,
    change24h: -0.40,
    changeUsd: -0.0008,
    volume24h: '$44.8M',
    volumeRawUsd: 44800000,
    high24h: 0.2000,
    low24h: 0.1945,
    week52High: 0.3823,
    week52Low: 0.1850,
    marketCap: '$7.36B',
    sharesOutstanding: '37.30B',
    peRatio: 8.60,
    eps: 0.035,
    dividendYield: '5.66%',
    beta: 1.08,
    is24x7: true,
    logoBgColor: '#005e6a',
    turnoverRank: 22,
    isPopular: false
  },
  {
    symbol: 'AMMN',
    name: 'Amman Mineral',
    fullName: 'PT Amman Mineral Internasional Tbk (IDX: AMMN)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.1923,
    priceIdr: 3510,
    change24h: 1.15,
    changeUsd: 0.0022,
    volume24h: '$64.3M',
    volumeRawUsd: 64300000,
    high24h: 0.1956,
    low24h: 0.1890,
    week52High: 0.7737,
    week52Low: 0.1800,
    marketCap: '$13.95B',
    sharesOutstanding: '72.52B',
    peRatio: 45.20,
    eps: 0.013,
    dividendYield: '0.00%',
    beta: 1.32,
    is24x7: true,
    logoBgColor: '#111827',
    turnoverRank: 23,
    isPopular: true
  },
  {
    symbol: 'BREN',
    name: 'Barito Renewables',
    fullName: 'PT Barito Renewables Energy Tbk (IDX: BREN)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.1101,
    priceIdr: 2010,
    change24h: 1.25,
    changeUsd: 0.0014,
    volume24h: '$57.9M',
    volumeRawUsd: 57900000,
    high24h: 0.1129,
    low24h: 0.1074,
    week52High: 0.7492,
    week52Low: 0.1020,
    marketCap: '$14.73B',
    sharesOutstanding: '133.79B',
    peRatio: 118.40,
    eps: 0.004,
    dividendYield: '0.15%',
    beta: 1.45,
    is24x7: true,
    logoBgColor: '#064e3b',
    turnoverRank: 24,
    isPopular: true
  },
  {
    symbol: 'TLKM',
    name: 'Telkom Indonesia',
    fullName: 'PT Telkom Indonesia (Persero) Tbk (IDX: TLKM)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.1195,
    priceIdr: 2180,
    change24h: 0.46,
    changeUsd: 0.0005,
    volume24h: '$52.1M',
    volumeRawUsd: 52100000,
    high24h: 0.1211,
    low24h: 0.1178,
    week52High: 0.2477,
    week52Low: 0.1120,
    marketCap: '$11.84B',
    sharesOutstanding: '99.06B',
    peRatio: 11.80,
    eps: 0.015,
    dividendYield: '6.28%',
    beta: 0.84,
    is24x7: true,
    logoBgColor: '#a30b1c',
    turnoverRank: 25,
    isPopular: true
  },
  {
    symbol: 'ASII',
    name: 'Astra International',
    fullName: 'PT Astra International Tbk (IDX: ASII)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.3123,
    priceIdr: 5700,
    change24h: 0.88,
    changeUsd: 0.0027,
    volume24h: '$39.5M',
    volumeRawUsd: 39500000,
    high24h: 0.3151,
    low24h: 0.3096,
    week52High: 0.3609,
    week52Low: 0.2615,
    marketCap: '$12.64B',
    sharesOutstanding: '40.48B',
    peRatio: 6.40,
    eps: 0.049,
    dividendYield: '8.20%',
    beta: 0.92,
    is24x7: true,
    logoBgColor: '#003a70',
    turnoverRank: 26,
    isPopular: true
  },
  {
    symbol: 'GOTO',
    name: 'GoTo Gojek Tokopedia',
    fullName: 'PT GoTo Gojek Tokopedia Tbk (IDX: GOTO)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.0014,
    priceIdr: 26,
    change24h: 0.00,
    changeUsd: 0.0000,
    volume24h: '$41.2M',
    volumeRawUsd: 41200000,
    high24h: 0.0015,
    low24h: 0.0013,
    week52High: 0.0058,
    week52Low: 0.0012,
    marketCap: '$1.67B',
    sharesOutstanding: '1.19T',
    peRatio: 0,
    eps: 0,
    dividendYield: '0.00%',
    beta: 1.55,
    is24x7: true,
    logoBgColor: '#052e16',
    turnoverRank: 27,
    isPopular: true
  },
  {
    symbol: 'BRIS',
    name: 'Bank Syariah Indonesia',
    fullName: 'PT Bank Syariah Indonesia Tbk (IDX: BRIS)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.0614,
    priceIdr: 1120,
    change24h: 0.90,
    changeUsd: 0.0005,
    volume24h: '$31.4M',
    volumeRawUsd: 31400000,
    high24h: 0.0625,
    low24h: 0.0603,
    week52High: 0.2018,
    week52Low: 0.0580,
    marketCap: '$2.83B',
    sharesOutstanding: '46.13B',
    peRatio: 19.60,
    eps: 0.009,
    dividendYield: '0.62%',
    beta: 1.15,
    is24x7: true,
    logoBgColor: '#009b97',
    turnoverRank: 28,
    isPopular: false
  },
  {
    symbol: 'ADRO',
    name: 'Alamtri / Adaro Energy',
    fullName: 'PT Alamtri Resources Indonesia Tbk (IDX: ADRO)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.1337,
    priceIdr: 2440,
    change24h: 0.83,
    changeUsd: 0.0011,
    volume24h: '$36.8M',
    volumeRawUsd: 36800000,
    high24h: 0.1359,
    low24h: 0.1315,
    week52High: 0.2569,
    week52Low: 0.1284,
    marketCap: '$4.11B',
    sharesOutstanding: '30.76B',
    peRatio: 4.80,
    eps: 0.031,
    dividendYield: '9.80%',
    beta: 1.12,
    is24x7: true,
    logoBgColor: '#0c2340',
    turnoverRank: 29,
    isPopular: false
  },
  {
    symbol: 'ANTM',
    name: 'Aneka Tambang',
    fullName: 'PT Aneka Tambang Tbk (IDX: ANTM)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.1463,
    priceIdr: 2670,
    change24h: 1.14,
    changeUsd: 0.0016,
    volume24h: '$28.7M',
    volumeRawUsd: 28700000,
    high24h: 0.1490,
    low24h: 0.1436,
    week52High: 0.1800,
    week52Low: 0.0765,
    marketCap: '$3.52B',
    sharesOutstanding: '24.03B',
    peRatio: 12.40,
    eps: 0.008,
    dividendYield: '8.10%',
    beta: 1.24,
    is24x7: true,
    logoBgColor: '#1a2e25',
    turnoverRank: 30,
    isPopular: false
  },
  {
    symbol: 'ICBP',
    name: 'Indofood CBP',
    fullName: 'PT Indofood CBP Sukses Makmur Tbk (IDX: ICBP)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.3740,
    priceIdr: 6825,
    change24h: 0.37,
    changeUsd: 0.0014,
    volume24h: '$18.9M',
    volumeRawUsd: 18900000,
    high24h: 0.3781,
    low24h: 0.3699,
    week52High: 0.7890,
    week52Low: 0.3600,
    marketCap: '$4.36B',
    sharesOutstanding: '11.66B',
    peRatio: 16.80,
    eps: 0.043,
    dividendYield: '1.69%',
    beta: 0.65,
    is24x7: true,
    logoBgColor: '#881337',
    turnoverRank: 31,
    isPopular: false
  },
  {
    symbol: 'INDF',
    name: 'Indofood Sukses',
    fullName: 'PT Indofood Sukses Makmur Tbk (IDX: INDF)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.3904,
    priceIdr: 7125,
    change24h: -0.35,
    changeUsd: -0.0014,
    volume24h: '$15.2M',
    volumeRawUsd: 15200000,
    high24h: 0.3945,
    low24h: 0.3863,
    week52High: 0.4985,
    week52Low: 0.3609,
    marketCap: '$3.43B',
    sharesOutstanding: '8.78B',
    peRatio: 6.90,
    eps: 0.068,
    dividendYield: '3.49%',
    beta: 0.71,
    is24x7: true,
    logoBgColor: '#1e293b',
    turnoverRank: 32,
    isPopular: false
  },
  {
    symbol: 'UNVR',
    name: 'Unilever Indonesia',
    fullName: 'PT Unilever Indonesia Tbk (IDX: UNVR)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.0836,
    priceIdr: 1525,
    change24h: -0.97,
    changeUsd: -0.0008,
    volume24h: '$19.4M',
    volumeRawUsd: 19400000,
    high24h: 0.0852,
    low24h: 0.0819,
    week52High: 0.1957,
    week52Low: 0.0800,
    marketCap: '$3.19B',
    sharesOutstanding: '38.15B',
    peRatio: 18.50,
    eps: 0.006,
    dividendYield: '6.45%',
    beta: 0.78,
    is24x7: true,
    logoBgColor: '#1f36c7',
    turnoverRank: 33,
    isPopular: false
  },
  {
    symbol: 'KLBF',
    name: 'Kalbe Farma',
    fullName: 'PT Kalbe Farma Tbk (IDX: KLBF)',
    category: 'stock',
    region: 'indonesia',
    exchange: 'IDX',
    priceUsd: 0.0425,
    priceIdr: 775,
    change24h: 0.65,
    changeUsd: 0.0003,
    volume24h: '$14.6M',
    volumeRawUsd: 14600000,
    high24h: 0.0433,
    low24h: 0.0416,
    week52High: 0.1131,
    week52Low: 0.0405,
    marketCap: '$1.99B',
    sharesOutstanding: '46.88B',
    peRatio: 21.20,
    eps: 0.004,
    dividendYield: '2.08%',
    beta: 0.72,
    is24x7: true,
    logoBgColor: '#047857',
    turnoverRank: 34,
    isPopular: false
  }
];

let liveUsdIdrRate = 18250;
let stockAdminConfig: StockMarketAdminConfig = loadLocalStockAdminConfig();
const lastLiveQuotesCache: Record<string, any> = loadCachedLiveQuotes();
const resolvedStockLogoCache: Record<string, string> = loadCachedStockLogos();
const inflightLogoLookups = new Map<string, Promise<string | null>>();

function formatCompactVolumeUsd(volUsd: number): string {
  if (!Number.isFinite(volUsd) || volUsd <= 0) return '$0';
  if (volUsd >= 1_000_000_000) return `$${(volUsd / 1_000_000_000).toFixed(2)}B`;
  if (volUsd >= 1_000_000) return `$${(volUsd / 1_000_000).toFixed(2)}M`;
  if (volUsd >= 1_000) return `$${(volUsd / 1_000).toFixed(1)}K`;
  return `$${volUsd.toFixed(0)}`;
}

function loadCachedLiveQuotes(): Record<string, any> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_STOCK_LIVE_QUOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed?.usdIdrRate === 'number' && parsed.usdIdrRate > 1000) {
      liveUsdIdrRate = parsed.usdIdrRate;
    }
    if (parsed?.quotes && typeof parsed.quotes === 'object') {
      return parsed.quotes;
    }
  } catch {}
  return {};
}

function persistCachedLiveQuotes() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      STORAGE_STOCK_LIVE_QUOTES_KEY,
      JSON.stringify({
        updatedAt: Date.now(),
        usdIdrRate: liveUsdIdrRate,
        quotes: lastLiveQuotesCache
      })
    );
  } catch {}
}

function loadCachedStockLogos(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_STOCK_LOGO_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function persistCachedStockLogos() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_STOCK_LOGO_CACHE_KEY, JSON.stringify(resolvedStockLogoCache));
  } catch {}
}

export function buildTradingViewLogoUrl(tvSlug: string): string {
  const clean = String(tvSlug || '')
    .trim()
    .replace(/[^a-zA-Z0-9._/-]/g, '')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!clean || clean.includes('..')) return '';
  return `https://s3-symbol-logo.tradingview.com/${clean}--big.svg`;
}

export function cacheResolvedStockLogo(symbol: string, logoUrlOrSlug: string, isSlug: boolean = false): string {
  const sym = String(symbol || '').toUpperCase().replace('/USDT', '').trim();
  if (!sym || !logoUrlOrSlug) return '';
  const finalUrl = isSlug ? buildTradingViewLogoUrl(logoUrlOrSlug) : String(logoUrlOrSlug).trim();
  if (!finalUrl) return '';
  if (resolvedStockLogoCache[sym] !== finalUrl) {
    resolvedStockLogoCache[sym] = finalUrl;
    persistCachedStockLogos();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(STOCK_LOGO_UPDATED_EVENT, { detail: { symbol: sym, logoUrl: finalUrl } }));
    }
  }
  return finalUrl;
}

export function getResolvedStockLogoCandidates(symbol: string, explicitLogoUrl?: string): string[] {
  const sym = String(symbol || '').toUpperCase().replace('/USDT', '').trim();
  if (!sym) return [];

  const candidates: string[] = [];
  const pushUnique = (u?: string) => {
    const clean = String(u || '').trim();
    if (clean && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };

  pushUnique(explicitLogoUrl);
  const stockMeta = getStockBySymbol(sym);
  pushUnique(stockMeta?.logoUrl);

  // Curated verified TradingView slug takes priority over generic auto-matched ETFs (e.g. GLD)
  const curatedSlug = STOCK_TV_SLUG_MAP[sym];
  if (curatedSlug) {
    pushUnique(buildTradingViewLogoUrl(curatedSlug));
  }

  // Discovered dynamic TradingView slug or external image URL
  pushUnique(resolvedStockLogoCache[sym]);

  // Direct Express / PHP logo proxy only when hosted on same HTTP(S) backend (never on Capacitor static origin)
  if (isServerRpcProxyAvailable()) {
    pushUnique(`/api/stock-logo/${encodeURIComponent(sym)}`);
  }

  return candidates;
}

export async function resolveAndCacheStockLogo(
  symbol: string,
  regionHint?: 'global' | 'indonesia'
): Promise<string | null> {
  const sym = String(symbol || '').toUpperCase().replace('/USDT', '').trim();
  if (!sym || typeof window === 'undefined') return null;

  if (STOCK_TV_SLUG_MAP[sym]) {
    return buildTradingViewLogoUrl(STOCK_TV_SLUG_MAP[sym]);
  }
  if (resolvedStockLogoCache[sym]) {
    return resolvedStockLogoCache[sym];
  }

  const existingTask = inflightLogoLookups.get(sym);
  if (existingTask) return existingTask;

  const task = (async (): Promise<string | null> => {
    try {
      const stockMeta = getStockBySymbol(sym);
      const isIndo = (regionHint || stockMeta?.region) === 'indonesia';
      const tickerCandidates = isIndo
        ? [`IDX:${sym}`]
        : [STOCK_TV_TICKER_MAP[sym] || '', `NASDAQ:${sym}`, `NYSE:${sym}`, `AMEX:${sym}`, `IDX:${sym}`].filter(Boolean);

      // 1. Try TradingView global scanner (simple Content-Type: text/plain avoids CORS preflight)
      const scanRes = await fetch('https://scanner.tradingview.com/global/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          symbols: { tickers: Array.from(new Set(tickerCandidates)) },
          columns: ['name', 'logoid']
        }),
        signal: AbortSignal.timeout(4500)
      });

      if (scanRes.ok) {
        const scanJson = await scanRes.json();
        const rows = Array.isArray(scanJson?.data) ? scanJson.data : [];
        const matched = rows.find((r: any) => Array.isArray(r?.d) && r.d[1]);
        if (matched?.d?.[1]) {
          return cacheResolvedStockLogo(sym, String(matched.d[1]), true);
        }
      }

      // 2. Fallback to TradingView Symbol Search v3 (CORS-enabled)
      const searchRes = await fetch(
        `https://symbol-search.tradingview.com/symbol_search/v3/?text=${encodeURIComponent(sym)}&hl=0&lang=en&domain=production`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (searchRes.ok) {
        const searchJson = await searchRes.json();
        const symbols: any[] = Array.isArray(searchJson?.symbols) ? searchJson.symbols : [];
        const exact =
          symbols.find(
            (x) =>
              String(x?.symbol || '').toUpperCase() === sym &&
              x?.logoid &&
              (!isIndo || String(x?.exchange || '').toUpperCase() === 'IDX')
          ) || symbols.find((x) => String(x?.symbol || '').toUpperCase() === sym && x?.logoid) || symbols.find((x) => x?.logoid);

        if (exact?.logoid) {
          return cacheResolvedStockLogo(sym, String(exact.logoid), true);
        }
      }
    } catch {
      // Ignore network transient failures gracefully
    } finally {
      inflightLogoLookups.delete(sym);
    }
    return null;
  })();

  inflightLogoLookups.set(sym, task);
  return task;
}

function roundStockPrice(price: number): number {
  if (price >= 1) return Number(price.toFixed(2));
  return Number(Math.max(0.0001, price).toFixed(4));
}

export function normalizeStockMarketConfig(raw?: Partial<StockMarketAdminConfig> | null): StockMarketAdminConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanOverrides: Record<string, StockOverrideControl> = {};
  if (src.overrides && typeof src.overrides === 'object') {
    Object.entries(src.overrides).forEach(([k, v]) => {
      const sym = String(k || '').toUpperCase().trim();
      if (!sym || !v || typeof v !== 'object') return;
      cleanOverrides[sym] = {
        symbol: sym,
        mode: v.mode === 'locked' ? 'locked' : 'live',
        ...(typeof v.manualPriceUsd === 'number' && Number.isFinite(v.manualPriceUsd) && v.manualPriceUsd > 0 ? { manualPriceUsd: v.manualPriceUsd } : {}),
        ...(typeof v.manualPriceIdr === 'number' && Number.isFinite(v.manualPriceIdr) && v.manualPriceIdr > 0 ? { manualPriceIdr: v.manualPriceIdr } : {}),
        ...(typeof v.change24h === 'number' && Number.isFinite(v.change24h) ? { change24h: v.change24h } : {}),
        ...(typeof v.is24x7 === 'boolean' ? { is24x7: v.is24x7 } : {}),
        ...(typeof v.isPopular === 'boolean' ? { isPopular: v.isPopular } : {}),
        ...(typeof v.hidden === 'boolean' ? { hidden: v.hidden } : {}),
        ...(typeof v.updatedAt === 'number' ? { updatedAt: v.updatedAt } : {})
      };
    });
  }

  const customStocks = Array.isArray(src.customStocks)
    ? src.customStocks
        .filter((s) => s && typeof s === 'object' && s.symbol)
        .map((s) => ({
          ...s,
          symbol: String(s.symbol).toUpperCase().trim(),
          isCustom: true
        }))
    : [];

  return {
    enabled: src.enabled !== false,
    globalAutoSyncEnabled: src.globalAutoSyncEnabled !== false,
    tradingFeePercent:
      typeof src.tradingFeePercent === 'number' && Number.isFinite(src.tradingFeePercent) && src.tradingFeePercent >= 0 && src.tradingFeePercent <= 0.5
        ? Number(src.tradingFeePercent.toFixed(4))
        : 0.08,
    maxLeverage:
      typeof src.maxLeverage === 'number' && Number.isFinite(src.maxLeverage) && src.maxLeverage >= 1
        ? Math.min(200, Math.round(src.maxLeverage))
        : 50,
    usdIdrOverride:
      typeof src.usdIdrOverride === 'number' && Number.isFinite(src.usdIdrOverride) && src.usdIdrOverride > 1000
        ? Math.round(src.usdIdrOverride)
        : 0,
    overrides: cleanOverrides,
    customStocks,
    updatedAt: typeof src.updatedAt === 'number' ? src.updatedAt : 0
  };
}

function loadLocalStockAdminConfig(): StockMarketAdminConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_STOCK_MARKET_ADMIN_CONFIG };
  try {
    const raw = localStorage.getItem(STORAGE_STOCK_ADMIN_CONFIG_KEY);
    if (raw) {
      return normalizeStockMarketConfig(JSON.parse(raw));
    }
  } catch {}
  return { ...DEFAULT_STOCK_MARKET_ADMIN_CONFIG };
}

export function getStockMarketAdminConfig(): StockMarketAdminConfig {
  return stockAdminConfig;
}

export function getStockMarketUsdIdrRate(): number {
  if (stockAdminConfig.usdIdrOverride && stockAdminConfig.usdIdrOverride > 1000) {
    return stockAdminConfig.usdIdrOverride;
  }
  return liveUsdIdrRate;
}

// In-memory stock state with local storage cache
let allMergedStocks: StockAsset[] = [...INITIAL_STOCKS];
let favoriteSymbols: string[] = ['QQQ', 'SPY', 'NVDA', 'AAPL', 'BBCA', 'BBRI'];
let activeQuotesSyncPromise: Promise<void> | null = null;
let lastQuotesSyncedAt = 0;
const liveSyncedStockTimestamps: Record<string, number> = {};

function rebuildStocksFromConfig(dispatchEvents: boolean = true): StockAsset[] {
  const effectiveRate = getStockMarketUsdIdrRate();
  const baseMap = new Map<string, StockAsset>();

  // Preserve current runtime quote state for live stocks so rebuild never flickers to stale seed values
  const runtimeBySym = new Map<string, StockAsset>();
  allMergedStocks.forEach((s) => runtimeBySym.set(s.symbol.toUpperCase(), s));

  INITIAL_STOCKS.forEach((seed) => {
    const sym = seed.symbol.toUpperCase();
    const runtime = runtimeBySym.get(sym);
    const liveQuote = lastLiveQuotesCache[sym];
    const base = runtime ? { ...seed, ...runtime } : { ...seed };
    if (liveQuote && stockAdminConfig.overrides[sym]?.mode !== 'locked') {
      base.priceUsd = Number(liveQuote.priceUsd) || base.priceUsd;
      base.priceIdr = typeof liveQuote.priceIdr === 'number' ? liveQuote.priceIdr : base.priceIdr;
      base.change24h = typeof liveQuote.change24h === 'number' ? liveQuote.change24h : base.change24h;
      base.changeUsd = typeof liveQuote.changeUsd === 'number' ? liveQuote.changeUsd : base.changeUsd;
      base.high24h = typeof liveQuote.high24h === 'number' ? liveQuote.high24h : base.high24h;
      base.low24h = typeof liveQuote.low24h === 'number' ? liveQuote.low24h : base.low24h;
      base.week52High = typeof liveQuote.week52High === 'number' ? liveQuote.week52High : base.week52High;
      base.week52Low = typeof liveQuote.week52Low === 'number' ? liveQuote.week52Low : base.week52Low;
      base.volume24h = liveQuote.volume24h || base.volume24h;
      base.volumeRawUsd = typeof liveQuote.volumeRawUsd === 'number' && liveQuote.volumeRawUsd > 0 ? liveQuote.volumeRawUsd : base.volumeRawUsd;
    }
    if (!base.logoUrl) {
      base.logoUrl = STOCK_TV_SLUG_MAP[sym]
        ? buildTradingViewLogoUrl(STOCK_TV_SLUG_MAP[sym])
        : (resolvedStockLogoCache[sym] || liveQuote?.logoUrl || undefined);
    }
    baseMap.set(sym, base);
  });

  (stockAdminConfig.customStocks || []).forEach((cs) => {
    const sym = cs.symbol.toUpperCase().trim();
    if (!sym) return;
    const runtime = runtimeBySym.get(sym);
    const liveQuote = lastLiveQuotesCache[sym];
    const existing = baseMap.get(sym);
    const merged: StockAsset = {
      ...(existing || {}),
      ...cs,
      ...(runtime && stockAdminConfig.overrides[sym]?.mode !== 'locked' ? {
        priceUsd: runtime.priceUsd,
        priceIdr: runtime.priceIdr,
        change24h: runtime.change24h,
        changeUsd: runtime.changeUsd,
        high24h: runtime.high24h,
        low24h: runtime.low24h
      } : {}),
      ...(liveQuote && stockAdminConfig.overrides[sym]?.mode !== 'locked' ? {
        priceUsd: Number(liveQuote.priceUsd) || cs.priceUsd,
        priceIdr: typeof liveQuote.priceIdr === 'number' ? liveQuote.priceIdr : cs.priceIdr,
        change24h: typeof liveQuote.change24h === 'number' ? liveQuote.change24h : cs.change24h,
        changeUsd: typeof liveQuote.changeUsd === 'number' ? liveQuote.changeUsd : cs.changeUsd,
        high24h: typeof liveQuote.high24h === 'number' ? liveQuote.high24h : cs.high24h,
        low24h: typeof liveQuote.low24h === 'number' ? liveQuote.low24h : cs.low24h,
        volume24h: liveQuote.volume24h || cs.volume24h,
        volumeRawUsd: typeof liveQuote.volumeRawUsd === 'number' && liveQuote.volumeRawUsd > 0 ? liveQuote.volumeRawUsd : cs.volumeRawUsd
      } : {}),
      symbol: sym,
      isCustom: !existing
    };
    baseMap.set(sym, merged);
  });

  const nextStocks: StockAsset[] = [];
  baseMap.forEach((stock, sym) => {
    const ov = stockAdminConfig.overrides[sym];
    let updated = { ...stock };

    if (ov) {
      if (typeof ov.is24x7 === 'boolean') updated.is24x7 = ov.is24x7;
      if (typeof ov.isPopular === 'boolean') updated.isPopular = ov.isPopular;

      if (ov.mode === 'locked') {
        const existingPo = getCustomPriceOverrides()[sym];
        const existingPoTs = Number(existingPo?.updatedAt || 0);
        const ovTs = Number(ov.updatedAt || stockAdminConfig.updatedAt || 0);
        let lockedUsd = updated.priceUsd;
        let lockedIdr = updated.priceIdr;

        if (existingPo && existingPo.isLocked && existingPoTs > ovTs && existingPo.priceUsd > 0) {
          lockedUsd = roundStockPrice(existingPo.priceUsd);
          lockedIdr = Math.max(1, Math.round(lockedUsd * effectiveRate));
        } else if (updated.region === 'indonesia' && typeof ov.manualPriceIdr === 'number' && ov.manualPriceIdr > 0) {
          lockedIdr = Math.round(ov.manualPriceIdr);
          lockedUsd = roundStockPrice(lockedIdr / effectiveRate);
        } else if (typeof ov.manualPriceUsd === 'number' && ov.manualPriceUsd > 0) {
          lockedUsd = roundStockPrice(ov.manualPriceUsd);
          lockedIdr = Math.max(1, Math.round(lockedUsd * effectiveRate));
        } else if (typeof ov.manualPriceIdr === 'number' && ov.manualPriceIdr > 0) {
          lockedIdr = Math.round(ov.manualPriceIdr);
          lockedUsd = roundStockPrice(lockedIdr / effectiveRate);
        }

        const c24 =
          existingPo && existingPo.isLocked && existingPoTs > ovTs && Number.isFinite(existingPo.change24h)
            ? existingPo.change24h
            : (typeof ov.change24h === 'number' && Number.isFinite(ov.change24h) ? ov.change24h : updated.change24h);
        updated = {
          ...updated,
          priceUsd: lockedUsd,
          priceIdr: updated.region === 'indonesia' ? lockedIdr : updated.priceIdr,
          change24h: c24,
          changeUsd: Number((lockedUsd * (c24 / 100)).toFixed(lockedUsd < 1 ? 4 : 2)),
          high24h: Math.max(updated.high24h || lockedUsd, lockedUsd),
          low24h: Math.min(updated.low24h || lockedUsd, lockedUsd),
          isPriceLocked: true
        };

        if (!(existingPo && existingPo.isLocked && existingPoTs > ovTs && existingPo.priceUsd > 0)) {
          setCustomTokenPrice(sym, lockedUsd, c24, true, {
            skipServerSync: true,
            skipLocalTimestamp: true,
            updatedAt: ovTs || stockAdminConfig.updatedAt || Date.now()
          });
        }
      } else {
        const existingPo = getCustomPriceOverrides()[sym];
        const existingPoTs = Number(existingPo?.updatedAt || 0);
        const ovTs = Number(ov.updatedAt || stockAdminConfig.updatedAt || 0);
        if (existingPo && existingPo.isLocked && existingPoTs > ovTs) {
          updated.isPriceLocked = true;
        } else {
          updated.isPriceLocked = false;
          if ((isTokenPriceLocked(sym) || existingPo) && (ovTs === 0 || ovTs >= existingPoTs)) {
            removeCustomTokenPrice(sym, {
              skipServerSync: true,
              skipLocalTimestamp: true,
              skipResync: true
            });
          }
        }
      }
    } else {
      updated.isPriceLocked = false;
    }

    // Recompute IDR consistently if Indonesian stock or override rate applied
    if (updated.region === 'indonesia' && (!updated.priceIdr || (stockAdminConfig.usdIdrOverride && stockAdminConfig.usdIdrOverride > 1000 && ov?.mode !== 'locked'))) {
      updated.priceIdr = Math.max(1, Math.round(updated.priceUsd * effectiveRate));
    }

    nextStocks.push(updated);
  });

  allMergedStocks = nextStocks;

  if (dispatchEvents && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('stocks-updated', { detail: getAllStocks() }));
    window.dispatchEvent(new CustomEvent('stock-market-config-updated', { detail: stockAdminConfig }));
  }

  return allMergedStocks;
}

export function applyStockMarketAdminConfig(
  incomingCfg: Partial<StockMarketAdminConfig> | null | undefined,
  options: { saveLocal?: boolean; resyncLive?: boolean; isRemoteSync?: boolean } = {}
): StockMarketAdminConfig {
  const { saveLocal = true, resyncLive = true, isRemoteSync = false } = options;
  const normalized = normalizeStockMarketConfig(incomingCfg);
  if (isRemoteSync && JSON.stringify(normalized) === JSON.stringify(stockAdminConfig)) {
    return stockAdminConfig;
  }
  const prevOverrides = stockAdminConfig.overrides || {};
  const existingPoMap = getCustomPriceOverrides();
  const cfgTs = sanitizeClientTimestamp(normalized.updatedAt);
  stockAdminConfig = normalized;

  // Unlock any symbol that transitioned back from 'locked' to 'live' or disappeared from overrides
  Object.keys(prevOverrides).forEach((sym) => {
    const wasLocked = prevOverrides[sym]?.mode === 'locked';
    const nextOv = normalized.overrides[sym];
    const isNowLocked = nextOv?.mode === 'locked';
    const localPoTs = sanitizeClientTimestamp(existingPoMap[sym]?.updatedAt);
    const ovTs = sanitizeClientTimestamp(nextOv?.updatedAt) || cfgTs;
    if (wasLocked && !isNowLocked && (ovTs === 0 || ovTs >= localPoTs)) {
      removeCustomTokenPrice(sym, { skipServerSync: true, skipLocalTimestamp: isRemoteSync, skipResync: true });
    }
  });

  if (saveLocal && typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_STOCK_ADMIN_CONFIG_KEY, JSON.stringify(normalized));
      if (!isRemoteSync) {
        localStorage.setItem('baserocky_dev_control_local_timestamp_v1', String(Date.now()));
      }
    } catch {}
  }

  rebuildStocksFromConfig(true);

  if (resyncLive && normalized.globalAutoSyncEnabled) {
    void syncStocksFromMarketApi(true);
  }

  return stockAdminConfig;
}

async function fetchLiveUsdIdrRateClient(): Promise<number> {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4500)
    });
    if (res.ok) {
      const json = await res.json();
      const rate = Number(json?.rates?.IDR);
      if (Number.isFinite(rate) && rate > 1000) {
        return rate;
      }
    }
  } catch {}
  return liveUsdIdrRate > 1000 ? liveUsdIdrRate : 18250;
}

async function fetchDirectClientStockQuotes(
  stocksToFetch: StockAsset[]
): Promise<{ usdIdrRate: number; quotes: Record<string, any> }> {
  const tickerList: string[] = [];
  const tickerSet = new Set<string>();
  const addTicker = (t: string) => {
    if (t && !tickerSet.has(t)) {
      tickerSet.add(t);
      tickerList.push(t);
    }
  };

  stocksToFetch.forEach((stock) => {
    const sym = stock.symbol.toUpperCase().trim();
    if (!sym) return;
    if (STOCK_TV_TICKER_MAP[sym]) {
      addTicker(STOCK_TV_TICKER_MAP[sym]);
      return;
    }
    if (stock.region === 'indonesia' || stock.exchange === 'IDX' || stock.yahooSymbol?.endsWith('.JK')) {
      addTicker(`IDX:${sym}`);
    } else {
      addTicker(`NASDAQ:${sym}`);
      addTicker(`NYSE:${sym}`);
      addTicker(`AMEX:${sym}`);
    }
  });

  const [fxRate, scanResp] = await Promise.all([
    fetchLiveUsdIdrRateClient(),
    tickerList.length > 0
      ? fetch('https://scanner.tradingview.com/global/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            symbols: { tickers: tickerList },
            columns: [
              'name',
              'close',
              'change',
              'change_abs',
              'high',
              'low',
              'volume',
              'logoid',
              'currency',
              'price_52_week_high',
              'price_52_week_low'
            ]
          }),
          signal: AbortSignal.timeout(6500)
        }).catch(() => null)
      : Promise.resolve(null)
  ]);

  const quotes: Record<string, any> = {};
  const stockLookup = new Map<string, StockAsset>();
  stocksToFetch.forEach((s) => stockLookup.set(s.symbol.toUpperCase().trim(), s));

  if (scanResp && scanResp.ok) {
    try {
      const scanJson = await scanResp.json();
      const rows: any[] = Array.isArray(scanJson?.data) ? scanJson.data : [];
      rows.forEach((row) => {
        const fullSymbol = String(row?.s || '');
        const d: any[] = Array.isArray(row?.d) ? row.d : [];
        if (d.length < 3) return;

        const [exchangePrefix, rawTicker] = fullSymbol.includes(':') ? fullSymbol.split(':') : ['', fullSymbol];
        const sym = String(d[0] || rawTicker || '').toUpperCase().trim();
        if (!sym) return;

        const stockMeta = stockLookup.get(sym);
        const closeNative = Number(d[1]);
        if (!Number.isFinite(closeNative) || closeNative <= 0) return;

        const changePct = Number(d[2]);
        const changeAbsNative = Number(d[3]);
        const highNative = Number(d[4]);
        const lowNative = Number(d[5]);
        const volShares = Number(d[6]);
        const logoid = typeof d[7] === 'string' ? d[7].trim() : '';
        const rowCurrency = String(d[8] || '').toUpperCase();
        const week52HighNative = Number(d[9]);
        const week52LowNative = Number(d[10]);

        const isIdr =
          exchangePrefix.toUpperCase() === 'IDX' ||
          rowCurrency === 'IDR' ||
          stockMeta?.region === 'indonesia';
        const divisor = isIdr ? fxRate : 1;

        const priceUsdRaw = closeNative / divisor;
        const priceUsd = roundStockPrice(priceUsdRaw);
        const priceIdr = isIdr ? Math.round(closeNative) : Math.round(priceUsdRaw * fxRate);
        const cleanChangePct = Number.isFinite(changePct) ? Number(changePct.toFixed(2)) : 0;
        const changeUsd = Number.isFinite(changeAbsNative)
          ? Number((changeAbsNative / divisor).toFixed(priceUsd < 1 ? 4 : 2))
          : Number(((priceUsd * cleanChangePct) / 100).toFixed(priceUsd < 1 ? 4 : 2));

        const high24h = Number.isFinite(highNative) && highNative > 0 ? roundStockPrice(highNative / divisor) : undefined;
        const low24h = Number.isFinite(lowNative) && lowNative > 0 ? roundStockPrice(lowNative / divisor) : undefined;
        const week52High = Number.isFinite(week52HighNative) && week52HighNative > 0 ? roundStockPrice(week52HighNative / divisor) : undefined;
        const week52Low = Number.isFinite(week52LowNative) && week52LowNative > 0 ? roundStockPrice(week52LowNative / divisor) : undefined;
        const volumeRawUsd = Number.isFinite(volShares) && volShares > 0 ? Math.round(volShares * priceUsdRaw) : 0;

        // Prefer curated slug for built-in tickers (e.g. GLD -> spdr-gold-trust), otherwise cache discovered logoid
        const effectiveSlug = STOCK_TV_SLUG_MAP[sym] || logoid;
        const logoUrl = effectiveSlug ? cacheResolvedStockLogo(sym, effectiveSlug, true) : '';

        // Prefer primary symbol match if already populated unless exchange matches preferred region
        if (!quotes[sym] || (isIdr && stockMeta?.region === 'indonesia')) {
          quotes[sym] = {
            symbol: sym,
            region: isIdr ? 'indonesia' : 'global',
            currency: isIdr ? 'IDR' : 'USD',
            priceUsd,
            priceIdr,
            change24h: cleanChangePct,
            changeUsd,
            ...(high24h ? { high24h } : {}),
            ...(low24h ? { low24h } : {}),
            ...(week52High ? { week52High } : {}),
            ...(week52Low ? { week52Low } : {}),
            ...(volumeRawUsd > 0 ? { volumeRawUsd, volume24h: formatCompactVolumeUsd(volumeRawUsd) } : {}),
            ...(logoUrl ? { logoUrl, tvSlug: effectiveSlug } : {})
          };
        }
      });
    } catch {}
  }

  return { usdIdrRate: fxRate, quotes };
}

export async function syncStocksFromMarketApi(force: boolean = false): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!stockAdminConfig.globalAutoSyncEnabled && !force) return;

  const now = Date.now();
  if (!force && now - lastQuotesSyncedAt < 10_000 && activeQuotesSyncPromise) {
    return activeQuotesSyncPromise;
  }
  if (activeQuotesSyncPromise) return activeQuotesSyncPromise;

  activeQuotesSyncPromise = (async () => {
    try {
      let mergedUsdIdrRate = liveUsdIdrRate;
      const mergedQuotes: Record<string, any> = {};

      // 1. Try server proxy endpoint (/api/stocks/quotes) when running on an HTTP(S) web server
      if (isServerRpcProxyAvailable()) {
        try {
          const customExtras = (stockAdminConfig.customStocks || [])
            .map((cs) => {
              const sym = cs.symbol.toUpperCase().trim();
              const yahoo = (cs.yahooSymbol || (cs.region === 'indonesia' && !sym.includes('.') ? `${sym}.JK` : sym)).trim();
              const reg = cs.region === 'indonesia' ? 'indonesia' : 'global';
              return `${sym}:${yahoo}:${reg}`;
            })
            .filter(Boolean);

          const url = customExtras.length > 0
            ? `/api/stocks/quotes?extra=${encodeURIComponent(customExtras.join(','))}`
            : '/api/stocks/quotes';

          const res = await fetch(url, {
            cache: 'no-store',
            signal: AbortSignal.timeout(5500)
          });
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && ct.includes('application/json')) {
            const data = await res.json();
            if (data?.success && data?.quotes && typeof data.quotes === 'object') {
              if (typeof data.usdIdrRate === 'number' && data.usdIdrRate > 1000) {
                mergedUsdIdrRate = data.usdIdrRate;
              }
              Object.assign(mergedQuotes, data.quotes);
            }
          }
        } catch {
          // Fall back cleanly to direct CORS-enabled client quotes below
        }
      }

      // 2. Direct client-side TradingView Global Scanner + FX fallback for Android APK / Static / Missing quotes
      const missingStocks = allMergedStocks.filter((s) => !mergedQuotes[s.symbol.toUpperCase()]);
      if (Object.keys(mergedQuotes).length === 0 || missingStocks.length > 0) {
        try {
          const direct = await fetchDirectClientStockQuotes(
            Object.keys(mergedQuotes).length === 0 ? allMergedStocks : missingStocks
          );
          if (typeof direct.usdIdrRate === 'number' && direct.usdIdrRate > 1000) {
            mergedUsdIdrRate = direct.usdIdrRate;
          }
          Object.entries(direct.quotes).forEach(([k, v]) => {
            if (!mergedQuotes[k]) {
              mergedQuotes[k] = v;
            }
          });
        } catch {}
      }

      if (Object.keys(mergedQuotes).length === 0) return;

      if (typeof mergedUsdIdrRate === 'number' && mergedUsdIdrRate > 1000) {
        liveUsdIdrRate = mergedUsdIdrRate;
      }

      const syncedNowTs = Date.now();
      Object.entries(mergedQuotes).forEach(([k, v]) => {
        const upper = k.toUpperCase();
        if (v && Number.isFinite(Number(v.priceUsd)) && Number(v.priceUsd) > 0) {
          lastLiveQuotesCache[upper] = v;
          liveSyncedStockTimestamps[upper] = syncedNowTs;
        }
        const slugOrUrl = STOCK_TV_SLUG_MAP[upper] || v?.tvSlug || v?.logoUrl;
        if (slugOrUrl) {
          const isSlug = !String(slugOrUrl).startsWith('http');
          cacheResolvedStockLogo(upper, String(slugOrUrl), isSlug);
        }
      });
      persistCachedLiveQuotes();

      // Only pass unlocked stocks to liveMarket so locked stocks stay untouched
      const unlockedQuotes: Record<string, any> = {};
      Object.entries(mergedQuotes).forEach(([sym, q]) => {
        const upper = sym.toUpperCase();
        const ov = stockAdminConfig.overrides[upper];
        if (ov?.mode === 'locked' || isTokenPriceLocked(upper)) return;
        if (
          stockAdminConfig.usdIdrOverride &&
          stockAdminConfig.usdIdrOverride > 1000 &&
          q.region === 'indonesia' &&
          typeof q.priceIdr === 'number' &&
          q.priceIdr > 0
        ) {
          unlockedQuotes[upper] = {
            ...q,
            priceUsd: roundStockPrice(q.priceIdr / stockAdminConfig.usdIdrOverride)
          };
        } else {
          unlockedQuotes[upper] = q;
        }
      });

      if (stockAdminConfig.globalAutoSyncEnabled) {
        syncExternalStockPricesToLiveMarket(unlockedQuotes);
      }

      const effectiveRate = getStockMarketUsdIdrRate();

      allMergedStocks = allMergedStocks.map((stock) => {
        const sym = stock.symbol.toUpperCase();
        const ov = stockAdminConfig.overrides[sym];
        const q = mergedQuotes[sym];
        const resolvedLogo =
          stock.logoUrl ||
          (STOCK_TV_SLUG_MAP[sym] ? buildTradingViewLogoUrl(STOCK_TV_SLUG_MAP[sym]) : '') ||
          resolvedStockLogoCache[sym] ||
          q?.logoUrl;

        if (!stockAdminConfig.globalAutoSyncEnabled || ov?.mode === 'locked' || isTokenPriceLocked(sym)) {
          return resolvedLogo && !stock.logoUrl ? { ...stock, logoUrl: resolvedLogo } : stock;
        }
        if (!q) {
          return resolvedLogo && !stock.logoUrl ? { ...stock, logoUrl: resolvedLogo } : stock;
        }

        const priceIdrVal = typeof q.priceIdr === 'number' ? q.priceIdr : stock.priceIdr;
        const priceUsdVal =
          stock.region === 'indonesia' && stockAdminConfig.usdIdrOverride && stockAdminConfig.usdIdrOverride > 1000 && priceIdrVal
            ? roundStockPrice(priceIdrVal / effectiveRate)
            : (Number(q.priceUsd) || stock.priceUsd);

        return {
          ...stock,
          priceUsd: priceUsdVal,
          priceIdr: priceIdrVal,
          change24h: typeof q.change24h === 'number' ? q.change24h : stock.change24h,
          changeUsd: typeof q.changeUsd === 'number' ? q.changeUsd : stock.changeUsd,
          high24h: typeof q.high24h === 'number' ? q.high24h : stock.high24h,
          low24h: typeof q.low24h === 'number' ? q.low24h : stock.low24h,
          week52High: typeof q.week52High === 'number' ? q.week52High : stock.week52High,
          week52Low: typeof q.week52Low === 'number' ? q.week52Low : stock.week52Low,
          volume24h: q.volume24h || stock.volume24h,
          volumeRawUsd: typeof q.volumeRawUsd === 'number' && q.volumeRawUsd > 0 ? q.volumeRawUsd : stock.volumeRawUsd,
          ...(resolvedLogo ? { logoUrl: resolvedLogo } : {}),
          isPriceLocked: false
        };
      });

      lastQuotesSyncedAt = Date.now();
      window.dispatchEvent(new CustomEvent('stocks-updated', { detail: getAllStocks() }));
    } catch {
      // Keep cached values smoothly on transient network errors
    } finally {
      activeQuotesSyncPromise = null;
    }
  })();

  return activeQuotesSyncPromise;
}

export function initStockMarketService() {
  if (typeof window === 'undefined') return;

  try {
    const rawFavs = localStorage.getItem(STORAGE_FAVORITES_KEY);
    if (rawFavs) {
      favoriteSymbols = JSON.parse(rawFavs);
    }
  } catch {}

  stockAdminConfig = loadLocalStockAdminConfig();

  // Migrate any legacy locked stock prices into stockAdminConfig overrides smoothly
  try {
    const rawPrices = localStorage.getItem(STORAGE_CUSTOM_PRICES_KEY);
    if (rawPrices) {
      const overrides: Record<string, { priceUsd: number; change24h: number }> = JSON.parse(rawPrices);
      Object.entries(overrides).forEach(([sym, val]) => {
        const upper = sym.toUpperCase();
        if (isTokenPriceLocked(upper) && !stockAdminConfig.overrides[upper] && val?.priceUsd > 0) {
          stockAdminConfig.overrides[upper] = {
            symbol: upper,
            mode: 'locked',
            manualPriceUsd: val.priceUsd,
            change24h: val.change24h || 0
          };
        }
      });
    }
  } catch {}

  rebuildStocksFromConfig(false);

  // Fetch live current Global + IDX market prices immediately and start real-time sync loop
  void syncStocksFromMarketApi(true);
  startLiveTicker();
}

let tickerStarted = false;
function startLiveTicker() {
  if (tickerStarted || typeof window === 'undefined') return;
  tickerStarted = true;

  // Poll live Global + IDX market quotes every 15 seconds so unlocked prices stay aligned to market
  setInterval(() => {
    if (stockAdminConfig.globalAutoSyncEnabled) {
      void syncStocksFromMarketApi(true);
    }
  }, 15_000);

  // Re-sync immediately when mobile/browser resumes foreground or network reconnects
  window.addEventListener('online', () => {
    if (stockAdminConfig.globalAutoSyncEnabled) {
      void syncStocksFromMarketApi(true);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && stockAdminConfig.globalAutoSyncEnabled) {
      void syncStocksFromMarketApi(true);
    }
  });
}

export function getAllStocks(): StockAsset[] {
  return allMergedStocks.filter((s) => !stockAdminConfig.overrides[s.symbol.toUpperCase()]?.hidden);
}

export function getAllStocksForAdmin(): StockAsset[] {
  return allMergedStocks;
}

export function getStockBySymbol(symbol: string): StockAsset | undefined {
  const sym = (symbol || '').toUpperCase().trim();
  return allMergedStocks.find(s => s.symbol.toUpperCase() === sym);
}

export function getStockQuoteSyncedAt(symbol: string): number {
  const sym = (symbol || '').toUpperCase().trim();
  return liveSyncedStockTimestamps[sym] || 0;
}

export function isStockFavorite(symbol: string): boolean {
  const sym = (symbol || '').toUpperCase().trim();
  return favoriteSymbols.includes(sym);
}

export function toggleStockFavorite(symbol: string): boolean {
  const sym = (symbol || '').toUpperCase().trim();
  let next: string[];
  let isFav = false;
  if (favoriteSymbols.includes(sym)) {
    next = favoriteSymbols.filter(s => s !== sym);
    isFav = false;
  } else {
    next = [...favoriteSymbols, sym];
    isFav = true;
  }
  favoriteSymbols = next;
  try {
    localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('stocks-favorites-updated', { detail: next }));
  } catch {}
  return isFav;
}

export function updateStockPrice(symbol: string, newPrice: number, change24h?: number) {
  const sym = (symbol || '').toUpperCase().trim();
  if (!sym || !Number.isFinite(newPrice) || newPrice <= 0) return;

  const existing = getStockBySymbol(sym);
  const c = change24h !== undefined ? change24h : (existing?.change24h || 0);
  const effectiveRate = getStockMarketUsdIdrRate();

  const nextConfig: StockMarketAdminConfig = {
    ...stockAdminConfig,
    updatedAt: Date.now(),
    overrides: {
      ...stockAdminConfig.overrides,
      [sym]: {
        ...(stockAdminConfig.overrides[sym] || { symbol: sym }),
        symbol: sym,
        mode: 'locked',
        manualPriceUsd: roundStockPrice(newPrice),
        ...(existing?.region === 'indonesia' ? { manualPriceIdr: Math.max(1, Math.round(newPrice * effectiveRate)) } : {}),
        change24h: c,
        updatedAt: Date.now()
      }
    }
  };

  applyStockMarketAdminConfig(nextConfig, { saveLocal: true, resyncLive: false });
}

export function buildUpdatedStockModeConfig(
  symbol: string,
  mode: 'live' | 'locked',
  manualInput?: { priceUsd?: number; priceIdr?: number; change24h?: number }
): StockMarketAdminConfig {
  const sym = (symbol || '').toUpperCase().trim();
  const current = getStockBySymbol(sym);
  const effectiveRate = getStockMarketUsdIdrRate();
  const prevOv = stockAdminConfig.overrides[sym] || { symbol: sym, mode: 'live' as const };

  let nextOv: StockOverrideControl = {
    ...prevOv,
    symbol: sym,
    mode,
    updatedAt: Date.now()
  };

  if (mode === 'locked') {
    let usdVal = manualInput?.priceUsd && manualInput.priceUsd > 0 ? manualInput.priceUsd : (current?.priceUsd || 10);
    let idrVal = manualInput?.priceIdr && manualInput.priceIdr > 0 ? manualInput.priceIdr : current?.priceIdr;

    if (current?.region === 'indonesia' && manualInput?.priceIdr && manualInput.priceIdr > 0) {
      idrVal = Math.round(manualInput.priceIdr);
      usdVal = roundStockPrice(idrVal / effectiveRate);
    } else if (manualInput?.priceUsd && manualInput.priceUsd > 0) {
      usdVal = roundStockPrice(manualInput.priceUsd);
      if (current?.region === 'indonesia') {
        idrVal = Math.max(1, Math.round(usdVal * effectiveRate));
      }
    }

    nextOv = {
      ...nextOv,
      manualPriceUsd: usdVal,
      ...(idrVal ? { manualPriceIdr: idrVal } : {}),
      change24h: manualInput?.change24h !== undefined ? Number(manualInput.change24h.toFixed(2)) : (current?.change24h || 0)
    };
  } else {
    // Switching back to LIVE Global/IDX market
    delete nextOv.manualPriceUsd;
    delete nextOv.manualPriceIdr;
    delete nextOv.change24h;
  }

  return {
    ...stockAdminConfig,
    updatedAt: Date.now(),
    overrides: {
      ...stockAdminConfig.overrides,
      [sym]: nextOv
    }
  };
}

export interface StockChartPreviewCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockLookupCandidate {
  symbol: string;
  yahooSymbol: string;
  exchange: string;
  region: 'global' | 'indonesia';
  name: string;
  fullName: string;
  category: 'stock' | 'etf' | 'commodity';
  currency: 'USD' | 'IDR';
  priceUsd: number;
  priceIdr: number;
  change24h: number;
  volumeRawUsd?: number;
  volume24h?: string;
  marketCap?: string;
  tvSlug?: string;
  logoUrl?: string;
}

export interface StockLookupDetail extends StockLookupCandidate {
  changeUsd: number;
  high24h: number;
  low24h: number;
  week52High: number;
  week52Low: number;
  sharesOutstanding?: string;
  peRatio?: number;
  eps?: number;
  dividendYield?: string;
  beta?: number;
  candles: StockChartPreviewCandle[];
}

export function isValidSafeLogoUrl(rawUrl: string): boolean {
  const val = String(rawUrl || '').trim();
  if (!val) return true;
  if (val.startsWith('/api/stock-logo/')) return true;
  if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.test(val)) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function lookupStocksFromMarket(
  query: string,
  region: 'all' | 'global' | 'indonesia' = 'all'
): Promise<{
  candidates: StockLookupCandidate[];
  usdIdrRate: number;
  otherRegionHint?: 'global' | 'indonesia';
  otherRegionCount?: number;
}> {
  const q = String(query || '').trim().slice(0, 48);
  const currentFx = getStockMarketUsdIdrRate();
  if (!q) return { candidates: [], usdIdrRate: currentFx };

  if (isServerRpcProxyAvailable()) {
    try {
      const url = `/api/stocks/lookup?q=${encodeURIComponent(q)}&region=${encodeURIComponent(region)}`;
      const res = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000)
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.candidates)) {
          if (typeof data.usdIdrRate === 'number' && data.usdIdrRate > 1000) {
            liveUsdIdrRate = data.usdIdrRate;
          }
          if (data.candidates.length > 0 || data.otherRegionHint) {
            return {
              candidates: data.candidates,
              usdIdrRate: typeof data.usdIdrRate === 'number' && data.usdIdrRate > 1000 ? data.usdIdrRate : currentFx,
              ...(data.otherRegionHint === 'global' || data.otherRegionHint === 'indonesia'
                ? { otherRegionHint: data.otherRegionHint, otherRegionCount: Number(data.otherRegionCount || 0) }
                : {})
            };
          }
        }
      }
    } catch {
      // Fallback to direct client TradingView scanner search below
    }
  }

  // Client-side fallback using TradingView regional scanners (works on offline proxy / IDwebhost / Android APK)
  try {
    const qUpper = q.toUpperCase().replace(/\s+/g, ' ').trim();
    const qCompact = qUpper.replace(/\s+/g, '');
    const cleanQ = qUpper.replace(/\.JK$/i, '').replace(/^\^/, '').trim();
    const safeMatch = cleanQ.replace(/[^A-Z0-9 .&'-]/g, '').trim().slice(0, 32);
    const clientAliases: Array<StockLookupCandidate & { aliases: string[]; tvTicker: string }> = [
      {
        aliases: ['IHSG', 'JKSE', '^JKSE', 'COMPOSITE', 'IDX COMPOSITE', 'JCI'],
        symbol: 'IHSG', yahooSymbol: '^JKSE', exchange: 'IDX', region: 'indonesia',
        name: 'IHSG', fullName: 'Indeks Harga Saham Gabungan (IDX Composite)',
        category: 'stock', currency: 'IDR', priceUsd: 0, priceIdr: 0, change24h: 0,
        tvSlug: 'indices/jakarta-composite-index', tvTicker: 'IDX:COMPOSITE',
        logoUrl: buildTradingViewLogoUrl('indices/jakarta-composite-index')
      },
      {
        aliases: ['LQ45', '^JKLQ45'],
        symbol: 'LQ45', yahooSymbol: '^JKLQ45', exchange: 'IDX', region: 'indonesia',
        name: 'IDX LQ45', fullName: 'Indeks Saham LQ45 (IDX)',
        category: 'stock', currency: 'IDR', priceUsd: 0, priceIdr: 0, change24h: 0,
        tvTicker: 'IDX:LQ45'
      },
      {
        aliases: ['SPX', 'SP500', 'S&P500', 'S&P 500', '^GSPC'],
        symbol: 'SPX', yahooSymbol: '^GSPC', exchange: 'SP', region: 'global',
        name: 'S&P 500', fullName: 'S&P 500 Index',
        category: 'etf', currency: 'USD', priceUsd: 0, priceIdr: 0, change24h: 0,
        tvSlug: 'indices/s-and-p-500', tvTicker: 'SP:SPX',
        logoUrl: buildTradingViewLogoUrl('indices/s-and-p-500')
      },
      {
        aliases: ['IXIC', 'NASDAQ', 'NDX', '^IXIC'],
        symbol: 'IXIC', yahooSymbol: '^IXIC', exchange: 'NASDAQ', region: 'global',
        name: 'NASDAQ Composite', fullName: 'NASDAQ Composite Index',
        category: 'etf', currency: 'USD', priceUsd: 0, priceIdr: 0, change24h: 0,
        tvSlug: 'indices/nasdaq-composite', tvTicker: 'NASDAQ:IXIC',
        logoUrl: buildTradingViewLogoUrl('indices/nasdaq-composite')
      },
      {
        aliases: ['DJI', 'DOW', 'DOWJONES', 'DOW JONES', '^DJI'],
        symbol: 'DJI', yahooSymbol: '^DJI', exchange: 'NYSE', region: 'global',
        name: 'Dow Jones', fullName: 'Dow Jones Industrial Average',
        category: 'etf', currency: 'USD', priceUsd: 0, priceIdr: 0, change24h: 0,
        tvSlug: 'indices/dow-30', tvTicker: 'DJ:DJI',
        logoUrl: buildTradingViewLogoUrl('indices/dow-30')
      }
    ];

    const scanCols = ['name', 'description', 'close', 'change', 'volume', 'logoid', 'currency', 'market_cap_basic', 'Value.Traded', 'type', 'exchange'];
    const isTickerLike = /^[A-Z0-9._-]{1,10}$/.test(cleanQ);
    const exactTickers = isTickerLike
      ? [
          ...(region === 'all' || region === 'indonesia' ? [`IDX:${cleanQ}`] : []),
          `NASDAQ:${cleanQ}`, `NYSE:${cleanQ}`, `AMEX:${cleanQ}`, `ARCA:${cleanQ}`, `CBOE:${cleanQ}`
        ]
      : [];

    const scanMarket = (market: 'indonesia' | 'america', limit: number) =>
      safeMatch
        ? fetch(`https://scanner.tradingview.com/${market}/scan`, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({
              filter: [{ left: 'name,description', operation: 'match', right: safeMatch }],
              options: { lang: 'en' },
              range: [0, limit],
              sort: { sortBy: 'Value.Traded', sortOrder: 'desc' },
              columns: scanCols
            }),
            signal: AbortSignal.timeout(5500)
          }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
        : Promise.resolve(null);

    const [fxRate, idxScan, usScan, exactScan] = await Promise.all([
      fetchLiveUsdIdrRateClient(),
      scanMarket('indonesia', region === 'global' ? 5 : 14),
      scanMarket('america', region === 'indonesia' ? 5 : 14),
      exactTickers.length > 0
        ? fetch('https://scanner.tradingview.com/global/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ symbols: { tickers: exactTickers }, columns: scanCols }),
            signal: AbortSignal.timeout(5500)
          }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
        : Promise.resolve(null)
    ]);

    const allowedGlobal = new Set(['NASDAQ', 'NYSE', 'AMEX', 'ARCA', 'BATS', 'CBOE', 'NYSEARCA', 'NYSEMKT', 'OTC', 'SP', 'DJ']);
    const list: StockLookupCandidate[] = [];
    const seen = new Set<string>();
    let otherCount = 0;

    for (const al of clientAliases) {
      if (al.aliases.some((a) => a === qUpper || a.replace(/\s+/g, '') === qCompact)) {
        if (region === 'all' || al.region === region) {
          seen.add(`${al.region === 'indonesia' ? 'ID' : 'GL'}:${al.symbol}`);
          const { aliases: _a, tvTicker: _t, ...rest } = al;
          list.push(rest);
        } else {
          otherCount++;
        }
      }
    }

    const formatIdrCompact = (val: number) =>
      val >= 1e12 ? `Rp${(val / 1e12).toFixed(2)}T` : val >= 1e9 ? `Rp${(val / 1e9).toFixed(1)}M` : `Rp${(val / 1e6).toFixed(1)}Jt`;

    const ingestRows = (scanJson: any, isNativeIdr: boolean) => {
      for (const row of scanJson?.data || []) {
        const fullSym = String(row?.s || '').toUpperCase();
        const d = Array.isArray(row?.d) ? row.d : [];
        if (!fullSym || d.length < 3) continue;
        const [exPart, symPart] = fullSym.includes(':') ? fullSym.split(':') : ['', fullSym];
        const sym = String(d[0] || symPart || '').toUpperCase().replace(/[^A-Z0-9._-]/g, '').trim();
        const ex = String(d[10] || exPart || '').toUpperCase().trim();
        const t = String(d[9] || '').toLowerCase();
        if (!sym || sym.length > 12 || ['crypto', 'forex', 'bond', 'cfd'].includes(t)) continue;
        const isIndo = ex === 'IDX' || exPart === 'IDX' || isNativeIdr || String(d[6] || '').toUpperCase() === 'IDR';
        if (isIndo && (t.includes('warrant') || /^[A-Z]{4}[A-Z0-9]{4,}$/.test(sym))) continue;
        if (!isIndo && !allowedGlobal.has(ex)) continue;
        if (region !== 'all' && ((region === 'indonesia' && !isIndo) || (region === 'global' && isIndo))) {
          otherCount++;
          continue;
        }
        const key = `${isIndo ? 'ID' : 'GL'}:${sym}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const fullName = String(d[1] || sym).trim();
        const cleanName = fullName
          .replace(/\b(Tbk\.?|PT\.?|Inc\.?|Corp\.?|Corporation|Ltd\.?|Limited|PLC|N\.V\.?|S\.A\.?|Class\s+[A-Z])\b/gi, '')
          .replace(/[\s,.\-–—]+$/g, '')
          .replace(/^[\s,.\-–—]+/g, '')
          .replace(/\s{2,}/g, ' ')
          .trim() || fullName;

        const closeNative = Number(d[2] || 0);
        const priceUsdRaw = closeNative > 0 ? (isIndo ? closeNative / fxRate : closeNative) : 0;
        const priceUsd = roundStockPrice(priceUsdRaw);
        const priceIdr = isIndo ? Math.round(closeNative) : Math.round(priceUsdRaw * fxRate);
        const change24h = Number.isFinite(Number(d[3])) ? Number(Number(d[3]).toFixed(2)) : 0;
        const rawVt = Number(d[8] || 0);
        const volUsd = rawVt > 0 ? (isNativeIdr ? rawVt / fxRate : rawVt) : Number(d[4] || 0) * priceUsdRaw;
        const volIdr = isNativeIdr && rawVt > 0 ? rawVt : volUsd * fxRate;
        const rawMc = Number(d[7] || 0);
        const mcUsd = rawMc > 0 ? (isNativeIdr ? rawMc / fxRate : rawMc) : 0;
        const mcVal = isIndo ? mcUsd * fxRate : mcUsd;
        const tvSlug = typeof d[5] === 'string' ? d[5].trim() : '';

        list.push({
          symbol: sym === 'COMPOSITE' && isIndo ? 'IHSG' : sym,
          yahooSymbol: sym === 'COMPOSITE' && isIndo ? '^JKSE' : (isIndo ? `${sym}.JK` : sym),
          exchange: isIndo ? 'IDX' : ex,
          region: isIndo ? 'indonesia' : 'global',
          name: cleanName,
          fullName,
          category: t.includes('etf') || t.includes('fund') ? 'etf' : 'stock',
          currency: isIndo ? 'IDR' : 'USD',
          priceUsd,
          priceIdr,
          change24h,
          volumeRawUsd: volUsd > 0 ? Math.round(volUsd) : undefined,
          volume24h: volUsd > 0 ? (isIndo ? formatIdrCompact(volIdr) : formatCompactVolumeUsd(volUsd)) : undefined,
          marketCap: mcVal > 0
            ? (isIndo
                ? (mcVal >= 1e12 ? `Rp${(mcVal / 1e12).toFixed(1)}T` : `Rp${(mcVal / 1e9).toFixed(1)}M`)
                : (mcVal >= 1e12 ? `$${(mcVal / 1e12).toFixed(2)}T` : `$${(mcVal / 1e9).toFixed(2)}B`))
            : undefined,
          ...(tvSlug ? { tvSlug, logoUrl: buildTradingViewLogoUrl(tvSlug) } : {})
        });
      }
    };

    ingestRows(exactScan, false);
    ingestRows(idxScan, true);
    ingestRows(usScan, false);

    // Exact match first, then highest volume
    list.sort((a, b) => {
      const aExact = a.symbol === cleanQ ? 1 : 0;
      const bExact = b.symbol === cleanQ ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return (b.volumeRawUsd || 0) - (a.volumeRawUsd || 0);
    });

    const finalList = list.slice(0, 12);
    if (finalList.length === 0) {
      return {
        candidates: [],
        usdIdrRate: fxRate,
        ...(otherCount > 0 && region !== 'all'
          ? { otherRegionHint: region === 'indonesia' ? 'global' : 'indonesia', otherRegionCount: otherCount }
          : {})
      };
    }
    return { candidates: finalList, usdIdrRate: fxRate };
  } catch {
    return { candidates: [], usdIdrRate: currentFx };
  }
}

export async function fetchStockLookupDetail(
  candidate: Pick<StockLookupCandidate, 'symbol' | 'yahooSymbol' | 'region' | 'exchange' | 'tvSlug' | 'name' | 'fullName' | 'category' | 'priceUsd' | 'priceIdr' | 'change24h' | 'volumeRawUsd' | 'volume24h' | 'marketCap' | 'logoUrl'>
): Promise<StockLookupDetail | null> {
  if (isServerRpcProxyAvailable()) {
    try {
      const qs = new URLSearchParams({
        detail: '1',
        symbol: candidate.symbol,
        yahooSymbol: candidate.yahooSymbol,
        region: candidate.region,
        exchange: candidate.exchange,
        ...(candidate.tvSlug ? { tvSlug: candidate.tvSlug } : {})
      });
      const res = await fetch(`/api/stocks/lookup?${qs.toString()}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(15000)
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data?.success && data?.detail) {
          if (typeof data.usdIdrRate === 'number' && data.usdIdrRate > 1000) {
            liveUsdIdrRate = data.usdIdrRate;
          }
          if (data.detail.tvSlug) {
            cacheResolvedStockLogo(data.detail.symbol, data.detail.tvSlug, true);
          } else if (data.detail.logoUrl && isValidSafeLogoUrl(data.detail.logoUrl)) {
            cacheResolvedStockLogo(data.detail.symbol, data.detail.logoUrl, false);
          }
          return data.detail as StockLookupDetail;
        }
      }
    } catch {
      // Fallback below
    }
  }

  // Fallback object if offline/proxy unreachable
  const fx = getStockMarketUsdIdrRate();
  const isIndo = candidate.region === 'indonesia';
  const priceUsd = candidate.priceUsd > 0 ? candidate.priceUsd : (candidate.priceIdr > 0 ? roundStockPrice(candidate.priceIdr / fx) : 0);
  const priceIdr = isIndo ? (candidate.priceIdr || Math.round(priceUsd * fx)) : Math.round(priceUsd * fx);
  if (priceUsd <= 0 && priceIdr <= 0) return null;
  return {
    ...candidate,
    currency: isIndo ? 'IDR' : 'USD',
    priceUsd,
    priceIdr,
    changeUsd: Number(((priceUsd * (candidate.change24h || 0)) / 100).toFixed(priceUsd < 1 ? 4 : 2)),
    high24h: roundStockPrice(priceUsd * 1.02),
    low24h: roundStockPrice(priceUsd * 0.98),
    week52High: roundStockPrice(priceUsd * 1.25),
    week52Low: roundStockPrice(priceUsd * 0.75),
    candles: []
  };
}

export async function fetchStockChartPreview(
  symbol: string,
  yahooSymbol: string,
  region: 'global' | 'indonesia',
  timeframe: '1m' | '15m' | '1H' | '4H' | '1D' | '1W' = '1D'
): Promise<StockChartPreviewCandle[]> {
  const configuredBase = getConfiguredBackendUrl();
  const baseUrl = configuredBase ? configuredBase.replace(/\/+$/, '') : (isServerRpcProxyAvailable() ? '' : null);
  if (baseUrl === null) return [];
  try {
    const qs = new URLSearchParams({
      timeframe,
      yahooSymbol,
      region
    });
    const res = await fetch(`${baseUrl}/api/stocks/chart/${encodeURIComponent(symbol)}?${qs.toString()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(7000)
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      if (data?.success && Array.isArray(data.candles)) {
        return data.candles
          .map((c: any) => ({
            time: Number(c.time),
            open: Number(c.open),
            high: Number(c.high),
            low: Number(c.low),
            close: Number(c.close),
            volume: Number(c.volume || 0)
          }))
          .filter((c: StockChartPreviewCandle) => Number.isFinite(c.close) && c.close > 0);
      }
    }
  } catch {}
  return [];
}
