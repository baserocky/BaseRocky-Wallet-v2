import React from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  Search,
  Scan,
  Globe,
  Lock,
  Home,
  LogOut
} from 'lucide-react';

interface HeaderProps {
  onOpenProfileDrawer: () => void;
  onOpenNetworkModal: () => void;
  onOpenScan?: () => void;
  onSearchClick?: () => void;
  onOpenExitModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenProfileDrawer,
  onOpenNetworkModal,
  onOpenScan,
  onSearchClick,
  onOpenExitModal
}) => {
  const {
    lock,
    settings,
    toggleLanguage,
    t
  } = useWallet();

  const isId = settings.language === 'id';

  return (
    <header className="sticky top-0 z-30 bg-[#0d1117] border-b border-[#1c2430] px-4 py-2.5 select-none">
      <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
        {/* Left: Cute Frog Avatar with Pink Notification Dot (Screenshot 5) */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenProfileDrawer();
          }}
          className="relative shrink-0 w-10 h-10 rounded-full bg-[#99e2b4]/20 border border-[#52b788]/40 flex items-center justify-center text-xl shadow-md hover:scale-105 transition-colors group active:scale-95"
          title={isId ? 'Profil & Pengaturan' : 'Profile & Settings'}
        >
          🐸
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[#ff3b69] border-2 border-[#0d1117] rounded-full" />
        </button>

        {/* Center: Search bar with integrated QR scanner (Screenshot 5) */}
        <div
          onClick={onSearchClick}
          className="flex-1 flex items-center justify-between px-4 py-2 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-full transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 text-slate-400 group-hover:text-slate-300">
            <Search className="w-4 h-4 text-slate-500" />
            <span className="text-xs text-slate-400 font-medium">{t('searchTheApp')}</span>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              NativeBridge.hapticFeedback('light');
              onOpenScan?.();
            }}
            className="p-0.5 text-slate-400 hover:text-[#00f0ff] transition-colors"
            title={t('scanQr')}
          >
            <Scan className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Right: Language Switcher + Globe Network Selector Button + Lock / Exit */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Quick Language Switcher */}
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              toggleLanguage();
            }}
            className="h-9 px-2.5 rounded-full bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] text-[11px] font-extrabold text-slate-200 hover:text-white transition-colors flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-sm"
            title={settings.language === 'id' ? 'Ganti ke English' : 'Switch to Bahasa Indonesia'}
          >
            <span className="text-xs">{settings.language === 'id' ? '🇮🇩' : '🇺🇸'}</span>
            <span className="font-mono text-[10px] text-[#00f0ff] uppercase">{settings.language || 'ID'}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenNetworkModal();
            }}
            className="w-9 h-9 rounded-full bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            title={t('network')}
          >
            <Globe className="w-4 h-4 text-slate-300" />
          </button>

          {/* Quick Lock & Exit Button */}
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              if (onOpenExitModal) {
                onOpenExitModal();
              } else {
                lock();
              }
            }}
            title={isId ? 'Keluar / Kunci Dompet' : 'Exit / Lock Wallet'}
            className="w-9 h-9 rounded-full bg-[#161c24] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-[#212835] flex items-center justify-center transition-colors active:scale-95 cursor-pointer shadow-sm"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
