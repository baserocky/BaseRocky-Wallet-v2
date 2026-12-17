import React from 'react';

/**
 * Intro sunlit water/air bubbles rising gently over the valley backdrop.
 */
export const IntroAmbientBubbles: React.FC = () => {
  const bubbles = [
    { left: '16%', top: '76%', size: 22, delay: '0s', dur: '5.8s', bx: '14px' },
    { left: '28%', top: '86%', size: 14, delay: '1.1s', dur: '4.9s', bx: '-12px' },
    { left: '72%', top: '80%', size: 20, delay: '0.6s', dur: '6.2s', bx: '18px' },
    { left: '84%', top: '72%', size: 12, delay: '2.1s', dur: '5.1s', bx: '-16px' },
    { left: '46%', top: '34%', size: 18, delay: '1.6s', dur: '6.5s', bx: '10px' },
    { left: '22%', top: '28%', size: 24, delay: '2.8s', dur: '6.9s', bx: '-18px' }
  ];

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none z-[12]">
      {bubbles.map((b, idx) => (
        <div
          key={idx}
          style={
            {
              left: b.left,
              top: b.top,
              width: `${b.size}px`,
              height: `${b.size}px`,
              animationDelay: b.delay,
              '--bdur': b.dur,
              '--bx': b.bx
            } as React.CSSProperties
          }
          className="absolute rounded-full border border-white/60 bg-gradient-to-br from-white/35 via-cyan-100/10 to-transparent shadow-[inset_0_2px_6px_rgba(255,255,255,0.55)] animate-intro-bubble"
        />
      ))}
    </div>
  );
};

/**
 * Living River Water Trout Leaps & Splash Crowns synchronized with spins and big wins.
 */
export const RiverLifeLayer: React.FC<{
  splashBurstKey: number;
  isCelebrating: boolean;
}> = ({ splashBurstKey, isCelebrating }) => {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-x-0 bottom-0 h-[36%] overflow-hidden pointer-events-none z-[5]"
    >
      {/* Leaping Left Blue Trout + Water Ripple */}
      <div className="absolute left-[14%] bottom-[24%] w-14 h-12 animate-fish-leap-left">
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]">
          <path d="M46 54 L63 66 L58 50 L68 41 L50 42 Z" fill="#228be6" stroke="#08131d" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M36 18 L51 12 L52 26 Z" fill="#38bdf8" stroke="#08131d" strokeWidth="3.2" strokeLinejoin="round" />
          <path
            d="M22 25 C34 14 57 22 57 40 C57 52 47 62 34 61 C26 60 21 53 26 45 C31 38 19 36 22 25 Z"
            fill="#60b6f7"
            stroke="#08131d"
            strokeWidth="3.8"
          />
          <circle cx="29" cy="26" r="5.5" fill="#ffffff" stroke="#08131d" strokeWidth="2.5" />
          <circle cx="28" cy="26" r="2.2" fill="#08131d" />
        </svg>
      </div>

      {/* Leaping Right Blue Trout (Near Boat Side) */}
      <div
        className="absolute right-[26%] bottom-[22%] w-12 h-11 animate-fish-leap-right"
        style={{ animationDelay: isCelebrating ? '0.1s' : '2.4s' }}
      >
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]">
          <path d="M46 54 L63 66 L58 50 L68 41 L50 42 Z" fill="#38bdf8" stroke="#08131d" strokeWidth="3.5" strokeLinejoin="round" />
          <path
            d="M22 25 C34 14 57 22 57 40 C57 52 47 62 34 61 C26 60 21 53 26 45 C31 38 19 36 22 25 Z"
            fill="#7dd3fc"
            stroke="#08131d"
            strokeWidth="3.8"
          />
          <circle cx="29" cy="26" r="5.5" fill="#ffffff" stroke="#08131d" strokeWidth="2.5" />
          <circle cx="28" cy="26" r="2.2" fill="#08131d" />
        </svg>
      </div>

      {/* Dynamic Comic Splash Crown on Spin Hit / Cascade / Rainbow / Win */}
      {splashBurstKey > 0 && (
        <div
          key={splashBurstKey}
          className="absolute left-[22%] sm:left-[26%] bottom-[24%] w-28 h-16 animate-water-splash-crown"
        >
          <svg viewBox="0 0 120 70" className="w-full h-full overflow-visible">
            <path
              d="M12 60 Q28 24 44 46 Q60 12 72 44 Q90 22 108 60 Q60 68 12 60 Z"
              fill="#e0f2fe"
              stroke="#0c4a6e"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="26" cy="22" r="4" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
            <circle cx="58" cy="8" r="5" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
            <circle cx="94" cy="20" r="4" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
            <ellipse cx="60" cy="61" rx="46" ry="7" fill="none" stroke="#a5f3fc" strokeWidth="2.5" opacity="0.85" />
          </svg>
        </div>
      )}
    </div>
  );
};

