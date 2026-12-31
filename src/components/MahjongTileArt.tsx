import React from 'react';
import { MahjongSymbolId } from '../services/mahjongSlotService';

interface MahjongTileArtProps {
  symbol: MahjongSymbolId;
  goldPlated?: boolean;
  isWinning?: boolean;
  isTransforming?: boolean;
  justTransformed?: boolean;
  isScatterHighlight?: boolean;
  compact?: boolean;
}

const BambooStalk: React.FC<{ x: number; y: number; color: string; height?: number }> = ({
  x,
  y,
  color,
  height = 17
}) => (
  <g transform={`translate(${x}, ${y})`}>
    <rect x="-3.2" y={-height / 2} width="6.4" height={height} rx="3" fill={color} />
    <rect x="-4.1" y="-1.8" width="8.2" height="3.6" rx="1.5" fill={color} />
    <circle cx="0" cy="0" r="1.2" fill="#fffdf5" opacity="0.85" />
    <line x1="-1.1" y1={-height / 2 + 2.5} x2="-1.1" y2="-3" stroke="#fff" strokeWidth="1" opacity="0.35" strokeLinecap="round" />
    <line x1="-1.1" y1="3" x2="-1.1" y2={height / 2 - 2.5} stroke="#fff" strokeWidth="1" opacity="0.35" strokeLinecap="round" />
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
    <circle cx={cx - r * 0.25} cy={cy - r * 0.25} r={r * 0.14} fill="#fff" opacity="0.55" />
  </g>
);

