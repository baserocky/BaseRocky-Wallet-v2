import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useWallet } from '../context/WalletContext';
import { CryptoIcon } from './CryptoIcon';
import { NativeBridge } from '../services/nativeBridge';
import { fetchLiveCryptoPrices } from '../services/liveMarket';
import { getAllFuturesPairs, syncFuturesPairsWithServer } from '../services/tradingBotService';
import {
  Search,
  ChevronRight,
  X,
  Flame,
  BellRing,
  Star,
  Radio,
  Sparkles,
  CandlestickChart
} from 'lucide-react';
import { SmartDexMarketRadar } from './SmartDexMarketRadar';
import { SmartMemecoinTradeModal } from './SmartMemecoinTradeModal';
import { DexListedMemecoin } from '../services/smartDexListingService';
import { StockMarketView } from './StockMarketView';
import { StockLogo } from './StockLogo';
import { PriceAlertModal } from './PriceAlertModal';
import { getActiveAlertsCount, PRICE_ALERTS_UPDATED_EVENT } from '../services/priceAlertService';
import {
  getStockBySymbol,
  syncStocksFromMarketApi,
  getStockMarketAdminConfig
} from '../services/stockMarketService';
import { AssetVerifiedBadge } from './AssetVerifiedBadge';
import { AssetVerificationBadge } from '../types';
import {
  getFuturesMarketAdminConfig,
  resolveAssetVerificationBadge
} from '../services/futuresMarketControlService';
import { LivePriceFlash } from './LivePriceFlash';
import { formatCompactCurrencyValue, parseUsdCompactString } from '../services/currency';

interface DiscoverViewProps {
  onOpenFutures?: (pairSymbol?: string) => void;
  onOpenDApps?: () => void;
}

type MarketCategoryTab = 'crypto' | 'stocks' | 'perps' | 'trending';
type CryptoSubFilter = 'favorites' | 'popular' | 'all' | 'high_lev';

const MARKET_FAVORITES_STORAGE_KEY = 'baserocky_market_favorites_v1';
const DEFAULT_FAVORITES = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT'];

interface MarketPairRowProps {
  item: {
    symbol: string;
    baseSymbol: string;
    name: string;
    maxLeverage: number;
    volume24hUsd: string;
    isPopular?: boolean;
    verificationBadge?: AssetVerificationBadge;
    isCustom?: boolean;
    logoUrl?: string;
    initialPriceUsd?: number;
  };
  verificationBadge: AssetVerificationBadge;
  priceUsd: number;
  change24h: number;
  formattedPrice: string;
  isFavorite: boolean;
  onToggleFavorite: (symbol: string) => void;
  onSelect: (symbol: string) => void;
  volLabel: string;
  currency: string;
  rateIdr: number;
}

const formatDiscoverPrice = (price: number, formatCurrencyFn: (v: number) => string): string => {
  if (!Number.isFinite(price) || price <= 0) return formatCurrencyFn(0);
  return formatCurrencyFn(price);
};

const formatCompactVolume = (
  rawVol: string,
  suffix: string,
  currency: string,
  rateIdr: number
): string => {
  const clean = (rawVol || '').trim();
  if (!clean) return `${formatCompactCurrencyValue(0, currency, { rateIdr })} ${suffix}`;
  const lower = clean.toLowerCase();
  const parsed = parseUsdCompactString(clean);
  if (parsed > 0 && (clean.includes('$') || /^\d/.test(clean))) {
    const formatted = formatCompactCurrencyValue(parsed, currency, { rateIdr });
    return lower.includes('vol') ? `${formatted} ${suffix}` : `${formatted} ${suffix}`;
  }
  if (lower.includes('vol')) return clean;
  return `${clean} ${suffix}`;
};

