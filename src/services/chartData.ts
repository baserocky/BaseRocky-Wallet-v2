import { fetchRealGeckoTerminalKline } from './dexTradesService';
import { getCachedPrice, isTokenPriceLocked } from './liveMarket';
import { isServerRpcProxyAvailable } from './networks';
import { getStockBySymbol } from './stockMarketService';
import { getConfiguredBackendUrl } from './adminAuthService';

const clientStockChartCache = new Map<string, { ts: number; candles: ChartCandle[]; source: 'yahoo' }>();

function resolveStockApiBaseUrl(): string | null {
  const configured = getConfiguredBackendUrl();
  if (configured) return configured.replace(/\/+$/, '');
  if (isServerRpcProxyAvailable()) return '';
  return null;
}

function getStockTimeframeSeedTag(tf: ChartTimeframe | string): string {
  const c = String(tf || '15m').trim();
  if (c === '1s' || c === '1d') return '1S';
  if (c === '5s' || c === '5d') return '5S';
  if (c === '15s' || c === '15d') return '15S';
  if (c === '1m') return '1M';
  if (c === '5m') return '5M';
  if (c === '15m') return '15M';
  if (c === '30m') return '30M';
  if (c === '1H' || c === '1h' || c === '1j') return '1H';
  if (c === '2H' || c === '2h' || c === '2j') return '2H';
  if (c === '4H' || c === '4h' || c === '4j') return '4H';
  if (c === '6H' || c === '6h' || c === '6j') return '6H';
  if (c === '8H' || c === '8h' || c === '8j') return '8H';
  if (c === '12H' || c === '12h' || c === '12j') return '12H';
  if (c === '1D') return '1D';
  if (c === '3D' || c === '3d' || c === '3H') return '3D';
  if (c === '1W' || c === '1w' || c === '1M') return '1W';
  return c.toUpperCase();
}

export type ChartTimeframe =
  | '1s' | '1d'
  | '5s' | '5d'
  | '15s' | '15d'
  | '1m'
  | '5m'
  | '15m'
  | '30m'
  | '1h' | '1H' | '1j'
  | '2h' | '2H' | '2j'
  | '4h' | '4H' | '4j'
  | '6h' | '6H' | '6j'
  | '8h' | '8H' | '8j'
  | '12h' | '12H' | '12j'
  | '1D'
  | '3d' | '3D' | '3H'
  | '1w' | '1W'
  | '1M' | '1Y' | 'ALL';

export interface TimeframeConfig {
  key: ChartTimeframe;
  labelId: string;
  labelEn: string;
  durationMs: number;
  category: 'seconds' | 'minutes' | 'hours' | 'days';
}

export const ALL_CHART_TIMEFRAMES: TimeframeConfig[] = [
  // Row 1 (Detik & Menit Awal)
  { key: '1s', labelId: '1d', labelEn: '1s', durationMs: 1000, category: 'seconds' },
  { key: '5s', labelId: '5d', labelEn: '5s', durationMs: 5000, category: 'seconds' },
  { key: '15s', labelId: '15d', labelEn: '15s', durationMs: 15000, category: 'seconds' },
  { key: '1m', labelId: '1m', labelEn: '1m', durationMs: 60000, category: 'minutes' },
  // Row 2 (Menit & 1 Jam)
  { key: '5m', labelId: '5m', labelEn: '5m', durationMs: 300000, category: 'minutes' },
  { key: '15m', labelId: '15m', labelEn: '15m', durationMs: 900000, category: 'minutes' },
  { key: '30m', labelId: '30m', labelEn: '30m', durationMs: 1800000, category: 'minutes' },
  { key: '1H', labelId: '1j', labelEn: '1h', durationMs: 3600000, category: 'hours' },
  // Row 3 (Multi-Jam)
  { key: '2H', labelId: '2j', labelEn: '2h', durationMs: 7200000, category: 'hours' },
  { key: '4H', labelId: '4j', labelEn: '4h', durationMs: 14400000, category: 'hours' },
  { key: '6H', labelId: '6j', labelEn: '6h', durationMs: 21600000, category: 'hours' },
  { key: '8H', labelId: '8j', labelEn: '8h', durationMs: 28800000, category: 'hours' },
  // Row 4 (Hari & Minggu)
  { key: '12H', labelId: '12j', labelEn: '12h', durationMs: 43200000, category: 'hours' },
  { key: '1D', labelId: '1H', labelEn: '1D', durationMs: 86400000, category: 'days' },
  { key: '3D', labelId: '3H', labelEn: '3D', durationMs: 259200000, category: 'days' },
  { key: '1W', labelId: '1M', labelEn: '1W', durationMs: 604800000, category: 'days' },
];

export const DEFAULT_CUSTOM_TIMEFRAMES: ChartTimeframe[] = ['5m', '15m', '1H'];

export function getTimeframeDurationMs(tf: ChartTimeframe | string): number {
  const clean = String(tf || '1H').trim();
  const match = ALL_CHART_TIMEFRAMES.find(t => t.key === clean || t.labelId === clean || t.labelEn === clean);
  if (match) return match.durationMs;
  if (clean === '1s' || clean === '1d') return 1000;
  if (clean === '5s' || clean === '5d') return 5000;
  if (clean === '15s' || clean === '15d') return 15000;
  if (clean === '1m') return 60000;
  if (clean === '5m') return 300000;
  if (clean === '15m') return 900000;
  if (clean === '30m') return 1800000;
  if (clean === '1H' || clean === '1h' || clean === '1j') return 3600000;
  if (clean === '2H' || clean === '2h' || clean === '2j') return 7200000;
  if (clean === '4H' || clean === '4h' || clean === '4j') return 14400000;
  if (clean === '6H' || clean === '6h' || clean === '6j') return 21600000;
  if (clean === '8H' || clean === '8h' || clean === '8j') return 28800000;
  if (clean === '12H' || clean === '12h' || clean === '12j') return 43200000;
  if (clean === '1D') return 86400000;
  if (clean === '3D' || clean === '3d' || clean === '3H') return 259200000;
  if (clean === '1W' || clean === '1w' || clean === '1M') return 604800000;
  return 3600000;
}

export interface ChartCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma7?: number;
  ma25?: number;
  ma99?: number;
  ema?: number;
  ema9?: number;
  ema21?: number;
  bollinger?: {
    upper: number;
    middle: number;
    lower: number;
  };
  rsi?: number;
}

const STORAGE_ADMIN_TICKS_KEY = 'baserocky_admin_price_ticks_v1';
const adminPriceTickHistory: Record<string, Array<{ time: number; price: number }>> = (() => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(STORAGE_ADMIN_TICKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
})();

export function recordAdminPriceTick(symbol: string, price: number, timestamp: number = Date.now()): void {
  const sym = (symbol || '').toUpperCase().replace('/USDT', '').trim();
  if (!sym || !Number.isFinite(price) || price <= 0) return;
  const list = adminPriceTickHistory[sym] || [];
  const last = list[list.length - 1];
  if (last && Math.abs(last.price - price) < 1e-12 && timestamp - last.time < 500) {
    return;
  }
  const next = [...list, { time: timestamp, price }].slice(-180);
  adminPriceTickHistory[sym] = next;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(STORAGE_ADMIN_TICKS_KEY, JSON.stringify(adminPriceTickHistory));
    } catch {}
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('admin-price-tick', (e: Event) => {
    const detail = (e as CustomEvent)?.detail;
    if (detail?.symbol && Number(detail?.price) > 0) {
      recordAdminPriceTick(detail.symbol, Number(detail.price), Number(detail.timestamp || Date.now()));
    }
  });
}

