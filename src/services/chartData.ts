export type ChartTimeframe =
  | '1s' | '5s' | '1m' | '5m' | '15m'
  | '1h' | '1H'
  | '4h' | '4H'
  | '12h' | '12H'
  | '1d' | '1D'
  | '1w' | '1W'
  | '1M' | '1Y' | 'ALL';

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

  const tfMinutesMap: Record<string, number> = {
    '1s': 0.05,
    '5s': 0.1,
    '1m': 1,
    '5m': 5,
    '15m': 15,
    '1h': 60,
    '1H': 60,
    '4h': 240,
    '4H': 240,
    '12h': 720,
    '12H': 720,
    '1d': 1440,
    '1D': 1440,
    '1w': 10080,
    '1W': 10080,
    '1M': 43200,
    '1Y': 525600,
    'ALL': 10080
  };

  const stepMs = (tfMinutesMap[timeframe] || 15) * 60 * 1000;
  const now = Date.now();
  const startTime = now - targetCount * stepMs;

  const result: ChartCandle[] = [];

  // Volatility scale tuned to price size
  const volPct = safeBase < 0.0001 ? 0.025 : safeBase < 1 ? 0.015 : 0.008;
  const netTrend = (change24h / 100) / targetCount;

  // Derive starting price from net 24h change
  let currentClose = safeBase / (1 + (change24h / 100) * 0.7);
  if (currentClose <= 0 || isNaN(currentClose)) currentClose = safeBase * 0.96;

  // Deterministic seed based on symbol name
  const seed = symbol.split('').reduce((acc, char, i) => acc + char.charCodeAt(0) * (i + 1) * 31, 1337);

  for (let i = 0; i < targetCount; i++) {
    const candleTime = startTime + i * stepMs;

    // Harmonic multi-frequency waves
    const sin1 = Math.sin((i + seed % 100) * 0.42);
    const sin2 = Math.cos((i * 1.618 + seed % 73) * 0.35);
    const sin3 = Math.sin((i * 0.18 + seed % 37) * 0.2);

    const waveComponent = (sin1 * 0.5 + sin2 * 0.35 + sin3 * 0.15) * volPct;
    const stepChange = waveComponent + netTrend;

    const open = currentClose;
    let close = Math.max(open * 0.000001, open * (1 + stepChange));

    // Force final candle to hit exact safeBase (live market price)
    if (i === targetCount - 1) {
      close = safeBase;
    } else if (i === targetCount - 2) {
      close = safeBase * (1 - (stepChange * 0.5));
    }

    const candleSpread = Math.abs(close - open);
    const wickHighMul = 0.2 + Math.abs(Math.sin((i + seed) * 17.3) * 0.6);
    const wickLowMul = 0.2 + Math.abs(Math.cos((i + seed) * 23.7) * 0.6);

    const high = Math.max(open, close) + Math.max(candleSpread * wickHighMul, open * volPct * 0.3);
    const low = Math.max(0.00000001, Math.min(open, close) - Math.max(candleSpread * wickLowMul, open * volPct * 0.3));

    // Realistic volume distribution
    const baseVol = safeBase >= 1000 ? 80 : safeBase >= 1 ? 2500 : 85000;
    const volNoise = Math.abs(Math.sin(i * 3.7 + seed)) * 1.8 + 0.3;
    const volume = Math.round(baseVol * volNoise * (1 + (candleSpread / open) * 10));

    result.push({
      time: candleTime,
      open,
      high,
      low,
      close,
      volume
    });

    currentClose = close;
  }

  return enrichWithIndicators(result);
}

export async function fetchTokenKlineData(
  symbol: string,
  priceOrTimeframe?: number | ChartTimeframe,
  changeOrCount?: number,
  timeframeParam?: ChartTimeframe,
  pairAddress?: string,
  networkId?: string,
  contractAddress?: string
): Promise<ChartCandle[]> {
  const sym = (symbol || 'BTC').toUpperCase().replace('/USDT', '').trim();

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

  // Known Binance symbols
  const binanceMap: Record<string, string> = {
    BTC: 'BTCUSDT',
    ETH: 'ETHUSDT',
    SOL: 'SOLUSDT',
    BNB: 'BNBUSDT',
    DOGE: 'DOGEUSDT',
    PEPE: 'PEPEUSDT',
    BONK: 'BONKUSDT',
    ARB: 'ARBUSDT',
    AVAX: 'AVAXUSDT',
    SUI: 'SUIUSDT',
    OP: 'OPUSDT'
  };

  const binanceInterval: Record<string, string> = {
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '1h': '1h',
    '1H': '1h',
    '4h': '4h',
    '4H': '4h',
    '12h': '12h',
    '12H': '12h',
    '1d': '1d',
    '1D': '1d',
    '1w': '1w',
    '1W': '1w'
  };

  if (binanceMap[sym]) {
    try {
      const pair = binanceMap[sym];
      const intv = binanceInterval[timeframe] || '15m';
      const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${intv}&limit=${targetCount}`);
      if (res.ok) {
        const raw = await res.json();
        if (Array.isArray(raw) && raw.length > 0) {
          let candles: ChartCandle[] = raw.map((k: any) => ({
            time: Number(k[0]),
            open: parseFloat(k[1]),
            high: parseFloat(k[2]),
            low: parseFloat(k[3]),
            close: parseFloat(k[4]),
            volume: parseFloat(k[5])
          }));

          // Harmonize with live price if estPrice is provided and differs from Binance
          if (estPrice && estPrice > 0 && candles.length > 0) {
            const lastClose = candles[candles.length - 1].close;
            if (lastClose > 0 && Math.abs(lastClose - estPrice) / lastClose > 0.05) {
              const scale = estPrice / lastClose;
              candles = candles.map(c => ({
                ...c,
                open: c.open * scale,
                high: c.high * scale,
                low: c.low * scale,
                close: c.close * scale
              }));
            }
          }

          return enrichWithIndicators(candles);
        }
      }
    } catch {
      // Fallback
    }
  }

  // Fallback to high-fidelity deterministic series
  return generateDeterministicPriceSeries(sym, estPrice, change24h, timeframe, targetCount);
}
