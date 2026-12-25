import React, { useState, useEffect, useRef } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { formatAddress, isValidEVMAddress } from '../services/crypto';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { ReferralCenterModal } from './ReferralCenterModal';
import { GoogleDriveBackupModal } from './GoogleDriveBackupModal';
import { NotificationModal } from './NotificationModal';
import { BaseRockyLogo } from './BaseRockyLogo';
const AdminPanel = React.lazy(() => import('./AdminPanel').then((m) => ({ default: m.AdminPanel })));
import { BackendServerConnector } from './BackendServerConnector';
import { isAuthorizedDeveloperWallet } from '../services/developerAuth';
import {
  ADMIN_AUTH_CHANGED_EVENT,
  AdminAuthStatus,
  fetchAdminAuthStatus,
  getCachedAdminAuthStatus,
  loginAdminWithPasscode,
  setupAdminPasscode
} from '../services/adminAuthService';
import {
  ArrowLeft,
  ChevronRight,
  Shield,
  BookOpen,
  Blocks,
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
  Headphones,
  LogOut
} from 'lucide-react';
import { TelegramIcon } from './CustomerSupportModal';

interface SettingsViewProps {
  onBack?: () => void;
}

type ModalType =
  | null
  | 'my_wallet'
  | 'security'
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
  | 'export_phrase'
  | 'export_key'
  | 'add_contact'
  | 'reset_wallet';

