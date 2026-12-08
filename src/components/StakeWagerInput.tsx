import React from 'react';
import { CurrencyBadgeIcon } from './GameCurrencySelector';
import {
  GameBetCurrency,
  formatBetEquivalentPreview,
  getGameCurrencyMeta
} from '../services/gameWalletBridge';

interface StakeWagerInputProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  currency: GameBetCurrency;
  idrPerUsd: number;
  disabled?: boolean;
  onHalf: () => void;
  onDouble: () => void;
  rightSubLabel?: string;
}

export const StakeWagerInput: React.FC<StakeWagerInputProps> = ({
  label,
  value,
  onChange,
  currency,
  idrPerUsd,
  disabled = false,
  onHalf,
  onDouble,
  rightSubLabel
}) => {
  const meta = getGameCurrencyMeta(currency);
  const parsedBet = Math.max(0, parseFloat(value) || 0);
  const equivalentText =
    rightSubLabel ?? formatBetEquivalentPreview(parsedBet, currency, idrPerUsd);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-slate-300">{label}</span>
        <span className="font-mono tabular-nums text-slate-400 truncate">
          {equivalentText}
        </span>
      </div>

      <div className="flex items-center bg-[#0f212e] border border-[#2a4254] focus-within:border-[#3b6685] rounded-xl overflow-hidden transition-colors">
        <div className="flex items-center gap-2 flex-1 min-w-0 px-3 py-2.5">
          <span className="text-xs font-extrabold text-slate-400 shrink-0">
            {meta.symbol}
          </span>
          <input
            type="number"
            inputMode="decimal"
            disabled={disabled}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder="0.00"
            className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0 disabled:opacity-60"
          />
          <CurrencyBadgeIcon code={currency} size={20} />
        </div>

        <div className="flex items-stretch border-l border-[#2a4254] bg-[#213743] shrink-0">
          <button
            type="button"
            disabled={disabled}
            onClick={onHalf}
            className="px-3.5 min-h-[44px] text-xs font-extrabold text-slate-100 hover:bg-[#2c4858] transition-colors cursor-pointer disabled:opacity-50"
          >
            ½
          </button>
          <div className="w-px bg-[#0f212e]" />
          <button
            type="button"
            disabled={disabled}
            onClick={onDouble}
            className="px-3.5 min-h-[44px] text-xs font-extrabold text-slate-100 hover:bg-[#2c4858] transition-colors cursor-pointer disabled:opacity-50"
          >
            2×
          </button>
        </div>
      </div>
    </div>
  );
};
