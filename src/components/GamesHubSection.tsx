import React, { useEffect, useMemo, useState } from 'react';
import { NativeBridge } from '../services/nativeBridge';
import { useWallet } from '../context/WalletContext';
import { pulseIndexService } from '../services/pulseIndexService';
import { ChevronDown, CircleDot, Footprints, Grid3X3, Layers, Rocket, Sparkles, TrendingUp } from 'lucide-react';
import pulseCoverImg from '../assets/images/stake_poster_pulse_1796388595006.jpg';
import kenoCoverImg from '../assets/images/stake_poster_keno_1796388595008.jpg';
import plinkoCoverImg from '../assets/images/stake_poster_plinko_1796388594204.jpg';
import limboCoverImg from '../assets/images/stake_poster_limbo_1796388594388.jpg';
import chickenCoverImg from '../assets/images/stake_poster_chicken_1796723342590.jpg';
import leRockyPosterImg from '../assets/images/le_rocky_poster_1797488916883.jpg';
import hiloCoverImg from '../assets/images/stake_poster_hilo_1798175285371.jpg';
import mahjongCoverImg from '../assets/images/mahjong_poster_cover_1798714644967.jpg';

interface GamesHubSectionProps {
  isId: boolean;
  compact?: boolean;
  onOpenLeRocky?: () => void;
  onOpenMahjong?: () => void;
  onOpenPulseGame?: () => void;
  onOpenKeno?: () => void;
  onOpenPlinko?: () => void;
  onOpenLimbo?: () => void;
  onOpenChicken?: () => void;
  onOpenHiLo?: () => void;
}

type HubCategoryFilter = 'all' | 'instant' | 'multiplier';
type HubSortOption = 'popular' | 'max_win' | 'az';

interface HubGameEntry {
  id: 'lerocky' | 'mahjong' | 'limbo' | 'pulse' | 'keno' | 'plinko' | 'chicken' | 'hilo';
  posterTitle: string;
  publisherLabel: string;
  category: 'instant' | 'multiplier';
  popularityRank: number;
  maxMultiplierVal: number;
  maxWinLabel: string;
  coverSrc: string;
  coverAlt: string;
  fallbackGradient: string;
  bottomScrimClass: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
}