/**
 * Golden Comet Energy Trails sweeping through matched cluster cells inside the 6x5 grid.
 */
export const CrateClusterCometOverlay: React.FC<{
  coords: Array<{ col: number; row: number }>;
  cols: number;
  rows: number;
}> = ({ coords, cols, rows }) => {
  if (coords.length < 2) return null;

  // Order coordinates smoothly left-to-right, top-to-bottom so the golden comet glides cleanly
  const ordered = [...coords].sort((a, b) => a.col - b.col || a.row - b.row);
  const pts = ordered.map(p => ({
    x: ((p.col + 0.5) / cols) * 600,
    y: ((p.row + 0.5) / rows) * 500
  }));

  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = (prev.x + curr.x) / 2;
    const cy = Math.min(prev.y, curr.y) - 18;
    d += ` Q ${cx} ${cy}, ${curr.x} ${curr.y}`;
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 500"
      preserveAspectRatio="none"
      className="absolute inset-1 w-[calc(100%-8px)] h-[calc(100%-8px)] pointer-events-none z-[25] overflow-visible"
    >
      <defs>
        <linearGradient id="lr-comet-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      {/* Wide golden aura */}
      <path
        d={d}
        fill="none"
        stroke="rgba(250, 204, 21, 0.5)"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-cluster-comet"
      />
      {/* Crisp glowing core trail */}
      <path
        d={d}
        fill="none"
        stroke="url(#lr-comet-grad)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-cluster-comet"
      />
      {/* Bright starburst spark nodes at matched tiles */}
      {pts.map((pt, i) => (
        <g key={i} transform={`translate(${pt.x}, ${pt.y})`}>
          <circle r="11" fill="#fef08a" opacity="0.7" />
          <circle r="5" fill="#ffffff" />
        </g>
      ))}
    </svg>
  );
};

/**
 * Electric Gold & Cyan Lightning Beams shooting from Rocky's boat hook up to Rainbow / Golden / FS targets!
 */
