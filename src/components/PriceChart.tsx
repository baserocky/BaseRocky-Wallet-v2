import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BarChart2,
  LineChart as LineChartIcon,
  Activity,
  ExternalLink,
  Clock,
  SlidersHorizontal,
  Loader2
} from 'lucide-react';
import {
  ChartCandle,
  ChartTimeframe,
  fetchTokenKlineDataWithMeta,
  generateDeterministicPriceSeries,
  enrichWithIndicators,
  normalizeAndSortCandles,
  getTimeframeDurationMs,
  ALL_CHART_TIMEFRAMES
} from '../services/chartData';
import { ChartTimeframeModal } from './ChartTimeframeModal';
import { NativeBridge } from '../services/nativeBridge';
import { isTokenPriceLocked } from '../services/liveMarket';
import { useAppLanguage } from '../hooks/useAppLanguage';
import { useWallet } from '../context/WalletContext';
import { formatCompactCurrencyValue } from '../services/currency';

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
  chartType?: 'candle' | 'line';
  showControls?: boolean;
  showIndicators?: boolean;
  compact?: boolean;
  onTimeframeChange?: (tf: ChartTimeframe) => void;
  // DEX On-Chain integration props
  pairAddress?: string;
  networkId?: string;
  networkName?: string;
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
  // Market isolation & explicit loading guard
  marketType?: 'futures' | 'stock' | 'spot';
  marketMode?: 'spot' | 'perps';
  isExternalLoading?: boolean;
  isAdminControlled?: boolean;
  quoteSource?: string;
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  ctx.fill();
}

function strokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  ctx.stroke();
}

