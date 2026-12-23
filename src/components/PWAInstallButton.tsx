import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, CheckCircle2, MoreVertical, Copy, Check, AlertTriangle } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { NativeBridge } from '../services/nativeBridge';
import { useAppLanguage } from '../hooks/useAppLanguage';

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
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, isIOSSafari, inAppName, install } = usePWAInstall();
  const { isId } = useAppLanguage();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyInstallUrl = async () => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/?pwa=1` : 'https://baserocky.com/?pwa=1';
    NativeBridge.hapticFeedback('light');
    await NativeBridge.copyToClipboard(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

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
        <span>{isIOS ? (isId ? 'Pasang di iPhone' : 'Install on iPhone') : (isId ? 'Pasang App' : 'Install App')}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#0f141c] border border-[#1e2736] p-6 shadow-2xl text-slate-100 space-y-4 relative">
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#18202d] hover:bg-[#222c3e] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              aria-label={isId ? 'Tutup' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <img
                src="/baserocky-192.png?v=17"
                alt="BaseRocky"
                className="w-11 h-11 rounded-2xl border border-[#0052fe] object-cover shrink-0"
              />
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {isIOS
                    ? (isId ? 'Pasang di iPhone / iPad' : 'Install on iPhone / iPad')
                    : (isId ? 'Pasang di HP Android' : 'Install on Android Phone')}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isId ? 'Gratis, aman, & bebas blokir Play Protect' : 'Free, secure & no Play Protect blocks'}
                </p>
              </div>
            </div>

            {(isInAppBrowser || (isIOS && !isIOSSafari)) && (
              <div className="p-3 rounded-2xl bg-amber-950/60 border border-amber-500/45 text-[11px] text-amber-100 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="leading-snug">
                    {isInAppBrowser
                      ? (isId
                          ? <>Anda sedang membuka dari <b>{inAppName || 'browser dalam aplikasi'}</b>. Salin link ini lalu buka di <b>{isIOS ? 'Safari' : 'Google Chrome'}</b>.</>
                          : <>Opened inside <b>{inAppName || 'in-app browser'}</b>. Copy this link and open it in <b>{isIOS ? 'Safari' : 'Google Chrome'}</b>.</>)
                      : (isId
                          ? <>Di iPhone, paling mudah dibuka lewat browser <b>Safari</b> agar menu &quot;Tambahkan ke Layar Utama&quot; muncul.</>
                          : <>On iPhone, open this link in <b>Safari</b> so &quot;Add to Home Screen&quot; always appears.</>)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInstallUrl}
                  className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedLink
                      ? (isId ? 'Tautan Disalin!' : 'Link Copied!')
                      : (isId ? `Salin Link (${isIOS ? 'Safari' : 'Chrome'})` : `Copy Link (${isIOS ? 'Safari' : 'Chrome'})`)}
                  </span>
                </button>
              </div>
            )}

            {isIOS ? (
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0052fe] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <p className="text-slate-300 leading-relaxed">
                    {isId ? (
                      <>Buka halaman ini menggunakan browser <b>Safari</b> di iPhone/iPad Anda.</>
                    ) : (
                      <>Open this page using the <b>Safari</b> browser on your iPhone/iPad.</>
                    )}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0052fe] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <p className="text-slate-300 leading-relaxed flex items-center gap-1 flex-wrap">
                    <span>{isId ? 'Ketuk ikon' : 'Tap the'}</span>
                    <strong className="text-white inline-flex items-center gap-1">
                      {isId ? 'Bagikan / Share' : 'Share'} <Share className="w-3.5 h-3.5 text-[#00f0ff]" />
                    </strong>
                    <span>{isId ? 'di bilah bawah Safari.' : "icon on Safari's bottom bar."}</span>
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0052fe] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <p className="text-slate-300 leading-relaxed flex items-center gap-1 flex-wrap">
                    <span>{isId ? 'Pilih' : 'Select'}</span>
                    <strong className="text-emerald-300 inline-flex items-center gap-1">
                      {isId ? 'Tambahkan ke Layar Utama' : 'Add to Home Screen'} <PlusSquare className="w-3.5 h-3.5" />
                    </strong>
                    <span>{isId ? <>lalu ketuk <b>Tambah</b>.</> : <>then tap <b>Add</b>.</>}</span>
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
                    {isId ? (
                      <>Buka alamat website ini di browser <b>Google Chrome</b> atau <b>Edge</b>.</>
                    ) : (
                      <>Open this website in <b>Google Chrome</b> or <b>Edge</b>.</>
                    )}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-black font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <p className="text-slate-300 leading-relaxed flex items-center gap-1 flex-wrap">
                    <span>{isId ? 'Ketuk ikon menu' : 'Tap the menu icon'}</span>
                    <strong className="text-white inline-flex items-center">
                      {isId ? 'Titik Tiga' : 'Three Dots'} <MoreVertical className="w-3.5 h-3.5 text-[#00f0ff]" />
                    </strong>
                    <span>{isId ? 'di pojok kanan atas browser.' : 'at the top-right corner of your browser.'}</span>
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#141b26] border border-[#212b3d] flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-500 text-black font-bold flex items-center justify-center shrink-0 text-[11px]">
                    3
                  </span>
                  <p className="text-slate-300 leading-relaxed">
                    {isId ? (
                      <>
                        Pilih <strong className="text-emerald-300">&quot;Instal aplikasi&quot;</strong> atau{' '}
                        <strong className="text-emerald-300">&quot;Tambahkan ke Layar Utama&quot;</strong>.
                      </>
                    ) : (
                      <>
                        Choose <strong className="text-emerald-300">&quot;Install app&quot;</strong> or{' '}
                        <strong className="text-emerald-300">&quot;Add to Home screen&quot;</strong>.
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}

            <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center gap-2 text-[11px] text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isId
                  ? 'Aplikasi terpasang penuh layar tanpa bilah browser!'
                  : 'App installs full-screen without the browser address bar!'}
              </span>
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
                  {isId ? 'Atau Unduh File APK Android (.apk)' : 'Or Download Android APK (.apk)'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#1e2736] hover:bg-[#283447] text-xs font-bold text-white cursor-pointer"
              >
                {isId ? 'Mengerti' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