const MarketPairRow = React.memo<MarketPairRowProps>(
  ({
    item,
    verificationBadge,
    priceUsd,
    change24h,
    formattedPrice,
    isFavorite,
    onToggleFavorite,
    onSelect,
    volLabel,
    currency,
    rateIdr
  }) => {
    const isPos = change24h >= 0;

    return (
      <div
        onClick={() => {
          NativeBridge.hapticFeedback('medium');
          onSelect(item.symbol);
        }}
        className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.03] active:bg-white/[0.05] px-1 rounded-xl transition-colors group"
      >
        {/* Left: Crisp Circular Icon + Base Ticker + 24h Volume */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="shrink-0">
            <CryptoIcon symbol={item.baseSymbol} logoUrl={item.logoUrl} size={40} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[15px] font-bold text-white tracking-tight truncate">
                {item.baseSymbol}
              </span>
              <AssetVerifiedBadge badge={verificationBadge} size="sm" />
              {item.maxLeverage >= 50 && (
                <span className="text-[10px] font-semibold text-slate-500 font-mono shrink-0">
                  {item.maxLeverage}x
                </span>
              )}
            </div>
            <div className="text-[12px] text-slate-500 font-medium tabular-nums truncate mt-0.5">
              {formatCompactVolume(item.volume24hUsd, volLabel, currency, rateIdr)}
            </div>
          </div>
        </div>

        {/* Right: Clean Price + Colored 24h % + Subtle Favorite Star */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right tabular-nums">
            <div className="text-[15px] font-bold text-white leading-tight whitespace-nowrap">
              <LivePriceFlash price={priceUsd} resetKey={item.symbol}>
                {formattedPrice}
              </LivePriceFlash>
            </div>
            <div
              className={`text-[12px] font-semibold leading-tight mt-0.5 whitespace-nowrap ${
                isPos ? 'text-[#00d182]' : 'text-[#ff3b69]'
              }`}
            >
              <LivePriceFlash price={priceUsd} resetKey={item.symbol}>
                {isPos ? '+' : ''}
                {change24h.toFixed(2)}%
              </LivePriceFlash>
            </div>
          </div>

          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              NativeBridge.hapticFeedback('light');
              onToggleFavorite(item.symbol);
            }}
            aria-label={`Favorite ${item.baseSymbol}`}
            className="min-w-[32px] min-h-[36px] inline-flex items-center justify-center text-slate-600 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
              }`}
            />
          </button>
        </div>
      </div>
    );
  }
);

/**
 * Clean 5-Segment Semi-Circular Fear & Greed Arc Gauge (Bitget Style)
 */
const FearGreedGauge: React.FC<{ score: number; label: string }> = ({ score, label }) => {
  const clamped = Math.max(1, Math.min(99, Math.round(score)));
  const angleDeg = 180 - (clamped / 100) * 180;
  const angleRad = (angleDeg * Math.PI) / 180;
  const cx = 60;
  const cy = 56;
  const r = 44;
  const dotX = cx + r * Math.cos(angleRad);
  const dotY = cy - r * Math.sin(angleRad);

  const segments = [
    { start: 180, end: 147, color: '#f43f8e' },
    { start: 142, end: 109, color: '#fb923c' },
    { start: 104, end: 76, color: '#facc15' },
    { start: 71, end: 38, color: '#a3e635' },
    { start: 33, end: 0, color: '#22c55e' }
  ];

  const describeArc = (startAngle: number, endAngle: number) => {
    const sRad = (startAngle * Math.PI) / 180;
    const eRad = (endAngle * Math.PI) / 180;
    const x1 = cx + r * Math.cos(sRad);
    const y1 = cy - r * Math.sin(sRad);
    const x2 = cx + r * Math.cos(eRad);
    const y2 = cy - r * Math.sin(eRad);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  return (
    <div className="flex flex-col items-center pt-1 pb-2">
      <div className="relative w-[120px] h-[64px] flex items-end justify-center">
        <svg viewBox="0 0 120 66" className="w-full h-full overflow-visible">
          {segments.map((seg, i) => (
            <path
              key={i}
              d={describeArc(seg.start, seg.end)}
              fill="none"
              stroke={seg.color}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
          ))}
          <circle
            cx={dotX}
            cy={dotY}
            r="4.5"
            fill="#14181e"
            stroke="#ffffff"
            strokeWidth="2.5"
          />
        </svg>
        <span className="absolute bottom-2 text-[18px] font-extrabold text-white tabular-nums leading-none">
          {clamped}
        </span>
      </div>
      <span className="text-[11px] font-medium text-slate-400 text-center leading-tight -mt-0.5 truncate max-w-full">
        {label}
      </span>
    </div>
  );
};

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  onOpenFutures
}) => {
  const {
    livePrices,
    formatCurrency,
    qrisConfig,
    settings,
    language
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';
  const activeCurrency = (settings?.currency || 'USD').toUpperCase().trim();
  const rateIdr = qrisConfig?.exchangeRateIdrPerUsd || 16250;

  const [activeCategory, setActiveCategory] = useState<MarketCategoryTab>('crypto');
  const [subFilter, setSubFilter] = useState<CryptoSubFilter>('popular');
  const [trendingSubTab, setTrendingSubTab] = useState<'radar' | 'hot_pairs'>('radar');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedTradeToken, setSelectedTradeToken] = useState<DexListedMemecoin | null>(null);
  const [tradeModalInitialTab, setTradeModalInitialTab] = useState<
    'swap' | 'chart_order' | 'auto_buy' | 'auto_sell' | 'futures'
  >('swap');
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [isPriceAlertOpen, setIsPriceAlertOpen] = useState(false);
  const [alertsCount, setAlertsCount] = useState(() => getActiveAlertsCount());

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(MARKET_FAVORITES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_FAVORITES;
  });

  const [spyStock, setSpyStock] = useState(() => getStockBySymbol('SPY'));
  const [qqqStock, setQqqStock] = useState(() => getStockBySymbol('QQQ'));
  const [nvdaStock, setNvdaStock] = useState(() => getStockBySymbol('NVDA'));
  const [stockConfigEnabled, setStockConfigEnabled] = useState(
    () => getStockMarketAdminConfig().enabled !== false
  );
  const isStocksFeatureEnabled =
    settings?.systemFeatures?.stocksEnabled !== false && stockConfigEnabled;

  const [futuresMarketsList, setFuturesMarketsList] = useState(() => getAllFuturesPairs());
  const [futuresAdminCfg, setFuturesAdminCfg] = useState(() => getFuturesMarketAdminConfig());

  const listSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncCfg = () => setStockConfigEnabled(getStockMarketAdminConfig().enabled !== false);
    window.addEventListener('stock-market-config-updated', syncCfg);
    return () => window.removeEventListener('stock-market-config-updated', syncCfg);
  }, []);

  useEffect(() => {
    if (!isStocksFeatureEnabled && activeCategory === 'stocks') {
      setActiveCategory('crypto');
    }
  }, [isStocksFeatureEnabled, activeCategory]);

  useEffect(() => {
    const syncAlerts = () => setAlertsCount(getActiveAlertsCount());
    syncAlerts();
    window.addEventListener(PRICE_ALERTS_UPDATED_EVENT, syncAlerts);
    return () => window.removeEventListener(PRICE_ALERTS_UPDATED_EVENT, syncAlerts);
  }, []);

  useEffect(() => {
    const syncStocksSummary = () => {
      setSpyStock(getStockBySymbol('SPY'));
      setQqqStock(getStockBySymbol('QQQ'));
      setNvdaStock(getStockBySymbol('NVDA'));
    };
    syncStocksSummary();
    void syncStocksFromMarketApi();
    window.addEventListener('stocks-updated', syncStocksSummary);
    return () => window.removeEventListener('stocks-updated', syncStocksSummary);
  }, []);

  useEffect(() => {
    const syncIfChanged = () => {
      setFuturesAdminCfg(getFuturesMarketAdminConfig());
      const next = getAllFuturesPairs();
      setFuturesMarketsList(prev => {
        if (
          prev.length === next.length &&
          prev.every(
            (p, i) =>
              p.symbol === next[i]?.symbol &&
              p.maxLeverage === next[i]?.maxLeverage &&
              p.volume24hUsd === next[i]?.volume24hUsd &&
              p.isPopular === next[i]?.isPopular &&
              p.verificationBadge === next[i]?.verificationBadge &&
              p.globalSource === next[i]?.globalSource &&
              p.globalSymbol === next[i]?.globalSymbol &&
              p.isPriceLocked === next[i]?.isPriceLocked &&
              p.priceMovementMode === next[i]?.priceMovementMode &&
              p.initialPriceUsd === next[i]?.initialPriceUsd &&
              p.contractAddress === next[i]?.contractAddress
          )
        ) {
          return prev;
        }
        return next;
      });
    };

    syncFuturesPairsWithServer().then(() => {
      syncIfChanged();
      void fetchLiveCryptoPrices(true);
    });
    window.addEventListener('futures-pairs-updated', syncIfChanged);
    window.addEventListener('futures-market-config-updated', syncIfChanged);
    return () => {
      window.removeEventListener('futures-pairs-updated', syncIfChanged);
      window.removeEventListener('futures-market-config-updated', syncIfChanged);
    };
  }, []);

  const toggleFavorite = useCallback((symbol: string) => {
    setFavorites(prev => {
      const next = prev.includes(symbol) ? prev.filter(s => s !== symbol) : [...prev, symbol];
      try {
        localStorage.setItem(MARKET_FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const onOpenFuturesRef = useRef(onOpenFutures);
  onOpenFuturesRef.current = onOpenFutures;

  const handleSelectFutures = useCallback((symbol: string) => {
    onOpenFuturesRef.current?.(symbol);
  }, []);

  const btcLive = livePrices['BTC'] || { priceUsd: 68450, change24h: 1.85 };
  const ethLive = livePrices['ETH'] || { priceUsd: 2684.5, change24h: -0.85 };
  const solLive = livePrices['SOL'] || { priceUsd: 168.8, change24h: -2.22 };

  // Dynamic market sentiment index computed from BTC/ETH/SOL 24h momentum
  const fearGreedInfo = useMemo(() => {
    const avgChange =
      (Number(btcLive.change24h || 0) * 0.5 +
        Number(ethLive.change24h || 0) * 0.3 +
        Number(solLive.change24h || 0) * 0.2);
    const score = Math.max(4, Math.min(96, Math.round(42 + avgChange * 5.5)));

    let label = isId ? 'Netral' : 'Neutral';
    if (score < 22) label = isId ? 'Ketakutan ekstrem' : 'Extreme Fear';
    else if (score < 42) label = isId ? 'Ketakutan' : 'Fear';
    else if (score < 60) label = isId ? 'Netral' : 'Neutral';
    else if (score < 78) label = isId ? 'Serakah' : 'Greed';
    else label = isId ? 'Ekstrem Serakah' : 'Extreme Greed';

    return { score, label };
  }, [btcLive.change24h, ethLive.change24h, isId, solLive.change24h]);

  const filteredMarkets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return futuresMarketsList.filter(m => {
      if (q) {
        const matches =
          m.symbol.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q) ||
          m.baseSymbol.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (activeCategory === 'trending') {
        const badge = resolveAssetVerificationBadge(m, futuresAdminCfg);
        return badge !== 'none' || Boolean(m.isPopular);
      }

      if (activeCategory === 'perps') {
        if (subFilter === 'favorites') return favorites.includes(m.symbol);
        if (subFilter === 'high_lev') return m.maxLeverage >= 50;
        return true;
      }

      // activeCategory === 'crypto'
      if (subFilter === 'favorites') return favorites.includes(m.symbol);
      if (subFilter === 'popular') {
        const badge = resolveAssetVerificationBadge(m, futuresAdminCfg);
        return Boolean(m.isPopular) || badge !== 'none' || ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'BROCK'].includes(m.baseSymbol);
      }
      if (subFilter === 'high_lev') return m.maxLeverage >= 50;
      return true;
    });
  }, [activeCategory, favorites, futuresAdminCfg, futuresMarketsList, searchQuery, subFilter]);

  const categorySectionTitle =
    activeCategory === 'crypto'
      ? isId
        ? 'Kripto'
        : 'Crypto'
      : activeCategory === 'stocks'
      ? isId
        ? 'Saham'
        : 'Stocks'
      : activeCategory === 'perps'
      ? 'Perpetual'
      : 'Trending';

  const stockSummaryRows = [
    {
      symbol: 'SPY',
      displayName: 'S&P 500',
      price: spyStock?.priceUsd ?? 582.4,
      change: spyStock?.change24h ?? -1.02
    },
    {
      symbol: 'QQQ',
      displayName: 'NASDAQ',
      price: qqqStock?.priceUsd ?? 498.6,
      change: qqqStock?.change24h ?? -1.49
    },
    {
      symbol: 'NVDA',
      displayName: 'Nvidia',
      price: nvdaStock?.priceUsd ?? 135.2,
      change: nvdaStock?.change24h ?? -0.67
    }
  ];

  const categoryChips: {
    id: MarketCategoryTab;
    label: string;
    icon: React.ReactNode;
    visible: boolean;
  }[] = [
    {
      id: 'crypto',
      label: isId ? 'Kripto' : 'Crypto',
      visible: true,
      icon: (
        <span className="w-6 h-6 rounded-full bg-[#242933] flex items-center justify-center text-[11px] font-black text-white shrink-0">
          ₿
        </span>
      )
    },
    {
      id: 'stocks',
      label: isId ? 'Saham' : 'Stocks',
      visible: isStocksFeatureEnabled,
      icon: (
        <span className="w-6 h-6 rounded-full bg-[#2a2520] flex items-center justify-center text-amber-200 shrink-0">
          <CandlestickChart className="w-3.5 h-3.5" />
        </span>
      )
    },
    {
      id: 'perps',
      label: 'Perpetual',
      visible: true,
      icon: (
        <span className="w-6 h-6 rounded-full bg-[#1d2b28] flex items-center justify-center text-emerald-300 shrink-0">
          <svg
            viewBox="0 0 24 24"
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="9" cy="8.5" r="2.7" />
            <circle cx="16.5" cy="11.5" r="1.8" />
            <path d="M5.5 13.5l13 3.5" />
            <path d="M12 15.3l-2.1 3.9h4.2L12 15.3Z" />
          </svg>
        </span>
      )
    },
    {
      id: 'trending',
      label: 'Trending',
      visible: true,
      icon: (
        <span className="w-6 h-6 rounded-full bg-[#272335] flex items-center justify-center text-purple-300 shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
        </span>
      )
    }
  ];

  return (
    <div className="space-y-5 select-none pb-12 w-full [overflow-anchor:none]">
      {/* 1. Dual Summary Cards: Kripto (Fear & Greed + BTC/ETH) & Saham (Index/Stocks) */}
      <section
        className={`grid ${isStocksFeatureEnabled ? 'grid-cols-2' : 'grid-cols-1'} gap-3 pt-0.5`}
        aria-label={isId ? 'Ringkasan Pasar' : 'Market Summary'}
      >
        {/* Left Card: Kripto Sentiment + BTC / ETH */}
        <div
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveCategory('crypto');
            listSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="rounded-2xl bg-[#16191f] hover:bg-[#1a1e26] border border-[#21252e] p-3.5 flex flex-col justify-between cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-1 text-[14px] font-bold text-white">
            <span>{isId ? 'Kripto' : 'Crypto'}</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </div>

          <FearGreedGauge score={fearGreedInfo.score} label={fearGreedInfo.label} />

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                NativeBridge.hapticFeedback('medium');
                handleSelectFutures('BTC/USDT');
              }}
              className="w-full text-left group cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <CryptoIcon symbol="BTC" size={16} />
                <span className="text-[12px] font-bold text-white group-hover:text-[#00f0ff] transition-colors">
                  BTC
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums mt-0.5">
                <span className="text-slate-400 font-medium truncate">
                  {formatCurrency(btcLive.priceUsd)}
                </span>
                <span
                  className={`font-semibold shrink-0 ${
                    btcLive.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'
                  }`}
                >
                  {btcLive.change24h >= 0 ? '+' : ''}
                  {Number(btcLive.change24h || 0).toFixed(2)}%
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                NativeBridge.hapticFeedback('medium');
                handleSelectFutures('ETH/USDT');
              }}
              className="w-full text-left group cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                <CryptoIcon symbol="ETH" size={16} />
                <span className="text-[12px] font-bold text-white group-hover:text-[#00f0ff] transition-colors">
                  ETH
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums mt-0.5">
                <span className="text-slate-400 font-medium truncate">
                  {formatCurrency(ethLive.priceUsd)}
                </span>
                <span
                  className={`font-semibold shrink-0 ${
                    ethLive.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'
                  }`}
                >
                  {ethLive.change24h >= 0 ? '+' : ''}
                  {Number(ethLive.change24h || 0).toFixed(2)}%
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Right Card: Saham (US Index & Stocks Summary) */}
        {isStocksFeatureEnabled && (
          <div
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveCategory('stocks');
              listSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="rounded-2xl bg-[#16191f] hover:bg-[#1a1e26] border border-[#21252e] p-3.5 flex flex-col justify-between cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-1 text-[14px] font-bold text-white mb-2">
              <span>{isId ? 'Saham' : 'Stocks'}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </div>

            <div className="space-y-3 flex-1 flex flex-col justify-center">
              {stockSummaryRows.map(stock => {
                const isPos = stock.change >= 0;
                return (
                  <div key={stock.symbol} className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <StockLogo symbol={stock.symbol} size={17} />
                      <span className="text-[12px] font-bold text-white truncate">
                        {stock.displayName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums pl-0.5">
                      <span className="text-slate-400 font-medium truncate">
                        {Number(stock.price || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </span>
                      <span
                        className={`font-semibold shrink-0 ${
                          isPos ? 'text-[#00d182]' : 'text-[#ff3b69]'
                        }`}
                      >
                        {isPos ? '+' : ''}
                        {Number(stock.change || 0).toFixed(2)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 2. Horizontal Category Chips (Kripto, Saham, Perpetual, Trending) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {categoryChips
          .filter(c => c.visible)
          .map(chip => {
            const isActive = activeCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setActiveCategory(chip.id);
                }}
                className={`min-h-[40px] pl-2 pr-3.5 py-1.5 rounded-full inline-flex items-center gap-2 text-[13px] font-semibold transition-colors shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#202630] text-white border border-[#303846]'
                    : 'bg-[#16191f] text-slate-300 hover:text-white border border-[#20242c]'
                }`}
              >
                {chip.icon}
                <span className="whitespace-nowrap">{chip.label}</span>
              </button>
            );
          })}
      </div>

      {/* 3. Main Markets Section Header + Clean Filter Strip + Flat List */}
      <section ref={listSectionRef} className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              if (activeCategory === 'crypto') setSubFilter('all');
            }}
            className="inline-flex items-center gap-1 text-[17px] font-bold text-white tracking-tight cursor-pointer"
          >
            <span>{categorySectionTitle}</span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>

          <div className="flex items-center gap-1">
            {activeCategory !== 'stocks' && (
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setShowSearchBar(prev => !prev);
                  if (showSearchBar) setSearchQuery('');
                }}
                aria-label={isId ? 'Cari pasar' : 'Search markets'}
                className={`min-w-[40px] min-h-[40px] rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  showSearchBar || searchQuery
                    ? 'bg-[#1f2630] text-[#00f0ff]'
                    : 'text-slate-400 hover:text-white hover:bg-[#1a1e26]'
                }`}
              >
                {showSearchBar ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setIsPriceAlertOpen(true);
              }}
              aria-label={isId ? 'Peringatan Harga' : 'Price Alerts'}
              className="relative min-w-[40px] min-h-[40px] rounded-full inline-flex items-center justify-center text-slate-400 hover:text-amber-300 hover:bg-[#1a1e26] transition-colors cursor-pointer"
            >
              <BellRing className="w-4 h-4" />
              {alertsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Clean Search Bar */}
        {showSearchBar && activeCategory !== 'stocks' && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={isId ? 'Cari koin atau pasangan futures...' : 'Search coin or futures pair...'}
              autoFocus
              className="w-full bg-[#16191f] border border-[#262c36] rounded-full py-2.5 pl-10 pr-9 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={isId ? 'Hapus pencarian' : 'Clear search'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Sub-Tabs for Kripto / Perpetual */}
        {(activeCategory === 'crypto' || activeCategory === 'perps') && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setSubFilter('favorites');
              }}
              aria-label={isId ? 'Favorit' : 'Favorites'}
              className={`min-h-[36px] px-3 rounded-full inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                subFilter === 'favorites'
                  ? 'bg-[#1f2933] text-amber-400'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Star
                className={`w-4 h-4 ${subFilter === 'favorites' ? 'fill-amber-400' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setSubFilter('popular');
              }}
              className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                subFilter === 'popular'
                  ? 'bg-[#1c262d] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isId ? 'Populer' : 'Popular'}
            </button>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setSubFilter('all');
              }}
              className={`min-h-[36px] px-3.5 rounded-full text-[13px] font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                subFilter === 'all'
                  ? 'bg-[#1c262d] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isId ? 'Semua Token' : 'All Tokens'} ({futuresMarketsList.length})
            </button>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setSubFilter('high_lev');
              }}
              className={`min-h-[36px] px-3.5 rounded-full text-[13px] font-semibold transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                subFilter === 'high_lev'
                  ? 'bg-[#1c262d] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isId ? 'Leverage 50x+' : '50x+ Leverage'}
            </button>
          </div>
        )}

        {/* Sub-Tabs for Trending (DEX Radar vs Hot Pairs) */}
        {activeCategory === 'trending' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTrendingSubTab('radar');
              }}
              className={`min-h-[36px] px-3.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                trendingSubTab === 'radar'
                  ? 'bg-[#1c262d] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>{isId ? 'Radar DEX' : 'DEX Radar'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTrendingSubTab('hot_pairs');
              }}
              className={`min-h-[36px] px-3.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                trendingSubTab === 'hot_pairs'
                  ? 'bg-[#1c262d] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>{isId ? 'Pasangan Hot' : 'Hot Pairs'}</span>
            </button>
          </div>
        )}

        {/* 4. Main Content Area */}
        {activeCategory === 'stocks' && isStocksFeatureEnabled ? (
          <StockMarketView />
        ) : activeCategory === 'trending' && trendingSubTab === 'radar' ? (
          <SmartDexMarketRadar
            searchQuery={searchQuery}
            onSelectTokenForTrade={(token, tab = 'swap') => {
              setSelectedTradeToken(token);
              setTradeModalInitialTab(tab === 'auto_buy' || tab === 'auto_sell' ? 'swap' : tab);
              setShowTradeModal(true);
            }}
            onOpenFutures={onOpenFutures}
          />
        ) : (
          <div className="divide-y divide-[#181c23]">
            {filteredMarkets.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm text-slate-400">
                  {subFilter === 'favorites'
                    ? isId
                      ? 'Belum ada token favorit. Ketuk bintang untuk menambahkan.'
                      : 'No favorite tokens yet. Tap a star to add.'
                    : isId
                    ? 'Tidak ada pasar yang cocok dengan pencarian.'
                    : 'No markets match your search.'}
                </p>
              </div>
            ) : (
              filteredMarkets.map(item => {
                const priceInfo = livePrices[item.baseSymbol] || {
                  priceUsd:
                    item.baseSymbol === 'BTC'
                      ? 68450
                      : item.baseSymbol === 'ETH'
                      ? 2684.5
                      : typeof item.initialPriceUsd === 'number' && item.initialPriceUsd > 0
                      ? item.initialPriceUsd
                      : 1.0,
                  change24h: 0.0
                };
                const priceVal = Number(priceInfo.priceUsd || 0);
                const changeVal = Number(priceInfo.change24h || 0);
                const formattedPrice = formatDiscoverPrice(priceVal, formatCurrency);
                const verificationBadge = resolveAssetVerificationBadge(item, futuresAdminCfg);

                return (
                  <MarketPairRow
                    key={item.symbol}
                    item={item}
                    verificationBadge={verificationBadge}
                    priceUsd={priceVal}
                    change24h={changeVal}
                    formattedPrice={formattedPrice}
                    isFavorite={favorites.includes(item.symbol)}
                    onToggleFavorite={toggleFavorite}
                    onSelect={handleSelectFutures}
                    volLabel={isId ? 'Vol.' : 'Vol.'}
                    currency={activeCurrency}
                    rateIdr={rateIdr}
                  />
                );
              })
            )}
          </div>
        )}
      </section>

      {/* Smart Memecoin Direct Trade Modal (Opened from DEX Radar rows) */}
      {selectedTradeToken && (
        <SmartMemecoinTradeModal
          isOpen={showTradeModal}
          token={selectedTradeToken}
          initialTab={tradeModalInitialTab}
          onClose={() => {
            setShowTradeModal(false);
            setSelectedTradeToken(null);
          }}
          onOpenFutures={onOpenFutures}
        />
      )}

      {/* Market Price Alerts Modal */}
      <PriceAlertModal
        isOpen={isPriceAlertOpen}
        onClose={() => setIsPriceAlertOpen(false)}
        initialMarketType="futures"
      />
    </div>
  );
};
