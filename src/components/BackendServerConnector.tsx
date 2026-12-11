import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Link2,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck
} from 'lucide-react';
import {
  AdminAuthStatus,
  clearConfiguredBackendUrl,
  connectBackendServerUrl,
  fetchAdminAuthStatus,
  getConfiguredBackendUrl,
  normalizeBackendBaseUrl
} from '../services/adminAuthService';
import {
  ADMIN_PRIMARY_EMAIL,
  isVerifiedAdminFirebaseUser,
  signInAdminWithGoogle,
  signOutFirebaseAdmin
} from '../services/firebaseClient';
import { syncCurrentCatalogToCloudFirestore } from '../services/adminFirestoreAtomicService';

interface BackendServerConnectorProps {
  authStatus: AdminAuthStatus;
  isId: boolean;
  onStatusUpdated?: (status: AdminAuthStatus) => void;
  onGoogleAdminSuccess?: () => void;
  compact?: boolean;
}

export const BackendServerConnector: React.FC<BackendServerConnectorProps> = ({
  authStatus,
  isId,
  onStatusUpdated,
  onGoogleAdminSuccess,
  compact = false
}) => {
  const [serverInput, setServerInput] = useState<string>(() => getConfiguredBackendUrl());
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState<boolean>(false);
  const [showAdvancedUrl, setShowAdvancedUrl] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const current = getConfiguredBackendUrl();
    if (current) {
      setServerInput(current);
    }
  }, [authStatus.activeBackendOrigin, authStatus.isCustomBackend]);

  const shouldRender = authStatus.serverReachable === false || Boolean(authStatus.isCustomBackend);
  if (!shouldRender) return null;

  const handleConnect = async () => {
    setFeedback(null);
    const trimmed = serverInput.trim();
    if (!trimmed) return;

    if (!normalizeBackendBaseUrl(trimmed)) {
      setFeedback({
        type: 'err',
        text: isId
          ? 'URL tidak valid. Masukkan hanya URL server Node.js BaseRocky (bukan baserocky.com atau google.com).'
          : 'Invalid URL. Enter only your BaseRocky Node.js server URL (not baserocky.com or google.com).'
      });
      return;
    }

    setIsTesting(true);
    try {
      const res = await connectBackendServerUrl(trimmed);
      if (res.ok && res.status) {
        setServerInput(res.normalized);
        if (onStatusUpdated) onStatusUpdated(res.status);
        setFeedback({
          type: 'ok',
          text: isId
            ? `Terhubung ke server (${res.normalized}). Silakan masukkan sandi admin.`
            : `Connected to server (${res.normalized}). Enter your admin passcode.`
        });
      } else {
        setFeedback({
          type: 'err',
          text:
            res.errorKind === 'google_auth'
              ? isId
                ? 'URL tersebut dilindungi login Google. Buka langsung URL Shared App / Deploy di tab browser baru.'
                : 'That URL is behind Google login. Open the Shared App / Deploy URL directly in a browser tab.'
              : res.errorKind === 'spa_index'
                ? isId
                  ? 'URL tersebut hanya hosting statis (tanpa server Node.js).'
                  : 'That URL only serves static files (no Node.js server).'
                : isId
                  ? `Server di URL tersebut tidak terjangkau (${res.diagnosticHint || 'error'}).`
                  : `Server at that URL is unreachable (${res.diagnosticHint || 'error'}).`
        });
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleRetrySameOrigin = async () => {
    clearConfiguredBackendUrl();
    setServerInput('');
    setFeedback(null);
    setShowAdvancedUrl(false);
    setIsTesting(true);
    try {
      const nextStatus = await fetchAdminAuthStatus();
      if (onStatusUpdated) onStatusUpdated(nextStatus);
    } finally {
      setIsTesting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFeedback(null);
    setIsGoogleSigningIn(true);
    try {
      const user = await signInAdminWithGoogle();
      if (isVerifiedAdminFirebaseUser(user)) {
        await syncCurrentCatalogToCloudFirestore().catch(() => {});
        setFeedback({
          type: 'ok',
          text: isId
            ? `Terverifikasi sebagai ${user.email} & tersinkron ke Cloud Global. Membuka panel...`
            : `Verified as ${user.email} & synced to Cloud Global. Opening panel...`
        });
        if (onGoogleAdminSuccess) onGoogleAdminSuccess();
      } else {
        await signOutFirebaseAdmin().catch(() => {});
        setFeedback({
          type: 'err',
          text: isId
            ? `Hanya email admin resmi (${ADMIN_PRIMARY_EMAIL}) yang diizinkan.`
            : `Only authorized admin email (${ADMIN_PRIMARY_EMAIL}) is permitted.`
        });
      }
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user') return;
      if (code === 'auth/unauthorized-domain') {
        setFeedback({
          type: 'err',
          text: isId
            ? 'Domain ini belum diizinkan di Firebase Console (Authentication -> Settings -> Authorized domains). Tambahkan domain ini di Firebase Console atau buka aplikasi dari URL AI Studio.'
            : 'This domain is not authorized in Firebase Console (Authentication -> Settings -> Authorized domains). Add this domain in Firebase Console or open the app via AI Studio.'
        });
      } else {
        setFeedback({
          type: 'err',
          text: isId
            ? `Gagal masuk dengan Google Admin (${err?.message || 'Dibatalkan'}).`
            : `Google Admin sign-in failed (${err?.message || 'Cancelled'}).`
        });
      }
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  if (authStatus.serverReachable !== false && authStatus.isCustomBackend) {
    return (
      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span className="font-semibold truncate">
              {isId ? 'Server Terhubung:' : 'Server Connected:'}{' '}
              <span className="font-mono text-emerald-200">{authStatus.activeBackendOrigin}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleRetrySameOrigin()}
            className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold shrink-0 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      } rounded-2xl bg-[#0d1420] border border-amber-500/30 text-xs text-slate-200 text-left`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
        <div className="space-y-1 min-w-0">
          <span className="block font-bold text-amber-300 text-xs">
            {isId
              ? 'Sandi ADMIN_PASSCODE hanya aktif di Server AI Studio'
              : 'ADMIN_PASSCODE only runs on the AI Studio Server'}
          </span>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {isId
              ? 'Halaman statis / APK ini tidak menyimpan Secret ADMIN_PASSCODE. Untuk masuk dari sini, gunakan tombol Google Admin di bawah — atau buka aplikasi langsung lewat AI Studio / link Deploy.'
              : 'This static page / APK does not hold your AI Studio ADMIN_PASSCODE secret. Sign in with Google Admin below, or open the app directly from AI Studio / your Deploy URL.'}
          </p>
        </div>
      </div>

      {onGoogleAdminSuccess && (
        <button
          type="button"
          disabled={isGoogleSigningIn}
          onClick={() => void handleGoogleSignIn()}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#00b4ff] hover:opacity-95 text-black font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md disabled:opacity-50"
        >
          {isGoogleSigningIn ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <ShieldCheck className="w-4 h-4" />
          )}
          <span>
            {isId
              ? `Masuk dengan Google (${ADMIN_PRIMARY_EMAIL})`
              : `Sign in with Google (${ADMIN_PRIMARY_EMAIL})`}
          </span>
        </button>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          disabled={isTesting}
          onClick={() => void handleRetrySameOrigin()}
          className="text-[11px] font-semibold text-amber-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${isTesting ? 'animate-spin' : ''}`} />
          <span>{isId ? 'Coba Cek Server Ulang' : 'Retry Server Check'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowAdvancedUrl((prev) => !prev)}
          className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
        >
          <Server className="w-3 h-3" />
          <span>{isId ? 'Pengaturan Lanjutan' : 'Advanced'}</span>
          {showAdvancedUrl ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {showAdvancedUrl && (
        <div className="pt-2 border-t border-slate-700/60 space-y-1.5">
          <p className="text-[10px] text-slate-400 leading-snug">
            {isId
              ? 'Khusus jika Anda men-deploy backend Node.js server.ts sendiri (misalnya di Cloud Run publik):'
              : 'Only if you self-hosted the Node.js server.ts backend (e.g. public Cloud Run):'}
          </p>
          <div className="flex items-center gap-1.5">
            <input
              type="url"
              value={serverInput}
              onChange={(e) => {
                setServerInput(e.target.value);
                setFeedback(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleConnect();
                }
              }}
              placeholder="https://backend-cloudrun-anda.run.app"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#070b12] border border-slate-700 focus:border-[#00f0ff] text-[11px] font-mono text-white placeholder:text-slate-600 outline-none"
            />
            <button
              type="button"
              disabled={isTesting || !serverInput.trim()}
              onClick={() => void handleConnect()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-white font-bold text-[11px] shrink-0 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Link2 className="w-3 h-3" />
              <span>{isId ? 'Simpan' : 'Connect'}</span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p
          className={`text-[11px] leading-snug ${
            feedback.type === 'ok' ? 'text-emerald-300' : 'text-[#ff6b8b]'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
};
