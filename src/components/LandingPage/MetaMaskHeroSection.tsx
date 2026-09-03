import React from 'react';
import { RockyFighter } from './RockyFighter';
import { NativeBridge } from '../../services/nativeBridge';
import { ExternalLink, ArrowRight } from 'lucide-react';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

interface MetaMaskHeroSectionProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
  brandName?: string;
}

export const MetaMaskHeroSection: React.FC<MetaMaskHeroSectionProps> = ({
  onOpenDownloadModal,
  onLaunchWallet,
  brandName = 'BASEROCKY'
}) => {
  const { t } = useLandingLanguage();

  return (
    <section className="relative min-h-[90vh] sm:min-h-screen flex flex-col justify-between items-center bg-[#072b27] text-white pt-10 pb-16 px-4 sm:px-6 overflow-hidden select-none">
      {/* Subtle Background Radial Ambient Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-[#0d453f]/40 via-transparent to-transparent pointer-events-none" />

      {/* Main Center Stage */}
      <div className="relative z-10 w-full max-w-4xl mx-auto flex flex-col items-center justify-center text-center my-auto space-y-7 sm:space-y-9">
        
        {/* Massive 3D Cutout Typography:
            WHERE
            YOUR MONEY
            LIVES
        */}
        <div className="flex flex-col items-center justify-center font-black tracking-tighter uppercase leading-[0.88] sm:leading-[0.86] space-y-1 sm:space-y-2">
          
          {/* Line 1 */}
          <div className="relative group">
            <h1
              className="text-5xl xs:text-6xl sm:text-8xl md:text-9xl lg:text-[10.5rem] font-black text-transparent bg-clip-text drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)]"
              style={{
                backgroundImage: `linear-gradient(135deg, #dcfce7 0%, #ccfbf1 25%, #fde68a 50%, #ffffff 80%, #99f6e4 100%)`,
                WebkitTextStroke: '1px rgba(255, 255, 255, 0.45)',
                fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Impact", "Arial Black", sans-serif',
                letterSpacing: '-0.03em'
              }}
            >
              {t.hero.line1}
            </h1>
          </div>

          {/* Line 2 */}
          <div className="relative">
            <h1
              className="text-3xl xs:text-4xl sm:text-6xl md:text-8xl lg:text-[7.8rem] font-black text-transparent bg-clip-text drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)] whitespace-nowrap"
              style={{
                backgroundImage: `linear-gradient(120deg, #fcd34d 0%, #fed7aa 20%, #e0f2fe 45%, #ccfbf1 70%, #fef3c7 95%)`,
                WebkitTextStroke: '1px rgba(255, 255, 255, 0.45)',
                fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Impact", "Arial Black", sans-serif',
                letterSpacing: '-0.02em'
              }}
            >
              {t.hero.line2}
            </h1>
          </div>

          {/* Line 3 */}
          <div className="relative">
            <h1
              className="text-5xl xs:text-6xl sm:text-8xl md:text-9xl lg:text-[10.5rem] font-black text-transparent bg-clip-text drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)]"
              style={{
                backgroundImage: `linear-gradient(135deg, #ccfbf1 0%, #fef08a 35%, #ffffff 70%, #a7f3d0 100%)`,
                WebkitTextStroke: '1px rgba(255, 255, 255, 0.45)',
                fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Impact", "Arial Black", sans-serif',
                letterSpacing: '-0.03em'
              }}
            >
              {t.hero.line3}
            </h1>
          </div>

        </div>

        {/* Capsule Button: GET BASEROCKY + Launch Wallet */}
        <div className="pt-2 sm:pt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onOpenDownloadModal();
            }}
            className="group py-3 px-7 sm:py-3.5 sm:px-9 rounded-full bg-[#0d3f38] hover:bg-[#104b43] active:bg-[#0b332d] border border-[#165c52] text-white hover:text-[#5eead4] font-bold text-xs sm:text-sm tracking-wider uppercase transition-all duration-200 shadow-[0_4px_20px_rgba(0,0,0,0.3)] active:scale-95 flex items-center gap-2 cursor-pointer"
          >
            <span>{t.hero.getRocky}</span>
            <ArrowRight className="w-4 h-4 text-[#5eead4] group-hover:translate-x-1 transition-transform" />
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onLaunchWallet();
            }}
            className="py-3 px-6 sm:py-3.5 sm:px-8 rounded-full bg-[#10b981] hover:bg-[#059669] text-black font-extrabold text-xs sm:text-sm tracking-wide uppercase transition-all shadow-[0_4px_20px_rgba(16,185,129,0.3)] active:scale-95 flex items-center gap-1.5 cursor-pointer"
          >
            <span>{t.hero.launchWebApp}</span>
          </button>
        </div>

        {/* Interactive 3D Rocky Boxer Fighter Mascot */}
        <div className="relative pt-1 sm:pt-3 flex flex-col items-center">
          <RockyFighter
            size={220}
            className="w-52 h-52 sm:w-64 sm:h-64"
          />

          {/* Interactive Fighting Hint */}
          <p className="text-[10px] sm:text-xs text-emerald-300/90 font-mono mt-3 tracking-wide flex items-center gap-1.5 bg-[#041d1a]/90 px-3.5 py-1.5 rounded-full border border-emerald-800/60 shadow-sm text-center max-w-[90vw]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-ping shrink-0" />
            <span>{t.hero.mascotHint}</span>
          </p>
        </div>

      </div>

      {/* Bottom Sub-Action Links */}
      <div className="relative z-10 pt-8 flex items-center gap-4 text-xs sm:text-sm text-emerald-200/80 font-medium">
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onLaunchWallet();
          }}
          className="hover:text-white transition-colors underline underline-offset-4 flex items-center gap-1 cursor-pointer"
        >
          <span>{t.nav.openWallet}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
        <span>&bull;</span>
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenDownloadModal();
          }}
          className="hover:text-white transition-colors underline underline-offset-4 cursor-pointer"
        >
          {t.nav.downloadApk}
        </button>
      </div>
    </section>
  );
};
