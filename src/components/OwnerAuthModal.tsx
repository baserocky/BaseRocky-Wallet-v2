import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { isAuthorizedDeveloperWallet, MASTER_DEVELOPER_WALLET } from '../services/developerAuth';
import { Lock, ShieldCheck, X, KeyRound, AlertCircle, Sparkles } from 'lucide-react';

interface OwnerAuthModalProps {
  onSuccess: () => void;
  onClose: () => void;
}

export const OwnerAuthModal: React.FC<OwnerAuthModalProps> = ({ onSuccess, onClose }) => {
  const { settings, activeAccount, updateSettings } = useWallet();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockoutTime, setLockoutTime] = useState<number>(0);

  const configuredMasterPin = settings.protocolFee?.ownerMasterPin || '888888';
  const treasuryAddress = settings.protocolFee?.feeRecipientAddress || MASTER_DEVELOPER_WALLET;
  const isMatchingTreasuryAddress = (activeAccount?.address && treasuryAddress && activeAccount.address.toLowerCase() === treasuryAddress.toLowerCase()) ||
    (activeAccount?.address && activeAccount.address.toLowerCase() === MASTER_DEVELOPER_WALLET.toLowerCase());

  const isLockedOut = lockoutTime > Date.now();
  const remainingLockSeconds = Math.ceil((lockoutTime - Date.now()) / 1000);

  const handleVerifyPin = () => {
    const isDevWallet = isAuthorizedDeveloperWallet(activeAccount?.address, settings.protocolFee?.feeRecipientAddress);
    if (!isDevWallet) {
      setError('Akses Ditolak: Alamat dompet Anda tidak terdaftar dalam whitelist pengembang.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    if (isLockedOut) {
      setError(`Terlalu banyak percobaan gagal. Silakan tunggu ${remainingLockSeconds} detik.`);
      NativeBridge.hapticFeedback('error');
      return;
    }

    if (!pin) {
      setError('Masukkan Master PIN Developer / Owner.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    setLoading(true);
    setError('');

    setTimeout(() => {
      // Validate strictly against configured master PIN
      if (pin === configuredMasterPin) {
        setFailedAttempts(0);
        NativeBridge.hapticFeedback('success');
        updateSettings({ developerMode: true });
        onSuccess();
      } else {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        setLoading(false);
        NativeBridge.hapticFeedback('error');

        if (nextAttempts >= 5) {
          const lockUntil = Date.now() + 60000;
          setLockoutTime(lockUntil);
          setError('Akses dikunci sementara selama 60 detik karena 5x kesalahan PIN.');
        } else {
          setError(`PIN Master salah! Sisa percobaan: ${5 - nextAttempts}.`);
        }
      }
    }, 400);
  };

  const handleTreasuryQuickAuth = () => {
    const isDevWallet = isAuthorizedDeveloperWallet(activeAccount?.address, settings.protocolFee?.feeRecipientAddress);
    if (!isDevWallet) {
      setError('Akses Ditolak: Alamat dompet Anda tidak terdaftar dalam whitelist.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    if (isMatchingTreasuryAddress) {
      NativeBridge.hapticFeedback('success');
      updateSettings({ developerMode: true });
      onSuccess();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 select-none animate-fade-in">
      <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-5 shadow-2xl animate-scale-in">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-[#212835] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Private Owner Gate</h3>
              <p className="text-[10px] text-slate-400">Developer & Treasury Access Only</p>
            </div>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-7 h-7 rounded-full bg-[#1c2430] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Description Banner */}
        <div className="p-3 bg-[#0d2228]/60 border border-[#00f0ff]/20 rounded-2xl text-xs text-slate-300 space-y-1">
          <div className="font-bold text-[#00f0ff] flex items-center gap-1.5 text-xs">
            <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
            <span>Fitur Khusus Owner / Developer</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Halaman pendapatan trade dan pengaturan fee protokol dilindungi secara privat. Masukkan PIN Master Owner untuk mengakses.
          </p>
        </div>

        {/* PIN Input */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span>Developer Master PIN</span>
            <span className="text-[10px] text-slate-500 font-mono">Protected Gate</span>
          </label>

          <div className="relative">
            <input
              type="password"
              maxLength={8}
              value={pin}
              onChange={e => {
                setPin(e.target.value);
                setError('');
              }}
              onKeyDown={e => {
                if (e.key === 'Enter') handleVerifyPin();
              }}
              placeholder="••••••"
              autoFocus
              className="w-full bg-[#0e1218] border border-[#212835] focus:border-[#00f0ff] rounded-2xl py-3 px-4 text-center text-lg font-mono tracking-widest text-white placeholder:text-slate-600 focus:outline-none transition-all"
            />
            <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5 pointer-events-none" />
          </div>

          {error && (
            <div className="flex items-center gap-1.5 text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Quick Treasury Account Match verification (if active account matches treasury) */}
        {isMatchingTreasuryAddress && (
          <button
            onClick={handleTreasuryQuickAuth}
            className="w-full py-2.5 px-3 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-2xl text-xs text-emerald-400 font-semibold flex items-center justify-center gap-1.5 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>Alamat Wallet Anda Terdaftar Sebagai Treasury (Klik untuk Masuk)</span>
          </button>
        )}

        {/* Buttons */}
        <div className="space-y-2 pt-1">
          <button
            onClick={handleVerifyPin}
            disabled={loading}
            className="w-full py-3.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full shadow-lg shadow-[#00f0ff]/20 transition-all active:scale-98"
          >
            {loading ? 'Memverifikasi...' : 'Buka Dashboard Owner'}
          </button>

          <button
            onClick={onClose}
            className="w-full py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
};
