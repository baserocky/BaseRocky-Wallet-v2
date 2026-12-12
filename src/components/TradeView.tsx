import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId, Token, LiquidityPool, UserLiquidityPosition } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { NativeBridge } from '../services/nativeBridge';
import { SUPPORTED_NETWORKS, getAllNetworks, normalizeNetworkId, getExplorerTxUrl } from '../services/networks';
import { calculateSwapQuote, SwapQuote } from '../services/swapRouter';
import { TokenSelectModal } from './TokenSelectModal';
import { RevenueDashboardModal } from './RevenueDashboardModal';
import { OwnerAuthModal } from './OwnerAuthModal';
import { CreateTokenModal } from './CreateTokenModal';
import { CreatePoolModal } from './CreatePoolModal';
import { PriceChart } from './PriceChart';
import { TokenMetadataCard } from './TokenMetadataCard';
import { SmartTradingTerminal } from './SmartTradingTerminal';
import { SmartTokenLogo } from './SmartTokenLogo';
import { isAuthorizedDeveloperWallet } from '../services/developerAuth';
import {
  fetchServerPools,
  getLocalPools,
  getLocalUserPositions,
  saveLocalPools,
  saveLocalUserPositions
} from '../services/liquidity';
import confetti from 'canvas-confetti';
import { detectTokenSmart, DetectedTokenResult } from '../services/smartTokenDetector';
import {
  SlidersHorizontal,
  ArrowUpDown,
  ChevronDown,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Zap,
  Globe,
  DollarSign,
  Sparkles,
  Lock,
  Droplets,
  Plus,
  Minus,
  TrendingUp,
  Coins,
  Layers,
  Info,
  X,
  LineChart as LineChartIcon,
  FileCode2,
  Loader2,
  BarChart2
} from 'lucide-react';

interface TradeViewProps {
  initialToken?: Token;
  onOpenDeposit?: () => void;
}

