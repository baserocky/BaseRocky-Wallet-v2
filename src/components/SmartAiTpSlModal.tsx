import React, { useState, useMemo } from 'react';
import {
  X,
  Sparkles,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Lock,
  ArrowRight,
  Sliders,
  DollarSign,
  Percent
} from 'lucide-react';
import { FuturesPosition } from '../types';
import confetti from 'canvas-confetti';

interface SmartAiTpSlModalProps {
  isOpen: boolean;
  onClose: () => void;
  position: FuturesPosition | null;
  currentPrice: number;
  formatCryptoPrice: (p: number) => string;
  onSave: (positionId: string, tpPrice?: number, slPrice?: number, isTrailing?: boolean) => Promise<void>;
  onRemove: (positionId: string) => Promise<void>;
  isId?: boolean;
}

export const SmartAiTpSlModal: React.FC<SmartAiTpSlModalProps> = ({
  isOpen,
  onClose,
  position,
  currentPrice,
  formatCryptoPrice,
  onSave,
  onRemove,
  isId = true
}) => {
  if (!isOpen || !position) return null;

  const {
    id: posId,
    symbol,
    baseSymbol,
    side,
    leverage,
    marginUsd,
    notionalSizeUsd,
    contractQuantity,
    entryPrice,
    markPrice,
    liquidationPrice,
    pnlUsd,
    pnlPercent,
    isDemo,
    takeProfitPrice: currentTp,
    stopLossPrice: currentSl
  } = position;

  const isLong = side === 'long';
  const effectiveMark = currentPrice > 0 ? currentPrice : markPrice;
  const isCurrentlyInProfit = pnlUsd > 0;

  // Active AI Preset selection
  const [selectedPreset, setSelectedPreset] = useState<'safe' | 'balanced' | 'aggressive' | 'lockin' | 'custom'>(() => {
    if (isCurrentlyInProfit && pnlPercent >= 30) return 'lockin';
    return 'balanced';
  });

  const [tpInput, setTpInput] = useState<string>(() => {
    return currentTp ? String(currentTp) : '';
  });

  const [slInput, setSlInput] = useState<string>(() => {
    return currentSl ? String(currentSl) : '';
  });

  const [isTrailingStop, setIsTrailingStop] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Helper to compute target price from target ROE % (leveraged PnL percent)
  // PnL% = ((targetPrice - entryPrice) / entryPrice) * leverage * 100  (for LONG)
  // targetPrice = entryPrice * (1 + (roePercent / (leverage * 100)))
  const calculatePriceFromRoe = (roePercent: number): number => {
    if (entryPrice <= 0 || leverage <= 0) return 0;
    const priceChangeRatio = roePercent / (leverage * 100);
    const target = isLong
      ? entryPrice * (1 + priceChangeRatio)
      : entryPrice * (1 - priceChangeRatio);
    return Math.max(0, target);
  };

  // Helper to compute ROE % from price
  const calculateRoeFromPrice = (targetPrice: number): number => {
    if (entryPrice <= 0 || leverage <= 0 || targetPrice <= 0) return 0;
    const priceDiff = isLong ? (targetPrice - entryPrice) : (entryPrice - targetPrice);
    return (priceDiff / entryPrice) * leverage * 100;
  };

  // Preset definitions
  const applyPreset = (preset: 'safe' | 'balanced' | 'aggressive' | 'lockin') => {
    setSelectedPreset(preset);
    let targetTpRoe = 50;
    let targetSlRoe = -15;

    if (preset === 'safe') {
      targetTpRoe = 25;
      targetSlRoe = -12.5;
    } else if (preset === 'balanced') {
      targetTpRoe = 50;
      targetSlRoe = -16.5;
    } else if (preset === 'aggressive') {
      targetTpRoe = 100;
      targetSlRoe = -20;
    } else if (preset === 'lockin') {
      // Lock in profit: if already up +50%, set SL at +20% ROE!
      const currentRoe = Math.max(10, pnlPercent);
      targetTpRoe = currentRoe + 60;
      targetSlRoe = Math.max(5, Math.floor(currentRoe * 0.45)); // Guaranteed locked profit!
      setIsTrailingStop(true);
    }

    const tpVal = calculatePriceFromRoe(targetTpRoe);
    const slVal = calculatePriceFromRoe(targetSlRoe);

    setTpInput(tpVal > 0 ? (tpVal >= 1 ? tpVal.toFixed(4) : tpVal.toPrecision(6)) : '');
    setSlInput(slVal > 0 ? (slVal >= 1 ? slVal.toFixed(4) : slVal.toPrecision(6)) : '');
  };

  // Preset initialization on first open if empty
  React.useEffect(() => {
    if (!currentTp && !currentSl) {
      applyPreset(isCurrentlyInProfit && pnlPercent >= 30 ? 'lockin' : 'balanced');
    }
  }, []);

  // Quick percent click for Take Profit
  const handleQuickTpRoe = (roePct: number) => {
    setSelectedPreset('custom');
    const p = calculatePriceFromRoe(roePct);
    setTpInput(p >= 1 ? p.toFixed(4) : p.toPrecision(6));
  };

  // Quick percent click for Stop Loss
  const handleQuickSlRoe = (roePct: number) => {
    setSelectedPreset('custom');
    const p = calculatePriceFromRoe(roePct);
    setSlInput(p >= 1 ? p.toFixed(4) : p.toPrecision(6));
  };

  // Live simulation values based on user inputs
  const parsedTp = parseFloat(tpInput) || 0;
  const parsedSl = parseFloat(slInput) || 0;

  const estimatedTpRoe = parsedTp > 0 ? calculateRoeFromPrice(parsedTp) : 0;
  const estimatedTpGainUsd = (marginUsd * estimatedTpRoe) / 100;

  const estimatedSlRoe = parsedSl > 0 ? calculateRoeFromPrice(parsedSl) : 0;
  const estimatedSlLossUsd = (marginUsd * estimatedSlRoe) / 100;

  // Save handler
  const handleSave = async () => {
    setIsSubmitting(true);
    try {
      await onSave(posId, parsedTp > 0 ? parsedTp : undefined, parsedSl > 0 ? parsedSl : undefined, isTrailingStop);
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
      onClose();
    } catch {
      // Handled in parent
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async () => {
    setIsSubmitting(true);
    try {
      await onRemove(posId);
      onClose();
    } catch {
      // Handled in parent
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full sm:max-w-lg bg-[#12161f] border border-neutral-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-neutral-800/90 flex items-center justify-between bg-gradient-to-r from-purple-900/20 via-neutral-900/60 to-[#00f0ff]/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-500 to-[#00f0ff] p-0.5 flex items-center justify-center shadow-lg shadow-purple-500/20">
              <div className="w-full h-full bg-[#0c0e12] rounded-[10px] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#00f0ff] animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                  Smart AI Take Profit & Stop Loss
                </h3>
                <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-mono text-[10px] font-bold border border-purple-500/30">
                  AI v3.5
                </span>
              </div>
              <p className="text-[11px] text-neutral-400">
                {isId ? 'Optimalisasi keuntungan otomatis & proteksi modal trading' : 'Auto profit optimization & capital protection'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-800/60 hover:bg-neutral-800 text-neutral-400 hover:text-white flex items-center justify-center transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto font-sans text-xs">
          
          {/* Position Info Card */}
          <div className="bg-[#0b0e14] border border-neutral-800/90 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 text-[10px] font-black rounded-lg ${
                  isLong ? 'bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/30' : 'bg-[#fa3481]/20 text-[#fa3481] border border-[#fa3481]/30'
                }`}>
                  {side.toUpperCase()} {leverage}x
                </span>
                <span className="font-extrabold text-white text-sm">{symbol}</span>
                <span className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border ${
                  isDemo ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}>
                  {isDemo ? 'DEMO' : 'REAL'}
                </span>
              </div>

              <div className={`font-mono font-black text-xs sm:text-sm ${pnlUsd >= 0 ? 'text-[#00e5ff]' : 'text-[#fa3481]'}`}>
                {pnlUsd >= 0 ? '+' : ''}${pnlUsd.toFixed(2)} ({pnlPercent >= 0 ? '+' : ''}{pnlPercent}%)
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-[10px] bg-[#141820] p-2.5 rounded-xl border border-neutral-800/60">
              <div>
                <span className="text-neutral-500 block">{isId ? 'Harga Entry' : 'Entry Price'}</span>
                <span className="text-white font-bold">${formatCryptoPrice(entryPrice)}</span>
              </div>
              <div>
                <span className="text-neutral-500 block">{isId ? 'Harga Mark' : 'Mark Price'}</span>
                <span className="text-[#00e5ff] font-bold">${formatCryptoPrice(effectiveMark)}</span>
              </div>
              <div>
                <span className="text-neutral-500 block">{isId ? 'Harga Likuidasi' : 'Liq Price'}</span>
                <span className="text-[#fa3481] font-bold">${formatCryptoPrice(liquidationPrice)}</span>
              </div>
            </div>
          </div>

          {/* AI Recommendation Banner */}
          <div className="p-3 bg-gradient-to-r from-purple-950/30 via-indigo-950/20 to-neutral-900 border border-purple-500/30 rounded-2xl flex items-start gap-2.5 shadow-sm">
            <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5 animate-pulse" />
            <div className="space-y-1">
              <span className="font-extrabold text-[11px] text-purple-300 block flex items-center gap-1.5">
                {isId ? 'Rekomendasi AI Trading Assistant' : 'AI Trading Assistant Recommendation'}
              </span>
              <p className="text-[11px] text-neutral-300 leading-relaxed font-sans">
                {isCurrentlyInProfit ? (
                  pnlPercent >= 50 ? (
                    isId ? (
                      <span>Posisi Anda sedang <strong>profit tinggi (+{pnlPercent}%)</strong>! Disarankan mengaktifkan mode <strong className="text-emerald-400">Lock-in Profit</strong> dengan Stop Loss di atas harga entry agar posisi menjadi <em>100% Risk-Free</em> dan tidak berbalik rugi.</span>
                    ) : (
                      <span>Your position has <strong>high profit (+{pnlPercent}%)</strong>! Consider enabling <strong className="text-emerald-400">Lock-in Profit</strong> with a Stop Loss above your entry price so your trade becomes <em>100% Risk-Free</em>.</span>
                    )
                  ) : (
                    isId ? (
                      <span>Posisi sedang berjalan positif (+{pnlPercent}%). Pasang Take Profit di target <strong>+50%</strong> dan amankan modal di titik impas (Break-even).</span>
                    ) : (
                      <span>Your position is in profit (+{pnlPercent}%). Set Take Profit at <strong>+50%</strong> and protect capital at break-even.</span>
                    )
                  )
                ) : (
                  isId ? (
                    <span>Volatilitas wajar. Gunakan rasio <strong>Risk/Reward 1:3</strong> untuk memberi ruang fluktuasi tanpa risiko terkena likuidasi (${formatCryptoPrice(liquidationPrice)}).</span>
                  ) : (
                    <span>Normal volatility. Use a <strong>1:3 Risk/Reward ratio</strong> to allow price breathing room without liquidation risk (${formatCryptoPrice(liquidationPrice)}).</span>
                  )
                )}
              </p>
            </div>
          </div>

          {/* AI Strategy Presets */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-neutral-300 block">{isId ? 'Pilihan Preset Smart AI' : 'Smart AI Presets'}</span>
            <div className="grid grid-cols-2 gap-2">
              
              <button
                type="button"
                onClick={() => applyPreset('safe')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  selectedPreset === 'safe'
                    ? 'bg-purple-950/40 border-purple-500 text-white shadow-md'
                    : 'bg-[#141820] border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-extrabold text-xs text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> {isId ? 'Konservatif' : 'Conservative'}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-500">1:2 R:R</span>
                </div>
                <div className="text-[10px] font-mono text-neutral-400 space-y-0.5">
                  <span className="block text-emerald-400">TP: +25% ROE</span>
                  <span className="block text-rose-400">SL: -12.5% ROE</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('balanced')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  selectedPreset === 'balanced'
                    ? 'bg-purple-950/40 border-[#00e5ff] text-white shadow-md'
                    : 'bg-[#141820] border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-extrabold text-xs text-[#00e5ff] flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" /> {isId ? 'Optimal / Mod' : 'Optimal / Balanced'}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-500">1:3 R:R</span>
                </div>
                <div className="text-[10px] font-mono text-neutral-400 space-y-0.5">
                  <span className="block text-emerald-400">TP: +50% ROE</span>
                  <span className="block text-rose-400">SL: -16.5% ROE</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('aggressive')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  selectedPreset === 'aggressive'
                    ? 'bg-purple-950/40 border-amber-500 text-white shadow-md'
                    : 'bg-[#141820] border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-extrabold text-xs text-amber-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" /> Breakout
                  </span>
                  <span className="text-[10px] font-mono text-neutral-500">1:5 R:R</span>
                </div>
                <div className="text-[10px] font-mono text-neutral-400 space-y-0.5">
                  <span className="block text-emerald-400">TP: +100% ROE</span>
                  <span className="block text-rose-400">SL: -20% ROE</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyPreset('lockin')}
                className={`p-2.5 rounded-xl border text-left transition-all relative overflow-hidden ${
                  selectedPreset === 'lockin'
                    ? 'bg-emerald-950/30 border-emerald-500 text-white shadow-md'
                    : 'bg-[#141820] border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-extrabold text-xs text-emerald-300 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-emerald-400" /> {isId ? 'Kunci Profit' : 'Lock-in Profit'}
                  </span>
                  <span className="text-[9px] px-1 bg-emerald-500/20 text-emerald-300 rounded font-bold">Risk-Free</span>
                </div>
                <div className="text-[10px] font-mono text-neutral-400 space-y-0.5">
                  <span className="block text-emerald-400">TP: +Max Gain</span>
                  <span className="block text-emerald-300 font-bold">{isId ? 'SL: di atas Entry' : 'SL: above Entry'}</span>
                </div>
              </button>

            </div>
          </div>

          {/* Manual / Fine-Tune TP & SL Section */}
          <div className="space-y-3 pt-1">
            
            {/* Take Profit Box */}
            <div className="bg-[#141820] border border-neutral-800 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-emerald-400 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> Take Profit (TP Price USD)
                </span>
                {parsedTp > 0 && (
                  <span className="font-mono text-[10px] text-emerald-400 font-bold">
                    Est. Profit: +${estimatedTpGainUsd.toFixed(2)} ({estimatedTpRoe >= 0 ? '+' : ''}{estimatedTpRoe.toFixed(1)}%)
                  </span>
                )}
              </div>

              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 font-mono">$</span>
                <input
                  type="number"
                  step="any"
                  placeholder={`${isId ? 'Contoh:' : 'e.g.'} ${formatCryptoPrice(calculatePriceFromRoe(50))}`}
                  value={tpInput}
                  onChange={e => {
                    setSelectedPreset('custom');
                    setTpInput(e.target.value);
                  }}
                  className="w-full bg-[#0c0e12] border border-neutral-700 rounded-xl pl-7 pr-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-400 transition-all"
                />
              </div>

              {/* Quick ROE Chips */}
              <div className="flex items-center gap-1.5 pt-0.5">
                {[25, 50, 100, 200].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleQuickTpRoe(pct)}
                    className="flex-1 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[10px] font-mono font-bold transition-all text-center"
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>

            {/* Stop Loss Box */}
            <div className="bg-[#141820] border border-neutral-800 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-rose-400 flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5" /> Stop Loss (SL Price USD)
                </span>
                {parsedSl > 0 && (
                  <span className={`font-mono text-[10px] font-bold ${estimatedSlLossUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {estimatedSlLossUsd >= 0 ? (isId ? 'Terkunci Profit: +' : 'Locked Profit: +') : (isId ? 'Est. Risiko: -' : 'Est. Risk: -')}$
                    {Math.abs(estimatedSlLossUsd).toFixed(2)} ({estimatedSlRoe.toFixed(1)}%)
                  </span>
                )}
              </div>

              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 font-mono">$</span>
                <input
                  type="number"
                  step="any"
                  placeholder={`${isId ? 'Contoh:' : 'e.g.'} ${formatCryptoPrice(calculatePriceFromRoe(-15))}`}
                  value={slInput}
                  onChange={e => {
                    setSelectedPreset('custom');
                    setSlInput(e.target.value);
                  }}
                  className="w-full bg-[#0c0e12] border border-neutral-700 rounded-xl pl-7 pr-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-rose-400 transition-all"
                />
              </div>

              {/* Quick ROE Chips for SL */}
              <div className="flex items-center gap-1.5 pt-0.5">
                {[-10, -15, -25].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleQuickSlRoe(pct)}
                    className="flex-1 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-rose-300 text-[10px] font-mono font-bold transition-all text-center"
                  >
                    {pct}%
                  </button>
                ))}
                {isCurrentlyInProfit && (
                  <button
                    type="button"
                    onClick={() => handleQuickSlRoe(0)}
                    className="flex-1 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-mono font-bold transition-all text-center border border-emerald-500/30"
                    title={isId ? 'Stop Loss di harga Entry (0% Kerugian)' : 'Stop Loss at Entry price (0% Loss)'}
                  >
                    BE (Entry)
                  </button>
                )}
              </div>
            </div>

            {/* AI Trailing Stop Toggle */}
            <div className="p-3 bg-[#141820] border border-neutral-800 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <div>
                  <span className="font-extrabold text-white text-xs block">AI Dynamic Trailing Stop</span>
                  <span className="text-[10px] text-neutral-400 block">
                    {isId
                      ? 'SL otomatis ikut naik saat harga melonjak untuk mengamankan profit'
                      : 'SL automatically trails price moves to protect profits'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTrailingStop(!isTrailingStop)}
                className={`w-11 h-6 rounded-full transition-colors relative ${
                  isTrailingStop ? 'bg-[#00e5ff]' : 'bg-neutral-800'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-black shadow-md transition-transform transform ${
                  isTrailingStop ? 'translate-x-5' : 'translate-x-0.5'
                }`} />
              </button>
            </div>

          </div>

        </div>

        {/* Footer Action Buttons */}
        <div className="p-4 sm:p-5 border-t border-neutral-800/90 bg-[#0d1017] flex items-center gap-2.5">
          {(currentTp || currentSl) && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleRemove}
              className="py-3 px-4 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-2xl text-xs font-extrabold transition-all shrink-0"
            >
              {isId ? 'Hapus TP/SL' : 'Remove TP/SL'}
            </button>
          )}

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSave}
            className="flex-1 py-3 px-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-[#00e5ff] hover:from-purple-500 hover:to-[#00e5ff] text-black font-black text-xs sm:text-sm rounded-2xl shadow-xl shadow-purple-600/25 transition-all flex items-center justify-center gap-2 active:scale-98"
          >
            <Sparkles className="w-4 h-4 text-black" />
            <span>{isSubmitting ? (isId ? 'Menerapkan...' : 'Applying...') : (isId ? 'Terapkan Smart AI TP/SL' : 'Apply Smart AI TP/SL')}</span>
          </button>
        </div>

      </div>
    </div>
  );
};
