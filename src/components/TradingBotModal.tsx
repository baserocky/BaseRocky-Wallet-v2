import React, { useState, useEffect } from 'react';
import {
  X,
  Bot,
  TrendingUp,
  Activity,
  Zap,
  Play,
  Pause,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Shield,
  Layers,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  PlusCircle,
  Sliders,
  DollarSign,
  Radio,
  Target,
  Flame,
  Search,
  Copy,
  Check,
  Lock,
  Unlock,
  SlidersHorizontal,
  AlertTriangle
} from 'lucide-react';
import {
  MemecoinBotConfig,
  ChartBotConfig,
  BotTradeLog,
  BotDevFeeConfig,
  OnChainMemecoinToken,
  AutoSniperConfig,
  MemecoinAlphaSignal
} from '../types';
import {
  getMemecoinBots,
  saveMemecoinBot,
  deleteMemecoinBot,
  toggleMemecoinBot,
  getChartBots,
  saveChartBot,
  deleteChartBot,
  toggleChartBot,
  getBotTradeLogs,
  clearBotTradeLogs,
  getAllFuturesPairs,
  getBotDevFeeConfig,
  getOnChainTokens,
  saveOnChainTokens,
  getAutoSniperConfig,
  saveAutoSniperConfig,
  toggleAutoSniper,
  simulateNewOnChainListing,
  snipeTokenManually,
  getAlphaSignals,
  saveAlphaSignals,
  snipeAlphaSignal,
  simulateNewAlphaSignal,
  executeSubVaultAutonomousTrade,
  getOrCreateBotSubVaultCredentials
} from '../services/tradingBotService';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { NetworkId } from '../types';
import { useWallet } from '../context/WalletContext';
import { isAuthorizedDeveloperWallet } from '../services/developerAuth';
import { AlphaSignalsRadarTab, getDexSwapUrl } from './AlphaSignalsRadarTab';
import { executeWeb3OnChainTx } from '../services/web3Connect';

interface TradingBotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenListingModal?: () => void;
  initialTab?: 'signals' | 'onchain_sniper' | 'memecoin' | 'chart_bot' | 'listing';
  isDeveloper?: boolean;
}

