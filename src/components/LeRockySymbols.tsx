import React from 'react';
import { GoldenSquareRevealItem, LeRockySymbolId } from '../services/leRockySlotService';

interface LeRockySymbolViewProps {
  id: LeRockySymbolId;
  isExploding?: boolean;
  isClusterHighlight?: boolean;
  className?: string;
}

/**
 * Hand-crafted comic cel-shaded SVG symbols matching the Le Rocky 6x5 fishing slot art style:
 * bold ink outlines, vibrant cyan letters (10/J/Q/K/A), bait worm hook, blue river fish,
 * kelp anchor, golden lure trophy, rainbow hook, and FS lifebuoy scatter.
 */
export const LeRockySymbolView: React.FC<LeRockySymbolViewProps> = ({
  id,
  isExploding = false,
  isClusterHighlight = false,
  className = ''
}) => {
  const wrapClass = `relative w-full h-full flex items-center justify-center select-none transition-transform duration-200 ${
    isExploding
      ? 'animate-real-pecah'
      : isClusterHighlight
      ? 'animate-symbol-win-pulse z-10'
      : 'scale-100'
  } ${className}`;

  const renderLetter = (text: string) => (
    <svg viewBox="0 0 80 80" className="w-[84%] h-[84%] drop-shadow-[0_3px_2px_rgba(0,0,0,0.65)]">
      <defs>
        <linearGradient id={`lr-teal-${text}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38e8ff" />
          <stop offset="48%" stopColor="#08b8d0" />
          <stop offset="100%" stopColor="#036981" />
        </linearGradient>
      </defs>
      {/* Thick comic drop shadow */}
      <text
        x="42"
        y="58"
        textAnchor="middle"
        fontSize={text === '10' ? '42' : '50'}
        fontWeight="900"
        fontFamily="'Arial Black', Impact, sans-serif"
        fill="#05131a"
        stroke="#05131a"
        strokeWidth="9"
        strokeLinejoin="round"
        letterSpacing={text === '10' ? '-3' : '0'}
      >
        {text}
      </text>
      {/* Bold foreground fill */}
      <text
        x="40"
        y="54"
        textAnchor="middle"
        fontSize={text === '10' ? '42' : '50'}
        fontWeight="900"
        fontFamily="'Arial Black', Impact, sans-serif"
        fill={`url(#lr-teal-${text})`}
        stroke="#071921"
        strokeWidth="4.5"
        strokeLinejoin="round"
        letterSpacing={text === '10' ? '-3' : '0'}
      >
        {text}
      </text>
    </svg>
  );

  const renderSvg = () => {
    switch (id) {
      case '10':
      case 'J':
      case 'Q':
      case 'K':
      case 'A':
        return renderLetter(id);

      case 'WORM_HOOK':
        return (
          <svg viewBox="0 0 80 80" className="w-[88%] h-[88%] drop-shadow-[0_3px_2px_rgba(0,0,0,0.65)]">
            {/* Steel fishing hook */}
            <path
              d="M44 12 L44 50 C44 62 24 62 22 49 C21 43 24 38 28 36 L26 42"
              fill="none"
              stroke="#0c1116"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M44 12 L44 50 C44 62 24 62 22 49 C21 43 24 38 28 36 L26 42"
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="44" cy="12" r="4.5" fill="#94a3b8" stroke="#0c1116" strokeWidth="2.5" />
            {/* Cute comic worm wrapped on hook */}
            <path
              d="M27 42 C25 56 44 66 56 54 C63 47 56 36 47 38 C40 39 42 48 50 47"
              fill="none"
              stroke="#120b09"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M27 42 C25 56 44 66 56 54 C63 47 56 36 47 38 C40 39 42 48 50 47"
              fill="none"
              stroke="#fb7156"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            {/* Worm head & eyes */}
            <circle cx="53" cy="27" r="9" fill="#fb7156" stroke="#120b09" strokeWidth="3" />
            <circle cx="50" cy="25" r="2.2" fill="#ffffff" />
            <circle cx="50.5" cy="25" r="1.1" fill="#0f172a" />
            <circle cx="55.5" cy="25" r="2.2" fill="#ffffff" />
            <circle cx="56" cy="25" r="1.1" fill="#0f172a" />
          </svg>
        );

      case 'BLUE_FISH':
        return (
          <svg viewBox="0 0 80 80" className="w-[90%] h-[90%] drop-shadow-[0_3px_2px_rgba(0,0,0,0.65)]">
            {/* Tail fin */}
            <path
              d="M46 54 L63 66 L58 50 L68 41 L50 42 Z"
              fill="#228be6"
              stroke="#08131d"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Dorsal fin */}
            <path
              d="M36 18 L51 12 L52 26 Z"
              fill="#38bdf8"
              stroke="#08131d"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Curved fish body */}
            <path
              d="M22 25 C34 14 57 22 57 40 C57 52 47 62 34 61 C26 60 21 53 26 45 C31 38 19 36 22 25 Z"
              fill="#60b6f7"
              stroke="#08131d"
              strokeWidth="3.8"
              strokeLinejoin="round"
            />
            {/* Lighter belly */}
            <path
              d="M30 33 C40 28 49 36 46 47 C43 54 33 56 29 52"
              fill="#bae6fd"
              opacity="0.7"
            />
            {/* Googly fish eyes */}
            <circle cx="29" cy="26" r="6" fill="#ffffff" stroke="#08131d" strokeWidth="2.8" />
            <circle cx="28" cy="26" r="2.4" fill="#08131d" />
            <circle cx="38" cy="28" r="5" fill="#ffffff" stroke="#08131d" strokeWidth="2.6" />
            <circle cx="37" cy="28" r="2" fill="#08131d" />
            {/* Scales & smile */}
            <path d="M21 34 Q27 37 32 33" fill="none" stroke="#08131d" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M41 41 Q45 43 43 47" fill="none" stroke="#0e7490" strokeWidth="2" strokeLinecap="round" />
          </svg>
        );

      case 'ANCHOR':
        return (
          <svg viewBox="0 0 80 80" className="w-[90%] h-[90%] drop-shadow-[0_3px_2px_rgba(0,0,0,0.65)]">
            {/* Anchor ring & shaft */}
            <circle cx="40" cy="15" r="7" fill="none" stroke="#08111a" strokeWidth="7" />
            <circle cx="40" cy="15" r="7" fill="none" stroke="#cbd5e1" strokeWidth="3.5" />
            <rect x="35" y="20" width="10" height="39" rx="4" fill="#94a3b8" stroke="#08111a" strokeWidth="3.5" />
            <rect x="24" y="27" width="32" height="8" rx="3.5" fill="#cbd5e1" stroke="#08111a" strokeWidth="3.2" />
            {/* Curved flukes */}
            <path
              d="M15 44 C15 66 40 70 40 70 C40 70 65 66 65 44 L57 47 C55 57 45 61 40 61 C35 61 25 57 23 47 Z"
              fill="#94a3b8"
              stroke="#08111a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Kelp seaweed accent */}
            <path
              d="M57 38 C63 39 66 49 60 56 C57 59 53 56 56 50"
              fill="none"
              stroke="#4ade80"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            {/* Starfish */}
            <polygon
              points="40,46 43,53 50,53 45,58 47,65 40,61 33,65 35,58 30,53 37,53"
              fill="#facc15"
              stroke="#08111a"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'GOLDEN_LURE':
        return (
          <svg viewBox="0 0 80 80" className="w-[90%] h-[90%] drop-shadow-[0_3px_2px_rgba(0,0,0,0.65)]">
            {/* Sparkles */}
            <circle cx="17" cy="22" r="3" fill="#fef08a" />
            <circle cx="64" cy="24" r="2.5" fill="#fef08a" />
            {/* Golden fishing reel / trophy bobber */}
            <circle cx="40" cy="42" r="23" fill="#f59e0b" stroke="#180d03" strokeWidth="4" />
            <circle cx="40" cy="42" r="16" fill="#fde047" stroke="#92400e" strokeWidth="2.5" />
            <circle cx="40" cy="42" r="7" fill="#b45309" stroke="#180d03" strokeWidth="2.5" />
            {/* Reel crank handle */}
            <path
              d="M56 36 L67 24 L71 28 L61 40"
              fill="#fbbf24"
              stroke="#180d03"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <circle cx="68" cy="24" r="4.5" fill="#ef4444" stroke="#180d03" strokeWidth="2.5" />
            {/* Top gold crown hook */}
            <path
              d="M32 19 L40 10 L48 19 Z"
              fill="#fef08a"
              stroke="#180d03"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'RAINBOW_HOOK':
        return (
          <svg viewBox="0 0 80 80" className="w-[94%] h-[94%] drop-shadow-[0_0_10px_rgba(250,204,21,0.85)]">
            <defs>
              <linearGradient id="lr-rainbow-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f43f5e" />
                <stop offset="28%" stopColor="#f59e0b" />
                <stop offset="55%" stopColor="#22c55e" />
                <stop offset="80%" stopColor="#06b6d4" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </defs>
            {/* Radiant starburst */}
            <circle cx="40" cy="40" r="28" fill="url(#lr-rainbow-grad)" opacity="0.28" />
            <path
              d="M16 42 C16 24 64 24 64 42"
              fill="none"
              stroke="#111827"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M16 42 C16 24 64 24 64 42"
              fill="none"
              stroke="url(#lr-rainbow-grad)"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            {/* Big gold hook hanging in center */}
            <path
              d="M44 18 L44 50 C44 63 26 63 25 50 C25 44 28 40 31 39"
              fill="none"
              stroke="#140c02"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d="M44 18 L44 50 C44 63 26 63 25 50 C25 44 28 40 31 39"
              fill="none"
              stroke="#fde047"
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <polygon points="44,11 47,17 53,18 48,22 49,28 44,25 39,28 40,22 35,18 41,17" fill="#fef08a" stroke="#140c02" strokeWidth="2" />
          </svg>
        );

      case 'FS':
        return (
          <svg viewBox="0 0 80 80" className="w-[96%] h-[96%] drop-shadow-[0_3px_5px_rgba(0,0,0,0.85)]">
            {/* Lifebuoy ring */}
            <circle cx="40" cy="40" r="28" fill="#e2e8f0" stroke="#08111a" strokeWidth="4" />
            {/* Blue/orange life ring quadrants */}
            <path d="M40 12 A28 28 0 0 1 68 40 L55 40 A15 15 0 0 0 40 25 Z" fill="#38bdf8" stroke="#08111a" strokeWidth="2.5" />
            <path d="M40 68 A28 28 0 0 1 12 40 L25 40 A15 15 0 0 0 40 55 Z" fill="#38bdf8" stroke="#08111a" strokeWidth="2.5" />
            <circle cx="40" cy="40" r="15" fill="#1e293b" stroke="#08111a" strokeWidth="3" />
            {/* Bold yellow FS letters */}
            <text
              x="40"
              y="50"
              textAnchor="middle"
              fontSize="31"
              fontWeight="900"
              fontFamily="'Arial Black', Impact, sans-serif"
              fill="#facc15"
              stroke="#08111a"
              strokeWidth="6"
              paintOrder="stroke"
            >
              FS
            </text>
          </svg>
        );
    }
  };

  return <div className={wrapClass}>{renderSvg()}</div>;
};

export const GoldenRevealBadge: React.FC<{ item: GoldenSquareRevealItem }> = ({ item }) => {
  if (item.revealType === 'clover_mult') {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center animate-multiplier-pop">
        <div className="w-[84%] h-[84%] rounded-full bg-gradient-to-br from-emerald-300 via-emerald-500 to-green-800 border-2 border-[#052e16] shadow-[0_0_16px_rgba(16,185,129,0.95)] flex flex-col items-center justify-center">
          <span className="text-[11px] sm:text-xs font-black text-white drop-shadow">🍀 ×{item.value}</span>
        </div>
      </div>
    );
  }

  const palette =
    item.revealType === 'gold_coin'
      ? 'from-yellow-200 via-amber-400 to-amber-700 text-[#3b1c00] border-[#451a03] shadow-[0_0_14px_rgba(250,204,21,0.85)]'
      : item.revealType === 'silver_coin'
      ? 'from-slate-100 via-slate-300 to-slate-500 text-slate-950 border-slate-800 shadow-[0_0_10px_rgba(226,232,240,0.65)]'
      : 'from-amber-300 via-orange-500 to-amber-900 text-white border-[#2e1002]';

  return (
    <div className="w-full h-full flex items-center justify-center p-1 animate-multiplier-pop">
      <div
        className={`relative w-full aspect-square rounded-full bg-gradient-to-br ${palette} border-2 flex items-center justify-center font-black tabular-nums text-[10px] sm:text-xs overflow-hidden`}
      >
        <span className="relative z-10 drop-shadow-sm">{item.value}×</span>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-gold-shimmer pointer-events-none" />
      </div>
    </div>
  );
};

/**
 * Transparent comic vector Rocky Shiba Fisherman standing in a wooden fishing rowboat
 * with articulated animated fishing rod, flexing line, swinging hook, and water wake.
 */
export const RockyBoatAnimatedScene: React.FC<{
  isSpinning?: boolean;
  isCelebrating?: boolean;
}> = ({ isSpinning = false, isCelebrating = false }) => {
  const rodAnimClass = isCelebrating || isSpinning ? 'animate-rod-tug' : 'animate-rod-flex';
  const boatAnimClass = isCelebrating ? 'animate-boat-celebrate' : 'animate-boat-bob';

  return (
    <svg
      viewBox="0 0 320 220"
      className={`w-full h-full overflow-visible drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] ${boatAnimClass}`}
    >
      <defs>
        <linearGradient id="rb-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="55%" stopColor="#7c2d12" />
          <stop offset="100%" stopColor="#451a03" />
        </linearGradient>
        <linearGradient id="rb-wood-inner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#92400e" />
          <stop offset="100%" stopColor="#431407" />
        </linearGradient>
        <linearGradient id="rb-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="rb-boots" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
      </defs>

      {/* Water Ripples, Wake & Comic Celebration Splashes Around Boat */}
      <ellipse
        cx="165"
        cy="196"
        rx="132"
        ry="15"
        fill="none"
        stroke="#67e8f9"
        strokeWidth="2.5"
        opacity="0.55"
        className="animate-water-ripple"
      />
      <path
        d="M28 192 Q95 204 165 198 Q235 205 298 190"
        fill="none"
        stroke="#a5f3fc"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.75"
      />
      {(isCelebrating || isSpinning) && (
        <g className="animate-water-splash-crown" style={{ transformOrigin: '165px 190px' }}>
          {/* Bow Left Comic Splash */}
          <path
            d="M36 184 Q20 164 12 172 Q22 176 28 189 M44 179 Q36 154 24 160 Q35 166 40 183"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <circle cx="10" cy="164" r="3.5" fill="#ffffff" />
          <circle cx="23" cy="151" r="2.8" fill="#bae6fd" />
          {/* Stern Right Comic Splash */}
          <path
            d="M286 182 Q302 158 312 167 Q301 172 294 186 M276 177 Q288 148 299 156 Q288 164 282 180"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <circle cx="313" cy="158" r="3.5" fill="#ffffff" />
          <circle cx="298" cy="146" r="3" fill="#bae6fd" />
        </g>
      )}

      {/* Wooden Rowboat Hull (Back Rim) */}
      <path
        d="M32 162 Q165 148 296 154 L276 190 Q165 205 54 188 Z"
        fill="url(#rb-wood-inner)"
        stroke="#160a03"
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Tackle Box & Blue Rope in Left Bow of Boat */}
      <rect x="64" y="152" width="32" height="18" rx="3" fill="#d97706" stroke="#160a03" strokeWidth="3" />
      <rect x="73" y="147" width="14" height="5" rx="2" fill="#94a3b8" stroke="#160a03" strokeWidth="2.5" />
      <path
        d="M104 164 C112 156 122 158 124 166"
        fill="none"
        stroke="#22d3ee"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Rocky Fisherman Standing Inside Boat */}
      <g className="animate-rocky-bob">
        {/* Bushy Tail */}
        <path
          d="M148 134 C122 128 112 106 128 96 C140 90 152 106 152 122"
          fill="url(#rb-fur)"
          stroke="#160a03"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />

        {/* Teal Rubber Boots */}
        <path
          d="M152 145 L150 175 L167 177 L169 145 Z"
          fill="url(#rb-boots)"
          stroke="#09191b"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M180 145 L182 177 L200 175 L197 145 Z"
          fill="url(#rb-boots)"
          stroke="#09191b"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Fishing Vest & Body */}
        <rect
          x="148"
          y="96"
          width="52"
          height="52"
          rx="14"
          fill="#64748b"
          stroke="#160a03"
          strokeWidth="3.8"
        />
        {/* Vest Front Straps & Pockets */}
        <path d="M174 97 L174 146" stroke="#160a03" strokeWidth="3" />
        <rect x="154" y="120" width="14" height="14" rx="3" fill="#94a3b8" stroke="#160a03" strokeWidth="2.5" />
        <rect x="180" y="120" width="14" height="14" rx="3" fill="#94a3b8" stroke="#160a03" strokeWidth="2.5" />
        {/* Red bandana */}
        <polygon points="163,98 185,98 174,111" fill="#e11d48" stroke="#160a03" strokeWidth="2.8" />

        {/* Shiba Inu Head & Cheeks */}
        <path
          d="M142 74 C140 50 156 40 175 40 C194 40 210 52 208 74 C207 90 192 98 175 98 C157 98 143 90 142 74 Z"
          fill="url(#rb-fur)"
          stroke="#160a03"
          strokeWidth="3.8"
        />
        {/* White Cream Snout & Cheeks */}
        <path
          d="M145 77 C152 67 166 67 175 72 C184 67 198 67 205 77 C201 92 188 97 175 97 C161 97 148 92 145 77 Z"
          fill="#fef3c7"
        />
        {/* Ears poking through hat */}
        <polygon points="145,52 138,34 157,43" fill="#ea580c" stroke="#160a03" strokeWidth="3.4" strokeLinejoin="round" />
        <polygon points="204,52 211,34 192,43" fill="#ea580c" stroke="#160a03" strokeWidth="3.4" strokeLinejoin="round" />

        {/* Eyes & Brows (Cheerful Sparkle Eyes on Celebration!) */}
        {isCelebrating ? (
          <>
            <path d="M157 68 Q163 60 169 68" fill="none" stroke="#160a03" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M181 68 Q187 60 193 68" fill="none" stroke="#160a03" strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="151" cy="76" r="4" fill="#fb7185" opacity="0.55" />
            <circle cx="199" cy="76" r="4" fill="#fb7185" opacity="0.55" />
          </>
        ) : (
          <>
            <circle cx="163" cy="67" r="4.5" fill="#ffffff" stroke="#160a03" strokeWidth="2.2" />
            <circle cx="164" cy="67" r="2.2" fill="#0f172a" />
            <circle cx="187" cy="67" r="4.5" fill="#ffffff" stroke="#160a03" strokeWidth="2.2" />
            <circle cx="186" cy="67" r="2.2" fill="#0f172a" />
            <path d="M155 59 L169 63" stroke="#160a03" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M195 59 L181 63" stroke="#160a03" strokeWidth="3.5" strokeLinecap="round" />
          </>
        )}

        {/* Nose, Smile & Handlebar Mustache */}
        <ellipse cx="175" cy="74" rx="5.5" ry="4" fill="#160a03" />
        {isCelebrating && (
          <path d="M167 86 Q175 95 183 86 Z" fill="#e11d48" stroke="#160a03" strokeWidth="2" />
        )}
        <path
          d="M175 78 C166 78 158 87 151 82 C155 91 168 89 175 83 C182 89 195 91 199 82 C192 87 184 78 175 78 Z"
          fill="#29170b"
          stroke="#0f0803"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Tan Fishing Bucket Hat with Colorful Lures */}
        <path
          d="M148 49 C150 30 164 25 175 25 C186 25 200 30 202 49 Z"
          fill="#d6b47c"
          stroke="#160a03"
          strokeWidth="3.5"
        />
        <rect x="148" y="42" width="54" height="7" fill="#92400e" stroke="#160a03" strokeWidth="2.5" />
        {/* Hat Brim */}
        <path
          d="M133 50 Q175 44 217 50 Q175 58 133 50 Z"
          fill="#e7cb96"
          stroke="#160a03"
          strokeWidth="3.5"
        />
        {/* Tiny Lure Hook & Feather on Hat */}
        <path d="M158 34 L164 46" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
        <circle cx="187" cy="43" r="3.5" fill="#22d3ee" stroke="#160a03" strokeWidth="2" />

        {/* Right / Left Arm: Raises Cheer Fist on Celebration, Holds Rod Otherwise */}
        {isCelebrating ? (
          <g>
            <path
              d="M152 108 Q132 88 124 68"
              fill="none"
              stroke="#fb923c"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M152 108 Q132 88 124 68"
              fill="none"
              stroke="#160a03"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="123" cy="64" r="7.5" fill="#fef3c7" stroke="#160a03" strokeWidth="3" />
          </g>
        ) : (
          <g>
            <path
              d="M196 108 Q210 124 195 138"
              fill="none"
              stroke="#fb923c"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M196 108 Q210 124 195 138"
              fill="none"
              stroke="#160a03"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="195" cy="138" r="6.5" fill="#fef3c7" stroke="#160a03" strokeWidth="3" />
          </g>
        )}
      </g>

      {/* Wooden Rowboat Front Gunwale (Overlaps Lower Boots cleanly!) */}
      <path
        d="M32 162 Q165 182 296 154 L279 192 Q165 212 52 190 Z"
        fill="url(#rb-wood)"
        stroke="#160a03"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M58 177 Q165 194 274 172" fill="none" stroke="#451a03" strokeWidth="2.5" opacity="0.8" />

      {/* Articulated Flexing Fishing Rod + Animated Line & Swinging Hook */}
      <g className={rodAnimClass}>
        {/* Fishing Rod Handle & Golden Reel */}
        <line
          x1="154"
          y1="156"
          x2="274"
          y2="44"
          stroke="#160a03"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <line
          x1="154"
          y1="156"
          x2="274"
          y2="44"
          stroke="#92400e"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Metallic Rod Tip */}
        <line
          x1="215"
          y1="99"
          x2="274"
          y2="44"
          stroke="#cbd5e1"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Golden Energy Spark at Rod Tip when Active */}
        {(isCelebrating || isSpinning) && (
          <circle
            cx="274"
            cy="44"
            r="7"
            fill="#fde047"
            opacity="0.85"
            className="animate-ping"
          />
        )}
        {/* Reel Spinner */}
        <circle cx="188" cy="128" r="8" fill="#eab308" stroke="#160a03" strokeWidth="3" />
        <circle cx="188" cy="128" r="3" fill="#160a03" />

        {/* Swinging Line & Gleaming Hook Dangling from Rod Tip */}
        <g className="animate-hook-swing">
          <path
            d="M274 44 Q282 88 274 128"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="2"
            strokeDasharray="3 2"
          />
          {/* Red/White Mini Bobber on Line */}
          <circle cx="276" cy="96" r="5" fill="#ef4444" stroke="#160a03" strokeWidth="2" />
          <path d="M271 96 A5 5 0 0 0 281 96 Z" fill="#ffffff" stroke="#160a03" strokeWidth="1.5" />
          {/* Steel J-Hook */}
          <path
            d="M274 128 L274 146 C274 155 262 155 261 146 L264 143"
            fill="none"
            stroke="#160a03"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M274 128 L274 146 C274 155 262 155 261 146 L264 143"
            fill="none"
            stroke={isCelebrating ? '#fde047' : '#f8fafc'}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
};
