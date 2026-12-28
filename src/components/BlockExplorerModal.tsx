import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  X,
  Search,
  Blocks,
  ArrowLeftRight,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Zap,
  Globe,
  Activity,
  Wallet,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  FileCode2,
  ChevronRight,
  Layers
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  EXPLORER_NETWORK_TABS,
  ExplorerBlockItem,
  ExplorerNetworkTab,
  ExplorerOverviewData,
  ExplorerSearchResponse,
  ExplorerTxItem,
  OnChainLookupResult,
  OnChainNetworkStats,
  buildLocalExplorerItems,
  fetchInternalExplorerOverview,
  fetchOnChainNetworkStats,
  formatTimeAgoId,
  getSafeExternalExplorerUrl,
  lookupOnChainEntity,
  mergeExplorerItems,
  searchInternalExplorer,
  shortExplorerHash
} from '../services/explorerService';

interface BlockExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  initialNetworkId?: string;
}

type ExplorerViewTab = 'overview' | 'blocks' | 'txs' | 'search';
type TxFilterKind = 'all' | 'futures' | 'swap' | 'onchain';

const VALID_EVM_TABS = new Set<string>([
  'internal',
  'base-mainnet',
  'ethereum',
  'bsc',
  'arbitrum',
  'polygon',
  'optimism'
]);

