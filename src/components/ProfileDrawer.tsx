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
  Download,
  Smartphone,
  CheckCircle2,
  Info,
  LogOut,
  Lock,
  Home,
  FileText,
  Blocks
} from 'lucide-react';
import { NotificationModal } from './NotificationModal';
import { ExitAppModal } from './ExitAppModal';
import { usePWAInstall } from '../hooks/usePWAInstall';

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
  const { activeAccount, tokens, activeNetworkId, settings, setAppLanguage, formatCurrency, totalPortfolioUsd, lock, t } = useWallet();
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showApkModal, setShowApkModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);
  const [showInstallHint, setShowInstallHint] = useState(false);
  const { isInstallable, isIOS, install } = usePWAInstall();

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
                onClose();
                window.dispatchEvent(new CustomEvent('open_customer_support'));
              }}
              title={settings.language === 'id' ? 'Layanan Pelanggan & Telegram CS' : 'Customer Support & Telegram CS'}
              className="p-2 rounded-full hover:bg-[#161c24] hover:text-[#229ED9] transition-colors"
            >
              <Headphones className="w-5 h-5 text-[#229ED9]" />
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
                onOpenSettings();
              }}
              title={settings.language === 'id' ? 'Pengaturan' : 'Settings'}
              className="p-2 rounded-full hover:bg-[#161c24] hover:text-white transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                setShowExitModal(true);
              }}
              title={settings.language === 'id' ? 'Keluar dari Aplikasi' : 'Exit Application'}
              className="p-2 rounded-full hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
            >
              <LogOut className="w-5 h-5" />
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
            <span className="text-[#00f0ff] text-[11px] font-semibold">{t('active')}</span>
          </div>
        </div>

        {/* Card: Language Switcher (Global ID / EN) */}
        <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-3xl flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#1c2430] border border-[#2b3749] flex items-center justify-center text-sm">
              🌐
            </div>
            <div>
              <div className="text-xs font-bold text-white tracking-tight">
                {t('language')}
              </div>
              <div className="text-[10px] text-slate-400">
                {settings.language === 'id' ? 'Bahasa Indonesia aktif' : 'English active'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#0d1117] p-1 rounded-2xl border border-[#212835]">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setAppLanguage('id');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1 cursor-pointer active:scale-95 ${
                settings.language === 'id'
                  ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>🇮🇩</span>
              <span>ID</span>
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setAppLanguage('en');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1 cursor-pointer active:scale-95 ${
                settings.language === 'en'
                  ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>🇺🇸</span>
              <span>EN</span>
            </button>
          </div>
        </div>

        {/* APK & PWA Install Section with Official Cyber Shiba Logo */}
        <div className="p-4 bg-gradient-to-r from-[#0d1f2d] via-[#102a3a] to-[#0d1829] border border-cyan-500/40 rounded-3xl flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/baserocky-192.png?v=17"
              alt="BaseRocky Logo"
              className="w-12 h-12 rounded-2xl border border-cyan-500/50 object-cover shrink-0 shadow-md bg-[#0a101d]"
            />
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                <span>BaseRocky App (APK / PWA)</span>
                <span className="px-1.5 py-0.5 rounded text-[9px] bg-cyan-500/20 text-cyan-300 font-mono border border-cyan-500/30">
                  {t('officialLogoActive')}
                </span>
              </h4>
              <p className="text-[11px] text-slate-300 truncate">
                {t('installAppPhoneDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              setShowApkModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:opacity-90 text-black font-black text-xs flex items-center gap-1.5 shadow-md active:scale-95 shrink-0 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{t('installApp')}</span>
          </button>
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
                {settings.language === 'id' ? 'Referral' : 'Referrals'}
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
                {settings.language === 'id' ? 'Saham' : 'Stocks'}
              </span>
            </button>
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

        {/* Card 4: Exit & Security Control */}
        <div className="p-4 bg-gradient-to-r from-[#171b26] to-[#121620] border border-[#232f42] rounded-3xl space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              <LogOut className="w-4 h-4 text-cyan-400" />
              <span>{settings.language === 'id' ? 'Keluar & Keamanan' : 'Exit & Security'}</span>
            </h3>
            <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Non-Custodial</span>
            </span>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {settings.language === 'id'
              ? 'Kunci sesi dompet atau buka panduan untuk kembali ke halaman depan layar HP Anda secara aman.'
              : 'Lock your wallet session or view the guide to safely return to your phone home screen.'}
          </p>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onClose();
                lock();
              }}
              className="py-2.5 px-3 rounded-2xl bg-[#1c2430] hover:bg-[#253246] border border-[#2b3749] text-xs font-bold text-rose-400 hover:text-rose-300 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{settings.language === 'id' ? 'Kunci Dompet' : 'Lock Wallet'}</span>
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                setShowExitModal(true);
              }}
              className="py-2.5 px-3 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-bold text-cyan-300 hover:text-white flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{settings.language === 'id' ? 'Keluar Aplikasi' : 'Exit App'}</span>
            </button>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
              window.dispatchEvent(new CustomEvent('open_block_explorer'));
            }}
            className="w-full py-2.5 px-3 rounded-2xl bg-[#101c2d] hover:bg-[#16273d] border border-[#00f0ff]/30 text-xs font-bold text-[#00f0ff] hover:text-cyan-200 flex items-center justify-between transition-all active:scale-95 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Blocks className="w-4 h-4" />
              <span>RockyScan Block Explorer</span>
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
              window.dispatchEvent(new CustomEvent('open-whitepaper-modal'));
            }}
            className="w-full py-2.5 px-3 rounded-2xl bg-[#1c2430] hover:bg-[#253246] border border-emerald-500/30 text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center justify-between transition-all active:scale-95 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span>{settings.language === 'id' ? 'Baca Whitepaper Resmi v2.1' : 'Read Official Whitepaper v2.1'}</span>
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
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
              {t('needAssistance')}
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

      {/* APK & PWA Official Logo Installation Modal */}
      {showApkModal && (
        <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121721] border border-cyan-500/40 rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl relative text-left">
            <button
              onClick={() => setShowApkModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-white bg-slate-800/80 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 pt-1">
              <img
                src="/baserocky-192.png?v=17"
                alt="BaseRocky Official Mascot"
                className="w-14 h-14 rounded-2xl border-2 border-cyan-400 object-cover shadow-lg shadow-cyan-500/20"
              />
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-1.5">
                  <span>BaseRocky Wallet</span>
                </h3>
                <span className="text-xs text-emerald-400 font-medium flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('officialLogoActive')}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 text-xs text-cyan-200 space-y-2">
              <div className="font-bold flex items-center gap-1.5 text-cyan-300">
                <Info className="w-4 h-4 shrink-0" />
                <span>{t('whyLogoNotAppearing')}</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {settings.language === 'id'
                  ? 'Jika Anda memasang shortcut sebelumnya saat file gambar masih dalam pembaharuan, Android menyimpan cache ikon lama.'
                  : 'If you installed a previous shortcut while graphic assets were being updated, your device may have cached the older icon.'}
              </p>
              <div className="text-[11px] text-slate-200 bg-black/40 p-2.5 rounded-xl border border-slate-700/60 space-y-1">
                <div className="font-semibold text-white">
                  {settings.language === 'id' ? 'Cara Memasang / Memperbarui:' : 'How to Install / Update:'}
                </div>
                <div>
                  {settings.language === 'id'
                    ? '1. Hapus ikon BaseRocky lama dari layar utama HP Anda (jika ada).'
                    : '1. Remove any outdated BaseRocky shortcut from your home screen (if any).'}
                </div>
                <div>
                  {settings.language === 'id'
                    ? '2. Klik tombol Pasang Sekarang di bawah atau buka menu browser (titik tiga) ➔ Tambahkan ke Layar Utama (Install App).'
                    : '2. Tap the Install Now button below or browser menu ➔ Add to Home Screen (Install App).'}
                </div>
                <div>
                  {settings.language === 'id'
                    ? '3. Ikon resmi BaseRocky Wallet (Lambang Puncak Rocky Biru Elektrik) akan langsung tampil di layar utama HP Anda!'
                    : '3. The official BaseRocky Wallet logo (Electric Blue Rocky Mountain emblem) will appear directly on your home screen!'}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  NativeBridge.hapticFeedback('medium');
                  const installed = isInstallable
                    ? await install()
                    : await NativeBridge.promptInstallPWA();
                  if (installed) {
                    setInstallSuccess(true);
                    setShowInstallHint(false);
                    setTimeout(() => setShowApkModal(false), 2000);
                  } else {
                    setShowInstallHint(true);
                  }
                }}
                className="w-full py-3 bg-gradient-to-r from-emerald-400 via-cyan-400 to-teal-400 text-black font-black text-xs rounded-2xl shadow-lg hover:opacity-90 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>
                  {installSuccess
                    ? (settings.language === 'id' ? 'Berhasil Terpasang!' : 'Successfully Installed!')
                    : (settings.language === 'id' ? 'Pasang Sekarang ke Layar Utama' : 'Install to Home Screen Now')}
                </span>
              </button>

              {showInstallHint && (
                <div className="p-3 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 text-[11px] text-emerald-200 leading-relaxed space-y-1">
                  {isIOS ? (
                    <>
                      <div className="font-bold text-emerald-300">
                        {settings.language === 'id' ? 'Panduan iPhone / iPad (Safari):' : 'iPhone / iPad Guide (Safari):'}
                      </div>
                      <div>
                        {settings.language === 'id' ? (
                          <>1. Ketuk tombol <b>Bagikan (Share)</b> di bilah bawah Safari.</>
                        ) : (
                          <>1. Tap the <b>Share</b> button on Safari&apos;s bottom bar.</>
                        )}
                      </div>
                      <div>
                        {settings.language === 'id' ? (
                          <>2. Pilih <b>&quot;Tambahkan ke Layar Utama&quot;</b> lalu tekan Tambah.</>
                        ) : (
                          <>2. Select <b>&quot;Add to Home Screen&quot;</b> and tap Add.</>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-bold text-emerald-300">
                        {settings.language === 'id' ? 'Panduan Browser Android (Chrome/Edge):' : 'Android Browser Guide (Chrome/Edge):'}
                      </div>
                      <div>
                        {settings.language === 'id' ? (
                          <>1. Ketuk ikon <b>titik tiga (⋮)</b> di pojok kanan atas browser.</>
                        ) : (
                          <>1. Tap the <b>three-dots (⋮)</b> menu icon at the top-right corner.</>
                        )}
                      </div>
                      <div>
                        {settings.language === 'id' ? (
                          <>2. Pilih <b>&quot;Instal aplikasi&quot;</b> atau <b>&quot;Tambahkan ke Layar Utama&quot;</b>.</>
                        ) : (
                          <>2. Select <b>&quot;Install app&quot;</b> or <b>&quot;Add to Home screen&quot;</b>.</>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowApkModal(false)}
                className="w-full py-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-2xl transition-colors cursor-pointer"
              >
                {settings.language === 'id' ? 'Tutup' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Modal */}
      <NotificationModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
      />

      {/* Exit Application & Phone Home Screen Modal */}
      <ExitAppModal
        isOpen={showExitModal}
        onClose={() => setShowExitModal(false)}
      />
    </div>
  );
};
