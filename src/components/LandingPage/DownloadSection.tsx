import React from 'react';
import {
  Download,
  Smartphone,
  Globe,
  Monitor,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Zap,
  ArrowRight
} from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';

interface DownloadSectionProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
}

export const DownloadSection: React.FC<DownloadSectionProps> = ({
  onOpenDownloadModal,
  onLaunchWallet
}) => {
  return (
    <section id="download" className="py-20 md:py-28 bg-[#090b0f] border-t border-[#18202c] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[11px] font-bold text-[#00f0ff] uppercase tracking-wider">
            Available Everywhere
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
            Download BaseRocky Wallet
          </h2>
          <p className="text-base text-slate-400 leading-relaxed">
            Install the standalone Android APK or launch immediately in your browser on mobile and desktop.
          </p>
        </div>

        {/* 3 Download Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1: Android APK */}
          <div className="p-8 rounded-3xl bg-[#111722] border-2 border-[#00f0ff]/40 shadow-[0_0_30px_rgba(0,240,255,0.15)] flex flex-col justify-between space-y-6 relative overflow-hidden group">
            <div className="absolute top-4 right-4 px-2.5 py-1 bg-[#00f0ff] text-black font-extrabold text-[10px] rounded-full uppercase tracking-wider">
              Recommended
            </div>

            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#00f0ff]/15 text-[#00f0ff] flex items-center justify-center">
                <Smartphone className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold text-white">Android APK Package</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Direct installation for Android devices. Full native performance, fast biometric unlocks, and offline signing.
                </p>
              </div>

              <div className="p-3 bg-[#0c1017] rounded-xl border border-[#1b2433] space-y-1 text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>Version:</span>
                  <span className="text-white font-mono font-semibold">v6.4.0 (Official Logo)</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>File Size:</span>
                  <span className="text-white font-mono font-semibold">~15.4 MB</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Compatibility:</span>
                  <span className="text-emerald-400 font-semibold">Android 8.0+</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <a
                href="/baserocky-wallet.apk"
                download="BaseRocky-Wallet-v6.4.0.apk"
                onClick={() => NativeBridge.hapticFeedback('success')}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0088ff] hover:from-[#00d8e6] hover:to-[#0077ee] text-black font-extrabold text-xs flex items-center justify-center gap-2 shadow-md transition-all text-center block"
              >
                <Download className="w-4 h-4 stroke-[2.5]" />
                <span>Download APK Directly (.apk)</span>
              </a>

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onOpenDownloadModal();
                }}
                className="w-full py-2.5 text-xs text-slate-400 hover:text-white font-semibold transition-colors text-center"
              >
                View Installation Guide & QR &rarr;
              </button>
            </div>
          </div>

          {/* Card 2: Web App */}
          <div className="p-8 rounded-3xl bg-[#111722] border border-[#1e2736] hover:border-[#00f0ff]/30 flex flex-col justify-between space-y-6 transition-all">
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#0052ff]/20 text-[#00f0ff] flex items-center justify-center">
                <Globe className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold text-white">Instant Web Wallet</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Run directly inside Chrome, Brave, Safari, Edge, or Firefox without installing anything. Accessible anywhere.
                </p>
              </div>

              <ul className="space-y-2 text-xs text-slate-300 pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Zero storage space required</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Full Web3 and QRIS feature set</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Automatic client updates</span>
                </li>
              </ul>
            </div>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onLaunchWallet();
              }}
              className="w-full py-3.5 px-4 rounded-xl bg-[#18212e] hover:bg-[#202b3a] border border-[#27364b] hover:border-[#00f0ff]/40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all"
            >
              <span>Launch Web App (/wallet)</span>
              <ExternalLink className="w-4 h-4 text-[#00f0ff]" />
            </button>
          </div>

          {/* Card 3: PWA Add to Home Screen */}
          <div className="p-8 rounded-3xl bg-[#111722] border border-[#1e2736] hover:border-[#00f0ff]/30 flex flex-col justify-between space-y-6 transition-all">
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
                <Monitor className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold text-white">Progressive Web App (PWA)</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Install BaseRocky directly to your iPhone, iPad, Android, or Mac/Windows desktop with 1 click from your browser.
                </p>
              </div>

              <div className="p-3 bg-[#0c1017] rounded-xl border border-[#1b2433] space-y-2 text-xs text-slate-400">
                <span className="font-semibold text-slate-200 block">How to install PWA:</span>
                <p className="text-[11px] leading-relaxed">
                  Buka di browser &rarr; Tekan tombol <strong className="text-white">Share</strong> atau menu <strong className="text-white">(⋮)</strong> &rarr; Pilih <strong className="text-[#00f0ff]">"Add to Home Screen"</strong>.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onOpenDownloadModal();
              }}
              className="w-full py-3.5 px-4 rounded-xl bg-[#18212e] hover:bg-[#202b3a] border border-[#27364b] hover:border-[#00f0ff]/40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all"
            >
              <span>PWA Setup Guide</span>
              <ArrowRight className="w-4 h-4 text-[#00f0ff]" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
