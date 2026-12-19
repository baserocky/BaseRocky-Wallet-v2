import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Code2,
  ShieldCheck,
  ShieldAlert,
  ShieldBan,
  Lock,
  Unlock,
  Wallet as WalletIcon,
  Home,
  AlertTriangle,
  RefreshCw,
  KeyRound,
  Eye,
  EyeOff,
  Clock,
  CheckCircle2,
  Users,
  Database,
  Check,
  Radio
} from 'lucide-react';
import { doc, onSnapshot, getDoc } from 'firebase/firestore';
import { BaseRockyLogo } from '../BaseRockyLogo';
const AdminPanel = React.lazy(() => import('../AdminPanel').then((m) => ({ default: m.AdminPanel })));
import { BackendServerConnector } from '../BackendServerConnector';
import { DeveloperWalletWhitelistModal } from './DeveloperWalletWhitelistModal';
import { useWallet } from '../../context/WalletContext';
import { useAppRouter } from '../../context/RouterContext';
import { NativeBridge } from '../../services/nativeBridge';
import {
  isAuthorizedDeveloperWallet,
  MASTER_DEVELOPER_WALLET,
  getAuthorizedDeveloperWallets
} from '../../services/developerAuth';
import {
  ADMIN_AUTH_CHANGED_EVENT,
  AdminAuthStatus,
  fetchAdminAuthStatus,
  getCachedAdminAuthStatus,
  loginAdminWithPasscode,
  logoutAdminSession,
  resolveApiUrl,
  setupAdminPasscode
} from '../../services/adminAuthService';
import {
  getAdminFirestoreDb,
  AdminAtomicPersistenceController,
  atomicToggleFeatureFlag,
  atomicUpdateFeatureFlags,
  atomicUpdateQRISConfig,
  atomicAddCustomFuturesPair,
  atomicDeleteCustomFuturesPair,
  atomicRestoreDefaultFuturesPairs,
  atomicSavePresaleCampaign,
  atomicDeletePresaleCampaign,
  atomicUpdateProtocolFee,
  atomicUpdateFuturesConfig,
  atomicUpdateEarnConfig,
  atomicUpdateLoanConfig,
  atomicUpdateTokenCreationFees,
  atomicAddCustomToken,
  atomicDeleteCustomToken,
  atomicSaveDApp,
  atomicUpdatePriceOverrides,
  atomicSaveDeveloperControl,
  syncCurrentCatalogToCloudFirestore
} from '../../services/adminFirestoreAtomicService';
import {
  isFirestoreWritePaused,
  getFirestoreQuotaPausedUntil,
  isFirestoreQuotaError,
  markFirestoreQuotaExhausted,
  syncServerFirestoreQuotaStatus,
  FIRESTORE_CONSOLE_UPGRADE_URL
} from '../../services/globalDeveloperSyncService';
import {
  ADMIN_PRIMARY_EMAIL,
  firebaseAuth,
  isVerifiedAdminFirebaseUser,
  signInAdminWithGoogle,
  signOutFirebaseAdmin,
  subscribeFirebaseAuth,
  testConnection as testFirebaseClientConnection
} from '../../services/firebaseClient';
import type { User as FirebaseUser } from 'firebase/auth';

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes auto-lock

