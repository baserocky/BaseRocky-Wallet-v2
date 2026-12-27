import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Copy,
  Check,
  Share2,
  Gift,
  Zap,
  History,
  Edit2,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Users,
  Percent,
  CheckCircle2,
  ArrowRight,
  HelpCircle,
  CreditCard,
  Wallet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useWallet } from '../context/WalletContext';
import { ReferralPosterModal } from './ReferralPosterModal';
import { buildPublicShareUrl } from '../services/shareUrl';
import { ReferralHistoryModal } from './ReferralHistoryModal';
import {
  DEFAULT_REFERRAL_IDR_CONFIG,
  ReferralIdrSummary,
  REFERRAL_IDR_UPDATED_EVENT,
  capturePendingRefCodeFromUrl,
  claimReferralInviteOnServer,
  clearPendingRefCode,
  fetchReferralIdrSummary,
  formatIdrShort,
  readCachedReferralIdrConfig,
  registerReferralCodeOnServer
} from '../services/referralIdrService';

interface ReferralCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReferralCenterModal: React.FC<ReferralCenterModalProps> = ({ isOpen, onClose }) => {
  const {
    activeAccount,
    referralProfile,
    referralRewards,
    bindReferrerCode,
    updateReferralCode,
    unlockRebates,
    language,
    settings
  } = useWallet();
  const isId = (language || settings?.language) === 'id';
  const walletAddress = activeAccount?.address || '';

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [inputBindCode, setInputBindCode] = useState('');
  const [bindLoading, setBindLoading] = useState(false);
  const [bindError, setBindError] = useState<string | null>(null);
  const [bindSuccess, setBindSuccess] = useState<string | null>(null);

  // Server-synced IDR Referral Commission state
  const [idrSummary, setIdrSummary] = useState<ReferralIdrSummary | null>(null);

  // Edit personal referral code modal state
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [newCustomCode, setNewCustomCode] = useState(referralProfile?.referralCode || 'ROCKY888');
  const [customCodeError, setCustomCodeError] = useState<string | null>(null);

  // Sub-modals
  const [isPosterOpen, setIsPosterOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isRebateDetailOpen, setIsRebateDetailOpen] = useState(false);

  const currentCode = idrSummary?.referralCode || referralProfile?.referralCode || 'ROCKY888';

