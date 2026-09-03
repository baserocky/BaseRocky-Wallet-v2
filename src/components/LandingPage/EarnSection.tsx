import React from 'react';
import { PiggyBank, Coins } from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';
import { BaseRockyLogo } from '../BaseRockyLogo';

interface EarnSectionProps {
  onLaunchWallet: () => void;
}

export const EarnSection: React.FC<EarnSectionProps> = ({ onLaunchWallet }) => {
  return (
    <section
      id="earn-assets"
      className="relative py-20 sm:py-28 overflow-hidden bg-[#FAF8F5] text-slate-900 select-none border-t border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Exact Typography from Screenshot 2 */}
          <div className="lg:col-span-7 space-y-7">
            <div className="space-y-2">
              <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-[#0f172a] tracking-tight font-sans leading-[1.1]">
                Earn more on your <br className="hidden sm:inline" />
                assets
              </h2>
              <p className="text-lg sm:text-xl text-[#64748b] font-normal pt-1">
                Let your money work for you
              </p>
            </div>

            {/* Black Pill Button matching Screenshot 2 */}
            <div>
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  onLaunchWallet();
                }}
                className="py-3.5 px-8 rounded-full bg-[#000000] hover:bg-slate-800 text-white font-extrabold text-sm sm:text-base transition-all shadow-md active:scale-95 cursor-pointer"
              >
                Start earning
              </button>
            </div>

            {/* Feature Points from Screenshot 2 */}
            <div className="space-y-7 pt-4 max-w-lg">
              {/* Item 1: Piggy Bank */}
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <PiggyBank className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <h3 className="text-base sm:text-lg font-black text-slate-900 font-sans">
                    Automated interest earnings
                  </h3>
                  <p className="text-sm text-slate-600 font-normal leading-snug">
                    Deposit and earn – it's that easy
                  </p>
                </div>
              </div>

              {/* Item 2: Coin Stack */}
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-black text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <Coins className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <h3 className="text-base sm:text-lg font-black text-slate-900 font-sans">
                    Stable returns
                  </h3>
                  <p className="text-sm text-slate-600 font-normal leading-snug">
                    3–8% returns on stablecoins and major tokens, simple & secure
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: 3D Medallion + BaseRocky Emblem + Leather Wallet */}
          <div className="lg:col-span-5 relative flex justify-center items-center py-6 min-h-[340px]">
            <div className="relative w-full max-w-sm aspect-square flex items-center justify-center">
              {/* 3D Cyan Exchange Medallion (Top-Right in Screenshot 2) */}
              <div className="absolute top-2 right-4 sm:right-8 w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-gradient-to-tr from-[#9be5ec] via-[#b6f0f5] to-white p-1.5 shadow-[0_15px_35px_rgba(0,180,216,0.25)] animate-float">
                <div className="w-full h-full rounded-full bg-gradient-to-b from-[#e8faff] to-[#c2f4fa] flex items-center justify-center shadow-inner border border-white">
                  {/* Exchange Arrow Symbol matching Bitget Screenshot 2 */}
                  <svg
                    className="w-16 h-16 sm:w-20 sm:h-20 text-[#00a8cc] drop-shadow"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M7 10h14l-4-4" />
                    <path d="M17 14H3l4 4" />
                  </svg>
                </div>
              </div>

              {/* BaseRocky Golden/Emerald Medallion replacing 🗿 */}
              <div className="relative z-10 w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-b from-white via-[#f0fdf4] to-[#ccfbf1] p-3 shadow-2xl border-2 border-white flex flex-col items-center justify-center text-center animate-float-slow">
                <div className="p-2 rounded-2xl bg-[#072b27]/10 backdrop-blur-sm">
                  <BaseRockyLogo size={58} showGlow={true} />
                </div>
                <span className="text-[10px] sm:text-[11px] font-mono font-black text-emerald-950 uppercase tracking-wider mt-1.5">
                  Crypto Yield
                </span>
              </div>

              {/* Tan Leather Wallet / Cardholder with BaseRocky Vault Branding */}
              <div className="absolute -bottom-2 right-0 sm:-right-2 w-36 h-48 sm:w-44 sm:h-56 rounded-3xl bg-gradient-to-tr from-[#c2783e] via-[#d98b4c] to-[#e69d5f] shadow-2xl p-4 transform rotate-12 border-2 border-[#eec29a]/40 flex flex-col justify-between text-amber-100">
                <div className="w-full flex justify-between items-center opacity-90">
                  <div className="flex items-center gap-1.5">
                    <BaseRockyLogo size={18} />
                    <span className="text-[10px] font-bold uppercase tracking-widest font-mono">Vault</span>
                  </div>
                  <span className="text-[9px] bg-amber-950/40 px-1.5 py-0.5 rounded font-mono font-semibold text-amber-200">Base</span>
                </div>
                <div className="space-y-1">
                  <div className="h-1 w-12 bg-amber-200/50 rounded" />
                  <div className="h-1 w-8 bg-amber-200/30 rounded" />
                </div>
                <div className="text-[11px] font-mono font-black text-white flex items-center justify-between">
                  <span>+8.2% APY</span>
                  <span className="text-[9px] text-amber-200 font-semibold">USDC</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

