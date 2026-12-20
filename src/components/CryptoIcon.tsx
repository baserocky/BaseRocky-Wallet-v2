import React, { useState, useEffect, useMemo } from 'react';
import { BaseRockyLogo } from './BaseRockyLogo';
import {
  getSmartLogoCandidateUrls,
  isNonNativeContractAddress,
  resolveTokenLogoFromContract,
  markLogoUrlAsFailed,
  markLogoUrlAsValid
} from '../services/smartLogoService';
import { normalizeNetworkId } from '../services/networks';

const failedImageUrls = new Set<string>();
const customLogoCache = new Map<string, string | undefined>();
let lastCustomLogoCacheRefresh = 0;

const getStoredCustomLogo = (sym: string): string | undefined => {
  if (typeof window === 'undefined' || !sym) return undefined;
  const upperSym = sym.toUpperCase();
  const now = Date.now();
  if (now - lastCustomLogoCacheRefresh > 5000) {
    customLogoCache.clear();
    lastCustomLogoCacheRefresh = now;
  }
  if (customLogoCache.has(upperSym)) {
    return customLogoCache.get(upperSym);
  }
  let resolved: string | undefined;
  try {
    const raw = localStorage.getItem('baserocky_custom_tokens');
    if (raw) {
      const list = JSON.parse(raw);
      const found = list.find((t: any) => t.symbol?.toUpperCase() === upperSym);
      if (found?.logoUrl) resolved = found.logoUrl;
    }
    if (!resolved) {
      const deployedRaw = localStorage.getItem('baserocky_deployed_tokens_v1');
      if (deployedRaw) {
        const list = JSON.parse(deployedRaw);
        const found = list.find((t: any) => t.symbol?.toUpperCase() === upperSym);
        if (found?.logoUrl) resolved = found.logoUrl;
      }
    }
  } catch {}
  customLogoCache.set(upperSym, resolved);
  return resolved;
};

interface CryptoIconProps {
  symbol: string;
  size?: number | string;
  chainBadge?: string;
  className?: string;
  logoUrl?: string;
  address?: string;
  networkId?: string;
  alt?: string;
}

// Canonical protocol coins, stablecoins & network badges that MUST ALWAYS render crisp,
// uniform built-in official vector SVGs across every network (immune to external CDN/DEX mismatches).
const CORE_CANONICAL_VECTOR_SYMBOLS = new Set([
  'ETH', 'WETH',
  'BTC', 'WBTC',
  'SOL', 'SOLANA', 'WSOL',
  'BNB', 'BSC', 'WBNB',
  'USDT', 'USDT.E',
  'USDC',
  'DAI',
  'USDG',
  'ARB', 'ARBITRUM',
  'OP', 'OPTIMISM',
  'POL', 'MATIC', 'POLYGON',
  'AVAX',
  'FTM',
  'SUI',
  'TON',
  'TRX', 'TRON',
  'XRP',
  'LINK', 'CHAINLINK',
  'UNI', 'UNISWAP',
  'AERO',
  'CAKE',
  'BGB',
  'XAUT', 'PAXG', 'GOLD',
  'BROCK', 'ROCKY', 'BASEROCKY',
  'KONG',
  'IDR',
  'BASE', 'MORPH', 'RH', 'ROBINHOOD', 'LINEA', 'SCROLL', 'SEPOLIA', 'ALL', 'GLOBAL', 'MAIN'
]);

// Built-in vector meme/ecosystem coins: use explicit caller logoUrl if provided, otherwise built-in vector SVG
const MEME_VECTOR_SYMBOLS = new Set([
  'HASH', 'NICEHASH', 'PEPE', 'DOGE', 'DOGECOIN', 'SHIB', 'SHIBA',
  'BONK', 'JUP', 'JUPITER', 'RAY', 'RAYDIUM', 'WIF', 'DOGEWIFHAT',
  'PYTH', 'RENDER', 'FLOKI'
]);

