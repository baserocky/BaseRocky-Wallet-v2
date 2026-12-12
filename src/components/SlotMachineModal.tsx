import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  slotEngineService,
  ROCKY_SLOT_SYMBOLS,
  GATES_OF_OLYMPUS_SLOT_SYMBOLS,
  PAW_PATROL_SLOT_SYMBOLS,
  RockySymbolDef,
  MULTIPLIER_ORB_TIERS
} from '../services/slotEngineService';
import {
  SlotEngineConfig,
  SlotSpinResult,
  MultiplierOrb,
  TumbleWinStep,
  UserGameRtpOverride,
  PlayerGameStats
} from '../types';
import { pulseIndexService, USER_RTP_OVERRIDES_UPDATED_EVENT } from '../services/pulseIndexService';
import { GameCurrencySelector } from './GameCurrencySelector';
import { GameBetReceiptModal } from './GameBetReceiptModal';
import {
  AppliedAssetTarget,
  GAME_CURRENCY_LIST,
  GameBetCurrency,
  WalletFundingSource,
  applyMultiChainGameDelta,
  collectAllWalletGameAssets,
  convertGameCurrencyToIdr,
  convertGameCurrencyToUsd,
  formatGameMoneyWithUnit,
  getAvailableBalanceInCurrency,
  getGameCurrencyMeta,
  loadSavedFundingSource,
  loadSavedGameCurrency,
  resolveAssetUsdPrice,
  savePreferredFundingSource,
  savePreferredGameCurrency
} from '../services/gameWalletBridge';
import {
  RockySlotIcon,
  PragmaticMultiplierOrb,
  ZeusOlympusMascot,
  RockyHeroFullSplash,
  PragmaticWinCelebration,
  WinCelebrationTier,
  ShatterParticleExplosion,
  PragmaticRealisticLightning,
  LightningTarget
} from './RockySlotSymbols';
import confetti from 'canvas-confetti';
import {
  X,
  Volume2,
  VolumeX,
  FastForward,
  Plus,
  Minus,
  Info,
  Menu,
  RotateCw,
  Zap,
  ShieldCheck,
  History,
  Gift,
  Coins,
  ChevronRight,
  ChevronLeft,
  Flame,
  Check,
  Play,
  Terminal,
  Activity,
  Cpu,
  Wifi,
  LogOut,
  Sparkles,
  Award,
  ReceiptText
} from 'lucide-react';

interface SlotMachineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: 'slot' | 'pulse' | 'keno' | 'plinko' | 'limbo' | 'chicken') => void;
}

// Realistic Casino Engine Loading Sequence
const CASINO_LOADING_STEPS = [
  { pct: 15, tag: 'CORE:BOOT', msg: 'MEMUAT ENGINE TUMBLE PRAGMATIC & SHADER 3D...' },
  { pct: 32, tag: 'NET:BASE_L2', msg: 'MENYAMBUNGKAN ON-CHAIN PROVABLY FAIR BASE L2...' },
  { pct: 50, tag: 'CRYPTO:RNG', msg: 'MENGALIBRASI SEED ENTROPY SHA-256 ACESSIBLE...' },
  { pct: 70, tag: 'ROCKY:3D', msg: 'STREAMING ASSET 3D HIGH-DEFINITION GATES OF ROCKY...' },
  { pct: 85, tag: 'AUDIO:3D', msg: 'MEMASANG SOUND EFFECT PETIR & CASCADE IMPACT...' },
  { pct: 97, tag: 'CONFIG:BET', msg: 'MENGAKTIFKAN PENGGANDA HINGGA 500x & 10.000x MAXWIN...' },
  { pct: 100, tag: 'READY', msg: 'ARENA GATES OF ROCKY SIAP! SILAKAN MASUK' }
];

// Pragmatic Play Style Gameplay Feature Highlights for Loading Showcase
const LOADING_FEATURES = [
  {
    icon: '⚡',
    badge: 'PENGGANDA PETIR 500x',
    badgeEn: '500x THUNDER MULTIPLIER',
    title: 'Pengganda Petir Hingga 500x',
    titleEn: 'Thunder Multipliers Up To 500x',
    desc: 'Simbol pengali bersayap emas (2x hingga 500x) disambar petir dari langit Rocky & menggandakan seluruh total kemenangan runtuhan!',
    descEn: 'Golden winged multiplier orbs (2x to 500x) strike from the heavens and multiply your entire tumble sequence win!'
  },
  {
    icon: '👑',
    badge: '15 PUTARAN GRATIS',
    badgeEn: '15 FREE SPINS',
    title: '15 Free Spins Dengan Akumulator',
    titleEn: '15 Free Spins With Accumulator',
    desc: 'Kumpulkan 4+ Mahkota Scatter untuk memicu 15 Free Spins. Seluruh pengali kemenangan diakumulasikan ke Pengali Total tanpa batas!',
    descEn: 'Land 4+ Scatter Crowns to trigger 15 Free Spins. All winning multipliers are accumulated into the Global Multiplier!'
  },
  {
    icon: '💎',
    badge: 'BAYAR DI MANA SAJA (6x5)',
    badgeEn: 'PAY ANYWHERE 6x5',
    title: 'Sistem Bayar Di Mana Saja',
    titleEn: 'Pay Anywhere System 6x5',
    desc: 'Cukup kumpulkan 8+ simbol serupa di posisi mana saja pada grid 6x5 untuk memicu ledakan runtuhan tumble beruntun tanpa payline!',
    descEn: 'Hit 8+ matching symbols anywhere on the 6x5 grid to explode winning clusters and trigger gravity tumble cascades!'
  },
  {
    icon: '🚀',
    badge: 'TARUHAN GANDA & BELI SPIN',
    badgeEn: 'DOUBLE CHANCE & BONUS BUY',
    title: 'Peluang Ganda & Beli Putaran Langsung',
    titleEn: 'Double Chance & Instant Bonus Buy',
    desc: 'Aktifkan Taruhan Ganda (+25%) untuk gandakan peluang Scatter atau beli 15 Free Spins secara langsung seharga 100x taruhan!',
    descEn: 'Activate Double Chance (+25%) to double your Scatter frequency or buy 15 Free Spins instantly for 100x bet!'
  }
];

