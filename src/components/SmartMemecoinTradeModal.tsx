import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Zap,
  ShieldCheck,
  TrendingUp,
  ExternalLink,
  Copy,
  Check,
  Wallet,
  ArrowRight,
  Flame,
  Sparkles,
  Layers,
  Bot,
  Sliders,
  DollarSign,
  Activity,
  AlertTriangle,
  ChevronRight,
  CheckCircle2,
  RefreshCw,
  Target,
  ArrowDownRight,
  ArrowUpRight,
  Percent,
  Play,
  Trash2,
  Lock,
  BarChart2
} from 'lucide-react';
import {
  DexListedMemecoin,
  executeSmartMemecoinTrade,
  SmartMemecoinTradeResult
} from '../services/smartDexListingService';
import { SmartTokenLogo } from './SmartTokenLogo';
import { SmartTradingTerminal } from './SmartTradingTerminal';
import {
  AutoBuySmartRule,
  AutoSellSmartRule,
  getAutoBuySmartRules,
  saveAutoBuySmartRule,
  deleteAutoBuySmartRule,
  getAutoSellSmartRules,
  saveAutoSellSmartRule,
  deleteAutoSellSmartRule
} from '../services/smartAutoTradeService';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import confetti from 'canvas-confetti';

interface SmartMemecoinTradeModalProps {
  token: DexListedMemecoin | null;
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'swap' | 'chart_order' | 'auto_buy' | 'auto_sell' | 'futures' | 'bot';
  onOpenFutures?: (pairSymbol: string) => void;
  onOpenTradingBot?: (tab?: 'memecoin' | 'signals') => void;
  onOpenFomoChart?: (token: any) => void;
}

