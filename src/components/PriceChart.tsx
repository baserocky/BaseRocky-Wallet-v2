import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  BarChart2,
  LineChart as LineChartIcon,
  Maximize2,
  Minimize2,
  Activity,
  Layers,
  Sparkles,
  Target,
  Flame,
  Crown,
  Eye,
  EyeOff,
  Zap,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import {
  ChartCandle,
  ChartTimeframe,
  fetchTokenKlineData,
  generateDeterministicPriceSeries,
  enrichWithIndicators
} from '../services/chartData';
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
  marketCapUsd: externalMarketCap,
  bondingCurvePercent: externalBondingCurve,
  isPumpToken = true,
  volume24hUsd
}) => {
  const [internalTimeframe, setInternalTimeframe] = useState<ChartTimeframe>('5m');
  const activeTimeframe = externalTimeframe || internalTimeframe;

  // View modes
  const [chartType, setChartType] = useState<'line' | 'candle'>('candle');
  const [priceMode, setPriceMode] = useState<'price' | 'mcap'>('price'); // Pump.fun signature feature: MCAP vs Price
  const [showVolume, setShowVolume] = useState<boolean>(true);
  const [showBubbles, setShowBubbles] = useState<boolean>(true); // Pump.fun signature Buy/Sell bubbles
  const [showBondingCurve, setShowBondingCurve] = useState<boolean>(true);
  const [activeIndicator, setActiveIndicator] = useState<'none' | 'MA' | 'EMA' | 'BOLL' | 'RSI'>('MA');
  const [showDexEmbed, setShowDexEmbed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  
  // Interactive scrubber state
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [lastTickDirection, setLastTickDirection] = useState<'up' | 'down' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Standard Pump.fun supply is 1,000,000,000 (1 Billion) tokens
  const estimatedSupply = 1_000_000_000;
  const currentTokenPrice = (currentPrice && currentPrice > 0) ? currentPrice : 0.00001;
  const computedMarketCap = externalMarketCap && externalMarketCap > 0 
    ? externalMarketCap 
    : currentTokenPrice * estimatedSupply;

  // Market Cap multiplier
  const mcapMultiplier = computedMarketCap > 0 && currentTokenPrice > 0 
    ? computedMarketCap / currentTokenPrice 
    : estimatedSupply;

  // Bonding Curve Calculation (Raydium graduation target ~$69,000 MCAP on pump.fun)
  const bondingProgress = useMemo(() => {
    if (externalBondingCurve !== undefined && externalBondingCurve !== null) {
      return Math.min(100, Math.max(0, externalBondingCurve));
    }
    const graduationTarget = 69000;
    const progress = Math.min(100, Math.max(12, Math.round((computedMarketCap / graduationTarget) * 100)));
    return progress;
  }, [externalBondingCurve, computedMarketCap]);

  // Procedural buy/sell volume ratio
  const { buyPercent, sellPercent, buyVolFormatted, sellVolFormatted } = useMemo(() => {
    const totalVol = volume24hUsd || Math.max(15000, computedMarketCap * 0.45);
    const bias = change24h >= 0 ? 0.55 + Math.min(0.25, change24h / 100) : 0.45 - Math.min(0.25, Math.abs(change24h) / 100);
    const clampedBuy = Math.min(85, Math.max(15, Math.round(bias * 100)));
    const clampedSell = 100 - clampedBuy;
    const bVol = totalVol * (clampedBuy / 100);
    const sVol = totalVol * (clampedSell / 100);

    const fmt = (v: number) => {
      if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
      if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
      return `$${Math.round(v)}`;
    };

    return {
      buyPercent: clampedBuy,
      sellPercent: clampedSell,
      buyVolFormatted: fmt(bVol),
      sellVolFormatted: fmt(sVol)
    };
  }, [volume24hUsd, computedMarketCap, change24h]);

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

  // Smooth live ticking price update
  useEffect(() => {
    if (!currentPrice || currentPrice <= 0) return;
    setCandles(prev => {
      if (!prev || !prev.length) return prev;
      const last = prev[prev.length - 1];
      if (last.close === currentPrice) return prev;

      setLastTickDirection(currentPrice >= last.close ? 'up' : 'down');
      const timer = setTimeout(() => setLastTickDirection(null), 800);

      const ratio = last.close > 0 ? currentPrice / last.close : 1;
      if (ratio > 2.5 || ratio < 0.4) {
        return generateDeterministicPriceSeries(symbol || 'TOKEN', currentPrice, change24h || 0, activeTimeframe);
      }

      const updatedLast: ChartCandle = {
        ...last,
        close: currentPrice,
        high: Math.max(last.high, currentPrice),
        low: Math.min(last.low, currentPrice),
        volume: last.volume + Math.round(Math.abs(currentPrice - last.close) * (last.volume > 0 ? 50 : 10))
      };
      return enrichWithIndicators([...prev.slice(0, -1), updatedLast]);
    });
  }, [currentPrice]);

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
    if (!safeCandles.length) {
      return {
        minPrice: toDisplayValue(currentTokenPrice * 0.98),
        maxPrice: toDisplayValue(currentTokenPrice * 1.02),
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

    if (binaryStrikePrice) {
      const strikeVal = toDisplayValue(binaryStrikePrice);
      if (strikeVal < min) min = strikeVal * 0.99;
      if (strikeVal > max) max = strikeVal * 1.01;
    }

    const startVal = toDisplayValue(safeCandles[0]?.open || currentTokenPrice);
    const endVal = toDisplayValue(safeCandles[safeCandles.length - 1]?.close || currentTokenPrice);
    const pChange = startVal > 0 ? ((endVal - startVal) / startVal) * 100 : change24h;

    // Generous padding so wicks and indicator lines don't collide with top/bottom axes
    const range = max - min || (toDisplayValue(currentTokenPrice) * 0.05);
    const paddedMin = Math.max(0, min - range * 0.08);
    const paddedMax = max + range * 0.08;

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
  const topPadding = 16;
  const bottomPadding = 20;
  
  const availableHeight = svgHeight - rsiHeight - topPadding - bottomPadding;
  const chartHeight = showVolume ? availableHeight * 0.78 : availableHeight * 0.94;
  const volHeight = availableHeight * 0.20;

  // Map coordinates
  const points = useMemo(() => {
    const safeCandles = candles || [];
    if (!safeCandles.length) return [];
    const count = safeCandles.length;
    const priceRange = maxPrice - minPrice || 1;

    return safeCandles.map((c, i) => {
      // Position within chartAreaWidth (leaving right 65px purely for axis)
      const x = count > 1 ? (i / (count - 1)) * (chartAreaWidth - 16) + 8 : chartAreaWidth / 2;
      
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

      // Volume bar height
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
    const currentVal = toDisplayValue(currentTokenPrice);
    return topPadding + chartHeight - ((currentVal - minPrice) / priceRange) * chartHeight;
  }, [currentTokenPrice, maxPrice, minPrice, topPadding, chartHeight, priceMode, mcapMultiplier, points]);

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
        ? 'bg-[#090d15] border border-[#1a2333] rounded-2xl p-2.5 sm:p-3 space-y-2' 
        : 'bg-[#080c14] border border-[#1a2333] rounded-2xl sm:rounded-3xl p-3 sm:p-4 space-y-3 shadow-xl'
    }`}>
      
      {/* 1. Pump.fun Signature Header: Token Branding, Market Cap vs Price, King of the Hill & Ticker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-[#162030]">
        
        {/* Token Info & Live Price / MCAP */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500/20 via-cyan-500/10 to-purple-500/20 border border-emerald-500/30 flex items-center justify-center font-black text-white text-base shadow-inner">
              {symbol ? symbol.slice(0, 3) : 'TOK'}
            </div>
            {isPumpToken && (
              <span className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full bg-amber-400 text-black text-[9px] font-black flex items-center shadow">
                <Crown className="w-2.5 h-2.5" />
              </span>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-white text-base tracking-wide flex items-center gap-1.5">
                {symbol || 'TOKEN'}
                <span className="text-[10px] text-slate-400 font-mono font-normal">/USD</span>
              </span>
              
              {/* Pump.fun Verified Badge */}
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-bold flex items-center gap-1">
                <Zap className="w-2.5 h-2.5 fill-current" />
                <span>PUMP</span>
              </span>

              {/* 24h Delta Badge */}
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-xs font-black font-mono shadow-sm transition-all ${
                  isPositive 
                    ? 'bg-emerald-500/15 text-[#00ffa3] border border-emerald-500/30' 
                    : 'bg-rose-500/15 text-[#ff3b69] border border-rose-500/30'
                }`}
              >
                {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {periodChange >= 0 ? '+' : ''}{periodChange}%
              </span>
            </div>

            {/* Current Active Value with Tick Direction Glow */}
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl sm:text-3xl font-black font-mono tracking-tight transition-colors duration-300 ${
                lastTickDirection === 'up' ? 'text-emerald-400' : lastTickDirection === 'down' ? 'text-rose-400' : 'text-white'
              }`}>
                {formatPrice(activeDisplayValue)}
              </span>

              {priceMode === 'mcap' ? (
                <span className="text-[11px] font-mono text-amber-300/90 font-bold bg-amber-400/10 px-1.5 py-0.5 rounded border border-amber-400/20">
                  MCAP
                </span>
              ) : (
                <span className="text-[11px] font-mono text-slate-400">
                  ≈ ${(computedMarketCap / 1000).toFixed(1)}k MC
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls & Mode Switchers */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Market Cap ($MCAP) vs Token Price ($PRICE) Switcher */}
          <div className="flex items-center p-0.5 rounded-xl bg-[#0f1622] border border-[#1e2a3c]">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setPriceMode('price');
              }}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black font-mono transition-all cursor-pointer ${
                priceMode === 'price'
                  ? 'bg-emerald-500 text-black shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Tampilkan harga satuan token dalam USD"
            >
              $ PRICE
            </button>
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setPriceMode('mcap');
              }}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black font-mono flex items-center gap-1 transition-all cursor-pointer ${
                priceMode === 'mcap'
                  ? 'bg-amber-400 text-black shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Tampilkan valuasi Market Cap seperti Pump.fun & FOMO"
            >
              <Crown className="w-3 h-3" />
              <span>MCAP</span>
            </button>
          </div>

          {/* DexScreener Live Official Embed Option */}
          {dexEmbedUrl && (
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                setShowDexEmbed(!showDexEmbed);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold font-mono flex items-center gap-1.5 transition-all cursor-pointer ${
                showDexEmbed
                  ? 'bg-purple-600 text-white shadow-md border border-purple-400'
                  : 'bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/25'
              }`}
              title="Buka live chart resmi DexScreener"
            >
              <ExternalLink className="w-3 h-3" />
              <span>{showDexEmbed ? 'Pump Chart' : 'DexScreener'}</span>
            </button>
          )}

          {/* Fullscreen Expansion Toggle */}
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setIsFullscreen(!isFullscreen);
            }}
            className="p-1.5 rounded-xl bg-[#0f1622] border border-[#1e2a3c] text-slate-400 hover:text-white transition-all cursor-pointer"
            title={isFullscreen ? 'Kecilkan' : 'Perbesar chart'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 2. Pump.fun Signature Bonding Curve & Buy/Sell Ratio Banner */}
      {showBondingCurve && (
        <div className="p-2 sm:p-2.5 rounded-xl bg-[#0c121c] border border-[#1a2536] space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <div className="flex items-center gap-1.5 font-bold">
              <Crown className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              <span className="text-white">King of the Hill / Bonding Curve:</span>
              <span className={`font-black ${bondingProgress >= 100 ? 'text-emerald-400' : 'text-amber-300'}`}>
                {bondingProgress}%
              </span>
            </div>

            <div className="text-[10px] text-slate-400 flex items-center gap-2">
              <span className="hidden sm:inline">Target Migrasi: <strong className="text-slate-200">$69,000 MCAP</strong></span>
              <span className="px-1.5 py-0.2 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-bold">
                {bondingProgress >= 100 ? 'GRADUATED 🚀' : 'RAYDIUM / DEX'}
              </span>
            </div>
          </div>

          {/* Animated Neon Gradient Bonding Curve Bar */}
          <div className="relative w-full h-2 rounded-full bg-[#141b27] overflow-hidden border border-[#1e2a3c]">
            <div
              className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-emerald-500 via-cyan-400 to-amber-400 shadow-[0_0_10px_rgba(0,255,163,0.5)]"
              style={{ width: `${bondingProgress}%` }}
            />
          </div>

          {/* Buy vs Sell Volume Pressure Strip */}
          <div className="flex items-center justify-between text-[10px] font-mono pt-0.5 text-slate-400">
            <div className="flex items-center gap-1 text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Buy: {buyPercent}% ({buyVolFormatted})</span>
            </div>

            {/* Visual ratio bar */}
            <div className="w-24 sm:w-36 h-1.5 rounded-full bg-rose-500/30 overflow-hidden flex">
              <div className="h-full bg-emerald-400" style={{ width: `${buyPercent}%` }} />
            </div>

            <div className="flex items-center gap-1 text-rose-400 font-bold">
              <span>Sell: {sellPercent}% ({sellVolFormatted})</span>
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            </div>
          </div>
        </div>
      )}

      {/* 3. Timeframes & Quick Toolbar (1s, 5s, 1m, 5m, 15m, 1H, 4H, 1D) */}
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
        </div>

        {/* Toolbar: Candle/Line, Indicators, Bubbles Toggle */}
        <div className="flex items-center gap-1 shrink-0">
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

          {/* Pump.fun Live Trade Bubbles Toggle */}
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
            title="Tampilkan bubble trade beli/jual langsung di chart seperti Pump.fun"
          >
            <span>🫧</span>
            <span>Bubbles</span>
          </button>

          {/* Indicator Selector */}
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveIndicator(prev => (prev === 'MA' ? 'EMA' : prev === 'EMA' ? 'BOLL' : prev === 'BOLL' ? 'RSI' : prev === 'RSI' ? 'none' : 'MA'));
            }}
            className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-all flex items-center gap-1 cursor-pointer ${
              activeIndicator !== 'none'
                ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Pilih indikator teknikal (MA, EMA, Bollinger, RSI)"
          >
            <Activity className="w-3 h-3" />
            <span>{activeIndicator === 'none' ? 'Ind: Off' : activeIndicator}</span>
          </button>
        </div>
      </div>

      {/* 4. Binary Live Prediction Overlay (if active) */}
      {binaryStrikePrice && binaryPredictionSide && (
        <div className={`p-2.5 rounded-xl border flex items-center justify-between transition-all font-mono text-xs ${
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
            <span className="text-amber-300 font-bold animate-pulse">{binaryTimeRemaining}s</span>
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

          {/* Large Stylized Token Watermark (TradingView / Pump.fun signature) */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.035] select-none">
            <div className="text-center font-black font-mono">
              <div className="text-5xl sm:text-7xl uppercase tracking-widest text-white">{symbol || 'PUMP'}</div>
              <div className="text-sm sm:text-base tracking-widest text-emerald-400 mt-1">PUMP.FUN / FOMO DEGEN CHART</div>
            </div>
          </div>

          {/* High / Low Badges in visible range */}
          {points[highestIndex] && (
            <div
              className="absolute pointer-events-none text-[9px] font-mono font-bold text-emerald-400 bg-[#0c1420]/90 px-1.5 py-0.5 rounded border border-emerald-500/30 shadow-sm flex items-center gap-0.5 z-10"
              style={{
                left: `${Math.min(chartAreaWidth - 65, Math.max(10, points[highestIndex].x - 20))}px`,
                top: `${Math.max(4, points[highestIndex].highY - 18)}px`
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
                left: `${Math.min(chartAreaWidth - 65, Math.max(10, points[lowestIndex].x - 20))}px`,
                top: `${Math.min(chartHeight - 4, points[lowestIndex].lowY + 4)}px`
              }}
            >
              <span>▼ L:</span>
              <span>{formatPrice(toDisplayValue(candles[lowestIndex].low))}</span>
            </div>
          )}

          {/* Dedicated Right-Side Price Axis Scale */}
          <div className="absolute right-0 top-0 bottom-0 w-[65px] bg-[#080d16]/80 border-l border-[#162030] flex flex-col justify-between py-3 pr-1 text-[10px] font-mono text-slate-400 text-right pointer-events-none z-10">
            <span>{formatPrice(maxPrice)}</span>
            <span>{formatPrice((maxPrice * 2 + minPrice) / 3)}</span>
            <span>{formatPrice((maxPrice + minPrice * 2) / 3)}</span>
            <span>{formatPrice(minPrice)}</span>
          </div>

          {/* Live Price Tag on Right Axis */}
          {currentLiveY !== null && (
            <div
              className={`absolute right-0 px-1.5 py-0.5 rounded-l text-[10px] font-mono font-bold text-black flex items-center gap-1 shadow-lg z-20 transition-all ${
                isPositive ? 'bg-[#00ffa3]' : 'bg-[#ff3b69] text-white'
              }`}
              style={{ top: `${Math.min(chartActualHeight - 22, Math.max(6, currentLiveY - 10))}px` }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-ping" />
              <span>{formatPrice(toDisplayValue(currentTokenPrice))}</span>
            </div>
          )}

          {/* Interactive HUD / Crosshair Tooltip Box */}
          {activePoint && hoverIndex !== null && (
            <div className="absolute top-2 left-2 pointer-events-none z-30 bg-[#0a101b]/95 border border-[#1f2b3e] p-2 rounded-xl text-[10px] font-mono text-slate-300 shadow-2xl backdrop-blur-md space-y-1">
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

            {/* Subtle Horizontal Guide Lines */}
            <line x1={0} y1={topPadding} x2={chartAreaWidth} y2={topPadding} stroke="#172233" strokeDasharray="3 3" opacity="0.6" />
            <line x1={0} y1={topPadding + chartHeight * 0.33} x2={chartAreaWidth} y2={topPadding + chartHeight * 0.33} stroke="#172233" strokeDasharray="3 3" opacity="0.6" />
            <line x1={0} y1={topPadding + chartHeight * 0.66} x2={chartAreaWidth} y2={topPadding + chartHeight * 0.66} stroke="#172233" strokeDasharray="3 3" opacity="0.6" />
            <line x1={0} y1={topPadding + chartHeight} x2={chartAreaWidth} y2={topPadding + chartHeight} stroke="#172233" opacity="0.8" />

            {/* Horizontal Live Price Line */}
            {currentLiveY !== null && (
              <line
                x1={0}
                y1={currentLiveY}
                x2={chartAreaWidth}
                y2={currentLiveY}
                stroke={isPositive ? '#00ffa3' : '#ff3b69'}
                strokeWidth="1.2"
                strokeDasharray="4 3"
                opacity="0.85"
              />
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

            {/* CANDLESTICK MODE (Authentic Pump.fun Candlesticks) */}
            {chartType === 'candle' &&
              points.map((p, idx) => {
                const candleW = Math.max(3.5, (chartAreaWidth / points.length) * 0.72);
                const topY = Math.min(p.openY, p.y);
                const botY = Math.max(p.openY, p.y);
                const bodyHeight = Math.max(2, botY - topY);
                const candleColor = p.isUp ? '#00ffa3' : '#ff3b69';

                return (
                  <g key={`candle-${idx}`}>
                    {/* Wick Line */}
                    <line
                      x1={p.x}
                      y1={p.highY}
                      x2={p.x}
                      y2={p.lowY}
                      stroke={candleColor}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    {/* Candle Body */}
                    <rect
                      x={p.x - candleW / 2}
                      y={topY}
                      width={candleW}
                      height={bodyHeight}
                      fill={candleColor}
                      stroke={candleColor}
                      strokeWidth="0.5"
                      rx="1"
                    />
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
              className={`absolute pointer-events-none px-2 py-0.5 rounded-full text-[9px] font-mono font-black border shadow-lg flex items-center gap-1 z-20 animate-bounce transition-all ${
                b.type === 'buy'
                  ? 'bg-emerald-500/90 text-black border-emerald-300 shadow-emerald-500/20'
                  : 'bg-rose-500/90 text-white border-rose-300 shadow-rose-500/20'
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

        {/* Live volume & update status */}
        <div className="flex items-center gap-2 text-slate-500">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Real-time Degen Ticker</span>
        </div>
      </div>
    </div>
  );
};
