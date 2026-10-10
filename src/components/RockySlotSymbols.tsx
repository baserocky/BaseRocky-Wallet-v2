import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Zap, Award, Coins, Flame, Trophy } from 'lucide-react';
import { MultiplierOrb } from '../types';

// High-resolution realistic 3D CGI slot assets
import ROCKY_PUP_3D from '../assets/images/rocky_pup_3d_1791626748680.jpg';
import ROCKY_SCATTER_3D from '../assets/images/rocky_scatter_3d_1791626760871.jpg';
import CHASE_POLICE_3D from '../assets/images/chase_police_3d_1791626774897.jpg';
import ROCKY_CROWN_3D from '../assets/images/rocky_crown_3d_1791626786198.jpg';
import MARSHALL_FIRE_3D from '../assets/images/marshall_fire_3d_1791626825877.jpg';
import SKYE_FLY_3D from '../assets/images/skye_fly_3d_1791626837396.jpg';
import RUBBLE_DIGGER_3D from '../assets/images/rubble_digger_3d_1791626851799.jpg';
import ROCKY_BELT_3D from '../assets/images/rocky_belt_3d_1791626895981.jpg';
import ROCKY_BADGE_3D from '../assets/images/rocky_badge_3d_1791626945514.jpg';

interface SymbolIconProps {
  id: string;
  className?: string;
  isScatter?: boolean;
}

