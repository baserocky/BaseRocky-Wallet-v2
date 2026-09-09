import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Zap,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  X,
  RefreshCw,
  DollarSign,
  Wallet,
  Percent,
  Clock,
  BarChart2,
  LineChart as LineChartIcon,
  CandlestickChart,
  Search,
  Sparkles,
  Sliders,
  Timer,
  Star,
  ArrowLeft,
  Settings2,
  SlidersHorizontal,
  Maximize2,
  Info,
  CheckCircle2,
  Layers,
  HelpCircle,
  MoreHorizontal,
  PlusCircle,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownRight,
  SlidersVertical,
  Briefcase,
  Bot
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { FUTURES_PAIRS_CATALOG, LivePriceData } from '../services/liveMarket';
import { ChartTimeframe } from '../services/chartData';
import { PriceChart } from './PriceChart';
import { CryptoIcon } from './CryptoIcon';
import { getAllFuturesPairs } from '../services/tradingBotService';
import { AddFuturesPairModal } from './AddFuturesPairModal';
import { TradingBotModal } from './TradingBotModal';
import { FuturesMarketPair } from '../types';

interface FuturesTradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPair?: string;
}

interface ActiveBinaryTrade {
  id: string;
  symbol: string;
  side: 'call' | 'put';
  strikePrice: number;
  marginUsd: number;
  durationSeconds: number;
  secondsRemaining: number;
  payoutMultiplier: number;
  openedAt: number;
}

interface OrderBookRow {
  price: number;
  amount: number;
  total: number;
  depthPct: number;
}

// Coin metadata info for the "About [Coin]" section (like Bitget Wallet)
const COIN_ABOUT_DATA: Record<string, {
  name: string;
  description: string;
  consensus: string;
  maxSupply: string;
  issueDate: string;
  whitepaper: string;
}> = {
  BTC: {
    name: 'Bitcoin',
    description: 'Bitcoin originated from the white paper published by Satoshi Nakamoto in 2008, established jointly by the anonymous author and early cypherpunk developers. As the first decentralized digital currency, Bitcoin operates without central authorities or intermediaries.',
    consensus: 'Proof-of-Work (PoW) SHA-256',
    maxSupply: '21,000,000 BTC',
    issueDate: '2009-01-03',
    whitepaper: 'https://bitcoin.org/bitcoin.pdf'
  },
  ETH: {
    name: 'Ethereum',
    description: 'Ethereum is a decentralized open-source blockchain with smart contract functionality. Conceived in 2013 by programmer Vitalik Buterin, Ethereum serves as the foundational compute layer for decentralized finance (DeFi) and web3 applications.',
    consensus: 'Proof-of-Stake (PoS)',
    maxSupply: 'Dynamic / Deflationary',
    issueDate: '2015-07-30',
    whitepaper: 'https://ethereum.org/en/whitepaper/'
  },
  BROCK: {
    name: 'Bitrock',
    description: 'Bitrock is an Ethereum IBC sidechain with native zero-gas or near-zero gas architecture and built-in DEX with multi-chain swap capabilities. Engineered for ultra-fast finality and decentralized interoperability.',
    consensus: 'Proof-of-Authority / IBFT 2.0',
    maxSupply: '100,000,000 BROCK',
    issueDate: '2023-07-14',
    whitepaper: 'https://bit-rock.io'
  },
  SOL: {
    name: 'Solana',
    description: 'Solana is a high-performance blockchain supporting builders worldwide to create crypto apps that scale. Leveraging Proof-of-History (PoH) consensus combined with Proof-of-Stake for sub-second block times and minimal transaction fees.',
    consensus: 'Proof-of-History (PoH) + PoS',
    maxSupply: 'Inflationary (Decaying Schedule)',
    issueDate: '2020-03-16',
    whitepaper: 'https://solana.com'
  },
  BNB: {
    name: 'BNB Chain',
    description: 'BNB powers the BNB Chain ecosystem. Created initially as an ERC-20 token in 2017, BNB is used for transaction fees, staking governance, decentralized liquidity provision, and ecosystem operations across BSC.',
    consensus: 'Proof of Staked Authority (PoSA)',
    maxSupply: '200,000,000 (Deflationary Auto-Burn)',
    issueDate: '2017-07-08',
    whitepaper: 'https://bnbchain.org'
  },
  DOGE: {
    name: 'Dogecoin',
    description: 'Dogecoin is an open-source peer-to-peer cryptocurrency created by Billy Markus and Jackson Palmer. Based on Scrypt algorithm with rapid block validation and low transaction overhead.',
    consensus: 'Proof-of-Work (AuxPoW Scrypt)',
    maxSupply: 'Infinite (Fixed annual issuance)',
    issueDate: '2013-12-06',
    whitepaper: 'https://dogecoin.com'
  },
  PEPE: {
    name: 'Pepe',
    description: 'Pepe is a deflationary memecoin launched on Ethereum as a tribute to the Pepe the Frog internet meme created by Matt Furie. The project aims to capitalize on the popularity of meme coins through zero taxes and burning mechanisms.',
    consensus: 'Ethereum ERC-20',
    maxSupply: '420,690,000,000,000',
    issueDate: '2023-04-14',
    whitepaper: 'https://pepe.vip'
  },
  XRP: {
    name: 'XRP Ledger',
    description: 'XRP is the native token of XRP Ledger, an open-source, public blockchain designed to facilitate faster and cheaper cross-border real-time settlements and liquidity transfers between financial institutions.',
    consensus: 'Federated Consensus (UNL)',
    maxSupply: '100,000,000,000 XRP',
    issueDate: '2012-06-02',
    whitepaper: 'https://xrpl.org'
  }
};