  // Reset transient state cleanly when switching wallets so previous wallet's code/errors never leak
  useEffect(() => {
    setIdrSummary(null);
    setBindError(null);
    setBindSuccess(null);
    setInputBindCode('');
    setIsEditingCode(false);
    setCustomCodeError(null);
    setNewCustomCode(referralProfile?.referralCode || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletAddress]);

  const syncIdrSummary = useCallback(async () => {
    if (!walletAddress) return;
    // Fetch authoritative server profile for THIS wallet first (do NOT push stale code from another wallet)
    const data = await fetchReferralIdrSummary(walletAddress);
    if (data) {
      setIdrSummary(data);
      if (data.referralCode) {
        setNewCustomCode(data.referralCode);
        if (referralProfile?.referralCode !== data.referralCode) {
          updateReferralCode(data.referralCode);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletAddress]);

  useEffect(() => {
    if (!isOpen) return;
    syncIdrSummary();
    const pendingRef = capturePendingRefCodeFromUrl();
    if (pendingRef && !referralProfile?.boundReferrerCode && !idrSummary?.boundReferrerCode) {
      setInputBindCode((prev) => prev || pendingRef);
    }
    const handler = () => {
      syncIdrSummary();
      setCachedIdrCfg(readCachedReferralIdrConfig());
    };
    window.addEventListener(REFERRAL_IDR_UPDATED_EVENT, handler);
    return () => window.removeEventListener(REFERRAL_IDR_UPDATED_EVENT, handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, walletAddress]);

  const [cachedIdrCfg, setCachedIdrCfg] = useState(() => readCachedReferralIdrConfig());

  if (!isOpen) return null;

  const inviteUrl = buildPublicShareUrl(`?ref=${encodeURIComponent(currentCode)}`);
  const idrCfg = idrSummary?.config || cachedIdrCfg || DEFAULT_REFERRAL_IDR_CONFIG;
  const commissionPerInviteIdr = idrCfg.commissionPerInviteIdr;
  const displayBoundCode = idrSummary?.boundReferrerCode || referralProfile?.boundReferrerCode;
  const displayInvitedCount = Math.max(idrSummary?.invitedCount || 0, referralProfile?.totalInvitedCount || 0);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(currentCode);
    setCopiedCode(true);
    confetti({ particleCount: 30, spread: 40, origin: { y: 0.7 } });
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    confetti({ particleCount: 35, spread: 50, origin: { y: 0.7 } });
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleBindCode = async () => {
    const clean = inputBindCode.trim().toUpperCase();
    if (!clean) {
      setBindError(isId ? 'Silakan masukkan kode referral teman' : "Please enter your friend's referral code");
      return;
    }
    setBindError(null);
    setBindLoading(true);
    try {
      // 1. Server-side invite claim credits referrer IDR commission (e.g. Rp 10.000 or admin-set amount)
      let serverMsg = '';
      if (walletAddress) {
        const srv = await claimReferralInviteOnServer(walletAddress, clean);
        if (srv.success && srv.commissionIdr && srv.commissionIdr > 0) {
          serverMsg = isId
            ? ` Pengundang menerima komisi ${formatIdrShort(srv.commissionIdr)}!`
            : ` Referrer earned ${formatIdrShort(srv.commissionIdr)}!`;
          clearPendingRefCode();
          syncIdrSummary();
        } else if (srv.alreadyBound) {
          clearPendingRefCode();
        } else if (!srv.success && srv.error) {
          setBindError(srv.error);
          return;
        }
      }

      // 2. Local welcome bonus binding (if not yet bound locally)
      let bonus = 0;
      if (!referralProfile?.boundReferrerCode) {
        bonus = await bindReferrerCode(clean);
      }

      setBindSuccess(
        isId
          ? `Berhasil! +${bonus.toFixed(2)} USDT bonus sambutan aktif.${serverMsg}`
          : `Success! +${bonus.toFixed(2)} USDT welcome bonus credited.${serverMsg}`
      );
      setInputBindCode('');
    } catch (err: any) {
      setBindError(err.message || (isId ? 'Gagal mengikat kode referral' : 'Failed to bind referral code'));
    } finally {
      setBindLoading(false);
    }
  };

  const handleSaveCustomCode = async () => {
    const clean = newCustomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 3) {
      setCustomCodeError(isId ? 'Kode referral minimal 3 karakter.' : 'Referral code must be at least 3 characters.');
      return;
    }
    setCustomCodeError(null);
    if (walletAddress) {
      const reg = await registerReferralCodeOnServer(walletAddress, clean);
      if (!reg.success) {
        setCustomCodeError(reg.error || (isId ? 'Gagal menyimpan kode referral.' : 'Failed to save referral code.'));
        return;
      }
    }
    updateReferralCode(clean);
    setIsEditingCode(false);
    setCustomCodeError(null);
    confetti({ particleCount: 30, spread: 50 });
    syncIdrSummary();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 20 }}
          className="relative w-full max-w-lg rounded-3xl bg-[#090d16] border border-cyan-500/30 shadow-2xl shadow-cyan-500/10 flex flex-col max-h-[92vh] overflow-hidden my-auto"
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between p-4 border-b border-gray-800/80 bg-gray-900/60 sticky top-0 z-20 backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 via-cyan-400 to-blue-600 flex items-center justify-center text-black font-black text-xs shadow-md shadow-cyan-500/20">
                BR
              </div>
              <div>
                <h2 className="text-base font-black text-white tracking-wide flex items-center gap-1.5">
                  {isId ? 'Pusat Referral BaseRocky' : 'BaseRocky Referral Center'}
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-400/30">
                    VIP
                  </span>
                </h2>
                <p className="text-[11px] text-gray-400">
                  {isId ? 'Undang teman & raih rabat langsung hingga 60%' : 'Refer friends & earn up to 60% live rebates'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsHistoryOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-xs font-semibold text-gray-200 flex items-center gap-1.5 transition-colors border border-gray-700"
              >
                <History className="w-3.5 h-3.5 text-cyan-400" />
                <span>{isId ? 'Riwayat hadiah' : 'Rewards history'}</span>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
              </button>

              <button
                onClick={onClose}
                className="p-2 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Main Scrollable Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Top Interactive Banner with Animated Floating Avatars */}
            <div className="relative rounded-3xl p-5 bg-gradient-to-br from-[#0c1a2e] via-[#0f1424] to-[#0a0d18] border border-cyan-500/40 shadow-lg overflow-hidden">
              {/* Background Ambient Lights */}
              <div className="absolute top-0 right-0 w-44 h-44 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-36 h-36 bg-blue-600/15 rounded-full blur-2xl pointer-events-none" />

              {/* Non-overlapping Reward Badges + Center Icon Row */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2 relative">
                {/* Left Reward Badge */}
                <motion.div
                  animate={{ y: [-2, 2, -2] }}
                  transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
                  className="justify-self-end px-2.5 py-1.5 rounded-2xl bg-gray-900/90 border border-emerald-500/40 shadow-lg flex items-center gap-1.5 backdrop-blur-sm max-w-full"
                >
                  <div className="w-4 h-4 shrink-0 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[9px] font-bold">
                    $
                  </div>
                  <div className="min-w-0 leading-tight">
                    <span className="text-[11px] font-black text-emerald-400 block whitespace-nowrap">+{formatIdrShort(commissionPerInviteIdr)}</span>
                    <span className="text-[9px] text-gray-400 block">{isId ? '/ Teman' : '/ Friend'}</span>
                  </div>
                </motion.div>

                {/* Center Mascot Badge */}
                <div className="relative z-10 w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 p-0.5 shadow-xl shadow-cyan-500/30 flex items-center justify-center shrink-0">
                  <div className="w-full h-full bg-gray-950 rounded-[14px] overflow-hidden flex items-center justify-center">
                    <img src="/baserocky.png" alt="BaseRocky" className="w-full h-full object-cover" />
                  </div>
                </div>

                {/* Right Rebate Badge */}
                <motion.div
                  animate={{ y: [2, -2, 2] }}
                  transition={{ repeat: Infinity, duration: 3.5, ease: 'easeInOut' }}
                  className="justify-self-start px-2.5 py-1.5 rounded-2xl bg-gray-900/90 border border-cyan-500/40 shadow-lg flex items-center gap-1.5 backdrop-blur-sm max-w-full"
                >
                  <Zap className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
                  <div className="min-w-0 leading-tight">
                    <span className="text-[11px] font-black text-cyan-300 block whitespace-nowrap">{isId ? 'Rabat 60%' : '60% Rebate'}</span>
                    <span className="text-[9px] text-gray-400 block">Live</span>
                  </div>
                </motion.div>
              </div>

              {/* Banner Headline */}
              <div className="text-center mt-3">
                <h3 className="text-xl font-black text-white tracking-tight">
                  {isId ? (
                    <>Undang Teman & <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">Raih {formatIdrShort(commissionPerInviteIdr)}</span></>
                  ) : (
                    <>Refer Friends & <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">Earn {formatIdrShort(commissionPerInviteIdr)}</span></>
                  )}
                </h3>
                <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                  {isId
                    ? `Dapatkan komisi ${formatIdrShort(commissionPerInviteIdr)} per teman lewat link referral Anda. Tarik langsung ke Saldo IDR dompet dari Riwayat Hadiah.`
                    : `Earn ${formatIdrShort(commissionPerInviteIdr)} per friend via your referral link. Withdraw directly to your IDR wallet balance from Rewards History.`}
                </p>
              </div>

              {/* Stats Counters */}
              <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-gray-800/80 text-center">
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(true)}
                  className="p-2 rounded-xl bg-black/40 border border-emerald-500/30 hover:border-emerald-400/60 transition-colors"
                >
                  <span className="text-[10px] text-gray-400 block font-medium">
                    {isId ? 'Komisi IDR' : 'IDR Commission'}
                  </span>
                  <span className="text-xs font-mono font-black text-emerald-400">
                    {formatIdrShort(idrSummary?.availableIdr ?? 0)}
                  </span>
                </button>
                <div className="p-2 rounded-xl bg-black/40 border border-gray-800">
                  <span className="text-[10px] text-gray-400 block font-medium">
                    {isId ? 'Teman Diundang' : 'Invited Friends'}
                  </span>
                  <span className="text-sm font-black text-white">
                    {displayInvitedCount}
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-black/40 border border-gray-800">
                  <span className="text-[10px] text-gray-400 block font-medium">
                    {isId ? 'Tingkat Rabat' : 'Rebate Tier'}
                  </span>
                  <span className="text-sm font-black text-emerald-400">
                    {referralProfile?.swapRebateRate || 60}% {isId ? 'Maks' : 'Max'}
                  </span>
                </div>
              </div>
            </div>

            {/* "Your Referral Code" Card */}
            <div className="p-4 rounded-2xl bg-gray-900/80 border border-gray-800 hover:border-gray-700 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-300">
                  {isId ? 'Kode referral Anda' : 'Your referral code'}
                </span>
                <button
                  onClick={() => setIsEditingCode(true)}
                  className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-medium transition-colors"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>{isId ? 'Ubah Kode' : 'Customize'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-black/50 border border-gray-800 gap-3">
                <div className="font-mono text-lg font-black text-cyan-300 tracking-wider">
                  {currentCode}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyCode}
                    className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-bold text-gray-200 flex items-center gap-1.5 transition-colors border border-gray-700"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? (isId ? 'Disalin' : 'Copied') : (isId ? 'Salin Kode' : 'Copy Code')}</span>
                  </button>
                  <button
                    onClick={handleCopyLink}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-xs font-bold text-black flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? (isId ? 'Disalin' : 'Copied') : (isId ? 'Salin Tautan' : 'Copy Link')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* "Invited by a friend?" Binding Section */}
            <div className="p-4 rounded-2xl bg-gray-900/80 border border-gray-800">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-semibold text-gray-200">
                    {isId ? 'Diundang oleh teman?' : 'Invited by a friend?'}
                  </span>
                </div>
                <span className="text-[11px] text-emerald-400 font-semibold">
                  {isId ? '+5 USDT Bonus Sambutan Instan' : '+5 USDT Instant Welcome Bonus'}
                </span>
              </div>

              {displayBoundCode ? (
                <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        {isId ? 'Terhubung dengan pengundang:' : 'Bound to referrer:'}{' '}
                        <span className="text-emerald-300 font-mono">{displayBoundCode}</span>
                      </div>
                      <div className="text-[10px] text-emerald-400/80">
                        {isId ? 'Kode referral telah diverifikasi & komisi pengundang dicatat' : 'Referral code verified & referrer commission recorded'}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    {isId ? 'Aktif' : 'Active'}
                  </span>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={inputBindCode}
                      onChange={e => {
                        setInputBindCode(e.target.value.toUpperCase());
                        setBindError(null);
                        setBindSuccess(null);
                      }}
                      placeholder={isId ? 'Masukkan kode referral teman (mis. ROCKY888)' : "Enter friend's referral code (e.g. ROCKY888)"}
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/60 border border-gray-800 text-white placeholder-gray-500 text-xs font-mono focus:outline-none focus:border-cyan-500 transition-colors uppercase"
                    />
                    <button
                      onClick={handleBindCode}
                      disabled={bindLoading || !inputBindCode.trim()}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 transition-all shadow-md shadow-cyan-500/10 shrink-0"
                    >
                      {bindLoading ? (
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>{isId ? 'Kaitkan & Klaim' : 'Bind & Claim'}</span>
                    </button>
                  </div>

                  {bindError && (
                    <div className="mt-2 text-[11px] text-red-400 font-medium">
                      {bindError}
                    </div>
                  )}

                  {bindSuccess && (
                    <div className="mt-2 text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{bindSuccess}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* "Referral promotions" Feature Cards (Bitget-style cards) */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-gray-300 uppercase tracking-wider px-1">
                {isId ? 'Promo referral' : 'Referral promotions'}
              </div>

              {/* Promo Card 1: Card & Activity Rebate */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-gray-900/90 to-gray-900/60 border border-gray-800 hover:border-cyan-500/30 transition-all flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-blue-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                      {isId ? 'Komisi Referral IDR' : 'IDR Referral Commission'}
                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold">
                        +{formatIdrShort(commissionPerInviteIdr)}
                      </span>
                    </h4>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {isId ? (
                        <>Dapatkan <span className="text-emerald-400 font-bold">{formatIdrShort(commissionPerInviteIdr)}</span> per teman & tarik ke Saldo IDR (min. {formatIdrShort(idrCfg.minWithdrawIdr)})</>
                      ) : (
                        <>Earn <span className="text-emerald-400 font-bold">{formatIdrShort(commissionPerInviteIdr)}</span> per friend & withdraw to IDR Wallet (min. {formatIdrShort(idrCfg.minWithdrawIdr)})</>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsHistoryOpen(true)}
                  className="p-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 transition-colors"
                  title={isId ? 'Tarik Komisi IDR' : 'Withdraw IDR Commission'}
                >
                  <Wallet className="w-4 h-4" />
                </button>
              </div>

              {/* Promo Card 2: Trading Rebate */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-gray-900/90 to-gray-900/60 border border-gray-800 hover:border-cyan-500/30 transition-all flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shrink-0">
                    <Percent className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                      {isId ? 'Rabat trading' : 'Trading rebate'}
                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-cyan-500/20 text-cyan-300 font-semibold">
                        {isId ? 'Hingga 60%' : 'Up to 60%'}
                      </span>
                    </h4>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {isId ? 'Dapatkan cashback langsung pada setiap swap dan trade' : 'Get instant live cashback on every swap and trade'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsRebateDetailOpen(true)}
                  className="p-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Actions */}
          <div className="p-4 border-t border-gray-800/80 bg-gray-900/90 flex items-center gap-3 sticky bottom-0 z-20 backdrop-blur-md">
            <button
              onClick={() => setIsRebateDetailOpen(true)}
              className="flex-1 py-3 px-4 rounded-2xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <Zap className="w-4 h-4 text-cyan-400" />
              <span>{isId ? 'Buka Rabat Trading' : 'Unlock Trading Rebates'}</span>
            </button>
            <button
              onClick={() => setIsPosterOpen(true)}
              className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-black text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-cyan-500/25"
            >
              <Share2 className="w-4 h-4 text-black" />
              <span>{isId ? 'Undang Teman' : 'Invite Friends'}</span>
            </button>
          </div>

          {/* Modal to customize referral code */}
          {isEditingCode && (
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-30 flex items-center justify-center p-4">
              <div className="w-full max-w-xs bg-gray-900 border border-gray-700 rounded-2xl p-5 shadow-2xl">
                <h4 className="text-sm font-bold text-white mb-1">
                  {isId ? 'Ubah Kode Referral' : 'Customize Referral Code'}
                </h4>
                <p className="text-[11px] text-gray-400 mb-3">
                  {isId ? 'Pilih kode pribadi Anda (4-12 karakter alfanumerik)' : 'Choose a personalized code (4-12 alphanumeric characters)'}
                </p>

                <input
                  type="text"
                  maxLength={12}
                  value={newCustomCode}
                  onChange={e => {
                    setNewCustomCode(e.target.value.toUpperCase());
                    setCustomCodeError(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-black border border-gray-700 text-white font-mono text-sm uppercase focus:border-cyan-500 focus:outline-none mb-2"
                />

                {customCodeError && (
                  <p className="text-[11px] text-rose-400 mb-3">{customCodeError}</p>
                )}

                <div className="flex items-center gap-2 mt-1">
                  <button
                    onClick={() => {
                      setIsEditingCode(false);
                      setCustomCodeError(null);
                    }}
                    className="flex-1 py-2 rounded-xl bg-gray-800 text-gray-300 text-xs font-semibold hover:bg-gray-700"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    onClick={handleSaveCustomCode}
                    className="flex-1 py-2 rounded-xl bg-cyan-500 text-black text-xs font-bold hover:bg-cyan-400"
                  >
                    {isId ? 'Simpan Kode' : 'Save Code'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Rebate Details Bottom Sheet Modal */}
          {isRebateDetailOpen && (
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-30 flex items-end justify-center p-0">
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                className="w-full bg-[#0d121e] border-t border-cyan-500/30 rounded-t-3xl p-5 shadow-2xl max-h-[80vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between pb-3 border-b border-gray-800">
                  <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-cyan-400" />
                    <h3 className="text-base font-bold text-white">
                      {isId ? 'Buka Rabat Trading' : 'Unlock Trading Rebates'}
                    </h3>
                  </div>
                  <button
                    onClick={() => setIsRebateDetailOpen(false)}
                    className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-gray-800"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="py-4 space-y-3">
                  <div className="p-3.5 rounded-2xl bg-cyan-950/30 border border-cyan-500/30 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-gray-400">{isId ? 'Rasio Rabat Swap' : 'Swap Rebate Rate'}</div>
                      <div className="text-xl font-black text-cyan-300">
                        {isId ? 'Rabat Instan 60%' : '60% Instant Rebate'}
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {isId ? 'Dikreditkan langsung ke saldo USDT aktif setiap swap' : 'Credited directly to live USDT balance on every swap'}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-bold border border-cyan-400/30">
                      {isId ? 'Aktif' : 'Active'}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-purple-950/30 border border-purple-500/30 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-gray-400">{isId ? 'Rabat Futures & Perps' : 'Futures & Perps Rebate'}</div>
                      <div className="text-xl font-black text-purple-300">
                        {isId ? 'Rabat Biaya 20%' : '20% Fee Rebate'}
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {isId ? 'Berlaku di seluruh pasar perpetual terdesentralisasi' : 'Applies across supported decentralized perps'}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-bold border border-purple-400/30">
                      Tier 1
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    unlockRebates();
                    setIsRebateDetailOpen(false);
                  }}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-black font-black text-xs hover:from-cyan-400 hover:to-blue-500 transition-all shadow-md"
                >
                  {isId ? 'Aktifkan Semua Keuntungan Rabat VIP' : 'Activate All VIP Rebate Perks'}
                </button>
              </motion.div>
            </div>
          )}
        </motion.div>

        {/* Poster Modal */}
        <ReferralPosterModal
          isOpen={isPosterOpen}
          onClose={() => setIsPosterOpen(false)}
          referralCode={currentCode}
        />

        {/* History Modal */}
        <ReferralHistoryModal
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          rewards={referralRewards}
          totalEarnedUsd={referralProfile?.totalRewardsEarnedUsd || 0}
          initialSummary={idrSummary}
          onSummaryUpdated={(s) => setIdrSummary(s)}
        />
      </div>
    </AnimatePresence>
  );
};
