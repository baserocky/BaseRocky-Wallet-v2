import React, { useState, useEffect } from 'react';
import { BaseRockyLogo } from './BaseRockyLogo';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface BitgetLoadingScreenProps {
  statusMessage?: string;
}

export const BitgetLoadingScreen: React.FC<BitgetLoadingScreenProps> = ({
  statusMessage
}) => {
  const { isId } = useAppLanguage();
  const [currentStep, setCurrentStep] = useState<number>(0);

  const steps = isId
    ? [
        'Memuat Keystore Terenkripsi...',
        'Menghubungkan ke Node Base L2...',
        'Sinkronisasi Live Smart Radar & DEX...',
        'Memverifikasi Keamanan Multi-Chain...'
      ]
    : [
        'Loading Encrypted Keystore...',
        'Connecting to Base L2 Nodes...',
        'Syncing Live Smart Radar & DEX...',
        'Verifying Multi-Chain Security...'
      ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 1800);
    return () => clearInterval(timer);
  }, [steps.length]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-gradient-to-b from-[#040814] via-[#060e20] to-[#040814] p-8 select-none overflow-hidden">
      {/* Background ambient radial blue glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-[#0052fe]/20 rounded-full blur-[100px] pointer-events-none" />

      {/* Top minimal brand tag */}
      <div className="w-full flex justify-between items-center pt-2 opacity-60">
        <span className="text-[10px] font-mono tracking-widest text-[#00f0ff] uppercase font-bold">
          Base L2 Native
        </span>
        <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-semibold">
          v6.4.0
        </span>
      </div>

      {/* Central Hero: Emblem + Brand Title + Bitget-style Progress */}
      <div className="flex flex-col items-center justify-center space-y-6 my-auto relative z-10">
        {/* Pulsing Emblem with Double Ring Aura */}
        <div className="relative group">
          {/* Outer glowing aura */}
          <div className="absolute -inset-4 bg-gradient-to-tr from-[#0052fe] to-[#00f0ff] rounded-full blur-xl opacity-40 animate-pulse" />
          
          {/* Outer ring */}
          <div className="relative p-1 rounded-full bg-gradient-to-tr from-[#0052fe]/60 via-[#00f0ff]/40 to-[#0052fe]/60 shadow-[0_0_35px_rgba(0,82,254,0.5)]">
            <BaseRockyLogo size={96} shape="circle" showGlow={false} />
          </div>

          {/* Sub-second online status beacon */}
          <div className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#00f0ff] border-2 border-[#040814] flex items-center justify-center shadow-lg shadow-[#00f0ff]/50">
            <div className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
          </div>
        </div>

        {/* Brand Typography */}
        <div className="text-center space-y-1 pt-2">
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-1.5">
            BaseRocky
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#0052fe]/30 border border-[#0052fe]/60 text-[#00f0ff] font-extrabold tracking-widest uppercase">
              Wallet
            </span>
          </h1>
          <p className="text-xs text-slate-400 font-medium tracking-wide">
            Decentralized • Non-Custodial • Base L2
          </p>
        </div>

        {/* Bitget-style Luminous Progress Bar */}
        <div className="w-48 pt-4 flex flex-col items-center space-y-3">
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden relative shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-transparent via-[#0052fe] to-[#00f0ff] rounded-full animate-[progress_1.6s_ease-in-out_infinite]"
              style={{
                width: '60%',
                animation: 'bitgetLoading 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite'
              }}
            />
          </div>

          {/* Dynamic Status Text */}
          <span className="text-[11px] font-mono font-medium text-slate-300 text-center tracking-wide h-4 transition-all duration-300">
            {statusMessage || steps[currentStep]}
          </span>
        </div>
      </div>

      {/* Footer Security Badges (Bitget style) */}
      <div className="flex flex-col items-center space-y-1.5 pb-2 text-center relative z-10 opacity-75">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold tracking-wide">
          <svg className="w-3.5 h-3.5 text-[#00f0ff]" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 1.944A11.954 11.954 0 012.166 5C2.056 5.649 2 6.319 2 7c0 5.225 3.34 9.67 8 11.317C14.66 16.67 18 12.225 18 7c0-.682-.057-1.35-.166-2.001A11.954 11.954 0 0110 1.944zM11 14a1 1 0 11-2 0 1 1 0 012 0zm0-7a1 1 0 10-2 0v3a1 1 0 102 0V7z" clipRule="evenodd" />
          </svg>
          <span>
            {isId ? 'Diamankan dengan Kriptografi Kelas Perangkat Keras' : 'Secured with Hardware-Grade Cryptography'}
          </span>
        </div>
        <span className="text-[10px] text-slate-500 font-mono tracking-widest uppercase">
          {isId ? 'BaseRocky Foundation • Sumber Terbuka Teraudit' : 'BaseRocky Foundation • Audited Open Source'}
        </span>
      </div>

      <style>{`
        @keyframes bitgetLoading {
          0% {
            transform: translateX(-100%);
          }
          50% {
            transform: translateX(60%);
          }
          100% {
            transform: translateX(200%);
          }
        }
      `}</style>
    </div>
  );
};