const PriceChartBase: React.FC<PriceChartProps> = ({
  symbol,
  currentPrice,
  change24h,
  height = 260,
  timeframe: externalTimeframe,
  chartType: externalChartType,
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
  isPumpToken = false,
  marketType = 'spot',
  marketMode = 'spot',
  isExternalLoading = false,
  isAdminControlled = false,
  quoteSource
}) => {
  const { isId } = useAppLanguage();
  const { formatCurrency, settings, qrisConfig } = useWallet();
  const activeCurrency = (settings?.currency || 'USD').toUpperCase().trim();
  const rateIdr = qrisConfig?.exchangeRateIdrPerUsd || 16250;
  const [internalTimeframe, setInternalTimeframe] = useState<ChartTimeframe>('5m');
  const activeTimeframe = externalTimeframe || internalTimeframe;

  // View modes
  const [internalChartType, setInternalChartType] = useState<'line' | 'candle'>(externalChartType || 'candle');
  const chartType = externalChartType || internalChartType;
  const setChartType = setInternalChartType;
  const [priceMode, setPriceMode] = useState<'price' | 'mcap'>('price');
  const [showVolume] = useState<boolean>(true);
  const [activeIndicator, setActiveIndicator] = useState<'none' | 'MA' | 'EMA' | 'BOLL' | 'RSI'>('MA');
  const [showDexEmbed, setShowDexEmbed] = useState<boolean>(false);
  const [isFullscreen] = useState<boolean>(false);

  // Interactive scrubber state
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // True responsive CSS pixel width of container (prevents SVG viewBox stretching/WebView tile clipping)
  const [measuredWidth, setMeasuredWidth] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.innerWidth > 0) {
      return Math.min(680, Math.max(280, window.innerWidth - 16));
    }
    return 390;
  });

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = Math.floor(el.getBoundingClientRect().width || el.clientWidth);
      if (w > 40) {
        setMeasuredWidth(prev => (Math.abs(prev - w) >= 1 ? w : prev));
      }
    };

    updateWidth();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(entries => {
        for (const entry of entries) {
          const w = Math.floor(entry.contentRect?.width || el.clientWidth);
          if (w > 40) {
            setMeasuredWidth(prev => (Math.abs(prev - w) >= 1 ? w : prev));
          }
        }
      });
      ro.observe(el);
    }

    window.addEventListener('resize', updateWidth);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [showDexEmbed]);

  // Standard token price fallback
  const hasValidCurrentPrice = Boolean(currentPrice && Number.isFinite(currentPrice) && currentPrice > 0);
  const currentTokenPrice = hasValidCurrentPrice ? currentPrice : 0.00001;
  const computedMarketCap =
    externalMarketCap && externalMarketCap > 0
      ? externalMarketCap
      : currentTokenPrice * 1_000_000_000;

  const mcapMultiplier =
    computedMarketCap > 0 && currentTokenPrice > 0
      ? computedMarketCap / currentTokenPrice
      : 1_000_000_000;

  // Timeframe interval tracking & candle rollover
  const intervalMs = useMemo(() => getTimeframeDurationMs(activeTimeframe), [activeTimeframe]);
  const [countdownSeconds, setCountdownSeconds] = useState<number>(() => {
    const now = Date.now();
    const dur = getTimeframeDurationMs(activeTimeframe);
    const curPeriod = Math.floor(now / dur) * dur;
    return Math.ceil(Math.max(0, dur - (now - curPeriod)) / 1000);
  });
  const [isTimeframeModalOpen, setIsTimeframeModalOpen] = useState<boolean>(false);

  const latestPriceRef = useRef<number>(hasValidCurrentPrice ? currentTokenPrice : 0);
  latestPriceRef.current = hasValidCurrentPrice ? currentTokenPrice : 0;
  const latestQuoteSourceRef = useRef<string>(quoteSource || '');
  latestQuoteSourceRef.current = quoteSource || '';

  const resolvedMarketType: 'futures' | 'stock' | 'spot' =
    marketType === 'futures' ? 'futures' : marketType === 'stock' ? 'stock' : 'spot';
  const resolvedMarketMode: 'spot' | 'perps' = marketMode === 'perps' ? 'perps' : 'spot';
  const effectiveAdminControlled = Boolean(isAdminControlled) || (resolvedMarketType !== 'stock' && isTokenPriceLocked(symbol));

  const getChartSeedSym = () =>
    resolvedMarketType === 'stock'
      ? (resolvedMarketMode === 'perps' ? `STOCK:PERPS:${symbol || 'TOKEN'}` : `STOCK:${symbol || 'TOKEN'}`)
      : (symbol || 'TOKEN');

  const chartScopeKey = `${resolvedMarketType}:${resolvedMarketMode}:${(symbol || 'TOKEN').toUpperCase().trim()}:${activeTimeframe}:${effectiveAdminControlled ? 'locked' : 'live'}:${effectiveAdminControlled ? '' : (pairAddress || '')}:${effectiveAdminControlled ? '' : (networkId || '')}`;
  const [isChartLoading, setIsChartLoading] = useState<boolean>(true);
  const fetchSeqRef = useRef<number>(0);
  const loadedScopeRef = useRef<string>('');
  const loadedSeriesIsRealRef = useRef<boolean>(false);
  const loadedSeriesSourceRef = useRef<string>('');
  const triggerBackgroundRefreshRef = useRef<(() => void) | null>(null);
  const lastSurgeRefetchAtRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Initialize with deterministic seed placeholders while async loading overlay guards visual transitions
  const [candles, setCandles] = useState<ChartCandle[]>(() =>
    generateDeterministicPriceSeries(
      getChartSeedSym(),
      hasValidCurrentPrice ? currentTokenPrice : 1,
      change24h || 0,
      activeTimeframe
    )
  );

  const lastCandleTimeRef = useRef<number>(candles[candles.length - 1]?.time || 0);
  useEffect(() => {
    if (candles.length > 0) {
      lastCandleTimeRef.current = candles[candles.length - 1].time;
    }
  }, [candles]);

  // Load candles cleanly per isolated chartScopeKey with AbortController & sequence guard so Futures/Stocks never collide
  useEffect(() => {
    let isMounted = true;
    const isSubMinuteTf = intervalMs < 60_000;

    if (isExternalLoading) {
      abortControllerRef.current?.abort();
      fetchSeqRef.current++;
      loadedScopeRef.current = '';
      loadedSeriesIsRealRef.current = false;
      loadedSeriesSourceRef.current = '';
      lastCandleTimeRef.current = 0;
      setHoverIndex(null);
      setIsChartLoading(true);
      return () => {
        isMounted = false;
      };
    }

    const loadCandles = (isBackgroundRefresh = false) => {
      const seedSym = getChartSeedSym();
      const initPrice = latestPriceRef.current > 0 ? latestPriceRef.current : (hasValidCurrentPrice ? currentTokenPrice : 1);

      if (!isBackgroundRefresh) {
        abortControllerRef.current?.abort();
        loadedScopeRef.current = '';
        loadedSeriesIsRealRef.current = false;
        loadedSeriesSourceRef.current = '';
        lastCandleTimeRef.current = 0;
        setHoverIndex(null);
        setIsChartLoading(true);
        // Clear previous symbol's bars immediately so old coin chart never bleeds behind spinner
        setCandles(generateDeterministicPriceSeries(seedSym, initPrice, change24h || 0, activeTimeframe));
      } else if (isSubMinuteTf && loadedSeriesSourceRef.current !== 'binance') {
        // Sub-minute non-Binance charts roll over cleanly from live ticks; do not wipe accumulated bars
        return;
      }

      const ac = new AbortController();
      if (!isBackgroundRefresh) {
        abortControllerRef.current = ac;
      }
      const mySeq = ++fetchSeqRef.current;
      const startTs = Date.now();

      fetchTokenKlineDataWithMeta(
        symbol,
        initPrice,
        change24h,
        activeTimeframe,
        effectiveAdminControlled ? undefined : pairAddress,
        networkId,
        contractAddress,
        { marketType: resolvedMarketType, marketMode: resolvedMarketMode, signal: ac.signal, isAdminControlled: effectiveAdminControlled }
      )
        .then(async (res) => {
          if (!isBackgroundRefresh) {
            const elapsed = Date.now() - startTs;
            if (elapsed < 150) {
              await new Promise((r) => setTimeout(r, 150 - elapsed));
            }
          }
          if (!isMounted || fetchSeqRef.current !== mySeq || ac.signal.aborted) return;

          const data = res?.candles;
          const isRealSeries = Boolean(res?.isRealMarketSeries && data && data.length > 0);
          const seriesSource = String(res?.source || '');
          const rawBase =
            data && data.length > 0
              ? data
              : generateDeterministicPriceSeries(seedSym, initPrice, change24h || 0, activeTimeframe);

          let synced = normalizeAndSortCandles(rawBase.map(c => ({ ...c })));
          const targetPrice = latestPriceRef.current > 0 ? latestPriceRef.current : 0;
          const hasAuthenticQuote =
            effectiveAdminControlled ||
            (latestQuoteSourceRef.current !== '' && latestQuoteSourceRef.current !== 'baseline');
          const sourcesCompatible =
            !seriesSource ||
            !latestQuoteSourceRef.current ||
            seriesSource === latestQuoteSourceRef.current ||
            latestQuoteSourceRef.current === 'auto';
          const maxRealSnapRatio = sourcesCompatible ? 0.60 : 0.35;

          if (targetPrice > 0 && synced.length > 0) {
            const lastIdx = synced.length - 1;
            const lastCandle = synced[lastIdx];
            const diffRatio = lastCandle.close > 0 ? Math.abs(lastCandle.close - targetPrice) / Math.max(lastCandle.close, targetPrice) : 0;
            if (!isRealSeries && !effectiveAdminControlled && diffRatio > 0.08) {
              synced = normalizeAndSortCandles(
                generateDeterministicPriceSeries(seedSym, targetPrice, change24h || 0, activeTimeframe)
              );
            } else if ((!isRealSeries && diffRatio <= 0.08) || (isRealSeries && hasAuthenticQuote && diffRatio <= maxRealSnapRatio)) {
              // Snap forming candle to authentic live quote (supports real surges while blocking baseline mismatches)
              synced[lastIdx] = {
                ...lastCandle,
                close: targetPrice,
                high: Math.max(lastCandle.high, targetPrice),
                low: Math.min(lastCandle.low, targetPrice)
              };
            }
          }

          // Ensure latest candle advances to current timeframe bucket so rollover never stalls
          const dur = getTimeframeDurationMs(activeTimeframe);
          const now = Date.now();
          const curPeriod = Math.floor(now / dur) * dur;
          const tail = synced[synced.length - 1];
          if (tail && curPeriod > tail.time) {
            const maxSnapRatio = isRealSeries ? maxRealSnapRatio : 0.08;
            const closeForNewBar =
              targetPrice > 0 && hasAuthenticQuote && Math.abs(tail.close - targetPrice) / Math.max(tail.close, targetPrice) <= maxSnapRatio
                ? targetPrice
                : tail.close;
            synced.push({
              time: curPeriod,
              open: tail.close,
              high: Math.max(prevClose(tail), closeForNewBar),
              low: Math.min(prevClose(tail), closeForNewBar),
              close: closeForNewBar,
              volume: Math.max(10, Math.round((tail.volume || 100) * 0.35))
            });
            synced = synced.slice(-56);
          }

          loadedScopeRef.current = chartScopeKey;
          loadedSeriesIsRealRef.current = isRealSeries;
          loadedSeriesSourceRef.current = seriesSource;

          if (isBackgroundRefresh) {
            // Merge with accumulated intra-bar wicks & live rollover candles instead of clobbering
            setCandles(prev => {
              if (!prev || prev.length === 0) return enrichWithIndicators(synced);
              const prevByTime = new Map<number, ChartCandle>();
              prev.forEach(p => prevByTime.set(p.time, p));
              const merged = synced.map(bar => {
                const old = prevByTime.get(bar.time);
                if (!old) return bar;
                return {
                  ...bar,
                  high: Math.max(bar.high, old.high),
                  low: Math.min(bar.low, old.low),
                  volume: Math.max(bar.volume, old.volume)
                };
              });
              const lastSyncedTime = merged[merged.length - 1]?.time || 0;
              prev.forEach(p => {
                if (p.time > lastSyncedTime) {
                  merged.push(p);
                }
              });
              return enrichWithIndicators(normalizeAndSortCandles(merged).slice(-56));
            });
          } else {
            setCandles(enrichWithIndicators(synced));
          }
          setIsChartLoading(false);
        })
        .catch(() => {
          if (!isMounted || fetchSeqRef.current !== mySeq || ac.signal.aborted) return;
          if (!isBackgroundRefresh) {
            const fallback = generateDeterministicPriceSeries(
              seedSym,
              latestPriceRef.current > 0 ? latestPriceRef.current : initPrice,
              change24h || 0,
              activeTimeframe
            );
            loadedScopeRef.current = chartScopeKey;
            loadedSeriesIsRealRef.current = false;
            loadedSeriesSourceRef.current = 'deterministic';
            setCandles(fallback);
            setIsChartLoading(false);
          }
        });
    };

    const prevClose = (c: ChartCandle) => c.close;

    triggerBackgroundRefreshRef.current = () => {
      if (isMounted) loadCandles(true);
    };

    loadCandles(false);
    const shouldPollLiveCandles =
      !effectiveAdminControlled &&
      !isTokenPriceLocked(symbol);
    const pollMs = resolvedMarketType === 'stock'
      ? (isSubMinuteTf ? 10_000 : 12_000)
      : (isSubMinuteTf ? (intervalMs <= 1000 ? 1500 : 3000) : (pairAddress ? 3500 : 4000));
    const refreshTimer = shouldPollLiveCandles
      ? setInterval(() => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
          if (isSubMinuteTf && loadedSeriesSourceRef.current !== 'binance') return;
          if (resolvedMarketType === 'stock' && loadedSeriesIsRealRef.current && Date.now() - lastSurgeRefetchAtRef.current < 10_000) return;
          loadCandles(true);
        }, pollMs)
      : null;

    const handleResumeChart = () => {
      if (isMounted && shouldPollLiveCandles && (!isSubMinuteTf || loadedSeriesSourceRef.current === 'binance')) {
        loadCandles(true);
      }
    };
    window.addEventListener('baserocky-app-resumed', handleResumeChart);

    return () => {
      isMounted = false;
      triggerBackgroundRefreshRef.current = null;
      abortControllerRef.current?.abort();
      if (refreshTimer) clearInterval(refreshTimer);
      window.removeEventListener('baserocky-app-resumed', handleResumeChart);
    };
  }, [chartScopeKey, intervalMs, isExternalLoading]);

  // Update active live candle strictly when loaded scope matches (supports authentic price surges)
  useEffect(() => {
    if (!hasValidCurrentPrice || currentTokenPrice <= 0) return;
    if (isExternalLoading || isChartLoading || loadedScopeRef.current !== chartScopeKey) return;
    let shouldTriggerExchangeRefresh = false;

    setCandles(prev => {
      if (!prev || !prev.length) return prev;
      const last = prev[prev.length - 1];
      if (Math.abs(last.close - currentTokenPrice) < 1e-12) return prev;

      const relMove = last.close > 0 ? Math.abs(currentTokenPrice - last.close) / last.close : 0;

      // Protect real exchange/DEX candles from baseline placeholder prices or huge unverified cross-source jumps
      if (loadedSeriesIsRealRef.current && !effectiveAdminControlled) {
        if (latestQuoteSourceRef.current === 'baseline') {
          return prev;
        }
        const sourcesMatch =
          !loadedSeriesSourceRef.current ||
          !latestQuoteSourceRef.current ||
          loadedSeriesSourceRef.current === latestQuoteSourceRef.current ||
          latestQuoteSourceRef.current === 'auto';
        const maxLiveRelMove = sourcesMatch ? 0.60 : 0.35;
        if (relMove > maxLiveRelMove) {
          return prev;
        }
        if (relMove >= 0.015) {
          shouldTriggerExchangeRefresh = true;
        }
      }

      // If synthetic fallback initialized at a distant anchor (> 15%) before quote settled, rebase cleanly instead of cliffing
      if (!loadedSeriesIsRealRef.current && !effectiveAdminControlled && relMove > 0.15) {
        return generateDeterministicPriceSeries(getChartSeedSym(), currentTokenPrice, change24h || 0, activeTimeframe);
      }

      const volIncrement = Math.max(1, Math.round(relMove * Math.max(120, last.volume * 0.35)));
      const updatedLast: ChartCandle = {
        ...last,
        close: currentTokenPrice,
        high: Math.max(last.high, currentTokenPrice),
        low: Math.min(last.low, currentTokenPrice),
        volume: last.volume + volIncrement
      };
      return enrichWithIndicators([...prev.slice(0, -1), updatedLast]);
    });

    if (shouldTriggerExchangeRefresh && Date.now() - lastSurgeRefetchAtRef.current > 2200) {
      lastSurgeRefetchAtRef.current = Date.now();
      triggerBackgroundRefreshRef.current?.();
    }
  }, [currentTokenPrice, hasValidCurrentPrice, chartScopeKey, isChartLoading, isExternalLoading, effectiveAdminControlled, quoteSource]);

  // Real-time candle rollover following the selected timeframe
  useEffect(() => {
    const isSubMinuteTf = intervalMs < 60_000;
    const symSeed = (symbol || 'TOKEN').split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 17);

    const calcBaselineVolume = (list: ChartCandle[], seedOffset: number) => {
      const recent = list.slice(-12).map(c => c.volume).filter(v => Number.isFinite(v) && v > 0);
      const avgVol = recent.length > 0 ? recent.reduce((a, b) => a + b, 0) / recent.length : 1200;
      const jitter = 0.55 + ((Math.sin(seedOffset * 12.9898 + symSeed) * 43758.5453) % 1 + 1) % 1 * 0.85;
      return Math.max(25, Math.round(avgVol * jitter));
    };

    const computeMicroOrderflowCandle = (
      periodTs: number,
      openPrice: number,
      anchorPrice: number,
      stepIdx: number,
      vol: number
    ): ChartCandle => {
      const r1 = ((Math.sin(stepIdx * 12.9898 + symSeed * 78.233) * 43758.5453) % 1 + 1) % 1;
      const r2 = ((Math.sin(stepIdx * 27.131 + symSeed * 41.719) * 29431.1837) % 1 + 1) % 1;
      const r3 = ((Math.sin(stepIdx * 43.517 + symSeed * 19.311) * 18293.7412) % 1 + 1) % 1;
      const amp = intervalMs <= 1000 ? 0.0014 : intervalMs <= 5000 ? 0.0024 : 0.0036;
      // Mean-revert tightly around live anchorPrice so price never drifts away from real quote
      const targetClose = Math.max(
        1e-9,
        anchorPrice * (1 + (r1 - 0.5) * 2 * amp)
      );
      const wickUp = Math.max(openPrice, targetClose) * (0.0004 + r2 * amp * 0.75);
      const wickDown = Math.min(openPrice, targetClose) * (0.0004 + r3 * amp * 0.75);
      return {
        time: periodTs,
        open: openPrice,
        high: Math.max(openPrice, targetClose) + wickUp,
        low: Math.max(1e-9, Math.min(openPrice, targetClose) - wickDown),
        close: targetClose,
        volume: vol
      };
    };

    const checkRollover = () => {
      const now = Date.now();
      const currentPeriod = Math.floor(now / intervalMs) * intervalMs;
      const remaining = Math.max(0, intervalMs - (now - currentPeriod));
      const nextSec = Math.ceil(remaining / 1000);
      setCountdownSeconds(prev => (prev === nextSec ? prev : nextSec));

      if (isExternalLoading || loadedScopeRef.current !== chartScopeKey) return;

      const latestPrice = latestPriceRef.current;

      // Roll over into new period bucket when period advances
      if (lastCandleTimeRef.current === 0 || currentPeriod > lastCandleTimeRef.current) {
        setCandles(prev => {
          if (!prev || prev.length === 0) return prev;
          const last = prev[prev.length - 1];
          if (currentPeriod <= last.time) return prev;

          const sourcesMatch =
            !loadedSeriesSourceRef.current ||
            !latestQuoteSourceRef.current ||
            loadedSeriesSourceRef.current === latestQuoteSourceRef.current ||
            latestQuoteSourceRef.current === 'auto';
          const maxRolloverMove = sourcesMatch ? 0.60 : 0.35;

          const canSnapRollover =
            latestPrice > 0 &&
            (!loadedSeriesIsRealRef.current ||
              effectiveAdminControlled ||
              (latestQuoteSourceRef.current !== 'baseline' && Math.abs(latestPrice - last.close) / Math.max(last.close, 1e-12) <= maxRolloverMove));
          const anchorClose = canSnapRollover ? latestPrice : last.close;
          const isStaticQuote = Math.abs(anchorClose - last.close) <= Math.max(anchorClose, 1e-12) * 1e-5;

          lastCandleTimeRef.current = currentPeriod;
          const missedSteps = Math.floor((currentPeriod - last.time) / intervalMs);
          const nextList = [...prev];

          if (missedSteps > 1) {
            const bridgeCount = Math.min(4, missedSteps - 1);
            for (let b = bridgeCount; b >= 1; b--) {
              const bridgePrev = nextList[nextList.length - 1];
              const bridgeTs = currentPeriod - b * intervalMs;
              const bridgeVol = calcBaselineVolume(nextList, Math.floor(bridgeTs / intervalMs));
              if (isSubMinuteTf && !loadedSeriesIsRealRef.current && isStaticQuote) {
                nextList.push(computeMicroOrderflowCandle(bridgeTs, bridgePrev.close, anchorClose, Math.floor(bridgeTs / intervalMs), bridgeVol));
              } else {
                const stepFrac = 1 / (b + 1);
                const bridgeClose = bridgePrev.close + (anchorClose - bridgePrev.close) * stepFrac;
                nextList.push({
                  time: bridgeTs,
                  open: bridgePrev.close,
                  high: Math.max(bridgePrev.close, bridgeClose),
                  low: Math.min(bridgePrev.close, bridgeClose),
                  close: bridgeClose,
                  volume: bridgeVol
                });
              }
            }
          }

          const prevTail = nextList[nextList.length - 1];
          const newVol = calcBaselineVolume(nextList, Math.floor(currentPeriod / intervalMs));
          const newCandle: ChartCandle =
            isSubMinuteTf && !loadedSeriesIsRealRef.current && isStaticQuote
              ? computeMicroOrderflowCandle(currentPeriod, prevTail.close, anchorClose, Math.floor(currentPeriod / intervalMs), newVol)
              : {
                  time: currentPeriod,
                  open: prevTail.close,
                  high: Math.max(prevTail.close, anchorClose),
                  low: Math.min(prevTail.close, anchorClose),
                  close: anchorClose,
                  volume: newVol
                };
          nextList.push(newCandle);
          return enrichWithIndicators(nextList.slice(-56));
        });
        return;
      }

      // Sub-minute intra-bar micro-orderflow pulse when upstream feed hasn't ticked yet (prevents flat dot freezing)
      if (isSubMinuteTf && !loadedSeriesIsRealRef.current && latestPrice > 0) {
        const subStep = Math.floor(now / 1000);
        setCandles(prev => {
          if (!prev || prev.length === 0) return prev;
          const last = prev[prev.length - 1];
          if (Math.abs(last.close - latestPrice) / Math.max(latestPrice, 1e-12) > 0.08) return prev;
          const micro = computeMicroOrderflowCandle(last.time, last.open, latestPrice, subStep, last.volume);
          const updated: ChartCandle = {
            ...last,
            high: Math.max(last.high, micro.high),
            low: Math.min(last.low, micro.low),
            close: micro.close,
            volume: last.volume + Math.max(2, Math.round(last.volume * 0.015))
          };
          return enrichWithIndicators([...prev.slice(0, -1), updated]);
        });
      }
    };

    const timer = setInterval(checkRollover, intervalMs <= 5000 ? 500 : 1000);
    checkRollover();
    return () => clearInterval(timer);
  }, [intervalMs, activeTimeframe, chartScopeKey, isExternalLoading, symbol, effectiveAdminControlled]);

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

  const effectiveLivePrice = useMemo(() => {
    const tailClose = candles?.[candles.length - 1]?.close || 0;
    if (!hasValidCurrentPrice) return tailClose > 0 ? tailClose : currentTokenPrice;
    if (
      loadedSeriesIsRealRef.current &&
      tailClose > 0 &&
      (latestQuoteSourceRef.current === 'baseline' || Math.abs(currentTokenPrice - tailClose) / tailClose > 0.60)
    ) {
      return tailClose;
    }
    return currentTokenPrice;
  }, [candles, hasValidCurrentPrice, currentTokenPrice]);

  // Min, Max and overall statistics
  const { minPrice, maxPrice, highestIndex, lowestIndex, periodChange, maxVolume } = useMemo(() => {
    const safeCandles = candles || [];
    const currentVal = toDisplayValue(effectiveLivePrice);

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
      if (!Number.isFinite(highVal) || !Number.isFinite(lowVal)) return;

      if (lowVal < min) {
        min = lowVal;
        lowIdx = idx;
      }
      if (highVal > max) {
        max = highVal;
        highIdx = idx;
      }

      if (c.bollinger && activeIndicator === 'BOLL') {
        const bbLow = toDisplayValue(c.bollinger.lower);
        const bbHigh = toDisplayValue(c.bollinger.upper);
        if (Number.isFinite(bbLow) && bbLow < min) min = bbLow;
        if (Number.isFinite(bbHigh) && bbHigh > max) max = bbHigh;
      }
      if (Number.isFinite(c.volume) && c.volume > maxVol) maxVol = c.volume;
    });

    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      min = currentVal * 0.98;
      max = currentVal * 1.02;
    }

    // Guarantee that current live price (when consistent with series) is within [min, max]
    if (currentVal < min) min = currentVal;
    if (currentVal > max) max = currentVal;

    if (binaryStrikePrice) {
      const strikeVal = toDisplayValue(binaryStrikePrice);
      if (strikeVal < min) min = strikeVal * 0.99;
      if (strikeVal > max) max = strikeVal * 1.01;
    }

    const startVal = toDisplayValue(safeCandles[0]?.open || effectiveLivePrice);
    const endVal = toDisplayValue(safeCandles[safeCandles.length - 1]?.close || effectiveLivePrice);
    const pChange = startVal > 0 ? ((endVal - startVal) / startVal) * 100 : change24h;

    const rawRange = Math.max(0, max - min);
    const spanRatio =
      intervalMs <= 1000 ? 0.003 : intervalMs <= 5000 ? 0.005 : intervalMs <= 15000 ? 0.008 : 0.015;
    const minVisualSpan = currentVal > 0 ? currentVal * spanRatio : 0.0001;
    let effectiveMin = min;
    let effectiveMax = max;
    if (rawRange < minVisualSpan) {
      const mid = (min + max) / 2;
      effectiveMin = Math.max(0, mid - minVisualSpan / 2);
      effectiveMax = effectiveMin + minVisualSpan;
    }
    const range = effectiveMax - effectiveMin || minVisualSpan;
    const paddedMin = Math.max(0, effectiveMin - range * 0.06);
    const paddedMax = effectiveMax + range * 0.06;

    return {
      minPrice: paddedMin,
      maxPrice: paddedMax,
      highestIndex: highIdx,
      lowestIndex: lowIdx,
      periodChange: parseFloat(pChange.toFixed(2)),
      maxVolume: maxVol || 100
    };
  }, [candles, effectiveLivePrice, change24h, binaryStrikePrice, priceMode, mcapMultiplier, activeIndicator, intervalMs]);

  const isPositive = (hoverIndex !== null ? periodChange : change24h) >= 0;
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

  // Format price helper in user's selected currency (dynamic decimals for micro-cap tokens & compact MCap)
  const formatPrice = (val: number) => {
    if (!val || val <= 0 || !Number.isFinite(val)) {
      return formatCurrency(0, { rateIdr });
    }
    if (priceMode === 'mcap') {
      return formatCompactCurrencyValue(val, activeCurrency, { rateIdr });
    }
    return formatCurrency(val, { rateIdr });
  };

  // True 1:1 CSS Pixel Dimensions (eliminates preserveAspectRatio="none" distortion & overflow clipping)
  const canvasWidth = Math.max(260, measuredWidth);
  const samplePriceLabel = formatPrice(toDisplayValue(currentTokenPrice || maxPrice || 1));
  const minAxisW = Math.min(116, Math.max(76, Math.ceil(samplePriceLabel.length * 6.1 + 14)));
  const rightAxisWidth = canvasWidth < 440
    ? Math.max(minAxisW, 76)
    : Math.max(minAxisW, 86);
  const chartAreaWidth = Math.max(150, canvasWidth - rightAxisWidth);
  const chartActualHeight = isFullscreen ? Math.max(height * 1.6, 420) : height;
  const canvasHeight = chartActualHeight;

  const showRsiPanel = activeIndicator === 'RSI';
  const rsiHeight = showRsiPanel ? 45 : 0;
  const topPadding = 28;
  const bottomPadding = 20;

  const availableHeight = Math.max(60, canvasHeight - rsiHeight - topPadding - bottomPadding);
  const chartHeight = availableHeight;
  const volHeight = availableHeight * 0.22;

  // Map coordinates in exact CSS pixel space
  const points = useMemo(() => {
    const safeCandles = candles || [];
    if (!safeCandles.length) return [];
    const count = safeCandles.length;
    const priceRange = maxPrice - minPrice || 1;
    const horizontalPad = 8;
    const usableWidth = Math.max(40, chartAreaWidth - horizontalPad * 2);
    const totalSlots = count < 12 ? 24 : count;
    const slotOffset = totalSlots - count;

    return safeCandles.map((c, i) => {
      const x = count === 1
        ? chartAreaWidth - horizontalPad - 12
        : ((i + slotOffset) / (totalSlots - 1)) * usableWidth + horizontalPad;

      const cClose = toDisplayValue(c.close);
      const cOpen = toDisplayValue(c.open);
      const cHigh = toDisplayValue(c.high);
      const cLow = toDisplayValue(c.low);

      const y = topPadding + chartHeight - ((cClose - minPrice) / priceRange) * chartHeight;
      const openY = topPadding + chartHeight - ((cOpen - minPrice) / priceRange) * chartHeight;
      const highY = topPadding + chartHeight - ((cHigh - minPrice) / priceRange) * chartHeight;
      const lowY = topPadding + chartHeight - ((cLow - minPrice) / priceRange) * chartHeight;

      const ma7Y = c.ma7
        ? topPadding + chartHeight - ((toDisplayValue(c.ma7) - minPrice) / priceRange) * chartHeight
        : null;
      const ma25Y = c.ma25
        ? topPadding + chartHeight - ((toDisplayValue(c.ma25) - minPrice) / priceRange) * chartHeight
        : null;
      const ma99Y = c.ma99
        ? topPadding + chartHeight - ((toDisplayValue(c.ma99) - minPrice) / priceRange) * chartHeight
        : null;
      const emaY = c.ema
        ? topPadding + chartHeight - ((toDisplayValue(c.ema) - minPrice) / priceRange) * chartHeight
        : null;

      const bbUpperY = c.bollinger
        ? topPadding + chartHeight - ((toDisplayValue(c.bollinger.upper) - minPrice) / priceRange) * chartHeight
        : null;
      const bbMidY = c.bollinger
        ? topPadding + chartHeight - ((toDisplayValue(c.bollinger.middle) - minPrice) / priceRange) * chartHeight
        : null;
      const bbLowerY = c.bollinger
        ? topPadding + chartHeight - ((toDisplayValue(c.bollinger.lower) - minPrice) / priceRange) * chartHeight
        : null;

      const rsiVal = c.rsi ?? 50;
      const rsiPanelTop = canvasHeight - rsiHeight + 4;
      const rsiY = rsiPanelTop + (rsiHeight - 8) - (rsiVal / 100) * (rsiHeight - 8);

      const volBarH = (c.volume / maxVolume) * volHeight;
      const volY = topPadding + availableHeight - volBarH;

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
  }, [
    candles,
    minPrice,
    maxPrice,
    chartHeight,
    canvasHeight,
    maxVolume,
    volHeight,
    rsiHeight,
    chartAreaWidth,
    priceMode,
    mcapMultiplier,
    topPadding,
    availableHeight
  ]);

  // Current Live Price Y Coordinate
  const currentLiveY = useMemo(() => {
    if (!points.length) return null;
    const priceRange = maxPrice - minPrice || 1;
    const currentVal = toDisplayValue(effectiveLivePrice);
    const raw = topPadding + chartHeight - ((currentVal - minPrice) / priceRange) * chartHeight;
    return Math.max(topPadding, Math.min(topPadding + chartHeight, raw));
  }, [effectiveLivePrice, maxPrice, minPrice, topPadding, chartHeight, priceMode, mcapMultiplier, points]);

  // Binary Strike Price Y coordinate
  const binaryStrikeY = useMemo(() => {
    if (!binaryStrikePrice) return null;
    const strikeVal = toDisplayValue(binaryStrikePrice);
    const priceRange = maxPrice - minPrice || 1;
    const raw = topPadding + chartHeight - ((strikeVal - minPrice) / priceRange) * chartHeight;
    return Math.max(topPadding, Math.min(topPadding + chartHeight, raw));
  }, [binaryStrikePrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]);

  const isBinaryWinning = useMemo(() => {
    if (!binaryStrikePrice || !binaryPredictionSide) return false;
    return binaryPredictionSide === 'call'
      ? currentTokenPrice >= binaryStrikePrice
      : currentTokenPrice <= binaryStrikePrice;
  }, [binaryStrikePrice, binaryPredictionSide, currentTokenPrice]);

  // Target / Position Overlay Y coordinates
  const mapClampedPriceY = (priceVal: number | null) => {
    if (!priceVal || priceVal <= 0) return null;
    const val = toDisplayValue(priceVal);
    const priceRange = maxPrice - minPrice || 1;
    const y = topPadding + chartHeight - ((val - minPrice) / priceRange) * chartHeight;
    return Math.max(topPadding, Math.min(topPadding + chartHeight, y));
  };

  const botTpY = useMemo(
    () => mapClampedPriceY(botTakeProfitPrice),
    [botTakeProfitPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]
  );
  const botSlY = useMemo(
    () => mapClampedPriceY(botStopLossPrice),
    [botStopLossPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]
  );
  const botEntryY = useMemo(
    () => mapClampedPriceY(botEntryPrice),
    [botEntryPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]
  );
  const futuresLiqY = useMemo(
    () => mapClampedPriceY(futuresLiquidationPrice),
    [futuresLiquidationPrice, minPrice, maxPrice, chartHeight, topPadding, priceMode, mcapMultiplier]
  );

  // High-DPI Canvas2D Render Pipeline (immune to Android WebView SVG tile/compositor clipping)
  useLayoutEffect(() => {
    if (showDexEmbed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? Math.min(3, Math.max(1, window.devicePixelRatio || 1)) : 1;
    const targetW = Math.round(canvasWidth * dpr);
    const targetH = Math.round(canvasHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // 1. Solid dark chart background
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // 2. Matrix dot grid across chartArea
    ctx.fillStyle = 'rgba(37, 52, 77, 0.35)';
    for (let gx = 12; gx < chartAreaWidth; gx += 24) {
      for (let gy = 12; gy < canvasHeight; gy += 24) {
        ctx.fillRect(gx, gy, 1.25, 1.25);
      }
    }

    // 3. Token watermark clipped strictly to chartAreaWidth
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, chartAreaWidth, canvasHeight);
    ctx.clip();
    const wmLabel = (symbol || 'TOKEN').toUpperCase();
    const wmFontSize = Math.min(54, Math.max(30, Math.round(chartAreaWidth * 0.12)));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${wmFontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fillText(wmLabel, chartAreaWidth / 2, canvasHeight * 0.48);
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = 'rgba(34, 211, 238, 0.05)';
    ctx.fillText(`${wmLabel} / ${activeCurrency}`, chartAreaWidth / 2, canvasHeight * 0.48 + wmFontSize * 0.62);
    ctx.restore();

    // 4. Right axis background & crisp vertical separator
    ctx.fillStyle = 'rgba(7, 11, 18, 0.92)';
    ctx.fillRect(chartAreaWidth, 0, rightAxisWidth, canvasHeight);
    ctx.strokeStyle = '#162030';
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(chartAreaWidth + 0.5, 0);
    ctx.lineTo(chartAreaWidth + 0.5, canvasHeight);
    ctx.stroke();

    // 5. Horizontal guide lines & aligned right-axis price labels
    const guideYs = [
      { y: topPadding, val: maxPrice, dashed: true, alpha: 0.6 },
      { y: topPadding + chartHeight * 0.33, val: (maxPrice * 2 + minPrice) / 3, dashed: true, alpha: 0.6 },
      { y: topPadding + chartHeight * 0.66, val: (maxPrice + minPrice * 2) / 3, dashed: true, alpha: 0.6 },
      { y: topPadding + chartHeight, val: minPrice, dashed: false, alpha: 0.85 }
    ];

    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    guideYs.forEach(g => {
      ctx.save();
      ctx.strokeStyle = `rgba(23, 34, 51, ${g.alpha})`;
      ctx.lineWidth = 1;
      ctx.setLineDash(g.dashed ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(0, Math.round(g.y) + 0.5);
      ctx.lineTo(chartAreaWidth, Math.round(g.y) + 0.5);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#64748b';
      ctx.fillText(formatPrice(g.val), canvasWidth - 4, g.y, rightAxisWidth - 6);
    });

    // Clip dynamic series to chartAreaWidth so candles/curves never bleed into price axis
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, chartAreaWidth, canvasHeight);
    ctx.clip();

    // 6. Bollinger Bands Shaded Cloud
    if (activeIndicator === 'BOLL' && points.length > 1) {
      const bbPts = points.filter(p => p.bbUpperY !== null && p.bbLowerY !== null);
      if (bbPts.length > 1) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.beginPath();
        ctx.moveTo(bbPts[0].x, bbPts[0].bbUpperY!);
        for (let i = 1; i < bbPts.length; i++) {
          ctx.lineTo(bbPts[i].x, bbPts[i].bbUpperY!);
        }
        for (let i = bbPts.length - 1; i >= 0; i--) {
          ctx.lineTo(bbPts[i].x, bbPts[i].bbLowerY!);
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // 7. Volume Histogram Bars (bottom 22% of chartArea)
    if (showVolume && points.length > 0) {
      const barWidth = Math.max(2, Math.min(8, (chartAreaWidth / points.length) * 0.65));
      points.forEach(p => {
        const barH = Math.max(1.5, p.volBarH);
        const topY = p.volY;
        const botY = topY + barH;
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        if (p.isUp) {
          grad.addColorStop(0, 'rgba(0, 255, 163, 0.50)');
          grad.addColorStop(1, 'rgba(0, 255, 163, 0.10)');
        } else {
          grad.addColorStop(0, 'rgba(255, 59, 105, 0.50)');
          grad.addColorStop(1, 'rgba(255, 59, 105, 0.10)');
        }
        ctx.fillStyle = grad;
        fillRoundedRect(ctx, p.x - barWidth / 2, topY, barWidth, barH, 1);
      });
    }

    // 8. Line Chart Mode
    if (chartType === 'line' && points.length > 0) {
      const baselineY = topPadding + chartHeight;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const cur = points[i];
        const cx = (prev.x + cur.x) / 2;
        ctx.bezierCurveTo(cx, prev.y, cx, cur.y, cur.x, cur.y);
      }

      // Area gradient fill
      ctx.save();
      ctx.lineTo(points[points.length - 1].x, baselineY);
      ctx.lineTo(points[0].x, baselineY);
      ctx.closePath();
      const areaGrad = ctx.createLinearGradient(0, topPadding, 0, baselineY);
      if (isPositive) {
        areaGrad.addColorStop(0, 'rgba(0, 255, 163, 0.30)');
        areaGrad.addColorStop(0.7, 'rgba(0, 255, 163, 0.06)');
        areaGrad.addColorStop(1, 'rgba(0, 255, 163, 0.0)');
      } else {
        areaGrad.addColorStop(0, 'rgba(255, 59, 105, 0.30)');
        areaGrad.addColorStop(0.7, 'rgba(255, 59, 105, 0.06)');
        areaGrad.addColorStop(1, 'rgba(255, 59, 105, 0.0)');
      }
      ctx.fillStyle = areaGrad;
      ctx.fill();
      ctx.restore();

      // Main line stroke
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const cur = points[i];
        const cx = (prev.x + cur.x) / 2;
        ctx.bezierCurveTo(cx, prev.y, cx, cur.y, cur.x, cur.y);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([]);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Candlestick Mode
    if (chartType === 'candle' && points.length > 0) {
      const spacing = points.length > 1 ? (chartAreaWidth - 16) / (points.length - 1) : 10;
      const candleW = Math.max(2.6, Math.min(9.5, spacing * 0.72));

      points.forEach((p, idx) => {
        const topY = Math.min(p.openY, p.y);
        const botY = Math.max(p.openY, p.y);
        const bodyHeight = Math.max(2, botY - topY);
        const candleColor = p.isUp ? '#00ffa3' : '#ff3b69';
        const isLiveCandle = idx === points.length - 1;

        // Wick line
        ctx.save();
        ctx.strokeStyle = candleColor;
        ctx.lineWidth = isLiveCandle ? 1.8 : 1.3;
        ctx.lineCap = 'round';
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.highY);
        ctx.lineTo(p.x, p.lowY);
        ctx.stroke();
        ctx.restore();

        // Candle body
        ctx.fillStyle = candleColor;
        fillRoundedRect(ctx, p.x - candleW / 2, topY, candleW, bodyHeight, 1);

        // Live candle beacon
        if (isLiveCandle) {
          ctx.save();
          ctx.fillStyle = p.isUp ? 'rgba(0, 255, 163, 0.28)' : 'rgba(255, 59, 105, 0.28)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      });
    }

    // 10. Technical Indicator Polyline Helper
    const drawIndicatorSeries = (
      key: 'ma7Y' | 'ma25Y' | 'ma99Y' | 'emaY' | 'bbUpperY' | 'bbLowerY' | 'rsiY',
      color: string,
      width: number,
      dash: number[] = []
    ) => {
      const pts = points.filter(p => p[key] !== null && Number.isFinite(p[key]!));
      if (pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0][key]!);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i][key]!);
      }
      ctx.stroke();
      ctx.restore();
    };

    if (showIndicators !== false) {
      if (activeIndicator === 'MA') {
        drawIndicatorSeries('ma7Y', 'rgba(251, 191, 36, 0.95)', 1.4);
        drawIndicatorSeries('ma25Y', 'rgba(56, 189, 248, 0.9)', 1.4);
        drawIndicatorSeries('ma99Y', 'rgba(192, 132, 252, 0.78)', 1.4, [3, 3]);
      } else if (activeIndicator === 'EMA') {
        drawIndicatorSeries('emaY', 'rgba(14, 165, 233, 0.95)', 1.8);
      } else if (activeIndicator === 'BOLL') {
        drawIndicatorSeries('bbUpperY', 'rgba(56, 189, 248, 0.85)', 1.2);
        drawIndicatorSeries('ma25Y', 'rgba(251, 191, 36, 0.9)', 1.2, [3, 3]);
        drawIndicatorSeries('bbLowerY', 'rgba(56, 189, 248, 0.85)', 1.2);
      }
    }

    // 11. RSI Subpanel
    if (showRsiPanel) {
      const rsiTop = canvasHeight - rsiHeight;
      ctx.save();
      ctx.strokeStyle = '#1b2536';
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(0, rsiTop);
      ctx.lineTo(chartAreaWidth, rsiTop);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 59, 105, 0.4)';
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      const obY = rsiTop + 4 + (rsiHeight - 8) * 0.3;
      ctx.moveTo(0, obY);
      ctx.lineTo(chartAreaWidth, obY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0, 255, 163, 0.4)';
      ctx.beginPath();
      const osY = rsiTop + 4 + (rsiHeight - 8) * 0.7;
      ctx.moveTo(0, osY);
      ctx.lineTo(chartAreaWidth, osY);
      ctx.stroke();
      ctx.restore();

      drawIndicatorSeries('rsiY', '#f59e0b', 1.6);
    }

    // 12. Binary Strike Line inside chart area
    if (binaryStrikeY !== null) {
      ctx.save();
      ctx.strokeStyle = binaryPredictionSide === 'call' ? '#10b981' : '#f43f5e';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.moveTo(0, binaryStrikeY);
      ctx.lineTo(chartAreaWidth, binaryStrikeY);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // End chartAreaWidth clip so right-axis pills draw crisply over right axis!

    // Helper for target horizontal dashed lines + right-axis pill badges
    const drawTargetOverlay = (
      y: number | null,
      lineColor: string,
      dash: number[],
      pillBg: string,
      pillTextColor: string,
      label: string,
      pillHeight: number = 15,
      fontSize: number = 8.5
    ) => {
      if (y === null || !Number.isFinite(y)) return;
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.25;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(chartAreaWidth, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      const pillY = Math.max(2, Math.min(canvasHeight - pillHeight - 2, y - pillHeight / 2));
      ctx.fillStyle = pillBg;
      fillRoundedRect(ctx, chartAreaWidth + 1, pillY, rightAxisWidth - 2, pillHeight, 3);

      const fittedFontSize = label.length >= 11 ? Math.min(fontSize, 8.5) : fontSize;
      ctx.fillStyle = pillTextColor;
      ctx.font = `900 ${fittedFontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, chartAreaWidth + rightAxisWidth / 2, pillY + pillHeight / 2 + 0.5, rightAxisWidth - 8);
      ctx.restore();
    };

    // Draw Position Targets (Futures / Bot)
    if (futuresLiqY !== null) {
      drawTargetOverlay(futuresLiqY, 'rgba(250, 52, 129, 0.85)', [2, 3], '#681236', '#fda4af', 'LIQ', 14, 8);
    }
    if (botEntryY !== null) {
      drawTargetOverlay(botEntryY, 'rgba(0, 240, 255, 0.8)', [3, 3], '#0e374e', '#38bdf8', 'ENTRY', 14, 8);
    }
    if (botSlY !== null && botStopLossPrice) {
      drawTargetOverlay(
        botSlY,
        'rgba(244, 63, 94, 0.9)',
        [4, 2],
        '#881337',
        '#fb7185',
        `SL ${formatPrice(toDisplayValue(botStopLossPrice))}`,
        15,
        8
      );
    }
    if (botTpY !== null && botTakeProfitPrice) {
      drawTargetOverlay(
        botTpY,
        'rgba(16, 185, 129, 0.9)',
        [4, 2],
        '#065f46',
        '#34d399',
        `TP ${formatPrice(toDisplayValue(botTakeProfitPrice))}`,
        15,
        8
      );
    }

    // Current Live Price Dashed Line + Right-Axis Highlight Pill (always painted above static axis labels)
    if (currentLiveY !== null) {
      drawTargetOverlay(
        currentLiveY,
        isPositive ? 'rgba(0, 255, 163, 0.92)' : 'rgba(255, 59, 105, 0.92)',
        [4, 3],
        isPositive ? '#00ffa3' : '#ff3b69',
        isPositive ? '#000000' : '#ffffff',
        formatPrice(toDisplayValue(effectiveLivePrice)),
        18,
        9.5
      );
    }

    // Crosshair Cursor on Hover
    const activePt = hoverIndex !== null && points[hoverIndex] ? points[hoverIndex] : null;
    if (activePt) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);

      ctx.beginPath();
      ctx.moveTo(activePt.x, 0);
      ctx.lineTo(activePt.x, canvasHeight);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.beginPath();
      ctx.moveTo(0, activePt.y);
      ctx.lineTo(chartAreaWidth, activePt.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Intersection glow dot
      ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
      ctx.beginPath();
      ctx.arc(activePt.x, activePt.y, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(activePt.x, activePt.y, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#06090f';
      ctx.beginPath();
      ctx.arc(activePt.x, activePt.y, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Right-axis hover pill
      const hPillH = 16;
      const hPillY = Math.max(2, Math.min(canvasHeight - hPillH - 2, activePt.y - hPillH / 2));
      ctx.fillStyle = '#0284c7';
      fillRoundedRect(ctx, chartAreaWidth + 1, hPillY, rightAxisWidth - 2, hPillH, 3);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.8;
      strokeRoundedRect(ctx, chartAreaWidth + 1, hPillY, rightAxisWidth - 2, hPillH, 3);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        formatPrice(toDisplayValue(activePt.candle.close)),
        chartAreaWidth + rightAxisWidth / 2,
        hPillY + hPillH / 2 + 0.5,
        rightAxisWidth - 6
      );
      ctx.restore();
    }
  }, [
    showDexEmbed,
    canvasWidth,
    canvasHeight,
    chartAreaWidth,
    rightAxisWidth,
    points,
    symbol,
    chartType,
    activeIndicator,
    showIndicators,
    showVolume,
    showRsiPanel,
    rsiHeight,
    topPadding,
    chartHeight,
    minPrice,
    maxPrice,
    isPositive,
    strokeColor,
    currentLiveY,
    effectiveLivePrice,
    currentTokenPrice,
    binaryStrikeY,
    binaryPredictionSide,
    botTpY,
    botSlY,
    botEntryY,
    futuresLiqY,
    botTakeProfitPrice,
    botStopLossPrice,
    hoverIndex,
    priceMode,
    mcapMultiplier,
    activeCurrency,
    rateIdr,
    formatCurrency
  ]);

  // Handle touch and mouse scrubbing in exact CSS pixel coordinates
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const safeCandles = candles || [];
    if (!containerRef.current || !safeCandles.length) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(chartAreaWidth, e.clientX - rect.left));
    const fraction = chartAreaWidth > 0 ? relX / chartAreaWidth : 0;
    const idx = Math.min(
      safeCandles.length - 1,
      Math.max(0, Math.round(fraction * (safeCandles.length - 1)))
    );
    setHoverIndex(idx);
  };

  const handlePointerLeave = () => {
    setHoverIndex(null);
  };

  const activePoint =
    points && points.length > 0
      ? hoverIndex !== null && points[hoverIndex]
        ? points[hoverIndex]
        : points[points.length - 1]
      : null;

  return (
    <div
      className={`w-full select-none relative font-sans ${
        compact
          ? 'bg-transparent p-0 space-y-1.5'
          : 'bg-[#080c14] border border-[#1a2333] rounded-2xl p-2 sm:p-2.5 space-y-2 shadow-lg'
      }`}
    >
      {/* Toolbar (Timeframes & Controls) - Only when showControls is true */}
      {showControls && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 pb-0.5">
          <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar max-w-full">
            {(['1s', '5s', '1m', '5m', '15m', '1H', '4H', '1D'] as const).map(tf => (
              <button
                key={tf}
                type="button"
                onClick={() => handleTimeframeSelect(tf)}
                className={`shrink-0 px-2 py-1 rounded-lg text-[10px] font-black font-mono transition-colors cursor-pointer ${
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
              className="shrink-0 p-1 px-1.5 rounded-lg text-[10px] font-bold font-mono text-neutral-400 hover:text-[#00e5ff] hover:bg-[#151d2a] transition-colors flex items-center gap-1 cursor-pointer"
              title={isId ? 'Pengaturan waktu kustom & kerangka waktu lengkap' : 'Custom timeframes & intervals'}
            >
              <SlidersHorizontal className="w-3 h-3 text-[#00e5ff]" />
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0 ml-auto">
            {dexEmbedUrl && (
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setShowDexEmbed(!showDexEmbed);
                }}
                className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-colors flex items-center gap-1 cursor-pointer ${
                  showDexEmbed
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-purple-300 bg-purple-500/15 border border-purple-500/30 hover:bg-purple-500/25'
                }`}
                title={isId ? 'Buka live chart DexScreener' : 'Open live DexScreener chart'}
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
              className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-colors flex items-center gap-1 cursor-pointer ${
                chartType === 'candle'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={isId ? 'Ganti tipe grafik: Candle vs Line' : 'Switch chart type: Candle vs Line'}
            >
              {chartType === 'candle' ? (
                <BarChart2 className="w-3.5 h-3.5" />
              ) : (
                <LineChartIcon className="w-3.5 h-3.5" />
              )}
              <span>{chartType === 'candle' ? (isId ? 'Candle' : 'Candles') : (isId ? 'Garis' : 'Line')}</span>
            </button>

            {isPumpToken && (
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setPriceMode(prev => (prev === 'price' ? 'mcap' : 'price'));
                }}
                className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-colors flex items-center gap-1 cursor-pointer ${
                  priceMode === 'mcap'
                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-white'
                }`}
                title={isId ? 'Tampilkan Harga vs Market Cap' : 'Toggle Price vs Market Cap'}
              >
                <span>{priceMode === 'mcap' ? 'MCap' : (isId ? 'Harga' : 'Price')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setActiveIndicator(prev =>
                  prev === 'MA'
                    ? 'EMA'
                    : prev === 'EMA'
                    ? 'BOLL'
                    : prev === 'BOLL'
                    ? 'RSI'
                    : prev === 'RSI'
                    ? 'none'
                    : 'MA'
                );
              }}
              className={`p-1 px-2 rounded-lg text-[10px] font-bold font-mono transition-colors flex items-center gap-1 cursor-pointer ${
                activeIndicator !== 'none'
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={isId ? 'Pilih indikator teknikal' : 'Select technical indicator'}
            >
              <Activity className="w-3 h-3" />
              <span>{activeIndicator === 'none' ? (isId ? 'Tanpa Ind' : 'No Ind') : activeIndicator}</span>
            </button>
          </div>
        </div>
      )}

      {/* Binary Live Prediction Overlay */}
      {binaryStrikePrice && binaryPredictionSide && (
        <div
          className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors font-mono text-xs ${
            isBinaryWinning
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                binaryPredictionSide === 'call'
                  ? 'bg-emerald-500 text-black'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {binaryPredictionSide === 'call' ? '▲ CALL' : '▼ PUT'}
            </span>
            <span>
              Target: <strong>${binaryStrikePrice.toLocaleString()}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-amber-300 font-bold tabular-nums">{binaryTimeRemaining}s</span>
            <strong>{isBinaryWinning ? `+$${binaryPayoutUsd.toFixed(2)}` : 'OUT OF MONEY'}</strong>
          </div>
        </div>
      )}

      {/* Main Chart Surface or Official DexScreener Embed */}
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
          {/* DPR-Scaled Hardware Canvas Chart */}
          <canvas
            ref={canvasRef}
            className={`block w-full h-full pointer-events-none transition-opacity duration-200 ${(isChartLoading || isExternalLoading) ? 'opacity-20' : 'opacity-100'}`}
            style={{ width: '100%', height: `${chartActualHeight}px` }}
          />

          {/* Anti-Collision Loading Overlay (prevents Futures & Stock chart overlap/flicker) */}
          {(isChartLoading || isExternalLoading) && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#06090f]/85 backdrop-blur-sm select-none pointer-events-auto">
              {/* Subtle Shimmer Candlestick Bars Behind Spinner */}
              <div className="flex items-end gap-1.5 h-10 mb-3 opacity-35" aria-hidden="true">
                {[18, 30, 22, 38, 26, 34, 20, 36, 28].map((barH, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${barH}px`, animationDelay: `${idx * 75}ms` }}
                    className={`w-1.5 rounded-full animate-pulse ${idx % 2 === 0 ? 'bg-[#00ffa3]' : 'bg-[#00e5ff]'}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#0d1422]/95 border border-[#1f2e46] shadow-xl">
                <Loader2 className="w-4 h-4 text-[#00f0ff] animate-spin shrink-0" />
                <span className="text-xs font-mono font-bold text-slate-200 tracking-tight">
                  {marketType === 'futures'
                    ? isId
                      ? `Memuat Chart Futures ${(symbol || '').toUpperCase()}...`
                      : `Loading ${(symbol || '').toUpperCase()} Futures Chart...`
                    : marketType === 'stock'
                      ? isId
                        ? `Memuat Chart Saham ${(symbol || '').toUpperCase()}...`
                        : `Loading ${(symbol || '').toUpperCase()} Stock Chart...`
                      : isId
                        ? `Memuat Grafik ${(symbol || '').toUpperCase()}...`
                        : `Loading ${(symbol || '').toUpperCase()} Chart...`}
                </span>
              </div>
            </div>
          )}

          {/* Real-time Candle Interval Countdown Badge */}
          {!(isChartLoading || isExternalLoading) && (
            <div
              className="absolute top-1.5 z-20 pointer-events-none flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#070b13]/95 border border-neutral-800 text-[10px] font-mono shadow-sm"
              style={{ right: `${rightAxisWidth + 6}px` }}
            >
              <Clock className="w-3 h-3 text-[#00e5ff]" />
              <span className="text-neutral-400 font-medium">
                {(() => {
                  const cfg = ALL_CHART_TIMEFRAMES.find(t => t.key === activeTimeframe);
                  return cfg ? (isId ? cfg.labelId : cfg.labelEn) : activeTimeframe;
                })()}:
              </span>
              <span className="text-[#00e5ff] font-bold tabular-nums">
                {countdownSeconds < 60
                  ? `${countdownSeconds}s`
                  : countdownSeconds < 3600
                  ? `${Math.floor(countdownSeconds / 60)}m ${countdownSeconds % 60}s`
                  : countdownSeconds < 86400
                  ? `${Math.floor(countdownSeconds / 3600)}j ${Math.floor((countdownSeconds % 3600) / 60)}m`
                  : `${Math.floor(countdownSeconds / 86400)}H ${Math.floor((countdownSeconds % 86400) / 3600)}j`}
              </span>
            </div>
          )}

          {/* High / Low Badges in exact CSS pixel coordinates (collision-safe vs countdown & right price axis) */}
          {!(isChartLoading || isExternalLoading) && points[highestIndex] && candles[highestIndex] && (() => {
            const hLabel = formatPrice(toDisplayValue(candles[highestIndex].high));
            const estWidth = Math.ceil((hLabel.length + 5) * 5.8 + 16);
            const rawLeft = Math.max(6, Math.min(chartAreaWidth - estWidth - 4, points[highestIndex].x - 36));
            const rawTop = Math.max(4, Math.min(chartActualHeight - 36, points[highestIndex].highY - 20));
            const hitsCountdown = rawLeft > chartAreaWidth - 195 && rawTop < 28;
            const safeLeft = hitsCountdown ? Math.max(6, rawLeft - 95) : rawLeft;
            const safeTop = hitsCountdown && safeLeft > chartAreaWidth - 195
              ? Math.max(28, Math.min(chartActualHeight - 36, points[highestIndex].highY + 4))
              : rawTop;
            return (
              <div
                className="absolute pointer-events-none text-[9px] font-mono font-bold text-emerald-400 bg-[#0c1420]/95 px-1.5 py-0.5 rounded border border-emerald-500/35 shadow-sm flex items-center gap-0.5 z-10 whitespace-nowrap"
                style={{
                  left: `${safeLeft}px`,
                  top: `${safeTop}px`
                }}
              >
                <span>▲ H:</span>
                <span>{hLabel}</span>
              </div>
            );
          })()}

          {!(isChartLoading || isExternalLoading) && points[lowestIndex] && candles[lowestIndex] && (() => {
            const lLabel = formatPrice(toDisplayValue(candles[lowestIndex].low));
            const estWidth = Math.ceil((lLabel.length + 5) * 5.8 + 16);
            const safeLeft = Math.max(6, Math.min(chartAreaWidth - estWidth - 4, points[lowestIndex].x - 36));
            const safeTop = points[lowestIndex].lowY > chartActualHeight - 48
              ? Math.max(28, points[lowestIndex].lowY - 22)
              : Math.min(chartActualHeight - 24, points[lowestIndex].lowY + 4);
            return (
              <div
                className="absolute pointer-events-none text-[9px] font-mono font-bold text-rose-400 bg-[#0c1420]/95 px-1.5 py-0.5 rounded border border-rose-500/35 shadow-sm flex items-center gap-0.5 z-10 whitespace-nowrap"
                style={{
                  left: `${safeLeft}px`,
                  top: `${safeTop}px`
                }}
              >
                <span>▼ L:</span>
                <span>{lLabel}</span>
              </div>
            );
          })()}

          {/* Interactive HUD / Crosshair Tooltip Box */}
          {!(isChartLoading || isExternalLoading) && activePoint && hoverIndex !== null && (
            <div className="absolute top-2 left-2 pointer-events-none z-30 bg-[#0a101b]/95 border border-[#1f2b3e] p-2 rounded-xl text-[10px] font-mono text-slate-300 shadow-2xl space-y-1">
              <div className="flex items-center gap-2 border-b border-[#182333] pb-1">
                <span className="text-white font-bold">{activePoint.candle.timeLabel || activeTimeframe}</span>
                <span
                  className={`font-black ${
                    activePoint.isUp ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {activePoint.isUp ? '▲ BULL' : '▼ BEAR'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[9px]">
                <div>
                  O:{' '}
                  <span className="text-white font-bold">
                    {formatPrice(toDisplayValue(activePoint.candle.open))}
                  </span>
                </div>
                <div>
                  H:{' '}
                  <span className="text-emerald-400 font-bold">
                    {formatPrice(toDisplayValue(activePoint.candle.high))}
                  </span>
                </div>
                <div>
                  L:{' '}
                  <span className="text-rose-400 font-bold">
                    {formatPrice(toDisplayValue(activePoint.candle.low))}
                  </span>
                </div>
                <div>
                  C:{' '}
                  <span className="text-cyan-300 font-bold">
                    {formatPrice(toDisplayValue(activePoint.candle.close))}
                  </span>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* Technical Indicator Legend & Stats Ribbon */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          {activeIndicator === 'MA' && (
            <>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-amber-400 rounded-full" />
                <span>
                  MA(7):{' '}
                  <strong className="text-amber-300">
                    {activeCandle?.ma7 ? formatPrice(toDisplayValue(activeCandle.ma7)) : '—'}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
                <span>
                  MA(25):{' '}
                  <strong className="text-sky-300">
                    {activeCandle?.ma25 ? formatPrice(toDisplayValue(activeCandle.ma25)) : '—'}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-purple-400 rounded-full" />
                <span>
                  MA(99):{' '}
                  <strong className="text-purple-300">
                    {activeCandle?.ma99 ? formatPrice(toDisplayValue(activeCandle.ma99)) : '—'}
                  </strong>
                </span>
              </div>
            </>
          )}

          {activeIndicator === 'EMA' && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
              <span>
                EMA(12):{' '}
                <strong className="text-sky-300">
                  {activeCandle?.ema ? formatPrice(toDisplayValue(activeCandle.ema)) : '—'}
                </strong>
              </span>
            </div>
          )}

          {activeIndicator === 'BOLL' && activeCandle?.bollinger && (
            <>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
                <span>
                  Upper:{' '}
                  <strong className="text-sky-300">
                    {formatPrice(toDisplayValue(activeCandle.bollinger.upper))}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-amber-400 rounded-full" />
                <span>
                  Mid:{' '}
                  <strong className="text-amber-300">
                    {formatPrice(toDisplayValue(activeCandle.bollinger.middle))}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-sky-400 rounded-full" />
                <span>
                  Lower:{' '}
                  <strong className="text-sky-300">
                    {formatPrice(toDisplayValue(activeCandle.bollinger.lower))}
                  </strong>
                </span>
              </div>
            </>
          )}

          {activeIndicator === 'RSI' && (
            <div className="flex items-center gap-1">
              <span className="w-2 h-0.5 bg-amber-500 rounded-full" />
              <span>
                RSI(14):{' '}
                <strong
                  className={
                    (activeCandle?.rsi || 50) > 70
                      ? 'text-rose-400'
                      : (activeCandle?.rsi || 50) < 30
                      ? 'text-emerald-400'
                      : 'text-amber-300'
                  }
                >
                  {activeCandle?.rsi ?? 50}
                </strong>
              </span>
              <span className="text-slate-500">
                ({(activeCandle?.rsi || 50) > 70
                  ? 'Overbought'
                  : (activeCandle?.rsi || 50) < 30
                  ? 'Oversold'
                  : 'Neutral'})
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-slate-500">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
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

export const PriceChart = React.memo(PriceChartBase);
