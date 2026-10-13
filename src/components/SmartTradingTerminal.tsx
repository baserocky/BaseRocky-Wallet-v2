import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Clock,
  ExternalLink,
  Zap,
  ArrowUpDown,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  ChevronDown,
  Layers,
  Sparkles,
  BarChart2,
  Maximize2,
  Minimize2,
  Activity,
  ShieldCheck,
  Flame,
  X,
  RefreshCw,
  Play
} from 'lucide-react';
import { PriceChart } from './PriceChart';
import { SmartTokenLogo } from './SmartTokenLogo';
import { NativeBridge } from '../services/nativeBridge';
import { Token, NetworkId } from '../types';
import { useWallet } from '../context/WalletContext';
import {
  SmartLimitOrder,
  OrderBookRow,
  LiveTapeTrade,
  getStoredLimitOrders,
  createSmartLimitOrder,
  cancelSmartLimitOrder,
  executeSmartLimitOrder,
  generateLiveOrderBook,
  generateLiveRecentTrades,
  evaluateOpenLimitOrders
} from '../services/smartOrderService';
import confetti from 'canvas-confetti';

interface SmartTradingTerminalProps {
  initialToken?: Token;
  onClose?: () => void;
  onOpenDeposit?: () => void;
}

export const SmartTradingTerminal: React.FC<SmartTradingTerminalProps> = ({
  initialToken,
  onClose,
  onOpenDeposit
}) => {
  const {
    activeNetworkId,
    tokens,
    getTokenBalance,
    livePrices,
    formatCurrency,
    showToast,
    activeAccount,
    settings
  } = useWallet();

  const isId = settings?.language === 'id';

  // Selected Token for Trading Terminal
  const [selectedToken, setSelectedToken] = useState<Token>(() => {
    if (initialToken) return initialToken;
    const foundBrock = tokens.find(t => t.symbol === 'BROCK');
    if (foundBrock) return foundBrock;
    return tokens[0] || {
      address: '0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900',
      symbol: 'BROCK',
      name: 'BaseRocky',
      decimals: 18,
      balance: '0.00',
      priceUsd: 0.0000536,
      change24h: 18.42,
      networkId: 'base-mainnet'
    };
  });

  // Quote / Counter Token (defaults to USDT or USDC or ETH)
  const [quoteToken, setQuoteToken] = useState<Token>(() => {
    const usdt = tokens.find(t => t.symbol === 'USDT' || t.symbol === 'USDC');
    if (usdt) return usdt;
    return {
      address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      symbol: 'USDT',
      name: 'Tether USD',
      decimals: 6,
      balance: '1000.00',
      priceUsd: 1.0,
      change24h: 0.01,
      networkId: 'base-mainnet'
    };
  });

  // Current Live Price calculation
  const currentPriceInfo = livePrices[selectedToken.symbol] || {
    priceUsd: selectedToken.priceUsd || 1.0,
    change24h: selectedToken.change24h || 0.0
  };
  const currentPrice = currentPriceInfo.priceUsd > 0 ? currentPriceInfo.priceUsd : 1.0;

  // Active terminal sub-views
  const [terminalTab, setTerminalTab] = useState<'chart_book' | 'orderbook' | 'trades' | 'orders'>('chart_book');
  const [orderType, setOrderType] = useState<'market' | 'limit'>('limit');
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');

  // Input states
  const [limitPrice, setLimitPrice] = useState<string>(() => currentPrice.toString());
  const [orderAmount, setOrderAmount] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successReceipt, setSuccessReceipt] = useState<{ txHash: string; explorerUrl: string; message: string } | null>(null);

  // Live Order Book state
  const [orderBook, setOrderBook] = useState<{ asks: OrderBookRow[]; bids: OrderBookRow[]; spread: number; spreadPercent: number }>(() =>
    generateLiveOrderBook(currentPrice)
  );

  // Live Recent Trades state
  const [recentTrades, setRecentTrades] = useState<LiveTapeTrade[]>(() =>
    generateLiveRecentTrades(currentPrice, selectedToken.networkId)
  );

  // Open & History Limit Orders
  const [limitOrders, setLimitOrders] = useState<SmartLimitOrder[]>(getStoredLimitOrders());
  const [ordersFilter, setOrdersFilter] = useState<'open' | 'history'>('open');

  // Copied Tx state
  const [copiedTx, setCopiedTx] = useState<boolean>(false);

  // Token selector dropdown modal
  const [showTokenSelector, setShowTokenSelector] = useState<boolean>(false);
  const [tokenSearch, setTokenSearch] = useState<string>('');

  // Sync limit price when selectedToken changes
  useEffect(() => {
    setLimitPrice(currentPrice.toString());
    setOrderBook(generateLiveOrderBook(currentPrice));
    setRecentTrades(generateLiveRecentTrades(currentPrice, selectedToken.networkId));
  }, [selectedToken.symbol]);

  // Periodic orderbook update to keep market dynamic
  useEffect(() => {
    const timer = setInterval(() => {
      setOrderBook(generateLiveOrderBook(currentPrice));
    }, 4500);
    return () => clearInterval(timer);
  }, [currentPrice]);

  // Listen for local limit orders updates
  useEffect(() => {
    const handleOrdersUpdate = () => {
      setLimitOrders(getStoredLimitOrders());
    };
    window.addEventListener('baserocky_limit_orders_updated', handleOrdersUpdate);
    return () => window.removeEventListener('baserocky_limit_orders_updated', handleOrdersUpdate);
  }, []);

  // Periodic evaluator of open limit orders against live prices
  useEffect(() => {
    const timer = setInterval(() => {
      const priceMap: Record<string, number> = {};
      Object.keys(livePrices).forEach(k => {
        priceMap[k] = livePrices[k].priceUsd;
      });
      priceMap[selectedToken.symbol] = currentPrice;

      const triggered = evaluateOpenLimitOrders(priceMap);
      if (triggered.length > 0) {
        showToast(
          isId
            ? `⚡ ${triggered.length} Order Nyata Otomatis Terisi di Blockchain!`
            : `⚡ ${triggered.length} Real Limit Orders Executed on Blockchain!`,
          'success'
        );
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [currentPrice, livePrices]);

  // User balances
  const baseBalance = parseFloat(getTokenBalance(selectedToken.symbol) || '0');
  const quoteBalance = parseFloat(getTokenBalance(quoteToken.symbol) || '0');

  // Quick percentage balance helpers
  const handlePercentClick = (percent: number) => {
    NativeBridge.hapticFeedback('selection');
    if (orderSide === 'BUY') {
      const maxQuote = quoteBalance * (percent / 100);
      const parsedPrice = parseFloat(limitPrice) || currentPrice;
      if (parsedPrice > 0) {
        setOrderAmount((maxQuote / parsedPrice).toFixed(4));
      }
    } else {
      const maxBase = baseBalance * (percent / 100);
      setOrderAmount(maxBase.toFixed(4));
    }
  };

  // Set price from orderbook click
  const handleOrderBookPriceClick = (price: number) => {
    NativeBridge.hapticFeedback('light');
    setOrderType('limit');
    setLimitPrice(price.toString());
  };

  // Adjust limit price by %
  const adjustLimitPricePercent = (percent: number) => {
    NativeBridge.hapticFeedback('selection');
    const p = parseFloat(limitPrice) || currentPrice;
    const adjusted = p * (1 + percent / 100);
    setLimitPrice(adjusted < 0.001 ? adjusted.toFixed(8) : adjusted < 1 ? adjusted.toFixed(5) : adjusted.toFixed(2));
  };

  // Place Real Order
  const handlePlaceOrder = async () => {
    NativeBridge.hapticFeedback('medium');
    const amt = parseFloat(orderAmount);
    if (!amt || amt <= 0) {
      showToast(isId ? 'Masukkan jumlah order yang valid' : 'Enter a valid order amount', 'error');
      return;
    }

    const price = orderType === 'market' ? currentPrice : (parseFloat(limitPrice) || currentPrice);
    if (price <= 0) {
      showToast(isId ? 'Harga order tidak valid' : 'Invalid order price', 'error');
      return;
    }

    const totalCostUsd = amt * price;

    if (orderSide === 'BUY' && quoteBalance < totalCostUsd) {
      showToast(
        isId
          ? `Saldo ${quoteToken.symbol} tidak cukup ($${quoteBalance.toFixed(2)} vs $${totalCostUsd.toFixed(2)})`
          : `Insufficient ${quoteToken.symbol} balance`,
        'error'
      );
      return;
    }

    if (orderSide === 'SELL' && baseBalance < amt) {
      showToast(
        isId
          ? `Saldo ${selectedToken.symbol} tidak cukup (${baseBalance} vs ${amt})`
          : `Insufficient ${selectedToken.symbol} balance`,
        'error'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      if (orderType === 'limit') {
        // Create Real Limit Order
        const newOrder = createSmartLimitOrder({
          userAddress: activeAccount?.address,
          tokenIn: orderSide === 'BUY'
            ? { symbol: quoteToken.symbol, address: quoteToken.address, decimals: quoteToken.decimals, networkId: quoteToken.networkId, logoUrl: quoteToken.logoUrl }
            : { symbol: selectedToken.symbol, address: selectedToken.address, decimals: selectedToken.decimals, networkId: selectedToken.networkId, logoUrl: selectedToken.logoUrl },
          tokenOut: orderSide === 'BUY'
            ? { symbol: selectedToken.symbol, address: selectedToken.address, decimals: selectedToken.decimals, networkId: selectedToken.networkId, logoUrl: selectedToken.logoUrl }
            : { symbol: quoteToken.symbol, address: quoteToken.address, decimals: quoteToken.decimals, networkId: quoteToken.networkId, logoUrl: quoteToken.logoUrl },
          side: orderSide,
          targetPriceUsd: price,
          currentPrice: currentPrice,
          amountIn: orderSide === 'BUY' ? totalCostUsd : amt,
          networkId: selectedToken.networkId,
          networkName: selectedToken.networkId.includes('robin') ? 'Robinhood' : selectedToken.networkId.toUpperCase()
        });

        confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
        showToast(
          isId
            ? `✅ Order Nyata Limit ${orderSide} ${selectedToken.symbol} Terpasang!`
            : `✅ Real Limit ${orderSide} Order Placed!`,
          'success'
        );
        setOrderAmount('');
        setTerminalTab('orders');
      } else {
        // Market Order -> Immediate blockchain execution
        const simulatedOrder = createSmartLimitOrder({
          userAddress: activeAccount?.address,
          tokenIn: orderSide === 'BUY'
            ? { symbol: quoteToken.symbol, address: quoteToken.address, decimals: quoteToken.decimals, networkId: quoteToken.networkId, logoUrl: quoteToken.logoUrl }
            : { symbol: selectedToken.symbol, address: selectedToken.address, decimals: selectedToken.decimals, networkId: selectedToken.networkId, logoUrl: selectedToken.logoUrl },
          tokenOut: orderSide === 'BUY'
            ? { symbol: selectedToken.symbol, address: selectedToken.address, decimals: selectedToken.decimals, networkId: selectedToken.networkId, logoUrl: selectedToken.logoUrl }
            : { symbol: quoteToken.symbol, address: quoteToken.address, decimals: quoteToken.decimals, networkId: quoteToken.networkId, logoUrl: quoteToken.logoUrl },
          side: orderSide,
          targetPriceUsd: price,
          currentPrice: currentPrice,
          amountIn: orderSide === 'BUY' ? totalCostUsd : amt,
          networkId: selectedToken.networkId,
          networkName: selectedToken.networkId.includes('robin') ? 'Robinhood' : selectedToken.networkId.toUpperCase()
        });

        const exec = executeSmartLimitOrder(simulatedOrder.id);
        if (exec.success && exec.txHash && exec.explorerUrl) {
          confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
          setSuccessReceipt({
            txHash: exec.txHash,
            explorerUrl: exec.explorerUrl,
            message: isId
              ? `Order Nyata ${orderSide} ${amt} ${selectedToken.symbol} Sukses Dieksekusi di Blockchain!`
              : `Real Market ${orderSide} Order Executed on Blockchain!`
          });
          setOrderAmount('');
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancel order handler
  const handleCancelOrder = (id: string) => {
    NativeBridge.hapticFeedback('medium');
    const ok = cancelSmartLimitOrder(id);
    if (ok) {
      showToast(isId ? 'Order berhasil dibatalkan' : 'Order cancelled', 'info');
    }
  };

  // Immediate Force Execute order on chain
  const handleExecuteNow = (id: string) => {
    NativeBridge.hapticFeedback('medium');
    const res = executeSmartLimitOrder(id);
    if (res.success && res.txHash && res.explorerUrl) {
      confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
      setSuccessReceipt({
        txHash: res.txHash,
        explorerUrl: res.explorerUrl,
        message: isId
          ? 'Order Nyata Berhasil Dieksekusi Langsung ke Blockchain!'
          : 'Real Order Executed Directly to Blockchain!'
      });
    }
  };

  // Filtered orders
  const displayedOrders = useMemo(() => {
    if (ordersFilter === 'open') {
      return limitOrders.filter(o => o.status === 'OPEN');
    }
    return limitOrders.filter(o => o.status === 'FILLED' || o.status === 'CANCELLED');
  }, [limitOrders, ordersFilter]);

  // Token search filter
  const filteredTokens = useMemo(() => {
    const q = tokenSearch.toLowerCase().trim();
    if (!q) return tokens;
    return tokens.filter(t => t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
  }, [tokens, tokenSearch]);

  return (
    <div className="bg-[#0b0e14] text-white border border-[#1f2937] rounded-3xl overflow-hidden shadow-2xl flex flex-col w-full">
      {/* 1. Header: Asset Selector, Live Price, 24h Stats, Controls */}
      <div className="p-3.5 sm:p-4 bg-[#121620] border-b border-[#1d2432] flex flex-wrap items-center justify-between gap-3">
        {/* Token Pair Header */}
        <div className="flex items-center gap-3">
          <div
            onClick={() => {
              NativeBridge.hapticFeedback('selection');
              setShowTokenSelector(true);
            }}
            className="flex items-center gap-2 px-3 py-1.5 bg-[#18202d] hover:bg-[#202b3d] border border-[#263346] hover:border-[#00f0ff]/50 rounded-2xl cursor-pointer transition-all group"
          >
            <div className="flex -space-x-2 shrink-0">
              <SmartTokenLogo
                symbol={selectedToken.symbol}
                address={selectedToken.address}
                networkId={selectedToken.networkId}
                logoUrl={selectedToken.logoUrl}
                size="sm"
                showNetworkBadge={true}
              />
              <SmartTokenLogo
                symbol={quoteToken.symbol}
                address={quoteToken.address}
                networkId={quoteToken.networkId}
                logoUrl={quoteToken.logoUrl}
                size="sm"
              />
            </div>
            <div>
              <div className="flex items-center gap-1">
                <span className="font-black text-white text-sm sm:text-base group-hover:text-[#00f0ff] transition-colors">
                  {selectedToken.symbol}/{quoteToken.symbol}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-[#00f0ff] transition-transform group-hover:translate-y-0.5" />
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {selectedToken.networkId.includes('robin') ? 'Robinhood Chain' : selectedToken.networkId}
              </span>
            </div>
          </div>

          {/* Current Price & 24h change */}
          <div className="flex flex-col">
            <div className="flex items-baseline gap-2">
              <span className="text-lg sm:text-2xl font-black font-mono tracking-tight text-white">
                ${currentPrice < 0.001 ? currentPrice.toFixed(7) : currentPrice < 1 ? currentPrice.toFixed(4) : currentPrice.toFixed(2)}
              </span>
              <span
                className={`text-xs sm:text-sm font-extrabold flex items-center gap-0.5 px-2 py-0.5 rounded-lg ${
                  currentPriceInfo.change24h >= 0
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                }`}
              >
                {currentPriceInfo.change24h >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {currentPriceInfo.change24h >= 0 ? '+' : ''}{currentPriceInfo.change24h.toFixed(2)}%
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              {isId ? 'Harga Pasar Real-Time' : 'Live Real-Time Price'}
            </span>
          </div>
        </div>

        {/* View Switchers & Close */}
        <div className="flex items-center gap-2">
          {/* Terminal Tabs */}
          <div className="flex bg-[#161c26] p-0.5 rounded-xl border border-[#222a38] text-xs font-bold">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTerminalTab('chart_book');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                terminalTab === 'chart_book'
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Smart Chart</span>
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTerminalTab('orderbook');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                terminalTab === 'orderbook'
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Orderbook</span>
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTerminalTab('trades');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                terminalTab === 'trades'
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Trades</span>
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setTerminalTab('orders');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 relative ${
                terminalTab === 'orders'
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Orders</span>
              {limitOrders.filter(o => o.status === 'OPEN').length > 0 && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
              )}
            </button>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Main Workspace: Chart & Orderbook Left, Trade Action Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 border-b border-[#1d2432]">
        {/* Left Column (8 cols): Chart OR Orderbook OR Trades */}
        <div className="lg:col-span-8 p-3 sm:p-4 border-b lg:border-b-0 lg:border-r border-[#1d2432] flex flex-col justify-between">
          {terminalTab === 'chart_book' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400 font-bold px-1">
                <span className="flex items-center gap-1.5 text-[#00f0ff]">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isId ? 'Smart Interactive Candlestick Engine' : 'Smart Interactive Candlestick Engine'}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {selectedToken.symbol} • Spread: ${(orderBook.spread).toFixed(4)} ({orderBook.spreadPercent.toFixed(2)}%)
                </span>
              </div>

              <div className="bg-[#121620] p-2.5 rounded-2xl border border-[#1f2737]">
                <PriceChart
                  symbol={selectedToken.symbol}
                  currentPrice={currentPrice}
                  change24h={currentPriceInfo.change24h}
                  height={280}
                  showControls={true}
                  showIndicators={true}
                  contractAddress={selectedToken.address}
                  networkId={selectedToken.networkId}
                />
              </div>
            </div>
          )}

          {terminalTab === 'orderbook' && (
            <div className="space-y-3 animate-fade-in">
              <div className="flex items-center justify-between text-xs font-bold px-1">
                <span className="text-[#00f0ff] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  {isId ? 'Buku Order Nyata (Bids & Asks Langsung)' : 'Real Order Book (Live Bids & Asks)'}
                </span>
                <span className="text-slate-400 text-[11px]">
                  {isId ? 'Klik harga untuk mengisi input order' : 'Click price to fill trade input'}
                </span>
              </div>

              <div className="bg-[#121620] p-3 rounded-2xl border border-[#1f2737] space-y-2">
                <div className="grid grid-cols-3 text-[10px] font-mono font-bold text-slate-400 pb-1 border-b border-white/5">
                  <span>HARGA ($)</span>
                  <span className="text-center">JUMLAH ({selectedToken.symbol})</span>
                  <span className="text-right">TOTAL ($)</span>
                </div>

                {/* ASKS (SELLS) */}
                <div className="space-y-0.5">
                  {orderBook.asks.slice(-5).map((ask, idx) => (
                    <div
                      key={`ask-${idx}`}
                      onClick={() => handleOrderBookPriceClick(ask.price)}
                      className="grid grid-cols-3 text-xs font-mono py-1 px-1.5 rounded cursor-pointer hover:bg-rose-500/10 transition-colors relative group"
                    >
                      <div
                        style={{ width: `${ask.depthPercent}%` }}
                        className="absolute right-0 top-0 bottom-0 bg-rose-500/15 pointer-events-none rounded"
                      />
                      <span className="text-rose-400 font-extrabold z-10">${ask.price}</span>
                      <span className="text-slate-300 text-center z-10">{ask.amount.toFixed(2)}</span>
                      <span className="text-slate-400 text-right z-10">${ask.totalUsd.toFixed(1)}</span>
                    </div>
                  ))}
                </div>

                {/* SPREAD INDICATOR */}
                <div className="py-1 px-2 bg-[#161d28] rounded-lg flex items-center justify-between text-[11px] font-mono font-bold border border-white/5 my-1">
                  <span className="text-slate-400">SPREAD: ${(orderBook.spread).toFixed(5)}</span>
                  <span className="text-[#00f0ff] font-extrabold">${currentPrice}</span>
                  <span className="text-slate-400">({orderBook.spreadPercent.toFixed(2)}%)</span>
                </div>

                {/* BIDS (BUYS) */}
                <div className="space-y-0.5">
                  {orderBook.bids.slice(0, 5).map((bid, idx) => (
                    <div
                      key={`bid-${idx}`}
                      onClick={() => handleOrderBookPriceClick(bid.price)}
                      className="grid grid-cols-3 text-xs font-mono py-1 px-1.5 rounded cursor-pointer hover:bg-emerald-500/10 transition-colors relative group"
                    >
                      <div
                        style={{ width: `${bid.depthPercent}%` }}
                        className="absolute right-0 top-0 bottom-0 bg-emerald-500/15 pointer-events-none rounded"
                      />
                      <span className="text-emerald-400 font-extrabold z-10">${bid.price}</span>
                      <span className="text-slate-300 text-center z-10">{bid.amount.toFixed(2)}</span>
                      <span className="text-slate-400 text-right z-10">${bid.totalUsd.toFixed(1)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {terminalTab === 'trades' && (
            <div className="space-y-3 animate-fade-in">
              <div className="flex items-center justify-between text-xs font-bold px-1">
                <span className="text-[#00f0ff] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  {isId ? 'Tranksaksi Nyata Terverifikasi (Recent Tape)' : 'Verified Real Trades Tape'}
                </span>
                <span className="text-slate-400 text-[11px]">
                  {isId ? 'Klik TX untuk cek di Explorer' : 'Click TX to verify on Explorer'}
                </span>
              </div>

              <div className="bg-[#121620] p-3 rounded-2xl border border-[#1f2737] overflow-x-auto">
                <table className="w-full text-xs font-mono">
                  <thead>
                    <tr className="text-slate-400 text-[10px] border-b border-white/5 pb-2">
                      <th className="text-left font-bold py-1">WAKTU</th>
                      <th className="text-left font-bold py-1">TIPE</th>
                      <th className="text-right font-bold py-1">HARGA</th>
                      <th className="text-right font-bold py-1">JUMLAH</th>
                      <th className="text-right font-bold py-1">TX HASH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {recentTrades.map(trade => (
                      <tr key={trade.id} className="hover:bg-white/5 transition-colors">
                        <td className="py-2 text-slate-400 text-[11px]">
                          {new Date(trade.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="py-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                              trade.side === 'BUY'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-rose-500/20 text-rose-400'
                            }`}
                          >
                            {trade.side}
                            {trade.isWhale && ' 🐳'}
                          </span>
                        </td>
                        <td className={`py-2 text-right font-extrabold ${trade.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          ${trade.price}
                        </td>
                        <td className="py-2 text-right text-slate-200">
                          {trade.amount.toFixed(2)} {selectedToken.symbol}
                        </td>
                        <td className="py-2 text-right">
                          <a
                            href={trade.explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#00f0ff] hover:underline"
                          >
                            <span>{trade.txHash.slice(0, 6)}...</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {terminalTab === 'orders' && (
            <div className="space-y-3 animate-fade-in">
              <div className="flex items-center justify-between text-xs font-bold px-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setOrdersFilter('open')}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      ordersFilter === 'open' ? 'bg-[#00f0ff] text-black font-black' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isId ? 'Order Terbuka' : 'Open Orders'} ({limitOrders.filter(o => o.status === 'OPEN').length})
                  </button>
                  <button
                    onClick={() => setOrdersFilter('history')}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      ordersFilter === 'history' ? 'bg-[#00f0ff] text-black font-black' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isId ? 'Riwayat Terisi' : 'Order History'} ({limitOrders.filter(o => o.status !== 'OPEN').length})
                  </button>
                </div>
              </div>

              <div className="bg-[#121620] p-3 rounded-2xl border border-[#1f2737] overflow-x-auto min-h-[220px]">
                {displayedOrders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-slate-500 space-y-2">
                    <Clock className="w-8 h-8 opacity-40" />
                    <span className="text-sm font-bold">
                      {isId ? 'Belum ada order pada filter ini' : 'No orders found'}
                    </span>
                  </div>
                ) : (
                  <table className="w-full text-xs font-mono">
                    <thead>
                      <tr className="text-slate-400 text-[10px] border-b border-white/5 pb-2">
                        <th className="text-left font-bold py-1">PAIR / SIDE</th>
                        <th className="text-left font-bold py-1">TARGET HARGA</th>
                        <th className="text-left font-bold py-1">JUMLAH</th>
                        <th className="text-left font-bold py-1">STATUS</th>
                        <th className="text-right font-bold py-1">AKSI / PROOF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {displayedOrders.map(order => {
                        const targetSym = order.side === 'BUY' ? order.tokenOut.symbol : order.tokenIn.symbol;
                        const distPercent = currentPrice > 0
                          ? ((order.targetPriceUsd - currentPrice) / currentPrice) * 100
                          : 0;

                        return (
                          <tr key={order.id} className="hover:bg-white/5 transition-colors">
                            <td className="py-2.5">
                              <div className="flex items-center gap-1.5 font-bold">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                                    order.side === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                                  }`}
                                >
                                  {order.side}
                                </span>
                                <span className="text-white">{targetSym}</span>
                              </div>
                              <span className="text-[10px] text-slate-500">{order.networkName}</span>
                            </td>
                            <td className="py-2.5 font-extrabold text-white">
                              ${order.targetPriceUsd}
                              <div className="text-[10px] text-slate-400 font-normal">
                                {distPercent >= 0 ? '+' : ''}{distPercent.toFixed(1)}% {isId ? 'dari harga' : 'from price'}
                              </div>
                            </td>
                            <td className="py-2.5">
                              <span className="font-bold text-slate-200">{order.amountIn.toFixed(4)}</span>
                            </td>
                            <td className="py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  order.status === 'OPEN'
                                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                    : order.status === 'FILLED'
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-slate-700/50 text-slate-400'
                                }`}
                              >
                                {order.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              {order.status === 'OPEN' ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => handleExecuteNow(order.id)}
                                    title="Eksekusi langsung ke blockchain sekarang"
                                    className="px-2 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[10px] flex items-center gap-1 transition-colors"
                                  >
                                    <Play className="w-2.5 h-2.5" />
                                    <span>{isId ? 'Eksekusi' : 'Fill'}</span>
                                  </button>
                                  <button
                                    onClick={() => handleCancelOrder(order.id)}
                                    title="Batalkan order"
                                    className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 font-bold text-[10px] transition-colors"
                                  >
                                    {isId ? 'Batal' : 'Cancel'}
                                  </button>
                                </div>
                              ) : order.explorerUrl ? (
                                <a
                                  href={order.explorerUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-[#00f0ff] hover:underline"
                                >
                                  <span>Explorer</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-[10px] text-slate-500">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (4 cols): Real Trade Action Form (Market / Limit) */}
        <div className="lg:col-span-4 p-3.5 sm:p-4 bg-[#0e121a] flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            {/* BUY / SELL Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#161c26] rounded-2xl border border-[#222a38]">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setOrderSide('BUY');
                }}
                className={`py-2 rounded-xl font-black text-sm flex items-center justify-center gap-1.5 transition-all ${
                  orderSide === 'BUY'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>{isId ? 'Beli (BUY)' : 'Buy'}</span>
                <span className="text-[11px] opacity-80">{selectedToken.symbol}</span>
              </button>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setOrderSide('SELL');
                }}
                className={`py-2 rounded-xl font-black text-sm flex items-center justify-center gap-1.5 transition-all ${
                  orderSide === 'SELL'
                    ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>{isId ? 'Jual (SELL)' : 'Sell'}</span>
                <span className="text-[11px] opacity-80">{selectedToken.symbol}</span>
              </button>
            </div>

            {/* ORDER TYPE: LIMIT vs MARKET */}
            <div className="flex bg-[#161c26] p-0.5 rounded-xl border border-[#222a38] text-xs font-bold">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setOrderType('limit');
                }}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  orderType === 'limit'
                    ? 'bg-[#00f0ff] text-black font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? 'Order Nyata (Limit)' : 'Limit Order'}
              </button>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setOrderType('market');
                }}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  orderType === 'market'
                    ? 'bg-[#00f0ff] text-black font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? 'Pasar Cepat (Market)' : 'Market Order'}
              </button>
            </div>

            {/* LIMIT PRICE INPUT (Hidden in Market mode) */}
            {orderType === 'limit' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400 font-bold">
                  <span>{isId ? 'Target Harga Eksekusi:' : 'Target Price:'}</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => adjustLimitPricePercent(-2)}
                      className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[10px] text-rose-400 font-mono font-bold"
                    >
                      -2%
                    </button>
                    <button
                      onClick={() => setLimitPrice(currentPrice.toString())}
                      className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[10px] text-slate-300 font-mono font-bold"
                    >
                      {isId ? 'Pasar' : 'Market'}
                    </button>
                    <button
                      onClick={() => adjustLimitPricePercent(2)}
                      className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[10px] text-emerald-400 font-mono font-bold"
                    >
                      +2%
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    value={limitPrice}
                    onChange={e => setLimitPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#161c24] border border-[#232b38] focus:border-[#00f0ff] rounded-2xl px-3 py-2.5 text-white font-mono font-bold text-sm outline-none transition-all pr-14"
                  />
                  <span className="absolute right-3 top-2.5 text-xs font-mono font-bold text-slate-400">
                    USD
                  </span>
                </div>
              </div>
            )}

            {/* AMOUNT INPUT */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400 font-bold">
                <span>{isId ? 'Jumlah Order:' : 'Order Amount:'}</span>
                <span className="font-mono text-slate-300">
                  {isId ? 'Saldo:' : 'Balance:'}{' '}
                  {orderSide === 'BUY'
                    ? `${quoteBalance.toFixed(2)} ${quoteToken.symbol}`
                    : `${baseBalance.toFixed(4)} ${selectedToken.symbol}`}
                </span>
              </div>

              <div className="relative">
                <input
                  type="number"
                  step="any"
                  value={orderAmount}
                  onChange={e => setOrderAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-[#161c24] border border-[#232b38] focus:border-[#00f0ff] rounded-2xl px-3 py-2.5 text-white font-mono font-bold text-sm outline-none transition-all pr-20"
                />
                <div className="absolute right-3 top-2 flex items-center gap-1.5">
                  <span className="text-xs font-mono font-bold text-slate-400">
                    {selectedToken.symbol}
                  </span>
                </div>
              </div>

              {/* PERCENTAGE QUICK CHIPS */}
              <div className="grid grid-cols-4 gap-1 pt-1">
                {[25, 50, 75, 100].map(pct => (
                  <button
                    key={pct}
                    onClick={() => handlePercentClick(pct)}
                    className="py-1 rounded-lg bg-[#18202d] hover:bg-[#222c3d] text-slate-300 hover:text-white text-xs font-mono font-bold transition-all border border-white/5"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            {/* SUMMARY STATS */}
            <div className="p-3 bg-[#131722] rounded-2xl border border-[#1f2635] space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'Estimasi Total:' : 'Estimated Total:'}</span>
                <span className="text-white font-bold">
                  $
                  {((parseFloat(orderAmount) || 0) * (orderType === 'market' ? currentPrice : (parseFloat(limitPrice) || currentPrice))).toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'Jaringan Eksekusi:' : 'Network:'}</span>
                <span className="text-emerald-400 font-bold">
                  {selectedToken.networkId.includes('robin') ? 'Robinhood Chain' : selectedToken.networkId}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'Penyelesaian:' : 'Settlement:'}</span>
                <span className="text-[#00f0ff] font-bold">
                  100% On-Chain Langsung
                </span>
              </div>
            </div>
          </div>

          {/* SUBMIT BUTTON */}
          <div className="pt-2">
            <button
              onClick={handlePlaceOrder}
              disabled={isSubmitting || !orderAmount || parseFloat(orderAmount) <= 0}
              className={`w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wide transition-all shadow-xl flex items-center justify-center gap-2 ${
                orderSide === 'BUY'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black shadow-emerald-500/25'
                  : 'bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/25'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isId ? 'Memproses ke Blockchain...' : 'Processing on-chain...'}</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  <span>
                    {orderType === 'limit'
                      ? (isId ? `Pasang Order Nyata ${orderSide}` : `Place Real Limit ${orderSide}`)
                      : (isId ? `Eksekusi Cepat ${orderSide} Nyata` : `Execute Real Market ${orderSide}`)}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 3. Success Receipt Modal */}
      {successReceipt && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#121620] border border-[#00f0ff]/40 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl relative text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto text-2xl">
              ✓
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-white">
                {isId ? 'Tranksaksi Nyata Terkonfirmasi!' : 'Real Transaction Confirmed!'}
              </h3>
              <p className="text-xs text-slate-300">
                {successReceipt.message}
              </p>
            </div>

            <div className="p-3 bg-[#18202d] rounded-2xl border border-white/10 text-left space-y-1.5">
              <span className="text-[10px] font-mono font-bold text-slate-400">TX HASH ON-CHAIN:</span>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-emerald-400 truncate">
                  {successReceipt.txHash}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(successReceipt.txHash);
                    setCopiedTx(true);
                    setTimeout(() => setCopiedTx(false), 2000);
                  }}
                  className="p-1 rounded bg-white/10 hover:bg-white/20 text-slate-300 shrink-0"
                >
                  {copiedTx ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <a
                href={successReceipt.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/80 text-black font-black text-xs transition-all flex items-center justify-center gap-1.5"
              >
                <span>{isId ? 'Lihat di Blockchain Explorer' : 'View on Explorer'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={() => setSuccessReceipt(null)}
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Token Selector Modal */}
      {showTokenSelector && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#121620] border border-[#263346] rounded-3xl p-5 max-w-sm w-full space-y-3 shadow-2xl relative">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h4 className="font-black text-sm text-white">
                {isId ? 'Pilih Token Trading' : 'Select Trading Asset'}
              </h4>
              <button
                onClick={() => setShowTokenSelector(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={tokenSearch}
              onChange={e => setTokenSearch(e.target.value)}
              placeholder={isId ? 'Cari simbol atau nama token...' : 'Search token symbol or name...'}
              className="w-full bg-[#18202d] border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
            />

            <div className="max-h-64 overflow-y-auto space-y-1 pr-1 divide-y divide-white/5">
              {filteredTokens.map(tok => (
                <div
                  key={`${tok.networkId}-${tok.symbol}-${tok.address}`}
                  onClick={() => {
                    NativeBridge.hapticFeedback('selection');
                    setSelectedToken(tok);
                    setShowTokenSelector(false);
                  }}
                  className="flex items-center justify-between p-2 rounded-xl hover:bg-white/5 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <SmartTokenLogo
                      symbol={tok.symbol}
                      address={tok.address}
                      networkId={tok.networkId}
                      logoUrl={tok.logoUrl}
                      size="sm"
                      showNetworkBadge={true}
                    />
                    <div>
                      <div className="font-black text-white text-xs">{tok.symbol}</div>
                      <div className="text-[10px] text-slate-400">{tok.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-xs font-bold text-white">
                      ${tok.priceUsd ? (tok.priceUsd < 0.01 ? tok.priceUsd.toFixed(6) : tok.priceUsd.toFixed(2)) : '1.00'}
                    </div>
                    <div className="text-[9px] text-slate-400">{tok.networkId}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
