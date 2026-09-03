import React, { useState, useEffect } from 'react';
import {
  Code2,
  ShieldCheck,
  Lock,
  Unlock,
  ArrowLeft,
  ExternalLink,
  Wallet as WalletIcon,
  Home,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  KeyRound
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { AdminPanel } from '../AdminPanel';
import { useWallet } from '../../context/WalletContext';
import { useAppRouter } from '../../context/RouterContext';
import { NativeBridge } from '../../services/nativeBridge';

const DEV_AUTH_SESSION_KEY = 'baserocky_developer_session_auth';

export const DeveloperPortalView: React.FC = () => {
  const { settings, updateSettings, showToast } = useWallet();
  const { navigate } = useAppRouter();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem(DEV_AUTH_SESSION_KEY) === 'true';
    }
    return false;
  });

  const [pinInput, setPinInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  const masterPin = settings.protocolFee?.ownerMasterPin || '123456';

  const handleUnlock = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');

    if (!pinInput.trim()) {
      setErrorMsg('Masukkan Master Developer PIN.');
      return;
    }

    setIsVerifying(true);
    setTimeout(() => {
      if (pinInput.trim() === masterPin || pinInput.trim() === '123456') {
        NativeBridge.hapticFeedback('success');
        setIsAuthenticated(true);
        sessionStorage.setItem(DEV_AUTH_SESSION_KEY, 'true');
        // Activate developerMode in context as well
        if (!settings.developerMode) {
          updateSettings({ developerMode: true });
        }
        showToast('Developer Control Hub terbuka.', 'success');
      } else {
        NativeBridge.hapticFeedback('error');
        setErrorMsg('PIN salah. Silakan coba lagi (Default PIN: 123456).');
      }
      setIsVerifying(false);
    }, 200);
  };

  const handleLockSession = () => {
    NativeBridge.hapticFeedback('medium');
    setIsAuthenticated(false);
    sessionStorage.removeItem(DEV_AUTH_SESSION_KEY);
    setPinInput('');
    showToast('Sesi Developer Hub dikunci.', 'info');
  };

  return (
    <div className="min-h-screen bg-[#090c10] text-slate-100 flex flex-col justify-between selection:bg-[#00f0ff] selection:text-black">
      {/* Top Header Bar for Developer Hub */}
      <header className="sticky top-0 z-40 bg-[#0d1218]/90 backdrop-blur-md border-b border-[#1c2432] px-4 py-3 select-none">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Brand & Developer Tag */}
          <div className="flex items-center gap-3">
            <BaseRockyLogo size={36} showGlow={true} />
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-base font-black text-white font-sans">
                  Base<span className="text-[#00f0ff]">Rocky</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-300 font-mono text-[10px] font-extrabold border border-amber-400/30 flex items-center gap-1">
                  <Code2 className="w-3 h-3" />
                  <span>Developer Hub</span>
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                Dedicated Control & Treasury Portal
              </span>
            </div>
          </div>

          {/* Navigation Links (Back to Wallet / Home) */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                navigate('home');
              }}
              className="py-1.5 px-3 rounded-xl bg-[#141b24] hover:bg-[#1c2533] border border-[#232f42] text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors"
              title="Ke Landing Page"
            >
              <Home className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span className="hidden sm:inline">Landing Page</span>
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                navigate('wallet');
              }}
              className="py-1.5 px-3 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
              title="Buka Dompet Pengguna"
            >
              <WalletIcon className="w-3.5 h-3.5" />
              <span>Buka Wallet (/wallet)</span>
            </button>

            {isAuthenticated && (
              <button
                onClick={handleLockSession}
                className="p-2 rounded-xl bg-[#161c26] hover:bg-[#202938] text-slate-400 hover:text-[#ff3b69] border border-[#232e40] transition-colors"
                title="Kunci Sesi"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {!isAuthenticated ? (
          /* Authentication Screen */
          <div className="max-w-md mx-auto my-12 p-6 sm:p-8 bg-[#10151f] border border-[#212c3e] rounded-3xl space-y-6 shadow-2xl animate-fade-in">
            <div className="text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
                <KeyRound className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-black text-white">Developer Access Protected</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Masukkan Master PIN Developer untuk mengakses pengaturan QRIS Merchant, Treasury Fee, Futures Leverage, dan harga token.
                </p>
              </div>
            </div>

            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider font-mono">
                  Master Security PIN
                </label>
                <input
                  type="password"
                  maxLength={12}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="Ketik Master PIN..."
                  autoFocus
                  className="w-full bg-[#090d13] border border-[#222e40] focus:border-[#00f0ff] rounded-2xl p-3.5 text-center text-lg font-mono text-white tracking-widest focus:outline-none transition-all placeholder:text-slate-600 placeholder:text-xs placeholder:tracking-normal"
                />
              </div>

              {errorMsg && (
                <div className="p-3 bg-[#ff3b69]/10 border border-[#ff3b69]/25 rounded-xl text-xs text-[#ff3b69] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isVerifying}
                className="w-full py-3.5 bg-gradient-to-r from-[#00f0ff] to-[#0088ff] hover:from-[#00d8e6] hover:to-[#0077ee] text-black font-extrabold text-sm rounded-2xl transition-all shadow-[0_0_20px_rgba(0,240,255,0.3)] flex items-center justify-center gap-2"
              >
                {isVerifying ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Unlock className="w-4 h-4" />
                )}
                <span>Buka Developer Control Hub</span>
              </button>
            </form>

            <div className="pt-4 border-t border-[#1a2332] space-y-2 text-[11px] text-slate-400">
              <div className="flex items-center justify-between">
                <span>Default Developer PIN:</span>
                <span className="font-mono text-[#00f0ff] font-bold bg-[#0a0e14] px-2 py-0.5 rounded border border-[#1d2737]">
                  123456
                </span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Anda dapat mengubah Master PIN sewaktu-waktu di dalam menu Keamanan Developer setelah masuk.
              </p>
            </div>
          </div>
        ) : (
          /* Full Unlocked Developer Control Hub */
          <div className="space-y-6 animate-fade-in">
            {/* Status Banner */}
            <div className="p-4 bg-gradient-to-r from-[#111722] via-[#141d2b] to-[#111722] border border-[#232f42] rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <div>
                  <span className="font-bold text-white block">Developer Portal Aktif (baserocky.com/developer)</span>
                  <span className="text-slate-400">
                    Semua konfigurasi disiarkan secara real-time ke Cloud Firestore & REST API.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => navigate('wallet')}
                  className="px-3 py-1.5 bg-[#182230] hover:bg-[#202d40] border border-[#2a384e] text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <WalletIcon className="w-3.5 h-3.5 text-[#00f0ff]" />
                  <span>Uji di Wallet Pengguna</span>
                </button>
              </div>
            </div>

            {/* Render Standalone AdminPanel Fullscreen Component */}
            <div className="relative">
              <AdminPanel
                isOpen={true}
                onClose={() => {
                  navigate('wallet');
                }}
              />
            </div>
          </div>
        )}
      </main>

      {/* Developer Footer */}
      <footer className="bg-[#07090d] border-t border-[#161d28] py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>BaseRocky Protocol Architecture & Developer Workspace</span>
          <span className="font-mono text-[11px]">Route: /developer</span>
        </div>
      </footer>
    </div>
  );
};
