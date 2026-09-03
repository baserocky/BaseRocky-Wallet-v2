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
      className={`relative inline-flex items-center justify-center rounded-2xl overflow-hidden ${
        showGlow ? 'shadow-[0_0_20px_rgba(0,240,255,0.4)]' : ''
      } ${className}`}
      style={{ width: dimension, height: dimension }}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="br-bg" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0a192f" />
            <stop offset="100%" stopColor="#020813" />
          </linearGradient>
          <linearGradient id="br-gold" x1="20" y1="20" x2="80" y2="80" gradientUnits="userSpaceOnUse">
            <stop stopColor="#ffb703" />
            <stop offset="100%" stopColor="#fb8500" />
          </linearGradient>
          <linearGradient id="br-cyan" x1="0" y1="50" x2="100" y2="50" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00f0ff" />
            <stop offset="100%" stopColor="#0052ff" />
          </linearGradient>
          <linearGradient id="br-glasses" x1="30" y1="45" x2="70" y2="55" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00f0ff" />
            <stop offset="50%" stopColor="#0052ff" />
            <stop offset="100%" stopColor="#7928ca" />
          </linearGradient>
        </defs>

        {/* Outer Hex/Circle Frame */}
        <rect width="100" height="100" rx="28" fill="url(#br-bg)" />
        <rect x="2" y="2" width="96" height="96" rx="26" stroke="url(#br-cyan)" strokeWidth="3" strokeOpacity="0.8" />

        {/* Shiba Ears */}
        {/* Left Ear */}
        <path d="M22 42L35 15L48 38Z" fill="url(#br-gold)" />
        <path d="M28 39L36 21L43 37Z" fill="#ff7b00" />
        <path d="M30 38L36 26L40 37Z" fill="#ffe3a8" />

        {/* Right Ear */}
        <path d="M52 38L65 15L78 42Z" fill="url(#br-gold)" />
        <path d="M57 37L64 21L72 39Z" fill="#ff7b00" />
        <path d="M60 37L64 26L70 38Z" fill="#ffe3a8" />

        {/* Head Shape */}
        <path
          d="M20 54C20 40 32 34 50 34C68 34 80 40 80 54C80 72 68 84 50 84C32 84 20 72 20 54Z"
          fill="url(#br-gold)"
        />

        {/* White Cheek Tufts */}
        <path
          d="M22 55C22 66 32 78 50 78C68 78 78 66 78 55C75 52 69 56 65 52C58 60 42 60 35 52C31 56 25 52 22 55Z"
          fill="#FFF9EE"
        />

        {/* Cool Cyber Visor / Sunglasses */}
        <path
          d="M25 45H75C76.5 45 77 46.5 76 48L72 58C71 60 69 61 67 61H53C51.5 61 50.5 59.5 50 58C49.5 59.5 48.5 61 47 61H33C31 61 29 60 28 58L24 48C23 46.5 23.5 45 25 45Z"
          fill="url(#br-glasses)"
          stroke="#00f0ff"
          strokeWidth="1.5"
        />
        {/* Visor Glare Lines */}
        <line x1="32" y1="48" x2="44" y2="48" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.8" />
        <line x1="56" y1="48" x2="68" y2="48" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.8" />

        {/* Cute Snout & Nose */}
        <ellipse cx="50" cy="65" rx="6" ry="4.5" fill="#1b1c24" />
        <path d="M47 64C47 62 53 62 53 64C53 66 47 66 47 64Z" fill="#ffffff" fillOpacity="0.6" />

        {/* Little Tongue / Smile */}
        <path d="M47 70Q50 74 53 70" stroke="#1b1c24" strokeWidth="1.8" strokeLinecap="round" fill="none" />

        {/* Base Chain Collar Tag */}
        <path d="M38 82H62L58 92H42L38 82Z" fill="#0052ff" />
        <circle cx="50" cy="87" r="3.5" fill="#00f0ff" />
      </svg>
    </div>
  );
};