export const RockySlotIcon: React.FC<SymbolIconProps> = ({ id, className = 'w-12 h-12' }) => {
  switch (id) {
    // ==========================================
    // 3D/5D ROCKY REAL GAME SYMBOLS (PHOTOREALISTIC OCTANE RENDERS)
    // ==========================================
    case 'SCATTER':
    case 'ROCKY_SCATTER':
    case 'ZEUS_SCATTER':
      return (
        <div className={`relative flex flex-col items-center justify-center ${className} select-none group`}>
          <div className="relative w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-amber-600 via-yellow-300 to-amber-500 shadow-[0_0_15px_rgba(250,204,21,0.9)] border-2 border-yellow-200">
            <img
              src={ROCKY_SCATTER_3D}
              alt="Rocky Scatter 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110 drop-shadow-lg"
            />
          </div>
          {/* Scatter Label Plate */}
          <div className="absolute -bottom-1.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-600 border border-yellow-100 shadow-lg shadow-black/80 z-10">
            <span className="text-[7.5px] sm:text-[8.5px] font-black tracking-widest text-red-950 block leading-none drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]">
              SCATTER
            </span>
          </div>
        </div>
      );

    case 'ROCKY_PUP':
    case 'ROCKY':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-emerald-600 via-green-300 to-teal-500 shadow-[0_0_12px_rgba(16,185,129,0.8)] border border-emerald-300">
            <img
              src={ROCKY_PUP_3D}
              alt="Rocky Pup 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    case 'CHASE':
    case 'CHASE_POLICE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-blue-700 via-sky-300 to-indigo-600 shadow-[0_0_12px_rgba(59,130,246,0.8)] border border-sky-300">
            <img
              src={CHASE_POLICE_3D}
              alt="Chase Police 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    case 'MARSHALL':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-red-700 via-rose-300 to-orange-600 shadow-[0_0_12px_rgba(239,68,68,0.8)] border border-rose-300">
            <img
              src={MARSHALL_FIRE_3D}
              alt="Marshall Fire 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    case 'SKYE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-pink-700 via-fuchsia-300 to-rose-500 shadow-[0_0_12px_rgba(236,72,153,0.8)] border border-pink-300">
            <img
              src={SKYE_FLY_3D}
              alt="Skye Flying 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    case 'RUBBLE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-amber-700 via-yellow-300 to-orange-500 shadow-[0_0_12px_rgba(234,179,8,0.8)] border border-yellow-300">
            <img
              src={RUBBLE_DIGGER_3D}
              alt="Rubble Digger 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    case 'CROWN':
    case 'ROCKY_CROWN':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-yellow-600 via-amber-200 to-yellow-500 shadow-[0_0_14px_rgba(234,179,8,0.9)] border border-amber-300">
            <img
              src={ROCKY_CROWN_3D}
              alt="Rocky Crown 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    case 'ROCKY_BELT':
    case 'HOURGLASS': // mapped fallback
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-emerald-700 via-teal-300 to-cyan-600 shadow-[0_0_12px_rgba(16,185,129,0.8)] border border-emerald-400">
            <img
              src={ROCKY_BELT_3D}
              alt="Rocky Tool Belt 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    case 'ROCKY_BADGE':
    case 'RING': // mapped fallback
      return (
        <div className={`relative flex items-center justify-center ${className} select-none group`}>
          <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-yellow-500 via-emerald-300 to-amber-600 shadow-[0_0_12px_rgba(16,185,129,0.85)] border border-yellow-300">
            <img
              src={ROCKY_BADGE_3D}
              alt="Rocky Diamond Badge 3D"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
            />
          </div>
        </div>
      );

    // ==========================================
    // 3D FACETED GEMS (OLYMPUS & 5D GAME GEMS)
    // ==========================================
    case 'RED_GEM':
    case 'RED_BADGE':
    case 'CHALICE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(239,68,68,0.9)]">
            <defs>
              <linearGradient id="redGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fecaca" />
                <stop offset="30%" stopColor="#ef4444" />
                <stop offset="70%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#450a0a" />
              </linearGradient>
            </defs>
            {/* 3D Ruby Hexagon Gem with Bevels */}
            <polygon points="50,8 90,30 90,70 50,92 10,70 10,30" fill="url(#redGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,22 76,38 76,62 50,78 24,62 24,38" fill="#dc2626" stroke="#fecaca" strokeWidth="1.2" opacity="0.9" />
            <polygon points="50,8 90,30 76,38 50,22" fill="#ffffff" opacity="0.5" />
            <polygon points="10,30 50,8 50,22 24,38" fill="#ffffff" opacity="0.3" />
          </svg>
        </div>
      );

    case 'PURPLE_GEM':
    case 'PINK_BADGE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(168,85,247,0.9)]">
            <defs>
              <linearGradient id="purpleGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f3e8ff" />
                <stop offset="30%" stopColor="#c084fc" />
                <stop offset="70%" stopColor="#7e22ce" />
                <stop offset="100%" stopColor="#3b0764" />
              </linearGradient>
            </defs>
            {/* 3D Faceted Amethyst Gem */}
            <polygon points="50,10 88,38 74,88 26,88 12,38" fill="url(#purpleGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,26 74,44 64,76 36,76 26,44" fill="#9333ea" stroke="#f3e8ff" strokeWidth="1.2" opacity="0.9" />
            <polygon points="50,10 88,38 74,44 50,26" fill="#ffffff" opacity="0.5" />
            <polygon points="12,38 50,10 50,26 26,44" fill="#ffffff" opacity="0.35" />
          </svg>
        </div>
      );

    case 'YELLOW_GEM':
    case 'YELLOW_BADGE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(234,179,8,0.9)]">
            <defs>
              <linearGradient id="yellowGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fffbeb" />
                <stop offset="35%" stopColor="#fde047" />
                <stop offset="70%" stopColor="#ca8a04" />
                <stop offset="100%" stopColor="#713f12" />
              </linearGradient>
            </defs>
            <polygon points="50,12 88,32 88,68 50,88 12,68 12,32" fill="url(#yellowGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,26 76,40 76,60 50,74 24,60 24,40" fill="#eab308" stroke="#ffffff" strokeWidth="1.2" opacity="0.85" />
            <polygon points="50,12 88,32 76,40 50,26" fill="#ffffff" opacity="0.55" />
          </svg>
        </div>
      );

    case 'GREEN_GEM':
    case 'GREEN_BADGE':
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(16,185,129,0.9)]">
            <defs>
              <linearGradient id="greenGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ecfdf5" />
                <stop offset="30%" stopColor="#34d399" />
                <stop offset="70%" stopColor="#059669" />
                <stop offset="100%" stopColor="#064e3b" />
              </linearGradient>
            </defs>
            <polygon points="10,20 90,20 50,88" fill="url(#greenGem3D)" stroke="#fef08a" strokeWidth="2.5" />
            <polygon points="22,28 78,28 50,72" fill="#059669" stroke="#ffffff" strokeWidth="1.2" opacity="0.9" />
            <polygon points="10,20 90,20 78,28 22,28" fill="#ffffff" opacity="0.6" />
          </svg>
        </div>
      );

    case 'BLUE_GEM':
    case 'BLUE_BADGE':
    default:
      return (
        <div className={`relative flex items-center justify-center ${className} select-none`}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(59,130,246,0.9)]">
            <defs>
              <linearGradient id="blueGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#eff6ff" />
                <stop offset="35%" stopColor="#60a5fa" />
                <stop offset="70%" stopColor="#1d4ed8" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
            </defs>
            <polygon points="50,10 90,50 50,90 10,50" fill="url(#blueGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,26 74,50 50,74 26,50" fill="#2563eb" stroke="#ffffff" strokeWidth="1.2" opacity="0.85" />
            <polygon points="50,10 90,50 74,50 50,26" fill="#ffffff" opacity="0.5" />
          </svg>
        </div>
      );
  }
};

