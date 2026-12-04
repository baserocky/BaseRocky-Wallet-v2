import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { pulseIndexService, USER_RTP_OVERRIDES_UPDATED_EVENT } from '../services/pulseIndexService';
import {
  limboService,
  LimboCurrencyMode,
  LimboRoundRecord,
  LimboFairSeeds,
  LIMBO_MIN_MULTIPLIER,
  LIMBO_CONFIG_UPDATED_EVENT,
  clampLimboMultiplier,
  computeLimboWinChancePercent,
  computeLimboTargetFromChance,
  formatLimboMultiplier
} from '../services/limboService';
import { ArcadeGameTarget } from './KenoGameModal';
import { LimboConfig, NetworkId, UserGameRtpOverride } from '../types';
import confetti from 'canvas-confetti';
import {
  X,
  Volume2,
  VolumeX,
  Wallet as WalletIcon,
  ChevronDown,
  Zap,
  ShieldCheck,
  History,
  RotateCcw,
  Check,
  Play,
  Square,
  BarChart3,
  TimerReset,
  Rocket
} from 'lucide-react';

interface LimboGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: ArcadeGameTarget) => void;
}

const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;

const QUICK_TARGET_PRESETS = [1.5, 2, 5, 10, 100, 1000, 1_000_000] as const;