export const DeveloperPortalView: React.FC = () => {
  const { settings, activeAccount, updateSettings, showToast } = useWallet();
  const { navigate } = useAppRouter();

  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus>(() => getCachedAdminAuthStatus());
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [pinInput, setPinInput] = useState<string>('');
  const [confirmSetupPin, setConfirmSetupPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [showWhitelistModal, setShowWhitelistModal] = useState<boolean>(false);
  const [whitelistVersion, setWhitelistVersion] = useState<number>(0);
  const [countdown, setCountdown] = useState<number>(0);

  // Inactivity tracking
  const lastActivityRef = useRef<number>(Date.now());

  const feeRecipient = settings.protocolFee?.feeRecipientAddress;
  const isWalletAuthorized = isAuthorizedDeveloperWallet(activeAccount?.address, feeRecipient);

  // Atomic Firestore Persistence States
  const [firestoreStatus, setFirestoreStatus] = useState<'connected' | 'syncing' | 'offline' | 'checking'>('checking');
  const [activeTxCount, setActiveTxCount] = useState<number>(0);
  const [lastTxSuccessAt, setLastTxSuccessAt] = useState<number | null>(null);
  const [lastTxError, setLastTxError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isTestingConn, setIsTestingConn] = useState<boolean>(false);
  const [quotaPausedUntil, setQuotaPausedUntil] = useState<number>(() => getFirestoreQuotaPausedUntil());
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => firebaseAuth.currentUser);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState<boolean>(false);
  const isCloudAdminSignedIn = isVerifiedAdminFirebaseUser(firebaseUser);
  const isAuthenticated = Boolean(
    isWalletAuthorized &&
      (adminAuthStatus.authenticated || (adminAuthStatus.serverReachable === false && isCloudAdminSignedIn))
  );

  useEffect(() => {
    const unsub = subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  const handleConnectGoogleAdmin = useCallback(async () => {
    setIsConnectingGoogle(true);
    try {
      const user = await signInAdminWithGoogle();
      setFirebaseUser(user);
      if (isVerifiedAdminFirebaseUser(user)) {
        const pushRes = await syncCurrentCatalogToCloudFirestore();
        if (pushRes.ok) {
          setLastTxSuccessAt(Date.now());
          showToast(
            `Cloud Write Aktif (${user.email}) & ${pushRes.pairsCount} pair + ${pushRes.deletedCount} entri hapus tersinkron GLOBAL!`,
            'success'
          );
        } else {
          showToast(`Cloud Write Aktif terhubung sebagai ${user.email}`, 'success');
        }
      } else {
        await signOutFirebaseAdmin().catch(() => {});
        setFirebaseUser(null);
        showToast(`Akun Google harus ${ADMIN_PRIMARY_EMAIL} (terverifikasi) untuk Cloud Firestore Write.`, 'error');
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        showToast('Gagal login Google Admin: ' + (err?.message || 'Dibatalkan'), 'error');
      }
    } finally {
      setIsConnectingGoogle(false);
    }
  }, [showToast]);

  const handleDisconnectGoogleAdmin = useCallback(async () => {
    try {
      await signOutFirebaseAdmin();
      setFirebaseUser(null);
      showToast('Koneksi Google Admin diputus (mode penyimpanan server lokal tetap aktif).', 'info');
    } catch {}
  }, [showToast]);

  useEffect(() => {
    let mounted = true;
    fetchAdminAuthStatus()
      .then((status) => {
        if (mounted) setAdminAuthStatus(status);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsCheckingAuth(false);
      });

    const handleAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<AdminAuthStatus>).detail;
      setAdminAuthStatus(detail || getCachedAdminAuthStatus());
    };
    window.addEventListener(ADMIN_AUTH_CHANGED_EVENT, handleAuthChanged);
    return () => {
      mounted = false;
      window.removeEventListener(ADMIN_AUTH_CHANGED_EVENT, handleAuthChanged);
    };
  }, []);

  useEffect(() => {
    const syncQuota = () => setQuotaPausedUntil(getFirestoreQuotaPausedUntil());
    window.addEventListener('baserocky-firestore-quota-status', syncQuota);
    fetch(resolveApiUrl('/api/config'), { credentials: 'include' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data?.firestoreQuotaUntil) {
          syncServerFirestoreQuotaStatus(data.firestoreQuotaUntil);
          syncQuota();
        }
      })
      .catch(() => {});
    return () => window.removeEventListener('baserocky-firestore-quota-status', syncQuota);
  }, []);

  // Direct Firestore Snapshot Listener for Real-time Developer Portal State
  useEffect(() => {
    if (!isAuthenticated) return;
    const db = getAdminFirestoreDb();
    if (!db) {
      setFirestoreStatus('offline');
      return;
    }

    setFirestoreStatus('checking');
    const devDocRef = doc(db, 'system_config', 'developer_control');
    const unsubscribe = onSnapshot(
      devDocRef,
      (snapshot) => {
        setFirestoreStatus('connected');
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (data?.updatedAt) {
            setLastTxSuccessAt(Number(data.updatedAt));
          }
        }
      },
      (err) => {
        if (isFirestoreQuotaError(err)) {
          markFirestoreQuotaExhausted();
          setQuotaPausedUntil(getFirestoreQuotaPausedUntil());
        } else if ((err as any)?.code !== 'permission-denied') {
          console.warn('[DeveloperPortalView] Firestore snapshot listener warning:', err);
        }
        setFirestoreStatus('offline');
      }
    );

    return () => unsubscribe();
  }, [isAuthenticated]);

  const testConnection = useCallback(async (): Promise<boolean> => {
    setIsTestingConn(true);
    const db = getAdminFirestoreDb();
    if (!db) {
      setFirestoreStatus('offline');
      setIsTestingConn(false);
      showToast('Firestore offline / belum terkonfigurasi', 'error');
      return false;
    }
    try {
      const reachable = await testFirebaseClientConnection();
      if (!reachable) {
        await getDoc(doc(db, 'system_config', 'developer_control'));
      }
      setFirestoreStatus('connected');
      if (isFirestoreWritePaused()) {
        showToast('Pembacaan Firestore aktif, namun kuota tulis harian gratis habis (reset besok). Penyimpanan server lokal tetap aktif.', 'info');
      } else if (!isVerifiedAdminFirebaseUser(firebaseAuth.currentUser)) {
        showToast('Koneksi baca Firestore aktif. Hubungkan Google Admin (defibonk@gmail.com) jika ingin sinkron tulis langsung ke Cloud.', 'info');
      } else {
        showToast('Koneksi Cloud Firestore Terverifikasi Aktif (ACID Transactions Ready)', 'success');
      }
      return true;
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        markFirestoreQuotaExhausted();
        setQuotaPausedUntil(getFirestoreQuotaPausedUntil());
        showToast('Kuota tulis harian Firestore gratis telah habis (reset besok). Penyimpanan server lokal tetap aktif.', 'info');
        return false;
      }
      setFirestoreStatus('offline');
      showToast('Gagal memvalidasi koneksi Firestore: ' + (err?.message || 'Error'), 'error');
      return false;
    } finally {
      setIsTestingConn(false);
    }
  }, [showToast]);

  const atomicController = useMemo<AdminAtomicPersistenceController>(() => {
    const wrapAtomic = async <T,>(fn: () => Promise<T>): Promise<T> => {
      setActiveTxCount(c => c + 1);
      setIsSaving(true);
      setFirestoreStatus('syncing');
      try {
        const result = await fn();
        setLastTxSuccessAt(Date.now());
        setLastTxError(null);
        setFirestoreStatus('connected');
        return result;
      } catch (err: any) {
        setLastTxError(err?.message || 'Transaction failed');
        setFirestoreStatus('connected');
        throw err;
      } finally {
        setActiveTxCount(c => Math.max(0, c - 1));
        setIsSaving(false);
      }
    };

    return {
      isSaving,
      activeTxCount,
      lastTxSuccessAt,
      lastTxError,
      toggleFeatureAtomic: (key, explicitValue) => wrapAtomic(() => atomicToggleFeatureFlag(key, explicitValue)),
      updateFeaturesAtomic: (features) => wrapAtomic(() => atomicUpdateFeatureFlags(features)),
      updateQRISAtomic: (qris) => wrapAtomic(() => atomicUpdateQRISConfig(qris)),
      addFuturesPairAtomic: (pair) => wrapAtomic(() => atomicAddCustomFuturesPair(pair)),
      deleteFuturesPairAtomic: (sym) => wrapAtomic(() => atomicDeleteCustomFuturesPair(sym)),
      restoreDefaultFuturesPairsAtomic: () => wrapAtomic(() => atomicRestoreDefaultFuturesPairs()),
      savePresaleCampaignAtomic: (campaign, makeActive) => wrapAtomic(() => atomicSavePresaleCampaign(campaign, makeActive)),
      deletePresaleCampaignAtomic: (id) => wrapAtomic(() => atomicDeletePresaleCampaign(id)),
      updateProtocolFeeAtomic: (fee) => wrapAtomic(() => atomicUpdateProtocolFee(fee)),
      updateFuturesConfigAtomic: (cfg) => wrapAtomic(() => atomicUpdateFuturesConfig(cfg)),
      updateEarnConfigAtomic: (cfg) => wrapAtomic(() => atomicUpdateEarnConfig(cfg)),
      updateLoanConfigAtomic: (cfg) => wrapAtomic(() => atomicUpdateLoanConfig(cfg)),
      updateTokenCreationFeesAtomic: (fees) => wrapAtomic(() => atomicUpdateTokenCreationFees(fees)),
      addCustomTokenAtomic: (token) => wrapAtomic(() => atomicAddCustomToken(token)),
      deleteCustomTokenAtomic: (addr, net) => wrapAtomic(() => atomicDeleteCustomToken(addr, net)),
      saveDAppAtomic: (dapp) => wrapAtomic(() => atomicSaveDApp(dapp)),
      updatePriceOverridesAtomic: (overrides, replaceAll) => wrapAtomic(() => atomicUpdatePriceOverrides(overrides, replaceAll)),
      saveDeveloperControlAtomic: (payload) => wrapAtomic(() => atomicSaveDeveloperControl(payload)),
      testConnection
    };
  }, [isSaving, activeTxCount, lastTxSuccessAt, lastTxError, testConnection]);

  // Listen to whitelist changes
  useEffect(() => {
    void whitelistVersion;
    const handleWhitelistUpdate = () => {
      setWhitelistVersion(prev => prev + 1);
    };
    window.addEventListener('developer_whitelist_updated', handleWhitelistUpdate);
    return () => window.removeEventListener('developer_whitelist_updated', handleWhitelistUpdate);
  }, [whitelistVersion]);

  // Revoke session immediately if wallet is disconnected or switched to unauthorized address
  useEffect(() => {
    if (!isWalletAuthorized && adminAuthStatus.authenticated) {
      void logoutAdminSession().catch(() => {});
      showToast('Akses ditutup: Alamat dompet bukan akun pengembang terdaftar.', 'error');
    }
  }, [isWalletAuthorized, adminAuthStatus.authenticated, showToast]);

  // Lockout countdown timer from server rate limit
  useEffect(() => {
    if (countdown <= 0) return;
    const interval = setInterval(() => {
      setCountdown(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [countdown]);

  const handleLockSession = useCallback(async (customMsg?: string) => {
    NativeBridge.hapticFeedback('medium');
    await logoutAdminSession().catch(() => {});
    setPinInput('');
    setConfirmSetupPin('');
    setErrorMsg('');
    showToast(customMsg || 'Sesi Developer Portal dikunci kembali.', 'info');
  }, [showToast]);

  // Inactivity auto-lock listener when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    const resetActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const activityEvents = ['mousedown', 'mousemove', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetActivity, { passive: true }));

    const autoLockInterval = setInterval(() => {
      if (Date.now() - lastActivityRef.current > INACTIVITY_TIMEOUT_MS) {
        void handleLockSession('Sesi dinonaktifkan otomatis karena tidak ada aktivitas.');
      }
    }, 15000);

    return () => {
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetActivity));
      clearInterval(autoLockInterval);
    };
  }, [isAuthenticated, handleLockSession]);

  const grantAccess = useCallback(() => {
    NativeBridge.hapticFeedback('success');
    setCountdown(0);
    setErrorMsg('');
    setPinInput('');
    setConfirmSetupPin('');

    if (!settings.developerMode) {
      updateSettings({ developerMode: true });
    }
    showToast('Akses Developer Control Hub berhasil dibuka.', 'success');
  }, [settings.developerMode, updateSettings, showToast]);

  const handleUnlockWithPin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');

    if (countdown > 0) {
      setErrorMsg(`Akses terkunci sementara. Silakan tunggu ${countdown} detik.`);
      NativeBridge.hapticFeedback('error');
      return;
    }

    const trimmedPin = pinInput.trim();
    if (trimmedPin.length < 6) {
      setErrorMsg('Masukkan kunci sandi admin minimal 6 karakter.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    if (!adminAuthStatus.configured && trimmedPin !== confirmSetupPin.trim()) {
      setErrorMsg('Konfirmasi kunci sandi tidak cocok.');
      NativeBridge.hapticFeedback('error');
      return;
    }

    setIsVerifying(true);
    try {
      const result = adminAuthStatus.configured
        ? await loginAdminWithPasscode(trimmedPin)
        : await setupAdminPasscode(trimmedPin);

      if (result.success) {
        grantAccess();
      } else {
        NativeBridge.hapticFeedback('error');
        if (result.retryAfterSeconds && result.retryAfterSeconds > 0) {
          setCountdown(result.retryAfterSeconds);
        }
        setErrorMsg(result.message || 'Kunci sandi admin salah! Akses ditolak.');
      }
    } catch {
      NativeBridge.hapticFeedback('error');
      setErrorMsg('Gagal memverifikasi sesi ke server.');
    } finally {
      setIsVerifying(false);
    }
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
                  <span>Portal Pengembang</span>
                </span>
                {isAuthenticated ? (
                  <span className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Terbuka</span>
                  </span>
                ) : (
                  <span className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ff3b69]/15 text-[#ff3b69] border border-[#ff3b69]/30 text-[10px] font-bold">
                    <Lock className="w-3 h-3" />
                    <span>Terkunci</span>
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                Manajemen Sistem & Protokol Khusus Pengembang
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                navigate('home');
              }}
              className="py-1.5 px-3 rounded-xl bg-[#141b24] hover:bg-[#1c2533] border border-[#232f42] text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors"
              title="Ke Halaman Utama"
            >
              <Home className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span className="hidden sm:inline">Halaman Utama</span>
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                navigate('wallet');
              }}
              className="py-1.5 px-3 rounded-xl bg-[#141b24] hover:bg-[#1c2533] border border-[#232f42] text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
              title="Buka Dompet Pengguna"
            >
              <WalletIcon className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Buka Dompet</span>
            </button>

            {isAuthenticated && (
              <>
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    setShowWhitelistModal(true);
                  }}
                  className="py-1.5 px-3 rounded-xl bg-[#00f0ff]/10 hover:bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                  title="Kelola Whitelist Alamat Pengembang"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Whitelist Wallet</span>
                  <span className="px-1.5 py-0.2 rounded bg-[#00f0ff]/20 text-[10px] font-mono">
                    {getAuthorizedDeveloperWallets(feeRecipient).length}
                  </span>
                </button>

                <button
                  onClick={() => handleLockSession()}
                  className="py-1.5 px-3 rounded-xl bg-[#ff3b69]/10 hover:bg-[#ff3b69]/20 text-[#ff3b69] border border-[#ff3b69]/30 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                  title="Kunci Sesi Pengembang"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Kunci Sesi</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col justify-center">
        {!isWalletAuthorized ? (
          /* ================================================================ */
          /* SCREEN 1: 403 FORBIDDEN - UNAUTHORIZED WALLET (ZERO ACCESS)      */
          /* User global diblokir total tanpa form PIN atau biometrik         */
          /* ================================================================ */
          <div className="max-w-md w-full mx-auto my-8 p-6 sm:p-8 bg-[#10151f] border border-[#ff3b69]/40 rounded-3xl space-y-6 shadow-2xl animate-fade-in text-center relative overflow-hidden">
            {/* Ambient Danger Glow */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#ff3b69]/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="w-16 h-16 rounded-2xl bg-[#ff3b69]/10 border border-[#ff3b69]/30 text-[#ff3b69] flex items-center justify-center mx-auto shadow-lg shadow-[#ff3b69]/10">
              <ShieldBan className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ff3b69]/15 text-[#ff3b69] border border-[#ff3b69]/30 text-[10px] font-extrabold uppercase tracking-wider font-mono">
                <Lock className="w-3 h-3" />
                <span>Akses Terbatas • 403 Ditolak</span>
              </div>
              <h2 className="text-xl font-black text-white">Khusus Alamat Pengembang Resmi</h2>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                Portal kontrol ini diproteksi secara kriptografis. Hanya alamat wallet pengembang yang terdaftar dalam whitelist resmi protokol yang diizinkan untuk mengakses menu ini. Pengguna global tidak memiliki akses dan tidak diberikan celah masuk.
              </p>
            </div>

            {/* Wallet Status Box */}
            <div className="p-4 bg-[#0a0d13] border border-[#1b2330] rounded-2xl space-y-2.5 text-left">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-slate-400 font-bold uppercase tracking-wider">Status Dompet:</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#ff3b69]/20 text-[#ff3b69] border border-[#ff3b69]/30 font-mono">
                  Bukan Pengembang
                </span>
              </div>

              <div className="p-2.5 bg-[#121822] border border-[#1e2736] rounded-xl flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-400 font-mono">Alamat Aktif Saat Ini:</div>
                  <div className="text-xs font-mono text-slate-200 truncate">
                    {activeAccount?.address || 'Belum Menghubungkan Dompet'}
                  </div>
                </div>
                <WalletIcon className="w-4 h-4 text-slate-500 shrink-0" />
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Silakan ganti akun dompet Anda ke alamat pengembang utama (<span className="font-mono text-amber-300">{MASTER_DEVELOPER_WALLET.slice(0, 6)}...{MASTER_DEVELOPER_WALLET.slice(-4)}</span>) atau minta izin pendaftaran whitelist.
              </p>
            </div>

            {/* Navigation Actions */}
            <div className="space-y-2 pt-2">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  navigate('wallet');
                }}
                className="w-full py-3 bg-[#182230] hover:bg-[#202d40] border border-[#2b3749] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <WalletIcon className="w-4 h-4 text-amber-400" />
                <span>Ganti / Hubungkan Dompet Pengembang</span>
              </button>

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  navigate('home');
                }}
                className="w-full py-3 bg-transparent hover:bg-white/5 text-slate-400 hover:text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Kembali ke Halaman Utama</span>
              </button>
            </div>
          </div>
        ) : !isAuthenticated ? (
          /* ================================================================ */
          /* SECURE SERVER-VERIFIED ADMIN AUTH GUARD                          */
          /* ================================================================ */
          <div className="max-w-md w-full mx-auto my-8 p-6 sm:p-8 bg-[#10151f] border border-[#212c3e] rounded-3xl space-y-6 shadow-2xl animate-fade-in relative overflow-hidden">
            {/* Ambient Security Glow */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#00f0ff]/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-[#7000ff]/10 rounded-full blur-3xl pointer-events-none" />

            <div className="text-center space-y-3 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center mx-auto shadow-lg shadow-[#00f0ff]/10">
                <KeyRound className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-1.5 text-xs text-amber-400 font-bold uppercase tracking-wider">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Sesi Admin Terenkripsi Server</span>
                </div>
                <h2 className="text-xl font-black text-white">
                  {!adminAuthStatus.configured
                    ? 'Atur Kunci Sandi Admin Awal'
                    : 'Pengaman Akses Pengembang'}
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
                  {!adminAuthStatus.configured
                    ? 'Buat kunci sandi admin (minimal 6 karakter) untuk mengaktifkan sesi terproteksi server pada Portal Pengembang.'
                    : 'Masukkan Kunci Sandi Admin untuk membuka konfigurasi protokol, presale, pasar futures, dan QRIS.'}
                </p>
                {adminAuthStatus.viaEnv && adminAuthStatus.configured && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 mt-1 rounded-lg bg-[#00f0ff]/10 border border-[#00f0ff]/25 text-[10px] font-semibold text-[#00f0ff]">
                    <KeyRound className="w-3 h-3 shrink-0" />
                    <span>Mode Secret Server (ADMIN_PASSCODE) aktif</span>
                  </div>
                )}
              </div>
            </div>

            <BackendServerConnector
              authStatus={adminAuthStatus}
              isId={true}
              onStatusUpdated={(next) => {
                setAdminAuthStatus(next);
                setErrorMsg('');
              }}
              onGoogleAdminSuccess={() => {
                setFirebaseUser(firebaseAuth.currentUser);
                grantAccess();
              }}
            />

            {/* Lockout Warning Banner */}
            {countdown > 0 && (
              <div className="p-3.5 bg-[#ff3b69]/15 border border-[#ff3b69]/30 rounded-2xl flex items-center gap-2.5 text-xs text-[#ff3b69] animate-pulse">
                <Clock className="w-4 h-4 shrink-0" />
                <div className="flex-1">
                  <span className="font-bold block">Akses Dikunci Sementara</span>
                  <span>Silakan tunggu {countdown} detik sebelum mencoba kembali.</span>
                </div>
              </div>
            )}

            {/* Error Message Display */}
            {errorMsg && countdown === 0 && (
              <div className="p-3 bg-[#ff3b69]/10 border border-[#ff3b69]/25 rounded-xl text-xs text-[#ff3b69] flex items-center gap-2 animate-shake">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {isCheckingAuth ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                <RefreshCw className="w-4 h-4 animate-spin text-[#00f0ff]" />
                <span>Memeriksa status sesi server...</span>
              </div>
            ) : adminAuthStatus.serverReachable !== false ? (
              <form onSubmit={handleUnlockWithPin} className="space-y-4 relative z-10">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider font-mono">
                      {!adminAuthStatus.configured ? 'Kunci Sandi Admin Baru' : 'Kunci Sandi Admin'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="text-slate-400 hover:text-white text-xs flex items-center gap-1 transition-colors"
                    >
                      {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span className="text-[10px]">{showPin ? 'Sembunyikan' : 'Lihat'}</span>
                    </button>
                  </div>

                  <input
                    type={showPin ? 'text' : 'password'}
                    maxLength={64}
                    value={pinInput}
                    disabled={countdown > 0 || isVerifying}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="••••••"
                    autoFocus
                    className="w-full bg-[#090d13] border border-[#222e40] focus:border-[#00f0ff] rounded-2xl p-3.5 text-center text-xl font-mono text-white tracking-widest focus:outline-none transition-all placeholder:text-slate-600 disabled:opacity-50"
                  />

                  {!adminAuthStatus.configured && (
                    <input
                      type={showPin ? 'text' : 'password'}
                      maxLength={64}
                      value={confirmSetupPin}
                      disabled={countdown > 0 || isVerifying}
                      onChange={(e) => {
                        setConfirmSetupPin(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Konfirmasi kunci sandi"
                      className="w-full bg-[#090d13] border border-[#222e40] focus:border-[#00f0ff] rounded-2xl p-3 text-center text-sm font-mono text-white tracking-wider focus:outline-none transition-all placeholder:text-slate-600 disabled:opacity-50"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isVerifying || countdown > 0 || pinInput.trim().length < 6}
                  className="w-full py-3.5 bg-gradient-to-r from-[#00f0ff] to-[#0088ff] hover:from-[#00d8e6] hover:to-[#0077ee] disabled:opacity-50 text-black font-extrabold text-sm rounded-2xl transition-all shadow-[0_0_20px_rgba(0,240,255,0.3)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                >
                  {isVerifying ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Unlock className="w-4 h-4" />
                  )}
                  <span>
                    {!adminAuthStatus.configured
                      ? 'Simpan Sandi & Buka Portal'
                      : 'Buka Panel Kontrol Pengembang'}
                  </span>
                </button>
              </form>
            ) : null}

            {/* Security Guard Advisory */}
            <div className="pt-4 border-t border-[#1a2332] space-y-1.5 text-[11px] text-slate-400 relative z-10">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-500">Kunci Otomatis Tidak Aktif:</span>
                <span className="font-mono text-slate-300">10 Menit</span>
              </div>
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-500">Perlindungan Brute-force Server:</span>
                <span className="font-mono text-emerald-400">Aktif (HTTP-Only Session)</span>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed pt-1">
                Sandi admin diverifikasi secara kriptografis oleh server menggunakan sesi cookie aman.
              </p>
            </div>
          </div>
        ) : (
          /* ================================================================ */
          /* PRIVILEGED DEVELOPER CONTROL HUB (UNLOCKED)                     */
          /* ================================================================ */
          <div className="space-y-6 animate-fade-in">
            {/* Active Security Banner with Re-lock Option */}
            <div className="p-4 bg-gradient-to-r from-[#111722] via-[#141d2b] to-[#111722] border border-[#232f42] rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">Sesi Pengembang Terautentikasi</span>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-mono font-bold">
                      TERVERIFIKASI
                    </span>
                  </div>
                  <span className="text-slate-400">
                    Konfigurasi tersinkronisasi otomatis secara global via ACID Transactions Firestore.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => navigate('wallet')}
                  className="px-3 py-1.5 bg-[#182230] hover:bg-[#202d40] border border-[#2a384e] text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <WalletIcon className="w-3.5 h-3.5 text-[#00f0ff]" />
                  <span>Uji di Dompet</span>
                </button>

                <button
                  onClick={() => handleLockSession()}
                  className="px-3 py-1.5 bg-[#ff3b69]/15 hover:bg-[#ff3b69]/25 border border-[#ff3b69]/30 text-[#ff3b69] text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Kunci Portal</span>
                </button>
              </div>
            </div>

            {/* Cloud Firestore ACID Transaction & Atomic Persistence Engine Bar */}
            <div className="p-4 bg-[#0d131c] border border-[#1e2a3a] rounded-2xl space-y-3 shadow-lg">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#182230]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center">
                    <Database className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">Firestore Atomic Persistence Engine</span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                        quotaPausedUntil > Date.now()
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                          : firestoreStatus === 'connected'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          : firestoreStatus === 'syncing'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse'
                          : 'bg-red-500/10 text-red-400 border-red-500/30'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          quotaPausedUntil > Date.now()
                            ? 'bg-amber-400'
                            : firestoreStatus === 'connected'
                            ? 'bg-emerald-400'
                            : firestoreStatus === 'syncing'
                            ? 'bg-amber-400'
                            : 'bg-red-400'
                        }`} />
                        <span>
                          {quotaPausedUntil > Date.now()
                            ? 'Server Local Mode (Kuota Harian Penuh)'
                            : !isCloudAdminSignedIn
                            ? 'Server Disk Mode (Read-Only Cloud)'
                            : firestoreStatus === 'connected'
                            ? 'Online ACID Active'
                            : firestoreStatus === 'syncing'
                            ? 'Atomically Writing...'
                            : 'Offline Fallback'}
                        </span>
                      </span>
                      {activeTxCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30 text-[10px] font-mono flex items-center gap-1">
                          <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                          <span>{activeTxCount} Transaksi Aktif</span>
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Database: ai-studio-baserockywallet-ca9e1749-4981-4833-b281-65e87c03c072
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isCloudAdminSignedIn ? (
                    <button
                      type="button"
                      onClick={handleDisconnectGoogleAdmin}
                      className="px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>Cloud Write: {firebaseUser?.email}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGoogleAdmin}
                      disabled={isConnectingGoogle}
                      className="px-2.5 py-1.5 bg-[#00f0ff]/10 hover:bg-[#00f0ff]/20 border border-[#00f0ff]/30 text-[#00f0ff] rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <KeyRound className={`w-3 h-3 ${isConnectingGoogle ? 'animate-spin' : ''}`} />
                      <span>{isConnectingGoogle ? 'Menghubungkan...' : 'Hubungkan Google Admin (Cloud Sync)'}</span>
                    </button>
                  )}

                  <button
                    onClick={testConnection}
                    disabled={isTestingConn}
                    className="px-2.5 py-1.5 bg-[#141c28] hover:bg-[#1a2536] border border-[#223145] text-slate-300 hover:text-white rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 text-[#00f0ff] ${isTestingConn ? 'animate-spin' : ''}`} />
                    <span>{isTestingConn ? 'Menguji...' : 'Uji Koneksi Firestore'}</span>
                  </button>

                  {lastTxSuccessAt && (
                    <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">
                      Sinkron: {new Date(lastTxSuccessAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>

              {quotaPausedUntil > Date.now() && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-300 block">
                        Kuota tulis harian gratis Firestore (Spark plan) telah tercapai hari ini & otomatis reset besok.
                      </span>
                      <span className="text-amber-200/80">
                        Semua perubahan Admin tetap tersimpan permanen di server disk & cache lokal tanpa kehilangan data. Cloud sync otomatis aktif kembali pada {new Date(quotaPausedUntil).toLocaleString()}.
                      </span>
                    </div>
                  </div>
                  <a
                    href={FIRESTORE_CONSOLE_UPGRADE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-bold text-center transition-colors"
                  >
                    Buka Konsol Firebase
                  </a>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-[#101722] border border-[#1a2332] flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-200 block">Transaksi ACID Langsung</span>
                    <span className="text-[10px] text-slate-500">Mencegah race condition & overwriting</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#101722] border border-[#1a2332] flex items-center gap-2">
                  <Radio className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-200 block">Real-time Cloud Push</span>
                    <span className="text-[10px] text-slate-500">Tersinkron instan ke seluruh APK</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#101722] border border-[#1a2332] flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-200 block">Dual Redundancy</span>
                    <span className="text-[10px] text-slate-500">Server Disk + Firestore + Local Storage</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Render Standalone AdminPanel with Atomic Controller */}
            <div className="relative">
              <React.Suspense
                fallback={
                  <div className="py-12 text-center text-xs text-slate-400">
                    Memuat Panel Admin...
                  </div>
                }
              >
                <AdminPanel
                  isOpen={true}
                  onClose={() => {
                    navigate('wallet');
                  }}
                  atomicController={atomicController}
                />
              </React.Suspense>
            </div>
          </div>
        )}
      </main>

      {/* Developer Footer */}
      <footer className="bg-[#07090d] border-t border-[#161d28] py-4 text-center text-xs text-slate-500 select-none">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Arsitektur Protokol BaseRocky & Ruang Kerja Pengembang</span>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-slate-600">Rute: /developer</span>
            <span className="text-slate-700">|</span>
            <span className="text-[11px] text-emerald-500/80 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              <span>Pengaman Aktif</span>
            </span>
          </div>
        </div>
      </footer>

      {/* Developer Wallet Whitelist Management Modal */}
      <DeveloperWalletWhitelistModal
        isOpen={showWhitelistModal}
        onClose={() => setShowWhitelistModal(false)}
      />
    </div>
  );
};

