import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  BarChart2,
  LineChart as LineChartIcon,
  Maximize2,
  Minimize2,
  Eye,
  EyeOff,
  Activity,
  Layers,
  Sparkles,
  Target
} from 'lucide-react';
import {
  ChartCandle,
  ChartTimeframe,
  fetchTokenKlineData,
  generateDeterministicPriceSeries,
  enrichWithIndicators
} from '../services/chartData';
import { NativeBridge } from '../services/nativeBridge';

interface PriceChartProps {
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
}

export const PriceChart: React.FC<PriceChartProps> = ({
  symbol,
  currentPrice,
  change24h,
  height = 250,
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
  binaryPayoutUsd = 0
}) => {
  const [internalTimeframe, setInternalTimeframe] = useState<ChartTimeframe>('1D');
  const activeTimeframe = externalTimeframe || internalTimeframe;

  const [chartType, setChartType] = useState<'line' | 'candle'>('candle');
  const [showVolume, setShowVolume] = useState<boolean>(true);
  const [activeIndicator, setActiveIndicator] = useState<'none' | 'MA' | 'EMA' | 'BOLL' | 'RSI'>('MA');
  const [showDexEmbed, setShowDexEmbed] = useState<boolean>(false);
  
  // Initialize with immediate deterministic candles so chart is NEVER blank on Android APK
  const [candles, setCandles] = useState<ChartCandle[]>(() => 
    generateDeterministicPriceSeries(symbol || 'TOKEN', (currentPrice && currentPrice > 0) ? currentPrice : 1, change24h || 0, activeTimeframe)
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  // Interactive scrubber state
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load candles when symbol, timeframe, or pairAddress changes
  useEffect(() => {
    let isMounted = true;
    const safePrice = (currentPrice && currentPrice > 0) ? currentPrice : 1;
    const fallback = generateDeterministicPriceSeries(symbol || 'TOKEN', safePrice, change24h || 0, activeTimeframe);
    
    // Set fallback immediately so user sees chart in 0ms
    setCandles(fallback);
    
    fetchTokenKlineData(symbol, safePrice, change24h, activeTimeframe, pairAddress, networkId, contractAddress).then(data => {
      if (isMounted && data && data.length > 0) {
        setCandles(data);
        setIsLoading(false);
      }
    }).catch(() => {
      if (isMounted) {
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [symbol, activeTimeframe, pairAddress, networkId, contractAddress]);

  // Smooth live ticking price update on the latest candle (without re-fetching or reloading chart)
  useEffect(() => {
    if (!currentPrice || currentPrice <= 0) return;
    setCandles(prev => {
      if (!prev || !prev.length) return prev;
      const last = prev[prev.length - 1];
      if (last.close === currentPrice) return prev;

      // Sane range protection: If currentPrice diverges by > 2.5x from last.close,
      // re-anchor the series smoothly instead of creating a freak spike that distorts the SVG coordinate space!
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

  // Min, Max and overall statistics
  const { minPrice, maxPrice, startPrice, endPrice, periodChange, maxVolume } = useMemo(() => {
    const safeCandles = candles || [];
    if (!safeCandles.length) {
      return {
        minPrice: currentPrice * 0.98,
        maxPrice: currentPrice * 1.02,
        startPrice: currentPrice,
        endPrice: currentPrice,
        periodChange: change24h,
        maxVolume: 100
      };
    }

    let min = Infinity;
    let max = -Infinity;
    let maxVol = 0;

    safeCandles.forEach(c => {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
      if (c.bollinger) {
        if (c.bollinger.lower < min) min = c.bollinger.lower;
        if (c.bollinger.upper > max) max = c.bollinger.upper;
      }
      if (c.volume > maxVol) maxVol = c.volume;
    });

    if (binaryStrikePrice) {
      if (binaryStrikePrice < min) min = binaryStrikePrice * 0.99;
      if (binaryStrikePrice > max) max = binaryStrikePrice * 1.01;
    }

    const start = safeCandles[0]?.open || currentPrice;
    const end = safeCandles[safeCandles.length - 1]?.close || currentPrice;
    const pChange = start > 0 ? ((end - start) / start) * 100 : change24h;

    // Add padding to bounds
    const range = max - min || (currentPrice > 0 ? currentPrice * 0.02 : 1);
    const paddedMin = Math.max(0, min - range * 0.06);
    const paddedMax = max > 0 ? max + range * 0.06 : 1;

    return {
      minPrice: paddedMin,
      maxPrice: paddedMax,
      startPrice: start,
      endPrice: end,
      periodChange: parseFloat(pChange.toFixed(2)),
      maxVolume: maxVol || 100
    };
  }, [candles, currentPrice, change24h, binaryStrikePrice]);

  const isPositive = (hoverIndex !== null ? periodChange : change24h) >= 0;
  const strokeColor = isPositive ? '#00f0ff' : '#ff3b69';
  const fillColor = isPositive ? 'rgba(0, 240, 255, 0.12)' : 'rgba(255, 59, 105, 0.12)';

  // Active hover candle or latest candle
  const activeCandle = useMemo(() => {
    const safeCandles = candles || [];
    if (hoverIndex !== null && safeCandles[hoverIndex]) {
      return safeCandles[hoverIndex];
    }
    return safeCandles[safeCandles.length - 1] || null;
  }, [hoverIndex, candles]);

  const activeDisplayPrice = activeCandle ? activeCandle.close : currentPrice;

  // Format currency helper
  const formatPrice = (val: number) => {
    if (!val || val <= 0) return '$0.00';
    if (val >= 1000) return '$' + val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (val >= 1) return '$' + val.toFixed(2);
    if (val >= 0.01) return '$' + val.toFixed(4);
    if (val >= 0.0001) return '$' + val.toFixed(6);
    return '$' + val.toFixed(8);
  };

  // SVG dimensions
  const svgWidth = 600;
  const svgHeight = height;
  const showRsiPanel = activeIndicator === 'RSI';
  const rsiHeight = showRsiPanel ? 50 : 0;
  const chartHeight = showVolume ? (svgHeight - rsiHeight) * 0.76 : (svgHeight - rsiHeight) * 0.92;
  const volHeight = (svgHeight - rsiHeight) * 0.18;

  // Map coordinates
  const points = useMemo(() => {
    const safeCandles = candles || [];
    if (!safeCandles.length) return [];
    const count = safeCandles.length;
    const priceRange = maxPrice - minPrice || 1;

    return safeCandles.map((c, i) => {
      const x = count > 1 ? (i / (count - 1)) * svgWidth : svgWidth / 2;
      const y = chartHeight - ((c.close - minPrice) / priceRange) * chartHeight;
      const openY = chartHeight - ((c.open - minPrice) / priceRange) * chartHeight;
      const highY = chartHeight - ((c.high - minPrice) / priceRange) * chartHeight;
      const lowY = chartHeight - ((c.low - minPrice) / priceRange) * chartHeight;

      // Moving Averages Y
      const ma7Y = c.ma7 ? chartHeight - ((c.ma7 - minPrice) / priceRange) * chartHeight : null;
      const ma25Y = c.ma25 ? chartHeight - ((c.ma25 - minPrice) / priceRange) * chartHeight : null;
      const ma99Y = c.ma99 ? chartHeight - ((c.ma99 - minPrice) / priceRange) * chartHeight : null;
      const emaY = c.ema ? chartHeight - ((c.ema - minPrice) / priceRange) * chartHeight : null;

      // Bollinger Bands Y
      const bbUpperY = c.bollinger ? chartHeight - ((c.bollinger.upper - minPrice) / priceRange) * chartHeight : null;
      const bbMidY = c.bollinger ? chartHeight - ((c.bollinger.middle - minPrice) / priceRange) * chartHeight : null;
      const bbLowerY = c.bollinger ? chartHeight - ((c.bollinger.lower - minPrice) / priceRange) * chartHeight : null;

      // RSI Y (0 - 100 scaled into rsiHeight panel at bottom)
      const rsiVal = c.rsi ?? 50;
      const rsiPanelTop = svgHeight - rsiHeight + 4;
      const rsiY = rsiPanelTop + (rsiHeight - 8) - (rsiVal / 100) * (rsiHeight - 8);

      // Volume bar height
      const volBarH = (c.volume / maxVolume) * volHeight;
      const volY = (svgHeight - rsiHeight) - volBarH;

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
        isUp: c.close >= c.open
      };
    });
  }, [candles, minPrice, maxPrice, chartHeight, svgHeight, maxVolume, volHeight, rsiHeight]);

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

    const aPath = `${lPath} L ${points[points.length - 1].x} ${chartHeight} L ${points[0].x} ${chartHeight} Z`;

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
  }, [points, chartHeight]);

  // Binary Strike Price Y coordinate
  const binaryStrikeY = useMemo(() => {
    if (!binaryStrikePrice) return null;
    const priceRange = maxPrice - minPrice || 1;
    return chartHeight - ((binaryStrikePrice - minPrice) / priceRange) * chartHeight;
  }, [binaryStrikePrice, minPrice, maxPrice, chartHeight]);

  // Binary in-the-money status
  const isBinaryWinning = useMemo(() => {
    if (!binaryStrikePrice || !binaryPredictionSide) return false;
    if (binaryPredictionSide === 'call') {
      return currentPrice >= binaryStrikePrice;
    } else {
      return currentPrice <= binaryStrikePrice;
    }
  }, [binaryStrikePrice, binaryPredictionSide, currentPrice]);

  // Handle touch and mouse scrubbing
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const safeCandles = candles || [];
    if (!containerRef.current || !safeCandles.length) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const fraction = relX / rect.width;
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
    <div className={`w-full select-none relative ${
      compact 
        ? 'bg-transparent p-0 space-y-1.5' 
        : 'bg-[#11161d] border border-[#212835] rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm'
    }`}>
      
      {/* Binary Live Trade Overlay Banner (if active) */}
      {binaryStrikePrice && binaryPredictionSide && (
        <div className={`p-2.5 rounded-2xl border flex items-center justify-between transition-all ${
          isBinaryWinning 
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' 
            : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
        }`}>
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded-lg text-xs font-black uppercase font-mono ${
              binaryPredictionSide === 'call' ? 'bg-emerald-500 text-black' : 'bg-rose-500 text-white'
            }`}>
              {binaryPredictionSide === 'call' ? '▲ HIGHER / CALL' : '▼ LOWER / PUT'}
            </span>
            <div className="text-xs font-mono">
              Strike: <span className="font-bold text-white">${binaryStrikePrice.toLocaleString()}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <div className="flex items-center gap-1">
              <span className="text-slate-400">Sisa:</span>
              <span className="font-bold text-amber-300 animate-pulse">{binaryTimeRemaining}s</span>
            </div>
            <div className="font-bold">
              {isBinaryWinning ? `Profit +$${binaryPayoutUsd.toFixed(2)}` : 'Di Luar Target'}
            </div>
          </div>
        </div>
      )}

      {/* Top Header: Current active price, Change stats, Chart Type & Indicators */}
      {!compact ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
                {formatPrice(activeDisplayPrice)}
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold font-mono ${
                  isPositive ? 'bg-emerald-500/15 text-[#00f0ff]' : 'bg-rose-500/15 text-[#ff3b69]'
                }`}
              >
                {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {periodChange >= 0 ? '+' : ''}
                {periodChange}%
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono flex-wrap">
              <span>{activeCandle ? activeCandle.timeLabel : 'Live Ticker'}</span>
              {activeCandle && (
                <>
                  <span className="text-slate-600">•</span>
                  <span>O: <span className="text-slate-300">{formatPrice(activeCandle.open)}</span></span>
                  <span>H: <span className="text-emerald-400">{formatPrice(activeCandle.high)}</span></span>
                  <span>L: <span className="text-rose-400">{formatPrice(activeCandle.low)}</span></span>
                  <span>C: <span className="text-cyan-400">{formatPrice(activeCandle.close)}</span></span>
                </>
              )}
            </div>
          </div>

          {/* Action Controls: Chart Mode (Line / Candle), Indicators (MA, EMA, BOLL, RSI, VOL) */}
          {showControls && (
            <div className="flex items-center gap-1.5 bg-[#161c24] p-1 rounded-2xl border border-[#212835] flex-wrap">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setChartType('line');
                }}
                title="Line Chart"
                className={`p-1.5 rounded-xl text-xs font-bold transition-all ${
                  chartType === 'line'
                    ? 'bg-[#00f0ff] text-black shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LineChartIcon className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setChartType('candle');
                }}
                title="Candlestick Chart"
                className={`p-1.5 rounded-xl text-xs font-bold transition-all ${
                  chartType === 'candle'
                    ? 'bg-[#00f0ff] text-black shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <BarChart2 className="w-4 h-4" />
              </button>

              {showIndicators && (
                <>
                  <div className="w-[1px] h-4 bg-[#263142] mx-0.5" />

                  {(['MA', 'EMA', 'BOLL', 'RSI'] as const).map(ind => (
                    <button
                      key={ind}
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setActiveIndicator(prev => (prev === ind ? 'none' : ind));
                      }}
                      title={`Indikator Teknis ${ind}`}
                      className={`px-2 py-1 rounded-xl text-[10px] font-extrabold font-mono transition-all ${
                        activeIndicator === ind
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {ind}
                    </button>
                  ))}

                  <button
                    onClick={() => setShowVolume(!showVolume)}
                    title="Volume Bars"
                    className={`px-2 py-1 rounded-xl text-[10px] font-extrabold font-mono transition-all ${
                      showVolume
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    VOL
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Compact Mode: Minimalist OHLC ticker strip (no duplicate big price) */
        <div className="flex items-center justify-between text-[10px] sm:text-xs text-neutral-400 font-mono px-1 py-0.5 overflow-x-auto custom-scrollbar">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-neutral-500">{activeCandle ? activeCandle.timeLabel : 'Live'}</span>
            {activeCandle && (
              <>
                <span>O:<span className="text-neutral-300">{formatPrice(activeCandle.open)}</span></span>
                <span>H:<span className="text-emerald-400">{formatPrice(activeCandle.high)}</span></span>
                <span>L:<span className="text-rose-400">{formatPrice(activeCandle.low)}</span></span>
                <span>C:<span className="text-cyan-400 font-bold">{formatPrice(activeCandle.close)}</span></span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0 ml-2">
            {dexEmbedUrl && (
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setShowDexEmbed(!showDexEmbed);
                }}
                className={`px-2 py-0.5 rounded text-[9px] font-bold flex items-center gap-1 transition-all ${
                  showDexEmbed
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-purple-500/20 text-purple-300 border border-purple-500/30 hover:bg-purple-500/30'
                }`}
                title="Beralih ke tampilan live chart resmi DexScreener"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                <span>{showDexEmbed ? 'Candle Asli' : 'DexScreener Embed'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setChartType(chartType === 'candle' ? 'line' : 'candle');
              }}
              className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#141b26] text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/20"
            >
              {chartType === 'candle' ? '🕯️ Candle' : '📈 Line'}
            </button>
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setActiveIndicator(prev => (prev === 'MA' ? 'EMA' : prev === 'EMA' ? 'BOLL' : prev === 'BOLL' ? 'none' : 'MA'));
              }}
              className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#141b26] text-amber-300 border border-amber-500/30 hover:bg-amber-500/20"
            >
              {activeIndicator === 'none' ? 'No Ind' : activeIndicator}
            </button>
          </div>
        </div>
      )}

      {/* DexScreener Official Live Embed View */}
      {showDexEmbed && dexEmbedUrl ? (
        <div
          className="relative w-full rounded-2xl overflow-hidden border border-neutral-800 bg-[#0c1017] shadow-inner"
          style={{ height: `${Math.max(height, 320)}px` }}
        >
          <iframe
            src={dexEmbedUrl}
            title={`DexScreener Official Live Chart ${symbol}`}
            className="w-full h-full border-0"
            loading="lazy"
          />
        </div>
      ) : (
        /* Main Interactive Chart Canvas (SVG) */
        <div
          ref={containerRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="relative w-full cursor-crosshair touch-none"
          style={{ height: `${height}px` }}
        >
        {/* Horizontal Guide Grid Lines */}
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20">
          <div className="border-b border-dashed border-slate-600 w-full" />
          <div className="border-b border-dashed border-slate-600 w-full" />
          <div className="border-b border-dashed border-slate-600 w-full" />
        </div>

        {/* Price Axis Labels on Right */}
        <div className="absolute right-0 top-0 bottom-0 flex flex-col justify-between text-[10px] font-mono text-slate-500 pointer-events-none pr-1">
          <span>{formatPrice(maxPrice)}</span>
          <span>{formatPrice((maxPrice + minPrice) / 2)}</span>
          <span>{formatPrice(minPrice)}</span>
        </div>

        {/* SVG Drawing */}
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
        >
          <defs>
            <linearGradient id={`chart-grad-${symbol}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
              <stop offset="70%" stopColor={strokeColor} stopOpacity="0.05" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>

            <linearGradient id="vol-grad-up" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#00f0ff" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="vol-grad-down" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff3b69" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#ff3b69" stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {/* Bollinger Bands Shaded Area */}
          {activeIndicator === 'BOLL' && bbAreaPath && (
            <path d={bbAreaPath} fill="rgba(59, 130, 246, 0.08)" />
          )}

          {/* Volume Histogram Bars */}
          {showVolume &&
            points.map((p, idx) => {
              const barWidth = Math.max(2, (svgWidth / points.length) * 0.7);
              return (
                <rect
                  key={`vol-${idx}`}
                  x={p.x - barWidth / 2}
                  y={p.volY}
                  width={barWidth}
                  height={p.volBarH}
                  fill={p.isUp ? 'url(#vol-grad-up)' : 'url(#vol-grad-down)'}
                  rx="1"
                />
              );
            })}

          {/* LINE CHART MODE */}
          {chartType === 'line' && (
            <>
              {/* Gradient Area Fill */}
              <path d={areaPath} fill={`url(#chart-grad-${symbol})`} />

              {/* Main Curve Line */}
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

          {/* CANDLESTICK MODE */}
          {chartType === 'candle' &&
            points.map((p, idx) => {
              const candleW = Math.max(3, (svgWidth / points.length) * 0.65);
              const topY = Math.min(p.openY, p.y);
              const botY = Math.max(p.openY, p.y);
              const bodyHeight = Math.max(2, botY - topY);
              const color = p.isUp ? '#00f0ff' : '#ff3b69';

              return (
                <g key={`candle-${idx}`}>
                  {/* Upper & Lower Wick */}
                  <line
                    x1={p.x}
                    y1={p.highY}
                    x2={p.x}
                    y2={p.lowY}
                    stroke={color}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  {/* Candle Body */}
                  <rect
                    x={p.x - candleW / 2}
                    y={topY}
                    width={candleW}
                    height={bodyHeight}
                    fill={color}
                    rx="1"
                  />
                </g>
              );
            })}

          {/* TECHNICAL INDICATORS OVERLAY */}
          {activeIndicator === 'MA' && (
            <>
              {ma7Path && (
                <path d={ma7Path} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.9" />
              )}
              {ma25Path && (
                <path d={ma25Path} fill="none" stroke="#60a5fa" strokeWidth="1.5" opacity="0.9" />
              )}
              {ma99Path && (
                <path d={ma99Path} fill="none" stroke="#c084fc" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.7" />
              )}
            </>
          )}

          {activeIndicator === 'EMA' && emaPath && (
            <path d={emaPath} fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.95" />
          )}

          {activeIndicator === 'BOLL' && (
            <>
              {bbUpperPath && <path d={bbUpperPath} fill="none" stroke="#60a5fa" strokeWidth="1.5" opacity="0.7" />}
              {ma25Path && <path d={ma25Path} fill="none" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="3 3" />}
              {bbLowerPath && <path d={bbLowerPath} fill="none" stroke="#60a5fa" strokeWidth="1.5" opacity="0.7" />}
            </>
          )}

          {/* RSI Subpanel */}
          {showRsiPanel && (
            <g>
              {/* Panel separator line */}
              <line
                x1={0}
                y1={svgHeight - rsiHeight}
                x2={svgWidth}
                y2={svgHeight - rsiHeight}
                stroke="#252e3e"
                strokeWidth="1"
              />
              {/* Overbought 70 level line */}
              <line
                x1={0}
                y1={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.3}
                x2={svgWidth}
                y2={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.3}
                stroke="#ff3b69"
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.5"
              />
              {/* Oversold 30 level line */}
              <line
                x1={0}
                y1={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.7}
                x2={svgWidth}
                y2={svgHeight - rsiHeight + 4 + (rsiHeight - 8) * 0.7}
                stroke="#00f0ff"
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.5"
              />
              {/* RSI Curve */}
              {rsiPath && (
                <path d={rsiPath} fill="none" stroke="#f59e0b" strokeWidth="1.8" />
              )}
            </g>
          )}

          {/* BINARY STRIKE PRICE TARGET LINE */}
          {binaryStrikeY !== null && (
            <g>
              <line
                x1={0}
                y1={binaryStrikeY}
                x2={svgWidth}
                y2={binaryStrikeY}
                stroke={binaryPredictionSide === 'call' ? '#10b981' : '#f43f5e'}
                strokeWidth="2"
                strokeDasharray="4 2"
              />
              <rect
                x={svgWidth - 95}
                y={binaryStrikeY - 10}
                width="95"
                height="20"
                fill={binaryPredictionSide === 'call' ? '#10b981' : '#f43f5e'}
                rx="4"
              />
              <text
                x={svgWidth - 47}
                y={binaryStrikeY + 4}
                fill="#ffffff"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
                fontFamily="monospace"
              >
                STRIKE ${binaryStrikePrice?.toFixed(1)}
              </text>
            </g>
          )}

          {/* Crosshair Cursor on Scrubber Hover */}
          {activePoint && hoverIndex !== null && (
            <g>
              {/* Vertical Crosshair */}
              <line
                x1={activePoint.x}
                y1={0}
                x2={activePoint.x}
                y2={svgHeight}
                stroke="#00f0ff"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.75"
              />
              {/* Horizontal Crosshair */}
              <line
                x1={0}
                y1={activePoint.y}
                x2={svgWidth}
                y2={activePoint.y}
                stroke="#00f0ff"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.4"
              />
              {/* Glowing Indicator Dot */}
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="6"
                fill="#00f0ff"
                className="filter drop-shadow-[0_0_8px_#00f0ff]"
              />
              <circle cx={activePoint.x} cy={activePoint.y} r="2.5" fill="#0d1117" />
            </g>
          )}

          {/* Latest Live Point Pulse (when not scrubbing) */}
          {hoverIndex === null && points.length > 0 && (
            <g>
              <circle
                cx={points[points.length - 1].x}
                cy={points[points.length - 1].y}
                r="4"
                fill={strokeColor}
                className="animate-ping opacity-75"
              />
              <circle
                cx={points[points.length - 1].x}
                cy={points[points.length - 1].y}
                r="3"
                fill={strokeColor}
              />
            </g>
          )}
        </svg>
      </div>
      )}

      {/* Indicator Legend Ribbon */}
      <div className="flex items-center gap-3 text-[10px] font-mono text-slate-400 pt-1 flex-wrap">
        {activeIndicator === 'MA' && (
          <>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-amber-400 rounded-full" />
              <span>MA(7): <span className="text-amber-300">{activeCandle?.ma7 ? formatPrice(activeCandle.ma7) : '—'}</span></span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-blue-400 rounded-full" />
              <span>MA(25): <span className="text-blue-300">{activeCandle?.ma25 ? formatPrice(activeCandle.ma25) : '—'}</span></span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-purple-400 rounded-full" />
              <span>MA(99): <span className="text-purple-300">{activeCandle?.ma99 ? formatPrice(activeCandle.ma99) : '—'}</span></span>
            </div>
          </>
        )}

        {activeIndicator === 'EMA' && (
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-sky-400 rounded-full" />
            <span>EMA(12): <span className="text-sky-300">{activeCandle?.ema ? formatPrice(activeCandle.ema) : '—'}</span></span>
          </div>
        )}

        {activeIndicator === 'BOLL' && activeCandle?.bollinger && (
          <>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-blue-400 rounded-full" />
              <span>Upper: <span className="text-blue-300">{formatPrice(activeCandle.bollinger.upper)}</span></span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-amber-400 rounded-full" />
              <span>Mid: <span className="text-amber-300">{formatPrice(activeCandle.bollinger.middle)}</span></span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-blue-400 rounded-full" />
              <span>Lower: <span className="text-blue-300">{formatPrice(activeCandle.bollinger.lower)}</span></span>
            </div>
          </>
        )}

        {activeIndicator === 'RSI' && (
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-500 rounded-full" />
            <span>RSI(14): <span className={`font-bold ${
              (activeCandle?.rsi || 50) > 70 ? 'text-rose-400' : (activeCandle?.rsi || 50) < 30 ? 'text-cyan-400' : 'text-amber-300'
            }`}>{activeCandle?.rsi ?? 50}</span></span>
            <span className="text-slate-600">({(activeCandle?.rsi || 50) > 70 ? 'Overbought' : (activeCandle?.rsi || 50) < 30 ? 'Oversold' : 'Neutral'})</span>
          </div>
        )}
      </div>

      {/* Timeframe Selector Ribbon (Hidden in compact mode because parent modal provides it) */}
      {!compact && (
        <div className="flex items-center justify-between pt-1 border-t border-[#212835]/80">
          {(['1H', '1D', '1W', '1M', '1Y', 'ALL'] as const).map(tf => (
            <button
              key={tf}
              onClick={() => handleTimeframeSelect(tf)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold font-mono transition-all ${
                activeTimeframe === tf
                  ? 'bg-[#1e2736] text-[#00f0ff] shadow-sm border border-[#00f0ff]/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
