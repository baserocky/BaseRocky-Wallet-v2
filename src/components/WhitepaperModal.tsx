import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Download,
  Share2,
  Copy,
  Check,
  Globe,
  Layers,
  ShieldCheck,
  Flame,
  Coins,
  TrendingUp,
  Cpu,
  Sparkles,
  Award,
  ChevronRight,
  ExternalLink,
  Printer,
  Search,
  Zap,
  Lock,
  ArrowRight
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
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveSection(defaultSection);
    }
  }, [isOpen, defaultSection]);

  // Interactive Provably Fair Simulator State
  const [simServerSeed, setSimServerSeed] = useState('rocky_provably_fair_entropy_2026');
  const [simClientNonce, setSimClientNonce] = useState('nonce_user_888');
  const [simResultHash, setSimResultHash] = useState('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');

  const contractAddress = '0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900';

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

  // Sections navigation list
  const sections = [
    { id: 'summary', titleId: 'Ringkasan Eksekutif', titleEn: 'Executive Summary', icon: Sparkles },
    { id: 'problem', titleId: 'Masalah & Solusi', titleEn: 'Problem & Solution', icon: Layers },
    { id: 'architecture', titleId: 'Arsitektur & QRIS', titleEn: 'Architecture & QRIS', icon: Cpu },
    { id: 'gamefi', titleId: 'Gates of Rocky (GameFi)', titleEn: 'Gates of Rocky (GameFi)', icon: Zap },
    { id: 'tokenomics', titleId: 'Tokenomik $BROCK', titleEn: 'Tokenomics ($BROCK)', icon: Coins },
    { id: 'defi', titleId: 'Fitur DeFi & Perps', titleEn: 'DeFi Suite & Perps', icon: TrendingUp },
    { id: 'security', titleId: 'Keamanan & Audit', titleEn: 'Security & Audits', icon: ShieldCheck },
    { id: 'roadmap', titleId: 'Peta Jalan (Roadmap)', titleEn: 'Strategic Roadmap', icon: Award },
    { id: 'disclaimer', titleId: 'Pemberitahuan Hukum', titleEn: 'Legal Notice', icon: Lock }
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-5xl h-[92vh] max-h-[880px] bg-[#070d17] border border-[#1e293b] rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-200">
        
        {/* Header Bar */}
        <div className="p-3.5 sm:p-4 border-b border-[#1e293b] bg-gradient-to-r from-[#0b1324] via-[#0d1628] to-[#0b1324] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <BaseRockyLogo size={36} showGlow={true} />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-black tracking-tight text-white font-sans flex items-center">
                  Base<span className="text-[#00f0ff]">Rocky</span>
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-mono font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                  WHITEPAPER v2.0
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono hidden sm:block">
                Base L2 Network • ERC-20 Official Architecture
              </span>
            </div>
          </div>

          {/* Action buttons: Lang toggle, copy contract, print, close */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Language Switcher */}
            <div className="flex items-center bg-[#131d31] p-1 rounded-xl border border-[#23314d] text-xs font-bold">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setLang('id');
                }}
                className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                  lang === 'id' ? 'bg-[#00f0ff] text-black shadow-sm font-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🇮🇩</span>
                <span className="text-[11px]">ID</span>
              </button>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setLang('en');
                }}
                className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                  lang === 'en' ? 'bg-[#00f0ff] text-black shadow-sm font-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🇬🇧</span>
                <span className="text-[11px]">EN</span>
              </button>
            </div>

            {/* Copy Contract */}
            <button
              onClick={handleCopyContract}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-[#131d31] hover:bg-[#1a2842] border border-[#23314d] text-slate-300 hover:text-white rounded-xl text-xs font-mono transition-all cursor-pointer"
              title={lang === 'id' ? 'Salin Kontrak Token' : 'Copy Token Contract'}
            >
              {copiedContract ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#00f0ff]" />}
              <span>{copiedContract ? (lang === 'id' ? 'Disalin!' : 'Copied!') : '0x8888...1900'}</span>
            </button>

            {/* Print / Download Button */}
            <button
              onClick={handlePrintOrDownload}
              className="p-2 bg-[#131d31] hover:bg-[#1a2842] border border-[#23314d] text-slate-300 hover:text-white rounded-xl transition-all cursor-pointer"
              title={lang === 'id' ? 'Cetak atau Simpan PDF' : 'Print or Save PDF'}
            >
              <Printer className="w-4 h-4 text-[#00f0ff]" />
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-2 bg-[#131d31] hover:bg-rose-500/20 hover:text-rose-400 border border-[#23314d] text-slate-400 rounded-xl transition-all cursor-pointer"
              title={lang === 'id' ? 'Tutup' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body: Left Navigation Sidebar & Main Reader */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Left Sidebar Menu */}
          <aside className="w-64 border-r border-[#1e293b] bg-[#060a12] p-3 hidden lg:flex flex-col justify-between shrink-0 overflow-y-auto">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider px-2 py-1 block">
                {lang === 'id' ? 'BAGIAN DOKUMEN' : 'DOCUMENT SECTIONS'}
              </span>

              {sections.map(s => {
                const Icon = s.icon;
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setActiveSection(s.id);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-left ${
                      isActive
                        ? 'bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30 shadow-sm'
                        : 'text-slate-400 hover:bg-[#101726] hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#00f0ff]' : 'text-slate-500'}`} />
                    <span className="truncate">{lang === 'id' ? s.titleId : s.titleEn}</span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Official Links */}
            <div className="p-2.5 rounded-2xl bg-[#0b101c] border border-[#1a2538] space-y-2 mt-4 text-[10px] font-mono">
              <div className="flex items-center justify-between text-slate-400">
                <span>{lang === 'id' ? 'Jaringan' : 'Network'}</span>
                <span className="text-white font-bold">Base L2 (Coinbase)</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{lang === 'id' ? 'Pasokan Maks' : 'Max Supply'}</span>
                <span className="text-amber-400 font-bold">100B BROCK</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{lang === 'id' ? 'RTP Slot' : 'Slot RTP'}</span>
                <span className="text-emerald-400 font-bold">{lang === 'id' ? '96.50% Tersertifikasi' : '96.50% Certified'}</span>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-8 bg-[#070d17] leading-relaxed">
            
            {/* Mobile Horizontal Section Pills */}
            <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar border-b border-[#1e293b]">
              {sections.map(s => {
                const isActive = activeSection === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setActiveSection(s.id);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#00f0ff] text-black font-black shadow'
                        : 'bg-[#101726] text-slate-400 hover:text-white border border-[#1e293b]'
                    }`}
                  >
                    {lang === 'id' ? s.titleId : s.titleEn}
                  </button>
                );
              })}
            </div>

            {/* Section 1: Executive Summary */}
            {activeSection === 'summary' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 1 • PENDAHULUAN' : 'SECTION 1 • OVERVIEW'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Ringkasan Eksekutif & Visi' : 'Executive Summary & Vision'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
                    BaseRocky ($BROCK) — The Web3 Super-App & Provably Fair GameFi on Base Network
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-[10px] font-mono font-bold text-[#00f0ff] uppercase">01. Smart Wallet</span>
                    <h3 className="text-sm font-black text-white">Non-Custodial Multi-Chain</h3>
                    <p className="text-xs text-slate-400 leading-normal">
                      {lang === 'id'
                        ? 'Enkripsi klien AES-256-GCM dengan cadangan brankas terintegrasi langsung ke Google Drive pribadi.'
                        : 'Client-side AES-256-GCM encryption with seamless private Google Drive cloud vault backups.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase">02. Fiat On-Ramp</span>
                    <h3 className="text-sm font-black text-white">
                      {lang === 'id' ? 'Gateway QRIS Otomatis' : 'Automated QRIS Gateway'}
                    </h3>
                    <p className="text-xs text-slate-400 leading-normal">
                      {lang === 'id'
                        ? 'Deposit dan penarikan Rupiah (IDR) instan dari m-banking dan e-wallet Indonesia tanpa perantara CEX.'
                        : 'Instant Indonesian Rupiah (IDR) deposits and payouts via QRIS from any Indonesian bank/e-wallet.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-[10px] font-mono font-bold text-amber-400 uppercase">03. GameFi Arcade</span>
                    <h3 className="text-sm font-black text-white">Gates of Rocky 10.000x</h3>
                    <p className="text-xs text-slate-400 leading-normal">
                      {lang === 'id'
                        ? 'Mesin slot provably fair SHA-256 bergaya Pragmatic Play dengan dukungan saldo riil IDR dan kripto.'
                        : 'Pragmatic-style provably fair SHA-256 tumbling slot supporting real IDR & multi-token crypto wagering.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed pt-2">
                  <p>
                    {lang === 'id'
                      ? 'BaseRocky adalah platform terpadu yang memadukan keamanan dompet kripto non-kustodian, kemudahan akses pembayaran fiat lokal (QRIS), dan hiburan GameFi arcade yang terbukti adil secara matematis (Provably Fair) di jaringan Layer-2 Base oleh Coinbase.'
                      : 'BaseRocky is an integrated ecosystem combining non-custodial crypto wallet security, instant local fiat payments (QRIS), and mathematically provable GameFi entertainment on the Coinbase-incubated Base L2.'}
                  </p>
                  <p>
                    {lang === 'id'
                      ? 'Didukung oleh token ekosistem $BROCK, proyek ini memperkenalkan model pendapatan berkelanjutan (Real Yield) di mana biaya swap dan keunggulan kasino didistribusikan kembali kepada pemegang token melalui pembakaran deflasioner 2% dan imbalan staking komunitas.'
                      : 'Powered by the native $BROCK token, the ecosystem introduces sustainable Real Yield mechanics where DEX fees and gaming margins are returned to holders through a 2% deflationary auto-burn and community staking pool dividends.'}
                  </p>
                </div>
              </div>
            )}

            {/* Section 2: Problem & Solution */}
            {activeSection === 'problem' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <Layers className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 2 • MASALAH & SOLUSI' : 'SECTION 2 • PROBLEM & SOLUTION'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Tantangan Industri & Terobosan BaseRocky' : 'Industry Problems & The BaseRocky Breakthrough'}
                  </h1>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1">
                    <span className="text-xs font-black text-rose-400 uppercase tracking-wider">
                      {lang === 'id' ? '❌ Masalah 1: Hambatan Fiat On-Ramp yang Rumit' : '❌ Problem 1: Friction-Heavy Fiat On-Ramps'}
                    </span>
                    <p className="text-xs text-slate-300">
                      {lang === 'id'
                        ? 'Pengguna harus mendaftar ke exchange terpusat (CEX), melewati KYC berhari-hari, membayar biaya penarikan on-chain yang mahal, dan menunggu konfirmasi lama.'
                        : 'Users must register on centralized exchanges, undergo days of KYC, pay exorbitant withdrawal fees, and endure slow settlement just to fund their Web3 wallets.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                    <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                      {lang === 'id' ? '✅ Solusi BaseRocky: QRIS Gateway Instan' : '✅ BaseRocky Solution: Instant QRIS Gateway'}
                    </span>
                    <p className="text-xs text-slate-300">
                      {lang === 'id'
                        ? 'Cukup scan QRIS dari BCA, Mandiri, GoPay, OVO, Dana, atau mobile banking apa pun. Saldo token langsung masuk ke dompet dalam hitungan detik secara otomatis.'
                        : 'Simply scan the QRIS from any Indonesian bank or e-wallet. Token balances are instantly credited directly to the user wallet on Base L2.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1 mt-4">
                    <span className="text-xs font-black text-rose-400 uppercase tracking-wider">
                      {lang === 'id' ? '❌ Masalah 2: Kasino Daring Konvensional Manipulatif' : '❌ Problem 2: Rigged Traditional Online Casinos'}
                    </span>
                    <p className="text-xs text-slate-300">
                      {lang === 'id'
                        ? 'Algoritma server tertutup (Black Box) tanpa transparansi, persentase RTP yang dapat dimanipulasi sewaktu-waktu oleh operator, dan penarikan yang sering ditahan.'
                        : 'Opaque black-box servers, hidden RTP alterations by operators, and arbitrary withdrawal freezing.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                    <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                      {lang === 'id' ? '✅ Solusi BaseRocky: Provably Fair SHA-256 Terverifikasi' : '✅ BaseRocky Solution: Verifiable Provably Fair Engine'}
                    </span>
                    <p className="text-xs text-slate-300">
                      {lang === 'id'
                        ? 'Setiap putaran diproses dengan kombinasi hash Server Seed + Client Nonce. Siapa pun dapat memverifikasi keadilan hasil putaran secara matematis dan mandiri.'
                        : 'Every spin is cryptographically computed via Server Seed + Client Nonce. Any player can audit and verify the true randomness on-chain.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Architecture & QRIS */}
            {activeSection === 'architecture' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 3 • ARSITEKTUR SISTEM' : 'SECTION 3 • ARCHITECTURE'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Arsitektur Smart Wallet & Gateway QRIS' : 'Smart Wallet & QRIS Gateway Architecture'}
                  </h1>
                </div>

                <div className="p-4 rounded-2xl bg-[#09101d] border border-[#1d2a42] space-y-3">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>{lang === 'id' ? 'Alur Enkripsi Klien AES-256-GCM' : 'Client-Side AES-256-GCM Vault Flow'}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-center text-xs font-mono pt-1">
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42]">
                      <span className="text-[#00f0ff] font-bold block">1. User PIN</span>
                      <span className="text-[10px] text-slate-400">Argon2 / PBKDF2 Key Derivation</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42]">
                      <span className="text-emerald-400 font-bold block">2. AES-256</span>
                      <span className="text-[10px] text-slate-400">Authenticated Cipher GCM</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42]">
                      <span className="text-purple-400 font-bold block">3. Local Secure</span>
                      <span className="text-[10px] text-slate-400">Client Memory Isolation</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42]">
                      <span className="text-amber-400 font-bold block">4. Drive Sync</span>
                      <span className="text-[10px] text-slate-400">Encrypted Google Vault</span>
                    </div>
                  </div>
                </div>

                {/* QRIS Flow Visualizer */}
                <div className="p-4 rounded-2xl bg-[#0b1626] border border-emerald-500/30 space-y-3">
                  <h3 className="text-sm font-black text-emerald-400 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400" />
                    <span>{lang === 'id' ? 'Diagram Alur Gateway QRIS Otomatis' : 'Automated QRIS Gateway Sequence'}</span>
                  </h3>
                  <div className="space-y-2 text-xs font-mono text-slate-300">
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0">1</span>
                      <span>
                        {lang === 'id'
                          ? 'User membuat order on-ramp IDR (misal Rp 100.000) > Sistem menghasilkan QRIS dinamis ber-checksum.'
                          : 'User creates an IDR on-ramp order (e.g., Rp 100,000) > System generates a checksum-verified dynamic QRIS.'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0">2</span>
                      <span>
                        {lang === 'id'
                          ? 'Pengguna scan via BCA Mobile / GoPay / Dana / ShopeePay / OVO > Mutasi masuk ke rekening treasury merchant.'
                          : 'User scans via any m-banking or e-wallet > Payment settles directly into the merchant treasury.'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0">3</span>
                      <span>
                        {lang === 'id'
                          ? 'Smart Listener mendeteksi pembayaran > Otomatis mengkreditkan saldo token ke dompet tanpa jeda.'
                          : 'Smart Listener verifies settlement > Token balance is automatically credited to the wallet instantly.'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 4: GameFi Gates of Rocky */}
            {activeSection === 'gamefi' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <Zap className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 4 • GAMEFI ARCADE' : 'SECTION 4 • GAMEFI ARCADE'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Gates of Rocky • Provably Fair 10.000x Max Win
                  </h1>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-xs font-black text-amber-300 uppercase tracking-wider">
                      {lang === 'id' ? 'Mekanisme Putaran & Pecahan (Tumble)' : 'Tumbling Reels & Scatter Pays'}
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {lang === 'id'
                        ? 'Format 6 Kolom x 5 Baris tanpa batasan payline tetap. Pembayaran diberikan jika minimal 8 simbol identik muncul di posisi mana pun. Simbol pemenang pecah dan jatuh memberi peluang kombo tanpa batas.'
                        : '6 Columns x 5 Rows grid with Scatter-Pays. Winning combinations (8+ matching symbols anywhere) explode with 3D shatter effects and cascade downwards.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-xs font-black text-amber-300 uppercase tracking-wider">
                      {lang === 'id' ? 'Petir Multiplier Orb (2x s/d 500x)' : 'Divine Multiplier Orbs (Up to 500x)'}
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {lang === 'id'
                        ? 'Rocky Mascot menembakkan petir yang memunculkan bola pengganda bersayap. Seluruh nilai pengali dijumlahkan dan dikalikan dengan total kemenangan putaran, hingga 10.000x Max Win!'
                        : 'Rocky hero mascot strikes lightning bolts unleashing winged divine orbs. All multiplier values accumulate and multiply final spin winnings up to 10,000x.'}
                    </p>
                  </div>
                </div>

                {/* Interactive Provably Fair Simulator */}
                <div className="p-4.5 rounded-3xl bg-gradient-to-br from-[#0b1626] via-[#091220] to-[#060c17] border border-cyan-500/40 space-y-3 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs font-black text-white uppercase tracking-wider">
                        {lang === 'id' ? 'Simulator Interaktif Verifikasi Provably Fair' : 'Interactive Provably Fair Verifier'}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      SHA-256 LIVE
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Server Seed (Hidden on smart contract):</label>
                      <input
                        type="text"
                        value={simServerSeed}
                        onChange={e => setSimServerSeed(e.target.value)}
                        className="w-full bg-[#111928] border border-[#202f4a] rounded-xl px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:border-cyan-400 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">Client Nonce (User seed input):</label>
                      <input
                        type="text"
                        value={simClientNonce}
                        onChange={e => setSimClientNonce(e.target.value)}
                        className="w-full bg-[#111928] border border-[#202f4a] rounded-xl px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:border-cyan-400 outline-none"
                      />
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#060b14] border border-[#18243a] text-[10px] font-mono space-y-1">
                    <span className="text-slate-400 block">Computed Hash Entropy Result:</span>
                    <span className="text-[#00f0ff] font-bold break-all block">
                      {simResultHash}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Section 5: Tokenomics */}
            {activeSection === 'tokenomics' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <Coins className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 5 • TOKENOMIK' : 'SECTION 5 • TOKENOMICS'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Tokenomik & Utilitas $BROCK' : '$BROCK Tokenomics & Utility'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
                    {lang === 'id'
                      ? 'Total Pasokan Maksimal: 100.000.000.000 BROCK • Kontrak Base L2'
                      : 'Max Total Supply: 100,000,000,000 BROCK • Base L2 Contract'}
                  </p>
                </div>

                {/* Token Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-mono">
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[10px] text-slate-400 block uppercase">{lang === 'id' ? 'Pasokan Maks' : 'Max Supply'}</span>
                    <span className="text-sm font-black text-white">{lang === 'id' ? '100 Miliar' : '100 Billion'}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[10px] text-slate-400 block uppercase">{lang === 'id' ? 'Porsi Presale' : 'Presale Share'}</span>
                    <span className="text-sm font-black text-[#00f0ff]">30% (30B)</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[10px] text-slate-400 block uppercase">{lang === 'id' ? 'Likuiditas DEX' : 'DEX Liquidity'}</span>
                    <span className="text-sm font-black text-emerald-400">25% ({lang === 'id' ? 'Terkunci' : 'Locked'})</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[10px] text-slate-400 block uppercase">{lang === 'id' ? 'Auto-Burn Slot' : 'Slot Auto-Burn'}</span>
                    <span className="text-sm font-black text-rose-400">{lang === 'id' ? '2.0% Per Taruhan' : '2.0% Per Bet'}</span>
                  </div>
                </div>

                {/* Allocation Visualizer */}
                <div className="p-4 rounded-2xl bg-[#09101d] border border-[#1d2a42] space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-white font-mono">
                    {lang === 'id' ? 'Distribusi Alokasi Pasokan' : 'Token Supply Allocation'}
                  </h4>

                  {/* Multi-segment progress bar */}
                  <div className="w-full h-4 rounded-full overflow-hidden flex bg-[#162136]">
                    <div className="bg-[#00f0ff] h-full" style={{ width: '30%' }} title="Presale (30%)" />
                    <div className="bg-emerald-400 h-full" style={{ width: '25%' }} title="DEX Liquidity (25%)" />
                    <div className="bg-amber-400 h-full" style={{ width: '20%' }} title="GameFi & Staking (20%)" />
                    <div className="bg-purple-400 h-full" style={{ width: '15%' }} title="Community & Drops (15%)" />
                    <div className="bg-rose-400 h-full" style={{ width: '10%' }} title="Team Vesting (10%)" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono pt-2">
                    <div className="flex items-center justify-between p-2 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#00f0ff]" />
                        <span>{lang === 'id' ? 'Presale Publik' : 'Public Presale'}</span>
                      </div>
                      <span className="font-bold text-white">30% (30,000,000,000)</span>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                        <span>{lang === 'id' ? 'Likuiditas Terkunci (DEX)' : 'Locked Liquidity (DEX)'}</span>
                      </div>
                      <span className="font-bold text-white">25% (25,000,000,000)</span>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        <span>{lang === 'id' ? 'Imbalan GameFi & Staking' : 'GameFi & Staking Rewards'}</span>
                      </div>
                      <span className="font-bold text-white">20% (20,000,000,000)</span>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-purple-400" />
                        <span>{lang === 'id' ? 'Komunitas & Referral Drops' : 'Community & Referral Drops'}</span>
                      </div>
                      <span className="font-bold text-white">15% (15,000,000,000)</span>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-xl bg-[#101828] sm:col-span-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                        <span>{lang === 'id' ? 'Tim Inti (Vesting 24 Bulan)' : 'Core Team (24-Month Vesting)'}</span>
                      </div>
                      <span className="font-bold text-white">10% (10,000,000,000)</span>
                    </div>
                  </div>
                </div>

                {/* Deflation & Revenue Share */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-emerald-500/10 border border-amber-500/30 space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 font-mono flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-rose-400" />
                    <span>{lang === 'id' ? 'Mekanisme Deflasioner & Pembagian Hasil Nyata' : 'Deflationary Burn & Real Yield'}</span>
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'id'
                      ? 'Setiap taruhan di slot Gates of Rocky membakar 2% dari jumlah taruhan ke dead address. Selain itu, 60% komisi swap dan 20% biaya futures didistribusikan langsung kepada staker $BROCK sebagai dividen mingguan.'
                      : '2% of all wagers are automatically burned directly to dead addresses. Furthermore, 60% of DEX swap fees and 20% of perpetual futures trading rebates are streamed directly to $BROCK stakers.'}
                  </p>
                </div>
              </div>
            )}

            {/* Section 6: DeFi & Futures */}
            {activeSection === 'defi' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 6 • DEFI & PERPS' : 'SECTION 6 • DEFI SUITE'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Infrastruktur DeFi & Perpetual Futures' : 'DeFi Infrastructure & Perpetual Futures'}
                  </h1>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-[#00f0ff]" />
                      <span>Smart Swap Router (Base L2)</span>
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {lang === 'id'
                        ? 'Membandingkan pool likuiditas Aerodrome Finance, Uniswap V3, dan SushiSwap secara otomatis untuk mengeksekusi pertukaran dengan harga terbaik dan slippage minimum.'
                        : 'Intelligent multi-pool router scanning Aerodrome, Uniswap V3, and SushiSwap on Base L2 to deliver lowest slippage and maximum capital efficiency.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span>Perpetual Futures (Leverage hingga 100x)</span>
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {lang === 'id'
                        ? 'Kontrak perdagangan derivatif terdesentralisasi dengan leverage 2x hingga 100x, proteksi likuidasi transparan, dan perhitungan PnL real-time.'
                        : 'Decentralized perpetual trading engine supporting 2x to 100x leverage on BTC, ETH, SOL, and BROCK with transparent liquidation formulas.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 7: Security */}
            {activeSection === 'security' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 7 • KEAMANAN & AUDIT' : 'SECTION 7 • SECURITY & AUDIT'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Arsitektur Keamanan & Standar Kriptografi' : 'Security Standards & Cryptographic Integrity'}
                  </h1>
                </div>

                <div className="space-y-3 text-xs sm:text-sm text-slate-300">
                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <span className="text-xs font-bold text-emerald-400">1. Zero Server Key Storage</span>
                    <p className="text-xs text-slate-400">
                      {lang === 'id'
                        ? 'Kunci privat, mnemonic, dan seed frase tidak pernah dikirimkan atau disimpan di server mana pun. Seluruh operasi penandatanganan transaksi berjalan murni di peramban klien.'
                        : 'Private keys and recovery seeds never touch remote servers. All cryptographic signatures occur client-side.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <span className="text-xs font-bold text-cyan-400">2. OpenZeppelin Battle-Tested Standards</span>
                    <p className="text-xs text-slate-400">
                      {lang === 'id'
                        ? 'Kontrak token $BROCK mengadopsi standar OpenZeppelin ERC20, ERC20Burnable, dan Ownable2Step untuk mencegah pengambilalihan hak administrator tanpa sengaja.'
                        : 'Smart contracts leverage battle-tested OpenZeppelin primitives with 2-step ownership transfers and verified bytecode.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <span className="text-xs font-bold text-amber-400">3. Provably Fair RNG Transparency</span>
                    <p className="text-xs text-slate-400">
                      {lang === 'id'
                        ? 'Hasil putaran arcade GameFi dapat diverifikasi mandiri oleh siapa saja menggunakan algoritma hash SHA-256 terbuka tanpa ketergantungan pada pihak ketiga.'
                        : 'GameFi RNG entropy is strictly deterministic and verifiable post-spin via open SHA-256 hash proofs.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 8: Roadmap */}
            {activeSection === 'roadmap' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#00f0ff] uppercase tracking-wider mb-1">
                    <Award className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 8 • PETA JALAN' : 'SECTION 8 • ROADMAP'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Peta Jalan Strategis Ekosistem' : 'Strategic Ecosystem Roadmap'}
                  </h1>
                </div>

                <div className="space-y-3 font-mono text-xs">
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-400">
                        {lang === 'id' ? 'FASE 1: Genesis & Fondasi (Q1 - Q2 2026)' : 'PHASE 1: Genesis & Foundation (Q1 - Q2 2026)'}
                      </span>
                      <span className="text-[10px] bg-emerald-500 text-black px-2 py-0.5 rounded font-black">
                        {lang === 'id' ? 'SELESAI' : 'COMPLETED'}
                      </span>
                    </div>
                    <ul className="text-slate-300 space-y-1 list-disc list-inside">
                      <li>{lang === 'id' ? 'Peluncuran BaseRocky Web3 Smart Wallet di Base L2.' : 'Launch of BaseRocky Web3 Smart Wallet on Base L2.'}</li>
                      <li>{lang === 'id' ? 'Smart contract $BROCK resmi & Gateway QRIS otomatis.' : 'Official $BROCK smart contract & automated QRIS Gateway.'}</li>
                      <li>{lang === 'id' ? 'Game arcade "Gates of Rocky" dengan mesin Provably Fair SHA-256.' : '"Gates of Rocky" arcade game powered by Provably Fair SHA-256 engine.'}</li>
                      <li>{lang === 'id' ? 'Integrasi cadangan brankas Google Drive AES-256.' : 'AES-256 Google Drive encrypted vault backup integration.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#00f0ff]">
                        {lang === 'id' ? 'FASE 2: Likuiditas & Presale (Q3 2026)' : 'PHASE 2: Liquidity & Presale (Q3 2026)'}
                      </span>
                      <span className="text-[10px] bg-[#00f0ff] text-black px-2 py-0.5 rounded font-black">
                        {lang === 'id' ? 'BERJALAN' : 'IN PROGRESS'}
                      </span>
                    </div>
                    <ul className="text-slate-300 space-y-1 list-disc list-inside">
                      <li>{lang === 'id' ? 'Presale Publik $BROCK resmi di Base Network.' : 'Official $BROCK Public Presale on Base Network.'}</li>
                      <li>{lang === 'id' ? 'Penguncian likuiditas di Aerodrome Finance & Uniswap V3.' : 'Liquidity locking on Aerodrome Finance & Uniswap V3.'}</li>
                      <li>{lang === 'id' ? 'Peluncuran modul staking bagi hasil kasino & perps.' : 'Launch of casino & perps revenue-sharing staking pools.'}</li>
                      <li>{lang === 'id' ? 'Listing di CoinGecko & CoinMarketCap.' : 'Listing on CoinGecko & CoinMarketCap.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#111928] border border-[#202e48] space-y-1.5">
                    <span className="font-bold text-amber-400">
                      {lang === 'id' ? 'FASE 3: Aplikasi Mobile & GameFi 2.0 (Q4 2026)' : 'PHASE 3: Mobile App & GameFi 2.0 (Q4 2026)'}
                    </span>
                    <ul className="text-slate-400 space-y-1 list-disc list-inside">
                      <li>{lang === 'id' ? 'Peluncuran aplikasi Android APK & iOS PWA store.' : 'Android APK & iOS PWA store application release.'}</li>
                      <li>{lang === 'id' ? 'Turnamen slot PvP multiplayer & jackpot harian.' : 'Multiplayer PvP slot tournaments & daily jackpots.'}</li>
                      <li>{lang === 'id' ? 'Kartu debit virtual BaseRocky Card.' : 'BaseRocky Virtual Debit Card launch.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#111928] border border-[#202e48] space-y-1.5">
                    <span className="font-bold text-purple-400">
                      {lang === 'id' ? 'FASE 4: Tata Kelola DAO & Global CEX (2027)' : 'PHASE 4: DAO Governance & Global CEX (2027)'}
                    </span>
                    <ul className="text-slate-400 space-y-1 list-disc list-inside">
                      <li>{lang === 'id' ? 'Peluncuran BaseRocky DAO untuk voting proposal komunitas.' : 'BaseRocky DAO launch for community governance voting.'}</li>
                      <li>{lang === 'id' ? 'Ekspansi jembatan multi-chain ke Solana & Ethereum L1.' : 'Multi-chain bridge expansion to Solana & Ethereum L1.'}</li>
                      <li>{lang === 'id' ? 'Listing di bursa CEX Tier-1 global.' : 'Global Tier-1 CEX exchange listings.'}</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Section 9: Disclaimer */}
            {activeSection === 'disclaimer' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4">
                  <div className="flex items-center gap-2 text-xs font-mono text-rose-400 uppercase tracking-wider mb-1">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{lang === 'id' ? 'BAGIAN 9 • PEMBERITAHUAN HUKUM' : 'SECTION 9 • LEGAL DISCLAIMER'}</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    {lang === 'id' ? 'Pemberitahuan Hukum & Penafian' : 'Legal Disclaimer & Regulatory Notice'}
                  </h1>
                </div>

                <div className="p-4 rounded-2xl bg-[#0e1626] border border-[#1e2a42] text-xs text-slate-400 space-y-3 leading-relaxed">
                  <p>
                    {lang === 'id'
                      ? 'Dokumen Whitepaper ini disusun hanya untuk tujuan informasi umum dan konseptual tentang proyek BaseRocky ($BROCK). Dokumen ini bukan merupakan penawaran sekuritas, prospektus investasi, maupun nasihat keuangan dalam yurisdiksi mana pun.'
                      : 'This Whitepaper is intended strictly for general informational purposes. It does not constitute an offer of securities, an investment prospectus, or financial advice in any jurisdiction.'}
                  </p>
                  <p>
                    {lang === 'id'
                      ? 'Aset kripto melibatkan risiko volatilitas tinggi. Pengguna diimbau melakukan riset mandiri (DYOR) dan mematuhi regulasi perpajakan yang berlaku di wilayah hukum masing-masing sebelum berpartisipasi.'
                      : 'Crypto assets carry inherent market risks. Users are strongly advised to perform independent due diligence (DYOR) and comply with local regulations before participating in the ecosystem.'}
                  </p>
                </div>
              </div>
            )}

          </main>
        </div>

        {/* Footer info bar */}
        <div className="p-3 border-t border-[#1e293b] bg-[#060a12] flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] font-mono text-slate-400 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>BaseRocky Ecosystem • All Rights Reserved &copy; 2026</span>
          </div>
          <div className="flex items-center gap-3">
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
            <button
              onClick={handleCopyContract}
              className="text-[#00f0ff] hover:underline cursor-pointer"
            >
              {copiedContract ? (lang === 'id' ? 'Kontrak Disalin!' : 'Contract Copied!') : 'BROCK Contract: 0x8888...1900'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
