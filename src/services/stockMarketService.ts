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
  }
];

// In-memory stock state with local storage cache
let liveStocks: StockAsset[] = [...INITIAL_STOCKS];
let favoriteSymbols: string[] = ['QQQ', 'SPY', 'NVDA', 'AAPL'];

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
          return {
            ...s,
            priceUsd: p,
            change24h: c,
            changeUsd: Number((p * (c / 100)).toFixed(2))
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
    const count = Math.floor(Math.random() * 3) + 2;
    const updated = [...liveStocks];

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * updated.length);
      const stock = updated[idx];
      if (isTokenPriceLocked(stock.symbol)) continue;
      // Subtle micro-tick: -0.05% to +0.05%
      const deltaPercent = (Math.random() * 0.10 - 0.05);
      const newPrice = Number(Math.max(1, stock.priceUsd * (1 + deltaPercent / 100)).toFixed(2));
      const newChange = Number((stock.change24h + deltaPercent * 0.3).toFixed(2));
      const newChangeUsd = Number((newPrice * (newChange / 100)).toFixed(2));
      const newHigh = Math.max(stock.high24h, newPrice);
      const newLow = Math.min(stock.low24h, newPrice);

      updated[idx] = {
        ...stock,
        priceUsd: newPrice,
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
        change24h: c,
        changeUsd: Number((newPrice * (c / 100)).toFixed(2)),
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
