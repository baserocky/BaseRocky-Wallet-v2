import React, { useMemo, useRef, useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Gamepad2,
  Gift,
  Grid3X3,
  Landmark,
  Rocket,
  Scan,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X
} from 'lucide-react';
import { GamesHubSection } from './GamesHubSection';

interface HomeViewProps {
  onOpenTrade: () => void;
  onOpenDeposit: () => void;
  onOpenSend?: () => void;
  onOpenQRPay: () => void;
  onOpenBuyCard?: () => void;
  onOpenAccountModal?: () => void;
  onOpenRewards: () => void;
  onOpenDApps?: () => void;
  onOpenPresale?: (tab?: 'presale' | 'airdrop' | 'monitor') => void;
  onOpenFutures?: (pairSymbol?: string) => void;
  onOpenTradingBot?: (tab?: 'memecoin' | 'chart_bot') => void;
  onOpenP2P?: () => void;
  onOpenSlot?: () => void;
  onOpenLeRocky?: () => void;
  onOpenPulseGame?: () => void;
  onOpenKeno?: () => void;
  onOpenPlinko?: () => void;
  onOpenLimbo?: () => void;
  onOpenChicken?: () => void;
  onOpenEarn?: () => void;
  onOpenLoan?: () => void;
  onOpenAiGuardian?: () => void;
}

type FeedCategory = 'all' | 'stocks' | 'crypto' | 'whale';

