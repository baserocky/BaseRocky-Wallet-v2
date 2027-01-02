import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useWallet } from '../context/WalletContext';
import {
  LivePlayerActivityRecord,
  UserGameRtpOverride,
  UserRtpControlMode
} from '../types';
import {
  pulseIndexService,
  normalizeUserRtpOverride,
  AdminPlayersResponse,
  USER_RTP_OVERRIDES_UPDATED_EVENT
} from '../services/pulseIndexService';
import { formatAddress } from '../services/crypto';
import {
  Users,
  Activity,
  RefreshCw,
  Search,
  Plus,
  Sliders,
  TrendingUp,
  TrendingDown,
  Shield,
  Lock,
  Unlock,
  Trash2,
  RotateCcw,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  History,
  Zap,
  Clock,
  Gamepad2
} from 'lucide-react';

interface AdminUserRtpPanelProps {
  gameFocus?: 'pulse_index' | 'slot_machine' | 'limbo' | 'plinko' | 'chicken' | 'keno';
}

type FilterTab = 'all' | 'playing' | 'overridden' | 'history';

interface PlayerEditDraft {
  label: string;
  controlMode: UserRtpControlMode;
  rtpPercent: number;
  hasSeparateSlotOverride: boolean;
  slotControlMode: UserRtpControlMode;
  slotRtpPercent: number;
  isBlocked: boolean;
  note: string;
}