export const TradeView: React.FC<TradeViewProps> = ({ initialToken, onOpenDeposit }) => {
  const {
    activeNetworkId,
    tokens,
    swapTokens,
    getTokenBalance: getWalletTokenBalance,
    addLiquidity,
    removeLiquidity,
    livePrices,
    switchNetwork,
    settings,
    updateSettings,
    totalRevenueEarnedUsd,
    activeAccount,
    formatCurrency,
    showToast,
    addCustomToken,
    language,
    t
  } = useWallet();

  const isId = (language || settings?.language || 'id') === 'id';
  const toggleLanguage = () => updateSettings({ language: isId ? 'en' : 'id' });

  // Smart Auto-Detector State
  const [showSmartDetector, setShowSmartDetector] = useState<boolean>(false);
  const [smartImportQuery, setSmartImportQuery] = useState<string>('');
  const [smartDetectedResults, setSmartDetectedResults] = useState<DetectedTokenResult[]>([]);
  const [isSmartDetecting, setIsSmartDetecting] = useState<boolean>(false);

  // Auto-detect effect
  useEffect(() => {
    const q = smartImportQuery.trim();
    if (q.length < 2) {
      setSmartDetectedResults([]);
      setIsSmartDetecting(false);
      return;
    }
    let isCancelled = false;
    setIsSmartDetecting(true);
    const timer = setTimeout(async () => {
      try {
        const res = await detectTokenSmart(q);
        if (!isCancelled) {
          setSmartDetectedResults(res);
          setIsSmartDetecting(false);
        }
      } catch {
        if (!isCancelled) setIsSmartDetecting(false);
      }
    }, 380);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [smartImportQuery]);

  const [, setBalanceTick] = useState<number>(0);

  // Listen for global balance updates
  useEffect(() => {
    const handleUpdate = () => setBalanceTick(t => t + 1);
    window.addEventListener('baserocky_balances_updated', handleUpdate);
    return () => window.removeEventListener('baserocky_balances_updated', handleUpdate);
  }, []);

  // Active top tab: 'swap' | 'liquidity' | 'pro'
  const [activeTab, setActiveTab] = useState<'swap' | 'liquidity' | 'pro'>('swap');

  // --- SWAP STATE ---
  const [fromToken, setFromToken] = useState<Token>(initialToken || {
    address: '0x0000000000000000000000000000000000000000',
    symbol: 'ETH',
    name: 'Ethereum',
    decimals: 18,
    balance: '0.00',
    priceUsd: 2684.50,
    change24h: 3.82,
    isNative: true,
    networkId: 'ethereum'
  });

  const [toToken, setToToken] = useState<Token>({
    address: '0x8888BA5E40c54145d7A94EcfAd38eb6EB7371900',
    symbol: 'BROCK',
    name: 'BaseRocky',
    decimals: 18,
    balance: '0.00',
    priceUsd: 0.00045,
    change24h: 12.50,
    networkId: 'base-mainnet'
  });

  const [fromAmount, setFromAmount] = useState<string>('');
  const [toAmount, setToAmount] = useState<string>('');
  const [slippage, setSlippage] = useState<number>(0.5);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [selectingFor, setSelectingFor] = useState<'from' | 'to' | 'poolA' | 'poolB' | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [swapStep, setSwapStep] = useState<number>(1);
  const [swapStepText, setSwapStepText] = useState<string>('');
  const [successTx, setSuccessTx] = useState<{ hash: string; explorerUrl: string; networkName: string } | null>(null);
  const [isCrossChain, setIsCrossChain] = useState<boolean>(false);
  const [showOwnerAuthModal, setShowOwnerAuthModal] = useState<boolean>(false);
  const [showRevenueDashboard, setShowRevenueDashboard] = useState<boolean>(false);
  const [showCreateTokenModal, setShowCreateTokenModal] = useState<boolean>(false);
  const [showChart, setShowChart] = useState<boolean>(false);
  const [showMetadata, setShowMetadata] = useState<boolean>(false);
  const [selectedChartTarget, setSelectedChartTarget] = useState<'to' | 'from'>('to');

  // --- LIQUIDITY STATE ---
  const [pools, setPools] = useState<LiquidityPool[]>(getLocalPools());
  const [userPositions, setUserPositions] = useState<UserLiquidityPosition[]>(getLocalUserPositions(activeAccount?.address));
  const [selectedPoolForAdd, setSelectedPoolForAdd] = useState<LiquidityPool | null>(null);
  const [selectedPoolForRemove, setSelectedPoolForRemove] = useState<UserLiquidityPosition | null>(null);
  const [showCreatePoolModal, setShowCreatePoolModal] = useState<boolean>(false);
  const [preselectedPoolToken, setPreselectedPoolToken] = useState<any>(null);
  const [addAmountA, setAddAmountA] = useState<string>('');
  const [addAmountB, setAddAmountB] = useState<string>('');
  const [removePercent, setRemovePercent] = useState<number>(50);
  const [isAddingLiquidity, setIsAddingLiquidity] = useState<boolean>(false);
  const [isRemovingLiquidity, setIsRemovingLiquidity] = useState<boolean>(false);

  // Sync pools from server
  useEffect(() => {
    fetchServerPools().then(res => {
      if (res.pools) setPools(res.pools);
      if (res.userPositions) setUserPositions(res.userPositions.filter(p => !activeAccount || p.userAddress.toLowerCase() === activeAccount.address.toLowerCase()));
    });
  }, [activeAccount?.address]);

  const handlePoolCreated = (newPool: LiquidityPool) => {
    setPools(prev => {
      const exists = prev.some(p => p.id === newPool.id);
      return exists ? prev : [newPool, ...prev];
    });
    fetchServerPools().then(res => {
      if (res.pools) setPools(res.pools);
      if (res.userPositions) {
        setUserPositions(res.userPositions.filter(p => !activeAccount || p.userAddress.toLowerCase() === activeAccount.address.toLowerCase()));
      }
    });
  };

  // Recalculate cross chain using normalized network IDs
  useEffect(() => {
    const fNet = normalizeNetworkId(fromToken.networkId || 'base-mainnet');
    const tNet = normalizeNetworkId(toToken.networkId || fNet);
    setIsCrossChain(fNet !== tNet);
  }, [fromToken.networkId, toToken.networkId]);

  // Live DEX / Cross-Chain Router Quote across all networks
  const liveQuote: SwapQuote | null = React.useMemo(() => {
    return calculateSwapQuote(
      fromToken,
      toToken,
      fromAmount,
      livePrices,
      normalizeNetworkId(fromToken.networkId || activeNetworkId),
      slippage
    );
  }, [fromToken, toToken, fromAmount, livePrices, activeNetworkId, slippage]);

  // Sync toAmount dynamically when liveQuote updates (tokens, slippage, or prices change)
  useEffect(() => {
    if (!fromAmount || isNaN(Number(fromAmount)) || Number(fromAmount) <= 0) {
      setToAmount('');
      return;
    }
    if (liveQuote?.toAmount) {
      setToAmount(liveQuote.toAmount);
    }
  }, [fromAmount, liveQuote]);

  // Calculate swap amounts
  const handleFromAmountChange = (val: string) => {
    setFromAmount(val);
    setSuccessTx(null);
    if (!val || isNaN(Number(val)) || Number(val) <= 0) {
      setToAmount('');
      return;
    }
    const q = calculateSwapQuote(
      fromToken,
      toToken,
      val,
      livePrices,
      normalizeNetworkId(fromToken.networkId || activeNetworkId),
      slippage
    );
    if (q) {
      setToAmount(q.toAmount);
    }
  };

  const handleFlipTokens = () => {
    NativeBridge.hapticFeedback('selection');
    const prevToAmount = toAmount;
    const temp = fromToken;
    setFromToken(toToken);
    setToToken(temp);
    setFromAmount(prevToAmount);
    setSuccessTx(null);
  };

  const handleSelectTokenCallback = (token: Token, pickedNetId?: NetworkId) => {
    const resolvedNet = normalizeNetworkId(pickedNetId || token.networkId || activeNetworkId);
    const normalizedToken = { ...token, networkId: resolvedNet };
    if (selectingFor === 'from') {
      setFromToken(normalizedToken);
      if (resolvedNet && resolvedNet !== activeNetworkId && activeNetworkId !== 'all') {
        switchNetwork(resolvedNet);
      }
    } else if (selectingFor === 'to') {
      setToToken(normalizedToken);
    }
    setSelectingFor(null);
    setFromAmount('');
    setToAmount('');
    setSuccessTx(null);
  };

  const handleTrade = async () => {
    if (settings.systemFeatures?.swapEnabled === false) {
      NativeBridge.hapticFeedback('warning');
      showToast({
        type: 'error',
        title: isId ? 'Fitur Ditutup' : 'Swap Disabled',
        message: isId
          ? 'Fitur Swap / Pertukaran Token dinonaktifkan sementara oleh developer.'
          : 'Token swap is temporarily disabled by developer.'
      });
      return;
    }

    if (!fromAmount || Number(fromAmount) <= 0) return;
    const currentFromBal = getTokenBalance(fromToken.symbol, fromToken.networkId);
    if (Number(fromAmount) > currentFromBal) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: isId ? 'Saldo Tidak Cukup' : 'Insufficient Funds',
        message: isId
          ? `Saldo ${fromToken.symbol} Anda (${currentFromBal}) tidak cukup untuk swap sebesar ${fromAmount} ${fromToken.symbol}.`
          : `Your ${fromToken.symbol} balance (${currentFromBal}) is insufficient for swapping ${fromAmount} ${fromToken.symbol}.`
      });
      return;
    }

    setLoading(true);
    setSuccessTx(null);
    setSwapStep(1);
    setSwapStepText(isId ? '1/4 Memeriksa Likuiditas On-Chain & Jalur AMM...' : '1/4 Checking On-Chain Liquidity & AMM Route...');
    NativeBridge.hapticFeedback('medium');

    const stepTimer1 = setTimeout(() => {
      setSwapStep(2);
      setSwapStepText(isId ? '2/4 Menyiapkan & Menandatangani Transaksi Swap...' : '2/4 Preparing & Signing Swap Transaction...');
    }, 600);

    const stepTimer2 = setTimeout(() => {
      setSwapStep(3);
      setSwapStepText(isId ? '3/4 Menyiarkan Transaksi ke Jaringan Blockchain...' : '3/4 Broadcasting Transaction to Blockchain...');
    }, 1300);

    try {
      const txRes = await swapTokens(fromToken, toToken, fromAmount, toAmount);
      const hashStr = typeof txRes === 'string' ? txRes : (txRes as any)?.hash || '';
      const resolvedFromNet = normalizeNetworkId(fromToken.networkId || activeNetworkId);
      const resolvedExplorer = (txRes as any)?.explorerUrl || getExplorerTxUrl(resolvedFromNet, hashStr);

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      setSwapStep(4);
      setSwapStepText(isId ? '4/4 Swap Sukses! Saldo Berhasil Diperbarui.' : '4/4 Swap Confirmed! Balances Updated.');

      setSuccessTx({
        hash: hashStr,
        explorerUrl: resolvedExplorer,
        networkName: fromNetDef.name
      });
      setFromAmount('');
      setToAmount('');

      // Refresh token local balances immediately
      const newFromBal = getWalletTokenBalance(fromToken.symbol, fromToken.networkId, activeAccount?.address);
      const newToBal = getWalletTokenBalance(toToken.symbol, toToken.networkId, activeAccount?.address);

      const fromKey = `${fromToken.networkId || 'any'}_${fromToken.symbol.toUpperCase()}`;
      const toKey = `${toToken.networkId || 'any'}_${toToken.symbol.toUpperCase()}`;
      lastKnownBalancesRef.current[fromKey] = newFromBal;
      lastKnownBalancesRef.current[toKey] = newToBal;

      setFromToken(prev => ({ ...prev, balance: String(newFromBal) }));
      setToToken(prev => ({ ...prev, balance: String(newToBal) }));

      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });

      // Keep confirmation screen visible briefly so user has clear success feedback
      await new Promise(r => setTimeout(r, 1200));
    } catch (e: any) {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      NativeBridge.hapticFeedback('error');
    } finally {
      setLoading(false);
      setSwapStep(1);
    }
  };

  // Resilient memory cache so token balance NEVER disappears or flashes 0 during RPC latency
  const lastKnownBalancesRef = useRef<Record<string, number>>({});

  // Helper to read genuine token balance for any symbol and network with anti-flicker protection
  const getTokenBalance = useCallback((symbol: string, networkId: string): number => {
    const key = `${networkId || 'any'}_${(symbol || '').toUpperCase()}`;
    const freshBal = getWalletTokenBalance(symbol, networkId, activeAccount?.address);
    if (freshBal > 0) {
      lastKnownBalancesRef.current[key] = freshBal;
      return freshBal;
    }
    // If fresh balance momentarily returns 0 during async RPC resolution, return last known non-zero balance
    if (lastKnownBalancesRef.current[key] !== undefined && lastKnownBalancesRef.current[key] > 0) {
      return lastKnownBalancesRef.current[key];
    }
    return freshBal || 0;
  }, [getWalletTokenBalance, activeAccount?.address]);

  // --- LIQUIDITY HANDLERS ---
  const handleOpenAddLiquidity = (pool: LiquidityPool) => {
    NativeBridge.hapticFeedback('light');
    setSelectedPoolForAdd(pool);
    setAddAmountA('');
    setAddAmountB('');
  };

  const handleAddAmountAChange = (val: string) => {
    setAddAmountA(val);
    if (!selectedPoolForAdd || !val || isNaN(Number(val))) {
      setAddAmountB('');
      return;
    }
    const numA = parseFloat(val);
    const pool = selectedPoolForAdd;
    const ratio = parseFloat(pool.tokenB.reserve) / parseFloat(pool.tokenA.reserve);
    setAddAmountB((numA * ratio).toFixed(6));
  };

  const handleExecuteAddLiquidity = async () => {
    if (!selectedPoolForAdd || !addAmountA || !addAmountB) return;
    if (!activeAccount) {
      showToast({
        type: 'error',
        title: isId ? 'Dompet Belum Siap' : 'Wallet Not Ready',
        message: isId ? 'Silakan buka kunci dompet Anda terlebih dahulu.' : 'Please unlock your wallet first.'
      });
      return;
    }

    setIsAddingLiquidity(true);
    NativeBridge.hapticFeedback('medium');

    try {
      const res = await addLiquidity(selectedPoolForAdd, addAmountA, addAmountB);
      if (res.success) {
        if (res.allPools && res.allPools.length > 0) {
          setPools(res.allPools);
          saveLocalPools(res.allPools);
        }
        if (res.userPositions) {
          const filtered = res.userPositions.filter((p: any) => p.userAddress.toLowerCase() === activeAccount.address.toLowerCase());
          setUserPositions(filtered);
          saveLocalUserPositions(res.userPositions);
        }
        setSelectedPoolForAdd(null);
        setAddAmountA('');
        setAddAmountB('');
      }
    } catch (e: any) {
      // Toast already handled inside addLiquidity
    } finally {
      setIsAddingLiquidity(false);
    }
  };

  const handleExecuteRemoveLiquidity = async () => {
    if (!selectedPoolForRemove || !activeAccount) return;
    setIsRemovingLiquidity(true);
    NativeBridge.hapticFeedback('medium');

    try {
      const res = await removeLiquidity(selectedPoolForRemove, removePercent);
      if (res.success) {
        if (res.userPositions) {
          const filtered = res.userPositions.filter((p: any) => p.userAddress.toLowerCase() === activeAccount.address.toLowerCase());
          setUserPositions(filtered);
          saveLocalUserPositions(res.userPositions);
        }
        if (res.allPools && res.allPools.length > 0) {
          setPools(res.allPools);
          saveLocalPools(res.allPools);
        }
        setSelectedPoolForRemove(null);
      }
    } catch (e: any) {
      // Toast handled inside removeLiquidity
    } finally {
      setIsRemovingLiquidity(false);
    }
  };

  const allNetsMap = getAllNetworks();
  const normFromNet = normalizeNetworkId(fromToken.networkId || 'ethereum');
  const normToNet = normalizeNetworkId(toToken.networkId || 'base-mainnet');
  const normActiveNet = normalizeNetworkId(activeNetworkId === 'all' ? normFromNet : activeNetworkId);
  const fromNetDef = allNetsMap[normFromNet] || SUPPORTED_NETWORKS[normFromNet] || SUPPORTED_NETWORKS['ethereum'];
  const toNetDef = allNetsMap[normToNet] || SUPPORTED_NETWORKS[normToNet] || SUPPORTED_NETWORKS['base-mainnet'];
  const currentNetwork = allNetsMap[normActiveNet] || SUPPORTED_NETWORKS[normActiveNet] || SUPPORTED_NETWORKS['base-mainnet'];
  const hasAmount = Number(fromAmount) > 0;

  return (
    <div className="w-full max-w-md mx-auto space-y-4 pb-20 select-none transition-all duration-300 animate-fade-in">
      {/* Top Header & Mode Navigation */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1 p-1 bg-[#161c24] border border-[#212835] rounded-2xl overflow-x-auto no-scrollbar">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('swap');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'swap'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>{t('tradeSwap')}</span>
          </button>
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('liquidity');
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'liquidity'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            <span>{t('liquidityPools')}</span>
          </button>
        </div>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            setShowCreateTokenModal(true);
          }}
          className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-[#00f0ff]/10 to-[#00d182]/10 hover:from-[#00f0ff]/20 hover:to-[#00d182]/20 border border-[#00f0ff]/30 text-[#00f0ff] rounded-2xl text-xs font-extrabold transition-all"
        >
          <Coins className="w-3.5 h-3.5" />
          <span>{t('createToken')}</span>
        </button>
      </div>

      {activeTab === 'swap' ? (
        /* --- SWAP TAB --- */
        <div className="space-y-3">
          {/* Sub Header for Swap Settings & Developer Revenue Gateway */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-400">{isId ? 'Tukar Aset Multi-Chain' : 'Multi-Chain Asset Swap'}</span>
            <div className="flex items-center gap-1.5">
              {isAuthorizedDeveloperWallet(activeAccount?.address, settings.protocolFee?.feeRecipientAddress) && (!settings.hideDeveloperMode || settings.developerMode) && (
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('medium');
                    setShowOwnerAuthModal(true);
                  }}
                  className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-[#00f0ff] px-2 py-1.5 rounded-xl bg-[#161c24] border border-[#212835] transition-colors"
                  title="BaseRocky Protocol Revenue"
                >
                  <Lock className="w-3 h-3 text-[#00f0ff]" />
                  <span className="font-mono text-emerald-400 font-bold">${totalRevenueEarnedUsd.toFixed(2)}</span>
                </button>
              )}

              {/* Price Chart Toggle */}
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setShowChart(!showChart);
                  if (!showChart) setShowMetadata(false);
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  showChart
                    ? 'bg-[#00f0ff] text-black border-[#00f0ff] shadow-sm'
                    : 'bg-[#161c24] border-[#212835] text-slate-400 hover:text-white'
                }`}
                title={isId ? 'Lihat Grafik Harga Token' : 'View Token Price Chart'}
              >
                <LineChartIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isId ? 'Grafik' : 'Chart'}</span>
              </button>

              {/* Pro Terminal Shortcut */}
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setActiveTab('pro');
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#00f0ff]/30 bg-[#00f0ff]/10 hover:bg-[#00f0ff]/20 text-[#00f0ff] text-xs font-bold transition-all shadow-sm"
                title={isId ? 'Buka Smart Chart & Order Nyata Pro' : 'Open Pro Smart Chart & Orderbook Terminal'}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isId ? 'Smart Order' : 'Pro Order'}</span>
              </button>

              {/* Metadata Info Toggle */}
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setShowMetadata(!showMetadata);
                  if (!showMetadata) setShowChart(false);
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  showMetadata
                    ? 'bg-[#00f0ff] text-black border-[#00f0ff] shadow-sm'
                    : 'bg-[#161c24] border-[#212835] text-slate-400 hover:text-white'
                }`}
                title={isId ? 'Lihat Metadata & Spesifikasi Token' : 'View Token Metadata & Specs'}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Info</span>
              </button>

              {/* Smart Token Auto-Detector Toggle */}
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setShowSmartDetector(!showSmartDetector);
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  showSmartDetector
                    ? 'bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] text-black border-[#00f0ff] shadow-sm font-extrabold'
                    : 'bg-[#161c24] border-[#212835] text-cyan-400 hover:text-white'
                }`}
                title={isId ? 'Deteksi Cerdas Token & Jaringan' : 'Smart Auto-Detect Any Token & Network'}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isId ? 'Auto-Detect' : 'Auto-Detect'}</span>
              </button>

              {/* Language Toggle ID / EN */}
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  toggleLanguage();
                }}
                className="px-2 py-1 rounded-xl bg-[#161c24] border border-[#212835] text-slate-300 hover:text-white text-xs font-bold font-mono transition-colors"
                title={isId ? 'Ganti ke Bahasa Inggris' : 'Switch to English'}
              >
                {isId ? 'ID' : 'EN'}
              </button>

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setShowSettings(!showSettings);
                }}
                className={`p-1.5 rounded-xl border transition-colors ${
                  showSettings
                    ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-[#00f0ff]'
                    : 'bg-[#161c24] border-[#212835] text-slate-400 hover:text-white'
                }`}
                title={isId ? 'Pengaturan Slippage' : 'Slippage Settings'}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Smart Token & Network Auto-Detector Drawer */}
          {showSmartDetector && (
            <div className="p-3.5 rounded-2xl bg-[#0f1722] border border-cyan-500/40 space-y-3 animate-fade-in shadow-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#00f0ff]" />
                  <span className="text-xs font-bold text-white">
                    {isId ? 'Deteksi Cerdas Token & Jaringan Otomatis' : 'Smart Auto-Detect Any Coin/Token & Network'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSmartDetector(false)}
                  className="p-1 rounded-lg text-neutral-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative">
                <input
                  type="text"
                  value={smartImportQuery}
                  onChange={e => setSmartImportQuery(e.target.value)}
                  placeholder={isId ? 'Tempel Contract Address (0x... / Solana) atau Simbol (misal: DARK, ROBINHOOD, PEPE)...' : 'Paste Contract Address (0x... / Solana) or Symbol (e.g. DARK, ROBINHOOD, PEPE)...'}
                  className="w-full bg-[#161c24] border border-[#2b3749] rounded-xl py-2 pl-3 pr-8 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                  autoFocus
                />
                {isSmartDetecting && (
                  <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2" />
                )}
              </div>

              {smartDetectedResults.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                  {smartDetectedResults.map((dt, idx) => (
                    <div
                      key={`detected_trade_${dt.address}_${dt.networkId}_${idx}`}
                      className="p-2 rounded-xl bg-[#141d2b] border border-neutral-800 flex items-center justify-between hover:border-cyan-500/50 transition-all"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <SmartTokenLogo
                          symbol={dt.symbol}
                          name={dt.name}
                          address={dt.address}
                          networkId={dt.networkId}
                          logoUrl={dt.logoUrl}
                          size="sm"
                          showNetworkBadge={true}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-white truncate">${dt.symbol}</span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                              {dt.networkName}
                            </span>
                            {dt.liquidityUsd > 0 && (
                              <span className="text-[9px] text-emerald-400 font-mono">
                                Liq: ${Math.round(dt.liquidityUsd).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-neutral-400 truncate max-w-xs">
                            {dt.name} • {dt.address.slice(0, 6)}...{dt.address.slice(-4)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <button
                          type="button"
                          onClick={async () => {
                            NativeBridge.hapticFeedback('medium');
                            const added = await addCustomToken(
                              dt.address,
                              dt.symbol,
                              dt.decimals,
                              dt.name,
                              dt.networkId,
                              dt.logoUrl
                            );
                            setToToken({
                              ...added,
                              priceUsd: dt.priceUsd > 0 ? dt.priceUsd : added.priceUsd,
                              change24h: dt.change24h,
                              isCustom: true
                            } as Token);
                            setShowSmartDetector(false);
                            setSmartImportQuery('');
                            setSmartDetectedResults([]);
                            showToast({
                              type: 'success',
                              title: isId ? 'Token Diimpor!' : 'Token Imported!',
                              message: `$${dt.symbol} (${dt.networkName}) siap diswap on-chain.`
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs flex items-center gap-1 transition-all"
                        >
                          <Plus className="w-3 h-3 stroke-[3]" />
                          <span>{isId ? 'Pasang ke Swap' : 'Set as Receive'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Interactive Price Chart Drawer */}
          {showChart && (
            <div className="space-y-2 animate-fade-in">
              <div className="flex items-center justify-between px-1 flex-wrap gap-2">
                <span className="text-[11px] font-bold text-slate-400">{isId ? 'Pilih Aset Grafik:' : 'Select Chart Asset:'}</span>
                <div className="flex items-center gap-2">
                  <div className="flex bg-[#161c24] p-0.5 rounded-xl border border-[#212835]">
                    <button
                      onClick={() => {
                        NativeBridge.hapticFeedback('selection');
                        setSelectedChartTarget('from');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                        selectedChartTarget === 'from'
                          ? 'bg-[#00f0ff] text-black'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {fromToken.symbol}
                    </button>
                    <button
                      onClick={() => {
                        NativeBridge.hapticFeedback('selection');
                        setSelectedChartTarget('to');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                        selectedChartTarget === 'to'
                          ? 'bg-[#00f0ff] text-black'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {toToken.symbol}
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      NativeBridge.hapticFeedback('medium');
                      setActiveTab('pro');
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 text-[11px] font-bold transition-all"
                  >
                    <Sparkles className="w-3 h-3 text-purple-400" />
                    <span>{isId ? 'Buka Terminal Pro' : 'Open Pro Terminal'}</span>
                  </button>
                </div>
              </div>

              {(() => {
                const targetTok = selectedChartTarget === 'from' ? fromToken : toToken;
                const isCustomTok = Boolean((targetTok as any)?.isCustom) && (targetTok.priceUsd || 0) > 0;
                const pInfo = isCustomTok
                  ? { priceUsd: targetTok.priceUsd, change24h: targetTok.change24h || 0.0 }
                  : (livePrices[targetTok.symbol] || {
                      priceUsd: targetTok.priceUsd || 1.0,
                      change24h: targetTok.change24h || 0.0
                    });
                return (
                  <PriceChart
                    key={`trade-${targetTok.symbol}-${targetTok.address || ''}-${targetTok.networkId || ''}`}
                    marketType="spot"
                    symbol={targetTok.symbol}
                    currentPrice={pInfo.priceUsd}
                    change24h={pInfo.change24h}
                    height={230}
                    showControls={true}
                    showIndicators={true}
                    contractAddress={targetTok.address}
                    networkId={targetTok.networkId}
                    isPumpToken={false}
                  />
                );
              })()}
            </div>
          )}

          {/* Token Metadata Drawer */}
          {showMetadata && (
            <div className="space-y-2 animate-fade-in">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold text-slate-400">{isId ? 'Pilih Aset Metadata:' : 'Select Metadata Asset:'}</span>
                <div className="flex bg-[#161c24] p-0.5 rounded-xl border border-[#212835]">
                  <button
                    onClick={() => {
                      NativeBridge.hapticFeedback('selection');
                      setSelectedChartTarget('from');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                      selectedChartTarget === 'from'
                        ? 'bg-[#00f0ff] text-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {fromToken.symbol}
                  </button>
                  <button
                    onClick={() => {
                      NativeBridge.hapticFeedback('selection');
                      setSelectedChartTarget('to');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                      selectedChartTarget === 'to'
                        ? 'bg-[#00f0ff] text-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {toToken.symbol}
                  </button>
                </div>
              </div>

              {(() => {
                const targetTok = selectedChartTarget === 'from' ? fromToken : toToken;
                const isCustomTok = Boolean(targetTok.isCustom) && (targetTok.priceUsd || 0) > 0;
                const pInfo = isCustomTok
                  ? { priceUsd: targetTok.priceUsd, change24h: targetTok.change24h || 0.0 }
                  : (livePrices[targetTok.symbol] || {
                      priceUsd: targetTok.priceUsd || 1.0,
                      change24h: targetTok.change24h || 0.0
                    });
                return (
                  <TokenMetadataCard
                    symbol={targetTok.symbol}
                    networkId={targetTok.networkId}
                    customMetadata={{
                      name: targetTok.name,
                      contractAddress: targetTok.address,
                      decimals: targetTok.decimals
                    }}
                    currentPriceUsd={pInfo.priceUsd}
                  />
                );
              })()}
            </div>
          )}

          {/* Slippage Settings Panel */}
          {showSettings && (
            <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl space-y-2 animate-fade-in text-xs">
              <div className="flex justify-between items-center text-slate-300 font-medium">
                <span>{t('slippageTolerance')}</span>
                <span className="font-bold text-[#00f0ff]">{slippage}%</span>
              </div>
              <div className="flex gap-2">
                {[0.1, 0.5, 1.0, 3.0].map(s => (
                  <button
                    key={s}
                    onClick={() => {
                      NativeBridge.hapticFeedback('selection');
                      setSlippage(s);
                    }}
                    className={`flex-1 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                      slippage === s
                        ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                        : 'bg-[#0d1117] text-slate-400 border-[#212835] hover:text-white'
                    }`}
                  >
                    {s}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Cross-Chain Routing Badge */}
          {isCrossChain && (
            <div className="p-2.5 bg-gradient-to-r from-[#00f0ff]/10 to-indigo-500/10 border border-[#00f0ff]/30 rounded-2xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#00f0ff]" />
                <span className="text-slate-300 font-medium">{t('crossChainBridgeSwap')}</span>
              </div>
              <span className="text-[11px] font-bold text-[#00f0ff] bg-[#00f0ff]/10 px-2 py-0.5 rounded-md">
                {fromNetDef.shortName} → {toNetDef.shortName}
              </span>
            </div>
          )}

          {/* FROM CARD */}
          {(() => {
            const currentBal = getTokenBalance(fromToken.symbol, fromToken.networkId);
            const isInsufficientBalance = hasAmount && Number(fromAmount) > currentBal;

            return (
              <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3">
                <div className="flex justify-between text-xs text-slate-400 font-medium">
                  <span>{t('pay')}</span>
                  <span>
                    {t('balance')}: <strong className="text-white font-mono">{currentBal.toLocaleString('en-US', { maximumFractionDigits: 8 })} {fromToken.symbol}</strong>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <input
                    type="number"
                    placeholder="0.0"
                    value={fromAmount}
                    onChange={e => handleFromAmountChange(e.target.value)}
                    className="w-full bg-transparent text-2xl font-black text-white placeholder:text-slate-600 focus:outline-none font-mono"
                  />

                  <button
                    onClick={() => {
                      NativeBridge.hapticFeedback('selection');
                      setSelectingFor('from');
                    }}
                    className="flex items-center gap-2 px-3 py-2 bg-[#0d1117] hover:bg-[#1a2332] border border-[#212835] rounded-2xl transition-colors cursor-pointer shrink-0"
                  >
                    <SmartTokenLogo
                      symbol={fromToken.symbol}
                      address={fromToken.address}
                      networkId={fromToken.networkId}
                      logoUrl={fromToken.logoUrl}
                      size="sm"
                      showNetworkBadge={true}
                    />
                    <div className="text-left">
                      <div className="font-extrabold text-white text-xs">{fromToken.symbol}</div>
                      <div className="text-[10px] text-slate-500">{fromNetDef.shortName}</div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  </button>
                </div>

                {isInsufficientBalance && (
                  <div className="text-[11px] text-rose-400 font-semibold pt-0.5">
                    ⚠️ {isId ? `Saldo ${fromToken.symbol} tidak cukup (Tersedia: ${currentBal})` : `Insufficient ${fromToken.symbol} balance (Available: ${currentBal})`}
                  </div>
                )}

                <div className="flex justify-between items-center text-xs text-slate-500 pt-1">
                  <span>≈ ${(Number(fromAmount || 0) * ((fromToken.isCustom && (fromToken.priceUsd || 0) > 0) ? fromToken.priceUsd : (livePrices[fromToken.symbol]?.priceUsd || fromToken.priceUsd || 1))).toFixed(2)}</span>
                  <div className="flex gap-1.5">
                    {[0.25, 0.5, 0.75, 1.0].map(fraction => (
                      <button
                        key={fraction}
                        onClick={() => {
                          NativeBridge.hapticFeedback('selection');
                          let targetAmt: number;
                          if (fraction === 1.0 && fromToken.isNative) {
                            // Reserve small gas buffer for native tokens across all chains
                            const nId = normalizeNetworkId(fromToken.networkId);
                            const gasBuffer =
                              nId === 'ethereum' ? 0.001 :
                              nId === 'bsc' ? 0.0003 :
                              nId === 'solana' ? 0.002 :
                              nId === 'avalanche' ? 0.002 :
                              nId === 'polygon' ? 0.02 :
                              nId === 'fantom' ? 0.02 :
                              0.00001;
                            targetAmt = Math.max(0, currentBal > gasBuffer ? currentBal - gasBuffer : currentBal * 0.85);
                          } else {
                            targetAmt = currentBal * fraction;
                          }
                          handleFromAmountChange(targetAmt > 0 ? (targetAmt < 0.001 ? targetAmt.toFixed(6) : targetAmt.toFixed(4)) : '0');
                        }}
                        className="px-2 py-0.5 bg-[#0d1117] hover:bg-[#1c2430] border border-[#212835] rounded-lg text-[10px] text-slate-300 font-semibold transition-colors"
                      >
                        {fraction === 1.0 ? 'MAX' : `${fraction * 100}%`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* FLIP BUTTON */}
          <div className="flex justify-center -my-2 relative z-10">
            <button
              onClick={handleFlipTokens}
              className="p-2.5 bg-[#1c2430] hover:bg-[#253040] border-2 border-[#0d1117] rounded-2xl text-[#00f0ff] shadow-lg transition-transform active:scale-90 cursor-pointer"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>

          {/* TO CARD */}
          <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3">
            <div className="flex justify-between text-xs text-slate-400 font-medium">
              <span>{t('receiveEstimated')}</span>
              <span>
                {t('balance')}: <strong className="text-white font-mono">{getTokenBalance(toToken.symbol, toToken.networkId).toLocaleString('en-US', { maximumFractionDigits: 8 })} {toToken.symbol}</strong>
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <input
                type="text"
                readOnly
                placeholder="0.0"
                value={toAmount}
                className="w-full bg-transparent text-2xl font-black text-[#00f0ff] placeholder:text-slate-600 focus:outline-none font-mono"
              />

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('selection');
                  setSelectingFor('to');
                }}
                className="flex items-center gap-2 px-3 py-2 bg-[#0d1117] hover:bg-[#1a2332] border border-[#212835] rounded-2xl transition-colors cursor-pointer shrink-0"
              >
                    <SmartTokenLogo
                      symbol={toToken.symbol}
                      address={toToken.address}
                      networkId={toToken.networkId}
                      logoUrl={toToken.logoUrl}
                      size="sm"
                      showNetworkBadge={true}
                    />
                <div className="text-left">
                  <div className="font-extrabold text-white text-xs">{toToken.symbol}</div>
                  <div className="text-[10px] text-slate-500">{toNetDef.shortName}</div>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="text-xs text-slate-500 pt-1">
              ≈ ${(Number(toAmount || 0) * ((toToken.isCustom && (toToken.priceUsd || 0) > 0) ? toToken.priceUsd : (livePrices[toToken.symbol]?.priceUsd || toToken.priceUsd || 1))).toFixed(2)}
            </div>
          </div>

          {/* TRADE DETAILS SUMMARY (Multi-Chain DEX Router Quote) */}
          {hasAmount && (
            <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>{t('exchangeRate')}:</span>
                <span className="font-mono text-white">
                  1 {fromToken.symbol} ≈ {(liveQuote?.rate || ((((fromToken.isCustom && (fromToken.priceUsd || 0) > 0) ? fromToken.priceUsd : (livePrices[fromToken.symbol]?.priceUsd || fromToken.priceUsd || 1))) / (((toToken.isCustom && (toToken.priceUsd || 0) > 0) ? toToken.priceUsd : (livePrices[toToken.symbol]?.priceUsd || toToken.priceUsd || 1))))).toFixed(6)} {toToken.symbol}
                </span>
              </div>
              {liveQuote && (
                <>
                  <div className="flex justify-between text-slate-400">
                    <span>Router DEX:</span>
                    <span className="font-semibold text-[#00f0ff] truncate max-w-[210px]" title={liveQuote.routerAddress}>
                      {liveQuote.dexName}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>{isId ? 'Jalur Rute:' : 'Route Path:'}</span>
                    <span className="font-mono text-slate-200 text-[11px] truncate max-w-[220px]">
                      {liveQuote.route.join(' → ')}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>{isId ? `Min. Diterima (${slippage}%):` : `Min. Received (${slippage}%):`}</span>
                    <span className="font-mono text-white">
                      {liveQuote.minimumReceived} {toToken.symbol}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>{isId ? 'Dampak Harga / Gas:' : 'Price Impact / Gas:'}</span>
                    <span className="font-mono text-slate-300">
                      {liveQuote.priceImpact}% • ~${liveQuote.estimatedGasUsd.toFixed(3)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-slate-400">
                <span>{t('protocolFee')} ({(liveQuote ? liveQuote.feePercent : (isCrossChain ? 0.35 : 0.30)).toFixed(2)}%):</span>
                <span className="font-mono text-emerald-400 font-semibold">
                  ≈ ${(liveQuote ? liveQuote.feeUsd : (Number(fromAmount) * (livePrices[fromToken.symbol]?.priceUsd || fromToken.priceUsd || 1) * (isCrossChain ? 0.0035 : 0.0030))).toFixed(4)} USD
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>{t('developerTreasury')}:</span>
                <span className="font-mono text-slate-300 text-[10px]">
                  {settings.protocolFee?.feeRecipientAddress?.slice(0, 8)}...{settings.protocolFee?.feeRecipientAddress?.slice(-6)}
                </span>
              </div>
            </div>
          )}

          {successTx && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-emerald-400 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>{t('swapTxSuccessOnChain')}</span>
              </div>
              <a
                href={successTx.explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#00f0ff] hover:underline font-mono"
              >
                <span>{t('viewOnExplorer')} ({successTx.networkName})</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Primary Action Button */}
          {(() => {
            const currentBal = getTokenBalance(fromToken.symbol, fromToken.networkId);
            const isInsufficientBalance = hasAmount && Number(fromAmount) > currentBal;

            return (
              <button
                disabled={loading || !hasAmount || isInsufficientBalance}
                onClick={handleTrade}
                className={`w-full py-4 font-extrabold text-base rounded-full shadow-lg transition-all text-center flex items-center justify-center gap-2 ${
                  loading
                    ? 'bg-[#153b40] text-slate-400 cursor-wait'
                    : isInsufficientBalance
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30 cursor-not-allowed'
                    : hasAmount
                    ? 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black shadow-[#00f0ff]/20 active:scale-[0.98] cursor-pointer'
                    : 'bg-[#153b40] text-[#2c757c] cursor-not-allowed'
                }`}
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>{t('processingSwap')}</span>
                  </>
                ) : isInsufficientBalance ? (
                  <span>{isId ? `Saldo ${fromToken.symbol} Tidak Cukup` : `Insufficient ${fromToken.symbol} Balance`}</span>
                ) : !hasAmount ? (
                  <span>{t('enterAmount')}</span>
                ) : (
                  <span>{isId ? `Tukar ${fromToken.symbol} → ${toToken.symbol}` : `Swap ${fromToken.symbol} → ${toToken.symbol}`}</span>
                )}
              </button>
            );
          })()}
        </div>
      ) : activeTab === 'pro' ? (
        <SmartTradingTerminal
          initialToken={toToken}
          onClose={() => setActiveTab('swap')}
          onOpenDeposit={onOpenDeposit}
        />
      ) : (
        /* --- LIQUIDITY POOLS TAB --- */
        <div className="space-y-4">
          {/* Pools Overview Header */}
          <div className="p-4 bg-gradient-to-tr from-[#161c24] to-[#1c2430] border border-[#212835] rounded-3xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/20 text-[#00f0ff] flex items-center justify-center">
                  <Droplets className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white">{t('liquidityPools')}</h3>
                  <p className="text-[10px] text-slate-400">{t('lpYieldDescription')}</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                0.30% Fee Yield
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="p-2.5 bg-[#0d1117] rounded-2xl border border-[#212835]">
                <div className="text-[10px] text-slate-500">{t('tvl')}</div>
                <div className="font-extrabold text-white font-mono text-sm pt-0.5">
                  ${pools.reduce((acc, p) => acc + p.totalLiquidityUsd, 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>
              <div className="p-2.5 bg-[#0d1117] rounded-2xl border border-[#212835]">
                <div className="text-[10px] text-slate-500">{t('dexVolume24h')}</div>
                <div className="font-extrabold text-emerald-400 font-mono text-sm pt-0.5">
                  ${pools.reduce((acc, p) => acc + p.volume24hUsd, 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
              </div>
            </div>

            {/* Create Liquidity Pool Callout & Action */}
            <div className="p-3.5 bg-gradient-to-r from-[#00f0ff]/10 via-[#0c1826] to-[#00ffa3]/10 border border-[#00f0ff]/30 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
              <div className="space-y-0.5">
                <div className="text-xs font-black text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
                  <span>{isId ? 'Buat Pool Likuiditas untuk Token Anda' : 'Create Liquidity Pool for Your Token'}</span>
                  <span className="px-1.5 py-0.2 bg-[#00f0ff]/20 text-[#00f0ff] rounded text-[9px] font-mono font-bold">DEX AMM</span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {isId
                    ? 'Pengguna global dapat menambahkan likuiditas pada token buatan sendiri & mengaktifkan trading swap on-chain.'
                    : 'Global users can supply liquidity to custom tokens & enable on-chain swap trading.'}
                </p>
              </div>

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setPreselectedPoolToken(null);
                  setShowCreatePoolModal(true);
                }}
                className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-[#00f0ff] to-[#00ffa3] hover:from-[#00d8e6] hover:to-[#00e693] text-black font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-[#00f0ff]/20 transition-all active:scale-95 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isId ? 'Buat Pool Baru' : 'Create New Pool'}</span>
              </button>
            </div>
          </div>

          {/* User's Active LP Positions */}
          {userPositions.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-300 px-1 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{t('myLpPositions')} ({userPositions.length})</span>
              </h4>

              {userPositions.map(pos => (
                <div key={pos.id} className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl space-y-2.5">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        <CryptoIcon symbol={pos.tokenASymbol} size="sm" />
                        <CryptoIcon symbol={pos.tokenBSymbol} size="sm" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-white">{pos.pairName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{pos.lpTokenBalance} LP ({pos.sharePercent}% Pool)</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-extrabold text-[#00f0ff] font-mono">${pos.valueUsd.toFixed(2)}</div>
                      <div className="text-[10px] text-emerald-400 font-semibold">+{pos.accruedFeesUsd.toFixed(2)} {isId ? 'Imbal Hasil' : 'Yield'}</div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => {
                        const pool = pools.find(p => p.id === pos.poolId);
                        if (pool) handleOpenAddLiquidity(pool);
                      }}
                      className="flex-1 py-1.5 bg-[#0d1117] hover:bg-[#1a2332] border border-[#212835] rounded-xl text-[11px] font-bold text-white transition-all flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3 h-3 text-[#00f0ff]" />
                      <span>{t('add')}</span>
                    </button>
                    <button
                      onClick={() => {
                        NativeBridge.hapticFeedback('selection');
                        setSelectedPoolForRemove(pos);
                      }}
                      className="flex-1 py-1.5 bg-[#ff3b69]/10 hover:bg-[#ff3b69]/20 border border-[#ff3b69]/30 rounded-xl text-[11px] font-bold text-[#ff3b69] transition-all flex items-center justify-center gap-1"
                    >
                      <Minus className="w-3 h-3" />
                      <span>{t('removeLiquidity')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* All Available Liquidity Pools */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-xs font-bold text-slate-300">{t('allLiquidityPools')}</h4>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setPreselectedPoolToken(null);
                  setShowCreatePoolModal(true);
                }}
                className="text-xs text-[#00f0ff] hover:underline font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{isId ? 'Buat Pool' : 'Create Pool'}</span>
              </button>
            </div>

            {pools.map(pool => (
              <div
                key={pool.id}
                className="p-3.5 bg-[#161c24] hover:bg-[#1a2332] border border-[#212835] rounded-2xl transition-all space-y-2.5"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2.5">
                    <div className="flex -space-x-2">
                      <CryptoIcon symbol={pool.tokenA.symbol} size="sm" />
                      <CryptoIcon symbol={pool.tokenB.symbol} size="sm" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <span>{pool.pairName}</span>
                        <span className="text-[9px] px-1.5 py-0.2 bg-[#0d1117] text-slate-400 rounded-md border border-[#212835]">
                          {SUPPORTED_NETWORKS[pool.networkId]?.shortName || 'Multi'}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {isId ? 'Cadangan:' : 'Reserves:'} {pool.tokenA.reserve} {pool.tokenA.symbol} / {pool.tokenB.reserve} {pool.tokenB.symbol}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-extrabold text-emerald-400 font-mono">{pool.feeApyPercent}% APY</div>
                    <div className="text-[10px] text-slate-500 font-mono">TVL ${pool.totalLiquidityUsd.toLocaleString()}</div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-1 border-t border-[#212835]/50">
                  <span className="text-[10px] text-slate-400 font-mono">24h Vol: ${pool.volume24hUsd.toLocaleString()}</span>
                  <button
                    onClick={() => handleOpenAddLiquidity(pool)}
                    className="px-3 py-1.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold rounded-xl text-xs flex items-center gap-1 transition-all"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{t('addLiquidity')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ADD LIQUIDITY MODAL */}
      {selectedPoolForAdd && (() => {
        const balA = getTokenBalance(selectedPoolForAdd.tokenA.symbol, selectedPoolForAdd.networkId);
        const balB = getTokenBalance(selectedPoolForAdd.tokenB.symbol, selectedPoolForAdd.networkId);
        const numA = parseFloat(addAmountA) || 0;
        const numB = parseFloat(addAmountB) || 0;
        const isInsufficientA = numA > balA;
        const isInsufficientB = numB > balB;
        const isDisabled = isAddingLiquidity || numA <= 0 || numB <= 0 || isInsufficientA || isInsufficientB;

        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#161c24] border border-[#212835] rounded-3xl p-5 space-y-4 animate-scale-up">
              <div className="flex justify-between items-center border-b border-[#212835] pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    <CryptoIcon symbol={selectedPoolForAdd.tokenA.symbol} size="sm" />
                    <CryptoIcon symbol={selectedPoolForAdd.tokenB.symbol} size="sm" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-white">{isId ? `Tambah Likuiditas ${selectedPoolForAdd.pairName}` : `Add Liquidity ${selectedPoolForAdd.pairName}`}</h3>
                    <p className="text-[10px] text-emerald-400 font-semibold">{selectedPoolForAdd.feeApyPercent}% APY Yield ({SUPPORTED_NETWORKS[selectedPoolForAdd.networkId]?.name || 'On-Chain'})</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedPoolForAdd(null)}
                  className="p-1 text-slate-400 hover:text-white rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                {/* Token A Input */}
                <div className="p-3 bg-[#0d1117] rounded-2xl border border-[#212835] space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>{isId ? 'Setor' : 'Deposit'} {selectedPoolForAdd.tokenA.symbol}</span>
                    <div className="flex items-center gap-2">
                      <span className={`font-mono ${isInsufficientA ? 'text-rose-400 font-bold' : 'text-slate-300'}`}>
                        {t('balance')}: {balA.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddAmountAChange((balA * 0.5).toFixed(4))}
                        className="px-1.5 py-0.5 bg-[#161c24] hover:bg-[#212835] text-[#00f0ff] rounded text-[10px] font-bold"
                      >
                        50%
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddAmountAChange(balA.toString())}
                        className="px-1.5 py-0.5 bg-[#00f0ff]/20 hover:bg-[#00f0ff]/30 text-[#00f0ff] rounded text-[10px] font-bold"
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    placeholder="0.0"
                    value={addAmountA}
                    onChange={e => handleAddAmountAChange(e.target.value)}
                    className="w-full bg-transparent text-lg font-bold text-white focus:outline-none font-mono"
                  />
                  {isInsufficientA && (
                    <div className="text-[11px] text-rose-400 font-semibold pt-1">
                      ⚠️ {isId ? `Saldo ${selectedPoolForAdd.tokenA.symbol} tidak mencukupi` : `Insufficient ${selectedPoolForAdd.tokenA.symbol} balance`}
                    </div>
                  )}
                </div>

                {/* Token B Input */}
                <div className="p-3 bg-[#0d1117] rounded-2xl border border-[#212835] space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>{isId ? 'Setor' : 'Deposit'} {selectedPoolForAdd.tokenB.symbol} ({isId ? 'Rasio Otomatis' : 'Auto Ratio'})</span>
                    <span className={`font-mono ${isInsufficientB ? 'text-rose-400 font-bold' : 'text-slate-300'}`}>
                      {t('balance')}: {balB.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                    </span>
                  </div>
                  <input
                    type="number"
                    placeholder="0.0"
                    readOnly
                    value={addAmountB}
                    className="w-full bg-transparent text-lg font-bold text-[#00f0ff] focus:outline-none font-mono"
                  />
                  {isInsufficientB && (
                    <div className="text-[11px] text-rose-400 font-semibold pt-1">
                      ⚠️ {isId ? `Saldo ${selectedPoolForAdd.tokenB.symbol} tidak mencukupi untuk rasio pool ini` : `Insufficient ${selectedPoolForAdd.tokenB.symbol} balance for pool ratio`}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3 bg-[#0d1117] rounded-2xl border border-[#212835] text-[11px] text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>{t('protocolFee')}:</span>
                  <span className="text-slate-300 font-mono">0.30% {isId ? 'ke LP Provider' : 'to LP Providers'}</span>
                </div>
                <div className="flex justify-between">
                  <span>{isId ? 'Dampak Saldo:' : 'Balance Impact:'}</span>
                  <span className="text-emerald-400 font-mono">{isId ? 'Diproses & terpotong langsung dari wallet' : 'Directly deducted from wallet'}</span>
                </div>
              </div>

              <button
                disabled={isDisabled}
                onClick={handleExecuteAddLiquidity}
                className={`w-full py-3.5 font-extrabold text-sm rounded-2xl text-center flex items-center justify-center gap-2 transition-all ${
                  !isDisabled
                    ? 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black shadow-lg shadow-[#00f0ff]/20'
                    : 'bg-[#153b40] text-[#2c757c] cursor-not-allowed'
                }`}
              >
                {isAddingLiquidity ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isId ? 'Mencetak LP Tokens On-Chain...' : 'Minting On-Chain LP Tokens...'}</span>
                  </>
                ) : isInsufficientA ? (
                  <span>{isId ? `Saldo ${selectedPoolForAdd.tokenA.symbol} Tidak Cukup` : `Insufficient ${selectedPoolForAdd.tokenA.symbol} Balance`}</span>
                ) : isInsufficientB ? (
                  <span>{isId ? `Saldo ${selectedPoolForAdd.tokenB.symbol} Tidak Cukup` : `Insufficient ${selectedPoolForAdd.tokenB.symbol} Balance`}</span>
                ) : (
                  <span>{isId ? 'Konfirmasi Deposit Likuiditas On-Chain' : 'Confirm On-Chain Liquidity Deposit'}</span>
                )}
              </button>
            </div>
          </div>
        );
      })()}

      {/* REMOVE LIQUIDITY MODAL */}
      {selectedPoolForRemove && (() => {
        const estReturnA = (parseFloat(selectedPoolForRemove.pooledTokenA || '0') * (removePercent / 100)).toFixed(4);
        const estReturnB = (parseFloat(selectedPoolForRemove.pooledTokenB || '0') * (removePercent / 100)).toFixed(4);
        const estLpBurned = (parseFloat(selectedPoolForRemove.lpTokenBalance || '0') * (removePercent / 100)).toFixed(4);

        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#161c24] border border-[#212835] rounded-3xl p-5 space-y-4 animate-scale-up">
              <div className="flex justify-between items-center border-b border-[#212835] pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-white">{isId ? `Tarik Likuiditas ${selectedPoolForRemove.pairName}` : `Remove Liquidity ${selectedPoolForRemove.pairName}`}</h3>
                  <p className="text-[10px] text-slate-400">{isId ? 'Membakar LP tokens dan mengembalikan saldo koin ke wallet' : 'Burns LP tokens and returns coins to your wallet'}</p>
                </div>
                <button
                  onClick={() => setSelectedPoolForRemove(null)}
                  className="p-1 text-slate-400 hover:text-white rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 bg-[#0d1117] rounded-2xl border border-[#212835] text-center space-y-2">
                <div className="text-2xl font-black text-[#00f0ff] font-mono">{removePercent}%</div>
                <div className="flex gap-2 justify-center">
                  {[25, 50, 75, 100].map(p => (
                    <button
                      key={p}
                      onClick={() => setRemovePercent(p)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold border transition-all ${
                        removePercent === p
                          ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                          : 'bg-[#161c24] text-slate-400 border-[#212835]'
                      }`}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-[#0d1117] rounded-2xl border border-[#212835] text-xs space-y-2">
                <div className="text-slate-400 font-bold">{isId ? 'Estimasi Pengembalian ke Dompet:' : 'Estimated Return to Wallet:'}</div>
                <div className="flex justify-between items-center text-white font-mono">
                  <span>{selectedPoolForRemove.tokenASymbol}</span>
                  <span className="text-emerald-400 font-bold">+{estReturnA} {selectedPoolForRemove.tokenASymbol}</span>
                </div>
                <div className="flex justify-between items-center text-white font-mono">
                  <span>{selectedPoolForRemove.tokenBSymbol}</span>
                  <span className="text-emerald-400 font-bold">+{estReturnB} {selectedPoolForRemove.tokenBSymbol}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400 text-[11px] pt-1 border-t border-[#212835]">
                  <span>{isId ? 'LP Dibakar:' : 'LP Burned:'}</span>
                  <span className="font-mono">{estLpBurned} LP</span>
                </div>
              </div>

              <button
                disabled={isRemovingLiquidity}
                onClick={handleExecuteRemoveLiquidity}
                className="w-full py-3.5 bg-[#ff3b69] hover:bg-[#ff2054] text-white font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#ff3b69]/20"
              >
                {isRemovingLiquidity ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isId ? 'Menarik Likuiditas On-Chain...' : 'Removing On-Chain Liquidity...'}</span>
                  </>
                ) : (
                  <span>{isId ? `Tarik ${removePercent}% Likuiditas (+${estReturnA} ${selectedPoolForRemove.tokenASymbol})` : `Remove ${removePercent}% Liquidity (+${estReturnA} ${selectedPoolForRemove.tokenASymbol})`}</span>
                )}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Multi-Chain Token Selector Modal */}
      {selectingFor && (
        <TokenSelectModal
          title={selectingFor === 'from' ? (isId ? 'Pilih Token Pembayaran' : 'Select Payment Token') : (isId ? 'Pilih Token Diterima' : 'Select Receive Token')}
          selectedTokenSymbol={selectingFor === 'from' ? fromToken.symbol : toToken.symbol}
          onSelectToken={handleSelectTokenCallback}
          onClose={() => setSelectingFor(null)}
        />
      )}

      {/* Private Owner Verification Modal */}
      {showOwnerAuthModal && (
        <OwnerAuthModal
          onSuccess={() => {
            setShowOwnerAuthModal(false);
            setShowRevenueDashboard(true);
          }}
          onClose={() => setShowOwnerAuthModal(false)}
        />
      )}

      {/* Owner Revenue & Monetization Dashboard Modal */}
      {showRevenueDashboard && (
        <RevenueDashboardModal onClose={() => setShowRevenueDashboard(false)} />
      )}

      {/* Create Token Factory Modal */}
      {showCreateTokenModal && (
        <CreateTokenModal
          onClose={() => setShowCreateTokenModal(false)}
          onAddLiquidity={(token) => {
            setShowCreateTokenModal(false);
            setPreselectedPoolToken(token);
            setActiveTab('liquidity');
            setShowCreatePoolModal(true);
          }}
        />
      )}

      {/* Create Liquidity Pool Modal */}
      {showCreatePoolModal && (
        <CreatePoolModal
          isOpen={showCreatePoolModal}
          onClose={() => {
            setShowCreatePoolModal(false);
            setPreselectedPoolToken(null);
          }}
          preselectedToken={preselectedPoolToken}
          onPoolCreated={handlePoolCreated}
        />
      )}

      {/* Interactive On-Chain Swap Execution Loading Modal */}
      {loading && (
        <div className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in select-none">
          <div className="bg-[#0e131d] border border-cyan-500/40 rounded-3xl p-6 shadow-2xl max-w-sm w-full text-center space-y-5 relative overflow-hidden">
            {/* Top ambient glow */}
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-40 h-40 bg-cyan-500/20 rounded-full blur-3xl pointer-events-none" />

            {/* Glowing Spinner / Checkmark */}
            <div className="relative flex items-center justify-center pt-2">
              {swapStep === 4 ? (
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-emerald-400 animate-bounce">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
              ) : (
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20" />
                  <div className="absolute inset-0 rounded-full border-2 border-t-cyan-400 border-r-cyan-400 border-b-transparent border-l-transparent animate-spin" />
                  <div className="w-10 h-10 rounded-full bg-[#141b26] border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-inner">
                    <Zap className="w-5 h-5 animate-pulse" />
                  </div>
                </div>
              )}
            </div>

            {/* Title & Status Step */}
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-white">
                {swapStep === 4
                  ? (isId ? 'Swap Berhasil Dikonfirmasi!' : 'Swap Successfully Confirmed!')
                  : (isId ? 'Sedang Memproses Swap...' : 'Processing Token Swap...')}
              </h3>
              <p className="text-xs font-semibold text-cyan-400 min-h-[18px]">
                {swapStepText}
              </p>
            </div>

            {/* Token Exchange Visualizer Card */}
            <div className="p-3.5 bg-[#141b26] border border-[#212835] rounded-2xl flex items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-2.5 min-w-0">
                <SmartTokenLogo
                  symbol={fromToken.symbol}
                  address={fromToken.address}
                  networkId={fromToken.networkId}
                  logoUrl={fromToken.logoUrl}
                  size={32}
                  showNetworkBadge={true}
                />
                <div className="truncate">
                  <span className="text-[10px] text-slate-400 block">{isId ? 'Bayar' : 'Pay'}</span>
                  <span className="text-xs font-mono font-bold text-white block truncate">
                    {fromAmount || '0'} {fromToken.symbol}
                  </span>
                </div>
              </div>

              <div className="w-7 h-7 rounded-full bg-[#1c2432] border border-[#2c384a] flex items-center justify-center text-slate-300 shrink-0">
                ➔
              </div>

              <div className="flex items-center gap-2.5 min-w-0 text-right">
                <div className="truncate flex-1">
                  <span className="text-[10px] text-slate-400 block">{isId ? 'Terima' : 'Receive'}</span>
                  <span className="text-xs font-mono font-bold text-emerald-400 block truncate">
                    ~{toAmount || '0'} {toToken.symbol}
                  </span>
                </div>
                <SmartTokenLogo
                  symbol={toToken.symbol}
                  address={toToken.address}
                  networkId={toToken.networkId}
                  logoUrl={toToken.logoUrl}
                  size={32}
                  showNetworkBadge={true}
                />
              </div>
            </div>

            {/* Step Progress Dots */}
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map(st => (
                  <div
                    key={st}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      swapStep >= st
                        ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 shadow-sm shadow-cyan-400/50'
                        : 'bg-neutral-800'
                    }`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>{isId ? 'Langkah' : 'Step'} {swapStep}/4</span>
                <span>{fromNetDef.name}</span>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 leading-relaxed">
              {isId
                ? 'Transaksi dieksekusi secara aman di blockchain. Mohon tunggu proses konfirmasi validator.'
                : 'Transaction is safely executing on-chain. Please wait for validator block confirmation.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
