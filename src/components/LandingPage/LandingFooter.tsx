import React from 'react';
import {
  Download,
  ExternalLink,
  Shield,
  Globe,
  Github,
  Layers,
  FileText
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';
import { useLandingLanguage } from '../../context/LandingLanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LandingFooterProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
  onOpenWhitepaper?: () => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({
  onOpenDownloadModal,
  onLaunchWallet,
  onOpenWhitepaper
}) => {
  const { t } = useLandingLanguage();
  const currentYear = new Date().getFullYear();

  const scrollToSection = (id: string) => {
    NativeBridge.hapticFeedback('light');
    const elem = document.getElementById(id);
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <footer className="bg-[#05070a] border-t border-[#18212e] text-slate-400 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Col 1: Brand & Mission */}
          <div className="lg:col-span-2 space-y-4">
            <div
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-3 cursor-pointer group w-fit"
            >
              <BaseRockyLogo size={38} showGlow={true} />
              <div className="flex flex-col">
                <span className="text-xl font-black tracking-tight text-white font-sans">
                  Base<span className="text-[#00f0ff]">Rocky</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {t.footer.tagline}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              {t.footer.description}
            </p>

            <div className="flex items-center gap-3 pt-2">
              <a
                href="https://basescan.org"
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-lg bg-[#111722] hover:bg-[#192334] border border-[#212c3e] flex items-center justify-center text-slate-300 hover:text-[#00f0ff] transition-colors"
                title="BaseScan Explorer"
              >
                <Globe className="w-4 h-4" />
              </a>
              <a
                href="https://base.org"
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-lg bg-[#111722] hover:bg-[#192334] border border-[#212c3e] flex items-center justify-center text-slate-300 hover:text-[#00f0ff] transition-colors"
                title="Base Network"
              >
                <Layers className="w-4 h-4" />
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-lg bg-[#111722] hover:bg-[#192334] border border-[#212c3e] flex items-center justify-center text-slate-300 hover:text-[#00f0ff] transition-colors"
                title="Open Source"
              >
                <Github className="w-4 h-4" />
              </a>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-400 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {t.footer.operational}
              </span>
            </div>
          </div>

          {/* Col 2: Products */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white font-mono">
              {t.footer.productsTitle}
            </h4>
            <ul className="space-y-2 font-medium">
              <li>
                <button
                  onClick={onLaunchWallet}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{t.footer.products.wallet}</span>
                  <ExternalLink className="w-3 h-3 opacity-60" />
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('trade-smarter')}
                  className="hover:text-[#00f0ff] transition-colors cursor-pointer"
                >
                  {t.footer.products.swaps}
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('trade-smarter')}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <span>{t.footer.products.futures}</span>
                  <span className="text-[9px] bg-purple-500/20 text-purple-400 px-1.5 py-0.2 rounded font-mono">
                    Hot
                  </span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('spend-crypto')}
                  className="hover:text-[#00f0ff] transition-colors cursor-pointer"
                >
                  {t.footer.products.card}
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('earn-assets')}
                  className="hover:text-[#00f0ff] transition-colors cursor-pointer"
                >
                  {t.footer.products.earn}
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Ecosystem & Tools */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white font-mono">
              {t.footer.resourcesTitle}
            </h4>
            <ul className="space-y-2 font-medium">
              <li>
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('medium');
                    onOpenWhitepaper?.();
                  }}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1.5 cursor-pointer text-emerald-400 font-bold"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Whitepaper v2.0</span>
                </button>
              </li>
              <li>
                <a
                  href="https://basescan.org"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>BaseScan Explorer</span>
                  <ExternalLink className="w-3 h-3 opacity-50" />
                </a>
              </li>
              <li>
                <a
                  href="https://aerodrome.finance"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>Aerodrome DEX</span>
                  <ExternalLink className="w-3 h-3 opacity-50" />
                </a>
              </li>
              <li>
                <a
                  href="https://app.uniswap.org"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>Uniswap v3</span>
                  <ExternalLink className="w-3 h-3 opacity-50" />
                </a>
              </li>
              <li>
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onOpenDownloadModal();
                  }}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3 text-[#00f0ff]" />
                  <span>{t.footer.resources.apk}</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Col 4: Trust & Security */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white font-mono">
              {t.footer.legalTitle}
            </h4>
            <ul className="space-y-2 font-medium">
              <li className="flex items-center gap-1.5 text-slate-300">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>$400M User Protection</span>
              </li>
              <li className="text-slate-300">
                <span>AES-256 GCM Local Encryption</span>
              </li>
              <li className="text-slate-300">
                <span>Google Drive Cloud Vault</span>
              </li>
              <li className="text-slate-300">
                <span>Zero Server Key Retention</span>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('faq')}
                  className="hover:text-[#00f0ff] transition-colors cursor-pointer"
                >
                  {t.nav.faq}
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar: Copyright & Language Switcher */}
        <div className="mt-14 pt-8 border-t border-[#17212e] flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <div className="space-y-1">
            <p className="text-slate-400 font-mono text-[11px]">
              &copy; {currentYear} BaseRocky Web3 Ecosystem. {t.footer.rights}
            </p>
            <p className="text-[10px] text-slate-600 max-w-2xl">
              {t.footer.disclaimer}
            </p>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono shrink-0">
            <LanguageSwitcher compact={true} />
            <span className="text-slate-700">•</span>
            <span className="text-slate-500">v6.4.0</span>
            <span className="text-slate-700">•</span>
            <span className="text-[#00f0ff]">Non-Custodial</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
