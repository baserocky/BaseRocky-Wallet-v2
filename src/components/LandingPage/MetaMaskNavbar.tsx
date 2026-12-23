import React, { useState } from 'react';
import { X, ExternalLink, ChevronRight, ShieldCheck, Download, Zap, CreditCard, Send, Percent, FileText } from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { useLandingLanguage } from '../../context/LandingLanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PWAInstallButton } from '../PWAInstallButton';

interface MetaMaskNavbarProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
  onOpenWhitepaper?: () => void;
  brandName?: string;
}

export const MetaMaskNavbar: React.FC<MetaMaskNavbarProps> = ({
  onOpenDownloadModal,
  onLaunchWallet,
  onOpenWhitepaper,
  brandName = 'BaseRocky'
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { t } = useLandingLanguage();

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#072b27]/95 backdrop-blur-md border-b border-emerald-900/50 select-none transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Wordmark - BaseRocky Wallet */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2 cursor-pointer group"
            >
              <BaseRockyLogo size={32} showGlow={true} />
              <div className="flex items-center">
                <span
                  className="text-lg sm:text-2xl font-black tracking-tight text-white font-sans flex items-center"
                  style={{ letterSpacing: '-0.03em' }}
                >
                  <span>Base</span>
                  <span className="text-[#f97316] group-hover:text-[#ea580c] transition-colors">Rocky</span>
                </span>
                <span className="ml-1.5 text-[10px] sm:text-xs font-bold text-emerald-300 tracking-normal uppercase bg-[#041d1a] px-1.5 py-0.5 rounded border border-emerald-800/80 shadow-sm">
                  Pro
                </span>
              </div>
            </div>
          </div>

          {/* Center Navigation Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-emerald-100/80">
            <button
              onClick={() => {
                document.getElementById('earn-assets')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t.nav.earnYield}
            </button>
            <button
              onClick={() => {
                document.getElementById('spend-crypto')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t.nav.rockyCard}
            </button>
            <button
              onClick={() => {
                document.getElementById('instant-transfers')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t.nav.transfers}
            </button>
            <button
              onClick={() => {
                document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {t.nav.security}
            </button>
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onOpenWhitepaper?.();
              }}
              className="hover:text-[#5eead4] transition-colors cursor-pointer flex items-center gap-1 font-bold text-emerald-300 bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-800/80"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span>Whitepaper</span>
            </button>
          </nav>

          {/* Right Action Items: Language Switcher + Pill Button "GET BASEROCKY" + Menu Button "=" */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Switcher Pill */}
            <LanguageSwitcher compact={true} />

            {/* Native PWA Install Button (Android Chrome / iPhone Safari) */}
            <PWAInstallButton variant="compact" onOpenApkModal={onOpenDownloadModal} />

            {/* Direct APK Download Button (Privatized: No browser wallet opening) */}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onOpenDownloadModal();
              }}
              className="py-1.5 px-3 sm:py-2 sm:px-4 rounded-full bg-[#10b981] hover:bg-[#059669] text-black font-black text-[11px] sm:text-xs tracking-wide transition-all shadow-md active:scale-95 cursor-pointer uppercase font-sans flex items-center gap-1.5"
              title="Download APK Android"
            >
              <Download className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{t.nav.downloadApk}</span>
            </button>

            {/* Pill Button: "GET BASEROCKY" */}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onOpenDownloadModal();
              }}
              className="hidden sm:inline-flex py-2 px-3.5 sm:py-2.5 sm:px-5 rounded-full bg-[#000000] hover:bg-slate-950 text-white font-extrabold text-[11px] sm:text-sm tracking-wide transition-all shadow-md active:scale-95 cursor-pointer uppercase font-sans border border-emerald-900/60"
            >
              {t.nav.getApp}
            </button>

            {/* Pill Menu Button "=" */}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setMenuOpen(true);
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#000000] hover:bg-slate-950 text-white flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-md border border-emerald-900/60 shrink-0"
              aria-label="Toggle menu"
            >
              <span className="w-4 h-0.5 bg-white rounded-full" />
              <span className="w-4 h-0.5 bg-white rounded-full" />
            </button>
          </div>
        </div>
      </header>

      {/* Full Screen Drawer Menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md animate-fade-in flex justify-end">
          <div className="w-full max-w-sm h-full bg-[#072b27] text-white p-6 flex flex-col justify-between overflow-y-auto border-l border-emerald-800/40">
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-emerald-800/50 pb-4">
                <div className="flex items-center gap-2">
                  <BaseRockyLogo size={28} showGlow={true} />
                  <span className="text-xl font-black text-white">
                    Base<span className="text-[#f97316]">Rocky</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-300 bg-[#041d1a] px-1.5 py-0.5 rounded border border-emerald-800">PRO</span>
                </div>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="p-2 rounded-full hover:bg-white/10 text-emerald-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Language Switcher in Mobile Drawer */}
              <div className="p-3.5 rounded-2xl bg-[#041d1a] border border-emerald-800/60 flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-emerald-300">
                  {t.nav.language}:
                </span>
                <LanguageSwitcher compact={true} />
              </div>

              {/* Navigation Items */}
              <nav className="space-y-2 text-sm sm:text-base font-bold">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    document.getElementById('earn-assets')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full text-left py-3 px-4 rounded-xl hover:bg-white/5 flex items-center justify-between group transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#041d1a] border border-emerald-800 flex items-center justify-center text-emerald-400">
                      <Percent className="w-4 h-4" />
                    </div>
                    <span>{t.nav.earnYield}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    document.getElementById('spend-crypto')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full text-left py-3 px-4 rounded-xl hover:bg-white/5 flex items-center justify-between group transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#041d1a] border border-emerald-800 flex items-center justify-center text-cyan-400">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <span>{t.nav.rockyCard}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    document.getElementById('instant-transfers')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full text-left py-3 px-4 rounded-xl hover:bg-white/5 flex items-center justify-between group transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#041d1a] border border-emerald-800 flex items-center justify-center text-emerald-400">
                      <Send className="w-4 h-4" />
                    </div>
                    <span>{t.nav.transfers}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDownloadModal();
                  }}
                  className="w-full text-left py-3 px-4 rounded-xl hover:bg-white/5 flex items-center justify-between group transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#041d1a] border border-emerald-800 flex items-center justify-center text-amber-400">
                      <Download className="w-4 h-4" />
                    </div>
                    <span>{t.nav.downloadApk}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenWhitepaper?.();
                  }}
                  className="w-full text-left py-3 px-4 rounded-xl hover:bg-white/5 flex items-center justify-between group transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#041d1a] border border-emerald-800 flex items-center justify-center text-emerald-400">
                      <FileText className="w-4 h-4" />
                    </div>
                    <span>Whitepaper v2.1</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDownloadModal();
                  }}
                  className="w-full text-left py-3 px-4 rounded-xl hover:bg-white/5 flex items-center justify-between group transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#041d1a] border border-emerald-800 flex items-center justify-center text-[#5eead4]">
                      <Download className="w-4 h-4" />
                    </div>
                    <span>{t.nav.openWallet}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-400 group-hover:translate-x-1 transition-transform" />
                </button>
              </nav>
            </div>

            <div className="pt-6 border-t border-emerald-800/50 space-y-3">
              <div className="flex items-center gap-2 text-xs text-emerald-300/80">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{t.nav.nonCustodialTag}</span>
              </div>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setMenuOpen(false);
                  onOpenDownloadModal();
                }}
                className="w-full py-3.5 rounded-full bg-[#10b981] hover:bg-[#059669] text-black font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4 stroke-[2.5]" />
                <span>{t.nav.launchWebApp}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
