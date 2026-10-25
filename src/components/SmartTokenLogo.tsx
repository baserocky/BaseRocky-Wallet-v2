import React, { useState, useEffect, useMemo } from 'react';
import { BaseRockyLogo } from './BaseRockyLogo';
import {
  getSmartLogoCandidateUrls,
  markLogoUrlAsFailed,
  markLogoUrlAsValid,
  getDeterministicGradient,
  getChainSlug
} from '../services/smartLogoService';

export interface SmartTokenLogoProps {
  symbol?: string;
  name?: string;
  address?: string;
  networkId?: string;
  logoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
  className?: string;
  showNetworkBadge?: boolean;
  networkBadgeOverride?: string;
  glowOnHover?: boolean;
  alt?: string;
  rounded?: 'full' | 'xl' | 'lg' | 'md';
}

export const SmartTokenLogo: React.FC<SmartTokenLogoProps> = ({
  symbol = 'TOKEN',
  name,
  address,
  networkId,
  logoUrl,
  size = 'md',
  className = '',
  showNetworkBadge = false,
  networkBadgeOverride,
  glowOnHover = false,
  alt,
  rounded = 'full'
}) => {
  const cleanSym = (symbol || '').toUpperCase().trim();
  const cacheKey = `${cleanSym}-${address || ''}-${networkId || ''}`;

  // Dimension mapping
  const dimensionPx = useMemo(() => {
    if (typeof size === 'number') return size;
    switch (size) {
      case 'xs': return 20;
      case 'sm': return 26;
      case 'md': return 36;
      case 'lg': return 46;
      case 'xl': return 58;
      default: return 36;
    }
  }, [size]);

  // Rounded class mapping
  const roundedClass = useMemo(() => {
    switch (rounded) {
      case 'full': return 'rounded-full';
      case 'xl': return 'rounded-2xl';
      case 'lg': return 'rounded-xl';
      case 'md': return 'rounded-lg';
      default: return 'rounded-full';
    }
  }, [rounded]);

  // Candidates list
  const candidates = useMemo(() => {
    return getSmartLogoCandidateUrls({
      symbol: cleanSym,
      address,
      networkId,
      initialLogoUrl: logoUrl
    });
  }, [cleanSym, address, networkId, logoUrl]);

  const [candidateIndex, setCandidateIndex] = useState<number>(0);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [allFailed, setAllFailed] = useState<boolean>(candidates.length === 0);

  // Reset states if inputs change
  useEffect(() => {
    setCandidateIndex(0);
    setHasLoaded(false);
    setAllFailed(candidates.length === 0);
  }, [candidates]);

  const currentUrl = candidates[candidateIndex];

  const handleImageError = () => {
    if (currentUrl) {
      markLogoUrlAsFailed(currentUrl);
    }
    if (candidateIndex + 1 < candidates.length) {
      setCandidateIndex(prev => prev + 1);
    } else {
      setAllFailed(true);
    }
  };

  const handleImageLoad = () => {
    setHasLoaded(true);
    if (currentUrl) {
      markLogoUrlAsValid(cacheKey, currentUrl);
    }
  };

  // BaseRocky native vector handling
  if (cleanSym === 'BROCK' || cleanSym === 'ROCKY' || cleanSym === 'BASEROCKY') {
    return (
      <div
        style={{ width: `${dimensionPx}px`, height: `${dimensionPx}px` }}
        className={`relative inline-flex items-center justify-center shrink-0 ${roundedClass} overflow-hidden shadow-sm ${className}`}
      >
        <BaseRockyLogo size="100%" />
        {showNetworkBadge && (
          <span
            className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-blue-600 border border-black flex items-center justify-center text-[7px] text-white font-black shadow"
            title="Base Network"
          >
            B
          </span>
        )}
      </div>
    );
  }

  const chainSlug = getChainSlug(networkId);
  const chainInfo = useMemo(() => {
    switch (chainSlug) {
      case 'base': return { name: 'Base', badgeColor: '#0052FF' };
      case 'ethereum': return { name: 'Ethereum', badgeColor: '#627EEA' };
      case 'bsc': return { name: 'BSC', badgeColor: '#F3BA2F' };
      case 'arbitrum': return { name: 'Arbitrum', badgeColor: '#28A0F0' };
      case 'polygon': return { name: 'Polygon', badgeColor: '#8247E5' };
      case 'optimism': return { name: 'Optimism', badgeColor: '#FF0420' };
      case 'solana': return { name: 'Solana', badgeColor: '#14F195' };
      case 'avalanche': return { name: 'Avalanche', badgeColor: '#E84142' };
      default: return { name: 'Ethereum', badgeColor: '#627EEA' };
    }
  }, [chainSlug]);
  const gradient = getDeterministicGradient(cleanSym || name || 'COIN');
  const initials = cleanSym.slice(0, 3) || 'TOK';

  return (
    <div
      style={{ width: `${dimensionPx}px`, height: `${dimensionPx}px` }}
      className={`relative inline-flex items-center justify-center shrink-0 ${roundedClass} select-none ${
        glowOnHover ? 'group-hover:ring-2 group-hover:ring-[#00f0ff]/50 transition-all' : ''
      } ${className}`}
    >
      {/* Background container with subtle border */}
      <div
        className={`w-full h-full ${roundedClass} overflow-hidden border border-white/10 bg-[#121824] flex items-center justify-center relative shadow-sm`}
      >
        {!allFailed && currentUrl ? (
          <>
            {/* Shimmer skeleton before image is loaded */}
            {!hasLoaded && (
              <div
                style={{ background: gradient }}
                className="absolute inset-0 animate-pulse flex items-center justify-center text-white/70 font-bold text-xs"
              >
                {initials[0]}
              </div>
            )}
            <img
              src={currentUrl}
              alt={alt || cleanSym}
              loading="lazy"
              referrerPolicy="no-referrer"
              onLoad={handleImageLoad}
              onError={handleImageError}
              className={`w-full h-full object-cover transition-opacity duration-200 ${
                hasLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
              }`}
            />
          </>
        ) : (
          /* Deterministic Vector Monogram Fallback (never broken) */
          <div
            style={{ background: gradient }}
            className="w-full h-full flex items-center justify-center text-white font-black tracking-wider text-center shadow-inner relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-white/10 backdrop-brightness-110 pointer-events-none" />
            <span
              style={{
                fontSize: dimensionPx <= 24 ? '9px' : dimensionPx <= 36 ? '12px' : '15px'
              }}
              className="drop-shadow-sm font-black relative z-10 uppercase"
            >
              {initials}
            </span>
          </div>
        )}
      </div>

      {/* Network Badge on bottom right corner */}
      {showNetworkBadge && (
        <div
          title={chainInfo.name}
          style={{
            backgroundColor: chainInfo.badgeColor,
            width: Math.max(12, Math.round(dimensionPx * 0.36)),
            height: Math.max(12, Math.round(dimensionPx * 0.36)),
            fontSize: Math.max(7, Math.round(dimensionPx * 0.22))
          }}
          className="absolute -bottom-0.5 -right-0.5 rounded-full border border-black/80 flex items-center justify-center text-white font-extrabold shadow-md z-10 shrink-0 pointer-events-none"
        >
          {networkBadgeOverride ? (
            <span>{networkBadgeOverride}</span>
          ) : chainInfo.name === 'Robinhood' ? (
            /* Robinhood Feather / Leaf Icon */
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-2.5 h-2.5 text-white">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L9 9l-7 3 7 3 3 7 3-7 7-3-7-3-3-7z" />
            </svg>
          ) : chainInfo.name === 'Solana' ? (
            <span>S</span>
          ) : chainInfo.name === 'Base' ? (
            <span>B</span>
          ) : chainInfo.name === 'BSC' ? (
            <span>BNB</span>
          ) : chainInfo.name === 'Arbitrum' ? (
            <span>A</span>
          ) : (
            <span>Ξ</span>
          )}
        </div>
      )}
    </div>
  );
};