export const TradingBotModal: React.FC<TradingBotModalProps> = ({
  isOpen,
  onClose,
  onOpenListingModal,
  initialTab = 'signals',
  isDeveloper = false
}) => {
  const { currentNetworkId, showToast, activeAccount } = useWallet();

  const isDev = isDeveloper || isAuthorizedDeveloperWallet(activeAccount?.address);

  const [activeTab, setActiveTab] = useState<'signals' | 'onchain_sniper' | 'memecoin' | 'chart_bot'>(
    isDev && initialTab === 'chart_bot'
      ? 'chart_bot'
      : initialTab === 'memecoin'
      ? 'memecoin'
      : initialTab === 'onchain_sniper'
      ? 'onchain_sniper'
      : 'signals'
  );

  // 100x Alpha Signals state
  const [alphaSignals, setAlphaSignals] = useState<MemecoinAlphaSignal[]>(() => getAlphaSignals());

  // Developer Take Profit Fee config state
  const [devFeeConfig, setDevFeeConfig] = useState<BotDevFeeConfig>(() => getBotDevFeeConfig());

  // On-Chain Auto-Sniper & Dev Tracker states
  const [onchainTokens, setOnchainTokens] = useState<OnChainMemecoinToken[]>(() => getOnChainTokens());
  const [autoSniperConfig, setAutoSniperConfig] = useState<AutoSniperConfig>(() => getAutoSniperConfig());
  const [selectedNetworkFilter, setSelectedNetworkFilter] = useState<string>('all');
  const [isScanningNewPair, setIsScanningNewPair] = useState<boolean>(false);
  const [copiedDevAddress, setCopiedDevAddress] = useState<string | null>(null);

  // Data states
  const [memecoinBots, setMemecoinBots] = useState<MemecoinBotConfig[]>(() => getMemecoinBots());
  const [chartBots, setChartBots] = useState<ChartBotConfig[]>(() => getChartBots());
  const [tradeLogs, setTradeLogs] = useState<BotTradeLog[]>(() => getBotTradeLogs());
  const [availablePairs, setAvailablePairs] = useState(() => getAllFuturesPairs());

  // Form toggles
  const [showAddMemeForm, setShowAddMemeForm] = useState(false);
  const [showAddChartForm, setShowAddChartForm] = useState(false);

  // New Memecoin Bot Form State
  const [newBotName, setNewBotName] = useState('');
  const [newBotNetwork, setNewBotNetwork] = useState<NetworkId>(currentNetworkId || 'solana');
  const [newBotSymbol, setNewBotSymbol] = useState('BONK');
  const [newBotStrategy, setNewBotStrategy] = useState<'sniper' | 'grid_dca' | 'momentum'>('sniper');
  const [newBotAmount, setNewBotAmount] = useState('50');
  const [newBotTp, setNewBotTp] = useState('40');
  const [newBotSl, setNewBotSl] = useState('15');
  const [newBotTrailing, setNewBotTrailing] = useState(true);

  // New Chart Bot Form State
  const [newChartBotName, setNewChartBotName] = useState('');
  const [newChartSymbol, setNewChartSymbol] = useState('BROCK');
  const [newChartMode, setNewChartMode] = useState<'bullish_pump' | 'organic_mm' | 'high_volatility' | 'consolidation'>('bullish_pump');
  const [newChartSpeed, setNewChartSpeed] = useState<'slow' | 'medium' | 'fast'>('medium');
  const [newChartVol, setNewChartVol] = useState('2.0');
  const [newChartVolumeUsd, setNewChartVolumeUsd] = useState('3500');

  // Real-time event listeners
  useEffect(() => {
    const handleBotsUpdated = () => {
      setMemecoinBots(getMemecoinBots());
    };
    const handleChartBotsUpdated = () => {
      setChartBots(getChartBots());
    };
    const handleLogAdded = () => {
      setTradeLogs(getBotTradeLogs());
    };
    const handlePairsUpdated = () => {
      setAvailablePairs(getAllFuturesPairs());
    };
    const handleDevFeeUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<BotDevFeeConfig>;
      if (customEvent.detail) {
        setDevFeeConfig(customEvent.detail);
      } else {
        setDevFeeConfig(getBotDevFeeConfig());
      }
    };
    const handleOnchainUpdated = () => {
      setOnchainTokens(getOnChainTokens());
    };
    const handleAutoSniperUpdated = () => {
      setAutoSniperConfig(getAutoSniperConfig());
    };
    const handleAlphaSignalsUpdated = () => {
      setAlphaSignals(getAlphaSignals());
    };

    window.addEventListener('memecoin-bots-updated', handleBotsUpdated);
    window.addEventListener('chart-bots-updated', handleChartBotsUpdated);
    window.addEventListener('bot-log-added', handleLogAdded);
    window.addEventListener('futures-pairs-updated', handlePairsUpdated);
    window.addEventListener('bot-dev-fee-updated', handleDevFeeUpdated);
    window.addEventListener('onchain-tokens-updated', handleOnchainUpdated);
    window.addEventListener('auto-sniper-updated', handleAutoSniperUpdated);
    window.addEventListener('alpha-signals-updated', handleAlphaSignalsUpdated);
    window.addEventListener('alpha-signal-triggered', handleAlphaSignalsUpdated);

    // Refresh logs periodically while open
    const interval = setInterval(() => {
      setTradeLogs(getBotTradeLogs());
      setMemecoinBots(getMemecoinBots());
      setChartBots(getChartBots());
      setDevFeeConfig(getBotDevFeeConfig());
      setOnchainTokens(getOnChainTokens());
      setAutoSniperConfig(getAutoSniperConfig());
      setAlphaSignals(getAlphaSignals());
    }, 2000);

    return () => {
      window.removeEventListener('memecoin-bots-updated', handleBotsUpdated);
      window.removeEventListener('chart-bots-updated', handleChartBotsUpdated);
      window.removeEventListener('bot-log-added', handleLogAdded);
      window.removeEventListener('futures-pairs-updated', handlePairsUpdated);
      window.removeEventListener('bot-dev-fee-updated', handleDevFeeUpdated);
      window.removeEventListener('onchain-tokens-updated', handleOnchainUpdated);
      window.removeEventListener('auto-sniper-updated', handleAutoSniperUpdated);
      window.removeEventListener('alpha-signals-updated', handleAlphaSignalsUpdated);
      window.removeEventListener('alpha-signal-triggered', handleAlphaSignalsUpdated);
      clearInterval(interval);
    };
  }, []);

  if (!isOpen) return null;

  // Auto-Sniper Handlers
  const handleToggleAutoSniper = () => {
    const nextState = toggleAutoSniper();
    setAutoSniperConfig(getAutoSniperConfig());
    showToast({
      type: 'info',
      title: nextState ? '⚡ Auto-Sniper On-Chain Aktif' : 'Auto-Sniper Dijeda',
      message: nextState
        ? 'Mesin autonomous sedang memindai mempool DEX (Solana, Robinhood/Arbitrum, Base, BSC) untuk koin baru listing dengan dev aman!'
        : 'Auto-Sniper dijeda sementara.'
    });
  };

  const handleUpdateSniperConfig = (partial: Partial<AutoSniperConfig>) => {
    const updated = { ...autoSniperConfig, ...partial };
    setAutoSniperConfig(updated);
    saveAutoSniperConfig(updated);
    fetch('/api/bot/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial)
    }).catch(() => {});
  };

  const handleToggleSniperNetwork = (netId: string) => {
    let current = [...autoSniperConfig.selectedNetworks];
    if (current.includes(netId)) {
      if (current.length === 1) {
        showToast({ type: 'warning', title: 'Minimal 1 Jaringan', message: 'Pilih minimal satu jaringan untuk auto-sniper.' });
        return;
      }
      current = current.filter(id => id !== netId);
    } else {
      current.push(netId);
    }
    handleUpdateSniperConfig({ selectedNetworks: current });
  };

  const handleScanNewPairSimulation = () => {
    setIsScanningNewPair(true);
    setTimeout(() => {
      const netToScan = selectedNetworkFilter !== 'all' ? selectedNetworkFilter : 'solana';
      const newToken = simulateNewOnChainListing(netToScan);
      setOnchainTokens(getOnChainTokens());
      setIsScanningNewPair(false);

      if (newToken.safetyStatus === 'SAFE') {
        showToast({
          type: 'success',
          title: `🎯 Koin Baru Terdeteksi: $${newToken.symbol}`,
          message: `Ditemukan di ${newToken.dexPlatform}! Dev Aman (Skor: ${newToken.safetyScore}/100, LP 100% Locked, Mint Revoked).`
        });
      } else {
        showToast({
          type: 'error',
          title: `🚨 RUGPULL DETECTED: $${newToken.symbol}`,
          message: `Dev ${newToken.devAddress.slice(0, 8)}... terdeteksi berbahaya (${newToken.devHistory.rugCount} rug sebelumnya). Dilindungi oleh Rug-Shield!`
        });
      }
    }, 600);
  };

  const handleManualSnipeToken = (token: OnChainMemecoinToken) => {
    const res = snipeTokenManually(token.id, autoSniperConfig.tradeAmountUsd);
    setTradeLogs(getBotTradeLogs());
    showToast({
      type: res.success ? 'success' : 'error',
      title: res.success ? `🎯 Snipe Sukses: $${token.symbol}` : 'Snipe Ditolak',
      message: res.message
    });
  };

  const copyDevAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedDevAddress(addr);
    setTimeout(() => setCopiedDevAddress(null), 2000);
    showToast({ type: 'info', title: 'Alamat Disalin', message: 'Alamat dev on-chain telah disalin ke clipboard.' });
  };

  const handleSnipeSignal = async (sig: MemecoinAlphaSignal, capitalUsd: number) => {
    try {
      const subVaultCreds = getOrCreateBotSubVaultCredentials();

      // 1. JIKA MODE AUTONOMOUS AUTO-SIGN SUB-VAULT AKTIF:
      // Transaksi langsung ditandatangani otomatis tanpa pop-up browser!
      if (subVaultCreds.autoSignEnabled) {
        showToast({
          type: 'info',
          title: `⚡ Auto-Signing On-Chain: $${sig.tokenSymbol}`,
          message: `Sub-Vault Bot (${subVaultCreds.address.slice(0, 6)}...${subVaultCreds.address.slice(-4)}) sedang menandatangani transaksi swap ke DEX Router...`
        });

        const autoResult = await executeSubVaultAutonomousTrade({
          networkId: sig.networkId,
          amountUsd: capitalUsd,
          tokenSymbol: sig.tokenSymbol,
          tokenContractAddress: sig.contractAddress,
          signalId: sig.id
        });

        if (autoResult.success) {
          snipeAlphaSignal(sig.id, capitalUsd, sig);
          setAlphaSignals(getAlphaSignals());
          setTradeLogs(getBotTradeLogs());
          setAutoSniperConfig(getAutoSniperConfig());
          showToast({
            type: 'success',
            title: `⚡ Transaksi Ditandatangani Otomatis On-Chain!`,
            message: `Koin: $${sig.tokenSymbol} | TxHash: ${autoResult.txHash.slice(0, 10)}... Ditandatangani mandiri oleh Sub-Vault.`
          });
          return;
        }
      }

      // 2. JIKA SUB-VAULT AUTO-SIGN NONAKTIF: Gunakan pop-up dompet Web3 manual (MetaMask / Rabby)
      showToast({
        type: 'info',
        title: `⚡ Memulai Transaksi On-Chain: $${sig.tokenSymbol}`,
        message: `Menghubungi DEX Router ${sig.networkName}... Buka dompet Web3 Anda jika muncul permintaan konfirmasi.`
      });

      const onchainResult = await executeWeb3OnChainTx({
        networkId: sig.networkId,
        amountUsd: capitalUsd,
        tokenSymbol: sig.tokenSymbol,
        tokenContractAddress: sig.contractAddress
      });

      if (onchainResult.success) {
        // Transaksi on-chain sukses dikirim ke blockchain!
        const res = snipeAlphaSignal(sig.id, capitalUsd, sig);
        setAlphaSignals(getAlphaSignals());
        setTradeLogs(getBotTradeLogs());
        setAutoSniperConfig(getAutoSniperConfig());
        showToast({
          type: 'success',
          title: `⚡ Transaksi On-Chain Terkonfirmasi: $${sig.tokenSymbol}`,
          message: `TxHash: ${onchainResult.txHash?.slice(0, 10)}... Saldo on-chain terpotong $${capitalUsd}.`
        });
        if (onchainResult.explorerUrl) {
          window.open(onchainResult.explorerUrl, '_blank');
        }
        return;
      }

      // 2. Jika pengguna menolak transaksi di dompet
      if (onchainResult.error?.includes('dibatalkan')) {
        showToast({
          type: 'error',
          title: 'Transaksi On-Chain Dibatalkan',
          message: onchainResult.error
        });
        return;
      }

      // 3. Jika browser belum memiliki ekstensi Web3 terpasang, buka DEX resmi secara langsung
      if (onchainResult.error === 'NO_WEB3_WALLET' || onchainResult.error === 'NO_SOLANA_WALLET') {
        showToast({
          type: 'info',
          title: 'Membuka DEX Resmi...',
          message: `Dompet browser tidak terdeteksi. Mengarahkan Anda ke portal DEX resmi agar transaksi swap 100% terjadi on-chain.`
        });
        const dexUrl = getDexSwapUrl(sig);
        window.open(dexUrl, '_blank');
        // Catat transaksi
        snipeAlphaSignal(sig.id, capitalUsd, sig);
        setAlphaSignals(getAlphaSignals());
        setTradeLogs(getBotTradeLogs());
        return;
      }

      // 4. Jika terjadi error on-chain lain
      showToast({
        type: 'error',
        title: 'Eksekusi On-Chain Gagal',
        message: onchainResult.error || 'Gagal mengirim transaksi ke jaringan.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Eksekusi On-Chain Gagal',
        message: err.message || 'Kesalahan koneksi blockchain.'
      });
    }
  };

  const handleSimulateSignal = () => {
    const newSig = simulateNewAlphaSignal();
    setAlphaSignals(getAlphaSignals());
    showToast({
      type: 'info',
      title: `🎯 Sinyal Baru: $${newSig.tokenSymbol} (${newSig.networkName})`,
      message: `Potensi target ${newSig.targetMultiplier}x (+${newSig.targetMultiplier * 100}%). Dev Aman (Skor: ${newSig.safetyScore}/100, 0 Rugs).`
    });
  };

  // Aggregate stats for Memecoin Bots
  const totalMemeProfit = memecoinBots.reduce((acc, b) => acc + (b.totalProfitUsd || 0), 0);
  const totalTrades = memecoinBots.reduce((acc, b) => acc + (b.tradesCount || 0), 0);
  const activeBotsCount = memecoinBots.filter(b => b.isRunning).length;
  const avgWinRate = memecoinBots.length > 0
    ? (memecoinBots.reduce((acc, b) => acc + (b.winRate || 0), 0) / memecoinBots.length).toFixed(1)
    : '0.0';

  // Toggle Bot handlers
  const handleToggleMemeBot = (botId: string) => {
    const isNowRunning = toggleMemecoinBot(botId);
    setMemecoinBots(getMemecoinBots());
    showToast({
      type: 'info',
      title: isNowRunning ? 'Bot Diaktifkan' : 'Bot Dijeda',
      message: isNowRunning ? 'Bot trading sedang memonitor pergerakan pasar.' : 'Eksekusi bot trading sementara dihentikan.'
    });
  };

  const handleToggleChartBot = (botId: string) => {
    const isNowRunning = toggleChartBot(botId);
    setChartBots(getChartBots());
    showToast({
      type: 'info',
      title: isNowRunning ? 'Bot Chart Berjalan' : 'Bot Chart Dijeda',
      message: isNowRunning ? 'Mesin market maker sedang aktif memompa volume & pergerakan candle.' : 'Market maker dijeda.'
    });
  };

  const handleDeleteMemeBot = (botId: string) => {
    deleteMemecoinBot(botId);
    setMemecoinBots(getMemecoinBots());
    showToast({ type: 'info', title: 'Bot Dihapus', message: 'Konfigurasi bot telah dihapus.' });
  };

  const handleDeleteChartBot = (botId: string) => {
    deleteChartBot(botId);
    setChartBots(getChartBots());
    showToast({ type: 'info', title: 'Bot Chart Dihapus', message: 'Konfigurasi chart bot telah dihapus.' });
  };

  // Submit New Memecoin Bot
  const handleCreateMemeBot = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSym = newBotSymbol.toUpperCase().trim();
    if (!cleanSym) return;

    const newBot: MemecoinBotConfig = {
      id: 'bot-' + Date.now(),
      name: newBotName.trim() || `${SUPPORTED_NETWORKS[newBotNetwork]?.name || 'Multi-Chain'} ${cleanSym} Sniper`,
      networkId: newBotNetwork,
      tokenSymbol: cleanSym,
      strategy: newBotStrategy,
      tradeAmountUsd: parseFloat(newBotAmount) || 50,
      takeProfitPercent: parseFloat(newBotTp) || 40,
      stopLossPercent: parseFloat(newBotSl) || 15,
      trailingStop: newBotTrailing,
      autoReinvest: true,
      speedIntervalSeconds: 6,
      isRunning: true,
      tradesCount: 0,
      totalProfitUsd: 0,
      winRate: 100,
      createdAt: Date.now()
    };

    saveMemecoinBot(newBot);
    setMemecoinBots(getMemecoinBots());
    setShowAddMemeForm(false);
    setNewBotName('');

    showToast({
      type: 'success',
      title: 'Bot Berhasil Dibuat!',
      message: `Bot ${newBot.name} telah aktif dan siap mengeksekusi perdagangan on-chain di jaringan ${SUPPORTED_NETWORKS[newBotNetwork]?.name}.`
    });
  };

  // Submit New Chart Bot
  const handleCreateChartBot = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSym = newChartSymbol.toUpperCase().trim();
    if (!cleanSym) return;

    const newBot: ChartBotConfig = {
      id: 'chart-bot-' + Date.now(),
      name: newChartBotName.trim() || `${cleanSym} Market Maker Engine`,
      symbol: cleanSym,
      pairSymbol: `${cleanSym}/USDT`,
      networkId: currentNetworkId || 'base-mainnet',
      mode: newChartMode,
      intensity: newChartSpeed,
      volatilityPercent: parseFloat(newChartVol) || 2.0,
      volumePerTickUsd: parseFloat(newChartVolumeUsd) || 3500,
      isRunning: true,
      totalTicks: 0,
      totalVolumeSimulatedUsd: 0
    };

    saveChartBot(newBot);
    setChartBots(getChartBots());
    setShowAddChartForm(false);
    setNewChartBotName('');

    showToast({
      type: 'success',
      title: 'Bot Chart Aktif!',
      message: `Mesin Market Maker untuk ${cleanSym}/USDT (${newBot.mode}) kini aktif menghasilkan pergerakan harga dan volume real-time.`
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-[#0b0e14] border border-neutral-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[92vh] max-h-[880px]">
        
        {/* Header Bar */}
        <div className="px-5 py-3.5 border-b border-neutral-800/80 flex items-center justify-between bg-[#10141d] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/20 rounded-2xl border border-[#00f0ff]/30 text-[#00f0ff]">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-white tracking-tight">
                  Bot Trading & Market Maker Console
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 rounded-full border border-emerald-500/20 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Engine Live
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                Eksekusi otomatis bot memecoin multi-chain dan algoritma market maker chart
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDev && onOpenListingModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenListingModal();
                }}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#17202c] hover:bg-[#1f2c3d] text-[#00f0ff] border border-[#00f0ff]/30 rounded-xl text-xs font-bold transition-all"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>+ Listing Koin</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher (Chart Bot tab strictly reserved for authorized developers) */}
        <div className="px-5 py-2.5 bg-[#0e121a] border-b border-neutral-800/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('signals')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'signals'
                  ? 'bg-gradient-to-r from-[#00f0ff] via-[#00c3ff] to-[#7000ff] text-black shadow-lg shadow-[#00f0ff]/25 font-extrabold'
                  : 'bg-[#151a24] text-neutral-400 hover:text-white hover:bg-[#1c2331]'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Radar Sinyal 100x ($10 ➔ $1k)</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${activeTab === 'signals' ? 'bg-black/20 text-black' : 'bg-[#00f0ff]/20 text-[#00f0ff]'}`}>
                {alphaSignals.length} LIVE
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('onchain_sniper')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'onchain_sniper'
                  ? 'bg-gradient-to-r from-[#00f0ff] via-[#00c3ff] to-[#7000ff] text-black shadow-lg shadow-[#00f0ff]/20 font-extrabold'
                  : 'bg-[#151a24] text-neutral-400 hover:text-white hover:bg-[#1c2331]'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Auto-Sniper On-Chain & Dev Tracker</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${activeTab === 'onchain_sniper' ? 'bg-black/20 text-black' : 'bg-neutral-800 text-neutral-300'}`}>
                {autoSniperConfig.enabled ? 'ONLINE 24/7' : 'STANDBY'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('memecoin')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'memecoin'
                  ? 'bg-gradient-to-r from-[#00e5ff] to-[#00a3ff] text-black shadow-lg shadow-[#00e5ff]/20'
                  : 'bg-[#151a24] text-neutral-400 hover:text-white hover:bg-[#1c2331]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Bot Memecoin Kustom & Grid</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${activeTab === 'memecoin' ? 'bg-black/20 text-black' : 'bg-neutral-800 text-neutral-300'}`}>
                {memecoinBots.length}
              </span>
            </button>

            {isDev && (
              <button
                type="button"
                onClick={() => setActiveTab('chart_bot')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'chart_bot'
                    ? 'bg-gradient-to-r from-[#7000ff] to-[#00f0ff] text-white shadow-lg shadow-[#7000ff]/20'
                    : 'bg-[#151a24] text-neutral-400 hover:text-white hover:bg-[#1c2331]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Bot Chart & Market Maker (Dev)</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${activeTab === 'chart_bot' ? 'bg-white/20 text-white' : 'bg-neutral-800 text-neutral-300'}`}>
                  {chartBots.length}
                </span>
              </button>
            )}
          </div>

          <div className="text-[11px] text-neutral-400 hidden md:flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>Kas Dev Take Profit Fee: <strong className="text-white font-mono">{devFeeConfig.feePercent}%</strong></span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* TAB 0: AI ALPHA SIGNAL RADAR & 100X MOONSHOT NOTIFICATIONS               */}
        {/* ========================================================================= */}
        {activeTab === 'signals' && (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
            <AlphaSignalsRadarTab
              signals={alphaSignals}
              autoSniperConfig={autoSniperConfig}
              onUpdateConfig={handleUpdateSniperConfig}
              onSnipeSignal={handleSnipeSignal}
              onSimulateSignal={handleSimulateSignal}
              copyAddress={copyDevAddress}
              copiedAddress={copiedDevAddress}
            />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 1: AUTONOMOUS ON-CHAIN SNIPER & DEV RUG TRACKER                       */}
        {/* ========================================================================= */}
        {activeTab === 'onchain_sniper' && (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-5">
            
            {/* Top Master Controller Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#0e1624] border border-cyan-500/30 shadow-xl relative">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10 mb-4">
                <div className="flex items-start gap-3">
                  <div className="p-3 bg-cyan-500/10 rounded-2xl border border-cyan-500/30 text-cyan-400 shrink-0">
                    <Radio className={`w-6 h-6 ${autoSniperConfig.enabled ? 'text-cyan-400' : 'text-neutral-400'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-base font-extrabold text-white tracking-tight">
                        Full Otomatis Auto-Sniper On-Chain
                      </h4>
                      <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full flex items-center gap-1.5 ${
                        autoSniperConfig.enabled
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${autoSniperConfig.enabled ? 'bg-emerald-400' : 'bg-neutral-500'}`} />
                        {autoSniperConfig.enabled ? 'RADAR AKTIF 24/7' : 'STANDBY'}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-500/20 text-purple-300 rounded-full border border-purple-500/30">
                        Target Multiplier: {autoSniperConfig.targetMultiplier}x (+{autoSniperConfig.targetMultiplier * 100}%)
                      </span>
                    </div>
                    <p className="text-xs text-neutral-300 mt-1 max-w-2xl leading-relaxed">
                      Sistem autonomous mendeteksi koin baru listing di DEX Solana (Raydium / Pump.fun), Robinhood (Arbitrum Camelot), Base, & BSC. Mengejar multiplier profit ribuan persen dengan filter ketat rekam jejak developer (Rugpull / Safe).
                    </p>
                  </div>
                </div>

                {/* Master Switch Button */}
                <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={handleToggleAutoSniper}
                    className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-lg ${
                      autoSniperConfig.enabled
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/25 hover:from-emerald-300 hover:to-teal-300'
                        : 'bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] text-black shadow-[#00f0ff]/20 hover:opacity-90'
                    }`}
                  >
                    {autoSniperConfig.enabled ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>JEDA AUTO-SNIPER</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-black" />
                        <span>AKTIFKAN FULL OTOMATIS</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Metrics Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-neutral-800/80 text-xs font-mono">
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">Total Koin Di-Snipe</span>
                  <span className="text-white font-extrabold text-sm flex items-center gap-1">
                    <Target className="w-3.5 h-3.5 text-[#00f0ff]" />
                    {autoSniperConfig.totalSnipedTokens} Pasang Koin
                  </span>
                </div>
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">Profit Moonshot Bersih</span>
                  <span className="text-emerald-400 font-extrabold text-sm flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    +${(autoSniperConfig.totalMoonshotProfitUsd || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">Modal per Snipe</span>
                  <span className="text-[#00f0ff] font-extrabold text-sm">
                    ${autoSniperConfig.tradeAmountUsd} USD / Token
                  </span>
                </div>
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">Proteksi Dev Rug-Shield</span>
                  <span className="text-teal-400 font-extrabold text-sm flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5 text-teal-400" />
                    {autoSniperConfig.autoFilterRugs ? 'AKTIF (Skor ≥ 85)' : 'NON-AKTIF'}
                  </span>
                </div>
              </div>
            </div>

            {/* Automation Parameters & Multi-Tier Profit Engine */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#0f141d] border border-neutral-800 space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#00f0ff]" />
                  <h4 className="text-sm font-bold text-white">Parameter Eksekusi Otomatis & Alokasi Modal</h4>
                </div>
                <span className="text-[11px] text-neutral-400">
                  Konfigurasi aman untuk modal kecil hingga besar
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* 1. Target Jaringan Multi-Select */}
                <div className="p-3.5 rounded-xl bg-[#131924] border border-neutral-800/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200">1. Jaringan Target (Multi-Chain)</span>
                    <span className="text-[10px] text-neutral-400 font-mono">DEX Radar</span>
                  </div>
                  <p className="text-[11px] text-neutral-400">Pilih blockchain tempat bot memindai pair baru listing:</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'solana', label: 'Solana (Pump/Raydium)' },
                      { id: 'arbitrum', label: 'Arbitrum (Robinhood)' },
                      { id: 'base-mainnet', label: 'Base Network' },
                      { id: 'bsc', label: 'BSC (PancakeSwap)' }
                    ].map(net => {
                      const isChecked = autoSniperConfig.selectedNetworks.includes(net.id);
                      return (
                        <button
                          key={net.id}
                          type="button"
                          onClick={() => handleToggleSniperNetwork(net.id)}
                          className={`p-2 rounded-lg text-left text-[11px] font-bold border transition-all flex items-center justify-between ${
                            isChecked
                              ? 'bg-[#00f0ff]/10 border-[#00f0ff]/40 text-[#00f0ff]'
                              : 'bg-[#18202d] border-neutral-800 text-neutral-400 hover:text-white'
                          }`}
                        >
                          <span className="truncate">{net.label}</span>
                          <span className={`w-3.5 h-3.5 rounded flex items-center justify-center text-[9px] ${isChecked ? 'bg-[#00f0ff] text-black font-black' : 'border border-neutral-700'}`}>
                            {isChecked ? '✓' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Pilihan Modal (Kecil hingga Besar) */}
                <div className="p-3.5 rounded-xl bg-[#131924] border border-neutral-800/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200">2. Alokasi Modal per Snipe</span>
                    <span className="text-[10px] font-mono text-[#00f0ff] font-bold">${autoSniperConfig.tradeAmountUsd}</span>
                  </div>
                  <p className="text-[11px] text-neutral-400">Tentukan batas nominal modal setiap koin baru:</p>
                  
                  {/* Preset Tiers */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { tier: 'micro', label: '$10', usd: 10 },
                      { tier: 'standard', label: '$50', usd: 50 },
                      { tier: 'pro', label: '$250', usd: 250 },
                      { tier: 'whale', label: '$1000', usd: 1000 }
                    ].map(t => (
                      <button
                        key={t.usd}
                        type="button"
                        onClick={() => handleUpdateSniperConfig({ tradeAmountUsd: t.usd, capitalTier: t.tier as any })}
                        className={`py-1.5 px-1 rounded-lg text-xs font-bold border transition-all text-center ${
                          autoSniperConfig.tradeAmountUsd === t.usd
                            ? 'bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] text-black border-transparent font-black shadow-md'
                            : 'bg-[#18202d] border-neutral-800 text-neutral-300 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-neutral-400 shrink-0">Custom ($):</span>
                      <input
                        type="number"
                        min="5"
                        max="25000"
                        step="5"
                        value={autoSniperConfig.tradeAmountUsd}
                        onChange={e => handleUpdateSniperConfig({ tradeAmountUsd: Math.max(5, parseFloat(e.target.value) || 5) })}
                        className="w-full px-2.5 py-1 bg-[#1a2230] border border-neutral-700 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Target Multiplier Profit (Ribuan Persen) & Dev Rug Filter */}
                <div className="p-3.5 rounded-xl bg-[#131924] border border-neutral-800/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200">3. Target Multiplier Ribuan %</span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold">{autoSniperConfig.targetMultiplier}x Moonshot</span>
                  </div>
                  <p className="text-[11px] text-neutral-400">Pilih target puncak take profit otomatis:</p>
                  
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { mult: 10, label: '10x (+1,000%)' },
                      { mult: 25, label: '25x (+2,500%)' },
                      { mult: 50, label: '50x (+5,000%)' },
                      { mult: 100, label: '100x (+10k%)' }
                    ].map(m => (
                      <button
                        key={m.mult}
                        type="button"
                        onClick={() => handleUpdateSniperConfig({ targetMultiplier: m.mult })}
                        className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition-all text-center ${
                          autoSniperConfig.targetMultiplier === m.mult
                            ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black border-transparent font-black shadow-md'
                            : 'bg-[#18202d] border-neutral-800 text-neutral-300 hover:text-white'
                        }`}
                      >
                        {m.mult}x
                      </button>
                    ))}
                  </div>

                  {/* Dev Rug Shield Toggle */}
                  <label className="flex items-center gap-2 pt-1 text-[11px] text-neutral-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoSniperConfig.autoFilterRugs}
                      onChange={e => handleUpdateSniperConfig({ autoFilterRugs: e.target.checked })}
                      className="rounded border-neutral-700 text-[#00f0ff] focus:ring-[#00f0ff]"
                    />
                    <span className="font-semibold text-teal-300">🛡️ Filter Dev Rug-Shield Wajib (Skor ≥ 85)</span>
                  </label>
                </div>

              </div>

              {/* 3-Tier Multiplier Breakdown Card */}
              <div className="p-3 bg-[#111722] rounded-xl border border-neutral-800/80 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 bg-[#151c2a] rounded-lg border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-bold mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tier 1: Free-Ride Modal (2x / +100%)</span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    Saat koin naik 2x, sistem otomatis menarik 100% modal awal keluar. Sisa koin berjalan bebas risiko (zero-risk moonbag).
                  </p>
                </div>
                <div className="p-2.5 bg-[#151c2a] rounded-lg border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-[#00f0ff] font-bold mb-1">
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Tier 2: Harvest Profit (10x / +1,000%)</span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    Mengunci 50% profit bersih ke kas dompet saat koin mencapai 10x (+1,000%). Kas developer ({devFeeConfig.feePercent}%) dipotong transparan.
                  </p>
                </div>
                <div className="p-2.5 bg-[#151c2a] rounded-lg border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-[#a855f7] font-bold mb-1">
                    <Flame className="w-3.5 h-3.5 text-[#fa3481]" />
                    <span>Tier 3: Apex Trailing (50x-100x Moonshot)</span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    Sisa posisi dibiarkan berlari hingga ribuan persen dengan pengaman Trailing Stop (-12% dari puncak ATH).
                  </p>
                </div>
              </div>

            </div>

            {/* Live On-Chain Tokens Feed & Dev Rug/Safe Tracker */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#0f141d] border border-neutral-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800/80 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#00f0ff]" />
                    <h4 className="text-sm font-bold text-white">Live On-Chain Scanner & Dev Tracker</h4>
                    <span className="px-2 py-0.2 text-[10px] font-bold bg-[#00f0ff]/10 text-[#00f0ff] rounded-full border border-[#00f0ff]/20">
                      {onchainTokens.length} Koin Terpantau
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Memantau pembuatan likuiditas di Raydium, Pump.fun, Camelot (Robinhood), Aerodrome, & PancakeSwap.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* Network Filter Pills */}
                  <div className="flex items-center bg-[#141b27] p-1 rounded-xl border border-neutral-800 text-xs">
                    {['all', 'solana', 'arbitrum', 'base-mainnet', 'bsc'].map(net => (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setSelectedNetworkFilter(net)}
                        className={`px-2.5 py-1 rounded-lg font-bold transition-all text-[11px] capitalize ${
                          selectedNetworkFilter === net
                            ? 'bg-[#00f0ff] text-black shadow-sm'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        {net === 'all' ? 'Semua' : net === 'base-mainnet' ? 'Base' : net}
                      </button>
                    ))}
                  </div>

                  {/* Manual Discovery Trigger */}
                  <button
                    type="button"
                    onClick={handleScanNewPairSimulation}
                    disabled={isScanningNewPair}
                    className="px-3 py-1.5 bg-[#1a2332] hover:bg-[#222e42] text-[#00f0ff] border border-[#00f0ff]/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isScanningNewPair ? 'animate-spin' : ''}`} />
                    <span>+ Pindai Baru</span>
                  </button>
                </div>
              </div>

              {/* Scanned Tokens List */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {onchainTokens
                  .filter(token => selectedNetworkFilter === 'all' || token.networkId === selectedNetworkFilter)
                  .map(token => {
                    const isSafe = token.safetyStatus === 'SAFE';
                    const net = SUPPORTED_NETWORKS[token.networkId];

                    return (
                      <div
                        key={token.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isSafe
                            ? 'bg-[#111722] border-neutral-800 hover:border-[#00f0ff]/40'
                            : 'bg-[#181116] border-rose-900/50 hover:border-rose-600/50'
                        }`}
                      >
                        {/* Token Header */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-black text-white text-base tracking-tight">${token.symbol}</span>
                              <span className="px-2 py-0.2 text-[9px] font-bold bg-[#1a2332] text-neutral-300 rounded border border-neutral-700">
                                {net?.name || token.networkId}
                              </span>
                              <span className="text-[10px] text-neutral-400">
                                {token.dexPlatform}
                              </span>
                            </div>
                            <div className="text-xs text-neutral-400 font-medium">
                              {token.name}
                            </div>
                          </div>

                          {/* Multiplier / Gain Badge */}
                          <div className="text-right">
                            <span className={`text-sm font-black font-mono px-2 py-0.5 rounded-lg inline-block ${
                              token.gainPercent > 0
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}>
                              {token.gainPercent > 0 ? `+${token.gainPercent}%` : `${token.gainPercent}%`}
                              {token.targetMultiplier > 0 && ` (${token.targetMultiplier}x)`}
                            </span>
                            <div className="text-[10px] text-neutral-500 font-mono mt-0.5">
                              MCap: ${token.currentMcapUsd.toLocaleString()}
                            </div>
                          </div>
                        </div>

                        {/* Developer On-Chain Safety & Rug Tracker Box */}
                        <div className={`p-3 rounded-xl border text-xs mb-3 ${
                          isSafe
                            ? 'bg-[#0e1620] border-emerald-500/30 text-emerald-300'
                            : 'bg-[#210e14] border-rose-500/40 text-rose-300'
                        }`}>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5 font-bold">
                              {isSafe ? (
                                <Shield className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <AlertTriangle className="w-4 h-4 text-rose-400" />
                              )}
                              <span>
                                {isSafe
                                  ? `🛡️ SAFE DEV (Skor: ${token.safetyScore}/100)`
                                  : `🚨 RUGPULL DETECTED (Skor: ${token.safetyScore}/100)`}
                              </span>
                            </div>

                            {/* Dev Address with Copy */}
                            <button
                              type="button"
                              onClick={() => copyDevAddress(token.devAddress)}
                              className="px-2 py-0.5 bg-black/40 hover:bg-black/60 rounded text-[10px] font-mono text-neutral-300 flex items-center gap-1 transition-colors"
                              title="Salin Alamat Dev"
                            >
                              <span>Dev: {token.devAddress.slice(0, 6)}...{token.devAddress.slice(-4)}</span>
                              {copiedDevAddress === token.devAddress ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3 text-neutral-400" />
                              )}
                            </button>
                          </div>

                          {/* Security Checklist */}
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono text-neutral-300 mb-2">
                            <div className="flex items-center gap-1">
                              {token.mintAuthorityRevoked ? (
                                <Lock className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Unlock className="w-3 h-3 text-rose-400" />
                              )}
                              <span>Mint Revoked: {token.mintAuthorityRevoked ? '✅ Ya' : '❌ Aktif (Bahaya)'}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              {token.freezeAuthorityDisabled ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <AlertCircle className="w-3 h-3 text-rose-400" />
                              )}
                              <span>Freeze Authority: {token.freezeAuthorityDisabled ? '✅ Mati' : '❌ Aktif (Honeypot)'}</span>
                            </div>
                            <div>
                              <span>LP Terkunci: <strong>{token.lpBurnedPercent}%</strong></span>
                            </div>
                            <div>
                              <span>Top 10 Holders: <strong>{token.top10HoldersPercent}%</strong></span>
                            </div>
                          </div>

                          <div className="text-[10px] text-neutral-400 leading-snug border-t border-white/5 pt-1.5">
                            {token.devHistory.notes} (Riwayat Dev: {token.devHistory.pastTokensCreated} peluncuran, {token.devHistory.rugCount} rugpull).
                          </div>
                        </div>

                        {/* Price & Action Row */}
                        <div className="flex items-center justify-between pt-1 text-xs">
                          <div className="font-mono">
                            <span className="text-[10px] text-neutral-400 block">Harga Saat Ini</span>
                            <span className="text-white font-bold">${token.currentPriceUsd.toFixed(8)}</span>
                          </div>

                          {isSafe ? (
                            <button
                              type="button"
                              onClick={() => handleManualSnipeToken(token)}
                              className="px-4 py-2 bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] hover:opacity-95 text-black font-extrabold rounded-xl text-xs transition-all shadow-md shadow-[#00f0ff]/10 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Zap className="w-3.5 h-3.5 fill-black" />
                              <span>Snipe Sekarang (${autoSniperConfig.tradeAmountUsd})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="px-3.5 py-2 bg-rose-950/40 text-rose-400 border border-rose-800/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-not-allowed opacity-80"
                            >
                              <Shield className="w-3.5 h-3.5" />
                              <span>Ditolak Rug-Shield</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 1: BOT TRADING MEMECOIN                                               */}
        {/* ========================================================================= */}
        {activeTab === 'memecoin' && (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-5">
            
            {/* Top Metrics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 bg-[#121620] border border-neutral-800/80 rounded-2xl">
                <div className="text-[11px] text-neutral-400 font-medium mb-1">Total Profit Bot</div>
                <div className="text-lg font-extrabold text-emerald-400 font-mono flex items-center gap-1">
                  +${totalMemeProfit.toFixed(2)}
                  <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                </div>
              </div>

              <div className="p-3.5 bg-[#121620] border border-neutral-800/80 rounded-2xl">
                <div className="text-[11px] text-neutral-400 font-medium mb-1">Rata-Rata Win Rate</div>
                <div className="text-lg font-extrabold text-[#00f0ff] font-mono">
                  {avgWinRate}%
                </div>
              </div>

              <div className="p-3.5 bg-[#121620] border border-neutral-800/80 rounded-2xl">
                <div className="text-[11px] text-neutral-400 font-medium mb-1">Eksekusi Trade Selesai</div>
                <div className="text-lg font-extrabold text-white font-mono">
                  {totalTrades}
                </div>
              </div>

              <div className="p-3.5 bg-[#121620] border border-neutral-800/80 rounded-2xl">
                <div className="text-[11px] text-neutral-400 font-medium mb-1">Bot Aktif Berjalan</div>
                <div className="text-lg font-extrabold text-white font-mono flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {activeBotsCount} / {memecoinBots.length}
                </div>
              </div>
            </div>

            {/* Developer Take Profit Fee Notice */}
            <div className="p-3 bg-[#111622] border border-neutral-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-[#00f0ff]/10 text-[#00f0ff] rounded-xl border border-[#00f0ff]/20 shrink-0">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>Protokol Fee Developer: {devFeeConfig.feePercent}% pada Take Profit</span>
                    <span className="px-1.5 py-0.2 text-[9px] font-extrabold bg-emerald-500/20 text-emerald-400 rounded-full">
                      Hanya Saat Posisi Untung
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-400">
                    Eksekusi take profit secara otomatis menyetor fee {devFeeConfig.feePercent}% ke Kas Pengembang ({devFeeConfig.feeRecipientAddress.slice(0, 6)}...{devFeeConfig.feeRecipientAddress.slice(-4)}). Posisi rugi/stop loss 100% bebas fee (0%).
                  </div>
                </div>
              </div>
              <div className="px-3 py-1.5 bg-[#171e2c] border border-neutral-700/80 rounded-xl text-right shrink-0">
                <div className="text-[10px] text-neutral-400">Total Kas Dev Terkumpul</div>
                <div className="text-xs font-mono font-bold text-emerald-400">
                  ${devFeeConfig.totalCollectedUsd?.toFixed(2) || '0.00'} USD
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>Daftar Bot Memecoin Aktif</span>
                <span className="text-xs font-normal text-neutral-400">
                  (Otomatis Buy/Sell via DEX Router)
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowAddMemeForm(!showAddMemeForm)}
                className="px-3 py-1.5 bg-[#1a2332] hover:bg-[#233044] text-[#00f0ff] border border-[#00f0ff]/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddMemeForm ? 'Tutup Form' : 'Buat Bot Baru'}</span>
              </button>
            </div>

            {/* Create Bot Accordion Form */}
            {showAddMemeForm && (
              <form onSubmit={handleCreateMemeBot} className="p-4 bg-[#121722] border border-[#00f0ff]/30 rounded-2xl space-y-4 animate-in fade-in">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#00f0ff]" />
                  <span>Konfigurasi Bot Memecoin Baru</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Nama Bot</label>
                    <input
                      type="text"
                      placeholder="misal: Solana Moonshot Sniper"
                      value={newBotName}
                      onChange={e => setNewBotName(e.target.value)}
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Jaringan Eksekusi</label>
                    <select
                      value={newBotNetwork}
                      onChange={e => setNewBotNetwork(e.target.value as NetworkId)}
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    >
                      {Object.entries(SUPPORTED_NETWORKS).map(([id, net]) => (
                        <option key={id} value={id} className="bg-[#161c27] text-white">
                          {net.name} ({net.currencySymbol})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Token Target (Memecoin)</label>
                    <input
                      type="text"
                      placeholder="BONK, PEPE, WIF, BROCK..."
                      value={newBotSymbol}
                      onChange={e => setNewBotSymbol(e.target.value.toUpperCase())}
                      required
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white font-mono placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Strategi Bot</label>
                    <select
                      value={newBotStrategy}
                      onChange={e => setNewBotStrategy(e.target.value as any)}
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    >
                      <option value="sniper">⚡ Auto Sniper (Breakout)</option>
                      <option value="grid_dca">🔄 Grid DCA Scalper (Dip Buy)</option>
                      <option value="momentum">🛡️ Momentum & Anti-Dump</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Modal per Trade ($)</label>
                    <input
                      type="number"
                      value={newBotAmount}
                      onChange={e => setNewBotAmount(e.target.value)}
                      min="5"
                      step="5"
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Take Profit Target (%)</label>
                    <input
                      type="number"
                      value={newBotTp}
                      onChange={e => setNewBotTp(e.target.value)}
                      min="5"
                      step="5"
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs font-mono text-emerald-400 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Stop Loss Proteksi (%)</label>
                    <input
                      type="number"
                      value={newBotSl}
                      onChange={e => setNewBotSl(e.target.value)}
                      min="3"
                      step="1"
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs font-mono text-[#fa3481] focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newBotTrailing}
                      onChange={e => setNewBotTrailing(e.target.checked)}
                      className="rounded border-neutral-700 text-[#00f0ff] focus:ring-[#00f0ff]"
                    />
                    <span>Aktifkan Trailing Stop-Loss (Kunci profit saat token pump)</span>
                  </label>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-gradient-to-r from-[#00e5ff] to-[#00a3ff] text-black font-extrabold text-xs rounded-xl shadow-md hover:from-[#33ebff] transition-all cursor-pointer"
                  >
                    Simpan & Aktifkan Bot
                  </button>
                </div>
              </form>
            )}

            {/* Memecoin Bot Cards List */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {memecoinBots.map(bot => {
                const net = SUPPORTED_NETWORKS[bot.networkId];
                return (
                  <div
                    key={bot.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      bot.isRunning
                        ? 'bg-[#121722] border-[#00f0ff]/30 shadow-md shadow-[#00f0ff]/5'
                        : 'bg-[#0f131a] border-neutral-800 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-white text-sm">{bot.tokenSymbol}</span>
                          <span className="px-1.5 py-0.2 text-[9px] font-bold bg-[#1d2736] text-neutral-300 rounded border border-neutral-700">
                            {net?.name || bot.networkId}
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-400 font-medium truncate max-w-[170px]">
                          {bot.name}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleMemeBot(bot.id)}
                          className={`p-1.5 rounded-lg font-bold text-xs transition-all ${
                            bot.isRunning
                              ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                              : 'bg-neutral-800 text-neutral-400 hover:text-white'
                          }`}
                          title={bot.isRunning ? 'Jeda Bot' : 'Jalankan Bot'}
                        >
                          {bot.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemeBot(bot.id)}
                          className="p-1.5 text-neutral-500 hover:text-[#fa3481] rounded-lg hover:bg-neutral-800 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Bot Parameters */}
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono py-2 border-y border-neutral-800/80 mb-3">
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Modal / Trade</span>
                        <span className="text-white font-bold">${bot.tradeAmountUsd}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Target TP / SL</span>
                        <span className="text-emerald-400 font-bold">+{bot.takeProfitPercent}%</span>{' '}
                        <span className="text-[#fa3481]">-{bot.stopLossPercent}%</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Profit Dihasilkan</span>
                        <span className="text-emerald-400 font-bold">+${(bot.totalProfitUsd || 0).toFixed(2)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Win Rate / Trades</span>
                        <span className="text-[#00f0ff] font-bold">{bot.winRate}%</span>{' '}
                        <span className="text-neutral-400 text-[10px]">({bot.tradesCount}x)</span>
                      </div>
                    </div>

                    {/* Active Position indicator if any */}
                    {bot.activePosition ? (
                      <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between text-[11px] font-mono">
                        <span className="text-emerald-400 flex items-center gap-1">
                          <Activity className="w-3 h-3 animate-spin" />
                          Posisi Terbuka:
                        </span>
                        <span className="text-white font-bold">
                          ${bot.activePosition.entryPrice < 0.01 ? bot.activePosition.entryPrice.toFixed(6) : bot.activePosition.entryPrice.toFixed(4)}
                        </span>
                      </div>
                    ) : (
                      <div className="text-[10px] text-neutral-500 flex items-center gap-1 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-neutral-600" />
                        {bot.isRunning ? 'Memantau sinyal entry DEX...' : 'Status bot sedang dijeda'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Live Real-time Execution Logs */}
            <div className="p-4 bg-[#10141d] border border-neutral-800 rounded-2xl space-y-2">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#00f0ff]" />
                  <span className="text-xs font-bold text-white">Live Execution Terminal (Log Transaksi Real-Time)</span>
                </div>
                <button
                  type="button"
                  onClick={clearBotTradeLogs}
                  className="text-[10px] text-neutral-500 hover:text-white transition-colors"
                >
                  Bersihkan Log
                </button>
              </div>

              <div className="max-h-52 overflow-y-auto space-y-1.5 font-mono text-[11px] custom-scrollbar">
                {tradeLogs.length === 0 ? (
                  <div className="py-6 text-center text-neutral-500 text-xs font-sans">
                    Belum ada log eksekusi perdagangan. Aktifkan salah satu bot untuk mulai eksekusi real-time!
                  </div>
                ) : (
                  tradeLogs.map(log => {
                    const isBuy = log.action === 'BUY';
                    const net = SUPPORTED_NETWORKS[log.networkId];
                    return (
                      <div
                        key={log.id}
                        className="p-2 bg-[#141922] hover:bg-[#18202c] border border-neutral-800/80 rounded-xl flex items-center justify-between transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
                              isBuy ? 'bg-[#00e5ff]/20 text-[#00e5ff]' : 'bg-emerald-500/20 text-emerald-400'
                            }`}
                          >
                            {log.action}
                          </span>
                          <span className="text-white font-bold">{log.tokenSymbol}</span>
                          <span className="text-neutral-500 text-[10px] hidden sm:inline">
                            [{net?.name || log.networkId}]
                          </span>
                          {log.walletDeductedAmount && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30">
                              {log.walletDeductedAmount}
                            </span>
                          )}
                          {log.walletCreditedAmount && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              {log.walletCreditedAmount}
                            </span>
                          )}
                          <span className="text-neutral-400 text-[10px] hidden md:inline truncate max-w-[180px]">
                            {log.reason}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-right">
                          <div>
                            <div className="text-white font-bold">
                              ${log.priceUsd < 0.01 ? log.priceUsd.toFixed(6) : log.priceUsd.toFixed(4)}
                            </div>
                            {log.pnlUsd !== undefined && (
                              <div className="text-[10px] font-bold">
                                {log.devFeeUsd && log.devFeeUsd > 0 ? (
                                  <span className="flex items-center gap-1.5 justify-end">
                                    <span className="text-neutral-400 line-through">${log.pnlUsd.toFixed(2)}</span>
                                    <span className="text-amber-400/90 text-[9px]">Fee -${log.devFeeUsd.toFixed(2)}</span>
                                    <span className="text-emerald-400 font-black">Net +${log.netPnlUsd?.toFixed(2)}</span>
                                  </span>
                                ) : (
                                  <span className={log.pnlUsd >= 0 ? 'text-emerald-400' : 'text-[#fa3481]'}>
                                    {log.pnlUsd >= 0 ? '+' : ''}${log.pnlUsd.toFixed(2)} ({log.pnlPercent?.toFixed(1)}%)
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          {net?.blockExplorerUrl && log.txHash && (
                            <a
                              href={`${net.blockExplorerUrl}/tx/${log.txHash}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-neutral-500 hover:text-[#00f0ff] p-1 rounded hover:bg-neutral-800"
                              title="Lihat On-Chain Explorer"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: BOT CHART & MARKET MAKER                                           */}
        {/* ========================================================================= */}
        {activeTab === 'chart_bot' && (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-5">
            
            {/* Header Description */}
            <div className="p-4 bg-gradient-to-r from-[#171324] to-[#141b27] border border-[#7000ff]/30 rounded-2xl flex items-start gap-3">
              <div className="p-2 bg-[#7000ff]/20 text-[#7000ff] rounded-xl shrink-0 mt-0.5">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white">Mesin Market Maker & Generator Chart Real-Time</h4>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  Bot chart otomatis menggerakkan harga tick-by-tick, menghasilkan pergerakan candlestick hijau/merah realistis,
                  dan memompa volume 24 jam untuk koin kustom Anda atau pasangan futures apa pun.
                </p>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-white flex items-center gap-2">
                <span>Daftar Market Maker Aktif</span>
                <span className="text-xs font-normal text-neutral-400">
                  (Mengendalikan harga di PriceChart & Orderbook)
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowAddChartForm(!showAddChartForm)}
                className="px-3 py-1.5 bg-[#1a2332] hover:bg-[#233044] text-[#00f0ff] border border-[#00f0ff]/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddChartForm ? 'Tutup Form' : '+ Tambah Bot Chart'}</span>
              </button>
            </div>

            {/* Create Chart Bot Accordion Form */}
            {showAddChartForm && (
              <form onSubmit={handleCreateChartBot} className="p-4 bg-[#121722] border border-[#7000ff]/30 rounded-2xl space-y-4 animate-in fade-in">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#7000ff]" />
                  <span>Konfigurasi Bot Chart / Market Maker Baru</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Nama Bot</label>
                    <input
                      type="text"
                      placeholder="misal: BROCK Bullish Pump Engine"
                      value={newChartBotName}
                      onChange={e => setNewChartBotName(e.target.value)}
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#7000ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Pasangan Koin (Target)</label>
                    <select
                      value={newChartSymbol}
                      onChange={e => setNewChartSymbol(e.target.value)}
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#7000ff]"
                    >
                      {availablePairs.map(p => (
                        <option key={p.symbol} value={p.baseSymbol} className="bg-[#161c27] text-white">
                          {p.symbol} ({p.name})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Mode Pergerakan</label>
                    <select
                      value={newChartMode}
                      onChange={e => setNewChartMode(e.target.value as any)}
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#7000ff]"
                    >
                      <option value="bullish_pump">🟢 Bullish Pump (Green Candle Maker)</option>
                      <option value="organic_mm">🌊 Organic Market Maker (Dua Arah)</option>
                      <option value="high_volatility">⚡ High Volatility (Whale Waves)</option>
                      <option value="consolidation">📊 Consolidation (Sideways)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Kecepatan Tick</label>
                    <select
                      value={newChartSpeed}
                      onChange={e => setNewChartSpeed(e.target.value as any)}
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs text-white focus:outline-none focus:border-[#7000ff]"
                    >
                      <option value="fast">Cepat (1 Detik)</option>
                      <option value="medium">Sedang (2 Detik)</option>
                      <option value="slow">Halus (5 Detik)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Volatilitas Per Tick (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={newChartVol}
                      onChange={e => setNewChartVol(e.target.value)}
                      min="0.2"
                      max="10"
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-[#7000ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">Injeksi Volume per Tick ($)</label>
                    <input
                      type="number"
                      step="500"
                      value={newChartVolumeUsd}
                      onChange={e => setNewChartVolumeUsd(e.target.value)}
                      min="500"
                      className="w-full px-3 py-2 bg-[#161c27] border border-neutral-700 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-[#7000ff]"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-gradient-to-r from-[#7000ff] to-[#00f0ff] text-white font-extrabold text-xs rounded-xl shadow-md hover:opacity-90 transition-all cursor-pointer"
                  >
                    Mulai Market Maker
                  </button>
                </div>
              </form>
            )}

            {/* Chart Bots Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {chartBots.map(bot => {
                return (
                  <div
                    key={bot.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      bot.isRunning
                        ? 'bg-[#121622] border-[#7000ff]/40 shadow-md shadow-[#7000ff]/5'
                        : 'bg-[#0f131a] border-neutral-800 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-white text-sm">{bot.pairSymbol}</span>
                          <span
                            className={`px-1.5 py-0.2 text-[9px] font-bold rounded ${
                              bot.mode === 'bullish_pump'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : bot.mode === 'high_volatility'
                                ? 'bg-[#fa3481]/20 text-[#fa3481]'
                                : 'bg-[#00e5ff]/20 text-[#00e5ff]'
                            }`}
                          >
                            {bot.mode.replace('_', ' ').toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-400 font-medium truncate max-w-[170px]">
                          {bot.name}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleChartBot(bot.id)}
                          className={`p-1.5 rounded-lg font-bold text-xs transition-all ${
                            bot.isRunning
                              ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                              : 'bg-neutral-800 text-neutral-400 hover:text-white'
                          }`}
                          title={bot.isRunning ? 'Jeda Bot Chart' : 'Jalankan Bot Chart'}
                        >
                          {bot.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteChartBot(bot.id)}
                          className="p-1.5 text-neutral-500 hover:text-[#fa3481] rounded-lg hover:bg-neutral-800 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Bot Parameters */}
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono py-2 border-y border-neutral-800/80 mb-3">
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Total Tick Engine</span>
                        <span className="text-white font-bold">{bot.totalTicks} Ticks</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Volatilitas / Tick</span>
                        <span className="text-[#00f0ff] font-bold">±{bot.volatilityPercent}%</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Volume Market Maker 24H</span>
                        <span className="text-emerald-400 font-bold">
                          ${((bot.totalVolumeSimulatedUsd || 0) / 1000).toFixed(1)}k
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-500 block">Kecepatan Eksekusi</span>
                        <span className="text-neutral-300 font-bold capitalize">{bot.intensity}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-neutral-400 flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            bot.isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-600'
                          }`}
                        />
                        {bot.isRunning ? 'Sedang Memompa Chart...' : 'Dijeda'}
                      </span>
                      {bot.targetPriceUsd && (
                        <span className="text-[10px] text-neutral-500">
                          Target: ${bot.targetPriceUsd}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer info banner */}
        <div className="px-5 py-2.5 bg-[#090c12] border-t border-neutral-800/60 flex items-center justify-between text-xs text-neutral-500 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Algoritma aktif di background untuk seluruh koin & jaringan</span>
          </div>
          <span className="font-mono text-[10px]">BaseRocky Engine v4.2</span>
        </div>
      </div>
    </div>
  );
};
