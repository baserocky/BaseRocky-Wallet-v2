export type ChartTimeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d' | '1w';

export interface ChartCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma7?: number;
  ma25?: number;
  ema9?: number;
  ema21?: number;
  rsi?: number;
}

export function enrichWithIndicators(candles: ChartCandle[]): ChartCandle[] {
  if (!candles || candles.length === 0) return [];

  const closes = candles.map(c => c.close);

  // Simple Moving Averages (MA 7 and MA 25)
  const calculateSMA = (period: number): (number | undefined)[] => {
    return closes.map((_, idx, arr) => {
      if (idx < period - 1) return undefined;
      const slice = arr.slice(idx - period + 1, idx + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      return sum / period;
    });
  };

  const ma7s = calculateSMA(7);
  const ma25s = calculateSMA(25);

  // Exponential Moving Averages (EMA 9 and EMA 21)
  const calculateEMA = (period: number): (number | undefined)[] => {
    const k = 2 / (period + 1);
    let ema: number | undefined = undefined;
    return closes.map((close, idx) => {
      if (idx < period - 1) return undefined;
      if (ema === undefined) {
        // Seed with SMA
        const sum = closes.slice(0, period).reduce((a, b) => a + b, 0);
        ema = sum / period;
        return ema;
      }
      ema = close * k + ema * (1 - k);
      return ema;
    });
  };

  const ema9s = calculateEMA(9);
  const ema21s = calculateEMA(21);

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
    ema9: ema9s[i],
    ema21: ema21s[i],
    rsi: rsis[i]
  }));
}

export function generateDeterministicPriceSeries(
  basePrice: number,
  count: number = 60,
  timeframe: ChartTimeframe = '15m'
): ChartCandle[] {
  const result: ChartCandle[] = [];
  const safeBase = basePrice > 0 ? basePrice : 100;
  
  const tfMinutes: Record<ChartTimeframe, number> = {
    '1m': 1,
    '5m': 5,
    '15m': 15,
    '1h': 60,
    '4h': 240,
    '1d': 1440,
    '1w': 10080
  };
  const stepMs = (tfMinutes[timeframe] || 15) * 60 * 1000;
  const now = Date.now();
  const startTime = now - count * stepMs;

  let currentClose = safeBase * 0.95;

  for (let i = 0; i < count; i++) {
    const candleTime = startTime + i * stepMs;
    // Deterministic sine wave + pseudo-random walk
    const trendFactor = Math.sin((i / count) * Math.PI * 2) * 0.02;
    const randomStep = ((Math.sin(i * 997.3) * 10000) % 1) * 0.015 - 0.007;
    const changePct = trendFactor + randomStep;

    const open = currentClose;
    const close = Math.max(open * 0.0001, open * (1 + changePct));
    const spread = Math.abs(close - open);
    const high = Math.max(open, close) + spread * (0.3 + Math.abs((Math.sin(i * 133.7) * 1000) % 0.5));
    const low = Math.max(0.000001, Math.min(open, close) - spread * (0.3 + Math.abs((Math.cos(i * 77.1) * 1000) % 0.5)));
    const volume = Math.round(10000 + Math.abs(Math.sin(i * 43.1) * 90000) * (safeBase > 100 ? 5 : 500));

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

  // Ensure last candle close aligns near target current price
  if (result.length > 0 && safeBase > 0) {
    const last = result[result.length - 1];
    last.close = safeBase;
    last.high = Math.max(last.high, safeBase);
    last.low = Math.min(last.low, safeBase);
  }

  return enrichWithIndicators(result);
}

export async function fetchTokenKlineData(
  symbol: string,
  timeframe: ChartTimeframe = '15m',
  count: number = 60
): Promise<ChartCandle[]> {
  const sym = symbol.toUpperCase().replace('/USDT', '').trim();

  // Price base estimates
  let estPrice = 1.0;
  if (sym === 'BTC') estPrice = 81014;
  else if (sym === 'ETH') estPrice = 2650;
  else if (sym === 'SOL') estPrice = 182.5;
  else if (sym === 'BROCK') estPrice = 0.00045;
  else if (sym === 'BNB') estPrice = 590.2;
  else if (sym === 'ARB') estPrice = 0.78;
  else if (sym === 'DOGE') estPrice = 0.142;
  else if (sym === 'PEPE') estPrice = 0.0000105;

  // Try Binance public API for major pairs if reachable
  const binanceMap: Record<string, string> = {
    BTC: 'BTCUSDT',
    ETH: 'ETHUSDT',
    SOL: 'SOLUSDT',
    BNB: 'BNBUSDT',
    DOGE: 'DOGEUSDT'
  };

  const binanceInterval: Record<ChartTimeframe, string> = {
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '1h': '1h',
    '4h': '4h',
    '1d': '1d',
    '1w': '1w'
  };

  if (binanceMap[sym]) {
    try {
      const pair = binanceMap[sym];
      const intv = binanceInterval[timeframe] || '15m';
      const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${intv}&limit=${count}`);
      if (res.ok) {
        const raw = await res.json();
        if (Array.isArray(raw) && raw.length > 0) {
          const candles: ChartCandle[] = raw.map((k: any) => ({
            time: Number(k[0]),
            open: parseFloat(k[1]),
            high: parseFloat(k[2]),
            low: parseFloat(k[3]),
            close: parseFloat(k[4]),
            volume: parseFloat(k[5])
          }));
          return enrichWithIndicators(candles);
        }
      }
    } catch {
      // Fallback
    }
  }

  // Deterministic fallback
  return generateDeterministicPriceSeries(estPrice, count, timeframe);
}
