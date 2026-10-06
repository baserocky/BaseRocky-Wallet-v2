/**
 * Price History, Candlestick & Technical Chart Service
 */

export interface ChartCandle {
  timestamp: number;
  timeLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma7?: number;
  ma25?: number;
  ma99?: number;
  ema?: number;
  rsi?: number;
  bollinger?: {
    upper: number;
    middle: number;
    lower: number;
  };
  macd?: {
    macd: number;
    signal: number;
    hist: number;
  };
}

export type ChartTimeframe = '1s' | '5s' | '1m' | '5m' | '15m' | '1H' | '4H' | '12H' | '1D' | '1W' | '1M' | '1Y' | 'ALL';

/**
 * Procedurally generates realistic, continuous price series based on current live price and 24h delta.
 */
export function generateDeterministicPriceSeries(
  symbol: string,
  currentPrice: number,
  change24h: number,
  timeframe: ChartTimeframe
): ChartCandle[] {
  let count = 48;
  let intervalMs = 15 * 60 * 1000; // 15 mins for 1D
  let volatility = 0.012;

  switch (timeframe) {
    case '1s':
    case '5s':
    case '1m':
      count = 50;
      intervalMs = 60 * 1000;
      volatility = 0.005;
      break;
    case '5m':
      count = 48;
      intervalMs = 5 * 60 * 1000;
      volatility = 0.008;
      break;
    case '15m':
      count = 48;
      intervalMs = 15 * 60 * 1000;
      volatility = 0.011;
      break;
    case '1H':
      count = 60;
      intervalMs = 60 * 1000;
      volatility = 0.003;
      break;
    case '4H':
      count = 48;
      intervalMs = 5 * 60 * 1000;
      volatility = 0.008;
      break;
    case '12H':
      count = 48;
      intervalMs = 15 * 60 * 1000;
      volatility = 0.012;
      break;
    case '1D':
      count = 48;
      intervalMs = 30 * 60 * 1000;
      volatility = 0.015;
      break;
    case '1W':
      count = 56;
      intervalMs = 3 * 3600 * 1000;
      volatility = 0.035;
      break;
    case '1M':
      count = 60;
      intervalMs = 12 * 3600 * 1000;
      volatility = 0.07;
      break;
    case '1Y':
      count = 52;
      intervalMs = 7 * 24 * 3600 * 1000;
      volatility = 0.22;
      break;
    case 'ALL':
      count = 60;
      intervalMs = 30 * 24 * 3600 * 1000;
      volatility = 0.45;
      break;
  }

  // Generate seed from symbol string
  const sym = symbol || 'TOKEN';
  let seed = 0;
  for (let i = 0; i < sym.length; i++) {
    seed = (seed << 5) - seed + sym.charCodeAt(i);
    seed |= 0;
  }
  const pseudoRandom = (offset: number) => {
    const x = Math.sin(seed + offset) * 10000;
    return x - Math.floor(x);
  };

  const now = Date.now();

  // If price is 0 (e.g. unlisted token), generate clean zero candles
  if (!currentPrice || currentPrice <= 0) {
    const zeroCandles: ChartCandle[] = [];
    for (let i = 0; i < count; i++) {
      const t = now - (count - 1 - i) * intervalMs;
      const d = new Date(t);
      let timeLabel = '';
      if (timeframe === '1H' || timeframe === '1D') {
        timeLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } else if (timeframe === '1W' || timeframe === '1M') {
        timeLabel = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      } else {
        timeLabel = d.toLocaleDateString([], { month: 'short', year: '2-digit' });
      }

      zeroCandles.push({
        timestamp: t,
        timeLabel,
        open: 0,
        high: 0,
        low: 0,
        close: 0,
        volume: 0,
        ma7: 0,
        ma25: 0,
        ma99: 0,
        ema: 0,
        rsi: 50
      });
    }
    return zeroCandles;
  }

  const rawPoints: { time: number; price: number; vol: number }[] = [];

  // Determine starting price relative to change24h
  const netDriftFactor = (change24h / 100) * (timeframe === '1H' ? 0.2 : timeframe === '1D' ? 1.0 : timeframe === '1W' ? 1.8 : 3.2);
  const startBasePrice = currentPrice / (1 + netDriftFactor);

  let runningPrice = startBasePrice;

  for (let i = 0; i < count; i++) {
    const t = now - (count - 1 - i) * intervalMs;
    const progress = i / (count - 1);
    
    // Controlled Brownian bridge towards currentPrice
    const targetPrice = startBasePrice + (currentPrice - startBasePrice) * progress;
    const wave = Math.sin(progress * Math.PI * 3 + pseudoRandom(i * 3) * 2) * (currentPrice * volatility * 0.4);
    const noise = (pseudoRandom(i * 7 + 13) - 0.48) * (currentPrice * volatility);

    if (i === count - 1) {
      runningPrice = currentPrice;
    } else {
      runningPrice = Math.max(currentPrice * 0.05, targetPrice + wave + noise);
    }

    const baseVol = currentPrice > 1000 ? 120 : currentPrice > 1 ? 45000 : 2500000;
    const volNoise = (0.5 + pseudoRandom(i * 11)) * baseVol;

    rawPoints.push({
      time: t,
      price: runningPrice,
      vol: volNoise
    });
  }

  // Ensure last point is strictly currentPrice
  if (rawPoints.length > 0) {
    rawPoints[rawPoints.length - 1].price = currentPrice;
  }

  // Convert to Candlestick format
  const candles: ChartCandle[] = rawPoints.map((pt, idx) => {
    const prevPrice = idx === 0 ? pt.price * 0.998 : rawPoints[idx - 1].price;
    const open = prevPrice;
    const close = pt.price;
    const high = Math.max(open, close) * (1 + pseudoRandom(idx * 17) * volatility * 0.35);
    const low = Math.min(open, close) * (1 - pseudoRandom(idx * 19) * volatility * 0.35);

    const d = new Date(pt.time);
    let timeLabel = '';
    if (timeframe === '1H') {
      timeLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (timeframe === '1D') {
      timeLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (timeframe === '1W' || timeframe === '1M') {
      timeLabel = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } else {
      timeLabel = d.toLocaleDateString([], { month: 'short', year: '2-digit' });
    }

    return {
      timestamp: pt.time,
      timeLabel,
      open,
      high,
      low,
      close,
      volume: pt.vol
    };
  });

  return enrichWithIndicators(candles);
}

/**
 * Calculates MA7, MA25, MA99, EMA12, Bollinger Bands (20,2), RSI14, and MACD(12,26,9)
 */
export function enrichWithIndicators(candles: ChartCandle[]): ChartCandle[] {
  if (!candles || !Array.isArray(candles) || !candles.length) return candles || [];

  // 1. Moving Averages & Bollinger Bands (Period 20)
  for (let i = 0; i < candles.length; i++) {
    // MA7
    if (i >= 6) {
      let sum7 = 0;
      for (let k = i - 6; k <= i; k++) sum7 += candles[k].close;
      candles[i].ma7 = sum7 / 7;
    }
    // MA25
    if (i >= 24) {
      let sum25 = 0;
      for (let k = i - 24; k <= i; k++) sum25 += candles[k].close;
      candles[i].ma25 = sum25 / 25;
    }
    // MA99
    if (i >= 30) {
      const window = Math.min(i + 1, 99);
      let sum99 = 0;
      for (let k = i - window + 1; k <= i; k++) sum99 += candles[k].close;
      candles[i].ma99 = sum99 / window;
    }

    // Bollinger Bands (20, 2)
    const bbPeriod = Math.min(i + 1, 20);
    if (bbPeriod >= 5) {
      let bbSum = 0;
      for (let k = i - bbPeriod + 1; k <= i; k++) bbSum += candles[k].close;
      const middle = bbSum / bbPeriod;

      let varianceSum = 0;
      for (let k = i - bbPeriod + 1; k <= i; k++) {
        varianceSum += Math.pow(candles[k].close - middle, 2);
      }
      const stdDev = Math.sqrt(varianceSum / bbPeriod);
      candles[i].bollinger = {
        middle,
        upper: middle + stdDev * 2,
        lower: Math.max(0, middle - stdDev * 2)
      };
    }
  }

  // 2. Exponential Moving Average (EMA 12)
  const k12 = 2 / (12 + 1);
  let prevEma = candles[0].close;
  candles[0].ema = prevEma;
  for (let i = 1; i < candles.length; i++) {
    prevEma = (candles[i].close * k12) + (prevEma * (1 - k12));
    candles[i].ema = prevEma;
  }

  // 3. Relative Strength Index (RSI 14)
  const rsiPeriod = 14;
  let gains: number[] = [];
  let losses: number[] = [];

  for (let i = 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    gains.push(Math.max(0, diff));
    losses.push(Math.max(0, -diff));
  }

  for (let i = 0; i < candles.length; i++) {
    if (i < 5) {
      candles[i].rsi = 50;
      continue;
    }
    const currentWindow = Math.min(i, rsiPeriod);
    const recentGains = gains.slice(Math.max(0, i - currentWindow), i);
    const recentLosses = losses.slice(Math.max(0, i - currentWindow), i);

    const avgGain = recentGains.reduce((a, b) => a + b, 0) / (recentGains.length || 1);
    const avgLoss = recentLosses.reduce((a, b) => a + b, 0) / (recentLosses.length || 1);

    if (avgLoss === 0) {
      candles[i].rsi = 100;
    } else {
      const rs = avgGain / avgLoss;
      candles[i].rsi = parseFloat((100 - (100 / (1 + rs))).toFixed(1));
    }
  }

  // 4. MACD (12, 26, 9)
  const k26 = 2 / (26 + 1);
  let ema26 = candles[0].close;
  const macdLine: number[] = [];

  for (let i = 0; i < candles.length; i++) {
    if (i > 0) ema26 = (candles[i].close * k26) + (ema26 * (1 - k26));
    const ema12Val = candles[i].ema || candles[i].close;
    const macdVal = ema12Val - ema26;
    macdLine.push(macdVal);
  }

  const k9 = 2 / (9 + 1);
  let signalLine = macdLine[0];
  for (let i = 0; i < candles.length; i++) {
    if (i > 0) signalLine = (macdLine[i] * k9) + (signalLine * (1 - k9));
    const hist = macdLine[i] - signalLine;
    candles[i].macd = {
      macd: parseFloat(macdLine[i].toFixed(4)),
      signal: parseFloat(signalLine.toFixed(4)),
      hist: parseFloat(hist.toFixed(4))
    };
  }

  return candles;
}

/**
 * Fetch live kline from Binance or GeckoTerminal DEX Pool with strict timeout and seamless fallback
 */
export async function fetchTokenKlineData(
  symbol: string,
  currentPrice: number,
  change24h: number,
  timeframe: ChartTimeframe,
  pairAddress?: string,
  networkId?: string,
  contractAddress?: string
): Promise<ChartCandle[]> {
  const cleanSym = (symbol || 'BTC').toUpperCase().trim();

  // 1. If explicit DEX pairAddress & networkId are provided, fetch real DEX pool OHLCV directly
  if (pairAddress && networkId) {
    try {
      const { fetchRealGeckoTerminalKline } = await import('./dexTradesService');
      const dexCandles = await fetchRealGeckoTerminalKline(networkId, pairAddress, timeframe);
      if (dexCandles && dexCandles.length > 0) {
        const lastCandle = dexCandles[dexCandles.length - 1];
        if (currentPrice > 0 && lastCandle && lastCandle.close > 0) {
          const ratio = currentPrice / lastCandle.close;
          // If within realistic price range (0.3x to 3.0x), return as is
          if (ratio >= 0.3 && ratio <= 3.0) {
            return dexCandles;
          }
          // If denominated in quote token (e.g. pool in SOL or ETH), scale accurately to current USD price
          const scaledCandles = dexCandles.map(c => ({
            ...c,
            open: c.open * ratio,
            high: c.high * ratio,
            low: c.low * ratio,
            close: c.close * ratio
          }));
          return enrichWithIndicators(scaledCandles);
        }
        return dexCandles;
      }
    } catch {
      // Continue to Binance or fallback
    }
  }

  const binanceMap: Record<string, string> = {
    BTC: 'BTCUSDT',
    ETH: 'ETHUSDT',
    SOL: 'SOLUSDT',
    BNB: 'BNBUSDT',
    BONK: 'BONKUSDT',
    JUP: 'JUPUSDT',
    RAY: 'RAYUSDT',
    WIF: 'WIFUSDT',
    PYTH: 'PYTHUSDT',
    RENDER: 'RENDERUSDT',
    POL: 'POLUSDT',
    ARB: 'ARBUSDT',
    OP: 'OPUSDT',
    DOGE: 'DOGEUSDT',
    PEPE: 'PEPEUSDT',
    SUI: 'SUIUSDT',
    AVAX: 'AVAXUSDT',
    LINK: 'LINKUSDT',
    XAUT: 'PAXGUSDT',
    XRP: 'XRPUSDT'
  };

  const binanceSymbol = binanceMap[cleanSym];
  if (!binanceSymbol) {
    // Try auto-resolving DEX pair via DexScreener before fallback
    try {
      const { findDexPair, fetchRealGeckoTerminalKline } = await import('./dexTradesService');
      const foundPair = await findDexPair({ symbol: cleanSym, networkId, contractAddress });
      if (foundPair?.pairAddress && foundPair?.chainId) {
        const dexCandles = await fetchRealGeckoTerminalKline(foundPair.chainId, foundPair.pairAddress, timeframe);
        if (dexCandles && dexCandles.length > 0) {
          const lastCandle = dexCandles[dexCandles.length - 1];
          if (currentPrice > 0 && lastCandle && lastCandle.close > 0) {
            const ratio = currentPrice / lastCandle.close;
            if (ratio >= 0.3 && ratio <= 3.0) {
              return dexCandles;
            }
            const scaledCandles = dexCandles.map(c => ({
              ...c,
              open: c.open * ratio,
              high: c.high * ratio,
              low: c.low * ratio,
              close: c.close * ratio
            }));
            return enrichWithIndicators(scaledCandles);
          }
          return dexCandles;
        }
      }
    } catch {
      // Continue to fallback
    }

    return generateDeterministicPriceSeries(cleanSym, currentPrice, change24h, timeframe);
  }

  let interval = '15m';
  let limit = 48;
  switch (timeframe) {
    case '1s':
    case '5s':
    case '1m':
      interval = '1m';
      limit = 60;
      break;
    case '5m':
      interval = '5m';
      limit = 48;
      break;
    case '15m':
      interval = '15m';
      limit = 48;
      break;
    case '1H':
      interval = '1m';
      limit = 60;
      break;
    case '4H':
      interval = '5m';
      limit = 48;
      break;
    case '12H':
      interval = '15m';
      limit = 48;
      break;
    case '1D':
      interval = '30m';
      limit = 48;
      break;
    case '1W':
      interval = '4h';
      limit = 42;
      break;
    case '1M':
      interval = '1d';
      limit = 30;
      break;
    case '1Y':
      interval = '1w';
      limit = 52;
      break;
    case 'ALL':
      interval = '1M';
      limit = 36;
      break;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1800); // 1.8s timeout for Android / slow networks

    const url = `https://api.binance.com/api/v3/klines?symbol=${binanceSymbol}&interval=${interval}&limit=${limit}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) throw new Error('Kline API failed');
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error('Empty kline');

    const candles: ChartCandle[] = data.map((k: any) => {
      const openTime = k[0];
      const d = new Date(openTime);
      let timeLabel = '';
      if (timeframe === '1H' || timeframe === '1D' || timeframe === '4H' || timeframe === '12H') {
        timeLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } else {
        timeLabel = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      }

      return {
        timestamp: openTime,
        timeLabel,
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5])
      };
    });

    return enrichWithIndicators(candles);
  } catch {
    // Instant smooth deterministic fallback for APK / offline / blocked networks
    return generateDeterministicPriceSeries(cleanSym, currentPrice, change24h, timeframe);
  }
}
