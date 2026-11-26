import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
  RotateCcw,
  Server
} from 'lucide-react';
import {
  AdminAuthStatus,
  clearConfiguredBackendUrl,
  fetchAdminAuthStatus,
  getConfiguredBackendUrl,
  normalizeBackendBaseUrl,
  setConfiguredBackendUrl
} from '../services/adminAuthService';

interface BackendServerConnectorProps {
  authStatus: AdminAuthStatus;
  isId: boolean;
  onStatusUpdated?: (status: AdminAuthStatus) => void;
  compact?: boolean;
}

export const BackendServerConnector: React.FC<BackendServerConnectorProps> = ({
  authStatus,
  isId,
  onStatusUpdated,
  compact = false
}) => {
  const [serverInput, setServerInput] = useState<string>(() => getConfiguredBackendUrl());
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const current = getConfiguredBackendUrl();
    if (current && !serverInput) {
      setServerInput(current);
    }
  }, [authStatus.activeBackendOrigin]);

  const shouldRender = authStatus.serverReachable === false || Boolean(authStatus.isCustomBackend);
  if (!shouldRender) return null;

  const safePreviewHref = normalizeBackendBaseUrl(serverInput || authStatus.activeBackendOrigin || '');

  const handleConnect = async () => {
    setFeedback(null);
    const { ok, normalized } = setConfiguredBackendUrl(serverInput);
    if (!ok) {
      setFeedback({
        type: 'err',
        text: isId
          ? 'Masukkan URL server Node.js HTTPS yang valid (misalnya https://aplikasi-anda.run.app).'
          : 'Enter a valid HTTPS Node.js server URL (e.g. https://your-app.run.app).'
      });
      return;
    }

    setServerInput(normalized);
    setIsTesting(true);
    try {
      const nextStatus = await fetchAdminAuthStatus();
      if (onStatusUpdated) onStatusUpdated(nextStatus);
      if (nextStatus.serverReachable) {
        setFeedback({
          type: 'ok',
          text: isId
            ? `Terhubung ke server backend (${normalized}). Silakan masukkan sandi admin.`
            : `Connected to backend server (${normalized}). Enter your admin passcode.`
        });
      } else {
        setFeedback({
          type: 'err',
          text:
            nextStatus.nonJsonKind === 'google_auth'
              ? isId
                ? 'URL tersebut dilindungi login proxy Google. Buka langsung URL server di tab browser baru untuk login Admin.'
                : 'That URL is behind Google proxy sign-in. Open that server URL directly in a browser tab to log in.'
              : isId
                ? `Server di ${normalized} belum merespons API JSON (${nextStatus.diagnosticHint || 'tidak terjangkau'}).`
                : `Server at ${normalized} did not return JSON API (${nextStatus.diagnosticHint || 'unreachable'}).`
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
    setIsTesting(true);
    try {
      const nextStatus = await fetchAdminAuthStatus();
      if (onStatusUpdated) onStatusUpdated(nextStatus);
    } finally {
      setIsTesting(false);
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
            onClick={handleReset}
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
                ? 'Halaman statis / APK tanpa server Node.js'
                : 'Static host / APK shell without Node.js server'
              : authStatus.nonJsonKind === 'google_auth'
                ? isId
                  ? 'Server terproteksi proxy Google'
                  : 'Server gated behind Google proxy'
                : isId
                  ? 'Server autentikasi (/api/admin/auth) tidak terjangkau'
                  : 'Auth backend (/api/admin/auth) is unreachable'}
          </span>
          <span className="block text-amber-200/85 leading-relaxed">
            {authStatus.nonJsonKind === 'spa_index'
              ? isId
                ? 'Secret ADMIN_PASSCODE hanya berjalan di server Node.js (bukan di hosting statis). Masukkan URL server Node.js aktif Anda di bawah atau buka langsung URL server tersebut.'
                : 'Your ADMIN_PASSCODE secret runs on the Node.js server (not static hosting). Enter your active Node.js server URL below or open that server URL directly.'
              : isId
                ? 'Pastikan Anda terhubung ke URL web server Node.js yang aktif.'
                : 'Make sure you are connected to the active Node.js server URL.'}
          </span>
          {authStatus.diagnosticHint && (
            <span className="block font-mono text-[10px] text-amber-200/70 break-all">
              {authStatus.diagnosticHint}
            </span>
          )}
        </div>
      </div>

      <div className="pt-1.5 border-t border-amber-500/20 space-y-1.5">
        <label className="text-[10px] font-semibold text-amber-300/90 flex items-center gap-1">
          <Server className="w-3 h-3" />
          <span>{isId ? 'Hubungkan URL Server Node.js:' : 'Connect Node.js Server URL:'}</span>
        </label>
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
            placeholder="https://your-nodejs-server.run.app"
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

        <div className="flex items-center justify-between gap-2 flex-wrap">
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
          {authStatus.isCustomBackend && (
            <button
              type="button"
              onClick={() => void handleReset()}
              className="text-[10px] text-amber-300 hover:text-white flex items-center gap-1 cursor-pointer ml-auto"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>{isId ? 'Gunakan Origin Saat Ini' : 'Use Current Origin'}</span>
            </button>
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
    </div>
  );
};
