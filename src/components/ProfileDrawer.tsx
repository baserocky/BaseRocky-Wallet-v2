import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { formatAddress } from '../services/crypto';
import { SUPPORTED_NETWORKS } from '../services/networks';
import {
  X,
  Scan,
  Headphones,
  Settings,
  Megaphone,
  Gift,
  Users,
  CandlestickChart,
  ChevronRight,
  ExternalLink,
  Plus,
  Search,
  Check,
  Sparkles,
  ShieldCheck,
  BellRing,
  Home,
  Code2
} from 'lucide-react';
import { NotificationModal } from './NotificationModal';

interface ProfileDrawerProps {
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenScan: () => void;
  onOpenAddWallet: () => void;
  onOpenRewards?: () => void;
  onOpenReferrals?: () => void;
  onOpenStocks?: () => void;
  onOpenHistory?: () => void;
  onOpenLanding?: () => void;
  onOpenDeveloper?: () => void;
}

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({
  onClose,
  onOpenSettings,
  onOpenScan,
  onOpenAddWallet,
  onOpenRewards,
  onOpenReferrals,
  onOpenStocks,
  onOpenHistory,
  onOpenLanding,
  onOpenDeveloper
}) => {
  const { activeAccount, tokens, activeNetworkId, settings, formatCurrency, totalPortfolioUsd, t } = useWallet();
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const currentNetwork = (activeNetworkId !== 'all' ? SUPPORTED_NETWORKS[activeNetworkId] : undefined) || SUPPORTED_NETWORKS['ethereum'];

  const getFormattedTotal = () => {
    return formatCurrency(totalPortfolioUsd || 0);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 overflow-y-auto animate-fade-in select-none">
      <div className="max-w-md mx-auto w-full space-y-4 pb-20">
        {/* Top Action Bar (Screenshot 1) */}
        <div className="flex items-center justify-between pt-1">
          {/* Close X */}
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-10 h-10 rounded-full bg-[#161c24] hover:bg-[#1c2430] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Right Action Icons: Scan, Support, Settings */}
          <div className="flex items-center gap-3 text-slate-300">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
                onOpenScan();
              }}
              title="QR Scan"
              className="p-2 rounded-full hover:bg-[#161c24] hover:text-white transition-colors"
            >
              <Scan className="w-5 h-5" />
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setShowHelpModal(true);
              }}
              title="Customer Support"
              className="p-2 rounded-full hover:bg-[#161c24] hover:text-white transition-colors"
            >
              <Headphones className="w-5 h-5" />
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
                onOpenSettings();
              }}
              title="Settings"
              className="p-2 rounded-full hover:bg-[#161c24] hover:text-white transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Profile Card with Microscope Avatar & Add Wallet button (Screenshot 1) */}
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-3.5">
            {/* Yellow Circle Avatar with Microscope (🔬) matching Bitget */}
            <div className="w-14 h-14 rounded-full bg-[#FCE588] flex items-center justify-center text-3xl shadow-lg border-2 border-[#E2BC38]">
              🔬
            </div>

            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                {activeAccount?.name || 'My wallet'}
              </h2>
              <div className="text-sm font-semibold text-slate-300 font-mono">
                {getFormattedTotal()}
              </div>
            </div>
          </div>

          {/* Pill button: Add wallet */}
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenAddWallet();
            }}
            className="px-4 py-2 rounded-full bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-xs font-semibold text-slate-200 hover:text-white transition-all shadow-sm active:scale-95"
          >
            {t('addAccount')}
          </button>
        </div>

        {/* Card 1: Notifications (Screenshot 1) */}
        <div
          onClick={() => setShowNotificationModal(true)}
          className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl space-y-3 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              <span>{t('notifications')}</span>
            </h3>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-pulse" />
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <div className="p-1.5 rounded-lg bg-[#09262c] text-[#00f0ff] border border-[#00f0ff]/30">
                <BellRing className="w-3.5 h-3.5" />
              </div>
              <span className="font-medium truncate max-w-[220px]">
                {settings.language === 'id' ? 'Pusat Notifikasi Real-Time' : 'Real-Time Notification Hub'}
              </span>
            </div>
            <span className="text-[#00f0ff] text-[11px] font-semibold">Active</span>
          </div>
        </div>

        {/* Card 2: Recently Used (Screenshot 1) */}
        <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3">
          <h3 className="text-base font-bold text-white tracking-tight">{t('recentlyUsed')}</h3>

          <div className="grid grid-cols-3 gap-3 pt-1">
            {/* Rewards */}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
                onOpenRewards?.();
              }}
              className="flex flex-col items-center justify-center p-3 rounded-2xl bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] text-center transition-all group active:scale-95"
            >
              <div className="w-11 h-11 rounded-full bg-[#09262c] text-[#00f0ff] flex items-center justify-center mb-1.5 shadow-sm group-hover:scale-105 transition-transform">
                <Gift className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-300 group-hover:text-white">
                {t('rewardAlerts')}
              </span>
            </button>

            {/* Referrals */}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
                onOpenReferrals?.();
              }}
              className="flex flex-col items-center justify-center p-3 rounded-2xl bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] text-center transition-all group active:scale-95"
            >
              <div className="w-11 h-11 rounded-full bg-[#09262c] text-[#00f0ff] flex items-center justify-center mb-1.5 shadow-sm group-hover:scale-105 transition-transform">
                <Users className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-300 group-hover:text-white">
                Referrals
              </span>
            </button>

            {/* Stocks */}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
                onOpenStocks?.();
              }}
              className="flex flex-col items-center justify-center p-3 rounded-2xl bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] text-center transition-all group active:scale-95"
            >
              <div className="w-11 h-11 rounded-full bg-[#09262c] text-[#00f0ff] flex items-center justify-center mb-1.5 shadow-sm group-hover:scale-105 transition-transform">
                <CandlestickChart className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-slate-300 group-hover:text-white">
                Stocks
              </span>
            </button>
          </div>
        </div>

        {/* Card: Dedicated Portals & Routing */}
        <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3">
          <h3 className="text-base font-bold text-white tracking-tight">Ecosystem & Portals</h3>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {onOpenLanding && (
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onClose();
                  onOpenLanding();
                }}
                className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#1c2430] hover:bg-[#232f3f] border border-[#2b3749] text-left transition-all"
              >
                <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/15 text-[#00f0ff] flex items-center justify-center shrink-0">
                  <Home className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">Landing Page</span>
                  <span className="text-[10px] text-slate-400 font-mono">/home</span>
                </div>
              </button>
            )}

            {onOpenDeveloper && (
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onClose();
                  onOpenDeveloper();
                }}
                className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#1c2430] hover:bg-[#232f3f] border border-[#2b3749] text-left transition-all"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0">
                  <Code2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-amber-300 block">Developer</span>
                  <span className="text-[10px] text-slate-400 font-mono">/developer</span>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Recent Transactions (Screenshot 1) */}
        <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-4">
          <div
            onClick={() => {
              onClose();
              onOpenHistory?.();
            }}
            className="flex items-center justify-between cursor-pointer"
          >
            <h3 className="text-base font-bold text-white tracking-tight">{t('recentTransactions')}</h3>
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </div>

          <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
            <span className="text-xs text-slate-400">{t('noTransactionRecord')}</span>

            {activeAccount && (
              <a
                href={`${currentNetwork.blockExplorerUrl}/address/${activeAccount.address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] text-xs font-medium text-slate-300 hover:text-white transition-all"
              >
                <span>🌐 {t('viewInExplorer')}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Floating Bottom Pill: Search (Screenshot 1) */}
      <div className="fixed bottom-6 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onClose();
          }}
          className="pointer-events-auto flex items-center justify-center gap-2 px-8 py-3.5 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] rounded-full shadow-2xl text-sm font-semibold text-slate-300 hover:text-white transition-all active:scale-95"
        >
          <Search className="w-4 h-4 text-slate-400" />
          <span>{t('search')}</span>
        </button>
      </div>

      {/* Support / Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Headphones className="w-5 h-5 text-[#00f0ff]" />
                <span>{t('customerSupport')}</span>
              </h3>
              <button
                onClick={() => setShowHelpModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Need assistance with your multi-chain wallet, gas fees, or token swaps? Our 24/7 security team is ready to assist.
            </p>

            <div className="p-3 bg-[#0e1218] rounded-2xl border border-[#212835] space-y-1 text-xs font-mono text-slate-400">
              <div>Email: support@bitget.com</div>
              <div>Help Center: bitget.com/support</div>
            </div>

            <button
              onClick={() => setShowHelpModal(false)}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all text-center"
            >
              {t('done')}
            </button>
          </div>
        </div>
      )}

      {/* Notification Modal */}
      <NotificationModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
      />
    </div>
  );
};
