import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronDown,
  Star,
  Share2,
  ExternalLink,
  Clock,
  LineChart as LineChartIcon,
  BarChart2,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  Moon,
  Zap,
  Check,
  X,
  ShieldCheck,
  DollarSign,
  AlertCircle,
  BellRing,
  RefreshCw,
  Activity,
  Wallet,
  Globe
} from 'lucide-react';
import { getPublicShareCurrentUrl } from '../services/shareUrl';
import { StockAsset, NetworkId, FuturesPosition } from '../types';
import { StockLogo } from './StockLogo';
import { StockPnlBannerModal } from './StockPnlBannerModal';
import { PriceChart } from './PriceChart';
import { StockOrderBook } from './StockOrderBook';
import { ChartTimeframeModal } from './ChartTimeframeModal';
import { ChartTimeframe } from '../services/chartData';
import {
  isStockFavorite,
  toggleStockFavorite,
  getStockMarketUsdIdrRate,
  syncStocksFromMarketApi,
  getStockMarketAdminConfig
} from '../services/stockMarketService';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { PriceAlertModal } from './PriceAlertModal';
import { getActiveAlertsCount, PRICE_ALERTS_UPDATED_EVENT } from '../services/priceAlertService';
import { formatCompactCurrencyValue } from '../services/currency';
import { collectAllWalletGameAssets } from '../services/gameWalletBridge';
import { OFFCHAIN_IDR_UPDATED_EVENT } from '../services/offChainIdrService';

interface StockDetailModalProps {
  stock: StockAsset;
  isOpen: boolean;
  onClose: () => void;
  onSelectOtherStock?: (stock: StockAsset) => void;
  allStocks?: StockAsset[];
}

