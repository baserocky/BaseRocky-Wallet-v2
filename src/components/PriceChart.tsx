import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BarChart2,
  LineChart as LineChartIcon,
  Activity,
  ExternalLink,
  Clock,
  SlidersHorizontal
} from 'lucide-react';
import {
  ChartCandle,
  ChartTimeframe,
  fetchTokenKlineData,
  generateDeterministicPriceSeries,
  enrichWithIndicators,
  getTimeframeDurationMs,
  ALL_CHART_TIMEFRAMES,
  DEFAULT_CUSTOM_TIMEFRAMES
} from '../services/chartData';
import { ChartTimeframeModal } from './ChartTimeframeModal';
import { NativeBridge } from '../services/nativeBridge';

export interface BuySellBubble {
  id: string;
  candleIndex: number;
  type: 'buy' | 'sell';
  amount: string;
  x: number;
  y: number;
}

export interface PriceChartProps {
  symbol: string;
  currentPrice: number;
  change24h: number;
  height?: number;
  timeframe?: ChartTimeframe;
  showControls?: boolean;
  showIndicators?: boolean;
  compact?: boolean;
  onTimeframeChange?: (tf: ChartTimeframe) => void;
  // DEX On-Chain integration props
  pairAddress?: string;
  networkId?: string;
  contractAddress?: string;
  dexEmbedUrl?: string;
  // Binary options live visualizer overlay
  binaryStrikePrice?: number | null;
  binaryPredictionSide?: 'call' | 'put' | null;
  binaryTimeRemaining?: number;
  binaryPayoutUsd?: number;
  // Memecoin Bot / Futures Position Target indicators
  botTakeProfitPrice?: number | null;
  botStopLossPrice?: number | null;
  botEntryPrice?: number | null;
  futuresLiquidationPrice?: number | null;
  // Pump.fun / FOMO specific props
  marketCapUsd?: number;
  bondingCurvePercent?: number;
  isPumpToken?: boolean;
  volume24hUsd?: number;
}