const CryptoIconBase: React.FC<CryptoIconProps> = ({
  symbol = '',
  size = 40,
  chainBadge,
  className = '',
  logoUrl,
  address,
  networkId,
  alt
}) => {
  const uid = React.useId().replace(/:/g, '');
  let rawSym = (symbol || '').toUpperCase().trim();
  // Strip quote pair or delimiters like /USDT, -USDT, /USDC, /USD, _USDT
  if (rawSym.includes('/')) {
    rawSym = rawSym.split('/')[0].trim();
  } else if (rawSym.includes('-')) {
    rawSym = rawSym.split('-')[0].trim();
  } else if (rawSym.includes('_')) {
    rawSym = rawSym.split('_')[0].trim();
  } else if (rawSym.endsWith('USDT') && rawSym.length > 4) {
    rawSym = rawSym.replace(/USDT$/, '');
  } else if (rawSym.endsWith('USDC') && rawSym.length > 4) {
    rawSym = rawSym.replace(/USDC$/, '');
  }
  const sym = rawSym;
  const isCoreCanonicalVector = CORE_CANONICAL_VECTOR_SYMBOLS.has(sym);
  const isMemeVector = MEME_VECTOR_SYMBOLS.has(sym);
  const skipRemoteContractLookup = isCoreCanonicalVector || isMemeVector;
  const normNet = useMemo(() => (networkId ? normalizeNetworkId(networkId) : ''), [networkId]);
  const hasRealContract = isNonNativeContractAddress(address);

  const [contractResolvedUrl, setContractResolvedUrl] = useState<string | null>(null);
  const [candidateIdx, setCandidateIdx] = useState<number>(0);

  const candidateUrls = useMemo(() => {
    if (isCoreCanonicalVector) return [];
    const baseList: string[] = [];
    if (logoUrl && logoUrl.trim()) baseList.push(logoUrl.trim());
    if (!skipRemoteContractLookup) {
      const storedCustom = getStoredCustomLogo(sym);
      if (contractResolvedUrl && !baseList.includes(contractResolvedUrl)) baseList.push(contractResolvedUrl);
      if (storedCustom && !baseList.includes(storedCustom)) baseList.push(storedCustom);
      if (hasRealContract) {
        const smartCandidates = getSmartLogoCandidateUrls({
          symbol: sym,
          address,
          networkId: normNet || undefined,
          initialLogoUrl: logoUrl
        });
        for (const u of smartCandidates) {
          if (!baseList.includes(u)) baseList.push(u);
        }
      }
    }
    return baseList.filter(u => !failedImageUrls.has(u));
  }, [isCoreCanonicalVector, skipRemoteContractLookup, logoUrl, contractResolvedUrl, sym, hasRealContract, address, normNet]);

  const effectiveLogoUrl = candidateUrls[candidateIdx];
  const isUrlFailed = effectiveLogoUrl ? failedImageUrls.has(effectiveLogoUrl) : false;
  const [imageError, setImageError] = useState<boolean>(isUrlFailed);

  useEffect(() => {
    setContractResolvedUrl(null);
    setCandidateIdx(0);
    setImageError(false);
  }, [logoUrl, address, normNet, sym]);

  useEffect(() => {
    let active = true;
    if (!hasRealContract || skipRemoteContractLookup) return;
    resolveTokenLogoFromContract(address, normNet || undefined, sym)
      .then((resolved) => {
        if (!active || !resolved) return;
        setContractResolvedUrl(resolved);
        setCandidateIdx(0);
        setImageError(false);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [hasRealContract, skipRemoteContractLookup, address, normNet, sym]);

  useEffect(() => {
    if (effectiveLogoUrl) {
      setImageError(failedImageUrls.has(effectiveLogoUrl));
    }
  }, [effectiveLogoUrl]);
  
  // Resolve size safely for numbers, named size aliases, or explicit CSS units
  let dimension = '40px';
  const sizeVal = size;
  if (typeof sizeVal === 'number') {
    dimension = `${sizeVal}px`;
  } else if (typeof sizeVal === 'string') {
    const sizeMap: Record<string, string> = {
      xs: '16px',
      sm: '24px',
      md: '32px',
      lg: '40px',
      xl: '48px',
      '2xl': '56px',
    };
    const strVal: string = sizeVal;
    const lowerSize = strVal.toLowerCase().trim();
    if (sizeMap[lowerSize]) {
      dimension = sizeMap[lowerSize];
    } else if (/^\d+(\.\d+)?$/.test(strVal)) {
      dimension = `${strVal}px`;
    } else if (
      strVal.endsWith('px') ||
      strVal.endsWith('%') ||
      strVal.endsWith('rem') ||
      strVal.endsWith('em') ||
      strVal.endsWith('vh') ||
      strVal.endsWith('vw')
    ) {
      dimension = strVal;
    } else {
      dimension = '24px';
    }
  }

  // Compute a deterministic unique aesthetic gradient for unknown coins
  const getDeterministicGradient = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue1 = Math.abs(hash % 360);
    const hue2 = (hue1 + 45) % 360;
    return `linear-gradient(135deg, hsl(${hue1}, 80%, 45%), hsl(${hue2}, 90%, 35%))`;
  };

  const renderContent = () => {
    // 1. Core ecosystem tokens always prefer the pristine native vector brand identity
    if (sym === 'BROCK' || sym === 'ROCKY' || sym === 'BASEROCKY') {
      return <BaseRockyLogo size="100%" />;
    }

    if (sym === 'KONG') {
      return (
        <div className="relative w-full h-full rounded-full overflow-hidden border border-amber-400/60 bg-[#160f24] shadow-md flex items-center justify-center">
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <defs>
              <linearGradient id={`kong-grad-${uid}`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                <stop stopColor="#3b1366" />
                <stop offset="1" stopColor="#0f071a" />
              </linearGradient>
              <linearGradient id={`kong-gold-${uid}`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F59E0B" />
                <stop offset="1" stopColor="#FBBF24" />
              </linearGradient>
            </defs>
            <circle cx="16" cy="16" r="16" fill={`url(#kong-grad-${uid})`} />
            <path d="M10 9L13 12L16 7L19 12L22 9L21 14H11L10 9Z" fill={`url(#kong-gold-${uid})`} />
            <path d="M9 16C9 13.5 12 13 16 13C20 13 23 13.5 23 16C23 20 20 25 16 25C12 25 9 20 9 16Z" fill="#2d1e47" stroke="#F59E0B" strokeWidth="1" />
            <circle cx="13" cy="17" r="1.5" fill="#00FFA3" />
            <circle cx="19" cy="17" r="1.5" fill="#00FFA3" />
            <path d="M11 15C13 16 15 16 16 16C17 16 19 16 21 15" stroke="#F59E0B" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            <ellipse cx="14.5" cy="20.5" rx="1" ry="0.6" fill="#140924" />
            <ellipse cx="17.5" cy="20.5" rx="1" ry="0.6" fill="#140924" />
            <path d="M13 22.5L14 21.5L15 22.5L16 21.5L17 22.5L18 21.5L19 22.5" stroke="#FFFFFF" strokeWidth="0.8" fill="none" />
          </svg>
        </div>
      );
    }

    // 2. For non-canonical/custom tokens (or meme tokens with explicit logoUrl), render image cleanly
    if (!isCoreCanonicalVector && effectiveLogoUrl && !imageError && !isUrlFailed && effectiveLogoUrl.trim() !== '') {
      return (
        <div className="relative w-full h-full rounded-full overflow-hidden border border-[#00f0ff]/40 bg-[#0d141e] shadow-sm flex items-center justify-center">
          <img
            src={effectiveLogoUrl}
            alt={alt || sym}
            className="w-full h-full object-cover"
            onLoad={() => {
              if (address) {
                markLogoUrlAsValid(`${normNet}:${address.toLowerCase()}`, effectiveLogoUrl);
              }
            }}
            onError={() => {
              failedImageUrls.add(effectiveLogoUrl);
              markLogoUrlAsFailed(effectiveLogoUrl);
              if (candidateIdx + 1 < candidateUrls.length) {
                setCandidateIdx(prev => prev + 1);
                setImageError(false);
              } else {
                setImageError(true);
              }
            }}
            referrerPolicy="no-referrer"
          />
        </div>
      );
    }

    switch (sym) {
      case 'ETH':
      case 'WETH':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#627EEA" />
            <path d="M16.498 4v8.87l7.497 3.35L16.498 4z" fill="#FFFFFF" fillOpacity="0.602" />
            <path d="M16.498 4L9 16.22l7.498-3.35V4z" fill="#FFFFFF" />
            <path d="M16.498 21.968v6.027L24 17.616l-7.502 4.352z" fill="#FFFFFF" fillOpacity="0.602" />
            <path d="M16.498 27.995v-6.028L9 17.616l7.498 10.38z" fill="#FFFFFF" />
            <path d="M16.498 20.573l7.497-4.353-7.497-3.348v7.701z" fill="#FFFFFF" fillOpacity="0.2" />
            <path d="M9 16.22l7.498 4.353v-7.701L9 16.22z" fill="#FFFFFF" fillOpacity="0.602" />
          </svg>
        );

      case 'BNB':
      case 'BSC':
      case 'WBNB':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#F3BA2F" />
            <path
              d="M12.116 14.404L16 10.52l3.886 3.886 2.26-2.26L16 6 9.856 12.144l2.26 2.26zm-6.116 1.6L8.26 13.744 10.52 16l-2.26 2.256L6 16.004zm6.116 1.596L16 21.48l3.886-3.884 2.26 2.26L16 26l-6.144-6.144 2.26-2.256zm7.768-1.596L21.48 13.744 23.74 16l-2.26 2.256L26 16.004l-6.232.004zM16 18.26L13.74 16 16 13.74 18.26 16 16 18.26z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'POL':
      case 'MATIC':
      case 'POLYGON':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#8247E5" />
            <path
              d="M21.13 13.31a3.42 3.42 0 00-3.41 3.41 3.41 3.41 0 003.41 3.41c1.88 0 3.41-1.53 3.41-3.41a3.42 3.42 0 00-3.41-3.41zm-10.26 0a3.42 3.42 0 00-3.41 3.41 3.41 3.41 0 003.41 3.41c1.88 0 3.41-1.53 3.41-3.41a3.42 3.42 0 00-3.41-3.41z"
              fill="#FFFFFF"
            />
            <path
              d="M16 9.5a6.5 6.5 0 00-5.7 3.39A6.47 6.47 0 004.5 16a6.5 6.5 0 006.5 6.5 6.47 6.47 0 005-2.39 6.47 6.47 0 005 2.39 6.5 6.5 0 006.5-6.5 6.47 6.47 0 00-5.8-3.11A6.47 6.47 0 0016 9.5z"
              fill="#FFFFFF"
              fillOpacity="0.4"
            />
            <path
              d="M16 11.5c-2.48 0-4.5 2.02-4.5 4.5s2.02 4.5 4.5 4.5 4.5-2.02 4.5-4.5-2.02-4.5-4.5-4.5z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'SOL':
      case 'SOLANA':
      case 'WSOL':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#14151a" />
            <path d="M8.5 20.8a1 1 0 01.7-.3h14.6a.6.6 0 01.4 1l-2.4 2.4a1 1 0 01-.7.3H6.5a.6.6 0 01-.4-1l2.4-2.4z" fill={`url(#solana-g1-${uid})`} />
            <path d="M8.5 8a1 1 0 01.7-.3h14.6a.6.6 0 01.4 1l-2.4 2.4a1 1 0 01-.7.3H6.5a.6.6 0 01-.4-1L8.5 8z" fill={`url(#solana-g2-${uid})`} />
            <path d="M23.5 14.4a1 1 0 01-.7.3H8.2a.6.6 0 01-.4-1l2.4-2.4a1 1 0 01.7-.3h14.6a.6.6 0 01.4 1l-2.4 2.4z" fill={`url(#solana-g3-${uid})`} />
            <defs>
              <linearGradient id={`solana-g1-${uid}`} x1="6.5" y1="22" x2="24" y2="22" gradientUnits="userSpaceOnUse">
                <stop stopColor="#00FFA3" />
                <stop offset="1" stopColor="#DC1FFF" />
              </linearGradient>
              <linearGradient id={`solana-g2-${uid}`} x1="6.5" y1="9" x2="24" y2="9" gradientUnits="userSpaceOnUse">
                <stop stopColor="#00FFA3" />
                <stop offset="1" stopColor="#DC1FFF" />
              </linearGradient>
              <linearGradient id={`solana-g3-${uid}`} x1="6.5" y1="13" x2="24" y2="13" gradientUnits="userSpaceOnUse">
                <stop stopColor="#00FFA3" />
                <stop offset="1" stopColor="#DC1FFF" />
              </linearGradient>
            </defs>
          </svg>
        );

      case 'BASE':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#0052FF" />
            <path d="M16 7a9 9 0 100 18 9 9 0 000-18zm0 15a6 6 0 110-12 6 6 0 010 12z" fill="#FFFFFF" />
            <circle cx="16" cy="16" r="3" fill="#FFFFFF" />
          </svg>
        );

      case 'ROCKY':
      case 'BASEROCKY':
      case 'BROCK':
        return (
          <BaseRockyLogo size="100%" />
        );

      case 'KONG':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-amber-400/60 bg-[#160f24] shadow-md flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <defs>
                <linearGradient id="kong-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#3b1366" />
                  <stop offset="1" stopColor="#0f071a" />
                </linearGradient>
                <linearGradient id="kong-gold" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#F59E0B" />
                  <stop offset="1" stopColor="#FBBF24" />
                </linearGradient>
              </defs>
              <circle cx="16" cy="16" r="16" fill="url(#kong-grad)" />
              {/* Crown of the King */}
              <path d="M10 9L13 12L16 7L19 12L22 9L21 14H11L10 9Z" fill="url(#kong-gold)" />
              {/* Gorilla Face */}
              <path d="M9 16C9 13.5 12 13 16 13C20 13 23 13.5 23 16C23 20 20 25 16 25C12 25 9 20 9 16Z" fill="#2d1e47" stroke="#F59E0B" strokeWidth="1" />
              {/* Eyes */}
              <circle cx="13" cy="17" r="1.5" fill="#00FFA3" />
              <circle cx="19" cy="17" r="1.5" fill="#00FFA3" />
              {/* Brow */}
              <path d="M11 15C13 16 15 16 16 16C17 16 19 16 21 15" stroke="#F59E0B" strokeWidth="1.2" strokeLinecap="round" fill="none" />
              {/* Nostrils & Snout */}
              <ellipse cx="14.5" cy="20.5" rx="1" ry="0.6" fill="#140924" />
              <ellipse cx="17.5" cy="20.5" rx="1" ry="0.6" fill="#140924" />
              {/* Teeth / Grin */}
              <path d="M13 22.5L14 21.5L15 22.5L16 21.5L17 22.5L18 21.5L19 22.5" stroke="#FFFFFF" strokeWidth="0.8" fill="none" />
            </svg>
          </div>
        );

      case 'HASH':
      case 'NICEHASH':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-amber-500/50 bg-[#F89B2B] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#F89B2B" />
              {/* NiceHash Eyes */}
              <circle cx="11" cy="12.5" r="2.2" fill="#FFFFFF" />
              <circle cx="21" cy="12.5" r="2.2" fill="#FFFFFF" />
              {/* NiceHash Smile / Grin */}
              <path
                d="M 8.5 17 C 9.5 24.5, 22.5 24.5, 23.5 17 Z"
                fill="#FFFFFF"
              />
              {/* NiceHash Grin Teeth notches */}
              <path
                d="M 12.5 17 V 21.5 M 16 17 V 22.5 M 19.5 17 V 21.5"
                stroke="#F89B2B"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        );

      case 'PEPE':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-emerald-400/50 bg-[#0d2818] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#2d6a4f" />
              {/* Frog head */}
              <path d="M7 16C7 11 11 9 16 9C21 9 25 11 25 16C25 21 21 24 16 24C11 24 7 21 7 16Z" fill="#52b788" />
              {/* Big Eyes */}
              <ellipse cx="11.5" cy="12" rx="4" ry="3.5" fill="#FFFFFF" stroke="#1b4332" strokeWidth="0.8" />
              <ellipse cx="20.5" cy="12" rx="4" ry="3.5" fill="#FFFFFF" stroke="#1b4332" strokeWidth="0.8" />
              <circle cx="12" cy="12" r="1.8" fill="#1b4332" />
              <circle cx="20" cy="12" r="1.8" fill="#1b4332" />
              {/* Red Lips */}
              <path d="M9 19C12 22 20 22 23 19C20 20.5 12 20.5 9 19Z" fill="#e63946" />
            </svg>
          </div>
        );

      case 'DOGE':
      case 'DOGECOIN':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-amber-400/50 bg-[#c2a633] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#C2A633" />
              <path d="M12 9H17C20.5 9 23 11.5 23 16C23 20.5 20.5 23 17 23H12V9ZM15 12V20H17C18.8 20 20 18.5 20 16C20 13.5 18.8 12 17 12H15Z" fill="#FFFFFF" />
              <line x1="10" y1="16" x2="16" y2="16" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        );

      case 'SHIB':
      case 'SHIBA':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-orange-500/50 bg-[#FFA409] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#FFA409" />
              <path d="M8 8L12 14L9 18L6 14L8 8Z" fill="#FFFFFF" />
              <path d="M24 8L20 14L23 18L26 14L24 8Z" fill="#FFFFFF" />
              <circle cx="16" cy="17" r="8" fill="#FFFFFF" />
              <circle cx="13" cy="15" r="1.5" fill="#241400" />
              <circle cx="19" cy="15" r="1.5" fill="#241400" />
              <polygon points="16,18 14.5,20 17.5,20" fill="#241400" />
              <path d="M14 21C15 22 17 22 18 21" stroke="#241400" strokeWidth="1" fill="none" />
            </svg>
          </div>
        );

      case 'BONK':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-amber-500/50 bg-[#f97316] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#F97316" />
              <circle cx="16" cy="16" r="9" fill="#FDE047" />
              <circle cx="13" cy="14" r="1.5" fill="#7C2D12" />
              <circle cx="19" cy="14" r="1.5" fill="#7C2D12" />
              <ellipse cx="16" cy="18" rx="2" ry="1.2" fill="#7C2D12" />
              <path d="M12 21C14 23 18 23 20 21" stroke="#7C2D12" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </svg>
          </div>
        );

      case 'JUP':
      case 'JUPITER':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-emerald-500/30 bg-[#162724] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#132a26" />
              <circle cx="16" cy="16" r="11" fill="none" stroke="#2DD4BF" strokeWidth="2.5" />
              <path d="M9 16C12 11 20 11 23 16C20 21 12 21 9 16Z" fill="#C084FC" />
              <circle cx="16" cy="16" r="3" fill="#2DD4BF" />
            </svg>
          </div>
        );

      case 'RAY':
      case 'RAYDIUM':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-cyan-500/30 bg-[#0b1d2e] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#0c1d2e" />
              <path d="M16 6L24 16L16 26L8 16L16 6Z" fill="#3B82F6" />
              <path d="M16 10L21 16L16 22L11 16L16 10Z" fill="#06B6D4" />
              <circle cx="16" cy="16" r="2.5" fill="#FFFFFF" />
            </svg>
          </div>
        );

      case 'WIF':
      case 'DOGEWIFHAT':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-pink-500/30 bg-[#2d1a24] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#D97706" />
              <ellipse cx="16" cy="12" rx="9" ry="4" fill="#F43F5E" />
              <path d="M7 12C7 9 11 7 16 7C21 7 25 9 25 12Z" fill="#BE123C" />
              <circle cx="16" cy="19" r="6.5" fill="#FED7AA" />
              <circle cx="13.5" cy="18" r="1.2" fill="#451A03" />
              <circle cx="18.5" cy="18" r="1.2" fill="#451A03" />
              <ellipse cx="16" cy="20.5" rx="1.5" ry="1" fill="#451A03" />
            </svg>
          </div>
        );

      case 'PYTH':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-purple-500/30 bg-[#1c122c] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#2E1065" />
              <path d="M12 8H19C21.5 8 23 9.5 23 12C23 14.5 21.5 16 19 16H15.5V24H12V8ZM15.5 11V13H18.5C19.5 13 20 12.5 20 12C20 11.5 19.5 11 18.5 11H15.5Z" fill="#A855F7" />
              <circle cx="21" cy="21" r="2" fill="#E879F9" />
            </svg>
          </div>
        );

      case 'RENDER':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-red-500/30 bg-[#290808] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#1C0505" />
              <circle cx="16" cy="16" r="10" fill="none" stroke="#EF4444" strokeWidth="2.5" />
              <path d="M16 9V16L21 21" stroke="#F87171" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        );

      case 'FLOKI':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-amber-400/50 bg-[#ca8a04] shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <circle cx="16" cy="16" r="16" fill="#EAB308" />
              <path d="M10 8L16 14L22 8L20 16H12L10 8Z" fill="#78350F" />
              <circle cx="16" cy="19" r="6" fill="#FEF08A" />
              <circle cx="14" cy="18" r="1" fill="#78350F" />
              <circle cx="18" cy="18" r="1" fill="#78350F" />
            </svg>
          </div>
        );

      case 'USDT':
      case 'USDT.E':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#26A17B" />
            <path
              d="M17.922 17.383c-.11.008-.68.04-1.687.04-1.25 0-1.782-.036-1.926-.044-.027-.002-3.874-.156-3.874-2.88 0-2.38 3.018-2.735 3.874-2.812v2.247c-.12.012-.667.06-1.57.06-.948 0-1.468-.052-1.58-.063.023.774 1.138 1.144 2.875 1.176l.275.002.126.001v-3.424h1.76v3.425c.343-.004 1.776-.046 2.91-1.18-.088.01-.527.063-1.393.063-.82 0-1.264-.047-1.385-.06v-2.246c.805.072 3.655.404 3.655 2.812 0 2.59-3.418 2.858-3.67 2.883v5.617h-1.76V17.38h-.275l-.126-.002v5.62h-1.76v-5.618zm-4.32-6.527v-2.856h8.64v2.856h-8.64z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'USDC':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#2775CA" />
            <path
              d="M13.2 7.8C9.2 9 6.5 12.2 6.5 16s2.7 7 6.7 8.2v-2c-2.8-1.1-4.6-3.4-4.6-6.2s1.8-5.1 4.6-6.2v-2zm5.6 0v2c2.8 1.1 4.6 3.4 4.6 6.2s-1.8 5.1-4.6 6.2v2c4-1.2 6.7-4.4 6.7-8.2s-2.7-7-6.7-8.2z"
              fill="#FFFFFF"
            />
            <path
              d="M16.7 15.1c-1.5-.4-2-.8-2-1.5 0-.8.7-1.3 1.8-1.3 1 0 1.6.4 1.8 1.1.1.2.2.3.4.3h1.1c.2 0 .4-.2.4-.4-.2-1.3-1.2-2.2-2.8-2.5V9.5c0-.2-.2-.4-.4-.4h-1.1c-.2 0-.4.2-.4.4v1.3c-1.7.3-2.9 1.4-2.9 2.9 0 1.7 1.1 2.6 3.2 3.1 1.6.4 2.1.8 2.1 1.6 0 .8-.8 1.4-1.9 1.4-1.2 0-1.9-.5-2.1-1.3-.1-.2-.2-.3-.4-.3h-1.1c-.2 0-.4.2-.4.4.3 1.4 1.3 2.4 3.2 2.7v1.3c0 .2.2.4.4.4h1.1c.2 0 .4-.2.4-.4v-1.3c1.8-.3 2.9-1.4 2.9-3 0-1.8-1.1-2.7-3.3-3.2z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'BTC':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#F7931A" />
            <path
              d="M21.5 13.5c.3-2-1.2-3.1-3.3-3.8l.7-2.7-1.7-.4-.7 2.6c-.4-.1-.9-.2-1.4-.3l.7-2.7-1.7-.4-.7 2.7c-.4-.1-.7-.2-1.1-.3l-2.3-.6-.5 1.8s1.2.3 1.2.3c.7.2.8.7.8 1.1l-.8 3.2c.1 0 .1 0 .2.1l-.2-.1-1.1 4.5c-.1.2-.3.6-.8.4 0 0-1.2-.3-1.2-.3l-.8 2 2.2.5c.4.1.8.2 1.2.3l-.7 2.8 1.7.4.7-2.7c.5.1.9.2 1.4.3l-.7 2.7 1.7.4.7-2.8c2.9.5 5.1.3 6-2.3.8-2.1 0-3.3-1.5-4.1 1.1-.3 1.9-1 2.1-2.5zm-3.8 5.6c-.5 2.1-4 1-5.1.7l.9-3.7c1.1.3 4.8.8 4.2 3zm.5-5.8c-.5 1.9-3.4.9-4.3.7l.8-3.3c1 .3 4.1.8 3.5 2.6z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'WBTC':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#FFFFFF" />
            <circle cx="16" cy="16" r="13.5" fill="#282138" />
            <circle cx="16" cy="16" r="11.2" fill="#F09242" />
            <path
              d="M20.2 14.1c.2-1.6-1-2.5-2.7-3.1l.6-2.2-1.3-.3-.6 2.1c-.4-.1-.7-.2-1.1-.2l.6-2.2-1.3-.3-.6 2.2c-.3-.1-.6-.1-.9-.2l-1.8-.5-.4 1.5s1 .2 1 .2c.5.1.6.5.6.9l-.6 2.6c.1 0 .1 0 .2.1h-.2l-.9 3.6c-.1.2-.2.5-.6.4 0 0-1-.2-1-.2l-.6 1.6 1.8.4c.3.1.6.2 1 .2l-.6 2.3 1.3.3.6-2.2c.4.1.7.2 1.1.3l-.6 2.2 1.3.3.6-2.3c2.3.4 4.1.2 4.8-1.9.6-1.7 0-2.7-1.2-3.3.9-.2 1.5-.8 1.7-2zm-3.1 4.5c-.4 1.7-3.2.8-4.1.6l.7-3c.9.2 3.9.7 3.4 2.4zm.4-4.7c-.4 1.5-2.7.7-3.5.6l.7-2.7c.8.2 3.3.6 2.8 2.1z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'ARBITRUM':
      case 'ARB':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#28A0F0" />
            <path
              d="M16 6.5L8.5 19.5h4.2L16 13.7l3.3 5.8h4.2L16 6.5zm-5 15.5l1.8 3.5h6.4l1.8-3.5H11z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'OPTIMISM':
      case 'OP':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#FF0420" />
            <path
              d="M11.5 11c-2.5 0-4.5 2.2-4.5 5s2 5 4.5 5 4.5-2.2 4.5-5-2-5-4.5-5zm0 7.5c-1.2 0-2.2-1.1-2.2-2.5s1-2.5 2.2-2.5 2.2 1.1 2.2 2.5-1 2.5-2.2 2.5zm9-7.5H17v10h2.5v-3.2h1c2.2 0 4-1.5 4-3.4s-1.8-3.4-4-3.4zm0 4.5h-1v-2.2h1c1 0 1.7.5 1.7 1.1s-.7 1.1-1.7 1.1z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'AERO':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#0052FF" />
            <path d="M8 20L16 8L24 20L16 16L8 20Z" fill="#00F0FF" />
            <path d="M16 8V16M16 16L24 20M16 16L8 20" stroke="#FFFFFF" strokeWidth="1" />
          </svg>
        );

      case 'BGB':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#00f0ff" />
            <path
              d="M16 6l8 4.6v9.2L16 24.4 8 19.8v-9.2L16 6zm0 3.2L10.4 12v7.9L16 22.8l5.6-2.9V12L16 9.2z"
              fill="#0d1117"
            />
            <path d="M16 11l4 2.3v4.6L16 20.2 12 17.9v-4.6L16 11z" fill="#0d1117" />
          </svg>
        );

      case 'LINK':
      case 'CHAINLINK':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#375BD2" />
            <path d="M16 7L9 11V21L16 25L23 21V11L16 7ZM16 10L20.5 12.5V19.5L16 22L11.5 19.5V12.5L16 10Z" fill="#FFFFFF" />
          </svg>
        );

      case 'UNI':
      case 'UNISWAP':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#FF007A" />
            <path d="M16 7C14 10 12 12 9 13C12 15 13 18 13 22C16 19 18 19 21 21C20 17 21 14 23 11C20 12 18 10 16 7Z" fill="#FFFFFF" />
          </svg>
        );

      case 'DAI':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#F5AC37" />
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M11 8.5H16.5C20.8 8.5 23.5 11.5 23.5 16C23.5 20.5 20.8 23.5 16.5 23.5H11V8.5ZM13.5 11V21H16.5C19.3 21 21 19 21 16C21 13 19.3 11 16.5 11H13.5Z"
              fill="#FFFFFF"
            />
            <rect x="8.5" y="12.6" width="16" height="2.1" rx="0.6" fill="#FFFFFF" />
            <rect x="8.5" y="17.3" width="16" height="2.1" rx="0.6" fill="#FFFFFF" />
          </svg>
        );

      case 'USDG':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#059669" />
            <circle cx="16" cy="16" r="11" fill="none" stroke="#6EE7B7" strokeWidth="1.6" />
            <path
              d="M16.7 15.1c-1.4-.3-1.9-.7-1.9-1.4 0-.7.6-1.2 1.6-1.2.9 0 1.4.3 1.7.9h1.6c-.3-1.2-1.2-2-2.6-2.3V9.7h-1.4v1.4c-1.5.3-2.5 1.3-2.5 2.6 0 1.5 1 2.3 2.9 2.8 1.4.3 1.9.7 1.9 1.4 0 .7-.7 1.2-1.7 1.2-1 0-1.7-.4-1.9-1.1h-1.6c.2 1.3 1.2 2.2 2.8 2.5v1.5h1.4v-1.5c1.6-.3 2.7-1.3 2.7-2.7 0-1.6-1-2.3-3-2.7z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'CAKE':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#1FC7D4" />
            <path
              d="M11 8.5c.9 0 1.6.9 1.9 2.3.9-.3 2-.5 3.1-.5s2.2.2 3.1.5c.3-1.4 1-2.3 1.9-2.3 1.1 0 1.8 1.5 1.5 3.3 1.4 1.1 2.2 2.5 2.2 4.2 0 3.7-3.9 6.5-8.7 6.5s-8.7-2.8-8.7-6.5c0-1.7.8-3.1 2.2-4.2-.3-1.8.4-3.3 1.5-3.3z"
              fill="#D1884F"
              stroke="#633001"
              strokeWidth="1.4"
            />
            <circle cx="13" cy="16.5" r="1.4" fill="#633001" />
            <circle cx="19" cy="16.5" r="1.4" fill="#633001" />
          </svg>
        );

      case 'FTM':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#1969FF" />
            <path
              d="M16 6.8L22.8 10.7V21.3L16 25.2L9.2 21.3V10.7L16 6.8ZM11.2 12.1V19.9L15 17.7V14.3L11.2 12.1ZM20.8 12.1L17 14.3V17.7L20.8 19.9V12.1ZM16 9.1L12.3 11.2L16 13.3L19.7 11.2L16 9.1ZM16 18.7L12.3 20.8L16 22.9L19.7 20.8L16 18.7Z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'AVAX':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#E84142" />
            <path d="M16 7L24 23H19L16 17L13 23H8L16 7Z" fill="#FFFFFF" />
          </svg>
        );

      case 'SUI':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#2A82E4" />
            <path d="M16 6C16 6 10 14 10 19C10 22.3 12.7 25 16 25C19.3 25 22 22.3 22 19C22 14 16 6 16 6ZM16 22.5C14.1 22.5 12.5 20.9 12.5 19C12.5 15.5 16 10.2 16 10.2C16 10.2 19.5 15.5 19.5 19C19.5 20.9 17.9 22.5 16 22.5Z" fill="#FFFFFF" />
          </svg>
        );

      case 'TON':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#0088CC" />
            <path d="M16 7L8 12L16 25L24 12L16 7ZM10.5 13L16 9.5L21.5 13L16 22.5L10.5 13Z" fill="#FFFFFF" />
          </svg>
        );

      case 'TRX':
      case 'TRON':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#EF0027" />
            <path d="M7 8L24 11L20 25L7 8ZM10 11L18 21L21 12.5L10 11Z" fill="#FFFFFF" />
          </svg>
        );

      case 'IDR':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#E11D48" />
            <circle cx="16" cy="16" r="14.5" fill="none" stroke="#FDA4AF" strokeOpacity="0.45" strokeWidth="1" />
            <text
              x="16"
              y="20.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="12.5"
              fontWeight="800"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              Rp
            </text>
          </svg>
        );

      case 'XRP':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#23292F" />
            <path d="M8 10L12 14L16 10L20 14L24 10L20 6L16 10L12 6L8 10ZM8 22L12 18L16 22L20 18L24 22L20 26L16 22L12 26L8 22Z" fill="#FFFFFF" />
          </svg>
        );

      case 'MORPH':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#00D563" />
            <path
              d="M8 20V12l4 4 4-4v8M16 20V12l4 4 4-4v8"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        );

      case 'RH':
      case 'ROBINHOOD':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#00C805" />
            <path
              d="M22.5 8.5c-4.5 1-8.5 4.2-10.6 8.3l-2.4 5.2 2-.8c1.1-2 2.7-3.6 4.7-4.6l-1.5 3.6c3.7-1.4 6.8-5.7 7.8-11.7z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'LINEA':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#121212" />
            <path d="M10 9v13h11v-2.8H13V9H10z" fill="#61DFFF" />
            <circle cx="20.5" cy="10.5" r="2.5" fill="#61DFFF" />
          </svg>
        );

      case 'SCROLL':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#EBC28E" />
            <path
              d="M11 10h10v3h-7v2h7v7H11v-3h7v-2h-7v-7z"
              fill="#1C1917"
            />
          </svg>
        );

      case 'SEPOLIA':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#4F46E5" />
            <path d="M16 5l7 11.2-7 4-7-4L16 5z" fill="#FFFFFF" fillOpacity="0.9" />
            <path d="M16 21.5l7-4L16 27l-7-9.5 7 4z" fill="#FFFFFF" fillOpacity="0.7" />
          </svg>
        );

      case 'ALL':
      case 'GLOBAL':
      case 'MAIN':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full">
            <circle cx="16" cy="16" r="16" fill="#1c2430" stroke="#2b3749" />
            <path
              d="M16 6a10 10 0 100 20 10 10 0 000-20zm7.8 9h-3.6a14.8 14.8 0 00-1.5-5.3A8.1 8.1 0 0123.8 15zm-9.8 0h4a12.8 12.8 0 00-2-5.7 12.8 12.8 0 00-2 5.7zm-2 0H8.2A8.1 8.1 0 0113.3 9.7a14.8 14.8 0 00-1.3 5.3zm-3.8 2h3.6a14.8 14.8 0 001.3 5.3A8.1 8.1 0 018.2 17zm9.8 0h-4a12.8 12.8 0 002 5.7 12.8 12.8 0 002-5.7zm2 0h3.6a8.1 8.1 0 01-5.1 5.3 14.8 14.8 0 001.5-5.3z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'XAUT':
      case 'PAXG':
      case 'GOLD':
        return (
          <div className="relative w-full h-full rounded-full overflow-hidden border border-amber-300/50 shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-full h-full">
              <defs>
                <linearGradient id={`gold-tether-grad-${uid}`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFE066" />
                  <stop offset="0.5" stopColor="#E5A910" />
                  <stop offset="1" stopColor="#996F00" />
                </linearGradient>
              </defs>
              <circle cx="16" cy="16" r="16" fill={`url(#gold-tether-grad-${uid})`} />
              <path
                d="M17.5 12.5v-1.8h4.5V8.5H10v2.2h4.5v1.8c-3.2.1-5.7.8-5.7 1.7 0 .9 2.5 1.6 5.7 1.7v7.6h3v-7.6c3.2-.1 5.7-.8 5.7-1.7 0-.9-2.5-1.6-5.7-1.7zm0 2.4c-2.4 0-4.4-.4-4.5-1 0-.6 2-1 4.5-1s4.5.4 4.5 1c-.1.6-2.1 1-4.5 1z"
                fill="#FFFFFF"
              />
            </svg>
          </div>
        );

      default:
        // Ultra-clear high-contrast monogram badge
        const monogramText = sym.length > 5 ? sym.slice(0, 3) : (sym || 'COIN');
        return (
          <div
            className="w-full h-full rounded-full flex items-center justify-center text-white font-black shadow-inner border border-white/30 select-none overflow-hidden"
            style={{
              background: getDeterministicGradient(sym || 'TOKEN'),
              textShadow: '0 1px 2px rgba(0,0,0,0.7)'
            }}
          >
            <span className={monogramText.length >= 4 ? 'text-[9px] font-black tracking-tighter' : 'text-xs font-black tracking-tight'}>
              {monogramText}
            </span>
          </div>
        );
    }
  };

  const isWrappedToken =
    sym === 'WBNB' ||
    sym === 'WETH' ||
    sym === 'WSOL' ||
    sym === 'WBTC';

  const renderBadge = () => {
    if (!chainBadge) return null;
    const badgeSym = chainBadge.toUpperCase();

    return (
      <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#161c24] border border-[#212835] flex items-center justify-center shadow-md overflow-hidden">
        <CryptoIcon symbol={badgeSym} size={13} />
      </div>
    );
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: dimension, height: dimension }}
    >
      {renderContent()}
      {isWrappedToken && (
        <span
          className="absolute -top-0.5 -right-0.5 px-0.5 min-w-[11px] h-[11px] rounded-full bg-[#0b1320] border border-amber-300/80 text-[7px] font-black leading-[9px] text-amber-300 flex items-center justify-center shadow-sm pointer-events-none"
          title={`Wrapped (${sym})`}
        >
          W
        </span>
      )}
      {renderBadge()}
    </div>
  );
};

export const CryptoIcon = React.memo(CryptoIconBase);