const SymbolGlyph: React.FC<{ symbol: MahjongSymbolId }> = ({ symbol }) => {
  switch (symbol) {
    case 'WILD':
      return (
        <div className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden rounded-[6px]">
          <svg viewBox="0 0 64 74" className="w-[92%] h-[92%] drop-shadow-[0_2px_4px_rgba(120,53,15,0.65)]">
            <defs>
              <linearGradient id="mjWildIngot" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff7cc" />
                <stop offset="38%" stopColor="#fbbf24" />
                <stop offset="80%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              <linearGradient id="mjWildTop" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>
            {/* Radiant sun halo */}
            <circle cx="32" cy="30" r="22" fill="#fef08a" opacity="0.28" />
            {/* Imperial gold yuanbao ingot */}
            <path
              d="M11 33 C11 21, 21 20, 24 25 L40 25 C43 20, 53 21, 53 33 C53 45, 43 49, 32 49 C21 49, 11 45, 11 33 Z"
              fill="url(#mjWildIngot)"
              stroke="#78350f"
              strokeWidth="1.6"
            />
            <ellipse cx="32" cy="24" rx="11.5" ry="6.5" fill="url(#mjWildTop)" stroke="#b45309" strokeWidth="1.3" />
            <ellipse cx="32" cy="23.5" rx="7.5" ry="3.2" fill="#fefce8" opacity="0.7" />
            {/* Decorative sparkle stars */}
            <path d="M16 14 L17.5 18 L21.5 19.5 L17.5 21 L16 25 L14.5 21 L10.5 19.5 L14.5 18 Z" fill="#fef08a" />
            <path d="M49 11 L50 14 L53 15 L50 16 L49 19 L48 16 L45 15 L48 14 Z" fill="#fffbeb" />
            {/* Crisp WILD label */}
            <text
              x="32"
              y="62"
              textAnchor="middle"
              fontSize="16"
              fontWeight="900"
              fill="#7c2d12"
              stroke="#fef08a"
              strokeWidth="3.6"
              paintOrder="stroke fill"
              letterSpacing="0.5"
            >
              WILD
            </text>
          </svg>
        </div>
      );

    case 'SCATTER':
      return (
        <div className="relative w-full h-full flex flex-col items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[96%] h-[96%] drop-shadow-[0_2px_4px_rgba(127,29,29,0.55)]">
            <defs>
              <linearGradient id="mjScatBg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="55%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </linearGradient>
              <linearGradient id="mjScatGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="55%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>
            <rect x="4" y="4" width="56" height="66" rx="8" fill="url(#mjScatBg)" stroke="url(#mjScatGold)" strokeWidth="2.8" />
            <rect x="8.5" y="8.5" width="47" height="57" rx="5.5" fill="none" stroke="#fde047" strokeWidth="1" strokeDasharray="3 2" opacity="0.7" />
            <text
              x="32"
              y="44"
              textAnchor="middle"
              fontSize="36"
              fontWeight="900"
              fill="url(#mjScatGold)"
              stroke="#450a0a"
              strokeWidth="2.4"
              paintOrder="stroke fill"
              style={{ fontFamily: '"Noto Serif SC", "PingFang SC", "Hiragino Mincho ProN", serif' }}
            >
              胡
            </text>
            <rect x="8" y="51" width="48" height="14" rx="4" fill="#450a0a" opacity="0.82" />
            <text
              x="32"
              y="61.5"
              textAnchor="middle"
              fontSize="9.4"
              fontWeight="900"
              fill="#fde047"
              letterSpacing="0.8"
            >
              SCATTER
            </text>
          </svg>
        </div>
      );

    case 'FA':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[90%] h-[90%]">
            <text
              x="32"
              y="49"
              textAnchor="middle"
              fontSize="43"
              fontWeight="900"
              fill="#047857"
              stroke="#022c22"
              strokeWidth="1.2"
              style={{ fontFamily: '"Noto Serif SC", "PingFang SC", "Hiragino Mincho ProN", serif' }}
            >
              發
            </text>
            <circle cx="32" cy="10" r="2.2" fill="#059669" opacity="0.55" />
            <circle cx="32" cy="64" r="2.2" fill="#059669" opacity="0.55" />
          </svg>
        </div>
      );

    case 'ZHONG':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[90%] h-[90%]">
            <text
              x="32"
              y="50"
              textAnchor="middle"
              fontSize="45"
              fontWeight="900"
              fill="#dc2626"
              stroke="#7f1d1d"
              strokeWidth="1.1"
              style={{ fontFamily: '"Noto Serif SC", "PingFang SC", "Hiragino Mincho ProN", serif' }}
            >
              中
            </text>
          </svg>
        </div>
      );

    case 'BAIBAN':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
            <rect x="9" y="9" width="46" height="56" rx="5" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="3.8" />
            <rect x="14.5" y="14.5" width="35" height="45" rx="3" fill="none" stroke="#3b82f6" strokeWidth="1.6" />
            {/* Corner ornaments */}
            <path d="M9 21 L21 9 M43 9 L55 21 M9 53 L21 65 M43 65 L55 53" stroke="#1e40af" strokeWidth="1.8" />
            <circle cx="32" cy="37" r="6" fill="none" stroke="#1d4ed8" strokeWidth="2.2" />
            <circle cx="32" cy="37" r="2.2" fill="#2563eb" />
          </svg>
        </div>
      );

    case 'WAN8':
      return (
        <div className="w-full h-full flex items-center justify-center">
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
        </div>
      );

    case 'BAM5':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
            <BambooStalk x={16} y={20} color="#059669" height={19} />
            <BambooStalk x={48} y={20} color="#059669" height={19} />
            <BambooStalk x={32} y={37} color="#dc2626" height={19} />
            <BambooStalk x={16} y={54} color="#059669" height={19} />
            <BambooStalk x={48} y={54} color="#059669" height={19} />
          </svg>
        </div>
      );

    case 'BAM2':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
            <BambooStalk x={32} y={22} color="#1d4ed8" height={22} />
            <BambooStalk x={32} y={52} color="#059669" height={22} />
          </svg>
        </div>
      );

    case 'DOT5':
      return (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
            <DotCoin cx={17} cy={19} r={9.5} ring="#1d4ed8" inner="#059669" />
            <DotCoin cx={47} cy={19} r={9.5} ring="#059669" inner="#1d4ed8" />
            <DotCoin cx={32} cy={37} r={10} ring="#dc2626" inner="#f59e0b" />
            <DotCoin cx={17} cy={55} r={9.5} ring="#059669" inner="#1d4ed8" />
            <DotCoin cx={47} cy={55} r={9.5} ring="#1d4ed8" inner="#059669" />
          </svg>
        </div>
      );

    case 'DOT2':
    default:
      return (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 64 74" className="w-[92%] h-[92%]">
            <DotCoin cx={32} cy={22} r={12.5} ring="#1d4ed8" inner="#3b82f6" />
            <DotCoin cx={32} cy={52} r={12.5} ring="#059669" inner="#10b981" />
          </svg>
        </div>
      );
  }
};

