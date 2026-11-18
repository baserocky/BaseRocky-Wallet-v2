import React, { useState, useEffect, useMemo } from 'react';
import { BaseRockyLogo } from './BaseRockyLogo';
import {
  getSmartLogoCandidateUrls,
  markLogoUrlAsFailed,
  markLogoUrlAsValid,
  getDeterministicGradient,
  getChainSlug,
  isNonNativeContractAddress,
  resolveTokenLogoFromContract
} from '../services/smartLogoService';
import { normalizeNetworkId } from '../services/networks';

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
  const normNet = normalizeNetworkId(networkId || '');
  const cacheKey = `${normNet}:${(address || '').toLowerCase()}`;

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

  // Async contract-resolved logo URL (from server / DexScreener / GeckoTerminal)
  const [contractResolvedUrl, setContractResolvedUrl] = useState<string | null>(null);
  const [isResolvingContract, setIsResolvingContract] = useState<boolean>(false);

  // Synchronous + async candidate URLs
  const baseCandidates = useMemo(() => {
    return getSmartLogoCandidateUrls({
      symbol: cleanSym,
      address,
      networkId: normNet,
      initialLogoUrl: logoUrl
    });
  }, [cleanSym, address, normNet, logoUrl]);

  const candidates = useMemo(() => {
    if (contractResolvedUrl && !baseCandidates.includes(contractResolvedUrl)) {
      return [contractResolvedUrl, ...baseCandidates];
    }
    return baseCandidates;
  }, [baseCandidates, contractResolvedUrl]);

  const [candidateIndex, setCandidateIndex] = useState<number>(0);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [allFailed, setAllFailed] = useState<boolean>(candidates.length === 0);

  // Reset states when base inputs change
  useEffect(() => {
    setContractResolvedUrl(null);
    setCandidateIndex(0);
    setHasLoaded(false);
    setAllFailed(false);
  }, [cleanSym, address, normNet, logoUrl]);

  // Keep allFailed in sync when candidates list grows (e.g. contractResolvedUrl arrives)
  useEffect(() => {
    if (candidates.length > 0 && candidateIndex < candidates.length) {
      setAllFailed(false);
    } else if (candidates.length === 0 && !isResolvingContract) {
      setAllFailed(true);
    }
  }, [candidates, candidateIndex, isResolvingContract]);

  // Background contract lookup when address is a real token contract across any chain
  useEffect(() => {
    let active = true;
    if (!isNonNativeContractAddress(address)) {
      setIsResolvingContract(false);
      return;
    }

    // If caller didn't pass an explicit valid logoUrl or all static candidates failed, fetch from contract
    setIsResolvingContract(true);
    resolveTokenLogoFromContract(address, normNet, cleanSym)
      .then((resolved) => {
        if (!active) return;
        if (resolved && resolved !== logoUrl) {
          setContractResolvedUrl(resolved);
          setCandidateIndex(0);
          setHasLoaded(false);
          setAllFailed(false);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsResolvingContract(false);
      });

    return () => {
      active = false;
    };
  }, [address, normNet, cleanSym, logoUrl]);

  const currentUrl = candidates[candidateIndex];

  const handleImageError = () => {
    if (currentUrl) {
      markLogoUrlAsFailed(currentUrl);
    }
    if (candidateIndex + 1 < candidates.length) {
      setCandidateIndex(prev => prev + 1);
      setHasLoaded(false);
    } else {
      setAllFailed(true);
    }
  };

  const handleImageLoad = () => {
    setHasLoaded(true);
    setAllFailed(false);
    if (currentUrl) {
      markLogoUrlAsValid(cacheKey, currentUrl);
      markLogoUrlAsValid(`${cleanSym}-${(address || '').toLowerCase()}-${normNet}`, currentUrl);
    }
  };

  const chainSlug = getChainSlug(normNet);
  const chainInfo = useMemo(() => {
    switch (chainSlug) {
      case 'base': return { name: 'Base', short: 'B', badgeColor: '#0052FF' };
      case 'ethereum': return { name: 'Ethereum', short: 'Ξ', badgeColor: '#627EEA' };
      case 'bsc': return { name: 'BSC', short: 'BNB', badgeColor: '#F3BA2F' };
      case 'arbitrum': return { name: 'Arbitrum', short: 'A', badgeColor: '#28A0F0' };
      case 'polygon': return { name: 'Polygon', short: 'P', badgeColor: '#8247E5' };
      case 'optimism': return { name: 'Optimism', short: 'OP', badgeColor: '#FF0420' };
      case 'solana': return { name: 'Solana', short: 'S', badgeColor: '#14F195' };
      case 'avalanche': return { name: 'Avalanche', short: 'AV', badgeColor: '#E84142' };
      case 'robinhood': return { name: 'Robinhood', short: 'RH', badgeColor: '#00C805' };
      case 'morph': return { name: 'Morph', short: 'M', badgeColor: '#00D563' };
      case 'linea': return { name: 'Linea', short: 'LN', badgeColor: '#61DFFF' };
      case 'scroll': return { name: 'Scroll', short: 'SC', badgeColor: '#D4A55B' };
      case 'fantom': return { name: 'Fantom', short: 'FTM', badgeColor: '#1969FF' };
      default: return { name: normNet || 'Chain', short: (normNet || 'C').slice(0, 2).toUpperCase(), badgeColor: '#627EEA' };
    }
  }, [chainSlug, normNet]);

  // BaseRocky native vector handling
  if (cleanSym === 'BROCK' || cleanSym === 'ROCKY' || cleanSym === 'BASEROCKY') {
    return (
      <div
        style={{ width: `${dimensionPx}px`, height: `${dimensionPx}px` }}
        className={`relative inline-flex items-center justify-center shrink-0 ${roundedClass} overflow-visible shadow-sm ${className}`}
      >
        <div className={`w-full h-full ${roundedClass} overflow-hidden`}>
          <BaseRockyLogo size="100%" />
        </div>
        {showNetworkBadge && (
          <span
            className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[#0052FF] border border-black flex items-center justify-center text-[7px] text-white font-black shadow z-10"
            style={{
              width: Math.max(12, Math.round(dimensionPx * 0.36)),
              height: Math.max(12, Math.round(dimensionPx * 0.36))
            }}
            title={chainInfo.name}
          >
            {chainInfo.short}
          </span>
        )}
      </div>
    );
  }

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
              key={currentUrl}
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
            className={`w-full h-full flex items-center justify-center text-white font-black tracking-wider text-center shadow-inner relative overflow-hidden ${
              isResolvingContract ? 'animate-pulse' : ''
            }`}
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
            fontSize: Math.max(6, Math.round(dimensionPx * 0.2))
          }}
          className="absolute -bottom-0.5 -right-0.5 rounded-full border border-black/80 flex items-center justify-center text-white font-extrabold shadow-md z-10 shrink-0 pointer-events-none"
        >
          {networkBadgeOverride ? (
            <span>{networkBadgeOverride}</span>
          ) : chainInfo.name === 'Robinhood' ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-2.5 h-2.5 text-white">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L9 9l-7 3 7 3 3 7 3-7 7-3-7-3-3-7z" />
            </svg>
          ) : (
            <span>{chainInfo.short}</span>
          )}
        </div>
      )}
    </div>
  );
};
