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

/**
 * Living Symbol Wrapper
 * Provides specular light sweep (gleam), micro-breathing pulse, and crystal glints
 */
export const LivingSymbolWrapper: React.FC<{
  children: React.ReactNode;
  className?: string;
  hasGleam?: boolean;
  hasSparkle?: boolean;
  sparkleColor?: string;
  isScatter?: boolean;
}> = ({
  children,
  className = '',
  hasGleam = true,
  hasSparkle = false,
  sparkleColor = '#facc15',
  isScatter = false
}) => {
  return (
    <div className={`relative w-full h-full flex items-center justify-center overflow-hidden rounded-xl animate-symbol-breathe select-none ${className}`}>
      {/* Background Rotating Sunburst Rays for Scatter */}
      {isScatter && (
        <div
          className="absolute -inset-3 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-400/50 via-yellow-500/25 to-transparent blur-sm rounded-full pointer-events-none animate-spin"
          style={{ animationDuration: '9s' }}
        />
      )}

      {children}

      {/* Luminous Specular Gleam Sweep (slides diagonally across symbol) */}
      {hasGleam && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10 opacity-75">
          <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12 animate-symbol-gleam" />
        </div>
      )}

      {/* Sparkling Glint Star */}
      {hasSparkle && (
        <div
          className="absolute top-1 right-1 text-[10px] pointer-events-none animate-ping z-10 filter drop-shadow-[0_0_6px_currentColor]"
          style={{ color: sparkleColor, animationDuration: '2.5s' }}
        >
          ✦
        </div>
      )}
    </div>
  );
};

