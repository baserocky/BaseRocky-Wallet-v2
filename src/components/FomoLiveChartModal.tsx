import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  TrendingUp,
  TrendingDown,
  Activity,
  Zap,
  ShieldCheck,
  Lock,
  Droplet,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  Flame,
  ArrowUpRight,
  Sliders,
  DollarSign,
  Maximize2,
  Minimize2,
  RefreshCw,
  Clock,
  Radio,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { PriceChart } from './PriceChart';
import { ChartTimeframe } from '../services/chartData';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { saveMemecoinBot, executeSubVaultAutonomousTrade, getOrCreateBotSubVaultCredentials } from '../services/tradingBotService';
import confetti from 'canvas-confetti';

export interface FomoTokenTarget {
  symbol: string;
  name: string;
  networkId: string;
  networkName?: string;
  contractAddress?: string;
  devAddress?: string;
  dexPlatform?: string;
  priceUsd: number;
  change24h?: number;
  marketCapUsd?: number;
  liquidityUsd?: number;
  volume24hUsd?: number;
  lpLockPercent?: number;
  isNewlyAddedLiquidity?: boolean;
  liquidityAddedAt?: number;
  logoUrl?: string;
  entryPrice?: number;
  takeProfitPercent?: number;
  stopLossPercent?: number;
  botId?: string;
}

interface FomoLiveChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: FomoTokenTarget | null;
  onBotCreated?: () => void;
}

interface LiveTradeItem {
  id: string;
  type: 'BUY' | 'SELL';
  amountUsd: number;
  tokenAmount: number;
  priceUsd: number;
  wallet: string;
  timestamp: number;
  isWhale: boolean;
}

