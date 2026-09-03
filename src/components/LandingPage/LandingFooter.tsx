import React from 'react';
import {
  Download,
  ExternalLink,
  Shield,
  Heart,
  Globe,
  Github,
  Twitter,
  Send,
  Sparkles,
  Layers,
  ChevronRight
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';

interface LandingFooterProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({
  onOpenDownloadModal,
  onLaunchWallet
}) => {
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
                  Self-Custody Web3 Trading Terminal
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              The premier non-custodial decentralized wallet on Base L2. Uncompromising security, instant DEX swaps across 100+ liquidity pools, 100x perpetual leverage, and global fiat top-ups.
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

            <div className="pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-400 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Base Mainnet Node: 100% Operational
              </span>
            </div>
          </div>

          {/* Col 2: Products */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white font-mono">
              Products
            </h4>
            <ul className="space-y-2 font-medium">
              <li>
                <button
                  onClick={onLaunchWallet}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1.5"
                >
                  <span>Web3 Wallet</span>
                  <ExternalLink className="w-3 h-3 opacity-60" />
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('features')}
                  className="hover:text-[#00f0ff] transition-colors"
                >
                  Smart DEX Swaps
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('futures')}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>Futures 100x</span>
                  <span className="text-[9px] bg-purple-500/20 text-purple-400 px-1.5 py-0.2 rounded font-mono">
                    Hot
                  </span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('qris-gateway')}
                  className="hover:text-[#00f0ff] transition-colors"
                >
                  Instant Fiat Gateway (QRIS)
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onOpenDownloadModal();
                  }}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <Download className="w-3 h-3 text-[#00f0ff]" />
                  <span>Download APK</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Ecosystem & Tools */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white font-mono">
              Ecosystem
            </h4>
            <ul className="space-y-2 font-medium">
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
                  <span>Uniswap v3 (Base)</span>
                  <ExternalLink className="w-3 h-3 opacity-50" />
                </a>
              </li>
              <li>
                <a
                  href="https://defillama.com/chain/Base"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>DefiLlama Base Stats</span>
                  <ExternalLink className="w-3 h-3 opacity-50" />
                </a>
              </li>
              <li>
                <a
                  href="https://dexscreener.com/base"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>DEXScreener Base</span>
                  <ExternalLink className="w-3 h-3 opacity-50" />
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Trust & Security */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white font-mono">
              Security & Trust
            </h4>
            <ul className="space-y-2 font-medium">
              <li className="flex items-center gap-1.5 text-slate-300">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>$400M User Protection Fund</span>
              </li>
              <li className="text-slate-300">
                <span>Client-Side AES-256 GCM</span>
              </li>
              <li className="text-slate-300">
                <span>Encrypted Google Drive Vault</span>
              </li>
              <li className="text-slate-300">
                <span>Zero Private Key Tracking</span>
              </li>
              <li>
                <button
                  onClick={() => scrollToSection('comparison')}
                  className="hover:text-[#00f0ff] transition-colors"
                >
                  Comparison with CEX
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar: Copyright & Global Compliance Disclaimer */}
        <div className="mt-14 pt-8 border-t border-[#17212e] flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <div className="space-y-1">
            <p className="text-slate-400 font-mono text-[11px]">
              &copy; {currentYear} BaseRocky Web3 Ecosystem. All rights reserved. Built for Base Mainnet.
            </p>
            <p className="text-[10px] text-slate-600 max-w-2xl">
              Cryptocurrency trading involves substantial risk of loss and is not suitable for every investor. Perpetual futures utilize leverage which can amplify both gains and losses. Always manage risk responsibly.
            </p>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono shrink-0">
            <span className="text-slate-500">v6.3.0 Production</span>
            <span className="text-slate-700">•</span>
            <span className="text-[#00f0ff]">Decentralized Self-Custody</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
