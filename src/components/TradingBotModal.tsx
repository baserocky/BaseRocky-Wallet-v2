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
  AlertTriangle,
  RotateCcw,
  Globe,
  Filter,
  Wallet
} from 'lucide-react';
import { NativeBridge } from '../services/nativeBridge';
import { adminFetch, isAdminSessionActiveSync } from '../services/adminAuthService';
import confetti from 'canvas-confetti';
import {
  MemecoinBotConfig,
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
  getBotTradeLogs,
  clearBotTradeLogs,
  purgeSimulatedTradeLogsAndTransactions,
  getAllFuturesPairs,
  getBotDevFeeConfig,
  getOnChainTokens,
  saveOnChainTokens,
  getAutoSniperConfig,
  saveAutoSniperConfig,
  toggleAutoSniper,
  scanRealOnChainTokens,
  resetAutoSniperMetricsToReal,
  refreshOnChainAlphaSignals,
  snipeTokenManually,
  getAlphaSignals,
  saveAlphaSignals,
  snipeAlphaSignal,
  executeSubVaultAutonomousTrade,
  executeBotManualSell,
  getOrCreateBotSubVaultCredentials
} from '../services/tradingBotService';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { NetworkId } from '../types';
import { useWallet } from '../context/WalletContext';
import { isAuthorizedDeveloperWallet } from '../services/developerAuth';
import { AlphaSignalsRadarTab, getDexSwapUrl } from './AlphaSignalsRadarTab';
import { executeWeb3OnChainTx } from '../services/web3Connect';
import { FomoLiveChartModal, FomoTokenTarget } from './FomoLiveChartModal';

interface TradingBotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenListingModal?: () => void;
  initialTab?: 'signals' | 'onchain_sniper' | 'memecoin' | 'listing';
  isDeveloper?: boolean;
  onOpenFomoChart?: (token: any) => void;
}

