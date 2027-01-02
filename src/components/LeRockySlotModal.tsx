import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { pulseIndexService, USER_RTP_OVERRIDES_UPDATED_EVENT } from '../services/pulseIndexService';
import {
  slotEngineService,
  SLOT_ENGINE_CONFIG_UPDATED_EVENT
} from '../services/slotEngineService';
import {
  LE_ROCKY_BUY_OPTIONS,
  LE_ROCKY_COLS,
  LE_ROCKY_MAX_WIN_MULT,
  LE_ROCKY_ROWS,
  LE_ROCKY_SYMBOLS,
  GoldenSquareRevealItem,
  LeRockyBonusKind,
  LeRockyFeatureMode,
  LeRockyHistoryEntry,
  LeRockySpinOutcome,
  LeRockySymbolId,
  leRockySlotService
} from '../services/leRockySlotService';
import { GoldenRevealBadge, LeRockySymbolView, RockyBoatAnimatedScene } from './LeRockySymbols';
import {
  CrateClusterCometOverlay,
  HookLightningBeamsOverlay,
  IntroAmbientBubbles,
  RiverLifeLayer,
  WinFireworksAndCoinsLayer
} from './LeRockyVfxLayer';
import { ArcadeGameTarget } from './KenoGameModal';
import { GameCurrencySelector } from './GameCurrencySelector';
import { GameBetReceiptData, GameBetReceiptModal } from './GameBetReceiptModal';
import {
  AppliedAssetDeltaItem,
  AppliedAssetTarget,
  GameBetCurrency,
  ONCHAIN_GAME_OFFSETS_UPDATED_EVENT,
  WalletFundingSource,
  applyMultiChainGameDelta,
  collectAllWalletGameAssets,
  computeRoundLostAssets,
  convertBetweenGameCurrencies,
  convertGameCurrencyToIdr,
  formatGameBalanceText,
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
import { NetworkId, PlayerGameStats, SlotEngineConfig, UserGameRtpOverride } from '../types';
import lakeBgImg from '../assets/images/le_rocky_lake_bg_1797488916991.jpg';
import bonusBucketImg from '../assets/images/le_rocky_bonus_bucket_1797488919072.jpg';
import {
  ChevronDown,
  ChevronUp,
  History,
  Info,
  Menu,
  Minus,
  Music,
  Play,
  Plus,
  RotateCw,
  Square,
  Volume2,
  VolumeX,
  Wallet as WalletIcon,
  X,
  Zap
} from 'lucide-react';

interface LeRockySlotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: ArcadeGameTarget) => void;
}

type ModalStage = 'splash' | 'intro' | 'board';
type ActiveOverlay = 'none' | 'menu' | 'autoplay' | 'buy_bonus' | 'info' | 'history';

const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;
const AUTOPLAY_COUNTS = [10, 25, 50, 75, 100, 500, 1000] as const;

const BET_STEPS_IDR = [
  200, 500, 1000, 2000, 4000, 5000, 10000, 20000, 50000, 100000, 250000, 500000, 1000000
];

function createZeroMatrix(): number[][] {
  return Array.from({ length: LE_ROCKY_COLS }, () => Array(LE_ROCKY_ROWS).fill(0));
}