export const FuturesTradingModal: React.FC<FuturesTradingModalProps> = ({
  isOpen,
  onClose,
  initialPair = 'BTC/USDT'
}) => {
  const {
    livePrices,
    tokens,
    activeAccount,
    futuresPositions,
    futuresConfig,
    openFuturesPosition,
    closeFuturesPosition,
    updatePositionTpSl,
    formatCurrency,
    showToast
  } = useWallet();

  // Primary view screen: 'chart' (Bitget Overview & Chart) or 'trade' (Bitget Trade screen with Orderbook & Controls)
  const [viewMode, setViewMode] = useState<'chart' | 'trade'>('chart');

  // Selected trading pair & custom listing support
  const [futuresPairsList, setFuturesPairsList] = useState<FuturesMarketPair[]>(() => getAllFuturesPairs());
  const [selectedPairSymbol, setSelectedPairSymbol] = useState<string>(initialPair);
  const [isPairDropdownOpen, setIsPairDropdownOpen] = useState<boolean>(false);
  const [pairSearchQuery, setPairSearchQuery] = useState<string>('');
  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const [isStatsExpanded, setIsStatsExpanded] = useState<boolean>(false);
  const [isAddPairModalOpen, setIsAddPairModalOpen] = useState<boolean>(false);
  const [isBotModalOpen, setIsBotModalOpen] = useState<boolean>(false);
  const [botModalTab, setBotModalTab] = useState<'signals' | 'onchain_sniper' | 'memecoin'>('signals');

  // Listen to custom pairs additions/removals
  useEffect(() => {
    const handleUpdate = () => {
      setFuturesPairsList(getAllFuturesPairs());
    };
    window.addEventListener('futures-pairs-updated', handleUpdate);
    return () => window.removeEventListener('futures-pairs-updated', handleUpdate);
  }, []);

  // Main page tab on chart screen: 'overview' | 'positions'
  const [activeTab, setActiveTab] = useState<'overview' | 'positions'>('overview');

  // Trade screen bottom tab: 'positions' | 'orders'
  const [tradeBottomTab, setTradeBottomTab] = useState<'positions' | 'orders'>('positions');

  // Timeframe selector
  const [chartTimeframe, setChartTimeframe] = useState<ChartTimeframe>('1H');

  // Full Orderbook Drawer / Modal
  const [isOrderBookModalOpen, setIsOrderBookModalOpen] = useState<boolean>(false);
  const [orderBookSubTab, setOrderBookSubTab] = useState<'orderbook' | 'trades'>('orderbook');

  // Trade Form States
  const [tradingEngineMode, setTradingEngineMode] = useState<'futures' | 'binary'>('futures');
  const [orderSide, setOrderSide] = useState<'long' | 'short'>('long');
  const [orderType, setOrderType] = useState<'market' | 'limit'>('market');
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [marginMode, setMarginMode] = useState<'cross' | 'isolated'>('cross');
  const [leverage, setLeverage] = useState<number>(10);
  const [isLeverageModalOpen, setIsLeverageModalOpen] = useState<boolean>(false);

  // Unit mode: 'BTC' (Base asset) or 'USDT'
  const [amountUnit, setAmountUnit] = useState<'BASE' | 'USDT'>('BASE');
  const [amountInput, setAmountInput] = useState<string>('');
  const [sliderPercentage, setSliderPercentage] = useState<number>(0);
  const [collateralTokenSymbol, setCollateralTokenSymbol] = useState<string>('USDT');

  // Order Book Precision Selector
  const [orderBookPrecision, setOrderBookPrecision] = useState<string>('0.1');
  const [isPrecisionMenuOpen, setIsPrecisionMenuOpen] = useState<boolean>(false);

  // Take Profit / Stop Loss Modal
  const [isTpSlModalOpen, setIsTpSlModalOpen] = useState<boolean>(false);
  const [enableTpSl, setEnableTpSl] = useState<boolean>(false);
  const [takeProfitInput, setTakeProfitInput] = useState<string>('');
  const [stopLossInput, setStopLossInput] = useState<string>('');

  // Binary Options state
  const [binaryDuration, setBinaryDuration] = useState<number>(60);
  const [binaryAmountInput, setBinaryAmountInput] = useState<string>('10');
  const [activeBinaryTrade, setActiveBinaryTrade] = useState<ActiveBinaryTrade | null>(null);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [closingPositionId, setClosingPositionId] = useState<string | null>(null);

  // Sync pair when initialPair changes
  useEffect(() => {
    if (initialPair) setSelectedPairSymbol(initialPair);
  }, [initialPair]);

  // Current pair details from catalog
  const currentPairMeta = useMemo(() => {
    return futuresPairsList.find(p => p.symbol === selectedPairSymbol) || futuresPairsList[0] || FUTURES_PAIRS_CATALOG[0];
  }, [selectedPairSymbol, futuresPairsList]);

  // Current live market price of base asset
  const basePriceData: LivePriceData = useMemo(() => {
    const sym = currentPairMeta.baseSymbol;
    return livePrices[sym] || {
      symbol: sym,
      priceUsd: sym === 'BTC' ? 78036 : sym === 'ETH' ? 2680.5 : 100,
      change24h: -0.82,
      lastUpdated: Date.now(),
      direction: 'neutral'
    };
  }, [livePrices, currentPairMeta]);

  const currentPrice = basePriceData.priceUsd;
  const isPositive = basePriceData.change24h >= 0;

  // Real-time animated orderbook generation based on current market price
  const [orderBookTicks, setOrderBookTicks] = useState<{ asks: OrderBookRow[]; bids: OrderBookRow[] }>({
    asks: [],
    bids: []
  });

  // Generate realistic order book depth based on current price
  useEffect(() => {
    if (!currentPrice || currentPrice <= 0) return;

    const generateBook = () => {
      const step = currentPrice > 1000 ? 0.1 : currentPrice > 1 ? 0.01 : 0.0001;
      const asks: OrderBookRow[] = [];
      const bids: OrderBookRow[] = [];

      let askTotal = 0;
      let bidTotal = 0;

      // Generate 7 ask orders (higher than current price)
      const askAmounts = [0.0001, 0.0033, 0.0037, 0.0897, 0.0451, 0.0001, 5.4577, 0.1245, 0.4502, 1.2504];
      for (let i = 6; i >= 0; i--) {
        const p = currentPrice + (i + 1) * step + (Math.sin(Date.now() / 2000 + i) * step * 0.2);
        const amt = askAmounts[i] || (Math.random() * 0.5 + 0.0001);
        askTotal += amt;
        asks.push({
          price: p,
          amount: parseFloat(amt.toFixed(4)),
          total: askTotal,
          depthPct: Math.min(100, Math.max(10, (amt / 5.5) * 100))
        });
      }

      // Generate 7 bid orders (lower than current price)
      const bidAmounts = [3.6273, 0.0034, 0.0001, 0.0001, 0.1346, 2.9231, 0.0001, 0.0521, 0.3120, 1.8500];
      for (let i = 0; i < 7; i++) {
        const p = currentPrice - (i * step) - (Math.cos(Date.now() / 2000 + i) * step * 0.2);
        const amt = bidAmounts[i] || (Math.random() * 0.5 + 0.0001);
        bidTotal += amt;
        bids.push({
          price: p,
          amount: parseFloat(amt.toFixed(4)),
          total: bidTotal,
          depthPct: Math.min(100, Math.max(10, (amt / 4.0) * 100))
        });
      }

      setOrderBookTicks({ asks, bids });
    };

    generateBook();
    const interval = setInterval(generateBook, 1500);
    return () => clearInterval(interval);
  }, [currentPrice]);

  // Active positions for current user
  const openPositions = useMemo(() => {
    const currentAddr = activeAccount?.address?.toLowerCase();
    return (futuresPositions || []).filter(p => {
      if (p.status !== 'open') return false;
      if (!currentAddr) return false;
      return !p.userAddress || (p.userAddress && p.userAddress.toLowerCase() === currentAddr);
    });
  }, [futuresPositions, activeAccount]);

  const closedPositions = useMemo(() => {
    const currentAddr = activeAccount?.address?.toLowerCase();
    return (futuresPositions || []).filter(p => {
      if (p.status !== 'closed' && p.status !== 'liquidated') return false;
      if (!currentAddr) return false;
      return !p.userAddress || (p.userAddress && p.userAddress.toLowerCase() === currentAddr);
    });
  }, [futuresPositions, activeAccount]);

  // Available collateral tokens in wallet
  const selectedCollateral = useMemo(() => {
    return tokens.find(t => t.symbol.toUpperCase() === collateralTokenSymbol.toUpperCase()) || tokens[0];
  }, [tokens, collateralTokenSymbol]);

  const availableCollateralBalanceUsd = useMemo(() => {
    if (!selectedCollateral) return 0;
    const bal = parseFloat(selectedCollateral.balance || '0');
    const p = selectedCollateral.priceUsd || 1.0;
    return bal * p;
  }, [selectedCollateral]);

  // Numeric margin calculation based on Amount Input and Unit
  const parsedAmount = parseFloat(amountInput) || 0;
  
  const { numericMargin, notionalSizeUsd, contractQuantity } = useMemo(() => {
    if (parsedAmount <= 0 || currentPrice <= 0) {
      return { numericMargin: 0, notionalSizeUsd: 0, contractQuantity: 0 };
    }

    if (amountUnit === 'BASE') {
      // Amount is in BTC (Quantity)
      const notional = parsedAmount * currentPrice;
      const margin = notional / leverage;
      return {
        numericMargin: margin,
        notionalSizeUsd: notional,
        contractQuantity: parsedAmount
      };
    } else {
      // Amount is in USDT (Margin or Notional)
      const notional = parsedAmount * leverage;
      const qty = notional / currentPrice;
      return {
        numericMargin: parsedAmount,
        notionalSizeUsd: notional,
        contractQuantity: qty
      };
    }
  }, [parsedAmount, amountUnit, currentPrice, leverage]);

  // Max Position Value calculation in base asset
  const maxPositionValueBase = useMemo(() => {
    if (currentPrice <= 0) return 0;
    const maxUsd = availableCollateralBalanceUsd * leverage;
    return maxUsd / currentPrice;
  }, [availableCollateralBalanceUsd, leverage, currentPrice]);

  // Estimated Liquidation Price
  const maintenanceMargin = (futuresConfig?.maintenanceMarginPercent ?? 0.5) / 100;
  const estimatedLiqPrice = useMemo(() => {
    if (leverage <= 0 || currentPrice <= 0 || numericMargin <= 0) return 0;
    if (orderSide === 'long') {
      return Math.max(0, currentPrice * (1 - 1 / leverage + maintenanceMargin));
    } else {
      return currentPrice * (1 + 1 / leverage - maintenanceMargin);
    }
  }, [currentPrice, leverage, orderSide, maintenanceMargin, numericMargin]);

  // Developer protocol fee on open (e.g. 0.08%)
  const devFeePercent = futuresConfig?.tradingFeePercent ?? 0.08;
  const devOpenFeeUsd = (notionalSizeUsd * devFeePercent) / 100;
  const totalMarginWithFee = numericMargin + devOpenFeeUsd;

  // Filtered pairs for dropdown
  const filteredPairs = useMemo(() => {
    return futuresPairsList.filter(
      p =>
        p.symbol.toLowerCase().includes(pairSearchQuery.toLowerCase()) ||
        p.name.toLowerCase().includes(pairSearchQuery.toLowerCase()) ||
        p.baseSymbol.toLowerCase().includes(pairSearchQuery.toLowerCase())
    );
  }, [pairSearchQuery, futuresPairsList]);

  // Slider change handler
  const handleSliderChange = (pct: number) => {
    setSliderPercentage(pct);
    if (availableCollateralBalanceUsd <= 0 || currentPrice <= 0) {
      setAmountInput('0');
      return;
    }

    if (amountUnit === 'BASE') {
      const maxQty = (availableCollateralBalanceUsd * leverage) / currentPrice;
      const qty = maxQty * (pct / 100);
      setAmountInput(qty >= 1 ? qty.toFixed(4) : qty.toFixed(6));
    } else {
      const margin = availableCollateralBalanceUsd * (pct / 100);
      setAmountInput(margin >= 10 ? Math.floor(margin).toString() : margin.toFixed(2));
    }
  };

  // Open Trade Execution View directly with chosen side
  const handleStartTrade = (side: 'long' | 'short') => {
    setOrderSide(side);
    setViewMode('trade');
  };

  // Execute Futures Position
  const handleExecuteFutures = async () => {
    if (numericMargin <= 0) {
      showToast({ type: 'error', title: 'Margin Tidak Valid', message: 'Silakan masukkan jumlah order trading.' });
      return;
    }

    if (availableCollateralBalanceUsd <= 0 || totalMarginWithFee > availableCollateralBalanceUsd) {
      showToast({
        type: 'error',
        title: 'Insufficient balance',
        message: 'Please add funds to your wallet to open this position.'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await openFuturesPosition({
        symbol: currentPairMeta.symbol,
        baseSymbol: currentPairMeta.baseSymbol,
        side: orderSide,
        leverage,
        marginUsd: numericMargin,
        collateralSymbol: selectedCollateral?.symbol || 'USDT',
        takeProfitPrice: enableTpSl && takeProfitInput ? parseFloat(takeProfitInput) : undefined,
        stopLossPrice: enableTpSl && stopLossInput ? parseFloat(stopLossInput) : undefined
      });
      
      setTradeBottomTab('positions');
      showToast({
        type: 'success',
        title: `✅ Posisi ${orderSide.toUpperCase()} ${leverage}x Terbuka!`,
        message: `${currentPairMeta.baseSymbol} ${contractQuantity.toFixed(4)} senilai $${notionalSizeUsd.toFixed(2)} USD.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Membuka Posisi',
        message: err?.message || 'Terjadi kesalahan sistem'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle closing position
  const handleClosePosition = async (posId: string) => {
    setClosingPositionId(posId);
    try {
      await closeFuturesPosition(posId);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Menutup Posisi',
        message: err?.message || 'Terjadi kesalahan saat menutup posisi'
      });
    } finally {
      setClosingPositionId(null);
    }
  };

  // Helper for Coin Icon
  const renderCoinIcon = (symbol: string, showTetherBadge = false, customLogoUrl?: string) => {
    const resolvedLogo = customLogoUrl || (currentPairMeta?.baseSymbol === symbol ? currentPairMeta?.logoUrl : futuresPairsList.find(p => p.baseSymbol === symbol)?.logoUrl);
    return (
      <div className="relative inline-flex items-center justify-center">
        <CryptoIcon symbol={symbol} logoUrl={resolvedLogo} size={24} className="rounded-full shrink-0" />
        {showTetherBadge && (
          <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#26a17b] border border-[#0c0e12] flex items-center justify-center text-[8px] font-bold text-white shadow">
            ₮
          </div>
        )}
      </div>
    );
  };

  const currentCoinAbout = COIN_ABOUT_DATA[currentPairMeta.baseSymbol] || {
    name: currentPairMeta.name,
    description: `${currentPairMeta.name} (${currentPairMeta.baseSymbol}) is a high-liquidity digital asset traded on decentralized perpetual markets.`,
    consensus: 'Decentralized Blockchain Protocol',
    maxSupply: 'N/A',
    issueDate: '2022-01-01',
    whitepaper: '#'
  };

  // Dynamic Volume ratios for Order Book sentiment card
  const isDrop = basePriceData.change24h < 0;
  const buyRatio = isDrop ? 2.29 : 62.45;
  const sellRatio = (100 - buyRatio).toFixed(2);
  const top20Buy = isDrop ? 2.73 : 68.20;
  const top20Sell = (100 - top20Buy).toFixed(2);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in select-none">
      
      {/* ================================================================ */}
      {/* MAIN CONTAINER (Responsive Full-screen Mobile / Modal Desktop)   */}
      {/* ================================================================ */}
      <div className="relative w-full max-w-lg md:max-w-2xl h-full sm:h-[95vh] sm:max-h-[920px] bg-[#0c0e12] border-0 sm:border border-neutral-800/80 rounded-none sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-neutral-100 font-sans pt-[env(safe-area-inset-top,0px)]">
        
        {/* ============================================================== */}
        {/* VIEW 1: DEDICATED TRADE SCREEN (Screenshot 1: Buy long/Sell short) */}
        {/* ============================================================== */}
        {viewMode === 'trade' && (
          <div className="flex-1 flex flex-col h-full overflow-hidden animate-fade-in pb-[env(safe-area-inset-bottom,0px)]">
            
            {/* Header: < [Icon] BTC ▾  $78,042 -0.82%    [Wallet] [Chart] [···] */}
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#0c0e12] border-b border-neutral-900 shrink-0 z-20">
              <div className="flex items-center gap-2.5">
                {/* Back Arrow -> returns to chart view */}
                <button
                  type="button"
                  onClick={() => setViewMode('chart')}
                  className="p-1 text-neutral-300 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                {/* Coin Icon with Tether Badge & Name */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsPairDropdownOpen(!isPairDropdownOpen)}
                    className="flex items-center gap-2 py-1 px-1 hover:bg-neutral-800/50 rounded-xl transition-all"
                  >
                    {renderCoinIcon(currentPairMeta.baseSymbol, true)}
                    <div className="text-left">
                      <div className="flex items-center gap-1">
                        <span className="font-extrabold text-base text-white tracking-tight">
                          {currentPairMeta.baseSymbol}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                      </div>
                      <div className="text-[11px] font-mono font-semibold text-[#fa3481] leading-none">
                        ${currentPrice >= 1 ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : currentPrice.toFixed(4)}{' '}
                        {basePriceData.change24h >= 0 ? '+' : ''}{basePriceData.change24h}%
                      </div>
                    </div>
                  </button>

                  {/* Pair Dropdown */}
                  {isPairDropdownOpen && (
                    <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-[#141820] border border-neutral-800 rounded-2xl shadow-2xl z-50 p-2 overflow-hidden">
                      <div className="relative mb-2">
                        <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-neutral-400" />
                        <input
                          type="text"
                          placeholder="Cari (BTC, ETH, BROCK...)"
                          value={pairSearchQuery}
                          onChange={e => setPairSearchQuery(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-[#0c0e12] border border-neutral-700 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00e5ff]"
                        />
                      </div>

                      <div className="max-h-60 overflow-y-auto space-y-1 custom-scrollbar">
                        {filteredPairs.map(p => {
                          const pPrice = livePrices[p.baseSymbol]?.priceUsd || 1.0;
                          const pChange = livePrices[p.baseSymbol]?.change24h || 0;
                          return (
                            <button
                              key={p.symbol}
                              type="button"
                              onClick={() => {
                                setSelectedPairSymbol(p.symbol);
                                setIsPairDropdownOpen(false);
                              }}
                              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-neutral-800 text-neutral-200"
                            >
                              <div className="flex items-center gap-2">
                                {renderCoinIcon(p.baseSymbol)}
                                <div className="text-left">
                                  <span className="font-bold text-white">{p.baseSymbol}/USDT</span>
                                  <span className="text-[10px] text-neutral-400 block">{p.name}</span>
                                </div>
                              </div>
                              <div className="text-right font-mono">
                                <div className="font-bold text-white">${pPrice >= 1 ? pPrice.toLocaleString() : pPrice.toFixed(6)}</div>
                                <div className={`text-[10px] font-bold ${pChange >= 0 ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                                  {pChange >= 0 ? '+' : ''}{pChange}%
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right action icons: Bot Trading, Wallet/portfolio, Candlestick Chart, More */}
              <div className="flex items-center gap-1.5 sm:gap-2 text-neutral-300">
                <button
                  type="button"
                  onClick={() => {
                    setBotModalTab('memecoin');
                    setIsBotModalOpen(true);
                  }}
                  title="Buka Bot Trading Memecoin"
                  className="px-2.5 py-1 bg-[#181528] hover:bg-[#251f3d] border border-[#7000ff]/40 text-[#a855f7] rounded-lg text-xs font-bold flex items-center gap-1 transition-all"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Bot Meme</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTradeBottomTab('positions')}
                  className="p-1.5 hover:text-white transition-colors"
                >
                  <Briefcase className="w-4 h-4 text-neutral-300" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('chart')}
                  title="Lihat Grafik Pasar"
                  className="p-1.5 hover:text-[#00e5ff] transition-colors"
                >
                  <CandlestickChart className="w-4 h-4 text-neutral-300 hover:text-[#00e5ff]" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsLeverageModalOpen(true)}
                  className="p-1.5 hover:text-white transition-colors"
                >
                  <MoreHorizontal className="w-4 h-4 text-neutral-300" />
                </button>
              </div>
            </div>

            {/* Sub-header row: Funding rate */}
            <div className="px-4 py-1.5 bg-[#0c0e12] border-b border-neutral-900/60 flex items-center justify-between text-[11px] font-mono text-neutral-400 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="text-neutral-500 border-b border-dashed border-neutral-600">Funding rate</span>
                <span className="text-neutral-300">0.0042% / 02:47:52</span>
              </div>
            </div>

            {/* Scrollable Upper/Middle Trading Workspace */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pt-2 pb-24 space-y-3">
              
              {/* Dual-Column Grid (Orderbook Left | Trading Form Right) */}
              <div className="grid grid-cols-12 gap-3">
                
                {/* -------------------------------------------------------- */}
                {/* LEFT COLUMN: LIVE ORDER BOOK DEPTH                       */}
                {/* -------------------------------------------------------- */}
                <div className="col-span-5 flex flex-col justify-between text-xs font-mono select-none">
                  
                  {/* Orderbook Column Headers */}
                  <div className="flex items-center justify-between text-[10px] text-neutral-500 pb-1">
                    <span>Price ($)</span>
                    <span>Amount ({currentPairMeta.baseSymbol})</span>
                  </div>

                  {/* Asks (Sell Orders - Pink/Red) */}
                  <div className="space-y-0.5">
                    {orderBookTicks.asks.map((ask, idx) => (
                      <div
                        key={`ask-${idx}`}
                        className="relative flex items-center justify-between py-0.5 px-0.5 text-[11px] cursor-pointer hover:bg-neutral-800/40 rounded"
                        onClick={() => setAmountInput(ask.amount.toString())}
                      >
                        {/* Background Depth Bar */}
                        <div
                          className="absolute right-0 top-0 bottom-0 bg-[#fa3481]/15 rounded-sm pointer-events-none"
                          style={{ width: `${ask.depthPct}%` }}
                        />
                        <span className="text-[#fa3481] font-bold z-10">
                          {ask.price >= 1 ? ask.price.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : ask.price.toFixed(4)}
                        </span>
                        <span className="text-neutral-400 text-[10px] z-10">
                          {ask.amount.toFixed(4)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Mid Price & Index Price Banner */}
                  <div className="my-2 py-1 border-y border-neutral-900 text-left">
                    <div className="text-base font-extrabold font-mono text-[#fa3481] leading-tight">
                      {currentPrice >= 1 ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : currentPrice.toFixed(4)}
                    </div>
                    <div className="text-[10px] font-mono text-neutral-500">
                      {currentPrice >= 1 ? (currentPrice + 6).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : (currentPrice * 1.0001).toFixed(4)}
                    </div>
                  </div>

                  {/* Bids (Buy Orders - Cyan/Green) */}
                  <div className="space-y-0.5">
                    {orderBookTicks.bids.map((bid, idx) => (
                      <div
                        key={`bid-${idx}`}
                        className="relative flex items-center justify-between py-0.5 px-0.5 text-[11px] cursor-pointer hover:bg-neutral-800/40 rounded"
                        onClick={() => setAmountInput(bid.amount.toString())}
                      >
                        {/* Background Depth Bar */}
                        <div
                          className="absolute right-0 top-0 bottom-0 bg-[#00e5ff]/15 rounded-sm pointer-events-none"
                          style={{ width: `${bid.depthPct}%` }}
                        />
                        <span className="text-[#00e5ff] font-bold z-10">
                          {bid.price >= 1 ? bid.price.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : bid.price.toFixed(4)}
                        </span>
                        <span className="text-neutral-400 text-[10px] z-10">
                          {bid.amount.toFixed(4)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Bottom Precision Selector & Full Orderbook Icon */}
                  <div className="flex items-center justify-between pt-2 text-[10px] text-neutral-400">
                    <button
                      type="button"
                      onClick={() => setIsOrderBookModalOpen(true)}
                      className="p-1 hover:text-white"
                      title="Lihat Orderbook Lengkap"
                    >
                      <Layers className="w-3.5 h-3.5" />
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsPrecisionMenuOpen(!isPrecisionMenuOpen)}
                        className="flex items-center gap-1 px-1.5 py-0.5 bg-[#141820] rounded border border-neutral-800 text-neutral-300 font-mono"
                      >
                        <span>{orderBookPrecision}</span>
                        <ChevronDown className="w-3 h-3 text-neutral-500" />
                      </button>

                      {isPrecisionMenuOpen && (
                        <div className="absolute right-0 bottom-full mb-1 bg-[#1a1f2c] border border-neutral-700 rounded-lg shadow-xl z-30 p-1 w-16 text-center">
                          {['0.1', '1', '10'].map(prec => (
                            <button
                              key={prec}
                              type="button"
                              onClick={() => {
                                setOrderBookPrecision(prec);
                                setIsPrecisionMenuOpen(false);
                              }}
                              className="w-full py-1 text-xs text-neutral-200 hover:bg-neutral-800 rounded font-mono"
                            >
                              {prec}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                </div>

                {/* -------------------------------------------------------- */}
                {/* RIGHT COLUMN: TRADING CONTROL FORM                       */}
                {/* -------------------------------------------------------- */}
                <div className="col-span-7 space-y-2.5">
                  
                  {/* 1. Long / Short Switcher Button Pill */}
                  <div className="grid grid-cols-2 bg-[#141820] p-0.5 rounded-xl border border-neutral-800">
                    <button
                      type="button"
                      onClick={() => setOrderSide('long')}
                      className={`py-2 rounded-lg text-xs font-extrabold transition-all ${
                        orderSide === 'long'
                          ? 'bg-[#00e5ff] text-black shadow-md'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Long
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderSide('short')}
                      className={`py-2 rounded-lg text-xs font-extrabold transition-all ${
                        orderSide === 'short'
                          ? 'bg-[#fa3481] text-white shadow-md'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Short
                    </button>
                  </div>

                  {/* 2. Order Type & Margin Mode Selectors */}
                  <div className="space-y-1.5">
                    {/* Order Type (Market order) */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOrderType(orderType === 'market' ? 'limit' : 'market')}
                        className="w-full flex items-center justify-between px-3 py-2 bg-[#141820] hover:bg-neutral-800/80 border border-neutral-800 rounded-xl text-xs font-bold text-white transition-all"
                      >
                        <span>{orderType === 'market' ? 'Market order' : 'Limit order'}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                      </button>
                    </div>

                    {/* Margin Mode & Leverage Selector (Cross | 10x ▾) */}
                    <button
                      type="button"
                      onClick={() => setIsLeverageModalOpen(true)}
                      className="w-full flex items-center justify-between px-3 py-2 bg-[#141820] hover:bg-neutral-800/80 border border-neutral-800 rounded-xl text-xs font-bold text-white transition-all font-mono"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="capitalize">{marginMode}</span>
                        <span className="text-neutral-600">|</span>
                        <span className="text-[#00e5ff]">{leverage}x</span>
                      </div>
                      <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                    </button>
                  </div>

                  {/* 3. Amount Input Box (Amount   BTC ▾) */}
                  <div className="bg-[#141820] border border-neutral-800 rounded-xl p-2.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-neutral-400 font-medium">Amount</span>
                      <button
                        type="button"
                        onClick={() => setAmountUnit(amountUnit === 'BASE' ? 'USDT' : 'BASE')}
                        className="flex items-center gap-1 text-xs font-bold text-neutral-200 hover:text-white"
                      >
                        <span>{amountUnit === 'BASE' ? currentPairMeta.baseSymbol : 'USDT'}</span>
                        <ChevronDown className="w-3 h-3 text-neutral-400" />
                      </button>
                    </div>

                    <input
                      type="number"
                      placeholder="0.0"
                      value={amountInput}
                      onChange={e => {
                        setAmountInput(e.target.value);
                        setSliderPercentage(0);
                      }}
                      className="w-full bg-transparent font-mono text-base font-extrabold text-white placeholder-neutral-600 focus:outline-none"
                    />

                    <div className="text-[10px] font-mono text-neutral-500">
                      ≈ ${notionalSizeUsd.toFixed(2)}
                    </div>
                  </div>

                  {/* 4. Stepped Percentage Slider with Diamond Thumb */}
                  <div className="px-1 pt-1 pb-1 space-y-1.5">
                    <div className="relative flex items-center">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="25"
                        value={sliderPercentage}
                        onChange={e => handleSliderChange(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-[#00e5ff]"
                      />
                    </div>
                    {/* Stepped Dots Indicators */}
                    <div className="flex justify-between text-[9px] font-mono text-neutral-500 px-0.5">
                      {[0, 25, 50, 75, 100].map(val => (
                        <span
                          key={val}
                          onClick={() => handleSliderChange(val)}
                          className={`cursor-pointer ${sliderPercentage === val ? 'text-[#00e5ff] font-bold' : 'hover:text-neutral-300'}`}
                        >
                          {val}%
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 5. Trading Parameter Information Rows */}
                  <div className="space-y-1.5 pt-1 text-[11px] font-mono">
                    <div className="flex items-center justify-between text-neutral-400">
                      <span>Platform</span>
                      <span className="text-white font-sans font-semibold flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" /> Tatadex <ChevronRight className="w-3 h-3 text-neutral-500" />
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-neutral-400">
                      <span>Available</span>
                      <div className="flex items-center gap-1 text-white font-semibold">
                        <span>${availableCollateralBalanceUsd.toFixed(2)}</span>
                        <button
                          type="button"
                          onClick={() => showToast({ type: 'info', title: 'Tambah Dana', message: 'Silakan lakukan deposit atau swap token ke USDT.' })}
                          className="text-[#00e5ff] hover:opacity-80"
                        >
                          <PlusCircle className="w-3.5 h-3.5 fill-[#00e5ff] text-black" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-neutral-400">
                      <span>Max position value</span>
                      <span className="text-white font-semibold">
                        {maxPositionValueBase.toFixed(1)} {currentPairMeta.baseSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-neutral-400">
                      <span>Margin</span>
                      <span className="text-white font-semibold">${numericMargin.toFixed(2)}</span>
                    </div>

                    <div className="flex items-center justify-between text-neutral-400">
                      <span className="border-b border-dashed border-neutral-600">Est. liq. price</span>
                      <span className="text-neutral-300 font-semibold">
                        {estimatedLiqPrice > 0 ? `$${estimatedLiqPrice.toFixed(1)}` : '--'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-neutral-400">
                      <span>TP/SL</span>
                      <button
                        type="button"
                        onClick={() => setIsTpSlModalOpen(true)}
                        className="text-neutral-300 font-semibold hover:text-white flex items-center gap-1"
                      >
                        <span>
                          {enableTpSl && (takeProfitInput || stopLossInput)
                            ? `${takeProfitInput || '--'} / ${stopLossInput || '--'}`
                            : '-- / --'}
                        </span>
                        <ChevronRight className="w-3 h-3 text-neutral-500" />
                      </button>
                    </div>
                  </div>

                  {/* 6. Execution Button (Buy long / Sell short) */}
                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleExecuteFutures}
                      className={`w-full py-3.5 font-extrabold text-sm rounded-full shadow-lg transition-all text-center tracking-tight disabled:opacity-50 ${
                        orderSide === 'long'
                          ? 'bg-[#00e5ff] hover:bg-[#00d0e6] text-black shadow-[#00e5ff]/20'
                          : 'bg-[#fa3481] hover:bg-[#e92773] text-white shadow-[#fa3481]/20'
                      }`}
                    >
                      {isSubmitting
                        ? 'Memproses Order...'
                        : orderSide === 'long'
                        ? 'Buy long'
                        : 'Sell short'}
                    </button>
                  </div>

                </div>

              </div>

              {/* -------------------------------------------------------- */}
              {/* BOTTOM SECTION: POSITIONS / ORDERS / HISTORY             */}
              {/* -------------------------------------------------------- */}
              <div className="pt-4 border-t border-neutral-900 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6 text-sm font-extrabold">
                    <button
                      type="button"
                      onClick={() => setTradeBottomTab('positions')}
                      className={`pb-1 relative transition-all ${
                        tradeBottomTab === 'positions' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      Positions
                      {openPositions.length > 0 && (
                        <span className="ml-1 px-1.5 py-0.2 bg-[#00e5ff] text-black text-[10px] font-black rounded-full">
                          {openPositions.length}
                        </span>
                      )}
                      {tradeBottomTab === 'positions' && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setTradeBottomTab('orders')}
                      className={`pb-1 relative transition-all ${
                        tradeBottomTab === 'orders' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      Orders
                      {tradeBottomTab === 'orders' && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('positions')}
                    className="p-1 text-neutral-500 hover:text-white"
                  >
                    <Clock className="w-4 h-4" />
                  </button>
                </div>

                {/* Tab Content */}
                {tradeBottomTab === 'positions' && (
                  <div>
                    {openPositions.length === 0 ? (
                      <div className="py-8 text-center text-xs text-neutral-500 space-y-1">
                        <p className="font-semibold text-neutral-400">
                          {availableCollateralBalanceUsd <= 0
                            ? 'Insufficient balance. Please add funds.'
                            : 'Tidak ada posisi aktif.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {openPositions.map(pos => {
                          const isProfit = pos.pnlUsd >= 0;
                          return (
                            <div
                              key={pos.id}
                              className="bg-[#141820] border border-neutral-800 rounded-2xl p-3 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                                      pos.side === 'long'
                                        ? 'bg-[#00e5ff]/20 text-[#00e5ff]'
                                        : 'bg-[#fa3481]/20 text-[#fa3481]'
                                    }`}
                                  >
                                    {pos.side.toUpperCase()} {pos.leverage}x
                                  </span>
                                  <span className="font-bold text-white">{pos.symbol}</span>
                                </div>
                                <div className={`font-mono font-bold ${isProfit ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                                  {isProfit ? '+' : ''}${pos.pnlUsd.toFixed(2)} ({pos.pnlPercent}%)
                                </div>
                              </div>

                              <div className="grid grid-cols-3 gap-2 font-mono text-[10px] text-neutral-400 bg-[#0c0e12] p-2 rounded-xl">
                                <div>
                                  <span className="text-neutral-500 block">Entry</span>
                                  <span className="text-white">${pos.entryPrice.toLocaleString()}</span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block">Mark</span>
                                  <span className="text-white">${pos.markPrice.toLocaleString()}</span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block">Liq Price</span>
                                  <span className="text-[#fa3481]">${pos.liquidationPrice.toLocaleString()}</span>
                                </div>
                              </div>

                              <div className="flex items-center justify-between pt-1">
                                <span className="text-[10px] text-neutral-500 font-mono">
                                  Margin: ${pos.marginUsd.toFixed(2)}
                                </span>
                                <button
                                  type="button"
                                  disabled={closingPositionId === pos.id}
                                  onClick={() => handleClosePosition(pos.id)}
                                  className="px-2.5 py-1 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-lg text-[11px] font-bold transition-all"
                                >
                                  {closingPositionId === pos.id ? 'Menutup...' : 'Market Close'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tradeBottomTab === 'orders' && (
                  <div className="py-8 text-center text-xs text-neutral-500">
                    Tidak ada antrian limit order yang terbuka saat ini.
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 2: CHART & OVERVIEW SCREEN (Previous Screenshot)          */}
        {/* ============================================================== */}
        {viewMode === 'chart' && (
          <div className="flex-1 flex flex-col h-full overflow-hidden animate-fade-in">
            
            {/* Header: < [Coin Icon] BTC Perp ▾ ★ */}
            <div className="flex items-center justify-between px-4 py-3 bg-[#0c0e12] border-b border-neutral-900 shrink-0 z-20">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1 text-neutral-300 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>

                {/* Pair Selector Pill */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsPairDropdownOpen(!isPairDropdownOpen)}
                    className="flex items-center gap-2 py-1 px-1.5 hover:bg-neutral-800/50 rounded-xl transition-all"
                  >
                    {renderCoinIcon(currentPairMeta.baseSymbol)}
                    <span className="font-extrabold text-base text-white tracking-tight">
                      {currentPairMeta.baseSymbol}
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-[#00e5ff]/15 text-[#00e5ff] rounded-[5px] border border-[#00e5ff]/20">
                      Perp
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                  </button>

                  {/* Dropdown Menu */}
                  {isPairDropdownOpen && (
                    <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-[#141820] border border-neutral-800 rounded-2xl shadow-2xl z-50 p-2 overflow-hidden">
                      <div className="relative mb-2">
                        <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-neutral-400" />
                        <input
                          type="text"
                          placeholder="Cari (BTC, ETH, BROCK...)"
                          value={pairSearchQuery}
                          onChange={e => setPairSearchQuery(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-[#0c0e12] border border-neutral-700/80 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00e5ff]"
                        />
                      </div>

                      <div className="max-h-60 overflow-y-auto space-y-1 custom-scrollbar">
                        {filteredPairs.map(p => {
                          const pPrice = livePrices[p.baseSymbol]?.priceUsd || 1.0;
                          const pChange = livePrices[p.baseSymbol]?.change24h || 0;
                          return (
                            <button
                              key={p.symbol}
                              type="button"
                              onClick={() => {
                                setSelectedPairSymbol(p.symbol);
                                setIsPairDropdownOpen(false);
                              }}
                              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-neutral-800 text-neutral-200"
                            >
                              <div className="flex items-center gap-2 text-left">
                                {renderCoinIcon(p.baseSymbol)}
                                <div>
                                  <span className="font-bold text-white">{p.baseSymbol}/USDT</span>
                                  <span className="text-[10px] text-neutral-400 block">{p.name}</span>
                                </div>
                              </div>
                              <div className="text-right font-mono">
                                <div className="font-bold text-white">${pPrice >= 1 ? pPrice.toLocaleString() : pPrice.toFixed(6)}</div>
                                <div className={`text-[10px] font-bold ${pChange >= 0 ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                                  {pChange >= 0 ? '+' : ''}{pChange}%
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Action: Bot Trading, Favorite Star */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBotModalTab('memecoin');
                    setIsBotModalOpen(true);
                  }}
                  title="Buka Bot Trading Memecoin"
                  className="px-2.5 py-1 bg-[#181528] hover:bg-[#251f3d] border border-[#7000ff]/40 text-[#a855f7] rounded-lg text-xs font-bold flex items-center gap-1 transition-all"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Bot Meme</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsFavorite(!isFavorite)}
                  className="p-1.5 text-neutral-400 hover:text-amber-400 transition-colors"
                >
                  <Star className={`w-5 h-5 ${isFavorite ? 'fill-amber-400 text-amber-400' : 'text-neutral-400'}`} />
                </button>
              </div>
            </div>

            {/* Scrollable Chart Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar pb-24 space-y-3">
              
              {/* Big Price & Metrics */}
              <div className="px-4 pt-1 pb-2 bg-[#0c0e12]">
                <div className="flex items-baseline gap-2">
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white font-mono tracking-tight">
                    {currentPrice >= 1
                      ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })
                      : currentPrice.toFixed(6)}
                  </h1>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs font-mono text-neutral-400">
                    ≈${currentPrice >= 1 ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : currentPrice.toFixed(4)}
                  </span>
                  <span className={`text-xs font-mono font-bold ${isPositive ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                    {isPositive ? '+' : ''}{basePriceData.change24h}%
                  </span>
                </div>

                {/* 3-Column Metrics: Mark | 24h vol (USDT) | 24h vol (Base Token) */}
                <div className="grid grid-cols-3 gap-2 pt-3 pb-1 border-b border-neutral-900 text-[11px] font-mono">
                  <div>
                    <span className="text-neutral-500 block text-[10px]">Mark</span>
                    <span className="text-neutral-200 font-semibold">
                      ${currentPrice >= 1 ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : currentPrice < 0.001 ? currentPrice.toFixed(6) : currentPrice.toFixed(4)}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block text-[10px]">24h vol (USDT)</span>
                    <span className="text-neutral-200 font-semibold">{currentPairMeta.volume24hUsd || (currentPrice >= 1 ? '$2.64B' : '$1.84M')}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-neutral-500 block text-[10px]">24h vol ({currentPairMeta.baseSymbol})</span>
                      <span className="text-neutral-200 font-semibold">
                        {currentPrice > 0
                          ? currentPrice < 0.001
                            ? `${(1840000 / currentPrice / 1e6).toFixed(1)}M`
                            : currentPrice < 1
                            ? `${(1840000 / currentPrice / 1e3).toFixed(1)}K`
                            : '33.65K'
                          : '33.65K'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsStatsExpanded(!isStatsExpanded)}
                      className="p-1 text-neutral-500 hover:text-white"
                    >
                      {isStatsExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {isStatsExpanded && (
                  <div className="grid grid-cols-3 gap-2 pt-2 text-[10px] font-mono text-neutral-400 animate-fade-in">
                    <div>
                      <span className="text-neutral-500 block">24h High</span>
                      <span className="text-emerald-400 font-semibold">
                        ${currentPrice >= 1 ? (currentPrice * 1.025).toFixed(2) : currentPrice < 0.001 ? (currentPrice * 1.025).toFixed(6) : (currentPrice * 1.025).toFixed(4)}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">24h Low</span>
                      <span className="text-rose-400 font-semibold">
                        ${currentPrice >= 1 ? (currentPrice * 0.975).toFixed(2) : currentPrice < 0.001 ? (currentPrice * 0.975).toFixed(6) : (currentPrice * 0.975).toFixed(4)}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">Funding Rate</span>
                      <span className="text-amber-400 font-semibold">0.0100% / 03:45:12</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Timeframe Selector Ribbon */}
              <div className="flex items-center justify-between px-4 py-1 border-b border-neutral-900 text-xs font-mono">
                <div className="flex items-center gap-2">
                  {[
                    { label: '1h', tf: '1H' as ChartTimeframe },
                    { label: '4h', tf: '4H' as ChartTimeframe },
                    { label: '12h', tf: '12H' as ChartTimeframe },
                    { label: '1D', tf: '1D' as ChartTimeframe },
                    { label: '1W', tf: '1W' as ChartTimeframe }
                  ].map(item => (
                    <button
                      key={item.tf}
                      type="button"
                      onClick={() => setChartTimeframe(item.tf)}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                        chartTimeframe === item.tf
                          ? 'bg-neutral-800 text-white shadow-sm'
                          : 'text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-neutral-400">
                  <button type="button" className="p-1 hover:text-white">
                    <LineChartIcon className="w-4 h-4" />
                  </button>
                  <button type="button" className="p-1 hover:text-white">
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Candlestick Chart */}
              <div className="px-2">
                <PriceChart
                  symbol={currentPairMeta.baseSymbol}
                  currentPrice={currentPrice}
                  change24h={basePriceData.change24h}
                  height={260}
                  timeframe={chartTimeframe}
                  showControls={false}
                  showIndicators={true}
                  binaryStrikePrice={activeBinaryTrade?.strikePrice || null}
                  binaryPredictionSide={activeBinaryTrade?.side || null}
                  binaryTimeRemaining={activeBinaryTrade?.secondsRemaining || 0}
                  binaryPayoutUsd={(activeBinaryTrade?.marginUsd || 0) * 0.9}
                />
              </div>

              {/* Tabs: Overview | Positions */}
              <div className="flex items-center gap-6 px-4 border-b border-neutral-800 pt-2 text-sm font-extrabold">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={`pb-2.5 transition-all relative ${
                    activeTab === 'overview' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  Overview
                  {activeTab === 'overview' && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('positions')}
                  className={`pb-2.5 transition-all relative flex items-center gap-1.5 ${
                    activeTab === 'positions' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  Positions
                  {openPositions.length > 0 && (
                    <span className="px-1.5 py-0.2 bg-[#00e5ff] text-black text-[10px] font-black rounded-full">
                      {openPositions.length}
                    </span>
                  )}
                  {activeTab === 'positions' && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                  )}
                </button>
              </div>

              {/* Overview Tab Content */}
              {activeTab === 'overview' && (
                <div className="px-4 space-y-3.5 animate-fade-in">
                  
                  {/* News card */}
                  <div className="p-3.5 bg-[#141820] border border-neutral-800/80 rounded-2xl space-y-1">
                    <div className="flex items-center justify-between text-xs text-neutral-400">
                      <span className="font-bold text-[#00e5ff] flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Market Insights
                      </span>
                      <span className="text-[10px] font-mono">20m ago</span>
                    </div>
                    <h4 className="text-xs font-bold text-white leading-snug">
                      {currentPairMeta.baseSymbol}, Ether ETFs Pull In $2.6B In Strongest Week Since October
                    </h4>
                  </div>

                  {/* Order book card (Clickable to open Full Order Book Modal!) */}
                  <div
                    onClick={() => setIsOrderBookModalOpen(true)}
                    className="p-4 bg-[#141820] hover:bg-[#181d27] border border-neutral-800/80 rounded-2xl space-y-3.5 cursor-pointer transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-white">Order book</h3>
                      <ChevronRight className="w-4 h-4 text-neutral-500" />
                    </div>

                    <p className="text-xs text-neutral-400 leading-relaxed">
                      {isDrop
                        ? 'Sell activity dominated over the past 5 minutes, accounting for 61.63%.'
                        : 'Buy momentum dominated over the past 5 minutes, accounting for 64.20%.'}
                    </p>

                    {/* Top 20 Order Volume Dual Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-neutral-400">Top 20 order volume</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono font-bold pb-1">
                        <span className="text-[#00e5ff]">Buy {top20Buy}%</span>
                        <span className="text-[#fa3481]">{top20Sell}% Sell</span>
                      </div>
                      <div className="h-2 w-full bg-neutral-800 rounded-full overflow-hidden flex">
                        <div style={{ width: `${top20Buy}%` }} className="bg-[#00e5ff] h-full" />
                        <div style={{ width: `${top20Sell}%` }} className="bg-[#fa3481] h-full" />
                      </div>
                    </div>

                    {/* 5m Taker Volume Dual Progress Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-neutral-400">5m taker volume</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono font-bold pb-1">
                        <span className="text-[#00e5ff]">Buy {buyRatio}%</span>
                        <span className="text-[#fa3481]">{sellRatio}% Sell</span>
                      </div>
                      <div className="h-2 w-full bg-neutral-800 rounded-full overflow-hidden flex">
                        <div style={{ width: `${buyRatio}%` }} className="bg-[#00e5ff] h-full" />
                        <div style={{ width: `${sellRatio}%` }} className="bg-[#fa3481] h-full" />
                      </div>
                    </div>
                  </div>

                  {/* About Coin */}
                  <div className="p-4 bg-[#141820] border border-neutral-800/80 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-white">About {currentPairMeta.baseSymbol}</h3>
                      <ChevronRight className="w-4 h-4 text-neutral-500" />
                    </div>

                    <p className="text-xs text-neutral-400 leading-relaxed">
                      {currentCoinAbout.description}
                    </p>

                    <div className="space-y-2 pt-2 border-t border-neutral-800/80 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-neutral-500">Coin name</span>
                        <span className="text-white font-sans font-bold">{currentCoinAbout.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">Consensus</span>
                        <span className="text-neutral-200">{currentCoinAbout.consensus}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">Max Supply</span>
                        <span className="text-neutral-200">{currentCoinAbout.maxSupply}</span>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* Positions Tab Content */}
              {activeTab === 'positions' && (
                <div className="px-4 space-y-3 animate-fade-in">
                  {openPositions.length === 0 ? (
                    <div className="py-12 text-center text-xs text-neutral-500 space-y-3 bg-[#141820] border border-neutral-800 rounded-2xl p-6">
                      <p>Belum ada posisi futures yang aktif.</p>
                      <p className="text-[11px] text-neutral-400">
                        Klik tombol <strong className="text-[#00e5ff]">Buy long</strong> atau <strong className="text-[#fa3481]">Sell short</strong> di bawah untuk membuka posisi.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {openPositions.map(pos => {
                        const isProfit = pos.pnlUsd >= 0;
                        return (
                          <div key={pos.id} className="bg-[#141820] border border-neutral-800 rounded-2xl p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className={`px-2 py-0.5 text-[10px] font-black rounded-lg ${pos.side === 'long' ? 'bg-[#00e5ff]/20 text-[#00e5ff]' : 'bg-[#fa3481]/20 text-[#fa3481]'}`}>
                                {pos.side.toUpperCase()} {pos.leverage}x
                              </span>
                              <span className={`font-mono font-black text-sm ${isProfit ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                                {isProfit ? '+' : ''}${pos.pnlUsd.toFixed(2)} ({isProfit ? '+' : ''}{pos.pnlPercent}%)
                              </span>
                            </div>
                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={closingPositionId === pos.id}
                                onClick={() => handleClosePosition(pos.id)}
                                className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition-all"
                              >
                                {closingPositionId === pos.id ? 'Menutup...' : 'Market Close'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            </div>

            {/* Fixed Bottom Action Buttons -> Opens Trade View! */}
            <div className="absolute bottom-0 left-0 right-0 px-3 sm:px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,16px))] bg-[#0c0e12]/95 backdrop-blur-lg border-t border-neutral-800/90 flex items-center gap-3 z-30">
              <button
                type="button"
                onClick={() => handleStartTrade('long')}
                className="flex-1 h-12 sm:h-14 bg-[#00e5ff] hover:bg-[#00d0e6] active:scale-[0.98] text-black font-extrabold text-sm sm:text-base rounded-2xl shadow-lg shadow-[#00e5ff]/25 transition-all flex items-center justify-center tracking-tight"
              >
                Buy long
              </button>

              <button
                type="button"
                onClick={() => handleStartTrade('short')}
                className="flex-1 h-12 sm:h-14 bg-[#fa3481] hover:bg-[#e92773] active:scale-[0.98] text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-lg shadow-[#fa3481]/25 transition-all flex items-center justify-center tracking-tight"
              >
                Sell short
              </button>
            </div>

          </div>
        )}

        {/* ============================================================== */}
        {/* 3. FULL ORDER BOOK DRAWER / MODAL (Screenshot 2)               */}
        {/* ============================================================== */}
        {isOrderBookModalOpen && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end animate-fade-in">
            <div className="w-full bg-[#10141c] border-t border-neutral-800 rounded-t-3xl p-4 space-y-3.5 max-h-[90vh] flex flex-col shadow-2xl">
              
              {/* Drawer Handle */}
              <div className="w-12 h-1 bg-neutral-700 rounded-full mx-auto" />

              {/* Title & Close */}
              <div className="flex items-center justify-between pt-1">
                <h2 className="text-xl font-extrabold text-white">Order book</h2>
                <button
                  type="button"
                  onClick={() => setIsOrderBookModalOpen(false)}
                  className="p-1.5 text-neutral-400 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Subtabs: Order book | Latest trades */}
              <div className="flex items-center gap-6 border-b border-neutral-800 text-sm font-extrabold">
                <button
                  type="button"
                  onClick={() => setOrderBookSubTab('orderbook')}
                  className={`pb-2 transition-all relative ${
                    orderBookSubTab === 'orderbook' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  Order book
                  {orderBookSubTab === 'orderbook' && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setOrderBookSubTab('trades')}
                  className={`pb-2 transition-all relative ${
                    orderBookSubTab === 'trades' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  Latest trades
                  {orderBookSubTab === 'trades' && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                  )}
                </button>
              </div>

              {/* Sentiment Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-mono font-bold">
                  <span className="text-[#00e5ff]">Buy {buyRatio}%</span>
                  <span className="text-[#fa3481]">{sellRatio}% Sell</span>
                </div>
                <div className="h-2 w-full bg-neutral-800 rounded-full overflow-hidden flex">
                  <div style={{ width: `${buyRatio}%` }} className="bg-[#00e5ff] h-full" />
                  <div style={{ width: `${sellRatio}%` }} className="bg-[#fa3481] h-full" />
                </div>
              </div>

              {/* 4-Column Order Book Table (Screenshot 2: Buy | Buy Price | Sell Price | Sell) */}
              <div className="flex-1 overflow-y-auto custom-scrollbar font-mono text-xs space-y-1 pr-1">
                <div className="grid grid-cols-4 text-[10px] text-neutral-500 pb-1 sticky top-0 bg-[#10141c] z-10">
                  <span>Buy</span>
                  <span className="text-right">Price</span>
                  <span className="text-left pl-3">Price</span>
                  <span className="text-right">Sell</span>
                </div>

                {/* 16 Parallel Bid/Ask Rows */}
                {Array.from({ length: 16 }).map((_, i) => {
                  const buyPrice = currentPrice - (i * 0.4);
                  const sellPrice = currentPrice + (i * 0.4);
                  const buyAmt = (Math.sin(i * 1.5 + Date.now() / 3000) * 0.8 + 0.9).toFixed(i % 3 === 0 ? 1 : 4);
                  const sellAmt = (Math.cos(i * 1.2 + Date.now() / 3000) * 0.8 + 0.9).toFixed(i % 2 === 0 ? 2 : 4);
                  const depthBuy = Math.min(100, Math.max(5, parseFloat(buyAmt) * 40));
                  const depthSell = Math.min(100, Math.max(5, parseFloat(sellAmt) * 40));

                  return (
                    <div key={`full-book-${i}`} className="grid grid-cols-4 py-0.5 text-[11px] relative">
                      {/* Buy Size */}
                      <span className="text-neutral-300 z-10">{buyAmt}</span>

                      {/* Buy Price (Cyan) */}
                      <span className="text-[#00e5ff] font-bold text-right z-10 pr-1">
                        {buyPrice.toFixed(1)}
                      </span>

                      {/* Sell Price (Pink) */}
                      <span className="text-[#fa3481] font-bold text-left pl-3 z-10">
                        {sellPrice.toFixed(0)}
                      </span>

                      {/* Sell Size */}
                      <span className="text-neutral-300 text-right z-10">{sellAmt}</span>

                      {/* Cyan depth bar behind left */}
                      <div
                        className="absolute left-0 top-0 bottom-0 bg-[#00e5ff]/10 rounded-sm pointer-events-none"
                        style={{ width: `${depthBuy * 0.45}%` }}
                      />
                      {/* Pink depth bar behind right */}
                      <div
                        className="absolute right-0 top-0 bottom-0 bg-[#fa3481]/10 rounded-sm pointer-events-none"
                        style={{ width: `${depthSell * 0.45}%` }}
                      />
                    </div>
                  );
                })}
              </div>

            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 4. LEVERAGE & MARGIN MODAL                                     */}
        {/* ============================================================== */}
        {isLeverageModalOpen && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-end animate-fade-in">
            <div className="w-full bg-[#141820] border-t border-neutral-800 rounded-t-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <h3 className="text-base font-extrabold text-white">Adjust Leverage & Margin Mode</h3>
                <button
                  type="button"
                  onClick={() => setIsLeverageModalOpen(false)}
                  className="p-1 text-neutral-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Cross vs Isolated */}
              <div className="grid grid-cols-2 gap-2 bg-[#0c0e12] p-1 rounded-2xl border border-neutral-800">
                <button
                  type="button"
                  onClick={() => setMarginMode('cross')}
                  className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                    marginMode === 'cross' ? 'bg-[#00e5ff] text-black shadow' : 'text-neutral-400'
                  }`}
                >
                  Cross Margin
                </button>
                <button
                  type="button"
                  onClick={() => setMarginMode('isolated')}
                  className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                    marginMode === 'isolated' ? 'bg-[#00e5ff] text-black shadow' : 'text-neutral-400'
                  }`}
                >
                  Isolated Margin
                </button>
              </div>

              {/* Leverage Slider */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-neutral-400">Leverage Multiplier</span>
                  <span className="text-xl font-extrabold font-mono text-[#00e5ff]">{leverage}x</span>
                </div>

                <input
                  type="range"
                  min="1"
                  max="100"
                  value={leverage}
                  onChange={e => setLeverage(parseInt(e.target.value))}
                  className="w-full h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-[#00e5ff]"
                />

                {/* Quick Presets */}
                <div className="grid grid-cols-5 gap-2 pt-1 font-mono text-xs">
                  {[5, 10, 20, 50, 100].map(lvl => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLeverage(lvl)}
                      className={`py-1.5 rounded-xl font-bold transition-all ${
                        leverage === lvl
                          ? 'bg-[#00e5ff] text-black font-black'
                          : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                      }`}
                    >
                      {lvl}x
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsLeverageModalOpen(false)}
                className="w-full py-3 bg-[#00e5ff] text-black font-extrabold text-sm rounded-full shadow-lg mt-2"
              >
                Confirm
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 5. TP / SL MODAL                                               */}
        {/* ============================================================== */}
        {isTpSlModalOpen && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-end animate-fade-in">
            <div className="w-full bg-[#141820] border-t border-neutral-800 rounded-t-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <h3 className="text-base font-extrabold text-white">Take Profit & Stop Loss</h3>
                <button
                  type="button"
                  onClick={() => setIsTpSlModalOpen(false)}
                  className="p-1 text-neutral-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 font-mono text-xs">
                <div>
                  <label className="text-neutral-400 block mb-1">Take Profit (TP Price USD)</label>
                  <input
                    type="number"
                    placeholder={`e.g. ${(currentPrice * (orderSide === 'long' ? 1.05 : 0.95)).toFixed(1)}`}
                    value={takeProfitInput}
                    onChange={e => {
                      setTakeProfitInput(e.target.value);
                      setEnableTpSl(true);
                    }}
                    className="w-full px-3 py-2 bg-[#0c0e12] border border-neutral-700 rounded-xl text-white focus:outline-none focus:border-[#00e5ff]"
                  />
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1">Stop Loss (SL Price USD)</label>
                  <input
                    type="number"
                    placeholder={`e.g. ${(currentPrice * (orderSide === 'long' ? 0.97 : 1.03)).toFixed(1)}`}
                    value={stopLossInput}
                    onChange={e => {
                      setStopLossInput(e.target.value);
                      setEnableTpSl(true);
                    }}
                    className="w-full px-3 py-2 bg-[#0c0e12] border border-neutral-700 rounded-xl text-white focus:outline-none focus:border-[#fa3481]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsTpSlModalOpen(false)}
                className="w-full py-3 bg-[#00e5ff] text-black font-extrabold text-sm rounded-full shadow-lg"
              >
                Set TP / SL
              </button>
            </div>
          </div>
        )}

        {/* Add Futures Pair Modal */}
        <AddFuturesPairModal
          isOpen={isAddPairModalOpen}
          onClose={() => setIsAddPairModalOpen(false)}
          onPairAdded={(newSym) => {
            setSelectedPairSymbol(newSym);
          }}
        />

        {/* Trading Bot & Market Maker Modal */}
        <TradingBotModal
          isOpen={isBotModalOpen}
          onClose={() => setIsBotModalOpen(false)}
          initialTab={botModalTab}
          onOpenListingModal={() => setIsAddPairModalOpen(true)}
        />

      </div>
    </div>
  );
};
