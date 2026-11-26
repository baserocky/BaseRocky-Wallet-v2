import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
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
  const [showManualUrl, setShowManualUrl] = useState<boolean>(() => Boolean(getConfiguredBackendUrl()));
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const current = getConfiguredBackendUrl();
    if (current) {
      setServerInput(current);
      setShowManualUrl(true);
    }
  }, [authStatus.activeBackendOrigin, authStatus.isCustomBackend]);

  const shouldRender = authStatus.serverReachable === false || Boolean(authStatus.isCustomBackend);
  if (!shouldRender) return null;

  const safePreviewHref = normalizeBackendBaseUrl(serverInput || authStatus.activeBackendOrigin || '');

  const handleConnect = async () => {
    setFeedback(null);
    const trimmed = serverInput.trim();
    if (!trimmed) return;

    if (!normalizeBackendBaseUrl(trimmed)) {
      setFeedback({
        type: 'err',
        text: isId
          ? 'URL tidak valid. Jangan masukkan google.com — masukkan URL server aplikasi Node.js Anda (misalnya https://aplikasi-anda.run.app).'
          : 'Invalid URL. Do not enter google.com — enter your BaseRocky Node.js server URL (e.g. https://your-app.run.app).'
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
                ? 'URL tersebut dilindungi login Google. Buka langsung Shared App URL AI Studio di tab browser baru untuk login Admin.'
                : 'That URL is protected by Google login. Open the AI Studio Shared App URL directly in a browser tab to sign in.'
              : res.errorKind === 'spa_index'
                ? isId
                  ? 'URL tersebut hanya hosting statis (mengembalikan index.html), bukan server Node.js.'
                  : 'That URL only serves static files (returned index.html), not the Node.js backend.'
                : isId
                  ? `Server tidak merespons API JSON (${res.diagnosticHint || 'tidak terjangkau'}). URL tidak disimpan.`
                  : `Server did not return JSON API (${res.diagnosticHint || 'unreachable'}). URL was not saved.`
        });
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleReset = async () => {
    clearConfiguredBackendUrl();
    setServerInput('');
    setFeedback(null);
    setShowManualUrl(false);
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
        setFeedback({
          type: 'ok',
          text: isId
            ? `Terverifikasi sebagai Google Admin (${user.email}). Membuka panel...`
            : `Verified as Google Admin (${user.email}). Opening panel...`
        });
        if (onGoogleAdminSuccess) onGoogleAdminSuccess();
      } else {
        await signOutFirebaseAdmin().catch(() => {});
        setFeedback({
          type: 'err',
          text: isId
            ? `Hanya email pengembang terverifikasi (${ADMIN_PRIMARY_EMAIL}) yang diizinkan.`
            : `Only verified developer email (${ADMIN_PRIMARY_EMAIL}) is permitted.`
        });
      }
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user') return;
      if (code === 'auth/unauthorized-domain') {
        setFeedback({
          type: 'err',
          text: isId
            ? `Domain ini belum didaftarkan di Firebase Authentication -> Authorized domains. Tambahkan domain ini di Firebase Console atau buka lewat Shared App URL AI Studio.`
            : `This domain is not in Firebase Authentication -> Authorized domains. Add it in Firebase Console or open via AI Studio Shared App URL.`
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
      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 text-left space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span className="font-semibold truncate">
              {isId ? 'Server Backend Terhubung:' : 'Backend Connected:'}{' '}
              <span className="font-mono text-emerald-200">{authStatus.activeBackendOrigin}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleReset()}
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
        compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-2.5'
      } rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 text-left`}
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
        <div className="space-y-1 min-w-0">
          <span className="block font-semibold text-amber-300">
            {authStatus.nonJsonKind === 'spa_index'
              ? isId
                ? 'Hosting Statis / APK Tanpa Server Node.js'
                : 'Static Host / APK Without Node.js Server'
              : authStatus.nonJsonKind === 'google_auth'
                ? isId
                  ? 'Server Terproteksi Login Google'
                  : 'Server Protected by Google Login'
                : isId
                  ? 'Server Autentikasi Tidak Terjangkau'
                  : 'Auth Backend Unreachable'}
          </span>
          <span className="block text-amber-200/85 leading-relaxed">
            {authStatus.nonJsonKind === 'spa_index'
              ? isId
                ? 'Halaman ini tidak memiliki backend Node.js untuk memeriksa ADMIN_PASSCODE dari Secrets AI Studio. Gunakan tombol Google Admin di bawah atau buka aplikasi langsung lewat Shared App URL / Deploy URL AI Studio.'
                : 'This static page has no Node.js backend to verify your AI Studio ADMIN_PASSCODE secret. Sign in with Google Admin below or open the app directly from your AI Studio Shared App / Deploy URL.'
              : isId
                ? 'Koneksi ke server backend gagal atau URL kustom tidak valid.'
                : 'Connection to the backend server failed or custom URL is invalid.'}
          </span>
        </div>
      </div>

      {authStatus.isCustomBackend && (
        <button
          type="button"
          onClick={() => void handleReset()}
          className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{isId ? 'Reset URL Server (Kembali ke Origin Utama)' : 'Reset Server URL (Restore Default)'}</span>
        </button>
      )}

      {onGoogleAdminSuccess && (
        <button
          type="button"
          disabled={isGoogleSigningIn}
          onClick={() => void handleGoogleSignIn()}
          className="w-full py-2 px-3 rounded-lg bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/40 text-[#00f0ff] font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
        >
          {isGoogleSigningIn ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5" />
          )}
          <span>
            {isId
              ? `Masuk via Google Admin (${ADMIN_PRIMARY_EMAIL})`
              : `Sign in via Google Admin (${ADMIN_PRIMARY_EMAIL})`}
          </span>
        </button>
      )}

      <div className="pt-1 border-t border-amber-500/20">
        <button
          type="button"
          onClick={() => setShowManualUrl((prev) => !prev)}
          className="w-full flex items-center justify-between text-[10px] font-semibold text-amber-300/90 hover:text-white py-0.5 cursor-pointer"
        >
          <span className="flex items-center gap-1">
            <Server className="w-3 h-3" />
            <span>{isId ? 'Punya Server Cloud Run / Node.js Sendiri? (Opsional)' : 'Have Your Own Node.js Server URL? (Optional)'}</span>
          </span>
          {showManualUrl ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {showManualUrl && (
          <div className="pt-2 space-y-1.5">
            <p className="text-[10px] text-amber-200/75 leading-snug">
              {isId
                ? 'Tempel hanya URL Deploy / Cloud Run aplikasi BaseRocky Anda (bukan google.com).'
                : 'Paste only your deployed BaseRocky Node.js server URL (not google.com).'}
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
                placeholder="https://nama-service-anda.run.app"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#090d14] border border-amber-500/30 focus:border-[#00f0ff] text-[11px] font-mono text-white placeholder:text-slate-500 outline-none"
              />
              <button
                type="button"
                disabled={isTesting || !serverInput.trim()}
                onClick={() => void handleConnect()}
                className="px-2.5 py-1.5 rounded-lg bg-[#00f0ff] hover:bg-[#00d8e6] disabled:opacity-40 text-black font-bold text-[11px] shrink-0 flex items-center gap-1 cursor-pointer transition-colors"
              >
                {isTesting ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Link2 className="w-3 h-3" />
                )}
                <span>{isId ? 'Hubungkan' : 'Connect'}</span>
              </button>
            </div>

            {safePreviewHref && safePreviewHref !== (typeof window !== 'undefined' ? window.location.origin : '') && (
              <a
                href={safePreviewHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#00f0ff] hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{isId ? 'Buka URL Server di Tab Baru' : 'Open Server URL in New Tab'}</span>
              </a>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <p
          className={`text-[10px] leading-snug ${
            feedback.type === 'ok' ? 'text-emerald-300' : 'text-[#ff6b8b]'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
};
