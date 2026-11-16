import { StockAsset } from '../types';
import { isTokenPriceLocked } from './liveMarket';

const STORAGE_FAVORITES_KEY = 'baserocky_stock_favorites_v1';
const STORAGE_CUSTOM_PRICES_KEY = 'baserocky_stock_prices_v1';

export const INITIAL_STOCKS: StockAsset[] = [
  {
    symbol: 'QQQ',
    name: 'QQQ - Invesco',
    fullName: 'Invesco QQQ Trust Series 1',
    category: 'etf',
    priceUsd: 660.71,
    change24h: 0.63,
    changeUsd: 4.14,
    volume24h: '$46.38B',
    volumeRawUsd: 46380000000,
    high24h: 661.98,
    low24h: 650.39,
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
    priceUsd: 740.05,
    change24h: 0.55,
    changeUsd: 4.05,
    volume24h: '$42.79B',
    volumeRawUsd: 42790000000,
    high24h: 742.30,
    low24h: 736.10,
    week52High: 752.40,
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
    priceUsd: 180.50,
    change24h: -3.38,
    changeUsd: -6.31,
    volume24h: '$33.63B',
    volumeRawUsd: 33630000000,
    high24h: 187.20,
    low24h: 178.90,
    week52High: 210.40,
    week52Low: 98.50,
    marketCap: '$4.42T',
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
    priceUsd: 695.68,
    change24h: 0.94,
    changeUsd: 6.48,
    volume24h: '$30.97B',
    volumeRawUsd: 30970000000,
    high24h: 698.40,
    low24h: 684.20,
    week52High: 720.00,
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
    priceUsd: 456.71,
    change24h: 2.31,
    changeUsd: 10.31,
    volume24h: '$20.54B',
    volumeRawUsd: 20540000000,
    high24h: 462.10,
    low24h: 442.80,
    week52High: 485.00,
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
    priceUsd: 137.80,
    change24h: 2.37,
    changeUsd: 3.19,
    volume24h: '$15.5B',
    volumeRawUsd: 15500000000,
    high24h: 141.20,
    low24h: 132.60,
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
    priceUsd: 344.78,
    change24h: 0.40,
    changeUsd: 1.37,
    volume24h: '$15.2B',
    volumeRawUsd: 15200000000,
    high24h: 347.50,
    low24h: 342.10,
    week52High: 360.00,
    week52Low: 220.00,
    marketCap: '$5.20T',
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
    priceUsd: 839.71,
    change24h: 1.85,
    changeUsd: 15.25,
    volume24h: '$12.8B',
    volumeRawUsd: 12800000000,
    high24h: 846.00,
    low24h: 822.00,
    week52High: 890.00,
    week52Low: 510.00,
    marketCap: '$128.40B',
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
    priceUsd: 298.50,
    change24h: 3.85,
    changeUsd: 11.07,
    volume24h: '$28.4B',
    volumeRawUsd: 28400000000,
    high24h: 304.20,
    low24h: 286.00,
    week52High: 358.00,
    week52Low: 138.00,
    marketCap: '$955.00B',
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
    priceUsd: 448.20,
    change24h: 1.15,
    changeUsd: 5.10,
    volume24h: '$19.2B',
    volumeRawUsd: 19200000000,
    high24h: 452.00,
    low24h: 441.50,
    week52High: 468.00,
    week52Low: 385.00,
    marketCap: '$3.33T',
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
    priceUsd: 186.40,
    change24h: 0.82,
    changeUsd: 1.52,
    volume24h: '$16.8B',
    volumeRawUsd: 16800000000,
    high24h: 188.50,
    low24h: 184.20,
    week52High: 198.00,
    week52Low: 130.00,
    marketCap: '$2.31T',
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
    priceUsd: 212.10,
    change24h: 1.44,
    changeUsd: 3.01,
    volume24h: '$21.5B',
    volumeRawUsd: 21500000000,
    high24h: 215.00,
    low24h: 208.50,
    week52High: 220.00,
    week52Low: 155.00,
    marketCap: '$2.22T',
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
    priceUsd: 615.30,
    change24h: 2.18,
    changeUsd: 13.13,
    volume24h: '$18.9B',
    volumeRawUsd: 18900000000,
    high24h: 624.00,
    low24h: 602.00,
    week52High: 640.00,
    week52Low: 390.00,
    marketCap: '$1.56T',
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
    priceUsd: 274.60,
    change24h: 5.20,
    changeUsd: 13.57,
    volume24h: '$14.1B',
    volumeRawUsd: 14100000000,
    high24h: 285.00,
    low24h: 258.00,
    week52High: 340.00,
    week52Low: 140.00,
    marketCap: '$68.50B',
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
    priceUsd: 248.50,
    change24h: 0.45,
    changeUsd: 1.11,
    volume24h: '$12.3B',
    volumeRawUsd: 12300000000,
    high24h: 250.20,
    low24h: 246.80,
    week52High: 265.00,
    week52Low: 185.00,
    marketCap: '$72.40B',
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
    priceUsd: 31.80,
    change24h: 1.12,
    changeUsd: 0.35,
    volume24h: '$8.6B',
    volumeRawUsd: 8600000000,
    high24h: 32.40,
    low24h: 31.20,
    week52High: 34.50,
    week52Low: 21.50,
    marketCap: '$16.80B',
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
    priceUsd: 74.20,
    change24h: -0.85,
    changeUsd: -0.63,
    volume24h: '$6.4B',
    volumeRawUsd: 6400000000,
    high24h: 75.80,
    low24h: 73.40,
    week52High: 88.00,
    week52Low: 64.00,
    marketCap: '$1.85B',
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
    priceUsd: 92.40,
    change24h: 0.22,
    changeUsd: 0.20,
    volume24h: '$9.8B',
    volumeRawUsd: 9800000000,
    high24h: 93.10,
    low24h: 91.80,
    week52High: 101.50,
    week52Low: 86.40,
    marketCap: '$58.10B',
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
    priceUsd: 0.6147,
    priceIdr: 10050,
    change24h: 1.25,
    changeUsd: 0.0076,
    volume24h: '$98.4M',
    volumeRawUsd: 98400000,
    high24h: 0.6208,
    low24h: 0.6086,
    week52High: 0.6697,
    week52Low: 0.5260,
    marketCap: '$76.10B',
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
    priceUsd: 0.2740,
    priceIdr: 4480,
    change24h: 0.90,
    changeUsd: 0.0024,
    volume24h: '$112.6M',
    volumeRawUsd: 112600000,
    high24h: 0.2783,
    low24h: 0.2703,
    week52High: 0.3945,
    week52Low: 0.2446,
    marketCap: '$41.52B',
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
    priceUsd: 0.3930,
    priceIdr: 6425,
    change24h: 1.58,
    changeUsd: 0.0061,
    volume24h: '$89.2M',
    volumeRawUsd: 89200000,
    high24h: 0.3976,
    low24h: 0.3869,
    week52High: 0.4587,
    week52Low: 0.3425,
    marketCap: '$36.68B',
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
    priceUsd: 0.3028,
    priceIdr: 4950,
    change24h: -0.60,
    changeUsd: -0.0018,
    volume24h: '$44.8M',
    volumeRawUsd: 44800000,
    high24h: 0.3076,
    low24h: 0.2997,
    week52High: 0.3823,
    week52Low: 0.2661,
    marketCap: '$11.29B',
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
    priceUsd: 0.5780,
    priceIdr: 9450,
    change24h: 2.72,
    changeUsd: 0.0153,
    volume24h: '$64.3M',
    volumeRawUsd: 64300000,
    high24h: 0.5872,
    low24h: 0.5627,
    week52High: 0.7737,
    week52Low: 0.4159,
    marketCap: '$41.91B',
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
    priceUsd: 0.4434,
    priceIdr: 7250,
    change24h: 3.15,
    changeUsd: 0.0135,
    volume24h: '$57.9M',
    volumeRawUsd: 57900000,
    high24h: 0.4526,
    low24h: 0.4297,
    week52High: 0.7492,
    week52Low: 0.2997,
    marketCap: '$59.32B',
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
    priceUsd: 0.1737,
    priceIdr: 2840,
    change24h: 0.71,
    changeUsd: 0.0012,
    volume24h: '$52.1M',
    volumeRawUsd: 52100000,
    high24h: 0.1761,
    low24h: 0.1713,
    week52High: 0.2477,
    week52Low: 0.1560,
    marketCap: '$17.21B',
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
    priceUsd: 0.3135,
    priceIdr: 5125,
    change24h: 1.48,
    changeUsd: 0.0046,
    volume24h: '$39.5M',
    volumeRawUsd: 39500000,
    high24h: 0.3180,
    low24h: 0.3089,
    week52High: 0.3609,
    week52Low: 0.2615,
    marketCap: '$12.69B',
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
    priceUsd: 0.0045,
    priceIdr: 74,
    change24h: 2.78,
    changeUsd: 0.0001,
    volume24h: '$41.2M',
    volumeRawUsd: 41200000,
    high24h: 0.0047,
    low24h: 0.0043,
    week52High: 0.0058,
    week52Low: 0.0031,
    marketCap: '$5.41B',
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
    priceUsd: 0.1810,
    priceIdr: 2960,
    change24h: 1.72,
    changeUsd: 0.0031,
    volume24h: '$31.4M',
    volumeRawUsd: 31400000,
    high24h: 0.1847,
    low24h: 0.1774,
    week52High: 0.2018,
    week52Low: 0.1254,
    marketCap: '$8.35B',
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
    priceUsd: 0.1480,
    priceIdr: 2420,
    change24h: 1.92,
    changeUsd: 0.0028,
    volume24h: '$36.8M',
    volumeRawUsd: 36800000,
    high24h: 0.1517,
    low24h: 0.1443,
    week52High: 0.2569,
    week52Low: 0.1284,
    marketCap: '$4.55B',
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
    priceUsd: 0.0969,
    priceIdr: 1585,
    change24h: 2.26,
    changeUsd: 0.0021,
    volume24h: '$28.7M',
    volumeRawUsd: 28700000,
    high24h: 0.0994,
    low24h: 0.0945,
    week52High: 0.1162,
    week52Low: 0.0765,
    marketCap: '$2.33B',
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
    priceUsd: 0.7248,
    priceIdr: 11850,
    change24h: 0.42,
    changeUsd: 0.0030,
    volume24h: '$18.9M',
    volumeRawUsd: 18900000,
    high24h: 0.7324,
    low24h: 0.7187,
    week52High: 0.7890,
    week52Low: 0.6116,
    marketCap: '$8.45B',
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
    priceUsd: 0.4679,
    priceIdr: 7650,
    change24h: -0.32,
    changeUsd: -0.0015,
    volume24h: '$15.2M',
    volumeRawUsd: 15200000,
    high24h: 0.4740,
    low24h: 0.4648,
    week52High: 0.4985,
    week52Low: 0.3609,
    marketCap: '$4.11B',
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
    priceUsd: 0.1128,
    priceIdr: 1845,
    change24h: -1.07,
    changeUsd: -0.0012,
    volume24h: '$19.4M',
    volumeRawUsd: 19400000,
    high24h: 0.1156,
    low24h: 0.1113,
    week52High: 0.1957,
    week52Low: 0.1009,
    marketCap: '$4.30B',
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
    priceUsd: 0.0911,
    priceIdr: 1490,
    change24h: 0.68,
    changeUsd: 0.0006,
    volume24h: '$14.6M',
    volumeRawUsd: 14600000,
    high24h: 0.0924,
    low24h: 0.0899,
    week52High: 0.1131,
    week52Low: 0.0795,
    marketCap: '$4.27B',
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

function roundStockPrice(price: number): number {
  if (price >= 1) return Number(price.toFixed(2));
  return Number(Math.max(0.0001, price).toFixed(4));
}

// In-memory stock state with local storage cache
let liveStocks: StockAsset[] = [...INITIAL_STOCKS];
let favoriteSymbols: string[] = ['QQQ', 'SPY', 'NVDA', 'AAPL', 'BBCA', 'BBRI'];

export function initStockMarketService() {
  if (typeof window === 'undefined') return;

  try {
    const rawFavs = localStorage.getItem(STORAGE_FAVORITES_KEY);
    if (rawFavs) {
      favoriteSymbols = JSON.parse(rawFavs);
    }
  } catch {}

  try {
    const rawPrices = localStorage.getItem(STORAGE_CUSTOM_PRICES_KEY);
    if (rawPrices) {
      const overrides: Record<string, { priceUsd: number; change24h: number }> = JSON.parse(rawPrices);
      liveStocks = liveStocks.map(s => {
        if (overrides[s.symbol]) {
          const p = overrides[s.symbol].priceUsd;
          const c = overrides[s.symbol].change24h;
          const nextIdr = s.region === 'indonesia' ? Math.max(1, Math.round(p * 16350)) : s.priceIdr;
          return {
            ...s,
            priceUsd: p,
            priceIdr: nextIdr,
            change24h: c,
            changeUsd: Number((p * (c / 100)).toFixed(p < 1 ? 4 : 2))
          };
        }
        return s;
      });
    }
  } catch {}

  // Start background auto-ticker: simulates continuous live market matching
  startLiveTicker();
}

let tickerStarted = false;
function startLiveTicker() {
  if (tickerStarted || typeof window === 'undefined') return;
  tickerStarted = true;

  setInterval(() => {
    // Pick 3-5 random stocks to gently tick
    const count = Math.floor(Math.random() * 4) + 3;
    const updated = [...liveStocks];

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * updated.length);
      const stock = updated[idx];
      if (isTokenPriceLocked(stock.symbol)) continue;
      // Subtle micro-tick: -0.08% to +0.08%
      const deltaPercent = (Math.random() * 0.16 - 0.08);
      const rawNewPrice = Math.max(0.0001, stock.priceUsd * (1 + deltaPercent / 100));
      const newPrice = roundStockPrice(rawNewPrice);
      const newChange = Number((stock.change24h + deltaPercent * 0.35).toFixed(2));
      const newChangeUsd = Number((newPrice * (newChange / 100)).toFixed(newPrice < 1 ? 4 : 2));
      const newHigh = Math.max(stock.high24h, newPrice);
      const newLow = Math.min(stock.low24h, newPrice);
      const newPriceIdr = stock.region === 'indonesia' ? Math.max(1, Math.round(rawNewPrice * 16350)) : stock.priceIdr;

      updated[idx] = {
        ...stock,
        priceUsd: newPrice,
        priceIdr: newPriceIdr,
        change24h: newChange,
        changeUsd: newChangeUsd,
        high24h: newHigh,
        low24h: newLow
      };
    }

    liveStocks = updated;
    window.dispatchEvent(new CustomEvent('stocks-updated', { detail: liveStocks }));
  }, 3200);
}

