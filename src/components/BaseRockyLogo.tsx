import React from 'react';

interface BaseRockyLogoProps {
  size?: number | string;
  className?: string;
  showGlow?: boolean;
}

export const BaseRockyLogo: React.FC<BaseRockyLogoProps> = ({
  size = 36,
  className = '',
  showGlow = false
}) => {
  const dimension = typeof size === 'number' ? `${size}px` : size;

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl overflow-hidden border border-[#00f0ff]/30 ${
        showGlow ? 'shadow-[0_0_20px_rgba(0,240,255,0.4)]' : ''
      } ${className}`}
      style={{ width: dimension, height: dimension }}
    >
      <img
        src="/baserocky.png"
        alt="BaseRocky Wallet (BRW)"
        className="w-full h-full object-cover rounded-2xl select-none pointer-events-none"
        loading="eager"
      />
    </div>
  );
};

