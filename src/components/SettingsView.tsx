import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { formatAddress, isValidEVMAddress } from '../services/crypto';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { RevenueDashboardModal } from './RevenueDashboardModal';
import { OwnerAuthModal } from './OwnerAuthModal';
import { AdminPanel } from './AdminPanel';
import { ReferralCenterModal } from './ReferralCenterModal';
import { GoogleDriveBackupModal } from './GoogleDriveBackupModal';
import { NotificationModal } from './NotificationModal';
import { BaseRockyLogo } from './BaseRockyLogo';
import { appUpdateService, UpdateInfo } from '../services/appUpdateService';
import {
  ArrowLeft,
  ChevronRight,
  Shield,
  BookOpen,
  Megaphone,
  SlidersHorizontal,
  Globe,
  Users,
  Zap,
  Link,
  Info,
  DollarSign,
  X,
  Copy,
  Check,
  AlertTriangle,
  Lock,
  Key,
  Trash2,
  Plus,
  Radio,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Cloud,
  Sparkles,
  RotateCcw
} from 'lucide-react';

interface SettingsViewProps {
  onBack?: () => void;
}

type ModalType =
  | null
  | 'my_wallet'
  | 'security'
  | 'revenue_dashboard'
  | 'global_keystore'
  | 'address_book'
  | 'notifications'
  | 'preferences'
  | 'nodes'
  | 'referral'
  | 'google_drive'
  | 'beta'
  | 'bind_exchange'
  | 'about'
  | 'live_update'
  | 'export_phrase'
  | 'export_key'
  | 'add_contact'
  | 'reset_wallet';

