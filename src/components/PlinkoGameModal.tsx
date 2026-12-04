import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { pulseIndexService, USER_RTP_OVERRIDES_UPDATED_EVENT } from '../services/pulseIndexService';
import {
  plinkoService,
  PlinkoRiskLevel,
  PlinkoRows,
  PlinkoCurrencyMode,
  PlinkoRoundRecord,
  PlinkoFairSeeds,
  PLINKO_RISK_OPTIONS,
  PLINKO_ROW_OPTIONS,
  getPlinkoMultipliers,
  getPlinkoBucketChancePercent,
  formatPlinkoMultiplier,
  formatPlinkoBucketText
} from '../services/plinkoService';
import { ArcadeGameTarget } from './KenoGameModal';
import { NetworkId, UserGameRtpOverride } from '../types';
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
  CircleDot
} from 'lucide-react';

interface PlinkoGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: ArcadeGameTarget) => void;
}

interface ActivePlinkoBall {
  round: PlinkoRoundRecord;
  startTime: number;
  durationMs: number;
  lastSoundStep: number;
  onSettled?: (round: PlinkoRoundRecord) => void;
}

interface PegFlash {
  key: string;
  row: number;
  col: number;
  expiresAt: number;
}

interface BucketBounce {
  bucketIndex: number;
  until: number;
}

const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;

