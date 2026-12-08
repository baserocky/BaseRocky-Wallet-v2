import React, { useMemo, useState } from 'react';
import { Check, Copy, ReceiptText, Share2, Star, X } from 'lucide-react';
import { NativeBridge } from '../services/nativeBridge';

export type GameReceiptKind =
  | 'chicken'
  | 'limbo'
  | 'plinko'
  | 'keno'
  | 'pulse'
  | 'slot';

export interface GameBetReceiptData {
  id: string;
  gameType: GameReceiptKind;
  gameTitle: string;
  playerName: string;
  timestamp: number;
  betAmount: number;
  multiplier: number;
  payoutAmount: number;
  currency: string;
  isWin: boolean;
  subtitle?: string;
  detailBadge?: string;
  extraMeta?: {
    label: string;
    value: string;
  }[];
  formatMoney?: (amount: number, currency: string) => string;
}

interface GameBetReceiptModalProps {
  receipt: GameBetReceiptData | null;
  isId: boolean;
  onClose: () => void;
}

/**
 * Derive a deterministic 12-digit segmented Stake-style Bet ID (e.g. 540.763.837.321)
 */
const formatDeterministicBetId = (rawId: string, timestamp: number): string => {
  const seedStr = `${rawId || ''}_${timestamp || 0}`;
  let h1 = 540763837;
  let h2 = 321459812;
  for (let i = 0; i < seedStr.length; i++) {
    const ch = seedStr.charCodeAt(i);
    h1 = (Math.imul(h1 ^ ch, 2654435761) >>> 0);
    h2 = (Math.imul(h2 + ch, 2246822519) >>> 0);
  }
  const twelve = `${String(h1).padStart(9, '0').slice(0, 6)}${String(h2).padStart(9, '0').slice(0, 6)}`;
  return `${twelve.slice(0, 3)}.${twelve.slice(3, 6)}.${twelve.slice(6, 9)}.${twelve.slice(9, 12)}`;
};

const formatMultiplierComma = (mult: number): string => {
  const safe = Number.isFinite(mult) && mult >= 0 ? mult : 0;
  return `${safe.toFixed(2).replace('.', ',')}×`;
};

const defaultMoneyFormat = (amount: number, currency: string): string => {
  const cur = (currency || 'USD').toUpperCase();
  const val = Number.isFinite(amount) ? amount : 0;
  if (cur === 'IDR') {
    return `Rp${Math.round(val).toLocaleString('id-ID')}`;
  }
  if (cur === 'EUR') {
    return `€${val.toFixed(2)}`;
  }
  if (cur === 'USDT' || cur === 'USD' || cur === 'DEMO') {
    return `$${val.toFixed(2)}`;
  }
  return `${val.toFixed(4)} ${cur}`;
};

const CurrencyMiniBadge: React.FC<{ currency: string }> = ({ currency }) => {
  const cur = (currency || 'USD').toUpperCase();
  if (cur === 'USDT') {
    return (
      <span className="w-5 h-5 rounded-full bg-[#26a17b] text-white text-[11px] font-black inline-flex items-center justify-center shrink-0 shadow-sm">
        ₮
      </span>
    );
  }
  if (cur === 'IDR') {
    return (
      <span className="w-5 h-5 rounded-full bg-[#00b894] text-white text-[9px] font-black inline-flex items-center justify-center shrink-0 shadow-sm">
        Rp
      </span>
    );
  }
  if (cur === 'EUR') {
    return (
      <span className="w-5 h-5 rounded-full bg-[#3b82f6] text-white text-[11px] font-black inline-flex items-center justify-center shrink-0 shadow-sm">
        €
      </span>
    );
  }
  if (cur === 'ETH') {
    return (
      <span className="w-5 h-5 rounded-full bg-[#627eea] text-white text-[10px] font-black inline-flex items-center justify-center shrink-0 shadow-sm">
        Ξ
      </span>
    );
  }
  if (cur === 'BTC') {
    return (
      <span className="w-5 h-5 rounded-full bg-[#f7931a] text-white text-[10px] font-black inline-flex items-center justify-center shrink-0 shadow-sm">
        ₿
      </span>
    );
  }
  return (
    <span className="w-5 h-5 rounded-full bg-[#0ea5e9] text-white text-[11px] font-black inline-flex items-center justify-center shrink-0 shadow-sm">
      $
    </span>
  );
};

/**
 * Cute Stake-inspired Chicken SVG for Bet Receipt outcome stage
 */