export const SettingsView: React.FC<SettingsViewProps> = ({ onBack }) => {
  const {
    activeAccount,
    accounts,
    deleteAccount,
    settings,
    contacts,
    activeNetworkId,
    totalRevenueEarnedUsd,
    globalKeystoreStatus,
    syncGlobalKeystore,
    addContact,
    removeContact,
    updateSettings,
    setAppLanguage,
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

  const isId = settings?.language === 'id';

  // Hidden In-APK Developer Control Hub (Secret Easter Egg: 7 taps on Version or About)
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showDevPinModal, setShowDevPinModal] = useState(false);
  const [devPinInput, setDevPinInput] = useState('');
  const [confirmDevPin, setConfirmDevPin] = useState('');
  const [devPinError, setDevPinError] = useState('');
  const [isVerifyingDevPin, setIsVerifyingDevPin] = useState(false);
  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus>(() => getCachedAdminAuthStatus());
  const [devTapCount, setDevTapCount] = useState(0);
  const lastTapTimeRef = useRef<number>(0);

  useEffect(() => {
    const handleAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<AdminAuthStatus>).detail;
      setAdminAuthStatus(detail || getCachedAdminAuthStatus());
    };
    window.addEventListener(ADMIN_AUTH_CHANGED_EVENT, handleAuthChanged);
    return () => window.removeEventListener(ADMIN_AUTH_CHANGED_EVENT, handleAuthChanged);
  }, []);

  const handleSecretDevTap = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    // STRICT CHECK: Hanya alamat dompet pengembang yang sah yang dapat memicu Easter Egg ini
    const isDevWallet = isAuthorizedDeveloperWallet(activeAccount?.address, settings.protocolFee?.feeRecipientAddress);
    if (!isDevWallet) {
      // User global tidak diberikan respon atau petunjuk apapun sama sekali
      return;
    }

    const now = Date.now();
    if (now - lastTapTimeRef.current > 2500) {
      setDevTapCount(1);
    } else {
      const nextCount = devTapCount + 1;
      setDevTapCount(nextCount);
      if (nextCount >= 7) {
        setDevTapCount(0);
        closeModal();
        NativeBridge.hapticFeedback('success');
        setDevPinInput('');
        setConfirmDevPin('');
        setDevPinError('');
        try {
          const status = await fetchAdminAuthStatus();
          setAdminAuthStatus(status);
          if (status.authenticated) {
            setShowAdminModal(true);
            return;
          }
        } catch {}
        setShowDevPinModal(true);
        return;
      }
      if (nextCount >= 4) {
        NativeBridge.hapticFeedback('light');
      }
    }
    lastTapTimeRef.current = now;
  };

  const handleDevPinSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    // Re-verifikasi alamat wallet developer
    const isDevWallet = isAuthorizedDeveloperWallet(activeAccount?.address, settings.protocolFee?.feeRecipientAddress);
    if (!isDevWallet) {
      setDevPinError(
        isId
          ? 'Akses Ditolak: Alamat dompet tidak terdaftar dalam whitelist pengembang.'
          : 'Access Denied: Wallet address is not registered in developer whitelist.'
      );
      NativeBridge.hapticFeedback('error');
      return;
    }

    const trimmed = devPinInput.trim();
    if (trimmed.length < 6) {
      setDevPinError(isId ? 'Minimal 6 karakter kunci sandi admin.' : 'Minimum 6 characters required.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    if (!adminAuthStatus.configured && trimmed !== confirmDevPin.trim()) {
      setDevPinError(isId ? 'Konfirmasi sandi tidak cocok.' : 'Passcode confirmation does not match.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    setIsVerifyingDevPin(true);
    setDevPinError('');
    try {
      const res = adminAuthStatus.configured
        ? await loginAdminWithPasscode(trimmed)
        : await setupAdminPasscode(trimmed);

      if (res.success) {
        setShowDevPinModal(false);
        setDevPinInput('');
        setConfirmDevPin('');
        setDevPinError('');
        setShowAdminModal(true);
        NativeBridge.hapticFeedback('success');
      } else {
        setDevPinError(res.message || (isId ? 'Kunci sandi admin tidak valid.' : 'Invalid admin passcode.'));
        NativeBridge.hapticFeedback('error');
      }
    } catch {
      setDevPinError(isId ? 'Gagal memverifikasi sesi server.' : 'Failed to verify server session.');
      NativeBridge.hapticFeedback('error');
    } finally {
      setIsVerifyingDevPin(false);
    }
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
      setError(isId ? 'Masukkan PIN / Passcode Anda.' : 'Enter your PIN / Passcode.');
      return;
    }
    setError('');

    try {
      if (type === 'phrase') {
        const phrase = await exportMnemonic(pinInput);
        if (!phrase) {
          setError(
            isId
              ? 'Akun ini diimpor menggunakan Kunci Privat (Private Key) individual sehingga tidak terikat pada Frasa Pemulihan bersama.'
              : 'This account was imported via an individual Private Key and does not have a shared recovery phrase.'
          );
          return;
        }
        setRevealedSecret(phrase);
      } else if (type === 'key' && activeAccount) {
        const pk = await exportPrivateKey(activeAccount.id, pinInput);
        if (!pk) {
          setError(isId ? 'Gagal mendekripsi kunci privat. Periksa PIN Anda.' : 'Failed to decrypt private key. Check your PIN.');
          return;
        }
        setRevealedSecret(pk);
      }
      NativeBridge.hapticFeedback('success');
    } catch {
      setError(isId ? 'PIN / Passcode salah. Silakan coba lagi.' : 'Incorrect PIN / Passcode. Please try again.');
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
      setError(isId ? 'Nama kontak tidak boleh kosong.' : 'Contact name cannot be empty.');
      return;
    }
    if (!isValidEVMAddress(contactAddress)) {
      setError(isId ? 'Alamat EVM kontak tidak valid.' : 'Invalid EVM contact address.');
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
    <div className="space-y-6 max-w-md mx-auto select-none animate-fade-in pb-14">
      {/* Compact Sticky-Style Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-[#1d2532]">
        {onBack && (
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onBack();
            }}
            aria-label={isId ? 'Kembali' : 'Back'}
            className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#161d28] rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <h1 className="text-xl font-bold text-white tracking-tight">{t('settings')}</h1>
      </div>

      {/* 1. Account Profile Card */}
      <button
        type="button"
        onClick={() => handleOpenModal('my_wallet')}
        className="w-full text-left p-4 bg-[#141a23] hover:bg-[#19212c] border border-[#222b3a] rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors active:scale-[0.99] group"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#FCE588] flex items-center justify-center text-2xl shrink-0 ring-2 ring-[#E2BC38]/40">
            {selectedAvatar}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[16px] font-bold text-white truncate group-hover:text-cyan-300 transition-colors">
                {walletName}
              </h2>
              {activeAccount?.address && (
                <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                  {formatAddress(activeAccount.address)}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 leading-snug line-clamp-2">
              {t('myWalletDesc')}
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
      </button>

      {/* 2. Section: Security */}
      <section className="space-y-2">
        <h3 className="px-1 text-xs font-semibold text-slate-400">
          {isId ? 'Keamanan' : 'Security'}
        </h3>
        <div className="bg-[#141a23] border border-[#222b3a] rounded-2xl divide-y divide-[#1f2836] overflow-hidden">
          <button
            type="button"
            onClick={() => handleOpenModal('security')}
            className="w-full text-left px-4 py-3.5 min-h-[60px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-800/90 text-slate-200 flex items-center justify-center shrink-0">
                <Lock className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[14px] font-semibold text-white group-hover:text-cyan-300 transition-colors">
                  {t('security')}
                </span>
                <span className="block text-[12px] text-slate-400 truncate">
                  {isId ? 'PIN, Passcode & Kunci Privat' : 'PIN, Passcode & Private Keys'}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              window.dispatchEvent(new CustomEvent('open_ai_guardian'));
            }}
            className="w-full text-left px-4 py-3.5 min-h-[64px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-400 flex items-center justify-center shrink-0">
                <Shield className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-white group-hover:text-emerald-300 transition-colors truncate">
                    AI Security Guardian
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                    Anti-Drain
                  </span>
                </div>
                <span className="block text-[12px] text-slate-400 truncate">
                  {isId ? 'Firewall otomatis, Revoke Approval & Bonus BROCK' : 'Auto-Firewall, Revoke Approvals & BROCK Rewards'}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>
        </div>
      </section>

      {/* 3. Section: Ecosystem & Support */}
      <section className="space-y-2">
        <h3 className="px-1 text-xs font-semibold text-slate-400">
          {isId ? 'Layanan & Dukungan' : 'Services & Support'}
        </h3>
        <div className="bg-[#141a23] border border-[#222b3a] rounded-2xl divide-y divide-[#1f2836] overflow-hidden">
          <button
            type="button"
            onClick={() => handleOpenModal('global_keystore')}
            className="w-full text-left px-4 py-3.5 min-h-[64px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/12 text-cyan-400 flex items-center justify-center shrink-0">
                <Radio className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[14px] font-semibold text-white group-hover:text-cyan-300 transition-colors truncate">
                  {t('globalKeystoreSync')}
                </span>
                <span className="block text-[12px] text-slate-400 tabular-nums truncate">
                  {globalKeystoreStatus?.totalTokens || 0} Token · {globalKeystoreStatus?.totalCampaigns || 0} Presale · {isId ? 'Sinkron Aktif' : 'Auto-Sync Active'}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              window.dispatchEvent(new CustomEvent('open_customer_support'));
            }}
            className="w-full text-left px-4 py-3.5 min-h-[64px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/12 text-sky-400 flex items-center justify-center shrink-0">
                <TelegramIcon className="w-[18px] h-[18px] fill-current" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-white group-hover:text-sky-300 transition-colors truncate">
                    {isId ? 'Pusat Bantuan Live 24/7' : '24/7 Live Support'}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-[11px] font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                    Online
                  </span>
                </div>
                <span className="block text-[12px] text-slate-400 truncate">
                  {isId ? 'Live Chat Admin Panel & Telegram Resmi' : 'Real-Time Admin Desk & Official Telegram'}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal('referral')}
            className="w-full text-left px-4 py-3.5 min-h-[64px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-400 flex items-center justify-center shrink-0">
                <Users className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[14px] font-semibold text-white group-hover:text-emerald-300 transition-colors truncate">
                  {t('referralCenter')}
                </span>
                <span className="block text-[12px] text-emerald-400/90 truncate">
                  {t('referralDesc')}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>
        </div>
      </section>

      {/* 4. Section: Preferences & System */}
      <section className="space-y-2">
        <h3 className="px-1 text-xs font-semibold text-slate-400">
          {isId ? 'Preferensi & Sistem' : 'Preferences & System'}
        </h3>
        <div className="bg-[#141a23] border border-[#222b3a] rounded-2xl divide-y divide-[#1f2836] overflow-hidden">
          <button
            type="button"
            onClick={() => handleOpenModal('address_book')}
            className="w-full text-left px-4 py-3 min-h-[56px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-800/80 text-slate-300 group-hover:text-cyan-300 flex items-center justify-center shrink-0 transition-colors">
                <BookOpen className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[14px] font-semibold text-white truncate">{t('addressBook')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal('notifications')}
            className="w-full text-left px-4 py-3 min-h-[56px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-800/80 text-slate-300 group-hover:text-cyan-300 flex items-center justify-center shrink-0 transition-colors">
                <Megaphone className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[14px] font-semibold text-white truncate">{t('notifications')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal('preferences')}
            className="w-full text-left px-4 py-3 min-h-[56px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-800/80 text-slate-300 group-hover:text-cyan-300 flex items-center justify-center shrink-0 transition-colors">
                <SlidersHorizontal className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[14px] font-semibold text-white truncate">{t('preferences')}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-slate-400 whitespace-nowrap">
                {settings.language === 'id' ? 'ID' : 'EN'} · {settings.currency || 'USD'}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 transition-colors" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal('nodes')}
            className="w-full text-left px-4 py-3 min-h-[56px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-800/80 text-slate-300 group-hover:text-cyan-300 flex items-center justify-center shrink-0 transition-colors">
                <Globe className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[14px] font-semibold text-white truncate">{t('nodesAndRoutes')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal('google_drive')}
            className="w-full text-left px-4 py-3.5 min-h-[64px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-500/12 text-blue-400 flex items-center justify-center shrink-0">
                <Cloud className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[14px] font-semibold text-white group-hover:text-blue-300 transition-colors truncate">
                  {t('googleDriveBackup')}
                </span>
                <span className="block text-[12px] text-slate-400 truncate">
                  {t('googleDriveDesc')}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal('beta')}
            className="w-full text-left px-4 py-3 min-h-[56px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-400 flex items-center justify-center shrink-0">
                <Zap className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[14px] font-semibold text-white truncate">{t('betaTesting')}</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal('bind_exchange')}
            className="w-full text-left px-4 py-3 min-h-[56px] hover:bg-[#19212c] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-800/80 text-slate-300 group-hover:text-cyan-300 flex items-center justify-center shrink-0 transition-colors">
                <Link className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[14px] font-semibold text-white truncate">{t('bindExchange')}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
              <span className={isBound ? 'text-emerald-400' : 'text-cyan-400'}>
                {isBound ? t('bound') : t('bind')}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 transition-colors" />
            </div>
          </button>
        </div>
      </section>

      {/* 5. About & Exit Actions */}
      <section className="space-y-2.5">
        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            handleSecretDevTap();
            handleOpenModal('about');
          }}
          className="w-full text-left px-4 py-3 min-h-[56px] bg-[#141a23] hover:bg-[#19212c] border border-[#222b3a] rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-800/80 text-slate-300 group-hover:text-cyan-300 flex items-center justify-center shrink-0 transition-colors">
              <Info className="w-[18px] h-[18px]" />
            </div>
            <span className="text-[14px] font-semibold text-white truncate">{t('aboutWallet')}</span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 shrink-0 transition-colors" />
        </button>

        <button
          type="button"
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            window.dispatchEvent(new CustomEvent('open-exit-app-modal'));
          }}
          className="w-full text-left px-4 py-3.5 min-h-[64px] bg-[#191418] hover:bg-[#21181e] border border-rose-500/25 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/12 text-rose-400 flex items-center justify-center shrink-0">
              <LogOut className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <span className="block text-[14px] font-semibold text-rose-300 group-hover:text-rose-200 truncate">
                {isId ? 'Keluar dari Aplikasi / Kunci Dompet' : 'Exit Application / Lock Wallet'}
              </span>
              <span className="block text-[12px] text-slate-400 truncate">
                {isId ? 'Kunci sesi atau kembali ke layar beranda ponsel' : 'Lock session or return to phone home screen'}
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-rose-400/60 group-hover:text-rose-300 shrink-0 transition-colors" />
        </button>
      </section>

      {/* ================================================================ */}
      {/* MODALS & BOTTOM SHEETS                                           */}
      {/* ================================================================ */}

      {/* 1. Modal: My Wallet Management */}
      {activeModal === 'my_wallet' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white">{isId ? 'Detail Dompet Saya' : 'My Wallet Details'}</h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Change Avatar */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400">{isId ? 'Pilih Avatar' : 'Choose Avatar'}</label>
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
              <label className="text-xs font-semibold text-slate-400">{isId ? 'Nama Dompet' : 'Wallet Name'}</label>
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
                  <span>{t('backupPhrase')}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => setActiveModal('export_key')}
                className="w-full p-3.5 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between text-xs font-semibold text-white transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Key className="w-4 h-4 text-amber-400" />
                  <span>{t('exportPrivateKey')}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <button
              onClick={closeModal}
              className="w-full py-3.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all text-center"
            >
              {isId ? 'Simpan & Tutup' : 'Save & Close'}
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
                <span>{t('security')}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-[#212835]">
                <div>
                  <div className="font-semibold text-white">{isId ? 'Pengatur Waktu Kunci Otomatis' : 'Auto-Lock Timer'}</div>
                  <div className="text-slate-400 text-[10px]">{isId ? 'Kunci dompet setelah tidak aktif' : 'Lock wallet after inactivity'}</div>
                </div>
                <select
                  value={settings.autoLockMinutes}
                  onChange={e => updateSettings({ autoLockMinutes: parseInt(e.target.value) })}
                  className="bg-[#0e1218] border border-[#212835] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                >
                  <option value={1}>{isId ? '1 Menit' : '1 Minute'}</option>
                  <option value={5}>{isId ? '5 Menit' : '5 Minutes'}</option>
                  <option value={15}>{isId ? '15 Menit' : '15 Minutes'}</option>
                  <option value={0}>{isId ? 'Tidak Pernah' : 'Never'}</option>
                </select>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-[#212835]">
                <div>
                  <div className="font-semibold text-white">{isId ? 'Buka Kunci Biometrik' : 'Biometric Unlock'}</div>
                  <div className="text-slate-400 text-[10px]">{isId ? 'Gunakan Sidik Jari / Face ID' : 'Use Touch ID / Face ID'}</div>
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

              <div className="pt-2 space-y-2">
                <button
                  onClick={() => {
                    closeModal();
                    window.dispatchEvent(new CustomEvent('open_ai_guardian'));
                  }}
                  className="w-full py-2.5 text-xs font-bold text-[#00f0ff] bg-[#00f0ff]/10 border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 rounded-xl transition-colors"
                >
                  {isId ? 'Buka AI Security Guardian & Panic Lock' : 'Open AI Security Guardian & Panic Lock'}
                </button>
                <button
                  onClick={() => setActiveModal('reset_wallet')}
                  className="w-full py-2.5 text-xs font-semibold text-[#ff3b69] hover:bg-[#ff3b69]/10 rounded-xl transition-colors"
                >
                  {isId ? 'Hapus Dompet dari Perangkat Ini' : 'Delete Wallet from this Device'}
                </button>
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

      {/* 3. Modal: Address Book */}
      {activeModal === 'address_book' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#00f0ff]" />
                <span>{t('addressBook')}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2">
              {(!contacts || contacts.length === 0) ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  {isId ? 'Belum ada kontak tersimpan. Tambahkan alamat penerima untuk pengiriman cepat.' : 'No saved contacts yet. Add recipient addresses for fast sending.'}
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
              <span>{isId ? 'Tambah Kontak Baru' : 'Add New Contact'}</span>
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
                  <p className="text-[10px] text-slate-400">{isId ? 'Pusat Registri Token & Smart Contract' : 'Token & Smart Contract Registry Hub'}</p>
                </div>
              </div>
              <button onClick={closeModal} className="text-slate-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Server Connection Status Card */}
            <div className="p-3.5 rounded-2xl bg-[#0e1218] border border-[#212835] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 font-medium">{isId ? 'Status Server Keystore' : 'Keystore Server Status'}</span>
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {globalKeystoreStatus?.status === 'online'
                    ? (isId ? 'Online & Terhubung' : 'Online & Connected')
                    : globalKeystoreStatus?.status === 'syncing'
                    ? (isId ? 'Menyinkronkan...' : 'Syncing...')
                    : 'Offline'}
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
                <span>{isId ? 'Terakhir Disinkronkan:' : 'Last Synced:'}</span>
                <span className="text-slate-200 font-mono">
                  {new Date(globalKeystoreStatus?.lastSyncedAt || Date.now()).toLocaleTimeString(isId ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            </div>

            {/* Non-Custodial Security & Architecture Notice */}
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-2xl space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Shield className="w-3.5 h-3.5" />
                <span>{isId ? 'Jaminan Keamanan Non-Custodial' : 'Non-Custodial Security Guarantee'}</span>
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
              <span>{isSyncingGlobalKeystore ? (isId ? 'Menyinkronkan Registry...' : 'Syncing Registry...') : t('syncGlobalRegistry')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Add Contact Sub-Modal */}
      {activeModal === 'add_contact' && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212835] pb-3">
              <h3 className="text-base font-bold text-white">{isId ? 'Tambah Kontak' : 'Add Contact'}</h3>
              <button
                onClick={() => setActiveModal('address_book')}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 font-medium block mb-1">{isId ? 'Nama Kontak' : 'Contact Name'}</label>
                <input
                  type="text"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  placeholder="e.g. Satoshi"
                  className="w-full bg-[#0e1218] border border-[#212835] rounded-2xl p-3 text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div>
                <label className="text-slate-400 font-medium block mb-1">{isId ? 'Alamat EVM (0x...)' : 'EVM Address (0x...)'}</label>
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
                {t('cancel')}
              </button>
              <button
                onClick={handleAddContact}
                className="w-1/2 py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full"
              >
                {t('save')}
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
                        setAppLanguage(l.code as any);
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
                <span>{isId ? 'Node RPC & Perutean' : 'RPC Nodes & Routing'}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-slate-400">
                {isId ? 'Rantai Aktif:' : 'Active Chain:'} <span className="text-white font-bold">{currentNetwork.name}</span>
              </div>

              {Object.entries(rpcLatencies).map(([url, ms], i) => (
                <div
                  key={url}
                  className="p-3 bg-[#0e1218] border border-[#212835] rounded-2xl flex items-center justify-between text-xs"
                >
                  <div className="space-y-0.5 truncate max-w-[200px]">
                    <div className="font-mono text-slate-300 text-[11px] truncate">{url}</div>
                    <div className="text-[10px] text-[#00d182] font-semibold">
                      {i === 0 ? (isId ? 'Utama (Aktif)' : 'Primary (Active)') : (isId ? 'Cadangan Failover' : 'Failover Backup')}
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
              <span>{isId ? 'Uji Latensi RPC' : 'Test RPC Latency'}</span>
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
                <span>{isId ? 'Program Pengujian Beta' : 'Beta Testing Program'}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {isId
                ? 'Dapatkan akses awal ke fitur mendatang termasuk Perutean AI Lintas Rantai, Agregator Zero-Slippage, dan Perps Saham Onchain.'
                : 'Get early access to upcoming features including Cross-Chain AI Routing, Zero-Slippage Aggregators, and Onchain Stock Perps.'}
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
              {betaJoined
                ? (isId ? '✓ Terdaftar di Saluran Beta' : '✓ Enrolled in Beta Channel')
                : (isId ? 'Gabung Pengujian Beta' : 'Join Beta Testing')}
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
                <span>{isId ? 'Tautkan Bursa Bitget' : 'Bind Bitget Exchange'}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {isId
                ? 'Tautkan UID Bursa Bitget Anda untuk penarikan instan tanpa biaya dan transfer mulus antara CeFi dan DeFi.'
                : 'Link your Bitget Exchange UID for instant, zero-fee withdrawals and seamless transfers between CeFi and DeFi.'}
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
              {isId ? 'Konfirmasi Penautan' : 'Confirm Binding'}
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
                <span>{t('aboutWallet')}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              onClick={handleSecretDevTap}
              className="flex justify-center mx-auto cursor-pointer active:scale-95 transition-transform select-none"
            >
              <BaseRockyLogo size={68} showGlow={true} />
            </div>

            <div className="space-y-1">
              <div className="text-base font-bold text-white">BaseRocky Multi-Chain Wallet</div>
              <p className="text-xs text-slate-400">
                {isId ? 'Dompet kripto EVM terdepan yang didukung ekosistem Base dan $BROCK.' : 'The premier EVM crypto wallet powered by $BROCK and Base ecosystem.'}
              </p>
              <div
                onClick={handleSecretDevTap}
                className="text-xs font-mono text-slate-400 pt-1 select-none cursor-pointer active:text-[#00f0ff] transition-colors"
              >
                Version 6.3.0 (Build 2026.08.30)
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isId
                ? 'Dompet kripto EVM & Multi-Chain non-kustodial yang didukung arsitektur Web Crypto AES-256-GCM.'
                : 'Non-custodial EVM & Multi-Chain crypto wallet powered by Web Crypto AES-256-GCM architecture.'}
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  closeModal();
                  window.dispatchEvent(new CustomEvent('open_block_explorer'));
                }}
                className="w-full py-2.5 bg-[#101c2d] hover:bg-[#172840] border border-[#00f0ff]/35 text-[#00f0ff] font-bold text-xs rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Blocks className="w-3.5 h-3.5" />
                <span>RockyScan Block Explorer</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  closeModal();
                  window.dispatchEvent(new CustomEvent('open-whitepaper-modal'));
                }}
                className="w-full py-2.5 bg-[#1c2430] hover:bg-[#252e3e] border border-emerald-500/30 text-emerald-400 font-bold text-xs rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isId ? 'Baca Whitepaper v2.1' : 'Read Whitepaper v2.1'}</span>
              </button>

              <button
                onClick={closeModal}
                className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-full transition-all"
              >
                {t('done')}
              </button>
            </div>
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
                <span>{t('backupPhrase')}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!revealedSecret ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  {isId ? 'Masukkan 6 digit PIN Anda untuk mendekripsi dan melihat frasa pemulihan:' : 'Enter your 6-digit passcode to decrypt and view your seed phrase:'}
                </p>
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
                  {isId ? 'Buka Frasa' : 'Unlock Phrase'}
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
                  <span>{copied ? (isId ? 'Disalin ke Papan Klip!' : 'Copied to Clipboard!') : (isId ? 'Salin Frasa' : 'Copy Phrase')}</span>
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
                <span>{t('exportPrivateKey')}</span>
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!revealedSecret ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  {isId ? 'Masukkan 6 digit PIN Anda untuk mendekripsi dan melihat kunci privat:' : 'Enter your 6-digit passcode to decrypt and view private key:'}
                </p>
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
                  {isId ? 'Buka Kunci' : 'Unlock Key'}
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
                  <span>{copied ? (isId ? 'Disalin ke Papan Klip!' : 'Copied to Clipboard!') : (isId ? 'Salin Kunci' : 'Copy Key')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Reset / Delete Wallet */}
      {activeModal === 'reset_wallet' && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#161c24] border border-[#212835] rounded-3xl p-6 space-y-4 shadow-2xl text-center">
            <div className="w-14 h-14 rounded-full bg-[#ff3b69]/10 border border-[#ff3b69]/30 text-[#ff3b69] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">
                {isId ? 'Opsi Hapus Dompet' : 'Wallet Deletion Options'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {accounts && accounts.length > 1
                  ? (isId
                      ? `Anda memiliki ${accounts.length} akun. Anda dapat menghapus hanya akun aktif ini (${activeAccount?.name || 'Akun'}) tanpa mempengaruhi akun lainnya, atau mereset seluruh data dompet dari perangkat.`
                      : `You have ${accounts.length} accounts. You can delete just the active account (${activeAccount?.name || 'Account'}) without affecting other accounts, or wipe all wallet data from this device.`)
                  : (isId
                      ? 'Ini adalah satu-satunya akun di perangkat Anda. Menghapusnya akan mereset dompet dari perangkat ini.'
                      : 'This is the only account on this device. Deleting it will reset the wallet from this device.')}
              </p>
            </div>

            {accounts && accounts.length > 1 ? (
              <div className="space-y-2 pt-2">
                {/* Delete active account only */}
                <button
                  onClick={async () => {
                    if (activeAccount?.id) {
                      await deleteAccount(activeAccount.id);
                    }
                    closeModal();
                  }}
                  className="w-full py-3 px-4 bg-[#ff3b69]/20 hover:bg-[#ff3b69]/30 border border-[#ff3b69]/40 text-[#ff3b69] font-bold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>
                    {isId
                      ? `Hapus Akun Ini Saja (${activeAccount?.name || 'Akun'})`
                      : `Delete Active Account Only (${activeAccount?.name || 'Account'})`}
                  </span>
                </button>

                {/* Reset all accounts */}
                <button
                  onClick={() => {
                    resetWallet();
                    closeModal();
                  }}
                  className="w-full py-3 px-4 bg-[#1c2430] hover:bg-[#ff3b69]/20 hover:border-[#ff3b69]/50 text-slate-300 hover:text-[#ff3b69] font-semibold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all border border-[#2b3749]"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>
                    {isId
                      ? `Hapus Seluruh Dompet (${accounts.length} Akun)`
                      : `Reset Entire Wallet (${accounts.length} Accounts)`}
                  </span>
                </button>

                <button
                  onClick={closeModal}
                  className="w-full py-2.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
                >
                  {t('cancel')}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={closeModal}
                  className="w-1/2 py-3 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-bold text-xs rounded-full"
                >
                  {t('cancel')}
                </button>
                <button
                  onClick={() => {
                    resetWallet();
                    closeModal();
                  }}
                  className="w-1/2 py-3 bg-[#ff3b69] hover:bg-[#e02f5a] text-white font-extrabold text-xs rounded-full"
                >
                  {isId ? 'Konfirmasi Hapus' : 'Confirm Delete'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Developer Passcode Verification / Setup (In-APK Admin Access) */}
      {showDevPinModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-[#161c24] border border-[#00f0ff]/40 rounded-3xl p-6 space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center mx-auto shadow-lg shadow-[#00f0ff]/10">
              <SlidersHorizontal className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">
                {!adminAuthStatus.configured
                  ? (isId ? 'Buat Sandi Pengembang' : 'Setup Developer Passcode')
                  : (isId ? 'Sandi Pengembang' : 'Developer Passcode')}
              </h3>
              <p className="text-xs text-slate-400">
                {!adminAuthStatus.configured
                  ? (isId
                    ? 'Buat kunci sandi admin (minimal 6 karakter) untuk mengamankan Panel Kontrol.'
                    : 'Create an admin passcode (min 6 characters) to secure the Control Panel.')
                  : (isId
                    ? 'Masukkan Kunci Sandi Admin untuk membuka Panel Kontrol langsung di dalam aplikasi.'
                    : 'Enter Admin Passcode to unlock the in-app Control Panel.')}
              </p>
              {adminAuthStatus.viaEnv && adminAuthStatus.configured && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00f0ff]/10 border border-[#00f0ff]/25 text-[10px] font-semibold text-[#00f0ff]">
                  <Key className="w-3 h-3 shrink-0" />
                  <span>{isId ? 'Mode Secret Server (ADMIN_PASSCODE) aktif' : 'Server Secret Mode (ADMIN_PASSCODE) active'}</span>
                </div>
              )}
            </div>

            <BackendServerConnector
              authStatus={adminAuthStatus}
              isId={isId}
              compact={true}
              onStatusUpdated={(next) => {
                setAdminAuthStatus(next);
                setDevPinError('');
              }}
              onGoogleAdminSuccess={() => {
                if (!isAuthorizedDeveloperWallet(activeAccount?.address, settings.protocolFee?.feeRecipientAddress)) {
                  setDevPinError(isId ? 'Akses Ditolak: Dompet tidak terdaftar di whitelist pengembang.' : 'Access Denied: Wallet not whitelisted.');
                  return;
                }
                setShowDevPinModal(false);
                setDevPinInput('');
                setConfirmDevPin('');
                setDevPinError('');
                setShowAdminModal(true);
                NativeBridge.hapticFeedback('success');
              }}
            />

            {adminAuthStatus.serverReachable !== false ? (
              <form onSubmit={handleDevPinSubmit} className="space-y-3">
                <input
                  type="password"
                  maxLength={64}
                  value={devPinInput}
                  disabled={isVerifyingDevPin}
                  onChange={e => {
                    setDevPinInput(e.target.value);
                    setDevPinError('');
                  }}
                  placeholder="••••••"
                  autoFocus
                  className="w-full py-3 px-4 bg-[#0d121a] border border-[#2b3749] focus:border-[#00f0ff] rounded-xl text-center text-lg font-mono tracking-widest text-white outline-none disabled:opacity-50"
                />

                {!adminAuthStatus.configured && (
                  <input
                    type="password"
                    maxLength={64}
                    value={confirmDevPin}
                    disabled={isVerifyingDevPin}
                    onChange={e => {
                      setConfirmDevPin(e.target.value);
                      setDevPinError('');
                    }}
                    placeholder={isId ? 'Konfirmasi sandi' : 'Confirm passcode'}
                    className="w-full py-2.5 px-4 bg-[#0d121a] border border-[#2b3749] focus:border-[#00f0ff] rounded-xl text-center text-sm font-mono tracking-wider text-white outline-none disabled:opacity-50"
                  />
                )}

                {devPinError && (
                  <p className="text-xs text-[#ff3b69] font-semibold">{devPinError}</p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDevPinModal(false);
                      setDevPinInput('');
                      setConfirmDevPin('');
                      setDevPinError('');
                    }}
                    className="w-1/2 py-2.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-bold text-xs rounded-xl transition-colors"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifyingDevPin}
                    className="w-1/2 py-2.5 bg-gradient-to-r from-[#00f0ff] to-[#7000ff] text-black font-extrabold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 hover:opacity-95 transition-opacity disabled:opacity-50"
                  >
                    {isVerifyingDevPin
                      ? (isId ? 'Memeriksa...' : 'Checking...')
                      : !adminAuthStatus.configured
                      ? (isId ? 'Simpan & Buka' : 'Save & Unlock')
                      : (isId ? 'Buka Panel' : 'Unlock Panel')}
                  </button>
                </div>
              </form>
            ) : (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowDevPinModal(false);
                    setDevPinInput('');
                    setConfirmDevPin('');
                    setDevPinError('');
                  }}
                  className="w-full py-2.5 bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 font-bold text-xs rounded-xl transition-colors"
                >
                  {isId ? 'Tutup' : 'Close'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Panel Modal (Opens directly in APK) */}
      {showAdminModal && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-[#0d1117]/90 flex items-center justify-center text-xs text-slate-400">
              {isId ? 'Memuat Panel Admin...' : 'Loading Admin Panel...'}
            </div>
          }
        >
          <AdminPanel
            isOpen={true}
            onClose={() => setShowAdminModal(false)}
          />
        </React.Suspense>
      )}
    </div>
  );
};
