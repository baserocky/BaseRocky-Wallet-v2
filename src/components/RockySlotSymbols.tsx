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
      // Chase Police Leader (Scatter)
      return (
        <div className={`relative flex flex-col items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]">
            <defs>
              <linearGradient id="chaseHat" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#2563eb" />
                <stop offset="100%" stopColor="#1e3a8a" />
              </linearGradient>
              <linearGradient id="chaseFur" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#b45309" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
              <linearGradient id="scatGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#ca8a04" />
              </linearGradient>
            </defs>

            {/* Glowing Police Halo */}
            <circle cx="50" cy="46" r="38" fill="rgba(59,130,246,0.25)" className="animate-pulse" />

            {/* German Shepherd Ears */}
            <polygon points="24,46 16,14 36,32" fill="url(#chaseFur)" stroke="#451a03" strokeWidth="2" />
            <polygon points="22,40 18,18 32,30" fill="#fbcfe8" />
            <polygon points="76,46 84,14 64,32" fill="url(#chaseFur)" stroke="#451a03" strokeWidth="2" />
            <polygon points="78,40 82,18 68,30" fill="#fbcfe8" />

            {/* Pup Head & Muzzle */}
            <ellipse cx="50" cy="50" rx="28" ry="24" fill="url(#chaseFur)" stroke="#451a03" strokeWidth="2.5" />
            <ellipse cx="50" cy="58" rx="16" ry="12" fill="#fde68a" stroke="#d97706" strokeWidth="1.5" />

            {/* Nose & Smile */}
            <ellipse cx="50" cy="54" rx="5" ry="3.5" fill="#0f172a" />
            <path d="M45 61 Q50 67 55 61" stroke="#0f172a" strokeWidth="2" fill="none" />

            {/* Big Expressive Eyes */}
            <ellipse cx="38" cy="44" rx="6.5" ry="8" fill="#ffffff" stroke="#451a03" strokeWidth="1.5" />
            <ellipse cx="62" cy="44" rx="6.5" ry="8" fill="#ffffff" stroke="#451a03" strokeWidth="1.5" />
            <circle cx="39" cy="44" r="4.5" fill="#854d0e" />
            <circle cx="61" cy="44" r="4.5" fill="#854d0e" />
            <circle cx="40" cy="43" r="2.5" fill="#0f172a" />
            <circle cx="60" cy="43" r="2.5" fill="#0f172a" />
            <circle cx="38" cy="41" r="1.5" fill="#ffffff" />
            <circle cx="59" cy="41" r="1.5" fill="#ffffff" />

            {/* Police Hat */}
            <path d="M26 34 Q50 20 74 34 L70 24 Q50 14 30 24 Z" fill="url(#chaseHat)" stroke="#172554" strokeWidth="2" />
            <ellipse cx="50" cy="33" rx="26" ry="5" fill="#0f172a" />
            
            {/* Golden Police Star Badge */}
            <polygon points="50,18 52,22 57,22 53,25 55,30 50,27 45,30 47,25 43,22 48,22" fill="url(#scatGold)" stroke="#78350f" strokeWidth="0.8" />
          </svg>

          {/* Pragmatic SCATTER ribbon */}
          <div className="absolute -bottom-1 px-2 py-0.5 rounded bg-gradient-to-r from-red-600 via-amber-500 to-red-600 border border-amber-300 shadow-md">
            <span className="text-[8px] sm:text-[9px] font-black tracking-wider text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              SCATTER
            </span>
          </div>
        </div>
      );

    case 'MARSHALL':
      // Marshall Firefighter Dalmatian
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(239,68,68,0.6)]">
            {/* Ears */}
            <path d="M26 44 C18 48, 14 68, 22 76 C28 72, 30 56, 28 44 Z" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
            <circle cx="20" cy="62" r="3.5" fill="#0f172a" />
            <path d="M74 44 C82 48, 86 68, 78 76 C72 72, 70 56, 72 44 Z" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />
            <circle cx="78" cy="58" r="4" fill="#0f172a" />

            {/* White Dalmatian Head */}
            <ellipse cx="50" cy="52" rx="27" ry="24" fill="#ffffff" stroke="#1e293b" strokeWidth="2.5" />
            {/* Dalmatian Spots */}
            <circle cx="34" cy="46" r="3.5" fill="#0f172a" />
            <circle cx="68" cy="48" r="4" fill="#0f172a" />
            <circle cx="60" cy="64" r="2.5" fill="#0f172a" />

            {/* Muzzle & Nose */}
            <ellipse cx="50" cy="60" rx="14" ry="10" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.5" />
            <ellipse cx="50" cy="56" rx="5" ry="3.5" fill="#0f172a" />
            <path d="M46 63 Q50 68 54 63" stroke="#0f172a" strokeWidth="2" fill="none" />

            {/* Blue Bright Eyes */}
            <ellipse cx="38" cy="44" rx="6" ry="7.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.5" />
            <ellipse cx="62" cy="44" rx="6" ry="7.5" fill="#ffffff" stroke="#1e293b" strokeWidth="1.5" />
            <circle cx="39" cy="44" r="4" fill="#38bdf8" />
            <circle cx="61" cy="44" r="4" fill="#38bdf8" />
            <circle cx="39" cy="44" r="2" fill="#0f172a" />
            <circle cx="61" cy="44" r="2" fill="#0f172a" />
            <circle cx="38" cy="42" r="1.5" fill="#ffffff" />
            <circle cx="60" cy="42" r="1.5" fill="#ffffff" />

            {/* Red Fire Helmet */}
            <path d="M24 34 Q50 16 76 34 L72 22 Q50 12 28 22 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
            <ellipse cx="50" cy="33" rx="27" ry="5" fill="#b91c1c" />
            {/* Yellow Fire Shield Badge */}
            <polygon points="50,18 56,23 54,31 46,31 44,23" fill="#facc15" stroke="#854d0e" strokeWidth="1" />
            <polygon points="50,22 52,26 48,26" fill="#ef4444" />
          </svg>
        </div>
      );

    case 'SKYE':
      // Skye Aviator Cockapoo
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(236,72,153,0.6)]">
            {/* Fluffy Cockapoo Ears */}
            <path d="M24 38 C14 44, 10 74, 22 84 C28 80, 32 60, 28 40 Z" fill="#fde68a" stroke="#d97706" strokeWidth="2" />
            <path d="M76 38 C86 44, 90 74, 78 84 C72 80, 68 60, 72 40 Z" fill="#fde68a" stroke="#d97706" strokeWidth="2" />

            {/* Fluffy Head */}
            <ellipse cx="50" cy="50" rx="27" ry="24" fill="#fef08a" stroke="#d97706" strokeWidth="2.5" />
            <ellipse cx="50" cy="58" rx="14" ry="10" fill="#fffbeb" stroke="#fde047" strokeWidth="1.5" />

            {/* Nose & Smile */}
            <ellipse cx="50" cy="55" rx="4.5" ry="3" fill="#831843" />
            <path d="M46 61 Q50 66 54 61" stroke="#831843" strokeWidth="2" fill="none" />

            {/* Big Magenta/Hazel Eyes */}
            <ellipse cx="38" cy="44" rx="6.5" ry="8" fill="#ffffff" stroke="#d97706" strokeWidth="1.5" />
            <ellipse cx="62" cy="44" rx="6.5" ry="8" fill="#ffffff" stroke="#d97706" strokeWidth="1.5" />
            <circle cx="39" cy="44" r="4.5" fill="#f43f5e" />
            <circle cx="61" cy="44" r="4.5" fill="#f43f5e" />
            <circle cx="39" cy="44" r="2.5" fill="#4c0519" />
            <circle cx="61" cy="44" r="2.5" fill="#4c0519" />
            <circle cx="38" cy="42" r="1.5" fill="#ffffff" />
            <circle cx="60" cy="42" r="1.5" fill="#ffffff" />

            {/* Pink Aviator Helmet & Goggles */}
            <path d="M26 32 Q50 18 74 32 L70 22 Q50 14 30 22 Z" fill="#ec4899" stroke="#9d174d" strokeWidth="2" />
            {/* Goggles */}
            <circle cx="40" cy="28" r="8" fill="#38bdf8" stroke="#f472b6" strokeWidth="2.5" />
            <circle cx="60" cy="28" r="8" fill="#38bdf8" stroke="#f472b6" strokeWidth="2.5" />
            <line x1="48" y1="28" x2="52" y2="28" stroke="#ec4899" strokeWidth="3" />
            <circle cx="41" cy="27" r="2" fill="#ffffff" />
            <circle cx="61" cy="27" r="2" fill="#ffffff" />
          </svg>
        </div>
      );

    case 'RUBBLE':
      // Rubble Construction Bulldog
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(234,179,8,0.6)]">
            {/* Bulldog Folded Ears */}
            <ellipse cx="22" cy="44" rx="7" ry="11" fill="#78350f" stroke="#451a03" strokeWidth="1.5" />
            <ellipse cx="78" cy="44" rx="7" ry="11" fill="#78350f" stroke="#451a03" strokeWidth="1.5" />

            {/* Bulldog Broad Head */}
            <ellipse cx="50" cy="54" rx="29" ry="24" fill="#b45309" stroke="#451a03" strokeWidth="2.5" />
            {/* White Muzzle patch */}
            <ellipse cx="50" cy="62" rx="18" ry="12" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />

            {/* Bulldog cute underbite/smile */}
            <ellipse cx="50" cy="57" rx="6" ry="4" fill="#0f172a" />
            <path d="M44 65 Q50 71 56 65" stroke="#0f172a" strokeWidth="2.5" fill="none" />
            {/* Tiny teeth */}
            <polygon points="46,65 47,62 48,65" fill="#ffffff" />
            <polygon points="52,65 53,62 54,65" fill="#ffffff" />

            {/* Hazel Brown Eyes */}
            <ellipse cx="37" cy="46" rx="6" ry="7.5" fill="#ffffff" stroke="#451a03" strokeWidth="1.5" />
            <ellipse cx="63" cy="46" rx="6" ry="7.5" fill="#ffffff" stroke="#451a03" strokeWidth="1.5" />
            <circle cx="38" cy="46" r="4" fill="#a16207" />
            <circle cx="62" cy="46" r="4" fill="#a16207" />
            <circle cx="38" cy="46" r="2" fill="#0f172a" />
            <circle cx="62" cy="46" r="2" fill="#0f172a" />
            <circle cx="37" cy="44" r="1.5" fill="#ffffff" />
            <circle cx="61" cy="44" r="1.5" fill="#ffffff" />

            {/* Yellow Construction Hardhat */}
            <path d="M22 36 Q50 14 78 36 L74 24 Q50 12 26 24 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="2" />
            <ellipse cx="50" cy="35" rx="28" ry="6" fill="#eab308" />
            {/* Black Hardhat center crest */}
            <rect x="46" y="18" width="8" height="14" rx="2" fill="#0f172a" />
          </svg>
        </div>
      );

    case 'ROCKY_PUP':
      // Rocky Eco-Pup
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(16,185,129,0.6)]">
            {/* Floppy Grey Ears */}
            <path d="M22 36 C14 44, 12 66, 22 72 C28 68, 30 50, 26 38 Z" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
            <path d="M78 36 C86 44, 88 66, 78 72 C72 68, 70 50, 74 38 Z" fill="#64748b" stroke="#334155" strokeWidth="1.5" />

            {/* Grey Pup Head with Eye Patch */}
            <ellipse cx="50" cy="50" rx="28" ry="24" fill="#94a3b8" stroke="#334155" strokeWidth="2.5" />
            {/* Rocky's distinctive left eye patch */}
            <circle cx="38" cy="44" r="11" fill="#475569" />

            {/* Muzzle */}
            <ellipse cx="50" cy="58" rx="14" ry="10" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" />
            <ellipse cx="50" cy="54" rx="5" ry="3.5" fill="#0f172a" />
            <path d="M46 61 Q50 66 54 61" stroke="#0f172a" strokeWidth="2" fill="none" />

            {/* Brown/Orange Eyes */}
            <ellipse cx="38" cy="44" rx="6" ry="7.5" fill="#ffffff" />
            <ellipse cx="62" cy="44" rx="6" ry="7.5" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
            <circle cx="39" cy="44" r="4" fill="#d97706" />
            <circle cx="61" cy="44" r="4" fill="#d97706" />
            <circle cx="39" cy="44" r="2" fill="#0f172a" />
            <circle cx="61" cy="44" r="2" fill="#0f172a" />
            <circle cx="38" cy="42" r="1.5" fill="#ffffff" />
            <circle cx="60" cy="42" r="1.5" fill="#ffffff" />

            {/* Green Recycling Cap (Backwards) */}
            <path d="M26 34 Q50 18 74 34 L70 24 Q50 12 30 24 Z" fill="#10b981" stroke="#047857" strokeWidth="2" />
            <ellipse cx="50" cy="33" rx="26" ry="5" fill="#059669" />
            {/* Recycling Logo on Cap */}
            <circle cx="50" cy="24" r="5" fill="#ffffff" />
            <path d="M48 22 L52 22 L50 26 Z" fill="#10b981" />
          </svg>
        </div>
      );

    case 'ZUMA':
      // Zuma Chocolate Lab
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_6px_rgba(249,115,22,0.6)]">
            {/* Floppy Lab Ears */}
            <ellipse cx="22" cy="48" rx="8" ry="14" fill="#5c2d12" stroke="#3b1d0c" strokeWidth="1.5" />
            <ellipse cx="78" cy="48" rx="8" ry="14" fill="#5c2d12" stroke="#3b1d0c" strokeWidth="1.5" />

            {/* Chocolate Lab Head */}
            <ellipse cx="50" cy="50" rx="27" ry="24" fill="#78350f" stroke="#3b1d0c" strokeWidth="2.5" />
            {/* Muzzle */}
            <ellipse cx="50" cy="58" rx="14" ry="10" fill="#92400e" stroke="#5c2d12" strokeWidth="1.5" />
            <ellipse cx="50" cy="54" rx="5" ry="3.5" fill="#0f172a" />
            <path d="M46 61 Q50 66 54 61" stroke="#0f172a" strokeWidth="2" fill="none" />

            {/* Green/Hazel Eyes */}
            <ellipse cx="38" cy="44" rx="6" ry="7.5" fill="#ffffff" stroke="#3b1d0c" strokeWidth="1.5" />
            <ellipse cx="62" cy="44" rx="6" ry="7.5" fill="#ffffff" stroke="#3b1d0c" strokeWidth="1.5" />
            <circle cx="39" cy="44" r="4" fill="#65a30d" />
            <circle cx="61" cy="44" r="4" fill="#65a30d" />
            <circle cx="39" cy="44" r="2" fill="#0f172a" />
            <circle cx="61" cy="44" r="2" fill="#0f172a" />
            <circle cx="38" cy="42" r="1.5" fill="#ffffff" />
            <circle cx="60" cy="42" r="1.5" fill="#ffffff" />

            {/* Orange Water Rescue Helmet */}
            <path d="M26 32 Q50 16 74 32 L70 20 Q50 10 30 20 Z" fill="#f97316" stroke="#c2410c" strokeWidth="2" />
            <ellipse cx="50" cy="31" rx="26" ry="5" fill="#ea580c" />
            {/* Silver Anchor Badge */}
            <circle cx="50" cy="22" r="4.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1" />
          </svg>
        </div>
      );

    case 'RED_BADGE':
      // Marshall Fire Flame Shield Badge
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(220,38,38,0.7)]">
            <polygon points="50,12 84,24 84,62 50,88 16,62 16,24" fill="#dc2626" stroke="#fca5a5" strokeWidth="2.5" />
            <polygon points="50,20 76,30 76,58 50,78 24,58 24,30" fill="#b91c1c" />
            {/* Flame Silhouette */}
            <path d="M50 32 Q62 48 50 68 Q46 62 42 64 Q38 52 50 32 Z" fill="#facc15" stroke="#ffffff" strokeWidth="1" />
          </svg>
        </div>
      );

    case 'PINK_BADGE':
      // Skye Aviator Wings Shield Badge
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(219,39,119,0.7)]">
            <polygon points="50,12 84,24 84,62 50,88 16,62 16,24" fill="#db2777" stroke="#fbcfe8" strokeWidth="2.5" />
            <polygon points="50,20 76,30 76,58 50,78 24,58 24,30" fill="#9d174d" />
            {/* Propeller / Wings */}
            <ellipse cx="50" cy="48" rx="6" ry="6" fill="#ffffff" />
            <ellipse cx="36" cy="48" rx="10" ry="4" fill="#ffffff" transform="rotate(-15 36 48)" />
            <ellipse cx="64" cy="48" rx="10" ry="4" fill="#ffffff" transform="rotate(15 64 48)" />
          </svg>
        </div>
      );

    case 'YELLOW_BADGE':
      // Rubble Construction Wrench Shield Badge
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(217,119,6,0.7)]">
            <polygon points="50,12 84,24 84,62 50,88 16,62 16,24" fill="#d97706" stroke="#fde68a" strokeWidth="2.5" />
            <polygon points="50,20 76,30 76,58 50,78 24,58 24,30" fill="#b45309" />
            {/* Wrench Symbol */}
            <path d="M40 38 L60 58 L54 64 L34 44 Z" fill="#ffffff" />
            <circle cx="36" cy="40" r="6" fill="#ffffff" />
            <circle cx="36" cy="40" r="3" fill="#b45309" />
          </svg>
        </div>
      );

    case 'GREEN_BADGE':
      // Rocky Recycling Shield Badge
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(5,150,105,0.7)]">
            <polygon points="50,12 84,24 84,62 50,88 16,62 16,24" fill="#059669" stroke="#a7f3d0" strokeWidth="2.5" />
            <polygon points="50,20 76,30 76,58 50,78 24,58 24,30" fill="#047857" />
            {/* Recycle Tri-Arrows */}
            <path d="M50 34 L56 42 L44 42 Z" fill="#ffffff" />
            <path d="M62 54 L62 64 L52 58 Z" fill="#ffffff" />
            <path d="M38 64 L38 54 L48 58 Z" fill="#ffffff" />
          </svg>
        </div>
      );

    case 'BLUE_BADGE':
    default:
      // Chase Police Star Shield Badge
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_5px_rgba(37,99,235,0.7)]">
            <polygon points="50,12 84,24 84,62 50,88 16,62 16,24" fill="#2563eb" stroke="#bfdbfe" strokeWidth="2.5" />
            <polygon points="50,20 76,30 76,58 50,78 24,58 24,30" fill="#1e40af" />
            {/* Police Star */}
            <polygon points="50,30 54,42 66,42 56,50 60,62 50,54 40,62 44,50 34,42 46,42" fill="#facc15" stroke="#ffffff" strokeWidth="1" />
          </svg>
        </div>
      );
  }
};

/**
 * Winged Pragmatic Multiplier Orb with Paw Patrol Golden Wings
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
 * Animated Paw Patrol Hero Mascot (Chase & Rocky Power Tag)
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
      {/* Lightning Pup-Pack Aura background */}
      {isStriking && (
        <div className="absolute inset-0 bg-blue-500/30 blur-xl rounded-full animate-ping pointer-events-none" />
      )}

      {/* Floating Pup Body */}
      <div className={`w-full h-full relative ${isStriking ? '' : 'animate-bounce'}`} style={{ animationDuration: '3s' }}>
        <svg viewBox="0 0 160 220" className="w-full h-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)]">
          <defs>
            <linearGradient id="pupPoliceBlue" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id="pupFur" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <linearGradient id="pupGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#a16207" />
            </linearGradient>
          </defs>

          {/* Wagging Tail */}
          <path
            d="M120 160 Q145 140 148 115"
            stroke="url(#pupFur)"
            strokeWidth="10"
            strokeLinecap="round"
            fill="none"
            className={isWinning ? 'animate-bounce' : ''}
          />

          {/* Blue Police Pup Body & Uniform */}
          <path
            d="M44 80 Q80 74 116 80 L122 170 Q80 180 38 170 Z"
            fill="url(#pupPoliceBlue)"
            stroke="#172554"
            strokeWidth="2.5"
          />

          {/* Pup Pack on Back */}
          <rect x="30" y="90" width="16" height="36" rx="4" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="2" />
          <circle cx="38" cy="100" r="4" fill={isStriking ? '#facc15' : '#93c5fd'} className={isStriking ? 'animate-ping' : ''} />

          {/* German Shepherd Ears */}
          <polygon points="50,46 36,12 66,32" fill="url(#pupFur)" stroke="#451a03" strokeWidth="2.5" />
          <polygon points="48,40 40,16 60,30" fill="#fbcfe8" />
          <polygon points="110,46 124,12 94,32" fill="url(#pupFur)" stroke="#451a03" strokeWidth="2.5" />
          <polygon points="112,40 120,16 100,30" fill="#fbcfe8" />

          {/* Pup Head */}
          <ellipse cx="80" cy="56" rx="34" ry="26" fill="url(#pupFur)" stroke="#451a03" strokeWidth="3" />
          {/* Muzzle */}
          <ellipse cx="80" cy="66" rx="18" ry="13" fill="#fde68a" stroke="#d97706" strokeWidth="1.5" />
          <ellipse cx="80" cy="61" rx="6" ry="4" fill="#0f172a" />
          <path d="M74 69 Q80 76 86 69" stroke="#0f172a" strokeWidth="2.5" fill="none" />

          {/* Expressive Eyes */}
          <circle cx="64" cy="48" r="9" fill="#ffffff" stroke="#451a03" strokeWidth="2" />
          <circle cx="96" cy="48" r="9" fill="#ffffff" stroke="#451a03" strokeWidth="2" />
          <circle cx="65" cy="48" r="5" fill="#854d0e" />
          <circle cx="95" cy="48" r="5" fill="#854d0e" />
          <circle cx="65" cy="48" r="2.5" fill="#0f172a" />
          <circle cx="95" cy="48" r="2.5" fill="#0f172a" />
          <circle cx="63" cy="46" r="1.5" fill="#ffffff" />
          <circle cx="93" cy="46" r="1.5" fill="#ffffff" />

          {/* Police Hat */}
          <path d="M50 36 Q80 20 110 36 L106 24 Q80 14 54 24 Z" fill="#1e3a8a" stroke="#172554" strokeWidth="2" />
          <ellipse cx="80" cy="35" rx="30" ry="6" fill="#0f172a" />
          <polygon points="80,18 83,23 88,23 84,26 86,31 80,28 74,31 76,26 72,23 77,23" fill="url(#pupGold)" />

          {/* Paw Patrol Shield Tag on Collar */}
          <polygon points="80,124 94,136 94,156 80,170 66,156 66,136" fill="#2563eb" stroke="url(#pupGold)" strokeWidth="2.5" />
          <circle cx="80" cy="146" r="6" fill="#facc15" />

          {/* Paws */}
          <circle cx="56" cy="180" r="12" fill="url(#pupFur)" stroke="#451a03" strokeWidth="2" />
          <circle cx="104" cy="180" r="12" fill="url(#pupFur)" stroke="#451a03" strokeWidth="2" />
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
