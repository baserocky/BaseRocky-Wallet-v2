import React from 'react';
import { MultiplierOrb } from '../types';

interface SymbolIconProps {
  id: string;
  className?: string;
  isScatter?: boolean;
}

export const RockySlotIcon: React.FC<SymbolIconProps> = ({ id, className = 'w-12 h-12' }) => {
  switch (id) {
    case 'SCATTER':
      return (
        <div className={`relative flex flex-col items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]">
            <defs>
              <linearGradient id="scatGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#ca8a04" />
              </linearGradient>
              <linearGradient id="scatRobe" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
              <radialGradient id="halo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fde047" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#ca8a04" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* Golden divine halo */}
            <circle cx="50" cy="40" r="36" fill="url(#halo)" className="animate-pulse" />
            {/* Rocky Zeus Torso & Robe */}
            <path d="M25 72 Q50 62 75 72 L82 88 Q50 95 18 88 Z" fill="url(#scatRobe)" stroke="#fbbf24" strokeWidth="2" />
            {/* Golden Belt */}
            <rect x="36" y="72" width="28" height="6" rx="2" fill="url(#scatGold)" stroke="#78350f" strokeWidth="1" />
            <circle cx="50" cy="75" r="4" fill="#ef4444" />
            {/* Rocky Head (Champion Frog God) */}
            <ellipse cx="50" cy="44" rx="26" ry="20" fill="#10b981" stroke="#047857" strokeWidth="2.5" />
            {/* Rocky Big Eyes */}
            <circle cx="36" cy="30" r="9" fill="#fef08a" stroke="#047857" strokeWidth="2" />
            <circle cx="64" cy="30" r="9" fill="#fef08a" stroke="#047857" strokeWidth="2" />
            <circle cx="37" cy="29" r="4.5" fill="#0f172a" />
            <circle cx="63" cy="29" r="4.5" fill="#0f172a" />
            <circle cx="35" cy="27" r="1.5" fill="#ffffff" />
            <circle cx="61" cy="27" r="1.5" fill="#ffffff" />
            {/* Zeus Beard & Cheek */}
            <path d="M30 48 Q50 62 70 48" stroke="#047857" strokeWidth="2" fill="none" />
            {/* Zeus Laurel Wreath Crown */}
            <path d="M22 26 Q30 14 50 16 Q70 14 78 26" fill="none" stroke="url(#scatGold)" strokeWidth="4" strokeLinecap="round" />
            <polygon points="50,6 54,16 64,16 56,22 59,32 50,26 41,32 44,22 36,16 46,16" fill="url(#scatGold)" stroke="#78350f" strokeWidth="1" />
            {/* Lightning bolt in hand */}
            <polygon points="76,28 86,12 82,24 94,18 78,44 82,32" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" className="animate-pulse" />
          </svg>
          {/* Pragmatic SCATTER ribbon */}
          <div className="absolute -bottom-1.5 px-2 py-0.5 rounded bg-gradient-to-r from-red-600 via-amber-500 to-red-600 border border-amber-300 shadow-md">
            <span className="text-[8px] sm:text-[9px] font-black tracking-wider text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              SCATTER
            </span>
          </div>
        </div>
      );

    case 'ROCKY_CROWN':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(234,179,8,0.5)]">
            <defs>
              <linearGradient id="crownGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="40%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#a16207" />
              </linearGradient>
            </defs>
            {/* Crown Base */}
            <path d="M16 68 L84 68 L78 78 L22 78 Z" fill="url(#crownGold)" stroke="#78350f" strokeWidth="1.5" />
            {/* Crown Peaks */}
            <path d="M16 68 L14 36 L34 52 L50 24 L66 52 L86 36 L84 68 Z" fill="url(#crownGold)" stroke="#78350f" strokeWidth="2" />
            {/* Rocky Frog Center Emblem */}
            <circle cx="50" cy="56" r="10" fill="#10b981" stroke="#047857" strokeWidth="1.5" />
            <circle cx="46" cy="54" r="2.5" fill="#fef08a" />
            <circle cx="54" cy="54" r="2.5" fill="#fef08a" />
            {/* Jewels on peaks */}
            <circle cx="14" cy="35" r="4" fill="#ef4444" stroke="#ffffff" strokeWidth="1" />
            <circle cx="50" cy="23" r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="86" cy="35" r="4" fill="#a855f7" stroke="#ffffff" strokeWidth="1" />
          </svg>
        </div>
      );

    case 'HOURGLASS':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(56,189,248,0.5)]">
            <defs>
              <linearGradient id="glassGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#ca8a04" />
              </linearGradient>
              <linearGradient id="cyanSand" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>
            {/* Top & Bottom Gold Plates */}
            <rect x="22" y="16" width="56" height="8" rx="3" fill="url(#glassGold)" stroke="#78350f" strokeWidth="1.5" />
            <rect x="22" y="76" width="56" height="8" rx="3" fill="url(#glassGold)" stroke="#78350f" strokeWidth="1.5" />
            {/* Glass Body */}
            <path d="M28 24 Q36 50 48 50 Q36 50 28 76 L72 76 Q64 50 52 50 Q64 50 72 24 Z" fill="rgba(255,255,255,0.15)" stroke="url(#glassGold)" strokeWidth="2.5" />
            {/* Sands */}
            <path d="M34 32 Q50 48 66 32 Z" fill="url(#cyanSand)" />
            <path d="M34 74 Q50 60 66 74 Z" fill="url(#cyanSand)" />
            {/* Flow line */}
            <line x1="50" y1="48" x2="50" y2="62" stroke="#38bdf8" strokeWidth="2" strokeDasharray="3,2" />
          </svg>
        </div>
      );

    case 'RING':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(236,72,153,0.5)]">
            <defs>
              <linearGradient id="ringGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#854d0e" />
              </linearGradient>
            </defs>
            {/* Circular Ring Band */}
            <circle cx="50" cy="58" r="24" fill="none" stroke="url(#ringGold)" strokeWidth="8" />
            {/* Mount base */}
            <polygon points="34,38 66,38 60,46 40,46" fill="url(#ringGold)" stroke="#78350f" strokeWidth="1" />
            {/* Huge Pink Gemstone */}
            <polygon points="50,18 70,30 64,40 36,40 30,30" fill="#ec4899" stroke="#fda4af" strokeWidth="2" />
            {/* Facets */}
            <polygon points="50,18 58,30 42,30" fill="#f472b6" />
            <line x1="50" y1="18" x2="50" y2="40" stroke="#fbcfe8" strokeWidth="1.5" />
          </svg>
        </div>
      );

    case 'CHALICE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(245,158,11,0.5)]">
            <defs>
              <linearGradient id="chalGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>
            {/* Cup Base & Stem */}
            <ellipse cx="50" cy="82" rx="20" ry="6" fill="url(#chalGold)" stroke="#78350f" strokeWidth="1.5" />
            <rect x="46" y="58" width="8" height="24" fill="url(#chalGold)" stroke="#78350f" strokeWidth="1" />
            {/* Cup Bowl */}
            <path d="M26 24 Q24 58 50 58 Q76 58 74 24 Z" fill="url(#chalGold)" stroke="#78350f" strokeWidth="2" />
            {/* Nectar Liquid */}
            <ellipse cx="50" cy="25" rx="22" ry="5" fill="#38bdf8" />
            {/* Blue Sapphire gem on cup */}
            <circle cx="50" cy="42" r="4.5" fill="#3b82f6" stroke="#ffffff" strokeWidth="1" />
          </svg>
        </div>
      );

    case 'RED_GEM':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(239,68,68,0.5)]">
            <polygon points="50,14 84,34 84,68 50,88 16,68 16,34" fill="#dc2626" stroke="#fca5a5" strokeWidth="2.5" />
            <polygon points="50,24 74,38 74,64 50,78 26,64 26,38" fill="#ef4444" />
            <polygon points="50,24 50,78 26,38" fill="#f87171" opacity="0.6" />
          </svg>
        </div>
      );

    case 'PURPLE_GEM':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(168,85,247,0.5)]">
            <polygon points="50,86 16,24 84,24" fill="#9333ea" stroke="#d8b4fe" strokeWidth="2.5" />
            <polygon points="50,76 26,32 74,32" fill="#a855f7" />
            <line x1="50" y1="76" x2="50" y2="32" stroke="#e9d5ff" strokeWidth="2" />
          </svg>
        </div>
      );

    case 'YELLOW_GEM':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(234,179,8,0.5)]">
            <polygon points="50,12 88,50 50,88 12,50" fill="#ca8a04" stroke="#fef08a" strokeWidth="2.5" />
            <polygon points="50,22 78,50 50,78 22,50" fill="#eab308" />
            <polygon points="50,22 50,78 22,50" fill="#facc15" opacity="0.7" />
          </svg>
        </div>
      );

    case 'GREEN_GEM':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(16,185,129,0.5)]">
            <polygon points="50,14 86,84 14,84" fill="#059669" stroke="#6ee7b7" strokeWidth="2.5" />
            <polygon points="50,26 76,76 24,76" fill="#10b981" />
            <polygon points="50,26 50,76 24,76" fill="#34d399" opacity="0.7" />
          </svg>
        </div>
      );

    case 'BLUE_GEM':
    default:
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(59,130,246,0.5)]">
            <rect x="18" y="24" width="64" height="52" rx="6" fill="#2563eb" stroke="#93c5fd" strokeWidth="2.5" />
            <rect x="26" y="32" width="48" height="36" rx="4" fill="#3b82f6" />
            <polygon points="26,32 50,50 74,32" fill="#60a5fa" opacity="0.6" />
          </svg>
        </div>
      );
  }
};

/**
 * Winged Pragmatic Multiplier Orb
 */
export const PragmaticMultiplierOrb: React.FC<{ orb: MultiplierOrb }> = ({ orb }) => {
  const isMaxWin = orb.value >= 1000;

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none animate-bounce">
      <div className="relative flex items-center justify-center scale-90 sm:scale-100">
        <svg viewBox="0 0 120 70" className="w-20 sm:w-24 h-12 sm:h-14 drop-shadow-[0_0_12px_rgba(251,191,36,0.8)]">
          <defs>
            <linearGradient id="orbWings" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
            <radialGradient id={`sphereGrad-${orb.value}`} cx="40%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor={orb.color} />
              <stop offset="100%" stopColor="#000000" />
            </radialGradient>
          </defs>

          {/* Left Wing */}
          <path
            d="M42 35 C30 20, 10 22, 2 30 C12 36, 24 38, 40 40 Z"
            fill="url(#orbWings)"
            stroke="#78350f"
            strokeWidth="1.2"
          />
          <path
            d="M40 38 C28 32, 16 38, 8 46 C20 45, 30 44, 40 42 Z"
            fill="url(#orbWings)"
            stroke="#78350f"
            strokeWidth="1.2"
          />

          {/* Right Wing */}
          <path
            d="M78 35 C90 20, 110 22, 118 30 C108 36, 96 38, 80 40 Z"
            fill="url(#orbWings)"
            stroke="#78350f"
            strokeWidth="1.2"
          />
          <path
            d="M80 38 C92 32, 104 38, 112 46 C100 45, 90 44, 80 42 Z"
            fill="url(#orbWings)"
            stroke="#78350f"
            strokeWidth="1.2"
          />

          {/* Center Energy Sphere */}
          <circle
            cx="60"
            cy="35"
            r="20"
            fill={`url(#sphereGrad-${orb.value})`}
            stroke="#ffffff"
            strokeWidth="2.5"
            className="animate-pulse"
          />

          {/* Gold Ring around sphere */}
          <circle
            cx="60"
            cy="35"
            r="22"
            fill="none"
            stroke="url(#orbWings)"
            strokeWidth="2"
          />
        </svg>

        {/* Value Label */}
        <span
          className={`absolute font-black tracking-tight text-white select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
            isMaxWin ? 'text-[11px] sm:text-xs text-amber-200' : 'text-xs sm:text-sm'
          }`}
        >
          {orb.value}x
        </span>
      </div>
    </div>
  );
};

/**
 * Animated Rocky Zeus Mascot
 */
export const RockyZeusMascot: React.FC<{
  isStriking: boolean;
  isWinning: boolean;
  onPoseClick?: () => void;
}> = ({ isStriking, isWinning, onPoseClick }) => {
  return (
    <div
      onClick={onPoseClick}
      className={`relative w-28 sm:w-36 h-48 sm:h-56 cursor-pointer select-none transition-transform duration-300 ${
        isStriking ? 'scale-110' : 'hover:scale-105'
      }`}
    >
      {/* Lightning Aura background */}
      {isStriking && (
        <div className="absolute inset-0 bg-blue-500/30 blur-xl rounded-full animate-ping pointer-events-none" />
      )}

      {/* Floating Zeus Rocky Body */}
      <div className={`w-full h-full relative ${isStriking ? '' : 'animate-bounce'}`} style={{ animationDuration: '3s' }}>
        <svg viewBox="0 0 160 220" className="w-full h-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)]">
          <defs>
            <linearGradient id="godCape" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>
            <linearGradient id="goldToga" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="champGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#a16207" />
            </linearGradient>
          </defs>

          {/* Red Olympus Cape */}
          <path
            d="M40 70 Q10 120 20 190 Q80 200 140 190 Q150 120 120 70 Z"
            fill="url(#godCape)"
            stroke="#991b1b"
            strokeWidth="2"
          />

          {/* White Toga & Body */}
          <path
            d="M46 76 Q80 70 114 76 L122 170 Q80 180 38 170 Z"
            fill="url(#goldToga)"
            stroke="#cbd5e1"
            strokeWidth="2"
          />

          {/* Champion Gold Boxing Belt */}
          <rect x="42" y="128" width="76" height="18" rx="4" fill="url(#champGold)" stroke="#78350f" strokeWidth="2" />
          <circle cx="80" cy="137" r="7" fill="#10b981" stroke="#047857" strokeWidth="1" />
          <polygon points="80,132 82,135 86,136 83,138 84,142 80,140 76,142 77,138 74,136 78,135" fill="#fef08a" />

          {/* Rocky Frog Head */}
          <ellipse cx="80" cy="62" rx="34" ry="26" fill="#10b981" stroke="#047857" strokeWidth="3" />
          
          {/* Eyes with Zeus lightning glow */}
          <circle cx="62" cy="48" r="11" fill="#fef08a" stroke="#047857" strokeWidth="2.5" />
          <circle cx="98" cy="48" r="11" fill="#fef08a" stroke="#047857" strokeWidth="2.5" />
          <circle cx="63" cy="47" r="5" fill={isStriking ? '#38bdf8' : '#0f172a'} className={isStriking ? 'animate-ping' : ''} />
          <circle cx="97" cy="47" r="5" fill={isStriking ? '#38bdf8' : '#0f172a'} className={isStriking ? 'animate-ping' : ''} />
          <circle cx="60" cy="44" r="2" fill="#ffffff" />
          <circle cx="95" cy="44" r="2" fill="#ffffff" />

          {/* Zeus Golden Laurel Crown */}
          <path d="M48 40 Q62 26 80 28 Q98 26 112 40" fill="none" stroke="url(#champGold)" strokeWidth="5" strokeLinecap="round" />
          <polygon points="80,12 85,24 97,24 87,32 91,44 80,36 69,44 73,32 63,24 75,24" fill="url(#champGold)" stroke="#78350f" strokeWidth="1" />

          {/* Mouth Smile / Zeus expression */}
          {isWinning ? (
            <path d="M60 74 Q80 88 100 74" stroke="#047857" strokeWidth="3" fill="#ef4444" />
          ) : (
            <path d="M60 74 Q80 82 100 74" stroke="#047857" strokeWidth="2.5" fill="none" />
          )}

          {/* Left Hand: Raising Lightning Bolt when striking */}
          {isStriking ? (
            <g>
              <path d="M38 90 L10 50" stroke="#10b981" strokeWidth="10" strokeLinecap="round" />
              {/* Lightning Bolt */}
              <polygon
                points="12,40 24,10 18,32 36,22 14,64 20,46"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="1.5"
                className="animate-pulse"
              />
            </g>
          ) : (
            <circle cx="34" cy="98" r="8" fill="#10b981" stroke="#047857" strokeWidth="2" />
          )}

          {/* Right Hand: Boxing Glove / Ready Pose */}
          <circle cx="126" cy="98" r="9" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        </svg>

        {/* Lightning Bolt Arcing to Reels when Striking */}
        {isStriking && (
          <div className="absolute top-10 -left-12 sm:-left-20 pointer-events-none">
            <svg viewBox="0 0 100 60" className="w-24 sm:w-36 h-16 drop-shadow-[0_0_12px_#38bdf8]">
              <polyline
                points="90,10 60,30 70,35 40,55 50,58 10,75"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="4"
                strokeLinecap="round"
                className="animate-pulse"
              />
              <polyline
                points="90,10 60,30 70,35 40,55 50,58 10,75"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};
