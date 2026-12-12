import React from 'react';
import { ToastNotification } from '../types';
import {
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Info,
  ExternalLink,
  X,
  Copy,
  Check
} from 'lucide-react';
import { NativeBridge } from '../services/nativeBridge';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface ToastContainerProps {
  toasts: ToastNotification[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  const { isId } = useAppLanguage();
  const [copiedHash, setCopiedHash] = React.useState<string | null>(null);

  if (toasts.length === 0) return null;

  const handleCopy = (hash: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedHash(null), 2000);
  };

  // Limit display to at most 2 toasts at a time on mobile to prevent cluttering the viewport
  const visibleToasts = toasts.slice(0, 2);

  return (
    <div
      id="global-toast-container"
      className="fixed top-3 left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0 z-[99999] flex flex-col gap-2 w-[calc(100%-1.5rem)] max-w-sm pointer-events-none transition-all duration-300 pt-[env(safe-area-inset-top,0px)]"
    >
      {visibleToasts.map(toast => {
        const isPending = toast.type === 'pending';
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';
        const isInfo = toast.type === 'info';

        // Border and glow color styles
        let borderClass = 'border-[#212835]';
        let bgClass = 'bg-[#121720]';
        let iconBgClass = 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30';
        let glowClass = 'shadow-lg shadow-black/40';

        if (isPending) {
          borderClass = 'border-cyan-500/50 shadow-cyan-500/10';
          bgClass = 'bg-[#0e1622]';
          iconBgClass = 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40';
          glowClass = 'shadow-xl shadow-cyan-950/40';
        } else if (isSuccess) {
          borderClass = 'border-emerald-500/50 shadow-emerald-500/15';
          bgClass = 'bg-[#0e1c16]';
          iconBgClass = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
          glowClass = 'shadow-xl shadow-emerald-950/40';
        } else if (isError) {
          borderClass = 'border-rose-500/50 shadow-rose-500/15';
          bgClass = 'bg-[#1c1014]';
          iconBgClass = 'bg-rose-500/20 text-rose-400 border-rose-500/40';
          glowClass = 'shadow-xl shadow-rose-950/40';
        } else if (isWarning) {
          borderClass = 'border-amber-500/50 shadow-amber-500/15';
          bgClass = 'bg-[#1d160b]';
          iconBgClass = 'bg-amber-500/20 text-amber-400 border-amber-500/40';
          glowClass = 'shadow-xl shadow-amber-950/40';
        } else if (isInfo) {
          borderClass = 'border-blue-500/40 shadow-blue-500/10';
          bgClass = 'bg-[#101726]';
          iconBgClass = 'bg-blue-500/20 text-blue-400 border-blue-500/30';
          glowClass = 'shadow-xl shadow-blue-950/30';
        }

        return (
          <div
            key={toast.id}
            id={`toast-${toast.id}`}
            className={`pointer-events-auto w-full p-3.5 rounded-2xl border ${borderClass} ${bgClass} ${glowClass} transition-all duration-300 transform translate-y-0 opacity-100 animate-slide-down flex flex-col gap-2 relative overflow-hidden group`}
          >
            {/* Header row */}
            <div className="flex items-start gap-3">
              {/* Status Icon */}
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 ${iconBgClass} transition-transform group-hover:scale-105`}
              >
                {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {isSuccess && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                {isError && <AlertTriangle className="w-4 h-4 text-rose-400" />}
                {isWarning && <AlertTriangle className="w-4 h-4 text-amber-400" />}
                {isInfo && <Info className="w-4 h-4 text-blue-400" />}
              </div>

              {/* Text content */}
              <div className="flex-1 min-w-0 pr-4">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h4 className="text-xs font-bold text-white tracking-tight leading-tight">
                    {toast.title}
                  </h4>
                  {isPending && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 animate-pulse">
                      {toast.badgeLabel || (isId ? 'Menunggu' : 'Pending')}
                    </span>
                  )}
                  {isSuccess && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {toast.badgeLabel || (isId ? 'Terkonfirmasi' : 'Confirmed')}
                    </span>
                  )}
                  {isWarning && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {toast.badgeLabel || (isId ? 'Peringatan' : 'Warning')}
                    </span>
                  )}
                  {isError && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                      {toast.badgeLabel || (isId ? 'Gagal' : 'Failed')}
                    </span>
                  )}
                  {isInfo && toast.badgeLabel && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                      {toast.badgeLabel}
                    </span>
                  )}
                </div>

                {toast.message && (
                  <p className="text-[11px] text-slate-300 mt-1 leading-snug break-words font-medium">
                    {toast.message}
                  </p>
                )}

                {/* Tx Hash / Explorer row if present */}
                {toast.txHash && (
                  <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/5 text-[10px]">
                    <span className="font-mono text-slate-400 truncate max-w-[120px]">
                      {toast.txHash.slice(0, 8)}...{toast.txHash.slice(-6)}
                    </span>
                    <button
                      onClick={(e) => handleCopy(toast.txHash!, e)}
                      className="p-1 text-slate-400 hover:text-white rounded hover:bg-white/10 transition-colors"
                      title={isId ? 'Salin Hash Transaksi' : 'Copy Transaction Hash'}
                    >
                      {copiedHash === toast.txHash ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                    {toast.explorerUrl && (
                      <a
                        href={toast.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-semibold hover:underline ml-auto"
                      >
                        <span>Explorer</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                {/* Optional Custom Action */}
                {toast.action && (
                  <div className="mt-2 pt-1.5">
                    <button
                      onClick={() => {
                        toast.action?.onClick();
                        onDismiss(toast.id);
                      }}
                      className="px-2.5 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-[10px] font-bold rounded-lg transition-colors"
                    >
                      {toast.action.label}
                    </button>
                  </div>
                )}
              </div>

              {/* Close Button */}
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onDismiss(toast.id);
                }}
                className="absolute top-2.5 right-2.5 p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                title={isId ? 'Tutup Notifikasi' : 'Close Notification'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Optional Progress animation for self-dismissing toasts */}
            {toast.duration && toast.duration > 0 && !isPending && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/5 overflow-hidden">
                <div
                  className={`h-full ${
                    isSuccess ? 'bg-emerald-400' : isError ? 'bg-rose-400' : isWarning ? 'bg-amber-400' : 'bg-cyan-400'
                  } opacity-60 animate-toast-progress`}
                  style={{ animationDuration: `${toast.duration}ms` }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
