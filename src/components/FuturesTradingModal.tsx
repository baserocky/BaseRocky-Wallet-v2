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
  Bot,
  Check,
  BellRing,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import {
  useWallet,
  calculateSafeLiquidationPrice,
  clampFuturesTradingFeePercent,
  computeSafeTradeFeeUsd,
  RealFuturesCollateralBalanceResult
} from '../context/WalletContext';
import { DEFAULT_PRICES, FUTURES_PAIRS_CATALOG, LivePriceData, isTokenPriceLocked, fetchLiveCryptoPrices, upsertRealTimeDexQuote } from '../services/liveMarket';
import { findDexPair, getPinnedDexPair } from '../services/dexTradesService';
import { fetchMarketOrderBookAndTrades, MarketLiveTrade, MarketOrderBookTradesSnapshot } from '../services/orderBookTradesService';
import { LivePriceFlash } from './LivePriceFlash';
import {
  ChartTimeframe,
  ALL_CHART_TIMEFRAMES,
  DEFAULT_CUSTOM_TIMEFRAMES
} from '../services/chartData';
import { ChartTimeframeModal } from './ChartTimeframeModal';
import { PriceChart } from './PriceChart';
import { formatCompactCurrencyValue } from '../services/currency';
import { CryptoIcon } from './CryptoIcon';
import { getAllFuturesPairs, syncFuturesPairsWithServer } from '../services/tradingBotService';
import { AddFuturesPairModal } from './AddFuturesPairModal';
import { TradingBotModal } from './TradingBotModal';
import { FuturesMarketPair, FuturesPosition, Language, NetworkId } from '../types';
import { getStoredAppLanguage, LANGUAGE_CHANGED_EVENT } from '../services/i18n';
import { SmartAiTpSlModal } from './SmartAiTpSlModal';
import { TOKEN_METADATA_CATALOG } from '../services/tokenMetadata';
import { PriceAlertModal } from './PriceAlertModal';
import { getActiveAlertsCount, PRICE_ALERTS_UPDATED_EVENT } from '../services/priceAlertService';
import { getStockBySymbol } from '../services/stockMarketService';
import { AssetVerifiedBadge } from './AssetVerifiedBadge';
import { getFuturesMarketAdminConfig, resolveAssetVerificationBadge, resolveFuturesPairMode } from '../services/futuresMarketControlService';
import { isAdminSessionActiveSync } from '../services/adminAuthService';
import { isAuthorizedDeveloperWallet } from '../services/developerAuth';

const parseNumericSupply = (supplyStr?: string): number => {
  if (!supplyStr) return 0;
  const upper = supplyStr.toUpperCase();
  const match = upper.replace(/,/g, '').match(/([0-9]+(\.[0-9]+)?)/);
  if (!match) return 0;
  let val = parseFloat(match[1]);
  if (/\d\s*T\b|TRILLION/.test(upper)) val *= 1e12;
  else if (/\d\s*B\b|BILLION/.test(upper)) val *= 1e9;
  else if (/\d\s*M\b|MILLION/.test(upper)) val *= 1e6;
  else if (/\d\s*K\b/.test(upper)) val *= 1e3;
  return Number.isFinite(val) && val > 0 ? val : 0;
};

const priceTierUsd = (price: number): number => {
  if (price >= 10000) return 4500;
  if (price >= 1000) return 2500;
  if (price >= 10) return 1500;
  if (price >= 1) return 800;
  return 400;
};

const formatOrderBookAmount = (amt: number): string => {
  if (amt >= 1_000_000_000) return `${(amt / 1_000_000_000).toFixed(2)}B`;
  if (amt >= 1_000_000) return `${(amt / 1_000_000).toFixed(2)}M`;
  if (amt >= 10_000) return `${(amt / 1_000).toFixed(1)}K`;
  if (amt >= 100) return amt.toFixed(1);
  if (amt >= 1) return amt.toFixed(2);
  return amt.toFixed(4);
};

const formatOrderBookPrice = (price: number, precision: number): string => {
  if (!price || !Number.isFinite(price)) return '0';
  if (price >= 1000) {
    return price.toLocaleString(undefined, { minimumFractionDigits: precision, maximumFractionDigits: precision });
  }
  return price.toFixed(precision);
};

