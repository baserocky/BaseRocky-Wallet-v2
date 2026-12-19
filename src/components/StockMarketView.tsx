import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ChevronLeft,
  ArrowUpDown,
  Clock,
  Star,
  TrendingUp,
  TrendingDown,
  X,
  Filter,
  BellRing
} from 'lucide-react';
import { StockAsset } from '../types';
import { StockLogo } from './StockLogo';
import { StockDetailModal } from './StockDetailModal';
import {
  getAllStocks,
  isStockFavorite,
  initStockMarketService,
  getStockMarketUsdIdrRate,
  syncStocksFromMarketApi,
  STOCK_LOGO_UPDATED_EVENT
} from '../services/stockMarketService';
import { NativeBridge } from '../services/nativeBridge';
import { useWallet } from '../context/WalletContext';
import { PriceAlertModal } from './PriceAlertModal';
import { getActiveAlertsCount, PRICE_ALERTS_UPDATED_EVENT } from '../services/priceAlertService';
import { LivePriceFlash } from './LivePriceFlash';
import { formatCompactCurrencyValue } from '../services/currency';

interface StockMarketViewProps {
  onBack?: () => void;
}

const formatStockUsd = (price: number): string => {
  if (!Number.isFinite(price)) return '0.00';
  if (price < 1) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  }
  return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const StockMarketView: React.FC<StockMarketViewProps> = ({ onBack }) => {
  const { settings, formatCurrency, qrisConfig } = useWallet();
  const isId = settings?.language === 'id';
  const selectedCurrency = (settings?.currency || 'USD').toUpperCase().trim();
  const [rateIdr, setRateIdr] = useState<number>(() => getStockMarketUsdIdrRate());
  const effectiveRateIdr = qrisConfig?.exchangeRateIdrPerUsd || rateIdr || 16250;

  // State
  const [stocksList, setStocksList] = useState<StockAsset[]>(() => {
    initStockMarketService();
    return getAllStocks();
  });

  const [activeTab, setActiveTab] = useState<'favorites' | 'stocks' | 'indonesia' | 'etfs' | 'commodities'>('stocks');
  const [activeFilterChip, setActiveFilterChip] = useState<'turnover' | 'popular' | 'earnings'>('turnover');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState<StockAsset | null>(null);

  // Sorting
  const [sortBy, setSortBy] = useState<'volume' | 'price' | 'change'>('volume');
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const [isPriceAlertOpen, setIsPriceAlertOpen] = useState(false);
  const [stockAlertsCount, setStockAlertsCount] = useState<number>(() => getActiveAlertsCount(undefined, 'stock'));

  // Background live update listener & immediate refresh on view mount
  useEffect(() => {
    const handleUpdate = (e: any) => {
      setRateIdr(getStockMarketUsdIdrRate());
      if (Array.isArray(e?.detail)) {
        setStocksList(e.detail);
      } else {
        setStocksList(getAllStocks());
      }
    };
    const syncAlerts = () => setStockAlertsCount(getActiveAlertsCount(undefined, 'stock'));
    syncAlerts();

    window.addEventListener('stocks-updated', handleUpdate);
    window.addEventListener('stocks-favorites-updated', handleUpdate);
    window.addEventListener('stock-market-config-updated', handleUpdate);
    window.addEventListener(STOCK_LOGO_UPDATED_EVENT, handleUpdate);
    window.addEventListener(PRICE_ALERTS_UPDATED_EVENT, syncAlerts);

    void syncStocksFromMarketApi(true);

    return () => {
      window.removeEventListener('stocks-updated', handleUpdate);
      window.removeEventListener('stocks-favorites-updated', handleUpdate);
      window.removeEventListener('stock-market-config-updated', handleUpdate);
      window.removeEventListener(STOCK_LOGO_UPDATED_EVENT, handleUpdate);
      window.removeEventListener(PRICE_ALERTS_UPDATED_EVENT, syncAlerts);
    };
  }, []);

  const handleToggleSort = (field: 'volume' | 'price' | 'change') => {
    NativeBridge.hapticFeedback('light');
    if (sortBy === field) {
      setSortDirection(prev => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortDirection('desc');
    }
  };

  // Filter and sort stocks
  const displayedStocks = useMemo(() => {
    let list = [...stocksList];

    // Category tab filter (strictly separate Global vs Indonesia IDX)
    if (activeTab === 'favorites') {
      list = list.filter(s => isStockFavorite(s.symbol));
    } else if (activeTab === 'stocks') {
      list = list.filter(s => s.region !== 'indonesia' && s.category === 'stock');
    } else if (activeTab === 'indonesia') {
      list = list.filter(s => s.region === 'indonesia');
    } else if (activeTab === 'etfs') {
      list = list.filter(s => s.region !== 'indonesia' && s.category === 'etf');
    } else if (activeTab === 'commodities') {
      list = list.filter(s => s.category === 'commodity');
    }

    // Sub-chip filter
    if (activeFilterChip === 'turnover') {
      list.sort((a, b) => b.volumeRawUsd - a.volumeRawUsd);
    } else if (activeFilterChip === 'popular') {
      list = list.filter(s => s.isPopular || s.turnoverRank <= 10);
    } else if (activeFilterChip === 'earnings') {
      // Sort by PE ratio / earnings volatility
      list.sort((a, b) => (b.peRatio || 0) - (a.peRatio || 0));
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        s =>
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q)
      );
    }

    // User explicit sorting override
    if (sortBy === 'price') {
      list.sort((a, b) => (sortDirection === 'desc' ? b.priceUsd - a.priceUsd : a.priceUsd - b.priceUsd));
    } else if (sortBy === 'change') {
      list.sort((a, b) => (sortDirection === 'desc' ? b.change24h - a.change24h : a.change24h - b.change24h));
    } else if (sortBy === 'volume' && activeFilterChip !== 'turnover') {
      list.sort((a, b) => (sortDirection === 'desc' ? b.volumeRawUsd - a.volumeRawUsd : a.volumeRawUsd - b.volumeRawUsd));
    }

    return list;
  }, [stocksList, activeTab, activeFilterChip, searchQuery, sortBy, sortDirection]);

  return (
    <div className="space-y-3 font-sans select-none pb-16">
      {/* 1. TOP APP BAR (Back, Title "Saham", Search Icon) - Exact Match to Screenshot 1 */}
      <div className="flex items-center justify-between px-1 pt-1 pb-1">
        {onBack ? (
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onBack();
            }}
            className="p-1.5 -ml-1.5 text-slate-300 hover:text-white rounded-full hover:bg-neutral-800 transition-colors"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        ) : (
          <div className="w-6" />
        )}

        <h2 className="text-xl font-extrabold text-white tracking-tight">
          {isId ? 'Saham' : 'Stocks'}
        </h2>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setIsPriceAlertOpen(true);
            }}
            className="relative p-1.5 text-slate-300 hover:text-[#00f0ff] rounded-full hover:bg-neutral-800 transition-colors"
            title={isId ? 'Peringatan Harga Saham & Futures' : 'Price Alerts'}
          >
            <BellRing className={`w-5 h-5 ${stockAlertsCount > 0 ? 'text-[#00f0ff]' : ''}`} />
            {stockAlertsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 bg-[#00f0ff] text-black text-[9px] font-black rounded-full flex items-center justify-center">
                {stockAlertsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setIsSearchOpen(!isSearchOpen);
            }}
            className="p-1.5 text-slate-300 hover:text-white rounded-full hover:bg-neutral-800 transition-colors"
            title={isId ? 'Cari Saham' : 'Search Stocks'}
          >
            <Search className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Inline Search Bar (if toggled) */}
      {isSearchOpen && (
        <div className="relative animate-fade-in">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={isId ? 'Cari saham, ETF, atau komoditas...' : 'Search stocks, ETFs, or commodities...'}
            className="w-full bg-[#161c24] border border-[#212835] rounded-2xl py-2.5 pl-10 pr-9 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* 2. TOP CATEGORIES (Favorit, Saham, Indonesia, ETFs, Komoditas) */}
      <div className="flex items-center gap-5 px-2 border-b border-[#141b24] text-sm font-bold overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveTab('favorites');
          }}
          className={`pb-2.5 transition-colors relative whitespace-nowrap shrink-0 ${
            activeTab === 'favorites'
              ? 'text-white font-black'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>{isId ? 'Favorit' : 'Favorites'}</span>
          {activeTab === 'favorites' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveTab('stocks');
          }}
          className={`pb-2.5 transition-colors relative whitespace-nowrap shrink-0 ${
            activeTab === 'stocks'
              ? 'text-white font-black'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>{isId ? 'Saham Global' : 'Global Stocks'}</span>
          {activeTab === 'stocks' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveTab('indonesia');
          }}
          className={`pb-2.5 transition-colors relative whitespace-nowrap shrink-0 ${
            activeTab === 'indonesia'
              ? 'text-white font-black'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Indonesia (IDX)</span>
          {activeTab === 'indonesia' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveTab('etfs');
          }}
          className={`pb-2.5 transition-colors relative whitespace-nowrap shrink-0 ${
            activeTab === 'etfs'
              ? 'text-white font-black'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>ETFs</span>
          {activeTab === 'etfs' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveTab('commodities');
          }}
          className={`pb-2.5 transition-colors relative whitespace-nowrap shrink-0 ${
            activeTab === 'commodities'
              ? 'text-white font-black'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>{isId ? 'Komoditas' : 'Commodities'}</span>
          {activeTab === 'commodities' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-white rounded-full" />
          )}
        </button>
      </div>

      {/* 3. FILTER SUB-CHIPS (Turnover, Terpopuler, Laporan Keuangan...) - Screenshot 1 */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveFilterChip('turnover');
          }}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 ${
            activeFilterChip === 'turnover'
              ? 'bg-[#182333] text-white border border-[#273852] shadow-sm'
              : 'bg-[#0f141c] text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          {isId ? 'Turnover' : 'Turnover'}
        </button>

        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveFilterChip('popular');
          }}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 ${
            activeFilterChip === 'popular'
              ? 'bg-[#182333] text-white border border-[#273852] shadow-sm'
              : 'bg-[#0f141c] text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          {isId ? 'Terpopuler' : 'Popular'}
        </button>

        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setActiveFilterChip('earnings');
          }}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors shrink-0 ${
            activeFilterChip === 'earnings'
              ? 'bg-[#182333] text-white border border-[#273852] shadow-sm'
              : 'bg-[#0f141c] text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          {isId ? 'Laporan Keuangan Ber...' : 'Earnings Reports'}
        </button>
      </div>

      {/* 4. SORTABLE TABLE HEADER (Nama | Volume, Harga terakhir, Perubahan 24j) - Screenshot 1 */}
      <div className="flex items-center justify-between px-2 pt-2 pb-1 text-[11px] font-sans text-slate-500 font-semibold border-b border-[#131b26]">
        <button
          type="button"
          onClick={() => handleToggleSort('volume')}
          className="flex items-center gap-1 hover:text-white text-left transition-colors"
        >
          <span>{isId ? 'Nama' : 'Name'}</span>
          <span className="text-slate-600">|</span>
          <span>{isId ? 'Volume' : 'Volume'}</span>
          <ArrowUpDown className="w-3 h-3 text-slate-400" />
        </button>

        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => handleToggleSort('price')}
            className="flex items-center gap-1 hover:text-white text-right transition-colors"
          >
            <span>{isId ? 'Harga terakhir' : 'Last Price'}</span>
            <ArrowUpDown className="w-3 h-3 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => handleToggleSort('change')}
            className="flex items-center gap-1 hover:text-white text-right w-20 justify-end transition-colors"
          >
            <span>{isId ? 'Perubahan 24j' : '24h Change'}</span>
            <ArrowUpDown className="w-3 h-3 text-slate-400" />
          </button>
        </div>
      </div>

      {/* 5. STOCKS LIST - Strictly Separated Global (USD) vs Indonesia (IDX / IDR) */}
      {(() => {
        const renderStockRow = (stock: StockAsset, regionMode: 'global' | 'indonesia') => {
          const isPositive = stock.change24h >= 0;
          const isIndo = regionMode === 'indonesia' || stock.region === 'indonesia';
          const computedIdr = stock.priceIdr || Math.round(stock.priceUsd * effectiveRateIdr);
          const effectiveUsd = isIndo && stock.priceIdr ? stock.priceIdr / effectiveRateIdr : stock.priceUsd;
          const displayPrice =
            selectedCurrency === 'IDR'
              ? isIndo
                ? `Rp${Math.round(computedIdr).toLocaleString('id-ID')}`
                : formatCurrency(effectiveUsd, { rateIdr: effectiveRateIdr })
              : selectedCurrency === 'USD' && !isIndo
              ? `$${formatStockUsd(effectiveUsd)}`
              : formatCurrency(effectiveUsd, { rateIdr: effectiveRateIdr });
          const displayVolume =
            Number.isFinite(stock.volumeRawUsd) && stock.volumeRawUsd > 0
              ? formatCompactCurrencyValue(stock.volumeRawUsd, selectedCurrency, { rateIdr: effectiveRateIdr })
              : stock.volume24h;

          return (
            <div
              key={stock.symbol}
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setSelectedStock(stock);
              }}
              className="py-3 px-2 flex items-center justify-between hover:bg-[#0f1622] rounded-2xl transition-colors cursor-pointer group"
            >
              {/* Left: Logo + Symbol + 24x7 badge + Name/Volume */}
              <div className="flex items-center gap-3 min-w-0">
                <StockLogo symbol={stock.symbol} logoUrl={stock.logoUrl} size={38} />

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-white group-hover:text-[#00f0ff] transition-colors">
                      {stock.symbol}
                    </span>

                    {isIndo && (
                      <span className="text-[10px] font-bold text-slate-400 font-mono shrink-0">
                        · IDX
                      </span>
                    )}

                    {/* 24x7 Badge */}
                    {stock.is24x7 && (
                      <span className="flex items-center gap-0.5 text-[9px] font-bold text-[#00e5ff] bg-[#00e5ff]/10 px-1 py-0.2 rounded font-mono shrink-0">
                        <Clock className="w-2.5 h-2.5" />
                        <span>24x7</span>
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-400 font-sans flex items-center gap-1 mt-0.5">
                    <span className="truncate max-w-[130px]">{stock.name}</span>
                    <span className="text-slate-600">|</span>
                    <span className="font-mono text-slate-400 tabular-nums">{displayVolume}</span>
                  </div>
                </div>
              </div>

              {/* Right: Last Price + 24h Change */}
              <div className="text-right shrink-0 min-w-[92px] tabular-nums">
                <div className="text-sm font-bold font-mono text-white tabular-nums">
                  <LivePriceFlash price={effectiveUsd} resetKey={stock.symbol}>
                    {displayPrice}
                  </LivePriceFlash>
                </div>
                <div
                  className={`text-xs font-bold font-mono mt-0.5 tabular-nums ${
                    isPositive ? 'text-[#00d182]' : 'text-[#ff3b69]'
                  }`}
                >
                  <LivePriceFlash price={effectiveUsd} resetKey={stock.symbol}>
                    {isPositive ? '+' : ''}{Number(stock.change24h || 0).toFixed(2)}%
                  </LivePriceFlash>
                </div>
              </div>
            </div>
          );
        };

        if (displayedStocks.length === 0) {
          return (
            <div className="py-12 text-center text-xs text-slate-500 space-y-2">
              <p>{isId ? 'Tidak ada saham yang cocok dengan filter.' : 'No stocks matched your filter.'}</p>
              {activeTab === 'favorites' && (
                <p className="text-[11px] text-slate-600">
                  {isId ? 'Tekan ikon bintang pada detail saham untuk menambahkannya ke favorit.' : 'Tap the star icon on any stock to add to favorites.'}
                </p>
              )}
            </div>
          );
        }

        if (activeTab === 'favorites') {
          const favGlobal = displayedStocks.filter(s => s.region !== 'indonesia');
          const favIndo = displayedStocks.filter(s => s.region === 'indonesia');

          return (
            <div className="space-y-4">
              {favGlobal.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-[#141d29]">
                    <span>{isId ? `Saham Global (${selectedCurrency})` : `Global Stocks (${selectedCurrency})`}</span>
                    <span className="font-mono text-slate-500">{favGlobal.length}</span>
                  </div>
                  <div className="divide-y divide-[#121924]">
                    {favGlobal.map(stock => renderStockRow(stock, 'global'))}
                  </div>
                </div>
              )}

              {favIndo.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-[#141d29]">
                    <span>{isId ? `Saham Indonesia (IDX / ${selectedCurrency})` : `Indonesia Stocks (IDX / ${selectedCurrency})`}</span>
                    <span className="font-mono text-slate-500">{favIndo.length}</span>
                  </div>
                  <div className="divide-y divide-[#121924]">
                    {favIndo.map(stock => renderStockRow(stock, 'indonesia'))}
                  </div>
                </div>
              )}
            </div>
          );
        }

        return (
          <div className="divide-y divide-[#121924]">
            {displayedStocks.map(stock =>
              renderStockRow(stock, activeTab === 'indonesia' ? 'indonesia' : 'global')
            )}
          </div>
        );
      })()}

      {/* 6. STOCK DETAIL & TRADING MODAL */}
      {selectedStock && (
        <StockDetailModal
          stock={selectedStock}
          isOpen={Boolean(selectedStock)}
          onClose={() => setSelectedStock(null)}
          onSelectOtherStock={setSelectedStock}
          allStocks={stocksList}
        />
      )}

      {/* 7. PRICE ALERTS MODAL */}
      <PriceAlertModal
        isOpen={isPriceAlertOpen}
        onClose={() => setIsPriceAlertOpen(false)}
        initialMarketType="stock"
        initialSymbol={stocksList[0]?.symbol || 'NVDA'}
      />
    </div>
  );
};
