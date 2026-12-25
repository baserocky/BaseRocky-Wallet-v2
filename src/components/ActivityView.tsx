import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { TransactionRecord } from '../types';
import {
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Clock,
  QrCode,
  Copy,
  Check,
  Search,
  Sparkles,
  Share2,
  ShieldCheck,
  Zap,
  Layers,
  CircleDollarSign,
  X,
  Globe,
  Blocks
} from 'lucide-react';
import { formatAddress, deriveSolanaAddress, deriveTronAddress } from '../services/crypto';
import { SUPPORTED_NETWORKS, getAllNetworks, normalizeNetworkId } from '../services/networks';
import { NativeBridge } from '../services/nativeBridge';
import { QRCodeSVG } from 'qrcode.react';
import { getExplorerAccountUrl, getExplorerTxUrl, fetchLiveOnChainHistory } from '../services/onChainHistory';

export const ActivityView: React.FC = () => {
  const {
    transactions,
    activeNetworkId,
    activeAccount,
    tokens,
    totalPortfolioUsd,
    formatCurrency,
    receiveTokens,
    refreshBalances,
    t,
    settings,
    showToast
  } = useWallet();

  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [showReceiveDrawer, setShowReceiveDrawer] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);
  const [liveOnChainTxs, setLiveOnChainTxs] = useState<TransactionRecord[]>([]);
  const [isLoadingOnChain, setIsLoadingOnChain] = useState<boolean>(false);

  // Real-time live digital clock (updates every 1000ms)
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const allNetworksMap = useMemo(() => getAllNetworks(), []);
  const isAllNetworks = activeNetworkId === 'all';
  const normActiveNetId = isAllNetworks ? 'all' : normalizeNetworkId(activeNetworkId);
  const currentNetwork =
    (!isAllNetworks ? (allNetworksMap[normActiveNetId] || SUPPORTED_NETWORKS[normActiveNetId]) : undefined) ||
    SUPPORTED_NETWORKS['ethereum'];
  const userAddress = activeAccount?.address || '0x0000000000000000000000000000000000000000';
  const isSolana = normActiveNetId === 'solana';
  const isTron = !isSolana && normActiveNetId === 'tron';
  const effectiveAddress = isSolana
    ? deriveSolanaAddress(userAddress)
    : isTron
    ? deriveTronAddress(userAddress)
    : userAddress;

  // Fetch live on-chain transaction history from blockchain explorers across ALL networks
  const loadLiveOnChainHistory = useCallback(async () => {
    if (!userAddress || userAddress === '0x0000000000000000000000000000000000000000') return;
    setIsLoadingOnChain(true);
    try {
      const addrToFetch = isSolana
        ? deriveSolanaAddress(userAddress)
        : isTron
        ? deriveTronAddress(userAddress)
        : userAddress;
      const onChain = await fetchLiveOnChainHistory(addrToFetch, normActiveNetId);
      if (Array.isArray(onChain)) {
        setLiveOnChainTxs(onChain);
      }
    } catch (e) {
      console.warn('Failed to fetch on-chain history:', e);
    } finally {
      setIsLoadingOnChain(false);
    }
  }, [userAddress, normActiveNetId, isSolana, isTron]);

  useEffect(() => {
    loadLiveOnChainHistory();
  }, [loadLiveOnChainHistory]);

  // Helper for dynamic relative time calculation
  const getRelativeTime = (timestamp: number) => {
    const diffMs = currentTime.getTime() - timestamp;
    const diffSecs = Math.max(0, Math.floor(diffMs / 1000));
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSecs < 30) return t('justNow');
    if (diffMins < 1) return `${diffSecs}${t('secondsAgo')}`;
    if (diffMins < 60) return `${diffMins} ${t('minutesAgo')}`;
    if (diffHours < 24) return `${diffHours} ${t('hoursAgo')}`;
    if (diffDays === 1) return t('yesterday');

    const locale = settings.language === 'id' ? 'id-ID' : 'en-US';
    return new Date(timestamp).toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short'
    });
  };

  // Filter transactions strictly scoped to active wallet account (supporting both EVM and Solana addresses)
  const currentAccAddr = (activeAccount?.address || '').toLowerCase();
  const currentAccId = activeAccount?.id || '';
  const currentSolAddr = (deriveSolanaAddress(activeAccount?.address || '') || '').toLowerCase();
  const currentTronAddr = (deriveTronAddress(activeAccount?.address || '') || '').toLowerCase();

  const accountTxs = (transactions || []).filter(tx => {
    if (!currentAccAddr) return true;
    const txFrom = (tx.from || '').toLowerCase();
    const txTo = (tx.to || '').toLowerCase();
    const txAccountAddr = (tx.accountAddress || '').toLowerCase();
    const txAccountId = tx.accountId || '';

    // If explicit account address or ID is stored, check match
    if (txAccountAddr) {
      return (
        txAccountAddr === currentAccAddr ||
        (currentSolAddr && txAccountAddr === currentSolAddr) ||
        (currentTronAddr && txAccountAddr === currentTronAddr)
      );
    }
    if (txAccountId) return txAccountId === currentAccId;

    // Match if current address (EVM, Solana, or TRON) is sender or recipient
    return (
      txFrom === currentAccAddr ||
      txTo === currentAccAddr ||
      (currentSolAddr && (txFrom === currentSolAddr || txTo === currentSolAddr)) ||
      (currentTronAddr && (txFrom === currentTronAddr || txTo === currentTronAddr))
    );
  });

  // Combine local wallet records with verified live on-chain explorer records
  const combinedTxs = useMemo(() => {
    const map = new Map<string, TransactionRecord>();
    accountTxs.forEach(tx => {
      const key = tx.hash || tx.id;
      map.set(key, tx);
    });
    liveOnChainTxs.forEach(tx => {
      const key = tx.hash || tx.id;
      if (!map.has(key)) {
        map.set(key, tx);
      }
    });
    return Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
  }, [accountTxs, liveOnChainTxs]);

  const filteredTxs = combinedTxs.filter(tx => {
    const matchesFilter =
      filterType === 'all'
        ? true
        : filterType === 'receive'
        ? tx.type === 'receive'
        : filterType === 'send'
        ? tx.type === 'send'
        : tx.type === 'swap';

    if (!matchesFilter) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (tx.symbol || '').toLowerCase().includes(q) ||
      (tx.from || '').toLowerCase().includes(q) ||
      (tx.to || '').toLowerCase().includes(q) ||
      (tx.hash || '').toLowerCase().includes(q) ||
      (tx.amount || '').toLowerCase().includes(q)
    );
  });

  const handleCopyAddress = () => {
    NativeBridge.copyToClipboard(userAddress);
    setCopied(true);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopied(false), 2000);
  };

  // Synchronize incoming on-chain balances across all connected networks
  const handleSyncAllIncoming = async () => {
    NativeBridge.hapticFeedback('medium');
    setIsSyncing(true);
    try {
      await refreshBalances();
      await loadLiveOnChainHistory();
      setSyncToast(t('syncSuccess'));
      setTimeout(() => setSyncToast(null), 3000);
    } catch {
      setSyncToast(settings.language === 'id' ? 'Sinkronisasi selesai.' : 'Synchronization complete.');
      setTimeout(() => setSyncToast(null), 2500);
    } finally {
      setIsSyncing(false);
    }
  };

  // Format live real-time header string
  const formattedLiveClock = currentTime.toLocaleTimeString(
    settings.language === 'id' ? 'id-ID' : 'en-US',
    {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }
  );

  const formattedLiveDate = currentTime.toLocaleDateString(
    settings.language === 'id' ? 'id-ID' : 'en-US',
    {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }
  );

  return (
    <div className="space-y-4 max-w-md mx-auto select-none animate-fade-in pb-16">
      {/* 1. Real-Time Live Clock & Status Bar */}
      <div className="bg-[#161c24] border border-[#212835] rounded-2xl p-3.5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/20 flex items-center justify-center text-[#00f0ff]">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-400 font-semibold">{t('realTimeClock')}</span>
              <span className="text-slate-500">•</span>
              <span>{formattedLiveDate}</span>
            </div>
            <div className="text-base font-extrabold text-white font-mono tracking-wider">
              {formattedLiveClock}
            </div>
          </div>
        </div>

        <button
          onClick={handleSyncAllIncoming}
          disabled={isSyncing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-xs font-semibold text-[#00f0ff] transition-all active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span className="text-[11px]">{isSyncing ? t('syncing') : t('syncBalances')}</span>
        </button>
      </div>

      {/* Sync Toast Notification */}
      {syncToast && (
        <div className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-2 animate-fade-in shadow-lg">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{syncToast}</span>
        </div>
      )}

      {/* 2. Fitur "Terima Semua Saldo" Saling Terhubung (Interconnected Multi-Chain Hub) */}
      <div className="bg-gradient-to-br from-[#161c24] via-[#131922] to-[#0e131a] border border-[#212835] hover:border-[#00f0ff]/40 rounded-3xl p-4.5 space-y-4 shadow-xl transition-all relative overflow-hidden">
        {/* Subtle accent glow */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#00f0ff]/5 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-start justify-between relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[10px] font-bold text-[#00f0ff] uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                <span>Interconnected Hub</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {isAllNetworks
                  ? (settings.language === 'id' ? 'Multi-Chain (Semua Jaringan)' : 'Multi-Chain (All Networks)')
                  : currentNetwork.name}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-white tracking-tight">
              {t('receiveAll')}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed pr-2">
              {t('receiveAllDesc')}
            </p>
          </div>

          <button
            onClick={() => setShowReceiveDrawer(true)}
            className="w-12 h-12 rounded-2xl bg-[#09262c] border border-[#00f0ff]/40 hover:border-[#00f0ff] text-[#00f0ff] flex items-center justify-center transition-all shadow-md active:scale-95 shrink-0"
            title={t('openUniversalQr')}
          >
            <QrCode className="w-6 h-6" />
          </button>
        </div>

        {/* Portfolio & Address Info Bar */}
        <div className="bg-[#0e1218]/90 border border-[#1f2633] rounded-2xl p-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] text-slate-400 font-medium">
              {t('totalPortfolio')}
            </div>
            <div className="text-sm font-extrabold text-white font-mono">
              {formatCurrency(totalPortfolioUsd)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-[10px] text-slate-400 font-medium">
                {isSolana ? 'Solana Address' : isTron ? 'TRON Address' : t('universalEVMAddress')}
              </div>
              <div className="text-xs font-mono text-slate-200">
                {formatAddress(effectiveAddress, 6, 4)}
              </div>
            </div>

            <button
              onClick={handleCopyAddress}
              className="p-2 rounded-xl bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-slate-300 hover:text-white transition-all active:scale-90"
              title={t('copyAddress')}
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#00f0ff]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Quick Multi-Chain Action Bar */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            onClick={() => setShowReceiveDrawer(true)}
            className="py-2.5 px-3 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{t('receive')} / QR Pay</span>
          </button>

          <button
            onClick={handleSyncAllIncoming}
            disabled={isSyncing}
            className="py-2.5 px-3 rounded-xl bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-slate-200 hover:text-white font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[#00f0ff]' : ''}`} />
            <span>{t('syncBalances')}</span>
          </button>
        </div>

        {/* Live Explorer Link Bar */}
        <a
          href={getExplorerAccountUrl(effectiveAddress, normActiveNetId === 'all' ? 'ethereum' : normActiveNetId)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between p-2.5 rounded-xl bg-[#0e1218]/80 hover:bg-[#131b26] border border-[#1f2633] hover:border-[#00f0ff]/30 text-xs transition-all group"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] text-slate-300 font-medium">
              {isAllNetworks
                ? (settings.language === 'id' ? 'On-Chain Scanner (Semua Jaringan)' : 'On-Chain Scanner (All Networks)')
                : isSolana
                ? 'Solana Explorer (Solscan)'
                : isTron
                ? 'TRON Explorer (TronScan)'
                : `On-Chain Explorer (${currentNetwork.name})`}
            </span>
            {isLoadingOnChain && (
              <span className="text-[10px] text-amber-400 font-mono animate-pulse">
                • {settings.language === 'id' ? 'Memindai...' : 'Scanning...'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 text-[#00f0ff] font-semibold text-[11px] group-hover:translate-x-0.5 transition-transform">
            <span>{settings.language === 'id' ? 'Buka Explorer Resmi' : 'Open Explorer'}</span>
            <ExternalLink className="w-3 h-3" />
          </div>
        </a>
      </div>

      {/* 3. Search Bar for Transactions */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder={t('searchActivity')}
          className="w-full bg-[#161c24] border border-[#212835] rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff] transition-all"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
          >
            ✕
          </button>
        )}
      </div>

      {/* 4. Filter Tabs matching Bitget UI */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[
          { id: 'all', label: t('filterAll') },
          { id: 'receive', label: t('filterReceive') },
          { id: 'send', label: t('filterSend') },
          { id: 'swap', label: t('filterSwap') }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setFilterType(tab.id);
            }}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold tracking-wider transition-all whitespace-nowrap ${
              filterType === tab.id
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'bg-[#161c24] text-slate-400 hover:text-white border border-[#212835]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 5. Real-Time Transaction List */}
      {filteredTxs.length === 0 ? (
        <div className="py-10 text-center space-y-4 bg-[#161c24]/60 border border-[#212835] rounded-3xl p-6">
          <div className="w-12 h-12 rounded-full bg-[#1c2430] flex items-center justify-center mx-auto text-slate-500">
            <CircleDollarSign className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-slate-200">
              {settings.language === 'id' ? 'Belum Ada Riwayat Transaksi On-Chain' : t('noTransactions')}
            </h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              {settings.language === 'id'
                ? isAllNetworks
                  ? `Alamat EVM (${formatAddress(userAddress, 5, 4)}) & Solana belum memiliki riwayat transaksi terdeteksi.`
                  : `Alamat ${isSolana ? 'Solana' : isTron ? 'TRON' : 'EVM'} Anda (${formatAddress(effectiveAddress, 6, 4)}) belum memiliki riwayat transaksi di jaringan ${currentNetwork.name}.`
                : t('allTxRecordedDesc')}
            </p>
          </div>

          <div className="p-3 bg-[#0d1218] border border-[#1f2633] rounded-2xl text-left text-xs space-y-1.5 max-w-sm mx-auto">
            <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5">
              <span>💡 {settings.language === 'id' ? 'Informasi Blockchain' : 'Blockchain Notice'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-normal">
              {settings.language === 'id'
                ? 'Transaksi on-chain tercatat ketika dompet mengirim atau menerima koin asli dari blockchain, faucet, exchange, atau smart contract. Transaksi baru akan otomatis terdeteksi.'
                : 'On-chain transactions appear once funds are transferred on the blockchain network.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            <a
              href={getExplorerAccountUrl(effectiveAddress, normActiveNetId === 'all' ? 'ethereum' : normActiveNetId)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-4 py-2 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-xs font-semibold text-slate-200 hover:text-white rounded-xl transition-all flex items-center justify-center gap-1.5"
            >
              <span>{settings.language === 'id' ? 'Cek Akun di Explorer Resmi' : 'Verify on Explorer'}</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#00f0ff]" />
            </a>

            <button
              onClick={() => setShowReceiveDrawer(true)}
              className="w-full sm:w-auto px-4 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-xs font-extrabold text-black rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{settings.language === 'id' ? 'Terima / Salin Alamat' : 'Receive Funds'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTxs.map(tx => {
            const relTime = getRelativeTime(tx.timestamp);
            const exactTimeStr = new Date(tx.timestamp).toLocaleTimeString(
              settings.language === 'id' ? 'id-ID' : 'en-US',
              { hour: '2-digit', minute: '2-digit' }
            );
            const exactDateStr = new Date(tx.timestamp).toLocaleDateString(
              settings.language === 'id' ? 'id-ID' : 'en-US',
              { day: 'numeric', month: 'short' }
            );

            const isReceive = tx.type === 'receive';
            const isSend = tx.type === 'send';
            const isSwap = tx.type === 'swap';
            const isPending = tx.status === 'pending';
            const isFailed = tx.status === 'failed';

            return (
              <div
                key={tx.id}
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setSelectedTx(tx);
                }}
                className="bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] hover:border-[#2f3a4d] rounded-2xl p-3.5 cursor-pointer transition-all flex items-center justify-between gap-3 group shadow-sm active:scale-[0.99]"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-bold shadow-md shrink-0 ${
                      isPending
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : isFailed
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        : isReceive
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : isSend
                        ? 'bg-blue-500/10 text-[#00f0ff] border border-blue-500/20'
                        : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                    }`}
                  >
                    {isPending ? (
                      <Clock className="w-5 h-5 animate-pulse" />
                    ) : isReceive ? (
                      <ArrowDownLeft className="w-5 h-5" />
                    ) : isSend ? (
                      <ArrowUpRight className="w-5 h-5" />
                    ) : (
                      <RefreshCw className="w-5 h-5" />
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                      <span>
                        {tx.settlementType === 'gateway_qris'
                          ? 'Deposit QRIS Gateway'
                          : isReceive
                          ? `${t('receive')} Token`
                          : isSend
                          ? `${t('send')} Token`
                          : `${t('swap')}`}
                      </span>

                      {isPending ? (
                        <span className="text-[10px] text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 font-semibold">
                          <Clock className="w-3 h-3" /> {t('waitingVerification')}
                        </span>
                      ) : isFailed ? (
                        <span className="text-[10px] text-rose-400 bg-rose-500/15 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 font-semibold">
                          ✕ {t('rejectedOrFailed')}
                        </span>
                      ) : tx.isOnChain ? (
                        <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> On-Chain
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#00f0ff] bg-[#00f0ff]/10 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 font-semibold">
                          <Zap className="w-3 h-3" /> Gateway / Off-Chain
                        </span>
                      )}

                      {tx.networkId && (
                        <span className="text-[9px] text-slate-300 bg-[#1c2430] border border-[#2b3749] px-1.5 py-0.5 rounded-full font-mono uppercase">
                          {(allNetworksMap[normalizeNetworkId(tx.networkId)]?.shortName || normalizeNetworkId(tx.networkId))}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {tx.settlementType === 'gateway_qris'
                        ? `Ref: ${tx.orderId || formatAddress(tx.hash, 4, 4)}`
                        : isReceive
                        ? `${t('fromLabel')} ${formatAddress(tx.from, 4, 4)}`
                        : isSend
                        ? `${t('toLabel')} ${formatAddress(tx.to, 4, 4)}`
                        : tx.amount}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`text-xs font-mono font-extrabold ${
                      isPending
                        ? 'text-amber-400'
                        : isFailed
                        ? 'text-rose-400 line-through'
                        : isReceive
                        ? 'text-emerald-400'
                        : isSend
                        ? 'text-slate-100'
                        : 'text-[#00f0ff]'
                    }`}
                  >
                    {isReceive
                      ? tx.amount
                      : isSend
                      ? `-${tx.amount} ${tx.symbol}`
                      : t('swapSuccess')}
                  </div>

                  <div className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-end gap-1 font-medium">
                    <span>{exactDateStr}, {exactTimeStr}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-[#00f0ff]">{relTime}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Modal: Terima Semua Saldo (Universal Multi-Chain Hub) */}
      {showReceiveDrawer && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/10 text-[#00f0ff] flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{t('receiveAll')}</h3>
                  <p className="text-[10px] text-slate-400">{t('universalEVMAddress')}</p>
                </div>
              </div>

              <button
                onClick={() => setShowReceiveDrawer(false)}
                className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 hover:text-white flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 text-center">
              {/* QR Code Container */}
              <div className="p-4 bg-white rounded-2xl w-48 h-48 mx-auto flex items-center justify-center shadow-lg border border-slate-200">
                <QRCodeSVG
                  value={effectiveAddress}
                  size={168}
                  level="H"
                  includeMargin={false}
                />
              </div>

              {/* Supported Chains Chips */}
              <div className="space-y-1.5">
                <div className="text-[11px] text-slate-400 font-medium">
                  {isSolana
                    ? t('supportSolanaSpl')
                    : isTron
                    ? (settings.language === 'id' ? 'Mendukung TRX & token TRC-20 di jaringan TRON' : 'Supports TRX & TRC-20 tokens on TRON network')
                    : t('universalEVMDesc')}
                </div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  {isSolana ? (
                    ['SOL', 'USDC (SPL)', 'USDT (SPL)', 'BONK', 'JUP', 'RAY'].map(badge => (
                      <span
                        key={badge}
                        className="px-2 py-0.5 rounded-full bg-[#1c2430] border border-[#2b3749] text-[10px] font-mono font-bold text-slate-300"
                      >
                        {badge}
                      </span>
                    ))
                  ) : isTron ? (
                    ['TRX', 'USDT (TRC-20)', 'USDC (TRC-20)', 'USDD', 'JST', 'SUN'].map(badge => (
                      <span
                        key={badge}
                        className="px-2 py-0.5 rounded-full bg-[#1c2430] border border-[#2b3749] text-[10px] font-mono font-bold text-slate-300"
                      >
                        {badge}
                      </span>
                    ))
                  ) : (
                    ['ETH', 'BASE', 'BSC', 'ARB', 'OP', 'POL', 'USDT', 'USDC'].map(badge => (
                      <span
                        key={badge}
                        className="px-2 py-0.5 rounded-full bg-[#1c2430] border border-[#2b3749] text-[10px] font-mono font-bold text-slate-300"
                      >
                        {badge}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Address Box with Copy */}
              <div className="p-3 bg-[#0e1218] border border-[#212835] rounded-2xl text-left space-y-1">
                <div className="text-[10px] text-slate-400 font-medium flex items-center justify-between">
                  <span>
                    {isSolana
                      ? t('recipientWalletSolana')
                      : isTron
                      ? (settings.language === 'id' ? 'Dompet Penerima TRON' : 'TRON Receiving Wallet')
                      : t('recipientWalletEvm')}
                  </span>
                  <span className="text-[#00f0ff] font-mono">{activeAccount?.name || 'Account 1'}</span>
                </div>
                <div className="text-xs font-mono text-white break-all select-all">
                  {effectiveAddress}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={handleCopyAddress}
                className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all flex items-center justify-center gap-2 shadow-md active:scale-95"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? t('copied') : t('copyAddress')}</span>
              </button>

              <button
                onClick={() => setShowReceiveDrawer(false)}
                className="w-full py-2.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-semibold text-xs rounded-full transition-all"
              >
                {t('done')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Modal: Detail Transaksi */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className="text-center pb-2 border-b border-[#212835]">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-2 shadow-inner ${
                  selectedTx.status === 'pending'
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    : selectedTx.status === 'failed'
                    ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    : selectedTx.isOnChain
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20'
                }`}
              >
                {selectedTx.status === 'pending' ? (
                  <Clock className="w-6 h-6 animate-pulse" />
                ) : selectedTx.status === 'failed' ? (
                  <X className="w-6 h-6" />
                ) : selectedTx.isOnChain ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <Zap className="w-6 h-6" />
                )}
              </div>
              <h3 className="text-sm font-bold text-white">{t('transactionDetails')}</h3>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                {new Date(selectedTx.timestamp).toLocaleString(
                  settings.language === 'id' ? 'id-ID' : 'en-US'
                )}
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>{t('status')}:</span>
                {selectedTx.status === 'pending' ? (
                  <span className="text-amber-400 font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{t('waitingVerification')}</span>
                  </span>
                ) : selectedTx.status === 'failed' ? (
                  <span className="text-rose-400 font-bold flex items-center gap-1">
                    <span>{t('rejectedOrFailed')}</span>
                  </span>
                ) : selectedTx.isOnChain ? (
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('confirmedOnChain')}</span>
                  </span>
                ) : (
                  <span className="text-[#00f0ff] font-bold flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    <span>{t('confirmedGateway')}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-slate-400">
                <span>{t('transactionType')}</span>
                <span className="text-white font-bold uppercase">
                  {selectedTx.settlementType === 'gateway_qris'
                    ? 'DEPOSIT QRIS GATEWAY'
                    : selectedTx.settlementType === 'manual_adjust'
                    ? 'SETTLEMENT DEVELOPER'
                    : selectedTx.type}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-400">
                <span>{t('amount')}:</span>
                <span className="text-white font-extrabold font-mono text-sm">
                  {selectedTx.type === 'send' &&
                  selectedTx.symbol &&
                  !String(selectedTx.amount || '').toUpperCase().includes(String(selectedTx.symbol || '').toUpperCase())
                    ? `${selectedTx.amount} ${selectedTx.symbol}`
                    : selectedTx.amount}
                </span>
              </div>

              {selectedTx.from && (
                <div className="flex items-center justify-between text-slate-400">
                  <span>{t('sender')}:</span>
                  <span className="font-mono text-slate-200">
                    {selectedTx.from.startsWith('0x') ? formatAddress(selectedTx.from, 6, 4) : selectedTx.from}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-slate-400">
                <span>{t('receiver')}:</span>
                <span className="font-mono text-slate-200">{formatAddress(selectedTx.to, 6, 4)}</span>
              </div>

              {selectedTx.isOnChain && selectedTx.gasFee && (
                <div className="flex items-center justify-between text-slate-400">
                  <span>{t('gasFee')}:</span>
                  <span className="text-emerald-400 font-mono font-medium">{selectedTx.gasFee}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-slate-400">
                <span>{selectedTx.isOnChain ? 'Tx Hash:' : t('referenceNumberOrOrder')}</span>
                <span className="font-mono text-slate-200">
                  {selectedTx.orderId || (selectedTx.hash && selectedTx.hash.startsWith('0x') && selectedTx.hash.length > 20
                    ? formatAddress(selectedTx.hash, 6, 4)
                    : selectedTx.hash || '-')}
                </span>
              </div>

              {selectedTx.settlementNote && (
                <div className="p-2.5 bg-[#0e1218] rounded-xl border border-[#212835] text-[11px] text-slate-300">
                  <div className="text-[10px] text-slate-500 font-semibold mb-0.5">{t('settlementNote')}</div>
                  <div>{selectedTx.settlementNote}</div>
                </div>
              )}
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  const targetQuery =
                    selectedTx.hash && selectedTx.hash.startsWith('0x') && selectedTx.hash.length >= 20
                      ? selectedTx.hash
                      : selectedTx.orderId || effectiveAddress;
                  const targetNet = selectedTx.isOnChain
                    ? normalizeNetworkId(selectedTx.networkId || (normActiveNetId === 'all' ? 'base-mainnet' : normActiveNetId))
                    : 'internal';
                  setSelectedTx(null);
                  window.dispatchEvent(
                    new CustomEvent('open_block_explorer', {
                      detail: { query: targetQuery, networkId: targetNet }
                    })
                  );
                }}
                className="w-full py-2.5 bg-[#102033] hover:bg-[#172d47] border border-[#00f0ff]/40 text-[#00f0ff] font-bold rounded-full text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <Blocks className="w-3.5 h-3.5" />
                <span>{settings.language === 'id' ? 'Lihat di RockyScan' : 'View in RockyScan'}</span>
              </button>

              {/* If transaction has an on-chain explorer URL, provide direct view button */}
              {selectedTx.isOnChain && (selectedTx.explorerUrl || selectedTx.hash) ? (
                <a
                  href={selectedTx.explorerUrl || getExplorerTxUrl(selectedTx.hash, normalizeNetworkId(selectedTx.networkId || (normActiveNetId === 'all' ? 'ethereum' : normActiveNetId)))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold rounded-full text-xs flex items-center justify-center gap-1.5 transition-all shadow-md"
                >
                  <span>{t('viewOnExplorer')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}

              {/* Verified Explorer Account Address Link (Always valid and verifiable 100% on-chain) */}
              <a
                href={getExplorerAccountUrl(
                  normalizeNetworkId(selectedTx.networkId || '') === 'solana'
                    ? deriveSolanaAddress(userAddress)
                    : normalizeNetworkId(selectedTx.networkId || '') === 'tron'
                    ? deriveTronAddress(userAddress)
                    : effectiveAddress,
                  normalizeNetworkId(selectedTx.networkId || (normActiveNetId === 'all' ? 'ethereum' : normActiveNetId))
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 bg-[#16202e] hover:bg-[#1f2b3e] border border-[#2b3a4e] text-slate-200 hover:text-white font-bold rounded-full text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <span>{settings.language === 'id' ? 'Cek Akun Dompet di Explorer Resmi' : 'Verify Wallet Account on Explorer'}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#00f0ff]" />
              </a>

              {/* Copy Reference ID button for off-chain / gateway transactions */}
              {!selectedTx.isOnChain && (
                <button
                  onClick={() => {
                    const refId = selectedTx.orderId || selectedTx.hash;
                    NativeBridge.copyToClipboard(refId);
                    NativeBridge.hapticFeedback('success');
                    showToast({
                      type: 'success',
                      title: t('referenceIdCopied'),
                      message: refId
                    });
                  }}
                  className="w-full py-2 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-[#00f0ff] font-bold rounded-full text-xs flex items-center justify-center gap-1.5 transition-all"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('copyReferenceId')}</span>
                </button>
              )}

              <button
                onClick={() => setSelectedTx(null)}
                className="w-full py-2 bg-[#12161f] hover:bg-[#1a202c] text-slate-300 text-xs font-semibold rounded-full transition-all"
              >
                {t('done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
