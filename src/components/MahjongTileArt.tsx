import React from 'react';
import { MahjongSymbolId } from '../services/mahjongSlotService';

interface MahjongTileArtProps {
  symbol: MahjongSymbolId;
  goldPlated?: boolean;
  isWinning?: boolean;
  isShattering?: boolean;
  isTransforming?: boolean;
  justTransformed?: boolean;
  isDropping?: boolean;
  dropDelayMs?: number;
  isScatterHighlight?: boolean;
  compact?: boolean;
}

const BambooStalk: React.FC<{ x: number; y: number; color: string; height?: number }> = ({
  x,
  y,
  color,
  height = 18
}) => (
  <g transform={`translate(${x}, ${y})`}>
    <rect x="-3.4" y={-height / 2} width="6.8" height={height} rx="3.2" fill={color} />
    <rect x="-4.2" y="-1.8" width="8.4" height="3.6" rx="1.5" fill={color} />
    <circle cx="0" cy="0" r="1.25" fill="#fffdf5" />
    <line x1="-1.1" y1={-height / 2 + 2.5} x2="-1.1" y2="-3" stroke="#fff" strokeWidth="1" opacity="0.4" strokeLinecap="round" />
    <line x1="-1.1" y1="3" x2="-1.1" y2={height / 2 - 2.5} stroke="#fff" strokeWidth="1" opacity="0.4" strokeLinecap="round" />
  </g>
);

const DotCoin: React.FC<{ cx: number; cy: number; r: number; ring: string; inner: string }> = ({
  cx,
  cy,
  r,
  ring,
  inner
}) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={ring} />
    <circle cx={cx} cy={cy} r={r * 0.72} fill="#fffdf5" />
    <circle cx={cx} cy={cy} r={r * 0.5} fill={inner} />
    <circle cx={cx} cy={cy} r={r * 0.2} fill="#fffdf5" />
  </g>
);