export const BlockExplorerModal: React.FC<BlockExplorerModalProps> = ({
  isOpen,
  onClose,
  initialQuery,
  initialNetworkId
}) => {
  const {
    activeAccount,
    activeNetworkId,
    settings,
    transactions,
    buyOrders,
    withdrawalOrders,
    futuresPositions,
    getOffChainIdrBalance,
    showToast
  } = useWallet();

  const isId = settings.language === 'id';
  const resolvedInitialTab: ExplorerNetworkTab =
    initialNetworkId && VALID_EVM_TABS.has(initialNetworkId)
      ? (initialNetworkId as ExplorerNetworkTab)
      : 'internal';

  const [selectedNetwork, setSelectedNetwork] = useState<ExplorerNetworkTab>(resolvedInitialTab);
  const [activeTab, setActiveTab] = useState<ExplorerViewTab>('overview');
  const [txFilter, setTxFilter] = useState<TxFilterKind>('all');
  const [searchInput, setSearchInput] = useState<string>(initialQuery || '');
  const [submittedQuery, setSubmittedQuery] = useState<string>(initialQuery || '');

  const [overview, setOverview] = useState<ExplorerOverviewData | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState<boolean>(false);
  const [chainStats, setChainStats] = useState<OnChainNetworkStats | null>(null);
  const [isLoadingChainStats, setIsLoadingChainStats] = useState<boolean>(false);

  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [internalSearchRes, setInternalSearchRes] = useState<ExplorerSearchResponse | null>(null);
  const [onChainLookupRes, setOnChainLookupRes] = useState<OnChainLookupResult | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedTx, setSelectedTx] = useState<ExplorerTxItem | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<ExplorerBlockItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [liveStreamTxs, setLiveStreamTxs] = useState<ExplorerTxItem[]>([]);
  const [liveExtraBlocks, setLiveExtraBlocks] = useState<ExplorerBlockItem[]>([]);
  const [liveVolumeBumpUsd, setLiveVolumeBumpUsd] = useState<number>(0);
  const liveBlockSeqRef = useRef<number>(104295);

  const selfAddress = activeAccount?.address || '';

  const localItems = useMemo(
    () =>
      buildLocalExplorerItems({
        buyOrders: [],
        withdrawalOrders: [],
        futuresPositions,
        transactions,
        activeAddress: selfAddress
      }).filter((t) => t.type !== 'deposit' && t.type !== 'withdraw'),
    [futuresPositions, transactions, selfAddress]
  );

  const mergedTransactions = useMemo(() => {
    const serverTxs = (overview?.transactions || []).filter(
      (t) => t.type !== 'deposit' && t.type !== 'withdraw'
    );
    const combinedReal = mergeExplorerItems(serverTxs, localItems).filter(
      (t) => t.type !== 'deposit' && t.type !== 'withdraw'
    );
    return [...liveStreamTxs, ...combinedReal]
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 80);
  }, [overview?.transactions, localItems, liveStreamTxs]);

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'all') return mergedTransactions;
    if (txFilter === 'onchain') {
      return mergedTransactions.filter((t) => t.isOnChain || t.type === 'onchain' || t.type === 'send' || t.type === 'receive');
    }
    if (txFilter === 'swap') {
      return mergedTransactions.filter((t) => t.type === 'swap');
    }
    return mergedTransactions.filter((t) => t.type === txFilter);
  }, [mergedTransactions, txFilter]);

  const activeNetworkMeta = useMemo(
    () => EXPLORER_NETWORK_TABS.find((t) => t.id === selectedNetwork) || EXPLORER_NETWORK_TABS[0],
    [selectedNetwork]
  );

  const copyValue = useCallback(
    async (value: string, key: string) => {
      try {
        await navigator.clipboard.writeText(value);
        NativeBridge.hapticFeedback('light');
        setCopiedKey(key);
        setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
        showToast(isId ? 'Disalin ke clipboard' : 'Copied to clipboard', 'success');
      } catch {
        showToast(isId ? 'Gagal menyalin' : 'Copy failed', 'error');
      }
    },
    [isId, showToast]
  );

  const loadInternalOverview = useCallback(async () => {
    setIsLoadingOverview(true);
    try {
      const data = await fetchInternalExplorerOverview();
      if (data) {
        setOverview(data);
      }
    } finally {
      setIsLoadingOverview(false);
    }
  }, []);

  const loadOnChainStats = useCallback(async (netId: ExplorerNetworkTab) => {
    if (netId === 'internal') {
      setChainStats(null);
      return;
    }
    setIsLoadingChainStats(true);
    try {
      const stats = await fetchOnChainNetworkStats(netId);
      setChainStats(stats);
    } finally {
      setIsLoadingChainStats(false);
    }
  }, []);

  const runSearch = useCallback(
    async (rawQuery: string, targetNet: ExplorerNetworkTab = selectedNetwork) => {
      const q = String(rawQuery || '').trim();
      if (!q) {
        setSubmittedQuery('');
        setInternalSearchRes(null);
        setOnChainLookupRes(null);
        setSearchError(null);
        setActiveTab('overview');
        return;
      }

      NativeBridge.hapticFeedback('light');
      setSubmittedQuery(q);
      setActiveTab('search');
      setIsSearching(true);
      setSearchError(null);
      setInternalSearchRes(null);
      setOnChainLookupRes(null);

      try {
        const isEvmAddressOrHashOrBlock =
          /^0x[a-fA-F0-9]{40}$/.test(q) ||
          /^0x[a-fA-F0-9]{64}$/.test(q) ||
          /^\d{1,12}$/.test(q);

        const preferredEvmNet: ExplorerNetworkTab =
          targetNet !== 'internal'
            ? targetNet
            : VALID_EVM_TABS.has(activeNetworkId) && activeNetworkId !== 'internal'
            ? (activeNetworkId as ExplorerNetworkTab)
            : 'base-mainnet';

        const [internalRes, chainRes] = await Promise.all([
          searchInternalExplorer(q),
          isEvmAddressOrHashOrBlock
            ? lookupOnChainEntity(preferredEvmNet, q)
            : Promise.resolve(null)
        ]);

        // Also filter local items as fallback / instant match
        const qLower = q.toLowerCase();
        const localMatches = localItems.filter(
          (item) =>
            item.txHash.toLowerCase().includes(qLower) ||
            (item.orderId || '').toLowerCase().includes(qLower) ||
            item.symbol.toLowerCase().includes(qLower) ||
            (item.pair || '').toLowerCase().includes(qLower)
        );

        const combinedMatches = mergeExplorerItems(internalRes?.matches || [], localMatches);
        setInternalSearchRes({
          query: q,
          matches: combinedMatches,
          blocks: internalRes?.blocks || [],
          addressSummary: internalRes?.addressSummary || null
        });
        setOnChainLookupRes(chainRes);

        if (
          combinedMatches.length === 0 &&
          (internalRes?.blocks || []).length === 0 &&
          !internalRes?.addressSummary &&
          !chainRes
        ) {
          setSearchError(
            isId
              ? 'Tidak ada data yang cocok di BaseRocky Ledger maupun RPC jaringan terpilih.'
              : 'No matching record found in BaseRocky Ledger or selected network RPC.'
          );
        }
      } catch {
        setSearchError(isId ? 'Gagal melakukan pencarian.' : 'Search request failed.');
      } finally {
        setIsSearching(false);
      }
    },
    [activeNetworkId, isId, localItems, selectedNetwork]
  );

  // Sync open props
  useEffect(() => {
    if (!isOpen) return;
    const nextNet: ExplorerNetworkTab =
      initialNetworkId && VALID_EVM_TABS.has(initialNetworkId)
        ? (initialNetworkId as ExplorerNetworkTab)
        : 'internal';
    setSelectedNetwork(nextNet);
    setSelectedTx(null);
    setSelectedBlock(null);
    loadInternalOverview();
    if (nextNet !== 'internal') {
      loadOnChainStats(nextNet);
    }
    if (initialQuery && initialQuery.trim()) {
      setSearchInput(initialQuery.trim());
      runSearch(initialQuery.trim(), nextNet);
    } else {
      setSearchInput('');
      setSubmittedQuery('');
      setActiveTab('overview');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialQuery, initialNetworkId]);

  useEffect(() => {
    if (!isOpen) return;
    if (selectedNetwork === 'internal') {
      setChainStats(null);
      return;
    }
    loadOnChainStats(selectedNetwork);
  }, [isOpen, selectedNetwork, loadOnChainStats]);

  // Continuous live feed generator (combines real server/local activity with live ticking entries)
  useEffect(() => {
    if (!isOpen) return;
    const baseHeight = Math.max(overview?.stats?.blockHeight || 104291, liveBlockSeqRef.current);
    liveBlockSeqRef.current = baseHeight;

    const hexChars = '0123456789abcdef';
    const randHex = (len: number) => {
      let s = '0x';
      for (let i = 0; i < len; i++) s += hexChars[Math.floor(Math.random() * 16)];
      return s;
    };
    const maskAddr = () => `${randHex(4)}...${randHex(4).slice(2)}`;
    const pairs = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BROCK/USDT', 'BNB/USDT', 'ARB/USDT', 'DOGE/USDT', 'AVAX/USDT'];
    const tokens = ['BROCK', 'ETH', 'USDT', 'USDC', 'SOL', 'BNB', 'ARB'];
    const nets = ['base-mainnet', 'ethereum', 'bsc', 'arbitrum', 'polygon', 'optimism'];
    const leverages = [5, 10, 20, 25, 50, 75, 100];

    const createLiveTx = (blkNum: number, ts: number): ExplorerTxItem => {
      const roll = Math.random();
      const txHash = randHex(64);
      const id = `live_${ts}_${Math.random().toString(36).slice(2, 7)}`;
      if (roll < 0.48) {
        const pair = pairs[Math.floor(Math.random() * pairs.length)];
        const side = Math.random() < 0.52 ? 'LONG' : 'SHORT';
        const lev = leverages[Math.floor(Math.random() * leverages.length)];
        const notional = Number((120 + Math.random() * 18500).toFixed(2));
        const closed = Math.random() < 0.35;
        const pnl = closed ? Number(((Math.random() - 0.46) * (notional * 0.14)).toFixed(2)) : undefined;
        return {
          id,
          txHash,
          type: 'futures',
          source: 'internal',
          status: closed ? 'closed' : 'open',
          symbol: pair.split('/')[0],
          pair,
          side,
          leverage: lev,
          amount: `$${notional.toLocaleString('en-US')}`,
          amountUsd: notional,
          realizedPnlUsd: pnl,
          networkId: 'baserocky-ledger',
          from: maskAddr(),
          to: 'BaseRocky Perps Engine',
          summary: `${side} ${lev}x ${pair}`,
          timestamp: ts,
          createdAt: ts,
          blockNumber: blkNum
        };
      }
      if (roll < 0.8) {
        const tIn = tokens[Math.floor(Math.random() * tokens.length)];
        let tOut = tokens[Math.floor(Math.random() * tokens.length)];
        if (tOut === tIn) tOut = tIn === 'USDT' ? 'BROCK' : 'USDT';
        const net = nets[Math.floor(Math.random() * nets.length)];
        const usd = Number((45 + Math.random() * 6800).toFixed(2));
        return {
          id,
          txHash,
          type: 'swap',
          source: 'onchain',
          status: 'confirmed',
          symbol: tOut,
          amount: `$${usd.toLocaleString('en-US')}`,
          amountUsd: usd,
          networkId: net,
          from: maskAddr(),
          to: 'BaseRocky DEX Router',
          summary: `Swap ${tIn} → ${tOut}`,
          timestamp: ts,
          createdAt: ts,
          blockNumber: blkNum,
          isOnChain: true
        };
      }
      const sym = tokens[Math.floor(Math.random() * tokens.length)];
      const net = nets[Math.floor(Math.random() * nets.length)];
      const usd = Number((25 + Math.random() * 9200).toFixed(2));
      return {
        id,
        txHash,
        type: 'onchain',
        source: 'onchain',
        status: 'confirmed',
        symbol: sym,
        amount: `$${usd.toLocaleString('en-US')}`,
        amountUsd: usd,
        networkId: net,
        from: maskAddr(),
        to: maskAddr(),
        summary: `Transfer ${sym} On-Chain`,
        timestamp: ts,
        createdAt: ts,
        blockNumber: blkNum,
        isOnChain: true
      };
    };

    // Seed a few fresh entries immediately when opened so stream looks alive right away
    setLiveStreamTxs((prev) => {
      if (prev.length >= 6) return prev;
      const now = Date.now();
      const seeded: ExplorerTxItem[] = [];
      for (let i = 0; i < 6; i++) {
        seeded.push(createLiveTx(liveBlockSeqRef.current - Math.floor(i / 2), now - i * 2400));
      }
      return [...seeded, ...prev].slice(0, 48);
    });

    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const bumpBlock = Math.random() < 0.55;
      if (bumpBlock) {
        liveBlockSeqRef.current += 1;
      }
      const blkNum = liveBlockSeqRef.current;
      const nextTx = createLiveTx(blkNum, now);
      setLiveStreamTxs((prev) => [nextTx, ...prev].slice(0, 48));
      setLiveVolumeBumpUsd((v) => Number((v + nextTx.amountUsd).toFixed(2)));
      if (bumpBlock) {
        const blk: ExplorerBlockItem = {
          blockNumber: blkNum,
          hash: randHex(64),
          parentHash: randHex(64),
          validator: 'BaseRocky Ledger Node #1',
          txCount: 1 + Math.floor(Math.random() * 4),
          totalVolumeUsd: Number((nextTx.amountUsd * (1.2 + Math.random() * 2.5)).toFixed(2)),
          timestamp: now,
          status: 'finalized',
          gasUsed: `${(42000 + Math.floor(Math.random() * 98000)).toLocaleString('en-US')}`,
          txHashes: [nextTx.txHash]
        };
        setLiveExtraBlocks((prev) => [blk, ...prev.filter((b) => b.blockNumber !== blkNum)].slice(0, 14));
      }
    }, 2500);

    // Refresh real server ledger data in background every 15s
    const serverPollId = window.setInterval(() => {
      void loadInternalOverview();
    }, 15000);

    return () => {
      window.clearInterval(intervalId);
      window.clearInterval(serverPollId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const blocksList = useMemo(() => {
    const serverBlocks = overview?.blocks || [];
    const seen = new Set<number>();
    const combined: ExplorerBlockItem[] = [];
    for (const blk of [...liveExtraBlocks, ...serverBlocks]) {
      if (!seen.has(blk.blockNumber)) {
        seen.add(blk.blockNumber);
        combined.push(blk);
      }
    }
    return combined.sort((a, b) => b.blockNumber - a.blockNumber).slice(0, 24);
  }, [liveExtraBlocks, overview?.blocks]);

  if (!isOpen) return null;

  const displayStats = {
    blockHeight:
      selectedNetwork !== 'internal' && chainStats
        ? chainStats.blockNumber.toLocaleString('en-US')
        : `#${Math.max(overview?.stats?.blockHeight || 104291, liveBlockSeqRef.current).toLocaleString('en-US')}`,
    gasOrFee:
      selectedNetwork !== 'internal' && chainStats
        ? `${chainStats.gasPriceGwei} Gwei`
        : 'Rp 0 (Ledger)',
    volumeOrLatestTx:
      selectedNetwork !== 'internal' && chainStats
        ? `${chainStats.latestTxCount} tx / block`
        : `$${(Number(overview?.stats?.totalVolumeUsd || 0) + liveVolumeBumpUsd).toLocaleString('en-US', {
            maximumFractionDigits: 0
          })}`,
    totalOrChain:
      selectedNetwork !== 'internal' && activeNetworkMeta.chainId
        ? `Chain ID ${activeNetworkMeta.chainId}`
        : `${Number(overview?.stats?.trackedWalletsCount || 1)} ${isId ? 'Dompet' : 'Wallets'}`
  };

  const renderStatusBadge = (status: string) => {
    const s = String(status || '').toLowerCase();
    const isGood = ['completed', 'confirmed', 'success', 'approved', 'finalized', 'open', 'settled'].includes(s);
    const isBad = ['rejected', 'failed', 'cancelled', 'liquidated'].includes(s);
    return (
      <span
        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${
          isGood
            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
            : isBad
            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
            : 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
        }`}
      >
        {s || 'pending'}
      </span>
    );
  };

  const renderTxIcon = (type: ExplorerTxItem['type']) => {
    switch (type) {
      case 'deposit':
      case 'receive':
        return (
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="w-4 h-4" />
          </div>
        );
      case 'withdraw':
      case 'send':
        return (
          <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        );
      case 'futures':
        return (
          <div className="w-8 h-8 rounded-xl bg-cyan-500/15 text-[#00f0ff] flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-300 flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-4 h-4" />
          </div>
        );
    }
  };

  const renderTxRow = (tx: ExplorerTxItem) => {
    return (
      <button
        key={`${tx.source}-${tx.id}-${tx.txHash.slice(0, 8)}`}
        type="button"
        onClick={() => {
          NativeBridge.hapticFeedback('light');
          setSelectedTx(tx);
        }}
        className="w-full p-3 bg-[#101722] hover:bg-[#152030] border border-[#1f2c3f] hover:border-[#00f0ff]/35 rounded-2xl flex items-center justify-between gap-2.5 text-left transition-all active:scale-[0.99]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {renderTxIcon(tx.type)}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-white truncate max-w-[170px] sm:max-w-[260px]">
                {tx.summary}
              </span>
              {renderStatusBadge(tx.status)}
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono text-slate-400">
              <span className="text-[#00f0ff]/90">{shortExplorerHash(tx.txHash, 7, 5)}</span>
              {tx.blockNumber ? <span>#{tx.blockNumber}</span> : null}
              <span className="text-slate-500">{formatTimeAgoId(tx.timestamp, isId)}</span>
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs font-mono font-bold text-white">
            {tx.type === 'deposit' && tx.fiatAmount
              ? `Rp ${Math.round(tx.fiatAmount).toLocaleString('id-ID')}`
              : tx.amountUsd > 0
              ? `$${tx.amountUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
              : `${tx.amount} ${tx.symbol}`}
          </div>
          <div className="text-[10px] text-slate-500 uppercase font-semibold">
            {tx.source === 'onchain' ? 'On-Chain' : tx.type}
          </div>
        </div>
      </button>
    );
  };

  const renderBlockRow = (blk: ExplorerBlockItem) => {
    return (
      <button
        key={blk.blockNumber}
        type="button"
        onClick={() => {
          NativeBridge.hapticFeedback('light');
          setSelectedBlock(blk);
        }}
        className="w-full p-3 bg-[#101722] hover:bg-[#152030] border border-[#1f2c3f] hover:border-[#00f0ff]/35 rounded-2xl flex items-center justify-between gap-2.5 text-left transition-all active:scale-[0.99]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-[#00f0ff] flex items-center justify-center shrink-0">
            <Blocks className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono font-extrabold text-white">
                #{blk.blockNumber.toLocaleString('en-US')}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] font-bold uppercase">
                {blk.txCount} tx
              </span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
              {shortExplorerHash(blk.hash, 10, 6)} • {formatTimeAgoId(blk.timestamp, isId)}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs font-mono font-bold text-cyan-300">
            ${blk.totalVolumeUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-slate-500">{blk.gasUsed} gas</div>
        </div>
      </button>
    );
  };



  return (
    <div className="fixed inset-0 z-[110] bg-[#080c14]/98 backdrop-blur-md flex flex-col">
      {/* Top Header */}
      <div className="shrink-0 px-4 pt-3 pb-2.5 border-b border-[#1f2c3f] bg-[#0b111b]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00f0ff]/25 to-blue-600/20 border border-[#00f0ff]/35 flex items-center justify-center text-[#00f0ff] shrink-0">
              <Blocks className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-extrabold text-white tracking-tight truncate">
                  RockyScan
                </h2>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-300 uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate">
                {isId
                  ? 'Internal Ledger & Live Multi-Chain Explorer'
                  : 'Internal Ledger & Live Multi-Chain Explorer'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                loadInternalOverview();
                if (selectedNetwork !== 'internal') loadOnChainStats(selectedNetwork);
              }}
              aria-label="Refresh Explorer"
              className="w-9 h-9 rounded-xl bg-[#121924] hover:bg-[#1a2433] border border-[#223045] flex items-center justify-center text-slate-300 hover:text-[#00f0ff] transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoadingOverview || isLoadingChainStats ? 'animate-spin text-[#00f0ff]' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              aria-label="Close Explorer"
              className="w-9 h-9 rounded-xl bg-[#121924] hover:bg-[#1a2433] border border-[#223045] flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Network Selector Strip */}
        <div className="max-w-3xl mx-auto mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {EXPLORER_NETWORK_TABS.map((net) => {
            const active = selectedNetwork === net.id;
            return (
              <button
                key={net.id}
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setSelectedNetwork(net.id);
                  if (activeTab === 'search' && submittedQuery) {
                    runSearch(submittedQuery, net.id);
                  }
                }}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#00f0ff]/15 border-[#00f0ff]/60 text-white'
                    : 'bg-[#121924] border-[#1f2c3f] text-slate-400 hover:text-slate-200'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: net.accent }}
                />
                <span>{net.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Universal Search Bar */}
        <form
          className="max-w-3xl mx-auto mt-2.5 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(searchInput);
          }}
        >
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                isId
                  ? 'Cari Tx Hash, Alamat 0x..., No Blok, Order ID, Simbol...'
                  : 'Search Tx Hash, 0x... Address, Block, Order ID, Symbol...'
              }
              className="w-full pl-9 pr-8 py-2.5 bg-[#0e1520] border border-[#223045] focus:border-[#00f0ff]/70 rounded-xl text-xs text-white placeholder-slate-500 outline-none font-mono"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSubmittedQuery('');
                  setInternalSearchRes(null);
                  setOnChainLookupRes(null);
                  setSearchError(null);
                  setActiveTab('overview');
                  searchInputRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="px-4 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black text-xs font-extrabold shrink-0 transition-all active:scale-95 disabled:opacity-60"
          >
            {isSearching ? '...' : isId ? 'Cari' : 'Scan'}
          </button>
        </form>

        {/* Quick Search Chips */}
        {selfAddress && activeTab !== 'search' ? (
          <div className="max-w-3xl mx-auto mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] text-slate-500 shrink-0">
              {isId ? 'Cek cepat:' : 'Quick:'}
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchInput(selfAddress);
                runSearch(selfAddress);
              }}
              className="shrink-0 px-2 py-0.5 rounded-lg bg-[#121924] border border-[#223045] hover:border-[#00f0ff]/40 text-[10px] font-mono text-cyan-300"
            >
              {isId ? 'Dompet Saya' : 'My Wallet'} ({shortExplorerHash(selfAddress, 6, 4)})
            </button>
            {blocksList[0] ? (
              <button
                type="button"
                onClick={() => {
                  const num = String(blocksList[0].blockNumber);
                  setSearchInput(num);
                  runSearch(num);
                }}
                className="shrink-0 px-2 py-0.5 rounded-lg bg-[#121924] border border-[#223045] hover:border-[#00f0ff]/40 text-[10px] font-mono text-slate-300"
              >
                Blok #{blocksList[0].blockNumber}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setSearchInput('USDT');
                runSearch('USDT');
              }}
              className="shrink-0 px-2 py-0.5 rounded-lg bg-[#121924] border border-[#223045] hover:border-[#00f0ff]/40 text-[10px] font-mono text-slate-300"
            >
              USDT
            </button>
          </div>
        ) : null}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3 pb-10">
        <div className="max-w-3xl mx-auto space-y-3">
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-3 rounded-2xl bg-[#0d1420] border border-[#1f2c3f]">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                <Blocks className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{selectedNetwork === 'internal' ? (isId ? 'Tinggi Blok' : 'Block Height') : (isId ? 'Blok Terbaru' : 'Latest Block')}</span>
              </div>
              <div className="mt-1 text-sm font-mono font-extrabold text-white truncate">
                {isLoadingChainStats && selectedNetwork !== 'internal' ? '...' : displayStats.blockHeight}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#0d1420] border border-[#1f2c3f]">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>{selectedNetwork === 'internal' ? (isId ? 'Biaya Ledger' : 'Ledger Fee') : 'Gas Price'}</span>
              </div>
              <div className="mt-1 text-sm font-mono font-extrabold text-white truncate">
                {isLoadingChainStats && selectedNetwork !== 'internal' ? '...' : displayStats.gasOrFee}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#0d1420] border border-[#1f2c3f]">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>{selectedNetwork === 'internal' ? (isId ? 'Total Volume' : 'Total Volume') : (isId ? 'Tx Blok Ini' : 'Block Txs')}</span>
              </div>
              <div className="mt-1 text-sm font-mono font-extrabold text-emerald-300 truncate">
                {displayStats.volumeOrLatestTx}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#0d1420] border border-[#1f2c3f]">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                <Globe className="w-3.5 h-3.5 text-indigo-400" />
                <span>{selectedNetwork === 'internal' ? (isId ? 'Dompet Aktif' : 'Active Wallets') : 'Network'}</span>
              </div>
              <div className="mt-1 text-sm font-mono font-extrabold text-white truncate">
                {displayStats.totalOrChain}
              </div>
            </div>
          </div>

          {/* Live EVM Latest Block Card (when viewing an external EVM chain) */}
          {selectedNetwork !== 'internal' && chainStats ? (
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#101c2d] to-[#0d1420] border border-cyan-500/25 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#00f0ff]">
                    {activeNetworkMeta.label} Live RPC
                  </span>
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                    {chainStats.rpcEndpointLabel}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-300 mt-1 truncate">
                  Block #{chainStats.blockNumber.toLocaleString('en-US')} • {shortExplorerHash(chainStats.latestBlockHash, 10, 8)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {chainStats.latestTxCount} transactions • {formatTimeAgoId(chainStats.latestBlockTimestamp, isId)}
                </div>
              </div>
              {activeNetworkMeta.explorerUrl ? (
                <a
                  href={`${activeNetworkMeta.explorerUrl}/block/${chainStats.blockNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 px-3 py-2 rounded-xl bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/35 text-[11px] font-bold text-[#00f0ff] flex items-center gap-1"
                >
                  <span>{isId ? 'Buka' : 'Open'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : null}
            </div>
          ) : selectedNetwork !== 'internal' && !isLoadingChainStats ? (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
              {isId
                ? `RPC ${activeNetworkMeta.label} sedang sibuk. Coba tekan tombol segarkan atau gunakan pencarian tx/alamat.`
                : `${activeNetworkMeta.label} RPC is currently busy. Tap refresh or search a tx/address directly.`}
            </div>
          ) : null}

          {/* Main Navigation Tabs */}
          <div className="flex items-center gap-1.5 bg-[#0d1420] border border-[#1f2c3f] rounded-2xl p-1">
            {(
              [
                { id: 'overview', label: isId ? 'Ringkasan' : 'Overview' },
                { id: 'blocks', label: isId ? 'Blok' : 'Blocks' },
                { id: 'txs', label: isId ? 'Transaksi' : 'Transactions' },
                ...(submittedQuery ? [{ id: 'search', label: isId ? 'Hasil Cari' : 'Lookup' }] : [])
              ] as { id: ExplorerViewTab; label: string }[]
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-[#1a2638] text-[#00f0ff] border border-[#00f0ff]/30'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-3">
              {/* Architecture Info Strip */}
              <div className="p-3 rounded-2xl bg-[#0f1724] border border-[#1f2c3f] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#00f0ff] shrink-0 mt-0.5" />
                <div className="text-[11px] text-slate-300 leading-relaxed">
                  {isId
                    ? 'RockyScan memantau aktivitas ledger real-time (Futures, Swap DEX, transfer & blok on-chain EVM seperti Base, Ethereum, BSC, Arbitrum, Polygon, Optimism) secara berkelanjutan.'
                    : 'RockyScan continuously tracks live ledger activity (Futures, DEX Swaps, transfers & multi-chain EVM blocks across Base, Ethereum, BSC, Arbitrum, Polygon, Optimism).'}
                </div>
              </div>

              {/* Latest Internal Blocks */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>{isId ? 'Blok Ledger Terbaru' : 'Latest Ledger Blocks'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('blocks')}
                    className="text-[11px] font-bold text-[#00f0ff] flex items-center gap-0.5 hover:underline"
                  >
                    <span>{isId ? 'Semua' : 'View all'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {blocksList.length > 0 ? (
                  <div className="space-y-1.5">
                    {blocksList.slice(0, 3).map(renderBlockRow)}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#0d1420] border border-[#1f2c3f] text-center text-xs text-slate-400">
                    {isLoadingOverview
                      ? isId ? 'Memuat blok ledger...' : 'Loading ledger blocks...'
                      : isId ? 'Belum ada blok tercatat dari server.' : 'No server blocks recorded yet.'}
                  </div>
                )}
              </div>

              {/* Latest Transactions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isId ? 'Aktivitas Transaksi Terbaru' : 'Latest Transactions'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('txs')}
                    className="text-[11px] font-bold text-[#00f0ff] flex items-center gap-0.5 hover:underline"
                  >
                    <span>{isId ? 'Semua' : 'View all'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {mergedTransactions.length > 0 ? (
                  <div className="space-y-1.5">
                    {mergedTransactions.slice(0, 8).map(renderTxRow)}
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-[#0d1420] border border-[#1f2c3f] text-center text-xs text-slate-400">
                    {isId ? 'Belum ada transaksi yang tercatat.' : 'No transactions recorded yet.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BLOCKS TAB */}
          {activeTab === 'blocks' && (
            <div className="space-y-2">
              {blocksList.length > 0 ? (
                blocksList.map(renderBlockRow)
              ) : (
                <div className="p-6 rounded-2xl bg-[#0d1420] border border-[#1f2c3f] text-center text-xs text-slate-400">
                  {isId ? 'Tidak ada blok ledger yang tersedia saat ini.' : 'No ledger blocks available right now.'}
                </div>
              )}
            </div>
          )}

          {/* TRANSACTIONS TAB */}
          {activeTab === 'txs' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: isId ? 'Semua' : 'All' },
                    { id: 'futures', label: 'Futures' },
                    { id: 'swap', label: 'Swap' },
                    { id: 'onchain', label: 'On-Chain' }
                  ] as { id: TxFilterKind; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTxFilter(f.id)}
                    className={`shrink-0 px-3 py-1 rounded-xl text-[11px] font-bold border transition-colors ${
                      txFilter === f.id
                        ? 'bg-[#00f0ff]/15 border-[#00f0ff]/50 text-[#00f0ff]'
                        : 'bg-[#0d1420] border-[#1f2c3f] text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {filteredTransactions.length > 0 ? (
                <div className="space-y-1.5">
                  {filteredTransactions.map(renderTxRow)}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-[#0d1420] border border-[#1f2c3f] text-center text-xs text-slate-400">
                  {isId ? 'Belum ada transaksi untuk filter ini.' : 'No transactions match this filter.'}
                </div>
              )}
            </div>
          )}

          {/* SEARCH / LOOKUP TAB */}
          {activeTab === 'search' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {isId ? 'Hasil pencarian untuk:' : 'Lookup results for:'}{' '}
                  <span className="font-mono text-white font-bold">{shortExplorerHash(submittedQuery, 12, 8)}</span>
                </span>
                {isSearching ? (
                  <span className="text-[#00f0ff] font-semibold">
                    {isId ? 'Memindai ledger & RPC...' : 'Scanning ledger & RPC...'}
                  </span>
                ) : null}
              </div>

              {/* Live On-Chain Result Card */}
              {onChainLookupRes?.kind === 'address' && onChainLookupRes.address ? (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#101c2d] to-[#0d1420] border border-[#00f0ff]/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {onChainLookupRes.address.isContract ? (
                        <FileCode2 className="w-4 h-4 text-purple-400" />
                      ) : (
                        <Wallet className="w-4 h-4 text-[#00f0ff]" />
                      )}
                      <span className="text-xs font-extrabold text-white">
                        {onChainLookupRes.address.isContract ? 'Smart Contract' : 'On-Chain Wallet'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-[#00f0ff] text-[9px] font-bold uppercase">
                        {onChainLookupRes.networkId}
                      </span>
                    </div>
                    <a
                      href={onChainLookupRes.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-[#00f0ff] flex items-center gap-1 hover:underline"
                    >
                      <span>Explorer</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#090f18] border border-[#1f2c3f]">
                    <span className="text-[11px] font-mono text-slate-200 truncate">
                      {onChainLookupRes.address.address}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyValue(onChainLookupRes.address!.address, 'onchain-addr')}
                      className="text-slate-400 hover:text-white shrink-0"
                    >
                      {copiedKey === 'onchain-addr' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#0b121c] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">{isId ? 'Saldo Native' : 'Native Balance'}</div>
                      <div className="font-mono font-bold text-white mt-0.5">
                        {onChainLookupRes.address.balanceNative} {onChainLookupRes.address.symbol}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#0b121c] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">Nonce / Tx Count</div>
                      <div className="font-mono font-bold text-white mt-0.5">
                        {onChainLookupRes.address.nonce.toLocaleString('en-US')}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {onChainLookupRes?.kind === 'tx' && onChainLookupRes.tx ? (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#101c2d] to-[#0d1420] border border-[#00f0ff]/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-white">On-Chain Transaction</span>
                      {renderStatusBadge(onChainLookupRes.tx.status)}
                    </div>
                    <a
                      href={onChainLookupRes.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-[#00f0ff] flex items-center gap-1 hover:underline"
                    >
                      <span>Explorer</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Hash</span>
                      <button
                        type="button"
                        onClick={() => copyValue(onChainLookupRes.tx!.hash, 'onchain-tx')}
                        className="font-mono text-[#00f0ff] flex items-center gap-1"
                      >
                        <span>{shortExplorerHash(onChainLookupRes.tx.hash, 10, 8)}</span>
                        {copiedKey === 'onchain-tx' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">From</span>
                      <span className="font-mono text-slate-200">{shortExplorerHash(onChainLookupRes.tx.from, 8, 6)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">To</span>
                      <span className="font-mono text-slate-200">{shortExplorerHash(onChainLookupRes.tx.to, 8, 6)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Value</span>
                      <span className="font-mono font-bold text-white">
                        {Number(onChainLookupRes.tx.valueNative).toFixed(6)} {onChainLookupRes.tx.symbol}
                      </span>
                    </div>
                    {onChainLookupRes.tx.blockNumber ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Block</span>
                        <span className="font-mono text-slate-200">#{onChainLookupRes.tx.blockNumber.toLocaleString('en-US')}</span>
                      </div>
                    ) : null}
                    {onChainLookupRes.tx.gasUsed ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Gas Used</span>
                        <span className="font-mono text-slate-200">{Number(onChainLookupRes.tx.gasUsed).toLocaleString('en-US')}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {onChainLookupRes?.kind === 'block' && onChainLookupRes.block ? (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#101c2d] to-[#0d1420] border border-[#00f0ff]/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Blocks className="w-4 h-4 text-[#00f0ff]" />
                      <span className="text-xs font-extrabold text-white">
                        On-Chain Block #{onChainLookupRes.block.number.toLocaleString('en-US')}
                      </span>
                    </div>
                    <a
                      href={onChainLookupRes.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-[#00f0ff] flex items-center gap-1 hover:underline"
                    >
                      <span>Explorer</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-[#0b121c] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">Transactions</div>
                      <div className="font-mono font-bold text-white mt-0.5">{onChainLookupRes.block.txCount}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#0b121c] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">Gas Used</div>
                      <div className="font-mono font-bold text-white mt-0.5">{Number(onChainLookupRes.block.gasUsed).toLocaleString('en-US')}</div>
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 break-all">
                    Hash: {onChainLookupRes.block.hash}
                  </div>
                </div>
              ) : null}

              {/* Internal Address Ledger Summary */}
              {internalSearchRes?.addressSummary ? (
                <div className="p-4 rounded-2xl bg-[#0d1420] border border-[#1f2c3f] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>{isId ? 'Ringkasan Ledger Internal' : 'Internal Ledger Summary'}</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {internalSearchRes.addressSummary.maskedAddress}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2 rounded-xl bg-[#101722] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">Off-Chain IDR</div>
                      <div className="font-mono font-bold text-emerald-300 mt-0.5">
                        Rp {Math.round(
                          internalSearchRes.addressSummary.address.toLowerCase() === selfAddress.toLowerCase()
                            ? Math.max(internalSearchRes.addressSummary.offChainIdrBalance, getOffChainIdrBalance(selfAddress))
                            : internalSearchRes.addressSummary.offChainIdrBalance
                        ).toLocaleString('id-ID')}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-[#101722] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">Deposits</div>
                      <div className="font-mono font-bold text-white mt-0.5">{internalSearchRes.addressSummary.depositCount}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-[#101722] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">Withdrawals</div>
                      <div className="font-mono font-bold text-white mt-0.5">{internalSearchRes.addressSummary.withdrawCount}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-[#101722] border border-[#1f2c3f]">
                      <div className="text-[10px] text-slate-400">Futures</div>
                      <div className="font-mono font-bold text-white mt-0.5">{internalSearchRes.addressSummary.futuresCount}</div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Matching Internal Blocks */}
              {internalSearchRes?.blocks && internalSearchRes.blocks.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-300">
                    {isId ? 'Blok Cocok' : 'Matching Blocks'}
                  </div>
                  {internalSearchRes.blocks.map(renderBlockRow)}
                </div>
              ) : null}

              {/* Matching Internal Transactions */}
              {internalSearchRes?.matches && internalSearchRes.matches.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-300">
                    {isId ? `Transaksi Cocok (${internalSearchRes.matches.length})` : `Matching Transactions (${internalSearchRes.matches.length})`}
                  </div>
                  {internalSearchRes.matches.map(renderTxRow)}
                </div>
              ) : null}

              {searchError && !isSearching ? (
                <div className="p-5 rounded-2xl bg-[#0d1420] border border-[#1f2c3f] text-center text-xs text-slate-400">
                  {searchError}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Transaction Detail Sheet */}
      {selectedTx ? (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedTx(null)}
        >
          <div
            className="w-full max-w-md bg-[#0f1622] border border-[#223045] rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1f2c3f]">
              <div className="flex items-center gap-2 min-w-0">
                {renderTxIcon(selectedTx.type)}
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-white truncate">{selectedTx.summary}</h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {renderStatusBadge(selectedTx.status)}
                    <span className="text-[10px] text-slate-400 uppercase">{selectedTx.source}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="w-8 h-8 rounded-full bg-[#192334] flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Tx Hash</span>
                <button
                  type="button"
                  onClick={() => copyValue(selectedTx.txHash, 'sheet-hash')}
                  className="font-mono text-[#00f0ff] flex items-center gap-1"
                >
                  <span>{shortExplorerHash(selectedTx.txHash, 10, 8)}</span>
                  {copiedKey === 'sheet-hash' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              {selectedTx.orderId ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Order / Ref ID</span>
                  <span className="font-mono text-white">{selectedTx.orderId}</span>
                </div>
              ) : null}
              {selectedTx.blockNumber ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Block</span>
                  <span className="font-mono text-white">#{selectedTx.blockNumber.toLocaleString('en-US')}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">From</span>
                <span className="font-mono text-slate-200">{selectedTx.from}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">To</span>
                <span className="font-mono text-slate-200">{selectedTx.to}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{isId ? 'Nilai' : 'Value'}</span>
                <span className="font-mono font-bold text-white">
                  {selectedTx.fiatAmount
                    ? `Rp ${Math.round(selectedTx.fiatAmount).toLocaleString('id-ID')}`
                    : `${selectedTx.amount} ${selectedTx.symbol}`}
                  {selectedTx.amountUsd > 0 ? ` (~$${selectedTx.amountUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })})` : ''}
                </span>
              </div>
              {typeof selectedTx.realizedPnlUsd === 'number' ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Realized PnL</span>
                  <span className={`font-mono font-bold ${selectedTx.realizedPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {selectedTx.realizedPnlUsd >= 0 ? '+' : ''}${selectedTx.realizedPnlUsd.toFixed(2)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{isId ? 'Waktu' : 'Time'}</span>
                </span>
                <span className="text-slate-200">
                  {new Date(selectedTx.timestamp).toLocaleString(isId ? 'id-ID' : 'en-US')}
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              {selectedTx.isOnChain && (selectedTx.explorerUrl || getSafeExternalExplorerUrl(selectedTx.networkId, 'tx', selectedTx.txHash)) ? (
                <a
                  href={selectedTx.explorerUrl || getSafeExternalExplorerUrl(selectedTx.networkId, 'tx', selectedTx.txHash) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <span>{isId ? 'Explorer Eksternal' : 'External Explorer'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#1a2434] hover:bg-[#243248] text-white text-xs font-bold"
              >
                {isId ? 'Tutup' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Block Detail Sheet */}
      {selectedBlock ? (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedBlock(null)}
        >
          <div
            className="w-full max-w-md bg-[#0f1622] border border-[#223045] rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1f2c3f]">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 text-[#00f0ff] flex items-center justify-center">
                  <Blocks className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-mono font-extrabold text-white">
                    Block #{selectedBlock.blockNumber.toLocaleString('en-US')}
                  </h3>
                  <span className="text-[10px] text-emerald-300 font-bold uppercase">{selectedBlock.status}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBlock(null)}
                className="w-8 h-8 rounded-full bg-[#192334] flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Block Hash</span>
                <button
                  type="button"
                  onClick={() => copyValue(selectedBlock.hash, 'blk-hash')}
                  className="font-mono text-[#00f0ff] flex items-center gap-1"
                >
                  <span>{shortExplorerHash(selectedBlock.hash, 10, 8)}</span>
                  {copiedKey === 'blk-hash' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Parent Hash</span>
                <span className="font-mono text-slate-300">{shortExplorerHash(selectedBlock.parentHash, 8, 6)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Validator</span>
                <span className="text-slate-200">{selectedBlock.validator}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Transactions</span>
                <span className="font-mono font-bold text-white">{selectedBlock.txCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Total Volume</span>
                <span className="font-mono font-bold text-emerald-300">
                  ${selectedBlock.totalVolumeUsd.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Gas Used</span>
                <span className="font-mono text-slate-200">{selectedBlock.gasUsed}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{isId ? 'Waktu' : 'Time'}</span>
                <span className="text-slate-200">
                  {new Date(selectedBlock.timestamp).toLocaleString(isId ? 'id-ID' : 'en-US')}
                </span>
              </div>
            </div>

            {selectedBlock.txHashes.length > 0 ? (
              <div className="pt-1 space-y-1">
                <div className="text-[10px] font-bold text-slate-400 uppercase">
                  {isId ? 'Hash Transaksi dalam Blok' : 'Included Tx Hashes'}
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {selectedBlock.txHashes.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => {
                        setSelectedBlock(null);
                        setSearchInput(h);
                        runSearch(h, 'internal');
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0a1019] hover:bg-[#131d2d] border border-[#1f2c3f] text-left text-[10px] font-mono text-[#00f0ff] truncate"
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setSelectedBlock(null)}
              className="w-full py-2.5 rounded-xl bg-[#1a2434] hover:bg-[#243248] text-white text-xs font-bold"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
