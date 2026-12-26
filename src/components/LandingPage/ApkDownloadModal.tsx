import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Download,
  Smartphone,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  X,
  Globe,
  ArrowDownToLine,
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Apple,
  Share,
  PlusSquare,
  Sparkles
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';
import { getPublicShareOrigin } from '../../services/shareUrl';
import { useLandingLanguage } from '../../context/LandingLanguageContext';
import { triggerApkDownload, getApkInstallStatus, ApkAvailabilityStatus, APK_INFO } from '../../services/apkDownloader';
import { usePWAInstall, detectInstallEnvironment } from '../../hooks/usePWAInstall';

interface ApkDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchWebApp?: () => void;
  autoDownload?: boolean;
  walletRedirectNotice?: boolean;
}

export const ApkDownloadModal: React.FC<ApkDownloadModalProps> = ({
  isOpen,
  onClose,
  onLaunchWebApp,
  autoDownload = false,
  walletRedirectNotice = false
}) => {
  const { language, t } = useLandingLanguage();
  const isId = language === 'id';
  const { isInstallable, isInAppBrowser, isIOSSafari, inAppName, install } = usePWAInstall();
  const [platform, setPlatform] = useState<'android' | 'ios'>(() =>
    detectInstallEnvironment().isIOS ? 'ios' : 'android'
  );
  const [copied, setCopied] = useState(false);
  const [copiedWebUrl, setCopiedWebUrl] = useState(false);
  const [hasTriggeredDownload, setHasTriggeredDownload] = useState(false);
  const [showPlayProtectGuide, setShowPlayProtectGuide] = useState(true);
  const [showChromeManualHint, setShowChromeManualHint] = useState(false);
  const [apkStatus, setApkStatus] = useState<ApkAvailabilityStatus | null>(null);

  // Check real APK availability on the current host whenever the modal opens on Android
  useEffect(() => {
    if (!isOpen) {
      setHasTriggeredDownload(false);
      return;
    }
    let cancelled = false;
    getApkInstallStatus()
      .then((status) => {
        if (cancelled) return;
        setApkStatus(status);
        // Only auto-trigger download when a verified local APK binary is actually hosted
        if (autoDownload && !hasTriggeredDownload && platform === 'android' && status.available) {
          setHasTriggeredDownload(true);
          triggerApkDownload();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApkStatus({ available: false, source: 'unknown', releaseUrl: APK_INFO.mirrorUrl });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, autoDownload, hasTriggeredDownload, platform]);

  if (!isOpen) return null;

  const currentUrl = getPublicShareOrigin();
  const webInstallUrl = `${currentUrl}/?pwa=1`;
  const apkDownloadUrl = `${currentUrl}/baserocky-wallet.apk?v=${APK_INFO.version}`;

  const handleCopyLink = async () => {
    NativeBridge.hapticFeedback('light');
    await NativeBridge.copyToClipboard(platform === 'ios' ? webInstallUrl : apkDownloadUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyWebUrl = async () => {
    NativeBridge.hapticFeedback('light');
    await NativeBridge.copyToClipboard(webInstallUrl);
    setCopiedWebUrl(true);
    setTimeout(() => setCopiedWebUrl(false), 2000);
  };

  const handleManualDownload = (url?: string) => {
    setHasTriggeredDownload(true);
    triggerApkDownload(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="w-full max-w-lg bg-[#0f141c] border border-[#1e2736] rounded-3xl p-6 sm:p-7 space-y-4 sm:space-y-5 shadow-2xl relative text-slate-100 my-auto max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onClose();
          }}
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#18202d] hover:bg-[#222c3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer z-10"
          aria-label={isId ? 'Tutup' : 'Close'}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 pr-8">
          <BaseRockyLogo size={46} showGlow={true} shape="circle" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-extrabold text-white">
                {isId ? 'Instal BaseRocky Wallet' : 'Install BaseRocky Wallet'}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30 font-mono">
                v{APK_INFO.version}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {isId
                ? 'Aplikasi Dompet Kripto Non-Custodial Multi-Chain Resmi'
                : 'Official Non-Custodial Multi-Chain Crypto Wallet App'}
            </p>
          </div>
        </div>

        {/* Platform Selector Tabs */}
        <div className="grid grid-cols-2 p-1 bg-[#141b26] rounded-2xl border border-[#1e2838]">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setPlatform('android');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              platform === 'android'
                ? 'bg-gradient-to-r from-[#0052fe] to-[#00a3ff] text-white shadow-lg shadow-[#0052fe]/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Android (APK & PWA)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setPlatform('ios');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              platform === 'ios'
                ? 'bg-gradient-to-r from-slate-200 to-white text-black shadow-lg shadow-white/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Apple className="w-4 h-4" />
            <span>iOS / iPhone (PWA)</span>
          </button>
        </div>

        {/* In-App Browser Warning (WhatsApp, Instagram, Telegram, TikTok, Facebook, etc.) */}
        {isInAppBrowser && (
          <div className="p-3.5 bg-amber-950/60 border border-amber-500/45 rounded-2xl space-y-2">
            <div className="flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-amber-300">
                  {isId
                    ? `Terdeteksi Browser Dalam Aplikasi (${inAppName || 'WebView'})`
                    : `In-App Browser Detected (${inAppName || 'WebView'})`}
                </p>
                <p className="text-[11px] text-amber-100/90 mt-0.5 leading-relaxed">
                  {platform === 'ios'
                    ? (isId
                        ? 'Instalasi di iPhone tidak bisa dilakukan dari dalam aplikasi ini. Salin tautan di bawah lalu buka di Safari.'
                        : 'iPhone installation is blocked inside this app browser. Copy the link below and open it in Safari.')
                    : (isId
                        ? 'Browser bawaan aplikasi sering memblokir instalasi PWA & APK. Salin tautan di bawah lalu buka di Google Chrome.'
                        : 'In-app browsers often block PWA & APK installation. Copy the link below and open it in Google Chrome.')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyWebUrl}
              className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedWebUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedWebUrl
                  ? (isId ? 'Tautan Disalin!' : 'Link Copied!')
                  : platform === 'ios'
                  ? (isId ? 'Salin Link untuk Dibuka di Safari' : 'Copy Link to Open in Safari')
                  : (isId ? 'Salin Link untuk Dibuka di Chrome' : 'Copy Link to Open in Chrome')}
              </span>
            </button>
          </div>
        )}

        {/* ANDROID VIEW */}
        {platform === 'android' && (
          <div className="space-y-4">
            {/* Exclusive App Notice */}
            {walletRedirectNotice && (
              <div className="p-3.5 bg-gradient-to-r from-amber-950/50 via-slate-900 to-[#141b25] border border-amber-500/40 rounded-2xl flex items-start gap-3 animate-fade-in">
                <div className="w-7 h-7 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 mt-0.5 text-amber-400 font-bold text-xs">
                  🛡️
                </div>
                <div className="flex-1 text-xs">
                  <p className="font-bold text-amber-300">
                    {isId ? 'Akses Dompet Khusus Aplikasi Android' : 'Android App Exclusive Wallet Access'}
                  </p>
                  <p className="text-slate-300 text-[11px] mt-0.5 leading-relaxed">
                    {isId
                      ? 'Untuk perlindungan Private Key, dompet BaseRocky dirancang khusus diakses melalui aplikasi resmi ponsel.'
                      : 'For Private Key protection, BaseRocky Wallet is designed for access via the official mobile app.'}
                  </p>
                </div>
              </div>
            )}

            {/* Auto Download Banner */}
            {hasTriggeredDownload && (
              <div className="p-3 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-[#072b27] border border-emerald-500/40 rounded-2xl flex items-start gap-3 animate-fade-in shadow-lg">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <ArrowDownToLine className="w-4 h-4 text-emerald-400 animate-bounce" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-300">{t.modal.downloadStartedTitle}</span>
                    <span className="text-[9px] font-semibold bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/30">
                      {t.modal.autoDownloadBadge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    {t.modal.downloadStartedDesc}
                  </p>
                </div>
              </div>
            )}

            {/* APK Package Specs Card */}
            <div className="p-4 bg-[#141a24] rounded-2xl border border-[#212b3d] space-y-3">
              {/* One-Click Fast PWA Install */}
              <div className="p-3 bg-gradient-to-r from-emerald-950/70 via-slate-900 to-[#06241a] border border-emerald-500/40 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wide flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    {isId ? 'Pasang Cepat (100% Bebas Blokir HP)' : 'Fast Install (Zero OS Block)'}
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                    {isId ? 'Rekomendasi' : 'Recommended'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  {isId
                    ? 'Pasang langsung ke layar utama ponsel melalui browser Google Chrome tanpa perlu file APK dan tidak akan diblokir oleh sistem HP.'
                    : 'Install directly to your phone home screen via Google Chrome without an APK file or system security warnings.'}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      NativeBridge.hapticFeedback('success');
                      const accepted = isInstallable
                        ? await install()
                        : await NativeBridge.promptInstallPWA();
                      if (!accepted) {
                        setShowChromeManualHint(true);
                      } else {
                        setShowChromeManualHint(false);
                      }
                    }}
                    className="py-2.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/30 transition-transform active:scale-95 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>{isId ? 'Pasang di HP' : 'Install on Phone'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      onClose();
                      if (onLaunchWebApp) {
                        onLaunchWebApp();
                      } else {
                        window.location.href = '/wallet';
                      }
                    }}
                    className="py-2.5 px-3 bg-[#182333] hover:bg-[#202e42] border border-[#2e405a] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>{isId ? 'Buka Web Wallet' : 'Open Web Wallet'}</span>
                  </button>
                </div>
                {showChromeManualHint && (
                  <div className="p-2.5 rounded-xl bg-[#071612] border border-emerald-500/40 text-[11px] text-emerald-200 leading-relaxed space-y-1">
                    <p className="font-bold text-emerald-300">
                      {isId ? 'Langkah Pasang Manual di Chrome / Edge:' : 'Manual Install Steps in Chrome / Edge:'}
                    </p>
                    <p>
                      {isId ? (
                        <>1. Ketuk ikon <b>titik tiga (⋮)</b> di pojok kanan atas browser Chrome.</>
                      ) : (
                        <>1. Tap the <b>three-dots (⋮)</b> icon at the top right of Chrome.</>
                      )}
                    </p>
                    <p>
                      {isId ? (
                        <>2. Pilih <b>&quot;Instal aplikasi&quot;</b> atau <b>&quot;Tambahkan ke Layar Utama&quot;</b>.</>
                      ) : (
                        <>2. Select <b>&quot;Install app&quot;</b> or <b>&quot;Add to Home screen&quot;</b>.</>
                      )}
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <span className="text-[10px] text-slate-500 block uppercase font-mono">{t.modal.packageLabel}</span>
                  <span className="font-semibold text-slate-200 truncate block">{APK_INFO.packageName}</span>
                </div>
                <div className="p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <span className="text-[10px] text-slate-500 block uppercase font-mono">{t.modal.osLabel}</span>
                  <span className="font-semibold text-emerald-400">{APK_INFO.minAndroid}</span>
                </div>
                <div className="p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331] col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-slate-500 block uppercase font-mono">{t.modal.sizeLabel}</span>
                  <span className="font-semibold text-slate-200">{APK_INFO.sizeMb}</span>
                </div>
              </div>

              {/* Direct APK Status Badge */}
              {apkStatus && !apkStatus.available && (
                <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-500/35 text-[11px] text-amber-200 leading-snug">
                  {isId ? (
                    <>File <code>.apk</code> belum diunggah di server ini (akan diarahkan ke link GitHub Release). Untuk hasil 100% langsung terpasang sekarang, gunakan tombol hijau <b>Pasang di HP (PWA)</b> di atas.</>
                  ) : (
                    <>The <code>.apk</code> binary is not hosted on this server yet (button redirects to GitHub Release). For instant 100% working installation, use the green <b>Install on Phone (PWA)</b> button above.</>
                  )}
                </div>
              )}

              {/* Direct Download Button */}
              <button
                type="button"
                onClick={() => handleManualDownload()}
                className="w-full py-3.5 px-5 bg-gradient-to-r from-[#00f0ff] via-[#00c8ff] to-[#0099ff] hover:from-[#00d8e6] hover:to-[#0088e6] text-black font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(0,240,255,0.3)] transition-all transform active:scale-98 cursor-pointer"
              >
                {hasTriggeredDownload ? (
                  <RefreshCw className="w-5 h-5 stroke-[2.5]" />
                ) : (
                  <Download className="w-5 h-5 stroke-[2.5]" />
                )}
                <span>
                  {hasTriggeredDownload
                    ? t.modal.reDownloadBtn
                    : apkStatus && !apkStatus.available
                    ? (isId ? 'Coba Unduh APK via GitHub Release' : 'Download APK via GitHub Release')
                    : t.modal.downloadApkBtn}
                </span>
              </button>

              {/* Secondary Links */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <a
                  href={APK_INFO.mirrorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-slate-400 hover:text-[#00f0ff] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{t.modal.mirrorDownloadBtn}</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-2.5 py-1 bg-[#18202d] hover:bg-[#202a3a] border border-[#263347] rounded-lg text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? t.modal.copied : t.modal.copy}</span>
                </button>
              </div>
            </div>

            {/* Play Protect / Installation Guide */}
            <div className="p-3.5 bg-gradient-to-r from-blue-950/40 via-slate-900 to-[#101b2b] border border-blue-500/40 rounded-2xl space-y-2">
              <button
                type="button"
                onClick={() => setShowPlayProtectGuide(!showPlayProtectGuide)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-blue-300">
                  <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                  <span>
                    {isId
                      ? 'Muncul "Developer Tidak Terverifikasi" / Diblokir?'
                      : 'Blocked or "Unverified Developer" Warning?'}
                  </span>
                </div>
                {showPlayProtectGuide ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {showPlayProtectGuide && (
                <div className="pt-2 text-xs text-slate-300 space-y-3 border-t border-slate-800 animate-fade-in">
                  <div className="p-3 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-[#06241a] border border-emerald-500/50 rounded-xl space-y-1.5 shadow-lg">
                    <span className="text-[11px] font-extrabold text-emerald-400 uppercase tracking-wide flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-300 animate-pulse" />
                      {isId
                        ? 'Solusi Terbaik: Pasang Tanpa APK (100% Berhasil)'
                        : 'Best Solution: Install Without APK (100% Success)'}
                    </span>
                    <p className="text-[11px] text-slate-200 leading-relaxed">
                      {isId ? (
                        <>BaseRocky Wallet adalah <b>Progressive Web App (PWA)</b> resmi Google. Anda <b>tidak perlu mendownload APK</b>!</>
                      ) : (
                        <>BaseRocky Wallet is an official Google <b>Progressive Web App (PWA)</b>. You <b>do not need an APK</b>!</>
                      )}
                    </p>
                    <div className="bg-[#0a1210] p-2 rounded-lg border border-emerald-500/20 text-[11px] text-emerald-200 space-y-1">
                      <p>
                        {isId
                          ? <>1. Buka website ini di browser <b>Google Chrome</b> di HP Anda.</>
                          : <>1. Open this site in <b>Google Chrome</b> on your phone.</>}
                      </p>
                      <p>
                        {isId
                          ? <>2. Ketuk ikon <b>titik tiga (⋮)</b> di kanan atas Chrome.</>
                          : <>2. Tap the <b>three dots (⋮)</b> icon in top-right Chrome.</>}
                      </p>
                      <p>
                        {isId
                          ? <>3. Pilih <b>&quot;Instal aplikasi&quot;</b> atau <b>&quot;Tambahkan ke Layar Utama&quot;</b>.</>
                          : <>3. Choose <b>&quot;Install app&quot;</b> or <b>&quot;Add to Home screen&quot;</b>.</>}
                      </p>
                      <p className="text-emerald-400 font-semibold">
                        {isId
                          ? '✓ Aplikasi langsung terpasang di layar HP tanpa peringatan Play Protect!'
                          : '✓ App installs directly on your home screen with zero Play Protect warnings!'}
                      </p>
                    </div>
                  </div>

                  {/* App Installation Failed Solution */}
                  <div className="p-3 bg-[#131b26] rounded-xl border border-rose-500/40 space-y-2">
                    <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wide flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      {isId
                        ? 'Muncul Pesan "Penginstalan gagal. Coba lagi"?'
                        : 'Seeing "App not installed / Installation failed"?'}
                    </span>
                    <p className="text-[11px] text-slate-200 leading-relaxed font-semibold">
                      {isId
                        ? 'Ini terjadi karena ada versi BaseRocky Wallet lama yang masih terpasang di HP Anda (bentrok sertifikat aplikasi baru).'
                        : 'This happens when an older version of BaseRocky Wallet is still installed on your phone (certificate signature mismatch).'}
                    </p>
                    <ol className="list-decimal pl-4 text-[11px] text-slate-300 space-y-1.5 leading-relaxed">
                      <li>
                        {isId ? (
                          <><b>Copot / Hapus Instalan (Uninstall) Versi Lama:</b> Cari ikon BaseRocky Wallet di menu HP Anda, tekan &amp; tahan, lalu pilih <b>&quot;Hapus Instalan&quot; / &quot;Uninstall&quot;</b>.</>
                        ) : (
                          <><b>Uninstall Previous Version:</b> Long-press the old BaseRocky Wallet icon and select <b>&quot;Uninstall&quot;</b>.</>
                        )}
                      </li>
                      <li>
                        {isId ? (
                          <><b>Buka Kembali File APK:</b> Setelah aplikasi lama terhapus, buka file APK dari folder Download dan ketuk <b>&quot;Instal&quot;</b>. Aplikasi akan langsung sukses terpasang 100%!</>
                        ) : (
                          <><b>Re-open APK File:</b> Open the downloaded APK from your Downloads folder and tap <b>&quot;Install&quot;</b>.</>
                        )}
                      </li>
                      <li>
                        {isId ? (
                          <><b>Pastikan Memori Cukup:</b> Pastikan memori internal HP memiliki ruang kosong minimal 500 MB.</>
                        ) : (
                          <><b>Verify Free Storage:</b> Ensure at least 500 MB of free internal storage on your device.</>
                        )}
                      </li>
                    </ol>
                  </div>

                  <div className="p-3 bg-[#0d1420] rounded-xl border border-amber-500/30 space-y-2">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wide flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      {isId
                        ? 'Jika Tetap Ingin Memasang File APK (Realme / Oppo / Android 14):'
                        : 'If You Still Prefer Installing the APK (Realme / Oppo / Android 14):'}
                    </span>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {isId ? (
                        <>Jika Play Protect sudah dimatikan namun tetap muncul pesan <i>&quot;Aplikasi dari developer yang tidak terverifikasi tidak diinstal&quot;</i> dan hanya ada tombol <b>&quot;Tutup&quot;</b>:</>
                      ) : (
                        <>If Play Protect is disabled but Android still shows <i>&quot;App from unverified developer blocked&quot;</i>:</>
                      )}
                    </p>
                    <ol className="list-decimal pl-4 text-[11px] text-slate-300 space-y-1.5 leading-relaxed">
                      <li>
                        {isId ? (
                          <><b>Gunakan &quot;Files by Google&quot; atau &quot;ZArchiver&quot;:</b> Pengelola file bawaan HP Realme/Oppo sengaja menyembunyikan tombol &quot;Tetap Instal&quot;. Unduh <i>Files by Google</i> di Play Store, lalu buka file APK dari sana.</>
                        ) : (
                          <><b>Use &quot;Files by Google&quot; or &quot;ZArchiver&quot;:</b> Some OEM file managers hide the &quot;Install anyway&quot; prompt. Open the APK from <i>Files by Google</i>.</>
                        )}
                      </li>
                      <li>
                        {isId ? (
                          <><b>Aktifkan Izin Sumber Tidak Dikenal:</b> Buka <b>Pengaturan HP</b> &gt; <b>Keamanan &amp; Privasi</b> &gt; <b>Instal aplikasi yang tidak dikenal</b> &gt; Aktifkan izin untuk <b>Chrome</b> dan <b>Pengelola File</b>.</>
                        ) : (
                          <><b>Enable Unknown Sources:</b> Go to <b>Settings</b> &gt; <b>Security &amp; Privacy</b> &gt; <b>Install unknown apps</b> and allow <b>Chrome</b> and your <b>File Manager</b>.</>
                        )}
                      </li>
                      <li>
                        {isId ? (
                          <><b>Matikan Pemeriksaan Keamanan Sistem (ColorOS/Realme):</b> Buka Pengaturan &gt; Keamanan &gt; matikan <i>&quot;Pemeriksaan Keamanan Aplikasi&quot;</i>.</>
                        ) : (
                          <><b>Disable OEM App Security Check (ColorOS/Realme):</b> Go to Settings &gt; Security &gt; disable <i>&quot;App Security Check&quot;</i>.</>
                        )}
                      </li>
                    </ol>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* IOS / IPHONE VIEW */}
        {platform === 'ios' && (
          <div className="space-y-4 animate-fade-in">
            {/* Notice for iOS Users */}
            <div className="p-3.5 bg-gradient-to-r from-amber-950/40 via-slate-900 to-[#1a1c24] border border-amber-500/40 rounded-2xl flex items-start gap-3">
              <div className="w-7 h-7 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 mt-0.5 text-amber-400 font-bold text-xs">
                ℹ️
              </div>
              <div className="flex-1 text-xs">
                <p className="font-bold text-amber-300">
                  {isId ? 'File APK Hanya Untuk Android' : 'APK Files Are Android-Only'}
                </p>
                <p className="text-slate-300 text-[11px] mt-0.5 leading-relaxed">
                  {isId ? (
                    <>Perangkat iOS (iPhone / iPad) tidak mendukung file format <code>.apk</code>. Namun, BaseRocky Wallet dapat dipasang sebagai aplikasi layar penuh (PWA) di layar utama iPhone Anda dalam 5 detik melalui <b>Safari</b>!</>
                  ) : (
                    <>iOS devices (iPhone / iPad) do not support <code>.apk</code> installers. However, BaseRocky Wallet can be added to your iPhone Home Screen as a full-screen PWA in 5 seconds via <b>Safari</b>!</>
                  )}
                </p>
              </div>
            </div>

            {/* Extra hint when user opens on iPhone using Chrome/Edge/Firefox instead of Safari */}
            {!isInAppBrowser && !isIOSSafari && (
              <div className="p-3 bg-[#172030] border border-cyan-500/35 rounded-2xl flex items-center justify-between gap-2 text-[11px]">
                <span className="text-cyan-200 leading-snug">
                  {isId
                    ? 'Disarankan membuka link di browser Apple Safari agar menu "Add to Home Screen" selalu muncul.'
                    : 'Open this link in Apple Safari so "Add to Home Screen" always appears cleanly.'}
                </span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? (isId ? 'Disalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
                </button>
              </div>
            )}

            {/* iOS Step-by-Step Installation Card */}
            <div className="p-4 bg-[#141a24] rounded-2xl border border-[#212b3d] space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Apple className="w-4 h-4 text-white" />
                <span>
                  {isId ? 'Cara Memasang di iPhone / iPad (Safari):' : 'How to Install on iPhone / iPad (Safari):'}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3 p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <div className="w-6 h-6 rounded-full bg-[#0052fe] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    1
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block">
                      {isId ? 'Buka Situs di Safari' : 'Open Website in Safari'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isId
                        ? 'Pastikan halaman ini dibuka menggunakan browser resmi Apple Safari.'
                        : 'Make sure you open this page using Apple Safari.'}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <div className="w-6 h-6 rounded-full bg-[#0052fe] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    2
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      {isId ? 'Ketuk Tombol Bagikan / Share' : 'Tap the Share Button'}
                      <Share className="w-3.5 h-3.5 text-[#00f0ff]" />
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isId
                        ? 'Ketuk ikon kotak dengan panah ke atas di bilah menu bawah Safari.'
                        : 'Tap the square-with-up-arrow icon in Safari bottom toolbar.'}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <div className="w-6 h-6 rounded-full bg-[#0052fe] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    3
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      {isId ? 'Pilih "Tambahkan ke Layar Utama"' : 'Select "Add to Home Screen"'}
                      <PlusSquare className="w-3.5 h-3.5 text-emerald-400" />
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isId
                        ? 'Gulir ke bawah pada menu bagikan, lalu ketuk "Add to Home Screen" dan tekan Tambah di pojok kanan atas.'
                        : 'Scroll down in the Share menu, tap "Add to Home Screen", then tap Add in the top right.'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#0d1219] rounded-xl border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {isId
                    ? 'BaseRocky Wallet langsung muncul di home screen iPhone Anda dengan ikon resmi!'
                    : 'BaseRocky Wallet appears immediately on your iPhone Home Screen with the official icon!'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* QR Code Quick Scan footer */}
        <div className="pt-2 border-t border-[#1e2736] flex items-center justify-between text-slate-400 text-[11px]">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-white rounded-lg shadow-sm">
              <QRCodeSVG value={currentUrl} size={42} level="M" />
            </div>
            <div>
              <span className="text-slate-200 font-bold block">
                {isId ? 'Pindai di Ponsel Anda' : 'Scan on Your Phone'}
              </span>
              <span className="text-[10px] text-slate-400">
                {isId ? 'Buka kamera ponsel untuk instal langsung' : 'Open phone camera to install directly'}
              </span>
            </div>
          </div>
          <div className="hidden sm:flex flex-col items-end text-[10px] text-slate-400 font-mono">
            <span className="text-emerald-400 font-semibold">{t.modal.baseCompatible}</span>
            <span>{t.modal.nonCustodial}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
