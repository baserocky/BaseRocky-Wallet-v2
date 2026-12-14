import React from 'react';

interface BaseRockyLogoProps {
  size?: number | string;
  className?: string;
  showGlow?: boolean;
  shape?: 'circle' | 'rounded';
}

export const BaseRockyLogo: React.FC<BaseRockyLogoProps> = ({
  size = 36,
  className = '',
  showGlow = false,
  shape = 'circle'
}) => {
  const dimension = typeof size === 'number' ? `${size}px` : size;
  const isCircle = shape === 'circle';

  return (
    <div
      className={`relative inline-flex items-center justify-center overflow-hidden shrink-0 transition-transform duration-200 select-none ${
        isCircle ? 'rounded-full' : 'rounded-2xl'
      } border border-[#0052fe]/40 bg-[#0052fe] ${
        showGlow ? 'shadow-[0_0_24px_rgba(0,82,254,0.55)] ring-1 ring-[#0066ff]/60' : 'shadow-md shadow-black/40'
      } ${className}`}
      style={{ width: dimension, height: dimension }}
    >
      <img
        src="/baserocky.png?v=17"
        alt="BaseRocky Wallet"
        className={`w-full h-full object-cover ${isCircle ? 'rounded-full' : 'rounded-2xl'} pointer-events-none`}
        loading="eager"
        decoding="async"
        onError={(e) => {
          // Graceful fallback to SVG if PNG fails
          const target = e.currentTarget;
          if (target.src.indexOf('.png') !== -1) {
            target.src = '/baserocky.svg';
          }
        }}
      />
    </div>
  );
};