// Zero <defs> / zero filter attributes per tile for silky 60fps scrolling on mobile GPUs
const SymbolGlyph: React.FC<{ symbol: MahjongSymbolId }> = React.memo(({ symbol }) => {
  switch (symbol) {
    case 'WILD':
      return (
        <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
          <circle cx="32" cy="30" r="21" fill="#fef08a" opacity="0.32" />
          {/* Golden ingot body */}
          <path
            d="M10 34 C10 21, 20 20, 24 25 L40 25 C44 20, 54 21, 54 34 C54 46, 43 50, 32 50 C21 50, 10 46, 10 34 Z"
            fill="#f59e0b"
            stroke="#78350f"
            strokeWidth="1.8"
          />
          <path
            d="M14 34 C14 27, 22 27, 25 30 L39 30 C42 27, 50 27, 50 34 C50 42, 41 45, 32 45 C23 45, 14 42, 14 34 Z"
            fill="#fbbf24"
          />
          <ellipse cx="32" cy="24.5" rx="11.5" ry="6" fill="#fef08a" stroke="#b45309" strokeWidth="1.4" />
          <ellipse cx="32" cy="23.5" rx="7" ry="2.8" fill="#fffbeb" />
          {/* Sparkles */}
          <path d="M15 13 L16.4 16.6 L20 18 L16.4 19.4 L15 23 L13.6 19.4 L10 18 L13.6 16.6 Z" fill="#fef9c3" />
          <path d="M50 11 L51 13.6 L53.6 14.6 L51 15.6 L50 18.2 L49 15.6 L46.4 14.6 L49 13.6 Z" fill="#fffbeb" />
          <text
            x="32"
            y="63"
            textAnchor="middle"
            fontSize="16"
            fontWeight="900"
            fill="#7c2d12"
            stroke="#fef08a"
            strokeWidth="3.5"
            paintOrder="stroke fill"
            letterSpacing="0.6"
          >
            WILD
          </text>
        </svg>
      );

    case 'SCATTER':
      return (
        <svg viewBox="0 0 64 74" className="w-[96%] h-[96%]">
          <rect x="4" y="4" width="56" height="66" rx="8" fill="#b91c1c" stroke="#facc15" strokeWidth="3" />
          <rect x="9" y="9" width="46" height="56" rx="5" fill="#991b1b" stroke="#fde047" strokeWidth="1.1" strokeDasharray="3 2" opacity="0.8" />
          <text
            x="32"
            y="44"
            textAnchor="middle"
            fontSize="36"
            fontWeight="900"
            fill="#facc15"
            stroke="#450a0a"
            strokeWidth="2.4"
            paintOrder="stroke fill"
            style={{ fontFamily: '"Noto Serif SC", "PingFang SC", "Hiragino Mincho ProN", serif' }}
          >
            胡
          </text>
          <rect x="8" y="51" width="48" height="14" rx="4" fill="#450a0a" opacity="0.88" />
          <text x="32" y="61.5" textAnchor="middle" fontSize="9.2" fontWeight="900" fill="#fde047" letterSpacing="0.8">
            SCATTER
          </text>
        </svg>
      );

    case 'FA':
      return (
        <svg viewBox="0 0 64 74" className="w-[90%] h-[90%]">
          <text
            x="32"
            y="49"
            textAnchor="middle"
            fontSize="43"
            fontWeight="900"
            fill="#047857"
            stroke="#022c22"
            strokeWidth="1.1"
            style={{ fontFamily: '"Noto Serif SC", "PingFang SC", serif' }}
          >
            發
          </text>
          <circle cx="32" cy="10" r="2.2" fill="#059669" opacity="0.5" />
          <circle cx="32" cy="64" r="2.2" fill="#059669" opacity="0.5" />
        </svg>
      );

    case 'ZHONG':
      return (
        <svg viewBox="0 0 64 74" className="w-[90%] h-[90%]">
          <text
            x="32"
            y="50"
            textAnchor="middle"
            fontSize="45"
            fontWeight="900"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="1"
            style={{ fontFamily: '"Noto Serif SC", "PingFang SC", serif' }}
          >
            中
          </text>
        </svg>
      );

    case 'BAIBAN':
      return (
        <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
          <rect x="9" y="9" width="46" height="56" rx="5" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="3.8" />
          <rect x="14.5" y="14.5" width="35" height="45" rx="3" fill="none" stroke="#3b82f6" strokeWidth="1.6" />
          <path d="M9 21 L21 9 M43 9 L55 21 M9 53 L21 65 M43 65 L55 53" stroke="#1e40af" strokeWidth="1.8" />
          <circle cx="32" cy="37" r="6" fill="none" stroke="#1d4ed8" strokeWidth="2.2" />
          <circle cx="32" cy="37" r="2.2" fill="#2563eb" />
        </svg>
      );

    case 'WAN8':
      return (
        <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
          <text
            x="32"
            y="32"
            textAnchor="middle"
            fontSize="29"
            fontWeight="900"
            fill="#1e293b"
            style={{ fontFamily: '"Noto Serif SC", "PingFang SC", serif' }}
          >
            八
          </text>
          <text
            x="32"
            y="62"
            textAnchor="middle"
            fontSize="29"
            fontWeight="900"
            fill="#dc2626"
            style={{ fontFamily: '"Noto Serif SC", "PingFang SC", serif' }}
          >
            萬
          </text>
        </svg>
      );

    case 'BAM5':
      return (
        <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
          <BambooStalk x={16} y={20} color="#059669" height={19} />
          <BambooStalk x={48} y={20} color="#059669" height={19} />
          <BambooStalk x={32} y={37} color="#dc2626" height={19} />
          <BambooStalk x={16} y={54} color="#059669" height={19} />
          <BambooStalk x={48} y={54} color="#059669" height={19} />
        </svg>
      );

    case 'BAM2':
      return (
        <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
          <BambooStalk x={32} y={22} color="#1d4ed8" height={22} />
          <BambooStalk x={32} y={52} color="#059669" height={22} />
        </svg>
      );

    case 'DOT5':
      return (
        <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
          <DotCoin cx={17} cy={19} r={9.5} ring="#1d4ed8" inner="#059669" />
          <DotCoin cx={47} cy={19} r={9.5} ring="#059669" inner="#1d4ed8" />
          <DotCoin cx={32} cy={37} r={10} ring="#dc2626" inner="#f59e0b" />
          <DotCoin cx={17} cy={55} r={9.5} ring="#059669" inner="#1d4ed8" />
          <DotCoin cx={47} cy={55} r={9.5} ring="#1d4ed8" inner="#059669" />
        </svg>
      );

    case 'DOT2':
    default:
      return (
        <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
          <DotCoin cx={32} cy={22} r={12.5} ring="#1d4ed8" inner="#3b82f6" />
          <DotCoin cx={32} cy={52} r={12.5} ring="#059669" inner="#10b981" />
        </svg>
      );
  }
});

SymbolGlyph.displayName = 'SymbolGlyph';

