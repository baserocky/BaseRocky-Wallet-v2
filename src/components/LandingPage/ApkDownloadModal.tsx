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
  RefreshCw
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';
import { useLandingLanguage } from '../../context/LandingLanguageContext';
import { triggerApkDownload, APK_INFO } from '../../services/apkDownloader';

interface ApkDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchWebApp: () => void;
  autoDownload?: boolean;
}

export const ApkDownloadModal: React.FC<ApkDownloadModalProps> = ({
  isOpen,
  onClose,
  onLaunchWebApp,
  autoDownload = false
}) => {
  const { t } = useLandingLanguage();
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'apk' | 'pwa'>('apk');
  const [hasTriggeredDownload, setHasTriggeredDownload] = useState(false);

  // Automatically trigger APK download when opened via "Get APK"
  useEffect(() => {
    if (isOpen && autoDownload && !hasTriggeredDownload) {
      setHasTriggeredDownload(true);
      const timer = setTimeout(() => {
        triggerApkDownload();
      }, 300);
      return () => clearTimeout(timer);
    }
    if (!isOpen) {
      setHasTriggeredDownload(false);
    }
  }, [isOpen, autoDownload, hasTriggeredDownload]);

  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : 'https://baserocky.com';
  const apkDownloadUrl = `${currentUrl}/baserocky-wallet.apk`;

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
      <div className="w-full max-w-lg bg-[#0f141c] border border-[#1e2736] rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl relative text-slate-100 my-auto">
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
          <BaseRockyLogo size={46} showGlow={true} />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-extrabold text-white">{t.modal.title}</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30">
                v6.3.0
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.modal.subtitle}
            </p>
          </div>
        </div>

        {/* Auto Download Banner if download was initiated */}
        {hasTriggeredDownload && (
          <div className="p-3.5 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-[#072b27] border border-emerald-500/40 rounded-2xl flex items-start gap-3 animate-fade-in shadow-lg">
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

        {/* Tab Toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#141b25] border border-[#1e2736] rounded-2xl">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('apk');
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'apk'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>{t.modal.apkTab}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('pwa');
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'pwa'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>{t.modal.pwaTab}</span>
          </button>
        </div>

        {activeTab === 'apk' ? (
          <div className="space-y-4">
            {/* APK Package Specs Card */}
            <div className="p-4 bg-[#141a24] rounded-2xl border border-[#212b3d] space-y-3">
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

              {/* Secondary Mirror Download Link */}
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

            {/* Quick Installation Steps */}
            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                <span>{t.modal.installGuideTitle}</span>
              </div>
              <ol className="space-y-1.5 pl-5 list-decimal text-slate-400 text-[11px] leading-relaxed">
                {t.modal.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          </div>
        ) : (
          /* PWA / Web App Tab */
          <div className="space-y-4">
            <div className="p-4 bg-[#141a24] rounded-2xl border border-[#212b3d] space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                {t.modal.pwaDesc}
              </p>

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onLaunchWebApp();
                  onClose();
                }}
                className="w-full py-3.5 px-5 bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-500 hover:to-teal-600 text-black font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-950 transition-all transform active:scale-98 cursor-pointer"
              >
                <span>{t.modal.openWebWalletBtn}</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>

            {/* PWA Instruction */}
            <div className="p-4 bg-[#141a24] rounded-2xl border border-[#212b3d] space-y-2 text-xs">
              <div className="font-bold text-slate-300 flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-400" />
                <span>{t.modal.addToHomeScreenTitle}</span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                {t.modal.addToHomeScreenDesc}
              </p>
            </div>
          </div>
        )}

        {/* QR Code Quick Scan footer */}
        <div className="pt-2 border-t border-[#1e2736] flex items-center justify-between text-slate-400 text-[11px]">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-white rounded-lg shadow-sm">
              <QRCodeSVG value={apkDownloadUrl} size={38} level="M" />
            </div>
            <div>
              <span className="text-slate-300 font-bold block">{t.modal.scanTitle}</span>
              <span className="text-[10px] text-slate-500">{t.modal.scanDesc}</span>
            </div>
          </div>
          <div className="hidden sm:flex flex-col items-end text-[10px] text-slate-500 font-mono">
            <span className="text-emerald-400 font-semibold">{t.modal.baseCompatible}</span>
            <span>{t.modal.nonCustodial}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
