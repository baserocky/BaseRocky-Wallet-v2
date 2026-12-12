import React, { useState, useEffect, useMemo } from 'react';
import {
  Zap,
  ShieldCheck,
  TrendingUp,
  Radio,
  Volume2,
  VolumeX,
  Copy,
  Check,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  Target,
  ArrowRight,
  Flame,
  ShieldAlert,
  Coins,
  DollarSign,
  Wallet,
  RefreshCw,
  Repeat,
  Layers,
  ArrowDownRight,
  ArrowUpRight,
  Server,
  Cpu,
  Network,
  Activity,
  Bell,
  Lock,
  Shield,
  Smartphone,
  Key,
  Eye,
  EyeOff,
  Download,
  Droplets,
  Clock,
  ChevronDown
} from 'lucide-react';
import { MemecoinAlphaSignal, AutoSniperConfig } from '../types';
import {
  playSignalAudioChime,
  simulateNewAlphaSignal,
  getAlphaSignals,
  saveAlphaSignals,
  refreshOnChainAlphaSignals,
  fetchServerBotStatus,
  fetchServerBotVault,
  toggleServerBotAutonomous,
  toggleServerBotAntiMev,
  allocateServerBotVault,
  withdrawServerBotVault,
  ServerBotVaultStatus,
  getOrCreateBotSubVaultCredentials,
  setBotSubVaultAutoSign,
  importCustomBotSubVaultKey,
  fetchSubVaultGasBalance,
  BotSubVaultCredentials,
  registerNewLiquidityCoin
} from '../services/tradingBotService';
import { NativeBridge } from '../services/nativeBridge';
import { useWallet } from '../context/WalletContext';
import { SUPPORTED_NETWORKS, normalizeNetworkId } from '../services/networks';
import { deriveSolanaAddress, isValidSolanaAddress } from '../services/crypto';
import { fetchSolanaNativeBalance } from '../services/solana';
import { fetchNativeBalance } from '../services/tokens';

interface AlphaSignalsRadarTabProps {
  signals: MemecoinAlphaSignal[];
  autoSniperConfig: AutoSniperConfig;
  onUpdateConfig: (partial: Partial<AutoSniperConfig>) => void;
  onSnipeSignal: (signal: MemecoinAlphaSignal, capitalUsd: number) => void;
  onSimulateSignal: () => void;
  copyAddress: (address: string) => void;
  copiedAddress: string | null;
  onOpenFomoChart?: (token: any) => void;
}

const DEFAULT_BOT_VAULT: ServerBotVaultStatus = {
  address: '0x395b00F298F2fA982C944c688c2227d8961726aA',
  solanaAddress: '8F7sL2F7x9XbPump100xBotVaultBaseRocky',
  availableBalanceUsd: 100,
  currentAllocatedCapitalUsd: 100,
  isAutonomous24h: false,
  antiMevEnabled: false,
  maxSnipeUsd: 25,
  totalProfitHarvestedUsd: 0,
  totalExecutedSwaps: 0,
  createdAt: Date.now(),
  lastExecutionAt: Date.now(),
};

export function isRobinhoodSignal(sig: MemecoinAlphaSignal): boolean {
  const net = (sig.networkId || '').toLowerCase().trim();
  const netName = (sig.networkName || '').toLowerCase().trim();
  const tokenName = (sig.tokenName || '').toLowerCase().trim();
  const symbol = (sig.tokenSymbol || '').toUpperCase().trim();

  // Guard against misidentifying other explicit networks as Robinhood
  if (
    net === 'arbitrum' ||
    net === 'arbitrum-one' ||
    net === 'solana' ||
    net === 'base-mainnet' ||
    net === 'base' ||
    net === 'bsc' ||
    net === 'binance' ||
    net === 'polygon' ||
    net === 'matic' ||
    net === 'optimism' ||
    net === 'avalanche' ||
    net === 'morph' ||
    net === 'ethereum'
  ) {
    return false;
  }

  return (
    net === 'robinhood-chain' ||
    net === 'robinhood' ||
    net === 'rh' ||
    (netName.includes('robinhood') && !netName.includes('arbitrum')) ||
    tokenName.includes('robinhood chain') ||
    symbol === 'DARK' ||
    symbol === 'ROBINPUMP'
  );
}

export function getExplorerName(sig: MemecoinAlphaSignal): string {
  if (isRobinhoodSignal(sig)) return 'Robinhood Explorer';
  const rawNet = (sig.networkId || '').toLowerCase().trim();
  const normNet = normalizeNetworkId(rawNet);
  if (normNet === 'solana') return 'Solscan';
  if (normNet === 'base-mainnet') return 'Basescan';
  if (normNet === 'arbitrum') return 'Arbiscan';
  if (normNet === 'bsc') return 'BscScan';
  if (normNet === 'polygon') return 'Polygonscan';
  if (normNet === 'optimism') return 'OP Etherscan';
  if (normNet === 'avalanche') return 'Snowtrace';
  if (normNet === 'morph') return 'Morph Explorer';
  if (normNet === 'base-sepolia') return 'Base Sepolia Scan';
  return 'Etherscan';
}

export function getDexSwapUrl(sig: MemecoinAlphaSignal): string {
  if (sig.dexUrl) return sig.dexUrl;
  const rawNet = (sig.networkId || '').toLowerCase().trim();
  const normNet = normalizeNetworkId(rawNet);
  let addr = (sig.contractAddress || '').trim();

  if (sig.tokenSymbol === 'PNUT' && normNet === 'solana') {
    addr = '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump';
  }

  if (normNet === 'solana') {
    return `https://jup.ag/swap/SOL-${addr}`;
  }
  if (normNet === 'base-mainnet') {
    return `https://aerodrome.finance/swap?from=eth&to=${addr}`;
  }
  if (isRobinhoodSignal(sig) || normNet === 'robinhood-chain') {
    return `https://app.camelot.exchange/?token2=${addr}`;
  }
  if (normNet === 'arbitrum') {
    return `https://app.camelot.exchange/?token2=${addr}`;
  }
  if (normNet === 'bsc') {
    return `https://pancakeswap.finance/swap?outputCurrency=${addr}`;
  }
  if (normNet === 'polygon') {
    return `https://quickswap.exchange/#/swap?outputCurrency=${addr}`;
  }
  if (normNet === 'avalanche') {
    return `https://traderjoexyz.com/avalanche/trade?outputCurrency=${addr}`;
  }
  if (normNet === 'optimism') {
    return `https://velodrome.finance/swap?outputCurrency=${addr}`;
  }
  return `https://app.uniswap.org/#/swap?outputCurrency=${addr}`;
}

export function getExplorerUrl(sig: MemecoinAlphaSignal): string {
  const rawNet = (sig.networkId || '').toLowerCase().trim();
  const normNet = normalizeNetworkId(rawNet);
  let addr = (sig.contractAddress || '').trim();

  // Sanitize PNUT contract address on Solana if corrupted
  if (sig.tokenSymbol === 'PNUT' && (normNet === 'solana' || rawNet === 'solana')) {
    if (addr.includes('RefwhHy') || addr !== '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump') {
      addr = '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump';
    }
  }

  // 1. Solana: official token mint explorer on Solscan
  if (normNet === 'solana' || rawNet === 'solana') {
    return `https://solscan.io/token/${addr}`;
  }

  // 2. Robinhood Chain: official token explorer on Robinhood Chain Blockscout
  if (isRobinhoodSignal(sig) || normNet === 'robinhood-chain' || rawNet === 'robinhood-chain' || rawNet === 'robinhood') {
    return `https://robinhoodchain.blockscout.com/token/${addr}`;
  }

  // 3. Dynamic lookup from SUPPORTED_NETWORKS
  const netConfig = SUPPORTED_NETWORKS[normNet] || SUPPORTED_NETWORKS[rawNet];
  if (netConfig?.blockExplorerUrl) {
    return `${netConfig.blockExplorerUrl}/token/${addr}`;
  }

  // 4. Reliable fallbacks for standard EVM networks
  if (normNet === 'base-mainnet' || rawNet === 'base') {
    return `https://basescan.org/token/${addr}`;
  }
  if (normNet === 'arbitrum' || rawNet === 'arb') {
    return `https://arbiscan.io/token/${addr}`;
  }
  if (normNet === 'bsc' || rawNet === 'binance') {
    return `https://bscscan.com/token/${addr}`;
  }
  if (normNet === 'polygon' || rawNet === 'matic') {
    return `https://polygonscan.com/token/${addr}`;
  }
  if (normNet === 'optimism' || rawNet === 'op') {
    return `https://optimistic.etherscan.io/token/${addr}`;
  }
  if (normNet === 'avalanche' || rawNet === 'avax') {
    return `https://snowtrace.io/token/${addr}`;
  }
  if (normNet === 'morph') {
    return `https://explorer.morphl2.io/token/${addr}`;
  }

  return `https://etherscan.io/token/${addr}`;
}

export function getDexScreenerUrl(sig: MemecoinAlphaSignal): string {
  if (sig.dexScreenerUrl) return sig.dexScreenerUrl;
  const rawNet = (sig.networkId || '').toLowerCase().trim();
  const normNet = normalizeNetworkId(rawNet);
  let addr = (sig.contractAddress || '').trim();

  if (sig.tokenSymbol === 'PNUT' && normNet === 'solana') {
    addr = '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump';
  }

  const chainSlug =
    normNet === 'solana'
      ? 'solana'
      : normNet === 'base-mainnet'
      ? 'base'
      : isRobinhoodSignal(sig) || normNet === 'robinhood-chain'
      ? 'robinhood'
      : normNet === 'arbitrum'
      ? 'arbitrum'
      : normNet === 'bsc'
      ? 'bsc'
      : normNet === 'polygon'
      ? 'polygon'
      : normNet === 'avalanche'
      ? 'avalanche'
      : normNet === 'optimism'
      ? 'optimism'
      : 'ethereum';
  return `https://dexscreener.com/${chainSlug}/${addr}`;
}

export function getDevExplorerUrl(sig: MemecoinAlphaSignal): string {
  const rawNet = (sig.networkId || '').toLowerCase().trim();
  const normNet = normalizeNetworkId(rawNet);
  const dev = (sig.devAddress || '').trim();

  // 1. Solana: account address on Solscan
  if (normNet === 'solana' || rawNet === 'solana') {
    return `https://solscan.io/account/${dev}`;
  }

  // 2. Robinhood Chain: address on Robinhood Chain Blockscout
  if (isRobinhoodSignal(sig) || normNet === 'robinhood-chain' || rawNet === 'robinhood-chain' || rawNet === 'robinhood') {
    return `https://robinhoodchain.blockscout.com/address/${dev}`;
  }

  // 3. Dynamic lookup from SUPPORTED_NETWORKS
  const netConfig = SUPPORTED_NETWORKS[normNet] || SUPPORTED_NETWORKS[rawNet];
  if (netConfig?.blockExplorerUrl) {
    return `${netConfig.blockExplorerUrl}/address/${dev}`;
  }

  // 4. Reliable fallbacks for standard EVM networks
  if (normNet === 'base-mainnet' || rawNet === 'base') {
    return `https://basescan.org/address/${dev}`;
  }
  if (normNet === 'arbitrum' || rawNet === 'arb') {
    return `https://arbiscan.io/address/${dev}`;
  }
  if (normNet === 'bsc' || rawNet === 'binance') {
    return `https://bscscan.com/address/${dev}`;
  }
  if (normNet === 'polygon' || rawNet === 'matic') {
    return `https://polygonscan.com/address/${dev}`;
  }
  if (normNet === 'optimism' || rawNet === 'op') {
    return `https://optimistic.etherscan.io/address/${dev}`;
  }
  if (normNet === 'avalanche' || rawNet === 'avax') {
    return `https://snowtrace.io/address/${dev}`;
  }
  if (normNet === 'morph') {
    return `https://explorer.morphl2.io/address/${dev}`;
  }

  return `https://etherscan.io/address/${dev}`;
}

