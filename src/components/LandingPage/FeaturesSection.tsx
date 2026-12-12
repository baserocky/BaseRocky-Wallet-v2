import React, { useState } from 'react';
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
  ChevronRight,
  Sparkles,
  ArrowUpRight,
  Flame,
  Activity,
  Shield
} from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

interface FeaturesSectionProps {
  onLaunchWallet: () => void;
  onOpenDownloadModal: () => void;
}

export const FeaturesSection: React.FC<FeaturesSectionProps> = ({
  onLaunchWallet,
  onOpenDownloadModal: _onOpenDownloadModal
}) => {
  const { language } = useLandingLanguage();
  const isId = language === 'id';

  return (
    <section id="features" className="py-20 md:py-28 bg-[#090b10] border-t border-[#18202c] relative overflow-hidden">
      {/* Background Animated Neon Orbs */}
      <div className="absolute top-1/4 -right-24 w-96 h-96 bg-[#00f0ff]/10 rounded-full blur-3xl pointer-events-none animate-pulse-glow" />
      <div className="absolute bottom-10 -left-20 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none animate-float-slow" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[11px] font-bold text-[#00f0ff] uppercase tracking-wider font-mono">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isId ? 'Arsitektur Web3 Generasi Baru' : 'Next-Gen Web3 Architecture'}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-sans">
            {isId ? 'Trading Lebih Cerdas, Cepat, & Tanpa Batas.' : 'Trade Smarter, Faster, & Unstoppably.'}
          </h2>
          <p className="text-base text-slate-400 leading-relaxed">
            {isId
              ? 'Dirancang untuk trader kripto global. Nikmati eksekusi sub-detik di Base Mainnet, kendali penuh non-kustodial, dan gerbang multi-mata uang langsung.'
              : 'Engineered for global crypto traders. Enjoy sub-second execution on Base Mainnet, non-custodial sovereignty, and direct multi-currency gateways.'}
          </p>
        </div>

        {/* Feature 1 Highlight: Instant Fiat & QRIS Gateway */}
        <div id="qris-gateway" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center p-8 sm:p-12 rounded-3xl bg-[#0f141f] border border-[#1f2a3c] relative overflow-hidden group">
          <div className="absolute -top-24 -right-24 w-80 h-80 bg-[#00f0ff]/15 rounded-full blur-3xl pointer-events-none animate-pulse-glow" />

          <div className="lg:col-span-6 space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center">
              <QrCode className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>{isId ? 'Gerbang Multi-Jalur Instan' : 'Instant Multi-Rail Gateway'}</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-white font-sans">
                {isId
                  ? 'Top-Up Kripto Praktis dengan QRIS & Kartu Global'
                  : 'Frictionless Crypto On-Ramp with QRIS & Global Cards'}
              </h3>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isId
                ? 'Tak perlu repot membuka bursa terpusat atau menunggu lama rilis P2P. Pindai faktur QRIS dinamis menggunakan BCA, Mandiri, BRI, BNI, GoPay, OVO, atau Dana, maupun kartu debit internasional. Token langsung masuk ke dompet mandiri Anda dalam hitungan detik.'
                : 'No need to navigate complicated centralized exchanges or wait hours for P2P releases. Scan dynamic QRIS invoices using BCA, Mandiri, BRI, BNI, GoPay, OVO, or Dana, or use international debit cards. Tokens arrive directly in your self-custody wallet within seconds.'}
            </p>

            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {isId
                    ? 'Mendukung semua aplikasi mobile banking & dompet digital utama Indonesia'
                    : 'All major Indonesian mobile banking apps & digital e-wallets supported'}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {isId
                    ? 'Tanpa jeda deposit — penyelesaian smart contract otomatis'
                    : 'Zero deposit delays — automated smart contract settlement'}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {isId
                    ? 'Kurs langsung transparan tanpa biaya tersembunyi'
                    : 'Transparent live exchange rates with zero hidden markups'}
                </span>
              </li>
            </ul>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onLaunchWallet();
              }}
              className="py-3 px-6 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs flex items-center gap-2 transition-all shadow-[0_0_20px_rgba(0,240,255,0.25)] cursor-pointer"
            >
              <span>{isId ? 'Jelajahi Top-Up Instan' : 'Explore Instant On-Ramp'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-6 relative flex justify-center">
            {/* Floating Bank & Speed Badge */}
            <div className="hidden sm:flex absolute -top-4 right-2 z-20 bg-[#161e2c]/95 border border-[#2b3a4f] rounded-2xl p-2.5 shadow-xl items-center gap-2 animate-float">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
                ⚡
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-mono">
                  {isId ? 'Rata-Rata Pengiriman' : 'Average Delivery'}
                </span>
                <span className="text-xs font-bold text-white font-mono">
                  {isId ? '4,2 Detik' : '4.2 Seconds'}
                </span>
              </div>
            </div>

            <div className="w-full max-w-sm bg-[#0a0d14] border border-[#232f42] rounded-3xl p-6 shadow-2xl space-y-4 relative">
              <div className="flex items-center justify-between border-b border-[#1c2635] pb-3">
                <span className="text-xs font-bold text-white">
                  {isId ? 'QRIS Standar Nasional' : 'National Standard QRIS'}
                </span>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>ONLINE</span>
                </span>
              </div>

              <div className="p-4 bg-white rounded-2xl flex flex-col items-center justify-center space-y-2">
                <div className="w-40 h-40 bg-slate-950 rounded-xl flex items-center justify-center text-white text-center p-3 relative overflow-hidden">
                  <div className="space-y-1">
                    <QrCode className="w-20 h-20 mx-auto text-[#00f0ff]" />
                    <span className="text-[9px] text-slate-300 font-mono block">
                      {isId ? 'QRIS NASIONAL IDR' : 'QRIS IDR GATEWAY'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-slate-800 font-bold">
                  <span>BCA • Mandiri • GoPay • Dana</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                <div className="p-2.5 bg-[#141a24] rounded-xl border border-[#1e2634]">
                  <span className="block text-[10px] text-slate-500">
                    {isId ? 'Nominal Deposit' : 'Deposit Amount'}
                  </span>
                  <span className="font-bold text-white font-mono">IDR 100.000</span>
                </div>
                <div className="p-2.5 bg-[#141a24] rounded-xl border border-[#1e2634]">
                  <span className="block text-[10px] text-slate-500">
                    {isId ? 'Masuk ke Dompet' : 'Credited To Wallet'}
                  </span>
                  <span className="font-bold text-[#00f0ff] font-mono">5.617 USDT</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature 2 Highlight: Perpetual Futures 100x */}
        <div id="futures" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center p-8 sm:p-12 rounded-3xl bg-[#0f141f] border border-[#1f2a3c] relative overflow-hidden group">
          <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-purple-600/15 rounded-full blur-3xl pointer-events-none animate-pulse-glow" />

          <div className="lg:col-span-6 order-2 lg:order-1 relative flex justify-center">
            {/* Floating Live Profit Pill */}
            <div className="hidden sm:flex absolute -bottom-3 left-4 z-20 bg-[#161c28]/95 border border-purple-500/40 rounded-2xl p-2.5 shadow-xl items-center gap-2 animate-float-reverse">
              <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center font-black text-xs">
                📈
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-mono">
                  {isId ? 'ROI Posisi' : 'Position ROI'}
                </span>
                <span className="text-xs font-black text-emerald-400 font-mono">+185.4% (+$1,854)</span>
              </div>
            </div>

            <div className="w-full max-w-sm bg-[#0a0d14] border border-[#232f42] rounded-3xl p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#1c2635] pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-white font-sans">ETH / USDT</span>
                  <span className="text-[10px] font-mono font-bold bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded">
                    Leverage 100x
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-400">$3,485.20</span>
              </div>

              {/* Futures Order Box */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>{isId ? 'Arah Posisi:' : 'Position Direction:'}</span>
                  <span className="text-emerald-400 font-bold uppercase font-mono">
                    {isId ? 'LONG (100x Terisolasi)' : 'LONG (100x Isolated)'}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>{isId ? 'Harga Masuk:' : 'Entry Benchmark:'}</span>
                  <span className="text-white font-mono">$3,420.00</span>
                </div>
                <div className="flex justify-between text-slate-400 text-[11px]">
                  <span>{isId ? 'Batas Likuidasi:' : 'Liquidation Shield:'}</span>
                  <span className="text-[#ff3b69] font-mono">$3,388.50</span>
                </div>

                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center space-y-0.5">
                  <span className="text-[10px] text-emerald-400 block font-mono">
                    {isId ? 'PnL Belum Terealisasi' : 'Unrealized PnL'}
                  </span>
                  <span className="text-lg font-black text-emerald-400 font-mono">+$852.20 (+190.5%)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={onLaunchWallet}
                  className="py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs rounded-xl transition-all text-center cursor-pointer"
                >
                  {isId ? 'Long (Beli)' : 'Long (Buy)'}
                </button>
                <button
                  onClick={onLaunchWallet}
                  className="py-2.5 bg-[#ff3b69] hover:bg-[#ff2556] text-white font-extrabold text-xs rounded-xl transition-all text-center cursor-pointer"
                >
                  {isId ? 'Short (Jual)' : 'Short (Sell)'}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/30 text-[10px] font-mono font-bold text-purple-400">
                <Activity className="w-3 h-3" />
                <span>{isId ? 'Mesin Derivatif Terintegrasi' : 'Embedded Derivatives Engine'}</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-white font-sans">
                {isId
                  ? 'Trading Perpetual Futures dengan Leverage hingga 100x'
                  : 'Trade Perpetual Futures with up to 100x Leverage'}
              </h3>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isId
                ? 'Tidak perlu mendaftar di bursa terpusat atau mengunggah dokumen identitas. BaseRocky menghadirkan terminal derivatif frekuensi tinggi terpadu dengan eksekusi sub-detik di Base, leverage terisolasi yang dapat diatur, take-profit/stop-loss otomatis, dan penyelesaian profit instan.'
                : 'No need to register on centralized exchanges or submit passport documents. BaseRocky features an integrated high-frequency derivatives terminal with sub-second execution on Base, customizable isolated leverage, automated take-profit/stop-loss, and instant profit settlement.'}
            </p>

            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                <span>
                  {isId
                    ? 'Trading BTC, ETH, SOL, BASE, dan memecoin populer'
                    : 'Trade BTC, ETH, SOL, BASE, and trending memecoins'}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                <span>
                  {isId
                    ? 'Grafik real-time dengan pencocokan order secepat kilat'
                    : 'Real-time charts with lightning-fast order matching'}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                <span>
                  {isId
                    ? 'Perlindungan likuidasi otomatis & kontrol margin terisolasi'
                    : 'Automated liquidation protection & isolated margin control'}
                </span>
              </li>
            </ul>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onLaunchWallet();
              }}
              className="py-3 px-6 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-extrabold text-xs flex items-center gap-2 transition-all shadow-[0_0_20px_rgba(168,85,247,0.3)] cursor-pointer"
            >
              <span>{isId ? 'Buka Terminal Futures' : 'Launch Futures Terminal'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Bento Cards for Ecosystem & Security */}
        <div id="security" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Bento 1: Smart DEX Swaps */}
          <div className="p-6 rounded-3xl bg-[#0f141f] border border-[#1e2736] hover:border-[#00f0ff]/40 transition-all space-y-4 group">
            <div className="w-11 h-11 rounded-2xl bg-[#00f0ff]/15 text-[#00f0ff] flex items-center justify-center group-hover:scale-110 transition-transform">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">
              {isId ? 'Agregator Smart DEX' : 'Smart DEX Aggregator'}
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isId
                ? 'Memecah pesanan otomatis ke Aerodrome, Uniswap v3, Curve, dan 1inch. Nikmati slippage minimal, biaya gas di bawah 1 sen di Base, dan anti-frontrunning.'
                : 'Splits orders across Aerodrome, Uniswap v3, Curve, and 1inch automatically. Enjoy minimal slippage, sub-cent gas fees on Base, and zero frontrunning.'}
            </p>
          </div>

          {/* Bento 2: Google Drive Cloud Vault */}
          <div className="p-6 rounded-3xl bg-[#0f141f] border border-[#1e2736] hover:border-emerald-500/40 transition-all space-y-4 group">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Cloud className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">
              {isId ? 'Brankas Terenkripsi Google Drive' : 'Google Drive Encrypted Vault'}
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isId
                ? 'Jangan pernah kehilangan dompet Anda. Enkripsi dan cadangkan kunci pemulihan langsung ke Google Drive pribadi dengan enkripsi AES-256 GCM.'
                : 'Never lose your wallet. Encrypt and back up your recovery keys directly into your private Google Drive using password-derived AES-256 GCM encryption.'}
            </p>
          </div>

          {/* Bento 3: Multi-Chain Unified Account */}
          <div className="p-6 rounded-3xl bg-[#0f141f] border border-[#1e2736] hover:border-[#0052ff]/50 transition-all space-y-4 group">
            <div className="w-11 h-11 rounded-2xl bg-[#0052ff]/20 text-[#00f0ff] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Layers className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">
              {isId ? 'Dukungan 100+ Multi-Jaringan' : '100+ Multi-Chain Support'}
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isId
                ? 'Beralih mulus antara Base Mainnet, Ethereum, Solana, Arbitrum, BSC, dan Polygon dengan satu alamat terpadu serta pelacakan portofolio real-time.'
                : 'Switch effortlessly between Base Mainnet, Ethereum, Solana, Arbitrum, BSC, and Polygon with one unified address and real-time portfolio tracking.'}
            </p>
          </div>

          {/* Bento 4: Zero KYC & $400M Protection Fund */}
          <div className="p-6 rounded-3xl bg-[#0f141f] border border-[#1e2736] hover:border-amber-400/40 transition-all space-y-4 group">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Shield className="w-5 h-5" />
            </div>
            <h4 className="text-lg font-bold text-white">
              {isId ? 'Tanpa KYC & Perlindungan Pengguna' : 'Zero KYC & User Protection'}
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isId
                ? 'Tidak memerlukan KTP atau nomor telepon. Didukung jaminan kriptografi non-kustodial dan cadangan perlindungan pengguna $400M yang transparan.'
                : 'No identification documents or phone numbers required. Backed by non-custodial cryptographic guarantees and a transparent $400M user protection reserve.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