export const HookLightningBeamsOverlay: React.FC<{
  targets: Array<{ col: number; row: number; tone?: 'gold' | 'cyan' }>;
  cols: number;
  rows: number;
}> = ({ targets, cols, rows }) => {
  if (targets.length === 0) return null;

  // Origin approximates Rocky's rod/hook tip sitting just below bottom-right of crate
  const originX = 485;
  const originY = 580;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 500"
      preserveAspectRatio="none"
      className="absolute inset-1 w-[calc(100%-8px)] h-[calc(100%-8px)] pointer-events-none z-[35] overflow-visible"
    >
      {/* Glowing Hook Launch Core */}
      <circle cx={originX} cy={originY} r="20" fill="#fef08a" opacity="0.85" />
      <circle cx={originX} cy={originY} r="9" fill="#ffffff" />

      {targets.slice(0, 12).map((t, idx) => {
        const tx = ((t.col + 0.5) / cols) * 600;
        const ty = ((t.row + 0.5) / rows) * 500;
        const midX1 = originX + (tx - originX) * 0.35 + (idx % 2 === 0 ? 22 : -22);
        const midY1 = originY + (ty - originY) * 0.38 - 14;
        const midX2 = originX + (tx - originX) * 0.72 + (idx % 2 === 0 ? -18 : 18);
        const midY2 = originY + (ty - originY) * 0.74 + 10;
        const pathD = `M ${originX} ${originY} L ${midX1} ${midY1} L ${midX2} ${midY2} L ${tx} ${ty}`;
        const isCyan = t.tone === 'cyan';

        return (
          <g key={`${t.col}-${t.row}-${idx}`}>
            {/* Outer electric glow */}
            <path
              d={pathD}
              fill="none"
              stroke={isCyan ? 'rgba(34,211,238,0.65)' : 'rgba(250,204,21,0.72)'}
              strokeWidth="16"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-hook-zap"
            />
            {/* Inner high-voltage white-gold core */}
            <path
              d={pathD}
              fill="none"
              stroke={isCyan ? '#a5f3fc' : '#fef9c3'}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-hook-zap"
            />
            {/* Impact Starburst Flare on Target Cell */}
            <g transform={`translate(${tx}, ${ty})`}>
              <polygon
                points="0,-32 8,-9 32,0 8,9 0,32 -8,9 -32,0 -8,-9"
                fill={isCyan ? '#67e8f9' : '#fef08a'}
                opacity="0.92"
              />
              <circle r="13" fill="#ffffff" />
            </g>
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Fireworks blooming over crate top + Erupting 3D spinning gold coin fountain during Wins & Mega Wins.
 */
export const WinFireworksAndCoinsLayer: React.FC<{
  active: boolean;
  tier: 'win' | 'big' | 'mega' | 'epic';
}> = ({ active, tier }) => {
  if (!active) return null;

  const fireworks = [
    { left: '16%', top: '8%', color: '#fef08a', delay: '0s', size: 84 },
    { left: '78%', top: '10%', color: '#fde047', delay: '0.35s', size: 92 },
    { left: '48%', top: '4%', color: '#67e8f9', delay: '0.65s', size: 78 }
  ];

  const coinCount = tier === 'epic' ? 22 : tier === 'mega' ? 18 : 12;
  const coins = Array.from({ length: coinCount }, (_, i) => {
    const spreadX = ((i % 7) - 3) * 44 + (i % 2 === 0 ? 12 : -12);
    const apexY = -140 - (i % 5) * 42;
    const dur = 1.15 + (i % 4) * 0.22;
    const delay = (i % 6) * 0.14;
    const size = 22 + (i % 3) * 7;
    return { spreadX, apexY, dur, delay, size };
  });

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none z-[25]">
      {/* Comic Golden Firework Starbursts Above Crate */}
      {fireworks.map((fw, idx) => (
        <div
          key={idx}
          style={{
            left: fw.left,
            top: fw.top,
            width: `${fw.size}px`,
            height: `${fw.size}px`,
            animationDelay: fw.delay
          }}
          className="absolute -translate-x-1/2 animate-firework-bloom"
        >
          <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(deg => (
              <line
                key={deg}
                x1="50"
                y1="50"
                x2={50 + 42 * Math.cos((deg * Math.PI) / 180)}
                y2={50 + 42 * Math.sin((deg * Math.PI) / 180)}
                stroke={fw.color}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray="10 6"
              />
            ))}
            <circle cx="50" cy="50" r="8" fill="#ffffff" />
          </svg>
        </div>
      ))}

      {/* Golden Splash Glow + Erupting Coin Fountain Near Boat & Crate Bottom */}
      <div className="absolute left-1/2 bottom-[23%] -translate-x-1/2 w-28 h-28 rounded-full bg-[radial-gradient(circle,rgba(254,240,138,0.8)_0%,rgba(245,158,11,0.35)_55%,transparent_75%)] blur-sm animate-pulse" />
      <div className="absolute left-1/2 bottom-[25%]">
        {coins.map((c, idx) => (
          <div
            key={idx}
            style={
              {
                width: `${c.size}px`,
                height: `${c.size}px`,
                marginLeft: `-${c.size / 2}px`,
                '--cx': `${c.spreadX}px`,
                '--cy': `${c.apexY}px`,
                '--cdur': `${c.dur}s`,
                animationDelay: `${c.delay}s`
              } as React.CSSProperties
            }
            className="absolute rounded-full bg-gradient-to-br from-[#fef9c3] via-[#facc15] to-[#b45309] border-2 border-[#451a03] shadow-[0_0_12px_rgba(250,204,21,0.85)] flex items-center justify-center animate-coin-fountain"
          >
            <span className="font-black text-[#451a03] text-[10px] leading-none">$</span>
          </div>
        ))}
      </div>
    </div>
  );
};
