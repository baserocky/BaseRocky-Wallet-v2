import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { pulseIndexService, USER_RTP_OVERRIDES_UPDATED_EVENT } from '../services/pulseIndexService';
import {
  chickenService,
  ChickenCurrencyMode,
  ChickenDifficulty,
  ChickenFairSeeds,
  ChickenRoundRecord,
  CHICKEN_DIFFICULTY_OPTIONS,
  CHICKEN_RTP_PERCENT,
  CHICKEN_CONFIG_UPDATED_EVENT,
  buildChickenRoundRecord,
  formatChickenMultiplier,
  generateChickenRoundPlan,
  getChickenDifficultyMeta,
  getChickenMultipliers
} from '../services/chickenService';
import { ArcadeGameTarget } from './KenoGameModal';
import { CurrencyBadgeIcon, GameCurrencySelector } from './GameCurrencySelector';
import { StakeLiveStatsPanel } from './StakeLiveStatsPanel';
import { StakeWagerInput } from './StakeWagerInput';
import { GameBetReceiptModal } from './GameBetReceiptModal';
import {
  AppliedAssetDeltaItem,
  AppliedAssetTarget,
  ONCHAIN_GAME_OFFSETS_UPDATED_EVENT,
  WalletFundingSource,
  applyMultiChainGameDelta,
  collectAllWalletGameAssets,
  computeRoundLostAssets,
  convertBetweenGameCurrencies,
  convertGameCurrencyToIdr,
  formatBetEquivalentPreview,
  formatGameMoneyWithUnit,
  getAvailableBalanceInCurrency,
  getGameCurrencyMeta,
  loadSavedFundingSource,
  loadSavedGameCurrency,
  roundGameCurrencyAmount,
  savePreferredFundingSource,
  savePreferredGameCurrency,
  triggerBackgroundTreasurySettlement
} from '../services/gameWalletBridge';
import { ChickenConfig, NetworkId, UserGameRtpOverride } from '../types';
import confetti from 'canvas-confetti';
import {
  X,
  Volume2,
  VolumeX,
  Zap,
  ShieldCheck,
  History,
  RotateCcw,
  Check,
  Play,
  Square,
  BarChart3,
  ChevronDown,
  Footprints,
  Coins,
  ReceiptText
} from 'lucide-react';

interface ChickenGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: ArcadeGameTarget) => void;
}

interface ActiveRoundSession {
  roundId: string;
  difficulty: ChickenDifficulty;
  betAmount: number;
  currency: ChickenCurrencyMode;
  crashStep: number;
  maxSteps: number;
  multipliers: number[];
  seeds: ChickenFairSeeds;
  resultHash: string;
  stakedTarget: AppliedAssetTarget | null;
  stakedDeltas?: AppliedAssetDeltaItem[];
}

interface TrafficCarVisual {
  lane: number;
  y: number; // normalized canvas Y
  speed: number;
  color: string;
  length: number;
  isCrashCar?: boolean;
  impactDone?: boolean;
}

interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'feather' | 'dust' | 'spark';
}

const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;

const CAR_PALETTE = ['#3b82f6', '#ef4444', '#f59e0b', '#10b981', '#a855f7', '#06b6d4', '#e2e8f0'];

