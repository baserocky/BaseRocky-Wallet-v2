import React, { useState } from 'react';
import { NativeBridge } from '../../services/nativeBridge';

interface TradeSmarterCarouselProps {
  onLaunchWallet: () => void;
}

export const TradeSmarterCarousel: React.FC<TradeSmarterCarouselProps> = ({
  onLaunchWallet
}) => {
  const [activeSlide, setActiveSlide] = useState(0);

  const slides = [
    {
      title: 'Trade smarter',
      subtitle: 'Stay ahead with real-time Alpha insights and hot picks',
      cta: 'Start trading',
      icon: (
        /* Exact 4-pointed spark icon with cyan body, orange, blue, green dots (Screenshot 5) */
        <div className="relative w-24 h-24 flex items-center justify-center">
          {/* Orange Accent Dot (Top Left) */}
          <div className="absolute top-5 left-3 w-4 h-4 rounded-full bg-[#ff9248] shadow-sm" />

          {/* Green Accent Dot (Top Right) */}
          <div className="absolute top-4 right-5 w-3 h-3 rounded-full bg-[#a3e635] shadow-sm" />

          {/* Blue Accent Dot (Bottom Right) */}
          <div className="absolute bottom-5 right-4 w-4 h-4 rounded-full bg-[#3b82f6] shadow-sm" />

          {/* Center 4-Pointed Rounded Spark SVG with Cyan/Teal border & gradient */}
          <svg
            className="w-18 h-18 text-[#00d2ea] drop-shadow-md"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M50 8C50 32 68 50 92 50C68 50 50 68 50 92C50 68 32 50 8 50C32 50 50 32 50 8Z"
              fill="#e6fafc"
              stroke="#00d2ea"
              strokeWidth="7"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )
    },
    {
      title: '100x Leverage Futures',
      subtitle: 'Instant execution on Base L2 with automated stop-loss and take-profit',
      cta: 'Trade Futures',
      icon: (
        <div className="relative w-24 h-24 flex items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-500 to-[#00d2ea] p-1 shadow-lg flex items-center justify-center text-3xl">
            📈
          </div>
        </div>
      )
    },
    {
      title: 'Zero Slippage Routing',
      subtitle: 'Best liquidity aggregated across Aerodrome, Uniswap, and Curve',
      cta: 'Swap Now',
      icon: (
        <div className="relative w-24 h-24 flex items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-400 to-[#00d2ea] p-1 shadow-lg flex items-center justify-center text-3xl">
            ⚡
          </div>
        </div>
      )
    },
    {
      title: 'MEV Protected',
      subtitle: 'Private encrypted RPC relay prevents front-running and sandwich attacks',
      cta: 'Protect Trades',
      icon: (
        <div className="relative w-24 h-24 flex items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 to-rose-500 p-1 shadow-lg flex items-center justify-center text-3xl">
            🛡️
          </div>
        </div>
      )
    }
  ];

  return (
    <section
      id="trade-smarter"
      className="py-20 sm:py-28 relative overflow-hidden bg-[#00CEE6] text-slate-900 select-none"
    >
      {/* Subtle chevron / arrow repeat pattern matching Screenshot 5 */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(#004c55 1.5px, transparent 1.5px)`,
          backgroundSize: '20px 20px'
        }}
      />

      <div className="max-w-md mx-auto px-5 sm:px-6 relative z-10 space-y-8">
        {/* Centered White Rounded Box matching Screenshot 5 */}
        <div className="bg-white rounded-[2.5rem] p-8 sm:p-10 shadow-[0_20px_50px_rgba(0,140,160,0.3)] text-center space-y-6 transition-all">
          {/* Custom Spark Graphic */}
          <div className="flex justify-center">{slides[activeSlide].icon}</div>

          <div className="space-y-2">
            <h3 className="text-3xl sm:text-4xl font-black text-slate-950 tracking-tight font-sans">
              {slides[activeSlide].title}
            </h3>
            <p className="text-sm text-slate-600 font-normal leading-relaxed max-w-xs mx-auto">
              {slides[activeSlide].subtitle}
            </p>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onLaunchWallet();
            }}
            className="w-full py-3.5 px-6 rounded-full bg-[#00CEE6] hover:bg-[#00bee4] text-slate-950 font-black text-sm sm:text-base shadow-sm transition-all active:scale-95 cursor-pointer"
          >
            {slides[activeSlide].cta}
          </button>
        </div>

        {/* 4 Dash Indicators (-- - - -) from Screenshot 5 */}
        <div className="flex items-center justify-center gap-2 pt-1">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setActiveSlide(idx);
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                activeSlide === idx
                  ? 'w-10 bg-slate-900'
                  : 'w-4 bg-slate-900/30 hover:bg-slate-900/50'
              }`}
              aria-label={`Slide ${idx + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