function readIsPairAdminControlled(sym: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const rawCfg = localStorage.getItem('baserocky_futures_market_admin_config_v1');
    if (rawCfg) {
      const parsedCfg = JSON.parse(rawCfg);
      const ov = parsedCfg?.overrides?.[sym];
      if (ov?.mode === 'locked') return true;
      if (ov?.mode === 'live') return false;
    }
    const rawPairs = localStorage.getItem('baserocky_custom_futures_pairs_v1');
    if (rawPairs) {
      const arr = JSON.parse(rawPairs);
      if (Array.isArray(arr)) {
        const match = arr.find(
          (p: any) => String(p?.baseSymbol || p?.symbol || '').toUpperCase().replace('/USDT', '').trim() === sym
        );
        if (
          match &&
          (match.isPriceLocked ||
            match.priceMovementMode === 'locked' ||
            (match.isCustom && match.isPriceLocked !== false && (!match.priceMovementMode || match.priceMovementMode === 'locked')))
        ) {
          return true;
        }
      }
    }
  } catch {}
  return false;
}

function readPairGlobalSourceMeta(sym: string): {
  globalSource?: string;
  globalSymbol?: string;
  networkId?: string;
  contractAddress?: string;
} {
  if (typeof window === 'undefined') return {};
  try {
    let ovMeta: { globalSource?: string; globalSymbol?: string } = {};
    const rawCfg = localStorage.getItem('baserocky_futures_market_admin_config_v1');
    if (rawCfg) {
      const parsedCfg = JSON.parse(rawCfg);
      const ov = parsedCfg?.overrides?.[sym];
      if (ov?.globalSource || ov?.globalSymbol) {
        ovMeta = { globalSource: ov.globalSource, globalSymbol: ov.globalSymbol };
      }
    }
    const rawPairs = localStorage.getItem('baserocky_custom_futures_pairs_v1');
    if (rawPairs) {
      const arr = JSON.parse(rawPairs);
      if (Array.isArray(arr)) {
        const match = arr.find(
          (p: any) => String(p?.baseSymbol || p?.symbol || '').toUpperCase().replace('/USDT', '').trim() === sym
        );
        if (match) {
          return {
            globalSource: ovMeta.globalSource || match.globalSource,
            globalSymbol: ovMeta.globalSymbol || match.globalSymbol,
            networkId: match.networkId,
            contractAddress: match.contractAddress
          };
        }
      }
    }
    return ovMeta;
  } catch {}
  return {};
}

function buildAdminControlledSeries(
  sym: string,
  estPrice: number,
  change24h: number,
  timeframe: ChartTimeframe,
  targetCount: number
): ChartCandle[] {
  const ticks = adminPriceTickHistory[sym] || [];
  const stepMs = getTimeframeDurationMs(timeframe);
  const anchorForHistory = ticks.length > 0 ? ticks[0].price : estPrice;
  const baseSeries = generateDeterministicPriceSeries(sym, anchorForHistory, change24h, timeframe, targetCount).map(c => ({
    time: c.time,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume
  }));

  if (ticks.length === 0) {
    return enrichWithIndicators(baseSeries);
  }

  // Merge recorded Admin moves chronologically onto candle buckets
  const bucketMap = new Map<number, ChartCandle>();
  baseSeries.forEach(c => {
    bucketMap.set(c.time, { ...c });
  });

  ticks.forEach((tk, idx) => {
    const bucket = Math.floor(tk.time / stepMs) * stepMs;
    const prevTickPrice = idx > 0 ? ticks[idx - 1].price : anchorForHistory;
    const existing = bucketMap.get(bucket);
    if (existing) {
      existing.close = tk.price;
      existing.high = Math.max(existing.high, tk.price);
      existing.low = Math.min(existing.low, tk.price);
      existing.volume = existing.volume + Math.max(25, Math.round(Math.abs(tk.price - prevTickPrice) / Math.max(prevTickPrice, 1e-9) * 1500));
    } else {
      const openVal = prevTickPrice > 0 ? prevTickPrice : tk.price;
      bucketMap.set(bucket, {
        time: bucket,
        open: openVal,
        high: Math.max(openVal, tk.price),
        low: Math.min(openVal, tk.price),
        close: tk.price,
        volume: Math.max(80, Math.round(Math.abs(tk.price - openVal) / Math.max(openVal, 1e-9) * 2500))
      });
    }
  });

  const sorted = Array.from(bucketMap.values())
    .sort((a, b) => a.time - b.time)
    .slice(-targetCount);

  if (sorted.length > 0 && estPrice > 0) {
    const last = sorted[sorted.length - 1];
    last.close = estPrice;
    last.high = Math.max(last.high, estPrice);
    last.low = Math.min(last.low, estPrice);
  }

  return enrichWithIndicators(sorted);
}

