import React from 'react';
import {
  Download,
  ExternalLink,
  ShieldCheck,
  Zap,
  ArrowRight,
  TrendingUp,
  CreditCard,
  Lock,
  Layers,
  Sparkles,
  QrCode,
  ArrowUpRight,
  RefreshCw
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';

interface HeroSectionProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onOpenDownloadModal,
  onLaunchWallet
}) => {
  return (
    <section className="relative pt-12 pb-20 md:pt-20 md:pb-28 overflow-hidden">
      {/* Background Glow Orbs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-[#0052ff]/15 via-[#00f0ff]/15 to-[#ff3b69]/10 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute top-10 right-10 w-72 h-72 bg-[#00f0ff]/10 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Headline & Pitch */}
          <div className="lg:col-span-7 space-y-7 text-center lg:text-left">
            {/* Supertag Badge */}
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#151c27] border border-[#232e40] text-xs font-semibold text-slate-300 shadow-sm">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00f0ff] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00f0ff]" />
              </span>
              <span className="text-white font-bold">Base Mainnet Native</span>
              <span className="text-slate-500">•</span>
              <span className="text-[#00f0ff]">Self-Custody Web3 Wallet</span>
            </div>

            {/* Main Headline (MetaMask inspired) */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.12]">
              A crypto wallet & gateway to{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] via-[#38bdf8] to-[#0052ff]">
                blockchain apps.
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              BaseRocky is your all-in-one non-custodial crypto wallet. Buy tokens in seconds using{' '}
              <strong className="text-white font-semibold">Indonesian QRIS</strong>, swap across multiple chains with lowest gas fees, and trade{' '}
              <strong className="text-white font-semibold">perpetual futures with up to 100x leverage</strong>.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  onOpenDownloadModal();
                }}
                className="w-full sm:w-auto py-4 px-8 rounded-2xl bg-gradient-to-r from-[#00f0ff] via-[#00c8ff] to-[#0088ff] hover:from-[#00d8e6] hover:to-[#0077ee] text-black font-extrabold text-sm sm:text-base flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(0,240,255,0.35)] transition-all transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <Download className="w-5 h-5 stroke-[2.5]" />
                <span>Download Android APK</span>
              </button>

              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onLaunchWallet();
                }}
                className="w-full sm:w-auto py-4 px-7 rounded-2xl bg-[#141b25] hover:bg-[#1a2330] border border-[#243144] hover:border-[#00f0ff]/50 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all transform hover:-translate-y-0.5"
              >
                <span>Launch Web App</span>
                <ArrowRight className="w-4 h-4 text-[#00f0ff]" />
              </button>
            </div>

            {/* Micro Trust Indicators */}
            <div className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-y-2 gap-x-6 text-xs text-slate-400">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>100% Non-Custodial</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-400" />
                <span>&lt; 0.1s Base L2 Execution</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-[#00f0ff]" />
                <span>Instant QRIS Rupiah</span>
              </div>
            </div>
          </div>

          {/* Right Column: High-Fidelity Interactive Wallet Preview Card */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-sm bg-[#10151f] border border-[#202b3c] rounded-[2.5rem] p-5 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),0_0_40px_rgba(0,240,255,0.12)] relative">
              {/* Phone Speaker Notch */}
              <div className="w-24 h-4 bg-[#1b2433] rounded-full mx-auto mb-4 border border-[#243044]" />

              {/* Wallet Card Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#1a2332]">
                <div className="flex items-center gap-2">
                  <BaseRockyLogo size={28} showGlow={false} />
                  <span className="text-xs font-bold text-white tracking-wide">BaseRocky Main Account</span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#0052ff]/20 border border-[#0052ff]/40 rounded-full text-[10px] font-bold text-[#00f0ff]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
                  <span>Base</span>
                </div>
              </div>

              {/* Balance Box */}
              <div className="py-5 text-center space-y-1">
                <span className="text-[11px] text-slate-400 uppercase tracking-wider font-mono">Total Balance</span>
                <div className="text-3xl font-black text-white tracking-tight">
                  $14,850<span className="text-slate-400 text-xl">.25</span>
                </div>
                <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/30 rounded-full text-[11px] font-bold text-emerald-400">
                  <TrendingUp className="w-3 h-3" />
                  <span>+$642.10 (4.52%) today</span>
                </div>
              </div>

              {/* 4 Action Pills */}
              <div className="grid grid-cols-4 gap-2 pb-4">
                <div
                  onClick={onLaunchWallet}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-2xl bg-[#161e2b] hover:bg-[#1d2738] border border-[#243044] cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#00f0ff]/15 text-[#00f0ff] flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-white">QRIS</span>
                </div>

                <div
                  onClick={onLaunchWallet}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-2xl bg-[#161e2b] hover:bg-[#1d2738] border border-[#243044] cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-white">Send</span>
                </div>

                <div
                  onClick={onLaunchWallet}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-2xl bg-[#161e2b] hover:bg-[#1d2738] border border-[#243044] cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#0052ff]/20 text-[#00f0ff] flex items-center justify-center">
                    <RefreshCw className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-white">Swap</span>
                </div>

                <div
                  onClick={onLaunchWallet}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-2xl bg-[#161e2b] hover:bg-[#1d2738] border border-[#243044] cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-white">Futures</span>
                </div>
              </div>

              {/* Instant QRIS Banner inside card */}
              <div
                onClick={onLaunchWallet}
                className="p-3 bg-gradient-to-r from-[#00f0ff]/15 to-[#0052ff]/15 border border-[#00f0ff]/30 rounded-2xl flex items-center justify-between cursor-pointer mb-3 hover:border-[#00f0ff]/60 transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-black flex items-center justify-center text-[10px] font-black text-[#00f0ff] border border-[#00f0ff]/40">
                    QRIS
                  </div>
                  <div>
                    <span className="text-[11px] font-extrabold text-white block">Top Up via QRIS Rupiah</span>
                    <span className="text-[10px] text-slate-400">BCA, Mandiri, GoPay, Dana</span>
                  </div>
                </div>
                <span className="text-[10px] font-extrabold text-[#00f0ff] bg-[#00f0ff]/10 px-2 py-0.5 rounded-full">
                  INSTANT
                </span>
              </div>

              {/* Live Assets Mini List */}
              <div className="space-y-2 pt-1">
                <div className="text-[10px] uppercase font-mono text-slate-500 px-1">Top Assets</div>

                {/* ETH */}
                <div className="flex items-center justify-between p-2.5 bg-[#141a24] rounded-xl border border-[#1e2634]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#627eea]/20 text-[#627eea] flex items-center justify-center font-bold text-xs">
                      Ξ
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">Ethereum</span>
                      <span className="text-[10px] text-slate-400">2.45 ETH</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-white block">$8,450.10</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">+3.2%</span>
                  </div>
                </div>

                {/* ROCKY Token */}
                <div className="flex items-center justify-between p-2.5 bg-[#141a24] rounded-xl border border-[#1e2634]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs">
                      🐶
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">ROCKY</span>
                      <span className="text-[10px] text-slate-400">1,500,000 ROCKY</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-white block">$4,210.15</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">+18.4%</span>
                  </div>
                </div>
              </div>

              {/* Interactive Try Button */}
              <button
                onClick={onLaunchWallet}
                className="w-full mt-4 py-2.5 bg-[#18212e] hover:bg-[#00f0ff] text-slate-300 hover:text-black rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 border border-[#273549]"
              >
                <span>Try Live Interactive Demo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