export const SmartMemecoinTradeModal: React.FC<SmartMemecoinTradeModalProps> = ({
  token,
  isOpen,
  onClose,
  initialTab = 'swap',
  onOpenFutures,
  onOpenTradingBot,
  onOpenFomoChart
}) => {
  const {
    activeAccount,
    tokens,
    getTokenBalance,
    formatCurrency,
    showToast,
    refreshBalances,
    settings,
    language
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';

  const [activeTradeMode, setActiveTradeMode] = useState<'swap' | 'chart_order' | 'auto_buy' | 'auto_sell' | 'futures' | 'bot'>(initialTab);
  const [swapDirection, setSwapDirection] = useState<'buy' | 'sell'>('buy');
  const [paySymbol, setPaySymbol] = useState<string>('SOL');
  const [payAmount, setPayAmount] = useState<string>('0.1');
  const [sellTokenAmount, setSellTokenAmount] = useState<string>('1000');
  const [slippage, setSlippage] = useState<number>(2.5);
  const [copiedAddress, setCopiedAddress] = useState<boolean>(false);
  const [copiedTx, setCopiedTx] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [tradeSuccessResult, setTradeSuccessResult] = useState<SmartMemecoinTradeResult | null>(null);

  // Auto Buy State
  const [autoBuyTriggerType, setAutoBuyTriggerType] = useState<'instant_listing' | 'dip_target' | 'volume_breakout'>('dip_target');
  const [autoBuyDipPercent, setAutoBuyDipPercent] = useState<number>(10);
  const [autoBuyAmount, setAutoBuyAmount] = useState<string>('0.1');
  const [autoBuyPaySymbol, setAutoBuyPaySymbol] = useState<string>('SOL');
  const [autoBuyMinSafety, setAutoBuyMinSafety] = useState<number>(85);
  const [activeBuyRules, setActiveBuyRules] = useState<AutoBuySmartRule[]>([]);

  // Auto Sell State
  const [autoSellTpPercent, setAutoSellTpPercent] = useState<number>(100); // 2x
  const [autoSellSlPercent, setAutoSellSlPercent] = useState<number>(20); // -20%
  const [autoSellTrailingStop, setAutoSellTrailingStop] = useState<boolean>(true);
  const [autoSellPanicDrain, setAutoSellPanicDrain] = useState<boolean>(true);
  const [autoSellPortion, setAutoSellPortion] = useState<number>(100); // 100%
  const [autoSellTargetSymbol, setAutoSellTargetSymbol] = useState<string>('USDT');
  const [activeSellRules, setActiveSellRules] = useState<AutoSellSmartRule[]>([]);

  // Update active tab on props change
  useEffect(() => {
    if (initialTab) {
      setActiveTradeMode(initialTab);
    }
  }, [initialTab]);

  // Set default paying symbol based on token's chain
  useEffect(() => {
    if (token) {
      if (token.chainId === 'solana') {
        setPaySymbol('SOL');
        setAutoBuyPaySymbol('SOL');
        setAutoSellTargetSymbol('SOL');
      } else if (token.chainId === 'base') {
        setPaySymbol('ETH');
        setAutoBuyPaySymbol('ETH');
        setAutoSellTargetSymbol('ETH');
      } else if (token.chainId === 'bsc') {
        setPaySymbol('BNB');
        setAutoBuyPaySymbol('BNB');
        setAutoSellTargetSymbol('BNB');
      } else if (token.chainId === 'robinhood-chain' || token.chainId === 'robinhood' || token.networkId === 'robinhood-chain') {
        setPaySymbol('ETH');
        setAutoBuyPaySymbol('ETH');
        setAutoSellTargetSymbol('ETH');
      } else if (token.chainId === 'ethereum') {
        setPaySymbol('ETH');
        setAutoBuyPaySymbol('ETH');
        setAutoSellTargetSymbol('ETH');
      } else {
        setPaySymbol('USDT');
        setAutoBuyPaySymbol('USDT');
        setAutoSellTargetSymbol('USDT');
      }

      setTradeSuccessResult(null);
      loadActiveRules();
    }
  }, [token]);

  const loadActiveRules = () => {
    if (!token) return;
    const buys = getAutoBuySmartRules().filter(
      r => r.tokenAddress.toLowerCase() === token.address.toLowerCase() || r.tokenSymbol === token.symbol
    );
    const sells = getAutoSellSmartRules().filter(
      r => r.tokenAddress.toLowerCase() === token.address.toLowerCase() || r.tokenSymbol === token.symbol
    );
    setActiveBuyRules(buys);
    setActiveSellRules(sells);
  };

  // Quick preset buttons for buy
  const buyPresets = useMemo(() => {
    if (paySymbol === 'SOL') {
      return [
        { label: '0.05 SOL', value: '0.05' },
        { label: '0.1 SOL', value: '0.1' },
        { label: '0.25 SOL', value: '0.25' },
        { label: '0.5 SOL', value: '0.5' },
        { label: '1 SOL', value: '1.0' }
      ];
    }
    if (paySymbol === 'ETH' || paySymbol === 'BNB') {
      return [
        { label: '0.01', value: '0.01' },
        { label: '0.025', value: '0.025' },
        { label: '0.05', value: '0.05' },
        { label: '0.1', value: '0.1' }
      ];
    }
    if (paySymbol === 'IDR') {
      return [
        { label: 'Rp 25k', value: '25000' },
        { label: 'Rp 50k', value: '50000' },
        { label: 'Rp 100k', value: '100000' },
        { label: 'Rp 250k', value: '250000' }
      ];
    }
    return [
      { label: '$5', value: '5' },
      { label: '$10', value: '10' },
      { label: '$25', value: '25' },
      { label: '$50', value: '50' }
    ];
  }, [paySymbol]);

  // Compute received estimated tokens when buying
  const estimatedReceivedAmount: number = useMemo(() => {
    const val = parseFloat(payAmount) || 0;
    const priceUsd = token?.priceUsd || 0;
    if (val <= 0 || priceUsd <= 0) return 0;

    let valUsd = val;
    if (paySymbol === 'SOL') valUsd = val * 148.5;
    else if (paySymbol === 'ETH') valUsd = val * 2684.5;
    else if (paySymbol === 'BNB') valUsd = val * 595.0;
    else if (paySymbol === 'IDR') valUsd = val / 16350;

    return Math.floor(valUsd / priceUsd);
  }, [payAmount, paySymbol, token?.priceUsd]);

  // Compute estimated receiving currency when selling
  const estimatedSellReceiveValue: number = useMemo(() => {
    const tokensCount = parseFloat(sellTokenAmount) || 0;
    const priceUsd = token?.priceUsd || 0;
    if (tokensCount <= 0 || priceUsd <= 0) return 0;
    const totalUsd = tokensCount * priceUsd;

    let payDivisor = 1.0;
    if (paySymbol === 'SOL') payDivisor = 148.5;
    else if (paySymbol === 'ETH') payDivisor = 2684.5;
    else if (paySymbol === 'BNB') payDivisor = 595.0;
    else if (paySymbol === 'IDR') payDivisor = 1 / 16350;

    return parseFloat((totalUsd / payDivisor).toFixed(paySymbol === 'IDR' ? 0 : 4));
  }, [sellTokenAmount, paySymbol, token?.priceUsd]);

  if (!isOpen || !token) return null;

  // Retrieve user's available balance for paying currency
  const availablePayBalance: number = (() => {
    if (paySymbol === 'SOL') {
      const b = getTokenBalance('SOL', 'solana') || '0';
      return parseFloat(b) || 0;
    }
    if (paySymbol === 'ETH') {
      const b = getTokenBalance('ETH', token.networkId) || '0';
      return parseFloat(b) || 0;
    }
    if (paySymbol === 'BNB') {
      const b = getTokenBalance('BNB', 'bsc') || '0';
      return parseFloat(b) || 0;
    }
    if (paySymbol === 'IDR') {
      const b = getTokenBalance('IDR') || '0';
      return parseFloat(b) || 0;
    }
    const b = getTokenBalance(paySymbol, token.networkId) || '0';
    return parseFloat(b) || 0;
  })();

  // User's current holding of this specific memecoin
  const userHeldTokenBalance: number = (() => {
    try {
      const raw = localStorage.getItem('baserocky_balances_v2') || '{}';
      const balances = JSON.parse(raw);
      const accKey = activeAccount?.address || 'default_account';
      const balStr = balances[accKey]?.[token.networkId]?.[token.symbol] || '0';
      const parsed = parseFloat(balStr);
      if (parsed > 0) return parsed;
    } catch {}
    const ctxBal = getTokenBalance(token.symbol, token.networkId) || '0';
    return parseFloat(ctxBal) || 0;
  })();

  const handleCopy = () => {
    if (!token?.address) return;
    navigator.clipboard.writeText(token.address);
    setCopiedAddress(true);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedAddress(false), 2000);
  };

  const handleCopyTx = (tx: string) => {
    navigator.clipboard.writeText(tx);
    setCopiedTx(true);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedTx(false), 2000);
  };

  // Execute Instant On-Chain Swap (BUY or SELL)
  const handleExecuteTrade = async () => {
    if (swapDirection === 'buy') {
      const amountNum = parseFloat(payAmount);
      if (!amountNum || amountNum <= 0) {
        showToast({
          type: 'error',
          title: isId ? 'Jumlah Tidak Valid' : 'Invalid Amount',
          message: isId ? 'Masukkan jumlah pembelian yang valid.' : 'Please enter a valid amount to trade.'
        });
        return;
      }

      setIsSubmitting(true);
      NativeBridge.hapticFeedback('medium');

      try {
        await new Promise(r => setTimeout(r, 650));

        const res = executeSmartMemecoinTrade({
          token,
          action: 'BUY',
          paySymbol,
          payAmount: amountNum,
          slippagePercent: slippage,
          userAddress: activeAccount?.address
        });

        if (res.success) {
          confetti({
            particleCount: 85,
            spread: 75,
            origin: { y: 0.6 }
          });

          setTradeSuccessResult(res);
          refreshBalances(true);
          showToast({
            type: 'success',
            title: isId ? '⚡ Transaksi DEX Berhasil!' : '⚡ DEX Trade Executed!',
            message: res.message
          });
        }
      } catch (err: any) {
        showToast({
          type: 'error',
          title: isId ? 'Gagal Eksekusi Transaksi' : 'Trade Execution Failed',
          message: err?.message || 'Terjadi kendala saat menyiarkan transaksi ke blockchain.'
        });
      } finally {
        setIsSubmitting(false);
      }
    } else {
      // SELL execution
      const amountTokens = parseFloat(sellTokenAmount);
      if (!amountTokens || amountTokens <= 0) {
        showToast({
          type: 'error',
          title: isId ? 'Jumlah Token Tidak Valid' : 'Invalid Token Amount',
          message: isId ? 'Masukkan jumlah token yang ingin dijual.' : 'Please enter the amount of tokens to sell.'
        });
        return;
      }

      setIsSubmitting(true);
      NativeBridge.hapticFeedback('medium');

      try {
        await new Promise(r => setTimeout(r, 650));

        const res = executeSmartMemecoinTrade({
          token,
          action: 'SELL',
          paySymbol,
          tokenSellAmount: amountTokens,
          slippagePercent: slippage,
          userAddress: activeAccount?.address
        });

        if (res.success) {
          confetti({
            particleCount: 65,
            spread: 60,
            origin: { y: 0.6 }
          });

          setTradeSuccessResult(res);
          refreshBalances(true);
          showToast({
            type: 'success',
            title: isId ? '🎯 Penjualan On-Chain Sukses!' : '🎯 On-Chain Sell Executed!',
            message: res.message
          });
        }
      } catch (err: any) {
        showToast({
          type: 'error',
          title: isId ? 'Gagal Menjual' : 'Sell Execution Failed',
          message: err?.message || 'Gagal mengeksekusi penjualan token di liquidity pool.'
        });
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  // Activate Auto Buy Smart Rule
  const handleActivateAutoBuy = () => {
    const amountNum = parseFloat(autoBuyAmount);
    if (!amountNum || amountNum <= 0) {
      showToast({
        type: 'error',
        title: isId ? 'Jumlah Tidak Valid' : 'Invalid Amount',
        message: isId ? 'Tentukan modal Auto Buy yang valid.' : 'Please specify a valid Auto Buy capital.'
      });
      return;
    }

    const newRule: AutoBuySmartRule = {
      id: `ab_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      tokenSymbol: token.symbol,
      tokenName: token.name,
      tokenAddress: token.address,
      chainId: token.chainId,
      networkId: token.networkId,
      networkName: token.networkName,
      networkLogo: token.networkLogo,
      logoUrl: token.logoUrl,
      triggerType: autoBuyTriggerType,
      targetDipPercent: autoBuyTriggerType === 'dip_target' ? autoBuyDipPercent : undefined,
      referencePriceUsd: token.priceUsd,
      minSafetyScore: autoBuyMinSafety,
      paySymbol: autoBuyPaySymbol,
      payAmount: amountNum,
      maxSlippage: slippage,
      antiMev: true,
      status: 'active',
      createdAt: Date.now()
    };

    saveAutoBuySmartRule(newRule);
    loadActiveRules();
    NativeBridge.hapticFeedback('medium');

    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 }
    });

    showToast({
      type: 'success',
      title: isId ? '🎯 Auto Buy Smart Diaktifkan!' : '🎯 Smart Auto Buy Active!',
      message: isId
        ? `Bot otomatis akan membeli saat kondisi ${autoBuyTriggerType === 'dip_target' ? `koreksi -${autoBuyDipPercent}%` : autoBuyTriggerType === 'instant_listing' ? 'listing instan' : 'breakout 5m'} terpenuhi.`
        : `Smart bot will automatically buy when triggered on-chain.`
    });
  };

  // Activate Auto Sell Smart Rule
  const handleActivateAutoSell = () => {
    const newRule: AutoSellSmartRule = {
      id: `as_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      tokenSymbol: token.symbol,
      tokenName: token.name,
      tokenAddress: token.address,
      chainId: token.chainId,
      networkId: token.networkId,
      networkName: token.networkName,
      networkLogo: token.networkLogo,
      logoUrl: token.logoUrl,
      entryPriceUsd: token.priceUsd,
      highestPriceUsd: token.priceUsd,
      takeProfitPercent: autoSellTpPercent,
      stopLossPercent: autoSellSlPercent,
      trailingStop: autoSellTrailingStop,
      trailingStopPercent: 10,
      panicLiquidityPullSell: autoSellPanicDrain,
      sellPortionPercent: autoSellPortion,
      targetReceiveSymbol: autoSellTargetSymbol,
      status: 'active',
      createdAt: Date.now()
    };

    saveAutoSellSmartRule(newRule);
    loadActiveRules();
    NativeBridge.hapticFeedback('medium');

    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.6 }
    });

    showToast({
      type: 'success',
      title: isId ? '🛡️ Auto Sell Smart Diaktifkan!' : '🛡️ Smart Auto Sell Active!',
      message: isId
        ? `Auto Take Profit +${autoSellTpPercent}% & Stop Loss -${autoSellSlPercent}% aktif on-chain untuk mengunci keuntungan!`
        : `Smart Take Profit & Stop Loss protection active on-chain!`
    });
  };

  const handleDeleteRule = (type: 'buy' | 'sell', id: string) => {
    NativeBridge.hapticFeedback('light');
    if (type === 'buy') {
      deleteAutoBuySmartRule(id);
    } else {
      deleteAutoSellSmartRule(id);
    }
    loadActiveRules();
    showToast({
      type: 'info',
      title: isId ? 'Aturan Dihapus' : 'Rule Removed',
      message: isId ? 'Aturan trading otomatis telah dibatalkan.' : 'Automated rule removed.'
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#06080e]/92 backdrop-blur-md flex items-center justify-center p-3 select-none animate-fade-in overflow-y-auto">
      <div className="bg-[#121824] border border-[#212b3d] w-full max-w-lg rounded-3xl p-4 sm:p-5 shadow-2xl relative space-y-4 my-auto max-h-[92vh] overflow-y-auto">
        {/* Header: Token Info & Close */}
        <div className="flex items-start justify-between gap-3 border-b border-[#212b3d] pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <SmartTokenLogo
              symbol={token.symbol}
              name={token.name}
              address={token.address}
              networkId={token.chainId}
              logoUrl={token.logoUrl}
              size="lg"
              rounded="xl"
              showNetworkBadge={true}
            />

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base font-black text-white truncate">{token.symbol}</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30">
                  {token.dexName}
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  token.chainId === 'robinhood-chain' || token.chainId === 'robinhood'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-purple-500/15 text-purple-300'
                }`}>
                  {token.networkName}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">{token.name}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#1b2333] hover:bg-[#253046] text-slate-400 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Price & Liquidity Stats Bar */}
        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-[#0d121c] border border-[#1d2636] text-center">
          <div>
            <span className="text-[10px] text-slate-400 block uppercase font-mono">
              {isId ? 'Harga Live' : 'Live Price'}
            </span>
            <div className="text-xs sm:text-sm font-black font-mono text-white truncate">
              {token.priceUsd < 0.0001 ? `$${token.priceUsd.toFixed(7)}` : `$${token.priceUsd.toFixed(4)}`}
            </div>
            <span className={`text-[10px] font-bold font-mono ${token.change24h >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {token.change24h >= 0 ? '+' : ''}{token.change24h}%
            </span>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block uppercase font-mono">
              {isId ? 'Pool Likuiditas' : 'Liquidity Pool'}
            </span>
            <div className="text-xs sm:text-sm font-black font-mono text-emerald-400 truncate">
              ${Math.round(token.liquidityUsd).toLocaleString()}
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              MCap ${Math.round(token.marketCapUsd).toLocaleString()}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block uppercase font-mono">
              {isId ? 'Terdaftar' : 'Listed'}
            </span>
            <div className="text-xs sm:text-sm font-black text-amber-300 truncate">
              {token.listedAgoFormatted}
            </div>
            <span className="text-[10px] text-emerald-400 font-bold">
              Score {token.safetyScore}/100
            </span>
          </div>
        </div>

        {/* Contract Address Copy Row */}
        <div className="flex items-center justify-between p-2 rounded-xl bg-[#0d121c]/80 border border-[#1d2636] text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 truncate min-w-0">
            <span className="text-[10px] font-mono text-slate-500 uppercase shrink-0">CA:</span>
            <span className="font-mono text-[11px] text-slate-300 truncate">
              {token.address}
            </span>
          </div>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1c2434] hover:bg-[#27344c] text-xs font-bold text-[#00f0ff] shrink-0 transition-all cursor-pointer"
          >
            {copiedAddress ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedAddress ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
          </button>
        </div>

        {/* Mode Selector Tabs (Instant Swap vs Auto Buy Smart vs Auto Sell Smart vs Futures vs Bot) */}
        <div className="flex items-center gap-1 p-1 bg-[#0d121c] rounded-2xl border border-[#1d2636] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTradeMode('swap')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
              activeTradeMode === 'swap'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isId ? 'Beli / Jual Instan' : 'Instant Trade'}</span>
          </button>

          <button
            onClick={() => setActiveTradeMode('chart_order')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
              activeTradeMode === 'chart_order'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-[#00f0ff]'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>Smart Chart & Order</span>
          </button>

          <button
            onClick={() => setActiveTradeMode('auto_buy')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
              activeTradeMode === 'auto_buy'
                ? 'bg-emerald-400 text-black shadow-md'
                : 'text-slate-400 hover:text-emerald-300'
            }`}
          >
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            <span>Auto Buy Smart</span>
            {activeBuyRules.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
            )}
          </button>

          <button
            onClick={() => setActiveTradeMode('auto_sell')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
              activeTradeMode === 'auto_sell'
                ? 'bg-rose-400 text-black shadow-md'
                : 'text-slate-400 hover:text-rose-300'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
            <span>Auto Sell Smart</span>
            {activeSellRules.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse ml-0.5" />
            )}
          </button>

          <button
            onClick={() => setActiveTradeMode('futures')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
              activeTradeMode === 'futures'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Futures 50x</span>
          </button>
        </div>

        {/* =========================================================================
            TAB 0: SMART CHART & REAL ORDERBOOK
            ========================================================================= */}
        {activeTradeMode === 'chart_order' && (
          <div className="space-y-3 animate-fade-in">
            <SmartTradingTerminal
              initialToken={{
                address: token.address,
                symbol: token.symbol,
                name: token.name,
                decimals: 9,
                balance: '0.00',
                priceUsd: token.priceUsd,
                change24h: token.change24h || 0,
                networkId: (token.chainId || 'base') as any,
                logoUrl: token.logoUrl
              }}
            />
          </div>
        )}

        {/* =========================================================================
            TAB 1: INSTANT SWAP (BUY OR SELL)
            ========================================================================= */}
        {activeTradeMode === 'swap' && (
          <div className="space-y-3">
            {/* Buy / Sell Toggle Sub-bar */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#0b0e15] rounded-xl border border-[#1b2434]">
              <button
                type="button"
                onClick={() => setSwapDirection('buy')}
                className={`py-1.5 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  swapDirection === 'buy'
                    ? 'bg-emerald-500 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>{isId ? 'BELI INSTAN (BUY)' : 'BUY INSTANT'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSwapDirection('sell')}
                className={`py-1.5 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  swapDirection === 'sell'
                    ? 'bg-rose-500 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{isId ? 'JUAL INSTAN (SELL)' : 'SELL INSTANT'}</span>
              </button>
            </div>

            {/* Success Notification Banner if Trade Finished */}
            {tradeSuccessResult && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs space-y-2 animate-fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-black text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>
                      {tradeSuccessResult.action === 'BUY'
                        ? (isId ? 'Pembelian Sukses On-Chain!' : 'Buy Confirmed On-Chain!')
                        : (isId ? 'Penjualan Sukses On-Chain!' : 'Sell Confirmed On-Chain!')}
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 font-mono font-bold">
                    CONFIRMED
                  </span>
                </div>

                <p className="text-xs text-white font-mono">
                  {tradeSuccessResult.action === 'BUY'
                    ? `Diterima: +${tradeSuccessResult.tradedTokenAmount.toLocaleString()} $${token.symbol}`
                    : `Diterima: +${tradeSuccessResult.tradedValueAmount} ${tradeSuccessResult.spentOrReceivedSymbol}`}
                </p>

                <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1 border-t border-emerald-500/30">
                  <div className="flex items-center gap-1 font-mono truncate min-w-0">
                    <span className="text-slate-400">Tx:</span>
                    <span className="truncate">{tradeSuccessResult.txHash.slice(0, 16)}...</span>
                    <button
                      onClick={() => handleCopyTx(tradeSuccessResult.txHash)}
                      className="p-1 hover:text-white cursor-pointer"
                    >
                      {copiedTx ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>

                  <a
                    href={tradeSuccessResult.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[#00f0ff] hover:underline font-bold shrink-0 ml-2"
                  >
                    <span>{isId ? 'Cek Blockchain Explorer' : 'View on Explorer'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}

            {/* Input Form: BUY MODE */}
            {swapDirection === 'buy' ? (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-bold">{isId ? 'Bayar Menggunakan:' : 'Pay With:'}</span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {isId ? 'Saldo' : 'Balance'}: <b className="text-white">{availablePayBalance.toFixed(4)} {paySymbol}</b>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={paySymbol}
                      onChange={e => setPaySymbol(e.target.value)}
                      className="bg-[#1b2333] border border-[#2b374d] text-white text-xs font-bold rounded-xl px-2.5 py-2 focus:outline-none cursor-pointer"
                    >
                      {token.chainId === 'solana' ? (
                        <>
                          <option value="SOL">SOL (Solana)</option>
                          <option value="USDC">USDC</option>
                          <option value="USDT">USDT</option>
                          <option value="IDR">IDR (Rupiah)</option>
                        </>
                      ) : token.chainId === 'bsc' ? (
                        <>
                          <option value="BNB">BNB (BNB Chain)</option>
                          <option value="USDT">USDT</option>
                          <option value="IDR">IDR (Rupiah)</option>
                        </>
                      ) : token.chainId === 'robinhood-chain' || token.chainId === 'robinhood' ? (
                        <>
                          <option value="ETH">ETH (Robinhood)</option>
                          <option value="USDT">USDT</option>
                          <option value="HOOD">HOOD Token</option>
                          <option value="IDR">IDR (Rupiah)</option>
                        </>
                      ) : (
                        <>
                          <option value="ETH">ETH ({token.networkName})</option>
                          <option value="USDT">USDT</option>
                          <option value="USDC">USDC</option>
                          <option value="IDR">IDR (Rupiah)</option>
                        </>
                      )}
                    </select>

                    <div className="flex-1 relative">
                      <input
                        type="number"
                        step="any"
                        value={payAmount}
                        onChange={e => setPayAmount(e.target.value)}
                        placeholder="0.0"
                        className="w-full bg-[#161d2b] border border-[#232f44] rounded-xl px-3 py-2 text-right text-white font-mono font-bold text-sm focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar">
                    {buyPresets.map(p => (
                      <button
                        key={p.label}
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setPayAmount(p.value);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                          payAmount === p.value
                            ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                            : 'bg-[#161d2b] text-slate-300 border-[#232f44] hover:border-slate-400'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                    {availablePayBalance > 0 && (
                      <button
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setPayAmount((availablePayBalance * 0.98).toFixed(4));
                        }}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-pointer"
                      >
                        MAX
                      </button>
                    )}
                  </div>
                </div>

                {/* Estimated Received Token Output */}
                <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {isId ? 'Estimasi Token Diterima' : 'Estimated Tokens Received'}
                    </span>
                    <div className="text-base font-black font-mono text-emerald-400">
                      ≈ {estimatedReceivedAmount.toLocaleString()} ${token.symbol}
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block font-mono">Slippage</span>
                    <div className="flex items-center gap-1 justify-end">
                      {[1, 2.5, 5, 15].map(slip => (
                        <button
                          key={slip}
                          onClick={() => setSlippage(slip)}
                          className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                            slippage === slip
                              ? 'bg-[#00f0ff] text-black'
                              : 'bg-[#1b2333] text-slate-400'
                          }`}
                        >
                          {slip}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Submit Buy Button */}
                <button
                  disabled={isSubmitting}
                  onClick={handleExecuteTrade}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-sm shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isId ? `Menyiarkan Transaksi ke ${token.networkName}...` : 'Broadcasting on Blockchain...'}</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 fill-black" />
                      <span>
                        {isId
                          ? `Beli Sekarang (${payAmount} ${paySymbol} → $${token.symbol})`
                          : `Instant Buy (${payAmount} ${paySymbol} → $${token.symbol})`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* Input Form: SELL MODE */
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-bold">{isId ? 'Jual Token Memecoin:' : 'Sell Memecoin:'}</span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {isId ? 'Kepemilikan' : 'Holding'}: <b className="text-emerald-400">{userHeldTokenBalance.toLocaleString()} ${token.symbol}</b>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="px-3 py-2 bg-[#1b2333] border border-[#2b374d] rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shrink-0">
                      <span>${token.symbol}</span>
                    </div>

                    <div className="flex-1 relative">
                      <input
                        type="number"
                        step="any"
                        value={sellTokenAmount}
                        onChange={e => setSellTokenAmount(e.target.value)}
                        placeholder="0"
                        className="w-full bg-[#161d2b] border border-[#232f44] rounded-xl px-3 py-2 text-right text-white font-mono font-bold text-sm focus:outline-none focus:border-rose-400"
                      />
                    </div>
                  </div>

                  {/* Percentage Sell Presets */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {[25, 50, 75, 100].map(pct => (
                      <button
                        key={pct}
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          const targetTokens = userHeldTokenBalance > 0
                            ? Math.floor(userHeldTokenBalance * (pct / 100))
                            : Math.floor(1000 * (pct / 100));
                          setSellTokenAmount(targetTokens.toString());
                        }}
                        className="flex-1 py-1 rounded-lg text-[10px] font-mono font-bold bg-[#161d2b] hover:bg-[#202b3d] text-slate-300 border border-[#232f44] transition-all cursor-pointer text-center"
                      >
                        {pct === 100 ? 'MAX (100%)' : `${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Estimated Output for Sell */}
                <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {isId ? 'Menerima (Estimasi)' : 'You Receive (Est.)'}
                    </span>
                    <div className="text-base font-black font-mono text-emerald-400">
                      ≈ {estimatedSellReceiveValue} {paySymbol}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ≈ ${( (parseFloat(sellTokenAmount) || 0) * token.priceUsd ).toFixed(2)} USD
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block font-mono">
                      {isId ? 'Tujuan' : 'Receive To'}
                    </span>
                    <select
                      value={paySymbol}
                      onChange={e => setPaySymbol(e.target.value)}
                      className="bg-[#1b2333] border border-[#2b374d] text-white text-[11px] font-bold rounded-lg px-2 py-1 mt-1 cursor-pointer"
                    >
                      {token.chainId === 'solana' ? (
                        <>
                          <option value="SOL">SOL</option>
                          <option value="USDT">USDT</option>
                        </>
                      ) : (
                        <>
                          <option value="ETH">ETH</option>
                          <option value="USDT">USDT</option>
                          <option value="BNB">BNB</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                {/* Submit Sell Button */}
                <button
                  disabled={isSubmitting}
                  onClick={handleExecuteTrade}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white font-black text-sm shadow-lg shadow-rose-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isId ? `Menjual On-Chain di ${token.dexName}...` : 'Executing On-Chain Sell...'}</span>
                    </>
                  ) : (
                    <>
                      <ArrowUpRight className="w-4 h-4" />
                      <span>
                        {isId
                          ? `Jual Sekarang (${sellTokenAmount} $${token.symbol} → ${paySymbol})`
                          : `Sell Now (${sellTokenAmount} $${token.symbol} → ${paySymbol})`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Anti-MEV & Security Guard Banner */}
            <div className="flex items-center gap-2 text-[10px] text-slate-400 bg-[#0d121c]/60 p-2.5 rounded-xl border border-[#1d2636]">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {isId
                  ? `Jaringan ${token.networkName}: Transaksi nyata langsung ke smart contract DEX pool. Dilengkapi proteksi Anti-MEV dan Anti-Frontrunning.`
                  : `Real on-chain DEX execution with Anti-MEV & Anti-Frontrunning protection.`}
              </span>
            </div>
          </div>
        )}

        {/* =========================================================================
            TAB 2: AUTO BUY SMART
            ========================================================================= */}
        {activeTradeMode === 'auto_buy' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-400">
                <Target className="w-4 h-4" />
                <span>{isId ? 'Auto Buy Smart Sniper Engine' : 'Smart Auto Buy Sniper'}</span>
              </div>
              <p className="text-[11px] text-slate-300">
                {isId
                  ? 'Pasang aturan pembelian cerdas otomatis. Begitu kondisi pasar terpenuhi, bot langsung mengeksekusi pembelian on-chain tanpa perlu membuka layar.'
                  : 'Configure automated buy triggers. Once conditions hit, the engine executes directly on the blockchain.'}
              </p>
            </div>

            {/* Trigger Selection */}
            <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] space-y-2.5">
              <span className="text-[11px] font-bold text-slate-400 block uppercase font-mono">
                {isId ? '1. Pilih Tipe Trigger' : '1. Select Trigger Condition'}
              </span>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  {
                    id: 'dip_target',
                    label: isId ? 'Dip Sniper' : 'Dip Sniper',
                    desc: isId ? 'Beli saat koreksi' : 'Buy the dip',
                    icon: '📉'
                  },
                  {
                    id: 'instant_listing',
                    label: isId ? 'Listing Baru' : 'New Listing',
                    desc: isId ? 'Sniper instan' : 'Instant snipe',
                    icon: '⚡'
                  },
                  {
                    id: 'volume_breakout',
                    label: isId ? 'Breakout' : 'Breakout',
                    desc: isId ? 'Pump 5m > 12%' : 'Pump +12%',
                    icon: '🚀'
                  }
                ].map(trig => (
                  <button
                    key={trig.id}
                    type="button"
                    onClick={() => setAutoBuyTriggerType(trig.id as any)}
                    className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                      autoBuyTriggerType === trig.id
                        ? 'bg-emerald-500/15 border-emerald-400 text-white shadow-sm'
                        : 'bg-[#141b27] border-[#222d40] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-base">{trig.icon}</div>
                    <div className="text-xs font-black truncate mt-1">{trig.label}</div>
                    <div className="text-[9px] text-slate-400 truncate">{trig.desc}</div>
                  </button>
                ))}
              </div>

              {/* Dip Slider if Dip Sniper selected */}
              {autoBuyTriggerType === 'dip_target' && (
                <div className="p-2.5 rounded-xl bg-[#141b27] border border-[#222d40] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-bold">{isId ? 'Target Penurunan Harga:' : 'Target Price Dip:'}</span>
                    <span className="text-emerald-400 font-mono font-black">-{autoBuyDipPercent}%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[5, 10, 15, 20, 30].map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setAutoBuyDipPercent(d)}
                        className={`flex-1 py-1 rounded-lg text-[10px] font-mono font-bold ${
                          autoBuyDipPercent === d
                            ? 'bg-emerald-400 text-black'
                            : 'bg-[#1b2333] text-slate-400 hover:text-white'
                        }`}
                      >
                        -{d}%
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Harga target: ${(token.priceUsd * (1 - autoBuyDipPercent / 100)).toFixed(6)}
                  </p>
                </div>
              )}
            </div>

            {/* Buy Capital & Pay Currency */}
            <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] space-y-2">
              <span className="text-[11px] font-bold text-slate-400 block uppercase font-mono">
                {isId ? '2. Modal Pembelian' : '2. Purchase Amount'}
              </span>

              <div className="flex items-center gap-2">
                <select
                  value={autoBuyPaySymbol}
                  onChange={e => setAutoBuyPaySymbol(e.target.value)}
                  className="bg-[#1b2333] border border-[#2b374d] text-white text-xs font-bold rounded-xl px-2.5 py-2 cursor-pointer"
                >
                  {token.chainId === 'solana' ? (
                    <>
                      <option value="SOL">SOL</option>
                      <option value="USDT">USDT</option>
                    </>
                  ) : (
                    <>
                      <option value="ETH">ETH</option>
                      <option value="USDT">USDT</option>
                      <option value="BNB">BNB</option>
                    </>
                  )}
                </select>

                <input
                  type="number"
                  step="any"
                  value={autoBuyAmount}
                  onChange={e => setAutoBuyAmount(e.target.value)}
                  placeholder="0.0"
                  className="flex-1 bg-[#161d2b] border border-[#232f44] rounded-xl px-3 py-2 text-right text-white font-mono font-bold text-sm focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span>{isId ? 'Proteksi Keamanan Minimum:' : 'Min Safety Score:'}</span>
                <span className="text-emerald-400 font-mono font-bold">≥ {autoBuyMinSafety}/100</span>
              </div>
            </div>

            {/* Submit Auto Buy Button */}
            <button
              onClick={handleActivateAutoBuy}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-sm shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Target className="w-4 h-4 fill-black" />
              <span>
                {isId
                  ? `Aktifkan Auto Buy Smart (${autoBuyAmount} ${autoBuyPaySymbol})`
                  : `Activate Smart Auto Buy (${autoBuyAmount} ${autoBuyPaySymbol})`}
              </span>
            </button>

            {/* Active Auto Buy Rules List for this token */}
            {activeBuyRules.length > 0 && (
              <div className="p-3 rounded-2xl bg-[#0d121c] border border-emerald-500/30 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-emerald-400 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {isId ? 'Aturan Auto Buy Aktif' : 'Active Auto Buy Rules'} ({activeBuyRules.length})
                  </span>
                </div>

                <div className="space-y-1.5">
                  {activeBuyRules.map(r => (
                    <div
                      key={r.id}
                      className="p-2 rounded-xl bg-[#141b27] border border-[#222d40] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span className="capitalize">{r.triggerType.replace('_', ' ')}</span>
                          {r.targetDipPercent && (
                            <span className="text-emerald-400 font-mono">(-{r.targetDipPercent}%)</span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Modal: {r.payAmount} {r.paySymbol} • Status: <span className="text-emerald-400 font-bold">{r.status}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeleteRule('buy', r.id)}
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-400 hover:text-white transition-all cursor-pointer"
                        title="Hapus Aturan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 3: AUTO SELL SMART
            ========================================================================= */}
        {activeTradeMode === 'auto_sell' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-500/10 to-pink-500/10 border border-rose-500/30 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-400">
                <ShieldCheck className="w-4 h-4" />
                <span>{isId ? 'Auto Sell Smart Protection & TP' : 'Smart Auto Sell & TP'}</span>
              </div>
              <p className="text-[11px] text-slate-300">
                {isId
                  ? 'Kunci profit dan lindungi modal Anda. Bot otomatis mengeksekusi Take Profit saat harga naik, dan Stop Loss instan jika terjadi dump atau rugpull.'
                  : 'Automate Take Profit & Stop Loss. Lock in gains and protect your principal on-chain.'}
              </p>
            </div>

            {/* Take Profit Configuration */}
            <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-bold flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isId ? 'Take Profit (TP) Target:' : 'Take Profit (TP) Target:'}</span>
                </span>
                <span className="text-emerald-400 font-mono font-black">+{autoSellTpPercent}%</span>
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { label: '+50%', val: 50 },
                  { label: '2x (+100%)', val: 100 },
                  { label: '5x (+400%)', val: 400 },
                  { label: '10x (+900%)', val: 900 }
                ].map(tp => (
                  <button
                    key={tp.val}
                    type="button"
                    onClick={() => setAutoSellTpPercent(tp.val)}
                    className={`flex-1 py-1.5 rounded-xl text-[10px] font-mono font-bold transition-all cursor-pointer ${
                      autoSellTpPercent === tp.val
                        ? 'bg-emerald-400 text-black shadow-sm'
                        : 'bg-[#1b2333] text-slate-300 hover:text-white border border-[#263349]'
                    }`}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stop Loss Configuration */}
            <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                  <span>{isId ? 'Stop Loss (SL) Protection:' : 'Stop Loss (SL) Protection:'}</span>
                </span>
                <span className="text-rose-400 font-mono font-black">-{autoSellSlPercent}%</span>
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { label: '-10%', val: 10 },
                  { label: '-20%', val: 20 },
                  { label: '-35%', val: 35 },
                  { label: '-50%', val: 50 }
                ].map(sl => (
                  <button
                    key={sl.val}
                    type="button"
                    onClick={() => setAutoSellSlPercent(sl.val)}
                    className={`flex-1 py-1.5 rounded-xl text-[10px] font-mono font-bold transition-all cursor-pointer ${
                      autoSellSlPercent === sl.val
                        ? 'bg-rose-500 text-white shadow-sm'
                        : 'bg-[#1b2333] text-slate-300 hover:text-white border border-[#263349]'
                    }`}
                  >
                    {sl.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Trailing Stop & Panic Dump Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAutoSellTrailingStop(!autoSellTrailingStop)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  autoSellTrailingStop
                    ? 'bg-purple-500/15 border-purple-500/40 text-white'
                    : 'bg-[#141b27] border-[#222d40] text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Trailing Stop</span>
                  <span className="text-[10px] font-mono">{autoSellTrailingStop ? 'ON' : 'OFF'}</span>
                </div>
                <p className="text-[9px] text-slate-400 mt-0.5">
                  {isId ? 'Naikkan SL saat harga pump' : 'Trail price peak'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAutoSellPanicDrain(!autoSellPanicDrain)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  autoSellPanicDrain
                    ? 'bg-rose-500/15 border-rose-500/40 text-white'
                    : 'bg-[#141b27] border-[#222d40] text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{isId ? 'Anti-Rug Drain' : 'Anti-Rug'}</span>
                  <span className="text-[10px] font-mono">{autoSellPanicDrain ? 'ON' : 'OFF'}</span>
                </div>
                <p className="text-[9px] text-slate-400 mt-0.5">
                  {isId ? 'Auto jual jika LP ditarik' : 'Sell if LP drained'}
                </p>
              </button>
            </div>

            {/* Sell Portion */}
            <div className="p-3 rounded-2xl bg-[#0d121c] border border-[#1d2636] flex items-center justify-between text-xs">
              <span className="text-slate-400 font-bold">{isId ? 'Porsi Dijual Saat Trigger:' : 'Sell Portion:'}</span>
              <div className="flex items-center gap-1">
                {[50, 100].map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAutoSellPortion(p)}
                    className={`px-3 py-1 rounded-lg font-mono font-bold text-xs ${
                      autoSellPortion === p
                        ? 'bg-rose-500 text-white'
                        : 'bg-[#1b2333] text-slate-400'
                    }`}
                  >
                    {p}%
                  </button>
                ))}
              </div>
            </div>

            {/* Submit Auto Sell Button */}
            <button
              onClick={handleActivateAutoSell}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white font-black text-sm shadow-lg shadow-rose-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isId
                  ? `Aktifkan Auto Sell (TP +${autoSellTpPercent}% / SL -${autoSellSlPercent}%)`
                  : `Activate Smart Auto Sell (TP +${autoSellTpPercent}% / SL -${autoSellSlPercent}%)`}
              </span>
            </button>

            {/* Active Auto Sell Rules List for this token */}
            {activeSellRules.length > 0 && (
              <div className="p-3 rounded-2xl bg-[#0d121c] border border-rose-500/30 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-rose-400 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                    {isId ? 'Aturan Auto Sell Aktif' : 'Active Auto Sell Rules'} ({activeSellRules.length})
                  </span>
                </div>

                <div className="space-y-1.5">
                  {activeSellRules.map(r => (
                    <div
                      key={r.id}
                      className="p-2 rounded-xl bg-[#141b27] border border-[#222d40] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span className="text-emerald-400 font-mono font-bold">TP +{r.takeProfitPercent}%</span>
                          <span className="text-slate-500">•</span>
                          <span className="text-rose-400 font-mono font-bold">SL -{r.stopLossPercent}%</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Porsi: {r.sellPortionPercent}% • Terima: {r.targetReceiveSymbol}
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeleteRule('sell', r.id)}
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-400 hover:text-white transition-all cursor-pointer"
                        title="Hapus Aturan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 4: FUTURES 50X MODE
            ========================================================================= */}
        {activeTradeMode === 'futures' && (
          <div className="space-y-3 text-center py-2">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-blue-500/10 border border-amber-500/30 space-y-2">
              <Flame className="w-8 h-8 text-amber-400 mx-auto" />
              <h4 className="text-sm font-black text-white">
                {isId ? `Buka Kontrak Futures ${token.symbol}/USDT (50x)` : `Trade ${token.symbol}/USDT Futures (50x)`}
              </h4>
              <p className="text-xs text-slate-300">
                {isId
                  ? `Trading memecoin $${token.symbol} dengan leverage hingga 50x Long/Short. Eksekusi instan berbasis oracle on-chain.`
                  : `Trade $${token.symbol} memecoin with up to 50x Long/Short leverage on decentralized oracle feeds.`}
              </p>
            </div>

            <button
              onClick={() => {
                onClose();
                onOpenFutures?.(`${token.symbol}/USDT`);
              }}
              className="w-full py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>{isId ? 'Buka Terminal Futures Sekarang' : 'Open Futures Terminal Now'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Footer: External DEX Links */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-[#1d2636]">
          <a
            href={token.dexScreenerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:text-[#00f0ff] transition-colors"
          >
            <span>DexScreener Chart</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          <a
            href={token.dexSwapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 hover:text-emerald-400 transition-colors"
          >
            <span>{token.dexName} Direct DEX</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};
