import React, { useState, useEffect } from 'react';
import { BellRing, X, ExternalLink, Sparkles } from 'lucide-react';
import { NativeBridge } from '../services/nativeBridge';

export interface HeadsUpAlertPayload {
  title: string;
  body?: string;
  icon?: string;
  tag?: string;
  category?: string;
}

interface HeadsUpNotificationBannerProps {
  onOpenNotifications?: () => void;
}

export const HeadsUpNotificationBanner: React.FC<HeadsUpNotificationBannerProps> = ({ onOpenNotifications }) => {
  const [currentAlert, setCurrentAlert] = useState<HeadsUpAlertPayload | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleAlert = (e: Event) => {
      const customEvent = e as CustomEvent<HeadsUpAlertPayload>;
      if (!customEvent.detail || !customEvent.detail.title) return;

      setCurrentAlert(customEvent.detail);
      setIsVisible(true);

      // Play sound and trigger phone vibration
      NativeBridge.playNotificationSound('receive');
      NativeBridge.hapticFeedback('success');
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([150, 80, 150, 80, 250]);
        } catch {}
      }
    };

    window.addEventListener('baserocky-heads-up-alert', handleAlert as EventListener);
    return () => {
      window.removeEventListener('baserocky-heads-up-alert', handleAlert as EventListener);
    };
  }, []);

  // Auto dismiss after 6 seconds
  useEffect(() => {
    if (!isVisible) return;
    const timer = setTimeout(() => {
      setIsVisible(false);
    }, 6000);
    return () => clearTimeout(timer);
  }, [isVisible, currentAlert]);

  if (!isVisible || !currentAlert) return null;

  return (
    <div
      id="heads-up-push-notification"
      className="fixed top-2 left-1/2 -translate-x-1/2 w-[calc(100%-1rem)] max-w-sm z-[999999] pointer-events-auto transition-all duration-300 animate-in slide-in-from-top-4 fade-in"
    >
      <div className="p-3.5 rounded-2xl bg-[#0b1017]/95 border border-cyan-500/50 shadow-2xl shadow-cyan-950/60 backdrop-blur-xl space-y-2 text-white">
        {/* Header: App Name & Timestamp */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="flex items-center gap-2">
            <img
              src="/baserocky-192.png"
              alt="BaseRocky"
              className="w-5 h-5 rounded-full ring-1 ring-cyan-400/50 object-cover shrink-0"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-black tracking-wide text-cyan-400">BaseRocky Wallet</span>
              <span className="text-[9px] text-slate-400">• Baru Saja</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[9px] font-bold border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              Notifikasi HP
            </span>
            <button
              type="button"
              onClick={() => setIsVisible(false)}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-all cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div
          onClick={() => {
            setIsVisible(false);
            if (onOpenNotifications) {
              onOpenNotifications();
            }
          }}
          className="cursor-pointer group flex items-start gap-2.5 pt-0.5"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/30 flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform">
            <BellRing className="w-4 h-4 text-cyan-400 animate-bounce" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors leading-snug">
              {currentAlert.title}
            </div>
            {currentAlert.body && (
              <div className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed mt-0.5">
                {currentAlert.body}
              </div>
            )}
          </div>
        </div>

        {/* Action button */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-400" />
            <span>Ketuk untuk membuka kotak masuk</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setIsVisible(false);
              if (onOpenNotifications) {
                onOpenNotifications();
              }
            }}
            className="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
          >
            <span>Buka</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