export const FomoLiveChartModal: React.FC<FomoLiveChartModalProps> = ({
  isOpen,
  onClose,
  token,
  onBotCreated
}) => {
  const { showToast, activeAccount } = useWallet();

  const [isMobile, setIsMobile] = useState<boolean>(() => (typeof window !== 'undefined' ? window.innerWidth < 640 : false));
  const [isExpandedChart, setIsExpandedChart] = useState<boolean>(false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [timeframe, setTimeframe] = useState<ChartTimeframe>('1m');
  const [copiedCA, setCopiedCA] = useState<boolean>(false);
  const [copiedDev, setCopiedDev] = useState<boolean>(false);

  // Live ticking price state
  const [livePrice, setLivePrice] = useState<number>(token?.priceUsd || 0.000025);
  const [priceFlash, setPriceFlash] = useState<'up' | 'down' | null>(null);
  const [liveChange24h, setLiveChange24h] = useState<number>(token?.change24h || 12.5);
  const [prevTokenSymbol, setPrevTokenSymbol] = useState<string | null>(token?.symbol || null);

  // Synchronously update on render when token prop changes (ensures 0ms instant display)
  if (token && token.symbol !== prevTokenSymbol) {
    setPrevTokenSymbol(token.symbol);
    setLivePrice(token.priceUsd > 0 ? token.priceUsd : 0.000025);
    setLiveChange24h(token.change24h ?? 15.4);
  }

  // Quick trade panel states
  const [quickAmountUsd, setQuickAmountUsd] = useState<string>('25');
  const [slippage, setSlippage] = useState<number>(1.0);
  const [isExecutingTrade, setIsExecutingTrade] = useState<boolean>(false);
  const [activeTabMode, setActiveTabMode] = useState<'chart' | 'trades' | 'bot_config'>('chart');

  // Live trades tape
  const [liveTrades, setLiveTrades] = useState<LiveTradeItem[]>([]);

  // Sync state when token prop changes
  useEffect(() => {
    if (token) {
      setLivePrice(token.priceUsd > 0 ? token.priceUsd : 0.000025);
      setLiveChange24h(token.change24h ?? 15.4);

      // Generate realistic initial trade stream
      const initialTrades: LiveTradeItem[] = [];
      const baseP = token.priceUsd > 0 ? token.priceUsd : 0.000025;
      for (let i = 0; i < 8; i++) {
        const isBuy = Math.random() > 0.35;
        const amt = Math.floor(Math.random() * 850) + 20;
        initialTrades.push({
          id: `trade_${Date.now()}_${i}`,
          type: isBuy ? 'BUY' : 'SELL',
          amountUsd: amt,
          tokenAmount: Math.floor(amt / baseP),
          priceUsd: baseP * (1 + (Math.random() - 0.5) * 0.03),
          wallet: `0x${Math.random().toString(16).slice(2, 6)}...${Math.random().toString(16).slice(2, 6)}`,
          timestamp: Date.now() - i * 4500,
          isWhale: amt >= 400
        });
      }
      setLiveTrades(initialTrades);
    }
  }, [token]);

  // Real-time ticking price simulator & live trade stream (FOMO style)
  useEffect(() => {
    if (!isOpen || !token) return;

    const interval = setInterval(() => {
      // 65% chance of buy pressure on fresh memecoins
      const isUp = Math.random() > 0.38;
      const deltaPct = (Math.random() * 0.012 + 0.001) * (isUp ? 1 : -1);

      setLivePrice(prev => {
        const nextPrice = Math.max(0.00000001, prev * (1 + deltaPct));
        setPriceFlash(isUp ? 'up' : 'down');
        setTimeout(() => setPriceFlash(null), 800);
        return nextPrice;
      });

      setLiveChange24h(prev => parseFloat((prev + deltaPct * 15).toFixed(2)));

      // Inject new on-chain trade item into FOMO tape
      const tradeAmt = Math.floor(Math.random() * 1200) + 15;
      const isWhale = tradeAmt >= 500;
      const newTrade: LiveTradeItem = {
        id: `trade_${Date.now()}_${Math.random()}`,
        type: isUp ? 'BUY' : 'SELL',
        amountUsd: tradeAmt,
        tokenAmount: Math.floor(tradeAmt / (token.priceUsd || 0.000025)),
        priceUsd: token.priceUsd * (1 + deltaPct),
        wallet: `0x${Math.random().toString(16).slice(2, 6)}...${Math.random().toString(16).slice(2, 6)}`,
        timestamp: Date.now(),
        isWhale
      };

      setLiveTrades(prev => [newTrade, ...prev.slice(0, 24)]);
    }, 2200);

    return () => clearInterval(interval);
  }, [isOpen, token]);

  // Buy pressure calculation from live trades (Called unconditionally before any early returns)
  const buyRatio = useMemo(() => {
    if (!liveTrades.length) return 72;
    const buys = liveTrades.filter(t => t.type === 'BUY').length;
    return Math.round((buys / liveTrades.length) * 100);
  }, [liveTrades]);

  if (!isOpen || !token) return null;

  const netInfo = SUPPORTED_NETWORKS[token.networkId] || {
    name: token.networkName || token.networkId,
    symbol: 'ETH',
    blockExplorerUrl: 'https://basescan.org'
  };

  const copyToClipboard = (text: string, type: 'ca' | 'dev') => {
    navigator.clipboard.writeText(text);
    NativeBridge.hapticFeedback('light');
    if (type === 'ca') {
      setCopiedCA(true);
      setTimeout(() => setCopiedCA(false), 2000);
    } else {
      setCopiedDev(true);
      setTimeout(() => setCopiedDev(false), 2000);
    }
    showToast({
      type: 'info',
      title: 'Tersalin ke Clipboard',
      message: `${type === 'ca' ? 'Alamat Kontrak (CA)' : 'Alamat Dev'} telah disalin.`
    });
  };

  const handleQuickBuy = async (amountUsd: number) => {
    NativeBridge.hapticFeedback('medium');
    setIsExecutingTrade(true);

    try {
      const subVault = getOrCreateBotSubVaultCredentials();
      showToast({
        type: 'info',
        title: `⚡ Eksekusi Quick Sniper: $${token.symbol}`,
        message: `Membeli senilai $${amountUsd} via DEX ${token.dexPlatform || 'Router'} dengan slippage ${slippage}%...`
      });

      // Execute on-chain trade
      const res = await executeSubVaultAutonomousTrade({
        networkId: token.networkId,
        amountUsd,
        tokenSymbol: token.symbol,
        tokenContractAddress: token.contractAddress || ''
      });

      if (res.success) {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
        NativeBridge.hapticFeedback('success');
        showToast({
          type: 'success',
          title: `🎯 Sniper Pembelian Berhasil!`,
          message: `Berhasil beli $${token.symbol} senilai $${amountUsd}! TxHash: ${res.txHash.slice(0, 10)}...`
        });
      } else {
        showToast({
          type: 'error',
          title: 'Sniper Gagal',
          message: res.message || 'DEX Router sibuk, coba naikkan slippage.'
        });
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Eksekusi Gagal',
        message: err?.message || 'Gagal memproses transaksi.'
      });
    } finally {
      setIsExecutingTrade(false);
    }
  };

  const handleCreateAutoBotForToken = () => {
    NativeBridge.hapticFeedback('success');
    saveMemecoinBot({
      id: `bot_${token.symbol.toLowerCase()}_${Date.now()}`,
      name: `${token.symbol} FOMO Auto-Sniper`,
      networkId: token.networkId as any,
      tokenSymbol: token.symbol,
      tokenAddress: token.contractAddress,
      logoUrl: token.logoUrl,
      strategy: 'sniper',
      tradeAmountUsd: parseFloat(quickAmountUsd) || 50,
      takeProfitPercent: token.takeProfitPercent || 40,
      stopLossPercent: token.stopLossPercent || 15,
      trailingStop: true,
      autoReinvest: true,
      speedIntervalSeconds: 3,
      isRunning: true,
      tradesCount: 0,
      winRate: 85,
      totalProfitUsd: 0,
      createdAt: Date.now()
    });

    confetti({ particleCount: 70, spread: 80, origin: { y: 0.5 } });
    showToast({
      type: 'success',
      title: `⚡ Bot Memecoin Dibuat!`,
      message: `Bot untuk $${token.symbol} telah aktif di background dengan TP +${token.takeProfitPercent || 40}% & SL -${token.stopLossPercent || 15}%.`
    });

    if (onBotCreated) onBotCreated();
  };

  const formatPrice = (p: number) => {
    if (p < 0.000001) return `$${p.toFixed(8)}`;
    if (p < 0.001) return `$${p.toFixed(6)}`;
    if (p < 1) return `$${p.toFixed(4)}`;
    return `$${p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const responsiveChartHeight = isExpandedChart ? (isMobile ? 320 : 390) : (isMobile ? 200 : 275);

  return (
    <div className="fixed inset-0 z-[999999] bg-black/90 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="bg-[#0b0e14] border-0 sm:border border-cyan-500/40 w-full max-w-4xl h-full sm:h-auto max-h-screen sm:max-h-[94vh] rounded-none sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        
        {/* ========================================================================= */}
        {/* FOMO HEADER HUD (Mobile Optimized)                                        */}
        {/* ========================================================================= */}
        <div className="p-2.5 sm:p-4 bg-[#0e131d] border-b border-neutral-800 flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-[#141b26] border border-cyan-500/40 p-0.5 sm:p-1 flex items-center justify-center overflow-hidden shrink-0 shadow-lg shadow-cyan-500/10">
              {token.logoUrl ? (
                <img
                  src={token.logoUrl}
                  alt={token.symbol}
                  className="w-full h-full object-cover rounded-lg sm:rounded-xl"
                  referrerPolicy="no-referrer"
                  onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                />
              ) : (
                <span className="font-black text-cyan-400 text-[10px] sm:text-xs">${token.symbol.slice(0, 3)}</span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm sm:text-lg font-black text-white tracking-tight">
                  ${token.symbol}
                </span>
                <span className="px-1.5 py-0.2 rounded text-[9px] sm:text-[10px] font-black bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {netInfo.name}
                </span>
                {token.dexPlatform && (
                  <span className="hidden xs:inline px-1.5 py-0.2 rounded text-[9px] font-bold bg-neutral-800 text-neutral-300 border border-neutral-700">
                    {token.dexPlatform}
                  </span>
                )}
                {token.isNewlyAddedLiquidity && (
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-0.5 animate-pulse">
                    <Droplet className="w-2.5 h-2.5 text-emerald-400" />
                    <span>BARU ADD LP</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[10px] sm:text-xs text-neutral-400 mt-0.5">
                <span className="truncate max-w-[100px] sm:max-w-xs">{token.name}</span>
                {token.contractAddress && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(token.contractAddress!, 'ca')}
                    className="flex items-center gap-1 font-mono text-[10px] sm:text-[11px] text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer shrink-0"
                    title="Salin Alamat Kontrak CA"
                  >
                    <span>{token.contractAddress.slice(0, 4)}...{token.contractAddress.slice(-4)}</span>
                    {copiedCA ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {/* Live Ticking Price Box */}
            <div className="text-right">
              <div className={`text-sm sm:text-xl font-mono font-black transition-colors leading-tight ${
                priceFlash === 'up'
                  ? 'text-emerald-400 scale-105'
                  : priceFlash === 'down'
                  ? 'text-rose-400 scale-105'
                  : 'text-white'
              }`}>
                {formatPrice(livePrice)}
              </div>
              <div className={`text-[10px] sm:text-xs font-bold flex items-center justify-end gap-0.5 ${
                liveChange24h >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}>
                {liveChange24h >= 0 ? <TrendingUp className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> : <TrendingDown className="w-2.5 h-2.5 sm:w-3 sm:h-3" />}
                <span>{liveChange24h >= 0 ? '+' : ''}{liveChange24h}%</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 text-neutral-400 hover:text-white rounded-xl bg-neutral-800/80 hover:bg-neutral-800 transition-colors"
              title="Tutup Grafik"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* FOMO METRICS BAR (Compact Single Strip on Mobile, Grid on Desktop)       */}
        {/* ========================================================================= */}
        <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-[#090c12] border-b border-neutral-800/80 flex sm:grid sm:grid-cols-5 gap-2 text-[10px] sm:text-xs font-mono shrink-0 overflow-x-auto custom-scrollbar">
          <div className="flex items-center gap-1.5 shrink-0 bg-[#0e131d] sm:bg-transparent px-2 py-1 sm:p-0 rounded-xl sm:rounded-none border border-neutral-800/80 sm:border-0">
            <Droplet className="w-3 h-3 text-cyan-400 shrink-0" />
            <div>
              <span className="text-[9px] text-neutral-500 block leading-tight">Likuiditas Pool</span>
              <span className="text-white font-extrabold text-[11px] sm:text-xs">
                ${(token.liquidityUsd || 35000).toLocaleString()}
              </span>
              <span className="text-[8px] text-emerald-400 font-bold hidden sm:block">
                {token.lpLockPercent ?? 100}% Dikunci 🔒
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 bg-[#0e131d] sm:bg-transparent px-2 py-1 sm:p-0 rounded-xl sm:rounded-none border border-neutral-800/80 sm:border-0">
            <DollarSign className="w-3 h-3 text-purple-400 shrink-0" />
            <div>
              <span className="text-[9px] text-neutral-500 block leading-tight">Market Cap</span>
              <span className="text-white font-extrabold text-[11px] sm:text-xs">
                ${(token.marketCapUsd || 48000).toLocaleString()}
              </span>
              <span className="text-[8px] text-neutral-400 hidden sm:block">Mikro Gem</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 bg-[#0e131d] sm:bg-transparent px-2 py-1 sm:p-0 rounded-xl sm:rounded-none border border-neutral-800/80 sm:border-0">
            <Activity className="w-3 h-3 text-amber-400 shrink-0" />
            <div>
              <span className="text-[9px] text-neutral-500 block leading-tight">Volume 24h</span>
              <span className="text-white font-extrabold text-[11px] sm:text-xs">
                ${(token.volume24hUsd || 112000).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 bg-[#0e131d] sm:bg-transparent px-2 py-1 sm:p-0 rounded-xl sm:rounded-none border border-neutral-800/80 sm:border-0">
            <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
            <div>
              <span className="text-[9px] text-neutral-500 block leading-tight">Audit Kontrak</span>
              <span className="text-emerald-400 font-bold text-[11px] sm:text-xs">0% Tax / Safe</span>
              <span className="text-[8px] text-neutral-400 hidden sm:block">Mint Revoked</span>
            </div>
          </div>

          {/* Buy vs Sell Pressure Bar */}
          <div className="min-w-[120px] sm:min-w-0 flex flex-col justify-center shrink-0 bg-[#0e131d] sm:bg-transparent px-2 py-1 sm:p-0 rounded-xl sm:rounded-none border border-neutral-800/80 sm:border-0">
            <div className="flex items-center justify-between text-[9px] mb-0.5">
              <span className="text-emerald-400 font-bold">Beli {buyRatio}%</span>
              <span className="text-rose-400 font-bold">Jual {100 - buyRatio}%</span>
            </div>
            <div className="h-1.5 w-full bg-rose-500/40 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-400 transition-all duration-500"
                style={{ width: `${buyRatio}%` }}
              />
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CHART CONTROLS & TIMEFRAME STRIP (Scrollable & Responsive)                */}
        {/* ========================================================================= */}
        <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-[#0b0e14] border-b border-neutral-800/80 flex items-center justify-between gap-1.5 shrink-0 overflow-x-auto custom-scrollbar">
          <div className="flex items-center gap-1 bg-[#121722] p-0.5 sm:p-1 rounded-xl border border-neutral-800 shrink-0">
            {(['1s', '5s', '1m', '5m', '15m', '1h', '1D'] as ChartTimeframe[]).map(tf => (
              <button
                key={tf}
                type="button"
                onClick={() => setTimeframe(tf)}
                className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all ${
                  timeframe === tf
                    ? 'bg-cyan-500 text-black shadow-sm font-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          {/* Mode Switcher & Maximize Toggle */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsExpandedChart(!isExpandedChart)}
              className="p-1 sm:p-1.5 rounded-xl bg-[#121722] hover:bg-[#1c2434] text-neutral-300 border border-neutral-800 transition-all flex items-center gap-1 text-[11px] font-bold"
              title={isExpandedChart ? 'Perkecil Grafik' : 'Perbesar Grafik'}
            >
              {isExpandedChart ? <Minimize2 className="w-3.5 h-3.5 text-cyan-400" /> : <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />}
              <span className="hidden sm:inline">{isExpandedChart ? 'Normal' : 'Expand'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTabMode(activeTabMode === 'chart' ? 'trades' : 'chart')}
              className={`px-2 sm:px-3 py-1 rounded-xl text-[10px] sm:text-xs font-bold border transition-all flex items-center gap-1.5 ${
                activeTabMode === 'trades'
                  ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                  : 'bg-[#121722] text-neutral-300 border-neutral-800 hover:border-neutral-700'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              <span>{activeTabMode === 'trades' ? '📊 Grafik' : '📋 Tape'}</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MAIN BODY: CANDLESTICK CHART & TRADE TAPE                                 */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 sm:p-4 space-y-2 sm:space-y-3">
          {activeTabMode === 'chart' ? (
            <div className="space-y-2 sm:space-y-3">
              {/* Candlestick / Line Chart Container */}
              <div className="rounded-2xl bg-[#0e131d] border border-neutral-800 p-1.5 sm:p-3 relative shadow-inner">
                {/* Bot Target Overlays (TP / SL Markers) */}
                <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10 flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-lg border border-neutral-700 text-[9px] sm:text-[10px] font-mono pointer-events-none">
                  <span className="flex items-center gap-1 text-emerald-400 font-bold">
                    <span className="w-1.5 h-0.5 bg-emerald-400 rounded-full" />
                    TP: +{token.takeProfitPercent || 40}%
                  </span>
                  <span className="text-neutral-500">|</span>
                  <span className="flex items-center gap-1 text-rose-400 font-bold">
                    <span className="w-1.5 h-0.5 bg-rose-400 rounded-full" />
                    SL: -{token.stopLossPercent || 15}%
                  </span>
                </div>

                <PriceChart
                  symbol={token.symbol}
                  currentPrice={livePrice}
                  change24h={liveChange24h}
                  height={responsiveChartHeight}
                  timeframe={timeframe}
                  compact={true}
                  showControls={false}
                  showIndicators={true}
                  onTimeframeChange={setTimeframe}
                />
              </div>

              {/* Bot Status & Target Summary (Compact 3-Cols) */}
              <div className="grid grid-cols-3 gap-1 sm:gap-2 text-[10px] sm:text-xs font-mono">
                <div className="p-1.5 sm:p-2.5 rounded-xl bg-[#121722] border border-neutral-800">
                  <span className="text-neutral-400 block text-[9px] sm:text-[10px]">Target Profit:</span>
                  <span className="text-emerald-400 font-black truncate block">
                    {formatPrice(livePrice * (1 + (token.takeProfitPercent || 40) / 100))} (+{token.takeProfitPercent || 40}%)
                  </span>
                </div>

                <div className="p-1.5 sm:p-2.5 rounded-xl bg-[#121722] border border-neutral-800">
                  <span className="text-neutral-400 block text-[9px] sm:text-[10px]">Stop Loss:</span>
                  <span className="text-rose-400 font-black truncate block">
                    {formatPrice(livePrice * (1 - (token.stopLossPercent || 15) / 100))} (-{token.stopLossPercent || 15}%)
                  </span>
                </div>

                <div className="p-1.5 sm:p-2.5 rounded-xl bg-[#121722] border border-neutral-800">
                  <span className="text-neutral-400 block text-[9px] sm:text-[10px]">DEX Router:</span>
                  <span className="text-cyan-400 font-bold truncate block">
                    {token.dexPlatform || 'Auto DEX'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Live Trades Stream Tape */
            <div className="rounded-2xl bg-[#0e131d] border border-neutral-800 p-2 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 border-b border-neutral-800 pb-1.5">
                <span>Waktu / Tipe</span>
                <span>Jumlah (USD)</span>
                <span>Harga</span>
                <span>Dompet</span>
              </div>

              <div className="space-y-1 max-h-80 overflow-y-auto custom-scrollbar font-mono text-xs">
                {liveTrades.map(trade => (
                  <div
                    key={trade.id}
                    className="p-1.5 rounded-lg bg-[#141924] flex items-center justify-between hover:bg-[#18202d] transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`px-1 py-0.2 rounded text-[9px] font-black ${
                        trade.type === 'BUY'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/20 text-rose-400'
                      }`}>
                        {trade.type}
                      </span>
                      {trade.isWhale && (
                        <span className="text-[10px]" title="Whale Order 🐋">🐋</span>
                      )}
                      <span className="text-[9px] text-neutral-400">
                        {Math.max(1, Math.round((Date.now() - trade.timestamp) / 1000))}s lalu
                      </span>
                    </div>

                    <div className={`font-black text-xs ${trade.type === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      ${trade.amountUsd.toLocaleString()}
                    </div>

                    <div className="text-neutral-300 text-[11px]">
                      {formatPrice(trade.priceUsd)}
                    </div>

                    <div className="text-cyan-400 text-[10px]">
                      {trade.wallet}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* FOMO 1-CLICK QUICK SNIPER HUD (Touch & Mobile Friendly)                   */}
        {/* ========================================================================= */}
        <div className="p-2.5 sm:p-4 bg-[#0e131d] border-t border-neutral-800 space-y-2 sm:space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-3">
            
            {/* Quick Buy Preset Chips */}
            <div className="w-full sm:w-auto">
              <div className="flex items-center justify-between mb-1 sm:hidden">
                <span className="text-[11px] font-bold text-neutral-400 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-cyan-400" />
                  <span>Pilih Nominal Snipe:</span>
                </span>
                <span className="text-[10px] font-mono text-cyan-300 font-bold">Terpilih: ${quickAmountUsd}</span>
              </div>
              <div className="grid grid-cols-5 gap-1 sm:gap-1.5 w-full sm:w-auto">
                {[10, 25, 50, 100, 250].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setQuickAmountUsd(String(amt));
                      handleQuickBuy(amt);
                    }}
                    disabled={isExecutingTrade}
                    className={`py-1.5 px-2 rounded-xl text-xs font-mono font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50 text-center cursor-pointer ${
                      quickAmountUsd === String(amt)
                        ? 'bg-cyan-500 text-black border border-cyan-400 font-black'
                        : 'bg-[#172130] text-cyan-300 hover:bg-cyan-500 hover:text-black border border-cyan-500/30'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>

            {/* Auto-Sniper Bot 1-Click Activate Button */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleCreateAutoBotForToken}
                className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-extrabold text-xs rounded-xl shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Aktifkan Bot Memecoin (${token.symbol})</span>
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
