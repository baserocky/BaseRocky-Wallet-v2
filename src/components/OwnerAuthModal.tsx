import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { isAuthorizedDeveloperWallet } from '../services/developerAuth';
import {
  ADMIN_AUTH_CHANGED_EVENT,
  AdminAuthStatus,
  fetchAdminAuthStatus,
  getCachedAdminAuthStatus,
  isAdminSessionActiveSync,
  loginAdminWithPasscode,
  setupAdminPasscode
} from '../services/adminAuthService';
import {
  X,
  Lock,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { BackendServerConnector } from './BackendServerConnector';

interface OwnerAuthModalProps {
  onSuccess: () => void;
  onClose: () => void;
}

export const OwnerAuthModal: React.FC<OwnerAuthModalProps> = ({ onSuccess, onClose }) => {
  const { language, settings, activeAccount } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';

  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus>(() => getCachedAdminAuthStatus());

  const feeRecipient = settings?.protocolFee?.feeRecipientAddress || (settings as any)?.feeRecipientAddress;
  const isWalletWhitelisted = isAuthorizedDeveloperWallet(activeAccount?.address, feeRecipient);

  useEffect(() => {
    fetchAdminAuthStatus()
      .then((status) => setAuthStatus(status))
      .catch(() => {});

    const handleAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<AdminAuthStatus>).detail;
      setAuthStatus(detail || getCachedAdminAuthStatus());
    };
    window.addEventListener(ADMIN_AUTH_CHANGED_EVENT, handleAuthChanged);
    return () => window.removeEventListener(ADMIN_AUTH_CHANGED_EVENT, handleAuthChanged);
  }, []);

  const hasVerifiedAdminSession = isWalletWhitelisted && (authStatus.authenticated || isAdminSessionActiveSync());

  const handleOpenWithActiveSession = () => {
    if (!hasVerifiedAdminSession) return;
    NativeBridge.hapticFeedback('success');
    onSuccess();
  };

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');

    if (!isWalletWhitelisted) {
      NativeBridge.hapticFeedback('error');
      setErrorMsg(
        isId
          ? 'Akses ditolak. Alamat dompet Anda bukan pengembang terdaftar.'
          : 'Access denied. Your wallet address is not an authorized developer.'
      );
      return;
    }

    const trimmed = pinInput.trim();
    if (!trimmed || trimmed.length < 6) {
      setErrorMsg(isId ? 'Masukkan minimal 6 karakter kode sandi admin.' : 'Enter at least 6 characters.');
      return;
    }

    if (!authStatus.configured && trimmed !== confirmPinInput.trim()) {
      setErrorMsg(isId ? 'Konfirmasi sandi tidak cocok.' : 'Confirmation passcode does not match.');
      return;
    }

    setIsVerifying(true);
    NativeBridge.hapticFeedback('medium');

    try {
      const result = authStatus.configured
        ? await loginAdminWithPasscode(trimmed)
        : await setupAdminPasscode(trimmed);

      if (result.success) {
        NativeBridge.hapticFeedback('success');
        onSuccess();
      } else {
        NativeBridge.hapticFeedback('error');
        setErrorMsg(result.message || (isId ? 'Kode sandi admin salah. Akses ditolak.' : 'Incorrect admin passcode. Access denied.'));
      }
    } catch {
      setErrorMsg(isId ? 'Terjadi kesalahan verifikasi server.' : 'Server verification error.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-sm bg-[#121824] border border-[#212c3f] rounded-3xl p-5 shadow-2xl space-y-4 text-white">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#1f293b]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-white">
                {isId ? 'Autentikasi Pemilik Protokol' : 'Protocol Owner Auth'}
              </h3>
              <p className="text-[10px] text-slate-400">
                {isId ? 'Area terbatas untuk pengembang & treasury' : 'Restricted area for protocol treasury'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-7 h-7 rounded-full bg-[#1b2434] hover:bg-[#253146] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Active verified server session + whitelisted wallet */}
        {hasVerifiedAdminSession ? (
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>{isId ? 'Sesi Admin & Dompet Terverifikasi' : 'Admin Session & Wallet Verified'}</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed font-mono">
              {activeAccount?.address?.slice(0, 8)}...{activeAccount?.address?.slice(-6)}
            </p>
            <button
              type="button"
              onClick={handleOpenWithActiveSession}
              className="w-full py-2.5 bg-gradient-to-r from-emerald-400 to-[#00f0ff] text-black font-extrabold text-xs rounded-xl shadow-md cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isId ? 'Buka Dashboard Pendapatan' : 'Open Revenue Dashboard'}</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-3">
            <BackendServerConnector
              authStatus={authStatus}
              isId={isId}
              compact={true}
              onStatusUpdated={(next) => {
                setAuthStatus(next);
                setErrorMsg('');
              }}
              onGoogleAdminSuccess={
                isWalletWhitelisted
                  ? () => {
                      NativeBridge.hapticFeedback('success');
                      onSuccess();
                    }
                  : undefined
              }
            />
            {authStatus.serverReachable !== false ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] text-slate-300 font-medium block">
                      {!authStatus.configured
                        ? (isId ? 'Buat Sandi Admin Baru (min 6 karakter):' : 'Create Admin Passcode (min 6 chars):')
                        : (isId ? 'Masukkan Sandi Admin Pengembang:' : 'Enter Developer Admin Passcode:')}
                    </label>
                    {authStatus.viaEnv && authStatus.configured && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#00f0ff]/10 border border-[#00f0ff]/25 text-[#00f0ff] font-semibold shrink-0">
                        ADMIN_PASSCODE
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    maxLength={64}
                    value={pinInput}
                    onChange={e => {
                      setPinInput(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="••••••"
                    className="w-full text-center tracking-[0.3em] text-base font-mono py-2 bg-[#0a0f18] border border-[#212c3f] focus:border-[#00f0ff] rounded-xl text-white focus:outline-none transition-colors"
                  />
                  {!authStatus.configured && (
                    <input
                      type="password"
                      maxLength={64}
                      value={confirmPinInput}
                      onChange={e => {
                        setConfirmPinInput(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder={isId ? 'Konfirmasi sandi admin' : 'Confirm admin passcode'}
                      className="w-full text-center tracking-[0.2em] text-sm font-mono py-2 bg-[#0a0f18] border border-[#212c3f] focus:border-[#00f0ff] rounded-xl text-white focus:outline-none transition-colors"
                    />
                  )}
                  {errorMsg && (
                    <div className="text-[11px] text-[#ff3b69] font-medium mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-1/2 py-2.5 bg-[#172030] hover:bg-[#202b40] text-slate-300 font-bold text-xs rounded-xl transition-all"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifying || pinInput.trim().length < 6}
                    className="w-1/2 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:opacity-95 disabled:opacity-40 text-black font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>{!authStatus.configured ? (isId ? 'Simpan' : 'Setup') : (isId ? 'Verifikasi' : 'Verify')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 bg-[#172030] hover:bg-[#202b40] text-slate-300 font-bold text-xs rounded-xl transition-all"
                >
                  {isId ? 'Tutup' : 'Close'}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
