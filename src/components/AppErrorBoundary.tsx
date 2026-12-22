import React from 'react';
import { BaseRockyLogo } from './BaseRockyLogo';
import { RotateCcw, Home, Trash2, AlertTriangle } from 'lucide-react';
import { getStoredAppLanguage } from '../services/i18n';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  scopeName?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isCleaning: boolean;
}

const NON_VAULT_CACHE_KEYS = [
  'baserocky_settings_v2',
  'baserocky_system_features_v1',
  'baserocky_presale_campaigns_v2',
  'baserocky_custom_dapps',
  'baserocky_last_route'
];

async function clearServiceWorkersAndHttpCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
    }
  } catch {
    // Ignore SW unregister errors
  }

  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
    }
  } catch {
    // Ignore CacheStorage errors
  }
}

const ReactComponentBase = React.Component as unknown as new <P, S>(props: P) => {
  props: P;
  state: S;
  setState: (partial: Partial<S>) => void;
};

export class AppErrorBoundary extends ReactComponentBase<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isCleaning: false
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    const isId = getStoredAppLanguage() === 'id';
    return {
      hasError: true,
      errorMessage: error?.message || (isId ? 'Terjadi kesalahan saat merender tampilan.' : 'An error occurred while rendering the view.')
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error(`[BaseRocky ErrorBoundary:${this.props.scopeName || 'root'}]`, error, errorInfo);
    if (typeof window !== 'undefined') {
      (window as any).__BASEROCKY_APP_MOUNTED__ = true;
    }
  }

  handleReloadWithCacheClear = async () => {
    this.setState({ isCleaning: true });
    await clearServiceWorkersAndHttpCaches();
    try {
      sessionStorage.removeItem('baserocky_boot_recovery_attempted');
    } catch {}
    window.location.reload();
  };

  handleRepairUiState = async () => {
    this.setState({ isCleaning: true });
    await clearServiceWorkersAndHttpCaches();
    try {
      // NEVER touch baserocky_vault_v2 or encrypted keystore data
      NON_VAULT_CACHE_KEYS.forEach((key) => {
        try {
          localStorage.removeItem(key);
        } catch {}
      });
      sessionStorage.removeItem('baserocky_boot_recovery_attempted');
    } catch {}
    window.location.reload();
  };

  handleGoHome = async () => {
    await clearServiceWorkersAndHttpCaches();
    window.location.href = '/';
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isId = getStoredAppLanguage() === 'id';

    return (
      <div className="min-h-screen bg-[#0c0e12] text-slate-100 flex items-center justify-center p-5 select-none">
        <div className="w-full max-w-md bg-[#141922] border border-[#252e3e] rounded-3xl p-6 shadow-2xl space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            <BaseRockyLogo size={64} showGlow={true} />
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{isId ? 'Pemulihan Tampilan Otomatis' : 'Automatic Display Recovery'}</span>
            </div>
            <h1 className="text-xl font-extrabold text-white tracking-tight">
              {isId ? 'Aplikasi Mengalami Kendala Tampilan' : 'Display Rendering Issue'}
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isId
                ? 'Jangan khawatir — data dompet & seed phrase terenkripsi Anda tetap aman di perangkat. Tekan tombol di bawah untuk menyegarkan cache dan memuat ulang tampilan.'
                : 'Do not worry — your wallet data and encrypted seed phrase remain safe on your device. Tap below to clear cached UI assets and reload.'}
            </p>
          </div>

          {this.state.errorMessage && (
            <div className="bg-[#0c0e12] border border-[#1e2634] rounded-2xl p-3 text-[11px] font-mono text-rose-300 break-words max-h-24 overflow-y-auto">
              {this.state.errorMessage}
            </div>
          )}

          {/removeChild|insertBefore|not a child|bukanlah anak/i.test(this.state.errorMessage || '') && (
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-3 text-[11px] text-amber-200 leading-relaxed">
              {isId
                ? 'Tips: Matikan fitur Terjemahan Otomatis (Google Translate) di Chrome/browser HP untuk situs ini agar tampilan tidak terganggu.'
                : 'Tip: Please disable browser Auto-Translate (Google Translate) for this site to prevent rendering conflicts.'}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              onClick={this.handleReloadWithCacheClear}
              disabled={this.state.isCleaning}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#0052fe] hover:bg-[#1a66ff] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className={`w-4 h-4 ${this.state.isCleaning ? 'animate-spin' : ''}`} />
              <span>
                {this.state.isCleaning
                  ? (isId ? 'Menyegarkan...' : 'Refreshing...')
                  : (isId ? 'Muat Ulang & Segarkan Cache' : 'Reload & Refresh Cache')}
              </span>
            </button>

            <button
              onClick={this.handleRepairUiState}
              disabled={this.state.isCleaning}
              className="w-full py-3 px-4 rounded-2xl bg-[#1b2230] hover:bg-[#232c3d] border border-[#2b364a] text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>
                {isId ? 'Reset Cache Tampilan (Aman untuk Dompet)' : 'Reset UI Cache (Safe for Wallet)'}
              </span>
            </button>

            <button
              onClick={this.handleGoHome}
              disabled={this.state.isCleaning}
              className="w-full py-3 px-4 rounded-2xl bg-transparent hover:bg-white/5 text-slate-400 hover:text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isId ? 'Kembali ke Halaman Utama' : 'Back to Home Page'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
