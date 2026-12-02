import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { CryptoIcon } from './CryptoIcon';
import { NativeBridge } from '../services/nativeBridge';
import { FUTURES_PAIRS_CATALOG, fetchLiveCryptoPrices } from '../services/liveMarket';
import { formatAddress } from '../services/crypto';
import { getAllFuturesPairs, syncFuturesPairsWithServer } from '../services/tradingBotService';
import {
  Search,
  Scan,
  TrendingUp,
  Layers,
  Sparkles,
  ChevronRight,
  ChevronDown,
  X,
  CandlestickChart,
  Zap,
  Shield,
  ArrowUpRight,
  Flame,
  Percent,
  Wallet,
  Globe,
  Bot,
  PlusCircle,
  Radio,
  BellRing
} from 'lucide-react';
import { SmartDexMarketRadar } from './SmartDexMarketRadar';
import { SmartMemecoinTradeModal } from './SmartMemecoinTradeModal';
import { DexListedMemecoin } from '../services/smartDexListingService';
import { StockMarketView } from './StockMarketView';
import { StockLogo } from './StockLogo';
import { PriceAlertModal } from './PriceAlertModal';
import { getActiveAlertsCount, PRICE_ALERTS_UPDATED_EVENT } from '../services/priceAlertService';
import { getStockBySymbol, syncStocksFromMarketApi, getStockMarketAdminConfig } from '../services/stockMarketService';
import { AssetVerifiedBadge } from './AssetVerifiedBadge';
import { AssetVerificationBadge } from '../types';
import { getFuturesMarketAdminConfig, resolveAssetVerificationBadge } from '../services/futuresMarketControlService';
import { LivePriceFlash } from './LivePriceFlash';

interface DiscoverViewProps {
  onOpenFutures?: (pairSymbol?: string) => void;
  onOpenDApps?: () => void;
  onOpenWeb3Connect?: () => void;
  onOpenTradingBot?: (tab?: 'memecoin' | 'chart_bot') => void;
  onOpenAddFuturesPair?: () => void;
  onOpenPulseGame?: () => void;
}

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
    createdAt?: number;
    logoUrl?: string;
    initialPriceUsd?: number;
  };
  verificationBadge: AssetVerificationBadge;
  priceUsd: number;
  change24h: number;
  formattedPrice: string;
  onSelect: (symbol: string) => void;
}

const formatDiscoverPrice = (price: number, formatCurrencyFn: (v: number) => string): string => {
  if (!Number.isFinite(price) || price <= 0) return '$0.00';
  if (price >= 1) return formatCurrencyFn(price);
  if (price >= 0.01) return `$${price.toFixed(5)}`;
  if (price >= 0.0001) return `$${price.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`;
  return `$${price.toFixed(10).replace(/0+$/, '').replace(/\.$/, '')}`;
};

