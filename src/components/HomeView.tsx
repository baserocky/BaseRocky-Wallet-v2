import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import runningDogsImg from '../assets/running_dogs.png';
import { CryptoIcon } from './CryptoIcon';
import {
  Scan,
  Gift,
  ChevronRight,
  ChevronDown,
  X,
  CreditCard,
  Rocket,
  Flame,
  Sparkles,
  Star,
  ArrowUpDown,
  Copy,
  Check,
  Share2,
  Landmark
} from 'lucide-react';

interface HomeViewProps {
  onOpenTrade: () => void;
  onOpenDeposit: () => void;
  onOpenQRPay: () => void;
  onOpenRewards: () => void;
  onOpenDApps?: () => void;
  onOpenPresale?: (tab?: 'presale' | 'airdrop' | 'monitor') => void;
  onOpenFutures?: (pairSymbol?: string) => void;
  onOpenTradingBot?: (tab?: 'memecoin' | 'chart_bot') => void;
  onOpenAddFuturesPair?: () => void;
  onOpenP2P?: () => void;
  onOpenSlot?: () => void;
  onOpenPulseGame?: () => void;
  onOpenEarn?: () => void;
  onOpenLoan?: () => void;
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
  onOpenAddFuturesPair,
  onOpenP2P,
  onOpenSlot,
  onOpenPulseGame,
  onOpenEarn,
  onOpenLoan
}) => {
  const { totalPortfolioUsd, livePrices, formatCurrency, convertCurrency, currencySymbol, t, activeCampaign, settings, language, referralProfile, showToast, isAirdropClaimed, activeAccount } = useWallet();
  const isId = language === 'id' || settings?.language === 'id';
  const [showPromo, setShowPromo] = useState(true);
  const [showRockyPromo, setShowRockyPromo] = useState(true);
  const [copiedRef, setCopiedRef] = useState(false);

  const displayBalance = formatCurrency(totalPortfolioUsd || 0);
  const currentPresale = (activeCampaign && activeCampaign.approvalStatus !== 'rejected' && activeCampaign.status !== 'rejected')
    ? activeCampaign
    : null;
  const isClaimed = currentPresale ? isAirdropClaimed?.(currentPresale.id, activeAccount?.address) : false;

  const solLive = livePrices['SOL'] || { priceUsd: 168.80, change24h: 4.12 };

  return (
    <div className="space-y-4 select-none pb-16 max-w-md mx-auto">
      {/* 1. Big Balance & "Add funds" Cyan Button */}
      <div className="flex items-center justify-between pt-1 gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex items-baseline gap-2 whitespace-nowrap overflow-hidden">
            <span className="text-xs sm:text-sm font-black text-[#00f0ff] font-mono tracking-wider px-1.5 py-0.5 rounded-lg bg-[#00f0ff]/10 border border-[#00f0ff]/25 shrink-0">
              {currencySymbol}
            </span>
            <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono truncate">
              {Math.round(convertCurrency(totalPortfolioUsd || 0)).toLocaleString(settings?.currency === 'IDR' ? 'id-ID' : 'en-US')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono">
            <span className="text-slate-400 font-medium">≈ ${(totalPortfolioUsd || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD</span>
            <span className="text-slate-600">•</span>
            <span className="text-[#00d182] font-semibold">+2.15%</span>
            <span className="text-slate-500 hidden xs:inline border-b border-dotted border-slate-600 font-sans text-[11px]">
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
          className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-95 text-black font-extrabold text-xs shadow-lg shadow-[#00f0ff]/20 transition-all shrink-0 cursor-pointer"
        >
          {t('addFunds')}
        </button>
      </div>

      {/* 2. Horizontal Quick Action Pills: Presale, Futures, Bot Trading, QR pay, Rewards, DApps, Earn */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {/* Dynamic Presale Badge Pill */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenPresale?.();
          }}
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-[#00d8e6]/20 to-[#00ffa3]/20 hover:from-[#00d8e6]/30 hover:to-[#00ffa3]/30 active:scale-95 border border-[#00f0ff]/50 rounded-full text-xs font-extrabold text-[#00f0ff] transition-all shrink-0 shadow-lg shadow-[#00f0ff]/15 group cursor-pointer"
        >
          <div className="w-5 h-5 rounded-full overflow-hidden border border-[#00f0ff] shrink-0 group-hover:scale-110 transition-transform bg-[#09262c] flex items-center justify-center">
            {currentPresale?.logoUrl ? (
              <img 
                src={currentPresale.logoUrl} 
                alt={currentPresale.tokenSymbol} 
                className="w-full h-full object-cover" 
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <img 
                src={runningDogsImg} 
                alt="Presale" 
                className="w-full h-full object-cover" 
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            )}
          </div>
          <span className="flex items-center gap-1">
            <span>Presale ${currentPresale?.tokenSymbol || 'TOKEN'}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
          </span>
        </button>

        {/* Dynamic Airdrop Pill */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenPresale?.('airdrop');
          }}
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-[#00f0ff]/20 hover:from-emerald-500/30 hover:to-[#00f0ff]/30 active:scale-95 border border-emerald-400/50 rounded-full text-xs font-extrabold text-emerald-300 transition-all shrink-0 shadow-lg shadow-emerald-500/15 group cursor-pointer"
        >
          <span className="text-sm">🎁</span>
          <span className="flex items-center gap-1">
            <span>{isId ? 'Klaim Airdrop' : 'Claim Airdrop'}</span>
            <span className="text-[9px] bg-emerald-400 text-black px-1.5 py-0.2 rounded font-black font-mono">FEE</span>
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

        {/* Slot Engine 🎰 */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenSlot?.();
          }}
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-amber-500/20 via-pink-500/20 to-purple-500/20 hover:from-amber-500/30 hover:to-purple-500/30 active:scale-95 border border-amber-400/50 rounded-full text-xs font-extrabold text-amber-300 transition-all shrink-0 shadow-lg shadow-amber-500/10 group cursor-pointer"
        >
          <span className="text-sm group-hover:scale-125 transition-transform">🎰</span>
          <span className="flex items-center gap-1">
            <span>Slot Engine</span>
            <span className="text-[9px] bg-gradient-to-r from-amber-400 to-[#00f0ff] text-black px-1.5 py-0.2 rounded font-black">SPIN</span>
          </span>
        </button>

        {/* Pulse Index Up/Down 500x */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenPulseGame?.();
          }}
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 hover:from-emerald-500/30 hover:to-cyan-500/30 active:scale-95 border border-emerald-400/50 rounded-full text-xs font-extrabold text-[#9bf2ea] transition-all shrink-0 shadow-lg shadow-emerald-500/10 group cursor-pointer whitespace-nowrap"
        >
          <span className="text-sm">📊</span>
          <span className="flex items-center gap-1">
            <span>Pulse Index</span>
            <span className="text-[9px] bg-[#00c46c] text-white px-1.5 py-0.2 rounded font-black">500×</span>
          </span>
        </button>

        {/* P2P Trading Pill */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenP2P?.();
          }}
          className="flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:from-emerald-500/30 hover:to-teal-500/30 active:scale-95 border border-emerald-500/50 rounded-full text-xs font-extrabold text-emerald-300 transition-all shrink-0 shadow-lg shadow-emerald-500/10 group cursor-pointer"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-emerald-400 group-hover:rotate-180 transition-transform duration-300" />
          <span className="flex items-center gap-1">
            <span>P2P IDR</span>
            <span className="text-[9px] bg-emerald-500 text-black px-1.5 py-0.2 rounded font-black">0% FEE</span>
          </span>
        </button>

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

        {/* Earn (Staking & Yield Vault) */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            (onOpenEarn || onOpenTrade)();
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500/20 to-teal-500/15 hover:from-emerald-500/30 hover:to-teal-500/25 active:scale-95 border border-emerald-500/40 rounded-full text-xs font-bold text-white transition-all shrink-0 shadow-sm cursor-pointer"
        >
          <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t('earn')}</span>
        </button>

        {/* Pinjaman (Crypto Loan) */}
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenLoan?.();
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500/20 to-cyan-500/15 hover:from-amber-500/30 hover:to-cyan-500/25 active:scale-95 border border-amber-500/40 rounded-full text-xs font-bold text-white transition-all shrink-0 shadow-sm cursor-pointer"
        >
          <Landmark className="w-3.5 h-3.5 text-amber-300" />
          <span>Pinjaman</span>
        </button>
      </div>

      {/* Dynamic Global Presale Banner */}
      {currentPresale && showRockyPromo && (
        <div
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenPresale?.();
          }}
          className="relative overflow-hidden rounded-3xl border border-[#00f0ff]/40 hover:border-[#00f0ff]/80 bg-gradient-to-br from-[#0c1926] via-[#101b2b] to-[#1a122e] p-4 sm:p-5 shadow-2xl transition-all cursor-pointer group"
        >
          {/* Background banner image if available */}
          {currentPresale.bannerImageUrl && (
            <div className="absolute inset-0 opacity-25 group-hover:opacity-35 transition-opacity">
              <img
                src={currentPresale.bannerImageUrl}
                alt="Presale Banner"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0c1926]/95 via-[#0c1926]/85 to-transparent pointer-events-none" />

          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowRockyPromo(false);
            }}
            className="absolute top-3 right-3 w-6 h-6 rounded-full bg-black/60 hover:bg-black text-slate-400 hover:text-white flex items-center justify-center transition-colors z-20"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/20 border border-[#00f0ff]/40 text-[#00f0ff] text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                  <Flame className="w-3 h-3 text-[#00f0ff]" />
                  GLOBAL PRESALE BANNER
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold uppercase">
                  {currentPresale.networkId}
                </span>
              </div>

              <div>
                <h3 className="text-base sm:text-lg font-black text-white leading-tight group-hover:text-[#00f0ff] transition-colors truncate">
                  {currentPresale.tokenName} (${currentPresale.tokenSymbol})
                </h3>
                <p className="text-xs text-slate-300 mt-0.5 line-clamp-1">
                  {currentPresale.description || `Official ${currentPresale.tokenName} verified token launch.`}
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono pt-0.5">
                <div>
                  <span className="text-slate-400 text-[10px] block">{isId ? 'Harga Presale' : 'Presale Price'}</span>
                  <span className="text-[#00f0ff] font-bold">${currentPresale.presalePriceUsd}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">{isId ? 'Terkumpul' : 'Raised'}</span>
                  <span className="text-emerald-400 font-bold">{currentPresale.totalRaisedEth || 0} / {currentPresale.hardCapEth} ETH</span>
                </div>
              </div>

              <div className="pt-1 flex items-center gap-1 text-xs font-extrabold text-[#00f0ff] group-hover:translate-x-1 transition-transform">
                <span>{isId ? 'Buka Launchpad Presale' : 'Open Presale Launchpad'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Logo / Thumbnail Icon */}
            <div className="relative shrink-0">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-[#00f0ff]/40 shadow-xl bg-[#09262c] flex items-center justify-center p-2 group-hover:scale-105 transition-transform">
                {currentPresale.logoUrl ? (
                  <img
                    src={currentPresale.logoUrl}
                    alt={currentPresale.tokenSymbol}
                    className="w-full h-full object-contain rounded-xl"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <CryptoIcon
                    symbol={currentPresale.tokenSymbol}
                    size={48}
                    className="rounded-xl"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Interactive On-Chain Airdrop Claim in Banner */}
          {currentPresale && currentPresale.airdropEnabled !== false && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                NativeBridge.hapticFeedback('medium');
                onOpenPresale?.('airdrop');
              }}
              className="relative z-10 p-3 bg-gradient-to-r from-emerald-950/70 via-[#0d2229]/80 to-[#101f33] border border-emerald-500/40 hover:border-emerald-400 rounded-2xl flex items-center justify-between gap-3 shadow-lg cursor-pointer group/airdrop transition-all"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-[#00f0ff] p-0.5 shrink-0 flex items-center justify-center shadow-md group-hover/airdrop:scale-105 transition-transform">
                  <div className="w-full h-full bg-[#07171d] rounded-[10px] flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-emerald-300" />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-white group-hover/airdrop:text-emerald-300 transition-colors">
                      {isId
                        ? (currentPresale.airdropTitleId || `🎁 Klaim Airdrop ${(currentPresale.airdropAmount !== undefined ? currentPresale.airdropAmount : 5000).toLocaleString()} $${currentPresale.tokenSymbol}`)
                        : (currentPresale.airdropTitleEn || `🎁 Claim ${(currentPresale.airdropAmount !== undefined ? currentPresale.airdropAmount : 5000).toLocaleString()} $${currentPresale.tokenSymbol} Airdrop`)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-[9px] font-extrabold border border-emerald-500/30">
                      {(currentPresale.airdropFeeEth !== undefined ? currentPresale.airdropFeeEth : 0.0002) > 0
                        ? `Gas: ${currentPresale.airdropFeeEth !== undefined ? currentPresale.airdropFeeEth : 0.0002} ETH`
                        : (isId ? 'Gratis' : 'Free')}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 truncate">
                    {isClaimed
                      ? (isId ? '✅ Airdrop telah berhasil diklaim ke dompet Anda!' : '✅ Airdrop successfully claimed to your wallet!')
                      : (isId
                          ? (currentPresale.airdropDescId || 'Terhubung on-chain ke dompet mandiri (Real gas fee • No fake tx)')
                          : (currentPresale.airdropDescEn || 'Connected on-chain to in-app wallet (Real gas fee • No fake tx)'))}
                  </p>
                </div>
              </div>

            <div className="shrink-0">
              {isClaimed ? (
                <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black flex items-center gap-1">
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>{isId ? 'Sudah Diklaim' : 'Claimed'}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    NativeBridge.hapticFeedback('medium');
                    onOpenPresale?.('airdrop');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-[#00f0ff] hover:from-emerald-300 hover:to-[#33f3ff] text-black font-black text-[11px] flex items-center gap-1 shadow-md shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  <span>{isId ? 'Klaim Sekarang' : 'Claim Now'}</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

          {/* Referral Reward & Treasury Fund Routing Transparency */}
          <div className="relative z-10 pt-3 mt-3 border-t border-[#1a2d3d]/70 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-xl">
                <Gift className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{isId ? 'Bonus Referral: 5%' : 'Referral Bonus: 5%'}</span>
                <span className="text-amber-300/80 font-mono text-[10px]">({referralProfile?.referralCode || 'BROCK8888'})</span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const myCode = referralProfile?.referralCode || 'BROCK8888';
                  const shareUrl = `${window.location.origin}?ref=${myCode}&presale=${currentPresale.tokenSymbol.toLowerCase()}`;
                  NativeBridge.copyToClipboard(shareUrl);
                  NativeBridge.hapticFeedback('success');
                  setCopiedRef(true);
                  showToast({
                    type: 'success',
                    title: isId ? 'Link Referral Disalin!' : 'Referral Link Copied!',
                    message: isId ? `Bagikan link untuk dapatkan 5% bonus saat teman membeli ${currentPresale.tokenSymbol}.` : `Share this link to earn 5% bonus on friend presale purchases.`
                  });
                  setTimeout(() => setCopiedRef(false), 2500);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00f0ff]/20 hover:bg-[#00f0ff]/30 border border-[#00f0ff]/40 text-[#00f0ff] text-[11px] font-bold active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRef ? (isId ? 'Tersalin!' : 'Copied!') : (isId ? 'Salin Link Referral' : 'Copy Ref Link')}</span>
              </button>
            </div>

            {/* Fund Destination / Treasury Transparency */}
            <div className="bg-[#08121d]/85 rounded-xl px-3 py-1.5 border border-[#182738] flex items-center justify-between text-[10px] text-slate-300 font-mono">
              <span className="text-slate-400 flex items-center gap-1.5">
                <span>🏛️ {isId ? 'Aliran Dana:' : 'Fund Routing:'}</span>
                <b className="text-emerald-400">95% Smart Contract/Treasury</b>
              </span>
              <span className="text-amber-400 font-bold">5% Komisi Referrer Langsung</span>
            </div>
          </div>
        </div>
      )}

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

      {/* 3.5. GameFi Slot Engine & Arcade Showcase Card: Gates of Paw Patrol */}
      <div
        onClick={() => {
          NativeBridge.hapticFeedback('medium');
          onOpenSlot?.();
        }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0d1424] via-[#101b38] to-[#070b14] border border-blue-500/50 p-4 sm:p-5 flex items-center justify-between shadow-xl cursor-pointer hover:border-amber-400 group transition-all"
      >
        <div className="space-y-1.5 z-10 flex-1 pr-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-500/40 text-blue-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
              <span>🚨</span>
              <span>PAW PATROL 6x5 TUMBLE</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black font-mono border border-emerald-400/30">
              MIN BET $0.01
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black font-mono border border-amber-400/30">
              10.000x MAXWIN
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-black text-white leading-tight group-hover:text-amber-300 transition-colors flex items-center gap-1.5">
            <span>Gates of Paw Patrol</span>
            <span className="text-xs text-amber-400 font-bold">Rocky Adventure</span>
          </h3>
          <p className="text-xs text-slate-300 line-clamp-1">
            {isId
              ? 'Tumble 6x5 Pay Anywhere, ikon Chase, Marshall, Skye & Rocky, loading video game realistis, min bet $0.01 & Maxwin 10.000x!'
              : '6x5 Tumble Pay Anywhere, Paw Patrol icons (Chase, Marshall, Skye, Rocky), video game loading, min bet $0.01 & 10,000x Maxwin!'}
          </p>

          <div className="pt-1 flex items-center gap-1 text-xs font-extrabold text-amber-400 group-hover:translate-x-1 transition-transform">
            <span>{isId ? 'Mainkan Gates of Paw Patrol ($0.01)' : 'Play Gates of Paw Patrol ($0.01)'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="relative shrink-0 flex items-center justify-center">
          <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-blue-500/40 via-yellow-500/20 to-emerald-500/30 border border-blue-400/60 flex flex-col items-center justify-center text-3xl shadow-lg shadow-blue-500/25 group-hover:scale-105 transition-transform">
            <span>🚨</span>
            <span className="text-[9px] font-black text-amber-300 mt-0.5 font-mono">10,000x</span>
          </div>
        </div>
      </div>

      {/* 3.6. Pulse Index High-Frequency Up/Down Leverage Game Card */}
      <div
        onClick={() => {
          NativeBridge.hapticFeedback('medium');
          onOpenPulseGame?.();
        }}
        className="relative overflow-hidden rounded-3xl bg-[#0b1920] border border-[#1a3a47] hover:border-[#5ce1e6]/70 p-4 sm:p-5 flex items-center justify-between shadow-xl cursor-pointer group transition-all"
      >
        <div className="space-y-1.5 z-10 flex-1 pr-3">
          <div className="text-[11px] font-bold text-[#9bf2ea] font-mono">
            10s · 30s · 2m · 10m · Up to 500×
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight group-hover:text-[#9bf2ea] transition-colors">
            Pulse Index Up / Down
          </h3>
          <p className="text-xs text-slate-300 line-clamp-2">
            {isId
              ? 'Prediksi arah grafik Index secara real-time dengan leverage 10×–500×. Mendukung saldo IDR, USDT & Mode Demo!'
              : 'Predict real-time Index direction with 10×–500× leverage. Supports IDR, USDT & Demo mode!'}
          </p>

          <div className="pt-1 flex items-center gap-1 text-xs font-extrabold text-[#00c46c] group-hover:translate-x-1 transition-transform">
            <span>{isId ? 'Mainkan Pulse Index Sekarang' : 'Play Pulse Index Now'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="shrink-0 w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-[#071116] border border-[#1a3a47] flex flex-col items-center justify-center gap-1 shadow-lg">
          <div className="flex items-center gap-1 text-xs font-black">
            <span className="text-[#00c46c]">↑</span>
            <span className="text-[#ef234d]">↓</span>
          </div>
          <span className="text-[11px] font-mono font-extrabold text-white">300×</span>
        </div>
      </div>

      {/* 4. Section: Happening now (Screenshot 3) */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white tracking-tight">{isId ? 'Sedang Hangat' : 'Happening now'}</h3>
          <button className="flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white">
            <span>{isId ? 'Semua' : 'All'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* News Feed Cards */}
        <div className="space-y-3">
          {/* Card 1: Coinbase news */}
          <div className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl space-y-3 cursor-pointer transition-all shadow-md group">
            <h4 className="text-sm font-bold text-white leading-snug group-hover:text-[#00f0ff] transition-colors">
              {isId ? 'Coinbase terkoreksi di bawah level kunci, ketidakpastian Clarity Act meningkat' : 'Coinbase falls below key level, Clarity Act uncertainty intensifies'}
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
                <span>{isId ? '1 jam lalu' : '1h ago'}</span>
                <span>•</span>
                <span className="text-slate-400">{isId ? 'Berita Populer' : 'Trending news'}</span>
              </div>
            </div>
          </div>

          {/* Card 2: Whale profit on SOL */}
          <div className="p-4 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-3xl space-y-3 cursor-pointer transition-all shadow-md group">
            <h4 className="text-sm font-bold text-white leading-snug group-hover:text-[#00f0ff] transition-colors">
              {isId ? 'Paus lakukan take profit 246K SOL setelah reli pasar multi-pekan' : 'Whale takes profit on 246K SOL following multi-week market rally'}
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
                <span>{isId ? '2 jam lalu' : '2h ago'}</span>
                <span>•</span>
                <span className="text-slate-400">{isId ? 'Peringatan Paus' : 'Whale alert'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
