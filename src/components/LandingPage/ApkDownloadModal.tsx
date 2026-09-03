import React, { useState } from 'react';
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
  Globe
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

interface ApkDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchWebApp: () => void;
}

export const ApkDownloadModal: React.FC<ApkDownloadModalProps> = ({
  isOpen,
  onClose,
  onLaunchWebApp
}) => {
  const { t } = useLandingLanguage();
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'apk' | 'pwa'>('apk');

  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : 'https://baserocky.com';
  const apkDownloadUrl = `${currentUrl}/baserocky-wallet.apk`;

  const handleCopyLink = async () => {
    NativeBridge.hapticFeedback('light');
    await NativeBridge.copyToClipboard(apkDownloadUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="w-full max-w-lg bg-[#0f141c] border border-[#1e2736] rounded-3xl p-6 sm:p-7 space-y-6 shadow-2xl relative text-slate-100">
        {/* Close Button */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onClose();
          }}
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#18202d] hover:bg-[#222c3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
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
                  <span className="font-semibold text-slate-200 truncate block">com.baserocky.wallet</span>
                </div>
                <div className="p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331]">
                  <span className="text-[10px] text-slate-500 block uppercase font-mono">{t.modal.osLabel}</span>
                  <span className="font-semibold text-emerald-400">{t.modal.osValue}</span>
                </div>
                <div className="p-2.5 bg-[#0d1219] rounded-xl border border-[#1b2331] col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-slate-500 block uppercase font-mono">{t.modal.sizeLabel}</span>
                  <span className="font-semibold text-slate-200">~15.4 MB</span>
                </div>
              </div>

              {/* Direct Download Button */}
              <a
                href="/baserocky-wallet.apk"
                download="BaseRocky-Wallet-v6.3.0.apk"
                onClick={() => NativeBridge.hapticFeedback('success')}
                className="w-full py-3.5 px-5 bg-gradient-to-r from-[#00f0ff] via-[#00c8ff] to-[#0099ff] hover:from-[#00d8e6] hover:to-[#0088e6] text-black font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(0,240,255,0.3)] transition-all transform active:scale-98 cursor-pointer"
              >
                <Download className="w-5 h-5 stroke-[2.5]" />
                <span>{t.modal.downloadApkBtn}</span>
              </a>

              {/* Secondary copy link */}
              <div className="flex items-center gap-2 pt-1">
                <div className="flex-1 bg-[#0b0e14] px-3 py-2 rounded-xl border border-[#1c2432] text-[11px] font-mono text-slate-400 truncate">
                  {apkDownloadUrl}
                </div>
                <button
                  onClick={handleCopyLink}
                  className="px-3 py-2 bg-[#18202d] hover:bg-[#202a3a] border border-[#263347] rounded-xl text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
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
                className="w-full py-3.5 px-5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,240,255,0.25)] transition-all cursor-pointer"
              >
                <span>{t.modal.openWebWalletBtn}</span>
                <ExternalLink className="w-4 h-4" />
              </button>

              <div className="p-3 bg-[#0d1219] rounded-xl border border-[#1b2331] text-[11px] text-slate-400 space-y-1">
                <div className="font-semibold text-slate-200 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.modal.addToHomeScreenTitle}</span>
                </div>
                <p>
                  {t.modal.addToHomeScreenDesc}
                </p>
              </div>
            </div>

            {/* QR Code for Mobile Scanning */}
            <div className="flex items-center gap-4 p-4 bg-[#111722] rounded-2xl border border-[#1c2534]">
              <div className="bg-white p-2.5 rounded-xl shrink-0 shadow-md">
                <QRCodeSVG value={`${currentUrl}/wallet`} size={88} level="M" />
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-white block">{t.modal.scanTitle}</span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {t.modal.scanDesc}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="pt-2 border-t border-[#1a2332] flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {t.modal.baseCompatible}
          </span>
          <span>{t.modal.nonCustodial}</span>
        </div>
      </div>
    </div>
  );
};