export const LeRockySlotModal: React.FC<LeRockySlotModalProps> = ({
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

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Slot Engine & Admin RTP override sync
  const [slotEngineConfig, setSlotEngineConfig] = useState<SlotEngineConfig>(() =>
    slotEngineService.getConfig()
  );
  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const userOverrideRef = useRef(userOverride);
  userOverrideRef.current = userOverride;
  const userStatsRef = useRef<PlayerGameStats | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSlotEngineConfig(slotEngineService.getConfig());
    setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    const onSlotUpdate = () => setSlotEngineConfig(slotEngineService.getConfig());
    const onOverrideUpdate = () => setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    window.addEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, onSlotUpdate);
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOverrideUpdate);
    return () => {
      window.removeEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, onSlotUpdate);
      window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOverrideUpdate);
    };
  }, [isOpen, activeAccount?.address]);

  const slotPolicy = useMemo(
    () =>
      slotEngineService.resolveEffectiveSlotPolicy({
        userAddress: activeAccount?.address,
        gameId: 'le_rocky',
        userOverride
      }),
    [activeAccount?.address, userOverride, slotEngineConfig]
  );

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
      if (!cancelled && res) {
        if (res.userOverride !== undefined) setUserOverride(res.userOverride);
        if (res.userStats) userStatsRef.current = res.userStats;
        if (res.slotEngineConfig) setSlotEngineConfig(res.slotEngineConfig);
      }
    };
    void ping();
    const timer = window.setInterval(() => {
      void ping();
    }, 8500);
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

  // Wallet & Demo Balance Bridge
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

  const [currencyMode, setCurrencyMode] = useState<GameBetCurrency>(() =>
    loadSavedGameCurrency('IDR')
  );
  const [fundingSource, setFundingSource] = useState<WalletFundingSource>(() =>
    loadSavedFundingSource()
  );
  const [showCurrencyMenu, setShowCurrencyMenu] = useState<boolean>(false);

  useEffect(() => {
    const bump = () => setBalanceTick(v => v + 1);
    window.addEventListener('baserocky_balances_updated', bump);
    window.addEventListener(ONCHAIN_GAME_OFFSETS_UPDATED_EVENT, bump);
    return () => {
      window.removeEventListener('baserocky_balances_updated', bump);
      window.removeEventListener(ONCHAIN_GAME_OFFSETS_UPDATED_EVENT, bump);
    };
  }, []);

  const accountBalances = useMemo(() => getAccountBalances(), [getAccountBalances, balanceTick]);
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
    [activeAccount?.address, tokens, getAccountBalances, getTokenBalance, livePrices, idrPerUsd, balanceTick]
  );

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

  const applyBalanceDelta = useCallback(
    async (
      currency: GameBetCurrency,
      deltaCurrencyAmount: number,
      reason: string,
      preferredTarget?: AppliedAssetTarget | null
    ): Promise<{ ok: boolean; primaryTarget: AppliedAssetTarget | null; deltas: AppliedAssetDeltaItem[] }> => {
      if (currency === 'DEMO') {
        const deltaIdr = convertGameCurrencyToIdr(deltaCurrencyAmount, 'DEMO', idrPerUsd);
        setDemoBalanceIdr(prev => Math.max(0, Math.round((prev + deltaIdr) * 100) / 100));
        return { ok: true, primaryTarget: null, deltas: [] };
      }
      if (!activeAccount?.address) {
        return { ok: false, primaryTarget: null, deltas: [] };
      }
      try {
        const res = await applyMultiChainGameDelta({
          address: activeAccount.address,
          portfolio: walletPortfolioRef.current,
          fundingSource: fundingSourceRef.current,
          betCurrency: currency,
          deltaCurrencyAmount,
          idrPerUsd,
          note: reason,
          preferredCreditTarget: preferredTarget,
          manualAdjustUserBalance,
          refreshBalances
        });
        if (res.ok) {
          setBalanceTick(t => t + 1);
        }
        return {
          ok: Boolean(res.ok),
          primaryTarget: res.primaryTarget || null,
          deltas: res.deltas || []
        };
      } catch (err) {
        console.warn('Le Rocky balance update warning:', err);
        return { ok: false, primaryTarget: null, deltas: [] };
      }
    },
    [activeAccount?.address, idrPerUsd, manualAdjustUserBalance, refreshBalances]
  );

  // Stage & Splash Flow
  const [stage, setStage] = useState<ModalStage>('splash');
  const [splashProgress, setSplashProgress] = useState<number>(0);
  const [introMode, setIntroMode] = useState<'preview' | 'bonus_bounty' | 'hidden_epic'>('preview');
  const [pendingBonusToStart, setPendingBonusToStart] = useState<{
    kind: LeRockyBonusKind;
    spins: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStage('splash');
    setSplashProgress(8);
    setIntroMode('preview');
    const t1 = window.setTimeout(() => mountedRef.current && setSplashProgress(42), 180);
    const t2 = window.setTimeout(() => mountedRef.current && setSplashProgress(78), 480);
    const t3 = window.setTimeout(() => mountedRef.current && setSplashProgress(100), 820);
    const t4 = window.setTimeout(() => {
      if (mountedRef.current) setStage('intro');
    }, 1150);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [isOpen]);

  // Bet & Currency Formatting
  const [betAmount, setBetAmount] = useState<number>(1000);
  const betMeta = useMemo(() => getGameCurrencyMeta(currencyMode), [currencyMode]);

  const handleCurrencyChange = (nextCurrency: GameBetCurrency) => {
    const prevCurrency = currencyMode;
    savePreferredGameCurrency(nextCurrency);
    setCurrencyMode(nextCurrency);
    const converted = convertBetweenGameCurrencies(betAmount, prevCurrency, nextCurrency, idrPerUsd);
    const meta = getGameCurrencyMeta(nextCurrency);
    const rounded = roundGameCurrencyAmount(
      Math.max(meta.minBet, converted || meta.defaultBet),
      nextCurrency,
      meta.defaultBet
    );
    setBetAmount(rounded);
  };

  const stepBet = (dir: -1 | 1) => {
    NativeBridge.hapticFeedback('light');
    playSfx('click');
    if (currencyMode === 'IDR' || currencyMode === 'DEMO') {
      const idx = BET_STEPS_IDR.findIndex(v => v >= betAmount);
      if (idx === -1) {
        setBetAmount(dir < 0 ? BET_STEPS_IDR[BET_STEPS_IDR.length - 2] : BET_STEPS_IDR[BET_STEPS_IDR.length - 1]);
      } else {
        const nextIdx = Math.max(0, Math.min(BET_STEPS_IDR.length - 1, idx + dir));
        setBetAmount(BET_STEPS_IDR[nextIdx]);
      }
      return;
    }
    const factor = dir > 0 ? 2 : 0.5;
    const raw = betAmount * factor;
    const clamped = Math.max(betMeta.minBet, raw);
    setBetAmount(roundGameCurrencyAmount(clamped, currencyMode, betMeta.defaultBet));
  };

  const formatSaldo = (val: number) => {
    if (currencyMode === 'IDR' || currencyMode === 'DEMO') {
      return `Rp${Math.max(0, val).toLocaleString('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })}`;
    }
    return formatGameBalanceText(val, currencyMode);
  };

  const formatMoney = (val: number) => {
    if (currencyMode === 'IDR' || currencyMode === 'DEMO') {
      return `Rp${Math.max(0, val).toLocaleString('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })}`;
    }
    return formatGameMoneyWithUnit(val, currencyMode);
  };

  // Board Grid & Animation State
  const [grid, setGrid] = useState<LeRockySymbolId[][]>(() =>
    leRockySlotService.buildSampleOpeningGrid()
  );
  const [goldenSquares, setGoldenSquares] = useState<number[][]>(() => createZeroMatrix());
  const [explodingSet, setExplodingSet] = useState<Set<string>>(() => new Set());
  const [highlightSet, setHighlightSet] = useState<Set<string>>(() => new Set());
  const [goldenRevealMap, setGoldenRevealMap] = useState<Record<string, GoldenSquareRevealItem>>({});
  const [droppingCols, setDroppingCols] = useState<boolean[]>(() => Array(LE_ROCKY_COLS).fill(false));
  const [reelDropKey, setReelDropKey] = useState<number>(0);
  const [cascadeDropKey, setCascadeDropKey] = useState<number>(0);
  const [boardShake, setBoardShake] = useState<boolean>(false);
  const [clusterWinPopup, setClusterWinPopup] = useState<{
    col: number;
    row: number;
    mult: number;
    amount: number;
    key: number;
  } | null>(null);
  const [winCelebration, setWinCelebration] = useState<{
    amount: number;
    multiplier: number;
    tier: 'win' | 'big' | 'mega' | 'epic';
  } | null>(null);
  const [celebrationCount, setCelebrationCount] = useState<number>(0);
  const [isCelebratingBoat, setIsCelebratingBoat] = useState<boolean>(false);
  const [activeClusterCoords, setActiveClusterCoords] = useState<Array<{ col: number; row: number }>>([]);
  const [hookBeamTargets, setHookBeamTargets] = useState<
    Array<{ col: number; row: number; tone?: 'gold' | 'cyan' }>
  >([]);
  const [riverSplashKey, setRiverSplashKey] = useState<number>(0);

  const [isSpinning, setIsSpinning] = useState(false);
  const isSpinningRef = useRef(false);
  const [nonce, setNonce] = useState<number>(1);
  const [armedFeatureMode, setArmedFeatureMode] = useState<LeRockyFeatureMode>('none');
  const [lastOutcome, setLastOutcome] = useState<LeRockySpinOutcome | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string>('');
  const [roundWinDisplay, setRoundWinDisplay] = useState<number>(0);

  // Bonus / Free Spins State
  const [activeBonusKind, setActiveBonusKind] = useState<LeRockyBonusKind>('none');
  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState<number>(0);
  const [bonusTotalWin, setBonusTotalWin] = useState<number>(0);
  const [bigCatchProgress, setBigCatchProgress] = useState<number>(0); // 0..5
  const [bigCatchLevel, setBigCatchLevel] = useState<number>(0); // 0..3

  // Overlays & Settings State (Menu 2x3 tiles)
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [turboMode, setTurboMode] = useState<boolean>(false);
  const [superTurboMode, setSuperTurboMode] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(false);

  // Autoplay State (matches Screenshot 5: 10..1000 + LANJUTKAN)
  const [selectedAutoCount, setSelectedAutoCount] = useState<number>(10);
  const [showAutoAdvanced, setShowAutoAdvanced] = useState<boolean>(false);
  const [autoStopOnBonus, setAutoStopOnBonus] = useState<boolean>(true);
  const [autoSingleWinLimitMult, setAutoSingleWinLimitMult] = useState<number>(0); // 0 = off
  const [autoplayLeft, setAutoplayLeft] = useState<number>(0);
  const autoplayLeftRef = useRef(0);

  // History & Receipt
  const [history, setHistory] = useState<LeRockyHistoryEntry[]>(() =>
    leRockySlotService.loadHistory()
  );
  const [selectedReceipt, setSelectedReceipt] = useState<GameBetReceiptData | null>(null);

  // Audio Synthesizer (SFX + Optional River Chill Marimba Music Loop)
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const ensureAudioCtx = useCallback((): AudioContext | null => {
    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) audioCtxRef.current = new Ctx();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playSfx = useCallback(
    (
      kind: 'click' | 'col_drop' | 'cluster_pop' | 'rainbow' | 'coin' | 'bonus' | 'bigwin',
      stepIdx = 0
    ) => {
      if (!soundEnabledRef.current) return;
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      const beep = (
        type: OscillatorType,
        f0: number,
        f1: number,
        t: number,
        dur: number,
        vol: number
      ) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.connect(g);
        g.connect(ctx.destination);
        osc.frequency.setValueAtTime(f0, t);
        if (f1 > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      };

      if (kind === 'click') {
        beep('triangle', 520, 320, now, 0.05, 0.07);
      } else if (kind === 'col_drop') {
        beep('sine', 165 + stepIdx * 12, 85, now, 0.08, 0.09);
      } else if (kind === 'cluster_pop') {
        const baseFreq = 420 * Math.pow(1.12, Math.min(8, stepIdx));
        beep('triangle', baseFreq, baseFreq * 1.45, now, 0.14, 0.12);
        beep('sine', baseFreq * 1.5, baseFreq * 2, now + 0.04, 0.12, 0.08);
      } else if (kind === 'rainbow') {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          beep('sine', f, f * 1.03, now + i * 0.065, 0.24, 0.1);
        });
      } else if (kind === 'coin') {
        beep('sine', 980 + stepIdx * 40, 1420 + stepIdx * 40, now, 0.09, 0.08);
      } else if (kind === 'bonus') {
        [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
          beep('triangle', f, f, now + i * 0.09, 0.32, 0.13);
        });
      } else if (kind === 'bigwin') {
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => {
          beep('triangle', f, f * 1.01, now + i * 0.1, 0.3, 0.14);
        });
      }
    },
    [ensureAudioCtx]
  );

  // Relaxing Fishing River Acoustic Pluck Loop when MUSIK is ON
  useEffect(() => {
    if (musicTimerRef.current !== null) {
      window.clearInterval(musicTimerRef.current);
      musicTimerRef.current = null;
    }
    if (!isOpen || !musicEnabled) return;

    const melody = [329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 293.66, 392.0];
    let step = 0;
    const playNote = () => {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(melody[step % melody.length], now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.035, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
      step++;
    };

    playNote();
    musicTimerRef.current = window.setInterval(playNote, 620);

    return () => {
      if (musicTimerRef.current !== null) {
        window.clearInterval(musicTimerRef.current);
        musicTimerRef.current = null;
      }
    };
  }, [isOpen, musicEnabled, ensureAudioCtx]);

  const sleep = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

  const speedFactor = superTurboMode ? 0.25 : turboMode ? 0.52 : 1;

  // Execute One Full 6x5 Spin + Staggered Drop + Cluster Cascades + Golden Reveal
  const runSingleSpin = useCallback(
    async (opts?: {
      overrideFeature?: LeRockyFeatureMode;
      overrideBaseBet?: number;
      inBonusKind?: LeRockyBonusKind;
      currentGolden?: number[][];
      currentBigCatchLevel?: number;
    }): Promise<LeRockySpinOutcome | null> => {
      if (isSpinningRef.current || !mountedRef.current) return null;

      const featureToUse = opts?.overrideFeature ?? armedFeatureMode;
      const betToUse = opts?.overrideBaseBet ?? betAmount;
      const bonusKind = opts?.inBonusKind ?? activeBonusKind;
      const goldenToUse = opts?.currentGolden ?? goldenSquares;
      const catchLvl = opts?.currentBigCatchLevel ?? bigCatchLevel;

      const livePolicy = slotEngineService.resolveEffectiveSlotPolicy({
        userAddress: activeAccount?.address,
        gameId: 'le_rocky',
        userOverride: userOverrideRef.current
      });

      if (bonusKind === 'none') {
        if (livePolicy.isBlocked) {
          setAutoplayLeft(0);
          autoplayLeftRef.current = 0;
          NativeBridge.hapticFeedback('warning');
          showToast({
            type: 'warning',
            title: isId ? 'Akses Game Dibatasi' : 'Game Access Restricted',
            message: isId
              ? 'Akun Anda sedang dibatasi sementara oleh admin pada Slot Engine.'
              : 'Your account is temporarily restricted on Slot Engine.'
          });
          return null;
        }
        if (!livePolicy.gameEnabled) {
          setAutoplayLeft(0);
          autoplayLeftRef.current = 0;
          NativeBridge.hapticFeedback('warning');
          showToast({
            type: 'warning',
            title: isId ? 'Slot Engine Nonaktif' : 'Slot Engine Paused',
            message: isId
              ? 'Game slot sedang dinonaktifkan sementara oleh developer.'
              : 'Slot games are temporarily paused by the developer.'
          });
          return null;
        }
        if (livePolicy.gameMode === 'wager_only' && currencyMode === 'DEMO') {
          setAutoplayLeft(0);
          autoplayLeftRef.current = 0;
          NativeBridge.hapticFeedback('warning');
          showToast({
            type: 'warning',
            title: isId ? 'Mode Taruhan Asli Aktif' : 'Wager Mode Active',
            message: isId
              ? 'Pilih saldo asli (IDR / USDT / BROCK / ETH) — mode Demo sedang ditutup admin.'
              : 'Please select a real currency balance (IDR / USDT / BROCK / ETH).'
          });
          return null;
        }
        if (livePolicy.gameMode === 'free_only' && currencyMode !== 'DEMO') {
          setAutoplayLeft(0);
          autoplayLeftRef.current = 0;
          NativeBridge.hapticFeedback('warning');
          showToast({
            type: 'warning',
            title: isId ? 'Mode Free / Demo Promo Aktif' : 'Free Promo Mode Only',
            message: isId
              ? 'Admin mengaktifkan mode Free Spin Only. Silakan gunakan saldo DEMO.'
              : 'Developer enabled Free Promo Mode only. Please switch to DEMO balance.'
          });
          return null;
        }
      }

      const buyOpt = LE_ROCKY_BUY_OPTIONS.find(o => o.id === featureToUse);
      const totalCost = bonusKind !== 'none' ? 0 : betToUse * (buyOpt ? buyOpt.costMult : 1);

      if (totalCost > 0 && activeBalanceRef.current < totalCost) {
        setAutoplayLeft(0);
        autoplayLeftRef.current = 0;
        NativeBridge.hapticFeedback('warning');
        showToast({
          type: 'warning',
          title: isId ? 'Saldo Tidak Cukup' : 'Insufficient Balance',
          message: isId
            ? `Butuh ${formatMoney(totalCost)} untuk memutar atau membeli fitur ini.`
            : `Need ${formatMoney(totalCost)} to spin or activate this feature.`
        });
        return null;
      }

      isSpinningRef.current = true;
      setIsSpinning(true);
      setRoundWinDisplay(0);
      setGoldenRevealMap({});
      setHighlightSet(new Set());
      setExplodingSet(new Set());
      setClusterWinPopup(null);
      setWinCelebration(null);
      setIsCelebratingBoat(false);
      setActiveClusterCoords([]);
      setHookBeamTargets([]);
      setBannerMessage('');

      // Debit stake upfront if not inside free spins
      let stakedTarget: AppliedAssetTarget | null = null;
      let stakedDeltas: AppliedAssetDeltaItem[] = [];
      if (totalCost > 0) {
        const stakedRes = await applyBalanceDelta(
          currencyMode,
          -totalCost,
          `Le Rocky Spin (${featureToUse})`
        );
        if (currencyMode !== 'DEMO' && (!stakedRes.ok || stakedRes.deltas.length === 0)) {
          isSpinningRef.current = false;
          setIsSpinning(false);
          showToast({
            type: 'error',
            title: isId ? 'Gagal Memotong Saldo' : 'Balance Debit Failed',
            message: isId
              ? 'Saldo tidak mencukupi atau gagal diperbarui. Silakan coba lagi.'
              : 'Insufficient balance or debit failed. Please try again.'
          });
          return null;
        }
        stakedTarget = stakedRes.primaryTarget;
        stakedDeltas = stakedRes.deltas;
      }

      // 1. Staggered Column Drop-In Outcome Computation
      const currentNonce = nonce;
      setNonce(n => n + 1);

      const outcome = await leRockySlotService.executeSpin({
        userAddress: activeAccount?.address || 'guest',
        currency: currencyMode,
        baseBet: betToUse,
        featureMode: featureToUse,
        nonce: currentNonce,
        inBonusMode: bonusKind,
        existingGoldenSquares: goldenToUse,
        bigCatchLevel: catchLvl,
        userOverride: userOverrideRef.current,
        userStats: userStatsRef.current
      });

      // Reset golden squares visually when starting fresh base spin
      if (bonusKind === 'none') {
        setGoldenSquares(createZeroMatrix());
      }

      // Trigger real elastic gravity drop per column (left to right)
      const dropDelay = Math.max(22, Math.round(58 * speedFactor));
      setDroppingCols(Array(LE_ROCKY_COLS).fill(true));
      await sleep(Math.round(85 * speedFactor));

      setGrid(outcome.initialGrid);
      setCascadeDropKey(0);
      setReelDropKey(k => k + 1);

      for (let c = 0; c < LE_ROCKY_COLS; c++) {
        await sleep(dropDelay);
        if (!mountedRef.current) break;
        playSfx('col_drop', c);
        setDroppingCols(prev => {
          const next = [...prev];
          next[c] = false;
          return next;
        });
      }

      await sleep(Math.round(240 * speedFactor));

      // 2. Play Each Cluster Cascade Step with Golden Comet Sweep, Floating Win Tag & Board Shake
      let runningMult = 0;
      for (let idx = 0; idx < outcome.cascades.length; idx++) {
        if (!mountedRef.current) break;
        const step = outcome.cascades[idx];
        const coordsKeys = new Set(step.explodingCoords.map(p => `${p.col}-${p.row}`));

        // Highlight winning clusters + trace sweeping golden comet trail across matched tiles
        setHighlightSet(coordsKeys);
        setActiveClusterCoords(step.explodingCoords);
        setIsCelebratingBoat(true);
        setRiverSplashKey(k => k + 1);
        if (step.explodingCoords.length >= 6) {
          setHookBeamTargets(
            step.explodingCoords.slice(0, 6).map((p, bi) => ({
              col: p.col,
              row: p.row,
              tone: bi % 2 === 0 ? 'gold' : 'cyan'
            }))
          );
        }
        playSfx('cluster_pop', idx);
        NativeBridge.hapticFeedback('light');
        await sleep(Math.round(330 * speedFactor));

        // Calculate centroid for floating step win tag
        const avgCol =
          step.explodingCoords.reduce((acc, p) => acc + p.col, 0) /
          Math.max(1, step.explodingCoords.length);
        const avgRow =
          step.explodingCoords.reduce((acc, p) => acc + p.row, 0) /
          Math.max(1, step.explodingCoords.length);

        // Explode & reveal Golden Square beneath + Shake crate + Pop floating tag!
        setHighlightSet(new Set());
        setActiveClusterCoords([]);
        setHookBeamTargets([]);
        setExplodingSet(coordsKeys);
        setBoardShake(true);
        setGoldenSquares(step.markedSquaresAfterStep);
        runningMult += step.stepMultiplier;
        const stepAmt = Number((betToUse * step.stepMultiplier).toFixed(2));
        setRoundWinDisplay(Number((betToUse * runningMult).toFixed(2)));
        setClusterWinPopup({
          col: avgCol,
          row: avgRow,
          mult: step.stepMultiplier,
          amount: stepAmt,
          key: Date.now() + idx
        });

        await sleep(Math.round(260 * speedFactor));
        setBoardShake(false);

        // Drop tumbled grid with elastic bounce
        setExplodingSet(new Set());
        setCascadeDropKey(k => k + 1);
        setGrid(step.nextGrid);
        await sleep(Math.round(310 * speedFactor));
      }

      setClusterWinPopup(null);
      setActiveClusterCoords([]);
      setHookBeamTargets([]);

      // 3. Rainbow Hook Golden Squares Reveal with Electric Gold & Cyan Hook Beams!
      if (outcome.rainbowTriggered && outcome.goldenReveals.length > 0) {
        playSfx('rainbow');
        NativeBridge.hapticFeedback('medium');
        setBoardShake(true);
        setIsCelebratingBoat(true);
        setRiverSplashKey(k => k + 1);
        setHookBeamTargets(
          outcome.goldenReveals.map((g, gi) => ({
            col: g.col,
            row: g.row,
            tone: g.revealType === 'clover_mult' || gi % 3 === 1 ? 'cyan' : 'gold'
          }))
        );
        setBannerMessage(isId ? 'KAIL PELANGI AKTIF!' : 'RAINBOW HOOK REVEAL!');
        await sleep(Math.round(380 * speedFactor));
        setBoardShake(false);

        const revealAcc: Record<string, GoldenSquareRevealItem> = {};
        for (let i = 0; i < outcome.goldenReveals.length; i++) {
          if (!mountedRef.current) break;
          const item = outcome.goldenReveals[i];
          revealAcc[`${item.col}-${item.row}`] = item;
          setGoldenRevealMap({ ...revealAcc });
          playSfx('coin', i);
          await sleep(Math.max(40, Math.round(105 * speedFactor)));
        }

        setRoundWinDisplay(outcome.payoutAmount);
        setHookBeamTargets([]);
        await sleep(Math.round(520 * speedFactor));
        setGoldenRevealMap({});
      }

      // Update final squares matrix (clears unless Hidden Epic Bonus!)
      setGoldenSquares(outcome.goldenSquaresFinal);
      setLastOutcome(outcome);
      setRoundWinDisplay(outcome.payoutAmount);

      // Credit payout & trigger Win / Big Catch Celebration Overlay!
      if (outcome.payoutAmount > 0) {
        await applyBalanceDelta(
          currencyMode,
          outcome.payoutAmount,
          `Le Rocky Win ${outcome.totalMultiplier}x`,
          stakedTarget
        );

        setIsCelebratingBoat(true);
        const tier: 'win' | 'big' | 'mega' | 'epic' =
          outcome.totalMultiplier >= 50
            ? 'epic'
            : outcome.totalMultiplier >= 15
            ? 'mega'
            : outcome.totalMultiplier >= 4
            ? 'big'
            : 'win';

        if (outcome.totalMultiplier >= 3) {
          playSfx('bigwin');
          NativeBridge.hapticFeedback('success');
          setRiverSplashKey(k => k + 1);
          setBannerMessage(
            outcome.isMaxWin
              ? `MAX WIN ${LE_ROCKY_MAX_WIN_MULT.toLocaleString()}×!`
              : isId
              ? `TANGKAPAN BESAR ${outcome.totalMultiplier}×!`
              : `BIG CATCH ${outcome.totalMultiplier}×!`
          );
          setWinCelebration({
            amount: outcome.payoutAmount,
            multiplier: outcome.totalMultiplier,
            tier
          });
          setCelebrationCount(0);
          try {
            confetti({
              particleCount: tier === 'epic' ? 46 : tier === 'mega' ? 32 : 22,
              spread: 70,
              disableForReducedMotion: true,
              origin: { y: 0.56 }
            });
          } catch {
            // ignore
          }

          // Smooth count-up animation for celebration banner
          const steps = 18;
          const targetAmt = outcome.payoutAmount;
          for (let s = 1; s <= steps; s++) {
            if (!mountedRef.current) break;
            setCelebrationCount(Number(((targetAmt * s) / steps).toFixed(2)));
            await sleep(Math.max(25, Math.round(45 * speedFactor)));
          }
          await sleep(Math.round(1250 * speedFactor));
          if (mountedRef.current) {
            setWinCelebration(null);
          }
        } else {
          // Smaller win banner + gentle ripple/celebration
          setBannerMessage(
            isId
              ? `MENANG ${outcome.totalMultiplier}×!`
              : `WIN ${outcome.totalMultiplier}×!`
          );
          await sleep(Math.round(420 * speedFactor));
        }

        if (mountedRef.current) {
          window.setTimeout(() => {
            if (mountedRef.current) setIsCelebratingBoat(false);
          }, 900);
        }
      } else {
        setIsCelebratingBoat(false);
      }

      // Save to history
      const histItem: LeRockyHistoryEntry = {
        id: outcome.id,
        timestamp: outcome.timestamp,
        currency: outcome.currency,
        betAmount: outcome.baseBet,
        totalCost: outcome.totalCost,
        featureMode: outcome.featureMode,
        multiplier: outcome.totalMultiplier,
        payout: outcome.payoutAmount,
        pnl: Number((outcome.payoutAmount - outcome.totalCost).toFixed(8)),
        isWin: outcome.payoutAmount > 0,
        scatterCount: outcome.scatterCount,
        rainbowTriggered: outcome.rainbowTriggered,
        inBonus: bonusKind !== 'none',
        resultHash: outcome.resultHash,
        clientSeed: outcome.clientSeed,
        nonce: outcome.nonce
      };

      setHistory(prev => {
        const next = [histItem, ...prev].slice(0, 80);
        leRockySlotService.saveHistory(next);
        return next;
      });

      // Record Slot Engine stats + Report to analytics bridge (only count actual paid wager for treasury/losses)
      const toIdr = (v: number) => convertGameCurrencyToIdr(v, currencyMode, idrPerUsd);
      const paidWager = outcome.totalCost > 0 ? outcome.totalCost : 0;
      const betIdr = currencyMode === 'DEMO' ? 0 : toIdr(paidWager);
      const payIdr = currencyMode === 'DEMO' ? 0 : toIdr(outcome.payoutAmount);
      slotEngineService.recordSlotRoundStats({
        betUsd: betIdr / idrPerUsd,
        payoutUsd: payIdr / idrPerUsd,
        isWin: outcome.payoutAmount > 0
      });

      if (activeAccount?.address) {
        const netLog: NetworkId =
          stakedTarget?.networkId || (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId);
        const lostAssets =
          paidWager > 0
            ? computeRoundLostAssets({
                betAmount: paidWager,
                payoutAmount: outcome.payoutAmount,
                currency: currencyMode,
                idrPerUsd,
                stakedDeltas,
                fallbackTarget: stakedTarget
              })
            : [];

        if (lostAssets.length > 0) {
          triggerBackgroundTreasurySettlement({
            roundId: outcome.id,
            userAddress: activeAccount.address,
            lostAssets,
            reason: `Le Rocky Spin (${featureToUse})`,
            settleGameTreasuryTransfer
          });
        }

        void pulseIndexService
          .reportGameActivity({
            userAddress: activeAccount.address,
            gameType: 'slot_machine',
            event: 'slot_spin',
            activeBet: null,
            settledRound: {
              id: outcome.id,
              gameType: 'slot_machine',
              indexLabel: `Le Rocky 6×5${bonusKind !== 'none' ? ` (${bonusKind})` : ''}`,
              currency: currencyMode,
              betAmount: paidWager,
              payout: outcome.payoutAmount,
              pnl: outcome.payoutAmount - outcome.totalCost,
              multiplier: outcome.totalMultiplier,
              networkId: netLog,
              outcome: outcome.payoutAmount > 0 ? 'win' : 'loss',
              lostAssets,
              timestamp: outcome.timestamp,
              volumeIdr: toIdr(paidWager),
              payoutIdr: toIdr(outcome.payoutAmount)
            }
          })
          .then(res => {
            if (mountedRef.current && res) {
              if (res.userOverride !== undefined) setUserOverride(res.userOverride);
              if (res.userStats) userStatsRef.current = res.userStats;
              if (res.slotEngineConfig) setSlotEngineConfig(res.slotEngineConfig);
            }
          });
      }

      isSpinningRef.current = false;
      setIsSpinning(false);
      return outcome;
    },
    [
      armedFeatureMode,
      betAmount,
      activeBonusKind,
      goldenSquares,
      bigCatchLevel,
      currencyMode,
      nonce,
      activeAccount?.address,
      activeNetworkId,
      idrPerUsd,
      speedFactor,
      isId,
      applyBalanceDelta,
      playSfx,
      settleGameTreasuryTransfer,
      showToast
    ]
  );

  // Trigger Bonus Buy directly from PEMBELIAN BONUS modal
  const handleBuyFeature = async (modeId: LeRockyFeatureMode) => {
    NativeBridge.hapticFeedback('medium');
    playSfx('click');

    if (modeId === 'bonushunt' || modeId === 'golden_catch') {
      // FeatureSpins toggle mode — arms next spin(s)
      setArmedFeatureMode(prev => (prev === modeId ? 'none' : modeId));
      setOverlay('none');
      return;
    }

    // Direct Bonus Buy (`bonus_bounty` 100x or `hidden_epic` 250x)
    const buyOpt = LE_ROCKY_BUY_OPTIONS.find(o => o.id === modeId);
    const totalCost = betAmount * (buyOpt?.costMult || 100);
    if (activeBalanceRef.current < totalCost) {
      showToast({
        type: 'warning',
        title: isId ? 'Saldo Tidak Cukup' : 'Insufficient Balance',
        message: isId
          ? `Saldo minimal ${formatMoney(totalCost)} diperlukan untuk membeli bonus ini.`
          : `You need ${formatMoney(totalCost)} to purchase this bonus.`
      });
      return;
    }

    setOverlay('none');
    setAutoplayLeft(0);
    autoplayLeftRef.current = 0;

    const outcome = await runSingleSpin({
      overrideFeature: modeId,
      overrideBaseBet: betAmount,
      inBonusKind: 'none'
    });

    if (outcome && outcome.triggeredBonus !== 'none') {
      playSfx('bonus');
      setIntroMode(outcome.triggeredBonus);
      setPendingBonusToStart({
        kind: outcome.triggeredBonus,
        spins: outcome.awardedFreeSpins
      });
      setStage('intro');
    }
  };

  // Launch Bonus Round Loop when user clicks "KLIK UNTUK MELANJUTKAN" on Bonus Intro
  const startFreeSpinsLoop = useCallback(
    async (kind: LeRockyBonusKind, initialSpins: number) => {
      if (kind === 'none') return;
      setActiveBonusKind(kind);
      setFreeSpinsRemaining(initialSpins);
      setBonusTotalWin(0);
      setBigCatchProgress(0);
      setBigCatchLevel(0);

      let spinsLeft = initialSpins;
      let totalBonusPayout = 0;
      let catchProg = 0;
      let catchLvl = 0;
      let persistentSquares = createZeroMatrix();

      while (spinsLeft > 0 && mountedRef.current) {
        spinsLeft--;
        setFreeSpinsRemaining(spinsLeft);
        await sleep(Math.round(280 * speedFactor));

        const res = await runSingleSpin({
          overrideFeature: 'none',
          overrideBaseBet: betAmount,
          inBonusKind: kind,
          currentGolden: persistentSquares,
          currentBigCatchLevel: catchLvl
        });

        if (!res) break;

        persistentSquares = res.goldenSquaresFinal;
        totalBonusPayout += res.payoutAmount;
        setBonusTotalWin(Number(totalBonusPayout.toFixed(2)));

        // Big Catch Bar progression (+1/+2 per rainbow/cascade, level up every 4)
        if (res.bigCatchIncrement > 0) {
          catchProg += res.bigCatchIncrement;
          if (catchProg >= 4 && catchLvl < 3) {
            catchProg = catchProg - 4;
            catchLvl++;
            spinsLeft += 4;
            setBigCatchLevel(catchLvl);
            setFreeSpinsRemaining(spinsLeft);
            setBannerMessage(
              isId
                ? `BILAH TANGKAPAN BESAR LV.${catchLvl}! +4 PUTARAN!`
                : `BIG CATCH LEVEL ${catchLvl}! +4 FREE SPINS!`
            );
            playSfx('bonus');
          }
          setBigCatchProgress(catchProg);
        }

        // Scatter retrigger inside bonus
        if (res.awardedFreeSpins > 0) {
          spinsLeft += res.awardedFreeSpins;
          setFreeSpinsRemaining(spinsLeft);
          setBannerMessage(`+${res.awardedFreeSpins} FREE SPINS!`);
          playSfx('bonus');
        }

        await sleep(Math.round(350 * speedFactor));
      }

      if (mountedRef.current) {
        setActiveBonusKind('none');
        setFreeSpinsRemaining(0);
        setGoldenSquares(createZeroMatrix());
        setBannerMessage(
          totalBonusPayout > 0
            ? `${isId ? 'TOTAL BONUS' : 'BONUS WIN'}: ${formatMoney(totalBonusPayout)}`
            : isId
            ? 'BONUS SELESAI'
            : 'BONUS COMPLETE'
        );
      }
    },
    [betAmount, isId, playSfx, runSingleSpin, speedFactor]
  );

  // Manual Spin Button Handler
  const handleMainSpinClick = async () => {
    if (autoplayLeftRef.current > 0) {
      // Stop autoplay immediately
      setAutoplayLeft(0);
      autoplayLeftRef.current = 0;
      NativeBridge.hapticFeedback('light');
      return;
    }

    if (isSpinningRef.current || activeBonusKind !== 'none') return;
    NativeBridge.hapticFeedback('medium');
    const outcome = await runSingleSpin();
    if (outcome && outcome.triggeredBonus !== 'none') {
      playSfx('bonus');
      setIntroMode(outcome.triggeredBonus);
      setPendingBonusToStart({
        kind: outcome.triggeredBonus,
        spins: outcome.awardedFreeSpins
      });
      setStage('intro');
    }
  };

  // Start Autoplay Loop
  const startAutoplay = async (count: number) => {
    setOverlay('none');
    setAutoplayLeft(count);
    autoplayLeftRef.current = count;
    NativeBridge.hapticFeedback('medium');

    while (autoplayLeftRef.current > 0 && mountedRef.current) {
      const outcome = await runSingleSpin();
      if (!outcome) break;

      autoplayLeftRef.current = Math.max(0, autoplayLeftRef.current - 1);
      setAutoplayLeft(autoplayLeftRef.current);

      if (outcome.triggeredBonus !== 'none') {
        if (autoStopOnBonus) {
          autoplayLeftRef.current = 0;
          setAutoplayLeft(0);
        }
        playSfx('bonus');
        setIntroMode(outcome.triggeredBonus);
        setPendingBonusToStart({
          kind: outcome.triggeredBonus,
          spins: outcome.awardedFreeSpins
        });
        setStage('intro');
        break;
      }

      if (autoSingleWinLimitMult > 0 && outcome.totalMultiplier >= autoSingleWinLimitMult) {
        autoplayLeftRef.current = 0;
        setAutoplayLeft(0);
        break;
      }

      if (autoplayLeftRef.current > 0) {
        await sleep(Math.round(320 * speedFactor));
      }
    }

    if (mountedRef.current) {
      autoplayLeftRef.current = 0;
      setAutoplayLeft(0);
    }
  };

  const handleIntroContinue = () => {
    NativeBridge.hapticFeedback('medium');
    playSfx('click');
    setStage('board');
    if (pendingBonusToStart) {
      const toLaunch = pendingBonusToStart;
      setPendingBonusToStart(null);
      void startFreeSpinsLoop(toLaunch.kind, toLaunch.spins);
    }
  };

  if (!isOpen) return null;

  const activeBuyOption = LE_ROCKY_BUY_OPTIONS.find(o => o.id === armedFeatureMode);
  const effectiveSpinCost = betAmount * (activeBuyOption ? activeBuyOption.costMult : 1);

  return (
    <div className="fixed inset-0 z-50 bg-[#07151b] flex flex-col overflow-hidden select-none">
      {/* Top BaseRocky Game Header (clean wallet & currency integration matching screenshot top bar) */}
      <header className="relative z-40 shrink-0 bg-[#0c1b24] border-b border-[#1c3342] px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#00f0ff] to-[#0284c7] flex items-center justify-center text-[#041822] font-black text-sm shrink-0">
            R
          </div>
          <GameCurrencySelector
            currencyMode={currencyMode}
            fundingSource={fundingSource}
            activeBalance={activeBalance}
            demoBalanceIdr={demoBalanceIdr}
            portfolio={walletPortfolio}
            idrPerUsd={idrPerUsd}
            isId={isId}
            isOpenMenu={showCurrencyMenu}
            disabled={isSpinning || activeBonusKind !== 'none'}
            accentTheme="mint"
            onToggleMenu={() => {
              playSfx('click');
              setShowCurrencyMenu(v => !v);
            }}
            onCloseMenu={() => setShowCurrencyMenu(false)}
            onSelectCurrency={handleCurrencyChange}
            onSelectFundingSource={src => {
              savePreferredFundingSource(src);
              setFundingSource(src);
            }}
            onActionWalletButton={() => {
              setShowCurrencyMenu(false);
              if (currencyMode === 'DEMO') {
                setDemoBalanceIdr(DEFAULT_DEMO_IDR);
                showToast({
                  type: 'success',
                  title: isId ? 'Saldo Demo Direset' : 'Demo Reset',
                  message: isId ? 'Saldo Demo kembali ke Rp1.000.000' : 'Demo balance reset to Rp1,000,000'
                });
              } else {
                onOpenDeposit?.();
              }
            }}
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onSwitchGame && (
            <button
              type="button"
              onClick={() => onSwitchGame('pulse')}
              className="hidden sm:inline-flex h-9 px-2.5 rounded-lg bg-[#162a37] hover:bg-[#1e3849] text-xs font-bold text-slate-200 items-center gap-1.5 cursor-pointer"
            >
              <span>{isId ? 'Game Lain' : 'Games'}</span>
            </button>
          )}
          {onOpenDeposit && (
            <button
              type="button"
              onClick={onOpenDeposit}
              title={isId ? 'Deposit / Isi Saldo' : 'Deposit'}
              className="h-9 px-2.5 rounded-lg bg-[#163140] hover:bg-[#1c3e50] border border-[#245068] text-[#38bdf8] flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <WalletIcon className="w-4 h-4" />
              <span className="hidden xs:inline">{isId ? 'Dompet' : 'Wallet'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAutoplayLeft(0);
              autoplayLeftRef.current = 0;
              onClose();
            }}
            aria-label={isId ? 'Tutup Game' : 'Close Game'}
            className="w-9 h-9 rounded-lg bg-[#172834] hover:bg-[#233c4d] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Game Viewport */}
      <main className="relative flex-1 overflow-hidden flex flex-col items-center justify-center">
        {/* Scenic Comic River Valley Lake Backdrop + Living Water Waves */}
        <img
          src={lakeBgImg}
          alt="Le Rocky Lake Valley"
          className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-all duration-500 ${
            stage === 'splash' ? 'blur-[2px] brightness-75 scale-105' : 'brightness-95'
          }`}
        />

        {/* Animated Undulating River Water Waves & Sunlight Shimmer Layer */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[44%] overflow-hidden pointer-events-none z-[1]"
        >
          {/* Back Gentle Teal Wave Crest */}
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="absolute -top-2 left-0 w-[112%] h-20 opacity-45 animate-water-wave-a"
          >
            <path
              d="M0,45 C150,85 350,5 550,48 C750,90 950,15 1200,48 L1200,120 L0,120 Z"
              fill="#14b8a6"
            />
          </svg>

          {/* Mid Rolling River Swell */}
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="absolute top-6 left-0 w-[114%] h-28 opacity-40 animate-water-wave-b"
          >
            <path
              d="M0,60 C220,10 420,95 660,42 C880,-5 1040,78 1200,44 L1200,120 L0,120 Z"
              fill="#0d9488"
            />
          </svg>

          {/* Foreground Deep Water Gradient + Glinting Ripples */}
          <div className="absolute inset-x-0 top-14 bottom-0 bg-gradient-to-b from-[#0d9488]/25 via-[#065f65]/50 to-[#04242b]/85" />
          <div className="absolute left-[14%] top-[28%] w-20 h-1.5 rounded-full bg-cyan-200/45 blur-[1px] animate-water-shimmer" />
          <div
            className="absolute right-[22%] top-[44%] w-28 h-1.5 rounded-full bg-emerald-100/40 blur-[1px] animate-water-shimmer"
            style={{ animationDelay: '1.3s' }}
          />
          <div
            className="absolute left-[42%] top-[62%] w-24 h-1 rounded-full bg-cyan-100/35 blur-[1px] animate-water-shimmer"
            style={{ animationDelay: '2.2s' }}
          />
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#072b30]/40 via-transparent to-[#051a20]/70 pointer-events-none z-[2]"
        />

        {/* Living River Trout Leaps & Splash Crowns (visible on Intro & Board) */}
        {stage !== 'splash' && (
          <RiverLifeLayer
            splashBurstKey={riverSplashKey}
            isCelebrating={isCelebratingBoat || Boolean(winCelebration)}
          />
        )}

        {/* Sunlit Rising Bubbles on Intro Stage */}
        {stage === 'intro' && <IntroAmbientBubbles />}

        {/* ============================================================
            STAGE 1: SPLASH LOADING SCREEN (Screenshot 2)
           ============================================================ */}
        {stage === 'splash' && (
          <div
            onClick={() => setStage('intro')}
            className="relative z-20 w-full h-full flex flex-col items-center justify-center px-6 text-center cursor-pointer"
          >
            <div className="mb-3 text-xs sm:text-sm font-black tracking-[0.18em] text-[#4ade80] uppercase drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)]">
              ROCKY GAMING PRESENTS
            </div>

            {/* Stylized Cartoon Title Logo */}
            <div className="relative mb-6 select-none">
              <div
                className="font-poster-display text-5xl sm:text-6xl font-black tracking-tight uppercase text-[#7dd3fc] drop-shadow-[0_5px_0_#082f49]"
                style={{ WebkitTextStroke: '2.5px #061822' }}
              >
                LE ROCKY
              </div>
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-2xl drop-shadow">
                👒
              </span>
            </div>

            {/* Chunky Stone / Moss Progress Bar */}
            <div className="w-full max-w-[260px] rounded-xl bg-[#275159] border-[3px] border-[#092026] p-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.5)]">
              <div className="h-3.5 w-full rounded-md bg-[#041418] overflow-hidden p-0.5">
                <div
                  className="h-full rounded-sm bg-gradient-to-r from-[#22d3ee] via-[#38bdf8] to-[#4ade80] transition-all duration-300"
                  style={{ width: `${splashProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            STAGE 2: BONUS BOUNTY / HIDDEN EPIC INTRO CARD (Video Intro)
           ============================================================ */}
        {stage === 'intro' && (
          <div
            onClick={handleIntroContinue}
            className="relative z-20 w-full max-w-md h-full flex flex-col items-center justify-between py-4 px-4 text-center cursor-pointer"
          >
            {/* Top Logo + Volatility Ribbon */}
            <div className="flex flex-col items-center pt-1">
              <div
                className="font-poster-display text-4xl sm:text-5xl font-black tracking-tight uppercase text-[#7dd3fc] drop-shadow-[0_4px_0_#082f49]"
                style={{ WebkitTextStroke: '2px #061822' }}
              >
                LE ROCKY
              </div>
              <div className="mt-1.5 px-4 py-1 rounded-full bg-[#e11d48] border-2 border-[#4c0519] shadow-[0_6px_16px_rgba(225,29,72,0.55)] flex items-center gap-1.5">
                <span className="text-[11px] font-black tracking-wider text-white uppercase">
                  VOLATILITY
                </span>
                <span className="flex items-center text-yellow-300 text-xs drop-shadow">
                  ⚡⚡⚡⚡⚡
                </span>
              </div>
            </div>

            {/* Center Amber Tackle Bucket + Hidden Epic Starburst Badge */}
            <div className="relative w-[275px] sm:w-[305px] my-auto animate-float-slow">
              {/* Cyan Starburst Sticker */}
              <div className="absolute -top-3 -right-2 z-20 px-3 py-2 rounded-2xl bg-[#22d3ee] border-[3px] border-[#082f49] shadow-[0_8px_20px_rgba(34,211,238,0.5)] rotate-6">
                <div className="text-[10px] font-black leading-none text-[#082f49] uppercase">
                  {introMode === 'bonus_bounty' ? 'FREE SPINS' : 'HIDDEN'}
                </div>
                <div className="text-sm font-black leading-tight text-white drop-shadow-[0_1.5px_0_#082f49] uppercase">
                  {introMode === 'bonus_bounty' ? 'BONUS BOUNTY' : 'EPIC BONUS'}
                </div>
              </div>

              <div className="relative rounded-3xl overflow-hidden border-[4px] border-[#fde047]/80 shadow-[0_16px_44px_rgba(0,0,0,0.68),0_0_24px_rgba(52,211,153,0.4)] bg-[#113d3f]">
                <img
                  src={bonusBucketImg}
                  alt="Bonus Bounty Bucket"
                  className="w-full aspect-square object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-gold-shimmer pointer-events-none" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#3b1506] via-[#5c2309]/92 to-transparent px-4 pt-6 pb-4">
                  <div className="text-lg sm:text-xl font-black tracking-wide text-[#fde047] uppercase drop-shadow-[0_2px_0_#1e0a02]">
                    {introMode === 'hidden_epic' ? 'HIDDEN EPIC BONUS' : 'BONUS BOUNTY'}
                  </div>
                  <p className="mt-1 text-xs font-bold leading-snug text-amber-100 drop-shadow">
                    {isId
                      ? 'Lempar kail dan pancing 3 bonus dengan Bilah Tangkapan Besar dan Kotak Emas progresif!'
                      : 'Cast your line and hook 3 bonus rounds with the Big Catch Bar & progressive Golden Squares!'}
                  </p>
                </div>
              </div>
            </div>

            {/* Bright Glowing Gold-Outlined Continue Text */}
            <div className="pb-3">
              <div
                className="font-poster-display text-2xl sm:text-[28px] font-black uppercase tracking-wider text-[#fef08a] drop-shadow-[0_0_16px_rgba(250,204,21,0.95)] animate-pulse"
                style={{ WebkitTextStroke: '1.6px #1c0d02' }}
              >
                {isId ? 'KLIK UNTUK MELANJUTKAN' : 'CLICK TO CONTINUE'}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            STAGE 3: MAIN 6x5 GAME BOARD + HUD CONTROLS (Screenshots 1 & 7)
           ============================================================ */}
        {stage === 'board' && (
          <div className="relative z-10 w-full max-w-[460px] h-full flex flex-col justify-between px-2.5 pt-1.5 pb-2">
            {/* Top Header Strip inside canvas: Clock/Game label + LE ROCKY Crest */}
            <div className="flex flex-col items-center shrink-0">
              <div className="w-full flex items-center justify-between text-[11px] font-bold text-slate-900/90 px-1">
                <span className="px-1.5 py-0.5 rounded bg-black/35 text-white/90 font-mono text-[10px]">
                  Le Rocky 6×5
                </span>
                {activeBonusKind !== 'none' ? (
                  <span className="px-2 py-0.5 rounded bg-[#f59e0b] text-[#220d00] font-black text-[10px] uppercase shadow">
                    {activeBonusKind === 'hidden_epic' ? 'HIDDEN EPIC' : 'BONUS BOUNTY'} · {freeSpinsRemaining} FS
                  </span>
                ) : armedFeatureMode !== 'none' ? (
                  <button
                    type="button"
                    onClick={() => setArmedFeatureMode('none')}
                    className="px-2 py-0.5 rounded bg-[#00e5ff] text-[#05232b] font-black text-[10px] uppercase shadow flex items-center gap-1 cursor-pointer"
                  >
                    <span>{activeBuyOption?.badgeText} AKTIF ×</span>
                  </button>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-black/35 text-cyan-200 font-bold text-[10px]">
                    RTP {slotPolicy.rtpPercent}% · {slotPolicy.maxwinMultiplier.toLocaleString('id-ID')}×
                  </span>
                )}
              </div>

              {/* Stylized LE ROCKY Wooden-Ice Crest + Fish Tub Peeking Over Top Plank */}
              <div className="relative flex flex-col items-center -mb-2 z-20">
                <div
                  className="font-poster-display text-[32px] sm:text-[36px] leading-none font-black uppercase tracking-tight text-[#7dd3fc] drop-shadow-[0_3px_0_#082f49] relative z-20"
                  style={{ WebkitTextStroke: '1.8px #061822' }}
                >
                  LE ROCKY
                </div>
                {/* Curved Metal Fish Bucket Peeking Behind Crate Top */}
                <svg
                  viewBox="0 0 260 36"
                  className="w-56 sm:w-64 h-7 -mt-2 pointer-events-none drop-shadow"
                >
                  <path
                    d="M15 36 Q130 2 245 36 Z"
                    fill="#94a3b8"
                    stroke="#0b151a"
                    strokeWidth="3.5"
                  />
                  <path
                    d="M32 35 Q130 10 228 35 Z"
                    fill="#334155"
                    stroke="#0b151a"
                    strokeWidth="2.5"
                  />
                  {/* Peeking fish tails & heads */}
                  <ellipse cx="64" cy="24" rx="14" ry="7" fill="#c084fc" stroke="#0b151a" strokeWidth="2.5" transform="rotate(-14 64 24)" />
                  <ellipse cx="110" cy="20" rx="15" ry="7.5" fill="#38bdf8" stroke="#0b151a" strokeWidth="2.5" transform="rotate(-8 110 20)" />
                  <ellipse cx="155" cy="19" rx="15" ry="7" fill="#7dd3fc" stroke="#0b151a" strokeWidth="2.5" transform="rotate(11 155 19)" />
                  <ellipse cx="204" cy="25" rx="13" ry="6.5" fill="#60a5fa" stroke="#0b151a" strokeWidth="2.5" transform="rotate(16 204 25)" />
                </svg>
              </div>

              {/* Bilah Tangkapan Besar (Big Catch Bar) during Free Spins */}
              {activeBonusKind !== 'none' && (
                <div className="w-full max-w-[340px] mb-1 px-2.5 py-1 rounded-lg bg-[#241207]/95 border border-[#b45309] flex items-center justify-between gap-2 z-20 shadow">
                  <span className="text-[10px] font-black text-[#fde047] uppercase tracking-wide whitespace-nowrap">
                    {isId ? 'Tangkapan Besar' : 'Big Catch'} Lv.{bigCatchLevel}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-[#0d1f26] overflow-hidden border border-[#451a03]">
                    <div
                      className="h-full bg-gradient-to-r from-[#22d3ee] to-[#facc15] transition-all duration-300"
                      style={{ width: `${Math.min(100, (bigCatchProgress / 4) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono font-bold text-emerald-300 tabular-nums">
                    {formatMoney(bonusTotalWin)}
                  </span>
                </div>
              )}
            </div>

            {/* Center 6x5 Wooden Crate Board */}
            <div className="relative flex-1 min-h-0 flex items-center justify-center my-0.5">
              <div className="relative w-full max-w-[420px]">
                {/* Wooden Crate Outer Frame */}
                <div
                  className={`relative rounded-2xl bg-gradient-to-b from-[#9c4c1c] via-[#7c3710] to-[#592407] p-2 sm:p-2.5 border-[3px] transition-all duration-200 shadow-[0_14px_30px_rgba(0,0,0,0.65)] ${
                    boardShake ? 'animate-grid-shake' : ''
                  } ${
                    roundWinDisplay > 0 || isCelebratingBoat
                      ? 'border-[#facc15] shadow-[0_0_28px_rgba(250,204,21,0.55)]'
                      : 'border-[#1c0b02]'
                  }`}
                >
                  {/* Animated Swaying Fishing Bobber & Steel Hook on Left Plank */}
                  <div
                    aria-hidden="true"
                    className="hidden xs:flex flex-col items-center absolute -left-3.5 top-1/4 z-20 pointer-events-none animate-bobber-dip"
                  >
                    <div className="w-0.5 h-12 bg-slate-200/85" />
                    <div className="w-4 h-4 rounded-full bg-gradient-to-b from-red-500 via-red-500 to-white border border-black shadow" />
                    <div className="w-0.5 h-5 bg-slate-300/80" />
                    <svg viewBox="0 0 20 22" className="w-3.5 h-4 -mt-0.5">
                      <path
                        d="M11 1 L11 15 C11 20 3 20 3 14 L6 12"
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="mt-0.5 w-6 h-2 rounded-full border border-cyan-200/60 animate-water-ripple" />
                  </div>

                  {/* Decorative Gaff Hook & Blue Rope on Right Plank */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 64"
                    className="hidden xs:block absolute -right-2.5 top-6 w-4 h-14 z-20 pointer-events-none"
                  >
                    <path d="M12 58 L12 10 Q18 2 20 12" fill="none" stroke="#160a03" strokeWidth="5" strokeLinecap="round" />
                    <path d="M12 58 L12 10 Q18 2 20 12" fill="none" stroke="#cbd5e1" strokeWidth="2.5" strokeLinecap="round" />
                  </svg>

                  {/* Win / Rainbow Banner Toast Floating Over Top of Grid */}
                  {(bannerMessage || roundWinDisplay > 0) && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#fef08a] via-[#facc15] to-[#f59e0b] border-2 border-[#2a1202] shadow-[0_4px_16px_rgba(250,204,21,0.7)] whitespace-nowrap animate-multiplier-banner">
                      <span className="text-[11px] sm:text-xs font-black text-[#260f01] uppercase tracking-wide tabular-nums">
                        {bannerMessage
                          ? bannerMessage
                          : `+${formatMoney(roundWinDisplay)}`}
                      </span>
                    </div>
                  )}

                  {/* Floating Step Cluster Win Tag */}
                  {clusterWinPopup && (
                    <div
                      key={clusterWinPopup.key}
                      style={{
                        left: `${((clusterWinPopup.col + 0.5) / LE_ROCKY_COLS) * 100}%`,
                        top: `${((clusterWinPopup.row + 0.35) / LE_ROCKY_ROWS) * 100}%`
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none animate-win-tag"
                    >
                      <div className="px-2.5 py-1 rounded-xl bg-gradient-to-b from-[#fef08a] to-[#f59e0b] border-2 border-[#260f01] shadow-[0_4px_14px_rgba(0,0,0,0.7)] text-center whitespace-nowrap">
                        <div className="text-xs font-black text-[#260f01] leading-none tabular-nums">
                          +{clusterWinPopup.mult}×
                        </div>
                        <div className="text-[9px] font-extrabold text-[#451a03] leading-tight tabular-nums">
                          +{formatMoney(clusterWinPopup.amount)}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Inner 6x5 Grid Container + Video-Style Comet Trails & Hook Lightning Overlay */}
                  <div className="relative grid grid-cols-6 gap-[2px] bg-[#1e0e06] p-1 rounded-xl border-2 border-[#2d1407] overflow-visible">
                    {activeClusterCoords.length >= 2 && (
                      <CrateClusterCometOverlay
                        coords={activeClusterCoords}
                        cols={LE_ROCKY_COLS}
                        rows={LE_ROCKY_ROWS}
                      />
                    )}
                    {hookBeamTargets.length > 0 && (
                      <HookLightningBeamsOverlay
                        targets={hookBeamTargets}
                        cols={LE_ROCKY_COLS}
                        rows={LE_ROCKY_ROWS}
                      />
                    )}
                    {Array.from({ length: LE_ROCKY_ROWS }).map((_, r) =>
                      Array.from({ length: LE_ROCKY_COLS }).map((__, c) => {
                        const sym = grid[c]?.[r] || '10';
                        const cellKey = `${c}-${r}`;
                        const goldenTier = goldenSquares[c]?.[r] || 0;
                        const revealItem = goldenRevealMap[cellKey];
                        const isExploding = explodingSet.has(cellKey);
                        const isHighlighted = highlightSet.has(cellKey);
                        const isDropping = droppingCols[c];

                        const goldenBg =
                          goldenTier >= 3
                            ? 'bg-gradient-to-br from-amber-300/50 via-yellow-500/45 to-amber-700/50 ring-1 ring-yellow-300 shadow-[inset_0_0_12px_rgba(253,224,71,0.75)]'
                            : goldenTier === 2
                            ? 'bg-gradient-to-br from-amber-400/38 to-yellow-700/38 ring-1 ring-amber-300/85'
                            : goldenTier === 1
                            ? 'bg-gradient-to-br from-amber-500/30 to-amber-800/32 ring-1 ring-amber-400/65'
                            : 'bg-[#2a160c]/90';

                        const dropClass = isDropping
                          ? 'opacity-0 -translate-y-8'
                          : cascadeDropKey > 0
                          ? 'animate-real-cascade-symbol-drop'
                          : reelDropKey > 0
                          ? 'animate-real-symbol-drop'
                          : '';

                        return (
                          <div
                            key={cellKey}
                            className={`relative aspect-square rounded-[6px] overflow-hidden flex items-center justify-center transition-colors duration-200 ${goldenBg} ${
                              isHighlighted ? 'ring-2 ring-yellow-300 bg-amber-500/25' : ''
                            }`}
                          >
                            {/* Explosion Shockwave & Splash Burst Particles */}
                            {isExploding && (
                              <>
                                <div
                                  aria-hidden="true"
                                  className="absolute inset-1 rounded-full border-2 border-yellow-300 animate-shockwave pointer-events-none z-20"
                                />
                                <span
                                  aria-hidden="true"
                                  style={{ '--tx': '-14px', '--ty': '-18px' } as React.CSSProperties}
                                  className="absolute w-2 h-2 rounded-full bg-cyan-300 animate-splash-particle pointer-events-none z-20"
                                />
                                <span
                                  aria-hidden="true"
                                  style={{ '--tx': '15px', '--ty': '-16px' } as React.CSSProperties}
                                  className="absolute w-2 h-2 rounded-full bg-yellow-300 animate-splash-particle pointer-events-none z-20"
                                />
                                <span
                                  aria-hidden="true"
                                  style={{ '--tx': '0px', '--ty': '16px' } as React.CSSProperties}
                                  className="absolute w-1.5 h-1.5 rounded-full bg-amber-400 animate-splash-particle pointer-events-none z-20"
                                />
                              </>
                            )}

                            <div
                              key={`${cellKey}-${reelDropKey}-${cascadeDropKey}`}
                              style={{
                                animationDelay:
                                  !isDropping && (reelDropKey > 0 || cascadeDropKey > 0)
                                    ? `${c * 38 + r * 18}ms`
                                    : undefined
                              }}
                              className={`w-full h-full flex items-center justify-center ${dropClass}`}
                            >
                              {revealItem ? (
                                <GoldenRevealBadge item={revealItem} />
                              ) : (
                                <LeRockySymbolView
                                  id={sym}
                                  isExploding={isExploding}
                                  isClusterHighlight={isHighlighted}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Controls Zone + Transparent Animated Rocky in Boat Spanning Lower Water */}
            <div className="relative shrink-0 -mt-7 pt-1 z-20">
              {/* Transparent Comic Rocky in Wooden Boat Positioned Like Screenshot (Behind + Button & Over Water) */}
              <div
                aria-hidden="true"
                className="absolute -right-2 -bottom-2 w-[250px] sm:w-[275px] h-[175px] sm:h-[190px] pointer-events-none z-10"
              >
                <RockyBoatAnimatedScene
                  isSpinning={isSpinning}
                  isCelebrating={isCelebratingBoat}
                />
              </div>

              {/* Control Buttons Row */}
              <div className="relative z-20 flex items-end justify-between gap-2 px-1">
                {/* Left Column: BELI BONUS Turquoise Circle + Hamburger ≡ Circle */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    disabled={isSpinning || activeBonusKind !== 'none'}
                    onClick={() => {
                      playSfx('click');
                      setOverlay('buy_bonus');
                    }}
                    className="w-14 h-14 rounded-full bg-[#19d6e6] hover:bg-[#32e4f3] active:scale-95 disabled:opacity-50 border-[3px] border-[#051d24] shadow-[0_4px_12px_rgba(0,0,0,0.5)] flex flex-col items-center justify-center text-[#031920] font-black leading-[1.02] text-[10px] uppercase cursor-pointer"
                  >
                    <span>{isId ? 'BELI' : 'BUY'}</span>
                    <span>BONUS</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      setOverlay('menu');
                    }}
                    aria-label="Menu"
                    className="w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 border border-white/25 text-white flex items-center justify-center shadow-lg cursor-pointer"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                </div>

                {/* Center: - Bet Stepper + Large Transparent Spin Button + + Bet Stepper */}
                <div className="flex items-center gap-3 mb-2">
                  <button
                    type="button"
                    disabled={isSpinning || activeBonusKind !== 'none'}
                    onClick={() => stepBet(-1)}
                    aria-label={isId ? 'Kurangi Taruhan' : 'Decrease Bet'}
                    className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 disabled:opacity-40 text-white flex items-center justify-center border border-white/20 cursor-pointer"
                  >
                    <Minus className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleMainSpinClick}
                    aria-label={isId ? 'Putar' : 'Spin'}
                    className={`relative w-[74px] h-[74px] rounded-full border-[5px] flex items-center justify-center shadow-[0_8px_20px_rgba(0,0,0,0.5)] transition-transform active:scale-95 cursor-pointer ${
                      autoplayLeft > 0
                        ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                        : armedFeatureMode !== 'none'
                        ? 'border-[#22d3ee] bg-[#0891b2]/35 text-white'
                        : 'border-white/90 bg-black/15 hover:bg-black/35 text-white'
                    }`}
                  >
                    {autoplayLeft > 0 ? (
                      <div className="flex flex-col items-center">
                        <Square className="w-5 h-5 fill-current" />
                        <span className="text-[11px] font-black tabular-nums mt-0.5">
                          {autoplayLeft}
                        </span>
                      </div>
                    ) : (
                      <RotateCw
                        className={`w-9 h-9 stroke-[2.6] ${isSpinning ? 'animate-spin' : ''}`}
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isSpinning || activeBonusKind !== 'none'}
                    onClick={() => stepBet(1)}
                    aria-label={isId ? 'Tambah Taruhan' : 'Increase Bet'}
                    className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 disabled:opacity-40 text-white flex items-center justify-center border border-white/20 cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                {/* Right: Autoplay Button */}
                <div className="flex flex-col items-center mb-1">
                  <button
                    type="button"
                    disabled={activeBonusKind !== 'none'}
                    onClick={() => {
                      playSfx('click');
                      if (autoplayLeft > 0) {
                        setAutoplayLeft(0);
                        autoplayLeftRef.current = 0;
                      } else {
                        setOverlay('autoplay');
                      }
                    }}
                    aria-label="Autoplay"
                    className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg cursor-pointer ${
                      autoplayLeft > 0
                        ? 'bg-amber-500 border-amber-300 text-black'
                        : 'bg-black/45 hover:bg-black/70 border-white/30 text-white'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </button>
                </div>
              </div>

              {/* Clean Floating Bottom Status Text Over Water & Boat (Matches Screenshot 131928) */}
              <div className="relative z-20 mt-1 px-3 py-0.5 flex items-center justify-between text-[11px] tabular-nums drop-shadow-[0_2px_3px_rgba(0,0,0,0.98)]">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-200">
                    SALDO
                  </div>
                  <div className="font-black text-white">{formatSaldo(activeBalance)}</div>
                </div>
                <div className="text-center">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-200">
                    {armedFeatureMode !== 'none'
                      ? isId
                        ? 'BIAYA FITUR'
                        : 'FEATURE COST'
                      : isId
                      ? 'TARUHAN MINIMUM'
                      : 'BET'}
                  </div>
                  <div className="font-black text-white">{formatMoney(effectiveSpinCost)}</div>
                </div>
                <div className="text-right min-w-[64px]">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-200">
                    {isId ? 'MENANG' : 'WIN'}
                  </div>
                  <div className="font-black text-[#fde047]">
                    {roundWinDisplay > 0 ? formatMoney(roundWinDisplay) : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            WIN / MEGA WIN FIREWORKS, COIN FOUNTAIN & COMIC CELEBRATION
           ============================================================ */}
        {winCelebration && stage === 'board' && (
          <div
            onClick={() => setWinCelebration(null)}
            className="absolute inset-0 z-30 bg-black/28 flex flex-col items-center justify-center p-4 cursor-pointer"
          >
            {/* Blooming Fireworks Above Crate + Erupting Spinning Coin Fountain */}
            <WinFireworksAndCoinsLayer active={true} tier={winCelebration.tier} />

            {/* Floating Comic 3D Gold MEGA WIN / BIG CATCH Banner (Lets Board & Cheering Rocky Show Through!) */}
            <div className="relative z-30 flex flex-col items-center justify-center text-center mt-6 animate-mega-win-slam">
              <div
                aria-hidden="true"
                className="w-72 h-72 rounded-full opacity-55 animate-sunray-spin pointer-events-none absolute"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.75) 0deg 14deg, transparent 14deg 28deg)'
                }}
              />
              <div
                className="relative z-10 font-poster-display text-5xl sm:text-6xl font-black uppercase tracking-tight leading-none text-transparent bg-clip-text bg-gradient-to-b from-[#fef9c3] via-[#facc15] to-[#d97706] drop-shadow-[0_5px_0_#451a03]"
                style={{ WebkitTextStroke: '2.2px #2e1002' }}
              >
                {winCelebration.tier === 'epic'
                  ? isId
                    ? 'EPIC WIN!'
                    : 'EPIC WIN!'
                  : winCelebration.tier === 'mega'
                  ? 'MEGA WIN'
                  : 'BIG WIN'}
              </div>

              <div
                className="relative z-10 font-poster-display text-3xl sm:text-4xl font-black text-white drop-shadow-[0_4px_0_#1c0d02] tabular-nums mt-0.5"
                style={{ WebkitTextStroke: '1.6px #2e1002' }}
              >
                {formatMoney(celebrationCount || winCelebration.amount)}
              </div>

              <div className="relative z-10 mt-3 px-5 py-1.5 rounded-full bg-gradient-to-b from-[#3b2109]/95 to-[#1c0d03]/95 border-2 border-[#facc15] shadow-[0_6px_20px_rgba(250,204,21,0.65)] flex items-center gap-2 text-xs font-black tabular-nums">
                <span className="text-[#fde047] uppercase tracking-wider">
                  {isId ? 'WIN' : 'WIN'}
                </span>
                <span className="text-white text-sm">
                  {formatMoney(winCelebration.amount)}
                </span>
                <span className="text-[#22d3ee]">· {winCelebration.multiplier}×</span>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            OVERLAY 1: HAMBURGER MENU 2x3 GRID (Screenshot 4)
           ============================================================ */}
        {overlay === 'menu' && (
          <div className="absolute inset-0 z-30 bg-black/90 flex flex-col justify-between p-4">
            <div className="my-auto w-full max-w-md mx-auto grid grid-cols-2 gap-2.5">
              {/* RIWAYAT */}
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setOverlay('history');
                }}
                className="min-h-[68px] px-4 py-3 rounded-xl bg-[#1b2024] hover:bg-[#262d33] border border-white/10 flex items-center gap-3 text-left cursor-pointer"
              >
                <History className="w-6 h-6 text-white shrink-0" />
                <span className="text-xs font-black tracking-wide text-white uppercase">
                  {isId ? 'RIWAYAT' : 'HISTORY'}
                </span>
              </button>

              {/* INFO */}
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setOverlay('info');
                }}
                className="min-h-[68px] px-4 py-3 rounded-xl bg-[#1b2024] hover:bg-[#262d33] border border-white/10 flex items-center gap-3 text-left cursor-pointer"
              >
                <Info className="w-6 h-6 text-white shrink-0" />
                <span className="text-xs font-black tracking-wide text-white uppercase">INFO</span>
              </button>

              {/* SUPER TURBO */}
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setSuperTurboMode(v => {
                    const next = !v;
                    if (next) setTurboMode(false);
                    return next;
                  });
                }}
                className={`min-h-[68px] px-4 py-3 rounded-xl border flex items-center gap-3 text-left cursor-pointer ${
                  superTurboMode
                    ? 'bg-[#0c3a44] border-[#22d3ee] text-[#67e8f9]'
                    : 'bg-[#1b2024] hover:bg-[#262d33] border-white/10 text-white'
                }`}
              >
                <Zap className="w-6 h-6 shrink-0" />
                <span className="text-xs font-black tracking-wide uppercase">SUPER TURBO™</span>
              </button>

              {/* TURBO */}
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setTurboMode(v => {
                    const next = !v;
                    if (next) setSuperTurboMode(false);
                    return next;
                  });
                }}
                className={`min-h-[68px] px-4 py-3 rounded-xl border flex items-center gap-3 text-left cursor-pointer ${
                  turboMode
                    ? 'bg-[#0c3a44] border-[#22d3ee] text-[#67e8f9]'
                    : 'bg-[#1b2024] hover:bg-[#262d33] border-white/10 text-white'
                }`}
              >
                <Zap className="w-6 h-6 shrink-0" />
                <span className="text-xs font-black tracking-wide uppercase">TURBO</span>
              </button>

              {/* SUARA */}
              <button
                type="button"
                onClick={() => setSoundEnabled(v => !v)}
                className={`min-h-[68px] px-4 py-3 rounded-xl border flex items-center gap-3 text-left cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#1b2024] hover:bg-[#262d33] border-white/15 text-white'
                    : 'bg-[#15181b] border-white/5 text-slate-500'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-6 h-6 shrink-0" />
                ) : (
                  <VolumeX className="w-6 h-6 shrink-0" />
                )}
                <span className="text-xs font-black tracking-wide uppercase">
                  {isId ? 'SUARA' : 'SOUND'}
                </span>
              </button>

              {/* MUSIK */}
              <button
                type="button"
                onClick={() => setMusicEnabled(v => !v)}
                className={`min-h-[68px] px-4 py-3 rounded-xl border flex items-center gap-3 text-left cursor-pointer ${
                  musicEnabled
                    ? 'bg-[#0c3a44] border-[#22d3ee] text-[#67e8f9]'
                    : 'bg-[#1b2024] hover:bg-[#262d33] border-white/10 text-white'
                }`}
              >
                <Music className="w-6 h-6 shrink-0" />
                <span className="text-xs font-black tracking-wide uppercase">
                  {isId ? 'MUSIK' : 'MUSIC'}
                </span>
              </button>
            </div>

            <div className="w-full max-w-md mx-auto flex justify-start pb-6">
              <button
                type="button"
                onClick={() => setOverlay('none')}
                className="w-12 h-12 rounded-full bg-[#24292e] hover:bg-[#323940] text-white flex items-center justify-center shadow-lg cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}

        {/* ============================================================
            OVERLAY 2: AUTOPLAY SETTINGS (Screenshot 5)
           ============================================================ */}
        {overlay === 'autoplay' && (
          <div className="absolute inset-0 z-30 bg-black/90 flex flex-col justify-between p-4">
            <div className="w-full max-w-md mx-auto pt-4 space-y-5">
              {/* Top Row: AUTOPLAY + LANJUTKAN cyan pill */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold tracking-wide text-white uppercase">
                  AUTOPLAY
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAutoAdvanced(v => !v)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#00e5ff] hover:bg-[#38ecff] text-[#041d24] text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer"
                >
                  {showAutoAdvanced ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>{isId ? 'LANJUTKAN' : 'ADVANCED'}</span>
                </button>
              </div>

              {/* JUMLAH PUTARAN Pills */}
              <div className="space-y-3">
                <div className="text-sm font-bold text-[#facc15] uppercase">
                  {isId ? 'JUMLAH PUTARAN' : 'NUMBER OF ROUNDS'}
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {AUTOPLAY_COUNTS.map(count => {
                    const active = selectedAutoCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          playSfx('click');
                          setSelectedAutoCount(count);
                        }}
                        className={`min-h-[42px] rounded-full font-extrabold text-sm tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#facc15] text-[#1f1202]'
                            : 'bg-[#525559] hover:bg-[#666a6f] text-white'
                        }`}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expandable Stop Conditions */}
              {showAutoAdvanced && (
                <div className="p-3.5 rounded-2xl bg-[#161c22] border border-white/10 space-y-3 text-xs">
                  <label className="flex items-center justify-between gap-2 text-slate-200 cursor-pointer">
                    <span className="font-semibold">
                      {isId ? 'Berhenti saat Bonus terpicu' : 'Stop on Bonus feature'}
                    </span>
                    <input
                      type="checkbox"
                      checked={autoStopOnBonus}
                      onChange={e => setAutoStopOnBonus(e.target.checked)}
                      className="w-4 h-4 accent-[#00e5ff]"
                    />
                  </label>
                  <div className="flex items-center justify-between gap-2 text-slate-200">
                    <span className="font-semibold">
                      {isId ? 'Batas Menang Tunggal (×)' : 'Single Win Limit (×)'}
                    </span>
                    <select
                      value={autoSingleWinLimitMult}
                      onChange={e => setAutoSingleWinLimitMult(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-lg bg-[#232b34] text-white font-bold"
                    >
                      <option value={0}>{isId ? 'Nonaktif' : 'Off'}</option>
                      <option value={10}>10×</option>
                      <option value={25}>25×</option>
                      <option value={50}>50×</option>
                      <option value={100}>100×</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Row: Play Autoplay + Close X */}
            <div className="w-full max-w-md mx-auto flex items-center justify-between pb-6">
              <div className="w-12" />
              <button
                type="button"
                onClick={() => void startAutoplay(selectedAutoCount)}
                aria-label="Start Autoplay"
                className="w-[70px] h-[70px] rounded-full border-[5px] border-white bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shadow-xl cursor-pointer"
              >
                <Play className="w-7 h-7 fill-current ml-0.5" />
              </button>
              <button
                type="button"
                onClick={() => setOverlay('none')}
                className="w-12 h-12 rounded-full bg-[#24292e] hover:bg-[#323940] text-white flex items-center justify-center shadow-lg cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}

        {/* ============================================================
            OVERLAY 3: PEMBELIAN BONUS MODAL (Screenshot 6)
           ============================================================ */}
        {overlay === 'buy_bonus' && (
          <div className="absolute inset-0 z-30 bg-black/90 flex flex-col p-3.5 overflow-y-auto">
            <div className="w-full max-w-md mx-auto space-y-3 pb-6">
              <div className="flex items-center justify-between pt-1">
                <div className="w-8" />
                <h2 className="text-base font-black tracking-wide text-white uppercase">
                  {isId ? 'PEMBELIAN BONUS' : 'BONUS BUY'}
                </h2>
                <button
                  type="button"
                  onClick={() => setOverlay('none')}
                  className="w-9 h-9 rounded-full bg-[#24292e] hover:bg-[#353d44] text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* White Bet Stepper Card */}
              <div className="rounded-2xl bg-white text-slate-900 p-4 shadow-xl flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                    {isId ? 'TARUHAN' : 'BET'}
                  </div>
                  <div className="text-2xl font-black tracking-tight tabular-nums">
                    {formatMoney(betAmount)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepBet(-1)}
                    className="w-11 h-10 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepBet(1)}
                    className="w-11 h-10 rounded-lg bg-[#27272a] hover:bg-[#3f3f46] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Selectable Feature / Bonus Cards */}
              {LE_ROCKY_BUY_OPTIONS.map(opt => {
                const cost = betAmount * opt.costMult;
                const isArmed = armedFeatureMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void handleBuyFeature(opt.id)}
                    className={`w-full rounded-2xl bg-white text-slate-900 p-4 shadow-xl text-center space-y-2 transition-transform active:scale-[0.98] cursor-pointer ${
                      isArmed ? 'ring-4 ring-[#00e5ff]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-black uppercase tracking-tight">
                      {isId ? opt.titleId : opt.titleEn}
                    </div>
                    <p className="text-xs font-medium text-slate-600 leading-relaxed max-w-xs mx-auto">
                      {isId ? opt.descId : opt.descEn}
                    </p>
                    <div className="py-1 flex items-center justify-center">
                      <span className="px-4 py-2 rounded-2xl bg-gradient-to-br from-[#fde047] to-[#f59e0b] border-2 border-[#082f49] text-lg font-black text-[#082f49] shadow">
                        {opt.badgeText}
                      </span>
                    </div>
                    <div className="text-xs italic text-slate-500">
                      {isId ? 'Volatilitas:' : 'Volatility:'}{' '}
                      <span className="font-semibold text-slate-700">
                        {isId ? opt.volatilityId : opt.volatilityEn}
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-950 tabular-nums">
                      {formatMoney(cost)}
                    </div>
                    {isArmed && (
                      <div className="text-[11px] font-black text-[#0284c7] uppercase">
                        {isId ? 'AKTIF (KLIK UNTUK MATIKAN)' : 'ACTIVE (TAP TO DISABLE)'}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================
            OVERLAY 4: INFO / PAYTABLE & RULES MODAL
           ============================================================ */}
        {overlay === 'info' && (
          <div className="absolute inset-0 z-30 bg-[#0d1820]/98 flex flex-col p-4 overflow-y-auto">
            <div className="w-full max-w-md mx-auto space-y-4 pb-8 text-slate-200">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-base font-black uppercase tracking-wide text-white">
                  {isId ? 'INFO & TABEL PEMBAYARAN' : 'INFO & PAYTABLE'}
                </h2>
                <button
                  type="button"
                  onClick={() => setOverlay('none')}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2 text-xs leading-relaxed">
                <div className="font-black text-[#22d3ee] uppercase">
                  {isId ? 'Cluster Pays 6×5 & Kotak Emas Progresif' : '6×5 Cluster Pays & Progressive Golden Squares'}
                </div>
                <p>
                  {isId
                    ? 'Cocokkan 5 atau lebih simbol identik yang terhubung secara horizontal/vertikal. Setiap cluster pemenang meledak dan meninggalkan Kotak Emas di sel tersebut (naik Tier 1 → 2 → 3).'
                    : 'Connect 5 or more identical symbols horizontally or vertically. Winning clusters explode and mark Golden Squares underneath (upgrading Tier 1 → 2 → 3).'}
                </p>
                <p>
                  {isId
                    ? 'Jika Kail Pelangi (Rainbow Hook) mendarat, seluruh Kotak Emas terbuka menjadi Koin Perunggu (0.5×–4×), Perak (5×–20×), Emas (25×–500×), serta Pengganda Semanggi (×2–×10)!'
                    : 'When a Rainbow Hook lands, every Golden Square flips to reveal Bronze, Silver, Gold Coins (up to 500×) and Clover multipliers (×2–×10)!'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {LE_ROCKY_SYMBOLS.filter(s => s.category !== 'special' && s.category !== 'scatter').map(
                  sym => (
                    <div
                      key={sym.id}
                      className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2.5"
                    >
                      <div className="w-11 h-11 shrink-0">
                        <LeRockySymbolView id={sym.id} />
                      </div>
                      <div className="text-[10px] leading-snug tabular-nums">
                        <div className="font-black text-white">
                          {isId ? sym.labelId : sym.label}
                        </div>
                        <div className="text-slate-400">5+: {sym.pay5}× · 8+: {sym.pay8}×</div>
                        <div className="text-amber-300 font-bold">12+: {sym.pay12}×</div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            OVERLAY 5: RIWAYAT / SPIN HISTORY MODAL
           ============================================================ */}
        {overlay === 'history' && (
          <div className="absolute inset-0 z-30 bg-[#0d1820]/98 flex flex-col p-4 overflow-y-auto">
            <div className="w-full max-w-md mx-auto space-y-3 pb-8">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-base font-black uppercase tracking-wide text-white">
                  {isId ? 'RIWAYAT PUTARAN' : 'SPIN HISTORY'}
                </h2>
                <button
                  type="button"
                  onClick={() => setOverlay('none')}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {history.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  {isId ? 'Belum ada putaran yang tercatat.' : 'No spins recorded yet.'}
                </div>
              ) : (
                history.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setSelectedReceipt({
                        id: item.id,
                        gameType: 'slot',
                        gameTitle: 'Le Rocky 6×5',
                        playerName: activeAccount?.name || 'Rocky Player',
                        timestamp: item.timestamp,
                        betAmount: item.totalCost > 0 ? item.totalCost : item.betAmount,
                        multiplier: item.multiplier,
                        payoutAmount: item.payout,
                        currency: item.currency,
                        isWin: item.isWin,
                        subtitle: item.rainbowTriggered ? 'Rainbow Hook Reveal' : undefined
                      })
                    }
                    className="w-full p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between gap-2 text-left cursor-pointer tabular-nums"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit'
                        })}{' '}
                        · {item.multiplier}×
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isId ? 'Taruhan' : 'Bet'}:{' '}
                        {formatGameMoneyWithUnit(
                          item.totalCost > 0 ? item.totalCost : item.betAmount,
                          item.currency
                        )}
                      </div>
                    </div>
                    <div
                      className={`text-xs font-black ${
                        item.isWin ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {item.isWin
                        ? `+${formatGameMoneyWithUnit(item.payout, item.currency)}`
                        : `-${formatGameMoneyWithUnit(
                            item.totalCost > 0 ? item.totalCost : item.betAmount,
                            item.currency
                          )}`}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* Provably Fair Receipt Modal */}
      <GameBetReceiptModal
        receipt={selectedReceipt}
        isId={isId}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