export const TradingBotModal: React.FC<TradingBotModalProps> = ({
  isOpen,
  onClose,
  onOpenListingModal,
  initialTab = 'signals',
  isDeveloper = false,
  onOpenFomoChart
}) => {
  const { activeNetworkId, showToast, activeAccount, settings, updateSettings, language, t, refreshBalances, saveAccountTokenBalance, tokens, totalPortfolioUsd, livePrices } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';
  const toggleLanguage = () => updateSettings({ language: isId ? 'en' : 'id' });

  const isDev =
    isDeveloper ||
    isAdminSessionActiveSync() ||
    (isAuthorizedDeveloperWallet(activeAccount?.address, settings?.protocolFee?.feeRecipientAddress) && !settings?.hideDeveloperMode);

  // Live on-chain balance state for Bot Modal Header & Tabs
  const activeCurrencySym = React.useMemo(() => {
    const net = (activeNetworkId && activeNetworkId !== 'all') ? activeNetworkId : 'arbitrum';
    return SUPPORTED_NETWORKS[net]?.currencySymbol || (net === 'solana' ? 'SOL' : 'ETH');
  }, [activeNetworkId]);

  const displayAccountShort = React.useMemo(() => {
    if (!activeAccount?.address) return '0x...';
    return `${activeAccount.address.slice(0, 4)}...${activeAccount.address.slice(-4)}`;
  }, [activeAccount?.address]);

  const [modalLiveNativeBal, setModalLiveNativeBal] = useState<string>('0.8500');
  const [modalLiveUsdtBal, setModalLiveUsdtBal] = useState<string>('250.00');

  const syncModalBalances = React.useCallback(() => {
    try {
      const net = (activeNetworkId && activeNetworkId !== 'all') ? activeNetworkId : 'arbitrum';
      const sym = SUPPORTED_NETWORKS[net]?.currencySymbol || (net === 'solana' ? 'SOL' : 'ETH');
      const isSol = net === 'solana';

      if (tokens && tokens.length > 0) {
        const foundNative = tokens.find(t => (t.symbol === sym || (isSol && t.symbol === 'SOL')) && (t.networkId === net || t.isNative));
        if (foundNative && parseFloat(foundNative.balance || '0') > 0) {
          setModalLiveNativeBal(parseFloat(foundNative.balance).toFixed(4));
        }
        const foundUsdt = tokens.find(t => (t.symbol === 'USDT' || t.symbol === 'USDC') && (net === 'all' || !t.networkId || t.networkId === net));
        if (foundUsdt && parseFloat(foundUsdt.balance || '0') > 0) {
          setModalLiveUsdtBal(parseFloat(foundUsdt.balance).toFixed(2));
        }
      }

      const raw = localStorage.getItem('baserocky_balances_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        const normAddr = activeAccount?.address?.toLowerCase();
        for (const k of [normAddr, activeAccount?.address]) {
          if (!k) continue;
          const natVal = parsed[k]?.[net]?.[sym] || (isSol ? parsed[k]?.['solana']?.['SOL'] : null);
          if (natVal !== undefined && parseFloat(natVal) >= 0) {
            setModalLiveNativeBal(parseFloat(natVal).toFixed(4));
            break;
          }
        }
        for (const k of [normAddr, activeAccount?.address]) {
          if (!k) continue;
          const uVal = parsed[k]?.[net]?.['USDT'] || parsed[k]?.['arbitrum']?.['USDT'] || parsed[k]?.['solana']?.['USDC'];
          if (uVal !== undefined && parseFloat(uVal) >= 0) {
            setModalLiveUsdtBal(parseFloat(uVal).toFixed(2));
            break;
          }
        }
      }
    } catch {}
  }, [activeAccount?.address, activeNetworkId, tokens]);

  useEffect(() => {
    syncModalBalances();
  }, [syncModalBalances]);

  useEffect(() => {
    const handleBalancesUpdated = (e: any) => {
      const detail = e.detail;
      if (detail) {
        if (detail.symbol === activeCurrencySym && detail.balance) {
          setModalLiveNativeBal(detail.balance);
        }
        if ((detail.symbol === 'USDT' || detail.symbol === 'USDC') && detail.balance) {
          setModalLiveUsdtBal(detail.balance);
        }
      }
      syncModalBalances();
    };

    const handleSnipeExecuted = (e: any) => {
      const detail = e.detail;
      if (detail?.amountUsd) {
        setModalLiveUsdtBal(prev => {
          const num = parseFloat(prev || '250.00');
          return Math.max(0, num - detail.amountUsd).toFixed(2);
        });
      }
      if (detail?.newBalFormatted && detail?.targetToken === activeCurrencySym) {
        setModalLiveNativeBal(detail.newBalFormatted);
      }
    };

    window.addEventListener('baserocky_balances_updated', handleBalancesUpdated);
    window.addEventListener('baserocky_snipe_executed', handleSnipeExecuted);
    return () => {
      window.removeEventListener('baserocky_balances_updated', handleBalancesUpdated);
      window.removeEventListener('baserocky_snipe_executed', handleSnipeExecuted);
    };
  }, [activeCurrencySym, syncModalBalances]);

  // FOMO Real-time Chart state
  const [internalFomoTarget, setInternalFomoTarget] = useState<FomoTokenTarget | null>(null);
  const [showInternalFomoModal, setShowInternalFomoModal] = useState<boolean>(false);

  const handleOpenFomoChart = (tokenTarget: FomoTokenTarget) => {
    if (onOpenFomoChart) {
      onOpenFomoChart(tokenTarget);
    } else {
      setInternalFomoTarget(tokenTarget);
      setShowInternalFomoModal(true);
    }
  };

  const [activeTab, setActiveTab] = useState<'signals' | 'onchain_sniper' | 'memecoin'>(
    initialTab === 'memecoin'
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
  const [tradeLogs, setTradeLogs] = useState<BotTradeLog[]>(() => getBotTradeLogs());
  const [availablePairs, setAvailablePairs] = useState(() => getAllFuturesPairs());

  // Form toggles
  const [showAddMemeForm, setShowAddMemeForm] = useState(false);

  // New Memecoin Bot Form State
  const [newBotName, setNewBotName] = useState('');
  const [newBotNetwork, setNewBotNetwork] = useState<NetworkId>((activeNetworkId && activeNetworkId !== 'all') ? activeNetworkId : 'arbitrum');
  const [newBotSymbol, setNewBotSymbol] = useState('BONK');
  const [newBotLogoUrl, setNewBotLogoUrl] = useState('');
  const [newBotContractAddress, setNewBotContractAddress] = useState('');
  const [newBotStrategy, setNewBotStrategy] = useState<'sniper' | 'grid_dca' | 'momentum'>('sniper');
  const [newBotAmount, setNewBotAmount] = useState('2');
  const [newBotTp, setNewBotTp] = useState('40');
  const [newBotSl, setNewBotSl] = useState('15');
  const [newBotTrailing, setNewBotTrailing] = useState(true);

  // Memecoin Tab UI Filters & Search
  const [memeSearchQuery, setMemeSearchQuery] = useState('');
  const [memeNetworkFilter, setMemeNetworkFilter] = useState<string>('all');
  const [tradeLogFilter, setTradeLogFilter] = useState<'all' | 'BUY' | 'SELL'>('all');

  // Synchronize activeTab with initialTab when opened
  useEffect(() => {
    if (isOpen && initialTab) {
      if (initialTab === 'memecoin' || initialTab === 'onchain_sniper' || initialTab === 'signals') {
        setActiveTab(initialTab);
      }
    }
  }, [isOpen, initialTab]);

  // Real-time event listeners
  useEffect(() => {
    if (!isOpen) return;

    // Refresh data on open in background smoothly
    const initTimer = setTimeout(() => {
      setTradeLogs(getBotTradeLogs());
      setMemecoinBots(getMemecoinBots());
      setDevFeeConfig(getBotDevFeeConfig());
      setOnchainTokens(getOnChainTokens());
      setAutoSniperConfig(getAutoSniperConfig());
      setAlphaSignals(getAlphaSignals());
    }, 100);

    const handleBotsUpdated = () => {
      setMemecoinBots(getMemecoinBots());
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
    window.addEventListener('bot-log-added', handleLogAdded);
    window.addEventListener('futures-pairs-updated', handlePairsUpdated);
    window.addEventListener('bot-dev-fee-updated', handleDevFeeUpdated);
    window.addEventListener('onchain-tokens-updated', handleOnchainUpdated);
    window.addEventListener('auto-sniper-updated', handleAutoSniperUpdated);
    window.addEventListener('alpha-signals-updated', handleAlphaSignalsUpdated);
    window.addEventListener('alpha-signal-triggered', handleAlphaSignalsUpdated);

    // Refresh logs periodically while open with lightweight interval only when tab is visible
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setTradeLogs(getBotTradeLogs());
      setMemecoinBots(getMemecoinBots());
      setAutoSniperConfig(getAutoSniperConfig());
    }, 12000);

    return () => {
      clearTimeout(initTimer);
      window.removeEventListener('memecoin-bots-updated', handleBotsUpdated);
      window.removeEventListener('bot-log-added', handleLogAdded);
      window.removeEventListener('futures-pairs-updated', handlePairsUpdated);
      window.removeEventListener('bot-dev-fee-updated', handleDevFeeUpdated);
      window.removeEventListener('onchain-tokens-updated', handleOnchainUpdated);
      window.removeEventListener('auto-sniper-updated', handleAutoSniperUpdated);
      window.removeEventListener('alpha-signals-updated', handleAlphaSignalsUpdated);
      window.removeEventListener('alpha-signal-triggered', handleAlphaSignalsUpdated);
      clearInterval(interval);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Auto-Sniper Handlers
  const handleToggleAutoSniper = () => {
    const nextState = toggleAutoSniper();
    setAutoSniperConfig(getAutoSniperConfig());
    showToast({
      type: 'info',
      title: isId
        ? (nextState ? '⚡ Auto-Sniper On-Chain Aktif' : 'Auto-Sniper Dijeda')
        : (nextState ? '⚡ On-Chain Auto-Sniper Active' : 'Auto-Sniper Paused'),
      message: isId
        ? (nextState
            ? 'Mesin autonomous sedang memindai mempool DEX (Solana, Robinhood/Arbitrum, Base, BSC) untuk koin baru listing dengan dev aman!'
            : 'Auto-Sniper dijeda sementara.')
        : (nextState
            ? 'Autonomous engine is scanning DEX mempools (Solana, Robinhood/Arbitrum, Base, BSC) for safe new listings!'
            : 'Auto-Sniper temporarily paused.')
    });
  };

  const handleUpdateSniperConfig = (partial: Partial<AutoSniperConfig>) => {
    const updated = { ...autoSniperConfig, ...partial };
    setAutoSniperConfig(updated);
    saveAutoSniperConfig(updated);
    if (isAdminSessionActiveSync()) {
      void adminFetch('/api/bot/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial)
      }).catch(() => {});
    }
  };

  const handleToggleSniperNetwork = (netId: string) => {
    let current = [...autoSniperConfig.selectedNetworks];
    if (current.includes(netId)) {
      if (current.length === 1) {
        showToast({
          type: 'warning',
          title: isId ? 'Minimal 1 Jaringan' : 'Minimum 1 Network',
          message: isId ? 'Pilih minimal satu jaringan untuk auto-sniper.' : 'Select at least one network for auto-sniper.'
        });
        return;
      }
      current = current.filter(id => id !== netId);
    } else {
      current.push(netId);
    }
    handleUpdateSniperConfig({ selectedNetworks: current });
  };

  const handleScanRealNewPairs = async () => {
    setIsScanningNewPair(true);
    try {
      const netToScan = selectedNetworkFilter !== 'all' ? selectedNetworkFilter : undefined;
      const updated = await scanRealOnChainTokens(netToScan);
      setOnchainTokens(updated);
      showToast({
        type: 'success',
        title: '📡 Radar DexScreener Live',
        message: isId
          ? 'Koin nyata on-chain berhasil disinkronkan langsung dari DEX live pool!'
          : 'Authentic on-chain coins synced directly from live DEX pools!'
      });
    } catch (e: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Sinkron DEX' : 'DEX Sync Failed',
        message: isId ? 'Tidak dapat menghubungkan ke API DexScreener.' : 'Could not connect to DexScreener API.'
      });
    } finally {
      setIsScanningNewPair(false);
    }
  };

  const handleResetMetrics = () => {
    const updatedCfg = resetAutoSniperMetricsToReal();
    setAutoSniperConfig(updatedCfg);
    setTradeLogs([]);
    showToast({
      type: 'info',
      title: isId ? 'Metrik Direset' : 'Metrics Reset',
      message: isId ? 'Statistik dan data simulasi telah dibersihkan. Memulai dari 0 koin riil.' : 'Simulation data cleared. Starting from 0 real tokens baseline.'
    });
  };

  const handlePurgeFakeHistory = () => {
    const res = purgeSimulatedTradeLogsAndTransactions();
    setTradeLogs(getBotTradeLogs());
    showToast({
      type: 'info',
      title: isId ? '🧹 Riwayat Palsu Dibersihkan' : '🧹 Mock History Purged',
      message: isId
        ? `Riwayat transaksi palsu/simulasi telah dibersihkan (${res.clearedLogsCount} log, ${res.clearedTxsCount} tx).`
        : `Fake/simulated trade history purged (${res.clearedLogsCount} logs, ${res.clearedTxsCount} txs).`
    });
  };

  const handleManualSnipeToken = (token: OnChainMemecoinToken) => {
    const res = snipeTokenManually(token.id, autoSniperConfig.tradeAmountUsd);
    setTradeLogs(getBotTradeLogs());
    setAutoSniperConfig(getAutoSniperConfig());
    refreshBalances(true);
    showToast({
      type: res.success ? 'success' : 'error',
      title: res.success ? (isId ? `🎯 Snipe Berhasil: $${token.symbol}` : `🎯 Snipe Success: $${token.symbol}`) : (isId ? 'Snipe Ditolak' : 'Snipe Rejected'),
      message: res.message
    });
  };

  const copyDevAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopiedDevAddress(addr);
    setTimeout(() => setCopiedDevAddress(null), 2000);
    showToast({
      type: 'info',
      title: isId ? 'Alamat Disalin' : 'Address Copied',
      message: isId ? 'Alamat pengembang on-chain telah disalin ke papan klip.' : 'On-chain developer address copied to clipboard.'
    });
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
          message: isId
            ? `Sub-Vault Bot (${subVaultCreds.address.slice(0, 6)}...${subVaultCreds.address.slice(-4)}) sedang menandatangani transaksi swap ke DEX Router...`
            : `Bot Sub-Vault (${subVaultCreds.address.slice(0, 6)}...${subVaultCreds.address.slice(-4)}) is signing the DEX Router swap transaction...`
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
          refreshBalances(true);
          showToast({
            type: 'success',
            title: isId ? '⚡ Transaksi Ditandatangani Otomatis On-Chain!' : '⚡ Transaction Auto-Signed On-Chain!',
            message: isId
              ? `Koin: $${sig.tokenSymbol} | TxHash: ${autoResult.txHash.slice(0, 10)}... Saldo on-chain terpotong -$${capitalUsd}.00 USD.`
              : `Token: $${sig.tokenSymbol} | TxHash: ${autoResult.txHash.slice(0, 10)}... Wallet balance debited -$${capitalUsd}.00 USD.`
          });
          return;
        }
      }

      // 2. JIKA SUB-VAULT AUTO-SIGN NONAKTIF: Gunakan pop-up dompet Web3 manual (MetaMask / Rabby)
      showToast({
        type: 'info',
        title: isId ? `⚡ Memulai Transaksi On-Chain: $${sig.tokenSymbol}` : `⚡ Starting On-Chain Tx: $${sig.tokenSymbol}`,
        message: isId
          ? `Menghubungi DEX Router ${sig.networkName}... Buka dompet Web3 Anda jika muncul permintaan konfirmasi.`
          : `Connecting to ${sig.networkName} DEX Router... Open your Web3 wallet if prompted.`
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
        refreshBalances(true);
        showToast({
          type: 'success',
          title: isId ? `⚡ Transaksi On-Chain Terkonfirmasi: $${sig.tokenSymbol}` : `⚡ On-Chain Tx Confirmed: $${sig.tokenSymbol}`,
          message: isId
            ? `TxHash: ${onchainResult.txHash?.slice(0, 10)}... Saldo on-chain terpotong $${capitalUsd}.`
            : `TxHash: ${onchainResult.txHash?.slice(0, 10)}... On-chain balance debited $${capitalUsd}.`
        });
        if (onchainResult.explorerUrl) {
          window.open(onchainResult.explorerUrl, '_blank');
        }
        return;
      }

      // 2. Jika pengguna menolak transaksi di dompet
      if (onchainResult.error?.includes('dibatalkan') || onchainResult.error?.toLowerCase().includes('cancelled') || onchainResult.error?.toLowerCase().includes('rejected')) {
        showToast({
          type: 'error',
          title: isId ? 'Transaksi On-Chain Dibatalkan' : 'On-Chain Transaction Cancelled',
          message: onchainResult.error
        });
        return;
      }

      // 3. Jika browser belum memiliki ekstensi Web3 terpasang, buka DEX resmi secara langsung
      if (onchainResult.error === 'NO_WEB3_WALLET' || onchainResult.error === 'NO_SOLANA_WALLET') {
        showToast({
          type: 'info',
          title: isId ? 'Membuka DEX Resmi...' : 'Opening Official DEX...',
          message: isId
            ? 'Dompet browser tidak terdeteksi. Mengarahkan Anda ke portal DEX resmi agar transaksi swap 100% terjadi on-chain.'
            : 'Browser wallet extension not detected. Redirecting to the official DEX portal for 100% on-chain swap.'
        });
        const dexUrl = getDexSwapUrl(sig);
        window.open(dexUrl, '_blank');
        // Catat transaksi
        snipeAlphaSignal(sig.id, capitalUsd, sig);
        setAlphaSignals(getAlphaSignals());
        setTradeLogs(getBotTradeLogs());
        setAutoSniperConfig(getAutoSniperConfig());
        refreshBalances(true);
        return;
      }

      // 4. Jika terjadi error on-chain lain
      showToast({
        type: 'error',
        title: isId ? 'Eksekusi On-Chain Gagal' : 'On-Chain Execution Failed',
        message: onchainResult.error || (isId ? 'Gagal mengirim transaksi ke jaringan.' : 'Failed to broadcast transaction.')
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Eksekusi On-Chain Gagal' : 'On-Chain Execution Failed',
        message: err.message || (isId ? 'Kesalahan koneksi blockchain.' : 'Blockchain connection error.')
      });
    }
  };

  const handleRefreshRealSignals = async () => {
    try {
      const signals = await refreshOnChainAlphaSignals();
      setAlphaSignals(signals);
      showToast({
        type: 'info',
        title: isId ? '🎯 Sinyal Real Memecoin Disinkronkan' : '🎯 Real Memecoin Signals Synced',
        message: isId
          ? `Menampilkan ${signals.length} koin nyata on-chain dari DexScreener. Data live tersinkronisasi.`
          : `Displaying ${signals.length} authentic on-chain tokens from DexScreener. Live data synced.`
      });
    } catch (e) {
      setAlphaSignals(getAlphaSignals());
    }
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
      type: isNowRunning ? 'success' : 'info',
      title: isId
        ? (isNowRunning ? 'Bot Berhasil Dijalankan' : 'Bot Berhasil Dijeda')
        : (isNowRunning ? 'Bot Activated' : 'Bot Paused'),
      message: isId
        ? (isNowRunning ? 'Bot trading aktif memonitor pergerakan pasar & likuiditas DEX.' : 'Eksekusi transaksi otomatis bot sementara dijeda.')
        : (isNowRunning ? 'Trading bot is actively monitoring market moves & DEX liquidity.' : 'Automated bot execution temporarily paused.')
    });
  };

  const handleDeleteMemeBot = (botId: string) => {
    deleteMemecoinBot(botId);
    setMemecoinBots(getMemecoinBots());
    showToast({
      type: 'info',
      title: isId ? 'Bot Dihapus' : 'Bot Deleted',
      message: isId ? 'Konfigurasi bot memecoin telah berhasil dihapus.' : 'Memecoin bot configuration has been removed.'
    });
  };

  const handleManualSellBot = (botId: string) => {
    NativeBridge.hapticFeedback('medium');
    const res = executeBotManualSell(botId, 100);
    setMemecoinBots(getMemecoinBots());
    setTradeLogs(getBotTradeLogs());
    if (res.success) {
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      showToast({
        type: 'success',
        title: isId ? '🔥 Penjualan Token Berhasil!' : '🔥 Market Sell Executed!',
        message: res.message
      });
      if (refreshBalances) refreshBalances(true);
    } else {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Menjual' : 'Sell Failed',
        message: res.message
      });
    }
  };

  const POPULAR_MEME_PRESETS = [
    {
      symbol: 'BONK',
      name: 'Bonk',
      network: 'solana' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/solana/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263.png',
      address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
    },
    {
      symbol: 'DARK',
      name: 'DarkRoute',
      network: 'robinhood-chain' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/arbitrum/0xebb4c5b97e4117e30ec82ce025e6f21dded05436.png',
      address: '0xebB4C5B97E4117e30EC82ce025E6f21dded05436'
    },
    {
      symbol: 'PEPE',
      name: 'Pepe',
      network: 'arbitrum' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/ethereum/0x6982508145454ce325ddbe47a25d4ec3d2311933.png',
      address: '0x25d887Ce7a35172C62FeBFD67a1856620DAEbDF0'
    },
    {
      symbol: 'BRETT',
      name: 'Brett',
      network: 'base-mainnet' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/base/0x532f27101965dd16442e59d40670faf5ebb142e4.png',
      address: '0x532f27101965dd16442e59d40670faf5ebb142e4'
    },
    {
      symbol: 'MOODENG',
      name: 'Moo Deng',
      network: 'solana' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/solana/ED5nyyWEzpPPiWimP8vYm7sD7TD3LAt3Q3gRTWHzPJBY.png',
      address: 'ED5nyyWEzpPPiWimP8vYm7sD7TD3LAt3Q3gRTWHzPJBY'
    },
    {
      symbol: 'PNUT',
      name: 'Peanut Squirrel',
      network: 'solana' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/solana/2qEHjNzTKUexVEgTJ8Z4ZG2Bp28Vu628JddBpPump.png',
      address: '2qEHjNzTKUexVEgTJ8Z4ZG2Bp28Vu628JddBpPump'
    },
    {
      symbol: 'WIF',
      name: 'dogwifhat',
      network: 'solana' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/solana/EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm.png',
      address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm'
    },
    {
      symbol: 'DOGE',
      name: 'Dogecoin',
      network: 'bsc' as NetworkId,
      logoUrl: 'https://dd.dexscreener.com/ds-data/tokens/bsc/0xba2ae424d960c26247dd6c32edc70b295c744c43.png',
      address: '0xba2ae424d960c26247dd6c32edc70b295c744c43'
    }
  ];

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
      tokenAddress: newBotContractAddress.trim() || undefined,
      logoUrl: newBotLogoUrl.trim() || undefined,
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
    setNewBotLogoUrl('');
    setNewBotContractAddress('');

    showToast({
      type: 'success',
      title: isId ? 'Bot Berhasil Dibuat!' : 'Bot Successfully Created!',
      message: isId
        ? `Bot "${newBot.name}" telah aktif dan siap mengeksekusi order di jaringan ${SUPPORTED_NETWORKS[newBotNetwork]?.name}.`
        : `Bot "${newBot.name}" is now active and ready for execution on ${SUPPORTED_NETWORKS[newBotNetwork]?.name}.`
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-[#0b0e14] border border-neutral-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[92vh] max-h-[880px]">
        
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-neutral-800/80 flex items-center justify-between bg-[#0e131d] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-gradient-to-br from-[#00f0ff]/20 via-[#3b82f6]/15 to-[#7000ff]/20 rounded-2xl border border-[#00f0ff]/30 text-[#00f0ff] shrink-0 shadow-sm shadow-[#00f0ff]/10">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-white tracking-tight truncate">
                  {isId ? 'Konsol Bot Trading & Auto-Sniper' : 'Trading Bot & Auto-Sniper Console'}
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 rounded-full border border-emerald-500/30 flex items-center gap-1 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isId ? 'Mesin Aktif' : 'Engine Live'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-neutral-400 truncate max-w-xs sm:max-w-xl">
                {isId ? 'Eksekusi otomatis bot memecoin multi-chain & sinyal radar alpha on-chain 24/7' : '24/7 multi-chain memecoin bot execution & on-chain alpha radar signals'}
              </p>
            </div>
          </div>

          {/* Live On-Chain Saldo Pill in Bot Modal Header */}
          <div className="hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#0c1524] border border-cyan-500/35 shadow-inner shrink-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Wallet className="w-3.5 h-3.5" />
            </div>
            <div className="text-right">
              <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider flex items-center justify-end gap-1">
                <span>{isId ? 'Saldo On-Chain:' : 'On-Chain Balance:'}</span>
                <span className="text-cyan-400 font-mono font-black">{displayAccountShort}</span>
              </div>
              <div className="text-xs font-mono font-black text-white flex items-center gap-1.5">
                <span className="text-emerald-400">{modalLiveNativeBal} {activeCurrencySym}</span>
                <span className="text-slate-600">•</span>
                <span className="text-cyan-300 font-bold">${modalLiveUsdtBal} USDT</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('selection');
                refreshBalances(true);
                syncModalBalances();
              }}
              className="p-1 text-slate-400 hover:text-cyan-300 rounded hover:bg-slate-800 transition-colors cursor-pointer"
              title={isId ? 'Segarkan Saldo Realtime' : 'Refresh Realtime Balance'}
            >
              <RefreshCw className="w-3 h-3 text-cyan-400" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isDev && onOpenListingModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenListingModal();
                }}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#17202c] hover:bg-[#1f2c3d] text-[#00f0ff] border border-[#00f0ff]/30 rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>{isId ? '+ Listing Koin' : '+ List Coin'}</span>
              </button>
            )}

            {/* Language Switcher Pill */}
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                toggleLanguage();
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#141b27] hover:bg-[#1c2637] border border-slate-700/80 text-xs font-mono transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
              title={isId ? 'Ganti ke Bahasa Inggris' : 'Ganti ke Bahasa Indonesia'}
            >
              <Globe className="w-3.5 h-3.5 text-[#00f0ff]" />
              <div className="flex items-center gap-0.5 text-[11px] font-bold">
                <span className={isId ? 'text-[#00f0ff] font-extrabold' : 'text-slate-400'}>ID</span>
                <span className="text-slate-600">/</span>
                <span className={!isId ? 'text-[#00f0ff] font-extrabold' : 'text-slate-400'}>EN</span>
              </div>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Saldo Bar */}
        <div className="md:hidden px-3.5 py-1.5 bg-[#0a101b] border-b border-neutral-800/80 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2 text-slate-300 text-[11px] flex-wrap">
            <Wallet className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="text-slate-400 font-bold">{isId ? 'Saldo On-Chain:' : 'On-Chain:'}</span>
            <span className="text-emerald-400 font-black">{modalLiveNativeBal} {activeCurrencySym}</span>
            <span className="text-slate-600">•</span>
            <span className="text-cyan-300 font-bold">${modalLiveUsdtBal} USDT</span>
          </div>
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('selection');
              refreshBalances(true);
              syncModalBalances();
            }}
            className="p-1 text-slate-400 hover:text-cyan-300 rounded shrink-0 cursor-pointer"
            title={isId ? 'Segarkan Saldo' : 'Refresh Balance'}
          >
            <RefreshCw className="w-3 h-3 text-cyan-400" />
          </button>
        </div>

        {/* Tab Switcher - Smooth Horizontal Scrollable Bar */}
        <div className="px-3 sm:px-5 py-2 bg-[#090d15] border-b border-neutral-800/70 flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('signals')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'signals'
                  ? 'bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-purple-500/20 text-cyan-300 border border-cyan-400/50 shadow-sm shadow-cyan-500/20 font-black'
                  : 'bg-[#121722] text-slate-400 hover:text-white hover:bg-[#18202e] border border-slate-800/80'
              }`}
            >
              <Target className={`w-3.5 h-3.5 ${activeTab === 'signals' ? 'text-cyan-300' : 'text-slate-400'}`} />
              <span>{isId ? 'Radar Sinyal 100x ($10 ➔ $1.000)' : '100x Signal Radar ($10 ➔ $1K)'}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${activeTab === 'signals' ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40' : 'bg-slate-800 text-slate-400'}`}>
                {alphaSignals.length} LIVE
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('onchain_sniper')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'onchain_sniper'
                  ? 'bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-purple-500/20 text-cyan-300 border border-cyan-400/50 shadow-sm shadow-cyan-500/20 font-black'
                  : 'bg-[#121722] text-slate-400 hover:text-white hover:bg-[#18202e] border border-slate-800/80'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${activeTab === 'onchain_sniper' ? 'text-cyan-300' : 'text-slate-400'}`} />
              <span>{isId ? 'Auto-Sniper On-Chain & Anti-Rug' : 'On-Chain Auto-Sniper & Anti-Rug'}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${activeTab === 'onchain_sniper' ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40' : 'bg-slate-800 text-slate-400'}`}>
                {autoSniperConfig.enabled ? 'ONLINE 24/7' : (isId ? 'SIAGA' : 'STANDBY')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('memecoin')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'memecoin'
                  ? 'bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-purple-500/20 text-cyan-300 border border-cyan-400/50 shadow-sm shadow-cyan-500/20 font-black'
                  : 'bg-[#121722] text-slate-400 hover:text-white hover:bg-[#18202e] border border-slate-800/80'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 ${activeTab === 'memecoin' ? 'text-cyan-300' : 'text-slate-400'}`} />
              <span>{isId ? 'Bot Trading Memecoin & Grid DCA' : 'Memecoin Trading & Grid DCA Bots'}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${activeTab === 'memecoin' ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40' : 'bg-slate-800 text-slate-400'}`}>
                {memecoinBots.length}
              </span>
            </button>

            {/* Quick FOMO Live Chart Terminal Button */}
            <button
              type="button"
              onClick={() => {
                const target = alphaSignals[0];
                if (target) {
                  handleOpenFomoChart({
                    symbol: target.tokenSymbol,
                    name: target.tokenName,
                    networkId: target.networkId,
                    networkName: target.networkName,
                    contractAddress: target.contractAddress,
                    devAddress: target.devAddress,
                    dexPlatform: target.dexPlatform,
                    priceUsd: target.currentPriceUsd,
                    change24h: target.gainPercent,
                    marketCapUsd: target.marketCapUsd,
                    liquidityUsd: target.liquidityUsd,
                    volume24hUsd: target.volume24hUsd,
                    lpLockPercent: target.lpLockPercentage,
                    isNewlyAddedLiquidity: target.isNewlyAddedLiquidity,
                    liquidityAddedAt: target.liquidityAddedAt,
                    logoUrl: target.logoUrl,
                    takeProfitPercent: target.targetMultiplier * 10,
                    stopLossPercent: 15
                  });
                }
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 bg-gradient-to-r from-purple-500/20 via-pink-500/15 to-cyan-500/20 hover:from-purple-500/30 hover:to-cyan-500/30 text-cyan-300 border border-cyan-400/40 shadow-sm active:scale-95 cursor-pointer"
              title={isId ? 'Buka Terminal Grafik FOMO Realtime (Candlestick, Ticking Price & Live Tape)' : 'Open Realtime FOMO Chart Terminal (Candlestick, Ticking Price & Live Tape)'}
            >
              <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>{isId ? '📈 Terminal FOMO' : '📈 FOMO Terminal'}</span>
            </button>
          </div>

          <div className="text-[11px] text-neutral-400 hidden lg:flex items-center gap-2 shrink-0">
            <Shield className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>{isId ? 'Fee Pengembang Take Profit:' : 'Dev Fee:'} <strong className="text-white font-mono">{devFeeConfig.feePercent}%</strong></span>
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
              onSimulateSignal={handleRefreshRealSignals}
              copyAddress={copyDevAddress}
              copiedAddress={copiedDevAddress}
              onOpenFomoChart={handleOpenFomoChart}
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
                        {isId ? 'Auto-Sniper On-Chain & Pelindung Anti-Rug' : 'Autonomous On-Chain Auto-Sniper & Anti-Rug'}
                      </h4>
                      <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full flex items-center gap-1.5 ${
                        autoSniperConfig.enabled
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${autoSniperConfig.enabled ? 'bg-emerald-400' : 'bg-neutral-500'}`} />
                        {autoSniperConfig.enabled ? (isId ? 'RADAR AKTIF 24/7' : 'RADAR ACTIVE 24/7') : (isId ? 'SIAGA' : 'STANDBY')}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-500/20 text-purple-300 rounded-full border border-purple-500/30">
                        {isId ? 'Target Multiplier:' : 'Target Multiplier:'} {autoSniperConfig.targetMultiplier}x (+{autoSniperConfig.targetMultiplier * 100}%)
                      </span>
                    </div>
                    <p className="text-xs text-neutral-300 mt-1 max-w-2xl leading-relaxed">
                      {isId
                        ? 'Sistem autonomous mendeteksi koin baru listing di DEX Solana (Raydium / Pump.fun), Robinhood (Arbitrum Camelot), Base, & BSC. Mengejar multiplier profit ribuan persen dengan filter ketat rekam jejak developer (Rugpull / Safe).'
                        : 'Autonomous system detecting fresh listings across Solana (Raydium / Pump.fun), Robinhood (Arbitrum Camelot), Base, & BSC DEXes. Pursuing moonshot multipliers with strict developer track record audits (Rugpull / Safe).'}
                    </p>
                  </div>
                </div>

                {/* Master Switch Button */}
                <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={handleToggleAutoSniper}
                    className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-lg active:scale-95 ${
                      autoSniperConfig.enabled
                        ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-black shadow-emerald-500/25 hover:from-emerald-300 hover:to-teal-300'
                        : 'bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] text-black shadow-[#00f0ff]/20 hover:opacity-90'
                    }`}
                  >
                    {autoSniperConfig.enabled ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>{isId ? 'JEDA AUTO-SNIPER' : 'PAUSE AUTO-SNIPER'}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-black" />
                        <span>{isId ? 'AKTIFKAN AUTO-SNIPER' : 'ACTIVATE AUTONOMOUS'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Metrics Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-neutral-800/80 text-xs font-mono">
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-cyan-500/30 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-slate-400 block mb-0.5">{isId ? 'Saldo On-Chain Siap Pakai' : 'Available On-Chain Balance'}</span>
                  <span className="text-emerald-400 font-extrabold text-xs flex items-center gap-1 truncate" title={`${modalLiveNativeBal} ${activeCurrencySym} • $${modalLiveUsdtBal} USDT`}>
                    <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{modalLiveNativeBal} {activeCurrencySym}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-cyan-300">${modalLiveUsdtBal}</span>
                  </span>
                </div>
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">{isId ? 'Total Koin Di-Snipe' : 'Total Tokens Sniped'}</span>
                  <span className="text-white font-extrabold text-sm flex items-center gap-1">
                    <Target className="w-3.5 h-3.5 text-[#00f0ff]" />
                    {autoSniperConfig.totalSnipedTokens} {isId ? 'Pasang Koin' : 'Pairs'}
                  </span>
                </div>
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">{isId ? 'Profit Moonshot Bersih' : 'Net Moonshot Profit'}</span>
                  <span className="text-emerald-400 font-extrabold text-sm flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    +${(autoSniperConfig.totalMoonshotProfitUsd || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">{isId ? 'Modal per Snipe' : 'Capital per Snipe'}</span>
                  <span className="text-[#00f0ff] font-extrabold text-sm">
                    ${autoSniperConfig.tradeAmountUsd} USD / Token
                  </span>
                </div>
                <div className="p-2.5 bg-[#090d14]/70 rounded-xl border border-neutral-800 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-neutral-400 block mb-0.5">{isId ? 'Proteksi Dev Rug-Shield' : 'Dev Rug-Shield'}</span>
                  <span className="text-teal-400 font-extrabold text-sm flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5 text-teal-400" />
                    {autoSniperConfig.autoFilterRugs ? (isId ? 'AKTIF (Skor ≥ 85)' : 'ACTIVE (Score ≥ 85)') : (isId ? 'NON-AKTIF' : 'DISABLED')}
                  </span>
                </div>
              </div>

              {/* Reset to 0 real metrics button */}
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleResetMetrics}
                  className="text-[11px] text-neutral-400 hover:text-cyan-400 flex items-center gap-1 transition-colors px-2 py-1 rounded-lg hover:bg-neutral-800/50 cursor-pointer"
                  title={isId ? 'Hapus riwayat simulasi dan mulai ulang metrik riil dari 0 koin' : 'Reset metrics to clean 0 coins baseline'}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isId ? 'Atur Ulang Metrik (0 Koin)' : 'Reset Metrics (0 Coins)'}</span>
                </button>
              </div>
            </div>

            {/* Automation Parameters & Multi-Tier Profit Engine */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#0f141d] border border-neutral-800 space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-800/80 pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#00f0ff]" />
                  <h4 className="text-sm font-bold text-white">{isId ? 'Parameter Eksekusi Otomatis & Alokasi Modal' : 'Autonomous Execution Parameters & Capital Allocation'}</h4>
                </div>
                <span className="text-[11px] text-neutral-400">
                  {isId ? 'Konfigurasi aman untuk modal kecil hingga besar' : 'Safe configuration for small to large capital'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* 1. Target Jaringan Multi-Select */}
                <div className="p-3.5 rounded-xl bg-[#131924] border border-neutral-800/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200">{isId ? '1. Jaringan Target (Multi-Chain)' : '1. Target Networks (Multi-Chain)'}</span>
                    <span className="text-[10px] text-neutral-400 font-mono">DEX Radar</span>
                  </div>
                  <p className="text-[11px] text-neutral-400">{isId ? 'Pilih blockchain tempat bot memindai pair baru listing:' : 'Select blockchains for newly listed pair scanning:'}</p>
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
                    <span className="text-xs font-bold text-neutral-200">{isId ? '2. Alokasi Modal per Snipe' : '2. Capital Allocation per Snipe'}</span>
                    <span className="text-[10px] font-mono text-[#00f0ff] font-bold">${autoSniperConfig.tradeAmountUsd}</span>
                  </div>
                  <p className="text-[11px] text-neutral-400">{isId ? 'Tentukan batas nominal modal setiap koin baru:' : 'Set capital limit for each newly sniped coin:'}</p>
                  
                  {/* Preset Tiers */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { tier: 'nano', label: '$1', usd: 1 },
                      { tier: 'micro', label: '$2 (~0.01 SOL)', usd: 2 },
                      { tier: 'standard', label: '$10', usd: 10 },
                      { tier: 'pro', label: '$50', usd: 50 }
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
                      <span className="text-[11px] text-neutral-400 shrink-0">{isId ? 'Kustom ($):' : 'Custom ($):'}</span>
                      <input
                        type="number"
                        min="1"
                        max="25000"
                        step="1"
                        value={autoSniperConfig.tradeAmountUsd}
                        onChange={e => handleUpdateSniperConfig({ tradeAmountUsd: Math.max(1, parseFloat(e.target.value) || 1) })}
                        className="w-full px-2.5 py-1 bg-[#1a2230] border border-neutral-700 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Target Multiplier Profit (Ribuan Persen) & Dev Rug Filter */}
                <div className="p-3.5 rounded-xl bg-[#131924] border border-neutral-800/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200">{isId ? '3. Target Multiplier Profit' : '3. Profit Multiplier Target'}</span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold">{autoSniperConfig.targetMultiplier}x Moonshot</span>
                  </div>
                  <p className="text-[11px] text-neutral-400">{isId ? 'Pilih target puncak take profit otomatis:' : 'Select peak take-profit target for auto-exit:'}</p>
                  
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
                    <span className="font-semibold text-teal-300">{isId ? '🛡️ Filter Dev Rug-Shield Wajib (Skor ≥ 85)' : '🛡️ Enforce Dev Rug-Shield Filter (Score ≥ 85)'}</span>
                  </label>
                </div>

              </div>

              {/* 3-Tier Multiplier Breakdown Card */}
              <div className="p-3 bg-[#111722] rounded-xl border border-neutral-800/80 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 bg-[#151c2a] rounded-lg border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-bold mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isId ? 'Tier 1: Free-Ride Modal (2x / +100%)' : 'Tier 1: Free-Ride Capital (2x / +100%)'}</span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    {isId
                      ? 'Saat koin naik 2x, sistem otomatis menarik 100% modal awal keluar. Sisa koin berjalan bebas risiko (zero-risk moonbag).'
                      : 'When coin doubles (2x), system pulls out 100% of initial capital. Remaining coins run as a zero-risk moonbag.'}
                  </p>
                </div>
                <div className="p-2.5 bg-[#151c2a] rounded-lg border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-[#00f0ff] font-bold mb-1">
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>{isId ? 'Tier 2: Panen Profit (10x / +1,000%)' : 'Tier 2: Harvest Profit (10x / +1,000%)'}</span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    {isId
                      ? `Mengunci 50% profit bersih ke kas dompet saat koin mencapai 10x (+1,000%). Kas developer (${devFeeConfig.feePercent}%) dipotong transparan.`
                      : `Locks 50% net profit back to wallet when coin reaches 10x (+1,000%). Developer fee (${devFeeConfig.feePercent}%) applied transparently.`}
                  </p>
                </div>
                <div className="p-2.5 bg-[#151c2a] rounded-lg border border-neutral-800">
                  <div className="flex items-center gap-1.5 text-[#a855f7] font-bold mb-1">
                    <Flame className="w-3.5 h-3.5 text-[#fa3481]" />
                    <span>{isId ? 'Tier 3: Apex Trailing (50x-100x Moonshot)' : 'Tier 3: Apex Trailing (50x-100x Moonshot)'}</span>
                  </div>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    {isId
                      ? 'Sisa posisi dibiarkan berlari hingga ribuan persen dengan pengaman Trailing Stop (-12% dari puncak ATH).'
                      : 'Remaining position runs for thousands of percent with dynamic trailing stop protection (-12% from ATH peak).'}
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
                    <h4 className="text-sm font-bold text-white">{isId ? 'Pemindai On-Chain & Pelacak Dev Real-Time' : 'Live On-Chain Scanner & Dev Tracker'}</h4>
                    <span className="px-2 py-0.2 text-[10px] font-bold bg-[#00f0ff]/10 text-[#00f0ff] rounded-full border border-[#00f0ff]/20">
                      {onchainTokens.length} {isId ? 'Koin Terpantau' : 'Tokens Tracked'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {isId
                      ? 'Memantau pembuatan likuiditas di Raydium, Pump.fun, Camelot (Robinhood), Aerodrome, & PancakeSwap.'
                      : 'Tracking liquidity deployment on Raydium, Pump.fun, Camelot (Robinhood), Aerodrome, & PancakeSwap.'}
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
                        {net === 'all' ? (isId ? 'Semua' : 'All') : net === 'base-mainnet' ? 'Base' : net}
                      </button>
                    ))}
                  </div>

                  {/* Manual Discovery Trigger */}
                  <button
                    type="button"
                    onClick={handleScanRealNewPairs}
                    disabled={isScanningNewPair}
                    className="px-3 py-1.5 bg-[#1a2332] hover:bg-[#222e42] text-[#00f0ff] border border-[#00f0ff]/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isScanningNewPair ? 'animate-spin' : ''}`} />
                    <span>{isId ? '+ Pindai DEX Sekarang' : '+ Scan Live DEX'}</span>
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
                        {/* Token Header with Logo */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/20 border border-[#00f0ff]/30 flex items-center justify-center overflow-hidden shrink-0">
                              {token.logoUrl ? (
                                <img
                                  src={token.logoUrl}
                                  alt={token.symbol}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <span className="font-black text-xs text-[#00f0ff]">${token.symbol.slice(0, 3)}</span>
                              )}
                            </div>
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
                                  ? (isId ? `🛡️ DEV AMAN (Skor: ${token.safetyScore}/100)` : `🛡️ SAFE DEV (Score: ${token.safetyScore}/100)`)
                                  : (isId ? `🚨 RISIKO RUGPULL (Skor: ${token.safetyScore}/100)` : `🚨 RUGPULL RISK (Score: ${token.safetyScore}/100)`)}
                              </span>
                            </div>

                            {/* Dev Address with Copy */}
                            <button
                              type="button"
                              onClick={() => copyDevAddress(token.devAddress)}
                              className="px-2 py-0.5 bg-black/40 hover:bg-black/60 rounded text-[10px] font-mono text-neutral-300 flex items-center gap-1 transition-colors"
                              title={isId ? 'Salin Alamat Dev' : 'Copy Dev Address'}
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
                              <span>
                                {isId ? 'Otoritas Mint: ' : 'Mint Authority: '}
                                {token.mintAuthorityRevoked
                                  ? (isId ? '✅ Dicabut' : '✅ Revoked')
                                  : (isId ? '❌ Aktif (Risiko)' : '❌ Active (Risk)')}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              {token.freezeAuthorityDisabled ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <AlertCircle className="w-3 h-3 text-rose-400" />
                              )}
                              <span>
                                {isId ? 'Otoritas Freeze: ' : 'Freeze Authority: '}
                                {token.freezeAuthorityDisabled
                                  ? (isId ? '✅ Dinonaktifkan' : '✅ Disabled')
                                  : (isId ? '❌ Aktif (Risiko)' : '❌ Active (Honeypot)')}
                              </span>
                            </div>
                            <div>
                              <span>{isId ? 'Likuiditas Terkunci: ' : 'LP Locked: '}<strong>{token.lpBurnedPercent}%</strong></span>
                            </div>
                            <div>
                              <span>{isId ? 'Pemegang 10 Besar: ' : 'Top 10 Holders: '}<strong>{token.top10HoldersPercent}%</strong></span>
                            </div>
                          </div>

                          <div className="text-[10px] text-neutral-400 leading-snug border-t border-white/5 pt-1.5">
                            {token.devHistory.notes} ({isId ? 'Riwayat Dev:' : 'Dev History:'} {token.devHistory.pastTokensCreated} {isId ? 'peluncuran' : 'launches'}, {token.devHistory.rugCount} rugpull).
                          </div>
                        </div>

                        {/* Price & Action Row */}
                        <div className="flex items-center justify-between pt-1 text-xs">
                          <div className="font-mono">
                            <span className="text-[10px] text-neutral-400 block">{isId ? 'Harga Terkini' : 'Current Price'}</span>
                            <span className="text-white font-bold">${token.currentPriceUsd.toFixed(8)}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenFomoChart({
                                symbol: token.symbol,
                                name: token.name,
                                networkId: token.networkId,
                                contractAddress: token.address,
                                devAddress: token.devAddress,
                                dexPlatform: token.dexPlatform,
                                priceUsd: token.currentPriceUsd,
                                change24h: token.gainPercent,
                                marketCapUsd: token.currentMcapUsd,
                                liquidityUsd: token.initialLiquidityUsd,
                                lpLockPercent: token.lpBurnedPercent,
                                isNewlyAddedLiquidity: true,
                                takeProfitPercent: token.targetMultiplier ? token.targetMultiplier * 10 : 40,
                                stopLossPercent: 15,
                                logoUrl: token.logoUrl
                              })}
                              className="px-3 py-2 bg-[#121a28] hover:bg-[#1a2538] border border-cyan-500/40 text-cyan-300 font-bold rounded-xl text-xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-sm"
                              title={isId ? 'Buka Terminal Grafik FOMO Realtime' : 'Open Realtime FOMO Chart Terminal'}
                            >
                              <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                              <span>{isId ? '📊 Grafik FOMO On-Chain' : '📊 FOMO Chart'}</span>
                            </button>

                            {isSafe ? (
                              <button
                                type="button"
                                onClick={() => handleManualSnipeToken(token)}
                                className="px-4 py-2 bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] hover:opacity-95 text-black font-extrabold rounded-xl text-xs transition-all shadow-md shadow-[#00f0ff]/10 flex items-center gap-1.5 cursor-pointer active:scale-95"
                              >
                                <Zap className="w-3.5 h-3.5 fill-black" />
                                <span>{isId ? `Snipe Sekarang ($${autoSniperConfig.tradeAmountUsd})` : `Snipe Now ($${autoSniperConfig.tradeAmountUsd})`}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="px-3.5 py-2 bg-rose-950/40 text-rose-400 border border-rose-800/40 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-not-allowed opacity-80"
                              >
                                <Shield className="w-3.5 h-3.5" />
                                <span>{isId ? 'Dicegah oleh Rug-Shield' : 'Blocked by Rug-Shield'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* ========================================================================= */}
        {/* TAB 2: BOT TRADING MEMECOIN & GRID DCA                                    */}
        {/* ========================================================================= */}
        {activeTab === 'memecoin' && (() => {
          const filteredMemecoinBots = memecoinBots.filter(bot => {
            const matchesNetwork = memeNetworkFilter === 'all' || bot.networkId === memeNetworkFilter;
            const matchesQuery = !memeSearchQuery.trim() ||
              bot.tokenSymbol.toLowerCase().includes(memeSearchQuery.toLowerCase().trim()) ||
              bot.name.toLowerCase().includes(memeSearchQuery.toLowerCase().trim());
            return matchesNetwork && matchesQuery;
          });

          const filteredTradeLogs = tradeLogs.filter(log => {
            if (tradeLogFilter === 'all') return true;
            return log.action === tradeLogFilter;
          });

          return (
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-5">
              {/* Top Summary Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="p-3.5 bg-[#0a111e] border border-cyan-500/30 hover:border-cyan-500/50 rounded-2xl transition-all shadow-sm col-span-2 sm:col-span-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] text-slate-400 font-medium">
                      {isId ? 'Saldo Dompet On-Chain' : 'On-Chain Wallet Balance'}
                    </span>
                    <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="text-base font-extrabold text-emerald-400 font-mono truncate">
                    {modalLiveNativeBal} {activeCurrencySym}
                  </div>
                  <span className="text-[11px] font-bold text-cyan-300 block mt-0.5 font-mono">
                    ${modalLiveUsdtBal} USDT
                  </span>
                </div>

                <div className="p-3.5 bg-[#0f1522] border border-emerald-500/25 hover:border-emerald-500/40 rounded-2xl transition-all shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] text-neutral-400 font-medium">
                      {isId ? 'Total Keuntungan Realisasi' : 'Total Realized Profit'}
                    </span>
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="text-xl font-extrabold text-emerald-400 font-mono flex items-center gap-1">
                    +${totalMemeProfit.toFixed(2)}
                  </div>
                  <span className="text-[10px] text-neutral-500 block mt-0.5">
                    {isId ? 'Akumulasi seluruh bot aktif' : 'Accumulated across all bots'}
                  </span>
                </div>

                <div className="p-3.5 bg-[#0f1522] border border-cyan-500/25 hover:border-cyan-500/40 rounded-2xl transition-all shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] text-neutral-400 font-medium">
                      {isId ? 'Rata-Rata Win Rate' : 'Average Win Rate'}
                    </span>
                    <Target className="w-3.5 h-3.5 text-cyan-400" />
                  </div>
                  <div className="text-xl font-extrabold text-[#00f0ff] font-mono">
                    {avgWinRate}%
                  </div>
                  <span className="text-[10px] text-neutral-500 block mt-0.5">
                    {isId ? 'Tingkat kesuksesan order' : 'Successful trade ratio'}
                  </span>
                </div>

                <div className="p-3.5 bg-[#0f1522] border border-neutral-800 hover:border-neutral-700 rounded-2xl transition-all shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] text-neutral-400 font-medium">
                      {isId ? 'Total Transaksi Selesai' : 'Completed Trades'}
                    </span>
                    <Activity className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <div className="text-xl font-extrabold text-white font-mono">
                    {totalTrades}
                  </div>
                  <span className="text-[10px] text-neutral-500 block mt-0.5">
                    {isId ? 'Eksekusi buy & sell on-chain' : 'On-chain buy & sell orders'}
                  </span>
                </div>

                <div className="p-3.5 bg-[#0f1522] border border-neutral-800 hover:border-neutral-700 rounded-2xl transition-all shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] text-neutral-400 font-medium">
                      {isId ? 'Bot Aktif Beroperasi' : 'Active Running Bots'}
                    </span>
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="text-xl font-extrabold text-white font-mono flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {activeBotsCount} / {memecoinBots.length}
                  </div>
                  <span className="text-[10px] text-neutral-500 block mt-0.5">
                    {isId ? 'Mesin monitoring 24/7' : '24/7 monitoring engine'}
                  </span>
                </div>
              </div>

              {/* Developer Take Profit Fee Protocol Notice */}
              <div className="p-3.5 bg-[#0e1420] border border-cyan-500/20 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[#00f0ff]/10 text-[#00f0ff] rounded-xl border border-[#00f0ff]/25 shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                      <span>
                        {isId
                          ? `Fee Protokol: ${devFeeConfig.feePercent}% saat Take Profit`
                          : `Protocol Fee: ${devFeeConfig.feePercent}% on Take Profit`}
                      </span>
                      <span className="px-2 py-0.5 text-[9px] font-extrabold bg-emerald-500/20 text-emerald-300 rounded-full border border-emerald-500/30">
                        {isId ? 'Hanya Saat Posisi Untung (Profit)' : 'Profitable Positions Only'}
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                      {isId
                        ? `Setiap eksekusi take profit yang menghasilkan keuntungan secara otomatis menyalurkan fee protokol ${devFeeConfig.feePercent}% ke Kas Pengembang (${devFeeConfig.feeRecipientAddress.slice(0, 6)}...${devFeeConfig.feeRecipientAddress.slice(-4)}). Posisi rugi atau stop loss 100% bebas biaya (0% fee).`
                        : `Each profitable take profit trade automatically routes a ${devFeeConfig.feePercent}% protocol fee to the Developer Treasury (${devFeeConfig.feeRecipientAddress.slice(0, 6)}...${devFeeConfig.feeRecipientAddress.slice(-4)}). Stop losses and break-even trades are 100% fee-free (0% fee).`}
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1.5 bg-[#141b27] border border-neutral-700/80 rounded-xl text-right shrink-0">
                  <div className="text-[10px] text-neutral-400 font-medium">
                    {isId ? 'Total Fee Terkumpul' : 'Dev Treasury Collected'}
                  </div>
                  <div className="text-xs font-mono font-bold text-emerald-400">
                    ${devFeeConfig.totalCollectedUsd?.toFixed(2) || '0.00'} USD
                  </div>
                </div>
              </div>

              {/* Bot Control & Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                  <div className="text-sm font-extrabold text-white flex items-center gap-2">
                    <span>{isId ? 'Bot Memecoin & Auto-Sniper' : 'Active Memecoin & Grid Bots'}</span>
                    <span className="text-xs font-normal text-neutral-400 hidden md:inline">
                      {isId ? '(Eksekusi Otomatis Beli & Jual di DEX On-Chain)' : '(Automated Buy/Sell via On-Chain DEX Routers)'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {isId
                      ? 'Kelola bot trading per token, tentukan alokasi modal, target profit & stop loss, serta pantau eksekusi live di router DEX.'
                      : 'Manage per-token trading bots, configure trade size, TP/SL targets, and monitor live DEX executions.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddMemeForm(!showAddMemeForm)}
                  className="px-3.5 py-2 bg-gradient-to-r from-cyan-500/20 via-sky-500/20 to-purple-500/20 hover:from-cyan-500/30 hover:to-purple-500/30 text-cyan-300 border border-cyan-400/40 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showAddMemeForm ? (isId ? 'Tutup Formulir' : 'Close Form') : (isId ? '+ Buat Bot Baru' : '+ Create New Bot')}</span>
                </button>
              </div>

              {/* Search & Network Filter Pills */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-2.5 bg-[#0c111a] border border-neutral-800/80 rounded-2xl">
                {/* Search Input */}
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memeSearchQuery}
                    onChange={e => setMemeSearchQuery(e.target.value)}
                    placeholder={isId ? 'Cari bot berdasarkan simbol token, nama koin...' : 'Search bot by symbol, name...'}
                    className="w-full pl-9 pr-3 py-1.5 bg-[#121824] border border-neutral-700/80 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-cyan-400 transition-colors"
                  />
                  {memeSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setMemeSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white text-xs cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Network Filter Pills */}
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                  <Filter className="w-3.5 h-3.5 text-neutral-500 ml-1 mr-0.5 shrink-0 hidden sm:inline" />
                  {[
                    { id: 'all', label: isId ? 'Semua Jaringan' : 'All Networks' },
                    { id: 'solana', label: 'Solana' },
                    { id: 'arbitrum', label: 'Arbitrum' },
                    { id: 'base-mainnet', label: 'Base' },
                    { id: 'bsc', label: 'BSC' }
                  ].map(net => {
                    const isSelected = memeNetworkFilter === net.id;
                    return (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() => setMemeNetworkFilter(net.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-cyan-500 text-black font-extrabold shadow-sm'
                            : 'bg-[#151c28] hover:bg-[#1a2332] text-neutral-400 hover:text-white border border-neutral-800'
                        }`}
                      >
                        {net.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Create Bot Accordion Form */}
              {showAddMemeForm && (
                <form onSubmit={handleCreateMemeBot} className="p-4 sm:p-5 bg-[#0e1420] border border-cyan-500/35 rounded-2xl space-y-4 shadow-xl animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#00f0ff]" />
                      <span>{isId ? 'Konfigurasi Bot Memecoin & Auto-Sniper Baru' : 'Configure New Memecoin & Grid Bot'}</span>
                    </div>
                    <span className="text-[10px] text-neutral-400">
                      {isId ? 'Langsung aktif dan memantau setelah disimpan' : 'Automatically active once saved'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">
                        {isId ? 'Nama Bot' : 'Bot Name'}
                      </label>
                      <input
                        type="text"
                        placeholder={isId ? 'Contoh: Solana Moonshot Sniper' : 'e.g. Solana Moonshot Sniper'}
                        value={newBotName}
                        onChange={e => setNewBotName(e.target.value)}
                        className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff] transition-colors"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">
                        {isId ? 'Jaringan Eksekusi' : 'Execution Network'}
                      </label>
                      <select
                        value={newBotNetwork}
                        onChange={e => setNewBotNetwork(e.target.value as NetworkId)}
                        className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs text-white focus:outline-none focus:border-[#00f0ff] transition-colors"
                      >
                        {Object.entries(SUPPORTED_NETWORKS).map(([id, net]) => (
                          <option key={id} value={id} className="bg-[#141b27] text-white">
                            {net.name} ({net.currencySymbol})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">
                        {isId ? 'Token Target (Memecoin)' : 'Target Token (Memecoin)'}
                      </label>
                      <input
                        type="text"
                        placeholder={isId ? 'Simbol koin: BONK, PEPE, WIF...' : 'BONK, PEPE, WIF, BRETT...'}
                        value={newBotSymbol}
                        onChange={e => setNewBotSymbol(e.target.value.toUpperCase())}
                        required
                        className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs text-white font-mono placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff] transition-colors"
                      />
                    </div>
                  </div>

                  {/* Logo URL & Contract Address Input Section */}
                  <div className="p-3.5 rounded-2xl bg-[#080d16] border border-cyan-500/25 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{isId ? 'Logo Koin & Alamat Smart Contract (CA)' : 'Token Logo & Contract Details'}</span>
                      </label>
                      {newBotLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setNewBotLogoUrl('')}
                          className="text-[10px] font-semibold text-rose-400 hover:text-rose-300 hover:underline cursor-pointer"
                        >
                          {isId ? 'Hapus Logo' : 'Remove Logo'}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <span className="text-[11px] font-semibold text-neutral-300 block mb-1">
                          {isId ? 'Tautan Logo (URL HTTPS)' : 'Image Logo URL (HTTPS Link)'}
                        </span>
                        <div className="flex items-center gap-2">
                          <div className="w-10 h-10 rounded-xl bg-[#141b27] border border-neutral-700 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                            {newBotLogoUrl ? (
                              <img
                                src={newBotLogoUrl}
                                alt="Logo Preview"
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  (e.currentTarget as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <span className="text-neutral-500 text-[9px] font-bold">Logo</span>
                            )}
                          </div>
                          <input
                            type="url"
                            placeholder={isId ? 'https://.../logo.png atau klik preset di bawah' : 'https://.../logo.png or select preset below'}
                            value={newBotLogoUrl}
                            onChange={e => setNewBotLogoUrl(e.target.value)}
                            className="flex-1 px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
                          />
                        </div>
                      </div>

                      <div>
                        <span className="text-[11px] font-semibold text-neutral-300 block mb-1">
                          {isId ? 'Alamat Smart Contract (CA On-Chain)' : 'On-Chain Contract Address (Optional)'}
                        </span>
                        <input
                          type="text"
                          placeholder={isId ? '0x... atau mint address Solana' : '0x... or Solana mint address'}
                          value={newBotContractAddress}
                          onChange={e => setNewBotContractAddress(e.target.value)}
                          className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                    </div>

                    {/* 1-Click Preset Token & Logo Chips */}
                    <div>
                      <span className="text-[10px] font-bold text-neutral-400 block mb-1.5">
                        {isId ? 'Preset Memecoin Populer (1-Klik Isi Otomatis):' : 'Quick Popular Presets (1-Click Fill):'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {POPULAR_MEME_PRESETS.map(preset => (
                          <button
                            key={preset.symbol}
                            type="button"
                            onClick={() => {
                              setNewBotSymbol(preset.symbol);
                              setNewBotName(`${preset.name} Sniper Bot`);
                              setNewBotNetwork(preset.network);
                              setNewBotLogoUrl(preset.logoUrl);
                              setNewBotContractAddress(preset.address);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-[#121926] hover:bg-[#1a2538] border border-slate-700/80 hover:border-cyan-400 text-slate-300 hover:text-white text-xs flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
                          >
                            <img
                              src={preset.logoUrl}
                              alt={preset.symbol}
                              className="w-4 h-4 rounded-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                            <span className="font-bold">${preset.symbol}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">
                        {isId ? 'Strategi Bot' : 'Bot Strategy'}
                      </label>
                      <select
                        value={newBotStrategy}
                        onChange={e => setNewBotStrategy(e.target.value as any)}
                        className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                      >
                        <option value="sniper">{isId ? '⚡ Auto-Sniper (Deteksi Breakout Cepat)' : '⚡ Auto-Sniper (Fast Breakout)'}</option>
                        <option value="grid_dca">{isId ? '🔄 Scalper Grid DCA (Akumulasi Saat Koreksi)' : '🔄 Grid DCA Scalper (Dip Buy)'}</option>
                        <option value="momentum">{isId ? '🛡️ Momentum & Proteksi Anti-Dump' : '🛡️ Momentum & Anti-Dump'}</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">
                        {isId ? 'Modal per Order ($ USD)' : 'Capital per Trade ($ USD)'}
                      </label>
                      <input
                        type="number"
                        value={newBotAmount}
                        onChange={e => setNewBotAmount(e.target.value)}
                        min="1"
                        step="1"
                        className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">
                        {isId ? 'Target Ambil Untung (TP %)' : 'Take Profit Target (%)'}
                      </label>
                      <input
                        type="number"
                        value={newBotTp}
                        onChange={e => setNewBotTp(e.target.value)}
                        min="5"
                        step="5"
                        className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs font-mono text-emerald-400 focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-300 mb-1 block">
                        {isId ? 'Batasan Henti Rugi (SL %)' : 'Stop Loss Protection (%)'}
                      </label>
                      <input
                        type="number"
                        value={newBotSl}
                        onChange={e => setNewBotSl(e.target.value)}
                        min="3"
                        step="1"
                        className="w-full px-3 py-2 bg-[#141b27] border border-neutral-700/80 rounded-xl text-xs font-mono text-[#fa3481] focus:outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newBotTrailing}
                        onChange={e => setNewBotTrailing(e.target.checked)}
                        className="rounded border-neutral-700 text-[#00f0ff] focus:ring-[#00f0ff]"
                      />
                      <span>
                        {isId
                          ? 'Aktifkan Trailing Stop-Loss (Kunci keuntungan secara dinamis saat koin melonjak)'
                          : 'Enable Trailing Stop-Loss (Dynamically lock profit as token surges)'}
                      </span>
                    </label>

                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-gradient-to-r from-[#00e5ff] to-[#00a3ff] text-black font-extrabold text-xs rounded-xl shadow-md hover:from-[#33ebff] transition-all cursor-pointer active:scale-95"
                    >
                      {isId ? '🚀 Luncurkan & Aktifkan Bot' : '💾 Save & Launch Bot'}
                    </button>
                  </div>
                </form>
              )}

              {/* Memecoin Bot Cards Grid */}
              {filteredMemecoinBots.length === 0 ? (
                <div className="py-12 px-4 rounded-2xl bg-[#0c1017] border border-neutral-800 text-center space-y-3">
                  <Bot className="w-10 h-10 text-neutral-600 mx-auto" />
                  <div className="text-sm font-bold text-white">
                    {isId ? 'Tidak ada bot yang sesuai dengan pencarian atau filter.' : 'No bots match your current filter.'}
                  </div>
                  <p className="text-xs text-neutral-400 max-w-md mx-auto">
                    {isId
                      ? 'Gunakan tombol "+ Buat Bot Baru" di atas atau pilih preset koin populer untuk memulai.'
                      : 'Try changing your network filter or create a new bot using the button above.'}
                  </p>
                  {(memeSearchQuery || memeNetworkFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setMemeSearchQuery('');
                        setMemeNetworkFilter('all');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[#141b27] text-cyan-400 border border-cyan-500/30 text-xs font-bold hover:bg-[#1b2434] transition-all cursor-pointer"
                    >
                      {isId ? 'Reset Pencarian & Filter' : 'Reset Search & Filter'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredMemecoinBots.map(bot => {
                    const net = SUPPORTED_NETWORKS[bot.networkId];
                    const strategyLabel = bot.strategy === 'sniper'
                      ? (isId ? '⚡ Auto-Sniper' : '⚡ Auto-Sniper')
                      : bot.strategy === 'grid_dca'
                      ? (isId ? '🔄 Scalper DCA' : '🔄 Grid DCA')
                      : (isId ? '🛡️ Momentum' : '🛡️ Momentum');

                    return (
                      <div
                        key={bot.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                          bot.isRunning
                            ? 'bg-[#101622] border-cyan-500/40 shadow-lg shadow-cyan-950/20'
                            : 'bg-[#0d121c] border-neutral-800/90 opacity-80'
                        }`}
                      >
                        <div>
                          {/* Card Header */}
                          <div className="flex items-start justify-between mb-3 gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/20 border border-[#00f0ff]/30 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                {bot.logoUrl ? (
                                  <img
                                    src={bot.logoUrl}
                                    alt={bot.tokenSymbol}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLElement).style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  <span className="font-black text-xs text-[#00f0ff]">${bot.tokenSymbol.slice(0, 3)}</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-extrabold text-white text-base leading-tight">${bot.tokenSymbol}</span>
                                  <span className="px-1.5 py-0.5 text-[9px] font-bold bg-[#17202c] text-neutral-300 rounded border border-neutral-700">
                                    {net?.name || bot.networkId}
                                  </span>
                                  <span className="px-1.5 py-0.5 text-[9px] font-extrabold bg-cyan-500/15 text-cyan-300 rounded border border-cyan-500/30">
                                    {strategyLabel}
                                  </span>
                                </div>
                                <div className="text-[11px] text-neutral-400 font-medium truncate max-w-[170px] mt-0.5">
                                  {bot.name}
                                </div>
                              </div>
                            </div>

                            {/* Status and Action Buttons */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleMemeBot(bot.id)}
                                className={`p-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                                  bot.isRunning
                                    ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/40'
                                    : 'bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-700'
                                }`}
                                title={isId ? (bot.isRunning ? 'Jeda Bot' : 'Jalankan Bot') : (bot.isRunning ? 'Pause Bot' : 'Run Bot')}
                              >
                                {bot.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMemeBot(bot.id)}
                                className="p-1.5 text-neutral-500 hover:text-rose-400 rounded-xl hover:bg-neutral-800 transition-colors cursor-pointer"
                                title={isId ? 'Hapus Bot' : 'Delete Bot'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* 4-Box Metrics Grid */}
                          <div className="grid grid-cols-2 gap-2 p-2.5 bg-[#0a0e16]/80 rounded-xl border border-neutral-800/80 text-xs mb-3 font-mono">
                            <div>
                              <span className="text-[10px] text-neutral-500 block font-sans">
                                {isId ? 'Modal / Order' : 'Capital / Order'}
                              </span>
                              <span className="text-white font-bold">${bot.tradeAmountUsd}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-neutral-500 block font-sans">
                                {isId ? 'Target TP / SL' : 'Target TP / SL'}
                              </span>
                              <span className="text-emerald-400 font-bold">+{bot.takeProfitPercent}%</span>{' '}
                              <span className="text-rose-400">-{bot.stopLossPercent}%</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-neutral-500 block font-sans">
                                {isId ? 'Total Profit Bersih' : 'Net Profit'}
                              </span>
                              <span className="text-emerald-400 font-bold">+${(bot.totalProfitUsd || 0).toFixed(2)}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-neutral-500 block font-sans">
                                {isId ? 'Win Rate (Menang)' : 'Win Rate'}
                              </span>
                              <span className="text-[#00f0ff] font-bold">{bot.winRate}%</span>{' '}
                              <span className="text-neutral-400 text-[10px]">({bot.tradesCount}x)</span>
                            </div>
                          </div>
                        </div>

                        {/* Active Position Indicator, Quick Sell, and FOMO Chart Button */}
                        <div className="pt-2 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-2">
                          {bot.activePosition ? (
                            <div className="flex items-center gap-2 flex-wrap">
                              <div className="p-1.5 px-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-1.5 text-[11px] font-mono">
                                <span className="text-emerald-400 flex items-center gap-1 font-bold">
                                  <Activity className="w-3 h-3 animate-spin" />
                                  {isId ? 'Posisi Aktif:' : 'Open Pos:'}
                                </span>
                                <span className="text-white font-bold">
                                  ${bot.activePosition.entryPrice < 0.01 ? bot.activePosition.entryPrice.toFixed(6) : bot.activePosition.entryPrice.toFixed(4)}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleManualSellBot(bot.id)}
                                className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-extrabold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-md shadow-rose-600/20"
                                title={isId ? 'Jual dan tutup posisi bot sekarang (Take Profit / Market Sell)' : 'Market Sell / Close bot position now'}
                              >
                                <Flame className="w-3.5 h-3.5 fill-white" />
                                <span>{isId ? '🔥 Jual Sekarang' : '🔥 Market Sell'}</span>
                              </button>
                            </div>
                          ) : (
                            <div className="text-[11px] text-neutral-400 flex items-center gap-1.5 font-medium">
                              <span className={`w-2 h-2 rounded-full ${bot.isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-600'}`} />
                              <span>
                                {isId
                                  ? (bot.isRunning ? 'Memindai Likuiditas On-Chain...' : 'Bot Dijeda')
                                  : (bot.isRunning ? 'Monitoring On-Chain Liquidity...' : 'Bot Paused')}
                              </span>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenFomoChart({
                              symbol: bot.tokenSymbol,
                              name: bot.name,
                              networkId: bot.networkId,
                              contractAddress: bot.tokenAddress,
                              logoUrl: bot.logoUrl,
                              priceUsd: bot.activePosition?.entryPrice ||
                                livePrices[bot.tokenSymbol]?.priceUsd ||
                                tokens.find(t => t.symbol === bot.tokenSymbol)?.priceUsd ||
                                (bot.tokenSymbol === 'BONK' ? 0.0000215 : bot.tokenSymbol === 'PEPE' ? 0.0000105 : bot.tokenSymbol === 'DOGE' ? 0.165 : bot.tokenSymbol === 'SHIB' ? 0.0000185 : bot.tokenSymbol === 'WIF' ? 2.45 : bot.tokenSymbol === 'FLOKI' ? 0.00018 : 0.000084),
                              takeProfitPercent: bot.takeProfitPercent,
                              stopLossPercent: bot.stopLossPercent,
                              botId: bot.id
                            })}
                            className="px-2.5 py-1.5 rounded-xl bg-[#141b27] hover:bg-[#1f2b3e] text-cyan-300 border border-cyan-500/35 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm shrink-0"
                            title={isId ? 'Buka Grafik On-Chain Real-Time & Jual/Beli untuk koin ini' : 'Open Real-Time Chart & Buy/Sell for this token'}
                          >
                            <Activity className="w-3 h-3 text-cyan-400 animate-pulse" />
                            <span>{isId ? '📊 Grafik & Jual/Beli' : '📊 Chart & Trade'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Live Real-time Execution Logs Terminal */}
              <div className="p-4 bg-[#0a0e16] border border-neutral-800 rounded-2xl space-y-2.5 shadow-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-800/80 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#00f0ff]" />
                    <span className="text-xs font-bold text-white">
                      {isId ? 'Terminal Eksekusi On-Chain (Log Perdagangan Real-Time)' : 'Live Execution Terminal (Real-Time Trade Logs)'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                      {filteredTradeLogs.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Log Filter Pills */}
                    <div className="flex items-center bg-[#121824] p-0.5 rounded-xl border border-neutral-800 text-[11px]">
                      {[
                        { id: 'all', label: isId ? 'Semua' : 'All' },
                        { id: 'BUY', label: isId ? 'Beli' : 'Buy' },
                        { id: 'SELL', label: isId ? 'Jual' : 'Sell' }
                      ].map(tab => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTradeLogFilter(tab.id as any)}
                          className={`px-2.5 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                            tradeLogFilter === tab.id
                              ? 'bg-cyan-500 text-black shadow-sm'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handlePurgeFakeHistory}
                      className="text-[10px] text-neutral-400 hover:text-rose-400 transition-colors px-2 py-1 rounded-lg hover:bg-neutral-800/60 cursor-pointer flex items-center gap-1"
                      title={isId ? 'Bersihkan riwayat transaksi palsu & log simulasi' : 'Purge fake history & simulated logs'}
                    >
                      <span>🧹 {isId ? 'Bersihkan Riwayat Palsu' : 'Purge Fake History'}</span>
                    </button>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto space-y-1.5 font-mono text-[11px] custom-scrollbar">
                  {filteredTradeLogs.length === 0 ? (
                    <div className="py-8 text-center text-neutral-500 text-xs font-sans space-y-1">
                      <p className="font-semibold text-neutral-400">
                        {isId
                          ? 'Belum ada transaksi tereksekusi.'
                          : 'No trade logs recorded yet.'}
                      </p>
                      <p className="text-[11px]">
                        {isId
                          ? 'Aktifkan salah satu bot memecoin di atas untuk mulai mengeksekusi perdagangan otomatis di DEX secara real-time!'
                          : 'Activate any memecoin bot above to begin real-time automated execution!'}
                      </p>
                    </div>
                  ) : (
                    filteredTradeLogs.map(log => {
                      const isBuy = log.action === 'BUY';
                      const net = SUPPORTED_NETWORKS[log.networkId];
                      return (
                        <div
                          key={log.id}
                          className="p-2.5 bg-[#101622] hover:bg-[#141b2a] border border-neutral-800/80 rounded-xl flex items-center justify-between gap-2 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                                isBuy
                                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              }`}
                            >
                              {isBuy ? (isId ? 'BELI' : 'BUY') : (isId ? 'JUAL' : 'SELL')}
                            </span>
                            <span className="text-white font-extrabold shrink-0">${log.tokenSymbol}</span>
                            <span className="text-neutral-400 text-[10px] hidden sm:inline shrink-0">
                              [{net?.name || log.networkId}]
                            </span>
                            {log.walletDeductedAmount && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                                {log.walletDeductedAmount}
                              </span>
                            )}
                            {log.walletCreditedAmount && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                                {log.walletCreditedAmount}
                              </span>
                            )}
                            <span className="text-neutral-400 text-[10px] hidden md:inline truncate max-w-[200px]">
                              {log.reason}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-right shrink-0">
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
                                className="text-neutral-500 hover:text-[#00f0ff] p-1 rounded hover:bg-neutral-800 transition-colors"
                                title={isId ? 'Buka di Explorer On-Chain' : 'View on Block Explorer'}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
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
          );
        })()}

        {/* Footer info banner */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#090c12] border-t border-neutral-800/60 flex items-center justify-between text-xs text-neutral-400 shrink-0">
          <div className="flex items-center gap-2 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
            <span className="truncate">{isId ? 'Algoritma aktif di latar belakang untuk seluruh koin & jaringan' : 'Algorithm active in background across all coins & networks'}</span>
          </div>
          <span className="font-mono text-[10px] text-neutral-500 shrink-0 ml-2">BaseRocky Engine v4.2</span>
        </div>
      </div>

      {/* Internal FOMO Live Chart Modal fallback (only when root handler not provided) */}
      {!onOpenFomoChart && (
        <FomoLiveChartModal
          isOpen={showInternalFomoModal}
          onClose={() => setShowInternalFomoModal(false)}
          token={internalFomoTarget}
          onBotCreated={() => setMemecoinBots(getMemecoinBots())}
        />
      )}
    </div>
  );
};