const formatCompactUsd = (val: number): string => {
  if (!Number.isFinite(val) || val <= 0) return '$0';
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  if (val >= 100) return `$${val.toFixed(0)}`;
  if (val >= 10) return `$${val.toFixed(1)}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  return `$${val.toFixed(3)}`;
};

const formatTickStepLabel = (step: number): string => {
  if (!Number.isFinite(step) || step <= 0) return '0.01';
  if (step >= 100) return step.toFixed(0);
  if (step >= 1) return step % 1 === 0 ? step.toFixed(0) : step.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  const decimals = Math.min(8, Math.max(2, -Math.floor(Math.log10(step))));
  return step.toFixed(decimals).replace(/0+$/, '').replace(/\.$/, '');
};

const formatTradeTime = (ts: number, isId: boolean): string => {
  if (!ts || !Number.isFinite(ts)) return '--';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return isId ? `${diffSec}d lalu` : `${diffSec}s ago`;
  if (diffSec < 3600) return isId ? `${Math.floor(diffSec / 60)}m lalu` : `${Math.floor(diffSec / 60)}m ago`;
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '--';
  }
};

const parseVolumeToNumber = (volStr?: string | number, fallbackPrice: number = 1): number => {
  if (typeof volStr === 'number') return volStr;
  if (!volStr) return fallbackPrice >= 1 ? 2640000000 : 850000;
  const str = String(volStr).toUpperCase().replace(/[^0-9.KMB]/g, '').trim();
  if (str.endsWith('B')) return (parseFloat(str) || 1) * 1_000_000_000;
  if (str.endsWith('M')) return (parseFloat(str) || 1) * 1_000_000;
  if (str.endsWith('K')) return (parseFloat(str) || 1) * 1_000;
  const parsed = parseFloat(str);
  return isNaN(parsed) ? (fallbackPrice >= 1 ? 2640000000 : 850000) : parsed;
};

const formatVolumeUsd = (num: number): string => {
  if (num >= 1_000_000_000) {
    return `$${(num / 1_000_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}B`;
  }
  if (num >= 1_000_000) {
    return `$${(num / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M`;
  }
  if (num >= 1_000) {
    return `$${(num / 1_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}K`;
  }
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatTokenVolume = (amount: number): string => {
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(2)}B`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `${(amount / 1_000).toFixed(2)}K`;
  }
  return amount >= 1 ? amount.toFixed(2) : amount.toFixed(4);
};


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
  usdValue?: number;
  isWhale?: boolean;
  realTradeCount?: number;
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

const FUTURES_ONCHAIN_NETWORKS: Array<{ id: NetworkId; label: string; nativeSym: string; chips: string[] }> = [
  { id: 'base-mainnet', label: 'Base', nativeSym: 'ETH', chips: ['USDT', 'USDC', 'ETH'] },
  { id: 'bsc', label: 'BSC', nativeSym: 'BNB', chips: ['USDT', 'BNB'] },
  { id: 'ethereum', label: 'ETH', nativeSym: 'ETH', chips: ['USDT', 'USDC', 'ETH'] },
  { id: 'arbitrum', label: 'ARB', nativeSym: 'ETH', chips: ['USDT', 'ETH'] },
  { id: 'polygon', label: 'POL', nativeSym: 'POL', chips: ['USDT', 'POL'] },
  { id: 'optimism', label: 'OP', nativeSym: 'ETH', chips: ['USDT', 'ETH'] },
  { id: 'avalanche', label: 'AVAX', nativeSym: 'AVAX', chips: ['USDT', 'AVAX'] },
  { id: 'solana', label: 'SOL', nativeSym: 'SOL', chips: ['USDT', 'USDC', 'SOL'] }
];

export const FuturesTradingModal: React.FC<FuturesTradingModalProps> = ({
  isOpen,
  onClose,
  initialPair = 'BTC/USDT'
}) => {
  const {
    livePrices,
    tokens,
    activeAccount,
    activeNetworkId,
    futuresPositions,
    futuresOrders,
    futuresConfig,
    openFuturesPosition,
    fetchRealFuturesCollateralBalance,
    createFuturesLimitOrder,
    cancelFuturesLimitOrder,
    closeFuturesPosition,
    updatePositionTpSl,
    formatCurrency,
    qrisConfig,
    showToast,
    settings,
    claimDemoFuturesFunds,
    demoFuturesBalance,
    resetDemoFuturesBalance,
    getOffChainIdrBalance,
    offChainIdrVersion
  } = useWallet();

  const selectedCurrency = (settings?.currency || 'USD').toUpperCase().trim();
  const effectiveRateIdr = qrisConfig?.exchangeRateIdrPerUsd || 16250;
  const formatDisplayPrice = (usdVal: number) => formatCurrency(usdVal, { rateIdr: effectiveRateIdr });
  const formatDisplayCompact = (usdVal: number) =>
    formatCompactCurrencyValue(usdVal, selectedCurrency, { rateIdr: effectiveRateIdr });

  const isAdminListingAllowed =
    isAdminSessionActiveSync() ||
    (isAuthorizedDeveloperWallet(activeAccount?.address, settings?.protocolFee?.feeRecipientAddress) && !settings?.hideDeveloperMode);

  // Language synchronization (ID / EN)
  const [modalLang, setModalLang] = useState<Language>(() => getStoredAppLanguage());
  const isId = (settings?.language || modalLang) === 'id';

  useEffect(() => {
    const handleLang = (e: any) => {
      const l = e?.detail || getStoredAppLanguage();
      setModalLang(l);
    };
    window.addEventListener(LANGUAGE_CHANGED_EVENT, handleLang);
    return () => window.removeEventListener(LANGUAGE_CHANGED_EVENT, handleLang);
  }, []);

  useEffect(() => {
    if (settings?.language && settings.language !== modalLang) {
      setModalLang(settings.language as Language);
    }
  }, [settings?.language]);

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
  const [isPriceAlertOpen, setIsPriceAlertOpen] = useState<boolean>(false);
  const [activeAlertsCount, setActiveAlertsCount] = useState<number>(() => getActiveAlertsCount());

  useEffect(() => {
    const syncAlerts = () => setActiveAlertsCount(getActiveAlertsCount());
    syncAlerts();
    window.addEventListener(PRICE_ALERTS_UPDATED_EVENT, syncAlerts);
    return () => window.removeEventListener(PRICE_ALERTS_UPDATED_EVENT, syncAlerts);
  }, []);

  // Listen to custom pairs additions/removals and admin verification config changes
  useEffect(() => {
    const applyIfChanged = () => {
      const next = getAllFuturesPairs();
      setFuturesPairsList(prev => {
        if (
          prev.length === next.length &&
          prev.every(
            (p, i) =>
              p.symbol === next[i]?.symbol &&
              p.maxLeverage === next[i]?.maxLeverage &&
              p.volume24hUsd === next[i]?.volume24hUsd &&
              p.isPopular === next[i]?.isPopular &&
              p.verificationBadge === next[i]?.verificationBadge
          )
        ) {
          return prev;
        }
        return next;
      });
    };

    syncFuturesPairsWithServer().then(applyIfChanged);
    window.addEventListener('futures-pairs-updated', applyIfChanged);
    window.addEventListener('futures-market-config-updated', applyIfChanged);
    return () => {
      window.removeEventListener('futures-pairs-updated', applyIfChanged);
      window.removeEventListener('futures-market-config-updated', applyIfChanged);
    };
  }, []);

  // Main page tab on chart screen: 'overview' | 'positions'
  const [activeTab, setActiveTab] = useState<'overview' | 'positions'>('overview');

  // Trade screen bottom tab: 'positions' | 'orders'
  const [tradeBottomTab, setTradeBottomTab] = useState<'positions' | 'orders'>('positions');

  // Timeframe selector & Custom Timeframe Modal ("Pengaturan waktu")
  const [chartTimeframe, setChartTimeframe] = useState<ChartTimeframe>('5m');
  const [isTimeframeModalOpen, setIsTimeframeModalOpen] = useState<boolean>(false);
  const [customTimeframes, setCustomTimeframes] = useState<ChartTimeframe[]>(() => {
    try {
      const saved = localStorage.getItem('baserocky_custom_chart_timeframes_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_CUSTOM_TIMEFRAMES;
  });

  // Full Orderbook Drawer / Modal
  const [isOrderBookModalOpen, setIsOrderBookModalOpen] = useState<boolean>(false);
  const [orderBookSubTab, setOrderBookSubTab] = useState<'orderbook' | 'trades'>('orderbook');

  // Trade Form States
  const [tradingAccountMode, setTradingAccountMode] = useState<'demo' | 'real'>('demo');
  const [tradingEngineMode, setTradingEngineMode] = useState<'futures' | 'binary'>('futures');
  const [orderSide, setOrderSide] = useState<'long' | 'short'>('long');
  const [orderType, setOrderType] = useState<'market' | 'limit'>('market');
  const [isOrderTypeMenuOpen, setIsOrderTypeMenuOpen] = useState<boolean>(false);
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [marginMode, setMarginMode] = useState<'cross' | 'isolated'>('cross');
  const [leverage, setLeverage] = useState<number>(10);
  const [isLeverageModalOpen, setIsLeverageModalOpen] = useState<boolean>(false);

  // Unit mode: 'USDT' (dollar margin) or 'BASE' (coin quantity)
  const [amountUnit, setAmountUnit] = useState<'BASE' | 'USDT'>('USDT');
  const [amountInput, setAmountInput] = useState<string>('');
  const [sliderPercentage, setSliderPercentage] = useState<number>(0);
  const [collateralTokenSymbol, setCollateralTokenSymbol] = useState<string>('USDT');
  const [collateralNetworkId, setCollateralNetworkId] = useState<NetworkId>(() => {
    const matched = FUTURES_ONCHAIN_NETWORKS.find(n => n.id === activeNetworkId);
    return matched ? matched.id : 'base-mainnet';
  });
  const [onChainCollateralInfo, setOnChainCollateralInfo] = useState<RealFuturesCollateralBalanceResult | null>(null);
  const [isCheckingOnChainBal, setIsCheckingOnChainBal] = useState<boolean>(false);
  const [onChainRefreshNonce, setOnChainRefreshNonce] = useState<number>(0);

  // Order Book Precision / Tick Grouping Multiplier (1x, 5x, 10x token-aware step)
  const [orderBookTickMultiplier, setOrderBookTickMultiplier] = useState<number>(1);
  const [isPrecisionMenuOpen, setIsPrecisionMenuOpen] = useState<boolean>(false);
  const [orderBookFlashKey, setOrderBookFlashKey] = useState<string | null>(null);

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

  // Current pair details from catalog
  const currentPairMeta = useMemo(() => {
    return futuresPairsList.find(p => p.symbol === selectedPairSymbol) || futuresPairsList[0] || FUTURES_PAIRS_CATALOG[0];
  }, [selectedPairSymbol, futuresPairsList]);

  // Sync pair when initialPair changes
  useEffect(() => {
    if (initialPair) setSelectedPairSymbol(initialPair);
  }, [initialPair]);

  // Reset order book tick grouping when pair changes
  useEffect(() => {
    setOrderBookTickMultiplier(1);
    setIsPrecisionMenuOpen(false);
  }, [selectedPairSymbol]);

  const [resolvedDexMeta, setResolvedDexMeta] = useState<{
    symbol: string;
    pairAddress?: string;
    chainId?: string;
    contractAddress?: string;
    marketCapUsd?: number;
    liquidityUsd?: number;
    volume24hUsd?: number;
    embedUrl?: string;
  } | null>(null);
  const resolvedDexMetaRef = useRef(resolvedDexMeta);
  resolvedDexMetaRef.current = resolvedDexMeta;

  const isAdminControlled = useMemo(() => {
    if (!currentPairMeta?.baseSymbol) return false;
    return (
      resolveFuturesPairMode(currentPairMeta, getFuturesMarketAdminConfig()) === 'locked' ||
      isTokenPriceLocked(currentPairMeta.baseSymbol)
    );
  }, [currentPairMeta, livePrices, futuresPairsList]);

  useEffect(() => {
    if (!isOpen || !currentPairMeta?.baseSymbol) return;
    const baseSym = currentPairMeta.baseSymbol.toUpperCase().trim();

    if (isAdminControlled) {
      setResolvedDexMeta(null);
      return;
    }

    const isStockPerp = Boolean(getStockBySymbol(baseSym)) || currentPairMeta.globalSource === 'yahoo';
    const BINANCE_MAJORS = new Set([
      'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'LTC', 'AVAX', 'SUI', 'LINK', 'DOT',
      'SHIB', 'PEPE', 'ARB', 'OP', 'TON', 'NEAR', 'BONK', 'WIF', 'FLOKI', 'MATIC', 'POL',
      'TRX', 'ZEC', 'UNI', 'HYPE', 'XMR', 'AAVE', 'MKR', 'INJ', 'APT', 'TIA', 'SEI', 'FET', 'RENDER',
      'WLD', 'JUP', 'PYTH', 'ENA', 'PENDLE', 'ONDO', 'TAO', 'STX', 'IMX', 'GRT', 'LDO', 'CRV',
      'SNX', 'COMP', 'SUSHI', 'CAKE', 'GMX', 'DYDX', 'STRK', 'ZK', 'EIGEN', 'FTM', 'XLM', 'ALGO',
      'FIL', 'HBAR', 'BCH', 'ICP', 'ETC', 'KAS', 'MEME', 'ANT'
    ]);
    const rawContract = typeof currentPairMeta.contractAddress === 'string' ? currentPairMeta.contractAddress.trim() : '';
    const validContract = rawContract.length >= 20 && !/^0x0+$/i.test(rawContract) ? rawContract : '';
    const explicitGlobalExchange = currentPairMeta.globalSource === 'binance' || currentPairMeta.globalSource === 'coingecko';
    const isDexMemecoin = !isStockPerp && !explicitGlobalExchange && (
      currentPairMeta.globalSource === 'dexscreener' ||
      (!BINANCE_MAJORS.has(baseSym) && Boolean(validContract))
    );

    let cancelled = false;
    setResolvedDexMeta(prev => (prev?.symbol === baseSym ? prev : null));

    const pullQuotes = async () => {
      if (isTokenPriceLocked(baseSym) || resolveFuturesPairMode(currentPairMeta, getFuturesMarketAdminConfig()) === 'locked') {
        return;
      }

      if (isStockPerp) {
        const { syncStocksFromMarketApi } = await import('../services/stockMarketService');
        await syncStocksFromMarketApi(true).catch(() => {});
        return;
      }

      await fetchLiveCryptoPrices(true, [{
        baseSymbol: baseSym,
        globalSource: currentPairMeta.globalSource,
        globalSymbol: currentPairMeta.globalSymbol,
        contractAddress: validContract || undefined,
        networkId: currentPairMeta.networkId
      }]).catch(() => {});

      if (cancelled) return;
      if (isTokenPriceLocked(baseSym) || resolveFuturesPairMode(currentPairMeta, getFuturesMarketAdminConfig()) === 'locked') {
        return;
      }

      if (isDexMemecoin) {
        const curResolved = resolvedDexMetaRef.current;
        const liveMeta = livePrices[baseSym];
        const pinnedMeta = curResolved?.symbol === baseSym && curResolved.pairAddress && curResolved.chainId
          ? { chainId: curResolved.chainId, pairAddress: curResolved.pairAddress }
          : (liveMeta?.source === 'dexscreener' && liveMeta?.pairAddress && liveMeta?.chainId
              ? { chainId: liveMeta.chainId, pairAddress: liveMeta.pairAddress }
              : null);

        let dexPair = pinnedMeta
          ? await getPinnedDexPair(pinnedMeta.chainId, pinnedMeta.pairAddress).catch(() => null)
          : null;

        if (!dexPair) {
          dexPair = await findDexPair({
            contractAddress: validContract || undefined,
            symbol: baseSym,
            networkId: currentPairMeta.networkId
          }).catch(() => null);
        }
        if (cancelled) return;
        if (isTokenPriceLocked(baseSym) || resolveFuturesPairMode(currentPairMeta, getFuturesMarketAdminConfig()) === 'locked') {
          return;
        }
        if (!dexPair) {
          setResolvedDexMeta(prev => (prev?.symbol === baseSym ? prev : { symbol: baseSym }));
          return;
        }

        setResolvedDexMeta({
          symbol: baseSym,
          pairAddress: dexPair.pairAddress,
          chainId: dexPair.chainId,
          contractAddress: dexPair.baseToken?.address || validContract || undefined,
          marketCapUsd: dexPair.marketCapUsd || dexPair.fdv || 0,
          liquidityUsd: dexPair.liquidityUsd || 0,
          volume24hUsd: dexPair.volume24hUsd || 0,
          embedUrl: dexPair.embedUrl
        });

        if (dexPair.volume24hUsd > 0) {
          setLiveVolumeUsd(dexPair.volume24hUsd);
        }

        upsertRealTimeDexQuote(baseSym, {
          priceUsd: dexPair.priceUsd,
          change24h: dexPair.change24h,
          volume24h: dexPair.volume24hUsd || 0,
          marketCapUsd: dexPair.marketCapUsd || dexPair.fdv || 0,
          liquidityUsd: dexPair.liquidityUsd || 0,
          pairAddress: dexPair.pairAddress,
          chainId: dexPair.chainId,
          contractAddress: dexPair.baseToken?.address || validContract || undefined,
          source: 'dexscreener'
        });
      } else if (
        !isStockPerp &&
        !isDexMemecoin &&
        currentPairMeta.globalSource !== 'dexscreener' &&
        currentPairMeta.globalSource !== 'coingecko' &&
        currentPairMeta.globalSource !== 'yahoo' &&
        (currentPairMeta.globalSource === 'binance' || BINANCE_MAJORS.has(baseSym) || Boolean(currentPairMeta.globalSymbol))
      ) {
        // Real-time sub-2s ticker refresh directly via Binance Vision + USD-M Futures fapi (rejects delisted/stale spot feeds)
        const rawGSym = String(currentPairMeta.globalSymbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const tickerSym = rawGSym
          ? (rawGSym.endsWith('USDT') ? rawGSym : `${rawGSym}USDT`)
          : (baseSym === 'TRON' ? 'TRXUSDT' : `${baseSym}USDT`);
        const applyFreshBinanceItem = (item: any, requireMinVol: boolean): boolean => {
          const p = parseFloat(item?.lastPrice || '0');
          const vol = parseFloat(item?.quoteVolume || '0');
          const closeTime = Number(item?.closeTime || 0);
          const isStale = closeTime > 0 && (Date.now() - closeTime > 6 * 3600_000);
          if (!Number.isFinite(p) || p <= 0 || isStale || (requireMinVol && (!Number.isFinite(vol) || vol < 1000))) {
            return false;
          }
          if (!cancelled && !isTokenPriceLocked(baseSym)) {
            upsertRealTimeDexQuote(baseSym, {
              priceUsd: p,
              change24h: parseFloat(item?.priceChangePercent || '0') || 0,
              high24h: parseFloat(item?.highPrice || '0') || p * 1.02,
              low24h: parseFloat(item?.lowPrice || '0') || p * 0.98,
              volume24h: Number.isFinite(vol) && vol > 0 ? Math.round(vol) : 1000000,
              source: 'binance'
            });
          }
          return true;
        };

        let updatedFromBinance = false;
        const bRes = await fetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(tickerSym)}`, {
          signal: AbortSignal.timeout(2500)
        }).catch(() => null);
        if (bRes && bRes.ok) {
          const item = await bRes.json().catch(() => null);
          updatedFromBinance = applyFreshBinanceItem(item, true);
        }
        if (!cancelled && !updatedFromBinance) {
          const fRes = await fetch(`https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=${encodeURIComponent(tickerSym)}`, {
            signal: AbortSignal.timeout(2500)
          }).catch(() => null);
          if (fRes && fRes.ok) {
            const fItem = await fRes.json().catch(() => null);
            applyFreshBinanceItem(fItem, false);
          }
        }
      }
    };

    void pullQuotes();
    const intervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void pullQuotes();
    }, isStockPerp ? 6000 : isDexMemecoin ? 3000 : 1800);

    const handleResumePull = () => {
      if (!cancelled) void pullQuotes();
    };
    window.addEventListener('baserocky-app-resumed', handleResumePull);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('baserocky-app-resumed', handleResumePull);
    };
  }, [isOpen, isAdminControlled, currentPairMeta?.baseSymbol, currentPairMeta?.globalSource, currentPairMeta?.globalSymbol, currentPairMeta?.contractAddress, currentPairMeta?.networkId]);

  // Current live market price of base asset
  const basePriceData: LivePriceData = useMemo(() => {
    const sym = currentPairMeta.baseSymbol.toUpperCase().trim();
    const stockMatch = getStockBySymbol(sym);
    const fallbackInitial =
      typeof currentPairMeta.initialPriceUsd === 'number' && currentPairMeta.initialPriceUsd > 0
        ? currentPairMeta.initialPriceUsd
        : (stockMatch?.priceUsd || DEFAULT_PRICES[sym]?.priceUsd || 0);
    return livePrices[sym] || {
      symbol: sym,
      priceUsd: fallbackInitial,
      change24h: stockMatch?.change24h ?? DEFAULT_PRICES[sym]?.change24h ?? 0,
      source: 'baseline',
      lastUpdated: Date.now(),
      direction: 'neutral'
    };
  }, [livePrices, currentPairMeta]);

  const currentPrice = basePriceData.priceUsd;
  const isPositive = basePriceData.change24h >= 0;

  // Synchronize limitPriceInput when switching pair or when first live price resolves
  const syncedLimitPairRef = useRef<{ symbol: string; hasAuthenticPrice: boolean }>({ symbol: '', hasAuthenticPrice: false });
  useEffect(() => {
    const sym = currentPairMeta.baseSymbol.toUpperCase().trim();
    const isAuthentic = Boolean(livePrices[sym]?.priceUsd && livePrices[sym].priceUsd > 0);
    if (
      currentPrice > 0 &&
      (syncedLimitPairRef.current.symbol !== selectedPairSymbol ||
        (!syncedLimitPairRef.current.hasAuthenticPrice && isAuthentic))
    ) {
      const precision = currentPairMeta.pricePrecision ?? (currentPrice >= 1 ? 2 : currentPrice >= 0.01 ? 4 : 6);
      setLimitPriceInput(currentPrice.toFixed(precision));
      syncedLimitPairRef.current = { symbol: selectedPairSymbol, hasAuthenticPrice: isAuthentic };
    }
  }, [selectedPairSymbol, currentPrice, currentPairMeta.baseSymbol, currentPairMeta.pricePrecision, livePrices]);

  const formatCryptoPrice = (price: number) => {
    if (!price || price <= 0) return '0.00';
    if (price >= 1000) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (price >= 1) return price.toFixed(2);
    if (price >= 0.01) return price.toFixed(4);
    if (price >= 0.0001) return price.toFixed(6);
    return price.toFixed(8);
  };

  // Authentic 24h Volume synced from real global feeds / DexScreener / pair config (no synthetic drift)
  const [liveVolumeUsd, setLiveVolumeUsd] = useState<number>(() => {
    return parseVolumeToNumber(currentPairMeta?.volume24hUsd, currentPrice);
  });

  // One-time cleanup of legacy synthetic baserocky_pair_vol_* localStorage entries
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('baserocky_pair_vol_')) {
          keysToDelete.push(k);
        }
      }
      keysToDelete.forEach((k) => localStorage.removeItem(k));
    } catch {}
  }, []);

  // Re-sync volume cleanly when switching pairs or receiving authentic feed updates
  useEffect(() => {
    const baseSym = currentPairMeta.baseSymbol.toUpperCase().trim();
    if (resolvedDexMeta?.symbol === baseSym && Number(resolvedDexMeta.volume24hUsd) > 0) {
      setLiveVolumeUsd(Number(resolvedDexMeta.volume24hUsd));
      return;
    }
    const isAuthenticFeed =
      basePriceData.source === 'binance' ||
      basePriceData.source === 'dexscreener' ||
      basePriceData.source === 'coingecko' ||
      basePriceData.source === 'yahoo';
    if (isAuthenticFeed && Number(basePriceData.volume24h) > 0) {
      setLiveVolumeUsd(Number(basePriceData.volume24h));
      return;
    }
    setLiveVolumeUsd(parseVolumeToNumber(currentPairMeta?.volume24hUsd, currentPrice));
  }, [
    currentPairMeta?.symbol,
    currentPairMeta?.baseSymbol,
    currentPairMeta?.volume24hUsd,
    resolvedDexMeta?.symbol,
    resolvedDexMeta?.volume24hUsd,
    basePriceData.source,
    basePriceData.volume24h
  ]);

  // Only reflect explicit Chart Bot volume ticks when a configured bot emits volumeUsd > 0
  useEffect(() => {
    const baseSym = currentPairMeta.baseSymbol;
    const handleBotTick = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const tickVol = Number(detail?.volumeUsd || 0);
      if (detail && detail.botId && detail.symbol === baseSym && Number.isFinite(tickVol) && tickVol > 0) {
        setLiveVolumeUsd((prev) => prev + tickVol);
      }
    };
    window.addEventListener('chart-bot-tick', handleBotTick);
    return () => {
      window.removeEventListener('chart-bot-tick', handleBotTick);
    };
  }, [currentPairMeta.baseSymbol]);

  // Real On-Chain (DexScreener / GeckoTerminal) & Live Exchange (Binance) Order Book + Trades state
  const [marketSnapshot, setMarketSnapshot] = useState<MarketOrderBookTradesSnapshot | null>(null);
  const [isLoadingOrderBook, setIsLoadingOrderBook] = useState<boolean>(false);
  const [orderBookDisplayUnit, setOrderBookDisplayUnit] = useState<'qty' | 'usd'>('usd');
  const [tradeSizeFilter, setTradeSizeFilter] = useState<'all' | 'small' | 'large'>('all');

  // Helper to determine token circulating/max supply for fallback depth sizing
  const getEffectiveTokenSupply = (sym: string): number => {
    const about = COIN_ABOUT_DATA[sym];
    if (about?.maxSupply) {
      const s = parseNumericSupply(about.maxSupply);
      if (s > 0) return s;
    }
    const meta = (TOKEN_METADATA_CATALOG as Record<string, any>)[sym];
    if (meta?.totalSupply) {
      const s = parseNumericSupply(meta.totalSupply);
      if (s > 0) return s;
    }
    if (typeof window !== 'undefined') {
      try {
        const customRaw = localStorage.getItem('baserocky_custom_tokens');
        if (customRaw) {
          const list = JSON.parse(customRaw);
          const f = list.find((t: any) => t.symbol?.toUpperCase() === sym.toUpperCase());
          if (f?.totalSupply) {
            const s = parseNumericSupply(String(f.totalSupply));
            if (s > 0) return s;
          }
        }
        const depRaw = localStorage.getItem('baserocky_deployed_tokens_v1');
        if (depRaw) {
          const list = JSON.parse(depRaw);
          const f = list.find((t: any) => t.symbol?.toUpperCase() === sym.toUpperCase());
          if (f?.totalSupply) {
            const s = parseNumericSupply(String(f.totalSupply));
            if (s > 0) return s;
          }
        }
      } catch {}
    }
    return 100_000_000;
  };

  // Memoize token supply to prevent repetitive localStorage access on tick
  const currentPairTokenSupply = useMemo(() => {
    return getEffectiveTokenSupply(currentPairMeta.baseSymbol);
  }, [currentPairMeta.baseSymbol]);

  const currentPriceRef = useRef<number>(currentPrice);
  currentPriceRef.current = currentPrice;
  const currentPairMetaRef = useRef(currentPairMeta);
  currentPairMetaRef.current = currentPairMeta;

  // Poll real on-chain / exchange orderbook & live trades for ALL pairs & chains
  useEffect(() => {
    if (!isOpen || !currentPairMeta?.baseSymbol) return;
    let cancelled = false;
    const baseSym = currentPairMeta.baseSymbol.toUpperCase().trim();
    const pairAddr = resolvedDexMeta?.symbol === baseSym ? resolvedDexMeta.pairAddress : undefined;
    const chainId = resolvedDexMeta?.symbol === baseSym ? resolvedDexMeta.chainId : currentPairMeta.networkId;
    const contractAddr = (resolvedDexMeta?.symbol === baseSym ? resolvedDexMeta.contractAddress : undefined) || currentPairMeta.contractAddress;

    setMarketSnapshot(prev => (prev && prev.pairAddress && prev.pairAddress === (pairAddr || prev.pairAddress)) ? prev : null);

    const loadSnapshot = async (showSpinner: boolean) => {
      if (showSpinner) setIsLoadingOrderBook(true);
      try {
        const snap = await fetchMarketOrderBookAndTrades({
          symbol: baseSym,
          pairAddress: pairAddr,
          networkId: chainId,
          contractAddress: contractAddr,
          globalSource: currentPairMeta.globalSource,
          globalSymbol: currentPairMeta.globalSymbol,
          priceUsd: currentPriceRef.current,
          isAdminControlled
        });
        if (!cancelled && snap) {
          setMarketSnapshot(snap);
        }
      } finally {
        if (!cancelled && showSpinner) setIsLoadingOrderBook(false);
      }
    };

    void loadSnapshot(true);
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void loadSnapshot(false);
    }, 3200);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [
    isOpen,
    currentPairMeta?.symbol,
    currentPairMeta?.baseSymbol,
    currentPairMeta?.networkId,
    currentPairMeta?.contractAddress,
    currentPairMeta?.globalSource,
    currentPairMeta?.globalSymbol,
    resolvedDexMeta?.symbol,
    resolvedDexMeta?.pairAddress,
    resolvedDexMeta?.chainId,
    resolvedDexMeta?.contractAddress,
    isAdminControlled
  ]);

  // Token-aware base tick size for real Order Book grouping
  const baseOrderBookTick = useMemo(() => {
    const p = currentPrice > 0 ? currentPrice : 1;
    const exp = Math.floor(Math.log10(Math.max(p, 1e-8))) - 3;
    return Math.pow(10, Math.max(-8, Math.min(2, exp)));
  }, [currentPrice]);

  const orderBookTickOptions = useMemo(() => {
    return [1, 5, 10].map(mult => ({
      mult,
      step: baseOrderBookTick * mult,
      label: formatTickStepLabel(baseOrderBookTick * mult)
    }));
  }, [baseOrderBookTick]);

  const activeTickOption = useMemo(() => {
    return orderBookTickOptions.find(o => o.mult === orderBookTickMultiplier) || orderBookTickOptions[0];
  }, [orderBookTickOptions, orderBookTickMultiplier]);

  const handleSelectOrderBookPrice = (price: number, sideLabel: 'ask' | 'bid', flashKey?: string) => {
    if (!Number.isFinite(price) || price <= 0) return;
    const prec = currentPairMeta.pricePrecision ?? (price >= 1 ? 2 : price >= 0.01 ? 4 : 6);
    const formattedPrice = price.toFixed(prec);
    setOrderType('limit');
    setLimitPriceInput(formattedPrice);
    if (flashKey) {
      setOrderBookFlashKey(flashKey);
      window.setTimeout(() => {
        setOrderBookFlashKey(prev => (prev === flashKey ? null : prev));
      }, 650);
    }
    showToast({
      type: 'info',
      title: isId ? 'Harga Limit Diisi' : 'Limit Price Set',
      message: isId
        ? `Order ${sideLabel === 'bid' ? 'Bid' : 'Ask'} → Limit $${formattedPrice}`
        : `${sideLabel === 'bid' ? 'Bid' : 'Ask'} level → Limit $${formattedPrice}`,
      duration: 2200
    });
  };

  // Build sorted Order Book levels (bids descending from spread, asks ascending from spread)
  // Uses authentic Binance / On-Chain AMM + real trade clusters, merged with user's active limit orders
  // Supports live bucket grouping via activeTickOption.step
  const orderBookTicks = useMemo<{ asks: OrderBookRow[]; bids: OrderBookRow[]; spreadUsd: number; spreadPct: number }>(() => {
    const baseSym = currentPairMeta.baseSymbol.toUpperCase().trim();
    const userPairOrders = (futuresOrders || []).filter(
      o => o.status === 'pending' && o.symbol?.toUpperCase().startsWith(`${baseSym}/`)
    );

    const rawBids = (marketSnapshot?.bids || []).map(b => ({
      price: b.price,
      amount: b.amount,
      usdValue: b.usdValue,
      isWhale: b.isWhale,
      realTradeCount: b.realTradeCount
    }));
    const rawAsks = (marketSnapshot?.asks || []).map(a => ({
      price: a.price,
      amount: a.amount,
      usdValue: a.usdValue,
      isWhale: a.isWhale,
      realTradeCount: a.realTradeCount
    }));

    // Fallback spread only if real feed hasn't arrived yet or asset is admin-controlled / stock perp
    if (rawBids.length === 0 || rawAsks.length === 0) {
      const priceNow = currentPrice > 0 ? currentPrice : 1;
      const liqBase = Math.max(2500, currentPairMeta.openInterestUsd || priceTierUsd(priceNow) * 10);
      const pctSteps = [0.0008, 0.0018, 0.0032, 0.005, 0.0075, 0.0105, 0.014, 0.0185, 0.024, 0.031, 0.04, 0.052, 0.068, 0.088, 0.115, 0.15];
      pctSteps.forEach((pct, i) => {
        const w = i === 0 ? pct : pct - pctSteps[i - 1];
        const usdPerSide = Math.max(15, liqBase * w * 0.45);
        const bidP = Math.max(priceNow * 0.0001, priceNow * (1 - pct));
        const askP = priceNow * (1 + pct);
        rawBids.push({ price: bidP, amount: usdPerSide / Math.max(bidP, 1e-12), usdValue: usdPerSide, isWhale: usdPerSide >= 500, realTradeCount: 0 });
        rawAsks.push({ price: askP, amount: usdPerSide / Math.max(askP, 1e-12), usdValue: usdPerSide, isWhale: usdPerSide >= 500, realTradeCount: 0 });
      });
    }

    // Inject user's active limit orders into visible depth levels
    userPairOrders.forEach(o => {
      if (o.limitPrice > 0 && o.marginUsd > 0) {
        const notional = o.marginUsd * Math.max(1, o.leverage);
        const amt = notional / o.limitPrice;
        const entry = {
          price: o.limitPrice,
          amount: amt,
          usdValue: notional,
          isWhale: notional >= 500,
          realTradeCount: 1
        };
        if (o.side === 'long') rawBids.push(entry);
        else rawAsks.push(entry);
      }
    });

    // Aggregate into price buckets when tick grouping multiplier > 1
    const groupStep = activeTickOption?.step || 0;
    const aggregateSide = (
      items: Array<{ price: number; amount: number; usdValue: number; isWhale?: boolean; realTradeCount?: number }>,
      side: 'bid' | 'ask'
    ) => {
      if (orderBookTickMultiplier <= 1 || !Number.isFinite(groupStep) || groupStep <= 0) {
        return items;
      }
      const bucketMap = new Map<number, { price: number; amount: number; usdValue: number; isWhale: boolean; realTradeCount: number }>();
      items.forEach(item => {
        if (!Number.isFinite(item.price) || item.price <= 0) return;
        const bucketPrice = side === 'ask'
          ? Math.ceil(item.price / groupStep) * groupStep
          : Math.floor(item.price / groupStep) * groupStep;
        const roundedKey = Number(bucketPrice.toFixed(10));
        const existing = bucketMap.get(roundedKey);
        const usd = item.usdValue || item.price * item.amount;
        if (existing) {
          existing.amount += item.amount;
          existing.usdValue += usd;
          existing.isWhale = existing.isWhale || Boolean(item.isWhale) || existing.usdValue >= 500;
          existing.realTradeCount += item.realTradeCount || 0;
        } else {
          bucketMap.set(roundedKey, {
            price: roundedKey,
            amount: item.amount,
            usdValue: usd,
            isWhale: Boolean(item.isWhale) || usd >= 500,
            realTradeCount: item.realTradeCount || 0
          });
        }
      });
      return Array.from(bucketMap.values());
    };

    const groupedBids = aggregateSide(rawBids, 'bid');
    const groupedAsks = aggregateSide(rawAsks, 'ask');

    groupedBids.sort((a, b) => b.price - a.price);
    groupedAsks.sort((a, b) => a.price - b.price);

    const slicedBids = groupedBids.slice(0, 16);
    const slicedAsks = groupedAsks.slice(0, 16);

    const bestBid = slicedBids[0]?.price || 0;
    const bestAsk = slicedAsks[0]?.price || 0;
    const spreadUsd = bestAsk > bestBid && bestBid > 0 ? bestAsk - bestBid : 0;
    const midRef = bestAsk > 0 && bestBid > 0 ? (bestAsk + bestBid) / 2 : (currentPrice || 1);
    const spreadPct = midRef > 0 && spreadUsd > 0 ? (spreadUsd / midRef) * 100 : 0;

    const maxBidUsd = Math.max(1, ...slicedBids.map(b => b.usdValue || (b.price * b.amount)));
    const maxAskUsd = Math.max(1, ...slicedAsks.map(a => a.usdValue || (a.price * a.amount)));

    let bidCum = 0;
    const bids: OrderBookRow[] = slicedBids.map(b => {
      bidCum += b.amount;
      const usd = b.usdValue || b.price * b.amount;
      return {
        price: b.price,
        amount: b.amount,
        total: bidCum,
        usdValue: usd,
        isWhale: b.isWhale || usd >= 500,
        realTradeCount: b.realTradeCount || 0,
        depthPct: Math.min(100, Math.max(8, (usd / maxBidUsd) * 100))
      };
    });

    let askCum = 0;
    const asks: OrderBookRow[] = slicedAsks.map(a => {
      askCum += a.amount;
      const usd = a.usdValue || a.price * a.amount;
      return {
        price: a.price,
        amount: a.amount,
        total: askCum,
        usdValue: usd,
        isWhale: a.isWhale || usd >= 500,
        realTradeCount: a.realTradeCount || 0,
        depthPct: Math.min(100, Math.max(8, (usd / maxAskUsd) * 100))
      };
    });

    return { asks, bids, spreadUsd, spreadPct };
  }, [marketSnapshot, currentPrice, currentPairMeta.baseSymbol, currentPairMeta.openInterestUsd, futuresOrders, activeTickOption, orderBookTickMultiplier]);

  // Active positions for current user
  const openPositions = useMemo(() => {
    const currentAddr = activeAccount?.address?.toLowerCase();
    return (futuresPositions || []).filter(p => {
      if (p.status !== 'open') return false;
      // Match demo vs real account mode
      if (tradingAccountMode === 'demo' && p.isDemo === false) return false;
      if (tradingAccountMode === 'real' && p.isDemo === true) return false;
      if (!currentAddr) return true;
      if (!p.userAddress || p.userAddress === 'default_account' || p.userAddress === 'guest') return true;
      return p.userAddress.toLowerCase() === currentAddr;
    });
  }, [futuresPositions, activeAccount, tradingAccountMode]);

  const closedPositions = useMemo(() => {
    const currentAddr = activeAccount?.address?.toLowerCase();
    return (futuresPositions || []).filter(p => {
      if (p.status !== 'closed' && p.status !== 'liquidated') return false;
      if (tradingAccountMode === 'demo' && p.isDemo === false) return false;
      if (tradingAccountMode === 'real' && p.isDemo === true) return false;
      if (!currentAddr) return true;
      if (!p.userAddress || p.userAddress === 'default_account' || p.userAddress === 'guest') return true;
      return p.userAddress.toLowerCase() === currentAddr;
    });
  }, [futuresPositions, activeAccount, tradingAccountMode]);

  // Active pending limit orders for current user
  const openOrders = useMemo(() => {
    const currentAddr = activeAccount?.address?.toLowerCase();
    return (futuresOrders || []).filter(o => {
      if (o.status !== 'pending') return false;
      if (tradingAccountMode === 'demo' && o.isDemo === false) return false;
      if (tradingAccountMode === 'real' && o.isDemo === true) return false;
      if (!currentAddr) return true;
      if (!o.userAddress || o.userAddress === 'default_account' || o.userAddress === 'guest') return true;
      return o.userAddress.toLowerCase() === currentAddr;
    });
  }, [futuresOrders, activeAccount, tradingAccountMode]);

  // Dedicated Off-Chain IDR Ledger Balance for Real Futures trading
  const offChainIdrBalance = useMemo(() => {
    return getOffChainIdrBalance ? getOffChainIdrBalance(activeAccount?.address) : 0;
  }, [getOffChainIdrBalance, activeAccount?.address, offChainIdrVersion]);

  const isUsingIdrCollateral = tradingAccountMode === 'real' && collateralTokenSymbol.toUpperCase() === 'IDR';

  const activeOnChainNetworkMeta = useMemo(() => {
    return FUTURES_ONCHAIN_NETWORKS.find(n => n.id === collateralNetworkId) || FUTURES_ONCHAIN_NETWORKS[0];
  }, [collateralNetworkId]);

  // Keep selected collateral chip valid for the chosen network when not using IDR
  useEffect(() => {
    if (collateralTokenSymbol.toUpperCase() === 'IDR') return;
    if (!activeOnChainNetworkMeta.chips.includes(collateralTokenSymbol.toUpperCase())) {
      setCollateralTokenSymbol('USDT');
    }
  }, [activeOnChainNetworkMeta, collateralTokenSymbol]);

  // Sync network selector when modal opens if active wallet network is supported
  useEffect(() => {
    if (!isOpen) return;
    const matched = FUTURES_ONCHAIN_NETWORKS.find(n => n.id === activeNetworkId);
    if (matched) {
      setCollateralNetworkId(matched.id);
    }
  }, [isOpen, activeNetworkId]);

  // Strictly fetch REAL on-chain RPC balance for the selected network + collateral token
  useEffect(() => {
    if (!isOpen || tradingAccountMode !== 'real' || isUsingIdrCollateral || !activeAccount?.address) {
      return;
    }
    let cancelled = false;
    setIsCheckingOnChainBal(true);
    fetchRealFuturesCollateralBalance(collateralNetworkId, collateralTokenSymbol)
      .then(res => {
        if (!cancelled) {
          setOnChainCollateralInfo(res);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setOnChainCollateralInfo({
            balance: 0,
            valueUsd: 0,
            priceUsd: 0,
            symbol: collateralTokenSymbol.toUpperCase(),
            networkId: collateralNetworkId,
            networkShortName: activeOnChainNetworkMeta.label,
            nativeSymbol: activeOnChainNetworkMeta.nativeSym,
            nativeGasBalance: 0,
            minGasRequired: collateralNetworkId === 'solana' ? 0.00001 : 0.00015,
            decimals: 6,
            isNative: false,
            isSupported: false,
            error: err?.message || 'RPC error'
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingOnChainBal(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    tradingAccountMode,
    isUsingIdrCollateral,
    activeAccount?.address,
    collateralNetworkId,
    collateralTokenSymbol,
    onChainRefreshNonce,
    fetchRealFuturesCollateralBalance,
    activeOnChainNetworkMeta.label,
    activeOnChainNetworkMeta.nativeSym
  ]);

  const verifiedOnChainCollateral = useMemo(() => {
    if (isUsingIdrCollateral || !onChainCollateralInfo) return null;
    if (onChainCollateralInfo.networkId !== collateralNetworkId) return null;
    if (onChainCollateralInfo.symbol.toUpperCase() !== collateralTokenSymbol.toUpperCase()) return null;
    return onChainCollateralInfo;
  }, [isUsingIdrCollateral, onChainCollateralInfo, collateralNetworkId, collateralTokenSymbol]);

  const availableCollateralBalanceUsd = useMemo(() => {
    if (tradingAccountMode === 'demo') {
      return demoFuturesBalance;
    }

    if (isUsingIdrCollateral) {
      return effectiveRateIdr > 0 ? Math.max(0, offChainIdrBalance / effectiveRateIdr) : 0;
    }

    // Strict Real On-Chain Mode: ZERO fallback to cached tokens or cross-token sums
    if (!verifiedOnChainCollateral || !verifiedOnChainCollateral.isSupported) {
      return 0;
    }
    return Math.max(0, verifiedOnChainCollateral.valueUsd || 0);
  }, [tradingAccountMode, demoFuturesBalance, isUsingIdrCollateral, offChainIdrBalance, effectiveRateIdr, verifiedOnChainCollateral]);

  // Parsed Limit Price & Effective Reference Price for calculations
  const parsedLimitPrice = parseFloat(limitPriceInput) || 0;
  const effectivePrice = (orderType === 'limit' && parsedLimitPrice > 0) ? parsedLimitPrice : currentPrice;

  // Numeric margin calculation based on Amount Input, Unit, and Effective Price
  const parsedAmount = parseFloat(amountInput) || 0;
  
  const { numericMargin, notionalSizeUsd, contractQuantity } = useMemo(() => {
    if (parsedAmount <= 0 || effectivePrice <= 0) {
      return { numericMargin: 0, notionalSizeUsd: 0, contractQuantity: 0 };
    }

    if (amountUnit === 'BASE') {
      // Amount is in BTC/Base Asset (Quantity)
      const notional = parsedAmount * effectivePrice;
      const margin = notional / leverage;
      return {
        numericMargin: margin,
        notionalSizeUsd: notional,
        contractQuantity: parsedAmount
      };
    } else {
      // Amount is in USDT (Margin or Notional)
      const notional = parsedAmount * leverage;
      const qty = notional / effectivePrice;
      return {
        numericMargin: parsedAmount,
        notionalSizeUsd: notional,
        contractQuantity: qty
      };
    }
  }, [parsedAmount, amountUnit, effectivePrice, leverage]);

  // Max Position Value calculation in base asset
  const maxPositionValueBase = useMemo(() => {
    if (effectivePrice <= 0) return 0;
    const maxUsd = availableCollateralBalanceUsd * leverage;
    return maxUsd / effectivePrice;
  }, [availableCollateralBalanceUsd, leverage, effectivePrice]);

  // Estimated Liquidation Price based on effective execution price and clamped maintenance margin
  const estimatedLiqPrice = useMemo(() => {
    if (leverage <= 0 || effectivePrice <= 0 || numericMargin <= 0) return 0;
    return calculateSafeLiquidationPrice(
      effectivePrice,
      orderSide,
      leverage,
      futuresConfig?.maintenanceMarginPercent
    );
  }, [effectivePrice, leverage, orderSide, futuresConfig?.maintenanceMarginPercent, numericMargin]);

  // Developer protocol fee on open (clamped 0..0.50%, default 0.08%, capped at 15% of margin)
  const devFeePercent = clampFuturesTradingFeePercent(futuresConfig?.tradingFeePercent);
  const effectiveFeeFactor = 1 + Math.min(0.15, (leverage * devFeePercent) / 100);
  const maxUsableMarginUsd = availableCollateralBalanceUsd > 0
    ? Math.max(0, (availableCollateralBalanceUsd / effectiveFeeFactor) * 0.999)
    : 0;
  const devOpenFeeUsd = computeSafeTradeFeeUsd(notionalSizeUsd, numericMargin, devFeePercent);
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

  // Slider change handler (fee-aware so 25/50/75/100% NEVER fail with insufficient balance)
  const handleSliderChange = (pct: number) => {
    setSliderPercentage(pct);
    if (maxUsableMarginUsd <= 0 || effectivePrice <= 0 || pct <= 0) {
      setAmountInput('0');
      return;
    }

    if (amountUnit === 'BASE') {
      const maxQty = (maxUsableMarginUsd * leverage) / effectivePrice;
      const qty = maxQty * (pct / 100);
      setAmountInput(qty >= 1 ? qty.toFixed(4) : qty.toFixed(6));
    } else {
      const margin = maxUsableMarginUsd * (pct / 100);
      setAmountInput(margin >= 10 ? Math.floor(margin).toString() : margin.toFixed(2));
    }
  };

  // Open Trade Execution View directly with chosen side
  const handleStartTrade = (side: 'long' | 'short') => {
    setOrderSide(side);
    setViewMode('trade');
  };

  // Execute Futures Position
  // Execute Futures Position
  const handleExecuteFutures = async () => {
    if (!currentPrice || currentPrice <= 0) {
      showToast({
        type: 'info',
        title: isId ? 'Harga Pasar Sedang Dimuat' : 'Loading Market Price',
        message: isId
          ? 'Mohon tunggu sebentar hingga harga live koin/token termuat sebelum membuka posisi.'
          : 'Please wait for the live market price to load before opening a position.'
      });
      return;
    }

    if (numericMargin <= 0) {
      // Auto-fill default 10 USDT if amount was blank
      setAmountUnit('USDT');
      setAmountInput('10');
      showToast({
        type: 'info',
        title: isId ? 'Jumlah Diisi Otomatis (10 USDT)' : 'Default Amount Set (10 USDT)',
        message: isId ? 'Jumlah trading diset ke 10 USDT. Silakan klik Beli Long / Jual Short lagi untuk eksekusi.' : 'Amount set to 10 USDT. Click Long/Short button again to confirm.'
      });
      return;
    }

    const isDemoMode = tradingAccountMode === 'demo';

    // Account Balance Verification
    if (isDemoMode) {
      // Auto-replenish demo funds if demo balance is insufficient so test trading NEVER stalls
      if (demoFuturesBalance < totalMarginWithFee) {
        const topUpAmt = Math.max(10000, totalMarginWithFee * 2);
        claimDemoFuturesFunds(topUpAmt);
        showToast({
          type: 'info',
          title: isId ? 'Saldo Demo Ditambahkan Otomatis' : 'Demo Balance Auto-Topped Up',
          message: isId
            ? `Saldo demo Anda otomatis ditambah +$${topUpAmt.toLocaleString()} USDT untuk mengeksekusi order.`
            : `Your demo balance was auto-credited +$${topUpAmt.toLocaleString()} USDT to execute this order.`
        });
      }
    } else if (isUsingIdrCollateral) {
      // Real Off-Chain IDR Mode: verify dedicated Rupiah balance
      const reqMarginIdr = Math.round(numericMargin * effectiveRateIdr);
      const reqFeeIdr = Math.round(devOpenFeeUsd * effectiveRateIdr);
      const requiredIdr = reqMarginIdr + reqFeeIdr;
      if (offChainIdrBalance <= 0 || offChainIdrBalance < requiredIdr) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo IDR Off-Chain Tidak Cukup' : 'Insufficient Off-Chain IDR Balance',
          message: isId
            ? `Saldo Rp ${Math.round(offChainIdrBalance).toLocaleString('id-ID')} kurang. Dibutuhkan Rp ${requiredIdr.toLocaleString('id-ID')} (Margin Rp ${reqMarginIdr.toLocaleString('id-ID')} + Fee Rp ${reqFeeIdr.toLocaleString('id-ID')}).`
            : `Balance Rp ${Math.round(offChainIdrBalance).toLocaleString('id-ID')} insufficient. Need Rp ${requiredIdr.toLocaleString('id-ID')} (Margin Rp ${reqMarginIdr.toLocaleString('id-ID')} + Fee Rp ${reqFeeIdr.toLocaleString('id-ID')}).`
        });
        return;
      }
    } else {
      // Real On-Chain Mode: strictly verify live RPC balance & native gas on the exact chosen network
      if (isCheckingOnChainBal) {
        showToast({
          type: 'info',
          title: isId ? 'Memeriksa Saldo On-Chain...' : 'Checking On-Chain Balance...',
          message: isId
            ? `Mohon tunggu verifikasi saldo asli ${collateralTokenSymbol} di jaringan ${activeOnChainNetworkMeta.label}.`
            : `Please wait while we verify your real ${collateralTokenSymbol} balance on ${activeOnChainNetworkMeta.label}.`
        });
        return;
      }
      if (!verifiedOnChainCollateral || !verifiedOnChainCollateral.isSupported) {
        showToast({
          type: 'error',
          title: isId ? 'Aset / Jaringan Belum Siap' : 'Asset / Network Unavailable',
          message: verifiedOnChainCollateral?.error || (isId
            ? `Saldo asli on-chain ${collateralTokenSymbol} di jaringan ${activeOnChainNetworkMeta.label} belum terverifikasi.`
            : `Real on-chain ${collateralTokenSymbol} balance on ${activeOnChainNetworkMeta.label} could not be verified.`)
        });
        return;
      }
      if (availableCollateralBalanceUsd <= 0 || totalMarginWithFee > availableCollateralBalanceUsd + 1e-6) {
        showToast({
          type: 'error',
          title: isId ? `Saldo Asli ${verifiedOnChainCollateral.symbol} (${verifiedOnChainCollateral.networkShortName}) Kurang` : `Insufficient Real ${verifiedOnChainCollateral.symbol} on ${verifiedOnChainCollateral.networkShortName}`,
          message: isId
            ? `Tersedia on-chain: ${verifiedOnChainCollateral.balance.toFixed(verifiedOnChainCollateral.decimals <= 6 ? 4 : 6)} ${verifiedOnChainCollateral.symbol} (≈ $${verifiedOnChainCollateral.valueUsd.toFixed(2)}). Dibutuhkan ≈ $${totalMarginWithFee.toFixed(2)} USD. Deposit saldo asli di jaringan ${verifiedOnChainCollateral.networkShortName} atau pilih jaminan IDR / Akun Demo.`
            : `On-chain available: ${verifiedOnChainCollateral.balance.toFixed(verifiedOnChainCollateral.decimals <= 6 ? 4 : 6)} ${verifiedOnChainCollateral.symbol} (≈ $${verifiedOnChainCollateral.valueUsd.toFixed(2)}). Need ≈ $${totalMarginWithFee.toFixed(2)} USD.`
        });
        return;
      }
      const reqTokenAmt = verifiedOnChainCollateral.priceUsd > 0 ? totalMarginWithFee / verifiedOnChainCollateral.priceUsd : 0;
      const reqGas = verifiedOnChainCollateral.isNative
        ? reqTokenAmt + verifiedOnChainCollateral.minGasRequired
        : verifiedOnChainCollateral.minGasRequired;
      if (verifiedOnChainCollateral.nativeGasBalance + 1e-12 < reqGas) {
        showToast({
          type: 'error',
          title: isId ? `Gas Fee ${verifiedOnChainCollateral.nativeSymbol} Kurang` : `Insufficient ${verifiedOnChainCollateral.nativeSymbol} Gas`,
          message: isId
            ? `Diperlukan minimal ${reqGas.toFixed(6)} ${verifiedOnChainCollateral.nativeSymbol} di jaringan ${verifiedOnChainCollateral.networkShortName} untuk mengirim jaminan on-chain ke dompet Admin.`
            : `At least ${reqGas.toFixed(6)} ${verifiedOnChainCollateral.nativeSymbol} is required on ${verifiedOnChainCollateral.networkShortName} to transfer collateral on-chain.`
        });
        return;
      }
    }

    const resolvedCollateralSym = isDemoMode
      ? 'USDT'
      : (isUsingIdrCollateral ? 'IDR' : collateralTokenSymbol.toUpperCase());
    const resolvedFundingMode: 'IDR' | undefined = !isDemoMode && isUsingIdrCollateral ? 'IDR' : undefined;
    const estMarginIdr = Math.round(numericMargin * effectiveRateIdr);

    // Handle Limit Order
    if (orderType === 'limit') {
      const parsedLimitPrice = parseFloat(limitPriceInput) || currentPrice;
      if (parsedLimitPrice <= 0) {
        showToast({
          type: 'error',
          title: isId ? 'Harga Limit Tidak Valid' : 'Invalid Limit Price',
          message: isId ? 'Silakan masukkan harga limit yang valid.' : 'Please enter a valid limit price.'
        });
        return;
      }

      const isPending = orderSide === 'long'
        ? parsedLimitPrice < currentPrice
        : parsedLimitPrice > currentPrice;

      if (isPending) {
        setIsSubmitting(true);
        try {
          await createFuturesLimitOrder({
            symbol: currentPairMeta.symbol,
            baseSymbol: currentPairMeta.baseSymbol,
            side: orderSide,
            limitPrice: parsedLimitPrice,
            leverage,
            marginUsd: numericMargin,
            collateralSymbol: resolvedCollateralSym,
            fundingMode: resolvedFundingMode,
            takeProfitPrice: enableTpSl && takeProfitInput ? parseFloat(takeProfitInput) : undefined,
            stopLossPrice: enableTpSl && stopLossInput ? parseFloat(stopLossInput) : undefined,
            isDemo: isDemoMode,
            accountType: tradingAccountMode
          });
          setTradeBottomTab('orders');
        } catch (err: any) {
          showToast({
            type: 'error',
            title: isId ? 'Gagal Membuat Limit Order' : 'Failed to Place Limit Order',
            message: err?.message || (isId ? 'Terjadi kesalahan sistem' : 'System error occurred')
          });
        } finally {
          setIsSubmitting(false);
        }
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const resolvedEntryPrice = (orderType === 'limit' && parsedLimitPrice > 0)
        ? parsedLimitPrice
        : (currentPrice > 0 ? currentPrice : effectivePrice);

      const openedPos = await openFuturesPosition({
        symbol: currentPairMeta.symbol,
        baseSymbol: currentPairMeta.baseSymbol,
        side: orderSide,
        leverage,
        marginUsd: numericMargin,
        collateralSymbol: resolvedCollateralSym,
        collateralNetworkId: isDemoMode || isUsingIdrCollateral ? undefined : collateralNetworkId,
        fundingMode: resolvedFundingMode,
        customEntryPrice: resolvedEntryPrice,
        takeProfitPrice: enableTpSl && takeProfitInput ? parseFloat(takeProfitInput) : undefined,
        stopLossPrice: enableTpSl && stopLossInput ? parseFloat(stopLossInput) : undefined,
        isDemo: isDemoMode,
        accountType: tradingAccountMode
      });

      if (!isDemoMode && !isUsingIdrCollateral) {
        setOnChainRefreshNonce(n => n + 1);
      }

      setTradeBottomTab('positions');
      const shortHash = openedPos?.txHash && openedPos.isOnChain
        ? `${openedPos.txHash.slice(0, 8)}...${openedPos.txHash.slice(-6)}`
        : '';
      showToast({
        type: 'success',
        title: isDemoMode
          ? (isId ? `[DEMO] Posisi ${orderSide.toUpperCase()} ${leverage}x Terbuka!` : `[DEMO] ${orderSide.toUpperCase()} ${leverage}x Position Opened!`)
          : isUsingIdrCollateral
          ? (isId ? `[IDR] Posisi ${orderSide.toUpperCase()} ${leverage}x Terbuka!` : `[IDR] ${orderSide.toUpperCase()} ${leverage}x Position Opened!`)
          : (isId ? `[ON-CHAIN ${activeOnChainNetworkMeta.label.toUpperCase()}] Posisi ${orderSide.toUpperCase()} ${leverage}x Terbuka!` : `[ON-CHAIN ${activeOnChainNetworkMeta.label.toUpperCase()}] ${orderSide.toUpperCase()} ${leverage}x Opened!`),
        message: isUsingIdrCollateral
          ? `${currentPairMeta.baseSymbol} ${contractQuantity.toFixed(4)} | Margin Rp ${estMarginIdr.toLocaleString('id-ID')} (≈ $${numericMargin.toFixed(2)}).`
          : openedPos?.isOnChain
          ? (isId
              ? `${currentPairMeta.baseSymbol} | Jaminan ${resolvedCollateralSym} terkirim asli ke Admin (${activeOnChainNetworkMeta.label}) · TX ${shortHash}`
              : `${currentPairMeta.baseSymbol} | Real ${resolvedCollateralSym} collateral sent to Admin (${activeOnChainNetworkMeta.label}) · TX ${shortHash}`)
          : (isId
              ? `${currentPairMeta.baseSymbol} ${contractQuantity.toFixed(4)} senilai $${notionalSizeUsd.toFixed(2)} USD (Saldo Demo).`
              : `${currentPairMeta.baseSymbol} ${contractQuantity.toFixed(4)} worth $${notionalSizeUsd.toFixed(2)} USD (Demo Balance).`)
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Membuka Posisi' : 'Failed to Open Position',
        message: err?.message || (isId ? 'Terjadi kesalahan sistem' : 'System error occurred')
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
        title: isId ? 'Gagal Menutup Posisi' : 'Failed to Close Position',
        message: err?.message || (isId ? 'Terjadi kesalahan saat menutup posisi' : 'Error closing position')
      });
    } finally {
      setClosingPositionId(null);
    }
  };

  // Smart AI Take Profit & Stop Loss Modal State & Handlers
  const [activeAiPosition, setActiveAiPosition] = useState<FuturesPosition | null>(null);

  const handleOpenAiTpSl = (pos: FuturesPosition) => {
    setActiveAiPosition(pos);
  };

  const handleSaveAiTpSl = async (
    posId: string,
    tpPrice?: number,
    slPrice?: number,
    isTrailing?: boolean
  ) => {
    await updatePositionTpSl(posId, tpPrice, slPrice);
    showToast({
      type: 'success',
      title: isId ? '✨ Target Smart AI TP/SL Disimpan!' : '✨ Smart AI TP/SL Saved!',
      message: isId
        ? `Take Profit: ${tpPrice ? '$' + formatCryptoPrice(tpPrice) : 'Tidak diset'} | Stop Loss: ${slPrice ? '$' + formatCryptoPrice(slPrice) : 'Tidak diset'}${isTrailing ? ' (AI Trailing Aktif)' : ''}`
        : `Take Profit: ${tpPrice ? '$' + formatCryptoPrice(tpPrice) : 'Not set'} | Stop Loss: ${slPrice ? '$' + formatCryptoPrice(slPrice) : 'Not set'}${isTrailing ? ' (AI Trailing On)' : ''}`
    });
  };

  const handleRemoveAiTpSl = async (posId: string) => {
    await updatePositionTpSl(posId, undefined, undefined);
    showToast({
      type: 'info',
      title: isId ? 'TP/SL Dinonaktifkan' : 'TP/SL Disabled',
      message: isId
        ? 'Target Take Profit dan Stop Loss untuk posisi ini telah dihapus.'
        : 'Take Profit and Stop Loss targets for this position have been removed.'
    });
  };

  // Helper for Coin Icon
  const renderCoinIcon = (symbol: string, showTetherBadge = false, customLogoUrl?: string, size = 26) => {
    const pairObj = futuresPairsList.find(p => p.baseSymbol === symbol || p.symbol === symbol);
    const resolvedLogo = customLogoUrl || (currentPairMeta?.baseSymbol === symbol ? currentPairMeta?.logoUrl : pairObj?.logoUrl);
    return (
      <div className="relative inline-flex items-center justify-center shrink-0">
        <CryptoIcon symbol={symbol} logoUrl={resolvedLogo} size={size} className="rounded-full shrink-0 shadow-sm" />
        {showTetherBadge && (
          <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#26a17b] border border-[#0c0e12] flex items-center justify-center text-[8px] font-black text-white shadow">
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
    maxSupply: currentPairTokenSupply ? `${currentPairTokenSupply.toLocaleString()} ${currentPairMeta.baseSymbol}` : 'N/A',
    issueDate: '2022-01-01',
    whitepaper: '#'
  };

  // Live synced Market Cap, Liquidity & FDV for active Futures pair
  const tokenMetaEntry = (TOKEN_METADATA_CATALOG as Record<string, any>)[currentPairMeta.baseSymbol];
  const isBasePriceLocked = isTokenPriceLocked(currentPairMeta.baseSymbol);
  const matchingDexMeta = resolvedDexMeta?.symbol === currentPairMeta.baseSymbol.toUpperCase() ? resolvedDexMeta : null;
  const dexMarketCap = matchingDexMeta?.marketCapUsd || basePriceData.marketCapUsd || 0;
  const liveLiquidityUsd = matchingDexMeta?.liquidityUsd || basePriceData.liquidityUsd || 0;
  const liveMarketCapUsd =
    !isBasePriceLocked && dexMarketCap > 0
      ? dexMarketCap
      : currentPrice > 0 && currentPairTokenSupply > 0
      ? currentPrice * currentPairTokenSupply
      : dexMarketCap || tokenMetaEntry?.marketCapUsd || currentPairMeta.openInterestUsd * 12;
  const liveHigh24h = Math.max(currentPrice, basePriceData.high24h || currentPrice * 1.025);
  const liveLow24h = Math.min(currentPrice, basePriceData.low24h && basePriceData.low24h > 0 ? basePriceData.low24h : currentPrice * 0.975);

  // Real Order Book & 5m Taker Buy/Sell Sentiment from live feed (no Math.sin noise)
  const isDrop = basePriceData.change24h < 0;
  const fallbackBuyPct = isDrop ? 42.5 : 57.5;
  const buyRatioNum =
    marketSnapshot && Number.isFinite(marketSnapshot.takerBuyPct)
      ? Math.max(5, Math.min(95, marketSnapshot.takerBuyPct))
      : fallbackBuyPct;
  const buyRatio = buyRatioNum.toFixed(2);
  const sellRatio = (100 - buyRatioNum).toFixed(2);
  const top20BuyNum =
    marketSnapshot && Number.isFinite(marketSnapshot.top20BuyPct)
      ? Math.max(5, Math.min(95, marketSnapshot.top20BuyPct))
      : buyRatioNum;
  const top20Buy = top20BuyNum.toFixed(2);
  const top20Sell = (100 - top20BuyNum).toFixed(2);

  // Merge real on-chain / exchange trades with any real local futures executions on this pair
  const mergedLatestTrades = useMemo<MarketLiveTrade[]>(() => {
    const baseSym = currentPairMeta.baseSymbol.toUpperCase().trim();
    const feedTrades = marketSnapshot?.trades || [];
    const localExecTrades: MarketLiveTrade[] = (futuresPositions || [])
      .filter(p => p.baseSymbol?.toUpperCase() === baseSym && p.entryPrice > 0 && p.marginUsd > 0)
      .slice(0, 12)
      .map(p => {
        const notional = p.marginUsd * Math.max(1, p.leverage);
        const qty = p.contractQuantity > 0 ? p.contractQuantity : notional / p.entryPrice;
        return {
          id: `pos_${p.id}`,
          side: p.side === 'long' ? 'BUY' : 'SELL',
          priceUsd: p.entryPrice,
          tokenAmount: qty,
          amountUsd: Math.round(notional * 100) / 100,
          wallet: p.userAddress && p.userAddress.length > 10 ? `${p.userAddress.slice(0, 5)}..${p.userAddress.slice(-4)}` : 'Futures',
          timestamp: Number(p.openedAt) || Date.now(),
          isOnChain: false,
          isWhale: notional >= 100,
          source: 'futures'
        };
      });

    const combined = [...feedTrades, ...localExecTrades];
    const seen = new Set<string>();
    const deduped: MarketLiveTrade[] = [];
    for (const tr of combined) {
      const key = tr.txHash || tr.id;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push({
        ...tr,
        isWhale: tr.amountUsd >= 100
      });
    }
    deduped.sort((a, b) => b.timestamp - a.timestamp);
    return deduped.slice(0, 60);
  }, [marketSnapshot?.trades, futuresPositions, currentPairMeta.baseSymbol]);

  const smallTradesCount = useMemo(
    () => mergedLatestTrades.filter(t => t.amountUsd < 100).length,
    [mergedLatestTrades]
  );
  const largeTradesCount = useMemo(
    () => mergedLatestTrades.filter(t => t.amountUsd >= 100).length,
    [mergedLatestTrades]
  );
  const filteredLatestTrades = useMemo(() => {
    if (tradeSizeFilter === 'small') return mergedLatestTrades.filter(t => t.amountUsd < 100);
    if (tradeSizeFilter === 'large') return mergedLatestTrades.filter(t => t.amountUsd >= 100);
    return mergedLatestTrades;
  }, [mergedLatestTrades, tradeSizeFilter]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 select-none">
      
      {/* ================================================================ */}
      {/* MAIN CONTAINER (Responsive Full-screen Mobile / Modal Desktop)   */}
      {/* ================================================================ */}
      <div className="relative w-full max-w-lg md:max-w-2xl h-full sm:h-[95vh] sm:max-h-[920px] bg-[#0c0e12] border-0 sm:border border-neutral-800/80 rounded-none sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-neutral-100 font-sans pt-[env(safe-area-inset-top,0px)]">
        
        {/* ============================================================== */}
        {/* VIEW 1: DEDICATED TRADE SCREEN (Screenshot 1: Buy long/Sell short) */}
        {/* ============================================================== */}
        {viewMode === 'trade' && (
          <div className="flex-1 flex flex-col h-full overflow-hidden pb-[env(safe-area-inset-bottom,0px)]">
            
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
                    className="flex items-center gap-2 py-1 px-1 hover:bg-neutral-800/50 rounded-xl transition-colors"
                  >
                    {renderCoinIcon(currentPairMeta.baseSymbol, true)}
                    <div className="text-left">
                      <div className="flex items-center gap-1">
                        <span className="font-extrabold text-base text-white tracking-tight">
                          {currentPairMeta.baseSymbol}
                        </span>
                        <AssetVerifiedBadge badge={resolveAssetVerificationBadge(currentPairMeta, getFuturesMarketAdminConfig())} size="sm" />
                        <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                      </div>
                      <div className={`text-[11px] font-mono font-semibold leading-none ${basePriceData.change24h >= 0 ? 'text-[#00d182]' : 'text-[#fa3481]'}`}>
                        <LivePriceFlash price={currentPrice} resetKey={currentPairMeta.baseSymbol}>
                          {formatDisplayPrice(currentPrice)}
                        </LivePriceFlash>{' '}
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
                          placeholder={isId ? 'Cari (BTC, ETH, BROCK...)' : 'Search (BTC, ETH, BROCK...)'}
                          value={pairSearchQuery}
                          onChange={e => setPairSearchQuery(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-[#0c0e12] border border-neutral-700 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00e5ff]"
                        />
                      </div>

                      <div className="max-h-60 overflow-y-auto space-y-1 custom-scrollbar">
                        {filteredPairs.map(p => {
                          const symUp = p.baseSymbol.toUpperCase().trim();
                          const pPrice = livePrices[symUp]?.priceUsd || p.initialPriceUsd || DEFAULT_PRICES[symUp]?.priceUsd || 0;
                          const pChange = livePrices[symUp]?.change24h ?? DEFAULT_PRICES[symUp]?.change24h ?? 0;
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
                                  <div className="flex items-center gap-1">
                                    <span className="font-bold text-white">{p.baseSymbol}/USDT</span>
                                    <AssetVerifiedBadge badge={resolveAssetVerificationBadge(p, getFuturesMarketAdminConfig())} size="xs" />
                                  </div>
                                  <span className="text-[10px] text-neutral-400 block">{p.name}</span>
                                </div>
                              </div>
                              <div className="text-right font-mono">
                                <div className="font-bold text-white">
                                  <LivePriceFlash price={pPrice} resetKey={p.symbol}>
                                    ${pPrice >= 1 ? pPrice.toLocaleString() : pPrice.toFixed(6)}
                                  </LivePriceFlash>
                                </div>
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

              {/* Right action icons: Price Alert, Bot Trading, Wallet/portfolio, Candlestick Chart, More */}
              <div className="flex items-center gap-1 sm:gap-1.5 text-neutral-300">
                <button
                  type="button"
                  onClick={() => setIsPriceAlertOpen(true)}
                  title={isId ? 'Peringatan Harga Futures & Saham' : 'Price Alerts (Futures & Stocks)'}
                  className="relative p-1.5 hover:text-[#00e5ff] transition-colors"
                >
                  <BellRing className={`w-4 h-4 ${activeAlertsCount > 0 ? 'text-[#00e5ff]' : 'text-neutral-300'}`} />
                  {activeAlertsCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 bg-[#00e5ff] text-black text-[9px] font-black rounded-full flex items-center justify-center">
                      {activeAlertsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBotModalTab('memecoin');
                    setIsBotModalOpen(true);
                  }}
                  title={isId ? 'Buka Bot Trading Memecoin' : 'Open Memecoin Trading Bot'}
                  className="px-2.5 py-1 bg-[#181528] hover:bg-[#251f3d] border border-[#7000ff]/40 text-[#a855f7] rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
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
                  title={isId ? 'Lihat Grafik Pasar' : 'View Market Chart'}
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
                {/* LEFT COLUMN: LIVE ON-CHAIN / EXCHANGE ORDER BOOK DEPTH   */}
                {/* -------------------------------------------------------- */}
                <div className="col-span-5 flex flex-col text-xs font-mono select-none bg-[#0c0f15]/70 border border-neutral-800/70 rounded-2xl p-2">

                  {/* Compact Header: Live Source Pill & Unit Toggle */}
                  <div className="flex items-center justify-between gap-1 pb-1.5 border-b border-neutral-800/60">
                    <span className="inline-flex items-center gap-1 text-[9px] font-sans font-bold text-emerald-400 min-w-0 truncate">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${marketSnapshot?.mode === 'onchain_amm' || marketSnapshot?.mode === 'cex_orderbook' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                      <span className="truncate">
                        {marketSnapshot?.mode === 'cex_orderbook'
                          ? 'Live CEX'
                          : marketSnapshot?.mode === 'onchain_amm'
                          ? `${(marketSnapshot.chainId || 'DEX').slice(0, 6).toUpperCase()}`
                          : 'Pool'}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setOrderBookDisplayUnit(prev => (prev === 'usd' ? 'qty' : 'usd'))}
                      className="px-1.5 py-0.5 rounded-md bg-[#161b25] border border-neutral-700/80 text-[9px] font-bold text-neutral-300 hover:text-white hover:border-[#00e5ff]/50 transition-colors shrink-0 whitespace-nowrap"
                      title={isId ? 'Ubah tampilan Jumlah Token vs Nilai USD' : 'Toggle Qty vs USD'}
                    >
                      {orderBookDisplayUnit === 'usd' ? '$ USD' : currentPairMeta.baseSymbol}
                    </button>
                  </div>

                  {/* Orderbook Column Headers */}
                  <div className="flex items-center justify-between text-[9px] font-sans font-semibold text-neutral-500 uppercase tracking-wide pt-1.5 pb-1 px-0.5">
                    <span>{isId ? 'Harga' : 'Price'}</span>
                    <span>
                      {orderBookDisplayUnit === 'usd'
                        ? (isId ? 'Total ($)' : 'Total ($)')
                        : `Qty`}
                    </span>
                  </div>

                  {/* Asks (Sell Orders - closest 7 levels, sorted high -> low down toward spread) */}
                  <div className="space-y-[2px]">
                    {orderBookTicks.asks.slice(0, 7).reverse().map((ask, idx) => {
                      const prec = currentPairMeta.pricePrecision ?? (ask.price >= 1 ? 2 : ask.price >= 0.01 ? 4 : 6);
                      const rowKey = `ask-${idx}-${ask.price}`;
                      const isFlashed = orderBookFlashKey === rowKey;
                      return (
                        <button
                          key={`ask-${idx}`}
                          type="button"
                          onClick={() => handleSelectOrderBookPrice(ask.price, 'ask', rowKey)}
                          className={`relative w-full flex items-center justify-between gap-1 py-[3px] px-1 rounded-[2px] overflow-hidden whitespace-nowrap tabular-nums text-left transition-colors ${
                            isFlashed ? 'bg-[#fa3481]/30 ring-1 ring-[#fa3481]/70' : 'hover:bg-neutral-800/60'
                          }`}
                          title={isId ? 'Klik untuk isi Harga Limit' : 'Click to set Limit Price'}
                        >
                          {ask.isWhale && (
                            <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-amber-400/90 pointer-events-none z-20" />
                          )}
                          <div
                            className="absolute right-0 top-0 bottom-0 bg-[#fa3481]/16 pointer-events-none transition-all duration-300"
                            style={{ width: `${ask.depthPct}%` }}
                          />
                          <span className={`text-[10px] leading-none text-[#fa3481] font-bold z-10 min-w-0 truncate ${ask.isWhale ? 'pl-1' : ''}`}>
                            {formatOrderBookPrice(ask.price, prec)}
                          </span>
                          <span className={`text-[9.5px] leading-none z-10 shrink-0 ${ask.isWhale ? 'text-amber-200 font-bold' : 'text-neutral-300'}`}>
                            {orderBookDisplayUnit === 'usd'
                              ? formatCompactUsd(ask.usdValue || ask.price * ask.amount)
                              : formatOrderBookAmount(ask.amount)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Mid Price, Spread, Liquidity & Buy/Sell Pressure Bar */}
                  <div className="my-2 px-1.5 py-1.5 rounded-xl bg-[#111620] border border-neutral-800/90 space-y-1 overflow-hidden">
                    <div className={`text-[13px] font-extrabold font-mono leading-tight tabular-nums whitespace-nowrap overflow-hidden text-ellipsis ${isPositive ? 'text-[#00d182]' : 'text-[#fa3481]'}`}>
                      <LivePriceFlash price={currentPrice} resetKey={currentPairMeta.baseSymbol}>
                        {formatOrderBookPrice(currentPrice, currentPairMeta.pricePrecision ?? (currentPrice >= 1 ? 2 : currentPrice >= 0.01 ? 4 : 6))}
                      </LivePriceFlash>
                    </div>

                    <div className="flex items-center justify-between gap-1 text-[8.5px] font-mono text-neutral-400">
                      <span className="truncate">
                        {orderBookTicks.spreadPct > 0 ? `Spr ${orderBookTicks.spreadPct.toFixed(2)}%` : 'Live'}
                      </span>
                      <span className="text-[#00e5ff] shrink-0 font-bold">{Math.round(buyRatioNum)}% B</span>
                    </div>

                    <div className="text-[8px] font-mono text-neutral-500 truncate">
                      {marketSnapshot && marketSnapshot.liquidityUsd > 0
                        ? `Liq ${formatDisplayCompact(marketSnapshot.liquidityUsd)}`
                        : `Mark ${formatDisplayPrice(currentPrice)}`}
                    </div>

                    {/* Visual Buy / Sell Depth Pressure Bar */}
                    <div className="h-1 w-full bg-neutral-800 rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-[#00e5ff] transition-all duration-500"
                        style={{ width: `${Math.min(95, Math.max(5, buyRatioNum))}%` }}
                      />
                      <div
                        className="h-full bg-[#fa3481] transition-all duration-500"
                        style={{ width: `${Math.min(95, Math.max(5, 100 - buyRatioNum))}%` }}
                      />
                    </div>
                  </div>

                  {/* Bids (Buy Orders - closest 7 levels, sorted high -> low) */}
                  <div className="space-y-[2px]">
                    {orderBookTicks.bids.slice(0, 7).map((bid, idx) => {
                      const prec = currentPairMeta.pricePrecision ?? (bid.price >= 1 ? 2 : bid.price >= 0.01 ? 4 : 6);
                      const rowKey = `bid-${idx}-${bid.price}`;
                      const isFlashed = orderBookFlashKey === rowKey;
                      return (
                        <button
                          key={`bid-${idx}`}
                          type="button"
                          onClick={() => handleSelectOrderBookPrice(bid.price, 'bid', rowKey)}
                          className={`relative w-full flex items-center justify-between gap-1 py-[3px] px-1 rounded-[2px] overflow-hidden whitespace-nowrap tabular-nums text-left transition-colors ${
                            isFlashed ? 'bg-[#00e5ff]/30 ring-1 ring-[#00e5ff]/70' : 'hover:bg-neutral-800/60'
                          }`}
                          title={isId ? 'Klik untuk isi Harga Limit' : 'Click to set Limit Price'}
                        >
                          {bid.isWhale && (
                            <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-amber-400/90 pointer-events-none z-20" />
                          )}
                          <div
                            className="absolute right-0 top-0 bottom-0 bg-[#00e5ff]/16 pointer-events-none transition-all duration-300"
                            style={{ width: `${bid.depthPct}%` }}
                          />
                          <span className={`text-[10px] leading-none text-[#00e5ff] font-bold z-10 min-w-0 truncate ${bid.isWhale ? 'pl-1' : ''}`}>
                            {formatOrderBookPrice(bid.price, prec)}
                          </span>
                          <span className={`text-[9.5px] leading-none z-10 shrink-0 ${bid.isWhale ? 'text-amber-200 font-bold' : 'text-neutral-300'}`}>
                            {orderBookDisplayUnit === 'usd'
                              ? formatCompactUsd(bid.usdValue || bid.price * bid.amount)
                              : formatOrderBookAmount(bid.amount)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Tap-to-limit micro hint */}
                  <div className="pt-1.5 text-[8.5px] font-sans text-neutral-500 text-center">
                    {isId ? 'Ketuk baris → isi Harga Limit' : 'Tap row → set Limit Price'}
                  </div>

                  {/* Bottom Full Book / Trades Segmented Trigger + Dynamic Tick Grouping Selector */}
                  <div className="flex flex-col gap-1.5 pt-1.5 mt-auto border-t border-neutral-800/60 text-[10px] text-neutral-400">
                    <div className="grid grid-cols-2 bg-[#141820] border border-neutral-800 rounded-md p-[2px] w-full">
                      <button
                        type="button"
                        onClick={() => {
                          setOrderBookSubTab('orderbook');
                          setIsOrderBookModalOpen(true);
                        }}
                        className="py-1 rounded text-[9px] font-sans font-bold text-[#00e5ff] hover:bg-neutral-800 transition-colors"
                      >
                        Book
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOrderBookSubTab('trades');
                          setIsOrderBookModalOpen(true);
                        }}
                        className="py-1 rounded text-[9px] font-sans font-bold text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors"
                      >
                        Trades
                      </button>
                    </div>

                    <div className="relative w-full">
                      <button
                        type="button"
                        onClick={() => setIsPrecisionMenuOpen(!isPrecisionMenuOpen)}
                        className="w-full flex items-center justify-between gap-1 px-2 py-1 bg-[#141820] rounded-md border border-neutral-800 text-[9px] text-neutral-200 font-mono hover:border-neutral-600 whitespace-nowrap"
                        title={isId ? 'Kelompokkan langkah harga' : 'Group price tick step'}
                      >
                        <span className="text-neutral-500 font-sans">Tick</span>
                        <span className="flex items-center gap-0.5 truncate">
                          <span className="truncate">{activeTickOption?.label || '0.01'}</span>
                          <ChevronDown className="w-2.5 h-2.5 text-neutral-500 shrink-0" />
                        </span>
                      </button>

                      {isPrecisionMenuOpen && (
                        <div className="absolute right-0 left-0 bottom-full mb-1 bg-[#181e2b] border border-neutral-700 rounded-lg shadow-xl z-30 p-1 text-center space-y-0.5">
                          {orderBookTickOptions.map(opt => (
                            <button
                              key={opt.mult}
                              type="button"
                              onClick={() => {
                                setOrderBookTickMultiplier(opt.mult);
                                setIsPrecisionMenuOpen(false);
                              }}
                              className={`w-full py-1 px-1.5 text-[10px] rounded font-mono transition-colors ${
                                orderBookTickMultiplier === opt.mult
                                  ? 'bg-[#00e5ff]/20 text-[#00e5ff] font-bold'
                                  : 'text-neutral-200 hover:bg-neutral-800'
                              }`}
                            >
                              {opt.label}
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
                  
                  {/* Account Mode Switcher: Akun Demo (Simulasi) vs On-Chain (Real) */}
                  <div className="bg-[#10141d] p-1 rounded-xl border border-neutral-800 flex items-center gap-1 shadow-inner">
                    <button
                      type="button"
                      onClick={() => setTradingAccountMode('demo')}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 ${
                        tradingAccountMode === 'demo'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${tradingAccountMode === 'demo' ? 'bg-amber-400' : 'bg-neutral-600'}`} />
                      <span>{isId ? 'Akun Demo' : 'Demo'}</span>
                      <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/25 text-amber-200 font-mono font-normal">USDT</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTradingAccountMode('real')}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 ${
                        tradingAccountMode === 'real'
                          ? (isUsingIdrCollateral
                              ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 shadow-sm'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm')
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        tradingAccountMode === 'real'
                          ? (isUsingIdrCollateral ? 'bg-rose-400' : 'bg-emerald-400')
                          : 'bg-neutral-600'
                      }`} />
                      <span>{isUsingIdrCollateral ? 'Real IDR' : 'Real'}</span>
                      <span className={`text-[9px] px-1 py-0.2 rounded font-mono font-normal ${
                        isUsingIdrCollateral ? 'bg-rose-500/25 text-rose-100' : 'bg-emerald-500/25 text-emerald-200'
                      }`}>
                        {isUsingIdrCollateral ? 'Rp' : 'Chain'}
                      </span>
                    </button>
                  </div>

                  {/* 1. Long / Short Switcher Button Pill */}
                  <div className="grid grid-cols-2 bg-[#141820] p-0.5 rounded-xl border border-neutral-800">
                    <button
                      type="button"
                      onClick={() => setOrderSide('long')}
                      className={`py-2 rounded-lg text-xs font-extrabold transition-colors ${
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
                      className={`py-2 rounded-lg text-xs font-extrabold transition-colors ${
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
                    {/* Order Type Selector with Dropdown Menu */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsOrderTypeMenuOpen(!isOrderTypeMenuOpen)}
                        className={`w-full flex items-center justify-between px-3 py-2 bg-[#141820] hover:bg-[#1b222d] border rounded-xl text-xs font-bold transition-colors ${
                          isOrderTypeMenuOpen ? 'border-[#00e5ff] text-white shadow-sm' : 'border-neutral-800 text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-1.5 h-1.5 rounded-full ${orderType === 'market' ? 'bg-[#00e5ff]' : 'bg-amber-400'}`} />
                          <span>
                            {orderType === 'market'
                              ? (isId ? 'Order Pasar' : 'Market order')
                              : (isId ? 'Order Limit' : 'Limit order')}
                          </span>
                        </div>
                        <ChevronDown className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-200 ${isOrderTypeMenuOpen ? 'rotate-180 text-[#00e5ff]' : ''}`} />
                      </button>

                      {/* Dropdown Menu Popup with backdrop */}
                      {isOrderTypeMenuOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-30"
                            onClick={() => setIsOrderTypeMenuOpen(false)}
                          />
                          <div className="absolute left-0 top-full mt-1.5 w-full bg-[#161c26] border border-neutral-700/90 rounded-xl shadow-2xl z-40 p-1 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setOrderType('market');
                              setIsOrderTypeMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors ${
                              orderType === 'market'
                                ? 'bg-[#00e5ff]/15 text-[#00e5ff] font-bold'
                                : 'text-neutral-300 hover:bg-neutral-800/80 hover:text-white'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-bold flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#00e5ff]" />
                                <span>{isId ? 'Order Pasar' : 'Market order'}</span>
                              </div>
                              <div className="text-[10px] text-neutral-400 pl-3">
                                {isId ? 'Eksekusi instan harga pasar' : 'Instant market execution'}
                              </div>
                            </div>
                            {orderType === 'market' && <Check className="w-4 h-4 text-[#00e5ff] shrink-0" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setOrderType('limit');
                              setIsOrderTypeMenuOpen(false);
                              if (!limitPriceInput) {
                                const precision = currentPairMeta.pricePrecision ?? (currentPrice >= 1 ? 2 : 4);
                                setLimitPriceInput(currentPrice.toFixed(precision));
                              }
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors ${
                              orderType === 'limit'
                                ? 'bg-amber-500/15 text-amber-300 font-bold'
                                : 'text-neutral-300 hover:bg-neutral-800/80 hover:text-white'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-bold flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                <span>{isId ? 'Order Limit' : 'Limit order'}</span>
                              </div>
                              <div className="text-[10px] text-neutral-400 pl-3">
                                {isId ? 'Pesan di target harga khusus' : 'Order at specific price target'}
                              </div>
                            </div>
                            {orderType === 'limit' && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                          </button>
                        </div>
                        </>
                      )}
                    </div>

                    {/* Limit Price Input Box if limit order is active */}
                    {orderType === 'limit' && (
                      <div className="bg-[#141820] border border-amber-500/40 rounded-xl p-2.5 space-y-1 shadow-inner">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-neutral-400 font-medium">
                            {isId ? 'Harga Limit' : 'Limit Price'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const precision = currentPairMeta.pricePrecision ?? (currentPrice >= 1 ? 2 : 4);
                              setLimitPriceInput(currentPrice.toFixed(precision));
                            }}
                            className="text-[10px] text-[#00e5ff] hover:underline font-mono"
                          >
                            Mark: ${currentPrice >= 1 ? currentPrice.toLocaleString() : currentPrice.toFixed(6)}
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="any"
                            placeholder={currentPrice.toString()}
                            value={limitPriceInput}
                            onChange={e => setLimitPriceInput(e.target.value)}
                            className="w-full bg-transparent font-mono text-sm font-extrabold text-white placeholder-neutral-600 focus:outline-none"
                          />
                          <div className="flex items-center gap-1 shrink-0 font-mono text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                const p = parseFloat(limitPriceInput) || currentPrice;
                                const precision = currentPairMeta.pricePrecision ?? (currentPrice >= 1 ? 2 : 4);
                                const step = Math.max(Math.pow(10, -precision), p * 0.001);
                                setLimitPriceInput(Math.max(0, p - step).toFixed(precision));
                              }}
                              className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center font-bold"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const p = parseFloat(limitPriceInput) || currentPrice;
                                const precision = currentPairMeta.pricePrecision ?? (currentPrice >= 1 ? 2 : 4);
                                const step = Math.max(Math.pow(10, -precision), p * 0.001);
                                setLimitPriceInput((p + step).toFixed(precision));
                              }}
                              className="w-6 h-6 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Margin Mode & Leverage Selector (Cross | 10x ▾) */}
                    <button
                      type="button"
                      onClick={() => setIsLeverageModalOpen(true)}
                      className="w-full flex items-center justify-between px-3 py-2 bg-[#141820] hover:bg-neutral-800/80 border border-neutral-800 rounded-xl text-xs font-bold text-white transition-colors font-mono"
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
                      <span className="text-xs text-neutral-400 font-medium">{isId ? 'Jumlah' : 'Amount'}</span>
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

                    <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                      <span className="truncate">
                        {isId ? 'Nilai posisi' : 'Notional'}: <span className="text-neutral-300">≈ ${notionalSizeUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1 pt-0.5">
                      {[10, 25, 50, 100].map(amt => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            setAmountUnit('USDT');
                            setAmountInput(amt.toString());
                            setSliderPercentage(0);
                          }}
                          className={`py-1 rounded text-[9.5px] font-mono font-bold transition-colors text-center ${
                            amountUnit === 'USDT' && amountInput === amt.toString()
                              ? 'bg-[#00e5ff] text-black'
                              : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white'
                          }`}
                        >
                          ${amt}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setAmountUnit('USDT');
                          const maxVal = maxUsableMarginUsd >= 10 ? Math.floor(maxUsableMarginUsd) : Number(maxUsableMarginUsd.toFixed(2));
                          setAmountInput(maxVal > 0 ? maxVal.toString() : '0');
                          setSliderPercentage(100);
                        }}
                        className="py-1 rounded text-[9.5px] font-mono font-bold bg-[#00e5ff]/20 text-[#00e5ff] hover:bg-[#00e5ff]/30 text-center"
                      >
                        MAX
                      </button>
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

                    {/* Available Balance & Collateral Section */}
                    <div className={`flex flex-col gap-1.5 py-2 px-2.5 rounded-xl border ${
                      isUsingIdrCollateral
                        ? 'bg-rose-950/20 border-rose-500/35'
                        : 'bg-neutral-900/60 border-neutral-800/80'
                    }`}>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-neutral-400">
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span>{isId ? 'Tersedia' : 'Available'}</span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold whitespace-nowrap ${
                            tradingAccountMode === 'demo'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : isUsingIdrCollateral
                              ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}>
                            {tradingAccountMode === 'demo'
                              ? 'DEMO'
                              : isUsingIdrCollateral
                              ? 'IDR OFF-CHAIN'
                              : `${collateralTokenSymbol.toUpperCase()} · ${activeOnChainNetworkMeta.label.toUpperCase()}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-white font-semibold ml-auto">
                          {isUsingIdrCollateral ? (
                            <div className="text-right leading-tight">
                              <div className="font-mono text-xs text-rose-200 whitespace-nowrap">
                                Rp {Math.round(offChainIdrBalance).toLocaleString('id-ID')}
                              </div>
                              <div className="font-mono text-[9px] text-neutral-400 whitespace-nowrap">
                                ≈ ${availableCollateralBalanceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </div>
                            </div>
                          ) : tradingAccountMode === 'demo' ? (
                            <>
                              <span className="font-mono text-xs whitespace-nowrap">
                                ${demoFuturesBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  resetDemoFuturesBalance(10000);
                                  showToast({
                                    type: 'success',
                                    title: isId ? 'Saldo Demo Direset ke 10,000 USDT' : 'Demo Balance Reset to 10,000 USDT',
                                    message: isId
                                      ? 'Saldo simulasi demo Anda siap digunakan untuk trading Long/Short.'
                                      : 'Your demo simulation balance is ready for Long/Short trading.'
                                  });
                                }}
                                className="px-1.5 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[10px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors"
                                title={isId ? 'Reset saldo demo ke 10,000 USDT' : 'Reset demo balance to 10,000 USDT'}
                              >
                                <RefreshCw className="w-2.5 h-2.5 shrink-0" />
                                <span>Reset 10k</span>
                              </button>
                            </>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <div className="text-right leading-tight">
                                <div className="font-mono text-xs text-emerald-200 whitespace-nowrap">
                                  {isCheckingOnChainBal
                                    ? (isId ? 'Cek RPC...' : 'Checking...')
                                    : `${(verifiedOnChainCollateral?.balance || 0).toFixed((verifiedOnChainCollateral?.decimals ?? 6) <= 6 ? 4 : 6)} ${collateralTokenSymbol.toUpperCase()}`}
                                </div>
                                <div className="font-mono text-[9px] text-neutral-400 whitespace-nowrap">
                                  ≈ ${availableCollateralBalanceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · On-Chain
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setOnChainRefreshNonce(n => n + 1)}
                                disabled={isCheckingOnChainBal}
                                className="p-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 shrink-0 transition-colors"
                                title={isId ? 'Segarkan saldo asli on-chain dari RPC' : 'Refresh real on-chain balance'}
                              >
                                <RefreshCw className={`w-2.5 h-2.5 ${isCheckingOnChainBal ? 'animate-spin text-[#00e5ff]' : ''}`} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Network & Collateral selectors for Real mode, or quick demo amounts */}
                      {tradingAccountMode === 'real' ? (
                        <div className="space-y-1.5 pt-0.5 text-[10px] text-neutral-400">
                          {/* Network Selector Row */}
                          <div className="flex items-center gap-1.5">
                            <span className="shrink-0">{isId ? 'Jaringan:' : 'Network:'}</span>
                            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                              {FUTURES_ONCHAIN_NETWORKS.map(net => {
                                const isActiveNet = !isUsingIdrCollateral && collateralNetworkId === net.id;
                                return (
                                  <button
                                    key={net.id}
                                    type="button"
                                    onClick={() => {
                                      setCollateralNetworkId(net.id);
                                      if (isUsingIdrCollateral || !net.chips.includes(collateralTokenSymbol.toUpperCase())) {
                                        setCollateralTokenSymbol('USDT');
                                      }
                                    }}
                                    className={`px-1.5 py-0.5 rounded font-mono text-[9px] whitespace-nowrap shrink-0 transition-colors border ${
                                      isActiveNet
                                        ? 'bg-emerald-500/20 text-emerald-200 font-bold border-emerald-500/50'
                                        : 'bg-neutral-800/70 text-neutral-400 border-transparent hover:text-neutral-200'
                                    }`}
                                  >
                                    {net.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Collateral Token Selector Row */}
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span>{isId ? 'Jaminan:' : 'Collateral:'}</span>
                            <div className="flex items-center gap-1">
                              {[...activeOnChainNetworkMeta.chips, 'IDR'].map(sym => {
                                const activeSym = isUsingIdrCollateral ? 'IDR' : collateralTokenSymbol.toUpperCase();
                                const isActive = activeSym === sym;
                                const isIdrChip = sym === 'IDR';
                                return (
                                  <button
                                    key={sym}
                                    type="button"
                                    onClick={() => setCollateralTokenSymbol(sym)}
                                    className={`px-1.5 py-0.5 rounded font-mono text-[9px] transition-colors ${
                                      isActive
                                        ? isIdrChip
                                          ? 'bg-rose-500/25 text-rose-200 font-bold border border-rose-500/50 shadow-sm'
                                          : 'bg-[#00e5ff]/20 text-[#00e5ff] font-bold border border-[#00e5ff]/40'
                                        : isIdrChip
                                        ? 'text-rose-300/80 border border-rose-500/25 hover:bg-rose-500/15 hover:text-rose-200'
                                        : 'text-neutral-400 hover:text-neutral-200 border border-transparent'
                                    }`}
                                  >
                                    {sym}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Authentic On-Chain Gas & Settlement Note */}
                          {!isUsingIdrCollateral && verifiedOnChainCollateral && (
                            <div className={`text-[9px] font-mono leading-tight ${
                              verifiedOnChainCollateral.error || verifiedOnChainCollateral.nativeGasBalance < verifiedOnChainCollateral.minGasRequired
                                ? 'text-amber-300'
                                : 'text-neutral-400'
                            }`}>
                              {verifiedOnChainCollateral.error
                                ? verifiedOnChainCollateral.error
                                : isId
                                ? `Gas: ${verifiedOnChainCollateral.nativeGasBalance.toFixed(5)} ${verifiedOnChainCollateral.nativeSymbol} · Terkirim on-chain ke Admin (${verifiedOnChainCollateral.networkShortName})`
                                : `Gas: ${verifiedOnChainCollateral.nativeGasBalance.toFixed(5)} ${verifiedOnChainCollateral.nativeSymbol} · Direct on-chain transfer to Admin (${verifiedOnChainCollateral.networkShortName})`}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between pt-0.5 text-[10px] text-neutral-400">
                          <span className="text-amber-400/80 font-sans">{isId ? 'Isi Ulang Demo:' : 'Top-up Demo:'}</span>
                          <div className="flex items-center gap-1.5">
                            {[500, 1000, 5000].map(amt => (
                              <button
                                key={amt}
                                type="button"
                                onClick={() => {
                                  claimDemoFuturesFunds(amt);
                                  showToast({
                                    type: 'success',
                                    title: isId ? `+${amt} Demo USDT Ditambahkan!` : `+${amt} Demo USDT Added!`,
                                    message: isId ? `Saldo demo Anda bertambah $${amt} USDT.` : `Your demo balance increased by $${amt} USDT.`
                                  });
                                }}
                                className="px-1.5 py-0.2 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-mono text-[9px]"
                              >
                                +${amt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-neutral-400">
                      <span className="truncate">{isId ? 'Maks posisi' : 'Max position'}</span>
                      <span className="text-white font-semibold whitespace-nowrap shrink-0">
                        {formatOrderBookAmount(maxPositionValueBase)} {currentPairMeta.baseSymbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-neutral-400">
                      <span>Margin</span>
                      <span className="text-white font-semibold text-right leading-tight whitespace-nowrap">
                        ${numericMargin.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        {isUsingIdrCollateral && numericMargin > 0 && (
                          <span className="block text-[9px] text-rose-300 font-normal">
                            Rp {Math.round(numericMargin * effectiveRateIdr).toLocaleString('id-ID')}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-neutral-400">
                      <span className="truncate">Fee ({devFeePercent}%)</span>
                      <span className="text-neutral-200 font-medium text-right leading-tight whitespace-nowrap">
                        ${devOpenFeeUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        {isUsingIdrCollateral && devOpenFeeUsd > 0 && (
                          <span className="block text-[9px] text-neutral-400 font-normal">
                            Rp {Math.round(devOpenFeeUsd * effectiveRateIdr).toLocaleString('id-ID')}
                          </span>
                        )}
                      </span>
                    </div>

                    {numericMargin > 0 && (
                      <div className="flex items-center justify-between gap-2 text-neutral-300 border-t border-neutral-800/70 pt-1">
                        <span className="font-sans font-semibold">{isId ? 'Total' : 'Total'}</span>
                        <span className="text-white font-bold text-right leading-tight whitespace-nowrap">
                          ${totalMarginWithFee.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          {isUsingIdrCollateral && (
                            <span className="block text-[9px] text-rose-200 font-semibold">
                              Rp {Math.round(totalMarginWithFee * effectiveRateIdr).toLocaleString('id-ID')}
                            </span>
                          )}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-neutral-400">
                      <span className="border-b border-dashed border-neutral-600">{isId ? 'Est. harga likuidasi' : 'Est. liq. price'}</span>
                      <span className="text-neutral-300 font-semibold font-mono">
                        {estimatedLiqPrice > 0 ? `$${formatCryptoPrice(estimatedLiqPrice)}` : '--'}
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
                      className={`w-full py-3.5 font-extrabold text-sm rounded-full shadow-lg transition-colors text-center tracking-tight disabled:opacity-50 ${
                        orderSide === 'long'
                          ? 'bg-[#00e5ff] hover:bg-[#00d0e6] text-black shadow-[#00e5ff]/20'
                          : 'bg-[#fa3481] hover:bg-[#e92773] text-white shadow-[#fa3481]/20'
                      }`}
                    >
                      {isSubmitting
                        ? (isId ? 'Memproses Order...' : 'Submitting Order...')
                        : orderSide === 'long'
                        ? (isId ? 'Beli / Long' : 'Buy long')
                        : (isId ? 'Jual / Short' : 'Sell short')}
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
                      className={`pb-1 relative transition-colors ${
                        tradeBottomTab === 'positions' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      {isId ? 'Posisi' : 'Positions'}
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
                      className={`pb-1 relative transition-colors ${
                        tradeBottomTab === 'orders' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      {isId ? 'Pesanan' : 'Orders'}
                      {openOrders.length > 0 && (
                        <span className="ml-1 px-1.5 py-0.2 bg-amber-400 text-black text-[10px] font-black rounded-full">
                          {openOrders.length}
                        </span>
                      )}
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
                            ? (isId ? 'Saldo tidak mencukupi. Silakan isi saldo.' : 'Insufficient balance. Please add funds.')
                            : (isId ? 'Tidak ada posisi aktif.' : 'No active positions.')}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {openPositions.map(pos => {
                          const stockObj = getStockBySymbol(pos.baseSymbol);
                          const liveMarkPrice = (stockObj && stockObj.priceUsd > 0 && !isTokenPriceLocked(pos.baseSymbol))
                            ? stockObj.priceUsd
                            : (livePrices[pos.baseSymbol]?.priceUsd && livePrices[pos.baseSymbol].priceUsd > 0)
                              ? livePrices[pos.baseSymbol].priceUsd
                              : pos.markPrice;
                          const contractQty = pos.contractQuantity > 0 ? pos.contractQuantity : (pos.entryPrice > 0 ? (pos.marginUsd * pos.leverage) / pos.entryPrice : 0);
                          const liveDiff = pos.side === 'long' ? (liveMarkPrice - pos.entryPrice) : (pos.entryPrice - liveMarkPrice);
                          const livePnlUsd = Number((liveDiff * contractQty).toFixed(2));
                          const livePnlPercent = pos.marginUsd > 0 ? Number(((livePnlUsd / pos.marginUsd) * 100).toFixed(2)) : 0;
                          const safeLiqPrice = (
                            pos.liquidationPrice > 0 &&
                            ((pos.side === 'long' && pos.liquidationPrice < pos.entryPrice) ||
                             (pos.side === 'short' && pos.liquidationPrice > pos.entryPrice))
                          )
                            ? pos.liquidationPrice
                            : calculateSafeLiquidationPrice(pos.entryPrice, pos.side, pos.leverage, futuresConfig?.maintenanceMarginPercent);
                          const progressToLiq = pos.side === 'long'
                            ? (pos.entryPrice > safeLiqPrice ? Math.max(0, Math.min(1, (pos.entryPrice - liveMarkPrice) / (pos.entryPrice - safeLiqPrice))) : 0)
                            : (safeLiqPrice > pos.entryPrice ? Math.max(0, Math.min(1, (liveMarkPrice - pos.entryPrice) / (safeLiqPrice - pos.entryPrice))) : 0);
                          const equityPct = pos.marginUsd > 0 ? Math.max(0, ((pos.marginUsd + livePnlUsd) / pos.marginUsd) * 100) : 100;
                          const liqRiskPct = Math.min(99, Math.round(Math.max(progressToLiq * 100, 100 - equityPct)));
                          const isCriticalLiq = progressToLiq >= 0.85 || equityPct <= 15;
                          const isWarningLiq = !isCriticalLiq && (progressToLiq >= 0.55 || equityPct <= 45);
                          const isProfit = livePnlUsd >= 0;
                          return (
                            <div
                              key={pos.id}
                              className={`bg-[#141820] border rounded-2xl p-3 space-y-2 text-xs ${
                                isCriticalLiq ? 'border-rose-500/70' : isWarningLiq ? 'border-amber-500/60' : 'border-neutral-800'
                              }`}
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
                                  <span
                                    className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                                      pos.isDemo
                                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                        : (pos.fundingMode === 'IDR' || pos.collateralTokenSymbol?.toUpperCase() === 'IDR')
                                        ? 'bg-rose-500/15 text-rose-200 border-rose-500/35'
                                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                    }`}
                                  >
                                    {pos.isDemo
                                      ? 'DEMO'
                                      : (pos.fundingMode === 'IDR' || pos.collateralTokenSymbol?.toUpperCase() === 'IDR')
                                      ? 'IDR'
                                      : pos.isOnChain
                                      ? `${(pos.collateralNetworkId || 'BASE').replace('-mainnet', '').toUpperCase()} ON-CHAIN`
                                      : 'REAL'}
                                  </span>
                                  {pos.isOnChain && pos.explorerUrl && (
                                    <a
                                      href={pos.explorerUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-[9px] font-mono text-[#00e5ff] hover:underline"
                                      title={isId ? 'Lihat bukti transaksi on-chain' : 'View on-chain transaction'}
                                    >
                                      <ExternalLink className="w-2.5 h-2.5" />
                                      <span>TX</span>
                                    </a>
                                  )}
                                </div>
                                <div className={`font-mono font-bold ${isProfit ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                                  {isProfit ? '+' : ''}${livePnlUsd.toFixed(2)} ({isProfit ? '+' : ''}{livePnlPercent}%)
                                </div>
                              </div>

                              {(isCriticalLiq || isWarningLiq) && (
                                <div className={`p-2 rounded-xl border space-y-1.5 ${
                                  isCriticalLiq
                                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                                    : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                                }`}>
                                  <div className="flex items-center justify-between text-[10px] font-bold">
                                    <span className="flex items-center gap-1">
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        {isCriticalLiq
                                          ? (isId ? 'BAHAYA LIKUIDASI!' : 'LIQUIDATION IMMINENT!')
                                          : (isId ? 'Peringatan: Mendekati Likuidasi' : 'Warning: Near Liquidation')}
                                      </span>
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {isId ? 'Risiko' : 'Risk'} {liqRiskPct}% · {isId ? 'Margin' : 'Eq'} {Math.round(equityPct)}%
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full transition-all ${isCriticalLiq ? 'bg-rose-500' : 'bg-amber-400'}`}
                                      style={{ width: `${Math.min(100, Math.max(8, liqRiskPct))}%` }}
                                    />
                                  </div>
                                </div>
                              )}

                              <div className="grid grid-cols-3 gap-2 font-mono text-[10px] text-neutral-400 bg-[#0c0e12] p-2 rounded-xl">
                                <div>
                                  <span className="text-neutral-500 block">Entry</span>
                                  <span className="text-white font-bold">${formatCryptoPrice(pos.entryPrice)}</span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block">Mark</span>
                                  <span className="text-[#00e5ff] font-bold">${formatCryptoPrice(liveMarkPrice)}</span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block">Liq Price</span>
                                  <span className="text-[#fa3481] font-bold">${formatCryptoPrice(safeLiqPrice)}</span>
                                </div>
                              </div>

                              {/* TP / SL Status Row */}
                              <div className="flex items-center justify-between text-[10px] font-mono bg-[#0c0e12]/70 px-2 py-1 rounded-lg border border-neutral-800/60">
                                <div className="flex items-center gap-1">
                                  <span className="text-neutral-500">TP:</span>
                                  <span className={pos.takeProfitPrice ? "text-emerald-400 font-bold" : "text-neutral-400"}>
                                    {pos.takeProfitPrice ? `$${formatCryptoPrice(pos.takeProfitPrice)}` : '--'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <span className="text-neutral-500">SL:</span>
                                  <span className={pos.stopLossPrice ? "text-rose-400 font-bold" : "text-neutral-400"}>
                                    {pos.stopLossPrice ? `$${formatCryptoPrice(pos.stopLossPrice)}` : '--'}
                                  </span>
                                </div>
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-bold flex items-center gap-1 border border-purple-500/30">
                                  <Sparkles className="w-2.5 h-2.5 text-purple-300" /> Smart AI
                                </span>
                              </div>

                              <div className="flex items-center justify-between pt-1">
                                <span className="text-[10px] text-neutral-500 font-mono">
                                  Margin: ${pos.marginUsd.toFixed(2)}
                                  {!pos.isDemo && (pos.fundingMode === 'IDR' || pos.collateralTokenSymbol?.toUpperCase() === 'IDR') && (
                                    <span className="ml-1 text-rose-300">
                                      (Rp {Math.round(pos.openMarginIdr || pos.marginUsd * effectiveRateIdr).toLocaleString('id-ID')})
                                    </span>
                                  )}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAiTpSl(pos)}
                                    className="px-2.5 py-1 bg-gradient-to-r from-purple-600/30 via-indigo-600/30 to-[#00e5ff]/30 hover:from-purple-600/50 hover:to-[#00e5ff]/50 text-cyan-200 border border-purple-500/40 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-sm transition-colors active:scale-95"
                                  >
                                    <Sparkles className="w-3 h-3 text-[#00e5ff]" />
                                    <span>Smart AI TP/SL</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={closingPositionId === pos.id}
                                    onClick={() => handleClosePosition(pos.id)}
                                    className="px-2.5 py-1 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-lg text-[11px] font-bold transition-colors"
                                  >
                                    {closingPositionId === pos.id ? (isId ? 'Menutup...' : 'Closing...') : (isId ? 'Tutup Posisi' : 'Market Close')}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tradeBottomTab === 'orders' && (
                  <div>
                    {openOrders.length === 0 ? (
                      <div className="py-8 text-center text-xs text-neutral-500">
                        {isId ? 'Tidak ada antrian limit order yang terbuka saat ini.' : 'No open limit orders currently.'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {openOrders.map(order => {
                          const curPrice = livePrices[order.baseSymbol]?.priceUsd || 0;
                          return (
                            <div
                              key={order.id}
                              className="bg-[#141820] border border-neutral-800 rounded-2xl p-3 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-1.5 py-0.5 text-[10px] font-black rounded uppercase ${
                                      order.side === 'long'
                                        ? 'bg-[#00e5ff]/20 text-[#00e5ff]'
                                        : 'bg-[#fa3481]/20 text-[#fa3481]'
                                    }`}
                                  >
                                    {order.side} {order.leverage}x
                                  </span>
                                  <span className="font-bold text-white">{order.symbol}</span>
                                  {!order.isDemo && (order.fundingMode === 'IDR' || order.collateralSymbol?.toUpperCase() === 'IDR') && (
                                    <span className="text-[9px] text-rose-200 font-mono font-bold bg-rose-500/15 px-1.5 py-0.5 rounded border border-rose-500/35">
                                      IDR
                                    </span>
                                  )}
                                  <span className="text-[9px] text-amber-400 font-mono bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                                    PENDING
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => cancelFuturesLimitOrder(order.id)}
                                  className="px-2 py-0.5 bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 hover:text-white rounded-lg text-[11px] font-bold border border-rose-500/30 transition-colors"
                                >
                                  {isId ? 'Batalkan' : 'Cancel'}
                                </button>
                              </div>

                              <div className="grid grid-cols-3 gap-2 font-mono text-[10px] text-neutral-400 bg-[#0c0e12] p-2 rounded-xl">
                                <div>
                                  <span className="text-neutral-500 block">{isId ? 'Harga Limit' : 'Limit Price'}</span>
                                  <span className="text-white font-bold">
                                    ${order.limitPrice >= 1 ? order.limitPrice.toLocaleString() : order.limitPrice.toFixed(6)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block">{isId ? 'Harga Pasar' : 'Mark Price'}</span>
                                  <span className="text-neutral-300">
                                    ${curPrice >= 1 ? curPrice.toLocaleString() : curPrice.toFixed(6)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block">Margin</span>
                                  <span className="text-neutral-200">
                                    {!order.isDemo && (order.fundingMode === 'IDR' || order.collateralSymbol?.toUpperCase() === 'IDR')
                                      ? `Rp ${Math.round(order.reservedMarginIdr || order.marginUsd * effectiveRateIdr).toLocaleString('id-ID')}`
                                      : `$${order.marginUsd.toFixed(2)}`}
                                  </span>
                                </div>
                              </div>

                              {(order.takeProfitPrice || order.stopLossPrice) && (
                                <div className="text-[10px] font-mono text-neutral-400 flex items-center gap-3 pt-0.5">
                                  {order.takeProfitPrice && <span className="text-[#00e5ff]">TP: ${order.takeProfitPrice}</span>}
                                  {order.stopLossPrice && <span className="text-[#fa3481]">SL: ${order.stopLossPrice}</span>}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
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
          <div className="flex-1 flex flex-col h-full overflow-hidden">
            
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
                    className="flex items-center gap-2 py-1 px-1.5 hover:bg-neutral-800/50 rounded-xl transition-colors"
                  >
                    {renderCoinIcon(currentPairMeta.baseSymbol)}
                    <span className="font-extrabold text-base text-white tracking-tight">
                      {currentPairMeta.baseSymbol}
                    </span>
                    <AssetVerifiedBadge badge={resolveAssetVerificationBadge(currentPairMeta, getFuturesMarketAdminConfig())} size="sm" />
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
                          placeholder={isId ? 'Cari (BTC, ETH, BROCK...)' : 'Search (BTC, ETH, BROCK...)'}
                          value={pairSearchQuery}
                          onChange={e => setPairSearchQuery(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-[#0c0e12] border border-neutral-700/80 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00e5ff]"
                        />
                      </div>

                      <div className="max-h-60 overflow-y-auto space-y-1 custom-scrollbar">
                        {filteredPairs.map(p => {
                          const symUp = p.baseSymbol.toUpperCase().trim();
                          const pPrice = livePrices[symUp]?.priceUsd || p.initialPriceUsd || DEFAULT_PRICES[symUp]?.priceUsd || 0;
                          const pChange = livePrices[symUp]?.change24h ?? DEFAULT_PRICES[symUp]?.change24h ?? 0;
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
                                  <div className="flex items-center gap-1">
                                    <span className="font-bold text-white">{p.baseSymbol}/USDT</span>
                                    <AssetVerifiedBadge badge={resolveAssetVerificationBadge(p, getFuturesMarketAdminConfig())} size="xs" />
                                  </div>
                                  <span className="text-[10px] text-neutral-400 block">{p.name}</span>
                                </div>
                              </div>
                              <div className="text-right font-mono">
                                <div className="font-bold text-white">
                                  <LivePriceFlash price={pPrice} resetKey={p.symbol}>
                                    ${pPrice >= 1 ? pPrice.toLocaleString() : pPrice.toFixed(6)}
                                  </LivePriceFlash>
                                </div>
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

              {/* Right Action: Price Alert, Bot Trading, Favorite Star */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setIsPriceAlertOpen(true)}
                  title={isId ? 'Peringatan Harga Futures & Saham' : 'Price Alerts'}
                  className="relative p-1.5 text-neutral-300 hover:text-[#00e5ff] transition-colors"
                >
                  <BellRing className={`w-4.5 h-4.5 ${activeAlertsCount > 0 ? 'text-[#00e5ff]' : 'text-neutral-300'}`} />
                  {activeAlertsCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 bg-[#00e5ff] text-black text-[9px] font-black rounded-full flex items-center justify-center">
                      {activeAlertsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBotModalTab('memecoin');
                    setIsBotModalOpen(true);
                  }}
                  title={isId ? 'Buka Bot Trading Memecoin' : 'Open Memecoin Trading Bot'}
                  className="px-2.5 py-1 bg-[#181528] hover:bg-[#251f3d] border border-[#7000ff]/40 text-[#a855f7] rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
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
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white font-mono tracking-tight tabular-nums">
                    <LivePriceFlash price={currentPrice} resetKey={currentPairMeta.baseSymbol}>
                      {formatDisplayPrice(currentPrice)}
                    </LivePriceFlash>
                  </h1>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs font-mono text-neutral-400 tabular-nums">
                    <LivePriceFlash price={currentPrice} resetKey={currentPairMeta.baseSymbol}>
                      ≈{formatDisplayPrice(currentPrice)}
                    </LivePriceFlash>
                  </span>
                  <span className={`text-xs font-mono font-bold tabular-nums ${isPositive ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                    {isPositive ? '+' : ''}{basePriceData.change24h}%
                  </span>
                </div>

                {/* 4-Column Metrics: Mark | MCap | 24h vol | 24h vol (Base Token) */}
                <div className="grid grid-cols-4 gap-1.5 pt-3 pb-1 border-b border-neutral-900 text-[10px] sm:text-[11px] font-mono">
                  <div>
                    <span className="text-neutral-500 block text-[9.5px]">Mark</span>
                    <span className="text-neutral-200 font-semibold tabular-nums">
                      <LivePriceFlash price={currentPrice} resetKey={currentPairMeta.baseSymbol}>
                        {formatDisplayPrice(currentPrice)}
                      </LivePriceFlash>
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block text-[9.5px]">{isId ? 'Kap. Pasar' : 'Market Cap'}</span>
                    <span className="text-[#00e5ff] font-semibold tabular-nums">
                      {formatDisplayCompact(liveMarketCapUsd)}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block text-[9.5px]">24h vol ({selectedCurrency})</span>
                    <span className="text-neutral-200 font-semibold tabular-nums">{formatDisplayCompact(liveVolumeUsd)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="min-w-0">
                      <span className="text-neutral-500 block text-[9.5px] truncate">Vol ({currentPairMeta.baseSymbol})</span>
                      <span className="text-neutral-200 font-semibold tabular-nums">
                        {currentPrice > 0 ? formatTokenVolume(liveVolumeUsd / currentPrice) : '—'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsStatsExpanded(!isStatsExpanded)}
                      className="p-0.5 text-neutral-500 hover:text-white shrink-0"
                    >
                      {isStatsExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {isStatsExpanded && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[10px] font-mono text-neutral-400">
                    <div>
                      <span className="text-neutral-500 block">24h High</span>
                      <span className="text-emerald-400 font-semibold">
                        {formatDisplayPrice(liveHigh24h)}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">24h Low</span>
                      <span className="text-rose-400 font-semibold">
                        {formatDisplayPrice(liveLow24h)}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">
                        {liveLiquidityUsd > 0 ? (isId ? 'Total Likuiditas' : 'Total Liquidity') : (isId ? 'Kap. Pasar' : 'Market Cap')}
                      </span>
                      <span className="text-[#00e5ff] font-semibold">
                        {liveLiquidityUsd > 0 ? formatDisplayCompact(liveLiquidityUsd) : formatDisplayCompact(liveMarketCapUsd)}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block">Funding Rate</span>
                      <span className="text-amber-400 font-semibold">
                        {(currentPairMeta.fundingRate * 100).toFixed(4)}%
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Timeframe Selector Ribbon */}
              <div className="flex items-center justify-between px-3 sm:px-4 py-1 border-b border-neutral-900 text-xs font-mono overflow-x-auto custom-scrollbar">
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {(() => {
                    const displayList: ChartTimeframe[] = [...customTimeframes];
                    if (!displayList.includes(chartTimeframe)) {
                      displayList.unshift(chartTimeframe);
                    }
                    return displayList.map(tf => {
                      const cfg = ALL_CHART_TIMEFRAMES.find(c => c.key === tf || c.labelId === tf);
                      const label = cfg ? cfg.labelId : String(tf);
                      const isCurrent = chartTimeframe === tf || (cfg && cfg.key === chartTimeframe);
                      return (
                        <button
                          key={String(tf)}
                          type="button"
                          onClick={() => setChartTimeframe(tf)}
                          className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-neutral-800 text-white shadow-sm ring-1 ring-[#00e5ff]/50'
                              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900/60'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    });
                  })()}
                </div>

                <div className="flex items-center gap-1.5 text-neutral-400 shrink-0 ml-2">
                  <button
                    type="button"
                    onClick={() => setIsTimeframeModalOpen(true)}
                    className="p-1 px-1.5 rounded-lg text-neutral-400 hover:text-[#00e5ff] hover:bg-neutral-800/80 transition-colors flex items-center gap-1 cursor-pointer"
                    title={isId ? 'Buka Pengaturan Waktu & Kerangka Waktu' : 'Open Timeframe Settings'}
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[#00e5ff]" />
                  </button>
                </div>
              </div>

              {/* Candlestick Chart (Edge-to-edge full height) */}
              <div className="px-0 sm:px-2">
                {(() => {
                  const activePairPosition = openPositions.find(p => p.baseSymbol === currentPairMeta.baseSymbol);
                  const activePairSafeLiq = activePairPosition
                    ? ((activePairPosition.liquidationPrice > 0 &&
                        ((activePairPosition.side === 'long' && activePairPosition.liquidationPrice < activePairPosition.entryPrice) ||
                         (activePairPosition.side === 'short' && activePairPosition.liquidationPrice > activePairPosition.entryPrice)))
                        ? activePairPosition.liquidationPrice
                        : calculateSafeLiquidationPrice(activePairPosition.entryPrice, activePairPosition.side, activePairPosition.leverage, futuresConfig?.maintenanceMarginPercent))
                    : null;
                  const chartSymUp = currentPairMeta.baseSymbol.toUpperCase().trim();
                  const effectivePairAddr =
                    !isAdminControlled &&
                    currentPairMeta.globalSource !== 'binance' &&
                    currentPairMeta.globalSource !== 'yahoo' &&
                    currentPairMeta.globalSource !== 'coingecko'
                      ? (matchingDexMeta?.pairAddress || (basePriceData.source === 'dexscreener' ? basePriceData.pairAddress : undefined))
                      : undefined;
                  const rawPairContract = typeof currentPairMeta.contractAddress === 'string' ? currentPairMeta.contractAddress.trim() : '';
                  const hasDexContract = rawPairContract.length >= 20 && !/^0x0+$/i.test(rawPairContract);
                  const isAwaitingDexPair =
                    !isAdminControlled &&
                    (currentPairMeta.globalSource === 'dexscreener' || (hasDexContract && currentPairMeta.globalSource !== 'binance' && currentPairMeta.globalSource !== 'yahoo' && currentPairMeta.globalSource !== 'coingecko')) &&
                    !effectivePairAddr &&
                    resolvedDexMeta?.symbol !== chartSymUp;

                  return (
                    <PriceChart
                      key={`futures-chart-${currentPairMeta.baseSymbol}`}
                      marketType="futures"
                      symbol={currentPairMeta.baseSymbol}
                      currentPrice={currentPrice}
                      change24h={basePriceData.change24h}
                      height={340}
                      timeframe={chartTimeframe}
                      showControls={false}
                      showIndicators={true}
                      compact={true}
                      marketCapUsd={liveMarketCapUsd}
                      volume24hUsd={liveVolumeUsd}
                      isAdminControlled={isAdminControlled}
                      quoteSource={isAdminControlled ? 'admin' : (basePriceData.source || 'baseline')}
                      isExternalLoading={currentPrice <= 0 || isAwaitingDexPair}
                      pairAddress={effectivePairAddr}
                      networkId={currentPairMeta.networkId || matchingDexMeta?.chainId || (basePriceData.source === 'dexscreener' ? basePriceData.chainId : undefined)}
                      contractAddress={currentPairMeta.contractAddress || matchingDexMeta?.contractAddress || basePriceData.contractAddress}
                      dexEmbedUrl={isAdminControlled ? undefined : matchingDexMeta?.embedUrl}
                      isPumpToken={false}
                      binaryStrikePrice={activeBinaryTrade?.strikePrice || null}
                      binaryPredictionSide={activeBinaryTrade?.side || null}
                      binaryTimeRemaining={activeBinaryTrade?.secondsRemaining || 0}
                      binaryPayoutUsd={(activeBinaryTrade?.marginUsd || 0) * 0.9}
                      botEntryPrice={activePairPosition?.entryPrice || null}
                      botTakeProfitPrice={activePairPosition?.takeProfitPrice || null}
                      botStopLossPrice={activePairPosition?.stopLossPrice || null}
                      futuresLiquidationPrice={activePairSafeLiq}
                    />
                  );
                })()}
              </div>

              {/* Tabs: Overview | Positions */}
              <div className="flex items-center gap-6 px-4 border-b border-neutral-800 pt-2 text-sm font-extrabold">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={`pb-2.5 transition-colors relative ${
                    activeTab === 'overview' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  {isId ? 'Ringkasan' : 'Overview'}
                  {activeTab === 'overview' && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('positions')}
                  className={`pb-2.5 transition-colors relative flex items-center gap-1.5 ${
                    activeTab === 'positions' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  {isId ? 'Posisi' : 'Positions'}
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
                <div className="px-4 space-y-3.5">
                  
                  {/* News card */}
                  <div className="p-3.5 bg-[#141820] border border-neutral-800/80 rounded-2xl space-y-1">
                    <div className="flex items-center justify-between text-xs text-neutral-400">
                      <span className="font-bold text-[#00e5ff] flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> {isId ? 'Wawasan Pasar' : 'Market Insights'}
                      </span>
                      <span className="text-[10px] font-mono">{isId ? '20m lalu' : '20m ago'}</span>
                    </div>
                    <h4 className="text-xs font-bold text-white leading-snug">
                      {isId
                        ? `${currentPairMeta.baseSymbol} bergerak ${isPositive ? 'naik' : 'koreksi'} ${isPositive ? '+' : ''}${basePriceData.change24h}% · Kap. Pasar ${formatDisplayCompact(liveMarketCapUsd)} · Vol ${formatDisplayCompact(liveVolumeUsd)}`
                        : `${currentPairMeta.baseSymbol} ${isPositive ? 'up' : 'down'} ${isPositive ? '+' : ''}${basePriceData.change24h}% · Market Cap ${formatDisplayCompact(liveMarketCapUsd)} · 24h Vol ${formatDisplayCompact(liveVolumeUsd)}`}
                    </h4>
                  </div>

                  {/* Order book card (Clickable to open Full Order Book & Latest Trades Modal!) */}
                  <div
                    onClick={() => setIsOrderBookModalOpen(true)}
                    className="p-4 bg-[#141820] hover:bg-[#181d27] border border-neutral-800/80 rounded-2xl space-y-3.5 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h3 className="text-sm font-extrabold text-white">{isId ? 'Buku Pesanan & Trades' : 'Order book & Trades'}</h3>
                        {marketSnapshot && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono truncate">
                            {marketSnapshot.sourceLabel}
                          </span>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                    </div>

                    <p className="text-xs text-neutral-400 leading-relaxed">
                      {buyRatioNum < 50
                        ? (isId
                            ? `Aktivitas jual mendominasi transaksi terbaru (${sellRatio}%) dari ${mergedLatestTrades.length} order terekam.`
                            : `Sell activity dominated recent trades (${sellRatio}%) across ${mergedLatestTrades.length} recorded orders.`)
                        : (isId
                            ? `Momentum beli mendominasi transaksi terbaru (${buyRatio}%) dari ${mergedLatestTrades.length} order terekam.`
                            : `Buy momentum dominated recent trades (${buyRatio}%) across ${mergedLatestTrades.length} recorded orders.`)}
                    </p>

                    {/* Top 20 Order Volume Dual Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-neutral-400">
                          {isId ? 'Kedalaman 20 level teratas' : 'Top 20 order depth'}
                        </span>
                        {marketSnapshot && marketSnapshot.liquidityUsd > 0 && (
                          <span className="text-neutral-500">Liq {formatDisplayCompact(marketSnapshot.liquidityUsd)}</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono font-bold pb-1">
                        <span className="text-[#00e5ff]">{isId ? 'Beli' : 'Buy'} {top20Buy}%</span>
                        <span className="text-[#fa3481]">{top20Sell}% {isId ? 'Jual' : 'Sell'}</span>
                      </div>
                      <div className="h-2 w-full bg-neutral-800 rounded-full overflow-hidden flex">
                        <div style={{ width: `${top20Buy}%` }} className="bg-[#00e5ff] h-full" />
                        <div style={{ width: `${top20Sell}%` }} className="bg-[#fa3481] h-full" />
                      </div>
                    </div>

                    {/* Recent Taker / On-Chain Swap Volume Dual Progress Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-neutral-400">
                          {marketSnapshot?.mode === 'onchain_amm'
                            ? (isId ? 'Volume Swap On-Chain terbaru' : 'Recent On-Chain Swap volume')
                            : (isId ? 'Volume Taker terbaru' : 'Recent Taker volume')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono font-bold pb-1">
                        <span className="text-[#00e5ff]">{isId ? 'Beli' : 'Buy'} {buyRatio}%</span>
                        <span className="text-[#fa3481]">{sellRatio}% {isId ? 'Jual' : 'Sell'}</span>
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
                      <h3 className="text-sm font-extrabold text-white">{isId ? `Tentang ${currentPairMeta.baseSymbol}` : `About ${currentPairMeta.baseSymbol}`}</h3>
                      <ChevronRight className="w-4 h-4 text-neutral-500" />
                    </div>

                    <p className="text-xs text-neutral-400 leading-relaxed">
                      {currentCoinAbout.description}
                    </p>

                    <div className="space-y-2 pt-2 border-t border-neutral-800/80 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{isId ? 'Nama koin' : 'Coin name'}</span>
                        <span className="text-white font-sans font-bold">{currentCoinAbout.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{isId ? 'Kapitalisasi Pasar (Live)' : 'Market Cap (Live)'}</span>
                        <span className="text-[#00e5ff] font-bold">{formatDisplayCompact(liveMarketCapUsd)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{isId ? 'Tertinggi / Terendah 24j' : '24h High / Low'}</span>
                        <span className="text-neutral-200">
                          <span className="text-emerald-400">{formatDisplayPrice(liveHigh24h)}</span> /{' '}
                          <span className="text-rose-400">{formatDisplayPrice(liveLow24h)}</span>
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{isId ? 'Konsensus' : 'Consensus'}</span>
                        <span className="text-neutral-200">{currentCoinAbout.consensus}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500">{isId ? 'Pasokan Maks' : 'Max Supply'}</span>
                        <span className="text-neutral-200">{currentCoinAbout.maxSupply}</span>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* Positions Tab Content */}
              {activeTab === 'positions' && (
                <div className="px-4 space-y-3">
                  {openPositions.length === 0 ? (
                    <div className="py-12 text-center text-xs text-neutral-500 space-y-3 bg-[#141820] border border-neutral-800 rounded-2xl p-6">
                      <p>{isId ? 'Belum ada posisi futures yang aktif.' : 'No active futures positions.'}</p>
                      <p className="text-[11px] text-neutral-400">
                        {isId ? 'Klik tombol Beli / Long atau Jual / Short di bawah untuk membuka posisi.' : 'Click Buy long or Sell short below to open a position.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {openPositions.map(pos => {
                        const stockObj = getStockBySymbol(pos.baseSymbol);
                        const liveMarkPrice = (stockObj && stockObj.priceUsd > 0 && !isTokenPriceLocked(pos.baseSymbol))
                          ? stockObj.priceUsd
                          : (livePrices[pos.baseSymbol]?.priceUsd && livePrices[pos.baseSymbol].priceUsd > 0)
                            ? livePrices[pos.baseSymbol].priceUsd
                            : pos.markPrice;
                        const contractQty = pos.contractQuantity > 0 ? pos.contractQuantity : (pos.entryPrice > 0 ? (pos.marginUsd * pos.leverage) / pos.entryPrice : 0);
                        const liveDiff = pos.side === 'long' ? (liveMarkPrice - pos.entryPrice) : (pos.entryPrice - liveMarkPrice);
                        const livePnlUsd = Number((liveDiff * contractQty).toFixed(2));
                        const livePnlPercent = pos.marginUsd > 0 ? Number(((livePnlUsd / pos.marginUsd) * 100).toFixed(2)) : 0;
                        const safeLiqPrice = (
                          pos.liquidationPrice > 0 &&
                          ((pos.side === 'long' && pos.liquidationPrice < pos.entryPrice) ||
                           (pos.side === 'short' && pos.liquidationPrice > pos.entryPrice))
                        )
                          ? pos.liquidationPrice
                          : calculateSafeLiquidationPrice(pos.entryPrice, pos.side, pos.leverage, futuresConfig?.maintenanceMarginPercent);
                        const progressToLiq = pos.side === 'long'
                          ? (pos.entryPrice > safeLiqPrice ? Math.max(0, Math.min(1, (pos.entryPrice - liveMarkPrice) / (pos.entryPrice - safeLiqPrice))) : 0)
                          : (safeLiqPrice > pos.entryPrice ? Math.max(0, Math.min(1, (liveMarkPrice - pos.entryPrice) / (safeLiqPrice - pos.entryPrice))) : 0);
                        const equityPct = pos.marginUsd > 0 ? Math.max(0, ((pos.marginUsd + livePnlUsd) / pos.marginUsd) * 100) : 100;
                        const liqRiskPct = Math.min(99, Math.round(Math.max(progressToLiq * 100, 100 - equityPct)));
                        const isCriticalLiq = progressToLiq >= 0.85 || equityPct <= 15;
                        const isWarningLiq = !isCriticalLiq && (progressToLiq >= 0.55 || equityPct <= 45);
                        const isProfit = livePnlUsd >= 0;
                        return (
                          <div
                            key={pos.id}
                            className={`bg-[#141820] border rounded-2xl p-3.5 space-y-2.5 ${
                              isCriticalLiq ? 'border-rose-500/70' : isWarningLiq ? 'border-amber-500/60' : 'border-neutral-800'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 text-[10px] font-black rounded-lg ${pos.side === 'long' ? 'bg-[#00e5ff]/20 text-[#00e5ff]' : 'bg-[#fa3481]/20 text-[#fa3481]'}`}>
                                  {pos.side.toUpperCase()} {pos.leverage}x
                                </span>
                                <span className="font-bold text-white text-xs">{pos.symbol}</span>
                                <span
                                  className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                                    pos.isDemo
                                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  }`}
                                >
                                  {pos.isDemo ? 'DEMO' : 'REAL'}
                                </span>
                              </div>
                              <span className={`font-mono font-black text-sm ${isProfit ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                                {isProfit ? '+' : ''}${livePnlUsd.toFixed(2)} ({isProfit ? '+' : ''}{livePnlPercent}%)
                              </span>
                            </div>

                            {(isCriticalLiq || isWarningLiq) && (
                              <div className={`p-2 rounded-xl border space-y-1.5 ${
                                isCriticalLiq
                                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                              }`}>
                                <div className="flex items-center justify-between text-[10px] font-bold">
                                  <span className="flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {isCriticalLiq
                                        ? (isId ? 'BAHAYA LIKUIDASI!' : 'LIQUIDATION IMMINENT!')
                                        : (isId ? 'Peringatan: Mendekati Likuidasi' : 'Warning: Near Liquidation')}
                                    </span>
                                  </span>
                                  <span className="font-mono tabular-nums">
                                    {isId ? 'Risiko' : 'Risk'} {liqRiskPct}% · {isId ? 'Margin' : 'Eq'} {Math.round(equityPct)}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full transition-all ${isCriticalLiq ? 'bg-rose-500' : 'bg-amber-400'}`}
                                    style={{ width: `${Math.min(100, Math.max(8, liqRiskPct))}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-3 gap-2 font-mono text-[10px] text-neutral-400 bg-[#0c0e12] p-2.5 rounded-xl border border-neutral-800/60">
                              <div>
                                <span className="text-neutral-500 block">Entry</span>
                                <span className="text-white font-bold">${formatCryptoPrice(pos.entryPrice)}</span>
                              </div>
                              <div>
                                <span className="text-neutral-500 block">Mark</span>
                                <span className="text-[#00e5ff] font-bold">${formatCryptoPrice(liveMarkPrice)}</span>
                              </div>
                              <div>
                                <span className="text-neutral-500 block">Liq Price</span>
                                <span className="text-[#fa3481] font-bold">${formatCryptoPrice(safeLiqPrice)}</span>
                              </div>
                            </div>

                            {/* TP / SL Status Row */}
                            <div className="flex items-center justify-between text-[10px] font-mono bg-[#0c0e12]/70 px-2 py-1 rounded-lg border border-neutral-800/60">
                              <div className="flex items-center gap-1">
                                <span className="text-neutral-500">TP:</span>
                                <span className={pos.takeProfitPrice ? "text-emerald-400 font-bold" : "text-neutral-400"}>
                                  {pos.takeProfitPrice ? `$${formatCryptoPrice(pos.takeProfitPrice)}` : '--'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-neutral-500">SL:</span>
                                <span className={pos.stopLossPrice ? "text-rose-400 font-bold" : "text-neutral-400"}>
                                  {pos.stopLossPrice ? `$${formatCryptoPrice(pos.stopLossPrice)}` : '--'}
                                </span>
                              </div>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-bold flex items-center gap-1 border border-purple-500/30">
                                <Sparkles className="w-2.5 h-2.5 text-purple-300" /> Smart AI
                              </span>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                              <span className="text-[10px] text-neutral-500 font-mono">
                                Margin: ${pos.marginUsd.toFixed(2)}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenAiTpSl(pos)}
                                  className="px-2.5 py-1 bg-gradient-to-r from-purple-600/30 via-indigo-600/30 to-[#00e5ff]/30 hover:from-purple-600/50 hover:to-[#00e5ff]/50 text-cyan-200 border border-purple-500/40 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-sm transition-colors active:scale-95"
                                >
                                  <Sparkles className="w-3 h-3 text-[#00e5ff]" />
                                  <span>Smart AI TP/SL</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={closingPositionId === pos.id}
                                  onClick={() => handleClosePosition(pos.id)}
                                  className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition-colors"
                                >
                                  {closingPositionId === pos.id ? (isId ? 'Menutup...' : 'Closing...') : (isId ? 'Tutup Posisi' : 'Market Close')}
                                </button>
                              </div>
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
            <div className="absolute bottom-0 left-0 right-0 px-3 sm:px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,16px))] bg-[#0c0e12] border-t border-neutral-800 flex items-center gap-3 z-30">
              <button
                type="button"
                onClick={() => handleStartTrade('long')}
                className="flex-1 h-12 sm:h-14 bg-[#00e5ff] hover:bg-[#00d0e6] active:scale-[0.98] text-black font-extrabold text-sm sm:text-base rounded-2xl shadow-lg shadow-[#00e5ff]/25 transition-colors flex items-center justify-center tracking-tight"
              >
                {isId ? 'Beli / Long' : 'Buy long'}
              </button>

              <button
                type="button"
                onClick={() => handleStartTrade('short')}
                className="flex-1 h-12 sm:h-14 bg-[#fa3481] hover:bg-[#e92773] active:scale-[0.98] text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-lg shadow-[#fa3481]/25 transition-colors flex items-center justify-center tracking-tight"
              >
                {isId ? 'Jual / Short' : 'Sell short'}
              </button>
            </div>

          </div>
        )}

        {/* ============================================================== */}
        {/* 3. FULL ORDER BOOK & ON-CHAIN LATEST TRADES DRAWER / MODAL     */}
        {/* ============================================================== */}
        {isOrderBookModalOpen && (
          <div className="absolute inset-0 z-50 bg-black/95 flex flex-col justify-end">
            <div className="w-full bg-[#10141c] border-t border-neutral-800 rounded-t-3xl p-4 space-y-3 max-h-[92vh] flex flex-col shadow-2xl">
              
              {/* Drawer Handle */}
              <div className="w-12 h-1 bg-neutral-700 rounded-full mx-auto" />

              {/* Title, Live Chain Source & Close */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold text-white truncate">
                    {isId ? `${currentPairMeta.baseSymbol} Buku Pesanan & Transaksi` : `${currentPairMeta.baseSymbol} Order Book & Trades`}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                      marketSnapshot?.mode === 'onchain_amm' || marketSnapshot?.mode === 'cex_orderbook'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-neutral-800 text-neutral-300 border-neutral-700'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isLoadingOrderBook ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
                      {marketSnapshot?.sourceLabel || (isId ? 'Memuat Feed Pasar...' : 'Loading Market Feed...')}
                    </span>
                    {marketSnapshot && marketSnapshot.liquidityUsd > 0 && (
                      <span className="text-[10px] font-mono text-neutral-400">
                        Pool Liq: <strong className="text-neutral-200">{formatDisplayCompact(marketSnapshot.liquidityUsd)}</strong>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOrderBookModalOpen(false)}
                  className="p-1.5 text-neutral-400 hover:text-white rounded-lg shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Subtabs: Order book | Latest trades + Unit / Filter controls */}
              <div className="flex items-center justify-between border-b border-neutral-800">
                <div className="flex items-center gap-5 text-sm font-extrabold">
                  <button
                    type="button"
                    onClick={() => setOrderBookSubTab('orderbook')}
                    className={`pb-2 transition-colors relative ${
                      orderBookSubTab === 'orderbook' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    {isId ? 'Buku pesanan' : 'Order book'}
                    {orderBookSubTab === 'orderbook' && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderBookSubTab('trades')}
                    className={`pb-2 transition-colors relative flex items-center gap-1.5 ${
                      orderBookSubTab === 'trades' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    <span>{isId ? 'Transaksi terbaru' : 'Latest trades'}</span>
                    {mergedLatestTrades.length > 0 && (
                      <span className="px-1.5 py-0.2 text-[10px] font-mono rounded-full bg-neutral-800 text-[#00e5ff]">
                        {mergedLatestTrades.length}
                      </span>
                    )}
                    {orderBookSubTab === 'trades' && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00e5ff] rounded-full" />
                    )}
                  </button>
                </div>

                {orderBookSubTab === 'orderbook' && (
                  <button
                    type="button"
                    onClick={() => setOrderBookDisplayUnit(prev => (prev === 'usd' ? 'qty' : 'usd'))}
                    className="mb-1.5 px-2 py-0.5 rounded-lg bg-[#141820] border border-neutral-800 text-[10px] font-mono text-neutral-300 hover:text-white"
                  >
                    {orderBookDisplayUnit === 'usd' ? '$ USD + Qty' : `Qty (${currentPairMeta.baseSymbol})`}
                  </button>
                )}
              </div>

              {/* Sentiment Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-mono font-bold">
                  <span className="text-[#00e5ff]">{isId ? 'Beli' : 'Buy'} {buyRatio}%</span>
                  <span className="text-[#fa3481]">{sellRatio}% {isId ? 'Jual' : 'Sell'}</span>
                </div>
                <div className="h-2 w-full bg-neutral-800 rounded-full overflow-hidden flex">
                  <div style={{ width: `${buyRatio}%` }} className="bg-[#00e5ff] h-full" />
                  <div style={{ width: `${sellRatio}%` }} className="bg-[#fa3481] h-full" />
                </div>
              </div>

              {/* TAB 1: REAL ORDER BOOK DEPTH TABLE */}
              {orderBookSubTab === 'orderbook' && (
                <div className="flex-1 overflow-y-auto custom-scrollbar font-mono text-xs space-y-1 pr-1">
                  <div className="grid grid-cols-4 text-[10px] text-neutral-500 pb-1 sticky top-0 bg-[#10141c] z-10">
                    <span>{orderBookDisplayUnit === 'usd' ? (isId ? 'Beli ($ / Jml)' : 'Buy ($ / Qty)') : (isId ? 'Beli (Jml)' : 'Buy (Qty)')}</span>
                    <span className="text-right">{isId ? 'Harga Beli' : 'Bid Price'}</span>
                    <span className="text-left pl-3">{isId ? 'Harga Jual' : 'Ask Price'}</span>
                    <span className="text-right">{orderBookDisplayUnit === 'usd' ? (isId ? 'Jual ($ / Jml)' : 'Sell ($ / Qty)') : (isId ? 'Jual (Jml)' : 'Sell (Qty)')}</span>
                  </div>

                  {Array.from({ length: Math.max(orderBookTicks.bids.length, orderBookTicks.asks.length, 1) }).map((_, i) => {
                    const bid = orderBookTicks.bids[i];
                    const ask = orderBookTicks.asks[i];
                    const precision = currentPairMeta.pricePrecision ?? (currentPrice < 0.0001 ? 7 : currentPrice < 0.01 ? 5 : currentPrice < 1 ? 4 : 2);
                    const bidUsd = bid ? (bid.usdValue || bid.price * bid.amount) : 0;
                    const askUsd = ask ? (ask.usdValue || ask.price * ask.amount) : 0;

                    return (
                      <div
                        key={`full-book-${i}`}
                        className="grid grid-cols-2 gap-1 text-[11px] tabular-nums"
                      >
                        {/* Bid Side (Left Half - independent click target) */}
                        <button
                          type="button"
                          disabled={!bid}
                          onClick={() => {
                            if (bid) {
                              handleSelectOrderBookPrice(bid.price, 'bid');
                              setIsOrderBookModalOpen(false);
                            }
                          }}
                          className={`relative grid grid-cols-2 items-center py-1 px-1.5 rounded overflow-hidden whitespace-nowrap text-left transition-colors ${
                            bid ? 'cursor-pointer hover:bg-[#00e5ff]/15' : 'cursor-default opacity-40'
                          } ${bid?.isWhale ? 'border-l-2 border-amber-400/90' : 'border-l-2 border-transparent'}`}
                        >
                          {bid && (
                            <div
                              className="absolute right-0 top-0 bottom-0 bg-[#00e5ff]/12 pointer-events-none"
                              style={{ width: `${bid.depthPct}%` }}
                            />
                          )}
                          <span className={`z-10 truncate ${bid?.isWhale ? 'text-amber-200 font-bold' : 'text-neutral-300'}`}>
                            {bid
                              ? orderBookDisplayUnit === 'usd'
                                ? formatCompactUsd(bidUsd)
                                : formatOrderBookAmount(bid.amount)
                              : '--'}
                          </span>
                          <span className="text-[#00e5ff] font-bold text-right z-10 truncate">
                            {bid ? formatOrderBookPrice(bid.price, precision) : '--'}
                          </span>
                        </button>

                        {/* Ask Side (Right Half - independent click target) */}
                        <button
                          type="button"
                          disabled={!ask}
                          onClick={() => {
                            if (ask) {
                              handleSelectOrderBookPrice(ask.price, 'ask');
                              setIsOrderBookModalOpen(false);
                            }
                          }}
                          className={`relative grid grid-cols-2 items-center py-1 px-1.5 rounded overflow-hidden whitespace-nowrap text-left transition-colors ${
                            ask ? 'cursor-pointer hover:bg-[#fa3481]/15' : 'cursor-default opacity-40'
                          } ${ask?.isWhale ? 'border-r-2 border-amber-400/90' : 'border-r-2 border-transparent'}`}
                        >
                          {ask && (
                            <div
                              className="absolute left-0 top-0 bottom-0 bg-[#fa3481]/12 pointer-events-none"
                              style={{ width: `${ask.depthPct}%` }}
                            />
                          )}
                          <span className="text-[#fa3481] font-bold text-left z-10 truncate">
                            {ask ? formatOrderBookPrice(ask.price, precision) : '--'}
                          </span>
                          <span className={`text-right z-10 truncate ${ask?.isWhale ? 'text-amber-200 font-bold' : 'text-neutral-300'}`}>
                            {ask
                              ? orderBookDisplayUnit === 'usd'
                                ? formatCompactUsd(askUsd)
                                : formatOrderBookAmount(ask.amount)
                              : '--'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: REAL LATEST TRADES (ON-CHAIN & LIVE SPOT/FUTURES, SMALL & LARGE ORDERS) */}
              {orderBookSubTab === 'trades' && (
                <div className="flex-1 flex flex-col min-h-0 space-y-2">
                  {/* Small vs Large Order Filter Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTradeSizeFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        tradeSizeFilter === 'all'
                          ? 'bg-[#00e5ff] text-black'
                          : 'bg-[#141820] text-neutral-400 border border-neutral-800 hover:text-white'
                      }`}
                    >
                      {isId ? 'Semua' : 'All'} ({mergedLatestTrades.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTradeSizeFilter('small')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        tradeSizeFilter === 'small'
                          ? 'bg-[#00e5ff] text-black'
                          : 'bg-[#141820] text-neutral-400 border border-neutral-800 hover:text-white'
                      }`}
                    >
                      {isId ? 'Order Kecil (<$100)' : 'Small (<$100)'} ({smallTradesCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTradeSizeFilter('large')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        tradeSizeFilter === 'large'
                          ? 'bg-amber-400 text-black'
                          : 'bg-[#141820] text-amber-300/90 border border-amber-500/30 hover:text-amber-200'
                      }`}
                    >
                      {isId ? 'Order Besar (≥$100)' : 'Whale / Large (≥$100)'} ({largeTradesCount})
                    </button>
                  </div>

                  {/* Trades List Table */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar font-mono text-xs space-y-1 pr-1">
                    <div className="grid grid-cols-4 text-[10px] text-neutral-500 pb-1 sticky top-0 bg-[#10141c] z-10">
                      <span>{isId ? 'Sisi / Waktu' : 'Side / Time'}</span>
                      <span className="text-right">{isId ? 'Harga ($)' : 'Price ($)'}</span>
                      <span className="text-right">{isId ? `Jml (${currentPairMeta.baseSymbol})` : `Qty (${currentPairMeta.baseSymbol})`}</span>
                      <span className="text-right">{isId ? 'Nilai & TX' : 'USD & TX'}</span>
                    </div>

                    {filteredLatestTrades.length === 0 ? (
                      <div className="py-10 text-center text-xs font-sans text-neutral-400 bg-[#141820]/60 rounded-2xl border border-neutral-800/80 px-4 space-y-1.5">
                        <p className="font-bold text-neutral-200">
                          {isLoadingOrderBook
                            ? (isId ? 'Mengambil transaksi on-chain asli...' : 'Fetching real on-chain trades...')
                            : (isId ? 'Belum ada transaksi yang cocok dengan filter ini' : 'No matching trades found for this filter')}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {isId
                            ? 'Semua swap on-chain kecil maupun besar dari jaringan token ini akan tampil otomatis saat terdeteksi.'
                            : 'Both small retail swaps and large whale trades from this network appear automatically as detected.'}
                        </p>
                      </div>
                    ) : (
                      filteredLatestTrades.map(trade => {
                        const isBuy = trade.side === 'BUY';
                        const precision = currentPairMeta.pricePrecision ?? (trade.priceUsd < 0.0001 ? 7 : trade.priceUsd < 0.01 ? 5 : trade.priceUsd < 1 ? 4 : 2);
                        return (
                          <div
                            key={trade.id}
                            className={`grid grid-cols-4 items-center py-1.5 px-1.5 rounded-lg text-[11px] border ${
                              trade.isWhale
                                ? (isBuy ? 'bg-[#00e5ff]/8 border-[#00e5ff]/25' : 'bg-[#fa3481]/8 border-[#fa3481]/25')
                                : 'bg-[#141820]/50 border-neutral-800/40'
                            }`}
                          >
                            {/* Side + Time */}
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1">
                                <span className={`font-sans font-extrabold text-[10px] ${isBuy ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                                  {isBuy ? (isId ? 'BELI' : 'BUY') : (isId ? 'JUAL' : 'SELL')}
                                </span>
                                {trade.isWhale && (
                                  <span className="px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[8px] font-sans font-bold">
                                    {isId ? 'BESAR' : 'WHALE'}
                                  </span>
                                )}
                              </div>
                              <span className="text-[9px] text-neutral-500 truncate">
                                {formatTradeTime(trade.timestamp, isId)}
                              </span>
                            </div>

                            {/* Execution Price */}
                            <span className={`text-right font-bold ${isBuy ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                              {formatOrderBookPrice(trade.priceUsd, precision)}
                            </span>

                            {/* Token Qty */}
                            <span className="text-right text-neutral-300">
                              {formatOrderBookAmount(trade.tokenAmount)}
                            </span>

                            {/* USD Value + On-Chain Explorer Link */}
                            <div className="flex items-center justify-end gap-1 min-w-0">
                              <span className={`font-bold ${trade.isWhale ? 'text-amber-300' : 'text-white'}`}>
                                {formatCompactUsd(trade.amountUsd)}
                              </span>
                              {trade.explorerUrl ? (
                                <a
                                  href={trade.explorerUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={e => e.stopPropagation()}
                                  className="p-0.5 text-[#00e5ff] hover:text-white shrink-0"
                                  title={isId ? 'Lihat TX On-Chain di Explorer' : 'View On-Chain TX in Explorer'}
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-[8px] text-neutral-500 uppercase shrink-0">
                                  {trade.source === 'binance' ? 'CEX' : trade.source === 'futures' ? 'FUT' : 'DEX'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 4. LEVERAGE & MARGIN MODAL                                     */}
        {/* ============================================================== */}
        {isLeverageModalOpen && (
          <div className="absolute inset-0 z-50 bg-black/95 flex flex-col justify-end">
            <div className="w-full bg-[#141820] border-t border-neutral-800 rounded-t-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <h3 className="text-base font-extrabold text-white">
                  {isId ? 'Atur Leverage & Mode Margin' : 'Adjust Leverage & Margin Mode'}
                </h3>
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
                  className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors ${
                    marginMode === 'cross' ? 'bg-[#00e5ff] text-black shadow' : 'text-neutral-400'
                  }`}
                >
                  Cross Margin
                </button>
                <button
                  type="button"
                  onClick={() => setMarginMode('isolated')}
                  className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors ${
                    marginMode === 'isolated' ? 'bg-[#00e5ff] text-black shadow' : 'text-neutral-400'
                  }`}
                >
                  Isolated Margin
                </button>
              </div>

              {/* Leverage Slider */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-neutral-400">{isId ? 'Pengali Leverage' : 'Leverage Multiplier'}</span>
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
                      className={`py-1.5 rounded-xl font-bold transition-colors ${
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
                {isId ? 'Konfirmasi' : 'Confirm'}
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 5. TP / SL MODAL                                               */}
        {/* ============================================================== */}
        {isTpSlModalOpen && (
          <div className="absolute inset-0 z-50 bg-black/95 flex flex-col justify-end">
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
                  <label className="text-neutral-400 block mb-1">
                    {isId ? 'Take Profit (Harga TP USD)' : 'Take Profit (TP Price USD)'}
                  </label>
                  <input
                    type="number"
                    placeholder={`${isId ? 'Contoh:' : 'e.g.'} ${(currentPrice * (orderSide === 'long' ? 1.05 : 0.95)).toFixed(1)}`}
                    value={takeProfitInput}
                    onChange={e => {
                      setTakeProfitInput(e.target.value);
                      setEnableTpSl(true);
                    }}
                    className="w-full px-3 py-2 bg-[#0c0e12] border border-neutral-700 rounded-xl text-white focus:outline-none focus:border-[#00e5ff]"
                  />
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1">
                    {isId ? 'Stop Loss (Harga SL USD)' : 'Stop Loss (SL Price USD)'}
                  </label>
                  <input
                    type="number"
                    placeholder={`${isId ? 'Contoh:' : 'e.g.'} ${(currentPrice * (orderSide === 'long' ? 0.97 : 1.03)).toFixed(1)}`}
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
                {isId ? 'Atur TP / SL' : 'Set TP / SL'}
              </button>
            </div>
          </div>
        )}

        {/* Add Futures Pair Modal (Admin Only) */}
        {isAdminListingAllowed && (
          <AddFuturesPairModal
            isOpen={isAddPairModalOpen}
            onClose={() => setIsAddPairModalOpen(false)}
            onPairAdded={(newSym) => {
              setSelectedPairSymbol(newSym);
            }}
          />
        )}

        {/* Trading Bot & Market Maker Modal */}
        <TradingBotModal
          isOpen={isBotModalOpen}
          onClose={() => setIsBotModalOpen(false)}
          initialTab={botModalTab}
          isDeveloper={isAdminListingAllowed}
          onOpenListingModal={isAdminListingAllowed ? () => setIsAddPairModalOpen(true) : undefined}
        />

        {/* Chart Timeframe Settings Bottomsheet Modal ("Pengaturan waktu") */}
        <ChartTimeframeModal
          isOpen={isTimeframeModalOpen}
          onClose={() => setIsTimeframeModalOpen(false)}
          activeTimeframe={chartTimeframe}
          onSelectTimeframe={(tf) => setChartTimeframe(tf)}
          customTimeframes={customTimeframes}
          onUpdateCustomTimeframes={setCustomTimeframes}
        />

        {/* Smart AI Take Profit & Stop Loss Modal */}
        <SmartAiTpSlModal
          isOpen={!!activeAiPosition}
          onClose={() => setActiveAiPosition(null)}
          position={activeAiPosition}
          currentPrice={currentPrice}
          formatCryptoPrice={formatCryptoPrice}
          onSave={handleSaveAiTpSl}
          onRemove={handleRemoveAiTpSl}
          isId={isId}
        />

        {/* Market Price Alerts Modal */}
        <PriceAlertModal
          isOpen={isPriceAlertOpen}
          onClose={() => setIsPriceAlertOpen(false)}
          initialMarketType="futures"
          initialSymbol={currentPairMeta.baseSymbol}
          initialPairSymbol={currentPairMeta.symbol}
        />

      </div>
    </div>
  );
};