interface PromoSlide {
  id: string;
  title: string;
  subtitle?: string;
  visualType: 'bank' | 'presale' | 'earn';
  onClick: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onOpenTrade,
  onOpenDeposit,
  onOpenSend,
  onOpenQRPay,
  onOpenBuyCard,
  onOpenAccountModal,
  onOpenRewards,
  onOpenDApps,
  onOpenPresale,
  onOpenFutures,
  onOpenTradingBot,
  onOpenP2P,
  onOpenSlot,
  onOpenLeRocky,
  onOpenPulseGame,
  onOpenKeno,
  onOpenPlinko,
  onOpenLimbo,
  onOpenChicken,
  onOpenEarn,
  onOpenLoan,
  onOpenAiGuardian
}) => {
  const {
    totalPortfolioUsd,
    livePrices,
    convertCurrency,
    currencySymbol,
    t,
    activeCampaign,
    settings,
    language,
    showToast,
    isAirdropClaimed,
    activeAccount
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';
  const [hideBalance, setHideBalance] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [feedCategory, setFeedCategory] = useState<FeedCategory>('all');
  const [showCategoryMenu, setShowCategoryMenu] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const currentPresale =
    activeCampaign &&
    activeCampaign.approvalStatus !== 'rejected' &&
    activeCampaign.status !== 'rejected'
      ? activeCampaign
      : null;

  const isClaimed = currentPresale
    ? isAirdropClaimed?.(currentPresale.id, activeAccount?.address)
    : false;

  // Format converted fiat balance with bold integer & muted decimal (.xx)
  const { wholePartStr, decimalPartStr } = useMemo(() => {
    const rawVal = Number(convertCurrency(totalPortfolioUsd || 0));
    const safeVal = Number.isFinite(rawVal) && rawVal >= 0 ? rawVal : 0;
    const fixed = safeVal.toFixed(2);
    const [wholeStr, decStr] = fixed.split('.');
    const formattedWhole = Number(wholeStr || '0').toLocaleString('en-US');
    return {
      wholePartStr: formattedWhole,
      decimalPartStr: `.${decStr || '00'}`
    };
  }, [convertCurrency, totalPortfolioUsd]);

  const accountShortTag = activeAccount?.address
    ? activeAccount.address.slice(-4).toUpperCase()
    : 'B435';
  const accountDisplayName = `${activeAccount?.name || (isId ? 'Dompet Saya' : 'My Wallet')} (${accountShortTag})`;

  const handleCopyAddress = (e: React.MouseEvent) => {
    e.stopPropagation();
    const addr = activeAccount?.address || '';
    if (!addr) return;
    NativeBridge.copyToClipboard(addr);
    NativeBridge.hapticFeedback('success');
    setCopiedAddr(true);
    showToast({
      type: 'success',
      title: isId ? 'Alamat Disalin' : 'Address Copied',
      message: `${addr.slice(0, 8)}...${addr.slice(-6)}`
    });
    setTimeout(() => setCopiedAddr(false), 2000);
  };

  // Carousel slides: Bank/QRIS Transfer, Presale & Airdrop (if live), USDC 6% APY Earn
  const promoSlides: PromoSlide[] = useMemo(() => {
    const slides: PromoSlide[] = [
      {
        id: 'bank-transfer',
        title: isId
          ? 'Beli kripto dengan mudah lewat transfer bank lokal'
          : 'Buy crypto easily via local bank transfer & QRIS',
        visualType: 'bank',
        onClick: () => {
          NativeBridge.hapticFeedback('medium');
          onOpenDeposit();
        }
      }
    ];

    if (currentPresale) {
      slides.push({
        id: 'presale-live',
        title: isId
          ? `${currentPresale.tokenName} ($${currentPresale.tokenSymbol}) Presale & Airdrop Aktif`
          : `${currentPresale.tokenName} ($${currentPresale.tokenSymbol}) Presale & Airdrop Live`,
        subtitle: isClaimed
          ? isId
            ? 'Airdrop terklaim • Buka Launchpad'
            : 'Airdrop claimed • Open Launchpad'
          : isId
          ? `Harga $${currentPresale.presalePriceUsd} • Klaim sekarang`
          : `Price $${currentPresale.presalePriceUsd} • Claim now`,
        visualType: 'presale',
        onClick: () => {
          NativeBridge.hapticFeedback('medium');
          onOpenPresale?.();
        }
      });
    }

    slides.push({
      id: 'earn-apy',
      title: isId
        ? 'Dapatkan imbal hasil hingga 6% APY pada USDC Anda'
        : 'Earn up to 6% APY yield on your USDC',
      visualType: 'earn',
      onClick: () => {
        NativeBridge.hapticFeedback('medium');
        (onOpenEarn || onOpenTrade)();
      }
    });

    return slides;
  }, [currentPresale, isClaimed, isId, onOpenDeposit, onOpenEarn, onOpenPresale, onOpenTrade]);

  const safeSlideIdx = activeSlide >= promoSlides.length ? 0 : activeSlide;
  const activePromo = promoSlides[safeSlideIdx] || promoSlides[0];

  const solLive = livePrices['SOL'] || { priceUsd: 168.8, change24h: 4.12 };
  const btcLive = livePrices['BTC'] || { priceUsd: 94250.0, change24h: 2.34 };
  const coinLive = livePrices['COIN'] || { priceUsd: 268.4, change24h: 9.91 };
  const antLive = livePrices['ANT'] || { priceUsd: 116.05, change24h: -4.85 };

  const feedItems = useMemo(
    () => [
      {
        id: 'ant-index',
        category: 'stocks' as const,
        headline: isId
          ? '5 negara bagian minta penundaan pencantuman Anthropic dalam indeks'
          : '5 states request delay on Anthropic index inclusion review',
        ticker: 'ANT',
        pairSymbol: 'BTC/USDT',
        badgeText: 'AI',
        badgeBg: 'bg-white text-black',
        priceText: `$${antLive.priceUsd.toFixed(2)}`,
        changePct: antLive.change24h,
        timeAgo: isId ? '10m yang lalu' : '10m ago',
        tagLabel: isId ? 'Saham' : 'Stocks'
      },
      {
        id: 'coin-clarity',
        category: 'crypto' as const,
        headline: isId
          ? 'Coinbase uji level support kunci di tengah pembahasan regulasi kripto'
          : 'Coinbase tests key level as Clarity Act momentum builds',
        ticker: 'COIN',
        pairSymbol: 'ETH/USDT',
        badgeText: 'C',
        badgeBg: 'bg-blue-600 text-white',
        priceText: `$${coinLive.priceUsd.toFixed(2)}`,
        changePct: coinLive.change24h,
        timeAgo: isId ? '1j yang lalu' : '1h ago',
        tagLabel: isId ? 'Kripto' : 'Crypto'
      },
      {
        id: 'sol-whale',
        category: 'whale' as const,
        headline: isId
          ? 'Paus lakukan take profit 246K SOL setelah reli pasar multi-pekan'
          : 'Whale takes profit on 246K SOL following multi-week market rally',
        ticker: 'SOL',
        pairSymbol: 'SOL/USDT',
        badgeText: 'S',
        badgeBg: 'bg-purple-600 text-white',
        priceText: `$${solLive.priceUsd.toFixed(2)}`,
        changePct: solLive.change24h,
        timeAgo: isId ? '2j yang lalu' : '2h ago',
        tagLabel: isId ? 'Paus' : 'Whale alert'
      },
      {
        id: 'btc-flow',
        category: 'crypto' as const,
        headline: isId
          ? 'Arus masuk ETF Bitcoin tetap positif di sesi perdagangan Amerika'
          : 'Bitcoin spot ETF inflows remain steady through US market open',
        ticker: 'BTC',
        pairSymbol: 'BTC/USDT',
        badgeText: '₿',
        badgeBg: 'bg-amber-500 text-black',
        priceText: `$${Math.round(btcLive.priceUsd).toLocaleString('en-US')}`,
        changePct: btcLive.change24h,
        timeAgo: isId ? '3j yang lalu' : '3h ago',
        tagLabel: isId ? 'Kripto' : 'Crypto'
      }
    ],
    [antLive.change24h, antLive.priceUsd, btcLive.change24h, btcLive.priceUsd, coinLive.change24h, coinLive.priceUsd, isId, solLive.change24h, solLive.priceUsd]
  );

  const visibleFeed = useMemo(
    () =>
      feedCategory === 'all'
        ? feedItems
        : feedItems.filter(item => item.category === feedCategory),
    [feedCategory, feedItems]
  );

  const feedFilterLabel =
    feedCategory === 'all'
      ? isId
        ? 'Semua'
        : 'All'
      : feedCategory === 'stocks'
      ? isId
        ? 'Saham'
        : 'Stocks'
      : feedCategory === 'crypto'
      ? isId
        ? 'Kripto'
        : 'Crypto'
      : isId
      ? 'Paus'
      : 'Whales';

  const quickActions = [
    {
      id: 'deposit',
      label: isId ? 'Tambah dana' : 'Add funds',
      onClick: () => {
        NativeBridge.hapticFeedback('medium');
        onOpenDeposit();
      },
      icon: <ArrowDown className="w-[22px] h-[22px] text-white/95 stroke-[1.9]" />
    },
    {
      id: 'send',
      label: isId ? 'Kirim' : 'Send',
      onClick: () => {
        NativeBridge.hapticFeedback('medium');
        (onOpenSend || onOpenTrade)();
      },
      icon: <ArrowUp className="w-[22px] h-[22px] text-white/95 stroke-[1.9]" />
    },
    {
      id: 'scan',
      label: isId ? 'Pindai' : 'Scan',
      onClick: () => {
        NativeBridge.hapticFeedback('light');
        onOpenQRPay();
      },
      icon: <Scan className="w-[21px] h-[21px] text-white/95 stroke-[1.9]" />
    },
    {
      id: 'card',
      label: isId ? 'Kartu' : 'Card',
      onClick: () => {
        NativeBridge.hapticFeedback('medium');
        if (onOpenBuyCard) onOpenBuyCard();
        else if (onOpenP2P) onOpenP2P();
        else onOpenDeposit();
      },
      icon: <CreditCard className="w-[21px] h-[21px] text-white/95 stroke-[1.85]" />
    },
    {
      id: 'earn',
      label: t('earn') || 'Earn',
      onClick: () => {
        NativeBridge.hapticFeedback('medium');
        (onOpenEarn || onOpenTrade)();
      },
      icon: (
        <svg viewBox="0 0 24 24" className="w-[22px] h-[22px] text-white/95" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9.5 6h5l-.9-2.2a1 1 0 0 0-.9-.6h-1.4a1 1 0 0 0-.9.6L9.5 6Z" />
          <path d="M7 10.5C5.2 12.2 4.5 14.5 4.5 16.5c0 2.5 2 4 7.5 4s7.5-1.5 7.5-4c0-2-.7-4.3-2.5-6L14.5 6h-5L7 10.5Z" />
          <path d="M12 11.8v4.4M9.8 14h4.4" />
        </svg>
      )
    },
    {
      id: 'futures',
      label: t('futures') || 'Futures',
      onClick: () => {
        NativeBridge.hapticFeedback('medium');
        onOpenFutures?.('BTC/USDT');
      },
      icon: (
        <svg viewBox="0 0 24 24" className="w-[22px] h-[22px] text-white/95" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="8.5" r="3" />
          <circle cx="16.5" cy="11.5" r="2" />
          <path d="M5.5 13.5l13 3.5" />
          <path d="M12 15.3l-2.3 4.2h4.6L12 15.3Z" />
        </svg>
      )
    },
    {
      id: 'dapp',
      label: 'DApp',
      onClick: () => {
        NativeBridge.hapticFeedback('light');
        onOpenDApps?.();
      },
      icon: (
        <svg viewBox="0 0 24 24" className="w-[22px] h-[22px] text-white/95" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3.2l7.5 4.3v9L12 20.8l-7.5-4.3v-9L12 3.2Z" />
          <path d="M12 12v4.8" />
          <path d="M12 12l4.2-2.4" />
          <path d="M12 12L7.8 9.6" />
        </svg>
      )
    },
    {
      id: 'more',
      label: isId ? 'Lainnya' : 'More',
      onClick: () => {
        NativeBridge.hapticFeedback('light');
        setShowMoreSheet(true);
      },
      icon: (
        <svg viewBox="0 0 24 24" className="w-[21px] h-[21px] text-white/95" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="6.2" height="6.2" rx="1.4" />
          <rect x="4" y="13.8" width="6.2" height="6.2" rx="1.4" />
          <rect x="13.8" y="13.8" width="6.2" height="6.2" rx="1.4" />
          <rect x="14.5" y="4.5" width="5.2" height="5.2" rx="1.1" transform="rotate(45 17.1 7.1)" />
        </svg>
      )
    }
  ];

  const handlePromoTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handlePromoTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || promoSlides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const diff = touchStartXRef.current - endX;
    if (Math.abs(diff) > 36) {
      NativeBridge.hapticFeedback('light');
      if (diff > 0) {
        setActiveSlide(prev => (prev + 1) % promoSlides.length);
      } else {
        setActiveSlide(prev => (prev - 1 + promoSlides.length) % promoSlides.length);
      }
    }
    touchStartXRef.current = null;
  };

  return (
    <div className="space-y-5 select-none pb-12 w-full">
      {/* 1. Compact Account Line + Clean Tabular Balance */}
      <section className="pt-0.5 space-y-1" aria-label={isId ? 'Ringkasan Saldo' : 'Balance Summary'}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onOpenAccountModal?.();
              }}
              className="min-h-[44px] pr-1.5 inline-flex items-center gap-1 text-[13px] font-medium text-slate-400 hover:text-slate-200 transition-colors truncate cursor-pointer"
            >
              <span className="truncate">{accountDisplayName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleCopyAddress}
              aria-label={isId ? 'Salin alamat dompet' : 'Copy wallet address'}
              className="min-w-[44px] min-h-[44px] -ml-1.5 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white active:scale-95 transition-all cursor-pointer shrink-0"
            >
              {copiedAddr ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setHideBalance(prev => !prev);
            }}
            aria-label={
              hideBalance
                ? isId
                  ? 'Tampilkan saldo'
                  : 'Show balance'
                : isId
                ? 'Sembunyikan saldo'
                : 'Hide balance'
            }
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-end text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
          >
            {hideBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="text-[36px] sm:text-[40px] leading-[1.08] font-bold tracking-tight tabular-nums text-white">
          {hideBalance ? (
            <span className="tracking-wider">{currencySymbol}••••••</span>
          ) : (
            <>
              <span>{currencySymbol}{wholePartStr}</span>
              <span className="text-[#5d6470] font-bold">{decimalPartStr}</span>
            </>
          )}
        </div>
      </section>

      {/* 2. Clean 4x2 Circular Quick-Action Grid */}
      <section
        className="grid grid-cols-4 gap-x-2 gap-y-4"
        aria-label={isId ? 'Menu Cepat' : 'Quick Actions'}
      >
        {quickActions.map(action => (
          <button
            key={action.id}
            type="button"
            onClick={action.onClick}
            className="group flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform focus-visible:outline-none"
          >
            <div className="w-[54px] h-[54px] rounded-full bg-[#1b1f25] group-hover:bg-[#242a33] flex items-center justify-center transition-colors">
              {action.icon}
            </div>
            <span className="text-[12px] font-medium text-slate-100 leading-tight whitespace-nowrap">
              {action.label}
            </span>
          </button>
        ))}
      </section>

      {/* 3. Compact Swipeable Promo Carousel + Minimal Pager */}
      <section aria-label={isId ? 'Promo Utama' : 'Featured Promotions'}>
        <div
          onClick={activePromo.onClick}
          onTouchStart={handlePromoTouchStart}
          onTouchEnd={handlePromoTouchEnd}
          className="relative rounded-2xl bg-[#16191f] hover:bg-[#1b1f27] border border-[#22262f] px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors"
        >
          <div className="flex-1 min-w-0 space-y-1">
            <h3 className="text-[15px] font-bold text-white leading-[1.3] line-clamp-3">
              {activePromo.title}
            </h3>
            {activePromo.subtitle && (
              <p className="text-[11px] font-medium text-slate-400 truncate">
                {activePromo.subtitle}
              </p>
            )}
          </div>

          {/* Right Crisp Compact Visual Card */}
          <div className="w-[126px] h-[78px] shrink-0 rounded-xl overflow-hidden relative shadow-sm">
            {activePromo.visualType === 'bank' && (
              <div className="w-full h-full bg-gradient-to-br from-[#eef4ff] via-[#f7faff] to-[#dce8ff] p-2.5 flex flex-col justify-between relative text-[#111827]">
                <div className="max-w-[66px] leading-none">
                  <span className="block text-[15px] font-black text-[#0070f3] tracking-tight">
                    100%
                  </span>
                  <span className="block text-[9px] font-bold text-[#1e293b] leading-tight mt-0.5">
                    {isId ? 'tanpa biaya beli' : 'zero buy fee'}
                  </span>
                </div>
                {/* Tilted crisp mini phone graphic */}
                <div className="absolute -right-2 -bottom-2 w-[54px] h-[70px] rounded-xl bg-white border-[2px] border-[#1e293b] rotate-[12deg] shadow-md p-1.5 flex flex-col justify-between">
                  <div className="w-5 h-1 rounded-full bg-[#cbd5e1] mx-auto" />
                  <div className="space-y-1">
                    <div className="h-1.5 w-7 rounded bg-[#e2e8f0]" />
                    <div className="h-2.5 w-full rounded bg-[#0070f3]/15" />
                  </div>
                  <div className="h-2.5 w-full rounded bg-[#0070f3]" />
                </div>
                {/* Coin badge */}
                <div className="absolute right-7 bottom-2.5 w-5 h-5 rounded-full bg-amber-400 border border-amber-200 flex items-center justify-center text-[10px] font-black text-amber-950 shadow">
                  ₿
                </div>
              </div>
            )}

            {activePromo.visualType === 'presale' && currentPresale && (
              <div className="w-full h-full bg-gradient-to-br from-[#0e2229] via-[#112c36] to-[#0a1622] border border-[#00f0ff]/30 p-2.5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#00f0ff]">
                    LAUNCHPAD
                  </span>
                  <Flame className="w-3.5 h-3.5 text-[#00f0ff]" />
                </div>
                <div className="flex items-end justify-between gap-1">
                  <div>
                    <div className="text-xs font-black text-white leading-none">
                      ${currentPresale.tokenSymbol}
                    </div>
                    <div className="text-[9px] text-emerald-400 font-semibold mt-1">
                      {isClaimed
                        ? isId
                          ? 'Airdrop OK'
                          : 'Claimed'
                        : isId
                        ? 'Klaim Airdrop'
                        : 'Claim Airdrop'}
                    </div>
                  </div>
                  <Sparkles className="w-5 h-5 text-emerald-300 shrink-0" />
                </div>
              </div>
            )}

            {activePromo.visualType === 'earn' && (
              <div className="w-full h-full bg-gradient-to-br from-[#0c2720] via-[#10382e] to-[#081b1c] border border-emerald-400/30 p-2.5 flex flex-col justify-between">
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">
                  USDC VAULT
                </span>
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-base font-black text-white leading-none tabular-nums">
                      6.0%
                    </div>
                    <div className="text-[9px] text-emerald-300 font-semibold mt-0.5">
                      APY
                    </div>
                  </div>
                  <Landmark className="w-5 h-5 text-emerald-300" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Minimal Horizontal Pager Indicator */}
        {promoSlides.length > 1 && (
          <div className="flex items-center justify-center gap-1.5 pt-2.5">
            {promoSlides.map((slide, idx) => {
              const isActive = idx === safeSlideIdx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    setActiveSlide(idx);
                  }}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    isActive ? 'w-4 bg-slate-200' : 'w-1.5 bg-slate-600/70 hover:bg-slate-400'
                  }`}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Section: Sedang berlangsung / Happening now */}
      <section className="space-y-4 pt-1" aria-label={isId ? 'Sedang berlangsung' : 'Happening now'}>
        <div className="flex items-center justify-between relative">
          <h3 className="text-[14px] font-semibold text-slate-400 tracking-tight">
            {isId ? 'Sedang berlangsung' : 'Happening now'}
          </h3>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setShowCategoryMenu(prev => !prev);
              }}
              className="min-h-[32px] inline-flex items-center gap-1 text-[13px] font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <span>{feedFilterLabel}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {showCategoryMenu && (
              <div className="absolute right-0 top-9 z-30 w-36 rounded-xl bg-[#1b1f27] border border-[#282e39] shadow-2xl py-1">
                {(
                  [
                    { key: 'all', label: isId ? 'Semua' : 'All' },
                    { key: 'stocks', label: isId ? 'Saham' : 'Stocks' },
                    { key: 'crypto', label: isId ? 'Kripto' : 'Crypto' },
                    { key: 'whale', label: isId ? 'Paus' : 'Whales' }
                  ] as const
                ).map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setFeedCategory(opt.key);
                      setShowCategoryMenu(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-white/5 cursor-pointer ${
                      feedCategory === opt.key ? 'text-[#00f0ff] font-semibold' : 'text-slate-200'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {feedCategory === opt.key && <Check className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="divide-y divide-[#1b2028]">
          {visibleFeed.map(item => {
            const isPositive = item.changePct >= 0;
            return (
              <article
                key={item.id}
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onOpenFutures?.(item.pairSymbol);
                }}
                className="py-3.5 first:pt-0 space-y-3 cursor-pointer group"
              >
                <h4 className="text-[16px] font-bold text-white leading-[1.35] group-hover:text-slate-200 transition-colors">
                  {item.headline}
                </h4>

                <div>
                  <span className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-[#1a1e24] border border-[#242a33] text-xs tabular-nums">
                    <span
                      className={`w-4 h-4 rounded-full ${item.badgeBg} flex items-center justify-center text-[9px] font-black shrink-0`}
                    >
                      {item.badgeText}
                    </span>
                    <span className="font-bold text-white">{item.ticker}</span>
                    <span className="text-slate-400 font-medium">{item.priceText}</span>
                    <span
                      className={`font-semibold ${
                        isPositive ? 'text-[#00d182]' : 'text-[#ff3b69]'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {item.changePct.toFixed(2)}%
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[12px] text-slate-500">
                  <span>{item.timeAgo}</span>
                  <span>{item.tagLabel}</span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 5. Compact Zona Game Showcase (Cleanly Positioned Below Feed) */}
      <GamesHubSection
        isId={isId}
        compact
        onOpenSlot={onOpenSlot}
        onOpenLeRocky={onOpenLeRocky}
        onOpenPulseGame={onOpenPulseGame}
        onOpenKeno={onOpenKeno}
        onOpenPlinko={onOpenPlinko}
        onOpenLimbo={onOpenLimbo}
        onOpenChicken={onOpenChicken}
      />

      {/* 6. "Lainnya" (More) Clean Bottom Sheet Drawer */}
      {showMoreSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowMoreSheet(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-[#13171d] border-t border-[#242a35] px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom,16px))] space-y-5 max-h-[85vh] overflow-y-auto shadow-2xl"
          >
            {/* Drag Handle */}
            <div className="w-10 h-1 rounded-full bg-slate-600/60 mx-auto my-2" />

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isId ? 'Semua Layanan' : 'All Services'}
                </h3>
                <p className="text-xs text-slate-400">
                  {isId
                    ? 'Akses cepat Launchpad, Escrow, Bot AI & Zona Game'
                    : 'Quick access to Launchpad, Escrow, AI Bot & Games'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMoreSheet(false)}
                aria-label={isId ? 'Tutup' : 'Close'}
                className="min-w-[40px] min-h-[40px] rounded-full bg-[#1b2028] hover:bg-[#252c37] text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Ecosystem Services 4-Col Grid */}
            <div className="grid grid-cols-4 gap-x-2 gap-y-4">
              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenPresale?.();
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-[#00f0ff]">
                  <Rocket className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium text-slate-200 leading-tight">
                  Presale
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenPresale?.('airdrop');
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-emerald-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium text-slate-200 leading-tight">
                  Airdrop
                </span>
              </button>

              {onOpenTradingBot && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    onOpenTradingBot('memecoin');
                  }}
                  className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="w-12 h-12 rounded-full bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-purple-400">
                    <Bot className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-slate-200 leading-tight">
                    Bot AI
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenP2P?.();
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-emerald-400">
                  <ArrowUpDown className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium text-slate-200 leading-tight">
                  {isId ? 'Rekber P2P' : 'P2P Escrow'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenLoan?.();
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-amber-300">
                  <Landmark className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium text-slate-200 leading-tight">
                  {isId ? 'Pinjaman' : 'Loans'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenRewards();
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-amber-400">
                  <Gift className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium text-slate-200 leading-tight">
                  {t('rewards') || 'Rewards'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenTrade();
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-[#1b2028] hover:bg-[#252c37] flex items-center justify-center text-sky-400">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium text-slate-200 leading-tight">
                  Swap
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  if (onOpenAiGuardian) onOpenAiGuardian();
                  else window.dispatchEvent(new CustomEvent('open_ai_guardian'));
                }}
                className="flex flex-col items-center gap-2 text-center cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 rounded-full bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/35 flex items-center justify-center text-[#00f0ff]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold text-[#00f0ff] leading-tight">
                  AI Guardian
                </span>
              </button>
            </div>

            {/* Zona Game Quick Shortcuts */}
            <div className="pt-2 border-t border-[#1e242e] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Gamepad2 className="w-3.5 h-3.5 text-[#00f0ff]" />
                  {isId ? 'Zona Game' : 'Games Hub'}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'chicken', label: 'Chicken', icon: Footprints, onClick: onOpenChicken },
                  { id: 'limbo', label: 'Limbo', icon: Rocket, onClick: onOpenLimbo },
                  { id: 'plinko', label: 'Plinko', icon: CircleDot, onClick: onOpenPlinko },
                  { id: 'keno', label: 'Keno', icon: Grid3X3, onClick: onOpenKeno },
                  { id: 'pulse', label: 'Pulse Index', icon: TrendingUp, onClick: onOpenPulseGame },
                  { id: 'lerocky', label: 'Le Rocky', icon: Sparkles, onClick: onOpenLeRocky },
                  { id: 'slot', label: 'Slot 6×5', icon: Sparkles, onClick: onOpenSlot }
                ]
                  .filter(g => typeof g.onClick === 'function')
                  .map(game => {
                    const Icon = game.icon;
                    return (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => {
                          setShowMoreSheet(false);
                          NativeBridge.hapticFeedback('medium');
                          game.onClick?.();
                        }}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#1b2028] hover:bg-[#242b36] text-xs font-semibold text-white flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Icon className="w-4 h-4 text-[#00f0ff] shrink-0" />
                        <span className="truncate">{game.label}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
