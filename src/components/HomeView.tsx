import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import runningDogsImg from '../assets/running_dogs.png';
import {
  Scan,
  Gift,
  ChevronRight,
  ChevronDown,
  X,
  CreditCard,
  Rocket,
  Flame,
  Sparkles
} from 'lucide-react';

interface HomeViewProps {
  onOpenTrade: () => void;
  onOpenDeposit: () => void;
  onOpenQRPay: () => void;
  onOpenRewards: () => void;
  onOpenDApps?: () => void;
  onOpenPresale?: () => void;
  onOpenFutures?: (pairSymbol?: string) => void;
  onOpenTradingBot?: (tab?: 'memecoin' | 'chart_bot') => void;
  onOpenAddFuturesPair?: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onOpenTrade,
  onOpenDeposit,
  onOpenQRPay,
  onOpenRewards,
  onOpenDApps,
  onOpenPresale,
  onOpenFutures,
  onOpenTradingBot,
  onOpenAddFuturesPair
}) => {
  const { totalPortfolioUsd, livePrices, formatCurrency, t } = useWallet();
  const [showPromo, setShowPromo] = useState(true);
  const [showRockyPromo, setShowRockyPromo] = useState(true);

  const displayBalance = formatCurrency(totalPortfolioUsd || 0);

  const solLive = livePrices['SOL'] || { priceUsd: 168.80, change24h: 4.12 };

  return (
    <div className="space-y-4 select-none animate-fade-in pb-16 max-w-md mx-auto">
      {/* 1. Big Balance & "Add funds" Cyan Button */}
      <div className="flex items-center justify-between pt-1">
        <div className="space-y-1">
          <div className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight font-mono transition-all duration-300">
            {displayBalance}
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono">
            <span className="text-[#00d182] font-medium">+2.15%</span>
            <span className="text-slate-400 border-b border-dotted border-slate-500 cursor-pointer font-sans">
              {t('todaysChange')}
            </span>
          </div>
        </div>

        {/* Primary Bright Cyan Pill Button: [ Add funds ] */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenDeposit();
          }}
          className="px-5 py-3 rounded-full bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-95 text-black font-extrabold text-xs shadow-lg shadow-[#00f0ff]/20 transition-all shrink-0"
        >
          {t('addFunds')}
        </button>
      </div>

      {/* 2. Horizontal Quick Action Pills: Presale ($BROCK), QR pay, Rewards, DApps, Earn */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {/* Presale $BROCK Badge Pill */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenPresale?.();
          }}
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-[#00d8e6]/20 to-[#00ffa3]/20 hover:from-[#00d8e6]/30 hover:to-[#00ffa3]/30 active:scale-95 border border-[#00f0ff]/50 rounded-full text-xs font-extrabold text-[#00f0ff] transition-all shrink-0 shadow-lg shadow-[#00f0ff]/15 group cursor-pointer"
        >
          <div className="w-5 h-5 rounded-full overflow-hidden border border-[#00f0ff] shrink-0 group-hover:scale-110 transition-transform bg-[#09262c]">
            <img 
              src={runningDogsImg} 
              alt="BaseRocky" 
              className="w-full h-full object-cover" 
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          </div>
          <span className="flex items-center gap-1">
            <span>{t('presaleBrock')}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          </span>
        </button>

        {/* Futures Trading Pill */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenFutures?.('BTC/USDT');
          }}
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 active:scale-95 border border-amber-500/50 rounded-full text-xs font-extrabold text-amber-300 transition-all shrink-0 shadow-lg shadow-amber-500/10 group cursor-pointer"
        >
          <span className="text-sm">📈</span>
          <span className="flex items-center gap-1">
            <span>{t('futures')}</span>
            <span className="text-[10px] bg-amber-400 text-black px-1.5 py-0.2 rounded font-black">100x</span>
          </span>
        </button>

        {/* Bot Trading Memecoin */}
        {onOpenTradingBot && (
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onOpenTradingBot('memecoin');
            }}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-purple-500/20 to-pink-500/20 hover:from-purple-500/30 hover:to-pink-500/30 active:scale-95 border border-purple-500/50 rounded-full text-xs font-extrabold text-purple-300 transition-all shrink-0 shadow-lg shadow-purple-500/10 group cursor-pointer"
          >
            <span className="text-sm">🤖</span>
            <span className="flex items-center gap-1">
              <span>{t('botMemecoin')}</span>
              <span className="text-[9px] bg-purple-500 text-white px-1.5 py-0.2 rounded font-black">AI</span>
            </span>
          </button>
        )}

        {/* QR pay */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenQRPay();
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-full text-xs font-bold text-white transition-all shrink-0 shadow-sm"
        >
          <Scan className="w-3.5 h-3.5 text-[#00f0ff]" />
          <span>{t('qrPay')}</span>
        </button>

        {/* Rewards */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenRewards();
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-full text-xs font-bold text-white transition-all shrink-0 shadow-sm"
        >
          <Gift className="w-3.5 h-3.5 text-amber-400" />
          <span>{t('rewards')}</span>
        </button>

        {/* DApps */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenDApps?.();
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-full text-xs font-bold text-white transition-all shrink-0 shadow-sm group"
        >
          <span className="text-[#00f0ff] font-black text-sm group-hover:rotate-12 transition-transform">
            ⬡
          </span>
          <span>{t('dapps')}</span>
        </button>

        {/* Earn (DeFi) */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenTrade();
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-full text-xs font-bold text-white transition-all shrink-0 shadow-sm"
        >
          <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t('earn')}</span>
        </button>
      </div>

      {/* 3. Promo Banner Card: Get 6% APY on your USDC */}
      {showPromo && (
        <div className="relative overflow-hidden rounded-3xl bg-[#161c24] border border-[#212835] p-5 flex items-center justify-between shadow-xl">
          <div className="space-y-2 z-10 max-w-[190px]">
            <h3 className="text-lg font-extrabold text-white leading-tight">
              {t('getApyUsdc')}
            </h3>

            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                onOpenTrade();
              }}
              className="flex items-center gap-1 text-xs font-bold text-[#00f0ff] hover:underline"
            >
              <span>{t('subscribeNow')}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Safe Box Vault Graphic & Close Button */}
          <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
            <button
              onClick={() => setShowPromo(false)}
              className="absolute top-0 right-0 w-6 h-6 rounded-full bg-black/60 hover:bg-black text-slate-400 hover:text-white flex items-center justify-center transition-colors z-20"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-cyan-600 via-blue-600 to-sky-400 flex flex-col items-center justify-center text-4xl shadow-xl border border-cyan-400/40 relative">
              <span>🏦</span>
              <span className="text-[10px] font-black text-white bg-blue-900/80 px-2 py-0.5 rounded-full mt-1">
                USDC $
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 4. Section: Happening now (Screenshot 3) */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white tracking-tight">Happening now</h3>
          <button className="flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white">
            <span>All</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* News Feed Cards */}
        <div className="space-y-3">
          {/* Card 1: Coinbase news */}
          <div className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl space-y-3 cursor-pointer transition-all shadow-md group">
            <h4 className="text-sm font-bold text-white leading-snug group-hover:text-[#00f0ff] transition-colors">
              Coinbase falls below key level, Clarity Act uncertainty intensifies
            </h4>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center text-white text-[10px] font-black">
                  C
                </div>
                <span className="text-xs font-bold text-white">COIN</span>
                <span className="text-xs font-bold font-mono text-[#00d182]">+9.91%</span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>1h ago</span>
                <span>•</span>
                <span className="text-slate-400">Trending news</span>
              </div>
            </div>
          </div>

          {/* Card 2: Whale profit on SOL */}
          <div className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl space-y-3 cursor-pointer transition-all shadow-md group">
            <h4 className="text-sm font-bold text-white leading-snug group-hover:text-[#00f0ff] transition-colors">
              Whale takes profit on 246K SOL following multi-week market rally
            </h4>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-purple-600 flex items-center justify-center text-white text-[10px] font-black">
                  S
                </div>
                <span className="text-xs font-bold text-white">SOL</span>
                <span className={`text-xs font-bold font-mono ${solLive.change24h >= 0 ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
                  {solLive.change24h >= 0 ? '+' : ''}{solLive.change24h}%
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span>2h ago</span>
                <span>•</span>
                <span className="text-slate-400">Whale alert</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