export const GamesHubSection: React.FC<GamesHubSectionProps> = ({
  isId,
  compact = false,
  onOpenLeRocky,
  onOpenMahjong,
  onOpenPulseGame,
  onOpenKeno,
  onOpenPlinko,
  onOpenLimbo,
  onOpenChicken,
  onOpenHiLo
}) => {
  const { activeAccount } = useWallet();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [categoryFilter, setCategoryFilter] = useState<HubCategoryFilter>('all');
  const [sortBy, setSortBy] = useState<HubSortOption>('popular');

  useEffect(() => {
    const addr = activeAccount?.address?.trim();
    if (!addr) return;
    const ping = () => {
      void pulseIndexService.reportGameActivity({
        userAddress: addr,
        gameType: 'slot_machine',
        event: 'heartbeat'
      });
    };
    ping();
    const id = window.setInterval(ping, 15000);
    return () => window.clearInterval(id);
  }, [activeAccount?.address]);

  const gameEntries: HubGameEntry[] = [
    {
      id: 'limbo',
      posterTitle: 'LIMBO',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'instant',
      popularityRank: 1,
      maxMultiplierVal: 1_000_000,
      maxWinLabel: isId ? '1.000.000×' : '1,000,000×',
      coverSrc: limboCoverImg,
      coverAlt: 'Limbo Rocky Originals',
      fallbackGradient: 'from-[#ff9a1f] via-[#ff6a00] to-[#d9480f]',
      bottomScrimClass: 'from-[#9e3300]/95 via-[#d9480f]/60 to-transparent',
      icon: Rocket,
      onClick: onOpenLimbo
    },
    {
      id: 'plinko',
      posterTitle: 'PLINKO',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'instant',
      popularityRank: 2,
      maxMultiplierVal: 1_000,
      maxWinLabel: '1.000×',
      coverSrc: plinkoCoverImg,
      coverAlt: 'Plinko Rocky Originals',
      fallbackGradient: 'from-[#ffd43b] via-[#f59f00] to-[#e67700]',
      bottomScrimClass: 'from-[#a64b00]/95 via-[#d97706]/55 to-transparent',
      icon: CircleDot,
      onClick: onOpenPlinko
    },
    {
      id: 'keno',
      posterTitle: 'KENO',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'instant',
      popularityRank: 3,
      maxMultiplierVal: 1_000,
      maxWinLabel: '1.000×',
      coverSrc: kenoCoverImg,
      coverAlt: 'Keno Rocky Originals',
      fallbackGradient: 'from-[#12e66a] via-[#00b84d] to-[#007f34]',
      bottomScrimClass: 'from-[#005922]/95 via-[#008033]/55 to-transparent',
      icon: Grid3X3,
      onClick: onOpenKeno
    },
    {
      id: 'pulse',
      posterTitle: 'PULSE',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'multiplier',
      popularityRank: 4,
      maxMultiplierVal: 500,
      maxWinLabel: '500×',
      coverSrc: pulseCoverImg,
      coverAlt: 'Pulse Index Rocky Originals',
      fallbackGradient: 'from-[#2998ff] via-[#0d6efd] to-[#0041b8]',
      bottomScrimClass: 'from-[#00297a]/95 via-[#0044ba]/55 to-transparent',
      icon: TrendingUp,
      onClick: onOpenPulseGame
    },
    {
      id: 'chicken',
      posterTitle: 'CHICKEN',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'instant',
      popularityRank: 2,
      maxMultiplierVal: 123_450,
      maxWinLabel: isId ? '123.450×' : '123,450×',
      coverSrc: chickenCoverImg,
      coverAlt: 'Chicken Rocky Originals',
      fallbackGradient: 'from-[#10b981] via-[#059669] to-[#064e3b]',
      bottomScrimClass: 'from-[#042f21] via-[#064e3b]/95 via-60% to-transparent',
      icon: Footprints,
      onClick: onOpenChicken
    },
    {
      id: 'lerocky',
      posterTitle: 'LE ROCKY',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'multiplier',
      popularityRank: 1,
      maxMultiplierVal: 15_000,
      maxWinLabel: isId ? '15.000×' : '15,000×',
      coverSrc: leRockyPosterImg,
      coverAlt: 'Le Rocky 6x5 Cluster Fishing Slot',
      fallbackGradient: 'from-[#06b6d4] via-[#0d9488] to-[#064e3b]',
      bottomScrimClass: 'from-[#042f2e]/95 via-[#0f766e]/65 to-transparent',
      icon: Sparkles,
      onClick: onOpenLeRocky
    },
    {
      id: 'mahjong',
      posterTitle: 'MAHJONG',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'multiplier',
      popularityRank: 1,
      maxMultiplierVal: 10_000,
      maxWinLabel: isId ? '10.000×' : '10,000×',
      coverSrc: mahjongCoverImg,
      coverAlt: 'Mahjong Fortune 2 Rocky Originals',
      fallbackGradient: 'from-[#10b981] via-[#047857] to-[#022c22]',
      bottomScrimClass: 'from-[#022c22]/95 via-[#065f46]/65 to-transparent',
      icon: Sparkles,
      onClick: onOpenMahjong
    },
    {
      id: 'hilo',
      posterTitle: 'HILO',
      publisherLabel: 'ROCKY ORIGINALS',
      category: 'multiplier',
      popularityRank: 1,
      maxMultiplierVal: 1_000_000,
      maxWinLabel: isId ? 'Tanpa Batas' : 'Unlimited',
      coverSrc: hiloCoverImg,
      coverAlt: 'HiLo Rocky Originals',
      fallbackGradient: 'from-[#6d28d9] via-[#4f46e5] to-[#1e1b4b]',
      bottomScrimClass: 'from-[#1e1042]/95 via-[#3b1b8c]/60 to-transparent',
      icon: Layers,
      onClick: onOpenHiLo
    }
  ];

  const availableGames = useMemo(
    () => gameEntries.filter(g => typeof g.onClick === 'function'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isId, onOpenLeRocky, onOpenMahjong, onOpenPulseGame, onOpenKeno, onOpenPlinko, onOpenLimbo, onOpenChicken, onOpenHiLo]
  );

  const visibleGames = useMemo(() => {
    const filtered =
      categoryFilter === 'all'
        ? availableGames
        : availableGames.filter(g => g.category === categoryFilter);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'max_win') return b.maxMultiplierVal - a.maxMultiplierVal;
      if (sortBy === 'az') return a.posterTitle.localeCompare(b.posterTitle);
      return a.popularityRank - b.popularityRank;
    });
  }, [availableGames, categoryFilter, sortBy]);

  if (availableGames.length === 0) return null;

  const cycleFilter = () => {
    NativeBridge.hapticFeedback('light');
    setCategoryFilter(prev =>
      prev === 'all' ? 'instant' : prev === 'instant' ? 'multiplier' : 'all'
    );
  };

  const filterLabel =
    categoryFilter === 'all'
      ? isId
        ? 'Semua Game'
        : 'All Games'
      : categoryFilter === 'instant'
      ? isId
        ? 'Game Instan'
        : 'Instant Games'
      : isId
      ? 'Pengganda Tinggi'
      : 'Multipliers';

  return (
    <section className="space-y-3 pt-1" aria-label={isId ? 'Zona Game' : 'Games Hub'}>
      {/* Header & Stake-style Filter/Sort Controls Row */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h3 className="text-base font-bold text-white tracking-tight">
            {isId ? 'Zona Game' : 'Games Hub'}
          </h3>
          <span className="text-xs font-medium text-slate-400 tabular-nums whitespace-nowrap">
            Multi-Chain · IDR · USDT · EUR · Demo
          </span>
        </div>

        {!compact && (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={cycleFilter}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1e2d3b] hover:bg-[#263849] text-xs font-bold text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {filterLabel}
            </button>

            <div className="relative shrink-0">
              <select
                aria-label={isId ? 'Urutkan Game' : 'Sort Games'}
                value={sortBy}
                onChange={e => {
                  NativeBridge.hapticFeedback('light');
                  setSortBy(e.target.value as HubSortOption);
                }}
                className="min-h-[40px] pl-3.5 pr-8 py-2 rounded-xl bg-[#1e2d3b] hover:bg-[#263849] text-xs font-bold text-slate-100 appearance-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
              >
                <option value="popular" className="bg-[#16222d] text-white">
                  {isId ? 'Populer' : 'Popular'}
                </option>
                <option value="max_win" className="bg-[#16222d] text-white">
                  {isId ? 'Max Win' : 'Max Win'}
                </option>
                <option value="az" className="bg-[#16222d] text-white">
                  A–Z
                </option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-300 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {/* Uniform 3-Column Stake Originals Poster Grid */}
      <div className="grid grid-cols-3 gap-2.5">
        {visibleGames.map(game => {
          const Icon = game.icon;
          const isBroken = Boolean(failedImages[game.id]);

          return (
            <button
              key={game.id}
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                game.onClick?.();
              }}
              className="group flex flex-col items-stretch text-left focus-visible:outline-none cursor-pointer"
            >
              {/* 3:4 Vivid Poster Cover with Bold Condensed Bottom Typography */}
              <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden shadow-lg transform-gpu transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-[0.97] ring-1 ring-white/10 group-focus-visible:ring-2 group-focus-visible:ring-[#00f0ff]">
                <div
                  className={`absolute inset-0 bg-gradient-to-b ${game.fallbackGradient} flex items-center justify-center`}
                >
                  {isBroken ? (
                    <Icon className="w-10 h-10 text-white/90 -mt-6" />
                  ) : (
                    <img
                      src={game.coverSrc}
                      alt={game.coverAlt}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      onError={() => setFailedImages(prev => ({ ...prev, [game.id]: true }))}
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                    />
                  )}
                </div>

                {/* Color-matched lower scrim ensuring high-contrast white poster text */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 ${
                    game.id === 'chicken' ? 'h-[54%]' : 'h-[48%]'
                  } bg-gradient-to-t ${game.bottomScrimClass} pointer-events-none`}
                />

                {/* Bold Condensed Stake-Style Poster Title & Originals Subline */}
                <div className="relative z-10 h-full flex flex-col items-center justify-end px-1.5 pb-2.5 text-center">
                  <div className="font-poster-display text-[23px] xs:text-[26px] leading-[0.9] font-black uppercase tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] select-none">
                    {game.posterTitle}
                  </div>
                  <div className="mt-1 text-[8px] font-extrabold uppercase tracking-[0.14em] text-white/90 drop-shadow-sm whitespace-nowrap">
                    {game.publisherLabel}
                  </div>
                </div>
              </div>

              {/* Clean Single-Line Unboxed Caption Directly Under Card */}
              <div className="mt-1.5 px-0.5 flex items-center justify-between gap-1 text-[11px] leading-tight text-slate-300 tabular-nums">
                <span className="font-semibold text-white font-mono truncate">
                  {game.maxWinLabel}
                </span>
                <span className="text-slate-400 shrink-0">
                  {isId ? 'Main' : 'Play'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