function getBucketPalette(
  bucketIndex: number,
  totalBuckets: number,
  multiplier: number,
  risk: PlinkoRiskLevel
): { bg: string; border: string; text: string } {
  const half = (totalBuckets - 1) / 2;
  const normDist = half > 0 ? Math.abs(bucketIndex - half) / half : 0; // 0 = center, 1 = outer edge

  if (risk === 'high' && multiplier >= 20) {
    if (normDist >= 0.92) {
      return { bg: '#ff1f5a', border: '#ff6b93', text: '#ffffff' };
    }
    if (normDist >= 0.78) {
      return { bg: '#ff6d00', border: '#ffa040', text: '#ffffff' };
    }
  }

  if (normDist >= 0.92) {
    return { bg: '#7dd3fc', border: '#bae6fd', text: '#041f2e' };
  }
  if (normDist >= 0.78) {
    return { bg: '#5eead4', border: '#99f6e4', text: '#042f2e' };
  }
  if (normDist >= 0.62) {
    return { bg: '#38bdf8', border: '#7dd3fc', text: '#041f2e' };
  }
  if (normDist >= 0.44) {
    return { bg: '#0ea5e9', border: '#38bdf8', text: '#ffffff' };
  }
  if (normDist >= 0.25) {
    return { bg: '#0284c7', border: '#0ea5e9', text: '#ffffff' };
  }
  if (normDist >= 0.1) {
    return { bg: '#2563eb', border: '#3b82f6', text: '#ffffff' };
  }
  return { bg: '#1d4ed8', border: '#2563eb', text: '#ffffff' };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export const PlinkoGameModal: React.FC<PlinkoGameModalProps> = ({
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

  const [currencyMode, setCurrencyMode] = useState<PlinkoCurrencyMode>(() => {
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

  // User override & backend activity sync
  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const userOverrideRef = useRef(userOverride);
  userOverrideRef.current = userOverride;

  useEffect(() => {
    if (!isOpen) return;
    setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    const onOvUpdate = () => {
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    };
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    return () => window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
  }, [isOpen, activeAccount?.address]);

  useEffect(() => {
    const addr = activeAccount?.address;
    if (!isOpen || !addr) return;
    let cancelled = false;
    const ping = async () => {
      const res = await pulseIndexService.reportGameActivity({
        userAddress: addr,
        gameType: 'plinko',
        event: 'heartbeat'
      });
      if (cancelled || !res) return;
      setUserOverride(res.userOverride);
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
        gameType: 'plinko',
        event: 'idle',
        activeBet: null
      });
    };
  }, [isOpen, activeAccount?.address]);

  // Game settings & UI state
  const [risk, setRisk] = useState<PlinkoRiskLevel>('low');
  const [rows, setRows] = useState<PlinkoRows>(16);
  const [betMode, setBetMode] = useState<'manual' | 'auto'>('manual');
  const [betInput, setBetInput] = useState<string>('5000');
  const [turboMode, setTurboMode] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeBallsCount, setActiveBallsCount] = useState<number>(0);
  const [lastRound, setLastRound] = useState<PlinkoRoundRecord | null>(null);
  const [recentBadges, setRecentBadges] = useState<{ id: string; mult: number; isWin: boolean }[]>([]);
  const [inspectedBucket, setInspectedBucket] = useState<number | null>(null);

  // Auto-bet state (mirrors Keno Advanced Auto Settings 1:1)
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

  // Footer tabs & history/fairness
  const [activeInfoTab, setActiveInfoTab] = useState<'none' | 'history' | 'fairness' | 'stats'>('none');
  const [history, setHistory] = useState<PlinkoRoundRecord[]>(() => plinkoService.loadHistory());
  const [seeds, setSeeds] = useState<PlinkoFairSeeds>(() => plinkoService.loadSeeds());
  const [customClientSeed, setCustomClientSeed] = useState<string>(seeds.clientSeed);
  const [copiedHash, setCopiedHash] = useState(false);

  // Mutable animation & audio refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeBallsRef = useRef<ActivePlinkoBall[]>([]);
  const pegFlashesRef = useRef<PegFlash[]>([]);
  const bucketBouncesRef = useRef<BucketBounce[]>([]);
  const lastBucketHitsRef = useRef<{ x: number; y: number; w: number; h: number; idx: number }[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mountedRef = useRef(true);
  const turboRef = useRef(turboMode);
  turboRef.current = turboMode;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      activeBallsRef.current = [];
      pegFlashesRef.current = [];
      bucketBouncesRef.current = [];
      setActiveBallsCount(0);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    void plinkoService.ensureHashedSeeds().then(s => {
      if (mountedRef.current) {
        setSeeds(s);
        setCustomClientSeed(s.clientSeed);
      }
    });

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Keep default bet sensible when switching currencies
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

  // Synthesized Plinko WebAudio chimes
  const playSound = useCallback(
    (kind: 'click' | 'peg' | 'win' | 'bigwin' | 'loss', pitchFactor: number = 0.5) => {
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
          tone('sine', 620, 790, now, 0.04, 0.05);
        } else if (kind === 'peg') {
          const base = 520 + pitchFactor * 420;
          tone('triangle', base, base * 1.08, now, 0.032, 0.03);
        } else if (kind === 'win') {
          [587.33, 739.99, 880].forEach((f, i) => {
            tone('triangle', f, f * 1.01, now + i * 0.045, 0.14, 0.075);
          });
        } else if (kind === 'bigwin') {
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            tone('triangle', f, f * 1.02, now + i * 0.05, 0.22, 0.1);
          });
        } else if (kind === 'loss') {
          tone('sine', 300, 210, now, 0.09, 0.04);
        }
      } catch {
        // ignore audio errors
      }
    },
    [soundEnabled]
  );

  const playSoundRef = useRef(playSound);
  playSoundRef.current = playSound;

  // Balance Adjuster
  const applyBalanceDelta = useCallback(
    async (mode: PlinkoCurrencyMode, delta: number, note: string) => {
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
        console.warn('Plinko balance update warning:', err);
      }
    },
    [activeAccount?.address, manualAdjustUserBalance, realBalances.idrNet, realBalances.usdtNet, refreshBalances]
  );

  const applyBalanceDeltaRef = useRef(applyBalanceDelta);
  applyBalanceDeltaRef.current = applyBalanceDelta;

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

  const formatBalanceText = (val: number, mode: PlinkoCurrencyMode) => {
    if (mode === 'USDT') {
      return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    }
    return Math.round(val).toLocaleString('id-ID');
  };

  const formatMoneyWithUnit = (val: number, mode: PlinkoCurrencyMode) => {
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
    if (isAutoRunning) return;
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

  // Settle a ball once it hits its destination bucket
  const handleBallLanded = useCallback(
    (ball: ActivePlinkoBall) => {
      const { round } = ball;
      if (!mountedRef.current) return;

      if (round.payout > 0) {
        void applyBalanceDeltaRef.current(
          round.currency,
          round.payout,
          `Plinko Win ${formatPlinkoMultiplier(round.multiplier)} (${round.rows}P ${round.risk})`
        );
      }

      setLastRound(round);
      setRecentBadges(prev => [
        { id: round.id, mult: round.multiplier, isWin: round.pnl >= 0 },
        ...prev
      ].slice(0, 4));
      setHistory(prev => {
        const next = [round, ...prev].slice(0, 120);
        plinkoService.saveHistory(next);
        return next;
      });

      if (round.multiplier >= 9) {
        playSoundRef.current('bigwin');
        NativeBridge.hapticFeedback('success');
        try {
          confetti({
            particleCount: 45,
            spread: 60,
            origin: { y: 0.52 },
            colors: ['#00e701', '#38bdf8', '#ff4b72', '#ffffff']
          });
        } catch {
          // ignore
        }
      } else if (round.payout > 0 && round.pnl >= 0) {
        playSoundRef.current('win');
        NativeBridge.hapticFeedback('light');
      } else {
        playSoundRef.current('loss');
      }

      if (activeAccount?.address) {
        const toIdr = (v: number) => (round.currency === 'USDT' ? v * idrPerUsd : v);
        void pulseIndexService
          .reportGameActivity({
            userAddress: activeAccount.address,
            gameType: 'plinko',
            event: 'plinko_drop',
            activeBet: null,
            settledRound: {
              id: round.id,
              gameType: 'plinko',
              indexLabel: `Plinko ${round.rows}P (${round.risk})`,
              currency: round.currency,
              betAmount: round.betAmount,
              payout: round.payout,
              pnl: round.pnl,
              multiplier: round.multiplier,
              networkId: round.currency === 'USDT' ? realBalances.usdtNet : realBalances.idrNet,
              outcome: round.pnl >= 0 ? 'win' : 'loss',
              timestamp: round.timestamp,
              volumeIdr: toIdr(round.betAmount),
              payoutIdr: toIdr(round.payout)
            }
          })
          .then(res => {
            if (res?.userOverride) setUserOverride(res.userOverride);
          });
      }

      ball.onSettled?.(round);
    },
    [activeAccount?.address, idrPerUsd, realBalances.idrNet, realBalances.usdtNet]
  );

  const handleBallLandedRef = useRef(handleBallLanded);
  handleBallLandedRef.current = handleBallLanded;

  // 60fps HTML5 Canvas Render Loop (Pyramid Pegs + Multi-Ball Physics + Aligned Buckets)
  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(280, Math.floor(rect.width));
      const cssH = Math.max(240, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      const R = rows;
      const mults = getPlinkoMultipliers(risk, R);
      const bucketCount = R + 1;

      // Layout geometry inside fixed canvas box
      const horizontalPad = Math.max(12, cssW * 0.045);
      const usableW = cssW - horizontalPad * 2;
      const dx = usableW / (R + 2);
      const topY = Math.max(26, cssH * 0.085);
      const bucketH = R >= 14 ? 22 : 26;
      const bucketY = cssH - bucketH - 12;
      const bottomPegY = bucketY - Math.max(15, cssH * 0.052);
      const dy = R > 1 ? (bottomPegY - topY) / (R - 1) : 20;
      const centerX = cssW / 2;

      const pegRadius = Math.max(2.1, Math.min(4.2, dx * 0.165));
      const ballRadius = Math.max(4.0, Math.min(7.8, dx * 0.31));

      // Purge expired peg flashes & bucket bounces
      pegFlashesRef.current = pegFlashesRef.current.filter(f => f.expiresAt > now);
      bucketBouncesRef.current = bucketBouncesRef.current.filter(b => b.until > now);

      const flashMap = new Map<string, number>();
      for (const f of pegFlashesRef.current) {
        const strength = Math.max(0, Math.min(1, (f.expiresAt - now) / 260));
        const prev = flashMap.get(f.key) || 0;
        if (strength > prev) flashMap.set(f.key, strength);
      }

      // 1. Draw Triangle Pegs (top row = 3 pegs, bottom row = rows + 2 pegs)
      for (let r = 0; r < R; r++) {
        const count = r + 3;
        const rowY = topY + r * dy;
        for (let c = 0; c < count; c++) {
          const pegOffset = c - (count - 1) / 2;
          const pegX = centerX + pegOffset * dx;
          const flash = flashMap.get(`${r}:${pegOffset.toFixed(1)}`) || 0;

          if (flash > 0) {
            ctx.beginPath();
            ctx.arc(pegX, rowY, pegRadius + 4.5 * flash, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${0.28 * flash})`;
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(pegX, rowY, pegRadius, 0, Math.PI * 2);
          ctx.fillStyle = flash > 0.1 ? '#ffffff' : '#e2e8f0';
          ctx.fill();
        }
      }

      // 2. Draw Multiplier Buckets directly under bottom peg gaps
      const gap = Math.max(2, Math.min(4.5, dx * 0.14));
      const boxW = Math.max(12, dx - gap);
      const hitRects: { x: number; y: number; w: number; h: number; idx: number }[] = [];

      for (let k = 0; k < bucketCount; k++) {
        const bx = centerX + (k - R / 2) * dx - boxW / 2;
        const activeBounce = bucketBouncesRef.current.find(b => b.bucketIndex === k);
        let bounceY = 0;
        if (activeBounce) {
          const prog = 1 - (activeBounce.until - now) / 220;
          bounceY = Math.sin(Math.PI * Math.max(0, Math.min(1, prog))) * 5;
        }
        const by = bucketY + bounceY;
        const mult = mults[k] ?? 0;
        const palette = getBucketPalette(k, bucketCount, mult, risk);
        const isInspected = inspectedBucket === k;

        hitRects.push({ x: bx, y: bucketY - 4, w: boxW, h: bucketH + 8, idx: k });

        // Bottom 3D lip shadow
        drawRoundedRectPath(ctx, bx, by + 2.5, boxW, bucketH, 4.5);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();

        // Main bucket face
        drawRoundedRectPath(ctx, bx, by, boxW, bucketH, 4.5);
        ctx.fillStyle = palette.bg;
        ctx.fill();

        if (activeBounce || isInspected) {
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = isInspected ? '#ffffff' : palette.border;
          ctx.stroke();
        }

        // Bucket text label
        const label = formatPlinkoBucketText(mult, isId);
        const fontSize =
          R >= 15
            ? label.length >= 4
              ? Math.max(6.8, Math.min(8.5, boxW * 0.34))
              : Math.max(7.5, Math.min(9.5, boxW * 0.42))
            : R >= 12
            ? Math.max(8, Math.min(10.5, boxW * 0.42))
            : Math.max(9.5, Math.min(12, boxW * 0.45));

        ctx.fillStyle = palette.text;
        ctx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + boxW / 2, by + bucketH / 2 + 0.5);
      }
      lastBucketHitsRef.current = hitRects;

      // 3. Advance & Draw Active Dropping Balls
      const remainingBalls: ActivePlinkoBall[] = [];
      let settledAny = false;

      for (const ball of activeBallsRef.current) {
        const bR = ball.round.rows;
        // If user switched rows mid-drop, finish smoothly or match board
        const progressRaw = (now - ball.startTime) / Math.max(120, ball.durationMs);
        const totalSteps = bR + 1; // entry drop + R row bounces into bucket

        if (progressRaw >= 1) {
          bucketBouncesRef.current.push({
            bucketIndex: ball.round.bucketIndex,
            until: now + 220
          });
          handleBallLandedRef.current(ball);
          settledAny = true;
          continue;
        }

        remainingBalls.push(ball);

        const scaled = Math.max(0, Math.min(totalSteps - 0.0001, progressRaw * totalSteps));
        const segIdx = Math.floor(scaled);
        const segT = scaled - segIdx;

        // Compute current peg column & next peg column along exact ball directions
        const activeDx = usableW / (bR + 2);
        const activeDy = bR > 1 ? (bottomPegY - topY) / (bR - 1) : 20;

        let bx = centerX;
        let by = topY;

        if (segIdx === 0) {
          // Drop from entry point above center top peg onto peg (row 0, col 0)
          const startY = Math.max(10, topY - activeDy * 1.45);
          const easeIn = segT * segT;
          bx = centerX;
          by = startY + (topY - pegRadius - ballRadius - startY) * easeIn;
        } else {
          const stepIndex = segIdx - 1; // 0 .. bR - 1
          let colUnits = 0;
          for (let i = 0; i < stepIndex; i++) {
            colUnits += ball.round.directions[i] === 'R' ? 0.5 : -0.5;
          }
          const dirDelta = ball.round.directions[stepIndex] === 'R' ? 0.5 : -0.5;
          const nextColUnits = colUnits + dirDelta;

          // Trigger peg impact flash & soft chime once per row contact
          if (ball.lastSoundStep < stepIndex) {
            ball.lastSoundStep = stepIndex;
            pegFlashesRef.current.push({
              key: `${stepIndex}:${colUnits.toFixed(1)}`,
              row: stepIndex,
              col: colUnits,
              expiresAt: now + 260
            });
            playSoundRef.current('peg', stepIndex / Math.max(1, bR - 1));
          }

          const x0 = centerX + colUnits * activeDx;
          const x1 = centerX + nextColUnits * activeDx;
          const y0 = topY + stepIndex * activeDy - pegRadius - ballRadius * 0.7;
          const y1 =
            stepIndex < bR - 1
              ? topY + (stepIndex + 1) * activeDy - pegRadius - ballRadius * 0.7
              : bucketY - ballRadius * 0.4;

          // Natural bounce arc over peg lip + gravity drop into next peg
          const horizEase = 1 - Math.pow(1 - segT, 1.45);
          const arcLift = Math.sin(Math.PI * segT) * activeDy * 0.42;
          bx = x0 + (x1 - x0) * horizEase;
          by = y0 + (y1 - y0) * Math.pow(segT, 1.25) - arcLift;
        }

        // Glow aura
        ctx.beginPath();
        ctx.arc(bx, by, ballRadius * 1.65, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 59, 107, 0.25)';
        ctx.fill();

        // Main vivid sphere
        const grad = ctx.createRadialGradient(
          bx - ballRadius * 0.3,
          by - ballRadius * 0.35,
          ballRadius * 0.15,
          bx,
          by,
          ballRadius
        );
        grad.addColorStop(0, '#ffd6e0');
        grad.addColorStop(0.35, '#ff3b6b');
        grad.addColorStop(1, '#d9043d');

        ctx.beginPath();
        ctx.arc(bx, by, ballRadius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      if (settledAny || activeBallsRef.current.length !== remainingBalls.length) {
        activeBallsRef.current = remainingBalls;
        if (mountedRef.current) {
          setActiveBallsCount(remainingBalls.length);
        }
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen, rows, risk, inspectedBucket, isId]);

  // Drop Single Ball
  const dropSingleBall = useCallback(
    async (overrideBetAmount?: number): Promise<PlinkoRoundRecord | null> => {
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

      NativeBridge.hapticFeedback('light');
      await applyBalanceDelta(
        currencyMode,
        -activeBetAmt,
        `Plinko Bet (${rows}P · ${risk})`
      );

      const { round, nextSeeds } = await plinkoService.prepareDrop({
        risk,
        rows,
        betAmount: activeBetAmt,
        currency: currencyMode,
        userOverride: userOverrideRef.current
      });

      if (!mountedRef.current) return null;
      setSeeds(nextSeeds);

      const durationMs = turboRef.current ? 240 : 620 + rows * 44;

      return await new Promise<PlinkoRoundRecord>(resolve => {
        const ball: ActivePlinkoBall = {
          round,
          startTime: performance.now(),
          durationMs,
          lastSoundStep: -1,
          onSettled: settled => resolve(settled)
        };
        activeBallsRef.current = [...activeBallsRef.current, ball];
        setActiveBallsCount(activeBallsRef.current.length);
      });
    },
    [applyBalanceDelta, currencyMode, isId, parsedBet, risk, rows, showToast]
  );

  const handleManualDrop = () => {
    if (isAutoRunning) return;
    if (activeBallsRef.current.length >= 24) return;
    void dropSingleBall();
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
      const settled = await dropSingleBall(currentAutoBet);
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
              ? `Taruhan otomatis berhenti karena mencapai batas kerugian.`
              : `Autobet stopped after reaching loss limit.`
          });
          break;
        }

        const isWin = settled.pnl > 0;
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

      await new Promise(r => setTimeout(r, turboRef.current ? 110 : 190));
    }

    if (mountedRef.current) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      setAutoRemaining(0);
    }
  };

  // Handle click/tap on multiplier bucket inside canvas to inspect chance %
  const handleCanvasPointer = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = lastBucketHitsRef.current.find(
      b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
    );
    if (hit) {
      setInspectedBucket(prev => (prev === hit.idx ? null : hit.idx));
    } else if (inspectedBucket !== null) {
      setInspectedBucket(null);
    }
  };

  const sessionStats = useMemo(() => {
    const total = history.length;
    const wins = history.filter(r => r.pnl > 0).length;
    const bestMult = history.reduce((m, r) => Math.max(m, r.multiplier), 0);
    const netIdr = history.reduce(
      (acc, r) => acc + (r.currency === 'USDT' ? r.pnl * idrPerUsd : r.pnl),
      0
    );
    return { total, wins, winRate: total > 0 ? Math.round((wins / total) * 100) : 0, bestMult, netIdr };
  }, [history, idrPerUsd]);

  const activeMultipliers = useMemo(() => getPlinkoMultipliers(risk, rows), [risk, rows]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0b161f] text-slate-100 flex flex-col overflow-hidden select-none overscroll-none touch-manipulation">
      {/* 1. Compact Header Bar */}
      <header className="shrink-0 bg-[#0f212e] border-b border-[#1d3444] px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,12px))]">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Game Brand + Unified Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#38bdf8] to-[#1475e1] flex items-center justify-center shadow-md shrink-0">
              <CircleDot className="w-4 h-4 text-white" />
            </div>
            <div className="hidden sm:block min-w-0">
              <span className="text-sm font-black tracking-tight text-white block leading-none">
                Plinko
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
                      disabled={isAutoRunning}
                      onClick={() => {
                        if (item.id !== 'plinko') onSwitchGame(item.id);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                        item.id === 'plinko'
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
                {(['IDR', 'USDT', 'DEMO'] as PlinkoCurrencyMode[]).map(mode => {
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

          {/* Right: Turbo, Sound, Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setTurboMode(v => !v);
              }}
              title={isId ? 'Mode Instan (Cepat)' : 'Instant Mode'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                turboMode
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

        {/* Mobile 4-Game Switcher Strip */}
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
                disabled={isAutoRunning}
                onClick={() => {
                  if (item.id !== 'plinko') onSwitchGame(item.id);
                }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 truncate ${
                  item.id === 'plinko'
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

      {/* 2. Main Scrollable Workspace (Fixed anchor so screen never jumps) */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none] px-3 py-3">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 pb-6">
          {/* Board Section (Top on Mobile, Right 7 cols on Desktop) */}
          <div className="lg:col-span-7 lg:order-2 bg-[#0f212e] border border-[#1c3344] rounded-2xl p-3 sm:p-4 flex flex-col gap-2 shadow-2xl relative">
            {/* Fixed-Height Result / Bucket-Chance Status Bar (Zero Layout Shift) */}
            <div
              className={`h-10 flex items-center justify-between px-3.5 rounded-xl border text-xs font-mono tabular-nums shrink-0 ${
                inspectedBucket !== null
                  ? 'bg-[#132635] border-[#38bdf8]/50 text-[#38bdf8]'
                  : lastRound
                  ? lastRound.pnl >= 0
                    ? 'bg-[#072617] border-[#00e701]/60 text-[#4ade80]'
                    : 'bg-[#182633] border-[#284154] text-slate-300'
                  : 'bg-[#0b1822] border-[#182c3b] text-slate-400'
              }`}
            >
              {inspectedBucket !== null ? (
                <>
                  <span className="font-bold">
                    {formatPlinkoMultiplier(activeMultipliers[inspectedBucket] ?? 0)}
                  </span>
                  <span className="font-extrabold">
                    {isId ? 'Peluang' : 'Chance'}: {getPlinkoBucketChancePercent(rows, inspectedBucket).toFixed(4)}%
                  </span>
                </>
              ) : lastRound ? (
                <>
                  <div className="flex items-center gap-2 font-bold">
                    <span>{formatPlinkoMultiplier(lastRound.multiplier)}</span>
                    <span className="text-slate-500">·</span>
                    <span>{lastRound.rows} Pin</span>
                  </div>
                  <span className="font-extrabold">
                    {lastRound.pnl >= 0
                      ? `+${formatMoneyWithUnit(lastRound.payout, lastRound.currency)}`
                      : formatMoneyWithUnit(lastRound.pnl, lastRound.currency)}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-bold text-slate-300">Plinko · {rows} Pin</span>
                  <span>
                    {activeBallsCount > 0
                      ? `${activeBallsCount} ${isId ? 'Bola Aktif' : 'Active'}`
                      : isId
                      ? 'Siap Bermain'
                      : 'Ready'}
                  </span>
                </>
              )}
            </div>

            {/* Plinko Pyramid Canvas Container (Fixed Height, Stationary) */}
            <div className="relative w-full h-[290px] sm:h-[365px] rounded-xl bg-[#0b161f]/60 border border-[#182d3d] overflow-hidden">
              {/* Top-left recent multipliers pill strip (never shifts layout) */}
              {recentBadges.length > 0 && (
                <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1 pointer-events-none">
                  {recentBadges.map(item => (
                    <span
                      key={item.id}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold font-mono tabular-nums border shadow ${
                        item.isWin
                          ? 'bg-[#0c2d1f]/90 border-[#00e701]/50 text-[#4ade80]'
                          : 'bg-[#172836]/90 border-[#294356] text-slate-300'
                      }`}
                    >
                      {formatPlinkoMultiplier(item.mult)}
                    </span>
                  ))}
                </div>
              )}

              {/* Top-right Quick Speed Toggle button inside board matching Stake screenshot */}
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setTurboMode(v => !v);
                }}
                title={isId ? 'Mode Cepat / Instan' : 'Fast / Instant Mode'}
                className={`absolute top-2.5 right-2.5 z-10 w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  turboMode
                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-300 shadow-lg'
                    : 'bg-[#1a2c38]/90 hover:bg-[#243c4d] border-[#2b4558] text-slate-200'
                }`}
              >
                <TimerReset className="w-4 h-4" />
              </button>

              <canvas
                ref={canvasRef}
                onClick={handleCanvasPointer}
                className="w-full h-full block cursor-pointer"
              />
            </div>
          </div>

          {/* Controls Panel (Bottom on Mobile matching Screenshot, Left 5 cols on Desktop) */}
          <div className="lg:col-span-5 lg:order-1 bg-[#162734] border border-[#203849] rounded-2xl p-3.5 space-y-3 shadow-xl">
            {/* 1. Primary Action Button ("Taruhan" / "Mulai Taruhan Otomatis") */}
            {betMode === 'manual' ? (
              <button
                type="button"
                onClick={handleManualDrop}
                className="w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer shadow-lg bg-[#1475e1] hover:bg-[#1e84f5] text-white shadow-[#1475e1]/25"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isId ? 'Taruhan' : 'Bet'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleToggleAutoBet()}
                className={`w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer shadow-lg ${
                  isAutoRunning
                    ? 'bg-[#ef234d] hover:bg-[#ff335c] text-white shadow-[#ef234d]/25'
                    : 'bg-[#1475e1] hover:bg-[#1e84f5] text-white shadow-[#1475e1]/25'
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
                    disabled={isAutoRunning}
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
                    disabled={isAutoRunning}
                    onClick={() => adjustBet('half')}
                    className="px-3.5 min-h-[44px] text-xs font-extrabold text-slate-100 hover:bg-[#2f495c] transition-colors cursor-pointer"
                  >
                    ½
                  </button>
                  <div className="w-px bg-[#162734]" />
                  <button
                    type="button"
                    disabled={isAutoRunning}
                    onClick={() => adjustBet('double')}
                    className="px-3.5 min-h-[44px] text-xs font-extrabold text-slate-100 hover:bg-[#2f495c] transition-colors cursor-pointer"
                  >
                    2×
                  </button>
                </div>
              </div>
            </div>

            {/* 3. Risk Difficulty ("Tingkat Kesulitan") & Pin Rows ("Pin") */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                {isId ? 'Tingkat Kesulitan' : 'Risk'}
              </label>
              <div className="relative">
                <select
                  disabled={isAutoRunning || activeBallsCount > 0}
                  value={risk}
                  onChange={e => {
                    playSound('click');
                    setInspectedBucket(null);
                    setRisk(e.target.value as PlinkoRiskLevel);
                  }}
                  className="w-full h-11 px-3 pr-9 rounded-xl bg-[#0f212e] border border-[#2a4254] text-sm font-bold text-white focus:outline-none focus:border-[#1475e1] appearance-none cursor-pointer disabled:opacity-60"
                >
                  {PLINKO_RISK_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id} className="bg-[#0f212e] text-white">
                      {isId ? opt.labelId : opt.labelEn}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                {isId ? 'Pin' : 'Rows'}
              </label>
              <div className="relative">
                <select
                  disabled={isAutoRunning || activeBallsCount > 0}
                  value={rows}
                  onChange={e => {
                    playSound('click');
                    setInspectedBucket(null);
                    setRows(Number(e.target.value) as PlinkoRows);
                  }}
                  className="w-full h-11 px-3 pr-9 rounded-xl bg-[#0f212e] border border-[#2a4254] text-sm font-bold text-white font-mono focus:outline-none focus:border-[#1475e1] appearance-none cursor-pointer disabled:opacity-60"
                >
                  {PLINKO_ROW_OPTIONS.map(r => (
                    <option key={r} value={r} className="bg-[#0f212e] text-white">
                      {r}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* 4. Auto-Bet Settings (Matches Keno Advanced Controls 1:1) */}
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
                      {isId ? 'Total Jatuhan' : 'Total Drops'}
                    </div>
                    <div className="text-base font-extrabold text-white font-mono tabular-nums mt-0.5">
                      {sessionStats.total}
                    </div>
                  </div>
                  <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      {isId ? 'Rasio Profit' : 'Win Rate'}
                    </div>
                    <div className="text-base font-extrabold text-[#00e701] font-mono tabular-nums mt-0.5">
                      {sessionStats.winRate}%
                    </div>
                  </div>
                  <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      {isId ? 'Pengali Tertinggi' : 'Best Multiplier'}
                    </div>
                    <div className="text-base font-extrabold text-amber-300 font-mono tabular-nums mt-0.5">
                      {formatPlinkoMultiplier(sessionStats.bestMult)}
                    </div>
                  </div>
                  <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      {isId ? 'Net PnL (Est. IDR)' : 'Net PnL (Est. IDR)'}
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
                      {isId ? 'Riwayat Taruhan Plinko' : 'Plinko Bet History'}
                    </h4>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistory([]);
                          plinkoService.saveHistory([]);
                        }}
                        className="text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        {isId ? 'Bersihkan' : 'Clear'}
                      </button>
                    )}
                  </div>

                  {history.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {isId ? 'Belum ada putaran tercatat.' : 'No drops recorded yet.'}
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
                                r.pnl >= 0
                                  ? 'bg-[#00e701]/15 text-[#00e701]'
                                  : 'bg-[#1b2e3d] text-slate-400'
                              }`}
                            >
                              {formatPlinkoMultiplier(r.multiplier)}
                            </span>
                            <div className="truncate">
                              <span className="text-white font-bold">
                                {r.rows}P · {r.risk.toUpperCase()}
                              </span>
                              <span className="text-slate-500 text-[10px] ml-2">
                                {new Date(r.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div
                              className={`font-extrabold ${
                                r.pnl >= 0 ? 'text-[#00e701]' : 'text-rose-400'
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
                      <span>{isId ? 'Verifikasi Permainan Adil (SHA-256)' : 'Provably Fair Verification (SHA-256)'}</span>
                    </h4>
                    <span className="font-mono text-[11px] text-slate-400">
                      Nonce: {seeds.nonce}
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
                            void plinkoService.rotateSeeds(customClientSeed).then(next => {
                              setSeeds(next);
                              setCustomClientSeed(next.clientSeed);
                              showToast({
                                type: 'success',
                                title: isId ? 'Seed Diperbarui' : 'Seeds Rotated',
                                message: isId ? 'Pair seed baru telah dibuat.' : 'New provably fair seed pair generated.'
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
