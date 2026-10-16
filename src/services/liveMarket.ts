/**
 * Real-time Market Price & Mainnet Blockchain Sync Service
 */

export interface LivePriceData {
  symbol: string;
  priceUsd: number;
  change24h: number;
  high24h?: number;
  low24h?: number;
  volume24h?: string;
  lastUpdated: number;
  direction?: 'up' | 'down' | 'neutral';
}

// Baseline prices
export const DEFAULT_PRICES: Record<string, LivePriceData> = {
  ETH: { symbol: 'ETH', priceUsd: 2684.50, change24h: 3.82, volume24h: '2.58B', lastUpdated: Date.now(), direction: 'neutral' },
  WETH: { symbol: 'WETH', priceUsd: 2684.50, change24h: 3.82, volume24h: '2.58B', lastUpdated: Date.now(), direction: 'neutral' },
  BNB: { symbol: 'BNB', priceUsd: 618.35, change24h: 2.15, volume24h: '980.4M', lastUpdated: Date.now(), direction: 'neutral' },
  WBNB: { symbol: 'WBNB', priceUsd: 618.35, change24h: 2.15, volume24h: '980.4M', lastUpdated: Date.now(), direction: 'neutral' },
  BTC: { symbol: 'BTC', priceUsd: 68450.00, change24h: 4.12, volume24h: '4.54B', lastUpdated: Date.now(), direction: 'neutral' },
  WBTC: { symbol: 'WBTC', priceUsd: 68450.00, change24h: 4.12, volume24h: '4.54B', lastUpdated: Date.now(), direction: 'neutral' },
  SOL: { symbol: 'SOL', priceUsd: 168.80, change24h: 4.25, volume24h: '1.22B', lastUpdated: Date.now(), direction: 'neutral' },
  WSOL: { symbol: 'WSOL', priceUsd: 168.80, change24h: 4.25, volume24h: '1.22B', lastUpdated: Date.now(), direction: 'neutral' },
  BONK: { symbol: 'BONK', priceUsd: 0.000024, change24h: 8.42, volume24h: '410.2M', lastUpdated: Date.now(), direction: 'neutral' },
  JUP: { symbol: 'JUP', priceUsd: 0.88, change24h: 5.12, volume24h: '185.4M', lastUpdated: Date.now(), direction: 'neutral' },
  RAY: { symbol: 'RAY', priceUsd: 1.65, change24h: 7.20, volume24h: '94.6M', lastUpdated: Date.now(), direction: 'neutral' },
  WIF: { symbol: 'WIF', priceUsd: 1.82, change24h: 9.35, volume24h: '520.1M', lastUpdated: Date.now(), direction: 'neutral' },
  PYTH: { symbol: 'PYTH', priceUsd: 0.38, change24h: 3.45, volume24h: '78.2M', lastUpdated: Date.now(), direction: 'neutral' },
  RENDER: { symbol: 'RENDER', priceUsd: 5.42, change24h: 6.18, volume24h: '115.8M', lastUpdated: Date.now(), direction: 'neutral' },
  POL: { symbol: 'POL', priceUsd: 0.425, change24h: -0.89, volume24h: '85.2M', lastUpdated: Date.now(), direction: 'neutral' },
  MATIC: { symbol: 'MATIC', priceUsd: 0.425, change24h: -0.89, volume24h: '85.2M', lastUpdated: Date.now(), direction: 'neutral' },
  USDT: { symbol: 'USDT', priceUsd: 1.0001, change24h: 0.01, volume24h: '38.4B', lastUpdated: Date.now(), direction: 'neutral' },
  USDC: { symbol: 'USDC', priceUsd: 0.9999, change24h: -0.01, volume24h: '6.2B', lastUpdated: Date.now(), direction: 'neutral' },
  BGB: { symbol: 'BGB', priceUsd: 1.152, change24h: 3.42, volume24h: '42.1M', lastUpdated: Date.now(), direction: 'neutral' },
  ARB: { symbol: 'ARB', priceUsd: 0.584, change24h: 1.95, volume24h: '180.5M', lastUpdated: Date.now(), direction: 'neutral' },
  OP: { symbol: 'OP', priceUsd: 1.482, change24h: 2.30, volume24h: '110.2M', lastUpdated: Date.now(), direction: 'neutral' },
  DOGE: { symbol: 'DOGE', priceUsd: 0.1245, change24h: 12.30, volume24h: '680.5M', lastUpdated: Date.now(), direction: 'neutral' },
  XAUT: { symbol: 'XAUT', priceUsd: 4474.17, change24h: 2.79, volume24h: '21.85M', lastUpdated: Date.now(), direction: 'neutral' },
  BASE: { symbol: 'BASE', priceUsd: 2684.50, change24h: 3.82, volume24h: '1.4B', lastUpdated: Date.now(), direction: 'neutral' },
  AERO: { symbol: 'AERO', priceUsd: 1.245, change24h: 6.30, volume24h: '28.5M', lastUpdated: Date.now(), direction: 'neutral' },
  BROCK: { symbol: 'BROCK', priceUsd: 0.0000845, change24h: 18.42, volume24h: '4.8M', lastUpdated: Date.now(), direction: 'up' },
  HASH: { symbol: 'HASH', priceUsd: 0.00005, change24h: 5.20, volume24h: '2.1M', lastUpdated: Date.now(), direction: 'up' },
  PEPE: { symbol: 'PEPE', priceUsd: 0.00000982, change24h: 8.65, volume24h: '940.2M', lastUpdated: Date.now(), direction: 'neutral' },
  SUI: { symbol: 'SUI', priceUsd: 2.145, change24h: 5.12, volume24h: '380.4M', lastUpdated: Date.now(), direction: 'neutral' },
  AVAX: { symbol: 'AVAX', priceUsd: 28.45, change24h: 3.18, volume24h: '240.8M', lastUpdated: Date.now(), direction: 'neutral' },
  LINK: { symbol: 'LINK', priceUsd: 14.85, change24h: 2.94, volume24h: '190.2M', lastUpdated: Date.now(), direction: 'neutral' }
};

