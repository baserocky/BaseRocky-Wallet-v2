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
import { useLandingLanguage } from '../../context/LandingLanguageContext';
import { triggerApkDownload, APK_INFO } from '../../services/apkDownloader';
import { usePWAInstall } from '../../hooks/usePWAInstall';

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
  const { t } = useLandingLanguage();
  const { isInstallable, install } = usePWAInstall();
  const [platform, setPlatform] = useState<'android' | 'ios'>('android');
  const [copied, setCopied] = useState(false);
  const [hasTriggeredDownload, setHasTriggeredDownload] = useState(false);
  const [showPlayProtectGuide, setShowPlayProtectGuide] = useState(true);
  const [showChromeManualHint, setShowChromeManualHint] = useState(false);

  // Automatically detect platform (iOS vs Android)
  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (isIOS) {
        setPlatform('ios');
      }
    }
  }, []);

  // Automatically trigger APK download when opened via "Get APK" on Android
  useEffect(() => {
    if (isOpen && autoDownload && !hasTriggeredDownload && platform === 'android') {
      setHasTriggeredDownload(true);
      const timer = setTimeout(() => {
        triggerApkDownload();
      }, 300);
      return () => clearTimeout(timer);
    }
    if (!isOpen) {
      setHasTriggeredDownload(false);
    }
  }, [isOpen, autoDownload, hasTriggeredDownload, platform]);

  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : 'https://baserocky.com';
  const apkDownloadUrl = `${currentUrl}/baserocky-wallet.apk?v=${APK_INFO.version}`;

  const handleCopyLink = async () => {
    NativeBridge.hapticFeedback('light');
    await NativeBridge.copyToClipboard(apkDownloadUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 pr-8">
          <BaseRockyLogo size={46} showGlow={true} shape="circle" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-extrabold text-white">Instal BaseRocky Wallet</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30 font-mono">
                v{APK_INFO.version}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Aplikasi Dompet Kripto Non-Custodial Multi-Chain Resmi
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

        {/* ANDROID VIEW */}
        {platform === 'android' && (
          <div className="space-y-4">
            {/* Exclusive App Notice (if user tried visiting /wallet on web) */}
            {walletRedirectNotice && (
              <div className="p-3.5 bg-gradient-to-r from-amber-950/50 via-slate-900 to-[#141b25] border border-amber-500/40 rounded-2xl flex items-start gap-3 animate-fade-in">
                <div className="w-7 h-7 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 mt-0.5 text-amber-400 font-bold text-xs">
                  🛡️
                </div>
                <div className="flex-1 text-xs">
                  <p className="font-bold text-amber-300">Akses Dompet Khusus Aplikasi Android</p>
                  <p className="text-slate-300 text-[11px] mt-0.5 leading-relaxed">
                    Untuk perlindungan Private Key, dompet BaseRocky dirancang khusus diakses melalui aplikasi resmi ponsel.
                  </p>
                </div>
              </div>
            )}

            {/* Auto Download Banner if download was initiated */}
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
              {/* One-Click Fast PWA Install (100% Bebas Blokir Play Protect / ColorOS) */}
              <div className="p-3 bg-gradient-to-r from-emerald-950/70 via-slate-900 to-[#06241a] border border-emerald-500/40 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wide flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    Pasang Cepat (100% Bebas Blokir HP)
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                    Rekomendasi
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Pasang langsung ke layar utama ponsel melalui browser Google Chrome tanpa perlu file APK dan tidak akan diblokir oleh sistem HP.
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
                    <span>Pasang di HP</span>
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
                    <span>Buka Web Wallet</span>
                  </button>
                </div>
                {showChromeManualHint && (
                  <div className="p-2.5 rounded-xl bg-[#071612] border border-emerald-500/40 text-[11px] text-emerald-200 leading-relaxed space-y-1">
                    <p className="font-bold text-emerald-300">Langkah Pasang Manual di Chrome / Edge:</p>
                    <p>1. Ketuk ikon <b>titik tiga (⋮)</b> di pojok kanan atas browser Chrome.</p>
                    <p>2. Pilih <b>&quot;Instal aplikasi&quot;</b> atau <b>&quot;Tambahkan ke Layar Utama&quot;</b>.</p>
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
                  {hasTriggeredDownload ? t.modal.reDownloadBtn : t.modal.downloadApkBtn}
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

            {/* CRITICAL FIX GUIDE: Google Play Protect / "Developer Tidak Terverifikasi" */}
            <div className="p-3.5 bg-gradient-to-r from-blue-950/40 via-slate-900 to-[#101b2b] border border-blue-500/40 rounded-2xl space-y-2">
              <button
                type="button"
                onClick={() => setShowPlayProtectGuide(!showPlayProtectGuide)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-blue-300">
                  <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                  <span>Muncul "Developer Tidak Terverifikasi" / Diblokir?</span>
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
                      Solusi Terbaik: Pasang Tanpa APK (100% Berhasil)
                    </span>
                    <p className="text-[11px] text-slate-200 leading-relaxed">
                      BaseRocky Wallet adalah <b>Progressive Web App (PWA)</b> resmi Google. Anda <b>tidak perlu mendownload APK</b>!
                    </p>
                    <div className="bg-[#0a1210] p-2 rounded-lg border border-emerald-500/20 text-[11px] text-emerald-200 space-y-1">
                      <p>1. Buka website ini di browser <b>Google Chrome</b> di HP Anda.</p>
                      <p>2. Ketuk ikon <b>titik tiga (⋮)</b> di kanan atas Chrome.</p>
                      <p>3. Pilih <b>"Instal aplikasi"</b> atau <b>"Tambahkan ke Layar Utama"</b>.</p>
                      <p className="text-emerald-400 font-semibold">✓ Aplikasi langsung terpasang di layar HP tanpa peringatan Play Protect!</p>
                    </div>
                  </div>

                  {/* Solusi Khusus 'Penginstalan Gagal' */}
                  <div className="p-3 bg-[#131b26] rounded-xl border border-rose-500/40 space-y-2">
                    <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wide flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      Muncul Pesan "Penginstalan gagal. Coba lagi"?
                    </span>
                    <p className="text-[11px] text-slate-200 leading-relaxed font-semibold">
                      Ini terjadi karena ada versi BaseRocky Wallet lama yang masih terpasang di HP Anda (bentrok sertifikat aplikasi baru).
                    </p>
                    <ol className="list-decimal pl-4 text-[11px] text-slate-300 space-y-1.5 leading-relaxed">
                      <li>
                        <b>Copot / Hapus Instalan (Uninstall) Versi Lama:</b> Cari ikon BaseRocky Wallet di menu HP Anda, tekan & tahan, lalu pilih <b>"Hapus Instalan" / "Uninstall"</b>.
                      </li>
                      <li>
                        <b>Buka Kembali File APK:</b> Setelah aplikasi lama terhapus, buka file APK dari folder Download dan ketuk <b>"Instal"</b>. Aplikasi akan langsung sukses terpasang 100%!
                      </li>
                      <li>
                        <b>Pastikan Memori Cukup:</b> Pastikan memori internal HP memiliki ruang kosong minimal 500 MB.
                      </li>
                    </ol>
                  </div>

                  <div className="p-3 bg-[#0d1420] rounded-xl border border-amber-500/30 space-y-2">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wide flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      Jika Tetap Ingin Memasang File APK (Realme / Oppo / Android 14):
                    </span>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Jika Play Protect sudah dimatikan namun tetap muncul pesan <i>"Aplikasi dari developer yang tidak terverifikasi tidak diinstal"</i> dan hanya ada tombol <b>"Tutup"</b>:
                    </p>
                    <ol className="list-decimal pl-4 text-[11px] text-slate-300 space-y-1.5 leading-relaxed">
                      <li>
                        <b>Gunakan "Files by Google" atau "ZArchiver":</b> Pengelola file bawaan HP Realme/Oppo sengaja menyembunyikan tombol "Tetap Instal". Unduh <i>Files by Google</i> di Play Store, lalu buka file APK dari sana.
                      </li>
                      <li>
                        <b>Aktifkan Izin Sumber Tidak Dikenal:</b> Buka <b>Pengaturan HP</b> &gt; <b>Keamanan & Privasi</b> &gt; <b>Instal aplikasi yang tidak dikenal</b> &gt; Aktifkan izin untuk <b>Chrome</b> dan <b>Pengelola File</b>.
                      </li>
                      <li>
                        <b>Matikan Pemeriksaan Keamanan Sistem (ColorOS/Realme):</b> Buka Pengaturan &gt; Keamanan &gt; matikan <i>"Pemeriksaan Keamanan Aplikasi"</i>.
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
                <p className="font-bold text-amber-300">File APK Hanya Untuk Android</p>
                <p className="text-slate-300 text-[11px] mt-0.5 leading-relaxed">
                  Perangkat iOS (iPhone / iPad) tidak mendukung file format <code>.apk</code>. Namun, BaseRocky Wallet dapat dipasang sebagai aplikasi asli (PWA) di layar utama iPhone Anda dalam 5 detik melalui Safari!
                </p>
              </div>
            </div>

            {/* iOS Step-by-Step Installation Card */}
            <div className="p-4 bg-[#141a24] rounded-2xl border border-[#212b3d] space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Apple className="w-4 h-4 text-white" />
                <span>Cara Memasang di iPhone / iPad (Safari):</span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3 p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <div className="w-6 h-6 rounded-full bg-[#0052fe] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    1
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block">Buka Situs di Safari</span>
                    <span className="text-[11px] text-slate-400">Pastikan halaman ini dibuka menggunakan browser resmi Apple Safari.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <div className="w-6 h-6 rounded-full bg-[#0052fe] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    2
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      Ketuk Tombol Bagikan / Share
                      <Share className="w-3.5 h-3.5 text-[#00f0ff]" />
                    </span>
                    <span className="text-[11px] text-slate-400">Ketuk ikon kotak dengan panah ke atas di bilah menu bawah Safari.</span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <div className="w-6 h-6 rounded-full bg-[#0052fe] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    3
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 flex items-center gap-1.5">
                      Pilih "Tambahkan ke Layar Utama"
                      <PlusSquare className="w-3.5 h-3.5 text-emerald-400" />
                    </span>
                    <span className="text-[11px] text-slate-400">Gulir ke bawah pada menu bagikan, lalu ketuk "Add to Home Screen" dan tekan Tambah di pojok kanan atas.</span>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[#0d1219] rounded-xl border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>BaseRocky Wallet langsung muncul di home screen iPhone Anda dengan ikon resmi!</span>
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
              <span className="text-slate-200 font-bold block">Pindai di Ponsel Anda</span>
              <span className="text-[10px] text-slate-400">Buka kamera ponsel untuk instal langsung</span>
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
