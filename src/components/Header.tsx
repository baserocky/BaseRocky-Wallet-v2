import React from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  Search,
  Scan,
  Globe,
  Lock,
  Home
} from 'lucide-react';

interface HeaderProps {
  onOpenProfileDrawer: () => void;
  onOpenNetworkModal: () => void;
  onOpenScan?: () => void;
  onSearchClick?: () => void;
  onOpenLanding?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenProfileDrawer,
  onOpenNetworkModal,
  onOpenScan,
  onSearchClick,
  onOpenLanding
}) => {
  const {
    lock,
    t
  } = useWallet();

  return (
    <header className="sticky top-0 z-30 bg-[#0d1117]/95 backdrop-blur-md border-b border-[#1c2430] px-4 py-2.5 select-none">
      <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
        {/* Left: Cute Frog Avatar with Pink Notification Dot (Screenshot 5) */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenProfileDrawer();
          }}
          className="relative shrink-0 w-10 h-10 rounded-full bg-[#99e2b4]/20 border border-[#52b788]/40 flex items-center justify-center text-xl shadow-md hover:scale-105 transition-all group active:scale-95"
          title="Profile & Settings"
        >
          🐸
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[#ff3b69] border-2 border-[#0d1117] rounded-full" />
        </button>

        {/* Center: Search bar with integrated QR scanner (Screenshot 5) */}
        <div
          onClick={onSearchClick}
          className="flex-1 flex items-center justify-between px-4 py-2 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-full transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 text-slate-400 group-hover:text-slate-300">
            <Search className="w-4 h-4 text-slate-500" />
            <span className="text-xs text-slate-400 font-medium">Search the app</span>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              NativeBridge.hapticFeedback('light');
              onOpenScan?.();
            }}
            className="p-0.5 text-slate-400 hover:text-[#00f0ff] transition-colors"
            title="Scan QR"
          >
            <Scan className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Right: Landing Page (Web only) + Globe Network Selector Button + Lock */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenLanding && !NativeBridge.isNativeApp() && (
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onOpenLanding();
              }}
              className="w-10 h-10 rounded-full bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] flex items-center justify-center text-slate-300 hover:text-[#00f0ff] transition-all"
              title="Landing Page / Home"
            >
              <Home className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenNetworkModal();
            }}
            className="w-10 h-10 rounded-full bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] flex items-center justify-center text-slate-300 hover:text-white transition-all"
            title="Select Network"
          >
            <Globe className="w-5 h-5 text-slate-300" />
          </button>

          {/* Quick Lock */}
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              lock();
            }}
            title={t('lockWallet')}
            className="w-8 h-8 rounded-full bg-[#161c24] hover:bg-[#ff3b69]/20 hover:text-[#ff3b69] text-slate-500 flex items-center justify-center transition-all"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
