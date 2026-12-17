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
  CheckCircle2,
  Bot,
  Landmark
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
  const presaleContractAddress = '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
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
    { id: 'architecture', titleId: 'Arsitektur', titleEn: 'Architecture', fullId: 'Arsitektur Multi-Chain', fullEn: 'Multi-Chain Architecture', icon: Cpu },
    { id: 'gamefi', titleId: 'Rocky Originals', titleEn: 'Rocky Originals', fullId: 'Rocky Originals (GameFi)', fullEn: 'Rocky Originals (GameFi)', icon: Zap },
    { id: 'tokenomics', titleId: 'Tokenomik', titleEn: 'Tokenomics', fullId: 'Tokenomik $BROCK', fullEn: 'Tokenomics ($BROCK)', icon: Coins },
    { id: 'defi', titleId: 'Futures & DeFi', titleEn: 'Futures & DeFi', fullId: 'Futures, Bot & DeFi', fullEn: 'Futures, Bots & DeFi', icon: TrendingUp },
    { id: 'security', titleId: 'Keamanan', titleEn: 'Security', fullId: 'Keamanan & Audit', fullEn: 'Security & Audits', icon: ShieldCheck },
    { id: 'roadmap', titleId: 'Peta Jalan', titleEn: 'Roadmap', fullId: 'Peta Jalan', fullEn: 'Strategic Roadmap', icon: Award },
    { id: 'disclaimer', titleId: 'Hukum', titleEn: 'Legal', fullId: 'Pemberitahuan Hukum', fullEn: 'Legal Notice', icon: Lock }
  ];

  const gameTitles = [
    { name: 'Limbo', maxWin: isId ? '1.000.000×' : '1,000,000×', descId: 'Target pengali instan bebas atur dengan verifikasi hash terbuka.', descEn: 'Instant customizable target multiplier with open hash proof.' },
    { name: 'Chicken Crossing', maxWin: isId ? '123.450×' : '123,450×', descId: 'Laju kelipatan progresif tiap langkah dengan cash-out fleksibel.', descEn: 'Progressive step-by-step multiplier trail with anytime cash-out.' },
    { name: 'Le Rocky (6×5 Slot)', maxWin: isId ? '15.000×' : '15,000×', descId: 'Slot petualangan memancing Cluster-Pays 6×5 dengan fitur Rainbow Hook & pengali hingga 15.000×.', descEn: '6×5 fishing Cluster-Pays adventure slot featuring Rainbow Hook & multipliers up to 15,000×.' },
    { name: 'Plinko', maxWin: '1.000×', descId: 'Papan pin probabilitas berjenjang dengan profil risiko Low, Medium, High.', descEn: 'Multi-row probability peg board with Low, Medium, and High risk modes.' },
    { name: 'Keno', maxWin: '1.000×', descId: 'Pilih 1–10 angka dari matriks 1–40 dengan undian instan SHA-256.', descEn: 'Pick 1–10 tiles on a 1–40 matrix with instant SHA-256 draws.' },
    { name: 'Pulse Index', maxWin: '500×', descId: 'Prediksi arah indeks pergerakan cepat dengan penyelesaian otomatis.', descEn: 'High-frequency directional index prediction with automated settlement.' }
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
                <span className="text-xs text-slate-400 font-medium whitespace-nowrap hidden sm:inline">
                  · Whitepaper v2.1
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate sm:hidden">
                Whitepaper v2.1 · Base L2 & Multi-Chain
              </p>
              <p className="text-[11px] text-slate-400 hidden sm:block truncate">
                Base L2 & Multi-Chain Super-App · Updated December 2026 (v6.4)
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
              title={isId ? 'Salin Kontrak Token $BROCK' : 'Copy $BROCK Token Contract'}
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

        {/* Mobile Sticky Section Bar */}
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
                <span>{isId ? 'Jaringan Utama' : 'Primary Chain'}</span>
                <span className="text-white font-semibold">Base + 8 Chains</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'Pasokan Maks' : 'Max Supply'}</span>
                <span className="text-amber-400 font-semibold font-mono tabular-nums">1B BROCK</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>{isId ? 'Versi Dokumen' : 'Edition'}</span>
                <span className="text-emerald-400 font-semibold font-mono tabular-nums">v2.1 · Dec 2026</span>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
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
                    {isId ? 'Ringkasan Eksekutif & Ekosistem BaseRocky' : 'Executive Summary & BaseRocky Ecosystem'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isId
                      ? 'BaseRocky ($BROCK) — Terminal Web3 Multi-Chain, Futures 100×, Gateway QRIS & P2P Rekber, serta GameFi Provably Fair.'
                      : 'BaseRocky ($BROCK) — Multi-Chain Web3 Terminal, 100× Perpetual Futures, QRIS & P2P Escrow, and Provably Fair GameFi.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-xs font-semibold text-[#00f0ff] block">01. Multi-Chain Smart Wallet</span>
                    <h3 className="text-sm font-bold text-white">Base, Ethereum, Solana & EVM</h3>
                    <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">
                      {isId
                        ? 'Dompet non-kustodial untuk Base Mainnet, Ethereum, Solana, BSC, Arbitrum, Polygon, Optimism, dan Avalanche dengan enkripsi AES-256-GCM serta cadangan terenkripsi Google Drive.'
                        : 'Non-custodial wallet spanning Base, Ethereum, Solana, BSC, Arbitrum, Polygon, Optimism, and Avalanche with local AES-256-GCM encryption and Google Drive Cloud Vault.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-xs font-semibold text-emerald-400 block">02. Fiat, QRIS & P2P Escrow</span>
                    <h3 className="text-sm font-bold text-white">
                      {isId ? 'Gateway QRIS & Pasar P2P Rekber' : 'Instant QRIS & P2P Rekber Marketplace'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">
                      {isId
                        ? 'Deposit dan jual-beli Rupiah (IDR) melalui QRIS maupun marketplace P2P berbasis rekening bersama (Rekber) dengan transfer bank dan e-wallet langsung.'
                        : 'Seamless IDR and fiat on/off-ramps via dynamic QRIS and an escrow-protected P2P marketplace supporting bank transfers and e-wallets.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-xs font-semibold text-purple-400 block">03. Futures, Bots & Stocks</span>
                    <h3 className="text-sm font-bold text-white">
                      {isId ? 'Perpetual 100× & Order Book On-Chain' : '100× Perpetuals & On-Chain Order Books'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">
                      {isId
                        ? 'Trading Futures hingga 100× membaca order book & transaksi sungguhan lintas DEX/CEX, grafik hingga 5 detik, Smart AI TP/SL, Trading Bot, Saham Tokenized, Pinjaman Kripto, dan Brankas Bunga 3–8% APY.'
                        : 'Up to 100× perpetual trading powered by real cross-chain DEX/CEX order books, 5s sub-minute charts, Smart AI TP/SL, automated Trading Bots, Tokenized Stocks, Crypto Loans, and 3–8% Yield Vaults.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0d1527] border border-[#1e2b45] space-y-1.5">
                    <span className="text-xs font-semibold text-amber-400 block">04. Rocky Originals GameFi</span>
                    <h3 className="text-sm font-bold text-white">
                      {isId ? '6 Gim Provably Fair SHA-256' : '6 Provably Fair SHA-256 Arcade Titles'}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-400 leading-relaxed">
                      {isId
                        ? 'Limbo (1.000.000×), Chicken Crossing (123.450×), Le Rocky (15.000×), Plinko, Keno, dan Pulse Index dengan dukungan saldo IDR, USDT, EUR, ETH, serta $BROCK.'
                        : 'Limbo (1,000,000×), Chicken Crossing (123,450×), Le Rocky (15,000×), Plinko, Keno, and Pulse Index supporting IDR, USDT, EUR, ETH, and $BROCK.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                  <p>
                    {isId
                      ? 'BaseRocky menyatukan seluruh kebutuhan Web3 dalam satu antarmuka PWA dan APK Android yang ringan: manajemen aset lintas jaringan, perdagangan spot & derivatif berkecepatan tinggi, gerbang fiat lokal, serta hiburan GameFi transparan tanpa penguasaan kunci privat oleh pihak ketiga.'
                      : 'BaseRocky unifies multi-chain asset custody, high-speed spot and perpetual trading, local fiat payment rails, and verifiable GameFi inside a single fast PWA and Android APK without centralized key custody.'}
                  </p>
                  <p>
                    {isId
                      ? 'Token utilitas $BROCK (total pasokan tetap 1.000.000.000 BROCK di Base Mainnet) berperan sebagai aset agunan pinjaman, potongan biaya transaksi, mata uang ekosistem GameFi, dan instrumen bagi hasil protokol.'
                      : 'The native $BROCK utility token (fixed 1,000,000,000 supply on Base Mainnet) powers fee rebates, collateralized loans, GameFi wagering, deflationary burns, and ecosystem staking rewards.'}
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
                    {isId ? 'Tantangan Industri & Solusi BaseRocky' : 'Industry Challenges & The BaseRocky Solution'}
                  </h1>
                </div>

                <div className="space-y-4">
                  <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-rose-300 leading-snug">
                        {isId ? 'Masalah 1: Akses Fiat & Likuiditas Awal yang Rumit' : 'Problem 1: Friction-Heavy Fiat On-Ramps'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Pengguna baru harus berpindah-pindah bursa terpusat (CEX), menunggu verifikasi lambat, dan membayar biaya transfer jaringan yang mahal sebelum bisa menggunakan DeFi maupun menukar token.'
                        : 'New users must jump across centralized exchanges, endure slow settlement, and pay repeated withdrawal fees before accessing DeFi or on-chain liquidity.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-emerald-300 leading-snug">
                        {isId ? 'Solusi: QRIS Instan & P2P Rekber Terintegrasi' : 'Solution: Integrated Instant QRIS & P2P Escrow'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Pengguna dapat mengisi maupun mencairkan saldo lewat QRIS dan pasar P2P dengan pengamanan rekening bersama (Rekber) serta ruang obrolan langsung di dalam dompet.'
                        : 'Users fund or cash out directly via dynamic QRIS and a built-in escrow-backed P2P marketplace with live order chat inside the wallet.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-rose-300 leading-snug">
                        {isId ? 'Masalah 2: Data Pasar & Order Book Token Baru Sering Palsu' : 'Problem 2: Fragmented Charts & Artificial Order Books'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Banyak aplikasi dompet menampilkan angka grafik atau buku pesanan fiktif untuk token non-CEX, membuat trader kesulitan membaca likuiditas order kecil maupun besar secara nyata.'
                        : 'Many trading interfaces display synthetic charts or fake depth on newer DEX tokens, hiding true micro and whale liquidity across chains.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-emerald-300 leading-snug">
                        {isId ? 'Solusi: Agregasi Order Book On-Chain & CEX Sungguhan' : 'Solution: Real Multi-Chain On-Chain & CEX Order Feeds'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'BaseRocky membaca transaksi dan likuiditas sungguhan dari Binance, DexScreener, Jupiter, Birdeye, dan RPC lintas jaringan sehingga baik order kecil maupun besar terbaca akurat di Order Book, Latest Trades, dan grafik hingga timeframe 5 detik.'
                        : 'BaseRocky indexes real depth and fills from Binance, DexScreener, Jupiter, Birdeye, and live chain RPCs so both small retail and large whale orders appear accurately across the Order Book, Latest Trades, and 5s charts.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-rose-300 leading-snug">
                        {isId ? 'Masalah 3: Platform GameFi Tertutup Tanpa Bukti Keadilan' : 'Problem 3: Opaque Black-Box GameFi Platforms'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Sistem hiburan terpusat menyembunyikan algoritma hasil putaran di balik server tertutup tanpa verifikasi matematis.'
                        : 'Centralized gaming sites hide payout calculations behind closed servers with no cryptographic proof.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <h3 className="text-sm font-bold text-emerald-300 leading-snug">
                        {isId ? 'Solusi: Mesin Provably Fair SHA-256 Terbuka' : 'Solution: Open SHA-256 Provably Fair Engine'}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pl-6">
                      {isId
                        ? 'Keenam gim Rocky Originals menghitung setiap hasil menggunakan kombinasi Server Seed dan Client Nonce SHA-256 yang dapat diaudit ulang oleh pengguna kapan saja.'
                        : 'All six Rocky Originals titles compute outcomes deterministically using SHA-256 Server Seed + Client Nonce hashes auditable anytime.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Architecture */}
            {activeSection === 'architecture' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Cpu className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 3 · Arsitektur Multi-Chain' : 'Section 3 · Multi-Chain Architecture'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Arsitektur Dompet, Data On-Chain & Gateway QRIS' : 'Wallet, On-Chain Feed & QRIS Architecture'}
                  </h1>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#09101d] border border-[#1d2a42] space-y-3.5">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{isId ? 'Alur Brankas Non-Kustodial AES-256-GCM' : 'Client-Side AES-256-GCM Vault Flow'}</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-[#00f0ff] font-bold block">1. BIP-39 / Ed25519</span>
                      <span className="text-[11px] text-slate-400 block">EVM + Solana Keys</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-emerald-400 font-bold block">2. AES-256-GCM</span>
                      <span className="text-[11px] text-slate-400 block">PBKDF2 PIN Cipher</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-purple-400 font-bold block">3. Client Signing</span>
                      <span className="text-[11px] text-slate-400 block">Zero Server Keys</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#11192a] border border-[#1f2c42] space-y-1">
                      <span className="text-amber-400 font-bold block">4. Drive Cloud Vault</span>
                      <span className="text-[11px] text-slate-400 block">Encrypted Backup</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1626] border border-[#1d2a42] space-y-3">
                  <h3 className="text-sm font-bold text-white">
                    {isId ? 'Dukungan Jaringan Aktif' : 'Supported Blockchain Networks'}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                    {isId
                      ? 'Base Mainnet (Chain ID 8453), Ethereum Mainnet, Solana Mainnet-Beta, BNB Smart Chain, Arbitrum One, Polygon PoS, OP Mainnet, Avalanche C-Chain, serta Base Sepolia Testnet dan manajemen token kustom ERC-20 / SPL.'
                      : 'Base Mainnet (Chain ID 8453), Ethereum Mainnet, Solana Mainnet-Beta, BNB Smart Chain, Arbitrum One, Polygon PoS, OP Mainnet, Avalanche C-Chain, plus Base Sepolia and custom ERC-20 / SPL token discovery.'}
                  </p>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0b1626] border border-emerald-500/25 space-y-3">
                  <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{isId ? 'Alur Gateway QRIS & P2P Rekber' : 'QRIS Gateway & P2P Rekber Sequence'}</span>
                  </h3>
                  <div className="space-y-2.5 text-xs sm:text-[13px] text-slate-300">
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0 text-xs mt-0.5">
                        1
                      </span>
                      <span className="leading-relaxed">
                        {isId
                          ? 'Pengguna membuat order top-up QRIS atau memilih iklan beli/jual di pasar P2P (BCA, Mandiri, BRI, DANA, GoPay, OVO).'
                          : 'User generates a dynamic QRIS invoice or opens an escrow-protected P2P order via supported local banks and e-wallets.'}
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0 text-xs mt-0.5">
                        2
                      </span>
                      <span className="leading-relaxed">
                        {isId
                          ? 'Escrow Rekber mengunci aset kripto selama transaksi berlangsung dan menyediakan ruang chat langsung serta verifikasi bukti transfer.'
                          : 'Escrow locks the digital asset during settlement while providing real-time order chat and transfer confirmation.'}
                      </span>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-[#101c30]">
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-black font-black flex items-center justify-center shrink-0 text-xs mt-0.5">
                        3
                      </span>
                      <span className="leading-relaxed">
                        {isId
                          ? 'Setelah terkonfirmasi, aset dilepas otomatis ke dompet pengguna dan siap dipakai untuk Swap, Futures, maupun GameFi.'
                          : 'Upon verification, funds settle automatically into the user wallet ready for Swaps, Perpetual Futures, or Arcade play.'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 4: Rocky Originals GameFi */}
            {activeSection === 'gamefi' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 4 · Zona Game Rocky Originals' : 'Section 4 · Rocky Originals GameFi'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? '6 Gim Provably Fair Multi-Mata Uang' : '6 Provably Fair Multi-Currency Games'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {isId
                      ? 'Mendukung taruhan saldo nyata IDR, USDT, EUR, ETH, $BROCK, serta mode Demo dengan catatan riwayat dan verifikasi SHA-256.'
                      : 'Supports live IDR, USDT, EUR, ETH, $BROCK, and Demo balances with persistent receipts and SHA-256 verification.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {gameTitles.map(game => (
                    <div key={game.name} className="p-4 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-white">{game.name}</h4>
                        <span className="text-xs font-mono font-bold text-amber-300 tabular-nums shrink-0">
                          Max {game.maxWin}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {isId ? game.descId : game.descEn}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Live Interactive SHA-256 Verifier */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#091220] border border-cyan-500/35 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-white">
                        {isId ? 'Simulator Verifikasi SHA-256 Langsung' : 'Live SHA-256 Verifier'}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-emerald-400">
                      Web Crypto SHA-256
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
                    <span>{isId ? 'Bagian 5 · Tokenomik $BROCK' : 'Section 5 · $BROCK Tokenomics'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Tokenomik & Utilitas $BROCK (Base L2)' : '$BROCK Tokenomics & Utility (Base L2)'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 font-mono tabular-nums break-all">
                    {isId
                      ? `Total Pasokan Tetap: 1.000.000.000 BROCK · Kontrak: ${contractAddress}`
                      : `Fixed Supply: 1,000,000,000 BROCK · Contract: ${contractAddress}`}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Total Pasokan' : 'Total Supply'}
                    </span>
                    <span className="text-sm font-black text-white font-mono tabular-nums">
                      {isId ? '1 Miliar' : '1 Billion'}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Porsi Presale' : 'Presale Share'}
                    </span>
                    <span className="text-sm font-black text-[#00f0ff] font-mono tabular-nums">30% (300M)</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Likuiditas DEX' : 'DEX Liquidity'}
                    </span>
                    <span className="text-sm font-black text-emerald-400 font-mono tabular-nums">
                      25% (250M)
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#0e1626] border border-[#1e2a42]">
                    <span className="text-[11px] text-slate-400 block mb-0.5">
                      {isId ? 'Auto-Burn GameFi' : 'GameFi Auto-Burn'}
                    </span>
                    <span className="text-sm font-black text-rose-400 font-mono tabular-nums">
                      2.0% / Play
                    </span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#09101d] border border-[#1d2a42] space-y-3.5">
                  <h4 className="text-xs sm:text-sm font-bold text-white">
                    {isId ? 'Distribusi Alokasi Pasokan (1.000.000.000 BROCK)' : 'Token Supply Allocation (1,000,000,000 BROCK)'}
                  </h4>

                  <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-[#162136]">
                    <div className="bg-[#00f0ff] h-full" style={{ width: '30%' }} title="Presale (30%)" />
                    <div className="bg-emerald-400 h-full" style={{ width: '25%' }} title="DEX Liquidity (25%)" />
                    <div className="bg-amber-400 h-full" style={{ width: '20%' }} title="GameFi & Staking (20%)" />
                    <div className="bg-purple-400 h-full" style={{ width: '15%' }} title="Community & Airdrop (15%)" />
                    <div className="bg-rose-400 h-full" style={{ width: '10%' }} title="Team & Treasury (10%)" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#00f0ff] shrink-0" />
                        <span className="truncate">{isId ? 'Presale & Launchpad' : 'Public Presale'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">30% · 300M</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
                        <span className="truncate">{isId ? 'Likuiditas Terkunci' : 'Locked Liquidity'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">25% · 250M</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                        <span className="truncate">{isId ? 'GameFi & Staking' : 'GameFi & Staking'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">20% · 200M</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shrink-0" />
                        <span className="truncate">{isId ? 'Airdrop & Referral' : 'Community & Airdrops'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">15% · 150M</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101828] sm:col-span-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0" />
                        <span className="truncate">{isId ? 'Tim Inti & Treasury (Vesting 24 Bulan)' : 'Core Team & Treasury (24-Month Vesting)'}</span>
                      </div>
                      <span className="font-bold text-white font-mono tabular-nums shrink-0">10% · 100M</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0e1626] border border-amber-500/25 space-y-1.5">
                  <h4 className="text-xs sm:text-sm font-bold text-amber-300 flex items-center gap-2">
                    <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{isId ? 'Utilitas Token, Agunan & Real Yield' : 'Utility, Collateral & Real Yield'}</span>
                  </h4>
                  <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                    {isId
                      ? '$BROCK digunakan untuk potongan biaya Swap, jaminan Pinjaman Kripto, imbalan staking, serta pembakaran deflasioner 2% pada aktivitas GameFi. Kontrak presale resmi berada di '
                      : '$BROCK powers Swap fee discounts, Crypto Loan collateral, staking dividends, and a 2% deflationary burn across GameFi activity. Official presale contract: '}
                    <span className="font-mono text-[#00f0ff] break-all">{presaleContractAddress}</span>.
                  </p>
                </div>
              </div>
            )}

            {/* Section 6: Futures, Bots & DeFi */}
            {activeSection === 'defi' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="border-b border-[#1e293b] pb-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00f0ff]">
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                    <span>{isId ? 'Bagian 6 · Futures, Bot & DeFi' : 'Section 6 · Futures, Bots & DeFi'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Perpetual Futures 100×, Bot AI & Suite DeFi' : '100× Perpetual Futures, Bots & DeFi Suite'}
                  </h1>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{isId ? 'Perpetual Futures 2×–100×' : 'Perpetual Futures (2× – 100×)'}</span>
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Pasar global untuk koin utama dan token terdaftar lintas rantai. Menampilkan Order Book & Latest Trades on-chain riil, grafik 5d/5m/15m/1j, margin terisolasi persisten, serta Smart AI TP/SL.'
                        : 'Global markets across major pairs and cross-chain listed tokens featuring real on-chain Order Books & Latest Trades, 5s/5m/15m/1h charts, persistent isolated margin, and Smart AI TP/SL.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#00f0ff] shrink-0" />
                      <span>{isId ? 'Smart Swap & Liquidity Pool' : 'Smart Swap & Liquidity Pools'}</span>
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Agregasi likuiditas di Base, Ethereum, BSC, dan Solana (Aerodrome, Uniswap V3, Jupiter, Raydium) untuk eksekusi swap dengan perlindungan slippage dan pemantauan kontrak otomatis.'
                        : 'Cross-chain swap routing across Aerodrome, Uniswap V3, Jupiter, and Raydium with slippage protection and automated contract inspection.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Bot className="w-4 h-4 text-purple-400 shrink-0" />
                      <span>{isId ? 'Radar Alpha & Trading Bot Otomatis' : 'Alpha Signal Radar & Trading Bots'}</span>
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Radar sinyal FOMO real-time, Memecoin Sniper on-chain, dan Bot Market Maker otomatis yang terhubung langsung dengan grafik harga live.'
                        : 'Real-time FOMO Alpha radar, on-chain Memecoin Sniper, and automated Chart Market Maker bots synced directly with live charts.'}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-[#23314d] space-y-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{isId ? 'Saham Tokenized, Pinjaman & Earn Vault' : 'Tokenized Stocks, Loans & Yield Vaults'}</span>
                    </h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Akses pasar saham tokenized, brankas bunga Earn 3–8% APY tanpa penguncian kaku, serta Pinjaman Kripto dengan agunan BTC, ETH, BNB, SOL, dan $BROCK.'
                        : 'Access tokenized equities, flexible 3–8% APY Earn vaults, and instant Crypto Loans collateralized by BTC, ETH, BNB, SOL, and $BROCK.'}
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
                    <span>{isId ? 'Bagian 7 · Keamanan & Integritas' : 'Section 7 · Security & Integrity'}</span>
                  </div>
                  <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight leading-snug [text-wrap:balance] break-words">
                    {isId ? 'Arsitektur Keamanan & Perlindungan Pengguna' : 'Security Architecture & Cryptographic Protection'}
                  </h1>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <h4 className="text-sm font-bold text-emerald-400">1. Zero Server Key Retention</h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Kunci privat dan frasa pemulihan 12/24 kata terenkripsi secara lokal menggunakan AES-256-GCM. Penandatanganan transaksi EVM dan Solana selalu dilakukan di sisi klien.'
                        : 'Private keys and 12/24-word recovery phrases are encrypted locally via AES-256-GCM. All EVM and Solana signatures happen purely client-side.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <h4 className="text-sm font-bold text-cyan-400">2. Encrypted Google Drive Cloud Vault</h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Pengguna dapat mencadangkan brankas terenkripsi ke akun Google Drive pribadi melalui OAuth resmi tanpa pernah mengekspos kunci mentah ke server BaseRocky.'
                        : 'Users can back up encrypted vaults to their personal Google Drive via official OAuth without exposing plaintext keys to external servers.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <h4 className="text-sm font-bold text-amber-400">3. OpenZeppelin & Provably Fair Verification</h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Kontrak $BROCK mengikuti standar ERC-20 OpenZeppelin dengan verifikasi on-chain di BaseScan, sementara seluruh permainan Rocky Originals dilengkapi verifikasi hash SHA-256 mandiri.'
                        : 'The $BROCK contract follows audited OpenZeppelin ERC-20 primitives verifiable on BaseScan, paired with independent SHA-256 verification across all arcade titles.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0c1322] border border-[#1e2b44] space-y-1.5">
                    <h4 className="text-sm font-bold text-purple-400">4. Global State Persistence & Server Guardrails</h4>
                    <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                      {isId
                        ? 'Daftar pasar Futures global, P2P Rekber, dan kontrol admin dilindungi otentikasi sesi server serta aturan akses Firestore berbasis kepemilikan dan peran.'
                        : 'Global Futures listings, P2P escrow records, and admin controls are protected by server-side session authentication and strict Firestore access rules.'}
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
                    {isId ? 'Peta Jalan Ekosistem BaseRocky' : 'BaseRocky Ecosystem Roadmap'}
                  </h1>
                </div>

                <div className="space-y-3 text-xs sm:text-[13px]">
                  <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald-400">
                        {isId ? 'Fase 1: Genesis & Dompet Multi-Chain (Q1 – Q2 2026)' : 'Phase 1: Genesis & Multi-Chain Wallet (Q1 – Q2 2026)'}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-300">
                        {isId ? 'Selesai' : 'Completed'}
                      </span>
                    </div>
                    <ul className="text-slate-300 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Peluncuran dompet non-kustodial untuk Base, Ethereum, Solana, BSC, Arbitrum, Polygon, Optimism & Avalanche.' : 'Launch of non-custodial wallet across Base, Ethereum, Solana, BSC, Arbitrum, Polygon, Optimism & Avalanche.'}</li>
                      <li>{isId ? 'Implementasi kontrak $BROCK (1 Miliar pasokan) & Gateway QRIS otomatis.' : 'Deployment of $BROCK contract (1B supply) & automated QRIS Gateway.'}</li>
                      <li>{isId ? 'Cadangan brankas terenkripsi AES-256-GCM ke Google Drive.' : 'AES-256-GCM encrypted Google Drive Cloud Vault backups.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald-400">
                        {isId ? 'Fase 2: Ekosistem Trading & GameFi v6.4 (Q3 – Q4 2026)' : 'Phase 2: Trading Suite & GameFi v6.4 (Q3 – Q4 2026)'}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-300">
                        {isId ? 'Aktif & Berjalan' : 'Live Now'}
                      </span>
                    </div>
                    <ul className="text-slate-300 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Futures Perpetual 100× global dengan Order Book on-chain riil, grafik 5d–1j & Smart AI TP/SL.' : 'Global 100× Perpetual Futures with real on-chain Order Books, 5s–1h charts & Smart AI TP/SL.'}</li>
                      <li>{isId ? '6 gim Rocky Originals (Limbo, Chicken, Le Rocky, Plinko, Keno, Pulse) & dukungan ID/EN penuh.' : '6 Rocky Originals titles (Limbo, Chicken, Le Rocky, Plinko, Keno, Pulse) & full ID/EN sync.'}</li>
                      <li>{isId ? 'Pasar P2P Rekber Escrow, Saham Tokenized, Pinjaman Kripto, Bot Trading & rilis PWA/APK Android.' : 'P2P Rekber Escrow, Tokenized Stocks, Crypto Loans, Trading Bots & PWA/Android APK.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#00f0ff]/8 border border-[#00f0ff]/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#00f0ff]">
                        {isId ? 'Fase 3: Penyelesaian Presale & Ekspansi Likuiditas (Q1 2027)' : 'Phase 3: Presale Settlement & Liquidity Expansion (Q1 2027)'}
                      </span>
                      <span className="text-[11px] font-semibold text-[#00f0ff]">
                        {isId ? 'Tahap Berikutnya' : 'Up Next'}
                      </span>
                    </div>
                    <ul className="text-slate-300 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Finalisasi kampanye Presale $BROCK & klaim airdrop komunitas.' : 'Finalization of $BROCK Presale campaign & community airdrop distribution.'}</li>
                      <li>{isId ? 'Penguncian likuiditas LP di Aerodrome Finance & Uniswap V3.' : 'LP liquidity locking on Aerodrome Finance & Uniswap V3.'}</li>
                      <li>{isId ? 'Pelacakan penuh di CoinGecko, CoinMarketCap & pool staking bagi hasil.' : 'CoinGecko/CoinMarketCap tracking & revenue-sharing staking pools.'}</li>
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#111928] border border-[#202e48] space-y-2">
                    <span className="font-bold text-purple-400 block">
                      {isId ? 'Fase 4: Kartu Virtual, DAO & CEX Global (Q2 – Q4 2027)' : 'Phase 4: Virtual Card, DAO & Global CEX (Q2 – Q4 2027)'}
                    </span>
                    <ul className="text-slate-400 space-y-1 list-disc list-inside leading-relaxed">
                      <li>{isId ? 'Peluncuran BaseRocky Virtual Debit Card untuk transaksi harian.' : 'Rollout of BaseRocky Virtual Debit Card for everyday crypto spending.'}</li>
                      <li>{isId ? 'Tata kelola BaseRocky DAO oleh pemegang $BROCK.' : 'BaseRocky DAO governance voting for $BROCK holders.'}</li>
                      <li>{isId ? 'Ekspansi likuiditas dan listing di bursa CEX global.' : 'Global Tier-1 CEX exchange listings and broader cross-chain bridges.'}</li>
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
                      ? 'Dokumen Whitepaper ini disusun hanya untuk tujuan informasi produk dan teknis mengenai ekosistem BaseRocky ($BROCK). Dokumen ini bukan merupakan penawaran sekuritas, prospektus investasi, maupun nasihat keuangan dalam yurisdiksi mana pun.'
                      : 'This Whitepaper is provided strictly for technical and product informational purposes regarding the BaseRocky ($BROCK) ecosystem. It does not constitute an offer of securities, investment advice, or financial solicitation in any jurisdiction.'}
                  </p>
                  <p>
                    {isId
                      ? 'BaseRocky Wallet beroperasi secara non-kustodial; pengguna bertanggung jawab penuh menjaga frasa pemulihan, kata sandi brankas, serta memahami risiko volatilitas perdagangan kripto dan derivatif sebelum bertransaksi.'
                      : 'BaseRocky Wallet is non-custodial; users retain full responsibility for safeguarding their recovery phrases, vault credentials, and evaluating crypto/derivatives market risks prior to participating.'}
                  </p>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Footer Info Bar */}
        <footer className="px-4 py-2.5 border-t border-[#1e293b] bg-[#060a12] flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[11px] font-mono text-slate-400 shrink-0">
          <span className="text-center sm:text-left">
            BaseRocky Ecosystem · Whitepaper v2.1 &copy; 2026
          </span>
          <div className="flex items-center gap-3 flex-wrap justify-center">
            <a
              href="https://basescan.org/token/0x8888bA5E40c54145D7A94EcFaD38Eb6Eb7371900"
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