export const MahjongTileArt: React.FC<MahjongTileArtProps> = ({
  symbol,
  goldPlated = false,
  isWinning = false,
  isTransforming = false,
  justTransformed = false,
  isScatterHighlight = false,
  compact = false
}) => {
  const isWild = symbol === 'WILD';
  const isScatter = symbol === 'SCATTER';

  // Surface finish: gold-plated metallic sheen, molten WILD gold, crimson SCATTER, or glossy ivory porcelain
  const faceClasses = isScatter
    ? 'bg-gradient-to-b from-[#dc2626] via-[#b91c1c] to-[#7f1d1d] border-[#facc15]'
    : isWild
    ? 'bg-gradient-to-b from-[#fef3c7] via-[#f59e0b] to-[#b45309] border-[#fef08a]'
    : goldPlated
    ? 'bg-gradient-to-b from-[#fffbeb] via-[#fde68a] to-[#eab308] border-[#f59e0b]'
    : 'bg-gradient-to-b from-[#fffdf7] via-[#f7f0df] to-[#e6d8be] border-[#d6c29d]';

  // Signature jade-green tile base thickness (3D beveled mahjong bottom edge)
  const backBevelClasses = isScatter
    ? 'bg-[#5c1111]'
    : isWild || goldPlated
    ? 'bg-[#92400e]'
    : 'bg-[#047857]';

  return (
    <div
      className={`relative w-full h-full select-none transition-transform duration-200 ${
        isWinning ? 'scale-[1.06] z-20' : ''
      } ${isTransforming ? 'scale-110 z-30 animate-pulse' : ''} ${
        isScatterHighlight ? 'scale-[1.07] z-20' : ''
      }`}
    >
      {/* 3D jade/gold tile backing depth */}
      <div
        className={`relative w-full h-full rounded-[7px] ${backBevelClasses} ${
          compact ? 'pb-[2px]' : 'pb-[3.5px] pr-[1.5px]'
        } shadow-[0_3px_6px_rgba(0,0,0,0.45)]`}
      >
        {/* Inner polished face */}
        <div
          className={`relative w-full h-full rounded-[6px] border ${faceClasses} overflow-hidden flex items-center justify-center`}
        >
          {/* Specular porcelain top highlight */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[32%] bg-gradient-to-b from-white/70 to-transparent pointer-events-none"
          />

          {/* Subtle golden dragon corner accents for gold-plated tiles */}
          {goldPlated && !isWild && !isScatter && (
            <>
              <div
                aria-hidden="true"
                className="absolute inset-[2px] rounded-[4px] border border-[#b45309]/40 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(125deg,transparent_25%,rgba(255,255,255,0.55)_48%,transparent_68%)] pointer-events-none"
              />
            </>
          )}

          <div className="relative z-10 w-full h-full flex items-center justify-center p-[1.5px]">
            <SymbolGlyph symbol={symbol} />
          </div>

          {/* Winning flash ring */}
          {isWinning && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[5px] ring-2 ring-[#fef08a] shadow-[inset_0_0_16px_rgba(250,204,21,0.85)] bg-amber-300/20 pointer-events-none"
            />
          )}

          {/* Gold -> WILD transformation burst */}
          {(isTransforming || justTransformed) && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[5px] ring-2 ring-white shadow-[0_0_20px_rgba(251,191,36,0.95)] bg-amber-200/35 animate-pulse pointer-events-none"
            />
          )}

          {/* Scatter highlight halo */}
          {isScatterHighlight && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[5px] ring-2 ring-[#fde047] shadow-[0_0_18px_rgba(250,204,21,0.9)] animate-pulse pointer-events-none"
            />
          )}
        </div>
      </div>
    </div>
  );
};
