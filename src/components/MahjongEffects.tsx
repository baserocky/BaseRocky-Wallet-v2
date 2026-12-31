import React from 'react';
import loadingBgImg from '../assets/images/mahjong_loading_bg_1798714644481.jpg';
import {
  MahjongAmbientDragonCanvas,
  MahjongLivingDragonCanvas
} from './MahjongLivingDragonCanvas';

const LOADING_SPARKS = [
  { left: '12%', bottom: '18%', size: 4, dur: '4.8s', delay: '0s', dx: '14px', color: '#fef08a' },
  { left: '24%', bottom: '28%', size: 3, dur: '5.6s', delay: '0.9s', dx: '-10px', color: '#6ee7b7' },
  { left: '37%', bottom: '22%', size: 4.5, dur: '4.3s', delay: '1.7s', dx: '18px', color: '#fde047' },
  { left: '51%', bottom: '26%', size: 3.5, dur: '5.2s', delay: '0.4s', dx: '-12px', color: '#fffbeb' },
  { left: '64%', bottom: '20%', size: 4, dur: '4.6s', delay: '2.1s', dx: '12px', color: '#fde047' },
  { left: '76%', bottom: '30%', size: 3, dur: '5.9s', delay: '1.3s', dx: '-16px', color: '#34d399' },
  { left: '88%', bottom: '22%', size: 4, dur: '4.9s', delay: '2.5s', dx: '-10px', color: '#fef08a' },
  { left: '30%', bottom: '52%', size: 3.5, dur: '6.1s', delay: '0.7s', dx: '14px', color: '#fde047' },
  { left: '70%', bottom: '56%', size: 3.5, dur: '5.4s', delay: '1.8s', dx: '-14px', color: '#fef08a' }
];

const PILLAR_EMBERS = [
  { side: 'left-[3%]', bottom: '26%', size: 3.5, dur: '4.4s', delay: '0s', dx: '8px', color: '#fde047' },
  { side: 'left-[7%]', bottom: '42%', size: 3, dur: '5.1s', delay: '1.4s', dx: '6px', color: '#fb923c' },
  { side: 'left-[4%]', bottom: '58%', size: 3.5, dur: '4.8s', delay: '2.6s', dx: '10px', color: '#6ee7b7' },
  { side: 'right-[3%]', bottom: '28%', size: 3.5, dur: '4.6s', delay: '0.7s', dx: '-8px', color: '#fde047' },
  { side: 'right-[7%]', bottom: '44%', size: 3, dur: '5.3s', delay: '1.9s', dx: '-6px', color: '#fb923c' },
  { side: 'right-[4%]', bottom: '60%', size: 3.5, dur: '4.9s', delay: '3.0s', dx: '-10px', color: '#6ee7b7' }
];

