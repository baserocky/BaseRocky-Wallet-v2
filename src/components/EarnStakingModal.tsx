import React, { useEffect, useMemo, useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { EarnAssetSymbol, EarnStakePosition } from '../types';
import {
  EARN_SUPPORTED_ASSETS,
  calculateAccruedEarnReward,
  formatEarnAssetAmount,
  getEffectivePoolApy
} from '../services/earnService';
import { deriveSolanaAddress } from '../services/crypto';
import { NativeBridge } from '../services/nativeBridge';
import { CryptoIcon } from './CryptoIcon';
import {
  X,
  TrendingUp,
  Lock,
  Unlock,
  Coins,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  Wallet
} from 'lucide-react';

interface EarnStakingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
}

const ASSET_ACCENTS: Record<EarnAssetSymbol, { badgeBg: string; border: string; text: string }> = {
  BNB: { badgeBg: 'bg-amber-500/15', border: 'border-amber-400/30', text: 'text-amber-300' },
  SOL: { badgeBg: 'bg-purple-500/15', border: 'border-purple-400/30', text: 'text-purple-300' },
  ETH: { badgeBg: 'bg-indigo-500/15', border: 'border-indigo-400/30', text: 'text-indigo-300' },
  USDT: { badgeBg: 'bg-emerald-500/15', border: 'border-emerald-400/30', text: 'text-emerald-300' },
  USDC: { badgeBg: 'bg-sky-500/15', border: 'border-sky-400/30', text: 'text-sky-300' },
  IDR: { badgeBg: 'bg-rose-500/15', border: 'border-rose-400/30', text: 'text-rose-300' }
};

