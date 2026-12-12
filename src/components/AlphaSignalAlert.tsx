import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MemecoinAlphaSignal } from '../types';
import {
  snipeAlphaSignal,
  getAutoSniperConfig,
  saveAutoSniperConfig
} from '../services/tradingBotService';
import {
  ShieldCheck,
  TrendingUp,
  X,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  Activity,
  Droplet
} from 'lucide-react';
import { BaseRockyLogo } from './BaseRockyLogo';
import { NativeBridge } from '../services/nativeBridge';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface AlphaSignalAlertProps {
  onOpenSignalRadar: () => void;
  onOpenFomoChart?: (token: any) => void;
  disabled?: boolean;
}

export const AlphaSignalAlert: React.FC<AlphaSignalAlertProps> = ({
  onOpenSignalRadar,
  onOpenFomoChart,
  disabled = false
}) => {
  const { isId } = useAppLanguage();
  const [currentSignal, setCurrentSignal] = useState<MemecoinAlphaSignal | null>(null);
  const [sniped, setSniped] = useState(false);
  const [popupEnabled, setPopupEnabled] = useState(true);

  useEffect(() => {
    const cfg = getAutoSniperConfig();
    setPopupEnabled(cfg.showInAppPopupBanner !== false);

    const handleSignal = (e: any) => {
      const activeCfg = getAutoSniperConfig();
      if (activeCfg.showInAppPopupBanner === false) {
        // In-app popup dimatikan oleh user agar tidak mengganggu layar
        return;
      }
      if (e.detail) {
        setCurrentSignal(e.detail);
        setSniped(false);
      }
    };

    window.addEventListener('alpha-signal-triggered', handleSignal);
    return () => {
      window.removeEventListener('alpha-signal-triggered', handleSignal);
    };
  }, []);

  // Auto-dismiss notification after 4.5 seconds (tidak berlama-lama menutupi layar)
  useEffect(() => {
    if (!currentSignal) return;
    const timer = setTimeout(() => {
      setCurrentSignal(null);
      setSniped(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, [currentSignal]);

  const handleQuickSnipe = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentSignal) return;
    NativeBridge.hapticFeedback('success');
    snipeAlphaSignal(currentSignal.id, 10, currentSignal);
    setSniped(true);
    setTimeout(() => {
      setCurrentSignal(null);
      setSniped(false);
    }, 1800);
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    NativeBridge.hapticFeedback('light');
    setCurrentSignal(null);
  };

  const handleDisablePopupsPermanently = (e: React.MouseEvent) => {
    e.stopPropagation();
    NativeBridge.hapticFeedback('light');
    const cfg = getAutoSniperConfig();
    cfg.showInAppPopupBanner = false;
    saveAutoSniperConfig(cfg);
    setPopupEnabled(false);
    setCurrentSignal(null);
  };

  if (!currentSignal || !popupEnabled || disabled) return null;

  return (
    <AnimatePresence>
      {/* Sleek, Ultra-Compact Floating Pill (Tinggi ramping ~48px, tidak menutupi layar HP) */}
      <motion.div
        id="alpha-signal-top-push-alert"
        initial={{ opacity: 0, y: -45, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -45, scale: 0.94 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-2.5 left-1/2 -translate-x-1/2 z-[999999] w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-[#0b121e] border border-cyan-500/40 shadow-xl shadow-black/80 px-3 py-2 text-white overflow-hidden select-none"
      >
        <div className="flex items-center justify-between gap-2.5">
          {/* Left: Mascot + Info Ringkas (Sentuh untuk buka grafik langsung atau radar) */}
          <div
            onClick={() => {
              const sig = currentSignal;
              setCurrentSignal(null);
              if (onOpenFomoChart) {
                onOpenFomoChart({
                  symbol: sig.tokenSymbol,
                  name: sig.tokenName,
                  networkId: sig.networkId,
                  networkName: sig.networkName,
                  contractAddress: sig.contractAddress,
                  devAddress: sig.devAddress,
                  dexPlatform: sig.dexPlatform,
                  priceUsd: sig.currentPriceUsd,
                  change24h: sig.gainPercent,
                  marketCapUsd: sig.marketCapUsd,
                  liquidityUsd: sig.liquidityUsd,
                  volume24hUsd: sig.volume24hUsd,
                  lpLockPercent: sig.lpLockPercentage,
                  isNewlyAddedLiquidity: sig.isNewlyAddedLiquidity,
                  liquidityAddedAt: sig.liquidityAddedAt,
                  logoUrl: sig.logoUrl,
                  takeProfitPercent: sig.targetMultiplier * 10,
                  stopLossPercent: 15
                });
              } else {
                onOpenSignalRadar();
              }
            }}
            className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer group"
          >
            <BaseRockyLogo size={24} showGlow={false} className="shrink-0" />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 leading-tight flex-wrap">
                <span className="font-black text-xs text-white truncate group-hover:text-cyan-400 transition-colors">
                  ${currentSignal.tokenSymbol}
                </span>
                <span className="px-1.5 py-0.2 text-[9px] font-extrabold rounded-full bg-emerald-500/20 text-emerald-400 font-mono">
                  {currentSignal.targetMultiplier}x
                </span>
                {currentSignal.isNewlyAddedLiquidity && (
                  <span className="px-1.5 py-0.2 text-[9px] font-black rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-0.5 animate-pulse">
                    <Droplet className="w-2.5 h-2.5 text-cyan-400" />
                    <span>{isId ? 'Baru Add LP' : 'New LP Added'}</span>
                  </span>
                )}
                <span className="text-[9px] text-slate-400 font-medium truncate">
                  {currentSignal.networkId === 'arbitrum' ? 'Arbitrum' : currentSignal.networkId === 'solana' ? 'Solana' : currentSignal.networkName}
                </span>
              </div>

              <div className="text-[10px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0 inline" />
                <span className="text-emerald-300 font-medium">
                  {isId ? `Dev Aman (${currentSignal.safetyScore}/100)` : `Safe Dev (${currentSignal.safetyScore}/100)`}
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-300 font-mono">
                  {isId ? 'Modal $10' : '$10 Entry'} ➔ <strong className="text-emerald-400">${currentSignal.projectedProfitUsd}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Quick Direct Chart + Quick Snipe Action + Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                NativeBridge.hapticFeedback('medium');
                const sig = currentSignal;
                setCurrentSignal(null);
                if (onOpenFomoChart) {
                  onOpenFomoChart({
                    symbol: sig.tokenSymbol,
                    name: sig.tokenName,
                    networkId: sig.networkId,
                    networkName: sig.networkName,
                    contractAddress: sig.contractAddress,
                    devAddress: sig.devAddress,
                    dexPlatform: sig.dexPlatform,
                    priceUsd: sig.currentPriceUsd,
                    change24h: sig.gainPercent,
                    marketCapUsd: sig.marketCapUsd,
                    liquidityUsd: sig.liquidityUsd,
                    volume24hUsd: sig.volume24hUsd,
                    lpLockPercent: sig.lpLockPercentage,
                    isNewlyAddedLiquidity: sig.isNewlyAddedLiquidity,
                    liquidityAddedAt: sig.liquidityAddedAt,
                    logoUrl: sig.logoUrl,
                    takeProfitPercent: sig.targetMultiplier * 10,
                    stopLossPercent: 15
                  });
                } else {
                  onOpenSignalRadar();
                }
              }}
              className="px-2 py-1 rounded-lg text-[10px] font-black bg-gradient-to-r from-cyan-500/25 via-purple-500/25 to-pink-500/25 hover:from-cyan-500/35 hover:to-pink-500/35 text-cyan-300 border border-cyan-400/50 transition-all flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
              title={isId ? 'Buka Grafik FOMO Realtime Langsung' : 'Open Live Realtime FOMO Chart'}
            >
              <Activity className="w-3 h-3 text-cyan-400 animate-pulse" />
              <span>{isId ? '📈 Grafik' : '📈 Chart'}</span>
            </button>

            <button
              type="button"
              onClick={handleQuickSnipe}
              disabled={sniped}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer ${
                sniped
                  ? 'bg-emerald-500 text-black cursor-default font-extrabold'
                  : 'bg-gradient-to-r from-[#00f0ff] to-emerald-400 text-black hover:opacity-95'
              }`}
            >
              {sniped ? (
                <>
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Sniped!</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3" />
                  <span>Snipe $10</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
              title={isId ? 'Tutup Notifikasi' : 'Dismiss Notification'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