export function getAllStocks(): StockAsset[] {
  return liveStocks;
}

export function getStockBySymbol(symbol: string): StockAsset | undefined {
  const sym = (symbol || '').toUpperCase().trim();
  return liveStocks.find(s => s.symbol.toUpperCase() === sym);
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
  liveStocks = liveStocks.map(s => {
    if (s.symbol.toUpperCase() === sym) {
      const c = change24h !== undefined ? change24h : s.change24h;
      return {
        ...s,
        priceUsd: newPrice,
        priceIdr: s.region === 'indonesia' ? Math.max(1, Math.round(newPrice * 16350)) : s.priceIdr,
        change24h: c,
        changeUsd: Number((newPrice * (c / 100)).toFixed(newPrice < 1 ? 4 : 2)),
        high24h: Math.max(s.high24h, newPrice),
        low24h: Math.min(s.low24h, newPrice)
      };
    }
    return s;
  });

  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_PRICES_KEY);
    const overrides = raw ? JSON.parse(raw) : {};
    overrides[sym] = {
      priceUsd: newPrice,
      change24h: change24h || 0
    };
    localStorage.setItem(STORAGE_CUSTOM_PRICES_KEY, JSON.stringify(overrides));
  } catch {}

  window.dispatchEvent(new CustomEvent('stocks-updated', { detail: liveStocks }));
}