export const FUTURES_PAIRS_CATALOG = [
  { symbol: 'BTC/USDT', baseSymbol: 'BTC', name: 'Bitcoin Perpetual', maxLeverage: 100, fundingRate: 0.0001, volume24hUsd: '$4.54B', openInterestUsd: 18240000, pricePrecision: 2, isPopular: true },
  { symbol: 'ETH/USDT', baseSymbol: 'ETH', name: 'Ethereum Perpetual', maxLeverage: 100, fundingRate: 0.0001, volume24hUsd: '$2.58B', openInterestUsd: 12400000, pricePrecision: 2, isPopular: true },
  { symbol: 'SOL/USDT', baseSymbol: 'SOL', name: 'Solana Perpetual', maxLeverage: 50, fundingRate: 0.00015, volume24hUsd: '$1.22B', openInterestUsd: 6800000, pricePrecision: 2, isPopular: true },
  { symbol: 'BROCK/USDT', baseSymbol: 'BROCK', name: 'BaseRocky Native Perp', maxLeverage: 50, fundingRate: 0.0002, volume24hUsd: '$4.8M', openInterestUsd: 940000, pricePrecision: 7, isPopular: true },
  { symbol: 'XAUT/USDT', baseSymbol: 'XAUT', name: 'Tether Gold Perpetual', maxLeverage: 50, fundingRate: 0.00008, volume24hUsd: '$21.85M', openInterestUsd: 2100000, pricePrecision: 2, isPopular: true },
  { symbol: 'BNB/USDT', baseSymbol: 'BNB', name: 'BNB Perpetual', maxLeverage: 50, fundingRate: 0.0001, volume24hUsd: '$980.4M', openInterestUsd: 4100000, pricePrecision: 2, isPopular: true },
  { symbol: 'DOGE/USDT', baseSymbol: 'DOGE', name: 'Dogecoin Perpetual', maxLeverage: 50, fundingRate: 0.00012, volume24hUsd: '$680.5M', openInterestUsd: 3200000, pricePrecision: 4, isPopular: true },
  { symbol: 'ARB/USDT', baseSymbol: 'ARB', name: 'Arbitrum Perpetual', maxLeverage: 20, fundingRate: 0.0001, volume24hUsd: '$180.5M', openInterestUsd: 1400000, pricePrecision: 4, isPopular: false },
  { symbol: 'OP/USDT', baseSymbol: 'OP', name: 'Optimism Perpetual', maxLeverage: 20, fundingRate: 0.0001, volume24hUsd: '$110.2M', openInterestUsd: 980000, pricePrecision: 4, isPopular: false },
  { symbol: 'PEPE/USDT', baseSymbol: 'PEPE', name: 'Pepe Meme Perpetual', maxLeverage: 50, fundingRate: 0.00025, volume24hUsd: '$940.2M', openInterestUsd: 5200000, pricePrecision: 8, isPopular: true },
  { symbol: 'SUI/USDT', baseSymbol: 'SUI', name: 'Sui Network Perp', maxLeverage: 20, fundingRate: 0.00012, volume24hUsd: '$380.4M', openInterestUsd: 2300000, pricePrecision: 4, isPopular: false },
  { symbol: 'AVAX/USDT', baseSymbol: 'AVAX', name: 'Avalanche Perpetual', maxLeverage: 20, fundingRate: 0.0001, volume24hUsd: '$240.8M', openInterestUsd: 1600000, pricePrecision: 2, isPopular: false }
];