export const ChickenGameModal: React.FC<ChickenGameModalProps> = ({
  isOpen,
  onClose,
  onOpenDeposit,
  onSwitchGame
}) => {
  const {
    activeAccount,
    activeNetworkId,
    tokens,
    livePrices,
    getAccountBalances,
    getTokenBalance,
    manualAdjustUserBalance,
    refreshBalances,
    settleGameTreasuryTransfer,
    qrisConfig,
    showToast,
    settings,
    language
  } = useWallet();

  const isId = (language || settings?.language || 'id') === 'id';
  const idrPerUsd =
    Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000
      ? Number(qrisConfig.exchangeRateIdrPerUsd)
      : 16350;

  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const userOverrideRef = useRef<UserGameRtpOverride | null>(userOverride);
  userOverrideRef.current = userOverride;

  // Balances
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

  useEffect(() => {
    const bump = () => setBalanceTick(v => v + 1);
    window.addEventListener('baserocky_balances_updated', bump);
    window.addEventListener(ONCHAIN_GAME_OFFSETS_UPDATED_EVENT, bump);
    return () => {
      window.removeEventListener('baserocky_balances_updated', bump);
      window.removeEventListener(ONCHAIN_GAME_OFFSETS_UPDATED_EVENT, bump);
    };
  }, []);

  const walletPortfolio = useMemo(
    () =>
      collectAllWalletGameAssets({
        address: activeAccount?.address,
        tokens,
        getAccountBalances,
        getTokenBalance,
        livePrices,
        idrPerUsd
      }),
    [activeAccount?.address, getAccountBalances, getTokenBalance, tokens, livePrices, idrPerUsd, balanceTick]
  );

  const [fundingSource, setFundingSource] = useState<WalletFundingSource>(() => loadSavedFundingSource());
  const [currencyMode, setCurrencyMode] = useState<ChickenCurrencyMode>(() => loadSavedGameCurrency('IDR'));
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);

  const activeBalance = useMemo(
    () =>
      getAvailableBalanceInCurrency({
        portfolio: walletPortfolio,
        fundingSource,
        betCurrency: currencyMode,
        demoBalanceIdr,
        idrPerUsd
      }),
    [walletPortfolio, fundingSource, currencyMode, demoBalanceIdr, idrPerUsd]
  );

  const activeBalanceRef = useRef(activeBalance);
  activeBalanceRef.current = activeBalance;
  const walletPortfolioRef = useRef(walletPortfolio);
  walletPortfolioRef.current = walletPortfolio;
  const fundingSourceRef = useRef(fundingSource);
  fundingSourceRef.current = fundingSource;

  // Global Chicken RTP config & Server RTP overrides sync & live activity heartbeat
  const [chickenConfig, setChickenConfig] = useState<ChickenConfig>(() => chickenService.getConfig());
  const chickenConfigRef = useRef<ChickenConfig>(chickenConfig);
  chickenConfigRef.current = chickenConfig;

  useEffect(() => {
    if (!isOpen) return;
    setChickenConfig(chickenService.getConfig());
    setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    const onCfgUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<ChickenConfig>).detail;
      setChickenConfig(detail || chickenService.getConfig());
    };
    const onOvUpdate = () => {
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    };
    window.addEventListener(CHICKEN_CONFIG_UPDATED_EVENT, onCfgUpdate);
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    return () => {
      window.removeEventListener(CHICKEN_CONFIG_UPDATED_EVENT, onCfgUpdate);
      window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    };
  }, [isOpen, activeAccount?.address]);

  useEffect(() => {
    const addr = activeAccount?.address;
    if (!isOpen || !addr) return;
    let cancelled = false;
    const ping = async () => {
      const res = await pulseIndexService.reportGameActivity({
        userAddress: addr,
        gameType: 'chicken',
        event: 'heartbeat'
      });
      if (cancelled || !res) return;
      if (res.userOverride !== undefined) setUserOverride(res.userOverride);
      if (res.chickenConfig) setChickenConfig(res.chickenConfig);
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
        gameType: 'chicken',
        event: 'idle',
        activeBet: null
      });
    };
  }, [isOpen, activeAccount?.address]);

  // Game Mode & Settings
  const [betMode, setBetMode] = useState<'manual' | 'auto'>('manual');
  const [difficulty, setDifficulty] = useState<ChickenDifficulty>('medium');
  const [betInput, setBetInput] = useState<string>('5000');
  const [instantMode, setInstantMode] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Manual Round State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isStepping, setIsStepping] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [roundOutcome, setRoundOutcome] = useState<'idle' | 'playing' | 'cashed_out' | 'crashed'>('idle');
  const [crashedLane, setCrashedLane] = useState<number | null>(null);
  const [activeRound, setActiveRound] = useState<ActiveRoundSession | null>(null);
  const activeRoundRef = useRef<ActiveRoundSession | null>(null);
  activeRoundRef.current = activeRound;
  const currentStepRef = useRef<number>(0);
  currentStepRef.current = currentStep;
  const isPlayingRef = useRef<boolean>(false);
  isPlayingRef.current = isPlaying;

  // Auto-Bet State (Langkah slider + Sisa Langkah + Advanced Rules)
  const diffMeta = useMemo(() => getChickenDifficultyMeta(difficulty), [difficulty]);
  const laneMultipliers = useMemo(
    () => getChickenMultipliers(difficulty, chickenConfig.maxMultiplier),
    [difficulty, chickenConfig.maxMultiplier]
  );

  const [targetAutoSteps, setTargetAutoSteps] = useState<number>(5);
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

  // Keep targetAutoSteps clamped when difficulty changes
  useEffect(() => {
    setTargetAutoSteps(prev => Math.max(1, Math.min(diffMeta.maxSteps, prev)));
  }, [diffMeta.maxSteps]);

  // Live Stats & Info Drawer State
  const [showLiveStats, setShowLiveStats] = useState<boolean>(true);
  const [statsResetAt, setStatsResetAt] = useState<number>(0);
  const [activeInfoTab, setActiveInfoTab] = useState<'none' | 'history' | 'fairness'>('none');
  const [lastRound, setLastRound] = useState<ChickenRoundRecord | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<ChickenRoundRecord | null>(null);
  const [history, setHistory] = useState<ChickenRoundRecord[]>(() => chickenService.loadHistory());
  const [seeds, setSeeds] = useState<ChickenFairSeeds>(() => chickenService.loadSeeds());
  const [customClientSeed, setCustomClientSeed] = useState<string>(seeds.clientSeed);
  const [copiedHash, setCopiedHash] = useState(false);

  const mountedRef = useRef(true);
  const instantRef = useRef(instantMode);
  instantRef.current = instantMode;
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const betModeRef = useRef(betMode);
  betModeRef.current = betMode;
  const targetAutoStepsRef = useRef(targetAutoSteps);
  targetAutoStepsRef.current = targetAutoSteps;
  const laneMultLabelsRef = useRef<string[]>([]);
  laneMultLabelsRef.current = useMemo(
    () => laneMultipliers.map(m => formatChickenMultiplier(m)),
    [laneMultipliers]
  );

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const noiseBufRef = useRef<AudioBuffer | null>(null);

  // Canvas & Animation Refs (zero-reflow cached dimensions + frame-locked hop resolver)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasSizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 640,
    height: 340,
    dpr: 1
  });
  const animStateRef = useRef<{
    visualStep: number;
    fromStep: number;
    toStep: number;
    hopProgress: number; // 0..1
    hopStartMs: number;
    hopDurationMs: number;
    isHopping: boolean;
    hopWillCrash: boolean;
    hopResolver: (() => void) | null;
    cameraStep: number;
    shakeMag: number;
    outcome: 'idle' | 'playing' | 'cashed_out' | 'crashed';
    crashedLane: number | null;
    cars: TrafficCarVisual[];
    particles: FeatherParticle[];
    barrierPopTime: Record<number, number>;
  }>({
    visualStep: 0,
    fromStep: 0,
    toStep: 0,
    hopProgress: 1,
    hopStartMs: 0,
    hopDurationMs: 210,
    isHopping: false,
    hopWillCrash: false,
    hopResolver: null,
    cameraStep: 0,
    shakeMag: 0,
    outcome: 'idle',
    crashedLane: null,
    cars: [
      { lane: 2, y: -0.25, speed: 0.42, color: CAR_PALETTE[0], length: 68 },
      { lane: 4, y: -0.75, speed: 0.56, color: CAR_PALETTE[2], length: 74 },
      { lane: 6, y: -0.1, speed: 0.48, color: CAR_PALETTE[4], length: 66 },
      { lane: 8, y: -0.6, speed: 0.62, color: CAR_PALETTE[5], length: 70 }
    ],
    particles: [],
    barrierPopTime: {}
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Scroll lock & ensure seeds hashed on open
  useEffect(() => {
    if (!isOpen) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    void chickenService.ensureHashedSeeds().then(s => {
      if (mountedRef.current) {
        setSeeds(s);
        setCustomClientSeed(s.clientSeed);
      }
    });

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Keep sensible default bet when switching currency
  useEffect(() => {
    const meta = getGameCurrencyMeta(currencyMode);
    setBetInput(prev => {
      const val = parseFloat(prev.replace(/,/g, '.'));
      if (!Number.isFinite(val) || val <= 0) return String(meta.defaultBet);
      if (val < meta.minBet || val > Math.max(100, meta.defaultBet * 25)) return String(meta.defaultBet);
      if (!meta.isFiat && meta.code !== 'USDT' && meta.code !== 'DEMO' && val > meta.defaultBet * 10) {
        return String(meta.defaultBet);
      }
      return prev;
    });
  }, [currencyMode]);

  const parsedBet = useMemo(() => {
    const num = parseFloat(betInput.replace(/,/g, '.').trim());
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }, [betInput]);

  // Realistic Chicken Formant Synthesizer + Master Limiter + Traffic SFX
  const playSound = useCallback(
    (kind: 'click' | 'start' | 'hop' | 'cashout' | 'bigwin' | 'crash') => {
      if (!soundEnabled) return;
      try {
        if (!audioCtxRef.current) {
          const Ctx = window.AudioContext || (window as any).webkitAudioContext;
          if (Ctx) {
            const c = new Ctx();
            audioCtxRef.current = c;
            const comp = c.createDynamicsCompressor();
            comp.threshold.value = -14;
            comp.knee.value = 18;
            comp.ratio.value = 6;
            const master = c.createGain();
            master.gain.value = 0.85;
            comp.connect(master);
            master.connect(c.destination);
            masterGainRef.current = comp as unknown as GainNode;
          }
        }
        const ctx = audioCtxRef.current;
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();
        const dest = masterGainRef.current || ctx.destination;

        // Cached 0.4s noise buffer for breath/beak clicks, feather flutter, tire screech
        if (!noiseBufRef.current) {
          const len = Math.floor(ctx.sampleRate * 0.45);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            ch[i] = Math.random() * 2 - 1;
          }
          noiseBufRef.current = buf;
        }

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
          gain.connect(dest);
          osc.frequency.setValueAtTime(f0, t0);
          if (f1 > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.25));
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          osc.start(t0);
          osc.stop(t0 + dur + 0.01);
          osc.onended = () => {
            try {
              osc.disconnect();
              gain.disconnect();
            } catch {
              // ignore
            }
          };
        };

        // Vocal-tract formant chicken cluck ("petok / bok"): glottal pulse -> F1 throat + F2 beak bandpass + soft beak air click
        const playChickenCluck = (t0: number, pitchScale = 1, dur = 0.075, vol = 0.22) => {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          const baseF = 245 * pitchScale;
          osc.frequency.setValueAtTime(baseF * 0.82, t0);
          osc.frequency.exponentialRampToValueAtTime(baseF * 1.65, t0 + dur * 0.35);
          osc.frequency.exponentialRampToValueAtTime(baseF * 0.92, t0 + dur);

          // Throat formant F1 (~1020 Hz)
          const f1 = ctx.createBiquadFilter();
          f1.type = 'bandpass';
          f1.frequency.setValueAtTime(980 * Math.sqrt(pitchScale), t0);
          f1.frequency.exponentialRampToValueAtTime(1260 * Math.sqrt(pitchScale), t0 + dur * 0.45);
          f1.Q.value = 4.6;

          // Beak resonance F2 (~2250 Hz)
          const f2 = ctx.createBiquadFilter();
          f2.type = 'bandpass';
          f2.frequency.setValueAtTime(2150 * Math.sqrt(pitchScale), t0);
          f2.Q.value = 6.2;

          const amp = ctx.createGain();
          amp.gain.setValueAtTime(0.0001, t0);
          amp.gain.linearRampToValueAtTime(vol, t0 + 0.008);
          amp.gain.exponentialRampToValueAtTime(vol * 0.45, t0 + dur * 0.55);
          amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

          osc.connect(f1);
          osc.connect(f2);
          f1.connect(amp);
          f2.connect(amp);
          amp.connect(dest);

          osc.start(t0);
          osc.stop(t0 + dur + 0.02);
          osc.onended = () => {
            try {
              osc.disconnect();
              f1.disconnect();
              f2.disconnect();
              amp.disconnect();
            } catch {
              // ignore
            }
          };

          // Subtle beak air pop
          if (noiseBufRef.current) {
            const ns = ctx.createBufferSource();
            ns.buffer = noiseBufRef.current;
            const nf = ctx.createBiquadFilter();
            nf.type = 'bandpass';
            nf.frequency.value = 1850;
            nf.Q.value = 3.2;
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(vol * 0.18, t0);
            ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.028);
            ns.connect(nf);
            nf.connect(ng);
            ng.connect(dest);
            ns.start(t0);
            ns.stop(t0 + 0.032);
          }
        };

        // Panicked chicken squawk ("KOOAAAK-ak-ak!") with rapid syrinx vibrato
        const playChickenSquawk = (t0: number) => {
          const dur = 0.28;
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(520, t0);
          osc.frequency.exponentialRampToValueAtTime(920, t0 + 0.06);
          osc.frequency.exponentialRampToValueAtTime(340, t0 + dur);

          // 38 Hz throat warble LFO
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.value = 38;
          lfoGain.gain.value = 65;
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);

          const f1 = ctx.createBiquadFilter();
          f1.type = 'bandpass';
          f1.frequency.setValueAtTime(1420, t0);
          f1.frequency.exponentialRampToValueAtTime(980, t0 + dur);
          f1.Q.value = 3.8;

          const f2 = ctx.createBiquadFilter();
          f2.type = 'bandpass';
          f2.frequency.value = 2650;
          f2.Q.value = 5.0;

          const amp = ctx.createGain();
          amp.gain.setValueAtTime(0.0001, t0);
          amp.gain.linearRampToValueAtTime(0.32, t0 + 0.014);
          amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

          osc.connect(f1);
          osc.connect(f2);
          f1.connect(amp);
          f2.connect(amp);
          amp.connect(dest);

          lfo.start(t0);
          osc.start(t0);
          lfo.stop(t0 + dur + 0.01);
          osc.stop(t0 + dur + 0.01);

          // Trailing frantic mini-clucks
          playChickenCluck(t0 + 0.21, 1.38, 0.055, 0.16);
          playChickenCluck(t0 + 0.28, 1.18, 0.055, 0.13);
        };

        if (kind === 'click') {
          tone('sine', 640, 820, now, 0.035, 0.04);
        } else if (kind === 'start') {
          // Friendly double "bok-bok!" + game start chime
          const jitter = 0.96 + Math.random() * 0.08;
          playChickenCluck(now, 1.0 * jitter, 0.068, 0.2);
          playChickenCluck(now + 0.085, 1.14 * jitter, 0.075, 0.22);
          tone('triangle', 440, 587.33, now, 0.08, 0.045);
        } else if (kind === 'hop') {
          // Organic hen hop cluck + soft feather air rustle + light footstep pop
          const jitter = 0.92 + Math.random() * 0.18;
          playChickenCluck(now, 1.08 * jitter, 0.062, 0.21);
          if (Math.random() > 0.45) {
            playChickenCluck(now + 0.055, 1.24 * jitter, 0.048, 0.14);
          }
          tone('sine', 320, 590, now, 0.065, 0.045);
        } else if (kind === 'cashout') {
          // Happy double cluck + bright cashout arpeggio
          playChickenCluck(now, 1.12, 0.065, 0.2);
          playChickenCluck(now + 0.075, 1.32, 0.085, 0.22);
          [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
            tone('triangle', f, f * 1.01, now + 0.04 + i * 0.045, 0.14, 0.065);
          });
        } else if (kind === 'bigwin') {
          // Expressive rooster/hen celebration crow ("kuk-kuk-kukuruyuk!") + fanfare
          playChickenCluck(now, 1.05, 0.06, 0.2);
          playChickenCluck(now + 0.07, 1.2, 0.065, 0.22);
          playChickenCluck(now + 0.14, 1.38, 0.13, 0.24);
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            tone('triangle', f, f * 1.02, now + 0.05 + i * 0.05, 0.22, 0.08);
          });
        } else if (kind === 'crash') {
          // Brief car horn + tire screech + panicked chicken squawk + impact thud
          tone('sawtooth', 415, 405, now, 0.11, 0.055);
          tone('sawtooth', 523, 512, now, 0.11, 0.045);
          if (noiseBufRef.current) {
            const ns = ctx.createBufferSource();
            ns.buffer = noiseBufRef.current;
            const tf = ctx.createBiquadFilter();
            tf.type = 'bandpass';
            tf.frequency.setValueAtTime(2700, now);
            tf.frequency.exponentialRampToValueAtTime(1250, now + 0.16);
            tf.Q.value = 6.5;
            const tg = ctx.createGain();
            tg.gain.setValueAtTime(0.08, now);
            tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
            ns.connect(tf);
            tf.connect(tg);
            tg.connect(dest);
            ns.start(now);
            ns.stop(now + 0.18);
          }
          playChickenSquawk(now + 0.03);
          tone('sine', 135, 42, now + 0.04, 0.18, 0.12);
        }
      } catch {
        // ignore audio errors
      }
    },
    [soundEnabled]
  );

  const playSoundRef = useRef(playSound);
  playSoundRef.current = playSound;

  // Balance delta adjuster across wallet chains & demo
  const applyBalanceDelta = useCallback(
    async (
      mode: ChickenCurrencyMode,
      delta: number,
      note: string,
      preferredTarget?: AppliedAssetTarget | null
    ): Promise<{ ok: boolean; primaryTarget: AppliedAssetTarget | null; deltas: AppliedAssetDeltaItem[] }> => {
      if (mode === 'DEMO') {
        setDemoBalanceIdr(prev => Math.max(0, Math.round(prev + delta)));
        return { ok: true, primaryTarget: null, deltas: [] };
      }
      if (!activeAccount?.address) return { ok: false, primaryTarget: null, deltas: [] };
      try {
        const res = await applyMultiChainGameDelta({
          address: activeAccount.address,
          fundingSource: fundingSourceRef.current,
          betCurrency: mode,
          deltaCurrencyAmount: delta,
          idrPerUsd,
          portfolio: walletPortfolioRef.current,
          manualAdjustUserBalance,
          refreshBalances,
          note,
          preferredCreditTarget: preferredTarget
        });
        setBalanceTick(v => v + 1);
        return { ok: Boolean(res.ok), primaryTarget: res.primaryTarget, deltas: res.deltas || [] };
      } catch (err) {
        console.warn('Chicken balance update warning:', err);
        return { ok: false, primaryTarget: null, deltas: [] };
      }
    },
    [activeAccount?.address, idrPerUsd, manualAdjustUserBalance, refreshBalances]
  );

  const applyBalanceDeltaRef = useRef(applyBalanceDelta);
  applyBalanceDeltaRef.current = applyBalanceDelta;

  const adjustBet = (factor: 'half' | 'double') => {
    if (isPlaying || isAutoRunning) return;
    playSound('click');
    NativeBridge.hapticFeedback('light');
    const meta = getGameCurrencyMeta(currencyMode);
    const base = parsedBet > 0 ? parsedBet : meta.defaultBet;
    const next = factor === 'half' ? base / 2 : base * 2;
    const clamped = Math.min(
      activeBalance > 0 ? activeBalance : next,
      Math.max(meta.minBet, next)
    );
    setBetInput(String(roundGameCurrencyAmount(clamped, currencyMode, clamped)));
  };

  // Helper to record & report a settled Chicken round
  const finalizeAndReportRound = useCallback(
    async (params: {
      round: ActiveRoundSession;
      stepsCompleted: number;
      isWin: boolean;
      multiplier: number;
    }): Promise<ChickenRoundRecord> => {
      const { round, stepsCompleted, isWin, multiplier } = params;
      const settled = buildChickenRoundRecord({
        difficulty: round.difficulty,
        stepsCompleted,
        maxSteps: round.maxSteps,
        crashStep: round.crashStep,
        multiplier,
        isWin,
        betAmount: round.betAmount,
        currency: round.currency,
        seeds: round.seeds,
        resultHash: round.resultHash,
        houseFeePercent: chickenConfigRef.current.houseFeePercent
      });

      if (settled.payout > 0) {
        await applyBalanceDeltaRef.current(
          settled.currency,
          settled.payout,
          `Chicken Cashout Step ${stepsCompleted} (${formatChickenMultiplier(settled.multiplier)})`,
          round.stakedTarget
        );
      }

      if (mountedRef.current) {
        setSeeds(round.seeds);
        setLastRound(settled);
        setHistory(prev => {
          const next = [settled, ...prev].slice(0, 120);
          window.setTimeout(() => chickenService.saveHistory(next), 0);
          return next;
        });
      }

      const toIdr = (v: number) => convertGameCurrencyToIdr(v, settled.currency, idrPerUsd);
      chickenService.saveConfig({
        ...chickenConfigRef.current,
        totalRounds: chickenConfigRef.current.totalRounds + 1,
        totalWins: chickenConfigRef.current.totalWins + (settled.isWin ? 1 : 0),
        totalLosses: chickenConfigRef.current.totalLosses + (settled.isWin ? 0 : 1),
        totalVolumeIdr: chickenConfigRef.current.totalVolumeIdr + toIdr(settled.betAmount),
        totalPayoutIdr: chickenConfigRef.current.totalPayoutIdr + toIdr(settled.payout),
        updatedAt: Date.now()
      });

      if (activeAccount?.address) {
        const netIdrForLog: NetworkId =
          round.stakedTarget?.networkId ||
          (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId);
        const lostAssets = computeRoundLostAssets({
          betAmount: settled.betAmount,
          payoutAmount: settled.payout,
          houseFee: settled.houseFee,
          currency: settled.currency,
          idrPerUsd,
          stakedDeltas: round.stakedDeltas,
          fallbackTarget: round.stakedTarget
        });

        if (lostAssets.length > 0) {
          triggerBackgroundTreasurySettlement({
            roundId: settled.id,
            userAddress: activeAccount.address,
            lostAssets,
            reason: `Chicken ${getChickenDifficultyMeta(settled.difficulty).labelEn} (${stepsCompleted}/${settled.maxSteps})`,
            settleGameTreasuryTransfer
          });
        }

        void pulseIndexService
          .reportGameActivity({
            userAddress: activeAccount.address,
            gameType: 'chicken',
            event: 'chicken_round',
            activeBet: null,
            settledRound: {
              id: settled.id,
              gameType: 'chicken',
              indexLabel: `Chicken ${getChickenDifficultyMeta(settled.difficulty).labelEn} (${stepsCompleted}/${settled.maxSteps})`,
              currency: settled.currency,
              betAmount: settled.betAmount,
              payout: settled.payout,
              pnl: settled.pnl,
              houseFee: settled.houseFee,
              multiplier: settled.multiplier,
              networkId: netIdrForLog,
              outcome: settled.isWin ? 'win' : 'loss',
              lostAssets,
              timestamp: settled.timestamp,
              volumeIdr: toIdr(settled.betAmount),
              payoutIdr: toIdr(settled.payout)
            }
          })
          .then(res => {
            if (res?.userOverride && mountedRef.current) setUserOverride(res.userOverride);
            if (res?.chickenConfig && mountedRef.current) setChickenConfig(res.chickenConfig);
          });
      }

      return settled;
    },
    [activeAccount?.address, activeNetworkId, idrPerUsd, settleGameTreasuryTransfer]
  );

  // Frame-locked hop & crash trigger synchronized strictly with rAF animation clock (zero setTimeout jitter)
  const triggerVisualHop = useCallback((from: number, to: number, isCrash: boolean): Promise<void> => {
    const st = animStateRef.current;
    // Resolve any prior unfinished hop cleanly
    if (st.hopResolver) {
      const prevResolve = st.hopResolver;
      st.hopResolver = null;
      prevResolve();
    }

    const dur = isCrash
      ? instantRef.current
        ? 75
        : 260
      : instantRef.current
      ? 50
      : 210;

    st.fromStep = from;
    st.toStep = to;
    st.hopProgress = 0;
    st.hopStartMs = performance.now();
    st.hopDurationMs = dur;
    st.isHopping = true;
    st.hopWillCrash = isCrash;
    st.outcome = 'playing';
    st.crashedLane = null;

    if (isCrash) {
      // Launch oncoming crash car so it arrives directly at chickenY (0.62) right around impact!
      st.cars = [
        ...st.cars.filter(c => !c.isCrashCar && c.lane !== to),
        {
          lane: to,
          y: -0.22,
          speed: (0.84 / (dur / 1000)), // reaches ~0.62 at end of hop
          color: '#ef4444',
          length: 76,
          isCrashCar: true,
          impactDone: false
        }
      ];
    } else {
      st.barrierPopTime[to] = performance.now() + dur;
    }

    return new Promise(resolve => {
      st.hopResolver = resolve;
    });
  }, []);

  const resetVisualBoard = useCallback(() => {
    const st = animStateRef.current;
    if (st.hopResolver) {
      const r = st.hopResolver;
      st.hopResolver = null;
      r();
    }
    st.visualStep = 0;
    st.fromStep = 0;
    st.toStep = 0;
    st.hopProgress = 1;
    st.isHopping = false;
    st.hopWillCrash = false;
    st.cameraStep = 0;
    st.shakeMag = 0;
    st.outcome = 'idle';
    st.crashedLane = null;
    st.cars = st.cars.filter(c => !c.isCrashCar);
    st.particles = [];
    st.barrierPopTime = {};
    setCurrentStep(0);
    setRoundOutcome('idle');
    setCrashedLane(null);
  }, []);

  // Validate bet helper
  const validateBetInput = useCallback(
    (betAmt: number): boolean => {
      if (chickenConfigRef.current.enabled === false) {
        showToast({
          type: 'warning',
          title: isId ? 'Chicken Sedang Dijeda' : 'Chicken Temporarily Paused',
          message: isId
            ? 'Permainan Chicken sedang dinonaktifkan sementara oleh Admin.'
            : 'Chicken game is temporarily disabled by admin.'
        });
        return false;
      }
      if (userOverrideRef.current?.isBlocked) {
        showToast({
          type: 'error',
          title: isId ? 'Akses Permainan Dibatasi' : 'Access Restricted',
          message: isId
            ? 'Akun Anda sedang dibatasi sementara oleh admin.'
            : 'Your account is temporarily restricted.'
        });
        return false;
      }
      const meta = getGameCurrencyMeta(currencyMode);
      if (!Number.isFinite(betAmt) || betAmt < meta.minBet) {
        showToast({
          type: 'warning',
          title: isId ? 'Nominal Terlalu Kecil' : 'Bet Too Small',
          message: isId
            ? `Minimal taruhan ${formatGameMoneyWithUnit(meta.minBet, currencyMode)}.`
            : `Minimum bet is ${formatGameMoneyWithUnit(meta.minBet, currencyMode)}.`
        });
        return false;
      }
      if (betAmt > activeBalanceRef.current) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance',
          message: isId
            ? `Saldo ${currencyMode} Anda tidak mencukupi. Isi saldo atau gunakan mode DEMO.`
            : `Insufficient ${currencyMode} balance. Deposit or switch to DEMO mode.`
        });
        return false;
      }
      return true;
    },
    [currencyMode, isId, showToast]
  );

  // Start a Manual Round
  const handleStartManualRound = async () => {
    if (isPlaying || isAutoRunning) return;
    if (!validateBetInput(parsedBet)) return;

    playSound('start');
    NativeBridge.hapticFeedback('light');

    const betAmt = parsedBet;
    const stakedRes = await applyBalanceDeltaRef.current(
      currencyMode,
      -betAmt,
      `Chicken Bet (${getChickenDifficultyMeta(difficulty).labelEn})`
    );
    if (currencyMode !== 'DEMO' && (!stakedRes.ok || stakedRes.deltas.length === 0)) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Memotong Saldo' : 'Balance Debit Failed',
        message: isId
          ? 'Saldo tidak mencukupi atau gagal diperbarui. Silakan coba lagi.'
          : 'Insufficient balance or debit failed. Please try again.'
      });
      return;
    }

    const plan = await generateChickenRoundPlan({
      difficulty,
      config: chickenConfigRef.current,
      userOverride: userOverrideRef.current
    });

    if (!mountedRef.current) return;
    setSeeds(plan.seeds);

    const round: ActiveRoundSession = {
      roundId: `chk_${Date.now()}`,
      difficulty,
      betAmount: betAmt,
      currency: currencyMode,
      crashStep: plan.crashStep,
      maxSteps: plan.maxSteps,
      multipliers: plan.multipliers,
      seeds: plan.seeds,
      resultHash: plan.resultHash,
      stakedTarget: stakedRes.primaryTarget,
      stakedDeltas: stakedRes.deltas
    };

    resetVisualBoard();
    animStateRef.current.outcome = 'playing';
    setActiveRound(round);
    activeRoundRef.current = round;
    setIsPlaying(true);
    setRoundOutcome('playing');

    if (activeAccount?.address) {
      void pulseIndexService.reportGameActivity({
        userAddress: activeAccount.address,
        gameType: 'chicken',
        event: 'heartbeat',
        activeBet: {
          id: round.roundId,
          gameType: 'chicken',
          currency: currencyMode,
          betAmount: betAmt,
          indexLabel: `Chicken ${getChickenDifficultyMeta(difficulty).labelEn}`,
          startedAt: Date.now()
        }
      });
    }
  };

  // Manual Cashout
  const handleCashout = useCallback(async () => {
    const round = activeRoundRef.current;
    const step = currentStepRef.current;
    if (!round || !isPlayingRef.current || step < 1 || isStepping) return;

    setIsPlaying(false);
    isPlayingRef.current = false;
    setActiveRound(null);
    activeRoundRef.current = null;
    setRoundOutcome('cashed_out');
    animStateRef.current.outcome = 'cashed_out';

    const mult = round.multipliers[step - 1] || 1;
    const settled = await finalizeAndReportRound({
      round,
      stepsCompleted: step,
      isWin: true,
      multiplier: mult
    });

    if (mult >= 5) {
      playSoundRef.current('bigwin');
      NativeBridge.hapticFeedback('success');
      try {
        confetti({
          particleCount: 30,
          spread: 65,
          disableForReducedMotion: true,
          origin: { y: 0.45 },
          colors: ['#00e701', '#38bdf8', '#fbbf24', '#ffffff']
        });
      } catch {
        // ignore
      }
    } else {
      playSoundRef.current('cashout');
      NativeBridge.hapticFeedback('light');
    }

    if (mountedRef.current) {
      showToast({
        type: 'success',
        title: isId ? `Cashout ${formatChickenMultiplier(settled.multiplier)}` : `Cashed Out ${formatChickenMultiplier(settled.multiplier)}`,
        message: `+${formatGameMoneyWithUnit(settled.payout, settled.currency)}`
      });
    }
  }, [finalizeAndReportRound, isId, isStepping, showToast]);

  // Manual Step Forward ("Pergi")
  const handleStepForward = useCallback(async () => {
    const round = activeRoundRef.current;
    if (!round || !isPlayingRef.current || isStepping) return;

    const prevStep = currentStepRef.current;
    const nextStep = prevStep + 1;
    if (nextStep > round.maxSteps) return;

    setIsStepping(true);
    const willCrash = nextStep >= round.crashStep;

    if (!willCrash) {
      playSoundRef.current('hop');
      NativeBridge.hapticFeedback('light');
    }

    await triggerVisualHop(prevStep, nextStep, willCrash);
    if (!mountedRef.current) return;

    if (willCrash) {
      playSoundRef.current('crash');
      NativeBridge.hapticFeedback('error');
      setCrashedLane(nextStep);
      setIsPlaying(false);
      isPlayingRef.current = false;
      setActiveRound(null);
      activeRoundRef.current = null;
      setRoundOutcome('crashed');
      setIsStepping(false);

      await finalizeAndReportRound({
        round,
        stepsCompleted: prevStep,
        isWin: false,
        multiplier: 0
      });
      return;
    }

    setCurrentStep(nextStep);
    currentStepRef.current = nextStep;
    setIsStepping(false);

    // Reached final lane! Auto-cashout max win
    if (nextStep >= round.maxSteps) {
      setIsPlaying(false);
      isPlayingRef.current = false;
      setActiveRound(null);
      activeRoundRef.current = null;
      setRoundOutcome('cashed_out');
      animStateRef.current.outcome = 'cashed_out';

      const maxMult = round.multipliers[nextStep - 1] || 1;
      await finalizeAndReportRound({
        round,
        stepsCompleted: nextStep,
        isWin: true,
        multiplier: maxMult
      });
      playSoundRef.current('bigwin');
      NativeBridge.hapticFeedback('success');
      try {
        confetti({
          particleCount: 40,
          spread: 70,
          disableForReducedMotion: true,
          origin: { y: 0.45 },
          colors: ['#00e701', '#38bdf8', '#fbbf24', '#ffffff']
        });
      } catch {
        // ignore
      }
    }
  }, [finalizeAndReportRound, isStepping, triggerVisualHop]);

  // Auto-Bet Single Round Executor
  const executeSingleAutoRound = useCallback(
    async (betAmt: number, goalSteps: number): Promise<ChickenRoundRecord | null> => {
      if (!validateBetInput(betAmt)) return null;

      const stakedRes = await applyBalanceDeltaRef.current(
        currencyMode,
        -betAmt,
        `Chicken Auto Bet (${getChickenDifficultyMeta(difficulty).labelEn})`
      );
      if (currencyMode !== 'DEMO' && (!stakedRes.ok || stakedRes.deltas.length === 0)) {
        showToast({
          type: 'error',
          title: isId ? 'Gagal Memotong Saldo' : 'Balance Debit Failed',
          message: isId
            ? 'Saldo tidak mencukupi atau gagal diperbarui. Silakan coba lagi.'
            : 'Insufficient balance or debit failed. Please try again.'
        });
        return null;
      }

      const plan = await generateChickenRoundPlan({
        difficulty,
        targetAutoSteps: goalSteps,
        config: chickenConfigRef.current,
        userOverride: userOverrideRef.current
      });

      if (!mountedRef.current) return null;
      setSeeds(plan.seeds);

      const round: ActiveRoundSession = {
        roundId: `chk_auto_${Date.now()}`,
        difficulty,
        betAmount: betAmt,
        currency: currencyMode,
        crashStep: plan.crashStep,
        maxSteps: plan.maxSteps,
        multipliers: plan.multipliers,
        seeds: plan.seeds,
        resultHash: plan.resultHash,
        stakedTarget: stakedRes.primaryTarget,
        stakedDeltas: stakedRes.deltas
      };

      resetVisualBoard();
      animStateRef.current.outcome = 'playing';
      setRoundOutcome('playing');

      const clampedGoal = Math.max(1, Math.min(plan.maxSteps, goalSteps));
      let completedSteps = 0;
      let crashedAt: number | null = null;

      for (let step = 1; step <= clampedGoal; step++) {
        if (!mountedRef.current || !autoRunningRef.current) {
          // If user clicked Stop mid-run after completing >= 1 step, cashout gracefully
          if (completedSteps >= 1) break;
          // If stopped before step 1 even happened, proceed cleanly
        }
        const willCrash = step >= plan.crashStep;
        if (!willCrash) {
          playSoundRef.current('hop');
        }
        await triggerVisualHop(step - 1, step, willCrash);
        if (!mountedRef.current) return null;

        if (willCrash) {
          crashedAt = step;
          playSoundRef.current('crash');
          NativeBridge.hapticFeedback('error');
          setCrashedLane(step);
          setRoundOutcome('crashed');
          break;
        } else {
          completedSteps = step;
          setCurrentStep(step);
        }
      }

      if (crashedAt !== null) {
        return finalizeAndReportRound({
          round,
          stepsCompleted: completedSteps,
          isWin: false,
          multiplier: 0
        });
      }

      const winMult = plan.multipliers[completedSteps - 1] || 1;
      setRoundOutcome('cashed_out');
      animStateRef.current.outcome = 'cashed_out';
      const settled = await finalizeAndReportRound({
        round,
        stepsCompleted: completedSteps,
        isWin: true,
        multiplier: winMult
      });
      if (winMult >= 5) {
        playSoundRef.current('bigwin');
      } else {
        playSoundRef.current('cashout');
      }
      return settled;
    },
    [
      currencyMode,
      difficulty,
      finalizeAndReportRound,
      resetVisualBoard,
      triggerVisualHop,
      validateBetInput
    ]
  );

  // Start / Stop Auto-Bet Loop
  const handleToggleAutoBet = async () => {
    if (isAutoRunning) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      return;
    }
    if (isPlaying) return;
    if (!validateBetInput(parsedBet)) return;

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
      const settled = await executeSingleAutoRound(currentAutoBet, targetAutoSteps);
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
              ? `Taruhan otomatis berhenti pada profit +${formatGameMoneyWithUnit(cumulativePnl, currencyMode)}.`
              : `Autobet stopped at profit +${formatGameMoneyWithUnit(cumulativePnl, currencyMode)}.`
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

        let nextBet = currentAutoBet;
        if (settled.isWin) {
          nextBet = onWinMode === 'reset' ? baseBetSnapshot : currentAutoBet * (1 + winIncPct / 100);
        } else {
          nextBet = onLossMode === 'reset' ? baseBetSnapshot : currentAutoBet * (1 + lossIncPct / 100);
        }
        const stepMeta = getGameCurrencyMeta(currencyMode);
        const formattedNext = Math.max(
          stepMeta.autoStepMin,
          roundGameCurrencyAmount(nextBet, currencyMode, nextBet)
        );
        currentAutoBet = formattedNext;
        setBetInput(String(formattedNext));
      }

      await new Promise(r => setTimeout(r, instantRef.current ? 110 : 320));
    }

    if (mountedRef.current) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      setAutoRemaining(0);
    }
  };

  // Safe Close handler (auto-cashouts if player already stepped safely >= 1)
  const handleCloseModal = () => {
    if (isAutoRunning) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
    }
    if (isPlayingRef.current && currentStepRef.current >= 1 && activeRoundRef.current) {
      void handleCashout();
    } else if (isPlayingRef.current && currentStepRef.current === 0 && activeRoundRef.current) {
      // Refund unused initial bet if 0 steps taken
      const r = activeRoundRef.current;
      void applyBalanceDeltaRef.current(
        r.currency,
        r.betAmount,
        'Chicken Cancel Refund (0 steps)',
        r.stakedTarget
      );
      setIsPlaying(false);
      setActiveRound(null);
    }
    onClose();
  };

  // Spacebar / Enter shortcut for Pergi in Manual mode
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (e.code === 'Space' && betMode === 'manual' && isPlayingRef.current && !isAutoRunning) {
        e.preventDefault();
        void handleStepForward();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [betMode, handleStepForward, isAutoRunning, isOpen]);

  // Sync Canvas Dimensions via ResizeObserver (avoids per-frame DOM reflow stutters)
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(1.35, window.devicePixelRatio || 1);
      canvasSizeRef.current = {
        width: rect.width,
        height: rect.height,
        dpr
      };
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    if (ro) ro.observe(canvas);
    window.addEventListener('resize', updateSize);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [isOpen]);

  // Continuous 60/120FPS HTML5 Canvas Road Renderer (never restarts on slider/mode tweaks!)
  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    let lastTs = performance.now();

    const drawRoundRect = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      r: number
    ) => {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    };

    const spawnParticles = (
      st: typeof animStateRef.current,
      x: number,
      y: number,
      kind: 'feather' | 'dust' | 'spark',
      count: number
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = kind === 'feather' ? Math.random() * Math.PI * 2 : -Math.PI + Math.random() * Math.PI;
        const spd = kind === 'feather' ? 75 + Math.random() * 145 : 30 + Math.random() * 65;
        st.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - (kind === 'feather' ? 50 : 15),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          size: kind === 'feather' ? 4 + Math.random() * 5 : 2.5 + Math.random() * 3,
          alpha: 1,
          life: 0,
          maxLife: kind === 'feather' ? 0.65 + Math.random() * 0.35 : 0.35 + Math.random() * 0.2,
          color:
            kind === 'feather'
              ? i % 5 === 0
                ? '#ef4444'
                : '#f8fafc'
              : kind === 'spark'
              ? '#00e701'
              : '#64748b',
          kind
        });
      }
      if (st.particles.length > 60) {
        st.particles.splice(0, st.particles.length - 60);
      }
    };

    const drawChickenSprite = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      hopArc: number,
      hopT: number,
      isHopping: boolean,
      state: 'idle' | 'playing' | 'cashed_out' | 'crashed',
      timeSec: number
    ) => {
      ctx.save();
      const breathe = state === 'crashed' ? 0 : Math.sin(timeSec * 4.5) * 1.4;
      const drawY = cy - hopArc + breathe;

      // Ground shadow
      const shadowScale = Math.max(0.5, 1 - hopArc / 48);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 20, 19 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, drawY);
      if (state === 'crashed') {
        ctx.rotate(0.48);
        ctx.scale(1.16, 0.68);
      } else if (isHopping && hopArc > 1.5) {
        const tilt = Math.cos(hopT * Math.PI) * -0.14;
        ctx.rotate(tilt);
        const stretch = 1 + hopArc / 110;
        ctx.scale(1 / Math.sqrt(stretch), stretch);
      }

      // Feet (tuck slightly during airborne jump)
      const footLift = isHopping ? Math.sin(hopT * Math.PI) * 5 : 0;
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-6 - footLift * 0.4, 20 - footLift);
      ctx.moveTo(-9 - footLift * 0.4, 20 - footLift);
      ctx.lineTo(-3 - footLift * 0.4, 20 - footLift);
      ctx.moveTo(6, 12);
      ctx.lineTo(6 - footLift * 0.4, 20 - footLift);
      ctx.moveTo(3 - footLift * 0.4, 20 - footLift);
      ctx.lineTo(9 - footLift * 0.4, 20 - footLift);
      ctx.stroke();

      // Tail feathers
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(-15, -2, 8, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Plump white body
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-1, 2, 16, 13, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Animated flapping wing during hop!
      ctx.save();
      ctx.translate(-4, 2);
      if (isHopping) {
        ctx.rotate(-0.45 + Math.sin(hopT * Math.PI * 3) * 0.45);
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, 1, 9, 6.5, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Neck & Head
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8, -9, 10, 0, Math.PI * 2);
      ctx.fill();

      // Red Comb on head
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(4, -19, 3.6, 0, Math.PI * 2);
      ctx.arc(9, -20.5, 4, 0, Math.PI * 2);
      ctx.arc(13.5, -18, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Orange Beak
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(16, -11);
      ctx.lineTo(24, -8);
      ctx.lineTo(16, -5);
      ctx.closePath();
      ctx.fill();

      // Red Wattle under beak
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(15, -3, 2.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      if (state === 'crashed') {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(9, -13);
        ctx.lineTo(13, -9);
        ctx.moveTo(13, -13);
        ctx.lineTo(9, -9);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(11.5, -10.5, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(12.2, -11.2, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cashout halo dot
      if (state === 'cashed_out') {
        ctx.fillStyle = '#00e701';
        ctx.beginPath();
        ctx.arc(8, -28, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawCarSprite = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      carLen: number,
      color: string
    ) => {
      const w = 44;
      const h = carLen;
      ctx.save();
      ctx.translate(cx, cy);

      // Wheels
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-w / 2 - 2, -h / 2 + 10, 4, 14);
      ctx.fillRect(w / 2 - 2, -h / 2 + 10, 4, 14);
      ctx.fillRect(-w / 2 - 2, h / 2 - 24, 4, 14);
      ctx.fillRect(w / 2 - 2, h / 2 - 24, 4, 14);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      drawRoundRect(ctx, -w / 2 + 2, -h / 2 + 4, w, h, 11);
      ctx.fill();

      // Body
      ctx.fillStyle = color;
      drawRoundRect(ctx, -w / 2, -h / 2, w, h, 10);
      ctx.fill();

      // Roof / Cabin
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      drawRoundRect(ctx, -w / 2 + 5, -h / 2 + 12, w - 10, h * 0.5, 6);
      ctx.fill();

      // Front windshield facing down (towards chicken path)
      ctx.fillStyle = '#93c5fd';
      drawRoundRect(ctx, -w / 2 + 6, h / 2 - 22, w - 12, 10, 3);
      ctx.fill();

      // Headlights at bottom (+y)
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-w / 2 + 5, h / 2 - 4, 8, 4);
      ctx.fillRect(w / 2 - 13, h / 2 - 4, 8, 4);

      // Taillights at top (-y)
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-w / 2 + 6, -h / 2, 7, 3);
      ctx.fillRect(w / 2 - 13, -h / 2, 7, 3);

      // Headlight beam cones
      const grad = ctx.createLinearGradient(0, h / 2, 0, h / 2 + 28);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.3)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 4, h / 2);
      ctx.lineTo(-w / 2 - 6, h / 2 + 28);
      ctx.lineTo(w / 2 + 6, h / 2 + 28);
      ctx.lineTo(w / 2 - 4, h / 2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const timeSec = now / 1000;

      const canvas = canvasRef.current;
      if (canvas) {
        const { width: W, height: H, dpr } = canvasSizeRef.current;
        const ctx = canvas.getContext('2d');
        if (ctx && W > 0 && H > 0) {
          ctx.save();
          ctx.scale(dpr, dpr);

          const st = animStateRef.current;
          const laneW = Math.max(78, Math.min(96, W / 4.3));
          const sidewalkW = Math.max(82, Math.min(104, W * 0.24));
          const chickenY = H * 0.62;

          // Frame-locked hop progression using real elapsed time
          let finishedHopResolver: (() => void) | null = null;
          if (st.isHopping) {
            const rawT = Math.min(1, Math.max(0, (now - st.hopStartMs) / Math.max(16, st.hopDurationMs)));
            st.hopProgress = rawT;
            if (rawT >= 1) {
              st.isHopping = false;
              st.visualStep = st.toStep;
              if (st.hopWillCrash) {
                st.outcome = 'crashed';
                st.crashedLane = st.toStep;
                st.shakeMag = 7;
              } else {
                st.outcome = 'playing';
              }
              finishedHopResolver = st.hopResolver;
              st.hopResolver = null;
            }
          }

          // Smooth cubic ease-out horizontal transition
          const hopT = st.hopProgress;
          const easedT = 1 - Math.pow(1 - hopT, 3);
          const effectiveChickenStep = st.isHopping
            ? st.fromStep + (st.toStep - st.fromStep) * easedT
            : st.visualStep;

          const hopArc = st.isHopping ? Math.sin(hopT * Math.PI) * 28 : 0;

          // Frame-rate independent spring-damped horizontal camera tracking
          const targetCamStep = Math.max(0, effectiveChickenStep - 1.5);
          const camAlpha = 1 - Math.exp(-11 * dt);
          st.cameraStep += (targetCamStep - st.cameraStep) * camAlpha;
          const scrollOffsetX = st.cameraStep * laneW;
          const roadStartX = sidewalkW - scrollOffsetX;

          // Spawn impact feathers or landing dust right at hop completion frame
          if (finishedHopResolver) {
            const landX =
              st.toStep < 1
                ? roadStartX - 38
                : roadStartX + (st.toStep - 0.5) * laneW;
            if (st.hopWillCrash) {
              spawnParticles(st, landX, chickenY - 12, 'feather', 18);
            } else {
              spawnParticles(st, landX, chickenY + 8, 'dust', 5);
            }
            const res = finishedHopResolver;
            queueMicrotask(res);
          }

          // Camera impact shake decay
          if (st.shakeMag > 0.1) {
            const sx = (Math.random() - 0.5) * st.shakeMag;
            const sy = (Math.random() - 0.5) * st.shakeMag;
            ctx.translate(sx, sy);
            st.shakeMag *= Math.exp(-12 * dt);
          } else {
            st.shakeMag = 0;
          }

          // 1. Background Road Asphalt
          ctx.fillStyle = '#181e24';
          ctx.fillRect(-10, -10, W + 20, H + 20);

          const padY = chickenY + 4;
          const pillY = padY + 34;

          // 2. Left Sidewalk Curb, Traffic Light, Crosswalk, Bush
          const sidewalkRight = roadStartX;
          if (sidewalkRight > -20) {
            ctx.fillStyle = '#151a1f';
            ctx.fillRect(sidewalkRight - sidewalkW - 40, 0, sidewalkW + 40, H);

            // Stone curb blocks
            const curbW = 14;
            const blockH = 44;
            for (let y = 4; y < H; y += blockH + 6) {
              ctx.fillStyle = '#323c45';
              drawRoundRect(ctx, sidewalkRight - curbW, y, curbW, blockH, 3);
              ctx.fill();
            }

            // White crosswalk stripes
            const cwX = sidewalkRight - curbW - 58;
            for (let i = 0; i < 4; i++) {
              ctx.fillStyle = '#2d3741';
              drawRoundRect(ctx, cwX + i * 13, chickenY - 18, 8, 42, 2);
              ctx.fill();
            }

            // Traffic light pedestal (upper sidewalk)
            const tlX = sidewalkRight - curbW - 34;
            const tlY = Math.max(58, chickenY - 122);
            ctx.fillStyle = '#3c4854';
            ctx.fillRect(tlX - 4, tlY + 14, 8, 50);
            ctx.beginPath();
            ctx.ellipse(tlX, tlY + 64, 15, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2f3942';
            drawRoundRect(ctx, tlX - 24, tlY - 14, 48, 24, 12);
            ctx.fill();
            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            const isGreen = st.outcome === 'playing' || st.outcome === 'cashed_out';
            const isRed = st.outcome === 'crashed';
            ctx.fillStyle = isRed ? '#ef4444' : isGreen ? '#1e262e' : '#f59e0b';
            ctx.beginPath();
            ctx.arc(tlX - 11, tlY - 2, 7.5, 0, Math.PI * 2);
            ctx.fill();
            if (isRed || !isGreen) {
              ctx.fillStyle = isRed ? 'rgba(239,68,68,0.28)' : 'rgba(245,158,11,0.28)';
              ctx.beginPath();
              ctx.arc(tlX - 11, tlY - 2, 13, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = isGreen ? '#00e701' : '#1e262e';
            ctx.beginPath();
            ctx.arc(tlX + 11, tlY - 2, 7.5, 0, Math.PI * 2);
            ctx.fill();
            if (isGreen) {
              ctx.fillStyle = 'rgba(0,231,1,0.28)';
              ctx.beginPath();
              ctx.arc(tlX + 11, tlY - 2, 13, 0, Math.PI * 2);
              ctx.fill();
            }

            // Dark stylized hedge bush below crosswalk
            const bushX = sidewalkRight - curbW - 34;
            const bushY = chickenY + 58;
            ctx.fillStyle = '#242c33';
            ctx.beginPath();
            ctx.arc(bushX, bushY, 20, 0, Math.PI * 2);
            ctx.arc(bushX - 13, bushY + 6, 13, 0, Math.PI * 2);
            ctx.arc(bushX + 13, bushY + 6, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2e3840';
            ctx.beginPath();
            ctx.arc(bushX - 4, bushY - 6, 11, 0, Math.PI * 2);
            ctx.arc(bushX + 7, bushY - 2, 9, 0, Math.PI * 2);
            ctx.fill();
          }

          // 3. Road Lanes, Dashed Dividers, Manhole Pads & Preformatted Multiplier Pills
          const multLabels = laneMultLabelsRef.current;
          const maxSteps = multLabels.length;
          const curBetMode = betModeRef.current;
          const curAutoTarget = targetAutoStepsRef.current;

          for (let step = 1; step <= maxSteps; step++) {
            const laneLeftX = roadStartX + (step - 1) * laneW;
            const laneCenterX = laneLeftX + laneW / 2;
            if (laneLeftX > W + laneW || laneLeftX + laneW < -laneW) continue;

            // Vertical dashed divider at lane right boundary
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 3;
            ctx.setLineDash([12, 14]);
            ctx.beginPath();
            ctx.moveTo(laneLeftX + laneW, 0);
            ctx.lineTo(laneLeftX + laneW, H);
            ctx.stroke();
            ctx.restore();

            const isCleared = step <= st.visualStep && st.crashedLane !== step;
            const isCrashedHere = st.crashedLane === step;
            const isAutoTarget = curBetMode === 'auto' && step === curAutoTarget;

            if (isCleared) {
              ctx.fillStyle = 'rgba(0, 231, 1, 0.06)';
              ctx.fillRect(laneLeftX + 2, 0, laneW - 4, H);
            } else if (isCrashedHere) {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
              ctx.fillRect(laneLeftX + 2, 0, laneW - 4, H);
            } else if (isAutoTarget) {
              ctx.fillStyle = 'rgba(20, 117, 225, 0.09)';
              ctx.fillRect(laneLeftX + 2, 0, laneW - 4, H);
            }

            // Safety roadblock barrier on cleared lanes with subtle pop-in spring
            if (isCleared) {
              const popStart = st.barrierPopTime[step] || 0;
              const popAge = popStart > 0 ? Math.min(1, Math.max(0.25, (now - popStart + 180) / 180)) : 1;
              const barW = Math.min(48, laneW * 0.64) * popAge;
              const barY = chickenY - 64;
              ctx.fillStyle = '#334155';
              drawRoundRect(ctx, laneCenterX - barW / 2, barY, barW, 12, 4);
              ctx.fill();
              if (barW > 24) {
                ctx.fillStyle = '#f97316';
                drawRoundRect(ctx, laneCenterX - barW / 2 + 4, barY + 2, 10, 8, 2);
                ctx.fill();
                drawRoundRect(ctx, laneCenterX + barW / 2 - 14, barY + 2, 10, 8, 2);
                ctx.fill();
                ctx.fillStyle = '#f8fafc';
                drawRoundRect(ctx, laneCenterX - 6, barY + 2, 12, 8, 2);
                ctx.fill();
              }
            }

            // Oval manhole / drain pad
            ctx.save();
            ctx.fillStyle = isCrashedHere
              ? '#7f1d1d'
              : isCleared
              ? '#14532d'
              : isAutoTarget
              ? '#1e3a5f'
              : '#343e47';
            ctx.beginPath();
            ctx.ellipse(laneCenterX, padY, 24, 15, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = isCrashedHere
              ? '#ef4444'
              : isCleared
              ? '#00e701'
              : isAutoTarget
              ? '#38bdf8'
              : '#4a5663';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = '#20272d';
            ctx.beginPath();
            ctx.ellipse(laneCenterX, padY, 17, 10, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = isCleared ? '#22c55e' : '#3a454f';
            for (const dx of [-6, 0, 6]) {
              drawRoundRect(ctx, laneCenterX + dx - 1.8, padY - 5.5, 3.6, 11, 1.8);
              ctx.fill();
            }
            ctx.restore();

            // Preformatted Multiplier Pill
            const mText = multLabels[step - 1] || '1.00×';
            const pillW = Math.min(laneW - 10, 68);
            const pillH = 22;
            ctx.fillStyle = isCrashedHere
              ? '#dc2626'
              : isCleared
              ? '#00e701'
              : isAutoTarget
              ? '#1475e1'
              : '#2b3640';
            drawRoundRect(ctx, laneCenterX - pillW / 2, pillY, pillW, pillH, 11);
            ctx.fill();

            ctx.fillStyle = isCleared ? '#052e16' : '#f1f5f9';
            ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(mText, laneCenterX, pillY + pillH / 2 + 0.5);
          }

          // 4. Moving Ambient & Crash Cars
          for (const car of st.cars) {
            if (car.lane > maxSteps) continue;
            if (!car.isCrashCar && car.lane <= st.visualStep) continue;

            const speedFactor = car.isCrashCar ? car.speed : car.speed * 0.55;
            car.y += dt * speedFactor;

            if (!car.isCrashCar && car.y > 1.25) {
              car.y = -0.35 - Math.random() * 0.5;
              const minFree = Math.min(maxSteps, Math.max(1, Math.floor(st.visualStep) + 1));
              car.lane = minFree + Math.floor(Math.random() * Math.max(1, Math.min(6, maxSteps - minFree + 1)));
            }
            if (car.isCrashCar && car.y > 1.35) {
              continue;
            }

            const carX = roadStartX + (car.lane - 0.5) * laneW;
            const carY = car.y * H;
            if (carX > -60 && carX < W + 60) {
              drawCarSprite(ctx, carX, carY, car.length, car.color);
            }
          }

          // 5. Chicken Sprite (on sidewalk if step 0, else smoothly interpolated across lanes)
          const chickenX =
            effectiveChickenStep <= 0.005
              ? roadStartX - 38
              : effectiveChickenStep < 1
              ? roadStartX - 38 + effectiveChickenStep * (laneW / 2 + 38)
              : roadStartX + (effectiveChickenStep - 0.5) * laneW;

          drawChickenSprite(ctx, chickenX, chickenY - 12, hopArc, hopT, st.isHopping, st.outcome, timeSec);

          // 6. Feathers, Dust & Sparkle Particles
          for (let i = st.particles.length - 1; i >= 0; i--) {
            const p = st.particles[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
              st.particles.splice(i, 1);
              continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += (p.kind === 'feather' ? 170 : 60) * dt;
            p.vx *= Math.exp(-2.2 * dt);
            p.rot += p.vrot * dt;
            const a = Math.max(0, 1 - p.life / p.maxLife);

            ctx.save();
            ctx.globalAlpha = a;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            if (p.kind === 'feather') {
              ctx.beginPath();
              ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.55, 0, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(0, 0, p.size, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // 7. Crash Floating Badge Overlay
          if (st.outcome === 'crashed' && st.crashedLane) {
            ctx.save();
            ctx.fillStyle = 'rgba(239,68,68,0.92)';
            drawRoundRect(ctx, chickenX - 38, chickenY - 62, 76, 24, 12);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('CRASH!', chickenX, chickenY - 50);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen]);

  // Live Session Statistics converted into current display currency
  const liveSessionStats = useMemo(() => {
    const filtered = statsResetAt > 0 ? history.filter(r => r.timestamp >= statsResetAt) : history;
    let profit = 0;
    let wagered = 0;
    let wins = 0;
    let losses = 0;
    let bestMult = 0;
    for (const r of filtered) {
      wagered += convertBetweenGameCurrencies(r.betAmount, r.currency, currencyMode, idrPerUsd);
      profit += convertBetweenGameCurrencies(r.pnl, r.currency, currencyMode, idrPerUsd);
      if (r.isWin) {
        wins += 1;
        if (r.multiplier > bestMult) bestMult = r.multiplier;
      } else {
        losses += 1;
      }
    }
    return { profit, wagered, wins, losses, bestMult };
  }, [currencyMode, history, idrPerUsd, statsResetAt]);

  if (!isOpen) return null;

  // Derived payouts for UI display
  const activeStepMult =
    currentStep >= 1 ? (activeRound?.multipliers[currentStep - 1] || laneMultipliers[currentStep - 1] || 1) : 1.0;
  const activeCashoutPayout =
    isPlaying && currentStep >= 1 && activeRound
      ? roundGameCurrencyAmount(activeRound.betAmount * activeStepMult, activeRound.currency, activeRound.betAmount)
      : 0;
  const activeProfitPreview =
    isPlaying && activeRound
      ? roundGameCurrencyAmount(
          currentStep >= 1 ? activeCashoutPayout : activeRound.betAmount,
          activeRound.currency,
          activeRound.betAmount
        )
      : parsedBet;

  const targetAutoMult = laneMultipliers[Math.max(0, Math.min(laneMultipliers.length - 1, targetAutoSteps - 1))] || 1;
  const autoWinProfit = roundGameCurrencyAmount(
    Math.max(0, parsedBet * (targetAutoMult - 1)),
    currencyMode,
    parsedBet
  );
  const sisaLangkah = Math.max(0, diffMeta.maxSteps - targetAutoSteps);
  const controlsLocked = isPlaying || isAutoRunning;

  return (
    <div className="fixed inset-0 z-50 bg-[#0b161f] text-slate-100 flex flex-col overflow-hidden select-none overscroll-none touch-manipulation">
      {/* 1. Compact Header Bar */}
      <header className="shrink-0 bg-[#0f212e] border-b border-[#1d3444] px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,12px))]">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Game Brand + Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00e701] to-[#10b981] flex items-center justify-center shadow-md shrink-0">
              <Footprints className="w-4 h-4 text-[#07151f]" />
            </div>
            <div className="hidden sm:block min-w-0">
              <span className="text-sm font-black tracking-tight text-white block leading-none">
                Chicken
              </span>
              {onSwitchGame && (
                <div className="hidden sm:flex items-center gap-1 mt-1">
                  {(
                    [
                      { id: 'lerocky', label: 'Le Rocky' },
                      { id: 'pulse', label: 'Pulse' },
                      { id: 'keno', label: 'Keno' },
                      { id: 'plinko', label: 'Plinko' },
                      { id: 'limbo', label: 'Limbo' },
                      { id: 'chicken', label: 'Chicken' }
                    ] as const
                  ).map(item => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={controlsLocked}
                      onClick={() => {
                        if (item.id !== 'chicken') onSwitchGame(item.id);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                        item.id === 'chicken'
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

          {/* Center: Universal Multi-Chain Currency & Balance Selector */}
          <GameCurrencySelector
            currencyMode={currencyMode}
            fundingSource={fundingSource}
            activeBalance={activeBalance}
            demoBalanceIdr={demoBalanceIdr}
            portfolio={walletPortfolio}
            idrPerUsd={idrPerUsd}
            isId={isId}
            isOpenMenu={showCurrencyMenu}
            disabled={controlsLocked}
            onToggleMenu={() => {
              playSound('click');
              setShowCurrencyMenu(v => !v);
            }}
            onCloseMenu={() => setShowCurrencyMenu(false)}
            onSelectCurrency={nextCurr => {
              playSound('click');
              setCurrencyMode(nextCurr);
              savePreferredGameCurrency(nextCurr);
            }}
            onSelectFundingSource={nextSrc => {
              playSound('click');
              setFundingSource(nextSrc);
              savePreferredFundingSource(nextSrc);
            }}
            onActionWalletButton={() => {
              playSound('click');
              if (currencyMode === 'DEMO') {
                setDemoBalanceIdr(DEFAULT_DEMO_IDR);
                showToast({
                  type: 'success',
                  title: isId ? 'Saldo Demo Diisi Ulang' : 'Demo Balance Reset',
                  message: isId
                    ? 'Saldo DEMO dikembalikan ke Rp 1.000.000.'
                    : 'DEMO balance reset to Rp 1,000,000.'
                });
              } else if (onOpenDeposit) {
                handleCloseModal();
                onOpenDeposit();
              }
            }}
          />

          {/* Right: Instant, Sound, Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setInstantMode(v => !v);
              }}
              title={isId ? 'Mode Instan' : 'Instant Mode'}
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
              aria-label={isId ? 'Ubah Suara' : 'Toggle Sound'}
              className="w-9 h-9 rounded-xl bg-[#091620] hover:bg-[#152a38] border border-[#1d3444] flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#00f0ff]" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playSound('click');
                handleCloseModal();
              }}
              aria-label={isId ? 'Tutup Permainan' : 'Close Game'}
              className="w-9 h-9 rounded-xl bg-[#091620] hover:bg-[#1b3140] border border-[#1d3444] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile 6-Game Switcher Strip */}
        {onSwitchGame && (
          <div className="sm:hidden max-w-5xl mx-auto mt-2 grid grid-cols-6 gap-1 bg-[#091620] p-1 rounded-xl border border-[#1a2f3e]">
            {(
              [
                { id: 'lerocky', label: 'Le Rocky' },
                { id: 'pulse', label: 'Pulse' },
                { id: 'keno', label: 'Keno' },
                { id: 'plinko', label: 'Plinko' },
                { id: 'limbo', label: 'Limbo' },
                { id: 'chicken', label: 'Chicken' }
              ] as const
            ).map(item => (
              <button
                key={item.id}
                type="button"
                disabled={controlsLocked}
                onClick={() => {
                  if (item.id !== 'chicken') onSwitchGame(item.id);
                }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 truncate ${
                  item.id === 'chicken'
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

      {/* 2. Main Scrollable Workspace */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none] px-3 py-3">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 pb-6">
          {/* Board Section + Toolbar + Live Statistics (Top on Mobile, Right 7 cols on Desktop) */}
          <div className="lg:col-span-7 lg:order-2 flex flex-col gap-2.5">
            <div className="bg-[#181e24] border border-[#24333f] rounded-2xl overflow-hidden shadow-2xl relative">
              {/* Top status strip inside canvas */}
              <div className="absolute top-2.5 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
                <span className="px-2.5 py-1 rounded-full bg-[#0f172a]/94 border border-white/10 text-[11px] font-bold font-mono tabular-nums text-slate-200">
                  {isId ? diffMeta.labelId : diffMeta.labelEn} ·{' '}
                  {currentStep}/{diffMeta.maxSteps} ·{' '}
                  <strong className="text-[#00e701]">{formatChickenMultiplier(activeStepMult)}</strong>
                </span>

                {roundOutcome === 'cashed_out' && lastRound && (
                  <span className="px-2.5 py-1 rounded-full bg-[#00e701]/20 border border-[#00e701]/60 text-[11px] font-extrabold font-mono tabular-nums text-[#00e701]">
                    +{formatGameMoneyWithUnit(lastRound.payout, lastRound.currency)}
                  </span>
                )}
                {roundOutcome === 'crashed' && crashedLane && (
                  <span className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/50 text-[11px] font-extrabold font-mono tabular-nums text-rose-300">
                    {isId ? `Nabrak Jalur ${crashedLane}` : `Hit Lane ${crashedLane}`}
                  </span>
                )}
              </div>

              <canvas
                ref={canvasRef}
                className="block w-full h-[270px] sm:h-[340px] lg:h-[380px]"
              />

              {/* Bottom Road Toolbar Strip (Matching Screenshot 1) */}
              <div className="bg-[#0f212e] border-t border-[#1d3444] px-3 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setShowLiveStats(v => !v);
                    }}
                    title={isId ? 'Tampilkan/Sembunyikan Statistik Langsung' : 'Toggle Live Stats'}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      showLiveStats
                        ? 'bg-[#213746] text-[#00e701]'
                        : 'text-slate-400 hover:text-white hover:bg-[#1a2c38]'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{isId ? 'Statistik' : 'Live Stats'}</span>
                  </button>

                  {!isPlaying && !isAutoRunning && (
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click');
                        resetVisualBoard();
                      }}
                      title={isId ? 'Reset Posisi Ayam' : 'Reset Road View'}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2c38] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setActiveInfoTab(t => (t === 'history' ? 'none' : 'history'));
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      activeInfoTab === 'history'
                        ? 'bg-[#243c4d] text-white'
                        : 'text-slate-400 hover:text-white hover:bg-[#1a2c38]'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>{isId ? 'Riwayat' : 'History'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setActiveInfoTab(t => (t === 'fairness' ? 'none' : 'fairness'));
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      activeInfoTab === 'fairness'
                        ? 'bg-[#243c4d] text-[#00e701]'
                        : 'text-slate-400 hover:text-white hover:bg-[#1a2c38]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#00e701]" />
                    <span className="hidden xs:inline">{isId ? 'Adil' : 'Fair'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Inline Live Statistics Card (Matches Screenshot 1 directly under canvas) */}
            {showLiveStats && (
              <StakeLiveStatsPanel
                isId={isId}
                currency={currencyMode}
                profitAmount={liveSessionStats.profit}
                totalWageredAmount={liveSessionStats.wagered}
                wins={liveSessionStats.wins}
                losses={liveSessionStats.losses}
                bestMultiplier={liveSessionStats.bestMult}
                bestMultiplierLabel={isId ? 'Pengali Terbaik' : 'Best Mult'}
                onResetStats={() => {
                  playSound('click');
                  setStatsResetAt(Date.now());
                }}
              />
            )}
          </div>

          {/* Controls Panel (Left 5 cols on Desktop, Below Board+Stats on Mobile) */}
          <div className="lg:col-span-5 lg:order-1 bg-[#162734] border border-[#203849] rounded-2xl p-3.5 space-y-3 shadow-xl h-fit">
            {/* 1. Primary Action Button */}
            {betMode === 'manual' ? (
              isPlaying ? (
                <button
                  type="button"
                  disabled={currentStep < 1 || isStepping}
                  onClick={() => void handleCashout()}
                  className={`w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-lg ${
                    currentStep >= 1
                      ? 'bg-[#00e701] hover:bg-[#1fff20] text-[#052e16] shadow-[#00e701]/25'
                      : 'bg-[#1b4670] text-slate-300/70 cursor-not-allowed shadow-none'
                  }`}
                >
                  <Coins className="w-4 h-4" />
                  <span>
                    Cashout
                    {currentStep >= 1
                      ? ` · ${formatGameMoneyWithUnit(activeCashoutPayout, activeRound?.currency || currencyMode)}`
                      : ''}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={chickenConfig.enabled === false}
                  onClick={() => void handleStartManualRound()}
                  className="w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer shadow-lg bg-[#1475e1] hover:bg-[#1e84f5] text-white shadow-[#1475e1]/25 disabled:opacity-60"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{chickenConfig.enabled === false ? (isId ? 'Dijeda Admin' : 'Paused') : isId ? 'Taruhan' : 'Bet'}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={!isAutoRunning && chickenConfig.enabled === false}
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
                    <span>{chickenConfig.enabled === false ? (isId ? 'Dijeda Admin' : 'Paused') : isId ? 'Mulai Taruhan Otomatis' : 'Start Autobet'}</span>
                  </>
                )}
              </button>
            )}

            {/* 2. Jumlah Taruhan Input (Matches Screenshot 2 & 3) */}
            <StakeWagerInput
              label={isId ? 'Jumlah Taruhan' : 'Bet Amount'}
              value={betInput}
              onChange={setBetInput}
              currency={currencyMode}
              idrPerUsd={idrPerUsd}
              disabled={controlsLocked}
              onHalf={() => adjustBet('half')}
              onDouble={() => adjustBet('double')}
            />

            {/* 3. "Pergi" Step Forward CTA when Manual round active (Matches Screenshot 2) */}
            {betMode === 'manual' && isPlaying && (
              <button
                type="button"
                disabled={isStepping}
                onClick={() => void handleStepForward()}
                className="w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 bg-[#2b3f4e] hover:bg-[#365063] border border-[#3d5b71] text-white shadow transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
              >
                <Footprints className="w-4 h-4 text-[#00e701]" />
                <span>
                  {isId ? 'Pergi' : 'Go'}{' '}
                  <span className="text-xs text-slate-300 font-mono">
                    ({formatChickenMultiplier(laneMultipliers[currentStep] || activeStepMult)})
                  </span>
                </span>
              </button>
            )}

            {/* 4. Tingkat Kesulitan Dropdown (Matches Screenshot 2 & 3) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                {isId ? 'Tingkat Kesulitan' : 'Difficulty'}
              </label>
              <div className="relative">
                <select
                  disabled={controlsLocked}
                  value={difficulty}
                  onChange={e => {
                    playSound('click');
                    resetVisualBoard();
                    setDifficulty(e.target.value as ChickenDifficulty);
                  }}
                  className="w-full h-11 pl-3 pr-9 rounded-xl bg-[#0f212e] border border-[#2a4254] text-sm font-extrabold text-white appearance-none focus:outline-none focus:border-[#3b6685] disabled:opacity-60 cursor-pointer"
                >
                  {CHICKEN_DIFFICULTY_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id} className="bg-[#0f212e] text-white">
                      {isId ? opt.labelId : opt.labelEn}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* 5A. Manual Total Keuntungan Readout (Matches Screenshot 2) */}
            {betMode === 'manual' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-bold text-slate-300">
                    {isId ? 'Total Keuntungan' : 'Total Profit'} ({formatChickenMultiplier(activeStepMult)})
                  </span>
                  <span className="font-mono tabular-nums text-slate-400 truncate">
                    {formatBetEquivalentPreview(activeProfitPreview, currencyMode, idrPerUsd)}
                  </span>
                </div>
                <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11 gap-2">
                  <span className="text-xs font-extrabold text-slate-400 shrink-0">
                    {getGameCurrencyMeta(currencyMode).symbol}
                  </span>
                  <input
                    type="text"
                    readOnly
                    value={String(activeProfitPreview)}
                    className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                  />
                  <CurrencyBadgeIcon code={currencyMode} size={20} />
                </div>
              </div>
            )}

            {/* 5B. Auto Mode Controls: Langkah Slider + Sisa Langkah + Banyak kali Taruhan + Profit saat Menang + Lebih Lanjut */}
            {betMode === 'auto' && (
              <div className="space-y-3 pt-0.5">
                {/* Langkah & Sisa Langkah Slider (Exact match to Screenshot 3) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300">
                      {isId ? 'Langkah' : 'Steps'}{' '}
                      <span className="text-[11px] font-mono text-[#00e701]">
                        ({formatChickenMultiplier(targetAutoMult)})
                      </span>
                    </span>
                    <span className="font-bold text-slate-400">
                      {isId ? 'Sisa Langkah' : 'Steps Left'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11">
                    <span className="text-sm font-extrabold text-white font-mono tabular-nums w-6 shrink-0">
                      {targetAutoSteps}
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={diffMeta.maxSteps}
                      step={1}
                      disabled={controlsLocked}
                      value={targetAutoSteps}
                      onChange={e => setTargetAutoSteps(Number(e.target.value))}
                      className="w-full accent-[#1475e1] cursor-pointer disabled:opacity-60"
                    />
                    <span className="text-sm font-extrabold text-slate-300 font-mono tabular-nums w-6 text-right shrink-0">
                      {sisaLangkah}
                    </span>
                  </div>
                </div>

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

                {/* Profit saat Menang (Read-only preview matching Screenshot 3) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-300">
                      {isId ? 'Profit saat Menang' : 'Profit on Win'}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400 truncate">
                      {formatBetEquivalentPreview(autoWinProfit, currencyMode, idrPerUsd)}
                    </span>
                  </div>
                  <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11 gap-2">
                    <span className="text-xs font-extrabold text-slate-400 shrink-0">
                      {getGameCurrencyMeta(currencyMode).symbol}
                    </span>
                    <input
                      type="text"
                      readOnly
                      value={String(autoWinProfit)}
                      className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                    />
                    <CurrencyBadgeIcon code={currencyMode} size={20} />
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
                          {formatBetEquivalentPreview(parseFloat(stopOnProfitInput) || 0, currencyMode, idrPerUsd)}
                        </span>
                      </div>
                      <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11 gap-2">
                        <span className="text-xs font-extrabold text-slate-400 shrink-0">
                          {getGameCurrencyMeta(currencyMode).symbol}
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
                        <CurrencyBadgeIcon code={currencyMode} size={20} />
                      </div>
                    </div>

                    {/* Berhenti saat Kalah */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-300">
                          {isId ? 'Berhenti saat Kalah' : 'Stop on Loss'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {formatBetEquivalentPreview(parseFloat(stopOnLossInput) || 0, currencyMode, idrPerUsd)}
                        </span>
                      </div>
                      <div className="flex items-center bg-[#0f212e] border border-[#2a4254] rounded-xl px-3 h-11 gap-2">
                        <span className="text-xs font-extrabold text-slate-400 shrink-0">
                          {getGameCurrencyMeta(currencyMode).symbol}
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
                        <CurrencyBadgeIcon code={currencyMode} size={20} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6. Manual | Otomatis Segmented Pill Tabs */}
            <div className="grid grid-cols-2 bg-[#0f212e] border border-[#203849] rounded-full p-1">
              <button
                type="button"
                disabled={controlsLocked}
                onClick={() => {
                  playSound('click');
                  setBetMode('manual');
                }}
                className={`py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                  betMode === 'manual'
                    ? 'bg-[#2a4252] text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Manual
              </button>
              <button
                type="button"
                disabled={controlsLocked}
                onClick={() => {
                  playSound('click');
                  setBetMode('auto');
                }}
                className={`py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                  betMode === 'auto'
                    ? 'bg-[#2a4252] text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isId ? 'Otomatis' : 'Auto'}
              </button>
            </div>
          </div>

          {/* 3. Expandable History & Provably Fair Drawer */}
          {activeInfoTab !== 'none' && (
            <div className="lg:col-span-12 bg-[#0f212e] border border-[#1d3444] rounded-2xl p-4 space-y-3">
              {activeInfoTab === 'history' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-white">
                      {isId ? 'Riwayat Taruhan Chicken' : 'Chicken Bet History'}
                    </h4>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistory([]);
                          chickenService.saveHistory([]);
                        }}
                        className="text-[11px] text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        {isId ? 'Bersihkan' : 'Clear'}
                      </button>
                    )}
                  </div>

                  {history.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {isId ? 'Belum ada putaran tercatat.' : 'No rounds recorded yet.'}
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                      {history.slice(0, 30).map(r => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            NativeBridge.hapticFeedback('light');
                            setSelectedReceipt(r);
                          }}
                          className="w-full text-left flex items-center justify-between bg-[#0b161f] hover:bg-[#10212f] border border-[#1a2f3e] hover:border-[#2c4f66] rounded-xl px-3 py-2 text-xs font-mono tabular-nums cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded font-extrabold text-[11px] shrink-0 ${
                                r.isWin
                                  ? 'bg-[#00e701]/15 text-[#00e701]'
                                  : 'bg-[#e9113c]/15 text-[#ff5c7c]'
                              }`}
                            >
                              {r.isWin ? formatChickenMultiplier(r.multiplier) : '0.00×'}
                            </span>
                            <div className="truncate">
                              <span className="text-white font-bold">
                                {isId
                                  ? getChickenDifficultyMeta(r.difficulty).labelId
                                  : getChickenDifficultyMeta(r.difficulty).labelEn}{' '}
                                · {r.stepsCompleted}/{r.maxSteps}
                              </span>
                              <span className="text-slate-500 text-[10px] ml-2">
                                {new Date(r.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="text-right">
                              <div
                                className={`font-extrabold ${
                                  r.isWin ? 'text-[#00e701]' : 'text-rose-400'
                                }`}
                              >
                                {r.pnl >= 0 ? '+' : ''}
                                {formatGameMoneyWithUnit(r.pnl, r.currency)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {isId ? 'Taruhan' : 'Bet'} {formatGameMoneyWithUnit(r.betAmount, r.currency)}
                              </div>
                            </div>
                            <ReceiptText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          </div>
                        </button>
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
                      Nonce: {seeds.nonce} · RTP: {CHICKEN_RTP_PERCENT}%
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
                            void chickenService.rotateSeeds(customClientSeed).then(next => {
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
                          <span className="text-[10px] text-[#00f0ff] shrink-0">
                            {isId ? 'Salin' : 'Copy'}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {lastRound && (
                    <div className="bg-[#0b161f] border border-[#1a2f3e] rounded-xl p-2.5 font-mono text-[10px] text-slate-400 break-all">
                      {isId ? 'Hash Hasil Terakhir:' : 'Last Result Hash:'}{' '}
                      <span className="text-slate-200">{lastRound.resultHash}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <GameBetReceiptModal
        receipt={
          selectedReceipt
            ? {
                id: selectedReceipt.id,
                gameType: 'chicken',
                gameTitle: 'Chicken',
                playerName: activeAccount?.name || 'Player',
                timestamp: selectedReceipt.timestamp,
                betAmount: selectedReceipt.betAmount,
                multiplier: selectedReceipt.isWin ? selectedReceipt.multiplier : 0,
                payoutAmount: selectedReceipt.isWin ? selectedReceipt.payout : 0,
                currency: selectedReceipt.currency,
                isWin: selectedReceipt.isWin,
                subtitle: `${
                  isId
                    ? getChickenDifficultyMeta(selectedReceipt.difficulty).labelId
                    : getChickenDifficultyMeta(selectedReceipt.difficulty).labelEn
                } · ${isId ? 'Langkah' : 'Step'} ${selectedReceipt.stepsCompleted}/${selectedReceipt.maxSteps}`,
                formatMoney: formatGameMoneyWithUnit
              }
            : null
        }
        isId={isId}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