const MarketPairRow = React.memo<MarketPairRowProps>(({
  item,
  verificationBadge,
  priceUsd,
  change24h,
  formattedPrice,
  onSelect
}) => {
  const isPos = change24h >= 0;

  return (
    <div
      onClick={() => {
        NativeBridge.hapticFeedback('medium');
        onSelect(item.symbol);
      }}
      className="py-2.5 flex items-center justify-between gap-1.5 sm:gap-2 cursor-pointer hover:bg-[#1a222e] px-1 sm:px-2 rounded-xl transition-colors group"
    >
      {/* Left Item Info */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
        <div className="shrink-0">
          <CryptoIcon symbol={item.baseSymbol} logoUrl={item.logoUrl} size={36} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap min-w-0">
            <span className="text-[13px] sm:text-sm font-extrabold text-white group-hover:text-[#00f0ff] transition-colors shrink-0 whitespace-nowrap">
              {item.symbol}
            </span>
            <AssetVerifiedBadge badge={verificationBadge} size="sm" />
            <span className="text-[10px] text-slate-500 font-mono truncate whitespace-nowrap">
              {item.maxLeverage}x
            </span>
          </div>
          <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1 truncate mt-0.5">
            <span className="truncate">{item.volume24hUsd}</span>
          </div>
        </div>
      </div>

      {/* Right Live Price & Trade Button */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="text-right shrink-0 min-w-[74px] sm:min-w-[88px] tabular-nums">
          <div className="text-xs sm:text-sm font-bold text-white font-mono leading-tight tabular-nums whitespace-nowrap">
            <LivePriceFlash price={priceUsd} resetKey={item.symbol}>
              {formattedPrice}
            </LivePriceFlash>
          </div>
          <div
            className={`text-[11px] font-semibold font-mono leading-tight tabular-nums whitespace-nowrap ${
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
          onClick={(e) => {
            e.stopPropagation();
            NativeBridge.hapticFeedback('medium');
            onSelect(item.symbol);
          }}
          className="h-8 px-2.5 sm:px-3 min-w-[50px] sm:min-w-[56px] flex items-center justify-center bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black font-extrabold text-xs rounded-xl border border-[#00f0ff]/30 shadow-sm active:scale-95 transition-colors shrink-0 cursor-pointer"
        >
          Trade
        </button>
      </div>
    </div>
  );
});

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  onOpenFutures,
  onOpenDApps,
  onOpenWeb3Connect,
  onOpenTradingBot,
  onOpenAddFuturesPair,
  onOpenPulseGame
}) => {
  const {
    livePrices,
    formatCurrency,
    futuresPositions,
    activeAccount,
    futuresConfig,
    web3Connection,
    disconnectWeb3Wallet,
    settings,
    t
  } = useWallet();
  const [activeCategory, setActiveCategory] = useState<'crypto' | 'perps' | 'stocks' | 'hot' | 'new_listings'>('crypto');
  const [hotSubTab, setHotSubTab] = useState<'radar' | 'hot_pairs'>('radar');
  const [selectedTradeToken, setSelectedTradeToken] = useState<DexListedMemecoin | null>(null);
  const [tradeModalInitialTab, setTradeModalInitialTab] = useState<'swap' | 'chart_order' | 'auto_buy' | 'auto_sell' | 'futures'>('swap');
  const [showTradeModal, setShowTradeModal] = useState<boolean>(false);
  const [isPriceAlertOpen, setIsPriceAlertOpen] = useState<boolean>(false);
  const [alertsCount, setAlertsCount] = useState<number>(() => getActiveAlertsCount());
  const [qqqChange, setQqqChange] = useState<number>(() => getStockBySymbol('QQQ')?.change24h ?? 0.63);
  const [nvdaChange, setNvdaChange] = useState<number>(() => getStockBySymbol('NVDA')?.change24h ?? -3.38);
  const [stockConfigEnabled, setStockConfigEnabled] = useState<boolean>(() => getStockMarketAdminConfig().enabled !== false);
  const isStocksFeatureEnabled = settings?.systemFeatures?.stocksEnabled !== false && stockConfigEnabled;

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
    const sync = () => setAlertsCount(getActiveAlertsCount());
    sync();
    window.addEventListener(PRICE_ALERTS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PRICE_ALERTS_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    const syncStockBadges = () => {
      const qqq = getStockBySymbol('QQQ');
      const nvda = getStockBySymbol('NVDA');
      if (qqq) setQqqChange(qqq.change24h);
      if (nvda) setNvdaChange(nvda.change24h);
    };
    syncStockBadges();
    void syncStocksFromMarketApi();
    window.addEventListener('stocks-updated', syncStockBadges);
    return () => window.removeEventListener('stocks-updated', syncStockBadges);
  }, []);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBanner, setShowBanner] = useState(true);
  const [futuresMarketsList, setFuturesMarketsList] = useState(() => getAllFuturesPairs());
  const [futuresAdminCfg, setFuturesAdminCfg] = useState(() => getFuturesMarketAdminConfig());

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

  const isId = settings?.language === 'id';

  const onOpenFuturesRef = React.useRef(onOpenFutures);
  onOpenFuturesRef.current = onOpenFutures;

  // Filter pairs based on search and category
  const filteredMarkets = React.useMemo(() => {
    const q = searchQuery.toLowerCase();
    return futuresMarketsList.filter(m => {
      const matchesSearch =
        m.symbol.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.baseSymbol.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (activeCategory === 'perps') return true;
      if (activeCategory === 'hot') {
        const badge = resolveAssetVerificationBadge(m, futuresAdminCfg);
        return badge !== 'none' || Boolean(m.isPopular);
      }
      if (activeCategory === 'stocks') return ['XAUT', 'BROCK'].includes(m.baseSymbol);
      return true;
    });
  }, [futuresMarketsList, futuresAdminCfg, searchQuery, activeCategory]);

  const btcPrice = livePrices['BTC'] || { priceUsd: 68450, change24h: 2.45 };
  const ethPrice = livePrices['ETH'] || { priceUsd: 2684.50, change24h: 3.82 };
  const solPrice = livePrices['SOL'] || { priceUsd: 168.80, change24h: 4.12 };
  const brockPrice = livePrices['BROCK'] || { priceUsd: 0.00015, change24h: 12.8 };

  const openPositionsCount = React.useMemo(() => {
    const addrLower = activeAccount?.address?.toLowerCase();
    if (!addrLower) return 0;
    return (futuresPositions || []).filter(p => {
      if (p.status !== 'open') return false;
      return !p.userAddress || p.userAddress.toLowerCase() === addrLower;
    }).length;
  }, [futuresPositions, activeAccount?.address]);

  const handleSelectFutures = React.useCallback((symbol: string) => {
    onOpenFuturesRef.current?.(symbol);
  }, []);

  return (
    <div className="space-y-4 select-none pb-16 max-w-md mx-auto [overflow-anchor:none]">
      {/* 1. Top Search Bar with QR Scanner Inside */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder={t('searchCoinsAndFutures')}
          className="w-full bg-[#161c24] border border-[#212835] rounded-2xl py-3 pl-10 pr-11 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] transition-colors"
        />
        <button
          onClick={() => NativeBridge.hapticFeedback('light')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
        >
          <Scan className="w-4 h-4" />
        </button>
      </div>

      {/* 2. Live Ticker Marquee Ribbon */}
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1 text-xs font-mono tabular-nums">
        <button
          onClick={() => onOpenFutures?.('BTC/USDT')}
          className="flex items-center gap-1.5 shrink-0 bg-[#161c24] hover:bg-[#1f2733] px-2.5 py-1 rounded-xl border border-[#242f40] transition-colors whitespace-nowrap"
        >
          <span className="w-4 h-4 rounded-full bg-amber-600 text-white text-[8px] flex items-center justify-center font-bold shrink-0">
            ₿
          </span>
          <span className="font-bold text-white">BTC</span>
          <LivePriceFlash price={btcPrice.priceUsd} resetKey="BTC">
            <span className={`font-semibold tabular-nums ${btcPrice.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
              {btcPrice.change24h >= 0 ? '+' : ''}{Number(btcPrice.change24h || 0).toFixed(2)}%
            </span>
          </LivePriceFlash>
        </button>

        <button
          onClick={() => onOpenFutures?.('ETH/USDT')}
          className="flex items-center gap-1.5 shrink-0 bg-[#161c24] hover:bg-[#1f2733] px-2.5 py-1 rounded-xl border border-[#242f40] transition-colors whitespace-nowrap"
        >
          <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[8px] flex items-center justify-center font-bold shrink-0">
            Ξ
          </span>
          <span className="font-bold text-white">ETH</span>
          <LivePriceFlash price={ethPrice.priceUsd} resetKey="ETH">
            <span className={`font-semibold tabular-nums ${ethPrice.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
              {ethPrice.change24h >= 0 ? '+' : ''}{Number(ethPrice.change24h || 0).toFixed(2)}%
            </span>
          </LivePriceFlash>
        </button>

        <button
          onClick={() => onOpenFutures?.('SOL/USDT')}
          className="flex items-center gap-1.5 shrink-0 bg-[#161c24] hover:bg-[#1f2733] px-2.5 py-1 rounded-xl border border-[#242f40] transition-colors whitespace-nowrap"
        >
          <span className="w-4 h-4 rounded-full bg-purple-600 text-white text-[8px] flex items-center justify-center font-bold shrink-0">
            S
          </span>
          <span className="font-bold text-white">SOL</span>
          <LivePriceFlash price={solPrice.priceUsd} resetKey="SOL">
            <span className={`font-semibold tabular-nums ${solPrice.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
              {solPrice.change24h >= 0 ? '+' : ''}{Number(solPrice.change24h || 0).toFixed(2)}%
            </span>
          </LivePriceFlash>
        </button>

        <button
          onClick={() => onOpenFutures?.('BROCK/USDT')}
          className="flex items-center gap-1.5 shrink-0 bg-[#161c24] hover:bg-[#1f2733] px-2.5 py-1 rounded-xl border border-[#242f40] transition-colors whitespace-nowrap"
        >
          <span className="w-4 h-4 rounded-full bg-cyan-600 text-white text-[8px] flex items-center justify-center font-bold shrink-0">
            ⚡
          </span>
          <span className="font-bold text-white">BROCK</span>
          <LivePriceFlash price={brockPrice.priceUsd} resetKey="BROCK">
            <span className={`font-semibold tabular-nums ${brockPrice.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
              {brockPrice.change24h >= 0 ? '+' : ''}{Number(brockPrice.change24h || 0).toFixed(2)}%
            </span>
          </LivePriceFlash>
        </button>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveCategory('stocks');
          }}
          className="flex items-center gap-1.5 shrink-0 bg-[#161c24] hover:bg-[#1f2733] px-2.5 py-1 rounded-xl border border-[#242f40] transition-colors cursor-pointer whitespace-nowrap"
          title="Buka Pasar Saham QQQ"
        >
          <StockLogo symbol="QQQ" size={16} />
          <span className="font-bold text-white">QQQ</span>
          <span className={`font-semibold tabular-nums ${qqqChange >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
            {qqqChange >= 0 ? '+' : ''}{Number(qqqChange || 0).toFixed(2)}%
          </span>
        </button>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveCategory('stocks');
          }}
          className="flex items-center gap-1.5 shrink-0 bg-[#161c24] hover:bg-[#1f2733] px-2.5 py-1 rounded-xl border border-[#242f40] transition-colors cursor-pointer whitespace-nowrap"
          title="Buka Pasar Saham NVDA"
        >
          <StockLogo symbol="NVDA" size={16} />
          <span className="font-bold text-white">NVDA</span>
          <span className={`font-semibold tabular-nums ${nvdaChange >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
            {nvdaChange >= 0 ? '+' : ''}{Number(nvdaChange || 0).toFixed(2)}%
          </span>
        </button>
      </div>

      {/* 2.5 Web3 Wallet Connect Card & DApps Link */}
      <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#00f0ff]/15 border border-[#00f0ff]/30 flex items-center justify-center text-lg shrink-0">
              {web3Connection.walletIcon || <Wallet className="w-4 h-4 text-[#00f0ff]" />}
            </div>
            <div className="truncate">
              <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                <span className="truncate">{web3Connection.isConnected ? web3Connection.walletName : 'Web3 Wallet Connect'}</span>
                {web3Connection.isConnected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                )}
              </div>
              <div className="text-[10px] text-slate-400 font-mono truncate">
                {web3Connection.isConnected
                  ? `${formatAddress(web3Connection.address || '', 6, 4)} • ${t('connected')}`
                  : 'MetaMask, Phantom, OKX, WalletConnect'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {web3Connection.isConnected ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onOpenWeb3Connect?.();
                  }}
                  className="px-3 py-1.5 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-slate-200 text-xs font-bold rounded-xl transition-colors"
                >
                  {t('change')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    disconnectWeb3Wallet();
                  }}
                  className="px-2.5 py-1.5 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-400 text-xs font-bold rounded-xl transition-colors"
                >
                  {t('disconnect')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  onOpenWeb3Connect?.();
                }}
                className="px-4 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black text-xs font-extrabold rounded-xl shadow-md shadow-[#00f0ff]/20 transition-colors active:scale-95 flex items-center gap-1.5"
              >
                <Wallet className="w-3.5 h-3.5 text-black" />
                <span>Connect</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick DApps Browser Portal Row */}
        {onOpenDApps && (
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenDApps();
            }}
            className="w-full py-2 px-3 bg-[#0d1117] hover:bg-[#131922] border border-[#1f2837] text-slate-300 hover:text-white rounded-xl flex items-center justify-between text-xs transition-colors group"
          >
            <div className="flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span className="font-semibold">{t('openWeb3Browser')}</span>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-slate-400 group-hover:text-[#00f0ff]">
              <span>Uniswap, Aerodrome, Raydium</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </button>
        )}
      </div>

      {/* 3. High-Tech Futures Promotion Card with Live Action */}
      {showBanner && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0d2229] via-[#14232c] to-[#161c24] border border-[#00f0ff]/30 p-4 shadow-xl flex items-center justify-between">
          <div className="space-y-1.5 z-10 max-w-[210px]">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#00f0ff] uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5" />
              <span>{t('integratedFutures')}</span>
            </div>
            <h3 className="text-sm font-extrabold text-white leading-tight">
              {t('tradeLongShort')}
            </h3>
            <p className="text-[11px] text-slate-400">
              {isId ? `Saldo otomatis terpotong on-chain, fee developer ${futuresConfig?.tradingFeePercent ?? 0.08}%.` : `Automatic on-chain deduction, dev fee ${futuresConfig?.tradingFeePercent ?? 0.08}%.`}
            </p>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onOpenFutures?.('BTC/USDT');
              }}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl shadow-md shadow-[#00f0ff]/20 transition-colors active:scale-95"
            >
              <span>{t('startFuturesTrading')}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <button
              onClick={() => setShowBanner(false)}
              className="absolute top-0 right-0 w-6 h-6 rounded-full bg-black/60 hover:bg-black text-slate-400 hover:text-white flex items-center justify-center transition-colors z-20"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-cyan-600 to-emerald-800 flex flex-col items-center justify-center text-2xl shadow-lg border border-cyan-400/30 overflow-hidden relative">
              <span className="text-2xl">📈⚡</span>
              <span className="text-[9px] font-black text-white bg-black/60 px-1.5 py-0.2 rounded-full mt-1">
                100x
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3.2 Pulse Index High-Frequency Up/Down Game Shortcut */}
      {onOpenPulseGame && (
        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenPulseGame();
          }}
          className="w-full p-3.5 bg-[#0b1920] hover:bg-[#0f222b] border border-[#1a3a47] hover:border-[#5ce1e6]/60 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-[#9bf2ea]">
              10s · 30s · 2m · 10m · Up to 500×
            </div>
            <div className="text-sm font-extrabold text-white group-hover:text-[#9bf2ea] transition-colors">
              Pulse Index Up / Down
            </div>
          </div>
          <span className="px-3 py-2 rounded-xl bg-[#00c46c] text-white text-xs font-extrabold shrink-0 whitespace-nowrap">
            {isId ? 'Main' : 'Play'}
          </span>
        </button>
      )}

      {/* 3.5 Bot Trading Memecoin Card */}
      {onOpenTradingBot && (
        <div className="p-3.5 bg-gradient-to-r from-[#10141d] to-[#151b27] border border-[#212835] rounded-3xl space-y-2.5 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-purple-500/15 text-purple-400 rounded-2xl border border-purple-500/30">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>{isId ? 'Bot Trading Memecoin Multi-Chain' : 'Multi-Chain Memecoin Trading Bot'}</span>
                  <span className="px-1.5 py-0.2 text-[9px] font-bold bg-purple-500/20 text-purple-300 rounded-full border border-purple-500/30">
                    AI Auto Trade
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  {isId ? 'Solana, Base, BSC, Ethereum — Eksekusi Sniper, Grid DCA & Trend Momentum' : 'Solana, Base, BSC, Ethereum — Sniper Execution, Grid DCA & Trend Momentum'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenTradingBot('memecoin');
            }}
            className="w-full py-2.5 px-3.5 bg-[#171e2a] hover:bg-[#1f2838] border border-purple-500/30 hover:border-purple-500/60 rounded-2xl flex items-center justify-between text-xs font-bold text-white transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              <span>{isId ? 'Buka Konsol Bot Memecoin' : 'Open Memecoin Bot Console'}</span>
            </div>
            <span className="text-[10px] text-purple-300 flex items-center gap-1 font-semibold">
              {isId ? 'Mulai Auto Trade' : 'Start Auto Trade'} <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      )}

      {/* 4. Filter Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveCategory('crypto');
          }}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold transition-colors shrink-0 ${
            activeCategory === 'crypto'
              ? 'bg-[#1c2430] text-white border border-[#2b3749]'
              : 'bg-[#161c24] text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5 text-[#00f0ff]" />
          <span>{t('allCoins')} ({futuresMarketsList.length})</span>
        </button>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveCategory('perps');
          }}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold transition-colors shrink-0 ${
            activeCategory === 'perps'
              ? 'bg-[#1c2430] text-white border border-[#2b3749]'
              : 'bg-[#161c24] text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-blue-400" />
          <span>{t('perpetualFutures')}</span>
        </button>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveCategory('hot');
            setHotSubTab('radar');
          }}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold transition-colors shrink-0 ${
            activeCategory === 'hot'
              ? 'bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-cyan-500/20 text-white border border-amber-500/40 shadow-md shadow-amber-500/10'
              : 'bg-[#161c24] text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          <span>{t('trendingAndHot')}</span>
          <span className="text-[9px] bg-[#00f0ff] text-black font-black px-1.5 py-0.2 rounded-full shadow-sm whitespace-nowrap">
            AI RADAR
          </span>
        </button>

        {isStocksFeatureEnabled && (
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveCategory('stocks');
            }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold transition-colors shrink-0 ${
              activeCategory === 'stocks'
                ? 'bg-gradient-to-r from-emerald-500/25 via-teal-500/25 to-cyan-500/25 text-white border border-emerald-500/40 shadow-md shadow-emerald-500/10 font-black'
                : 'bg-[#161c24] text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <CandlestickChart className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isId ? 'Saham 24x7' : 'Stocks 24x7'}</span>
            <span className="text-[9px] bg-emerald-400 text-black font-black px-1.5 py-0.2 rounded-full shadow-sm">
              US/IDX
            </span>
          </button>
        )}
      </div>

      {/* 4.5 Sub-tabs for Trending & Hot (Radar Memecoin Baru vs Hot Pairs) */}
      {activeCategory === 'hot' && (
        <div className="flex items-center p-1 bg-[#10151f] rounded-2xl border border-[#212835] gap-1 shadow-inner">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setHotSubTab('radar');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              hotSubTab === 'radar'
                ? 'bg-gradient-to-r from-[#00f0ff] to-cyan-400 text-black shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{isId ? 'Radar Memecoin Baru Listing' : 'New Listing DEX Radar'}</span>
            <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${hotSubTab === 'radar' ? 'bg-black text-[#00f0ff]' : 'bg-emerald-500/20 text-emerald-300'}`}>
              LIVE
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setHotSubTab('hot_pairs');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              hotSubTab === 'hot_pairs'
                ? 'bg-[#1e2634] text-white border border-[#2c3749]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>{isId ? 'Pasangan Trending & Hot' : 'Trending Pairs'}</span>
          </button>
        </div>
      )}

      {/* 5. Main Content: Saham 24x7 Market vs Radar Memecoin Baru vs Market List */}
      {activeCategory === 'stocks' && isStocksFeatureEnabled ? (
        <StockMarketView />
      ) : activeCategory === 'hot' && hotSubTab === 'radar' ? (
        <SmartDexMarketRadar
          searchQuery={searchQuery}
          onSelectTokenForTrade={(token, tab = 'swap') => {
            setSelectedTradeToken(token);
            setTradeModalInitialTab(tab);
            setShowTradeModal(true);
          }}
          onOpenTradingBot={onOpenTradingBot}
          onOpenFutures={onOpenFutures}
        />
      ) : (
        <div className="p-3 sm:p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 shadow-md [overflow-anchor:none] [contain:layout_style]">
          <div className="flex items-center justify-between gap-2 border-b border-[#212835] pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white min-w-0">
              <span className="truncate">{t('marketsAndFutures')}</span>
              <span className="text-[10px] text-[#00f0ff] bg-[#00f0ff]/10 px-2 py-0.5 rounded-full border border-[#00f0ff]/30 whitespace-nowrap shrink-0">
                Live
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setIsPriceAlertOpen(true);
                }}
                className="relative px-2.5 py-1 bg-[#1a2332] hover:bg-[#223044] text-amber-300 border border-amber-500/30 rounded-xl text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <BellRing className="w-3 h-3 shrink-0" />
                <span>{isId ? 'Alert' : 'Alert'}{alertsCount > 0 ? ` (${alertsCount})` : ''}</span>
              </button>
              {onOpenTradingBot && (
                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onOpenTradingBot('memecoin');
                  }}
                  className="px-2.5 py-1 bg-[#1a2332] hover:bg-[#223044] text-[#00f0ff] border border-[#00f0ff]/30 rounded-xl text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Bot className="w-3 h-3 shrink-0" />
                  <span>Bot Meme</span>
                </button>
              )}
              {openPositionsCount > 0 && (
                <button
                  onClick={() => onOpenFutures?.()}
                  className="text-xs text-emerald-400 font-bold flex items-center gap-1 hover:underline whitespace-nowrap shrink-0"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                  <span>{openPositionsCount} {t('activePositions')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Rows with Real-Time Prices & One-Click Futures Launch */}
          <div className="divide-y divide-[#1d2532]">
            {filteredMarkets.map(item => {
              const priceInfo = livePrices[item.baseSymbol] || {
                priceUsd: item.baseSymbol === 'BTC'
                  ? 68450
                  : item.baseSymbol === 'ETH'
                    ? 2684.50
                    : (typeof item.initialPriceUsd === 'number' && item.initialPriceUsd > 0 ? item.initialPriceUsd : 1.0),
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
                  onSelect={handleSelectFutures}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Smart Memecoin Direct Trade Modal */}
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
          onOpenTradingBot={onOpenTradingBot}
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