const CUSTOM_PRICES_STORAGE_KEY = 'baserocky_custom_token_prices';

export interface CustomPriceOverride {
  priceUsd: number;
  change24h: number;
  isLocked?: boolean;
}

export function getCustomPriceOverrides(): Record<string, CustomPriceOverride> {
  try {
    const raw = localStorage.getItem(CUSTOM_PRICES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

import { broadcastDeveloperControlGlobally } from './globalDeveloperSyncService';

export function isTokenPriceLocked(symbol: string): boolean {
  try {
    const sym = symbol.toUpperCase().trim();
    const current = getCustomPriceOverrides();
    return !!current[sym]?.isLocked;
  } catch {
    return false;
  }
}

export function setTokenPriceLock(symbol: string, isLocked: boolean) {
  try {
    const sym = symbol.toUpperCase().trim();
    const current = getCustomPriceOverrides();
    if (!current[sym]) {
      const live = cachedPrices[sym] || DEFAULT_PRICES[sym];
      current[sym] = {
        priceUsd: live?.priceUsd || 0.001,
        change24h: live?.change24h || 0,
        isLocked
      };
    } else {
      current[sym].isLocked = isLocked;
    }
    localStorage.setItem(CUSTOM_PRICES_STORAGE_KEY, JSON.stringify(current));
    broadcastDeveloperControlGlobally({ priceOverrides: current });
  } catch (e) {
    console.error('Error toggling price lock:', e);
  }
}

export function setCustomTokenPrice(
  symbol: string,
  priceUsd: number,
  change24h: number = 0,
  isLocked?: boolean
) {
  try {
    const sym = symbol.toUpperCase().trim();
    const current = getCustomPriceOverrides();
    const previousLock = current[sym]?.isLocked ?? false;
    current[sym] = {
      priceUsd,
      change24h,
      isLocked: isLocked !== undefined ? isLocked : previousLock
    };
    localStorage.setItem(CUSTOM_PRICES_STORAGE_KEY, JSON.stringify(current));

    cachedPrices[sym] = {
      symbol: sym,
      priceUsd,
      change24h,
      lastUpdated: Date.now(),
      direction: change24h > 0 ? 'up' : change24h < 0 ? 'down' : 'neutral'
    };
    subscribers.forEach(cb => cb(cachedPrices));

    // Global cloud and backend sync
    broadcastDeveloperControlGlobally({ priceOverrides: current });

    // Sync to server so all users & devices receive this price
    fetch('/api/prices/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: sym, priceUsd, change24h, isLocked: current[sym].isLocked })
    }).catch(() => {});
  } catch (e) {
    console.error('Error saving custom price override:', e);
  }
}

/**
 * Adjust token price by an explicit significant percentage (+10%, +50%, +100%, -20%, -50%, etc.)
 */
export function adjustTokenPriceByPercent(symbol: string, percentDelta: number): { newPrice: number; newChange: number } {
  const sym = symbol.toUpperCase().trim();
  const live = cachedPrices[sym] || DEFAULT_PRICES[sym];
  const basePrice = Math.max(0.00000001, live?.priceUsd || 0.001);
  const baseChange = live?.change24h || 0;

  const multiplier = 1 + percentDelta / 100;
  const newPriceRaw = Math.max(0.00000001, basePrice * multiplier);
  const newPrice = newPriceRaw > 1000
    ? parseFloat(newPriceRaw.toFixed(2))
    : newPriceRaw > 1
    ? parseFloat(newPriceRaw.toFixed(4))
    : parseFloat(newPriceRaw.toFixed(newPriceRaw < 0.0001 ? 8 : 6));

  const newChange = parseFloat((baseChange + percentDelta).toFixed(2));
  setCustomTokenPrice(sym, newPrice, newChange);

  return { newPrice, newChange };
}

export function removeCustomTokenPrice(symbol: string) {
  try {
    const sym = symbol.toUpperCase().trim();
    const current = getCustomPriceOverrides();
    delete current[sym];
    localStorage.setItem(CUSTOM_PRICES_STORAGE_KEY, JSON.stringify(current));

    if (DEFAULT_PRICES[sym]) {
      cachedPrices[sym] = { ...DEFAULT_PRICES[sym] };
    } else {
      cachedPrices[sym] = {
        symbol: sym,
        priceUsd: 0.0,
        change24h: 0.0,
        lastUpdated: Date.now(),
        direction: 'neutral'
      };
    }
    subscribers.forEach(cb => cb(cachedPrices));

    // Global cloud and backend sync
    broadcastDeveloperControlGlobally({ priceOverrides: current });

    fetch('/api/prices/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: sym, priceUsd: 0, change24h: 0 })
    }).catch(() => {});
  } catch (e) {
    console.error('Error removing custom price override:', e);
  }
}

// Fetch server price overrides on initialization and periodic sync
export async function syncServerPriceOverrides() {
  try {
    const res = await fetch('/api/prices/overrides');
    const data = await res.json();
    if (data.success && data.overrides) {
      const current = getCustomPriceOverrides();
      let changed = false;
      Object.entries(data.overrides).forEach(([sym, val]: [string, any]) => {
        if (val && typeof val.priceUsd === 'number') {
          current[sym] = { priceUsd: val.priceUsd, change24h: val.change24h || 0 };
          cachedPrices[sym] = {
            symbol: sym,
            priceUsd: val.priceUsd,
            change24h: val.change24h || 0,
            lastUpdated: Date.now(),
            direction: (val.change24h || 0) > 0 ? 'up' : (val.change24h || 0) < 0 ? 'down' : 'neutral'
          };
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem(CUSTOM_PRICES_STORAGE_KEY, JSON.stringify(current));
        subscribers.forEach(cb => cb(cachedPrices));
      }
    }
  } catch {
    // ignore
  }
}

// Initial trigger
syncServerPriceOverrides();

// Initial cached prices populated with default + custom overrides
function getInitialPrices(): Record<string, LivePriceData> {
  const base = { ...DEFAULT_PRICES };
  const overrides = getCustomPriceOverrides();
  Object.entries(overrides).forEach(([sym, val]) => {
    base[sym] = {
      symbol: sym,
      priceUsd: val.priceUsd,
      change24h: val.change24h,
      lastUpdated: Date.now(),
      direction: val.change24h > 0 ? 'up' : val.change24h < 0 ? 'down' : 'neutral'
    };
  });
  return base;
}

let cachedPrices: Record<string, LivePriceData> = getInitialPrices();
const subscribers = new Set<(prices: Record<string, LivePriceData>) => void>();

/**
 * Apply live micro-fluctuation to active tickers so user sees genuine real-time ticker movements
 */
export function applyLivePriceMicroTick() {
  const volatileSymbols = ['ETH', 'BNB', 'BTC', 'SOL', 'POL', 'BGB', 'ARB', 'OP', 'DOGE', 'XAUT', 'AERO'];
  const updated: Record<string, LivePriceData> = { ...cachedPrices };

  volatileSymbols.forEach(sym => {
    const current = updated[sym] || DEFAULT_PRICES[sym];
    if (!current) return;

    // Small realistic micro fluctuation (+/- 0.02% to 0.08%)
    const pct = (Math.random() * 0.16 - 0.08) / 100;
    const newPriceRaw = current.priceUsd * (1 + pct);
    const newPrice = newPriceRaw > 1000
      ? parseFloat(newPriceRaw.toFixed(2))
      : newPriceRaw > 1
      ? parseFloat(newPriceRaw.toFixed(4))
      : parseFloat(newPriceRaw.toFixed(5));

    const direction: 'up' | 'down' | 'neutral' = newPrice > current.priceUsd ? 'up' : newPrice < current.priceUsd ? 'down' : 'neutral';

    updated[sym] = {
      ...current,
      priceUsd: newPrice,
      direction,
      lastUpdated: Date.now()
    };
  });

  cachedPrices = updated;
  subscribers.forEach(cb => cb(cachedPrices));
}

/**
 * Fetch real-time live prices from Binance 24hr Ticker API with CoinGecko fallback
 */
export async function fetchLiveCryptoPrices(): Promise<Record<string, LivePriceData>> {
  try {
    const symbolMap: Record<string, string> = {
      ETHUSDT: 'ETH',
      BNBUSDT: 'BNB',
      BTCUSDT: 'BTC',
      SOLUSDT: 'SOL',
      BONKUSDT: 'BONK',
      JUPUSDT: 'JUP',
      RAYUSDT: 'RAY',
      WIFUSDT: 'WIF',
      PYTHUSDT: 'PYTH',
      RENDERUSDT: 'RENDER',
      POLUSDT: 'POL',
      MATICUSDT: 'MATIC',
      ARBUSDT: 'ARB',
      OPUSDT: 'OP',
      DOGEUSDT: 'DOGE',
      USDCUSDT: 'USDC',
      PAXGUSDT: 'XAUT'
    };

    const symbolsQuery = JSON.stringify(Object.keys(symbolMap));
    const response = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsQuery)}`,
      { cache: 'no-store' }
    );

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data)) {
        data.forEach((item: any) => {
          const sym = symbolMap[item.symbol];
          if (sym) {
            const price = parseFloat(item.lastPrice);
            const change = parseFloat(item.priceChangePercent);
            const vol = (parseFloat(item.quoteVolume) / 1e6).toFixed(1) + 'M';
            const oldPrice = cachedPrices[sym]?.priceUsd || price;
            const direction = price > oldPrice ? 'up' : price < oldPrice ? 'down' : 'neutral';

            cachedPrices[sym] = {
              symbol: sym,
              priceUsd: price,
              change24h: change,
              high24h: parseFloat(item.highPrice),
              low24h: parseFloat(item.lowPrice),
              volume24h: vol,
              lastUpdated: Date.now(),
              direction
            };
          }
        });
      }
    }
  } catch {
    // Fallback: CoinGecko Free API
    try {
      const cgRes = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=ethereum,binancecoin,bitcoin,solana,matic-network,arbitrum,optimism,dogecoin,tether,usd-coin,bitget-token&vs_currencies=usd&include_24hr_change=true'
      );
      if (cgRes.ok) {
        const cgData = await cgRes.json();
        const mapCg: Record<string, string> = {
          ethereum: 'ETH',
          binancecoin: 'BNB',
          bitcoin: 'BTC',
          solana: 'SOL',
          'matic-network': 'POL',
          arbitrum: 'ARB',
          optimism: 'OP',
          dogecoin: 'DOGE',
          tether: 'USDT',
          'usd-coin': 'USDC',
          'bitget-token': 'BGB'
        };

        Object.entries(cgData).forEach(([cgId, val]: [string, any]) => {
          const sym = mapCg[cgId];
          if (sym && val.usd) {
            const oldPrice = cachedPrices[sym]?.priceUsd || val.usd;
            cachedPrices[sym] = {
              symbol: sym,
              priceUsd: val.usd,
              change24h: parseFloat((val.usd_24h_change || 0).toFixed(2)),
              lastUpdated: Date.now(),
              direction: val.usd > oldPrice ? 'up' : val.usd < oldPrice ? 'down' : 'neutral'
            };
          }
        });
      }
    } catch {
      // Fallback micro tick
      applyLivePriceMicroTick();
    }
  }

  // Re-apply admin custom price overrides to ensure admin-set prices are never overwritten by external APIs
  try {
    const overrides = getCustomPriceOverrides();
    Object.entries(overrides).forEach(([sym, val]) => {
      cachedPrices[sym] = {
        symbol: sym,
        priceUsd: val.priceUsd,
        change24h: val.change24h,
        lastUpdated: Date.now(),
        direction: val.change24h > 0 ? 'up' : val.change24h < 0 ? 'down' : 'neutral'
      };
    });
  } catch (e) {
    console.error('Error applying overrides:', e);
  }

  // Notify all listeners
  subscribers.forEach(cb => cb(cachedPrices));
  return cachedPrices;
}

/**
 * Hook subscriber for price updates
 */
export function subscribeToLivePrices(callback: (prices: Record<string, LivePriceData>) => void): () => void {
  subscribers.add(callback);
  callback(cachedPrices);
  return () => {
    subscribers.delete(callback);
  };
}

export function getCachedPrice(symbol: string): LivePriceData {
  const sym = (symbol || '').toUpperCase().trim();
  const overrides = getCustomPriceOverrides();
  if (overrides[sym]) {
    return {
      symbol: sym,
      priceUsd: overrides[sym].priceUsd,
      change24h: overrides[sym].change24h,
      lastUpdated: Date.now(),
      direction: overrides[sym].change24h > 0 ? 'up' : overrides[sym].change24h < 0 ? 'down' : 'neutral'
    };
  }

  if (cachedPrices[sym]) {
    return cachedPrices[sym];
  }

  // Alias wrapped tokens to underlying native coin prices
  const WRAPPED_ALIASES: Record<string, string> = {
    'WETH': 'ETH',
    'WBNB': 'BNB',
    'WSOL': 'SOL',
    'WBTC': 'BTC',
    'WMATIC': 'MATIC',
    'WPOL': 'POL',
    'WAVAX': 'AVAX'
  };

  const underlying = WRAPPED_ALIASES[sym];
  if (underlying) {
    if (cachedPrices[underlying]) {
      return { ...cachedPrices[underlying], symbol: sym };
    }
    if (DEFAULT_PRICES[underlying]) {
      return { ...DEFAULT_PRICES[underlying], symbol: sym };
    }
  }

  if (DEFAULT_PRICES[sym]) {
    return DEFAULT_PRICES[sym];
  }

  // Unlisted custom token defaults to $0.00
  return {
    symbol: sym,
    priceUsd: 0.0,
    change24h: 0.0,
    lastUpdated: Date.now(),
    direction: 'neutral'
  };
}