const ChickenOutcomeArt: React.FC<{ isWin: boolean }> = ({ isWin }) => {
  if (!isWin) {
    // Tumbled / knocked-out upside-down white chicken matching Stake crash card
    return (
      <svg
        viewBox="0 0 120 90"
        className="w-28 h-20 mx-auto drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
        aria-hidden="true"
      >
        {/* Little orange legs sticking up */}
        <path
          d="M36 33 L26 20 M26 20 L21 23 M26 20 L27 14"
          stroke="#f97316"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M83 29 L92 16 M92 16 L87 12 M92 16 L97 19"
          stroke="#f97316"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />

        {/* Fluffy upside-down body */}
        <path
          d="M27 52 C24 38, 35 28, 49 30 C56 26, 68 27, 76 34 C91 37, 98 50, 91 63 C85 73, 70 76, 56 75 C40 77, 29 66, 27 52 Z"
          fill="#ffffff"
        />
        {/* Tail puff */}
        <circle cx="31" cy="40" r="7" fill="#ffffff" />
        <circle cx="39" cy="33" r="6" fill="#ffffff" />
        {/* Wing */}
        <ellipse cx="52" cy="52" rx="13" ry="9" transform="rotate(-18 52 52)" fill="#f1f5f9" />
        {/* Red comb */}
        <path
          d="M57 52 C53 47, 58 43, 62 46 C64 42, 70 43, 70 48 C74 47, 76 52, 71 55 Z"
          fill="#ef4444"
        />
        {/* Beak */}
        <polygon points="88,63 95,67 86,70" fill="#facc15" />
        {/* Wattle */}
        <circle cx="85" cy="72" r="3" fill="#ef4444" />
        {/* Dazed X/closed eye */}
        <circle cx="81" cy="61" r="2.2" fill="#0f172a" />
      </svg>
    );
  }

  // Happy triumphant upright chicken on Win
  return (
    <svg
      viewBox="0 0 120 94"
      className="w-28 h-22 mx-auto drop-shadow-[0_6px_14px_rgba(0,231,1,0.22)]"
      aria-hidden="true"
    >
      {/* Golden crown */}
      <polygon
        points="46,16 51,6 59,13 67,6 72,16"
        fill="#facc15"
        stroke="#eab308"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Red comb */}
      <path
        d="M52 24 C50 18, 56 16, 59 20 C62 15, 68 17, 67 23 Z"
        fill="#ef4444"
      />
      {/* Legs */}
      <path
        d="M52 72 L52 84 M52 84 L46 86 M52 84 L57 86"
        stroke="#f97316"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M68 72 L68 84 M68 84 L63 86 M68 84 L74 86"
        stroke="#f97316"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Body */}
      <ellipse cx="59" cy="51" rx="23" ry="22" fill="#ffffff" />
      <circle cx="59" cy="31" r="14" fill="#ffffff" />
      {/* Tail feathers */}
      <circle cx="34" cy="48" r="7" fill="#ffffff" />
      <circle cx="37" cy="41" r="6" fill="#ffffff" />
      {/* Wing */}
      <ellipse cx="52" cy="53" rx="11" ry="8" transform="rotate(-12 52 53)" fill="#e2e8f0" />
      {/* Beak */}
      <polygon points="71,29 81,33 71,37" fill="#facc15" />
      {/* Wattle */}
      <circle cx="71" cy="39" r="3" fill="#ef4444" />
      {/* Eye */}
      <circle cx="65" cy="29" r="2.5" fill="#0f172a" />
      <circle cx="65.8" cy="28.2" r="0.9" fill="#ffffff" />
    </svg>
  );
};

