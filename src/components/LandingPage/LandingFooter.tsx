import React from 'react';
import {
  ExternalLink,
  Code2,
  Download,
  Shield,
  Heart,
  Globe,
  ArrowUp
} from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { NativeBridge } from '../../services/nativeBridge';

interface LandingFooterProps {
  onLaunchWallet: () => void;
  onOpenDeveloper: () => void;
  onOpenDownloadModal: () => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({
  onLaunchWallet,
  onOpenDeveloper,
  onOpenDownloadModal
}) => {
  const scrollToTop = () => {
    NativeBridge.hapticFeedback('light');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#07090d] border-t border-[#18202c] text-slate-400 text-xs py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <BaseRockyLogo size={36} showGlow={true} />
              <span className="text-xl font-black text-white font-sans">
                Base<span className="text-[#00f0ff]">Rocky</span>
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              The next-generation non-custodial Web3 crypto wallet built for Base Mainnet. Featuring instant Indonesian QRIS on-ramp, cross-chain swaps, and perpetual futures up to 100x leverage.
            </p>

            {/* Live Operational Status */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#111722] border border-[#1e2838] text-[11px] font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-slate-300">Base Mainnet:</span>
              <span className="text-emerald-400 font-bold">Operational</span>
            </div>
          </div>

          {/* Column 1: Application */}
          <div className="space-y-3">
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">Application</span>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onLaunchWallet();
                  }}
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1 text-slate-300"
                >
                  <span>Launch Wallet App (/wallet)</span>
                  <ExternalLink className="w-3 h-3" />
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
                  <span>Download APK (Android)</span>
                </button>
              </li>
              <li>
                <a
                  href="#qris-gateway"
                  className="hover:text-[#00f0ff] transition-colors"
                >
                  QRIS Rupiah Gateway
                </a>
              </li>
              <li>
                <a
                  href="#futures"
                  className="hover:text-[#00f0ff] transition-colors"
                >
                  Futures Trading (100x)
                </a>
              </li>
            </ul>
          </div>

          {/* Column 2: Ecosystem & Developer */}
          <div className="space-y-3">
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">Administration</span>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onOpenDeveloper();
                  }}
                  className="text-amber-400 hover:text-amber-300 transition-colors flex items-center gap-1 font-mono font-bold"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Developer Hub (/developer)</span>
                </button>
              </li>
              <li>
                <a
                  href="https://basescan.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>BaseScan Explorer</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://base.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#00f0ff] transition-colors flex items-center gap-1"
                >
                  <span>Base Official Portal</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Security & Privacy */}
          <div className="space-y-3">
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">Security</span>
            <ul className="space-y-2">
              <li className="flex items-center gap-1.5 text-slate-300">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>Client-Side AES-256</span>
              </li>
              <li className="text-slate-400">Zero Server Custody</li>
              <li className="text-slate-400">No KYC Surveillance</li>
              <li className="text-slate-400">Google Drive Vault Backup</li>
            </ul>
          </div>
        </div>

        {/* Divider & Copyright */}
        <div className="pt-8 border-t border-[#141b25] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <div>
            &copy; {new Date().getFullYear()} BaseRocky Wallet Foundation. All rights reserved. Self-custody Web3 protocol.
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={scrollToTop}
              className="p-2 rounded-xl bg-[#111722] hover:bg-[#1a2332] text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
            >
              <span>Back to top</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
