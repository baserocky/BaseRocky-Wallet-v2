import React from 'react';
import { Sparkles, Shield, Zap } from 'lucide-react';
import { BaseRockyLogo } from './BaseRockyLogo';

interface BaseRockyMascotProps {
  className?: string;
}

export const BaseRockyMascot: React.FC<BaseRockyMascotProps> = ({ className = '' }) => {
  return (
    <div className={`relative w-full aspect-square max-w-[320px] rounded-3xl overflow-hidden border-2 border-[#00f0ff]/50 shadow-[0_0_40px_rgba(0,240,255,0.25)] bg-gradient-to-b from-[#0f172a] via-[#09101f] to-[#040711] flex flex-col items-center justify-between p-6 ${className}`}>
      {/* Dynamic Background Cyber Grid */}
      <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(#00f0ff_1px,transparent_1px)] [background-size:16px_16px]" />
      <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-48 bg-[#00f0ff]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 right-0 w-44 h-44 bg-[#0052ff]/30 rounded-full blur-3xl pointer-events-none" />

      {/* Top Floating Badges */}
      <div className="relative z-10 w-full flex items-center justify-between">
        <div className="bg-black/70 backdrop-blur-md border border-[#00f0ff]/40 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-lg">
          <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-ping" />
          <span className="text-[10px] font-extrabold text-white tracking-wider">BASE L2 ECOSYSTEM</span>
        </div>

        <div className="bg-[#0052ff]/40 backdrop-blur-md border border-[#00f0ff]/50 px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
          <Zap className="w-3 h-3 text-[#00f0ff]" />
          <span className="text-[10px] font-bold text-[#00f0ff]">Fast &amp; Secure</span>
        </div>
      </div>

      {/* Center Mascot Dogs Duo */}
      <div className="relative z-10 my-auto flex items-center justify-center gap-3">
        {/* Main Golden Rocky Dog */}
        <div className="relative transform hover:scale-105 transition-transform duration-300">
          <BaseRockyLogo size={120} showGlow={true} />
          <div className="absolute -bottom-2 -right-2 bg-gradient-to-r from-[#00f0ff] to-[#0052ff] text-black font-black text-[9px] px-2 py-0.5 rounded-full shadow-md">
            $BROCK #1
          </div>
        </div>

        {/* Second Cyber Puppy Companion */}
        <div className="relative transform scale-90 translate-y-3 hover:scale-95 transition-transform duration-300">
          <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-emerald-400/60 bg-[#061a1e] shadow-lg shadow-emerald-500/20 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <defs>
                <linearGradient id="pup-grad" x1="0" y1="0" x2="100" y2="100">
                  <stop stopColor="#2dd4bf" />
                  <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
              </defs>
              <rect width="100" height="100" fill="#042f2e" />
              {/* Ears */}
              <path d="M22 38L32 15L45 35Z" fill="#2dd4bf" />
              <path d="M55 35L68 15L78 38Z" fill="#2dd4bf" />
              {/* Head */}
              <circle cx="50" cy="55" r="28" fill="url(#pup-grad)" />
              {/* White muzzle */}
              <ellipse cx="50" cy="62" rx="14" ry="10" fill="#f0fdfa" />
              {/* Cute Eyes with Sparkles */}
              <circle cx="40" cy="50" r="4.5" fill="#0f172a" />
              <circle cx="60" cy="50" r="4.5" fill="#0f172a" />
              <circle cx="41.5" cy="48.5" r="1.5" fill="#ffffff" />
              <circle cx="61.5" cy="48.5" r="1.5" fill="#ffffff" />
              {/* Nose & Smile */}
              <circle cx="50" cy="59" r="3" fill="#0f172a" />
              <path d="M47 64Q50 67 53 64" stroke="#0f172a" strokeWidth="1.5" fill="none" />
            </svg>
          </div>
          <div className="absolute -bottom-1 -left-1 bg-emerald-500 text-black font-black text-[8px] px-1.5 py-0.5 rounded-full shadow-md">
            PUP #2
          </div>
        </div>
      </div>

      {/* Bottom Mascot Title Ribbon */}
      <div className="relative z-10 w-full bg-black/80 backdrop-blur-md border border-slate-700/80 rounded-2xl p-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-[#00f0ff]/20 border border-[#00f0ff]/40 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
          </div>
          <div>
            <div className="text-xs font-black text-white leading-tight">BaseRocky &amp; Friends</div>
            <div className="text-[9px] text-[#00ffa3] font-bold">Two Pups Running Free</div>
          </div>
        </div>
        <div className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-bold text-emerald-400">
          Verified
        </div>
      </div>
    </div>
  );
};