/**
 * 3D/5D Pragmatic Winged Multiplier Orb (Green, Blue, Purple, Fire Red, Golden Maxwin)
 */
export const PragmaticMultiplierOrb: React.FC<{ orb: MultiplierOrb }> = ({ orb }) => {
  const isMaxWin = orb.value >= 1000;

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none animate-bounce">
      <div className="relative flex items-center justify-center scale-90 sm:scale-100">
        <svg viewBox="0 0 120 70" className="w-20 sm:w-24 h-12 sm:h-14 drop-shadow-[0_0_14px_rgba(250,204,21,0.95)]">
          <defs>
            <linearGradient id={`orbWings-${orb.value}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="40%" stopColor="#fde047" />
              <stop offset="80%" stopColor="#ca8a04" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <radialGradient id={`sphereGrad-${orb.value}-${orb.color.replace('#', '')}`} cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor={orb.color} />
              <stop offset="85%" stopColor="#000000" />
            </radialGradient>
          </defs>

          {/* Left Wing (Divine Golden Feathers) */}
          <path
            d="M44 35 C32 18, 10 20, 2 30 C12 36, 24 38, 42 40 Z"
            fill={`url(#orbWings-${orb.value})`}
            stroke="#78350f"
            strokeWidth="1.2"
          />
          <path
            d="M42 38 C28 32, 16 38, 8 46 C20 45, 30 44, 42 42 Z"
            fill={`url(#orbWings-${orb.value})`}
            stroke="#78350f"
            strokeWidth="1.2"
          />

          {/* Right Wing */}
          <path
            d="M76 35 C88 18, 110 20, 118 30 C108 36, 96 38, 78 40 Z"
            fill={`url(#orbWings-${orb.value})`}
            stroke="#78350f"
            strokeWidth="1.2"
          />
          <path
            d="M78 38 C92 32, 104 38, 112 46 C100 45, 90 44, 78 42 Z"
            fill={`url(#orbWings-${orb.value})`}
            stroke="#78350f"
            strokeWidth="1.2"
          />

          {/* Center Pulsating Energy Sphere */}
          <circle
            cx="60"
            cy="35"
            r="20"
            fill={`url(#sphereGrad-${orb.value}-${orb.color.replace('#', '')})`}
            stroke="#ffffff"
            strokeWidth="2.5"
            className="animate-pulse"
          />

          {/* Gold Sunburst Ring around Sphere */}
          <circle
            cx="60"
            cy="35"
            r="22"
            fill="none"
            stroke={`url(#orbWings-${orb.value})`}
            strokeWidth="2.5"
          />
        </svg>

        {/* Value Label */}
        <span
          className={`absolute font-black tracking-tight text-white select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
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
 * 3D Rocky Mascot Hero (Companion beside reels with lightning strikes)
 */
export const ZeusOlympusMascot: React.FC<{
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
      {/* Thunder Flash Aura background when striking */}
      {isStriking && (
        <div className="absolute inset-0 bg-emerald-400/35 blur-2xl rounded-full animate-ping pointer-events-none" />
      )}

      {/* Floating 3D Rocky Card & Aura */}
      <div className={`w-full h-full relative flex flex-col items-center justify-center ${isStriking ? '' : 'animate-zeus-float'}`}>
        <div className="relative w-28 sm:w-32 h-36 sm:h-44 rounded-3xl overflow-hidden border-2 border-emerald-400 shadow-[0_10px_30px_rgba(0,0,0,0.85)] p-1 bg-gradient-to-b from-emerald-500/30 via-slate-900 to-black">
          <img
            src={ROCKY_PUP_3D}
            alt="Rocky 3D Mascot"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-2xl"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end justify-center pb-2">
            <span className="text-[10px] sm:text-xs font-black tracking-wider text-emerald-300 drop-shadow-md uppercase">
              {isStriking ? '⚡ PETIR 500x!' : isWinning ? '🏆 MAXWIN!' : 'ROCKY HERO 3D'}
            </span>
          </div>
        </div>

        {/* Lightning Bolt Arcing to Reels when Striking */}
        {isStriking && (
          <div className="absolute top-8 -left-16 sm:-left-24 pointer-events-none z-30">
            <svg viewBox="0 0 120 70" className="w-28 sm:w-40 h-20 drop-shadow-[0_0_15px_#10b981]">
              <polyline
                points="110,15 80,35 90,40 50,60 60,65 10,85"
                fill="none"
                stroke="#10b981"
                strokeWidth="5"
                strokeLinecap="round"
                className="animate-pulse"
              />
              <polyline
                points="110,15 80,35 90,40 50,60 60,65 10,85"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

// Aliases
export const RockyZeusMascot = ZeusOlympusMascot;