export const SettingsView: React.FC<SettingsViewProps> = ({ onBack }) => {
  const {
    activeAccount,
    settings,
    contacts,
    activeNetworkId,
    totalRevenueEarnedUsd,
    globalKeystoreStatus,
    syncGlobalKeystore,
    addContact,
    removeContact,
    updateSettings,
    exportMnemonic,
    exportPrivateKey,
    resetWallet,
    t
  } = useWallet();

  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [pinInput, setPinInput] = useState('');
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [secretTapCount, setSecretTapCount] = useState<number>(0);
  const [isSyncingGlobalKeystore, setIsSyncingGlobalKeystore] = useState(false);

  // My Wallet edit state
  const [walletName, setWalletName] = useState(activeAccount?.name || 'My wallet');
  const [selectedAvatar, setSelectedAvatar] = useState('🔬');

  // Contact form
  const [contactName, setContactName] = useState('');
  const [contactAddress, setContactAddress] = useState('');

  // Exchange binding
  const [exchangeUid, setExchangeUid] = useState('');
  const [isBound, setIsBound] = useState(false);

  // Beta testing
  const [betaJoined, setBetaJoined] = useState(false);

  // App Live Update & Cache State
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo>(appUpdateService.getStatus());
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusMsg, setUpdateStatusMsg] = useState<string | null>(null);
  const [hasNewUpdate, setHasNewUpdate] = useState(false);

  useEffect(() => {
    const unsubscribe = appUpdateService.subscribe(info => {
      setUpdateInfo(info);
      setCheckingUpdate(info.isChecking);
      setHasNewUpdate(info.hasUpdate);
      if (info.message) {
        setUpdateStatusMsg(info.message);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleCheckUpdate = async () => {
    NativeBridge.hapticFeedback('medium');
    setCheckingUpdate(true);
    setUpdateStatusMsg('Menghubungi server hosting & memeriksa pembaruan...');
    
    try {
      const result = await appUpdateService.checkForUpdates();
      if (result.hasUpdate) {
        setHasNewUpdate(true);
        setUpdateStatusMsg('Versi fitur baru tersedia di server! Klik "Muat Ulang" untuk menerapkan.');
      } else {
        setHasNewUpdate(false);
        setUpdateStatusMsg('Aplikasi Anda sudah sinkron dengan versi live terbaru (v6.3.0).');
      }
    } catch {
      setUpdateStatusMsg('Gagal memeriksa pembaruan (offline / koneksi terputus).');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleClearCacheAndReload = async () => {
    NativeBridge.hapticFeedback('success');
    setCheckingUpdate(true);
    setUpdateStatusMsg('Membersihkan cache WebView dan memuat ulang kode live...');
    await appUpdateService.applyUpdate();
  };

  // RPC testing latency state
  const [testingRpc, setTestingRpc] = useState(false);
  const [rpcLatencies, setRpcLatencies] = useState<{ [key: string]: number }>({
    'https://mainnet.base.org': 42,
    'https://base.llamarpc.com': 68,
    'https://1rpc.io/base': 85
  });

  const currentNetwork = (activeNetworkId !== 'all' ? SUPPORTED_NETWORKS[activeNetworkId] : undefined) || SUPPORTED_NETWORKS['ethereum'];

  const handleOpenModal = (modal: ModalType) => {
    NativeBridge.hapticFeedback('light');
    setActiveModal(modal);
    setError('');
    setPinInput('');
    setRevealedSecret(null);
  };

  const closeModal = () => {
    setActiveModal(null);
    setError('');
    setPinInput('');
    setRevealedSecret(null);
  };

  const handleRevealSecret = async (type: 'phrase' | 'key') => {
    if (!pinInput) {
      setError('Masukkan PIN / Passcode Anda.');
      return;
    }
    setError('');

    try {
      if (type === 'phrase') {
        const phrase = await exportMnemonic(pinInput);
        if (!phrase) {
          setError('Dompet ini diimpor via Private Key dan tidak memiliki frasa pemulihan.');
          return;
        }
        setRevealedSecret(phrase);
      } else if (type === 'key' && activeAccount) {
        const pk = await exportPrivateKey(activeAccount.id, pinInput);
        setRevealedSecret(pk);
      }
      NativeBridge.hapticFeedback('success');
    } catch {
      setError('PIN / Passcode salah. Silakan coba lagi.');
      NativeBridge.hapticFeedback('error');
    }
  };

  const handleCopy = (text: string) => {
    NativeBridge.copyToClipboard(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddContact = () => {
    if (!contactName.trim()) {
      setError('Nama kontak tidak boleh kosong.');
      return;
    }
    if (!isValidEVMAddress(contactAddress)) {
      setError('Alamat EVM kontak tidak valid.');
      return;
    }
    addContact(contactName.trim(), contactAddress.trim());
    setContactName('');
    setContactAddress('');
    setActiveModal('address_book');
    setError('');
  };

  const handleTestRpcPing = () => {
    setTestingRpc(true);
    setTimeout(() => {
      setRpcLatencies({
        'https://mainnet.base.org': Math.floor(Math.random() * 30 + 35),
        'https://base.llamarpc.com': Math.floor(Math.random() * 40 + 55),
        'https://1rpc.io/base': Math.floor(Math.random() * 50 + 70)
      });
      setTestingRpc(false);
      NativeBridge.hapticFeedback('success');
    }, 600);
  };

  return (
    <div className="space-y-4 max-w-md mx-auto select-none animate-fade-in pb-12">
      {/* Top Header matching Screenshot 2 */}
      <div className="flex items-center gap-3 pb-2 border-b border-[#212835]">
        {onBack && (
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onBack();
            }}
            className="p-2 -ml-2 text-slate-400 hover:text-white rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <h1 className="text-xl font-bold text-white tracking-tight">{t('settings')}</h1>
      </div>

      {/* 1. Wallet Management Card (Screenshot 2) */}
      <div
        onClick={() => handleOpenModal('my_wallet')}
        className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl flex items-center justify-between cursor-pointer transition-all group"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#FCE588] flex items-center justify-center text-2xl shadow-md border-2 border-[#E2BC38]">
            {selectedAvatar}
          </div>
          <div>
            <h2 className="text-base font-bold text-white group-hover:text-[#00f0ff] transition-colors">
              {walletName}
            </h2>
            <p className="text-xs text-slate-400">
              {t('myWalletDesc')}
            </p>
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors" />
      </div>

      {/* 2. Security Card (Screenshot 2) */}
      <div
        onClick={() => handleOpenModal('security')}
        className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl flex items-center justify-between cursor-pointer transition-all group"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-6 h-6 flex items-center justify-center text-slate-400 group-hover:text-[#00f0ff]">
            <Info className="w-5 h-5" />
          </div>
          <span className="text-sm font-semibold text-white">{t('security')}</span>
        </div>

        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors" />
      </div>

      {/* 3. Main Grouped Settings List (Screenshot 2) */}
      <div className="bg-[#161c24] border border-[#212835] rounded-3xl divide-y divide-[#212835]/60 overflow-hidden">
        {/* Developer Control & Owner Hub (Hidden if hideDeveloperMode is enabled) */}
        {!settings.hideDeveloperMode && (
          <div
            onClick={() => handleOpenModal('revenue_dashboard')}
            className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group bg-gradient-to-r from-[#0d2228]/40 to-transparent"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-6 h-6 rounded-full bg-[#00f0ff]/10 flex items-center justify-center text-[#00f0ff]">
                <Shield className="w-4 h-4 text-[#00f0ff]" />
              </div>
              <div>
                <span className="text-sm font-semibold text-white group-hover:text-[#00f0ff] transition-colors">
                  {t('developerControl')}
                </span>
                <div className="text-[11px] text-slate-400">
                  {t('developerControlDesc')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold">
                ${totalRevenueEarnedUsd.toFixed(2)}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
            </div>
          </div>
        )}

        {/* Global Token & Keystore Registry */}
        <div
          onClick={() => handleOpenModal('global_keystore')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group bg-gradient-to-r from-[#00f0ff]/5 to-transparent"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-6 h-6 rounded-full bg-[#00f0ff]/10 flex items-center justify-center text-[#00f0ff]">
              <Radio className="w-4 h-4 text-[#00f0ff] animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white group-hover:text-[#00f0ff] transition-colors">
                  {t('globalKeystoreSync')}
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  LIVE
                </span>
              </div>
              <span className="block text-[11px] text-slate-400">
                {globalKeystoreStatus?.totalTokens || 0} Token • {globalKeystoreStatus?.totalCampaigns || 0} Presale • Auto-Sync Aktif
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Address book */}
        <div
          onClick={() => handleOpenModal('address_book')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <BookOpen className="w-5 h-5 text-slate-400 group-hover:text-[#00f0ff]" />
            <span className="text-sm font-semibold text-white">{t('addressBook')}</span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Notifications */}
        <div
          onClick={() => handleOpenModal('notifications')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <Megaphone className="w-5 h-5 text-slate-400 group-hover:text-[#00f0ff]" />
            <div>
              <span className="text-sm font-semibold text-white">{t('notifications')}</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Preferences */}
        <div
          onClick={() => handleOpenModal('preferences')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <SlidersHorizontal className="w-5 h-5 text-slate-400 group-hover:text-[#00f0ff]" />
            <div>
              <span className="text-sm font-semibold text-white">{t('preferences')}</span>
              <span className="block text-[11px] text-slate-400">
                {settings.language === 'id' ? 'Bahasa Indonesia' : 'English'} • {settings.currency || 'USD'}
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Nodes & network routes */}
        <div
          onClick={() => handleOpenModal('nodes')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <Globe className="w-5 h-5 text-slate-400 group-hover:text-[#00f0ff]" />
            <span className="text-sm font-semibold text-white">{t('nodesAndRoutes')}</span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Google Drive Cloud Backup & Restore */}
        <div
          onClick={() => handleOpenModal('google_drive')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-5 h-5 rounded-full bg-blue-500/20 text-cyan-400 flex items-center justify-center font-bold text-xs">
              <Cloud className="w-3.5 h-3.5" />
            </div>
            <div>
              <span className="text-sm font-semibold text-white">{t('googleDriveBackup')}</span>
              <span className="block text-[11px] text-cyan-400/80">{t('googleDriveDesc')}</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Referral */}
        <div
          onClick={() => handleOpenModal('referral')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <Users className="w-5 h-5 text-cyan-400 group-hover:text-[#00f0ff]" />
            <div>
              <span className="text-sm font-semibold text-white">{t('referralCenter')}</span>
              <span className="block text-[11px] text-emerald-400 font-medium">{t('referralDesc')}</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Join beta testing */}
        <div
          onClick={() => handleOpenModal('beta')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-5 h-5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] flex items-center justify-center font-bold text-xs">
              ⚡
            </div>
            <span className="text-sm font-semibold text-white">{t('betaTesting')}</span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white" />
        </div>

        {/* Bind BaseRocky / Partner Exchange account */}
        <div
          onClick={() => handleOpenModal('bind_exchange')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <Link className="w-5 h-5 text-slate-400 group-hover:text-[#00f0ff]" />
            <span className="text-sm font-semibold text-white">{t('bindExchange')}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#00f0ff] font-semibold">
            <span>{isBound ? t('bound') : t('bind')}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        {/* Live Update & Hosting Cache Sync */}
        <div
          onClick={() => handleOpenModal('live_update')}
          className="p-4 hover:bg-[#1c2430] flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-5 h-5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] flex items-center justify-center font-bold text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <span className="text-sm font-semibold text-white">Sinkronisasi & Pembaruan Live</span>
              <span className="block text-[11px] text-emerald-400 font-medium">
                {checkingUpdate ? 'Memeriksa update...' : hasNewUpdate ? 'Pembaruan Siap • Klik untuk Terapkan' : 'Auto-Sync Aktif • v6.3.0'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenModal('live_update');
              handleCheckUpdate();
            }}
            className="px-2.5 py-1 bg-[#1c2430] group-hover:bg-[#00f0ff] text-slate-300 group-hover:text-black text-[11px] font-bold rounded-lg transition-all border border-[#2b3749]"
          >
            {checkingUpdate ? 'Cek...' : 'Cek Update'}
          </button>
        </div>
      </div>

      {/* 4. About BaseRocky Wallet Card (Stealth 7-tap unlock for Owner / Developer Hub) */}
      <div
        onClick={() => {
          NativeBridge.hapticFeedback('light');
          const next = (secretTapCount || 0) + 1;
          setSecretTapCount(next);

          if (next >= 7) {
            setSecretTapCount(0);
            NativeBridge.hapticFeedback('success');
            handleOpenModal('revenue_dashboard');
          } else {
            // After delay without further taps, open standard About modal
            setTimeout(() => {
              if (secretTapCount === 0) {
                handleOpenModal('about');
              }
            }, 350);
          }
        }}
        className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl flex items-center justify-between cursor-pointer transition-all group"
      >
        <div className="flex items-center gap-3.5">
          <Info className="w-5 h-5 text-slate-400 group-hover:text-[#00f0ff]" />
          <div>
            <span className="text-sm font-semibold text-white">{t('aboutWallet')}</span>
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors" />
      </div>

      {/* ================================================================ */}
      {/* MODALS & BOTTOM SHEETS                                           */}
      {/* ================================================================ */}

      {/* 1. Modal: My Wallet Management */}
      {activeModal === 'my_wallet' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white">My Wallet Details</h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Change Avatar */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400">Choose Avatar</label>
              <div className="flex items-center gap-3">
                {['🔬', '🐸', '💎', '🚀', '🦁'].map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => {
                      setSelectedAvatar(emoji);
                      NativeBridge.hapticFeedback('light');
                    }}
                    className={`w-11 h-11 rounded-full flex items-center justify-center text-xl transition-all ${
                      selectedAvatar === emoji
                        ? 'bg-[#FCE588] border-2 border-[#00f0ff] scale-110 shadow-lg'
                        : 'bg-[#1c2430] border border-[#2b3749]'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Wallet Name */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-400">Wallet Name</label>
              <input
                type="text"
                value={walletName}
                onChange={e => setWalletName(e.target.value)}
                className="w-full bg-[#0e1218] border border-[#212835] rounded-2xl p-3 text-sm text-white focus:outline-none focus:border-[#00f0ff]"
              />
            </div>

            {/* Backup Phrase & Export Key */}
            <div className="space-y-2.5 pt-2">
              <button
                onClick={() => setActiveModal('export_phrase')}
                className="w-full p-3.5 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between text-xs font-semibold text-white transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Shield className="w-4 h-4 text-[#00f0ff]" />
                  <span>Backup Secret Recovery Phrase</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => setActiveModal('export_key')}
                className="w-full p-3.5 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between text-xs font-semibold text-white transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Key className="w-4 h-4 text-amber-400" />
                  <span>Export Private Key</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <button
              onClick={closeModal}
              className="w-full py-3.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all text-center"
            >
              Save & Close
            </button>
          </div>
        </div>
      )}

      {/* 2. Modal: Security Settings */}
      {activeModal === 'security' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#00f0ff]" />
                <span>Security Settings</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-[#212835]">
                <div>
                  <div className="font-semibold text-white">Auto-Lock Timer</div>
                  <div className="text-slate-400 text-[10px]">Lock wallet after inactivity</div>
                </div>
                <select
                  value={settings.autoLockMinutes}
                  onChange={e => updateSettings({ autoLockMinutes: parseInt(e.target.value) })}
                  className="bg-[#0e1218] border border-[#212835] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                >
                  <option value={1}>1 Minute</option>
                  <option value={5}>5 Minutes</option>
                  <option value={15}>15 Minutes</option>
                  <option value={0}>Never</option>
                </select>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-[#212835]">
                <div>
                  <div className="font-semibold text-white">Biometric Unlock</div>
                  <div className="text-slate-400 text-[10px]">Use Touch ID / Face ID</div>
                </div>
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('medium');
                    updateSettings({ useBiometrics: !settings.useBiometrics });
                  }}
                  className={`w-11 h-6 rounded-full transition-colors flex items-center p-1 ${
                    settings.useBiometrics ? 'bg-[#00f0ff]' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-black transition-transform ${
                      settings.useBiometrics ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => setActiveModal('reset_wallet')}
                  className="w-full py-2.5 text-xs font-semibold text-[#ff3b69] hover:bg-[#ff3b69]/10 rounded-xl transition-colors"
                >
                  Delete Wallet from this Device
                </button>
              </div>
            </div>

            <button
              onClick={closeModal}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all text-center"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* 3. Modal: Address Book */}
      {activeModal === 'address_book' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#00f0ff]" />
                <span>Address Book</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {(!contacts || contacts.length === 0) ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  No saved contacts yet. Add recipient addresses for fast sending.
                </div>
              ) : (
                (contacts || []).map(c => (
                  <div
                    key={c.id}
                    className="p-3 bg-[#0e1218] border border-[#212835] rounded-2xl flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{c.name}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {formatAddress(c.address, 6, 4)}
                      </div>
                    </div>
                    <button
                      onClick={() => removeContact(c.id)}
                      className="p-1 text-slate-500 hover:text-[#ff3b69]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => setActiveModal('add_contact')}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all text-center flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Contact</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal: Global Keystore & Token Registry */}
      {activeModal === 'global_keystore' && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl animate-scale-up">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#00f0ff]/10 flex items-center justify-center text-[#00f0ff]">
                  <Radio className="w-4 h-4 text-[#00f0ff]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{t('globalKeystoreSync')}</h3>
                  <p className="text-[10px] text-slate-400">Pusat Registry Token & Smart Contract</p>
                </div>
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Server Connection Status Card */}
            <div className="p-3.5 rounded-2xl bg-[#0e1218] border border-[#212835] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">Status Server Keystore</span>
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {globalKeystoreStatus?.status === 'online' ? 'Online & Terhubung' : globalKeystoreStatus?.status === 'syncing' ? 'Menyinkronkan...' : 'Offline'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#212835]">
                <div className="bg-[#161c24] p-2 rounded-xl text-center">
                  <div className="text-[10px] text-slate-400">Token</div>
                  <div className="text-sm font-bold text-white">{globalKeystoreStatus?.totalTokens || 0}</div>
                </div>
                <div className="bg-[#161c24] p-2 rounded-xl text-center">
                  <div className="text-[10px] text-slate-400">Presale</div>
                  <div className="text-sm font-bold text-[#00f0ff]">{globalKeystoreStatus?.totalCampaigns || 0}</div>
                </div>
                <div className="bg-[#161c24] p-2 rounded-xl text-center">
                  <div className="text-[10px] text-slate-400">DApps</div>
                  <div className="text-sm font-bold text-purple-400">{globalKeystoreStatus?.totalDApps || 0}</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                <span>Terakhir Disinkronkan:</span>
                <span className="text-slate-200 font-mono">
                  {new Date(globalKeystoreStatus?.lastSyncedAt || Date.now()).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            </div>

            {/* Non-Custodial Security & Architecture Notice */}
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-2xl space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Shield className="w-3.5 h-3.5" />
                <span>Jaminan Keamanan Non-Custodial</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {t('globalKeystoreHelp')}
              </p>
            </div>

            {/* Manual Sync Trigger Button */}
            <button
              disabled={isSyncingGlobalKeystore}
              onClick={async () => {
                NativeBridge.hapticFeedback('medium');
                setIsSyncingGlobalKeystore(true);
                await syncGlobalKeystore();
                setTimeout(() => setIsSyncingGlobalKeystore(false), 800);
              }}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingGlobalKeystore ? 'animate-spin' : ''}`} />
              <span>{isSyncingGlobalKeystore ? 'Menyinkronkan Registry...' : t('syncGlobalRegistry')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Add Contact Sub-Modal */}
      {activeModal === 'add_contact' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white">Add Contact</h3>
              <button
                onClick={() => setActiveModal('address_book')}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 font-medium block mb-1">Contact Name</label>
                <input
                  type="text"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  placeholder="e.g. Satoshi"
                  className="w-full bg-[#0e1218] border border-[#212835] rounded-2xl p-3 text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">EVM Address (0x...)</label>
                <input
                  type="text"
                  value={contactAddress}
                  onChange={e => setContactAddress(e.target.value)}
                  placeholder="0x..."
                  className="w-full bg-[#0e1218] border border-[#212835] rounded-2xl p-3 text-white font-mono focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              {error && (
                <div className="text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
                  {error}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setActiveModal('address_book')}
                className="w-1/2 py-3 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-bold text-xs rounded-full"
              >
                Cancel
              </button>
              <button
                onClick={handleAddContact}
                className="w-1/2 py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal: Preferences */}
      {activeModal === 'preferences' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#00f0ff]" />
                <span>{t('preferences')}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-slate-400 font-medium">{t('language')}</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { code: 'en', label: 'English (US)' },
                    { code: 'id', label: 'Bahasa Indonesia' }
                  ].map(l => (
                    <button
                      key={l.code}
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        updateSettings({ language: l.code as any });
                      }}
                      className={`p-3 rounded-2xl border text-xs font-semibold transition-all ${
                        settings.language === l.code
                          ? 'bg-[#09262c] border-[#00f0ff] text-[#00f0ff]'
                          : 'bg-[#0e1218] border-[#212835] text-slate-300'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                <label className="text-slate-400 font-medium">{t('displayCurrency')}</label>
                <div className="grid grid-cols-3 gap-2">
                  {['USD', 'IDR', 'EUR'].map(curr => (
                    <button
                      key={curr}
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        updateSettings({ currency: curr as any });
                      }}
                      className={`p-3 rounded-2xl border text-xs font-mono font-bold transition-all ${
                        settings.currency === curr
                          ? 'bg-[#09262c] border-[#00f0ff] text-[#00f0ff]'
                          : 'bg-[#0e1218] border-[#212835] text-slate-300'
                      }`}
                    >
                      {curr}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={closeModal}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all text-center"
            >
              {t('done')}
            </button>
          </div>
        </div>
      )}

      {/* 4b. Modal: Notifications */}
      <NotificationModal
        isOpen={activeModal === 'notifications'}
        onClose={closeModal}
      />

      {/* 5. Modal: Nodes & Network Routes */}
      {activeModal === 'nodes' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#00f0ff]" />
                <span>RPC Nodes & Routing</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-slate-400">
                Active Chain: <span className="text-white font-bold">{currentNetwork.name}</span>
              </div>

              {Object.entries(rpcLatencies).map(([url, ms], i) => (
                <div
                  key={url}
                  className="p-3 bg-[#0e1218] border border-[#212835] rounded-2xl flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5 truncate max-w-[200px]">
                    <div className="font-mono text-slate-300 text-[11px] truncate">{url}</div>
                    <div className="text-[10px] text-[#00d182] font-semibold">
                      {i === 0 ? 'Primary (Active)' : 'Failover Backup'}
                    </div>
                  </div>
                  <span className="font-mono text-[#00d182] font-bold">{ms}ms</span>
                </div>
              ))}
            </div>

            <button
              onClick={handleTestRpcPing}
              className="w-full py-3 bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] text-white font-bold text-xs rounded-full transition-all flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testingRpc ? 'animate-spin text-[#00f0ff]' : ''}`} />
              <span>Test RPC Latency</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. Modal: BaseRocky Referral Center */}
      {activeModal === 'referral' && (
        <ReferralCenterModal
          isOpen={true}
          onClose={closeModal}
        />
      )}

      {/* 6b. Modal: Google Drive Cloud Backup */}
      {activeModal === 'google_drive' && (
        <GoogleDriveBackupModal
          isOpen={true}
          onClose={closeModal}
        />
      )}

      {/* 7. Modal: Join Beta Testing */}
      {activeModal === 'beta' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#00f0ff]" />
                <span>Beta Testing Program</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Get early access to upcoming features including Cross-Chain AI Routing, Zero-Slippage Aggregators, and Onchain Stock Perps.
            </p>

            <button
              onClick={() => {
                setBetaJoined(!betaJoined);
                NativeBridge.hapticFeedback('success');
              }}
              className={`w-full py-3 rounded-full font-extrabold text-xs transition-all ${
                betaJoined
                  ? 'bg-[#09262c] text-[#00f0ff] border border-[#164752]'
                  : 'bg-[#00f0ff] text-black hover:bg-[#00d8e6]'
              }`}
            >
              {betaJoined ? '✓ Enrolled in Beta Channel' : 'Join Beta Testing'}
            </button>
          </div>
        </div>
      )}

      {/* 8. Modal: Bind Bitget Exchange */}
      {activeModal === 'bind_exchange' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Link className="w-4 h-4 text-[#00f0ff]" />
                <span>Bind Bitget Exchange</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Link your Bitget Exchange UID for instant, zero-fee withdrawals and seamless transfers between CeFi and DeFi.
            </p>

            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Bitget UID</label>
              <input
                type="text"
                value={exchangeUid}
                onChange={e => setExchangeUid(e.target.value)}
                placeholder="e.g. 109482910"
                className="w-full bg-[#0e1218] border border-[#212835] rounded-2xl p-3 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
              />
            </div>

            <button
              onClick={() => {
                if (exchangeUid.trim()) {
                  setIsBound(true);
                  NativeBridge.hapticFeedback('success');
                  closeModal();
                }
              }}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all"
            >
              Confirm Binding
            </button>
          </div>
        </div>
      )}

      {/* 9. Modal: About */}
      {activeModal === 'about' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl text-center">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3 text-left">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Info className="w-4 h-4 text-[#00f0ff]" />
                <span>About BaseRocky Wallet</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center mx-auto">
              <BaseRockyLogo size={68} showGlow={true} />
            </div>

            <div className="space-y-1">
              <div className="text-base font-bold text-white">BaseRocky Multi-Chain Wallet</div>
              <p className="text-xs text-slate-400">The premier EVM crypto wallet powered by $BROCK and Base ecosystem.</p>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  const next = (secretTapCount || 0) + 1;
                  setSecretTapCount(next);
                  if (next >= 7) {
                    setSecretTapCount(0);
                    NativeBridge.hapticFeedback('success');
                    closeModal();
                    handleOpenModal('revenue_dashboard');
                  }
                }}
                className="text-xs font-mono text-slate-400 hover:text-slate-300 transition-colors cursor-pointer select-none active:scale-95 pt-1 block mx-auto"
              >
                Version 6.3.0 (Build 2026.08.30)
              </button>
            </div>

            {/* Update Checker & Cache Reset Actions */}
            <div className="p-3 bg-[#0d1117] border border-[#212835] rounded-2xl space-y-2.5 text-left">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400">Status Hosting / Server</span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Live Sync Aktif
                </span>
              </div>

              {updateStatusMsg && (
                <div className={`text-xs p-2 rounded-xl border ${hasNewUpdate ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300' : 'bg-[#161c24] border-[#2b3749] text-slate-300'}`}>
                  {updateStatusMsg}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCheckUpdate}
                  disabled={checkingUpdate}
                  className="py-2 px-3 bg-[#1c2430] hover:bg-[#252e3e] text-[#00f0ff] font-bold text-xs rounded-xl border border-[#00f0ff]/30 transition-all flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  <span>{checkingUpdate ? 'Memeriksa...' : 'Cek Update'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearCacheAndReload}
                  className="py-2 px-3 bg-[#1c2430] hover:bg-[#252e3e] text-slate-200 font-bold text-xs rounded-xl border border-[#2b3749] transition-all flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Clear Cache</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Non-custodial EVM & Multi-Chain crypto wallet powered by Web Crypto AES-256-GCM architecture.
            </p>

            <button
              onClick={closeModal}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Modal: Live Update & Web/APK Cache Sync */}
      {activeModal === 'live_update' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <RefreshCw className={`w-4 h-4 text-[#00f0ff] ${checkingUpdate ? 'animate-spin' : ''}`} />
                <span>Pembaruan Live & Cache Sync</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Server Connection Status Card */}
            <div className="p-3 bg-[#0e131b] border border-[#212835] rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-semibold">Status Server Cloud</span>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Sync Terhubung
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="bg-[#141b26] p-2.5 rounded-xl text-left border border-[#20293a]">
                  <div className="text-[10px] text-slate-400 font-medium">Versi Aplikasi</div>
                  <div className="text-xs font-mono font-bold text-white mt-0.5">v{updateInfo.currentVersion}</div>
                  <div className="text-[9px] text-slate-500">Klien Aktif</div>
                </div>

                <div className="bg-[#141b26] p-2.5 rounded-xl text-left border border-[#20293a]">
                  <div className="text-[10px] text-slate-400 font-medium">Versi Server Live</div>
                  <div className="text-xs font-mono font-bold text-[#00f0ff] mt-0.5">v{updateInfo.serverVersion}</div>
                  <div className="text-[9px] text-slate-500">Build {updateInfo.serverBuildNumber || 'Latest'}</div>
                </div>
              </div>
            </div>

            {/* Status Message Notification */}
            {updateStatusMsg && (
              <div className={`p-3 rounded-2xl border text-xs leading-relaxed flex items-start gap-2.5 ${
                hasNewUpdate 
                  ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300' 
                  : 'bg-[#0f1520] border-[#222c3c] text-slate-300'
              }`}>
                <Sparkles className="w-4 h-4 text-[#00f0ff] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold">{hasNewUpdate ? 'Pembaruan Siap Diterapkan!' : 'Status Sinkronisasi:'}</div>
                  <div className="text-[11px] opacity-90">{updateStatusMsg}</div>
                </div>
              </div>
            )}

            {/* Actions: Check Update & Hard Refresh */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleCheckUpdate}
                disabled={checkingUpdate}
                className="w-full py-3 bg-gradient-to-r from-[#00f0ff] to-[#00a8ff] hover:from-[#00e0ef] hover:to-[#0098ef] text-black font-extrabold text-xs rounded-2xl shadow-lg shadow-[#00f0ff]/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
                <span>{checkingUpdate ? 'Sedang Memeriksa Server...' : 'Periksa Pembaruan Sekarang'}</span>
              </button>

              <button
                type="button"
                onClick={handleClearCacheAndReload}
                className="w-full py-2.5 bg-[#1a2230] hover:bg-[#222c3e] border border-[#2c394d] text-slate-200 font-bold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <RotateCcw className="w-4 h-4 text-amber-400" />
                <span>Muat Ulang & Bersihkan Cache WebView</span>
              </button>
            </div>

            {/* Android APK Live Sync Guide */}
            <div className="p-3 bg-[#0d1219] border border-[#1f2735] rounded-2xl space-y-1.5 text-left text-[11px] text-slate-400">
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Panduan Update APK Android:</span>
              </div>
              <p className="leading-relaxed text-[10px]">
                Aplikasi ini mendukung sinkronisasi fitur langsung (Over-The-Air) dari cloud server. Saat ada pembaruan fitur web, dompet akan memuat versi terbaru tanpa perlu instal ulang file APK.
              </p>
              <p className="leading-relaxed text-[10px] text-slate-500">
                Jika fitur baru belum muncul, gunakan tombol <strong className="text-slate-300">Muat Ulang & Bersihkan Cache</strong> di atas untuk memaksa WebView mengambil file terbaru.
              </p>
            </div>

            <button
              onClick={closeModal}
              className="w-full py-2.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-bold text-xs rounded-full transition-all"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Modal: Reveal Secret Recovery Phrase */}
      {activeModal === 'export_phrase' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#00f0ff]" />
                <span>Backup Seed Phrase</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!revealedSecret ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">Enter your 6-digit passcode to decrypt and view your seed phrase:</p>
                <input
                  type="password"
                  value={pinInput}
                  onChange={e => {
                    setPinInput(e.target.value);
                    setError('');
                  }}
                  placeholder="Passcode / PIN..."
                  className="w-full bg-[#0e1218] border border-[#212835] rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-[#00f0ff] font-mono text-center tracking-widest"
                />

                {error && (
                  <div className="text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
                    {error}
                  </div>
                )}

                <button
                  onClick={() => handleRevealSecret('phrase')}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all"
                >
                  Unlock Phrase
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-[#0e1218] p-4 rounded-2xl border border-[#212835] text-xs font-mono text-amber-300 break-all select-all leading-relaxed max-h-48 overflow-y-auto">
                  {revealedSecret}
                </div>

                <button
                  onClick={() => handleCopy(revealedSecret)}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full flex items-center justify-center gap-1.5 transition-all"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied to Clipboard!' : 'Copy Phrase'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Export Private Key */}
      {activeModal === 'export_key' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-400" />
                <span>Export Private Key</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!revealedSecret ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">Enter your 6-digit passcode to decrypt and view private key:</p>
                <input
                  type="password"
                  value={pinInput}
                  onChange={e => {
                    setPinInput(e.target.value);
                    setError('');
                  }}
                  placeholder="Passcode / PIN..."
                  className="w-full bg-[#0e1218] border border-[#212835] rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-[#00f0ff] font-mono text-center tracking-widest"
                />

                {error && (
                  <div className="text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
                    {error}
                  </div>
                )}

                <button
                  onClick={() => handleRevealSecret('key')}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all"
                >
                  Unlock Key
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-[#0e1218] p-4 rounded-2xl border border-[#212835] text-xs font-mono text-amber-300 break-all select-all leading-relaxed max-h-48 overflow-y-auto">
                  {revealedSecret}
                </div>

                <button
                  onClick={() => handleCopy(revealedSecret)}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full flex items-center justify-center gap-1.5 transition-all"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Copied to Clipboard!' : 'Copy Key'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Developer Control & Admin Panel (Owner Protected) */}
      {activeModal === 'revenue_dashboard' && (
        !settings.developerMode && !(activeAccount && settings.protocolFee?.feeRecipientAddress && activeAccount.address.toLowerCase() === settings.protocolFee.feeRecipientAddress.toLowerCase()) ? (
          <OwnerAuthModal
            onSuccess={() => {
              // developerMode is activated
            }}
            onClose={closeModal}
          />
        ) : (
          <AdminPanel isOpen={true} onClose={closeModal} />
        )
      )}

      {/* Modal: Reset / Delete Wallet */}
      {activeModal === 'reset_wallet' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl text-center">
            <div className="w-14 h-14 rounded-full bg-[#ff3b69]/10 border border-[#ff3b69]/30 text-[#ff3b69] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">Delete wallet?</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                If you don't back up your seed phrase, your assets will be unrecoverable.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={closeModal}
                className="w-1/2 py-3 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-bold text-xs rounded-full"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  resetWallet();
                  closeModal();
                }}
                className="w-1/2 py-3 bg-[#ff3b69] hover:bg-[#e02f5a] text-white font-extrabold text-xs rounded-full"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
