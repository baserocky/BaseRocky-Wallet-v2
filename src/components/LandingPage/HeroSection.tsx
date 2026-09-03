import React, { useState, useEffect } from 'react';
import { ExternalLink } from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';

interface HeroSectionProps {
  onOpenDownloadModal: () => void;
  onLaunchWallet: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onOpenDownloadModal,
  onLaunchWallet
}) => {
  // Blinking typewriter underscore from Screenshot 1: "Everyday finance, _ powered by crypto"
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setShowCursor((prev) => !prev);
    }, 530);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative min-h-[92vh] sm:min-h-screen flex flex-col justify-end overflow-hidden bg-[#0a0705] pb-24 pt-12 sm:pb-32 select-none">
      {/* Background Image Container matching Screenshot 1 */}
      <div className="absolute inset-0 z-0">
        {/* Warm photography background: phone on wooden table dock with ambient soft daylight */}
        <div
          className="w-full h-full bg-cover bg-center sm:bg-[center_top] scale-105 transition-transform duration-1000"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1556742049-0a67c5574f73?auto=format&fit=crop&w=1600&q=85')`
          }}
        />

        {/* Real phone dock card overlay matching the screen in Screenshot 1 */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/60 to-black/30 z-10" />

        {/* Top-right subtle card glow */}
        <div className="absolute top-1/4 right-6 sm:right-1/4 w-72 h-72 bg-[#00f0ff]/15 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Floating Card Tap Graphic Simulation matching Screenshot 1 */}
      <div className="absolute top-10 sm:top-20 right-2 sm:right-16 md:right-32 z-15 pointer-events-none transform rotate-6 sm:rotate-12 scale-75 sm:scale-110 opacity-95 transition-all">
        <div className="w-56 h-80 rounded-[2.5rem] bg-black/90 p-2.5 border-4 border-slate-700/80 shadow-[0_20px_50px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <div className="w-full h-full rounded-[2rem] bg-gradient-to-b from-slate-900 to-black p-4 flex flex-col justify-between border border-white/10">
            <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
              <span>17:00 📶</span>
              <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-ping" />
            </div>

            {/* Virtual Card on Screen */}
            <div className="w-full h-36 rounded-2xl bg-gradient-to-tr from-[#021827] to-[#04334a] border border-[#00f0ff]/60 p-3.5 flex flex-col justify-between shadow-xl">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-black text-white">BaseRocky</span>
                <div className="w-5 h-5 rounded bg-[#00f0ff] flex items-center justify-center text-black font-black text-xs">
                  ❯
                </div>
              </div>
              <div className="space-y-1">
                <div className="w-8 h-8 rounded-full border border-[#00f0ff]/40 flex items-center justify-center text-white text-xs">
                  📶
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-mono text-slate-300">•••• 5821</span>
                  <div className="flex -space-x-1">
                    <div className="w-3 h-3 rounded-full bg-red-500 opacity-80" />
                    <div className="w-3 h-3 rounded-full bg-amber-500 opacity-80" />
                  </div>
                </div>
              </div>
            </div>

            <div className="text-center text-[9px] text-[#00f0ff] font-mono">
              Hold near reader
            </div>
          </div>
        </div>
      </div>

      {/* Hero Typography & CTA matching Screenshot 1 Exactly */}
      <div className="relative z-20 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 w-full space-y-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black text-white tracking-tight leading-[1.08] font-sans">
            Everyday <br />
            <span className="text-[#00f0ff]">finance, </span>
            <span className="text-white font-mono inline-block">
              {showCursor ? '_' : ' '}
            </span>
            <br />
            powered by crypto
          </h1>
        </div>

        {/* CTA Button: Cyan Pill with "Download" and Android Robot matching Screenshot 1 */}
        <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center gap-3.5">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onOpenDownloadModal();
            }}
            className="py-3.5 px-8 sm:py-4 sm:px-10 rounded-full bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-black text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-[0_0_35px_rgba(0,240,255,0.45)] transition-all transform active:scale-95 cursor-pointer"
          >
            <span>Download</span>
            {/* Android Robot SVG Icon */}
            <svg
              className="w-5 h-5 fill-current stroke-current"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993.0001.5511-.4483.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993 0 .5511-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5902 8.4128 13.8533 8.125 12 8.125s-3.5902.2878-5.1368.8247L4.8409 5.4467a.4161.4161 0 00-.5677-.1521.4157.4157 0 00-.152 5676l1.9973 3.4592C2.6889 11.1867.3438 14.6581.3438 18.75h23.3125c0-4.0919-2.3452-7.5633-5.7744-9.4286" />
            </svg>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onLaunchWallet();
            }}
            className="py-3.5 px-6 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 backdrop-blur-md transition-all cursor-pointer"
          >
            <span>Launch Web App</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#00f0ff]" />
          </button>
        </div>
      </div>
    </section>
  );
};
