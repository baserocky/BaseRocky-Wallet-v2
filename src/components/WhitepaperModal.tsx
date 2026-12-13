import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Copy,
  Check,
  Layers,
  ShieldCheck,
  Flame,
  Coins,
  TrendingUp,
  Cpu,
  Sparkles,
  Award,
  ExternalLink,
  Printer,
  Zap,
  Lock,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { BaseRockyLogo } from './BaseRockyLogo';
import { NativeBridge } from '../services/nativeBridge';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface WhitepaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSection?: string;
}

export const WhitepaperModal: React.FC<WhitepaperModalProps> = ({
  isOpen,
  onClose,
  defaultSection = 'summary'
}) => {
  const { language: lang, setLanguage: setLang } = useAppLanguage();
  const [activeSection, setActiveSection] = useState<string>(defaultSection);
  const [copiedContract, setCopiedContract] = useState(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  // Interactive Provably Fair Simulator State
  const [simServerSeed, setSimServerSeed] = useState('rocky_provably_fair_entropy_2026');
  const [simClientNonce, setSimClientNonce] = useState('nonce_user_888');
  const [simResultHash, setSimResultHash] = useState(
    '8f4c19a6e0b3275a1d4f92c803b1457d9a62e418f3c07b52d198a4c6e3f0129b'
  );

  const contractAddress = '0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900';
  const isId = lang === 'id';

  useEffect(() => {
    if (isOpen) {
      setActiveSection(defaultSection);
    }
  }, [isOpen, defaultSection]);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  // Live SHA-256 calculation for Provably Fair Verifier
  useEffect(() => {
    let cancelled = false;
    const computeHash = async () => {
      try {
        const input = `${simServerSeed}:${simClientNonce}`;
        if (typeof window !== 'undefined' && window.crypto?.subtle) {
          const encoded = new TextEncoder().encode(input);
          const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
          const hex = Array.from(new Uint8Array(buffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
          if (!cancelled) setSimResultHash(hex);
        }
      } catch {
        // Keep last computed digest if Web Crypto is unavailable
      }
    };
    void computeHash();
    return () => {
      cancelled = true;
    };
  }, [simServerSeed, simClientNonce]);

  const handleCopyContract = () => {
    NativeBridge.hapticFeedback('medium');
    navigator.clipboard.writeText(contractAddress);
    setCopiedContract(true);
    setTimeout(() => setCopiedContract(false), 2000);
  };

  const handlePrintOrDownload = () => {
    NativeBridge.hapticFeedback('light');
    window.print();
  };

  const sections = [
    { id: 'summary', titleId: 'Ringkasan', titleEn: 'Summary', fullId: 'Ringkasan Eksekutif', fullEn: 'Executive Summary', icon: Sparkles },
    { id: 'problem', titleId: 'Masalah & Solusi', titleEn: 'Problem & Solution', fullId: 'Masalah & Solusi', fullEn: 'Problem & Solution', icon: Layers },
    { id: 'architecture', titleId: 'Arsitektur & QRIS', titleEn: 'Architecture', fullId: 'Arsitektur & QRIS', fullEn: 'Architecture & QRIS', icon: Cpu },
    { id: 'gamefi', titleId: 'GameFi', titleEn: 'GameFi', fullId: 'Gates of Rocky (GameFi)', fullEn: 'Gates of Rocky (GameFi)', icon: Zap },
    { id: 'tokenomics', titleId: 'Tokenomik', titleEn: 'Tokenomics', fullId: 'Tokenomik $BROCK', fullEn: 'Tokenomics ($BROCK)', icon: Coins },
    { id: 'defi', titleId: 'DeFi & Perps', titleEn: 'DeFi & Perps', fullId: 'Fitur DeFi & Perps', fullEn: 'DeFi Suite & Perps', icon: TrendingUp },
    { id: 'security', titleId: 'Keamanan', titleEn: 'Security', fullId: 'Keamanan & Audit', fullEn: 'Security & Audits', icon: ShieldCheck },
    { id: 'roadmap', titleId: 'Peta Jalan', titleEn: 'Roadmap', fullId: 'Peta Jalan', fullEn: 'Strategic Roadmap', icon: Award },
    { id: 'disclaimer', titleId: 'Hukum', titleEn: 'Legal', fullId: 'Pemberitahuan Hukum', fullEn: 'Legal Notice', icon: Lock }
  ];

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Whitepaper BaseRocky' : 'BaseRocky Whitepaper'}
    >
      <div className="relative w-full max-w-5xl h-[92dvh] sm:h-[88vh] max-h-[880px] bg-[#070d17] border border-[#1e293b] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-200">
        {/* Top Header Bar */}
        <header className="px-3.5 py-3 sm:px-5 sm:py-3.5 border-b border-[#1e293b] bg-[#0b1324] flex items-center justify-between gap-2 shrink-0 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BaseRockyLogo size={32} showGlow={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base sm:text-lg font-black tracking-tight text-white font-sans whitespace-nowrap">
                  Base<span className="text-[#00f0ff]">Rocky</span>
                </span>
                <span className="text-xs text-slate-400 font-medium whitespace-nowrap hidden xs:inline sm:inline">
                  · Whitepaper v2.0
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate sm:hidden">
                Whitepaper v2.0 · Base L2
              </p>
              <p className="text-[11px] text-slate-400 hidden sm:block truncate">
                Base L2 Network · Official Protocol Documentation
              </p>
            </div>
          </div>

          {/* Right Controls — always compact so Close button never clips */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="flex items-center bg-[#131d31] p-1 rounded-xl border border-[#23314d] text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setLang('id');
                }}
                className={`px-2 sm:px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isId ? 'bg-[#00f0ff] text-black font-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setLang('en');
                }}
                className={`px-2 sm:px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  !isId ? 'bg-[#00f0ff] text-black font-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyContract}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 bg-[#131d31] hover:bg-[#1a2842] border border-[#23314d] text-slate-300 hover:text-white rounded-xl text-xs font-mono transition-colors cursor-pointer whitespace-nowrap"
              title={isId ? 'Salin Kontrak Token' : 'Copy Token Contract'}
            >
              {copiedContract ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#00f0ff]" />
              )}
              <span>{copiedContract ? (isId ? 'Disalin' : 'Copied') : '0x8888...1900'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintOrDownload}
              className="hidden sm:flex w-10 h-10 items-center justify-center bg-[#131d31] hover:bg-[#1a2842] border border-[#23314d] text-slate-300 hover:text-white rounded-xl transition-colors cursor-pointer"
              title={isId ? 'Cetak atau Simpan PDF' : 'Print or Save PDF'}
              aria-label={isId ? 'Cetak dokumen' : 'Print document'}
            >
              <Printer className="w-4 h-4 text-[#00f0ff]" />
            </button>

            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onClose();
              }}
              className="w-10 h-10 flex items-center justify-center bg-[#131d31] hover:bg-rose-500/20 hover:text-rose-400 border border-[#23314d] text-slate-300 rounded-xl transition-colors cursor-pointer shrink-0"
              title={isId ? 'Tutup' : 'Close'}
              aria-label={isId ? 'Tutup whitepaper' : 'Close whitepaper'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Mobile Sticky Section Bar — placed OUTSIDE <main> so it never widens the content flex child */}
        <div className="lg:hidden w-full border-b border-[#1e293b] bg-[#060a12] px-3 py-2 shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 w-max">
            {sections.map(s => {
              const isActive = activeSection === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    setActiveSection(s.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[34px] ${
                    isActive
                      ? 'bg-[#00f0ff] text-black font-bold'
                      : 'bg-[#101726] text-slate-400 hover:text-white border border-[#1e293b]'
                  }`}
                >
                  {isId ? s.titleId : s.titleEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Body: Left Navigation Sidebar (Desktop) + Main Reader */}
        <div className="flex-1 flex min-h-0 min-w-0 overflow-hidden">
          <aside className="w-64 border-r border-[#1e293b] bg-[#060a12] p-3.5 hidden lg:flex flex-col justify-between shrink-0 overflow-y-auto">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 px-2.5 py-1.5 block">
                {isId ? 'Daftar Bagian' : 'Contents'}
              </span>

              {sections.map((s, idx) => {
                const Icon = s.icon;
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setActiveSection(s.id);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#00f0ff]/12 text-[#00f0ff] border border-[#00f0ff]/30'
                        : 'text-slate-400 hover:bg-[#101726] hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#00f0ff]' : 'text-slate-500'}`} />
                    <span className="truncate">
                      {`${idx + 1}. ${isId ? s.fullId : s.fullEn}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-3 rounded-2xl bg-[#0b101c] border border-[#1a2538] space-y-2 mt-4 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'Jaringan' : 'Network'}</span>
                <span className="text-white font-semibold">Base L2</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'Pasokan Maks' : 'Max Supply'}</span>
                <span className="text-amber-400 font-semibold font-mono tabular-nums">100B BROCK</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'RTP Slot' : 'Slot RTP'}</span>
                <span className="text-emerald-400 font-semibold font-mono tabular-nums">96.50%</span>
              </div>
            </div>
          </aside>

          {/* Main Content Area — min-w-0 prevents flex expansion past screen width */}
          <main
            ref={mainScrollRef}
            className="flex-1 min-w-0 w-full overflow-y-auto overflow-x-hidden p-4 sm:p-6 md:p-8 space-y-6 bg-[#070d17] leading-relaxed"
          >
            {/* Section 1: Executive Summary */}
            {activeSection === 'summary' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 1 · Ringkasan Eksekutif' : 'Section 1 · Overview'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Ringkasan Eksekutif & Visi Ekosistem' : 'Executive Summary & Vision'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isId
                      ? 'BaseRocky ($BROCK) — Dompet Web3 non-kustodial, gateway QRIS, dan GameFi Provably Fair di Base L2.'
                      : 'BaseRocky ($BROCK) — Non-custodial Web3 wallet, instant QRIS gateway, and Provably Fair GameFi on Base L2.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-xs font-semibold text-[#00f0ff] block">01. Smart Wallet</span>
                    <h3 className="text-sm font-bold text-white">Non-Custodial Multi-Chain</h3>
                    <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">
                      {isId
                        ? 'Enkripsi klien AES-256-GCM dengan cadangan brankas terenkripsi langsung ke Google Drive pribadi.'
                        : 'Client-side AES-256-GCM encryption with seamless private Google Drive cloud vault backups.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-xs font-semibold text-emerald-400 block">02. Fiat On-Ramp</span>
                    <h3 className="text-sm font-bold text-white">
                      {isId ? 'Gateway QRIS Otomatis' : 'Automated QRIS Gateway'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">
                      {isId
                        ? 'Deposit dan penarikan Rupiah (IDR) instan dari mobile banking maupun e-wallet tanpa perantara CEX.'
                        : 'Instant Indonesian Rupiah (IDR) deposits and payouts via QRIS from any supported bank or e-wallet.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-xs font-semibold text-amber-400 block">03. GameFi Arcade</span>
                    <h3 className="text-sm font-bold text-white">Gates of Rocky 10.000x</h3>
                    <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">
                      {isId
                        ? 'Permainan provably fair berbasis SHA-256 dengan dukungan saldo riil IDR dan aset kripto.'
                        : 'Cryptographic SHA-256 provably fair tumbling slot supporting IDR and multi-token crypto balances.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                  <p>
                    {isId
                      ? 'BaseRocky adalah platform terpadu yang memadukan keamanan dompet kripto non-kustodial, kemudahan akses pembayaran fiat lokal (QRIS), serta layanan DeFi dan GameFi yang dapat diverifikasi secara matematis di jaringan Layer-2 Base.'
                      : 'BaseRocky is an integrated ecosystem combining non-custodial crypto wallet security, instant local fiat payments (QRIS), and mathematically verifiable GameFi and DeFi services on Base Layer-2.'}
                  </p>
                  <p>
                    {isId
                      ? 'Didukung oleh token ekosistem $BROCK, proyek ini menerapkan model Real Yield di mana biaya swap dan margin platform didistribusikan kembali kepada pemegang token melalui mekanisme burn deflasioner 2% serta imbalan staking komunitas.'
                      : 'Powered by the native $BROCK token, the ecosystem introduces sustainable Real Yield mechanics where DEX fees and platform margins are returned to holders through a 2% deflationary auto-burn and community staking rewards.'}
                  </p>
                </div>
              </div>
            )}

            {/* Section 2: Problem & Solution */}
            {activeSection === 'problem' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 2 · Masalah & Solusi' : 'Section 2 · Problem & Solution'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Tantangan Industri & Terobosan BaseRocky' : 'Industry Challenges & The BaseRocky Solution'}
                  </h1>
                </div>

                <div className="space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-rose-300 leading-snug">
                        {isId ? 'Masalah 1: Hambatan Fiat On-Ramp yang Rumit' : 'Problem 1: Friction-Heavy Fiat On-Ramps'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Pengguna harus mendaftar ke exchange terpusat (CEX), melewati KYC berhari-hari, membayar biaya penarikan on-chain yang mahal, dan menunggu konfirmasi jaringan yang lama hanya untuk mengisi saldo Web3.'
                        : 'Users must register on centralized exchanges, undergo slow KYC checks, pay high on-chain withdrawal fees, and wait through settlement delays just to fund their Web3 wallets.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-emerald-300 leading-snug">
                        {isId ? 'Solusi BaseRocky: Gateway QRIS Instan' : 'BaseRocky Solution: Instant QRIS Gateway'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Cukup scan QRIS dari BCA, Mandiri, GoPay, OVO, Dana, atau mobile banking apa pun. Saldo token langsung tercatat ke dompet pengguna di jaringan Base L2 dalam hitungan detik secara otomatis.'
                        : 'Simply scan a dynamic QRIS code from any Indonesian bank or e-wallet. Token balances are credited automatically to your Base L2 wallet within seconds.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-rose-300 leading-snug">
                        {isId ? 'Masalah 2: Sistem Hiburan Daring yang Tertutup' : 'Problem 2: Opaque Centralized Gaming Platforms'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Algoritma server tertutup (Black Box) tanpa transparansi, persentase pengembalian (RTP) yang sulit diverifikasi pengguna, serta proses penarikan dana yang sering tertunda.'
                        : 'Opaque black-box servers with unverified payout logic and arbitrary withdrawal delays leave users without cryptographic proof of fairness.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-emerald-300 leading-snug">
                        {isId ? 'Solusi BaseRocky: Verifikasi Provably Fair SHA-256' : 'BaseRocky Solution: Verifiable Provably Fair Engine'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Setiap putaran diproses dengan kombinasi hash Server Seed + Client Nonce. Siapa pun dapat memverifikasi keadilan hasil putaran secara matematis dan mandiri.'
                        : 'Every spin outcome is deterministically computed via Server Seed and Client Nonce hashes, allowing players to independently verify fairness.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Architecture & QRIS */}
            {activeSection === 'architecture' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Cpu className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 3 · Arsitektur Sistem' : 'Section 3 · Architecture'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Arsitektur Smart Wallet & Gateway QRIS' : 'Smart Wallet & QRIS Gateway Architecture'}
                  </h1>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#09101d] border border-[#1d2a42] space-y-3.5">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{isId ? 'Alur Enkripsi Klien AES-256-GCM' : 'Client-Side AES-256-GCM Vault Flow'}</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-[#00f0ff] font-bold block">1. User PIN</span>
                      <span className="text-[11px] text-slate-400 block">PBKDF2 Key Derivation</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-emerald-400 font-bold block">2. AES-256</span>
                      <span className="text-[11px] text-slate-400 block">Authenticated GCM</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-purple-400 font-bold block">3. Local Vault</span>
                      <span className="text-[11px] text-slate-400 block">Client Isolation</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-amber-400 font-bold block">4. Drive Sync</span>
                      <span className="text-[11px] text-slate-400 block">Encrypted Backup</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1626] border border-emerald-500/25 space-y-3">
                  <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{isId ? 'Alur Gateway QRIS Otomatis' : 'Automated QRIS Gateway Sequence'}</span>
                  </h3>
                  <div className="space-y-2.5 text-xs sm:text-[13px] text-slate-300">
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0 text-xs mt-0.5">
                        1
                      </span>
                      <span className="leading-relaxed">
                        {isId
                          ? 'Pengguna membuat order on-ramp IDR dan sistem menghasilkan QRIS dinamis terverifikasi checksum.'
                          : 'User initiates an IDR on-ramp order and the system generates a checksum-verified dynamic QRIS.'}
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0 text-xs mt-0.5">
                        2
                      </span>
                      <span className="leading-relaxed">
                        {isId
                          ? 'Pengguna memindai QRIS lewat BCA Mobile, GoPay, Dana, ShopeePay, atau OVO menuju rekening penyelesaian.'
                          : 'User scans the QRIS using any mobile banking app or e-wallet to complete instant IDR settlement.'}
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0 text-xs mt-0.5">
                        3
                      </span>
                      <span className="leading-relaxed">
                        {isId
                          ? 'Sistem memverifikasi pembayaran masuk dan otomatis mengkreditkan saldo token ke dompet pengguna.'
                          : 'Settlement listener verifies the payment and automatically credits the token balance to the wallet.'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 4: GameFi Gates of Rocky */}
            {activeSection === 'gamefi' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 4 · GameFi Arcade' : 'Section 4 · GameFi Arcade'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    Gates of Rocky · Provably Fair 10.000x
                  </h1>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-xs sm:text-sm font-bold text-amber-300">
                      {isId ? 'Mekanisme Putaran & Runtuhan (Tumble)' : 'Tumbling Reels & Scatter Pays'}
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Format 6 Kolom x 5 Baris tanpa payline tetap. Kemenangan dihitung saat minimal 8 simbol identik muncul di posisi mana pun, lalu simbol pemenang pecah untuk memberi peluang kombo beruntun.'
                        : '6 Columns x 5 Rows Scatter-Pays grid. Any 8+ matching symbols anywhere trigger payouts, shatter cleanly, and cascade down for chained combos.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-xs sm:text-sm font-bold text-amber-300">
                      {isId ? 'Bola Pengganda Petir (2x – 500x)' : 'Lightning Multiplier Orbs (2x – 500x)'}
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Maskot Rocky memicu sambaran petir yang menghadirkan bola pengganda. Seluruh nilai pengganda dijumlahkan dan dikalikan ke total kemenangan hingga batas maksimum 10.000x.'
                        : 'Rocky triggers lightning multipliers up to 500x per orb. All active multipliers sum together and multiply total tumble wins up to 10,000x.'}
                    </p>
                  </div>
                </div>

                {/* Live Interactive SHA-256 Verifier */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#091220] border border-cyan-500/35 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-white">
                        {isId ? 'Simulator Verifikasi SHA-256' : 'Live SHA-256 Verifier'}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-emerald-400">
                      SHA-256 Live
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Server Seed
                      </label>
                      <input
                        type="text"
                        value={simServerSeed}
                        onChange={e => setSimServerSeed(e.target.value)}
                        className="w-full bg-[#111928] border border-[#202f4a] rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:border-cyan-400 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Client Nonce
                      </label>
                      <input
                        type="text"
                        value={simClientNonce}
                        onChange={e => setSimClientNonce(e.target.value)}
                        className="w-full bg-[#111928] border border-[#202f4a] rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:border-cyan-400 outline-none"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#060b14] border border-[#18243a] text-[11px] font-mono space-y-1">
                    <span className="text-slate-400 block">
                      {isId ? 'Hasil Hash Entropi SHA-256:' : 'Computed SHA-256 Digest:'}
                    </span>
                    <span className="text-[#00f0ff] font-bold break-all block tabular-nums">
                      {simResultHash}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Section 5: Tokenomics */}
            {activeSection === 'tokenomics' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Coins className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 5 · Tokenomik' : 'Section 5 · Tokenomics'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Tokenomik & Utilitas $BROCK' : '$BROCK Tokenomics & Utility'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 font-mono tabular-nums">
                    {isId
                      ? 'Pasokan Maks: 100.000.000.000 BROCK · Base L2'
                      : 'Max Supply: 100,000,000,000 BROCK · Base L2'}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Pasokan Maks' : 'Max Supply'}
                    </span>
                    <span className="text-sm font-black text-white font-mono tabular-nums">
                      {isId ? '100 Miliar' : '100 Billion'}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Porsi Presale' : 'Presale Share'}
                    </span>
                    <span className="text-sm font-black text-[#00f0ff] font-mono tabular-nums">30% (30B)</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Likuiditas DEX' : 'DEX Liquidity'}
                    </span>
                    <span className="text-sm font-black text-emerald-400 font-mono tabular-nums">
                      25% ({isId ? 'Terkunci' : 'Locked'})
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Auto-Burn Slot' : 'Slot Auto-Burn'}
                    </span>
                    <span className="text-sm font-black text-rose-400 font-mono tabular-nums">
                      2.0% / Spin
                    </span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#09101d] border border-[#1d2a42] space-y-3.5">
                  <h4 className="text-xs sm:text-sm font-bold text-white">
                    {isId ? 'Distribusi Alokasi Pasokan' : 'Token Supply Allocation'}
                  </h4>

                  <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-[#162136]">
                    <div className="bg-[#00f0ff] h-full" style={{ width: '30%' }} title="Presale (30%)" />
                    <div className="bg-emerald-400 h-full" style={{ width: '25%' }} title="DEX Liquidity (25%)" />
                    <div className="bg-amber-400 h-full" style={{ width: '20%' }} title="GameFi & Staking (20%)" />
                    <div className="bg-purple-400 h-full" style={{ width: '15%' }} title="Community & Drops (15%)" />
                    <div className="bg-rose-400 h-full" style={{ width: '10%' }} title="Team Vesting (10%)" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#00f0ff] shrink-0" />
                        <span className="truncate">{isId ? 'Presale Publik' : 'Public Presale'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">30% · 30B</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
                        <span className="truncate">{isId ? 'Likuiditas Terkunci' : 'Locked Liquidity'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">25% · 25B</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                        <span className="truncate">{isId ? 'GameFi & Staking' : 'GameFi & Staking'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">20% · 20B</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shrink-0" />
                        <span className="truncate">{isId ? 'Komunitas & Referral' : 'Community Drops'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">15% · 15B</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828] sm:col-span-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0" />
                        <span className="truncate">{isId ? 'Tim Inti (Vesting 24 Bulan)' : 'Core Team (24-Month Vesting)'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">10% · 10B</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0e1626] border border-amber-500/25 space-y-1.5">
                  <h4 className="text-xs sm:text-sm font-bold text-amber-300 flex items-center gap-2">
                    <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{isId ? 'Mekanisme Deflasioner & Real Yield' : 'Deflationary Burn & Real Yield'}</span>
                  </h4>
                  <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                    {isId
                      ? 'Sebesar 2% dari aktivitas taruhan dibakar ke alamat mati (dead address). Selain itu, 60% biaya swap DEX dan 20% rebate perdagangan futures dialokasikan kepada staker $BROCK sebagai dividen mingguan.'
                      : '2% of arcade wagering volume is burned to dead addresses, while 60% of DEX swap fees and 20% of perpetual trading rebates flow directly to $BROCK stakers.'}
                  </p>
                </div>
              </div>
            )}

            {/* Section 6: DeFi & Futures */}
            {activeSection === 'defi' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 6 · DeFi & Perps' : 'Section 6 · DeFi Suite'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Infrastruktur DeFi & Perpetual Futures' : 'DeFi Infrastructure & Perpetual Futures'}
                  </h1>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#00f0ff] shrink-0" />
                      <span>Smart Swap Router (Base L2)</span>
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Membandingkan pool likuiditas Aerodrome Finance, Uniswap V3, dan SushiSwap secara otomatis untuk mengeksekusi pertukaran dengan harga terbaik dan slippage minimum.'
                        : 'Multi-pool DEX router scanning Aerodrome, Uniswap V3, and SushiSwap on Base L2 to deliver optimal execution with minimal slippage.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{isId ? 'Perpetual Futures hingga 100x' : 'Perpetual Futures (Up to 100x)'}</span>
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Perdagangan derivatif terdesentralisasi dengan leverage 2x hingga 100x, batas likuidasi transparan, TP/SL otomatis, dan perhitungan PnL real-time.'
                        : 'Decentralized perpetual contracts supporting 2x to 100x leverage on major pairs and listed tokens with transparent liquidation thresholds and real-time PnL.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 7: Security */}
            {activeSection === 'security' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 7 · Keamanan & Audit' : 'Section 7 · Security & Audit'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Arsitektur Keamanan & Standar Kriptografi' : 'Security Standards & Cryptographic Integrity'}
                  </h1>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <h4 className="text-sm font-bold text-emerald-400">1. Zero Server Key Storage</h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Kunci privat dan frasa pemulihan tidak pernah dikirim atau disimpan di server. Seluruh penandatanganan transaksi berjalan murni di perangkat klien.'
                        : 'Private keys and recovery phrases never leave your device. All cryptographic signing runs strictly on the client.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <h4 className="text-sm font-bold text-cyan-400">2. OpenZeppelin Standards</h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Kontrak token $BROCK mengadopsi standar OpenZeppelin ERC20, ERC20Burnable, dan Ownable2Step untuk keamanan kepemilikan kontrak.'
                        : 'Smart contracts adopt audited OpenZeppelin primitives with 2-step ownership transfers and verified bytecode.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <h4 className="text-sm font-bold text-amber-400">3. Provably Fair SHA-256 Transparency</h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Hasil putaran GameFi dapat diverifikasi mandiri oleh pengguna menggunakan algoritma hash SHA-256 terbuka tanpa ketergantungan pihak ketiga.'
                        : 'GameFi RNG outcomes remain deterministic and independently verifiable via open SHA-256 hash proofs.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 8: Roadmap */}
            {activeSection === 'roadmap' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 8 · Peta Jalan' : 'Section 8 · Roadmap'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Peta Jalan Strategis Ekosistem' : 'Strategic Ecosystem Roadmap'}
                  </h1>
                </div>

                <div className="space-y-3 text-xs sm:text-[13px]">
                  <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald-400">
                        {isId ? 'Fase 1: Genesis & Fondasi (Q1 – Q2 2026)' : 'Phase 1: Genesis & Foundation (Q1 – Q2 2026)'}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-300">
                        {isId ? 'Selesai' : 'Completed'}
                      </span>
                    </div>
                    <ul className="text-slate-300 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Peluncuran BaseRocky Web3 Smart Wallet di Base L2.' : 'Launch of BaseRocky Web3 Smart Wallet on Base L2.'}</li>
                      <li>{isId ? 'Kontrak $BROCK resmi & Gateway QRIS otomatis.' : 'Official $BROCK smart contract & automated QRIS Gateway.'}</li>
                      <li>{isId ? 'Game arcade Gates of Rocky dengan verifikasi SHA-256.' : 'Gates of Rocky arcade powered by SHA-256 Provably Fair.'}</li>
                      <li>{isId ? 'Cadangan brankas Google Drive terenkripsi AES-256.' : 'AES-256 Google Drive encrypted vault backup integration.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#00f0ff]/8 border border-[#00f0ff]/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#00f0ff]">
                        {isId ? 'Fase 2: Likuiditas & Presale (Q3 2026)' : 'Phase 2: Liquidity & Presale (Q3 2026)'}
                      </span>
                      <span className="text-[11px] font-semibold text-[#00f0ff]">
                        {isId ? 'Sedang Berjalan' : 'In Progress'}
                      </span>
                    </div>
                    <ul className="text-slate-300 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Presale Publik $BROCK resmi di jaringan Base.' : 'Official $BROCK Public Presale on Base Network.'}</li>
                      <li>{isId ? 'Penguncian likuiditas di Aerodrome & Uniswap V3.' : 'Liquidity locking on Aerodrome Finance & Uniswap V3.'}</li>
                      <li>{isId ? 'Peluncuran pool staking bagi hasil kasino & perps.' : 'Revenue-sharing staking pools for casino & perps.'}</li>
                      <li>{isId ? 'Listing di CoinGecko & CoinMarketCap.' : 'Listing on CoinGecko & CoinMarketCap.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#111928] border border-[#202e48] space-y-2">
                    <span className="font-bold text-amber-400 block">
                      {isId ? 'Fase 3: Aplikasi Mobile & GameFi 2.0 (Q4 2026)' : 'Phase 3: Mobile App & GameFi 2.0 (Q4 2026)'}
                    </span>
                    <ul className="text-slate-400 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Rilis aplikasi Android APK & distribusi PWA global.' : 'Android APK & global PWA store release.'}</li>
                      <li>{isId ? 'Turnamen GameFi multiplayer & jackpot harian.' : 'Multiplayer GameFi tournaments & daily jackpots.'}</li>
                      <li>{isId ? 'Peluncuran kartu debit virtual BaseRocky Card.' : 'BaseRocky Virtual Debit Card launch.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#111928] border border-[#202e48] space-y-2">
                    <span className="font-bold text-purple-400 block">
                      {isId ? 'Fase 4: Tata Kelola DAO & CEX Global (2027)' : 'Phase 4: DAO Governance & Global CEX (2027)'}
                    </span>
                    <ul className="text-slate-400 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Peluncuran BaseRocky DAO untuk voting komunitas.' : 'BaseRocky DAO launch for community governance voting.'}</li>
                      <li>{isId ? 'Ekspansi bridge lintas rantai Solana & Ethereum L1.' : 'Cross-chain bridge expansion to Solana & Ethereum L1.'}</li>
                      <li>{isId ? 'Listing di bursa CEX Tier-1 global.' : 'Global Tier-1 CEX exchange listings.'}</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Section 9: Disclaimer */}
            {activeSection === 'disclaimer' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 9 · Pemberitahuan Hukum' : 'Section 9 · Legal Notice'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Pemberitahuan Hukum & Penafian' : 'Legal Disclaimer & Regulatory Notice'}
                  </h1>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0e1626] border border-[#1e2a42] text-xs sm:text-[13px] text-slate-300 space-y-3 leading-relaxed">
                  <p>
                    {isId
                      ? 'Dokumen Whitepaper ini disusun hanya untuk tujuan informasi umum dan konseptual tentang proyek BaseRocky ($BROCK). Dokumen ini bukan merupakan penawaran sekuritas, prospektus investasi, maupun nasihat keuangan dalam yurisdiksi mana pun.'
                      : 'This Whitepaper is intended strictly for general informational purposes. It does not constitute an offer of securities, an investment prospectus, or financial advice in any jurisdiction.'}
                  </p>
                  <p>
                    {isId
                      ? 'Aset kripto melibatkan risiko volatilitas tinggi. Pengguna diimbau melakukan riset mandiri (DYOR) dan mematuhi regulasi yang berlaku di wilayah hukum masing-masing sebelum berpartisipasi.'
                      : 'Crypto assets carry inherent market risks. Users are strongly advised to perform independent due diligence (DYOR) and comply with local regulations before participating in the ecosystem.'}
                  </p>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Footer Info Bar */}
        <footer className="px-4 py-2.5 border-t border-[#1e293b] bg-[#060a12] flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[11px] font-mono text-slate-400 shrink-0">
          <span className="text-center sm:text-left">
            BaseRocky Ecosystem · All Rights Reserved &copy; 2026
          </span>
          <div className="flex items-center gap-3 flex-wrap justify-center">
            <a
              href="https://basescan.org"
              target="_blank"
              rel="noreferrer"
              onClick={() => NativeBridge.hapticFeedback('light')}
              className="hover:text-[#00f0ff] transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>BaseScan</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleCopyContract}
              className="text-[#00f0ff] hover:underline cursor-pointer tabular-nums"
            >
              {copiedContract
                ? isId
                  ? 'Kontrak Disalin!'
                  : 'Contract Copied!'
                : 'BROCK: 0x8888...1900'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
