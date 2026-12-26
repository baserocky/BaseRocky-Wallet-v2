import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  X,
  Gift,
  Zap,
  CheckCircle2,
  History,
  Wallet,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { ReferralRewardRecord } from '../types';
import { useAppLanguage } from '../hooks/useAppLanguage';
import { useWallet } from '../context/WalletContext';
import {
  ReferralIdrSummary,
  REFERRAL_IDR_UPDATED_EVENT,
  fetchReferralIdrSummary,
  formatIdrShort,
  requestReferralIdrWithdraw
} from '../services/referralIdrService';
import {
  resolveOffChainIdrRawAddressVariants,
  setOffChainIdrBalance
} from '../services/offChainIdrService';

interface ReferralHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  rewards: ReferralRewardRecord[];
  totalEarnedUsd: number;
  initialSummary?: ReferralIdrSummary | null;
  onSummaryUpdated?: (summary: ReferralIdrSummary) => void;
}

type HistoryFilter = 'all' | 'idr_invite_commission' | 'idr_withdraw' | 'invite_bonus' | 'trade_rebate' | 'bind_bonus';

export const ReferralHistoryModal: React.FC<ReferralHistoryModalProps> = ({
  isOpen,
  onClose,
  rewards,
  totalEarnedUsd,
  initialSummary,
  onSummaryUpdated
}) => {
  const { isId } = useAppLanguage();
  const { activeAccount, referralProfile, showToast } = useWallet();

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [summary, setSummary] = useState<ReferralIdrSummary | null>(initialSummary || null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [withdrawInput, setWithdrawInput] = useState('');
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [withdrawMsg, setWithdrawMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const walletAddress = activeAccount?.address || '';
  const referralCode = referralProfile?.referralCode || '';

  const refreshSummary = useCallback(async () => {
    if (!walletAddress) return;
    setIsLoadingSummary(true);
    try {
      const next = await fetchReferralIdrSummary(walletAddress, referralCode);
      if (next) {
        setSummary(next);
        onSummaryUpdated?.(next);
        if (next.availableIdr > 0 && !withdrawInput) {
          setWithdrawInput(String(next.availableIdr));
        }
      }
    } finally {
      setIsLoadingSummary(false);
    }
  }, [walletAddress, referralCode, onSummaryUpdated, withdrawInput]);

  useEffect(() => {
    if (!isOpen) return;
    setWithdrawMsg(null);
    refreshSummary();
    const handler = () => refreshSummary();
    window.addEventListener(REFERRAL_IDR_UPDATED_EVENT, handler);
    return () => window.removeEventListener(REFERRAL_IDR_UPDATED_EVENT, handler);
  }, [isOpen, refreshSummary]);

  useEffect(() => {
    if (initialSummary) {
      setSummary(initialSummary);
    }
  }, [initialSummary]);

  const combinedRewards = useMemo<ReferralRewardRecord[]>(() => {
    const idrRecords: ReferralRewardRecord[] = (summary?.history || []).map((rec) => ({
      id: rec.id,
      type: rec.type === 'commission' ? 'idr_invite_commission' : 'idr_withdraw',
      title:
        rec.type === 'commission'
          ? rec.note || (isId ? 'Komisi Undang Teman (IDR)' : 'Friend Invite Commission (IDR)')
          : rec.note || (isId ? 'Tarik Komisi ke Dompet IDR' : 'Withdraw Commission to IDR Wallet'),
      amountUsd: 0,
      amountIdr: rec.amountIdr,
      tokenAmount: String(rec.amountIdr),
      tokenSymbol: 'IDR',
      timestamp: rec.createdAt,
      fromUser: rec.fromAddress
        ? `${rec.fromAddress.slice(0, 6)}...${rec.fromAddress.slice(-4)}`
        : rec.referralCode,
      status: rec.status
    }));

    return [...idrRecords, ...(rewards || [])].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  }, [summary?.history, rewards, isId]);

  const filteredRewards = useMemo(() => {
    if (filter === 'all') return combinedRewards;
    return combinedRewards.filter((r) => r.type === filter);
  }, [combinedRewards, filter]);

  if (!isOpen) return null;

  const cfg = summary?.config;
  const availableIdr = summary?.availableIdr ?? 0;
  const invitedCount = summary?.invitedCount ?? 0;
  const userDepositTotalIdr = summary?.userDepositTotalIdr ?? 0;

  const minWithdrawIdr = cfg?.minWithdrawIdr ?? 50000;
  const minInvites = cfg?.minInvitesToWithdraw ?? 1;
  const minDeposit = cfg?.minDepositRequiredIdr ?? 0;
  const parsedAmount = Math.round(Number(withdrawInput.replace(/[^\d]/g, '')) || 0);

  const checkInvitesOk = invitedCount >= minInvites;
  const checkMinBalOk = availableIdr >= minWithdrawIdr;
  const checkDepositOk = minDeposit <= 0 || userDepositTotalIdr >= minDeposit;
  const checkEnabled = cfg ? cfg.enabled : true;

  const handleWithdraw = async () => {
    if (!walletAddress) {
      setWithdrawMsg({ type: 'error', text: isId ? 'Hubungkan dompet Anda terlebih dahulu.' : 'Connect your wallet first.' });
      return;
    }
    if (parsedAmount <= 0) {
      setWithdrawMsg({ type: 'error', text: isId ? 'Masukkan nominal IDR yang valid.' : 'Enter a valid IDR amount.' });
      return;
    }
    setIsWithdrawing(true);
    setWithdrawMsg(null);
    try {
      const variants = resolveOffChainIdrRawAddressVariants(walletAddress);
      const res = await requestReferralIdrWithdraw(walletAddress, parsedAmount, variants);
      if (!res.success) {
        setWithdrawMsg({ type: 'error', text: res.error || (isId ? 'Gagal menarik komisi.' : 'Withdrawal failed.') });
        return;
      }

      if (res.summary) {
        setSummary(res.summary);
        onSummaryUpdated?.(res.summary);
      }

      if (typeof res.newOffChainIdrBalance === 'number') {
        setOffChainIdrBalance({
          address: walletAddress,
          extraVariants: variants,
          balance: res.newOffChainIdrBalance,
          updatedAt: res.updatedAt || Date.now(),
          lastSource: 'referral_commission'
        });
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      }

      const msgText =
        res.message ||
        (res.status === 'pending'
          ? isId
            ? `Permintaan tarik ${formatIdrShort(parsedAmount)} menunggu persetujuan admin.`
            : `Withdrawal request for ${formatIdrShort(parsedAmount)} is pending admin approval.`
          : isId
          ? `${formatIdrShort(parsedAmount)} berhasil masuk ke Saldo IDR dompet!`
          : `${formatIdrShort(parsedAmount)} credited to your IDR wallet balance!`);

      setWithdrawMsg({ type: 'success', text: msgText });
      setWithdrawInput('');
      showToast({
        type: 'success',
        title: res.status === 'pending'
          ? (isId ? 'Permintaan Tarik Dikirim' : 'Withdrawal Submitted')
          : (isId ? 'Komisi IDR Cair ke Dompet!' : 'IDR Commission Withdrawn!'),
        message: msgText
      });
    } finally {
      setIsWithdrawing(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          className="relative w-full max-w-md rounded-3xl bg-[#0d111b] border border-gray-800 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 border-b border-gray-800/80 bg-gray-900/60 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
                <History className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{isId ? 'Riwayat Hadiah' : 'Rewards History'}</h3>
                <p className="text-[11px] text-gray-400">
                  {isId ? 'Komisi referral IDR, bonus & rabat trading' : 'IDR referral commission, bonuses & rebates'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={refreshSummary}
                className="p-1.5 rounded-full text-gray-400 hover:text-cyan-400 hover:bg-gray-800 transition-colors"
                aria-label="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingSummary ? 'animate-spin text-cyan-400' : ''}`} />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {/* IDR Commission & Withdraw Panel */}
            <div className="p-4 bg-gradient-to-br from-[#0f242c] via-[#0d1522] to-[#111524] border-b border-gray-800/80 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>{isId ? 'Komisi Referral IDR Tersedia' : 'Available IDR Referral Commission'}</span>
                  </span>
                  <div className="text-2xl font-black font-mono text-white mt-0.5">
                    {formatIdrShort(availableIdr)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                    {isId ? 'Total:' : 'Total:'} {formatIdrShort(summary?.totalEarnedIdr ?? 0)} •{' '}
                    {isId ? 'Ditarik:' : 'Withdrawn:'} {formatIdrShort(summary?.totalWithdrawnIdr ?? 0)}
                    {(summary?.pendingWithdrawIdr || 0) > 0
                      ? ` • ${isId ? 'Pending:' : 'Pending:'} ${formatIdrShort(summary!.pendingWithdrawIdr)}`
                      : ''}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-gray-400 block">{isId ? 'Reward USDT' : 'USDT Rewards'}</span>
                  <span className="text-xs font-mono font-bold text-cyan-300">+{totalEarnedUsd.toFixed(2)}</span>
                </div>
              </div>

              {/* Admin-defined withdrawal requirements checklist */}
              <div className="p-2.5 rounded-2xl bg-black/40 border border-gray-800 space-y-1.5 text-[11px]">
                <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wide">
                  {isId ? 'Syarat Tarik ke Dompet IDR (Diatur Admin)' : 'IDR Withdrawal Requirements (Admin)'}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    {checkInvitesOk ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span>{isId ? `Min. undang ${minInvites} teman` : `Min. ${minInvites} invited friends`}</span>
                  </span>
                  <span className={`font-mono font-bold ${checkInvitesOk ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {invitedCount}/{minInvites}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    {checkMinBalOk ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span>{isId ? `Min. saldo komisi ${formatIdrShort(minWithdrawIdr)}` : `Min. commission ${formatIdrShort(minWithdrawIdr)}`}</span>
                  </span>
                  <span className={`font-mono font-bold ${checkMinBalOk ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {formatIdrShort(availableIdr)}
                  </span>
                </div>

                {minDeposit > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      {checkDepositOk ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                      <span>{isId ? `Min. deposit dompet ${formatIdrShort(minDeposit)}` : `Min. deposit ${formatIdrShort(minDeposit)}`}</span>
                    </span>
                    <span className={`font-mono font-bold ${checkDepositOk ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {formatIdrShort(userDepositTotalIdr)}
                    </span>
                  </div>
                )}

                {cfg?.requireAdminApproval && (
                  <div className="text-[10px] text-amber-300 flex items-center gap-1 pt-0.5">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>{isId ? 'Pencairan diverifikasi & disetujui admin.' : 'Payouts require admin approval.'}</span>
                  </div>
                )}

                {cfg?.termsNote && (
                  <div className="text-[10px] text-slate-400 pt-1 border-t border-gray-800/80 leading-relaxed">
                    {cfg.termsNote}
                  </div>
                )}
              </div>

              {/* Withdraw input & button */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 relative">
                    <span className="text-[11px] font-bold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={withdrawInput}
                      onChange={(e) => {
                        setWithdrawInput(e.target.value.replace(/[^\d]/g, ''));
                        setWithdrawMsg(null);
                      }}
                      placeholder={String(minWithdrawIdr)}
                      className="w-full pl-9 pr-14 py-2.5 rounded-xl bg-black/60 border border-gray-700 focus:border-emerald-400 text-sm font-mono font-bold text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setWithdrawInput(String(availableIdr))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold hover:bg-emerald-500/30"
                    >
                      MAX
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isWithdrawing || !checkEnabled || !summary?.canWithdraw}
                    onClick={handleWithdraw}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed text-black font-black text-xs shrink-0 transition-all active:scale-95"
                  >
                    {isWithdrawing
                      ? '...'
                      : isId
                      ? 'Tarik IDR'
                      : 'Withdraw'}
                  </button>
                </div>

                {withdrawMsg && (
                  <div
                    className={`text-[11px] font-medium px-2.5 py-1.5 rounded-xl border ${
                      withdrawMsg.type === 'success'
                        ? 'bg-emerald-950/50 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-950/50 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    {withdrawMsg.text}
                  </div>
                )}
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800/60 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: `${isId ? 'Semua' : 'All'} (${combinedRewards.length})` },
                  { id: 'idr_invite_commission', label: isId ? 'Komisi IDR' : 'IDR Commission' },
                  { id: 'idr_withdraw', label: isId ? 'Tarik IDR' : 'IDR Withdraw' },
                  { id: 'invite_bonus', label: isId ? 'Undangan' : 'Invites' },
                  { id: 'trade_rebate', label: isId ? 'Rabat Swap' : 'Swap Rebates' },
                  { id: 'bind_bonus', label: isId ? 'Bonus Sambutan' : 'Welcome Bonus' }
                ] as { id: HistoryFilter; label: string }[]
              ).map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setFilter(pill.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                    filter === pill.id
                      ? 'bg-cyan-500 text-black font-bold'
                      : 'bg-gray-800/80 text-gray-400 hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Records List */}
            <div className="p-4 space-y-2.5">
              {filteredRewards.length === 0 ? (
                <div className="py-10 text-center text-gray-500 text-sm">
                  {isId ? 'Tidak ada catatan hadiah pada filter ini.' : 'No reward records found under this filter.'}
                </div>
              ) : (
                filteredRewards.map((record) => {
                  const isIdrCom = record.type === 'idr_invite_commission';
                  const isIdrWd = record.type === 'idr_withdraw';
                  const isNegative = isIdrWd && record.status !== 'rejected';
                  return (
                    <div
                      key={record.id}
                      className="p-3 rounded-2xl bg-gray-900/60 border border-gray-800 flex items-center justify-between gap-2 hover:border-gray-700 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isIdrCom
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : isIdrWd
                              ? 'bg-amber-500/15 text-amber-300'
                              : record.type === 'trade_rebate'
                              ? 'bg-blue-500/10 text-blue-400'
                              : record.type === 'bind_bonus'
                              ? 'bg-purple-500/10 text-purple-400'
                              : 'bg-cyan-500/10 text-cyan-400'
                          }`}
                        >
                          {isIdrCom ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : isIdrWd ? (
                            <ArrowUpRight className="w-4 h-4" />
                          ) : record.type === 'trade_rebate' ? (
                            <Zap className="w-4 h-4" />
                          ) : (
                            <Gift className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{record.title}</div>
                          <div className="text-[10px] text-gray-400 flex items-center gap-2 mt-0.5 flex-wrap">
                            <span>
                              {new Date(record.timestamp).toLocaleDateString(isId ? 'id-ID' : 'en-US')}{' '}
                              {new Date(record.timestamp).toLocaleTimeString(isId ? 'id-ID' : 'en-US', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                            {record.fromUser && (
                              <span className="font-mono text-cyan-400">
                                {isId ? 'dari' : 'via'} {record.fromUser}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`text-xs font-mono font-bold ${
                            isIdrWd
                              ? record.status === 'rejected'
                                ? 'text-slate-400 line-through'
                                : 'text-amber-300'
                              : 'text-emerald-400'
                          }`}
                        >
                          {isIdrCom || isIdrWd
                            ? `${isNegative ? '-' : '+'}${formatIdrShort(record.amountIdr || 0)}`
                            : `+${record.amountUsd.toFixed(2)} USDT`}
                        </div>
                        <div
                          className={`text-[9px] uppercase font-bold mt-0.5 ${
                            record.status === 'pending'
                              ? 'text-amber-400'
                              : record.status === 'rejected'
                              ? 'text-rose-400'
                              : 'text-emerald-400/80'
                          }`}
                        >
                          {record.status === 'pending'
                            ? isId ? 'Menunggu ACC' : 'Pending'
                            : record.status === 'rejected'
                            ? isId ? 'Ditolak' : 'Rejected'
                            : record.status === 'completed'
                            ? isId ? 'Masuk Dompet' : 'Completed'
                            : isId ? 'Dikreditkan' : 'Credited'}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="p-3 border-t border-gray-800/80 bg-gray-950/60 text-center text-[11px] text-gray-400 shrink-0">
            {isId ? (
              <>Penarikan komisi IDR masuk ke <span className="text-emerald-400 font-semibold">Saldo Rupiah (IDR)</span> dompet Anda.</>
            ) : (
              <>IDR commission withdrawals are credited to your <span className="text-emerald-400 font-semibold">Rupiah (IDR)</span> wallet balance.</>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
