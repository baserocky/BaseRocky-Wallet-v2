import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  Menu,
  X,
  Shield,
  Zap,
  TrendingUp,
  CreditCard,
  Layers,
  Code2,
  ChevronRight
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';

interface LandingNavbarProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
  onOpenDeveloper: () => void;
}

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  onOpenDownloadModal,
  onLaunchWallet,
  onOpenDeveloper
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    NativeBridge.hapticFeedback('light');
    setMobileMenuOpen(false);
    const elem = document.getElementById(id);
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0c0e12]/85 backdrop-blur-xl border-b border-[#1c2330] select-none transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo & Name */}
        <div
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <BaseRockyLogo size={42} showGlow={true} className="group-hover:scale-105 transition-transform" />
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-black tracking-tight text-white font-sans">
                Base<span className="text-[#00f0ff]">Rocky</span>
              </span>
              <span className="px-1.5 py-0.2 rounded-md bg-[#0052ff]/20 text-[#00f0ff] text-[10px] font-extrabold uppercase tracking-wider border border-[#0052ff]/40">
                Base L2
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono tracking-wide -mt-0.5">
              Self-Custody Web3 Wallet
            </span>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-8 text-sm font-semibold text-slate-300">
          <button
            onClick={() => scrollToSection('features')}
            className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
          >
            <span>Features</span>
          </button>
          <button
            onClick={() => scrollToSection('qris-gateway')}
            className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
          >
            <span>QRIS On-Ramp</span>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-mono">Instant</span>
          </button>
          <button
            onClick={() => scrollToSection('futures')}
            className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
          >
            <span>Futures 100x</span>
          </button>
          <button
            onClick={() => scrollToSection('security')}
            className="hover:text-[#00f0ff] transition-colors"
          >
            <span>Security</span>
          </button>
          <button
            onClick={() => scrollToSection('download')}
            className="hover:text-[#00f0ff] transition-colors"
          >
            <span>Download</span>
          </button>
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenDeveloper();
            }}
            className="text-amber-400/90 hover:text-amber-300 font-mono text-xs flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/10 border border-amber-400/20 hover:border-amber-400/40 transition-all"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Developer Hub</span>
          </button>
        </nav>

        {/* Right CTA Actions */}
        <div className="hidden sm:flex items-center gap-3">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenDownloadModal();
            }}
            className="py-2.5 px-4 rounded-xl border border-[#273549] hover:border-[#00f0ff]/50 bg-[#141b25] hover:bg-[#1b2432] text-slate-200 hover:text-white text-xs font-bold flex items-center gap-2 transition-all"
          >
            <Download className="w-4 h-4 text-[#00f0ff]" />
            <span>Download APK</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onLaunchWallet();
            }}
            className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#0088ff] hover:from-[#00d8e6] hover:to-[#0077ee] text-black font-extrabold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(0,240,255,0.35)] transition-all transform hover:scale-102 active:scale-98"
          >
            <span>Launch Wallet</span>
            <ExternalLink className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex sm:hidden items-center gap-2">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onLaunchWallet();
            }}
            className="py-2 px-3 rounded-lg bg-[#00f0ff] text-black font-extrabold text-xs flex items-center gap-1 shadow-sm"
          >
            <span>Launch</span>
            <ExternalLink className="w-3 h-3 stroke-[2.5]" />
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setMobileMenuOpen(!mobileMenuOpen);
            }}
            className="w-10 h-10 rounded-xl bg-[#141b25] border border-[#243044] text-slate-300 flex items-center justify-center"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0c0e12]/95 border-b border-[#1c2330] px-4 pt-3 pb-6 space-y-4 animate-fade-in">
          <div className="space-y-1 text-sm font-semibold">
            <button
              onClick={() => scrollToSection('features')}
              className="w-full text-left py-2.5 px-3 rounded-xl hover:bg-[#141b25] text-slate-300 hover:text-white flex items-center justify-between"
            >
              <span>Features & Ecosystem</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
            <button
              onClick={() => scrollToSection('qris-gateway')}
              className="w-full text-left py-2.5 px-3 rounded-xl hover:bg-[#141b25] text-slate-300 hover:text-white flex items-center justify-between"
            >
              <span>Instant QRIS Gateway (IDR)</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-mono">BCA/Dana/GoPay</span>
            </button>
            <button
              onClick={() => scrollToSection('futures')}
              className="w-full text-left py-2.5 px-3 rounded-xl hover:bg-[#141b25] text-slate-300 hover:text-white flex items-center justify-between"
            >
              <span>Futures 100x Leverage</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
            <button
              onClick={() => scrollToSection('security')}
              className="w-full text-left py-2.5 px-3 rounded-xl hover:bg-[#141b25] text-slate-300 hover:text-white flex items-center justify-between"
            >
              <span>Non-Custodial Security</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
            <button
              onClick={() => scrollToSection('download')}
              className="w-full text-left py-2.5 px-3 rounded-xl hover:bg-[#141b25] text-slate-300 hover:text-white flex items-center justify-between"
            >
              <span>Download Options (APK & PWA)</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenDeveloper();
              }}
              className="w-full text-left py-2.5 px-3 rounded-xl bg-amber-400/10 border border-amber-400/20 text-amber-300 font-mono text-xs flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4" />
                <span>Developer Control Hub (/developer)</span>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-400" />
            </button>
          </div>

          <div className="pt-2 border-t border-[#1c2330] grid grid-cols-2 gap-2.5">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenDownloadModal();
              }}
              className="py-3 px-3 rounded-xl bg-[#141b25] border border-[#273549] text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-[#00f0ff]" />
              <span>Download APK</span>
            </button>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onLaunchWallet();
              }}
              className="py-3 px-3 rounded-xl bg-[#00f0ff] text-black text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md"
            >
              <span>Launch Wallet</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