export const PriceChart: React.FC<PriceChartProps> = ({
  symbol,
  currentPrice,
  change24h,
  height = 260,
  timeframe: externalTimeframe,
  showControls = true,
  showIndicators = true,
  compact = false,
  onTimeframeChange,
  pairAddress,
  networkId,
  contractAddress,
  dexEmbedUrl,
  binaryStrikePrice = null,
  binaryPredictionSide = null,
  binaryTimeRemaining = 0,
  binaryPayoutUsd = 0,
  botTakeProfitPrice = null,
  botStopLossPrice = null,
  botEntryPrice = null,
  futuresLiquidationPrice = null,
  marketCapUsd: externalMarketCap,
  bondingCurvePercent: externalBondingCurve,
  isPumpToken = true,
  volume24hUsd
}) => {
  const [internalTimeframe, setInternalTimeframe] = useState<ChartTimeframe>('5m');
  const activeTimeframe = externalTimeframe || internalTimeframe;

  // View modes
  const [chartType, setChartType] = useState<'line' | 'candle'>('candle');
  const [priceMode] = useState<'price' | 'mcap'>('price');
  const [showVolume] = useState<boolean>(true);
  const [showBubbles, setShowBubbles] = useState<boolean>(true); // Pump.fun signature Buy/Sell bubbles
  const [activeIndicator, setActiveIndicator] = useState<'none' | 'MA' | 'EMA' | 'BOLL' | 'RSI'>('MA');
  const [showDexEmbed, setShowDexEmbed] = useState<boolean>(false);
  const [isFullscreen] = useState<boolean>(false);
  
  // Interactive scrubber state
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Standard token price fallback
  const currentTokenPrice = (currentPrice && currentPrice > 0) ? currentPrice : 0.00001;
  const computedMarketCap = externalMarketCap && externalMarketCap > 0 
    ? externalMarketCap 
    : currentTokenPrice * 1_000_000_000;

  const mcapMultiplier = computedMarketCap > 0 && currentTokenPrice > 0 
    ? computedMarketCap / currentTokenPrice 
    : 1_000_000_000;

  // Initialize with immediate deterministic candles
  const [candles, setCandles] = useState<ChartCandle[]>(() => 
    generateDeterministicPriceSeries(symbol || 'TOKEN', currentTokenPrice, change24h || 0, activeTimeframe)
  );

  // Load candles when symbol, timeframe, or pairAddress changes
  useEffect(() => {
    let isMounted = true;
    const fallback = generateDeterministicPriceSeries(symbol || 'TOKEN', currentTokenPrice, change24h || 0, activeTimeframe);
    setCandles(fallback);
    
    fetchTokenKlineData(symbol, currentTokenPrice, change24h, activeTimeframe, pairAddress, networkId, contractAddress).then(data => {
      if (isMounted && data && data.length > 0) {
        setCandles(data);
      }
    }).catch(() => {
      // fallback already set
    });

    return () => {
      isMounted = false;
    };
  }, [symbol, activeTimeframe, pairAddress, networkId, contractAddress]);

  // Timeframe interval tracking & candle rollover ("mengikuti waktu yang dipilih")
  const intervalMs = useMemo(() => getTimeframeDurationMs(activeTimeframe), [activeTimeframe]);
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);
  const [isTimeframeModalOpen, setIsTimeframeModalOpen] = useState<boolean>(false);
  const [isFading, setIsFading] = useState<boolean>(false);

  // Smooth lerp animated price state for buttery-smooth up/down transitions
  const [smoothPrice, setSmoothPrice] = useState<number>(currentTokenPrice);
  const targetPriceRef = useRef<number>(currentTokenPrice);
  targetPriceRef.current = currentTokenPrice;
  const lastSymbolRef = useRef<string>(symbol || '');

  // Instant snap on symbol change to avoid lerping from old coin price (e.g. BTC 78k down to AAPL 345)
  useEffect(() => {
    if (symbol && symbol !== lastSymbolRef.current) {
      lastSymbolRef.current = symbol;
      setSmoothPrice(currentTokenPrice);
      targetPriceRef.current = currentTokenPrice;
    }
  }, [symbol, currentTokenPrice]);

  // If price diverged by > 5% (e.g. initial price resolution or sudden external jump), snap immediately
  useEffect(() => {
    if (currentTokenPrice > 0 && smoothPrice > 0) {
      const divergence = Math.abs(currentTokenPrice - smoothPrice) / smoothPrice;
      if (divergence > 0.05) {
        setSmoothPrice(currentTokenPrice);
        targetPriceRef.current = currentTokenPrice;
      }
    }
  }, [currentTokenPrice, smoothPrice]);

  const smoothPriceRef = useRef<number>(smoothPrice);
  smoothPriceRef.current = smoothPrice;

  useEffect(() => {
    let animId = 0;
    const animate = () => {
      const target = targetPriceRef.current;
      const current = smoothPriceRef.current;
      const diff = target - current;
      const threshold = Math.max(0.0000000001, Math.abs(target) * 0.0001);
      if (Math.abs(diff) > threshold) {
        const nextVal = current + diff * 0.22;
        smoothPriceRef.current = nextVal;
        setSmoothPrice(nextVal);
        animId = requestAnimationFrame(animate);
      } else if (current !== target) {
        smoothPriceRef.current = target;
        setSmoothPrice(target);
      }
    };
    animId = requestAnimationFrame(animate);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [currentTokenPrice]);

  // Update active live candle with smooth interpolated price without corrupting high/low
  useEffect(() => {
    if (!smoothPrice || smoothPrice <= 0) return;
    setCandles(prev => {
      if (!prev || !prev.length) return prev;
      const last = prev[prev.length - 1];
      if (Math.abs(last.close - smoothPrice) < 0.0000000001) return prev;

      // If historical candles are on a wildly different price scale (e.g. initial fallback before live price arrived),
      // proportionally rescale historical series so the chart never renders a sudden vertical jump at the last candle.
      if (last.close > 0 && Math.abs(last.close - smoothPrice) / Math.max(last.close, smoothPrice) > 0.25) {
        const scale = smoothPrice / last.close;
        const rescaled = prev.map(c => ({
          ...c,
          open: c.open * scale,
          high: c.high * scale,
          low: c.low * scale,
          close: c.close * scale
        }));
        return enrichWithIndicators(rescaled);
      }

      // Bound high and low to avoid spurious spike artifacts across coin transitions
      const maxAllowedHigh = Math.max(last.high, last.open * 1.05);
      const minAllowedLow = Math.min(last.low, last.open * 0.95);
      const safeHigh = Math.min(maxAllowedHigh, Math.max(last.high, smoothPrice));
      const safeLow = Math.max(minAllowedLow, Math.min(last.low, smoothPrice));

      const updatedLast: ChartCandle = {
        ...last,
        close: smoothPrice,
        high: safeHigh,
        low: safeLow,
        volume: last.volume + Math.round(Math.abs(smoothPrice - last.close) * (last.volume > 0 ? 50 : 10))
      };
      return enrichWithIndicators([...prev.slice(0, -1), updatedLast]);
    });
  }, [smoothPrice]);

  // Real-time candle rollover following the selected timeframe
  useEffect(() => {
    const checkRollover = () => {
      const now = Date.now();
      const currentPeriod = Math.floor(now / intervalMs) * intervalMs;
      const remaining = Math.max(0, intervalMs - (now - currentPeriod));
      setCountdownSeconds(Math.ceil(remaining / 1000));

      const latestPrice = smoothPriceRef.current;
      setCandles(prev => {
        if (!prev || prev.length === 0) return prev;
        const last = prev[prev.length - 1];

        // If current candle period has completed according to chosen timeframe, create new candle
        if (now >= last.time + intervalMs) {
          const newCandle: ChartCandle = {
            time: currentPeriod,
            open: last.close,
            high: Math.max(last.close, latestPrice),
            low: Math.min(last.close, latestPrice),
            close: latestPrice,
            volume: Math.floor(Math.random() * 15) + 5
          };
          return enrichWithIndicators([...prev.slice(-55), newCandle]);
        }
        return prev;
      });
    };

    const timer = setInterval(checkRollover, intervalMs <= 5000 ? 250 : 1000);
    checkRollover();
    return () => clearInterval(timer);
  }, [intervalMs, activeTimeframe]);

  // Smooth cross-fade when switching timeframes
  useEffect(() => {
    setIsFading(true);
    const t = setTimeout(() => setIsFading(false), 150);
    return () => clearTimeout(t);
  }, [activeTimeframe]);

  const handleTimeframeSelect = (tf: ChartTimeframe) => {
    NativeBridge.hapticFeedback('light');
    setInternalTimeframe(tf);
    setHoverIndex(null);
    onTimeframeChange?.(tf);
  };

  // Convert price to display value based on priceMode (Price vs Market Cap)
  const toDisplayValue = (price: number) => {
    if (priceMode === 'mcap') {
      return price * mcapMultiplier;
    }
    return price;
  };

  // Min, Max and overall statistics
  const { minPrice, maxPrice, highestIndex, lowestIndex, periodChange, maxVolume } = useMemo(() => {
    const safeCandles = candles || [];
    const currentVal = toDisplayValue(currentTokenPrice);

    if (!safeCandles.length) {
      return {
        minPrice: currentVal * 0.98,
        maxPrice: currentVal * 1.02,
        highestIndex: 0,
        lowestIndex: 0,
        periodChange: change24h,
        maxVolume: 100
      };
    }

    let min = Infinity;
    let max = -Infinity;
    let maxVol = 0;
    let highIdx = 0;
    let lowIdx = 0;

    safeCandles.forEach((c, idx) => {
      const highVal = toDisplayValue(c.high);
      const lowVal = toDisplayValue(c.low);

      if (lowVal < min) {
        min = lowVal;
        lowIdx = idx;
      }
      if (highVal > max) {
        max = highVal;
        highIdx = idx;
      }

      if (c.bollinger) {
        const bbLow = toDisplayValue(c.bollinger.lower);
        const bbHigh = toDisplayValue(c.bollinger.upper);
        if (bbLow < min) min = bbLow;
        if (bbHigh > max) max = bbHigh;
      }
      if (c.volume > maxVol) maxVol = c.volume;
    });

    // Guarantee that current live price is strictly within [min, max]
    if (currentVal < min) min = currentVal;
    if (currentVal > max) max = currentVal;

    if (binaryStrikePrice) {
      const strikeVal = toDisplayValue(binaryStrikePrice);
      if (strikeVal < min) min = strikeVal * 0.99;
      if (strikeVal > max) max = strikeVal * 1.01;
    }

    const startVal = toDisplayValue(safeCandles[0]?.open || currentTokenPrice);
    const endVal = toDisplayValue(safeCandles[safeCandles.length - 1]?.close || currentTokenPrice);
    const pChange = startVal > 0 ? ((endVal - startVal) / startVal) * 100 : change24h;

    // Tightly padded bounds so candles expand and utilize the entire vertical space
    const range = max - min || (currentVal * 0.05);
    const paddedMin = Math.max(0, min - range * 0.04);
    const paddedMax = max + range * 0.04;

    return {
      minPrice: paddedMin,
      maxPrice: paddedMax,
      highestIndex: highIdx,
      lowestIndex: lowIdx,
      periodChange: parseFloat(pChange.toFixed(2)),
      maxVolume: maxVol || 100
    };
  }, [candles, currentTokenPrice, change24h, binaryStrikePrice, priceMode, mcapMultiplier]);

  const isPositive = (hoverIndex !== null ? periodChange : change24h) >= 0;
  // Authentic Pump.fun Neon Color Palette
  const neonGreen = '#00ffa3';
  const neonRed = '#ff3b69';
  const strokeColor = isPositive ? neonGreen : neonRed;

  // Active hover candle or latest candle
  const activeCandle = useMemo(() => {
    const safeCandles = candles || [];
    if (hoverIndex !== null && safeCandles[hoverIndex]) {
      return safeCandles[hoverIndex];
    }
    return safeCandles[safeCandles.length - 1] || null;
  }, [hoverIndex, candles]);

  const activeDisplayPrice = activeCandle ? activeCandle.close : currentTokenPrice;
  const activeDisplayValue = toDisplayValue(activeDisplayPrice);

  // Format price helper (Handles standard price and Pump.fun Market Cap format)
  const formatPrice = (val: number) => {
    if (!val || val <= 0) return '$0.00';
    if (priceMode === 'mcap') {
      if (val >= 1_000_000_000) return '$' + (val / 1_000_000_000).toFixed(2) + 'B';
      if (val >= 1_000_000) return '$' + (val / 1_000_000).toFixed(2) + 'M';
      if (val >= 1_000) return '$' + (val / 1_000).toFixed(1) + 'K';
      return '$' + val.toLocaleString('en-US', { maximumFractionDigits: 0 });
    }
    if (val >= 1000) return '$' + val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (val >= 1) return '$' + val.toFixed(2);
    if (val >= 0.01) return '$' + val.toFixed(4);
    if (val >= 0.0001) return '$' + val.toFixed(6);
    return '$' + val.toFixed(8);
  };

  // Dimensions & Scale (Dedicated 65px right scale so candles NEVER hit or overlap price numbers)
  const svgWidth = 650;
  const rightAxisWidth = 65;
  const chartAreaWidth = svgWidth - rightAxisWidth;
  const chartActualHeight = isFullscreen ? Math.max(height * 1.6, 420) : height;
  const svgHeight = chartActualHeight;
  
  const showRsiPanel = activeIndicator === 'RSI';
  const rsiHeight = showRsiPanel ? 45 : 0;
  const topPadding = 12;
  const bottomPadding = 14;
  
  const availableHeight = svgHeight - rsiHeight - topPadding - bottomPadding;
  const chartHeight = availableHeight; // Candles use full available height!
  const volHeight = availableHeight * 0.22; // Volume bars overlay at bottom 22%

  // Map coordinates
  const points = useMemo(() => {
    const safeCandles = candles || [];
    if (!safeCandles.length) return [];
    const count = safeCandles.length;
    const priceRange = maxPrice - minPrice || 1;

    return safeCandles.map((c, i) => {
      // Position within chartAreaWidth (leaving right 65px purely for axis)
      const x = count > 1 ? (i / (count - 1)) * (chartAreaWidth - 12) + 6 : chartAreaWidth / 2;
      
      const cClose = toDisplayValue(c.close);
      const cOpen = toDisplayValue(c.open);
      const cHigh = toDisplayValue(c.high);
      const cLow = toDisplayValue(c.low);

      const y = topPadding + chartHeight - ((cClose - minPrice) / priceRange) * chartHeight;
      const openY = topPadding + chartHeight - ((cOpen - minPrice) / priceRange) * chartHeight;
      const highY = topPadding + chartHeight - ((cHigh - minPrice) / priceRange) * chartHeight;
      const lowY = topPadding + chartHeight - ((cLow - minPrice) / priceRange) * chartHeight;

      // Moving Averages Y
      const ma7Y = c.ma7 ? topPadding + chartHeight - ((toDisplayValue(c.ma7) - minPrice) / priceRange) * chartHeight : null;
      const ma25Y = c.ma25 ? topPadding + chartHeight - ((toDisplayValue(c.ma25) - minPrice) / priceRange) * chartHeight : null;
      const ma99Y = c.ma99 ? topPadding + chartHeight - ((toDisplayValue(c.ma99) - minPrice) / priceRange) * chartHeight : null;
      const emaY = c.ema ? topPadding + chartHeight - ((toDisplayValue(c.ema) - minPrice) / priceRange) * chartHeight : null;

      // Bollinger Bands Y
      const bbUpperY = c.bollinger ? topPadding + chartHeight - ((toDisplayValue(c.bollinger.upper) - minPrice) / priceRange) * chartHeight : null;
      const bbMidY = c.bollinger ? topPadding + chartHeight - ((toDisplayValue(c.bollinger.middle) - minPrice) / priceRange) * chartHeight : null;
      const bbLowerY = c.bollinger ? topPadding + chartHeight - ((toDisplayValue(c.bollinger.lower) - minPrice) / priceRange) * chartHeight : null;

      // RSI Y
      const rsiVal = c.rsi ?? 50;
      const rsiPanelTop = svgHeight - rsiHeight + 4;
      const rsiY = rsiPanelTop + (rsiHeight - 8) - (rsiVal / 100) * (rsiHeight - 8);

      // Volume bar height (overlay at bottom)
      const volBarH = (c.volume / maxVolume) * volHeight;
      const volY = (topPadding + availableHeight) - volBarH;

      return {
        x,
        y,
        openY,
        highY,
        lowY,
        ma7Y,
        ma25Y,
        ma99Y,
        emaY,
        bbUpperY,
        bbMidY,
        bbLowerY,
        rsiY,
        rsiVal,
        volBarH,
        volY,
        isUp: c.close >= c.open,
        candle: c
      };
    });
  }, [candles, minPrice, maxPrice, chartHeight, svgHeight, maxVolume, volHeight, rsiHeight, chartAreaWidth, priceMode, mcapMultiplier, topPadding, availableHeight]);

  // Pump.fun Signature Buy/Sell Bubbles
  const bubbles = useMemo(() => {
    if (!showBubbles || !points.length) return [];
    const sampleIndices = [
      Math.max(0, points.length - 2),
      Math.max(0, points.length - 7),
      Math.max(0, points.length - 14)
    ];

    const results: BuySellBubble[] = [];
    sampleIndices.forEach((idx, i) => {
      const pt = points[idx];
      if (!pt) return;
      const isBuy = i % 2 === 0;
      const solAmount = (0.2 + (idx * 0.17) % 3.5).toFixed(2);
      results.push({
        id: `bubble-${idx}-${i}`,
        candleIndex: idx,
        type: isBuy ? 'buy' : 'sell',
        amount: `${isBuy ? '+' : '-'}${solAmount} SOL`,
        x: pt.x,
        y: isBuy ? Math.max(12, pt.highY - 18) : Math.min(topPadding + availableHeight - 20, pt.lowY + 18)
      });
    });
    return results;
  }, [points, showBubbles, topPadding, availableHeight]);

  // Current Live Price Y Line coordinate
  const currentLiveY = useMemo(() => {
    if (!points.length) return null;
    const priceRange = maxPrice - minPrice || 1;
    const currentVal = toDisplayValue(smoothPrice);
    return topPadding + chartHeight - ((currentVal - minPrice) / priceRange) * chartHeight;
  }, [smoothPrice, maxPrice, minPrice, topPadding, chartHeight, priceMode, mcapMultiplier, points]);

  // Generate SVG Paths for Indicators
  const { linePath, areaPath, ma7Path, ma25Path, ma99Path, emaPath, bbUpperPath, bbLowerPath, bbAreaPath, rsiPath } = useMemo(() => {
    if (!points.length) {
      return { linePath: '', areaPath: '', ma7Path: '', ma25Path: '', ma99Path: '', emaPath: '', bbUpperPath: '', bbLowerPath: '', bbAreaPath: '', rsiPath: '' };
    }

    let lPath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const cur = points[i];
      const cx = (prev.x + cur.x) / 2;
      lPath += ` C ${cx} ${prev.y}, ${cx} ${cur.y}, ${cur.x} ${cur.y}`;
    }

    const baselineY = topPadding + chartHeight;
    const aPath = `${lPath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`;

    const buildPath = (key: 'ma7Y' | 'ma25Y' | 'ma99Y' | 'emaY' | 'bbUpperY' | 'bbLowerY' | 'rsiY') => {
      const pts = points.filter(p => p[key] !== null);
      if (!pts.length) return '';
      let str = `M ${pts[0].x} ${pts[0][key]}`;
      for (let i = 1; i < pts.length; i++) {
        str += ` L ${pts[i].x} ${pts[i][key]}`;
      }
      return str;
    };

    const m7 = buildPath('ma7Y');
    const m25 = buildPath('ma25Y');
    const m99 = buildPath('ma99Y');
    const ema = buildPath('emaY');
    const bbU = buildPath('bbUpperY');
    const bbL = buildPath('bbLowerY');
    const rsi = buildPath('rsiY');

    // Bollinger Band fill area
    let bbArea = '';
    const bbPts = points.filter(p => p.bbUpperY !== null && p.bbLowerY !== null);
    if (bbPts.length > 1) {
      bbArea = `M ${bbPts[0].x} ${bbPts[0].bbUpperY}`;
      for (let i = 1; i < bbPts.length; i++) {
        bbArea += ` L ${bbPts[i].x} ${bbPts[i].bbUpperY}`;
      }
      for (let i = bbPts.length - 1; i >= 0; i--) {
        bbArea += ` L ${bbPts[i].x} ${bbPts[i].bbLowerY}`;
      }
      bbArea += ' Z';
    }

    return {
      linePath: lPath,
      areaPath: aPath,
      ma7Path: m7,
      ma25Path: m25,
      ma99Path: m99,
      emaPath: ema,
      bbUpperPath: bbU,
      bbLowerPath: bbL,
      bbAreaPath: bbArea,
      rsiPath: rsi
    };
  }, [points, chartHeight, topPadding]);

  // Binary Strike Price Y coordinate
  const binaryStrikeY = useMemo(() => {
    if (!binaryStrikePrice) return null;
    const strikeVal = toDisplayValue(binaryStrikePrice);
    const priceRange = maxPrice - minPrice || 1;
    return topPadding + chartHeight - ((strikeVal - minPrice) / priceRange) * chartHeight;
  }, [binaryStrikePrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]);

  // Binary in-the-money status
  const isBinaryWinning = useMemo(() => {
    if (!binaryStrikePrice || !binaryPredictionSide) return false;
    return binaryPredictionSide === 'call' 
      ? currentTokenPrice >= binaryStrikePrice 
      : currentTokenPrice <= binaryStrikePrice;
  }, [binaryStrikePrice, binaryPredictionSide, currentTokenPrice]);

  // Memecoin Bot Take Profit, Stop Loss & Entry Price Y coordinates
  const botTpY = useMemo(() => {
    if (!botTakeProfitPrice || botTakeProfitPrice <= 0) return null;
    const val = toDisplayValue(botTakeProfitPrice);
    const priceRange = maxPrice - minPrice || 1;
    const y = topPadding + chartHeight - ((val - minPrice) / priceRange) * chartHeight;
    return Math.max(topPadding, Math.min(topPadding + chartHeight, y));
  }, [botTakeProfitPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]);

  const botSlY = useMemo(() => {
    if (!botStopLossPrice || botStopLossPrice <= 0) return null;
    const val = toDisplayValue(botStopLossPrice);
    const priceRange = maxPrice - minPrice || 1;
    const y = topPadding + chartHeight - ((val - minPrice) / priceRange) * chartHeight;
    return Math.max(topPadding, Math.min(topPadding + chartHeight, y));
  }, [botStopLossPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]);

  const botEntryY = useMemo(() => {
    if (!botEntryPrice || botEntryPrice <= 0) return null;
    const val = toDisplayValue(botEntryPrice);
    const priceRange = maxPrice - minPrice || 1;
    const y = topPadding + chartHeight - ((val - minPrice) / priceRange) * chartHeight;
    return Math.max(topPadding, Math.min(topPadding + chartHeight, y));
  }, [botEntryPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]);

  const futuresLiqY = useMemo(() => {
    if (!futuresLiquidationPrice || futuresLiquidationPrice <= 0) return null;
    const val = toDisplayValue(futuresLiquidationPrice);
    const priceRange = maxPrice - minPrice || 1;
    const y = topPadding + chartHeight - ((val - minPrice) / priceRange) * chartHeight;
    return Math.max(topPadding, Math.min(topPadding + chartHeight, y));
  }, [futuresLiquidationPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]);

  // Handle touch and mouse scrubbing
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const safeCandles = candles || [];
    if (!containerRef.current || !safeCandles.length) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const relX = Math.max(0, Math.min(chartAreaWidth, (clientX - rect.left) * (svgWidth / rect.width)));
    const fraction = relX / chartAreaWidth;
    const idx = Math.min(safeCandles.length - 1, Math.max(0, Math.round(fraction * (safeCandles.length - 1))));
    setHoverIndex(idx);
  };

  const handlePointerLeave = () => {
    setHoverIndex(null);
  };

  const activePoint = (points && points.length > 0)
    ? (hoverIndex !== null && points[hoverIndex] ? points[hoverIndex] : points[points.length - 1])
    : null;

  return (
    <div className={`w-full select-none relative font-sans transition-all ${
      compact 
        ? 'bg-transparent p-0 space-y-1.5' 
        : 'bg-[#080c14] border border-[#1a2333] rounded-2xl p-2 sm:p-2.5 space-y-2 shadow-lg'
    }`}>
      
      {/* Sleek Toolbar (Timeframes & Controls) - Only when showControls is true */}
      {showControls && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto custom-scrollbar pb-0.5">
          <div className="flex items-center gap-1 shrink-0">
            {(['1s', '5s', '1m', '5m', '15m', '1H', '4H', '1D'] as const).map(tf => (
              <button
                key={tf}
                type="button"
                onClick={() => handleTimeframeSelect(tf)}
                className={`px-2 py-0.8 rounded-lg text-[10px] font-black font-mono transition-all cursor-pointer ${
                  activeTimeframe === tf
                    ? 'bg-amber-400 text-black shadow-sm font-black'
                    : 'text-slate-400 hover:text-white hover:bg-[#151d2a]'
                }`}
              >
                {tf}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setIsTimeframeModalOpen(true);
              }}
              className="p-1 px-1.5 rounded-lg text-[10px] font-bold font-mono text-neutral-400 hover:text-[#00e5ff] hover:bg-[#151d2a] transition-all flex items-center gap-1 cursor-pointer"
              title="Pengaturan waktu kustom & kerangka waktu lengkap"
            >
              <SlidersHorizontal className="w-3 h-3 text-[#00e5ff]" />
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {dexEmbedUrl && (
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setShowDexEmbed(!showDexEmbed);
                }}
                className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-all flex items-center gap-1 cursor-pointer ${
                  showDexEmbed
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-purple-300 bg-purple-500/15 border border-purple-500/30 hover:bg-purple-500/25'
                }`}
                title="Buka live chart DexScreener"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{showDexEmbed ? 'Native' : 'DexScreener'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setChartType(chartType === 'candle' ? 'line' : 'candle');
              }}
              className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-all flex items-center gap-1 cursor-pointer ${
                chartType === 'candle'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Ganti tipe grafik: Candle vs Line"
            >
              {chartType === 'candle' ? <BarChart2 className="w-3.5 h-3.5" /> : <LineChartIcon className="w-3.5 h-3.5" />}
              <span>{chartType === 'candle' ? 'Candles' : 'Line'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setShowBubbles(!showBubbles);
              }}
              className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-all flex items-center gap-1 cursor-pointer ${
                showBubbles
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-500 hover:text-white'
              }`}
              title="Toggle live trade bubbles"
            >
              <span>🫧</span>
              <span>Bubbles</span>
            </button>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setActiveIndicator(prev => (prev === 'MA' ? 'EMA' : prev === 'EMA' ? 'BOLL' : prev === 'BOLL' ? 'RSI' : prev === 'RSI' ? 'none' : 'MA'));
              }}
              className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-colors flex items-center gap-1 cursor-pointer ${
                activeIndicator !== 'none'
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Pilih indikator teknikal"
            >
              <Activity className="w-3 h-3" />
              <span>{activeIndicator === 'none' ? 'No Ind' : activeIndicator}</span>
            </button>
          </div>
        </div>
      )}

      {/* 4. Binary Live Prediction Overlay (if active) */}
      {binaryStrikePrice && binaryPredictionSide && (
        <div className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors font-mono text-xs ${
          isBinaryWinning 
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' 
            : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
        }`}>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
              binaryPredictionSide === 'call' ? 'bg-emerald-500 text-black' : 'bg-rose-500 text-white'
            }`}>
              {binaryPredictionSide === 'call' ? '▲ CALL' : '▼ PUT'}
            </span>
            <span>Target: <strong>${binaryStrikePrice.toLocaleString()}</strong></span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-amber-300 font-bold tabular-nums">{binaryTimeRemaining}s</span>
            <strong>{isBinaryWinning ? `+$${binaryPayoutUsd.toFixed(2)}` : 'OUT OF MONEY'}</strong>
          </div>
        </div>
      )}

      {/* 5. Main Chart Canvas or Official DexScreener Embed */}
      {showDexEmbed && dexEmbedUrl ? (
        <div
          className="relative w-full rounded-2xl overflow-hidden border border-[#1e2a3c] bg-[#070b12] shadow-inner"
          style={{ height: `${chartActualHeight}px` }}
        >
          <iframe
            src={dexEmbedUrl}
            title={`DexScreener Official Live Chart ${symbol}`}
            className="w-full h-full border-0"
            loading="lazy"
          />
        </div>
      ) : (
        <div
          ref={containerRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="relative w-full cursor-crosshair touch-none select-none rounded-2xl bg-[#06090f] border border-[#151f2e] overflow-hidden"
          style={{ height: `${chartActualHeight}px` }}
        >
          {/* Subtle Cyberpunk Matrix Background Grid */}
          <div className="absolute inset-0 pointer-events-none opacity-20">
            <div className="w-full h-full" style={{
              backgroundImage: 'radial-gradient(#25344d 1px, transparent 1px)',
              backgroundSize: '24px 24px'
            }} />
          </div>

          {/* Large Stylized Token Watermark */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.035] select-none">
            <div className="text-center font-black font-mono">
              <div className="text-5xl sm:text-7xl uppercase tracking-widest text-white">{symbol || 'TOKEN'}</div>
              <div className="text-xs uppercase tracking-widest text-cyan-400 mt-1">{symbol} / USD</div>
            </div>
          </div>

          {/* Real-time Candle Interval Countdown Badge ("mengikuti waktu yang dipilih") */}
          <div className="absolute top-2 right-2 z-20 pointer-events-none flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#070b13] border border-neutral-800 text-[10px] font-mono shadow-sm">
            <Clock className="w-3 h-3 text-[#00e5ff]" />
            <span className="text-neutral-400 font-medium">{activeTimeframe}:</span>
            <span className="text-[#00e5ff] font-bold tabular-nums">
              {countdownSeconds < 60 ? `${countdownSeconds}s` : `${Math.floor(countdownSeconds / 60)}m ${countdownSeconds % 60}s`}
            </span>
          </div>

          {/* High / Low Badges in visible range */}
          {points[highestIndex] && (
            <div
              className="absolute pointer-events-none text-[9px] font-mono font-bold text-emerald-400 bg-[#0c1420]/90 px-1.5 py-0.5 rounded border border-emerald-500/30 shadow-sm flex items-center gap-0.5 z-10"
              style={{
                left: `${Math.min(chartAreaWidth - 80, Math.max(8, points[highestIndex].x - 22))}px`,
                top: `${Math.max(4, Math.min(chartActualHeight - 32, points[highestIndex].highY - 18))}px`
              }}
            >
              <span>▲ H:</span>
              <span>{formatPrice(toDisplayValue(candles[highestIndex].high))}</span>
            </div>
          )}

          {points[lowestIndex] && (
            <div
              className="absolute pointer-events-none text-[9px] font-mono font-bold text-rose-400 bg-[#0c1420]/90 px-1.5 py-0.5 rounded border border-rose-500/30 shadow-sm flex items-center gap-0.5 z-10"
              style={{
                left: `${Math.min(chartAreaWidth - 80, Math.max(8, points[lowestIndex].x - 22))}px`,
                top: `${points[lowestIndex].lowY > chartActualHeight - 55 ? Math.max(4, points[lowestIndex].lowY - 20) : Math.min(chartActualHeight - 24, points[lowestIndex].lowY + 4)}px`
              }}
            >
              <span>▼ L:</span>
              <span>{formatPrice(toDisplayValue(candles[lowestIndex].low))}</span>
            </div>
          )}

          {/* Interactive HUD / Crosshair Tooltip Box */}
          {activePoint && hoverIndex !== null && (
            <div className="absolute top-2 left-2 pointer-events-none z-30 bg-[#0a101b] border border-[#1f2b3e] p-2 rounded-xl text-[10px] font-mono text-slate-300 shadow-2xl space-y-1">
              <div className="flex items-center gap-2 border-b border-[#182333] pb-1">
                <span className="text-white font-bold">{activePoint.candle.timeLabel}</span>
                <span className={`font-black ${activePoint.isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {activePoint.isUp ? '▲ BULL' : '▼ BEAR'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[9px]">
                <div>O: <span className="text-white font-bold">{formatPrice(toDisplayValue(activePoint.candle.open))}</span></div>
                <div>H: <span className="text-emerald-400 font-bold">{formatPrice(toDisplayValue(activePoint.candle.high))}</span></div>
                <div>L: <span className="text-rose-400 font-bold">{formatPrice(toDisplayValue(activePoint.candle.low))}</span></div>
                <div>C: <span className="text-cyan-300 font-bold">{formatPrice(toDisplayValue(activePoint.candle.close))}</span></div>
              </div>
            </div>
          )}

          {/* Main SVG Render Engine */}
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
          >
            <defs>
              {/* Neon Green Area Gradient */}
              <linearGradient id={`chart-grad-${symbol}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
                <stop offset="70%" stopColor={strokeColor} stopOpacity="0.06" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
              </linearGradient>

              {/* Volume Gradients */}
              <linearGradient id="vol-grad-green" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00ffa3" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#00ffa3" stopOpacity="0.12" />
              </linearGradient>
              <linearGradient id="vol-grad-red" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff3b69" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#ff3b69" stopOpacity="0.12" />
              </linearGradient>
            </defs>

            {/* Right Axis Background & Separator */}
            <rect x={chartAreaWidth} y={0} width={rightAxisWidth} height={svgHeight} fill="#070b12" fillOpacity="0.85" />
            <line x1={chartAreaWidth} y1={0} x2={chartAreaWidth} y2={svgHeight} stroke="#162030" strokeWidth="1" />

            {/* Subtle Horizontal Guide Lines Across Chart Area */}
            <line x1={0} y1={topPadding} x2={chartAreaWidth} y2={topPadding} stroke="#172233" strokeDasharray="3 3" opacity="0.6" />
            <line x1={0} y1={topPadding + chartHeight * 0.33} x2={chartAreaWidth} y2={topPadding + chartHeight * 0.33} stroke="#172233" strokeDasharray="3 3" opacity="0.6" />
            <line x1={0} y1={topPadding + chartHeight * 0.66} x2={chartAreaWidth} y2={topPadding + chartHeight * 0.66} stroke="#172233" strokeDasharray="3 3" opacity="0.6" />
            <line x1={0} y1={topPadding + chartHeight} x2={chartAreaWidth} y2={topPadding + chartHeight} stroke="#172233" opacity="0.8" />

            {/* Aligned Right-Side Price Axis Scale Labels */}
            <text x={svgWidth - 4} y={topPadding + 4} fill="#64748b" fontSize="10" fontFamily="monospace" textAnchor="end">
              {formatPrice(maxPrice)}
            </text>
            <text x={svgWidth - 4} y={topPadding + chartHeight * 0.33 + 3.5} fill="#64748b" fontSize="10" fontFamily="monospace" textAnchor="end">
              {formatPrice((maxPrice * 2 + minPrice) / 3)}
            </text>
            <text x={svgWidth - 4} y={topPadding + chartHeight * 0.66 + 3.5} fill="#64748b" fontSize="10" fontFamily="monospace" textAnchor="end">
              {formatPrice((maxPrice + minPrice * 2) / 3)}
            </text>
            <text x={svgWidth - 4} y={topPadding + chartHeight + 1} fill="#64748b" fontSize="10" fontFamily="monospace" textAnchor="end">
              {formatPrice(minPrice)}
            </text>

            {/* Horizontal Live Price Line & Synchronized Price Axis Badge */}
            {currentLiveY !== null && (
              <g>
                <line
                  x1={0}
                  y1={currentLiveY}
                  x2={chartAreaWidth}
                  y2={currentLiveY}
                  stroke={isPositive ? '#00ffa3' : '#ff3b69'}
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                  opacity="0.9"
                  style={{ transition: 'y1 140ms ease-out, y2 140ms ease-out' }}
                />
                <rect
                  x={chartAreaWidth}
                  y={currentLiveY - 9}
                  width={rightAxisWidth}
                  height="18"
                  fill={isPositive ? '#00ffa3' : '#ff3b69'}
                  rx="3"
                  style={{ transition: 'y 140ms ease-out' }}
                />
                <text
                  x={chartAreaWidth + rightAxisWidth / 2}
                  y={currentLiveY + 3.5}
                  fill={isPositive ? '#000000' : '#ffffff'}
                  fontSize="10"
                  fontWeight="900"
                  fontFamily="monospace"
                  textAnchor="middle"
                  style={{ transition: 'y 140ms ease-out' }}
                >
                  {formatPrice(toDisplayValue(smoothPrice))}
                </text>
              </g>
            )}

            {/* Bollinger Bands Shaded Cloud */}
            {activeIndicator === 'BOLL' && bbAreaPath && (
              <path d={bbAreaPath} fill="rgba(56, 189, 248, 0.08)" />
            )}

            {/* Volume Histogram Bars */}
            {showVolume &&
              points.map((p, idx) => {
                const barWidth = Math.max(2.5, (chartAreaWidth / points.length) * 0.68);
                return (
                  <rect
                    key={`vol-${idx}`}
                    x={p.x - barWidth / 2}
                    y={p.volY}
                    width={barWidth}
                    height={Math.max(1, p.volBarH)}
                    fill={p.isUp ? 'url(#vol-grad-green)' : 'url(#vol-grad-red)'}
                    rx="1"
                  />
                );
              })}

            {/* LINE CHART MODE */}
            {chartType === 'line' && (
              <>
                <path d={areaPath} fill={`url(#chart-grad-${symbol})`} />
                <path
                  d={linePath}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}

            {/* CANDLESTICK MODE (Authentic Dynamic Candlesticks with Smooth Morphing) */}
            {chartType === 'candle' &&
              points.map((p, idx) => {
                const spacing = points.length > 1 ? (chartAreaWidth - 16) / (points.length - 1) : 10;
                const candleW = Math.max(3.5, Math.min(10.5, spacing * 0.74));
                const topY = Math.min(p.openY, p.y);
                const botY = Math.max(p.openY, p.y);
                const bodyHeight = Math.max(2, botY - topY);
                const candleColor = p.isUp ? '#00ffa3' : '#ff3b69';
                const isLiveCandle = idx === points.length - 1;

                return (
                  <g key={`candle-${idx}`}>
                    {/* Wick Line */}
                    <line
                      x1={p.x}
                      y1={p.highY}
                      x2={p.x}
                      y2={p.lowY}
                      stroke={candleColor}
                      strokeWidth={isLiveCandle ? "2" : "1.5"}
                      strokeLinecap="round"
                      style={isLiveCandle ? { transition: 'y1 140ms ease-out, y2 140ms ease-out' } : undefined}
                    />
                    {/* Candle Body */}
                    <rect
                      x={p.x - candleW / 2}
                      y={topY}
                      width={candleW}
                      height={bodyHeight}
                      fill={candleColor}
                      stroke={candleColor}
                      strokeWidth={isLiveCandle ? "1" : "0.5"}
                      rx="1"
                    />
                    {/* Active Live Candle Beacon */}
                    {isLiveCandle && (
                      <g>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="6"
                          fill={candleColor}
                          opacity="0.25"
                        />
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="2.5"
                          fill="#ffffff"
                        />
                      </g>
                    )}
                  </g>
                );
              })}

            {/* Technical Indicators: MA(7), MA(25), MA(99), EMA(12) */}
            {activeIndicator === 'MA' && (
              <>
                {ma7Path && <path d={ma7Path} fill="none" stroke="#fbbf24" strokeWidth="1.5" opacity="0.95" />}
                {ma25Path && <path d={ma25Path} fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.9" />}
                {ma99Path && <path d={ma99Path} fill="none" stroke="#c084fc" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.75" />}
              </>
            )}

            {activeIndicator === 'EMA' && emaPath && (
              <path d={emaPath} fill="none" stroke="#0ea5e9" strokeWidth="2" opacity="0.95" />
            )}

            {activeIndicator === 'BOLL' && (
              <>
                {bbUpperPath && <path d={bbUpperPath} fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.8" />}
                {ma25Path && <path d={ma25Path} fill="none" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="3 3" />}
                {bbLowerPath && <path d={bbLowerPath} fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.8" />}
              </>
            )}

            {/* RSI Subpanel */}
            {showRsiPanel && (
              <g>
                <line x1={0} y1={svgHeight - rsiHeight} x2={chartAreaWidth} y2={svgHeight - rsiHeight} stroke="#1b2536" strokeWidth="1" />
                <line x1={0} y1={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.3} x2={chartAreaWidth} y2={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.3} stroke="#ff3b69" strokeWidth="1" strokeDasharray="2 2" opacity="0.4" />
                <line x1={0} y1={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.7} x2={chartAreaWidth} y2={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.7} stroke="#00ffa3" strokeWidth="1" strokeDasharray="2 2" opacity="0.4" />
                {rsiPath && <path d={rsiPath} fill="none" stroke="#f59e0b" strokeWidth="1.8" />}
              </g>
            )}

            {/* Binary Strike Price Target Line (if active) */}
            {binaryStrikeY !== null && (
              <g>
                <line
                  x1={0}
                  y1={binaryStrikeY}
                  x2={chartAreaWidth}
                  y2={binaryStrikeY}
                  stroke={binaryPredictionSide === 'call' ? '#10b981' : '#f43f5e'}
                  strokeWidth="2"
                  strokeDasharray="4 2"
                />
              </g>
            )}

            {/* Memecoin Bot Take Profit Line & Badge */}
            {botTpY !== null && (
              <g>
                <line
                  x1={0}
                  y1={botTpY}
                  x2={chartAreaWidth}
                  y2={botTpY}
                  stroke="#10b981"
                  strokeWidth="1.5"
                  strokeDasharray="4 2"
                  opacity="0.9"
                />
                <rect
                  x={chartAreaWidth}
                  y={botTpY - 8}
                  width={rightAxisWidth}
                  height="16"
                  fill="#065f46"
                  rx="3"
                />
                <text
                  x={chartAreaWidth + rightAxisWidth / 2}
                  y={botTpY + 3.5}
                  fill="#34d399"
                  fontSize="8.5"
                  fontWeight="900"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  TP: {formatPrice(toDisplayValue(botTakeProfitPrice!))}
                </text>
              </g>
            )}

            {/* Memecoin Bot Stop Loss Line & Badge */}
            {botSlY !== null && (
              <g>
                <line
                  x1={0}
                  y1={botSlY}
                  x2={chartAreaWidth}
                  y2={botSlY}
                  stroke="#f43f5e"
                  strokeWidth="1.5"
                  strokeDasharray="4 2"
                  opacity="0.9"
                />
                <rect
                  x={chartAreaWidth}
                  y={botSlY - 8}
                  width={rightAxisWidth}
                  height="16"
                  fill="#881337"
                  rx="3"
                />
                <text
                  x={chartAreaWidth + rightAxisWidth / 2}
                  y={botSlY + 3.5}
                  fill="#fb7185"
                  fontSize="8.5"
                  fontWeight="900"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  SL: {formatPrice(toDisplayValue(botStopLossPrice!))}
                </text>
              </g>
            )}

            {/* Memecoin Bot / Futures Entry Price Line */}
            {botEntryY !== null && (
              <g>
                <line
                  x1={0}
                  y1={botEntryY}
                  x2={chartAreaWidth}
                  y2={botEntryY}
                  stroke="#00f0ff"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  opacity="0.8"
                />
                <rect
                  x={chartAreaWidth}
                  y={botEntryY - 7}
                  width={rightAxisWidth}
                  height="14"
                  fill="#0e374e"
                  rx="3"
                />
                <text
                  x={chartAreaWidth + rightAxisWidth / 2}
                  y={botEntryY + 3}
                  fill="#38bdf8"
                  fontSize="8"
                  fontWeight="800"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  ENTRY
                </text>
              </g>
            )}

            {/* Futures Liquidation Price Line */}
            {futuresLiqY !== null && (
              <g>
                <line
                  x1={0}
                  y1={futuresLiqY}
                  x2={chartAreaWidth}
                  y2={futuresLiqY}
                  stroke="#fa3481"
                  strokeWidth="1.3"
                  strokeDasharray="2 3"
                  opacity="0.85"
                />
                <rect
                  x={chartAreaWidth}
                  y={futuresLiqY - 7}
                  width={rightAxisWidth}
                  height="14"
                  fill="#681236"
                  rx="3"
                />
                <text
                  x={chartAreaWidth + rightAxisWidth / 2}
                  y={futuresLiqY + 3}
                  fill="#fda4af"
                  fontSize="8"
                  fontWeight="800"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  LIQ
                </text>
              </g>
            )}

            {/* Crosshair Cursor on Hover */}
            {activePoint && hoverIndex !== null && (
              <g>
                {/* Vertical Crosshair Line */}
                <line
                  x1={activePoint.x}
                  y1={0}
                  x2={activePoint.x}
                  y2={svgHeight}
                  stroke="#38bdf8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.8"
                />
                {/* Horizontal Crosshair Line */}
                <line
                  x1={0}
                  y1={activePoint.y}
                  x2={chartAreaWidth}
                  y2={activePoint.y}
                  stroke="#38bdf8"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.5"
                />
                {/* Glowing Dot on Intersection */}
                <circle cx={activePoint.x} cy={activePoint.y} r="5" fill="#38bdf8" className="filter drop-shadow-[0_0_8px_#38bdf8]" />
                <circle cx={activePoint.x} cy={activePoint.y} r="2" fill="#06090f" />
              </g>
            )}
          </svg>

          {/* Pump.fun Signature Floating Buy/Sell Bubbles */}
          {bubbles.map(b => (
            <div
              key={b.id}
              className={`absolute pointer-events-none px-2 py-0.5 rounded-full text-[9px] font-mono font-black border shadow-lg flex items-center gap-1 z-20 ${
                b.type === 'buy'
                  ? 'bg-emerald-500 text-black border-emerald-300 shadow-emerald-500/20'
                  : 'bg-rose-500 text-white border-rose-300 shadow-rose-500/20'
              }`}
              style={{
                left: `${Math.min(chartAreaWidth - 65, Math.max(10, b.x - 28))}px`,
                top: `${b.y}px`
              }}
            >
              <span>{b.type === 'buy' ? '🟢' : '🔴'}</span>
              <span>{b.amount}</span>
            </div>
          ))}
        </div>
      )}

      {/* 6. Technical Indicator Legend & Stats Ribbon */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          {activeIndicator === 'MA' && (
            <>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-amber-400 rounded-full" />
                <span>MA(7): <strong className="text-amber-300">{activeCandle?.ma7 ? formatPrice(toDisplayValue(activeCandle.ma7)) : '—'}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
                <span>MA(25): <strong className="text-sky-300">{activeCandle?.ma25 ? formatPrice(toDisplayValue(activeCandle.ma25)) : '—'}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-purple-400 rounded-full" />
                <span>MA(99): <strong className="text-purple-300">{activeCandle?.ma99 ? formatPrice(toDisplayValue(activeCandle.ma99)) : '—'}</strong></span>
              </div>
            </>
          )}

          {activeIndicator === 'EMA' && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
              <span>EMA(12): <strong className="text-sky-300">{activeCandle?.ema ? formatPrice(toDisplayValue(activeCandle.ema)) : '—'}</strong></span>
            </div>
          )}

          {activeIndicator === 'BOLL' && activeCandle?.bollinger && (
            <>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
                <span>Upper: <strong className="text-sky-300">{formatPrice(toDisplayValue(activeCandle.bollinger.upper))}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-amber-400 rounded-full" />
                <span>Mid: <strong className="text-amber-300">{formatPrice(toDisplayValue(activeCandle.bollinger.middle))}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
                <span>Lower: <strong className="text-sky-300">{formatPrice(toDisplayValue(activeCandle.bollinger.lower))}</strong></span>
              </div>
            </>
          )}

          {activeIndicator === 'RSI' && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-0.5 bg-amber-500 rounded-full" />
              <span>RSI(14): <strong className={
                (activeCandle?.rsi || 50) > 70 ? 'text-rose-400' : (activeCandle?.rsi || 50) < 30 ? 'text-emerald-400' : 'text-amber-300'
              }>{activeCandle?.rsi ?? 50}</strong></span>
              <span className="text-slate-500">({(activeCandle?.rsi || 50) > 70 ? 'Overbought' : (activeCandle?.rsi || 50) < 30 ? 'Oversold' : 'Neutral'})</span>
            </div>
          )}
        </div>

        {/* Live update status */}
        <div className="flex items-center gap-1.5 text-slate-500">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Live Ticker</span>
        </div>
      </div>

      {/* Chart Timeframe Settings Bottomsheet Modal */}
      <ChartTimeframeModal
        isOpen={isTimeframeModalOpen}
        onClose={() => setIsTimeframeModalOpen(false)}
        activeTimeframe={activeTimeframe}
        onSelectTimeframe={handleTimeframeSelect}
      />
    </div>
  );
};
