import React, { useState, useEffect, useRef } from 'react';
import { NativeBridge } from '../../services/nativeBridge';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

interface RockyFighterProps {
  size?: number;
  className?: string;
  onClick?: () => void;
}

export const RockyFighter: React.FC<RockyFighterProps> = ({
  size = 220,
  className = '',
  onClick
}) => {
  const { language } = useLandingLanguage();
  const isId = language === 'id';
  const containerRef = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const [punchState, setPunchState] = useState<'idle' | 'jab' | 'hook' | 'uppercut'>('idle');
  const [comboCount, setComboCount] = useState(0);
  const [showSpark, setShowSpark] = useState<{ x: number; y: number; text: string } | null>(null);

  // Mouse & Touch tracking for responsive 3D perspective
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent | MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = e.clientX - centerX;
      const deltaY = e.clientY - centerY;

      const maxDistance = 450;
      const rotY = Math.max(-25, Math.min(25, (deltaX / maxDistance) * 25));
      const rotX = Math.max(-20, Math.min(20, (-deltaY / maxDistance) * 20));

      setRotation({ x: rotX, y: rotY });
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!e.touches[0] || !containerRef.current) return;
      const touch = e.touches[0];
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = touch.clientX - centerX;
      const deltaY = touch.clientY - centerY;

      const rotY = Math.max(-25, Math.min(25, (deltaX / 300) * 25));
      const rotX = Math.max(-20, Math.min(20, (-deltaY / 300) * 20));

      setRotation({ x: rotX, y: rotY });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  // Automatic rhythmic boxer combination jabs while active
  useEffect(() => {
    const interval = setInterval(() => {
      if (punchState === 'idle') {
        setPunchState('jab');
        setTimeout(() => setPunchState('idle'), 260);
      }
    }, 2800);
    return () => clearInterval(interval);
  }, [punchState]);

  const handlePunch = () => {
    NativeBridge.hapticFeedback('medium');

    const nextCombo = comboCount + 1;
    setComboCount(nextCombo);

    const moves: ('jab' | 'hook' | 'uppercut')[] = ['jab', 'hook', 'uppercut'];
    const chosenMove = moves[nextCombo % moves.length];
    setPunchState(chosenMove);

    const sparks = isId
      ? ['POW! 💥', 'ROCKY! 🥊', 'K.O! ⚡', 'DUAR! 🔥', 'CUAN GAS! 🚀']
      : ['POW! 💥', 'ROCKY! 🥊', 'K.O! ⚡', 'BOOM! 🔥', 'BULL RUN! 🚀'];
    const text = sparks[(nextCombo - 1) % sparks.length];
    setShowSpark({
      x: chosenMove === 'jab' ? 35 : chosenMove === 'hook' ? 65 : 50,
      y: 30,
      text
    });

    setTimeout(() => setShowSpark(null), 700);
    setTimeout(() => setPunchState('idle'), 350);

    if (onClick) onClick();
  };

  return (
    <div
      ref={containerRef}
      onClick={handlePunch}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setRotation({ x: 0, y: 0 });
      }}
      className={`relative inline-flex flex-col items-center justify-center cursor-pointer select-none ${className}`}
      style={{
        width: size,
        height: size,
        perspective: 900
      }}
    >
      {/* Floating Spark / Hit Comic Bubble */}
      {showSpark && (
        <div
          className="absolute z-30 pointer-events-none animate-bounce font-black text-xs sm:text-sm px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 via-rose-500 to-red-600 text-white shadow-[0_0_20px_rgba(244,63,94,0.8)] border border-white/40 tracking-wider whitespace-nowrap transform -translate-y-8"
          style={{
            left: `${showSpark.x}%`,
            top: `${showSpark.y}%`,
            transform: 'translate(-50%, -50%) scale(1.15)'
          }}
        >
          {showSpark.text}
        </div>
      )}

      {/* Combo Counter Badge */}
      {comboCount > 0 && (
        <div className="absolute -top-4 right-2 z-20 px-2 py-0.5 rounded-full bg-amber-400 text-black font-black text-[10px] sm:text-xs shadow-lg animate-pulse border border-black/20">
          {isId ? `KOMBO x${comboCount}! 🔥` : `COMBO x${comboCount}! 🔥`}
        </div>
      )}

      {/* 3D Animated Boxer Container */}
      <div
        className="w-full h-full transition-transform duration-100 ease-out flex items-center justify-center"
        style={{
          transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg) scale(${isHovered ? 1.05 : 1})`,
          transformStyle: 'preserve-3d'
        }}
      >
        {/* SVG FIGHTER ROCKY */}
        <svg
          viewBox="0 0 280 280"
          className="w-full h-full drop-shadow-[0_20px_35px_rgba(0,0,0,0.65)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Background Glow */}
            <radialGradient id="rockyGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.4" />
              <stop offset="60%" stopColor="#0052ff" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>

            {/* Gold Fur Gradient */}
            <linearGradient id="furGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffc107" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>

            {/* Red Boxing Gloves Gradient */}
            <linearGradient id="gloveRed" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff4d4f" />
              <stop offset="40%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>

            {/* Right Glove Gold Gradient */}
            <linearGradient id="gloveGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00f0ff" />
              <stop offset="100%" stopColor="#0052ff" />
            </linearGradient>

            {/* Cyan Cyber Visor */}
            <linearGradient id="cyberVisor" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00f0ff" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0052ff" />
            </linearGradient>

            {/* Red Fighter Headband */}
            <linearGradient id="headbandGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="50%" stopColor="#b91c1c" />
              <stop offset="100%" stopColor="#dc2626" />
            </linearGradient>
          </defs>

          {/* Ambient Lighting Ring */}
          <circle cx="140" cy="140" r="130" fill="url(#rockyGlow)" />

          {/* BOXER BOB-AND-WEAVE ANIMATED GROUP */}
          <g className={`transition-transform duration-200 ${
            punchState === 'jab' ? '-translate-y-2 rotate-2' :
            punchState === 'hook' ? '-translate-y-3 -rotate-3' :
            punchState === 'uppercut' ? '-translate-y-4' : 'translate-y-0'
          }`}>

            {/* ATHLETIC CHAMPION BODY / TORSO */}
            {/* Shoulders & Chest */}
            <path
              d="M75 190 C70 230 85 260 140 260 C195 260 210 230 205 190 C185 180 160 175 140 175 C120 175 95 180 75 190 Z"
              fill="#1e293b"
              stroke="#334155"
              strokeWidth="3"
            />
            {/* Champion Tank Top / Jersey with Base Blue Accent */}
            <path
              d="M95 195 C95 240 105 255 140 255 C175 255 185 240 185 195 C170 188 155 185 140 185 C125 185 110 188 95 195 Z"
              fill="#0f172a"
            />
            {/* Base Logo on chest */}
            <circle cx="140" cy="215" r="14" fill="#0052ff" />
            <path d="M140 206 C145 206 149 210 149 215 C149 220 145 224 140 224 Z" fill="#ffffff" />

            {/* EARS */}
            {/* Left Ear */}
            <g className={`transition-transform duration-150 ${punchState !== 'idle' ? '-rotate-6 origin-[80px_60px]' : ''}`}>
              <polygon points="60,95 85,30 115,80" fill="url(#furGold)" />
              <polygon points="68,90 85,42 108,78" fill="#ea580c" />
              <polygon points="75,88 85,55 100,80" fill="#fef3c7" />
            </g>

            {/* Right Ear */}
            <g className={`transition-transform duration-150 ${punchState !== 'idle' ? 'rotate-6 origin-[200px_60px]' : ''}`}>
              <polygon points="220,95 195,30 165,80" fill="url(#furGold)" />
              <polygon points="212,90 195,42 172,78" fill="#ea580c" />
              <polygon points="205,88 195,55 180,80" fill="#fef3c7" />
            </g>

            {/* HEAD & CHEEKS */}
            {/* Main Head Base */}
            <ellipse cx="140" cy="115" rx="65" ry="58" fill="url(#furGold)" />

            {/* Shiba Cheek Tufts (Faceted Fighting Polygon Edges) */}
            <polygon points="60,110 90,140 80,165 50,135" fill="#f59e0b" />
            <polygon points="50,135 80,165 105,160 85,175" fill="#fef3c7" />

            <polygon points="220,110 190,140 200,165 230,135" fill="#d97706" />
            <polygon points="230,135 200,165 175,160 195,175" fill="#e2e8f0" />

            {/* White Muzzle & Cheeks */}
            <path
              d="M85 130 C85 165 105 178 140 178 C175 178 195 165 195 130 C185 120 170 125 140 125 C110 125 95 120 85 130 Z"
              fill="#ffffff"
            />

            {/* FIGHTER RED HEADBAND (Rocky Boxer Style with fluttering ribbons) */}
            <g>
              {/* Main Band */}
              <path
                d="M72 82 Q140 70 208 82 L210 98 Q140 85 70 98 Z"
                fill="url(#headbandGrad)"
                stroke="#7f1d1d"
                strokeWidth="2"
              />
              {/* Gold Star / Emblem on Headband */}
              <polygon
                points="140,78 143,85 150,85 144,89 146,96 140,92 134,96 136,89 130,85 137,85"
                fill="#fbbf24"
              />
              {/* Fluttering knot ribbons at right */}
              <path
                d="M208 85 C235 80 245 95 260 88 C250 102 230 105 210 95 Z"
                fill="#dc2626"
                className="animate-pulse"
              />
            </g>

            {/* CYBER VISOR / BOXER EYE PROTECTION */}
            <g className="transition-transform duration-100">
              <path
                d="M86 98 H194 C198 98 200 101 198 105 L190 122 C188 126 184 128 180 128 H148 C144 128 142 125 140 122 C138 125 136 128 132 128 H100 C96 128 92 126 90 122 L82 105 C80 101 82 98 86 98 Z"
                fill="url(#cyberVisor)"
                stroke="#00f0ff"
                strokeWidth="2.5"
              />
              {/* Shiny Neon Glare on Visor */}
              <path
                d="M95 104 L125 104 L118 116 L90 116 Z"
                fill="#ffffff"
                fillOpacity="0.45"
              />
              <path
                d="M148 104 L180 104 L175 116 L145 116 Z"
                fill="#ffffff"
                fillOpacity="0.45"
              />
              {/* Determined glowing pupils visible inside visor */}
              <circle cx="112" cy="112" r="4" fill="#ffffff" />
              <circle cx="168" cy="112" r="4" fill="#ffffff" />
            </g>

            {/* SNOUT & NOSE */}
            <ellipse cx="140" cy="142" rx="10" ry="7" fill="#0f172a" />
            <ellipse cx="138" cy="140" rx="3" ry="1.5" fill="#ffffff" fillOpacity="0.7" />

            {/* DETERMINED FIGHTER MOUTH / SMIRK */}
            <path
              d="M128 152 Q140 158 152 152"
              stroke="#0f172a"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Tooth / Fang */}
            <polygon points="144,154 148,154 146,159" fill="#ffffff" />

          </g>

          {/* BOXING GLOVES & ARMS (FIGHTING COMBAT MOVES) */}

          {/* LEFT GLOVE (Lead Hand / Jab) */}
          <g
            className={`transition-all duration-150 ease-out cursor-pointer ${
              punchState === 'jab'
                ? 'translate-x-6 -translate-y-8 scale-125'
                : punchState === 'uppercut'
                ? 'translate-x-2 -translate-y-12 scale-110'
                : 'translate-x-0 translate-y-0'
            }`}
          >
            {/* Forearm */}
            <path d="M40 190 C45 170 65 160 85 165" stroke="#f59e0b" strokeWidth="18" strokeLinecap="round" />
            {/* Left Glove (Red Boxing Glove) */}
            <g transform="translate(45, 130) rotate(-15)">
              {/* Main Glove Fist */}
              <rect x="0" y="0" width="56" height="52" rx="22" fill="url(#gloveRed)" stroke="#7f1d1d" strokeWidth="2.5" />
              {/* Thumb */}
              <ellipse cx="44" cy="22" rx="14" ry="10" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
              {/* White Boxing Wrist Wrap */}
              <rect x="-4" y="36" width="46" height="14" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
              <line x1="8" y1="36" x2="8" y2="50" stroke="#dc2626" strokeWidth="2" />
              <line x1="20" y1="36" x2="20" y2="50" stroke="#dc2626" strokeWidth="2" />
              {/* Glove Highlight */}
              <path d="M8 8 Q24 4 40 10" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.5" />
            </g>
          </g>

          {/* RIGHT GLOVE (Power Hand / Cross & Hook) */}
          <g
            className={`transition-all duration-150 ease-out cursor-pointer ${
              punchState === 'hook'
                ? '-translate-x-8 -translate-y-10 scale-125'
                : punchState === 'uppercut'
                ? '-translate-x-3 -translate-y-14 scale-120'
                : 'translate-x-0 translate-y-0'
            }`}
          >
            {/* Forearm */}
            <path d="M240 190 C235 170 215 160 195 165" stroke="#f59e0b" strokeWidth="18" strokeLinecap="round" />
            {/* Right Glove (Cyan/Gold or Red Power Boxing Glove) */}
            <g transform="translate(180, 130) rotate(15)">
              {/* Main Glove Fist */}
              <rect x="0" y="0" width="56" height="52" rx="22" fill="url(#gloveRed)" stroke="#7f1d1d" strokeWidth="2.5" />
              {/* Thumb */}
              <ellipse cx="12" cy="22" rx="14" ry="10" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
              {/* White Boxing Wrist Wrap */}
              <rect x="14" y="36" width="46" height="14" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
              <line x1="26" y1="36" x2="26" y2="50" stroke="#0052ff" strokeWidth="2" />
              <line x1="38" y1="36" x2="38" y2="50" stroke="#0052ff" strokeWidth="2" />
              {/* Glove Highlight */}
              <path d="M16 8 Q32 4 48 10" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.5" />
            </g>
          </g>

          {/* IMPACT SPARKS ON ACTIVE PUNCH */}
          {punchState !== 'idle' && (
            <g className="animate-ping">
              <polygon
                points="140,50 146,65 162,65 148,75 154,90 140,80 126,90 132,75 118,65 134,65"
                fill="#fbbf24"
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
