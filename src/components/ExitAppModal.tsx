import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { useAppRouter } from '../context/RouterContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  X,
  Smartphone,
  Lock,
  Home,
  LogOut,
  ShieldCheck,
  ChevronRight,
  Info,
  CheckCircle2,
  ArrowUp
} from 'lucide-react';

interface ExitAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExitAppModal: React.FC<ExitAppModalProps> = ({ isOpen, onClose }) => {
  const { lock, settings, t } = useWallet();
  const { navigate } = useAppRouter();
  const isId = settings?.language === 'id';

  const [activeSubTab, setActiveSubTab] = useState<'phone' | 'lock' | 'home'>('phone');

  if (!isOpen) return null;

  const handleLockAndClose = () => {
    NativeBridge.hapticFeedback('medium');
    onClose();
    lock();
  };

  const handleGoLandingPage = () => {
    NativeBridge.hapticFeedback('medium');
    onClose();
    navigate('home');
  };

  const handleNativeExit = () => {
    NativeBridge.hapticFeedback('medium');
    NativeBridge.exitApp();
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in select-none">
      <div className="w-full max-w-sm bg-[#121721] border border-[#233144] rounded-3xl p-5 space-y-4 shadow-2xl text-white relative">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#212b3b] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white tracking-tight">
                {isId ? 'Keluar dari Aplikasi' : 'Exit Application'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isId ? 'Pilihan keluar & keamanan perangkat' : 'Device exit & security options'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#1a2332] hover:bg-[#253246] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="grid grid-cols-3 gap-1 bg-[#0b1018] p-1 rounded-2xl border border-[#1d2737]">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveSubTab('phone');
            }}
            className={`py-2 px-1 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
              activeSubTab === 'phone'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{isId ? 'Layar HP' : 'Phone Home'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveSubTab('lock');
            }}
            className={`py-2 px-1 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
              activeSubTab === 'lock'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{isId ? 'Kunci' : 'Lock Wallet'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveSubTab('home');
            }}
            className={`py-2 px-1 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
              activeSubTab === 'home'
                ? 'bg-[#00f0ff] text-black font-extrabold shadow-md shadow-[#00f0ff]/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>{isId ? 'Beranda' : 'Landing'}</span>
          </button>
        </div>

        {/* Content based on subTab */}
        {activeSubTab === 'phone' && (
          <div className="space-y-3 animate-fade-in text-xs">
            {/* Visual Phone Guide Card */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-b from-[#16202e] to-[#0e1622] border border-cyan-500/30 space-y-2.5">
              <div className="flex items-center gap-2 text-cyan-300 font-bold">
                <Info className="w-4 h-4 shrink-0 text-cyan-400" />
                <span>{isId ? 'Cara Kembali ke Layar Depan HP' : 'How to Exit to Phone Home Screen'}</span>
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isId
                  ? 'Sistem operasi Android & iOS memiliki protokol keamanan yang melarang aplikasi web menutup paksa sistem ponsel dari dalam peramban.'
                  : 'Android & iOS operating systems have security sandbox protocols that prevent web applications from forcibly terminating the OS launcher.'}
              </p>

              <div className="p-2.5 bg-black/40 rounded-xl border border-slate-700/60 space-y-2 text-[11px]">
                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold flex items-center justify-center shrink-0 text-[10px]">
                    1
                  </span>
                  <div>
                    <span className="font-semibold text-white">
                      {isId ? 'Tombol Home HP: ' : 'Phone Home Button: '}
                    </span>
                    <span className="text-slate-300">
                      {isId
                        ? 'Tekan tombol lingkaran (⚪) atau tombol navigasi tengah di baris paling bawah ponsel Anda.'
                        : 'Press the circle (⚪) or center navigation button at the bottom of your phone.'}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold flex items-center justify-center shrink-0 text-[10px]">
                    2
                  </span>
                  <div>
                    <span className="font-semibold text-white">
                      {isId ? 'Gesture Gesek (Swipe Up): ' : 'Swipe Up Gesture: '}
                    </span>
                    <span className="text-slate-300">
                      {isId
                        ? 'Usap jari dari tepi paling bawah layar HP ke atas secara lembut untuk langsung kembali ke halaman depan HP.'
                        : 'Swipe up gently from the very bottom edge of your screen to return to your home screen.'}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold flex items-center justify-center shrink-0 text-[10px]">
                    3
                  </span>
                  <div>
                    <span className="font-semibold text-white">
                      {isId ? 'Kunci Dompet (Disarankan): ' : 'Lock Wallet (Recommended): '}
                    </span>
                    <span className="text-slate-300">
                      {isId
                        ? 'Kunci dompet Anda sebelum meninggalkan aplikasi agar saldo Anda aman dari orang lain.'
                        : 'Lock your wallet before leaving so your balance remains secure.'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleNativeExit}
                className="w-full py-3 bg-[#1e293b] hover:bg-[#2b3a52] text-slate-200 hover:text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 border border-[#334460] transition-all cursor-pointer active:scale-95"
              >
                <LogOut className="w-4 h-4 text-cyan-400" />
                <span>{isId ? 'Coba Tutup Tab / Jendela' : 'Try Close Tab / Window'}</span>
              </button>

              <button
                type="button"
                onClick={handleLockAndClose}
                className="w-full py-3 bg-gradient-to-r from-cyan-400 to-emerald-400 text-black font-black text-xs rounded-xl shadow-lg shadow-cyan-500/20 hover:opacity-95 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
              >
                <Lock className="w-4 h-4" />
                <span>{isId ? 'Kunci Dompet & Keluar Aman' : 'Lock Wallet & Exit Securely'}</span>
              </button>
            </div>
          </div>
        )}

        {activeSubTab === 'lock' && (
          <div className="space-y-3 animate-fade-in text-xs">
            <div className="p-4 rounded-2xl bg-[#0f1724] border border-[#233144] space-y-2 text-center">
              <div className="w-12 h-12 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto shadow-md">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-white">
                {isId ? 'Kunci Sesi Dompet Anda' : 'Lock Your Wallet Session'}
              </h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isId
                  ? 'Saat dompet dikunci, saldo dan kunci privat Anda dienkripsi kembali. Diperlukan 6-digit PIN Anda untuk membuka kembali dompet ini.'
                  : 'When locked, your balance and private keys are re-encrypted. Your 6-digit PIN is required to unlock.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLockAndClose}
              className="w-full py-3 bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-xs rounded-xl shadow-lg shadow-rose-500/20 hover:opacity-95 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <Lock className="w-4 h-4" />
              <span>{isId ? 'Kunci Dompet Sekarang' : 'Lock Wallet Now'}</span>
            </button>
          </div>
        )}

        {activeSubTab === 'home' && (
          <div className="space-y-3 animate-fade-in text-xs">
            <div className="p-4 rounded-2xl bg-[#0f1724] border border-[#233144] space-y-2 text-center">
              <div className="w-12 h-12 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto shadow-md">
                <Home className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-white">
                {isId ? 'Kembali ke Halaman Depan Web' : 'Return to Web Landing Page'}
              </h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isId
                  ? 'Keluar dari antarmuka dompet Web3 dan kembali ke halaman portal resmi BaseRocky (informasi token, unduh APK, & fitur ekosistem).'
                  : 'Exit Web3 wallet view and return to official BaseRocky public portal and downloads.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleGoLandingPage}
              className="w-full py-3 bg-[#00f0ff] text-black font-black text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 hover:opacity-95 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <Home className="w-4 h-4" />
              <span>{isId ? 'Buka Halaman Depan Web' : 'Open Landing Page'}</span>
            </button>
          </div>
        )}

        {/* Footer Note */}
        <div className="pt-1 text-center">
          <p className="text-[10px] text-slate-500 font-mono">
            BaseRocky Non-Custodial Multi-Chain Wallet v1.2.0
          </p>
        </div>
      </div>
    </div>
  );
};
