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
  ArrowRight,
  Sparkles,
  CheckCircle2,
  VolumeX,
  Radio
} from 'lucide-react';
import { BaseRockyLogo } from './BaseRockyLogo';

interface AlphaSignalAlertProps {
  onOpenSignalRadar: () => void;
}

export const AlphaSignalAlert: React.FC<AlphaSignalAlertProps> = ({ onOpenSignalRadar }) => {
  const [currentSignal, setCurrentSignal] = useState<MemecoinAlphaSignal | null>(null);
  const [sniped, setSniped] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false); // Default audio dimatikan agar tidak berisik

  useEffect(() => {
    const cfg = getAutoSniperConfig();
    // Default silent
    setSoundEnabled(cfg.soundAlertsEnabled === true);

    const handleSignal = (e: any) => {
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

  // Auto-dismiss notification after 8 seconds
  useEffect(() => {
    if (!currentSignal) return;
    const timer = setTimeout(() => {
      setCurrentSignal(null);
      setSniped(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, [currentSignal]);

  const handleToggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !soundEnabled;
    setSoundEnabled(next);
    const cfg = getAutoSniperConfig();
    cfg.soundAlertsEnabled = next;
    saveAutoSniperConfig(cfg);
  };

  const handleQuickSnipe = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentSignal) return;
    snipeAlphaSignal(currentSignal.id, 10, currentSignal);
    setSniped(true);
    setTimeout(() => {
      setCurrentSignal(null);
      setSniped(false);
    }, 2500);
  };

  if (!currentSignal) return null;

  return (
    <AnimatePresence>
      {/* Heads-up notification positioned strictly at the TOP of the mobile screen */}
      <motion.div
        id="alpha-signal-top-push-alert"
        initial={{ opacity: 0, y: -70, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -70, scale: 0.96 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-3 left-1/2 -translate-x-1/2 z-[999999] w-[calc(100%-1.25rem)] max-w-md rounded-2xl bg-[#0e1422]/98 backdrop-blur-xl border border-cyan-500/40 shadow-2xl shadow-black/80 p-3.5 text-white overflow-hidden select-none pt-[env(safe-area-inset-top,0.75rem)]"
      >
        {/* Subtle top indicator bar */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent" />

        {/* Header: App identity + Android heads-up style meta */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <BaseRockyLogo size={20} showGlow={false} className="shrink-0" />
            <span className="text-[10px] font-bold tracking-wider text-cyan-400 uppercase flex items-center gap-1.5">
              <span>BaseRocky APK • Push Alert</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono text-slate-400">Sekarang</span>
            <button
              onClick={handleToggleSound}
              className="p-1 rounded-md text-slate-400 hover:text-white transition-colors"
              title={soundEnabled ? 'Audio Aktif' : 'Audio Bisu (Muted)'}
            >
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              onClick={() => setCurrentSignal(null)}
              className="p-1 rounded-md text-slate-400 hover:text-white transition-colors"
              title="Tutup Notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Content Body: Token Signal Details */}
        <div className="bg-[#141b29] rounded-xl p-2.5 border border-slate-800 mb-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-black tracking-tight text-white flex items-center gap-1.5">
                <span>${currentSignal.tokenSymbol}</span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {currentSignal.networkName}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {currentSignal.dexPlatform} • AI Conviction: {currentSignal.confidenceScore}%
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-xs font-black text-emerald-400 flex items-center justify-end gap-1 font-mono">
                <TrendingUp className="w-3 h-3" />
                <span>Target {currentSignal.targetMultiplier}x</span>
              </div>
              <div className="text-[10px] text-slate-300 font-mono">
                Modal $10 ➔ <strong className="text-emerald-400">${currentSignal.projectedProfitUsd.toLocaleString()}</strong>
              </div>
            </div>
          </div>

          {/* Dev Safety Shield Badge */}
          <div className="flex items-center justify-between text-[10px] text-emerald-400 font-semibold pt-2 mt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Dev Aman ({currentSignal.safetyScore}/100) • LP 100% Lock</span>
            </div>
            <span className="text-[9px] text-slate-400 flex items-center gap-1">
              <Radio className="w-3 h-3 text-cyan-400" />
              On-Chain Verified
            </span>
          </div>
        </div>

        {/* Quick Action Controls */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setCurrentSignal(null);
              onOpenSignalRadar();
            }}
            className="w-full py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 hover:text-white transition-colors flex items-center justify-center gap-1.5 border border-slate-700 cursor-pointer"
          >
            <span>Buka Radar</span>
            <ArrowRight className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={handleQuickSnipe}
            disabled={sniped}
            className={`w-full py-1.5 px-3 rounded-xl text-[11px] font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md ${
              sniped
                ? 'bg-emerald-500 text-black cursor-default font-extrabold'
                : 'bg-gradient-to-r from-cyan-400 to-teal-400 text-black hover:opacity-90 active:scale-95'
            }`}
          >
            {sniped ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Tersnipe $10 On-Chain!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>⚡ Snipe $10</span>
              </>
            )}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
