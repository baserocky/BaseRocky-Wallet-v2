import React from 'react';

interface StockLogoProps {
  symbol: string;
  size?: number;
  className?: string;
}

export const StockLogo: React.FC<StockLogoProps> = ({ symbol, size = 38, className = '' }) => {
  const sym = (symbol || '').toUpperCase().trim();

  // Custom vector logos for iconic stocks
  switch (sym) {
    case 'QQQ':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#0a3880] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#1b4b9b]/40 relative overflow-hidden ${className}`}
        >
          {/* Invesco stylized mountain / sail */}
          <svg viewBox="0 0 32 32" className="w-5 h-5 fill-white">
            <path d="M16 6 L26 24 L6 24 Z" fill="#ffffff" />
            <path d="M16 11 L23 23 L16 23 Z" fill="#00d8e6" opacity="0.9" />
          </svg>
        </div>
      );

    case 'SPY':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#005f54] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#00897b]/40 ${className}`}
        >
          <div className="text-[10px] font-black tracking-tighter text-emerald-100 font-sans">
            SPDR
          </div>
        </div>
      );

    case 'NVDA':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#0f2e08] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#76b900]/40 ${className}`}
        >
          {/* NVIDIA claw/eye logo */}
          <svg viewBox="0 0 32 32" className="w-5 h-5">
            <path
              d="M8 16 C8 10 13 7 19 7 C21 7 23 8 24 9 L21 11 C20 10.5 19 10 18 10 C14 10 11 12.5 11 16 C11 19.5 14 22 18 22 C20 22 21.5 21 22 20 L24 22 C22.5 23.5 20.5 25 18 25 C12 25 8 22 8 16 Z"
              fill="#76b900"
            />
            <circle cx="16" cy="16" r="3" fill="#ffffff" />
          </svg>
        </div>
      );

    case 'MU':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#004780] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#0066b3]/40 ${className}`}
        >
          <span className="text-[9px] font-black tracking-tight text-white font-sans italic">
            Micron
          </span>
        </div>
      );

    case 'AMD':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#141820] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#303848] ${className}`}
        >
          {/* AMD arrow motif */}
          <svg viewBox="0 0 32 32" className="w-5 h-5 fill-white">
            <path d="M7 7 L16 7 L16 11 L11 11 L11 16 L7 16 Z" fill="#ffffff" />
            <path d="M25 7 L25 16 L21 16 L21 11 L16 11 L16 7 Z" fill="#00f0ff" />
            <path d="M16 16 L21 16 L21 21 L16 21 Z" fill="#ffffff" />
          </svg>
        </div>
      );

    case 'SPCX':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#070b14] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#1e2a3c] ${className}`}
        >
          {/* SpaceX rocket circle */}
          <span className="text-[8px] font-black tracking-tight text-slate-100 font-mono">
            SPACEX
          </span>
        </div>
      );

    case 'AAPL':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#18181b] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#27272a] ${className}`}
        >
          {/* Apple icon */}
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white">
            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.84c.64-.78 1.08-1.87.96-2.96-.93.04-2.07.62-2.73 1.4-.58.67-1.09 1.77-.95 2.84 1.05.08 2.11-.53 2.72-1.28z" />
          </svg>
        </div>
      );

    case 'SNDK':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#800000] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#b30000]/40 ${className}`}
        >
          <span className="text-[9px] font-black tracking-tighter text-white font-sans">
            SanDisk
          </span>
        </div>
      );

    case 'TSLA':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#700000] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#990000]/40 ${className}`}
        >
          <span className="text-xs font-black tracking-tight text-white font-mono">
            T
          </span>
        </div>
      );

    case 'MSFT':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#0a1e36] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#143d6e] ${className}`}
        >
          <div className="grid grid-cols-2 gap-0.5">
            <span className="w-1.5 h-1.5 bg-[#f25022] rounded-xs" />
            <span className="w-1.5 h-1.5 bg-[#7fba00] rounded-xs" />
            <span className="w-1.5 h-1.5 bg-[#00a4ef] rounded-xs" />
            <span className="w-1.5 h-1.5 bg-[#ffb900] rounded-xs" />
          </div>
        </div>
      );

    case 'GOOGL':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#0c1b33] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#1c3968] ${className}`}
        >
          <span className="text-xs font-extrabold text-[#4285f4] font-sans">
            G
          </span>
        </div>
      );

    case 'AMZN':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#201505] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#52370d] ${className}`}
        >
          <span className="text-[10px] font-extrabold text-[#ff9900] font-sans">
            a
          </span>
        </div>
      );

    case 'META':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#062c5e] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#0d4ea3] ${className}`}
        >
          {/* Infinity loop */}
          <span className="text-sm font-black text-[#0080fb]">
            ∞
          </span>
        </div>
      );

    case 'COIN':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#003cb3] flex items-center justify-center text-white shrink-0 shadow-sm border border-[#0055ff]/40 ${className}`}
        >
          <span className="text-xs font-black text-white font-mono">
            C
          </span>
        </div>
      );

    case 'GLD':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#4a3400] flex items-center justify-center text-amber-300 shrink-0 shadow-sm border border-[#8a6200]/50 ${className}`}
        >
          <span className="text-xs">🥇</span>
        </div>
      );

    case 'SLV':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#334155] flex items-center justify-center text-slate-200 shrink-0 shadow-sm border border-[#64748b]/50 ${className}`}
        >
          <span className="text-xs">🥈</span>
        </div>
      );

    case 'USO':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#0c2a2a] flex items-center justify-center text-teal-300 shrink-0 shadow-sm border border-[#115e59]/50 ${className}`}
        >
          <span className="text-xs">🛢️</span>
        </div>
      );

    case 'TLT':
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#063327] flex items-center justify-center text-emerald-300 shrink-0 shadow-sm border border-[#047857]/50 ${className}`}
        >
          <span className="text-xs">🏛️</span>
        </div>
      );

    default:
      return (
        <div
          style={{ width: size, height: size }}
          className={`rounded-full bg-[#16202c] flex items-center justify-center text-white font-mono font-bold text-xs shrink-0 border border-[#233144] ${className}`}
        >
          {sym.slice(0, 3)}
        </div>
      );
  }
};