const MahjongTileArtComponent: React.FC<MahjongTileArtProps> = ({
  symbol,
  goldPlated = false,
  isWinning = false,
  isShattering = false,
  isTransforming = false,
  justTransformed = false,
  isDropping = false,
  dropDelayMs = 0,
  isScatterHighlight = false,
  compact = false
}) => {
  const isWild = symbol === 'WILD';
  const isScatter = symbol === 'SCATTER';

  const faceClasses = isScatter
    ? 'bg-gradient-to-b from-[#dc2626] via-[#b91c1c] to-[#7f1d1d] border-[#facc15]'
    : isWild
    ? 'bg-gradient-to-b from-[#fef3c7] via-[#f59e0b] to-[#b45309] border-[#fef08a]'
    : goldPlated
    ? 'bg-gradient-to-b from-[#fffbeb] via-[#fde68a] to-[#eab308] border-[#f59e0b]'
    : 'bg-gradient-to-b from-[#fffdf7] via-[#f7f0df] to-[#e6d8be] border-[#d6c29d]';

  const backBevelClasses = isScatter
    ? 'bg-[#5c1111]'
    : isWild || goldPlated
    ? 'bg-[#92400e]'
    : 'bg-[#047857]';

  const animClass = isShattering
    ? 'animate-mj-shatter z-30'
    : isTransforming
    ? 'animate-mj-gold-flip z-30'
    : isWinning
    ? 'animate-mj-win-pop z-20'
    : isScatterHighlight
    ? 'animate-mj-scatter-pulse z-20'
    : isDropping
    ? 'animate-mj-cascade-fall'
    : '';

  return (
    <div
      className={`relative w-full h-full select-none ${animClass}`}
      style={
        isDropping && dropDelayMs > 0
          ? { animationDelay: `${dropDelayMs}ms`, contain: 'layout paint' }
          : { contain: 'layout paint' }
      }
    >
      {/* 3D beveled mahjong base */}
      <div
        className={`relative w-full h-full rounded-[7px] ${backBevelClasses} ${
          compact ? 'pb-[2px]' : 'pb-[3px] pr-[1px]'
        } shadow-[0_2px_4px_rgba(0,0,0,0.42)]`}
      >
        {/* Polished face */}
        <div
          className={`relative w-full h-full rounded-[6px] border ${faceClasses} overflow-hidden flex items-center justify-center`}
        >
          {/* Specular porcelain top sheen */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[28%] bg-gradient-to-b from-white/60 to-transparent pointer-events-none"
          />

          {goldPlated && !isWild && !isScatter && (
            <>
              <div
                aria-hidden="true"
                className="absolute inset-[2px] rounded-[4px] border border-[#b45309]/40 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 -left-1/2 w-[55%] bg-gradient-to-r from-transparent via-white/60 to-transparent animate-mj-gold-sheen pointer-events-none"
              />
            </>
          )}

          <div className="relative z-10 w-full h-full flex items-center justify-center p-[1.5px]">
            <SymbolGlyph symbol={symbol} />
          </div>

          {isWinning && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[5px] ring-2 ring-[#fef08a] bg-amber-300/25 pointer-events-none"
            />
          )}

          {(isTransforming || justTransformed) && (
            <>
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[5px] ring-2 ring-white bg-amber-200/35 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full border-2 border-[#fef08a] animate-mj-ring-blast pointer-events-none"
              />
            </>
          )}

          {isScatterHighlight && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[5px] ring-2 ring-[#fde047] bg-yellow-300/20 pointer-events-none"
            />
          )}
        </div>
      </div>

      {/* Alive Ceramic Shard & Golden Sparkle Explosion when winning tile breaks */}
      {isShattering && (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-visible flex items-center justify-center">
          <span className="absolute w-10 h-10 rounded-full border-2 border-[#fde047] animate-mj-ring-blast" />
          {[
            { sx: '-24px', sy: '-26px', sr: '-140deg', c: '#fffbeb', w: '7px', h: '5px' },
            { sx: '24px', sy: '-22px', sr: '165deg', c: '#fde047', w: '6px', h: '6px' },
            { sx: '-26px', sy: '14px', sr: '-190deg', c: '#34d399', w: '6px', h: '4px' },
            { sx: '26px', sy: '18px', sr: '125deg', c: '#fffdf7', w: '7px', h: '5px' },
            { sx: '0px', sy: '-32px', sr: '210deg', c: '#fbbf24', w: '5px', h: '5px' },
            { sx: '4px', sy: '26px', sr: '-115deg', c: '#f59e0b', w: '5px', h: '5px' }
          ].map((sh, i) => (
            <span
              key={i}
              className="absolute rounded-[1px] animate-mj-shard shadow-sm"
              style={
                {
                  width: sh.w,
                  height: sh.h,
                  backgroundColor: sh.c,
                  '--sx': sh.sx,
                  '--sy': sh.sy,
                  '--sr': sh.sr
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const MahjongTileArt = React.memo(MahjongTileArtComponent);
MahjongTileArt.displayName = 'MahjongTileArt';