export const LimboGameModal: React.FC<LimboGameModalProps> = ({
  isOpen,
  onClose,
  onOpenDeposit,
  onSwitchGame
}) => {
  const {
    activeAccount,
    activeNetworkId,
    tokens,
    getAccountBalances,
    getTokenBalance,
    manualAdjustUserBalance,
    refreshBalances,
    qrisConfig,
    showToast,
    settings,
    language
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';
  const idrPerUsd =
    Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000
      ? Number(qrisConfig.exchangeRateIdrPerUsd)
      : 16350;

  // Admin-configured Limbo RTP & rules
  const [limboConfig, setLimboConfig] = useState<LimboConfig>(() => limboService.getConfig());
  const limboConfigRef = useRef<LimboConfig>(limboConfig);
  limboConfigRef.current = limboConfig;

  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const userOverrideRef = useRef<UserGameRtpOverride | null>(userOverride);
  userOverrideRef.current = userOverride;

  // Balances (IDR / USDT / DEMO)
  const [balanceTick, setBalanceTick] = useState(0);
  const [demoBalanceIdr, setDemoBalanceIdr] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(DEMO_BALANCE_STORAGE_KEY);
      if (raw !== null) {
        const val = Number(raw);
        if (Number.isFinite(val) && val >= 0) return val;
      }
    } catch {
      // ignore
    }
    return DEFAULT_DEMO_IDR;
  });

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_BALANCE_STORAGE_KEY, String(demoBalanceIdr));
    } catch {
      // ignore
    }
  }, [demoBalanceIdr]);

  const realBalances = useMemo(() => {
    const addr = activeAccount?.address;
    let idrBal = 0;
    let usdtBal = 0;
    let idrNet: NetworkId = activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId;
    let usdtNet: NetworkId = activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId;

    if (addr) {
      const accBals = getAccountBalances(addr);
      for (const [netId, netMap] of Object.entries(accBals || {})) {
        if (!netMap || typeof netMap !== 'object') continue;
        const rawIdr = parseFloat(String((netMap as Record<string, string>)['IDR'] || '0'));
        if (Number.isFinite(rawIdr) && rawIdr > idrBal) {
          idrBal = rawIdr;
          idrNet = netId as NetworkId;
        }
        const rawUsdt = parseFloat(String((netMap as Record<string, string>)['USDT'] || '0'));
        if (Number.isFinite(rawUsdt) && rawUsdt > usdtBal) {
          usdtBal = rawUsdt;
          usdtNet = netId as NetworkId;
        }
      }
    }

    for (const tok of tokens || []) {
      const sym = String(tok.symbol || '').toUpperCase();
      if (sym !== 'IDR' && sym !== 'USDT') continue;
      const stored = getTokenBalance(tok);
      const val = parseFloat(stored || tok.balance || '0');
      if (!Number.isFinite(val)) continue;
      if (sym === 'IDR' && val > idrBal) {
        idrBal = val;
        idrNet = (tok.networkId as NetworkId) || idrNet;
      }
      if (sym === 'USDT' && val > usdtBal) {
        usdtBal = val;
        usdtNet = (tok.networkId as NetworkId) || usdtNet;
      }
    }

    return {
      idr: Math.max(0, idrBal),
      idrNet,
      usdt: Math.max(0, usdtBal),
      usdtNet
    };
  }, [activeAccount?.address, activeNetworkId, getAccountBalances, getTokenBalance, tokens, balanceTick]);

  const [currencyMode, setCurrencyMode] = useState<LimboCurrencyMode>(() => {
    if (realBalances.idr >= 100) return 'IDR';
    if (realBalances.usdt >= 0.05) return 'USDT';
    return 'DEMO';
  });
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);

  const activeBalance = useMemo(() => {
    if (currencyMode === 'IDR') return realBalances.idr;
    if (currencyMode === 'USDT') return realBalances.usdt;
    return demoBalanceIdr;
  }, [currencyMode, realBalances, demoBalanceIdr]);

  const activeBalanceRef = useRef(activeBalance);
  activeBalanceRef.current = activeBalance;

  // Listen to Limbo config & per-user RTP override updates
  useEffect(() => {
    if (!isOpen) return;
    setLimboConfig(limboService.getConfig());
    setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));

    const onCfgUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<LimboConfig>).detail;
      setLimboConfig(detail || limboService.getConfig());
    };
    const onOvUpdate = () => {
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    };

    window.addEventListener(LIMBO_CONFIG_UPDATED_EVENT, onCfgUpdate);
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    return () => {
      window.removeEventListener(LIMBO_CONFIG_UPDATED_EVENT, onCfgUpdate);
      window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    };
  }, [isOpen, activeAccount?.address]);

  // Backend activity heartbeat & latest server Limbo config sync
  useEffect(() => {
    const addr = activeAccount?.address;
    if (!isOpen || !addr) return;
    let cancelled = false;
    const ping = async () => {
      const res = await pulseIndexService.reportGameActivity({
        userAddress: addr,
        gameType: 'limbo',
        event: 'heartbeat'
      });
      if (cancelled || !res) return;
      if (res.userOverride) setUserOverride(res.userOverride);
      if (res.limboConfig) setLimboConfig(res.limboConfig);
    };
    void ping();
    const timer = window.setInterval(() => {
      void ping();
    }, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      void pulseIndexService.reportGameActivity({
        userAddress: addr,
        gameType: 'limbo',
        event: 'idle',
        activeBet: null
      });
    };
  }, [isOpen, activeAccount?.address]);

  // Limbo Game Inputs & State
  const [targetInput, setTargetInput] = useState<string>('2.00');
  const [winChanceInput, setWinChanceInput] = useState<string>(() =>
    computeLimboWinChancePercent(2.0, limboConfig.rtpPercent).toFixed(8)
  );
  const lastEditedFieldRef = useRef<'target' | 'chance'>('target');

  const [betMode, setBetMode] = useState<'manual' | 'auto'>('manual');
  const [betInput, setBetInput] = useState<string>('5000');
  const [instantMode, setInstantMode] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [displayMultiplier, setDisplayMultiplier] = useState<number>(1.0);
  const [lastRound, setLastRound] = useState<LimboRoundRecord | null>(null);
  const [recentPills, setRecentPills] = useState<
    { id: string; mult: number; isWin: boolean }[]
  >([]);

  // Auto-Bet Controls (Matches Keno & Plinko 1:1)
  const [autoTotalBets, setAutoTotalBets] = useState<string>('0');
  const [advancedAutoEnabled, setAdvancedAutoEnabled] = useState<boolean>(false);
  const [onWinMode, setOnWinMode] = useState<'reset' | 'increase'>('reset');
  const [onWinPct, setOnWinPct] = useState<string>('0');
  const [onLossMode, setOnLossMode] = useState<'reset' | 'increase'>('reset');
  const [onLossPct, setOnLossPct] = useState<string>('0');
  const [stopOnProfitInput, setStopOnProfitInput] = useState<string>('0.00');
  const [stopOnLossInput, setStopOnLossInput] = useState<string>('0.00');
  const [autoRemaining, setAutoRemaining] = useState<number>(0);
  const [isAutoRunning, setIsAutoRunning] = useState<boolean>(false);
  const autoRunningRef = useRef<boolean>(false);
  autoRunningRef.current = isAutoRunning;

  // Footer info drawer (Stats / History / Fairness)
  const [activeInfoTab, setActiveInfoTab] = useState<'none' | 'history' | 'fairness' | 'stats'>('none');
  const [history, setHistory] = useState<LimboRoundRecord[]>(() => limboService.loadHistory());
  const [seeds, setSeeds] = useState<LimboFairSeeds>(() => limboService.loadSeeds());
  const [customClientSeed, setCustomClientSeed] = useState<string>(seeds.clientSeed);
  const [copiedHash, setCopiedHash] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const animRafRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const instantRef = useRef(instantMode);
  instantRef.current = instantMode;

  const effectiveRtpForDisplay = useMemo(() => {
    if (userOverride && userOverride.controlMode === 'auto_rtp' && Number(userOverride.rtpPercent) > 0) {
      return Number(userOverride.rtpPercent);
    }
    return limboConfig.rtpPercent || 99.0;
  }, [limboConfig.rtpPercent, userOverride]);

  const effectiveRtpRef = useRef(effectiveRtpForDisplay);
  effectiveRtpRef.current = effectiveRtpForDisplay;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (animRafRef.current) window.cancelAnimationFrame(animRafRef.current);
    };
  }, []);

  // Stationary scroll-lock when modal opens
  useEffect(() => {
    if (!isOpen) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      setIsRolling(false);
      if (animRafRef.current) window.cancelAnimationFrame(animRafRef.current);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    void limboService.ensureHashedSeeds().then(s => {
      if (mountedRef.current) {
        setSeeds(s);
        setCustomClientSeed(s.clientSeed);
      }
    });

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Keep Win Chance synced if Admin updates RTP while user stays on target mode
  useEffect(() => {
    if (lastEditedFieldRef.current !== 'target') return;
    const raw = parseFloat(targetInput.replace(/,/g, '.'));
    if (!Number.isFinite(raw) || raw < LIMBO_MIN_MULTIPLIER) return;
    const clamped = clampLimboMultiplier(raw, limboConfig.maxMultiplier);
    setWinChanceInput(computeLimboWinChancePercent(clamped, effectiveRtpForDisplay).toFixed(8));
  }, [effectiveRtpForDisplay, limboConfig.maxMultiplier, targetInput]);

  // Keep sensible default bet when switching currency
  useEffect(() => {
    if (currencyMode === 'USDT') {
      setBetInput(prev => {
        const val = parseFloat(prev);
        if (!Number.isFinite(val) || val === 0 || val >= 100) return '0.10';
        return prev;
      });
    } else {
      setBetInput(prev => {
        const val = parseFloat(prev);
        if (!Number.isFinite(val) || val === 0 || (val > 0 && val < 50)) return '5000';
        return prev;
      });
    }
  }, [currencyMode]);

  const parsedTarget = useMemo(() => {
    const clean = targetInput.replace(/,/g, '.').trim();
    const num = parseFloat(clean);
    if (!Number.isFinite(num)) return 2.0;
    return clampLimboMultiplier(num, limboConfig.maxMultiplier);
  }, [targetInput, limboConfig.maxMultiplier]);

  const parsedBet = useMemo(() => {
    const clean = betInput.replace(/,/g, '.').trim();
    const num = parseFloat(clean);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }, [betInput]);

  const equivalentDisplay = useMemo(() => {
    if (currencyMode === 'USDT') {
      const idrEq = Math.round(parsedBet * idrPerUsd);
      return `Rp ${idrEq.toLocaleString('id-ID')}`;
    }
    const usdtEq = parsedBet / idrPerUsd;
    return `${usdtEq.toFixed(8)} USDT`;
  }, [currencyMode, parsedBet, idrPerUsd]);

  const handleTargetChange = (rawVal: string) => {
    lastEditedFieldRef.current = 'target';
    setTargetInput(rawVal);
    const num = parseFloat(rawVal.replace(/,/g, '.'));
    if (Number.isFinite(num) && num >= LIMBO_MIN_MULTIPLIER) {
      const clamped = clampLimboMultiplier(num, limboConfig.maxMultiplier);
      setWinChanceInput(computeLimboWinChancePercent(clamped, effectiveRtpForDisplay).toFixed(8));
    }
  };

  const handleTargetBlur = () => {
    const clamped = parsedTarget;
    setTargetInput(clamped >= 100 ? String(Math.round(clamped * 100) / 100) : clamped.toFixed(2));
    setWinChanceInput(computeLimboWinChancePercent(clamped, effectiveRtpForDisplay).toFixed(8));
  };

  const handleWinChanceChange = (rawVal: string) => {
    lastEditedFieldRef.current = 'chance';
    setWinChanceInput(rawVal);
    const num = parseFloat(rawVal.replace(/,/g, '.'));
    if (Number.isFinite(num) && num > 0) {
      const nextTarget = computeLimboTargetFromChance(
        num,
        effectiveRtpForDisplay,
        limboConfig.maxMultiplier
      );
      setTargetInput(nextTarget >= 100 ? String(nextTarget) : nextTarget.toFixed(2));
    }
  };

  const handleWinChanceBlur = () => {
    const num = parseFloat(winChanceInput.replace(/,/g, '.'));
    const nextTarget = computeLimboTargetFromChance(
      Number.isFinite(num) && num > 0 ? num : 49.5,
      effectiveRtpForDisplay,
      limboConfig.maxMultiplier
    );
    setTargetInput(nextTarget >= 100 ? String(nextTarget) : nextTarget.toFixed(2));
    setWinChanceInput(computeLimboWinChancePercent(nextTarget, effectiveRtpForDisplay).toFixed(8));
  };

  // WebAudio Sound Effects
  const playSound = useCallback(
    (kind: 'click' | 'roll' | 'win' | 'bigwin' | 'loss') => {
      if (!soundEnabled) return;
      try {
        if (!audioCtxRef.current) {
          const Ctx = window.AudioContext || (window as any).webkitAudioContext;
          if (Ctx) audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current;
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();

        const now = ctx.currentTime;
        const tone = (
          type: OscillatorType,
          f0: number,
          f1: number,
          t0: number,
          dur: number,
          vol: number
        ) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.setValueAtTime(f0, t0);
          if (f1 > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
          gain.gain.setValueAtTime(vol, t0);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          osc.start(t0);
          osc.stop(t0 + dur);
          osc.onended = () => {
            try {
              osc.disconnect();
              gain.disconnect();
            } catch {
              // ignore
            }
          };
        };

        if (kind === 'click') {
          tone('sine', 620, 800, now, 0.04, 0.045);
        } else if (kind === 'roll') {
          tone('sine', 420, 740, now, 0.14, 0.04);
        } else if (kind === 'win') {
          [587.33, 739.99, 880].forEach((f, i) => {
            tone('triangle', f, f * 1.01, now + i * 0.045, 0.14, 0.075);
          });
        } else if (kind === 'bigwin') {
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            tone('triangle', f, f * 1.02, now + i * 0.05, 0.22, 0.1);
          });
        } else if (kind === 'loss') {
          tone('sine', 290, 195, now, 0.095, 0.045);
        }
      } catch {
        // ignore audio errors
      }
    },
    [soundEnabled]
  );

  const playSoundRef = useRef(playSound);
  playSoundRef.current = playSound;

  // Balance delta adjuster
  const applyBalanceDelta = useCallback(
    async (mode: LimboCurrencyMode, delta: number, note: string) => {
      if (mode === 'DEMO') {
        setDemoBalanceIdr(prev => Math.max(0, Math.round(prev + delta)));
        return;
      }
      if (!activeAccount?.address) return;
      const netId = mode === 'IDR' ? realBalances.idrNet : realBalances.usdtNet;
      try {
        await manualAdjustUserBalance(activeAccount.address, netId, mode, delta, note);
        if (typeof refreshBalances === 'function') {
          refreshBalances();
        }
        setBalanceTick(v => v + 1);
      } catch (err) {
        console.warn('Limbo balance update warning:', err);
      }
    },
    [activeAccount?.address, manualAdjustUserBalance, realBalances.idrNet, realBalances.usdtNet, refreshBalances]
  );

  const applyBalanceDeltaRef = useRef(applyBalanceDelta);
  applyBalanceDeltaRef.current = applyBalanceDelta;

  const formatBalanceText = (val: number, mode: LimboCurrencyMode) => {
    if (mode === 'USDT') {
      return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    }
    return Math.round(val).toLocaleString('id-ID');
  };

  const formatMoneyWithUnit = (val: number, mode: LimboCurrencyMode) => {
    if (mode === 'USDT') {
      const abs = Math.abs(val);
      const dec = abs > 0 && abs < 1 ? 4 : 2;
      const sign = val < 0 ? '-' : '';
      return `${sign}$${abs.toFixed(dec)} USDT`;
    }
    const rounded = Math.round(val);
    const sign = rounded < 0 ? '-' : '';
    return `${sign}Rp ${Math.abs(rounded).toLocaleString('id-ID')}`;
  };

  const adjustBet = (factor: 'half' | 'double') => {
    if (isAutoRunning || isRolling) return;
    playSound('click');
    NativeBridge.hapticFeedback('light');
    const fallbackBase = currencyMode === 'USDT' ? 0.1 : 1000;
    const base = parsedBet > 0 ? parsedBet : fallbackBase;
    const next = factor === 'half' ? base / 2 : base * 2;
    const minVal = currencyMode === 'USDT' ? 0.01 : 100;
    const clamped = Math.min(
      activeBalance > 0 ? activeBalance : next,
      Math.max(minVal, next)
    );
    if (currencyMode === 'USDT') {
      setBetInput(String(Math.round(clamped * 10000) / 10000));
    } else {
      setBetInput(String(Math.round(clamped)));
    }
  };

  // Smooth exponential counter animation to rolled multiplier
  const animateMultiplierTo = useCallback(
    (targetVal: number, startVal: number): Promise<void> => {
      if (animRafRef.current) window.cancelAnimationFrame(animRafRef.current);
      if (instantRef.current) {
        setDisplayMultiplier(targetVal);
        return Promise.resolve();
      }
      return new Promise<void>(resolve => {
        const dur = 240;
        const t0 = performance.now();
        const safeStart = Math.max(1.0, startVal);
        const safeTarget = Math.max(1.0, targetVal);

        const step = (now: number) => {
          if (!mountedRef.current) {
            resolve();
            return;
          }
          const progress = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - progress, 3);
          const cur = safeStart + (safeTarget - safeStart) * eased;
          setDisplayMultiplier(Math.round(cur * 100) / 100);
          if (progress < 1) {
            animRafRef.current = window.requestAnimationFrame(step);
          } else {
            setDisplayMultiplier(safeTarget);
            resolve();
          }
        };
        animRafRef.current = window.requestAnimationFrame(step);
      });
    },
    []
  );

  // Execute Single Roll
  const executeSingleRoll = useCallback(
    async (overrideBetAmount?: number): Promise<LimboRoundRecord | null> => {
      if (limboConfigRef.current.enabled === false) {
        showToast({
          type: 'warning',
          title: isId ? 'Limbo Sedang Dijeda' : 'Limbo Temporarily Paused',
          message: isId
            ? 'Permainan Limbo sedang dinonaktifkan sementara oleh Admin.'
            : 'Limbo game is temporarily disabled by admin.'
        });
        return null;
      }

      if (userOverrideRef.current?.isBlocked) {
        showToast({
          type: 'error',
          title: isId ? 'Akses Permainan Dibatasi' : 'Access Restricted',
          message: isId
            ? 'Akun Anda sedang dibatasi sementara oleh admin.'
            : 'Your account is temporarily restricted.'
        });
        return null;
      }

      const activeBetAmt = overrideBetAmount !== undefined ? overrideBetAmount : parsedBet;
      const minBet = currencyMode === 'USDT' ? 0.01 : 100;
      if (!Number.isFinite(activeBetAmt) || activeBetAmt < minBet) {
        showToast({
          type: 'warning',
          title: isId ? 'Nominal Terlalu Kecil' : 'Bet Too Small',
          message: isId
            ? `Minimal taruhan ${currencyMode === 'USDT' ? '0.01 USDT' : 'Rp 100'}.`
            : `Minimum bet is ${currencyMode === 'USDT' ? '0.01 USDT' : 'Rp 100'}.`
        });
        return null;
      }

      if (activeBetAmt > activeBalanceRef.current) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance',
          message: isId
            ? `Saldo ${currencyMode} Anda tidak mencukupi. Isi saldo atau gunakan mode DEMO.`
            : `Insufficient ${currencyMode} balance. Deposit or switch to DEMO mode.`
        });
        return null;
      }

      const cleanTarget = clampLimboMultiplier(parsedTarget, limboConfigRef.current.maxMultiplier);
      setIsRolling(true);
      if (!instantRef.current) {
        playSoundRef.current('roll');
      }
      NativeBridge.hapticFeedback('light');

      await applyBalanceDeltaRef.current(
        currencyMode,
        -activeBetAmt,
        `Limbo Bet Target ${formatLimboMultiplier(cleanTarget)}`
      );

      const { round, nextSeeds } = await limboService.executeRoll({
        targetMultiplier: cleanTarget,
        betAmount: activeBetAmt,
        currency: currencyMode,
        config: limboConfigRef.current,
        userOverride: userOverrideRef.current
      });

      if (!mountedRef.current) return null;
      setSeeds(nextSeeds);

      await animateMultiplierTo(round.rolledMultiplier, 1.0);
      if (!mountedRef.current) return null;

      if (round.payout > 0) {
        await applyBalanceDeltaRef.current(
          round.currency,
          round.payout,
          `Limbo Win ${formatLimboMultiplier(round.targetMultiplier)} (Roll ${formatLimboMultiplier(round.rolledMultiplier)})`
        );
      }

      setLastRound(round);
      setRecentPills(prev => [
        { id: round.id, mult: round.rolledMultiplier, isWin: round.isWin },
        ...prev
      ].slice(0, 5));
      setHistory(prev => {
        const next = [round, ...prev].slice(0, 120);
        limboService.saveHistory(next);
        return next;
      });
      setIsRolling(false);

      if (round.isWin && round.targetMultiplier >= 10) {
        playSoundRef.current('bigwin');
        NativeBridge.hapticFeedback('success');
        try {
          confetti({
            particleCount: 55,
            spread: 68,
            origin: { y: 0.45 },
            colors: ['#00e701', '#38bdf8', '#fbbf24', '#ffffff']
          });
        } catch {
          // ignore
        }
      } else if (round.isWin) {
        playSoundRef.current('win');
        NativeBridge.hapticFeedback('light');
      } else {
        playSoundRef.current('loss');
      }

      // Sync stats & RTP to server + update local mirror stats
      const toIdr = (v: number) => (round.currency === 'USDT' ? v * idrPerUsd : v);
      limboService.saveConfig({
        ...limboConfigRef.current,
        totalRounds: limboConfigRef.current.totalRounds + 1,
        totalWins: limboConfigRef.current.totalWins + (round.isWin ? 1 : 0),
        totalLosses: limboConfigRef.current.totalLosses + (round.isWin ? 0 : 1),
        totalVolumeIdr: limboConfigRef.current.totalVolumeIdr + toIdr(round.betAmount),
        totalPayoutIdr: limboConfigRef.current.totalPayoutIdr + toIdr(round.payout),
        updatedAt: Date.now()
      });

      if (activeAccount?.address) {
        void pulseIndexService
          .reportGameActivity({
            userAddress: activeAccount.address,
            gameType: 'limbo',
            event: 'limbo_roll',
            activeBet: null,
            settledRound: {
              id: round.id,
              gameType: 'limbo',
              indexLabel: `Limbo ${formatLimboMultiplier(round.targetMultiplier)}`,
              currency: round.currency,
              betAmount: round.betAmount,
              payout: round.payout,
              pnl: round.pnl,
              houseFee: round.houseFee,
              multiplier: round.rolledMultiplier,
              networkId: round.currency === 'USDT' ? realBalances.usdtNet : realBalances.idrNet,
              outcome: round.isWin ? 'win' : 'loss',
              timestamp: round.timestamp,
              volumeIdr: toIdr(round.betAmount),
              payoutIdr: toIdr(round.payout)
            }
          })
          .then(res => {
            if (res?.userOverride) setUserOverride(res.userOverride);
            if (res?.limboConfig) setLimboConfig(res.limboConfig);
          });
      }

      return round;
    },
    [
      activeAccount?.address,
      animateMultiplierTo,
      currencyMode,
      idrPerUsd,
      isId,
      parsedBet,
      parsedTarget,
      realBalances.idrNet,
      realBalances.usdtNet,
      showToast
    ]
  );

  const handleManualRoll = () => {
    if (isRolling || isAutoRunning) return;
    void executeSingleRoll();
  };

  const handleToggleAutoBet = async () => {
    if (isAutoRunning) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      return;
    }

    const totalCount = Math.max(0, Math.floor(parseFloat(autoTotalBets) || 0));
    const baseBetSnapshot = parsedBet;
    let currentAutoBet = baseBetSnapshot;
    const stopProfit = Math.max(0, parseFloat(stopOnProfitInput.replace(/,/g, '.')) || 0);
    const stopLoss = Math.max(0, parseFloat(stopOnLossInput.replace(/,/g, '.')) || 0);
    const winIncPct = Math.max(0, parseFloat(onWinPct.replace(/,/g, '.')) || 0);
    const lossIncPct = Math.max(0, parseFloat(onLossPct.replace(/,/g, '.')) || 0);

    setIsAutoRunning(true);
    autoRunningRef.current = true;
    const isInfinite = totalCount <= 0;
    let remaining = isInfinite ? Infinity : totalCount;
    let cumulativePnl = 0;
    setAutoRemaining(isInfinite ? 0 : remaining);

    while (autoRunningRef.current && remaining > 0 && mountedRef.current) {
      const settled = await executeSingleRoll(currentAutoBet);
      if (!settled || !autoRunningRef.current || !mountedRef.current) break;

      cumulativePnl += settled.pnl;

      if (!isInfinite) {
        remaining -= 1;
        setAutoRemaining(remaining);
      }
      if (remaining <= 0) break;

      if (advancedAutoEnabled) {
        if (stopProfit > 0 && cumulativePnl >= stopProfit) {
          showToast({
            type: 'success',
            title: isId ? 'Target Profit Tercapai' : 'Stop on Profit Triggered',
            message: isId
              ? `Taruhan otomatis berhenti pada profit +${formatMoneyWithUnit(cumulativePnl, currencyMode)}.`
              : `Autobet stopped at profit +${formatMoneyWithUnit(cumulativePnl, currencyMode)}.`
          });
          break;
        }
        if (stopLoss > 0 && -cumulativePnl >= stopLoss) {
          showToast({
            type: 'info',
            title: isId ? 'Batas Kalah Tercapai' : 'Stop on Loss Triggered',
            message: isId
              ? 'Taruhan otomatis berhenti karena mencapai batas kerugian.'
              : 'Autobet stopped after reaching loss limit.'
          });
          break;
        }

        const isWin = settled.isWin;
        let nextBet = currentAutoBet;
        if (isWin) {
          nextBet = onWinMode === 'reset' ? baseBetSnapshot : currentAutoBet * (1 + winIncPct / 100);
        } else {
          nextBet = onLossMode === 'reset' ? baseBetSnapshot : currentAutoBet * (1 + lossIncPct / 100);
        }
        const formattedNext =
          currencyMode === 'USDT'
            ? Math.max(0.01, Math.round(nextBet * 10000) / 10000)
            : Math.max(100, Math.round(nextBet));
        currentAutoBet = formattedNext;
        setBetInput(String(formattedNext));
      }

      await new Promise(r => setTimeout(r, instantRef.current ? 75 : 210));
    }

    if (mountedRef.current) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      setAutoRemaining(0);
    }
  };

  const sessionStats = useMemo(() => {
    const total = history.length;
    const wins = history.filter(r => r.isWin).length;
    const bestMult = history.reduce((m, r) => (r.isWin ? Math.max(m, r.targetMultiplier) : m), 0);
    const netIdr = history.reduce(
      (acc, r) => acc + (r.currency === 'USDT' ? r.pnl * idrPerUsd : r.pnl),
      0
    );
    return {
      total,
      wins,
      winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
      bestMult,
      netIdr
    };
  }, [history, idrPerUsd]);

  if (!isOpen) return null;

  const multiplierTextColor = isRolling
    ? 'text-white'
    : lastRound
    ? lastRound.isWin
      ? 'text-[#00e701]'
      : 'text-[#ef4444]'
    : 'text-white';

  return (
    <div className="fixed inset-0 z-50 bg-[#0b161f] text-slate-100 flex flex-col overflow-hidden select-none overscroll-none touch-manipulation">
      {/* 1. Compact Header Bar */}
      <header className="shrink-0 bg-[#0f212e] border-b border-[#1d3444] px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,12px))]">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Game Brand + Unified 5-Game Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00e701] to-[#1475e1] flex items-center justify-center shadow-md shrink-0">
              <Rocket className="w-4 h-4 text-[#07151f]" />
            </div>
            <div className="hidden sm:block min-w-0">
              <span className="text-sm font-black tracking-tight text-white block leading-none">
                Limbo
              </span>
              {onSwitchGame && (
                <div className="hidden sm:flex items-center gap-1 mt-1">
                  {(
                    [
                      { id: 'slot', label: 'Slot' },
                      { id: 'pulse', label: 'Pulse' },
                      { id: 'keno', label: 'Keno' },
                      { id: 'plinko', label: 'Plinko' },
                      { id: 'limbo', label: 'Limbo' }
                    ] as const
                  ).map(item => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isAutoRunning || isRolling}
                      onClick={() => {
                        if (item.id !== 'limbo') onSwitchGame(item.id);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                        item.id === 'limbo'
                          ? 'bg-[#1475e1] text-white'
                          : 'text-slate-400 hover:text-white hover:bg-[#1a2c38]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Center: Currency & Balance Pill */}
          <div className="relative flex items-center bg-[#091620] border border-[#22394a] rounded-xl p-0.5 shadow-inner">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setShowCurrencyMenu(v => !v);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#142a3a] transition-colors min-h-[36px] cursor-pointer"
            >
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black shrink-0 ${
                  currencyMode === 'USDT'
                    ? 'bg-emerald-500 text-black'
                    : currencyMode === 'DEMO'
                    ? 'bg-[#00f0ff] text-black'
                    : 'bg-teal-400 text-black'
                }`}
              >
                {currencyMode === 'USDT' ? '₮' : currencyMode === 'DEMO' ? 'D' : 'Rp'}
              </span>
              <span className="text-xs font-extrabold text-white font-mono tabular-nums whitespace-nowrap">
                {currencyMode === 'DEMO' ? 'DEMO' : currencyMode} {formatBalanceText(activeBalance, currencyMode)}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                playSound('click');
                if (currencyMode === 'DEMO') {
                  setDemoBalanceIdr(DEFAULT_DEMO_IDR);
                  showToast({
                    type: 'success',
                    title: isId ? 'Saldo Demo Diisi Ulang' : 'Demo Balance Reset',
                    message: 'Saldo DEMO dikembalikan ke Rp 1.000.000.'
                  });
                } else if (onOpenDeposit) {
                  onClose();
                  onOpenDeposit();
                }
              }}
              title={currencyMode === 'DEMO' ? 'Reset Saldo Demo' : 'Deposit'}
              className="w-9 h-9 rounded-lg bg-[#1475e1] hover:bg-[#1e84f5] active:scale-95 text-white flex items-center justify-center transition-all shrink-0 cursor-pointer"
            >
              <WalletIcon className="w-4 h-4" />
            </button>

            {showCurrencyMenu && (
              <div className="absolute top-full left-0 mt-1.5 w-60 bg-[#0f212e] border border-[#243d4f] rounded-xl shadow-2xl p-1.5 z-40">
                {(['IDR', 'USDT', 'DEMO'] as LimboCurrencyMode[]).map(mode => {
                  const val =
                    mode === 'IDR' ? realBalances.idr : mode === 'USDT' ? realBalances.usdt : demoBalanceIdr;
                  const active = currencyMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        playSound('click');
                        setCurrencyMode(mode);
                        setShowCurrencyMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        active ? 'bg-[#1a3345] text-white font-bold' : 'text-slate-300 hover:bg-[#152a38]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold">{mode}</span>
                        <span className="text-[10px] text-slate-400">
                          {mode === 'DEMO' ? (isId ? 'Latihan' : 'Practice') : isId ? 'Dompet' : 'Wallet'}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[#00f0ff]">
                        {formatBalanceText(val, mode)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Instant, Sound, Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setInstantMode(v => !v);
              }}
              title={isId ? 'Mode Cepat (Instan)' : 'Instant Mode'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                instantMode
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-[#091620] hover:bg-[#152a38] border-[#1d3444] text-slate-400'
              }`}
            >
              <Zap className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled(s => !s)}
              aria-label="Toggle Sound"
              className="w-9 h-9 rounded-xl bg-[#091620] hover:bg-[#152a38] border border-[#1d3444] flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#00f0ff]" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playSound('click');
                onClose();
              }}
              aria-label="Tutup Permainan"
              className="w-9 h-9 rounded-xl bg-[#091620] hover:bg-[#1b3140] border border-[#1d3444] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile 5-Game Switcher Strip */}
        {onSwitchGame && (
          <div className="sm:hidden max-w-5xl mx-auto mt-2 grid grid-cols-5 gap-1 bg-[#091620] p-1 rounded-xl border border-[#1a2f3e]">
            {(
              [
                { id: 'slot', label: 'Slot' },
                { id: 'pulse', label: 'Pulse' },
                { id: 'keno', label: 'Keno' },
                { id: 'plinko', label: 'Plinko' },
                { id: 'limbo', label: 'Limbo' }
              ] as const
            ).map(item => (
              <button
                key={item.id}
                type="button"
                disabled={isAutoRunning || isRolling}
                onClick={() => {
                  if (item.id !== 'limbo') onSwitchGame(item.id);
                }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 truncate ${
                  item.id === 'limbo'
                    ? 'bg-[#1475e1] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* 2. Main Scrollable Workspace (Stationary Layout Anchor) */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none] px-3 py-3">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 pb-6">
          {/* Board Section (Top on Mobile, Right 7 cols on Desktop) */}
          <div className="lg:col-span-7 lg:order-2 bg-[#0f212e] border border-[#1c3344] rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-3 shadow-2xl h-[300px] sm:h-[360px] lg:h-[420px] relative overflow-hidden">
            {/* Top Bar: Recent Multiplier Pills & Quick Instant Toggle */}
            <div className="flex items-center justify-between gap-2 shrink-0 min-h-[36px]">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
                {recentPills.length === 0 ? (
                  <span className="px-2.5 py-1 rounded-full bg-[#1a2c38] border border-[#243c4d] text-[11px] font-bold font-mono text-slate-400">
                    Maks {limboConfig.maxMultiplier.toLocaleString('id-ID')}× · RTP {effectiveRtpForDisplay.toFixed(1)}%
                  </span>
                ) : (
                  recentPills.map(item => (
                    <span
                      key={item.id}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold font-mono tabular-nums border shrink-0 ${
                        item.isWin
                          ? 'bg-[#00e701]/15 border-[#00e701]/50 text-[#00e701]'
                          : 'bg-[#1a2c38] border-[#284154] text-slate-300'
                      }`}
                    >
                      {formatLimboMultiplier(item.mult)}
                    </span>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setInstantMode(v => !v);
                }}
                title={isId ? 'Mode Instan' : 'Instant Mode'}
                className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  instantMode
                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-300'
                    : 'bg-[#1a2c38] hover:bg-[#243c4d] border-[#2b4558] text-slate-200'
                }`}
              >
                <TimerReset className="w-4 h-4" />
              </button>
            </div>

            {/* Center: Huge Animated Multiplier Readout + Fixed-Height Payout Line */}
            <div className="flex-1 flex flex-col items-center justify-center min-h-0">
              <div
                className={`text-5xl sm:text-6xl lg:text-7xl font-black font-mono tabular-nums tracking-tight leading-none transition-colors ${multiplierTextColor}`}
              >
                {formatLimboMultiplier(displayMultiplier)}
              </div>
              <div className="h-5 mt-2 flex items-center justify-center text-xs font-mono tabular-nums">
                {lastRound && !isRolling ? (
                  <span className={lastRound.isWin ? 'text-[#00e701] font-bold' : 'text-rose-400 font-semibold'}>
                    {lastRound.isWin
                      ? `+${formatMoneyWithUnit(lastRound.payout, lastRound.currency)}`
                      : formatMoneyWithUnit(lastRound.pnl, lastRound.currency)}
                  </span>
                ) : (
                  <span className="text-slate-500">
                    {limboConfig.enabled === false
                      ? isId
                        ? 'Permainan sedang dijeda admin'
                        : 'Paused by admin'
                      : isId
                      ? `Target ${formatLimboMultiplier(parsedTarget)}`
                      : `Target ${formatLimboMultiplier(parsedTarget)}`}
                  </span>
                )}
              </div>
            </div>

            {/* Bottom Dual Input Box: Target Pengganda & Peluang Menang */}
            <div className="shrink-0 bg-[#1a2c38] border border-[#253c4d] rounded-xl p-2.5 sm:p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                {/* Target Pengganda */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-300">
                    {isId ? 'Target Pengganda' : 'Target Multiplier'}
                  </label>
                  <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-lg px-2.5 h-10 focus-within:border-[#1475e1]">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={LIMBO_MIN_MULTIPLIER}
                      max={limboConfig.maxMultiplier}
                      step="0.01"
                      disabled={isAutoRunning || isRolling}
                      value={targetInput}
                      onChange={e => handleTargetChange(e.target.value)}
                      onBlur={handleTargetBlur}
                      className="w-full bg-transparent text-xs sm:text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                    />
                    <button
                      type="button"
                      disabled={isAutoRunning || isRolling}
                      onClick={() => {
                        playSound('click');
                        handleTargetChange('2.00');
                      }}
                      title={isId ? 'Reset ke 2.00×' : 'Reset to 2.00×'}
                      className="text-slate-400 hover:text-white ml-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Peluang Menang (%) */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-300">
                    {isId ? 'Peluang Menang' : 'Win Chance'}
                  </label>
                  <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-lg px-2.5 h-10 focus-within:border-[#1475e1]">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0.00001}
                      max={99.5}
                      step="0.01"
                      disabled={isAutoRunning || isRolling}
                      value={winChanceInput}
                      onChange={e => handleWinChanceChange(e.target.value)}
                      onBlur={handleWinChanceBlur}
                      className="w-full bg-transparent text-xs sm:text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                    />
                    <span className="text-xs font-extrabold text-slate-400 ml-1 shrink-0">%</span>
                  </div>
                </div>
              </div>

              {/* Compact Quick Target Multiplier Presets up to 1.000.000× */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {QUICK_TARGET_PRESETS.filter(p => p <= limboConfig.maxMultiplier).map(preset => {
                  const active = Math.abs(parsedTarget - preset) < 0.01;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={isAutoRunning || isRolling}
                      onClick={() => {
                        playSound('click');
                        handleTargetChange(preset >= 100 ? String(preset) : preset.toFixed(2));
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-extrabold font-mono tabular-nums shrink-0 border transition-colors cursor-pointer disabled:opacity-50 ${
                        active
                          ? 'bg-[#1475e1] border-[#3b82f6] text-white'
                          : 'bg-[#0f212e] border-[#263e50] text-slate-300 hover:text-white hover:border-[#3c5b73]'
                      }`}
                    >
                      {preset >= 10000 ? `${preset.toLocaleString('id-ID')}×` : `${preset}×`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Controls Panel (Bottom on Mobile matching Screenshot, Left 5 cols on Desktop) */}
          <div className="lg:col-span-5 lg:order-1 bg-[#162734] border border-[#203849] rounded-2xl p-3.5 space-y-3 shadow-xl">
            {/* 1. Primary Action Button */}
            {betMode === 'manual' ? (
              <button
                type="button"
                disabled={isRolling || limboConfig.enabled === false}
                onClick={handleManualRoll}
                className="w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer shadow-lg bg-[#1475e1] hover:bg-[#1e84f5] text-white shadow-[#1475e1]/25 disabled:opacity-60"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isId ? 'Taruhan' : 'Bet'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!isAutoRunning && limboConfig.enabled === false}
                onClick={() => void handleToggleAutoBet()}
                className={`w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer shadow-lg ${
                  isAutoRunning
                    ? 'bg-[#ef234d] hover:bg-[#ff335c] text-white shadow-[#ef234d]/25'
                    : 'bg-[#1475e1] hover:bg-[#1e84f5] text-white shadow-[#1475e1]/25 disabled:opacity-60'
                }`}
              >
                {isAutoRunning ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>
                      {isId ? 'Hentikan Taruhan Otomatis' : 'Stop Autobet'}
                      {autoRemaining > 0 ? ` (${autoRemaining})` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>{isId ? 'Mulai Taruhan Otomatis' : 'Start Autobet'}</span>
                  </>
                )}
              </button>
            )}

            {/* 2. Bet Amount Input ("Jumlah Taruhan" + USDT equivalent + ½ / 2×) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300">
                  {isId ? 'Jumlah Taruhan' : 'Bet Amount'}
                </span>
                <span className="font-mono tabular-nums text-slate-400">
                  {equivalentDisplay}
                </span>
              </div>

              <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 flex-1 min-w-0 px-3 py-2.5">
                  <span className="text-xs font-extrabold text-slate-400 shrink-0">
                    {currencyMode === 'USDT' ? 'USDT' : 'IDR'}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    disabled={isAutoRunning || isRolling}
                    value={betInput}
                    onChange={e => setBetInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                  />
                  <span
                    className={`w-5 h-5 rounded-sm flex items-center justify-center text-[9px] font-black shrink-0 ${
                      currencyMode === 'USDT'
                        ? 'bg-emerald-500 text-black'
                        : currencyMode === 'DEMO'
                        ? 'bg-[#00f0ff] text-black'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {currencyMode === 'USDT' ? '₮' : currencyMode === 'DEMO' ? 'D' : 'ID'}
                  </span>
                </div>

                <div className="flex items-stretch border-l border-[#2a4254] bg-[#243948] shrink-0">
                  <button
                    type="button"
                    disabled={isAutoRunning || isRolling}
                    onClick={() => adjustBet('half')}
                    className="px-3.5 min-h-[44px] text-xs font-extrabold text-slate-100 hover:bg-[#2f495c] transition-colors cursor-pointer"
                  >
                    ½
                  </button>
                  <div className="w-px bg-[#162734]" />
                  <button
                    type="button"
                    disabled={isAutoRunning || isRolling}
                    onClick={() => adjustBet('double')}
                    className="px-3.5 min-h-[44px] text-xs font-extrabold text-slate-100 hover:bg-[#2f495c] transition-colors cursor-pointer"
                  >
                    2×
                  </button>
                </div>
              </div>
            </div>

            {/* 3. Instant Mode Switch Row (Matches Screenshot layout cleanly) */}
            <div className="flex items-center justify-between py-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-300">
                  {isId ? 'Mode Instan' : 'Instant Play'}
                </span>
                <Zap className="w-3.5 h-3.5 text-amber-300" />
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={instantMode}
                onClick={() => {
                  playSound('click');
                  setInstantMode(v => !v);
                }}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                  instantMode ? 'bg-[#1475e1]' : 'bg-[#2a4252]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    instantMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* 4. Auto-Bet Settings (Matches Keno & Plinko 1:1) */}
            {betMode === 'auto' && (
              <div className="space-y-3 pt-1">
                {/* Banyak kali Taruhan */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    {isId ? 'Banyak kali Taruhan' : 'Number of Bets'}
                  </label>
                  <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      disabled={isAutoRunning}
                      value={autoTotalBets}
                      onChange={e => setAutoTotalBets(e.target.value)}
                      placeholder="0"
                      className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                    />
                    <span className="text-base font-bold text-slate-400 ml-2 shrink-0 select-none">
                      ∞
                    </span>
                  </div>
                </div>

                {/* Lebih Lanjut Toggle */}
                <div className="flex items-center justify-between py-0.5">
                  <span className="text-xs font-bold text-slate-300">
                    {isId ? 'Lebih Lanjut' : 'Advanced'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={advancedAutoEnabled}
                    disabled={isAutoRunning}
                    onClick={() => {
                      playSound('click');
                      setAdvancedAutoEnabled(v => !v);
                    }}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-60 ${
                      advancedAutoEnabled ? 'bg-[#1475e1]' : 'bg-[#2a4252]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        advancedAutoEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Advanced Auto-Bet Controls */}
                {advancedAutoEnabled && (
                  <div className="space-y-3 pt-0.5">
                    {/* Saat Menang */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-300">
                        {isId ? 'Saat Menang' : 'On Win'}
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl p-1 shrink-0">
                          <button
                            type="button"
                            disabled={isAutoRunning}
                            onClick={() => {
                              playSound('click');
                              setOnWinMode('reset');
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              onWinMode === 'reset'
                                ? 'bg-[#2a4252] text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            disabled={isAutoRunning}
                            onClick={() => {
                              playSound('click');
                              setOnWinMode('increase');
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              onWinMode === 'increase'
                                ? 'bg-[#2a4252] text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {isId ? 'Naik sebesar:' : 'Increase by:'}
                          </button>
                        </div>

                        <div className="flex items-center flex-1 min-w-0 bg-[#0f212e] border border-[#2a4254] rounded-xl px-2.5 h-10">
                          <input
                            type="number"
                            inputMode="decimal"
                            disabled={isAutoRunning || onWinMode === 'reset'}
                            value={onWinPct}
                            onChange={e => setOnWinPct(e.target.value)}
                            className="w-full bg-transparent text-xs font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0 disabled:opacity-50"
                          />
                          <span className="text-xs font-bold text-slate-400 ml-1 shrink-0">%</span>
                        </div>
                      </div>
                    </div>

                    {/* Saat Kalah */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-300">
                        {isId ? 'Saat Kalah' : 'On Loss'}
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl p-1 shrink-0">
                          <button
                            type="button"
                            disabled={isAutoRunning}
                            onClick={() => {
                              playSound('click');
                              setOnLossMode('reset');
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              onLossMode === 'reset'
                                ? 'bg-[#2a4252] text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            disabled={isAutoRunning}
                            onClick={() => {
                              playSound('click');
                              setOnLossMode('increase');
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              onLossMode === 'increase'
                                ? 'bg-[#2a4252] text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {isId ? 'Naik sebesar:' : 'Increase by:'}
                          </button>
                        </div>

                        <div className="flex items-center flex-1 min-w-0 bg-[#0f212e] border border-[#2a4254] rounded-xl px-2.5 h-10">
                          <input
                            type="number"
                            inputMode="decimal"
                            disabled={isAutoRunning || onLossMode === 'reset'}
                            value={onLossPct}
                            onChange={e => setOnLossPct(e.target.value)}
                            className="w-full bg-transparent text-xs font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0 disabled:opacity-50"
                          />
                          <span className="text-xs font-bold text-slate-400 ml-1 shrink-0">%</span>
                        </div>
                      </div>
                    </div>

                    {/* Berhenti saat Profit */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-300">
                          {isId ? 'Berhenti saat Profit' : 'Stop on Profit'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {currencyMode === 'USDT'
                            ? `Rp ${Math.round((parseFloat(stopOnProfitInput) || 0) * idrPerUsd).toLocaleString('id-ID')}`
                            : `${((parseFloat(stopOnProfitInput) || 0) / idrPerUsd).toFixed(8)} USDT`}
                        </span>
                      </div>
                      <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11 gap-2">
                        <span className="text-xs font-extrabold text-slate-400 shrink-0">
                          {currencyMode === 'USDT' ? 'USDT' : 'IDR'}
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isAutoRunning}
                          value={stopOnProfitInput}
                          onChange={e => setStopOnProfitInput(e.target.value)}
                          placeholder="0.00"
                          className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                        />
                        <span
                          className={`w-5 h-5 rounded-sm flex items-center justify-center text-[9px] font-black shrink-0 ${
                            currencyMode === 'USDT'
                              ? 'bg-emerald-500 text-black'
                              : currencyMode === 'DEMO'
                              ? 'bg-[#00f0ff] text-black'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {currencyMode === 'USDT' ? '₮' : currencyMode === 'DEMO' ? 'D' : 'ID'}
                        </span>
                      </div>
                    </div>

                    {/* Berhenti saat Kalah */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-300">
                          {isId ? 'Berhenti saat Kalah' : 'Stop on Loss'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {currencyMode === 'USDT'
                            ? `Rp ${Math.round((parseFloat(stopOnLossInput) || 0) * idrPerUsd).toLocaleString('id-ID')}`
                            : `${((parseFloat(stopOnLossInput) || 0) / idrPerUsd).toFixed(8)} USDT`}
                        </span>
                      </div>
                      <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11 gap-2">
                        <span className="text-xs font-extrabold text-slate-400 shrink-0">
                          {currencyMode === 'USDT' ? 'USDT' : 'IDR'}
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          disabled={isAutoRunning}
                          value={stopOnLossInput}
                          onChange={e => setStopOnLossInput(e.target.value)}
                          placeholder="0.00"
                          className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                        />
                        <span
                          className={`w-5 h-5 rounded-sm flex items-center justify-center text-[9px] font-black shrink-0 ${
                            currencyMode === 'USDT'
                              ? 'bg-emerald-500 text-black'
                              : currencyMode === 'DEMO'
                              ? 'bg-[#00f0ff] text-black'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {currencyMode === 'USDT' ? '₮' : currencyMode === 'DEMO' ? 'D' : 'ID'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5. Manual | Otomatis Segmented Mode Tabs */}
            <div className="grid grid-cols-2 bg-[#0f212e] border border-[#203849] rounded-full p-1">
              <button
                type="button"
                disabled={isAutoRunning}
                onClick={() => {
                  playSound('click');
                  setBetMode('manual');
                }}
                className={`py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                  betMode === 'manual'
                    ? 'bg-[#2a4252] text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Manual
              </button>
              <button
                type="button"
                disabled={isAutoRunning}
                onClick={() => {
                  playSound('click');
                  setBetMode('auto');
                }}
                className={`py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                  betMode === 'auto'
                    ? 'bg-[#2a4252] text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? 'Otomatis' : 'Auto'}
              </button>
            </div>

            {/* 6. Compact Footer Utility Row: Statistik · Riwayat · Permainan Adil */}
            <div className="pt-2 border-t border-[#203849] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveInfoTab(t => (t === 'stats' ? 'none' : 'stats'))}
                  className={`px-2.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeInfoTab === 'stats'
                      ? 'bg-[#243c4d] text-white'
                      : 'text-slate-400 hover:text-white hover:bg-[#1a2f3e]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>{isId ? 'Statistik' : 'Stats'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveInfoTab(t => (t === 'history' ? 'none' : 'history'))}
                  className={`px-2.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeInfoTab === 'history'
                      ? 'bg-[#243c4d] text-white'
                      : 'text-slate-400 hover:text-white hover:bg-[#1a2f3e]'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>{isId ? 'Riwayat' : 'History'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveInfoTab(t => (t === 'fairness' ? 'none' : 'fairness'))}
                className={`px-2.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeInfoTab === 'fairness'
                    ? 'bg-[#243c4d] text-[#00e701]'
                    : 'text-slate-300 hover:text-white hover:bg-[#1a2f3e]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#00e701]" />
                <span>{isId ? 'Permainan Adil' : 'Fairness'}</span>
              </button>
            </div>
          </div>

          {/* 3. Expandable Info Drawer (Stats / History / Provably Fair) */}
          {activeInfoTab !== 'none' && (
            <div className="lg:col-span-12 bg-[#0f212e] border border-[#1d3444] rounded-2xl p-4 space-y-3">
              {activeInfoTab === 'stats' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      {isId ? 'Total Taruhan' : 'Total Rolls'}
                    </div>
                    <div className="text-base font-extrabold text-white font-mono tabular-nums mt-0.5">
                      {sessionStats.total}
                    </div>
                  </div>
                  <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      {isId ? 'Win Rate' : 'Win Rate'}
                    </div>
                    <div className="text-base font-extrabold text-[#00e701] font-mono tabular-nums mt-0.5">
                      {sessionStats.winRate}%
                    </div>
                  </div>
                  <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      {isId ? 'Target Hit Tertinggi' : 'Best Target Hit'}
                    </div>
                    <div className="text-base font-extrabold text-amber-300 font-mono tabular-nums mt-0.5">
                      {formatLimboMultiplier(sessionStats.bestMult)}
                    </div>
                  </div>
                  <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      Net PnL (Est. IDR)
                    </div>
                    <div
                      className={`text-base font-extrabold font-mono tabular-nums mt-0.5 ${
                        sessionStats.netIdr >= 0 ? 'text-[#00e701]' : 'text-rose-400'
                      }`}
                    >
                      {sessionStats.netIdr >= 0 ? '+' : ''}
                      Rp {Math.round(sessionStats.netIdr).toLocaleString('id-ID')}
                    </div>
                  </div>
                </div>
              )}

              {activeInfoTab === 'history' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-white">
                      {isId ? 'Riwayat Taruhan Limbo' : 'Limbo Bet History'}
                    </h4>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistory([]);
                          limboService.saveHistory([]);
                        }}
                        className="text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        {isId ? 'Bersihkan' : 'Clear'}
                      </button>
                    )}
                  </div>

                  {history.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {isId ? 'Belum ada putaran tercatat.' : 'No rolls recorded yet.'}
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                      {history.slice(0, 30).map(r => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between bg-[#0b161f] border border-[#1a2f3e] rounded-xl px-3 py-2 text-xs font-mono tabular-nums"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded font-extrabold text-[11px] ${
                                r.isWin
                                  ? 'bg-[#00e701]/15 text-[#00e701]'
                                  : 'bg-[#1b2e3d] text-slate-400'
                              }`}
                            >
                              {formatLimboMultiplier(r.rolledMultiplier)}
                            </span>
                            <div className="truncate">
                              <span className="text-white font-bold">
                                Target {formatLimboMultiplier(r.targetMultiplier)}
                              </span>
                              <span className="text-slate-500 text-[10px] ml-2">
                                {new Date(r.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div
                              className={`font-extrabold ${
                                r.isWin ? 'text-[#00e701]' : 'text-rose-400'
                              }`}
                            >
                              {r.pnl >= 0 ? '+' : ''}
                              {formatMoneyWithUnit(r.pnl, r.currency)}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Bet {formatMoneyWithUnit(r.betAmount, r.currency)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeInfoTab === 'fairness' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#00e701]" />
                      <span>
                        {isId
                          ? 'Verifikasi Permainan Adil (SHA-256)'
                          : 'Provably Fair Verification (SHA-256)'}
                      </span>
                    </h4>
                    <span className="font-mono text-[11px] text-slate-400">
                      Nonce: {seeds.nonce} · RTP: {effectiveRtpForDisplay.toFixed(1)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Client Seed
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={customClientSeed}
                          onChange={e => setCustomClientSeed(e.target.value)}
                          className="flex-1 h-9 px-2.5 rounded-lg bg-[#0b161f] border border-[#243d4f] text-white font-mono text-xs focus:outline-none focus:border-[#1475e1]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void limboService.rotateSeeds(customClientSeed).then(next => {
                              setSeeds(next);
                              setCustomClientSeed(next.clientSeed);
                              showToast({
                                type: 'success',
                                title: isId ? 'Seed Diperbarui' : 'Seeds Rotated',
                                message: isId
                                  ? 'Pair seed baru telah dibuat.'
                                  : 'New provably fair seed pair generated.'
                              });
                            });
                          }}
                          className="h-9 px-3 rounded-lg bg-[#1475e1] hover:bg-[#1e84f5] text-white font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isId ? 'Ganti' : 'Rotate'}</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">
                        Server Seed Hash (SHA-256)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          NativeBridge.copyToClipboard(seeds.serverSeedHash);
                          setCopiedHash(true);
                          setTimeout(() => setCopiedHash(false), 1800);
                        }}
                        className="w-full h-9 px-2.5 rounded-lg bg-[#0b161f] border border-[#243d4f] text-slate-300 font-mono text-[11px] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{seeds.serverSeedHash}</span>
                        {copiedHash ? (
                          <Check className="w-3.5 h-3.5 text-[#00e701] shrink-0" />
                        ) : (
                          <span className="text-[10px] text-[#00f0ff] shrink-0">Copy</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {lastRound && (
                    <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-2.5 font-mono text-[10px] text-slate-400 break-all">
                      Last Result Hash: <span className="text-slate-200">{lastRound.resultHash}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
