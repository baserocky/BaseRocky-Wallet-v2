import React, { useState } from 'react';
import {
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Globe,
  Headphones,
  ShieldCheck,
  FileText
} from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { PWAInstallButton } from '../PWAInstallButton';
import { useLandingLanguage } from '../../context/LandingLanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LandingNavbarProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
  onOpenWhitepaper?: () => void;
  activeTheme?: 'metamask' | 'bitget';
  onToggleTheme?: (theme: 'metamask' | 'bitget') => void;
}

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  onOpenDownloadModal,
  onLaunchWallet,
  onOpenWhitepaper,
  activeTheme = 'bitget',
  onToggleTheme
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const { language, setLanguage, t } = useLandingLanguage();
  const isId = language === 'id';

  const toggleDropdown = (name: string) => {
    NativeBridge.hapticFeedback('light');
    setOpenDropdown(openDropdown === name ? null : name);
  };

  const scrollToSection = (id: string) => {
    NativeBridge.hapticFeedback('light');
    setMobileMenuOpen(false);
    const elem = document.getElementById(id);
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {/* Top Fixed / Sticky Navigation */}
      <header className="sticky top-0 z-40 w-full bg-[#000000]/90 backdrop-blur-md border-b border-white/5 select-none transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo with BaseRocky Emblem */}
          <div
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <BaseRockyLogo size={34} showGlow={true} />
            <span className="text-lg sm:text-xl font-black tracking-tight text-white font-sans">
              BaseRocky <span className="text-slate-300 font-semibold">{isId ? 'Dompet' : 'Wallet'}</span>
            </span>
          </div>

          {/* Quick Toggle to switch between Pro and VIP Mode */}
          {onToggleTheme && (
            <div className="hidden sm:flex items-center bg-white/10 p-1 rounded-full border border-white/10 text-[11px] font-bold text-slate-300 ml-2">
              <button
                onClick={() => onToggleTheme('metamask')}
                className={`px-3 py-1 rounded-full transition-all flex items-center gap-1.5 ${
                  activeTheme === 'metamask'
                    ? 'bg-[#0d453f] text-[#5eead4] shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>⚡ Pro</span>
              </button>
              <button
                onClick={() => onToggleTheme('bitget')}
                className={`px-3 py-1 rounded-full transition-all flex items-center gap-1.5 ${
                  activeTheme === 'bitget'
                    ? 'bg-[#00f0ff] text-black shadow-sm font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>💎 VIP</span>
              </button>
            </div>
          )}

          {/* Desktop Nav Items */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-300">
            <button
              onClick={() => scrollToSection('spend-crypto')}
              className="hover:text-[#00f0ff] transition-colors"
            >
              {isId ? 'Kartu' : 'Card'}
            </button>
            <button
              onClick={() => scrollToSection('trade-smarter')}
              className="hover:text-[#00f0ff] transition-colors"
            >
              Swap
            </button>
            <button
              onClick={() => scrollToSection('earn-assets')}
              className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
            >
              <span>{isId ? 'Bunga' : 'Earn'}</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-mono px-1.5 py-0.2 rounded font-bold">
                3–8%
              </span>
            </button>
            <button
              onClick={() => scrollToSection('instant-transfers')}
              className="hover:text-[#00f0ff] transition-colors"
            >
              {t.nav.transfers}
            </button>
            {onOpenWhitepaper && (
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onOpenWhitepaper();
                }}
                className="hover:text-[#00f0ff] transition-colors flex items-center gap-1.5 text-emerald-400 font-bold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Whitepaper</span>
              </button>
            )}
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onLaunchWallet();
              }}
              className="hover:text-[#00f0ff] transition-colors flex items-center gap-1 text-white"
            >
              <span>{isId ? 'Aplikasi Web3' : 'Web3 App'}</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#00f0ff]" />
            </button>
          </nav>

          {/* Action Right: Language Switcher, Cyan Pill Download & Hamburger Menu */}
          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher compact={true} className="hidden sm:flex" />

            {onToggleTheme && (
              <button
                onClick={() => onToggleTheme(activeTheme === 'metamask' ? 'bitget' : 'metamask')}
                className="sm:hidden text-[10px] px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[#00f0ff] font-bold"
              >
                {activeTheme === 'metamask' ? 'VIP' : 'PRO'}
              </button>
            )}

            <PWAInstallButton variant="compact" onOpenApkModal={onOpenDownloadModal} />

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onOpenDownloadModal();
              }}
              className="py-1.5 px-4 sm:py-2 sm:px-5 rounded-full bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs sm:text-sm tracking-tight transition-all shadow-[0_0_15px_rgba(0,240,255,0.3)] active:scale-95"
            >
              {t.banner.download}
            </button>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setMobileMenuOpen(true);
              }}
              className="p-2 text-white hover:text-[#00f0ff] transition-colors"
              aria-label={isId ? 'Buka menu' : 'Open menu'}
            >
              <div className="w-5 h-4 flex flex-col justify-between">
                <span className="w-full h-0.5 bg-white rounded-full" />
                <span className="w-full h-0.5 bg-white rounded-full" />
                <span className="w-full h-0.5 bg-white rounded-full" />
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md animate-fade-in flex justify-end">
          <div className="w-full max-w-sm h-full bg-[#000000] text-white p-6 flex flex-col justify-between overflow-y-auto animate-slide-left border-l border-white/10">
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#00f0ff] flex items-center justify-center text-black font-black">
                    <svg className="w-4 h-4 fill-black" viewBox="0 0 24 24">
                      <path d="M7 4L17 12L7 20L10.5 12L7 4Z" />
                    </svg>
                  </div>
                  <span className="text-base font-black text-white font-sans">
                    BaseRocky {isId ? 'Wallet' : 'Wallet'}
                  </span>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </div>

                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              {/* Design Style Switcher in Drawer */}
              {onToggleTheme && (
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                  <span className="text-xs text-slate-400 font-mono">
                    {isId ? 'Pilih Mode Tampilan:' : 'Select Display Mode:'}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        onToggleTheme('metamask');
                        setMobileMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl text-xs font-bold text-center transition-all ${
                        activeTheme === 'metamask'
                          ? 'bg-[#072b27] text-[#5eead4] border border-[#10b981]'
                          : 'bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      ⚡ Pro
                    </button>
                    <button
                      onClick={() => {
                        onToggleTheme('bitget');
                        setMobileMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl text-xs font-bold text-center transition-all ${
                        activeTheme === 'bitget'
                          ? 'bg-[#00f0ff] text-black font-black'
                          : 'bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      💎 VIP
                    </button>
                  </div>
                </div>
              )}

              {/* Menu Items */}
              <nav className="space-y-1 text-base font-bold">
                {/* 1. Home */}
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                >
                  <span>{isId ? 'Beranda' : 'Home'}</span>
                </button>

                {/* 2. Card */}
                <button
                  onClick={() => scrollToSection('spend-crypto')}
                  className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                >
                  <span>{t.nav.rockyCard}</span>
                </button>

                {/* 3. Swap */}
                <div>
                  <button
                    onClick={() => toggleDropdown('swap')}
                    className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                  >
                    <span>Swap</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        openDropdown === 'swap' ? 'rotate-180 text-[#00f0ff]' : ''
                      }`}
                    />
                  </button>
                  {openDropdown === 'swap' && (
                    <div className="pl-5 pr-2 py-2 space-y-2 text-sm text-slate-400 font-normal border-l-2 border-[#00f0ff]/30 ml-3">
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onLaunchWallet();
                        }}
                        className="block py-1 hover:text-white"
                      >
                        {t.footer.products.swaps}
                      </button>
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onLaunchWallet();
                        }}
                        className="block py-1 hover:text-white"
                      >
                        {isId ? 'Futures Perpetual 100x' : 'Perpetual Futures 100x'}
                      </button>
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onLaunchWallet();
                        }}
                        className="block py-1 hover:text-white"
                      >
                        {isId ? 'Bridge Lintas Rantai' : 'Bridge'}
                      </button>
                    </div>
                  )}
                </div>

                {/* 4. Earn */}
                <button
                  onClick={() => scrollToSection('earn-assets')}
                  className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                >
                  <span>{t.nav.earnYield}</span>
                </button>

                {/* 5. BaseRocky Wallet X */}
                <div>
                  <button
                    onClick={() => toggleDropdown('walletx')}
                    className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                  >
                    <span>BaseRocky Wallet X</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        openDropdown === 'walletx' ? 'rotate-180 text-[#00f0ff]' : ''
                      }`}
                    />
                  </button>
                  {openDropdown === 'walletx' && (
                    <div className="pl-5 pr-2 py-2 space-y-2 text-sm text-slate-400 font-normal border-l-2 border-[#00f0ff]/30 ml-3">
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onLaunchWallet();
                        }}
                        className="block py-1 hover:text-white"
                      >
                        Launchpad & Staking
                      </button>
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onLaunchWallet();
                        }}
                        className="block py-1 hover:text-white"
                      >
                        Alpha DApps
                      </button>
                    </div>
                  )}
                </div>

                {/* 6. Predictions */}
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLaunchWallet();
                  }}
                  className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                >
                  <span>{isId ? 'Prediksi Pasar' : 'Predictions'}</span>
                </button>

                {/* 7. More */}
                <div>
                  <button
                    onClick={() => toggleDropdown('more')}
                    className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                  >
                    <span>{isId ? 'Lainnya' : 'More'}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        openDropdown === 'more' ? 'rotate-180 text-[#00f0ff]' : ''
                      }`}
                    />
                  </button>
                  {openDropdown === 'more' && (
                    <div className="pl-5 pr-2 py-2 space-y-2 text-sm text-slate-400 font-normal border-l-2 border-[#00f0ff]/30 ml-3">
                      <button
                        onClick={() => scrollToSection('instant-transfers')}
                        className="block py-1 hover:text-white"
                      >
                        {t.nav.transfers}
                      </button>
                      <button
                        onClick={() => scrollToSection('faq')}
                        className="block py-1 hover:text-white"
                      >
                        {isId ? 'Bantuan & Tanya Jawab' : 'Support & FAQ'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Whitepaper v2.0 */}
                {onOpenWhitepaper && (
                  <button
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setMobileMenuOpen(false);
                      onOpenWhitepaper();
                    }}
                    className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-emerald-400 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      <span>Whitepaper v2.0</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-emerald-400" />
                  </button>
                )}

                {/* 8. Download */}
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenDownloadModal();
                  }}
                  className="w-full text-left py-3.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between text-white"
                >
                  <span>{t.banner.download}</span>
                </button>

                {/* 9. Interactive Language Selector */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setLanguage(isId ? 'en' : 'id');
                    }}
                    className="w-full text-left py-3.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-between text-slate-200 text-sm cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#00f0ff]" />
                      <span>{isId ? '🇮🇩 Bahasa Indonesia' : '🇺🇸 English (US)'}</span>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30">
                      {isId ? 'Ganti → EN' : 'Switch → ID'}
                    </span>
                  </button>
                </div>
              </nav>
            </div>

            {/* Bottom Info: 24/7 customer service & Fund */}
            <div className="pt-6 border-t border-white/10 space-y-4">
              <div className="text-xs text-slate-400 space-y-1">
                <div className="flex items-center gap-2">
                  <Headphones className="w-3.5 h-3.5 text-[#00f0ff]" />
                  <span>{isId ? 'Layanan pelanggan 24/7' : '24/7 customer service'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isId ? 'Dana Perlindungan $400M+' : 'Protection Fund $400M+'}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLaunchWallet();
                }}
                className="w-full py-3.5 rounded-full bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <span>{isId ? 'Buka Dompet Web3' : 'Launch Web3 Wallet'}</span>
                <ExternalLink className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