export function enrichWithIndicators(candles: ChartCandle[]): ChartCandle[] {
  if (!candles || candles.length === 0) return [];

  const closes = candles.map(c => c.close);

  // Simple Moving Averages (MA 7, MA 25, MA 99) - continuous across full chart
  const calculateSMA = (period: number): (number | undefined)[] => {
    return closes.map((_, idx, arr) => {
      const startIndex = Math.max(0, idx - period + 1);
      const slice = arr.slice(startIndex, idx + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      return sum / slice.length;
    });
  };

  const ma7s = calculateSMA(7);
  const ma25s = calculateSMA(25);
  const ma99s = calculateSMA(Math.min(99, Math.max(15, Math.floor(closes.length * 0.7))));

  // Exponential Moving Averages (EMA 9, EMA 12, EMA 21) - seamless full chart
  const calculateEMA = (period: number): (number | undefined)[] => {
    const k = 2 / (period + 1);
    let ema: number = closes[0] || 0;
    return closes.map((close, idx) => {
      if (idx === 0) return ema;
      ema = close * k + ema * (1 - k);
      return ema;
    });
  };

  const ema9s = calculateEMA(9);
  const ema12s = calculateEMA(12);
  const ema21s = calculateEMA(21);

  // Bollinger Bands (period 20, stdDev 2) - full continuous ribbon
  const bbPeriod = Math.min(20, Math.max(5, Math.floor(closes.length * 0.4)));
  const bollingers: ({ upper: number; middle: number; lower: number } | undefined)[] = closes.map((_, idx, arr) => {
    const startIndex = Math.max(0, idx - bbPeriod + 1);
    const slice = arr.slice(startIndex, idx + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / slice.length;
    const stdDev = Math.sqrt(variance);
    return {
      upper: mean + stdDev * 2,
      middle: mean,
      lower: Math.max(0.0000001, mean - stdDev * 2)
    };
  });

  // Relative Strength Index (RSI 14)
  const rsiPeriod = 14;
  let avgGain = 0;
  let avgLoss = 0;
  const rsis: (number | undefined)[] = closes.map((close, idx) => {
    if (idx === 0) return undefined;
    const diff = close - closes[idx - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    if (idx < rsiPeriod) {
      avgGain += gain;
      avgLoss += loss;
      return undefined;
    }

    if (idx === rsiPeriod) {
      avgGain /= rsiPeriod;
      avgLoss /= rsiPeriod;
    } else {
      avgGain = (avgGain * (rsiPeriod - 1) + gain) / rsiPeriod;
      avgLoss = (avgLoss * (rsiPeriod - 1) + loss) / rsiPeriod;
    }

    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  });

  return candles.map((c, i) => ({
    ...c,
    ma7: ma7s[i],
    ma25: ma25s[i],
    ma99: ma99s[i],
    ema: ema12s[i],
    ema9: ema9s[i],
    ema21: ema21s[i],
    bollinger: bollingers[i],
    rsi: rsis[i]
  }));
}

/**
 * Universal deterministic candle series generator that supports multiple calling conventions:
 * - generateDeterministicPriceSeries(symbol, currentPrice, change24h, timeframe, count)
 * - generateDeterministicPriceSeries(basePrice, count, timeframe)
 */
export function generateDeterministicPriceSeries(
  symbolOrPrice: string | number,
  priceOrCount?: number,
  changeOrTf?: number | string,
  tfOrCount?: string | number,
  countOverride?: number
): ChartCandle[] {
  let symbol = 'TOKEN';
  let safeBase = 1.0;
  let change24h = 0;
  let timeframe: ChartTimeframe = '15m';
  let targetCount = 55;

  if (typeof symbolOrPrice === 'string') {
    symbol = symbolOrPrice;
    if (typeof priceOrCount === 'number' && priceOrCount > 0) {
      safeBase = priceOrCount;
    }
    if (typeof changeOrTf === 'number') {
      change24h = changeOrTf;
    } else if (typeof changeOrTf === 'string') {
      timeframe = changeOrTf as ChartTimeframe;
    }
    if (typeof tfOrCount === 'string') {
      timeframe = tfOrCount as ChartTimeframe;
    } else if (typeof tfOrCount === 'number' && tfOrCount >= 25) {
      targetCount = tfOrCount;
    }
    if (typeof countOverride === 'number' && countOverride >= 25) {
      targetCount = countOverride;
    }
  } else {
    safeBase = symbolOrPrice > 0 ? symbolOrPrice : 100;
    if (typeof priceOrCount === 'number' && priceOrCount >= 25) {
      targetCount = priceOrCount;
    }
    if (typeof changeOrTf === 'string') {
      timeframe = changeOrTf as ChartTimeframe;
    }
    if (typeof tfOrCount === 'number') {
      change24h = tfOrCount;
    }
  }

  // Ensure count is always between 45 and 75 candles so chart is full and looks professional
  if (!targetCount || targetCount < 30) {
    targetCount = 55;
  }

  const stepMs = getTimeframeDurationMs(timeframe);
  const now = Date.now();
  const currentPeriod = Math.floor(now / stepMs) * stepMs;
  const startTime = currentPeriod - (targetCount - 1) * stepMs;

  // Deterministic seed keyed strictly by symbol AND normalized timeframe so switching 15d/15m/1h/4h/1D/1W always renders distinct candles
  const tfTag = getStockTimeframeSeedTag(timeframe);
  const isStockSeed = symbol.startsWith('STOCK:');
  const isPerpsSeed = symbol.startsWith('STOCK:PERPS:');
  const seedKey = `${symbol}::${tfTag}`;
  const seed = seedKey.split('').reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 1) * 31, 1337);

  // Pseudo-random deterministic generator with seed
  const seededRand = (idx: number, salt: number = 0): number => {
    const v = Math.sin((idx + 1) * 12.9898 + (seed + salt) * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };

  // Determine starting price from net 24h change and timeframe scale
  const tfMins = Math.max(0.016, stepMs / 60_000);
  const totalChartMins = targetCount * tfMins;
  const minTimeScale =
    stepMs <= 1000 ? 0.03 : stepMs <= 5000 ? 0.06 : stepMs <= 15000 ? 0.09 : stepMs <= 60000 ? 0.16 : 0.25;
  const timeScale = Math.min(2.5, Math.max(minTimeScale, Math.sqrt(totalChartMins / 1440)));
  const scaledChange = Math.max(-95, Math.min(800, change24h * timeScale));

  const startPrice = Math.max(safeBase * 0.05, safeBase / (1 + scaledChange / 100));
  const endPrice = safeBase;
  const totalLogReturn = Math.log(endPrice / startPrice);

  // Dynamic volatility tuning scaled realistically to asset class AND every timeframe duration
  const rawBaseStepVol = isStockSeed
    ? (isPerpsSeed ? 0.0085 : 0.0062)
    : safeBase < 0.001
    ? 0.038
    : safeBase < 1
    ? 0.024
    : safeBase < 100
    ? 0.016
    : 0.009;
  const tfVolMultiplier =
    stepMs <= 1000
      ? 0.08
      : stepMs <= 5000
      ? 0.12
      : stepMs <= 15000
      ? 0.17
      : stepMs <= 60000
      ? 0.24
      : stepMs <= 300_000
      ? 0.34
      : stepMs <= 900_000
      ? 0.44
      : stepMs <= 1_800_000
      ? 0.54
      : stepMs <= 3_600_000
      ? 0.66
      : stepMs <= 7_200_000
      ? 0.78
      : stepMs <= 14_400_000
      ? 0.90
      : stepMs <= 43_200_000
      ? 1.02
      : stepMs <= 86_400_000
      ? 1.15
      : stepMs <= 259_200_000
      ? 1.32
      : 1.5;
  const baseStepVol = rawBaseStepVol * tfVolMultiplier;

  // Generate intermediate returns with realistic wave cycles, micro-trends, and pullbacks
  const numSteps = targetCount - 1;
  const rawReturns: number[] = [];

  for (let i = 0; i < numSteps; i++) {
    const progress = i / numSteps;

    // Macro wave cycle (3-4 alternating market swing cycles across the chart)
    const wave1 = Math.sin(progress * Math.PI * 4 + (seed % 19) * 0.3) * 0.65;
    const wave2 = Math.cos(progress * Math.PI * 7.5 + (seed % 31) * 0.4) * 0.35;
    const swingFactor = wave1 + wave2;

    // Pseudo-random Gaussian-like noise for realistic market chop & breakout impulses
    const r1 = seededRand(i, 11);
    const r2 = seededRand(i, 23);
    const noise = (r1 + r2 - 1.0) * 1.8; // Centered around 0, range roughly [-1.8, 1.8]

    // Trend drift component
    const trendDrift = totalLogReturn / numSteps;

    // Aggressive candle return with alternating runs (creates natural green/red distribution)
    const stepReturn = (trendDrift * 0.7) + (swingFactor * baseStepVol * 1.4) + (noise * baseStepVol * 1.25);
    rawReturns.push(stepReturn);
  }

  // Brownian Bridge correction: Distribute discrepancy evenly so sum of returns EXACTLY hits endPrice
  const sumRawReturns = rawReturns.reduce((acc, r) => acc + r, 0);
  const discrepancy = totalLogReturn - sumRawReturns;
  const bridgeAdjustedReturns = rawReturns.map(r => r + discrepancy / numSteps);

  // Build price sequence
  const prices: number[] = [startPrice];
  for (let i = 0; i < numSteps; i++) {
    const nextPrice = Math.max(0.00000001, prices[prices.length - 1] * Math.exp(bridgeAdjustedReturns[i]));
    prices.push(nextPrice);
  }

  // Force exact end price on last point (already virtually exact via Brownian bridge)
  prices[prices.length - 1] = endPrice;

  // Generate candles with continuous open/close and realistic wicks
  const result: ChartCandle[] = [];
  const baseVol = safeBase >= 1000 ? 120 : safeBase >= 1 ? 3500 : 120000;

  for (let i = 0; i < targetCount; i++) {
    const candleTime = startTime + i * stepMs;
    const open = i === 0 ? startPrice : prices[i - 1];
    const close = prices[i];

    const bodySpread = Math.abs(close - open);
    const bodyTop = Math.max(open, close);
    const bodyBottom = Math.min(open, close);

    // Realistic wicks (hammer, shooting star, liquidity sweep wicks)
    const randWickUp = seededRand(i, 47);
    const randWickDown = seededRand(i, 83);

    // Occasional aggressive wick rejection (e.g. 1 in 7 candles sweeps liquidity)
    const isBigWickCandle = (i + seed) % 7 === 0;
    const wickUpMultiplier = isBigWickCandle ? 1.8 + randWickUp * 1.2 : 0.3 + randWickUp * 0.7;
    const wickDownMultiplier = isBigWickCandle ? 1.8 + randWickDown * 1.2 : 0.3 + randWickDown * 0.7;

    const minWick = open * baseStepVol * 0.25;
    const upperWickHeight = Math.max(minWick, bodySpread * wickUpMultiplier);
    const lowerWickHeight = Math.max(minWick, bodySpread * wickDownMultiplier);

    const high = bodyTop + upperWickHeight;
    const low = Math.max(0.00000001, bodyBottom - lowerWickHeight);

    // Volume dynamically correlates with candle body size and volatility
    const volNoise = seededRand(i, 97) * 2.2 + 0.4;
    const spreadFactor = 1 + (bodySpread / open) * 18;
    const volume = Math.round(baseVol * volNoise * spreadFactor);

    result.push({
      time: candleTime,
      open,
      high,
      low,
      close,
      volume
    });
  }

  return enrichWithIndicators(result);
}

export interface KlineFetchResult {
  candles: ChartCandle[];
  isRealMarketSeries: boolean;
  source: 'binance' | 'yahoo' | 'geckoterminal' | 'coingecko' | 'admin' | 'deterministic';
}

export function normalizeAndSortCandles(rawCandles: ChartCandle[]): ChartCandle[] {
  const byTime = new Map<number, ChartCandle>();
  rawCandles.forEach((c) => {
    const t = Number(c?.time);
    const o = Number(c?.open);
    const h = Number(c?.high);
    const l = Number(c?.low);
    const cl = Number(c?.close);
    const v = Number(c?.volume || 0);
    if (
      !Number.isFinite(t) || t <= 0 ||
      !Number.isFinite(o) || o <= 0 ||
      !Number.isFinite(h) || h <= 0 ||
      !Number.isFinite(l) || l <= 0 ||
      !Number.isFinite(cl) || cl <= 0
    ) {
      return;
    }
    const cleanHigh = Math.max(o, h, cl);
    const cleanLow = Math.min(o, l, cl);
    const prev = byTime.get(t);
    if (prev) {
      prev.high = Math.max(prev.high, cleanHigh);
      prev.low = Math.min(prev.low, cleanLow);
      prev.close = cl;
      prev.volume = Math.max(0, prev.volume + (Number.isFinite(v) && v > 0 ? v : 0));
    } else {
      byTime.set(t, {
        time: t,
        open: o,
        high: cleanHigh,
        low: cleanLow,
        close: cl,
        volume: Number.isFinite(v) && v > 0 ? v : 0
      });
    }
  });
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

export async function fetchTokenKlineData(
  symbol: string,
  priceOrTimeframe?: number | ChartTimeframe,
  changeOrCount?: number,
  timeframeParam?: ChartTimeframe,
  pairAddress?: string,
  networkId?: string,
  contractAddress?: string,
  options?: { marketType?: 'futures' | 'stock' | 'spot'; marketMode?: 'spot' | 'perps'; signal?: AbortSignal; isAdminControlled?: boolean }
): Promise<ChartCandle[]> {
  const res = await fetchTokenKlineDataWithMeta(
    symbol,
    priceOrTimeframe,
    changeOrCount,
    timeframeParam,
    pairAddress,
    networkId,
    contractAddress,
    options
  );
  return res.candles;
}

export async function fetchTokenKlineDataWithMeta(
  symbol: string,
  priceOrTimeframe?: number | ChartTimeframe,
  changeOrCount?: number,
  timeframeParam?: ChartTimeframe,
  pairAddress?: string,
  networkId?: string,
  contractAddress?: string,
  options?: { marketType?: 'futures' | 'stock' | 'spot'; marketMode?: 'spot' | 'perps'; signal?: AbortSignal; isAdminControlled?: boolean }
): Promise<KlineFetchResult> {
  const sym = (symbol || 'BTC').toUpperCase().replace('/USDT', '').trim();
  const marketType = options?.marketType || 'spot';
  const marketMode: 'spot' | 'perps' = options?.marketMode === 'perps' ? 'perps' : 'spot';
  const abortSignal = options?.signal;

  let estPrice = 1.0;
  let change24h = 0;
  let timeframe: ChartTimeframe = '15m';
  const targetCount = 55;

  if (typeof priceOrTimeframe === 'number') {
    estPrice = priceOrTimeframe > 0 ? priceOrTimeframe : 1.0;
    if (typeof changeOrCount === 'number') {
      change24h = changeOrCount;
    }
    if (timeframeParam) {
      timeframe = timeframeParam;
    }
  } else if (typeof priceOrTimeframe === 'string') {
    timeframe = priceOrTimeframe;
    if (typeof changeOrCount === 'number') {
      change24h = changeOrCount;
    }
  }

  // Strictly honor Admin-controlled / price-locked custom tokens: NEVER fetch Binance/Yahoo/DexScreener/GeckoTerminal
  const isLockedCustom =
    Boolean(options?.isAdminControlled) ||
    isTokenPriceLocked(sym) ||
    (marketType === 'futures' && readIsPairAdminControlled(sym));

  if (isLockedCustom && marketType !== 'stock') {
    return {
      candles: buildAdminControlledSeries(sym, estPrice, change24h, timeframe, targetCount),
      isRealMarketSeries: false,
      source: 'admin'
    };
  }

  // Known Binance symbols for crypto/futures klines
  const binanceMap: Record<string, string> = {
    BTC: 'BTCUSDT',
    ETH: 'ETHUSDT',
    SOL: 'SOLUSDT',
    BNB: 'BNBUSDT',
    LTC: 'LTCUSDT',
    TRX: 'TRXUSDT',
    ZEC: 'ZECUSDT',
    DOT: 'DOTUSDT',
    XRP: 'XRPUSDT',
    ADA: 'ADAUSDT',
    DOGE: 'DOGEUSDT',
    PEPE: 'PEPEUSDT',
    BONK: 'BONKUSDT',
    ARB: 'ARBUSDT',
    AVAX: 'AVAXUSDT',
    SUI: 'SUIUSDT',
    OP: 'OPUSDT',
    LINK: 'LINKUSDT',
    WIF: 'WIFUSDT',
    FLOKI: 'FLOKIUSDT',
    SHIB: 'SHIBUSDT',
    TON: 'TONUSDT',
    NEAR: 'NEARUSDT',
    POL: 'POLUSDT',
    MATIC: 'MATICUSDT',
    UNI: 'UNIUSDT',
    AAVE: 'AAVEUSDT',
    MKR: 'MKRUSDT',
    INJ: 'INJUSDT',
    APT: 'APTUSDT',
    TIA: 'TIAUSDT',
    SEI: 'SEIUSDT',
    FET: 'FETUSDT',
    RENDER: 'RENDERUSDT',
    WLD: 'WLDUSDT',
    JUP: 'JUPUSDT',
    PYTH: 'PYTHUSDT',
    ENA: 'ENAUSDT',
    PENDLE: 'PENDLEUSDT',
    ONDO: 'ONDOUSDT',
    TAO: 'TAOUSDT',
    STX: 'STXUSDT',
    IMX: 'IMXUSDT',
    GRT: 'GRTUSDT',
    LDO: 'LDOUSDT',
    CRV: 'CRVUSDT',
    SNX: 'SNXUSDT',
    COMP: 'COMPUSDT',
    SUSHI: 'SUSHIUSDT',
    CAKE: 'CAKEUSDT',
    GMX: 'GMXUSDT',
    DYDX: 'DYDXUSDT',
    STRK: 'STRKUSDT',
    ZK: 'ZKUSDT',
    EIGEN: 'EIGENUSDT',
    HYPE: 'HYPEUSDT',
    XMR: 'XMRUSDT',
    FTM: 'FTMUSDT',
    XLM: 'XLMUSDT',
    ALGO: 'ALGOUSDT',
    FIL: 'FILUSDT',
    HBAR: 'HBARUSDT',
    BCH: 'BCHUSDT',
    ICP: 'ICPUSDT',
    ETC: 'ETCUSDT',
    KAS: 'KASUSDT',
    MEME: 'MEMEUSDT',
    ANT: 'ANTUSDT'
  };

  const binanceInterval: Record<string, string> = {
    '1s': '1m',
    '1d': '1m',
    '5s': '1m',
    '5d': '1m',
    '15s': '1m',
    '15d': '1m',
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '30m': '30m',
    '1h': '1h',
    '1j': '1h',
    '1H': '1h',
    '2h': '2h',
    '2j': '2h',
    '2H': '2h',
    '4h': '4h',
    '4j': '4h',
    '4H': '4h',
    '6h': '6h',
    '6j': '6h',
    '6H': '6h',
    '8h': '8h',
    '8j': '8h',
    '8H': '8h',
    '12h': '12h',
    '12j': '12h',
    '12H': '12h',
    '1D': '1d',
    '3d': '3d',
    '3H': '3d',
    '3D': '3d',
    '1w': '1w',
    '1W': '1w',
    '1M': '1w'
  };

  const tfDurationMs = getTimeframeDurationMs(timeframe);
  const isSubMinuteTf = tfDurationMs < 60_000;

  const STOCK_CHART_SYMBOLS = new Set([
    'QQQ', 'SPY', 'NVDA', 'MU', 'AMD', 'SPCX', 'AAPL', 'SNDK',
    'TSLA', 'MSFT', 'GOOGL', 'AMZN', 'META', 'COIN',
    'GLD', 'SLV', 'USO', 'TLT',
    'BBCA', 'BBRI', 'BMRI', 'BBNI', 'AMMN', 'BREN', 'TLKM', 'ASII',
    'GOTO', 'BRIS', 'ADRO', 'ANTM', 'ICBP', 'INDF', 'UNVR', 'KLBF'
  ]);

  const hasValidContract = Boolean(
    contractAddress &&
    contractAddress.trim().length >= 20 &&
    !/^0x0+$/i.test(contractAddress.trim())
  );
  // Spot tokens with explicit non-major contracts must not be hijacked by an unrelated Futures pair config
  const shouldReadFuturesMeta = marketType === 'futures' || (marketType === 'spot' && !hasValidContract);
  const pairGlobalMeta = shouldReadFuturesMeta ? readPairGlobalSourceMeta(sym) : {};
  const cachedQuote = getCachedPrice(sym);
  const isStockSymbol = STOCK_CHART_SYMBOLS.has(sym) || Boolean(getStockBySymbol(sym));
  const customBinanceTicker =
    pairGlobalMeta.globalSymbol && /^[A-Z0-9]{2,15}$/i.test(pairGlobalMeta.globalSymbol.trim())
      ? pairGlobalMeta.globalSymbol.toUpperCase().trim()
      : '';
  const explicitBinanceAlias =
    sym === 'TRON' && (pairGlobalMeta.globalSource === 'binance' || customBinanceTicker === 'TRXUSDT')
      ? 'TRXUSDT'
      : '';
  const effectiveBinancePair =
    customBinanceTicker
      ? (customBinanceTicker.endsWith('USDT') ? customBinanceTicker : `${customBinanceTicker}USDT`)
      : (explicitBinanceAlias || binanceMap[sym]);

  const effectiveSource =
    pairGlobalMeta.globalSource && pairGlobalMeta.globalSource !== 'auto'
      ? pairGlobalMeta.globalSource
      : (cachedQuote?.source && cachedQuote.source !== 'baseline' ? cachedQuote.source : 'auto');

  const hasExplicitBinanceTicker = Boolean(
    customBinanceTicker &&
    customBinanceTicker.endsWith('USDT') &&
    !hasValidContract &&
    pairGlobalMeta.globalSource !== 'dexscreener' &&
    pairGlobalMeta.globalSource !== 'coingecko' &&
    pairGlobalMeta.globalSource !== 'yahoo'
  );

  // Respect explicit or active DexScreener / CoinGecko / Yahoo sources so Binance never mismatches live quote source
  const useBinanceCrypto =
    marketType !== 'stock' &&
    (hasExplicitBinanceTicker ||
      (effectiveSource !== 'dexscreener' &&
        effectiveSource !== 'coingecko' &&
        effectiveSource !== 'yahoo' &&
        Boolean(effectiveBinancePair)));
  const useStockBackend = marketType === 'stock' || effectiveSource === 'yahoo' || (isStockSymbol && !binanceMap[sym]);

  const snapLastCandleToEstimate = (series: ChartCandle[], targetEst: number): ChartCandle[] => {
    if (!targetEst || targetEst <= 0 || series.length === 0) return series;
    const lastIdx = series.length - 1;
    const last = series[lastIdx];
    const diffRatio = last.close > 0 ? Math.abs(last.close - targetEst) / Math.max(last.close, targetEst) : 0;
    const maxSnapRatio = hasExplicitBinanceTicker || (effectiveSource && effectiveSource !== 'baseline' && effectiveSource !== 'auto') ? 0.50 : 0.35;
    if (diffRatio <= maxSnapRatio) {
      const next = [...series];
      next[lastIdx] = {
        ...last,
        close: targetEst,
        high: Math.max(last.high, targetEst),
        low: Math.min(last.low, targetEst)
      };
      return next;
    }
    return series;
  };

  if (useBinanceCrypto && effectiveBinancePair) {
    try {
      const pair = effectiveBinancePair;
      const intv = isSubMinuteTf ? '1s' : (binanceInterval[timeframe] || '15m');
      const fetchLimit = isSubMinuteTf
        ? (tfDurationMs <= 1000 ? targetCount : tfDurationMs <= 5000 ? Math.min(300, targetCount * 5) : 500)
        : targetCount;
      let candles: ChartCandle[] = [];

      // 1. Prefer server klines proxy (handles Binance Vision + Binance USD-M Futures fapi for XMR/HYPE/ANT)
      if (isServerRpcProxyAvailable()) {
        try {
          const gSymParam = customBinanceTicker ? `&globalSymbol=${encodeURIComponent(customBinanceTicker)}` : '';
          const srvRes = await fetch(
            `/api/futures/klines/${encodeURIComponent(sym)}?interval=${encodeURIComponent(intv)}&limit=${fetchLimit}${gSymParam}`,
            { cache: 'no-store', signal: abortSignal }
          );
          if (srvRes.ok) {
            const srvJson = await srvRes.json().catch(() => null);
            if (srvJson?.success && Array.isArray(srvJson.candles) && srvJson.candles.length > 0) {
              candles = normalizeAndSortCandles(
                srvJson.candles.map((k: any) => ({
                  time: Number(k.time),
                  open: Number(k.open),
                  high: Number(k.high),
                  low: Number(k.low),
                  close: Number(k.close),
                  volume: Number(k.volume || 0)
                }))
              );
            }
          }
        } catch {}
      }

      // 2. Client direct fallback (data-api.binance.vision -> fapi.binance.com -> api.binance.com), rejecting delisted/stale feeds
      if (candles.length === 0) {
        const urls = isSubMinuteTf
          ? [`https://data-api.binance.vision/api/v3/klines?symbol=${pair}&interval=1s&limit=${fetchLimit}`]
          : [
              `https://data-api.binance.vision/api/v3/klines?symbol=${pair}&interval=${intv}&limit=${fetchLimit}`,
              `https://fapi.binance.com/fapi/v1/klines?symbol=${pair}&interval=${intv}&limit=${fetchLimit}`,
              `https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${intv}&limit=${fetchLimit}`
            ];
        const maxStaleAgeMs = isSubMinuteTf ? 120_000 : (intv === '1d' || intv === '3d' || intv === '1w') ? 72 * 3600_000 : 6 * 3600_000;
        for (const u of urls) {
          try {
            const res = await fetch(u, { signal: abortSignal });
            if (res.ok) {
              const raw = await res.json();
              if (Array.isArray(raw) && raw.length > 0) {
                const parsed = normalizeAndSortCandles(
                  raw.map((k: any) => ({
                    time: Number(k[0]),
                    open: parseFloat(k[1]),
                    high: parseFloat(k[2]),
                    low: parseFloat(k[3]),
                    close: parseFloat(k[4]),
                    volume: parseFloat(k[5])
                  }))
                );
                const totalVolUsd = parsed.reduce((acc, c, idx) => {
                  const qv = parseFloat(raw[idx]?.[7] || '0');
                  return acc + (Number.isFinite(qv) && qv > 0 ? qv : c.volume * c.close);
                }, 0);
                const latestTime = parsed[parsed.length - 1]?.time || 0;
                const isStale = latestTime <= 0 || (Date.now() - latestTime > maxStaleAgeMs);
                if (parsed.length > 0 && (isSubMinuteTf || totalVolUsd >= 500) && !isStale) {
                  candles = parsed;
                  break;
                }
              }
            }
          } catch {}
        }
      }

      if (candles.length > 0) {
        if (isSubMinuteTf) {
          // Aggregate real 1s Binance candles into 1s / 5s / 15s buckets
          const bucketMap = new Map<number, ChartCandle>();
          candles.forEach(c => {
            const bTime = Math.floor(c.time / tfDurationMs) * tfDurationMs;
            const ex = bucketMap.get(bTime);
            if (ex) {
              ex.high = Math.max(ex.high, c.high);
              ex.low = Math.min(ex.low, c.low);
              ex.close = c.close;
              ex.volume += c.volume;
            } else {
              bucketMap.set(bTime, {
                time: bTime,
                open: c.open,
                high: c.high,
                low: c.low,
                close: c.close,
                volume: c.volume
              });
            }
          });
          let agg = Array.from(bucketMap.values()).sort((a, b) => a.time - b.time).slice(-targetCount);
          if (agg.length >= 15) {
            agg = snapLastCandleToEstimate(agg, estPrice);
            return {
              candles: enrichWithIndicators(agg),
              isRealMarketSeries: true,
              source: 'binance'
            };
          }
          const anchorPrice =
            estPrice && estPrice > 0 && Math.abs(candles[candles.length - 1].close - estPrice) / Math.max(estPrice, 1e-12) <= 0.50
              ? estPrice
              : candles[candles.length - 1].close;
          return {
            candles: generateDeterministicPriceSeries(`${sym}:SUB`, anchorPrice, change24h, timeframe, targetCount),
            isRealMarketSeries: false,
            source: 'deterministic'
          };
        }

        candles = snapLastCandleToEstimate(candles, estPrice);
        return {
          candles: enrichWithIndicators(candles),
          isRealMarketSeries: true,
          source: 'binance'
        };
      }
    } catch {
      if (abortSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      // Fallback
    }
  } else if (useStockBackend) {
    const stockApiBase = resolveStockApiBaseUrl();
    const stockMeta = getStockBySymbol(sym);
    const tfTag = getStockTimeframeSeedTag(timeframe);
    const stockSeedPrefix = marketMode === 'perps' ? `STOCK:PERPS:${sym}` : `STOCK:${sym}`;
    const cacheKey = `${sym}:${tfTag}:${marketMode}`;

    const applyPerpsBasis = (baseCandles: ChartCandle[]): ChartCandle[] => {
      if (marketMode !== 'perps' || baseCandles.length === 0) return baseCandles;
      const seedBase = sym.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 31);
      const len = baseCandles.length;
      return baseCandles.map((c, idx) => {
        // Subtle 24x7 Perpetual Mark-Price funding basis wave (+0.08% to +0.28% max) concentrated near active bars
        const recency = 0.35 + 0.65 * (idx / Math.max(1, len - 1));
        const wave = Math.sin(idx * 0.55 + seedBase * 0.13) * 0.0022 * recency;
        const spreadBoost = 0.0007 * recency;
        const factor = 1 + wave;
        const open = c.open * factor;
        const close = c.close * (1 + wave * 1.15);
        const high = Math.max(open, close, c.high * factor * (1 + spreadBoost));
        const low = Math.max(1e-9, Math.min(open, close, c.low * factor * (1 - spreadBoost)));
        return {
          ...c,
          open,
          high,
          low,
          close,
          volume: Math.round((c.volume || 100) * 1.38)
        };
      });
    };

    if (stockApiBase !== null) {
      try {
        const qs = new URLSearchParams({ timeframe });
        if (stockMeta?.yahooSymbol) qs.set('yahooSymbol', stockMeta.yahooSymbol);
        if (stockMeta?.region) qs.set('region', stockMeta.region);
        const res = await fetch(`${stockApiBase}/api/stocks/chart/${encodeURIComponent(sym)}?${qs.toString()}`, {
          cache: 'no-store',
          signal: abortSignal
        });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json();
          if (data?.success && Array.isArray(data.candles) && data.candles.length > 0) {
            let candles = normalizeAndSortCandles(
              data.candles.map((k: any) => ({
                time: Number(k.time),
                open: Number(k.open),
                high: Number(k.high),
                low: Number(k.low),
                close: Number(k.close),
                volume: Number(k.volume || 0)
              }))
            );

            if (candles.length > 0) {
              // Cache pure spot Yahoo series for instant timeframe toggling & offline resilience
              clientStockChartCache.set(`${sym}:${tfTag}:spot`, { ts: Date.now(), candles: candles.map(c => ({ ...c })), source: 'yahoo' });

              if (isSubMinuteTf) {
                const anchorPrice =
                  estPrice && estPrice > 0 && Math.abs(candles[candles.length - 1].close - estPrice) / Math.max(estPrice, 1e-12) <= 0.1
                    ? estPrice
                    : candles[candles.length - 1].close;
                return {
                  candles: generateDeterministicPriceSeries(`${stockSeedPrefix}:SUB:${tfTag}`, anchorPrice, change24h, timeframe, targetCount),
                  isRealMarketSeries: false,
                  source: 'deterministic'
                };
              }

              candles = applyPerpsBasis(candles);
              candles = snapLastCandleToEstimate(candles, estPrice);
              return {
                candles: enrichWithIndicators(candles),
                isRealMarketSeries: true,
                source: 'yahoo'
              };
            }
          }
        }
      } catch {
        if (abortSignal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
      }
    }

    // Serve recently cached real Yahoo candles if upstream temporarily fails
    const staleSpot = clientStockChartCache.get(`${sym}:${tfTag}:spot`) || clientStockChartCache.get(cacheKey);
    if (staleSpot && staleSpot.candles.length > 0 && Date.now() - staleSpot.ts < 30 * 60_000) {
      if (isSubMinuteTf) {
        const anchorPrice = estPrice > 0 ? estPrice : staleSpot.candles[staleSpot.candles.length - 1].close;
        return {
          candles: generateDeterministicPriceSeries(`${stockSeedPrefix}:SUB:${tfTag}`, anchorPrice, change24h, timeframe, targetCount),
          isRealMarketSeries: false,
          source: 'deterministic'
        };
      }
      const adapted = snapLastCandleToEstimate(applyPerpsBasis(staleSpot.candles.map(c => ({ ...c }))), estPrice);
      return {
        candles: enrichWithIndicators(adapted),
        isRealMarketSeries: true,
        source: 'yahoo'
      };
    }

    // Clean, realistic fallback series keyed distinctly by symbol + mode (spot/perps) + timeframe
    return {
      candles: generateDeterministicPriceSeries(stockSeedPrefix, estPrice, change24h, timeframe, targetCount),
      isRealMarketSeries: false,
      source: 'deterministic'
    };
  }

  if (abortSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  // Try CoinGecko OHLC first when globalSource is explicitly coingecko
  if (!useStockBackend && effectiveSource === 'coingecko' && !isSubMinuteTf) {
    const cgIdMapEarly: Record<string, string> = {
      BGB: 'bitget-token', MNT: 'mantle', FTM: 'fantom', DAI: 'dai', CAKE: 'pancakeswap-token',
      FET: 'fetch-ai', RENDER: 'render-token', WLD: 'worldcoin-wld', PYTH: 'pyth-network',
      ENA: 'ethena', PENDLE: 'pendle', ONDO: 'ondo-finance', TAO: 'bittensor', STX: 'blockstack',
      IMX: 'immutable-x', GRT: 'the-graph', LDO: 'lido-dao', CRV: 'curve-dao-token',
      SNX: 'havven', COMP: 'compound-governance-token', SUSHI: 'sushi', STRK: 'starknet',
      ZK: 'zksync', EIGEN: 'eigenlayer', DYDX: 'dydx-chain', GMX: 'gmx', KAS: 'kaspa',
      XLM: 'stellar', ALGO: 'algorand', FIL: 'filecoin', HBAR: 'hedera-hashgraph',
      BCH: 'bitcoin-cash', ICP: 'internet-computer', ETC: 'ethereum-classic', HYPE: 'hyperliquid',
      XMR: 'monero', XAUT: 'tether-gold', OKB: 'okb', CRO: 'crypto-com-chain'
    };
    const cgId = (pairGlobalMeta.globalSource === 'coingecko' && pairGlobalMeta.globalSymbol)
      ? pairGlobalMeta.globalSymbol.toLowerCase().trim()
      : cgIdMapEarly[sym];
    if (cgId) {
      try {
        const cgDays = tfDurationMs >= 86_400_000 ? 30 : tfDurationMs >= 4 * 3600_000 ? 7 : 1;
        const cgRes = await fetch(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(cgId)}/ohlc?vs_currency=usd&days=${cgDays}`, {
          signal: abortSignal
        });
        if (cgRes.ok) {
          const rawOhlc = await cgRes.json();
          if (Array.isArray(rawOhlc) && rawOhlc.length >= 12) {
            let cgCandles = normalizeAndSortCandles(
              rawOhlc.map((row: any) => ({
                time: Number(row[0]),
                open: Number(row[1]),
                high: Number(row[2]),
                low: Number(row[3]),
                close: Number(row[4]),
                volume: Math.max(100, Math.round(Math.abs(Number(row[4]) - Number(row[1])) / Math.max(Number(row[1]), 1e-9) * 500000))
              }))
            ).slice(-targetCount);
            const tailClose = cgCandles[cgCandles.length - 1]?.close || 0;
            const estDiff = estPrice > 0 && tailClose > 0 ? Math.abs(tailClose - estPrice) / Math.max(estPrice, tailClose) : 0;
            if (cgCandles.length >= 12 && estDiff <= 0.15) {
              cgCandles = snapLastCandleToEstimate(cgCandles, estPrice);
              return {
                candles: enrichWithIndicators(cgCandles),
                isRealMarketSeries: true,
                source: 'coingecko'
              };
            }
          }
        }
      } catch {
        if (abortSignal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
      }
    }
  }

  // Try live GeckoTerminal Pool OHLCV for DEX / Memecoin / Futures tokens (auto-resolving pool via DexScreener when needed)
  const effectiveContractForDex = hasValidContract
    ? contractAddress
    : (pairGlobalMeta.contractAddress && pairGlobalMeta.contractAddress.trim().length >= 20 ? pairGlobalMeta.contractAddress.trim() : undefined);
  if (!useStockBackend && !useBinanceCrypto) {
    try {
      let resolvedPairAddress = pairAddress || '';
      let resolvedNetworkId = networkId || pairGlobalMeta.networkId || '';

      if (!resolvedPairAddress || !resolvedNetworkId) {
        const cached = getCachedPrice(sym);
        if (cached?.source === 'dexscreener' && cached?.pairAddress && cached?.chainId) {
          resolvedPairAddress = cached.pairAddress;
          resolvedNetworkId = cached.chainId;
        }
      }

      if (!resolvedPairAddress || !resolvedNetworkId) {
        const { findDexPair } = await import('./dexTradesService');
        const discovered = await findDexPair({
          contractAddress: effectiveContractForDex,
          symbol: sym,
          networkId: resolvedNetworkId || undefined
        });
        if (abortSignal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        if (discovered?.pairAddress && discovered?.chainId) {
          resolvedPairAddress = discovered.pairAddress;
          resolvedNetworkId = discovered.chainId;
        }
      }

      if (resolvedPairAddress && resolvedNetworkId) {
        const gtCandles = await fetchRealGeckoTerminalKline(resolvedNetworkId, resolvedPairAddress, timeframe);
        if (abortSignal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        if (gtCandles && gtCandles.length >= 12) {
          let fullSeries = normalizeAndSortCandles(gtCandles.map(c => ({ ...c })));

          // Left-pad cleanly on uniform tfDurationMs steps if fewer than targetCount bars
          if (fullSeries.length > 0 && fullSeries.length < targetCount) {
            const missingCount = targetCount - fullSeries.length;
            const stepMs = Math.max(60_000, tfDurationMs);
            const firstCandle = fullSeries[0];
            const anchorOpen = firstCandle.open > 0 ? firstCandle.open : firstCandle.close;
            const leadInRaw = generateDeterministicPriceSeries(`${sym}:PAD`, anchorOpen, 0, timeframe, Math.max(30, missingCount));
            const leadInTail = leadInRaw.slice(-missingCount);
            const lastLeadClose = leadInTail[leadInTail.length - 1]?.close || anchorOpen;
            const alignScale = lastLeadClose > 0 ? anchorOpen / lastLeadClose : 1;
            const paddedLead = leadInTail.map((c, idx) => ({
              time: firstCandle.time - (leadInTail.length - idx) * stepMs,
              open: c.open * alignScale,
              high: c.high * alignScale,
              low: c.low * alignScale,
              close: idx === leadInTail.length - 1 ? anchorOpen : c.close * alignScale,
              volume: Math.max(1, Math.round((firstCandle.volume || 50) * (0.4 + (idx % 4) * 0.15)))
            }));
            fullSeries = normalizeAndSortCandles([...paddedLead, ...fullSeries]).slice(-targetCount);
          }

          if (fullSeries.length > 0) {
            if (isSubMinuteTf) {
              const anchorPrice =
                estPrice && estPrice > 0 && Math.abs(fullSeries[fullSeries.length - 1].close - estPrice) / Math.max(estPrice, 1e-12) <= 0.1
                  ? estPrice
                  : fullSeries[fullSeries.length - 1].close;
              return {
                candles: generateDeterministicPriceSeries(`${sym}:SUB`, anchorPrice, change24h, timeframe, targetCount),
                isRealMarketSeries: false,
                source: 'deterministic'
              };
            }

            fullSeries = snapLastCandleToEstimate(fullSeries, estPrice);
            return {
              candles: enrichWithIndicators(fullSeries),
              isRealMarketSeries: true,
              source: 'geckoterminal'
            };
          }
        }
      }
    } catch {
      if (abortSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      // Fall back cleanly below
    }
  }

  // Try CoinGecko OHLC for CoinGecko-sourced tokens or delisted Binance tickers (e.g. BGB, MNT, FTM) when not sub-minute
  if (!useStockBackend && (effectiveSource === 'coingecko' || (useBinanceCrypto && !hasValidContract)) && !isSubMinuteTf) {
    const cgIdMap: Record<string, string> = {
      BGB: 'bitget-token', MNT: 'mantle', FTM: 'fantom', DAI: 'dai', CAKE: 'pancakeswap-token',
      FET: 'fetch-ai', RENDER: 'render-token', WLD: 'worldcoin-wld', PYTH: 'pyth-network',
      ENA: 'ethena', PENDLE: 'pendle', ONDO: 'ondo-finance', TAO: 'bittensor', STX: 'blockstack',
      IMX: 'immutable-x', GRT: 'the-graph', LDO: 'lido-dao', CRV: 'curve-dao-token',
      SNX: 'havven', COMP: 'compound-governance-token', SUSHI: 'sushi', STRK: 'starknet',
      ZK: 'zksync', EIGEN: 'eigenlayer', DYDX: 'dydx-chain', GMX: 'gmx', KAS: 'kaspa',
      XLM: 'stellar', ALGO: 'algorand', FIL: 'filecoin', HBAR: 'hedera-hashgraph',
      BCH: 'bitcoin-cash', ICP: 'internet-computer', ETC: 'ethereum-classic', HYPE: 'hyperliquid',
      XMR: 'monero', XAUT: 'tether-gold', OKB: 'okb', CRO: 'crypto-com-chain'
    };
    const cgId = (pairGlobalMeta.globalSource === 'coingecko' && pairGlobalMeta.globalSymbol)
      ? pairGlobalMeta.globalSymbol.toLowerCase().trim()
      : cgIdMap[sym];
    if (cgId) {
      try {
        const cgDays = tfDurationMs >= 86_400_000 ? 30 : tfDurationMs >= 4 * 3600_000 ? 7 : 1;
        const cgRes = await fetch(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(cgId)}/ohlc?vs_currency=usd&days=${cgDays}`, {
          signal: abortSignal
        });
        if (cgRes.ok) {
          const rawOhlc = await cgRes.json();
          if (Array.isArray(rawOhlc) && rawOhlc.length >= 12) {
            let cgCandles = normalizeAndSortCandles(
              rawOhlc.map((row: any) => ({
                time: Number(row[0]),
                open: Number(row[1]),
                high: Number(row[2]),
                low: Number(row[3]),
                close: Number(row[4]),
                volume: Math.max(100, Math.round(Math.abs(Number(row[4]) - Number(row[1])) / Math.max(Number(row[1]), 1e-9) * 500000))
              }))
            ).slice(-targetCount);
            const tailClose = cgCandles[cgCandles.length - 1]?.close || 0;
            const estDiff = estPrice > 0 && tailClose > 0 ? Math.abs(tailClose - estPrice) / Math.max(estPrice, tailClose) : 0;
            if (cgCandles.length >= 12 && estDiff <= 0.1) {
              cgCandles = snapLastCandleToEstimate(cgCandles, estPrice);
              return {
                candles: enrichWithIndicators(cgCandles),
                isRealMarketSeries: true,
                source: 'coingecko'
              };
            }
          }
        }
      } catch {
        if (abortSignal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
      }
    }
  }

  // Fallback to high-fidelity deterministic series keyed strictly by symbol (stock branch already returned above)
  return {
    candles: generateDeterministicPriceSeries(sym, estPrice, change24h, timeframe, targetCount),
    isRealMarketSeries: false,
    source: 'deterministic'
  };
}
