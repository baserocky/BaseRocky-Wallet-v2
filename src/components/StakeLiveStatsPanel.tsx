import React from 'react';
import { RotateCcw, BarChart3 } from 'lucide-react';
import { CurrencyBadgeIcon } from './GameCurrencySelector';
import { GameBetCurrency, formatGameMoneyWithUnit } from '../services/gameWalletBridge';

interface StakeLiveStatsPanelProps {
  isId: boolean;
  currency: GameBetCurrency;
  profitAmount: number; // In active display currency OR IDR
  totalWageredAmount: number;
  wins: number;
  losses: number;
  bestMultiplier?: number;
  bestMultiplierLabel?: string;
  onResetStats?: () => void;
  compact?: boolean;
  showHeader?: boolean;
}

export const StakeLiveStatsPanel: React.FC<StakeLiveStatsPanelProps> = ({
  isId,
  currency,
  profitAmount,
  totalWageredAmount,
  wins,
  losses,
  bestMultiplier,
  bestMultiplierLabel,
  onResetStats,
  compact = false,
  showHeader = true
}) => {
  const totalGames = wins + losses;
  const winRate = totalGames > 0 ? ((wins / totalGames) * 100).toFixed(1) : '0.0';
  const isProfitPositive = profitAmount >= 0;

  const formatStatMoney = (val: number, showSign = false) => {
    const abs = Math.abs(val);
    const formatted = formatGameMoneyWithUnit(abs, currency);
    if (!showSign) return formatted;
    if (val > 0) return `+${formatted}`;
    if (val < 0) return `-${formatted}`;
    return formatted;
  };

  return (
    <div
      className={`bg-[#0f212e] border border-[#1d3444] rounded-2xl ${
        compact ? 'px-3.5 py-3' : 'p-4'
      } space-y-2.5`}
    >
      {showHeader && (
        <div className="flex items-center justify-between pb-2 border-b border-[#1d3444]">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
            <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
            <span>{isId ? 'Statistik Langsung' : 'Live Stats'}</span>
          </div>
          {onResetStats && (
            <button
              type="button"
              onClick={onResetStats}
              title={isId ? 'Reset Statistik Sesi' : 'Reset Session Stats'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2f3e] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* 2-Column Stake Live Stats Matrix matching Screenshot 1 */}
      <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 text-xs">
        {/* Left Column: Profit & Total Taruhan (Wagered) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400 font-semibold">{isId ? 'Profit' : 'Profit'}</span>
            <span
              className={`font-mono tabular-nums font-extrabold inline-flex items-center gap-1.5 truncate ${
                profitAmount > 0
                  ? 'text-[#00e701]'
                  : profitAmount < 0
                  ? 'text-rose-400'
                  : 'text-[#00e701]'
              }`}
            >
              <span>{formatStatMoney(profitAmount, isProfitPositive && profitAmount !== 0 ? true : profitAmount < 0)}</span>
              <CurrencyBadgeIcon code={currency} size={14} />
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400 font-semibold leading-tight">
              {isId ? 'Total Taruhan' : 'Wagered'}
            </span>
            <span className="font-mono tabular-nums font-extrabold text-white inline-flex items-center gap-1.5 truncate">
              <span>{formatStatMoney(totalWageredAmount, false)}</span>
              <CurrencyBadgeIcon code={currency} size={14} />
            </span>
          </div>
        </div>

        {/* Right Column: Menang & Kalah */}
        <div className="space-y-2.5 pl-1 border-l border-[#1c3242]">
          <div className="flex items-center justify-between gap-2 pl-2">
            <span className="text-slate-400 font-semibold">{isId ? 'Menang' : 'Wins'}</span>
            <span className="font-mono tabular-nums font-extrabold text-[#00e701]">
              {wins}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pl-2">
            <span className="text-slate-400 font-semibold">{isId ? 'Kalah' : 'Losses'}</span>
            <span className="font-mono tabular-nums font-extrabold text-rose-400">
              {losses}
            </span>
          </div>
        </div>
      </div>

      {/* Extra Sub-metrics row when expanded */}
      {!compact && (
        <div className="pt-2 border-t border-[#1c3242] flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
          <span>
            {isId ? 'Rasio Menang' : 'Win Rate'}: <strong className="text-slate-200">{winRate}%</strong>
          </span>
          {bestMultiplier !== undefined && (
            <span>
              {bestMultiplierLabel || (isId ? 'Pengali Terbaik' : 'Best')}:{' '}
              <strong className="text-amber-300">
                {bestMultiplier > 0 ? `${bestMultiplier >= 100 ? bestMultiplier.toFixed(1) : bestMultiplier.toFixed(2)}×` : '0.00×'}
              </strong>
            </span>
          )}
        </div>
      )}
    </div>
  );
};