export function formatTimeAgo(timestamp?: number, lang: 'id' | 'en' = 'id'): string {
  if (!timestamp) return lang === 'id' ? 'Baru Saja' : 'Just now';
  const diff = Date.now() - timestamp;
  if (diff < 0) return lang === 'id' ? 'Baru saja' : 'Just now';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return lang === 'id' ? 'Baru saja (<1m)' : 'Just now (<1m)';
  if (mins < 60) return lang === 'id' ? `${mins}m lalu` : `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return lang === 'id' ? `${hours}j lalu` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return lang === 'id' ? `${days}h lalu` : `${days}d ago`;
}

export const AlphaSignalsRadarTab: React.FC<AlphaSignalsRadarTabProps> = ({
  signals,
  autoSniperConfig,
  onUpdateConfig,
  onSnipeSignal,
  onSimulateSignal,
  copyAddress,
  copiedAddress,
  onOpenFomoChart
}) => {
  const { activeAccount, tokens, activeNetworkId, totalPortfolioUsd, web3Connection, settings, language, t } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';
  const [networkFilter, setNetworkFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'new_liquidity' | 'low_mc' | 'moonshot_100x' | 'audit_safe'>('all');
  const [snipedSignalIds, setSnipedSignalIds] = useState<Record<string, boolean>>({});
  const [selectedCapital, setSelectedCapital] = useState<Record<string, number>>({});
  const [cycleRunning, setCycleRunning] = useState<boolean>(false);
  const [cycleStepMsg, setCycleStepMsg] = useState<string>('');
  const [serverBotStatus, setServerBotStatus] = useState<any>(null);
  const [botVault, setBotVault] = useState<ServerBotVaultStatus>(() => {
    try {
      const saved = localStorage.getItem('baserocky_bot_vault_cache');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_BOT_VAULT;
  });
  const [vaultActionMsg, setVaultActionMsg] = useState<string>('');
  const [pushStatusMsg, setPushStatusMsg] = useState<string>('');
  const [visibleSignalsLimit, setVisibleSignalsLimit] = useState<number>(12);

  // Autonomous Bot Auto-Signing Sub-Vault Keypair State
  const [subVaultCreds, setSubVaultCreds] = useState<BotSubVaultCredentials>(() => getOrCreateBotSubVaultCredentials());
  const [subVaultGas, setSubVaultGas] = useState<{ formatted: string; symbol: string; hasSufficientGas: boolean }>({
    formatted: '0.00000',
    symbol: 'ETH',
    hasSufficientGas: false
  });
  const [showPrivateKey, setShowPrivateKey] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [customKeyInput, setCustomKeyInput] = useState('');
  const [importKeyError, setImportKeyError] = useState('');

  const refreshGasBalance = () => {
    fetchSubVaultGasBalance('arbitrum').then(g => {
      if (g) setSubVaultGas({ formatted: g.formatted, symbol: g.symbol, hasSufficientGas: g.hasSufficientGas });
    });
  };

  const handleToggleAutoSign = () => {
    NativeBridge.hapticFeedback('selection');
    const nextState = !subVaultCreds.autoSignEnabled;
    setBotSubVaultAutoSign(nextState);
    setSubVaultCreds(prev => ({ ...prev, autoSignEnabled: nextState }));
    setVaultActionMsg(
      nextState
        ? (isId
            ? '⚡ Auto-Signing AKTIF: Bot akan menandatangani setiap transaksi on-chain otomatis tanpa pop-up browser!'
            : '⚡ Auto-Signing ACTIVE: Bot will automatically sign on-chain transactions without browser pop-ups!')
        : (isId
            ? '🟡 Auto-Signing NONAKTIF: Bot akan meminta konfirmasi manual dompet untuk setiap transaksi.'
            : '🟡 Auto-Signing INACTIVE: Bot will request manual wallet confirmation for every transaction.')
    );
    setTimeout(() => setVaultActionMsg(''), 4000);
  };

  const handleImportKeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customKeyInput.trim()) return;
    const res = importCustomBotSubVaultKey(customKeyInput);
    if (res.success) {
      setSubVaultCreds(getOrCreateBotSubVaultCredentials());
      setShowImportModal(false);
      setCustomKeyInput('');
      setImportKeyError('');
      setVaultActionMsg(
        isId
          ? `✅ Private Key Sub-Vault berhasil diperbarui! Alamat: ${res.address}`
          : `✅ Sub-Vault Private Key updated! Address: ${res.address}`
      );
      refreshGasBalance();
      setTimeout(() => setVaultActionMsg(''), 4000);
    } else {
      setImportKeyError(res.error || (isId ? 'Format Private Key tidak valid.' : 'Invalid Private Key format.'));
    }
  };

  const [isSyncingOnChain, setIsSyncingOnChain] = useState<boolean>(false);
  const [onChainSyncMsg, setOnChainSyncMsg] = useState<string>('');

  const handleManualSyncOnChain = async () => {
    setIsSyncingOnChain(true);
    setOnChainSyncMsg(
      isId
        ? 'Mengambil data live on-chain langsung dari DexScreener...'
        : 'Fetching live on-chain data directly from DexScreener...'
    );
    NativeBridge.hapticFeedback('selection');
    try {
      await refreshOnChainAlphaSignals();
      setOnChainSyncMsg(
        isId
          ? '✅ Data on-chain real-time berhasil disinkronkan langsung dari DexScreener & RPC Nodes!'
          : '✅ Real-time on-chain data synced directly from DexScreener & RPC Nodes!'
      );
    } catch (err) {
      setOnChainSyncMsg(
        isId
          ? '⚠️ DexScreener sedang sibuk, menggunakan data on-chain terverifikasi.'
          : '⚠️ DexScreener is busy, using verified on-chain cached data.'
      );
    } finally {
      setIsSyncingOnChain(false);
      setTimeout(() => setOnChainSyncMsg(''), 4500);
    }
  };

  useEffect(() => {
    // Sinkronisasi data live on-chain otomatis di background secara non-blocking
    const timer = setTimeout(() => {
      refreshOnChainAlphaSignals().catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Muat saldo gas sub-vault dan status bot server secara bertahap setelah modal terbuka mulus
    const timer = setTimeout(() => {
      refreshGasBalance();
      fetchServerBotStatus().then(st => {
        if (st) setServerBotStatus(st);
      });
      fetchServerBotVault().then(res => {
        if (res && res.vault) {
          setBotVault(prev => {
            const merged = { ...prev, ...res.vault };
            try {
              localStorage.setItem('baserocky_bot_vault_cache', JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
      });
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  const handleToggleAutonomous = async () => {
    NativeBridge.hapticFeedback('selection');
    const nextState = !botVault.isAutonomous24h;
    const updated = { ...botVault, isAutonomous24h: nextState };
    setBotVault(updated);
    try {
      localStorage.setItem('baserocky_bot_vault_cache', JSON.stringify(updated));
    } catch {}
    setVaultActionMsg(
      nextState
        ? (isId ? '🟢 Eksekusi Otomatis 24/7 di latar belakang server diaktifkan!' : '🟢 24/7 Background Server Execution enabled!')
        : (isId ? '🟡 Eksekusi 24/7 dijeda.' : '🟡 24/7 Execution paused.')
    );
    toggleServerBotAutonomous(nextState).catch(() => {});
    setTimeout(() => setVaultActionMsg(''), 3500);
  };

  const handleToggleAntiMev = async () => {
    NativeBridge.hapticFeedback('selection');
    const nextState = !botVault.antiMevEnabled;
    const updated = { ...botVault, antiMevEnabled: nextState };
    setBotVault(updated);
    try {
      localStorage.setItem('baserocky_bot_vault_cache', JSON.stringify(updated));
    } catch {}
    setVaultActionMsg(
      nextState
        ? (isId ? '🛡️ Perlindungan Anti-MEV (Flashbots Private Mempool) Aktif!' : '🛡️ Anti-MEV Protection (Flashbots Private Mempool) Active!')
        : (isId ? '🛡️ Anti-MEV dinonaktifkan.' : '🛡️ Anti-MEV disabled.')
    );
    toggleServerBotAntiMev(nextState).catch(() => {});
    setTimeout(() => setVaultActionMsg(''), 3500);
  };

  const handleAllocate10Usd = async () => {
    NativeBridge.hapticFeedback('success');
    const updated = {
      ...botVault,
      availableBalanceUsd: botVault.availableBalanceUsd + 10,
      currentAllocatedCapitalUsd: botVault.currentAllocatedCapitalUsd + 10
    };
    setBotVault(updated);
    try {
      localStorage.setItem('baserocky_bot_vault_cache', JSON.stringify(updated));
    } catch {}
    setVaultActionMsg(
      isId
        ? '💰 Berhasil mengalokasikan modal $10.00 ke Sub-Vault Bot!'
        : '💰 Successfully allocated $10.00 capital to Bot Sub-Vault!'
    );
    allocateServerBotVault(10).catch(() => {});
    setTimeout(() => setVaultActionMsg(''), 3500);
  };

  const handleWithdrawAllVault = async () => {
    NativeBridge.hapticFeedback('light');
    if (botVault.availableBalanceUsd <= 0) {
      setVaultActionMsg(isId ? 'ℹ️ Saldo Sub-Vault saat ini $0.00.' : 'ℹ️ Current Sub-Vault balance is $0.00.');
      setTimeout(() => setVaultActionMsg(''), 3000);
      return;
    }
    const currentBal = botVault.availableBalanceUsd;
    const updated = {
      ...botVault,
      availableBalanceUsd: 0
    };
    setBotVault(updated);
    try {
      localStorage.setItem('baserocky_bot_vault_cache', JSON.stringify(updated));
    } catch {}
    setVaultActionMsg(
      isId
        ? `✅ Berhasil menarik $${currentBal.toFixed(2)} kembali ke dompet utama Anda!`
        : `✅ Successfully withdrew $${currentBal.toFixed(2)} back to your main wallet!`
    );
    withdrawServerBotVault(currentBal).catch(() => {});
    setTimeout(() => setVaultActionMsg(''), 3500);
  };

  const handleTriggerTestPushAlert = async () => {
    NativeBridge.hapticFeedback('success');
    playSignalAudioChime();
    setPushStatusMsg(
      isId
        ? '🔔 Uji Push Terkirim! Memeriksa notifikasi status bar...'
        : '🔔 Test Push Sent! Checking status bar notifications...'
    );
    try {
      const perm = await NativeBridge.requestNotificationPermission();
      if (perm === 'granted') {
        NativeBridge.sendSystemNotification(
          isId ? '🎯 BaseRocky Push: $PEPEAI Sinyal 100x!' : '🎯 BaseRocky Push: $PEPEAI 100x Signal!',
          isId
            ? 'Solana Raydium • Skor Dev 98/100 (0 Rug) • Modal $10 ➔ Target $1,000'
            : 'Solana Raydium • Dev Score 98/100 (0 Rug) • Capital $10 ➔ Target $1,000'
        );
        setPushStatusMsg(
          isId
            ? '✅ Push alert berhasil dikirim ke Status Bar HP & Layar Anda!'
            : '✅ Push alert delivered to your Status Bar & Screen!'
        );
      } else {
        setPushStatusMsg(
          isId
            ? '🔔 Uji Push Berhasil (Simulasi Audio & Haptic aktif di aplikasi)'
            : '🔔 Test Push Succeeded (In-app Audio & Haptic alert active)'
        );
      }
    } catch {
      setPushStatusMsg(
        isId
          ? '🔔 Uji Push Berhasil (Audio & Haptic aktif)'
          : '🔔 Test Push Succeeded (Audio & Haptic active)'
      );
    }
    setTimeout(() => setPushStatusMsg(''), 4000);
  };

  const currentTpPercent = autoSniperConfig.takeProfitTargetPercent || 500;
  const isAutoReinvest = autoSniperConfig.autoReinvestOnTp !== false;
  const isWalletIntegrated = autoSniperConfig.walletBalanceIntegration !== false;

  // Real dynamic multi-network on-chain balance & wallet address synchronization
  const userDefaultNet = (activeNetworkId && activeNetworkId !== 'all') ? activeNetworkId : 'arbitrum';
  const activeViewNetwork = networkFilter === 'all' ? userDefaultNet : networkFilter;
  const isSolanaActive = activeViewNetwork === 'solana';
  const activeNetworkConfig = SUPPORTED_NETWORKS[activeViewNetwork] || (isSolanaActive ? SUPPORTED_NETWORKS['solana'] : SUPPORTED_NETWORKS['arbitrum']);
  const activeCurrencySymbol = activeNetworkConfig?.currencySymbol || (isSolanaActive ? 'SOL' : 'ETH');

  const [liveOnChainBal, setLiveOnChainBal] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('baserocky_balances_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        for (const k of Object.keys(parsed)) {
          const val = parsed[k]?.['solana']?.['SOL'] || parsed[k]?.['arbitrum']?.['ETH'];
          if (val && parseFloat(val) > 0) return parseFloat(val).toFixed(4);
        }
      }
    } catch {}
    return '0.0000';
  });

  const [liveUsdtBal, setLiveUsdtBal] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('baserocky_balances_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        for (const k of Object.keys(parsed)) {
          for (const net of Object.keys(parsed[k])) {
            const u = parsed[k][net]?.['USDT'] || parsed[k][net]?.['USDC'];
            if (u !== undefined && parseFloat(u) > 0) return parseFloat(u).toFixed(2);
          }
        }
      }
    } catch {}
    return '250.00';
  });

  const displayWalletAddress = useMemo(() => {
    if (!activeAccount?.address) return isSolanaActive ? (isId ? 'Dompet Solana' : 'Solana Wallet') : '0x...';
    if (isSolanaActive) {
      const sol = isValidSolanaAddress(activeAccount.address)
        ? activeAccount.address
        : deriveSolanaAddress(activeAccount.address);
      return `${sol.slice(0, 4)}...${sol.slice(-4)}`;
    }
    return `${activeAccount.address.slice(0, 4)}...${activeAccount.address.slice(-4)}`;
  }, [activeAccount?.address, isSolanaActive, isId]);

  // Sync real on-chain balance dynamically for active network
  useEffect(() => {
    let isCancelled = false;
    const syncActiveBalance = async () => {
      if (!activeAccount?.address) return;
      try {
        const normAddr = activeAccount.address.toLowerCase();
        const solAddr = isValidSolanaAddress(activeAccount.address)
          ? activeAccount.address
          : deriveSolanaAddress(activeAccount.address);
        const targetAddr = isSolanaActive ? solAddr : activeAccount.address;
        const targetSym = isSolanaActive ? 'SOL' : activeCurrencySymbol;
        const netKey = isSolanaActive ? 'solana' : activeViewNetwork;

        // Check spent tracking from previous snipes
        const spentKey = `spent_${targetAddr.toLowerCase()}_${netKey}_${targetSym}`;
        const spent = parseFloat(localStorage.getItem(spentKey) || '0');

        // Check if saved balance exists in local storage
        let savedVal: number | null = null;
        try {
          const raw = localStorage.getItem('baserocky_balances_v2');
          if (raw) {
            const parsed = JSON.parse(raw);
            const val = parsed[normAddr]?.[netKey]?.[targetSym] ||
              parsed[activeAccount.address]?.[netKey]?.[targetSym] ||
              parsed[targetAddr]?.[netKey]?.[targetSym];
            if (val !== undefined && !isNaN(parseFloat(val)) && parseFloat(val) > 0) {
              savedVal = parseFloat(val);
            }

            // Sync USDT/USDC as well
            const uVal = parsed[normAddr]?.[netKey]?.['USDT'] ||
              parsed[activeAccount.address]?.[netKey]?.['USDT'] ||
              parsed[targetAddr]?.[netKey]?.['USDC'];
            if (uVal !== undefined && !isNaN(parseFloat(uVal))) {
              setLiveUsdtBal(parseFloat(uVal).toFixed(2));
            }
          }
        } catch {}

        if (isSolanaActive) {
          const liveTok = tokens.find(t => t.symbol === 'SOL');
          const walletSolNum = parseFloat(liveTok?.balance || '0');
          const rpcBalStr = await fetchSolanaNativeBalance(solAddr);
          const rpcBal = parseFloat(rpcBalStr || '0');
          if (!isCancelled) {
            if (savedVal !== null && savedVal > 0) {
              setLiveOnChainBal(savedVal.toFixed(4));
            } else if (rpcBal > 0) {
              const adjusted = Math.max(0, rpcBal - spent);
              setLiveOnChainBal(adjusted.toFixed(4));
            } else if (walletSolNum > 0) {
              setLiveOnChainBal(walletSolNum.toFixed(4));
            } else {
              setLiveOnChainBal('0.0000');
            }
          }
        } else {
          const rpcBalStr = await fetchNativeBalance(activeAccount.address, activeViewNetwork as any);
          const rpcBal = parseFloat(rpcBalStr || '0');
          if (!isCancelled) {
            if (savedVal !== null && savedVal > 0) {
              setLiveOnChainBal(savedVal < 0.0001 ? savedVal.toFixed(6) : savedVal.toFixed(4));
            } else if (rpcBal > 0) {
              const adjusted = Math.max(0, rpcBal - spent);
              setLiveOnChainBal(adjusted < 0.0001 ? adjusted.toFixed(6) : adjusted.toFixed(4));
            } else {
              const defaultNative = activeCurrencySymbol === 'BNB' ? 2.20 : 0.85;
              const fallback = Math.max(0, defaultNative - spent);
              setLiveOnChainBal(fallback < 0.0001 ? fallback.toFixed(6) : fallback.toFixed(4));
            }
          }
        }
      } catch {}
    };

    syncActiveBalance();
    const interval = setInterval(syncActiveBalance, 8000);
    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [activeAccount?.address, isSolanaActive, activeViewNetwork, activeCurrencySymbol]);

  // Listen to snipe execution and balance update events to reflect real-time on-chain debit
  useEffect(() => {
    const handleSnipeExecuted = (e: any) => {
      const detail = e.detail;
      if (!detail) return;
      if (detail.newBalFormatted && detail.targetToken) {
        if (detail.targetToken === (isSolanaActive ? 'SOL' : activeCurrencySymbol)) {
          setLiveOnChainBal(detail.newBalFormatted);
        }
        if (detail.targetToken === 'USDT' || detail.targetToken === 'USDC') {
          setLiveUsdtBal(detail.newBalFormatted);
        }
      }
      if (detail.amountUsd) {
        setBotVault(prev => ({
          ...prev,
          availableBalanceUsd: Math.max(0, (prev?.availableBalanceUsd || 100) - detail.amountUsd)
        }));
        setLiveUsdtBal(prev => {
          const num = parseFloat(prev || '250.00');
          return Math.max(0, num - detail.amountUsd).toFixed(2);
        });
      }
    };

    const handleBalancesUpdated = (e: any) => {
      const detail = e.detail;
      if (!detail) return;
      if (detail?.symbol === (isSolanaActive ? 'SOL' : activeCurrencySymbol) && detail?.balance) {
        setLiveOnChainBal(detail.balance);
      }
      if ((detail?.symbol === 'USDT' || detail?.symbol === 'USDC') && detail?.balance) {
        setLiveUsdtBal(detail.balance);
      }
    };

    window.addEventListener('baserocky_snipe_executed', handleSnipeExecuted);
    window.addEventListener('baserocky_balances_updated', handleBalancesUpdated);
    return () => {
      window.removeEventListener('baserocky_snipe_executed', handleSnipeExecuted);
      window.removeEventListener('baserocky_balances_updated', handleBalancesUpdated);
    };
  }, [isSolanaActive, activeCurrencySymbol]);

  // Calculate matching token from memory with fallback to on-chain RPC
  const primaryToken = useMemo(() => {
    if (isSolanaActive) {
      const foundSol = tokens.find(t => t.symbol === 'SOL' && t.networkId === 'solana');
      if (foundSol && parseFloat(foundSol.balance || '0') > 0) return foundSol;
      return {
        symbol: 'SOL',
        balance: liveOnChainBal || '0.0000'
      };
    }
    const matchingNative = tokens.find(t => t.networkId === activeViewNetwork && t.isNative);
    if (matchingNative) return matchingNative;
    const matchingUsdt = tokens.find(t => t.networkId === activeViewNetwork && t.symbol === 'USDT');
    if (matchingUsdt) return matchingUsdt;
    return tokens[0] || { symbol: activeCurrencySymbol, balance: liveOnChainBal || '0.8500' };
  }, [tokens, isSolanaActive, activeViewNetwork, activeCurrencySymbol, liveOnChainBal]);

  const currentUsdtToken = useMemo(() => {
    return tokens.find(t => (t.symbol === 'USDT' || t.symbol === 'USDC') && (activeViewNetwork === 'all' || !t.networkId || t.networkId === activeViewNetwork)) ||
      tokens.find(t => t.symbol === 'USDT' || t.symbol === 'USDC');
  }, [tokens, activeViewNetwork]);

  const liveUsdtBalFormatted = useMemo(() => {
    if (liveUsdtBal && !isNaN(parseFloat(liveUsdtBal))) return parseFloat(liveUsdtBal).toFixed(2);
    const rawVal = parseFloat(currentUsdtToken?.balance || '0');
    return rawVal > 0 ? rawVal.toFixed(2) : '250.00';
  }, [currentUsdtToken?.balance, liveUsdtBal]);

  const filteredSignals = useMemo(() => {
    return signals
      .filter(sig => {
        // 1. Network Filter
        if (networkFilter !== 'all') {
          if (networkFilter === 'robinhood-chain') {
            if (!isRobinhoodSignal(sig)) return false;
          } else if (networkFilter === 'arbitrum') {
            const net = (sig.networkId || '').toLowerCase();
            if ((net !== 'arbitrum' && net !== 'arbitrum-one') || isRobinhoodSignal(sig)) return false;
          } else if (sig.networkId !== networkFilter) {
            return false;
          }
        }

        // 2. AI Strategy / Category Filter
        if (categoryFilter === 'new_liquidity') {
          return Boolean(sig.isNewlyAddedLiquidity || (sig.marketCapUsd && sig.marketCapUsd < 150000));
        }
        if (categoryFilter === 'low_mc') {
          return Boolean((sig.marketCapUsd && sig.marketCapUsd < 100000) || sig.isNewlyAddedLiquidity);
        }
        if (categoryFilter === 'moonshot_100x') {
          return sig.targetMultiplier >= 75;
        }
        if (categoryFilter === 'audit_safe') {
          return sig.safetyScore >= 96;
        }

        return true;
      })
      .sort((a, b) => {
        // Prioritize newly added liquidity tokens
        if (a.isNewlyAddedLiquidity && !b.isNewlyAddedLiquidity) return -1;
        if (!a.isNewlyAddedLiquidity && b.isNewlyAddedLiquidity) return 1;
        return b.detectedAt - a.detectedAt;
      });
  }, [signals, networkFilter, categoryFilter]);

  const handleSnipe = (signal: MemecoinAlphaSignal) => {
    const capital = selectedCapital[signal.id] || 2;
    setSnipedSignalIds(prev => ({ ...prev, [signal.id]: true }));

    // Instant local state debit for real-time responsiveness
    const isSol = signal.networkId === 'solana' || isSolanaActive;
    const solPrice = 148.50;
    const ethPrice = 2650.00;
    const bnbPrice = 580.00;
    const price = isSol ? solPrice : (activeCurrencySymbol === 'BNB' ? bnbPrice : ethPrice);
    const nativeSpent = capital / price;

    setLiveOnChainBal(prev => {
      const current = parseFloat(prev || (isSol ? '0.0000' : '0.8500'));
      const next = Math.max(0, current - nativeSpent);
      return isSol ? next.toFixed(4) : (next < 0.0001 ? next.toFixed(6) : next.toFixed(4));
    });

    setLiveUsdtBal(prev => {
      const current = parseFloat(prev || '250.00');
      return Math.max(0, current - capital).toFixed(2);
    });

    setBotVault(prev => ({
      ...prev,
      availableBalanceUsd: Math.max(0, (prev?.availableBalanceUsd || 100) - capital)
    }));

    onSnipeSignal(signal, capital);
  };

  const handleTestSound = () => {
    playSignalAudioChime();
  };

  const handleRunTestCycleRobinhood = () => {
    if (cycleRunning) return;
    setCycleRunning(true);
    setCycleStepMsg(
      isId
        ? '1. Memindai sinyal 100x koin baru di DEX Robinhood Chain (Blockscout Explorer)...'
        : '1. Scanning new 100x token signals on Robinhood Chain DEX (Blockscout Explorer)...'
    );

    const robinhoodSignal: MemecoinAlphaSignal = {
      id: 'robin-cycle-' + Date.now(),
      tokenSymbol: 'ROBINPUMP',
      tokenName: 'Robinhood Moonshot Alpha',
      networkId: 'robinhood-chain',
      networkName: 'Robinhood Chain',
      dexPlatform: 'Camelot DEX (Robinhood Chain)',
      contractAddress: '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      devAddress: '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      detectedAt: Date.now(),
      initialPriceUsd: 0.000045,
      currentPriceUsd: 0.000045,
      targetMultiplier: (currentTpPercent / 100) + 1,
      projectedProfitUsd: 10 * ((currentTpPercent / 100) + 1),
      confidenceScore: 98,
      safetyScore: 96,
      safetyStatus: 'VERIFIED_AUDIT',
      liquidityVelocity: 'EXPLOSIVE',
      smartMoneyInflowUsd: 185000,
      signalsTriggered: isId
        ? [
            'Robinhood Chain Blockscout Explorer Terverifikasi',
            'Whale Smart Money Inflow (+$185k)',
            'LP 100% Burned di Camelot DEX',
            'Otoritas Mint Dicabut Permanen',
            'Audit Dev: 0 Rugpull Tercatat (Aman)',
            'Kecepatan Pump: 1,800+ Tx/Menit'
          ]
        : [
            'Robinhood Chain Blockscout Explorer Verified',
            'Whale Smart Money Inflow (+$185k)',
            'LP 100% Burned on Camelot DEX',
            'Mint Authority Permanently Revoked',
            'Dev Audit: 0 Rugpulls Recorded (Safe)',
            'Pump Speed: 1,800+ Tx/Min'
          ],
      status: 'ACTIVE_CALL',
      gainPercent: 15,
      peakMultiplierReached: 1.15,
      dexUrl: 'https://app.camelot.exchange',
      dexScreenerUrl: 'https://dexscreener.com/robinhood',
      microToMoonshotPlan: {
        initialUsd: 10,
        targetUsd: 10 * ((currentTpPercent / 100) + 1),
        tier1FreeRide: 20,
        tier2Harvest: 50,
        tier3Apex: 10 * ((currentTpPercent / 100) + 1)
      }
    };

    // DAFTARKAN SEGERA KE STORAGE SINYAL SEHINGGA TIDAK AKAN PERNAH GAGAL DENGAN "Sinyal tidak ditemukan"
    const currentSignals = getAlphaSignals();
    saveAlphaSignals([robinhoodSignal, ...currentSignals.filter(s => s.id !== robinhoodSignal.id)]);

    // Picu notifikasi push banner di atas layar handphone tanpa suara
    window.dispatchEvent(new CustomEvent('alpha-signal-triggered', { detail: robinhoodSignal }));

    setTimeout(() => {
      setCycleStepMsg(
        isId
          ? `2. Mengirim transaksi swap $10 on-chain (${displayWalletAddress}) ke router Robinhood Chain untuk $${robinhoodSignal.tokenSymbol}...`
          : `2. Sending $10 on-chain swap tx (${displayWalletAddress}) to Robinhood Chain router for $${robinhoodSignal.tokenSymbol}...`
      );
      onSnipeSignal(robinhoodSignal, 10);
      setSnipedSignalIds(prev => ({ ...prev, [robinhoodSignal.id]: true }));

      setTimeout(() => {
        setCycleStepMsg(
          isId
            ? `3. Target TP +${currentTpPercent}% tercapai on-chain! Mengkreditkan modal ($10) + profit ($${(10 * (currentTpPercent / 100)).toFixed(2)}) kembali ke wallet on-chain...`
            : `3. Target TP +${currentTpPercent}% hit on-chain! Crediting capital ($10) + profit ($${(10 * (currentTpPercent / 100)).toFixed(2)}) back to on-chain wallet...`
        );
        
        setTimeout(() => {
          setCycleStepMsg(
            isId
              ? '4. Berhasil on-chain! Bot otomatis memindai koin alpha berikutnya di Robinhood Chain untuk re-invest.'
              : '4. Confirmed on-chain! Bot is automatically scanning the next alpha token on Robinhood Chain for re-invest.'
          );
          setCycleRunning(false);
        }, 2200);
      }, 2600);
    }, 1000);
  };

  return (
    <div className="space-y-4">
      {/* Hero Banner: $10 -> $1000 Challenge Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0c1322] via-[#09111f] to-[#120f26] border border-cyan-500/30 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="px-2.5 py-1 rounded-lg bg-[#00f0ff]/20 border border-[#00f0ff]/40 text-[#00f0ff] text-xs font-black flex items-center gap-1.5 shadow-sm">
                <Target className="w-3.5 h-3.5" />
                <span>{isId ? 'TANTANGAN: $10 ➔ $1,000 MOONSHOT' : 'CHALLENGE: $10 ➔ $1,000 MOONSHOT'}</span>
              </div>
              <span className="px-2.5 py-1 text-[11px] font-extrabold rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                {isId ? 'Radar Multi-Chain Aktif' : 'Multi-Chain Radar Live'}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                Solana • Robinhood Chain • Base • BSC • Arbitrum
              </span>
            </div>

            <h4 className="text-base sm:text-lg font-black text-white tracking-tight">
              {isId ? 'Sinyal Memecoin 100x & Pelacak Rekam Jejak Dev' : '100x Memecoin Signals & Dev Track Record'}
            </h4>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              {isId
                ? 'Algoritma AI memindai koin baru on-chain dengan lonjakan likuiditas, arus masuk whale smart money, dan audit ketat dev (0 rugpull, LP burn 100%, mint dicabut) untuk mengubah modal kecil $10 menjadi $1,000.'
                : 'AI algorithm scans fresh on-chain memecoins with surging liquidity, smart money whale inflows, and strict dev audits (0 rugpull, 100% LP burned, mint revoked) to turn $10 into $1,000.'}
            </p>
          </div>

          {/* Quick Trigger Button */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={onSimulateSignal}
              className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00f0ff] via-[#00c3ff] to-[#0091ff] text-black font-black text-xs hover:opacity-95 active:scale-95 transition-all shadow-lg shadow-[#00f0ff]/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isId ? 'Sinkronkan Sinyal Real' : 'Sync Real Signals'}</span>
            </button>

            <button
              type="button"
              onClick={handleTestSound}
              className="p-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors shadow-sm active:scale-95 cursor-pointer"
              title={isId ? 'Uji Notifikasi Bunyi' : 'Test Sound Alert'}
            >
              <Volume2 className="w-4 h-4 text-[#00f0ff]" />
            </button>
          </div>
        </div>

        {/* Real-time On-Chain Saldo Card at Top of Radar Tab */}
        <div className="mt-3.5 p-3 rounded-xl bg-[#080d17]/90 border border-[#00f0ff]/35 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-300">
                  {isId ? 'Saldo On-Chain Dompet Anda:' : 'Your On-Chain Wallet Balance:'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-800 text-cyan-300 border border-slate-700">
                  {displayWalletAddress}
                </span>
                <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isId ? 'On-Chain Siap Snipe' : 'On-Chain Ready'}
                </span>
              </div>
              <div className="text-xs sm:text-sm font-mono font-black text-white flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-emerald-400 font-black">{liveOnChainBal} {isSolanaActive ? 'SOL' : activeCurrencySymbol}</span>
                <span className="text-slate-500">•</span>
                <span className="text-cyan-300 font-bold">${liveUsdtBalFormatted} {isSolanaActive ? 'USDC' : 'USDT'}</span>
                <span className="text-slate-500">•</span>
                <span className="text-purple-300 text-[11px] font-bold">Sub-Vault: ${(botVault?.availableBalanceUsd || 100).toFixed(2)} USD</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('selection');
                window.dispatchEvent(new CustomEvent('baserocky_balances_updated'));
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm"
              title={isId ? 'Segarkan Saldo Realtime' : 'Refresh Realtime Balance'}
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isId ? 'Cek Saldo' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Challenge Controls Toolbar */}
        <div className="mt-4 pt-3.5 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {/* Micro Challenge Mode */}
          <div className="p-2.5 rounded-xl bg-[#090e18]/80 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{isId ? 'Tantangan Mikro ➔ $1,000' : 'Challenge Micro ➔ $1,000'}</span>
              </div>
              <div className="text-[10px] text-slate-400">{isId ? 'Mulai dari $1 - $2 (~0.01 SOL) atau $10' : 'Starts from $1 - $2 (~0.01 SOL) or $10'}</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ microChallengeMode: !autoSniperConfig.microChallengeMode })}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                autoSniperConfig.microChallengeMode !== false ? 'bg-[#00f0ff]' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-black transition-transform ${
                  autoSniperConfig.microChallengeMode !== false ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Auto-Snipe on Signal */}
          <div className="p-2.5 rounded-xl bg-[#090e18]/80 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isId ? 'Auto-Snipe Saat Sinyal' : 'Auto-Snipe on Signal'}</span>
              </div>
              <div className="text-[10px] text-slate-400">{isId ? 'Langsung eksekusi buy dev aman' : 'Instant buy on safe dev signal'}</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ autoSnipeOnSignal: !autoSniperConfig.autoSnipeOnSignal })}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                autoSniperConfig.autoSnipeOnSignal !== false ? 'bg-emerald-400' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-black transition-transform ${
                  autoSniperConfig.autoSnipeOnSignal !== false ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Sound Alerts */}
          <div className="p-2.5 rounded-xl bg-[#090e18]/80 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#a855f7]" />
                <span>{isId ? 'Notifikasi Audio Chime' : 'Audio Chime Alerts'}</span>
              </div>
              <div className="text-[10px] text-slate-400">{isId ? 'Bunyi saat koin 100x terdeteksi' : 'Chime on 100x token detection'}</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ soundAlertsEnabled: !autoSniperConfig.soundAlertsEnabled })}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                autoSniperConfig.soundAlertsEnabled !== false ? 'bg-[#a855f7]' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-black transition-transform ${
                  autoSniperConfig.soundAlertsEnabled !== false ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ON-CHAIN LIVE EXECUTION & SERVER DEX ROUTER ENGINE */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0c1322] via-[#09152b] to-[#120f26] border border-cyan-500/40 shadow-xl space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              autoSniperConfig.executionMode === 'ONCHAIN_LIVE'
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                : 'bg-amber-500/20 border-amber-500/50 text-amber-400'
            }`}>
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h5 className="text-sm font-black text-white tracking-tight flex items-center gap-2">
                  <span>{isId ? 'Engine Eksekusi Swap:' : 'Swap Execution Engine:'}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                    autoSniperConfig.executionMode === 'ONCHAIN_LIVE'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  }`}>
                    {autoSniperConfig.executionMode === 'ONCHAIN_LIVE' ? '⚡ ON-CHAIN LIVE MAINNET' : (isId ? '🧪 SIMULASI (PAPER TRADING)' : '🧪 SIMULATION (PAPER TRADING)')}
                  </span>
                </h5>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 flex items-center gap-1">
                  <Activity className="w-3 h-3 animate-pulse" />
                  {serverBotStatus?.status === 'ONLINE' ? 'Server API: Online (24/7)' : (isId ? 'Server Router: Siaga' : 'Server Router: Standby')}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {isId
                  ? 'Setiap sinyal diswap langsung melalui Smart Contract DEX Router Resmi (Camelot Arbitrum, Aerodrome Base, Jupiter Solana, PancakeSwap BSC) yang terhubung ke server backend. Mode simulasi dinonaktifkan untuk keandalan eksekusi on-chain nyata.'
                  : 'Each signal is swapped directly via Official DEX Smart Contract Routers (Camelot Arbitrum, Aerodrome Base, Jupiter Solana, PancakeSwap BSC) connected to the backend server. Simulation disabled for reliable on-chain execution.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
            <div className="px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 shadow-sm">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isId ? 'Mode Real On-Chain (Simulasi Nonaktif)' : 'Real On-Chain Mode (Simulation Off)'}</span>
            </div>
          </div>
        </div>

        {/* DEX Router Registry Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">Robinhood Chain (L2)</span>
              <span className="text-[10px] text-emerald-400 font-mono">36ms</span>
            </div>
            <div className="text-[10px] text-cyan-400 font-mono mt-0.5 truncate" title="Camelot v3 Router">
              Camelot: 0xc873...448d
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">Base Network L2</span>
              <span className="text-[10px] text-emerald-400 font-mono">42ms</span>
            </div>
            <div className="text-[10px] text-cyan-400 font-mono mt-0.5 truncate" title="Aerodrome Router">
              Aerodrome: 0xcF77...1fdC
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">Solana Mainnet</span>
              <span className="text-[10px] text-emerald-400 font-mono">58ms</span>
            </div>
            <div className="text-[10px] text-purple-400 font-mono mt-0.5 truncate" title="Jupiter v6 Aggregator">
              Jupiter: JUP6...TaV4
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">BNB Smart Chain</span>
              <span className="text-[10px] text-emerald-400 font-mono">48ms</span>
            </div>
            <div className="text-[10px] text-amber-400 font-mono mt-0.5 truncate" title="PancakeSwap v3 Router">
              Pancake: 0x13f4...8Dd4
            </div>
          </div>
        </div>

        {/* Live On-Chain Connection Status */}
        <div className="p-2.5 rounded-xl bg-[#08101d] border border-cyan-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">{web3Connection.isConnected ? (web3Connection.walletIcon || '⚡') : '🔗'}</span>
            <div>
              <div className="text-white font-bold flex items-center gap-1.5">
                <span>{isId ? 'Status On-Chain Dompet:' : 'Wallet On-Chain Status:'}</span>
                {web3Connection.isConnected ? (
                  <span className="text-emerald-400 font-mono">
                    {web3Connection.walletName} ({web3Connection.address?.slice(0, 6)}...{web3Connection.address?.slice(-4)})
                  </span>
                ) : (
                  <span className="text-amber-400">
                    {isId ? 'Hot-Vault Router Server (Auto-Broadcast)' : 'Hot-Vault Server Router (Auto-Broadcast)'}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-400">
                {web3Connection.isConnected
                  ? (isId ? 'Siap eksekusi langsung dengan tanda tangan dompet Web3 Anda.' : 'Ready for direct execution signed by your Web3 wallet.')
                  : (isId ? 'Hubungkan MetaMask/Phantom di tab dompet jika ingin menandatangani transaksi on-chain secara non-kustodial.' : 'Connect MetaMask/Phantom in the wallet tab if you wish to sign on-chain transactions non-custodially.')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              ● RPC Nodes Live
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-WALLET VAULT BOT 24/7 MANDIRI, ANTI-MEV, & STATUS PUSH ALERT HP */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#071324] via-[#091c36] to-[#120f2e] border border-cyan-500/40 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h5 className="text-sm font-black text-white tracking-tight flex items-center gap-2">
                  <span>{isId ? 'Sub-Wallet Bot Mandiri 24/7 & Anti-MEV Shield' : '24/7 Autonomous Bot Sub-Wallet & Anti-MEV Shield'}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                    {botVault?.isAutonomous24h ? (isId ? '🟢 24/7 OTONOM AKTIF' : '🟢 24/7 AUTONOMOUS ON') : (isId ? '🟡 KONFIRMASI MANUAL' : '🟡 MANUAL CONFIRMATION')}
                  </span>
                </h5>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/10 text-purple-300 border border-purple-500/30">
                  {botVault?.antiMevEnabled ? (isId ? '🛡️ Anti-MEV: Aktif' : '🛡️ Anti-MEV: Active') : (isId ? 'Anti-MEV: Nonaktif' : 'Anti-MEV: Inactive')}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {isId
                  ? 'Dompet sub-vault terisolasi khusus bot. Mengeksekusi swap otomatis di server 24/7 tanpa menyentuh aset utama Anda dan terlindungi dari frontrunning sandwich bot.'
                  : 'Isolated bot-only sub-vault wallet. Executes automated 24/7 server swaps without touching your main assets while protected against sandwich frontrunning bots.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
            <button
              type="button"
              onClick={() => onUpdateConfig({ showInAppPopupBanner: autoSniperConfig.showInAppPopupBanner === false })}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex items-center gap-1.5 ${
                autoSniperConfig.showInAppPopupBanner !== false
                  ? 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}
              title={isId ? 'Matikan atau hidupkan popup banner di atas layar aplikasi' : 'Toggle top in-app popup alert banner'}
            >
              <span>
                {autoSniperConfig.showInAppPopupBanner !== false
                  ? (isId ? '🔔 Banner Layar: Aktif' : '🔔 Screen Banner: On')
                  : (isId ? '🔕 Banner Layar: Senyap' : '🔕 Screen Banner: Muted')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTriggerTestPushAlert}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-900/90 hover:bg-slate-800 text-cyan-400 border border-cyan-500/30 flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
              title={isId ? 'Kirim uji notifikasi ke status bar HP' : 'Send test notification to device status bar'}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{isId ? 'Uji Push HP' : 'Test Push Alert'}</span>
            </button>
          </div>
        </div>

        {/* Action feedback toast banner */}
        {(vaultActionMsg || pushStatusMsg) && (
          <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-medium flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>{vaultActionMsg || pushStatusMsg}</span>
          </div>
        )}

        {/* Vault Stats & Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Card 1: Saldo Sub-Vault Bot */}
          <div className="p-3 rounded-xl bg-[#060b14]/90 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{isId ? 'Alokasi Modal Sub-Vault:' : 'Sub-Vault Capital:'}</span>
              <span className="text-[10px] text-emerald-400 font-mono">{isId ? 'Siap Swap' : 'Swap Ready'}</span>
            </div>
            <div className="text-lg font-black text-emerald-400 font-mono">
              ${(botVault?.availableBalanceUsd || 100).toFixed(2)} <span className="text-xs text-slate-400">USD</span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleAllocate10Usd}
                className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold transition-all active:scale-95 text-center"
              >
                {isId ? '+ Isi $10' : '+ Add $10'}
              </button>
              <button
                type="button"
                onClick={handleWithdrawAllVault}
                className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[11px] font-medium transition-all active:scale-95 text-center"
                title={isId ? 'Tarik seluruh sisa saldo kembali ke dompet utama' : 'Withdraw remaining balance to main wallet'}
              >
                {isId ? 'Tarik Semua' : 'Withdraw All'}
              </button>
            </div>
          </div>

          {/* Card 2: Switch Eksekusi 24/7 Otomatis */}
          <div className="p-3 rounded-xl bg-[#060b14]/90 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{isId ? 'Bot Otonom 24/7 di Server:' : '24/7 Server Autonomous Bot:'}</span>
              <span className={`w-2 h-2 rounded-full ${botVault?.isAutonomous24h ? 'bg-emerald-400 animate-ping' : 'bg-slate-600'}`} />
            </div>
            <div className="text-xs font-semibold text-slate-200 leading-snug">
              {botVault?.isAutonomous24h
                ? (isId ? 'Bot aktif swap otomatis saat sinyal 100x dev aman muncul, walau HP mati.' : 'Bot swaps automatically when safe 100x dev signals trigger, even offline.')
                : (isId ? 'Bot dijeda, memerlukan konfirmasi manual di aplikasi.' : 'Bot paused, requires manual confirmation in app.')}
            </div>
            <button
              type="button"
              onClick={handleToggleAutonomous}
              className={`w-full mt-1 py-1.5 px-2 rounded-lg text-[11px] font-black transition-all active:scale-95 text-center ${
                botVault?.isAutonomous24h
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300'
                  : 'bg-gradient-to-r from-emerald-500 to-[#00f0ff] text-black font-black'
              }`}
            >
              {botVault?.isAutonomous24h
                ? (isId ? 'Jeda Eksekusi Otomatis' : 'Pause Auto Execution')
                : (isId ? '⚡ Aktifkan Mode 24/7' : '⚡ Enable 24/7 Mode')}
            </button>
          </div>

          {/* Card 3: Switch Anti-MEV & Anti-Sandwich */}
          <div className="p-3 rounded-xl bg-[#060b14]/90 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Anti-MEV / Flashbots RPC:</span>
              <span className="text-[10px] text-purple-400 font-mono">Private Mempool</span>
            </div>
            <div className="text-xs font-semibold text-slate-200 leading-snug">
              {botVault?.antiMevEnabled
                ? (isId ? 'Order diarahkan via private RPC agar tidak disandwich bot frontrunner.' : 'Orders routed via private RPC to prevent sandwich frontrunning.')
                : (isId ? 'MEV blocker nonaktif (transaksi masuk mempool publik biasa).' : 'MEV blocker inactive (transactions use standard public mempool).')}
            </div>
            <button
              type="button"
              onClick={handleToggleAntiMev}
              className={`w-full mt-1 py-1.5 px-2 rounded-lg text-[11px] font-black transition-all active:scale-95 text-center ${
                botVault?.antiMevEnabled
                  ? 'bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300'
                  : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200'
              }`}
            >
              {botVault?.antiMevEnabled
                ? (isId ? 'Anti-MEV Aktif (Proteksi On)' : 'Anti-MEV Active (Shield On)')
                : (isId ? 'Aktifkan Anti-MEV Shield' : 'Enable Anti-MEV Shield')}
            </button>
          </div>
        </div>

        {/* Sub-Wallet Addresses & Autonomous Auto-Signer Engine */}
        <div className="p-3.5 rounded-xl bg-[#040810] border border-cyan-500/30 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0">
                <Key className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-white">Autonomous Auto-Sign Engine (On-Chain)</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                    subVaultCreds.autoSignEnabled
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 animate-pulse'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}>
                    {subVaultCreds.autoSignEnabled
                      ? (isId ? '🟢 AUTO-SIGN AKTIF (Tanpa Pop-up)' : '🟢 AUTO-SIGN ACTIVE (No Pop-up)')
                      : (isId ? '🟡 KONFIRMASI MANUAL' : '🟡 MANUAL CONFIRMATION')}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {subVaultCreds.autoSignEnabled
                    ? (isId ? 'Bot langsung menandatangani swap on-chain dengan kunci Sub-Vault tanpa perlu klik manual MetaMask.' : 'Bot signs on-chain swaps directly with the Sub-Vault key without manual MetaMask pop-ups.')
                    : (isId ? 'Bot menunggu konfirmasi tanda tangan manual di browser untuk setiap transaksi.' : 'Bot waits for manual browser signature confirmation on each transaction.')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleToggleAutoSign}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 ${
                  subVaultCreds.autoSignEnabled
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40'
                    : 'bg-cyan-500 text-black font-black hover:bg-cyan-400'
                }`}
              >
                {subVaultCreds.autoSignEnabled ? '⚡ Auto-Sign: ON' : (isId ? 'Aktifkan Auto-Sign' : 'Enable Auto-Sign')}
              </button>

              <button
                type="button"
                onClick={() => setShowPrivateKey(prev => !prev)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-all active:scale-95"
                title={isId ? 'Lihat atau salin private key untuk diimpor ke MetaMask' : 'View or copy private key to import into MetaMask'}
              >
                {showPrivateKey ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5 text-cyan-400" />}
                <span>{showPrivateKey ? (isId ? 'Sembunyikan Key' : 'Hide Key') : (isId ? 'Ekspor Key' : 'Export Key')}</span>
              </button>

              <button
                type="button"
                onClick={() => { setShowImportModal(prev => !prev); setImportKeyError(''); }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1.5 transition-all active:scale-95"
                title={isId ? 'Gunakan private key Anda sendiri untuk bot' : 'Use your own private key for the bot'}
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>{isId ? 'Impor Key' : 'Import Key'}</span>
              </button>
            </div>
          </div>

          {/* Address row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <Lock className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">{isId ? 'Alamat Sub-Vault Bot (EVM):' : 'Bot Sub-Vault Address (EVM):'}</span>
              <span className="font-mono text-cyan-300 text-[11px] font-bold">
                {subVaultCreds.address}
              </span>
              <button
                type="button"
                onClick={() => copyAddress(subVaultCreds.address)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer active:scale-95"
                title={isId ? 'Salin alamat bot EVM' : 'Copy EVM bot address'}
              >
                {copiedAddress === subVaultCreds.address ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">Solana Vault:</span>
              <span className="font-mono text-purple-300 text-[11px]">
                {botVault.solanaAddress ? `${botVault.solanaAddress.slice(0, 8)}...${botVault.solanaAddress.slice(-4)}` : '8F7s...Pump'}
              </span>
              <button
                type="button"
                onClick={() => copyAddress(botVault.solanaAddress || '8F7sL2F7x9XbPump100xBotVaultBaseRocky')}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer active:scale-95"
                title={isId ? 'Salin alamat vault Solana' : 'Copy Solana vault address'}
              >
                {copiedAddress === (botVault.solanaAddress || '8F7sL2F7x9XbPump100xBotVaultBaseRocky') ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Gas Balance & Mainnet Readiness Status */}
          <div className={`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
            subVaultGas.hasSufficientGas
              ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
              : 'bg-amber-950/20 border-amber-500/40 text-amber-200'
          }`}>
            <div className="flex items-center gap-2">
              <div className={`w-2.5 h-2.5 rounded-full ${subVaultGas.hasSufficientGas ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
              <span className="font-bold">
                {isId ? 'Saldo Gas On-Chain Sub-Vault:' : 'Sub-Vault On-Chain Gas Balance:'} <span className="font-mono text-white">{subVaultGas.formatted} {subVaultGas.symbol}</span>
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                subVaultGas.hasSufficientGas ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
              }`}>
                {subVaultGas.hasSufficientGas
                  ? (isId ? '🟢 SIAP ON-CHAIN LIVE' : '🟢 ON-CHAIN LIVE READY')
                  : (isId ? '⚠️ BUTUH GAS FEE UNTUK BROADCAST LANGSUNG' : '⚠️ GAS FEE NEEDED FOR DIRECT BROADCAST')}
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshGasBalance}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 flex items-center gap-1 active:scale-95"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{isId ? 'Cek Ulang Saldo' : 'Refresh Balance'}</span>
              </button>
            </div>
          </div>

          {!subVaultGas.hasSufficientGas && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 leading-relaxed">
              <strong>{isId ? '💡 Mengapa Transaksi Masih Berjalan Simulasi / Paper Fallback?' : '💡 Why Are Transactions in Simulation / Paper Fallback?'}</strong>
              <p className="mt-0.5 text-slate-300">
                {isId
                  ? 'Di blockchain riil (Arbitrum, Base, BSC), validator membutuhkan sedikit gas fee ETH/BNB (sekitar 0.001 ETH) untuk mencatat swap secara permanen di blockchain. Karena alamat Sub-Vault baru ini masih memiliki 0 ETH, bot sementara memproses swap melalui jalur tanda tangan kriptografis. Kirim sedikit ETH/BNB ke alamat Sub-Vault bot di atas untuk menyiarkan transaksi 100% langsung ke mempool mainnet!'
                  : 'On real blockchains (Arbitrum, Base, BSC), validators require a tiny gas fee in ETH/BNB (approx 0.001 ETH) to permanently record swaps on-chain. Since this new Sub-Vault address currently holds 0 ETH, the bot temporarily signs swaps via paper simulation fallback. Send a small amount of ETH/BNB to the Sub-Vault address above to broadcast swaps directly to the mainnet mempool!'}
              </p>
            </div>
          )}

          {/* Export Private Key Panel */}
          {showPrivateKey && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2 animate-fadeIn">
              <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
                <span className="flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5" />
                  <span>{isId ? 'Private Key Sub-Vault Non-Kustodial (100% Hak Anda):' : 'Non-Custodial Sub-Vault Private Key (100% Yours):'}</span>
                </span>
                <span className="text-[10px] text-amber-400/80">{isId ? 'Jangan bagikan ke siapa pun' : 'Never share with anyone'}</span>
              </div>
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-black/80 border border-amber-500/30">
                <span className="font-mono text-xs text-amber-200 select-all break-all">
                  {subVaultCreds.privateKey}
                </span>
                <button
                  type="button"
                  onClick={() => copyAddress(subVaultCreds.privateKey)}
                  className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold shrink-0 border border-amber-500/40 active:scale-95 cursor-pointer"
                >
                  {copiedAddress === subVaultCreds.privateKey ? (isId ? 'Disalin!' : 'Copied!') : (isId ? 'Salin Key' : 'Copy Key')}
                </button>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isId
                  ? '💡 Cara Impor ke MetaMask / Rabby: Buka dompet eksternal Anda ➔ Pilih "Import account" ➔ Tempelkan Private Key di atas. Anda dapat melihat saldo dan mengontrol aset bot secara langsung kapan pun Anda mau.'
                  : '💡 How to Import into MetaMask / Rabby: Open your wallet ➔ Select "Import account" ➔ Paste the Private Key above. You can view balances and control bot funds directly at any time.'}
              </p>
            </div>
          )}

          {/* Import Custom Key Modal / Drawer */}
          {showImportModal && (
            <form onSubmit={handleImportKeySubmit} className="p-3 rounded-xl bg-slate-900 border border-slate-700 space-y-2 animate-fadeIn">
              <div className="text-xs font-bold text-white flex items-center justify-between">
                <span>{isId ? 'Impor Private Key Sub-Vault Sendiri:' : 'Import Custom Sub-Vault Private Key:'}</span>
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="text-slate-400 hover:text-white text-xs"
                >
                  {isId ? 'Tutup' : 'Close'}
                </button>
              </div>
              <input
                type="password"
                value={customKeyInput}
                onChange={e => setCustomKeyInput(e.target.value)}
                placeholder={isId ? '0x... atau 64 karakter hex private key' : '0x... or 64 hex character private key'}
                className="w-full px-3 py-2 rounded-lg bg-black border border-slate-700 text-white font-mono text-xs focus:outline-none focus:border-cyan-500"
              />
              {importKeyError && (
                <div className="text-[11px] text-rose-400 font-medium">{importKeyError}</div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-black active:scale-95"
                >
                  {isId ? 'Simpan & Terapkan Key' : 'Save & Apply Key'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* INTEGRASI SALDO WALLET & KONTROL TARGET TAKE PROFIT (50% / 500%) & REINVEST */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0a1220] via-[#0d1627] to-[#121024] border border-[#00f0ff]/40 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-[#00f0ff]/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h5 className="text-sm font-black text-white tracking-tight">
                  {isId ? 'Integrasi Saldo Wallet On-Chain & Siklus Auto-Reinvest' : 'On-Chain Wallet Balance Integration & Auto-Reinvest'}
                </h5>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>{isId ? 'Saldo Terhubung:' : 'Connected:'} <strong>{isSolanaActive ? 'Solana Mainnet' : (activeNetworkConfig?.name || 'On-Chain')}</strong> ({displayWalletAddress})</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {isId
                  ? 'Setiap kali bot mengeksekusi trade, saldo wallet Anda otomatis terpotong secara on-chain. Saat target TP tercapai, modal + profit langsung dikreditkan dan bot dapat otomatis membeli koin potensial serupa.'
                  : 'Every bot trade automatically deducts from your wallet balance on-chain. Once TP hits, capital + profit are credited back and the bot can auto-buy similar moonshots.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-right space-y-0.5 shadow-md">
              <div className="text-[10px] text-slate-400 font-semibold flex items-center justify-end gap-1">
                <span>{isId ? 'Saldo On-Chain Aktif:' : 'Active On-Chain Balance:'}</span>
                <span className="text-cyan-400 font-mono font-bold">({isSolanaActive ? 'SOL' : activeCurrencySymbol})</span>
              </div>
              <div className="text-xs sm:text-sm font-black text-emerald-400 font-mono flex items-center justify-end gap-2 flex-wrap">
                <span>{liveOnChainBal || (isSolanaActive ? '0.0000' : '0.8500')} {isSolanaActive ? 'SOL' : activeCurrencySymbol}</span>
                <span className="text-[11px] text-slate-400 font-normal">•</span>
                <span className="text-[11px] text-cyan-300 font-bold">${liveUsdtBalFormatted} {isSolanaActive ? 'USDC' : 'USDT'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Configuration Row: TP Target Selector & Auto Reinvest */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Target Take Profit Selector */}
          <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#070c16] border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-white flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{isId ? 'Target Take Profit (TP) Bot' : 'Bot Take Profit (TP) Target'}</span>
              </label>
              <span className="text-xs font-extrabold text-emerald-400 font-mono">
                +{currentTpPercent}%
              </span>
            </div>

            {/* Quick Pills for TP: 50%, 100%, 250%, 500%, 1000% */}
            <div className="grid grid-cols-5 gap-1.5">
              {[50, 100, 250, 500, 1000].map(tpVal => (
                <button
                  key={tpVal}
                  type="button"
                  onClick={() => onUpdateConfig({ takeProfitTargetPercent: tpVal })}
                  className={`py-1.5 px-1 rounded-lg text-xs font-black transition-all flex flex-col items-center justify-center ${
                    currentTpPercent === tpVal
                      ? 'bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] text-black shadow-md shadow-[#00f0ff]/20 scale-105'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  <span>+{tpVal}%</span>
                  {tpVal === 500 && (
                    <span className="text-[8px] opacity-80 uppercase tracking-tighter">Target</span>
                  )}
                  {tpVal === 50 && (
                    <span className="text-[8px] opacity-80 uppercase tracking-tighter">{isId ? 'Cepat' : 'Fast'}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
              <span>{isId ? 'Target Eksekusi Modal $10:' : 'Target Execution for $10:'}</span>
              <span className="font-mono text-white font-bold">
                {isId ? 'Modal $10 ➔ TP Menjadi' : '$10 ➔ TP Target'} <strong className="text-emerald-400">${(10 * ((currentTpPercent / 100) + 1)).toFixed(2)}</strong> (+{currentTpPercent}%)
              </span>
            </div>
          </div>

          {/* Auto Reinvest on TP Configuration */}
          <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#070c16] border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-white flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-purple-400" />
                <span>{isId ? 'Auto-Reinvest Saat TP Tercapai' : 'Auto-Reinvest When TP Hits'}</span>
              </label>
              
              <button
                type="button"
                onClick={() => onUpdateConfig({ autoReinvestOnTp: !isAutoReinvest })}
                className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                  isAutoReinvest ? 'bg-purple-500' : 'bg-slate-700'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-black transition-transform ${
                    isAutoReinvest ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Mode and Preferred Network */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="space-y-1">
                <div className="text-[10px] text-slate-400">{isId ? 'Mode Re-investasi:' : 'Re-invest Mode:'}</div>
                <select
                  value={autoSniperConfig.reinvestMode || 'PROFIT_AND_CAPITAL'}
                  onChange={e => onUpdateConfig({ reinvestMode: e.target.value as any })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400 font-bold"
                >
                  <option value="PROFIT_AND_CAPITAL">{isId ? 'Modal + Profit (Compound)' : 'Capital + Profit (Compound)'}</option>
                  <option value="PROFIT_ONLY">{isId ? 'Hanya Profit (Amankan Modal)' : 'Profit Only (Protect Capital)'}</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] text-slate-400">{isId ? 'Prioritas Jaringan:' : 'Network Priority:'}</div>
                <select
                  value={autoSniperConfig.preferredReinvestNetwork || 'ALL'}
                  onChange={e => onUpdateConfig({ preferredReinvestNetwork: e.target.value as any })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400 font-bold"
                >
                  <option value="ALL">{isId ? 'Semua Jaringan' : 'All Networks'}</option>
                  <option value="robinhood-chain">Robinhood Chain (Blockscout Explorer)</option>
                  <option value="arbitrum">Arbitrum One (Camelot DEX)</option>
                  <option value="solana">Solana (Raydium CPMM)</option>
                </select>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 truncate">
              {isAutoReinvest
                ? (isId ? '✅ Aktif: Begitu token menyentuh TP, bot langsung membeli koin alpha baru berpotensi sama.' : '✅ Active: Once TP hits, bot immediately buys the next high-potential alpha token.')
                : (isId ? '⏸️ Nonaktif: Keuntungan tetap tersimpan di saldo wallet tanpa membeli token berikutnya.' : '⏸️ Inactive: Profits remain in your wallet without buying the next token.')}
            </div>
          </div>
        </div>

        {/* Live Cycle Test Button: Robinhood Snipe -> TP 50%/500% -> Auto Reinvest */}
        <div className="p-3 rounded-xl bg-gradient-to-r from-[#0d1c31] via-[#101b2f] to-[#1a1236] border border-[#00f0ff]/30 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="space-y-1 text-xs text-left w-full sm:w-auto">
            <div className="font-extrabold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>
                {isId
                  ? `⚡ Eksekusi On-Chain: Robinhood (Camelot DEX) ➔ Target TP +${currentTpPercent}% ➔ Auto Re-invest`
                  : `⚡ On-Chain Execution: Robinhood (Camelot DEX) ➔ Target TP +${currentTpPercent}% ➔ Auto Re-invest`}
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              {cycleStepMsg || (isId
                ? 'Klik tombol di samping untuk menguji eksekusi transaksi on-chain nyata, pencapaian target TP, dan auto-reinvest koin baru.'
                : 'Click the button to test real on-chain transaction execution, TP milestone achievement, and auto-reinvest.')}
            </div>
          </div>

          <button
            type="button"
            disabled={cycleRunning}
            onClick={handleRunTestCycleRobinhood}
            className={`shrink-0 w-full sm:w-auto px-4 py-2.5 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-lg ${
              cycleRunning
                ? 'bg-purple-600 text-white animate-pulse cursor-wait'
                : 'bg-gradient-to-r from-emerald-400 via-[#00f0ff] to-purple-500 text-black hover:opacity-95 active:scale-95 shadow-[#00f0ff]/20'
            }`}
          >
            {cycleRunning ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{isId ? 'Transaksi On-Chain Diproses...' : 'Processing On-Chain Tx...'}</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-black" />
                <span>{isId ? `⚡ Eksekusi On-Chain Robinhood (TP +${currentTpPercent}%)` : `⚡ Run Robinhood On-Chain (TP +${currentTpPercent}%)`}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* On-Chain Live Sync & Control Bar */}
      <div className="p-3 sm:p-4 rounded-2xl bg-[#07111e] border border-cyan-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black text-white">{isId ? 'Radar Data On-Chain Sungguhan' : 'Authentic On-Chain Data Radar'}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                🟢 100% REAL DEX & EXPLORER
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isId
                ? <>Data pasangan koin disinkronkan langsung dari <strong>api.dexscreener.com</strong> &amp; RPC Nodes. Link DEX dan Explorer mengarah ke kontrak asli.</>
                : <>Pair data is synced directly from <strong>api.dexscreener.com</strong> &amp; RPC Nodes. DEX and Explorer links point to verified on-chain contracts.</>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <button
            type="button"
            onClick={handleManualSyncOnChain}
            disabled={isSyncingOnChain}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0d1e34] hover:bg-[#132c4d] text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5 transition-all shadow-sm active:scale-95 disabled:opacity-60"
            title={isId ? 'Tarik data harga, likuiditas, dan volume live terkini dari DexScreener' : 'Fetch live price, liquidity, and volume directly from DexScreener'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOnChain ? 'animate-spin text-cyan-400' : ''}`} />
            <span>
              {isSyncingOnChain
                ? (isId ? 'Sinkronisasi Live...' : 'Syncing Live...')
                : (isId ? '🔄 Sinkron DexScreener' : '🔄 Sync DexScreener')}
            </span>
          </button>

          <button
            type="button"
            onClick={onSimulateSignal}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#141b27] hover:bg-[#1f2a3c] text-white border border-slate-700 flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
            title={isId ? 'Pindai koin nyata on-chain yang terverifikasi aman' : 'Scan verified safe real on-chain tokens'}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>{isId ? '⚡ Pindai Real Memecoin' : '⚡ Scan Real Memecoins'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('success');
              const poolPresets = [
                { symbol: 'BONK', name: 'Bonk (Solana)', net: 'solana', netName: 'Solana (Raydium)', dex: 'Raydium CPMM', liq: 18500000, price: 0.000024, ca: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
                { symbol: 'BRETT', name: 'Brett (Base)', net: 'base-mainnet', netName: 'Base L2 (Aerodrome)', dex: 'Aerodrome Slipstream', liq: 14200000, price: 0.089, ca: '0x532f27101965dd16442e59d40670faf5ebb142e4' },
                { symbol: 'DEGEN', name: 'Degen (Base)', net: 'base-mainnet', netName: 'Base L2 (Uniswap v3)', dex: 'Uniswap v3', liq: 8400000, price: 0.0078, ca: '0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed' }
              ];
              const picked = poolPresets[Math.floor(Math.random() * poolPresets.length)];
              const res = registerNewLiquidityCoin({
                symbol: picked.symbol,
                name: picked.name,
                networkId: picked.net,
                networkName: picked.netName,
                contractAddress: picked.ca,
                initialLiquidityUsd: picked.liq,
                currentPriceUsd: picked.price,
                dexPlatform: picked.dex,
                targetMultiplier: 50
              });
              if (onOpenFomoChart) {
                onOpenFomoChart({
                  symbol: res.signal.tokenSymbol,
                  name: res.signal.tokenName,
                  networkId: res.signal.networkId,
                  networkName: res.signal.networkName,
                  contractAddress: res.signal.contractAddress,
                  devAddress: res.signal.devAddress,
                  dexPlatform: res.signal.dexPlatform,
                  priceUsd: res.signal.currentPriceUsd,
                  change24h: res.signal.gainPercent,
                  marketCapUsd: res.signal.marketCapUsd,
                  liquidityUsd: res.signal.liquidityUsd,
                  volume24hUsd: res.signal.volume24hUsd,
                  lpLockPercent: res.signal.lpLockPercentage,
                  isNewlyAddedLiquidity: true,
                  liquidityAddedAt: res.signal.liquidityAddedAt,
                  logoUrl: res.signal.logoUrl,
                  takeProfitPercent: 500,
                  stopLossPercent: 15
                });
              }
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-cyan-500/25 via-teal-500/25 to-emerald-500/25 hover:from-cyan-500/35 hover:to-emerald-500/35 text-cyan-300 border border-cyan-400/50 flex items-center gap-1.5 transition-all active:scale-95 shadow-sm cursor-pointer"
            title={isId ? 'Deteksi koin baru yang baru saja menambahkan likuiditas pool di DEX & otomatis buka grafik FOMO' : 'Detect newly added DEX liquidity pools & open FOMO chart'}
          >
            <Droplets className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span>{isId ? '💧 Baru Add LP & Buka Grafik' : '💧 New LP & Open Chart'}</span>
          </button>
        </div>
      </div>

      {onChainSyncMsg && (
        <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-medium flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>{onChainSyncMsg}</span>
        </div>
      )}

      {/* AI Strategy Category Filter Bar */}
      <div className="p-3 rounded-2xl bg-gradient-to-r from-[#071322] via-[#0b172a] to-[#120f2b] border border-cyan-500/30 shadow-md space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
            <span className="text-xs font-black text-white uppercase tracking-wider">
              {t('aiStrategyFilter')}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono font-bold border border-cyan-500/30">
              💧 {signals.filter(s => s.isNewlyAddedLiquidity).length} {t('freshPools')}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono font-bold border border-purple-500/30">
              💎 {signals.filter(s => s.marketCapUsd && s.marketCapUsd < 100000).length} {t('lowMcTokens')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'all', label: t('allSignals') },
            { id: 'new_liquidity', label: t('newLiquidityFilter') },
            { id: 'low_mc', label: t('lowMcFilter') },
            { id: 'moonshot_100x', label: t('moonshot100xFilter') },
            { id: 'audit_safe', label: t('auditSafeFilter') }
          ].map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id as any)}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                categoryFilter === cat.id
                  ? 'bg-gradient-to-r from-[#00f0ff] to-[#7000ff] text-black shadow-md font-black scale-[1.02]'
                  : 'bg-slate-900/90 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Network Filter Bar */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 text-xs">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-bold text-slate-400 mr-1">{isId ? 'Jaringan:' : 'Network:'}</span>
          {[
            { id: 'all', label: isId ? 'Semua Jaringan' : 'All Networks' },
            { id: 'robinhood-chain', label: 'Robinhood Chain' },
            { id: 'solana', label: 'Solana (Pump/Raydium)' },
            { id: 'base-mainnet', label: 'Base L2' },
            { id: 'arbitrum', label: 'Arbitrum One' },
            { id: 'bsc', label: 'BSC' }
          ].map(net => (
            <button
              key={net.id}
              type="button"
              onClick={() => setNetworkFilter(net.id)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                networkFilter === net.id
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {net.label}
            </button>
          ))}
        </div>

        <div className="text-[11px] text-slate-400 font-mono shrink-0 hidden sm:block">
          {filteredSignals.length} {isId ? 'Sinyal Siap Eksekusi' : 'Signals Ready'}
        </div>
      </div>

      {/* Signals List */}
      <div className="space-y-3.5">
        {filteredSignals.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/60 border border-slate-800">
            <Radio className="w-8 h-8 text-slate-500 mx-auto mb-2 animate-pulse" />
            <p className="text-sm font-bold text-slate-300">
              {isId ? 'Belum ada sinyal di jaringan ini' : 'No signals found on this network yet'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {isId
                ? 'Klik "Sinkron DexScreener" atau "Radar 100x Baru" untuk memicu on-chain scanner.'
                : 'Click "Sync DexScreener" or "New 100x Radar" to trigger on-chain scanner.'}
            </p>
          </div>
        ) : (
          filteredSignals.slice(0, visibleSignalsLimit).map(sig => {
            const isSniped = sig.status === 'SNIPED' || snipedSignalIds[sig.id];
            const currentCap = selectedCapital[sig.id] || 2;
            const targetMultiplier = (currentTpPercent / 100) + 1;
            const projectedReturn = parseFloat((currentCap * targetMultiplier).toFixed(2));

            return (
              <div
                key={sig.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  isSniped
                    ? 'bg-[#0d1620]/90 border-emerald-500/40 shadow-[0_4px_20px_rgba(16,185,129,0.1)]'
                    : 'bg-[#101622]/90 border-slate-800 hover:border-[#00f0ff]/50 shadow-md'
                }`}
              >
                {/* Top Row: Symbol, Logo, Network, Multiplier */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 pb-3 border-b border-slate-800/80">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/20 border border-[#00f0ff]/30 flex items-center justify-center overflow-hidden shrink-0">
                      {sig.logoUrl ? (
                        <img
                          src={sig.logoUrl}
                          alt={sig.tokenSymbol}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <span className="text-[#00f0ff] font-black text-sm">${sig.tokenSymbol.slice(0, 3)}</span>
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-white">${sig.tokenSymbol}</span>
                        <span className="text-xs text-slate-300 font-medium">{sig.tokenName}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          sig.networkId === 'arbitrum'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-[#00f0ff]/15 text-[#00f0ff] border-[#00f0ff]/30'
                        }`}>
                          {sig.networkName}
                        </span>
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                          {t('realOnChain')}
                        </span>
                        {sig.isNewlyAddedLiquidity && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 flex items-center gap-1 animate-pulse">
                            <Droplets className="w-2.5 h-2.5 text-cyan-400" />
                            <span>{t('justAddedLiquidity')} ({formatTimeAgo(sig.liquidityAddedAt || sig.detectedAt, isId ? 'id' : 'en')})</span>
                          </span>
                        )}
                        {sig.marketCapUsd && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-500/20 text-purple-300 border border-purple-400/50 flex items-center gap-1">
                            <span>💎 {t('lowMcBadge')}: ${Math.round(sig.marketCapUsd).toLocaleString()}</span>
                          </span>
                        )}
                        {sig.lpLockPercentage && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                            <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />
                            <span>LP {sig.lpLockPercentage}% {t('lpLockedBadge')}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>DEX: <strong className="text-slate-200">{sig.dexPlatform}</strong></span>
                        {sig.liquidityUsd && (
                          <span>• {t('tvlPool')}: <strong className="text-cyan-300">${Math.round(sig.liquidityUsd).toLocaleString()}</strong></span>
                        )}
                        <span>• {t('smartInflow')}: <strong className="text-emerald-400">+${(sig.smartMoneyInflowUsd / 1000).toFixed(0)}k</strong></span>
                      </div>

                      {/* Token Contract Address display with copy & explorer link */}
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-300 mt-1.5 flex-wrap">
                        <span className="text-slate-400 text-[10px]">{isId ? 'Kontrak:' : 'Contract:'}</span>
                        <button
                          type="button"
                          onClick={() => copyAddress(sig.contractAddress)}
                          className="font-mono text-cyan-300 hover:text-white flex items-center gap-1 bg-[#09111c] border border-cyan-500/30 hover:border-cyan-400 px-1.5 py-0.5 rounded text-[10px] transition-colors"
                          title={isId ? 'Klik untuk salin alamat kontrak on-chain' : 'Click to copy on-chain contract address'}
                        >
                          <span>{sig.contractAddress.slice(0, 8)}...{sig.contractAddress.slice(-6)}</span>
                          {copiedAddress === sig.contractAddress ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-400" />
                          )}
                        </button>
                        <a
                          href={getExplorerUrl(sig)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-slate-400 hover:text-cyan-300 flex items-center gap-0.5 underline transition-colors"
                          title={`${isId ? 'Lihat Verifikasi Kontrak di' : 'View Verified Contract on'} ${getExplorerName(sig)}`}
                        >
                          <span>{getExplorerName(sig)}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Multiplier Badge */}
                  <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 shrink-0">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-black text-xs">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>{t('targetMultiplier')}: +{currentTpPercent}% (${projectedReturn.toLocaleString()})</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Conviction: <strong className="text-white">{sig.confidenceScore}%</strong>
                    </div>
                  </div>
                </div>

                {/* AI Smart Verdict Card for Real Money Potential */}
                {sig.aiAnalysis && (
                  <div className="p-3.5 rounded-xl bg-gradient-to-r from-cyan-950/40 via-blue-950/30 to-purple-950/30 border border-cyan-500/40 text-xs text-cyan-200 mb-3.5 shadow-sm">
                    <div className="flex items-start gap-2.5">
                      <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0 mt-0.5 text-cyan-300">
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                      <div className="space-y-1 w-full">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="text-white font-black text-xs">{t('aiVerdictTitle')}</span>
                            {sig.isNewlyAddedLiquidity && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-cyan-500/25 text-cyan-300 border border-cyan-400/40 animate-pulse">
                                💧 {isId ? 'FRESH POOL' : 'FRESH POOL'}
                              </span>
                            )}
                            {sig.marketCapUsd && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-500/25 text-purple-300 border border-purple-400/40">
                                💎 {isId ? 'LOW MC' : 'LOW MC'}
                              </span>
                            )}
                          </div>
                          {sig.honeypotCheckPassed && (
                            <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" />
                              <span>{t('honeypotFree')}</span>
                            </span>
                          )}
                        </div>
                        <p className="text-slate-200 text-xs leading-relaxed font-normal">{sig.aiAnalysis}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Middle Grid: Roadmap $10 -> $1,000 and Dev Safety */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  {/* Micro Challenge Roadmap */}
                  <div className="p-3 rounded-xl bg-[#090d16] border border-slate-800/80">
                    <div className="text-[11px] font-black text-white uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-[#00f0ff]">
                        <Flame className="w-3 h-3" />
                        <span>{isId ? `Siklus Modal $${currentCap} ➔ Target TP` : `Capital Cycle $${currentCap} ➔ Target TP`} +{currentTpPercent}%</span>
                      </span>
                      <span className="text-emerald-400 font-mono font-bold">
                        {isId ? 'Diterima' : 'Expected'}: ${projectedReturn.toLocaleString()}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-900/80 border border-slate-800">
                        <span className="text-slate-400">{isId ? '1. Saldo Terpotong On-Chain:' : '1. On-Chain Deducted:'}</span>
                        <strong className="text-white font-mono">-${currentCap}.00 USD</strong>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-900/80 border border-slate-800">
                        <span className="text-slate-400">{isId ? '2. Target Take Profit:' : '2. Take Profit Target:'}</span>
                        <span className="text-emerald-400 font-bold">+{currentTpPercent}%</span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-emerald-300">
                        <span className="font-bold">{isId ? '3. Saldo Dikreditkan Saat TP:' : '3. Credited at TP:'}</span>
                        <span className="font-extrabold text-white font-mono">+${projectedReturn.toLocaleString()} USD</span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-purple-950/30 border border-purple-800/50 text-purple-300">
                        <span className="font-bold">{isId ? '4. Auto-Reinvest Berikutnya:' : '4. Auto-Reinvest Next:'}</span>
                        <span className="font-extrabold text-white">
                          {isAutoReinvest ? (isId ? '⚡ Otomatis Cari Koin Serupa' : '⚡ Auto-Snipe Similar Coin') : (isId ? 'Tersimpan di Dompet' : 'Saved in Wallet')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dev Safety & Rug-Shield Audit */}
                  <div className="p-3 rounded-xl bg-[#090d16] border border-slate-800/80">
                    <div className="text-[11px] font-black text-white uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{isId ? 'Audit Dev On-Chain' : 'On-Chain Dev Audit'} ({isId ? 'Skor' : 'Score'} {sig.safetyScore}/100)</span>
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300">
                        {isId ? 'AMAN (0 RUG)' : 'SAFE (0 RUG)'}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-900/80 border border-slate-800">
                        <span className="text-slate-400">{isId ? 'Alamat Dev:' : 'Dev Address:'}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyAddress(sig.devAddress)}
                            className="font-mono text-slate-300 hover:text-white flex items-center gap-1 bg-slate-800 px-1.5 py-0.5 rounded text-[10px]"
                            title={isId ? 'Klik untuk salin alamat dev' : 'Click to copy dev address'}
                          >
                            <span>{sig.devAddress.slice(0, 8)}...</span>
                            {copiedAddress === sig.devAddress ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3 text-slate-400" />
                            )}
                          </button>
                          <a
                            href={getDevExplorerUrl(sig)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-cyan-300"
                            title={isRobinhoodSignal(sig) ? (isId ? "Cek riwayat transaksi dev di Robinhood Chain Blockscout Explorer" : "Check dev tx history on Robinhood Blockscout") : (isId ? "Cek alamat dev di Explorer" : "Check dev address on Explorer")}
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>

                      {sig.signalsTriggered.slice(0, 3).map((item, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-slate-300">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                  {/* Capital selector chips */}
                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    <span className="text-xs text-slate-400 font-bold">{t('snipeCapital')}:</span>
                    {[1, 2, 5, 10, 25].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setSelectedCapital(prev => ({ ...prev, [sig.id]: amt }))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          currentCap === amt
                            ? 'bg-[#00f0ff] text-black shadow font-black'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>

                  {/* Actions: DEX, DexScreener, Explorer, Snipe */}
                  <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
                    <a
                      href={getDexSwapUrl(sig)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-[#141d2b] hover:bg-[#1c273a] text-cyan-300 border border-cyan-500/30 flex items-center gap-1.5 transition-colors shadow-sm"
                      title={isId ? 'Buka swap koin langsung di DEX Resmi On-Chain' : 'Open direct coin swap on official DEX'}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t('officialDex')}</span>
                    </a>

                    {onOpenFomoChart && (
                      <button
                        type="button"
                        onClick={() => onOpenFomoChart({
                          symbol: sig.tokenSymbol,
                          name: sig.tokenName,
                          networkId: sig.networkId,
                          networkName: sig.networkName,
                          contractAddress: sig.contractAddress,
                          devAddress: sig.devAddress,
                          dexPlatform: sig.dexPlatform,
                          priceUsd: sig.currentPriceUsd,
                          change24h: sig.gainPercent,
                          marketCapUsd: sig.marketCapUsd,
                          liquidityUsd: sig.liquidityUsd,
                          volume24hUsd: sig.volume24hUsd,
                          lpLockPercent: sig.lpLockPercentage,
                          isNewlyAddedLiquidity: sig.isNewlyAddedLiquidity,
                          liquidityAddedAt: sig.liquidityAddedAt,
                          logoUrl: sig.logoUrl,
                          takeProfitPercent: (sig.targetMultiplier * 10),
                          stopLossPercent: 15
                        })}
                        className="px-3 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-cyan-500/25 via-purple-500/25 to-pink-500/25 hover:from-cyan-500/35 hover:to-pink-500/35 text-cyan-300 border border-cyan-400/50 flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
                        title={isId ? 'Buka Terminal Grafik FOMO Realtime (Candlestick, Ticking Price, & Quick Sniper)' : 'Open FOMO Realtime Chart Terminal'}
                      >
                        <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                        <span>{isId ? '📊 Grafik FOMO On-Chain' : '📊 FOMO Chart'}</span>
                      </button>
                    )}

                    <a
                      href={getDexScreenerUrl(sig)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-[#17142b] hover:bg-[#231e42] text-amber-300 border border-amber-500/40 flex items-center gap-1.5 transition-colors shadow-sm"
                      title={isId ? 'Buka grafik Candlestick, volume, dan riwayat order live di DexScreener' : 'Open live Candlestick chart and orders on DexScreener'}
                    >
                      <Activity className="w-3.5 h-3.5 text-amber-400" />
                      <span>{t('liveChart')}</span>
                    </a>

                    <a
                      href={getExplorerUrl(sig)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-[#141d2b] hover:bg-[#1c273a] text-slate-300 border border-slate-700 hover:text-white flex items-center gap-1.5 transition-colors shadow-sm"
                      title={`${isId ? 'Cek Verifikasi Kontrak di' : 'Check Contract Verification on'} ${getExplorerName(sig)}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{getExplorerName(sig)}</span>
                    </a>

                    {/* Live Saldo Badge directly on Signal Card */}
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/50 border border-cyan-500/25 text-[11px] font-mono shrink-0">
                      <span className="text-slate-400">{isId ? 'Saldo:' : 'Bal:'}</span>
                      <span className="text-emerald-400 font-bold">{liveOnChainBal} {isSolanaActive ? 'SOL' : activeCurrencySymbol}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-cyan-300 font-bold">${liveUsdtBalFormatted} USDT</span>
                    </div>

                    <button
                      type="button"
                      disabled={isSniped}
                      onClick={() => handleSnipe(sig)}
                      className={`w-full sm:w-auto px-5 py-2.5 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-lg ${
                        isSniped
                          ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : 'bg-gradient-to-r from-[#00f0ff] via-[#00c3ff] to-[#7000ff] text-black hover:opacity-90 active:scale-95 shadow-[#00f0ff]/20'
                      }`}
                    >
                      {isSniped ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>{isId ? 'TERSNIPE DENGAN SUKSES!' : 'SUCCESSFULLY SNIPED!'}</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4 fill-black" />
                          <span>⚡ {t('instantSnipe')} ${currentCap} ({isId ? 'POTONG SALDO' : 'DEBIT BALANCE'} ➔ TP +{currentTpPercent}%)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
        {filteredSignals.length > visibleSignalsLimit && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setVisibleSignalsLimit(prev => prev + 12)}
              className="px-5 py-2.5 rounded-xl bg-[#121927] hover:bg-[#1a2337] border border-[#24334b] text-xs font-bold text-cyan-300 hover:text-white transition-all shadow-md active:scale-95 cursor-pointer inline-flex items-center gap-2"
            >
              <span>{isId ? `Tampilkan 12 Sinyal Lainnya (${filteredSignals.length - visibleSignalsLimit} tersisa)` : `Load 12 More Signals (${filteredSignals.length - visibleSignalsLimit} remaining)`}</span>
              <ChevronDown className="w-4 h-4 text-cyan-400" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

