import React, { useState, useEffect, useMemo } from 'react';
import {
  getResolvedStockLogoCandidates,
  resolveAndCacheStockLogo,
  STOCK_LOGO_UPDATED_EVENT
} from '../services/stockMarketService';

interface StockLogoProps {
  symbol: string;
  size?: number;
  className?: string;
  logoUrl?: string;
}

export const StockLogo: React.FC<StockLogoProps> = ({ symbol, size = 38, className = '', logoUrl }) => {
  const sym = (symbol || '').toUpperCase().replace('/USDT', '').trim();
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [logoRevision, setLogoRevision] = useState(0);
  const [imgFitMode, setImgFitMode] = useState<'cover' | 'contain'>('cover');
  const [didAttemptAutoResolve, setDidAttemptAutoResolve] = useState(false);

  const candidates = useMemo(
    () => getResolvedStockLogoCandidates(sym, logoUrl),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sym, logoUrl, logoRevision]
  );

  useEffect(() => {
    setCandidateIdx(0);
    setImgFitMode('cover');
    setDidAttemptAutoResolve(false);
    if (!sym) return;

    // Auto-resolve logos for newly added or custom tickers without a direct CDN slug yet
    if (candidates.length === 0) {
      setDidAttemptAutoResolve(true);
      void resolveAndCacheStockLogo(sym).then((resolved) => {
        if (resolved) setLogoRevision((r) => r + 1);
      });
    }

    const handleLogoUpdated = (e: Event) => {
      const detailSym = String((e as CustomEvent)?.detail?.symbol || '').toUpperCase().trim();
      if (!detailSym || detailSym === sym) {
        setLogoRevision((r) => r + 1);
      }
    };
    window.addEventListener(STOCK_LOGO_UPDATED_EVENT, handleLogoUpdated);
    return () => {
      window.removeEventListener(STOCK_LOGO_UPDATED_EVENT, handleLogoUpdated);
    };
  }, [sym, logoUrl, candidates.length]);

  useEffect(() => {
    setImgFitMode('cover');
  }, [candidateIdx, sym, logoUrl]);

  useEffect(() => {
    if (!sym || didAttemptAutoResolve) return;
    if (candidateIdx >= candidates.length) {
      setDidAttemptAutoResolve(true);
      void resolveAndCacheStockLogo(sym).then((resolved) => {
        if (resolved) setLogoRevision((r) => r + 1);
      });
    }
  }, [sym, candidateIdx, candidates.length, didAttemptAutoResolve]);

  const iconSize = Math.max(10, Math.round(size * 0.62));
  const compactFontSize = Math.max(8, Math.round(size * 0.28));

  const renderInner = () => {
    switch (sym) {
      // =====================================
      // GLOBAL STOCKS, ETFs & COMMODITIES
      // =====================================
      case 'QQQ':
        return {
          bg: 'bg-[#0a3880] border-[#2563eb]/40',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M16 4L28 26H4L16 4Z" fill="#ffffff" />
              <path d="M16 10.5L23.8 24.5H16V10.5Z" fill="#00d8e6" />
              <path d="M11 21H21L19.5 23.5H9.5L11 21Z" fill="#0a3880" opacity="0.25" />
            </svg>
          )
        };

      case 'SPY':
        return {
          bg: 'bg-[#045d52] border-[#10b981]/40',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M16 4L27 16L16 28L5 16L16 4Z" fill="#064e3b" stroke="#34d399" strokeWidth="1.8" />
              <path d="M16 8.5L22.5 16L16 23.5L9.5 16L16 8.5Z" fill="#fbbf24" />
              <path d="M16 11.5L19.8 16L16 20.5L12.2 16L16 11.5Z" fill="#045d52" />
            </svg>
          )
        };

      case 'NVDA':
        return {
          bg: 'bg-[#102b06] border-[#76b900]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M5.5 16.5C7.6 10.8 12.2 8 17.5 8C21.8 8 25.1 10.1 26.8 13.1L24 14.8C22.7 12.5 20.3 11.1 17.5 11.1C13.8 11.1 10.7 13.2 9.1 16.5C10.9 19.8 14 21.6 17.7 21.6C19.8 21.6 21.6 20.9 23.1 19.7L20.4 17.3C19.6 17.9 18.7 18.2 17.6 18.2C15.4 18.2 13.7 16.8 13.2 14.9C14.1 13.5 15.7 12.8 17.5 12.8C19.5 12.8 21.1 13.7 22.1 15.1L25 13.3C23.5 10.8 20.7 9.4 17.5 9.4"
                fill="none"
              />
              <path
                d="M15.2 9.5C9.5 9.8 5.2 13.6 4.2 16.4C5.4 19.7 9.9 23.5 16.3 23.5C20.6 23.5 24.4 21.5 26.8 18.5L24.5 16.6C22.6 19 19.7 20.5 16.3 20.5C11.9 20.5 8.5 18 7.5 16.4C8.4 14.6 11.4 12.3 15.2 12.3C17.8 12.3 19.9 13.4 21.1 14.8L18.4 16.4C17.8 15.6 16.8 15.1 15.7 15.1C13.9 15.1 12.5 16.2 12.5 17.6C12.5 19 14.1 20 16.1 20C18.4 20 20.4 18.8 21.6 16.9L27.5 13.4C25.2 10.9 20.8 9.2 15.2 9.5Z"
                fill="#76b900"
              />
              <circle cx="15.7" cy="17.2" r="1.7" fill="#ffffff" />
            </svg>
          )
        };

      case 'MU':
        return {
          bg: 'bg-[#00447c] border-[#38bdf8]/35',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <ellipse
                cx="16"
                cy="16"
                rx="12"
                ry="6.5"
                transform="rotate(-24 16 16)"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <path
                d="M9 21V11.5L13.5 17.5L18 11.5V21"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="22.8" cy="11.2" r="2" fill="#ffffff" />
            </svg>
          )
        };

      case 'AMD':
        return {
          bg: 'bg-[#12161f] border-[#334155]/60',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M6 6H26V26L20.2 20.2V11.8H11.8L6 6Z" fill="#ffffff" />
              <path d="M6 26V14.8L11.8 9V20.2H23L17.2 26H6Z" fill="#00e5ff" />
            </svg>
          )
        };

      case 'SPCX':
        return {
          bg: 'bg-[#060b14] border-[#38bdf8]/35',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M7 22L16.2 15.8L12.5 10.5H8.5L13.8 17.2L7 22Z"
                fill="#ffffff"
              />
              <path
                d="M17.5 17.2L22.5 23.5H18.2L15.2 19L17.5 17.2Z"
                fill="#ffffff"
              />
              <path
                d="M6.5 24.5C12.5 16.2 19.8 9.8 27.5 7C21.8 11.4 15.8 17.6 10.5 24.5H6.5Z"
                fill="#38bdf8"
              />
            </svg>
          )
        };

      case 'AAPL':
        return {
          bg: 'bg-[#18181b] border-[#3f3f46]/60',
          svg: (
            <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                fill="#ffffff"
                d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.84c.64-.78 1.08-1.87.96-2.96-.93.04-2.07.62-2.73 1.4-.58.67-1.09 1.77-.95 2.84 1.05.08 2.11-.53 2.72-1.28z"
              />
            </svg>
          )
        };

      case 'SNDK':
        return {
          bg: 'bg-[#8f0000] border-[#ef4444]/40',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M22.5 11.2C22.5 8.5 19.8 7 16 7C11.9 7 9.2 9.1 9.2 12C9.2 15.2 12.5 16.3 16.2 17C19.5 17.6 20.6 18.4 20.6 20.2C20.6 21.9 18.8 23 16.1 23C13.3 23 11.6 21.8 11.3 19.8H7.8C8.1 23.6 11.2 26 16.1 26C20.9 26 24.2 23.7 24.2 19.9C24.2 16.5 21.1 15.1 16.8 14.3C13.8 13.8 12.7 13.1 12.7 11.7C12.7 10.4 14.1 9.6 16 9.6C18.1 9.6 19.3 10.3 19.5 11.7H22.5V11.2Z"
                fill="#ffffff"
              />
            </svg>
          )
        };

      case 'TSLA':
        return {
          bg: 'bg-[#b91c1c] border-[#ef4444]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M6.2 8.8C11.8 6.8 20.2 6.8 25.8 8.8L24.9 11C21.5 9.8 18.9 9.5 17.4 9.5L16 11.6L14.6 9.5C13.1 9.5 10.5 9.8 7.1 11L6.2 8.8Z"
                fill="#ffffff"
              />
              <path
                d="M8.8 12.2C11.8 11.4 14.2 11.2 16 11.2C17.8 11.2 20.2 11.4 23.2 12.2L22.4 13.9C20.4 13.4 18.8 13.2 17.6 13.2L16 26.8L14.4 13.2C13.2 13.2 11.6 13.4 9.6 13.9L8.8 12.2Z"
                fill="#ffffff"
              />
            </svg>
          )
        };

      case 'MSFT':
        return {
          bg: 'bg-[#0b1f38] border-[#1e4976]/60',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <rect x="6" y="6" width="9" height="9" rx="1" fill="#f25022" />
              <rect x="17" y="6" width="9" height="9" rx="1" fill="#7fba00" />
              <rect x="6" y="17" width="9" height="9" rx="1" fill="#00a4ef" />
              <rect x="17" y="17" width="9" height="9" rx="1" fill="#ffb900" />
            </svg>
          )
        };

      case 'GOOGL':
        return {
          bg: 'bg-[#ffffff] border-slate-200/80',
          svg: (
            <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
          )
        };

      case 'AMZN':
        return {
          bg: 'bg-[#19140e] border-[#ff9900]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M12.2 11.4C12.2 10 13.7 8.9 16 8.9C18.5 8.9 19.9 10.1 19.9 12.3V18.8H17.3V17.4C16.6 18.4 15.4 19 13.9 19C11.8 19 10.4 17.7 10.4 15.9C10.4 13.9 12.1 12.9 15.2 12.9H17.3V12.2C17.3 11.2 16.6 10.7 15.5 10.7C14.5 10.7 13.8 11.1 13.6 11.8L12.2 11.4ZM17.3 14.5H15.4C13.7 14.5 13 15 13 15.8C13 16.7 13.8 17.2 14.8 17.2C16.2 17.2 17.3 16.2 17.3 14.9V14.5Z"
                fill="#ffffff"
              />
              <path
                d="M6.8 21.8C11.6 25.1 18.7 25.4 24.4 22.1"
                fill="none"
                stroke="#ff9900"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M22.2 21.2L25.4 21.6L24.2 24.7"
                fill="none"
                stroke="#ff9900"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )
        };

      case 'META':
        return {
          bg: 'bg-[#06244d] border-[#0081fb]/50',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <defs>
                <linearGradient id="metaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00a2ff" />
                  <stop offset="100%" stopColor="#0064e0" />
                </linearGradient>
              </defs>
              <path
                d="M6.2 19.6C4.2 19.6 3.5 17.7 4.2 15.2C5.1 12.1 7.6 9.5 10.2 9.5C12.9 9.5 14.8 12.5 16.2 15.2C17.6 12.5 19.5 9.5 22.2 9.5C24.8 9.5 27.3 12.1 28.2 15.2C28.9 17.7 28.2 19.6 26.2 19.6C24.3 19.6 22.8 17.5 21.5 15.2C20.2 12.9 18.8 11.4 17.5 11.4C16.2 11.4 15.1 13 13.9 15.3C12.7 17.6 11.1 22.4 8.2 22.4C6.9 22.4 6.2 21.3 6.2 19.6Z"
                fill="none"
                stroke="url(#metaGrad)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )
        };

      case 'COIN':
        return {
          bg: 'bg-[#0052ff] border-[#60a5fa]/40',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M22.4 12.4C21.2 10.2 18.8 8.8 16.1 8.8C12 8.8 8.8 12 8.8 16C8.8 20 12 23.2 16.1 23.2C18.8 23.2 21.2 21.8 22.4 19.6"
                fill="none"
                stroke="#ffffff"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </svg>
          )
        };

      case 'GLD':
        return {
          bg: 'bg-[#3f2c00] border-[#f59e0b]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M7 22L10 14H22L25 22H7Z" fill="#f59e0b" />
              <path d="M10 14L12.5 10H19.5L22 14H10Z" fill="#fde68a" />
              <path d="M12.5 10L10 14L7 22L10 16H22L25 22" fill="none" stroke="#fef3c7" strokeWidth="1" opacity="0.55" />
            </svg>
          )
        };

      case 'SLV':
        return {
          bg: 'bg-[#1e293b] border-[#94a3b8]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M7 22L10 14H22L25 22H7Z" fill="#94a3b8" />
              <path d="M10 14L12.5 10H19.5L22 14H10Z" fill="#f1f5f9" />
              <path d="M11 19.5H21" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          )
        };

      case 'USO':
        return {
          bg: 'bg-[#072626] border-[#14b8a6]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M16 5.5C16 5.5 9 14 9 19.2C9 23.1 12.1 26.2 16 26.2C19.9 26.2 23 23.1 23 19.2C23 14 16 5.5 16 5.5Z"
                fill="#14b8a6"
              />
              <path
                d="M12.8 18.8C12.8 21.2 14.3 22.8 16.5 23.1"
                fill="none"
                stroke="#ccfbf1"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          )
        };

      case 'TLT':
        return {
          bg: 'bg-[#062e23] border-[#10b981]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M6 12L16 6L26 12H6Z" fill="#34d399" />
              <rect x="8.5" y="14" width="3" height="9" rx="0.5" fill="#d1fae5" />
              <rect x="14.5" y="14" width="3" height="9" rx="0.5" fill="#d1fae5" />
              <rect x="20.5" y="14" width="3" height="9" rx="0.5" fill="#d1fae5" />
              <rect x="6" y="24" width="20" height="2.4" rx="0.8" fill="#10b981" />
            </svg>
          )
        };

      // =====================================
      // INDONESIAN STOCKS (BEI / IDX)
      // =====================================
      case 'BBCA':
        return {
          bg: 'bg-[#003d99] border-[#60a5fa]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M8 10.5C11.5 6.8 17.8 6.8 21.5 10.2C18.5 10.5 16 12.2 14.5 14.8C12.8 11.9 10.4 10.7 8 10.5Z"
                fill="#ffffff"
              />
              <path
                d="M24 21.5C20.5 25.2 14.2 25.2 10.5 21.8C13.5 21.5 16 19.8 17.5 17.2C19.2 20.1 21.6 21.3 24 21.5Z"
                fill="#93c5fd"
              />
              <circle cx="16" cy="16" r="2.7" fill="#ffffff" />
            </svg>
          )
        };

      case 'BBRI':
        return {
          bg: 'bg-[#00529c] border-[#38bdf8]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <rect x="6.5" y="6.5" width="19" height="19" rx="4.5" fill="none" stroke="#ffffff" strokeWidth="2.3" />
              <path d="M11 11.5H17C19 11.5 20.2 12.5 20.2 14.1C20.2 15.2 19.5 16 18.4 16.3C19.8 16.6 20.6 17.6 20.6 19C20.6 20.8 19.2 21.8 17 21.8H11V11.5Z" fill="#ffffff" />
              <path d="M13.6 14V15.4H16.5C17.2 15.4 17.6 15.1 17.6 14.7C17.6 14.2 17.2 14 16.5 14H13.6Z" fill="#00529c" />
              <path d="M13.6 17.5V19.3H16.8C17.6 19.3 18 18.9 18 18.4C18 17.8 17.6 17.5 16.8 17.5H13.6Z" fill="#00529c" />
            </svg>
          )
        };

      case 'BMRI':
        return {
          bg: 'bg-[#003366] border-[#fbbf24]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M5 17C10.5 11.5 18 11 27 14C20 14.2 13.5 16.5 8.5 21.5L5 17Z"
                fill="#ffb81c"
              />
              <path
                d="M7 22C12.5 17.2 19.5 16.8 27 19.2C20.5 19.6 14.8 21.5 10.2 25L7 22Z"
                fill="#ffffff"
              />
              <circle cx="22.5" cy="9.5" r="2.2" fill="#ffb81c" />
            </svg>
          )
        };

      case 'BBNI':
        return {
          bg: 'bg-[#005e6a] border-[#f97316]/50',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M6.5 22.5C9.5 13 15 8.2 23.5 7.5C20 12.2 18.8 17.2 20.5 22.5H6.5Z"
                fill="#f15a22"
              />
              <path
                d="M11 23.5C13.8 16.8 18.2 13.2 25.5 12.5C22.8 16.2 22 19.6 23.2 23.5H11Z"
                fill="#ffffff"
                opacity="0.95"
              />
            </svg>
          )
        };

      case 'BRIS':
        return {
          bg: 'bg-[#009b97] border-[#fbbf24]/50',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M16 5L18.6 13.4L27 16L18.6 18.6L16 27L13.4 18.6L5 16L13.4 13.4L16 5Z" fill="#fdb913" />
              <circle cx="16" cy="16" r="4" fill="#ffffff" />
              <circle cx="16" cy="16" r="1.8" fill="#009b97" />
            </svg>
          )
        };

      case 'TLKM':
        return {
          bg: 'bg-[#a30b1c] border-[#f87171]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <circle cx="16" cy="16" r="7.5" fill="none" stroke="#ffffff" strokeWidth="2.3" />
              <path
                d="M5.5 19.5C10.5 12.5 20.5 9.8 27 12.5"
                fill="none"
                stroke="#fca5a5"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M9.5 24C14.5 18.5 21 17 26.5 18.8"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="16" cy="15.8" r="2.5" fill="#ffffff" />
            </svg>
          )
        };

      case 'ASII':
        return {
          bg: 'bg-[#003a70] border-[#38bdf8]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <circle cx="16" cy="16" r="10.5" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
              <path d="M16 6.5L19.5 14L25.5 16L19.5 18L16 25.5L12.5 18L6.5 16L12.5 14L16 6.5Z" fill="#ffffff" />
              <circle cx="16" cy="16" r="2.2" fill="#003a70" />
            </svg>
          )
        };

      case 'GOTO':
        return {
          bg: 'bg-[#052e16] border-[#00aa13]/60',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <circle cx="16" cy="16" r="10.2" fill="none" stroke="#00d924" strokeWidth="4.2" />
              <circle cx="16" cy="16" r="3.4" fill="#ffffff" />
            </svg>
          )
        };

      case 'AMMN':
        return {
          bg: 'bg-[#111827] border-[#f59e0b]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <polygon points="16,4.5 26,10.2 26,21.8 16,27.5 6,21.8 6,10.2" fill="#b45309" stroke="#fbbf24" strokeWidth="1.5" />
              <polygon points="16,4.5 26,10.2 16,16 6,10.2" fill="#fcd34d" />
              <polygon points="16,16 26,10.2 26,21.8 16,27.5" fill="#d97706" />
            </svg>
          )
        };

      case 'BREN':
        return {
          bg: 'bg-[#064e3b] border-[#34d399]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M16 5C19 9 19 13 16 16C13 13 13 9 16 5Z" fill="#a3e635" />
              <path d="M26 21C21.5 21 18 19.2 16 16C19.5 14.5 23 16.5 26 21Z" fill="#34d399" />
              <path d="M6 21C9 16.5 12.5 14.5 16 16C14 19.2 10.5 21 6 21Z" fill="#ffffff" />
              <circle cx="16" cy="16" r="2.3" fill="#ffffff" />
              <rect x="15" y="18" width="2" height="8" rx="1" fill="#a7f3d0" />
            </svg>
          )
        };

      case 'UNVR':
        return {
          bg: 'bg-[#1f36c7] border-[#93c5fd]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path
                d="M8.5 8V17.2C8.5 21.8 11.7 25 16 25C20.3 25 23.5 21.8 23.5 17.2V8"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <circle cx="12.5" cy="11.5" r="1.5" fill="#93c5fd" />
              <circle cx="19.5" cy="11.5" r="1.5" fill="#93c5fd" />
              <path d="M13 16.5C14.5 18 17.5 18 19 16.5" fill="none" stroke="#93c5fd" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          )
        };

      case 'ICBP':
        return {
          bg: 'bg-[#881337] border-[#fb7185]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <circle cx="16" cy="16" r="9.5" fill="none" stroke="#fda4af" strokeWidth="2" />
              <path d="M7.5 13.5C13 9.5 19.5 9.5 24.5 13.5" fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M7.5 18.5C13 22.5 19.5 22.5 24.5 18.5" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          )
        };

      case 'INDF':
        return {
          bg: 'bg-[#1e293b] border-[#ef4444]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M6.5 14.5C11 9.5 21 9.5 25.5 14.5" fill="none" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" />
              <path d="M6.5 19C11 14 21 14 25.5 19" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
              <path d="M9.5 23C13 20 19 20 22.5 23" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          )
        };

      case 'ADRO':
        return {
          bg: 'bg-[#0c2340] border-[#22c55e]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <path d="M16 5L26 24H18.5L16 18.5L13.5 24H6L16 5Z" fill="#22c55e" />
              <path d="M16 11L20.5 20H11.5L16 11Z" fill="#facc15" />
            </svg>
          )
        };

      case 'ANTM':
        return {
          bg: 'bg-[#1a2e25] border-[#fbbf24]/50',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <polygon points="16,4.5 25.5,11 22,25 10,25 6.5,11" fill="#d97706" stroke="#fde68a" strokeWidth="1.4" />
              <path d="M11 21L16 9.5L21 21M13 17.5H19" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )
        };

      case 'KLBF':
        return {
          bg: 'bg-[#047857] border-[#6ee7b7]/45',
          svg: (
            <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} aria-hidden="true">
              <polygon points="16,5 25.5,10.5 25.5,21.5 16,27 6.5,21.5 6.5,10.5" fill="none" stroke="#a7f3d0" strokeWidth="2" />
              <rect x="14" y="10" width="4" height="12" rx="1" fill="#ffffff" />
              <rect x="10" y="14" width="12" height="4" rx="1" fill="#ffffff" />
            </svg>
          )
        };

      default:
        return {
          bg: 'bg-[#16202c] border-[#233144]',
          svg: (
            <span
              style={{ fontSize: compactFontSize }}
              className="text-white font-mono font-bold tracking-tight"
            >
              {sym.slice(0, 4)}
            </span>
          )
        };
    }
  };

  const rendered = renderInner();
  const imgSrc = candidates[candidateIdx] || '';
  const useRemoteLogo = Boolean(sym && imgSrc);

  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-full flex items-center justify-center shrink-0 shadow-sm border relative overflow-hidden ${useRemoteLogo ? 'bg-[#0f172a] border-white/15' : rendered.bg} ${className}`}
    >
      {useRemoteLogo ? (
        <img
          key={`${sym}-${candidateIdx}-${imgSrc.slice(0, 64)}`}
          src={imgSrc}
          alt={sym}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            // Reject broken 1x1 tracking pixels or corrupted micro-compressed thumbnails
            if (naturalWidth > 0 && naturalHeight > 0 && (naturalWidth <= 8 || naturalHeight <= 8)) {
              setCandidateIdx((prev) => prev + 1);
              return;
            }
            if (naturalWidth > 0 && naturalHeight > 0) {
              const aspect = naturalWidth / naturalHeight;
              setImgFitMode(aspect > 1.25 || aspect < 0.8 ? 'contain' : 'cover');
            }
          }}
          onError={() => setCandidateIdx((prev) => prev + 1)}
          className={`w-full h-full block select-none ${imgFitMode === 'contain' ? 'object-contain p-1' : 'object-cover'}`}
        />
      ) : (
        rendered.svg
      )}
    </div>
  );
};
