import React from 'react';
import { NativeBridge } from '../../services/nativeBridge';
import { BaseRockyLogo } from '../BaseRockyLogo';

interface SpendCryptoSectionProps {
  onLaunchWallet: () => void;
  onOpenDownloadModal: () => void;
}

export const SpendCryptoSection: React.FC<SpendCryptoSectionProps> = ({
  onLaunchWallet,
  onOpenDownloadModal
}) => {
  return (
    <section
      id="spend-crypto"
      className="py-16 sm:py-24 bg-[#03070d] text-white select-none relative overflow-hidden"
    >
      <div className="max-w-xl mx-auto px-5 sm:px-6 space-y-8">
        {/* Rounded Image Container matching Screenshot 3 */}
        <div className="relative w-full aspect-square sm:aspect-[4/3] rounded-[2.5rem] overflow-hidden border border-white/10 shadow-2xl bg-slate-900 group">
          {/* Cafe marble table with coffee cups and contactless POS terminal */}
          <div
            className="w-full h-full bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
            style={{
              backgroundImage: `url('https://images.unsplash.com/photo-1556740758-90de374c12ad?auto=format&fit=crop&w=1200&q=85')`
            }}
          />

          {/* Floating Dark Card overlay with BaseRocky Card tapping POS terminal */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

          {/* Realistic Graphic of the Card being tapped onto terminal (matching Screenshot 3) */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 sm:w-72 h-40 rounded-2xl bg-gradient-to-br from-[#072b27] via-[#021820] to-[#010912] border-2 border-emerald-400/70 shadow-[0_20px_50px_rgba(0,0,0,0.9),0_0_30px_rgba(16,185,129,0.3)] p-4 flex flex-col justify-between transform -rotate-12 hover:-rotate-6 transition-transform duration-300">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black text-white tracking-tight">Base<span className="text-[#f97316]">Rocky</span></span>
                <span className="text-[9px] font-bold text-emerald-300 bg-emerald-950/80 px-1 py-0.5 rounded border border-emerald-700/50 uppercase">Pro</span>
              </div>
              {/* BaseRocky Brand Logo on Card (Replaced Cyan Arrow) */}
              <div className="p-1 rounded-xl bg-black/40 border border-emerald-500/40 shadow-sm">
                <BaseRockyLogo size={24} showGlow={true} />
              </div>
            </div>

            <div className="flex justify-between items-end">
              <div>
                <div className="flex items-center gap-1 text-[10px] text-emerald-200/80 font-mono">
                  <span>📶</span>
                  <span>Contactless</span>
                </div>
                <div className="text-xs font-mono font-bold text-white tracking-widest mt-0.5">
                  •••• 7291
                </div>
              </div>

              {/* Master/Visa Badge Indicator */}
              <div className="flex -space-x-1.5 opacity-90">
                <div className="w-5 h-5 rounded-full bg-[#eb001b]" />
                <div className="w-5 h-5 rounded-full bg-[#f79e1b]" />
              </div>
            </div>
          </div>
        </div>

        {/* Text Content matching Screenshot 3 Exactly */}
        <div className="text-center space-y-3 pt-2">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-sans">
            Spend crypto like cash
          </h2>
          <p className="text-sm sm:text-base text-slate-400 font-normal leading-relaxed max-w-md mx-auto">
            Shop worldwide and pay instantly with crypto at the best rates
          </p>

          <div className="pt-3">
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onLaunchWallet();
              }}
              className="py-3 px-7 rounded-full bg-[#10b981] hover:bg-[#059669] text-black font-extrabold text-xs sm:text-sm shadow-[0_0_20px_rgba(16,185,129,0.35)] transition-all cursor-pointer active:scale-95"
            >
              Get BaseRocky Card
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

