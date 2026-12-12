import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  BellRing,
  X,
  TrendingUp,
  TrendingDown,
  Trash2,
  Plus,
  Repeat,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Search
} from 'lucide-react';
import { PriceAlertRule, StockAsset, FuturesMarketPair } from '../types';
import {
  getPriceAlerts,
  addPriceAlert,
  togglePriceAlert,
  deletePriceAlert,
  clearTriggeredPriceAlerts,
  formatAlertPrice,
  PRICE_ALERTS_UPDATED_EVENT
} from '../services/priceAlertService';
import { getAllFuturesPairs } from '../services/tradingBotService';
import { getAllStocks, initStockMarketService } from '../services/stockMarketService';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { StockLogo } from './StockLogo';

interface PriceAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMarketType?: 'futures' | 'stock';
  initialSymbol?: string;
  initialPairSymbol?: string;
}

export const PriceAlertModal: React.FC<PriceAlertModalProps> = ({
  isOpen,
  onClose,
  initialMarketType = 'futures',
  initialSymbol,
  initialPairSymbol
}) => {
  const { livePrices, showToast, settings, language } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';

  const [marketType, setMarketType] = useState<'futures' | 'stock'>(initialMarketType);
  const [futuresPairs, setFuturesPairs] = useState<FuturesMarketPair[]>(() => getAllFuturesPairs());
  const [stocksList, setStocksList] = useState<StockAsset[]>(() => {
    initStockMarketService();
    return getAllStocks();
  });

  const [selectedSymbol, setSelectedSymbol] = useState<string>(() => {
    if (initialSymbol) return initialSymbol.toUpperCase().replace('/USDT', '');
    return initialMarketType === 'stock' ? 'NVDA' : 'BTC';
  });
  const [assetSearch, setAssetSearch] = useState('');
  const [isAssetPickerOpen, setIsAssetPickerOpen] = useState(false);

  const [targetPriceInput, setTargetPriceInput] = useState<string>('');
  const [condition, setCondition] = useState<'above' | 'below'>('above');
  const [conditionManuallySet, setConditionManuallySet] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [note, setNote] = useState('');
  const [alerts, setAlerts] = useState<PriceAlertRule[]>(() => getPriceAlerts());
  const [filterMarket, setFilterMarket] = useState<'all' | 'futures' | 'stock'>('all');

  useEffect(() => {
    if (!isOpen) return;
    setMarketType(initialMarketType);
    const cleanInit = initialSymbol ? initialSymbol.toUpperCase().replace('/USDT', '') : '';
    if (cleanInit) {
      setSelectedSymbol(cleanInit);
    } else {
      setSelectedSymbol(initialMarketType === 'stock' ? 'NVDA' : 'BTC');
    }
    setFuturesPairs(getAllFuturesPairs());
    setStocksList(getAllStocks());
    setAlerts(getPriceAlerts());
    setTargetPriceInput('');
    setConditionManuallySet(false);
    setNote('');
    setIsAssetPickerOpen(false);
  }, [isOpen, initialMarketType, initialSymbol]);

  useEffect(() => {
    const onAlertsUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      setAlerts(Array.isArray(detail) ? detail : getPriceAlerts());
    };
    const onStocksUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (Array.isArray(detail)) setStocksList(detail);
    };
    const onPairsUpdate = () => setFuturesPairs(getAllFuturesPairs());

    window.addEventListener(PRICE_ALERTS_UPDATED_EVENT, onAlertsUpdate);
    window.addEventListener('stocks-updated', onStocksUpdate);
    window.addEventListener('futures-pairs-updated', onPairsUpdate);
    return () => {
      window.removeEventListener(PRICE_ALERTS_UPDATED_EVENT, onAlertsUpdate);
      window.removeEventListener('stocks-updated', onStocksUpdate);
      window.removeEventListener('futures-pairs-updated', onPairsUpdate);
    };
  }, []);

  const currentAssetInfo = useMemo(() => {
    const clean = selectedSymbol.toUpperCase();
    if (marketType === 'stock') {
      const s = stocksList.find(st => st.symbol.toUpperCase() === clean) || stocksList[0];
      return {
        symbol: s?.symbol || clean || 'NVDA',
        pairSymbol: s?.symbol || clean || 'NVDA',
        name: s?.name || clean,
        priceUsd: s?.priceUsd || 0,
        change24h: s?.change24h || 0
      };
    }
    const p = futuresPairs.find(fp => fp.baseSymbol.toUpperCase() === clean || fp.symbol.toUpperCase() === `${clean}/USDT`) || futuresPairs[0];
    const baseSym = p?.baseSymbol || clean || 'BTC';
    const lp = livePrices[baseSym];
    return {
      symbol: baseSym,
      pairSymbol: initialPairSymbol && initialSymbol?.toUpperCase() === baseSym ? initialPairSymbol : (p?.symbol || `${baseSym}/USDT`),
      name: p?.name || baseSym,
      priceUsd: (lp && lp.priceUsd > 0) ? lp.priceUsd : (p?.initialPriceUsd || 0),
      change24h: lp?.change24h || 0
    };
  }, [marketType, selectedSymbol, stocksList, futuresPairs, livePrices, initialPairSymbol, initialSymbol]);

  const filteredAssets = useMemo(() => {
    const q = assetSearch.toLowerCase().trim();
    if (marketType === 'stock') {
      return stocksList.filter(
        s =>
          !q ||
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q)
      );
    }
    return futuresPairs.filter(
      p => !q || p.baseSymbol.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.symbol.toLowerCase().includes(q)
    );
  }, [marketType, assetSearch, stocksList, futuresPairs]);

  const visibleAlerts = useMemo(() => {
    if (filterMarket === 'all') return alerts;
    return alerts.filter(a => a.marketType === filterMarket);
  }, [alerts, filterMarket]);

  if (!isOpen) return null;

  const handleMarketSwitch = (nextType: 'futures' | 'stock') => {
    NativeBridge.hapticFeedback('light');
    setMarketType(nextType);
    setIsAssetPickerOpen(false);
    setAssetSearch('');
    setTargetPriceInput('');
    setConditionManuallySet(false);
    if (nextType === 'stock') {
      setSelectedSymbol(stocksList[0]?.symbol || 'NVDA');
    } else {
      setSelectedSymbol(futuresPairs[0]?.baseSymbol || 'BTC');
    }
  };

  const handleQuickPercent = (pct: number) => {
    if (currentAssetInfo.priceUsd <= 0) return;
    NativeBridge.hapticFeedback('light');
    const rawTarget = currentAssetInfo.priceUsd * (1 + pct / 100);
    const formatted = rawTarget >= 100
      ? rawTarget.toFixed(2)
      : rawTarget >= 1
        ? rawTarget.toFixed(4)
        : rawTarget >= 0.001
          ? rawTarget.toFixed(6)
          : rawTarget.toPrecision(4);
    setTargetPriceInput(formatted);
    setCondition(pct >= 0 ? 'above' : 'below');
    setConditionManuallySet(false);
  };

  const handleTargetPriceChange = (val: string) => {
    setTargetPriceInput(val);
    const parsed = parseFloat(val);
    if (!conditionManuallySet && Number.isFinite(parsed) && parsed > 0 && currentAssetInfo.priceUsd > 0) {
      setCondition(parsed >= currentAssetInfo.priceUsd ? 'above' : 'below');
    }
  };

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const numericTarget = parseFloat(targetPriceInput);
    if (!Number.isFinite(numericTarget) || numericTarget <= 0) {
      showToast({
        type: 'error',
        title: isId ? 'Harga Target Tidak Valid' : 'Invalid Target Price',
        message: isId ? 'Masukkan nominal harga target lebih dari 0.' : 'Enter a valid target price above 0.'
      });
      return;
    }

    const rule = addPriceAlert({
      symbol: currentAssetInfo.symbol,
      pairSymbol: currentAssetInfo.pairSymbol,
      marketType,
      condition,
      targetPrice: numericTarget,
      createdAtPrice: currentAssetInfo.priceUsd,
      repeat,
      note
    });

    NativeBridge.hapticFeedback('success');
    setTargetPriceInput('');
    setNote('');
    setConditionManuallySet(false);

    showToast({
      type: 'success',
      badgeLabel: marketType === 'stock' ? (isId ? 'Saham Alert' : 'Stock Alert') : 'Futures Alert',
      title: isId ? 'Peringatan Harga Dipasang' : 'Price Alert Created',
      message: `${rule.pairSymbol} (${rule.condition === 'above' ? (isId ? 'Naik ≥' : 'Above ≥') : (isId ? 'Turun ≤' : 'Below ≤')} $${formatAlertPrice(rule.targetPrice)})`
    });
  };

  const activeCount = alerts.filter(a => a.isActive).length;
  const hasTriggered = alerts.some(a => !a.isActive && a.triggeredAt);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/85 flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#0c0e12] border-t sm:border border-neutral-800 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden text-neutral-100"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-800/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#00e5ff]/10 border border-[#00e5ff]/30 flex items-center justify-center shrink-0">
              <BellRing className="w-4.5 h-4.5 text-[#00e5ff]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">
                {isId ? 'Peringatan Harga Pasar' : 'Market Price Alerts'}
              </h3>
              <p className="text-[11px] text-neutral-400">
                {activeCount} {isId ? 'peringatan aktif' : 'active alerts'} · Futures & {isId ? 'Saham 24x7' : 'Stocks'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800/80 transition-colors"
            aria-label={isId ? 'Tutup' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          {/* Market Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#141820] rounded-2xl border border-neutral-800">
            <button
              type="button"
              onClick={() => handleMarketSwitch('futures')}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                marketType === 'futures'
                  ? 'bg-[#00e5ff] text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {isId ? 'Market Futures' : 'Futures Market'}
            </button>
            <button
              type="button"
              onClick={() => handleMarketSwitch('stock')}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                marketType === 'stock'
                  ? 'bg-[#00e5ff] text-black'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {isId ? 'Market Saham 24x7' : 'Stocks 24x7'}
            </button>
          </div>

          {/* Create New Alert Form */}
          <form onSubmit={handleCreateAlert} className="bg-[#141820] border border-neutral-800 rounded-2xl p-3.5 space-y-3">
            {/* Asset Picker Trigger & Live Price */}
            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsAssetPickerOpen(!isAssetPickerOpen)}
                  className="flex-1 min-h-[44px] px-3 py-2 bg-[#0c0e12] border border-neutral-800 hover:border-neutral-700 rounded-xl flex items-center justify-between text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {marketType === 'stock' && (
                      <StockLogo symbol={currentAssetInfo.symbol} size={28} />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        {currentAssetInfo.pairSymbol}
                      </div>
                      <div className="text-[11px] text-neutral-400 truncate">
                        {currentAssetInfo.name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0 pl-2">
                    <div className="text-xs font-bold text-white">
                      ${formatAlertPrice(currentAssetInfo.priceUsd)}
                    </div>
                    <div className={`text-[10px] font-semibold ${currentAssetInfo.change24h >= 0 ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                      {currentAssetInfo.change24h >= 0 ? '+' : ''}{Number(currentAssetInfo.change24h || 0).toFixed(2)}%
                    </div>
                  </div>
                </button>
              </div>

              {isAssetPickerOpen && (
                <div className="mt-2 bg-[#0c0e12] border border-neutral-700 rounded-2xl p-2 space-y-2 shadow-xl">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={assetSearch}
                      onChange={e => setAssetSearch(e.target.value)}
                      placeholder={
                        marketType === 'stock'
                          ? (isId ? 'Cari saham (NVDA, BBCA, BBRI, TLKM...)' : 'Search stocks (NVDA, AAPL, MSFT...)')
                          : (isId ? 'Cari coin futures (BTC, ETH, WOJ...)' : 'Search futures coins (BTC, ETH, SOL...)')
                      }
                      className="w-full bg-[#141820] border border-neutral-800 rounded-xl py-2 pl-8 pr-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00e5ff]"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1 custom-scrollbar">
                    {filteredAssets.map(item => {
                      const isStockItem = marketType === 'stock';
                      const sym = isStockItem ? (item as StockAsset).symbol : (item as FuturesMarketPair).baseSymbol;
                      const label = isStockItem ? (item as StockAsset).symbol : (item as FuturesMarketPair).symbol;
                      const itemPrice = isStockItem
                        ? (item as StockAsset).priceUsd
                        : (livePrices[sym]?.priceUsd || (item as FuturesMarketPair).initialPriceUsd || 0);
                      const isSelected = sym.toUpperCase() === currentAssetInfo.symbol.toUpperCase();

                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setSelectedSymbol(sym);
                            setIsAssetPickerOpen(false);
                            setAssetSearch('');
                            setTargetPriceInput('');
                            setConditionManuallySet(false);
                          }}
                          className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-xs transition-colors ${
                            isSelected ? 'bg-[#1a2536] text-[#00e5ff]' : 'hover:bg-[#141820] text-neutral-200'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-left min-w-0">
                            {isStockItem && <StockLogo symbol={sym} size={22} />}
                            <div className="min-w-0">
                              <div className="font-bold truncate">{label}</div>
                              <div className="text-[10px] text-neutral-500 truncate">{item.name}</div>
                            </div>
                          </div>
                          <span className="font-mono font-bold tabular-nums shrink-0">
                            ${formatAlertPrice(itemPrice)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Condition + Target Price */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0c0e12] border border-neutral-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setCondition('above');
                    setConditionManuallySet(true);
                  }}
                  className={`min-h-[38px] px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    condition === 'above'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{isId ? 'Naik ≥' : 'Above ≥'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCondition('below');
                    setConditionManuallySet(true);
                  }}
                  className={`min-h-[38px] px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    condition === 'below'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>{isId ? 'Turun ≤' : 'Below ≤'}</span>
                </button>
              </div>

              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-neutral-500">$</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={targetPriceInput}
                  onChange={e => handleTargetPriceChange(e.target.value)}
                  placeholder={currentAssetInfo.priceUsd > 0 ? formatAlertPrice(currentAssetInfo.priceUsd) : '0.00'}
                  className="w-full min-h-[44px] bg-[#0c0e12] border border-neutral-800 rounded-xl pl-6 pr-3 text-sm font-mono font-bold text-white tabular-nums placeholder-neutral-600 focus:outline-none focus:border-[#00e5ff]"
                />
              </div>
            </div>

            {/* Quick Percent Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {[-10, -5, -3, -1, 1, 3, 5, 10].map(pct => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handleQuickPercent(pct)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold shrink-0 border transition-colors ${
                    pct > 0
                      ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/25'
                      : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/25'
                  }`}
                >
                  {pct > 0 ? `+${pct}%` : `${pct}%`}
                </button>
              ))}
            </div>

            {/* Note & Repeat Row */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={note}
                onChange={e => setNote(e.target.value)}
                maxLength={60}
                placeholder={isId ? 'Catatan opsional (mis. Take Profit / Entry)' : 'Optional note (e.g. Breakout level)'}
                className="flex-1 min-h-[40px] bg-[#0c0e12] border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00e5ff]"
              />
              <button
                type="button"
                onClick={() => setRepeat(!repeat)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 shrink-0 transition-colors ${
                  repeat
                    ? 'bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/40'
                    : 'bg-[#0c0e12] text-neutral-400 border-neutral-800 hover:text-white'
                }`}
                title={isId ? 'Ulangi setiap kali menyentuh target' : 'Repeat alert'}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{isId ? 'Ulangi' : 'Repeat'}</span>
              </button>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] bg-[#00e5ff] hover:bg-[#00d0e6] active:scale-[0.99] text-black font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{isId ? `Pasang Peringatan ${currentAssetInfo.pairSymbol}` : `Create ${currentAssetInfo.pairSymbol} Alert`}</span>
            </button>
          </form>

          {/* Existing Alerts List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-[#141820] p-1 rounded-xl border border-neutral-800">
                {(['all', 'futures', 'stock'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilterMarket(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                      filterMarket === f ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {f === 'all' ? (isId ? 'Semua' : 'All') : f === 'futures' ? 'Futures' : (isId ? 'Saham' : 'Stocks')}
                  </button>
                ))}
              </div>

              {hasTriggered && (
                <button
                  type="button"
                  onClick={() => {
                    clearTriggeredPriceAlerts();
                    NativeBridge.hapticFeedback('light');
                  }}
                  className="text-[11px] font-semibold text-neutral-400 hover:text-white transition-colors"
                >
                  {isId ? 'Bersihkan Terpicu' : 'Clear Triggered'}
                </button>
              )}
            </div>

            {visibleAlerts.length === 0 ? (
              <div className="py-8 px-4 text-center bg-[#141820]/60 border border-neutral-800/80 rounded-2xl space-y-1.5">
                <Bell className="w-6 h-6 text-neutral-600 mx-auto" />
                <p className="text-xs font-semibold text-neutral-400">
                  {isId ? 'Belum ada peringatan harga terpasang.' : 'No price alerts configured yet.'}
                </p>
                <p className="text-[11px] text-neutral-500">
                  {isId
                    ? 'Pasang target harga di atas untuk menerima notifikasi instan saat pasar Futures atau Saham menyentuh level pilihan Anda.'
                    : 'Set a target price above to get notified when Futures or Stocks cross your level.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {visibleAlerts.map(rule => {
                  const livePrice = rule.marketType === 'stock'
                    ? (stocksList.find(s => s.symbol.toUpperCase() === rule.symbol.toUpperCase())?.priceUsd || 0)
                    : (livePrices[rule.symbol.toUpperCase()]?.priceUsd || 0);
                  const diffPct = livePrice > 0 ? ((rule.targetPrice - livePrice) / livePrice) * 100 : 0;

                  return (
                    <div
                      key={rule.id}
                      className={`p-3 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
                        rule.isActive
                          ? 'bg-[#141820] border-neutral-800'
                          : 'bg-[#101319] border-neutral-900 opacity-75'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                          <span>{rule.pairSymbol}</span>
                          <span className="text-neutral-600">·</span>
                          <span className="text-[11px] font-semibold text-neutral-400">
                            {rule.marketType === 'stock' ? (isId ? 'Saham 24x7' : 'Stock') : 'Futures'}
                          </span>
                          {rule.repeat && (
                            <>
                              <span className="text-neutral-600">·</span>
                              <span className="text-[11px] font-semibold text-[#00e5ff]">{isId ? 'Ulangi' : 'Repeat'}</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                          <span className={rule.condition === 'above' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                            {rule.condition === 'above' ? (isId ? 'Naik ≥' : 'Above ≥') : (isId ? 'Turun ≤' : 'Below ≤')} ${formatAlertPrice(rule.targetPrice)}
                          </span>
                          {livePrice > 0 && (
                            <span className="text-[11px] text-neutral-500">
                              ({isId ? 'Sekarang' : 'Now'} ${formatAlertPrice(livePrice)} · {diffPct >= 0 ? '+' : ''}{diffPct.toFixed(2)}%)
                            </span>
                          )}
                        </div>

                        {rule.note && (
                          <div className="text-[11px] text-neutral-400 truncate">
                            {rule.note}
                          </div>
                        )}

                        {!rule.isActive && rule.triggeredAt && (
                          <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-semibold pt-0.5">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              {isId ? 'Terpicu pada' : 'Triggered at'} ${formatAlertPrice(rule.lastTriggeredPrice || rule.targetPrice)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            togglePriceAlert(rule.id);
                            NativeBridge.hapticFeedback('light');
                          }}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-neutral-400 hover:text-[#00e5ff] hover:bg-neutral-800 transition-colors"
                          title={rule.isActive ? (isId ? 'Jeda peringatan' : 'Pause alert') : (isId ? 'Aktifkan kembali' : 'Re-enable alert')}
                        >
                          {rule.isActive ? <PauseCircle className="w-4 h-4 text-[#00e5ff]" /> : <PlayCircle className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deletePriceAlert(rule.id);
                            NativeBridge.hapticFeedback('light');
                          }}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title={isId ? 'Hapus peringatan' : 'Delete alert'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