export const RockySlotIcon: React.FC<SymbolIconProps> = ({ id, className = 'w-12 h-12' }) => {
  switch (id) {
    // ==========================================
    // 3D/5D ROCKY REAL GAME SYMBOLS (PHOTOREALISTIC OCTANE RENDERS)
    // ==========================================
    case 'SCATTER':
    case 'ROCKY_SCATTER':
    case 'ZEUS_SCATTER':
      return (
        <LivingSymbolWrapper isScatter={true} hasSparkle={true} sparkleColor="#fef08a" className={className}>
          <div className="relative flex flex-col items-center justify-center w-full h-full select-none group">
            <div className="relative w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-amber-600 via-yellow-300 to-amber-500 shadow-[0_0_18px_rgba(250,204,21,1)] border-2 border-yellow-200">
              <img
                src={ROCKY_SCATTER_3D}
                alt="Rocky Scatter 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110 drop-shadow-xl"
              />
            </div>
            {/* Scatter Label Plate */}
            <div className="absolute -bottom-1.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-600 border border-yellow-100 shadow-lg shadow-black/90 z-20">
              <span className="text-[7.5px] sm:text-[8.5px] font-black tracking-widest text-red-950 block leading-none drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
                SCATTER
              </span>
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'ROCKY_PUP':
    case 'ROCKY':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#34d399" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-emerald-600 via-green-300 to-teal-500 shadow-[0_0_16px_rgba(16,185,129,0.9)] border-2 border-emerald-300">
              <img
                src={ROCKY_PUP_3D}
                alt="Rocky Pup 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'CHASE':
    case 'CHASE_POLICE':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#60a5fa" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-blue-700 via-sky-300 to-indigo-600 shadow-[0_0_16px_rgba(59,130,246,0.9)] border-2 border-sky-300">
              <img
                src={CHASE_POLICE_3D}
                alt="Chase Police 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'MARSHALL':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#f87171" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-red-700 via-rose-300 to-orange-600 shadow-[0_0_16px_rgba(239,68,68,0.9)] border-2 border-rose-300">
              <img
                src={MARSHALL_FIRE_3D}
                alt="Marshall Fire 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'SKYE':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#f472b6" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-pink-700 via-fuchsia-300 to-rose-500 shadow-[0_0_16px_rgba(236,72,153,0.9)] border-2 border-pink-300">
              <img
                src={SKYE_FLY_3D}
                alt="Skye Flying 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'RUBBLE':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#facc15" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-amber-700 via-yellow-300 to-orange-500 shadow-[0_0_16px_rgba(234,179,8,0.9)] border-2 border-yellow-300">
              <img
                src={RUBBLE_DIGGER_3D}
                alt="Rubble Digger 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'CROWN':
    case 'ROCKY_CROWN':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#fde047" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-yellow-600 via-amber-200 to-yellow-500 shadow-[0_0_20px_rgba(234,179,8,1)] border-2 border-amber-300">
              <img
                src={ROCKY_CROWN_3D}
                alt="Rocky Crown 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110 drop-shadow-md"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'ROCKY_BELT':
    case 'HOURGLASS':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#2dd4bf" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-emerald-700 via-teal-300 to-cyan-600 shadow-[0_0_16px_rgba(16,185,129,0.9)] border-2 border-emerald-400">
              <img
                src={ROCKY_BELT_3D}
                alt="Rocky Tool Belt 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    case 'ROCKY_BADGE':
    case 'RING':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#fde047" className={className}>
          <div className="relative flex items-center justify-center w-full h-full select-none group">
            <div className="w-full h-full rounded-2xl overflow-hidden p-0.5 bg-gradient-to-tr from-yellow-500 via-emerald-300 to-amber-600 shadow-[0_0_16px_rgba(16,185,129,0.9)] border-2 border-yellow-300">
              <img
                src={ROCKY_BADGE_3D}
                alt="Rocky Diamond Badge 3D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-110"
              />
            </div>
          </div>
        </LivingSymbolWrapper>
      );

    // ==========================================
    // 3D FACETED GEMS (OLYMPUS & 5D GAME GEMS - VIBRANT & REFRACTIVE)
    // ==========================================
    case 'RED_GEM':
    case 'RED_BADGE':
    case 'CHALICE':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#fca5a5" className={className}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(239,68,68,0.7)]">
            <defs>
              <linearGradient id="redGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="20%" stopColor="#fca5a5" />
                <stop offset="50%" stopColor="#ef4444" />
                <stop offset="80%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#450a0a" />
              </linearGradient>
            </defs>
            {/* 3D Ruby Hexagon Gem with Bevels */}
            <polygon points="50,6 92,30 92,70 50,94 8,70 8,30" fill="url(#redGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,22 76,38 76,62 50,78 24,62 24,38" fill="#dc2626" stroke="#fecaca" strokeWidth="1.5" opacity="0.95" />
            <polygon points="50,6 92,30 76,38 50,22" fill="#ffffff" opacity="0.65" />
            <polygon points="8,30 50,6 50,22 24,38" fill="#ffffff" opacity="0.4" />
            <polygon points="50,22 50,78 24,62" fill="#b91c1c" opacity="0.6" />
          </svg>
        </LivingSymbolWrapper>
      );

    case 'PURPLE_GEM':
    case 'PINK_BADGE':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#e9d5ff" className={className}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(168,85,247,0.7)]">
            <defs>
              <linearGradient id="purpleGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="25%" stopColor="#e9d5ff" />
                <stop offset="55%" stopColor="#a855f7" />
                <stop offset="85%" stopColor="#6b21a8" />
                <stop offset="100%" stopColor="#3b0764" />
              </linearGradient>
            </defs>
            {/* 3D Faceted Amethyst Gem */}
            <polygon points="50,8 90,38 74,90 26,90 10,38" fill="url(#purpleGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,26 74,44 64,76 36,76 26,44" fill="#9333ea" stroke="#f3e8ff" strokeWidth="1.5" opacity="0.95" />
            <polygon points="50,8 90,38 74,44 50,26" fill="#ffffff" opacity="0.65" />
            <polygon points="10,38 50,8 50,26 26,44" fill="#ffffff" opacity="0.45" />
          </svg>
        </LivingSymbolWrapper>
      );

    case 'YELLOW_GEM':
    case 'YELLOW_BADGE':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#fef08a" className={className}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(234,179,8,0.75)]">
            <defs>
              <linearGradient id="yellowGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="25%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#eab308" />
                <stop offset="85%" stopColor="#a16207" />
                <stop offset="100%" stopColor="#713f12" />
              </linearGradient>
            </defs>
            <polygon points="50,10 90,32 90,68 50,90 10,68 10,32" fill="url(#yellowGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,26 76,40 76,60 50,74 24,60 24,40" fill="#ca8a04" stroke="#ffffff" strokeWidth="1.5" opacity="0.9" />
            <polygon points="50,10 90,32 76,40 50,26" fill="#ffffff" opacity="0.7" />
          </svg>
        </LivingSymbolWrapper>
      );

    case 'GREEN_GEM':
    case 'GREEN_BADGE':
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#a7f3d0" className={className}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(16,185,129,0.75)]">
            <defs>
              <linearGradient id="greenGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="25%" stopColor="#a7f3d0" />
                <stop offset="55%" stopColor="#10b981" />
                <stop offset="85%" stopColor="#047857" />
                <stop offset="100%" stopColor="#064e3b" />
              </linearGradient>
            </defs>
            <polygon points="8,18 92,18 50,90" fill="url(#greenGem3D)" stroke="#fef08a" strokeWidth="2.5" />
            <polygon points="22,28 78,28 50,74" fill="#059669" stroke="#ffffff" strokeWidth="1.5" opacity="0.95" />
            <polygon points="8,18 92,18 78,28 22,28" fill="#ffffff" opacity="0.7" />
          </svg>
        </LivingSymbolWrapper>
      );

    case 'BLUE_GEM':
    case 'BLUE_BADGE':
    default:
      return (
        <LivingSymbolWrapper hasSparkle={true} sparkleColor="#bfdbfe" className={className}>
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_10px_rgba(59,130,246,0.75)]">
            <defs>
              <linearGradient id="blueGem3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="25%" stopColor="#bfdbfe" />
                <stop offset="55%" stopColor="#3b82f6" />
                <stop offset="85%" stopColor="#1d4ed8" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
            </defs>
            <polygon points="50,8 92,50 50,92 8,50" fill="url(#blueGem3D)" stroke="#ffffff" strokeWidth="2.5" />
            <polygon points="50,24 76,50 50,76 24,50" fill="#1d4ed8" stroke="#ffffff" strokeWidth="1.5" opacity="0.95" />
            <polygon points="50,8 92,50 76,50 50,24" fill="#ffffff" opacity="0.65" />
          </svg>
        </LivingSymbolWrapper>
      );
  }
};