// Living animated background for the Mahjong Fortune 2 loading screen with a real-time gliding golden dragon
export const MahjongDragonLoadingStage: React.FC = React.memo(() => (
  <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
    {/* Breathing temple & tile pyramid artwork */}
    <img
      src={loadingBgImg}
      alt=""
      referrerPolicy="no-referrer"
      className="absolute inset-0 w-full h-full object-cover animate-mj-dragon-breathe"
    />

    {/* Rotating golden sunbeam rays behind the dragon */}
    <div
      className="absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[560px] rounded-full opacity-25 animate-sunray-spin"
      style={{
        background:
          'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.45) 0deg 10deg, transparent 10deg 26deg)'
      }}
    />

    {/* Pulsing warm aura around the golden dragon crown */}
    <div
      className="absolute top-[16%] left-1/2 -translate-x-1/2 w-64 h-64 rounded-full animate-mj-dragon-aura"
      style={{
        background:
          'radial-gradient(circle, rgba(253,224,71,0.45) 0%, rgba(245,158,11,0.18) 45%, transparent 72%)'
      }}
    />

    {/* Subtle living jade-gold glow at the base of the tile pyramid */}
    <div
      className="absolute top-[52%] left-1/2 -translate-x-1/2 w-72 h-36 rounded-full animate-mj-dragon-aura"
      style={{
        animationDelay: '1.2s',
        background:
          'radial-gradient(ellipse, rgba(52,211,153,0.4) 0%, rgba(250,204,21,0.22) 50%, transparent 75%)'
      }}
    />

    {/* Drifting turquoise mist layers */}
    <div
      className="absolute inset-x-0 top-[28%] h-40 animate-mj-mist-drift"
      style={{
        background:
          'radial-gradient(ellipse at 30% 50%, rgba(45,212,191,0.28) 0%, transparent 65%)'
      }}
    />
    <div
      className="absolute inset-x-0 bottom-[18%] h-48 animate-mj-mist-drift"
      style={{
        animationDelay: '3s',
        background:
          'radial-gradient(ellipse at 70% 60%, rgba(16,185,129,0.28) 0%, transparent 65%)'
      }}
    />

    {/* Real-time 60fps living articulated golden dragon weaving gracefully across the sky */}
    <MahjongAmbientDragonCanvas />

    {/* Rising golden sparks & jade dust */}
    {LOADING_SPARKS.map((sp, i) => (
      <span
        key={i}
        className="absolute rounded-full animate-mj-dust"
        style={
          {
            left: sp.left,
            bottom: sp.bottom,
            width: `${sp.size}px`,
            height: `${sp.size}px`,
            backgroundColor: sp.color,
            boxShadow: `0 0 8px ${sp.color}`,
            '--dur': sp.dur,
            '--dx': sp.dx,
            animationDelay: sp.delay
          } as React.CSSProperties
        }
      />
    ))}

    {/* Rich bottom readability vignette */}
    <div className="absolute inset-0 bg-gradient-to-b from-[#04231d]/30 via-transparent to-[#031915]/95" />
  </div>
));

MahjongDragonLoadingStage.displayName = 'MahjongDragonLoadingStage';

// Continuous living breath & warm amber/jade glow hugging the carved dragon temple pillars during gameplay
export const MahjongTempleDragonsAura: React.FC = React.memo(() => (
  <div aria-hidden="true" className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
    <div
      className="absolute left-0 top-[14%] bottom-[16%] w-16 animate-mj-pillar-glow"
      style={{
        background:
          'radial-gradient(ellipse at 18% 42%, rgba(251,191,36,0.52) 0%, rgba(234,88,12,0.24) 48%, transparent 78%)'
      }}
    />
    <div
      className="absolute right-0 top-[14%] bottom-[16%] w-16 animate-mj-pillar-glow"
      style={{
        animationDelay: '1.9s',
        background:
          'radial-gradient(ellipse at 82% 42%, rgba(251,191,36,0.52) 0%, rgba(234,88,12,0.24) 48%, transparent 78%)'
      }}
    />
    <div
      className="absolute top-[10%] left-1/2 -translate-x-1/2 w-72 h-24 animate-mj-dragon-aura"
      style={{
        background:
          'radial-gradient(ellipse, rgba(52,211,153,0.28) 0%, rgba(250,204,21,0.14) 55%, transparent 78%)'
      }}
    />
    {PILLAR_EMBERS.map((e, i) => (
      <span
        key={i}
        className={`absolute ${e.side} rounded-full animate-mj-dust`}
        style={
          {
            bottom: e.bottom,
            width: `${e.size}px`,
            height: `${e.size}px`,
            backgroundColor: e.color,
            boxShadow: `0 0 6px ${e.color}`,
            '--dur': e.dur,
            '--dx': e.dx,
            animationDelay: e.delay
          } as React.CSSProperties
        }
      />
    ))}
  </div>
));

MahjongTempleDragonsAura.displayName = 'MahjongTempleDragonsAura';

interface MahjongScatterAscentOverlayProps {
  triggerKey: number;
  scatterCount: number;
  isId: boolean;
}

// Delegates Scatter 胡 ascent to the real-time 60fps living articulated dragon + riding BaseRocky dog!
export const MahjongScatterAscentOverlay: React.FC<MahjongScatterAscentOverlayProps> = React.memo(
  ({ triggerKey, scatterCount, isId }) => (
    <MahjongLivingDragonCanvas
      triggerKey={triggerKey}
      scatterCount={scatterCount}
      isId={isId}
    />
  )
);

MahjongScatterAscentOverlay.displayName = 'MahjongScatterAscentOverlay';