const formatIdrCompact = (val: number): string => {
  const num = Number(val) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2)}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(2)}Jt`;
  return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
};

const formatRelativeAgo = (ts: number, now: number): string => {
  if (!ts || ts <= 0) return 'Belum tercatat';
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 5) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return `${Math.floor(diffHr / 24)} hari lalu`;
};

const formatCountdown = (settleAt: number | undefined, now: number): string => {
  if (!settleAt) return 'Live';
  const rem = Math.max(0, Math.ceil((settleAt - now) / 1000));
  if (rem === 0) return 'Settling...';
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
};

const buildDraftFromOverride = (
  walletAddress: string,
  override?: UserGameRtpOverride | null
): PlayerEditDraft => {
  const norm = override ? normalizeUserRtpOverride(walletAddress, override) : null;
  const hasSeparateSlot = Boolean(norm?.slotControlMode || norm?.slotRtpPercent !== undefined);
  return {
    label: norm?.label || '',
    controlMode: norm?.controlMode || 'follow_global',
    rtpPercent: norm?.rtpPercent ?? 94,
    hasSeparateSlotOverride: hasSeparateSlot,
    slotControlMode: norm?.slotControlMode || norm?.controlMode || 'follow_global',
    slotRtpPercent: norm?.slotRtpPercent ?? norm?.rtpPercent ?? 94,
    isBlocked: Boolean(norm?.isBlocked),
    note: norm?.note || ''
  };
};

export const AdminUserRtpPanel: React.FC<AdminUserRtpPanelProps> = ({
  gameFocus = 'pulse_index' as NonNullable<AdminUserRtpPanelProps['gameFocus']>
}) => {
  const { accounts, activeAccount, showToast } = useWallet();

  const [playersData, setPlayersData] = useState<AdminPlayersResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(true);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(0);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [newWalletInput, setNewWalletInput] = useState<string>('');
  const [isAddingWallet, setIsAddingWallet] = useState<boolean>(false);

  const [expandedEditorAddr, setExpandedEditorAddr] = useState<string | null>(null);
  const [expandedHistoryAddr, setExpandedHistoryAddr] = useState<string | null>(null);
  const [draftsByAddr, setDraftsByAddr] = useState<Record<string, PlayerEditDraft>>({});
  const [savingAddrKey, setSavingAddrKey] = useState<string | null>(null);
  const [copiedAddrKey, setCopiedAddrKey] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  const loadPlayers = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const res = await pulseIndexService.fetchAdminPlayers();
      if (isMountedRef.current && res) {
        setPlayersData(res);
        setLastSyncedAt(Date.now());
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
        if (manual) setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void loadPlayers(false);

    const handleLocalOverridesUpdated = () => {
      void loadPlayers(false);
    };
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, handleLocalOverridesUpdated);

    return () => {
      isMountedRef.current = false;
      window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, handleLocalOverridesUpdated);
    };
  }, [loadPlayers]);

  useEffect(() => {
    if (!autoRefreshEnabled) return;
    const pollId = window.setInterval(() => {
      void loadPlayers(false);
    }, 2500);
    return () => window.clearInterval(pollId);
  }, [autoRefreshEnabled, loadPlayers]);

  useEffect(() => {
    const tickId = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(tickId);
  }, []);

  const overridesMap = useMemo(() => {
    return playersData?.userRtpOverrides || pulseIndexService.getUserRtpOverrides();
  }, [playersData]);

  const players: LivePlayerActivityRecord[] = useMemo(() => {
    const baseList = playersData?.players || [];
    const seenKeys = new Set(baseList.map(p => (p.walletAddress || p.userAddress || '').toLowerCase()));
    const merged: LivePlayerActivityRecord[] = [...baseList];

    // Ensure any locally connected wallet account also appears so Admin can pre-configure them effortlessly
    (accounts || []).forEach(acc => {
      const key = (acc.address || '').trim().toLowerCase();
      if (!key || seenKeys.has(key)) return;
      seenKeys.add(key);
      merged.push({
        walletAddress: acc.address,
        status: 'offline',
        isOnline: false,
        lastGame: gameFocus,
        lastSeenAt: 0,
        activeBet: null,
        stats: {
          totalRounds: 0,
          totalWins: 0,
          totalLosses: 0,
          totalVolumeIdr: 0,
          totalPayoutIdr: 0,
          netPnlIdr: 0,
          actualRtpPercent: 0
        },
        recentResults: [],
        override: overridesMap[key] || null
      });
    });

    return merged;
  }, [playersData, accounts, overridesMap, gameFocus]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players.filter(player => {
      const addr = (player.walletAddress || player.userAddress || '').trim();
      const key = addr.toLowerCase();
      const override = player.override || overridesMap[key] || null;
      const label = (override?.label || '').toLowerCase();

      if (q && !key.includes(q) && !label.includes(q)) {
        return false;
      }

      if (filterTab === 'playing') {
        return player.status === 'playing' || player.status === 'idle';
      }
      if (filterTab === 'overridden') {
        return Boolean(
          override &&
            (override.controlMode !== 'follow_global' ||
              override.slotControlMode ||
              override.isBlocked ||
              override.label)
        );
      }
      if (filterTab === 'history') {
        return (player.stats?.totalRounds || 0) > 0 || (player.recentResults?.length || 0) > 0;
      }
      return true;
    });
  }, [players, searchQuery, filterTab, overridesMap]);

  const unconfiguredConnectedAccounts = useMemo(() => {
    return (accounts || []).filter(acc => {
      const key = (acc.address || '').trim().toLowerCase();
      const ov = overridesMap[key];
      return !ov || (ov.controlMode === 'follow_global' && !ov.isBlocked && !ov.slotControlMode);
    });
  }, [accounts, overridesMap]);

  const handleCopyAddress = (addr: string) => {
    try {
      navigator.clipboard?.writeText(addr);
      setCopiedAddrKey(addr.toLowerCase());
      setTimeout(() => setCopiedAddrKey(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const openEditorForPlayer = (walletAddress: string, override?: UserGameRtpOverride | null) => {
    const key = walletAddress.trim().toLowerCase();
    if (expandedEditorAddr === key) {
      setExpandedEditorAddr(null);
      return;
    }
    setDraftsByAddr(prev => ({
      ...prev,
      [key]: buildDraftFromOverride(walletAddress, override)
    }));
    setExpandedEditorAddr(key);
  };

  const updateDraft = (key: string, patch: Partial<PlayerEditDraft>, fallbackAddr: string, currentOverride?: UserGameRtpOverride | null) => {
    setDraftsByAddr(prev => {
      const base = prev[key] || buildDraftFromOverride(fallbackAddr, currentOverride);
      return {
        ...prev,
        [key]: { ...base, ...patch }
      };
    });
  };

  const handleQuickOverride = async (
    walletAddress: string,
    mode: UserRtpControlMode,
    rtpPercent?: number
  ) => {
    const key = walletAddress.trim().toLowerCase();
    const existing = overridesMap[key];
    setSavingAddrKey(key);
    try {
      const nextPayload: Partial<UserGameRtpOverride> = {
        ...existing,
        walletAddress,
        controlMode: mode,
        rtpPercent: rtpPercent ?? existing?.rtpPercent ?? (mode === 'force_lose' ? 15 : mode === 'force_win' ? 108 : 94)
      };

      if (gameFocus === 'slot_machine') {
        nextPayload.slotControlMode = mode;
        nextPayload.slotRtpPercent = nextPayload.rtpPercent;
      }

      const res = await pulseIndexService.saveAdminUserRtpOverride({
        walletAddress,
        action: 'upsert',
        override: nextPayload
      });

      if (res?.success) {
        if (expandedEditorAddr === key) {
          setDraftsByAddr(prev => ({
            ...prev,
            [key]: buildDraftFromOverride(walletAddress, res.override)
          }));
        }
        showToast({
          type: 'success',
          title: 'Kontrol User Diterapkan Live',
          message:
            mode === 'force_win'
              ? `${formatAddress(walletAddress)} diarahkan PAKSA MENANG.`
              : mode === 'force_lose'
              ? `${formatAddress(walletAddress)} diarahkan PAKSA KALAH.`
              : `${formatAddress(walletAddress)} dikembalikan ke aturan Global.`
        });
        await loadPlayers(false);
      } else {
        showToast({
          type: 'error',
          title: 'Gagal Menyimpan Kontrol',
          message: 'Tidak dapat terhubung ke server untuk menyimpan aturan user.'
        });
      }
    } finally {
      setSavingAddrKey(null);
    }
  };

  const handleSaveDraft = async (walletAddress: string) => {
    const key = walletAddress.trim().toLowerCase();
    const draft = draftsByAddr[key];
    if (!draft) return;

    setSavingAddrKey(key);
    try {
      const overridePayload: Partial<UserGameRtpOverride> = {
        walletAddress,
        label: draft.label.trim() || undefined,
        controlMode: draft.controlMode,
        rtpPercent: draft.rtpPercent,
        slotControlMode: draft.hasSeparateSlotOverride ? draft.slotControlMode : (null as any),
        slotRtpPercent: draft.hasSeparateSlotOverride ? draft.slotRtpPercent : (null as any),
        isBlocked: draft.isBlocked,
        note: draft.note.trim() || undefined
      };

      const res = await pulseIndexService.saveAdminUserRtpOverride({
        walletAddress,
        action: 'upsert',
        override: overridePayload
      });

      if (res?.success) {
        showToast({
          type: 'success',
          title: 'Aturan RTP User Tersimpan',
          message: `Konfigurasi untuk ${draft.label.trim() || formatAddress(walletAddress)} aktif secara real-time.`
        });
        await loadPlayers(false);
      } else {
        showToast({
          type: 'error',
          title: 'Gagal Menyimpan',
          message: 'Server gagal memperbarui kontrol RTP user.'
        });
      }
    } finally {
      setSavingAddrKey(null);
    }
  };

  const handleDeleteOverride = async (walletAddress: string) => {
    const key = walletAddress.trim().toLowerCase();
    setSavingAddrKey(key);
    try {
      const res = await pulseIndexService.saveAdminUserRtpOverride({
        walletAddress,
        action: 'delete'
      });
      if (res?.success) {
        setExpandedEditorAddr(null);
        showToast({
          type: 'info',
          title: 'Reset ke Global',
          message: `Aturan khusus untuk ${formatAddress(walletAddress)} dihapus.`
        });
        await loadPlayers(false);
      }
    } finally {
      setSavingAddrKey(null);
    }
  };

  const handleResetUserStats = async (walletAddress: string) => {
    const key = walletAddress.trim().toLowerCase();
    setSavingAddrKey(key);
    try {
      const res = await pulseIndexService.saveAdminUserRtpOverride({
        walletAddress,
        action: 'reset_stats'
      });
      if (res?.success) {
        showToast({
          type: 'success',
          title: 'Statistik User Direset',
          message: `Statistik & riwayat taruhan ${formatAddress(walletAddress)} telah dikosongkan.`
        });
        await loadPlayers(false);
      }
    } finally {
      setSavingAddrKey(null);
    }
  };

  const handleAddTargetWallet = async (addrToAdd?: string) => {
    const raw = (addrToAdd ?? newWalletInput).trim();
    if (!raw || raw.length < 6) {
      showToast({
        type: 'error',
        title: 'Wallet Tidak Valid',
        message: 'Masukkan alamat wallet player yang valid (minimal 6 karakter).'
      });
      return;
    }

    setIsAddingWallet(true);
    try {
      const res = await pulseIndexService.saveAdminUserRtpOverride({
        walletAddress: raw,
        action: 'upsert',
        override: {
          walletAddress: raw,
          controlMode: 'auto_rtp',
          rtpPercent: 75,
          ...(gameFocus === 'slot_machine'
            ? { slotControlMode: 'auto_rtp', slotRtpPercent: 75 }
            : {})
        }
      });

      if (res?.success) {
        if (!addrToAdd) setNewWalletInput('');
        const key = raw.toLowerCase();
        setDraftsByAddr(prev => ({
          ...prev,
          [key]: buildDraftFromOverride(raw, res.override)
        }));
        setExpandedEditorAddr(key);
        showToast({
          type: 'success',
          title: 'Target Wallet Ditambahkan',
          message: `${formatAddress(raw)} siap dikontrol secara spesifik.`
        });
        await loadPlayers(false);
      } else {
        showToast({
          type: 'error',
          title: 'Gagal Menambahkan Wallet',
          message: 'Periksa format alamat wallet dan koneksi server.'
        });
      }
    } finally {
      setIsAddingWallet(false);
    }
  };

  const summary = playersData?.summary || {
    activePlayingCount: players.filter(p => p.status === 'playing').length,
    onlineCount: players.filter(p => p.status !== 'offline').length,
    totalTrackedPlayers: players.length,
    totalVolumeIdr: 0,
    totalPayoutIdr: 0,
    houseProfitIdr: 0
  };

  return (
    <div className="bg-[#121822] border border-[#1e2736] p-4 rounded-3xl space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00f0ff]/15 border border-[#00f0ff]/35 text-[#00f0ff] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-white">
                Live Player Monitor & Kontrol RTP Per-User
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {summary.activePlayingCount} Bermain Live
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Pantau taruhan aktif secara real-time & atur kemenangan/kekalahan spesifik tiap wallet (
              {gameFocus === 'slot_machine'
                ? 'Fokus: Slot & Arcade'
                : gameFocus === 'limbo'
                ? 'Fokus: Limbo & Arcade'
                : gameFocus === 'plinko'
                ? 'Fokus: Plinko & Arcade'
                : gameFocus === 'chicken'
                ? 'Fokus: Chicken & Arcade'
                : gameFocus === 'keno'
                ? 'Fokus: Keno & Arcade'
                : 'Fokus: Pulse Index & Arcade'}
              ).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setAutoRefreshEnabled(prev => !prev)}
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              autoRefreshEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#17202d] border-[#263449] text-slate-400 hover:text-white'
            }`}
          >
            <Activity className={`w-3.5 h-3.5 ${autoRefreshEnabled ? 'animate-pulse' : ''}`} />
            <span>{autoRefreshEnabled ? 'Auto Live 2.5s' : 'Auto Jeda'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadPlayers(true)}
            disabled={isRefreshing}
            className="px-3 py-1.5 rounded-xl bg-[#17202d] hover:bg-[#1e2a3b] border border-[#28384e] text-xs font-bold text-[#00f0ff] flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Live</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-3 bg-[#17202d] border border-[#223044] rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide block">
            Sedang Bermain
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-extrabold font-mono text-emerald-400">
              {summary.activePlayingCount}
            </span>
            <span className="text-[10px] text-slate-400">User Live</span>
          </div>
        </div>

        <div className="p-3 bg-[#17202d] border border-[#223044] rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide block">
            Player Online / Terdaftar
          </span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-extrabold font-mono text-[#00f0ff]">
              {summary.onlineCount}
              <span className="text-xs text-slate-500 font-normal ml-1">/ {players.length}</span>
            </span>
            <span className="text-[10px] text-slate-400">Wallet</span>
          </div>
        </div>

        <div className="p-3 bg-[#17202d] border border-[#223044] rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide block">
            Total Volume Game
          </span>
          <div className="mt-1">
            <span className="text-sm sm:text-base font-extrabold font-mono text-white block truncate">
              {formatIdrCompact(summary.totalVolumeIdr)}
            </span>
          </div>
        </div>

        <div className="p-3 bg-[#17202d] border border-[#223044] rounded-2xl">
          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide block">
            Profit House Bersih
          </span>
          <div className="mt-1">
            <span
              className={`text-sm sm:text-base font-extrabold font-mono block truncate ${
                summary.houseProfitIdr >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {summary.houseProfitIdr >= 0 ? '+' : ''}
              {formatIdrCompact(summary.houseProfitIdr)}
            </span>
          </div>
        </div>
      </div>

      {/* Add Wallet Target + Search & Filter */}
      <div className="bg-[#161e2b] border border-[#222f42] p-3 rounded-2xl space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari alamat wallet (0x...) atau nama/label player..."
              className="w-full bg-[#0e141d] border border-[#26354a] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          {/* Add Target Wallet */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newWalletInput}
              onChange={e => setNewWalletInput(e.target.value)}
              placeholder="Tambah target wallet manual (0x... / Solana)"
              className="flex-1 bg-[#0e141d] border border-[#26354a] rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={() => void handleAddTargetWallet()}
              disabled={isAddingWallet}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-emerald-400 text-black text-xs font-extrabold flex items-center gap-1.5 cursor-pointer hover:brightness-110 shrink-0 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>Tambah Target</span>
            </button>
          </div>
        </div>

        {/* Quick Select Unconfigured Accounts */}
        {unconfiguredConnectedAccounts.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <span className="text-[10px] text-slate-400 font-semibold mr-1">
              Quick Target Akun Lokal:
            </span>
            {unconfiguredConnectedAccounts.slice(0, 5).map(acc => {
              const isActive = activeAccount?.address?.toLowerCase() === acc.address.toLowerCase();
              return (
                <button
                  key={acc.id || acc.address}
                  type="button"
                  onClick={() => void handleAddTargetWallet(acc.address)}
                  className="px-2 py-1 rounded-lg bg-[#0e141d] hover:bg-[#1b2738] border border-[#26354a] text-[10px] font-mono text-slate-300 hover:text-[#00f0ff] flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3 text-emerald-400" />
                  <span>{acc.name || formatAddress(acc.address)}</span>
                  {isActive && <span className="text-[9px] text-[#00f0ff] font-sans">(Aktif)</span>}
                </button>
              );
            })}
          </div>
        )}

        {/* Filter Tabs & Last Sync */}
        <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-[#1f2c3e]">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `Semua (${players.length})` },
                {
                  id: 'playing',
                  label: `Aktif / Live (${players.filter(p => p.status !== 'offline').length})`
                },
                {
                  id: 'overridden',
                  label: `Kontrol Khusus (${
                    players.filter(p => {
                      const k = (p.walletAddress || p.userAddress || '').toLowerCase();
                      const ov = p.override || overridesMap[k];
                      return ov && (ov.controlMode !== 'follow_global' || ov.slotControlMode || ov.isBlocked);
                    }).length
                  })`
                },
                {
                  id: 'history',
                  label: `Berriwayat (${players.filter(p => (p.stats?.totalRounds || 0) > 0).length})`
                }
              ] as { id: FilterTab; label: string }[]
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer transition-all border ${
                  filterTab === tab.id
                    ? 'bg-[#00f0ff]/15 border-[#00f0ff]/50 text-[#00f0ff]'
                    : 'bg-[#0e141d] border-[#223044] text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-[10px] text-slate-500 font-mono">
            {lastSyncedAt ? `Sinkron: ${formatRelativeAgo(lastSyncedAt, nowTick)}` : 'Menghubungkan...'}
          </span>
        </div>
      </div>

      {/* Player Cards List */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-[#161e2b] rounded-2xl border border-[#222f42]">
          <RefreshCw className="w-5 h-5 animate-spin text-[#00f0ff] mx-auto mb-2" />
          Memuat data player real-time...
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-[#161e2b] rounded-2xl border border-[#222f42] space-y-1.5">
          <Gamepad2 className="w-6 h-6 text-slate-500 mx-auto" />
          <p className="font-semibold text-slate-300">Belum ada player yang cocok dengan filter.</p>
          <p className="text-[11px] text-slate-500">
            Saat user membuka game di Zona Game (Pulse Index, Slot, Limbo, Plinko, Chicken, atau Keno), aktivitasnya akan muncul otomatis di sini. Anda juga bisa menambahkan target wallet secara manual di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPlayers.map(player => {
            const addr = player.walletAddress || player.userAddress || '';
            const key = addr.toLowerCase();
            const override = player.override || overridesMap[key] || null;
            const stats = player.stats || {
              totalRounds: 0,
              totalWins: 0,
              totalLosses: 0,
              totalVolumeIdr: 0,
              totalPayoutIdr: 0,
              netPnlIdr: 0,
              actualRtpPercent: 0
            };
            const isSavingThis = savingAddrKey === key;
            const isEditorOpen = expandedEditorAddr === key;
            const isHistoryOpen = expandedHistoryAddr === key;
            const draft = draftsByAddr[key] || buildDraftFromOverride(addr, override);

            const effectiveMode: UserRtpControlMode =
              gameFocus === 'slot_machine' && override?.slotControlMode
                ? override.slotControlMode
                : override?.controlMode || 'follow_global';
            const effectiveRtp =
              gameFocus === 'slot_machine' && override?.slotRtpPercent !== undefined
                ? override.slotRtpPercent
                : override?.rtpPercent ?? 94;

            return (
              <div
                key={key}
                className={`rounded-2xl border p-3.5 space-y-3 transition-all ${
                  player.status === 'playing'
                    ? 'bg-gradient-to-br from-[#13222b] via-[#131d2b] to-[#111925] border-emerald-500/45 shadow-lg shadow-emerald-500/5'
                    : player.status === 'idle'
                    ? 'bg-[#151e2c] border-[#00f0ff]/35'
                    : 'bg-[#151d29] border-[#233146]'
                }`}
              >
                {/* Card Header: Status, Wallet, Balances, Override Badge */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <div
                      className={`w-2.5 h-2.5 rounded-full mt-1.5 sm:mt-0 shrink-0 ${
                        player.status === 'playing'
                          ? 'bg-emerald-400 animate-ping'
                          : player.status === 'idle'
                          ? 'bg-[#00f0ff]'
                          : 'bg-slate-600'
                      }`}
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide ${
                            player.status === 'playing'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : player.status === 'idle'
                              ? 'bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {player.status === 'playing'
                            ? 'BERMAIN LIVE'
                            : player.status === 'idle'
                            ? 'ONLINE'
                            : 'OFFLINE'}
                        </span>

                        {override?.label && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/35">
                            {override.label}
                          </span>
                        )}

                        {override?.isBlocked && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-600/25 text-rose-300 border border-rose-500/50 flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            DIBLOKIR
                          </span>
                        )}

                        {effectiveMode === 'force_win' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            PAKSA MENANG
                          </span>
                        )}
                        {effectiveMode === 'force_lose' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                            PAKSA KALAH
                          </span>
                        )}
                        {effectiveMode === 'auto_rtp' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            TARGET RTP {effectiveRtp}%
                          </span>
                        )}
                        {effectiveMode === 'follow_global' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#0e141d] text-slate-400 border border-[#26354a]">
                            Ikuti Global
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-white">
                          {formatAddress(addr, 8)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyAddress(addr)}
                          className="text-slate-400 hover:text-[#00f0ff] cursor-pointer"
                          title="Salin alamat wallet"
                        >
                          {copiedAddrKey === key ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="text-[10px] text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatRelativeAgo(player.lastSeenAt, nowTick)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Balance Summary & Quick Action Buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {player.balanceSummary && (
                      <div className="flex items-center gap-1.5 mr-1 flex-wrap">
                        <span className="px-2 py-1 rounded-lg bg-[#0e141d] border border-[#243247] text-[10px] font-mono text-emerald-300">
                          {formatIdrCompact(player.balanceSummary.idr)}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#0e141d] border border-[#243247] text-[10px] font-mono text-cyan-300">
                          {player.balanceSummary.usdt.toLocaleString(undefined, { maximumFractionDigits: 2 })} USDT
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#0e141d] border border-[#243247] text-[10px] font-mono text-amber-300">
                          {player.balanceSummary.brock.toLocaleString(undefined, { maximumFractionDigits: 0 })} BROCK
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleQuickOverride(addr, 'force_win')}
                      disabled={isSavingThis}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition-all ${
                        effectiveMode === 'force_win'
                          ? 'bg-emerald-500 text-black border-emerald-400'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Menang</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleQuickOverride(addr, 'force_lose')}
                      disabled={isSavingThis}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition-all ${
                        effectiveMode === 'force_lose'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25'
                      }`}
                    >
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>Kalah</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleQuickOverride(addr, 'follow_global')}
                      disabled={isSavingThis}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-[#0e141d] hover:bg-[#1c2839] text-slate-300 border border-[#293950] cursor-pointer transition-all"
                    >
                      Global
                    </button>
                  </div>
                </div>

                {/* Live Active Bet Banner */}
                {player.status === 'playing' && player.activeBet && (
                  <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-[#0e1924] to-cyan-500/10 border border-emerald-500/40 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold uppercase flex items-center gap-1">
                          <Zap className="w-3 h-3" />
                          {player.activeBet.gameType === 'slot_machine'
                            ? 'SLOT ENGINE LIVE'
                            : player.activeBet.gameType === 'keno'
                            ? `KENO ${player.activeBet.indexLabel || ''}`
                            : player.activeBet.gameType === 'plinko'
                            ? `PLINKO ${player.activeBet.indexLabel || ''}`
                            : player.activeBet.gameType === 'limbo'
                            ? `LIMBO ${player.activeBet.indexLabel || ''}`
                            : player.activeBet.gameType === 'chicken'
                            ? `CHICKEN ${player.activeBet.indexLabel || ''}`
                            : `PULSE INDEX ${player.activeBet.indexLabel || ''}`}
                        </span>
                        {player.activeBet.direction && (
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase ${
                              player.activeBet.direction === 'up'
                                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                                : 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                            }`}
                          >
                            {player.activeBet.direction === 'up' ? '▲ UP' : '▼ DOWN'}
                          </span>
                        )}
                        {player.activeBet.leverage && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#0e141d] border border-[#26364d] text-[10px] font-mono font-bold text-amber-300">
                            {player.activeBet.leverage}×
                          </span>
                        )}
                        {player.activeBet.timeframe && (
                          <span className="text-[10px] font-mono text-slate-400">
                            TF {player.activeBet.timeframe}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {player.activeBet.roePct !== undefined && (
                          <span
                            className={`text-xs font-mono font-extrabold ${
                              player.activeBet.roePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            ROE {player.activeBet.roePct >= 0 ? '+' : ''}
                            {player.activeBet.roePct.toFixed(1)}%
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg bg-[#0e141d] border border-cyan-500/40 text-[11px] font-mono font-bold text-[#00f0ff]">
                          ⏱ {formatCountdown(player.activeBet.settleAt, nowTick)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div className="bg-[#0c121b]/80 px-2.5 py-1.5 rounded-xl border border-[#1f2d40]">
                        <span className="text-[10px] text-slate-400 block">Taruhan</span>
                        <span className="font-mono font-bold text-white">
                          {player.activeBet.betAmount.toLocaleString('id-ID')} {player.activeBet.currency}
                        </span>
                      </div>
                      <div className="bg-[#0c121b]/80 px-2.5 py-1.5 rounded-xl border border-[#1f2d40]">
                        <span className="text-[10px] text-slate-400 block">Entry → Live</span>
                        <span className="font-mono font-bold text-cyan-300">
                          {player.activeBet.entryPrice !== undefined
                            ? `${player.activeBet.entryPrice.toFixed(2)} → ${(player.activeBet.currentPrice ?? player.activeBet.entryPrice).toFixed(2)}`
                            : 'Live Spin'}
                        </span>
                      </div>
                      <div className="bg-[#0c121b]/80 px-2.5 py-1.5 rounded-xl border border-[#1f2d40]">
                        <span className="text-[10px] text-slate-400 block">Harga Bust</span>
                        <span className="font-mono font-bold text-rose-300">
                          {player.activeBet.bustPrice !== undefined
                            ? player.activeBet.bustPrice.toFixed(2)
                            : '-'}
                        </span>
                      </div>
                      <div className="bg-[#0c121b]/80 px-2.5 py-1.5 rounded-xl border border-[#1f2d40]">
                        <span className="text-[10px] text-slate-400 block">Est. Payout</span>
                        <span className="font-mono font-bold text-emerald-300">
                          {player.activeBet.estPayout !== undefined
                            ? `${player.activeBet.estPayout.toLocaleString('id-ID')} ${player.activeBet.currency}`
                            : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Per-User Aggregate Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 bg-[#0f1621] border border-[#1f2c3f] rounded-xl">
                    <span className="text-[10px] text-slate-400 block">Total Ronde</span>
                    <span className="text-xs font-extrabold font-mono text-white">
                      {stats.totalRounds.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-2.5 bg-[#0f1621] border border-[#1f2c3f] rounded-xl">
                    <span className="text-[10px] text-slate-400 block">Menang / Kalah</span>
                    <span className="text-xs font-extrabold font-mono">
                      <span className="text-emerald-400">{stats.totalWins}</span>
                      <span className="text-slate-500 mx-1">/</span>
                      <span className="text-rose-400">{stats.totalLosses}</span>
                    </span>
                  </div>
                  <div className="p-2.5 bg-[#0f1621] border border-[#1f2c3f] rounded-xl">
                    <span className="text-[10px] text-slate-400 block">Total Taruhan</span>
                    <span className="text-xs font-extrabold font-mono text-[#5ce1e6]">
                      {formatIdrCompact(stats.totalVolumeIdr)}
                    </span>
                  </div>
                  <div className="p-2.5 bg-[#0f1621] border border-[#1f2c3f] rounded-xl">
                    <span className="text-[10px] text-slate-400 block">Actual RTP & PnL User</span>
                    <span className="text-xs font-extrabold font-mono block truncate">
                      <span className="text-amber-300">{stats.actualRtpPercent.toFixed(1)}%</span>
                      <span className="text-slate-600 mx-1">·</span>
                      <span className={stats.netPnlIdr >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {stats.netPnlIdr >= 0 ? '+' : ''}
                        {formatIdrCompact(stats.netPnlIdr)}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Drawer Toggles */}
                <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openEditorForPlayer(addr, override)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
                      isEditorOpen
                        ? 'bg-[#00f0ff]/15 border-[#00f0ff]/50 text-[#00f0ff]'
                        : 'bg-[#0e141d] border-[#243247] text-slate-300 hover:border-[#00f0ff]/40 hover:text-white'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Atur RTP & Kontrol Lengkap</span>
                    {isEditorOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedHistoryAddr(isHistoryOpen ? null : key)}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-[#0e141d] border border-[#243247] text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <History className="w-3.5 h-3.5 text-amber-300" />
                    <span>Riwayat Ronde ({player.recentResults?.length || 0})</span>
                    {isHistoryOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Full Per-User RTP Editor Drawer */}
                {isEditorOpen && (
                  <div className="p-3.5 rounded-2xl bg-[#0d131d] border border-[#263850] space-y-3.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-extrabold text-[#00f0ff] flex items-center gap-1.5">
                        <Shield className="w-4 h-4" />
                        Konfigurasi RTP & Akses Khusus User
                      </span>
                      <button
                        type="button"
                        onClick={() => updateDraft(key, { isBlocked: !draft.isBlocked }, addr, override)}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                          draft.isBlocked
                            ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                            : 'bg-[#151f2e] border-[#283952] text-slate-300 hover:text-white'
                        }`}
                      >
                        {draft.isBlocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>{draft.isBlocked ? 'User DIBLOKIR Main' : 'Blokir User Main: OFF'}</span>
                      </button>
                    </div>

                    {/* Mode Selector */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-300 block">
                        Mode Kontrol Utama (Pulse Index & Default Slot)
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {(
                          [
                            { id: 'follow_global', label: 'Ikuti Global', cls: 'border-slate-500 text-slate-200 bg-slate-500/15' },
                            { id: 'auto_rtp', label: 'Auto Target RTP', cls: 'border-amber-400 text-amber-300 bg-amber-500/15' },
                            { id: 'force_win', label: 'Paksa Menang', cls: 'border-emerald-400 text-emerald-300 bg-emerald-500/20' },
                            { id: 'force_lose', label: 'Paksa Kalah', cls: 'border-rose-400 text-rose-300 bg-rose-500/20' }
                          ] as { id: UserRtpControlMode; label: string; cls: string }[]
                        ).map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft(key, { controlMode: opt.id }, addr, override)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border cursor-pointer transition-all ${
                              draft.controlMode === opt.id
                                ? opt.cls
                                : 'bg-[#141c29] border-[#223045] text-slate-400 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Target RTP Slider */}
                    <div className="p-3 rounded-xl bg-[#131c29] border border-[#223247] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-200">
                          Target RTP Khusus User (%)
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={5}
                            max={110}
                            step={1}
                            value={draft.rtpPercent}
                            onChange={e =>
                              updateDraft(
                                key,
                                { rtpPercent: Math.max(5, Math.min(110, Number(e.target.value) || 5)) },
                                addr,
                                override
                              )
                            }
                            className="w-16 bg-[#0b1018] border border-[#2a3b52] rounded-lg px-2 py-1 text-right text-xs font-mono font-extrabold text-amber-300 focus:outline-none"
                          />
                          <span className="text-xs text-slate-400 font-bold">%</span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min={5}
                        max={110}
                        step={1}
                        value={draft.rtpPercent}
                        onChange={e =>
                          updateDraft(key, { rtpPercent: Number(e.target.value) || 94 }, addr, override)
                        }
                        className="w-full accent-[#00f0ff] cursor-pointer"
                      />

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                          { label: '15% Sedot', val: 15 },
                          { label: '50% Ketat', val: 50 },
                          { label: '94% Standar', val: 94 },
                          { label: '105% Promo', val: 105 }
                        ].map(preset => (
                          <button
                            key={preset.val}
                            type="button"
                            onClick={() =>
                              updateDraft(
                                key,
                                { controlMode: 'auto_rtp', rtpPercent: preset.val },
                                addr,
                                override
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-[#0b1018] border border-[#26354a] text-[10px] font-bold text-slate-300 hover:border-[#00f0ff] hover:text-[#00f0ff] cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Independent Slot Override */}
                    <div className="p-3 rounded-xl bg-[#131c29] border border-[#223247] space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-[11px] font-semibold text-slate-200">
                          Kontrol Slot Engine Terpisah (Le Rocky &amp; Semua Slot)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft(
                              key,
                              { hasSeparateSlotOverride: !draft.hasSeparateSlotOverride },
                              addr,
                              override
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                            draft.hasSeparateSlotOverride
                              ? 'bg-[#00f0ff]/15 border-[#00f0ff]/50 text-[#00f0ff]'
                              : 'bg-[#0b1018] border-[#26354a] text-slate-400'
                          }`}
                        >
                          {draft.hasSeparateSlotOverride ? 'Aturan Slot Khusus: AKTIF' : 'Ikuti Aturan Utama'}
                        </button>
                      </div>

                      {draft.hasSeparateSlotOverride && (
                        <div className="space-y-2 pt-1">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {(
                              [
                                { id: 'follow_global', label: 'Global' },
                                { id: 'auto_rtp', label: 'Auto RTP' },
                                { id: 'force_win', label: 'Paksa Menang' },
                                { id: 'force_lose', label: 'Paksa Kalah' }
                              ] as { id: UserRtpControlMode; label: string }[]
                            ).map(opt => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => updateDraft(key, { slotControlMode: opt.id }, addr, override)}
                                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                  draft.slotControlMode === opt.id
                                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                    : 'bg-[#0b1018] border-[#26354a] text-slate-400'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-400 shrink-0">RTP Slot:</span>
                            <input
                              type="range"
                              min={5}
                              max={110}
                              step={1}
                              value={draft.slotRtpPercent}
                              onChange={e =>
                                updateDraft(
                                  key,
                                  { slotRtpPercent: Number(e.target.value) || 94 },
                                  addr,
                                  override
                                )
                              }
                              className="flex-1 accent-cyan-400 cursor-pointer"
                            />
                            <span className="text-xs font-mono font-bold text-cyan-300 w-10 text-right">
                              {draft.slotRtpPercent}%
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Label & Note */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 font-semibold block mb-1">
                          Label / Nama Pemain
                        </label>
                        <input
                          type="text"
                          value={draft.label}
                          onChange={e => updateDraft(key, { label: e.target.value }, addr, override)}
                          placeholder="Contoh: VIP Budi / Akun Promo"
                          className="w-full bg-[#131c29] border border-[#243247] rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 font-semibold block mb-1">
                          Catatan Admin
                        </label>
                        <input
                          type="text"
                          value={draft.note}
                          onChange={e => updateDraft(key, { note: e.target.value }, addr, override)}
                          placeholder="Catatan internal..."
                          className="w-full bg-[#131c29] border border-[#243247] rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
                        />
                      </div>
                    </div>

                    {/* Footer Buttons */}
                    <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => void handleDeleteOverride(addr)}
                          disabled={isSavingThis}
                          className="px-3 py-1.5 rounded-xl bg-[#161f2e] hover:bg-slate-800 border border-[#2a3950] text-[11px] font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                          <span>Reset ke Global</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleResetUserStats(addr)}
                          disabled={isSavingThis}
                          className="px-3 py-1.5 rounded-xl bg-[#161f2e] hover:bg-rose-500/15 border border-[#2a3950] text-[11px] font-bold text-slate-300 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reset Statistik User</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleSaveDraft(addr)}
                        disabled={isSavingThis}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-emerald-400 text-black text-xs font-extrabold flex items-center gap-1.5 cursor-pointer hover:brightness-110 disabled:opacity-50"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>{isSavingThis ? 'Menyimpan...' : 'Simpan Aturan User'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Recent Round History Drawer */}
                {isHistoryOpen && (
                  <div className="p-3 rounded-2xl bg-[#0d131d] border border-[#243247] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-300">
                        20 Riwayat Putaran Terakhir
                      </span>
                      <span className="text-[10px] text-slate-500">Terbaru di atas</span>
                    </div>

                    {!player.recentResults || player.recentResults.length === 0 ? (
                      <p className="text-[11px] text-slate-500 py-2">
                        Belum ada putaran tercatat untuk wallet ini.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                        {player.recentResults.slice(0, 20).map(round => {
                          const isPositive =
                            round.outcome === 'win' ||
                            round.outcome === 'cashout' ||
                            round.pnl > 0;
                          return (
                            <div
                              key={round.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#131c29] border border-[#1f2d40] text-[11px]"
                            >
                              <div className="flex items-center gap-2 flex-wrap min-w-0">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                    isPositive
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-rose-500/20 text-rose-300'
                                  }`}
                                >
                                  {round.outcome}
                                </span>
                                <span className="text-[10px] font-bold text-slate-300 uppercase">
                                  {round.gameType === 'slot_machine'
                                    ? 'SLOT'
                                    : round.gameType === 'keno'
                                    ? 'KENO'
                                    : round.gameType === 'plinko'
                                    ? 'PLINKO'
                                    : round.gameType === 'limbo'
                                    ? 'LIMBO'
                                    : round.gameType === 'chicken'
                                    ? 'CHICKEN'
                                    : round.gameType === 'hilo'
                                    ? 'HILO'
                                    : 'PULSE'}
                                </span>
                                {round.direction && (
                                  <span
                                    className={`text-[10px] font-bold uppercase ${
                                      round.direction === 'up' ? 'text-emerald-400' : 'text-rose-400'
                                    }`}
                                  >
                                    {round.direction}
                                  </span>
                                )}
                                {round.multiplier !== undefined && round.multiplier > 0 && (
                                  <span className="text-[10px] font-mono text-amber-300">
                                    {round.multiplier}x
                                  </span>
                                )}
                                <span className="text-[10px] text-slate-500">
                                  {formatRelativeAgo(round.timestamp, nowTick)}
                                </span>
                              </div>

                              <div className="text-right font-mono shrink-0">
                                <span className="text-slate-400 mr-2">
                                  Bet {round.betAmount.toLocaleString('id-ID')} {round.currency}
                                </span>
                                <span className={isPositive ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                  {round.pnl >= 0 ? '+' : ''}
                                  {round.pnl.toLocaleString('id-ID')} {round.currency}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