/**
 * 3D/5D Pragmatic Winged Multiplier Orb (Realistic Flapping Divine Wings, Electric Energy Core, and Comet Drop)
 */
export const PragmaticMultiplierOrb: React.FC<{
  orb: MultiplierOrb;
  isDropping?: boolean;
  isCollecting?: boolean;
}> = ({ orb, isDropping = false, isCollecting = false }) => {
  const isSuperTier = orb.value >= 250;
  const isHighTier = orb.value >= 50;

  // Tier color mapping
  const tierColor = isSuperTier
    ? '#ef4444' // Red Fire & Gold Maxwin
    : isHighTier
    ? '#9333ea' // Purple Cosmic
    : orb.value >= 10
    ? '#2563eb' // Blue Electric
    : '#10b981'; // Green Emerald

  return (
    <div
      className={`absolute inset-0 z-30 flex items-center justify-center pointer-events-none ${
        isDropping
          ? 'animate-multiplier-comet'
          : isCollecting
          ? 'animate-pulse scale-125 filter drop-shadow-[0_0_28px_rgba(250,204,21,1)]'
          : 'animate-bounce'
      }`}
      style={{ animationDuration: isDropping ? '0.6s' : isCollecting ? '0.35s' : '2.2s' }}
    >
      {/* Ground Crater Impact Shockwave when Landing */}
      {isDropping && (
        <>
          <div
            className="absolute w-24 h-24 rounded-full border-2 border-yellow-300 animate-plasma-crater pointer-events-none"
            style={{ borderColor: tierColor }}
          />
          {/* Falling Comet Speed Flare Tail */}
          <div className="absolute -top-14 w-3 h-20 bg-gradient-to-t from-white via-yellow-300 to-transparent blur-[1px] opacity-95" />
        </>
      )}

      {/* Fiery Electric Glow Aura */}
      <div
        className="absolute w-16 h-16 rounded-full blur-lg opacity-85 pointer-events-none animate-pulse"
        style={{ backgroundColor: tierColor, animationDuration: '1.2s' }}
      />

      {/* Electric Sparkles Arcing around sphere */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-16 h-16 rounded-full border border-yellow-300/70 animate-spin" style={{ animationDuration: '3.5s' }}>
          <div className="w-2 h-2 rounded-full bg-white shadow-[0_0_10px_#ffffff] -translate-x-1" />
        </div>
      </div>

      <div className="relative flex items-center justify-center scale-95 sm:scale-105">
        <svg viewBox="0 0 120 70" className="w-20 sm:w-26 h-12 sm:h-15 drop-shadow-[0_0_20px_rgba(250,204,21,1)]">
          <defs>
            <linearGradient id={`orbWings-${orb.value}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="20%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="85%" stopColor="#ca8a04" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <radialGradient id={`sphereGrad-${orb.value}`} cx="30%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="35%" stopColor={tierColor} />
              <stop offset="80%" stopColor="#050814" />
            </radialGradient>
          </defs>

          {/* Left Wing (Divine Golden Feathers with Flapping Curve) */}
          <g className="animate-orb-wings" style={{ transformOrigin: '44px 35px' }}>
            <path
              d="M44 35 C30 15, 8 18, 0 28 C12 36, 26 38, 42 40 Z"
              fill={`url(#orbWings-${orb.value})`}
              stroke="#78350f"
              strokeWidth="1.2"
            />
            <path
              d="M42 38 C26 30, 14 38, 6 46 C20 45, 30 44, 42 42 Z"
              fill={`url(#orbWings-${orb.value})`}
              stroke="#78350f"
              strokeWidth="1.2"
            />
          </g>

          {/* Right Wing */}
          <g className="animate-orb-wings" style={{ transformOrigin: '76px 35px' }}>
            <path
              d="M76 35 C90 15, 112 18, 120 28 C108 36, 94 38, 78 40 Z"
              fill={`url(#orbWings-${orb.value})`}
              stroke="#78350f"
              strokeWidth="1.2"
            />
            <path
              d="M78 38 C94 30, 106 38, 114 46 C100 45, 90 44, 78 42 Z"
              fill={`url(#orbWings-${orb.value})`}
              stroke="#78350f"
              strokeWidth="1.2"
            />
          </g>

          {/* Center Pulsating Energy Sphere with 3D Core */}
          <circle
            cx="60"
            cy="35"
            r="20"
            fill={`url(#sphereGrad-${orb.value})`}
            stroke="#ffffff"
            strokeWidth="2.5"
            className="animate-pulse"
          />

          {/* Gold Sunburst Ring around Sphere */}
          <circle
            cx="60"
            cy="35"
            r="22.5"
            fill="none"
            stroke={`url(#orbWings-${orb.value})`}
            strokeWidth="2.5"
          />
        </svg>

        {/* Multiplier Value Label */}
        <span
          className={`absolute font-black tracking-tight select-none filter drop-shadow-[0_2px_8px_rgba(0,0,0,1)] ${
            isSuperTier
              ? 'text-xs sm:text-sm text-yellow-300 font-mono scale-110 drop-shadow-[0_0_8px_#ef4444]'
              : 'text-xs sm:text-sm text-white font-mono drop-shadow-[0_0_6px_#facc15]'
          }`}
        >
          {orb.value}x
        </span>
      </div>
    </div>
  );
};

export interface LightningTarget {
  id?: string;
  col: number; // 0..5
  row: number; // 0..4
  multiplierValue?: number;
  color?: string;
}

/**
 * Realistic Multi-Branch Procedural Lightning Bolt System (Pragmatic Zeus Thunder)
 */
export const PragmaticRealisticLightning: React.FC<{
  targets: LightningTarget[];
  isActive: boolean;
}> = ({ targets, isActive }) => {
  if (!isActive || targets.length === 0) return null;

  return (
    <div className="absolute inset-0 z-40 pointer-events-none overflow-visible">
      {/* 1. Full-screen High-Voltage Thunder Flash */}
      <div className="absolute inset-0 rounded-3xl animate-thunder-flash pointer-events-none" />

      {/* 2. Procedural Jagged Multi-Branch Lightning Bolts */}
      <svg
        viewBox="0 0 600 500"
        className="w-full h-full absolute inset-0 overflow-visible"
        preserveAspectRatio="none"
      >
        <defs>
          <filter id="lightningGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {targets.map((tgt, idx) => {
          // Calculate grid pixel percentages (6 columns, 5 rows)
          const targetX = ((tgt.col + 0.5) / 6) * 600;
          const targetY = ((tgt.row + 0.5) / 5) * 500;
          const startX = 520 + (tgt.col - 3) * 20; // Arcs from top-right Zeus clouds
          const startY = -15;

          // Generate jagged lightning path
          const segments = 10;
          const pts: [number, number][] = [[startX, startY]];
          for (let s = 1; s < segments; s++) {
            const progress = s / segments;
            const px = startX + (targetX - startX) * progress + (Math.sin(s * 3.7 + idx * 2) * 36);
            const py = startY + (targetY - startY) * progress + ((Math.cos(s * 2.1) - 0.5) * 16);
            pts.push([px, py]);
          }
          pts.push([targetX, targetY]);

          const pathStr = pts.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`, '');

          // Generate side branches shooting off
          const branchStart = pts[Math.floor(segments / 2)];
          const branchEnd = [branchStart[0] + (idx % 2 === 0 ? 60 : -60), branchStart[1] + 65];
          const branchPath = `M ${branchStart[0]} ${branchStart[1]} L ${branchStart[0] + (idx % 2 === 0 ? 32 : -32)} ${branchStart[1] + 32} L ${branchEnd[0]} ${branchEnd[1]}`;

          const secondaryStart = pts[Math.floor(segments * 0.75)];
          const secondaryEnd = [secondaryStart[0] + (idx % 2 === 0 ? -45 : 45), secondaryStart[1] + 50];
          const secondaryBranchPath = `M ${secondaryStart[0]} ${secondaryStart[1]} L ${secondaryEnd[0]} ${secondaryEnd[1]}`;

          const boltColor = tgt.color || (tgt.multiplierValue && tgt.multiplierValue >= 50 ? '#facc15' : '#00f0ff');

          return (
            <g key={idx} className="animate-lightning-flicker">
              {/* Outer Ionized Plasma Corona Aura */}
              <path
                d={pathStr}
                fill="none"
                stroke={boltColor}
                strokeWidth="16"
                strokeLinecap="round"
                strokeLinejoin="miter"
                filter="url(#lightningGlow)"
                opacity="0.85"
              />
              {/* Vibrant Plasma Core */}
              <path
                d={pathStr}
                fill="none"
                stroke="#14F195"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="miter"
                opacity="0.95"
              />
              {/* Blinding Pure White Core Stroke */}
              <path
                d={pathStr}
                fill="none"
                stroke="#ffffff"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="miter"
              />

              {/* Primary Side Branch */}
              <path
                d={branchPath}
                fill="none"
                stroke={boltColor}
                strokeWidth="7"
                filter="url(#lightningGlow)"
                opacity="0.75"
              />
              <path
                d={branchPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.5"
                opacity="0.95"
              />

              {/* Secondary Fork */}
              <path
                d={secondaryBranchPath}
                fill="none"
                stroke={boltColor}
                strokeWidth="4"
                filter="url(#lightningGlow)"
                opacity="0.6"
              />
              <path
                d={secondaryBranchPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
                opacity="0.9"
              />

              {/* Ground Plasma Impact Crater Explosion at (targetX, targetY) */}
              <circle
                cx={targetX}
                cy={targetY}
                r="45"
                fill="none"
                stroke="#ffffff"
                strokeWidth="4"
                className="animate-plasma-crater"
              />
              <circle
                cx={targetX}
                cy={targetY}
                r="26"
                fill={boltColor}
                opacity="0.9"
                className="animate-pulse"
              />
              <circle
                cx={targetX}
                cy={targetY}
                r="12"
                fill="#ffffff"
              />

              {/* Radial Plasma Electric Sparks */}
              {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, sIdx) => {
                const rad = (deg * Math.PI) / 180;
                const sx = targetX + Math.cos(rad) * 52;
                const sy = targetY + Math.sin(rad) * 52;
                return (
                  <line
                    key={sIdx}
                    x1={targetX}
                    y1={targetY}
                    x2={sx}
                    y2={sy}
                    stroke="#ffffff"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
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
