import React from 'react';
import { P2PVerificationBadge } from '../types';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface P2PVerifiedBadgeProps {
  badge?: P2PVerificationBadge;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export const P2PVerifiedBadge: React.FC<P2PVerifiedBadgeProps> = ({
  badge = 'none',
  size = 'md',
  showText = true,
  className = ''
}) => {
  const { isId } = useAppLanguage();
  if (badge === 'none' || !badge) return null;

  if (badge === 'gold') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-black tracking-tight shrink-0 transition-all select-none ${
          size === 'sm'
            ? 'px-1.5 py-0.2 text-[9px] bg-gradient-to-r from-amber-500/20 via-yellow-500/20 to-amber-500/20 border border-amber-400/50 text-amber-300 shadow-sm shadow-amber-500/10'
            : size === 'lg'
            ? 'px-2.5 py-1 text-xs bg-gradient-to-r from-amber-500/25 via-yellow-500/25 to-amber-500/25 border border-amber-400/60 text-amber-300 shadow-md shadow-amber-500/20'
            : 'px-2 py-0.5 text-[10px] bg-gradient-to-r from-amber-500/20 via-yellow-500/25 to-amber-500/20 border border-amber-400/50 text-amber-300 shadow-sm shadow-amber-500/15'
        } ${className}`}
        title={isId ? 'Merchant Emas Resmi (Terverifikasi)' : 'Official Gold Merchant (Verified)'}
      >
        <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-300 text-black flex items-center justify-center text-[9px] font-black shadow-sm shrink-0">
          ✓
        </span>
        {showText && <span className="font-black uppercase tracking-wider text-amber-300">Gold</span>}
      </span>
    );
  }

  // badge === 'blue'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-black tracking-tight shrink-0 transition-all select-none ${
        size === 'sm'
          ? 'px-1.5 py-0.2 text-[9px] bg-cyan-500/15 border border-cyan-400/50 text-cyan-300 shadow-sm shadow-cyan-500/10'
          : size === 'lg'
          ? 'px-2.5 py-1 text-xs bg-cyan-500/20 border border-cyan-400/60 text-cyan-300 shadow-md shadow-cyan-500/20'
          : 'px-2 py-0.5 text-[10px] bg-cyan-500/15 border border-cyan-400/50 text-cyan-300 shadow-sm shadow-cyan-500/15'
      } ${className}`}
      title={isId ? 'Merchant Terverifikasi Resmi (Centang Biru)' : 'Verified Official Merchant (Blue Check)'}
    >
      <span className="w-3.5 h-3.5 rounded-full bg-cyan-400 text-black flex items-center justify-center text-[9px] font-black shadow-sm shrink-0">
        ✓
      </span>
      {showText && (
        <span className="font-black uppercase tracking-wider text-cyan-300">
          {isId ? 'Terverifikasi' : 'Verified'}
        </span>
      )}
    </span>
  );
};