export const SlotMachineModal: React.FC<SlotMachineModalProps> = ({ isOpen, onClose, onOpenDeposit, onSwitchGame }) => {
  const {
    activeAccount,
    activeNetworkId,
    tokens,
    refreshBalances,
    getTokenBalance,
    getAccountBalances,
    manualAdjustUserBalance,
    qrisConfig,
    showToast,
    settings,
    language
  } = useWallet();

  const isId = (language || settings?.language || 'id') === 'id';
  const idrPerUsd = Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;

  // Config synced with service & admin panel
  const [config, setConfig] = useState<SlotEngineConfig>(() => slotEngineService.getConfig());
  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const userOverrideRef = useRef<UserGameRtpOverride | null>(userOverride);
  userOverrideRef.current = userOverride;
  const [userStats, setUserStats] = useState<PlayerGameStats | null>(null);
  const userStatsRef = useRef<PlayerGameStats | null>(userStats);
  userStatsRef.current = userStats;

  // Active theme: 'olympus' (default) | 'pawpatrol'
  const [activeTheme, setActiveTheme] = useState<'olympus' | 'pawpatrol'>('olympus');

  // Loading Screen State
  const [isLoadingScreen, setIsLoadingScreen] = useState<boolean>(true);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [loadingLogIndex, setLoadingLogIndex] = useState<number>(0);
  const [loadingReady, setLoadingReady] = useState<boolean>(false);

  const getSlotDefaultBet = (sym: string): number => {
    const upper = sym.toUpperCase();
    if (upper === 'IDR' || upper === 'DEMO') return 200;
    if (upper === 'JPY') return 50;
    if (upper === 'INR') return 10;
    if (upper === 'CNY') return 1;
    if (upper === 'MYR') return 0.1;
    if (upper === 'BROCK') return 1;
    if (upper === 'USDT' || upper === 'USD' || upper === 'USDC' || upper === 'EUR' || upper === 'CAD' || upper === 'SGD' || upper === 'GBP' || upper === 'AUD') {
      return 0.05;
    }
    return getGameCurrencyMeta(upper).minBet;
  };

  // Game Mode: 'free' | 'wager'
  const [activeTab, setActiveTab] = useState<'free' | 'wager'>('wager');
  const [selectedTokenSymbol, setSelectedTokenSymbol] = useState<string>(() =>
    loadSavedGameCurrency(isId ? 'IDR' : 'USDT')
  );
  const [fundingSource, setFundingSource] = useState<WalletFundingSource>(() => loadSavedFundingSource());
  const [showCurrencyMenu, setShowCurrencyMenu] = useState<boolean>(false);
  const [baseBetAmount, setBaseBetAmount] = useState<number>(() =>
    getSlotDefaultBet(loadSavedGameCurrency(isId ? 'IDR' : 'USDT'))
  );
  const [idrBalanceVersion, setIdrBalanceVersion] = useState<number>(0);
  const [demoBalanceIdr, setDemoBalanceIdr] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('baserocky_pulse_index_demo_idr_v1');
      const val = saved ? Number(saved) : NaN;
      return Number.isFinite(val) && val >= 0 ? val : 1_000_000;
    } catch {
      return 1_000_000;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('baserocky_pulse_index_demo_idr_v1', String(Math.round(demoBalanceIdr)));
    } catch {
      // ignore
    }
  }, [demoBalanceIdr]);

  // Ante Bet (Taruhan Ganda +25%)
  const [hasAnteBet, setHasAnteBet] = useState<boolean>(false);
  const effectiveBetAmount = hasAnteBet
    ? selectedTokenSymbol === 'IDR' || selectedTokenSymbol === 'DEMO' || selectedTokenSymbol === 'JPY'
      ? Math.round(baseBetAmount * (config.anteBetMultiplier || 1.25))
      : baseBetAmount * (config.anteBetMultiplier || 1.25)
    : baseBetAmount;

  // Spin Settings
  const [isTurbo, setIsTurbo] = useState<boolean>(false);
  const [isQuickSpin, setIsQuickSpin] = useState<boolean>(false);

  // Autoplay / Auto Roll State
  const [autoSpinsTotal, setAutoSpinsTotal] = useState<number>(0);
  const [autoSpinsLeft, setAutoSpinsLeft] = useState<number>(0);
  const [showAutoplayModal, setShowAutoplayModal] = useState<boolean>(false);
  const isAutoSpinning = autoSpinsLeft > 0;

  // Buy Free Spins Modal
  const [showBuyConfirmModal, setShowBuyConfirmModal] = useState<boolean>(false);

  // 6x5 Reel Grid (6 columns, 5 rows = 30 symbols)
  const currentSymbolDefs = ROCKY_SLOT_SYMBOLS;
  const [grid, setGrid] = useState<string[][]>(() => {
    return Array.from({ length: 6 }, () =>
      Array.from({ length: 5 }, () =>
        ROCKY_SLOT_SYMBOLS[Math.floor(Math.random() * (ROCKY_SLOT_SYMBOLS.length - 1)) + 1].id
      )
    );
  });

  // Reel spinning / tumble drop states
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [droppingColumns, setDroppingColumns] = useState<boolean[]>([false, false, false, false, false, false]);
  const [landingColumns, setLandingColumns] = useState<boolean[]>([false, false, false, false, false, false]);

  // Active Multipliers & Calculation Banner
  const [activeOrbs, setActiveOrbs] = useState<MultiplierOrb[]>([]);
  const [multiplierBannerData, setMultiplierBannerData] = useState<{
    baseWinAmount: number;
    sumMultiplier: number;
    finalWinAmount: number;
    orbBreakdown: string[];
  } | null>(null);

  // Loading Screen Feature Carousel Slide
  const [featureSlide, setFeatureSlide] = useState<number>(0);

  // Free Spins State & Auto-Spin in Free Spins
  const [inFreeSpinsRound, setInFreeSpinsRound] = useState<boolean>(false);
  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState<number>(0);
  const [totalMultiplier, setTotalMultiplier] = useState<number>(1);
  const [accumulatedBonusWin, setAccumulatedBonusWin] = useState<number>(0);
  const [showFreeSpinsIntro, setShowFreeSpinsIntro] = useState<boolean>(false);
  const [showFreeSpinsSummary, setShowFreeSpinsSummary] = useState<boolean>(false);
  const [finalBonusWinRecorded, setFinalBonusWinRecorded] = useState<number>(0);
  const [showRetriggerBanner, setShowRetriggerBanner] = useState<boolean>(false);

  // Spin Engine States
  const [explodingCoords, setExplodingCoords] = useState<{ col: number; row: number }[]>([]);
  const [roundWinAmount, setRoundWinAmount] = useState<number>(0);
  const [roundMultiplier, setRoundMultiplier] = useState<number>(0);
  const [isMaxWinScreen, setIsMaxWinScreen] = useState<boolean>(false);
  const [celebrationData, setCelebrationData] = useState<{
    isOpen: boolean;
    tier: WinCelebrationTier;
    payoutAmount: number;
    multiplier: number;
  }>({
    isOpen: false,
    tier: 'SENSASIONAL',
    payoutAmount: 0,
    multiplier: 1
  });
  const [zeusStriking, setZeusStriking] = useState<boolean>(false);
  const [zeusWinning, setZeusWinning] = useState<boolean>(false);
  const [lightningTargets, setLightningTargets] = useState<LightningTarget[]>([]);

  // Real Game Roll, Pecah & Tumble States
  const [shatterDetails, setShatterDetails] = useState<{
    coords: { col: number; row: number }[];
    winAmount?: number;
    color?: string;
  } | null>(null);
  const [isCascadeFalling, setIsCascadeFalling] = useState<boolean>(false);
  const [droppingOrbIds, setDroppingOrbIds] = useState<Set<string>>(new Set());
  const [collectingOrbs, setCollectingOrbs] = useState<boolean>(false);

  // Fast precomputed O(1) lookups for buttery smooth 60fps grid rendering
  const explodingSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < explodingCoords.length; i++) {
      set.add(`${explodingCoords[i].col}-${explodingCoords[i].row}`);
    }
    return set;
  }, [explodingCoords]);

  const shatterSet = useMemo(() => {
    const set = new Set<string>();
    if (shatterDetails?.coords) {
      for (let i = 0; i < shatterDetails.coords.length; i++) {
        set.add(`${shatterDetails.coords[i].col}-${shatterDetails.coords[i].row}`);
      }
    }
    return set;
  }, [shatterDetails]);

  const orbsMap = useMemo(() => {
    const map = new Map<string, MultiplierOrb>();
    for (let i = 0; i < activeOrbs.length; i++) {
      const o = activeOrbs[i];
      map.set(`${o.col}-${o.row}`, o);
    }
    return map;
  }, [activeOrbs]);
  const [isGridShaking, setIsGridShaking] = useState<boolean>(false);
  const [activeComboCount, setActiveComboCount] = useState<number>(0);
  const [activeComboWin, setActiveComboWin] = useState<number>(0);
  const [anticipationCols, setAnticipationCols] = useState<boolean[]>([false, false, false, false, false, false]);

  // Free Daily spins
  const [remainingFreeSpins, setRemainingFreeSpins] = useState<number>(0);
  const [resetCountdown, setResetCountdown] = useState<string>('');

  // Modals & Drawers
  const [showPaytableModal, setShowPaytableModal] = useState<boolean>(false);
  const [paytablePage, setPaytablePage] = useState<number>(1);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showProvablyFair, setShowProvablyFair] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [historyList, setHistoryList] = useState<SlotSpinResult[]>([]);
  const [selectedReceipt, setSelectedReceipt] = useState<SlotSpinResult | null>(null);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState<boolean>(false);

  // Sound Engine
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Ref to cancel auto-spin loop if needed
  const autoSpinActiveRef = useRef<boolean>(false);
  autoSpinActiveRef.current = isAutoSpinning || inFreeSpinsRound;

  // Realistic Boot Loading Sequence
  useEffect(() => {
    if (isOpen) {
      setIsLoadingScreen(true);
      setLoadingProgress(0);
      setLoadingLogIndex(0);
      setLoadingReady(false);

      const interval = setInterval(() => {
        setLoadingProgress(prev => {
          const next = prev + Math.floor(Math.random() * 8) + 5;
          if (next >= 100) {
            clearInterval(interval);
            setLoadingReady(true);
            playSound('gameBoot');
            return 100;
          }
          const stepIdx = CASINO_LOADING_STEPS.findIndex(s => next <= s.pct);
          if (stepIdx !== -1) {
            setLoadingLogIndex(stepIdx);
          }
          return next;
        });
      }, 90);

      return () => clearInterval(interval);
    }
  }, [isOpen]);

  // Auto-cycle feature showcase during loading screen
  useEffect(() => {
    if (!isLoadingScreen) return;
    const interval = setInterval(() => {
      setFeatureSlide(prev => (prev + 1) % LOADING_FEATURES.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [isLoadingScreen]);

  // Sync user data & free spins
  const refreshUserData = () => {
    if (activeAccount?.address) {
      const remaining = slotEngineService.getRemainingFreeSpins(
        activeAccount.address,
        config.dailyFreeSpinsLimit
      );
      setRemainingFreeSpins(remaining);
      setResetCountdown(slotEngineService.getTimeUntilReset());
      setHistoryList(slotEngineService.getUserSpinHistory(activeAccount.address));
    }
  };

  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const currentConfig = slotEngineService.getConfig();
      setConfig(currentConfig);
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
      refreshUserData();
      if (currentConfig.gameMode === 'free_only') setActiveTab('free');
      else if (currentConfig.gameMode === 'wager_only') setActiveTab('wager');
      const onOvUpdate = () => {
        setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
      };
      window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
      };
    }
    const onOvUpdate = () => {
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    };
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    return () => {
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
        gameType: 'slot_machine',
        event: 'heartbeat'
      });
      if (cancelled || !res) return;
      setUserOverride(res.userOverride);
      if (res.userStats) setUserStats(res.userStats);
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
        gameType: 'slot_machine',
        event: 'idle',
        activeBet: null
      });
    };
  }, [isOpen, activeAccount?.address]);

  // Authentic Pragmatic Play Sound Synthesizer
  const playSound = (
    type:
      | 'spin'
      | 'drop'
      | 'explode'
      | 'lightning'
      | 'win'
      | 'scatter'
      | 'maxwin'
      | 'click'
      | 'gameBoot'
      | 'whoosh'
      | 'combo'
      | 'retrigger'
      | 'reelStop'
      | 'pecah'
      | 'cascadeDrop'
      | 'multiplierSlam'
      | 'multiplierCollect',
    comboStep: number = 1
  ) => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;

      // Safe tone synthesizer with auto-disconnection & zero node leakage
      const playTone = (
        type: OscillatorType,
        fStart: number,
        fEnd: number,
        startAt: number,
        duration: number,
        gainVal: number
      ) => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.setValueAtTime(fStart, startAt);
          if (fEnd > 0) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(1, fEnd), startAt + duration);
          }
          gain.gain.setValueAtTime(gainVal, startAt);
          gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
          osc.start(startAt);
          osc.stop(startAt + duration);
          osc.onended = () => {
            try {
              osc.disconnect();
              gain.disconnect();
            } catch {}
          };
        } catch {}
      };

      if (type === 'click') {
        playTone('sine', 800, 300, now, 0.03, 0.08);
      } else if (type === 'gameBoot') {
        [329.63, 440.0, 554.37, 659.25, 880.0].forEach((freq, idx) => {
          playTone('triangle', freq, 0, now + idx * 0.06, 0.25, 0.12);
        });
      } else if (type === 'whoosh') {
        playTone('sawtooth', 350, 80, now, 0.1, 0.06);
      } else if (type === 'spin') {
        playTone('sawtooth', 260, 140, now, 0.18, 0.06);
      } else if (type === 'reelStop') {
        const colFreqs = [290, 330, 380, 440, 510, 590];
        const colFreq = colFreqs[Math.min(5, Math.max(0, comboStep))] || 350;
        playTone('triangle', colFreq, 85, now, 0.06, 0.2);
        playTone('square', 1400, 400, now, 0.02, 0.06);
      } else if (type === 'drop' || type === 'cascadeDrop') {
        playTone('triangle', 380, 110, now, 0.07, 0.16);
      } else if (type === 'pecah' || type === 'explode') {
        playTone('sawtooth', 2200, 120, now, 0.15, 0.25);
        playTone('sine', 160, 40, now, 0.18, 0.3);
      } else if (type === 'multiplierSlam') {
        // Deep divine slam + metallic ring and plasma whoosh
        playTone('sawtooth', 800, 32, now, 0.45, 0.45);
        playTone('sine', 120, 36, now, 0.55, 0.5);
        [880, 1320, 1760, 2640].forEach((freq, idx) => {
          playTone('triangle', freq, 0, now + 0.02, 0.38, 0.14 / (idx + 1));
        });
      } else if (type === 'multiplierCollect') {
        // Celestial rising power surge scale + sub energy pulse
        [440, 554.37, 659.25, 880, 1108.73, 1318.51, 1760].forEach((freq, idx) => {
          playTone('triangle', freq, 0, now + idx * 0.04, 0.28, 0.2);
        });
        playTone('sine', 160, 480, now + 0.08, 0.35, 0.22);
      } else if (type === 'combo') {
        const baseFreq = 440 * Math.pow(1.15, Math.min(8, comboStep));
        playTone('sine', baseFreq, baseFreq * 1.4, now, 0.18, 0.18);
      } else if (type === 'lightning') {
        // Authentic Multi-Layered Cinematic Thunderclap:
        // 1. Supersonic electrostatic air snap (white noise burst through bandpass filter)
        try {
          const bufferSize = Math.floor(ctx.sampleRate * 0.4);
          const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const output = noiseBuffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
          }
          const whiteNoise = ctx.createBufferSource();
          whiteNoise.buffer = noiseBuffer;

          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(1600, now);
          filter.frequency.exponentialRampToValueAtTime(140, now + 0.3);
          filter.Q.setValueAtTime(2.5, now);

          const noiseGain = ctx.createGain();
          noiseGain.gain.setValueAtTime(0.5, now);
          noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

          whiteNoise.connect(filter);
          filter.connect(noiseGain);
          noiseGain.connect(ctx.destination);
          whiteNoise.start(now);
        } catch {}

        // 2. Heavy Sub-Bass Thunder Shockwave (85Hz -> 22Hz boom)
        playTone('sawtooth', 85, 22, now, 0.65, 0.55);
        playTone('sine', 55, 26, now + 0.03, 0.75, 0.6);

        // 3. Reverberating sky roll
        playTone('triangle', 48, 20, now + 0.12, 0.6, 0.25);
      } else if (type === 'scatter') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          playTone('triangle', freq, 0, now + idx * 0.08, 0.3, 0.2);
        });
      } else if (type === 'retrigger') {
        [659.25, 880.0, 1046.5, 1318.5].forEach((freq, idx) => {
          playTone('sawtooth', freq, 0, now + idx * 0.06, 0.25, 0.18);
        });
      } else if (type === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          playTone('triangle', freq, 0, now + idx * 0.06, 0.22, 0.14);
        });
      } else if (type === 'maxwin') {
        playTone('sawtooth', 440, 1400, now, 1.2, 0.3);
      }
    } catch {
      // Audio fallback
    }
  };

  // Keyboard shortcut: Spacebar to spin
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isLoadingScreen && !isSpinning && isOpen && !inFreeSpinsRound) {
        e.preventDefault();
        executeSpinRound();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLoadingScreen, isSpinning, isOpen, inFreeSpinsRound]);

  const walletPortfolio = useMemo(
    () =>
      collectAllWalletGameAssets({
        address: activeAccount?.address,
        tokens,
        getAccountBalances,
        getTokenBalance,
        idrPerUsd
      }),
    [activeAccount?.address, getAccountBalances, getTokenBalance, tokens, idrPerUsd, idrBalanceVersion]
  );

  const walletPortfolioRef = useRef(walletPortfolio);
  walletPortfolioRef.current = walletPortfolio;
  const fundingSourceRef = useRef(fundingSource);
  fundingSourceRef.current = fundingSource;
  const lastBetTargetRef = useRef<AppliedAssetTarget | null>(null);

  const isStdGameCurrency = useCallback(
    (sym: string): sym is GameBetCurrency => sym.toUpperCase().trim() !== 'BROCK',
    []
  );

  const getSlotTokenUsdPrice = useCallback(
    (sym: string): number => {
      const upper = String(sym || 'IDR').toUpperCase();
      if (isStdGameCurrency(upper)) {
        return convertGameCurrencyToUsd(1, upper, idrPerUsd);
      }
      if (upper === 'BROCK') {
        const tok = (tokens || []).find(t => t.symbol.toUpperCase() === 'BROCK');
        if (tok?.priceUsd && tok.priceUsd > 0) return tok.priceUsd;
        return 0.05;
      }
      return resolveAssetUsdPrice(upper, undefined, undefined, idrPerUsd) || 1;
    },
    [idrPerUsd, isStdGameCurrency, tokens]
  );

  const resolvedTokenNetId = useMemo(() => {
    const sym = selectedTokenSymbol.toUpperCase();
    const matchAsset = walletPortfolio.positiveAssets.find(a => a.symbol === sym);
    if (matchAsset) return matchAsset.networkId;
    if (walletPortfolio.positiveAssets.length > 0) return walletPortfolio.positiveAssets[0].networkId;
    return activeNetworkId === 'all' ? 'base-mainnet' : (activeNetworkId || 'base-mainnet');
  }, [activeNetworkId, selectedTokenSymbol, walletPortfolio.positiveAssets]);

  // Universal Multi-Chain Wallet Balance in active betting currency
  const currentTokenBalance: number = useMemo(() => {
    const sym = selectedTokenSymbol.toUpperCase();
    if (sym === 'DEMO') return Math.max(0, demoBalanceIdr);
    if (!activeAccount) return 0;

    if (isStdGameCurrency(sym)) {
      return getAvailableBalanceInCurrency({
        portfolio: walletPortfolio,
        fundingSource,
        betCurrency: sym as GameBetCurrency,
        demoBalanceIdr,
        idrPerUsd
      });
    }

    // Native/custom Slot token (e.g. BROCK / ETH) — supports specific source OR combined multi-chain USD
    const unitUsd = getSlotTokenUsdPrice(sym);
    if (fundingSource && fundingSource !== 'ALL_NETWORKS') {
      const picked = walletPortfolio.assets.find(a => a.key === fundingSource);
      if (!picked) return 0;
      if (picked.symbol === sym) return picked.amount;
      return unitUsd > 0 ? picked.valueUsd / unitUsd : 0;
    }

    const directSum = walletPortfolio.assets
      .filter(a => a.symbol === sym)
      .reduce((acc, a) => acc + a.amount, 0);
    if (directSum > 0 && unitUsd <= 0) return directSum;
    return unitUsd > 0 ? walletPortfolio.totalUsd / unitUsd : directSum;
  }, [
    activeAccount,
    demoBalanceIdr,
    fundingSource,
    getSlotTokenUsdPrice,
    idrPerUsd,
    isStdGameCurrency,
    selectedTokenSymbol,
    walletPortfolio
  ]);

  // Universal Money & Currency Formatter for Slot
  const formatMoney = useCallback(
    (amount: number, symbol: string = selectedTokenSymbol) => {
      const upper = String(symbol || 'IDR').toUpperCase();
      if (isStdGameCurrency(upper)) {
        return formatGameMoneyWithUnit(amount, upper);
      }
      if (upper === 'ETH') {
        return `${amount.toFixed(6)} ETH`;
      }
      return `${amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${upper}`;
    },
    [isStdGameCurrency, selectedTokenSymbol]
  );

  // Balance adjuster for bets & wins across ALL wallet networks
  const adjustBalance = async (
    symbol: string,
    delta: number,
    reason?: string,
    preferredTarget?: AppliedAssetTarget | null
  ): Promise<AppliedAssetTarget | null> => {
    const upper = String(symbol || 'IDR').toUpperCase();
    if (upper === 'DEMO') {
      setDemoBalanceIdr(prev => Math.max(0, Math.round(prev + delta)));
      return null;
    }
    if (!activeAccount) return null;
    try {
      if (isStdGameCurrency(upper)) {
        const res = await applyMultiChainGameDelta({
          address: activeAccount.address,
          fundingSource: fundingSourceRef.current,
          betCurrency: upper as GameBetCurrency,
          deltaCurrencyAmount: delta,
          idrPerUsd,
          portfolio: walletPortfolioRef.current,
          manualAdjustUserBalance,
          refreshBalances,
          note: reason || 'Slot Wager',
          preferredCreditTarget: preferredTarget
        });
        setIdrBalanceVersion(v => v + 1);
        return res.primaryTarget;
      }

      // Free spin BROCK reward or custom token wager
      if (delta > 0 && upper === 'BROCK' && (!preferredTarget || preferredTarget.symbol === 'BROCK')) {
        await manualAdjustUserBalance(
          activeAccount.address,
          preferredTarget?.networkId || resolvedTokenNetId,
          'BROCK',
          delta,
          reason
        );
        if (typeof refreshBalances === 'function') refreshBalances();
        setIdrBalanceVersion(v => v + 1);
        return { networkId: preferredTarget?.networkId || resolvedTokenNetId, symbol: 'BROCK' };
      }

      const unitUsd = getSlotTokenUsdPrice(upper);
      if (unitUsd > 0 && walletPortfolioRef.current.totalUsd > 0) {
        const res = await applyMultiChainGameDelta({
          address: activeAccount.address,
          fundingSource: fundingSourceRef.current,
          betCurrency: 'USD',
          deltaCurrencyAmount: delta * unitUsd,
          idrPerUsd,
          portfolio: walletPortfolioRef.current,
          manualAdjustUserBalance,
          refreshBalances,
          note: reason || `Slot ${upper}`,
          preferredCreditTarget: preferredTarget
        });
        setIdrBalanceVersion(v => v + 1);
        return res.primaryTarget;
      }

      await manualAdjustUserBalance(activeAccount.address, resolvedTokenNetId, upper, delta, reason);
      if (typeof refreshBalances === 'function') refreshBalances();
      setIdrBalanceVersion(v => v + 1);
      return { networkId: resolvedTokenNetId, symbol: upper };
    } catch (e) {
      console.warn('Real balance adjustment error:', e);
      return null;
    }
  };

  // Open Deposit / Top Up QRIS Modal
  const handleOpenDepositModal = () => {
    playSound('click');
    if (onOpenDeposit) {
      onClose();
      onOpenDeposit();
    } else {
      showToast(
        isId
          ? 'Silakan buka menu Deposit di halaman utama untuk top-up IDR via QRIS'
          : 'Please open Deposit on the home screen to top up IDR via QRIS',
        'info'
      );
    }
  };

  // Stop Autoplay / Exit Handler
  const handleStopAutoRoll = () => {
    playSound('click');
    setAutoSpinsLeft(0);
    showToast(isId ? 'Putaran otomatis dihentikan' : 'Auto roll stopped', 'info');
  };

  const handleExitClick = () => {
    playSound('click');
    if (inFreeSpinsRound || isAutoSpinning) {
      setShowExitConfirmModal(true);
    } else {
      onClose();
    }
  };

  const confirmExitGame = () => {
    playSound('click');
    setAutoSpinsLeft(0);
    setShowExitConfirmModal(false);
    onClose();
  };

  // Stepper for Bet amount across all currencies
  const stepBet = (direction: 'up' | 'down') => {
    playSound('click');
    const upper = selectedTokenSymbol.toUpperCase();
    const meta = getGameCurrencyMeta(upper);
    const steps =
      upper === 'IDR' || upper === 'DEMO'
        ? [200, 400, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 5000, 7500, 10000, 15000, 20000, 25000, 50000, 75000, 100000, 200000, 500000, 1000000]
        : upper === 'JPY'
        ? [10, 20, 50, 100, 200, 500, 1000, 2500, 5000, 10000, 25000, 50000]
        : upper === 'INR'
        ? [1, 2, 5, 10, 20, 50, 100, 250, 500, 1000, 2500, 5000]
        : upper === 'CNY' || upper === 'MYR'
        ? [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500]
        : upper === 'BROCK'
        ? [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000]
        : !meta.isFiat && upper !== 'USDT' && upper !== 'USDC'
        ? [meta.minBet, meta.minBet * 2, meta.minBet * 5, meta.minBet * 10, meta.minBet * 25, meta.minBet * 50, meta.minBet * 100, meta.minBet * 250, meta.minBet * 500, meta.minBet * 1000].map(v => Number(v.toPrecision(3)))
        : [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1.0, 2.0, 5.0, 10.0, 25.0, 50.0, 100.0];

    const eps = Math.min(0.0001, meta.minBet * 0.05);
    if (direction === 'up') {
      const next = steps.find(s => s > baseBetAmount + eps);
      setBaseBetAmount(next !== undefined ? next : steps[steps.length - 1]);
    } else {
      const prev = [...steps].reverse().find(s => s < baseBetAmount - eps);
      setBaseBetAmount(prev !== undefined ? prev : steps[0]);
    }
  };

  // Quick Bet presets
  const quickBetChips = useMemo(() => {
    const upper = selectedTokenSymbol.toUpperCase();
    if (upper === 'IDR' || upper === 'DEMO') return [200, 400, 1000, 2000, 5000, 10000, 50000, 100000];
    if (upper === 'JPY') return [10, 50, 100, 500, 1000, 5000];
    if (upper === 'INR') return [5, 10, 25, 50, 100, 500];
    if (upper === 'CNY' || upper === 'MYR') return [0.05, 0.25, 0.5, 1, 5, 25];
    if (upper === 'BROCK') return [1, 10, 50, 100, 500, 1000];
    const meta = getGameCurrencyMeta(upper);
    if (!meta.isFiat && upper !== 'USDT' && upper !== 'USDC') {
      return [meta.minBet, meta.minBet * 5, meta.minBet * 10, meta.minBet * 50, meta.minBet * 100].map(v =>
        Number(v.toPrecision(2))
      );
    }
    return [0.01, 0.05, 0.1, 0.5, 1.0, 5.0];
  }, [selectedTokenSymbol]);

  /**
   * Execute single spin round with authentic Pragmatic Play falling tumble mechanics,
   * animated dropping columns, tumble cascades, multiplier explosions, and auto-spins in Free Spins!
   */
  const executeSpinRound = async (options?: { isBonusBuy?: boolean }) => {
    if (isSpinning) return;
    if (!activeAccount) {
      showToast(isId ? 'Buka kunci dompet terlebih dahulu' : 'Unlock wallet first', 'error');
      return;
    }

    if (userOverrideRef.current?.isBlocked) {
      showToast(
        isId ? 'Akun dompet Anda sedang dibatasi oleh pengembang untuk game ini.' : 'Your account is restricted from playing this game.',
        'error'
      );
      setAutoSpinsLeft(0);
      return;
    }

    const isFree = activeTab === 'free' && !inFreeSpinsRound;
    const isBonusBuy = options?.isBonusBuy || false;
    const buyCost = isBonusBuy ? baseBetAmount * (config.freeSpinBuyCostMultiplier || 100) : 0;
    const betCostToDeduct = isBonusBuy ? buyCost : inFreeSpinsRound ? 0 : effectiveBetAmount;

    // Quota & Balance Check
    let stakedTarget: AppliedAssetTarget | null = null;
    if (isFree) {
      if (remainingFreeSpins <= 0) {
        showToast(
          isId
            ? `Batas putaran gratis habis. Reset dalam ${resetCountdown}`
            : `Daily free spins limit reached. Reset in ${resetCountdown}`,
          'warning'
        );
        setAutoSpinsLeft(0);
        return;
      }
    } else if (!inFreeSpinsRound) {
      if (currentTokenBalance + 1e-9 < betCostToDeduct) {
        showToast(
          isId
            ? `Total saldo dompet (${selectedTokenSymbol}) tidak cukup! Diperlukan: ${formatMoney(betCostToDeduct)}`
            : `Insufficient wallet balance (${selectedTokenSymbol})! Required: ${formatMoney(betCostToDeduct)}`,
          'error'
        );
        setAutoSpinsLeft(0);
        return;
      }

      // Deduct bet amount across active wallet networks
      stakedTarget = await adjustBalance(
        selectedTokenSymbol,
        -betCostToDeduct,
        isBonusBuy
          ? `Beli 15 Free Spins Gates of Rocky (${formatMoney(buyCost)})`
          : `Taruhan Gates of Rocky (${formatMoney(effectiveBetAmount)})`
      );
      lastBetTargetRef.current = stakedTarget;
    }

    // Begin Spin
    setIsSpinning(true);
    setRoundWinAmount(0);
    setRoundMultiplier(0);
    setActiveOrbs([]);
    setExplodingCoords([]);
    setShatterDetails(null);
    setCollectingOrbs(false);
    setActiveComboCount(0);
    setActiveComboWin(0);
    setAnticipationCols([false, false, false, false, false, false]);
    setZeusWinning(false);
    playSound('spin');

    const spinActivityId = `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const tokenPriceUsd = getSlotTokenUsdPrice(selectedTokenSymbol);

    void pulseIndexService.reportGameActivity({
      userAddress: activeAccount.address,
      gameType: 'slot_machine',
      event: 'bet_open',
      activeBet: {
        id: spinActivityId,
        gameType: 'slot_machine',
        indexLabel: activeTheme === 'pawpatrol' ? 'Rocky Paw' : 'Gates of Rocky',
        currency: isFree ? 'FREE' : selectedTokenSymbol,
        betAmount: betCostToDeduct,
        startedAt: Date.now(),
        settleAt: Date.now() + 12000
      }
    });

    // Trigger falling tumble drop animation across columns sequentially
    setDroppingColumns([true, true, true, true, true, true]);
    const reelSpinTime = isTurbo ? 90 : isQuickSpin ? 180 : 300;
    await new Promise(r => setTimeout(r, reelSpinTime));

    try {
      // Execute RNG Provably Fair backend
      const spinResult = await slotEngineService.executeSpin({
        userAddress: activeAccount.address,
        isFreeSpin: isFree,
        tokenSymbol: selectedTokenSymbol,
        betAmount: baseBetAmount,
        tokenPriceUsd,
        nonce: Date.now() % 100000,
        isBonusBuy,
        hasAnteBet,
        inFreeSpinsMode: inFreeSpinsRound,
        currentGlobalMultiplier: totalMultiplier,
        userOverride: userOverrideRef.current,
        userStats: userStatsRef.current
      });

      const initialGrid = spinResult.initialGrid || spinResult.grid || [];
      const currentBuildingGrid: string[][] = Array.from({ length: 6 }, () => Array(5).fill(''));

      // Stop column dropping staggered column-by-column with authentic physical tumble drop sound
      let scattersLandedSoFar = 0;
      for (let c = 0; c < 6; c++) {
        // Tension anticipation if 3+ scatters already locked on previous columns
        const hasAnticipation = scattersLandedSoFar >= 3 && c >= 3;
        if (hasAnticipation) {
          setAnticipationCols(prev => {
            const next = [...prev];
            next[c] = true;
            return next;
          });
          playSound('whoosh');
        }

        const colWait = hasAnticipation
          ? (isTurbo ? 90 : 320)
          : (isTurbo ? 25 : isQuickSpin ? 55 : 110);
        await new Promise(r => setTimeout(r, colWait));

        // Update column c in grid with newly landed symbols
        if (initialGrid[c]) {
          currentBuildingGrid[c] = [...initialGrid[c]];
          setGrid(currentBuildingGrid.map(col => [...col]));

          const colScatters = initialGrid[c].filter(s => s === 'SCATTER').length;
          if (colScatters > 0) {
            scattersLandedSoFar += colScatters;
            playSound('scatter');
          }
        }

        setDroppingColumns(prev => {
          const next = [...prev];
          next[c] = false;
          return next;
        });

        setLandingColumns(prev => {
          const next = [...prev];
          next[c] = true;
          return next;
        });

        playSound('reelStop', c);
        NativeBridge.hapticFeedback('selection');

        setTimeout(() => {
          setLandingColumns(prev => {
            const next = [...prev];
            next[c] = false;
            return next;
          });
        }, 480);
      }

      setAnticipationCols([false, false, false, false, false, false]);

      // If initial spin has Zeus multiplier orbs (Petir dari Rocky / Zeus)
      if (spinResult.multipliers && spinResult.multipliers.length > 0) {
        const targets: LightningTarget[] = spinResult.multipliers.map(o => ({
          col: o.col,
          row: o.row,
          multiplierValue: o.value,
          color: o.value >= 250 ? '#ef4444' : o.value >= 50 ? '#c084fc' : o.value >= 10 ? '#00f0ff' : '#10b981'
        }));
        setLightningTargets(targets);
        setZeusStriking(true);
        playSound('lightning');
        playSound('multiplierSlam');
        NativeBridge.hapticFeedback('medium');
        const orbIds = new Set(spinResult.multipliers.map(o => `${o.col}-${o.row}`));
        setDroppingOrbIds(orbIds);
        setIsGridShaking(true);
        setTimeout(() => setIsGridShaking(false), 450);
        setActiveOrbs(spinResult.multipliers);
        await new Promise(r => setTimeout(r, isTurbo ? 320 : 620));
        setDroppingOrbIds(new Set());
        setZeusStriking(false);
      }

      // Authentic Gates of Olympus Tumble Sequencing (Pecah & Cascade)
      const tumbles = spinResult.tumbles || [];
      for (let i = 0; i < tumbles.length; i++) {
        const step = tumbles[i];
        setActiveComboCount(i + 1);
        setActiveComboWin(prev => prev + step.stepWin);

        // 1. Highlight & pulse winning symbols
        setExplodingCoords(step.explodingCoords);
        setShatterDetails({
          coords: step.explodingCoords,
          winAmount: step.stepWin
        });
        playSound('combo', i + 1);
        NativeBridge.hapticFeedback('selection');
        await new Promise(r => setTimeout(r, isTurbo ? 160 : isQuickSpin ? 280 : 420));

        // 2. PECAH (Shatter explosion)
        playSound('pecah');
        setIsGridShaking(true);
        setTimeout(() => setIsGridShaking(false), 240);
        NativeBridge.hapticFeedback('medium');
        await new Promise(r => setTimeout(r, isTurbo ? 180 : isQuickSpin ? 280 : 380));

        // 3. Clear exploded symbols & cascade refill
        setGrid(step.nextGrid ? step.nextGrid.map(col => [...col]) : step.grid.map(col => [...col]));
        setExplodingCoords([]);
        setShatterDetails(null);
        setIsCascadeFalling(true);
        playSound('cascadeDrop');
        await new Promise(r => setTimeout(r, isTurbo ? 140 : isQuickSpin ? 220 : 320));
        setIsCascadeFalling(false);

        // 4. If new multiplier orbs strike from Zeus's hand!
        if (step.newMultipliers && step.newMultipliers.length > 0) {
          const newTargets: LightningTarget[] = step.newMultipliers.map(o => ({
            col: o.col,
            row: o.row,
            multiplierValue: o.value,
            color: o.value >= 250 ? '#ef4444' : o.value >= 50 ? '#c084fc' : o.value >= 10 ? '#00f0ff' : '#10b981'
          }));
          setLightningTargets(newTargets);
          setZeusStriking(true);
          playSound('lightning');
          playSound('multiplierSlam');
          NativeBridge.hapticFeedback('medium');
          const newOrbIds = new Set(step.newMultipliers.map(o => `${o.col}-${o.row}`));
          setDroppingOrbIds(newOrbIds);
          setIsGridShaking(true);
          setTimeout(() => setIsGridShaking(false), 450);
          setActiveOrbs(prev => [...prev, ...step.newMultipliers]);
          await new Promise(r => setTimeout(r, isTurbo ? 320 : 620));
          setDroppingOrbIds(new Set());
          setZeusStriking(false);
        }

        await new Promise(r => setTimeout(r, isTurbo ? 60 : 120));
      }

      // If there was a win and active multiplier orbs, activate Multiplier Collection
      if (spinResult.isWin && spinResult.multipliers && spinResult.multipliers.length > 0) {
        setCollectingOrbs(true);
        playSound('multiplierCollect');
        NativeBridge.hapticFeedback('medium');

        const orbValues = spinResult.multipliers.map(o => o.value);
        const sumOrbs = orbValues.reduce((a, b) => a + b, 0);
        const effectiveMult = inFreeSpinsRound
          ? (totalMultiplier > 1 ? totalMultiplier + sumOrbs : sumOrbs)
          : sumOrbs;
        const baseWin = spinResult.baseTumbleWin || (spinResult.payoutAmount / Math.max(1, effectiveMult));

        setMultiplierBannerData({
          baseWinAmount: baseWin,
          sumMultiplier: effectiveMult,
          finalWinAmount: spinResult.payoutAmount,
          orbBreakdown: orbValues.map(v => `${v}x`)
        });

        await new Promise(r => setTimeout(r, isTurbo ? 650 : isQuickSpin ? 1100 : 1600));
        setCollectingOrbs(false);
        setTimeout(() => setMultiplierBannerData(null), 1400);
      }

      // Ensure rested grid state
      setGrid(spinResult.grid || []);
      setIsSpinning(false);
      setDroppingColumns([false, false, false, false, false, false]);
      refreshUserData();
      setRoundMultiplier(spinResult.multiplier);

      // Report settled slot spin to Admin live monitoring & per-user stats
      const spinBetIdr = isStdGameCurrency(selectedTokenSymbol)
        ? convertGameCurrencyToIdr(betCostToDeduct, selectedTokenSymbol, idrPerUsd)
        : betCostToDeduct * tokenPriceUsd * idrPerUsd;
      const payoutSym = isFree ? 'BROCK' : selectedTokenSymbol;
      const payoutUnitUsd = getSlotTokenUsdPrice(payoutSym);
      const spinPayoutIdr = isStdGameCurrency(payoutSym)
        ? convertGameCurrencyToIdr(spinResult.payoutAmount, payoutSym, idrPerUsd)
        : spinResult.payoutAmount * payoutUnitUsd * idrPerUsd;

      void pulseIndexService
        .reportGameActivity({
          userAddress: activeAccount.address,
          gameType: 'slot_machine',
          event: 'slot_spin',
          activeBet: null,
          settledRound: {
            id: spinResult.id || spinActivityId,
            gameType: 'slot_machine',
            outcome: spinResult.isWin ? 'win' : 'loss',
            currency: isFree ? 'FREE' : selectedTokenSymbol,
            betAmount: betCostToDeduct,
            payout: spinResult.payoutAmount,
            pnl: isFree ? spinResult.payoutAmount : spinResult.payoutAmount - betCostToDeduct,
            multiplier: spinResult.multiplier,
            networkId: stakedTarget?.networkId || resolvedTokenNetId,
            timestamp: Date.now(),
            volumeIdr: Math.max(0, spinBetIdr),
            payoutIdr: Math.max(0, spinPayoutIdr)
          }
        })
        .then(res => {
          if (!res) return;
          setUserOverride(res.userOverride);
          if (res.userStats) setUserStats(res.userStats);
        });

      // Check for MAXWIN (10,000x)
      if (spinResult.isMaxWin || spinResult.multiplier >= (config.maxwinMultiplier || 10000)) {
        setIsMaxWinScreen(true);
        setZeusWinning(true);
        playSound('maxwin');
        confetti({
          particleCount: 250,
          spread: 120,
          origin: { y: 0.5 }
        });
      } else if (spinResult.isWin) {
        setZeusWinning(true);
        playSound('win');

        // Trigger Pragmatic Play Win Celebrations (BIG WIN / MEGA WIN / SUPER WIN / SENSASIONAL)
        if (spinResult.multiplier >= 15) {
          const tier: WinCelebrationTier =
            spinResult.multiplier >= 150
              ? 'SENSASIONAL'
              : spinResult.multiplier >= 80
              ? 'SUPER_WIN'
              : spinResult.multiplier >= 35
              ? 'MEGA_WIN'
              : 'BIG_WIN';

          setCelebrationData({
            isOpen: true,
            tier,
            payoutAmount: spinResult.payoutAmount,
            multiplier: spinResult.multiplier
          });
        } else if (spinResult.multiplier >= 5) {
          confetti({
            particleCount: 60,
            spread: 70,
            origin: { y: 0.6 }
          });
        }
      }

      // Payout handling
      if (spinResult.isWin && spinResult.payoutAmount > 0) {
        setRoundWinAmount(spinResult.payoutAmount);
        const rewardSymbol = isFree ? 'BROCK' : selectedTokenSymbol;
        void adjustBalance(
          rewardSymbol,
          spinResult.payoutAmount,
          spinResult.isMaxWin
            ? `⚡ GATES OF ROCKY MAXWIN 10.000x (${formatMoney(spinResult.payoutAmount, rewardSymbol)})`
            : `⚡ Gates of Rocky Win ${spinResult.multiplier}x (${formatMoney(spinResult.payoutAmount, rewardSymbol)})`,
          isFree ? null : (stakedTarget || lastBetTargetRef.current)
        );
      }

      // 4+ Scatters trigger 15 Free Spins! (Or re-trigger +5 spins if already in Free Spins)
      if (spinResult.isFreeSpinsTriggered) {
        if (inFreeSpinsRound) {
          // Re-trigger +5 Free Spins!
          playSound('retrigger');
          setShowRetriggerBanner(true);
          setFreeSpinsRemaining(prev => prev + 5);
          setTimeout(() => setShowRetriggerBanner(false), 3000);
        } else {
          // Initial 15 Free Spins Trigger
          playSound('scatter');
          setShowFreeSpinsIntro(true);
          setInFreeSpinsRound(true);
          setFreeSpinsRemaining(15);
          setTotalMultiplier(1);
          setAccumulatedBonusWin(0);
          // Return early to let the intro show; auto-spin starts upon intro modal closing
          return;
        }
      }

      // In Free Spins Mode: accumulate global multipliers & track bonus win
      let nextFreeSpins = freeSpinsRemaining;
      if (inFreeSpinsRound) {
        if (spinResult.totalMultiplierSum && spinResult.totalMultiplierSum > 0 && spinResult.isWin) {
          setTotalMultiplier(prev => (prev > 1 ? prev : 0) + (spinResult.totalMultiplierSum || 0));
        }
        setAccumulatedBonusWin(prev => prev + spinResult.payoutAmount);
        nextFreeSpins = freeSpinsRemaining - 1;
        setFreeSpinsRemaining(Math.max(0, nextFreeSpins));

        if (nextFreeSpins <= 0) {
          // Free spins round finished!
          setInFreeSpinsRound(false);
          const totalWon = accumulatedBonusWin + spinResult.payoutAmount;
          setFinalBonusWinRecorded(totalWon);
          setShowFreeSpinsSummary(true);
          playSound('win');
          confetti({
            particleCount: 150,
            spread: 90,
            origin: { y: 0.5 }
          });
          return;
        } else {
          // AUTO-SPIN THE NEXT FREE SPIN AUTOMATICALLY! ("auto spin ketika dapat free spin")
          const autoNextDelay = isTurbo ? 300 : isQuickSpin ? 550 : 850;
          setTimeout(() => {
            executeSpinRound();
          }, autoNextDelay);
          return;
        }
      }

      // Regular Autoplay next iteration (Auto Roll)
      if (autoSpinsLeft > 1) {
        setAutoSpinsLeft(prev => prev - 1);
        setTimeout(() => executeSpinRound(), isTurbo ? 220 : isQuickSpin ? 450 : 700);
      } else {
        setAutoSpinsLeft(0);
      }
    } catch (err) {
      setIsSpinning(false);
      setDroppingColumns([false, false, false, false, false, false]);
      setAutoSpinsLeft(0);
      console.error('Spin execution failed:', err);
      showToast(isId ? 'Gagal memproses putaran' : 'Spin failed', 'error');
    }
  };

  // Start Free Spins Auto-Spin after intro modal closes
  const startFreeSpinsAutoPlay = () => {
    playSound('click');
    setShowFreeSpinsIntro(false);
    setTimeout(() => {
      executeSpinRound();
    }, 400);
  };

  if (!isOpen) return null;

  // 1. Pragmatic Play / PG Soft Style High-End Casino Loading Screen
  if (isLoadingScreen) {
    const currentFeature = LOADING_FEATURES[featureSlide] || LOADING_FEATURES[0];

    return (
      <div className="fixed inset-0 z-50 bg-[#04060d] flex flex-col items-center justify-between p-3 sm:p-6 select-none overflow-hidden font-sans">
        {/* Divine Background Glow & Cosmic Rays */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,_var(--tw-gradient-stops))] from-amber-600/25 via-blue-950/20 to-black pointer-events-none" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(245,158,11,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(245,158,11,0.03)_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

        {/* Top Header Bar */}
        <div className="relative z-20 w-full max-w-2xl flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 border border-amber-500/40 text-[10px] sm:text-xs font-mono font-bold text-amber-300 backdrop-blur-md shadow-lg shadow-black/80">
            <span className="w-2 h-2 rounded-full bg-yellow-400 animate-ping" />
            <span>PRAGMATIC CASINO ENGINE • BASE L2 SECURE</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Audio Toggle */}
            <button
              onClick={() => {
                playSound('click');
                setSoundEnabled(!soundEnabled);
              }}
              className="p-2 rounded-xl bg-black/60 hover:bg-black/90 border border-amber-500/40 text-amber-300 hover:text-white transition-all shadow-lg active:scale-95 cursor-pointer backdrop-blur-md"
              title={soundEnabled ? (isId ? 'Bisukan' : 'Mute') : (isId ? 'Suarakan' : 'Unmute')}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            {/* Exit Game */}
            <button
              onClick={() => {
                playSound('click');
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/80 hover:bg-red-900 border border-red-500/50 text-red-200 hover:text-white text-xs font-bold transition-all shadow-lg shadow-red-950/60 active:scale-95 cursor-pointer backdrop-blur-md"
            >
              <LogOut className="w-3.5 h-3.5 text-red-400" />
              <span>{isId ? 'Keluar' : 'Exit'}</span>
            </button>
          </div>
        </div>

        {/* Center Container: 3D Golden Logo + Mascot + Feature Carousel */}
        <div className="relative z-10 max-w-xl w-full flex flex-col items-center text-center my-auto space-y-3 sm:space-y-4">
          {/* Majestic 3D Golden Title */}
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2 sm:gap-3">
              <span className="text-2xl sm:text-3xl filter drop-shadow-[0_0_15px_#facc15] animate-bounce">⚡</span>
              <h1 className="text-3xl sm:text-5xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-b from-yellow-100 via-amber-300 to-yellow-600 drop-shadow-[0_4px_20px_rgba(250,204,21,0.85)] animate-divine-title uppercase">
                GATES OF ROCKY
              </h1>
              <span className="text-2xl sm:text-3xl filter drop-shadow-[0_0_15px_#facc15] animate-bounce">⚡</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <span className="h-[1px] w-8 sm:w-16 bg-gradient-to-r from-transparent to-amber-400" />
              <p className="text-[10px] sm:text-xs font-mono font-black tracking-widest text-amber-300 uppercase">
                10.000x MAX WIN • PAY ANYWHERE 6x5 • SPECIAL EDITION
              </p>
              <span className="h-[1px] w-8 sm:w-16 bg-gradient-to-l from-transparent to-amber-400" />
            </div>
          </div>

          {/* Rocky Emperor 3D Hero with Floating Winged Multipliers */}
          <div className="relative flex items-center justify-center w-full py-1">
            {/* Left Floating Multiplier Orb (250x) */}
            <div className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 flex-col items-center animate-multiplier-pop pointer-events-none">
              <div className="px-2.5 py-1 rounded-full bg-purple-600/90 border-2 border-purple-300 text-white font-black font-mono text-xs shadow-[0_0_20px_rgba(168,85,247,0.9)] animate-pulse">
                ⚡ 250x
              </div>
              <span className="text-[8px] font-mono text-purple-200 mt-1 uppercase">
                {isId ? 'Bola Bersayap' : 'Winged Orb'}
              </span>
            </div>

            {/* Right Floating Multiplier Orb (500x) */}
            <div className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 flex-col items-center animate-multiplier-pop pointer-events-none">
              <div className="px-2.5 py-1 rounded-full bg-red-600/90 border-2 border-red-300 text-white font-black font-mono text-xs shadow-[0_0_25px_rgba(239,68,68,1)] animate-bounce">
                🔥 500x
              </div>
              <span className="text-[8px] font-mono text-red-200 mt-1 uppercase">
                {isId ? 'Pengali Maks' : 'Max Multiplier'}
              </span>
            </div>

            {/* Central Mascot */}
            <div className="transform scale-95 sm:scale-105 transition-transform">
              <RockyHeroFullSplash />
            </div>
          </div>

          {/* Pragmatic Play Feature Showcase Carousel */}
          <div className="w-full bg-gradient-to-b from-[#121829]/95 via-[#0b101c]/95 to-[#070b14]/95 border-2 border-amber-500/50 rounded-2xl p-3 sm:p-4 shadow-2xl relative overflow-hidden backdrop-blur-md">
            {/* Subtle Gold Shimmer Sweep */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-400/5 to-transparent animate-gold-shimmer pointer-events-none" />

            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between border-b border-amber-900/50 pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{currentFeature.icon}</span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[10px] font-black text-amber-300 uppercase tracking-wider">
                    {isId ? currentFeature.badge : currentFeature.badgeEn}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {LOADING_FEATURES.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setFeatureSlide(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        featureSlide === idx ? 'w-5 bg-yellow-400 shadow-[0_0_8px_#facc15]' : 'w-1.5 bg-slate-700 hover:bg-slate-500'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="text-left space-y-1 pt-1 min-h-[50px]">
                <h3 className="text-xs sm:text-sm font-black text-white tracking-wide">
                  {isId ? currentFeature.title : currentFeature.titleEn}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed font-sans">
                  {isId ? currentFeature.desc : currentFeature.descEn}
                </p>
              </div>
            </div>
          </div>

          {/* Luxury Molten Gold Loading Bar */}
          <div className="w-full space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono font-black text-slate-300 px-1">
              <span className="flex items-center gap-1.5 text-amber-300 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-yellow-400 animate-spin" style={{ animationDuration: '6s' }} />
                <span>
                  {loadingReady
                    ? isId ? 'GATES OF ROCKY SIAP DIMAINKAN!' : 'GATES OF ROCKY READY!'
                    : loadingProgress < 40
                    ? isId ? 'MEMUAT ASSET 3D & SHADER CASINO...' : 'LOADING 3D ASSETS...'
                    : loadingProgress < 75
                    ? isId ? 'MENYIAPKAN PENGGANDA PETIR...' : 'CALIBRATING MULTIPLIERS...'
                    : isId ? 'MENGALIBRASI FREE SPINS & BASE L2...' : 'PREPARING FREE SPINS...'}
                </span>
              </span>
              <span className="text-yellow-400 text-xs font-mono font-black drop-shadow-[0_0_8px_#facc15]">
                {loadingProgress}%
              </span>
            </div>

            {/* Beveled Gold Bar Container */}
            <div className="w-full h-4 bg-[#070b14] rounded-full overflow-hidden border-2 border-amber-500/70 p-0.5 shadow-[0_0_15px_rgba(245,158,11,0.3)]">
              <div
                className="h-full bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-200 rounded-full transition-all duration-150 shadow-[0_0_14px_#facc15] relative overflow-hidden"
                style={{ width: `${loadingProgress}%` }}
              >
                {/* Internal Shimmer Sweep */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent skew-x-12 animate-gold-shimmer" />
              </div>
            </div>
          </div>

          {/* Action CTA Button */}
          {loadingReady ? (
            <button
              onClick={() => {
                playSound('click');
                playSound('gameBoot');
                NativeBridge.hapticFeedback('medium');
                setIsLoadingScreen(false);
              }}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-yellow-500 via-amber-300 to-yellow-500 hover:from-yellow-400 hover:to-amber-300 text-slate-950 font-black text-sm sm:text-base uppercase tracking-widest shadow-[0_0_35px_rgba(250,204,21,0.85)] border-2 border-yellow-100 hover:scale-[1.03] active:scale-95 transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer animate-pulse"
            >
              <div className="flex items-center gap-2">
                <Play className="w-5 h-5 fill-slate-950 text-slate-950" />
                <span>{isId ? 'MAIN SEKARANG (START)' : 'PLAY NOW (START)'}</span>
                <span className="text-lg">⚡</span>
              </div>
              <span className="text-[10px] font-normal tracking-normal text-amber-950 font-sans">
                {isId ? 'Ketuk untuk memasuki gerbang kemenangan 10.000x' : 'Tap to enter the 10,000x arena'}
              </span>
            </button>
          ) : (
            <div className="w-full py-3.5 rounded-2xl bg-[#0b101c] border border-amber-500/40 text-slate-300 text-xs font-mono font-bold flex items-center justify-center gap-2 shadow-inner">
              <RotateCw className="w-4 h-4 animate-spin text-amber-400" />
              <span>{isId ? 'MEMUAT GATES OF ROCKY 3D...' : 'LOADING GATES OF ROCKY 3D...'}</span>
            </div>
          )}
        </div>

        {/* Footer Provider Credentials */}
        <div className="relative z-10 text-[10px] sm:text-[11px] font-mono text-slate-400 flex items-center justify-center gap-3 sm:gap-6 flex-wrap pt-2">
          <span className="flex items-center gap-1 text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            PROVABLY FAIR RNG
          </span>
          <span>•</span>
          <span className="flex items-center gap-1 text-cyan-400">
            <Zap className="w-3.5 h-3.5" />
            10.000x MAX WIN
          </span>
          <span>•</span>
          <span className="text-amber-300 font-bold">RTP: {config.rtpPercent}%</span>
          <span>•</span>
          <span className="text-rose-400 font-bold">
            {isId ? 'VOLATILITAS TINGGI ⚡⚡⚡⚡⚡' : 'HIGH VOLATILITY ⚡⚡⚡⚡⚡'}
          </span>
        </div>
      </div>
    );
  }

  // 2. Main Realistic Pragmatic Gates of Olympus Interface
  return (
    <div className="fixed inset-0 z-50 bg-[#06070e]/95 backdrop-blur-md flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none] touch-manipulation select-none font-sans">
      {/* Outer Cabinet Container with Ornate Golden Border */}
      <div className="w-full max-w-4xl bg-gradient-to-b from-[#131b2f] via-[#0d1424] to-[#080b14] border-2 border-amber-400/60 rounded-3xl p-2.5 sm:p-4 shadow-[0_0_50px_rgba(234,179,8,0.25)] relative space-y-2 sm:space-y-3 my-auto overflow-hidden box-border">
        {/* Greek Pillars Side Glow Accent */}
        <div className="absolute top-0 left-0 w-3 h-full bg-gradient-to-r from-amber-500/20 to-transparent pointer-events-none" />
        <div className="absolute top-0 right-0 w-3 h-full bg-gradient-to-l from-amber-500/20 to-transparent pointer-events-none" />

        {/* Top Header Bar */}
        <div className="border-b border-[#243048] pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            {/* Logo & Maxwin Badge */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 via-yellow-400 to-amber-500 flex items-center justify-center text-lg shadow-md shadow-emerald-500/30 shrink-0">
                🐾
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm md:text-base font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-emerald-300 to-yellow-400 truncate">
                    GATES OF ROCKY 3D
                  </span>
                  {onSwitchGame && !isSpinning && !inFreeSpinsRound && (
                    <div className="hidden sm:flex items-center gap-1 bg-[#0b1120] border border-[#243048] rounded-lg p-0.5">
                      {(
                        [
                          { id: 'slot', label: 'Slot' },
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
                          onClick={() => {
                            if (item.id !== 'slot') onSwitchGame(item.id);
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                            item.id === 'slot'
                              ? 'bg-amber-400 text-black'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <span className="text-[9px] text-slate-400 font-mono block truncate">
                  {isId
                    ? 'Pay Anywhere 6×5 · Orb hingga 500× · Maxwin 10.000× · Min $0.01'
                    : 'Pay Anywhere 6×5 · Orbs up to 500× · Max Win 10,000× · Min $0.01'}
                </span>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
              {/* Universal Multi-Chain Currency & Balance Selector */}
              <GameCurrencySelector
                accentTheme="amber"
                currencyMode={selectedTokenSymbol as GameBetCurrency}
                fundingSource={fundingSource}
                activeBalance={currentTokenBalance}
                demoBalanceIdr={demoBalanceIdr}
                portfolio={walletPortfolio}
                idrPerUsd={idrPerUsd}
                isId={isId}
                isOpenMenu={showCurrencyMenu}
                disabled={isSpinning || inFreeSpinsRound}
                onToggleMenu={() => {
                  playSound('click');
                  setShowCurrencyMenu(v => !v);
                }}
                onCloseMenu={() => setShowCurrencyMenu(false)}
                onSelectCurrency={nextCurr => {
                  playSound('click');
                  setSelectedTokenSymbol(nextCurr);
                  setBaseBetAmount(getSlotDefaultBet(nextCurr));
                  savePreferredGameCurrency(nextCurr);
                }}
                onSelectFundingSource={nextSrc => {
                  playSound('click');
                  setFundingSource(nextSrc);
                  savePreferredFundingSource(nextSrc);
                }}
                onActionWalletButton={() => {
                  playSound('click');
                  if (selectedTokenSymbol === 'DEMO') {
                    setDemoBalanceIdr(1_000_000);
                    showToast(
                      isId ? 'Saldo DEMO dikembalikan ke Rp 1.000.000' : 'Demo balance reset to Rp 1,000,000',
                      'success'
                    );
                  } else {
                    handleOpenDepositModal();
                  }
                }}
              />

              {config.gameMode === 'hybrid' && !inFreeSpinsRound && (
                <div className="hidden md:flex p-0.5 bg-[#0f172a] rounded-xl border border-[#1e293b] text-xs font-bold shrink-0">
                  <button
                    onClick={() => {
                      if (!isSpinning) setActiveTab('free');
                    }}
                    className={`px-3 py-1 rounded-lg flex items-center gap-1 transition-all ${
                      activeTab === 'free'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Gift className="w-3 h-3 text-amber-400" />
                    <span className="text-[11px]">{isId ? 'Harian Gratis' : 'Daily Free'}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (!isSpinning) setActiveTab('wager');
                    }}
                    className={`px-3 py-1 rounded-lg flex items-center gap-1 transition-all ${
                      activeTab === 'wager'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Coins className="w-3 h-3 text-blue-400" />
                    <span className="text-[11px]">{isId ? 'Taruhan On-Chain' : 'On-Chain Wager'}</span>
                  </button>
                </div>
              )}

              {/* Sound & Exit */}
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="p-1.5 sm:p-2 rounded-xl bg-[#131b2e] border border-[#243048] text-slate-400 hover:text-white transition-colors"
                title={soundEnabled ? (isId ? 'Bisukan' : 'Mute') : (isId ? 'Suarakan' : 'Unmute')}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                )}
              </button>

              <button
                onClick={() => setShowPaytableModal(true)}
                className="p-1.5 sm:p-2 rounded-xl bg-[#131b2e] border border-[#243048] text-slate-400 hover:text-amber-300 transition-colors"
                title={isId ? 'Info Tabel Pembayaran' : 'Paytable Info'}
              >
                <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              <button
                onClick={handleExitClick}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-bold text-[11px] sm:text-xs border border-red-400/50 shadow-md shadow-red-950/50 active:scale-95 transition-all cursor-pointer"
                title={isId ? 'Keluar dari Game' : 'Exit Game'}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="inline">{isId ? 'Keluar' : 'Exit'}</span>
              </button>
            </div>
          </div>
          {onSwitchGame && !isSpinning && !inFreeSpinsRound && (
            <div className="sm:hidden grid grid-cols-6 gap-1 bg-[#0b1120] p-1 rounded-xl border border-[#243048]">
              {(
                [
                  { id: 'slot', label: 'Slot' },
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
                  onClick={() => {
                    if (item.id !== 'slot') onSwitchGame(item.id);
                  }}
                  className={`py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer truncate ${
                    item.id === 'slot'
                      ? 'bg-amber-400 text-black'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Free Spins Active Golden Banner with Live Auto-Spin Status */}
        {inFreeSpinsRound && (
          <div className="p-2 sm:p-2.5 rounded-2xl bg-gradient-to-r from-amber-600/30 via-yellow-500/40 to-amber-600/30 border-2 border-amber-400 flex items-center justify-between px-3 sm:px-4 shadow-lg shadow-amber-500/20 animate-gold-pulse">
            <div className="flex items-center gap-2">
              <span className="text-2xl animate-spin" style={{ animationDuration: '4s' }}>
                ⚡
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider">
                    {isId ? 'PUTARAN GRATIS GATES OF ROCKY (AUTO SPIN)' : 'GATES OF ROCKY FREE SPINS (AUTO SPIN)'}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-amber-400 text-black text-[9px] font-black animate-pulse">
                    AUTO
                  </span>
                </div>
                <span className="text-xs sm:text-sm font-mono font-black text-white">
                  {freeSpinsRemaining} {isId ? 'Putaran Tersisa' : 'Spins Remaining'}
                </span>
              </div>
            </div>

            <div className="text-right flex items-center gap-3">
              <div className={`transition-all duration-300 ${collectingOrbs ? 'scale-110 animate-pulse' : ''}`}>
                <span className="text-[9px] text-amber-300 font-mono block">
                  {isId ? 'PENGALI TOTAL' : 'TOTAL MULTIPLIER'}
                </span>
                <span className={`text-base font-black font-mono transition-all ${collectingOrbs ? 'text-white drop-shadow-[0_0_12px_rgba(250,204,21,1)]' : 'text-yellow-300'}`}>
                  ⚡ {totalMultiplier}x
                </span>
              </div>
              <div className="border-l border-amber-400/40 pl-3">
                <span className="text-[9px] text-amber-300 font-mono block">
                  {isId ? 'TOTAL MENANG' : 'TOTAL WIN'}
                </span>
                <span className="text-xs sm:text-sm font-black font-mono text-emerald-400">
                  {formatMoney(accumulatedBonusWin)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Re-trigger Celebration Banner */}
        {showRetriggerBanner && (
          <div className="p-2 rounded-xl bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 text-black font-black text-xs sm:text-sm text-center shadow-2xl border-2 border-white animate-bounce flex items-center justify-center gap-2">
            <span>⚡⚡</span>
            <span>
              {isId ? 'SELAMAT! +5 PUTARAN GRATIS TAMBAHAN DIDAPATKAN!' : 'CONGRATS! +5 EXTRA FREE SPINS AWARDED!'}
            </span>
            <span>⚡⚡</span>
          </div>
        )}

        {/* The Pragmatic Arena: Left Sidebars, Center 6x5 Grid, Right Mascot */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 sm:gap-3 items-center">
          {/* Left Side: Buy Free Spins & Ante Bet */}
          <div className="md:col-span-2 flex flex-row md:flex-col gap-2 justify-between md:justify-start">
            {/* BUY FREE SPINS BUTTON (100x Bet) */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => {
                playSound('click');
                setShowBuyConfirmModal(true);
              }}
              className={`flex-1 md:flex-none p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all text-center shadow-lg active:scale-95 cursor-pointer ${
                inFreeSpinsRound
                  ? 'opacity-40 cursor-not-allowed bg-[#131b2e] border-[#243048]'
                  : 'bg-gradient-to-b from-amber-500/30 via-yellow-600/20 to-[#10172a] border-amber-400 hover:border-yellow-300 shadow-amber-500/20'
              }`}
            >
              <span className="text-[10px] font-black tracking-wider text-amber-300 uppercase leading-none flex items-center gap-1">
                <span>⚡</span>
                <span>{isId ? 'BELI SPIN' : 'BUY FREE SPINS'}</span>
              </span>
              <span className="text-xs sm:text-sm font-black font-mono text-white">
                {formatMoney(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100))}
              </span>
              <span className="text-[8px] text-amber-400 font-bold bg-amber-950/80 px-1.5 py-0.2 rounded border border-amber-500/40">
                {isId ? '15 PUTARAN' : '15 SPINS'}
              </span>
            </button>

            {/* ANTE BET / TARUHAN GANDA (+25%) */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => {
                playSound('click');
                setHasAnteBet(!hasAnteBet);
              }}
              className={`flex-1 md:flex-none p-2 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all text-center active:scale-95 cursor-pointer ${
                hasAnteBet
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-emerald-500/20'
                  : 'bg-[#10172a] border-[#243048] text-slate-400 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-1">
                <Zap className="w-3 h-3 text-emerald-400" />
                <span className="text-[9px] font-black uppercase">
                  {isId ? 'TARUHAN GANDA' : 'DOUBLE CHANCE'}
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold">
                {hasAnteBet ? (isId ? '+25% AKTIF' : '+25% ACTIVE') : (isId ? 'NONAKTIF' : 'OFF')}
              </span>
              <span className="text-[8px] text-slate-400">
                {isId ? 'Peluang Scatter 2x' : '2x Scatter Chance'}
              </span>
            </button>

            {/* Global Multiplier Indicator */}
            <div className={`hidden md:flex flex-col items-center p-2 rounded-2xl bg-[#10172a] border transition-all duration-300 text-center shadow-md ${
              collectingOrbs
                ? 'border-yellow-300 bg-yellow-500/30 shadow-2xl shadow-yellow-400/80 scale-125 animate-meter-surge ring-4 ring-yellow-400/60'
                : 'border-amber-500/40'
            }`}>
              <span className="text-[8px] font-black text-amber-300 uppercase block">
                {isId ? 'PENGALI TOTAL' : 'TOTAL MULTIPLIER'}
              </span>
              <div className={`text-lg font-black font-mono flex items-center gap-1 transition-all ${
                collectingOrbs ? 'text-white scale-110 drop-shadow-[0_0_16px_rgba(250,204,21,1)]' : 'text-yellow-300'
              }`}>
                <span>⚡</span>
                <span>{inFreeSpinsRound ? totalMultiplier : roundMultiplier > 1 ? roundMultiplier : 1}x</span>
              </div>
            </div>
          </div>

          {/* Center: The 6 Columns x 5 Rows Grid with Physical Tumble Drop */}
          <div className="md:col-span-8 bg-gradient-to-b from-[#090e1a] via-[#0d1424] to-[#060810] border-2 border-amber-500/50 rounded-2xl p-1.5 sm:p-2.5 shadow-2xl relative overflow-hidden">
            {/* Background Zeus Cloud & Electric Aura */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-yellow-500/10 via-blue-500/5 to-transparent pointer-events-none" />

            {/* Authentic Pragmatic Realistic Multi-Branch Lightning Strike System */}
            <PragmaticRealisticLightning targets={lightningTargets} isActive={zeusStriking} />

            {/* Tumble Combo Counter Badge */}
            {activeComboCount > 0 && (
              <div className="absolute top-2 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/85 border border-yellow-400/90 shadow-xl text-[10px] sm:text-xs font-black text-amber-300 animate-pulse">
                <Zap className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400 animate-bounce" />
                <span>TUMBLE #{activeComboCount}</span>
                {activeComboWin > 0 && (
                  <span className="font-mono text-emerald-400 font-bold ml-1">
                    +{activeComboWin.toFixed(2)}
                  </span>
                )}
              </div>
            )}

            {/* 6x5 Grid with Living Smooth Individual Symbol Drops */}
            <div className="grid grid-cols-6 gap-1 sm:gap-1.5 relative z-10">
              {Array.from({ length: 6 }).map((_, colIdx) => (
                <div
                  key={colIdx}
                  className={`flex flex-col gap-1 sm:gap-1.5 transition-transform ${
                    droppingColumns[colIdx] ? 'animate-reel-spin-blur' : ''
                  } ${
                    landingColumns[colIdx] ? 'animate-column-landing' : ''
                  } ${
                    anticipationCols[colIdx] ? 'animate-anticipation-glow rounded-xl p-0.5' : ''
                  }`}
                  style={{ transform: 'translateZ(0)' }}
                >
                  {Array.from({ length: 5 }).map((_, rowIdx) => {
                    const cellKey = `${colIdx}-${rowIdx}`;
                    const symbolId = grid[colIdx]?.[rowIdx] || 'BLUE_GEM';
                    const isExploding = explodingSet.has(cellKey);
                    const isShattering = shatterSet.has(cellKey);
                    const orb = orbsMap.get(cellKey);
                    const isDroppingOrb = orb ? droppingOrbIds.has(cellKey) : false;

                    return (
                      <div
                        key={cellKey}
                        className={`relative aspect-square rounded-xl flex items-center justify-center p-0.5 sm:p-1 select-none overflow-hidden transition-all duration-200 ${
                          droppingColumns[colIdx]
                            ? 'animate-real-symbol-drop'
                            : isCascadeFalling
                            ? 'animate-real-cascade-symbol-drop'
                            : ''
                        } ${
                          isExploding
                            ? 'scale-110 bg-amber-400/40 border-2 border-yellow-300 ring-4 ring-yellow-300/80 animate-symbol-win-pulse z-20 shadow-[0_0_22px_#facc15]'
                            : 'bg-[#10172a]/95 border border-[#243048] hover:border-amber-400/60 hover:scale-[1.03] shadow-md'
                        }`}
                        style={{
                          transform: 'translateZ(0)',
                          animationDelay: droppingColumns[colIdx]
                            ? `${colIdx * 35 + rowIdx * 18}ms`
                            : isCascadeFalling
                            ? `${colIdx * 20 + rowIdx * 15}ms`
                            : '0ms'
                        }}
                      >
                        {/* Authentic Living Symbol Icon */}
                        <RockySlotIcon
                          id={symbolId}
                          className="w-full h-full p-0.5"
                          isScatter={symbolId === 'SCATTER' || symbolId === 'ZEUS_SCATTER'}
                        />

                        {/* Pecah / Shatter Particles Burst */}
                        {isShattering && (
                          <ShatterParticleExplosion
                            winAmount={shatterDetails?.winAmount}
                          />
                        )}

                        {/* Multiplier Orb Falling on Cell */}
                        {orb && (
                          <PragmaticMultiplierOrb
                            orb={orb}
                            isDropping={isDroppingOrb}
                            isCollecting={collectingOrbs}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Win Display Ribbon during Tumbles */}
            {roundWinAmount > 0 && (
              <div className="absolute inset-x-4 bottom-3 p-2 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-black font-black text-xs sm:text-sm text-center shadow-2xl border-2 border-white/80 animate-bounce flex items-center justify-center gap-2 z-30">
                <span>🎉 {isId ? 'MENANG' : 'WIN'}:</span>
                <span className="font-mono">
                  {formatMoney(roundWinAmount)}
                </span>
                {roundMultiplier > 1 && (
                  <span className="bg-black/20 px-2 py-0.5 rounded text-xs font-mono font-black">
                    ⚡ ({roundMultiplier}x {isId ? 'Perkalian' : 'Multiplier'})
                  </span>
                )}
              </div>
            )}

            {/* Authentic Pragmatic Multiplier Explosion & Calculation Banner */}
            {multiplierBannerData && (
              <div className="absolute inset-x-2 sm:inset-x-6 top-1/2 -translate-y-1/2 z-40 animate-multiplier-banner pointer-events-none">
                <div className="bg-gradient-to-r from-amber-950/95 via-black/95 to-amber-950/95 border-2 border-yellow-400 rounded-2xl p-3 sm:p-4 shadow-[0_0_40px_rgba(250,204,21,0.85)] text-center space-y-2 backdrop-blur-md">
                  <div className="flex items-center justify-center gap-2 text-yellow-300 font-black text-xs sm:text-sm tracking-wider uppercase">
                    <span className="text-xl animate-bounce">⚡</span>
                    <span>{isId ? 'PENGGANDA PETIR AKTIF!' : 'THUNDER MULTIPLIER ACTIVE!'}</span>
                    <span className="text-xl animate-bounce">⚡</span>
                  </div>
                  <div className="flex items-center justify-center gap-2 flex-wrap text-sm sm:text-base font-black font-mono">
                    <span className="text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-lg border border-emerald-500/40">
                      {formatMoney(multiplierBannerData.baseWinAmount)}
                    </span>
                    <span className="text-yellow-400 text-lg">×</span>
                    <span className="text-yellow-300 bg-amber-950/80 px-2.5 py-1 rounded-lg border border-yellow-400/60 shadow-[0_0_15px_rgba(250,204,21,0.6)]">
                      ⚡ {multiplierBannerData.sumMultiplier}x
                      {multiplierBannerData.orbBreakdown && multiplierBannerData.orbBreakdown.length > 1 && (
                        <span className="text-[10px] text-amber-200 block font-normal">
                          ({multiplierBannerData.orbBreakdown.join(' + ')})
                        </span>
                      )}
                    </span>
                    <span className="text-white text-lg">=</span>
                    <span className="text-yellow-300 bg-gradient-to-r from-yellow-500/30 to-amber-500/30 px-3 py-1 rounded-lg border border-yellow-300 shadow-[0_0_20px_rgba(250,204,21,0.9)] text-base sm:text-lg">
                      {formatMoney(multiplierBannerData.finalWinAmount)}
                    </span>
                  </div>
                  {inFreeSpinsRound && (
                    <div className="text-[11px] font-mono text-amber-300 font-bold flex items-center justify-center gap-1.5 pt-0.5">
                      <span className="w-2 h-2 rounded-full bg-yellow-400 animate-ping" />
                      <span>
                        {isId ? 'PENGGANDA TOTAL AKUMULASI MENJADI:' : 'GLOBAL MULTIPLIER ACCUMULATED TO:'} ⚡ {totalMultiplier}x
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Side: Animated Lord Zeus Floating Mascot */}
          <div className="hidden md:flex md:col-span-2 flex-col items-center justify-center relative">
            <ZeusOlympusMascot
              isStriking={zeusStriking}
              isWinning={zeusWinning}
              isId={isId}
              onPoseClick={() => {
                const randomTargets: LightningTarget[] = [
                  {
                    col: Math.floor(Math.random() * 6),
                    row: Math.floor(Math.random() * 5),
                    multiplierValue: 50,
                    color: '#facc15'
                  },
                  {
                    col: Math.floor(Math.random() * 6),
                    row: Math.floor(Math.random() * 5),
                    multiplierValue: 25,
                    color: '#00f0ff'
                  }
                ];
                setLightningTargets(randomTargets);
                setZeusStriking(true);
                playSound('lightning');
                playSound('multiplierSlam');
                setIsGridShaking(true);
                NativeBridge.hapticFeedback('medium');
                setTimeout(() => setIsGridShaking(false), 450);
                setTimeout(() => setZeusStriking(false), 850);
              }}
            />
            <span className="text-[10px] font-black text-amber-300 uppercase tracking-widest mt-1 text-center">
              {zeusStriking
                ? isId
                  ? '⚡ PETIR MULTIPLIER!'
                  : '⚡ LIGHTNING MULTIPLIER!'
                : zeusWinning
                ? '🏆 MAXWIN!'
                : 'LORD ZEUS'}
            </span>
          </div>
        </div>

        {/* Quick Bet Denominations Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-1 text-[10px] font-mono font-black no-scrollbar border-t border-[#1e293b]/60">
          <span className="text-slate-400 text-[9px] uppercase shrink-0">
            {isId ? 'TARUHAN CEPAT:' : 'QUICK BET:'}
          </span>
          {quickBetChips.map(chip => (
            <button
              key={chip}
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => {
                playSound('click');
                setBaseBetAmount(chip);
              }}
              className={`px-2.5 py-1 rounded-lg border transition-all shrink-0 cursor-pointer ${
                Math.abs(baseBetAmount - chip) < 0.0000001
                  ? 'bg-amber-400 text-black border-amber-300 shadow-sm'
                  : 'bg-[#10172a] text-slate-300 border-[#243048] hover:border-amber-400/50'
              }`}
            >
              {selectedTokenSymbol === 'IDR' || selectedTokenSymbol === 'DEMO'
                ? chip >= 1000
                  ? `${chip / 1000}k`
                  : chip
                : selectedTokenSymbol === 'JPY'
                ? `¥${chip}`
                : selectedTokenSymbol === 'USDT' || selectedTokenSymbol === 'USD'
                ? `$${chip.toFixed(2)}`
                : getGameCurrencyMeta(selectedTokenSymbol).isFiat
                ? `${getGameCurrencyMeta(selectedTokenSymbol).symbol}${chip}`
                : chip}
            </button>
          ))}
          <button
            disabled={isSpinning || inFreeSpinsRound}
            onClick={() => {
              playSound('click');
              const upper = selectedTokenSymbol.toUpperCase();
              const meta = getGameCurrencyMeta(upper);
              const max =
                upper === 'IDR' || upper === 'DEMO'
                  ? 1000000
                  : upper === 'JPY'
                  ? 50000
                  : upper === 'INR'
                  ? 5000
                  : upper === 'CNY' || upper === 'MYR'
                  ? 500
                  : upper === 'BROCK'
                  ? 10000
                  : !meta.isFiat && upper !== 'USDT' && upper !== 'USDC'
                  ? Number((meta.minBet * 1000).toPrecision(3))
                  : 100;
              setBaseBetAmount(max);
            }}
            className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 shrink-0 uppercase cursor-pointer"
          >
            MAX
          </button>
        </div>

        {/* Pragmatic Play Bottom Control Bar */}
        <div className="bg-[#0b101d] p-2 sm:p-3 rounded-2xl border border-[#243048] flex flex-col sm:flex-row items-center justify-between gap-2 shadow-inner">
          {/* Left: System Menu & Token Selector */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-xl bg-[#131b2e] border border-[#243048] text-slate-300 hover:text-white cursor-pointer"
              title={isId ? 'Pengaturan Sistem' : 'System Settings'}
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Quick Token / Currency Switcher */}
            {activeTab === 'wager' ? (
              <div className="flex items-center gap-1 bg-[#070b14] p-1 rounded-xl border border-[#1e293b] overflow-x-auto no-scrollbar">
                {Array.from(new Set([...config.supportedTokens, ...(selectedTokenSymbol && !config.supportedTokens.includes(selectedTokenSymbol) ? [selectedTokenSymbol] : [])])).map(sym => (
                  <button
                    key={sym}
                    disabled={isSpinning || inFreeSpinsRound}
                    onClick={() => {
                      playSound('click');
                      setSelectedTokenSymbol(sym);
                      setBaseBetAmount(getSlotDefaultBet(sym));
                      if (isStdGameCurrency(sym)) {
                        savePreferredGameCurrency(sym as GameBetCurrency);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                      selectedTokenSymbol === sym
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sym === 'IDR' && <span>🇮🇩</span>}
                    <span>{sym}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-2.5 py-1 rounded-xl bg-[#131b2e] border border-amber-500/40 text-[10px] font-mono text-amber-300">
                {isId ? 'Sisa Gratis:' : 'Free Left:'} <b>{remainingFreeSpins}</b>
              </div>
            )}
          </div>

          {/* Center: Credit, Bet & Win Displays */}
          <div className="flex items-center gap-3 sm:gap-6 text-center font-mono">
            <div>
              <div className="flex items-center justify-center gap-1">
                <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                  {selectedTokenSymbol === 'DEMO'
                    ? isId
                      ? 'SALDO DEMO'
                      : 'DEMO BALANCE'
                    : isId
                    ? 'DOMPET MULTI-CHAIN'
                    : 'MULTI-CHAIN WALLET'}
                </span>
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block"
                  title={isId ? 'Saldo Dompet Multi-Jaringan' : 'Multi-Chain Wallet Balance'}
                />
                {selectedTokenSymbol !== 'DEMO' && (
                  <button
                    onClick={handleOpenDepositModal}
                    title={isId ? 'Isi Saldo QRIS / Deposit Dompet' : 'Deposit QRIS / Top Up'}
                    className="text-[8px] bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 px-1.5 py-0.5 rounded border border-emerald-500/40 cursor-pointer font-bold tracking-wider"
                  >
                    +DEPOSIT
                  </button>
                )}
              </div>
              <span className="text-xs font-black text-white">
                {formatMoney(currentTokenBalance)}
              </span>
            </div>

            <div>
              <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                {isId ? 'TARUHAN' : 'BET'}
              </span>
              <span className="text-xs font-black text-amber-300">
                {formatMoney(effectiveBetAmount)}
              </span>
            </div>

            <div>
              <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                {isId ? 'MENANG' : 'WIN'}
              </span>
              <span className="text-xs font-black text-emerald-400">
                {formatMoney(roundWinAmount)}
              </span>
            </div>
          </div>

          {/* Right: Bet (-) (+), Spin Button, and Dedicated AUTO ROLL Control */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {/* (-) Minus Bet */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => stepBet('down')}
              className="w-8 h-8 rounded-full bg-[#131b2e] hover:bg-[#1e293b] border border-[#243048] flex items-center justify-center text-slate-300 active:scale-95 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            {/* Circular Spin Button / AUTO ROLL HUD */}
            <div className="flex flex-col items-center">
              {isAutoSpinning ? (
                /* Active Auto-Roll Button with Stop Button */
                <button
                  onClick={handleStopAutoRoll}
                  className="w-14 h-14 rounded-full border-2 border-red-400 bg-gradient-to-b from-red-600 via-rose-700 to-red-900 text-white shadow-2xl flex flex-col items-center justify-center transition-all hover:scale-105 active:scale-95 animate-pulse cursor-pointer group"
                  title={isId ? 'Hentikan Auto Roll' : 'Stop Auto Roll'}
                >
                  <span className="text-[10px] font-black leading-none uppercase">STOP</span>
                  <span className="text-[11px] font-black font-mono mt-0.5">{autoSpinsLeft}</span>
                </button>
              ) : inFreeSpinsRound ? (
                /* Active Free Spins Auto-Spin Pulse Button */
                <div className="w-14 h-14 rounded-full border-2 border-amber-300 bg-gradient-to-b from-yellow-500 via-amber-600 to-yellow-700 text-black shadow-2xl flex flex-col items-center justify-center animate-gold-pulse">
                  <span className="text-[9px] font-black leading-none uppercase">FREE</span>
                  <span className="text-xs font-black font-mono">{freeSpinsRemaining}</span>
                </div>
              ) : (
                /* Standard Spin Button */
                <button
                  disabled={isSpinning || (activeTab === 'free' && remainingFreeSpins <= 0)}
                  onClick={() => executeSpinRound()}
                  className={`w-14 h-14 rounded-full border-2 border-amber-300 shadow-2xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                    isSpinning
                      ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      : activeTab === 'free' && remainingFreeSpins <= 0
                      ? 'bg-[#10172a] text-slate-500 border-slate-600 cursor-not-allowed'
                      : 'bg-gradient-to-b from-[#1b2640] via-[#0e172a] to-[#070b14] text-white hover:border-yellow-200 shadow-amber-500/40 group'
                  }`}
                >
                  <RotateCw
                    className={`w-6 h-6 text-white group-hover:text-amber-300 transition-transform ${
                      isSpinning ? 'animate-spin' : ''
                    }`}
                  />
                </button>
              )}

              {/* Autoplay / Auto Roll Settings Trigger */}
              {!inFreeSpinsRound && (
                <button
                  disabled={isSpinning}
                  onClick={() => setShowAutoplayModal(true)}
                  className="text-[9px] font-black font-mono tracking-wider text-amber-300 hover:text-white mt-0.5 uppercase cursor-pointer"
                >
                  {isAutoSpinning ? `AUTO (${autoSpinsLeft})` : 'AUTO ROLL'}
                </button>
              )}
            </div>

            {/* (+) Plus Bet */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => stepBet('up')}
              className="w-8 h-8 rounded-full bg-[#131b2e] hover:bg-[#1e293b] border border-[#243048] flex items-center justify-center text-slate-300 active:scale-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Drawer Tabs */}
        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 px-1 font-mono flex-wrap gap-2">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={() => setShowProvablyFair(!showProvablyFair)}
              className="hover:text-amber-300 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3 text-[#00f0ff]" />
              <span>SHA-256 FAIRNESS</span>
            </button>

            <button
              onClick={() => setShowHistory(!showHistory)}
              className="hover:text-amber-300 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <History className="w-3 h-3 text-purple-400" />
              <span>{isId ? 'RIWAYAT PUTARAN' : 'SPIN HISTORY'}</span>
            </button>

            <div className="flex items-center gap-1 text-rose-400">
              <Flame className="w-3 h-3" />
              <span>{config.burnPercent}% BURNED</span>
            </div>
          </div>

          <button
            onClick={handleExitClick}
            className="hover:text-red-300 text-rose-400 flex items-center gap-1 font-bold transition-colors cursor-pointer ml-auto"
            title={isId ? 'Keluar dari Game' : 'Exit Game'}
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400" />
            <span>{isId ? 'KELUAR GAME' : 'EXIT GAME'}</span>
          </button>
        </div>

        {/* Modal: Autoplay Settings (AUTO ROLL) */}
        {showAutoplayModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0e1526] border-2 border-amber-400/60 rounded-3xl p-5 space-y-4 shadow-2xl animate-fadeIn">
              <div className="flex items-center justify-between border-b border-[#243048] pb-2">
                <div className="flex items-center gap-1.5 text-amber-300">
                  <RotateCw className="w-4 h-4" />
                  <span className="text-xs font-black uppercase">
                    {isId ? 'PENGATURAN AUTO ROLL (MAIN OTOMATIS)' : 'AUTO ROLL SETTINGS'}
                  </span>
                </div>
                <button onClick={() => setShowAutoplayModal(false)} className="cursor-pointer">
                  <X className="w-4 h-4 text-slate-400 hover:text-white" />
                </button>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-slate-300 font-bold block">
                  {isId ? 'Pilih Jumlah Putaran Otomatis:' : 'Select Auto Spin Count:'}
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[10, 20, 30, 50, 70, 100, 500, 1000].map(count => (
                    <button
                      key={count}
                      onClick={() => {
                        playSound('click');
                        setAutoSpinsTotal(count);
                        setAutoSpinsLeft(count);
                        setShowAutoplayModal(false);
                        executeSpinRound();
                      }}
                      className="py-2.5 rounded-xl bg-[#131b2e] hover:bg-amber-500/20 hover:text-amber-300 hover:border-amber-400 border border-[#243048] text-xs font-black font-mono text-white transition-all cursor-pointer"
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              {/* Spin Speed Toggles */}
              <div className="space-y-2.5 pt-2 border-t border-[#243048]">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-200 font-bold block">
                      {isId ? 'Putaran Turbo (Turbo Spin)' : 'Turbo Spin'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {isId ? 'Putaran instan tanpa jeda animasi' : 'Instant spin without animation delay'}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isTurbo}
                    onChange={e => setIsTurbo(e.target.checked)}
                    className="accent-amber-400 w-4 h-4 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-200 font-bold block">
                      {isId ? 'Putaran Cepat (Quick Spin)' : 'Quick Spin'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {isId ? 'Mempercepat jatuh dan runtuhan simbol' : 'Speeds up symbol drops and cascades'}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isQuickSpin}
                    onChange={e => setIsQuickSpin(e.target.checked)}
                    className="accent-amber-400 w-4 h-4 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Free Spins Intro Splash (15 FREE SPINS WON!) */}
        {showFreeSpinsIntro && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-gradient-to-b from-[#182542] via-[#0f172a] to-[#080d1a] border-2 border-yellow-400 rounded-3xl p-6 text-center space-y-4 shadow-[0_0_50px_rgba(250,204,21,0.6)] animate-bounce">
              <span className="text-5xl block animate-pulse">⚡</span>
              <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-400 uppercase tracking-widest">
                15 FREE SPINS!
              </h2>
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-slate-200 space-y-1">
                <p className="font-bold text-amber-300">
                  {isId
                    ? '4+ SCATTER ZEUS MENDARAT! ⚡'
                    : '4+ ZEUS SCATTERS LANDED! ⚡'}
                </p>
                <p className="text-[11px] text-slate-300">
                  {isId
                    ? '15 Putaran Gratis akan otomatis berputar dengan Pengali Akumulatif permanen!'
                    : '15 Free Spins will auto-spin automatically with persistent global multipliers!'}
                </p>
              </div>

              <button
                onClick={startFreeSpinsAutoPlay}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-lg shadow-amber-500/40 cursor-pointer animate-pulse"
              >
                {isId ? 'MULAI AUTO SPIN SEKARANG' : 'START AUTO SPIN NOW'}
              </button>
            </div>
          </div>
        )}

        {/* Modal: Free Spins Summary (End of Round) */}
        {showFreeSpinsSummary && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-gradient-to-b from-[#182542] via-[#0f172a] to-[#080d1a] border-2 border-amber-400 rounded-3xl p-6 text-center space-y-4 shadow-[0_0_40px_rgba(234,179,8,0.5)] animate-fadeIn">
              <span className="text-5xl block">🏆</span>
              <h3 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-400 uppercase">
                {isId ? 'TOTAL KEMENANGAN FREE SPINS' : 'FREE SPINS TOTAL WIN'}
              </h3>
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                <div className="text-2xl font-black font-mono text-emerald-400">
                  {formatMoney(finalBonusWinRecorded)}
                </div>
                <div className="text-xs font-mono text-amber-300 font-bold">
                  ⚡ {isId ? 'PENGALI AKHIR' : 'FINAL MULTIPLIER'}: {totalMultiplier}x
                </div>
              </div>
              <button
                onClick={() => {
                  playSound('click');
                  setShowFreeSpinsSummary(false);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-md cursor-pointer"
              >
                {isId ? 'KEMBALI KE PERMAINAN' : 'COLLECT & CONTINUE'}
              </button>
            </div>
          </div>
        )}

        {/* Modal: Buy Free Spins Confirmation */}
        {showBuyConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0e1526] border-2 border-amber-400 rounded-3xl p-5 text-center space-y-4 shadow-2xl animate-fadeIn">
              <span className="text-4xl">⚡</span>
              <div>
                <h3 className="text-lg font-black text-white uppercase tracking-wide">
                  {isId ? 'BELI PUTARAN GRATIS' : 'BUY FREE SPINS'}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {isId
                    ? `Beli 15 Putaran Gratis seharga ${formatMoney(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100))}?`
                    : `Buy 15 Free Spins for ${formatMoney(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100))}?`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => setShowBuyConfirmModal(false)}
                  className="py-2.5 rounded-xl bg-[#1a233a] text-slate-300 font-bold text-xs hover:bg-[#222e4d] cursor-pointer"
                >
                  {isId ? 'BATAL' : 'CANCEL'}
                </button>
                <button
                  onClick={() => {
                    setShowBuyConfirmModal(false);
                    executeSpinRound({ isBonusBuy: true });
                  }}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-lg cursor-pointer"
                >
                  {isId ? 'BELI SEKARANG' : 'BUY NOW'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Paytable */}
        {showPaytableModal && (
          <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-[#0e1526] border-2 border-amber-400 rounded-3xl p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#243048] pb-2">
                <span className="text-sm font-black text-amber-300 uppercase">
                  {isId
                    ? `TABEL PEMBAYARAN GATES OF ROCKY 3D (${paytablePage}/2)`
                    : `GATES OF ROCKY 3D PAYTABLE (${paytablePage}/2)`}
                </span>
                <button onClick={() => setShowPaytableModal(false)} className="cursor-pointer">
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {paytablePage === 1 ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">
                    {isId
                      ? 'Simbol karakter 3D Rocky & Paw Patrol membayar di mana saja pada grid (Pay Anywhere). Total 8+ simbol di layar memicu kemenangan dan runtuhan tumble.'
                      : 'Real 3D Rocky & Paw Patrol symbols pay anywhere on the screen (Pay Anywhere 6x5). 8+ matching symbols trigger win and tumbling tumbles.'}
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    {ROCKY_SLOT_SYMBOLS.map(sym => (
                      <div
                        key={sym.id}
                        className="p-2 rounded-xl bg-[#131b2e] border border-[#243048] flex items-center gap-2"
                      >
                        <div className="w-10 h-10 shrink-0">
                          <RockySlotIcon id={sym.id} className="w-full h-full" />
                        </div>
                        <div className="text-[10px] font-mono">
                          <div className="font-bold text-white truncate">{sym.name}</div>
                          <div className="text-amber-400">12+: {sym.pay12}x</div>
                          <div className="text-slate-400">8-9: {sym.pay8}x</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-slate-300">
                  <div className="p-3 rounded-2xl bg-[#131b2e] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">
                      {isId ? 'FITUR TUMBLE (RUNTUHAN)' : 'TUMBLE FEATURE'}
                    </span>
                    <p className="text-[11px] leading-relaxed">
                      {isId
                        ? 'Setelah setiap putaran, kombinasi kemenangan dibayarkan dan semua simbol kemenangan menghilang. Simbol di atasnya akan runtuh dan simbol baru berjatuhan dari atas.'
                        : 'After every spin, winning combinations are paid and all winning symbols disappear. Remaining symbols fall to the bottom and new symbols cascade from above.'}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#131b2e] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">
                      {isId ? 'SIMBOL PENGALI (BOLA PETIR ZEUS)' : 'MULTIPLIER SYMBOLS (ZEUS ORBS)'}
                    </span>
                    <p className="text-[11px] leading-relaxed">
                      {isId
                        ? 'Dewa Zeus dapat melontarkan bola perkalian bersayap dengan nilai 2x, 5x, 10x, 25x, 50x, 100x, 250x, 500x, hingga 10.000x Maxwin!'
                        : 'Zeus can strike winged multiplier orbs valued at 2x, 5x, 10x, 25x, 50x, 100x, 250x, 500x, up to 10,000x Max Win!'}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#131b2e] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">
                      {isId ? '15 PUTARAN GRATIS OTOMATIS' : '15 AUTO FREE SPINS'}
                    </span>
                    <p className="text-[11px] leading-relaxed">
                      {isId
                        ? '4 atau lebih Scatter Rocky memicu 15 Putaran Gratis otomatis. Setiap kali bola perkalian mendarat pada kemenangan, nilainya ditambahkan ke Pengali Total permanen! 3+ Scatter tambahan saat free spin menambah +5 putaran!'
                        : '4 or more Rocky Scatters trigger 15 Auto Free Spins. Whenever a multiplier orb lands on a win, its value is added to the persistent Total Multiplier! 3+ Scatters during free spins award +5 extra spins!'}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-950/60 via-yellow-950/40 to-amber-950/60 border border-amber-400/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-400 uppercase text-xs">
                        {isId ? '🏆 VISUAL BIG WIN & SENSASIONAL' : '🏆 BIG WIN & SENSATIONAL VISUALS'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black">
                        PRAGMATIC
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      {isId ? (
                        <>
                          Kemenangan beruntun memicu visual spektakuler: <b>BIG WIN</b> (15x+), <b>MEGA WIN</b> (35x+), <b>SUPER WIN</b> (80x+), dan <b>SENSASIONAL!</b> (150x+ ke atas) dengan hitungan koin emas bergulir dan efek koin hujan.
                        </>
                      ) : (
                        <>
                          Consecutive wins trigger spectacular visuals: <b>BIG WIN</b> (15x+), <b>MEGA WIN</b> (35x+), <b>SUPER WIN</b> (80x+), and <b>SENSATIONAL!</b> (150x+) with rolling gold counters and coin showers.
                        </>
                      )}
                    </p>
                    <button
                      onClick={() => {
                        setShowPaytableModal(false);
                        playSound('win');
                        setCelebrationData({
                          isOpen: true,
                          tier: 'SENSASIONAL',
                          payoutAmount: selectedTokenSymbol === 'IDR' ? 2500000 : 2580.0,
                          multiplier: 250
                        });
                      }}
                      className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black font-black text-[11px] uppercase tracking-wider hover:brightness-110 shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isId ? 'UJI COBA VISUAL SENSASIONAL (DEMO)' : 'PREVIEW SENSATIONAL VISUAL (DEMO)'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[#243048]">
                <button
                  disabled={paytablePage === 1}
                  onClick={() => setPaytablePage(1)}
                  className="px-3 py-1 rounded-xl bg-[#1a233a] text-xs font-bold disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-slate-400">
                  {isId ? `Halaman ${paytablePage} dari 2` : `Page ${paytablePage} of 2`}
                </span>
                <button
                  disabled={paytablePage === 2}
                  onClick={() => setPaytablePage(2)}
                  className="px-3 py-1 rounded-xl bg-[#1a233a] text-xs font-bold disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Settings */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0e1526] border-2 border-amber-400/50 rounded-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#243048] pb-2">
                <span className="text-xs font-black uppercase text-amber-300">
                  {isId ? 'PENGATURAN SISTEM' : 'SYSTEM SETTINGS'}
                </span>
                <button onClick={() => setShowSettingsModal(false)} className="cursor-pointer">
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">{isId ? 'Tema Game' : 'Game Theme'}</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setActiveTheme('olympus')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                        activeTheme === 'olympus'
                          ? 'bg-amber-400 text-black'
                          : 'bg-[#131b2e] text-slate-400'
                      }`}
                    >
                      Gates of Rocky
                    </button>
                    <button
                      onClick={() => setActiveTheme('pawpatrol')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                        activeTheme === 'pawpatrol'
                          ? 'bg-amber-400 text-black'
                          : 'bg-[#131b2e] text-slate-400'
                      }`}
                    >
                      Paw Patrol
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">{isId ? 'Efek Suara Game' : 'Game Sound Effects'}</span>
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={e => setSoundEnabled(e.target.checked)}
                    className="accent-amber-400 w-4 h-4 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">{isId ? 'Putaran Cepat (Quick Spin)' : 'Quick Spin'}</span>
                  <input
                    type="checkbox"
                    checked={isQuickSpin}
                    onChange={e => setIsQuickSpin(e.target.checked)}
                    className="accent-amber-400 w-4 h-4 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">{isId ? 'Putaran Turbo (Turbo Spin)' : 'Turbo Spin'}</span>
                  <input
                    type="checkbox"
                    checked={isTurbo}
                    onChange={e => setIsTurbo(e.target.checked)}
                    className="accent-amber-400 w-4 h-4 cursor-pointer"
                  />
                </div>

                {/* Multi-Chain Real Balance Management */}
                <div className="pt-2 border-t border-[#243048] space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-200 font-bold block">
                          {isId ? `Saldo Dompet (${selectedTokenSymbol})` : `Wallet Balance (${selectedTokenSymbol})`}
                        </span>
                        <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-black border border-emerald-500/30">
                          MULTI-CHAIN
                        </span>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-mono font-bold block mt-0.5">
                        {formatMoney(currentTokenBalance, selectedTokenSymbol)} · Total ${walletPortfolio.totalUsd.toFixed(2)}
                      </span>
                    </div>
                    <button
                      onClick={handleOpenDepositModal}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-black font-black text-[10px] uppercase cursor-pointer hover:brightness-110 shadow flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isId ? 'Top-Up QRIS' : 'Deposit'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Drawer: Provably Fair */}
        {showProvablyFair && (
          <div className="p-3 bg-[#0d1424] rounded-2xl border border-cyan-500/30 text-[10px] font-mono text-slate-300 space-y-1.5 animate-fadeIn">
            <div className="flex items-center justify-between text-cyan-400 font-bold">
              <span>SHA-256 PROVABLY FAIR SYSTEM</span>
              <span className="text-emerald-400">VERIFIED</span>
            </div>
            <div>
              <span className="text-slate-500 block">Server Seed Hash (Public):</span>
              <span className="break-all select-all text-slate-300">{config.serverSeedHash}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Client Wallet Seed:</span>
              <span className="break-all select-all text-slate-300">{activeAccount?.address}</span>
            </div>
          </div>
        )}

        {/* Drawer: Spin History */}
        {showHistory && (
          <div className="p-3 bg-[#0d1424] rounded-2xl border border-purple-500/30 text-[10px] font-mono text-slate-300 space-y-2 animate-fadeIn max-h-48 overflow-y-auto">
            <div className="flex items-center justify-between text-purple-400 font-bold border-b border-[#243048] pb-1">
              <span>{isId ? 'RIWAYAT PUTARAN TERAKHIR' : 'RECENT SPIN HISTORY'}</span>
              <span>{historyList.length} {isId ? 'REKOR' : 'RECORDS'}</span>
            </div>
            {historyList.length === 0 ? (
              <div className="text-slate-500 text-center py-2">
                {isId ? 'Belum ada riwayat putaran' : 'No spin history yet'}
              </div>
            ) : (
              <div className="space-y-1.5">
                {historyList.slice(0, 20).map((h, idx) => (
                  <button
                    key={h.id || (h as any).spinId || idx}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setSelectedReceipt(h);
                    }}
                    className="w-full text-left flex items-center justify-between p-2 rounded-lg bg-[#131b2e] hover:bg-[#19243d] border border-transparent hover:border-purple-500/40 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          h.isWin
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-[#e9113c]/15 text-[#ff5c7c]'
                        }`}
                      >
                        {h.isWin ? `${Number(h.multiplier || 0).toFixed(2)}×` : '0.00×'}
                      </span>
                      <span className="text-slate-400 truncate">
                        {isId ? 'Taruhan' : 'Bet'}: {formatMoney(h.betAmount, h.tokenSymbol)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`font-bold ${h.isWin ? 'text-emerald-400' : 'text-slate-300'}`}>
                        {h.isWin ? `+${formatMoney(h.payoutAmount, h.tokenSymbol)}` : formatMoney(0, h.tokenSymbol)}
                      </span>
                      <ReceiptText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Modal: Exit Confirm */}
        {showExitConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0e1526] border-2 border-red-500/50 rounded-3xl p-5 text-center space-y-4 shadow-2xl animate-fadeIn">
              <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/40 text-red-400 mx-auto flex items-center justify-center text-2xl">
                ⚠️
              </div>
              <div>
                <h3 className="text-base font-black text-white uppercase tracking-wide">
                  {isId ? 'KONFIRMASI KELUAR GAME' : 'CONFIRM EXIT GAME'}
                </h3>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  {inFreeSpinsRound
                    ? isId
                      ? `Anda masih memiliki ${freeSpinsRemaining} putaran gratis aktif. Yakin ingin keluar sekarang?`
                      : `You still have ${freeSpinsRemaining} active free spins. Are you sure you want to exit now?`
                    : isAutoSpinning
                    ? isId
                      ? `Putaran otomatis masih tersisa ${autoSpinsLeft} putaran. Yakin ingin keluar sekarang?`
                      : `Auto-spins still has ${autoSpinsLeft} spins left. Are you sure you want to exit now?`
                    : isId
                    ? 'Apakah Anda yakin ingin keluar dari game Gates of Rocky?'
                    : 'Are you sure you want to exit Gates of Rocky?'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => setShowExitConfirmModal(false)}
                  className="py-2.5 rounded-xl bg-[#1a233a] text-slate-300 font-bold text-xs hover:bg-[#222e4d] cursor-pointer"
                >
                  {isId ? 'LANJUT MAIN' : 'CONTINUE'}
                </button>
                <button
                  onClick={confirmExitGame}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-lg shadow-red-500/30 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isId ? 'YA, KELUAR' : 'YES, EXIT'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: MAX WIN CELEBRATION (10,000x) */}
        {isMaxWinScreen && (
          <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-gradient-to-b from-amber-600 via-yellow-500 to-amber-700 p-1 rounded-3xl shadow-[0_0_50px_rgba(251,191,36,0.8)] animate-pulse">
              <div className="bg-[#0b0f19] rounded-[22px] p-6 text-center space-y-4">
                <span className="text-6xl animate-bounce block">🏆</span>
                <h2 className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-200 to-yellow-400 tracking-widest">
                  MAX WIN 10.000x!
                </h2>
                <div className="text-sm font-mono text-emerald-400 font-bold">
                  {isId ? 'TOTAL KEMENANGAN' : 'TOTAL WIN'}: {formatMoney(roundWinAmount)}
                </div>
                <p className="text-xs text-slate-300">
                  {isId
                    ? 'Luar biasa! Anda telah mencapai batas kemenangan maksimal 10.000x Gates of Rocky!'
                    : 'Incredible! You reached the 10,000x Maximum Win cap of Gates of Rocky!'}
                </p>
                <button
                  onClick={() => setIsMaxWinScreen(false)}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-widest hover:brightness-110 cursor-pointer"
                >
                  {isId ? 'KLAIM HADIAH SEKARANG' : 'CLAIM PRIZE NOW'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pragmatic Play Big Win / Mega Win / Super Win / SENSASIONAL Celebration */}
        <PragmaticWinCelebration
          isOpen={celebrationData.isOpen}
          tier={celebrationData.tier}
          payoutAmount={celebrationData.payoutAmount}
          multiplier={celebrationData.multiplier}
          tokenSymbol={selectedTokenSymbol}
          isId={isId}
          onClose={() => setCelebrationData(prev => ({ ...prev, isOpen: false }))}
        />

        <GameBetReceiptModal
          receipt={
            selectedReceipt
              ? {
                  id: selectedReceipt.id || `slot_${selectedReceipt.timestamp}`,
                  gameType: 'slot',
                  gameTitle: 'Slot 6×5',
                  playerName: activeAccount?.name || 'Player',
                  timestamp: selectedReceipt.timestamp,
                  betAmount: selectedReceipt.betAmount,
                  multiplier: selectedReceipt.isWin ? selectedReceipt.multiplier : 0,
                  payoutAmount: selectedReceipt.isWin ? selectedReceipt.payoutAmount : 0,
                  currency: selectedReceipt.tokenSymbol,
                  isWin: selectedReceipt.isWin,
                  subtitle: selectedReceipt.isFreeSpin
                    ? isId
                      ? 'Putaran Gratis (Free Spin)'
                      : 'Free Spin Round'
                    : isId
                    ? 'Putaran Reguler 6×5'
                    : 'Regular 6×5 Spin',
                  formatMoney
                }
              : null
          }
          isId={isId}
          onClose={() => setSelectedReceipt(null)}
        />
      </div>
    </div>
  );
};