const formatStockUsd = (price: number): string => {
  if (!Number.isFinite(price)) return '0.00';
  if (price < 1) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  }
  return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const StockDetailModal: React.FC<StockDetailModalProps> = ({
  stock: initialStock,
  isOpen,
  onClose,
  onSelectOtherStock,
  allStocks = []
}) => {
  const {
    tokens,
    activeAccount,
    activeAccountId,
    getAccountBalances,
    getOffChainIdrBalance,
    offChainIdrVersion,
    getTokenBalance,
    livePrices,
    futuresPositions,
    openFuturesPosition,
    closeFuturesPosition,
    updatePositionTpSl,
    formatCurrency,
    qrisConfig,
    showToast,
    settings,
    language
  } = useWallet();

  const isId = (language || settings?.language || 'id') === 'id';
  const [currentStock, setCurrentStock] = useState<StockAsset>(initialStock);
  const [isFav, setIsFav] = useState<boolean>(() => isStockFavorite(initialStock.symbol));
  const [chartTimeframe, setChartTimeframe] = useState<ChartTimeframe>('1H');
  const [chartType, setChartType] = useState<'candle' | 'line'>('candle');
  const [isTimeframeModalOpen, setIsTimeframeModalOpen] = useState(false);
  const [isStockDropdownOpen, setIsStockDropdownOpen] = useState(false);

  // Trading Drawer State
  const [isTradeDrawerOpen, setIsTradeDrawerOpen] = useState(false);
  const [tradeSide, setTradeSide] = useState<'buy' | 'sell'>('buy');
  const [tradeMode, setTradeMode] = useState<'spot' | 'perps'>('perps');
  const [fundingMode, setFundingMode] = useState<'IDR' | 'ALL_NETWORKS'>(() =>
    initialStock.region === 'indonesia' || initialStock.exchange === 'IDX' ? 'IDR' : 'ALL_NETWORKS'
  );
  const [tradeAmountUsd, setTradeAmountUsd] = useState<string>(() =>
    initialStock.region === 'indonesia' || initialStock.exchange === 'IDX' ? '100000' : '50'
  );
  const [leverage, setLeverage] = useState<number>(10);
  const [enableOrderTpSl, setEnableOrderTpSl] = useState<boolean>(false);
  const [orderTpInput, setOrderTpInput] = useState<string>('');
  const [orderSlInput, setOrderSlInput] = useState<string>('');
  const [editingTpSlPos, setEditingTpSlPos] = useState<FuturesPosition | null>(null);
  const [editTpInput, setEditTpInput] = useState<string>('');
  const [editSlInput, setEditSlInput] = useState<string>('');
  const [isSavingTpSl, setIsSavingTpSl] = useState<boolean>(false);
  const [pnlBannerState, setPnlBannerState] = useState<{ position: FuturesPosition; isPreview: boolean } | null>(null);
  const [isSubmittingTrade, setIsSubmittingTrade] = useState(false);
  const [closingPosId, setClosingPosId] = useState<string | null>(null);
  const [balTick, setBalTick] = useState(0);
  const [isPriceAlertOpen, setIsPriceAlertOpen] = useState(false);
  const [stockAdminCfg, setStockAdminCfg] = useState(() => getStockMarketAdminConfig());
  const [stockAlertCount, setStockAlertCount] = useState<number>(() => getActiveAlertsCount(initialStock.symbol, 'stock'));
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());
  const [isRefreshingQuote, setIsRefreshingQuote] = useState(false);
  const [priceFlash, setPriceFlash] = useState<'up' | 'down' | null>(null);
  const prevPriceRef = React.useRef<number>(initialStock.priceUsd);

  useEffect(() => {
    const onBal = () => setBalTick(v => v + 1);
    const onPosClosed = (e: any) => {
      const closedPos: FuturesPosition | undefined = e?.detail?.position;
      if (!closedPos) return;
      if ((closedPos.baseSymbol || '').toUpperCase() === currentStock.symbol.toUpperCase()) {
        setPnlBannerState({ position: closedPos, isPreview: false });
      }
    };
    window.addEventListener('baserocky_balances_updated', onBal);
    window.addEventListener(OFFCHAIN_IDR_UPDATED_EVENT, onBal);
    window.addEventListener('storage', onBal);
    window.addEventListener('baserocky-position-closed', onPosClosed);
    return () => {
      window.removeEventListener('baserocky_balances_updated', onBal);
      window.removeEventListener(OFFCHAIN_IDR_UPDATED_EVENT, onBal);
      window.removeEventListener('storage', onBal);
      window.removeEventListener('baserocky-position-closed', onPosClosed);
    };
  }, [currentStock.symbol]);

  const walletAddressKey = activeAccount?.address || activeAccountId || '';
  const liveRateIdr = qrisConfig?.exchangeRateIdrPerUsd || getStockMarketUsdIdrRate() || 16250;

  const idrWalletBalance = useMemo(() => {
    if (!walletAddressKey) return 0;
    return getOffChainIdrBalance(walletAddressKey);
  }, [walletAddressKey, getOffChainIdrBalance, offChainIdrVersion, balTick]);

  const allNetworkOnChainAssets = useMemo(() => {
    if (!walletAddressKey) return { assets: [], totalUsd: 0 };
    const portfolio = collectAllWalletGameAssets({
      address: walletAddressKey,
      tokens,
      getAccountBalances,
      getTokenBalance,
      livePrices,
      idrPerUsd: liveRateIdr
    });
    const onChainOnly = portfolio.positiveAssets.filter(
      a => a.symbol !== 'IDR' && a.symbol !== 'DEMO' && a.amount > 0 && a.valueUsd > 0
    );
    const totalUsd = onChainOnly.reduce((sum, a) => sum + a.valueUsd, 0);
    return { assets: onChainOnly, totalUsd };
  }, [walletAddressKey, tokens, getAccountBalances, getTokenBalance, livePrices, liveRateIdr, balTick]);

  const activeStockPositions = useMemo(() => {
    const sym = currentStock.symbol.toUpperCase();
    return (futuresPositions || []).filter(
      p => p.status === 'open' && !p.isDemo && (p.baseSymbol || '').toUpperCase() === sym
    );
  }, [futuresPositions, currentStock.symbol]);

  const primaryOpenStockPos = activeStockPositions[0] || null;
  const [previewPerpsMark, setPreviewPerpsMark] = useState<number>(initialStock.priceUsd);
  const perpsAnchorRef = React.useRef<{ sym: string; price: number }>({
    sym: initialStock.symbol.toUpperCase(),
    price: initialStock.priceUsd
  });
  const perpsCurrentMarkRef = React.useRef<number>(initialStock.priceUsd);

  // Sync local preview mark anchor whenever stock symbol or real exchange quote changes
  useEffect(() => {
    const sym = currentStock.symbol.toUpperCase();
    const real = currentStock.priceUsd;
    if (!Number.isFinite(real) || real <= 0) return;
    if (perpsAnchorRef.current.sym !== sym || Math.abs(real - perpsAnchorRef.current.price) / Math.max(1e-9, perpsAnchorRef.current.price) > 1e-6) {
      perpsAnchorRef.current = { sym, price: real };
      perpsCurrentMarkRef.current = real;
      setPreviewPerpsMark(real);
    }
  }, [currentStock.symbol, currentStock.priceUsd]);

  // When in Futures 24x7 Perps mode with NO open position yet, keep chart & header alive with smooth perps mark ticks.
  // Once a position IS open, WalletContext's 1c engine is the single authoritative source (zero conflict, zero flicker).
  useEffect(() => {
    if (!isOpen || tradeMode !== 'perps' || primaryOpenStockPos || currentStock.isPriceLocked) return;
    const interval = setInterval(() => {
      const anchor = perpsAnchorRef.current.price;
      if (!Number.isFinite(anchor) || anchor <= 0) return;
      const cur = perpsCurrentMarkRef.current > 0 ? perpsCurrentMarkRef.current : anchor;
      const stepAmp = 0.0005;
      const maxDev = 0.025;
      const rel = (cur - anchor) / anchor;
      const pctStep = ((Math.random() - 0.5) * 2) * stepAmp - rel * 0.14 * stepAmp;
      const rawNext = cur * (1 + pctStep);
      const clamped = Math.max(anchor * (1 - maxDev), Math.min(anchor * (1 + maxDev), rawNext));
      const next = anchor < 1
        ? Number(clamped.toFixed(6))
        : anchor < 100
          ? Number(clamped.toFixed(4))
          : Number(clamped.toFixed(3));
      perpsCurrentMarkRef.current = next;
      setPreviewPerpsMark(next);
    }, 1200);
    return () => clearInterval(interval);
  }, [isOpen, tradeMode, primaryOpenStockPos, currentStock.isPriceLocked, currentStock.symbol]);

  useEffect(() => {
    const onCfgUpdate = (e: any) => {
      const next = e?.detail || getStockMarketAdminConfig();
      setStockAdminCfg(next);
      setLeverage((prev) => Math.min(prev, next.maxLeverage || 50));
    };
    window.addEventListener('stock-market-config-updated', onCfgUpdate);
    return () => window.removeEventListener('stock-market-config-updated', onCfgUpdate);
  }, []);

  useEffect(() => {
    const syncCount = () => setStockAlertCount(getActiveAlertsCount(currentStock.symbol, 'stock'));
    syncCount();
    window.addEventListener(PRICE_ALERTS_UPDATED_EVENT, syncCount);
    return () => window.removeEventListener(PRICE_ALERTS_UPDATED_EVENT, syncCount);
  }, [currentStock.symbol]);

  // Sync when initialStock changes
  useEffect(() => {
    setCurrentStock(initialStock);
    setIsFav(isStockFavorite(initialStock.symbol));
    prevPriceRef.current = initialStock.priceUsd;
    setLastSyncedAt(new Date());
  }, [initialStock]);

  // Fast 5-second live polling while modal is open
  useEffect(() => {
    if (!isOpen) return;
    void syncStocksFromMarketApi(true);
    const interval = setInterval(() => {
      void syncStocksFromMarketApi(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [isOpen, currentStock.symbol]);

  // Listen to live background price ticks
  useEffect(() => {
    let flashTimer: ReturnType<typeof setTimeout> | null = null;
    const handleUpdate = (e: any) => {
      const list: StockAsset[] = e?.detail;
      if (Array.isArray(list)) {
        const found = list.find(s => s.symbol.toUpperCase() === currentStock.symbol.toUpperCase());
        if (found) {
          if (found.priceUsd !== prevPriceRef.current) {
            setPriceFlash(found.priceUsd > prevPriceRef.current ? 'up' : 'down');
            prevPriceRef.current = found.priceUsd;
            if (flashTimer) clearTimeout(flashTimer);
            flashTimer = setTimeout(() => setPriceFlash(null), 850);
          }
          setCurrentStock(found);
          setLastSyncedAt(new Date());
        }
      }
    };
    window.addEventListener('stocks-updated', handleUpdate);
    return () => {
      window.removeEventListener('stocks-updated', handleUpdate);
      if (flashTimer) clearTimeout(flashTimer);
    };
  }, [currentStock.symbol]);

  const handleManualRefresh = async () => {
    if (isRefreshingQuote) return;
    NativeBridge.hapticFeedback('light');
    setIsRefreshingQuote(true);
    try {
      await syncStocksFromMarketApi(true);
      setLastSyncedAt(new Date());
    } finally {
      setIsRefreshingQuote(false);
    }
  };

  if (!isOpen) return null;

  const isIdxStock = currentStock.region === 'indonesia' || currentStock.exchange === 'IDX';
  const selectedCurrency = (settings?.currency || 'USD').toUpperCase().trim();
  const rateIdr = qrisConfig?.exchangeRateIdrPerUsd || getStockMarketUsdIdrRate() || 16250;
  const livePerpsMarkPrice =
    primaryOpenStockPos && primaryOpenStockPos.markPrice > 0
      ? primaryOpenStockPos.markPrice
      : (previewPerpsMark > 0 ? previewPerpsMark : currentStock.priceUsd);
  // Single authoritative price aligned with selected market mode (Futures 24x7 Perps vs Spot Saham)
  const activeDisplayPriceUsd = tradeMode === 'perps' ? livePerpsMarkPrice : currentStock.priceUsd;
  const effectivePriceUsd = activeDisplayPriceUsd;
  const computedIdr = activeDisplayPriceUsd * rateIdr;
  const idrPrice = computedIdr.toLocaleString('id-ID', { maximumFractionDigits: computedIdr >= 100 ? 0 : 2 });
  const isPositive = currentStock.change24h >= 0;
  const rawChangeUsd = Math.abs(currentStock.changeUsd) > 0
    ? currentStock.changeUsd
    : effectivePriceUsd * (currentStock.change24h / 100);
  const absChangeFormatted = formatCurrency(Math.abs(rawChangeUsd), { rateIdr });

  const formatDualPrimary = (usdVal: number) => {
    if (selectedCurrency === 'IDR') {
      const idrVal = isIdxStock && usdVal === currentStock.priceUsd && currentStock.priceIdr
        ? currentStock.priceIdr
        : usdVal * rateIdr;
      const formatted = idrVal >= 100
        ? Math.round(idrVal).toLocaleString('id-ID')
        : idrVal.toLocaleString('id-ID', { maximumFractionDigits: 2 });
      return `Rp${formatted}`;
    }
    return formatCurrency(usdVal, { rateIdr });
  };

  const formatDualSecondary = (usdVal: number) => {
    if (selectedCurrency === 'IDR') {
      return `$${formatStockUsd(usdVal)}`;
    }
    const idrVal = isIdxStock && usdVal === currentStock.priceUsd && currentStock.priceIdr
      ? currentStock.priceIdr
      : Math.max(1, Math.round(usdVal * rateIdr));
    return `Rp${Math.round(idrVal).toLocaleString('id-ID')}`;
  };

  const displayTurnover = Number.isFinite(currentStock.volumeRawUsd) && currentStock.volumeRawUsd > 0
    ? formatCompactCurrencyValue(currentStock.volumeRawUsd, selectedCurrency, { rateIdr })
    : currentStock.volume24h;
  const displayTurnoverSecondary = selectedCurrency === 'IDR'
    ? `≈ ${formatCompactCurrencyValue(currentStock.volumeRawUsd || 0, 'USD', { rateIdr })}`
    : `≈ Rp${Math.round(((currentStock.volumeRawUsd || 0) * rateIdr) / 1_000_000_000).toLocaleString('id-ID')} M`;

  const range24hPct = currentStock.high24h > currentStock.low24h
    ? Math.max(2, Math.min(98, ((currentStock.priceUsd - currentStock.low24h) / (currentStock.high24h - currentStock.low24h)) * 100))
    : 50;
  const range52wPct = currentStock.week52High > currentStock.week52Low
    ? Math.max(2, Math.min(98, ((currentStock.priceUsd - currentStock.week52Low) / (currentStock.week52High - currentStock.week52Low)) * 100))
    : 50;
  const syncedTimeStr = lastSyncedAt.toTimeString().slice(0, 8);

  const effLeverage = tradeMode === 'perps' ? Math.min(leverage, stockAdminCfg.maxLeverage || 50) : 1;
  const rawStockFeePct = Number(stockAdminCfg.tradingFeePercent);
  const safeStockFeePct = Number.isFinite(rawStockFeePct) && rawStockFeePct >= 0 && rawStockFeePct <= 0.5 ? rawStockFeePct : 0.08;
  const effFeeRate = safeStockFeePct / 100;
  const feeMultiplier = 1 + Math.min(0.15, effLeverage * effFeeRate);
  const parsedInputAmount = parseFloat(tradeAmountUsd || '0');
  const safeInputAmount = Number.isFinite(parsedInputAmount) && parsedInputAmount > 0 ? parsedInputAmount : 0;
  const orderMarginUsd = fundingMode === 'IDR' ? safeInputAmount / rateIdr : safeInputAmount;
  const orderNotionalUsd = orderMarginUsd * effLeverage;
  const orderFeeUsd = Number(Math.min(orderNotionalUsd * effFeeRate, orderMarginUsd * 0.15).toFixed(4));
  const orderTotalUsd = orderMarginUsd + orderFeeUsd;
  const orderFeeIdr = Math.round(orderFeeUsd * rateIdr);
  const orderNotionalIdr = Math.round(orderNotionalUsd * rateIdr);

  const switchFundingMode = (nextMode: 'IDR' | 'ALL_NETWORKS') => {
    if (nextMode === fundingMode) return;
    NativeBridge.hapticFeedback('selection');
    setFundingMode(nextMode);
    if (nextMode === 'IDR') {
      const est = safeInputAmount > 0 ? Math.max(10000, Math.round(safeInputAmount * rateIdr)) : 100000;
      setTradeAmountUsd(String(est));
    } else {
      const est = safeInputAmount >= 1000 ? Math.max(1, Number((safeInputAmount / rateIdr).toFixed(2))) : (safeInputAmount > 0 ? safeInputAmount : 50);
      setTradeAmountUsd(String(est));
    }
  };

  const handleToggleFav = () => {
    NativeBridge.hapticFeedback('medium');
    const next = toggleStockFavorite(currentStock.symbol);
    setIsFav(next);
    showToast({
      type: 'info',
      title: next ? (isId ? 'Ditambahkan ke Favorit' : 'Added to Favorites') : (isId ? 'Dihapus dari Favorit' : 'Removed from Favorites'),
      message: `${currentStock.symbol} ${next ? (isId ? 'kini ada di daftar pantau Anda' : 'is now on your watchlist') : ''}`
    });
  };

  const handleOpenTradeDrawer = (side: 'buy' | 'sell') => {
    NativeBridge.hapticFeedback('medium');
    setTradeSide(side);
    // Shorting automatically switches to Futures 24x7 Perps market mode
    if (side === 'sell' && tradeMode !== 'perps') {
      setTradeMode('perps');
    }
    // Smart default: pick whichever balance source actually has funds if current is empty
    if (fundingMode === 'IDR' && idrWalletBalance <= 0 && allNetworkOnChainAssets.totalUsd > 0) {
      setFundingMode('ALL_NETWORKS');
      setTradeAmountUsd(String(Math.max(1, Math.min(50, Math.floor((allNetworkOnChainAssets.totalUsd / feeMultiplier) * 100) / 100))));
    } else if (fundingMode === 'ALL_NETWORKS' && allNetworkOnChainAssets.totalUsd <= 0 && idrWalletBalance > 0) {
      setFundingMode('IDR');
      setTradeAmountUsd(String(Math.min(100000, Math.floor(idrWalletBalance / feeMultiplier))));
    }
    setIsTradeDrawerOpen(true);
  };

  const handleCloseActivePosition = async (posId: string, closeMarkPrice?: number) => {
    if (closingPosId) return;
    setClosingPosId(posId);
    NativeBridge.hapticFeedback('medium');
    try {
      const safeClosePrice = closeMarkPrice && Number.isFinite(closeMarkPrice) && closeMarkPrice > 0
        ? closeMarkPrice
        : activeDisplayPriceUsd;
      // Explicitly pass forceLiquidation = false so manual close never triggers phantom liquidation
      const result = await closeFuturesPosition(posId, safeClosePrice, false);
      if (result?.position) {
        setPnlBannerState({ position: result.position, isPreview: false });
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Menutup Posisi' : 'Close Failed',
        message: err?.message || String(err)
      });
    } finally {
      setClosingPosId(null);
    }
  };

  const handleOpenEditTpSl = (pos: FuturesPosition) => {
    NativeBridge.hapticFeedback('light');
    setEditingTpSlPos(pos);
    setEditTpInput(pos.takeProfitPrice && pos.takeProfitPrice > 0 ? String(pos.takeProfitPrice) : '');
    setEditSlInput(pos.stopLossPrice && pos.stopLossPrice > 0 ? String(pos.stopLossPrice) : '');
  };

  const handleSaveEditTpSl = async () => {
    if (!editingTpSlPos) return;
    const entry = editingTpSlPos.entryPrice;
    const isLong = editingTpSlPos.side === 'long';
    const parsedTp = editTpInput.trim() ? parseFloat(editTpInput) : undefined;
    const parsedSl = editSlInput.trim() ? parseFloat(editSlInput) : undefined;

    if (parsedTp !== undefined) {
      if (!Number.isFinite(parsedTp) || parsedTp <= 0) {
        showToast({ type: 'error', title: isId ? 'TP Tidak Valid' : 'Invalid TP', message: isId ? 'Masukkan harga Take Profit yang valid.' : 'Enter a valid Take Profit price.' });
        return;
      }
      if ((isLong && parsedTp <= entry) || (!isLong && parsedTp >= entry)) {
        showToast({
          type: 'error',
          title: isId ? 'Arah Take Profit Salah' : 'Invalid TP Direction',
          message: isLong
            ? (isId ? `Untuk LONG, TP harus di atas harga entry ($${formatStockUsd(entry)}).` : `For LONG, TP must be above entry ($${formatStockUsd(entry)}).`)
            : (isId ? `Untuk SHORT, TP harus di bawah harga entry ($${formatStockUsd(entry)}).` : `For SHORT, TP must be below entry ($${formatStockUsd(entry)}).`)
        });
        return;
      }
    }

    if (parsedSl !== undefined) {
      if (!Number.isFinite(parsedSl) || parsedSl <= 0) {
        showToast({ type: 'error', title: isId ? 'SL Tidak Valid' : 'Invalid SL', message: isId ? 'Masukkan harga Stop Loss yang valid.' : 'Enter a valid Stop Loss price.' });
        return;
      }
      if ((isLong && parsedSl >= entry) || (!isLong && parsedSl <= entry)) {
        showToast({
          type: 'error',
          title: isId ? 'Arah Stop Loss Salah' : 'Invalid SL Direction',
          message: isLong
            ? (isId ? `Untuk LONG, SL harus di bawah harga entry ($${formatStockUsd(entry)}).` : `For LONG, SL must be below entry ($${formatStockUsd(entry)}).`)
            : (isId ? `Untuk SHORT, SL harus di atas harga entry ($${formatStockUsd(entry)}).` : `For SHORT, SL must be above entry ($${formatStockUsd(entry)}).`)
        });
        return;
      }
    }

    setIsSavingTpSl(true);
    try {
      await updatePositionTpSl(editingTpSlPos.id, parsedTp, parsedSl);
      NativeBridge.hapticFeedback('success');
      setEditingTpSlPos(null);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Menyimpan TP/SL' : 'Failed to Save TP/SL',
        message: err?.message || String(err)
      });
    } finally {
      setIsSavingTpSl(false);
    }
  };

  const handleExecuteTrade = async () => {
    const amountNum = parseFloat(tradeAmountUsd);
    if (isNaN(amountNum) || amountNum <= 0) {
      showToast({ type: 'error', title: isId ? 'Jumlah Tidak Valid' : 'Invalid Amount', message: isId ? 'Masukkan nominal transaksi yang valid.' : 'Please enter a valid amount.' });
      return;
    }

    if (fundingMode === 'IDR') {
      const requiredIdr = Math.round(amountNum * feeMultiplier);
      if (idrWalletBalance < requiredIdr) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo Rupiah Tidak Cukup' : 'Insufficient IDR Balance',
          message: isId
            ? `Saldo IDR Anda (Rp ${Math.round(idrWalletBalance).toLocaleString('id-ID')}) tidak mencukupi. Dibutuhkan Rp ${requiredIdr.toLocaleString('id-ID')} (termasuk biaya trading).`
            : `Your IDR balance (Rp ${Math.round(idrWalletBalance).toLocaleString('id-ID')}) is insufficient. Required: Rp ${requiredIdr.toLocaleString('id-ID')}.`
        });
        return;
      }
    } else {
      const requiredUsd = amountNum * feeMultiplier;
      if (allNetworkOnChainAssets.totalUsd + 1e-6 < requiredUsd) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo On-Chain Tidak Cukup' : 'Insufficient On-Chain Balance',
          message: isId
            ? `Saldo on-chain All Network ($${allNetworkOnChainAssets.totalUsd.toFixed(2)}) tidak mencukupi. Dibutuhkan $${requiredUsd.toFixed(2)} USD (termasuk biaya trading).`
            : `Your All Network on-chain balance ($${allNetworkOnChainAssets.totalUsd.toFixed(2)}) is insufficient. Required: $${requiredUsd.toFixed(2)} USD.`
        });
        return;
      }
    }

    const marginUsdFinal = fundingMode === 'IDR' ? amountNum / rateIdr : amountNum;
    const entryRef = tradeMode === 'perps' ? livePerpsMarkPrice : currentStock.priceUsd;
    const isLongSide = tradeSide === 'buy';
    let parsedTp: number | undefined = undefined;
    let parsedSl: number | undefined = undefined;

    if (enableOrderTpSl) {
      if (orderTpInput.trim()) {
        const tpVal = parseFloat(orderTpInput);
        if (!Number.isFinite(tpVal) || tpVal <= 0 || (isLongSide && tpVal <= entryRef) || (!isLongSide && tpVal >= entryRef)) {
          showToast({
            type: 'error',
            title: isId ? 'Take Profit Tidak Valid' : 'Invalid Take Profit',
            message: isLongSide
              ? (isId ? `Untuk LONG, TP harus lebih tinggi dari $${formatStockUsd(entryRef)}.` : `For LONG, TP must be above $${formatStockUsd(entryRef)}.`)
              : (isId ? `Untuk SHORT, TP harus lebih rendah dari $${formatStockUsd(entryRef)}.` : `For SHORT, TP must be below $${formatStockUsd(entryRef)}.`)
          });
          return;
        }
        parsedTp = tpVal;
      }
      if (orderSlInput.trim()) {
        const slVal = parseFloat(orderSlInput);
        if (!Number.isFinite(slVal) || slVal <= 0 || (isLongSide && slVal >= entryRef) || (!isLongSide && slVal <= entryRef)) {
          showToast({
            type: 'error',
            title: isId ? 'Stop Loss Tidak Valid' : 'Invalid Stop Loss',
            message: isLongSide
              ? (isId ? `Untuk LONG, SL harus lebih rendah dari $${formatStockUsd(entryRef)}.` : `For LONG, SL must be below $${formatStockUsd(entryRef)}.`)
              : (isId ? `Untuk SHORT, SL harus lebih tinggi dari $${formatStockUsd(entryRef)}.` : `For SHORT, SL must be above $${formatStockUsd(entryRef)}.`)
          });
          return;
        }
        parsedSl = slVal;
      }
    }

    setIsSubmittingTrade(true);
    NativeBridge.hapticFeedback('medium');

    try {
      await openFuturesPosition({
        symbol: `${currentStock.symbol}/USDT`,
        baseSymbol: currentStock.symbol,
        side: isLongSide ? 'long' : 'short',
        leverage: effLeverage,
        marginUsd: marginUsdFinal,
        collateralSymbol: fundingMode === 'IDR' ? 'IDR' : 'USDT',
        fundingMode,
        customEntryPrice: entryRef,
        takeProfitPrice: parsedTp,
        stopLossPrice: parsedSl,
        customTradingFeePercent: stockAdminCfg.tradingFeePercent,
        customMaxLeverage: stockAdminCfg.maxLeverage
      });

      NativeBridge.hapticFeedback('success');
      setOrderTpInput('');
      setOrderSlInput('');
      setIsTradeDrawerOpen(false);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengeksekusi Order' : 'Order Execution Failed',
        message: err?.message || String(err)
      });
    } finally {
      setIsSubmittingTrade(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#070b12] text-white flex flex-col justify-between overflow-y-auto select-none animate-fade-in custom-scrollbar">
      <div className="max-w-md mx-auto w-full pb-24">
        {/* 1. TOP HEADER (Back, Logo, Symbol ▾, Favorite, Share) */}
        <div className="sticky top-0 z-20 bg-[#070b12] px-4 py-3 flex items-center justify-between border-b border-[#141d2a]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              className="p-1.5 -ml-1.5 rounded-full hover:bg-neutral-800 text-slate-300 hover:text-white transition-colors"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <StockLogo symbol={currentStock.symbol} logoUrl={currentStock.logoUrl} size={30} />

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsStockDropdownOpen(!isStockDropdownOpen)}
                className="flex items-center gap-1 font-bold text-sm text-white hover:text-[#00f0ff] transition-colors"
              >
                <span>{currentStock.symbol}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
                {currentStock.name}
              </div>

              {/* Stock Switcher Dropdown */}
              {isStockDropdownOpen && (() => {
                const usdIdr = getStockMarketUsdIdrRate();
                const globalStocks = allStocks.filter(s => s.region !== 'indonesia');
                const indoStocks = allStocks.filter(s => s.region === 'indonesia');

                const renderSwitcherItem = (s: StockAsset, isIndo: boolean) => {
                  const idrPrice = s.priceIdr || Math.round(s.priceUsd * usdIdr);
                  return (
                    <button
                      key={s.symbol}
                      type="button"
                      onClick={() => {
                        setCurrentStock(s);
                        setIsFav(isStockFavorite(s.symbol));
                        setIsStockDropdownOpen(false);
                        onSelectOtherStock?.(s);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between transition-all ${
                        s.symbol === currentStock.symbol ? 'bg-[#1a2536] text-[#00f0ff]' : 'hover:bg-[#151e2b] text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <StockLogo symbol={s.symbol} logoUrl={s.logoUrl} size={20} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold flex items-center gap-1">
                            <span>{s.symbol}</span>
                            {isIndo && <span className="text-[9px] font-mono text-slate-400">IDX</span>}
                          </div>
                          <div className="text-[9px] text-slate-400 truncate max-w-[96px]">{s.name}</div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs font-semibold shrink-0 tabular-nums">
                        {isIndo ? `Rp${idrPrice.toLocaleString('id-ID')}` : `$${formatStockUsd(s.priceUsd)}`}
                      </div>
                    </button>
                  );
                };

                return (
                  <div className="absolute left-0 top-full mt-1.5 w-64 bg-[#0d1420] border border-[#1f2d40] rounded-2xl p-1.5 shadow-2xl z-30 max-h-72 overflow-y-auto custom-scrollbar space-y-2">
                    {globalStocks.length > 0 && (
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 px-2.5 py-1 uppercase tracking-wider border-b border-[#182230] mb-1">
                          {isId ? 'Saham Global (USD)' : 'Global Stocks (USD)'}
                        </div>
                        <div className="space-y-0.5">
                          {globalStocks.map(s => renderSwitcherItem(s, false))}
                        </div>
                      </div>
                    )}

                    {indoStocks.length > 0 && (
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 px-2.5 py-1 uppercase tracking-wider border-b border-[#182230] mb-1">
                          {isId ? 'Saham Indonesia (IDX)' : 'Indonesia Stocks (IDX)'}
                        </div>
                        <div className="space-y-0.5">
                          {indoStocks.map(s => renderSwitcherItem(s, true))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-slate-300">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setIsPriceAlertOpen(true);
              }}
              className="relative p-2 rounded-full hover:bg-neutral-800 text-slate-300 hover:text-[#00f0ff] transition-colors"
              title={isId ? 'Pasang Peringatan Harga Saham' : 'Set Stock Price Alert'}
            >
              <BellRing className={`w-5 h-5 ${stockAlertCount > 0 ? 'text-[#00f0ff]' : ''}`} />
              {stockAlertCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-0.5 bg-[#00f0ff] text-black text-[9px] font-black rounded-full flex items-center justify-center">
                  {stockAlertCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={handleToggleFav}
              className={`p-2 rounded-full hover:bg-neutral-800 transition-colors ${
                isFav ? 'text-amber-400' : 'text-slate-400 hover:text-white'
              }`}
              title="Favorit"
            >
              <Star className="w-5 h-5" fill={isFav ? '#f59e0b' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => {
                NativeBridge.copyToClipboard(getPublicShareCurrentUrl());
                showToast({ type: 'info', title: isId ? 'Tautan Disalin' : 'Link Copied', message: `${currentStock.symbol} link copied.` });
              }}
              className="p-2 rounded-full hover:bg-neutral-800 text-slate-400 hover:text-white transition-colors"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. BIG PRICE & DAILY CHANGE SECTION */}
        <div className="px-4 pt-4 pb-2 space-y-1.5">
          <div className="flex items-baseline justify-between flex-wrap gap-2">
            <div>
              <div
                className={`text-3xl sm:text-4xl font-extrabold font-mono tracking-tight flex items-center gap-2 transition-colors duration-300 ${
                  priceFlash === 'up'
                    ? 'text-[#00d182]'
                    : priceFlash === 'down'
                      ? 'text-[#ff3b69]'
                      : 'text-white'
                }`}
              >
                <span>
                  {formatDualPrimary(effectivePriceUsd)}
                </span>
              </div>
              <div className="text-xs font-mono text-slate-400 mt-0.5 flex items-center gap-2">
                <span>
                  {isIdxStock
                    ? `${formatDualSecondary(effectivePriceUsd)} · IDX`
                    : formatDualSecondary(effectivePriceUsd)}
                </span>
                <span className={`font-bold ${isPositive ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
                  {`${rawChangeUsd >= 0 ? '+' : '-'}${absChangeFormatted} (${isPositive ? '+' : ''}${currentStock.change24h.toFixed(2)}%)`}
                </span>
              </div>
            </div>

            {/* Session / Market Mode Badge */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-mono ${
              tradeMode === 'perps'
                ? 'bg-[#0c202a] border-[#00f0ff]/40 text-cyan-300'
                : 'bg-[#0c211b] border-[#00d182]/40 text-emerald-300'
            }`}>
              <span className={`w-2 h-2 rounded-full ${tradeMode === 'perps' ? 'bg-[#00f0ff] animate-pulse' : 'bg-[#00d182]'}`} />
              <span>
                {tradeMode === 'perps'
                  ? (isId ? 'Perps 24x7 · Live Mark' : 'Perps 24x7 · Live Mark')
                  : isIdxStock
                    ? (isId ? 'IDX · Harga Spot' : 'IDX · Spot Price')
                    : (isId ? 'Spot Bursa' : 'Spot Exchange')}
              </span>
            </div>
          </div>

          {/* Market Mode Switcher: Futures 24x7 Perps vs Spot Saham (Auto-syncs Header, Chart & Order) */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#101824] rounded-2xl border border-[#1d2c40] mt-1">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('selection');
                setTradeMode('perps');
              }}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                tradeMode === 'perps'
                  ? 'bg-[#00f0ff] text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>Futures 24x7 Perps</span>
            </button>
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('selection');
                setTradeMode('spot');
              }}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                tradeMode === 'spot'
                  ? 'bg-[#00d182] text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3 h-3" />
              <span>{isId ? 'Spot Saham' : 'Spot Stocks'}</span>
            </button>
          </div>

          {/* Daily High, Low & Volume Ribbon */}
          <div className="grid grid-cols-3 gap-2 pt-2 text-xs font-mono border-t border-[#141d2a]/80">
            <div>
              <div className="text-[10px] text-slate-400">{isId ? 'Tertinggi harian' : '24h High'}</div>
              <div className="font-bold text-slate-200">{formatDualPrimary(currentStock.high24h)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">{isId ? 'Terendah hari ini' : '24h Low'}</div>
              <div className="font-bold text-slate-200">{formatDualPrimary(currentStock.low24h)}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">{isId ? 'Perputaran' : 'Turnover'}</div>
              <div className="font-bold text-slate-200">{displayTurnover}</div>
            </div>
          </div>
        </div>

        {/* 3. TIMEFRAME SELECTOR RIBBON */}
        <div className="flex items-center justify-between px-4 py-1.5 border-b border-[#141d2a] text-xs font-mono">
          <div className="flex items-center gap-1.5">
            {([
              { key: '15m' as ChartTimeframe, id: '15m', en: '15m' },
              { key: '1H' as ChartTimeframe, id: '1j', en: '1h' },
              { key: '4H' as ChartTimeframe, id: '4j', en: '4h' },
              { key: '1D' as ChartTimeframe, id: '1H', en: '1D' },
              { key: '1W' as ChartTimeframe, id: '1M', en: '1W' }
            ]).map(item => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setChartTimeframe(item.key);
                }}
                className={`px-2.5 py-1 rounded-xl font-bold transition-all ${
                  chartTimeframe === item.key
                    ? 'bg-[#182333] text-[#00f0ff] border border-[#23354d] shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? item.id : item.en}
              </button>
            ))}
            {(() => {
              const quickKeys = ['15m', '1H', '4H', '1D', '1W'];
              const isCustomActive = !quickKeys.includes(String(chartTimeframe));
              const customLabel = isCustomActive
                ? (String(chartTimeframe) === '1s' || String(chartTimeframe) === '1d' ? (isId ? '1d' : '1s')
                  : String(chartTimeframe) === '5s' || String(chartTimeframe) === '5d' ? (isId ? '5d' : '5s')
                  : String(chartTimeframe) === '15s' || String(chartTimeframe) === '15d' ? (isId ? '15d' : '15s')
                  : String(chartTimeframe) === '2H' || String(chartTimeframe) === '2h' || String(chartTimeframe) === '2j' ? (isId ? '2j' : '2h')
                  : String(chartTimeframe) === '6H' || String(chartTimeframe) === '6h' || String(chartTimeframe) === '6j' ? (isId ? '6j' : '6h')
                  : String(chartTimeframe) === '8H' || String(chartTimeframe) === '8h' || String(chartTimeframe) === '8j' ? (isId ? '8j' : '8h')
                  : String(chartTimeframe) === '12H' || String(chartTimeframe) === '12h' || String(chartTimeframe) === '12j' ? (isId ? '12j' : '12h')
                  : String(chartTimeframe) === '3D' || String(chartTimeframe) === '3d' || String(chartTimeframe) === '3H' ? (isId ? '3H' : '3D')
                  : String(chartTimeframe))
                : (isId ? 'Lainnya' : 'More');
              return (
                <button
                  type="button"
                  onClick={() => setIsTimeframeModalOpen(true)}
                  className={`px-2 py-1 rounded-xl flex items-center gap-0.5 text-xs font-bold transition-all ${
                    isCustomActive
                      ? 'bg-[#182333] text-[#00f0ff] border border-[#23354d] shadow-sm'
                      : 'text-slate-400 hover:text-white font-medium'
                  }`}
                >
                  <span>{customLabel}</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
              );
            })()}
          </div>

          <div className="flex items-center gap-1 text-slate-400">
            <button
              type="button"
              onClick={() => setChartType(chartType === 'candle' ? 'line' : 'candle')}
              className="p-1.5 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
              title={isId ? 'Ganti Tipe Grafik' : 'Switch Chart Type'}
            >
              {chartType === 'candle' ? <BarChart2 className="w-4 h-4 text-[#00f0ff]" /> : <LineChartIcon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setIsTimeframeModalOpen(true)}
              className="p-1.5 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
              title={isId ? 'Pengaturan Waktu' : 'Timeframe Settings'}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4. REAL-TIME CANDLESTICK / LINE CHART (Auto-switches between Futures 24x7 Mark vs Spot Exchange Price) */}
        <div className="px-2 py-1">
          <PriceChart
            key={`stock-chart-${currentStock.symbol}`}
            marketType="stock"
            marketMode={tradeMode}
            quoteSource={tradeMode === 'perps' ? 'auto' : 'yahoo'}
            symbol={currentStock.symbol}
            currentPrice={activeDisplayPriceUsd}
            change24h={currentStock.change24h}
            height={270}
            timeframe={chartTimeframe}
            chartType={chartType}
            showControls={false}
            showIndicators={true}
            compact={true}
            volume24hUsd={currentStock.volumeRawUsd}
            isPumpToken={false}
            futuresLiquidationPrice={tradeMode === 'perps' ? (primaryOpenStockPos?.liquidationPrice ?? null) : null}
          />
        </div>

        {/* 5. REALTIME ORDER BOOK & RINGKASAN DATA DRAWER */}
        <div className="mt-3 px-4 py-4 bg-[#0d1420] border-t border-[#19273c] rounded-t-3xl space-y-5 shadow-2xl">
          {/* Drawer Handle */}
          <div className="w-10 h-1 bg-neutral-700 rounded-full mx-auto -mt-1" />

          {/* Drawer Live Status Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold text-white tracking-tight">
                  {isId ? 'Ringkasan data & Order Book' : 'Realtime Market & Order Book'}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#00d182]/15 border border-[#00d182]/30 text-[10px] font-black font-mono text-[#00d182]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00d182] animate-pulse" />
                  LIVE
                </span>
              </div>
              <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                {isIdxStock ? (isId ? 'IDX / Bursa Efek Indonesia' : 'IDX / Indonesia Stock Exchange') : `${currentStock.exchange || 'NASDAQ / NYSE'} · Global`} · Sync {syncedTimeStr}
              </p>
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshingQuote}
              className="p-2 rounded-xl bg-[#131d2d] hover:bg-[#1a283d] border border-[#22324a] text-slate-300 hover:text-[#00f0ff] transition-colors cursor-pointer"
              title={isId ? 'Sinkronkan Harga Realtime' : 'Sync Realtime Quote'}
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshingQuote ? 'animate-spin text-[#00f0ff]' : ''}`} />
            </button>
          </div>

          {/* 5A. REALTIME ORDER BOOK & RUNNING TRADE (IDX & GLOBAL) */}
          <StockOrderBook
            stock={currentStock}
            usdIdrRate={rateIdr}
            isId={isId}
            onSelectPrice={(_, side) => {
              setTradeSide(side);
              setIsTradeDrawerOpen(true);
            }}
          />

          {/* 5B. SECTION: PASAR (REALTIME) */}
          <div className="space-y-3 pt-2 border-t border-[#182638]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#00f0ff]" />
                <h4 className="text-sm font-extrabold text-white font-sans">
                  {isId ? 'Pasar (Realtime)' : 'Market (Realtime)'}
                </h4>
              </div>
              <span className="text-[10px] font-mono text-slate-400 bg-[#111a28] border border-[#1d2c42] px-2 py-0.5 rounded-lg">
                1 USD = Rp{rateIdr.toLocaleString('id-ID')}
              </span>
            </div>

            {/* Visual Intraday 24h Range & 52-Week Range Progress Bars */}
            <div className="grid grid-cols-1 gap-2.5">
              {/* 24h Range */}
              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400 font-sans font-semibold">
                    {isId ? 'Rentang Harga Harian (24j)' : '24h Price Range'}
                  </span>
                  <span className="text-[#00f0ff] font-bold">{range24hPct.toFixed(0)}%</span>
                </div>
                <div className="relative h-2 bg-[#1a2537] rounded-full overflow-visible">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#ff3b69] via-amber-400 to-[#00d182]"
                    style={{ width: `${range24hPct}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#00f0ff] shadow-[0_0_8px_rgba(0,240,255,0.8)] transition-all duration-500"
                    style={{ left: `${range24hPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                  <span>L: {formatDualPrimary(currentStock.low24h)}</span>
                  <span className="text-slate-500">Now: {formatDualPrimary(currentStock.priceUsd)}</span>
                  <span>H: {formatDualPrimary(currentStock.high24h)}</span>
                </div>
              </div>

              {/* 52-Week Range */}
              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400 font-sans font-semibold">
                    {isId ? 'Rentang 52 Minggu' : '52-Week Range'}
                  </span>
                  <span className="text-emerald-400 font-bold">{range52wPct.toFixed(0)}%</span>
                </div>
                <div className="relative h-2 bg-[#1a2537] rounded-full overflow-visible">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 via-sky-400 to-emerald-400"
                    style={{ width: `${range52wPct}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#00d182] shadow-[0_0_8px_rgba(0,209,130,0.8)] transition-all duration-500"
                    style={{ left: `${range52wPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                  <span>52W L: {formatDualPrimary(currentStock.week52Low)}</span>
                  <span>52W H: {formatDualPrimary(currentStock.week52High)}</span>
                </div>
              </div>
            </div>

            {/* Market KPI Grid */}
            <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">{isId ? 'Tertinggi harian' : '24h High'}</div>
                <div className="text-sm font-extrabold text-[#00d182] mt-0.5">{formatDualPrimary(currentStock.high24h)}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{formatDualSecondary(currentStock.high24h)}</div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">{isId ? 'Terendah hari ini' : '24h Low'}</div>
                <div className="text-sm font-extrabold text-[#ff3b69] mt-0.5">{formatDualPrimary(currentStock.low24h)}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{formatDualSecondary(currentStock.low24h)}</div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">{isId ? 'Perputaran 24j' : '24h Turnover'}</div>
                <div className="text-sm font-extrabold text-white mt-0.5">{displayTurnover}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {displayTurnoverSecondary}
                </div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">{isId ? 'Bursa & Sesi' : 'Exchange & Session'}</div>
                <div className="text-sm font-extrabold text-[#00f0ff] mt-0.5">
                  {currentStock.exchange || (isIdxStock ? 'IDX (BEI)' : 'US Market')}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {isIdxStock ? (isId ? 'Saham Indonesia · 100 Lbr/Lot' : 'Indonesia · 100 Shs/Lot') : (isId ? 'Saham Global · Fraksional' : 'Global · Fractional')}
                </div>
              </div>
            </div>
          </div>

          {/* 5C. SECTION: FUNDAMENTAL */}
          <div className="space-y-3 pt-3 border-t border-[#182638]">
            <h4 className="text-sm font-extrabold text-white font-sans">
              {isId ? 'Fundamental' : 'Fundamentals'}
            </h4>

            <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans flex items-center justify-between">
                  <span>{isId ? 'Kap. pasar' : 'Market Cap'}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00d182] animate-pulse" />
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {(() => {
                    const sRaw = String(currentStock.sharesOutstanding || '').toUpperCase();
                    const m = sRaw.replace(/,/g, '').match(/([0-9]+(\.[0-9]+)?)\s*([TBMK])?/);
                    let sharesNum = 0;
                    if (m) {
                      sharesNum = parseFloat(m[1]);
                      if (m[3] === 'T') sharesNum *= 1e12;
                      else if (m[3] === 'B') sharesNum *= 1e9;
                      else if (m[3] === 'M') sharesNum *= 1e6;
                      else if (m[3] === 'K') sharesNum *= 1e3;
                    }
                    const liveMcapUsd = sharesNum > 0 && currentStock.priceUsd > 0 ? sharesNum * currentStock.priceUsd : 0;
                    if (liveMcapUsd > 0) {
                      if (isIdxStock) {
                        const mcapIdr = liveMcapUsd * rateIdr;
                        return mcapIdr >= 1e12
                          ? `Rp${(mcapIdr / 1e12).toFixed(2)} T`
                          : `Rp${(mcapIdr / 1e9).toFixed(1)} M`;
                      }
                      if (liveMcapUsd >= 1e12) return `$${(liveMcapUsd / 1e12).toFixed(2)}T`;
                      if (liveMcapUsd >= 1e9) return `$${(liveMcapUsd / 1e9).toFixed(2)}B`;
                      return `$${(liveMcapUsd / 1e6).toFixed(1)}M`;
                    }
                    return currentStock.marketCap;
                  })()}
                </div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">{isId ? 'Saham yang beredar' : 'Shares Outstanding'}</div>
                <div className="text-sm font-extrabold text-white mt-0.5">{currentStock.sharesOutstanding}</div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">{isId ? 'Rasio P/E (TTM)' : 'P/E Ratio (TTM)'}</div>
                <div className="text-sm font-extrabold text-amber-300 mt-0.5">{currentStock.peRatio ? currentStock.peRatio.toFixed(2) : '—'}</div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">EPS (TTM)</div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {currentStock.eps
                    ? (isIdxStock
                        ? `Rp${Math.round(currentStock.eps * rateIdr).toLocaleString('id-ID')}`
                        : `$${currentStock.eps.toFixed(currentStock.eps < 0.1 ? 3 : 2)}`)
                    : '—'}
                </div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">{isId ? 'Hasil Dividen' : 'Dividend Yield'}</div>
                <div className="text-sm font-extrabold text-[#00d182] mt-0.5">{currentStock.dividendYield || '0.00%'}</div>
              </div>

              <div className="p-3 bg-[#111a28] border border-[#1c2a3f] rounded-2xl">
                <div className="text-[10px] text-slate-400 font-sans">Beta (5Y)</div>
                <div className="text-sm font-extrabold text-cyan-300 mt-0.5">{currentStock.beta ? currentStock.beta.toFixed(2) : '1.00'}</div>
              </div>
            </div>
          </div>
          {/* Active Positions Strip for This Stock */}
          {activeStockPositions.length > 0 && (
            <div className="mt-4 p-3 bg-[#0d1522] border border-[#1d2d44] rounded-2xl space-y-2.5">
              <div className="text-[11px] font-bold text-cyan-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#00d182] animate-pulse" />
                  <span>{isId ? `Posisi Aktif ${currentStock.symbol}` : `Active ${currentStock.symbol} Positions`}</span>
                </span>
                <span className="font-mono text-slate-400">{activeStockPositions.length}</span>
              </div>
              <div className="space-y-2">
                {activeStockPositions.map(pos => {
                  const liveMarkPrice = pos.markPrice > 0 ? pos.markPrice : currentStock.priceUsd;
                  const diff = pos.side === 'long' ? liveMarkPrice - pos.entryPrice : pos.entryPrice - liveMarkPrice;
                  const contractQty = pos.contractQuantity > 0
                    ? pos.contractQuantity
                    : (pos.entryPrice > 0 ? (pos.marginUsd * pos.leverage) / pos.entryPrice : 0);
                  const pnlUsd = diff * contractQty;
                  const pnlPct = pos.marginUsd > 0 ? (pnlUsd / pos.marginUsd) * 100 : 0;
                  const isPosIdr = pos.fundingMode === 'IDR' || (pos.collateralTokenSymbol || '').toUpperCase() === 'IDR';
                  const isProfit = pnlUsd >= 0;
                  const fmtPrice = (p: number) => {
                    if (!Number.isFinite(p) || p <= 0) return '—';
                    if (isIdxStock) {
                      return `Rp ${Math.round(p * rateIdr).toLocaleString('id-ID')}`;
                    }
                    return `$${p < 1 ? p.toFixed(5) : p.toFixed(3)}`;
                  };
                  const pnlIdr = Math.round(pnlUsd * rateIdr);
                  const marginIdrDisplay = pos.openMarginIdr || Math.round(pos.marginUsd * rateIdr);
                  return (
                    <div
                      key={pos.id}
                      className={`p-3 rounded-xl border space-y-2 transition-colors ${
                        isProfit
                          ? 'bg-[#0b1f1c] border-[#00d182]/30'
                          : 'bg-[#221018] border-[#ff3b69]/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${pos.side === 'long' ? 'bg-[#00d182]/20 text-[#00d182]' : 'bg-[#ff3b69]/20 text-[#ff3b69]'}`}>
                              {pos.side} {pos.leverage}x
                            </span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${isPosIdr ? 'bg-rose-500/20 text-rose-300' : 'bg-cyan-500/20 text-cyan-300'}`}>
                              {isPosIdr ? 'IDR' : 'ALL NETWORK'}
                            </span>
                            <span className="text-[9px] text-slate-400 font-mono">
                              {isId ? 'Margin:' : 'Margin:'}{' '}
                              {isPosIdr
                                ? `Rp ${marginIdrDisplay.toLocaleString('id-ID')}`
                                : `$${pos.marginUsd.toFixed(2)}`}
                            </span>
                          </div>
                          <div className={`text-sm font-mono font-extrabold mt-1 tabular-nums ${isProfit ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
                            {isPosIdr
                              ? `${pnlIdr >= 0 ? '+' : '-'}Rp ${Math.abs(pnlIdr).toLocaleString('id-ID')}`
                              : `${pnlUsd >= 0 ? '+' : '-'}$${Math.abs(pnlUsd).toFixed(2)}`}
                            <span className="text-[11px] font-bold opacity-90 ml-1.5">
                              ({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%)
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPnlBannerState({ position: { ...pos, markPrice: liveMarkPrice, pnlUsd, pnlPercent: pnlPct }, isPreview: true })}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                            title={isId ? 'Lihat & Bagikan Banner PnL' : 'View & Share PnL Banner'}
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditTpSl(pos)}
                            className="px-2 py-1.5 rounded-lg bg-[#162336] hover:bg-cyan-600/30 border border-cyan-500/30 text-[10px] font-bold text-cyan-200 transition-all cursor-pointer whitespace-nowrap"
                          >
                            TP/SL
                          </button>
                          <button
                            type="button"
                            disabled={closingPosId === pos.id}
                            onClick={() => handleCloseActivePosition(pos.id, liveMarkPrice)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1d2c42] hover:bg-[#ff3b69] text-[10px] font-bold text-white transition-all shrink-0 cursor-pointer"
                          >
                            {closingPosId === pos.id ? '...' : (isId ? 'Tutup' : 'Close')}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-white/10 text-[10px] font-mono tabular-nums">
                        <div className="min-w-0">
                          <div className="text-[9px] text-slate-400">Entry</div>
                          <div className="text-slate-200 font-bold truncate">{fmtPrice(pos.entryPrice)}</div>
                        </div>
                        <div className="min-w-0 text-center">
                          <div className="text-[9px] text-cyan-300">Mark (Live)</div>
                          <div className={`font-bold truncate ${isProfit ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>{fmtPrice(liveMarkPrice)}</div>
                        </div>
                        <div className="min-w-0 text-right">
                          <div className="text-[9px] text-amber-400">Liq</div>
                          <div className="text-amber-300 font-bold truncate">{fmtPrice(pos.liquidationPrice)}</div>
                        </div>
                      </div>

                      {/* TP / SL Status Row */}
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[10px] font-mono">
                        <div className="flex items-center gap-3 min-w-0 truncate">
                          <span className="text-slate-400">
                            TP:{' '}
                            <strong className={pos.takeProfitPrice ? 'text-[#00d182]' : 'text-slate-500'}>
                              {pos.takeProfitPrice ? fmtPrice(pos.takeProfitPrice) : '--'}
                            </strong>
                          </span>
                          <span className="text-slate-400">
                            SL:{' '}
                            <strong className={pos.stopLossPrice ? 'text-[#ff5780]' : 'text-slate-500'}>
                              {pos.stopLossPrice ? fmtPrice(pos.stopLossPrice) : '--'}
                            </strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenEditTpSl(pos)}
                          className="text-[9px] font-sans font-semibold text-cyan-300 hover:text-white shrink-0 cursor-pointer"
                        >
                          {pos.takeProfitPrice || pos.stopLossPrice ? (isId ? 'Ubah' : 'Edit') : (isId ? '+ Atur' : '+ Set')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6. STICKY BOTTOM ACTION BAR (Beli / Long & Jual / Short) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#070b12] border-t border-[#15202e] p-3">
        <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleOpenTradeDrawer('buy')}
            className="py-3 px-4 bg-[#00d182] hover:bg-[#00ba74] active:scale-95 text-black font-extrabold text-sm rounded-2xl shadow-lg shadow-[#00d182]/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <TrendingUp className="w-4 h-4" />
            <span>{isId ? 'Beli / Long' : 'Buy / Long'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenTradeDrawer('sell')}
            className="py-3 px-4 bg-[#ff3b69] hover:bg-[#e62b58] active:scale-95 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-[#ff3b69]/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <TrendingDown className="w-4 h-4" />
            <span>{isId ? 'Jual / Short' : 'Sell / Short'}</span>
          </button>
        </div>
      </div>

      {/* 7. REAL-TIME TRADE ORDER DRAWER */}
      {isTradeDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-[#0a101a] border-t border-[#1a283b] rounded-t-3xl p-5 space-y-4 max-h-[85vh] overflow-y-auto animate-slide-up">
            <div className="w-12 h-1 bg-neutral-700 rounded-full mx-auto -mt-1" />

            <div className="flex items-center justify-between border-b border-[#182638] pb-3">
              <div className="flex items-center gap-2">
                <StockLogo symbol={currentStock.symbol} logoUrl={currentStock.logoUrl} size={28} />
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <span>{tradeSide === 'buy' ? (isId ? 'Beli (Long)' : 'Buy (Long)') : (isId ? 'Jual (Short)' : 'Sell (Short)')} {currentStock.symbol}</span>
                    <span className={`text-[10px] font-black px-1.5 py-0.2 rounded uppercase ${
                      tradeSide === 'buy' ? 'bg-[#00d182] text-black' : 'bg-[#ff3b69] text-white'
                    }`}>
                      {tradeSide}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {tradeMode === 'perps' ? (isId ? 'Mark:' : 'Mark:') : (isId ? 'Spot:' : 'Spot:')}{' '}
                    ${formatStockUsd(activeDisplayPriceUsd)}{currentStock.region === 'indonesia' ? ` (Rp${idrPrice})` : ''}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsTradeDrawerOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-neutral-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode: Spot vs Perps */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#121c29] rounded-2xl border border-[#1e2f44]">
              <button
                type="button"
                onClick={() => setTradeMode('perps')}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${
                  tradeMode === 'perps' ? 'bg-[#00f0ff] text-black shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Futures 24x7 Perps
              </button>
              <button
                type="button"
                onClick={() => setTradeMode('spot')}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${
                  tradeMode === 'spot' ? 'bg-[#00f0ff] text-black shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? 'Spot Saham' : 'Spot Stocks'}
              </button>
            </div>

            {/* Leverage Slider (if Perps) */}
            {tradeMode === 'perps' && (
              <div className="p-3 bg-[#131d2a] border border-[#1f2e42] rounded-2xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-300 font-medium">{isId ? 'Daya Ungkit (Leverage)' : 'Leverage'}</span>
                  <span className="text-[#00f0ff] font-bold font-mono">{Math.min(leverage, stockAdminCfg.maxLeverage || 50)}x</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max={stockAdminCfg.maxLeverage || 50}
                  step="1"
                  value={Math.min(leverage, stockAdminCfg.maxLeverage || 50)}
                  onChange={e => setLeverage(parseInt(e.target.value))}
                  className="w-full accent-[#00f0ff] cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                  <span>1x (Spot)</span>
                  <span>{Math.max(2, Math.round((stockAdminCfg.maxLeverage || 50) * 0.25))}x</span>
                  <span>{Math.max(5, Math.round((stockAdminCfg.maxLeverage || 50) * 0.5))}x</span>
                  <span>{stockAdminCfg.maxLeverage || 50}x Max</span>
                </div>
              </div>
            )}

            {/* Funding Source Selector: ALL NETWORKS (On-Chain) vs IDR (Rupiah Balance) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">
                {isId ? 'Sumber Saldo Trading' : 'Trading Funding Source'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => switchFundingMode('ALL_NETWORKS')}
                  className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    fundingMode === 'ALL_NETWORKS'
                      ? 'bg-[#00f0ff]/12 border-[#00f0ff]/60 text-white'
                      : 'bg-[#121c29] border-[#1e2f44] text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <Globe className={`w-3.5 h-3.5 shrink-0 ${fundingMode === 'ALL_NETWORKS' ? 'text-[#00f0ff]' : 'text-slate-400'}`} />
                    <span className="truncate">{isId ? 'All Network' : 'All Networks'}</span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5 truncate">
                    ${allNetworkOnChainAssets.totalUsd.toFixed(2)} On-Chain
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => switchFundingMode('IDR')}
                  className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    fundingMode === 'IDR'
                      ? 'bg-rose-500/15 border-rose-500/60 text-white'
                      : 'bg-[#121c29] border-[#1e2f44] text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <Wallet className={`w-3.5 h-3.5 shrink-0 ${fundingMode === 'IDR' ? 'text-rose-400' : 'text-slate-400'}`} />
                    <span className="truncate">{isId ? 'Saldo IDR' : 'IDR Balance'}</span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5 truncate">
                    Rp {Math.round(idrWalletBalance).toLocaleString('id-ID')}
                  </div>
                </button>
              </div>

              {fundingMode === 'ALL_NETWORKS' && (
                <div className="px-2.5 py-2 bg-[#0f1826] border border-[#1d2e45] rounded-xl space-y-1.5">
                  {allNetworkOnChainAssets.assets.length > 0 ? (
                    <div className="flex items-center gap-1 flex-wrap">
                      {allNetworkOnChainAssets.assets.slice(0, 4).map(a => (
                        <span
                          key={a.key}
                          className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#18263a] text-cyan-300 border border-cyan-500/20"
                        >
                          {a.symbol} · {a.networkName} (${a.valueUsd.toFixed(2)})
                        </span>
                      ))}
                      {allNetworkOnChainAssets.assets.length > 4 && (
                        <span className="text-[9px] font-mono text-slate-400">
                          +{allNetworkOnChainAssets.assets.length - 4}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-[10px] text-amber-300">
                      {isId
                        ? 'Belum ada koin/token on-chain terdeteksi di dompet.'
                        : 'No on-chain coins/tokens detected in wallet.'}
                    </div>
                  )}
                  <div className="text-[9px] text-slate-400 leading-tight">
                    {isId
                      ? 'Membaca saldo koin/token on-chain lintas jaringan. Jika rugi/terlikuidasi, nominal rugi diselesaikan ke wallet Treasury Admin.'
                      : 'Reads real on-chain coins/tokens across networks. Losses settle to the Admin Treasury wallet.'}
                  </div>
                </div>
              )}
            </div>

            {/* Amount Input */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs text-slate-300 gap-2">
                <span>
                  {fundingMode === 'IDR'
                    ? (isId ? 'Nominal Transaksi (IDR)' : 'Order Value (IDR)')
                    : (isId ? 'Nominal Transaksi (USD)' : 'Order Value (USD)')}
                </span>
                <span className="font-mono text-slate-400 text-[11px] truncate">
                  {isId ? 'Saldo:' : 'Bal:'}{' '}
                  {fundingMode === 'IDR'
                    ? `Rp ${Math.round(idrWalletBalance).toLocaleString('id-ID')}`
                    : `$${allNetworkOnChainAssets.totalUsd.toFixed(2)}`}
                </span>
              </div>

              <div className="relative">
                <input
                  type="number"
                  value={tradeAmountUsd}
                  onChange={e => setTradeAmountUsd(e.target.value)}
                  placeholder={fundingMode === 'IDR' ? '100000' : '50'}
                  className={`w-full bg-[#131d2a] border border-[#1f2e42] rounded-2xl py-3 px-3.5 pr-16 text-white font-mono text-sm focus:outline-none ${
                    fundingMode === 'IDR' ? 'focus:border-rose-400' : 'focus:border-[#00f0ff]'
                  }`}
                />
                <span className={`absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold font-mono ${
                  fundingMode === 'IDR' ? 'text-rose-400' : 'text-cyan-400'
                }`}>
                  {fundingMode === 'IDR' ? 'IDR' : 'USD'}
                </span>
              </div>

              {/* Quick % Pills (fee-aware so 100% succeeds cleanly) */}
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {[0.25, 0.50, 0.75, 1.0].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      if (fundingMode === 'IDR') {
                        const maxMargin = Math.max(0, Math.floor((idrWalletBalance / feeMultiplier) * pct));
                        setTradeAmountUsd(String(maxMargin));
                      } else {
                        const maxMargin = Math.max(0, Math.floor(((allNetworkOnChainAssets.totalUsd / feeMultiplier) * pct) * 100) / 100);
                        setTradeAmountUsd(String(maxMargin));
                      }
                    }}
                    className="py-1 rounded-xl bg-[#141f2d] hover:bg-[#1a293c] text-[10px] font-mono text-slate-300 font-bold border border-[#1d2c40] cursor-pointer"
                  >
                    {pct * 100}%
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Market TP / SL Section */}
            <div className="p-3 bg-[#111823] border border-[#1a2738] rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00d182]" />
                  <span className="text-xs font-bold text-slate-200">
                    {isId ? 'Take Profit / Stop Loss (TP/SL)' : 'Take Profit / Stop Loss (TP/SL)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEnableOrderTpSl(prev => !prev)}
                  className={`w-10 h-5 rounded-full transition-colors p-0.5 cursor-pointer ${
                    enableOrderTpSl ? 'bg-[#00d182]' : 'bg-neutral-700'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${enableOrderTpSl ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {enableOrderTpSl && (() => {
                const refP = activeDisplayPriceUsd > 0 ? activeDisplayPriceUsd : currentStock.priceUsd;
                const isLong = tradeSide === 'buy';
                const applyRoiPreset = (roiPct: number, target: 'tp' | 'sl') => {
                  if (!refP || refP <= 0) return;
                  const movePct = (roiPct / Math.max(1, effLeverage)) / 100;
                  const priceVal = isLong
                    ? (target === 'tp' ? refP * (1 + movePct) : refP * (1 - movePct))
                    : (target === 'tp' ? refP * (1 - movePct) : refP * (1 + movePct));
                  const prec = priceVal < 1 ? 5 : 3;
                  const str = Math.max(0.0001, priceVal).toFixed(prec);
                  if (target === 'tp') setOrderTpInput(str);
                  else setOrderSlInput(str);
                };
                const tpNum = parseFloat(orderTpInput);
                const slNum = parseFloat(orderSlInput);
                const estTpUsd = Number.isFinite(tpNum) && tpNum > 0 && refP > 0
                  ? ((isLong ? tpNum - refP : refP - tpNum) / refP) * orderNotionalUsd
                  : null;
                const estSlUsd = Number.isFinite(slNum) && slNum > 0 && refP > 0
                  ? ((isLong ? slNum - refP : refP - slNum) / refP) * orderNotionalUsd
                  : null;

                return (
                  <div className="space-y-2.5 pt-1 border-t border-white/10">
                    {/* Take Profit */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-[#00d182] font-bold">Take Profit (USD)</span>
                        {estTpUsd !== null && orderNotionalUsd > 0 && (
                          <span className="font-mono text-emerald-300">
                            {estTpUsd >= 0 ? '+' : ''}
                            {fundingMode === 'IDR'
                              ? `Rp ${Math.round(estTpUsd * rateIdr).toLocaleString('id-ID')}`
                              : `$${estTpUsd.toFixed(2)}`}
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={orderTpInput}
                        onChange={e => setOrderTpInput(e.target.value)}
                        placeholder={isLong ? `> $${formatStockUsd(refP)}` : `< $${formatStockUsd(refP)}`}
                        className="w-full bg-[#0b1119] border border-[#00d182]/35 rounded-xl py-2 px-3 text-white font-mono text-xs focus:outline-none focus:border-[#00d182]"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        {[25, 50, 100, 200].map(pct => (
                          <button
                            key={`tp-${pct}`}
                            type="button"
                            onClick={() => applyRoiPreset(pct, 'tp')}
                            className="py-1 rounded-lg bg-[#00d182]/10 hover:bg-[#00d182]/25 text-[#00d182] font-mono text-[9px] font-bold cursor-pointer"
                          >
                            +{pct}%
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Stop Loss */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-[#ff5780] font-bold">Stop Loss (USD)</span>
                        {estSlUsd !== null && orderNotionalUsd > 0 && (
                          <span className="font-mono text-rose-300">
                            {estSlUsd >= 0 ? '+' : ''}
                            {fundingMode === 'IDR'
                              ? `Rp ${Math.round(estSlUsd * rateIdr).toLocaleString('id-ID')}`
                              : `$${estSlUsd.toFixed(2)}`}
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={orderSlInput}
                        onChange={e => setOrderSlInput(e.target.value)}
                        placeholder={isLong ? `< $${formatStockUsd(refP)}` : `> $${formatStockUsd(refP)}`}
                        className="w-full bg-[#0b1119] border border-[#ff3b69]/35 rounded-xl py-2 px-3 text-white font-mono text-xs focus:outline-none focus:border-[#ff3b69]"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        {[10, 25, 50, 75].map(pct => (
                          <button
                            key={`sl-${pct}`}
                            type="button"
                            onClick={() => applyRoiPreset(pct, 'sl')}
                            className="py-1 rounded-lg bg-[#ff3b69]/10 hover:bg-[#ff3b69]/25 text-[#ff6d91] font-mono text-[9px] font-bold cursor-pointer"
                          >
                            -{pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Estimated Notional & Fee Details */}
            <div className="p-3 bg-[#111823] border border-[#1a2738] rounded-2xl space-y-1.5 text-xs font-mono">
              <div className="flex justify-between text-slate-400 text-[11px]">
                <span>{isId ? 'Estimasi Saham Didapat' : 'Est. Shares'}</span>
                <span className="text-white font-bold">
                  {(activeDisplayPriceUsd > 0 ? orderNotionalUsd / activeDisplayPriceUsd : 0).toFixed(4)} {currentStock.symbol}
                </span>
              </div>
              <div className="flex justify-between text-slate-400 text-[11px]">
                <span>{isId ? 'Total Notional Posisi' : 'Total Position Size'}</span>
                <span className="text-[#00f0ff] font-bold">
                  {fundingMode === 'IDR'
                    ? `Rp ${orderNotionalIdr.toLocaleString('id-ID')} ($${orderNotionalUsd.toFixed(2)})`
                    : `$${orderNotionalUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}
                </span>
              </div>
              <div className="flex justify-between text-slate-400 text-[11px]">
                <span>
                  {isId
                    ? `Biaya Trading (${(stockAdminCfg.tradingFeePercent ?? 0.08).toFixed(2)}%)`
                    : `Trading Fee (${(stockAdminCfg.tradingFeePercent ?? 0.08).toFixed(2)}%)`}
                </span>
                <span className="text-slate-300">
                  {fundingMode === 'IDR'
                    ? `Rp ${orderFeeIdr.toLocaleString('id-ID')}`
                    : `$${orderFeeUsd.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between text-slate-300 text-[11px] pt-1 border-t border-[#1e2d42]">
                <span>{isId ? 'Total Dipotong' : 'Total Debit'}</span>
                <span className={`font-bold ${fundingMode === 'IDR' ? 'text-rose-300' : 'text-cyan-300'}`}>
                  {fundingMode === 'IDR'
                    ? `Rp ${Math.round(orderTotalUsd * rateIdr).toLocaleString('id-ID')}`
                    : `$${orderTotalUsd.toFixed(2)}`}
                </span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="button"
              disabled={isSubmittingTrade}
              onClick={handleExecuteTrade}
              className={`w-full py-3.5 rounded-2xl text-sm font-extrabold shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer ${
                tradeSide === 'buy'
                  ? 'bg-[#00d182] hover:bg-[#00ba74] text-black shadow-[#00d182]/20'
                  : 'bg-[#ff3b69] hover:bg-[#e62b58] text-white shadow-[#ff3b69]/20'
              }`}
            >
              {isSubmittingTrade ? (
                <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>
                    {isId
                      ? `Konfirmasi Order ${tradeSide === 'buy' ? 'Beli / Long' : 'Jual / Short'}`
                      : `Confirm ${tradeSide === 'buy' ? 'Buy / Long' : 'Sell / Short'} Order`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* 8. TIMEFRAME MODAL */}
      <ChartTimeframeModal
        isOpen={isTimeframeModalOpen}
        onClose={() => setIsTimeframeModalOpen(false)}
        activeTimeframe={chartTimeframe}
        onSelectTimeframe={setChartTimeframe}
      />

      {/* 9. PRICE ALERT MODAL */}
      <PriceAlertModal
        isOpen={isPriceAlertOpen}
        onClose={() => setIsPriceAlertOpen(false)}
        initialMarketType="stock"
        initialSymbol={currentStock.symbol}
        initialPairSymbol={currentStock.symbol}
      />

      {/* 10. EDIT ACTIVE POSITION TP / SL SHEET */}
      {editingTpSlPos && (() => {
        const refEntry = editingTpSlPos.entryPrice;
        const isLong = editingTpSlPos.side === 'long';
        const isPosIdr = editingTpSlPos.fundingMode === 'IDR' || (editingTpSlPos.collateralTokenSymbol || '').toUpperCase() === 'IDR';
        const applyEditPreset = (roiPct: number, target: 'tp' | 'sl') => {
          if (!refEntry || refEntry <= 0) return;
          const movePct = (roiPct / Math.max(1, editingTpSlPos.leverage)) / 100;
          const val = isLong
            ? (target === 'tp' ? refEntry * (1 + movePct) : refEntry * (1 - movePct))
            : (target === 'tp' ? refEntry * (1 - movePct) : refEntry * (1 + movePct));
          const str = Math.max(0.0001, val).toFixed(val < 1 ? 5 : 3);
          if (target === 'tp') setEditTpInput(str);
          else setEditSlInput(str);
        };
        const tpNum = parseFloat(editTpInput);
        const slNum = parseFloat(editSlInput);
        const notional = editingTpSlPos.marginUsd * editingTpSlPos.leverage;
        const estTpUsd = Number.isFinite(tpNum) && tpNum > 0 && refEntry > 0
          ? ((isLong ? tpNum - refEntry : refEntry - tpNum) / refEntry) * notional
          : null;
        const estSlUsd = Number.isFinite(slNum) && slNum > 0 && refEntry > 0
          ? ((isLong ? slNum - refEntry : refEntry - slNum) / refEntry) * notional
          : null;

        return (
          <div className="fixed inset-0 z-[65] bg-black/80 backdrop-blur-sm flex items-end justify-center animate-fade-in" onClick={() => setEditingTpSlPos(null)}>
            <div className="w-full max-w-md bg-[#0b121e] border-t border-[#1e2f45] rounded-t-3xl p-5 space-y-4 animate-slide-up" onClick={e => e.stopPropagation()}>
              <div className="w-12 h-1 bg-neutral-700 rounded-full mx-auto -mt-1" />
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    {isId ? `Atur TP / SL • ${editingTpSlPos.baseSymbol}` : `Set TP / SL • ${editingTpSlPos.baseSymbol}`}
                  </h3>
                  <p className="text-[10px] font-mono text-slate-400">
                    {editingTpSlPos.side.toUpperCase()} {editingTpSlPos.leverage}x · Entry ${formatStockUsd(refEntry)} · Liq ${formatStockUsd(editingTpSlPos.liquidationPrice)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingTpSlPos(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-neutral-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#00d182] font-bold">Take Profit (USD)</span>
                    {estTpUsd !== null && (
                      <span className="font-mono text-[11px] text-emerald-300">
                        {estTpUsd >= 0 ? '+' : ''}
                        {isPosIdr
                          ? `Rp ${Math.round(estTpUsd * rateIdr).toLocaleString('id-ID')}`
                          : `$${estTpUsd.toFixed(2)}`}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={editTpInput}
                    onChange={e => setEditTpInput(e.target.value)}
                    placeholder={isLong ? `> $${formatStockUsd(refEntry)}` : `< $${formatStockUsd(refEntry)}`}
                    className="w-full bg-[#131d2a] border border-[#00d182]/40 rounded-xl py-2.5 px-3 text-white font-mono text-sm focus:outline-none focus:border-[#00d182]"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {[25, 50, 100, 200].map(pct => (
                      <button
                        key={`edit-tp-${pct}`}
                        type="button"
                        onClick={() => applyEditPreset(pct, 'tp')}
                        className="py-1 rounded-lg bg-[#00d182]/12 hover:bg-[#00d182]/25 text-[#00d182] font-mono text-[10px] font-bold cursor-pointer"
                      >
                        +{pct}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#ff5780] font-bold">Stop Loss (USD)</span>
                    {estSlUsd !== null && (
                      <span className="font-mono text-[11px] text-rose-300">
                        {estSlUsd >= 0 ? '+' : ''}
                        {isPosIdr
                          ? `Rp ${Math.round(estSlUsd * rateIdr).toLocaleString('id-ID')}`
                          : `$${estSlUsd.toFixed(2)}`}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={editSlInput}
                    onChange={e => setEditSlInput(e.target.value)}
                    placeholder={isLong ? `< $${formatStockUsd(refEntry)}` : `> $${formatStockUsd(refEntry)}`}
                    className="w-full bg-[#131d2a] border border-[#ff3b69]/40 rounded-xl py-2.5 px-3 text-white font-mono text-sm focus:outline-none focus:border-[#ff3b69]"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {[10, 25, 50, 75].map(pct => (
                      <button
                        key={`edit-sl-${pct}`}
                        type="button"
                        onClick={() => applyEditPreset(pct, 'sl')}
                        className="py-1 rounded-lg bg-[#ff3b69]/12 hover:bg-[#ff3b69]/25 text-[#ff6d91] font-mono text-[10px] font-bold cursor-pointer"
                      >
                        -{pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditTpInput('');
                    setEditSlInput('');
                  }}
                  className="py-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  {isId ? 'Hapus TP/SL' : 'Clear TP/SL'}
                </button>
                <button
                  type="button"
                  disabled={isSavingTpSl}
                  onClick={handleSaveEditTpSl}
                  className="py-3 rounded-xl bg-[#00f0ff] hover:bg-[#00d5e6] text-black text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {isSavingTpSl ? (isId ? 'Menyimpan...' : 'Saving...') : (isId ? 'Simpan TP/SL' : 'Save TP/SL')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 11. PROFIT / LOSS SHIBA MASCOT TRADE BANNER */}
      <StockPnlBannerModal
        isOpen={Boolean(pnlBannerState)}
        onClose={() => setPnlBannerState(null)}
        position={pnlBannerState?.position || null}
        stockName={currentStock.name}
        rateIdr={rateIdr}
        isIdxStock={isIdxStock}
        isId={isId}
        isPreview={pnlBannerState?.isPreview}
      />
    </div>
  );
};
