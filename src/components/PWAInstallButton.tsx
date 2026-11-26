import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, CheckCircle2, MoreVertical } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { NativeBridge } from '../services/nativeBridge';

interface PWAInstallButtonProps {
  variant?: 'pill' | 'compact';
  className?: string;
  onOpenApkModal?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'pill',
  className = '',
  onOpenApkModal,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Never show install prompt when already running inside standalone PWA or Capacitor APK
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    NativeBridge.hapticFeedback('medium');
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  // Show on mobile (Android/iOS) OR whenever browser reports installable on desktop
  if (!isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'compact'
            ? `flex items-center gap-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300 transition-all active:scale-95 cursor-pointer ${className}`
            : `flex items-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs sm:text-sm font-extrabold text-black shadow-[0_0_15px_rgba(16,185,129,0.3)] transition-all active:scale-95 cursor-pointer ${className}`
        }
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 stroke-[2.5]" />
        )}
        <span>{isIOS ? 'Pasang di iPhone' : 'Pasang App'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0f141c] border border-[#1e2736] p-6 shadow-2xl text-slate-100 space-y-4 relative">
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#18202d] hover:bg-[#222c3e] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <img
                src="/baserocky-192.png?v=15"
                alt="BaseRocky"
                className="w-11 h-11 rounded-2xl border border-[#0052fe] object-cover shrink-0"
              />
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {isIOS ? 'Pasang di iPhone / iPad' : 'Pasang di HP Android'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Gratis, aman, &amp; bebas blokir Play Protect
                </p>
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0052fe] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <p className="text-slate-300 leading-relaxed">
                    Buka halaman ini menggunakan browser <b>Safari</b> di iPhone/iPad Anda.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0052fe] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <p className="text-slate-300 leading-relaxed flex items-center gap-1 flex-wrap">
                    <span>Ketuk ikon</span>
                    <strong className="text-white inline-flex items-center gap-1">
                      Bagikan / Share <Share className="w-3.5 h-3.5 text-[#00f0ff]" />
                    </strong>
                    <span>di bilah bawah Safari.</span>
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0052fe] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <p className="text-slate-300 leading-relaxed flex items-center gap-1 flex-wrap">
                    <span>Pilih</span>
                    <strong className="text-emerald-300 inline-flex items-center gap-1">
                      Tambahkan ke Layar Utama <PlusSquare className="w-3.5 h-3.5" />
                    </strong>
                    <span>lalu ketuk <b>Tambah</b>.</span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-black font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <p className="text-slate-300 leading-relaxed">
                    Buka alamat website ini di browser <b>Google Chrome</b> atau <b>Edge</b>.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-black font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <p className="text-slate-300 leading-relaxed flex items-center gap-1 flex-wrap">
                    <span>Ketuk ikon menu</span>
                    <strong className="text-white inline-flex items-center">
                      Titik Tiga <MoreVertical className="w-3.5 h-3.5 text-[#00f0ff]" />
                    </strong>
                    <span>di pojok kanan atas browser.</span>
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-black font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <p className="text-slate-300 leading-relaxed">
                    Pilih <strong className="text-emerald-300">"Instal aplikasi"</strong> atau{' '}
                    <strong className="text-emerald-300">"Tambahkan ke Layar Utama"</strong>.
                  </p>
                </div>
              </div>
            )}

            <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center gap-2 text-[11px] text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Aplikasi terpasang penuh layar tanpa bilah browser!</span>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {!isIOS && onOpenApkModal && (
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    onOpenApkModal();
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#182333] hover:bg-[#202e42] border border-[#2e405a] text-xs font-bold text-[#00f0ff] cursor-pointer"
                >
                  Atau Unduh File APK Android (.apk)
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#1e2736] hover:bg-[#283447] text-xs font-bold text-white cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