export const EarnStakingModal: React.FC<EarnStakingModalProps> = ({
  isOpen,
  onClose,
  onOpenDeposit
}) => {
  const {
    activeAccount,
    activeAddress,
    earnConfig,
    earnPositions,
    fetchServerEarnData,
    getEarnAvailableBalance,
    stakeAssetInEarn,
    claimEarnReward,
    unstakeEarnPosition,
    formatCurrency,
    qrisConfig,
    livePrices,
    language,
    settings
  } = useWallet();
  const isId = (language || settings?.language) === 'id';

  const [viewTab, setViewTab] = useState<'pools' | 'positions'>('pools');
  const [selectedSymbol, setSelectedSymbol] = useState<EarnAssetSymbol>('USDT');
  const [lockDays, setLockDays] = useState<0 | 30 | 90>(0);
  const [stakeAmountInput, setStakeAmountInput] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [processingPosId, setProcessingPosId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedWallet, setCopiedWallet] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Live 1-second accrued yield ticker
  useEffect(() => {
    if (!isOpen) return;
    fetchServerEarnData().catch(() => {});
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isOpen, fetchServerEarnData]);

  // Filter positions belonging to the active user wallet (EVM or derived Solana)
  const userPositions = useMemo(() => {
    const addrLower = (activeAddress || activeAccount?.address || '').toLowerCase();
    const solAddrLower = activeAddress ? deriveSolanaAddress(activeAddress).toLowerCase() : '';
    return (earnPositions || []).filter((p) => {
      const pAddr = (p.userAddress || '').toLowerCase();
      return (addrLower && pAddr === addrLower) || (solAddrLower && pAddr === solAddrLower);
    });
  }, [earnPositions, activeAddress, activeAccount?.address]);

  const activeUserPositions = useMemo(
    () => userPositions.filter((p) => p.status === 'active'),
    [userPositions]
  );

  // Portfolio Staking Summary
  const summaryStats = useMemo(() => {
    const idrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 0 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;
    let totalStakedUsd = 0;
    let totalPendingRewardUsd = 0;

    activeUserPositions.forEach((p) => {
      const sym = p.symbol;
      const priceUsd =
        sym === 'USDT' || sym === 'USDC'
          ? 1
          : sym === 'IDR'
          ? 1 / idrRate
          : Number(livePrices?.[sym]?.priceUsd || (p.amount > 0 && p.amountUsd > 0 ? p.amountUsd / p.amount : 0));
      totalStakedUsd += p.amount * priceUsd;
      totalPendingRewardUsd += calculateAccruedEarnReward(p, nowTick) * priceUsd;
    });

    return {
      totalStakedUsd,
      totalPendingRewardUsd,
      activeCount: activeUserPositions.length
    };
  }, [activeUserPositions, livePrices, nowTick, qrisConfig?.exchangeRateIdrPerUsd]);

  if (!isOpen) return null;

  const selectedPool = earnConfig.pools[selectedSymbol];
  const selectedBalanceInfo = getEarnAvailableBalance(selectedSymbol);
  const effectiveApy = selectedPool ? getEffectivePoolApy(selectedPool, lockDays) : 0;
  const parsedAmount = parseFloat(stakeAmountInput || '0');
  const estimatedYearlyReward = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount * (effectiveApy / 100) : 0;
  const estimatedMonthlyReward = estimatedYearlyReward / 12;
  const targetDevWallet =
    selectedSymbol === 'SOL'
      ? earnConfig.devSolanaWalletAddress
      : earnConfig.devEvmWalletAddress;

  const handleCopyWallet = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedWallet(val);
    setTimeout(() => setCopiedWallet(null), 1500);
  };

  const handleSelectPool = (sym: EarnAssetSymbol) => {
    NativeBridge.hapticFeedback('light');
    setSelectedSymbol(sym);
    setErrorMessage(null);
    const pool = earnConfig.pools[sym];
    if (pool && !pool.flexibleEnabled && lockDays === 0) {
      setLockDays(30);
    }
    setStakeAmountInput('');
  };

  const handleQuickPercentage = (percent: number) => {
    const avail = selectedBalanceInfo.totalAvailable;
    if (avail <= 0) {
      setStakeAmountInput('0');
      return;
    }
    const raw = (avail * percent) / 100;
    if (selectedSymbol === 'IDR') {
      setStakeAmountInput(String(Math.floor(raw)));
    } else {
      setStakeAmountInput(Number(raw.toFixed(6)).toString());
    }
    setErrorMessage(null);
  };

  const handleStakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!earnConfig.enabled || !selectedPool?.enabled) {
      setErrorMessage(
        isId
          ? `Pool staking ${selectedSymbol} sedang dinonaktifkan sementara oleh Admin.`
          : `${selectedSymbol} staking pool is temporarily disabled by Admin.`
      );
      return;
    }

    const amt = parseFloat(stakeAmountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMessage(isId ? 'Masukkan nominal staking yang valid.' : 'Please enter a valid stake amount.');
      return;
    }
    if (amt < selectedPool.minStake) {
      setErrorMessage(
        isId
          ? `Minimal staking ${selectedSymbol} adalah ${formatEarnAssetAmount(selectedPool.minStake, selectedSymbol)}.`
          : `Minimum ${selectedSymbol} stake is ${formatEarnAssetAmount(selectedPool.minStake, selectedSymbol)}.`
      );
      return;
    }
    if (amt > selectedBalanceInfo.totalAvailable + 1e-8) {
      setErrorMessage(isId ? `Saldo ${selectedSymbol} tidak mencukupi.` : `Insufficient ${selectedSymbol} balance.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await stakeAssetInEarn({
        symbol: selectedSymbol,
        amount: amt,
        lockDays
      });
      setStakeAmountInput('');
      setViewTab('positions');
    } catch (err: any) {
      setErrorMessage(err?.message || (isId ? 'Gagal memproses staking.' : 'Failed to process staking.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClaim = async (pos: EarnStakePosition) => {
    setProcessingPosId(pos.id);
    setErrorMessage(null);
    try {
      await claimEarnReward(pos.id);
    } catch (err: any) {
      setErrorMessage(err?.message || (isId ? 'Gagal mengklaim bunga.' : 'Failed to claim yield.'));
    } finally {
      setProcessingPosId(null);
    }
  };

  const handleUnstake = async (pos: EarnStakePosition) => {
    setProcessingPosId(pos.id);
    setErrorMessage(null);
    try {
      await unstakeEarnPosition(pos.id);
    } catch (err: any) {
      setErrorMessage(err?.message || (isId ? 'Gagal menarik dana staking.' : 'Failed to unstake funds.'));
    } finally {
      setProcessingPosId(null);
    }
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await fetchServerEarnData().catch(() => {});
    setTimeout(() => setIsRefreshing(false), 450);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-2xl bg-[#0d1117] border border-[#222c3c] rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 pt-5 pb-4 border-b border-[#1c2430] flex items-center justify-between shrink-0 bg-[#111722]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white tracking-tight">
                {isId ? 'Bunga & Earn Vault' : 'Yield & Earn Vault'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isId
                  ? 'Staking global BNB, SOL, ETH, USDT, USDC & IDR · Bunga dihitung real-time'
                  : 'Global BNB, SOL, ETH, USDT, USDC & IDR staking · Yield accrued real-time'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleManualRefresh}
              className="w-9 h-9 rounded-xl bg-[#161e2b] hover:bg-[#1e293b] border border-[#253145] text-slate-300 flex items-center justify-center transition-colors"
              title={isId ? 'Sinkronkan Data APY Terbaru' : 'Sync Latest APY Data'}
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#00f0ff]' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-[#161e2b] hover:bg-[#1e293b] border border-[#253145] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Global Earn Disabled Notice */}
          {!earnConfig.enabled && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                {isId
                  ? 'Program Bunga & Earn sedang dalam penyesuaian Admin. Posisi aktif tetap dapat dipantau.'
                  : 'Yield & Earn program is temporarily paused by Admin. Active positions can still be monitored.'}
              </span>
            </div>
          )}

          {/* Summary Metrics Row */}
          <div className="bg-[#131924] border border-[#1f2938] rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <div className="text-[11px] text-slate-400 font-medium">
                {isId ? 'Total Nilai Staking Anda' : 'Total Staked Value'}
              </div>
              <div className="text-lg font-black text-white font-mono mt-0.5">
                {formatCurrency(summaryStats.totalStakedUsd)}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                ≈ ${summaryStats.totalStakedUsd.toFixed(2)} USD
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 font-medium">
                {isId ? 'Bunga Belum Diklaim' : 'Unclaimed Yield'}
              </div>
              <div className="text-lg font-black text-emerald-400 font-mono mt-0.5">
                +{formatCurrency(summaryStats.totalPendingRewardUsd)}
              </div>
              <div className="text-[11px] text-emerald-500/80 font-mono">
                {isId ? 'Mengalir per detik' : 'Streaming per second'}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 flex sm:flex-col justify-between sm:justify-center border-t sm:border-t-0 sm:border-l border-[#1f2938] pt-3 sm:pt-0 sm:pl-4">
              <div className="text-[11px] text-slate-400 font-medium">
                {isId ? 'Posisi Aktif' : 'Active Positions'}
              </div>
              <div className="text-base font-extrabold text-[#00f0ff] font-mono">
                {summaryStats.activeCount} {isId ? 'Kontrak' : 'Contracts'}
              </div>
            </div>
          </div>

          {/* Segmented View Tabs */}
          <div className="grid grid-cols-2 gap-1.5 bg-[#121822] p-1 rounded-2xl border border-[#1f2938]">
            <button
              type="button"
              onClick={() => setViewTab('pools')}
              className={`py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 sm:gap-2 ${
                viewTab === 'pools'
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isId ? (
                  <>
                    <span className="sm:hidden">Pool (6 Aset)</span>
                    <span className="hidden sm:inline">Pool Staking (6 Aset)</span>
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">Pools (6)</span>
                    <span className="hidden sm:inline">Staking Pools (6 Assets)</span>
                  </>
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setViewTab('positions')}
              className={`py-2.5 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 sm:gap-2 ${
                viewTab === 'positions'
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>{isId ? `Posisi Saya (${userPositions.length})` : `My Positions (${userPositions.length})`}</span>
            </button>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {viewTab === 'pools' && (
            <div className="space-y-4">
              {/* 6-Asset Grid Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {EARN_SUPPORTED_ASSETS.map((sym) => {
                  const pool = earnConfig.pools[sym];
                  const isSelected = selectedSymbol === sym;
                  const balInfo = getEarnAvailableBalance(sym);
                  const maxApy = getEffectivePoolApy(pool, 90);
                  const accent = ASSET_ACCENTS[sym];

                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => handleSelectPool(sym)}
                      className={`p-3 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                        isSelected
                          ? 'bg-[#172233] border-[#00f0ff] ring-1 ring-[#00f0ff]/40'
                          : 'bg-[#121822] border-[#1f2938] hover:border-[#2e3d54]'
                      } ${!pool.enabled ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {sym === 'IDR' ? (
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-600 to-rose-700 border border-white/25 flex items-center justify-center text-[11px] font-black text-white shrink-0">
                              Rp
                            </div>
                          ) : (
                            <CryptoIcon symbol={sym} size={28} />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">{sym}</div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {pool.enabled ? (isId ? 'Aktif' : 'Active') : (isId ? 'Nonaktif' : 'Inactive')}
                            </div>
                          </div>
                        </div>
                        <div className={`text-right shrink-0`}>
                          <div className={`text-xs font-black font-mono ${accent.text}`}>
                            {pool.apyPercent}%
                          </div>
                          <div className="text-[9px] text-slate-500 font-mono">
                            {isId ? 's/d' : 'up to'} {maxApy}%
                          </div>
                        </div>
                      </div>

                      <div className="pt-1.5 border-t border-[#1e2736] flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>{isId ? 'Saldo:' : 'Balance:'}</span>
                        <span className="text-slate-200 font-semibold truncate ml-1">
                          {sym === 'IDR'
                            ? `Rp ${Math.round(balInfo.totalAvailable).toLocaleString('id-ID')}`
                            : `${balInfo.totalAvailable.toFixed(balInfo.totalAvailable > 0 && balInfo.totalAvailable < 1 ? 4 : 2)}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Pool Staking Form */}
              {selectedPool && (
                <form
                  onSubmit={handleStakeSubmit}
                  className="bg-[#131924] border border-[#212b3b] rounded-2xl p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1f2836] pb-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">{selectedPool.name}</h3>
                      <p className="text-[11px] text-slate-400">
                        {selectedPool.networkLabel} · Min stake {formatEarnAssetAmount(selectedPool.minStake, selectedSymbol)}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">{isId ? 'APY Efektif' : 'Effective APY'}</div>
                      <div className="text-lg font-black text-emerald-400 font-mono">{effectiveApy}% APY</div>
                    </div>
                  </div>

                  {/* Duration Selector */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300">
                      {isId ? 'Pilih Tenor Staking' : 'Select Staking Term'}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([0, 30, 90] as const).map((days) => {
                        const isDisabled = days === 0 && !selectedPool.flexibleEnabled;
                        const planApy = getEffectivePoolApy(selectedPool, days);
                        const active = lockDays === days;
                        return (
                          <button
                            key={days}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => setLockDays(days)}
                            className={`p-2.5 rounded-xl border text-left transition-all ${
                              active
                                ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white'
                                : 'bg-[#0d121a] border-[#1f2938] text-slate-400 hover:text-white'
                            } disabled:opacity-40`}
                          >
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span>
                                {days === 0
                                  ? isId ? 'Fleksibel' : 'Flexible'
                                  : isId ? `${days} Hari` : `${days} Days`}
                              </span>
                              {days === 0 ? (
                                <Unlock className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Lock className="w-3 h-3 text-amber-400" />
                              )}
                            </div>
                            <div className="text-xs font-black font-mono text-emerald-400 mt-1">
                              {planApy}% APY
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Amount Input */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-300">
                        {isId ? `Jumlah Stake (${selectedSymbol})` : `Stake Amount (${selectedSymbol})`}
                      </span>
                      <span className="text-slate-400 font-mono">
                        {isId ? 'Tersedia:' : 'Available:'}{' '}
                        <strong className="text-white">{formatEarnAssetAmount(selectedBalanceInfo.totalAvailable, selectedSymbol)}</strong>
                      </span>
                    </div>

                    <div className="relative flex items-center">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={stakeAmountInput}
                        onChange={(e) => {
                          setStakeAmountInput(e.target.value);
                          setErrorMessage(null);
                        }}
                        placeholder={`Min. ${selectedPool.minStake}`}
                        className="w-full bg-[#0b1017] border border-[#243042] focus:border-[#00f0ff] rounded-xl py-3 pl-3.5 pr-20 text-sm font-bold font-mono text-white placeholder-slate-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuickPercentage(100)}
                        className="absolute right-2 px-2.5 py-1.5 rounded-lg bg-[#1c2636] hover:bg-[#26344a] text-[#00f0ff] text-[11px] font-extrabold transition-colors"
                      >
                        MAX
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {[25, 50, 75, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => handleQuickPercentage(pct)}
                            className="px-2.5 py-1 rounded-lg bg-[#0d121a] hover:bg-[#1a2332] border border-[#1f2938] text-[11px] font-bold text-slate-300 transition-colors"
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                      {selectedBalanceInfo.totalAvailable < selectedPool.minStake && onOpenDeposit && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenDeposit();
                          }}
                          className="text-[11px] font-bold text-[#00f0ff] hover:underline flex items-center gap-1"
                        >
                          <span>{isId ? `Isi Saldo ${selectedSymbol}` : `Top Up ${selectedSymbol}`}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Yield Estimator & Dev Receiver Wallet Info */}
                  <div className="bg-[#0b1017] border border-[#1d2736] rounded-xl p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">
                        {isId ? 'Estimasi Bunga / Bulan:' : 'Est. Monthly Yield:'}
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        +{formatEarnAssetAmount(estimatedMonthlyReward, selectedSymbol)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">
                        {isId ? 'Estimasi Bunga / Tahun:' : 'Est. Yearly Yield:'}
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        +{formatEarnAssetAmount(estimatedYearlyReward, selectedSymbol)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#1b2330] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 min-w-0">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
                        <span className="truncate">
                          {isId ? 'Dompet Staking Vault' : 'Vault Staking Wallet'} ({selectedSymbol === 'SOL' ? 'Solana' : selectedSymbol === 'IDR' ? 'IDR Vault' : 'EVM'}):
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyWallet(targetDevWallet)}
                        className="flex items-center gap-1 text-[11px] font-mono text-slate-200 hover:text-[#00f0ff] shrink-0"
                        title={targetDevWallet}
                      >
                        <span>
                          {targetDevWallet.slice(0, 6)}...{targetDevWallet.slice(-4)}
                        </span>
                        {copiedWallet === targetDevWallet ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || !earnConfig.enabled || !selectedPool.enabled}
                    className="w-full py-3.5 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-sm shadow-lg shadow-[#00f0ff]/15 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>{isId ? 'Memproses Staking...' : 'Processing Stake...'}</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {isId
                            ? `Mulai Stake ${selectedSymbol} (${effectiveApy}% APY)`
                            : `Stake ${selectedSymbol} (${effectiveApy}% APY)`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}

          {viewTab === 'positions' && (
            <div className="space-y-3">
              {userPositions.length === 0 ? (
                <div className="bg-[#131924] border border-[#1f2938] rounded-2xl p-8 text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-[#1a2232] flex items-center justify-center text-slate-400">
                    <Coins className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-white">
                      {isId ? 'Belum Ada Posisi Staking' : 'No Staking Positions Yet'}
                    </div>
                    <p className="text-xs text-slate-400">
                      {isId
                        ? 'Pilih aset BNB, SOL, ETH, USDT, USDC, atau IDR pada tab Pool Staking untuk mulai menghasilkan bunga pasif.'
                        : 'Select BNB, SOL, ETH, USDT, USDC, or IDR on the Staking Pools tab to start earning passive yield.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewTab('pools')}
                    className="px-4 py-2 rounded-xl bg-[#00f0ff] text-black text-xs font-extrabold hover:bg-[#00d8e6] transition-colors"
                  >
                    {isId ? 'Lihat Pool Staking' : 'Browse Staking Pools'}
                  </button>
                </div>
              ) : (
                userPositions.map((pos) => {
                  const isActive = pos.status === 'active';
                  const pendingReward = isActive ? calculateAccruedEarnReward(pos, nowTick) : 0;
                  const isLockedPlan = pos.lockDays > 0 && nowTick < pos.unlockAt;
                  const daysRemaining = isLockedPlan ? Math.max(1, Math.ceil((pos.unlockAt - nowTick) / 86400000)) : 0;
                  const busy = processingPosId === pos.id;

                  return (
                    <div
                      key={pos.id}
                      className={`bg-[#131924] border rounded-2xl p-4 space-y-3 ${
                        isActive ? 'border-[#233044]' : 'border-[#1a2230] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {pos.symbol === 'IDR' ? (
                            <div className="w-8 h-8 rounded-full bg-rose-600 flex items-center justify-center text-xs font-black text-white shrink-0">
                              Rp
                            </div>
                          ) : (
                            <CryptoIcon symbol={pos.symbol} size={32} />
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-white flex items-center gap-2">
                              <span>{formatEarnAssetAmount(pos.amount, pos.symbol)}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                              <span className="whitespace-nowrap">{pos.apyPercent}% APY</span>
                              <span className="text-slate-600">·</span>
                              <span className="whitespace-nowrap">
                                {pos.lockDays === 0
                                  ? isId ? 'Fleksibel' : 'Flexible'
                                  : isId ? `Kunci ${pos.lockDays} Hari` : `${pos.lockDays}-Day Lock`}
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className={`whitespace-nowrap ${pos.settlementType === 'onchain' ? 'text-emerald-400' : 'text-slate-400'}`}>
                                {pos.settlementType === 'onchain'
                                  ? isId ? 'On-Chain Terverifikasi' : 'Verified On-Chain'
                                  : 'Vault Ledger'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className={`text-xs font-extrabold ${isActive ? 'text-emerald-400' : 'text-slate-400'}`}>
                            {isActive ? (isId ? 'Aktif' : 'Active') : (isId ? 'Selesai' : 'Completed')}
                          </div>
                          {isActive && (
                            <div className="text-[11px] font-mono text-emerald-300">
                              +{formatEarnAssetAmount(pendingReward, pos.symbol)}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#0c1118] rounded-xl p-2.5 border border-[#1a2230]">
                        <div>
                          <span className="text-slate-500">{isId ? 'Total Sudah Diklaim:' : 'Total Claimed:'}</span>
                          <div className="font-mono font-bold text-slate-200 mt-0.5">
                            {formatEarnAssetAmount(pos.claimedReward || 0, pos.symbol)}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-500">{isId ? 'Dompet Staking:' : 'Vault Address:'}</span>
                          <div className="font-mono text-slate-300 mt-0.5 flex items-center justify-end gap-1">
                            <span>
                              {pos.devWalletAddress
                                ? `${pos.devWalletAddress.slice(0, 6)}...${pos.devWalletAddress.slice(-4)}`
                                : '-'}
                            </span>
                            {pos.explorerUrl && (
                              <a
                                href={pos.explorerUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#00f0ff] hover:underline"
                                title={isId ? 'Lihat Transaksi On-Chain' : 'View On-Chain Transaction'}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {isActive && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busy || pendingReward <= 0}
                            onClick={() => handleClaim(pos)}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold transition-all disabled:opacity-40"
                          >
                            {busy ? (isId ? 'Memproses...' : 'Processing...') : (isId ? 'Klaim Bunga' : 'Claim Yield')}
                          </button>
                          <button
                            type="button"
                            disabled={busy || isLockedPlan}
                            onClick={() => handleUnstake(pos)}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-[#1a2232] hover:bg-[#243046] border border-[#2c3a54] text-white text-xs font-extrabold transition-all disabled:opacity-40"
                          >
                            {isLockedPlan
                              ? isId ? `Terkunci (${daysRemaining}H lagi)` : `Locked (${daysRemaining}d left)`
                              : isId ? 'Unstake & Tarik' : 'Unstake & Withdraw'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