export const GameBetReceiptModal: React.FC<GameBetReceiptModalProps> = ({
  receipt,
  isId,
  onClose
}) => {
  const [copiedId, setCopiedId] = useState(false);

  const formattedBetId = useMemo(
    () => (receipt ? formatDeterministicBetId(receipt.id, receipt.timestamp) : ''),
    [receipt]
  );

  if (!receipt) return null;

  const formatFn = receipt.formatMoney || defaultMoneyFormat;
  const formattedBet = formatFn(receipt.betAmount, receipt.currency);
  const formattedPayout = formatFn(receipt.isWin ? receipt.payoutAmount : 0, receipt.currency);
  const displayMultiplier = receipt.isWin ? receipt.multiplier : 0;

  const dateObj = new Date(receipt.timestamp || Date.now());
  const dateStr = isId
    ? `${dateObj.getDate()}/${dateObj.getMonth() + 1}/${dateObj.getFullYear()}`
    : `${dateObj.getMonth() + 1}/${dateObj.getDate()}/${dateObj.getFullYear()}`;
  const hh = String(dateObj.getHours()).padStart(2, '0');
  const mm = String(dateObj.getMinutes()).padStart(2, '0');
  const timeStr = `${hh}.${mm}`;

  const handleCopyId = () => {
    NativeBridge.copyToClipboard(formattedBetId);
    NativeBridge.hapticFeedback('success');
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleShare = async () => {
    NativeBridge.hapticFeedback('light');
    const summary = `${receipt.gameTitle} • ID ${formattedBetId}\n${
      isId ? 'Taruhan' : 'Bet'
    }: ${formattedBet} | ${
      isId ? 'Pengganda' : 'Multiplier'
    }: ${formatMultiplierComma(displayMultiplier)} | ${
      isId ? 'Pembayaran' : 'Payout'
    }: ${formattedPayout}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${receipt.gameTitle} #${formattedBetId}`,
          text: summary
        });
        return;
      } catch {
        // Fallback to clipboard copy if share cancelled
      }
    }
    NativeBridge.copyToClipboard(summary);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-[380px] rounded-2xl bg-[#1a2c38] border border-[#284050] shadow-2xl overflow-hidden text-white animate-slide-down"
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <ReceiptText className="w-4 h-4 text-slate-400" />
            <span>{isId ? 'Taruhan' : 'Bet'}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-white hover:bg-white/5 inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 pb-6 space-y-4">
          {/* Game Name, Placed By, Timestamp, Bet ID */}
          <div className="text-center space-y-1.5 pt-1">
            <h3 className="text-base font-extrabold text-white tracking-tight">
              {receipt.gameTitle}
            </h3>

            <div className="flex items-center justify-center gap-1.5 text-[13px] text-slate-300">
              <span>{isId ? 'Ditempatkan oleh' : 'Placed by'}</span>
              <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-bold text-white truncate max-w-[160px]">
                {receipt.playerName || 'Player'}
              </span>
            </div>

            <div className="text-[12px] text-slate-300 tabular-nums">
              {dateStr} {isId ? 'pada' : 'at'} {timeStr}
            </div>

            <div className="flex items-center justify-center gap-2 pt-0.5 text-[13px] text-slate-300 tabular-nums">
              <span>
                {isId ? 'ID Taruhan:' : 'Bet ID:'}{' '}
                <span className="font-semibold text-white">{formattedBetId}</span>
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label={isId ? 'Salin ID Taruhan' : 'Copy Bet ID'}
                className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-[#00e701]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label={isId ? 'Bagikan Taruhan' : 'Share Bet'}
                className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Branded Script Divider */}
          <div className="flex items-center gap-3 py-0.5">
            <div className="flex-1 h-px bg-[#2b4252]" />
            <span
              className="text-xl font-black italic tracking-tight text-white select-none"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Rocky
            </span>
            <div className="flex-1 h-px bg-[#2b4252]" />
          </div>

          {/* Summary Box: Taruhan / Pengganda / Pembayaran */}
          <div className="rounded-xl bg-[#0f212e] border border-[#223947] px-4 py-4 space-y-3.5 text-center">
            <div className="space-y-1">
              <div className="text-[12px] font-medium text-slate-400">
                {isId ? 'Taruhan' : 'Bet'}
              </div>
              <div className="inline-flex items-center justify-center gap-1.5 text-[15px] font-bold text-white tabular-nums">
                <span>{formattedBet}</span>
                <CurrencyMiniBadge currency={receipt.currency} />
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[12px] font-medium text-slate-400">
                {isId ? 'Pengganda' : 'Multiplier'}
              </div>
              <div className="text-[15px] font-bold text-white tabular-nums">
                {formatMultiplierComma(displayMultiplier)}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[12px] font-medium text-slate-400">
                {isId ? 'Pembayaran' : 'Payout'}
              </div>
              <div className="inline-flex items-center justify-center gap-1.5 text-[15px] font-bold tabular-nums">
                <span className={receipt.isWin ? 'text-[#00e701]' : 'text-slate-200'}>
                  {formattedPayout}
                </span>
                <CurrencyMiniBadge currency={receipt.currency} />
              </div>
            </div>
          </div>

          {/* Bottom Visual Outcome Stage */}
          <div className="pt-2 flex flex-col items-center justify-center space-y-3">
            {receipt.gameType === 'chicken' ? (
              <ChickenOutcomeArt isWin={receipt.isWin} />
            ) : (
              <div className="w-full flex flex-col items-center gap-2 py-1">
                {receipt.subtitle && (
                  <div className="text-xs font-semibold text-slate-300 text-center">
                    {receipt.subtitle}
                  </div>
                )}
                {receipt.extraMeta && receipt.extraMeta.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {receipt.extraMeta.map(m => (
                      <span
                        key={m.label}
                        className="px-2.5 py-1 rounded-lg bg-[#0f212e] border border-[#223947] text-[11px] font-mono text-slate-300"
                      >
                        <span className="text-slate-500 mr-1">{m.label}:</span>
                        <span className="text-white font-bold">{m.value}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Vibrant Multiplier Pill Badge */}
            <div
              className={`px-5 py-1.5 rounded-lg text-sm font-black tabular-nums shadow-md ${
                receipt.isWin
                  ? 'bg-[#00e701] text-[#052008]'
                  : 'bg-[#e9113c] text-white'
              }`}
            >
              {formatMultiplierComma(displayMultiplier)}
            </div>

            {receipt.gameType === 'chicken' && receipt.subtitle && (
              <div className="text-[11px] text-slate-400 font-medium text-center">
                {receipt.subtitle}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
