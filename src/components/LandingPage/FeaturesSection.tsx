import React from 'react';
import {
  QrCode,
  ArrowLeftRight,
  TrendingUp,
  ShieldCheck,
  Cloud,
  Layers,
  Zap,
  Globe,
  Lock,
  Coins,
  CheckCircle2,
  ChevronRight
} from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';

interface FeaturesSectionProps {
  onLaunchWallet: () => void;
  onOpenDownloadModal: () => void;
}

export const FeaturesSection: React.FC<FeaturesSectionProps> = ({
  onLaunchWallet,
  onOpenDownloadModal
}) => {
  return (
    <section id="features" className="py-20 md:py-28 bg-[#0a0c10] border-t border-[#18202c] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[11px] font-bold text-[#00f0ff] uppercase tracking-wider">
            All-In-One Web3 Powerhouse
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
            Everything you need in a modern crypto wallet.
          </h2>
          <p className="text-base text-slate-400 leading-relaxed">
            Built from the ground up for speed, sovereign privacy, and seamless Indonesian fiat integration on Base Mainnet.
          </p>
        </div>

        {/* Feature 1 Highlight: QRIS Gateway */}
        <div id="qris-gateway" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center p-8 sm:p-12 rounded-3xl bg-[#111722] border border-[#1f2a3c] relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-80 h-80 bg-[#00f0ff]/10 rounded-full blur-3xl pointer-events-none" />

          <div className="lg:col-span-6 space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center">
              <QrCode className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-mono font-bold text-[#00f0ff] uppercase tracking-wider">
                Instant Fiat Gateway
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-white">
                Buy & Sell Crypto with Indonesian QRIS in Seconds
              </h3>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              Forget complicated CEX deposits or P2P waiting times. Scan any QRIS invoice using BCA, Mandiri, BRI, BNI, GoPay, OVO, Dana, or ShopeePay. Tokens are credited directly to your decentralized wallet on Base.
            </p>

            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Supports all major Indonesian Mobile Banking & E-Wallets</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Zero deposit delays — immediate automated credit</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Transparent exchange rates with direct IDR/USD conversion</span>
              </li>
            </ul>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onLaunchWallet();
              }}
              className="py-3 px-6 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs flex items-center gap-2 transition-all shadow-md"
            >
              <span>Try QRIS Deposit Now</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-sm bg-[#0a0d13] border border-[#232f42] rounded-3xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#1c2635] pb-3">
                <span className="text-xs font-bold text-white">National QRIS Payment</span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                  INSTANT ACTIVE
                </span>
              </div>

              <div className="p-4 bg-white rounded-2xl flex flex-col items-center justify-center space-y-2">
                <div className="w-44 h-44 bg-slate-900 rounded-xl flex items-center justify-center text-white text-center p-4">
                  <div className="space-y-1">
                    <QrCode className="w-16 h-16 mx-auto text-[#00f0ff]" />
                    <span className="text-[10px] text-slate-300 font-mono block">QRIS STANDAR NASIONAL</span>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-800 font-bold">NMID: ID1020038849201</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                <div className="p-2.5 bg-[#141a24] rounded-xl border border-[#1e2634]">
                  <span className="block text-[10px] text-slate-500">Nominal IDR</span>
                  <span className="font-bold text-white">Rp 50.000</span>
                </div>
                <div className="p-2.5 bg-[#141a24] rounded-xl border border-[#1e2634]">
                  <span className="block text-[10px] text-slate-500">Received Crypto</span>
                  <span className="font-bold text-[#00f0ff]">2.8087 USDT</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature 2 Highlight: Futures 100x */}
        <div id="futures" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center p-8 sm:p-12 rounded-3xl bg-[#111722] border border-[#1f2a3c] relative overflow-hidden">
          <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-[#a855f7]/10 rounded-full blur-3xl pointer-events-none" />

          <div className="lg:col-span-6 order-2 lg:order-1 flex justify-center">
            <div className="w-full max-w-sm bg-[#0a0d13] border border-[#232f42] rounded-3xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#1c2635] pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-white">BTC / USDT</span>
                  <span className="text-[10px] font-bold bg-[#a855f7]/20 text-[#c084fc] px-1.5 py-0.5 rounded">
                    50x Leverage
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-400">$64,250.00</span>
              </div>

              {/* Futures Order Box */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Position:</span>
                  <span className="text-emerald-400 font-bold uppercase">LONG (Bullish)</span>
                </div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Entry Price:</span>
                  <span className="text-white font-mono">$63,800.00</span>
                </div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>Liquidation Price:</span>
                  <span className="text-[#ff3b69] font-mono">$62,540.00</span>
                </div>

                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center space-y-0.5">
                  <span className="text-[10px] text-emerald-400 block font-mono">Unrealized PnL</span>
                  <span className="text-base font-black text-emerald-400">+$352.40 (+35.24%)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={onLaunchWallet}
                  className="py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl transition-all"
                >
                  Open Long
                </button>
                <button
                  onClick={onLaunchWallet}
                  className="py-2.5 bg-[#ff3b69] hover:bg-[#ff2456] text-white font-extrabold text-xs rounded-xl transition-all"
                >
                  Open Short
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-mono font-bold text-purple-400 uppercase tracking-wider">
                Built-In Derivatives Engine
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-white">
                Trade Perpetual Futures with up to 100x Leverage
              </h3>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              No need to leave your non-custodial wallet to trade futures. BaseRocky includes a native perpetual trading interface with real-time price feeds, customizable leverage (2x to 100x), take-profit/stop-loss automation, and immediate profit settlement.
            </p>

            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                <span>Trade BTC, ETH, SOL, BASE, and trending memecoins</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                <span>Real-time TradingView style charts & instant order execution</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                <span>Isolated margin control with automated liquidation protection</span>
              </li>
            </ul>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onLaunchWallet();
              }}
              className="py-3 px-6 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-extrabold text-xs flex items-center gap-2 transition-all shadow-md"
            >
              <span>Explore Futures Trading</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4-Card Grid for Other Core Strengths */}
        <div id="security" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Card 1: Swap */}
          <div className="p-6 rounded-3xl bg-[#111722] border border-[#1e2736] hover:border-[#00f0ff]/40 transition-all space-y-4 group">
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/15 text-[#00f0ff] flex items-center justify-center group-hover:scale-110 transition-transform">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">Smart DEX Swaps</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Find the best rates across Uniswap, Aerodrome, and 1inch automatically. Lowest slippage and sub-cent gas fees on Base L2.
            </p>
          </div>

          {/* Card 2: Security & Drive Backup */}
          <div className="p-6 rounded-3xl bg-[#111722] border border-[#1e2736] hover:border-[#00f0ff]/40 transition-all space-y-4 group">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Cloud className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">Google Drive Cloud Vault</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Securely back up your encrypted vault to your private Google Drive with password-derived encryption. Never lose your wallet keys.
            </p>
          </div>

          {/* Card 3: Multi-Chain & Base */}
          <div className="p-6 rounded-3xl bg-[#111722] border border-[#1e2736] hover:border-[#00f0ff]/40 transition-all space-y-4 group">
            <div className="w-10 h-10 rounded-xl bg-[#0052ff]/20 text-[#00f0ff] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Layers className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">Multi-Chain Ecosystem</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Switch smoothly between Base Mainnet, Ethereum, Arbitrum, BSC, and Solana. Manage all your tokens from a single unified balance.
            </p>
          </div>

          {/* Card 4: Zero KYC & Privacy */}
          <div className="p-6 rounded-3xl bg-[#111722] border border-[#1e2736] hover:border-[#00f0ff]/40 transition-all space-y-4 group">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Lock className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">Zero KYC & Absolute Privacy</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              No email, no phone verification, no surveillance. Your private keys never leave your device. True financial sovereignty.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
