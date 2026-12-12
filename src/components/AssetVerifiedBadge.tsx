import React from 'react';
import { AssetVerificationBadge } from '../types';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface AssetVerifiedBadgeProps {
  badge?: AssetVerificationBadge;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

const BADGE_META: Record<
  Exclude<AssetVerificationBadge, 'none'>,
  {
    titleId: string;
    titleEn: string;
    shortLabelId: string;
    shortLabelEn: string;
    fillFrom: string;
    fillTo: string;
    strokeColor: string;
    checkColor: string;
    pillClass: string;
    glowClass: string;
  }
> = {
  blue: {
    titleId: 'Terverifikasi Resmi (Centang Biru — Koin Direkomendasikan)',
    titleEn: 'Officially Verified (Blue Check — Recommended Token)',
    shortLabelId: 'Terverifikasi',
    shortLabelEn: 'Verified',
    fillFrom: '#1DA1F2',
    fillTo: '#00D4FF',
    strokeColor: '#38BDF8',
    checkColor: '#FFFFFF',
    pillClass: 'bg-sky-500/15 border-sky-400/40 text-sky-300',
    glowClass: 'drop-shadow-[0_0_4px_rgba(29,161,242,0.45)]'
  },
  green: {
    titleId: 'Terverifikasi Aman & Likuid (Centang Hijau — Bagus untuk Trader)',
    titleEn: 'Verified Safe & Liquid (Green Check — Trader Friendly)',
    shortLabelId: 'Pilihan Aman',
    shortLabelEn: 'Safe Pick',
    fillFrom: '#10B981',
    fillTo: '#00E59B',
    strokeColor: '#34D399',
    checkColor: '#041A11',
    pillClass: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
    glowClass: 'drop-shadow-[0_0_4px_rgba(16,185,129,0.45)]'
  },
  gold: {
    titleId: 'Rekomendasi Utama Trader (Centang Emas — Top Tier)',
    titleEn: 'Top Trader Recommendation (Gold Check — Top Tier)',
    shortLabelId: 'Pilihan Utama',
    shortLabelEn: 'Top Pick',
    fillFrom: '#F59E0B',
    fillTo: '#FDE047',
    strokeColor: '#FBBF24',
    checkColor: '#1E1300',
    pillClass: 'bg-amber-500/15 border-amber-400/45 text-amber-300',
    glowClass: 'drop-shadow-[0_0_5px_rgba(245,158,11,0.5)]'
  }
};

export const AssetVerifiedBadge: React.FC<AssetVerifiedBadgeProps> = ({
  badge = 'none',
  size = 'sm',
  showLabel = false,
  className = ''
}) => {
  const { isId } = useAppLanguage();
  if (!badge || badge === 'none') return null;
  const meta = BADGE_META[badge];
  if (!meta) return null;

  const title = isId ? meta.titleId : meta.titleEn;
  const shortLabel = isId ? meta.shortLabelId : meta.shortLabelEn;
  const px = size === 'xs' ? 13 : size === 'md' ? 17 : 15;
  const gradId = `avb-${badge}-${size}`;

  const iconSvg = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      aria-label={title}
      className={`shrink-0 ${meta.glowClass}`}
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.fillFrom} />
          <stop offset="100%" stopColor={meta.fillTo} />
        </linearGradient>
      </defs>
      {/* 12-point scalloped verified seal */}
      <path
        d="M12 1.75L14.32 3.38L17.12 3.12L18.18 5.74L20.79 6.8L20.53 9.6L22.16 11.92L20.53 14.24L20.79 17.04L18.18 18.1L17.12 20.72L14.32 20.46L12 22.09L9.68 20.46L6.88 20.72L5.82 18.1L3.21 17.04L3.47 14.24L1.84 11.92L3.47 9.6L3.21 6.8L5.82 5.74L6.88 3.12L9.68 3.38L12 1.75Z"
        fill={`url(#${gradId})`}
        stroke={meta.strokeColor}
        strokeWidth="0.6"
      />
      <path
        d="M8.3 12.15L10.75 14.6L15.85 9.45"
        stroke={meta.checkColor}
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (!showLabel) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
        title={title}
      >
        {iconSvg}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9.5px] font-extrabold tracking-tight shrink-0 select-none ${meta.pillClass} ${className}`}
      title={title}
    >
      {iconSvg}
      <span>{shortLabel}</span>
    </span>
  );
};
