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
          <svg viewBox="0 0 100 100" className="w-full h-full">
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
          <svg viewBox="0 0 100 100" className="w-full h-full">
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
          <svg viewBox="0 0 100 100" className="w-full h-full">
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
          <svg viewBox="0 0 100 100" className="w-full h-full">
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
          <svg viewBox="0 0 100 100" className="w-full h-full">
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
export const PragmaticMultiplierOrb: React.FC<{
  orb: MultiplierOrb;
  isDropping?: boolean;
  isCollecting?: boolean;
}> = ({ orb, isDropping = false, isCollecting = false }) => {
  const isMaxWin = orb.value >= 1000;

  return (
    <div
      className={`absolute inset-0 z-20 flex items-center justify-center pointer-events-none ${
        isDropping
          ? 'animate-multiplier-comet'
          : isCollecting
          ? 'animate-pulse scale-110 drop-shadow-[0_0_20px_rgba(250,204,21,1)]'
          : 'animate-bounce'
      }`}
    >
      {/* Impact shockwave on landing */}
      {isDropping && (
        <div className="absolute w-20 h-20 rounded-full border-2 border-yellow-300 animate-shockwave pointer-events-none" />
      )}

      {/* Fiery electric glow aura */}
      <div
        className="absolute w-14 h-14 rounded-full blur-md opacity-75 pointer-events-none"
        style={{ backgroundColor: orb.color }}
      />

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
 * Real Pragmatic Play Pecah (Shatter Explosion Particles - Lightweight GPU Accelerated)
 */
export const ShatterParticleExplosion: React.FC<{
  color?: string;
  winAmount?: number;
}> = ({ color = '#facc15', winAmount }) => {
  return (
    <div className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center overflow-visible">
      {/* Expanding Shockwave Ring */}
      <div
        className="absolute w-14 h-14 rounded-full border border-yellow-300 animate-shockwave pointer-events-none"
        style={{ borderColor: color }}
      />

      {/* 4 Crisp Flying Shards */}
      {[0, 90, 180, 270].map((deg, i) => {
        const rad = (deg * Math.PI) / 180;
        const tx = Math.round(Math.cos(rad) * 24);
        const ty = Math.round(Math.sin(rad) * 24);
        return (
          <div
            key={i}
            className="absolute w-1.5 h-1.5 rounded-full pointer-events-none"
            style={{
              backgroundColor: color,
              transform: `translate3d(${tx}px, ${ty}px, 0)`,
              animation: 'realPecahShatter 0.38s ease-out forwards',
            }}
          />
        );
      })}

      {/* Floating win tag e.g. +12.50 */}
      {winAmount !== undefined && winAmount > 0 && (
        <div className="absolute -top-3 z-40 animate-win-tag px-1.5 py-0.5 rounded-full bg-black/90 border border-yellow-400 shadow-lg text-yellow-300 font-mono font-black text-[9px] sm:text-[10px] whitespace-nowrap">
          +{winAmount.toFixed(2)}
        </div>
      )}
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
      className={`relative w-36 sm:w-44 h-56 sm:h-64 cursor-pointer select-none transition-transform duration-300 ${
        isStriking ? 'scale-110' : 'hover:scale-105'
      }`}
    >
      {/* Thunder Flash Aura background when striking */}
      {isStriking && (
        <div className="absolute inset-0 bg-emerald-400/30 rounded-full animate-pulse pointer-events-none" />
      )}

      {/* Floating 3D Rocky Card & Aura */}
      <div className={`w-full h-full relative flex flex-col items-center justify-center ${isStriking ? '' : 'animate-zeus-float'}`}>
        <div className="relative w-32 sm:w-40 h-44 sm:h-54 rounded-3xl overflow-hidden border-2 border-emerald-400/80 shadow-[0_12px_35px_rgba(0,0,0,0.9)] p-1 bg-gradient-to-b from-emerald-500/40 via-slate-900 to-black">
          <img
            src={ROCKY_PUP_3D}
            alt="Rocky 3D Mascot"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-2xl"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent flex items-end justify-center pb-2">
            <span className="text-[11px] sm:text-xs font-black tracking-wider text-emerald-300 drop-shadow-md uppercase">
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

export const RockyZeusMascot = ZeusOlympusMascot;

/**
 * Large Full-size Rocky 3D Hero Showcase for Intro/Splash Screen
 */
export const RockyHeroFullSplash: React.FC<{
  className?: string;
}> = ({ className = '' }) => {
  return (
    <div className={`relative flex flex-col items-center justify-center select-none ${className}`}>
      {/* Radiant Glowing Sunburst & Particle Aura */}
      <div className="absolute -inset-4 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-400/40 via-emerald-500/25 to-transparent blur-3xl pointer-events-none rounded-full animate-pulse" />

      {/* Outer Golden Ring / Shield Portal - Large Full Size */}
      <div className="relative w-56 h-56 sm:w-64 sm:h-64 md:w-72 md:h-72 rounded-[32px] p-2 bg-gradient-to-tr from-amber-600 via-yellow-300 to-emerald-500 shadow-[0_0_50px_rgba(250,204,21,0.65)] border-2 border-yellow-200/90 animate-zeus-float">
        {/* Inner container with realistic 3D shadow */}
        <div className="relative w-full h-full rounded-[24px] overflow-hidden bg-[#070b14] border border-amber-400/50 shadow-inner">
          <img
            src={ROCKY_PUP_3D}
            alt="Rocky 3D Full Hero"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-500"
          />

          {/* Glass reflection highlight */}
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent pointer-events-none" />

          {/* Corner Golden Ornaments */}
          <div className="absolute top-2.5 left-2.5 text-yellow-300 text-sm filter drop-shadow-[0_0_8px_#facc15]">✦</div>
          <div className="absolute top-2.5 right-2.5 text-yellow-300 text-sm filter drop-shadow-[0_0_8px_#facc15]">✦</div>

          {/* Bottom Character Banner */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent pt-8 pb-3 px-3 flex flex-col items-center justify-center">
            <span className="text-xs sm:text-sm font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-emerald-300 to-yellow-400 uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,1)]">
              GATES OF ROCKY 3D
            </span>
            <span className="text-[9px] sm:text-[10px] font-mono font-bold text-amber-300/90 tracking-wider">
              10.000x MAXWIN • 5D OCTANE CASINO
            </span>
          </div>
        </div>

        {/* Floating Lightning Bolt Accents */}
        <div className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center text-base shadow-[0_0_18px_#facc15] border border-yellow-100 animate-bounce">
          ⚡
        </div>
        <div
          className="absolute -bottom-3 -left-3 w-9 h-9 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-base shadow-[0_0_18px_#10b981] border border-emerald-100 animate-bounce"
          style={{ animationDelay: '0.6s' }}
        >
          🐾
        </div>
      </div>
    </div>
  );
};

export type WinCelebrationTier = 'BIG_WIN' | 'MEGA_WIN' | 'SUPER_WIN' | 'SENSASIONAL';

export interface PragmaticWinCelebrationProps {
  isOpen: boolean;
  tier: WinCelebrationTier;
  payoutAmount: number;
  multiplier: number;
  tokenSymbol: string;
  isId: boolean;
  onClose: () => void;
}

/**
 * Pragmatic Play Authentic Slot Celebration Screen (BIG WIN / MEGA WIN / SUPER WIN / SENSASIONAL)
 */
export const PragmaticWinCelebration: React.FC<PragmaticWinCelebrationProps> = ({
  isOpen,
  tier,
  payoutAmount,
  multiplier,
  tokenSymbol,
  isId,
  onClose
}) => {
  const [displayAmount, setDisplayAmount] = useState<number>(0);
  const [isCounting, setIsCounting] = useState<boolean>(true);

  // Animated rolling counter
  useEffect(() => {
    if (!isOpen) {
      setDisplayAmount(0);
      setIsCounting(false);
      return;
    }

    setIsCounting(true);
    setDisplayAmount(0);

    // Initial confetti burst
    confetti({
      particleCount: tier === 'SENSASIONAL' ? 220 : tier === 'SUPER_WIN' ? 150 : 100,
      spread: 100,
      origin: { y: 0.55 },
      colors: ['#facc15', '#eab308', '#10b981', '#3b82f6', '#ec4899', '#f97316']
    });

    const startTime = performance.now();
    const duration = tier === 'SENSASIONAL' ? 2600 : 2000;

    let animId: number;
    const animate = (time: number) => {
      const elapsed = time - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease out cubic
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const current = payoutAmount * easeProgress;
      setDisplayAmount(current);

      if (progress < 1) {
        animId = requestAnimationFrame(animate);
      } else {
        setDisplayAmount(payoutAmount);
        setIsCounting(false);
      }
    };

    animId = requestAnimationFrame(animate);

    // Auto-dismiss after 5 seconds if player doesn't click
    const autoCloseTimer = setTimeout(() => {
      onClose();
    }, duration + 3200);

    return () => {
      cancelAnimationFrame(animId);
      clearTimeout(autoCloseTimer);
    };
  }, [isOpen, payoutAmount, tier, onClose]);

  if (!isOpen) return null;

  // Title styling per tier
  const tierConfig = {
    SENSASIONAL: {
      title: 'SENSASIONAL!',
      subtitle: isId ? 'KEMENANGAN FANTASTIS LUAR BIASA!' : 'SENSATIONAL EPIC WIN!',
      gradient: 'from-amber-300 via-yellow-200 to-amber-400',
      shadow: 'drop-shadow-[0_0_40px_rgba(250,204,21,1)]',
      border: 'border-yellow-300',
      bgGlow: 'from-amber-600/40 via-yellow-500/25 to-emerald-600/20',
      badgeBg: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-black',
      mascotText: '👑 GATES OF ROCKY SENSASIONAL'
    },
    SUPER_WIN: {
      title: 'SUPER WIN!',
      subtitle: isId ? 'KEMENANGAN SUPER SPEKTAKULER!' : 'SUPER SPECTACULAR WIN!',
      gradient: 'from-purple-300 via-yellow-200 to-amber-400',
      shadow: 'drop-shadow-[0_0_30px_rgba(234,179,8,0.9)]',
      border: 'border-amber-400',
      bgGlow: 'from-purple-900/40 via-amber-600/25 to-emerald-900/20',
      badgeBg: 'bg-gradient-to-r from-purple-500 via-amber-400 to-yellow-500 text-black',
      mascotText: '⚡ SUPER WINNER'
    },
    MEGA_WIN: {
      title: 'MEGA WIN!',
      subtitle: isId ? 'KEMENANGAN MEGA BESAR!' : 'MEGA BIG WINNER!',
      gradient: 'from-rose-400 via-amber-200 to-yellow-300',
      shadow: 'drop-shadow-[0_0_25px_rgba(244,63,94,0.9)]',
      border: 'border-rose-400',
      bgGlow: 'from-red-900/40 via-amber-600/20 to-black',
      badgeBg: 'bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-400 text-black',
      mascotText: '🔥 MEGA PAYOUT'
    },
    BIG_WIN: {
      title: isId ? 'MENANG BESAR!' : 'BIG WIN!',
      subtitle: isId ? 'KEMENANGAN BESAR!' : 'BIG WINNER!',
      gradient: 'from-yellow-300 via-amber-200 to-yellow-400',
      shadow: 'drop-shadow-[0_0_20px_rgba(250,204,21,0.8)]',
      border: 'border-amber-400',
      bgGlow: 'from-amber-900/40 via-yellow-600/20 to-black',
      badgeBg: 'bg-gradient-to-r from-amber-400 to-yellow-500 text-black',
      mascotText: '🐾 ROCKY BIG WIN'
    }
  }[tier];

  return (
    <div
      onClick={() => {
        if (isCounting) {
          // Fast-forward counter to end
          setDisplayAmount(payoutAmount);
          setIsCounting(false);
        } else {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-4 backdrop-blur-md select-none cursor-pointer overflow-hidden font-sans"
    >
      {/* Radiant Background Aura */}
      <div className={`absolute inset-0 bg-gradient-to-b ${tierConfig.bgGlow} pointer-events-none`} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-500/25 via-transparent to-transparent pointer-events-none animate-pulse" />

      {/* Floating Golden Coin Fall Animation */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {Array.from({ length: 18 }).map((_, i) => (
          <div
            key={i}
            className="absolute text-2xl sm:text-3xl animate-bounce"
            style={{
              left: `${(i * 5.5 + 3) % 95}%`,
              top: `${(i * 14 + 10) % 85}%`,
              animationDuration: `${1.2 + (i % 5) * 0.3}s`,
              animationDelay: `${(i % 6) * 0.2}s`,
              opacity: 0.8
            }}
          >
            🪙
          </div>
        ))}
      </div>

      {/* Main Celebration Dialogue Box */}
      <div
        onClick={e => e.stopPropagation()}
        className={`relative w-full max-w-lg bg-gradient-to-b from-[#11192e] via-[#090d18] to-[#04060b] border-4 ${tierConfig.border} rounded-[36px] p-6 text-center space-y-4 shadow-[0_0_70px_rgba(251,191,36,0.6)] animate-in fade-in zoom-in-95 duration-300`}
      >
        {/* Top Floating Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-amber-500/20 border border-amber-400/60 shadow-lg">
          <Sparkles className="w-4 h-4 text-yellow-300 animate-spin" />
          <span className="text-[11px] font-mono font-black text-amber-300 uppercase tracking-widest">
            {tierConfig.mascotText}
          </span>
          <Sparkles className="w-4 h-4 text-yellow-300 animate-spin" />
        </div>

        {/* 3D Rocky Character Centerpiece */}
        <div className="relative mx-auto w-36 h-36 sm:w-44 sm:h-44 rounded-3xl overflow-hidden p-1.5 bg-gradient-to-tr from-amber-500 via-yellow-300 to-emerald-400 shadow-[0_0_35px_rgba(250,204,21,0.7)] border-2 border-yellow-200 animate-bounce" style={{ animationDuration: '2.5s' }}>
          <img
            src={tier === 'SENSASIONAL' ? ROCKY_SCATTER_3D : ROCKY_PUP_3D}
            alt="Rocky Win 3D"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-2xl"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end justify-center pb-1.5">
            <span className="text-[10px] font-black tracking-widest text-yellow-300 uppercase drop-shadow">
              ⚡ {multiplier}x PENGALI ⚡
            </span>
          </div>
        </div>

        {/* Massive Pragmatic Typography */}
        <div className="space-y-1">
          <h1
            className={`text-4xl sm:text-6xl font-black tracking-wider uppercase text-transparent bg-clip-text bg-gradient-to-r ${tierConfig.gradient} ${tierConfig.shadow} filter drop-shadow-[0_4px_8px_rgba(0,0,0,1)] animate-pulse`}
          >
            {tierConfig.title}
          </h1>
          <p className="text-xs sm:text-sm font-bold tracking-widest text-amber-200/90 uppercase">
            {tierConfig.subtitle}
          </p>
        </div>

        {/* Live Rolling Amount Display */}
        <div className="p-3.5 rounded-2xl bg-[#080d1a] border-2 border-amber-500/50 shadow-inner space-y-1">
          <span className="text-[10px] sm:text-xs font-mono font-bold text-amber-400 uppercase tracking-wider block">
            {isId ? 'TOTAL KEMENANGAN' : 'TOTAL WIN AMOUNT'}
          </span>
          <div className="text-2xl sm:text-4xl font-mono font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-emerald-300 to-yellow-400 tracking-tight">
            {tokenSymbol === 'IDR' ? (
              <>
                <span className="text-amber-300 text-lg sm:text-2xl font-bold mr-1">Rp</span>
                +{Math.round(displayAmount).toLocaleString('id-ID')}
              </>
            ) : tokenSymbol === 'USDT' ? (
              <>
                <span className="text-amber-300 text-lg sm:text-2xl font-bold mr-1">$</span>
                +{displayAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </>
            ) : (
              <>
                +{displayAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}{' '}
                <span className="text-amber-300 text-lg sm:text-2xl font-bold">{tokenSymbol}</span>
              </>
            )}
          </div>
          <div className="text-[11px] font-mono text-emerald-400 font-bold flex items-center justify-center gap-1">
            <Zap className="w-3.5 h-3.5" />
            <span>PENGALI ROUND: {multiplier}x</span>
          </div>
        </div>

        {/* Claim / Collect Action Button */}
        <div className="pt-2">
          <button
            onClick={onClose}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black font-black text-sm uppercase tracking-widest shadow-2xl hover:brightness-110 active:scale-95 transition-all border-2 border-yellow-100 flex items-center justify-center gap-2 cursor-pointer shadow-amber-500/50"
          >
            <Trophy className="w-5 h-5 fill-black" />
            <span>{isId ? 'KLAIM SEKARANG' : 'COLLECT WIN'}</span>
          </button>
          <span className="text-[9px] font-mono text-slate-400 mt-2 block">
            {isId ? 'Ketuk layar untuk menutup' : 'Tap anywhere to dismiss'}
          </span>
        </div>
      </div>
    </div>
  );
};
