import React, { useState } from 'react';
import { X } from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

interface FloatingAppBannerProps {
  onOpenDownloadModal: () => void;
}

export const FloatingAppBanner: React.FC<FloatingAppBannerProps> = ({
  onOpenDownloadModal
}) => {
  const [dismissed, setDismissed] = useState(false);
  const { t } = useLandingLanguage();

  if (dismissed) return null;

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-6 sm:w-96 z-50 animate-fade-in select-none">
      <div className="relative flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#1b252f]/90 backdrop-blur-xl border border-white/10 shadow-[0_15px_40px_rgba(0,0,0,0.8)]">
        {/* Dismiss 'x' button */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setDismissed(true);
          }}
          className="absolute -top-2.5 -right-2 w-6 h-6 rounded-full bg-[#2a3745] hover:bg-[#3b4b5e] border border-white/10 text-slate-300 flex items-center justify-center transition-all shadow-md cursor-pointer"
          aria-label="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Left: Brand Icon & Text */}
        <div className="flex items-center gap-2.5 min-w-0">
          <BaseRockyLogo size={40} showGlow={true} className="shrink-0" />

          <div className="min-w-0 space-y-0.5">
            <h4 className="text-xs sm:text-sm font-black text-white truncate tracking-tight font-sans">
              {t.banner.title}
            </h4>
            <p className="text-[10px] sm:text-[11px] text-slate-300 truncate font-normal">
              {t.banner.subtitle}
            </p>
          </div>
        </div>

        {/* Right: Cyan Pill Download Button */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenDownloadModal();
          }}
          className="shrink-0 py-2 px-4 rounded-full bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
        >
          {t.banner.download}
        </button>
      </div>
    </div>
  );
};
