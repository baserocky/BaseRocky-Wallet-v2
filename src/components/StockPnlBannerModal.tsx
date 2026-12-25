import React, { useState } from 'react';
import { X, Share2, Copy, Check, TrendingUp, TrendingDown } from 'lucide-react';
import { FuturesPosition } from '../types';
import profitDogBanner from '../assets/images/stock_profit_dog_banner_1798205605927.jpg';
import lossDogBanner from '../assets/images/stock_loss_dog_banner_1798205605757.jpg';

interface StockPnlBannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  position: FuturesPosition | null;
  stockName?: string;
  rateIdr: number;
  isIdxStock?: boolean;
  isId?: boolean;
  isPreview?: boolean;
}

export const StockPnlBannerModal: React.FC<StockPnlBannerModalProps> = ({
  isOpen,
  onClose,
  position,
  stockName,
  rateIdr,
  isIdxStock = false,
  isId = true,
  isPreview = false
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !position) return null;

  const isLiquidated = position.status === 'liquidated';
  const rawPnlUsd = Number(
    position.status === 'open'
      ? position.pnlUsd
      : (position.realizedPnlUsd ?? position.pnlUsd ?? 0)
  );
  const safeMarginUsd = Number(position.marginUsd) > 0 ? Number(position.marginUsd) : 1;
  const roiPct = Number.isFinite(position.pnlPercent) && position.pnlPercent !== 0
    ? Number(position.pnlPercent)
    : (rawPnlUsd / safeMarginUsd) * 100;
  const isProfit = !isLiquidated && rawPnlUsd >= 0;

  const isPosIdr = position.fundingMode === 'IDR' || (position.collateralTokenSymbol || '').toUpperCase() === 'IDR';
  const safeRate = rateIdr > 1000 ? rateIdr : 16350;
  const pnlIdr = Math.round(rawPnlUsd * safeRate);
  const marginIdr = position.openMarginIdr || Math.round(safeMarginUsd * safeRate);

  const fmtPrice = (p?: number) => {
    const val = Number(p || 0);
    if (!Number.isFinite(val) || val <= 0) return '—';
    if (isIdxStock) return `Rp ${Math.round(val * safeRate).toLocaleString('id-ID')}`;
    return `$${val < 1 ? val.toFixed(5) : val.toFixed(2)}`;
  };

  const exitPrice = position.status === 'open' ? position.markPrice : (position.closePrice || position.markPrice);
  const bannerImg = isProfit ? profitDogBanner : lossDogBanner;
  const displayPnl = isPosIdr
    ? `${pnlIdr >= 0 ? '+' : '-'}Rp ${Math.abs(pnlIdr).toLocaleString('id-ID')}`
    : `${rawPnlUsd >= 0 ? '+' : '-'}$${Math.abs(rawPnlUsd).toFixed(2)}`;
  const displayRoi = `${roiPct >= 0 ? '+' : ''}${roiPct.toFixed(2)}%`;

  const statusHeadline = isLiquidated
    ? (isId ? 'TERLIKUIDASI' : 'LIQUIDATED')
    : isPreview
    ? (isProfit ? (isId ? 'SEDANG PROFIT!' : 'IN PROFIT!') : (isId ? 'POSISI BERJALAN' : 'OPEN POSITION'))
    : isProfit
    ? (isId ? 'PROFIT DIAMANKAN!' : 'PROFIT SECURED!')
    : (isId ? 'HARGA TURUN / RUGI' : 'TRADE CLOSED');

  const summaryText = [
    `BaseRocky Stocks • ${position.baseSymbol} (${position.side.toUpperCase()} ${position.leverage}x)`,
    `${statusHeadline}: ${displayPnl} (${displayRoi})`,
    `Entry: ${fmtPrice(position.entryPrice)} → ${position.status === 'open' ? 'Mark' : 'Exit'}: ${fmtPrice(exitPrice)}`,
    `Margin: ${isPosIdr ? `Rp ${marginIdr.toLocaleString('id-ID')}` : `$${safeMarginUsd.toFixed(2)}`}`
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${position.baseSymbol} ${displayRoi} • BaseRocky`,
          text: summaryText
        });
        return;
      }
    } catch {}
    await handleCopy();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-3xl overflow-hidden border shadow-2xl ${
          isProfit
            ? 'border-[#00d182]/45 shadow-[#00d182]/20 bg-[#07110e]'
            : 'border-[#ff3b69]/45 shadow-[#ff3b69]/20 bg-[#14080c]'
        }`}
        onClick={e => e.stopPropagation()}
      >
        {/* Top Hero Artwork Banner with Dog Mascot + Rising/Falling Chart */}
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          <img
            src={bannerImg}
            alt={isProfit ? 'Profit Mascot Banner' : 'Loss Mascot Banner'}
            className="absolute inset-0 w-full h-full object-cover object-right select-none"
          />
          {/* Subtle readability gradient on left side */}
          <div
            className={`absolute inset-0 ${
              isProfit
                ? 'bg-gradient-to-r from-[#040c0a]/95 via-[#040c0a]/65 to-transparent'
                : 'bg-gradient-to-r from-[#12060a]/95 via-[#12060a]/65 to-transparent'
            }`}
          />

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white/80 hover:text-white border border-white/15 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Left Crisp Live Overlay Copy */}
          <div className="relative z-10 h-full flex flex-col justify-between p-4 pr-28">
            {/* Brand + Status Pill */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                  isProfit
                    ? 'bg-[#00d182]/20 text-[#00f09a] border-[#00d182]/40'
                    : 'bg-[#ff3b69]/20 text-[#ff6d91] border-[#ff3b69]/40'
                }`}
              >
                {isProfit ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                <span>{statusHeadline}</span>
              </span>
            </div>

            {/* Symbol & Big ROI / PnL */}
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black text-white tracking-tight">{position.baseSymbol}</span>
                <span
                  className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                    position.side === 'long'
                      ? 'bg-[#00d182]/25 text-[#00f09a]'
                      : 'bg-[#ff3b69]/25 text-[#ff6d91]'
                  }`}
                >
                  {position.side} {position.leverage}x
                </span>
              </div>
              {stockName && (
                <div className="text-[10px] text-slate-300/85 truncate">{stockName}</div>
              )}

              <div
                className={`text-2xl font-black font-mono tabular-nums tracking-tight leading-none pt-1 ${
                  isProfit ? 'text-[#00f09a] drop-shadow-[0_0_12px_rgba(0,209,130,0.45)]' : 'text-[#ff5780] drop-shadow-[0_0_12px_rgba(255,59,105,0.45)]'
                }`}
              >
                {displayRoi}
              </div>
              <div
                className={`text-xs font-extrabold font-mono tabular-nums ${
                  isProfit ? 'text-emerald-200' : 'text-rose-200'
                }`}
              >
                {displayPnl}
              </div>
            </div>

            {/* Subtle BaseRocky Tag */}
            <div className="text-[9px] font-mono text-white/55 tracking-wide">
              BaseRocky • {isPosIdr ? 'IDR Perps' : 'All Network Perps'}
            </div>
          </div>
        </div>

        {/* Crisp Stats Footer */}
        <div className="p-4 space-y-3 border-t border-white/10">
          <div className="grid grid-cols-3 gap-2 bg-black/35 rounded-2xl p-2.5 border border-white/10 text-[10px] font-mono tabular-nums">
            <div className="min-w-0">
              <div className="text-slate-400 text-[9px]">{isId ? 'Harga Masuk' : 'Entry'}</div>
              <div className="text-white font-bold truncate">{fmtPrice(position.entryPrice)}</div>
            </div>
            <div className="min-w-0 text-center">
              <div className="text-slate-400 text-[9px]">
                {position.status === 'open' ? 'Mark Live' : (isId ? 'Harga Tutup' : 'Exit')}
              </div>
              <div className={`font-bold truncate ${isProfit ? 'text-[#00f09a]' : 'text-[#ff6d91]'}`}>
                {fmtPrice(exitPrice)}
              </div>
            </div>
            <div className="min-w-0 text-right">
              <div className="text-slate-400 text-[9px]">Margin</div>
              <div className="text-slate-200 font-bold truncate">
                {isPosIdr ? `Rp ${marginIdr.toLocaleString('id-ID')}` : `$${safeMarginUsd.toFixed(2)}`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isId ? 'Disalin!' : 'Copied!') : (isId ? 'Salin' : 'Copy')}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                isProfit
                  ? 'bg-[#00d182] hover:bg-[#00bc74] text-black'
                  : 'bg-[#ff3b69] hover:bg-[#e82c5b] text-white'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{isId ? 'Bagikan Banner' : 'Share Banner'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            {isId ? 'Tutup' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
