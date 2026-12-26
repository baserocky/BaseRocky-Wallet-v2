import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Copy, Check, Share2, Sparkles, Shield, Gift, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { useAppLanguage } from '../hooks/useAppLanguage';
import { buildPublicShareUrl } from '../services/shareUrl';

interface ReferralPosterModalProps {
  isOpen: boolean;
  onClose: () => void;
  referralCode: string;
}

export const ReferralPosterModal: React.FC<ReferralPosterModalProps> = ({
  isOpen,
  onClose,
  referralCode
}) => {
  const { isId } = useAppLanguage();
  const [copied, setCopied] = useState(false);
  const inviteUrl = buildPublicShareUrl(`?ref=${encodeURIComponent(referralCode)}`);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    confetti({ particleCount: 35, spread: 45, origin: { y: 0.7 } });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareTwitter = () => {
    const text = isId
      ? `Gabung bersamaku di BaseRocky Wallet — dompet Web3 terbaik untuk ekosistem Base! Pakai kode referralku ${referralCode} untuk dapat bonus sambutan 5 USDT dan rabat swap hingga 60%! 🚀`
      : `Join me on BaseRocky Wallet — the premier Web3 wallet for the Base ecosystem! Use my referral code ${referralCode} to get a 5 USDT welcome bonus and up to 60% swap rebates! 🚀`;
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(inviteUrl)}`;
    window.open(twitterUrl, '_blank');
  };

  const handleShareTelegram = () => {
    const text = isId
      ? `Gabung BaseRocky Wallet dengan kode saya: ${referralCode} dan dapatkan bonus 5 USDT!`
      : `Join BaseRocky Wallet with my code: ${referralCode} and get 5 USDT bonus!`;
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(text)}`;
    window.open(tgUrl, '_blank');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 20 }}
          className="relative w-full max-w-sm rounded-3xl bg-[#0d121f] border border-cyan-500/30 shadow-2xl shadow-cyan-500/10 overflow-hidden"
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between p-4 border-b border-gray-800/80 bg-gray-900/60">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-black font-black text-xs">
                BR
              </div>
              <span className="text-sm font-bold text-white tracking-wide">
                {isId ? 'Kartu Undangan BaseRocky' : 'BaseRocky Invite Card'}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 flex flex-col items-center">
            {/* Visual Virtual Card Poster */}
            <div className="w-full relative rounded-2xl p-5 bg-gradient-to-br from-cyan-950/70 via-gray-900 to-[#0b0f19] border border-cyan-500/40 shadow-inner overflow-hidden">
              {/* Background Glow */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute -bottom-8 -left-8 w-28 h-28 bg-blue-600/15 rounded-full blur-xl pointer-events-none" />

              {/* Poster Top */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="px-2.5 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                    <Sparkles className="w-3 h-3 text-cyan-400" />
                    <span>{isId ? 'Referral VIP' : 'VIP Referral'}</span>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">BaseRocky</span>
              </div>

              {/* Promo Pitch */}
              <div className="mb-4">
                <div className="text-xs text-cyan-400 font-semibold uppercase tracking-wider">
                  {isId ? 'Undangan Eksklusif' : 'Exclusive Invitation'}
                </div>
                <h3 className="text-lg font-black text-white leading-snug mt-0.5">
                  {isId ? (
                    <>Dapatkan <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">Bonus +5 USDT</span> & Rabat Swap 60%</>
                  ) : (
                    <>Get <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">+5 USDT Bonus</span> & 60% Swap Rebates</>
                  )}
                </h3>
                <p className="text-[11px] text-gray-400 mt-1">
                  {isId
                    ? 'Dompet Web3 non-kustodial yang cepat dan aman di jaringan Base dan multi-chain.'
                    : 'Fast, secure non-custodial Web3 wallet on Base and multi-chain networks.'}
                </p>
              </div>

              {/* QR Code + Referral Code Section */}
              <div className="flex items-center justify-between gap-3 bg-black/60 p-3 rounded-xl border border-gray-800">
                <div className="flex-1">
                  <div className="text-[10px] text-gray-400 uppercase font-medium">
                    {isId ? 'Kode Referral Anda' : 'Your Referral Code'}
                  </div>
                  <div className="text-lg font-black text-cyan-300 tracking-wider mt-0.5">{referralCode}</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    {isId ? 'Pindai atau masukkan kode untuk klaim' : 'Scan or enter code to claim'}
                  </div>
                </div>

                <div className="p-1.5 bg-white rounded-lg shadow-md">
                  <QRCodeSVG value={inviteUrl} size={64} level="M" />
                </div>
              </div>
            </div>

            {/* Referral Link Quick Copy */}
            <div className="w-full mt-4 flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-900/80 border border-gray-800 text-xs">
              <span className="text-gray-400 truncate flex-1 font-mono text-[11px]">{inviteUrl}</span>
              <button
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 text-black font-bold flex items-center gap-1 hover:bg-cyan-400 transition-colors shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (isId ? 'Disalin!' : 'Copied!') : (isId ? 'Salin' : 'Copy')}</span>
              </button>
            </div>

            {/* Social Share Buttons */}
            <div className="w-full grid grid-cols-2 gap-2.5 mt-3">
              <button
                onClick={handleShareTwitter}
                className="py-2.5 px-3 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>{isId ? 'Bagikan ke X' : 'Share on X'}</span>
              </button>
              <button
                onClick={handleShareTelegram}
                className="py-2.5 px-3 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <Gift className="w-3.5 h-3.5 text-blue-400" />
                <span>Telegram</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
