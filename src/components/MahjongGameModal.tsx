import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  History,
  Minus,
  Music,
  Play,
  Plus,
  RotateCw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { pulseIndexService, USER_RTP_OVERRIDES_UPDATED_EVENT } from '../services/pulseIndexService';
import {
  slotEngineService,
  SLOT_ENGINE_CONFIG_UPDATED_EVENT
} from '../services/slotEngineService';
import {
  MAHJONG_BASE_MULTIPLIERS,
  MAHJONG_FS_MULTIPLIERS,
  MAHJONG_MAX_WIN_MULT,
  MAHJONG_REEL_COUNT,
  MAHJONG_REEL_HEIGHTS,
  MAHJONG_SYMBOLS,
  MahjongHistoryEntry,
  MahjongSpinOutcome,
  MahjongSymbolId,
  MahjongTileCell,
  mahjongSlotService
} from '../services/mahjongSlotService';
import { MahjongWinTier, mahjongAudioService } from '../services/mahjongAudioService';
import { MahjongTileArt } from './MahjongTileArt';
import { ArcadeGameTarget } from './KenoGameModal';
import { GameCurrencySelector } from './GameCurrencySelector';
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
import templeBgImg from '../assets/images/mahjong_temple_bg_1798714644592.jpg';
import {
  MahjongDragonLoadingStage,
  MahjongScatterAscentOverlay,
  MahjongTempleDragonsAura
} from './MahjongEffects';

interface MahjongGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: ArcadeGameTarget) => void;
}

type ModalPhase = 'LOADING' | 'PLAYING';
type ActiveOverlay = 'none' | 'auto' | 'paytable' | 'history' | 'buy_fs';

const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;
const AUTO_SPIN_OPTIONS = [10, 30, 50, 80, 1000] as const;
const BET_STEPS_IDR = [
  400, 800, 1000, 2000, 4000, 5000, 10000, 20000, 50000, 100000, 250000, 500000, 1000000
];
const BUY_FS_MULT = 100;

// Pre-built static reel strips for ultra-smooth 60fps GPU vertical scrolling (ZERO re-renders while spinning!)
const STATIC_SPIN_STRIP_SYMS: MahjongSymbolId[][] = [
  ['WAN8', 'BAM5', 'FA', 'DOT2', 'ZHONG', 'BAIBAN', 'DOT5', 'BAM2'],
  ['DOT5', 'ZHONG', 'BAM2', 'BAIBAN', 'FA', 'WAN8', 'DOT2', 'BAM5', 'SCATTER', 'FA'],
  ['BAM2', 'FA', 'ZHONG', 'WAN8', 'DOT5', 'BAM5', 'BAIBAN', 'DOT2', 'ZHONG', 'SCATTER'],
  ['BAIBAN', 'DOT2', 'BAM5', 'FA', 'WAN8', 'ZHONG', 'DOT5', 'BAM2', 'FA', 'DOT5'],
  ['ZHONG', 'WAN8', 'DOT5', 'BAIBAN', 'BAM5', 'DOT2', 'FA', 'BAM2']
];

// Ambient drifting golden dust motes for lively temple feel
const DUST_MOTES = [
  { left: '8%', bottom: '18%', dur: '5.6s', delay: '0s', dx: '12px', size: 3 },
  { left: '19%', bottom: '10%', dur: '6.8s', delay: '1.2s', dx: '-10px', size: 4 },
  { left: '32%', bottom: '22%', dur: '5.2s', delay: '2.4s', dx: '16px', size: 3 },
  { left: '48%', bottom: '14%', dur: '7.1s', delay: '0.6s', dx: '-14px', size: 3 },
  { left: '63%', bottom: '20%', dur: '6.0s', delay: '1.9s', dx: '10px', size: 4 },
  { left: '78%', bottom: '12%', dur: '5.5s', delay: '3.1s', dx: '-12px', size: 3 },
  { left: '90%', bottom: '25%', dur: '6.5s', delay: '0.9s', dx: '-8px', size: 3 },
  { left: '14%', bottom: '45%', dur: '7.4s', delay: '2.1s', dx: '14px', size: 2.5 },
  { left: '84%', bottom: '48%', dur: '6.9s', delay: '1.5s', dx: '-14px', size: 2.5 }
];

// Lightweight memoized scrolling reel strip (pure GPU translate3d loop)
const SpinningReelStrip: React.FC<{
  reelIdx: number;
  fast: boolean;
  isAnticipation: boolean;
}> = React.memo(({ reelIdx, fast, isAnticipation }) => {
  const syms = STATIC_SPIN_STRIP_SYMS[reelIdx];
  const doubled = useMemo(() => [...syms, ...syms], [syms]);
  const isOuter = MAHJONG_REEL_HEIGHTS[reelIdx] === 4;
  const visibleCount = isOuter ? 4 : 5;
  // Each tile takes (100 / visibleCount)% of viewport height; doubled list scrolls smoothly -50% -> 0%
  const stripHeightPct = (doubled.length / visibleCount) * 100;

  return (
    <div
      className={`relative w-full h-full overflow-hidden rounded-lg transform-gpu ${
        isAnticipation ? 'animate-mj-anticipation ring-2 ring-[#fde047]' : ''
      }`}
    >
      <div
        className={`flex flex-col gap-[3px] w-full transform-gpu ${
          fast || isAnticipation ? 'animate-mj-reel-scroll-fast' : 'animate-mj-reel-scroll'
        }`}
        style={{ height: `${stripHeightPct}%` }}
      >
        {doubled.map((sym, i) => (
          <div key={i} className="flex-1 min-h-0 w-full">
            <MahjongTileArt
              symbol={sym}
              goldPlated={reelIdx >= 1 && reelIdx <= 3 && (i + reelIdx) % 4 === 0}
              compact
            />
          </div>
        ))}
      </div>
    </div>
  );
});

SpinningReelStrip.displayName = 'SpinningReelStrip';

export const MahjongGameModal: React.FC<MahjongGameModalProps> = ({
  isOpen,
  onClose,
  onOpenDeposit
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
      mahjongAudioService.stopAll();
    };
  }, []);

  // Unified Slot Engine & Admin RTP override sync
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
    const onOverrideUpdate = () =>
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    window.addEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, onSlotUpdate);
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOverrideUpdate);
    return () => {
      window.removeEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, onSlotUpdate);
      window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOverrideUpdate);
    };
  }, [isOpen, activeAccount?.address]);

  const effectivePolicy = useMemo(
    () =>
      slotEngineService.resolveEffectiveSlotPolicy({
        userAddress: activeAccount?.address,
        gameId: 'mahjong_fortune',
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
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);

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
        if (res.ok) setBalanceTick(t => t + 1);
        return {
          ok: Boolean(res.ok),
          primaryTarget: res.primaryTarget || null,
          deltas: res.deltas || []
        };
      } catch (err) {
        console.warn('Mahjong balance update warning:', err);
        return { ok: false, primaryTarget: null, deltas: [] };
      }
    },
    [activeAccount?.address, idrPerUsd, manualAdjustUserBalance, refreshBalances]
  );

  // Loading & UI Phase
  const [phase, setPhase] = useState<ModalPhase>('LOADING');
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadReady, setLoadReady] = useState(false);

  // Audio state
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      mahjongAudioService.stopAll();
      setShowCurrencyMenu(false);
      return;
    }
    setPhase('LOADING');
    setLoadProgress(10);
    setLoadReady(false);

    const steps = [
      { p: 30, d: 150 },
      { p: 58, d: 340 },
      { p: 84, d: 560 },
      { p: 100, d: 780 }
    ];
    const timers = steps.map(s =>
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setLoadProgress(s.p);
        if (s.p === 100) setLoadReady(true);
      }, s.d)
    );
    return () => {
      timers.forEach(t => window.clearTimeout(t));
    };
  }, [isOpen]);

  const handleStartGame = () => {
    NativeBridge.hapticFeedback('medium');
    mahjongAudioService.unlock();
    mahjongAudioService.playGong(0.2);
    mahjongAudioService.setMuted(muted);
    mahjongAudioService.setMusicEnabled(musicOn);
    if (musicOn && !muted) {
      mahjongAudioService.startBgm(false);
    }
    setPhase('PLAYING');
  };

  const toggleMute = () => {
    mahjongAudioService.unlock();
    const next = !muted;
    setMuted(next);
    mahjongAudioService.setMuted(next);
    if (!next && musicOn && phase === 'PLAYING') {
      mahjongAudioService.startBgm(inFreeSpins);
    }
  };

  const toggleMusic = () => {
    mahjongAudioService.unlock();
    const next = !musicOn;
    setMusicOn(next);
    mahjongAudioService.setMusicEnabled(next);
    if (next && !muted && phase === 'PLAYING') {
      mahjongAudioService.startBgm(inFreeSpins);
    }
  };

  // Bet & currency formatting
  const [betAmount, setBetAmount] = useState<number>(2000);
  const betMeta = useMemo(() => getGameCurrencyMeta(currencyMode), [currencyMode]);

  const handleCurrencyChange = (nextCurrency: GameBetCurrency) => {
    const prevCurrency = currencyMode;
    savePreferredGameCurrency(nextCurrency);
    setCurrencyMode(nextCurrency);
    const converted = convertBetweenGameCurrencies(betAmount, prevCurrency, nextCurrency, idrPerUsd);
    const meta = getGameCurrencyMeta(nextCurrency);
    setBetAmount(
      roundGameCurrencyAmount(
        Math.max(meta.minBet, converted || meta.defaultBet),
        nextCurrency,
        meta.defaultBet
      )
    );
  };

  const stepBet = (dir: -1 | 1) => {
    if (isSpinning || inFreeSpins) return;
    NativeBridge.hapticFeedback('light');
    mahjongAudioService.unlock();
    mahjongAudioService.playClick();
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
    const clamped = Math.max(betMeta.minBet, betAmount * (dir > 0 ? 2 : 0.5));
    setBetAmount(roundGameCurrencyAmount(clamped, currencyMode, betMeta.defaultBet));
  };

  const formatMoney = (val: number) => {
    if (currencyMode === 'IDR' || currencyMode === 'DEMO') {
      return `Rp${Math.max(0, val).toLocaleString('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      })}`;
    }
    return formatGameMoneyWithUnit(val, currencyMode);
  };

  // Board & Animation State
  const [grid, setGrid] = useState<MahjongTileCell[][]>(() =>
    mahjongSlotService.buildSampleOpeningGrid()
  );
  const [spinningReels, setSpinningReels] = useState<boolean[]>([false, false, false, false, false]);
  const [stoppedBounceReels, setStoppedBounceReels] = useState<boolean[]>([false, false, false, false, false]);
  const [anticipationActive, setAnticipationActive] = useState(false);
  const [winningKeys, setWinningKeys] = useState<Set<string>>(() => new Set());
  const [shatteringKeys, setShatteringKeys] = useState<Set<string>>(() => new Set());
  const [transformKeys, setTransformKeys] = useState<Set<string>>(() => new Set());
  const [scatterHighlightKeys, setScatterHighlightKeys] = useState<Set<string>>(() => new Set());
  const [scatterAscent, setScatterAscent] = useState<{ key: number; count: number }>({
    key: 0,
    count: 0
  });
  const [cascadeDropKey, setCascadeDropKey] = useState(0);
  const [activeMultiplier, setActiveMultiplier] = useState<number>(1);
  const [roundWinDisplay, setRoundWinDisplay] = useState<number>(0);
  const [floatingWinTag, setFloatingWinTag] = useState<{ text: string; key: number } | null>(null);
  const [boardShake, setBoardShake] = useState(false);

  const [isSpinning, setIsSpinning] = useState(false);
  const isSpinningRef = useRef(false);
  const [turboMode, setTurboMode] = useState(false);
  const [nonce, setNonce] = useState(1);

  // Auto Spin
  const [selectedAutoCount, setSelectedAutoCount] = useState<number>(30);
  const [autoSpinsLeft, setAutoSpinsLeft] = useState<number>(0);
  const autoSpinsLeftRef = useRef(0);

  // Free Spins State
  const [inFreeSpins, setInFreeSpins] = useState(false);
  const inFreeSpinsRef = useRef(false);
  const [freeSpinsLeft, setFreeSpinsLeft] = useState(0);
  const freeSpinsLeftRef = useRef(0);
  const freeSpinsTotalWinRef = useRef(0);
  const [freeSpinsBet, setFreeSpinsBet] = useState(0);

  // Modals & Overlays
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [fsIntroModal, setFsIntroModal] = useState<{ spins: number; scatters: number } | null>(null);
  const [fsSummaryModal, setFsSummaryModal] = useState<{ totalWin: number; spinsPlayed: number } | null>(null);
  const [freeSpinsPlayedCount, setFreeSpinsPlayedCount] = useState(0);
  const [winCelebration, setWinCelebration] = useState<{
    tier: MahjongWinTier;
    targetAmount: number;
    displayAmount: number;
    multiplier: number;
  } | null>(null);
  const celebrationSkipRef = useRef(false);

  // History
  const [history, setHistory] = useState<MahjongHistoryEntry[]>(() =>
    mahjongSlotService.loadHistory()
  );

  // Marquee text
  const tickerString = useMemo(
    () =>
      isId
        ? `★ Simbol berlapis emas di gulungan 2–4 berubah jadi WILD saat menang!  •  3 Scatter 胡 memicu 10 Putaran Gratis · Pengganda hingga ×10!  •  Putaran Gratis: semua simbol Gulungan 3 berlapis Emas!  •  RTP Slot Engine ${effectivePolicy.rtpPercent.toFixed(1)}% · 2000 Ways  `
        : `★ Gold-plated tiles on reels 2–4 transform into WILD on win!  •  3 胡 Scatters award 10 Free Spins · Multipliers up to ×10!  •  Free Spins: ALL Reel-3 tiles are Gold-Plated!  •  Slot Engine RTP ${effectivePolicy.rtpPercent.toFixed(1)}% · 2000 Ways  `,
    [isId, effectivePolicy.rtpPercent]
  );

  const sleep = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));
  const speedFactor = turboMode ? 0.48 : 1;

  const stopAutoSpin = useCallback(() => {
    autoSpinsLeftRef.current = 0;
    setAutoSpinsLeft(0);
  }, []);

  // Run one full spin round with smooth GPU reel scrolling & lively cascade choreography
  const runSpin = useCallback(
    async (opts?: { buyFs?: boolean; isFreeSpinRound?: boolean }) => {
      if (isSpinningRef.current || !mountedRef.current) return;
      const isFs = Boolean(opts?.isFreeSpinRound || inFreeSpinsRef.current);
      const isBuyFs = Boolean(opts?.buyFs && !isFs);

      const livePolicy = slotEngineService.resolveEffectiveSlotPolicy({
        userAddress: activeAccount?.address,
        gameId: 'mahjong_fortune',
        userOverride: userOverrideRef.current
      });

      if (!isFs) {
        if (livePolicy.isBlocked) {
          stopAutoSpin();
          showToast({
            type: 'warning',
            title: isId ? 'Akses Game Dibatasi' : 'Game Access Restricted',
            message: isId
              ? 'Akun Anda dibatasi sementara pada Slot Engine oleh admin.'
              : 'Your account is temporarily restricted on Slot Engine.'
          });
          return;
        }
        if (!livePolicy.gameEnabled) {
          stopAutoSpin();
          showToast({
            type: 'warning',
            title: isId ? 'Game Dijeda Admin' : 'Game Paused',
            message: isId
              ? 'Mahjong Fortune 2 sedang dinonaktifkan sementara.'
              : 'Mahjong Fortune 2 is temporarily paused.'
          });
          return;
        }
        if (livePolicy.gameMode === 'wager_only' && currencyMode === 'DEMO') {
          stopAutoSpin();
          showToast({
            type: 'warning',
            title: isId ? 'Gunakan Saldo Asli' : 'Real Balance Required',
            message: isId
              ? 'Mode demo sedang ditutup admin. Pilih saldo IDR / USDT / lainnya.'
              : 'Demo mode is disabled. Please select a real currency.'
          });
          return;
        }
        if (livePolicy.gameMode === 'free_only' && currencyMode !== 'DEMO') {
          stopAutoSpin();
          showToast({
            type: 'warning',
            title: isId ? 'Mode Free / Demo Aktif' : 'Demo Mode Only',
            message: isId
              ? 'Admin mengaktifkan mode Free Promo. Silakan beralih ke DEMO.'
              : 'Only DEMO balance is enabled right now.'
          });
          return;
        }
      }

      const activeBet = isFs && freeSpinsBet > 0 ? freeSpinsBet : betAmount;
      const debitCost = isFs ? 0 : isBuyFs ? activeBet * BUY_FS_MULT : activeBet;

      if (debitCost > 0 && activeBalanceRef.current < debitCost) {
        stopAutoSpin();
        NativeBridge.hapticFeedback('warning');
        showToast({
          type: 'warning',
          title: isId ? 'Saldo Tidak Cukup' : 'Insufficient Balance',
          message: isId
            ? `Butuh ${formatMoney(debitCost)} untuk bermain.`
            : `Need ${formatMoney(debitCost)} to spin.`
        });
        return;
      }

      mahjongAudioService.unlock();
      mahjongAudioService.playSpinStart();
      NativeBridge.hapticFeedback('light');

      isSpinningRef.current = true;
      setIsSpinning(true);
      setWinningKeys(new Set());
      setShatteringKeys(new Set());
      setTransformKeys(new Set());
      setScatterHighlightKeys(new Set());
      setScatterAscent({ key: 0, count: 0 });
      setAnticipationActive(false);
      setFloatingWinTag(null);
      setCascadeDropKey(0);
      setRoundWinDisplay(0);
      setActiveMultiplier(isFs ? MAHJONG_FS_MULTIPLIERS[0] : MAHJONG_BASE_MULTIPLIERS[0]);

      let stakedTarget: AppliedAssetTarget | null = null;
      let stakedDeltas: AppliedAssetDeltaItem[] = [];

      if (debitCost > 0) {
        const res = await applyBalanceDelta(
          currencyMode,
          -debitCost,
          isBuyFs ? 'Mahjong Fortune 2 Buy Free Spins' : 'Mahjong Fortune 2 Spin'
        );
        if (currencyMode !== 'DEMO' && (!res.ok || res.deltas.length === 0)) {
          isSpinningRef.current = false;
          setIsSpinning(false);
          stopAutoSpin();
          showToast({
            type: 'error',
            title: isId ? 'Gagal Memotong Saldo' : 'Balance Debit Failed',
            message: isId
              ? 'Saldo gagal diperbarui. Silakan coba lagi.'
              : 'Could not debit balance. Please try again.'
          });
          return;
        }
        stakedTarget = res.primaryTarget;
        stakedDeltas = res.deltas;
      }

      if (isFs) {
        setFreeSpinsLeft(prev => {
          const next = Math.max(0, prev - 1);
          freeSpinsLeftRef.current = next;
          return next;
        });
        setFreeSpinsPlayedCount(c => c + 1);
      }

      const currentNonce = nonce;
      setNonce(n => n + 1);

      const outcomePromise = mahjongSlotService.executeSpin({
        userAddress: activeAccount?.address || 'guest',
        currency: currencyMode,
        betAmount: activeBet,
        nonce: currentNonce,
        inFreeSpins: isFs,
        buyFreeSpins: isBuyFs,
        userOverride: userOverrideRef.current,
        userStats: userStatsRef.current
      });

      // Start all 5 smooth GPU-accelerated reel strips simultaneously!
      setStoppedBounceReels([false, false, false, false, false]);
      setSpinningReels([true, true, true, true, true]);

      const [outcome] = await Promise.all([
        outcomePromise,
        sleep(Math.round(360 * speedFactor))
      ]);

      // Stop reels cleanly left-to-right with elastic bounce settle & authentic ivory tile clacks
      let scattersSeen = 0;
      const scHighlight = new Set<string>();

      for (let r = 0; r < MAHJONG_REEL_COUNT; r++) {
        if (!mountedRef.current) break;
        const suspenseDelay = scattersSeen >= 2 ? Math.round(360 * speedFactor) : Math.round(105 * speedFactor);
        if (r > 0) await sleep(suspenseDelay);

        setGrid(prev => {
          const next = [...prev];
          next[r] = outcome.initialGrid[r];
          return next;
        });
        setSpinningReels(prev => {
          const next = [...prev];
          next[r] = false;
          return next;
        });
        setStoppedBounceReels(prev => {
          const next = [...prev];
          next[r] = true;
          return next;
        });

        mahjongAudioService.playTileStop(r);

        // Detect Scatter ("胡") landings on this reel
        let reelHitScatter = false;
        outcome.initialGrid[r].forEach((cell, row) => {
          if (cell.symbol === 'SCATTER') {
            scattersSeen++;
            reelHitScatter = true;
            scHighlight.add(`${r}-${row}`);
            mahjongAudioService.playScatterLand(scattersSeen);
            NativeBridge.hapticFeedback('medium');
          }
        });
        if (scHighlight.size > 0) {
          setScatterHighlightKeys(new Set(scHighlight));
        }
        if (reelHitScatter) {
          setScatterAscent(prev => {
            if (prev.key === 0 || scattersSeen >= 3) {
              return { key: Date.now() + r, count: scattersSeen };
            }
            return { key: prev.key, count: Math.max(prev.count, scattersSeen) };
          });
        }
        if (scattersSeen >= 2 && r < MAHJONG_REEL_COUNT - 1) {
          setAnticipationActive(true);
        }
      }

      setAnticipationActive(false);
      mahjongAudioService.stopAnticipationDrum();
      await sleep(Math.round(200 * speedFactor));
      setStoppedBounceReels([false, false, false, false, false]);

      // Play cascades with tile pop -> ceramic shatter -> 3D gold-to-WILD flip -> elastic gravity drop!
      let runningWin = 0;
      for (let i = 0; i < outcome.cascades.length; i++) {
        if (!mountedRef.current) break;
        const step = outcome.cascades[i];
        const winSet = new Set(step.winningCoords.map(c => `${c.reel}-${c.row}`));
        const txSet = new Set(step.transformedCoords.map(c => `${c.reel}-${c.row}`));
        const shatterOnly = new Set(
          step.winningCoords
            .filter(c => !txSet.has(`${c.reel}-${c.row}`))
            .map(c => `${c.reel}-${c.row}`)
        );

        setActiveMultiplier(step.multiplier);
        if (i > 0) {
          mahjongAudioService.playMultiplierUp(step.multiplier);
        }

        // 1. Golden pulse highlight on matched tiles + floating win popup
        setWinningKeys(winSet);
        setFloatingWinTag({
          text: `×${step.multiplier}  +${formatMoney(activeBet * step.stepTotalMult)}`,
          key: Date.now() + i
        });
        mahjongAudioService.playWinMatch(step.step);
        NativeBridge.hapticFeedback('light');
        await sleep(Math.round(360 * speedFactor));

        // 2. Transform gold-plated winners with 3D flip & shatter non-gold winners
        setWinningKeys(new Set());
        if (txSet.size > 0) {
          setGrid(step.gridAfterTransform);
          setTransformKeys(txSet);
          mahjongAudioService.playGoldToWild();
        }
        if (shatterOnly.size > 0) {
          setShatteringKeys(shatterOnly);
        }
        setBoardShake(step.step >= 3);
        await sleep(Math.round(txSet.size > 0 ? 410 * speedFactor : 260 * speedFactor));

        setShatteringKeys(new Set());
        setTransformKeys(new Set());
        setBoardShake(false);

        runningWin += activeBet * step.stepTotalMult;
        setRoundWinDisplay(Number(runningWin.toFixed(8)));

        // 3. Silky elastic gravity cascade drop
        setCascadeDropKey(k => k + 1);
        setGrid(step.gridAfterDrop);
        mahjongAudioService.playTileStop(2);
        await sleep(Math.round(360 * speedFactor));
      }

      setCascadeDropKey(0);

      // Highlight final scatters if >= 3
      const finalScatterSet = new Set<string>();
      outcome.finalGrid.forEach((col, r) =>
        col.forEach((cell, row) => {
          if (cell.symbol === 'SCATTER') finalScatterSet.add(`${r}-${row}`);
        })
      );
      if (outcome.scatterCount >= 3) {
        setScatterHighlightKeys(finalScatterSet);
        setScatterAscent({ key: Date.now() + 99, count: outcome.scatterCount });
      }

      // Credit Payout if winning
      if (outcome.payoutAmount > 0) {
        await applyBalanceDelta(
          currencyMode,
          outcome.payoutAmount,
          `Mahjong Fortune 2 Win (${outcome.totalMultiplier}×)`,
          stakedTarget
        );
        setRoundWinDisplay(outcome.payoutAmount);
        if (isFs) {
          freeSpinsTotalWinRef.current += outcome.payoutAmount;
        }
      }

      // Unified Slot Engine stats & live player monitor reporting
      const toIdr = (v: number) => convertGameCurrencyToIdr(v, currencyMode, idrPerUsd);
      const betIdr = currencyMode === 'DEMO' ? 0 : toIdr(debitCost);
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
          debitCost > 0
            ? computeRoundLostAssets({
                betAmount: debitCost,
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
            reason: isBuyFs ? 'Mahjong Buy Free Spins' : 'Mahjong Fortune 2 Spin',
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
              indexLabel: `Mahjong Fortune 2${isFs ? ' (Free Spins)' : ''}`,
              currency: currencyMode,
              betAmount: debitCost,
              payout: outcome.payoutAmount,
              pnl: outcome.payoutAmount - debitCost,
              multiplier: outcome.totalMultiplier,
              networkId: netLog,
              outcome: outcome.payoutAmount > 0 ? 'win' : 'loss',
              lostAssets,
              timestamp: outcome.timestamp,
              volumeIdr: betIdr,
              payoutIdr: payIdr
            }
          })
          .then(res => {
            if (!res) return;
            if (res.userOverride !== undefined) setUserOverride(res.userOverride);
            if (res.userStats) userStatsRef.current = res.userStats;
            if (res.slotEngineConfig) setSlotEngineConfig(res.slotEngineConfig);
          });
      }

      // History
      const entry: MahjongHistoryEntry = {
        id: outcome.id,
        timestamp: outcome.timestamp,
        currency: outcome.currency,
        betAmount: debitCost > 0 ? debitCost : activeBet,
        multiplier: outcome.totalMultiplier,
        payout: outcome.payoutAmount,
        pnl: Number((outcome.payoutAmount - debitCost).toFixed(8)),
        isWin: outcome.payoutAmount > 0,
        scatterCount: outcome.scatterCount,
        cascades: outcome.cascades.length,
        inFreeSpins: isFs,
        resultHash: outcome.resultHash,
        clientSeed: outcome.clientSeed,
        nonce: outcome.nonce
      };
      setHistory(prev => {
        const next = [entry, ...prev].slice(0, 80);
        mahjongSlotService.saveHistory(next);
        return next;
      });

      // Big / Mega / Super / Max Win Celebration Overlay
      if (
        outcome.highestWinTier === 'big' ||
        outcome.highestWinTier === 'mega' ||
        outcome.highestWinTier === 'super' ||
        outcome.highestWinTier === 'max'
      ) {
        const tier = outcome.highestWinTier;
        celebrationSkipRef.current = false;
        setWinCelebration({
          tier,
          targetAmount: outcome.payoutAmount,
          displayAmount: 0,
          multiplier: outcome.totalMultiplier
        });
        mahjongAudioService.playBigWinCelebration(tier);
        try {
          confetti({
            particleCount: tier === 'max' ? 48 : tier === 'super' ? 38 : tier === 'mega' ? 28 : 18,
            spread: 75,
            disableForReducedMotion: true,
            colors: ['#facc15', '#fbbf24', '#10b981', '#ef4444', '#fffbeb'],
            origin: { y: 0.55 }
          });
        } catch {
          // ignore
        }
        const animSteps = 20;
        for (let s = 1; s <= animSteps; s++) {
          if (!mountedRef.current || celebrationSkipRef.current) break;
          setWinCelebration(prev =>
            prev ? { ...prev, displayAmount: (outcome.payoutAmount * s) / animSteps } : null
          );
          await sleep(60);
        }
        setWinCelebration(prev =>
          prev ? { ...prev, displayAmount: outcome.payoutAmount } : null
        );
        if (!celebrationSkipRef.current) {
          await sleep(1300);
        }
        mahjongAudioService.stopCoinShower();
        if (mountedRef.current) setWinCelebration(null);
      }

      // Free Spins Trigger / Retrigger
      if (outcome.awardedFreeSpins > 0) {
        stopAutoSpin();
        mahjongAudioService.playFreeSpinsTrigger();
        NativeBridge.hapticFeedback('success');
        if (!isFs) {
          setFreeSpinsBet(activeBet);
          setFreeSpinsPlayedCount(0);
          freeSpinsTotalWinRef.current = 0;
          freeSpinsLeftRef.current = outcome.awardedFreeSpins;
          setFreeSpinsLeft(outcome.awardedFreeSpins);
          setFsIntroModal({ spins: outcome.awardedFreeSpins, scatters: outcome.scatterCount });
          isSpinningRef.current = false;
          setIsSpinning(false);
          return;
        } else {
          freeSpinsLeftRef.current += outcome.awardedFreeSpins;
          setFreeSpinsLeft(freeSpinsLeftRef.current);
          setFloatingWinTag({
            text: `+${outcome.awardedFreeSpins} ${isId ? 'PUTARAN GRATIS' : 'FREE SPINS'}!`,
            key: Date.now()
          });
          await sleep(800);
        }
      }

      isSpinningRef.current = false;
      setIsSpinning(false);

      if (isFs && freeSpinsLeftRef.current <= 0) {
        inFreeSpinsRef.current = false;
        setInFreeSpins(false);
        mahjongAudioService.playFreeSpinsSummary();
        if (musicOn && !muted) mahjongAudioService.startBgm(false);
        setFsSummaryModal({
          totalWin: freeSpinsTotalWinRef.current,
          spinsPlayed: freeSpinsPlayedCount + 1
        });
      }
    },
    [
      activeAccount?.address,
      activeNetworkId,
      applyBalanceDelta,
      betAmount,
      currencyMode,
      freeSpinsBet,
      freeSpinsPlayedCount,
      idrPerUsd,
      isId,
      musicOn,
      muted,
      nonce,
      settleGameTreasuryTransfer,
      showToast,
      speedFactor,
      stopAutoSpin
    ]
  );

  // Auto / Free Spins loop
  useEffect(() => {
    if (!isOpen || phase !== 'PLAYING' || isSpinning || fsIntroModal || fsSummaryModal || winCelebration) {
      return;
    }
    if (inFreeSpins && freeSpinsLeft > 0) {
      const t = window.setTimeout(() => {
        void runSpin({ isFreeSpinRound: true });
      }, turboMode ? 240 : 540);
      return () => window.clearTimeout(t);
    }
    if (autoSpinsLeft > 0) {
      const t = window.setTimeout(() => {
        if (autoSpinsLeftRef.current <= 0) return;
        autoSpinsLeftRef.current -= 1;
        setAutoSpinsLeft(autoSpinsLeftRef.current);
        void runSpin();
      }, turboMode ? 200 : 460);
      return () => window.clearTimeout(t);
    }
  }, [
    autoSpinsLeft,
    freeSpinsLeft,
    fsIntroModal,
    fsSummaryModal,
    inFreeSpins,
    isOpen,
    isSpinning,
    phase,
    runSpin,
    turboMode,
    winCelebration
  ]);

  if (!isOpen) return null;

  const multRail = inFreeSpins ? MAHJONG_FS_MULTIPLIERS : MAHJONG_BASE_MULTIPLIERS;
  const buyFsCost = betAmount * BUY_FS_MULT;
  const winTierTitle =
    winCelebration?.tier === 'max'
      ? 'MAX WIN'
      : winCelebration?.tier === 'super'
      ? 'SUPER WIN'
      : winCelebration?.tier === 'mega'
      ? 'MEGA WIN'
      : 'BIG WIN';

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/95 select-none">
      {/* Portrait mobile-first stage framed cleanly on desktop */}
      <div className="relative w-full h-full sm:w-[420px] sm:h-[92vh] sm:max-h-[860px] sm:rounded-3xl overflow-hidden bg-[#062922] shadow-[0_0_50px_rgba(0,0,0,0.85)] border-0 sm:border sm:border-amber-500/40 flex flex-col">
        {/* ==================== LOADING SCREEN ==================== */}
        {phase === 'LOADING' && (
          <div className="relative flex-1 flex flex-col items-center justify-between overflow-hidden">
            <MahjongDragonLoadingStage />

            <div className="relative z-10 w-full flex items-center justify-between p-3.5">
              <span className="text-[10px] font-black tracking-[0.2em] uppercase text-amber-200 drop-shadow">
                ROCKY ORIGINALS
              </span>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-black/45 border border-amber-300/35 text-amber-100 flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative z-10 px-6 text-center mt-auto mb-5 animate-divine-title">
              <div className="font-poster-display text-[40px] leading-[0.9] font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-[#fffbeb] via-[#fde047] to-[#d97706]">
                MAHJONG
              </div>
              <div className="flex items-center justify-center gap-2 mt-0.5">
                <span className="text-[20px] font-black tracking-[0.14em] text-[#fef08a]">
                  FORTUNE
                </span>
                <span className="text-[26px] font-black text-emerald-300">2</span>
              </div>
              <p className="mt-2.5 text-xs font-bold text-amber-100/95 leading-snug max-w-[290px] mx-auto">
                {isId
                  ? 'Putaran Gratis: Semua simbol Gulungan 3 berlapis Emas & berubah menjadi WILD!'
                  : 'Free Spins: All Reel-3 symbols are Gold-Plated & transform into WILD!'}
              </p>
            </div>

            <div className="relative z-10 w-full px-6 pb-8 space-y-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-100 tabular-nums">
                  <span>
                    {loadReady
                      ? isId
                        ? 'Selesai'
                        : 'Complete'
                      : isId
                      ? 'Memuat sumber daya...'
                      : 'Loading resources...'}
                  </span>
                  <span>{loadProgress}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-black/55 border border-amber-400/35 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#059669] via-[#facc15] to-[#f97316] transition-all duration-300"
                    style={{ width: `${loadProgress}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={!loadReady}
                onClick={handleStartGame}
                className={`group relative w-full min-h-[54px] rounded-2xl font-black text-[17px] tracking-[0.16em] uppercase overflow-hidden transition-all duration-150 border-2 ${
                  loadReady
                    ? 'bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] border-[#fffbeb] text-[#2d1200] animate-mj-royal-btn active:translate-y-[3px] active:scale-[0.98] cursor-pointer'
                    : 'bg-black/45 border-amber-300/20 text-amber-100/40 cursor-wait'
                }`}
              >
                {/* Inner engraved imperial rim */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-[3px] rounded-xl border pointer-events-none ${
                    loadReady ? 'border-[#78350f]/35' : 'border-white/10'
                  }`}
                />
                {/* Ornate diamond flourishes on left & right */}
                {loadReady && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute left-4 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#047857] border border-[#fef08a] shadow-sm pointer-events-none"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-4 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#047857] border border-[#fef08a] shadow-sm pointer-events-none"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-gold-shimmer pointer-events-none"
                    />
                  </>
                )}
                <span className="relative z-10 drop-shadow-[0_1px_0_rgba(255,251,235,0.75)]">
                  {isId ? 'MULAI BERMAIN' : 'GET STARTED'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== MAIN GAMEPLAY STAGE ==================== */}
        {phase === 'PLAYING' && (
          <div className="relative flex-1 flex flex-col justify-between overflow-hidden">
            {/* Temple background */}
            <img
              src={templeBgImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#03211b]/35 via-[#042b23]/22 to-[#1f0f04]/92 pointer-events-none"
            />

            {/* Living carved dragon pillar breathing glow & embers */}
            <MahjongTempleDragonsAura />

            {/* Floating ambient golden dust particles */}
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden z-10">
              {DUST_MOTES.map((m, i) => (
                <span
                  key={i}
                  className="absolute rounded-full bg-[#fde047]/70 animate-mj-dust"
                  style={
                    {
                      left: m.left,
                      bottom: m.bottom,
                      width: `${m.size}px`,
                      height: `${m.size}px`,
                      '--dur': m.dur,
                      '--dx': m.dx,
                      animationDelay: m.delay
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>

            {/* Top Header Bar with VISIBLE GameCurrencySelector (fixes stuck dropdown bug!) */}
            <div className="relative z-30 flex items-center justify-between gap-2 px-3 pt-2.5 pb-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  aria-label="Close Game"
                  onClick={() => {
                    mahjongAudioService.stopAll();
                    onClose();
                  }}
                  className="w-9 h-9 rounded-full bg-[#062922]/90 border border-amber-400/50 text-amber-100 flex items-center justify-center active:scale-95 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="leading-tight min-w-0">
                  <div className="text-[10.5px] font-black tracking-wide text-amber-200 truncate">
                    MAHJONG 2
                  </div>
                  <div className="text-[9px] font-bold text-emerald-300 tabular-nums whitespace-nowrap">
                    2000 WAYS · RTP {effectivePolicy.rtpPercent.toFixed(0)}%
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Toggle SFX"
                  onClick={toggleMute}
                  className="w-8 h-8 rounded-full bg-[#062922]/90 border border-amber-400/40 text-amber-200 flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  aria-label="Toggle Music"
                  onClick={toggleMusic}
                  className="w-8 h-8 rounded-full bg-[#062922]/90 border border-amber-400/40 text-amber-200 flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  <Music className={`w-3.5 h-3.5 ${musicOn && !muted ? 'text-emerald-300' : 'text-slate-400'}`} />
                </button>
                <button
                  type="button"
                  aria-label="Paytable"
                  onClick={() => setOverlay('paytable')}
                  className="w-8 h-8 rounded-full bg-[#062922]/90 border border-amber-400/40 text-amber-200 flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="History"
                  onClick={() => setOverlay('history')}
                  className="w-8 h-8 rounded-full bg-[#062922]/90 border border-amber-400/40 text-amber-200 flex items-center justify-center active:scale-95 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Visible Centered Currency & Balance Bar right under header — opens dropdown cleanly centered in viewport */}
            <div className="relative z-30 flex items-center justify-center px-3 pb-1">
              <GameCurrencySelector
                currencyMode={currencyMode}
                fundingSource={fundingSource}
                activeBalance={activeBalance}
                demoBalanceIdr={demoBalanceIdr}
                portfolio={walletPortfolio}
                idrPerUsd={idrPerUsd}
                isId={isId}
                isOpenMenu={showCurrencyMenu}
                disabled={isSpinning || inFreeSpins}
                accentTheme="amber"
                onToggleMenu={() => setShowCurrencyMenu(v => !v)}
                onCloseMenu={() => setShowCurrencyMenu(false)}
                onSelectCurrency={next => {
                  handleCurrencyChange(next);
                  setShowCurrencyMenu(false);
                }}
                onSelectFundingSource={src => {
                  savePreferredFundingSource(src);
                  setFundingSource(src);
                }}
                onActionWalletButton={() => {
                  setShowCurrencyMenu(false);
                  if (currencyMode === 'DEMO') {
                    setDemoBalanceIdr(DEFAULT_DEMO_IDR);
                  } else {
                    onOpenDeposit?.();
                  }
                }}
              />
            </div>

            {/* Free Spins badge */}
            {inFreeSpins && (
              <div className="relative z-20 mx-auto my-0.5 px-4 py-0.5 rounded-full bg-gradient-to-r from-[#7f1d1d] via-[#b91c1c] to-[#7f1d1d] border border-[#fde047] flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-yellow-300" />
                <span className="text-[10.5px] font-black tracking-wider text-yellow-200 uppercase tabular-nums whitespace-nowrap">
                  {isId ? 'PUTARAN GRATIS' : 'FREE SPINS'}: {freeSpinsLeft}
                </span>
              </div>
            )}

            {/* Multiplier Rail */}
            <div className="relative z-20 px-4 pb-1 flex items-center justify-center">
              <div
                className={`flex items-center justify-center gap-3.5 px-5 py-0.5 rounded-full border ${
                  inFreeSpins
                    ? 'bg-[#450a0a]/90 border-yellow-400/75'
                    : 'bg-[#052922]/90 border-amber-400/55'
                }`}
              >
                {multRail.map(m => {
                  const isActive = activeMultiplier === m;
                  return (
                    <span
                      key={m}
                      className={`font-poster-display transition-all duration-200 tabular-nums ${
                        isActive
                          ? 'text-[22px] font-black text-[#fef08a] animate-mj-mult-glow'
                          : 'text-[14px] font-bold text-amber-100/40'
                      }`}
                    >
                      ×{m}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 5-Reel 4-5-5-5-4 GPU-Accelerated Board */}
            <div
              className={`relative z-20 flex-1 min-h-0 px-2.5 flex flex-col justify-center ${
                boardShake ? 'animate-grid-shake' : ''
              }`}
            >
              {/* Floating animated cascade win callout */}
              {floatingWinTag && (
                <div
                  key={floatingWinTag.key}
                  className="absolute top-1/3 inset-x-0 z-40 flex justify-center pointer-events-none animate-mj-win-float"
                >
                  <div className="px-4 py-1 rounded-full bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] border-2 border-white text-[#2d1200] font-black text-sm shadow-xl tabular-nums whitespace-nowrap">
                    {floatingWinTag.text}
                  </div>
                </div>
              )}

              <div className="relative w-full aspect-[5/5.0] max-h-[420px] mx-auto rounded-2xl bg-[#04231d]/82 border-2 border-amber-400/70 shadow-[inset_0_0_24px_rgba(0,0,0,0.68),0_6px_18px_rgba(0,0,0,0.5)] p-1.5 flex items-center gap-[4px] transform-gpu">
                {grid.map((col, rIdx) => {
                  const isOuter = MAHJONG_REEL_HEIGHTS[rIdx] === 4;
                  const isReelSpinning = spinningReels[rIdx];
                  const isBouncingStop = stoppedBounceReels[rIdx];
                  return (
                    <div
                      key={rIdx}
                      className={`flex-1 h-full flex flex-col justify-center ${
                        isReelSpinning ? 'overflow-hidden' : 'overflow-visible'
                      } ${isOuter ? 'py-[9%]' : ''}`}
                    >
                      {isReelSpinning ? (
                        <SpinningReelStrip
                          reelIdx={rIdx}
                          fast={turboMode}
                          isAnticipation={anticipationActive}
                        />
                      ) : (
                        <div
                          className={`flex flex-col gap-[4px] w-full h-full ${
                            isBouncingStop ? 'animate-mj-reel-stop' : ''
                          }`}
                        >
                          {col.map((cell, rowIdx) => {
                            const key = `${rIdx}-${rowIdx}`;
                            return (
                              <div key={`${cell.id}_${cascadeDropKey}`} className="flex-1 min-h-0">
                                <MahjongTileArt
                                  symbol={cell.symbol}
                                  goldPlated={cell.goldPlated}
                                  isWinning={winningKeys.has(key)}
                                  isShattering={shatteringKeys.has(key)}
                                  isTransforming={transformKeys.has(key)}
                                  justTransformed={cell.justTransformed}
                                  isDropping={cascadeDropKey > 0}
                                  dropDelayMs={rIdx * 18 + (col.length - rowIdx) * 14}
                                  isScatterHighlight={scatterHighlightKeys.has(key)}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Smooth Scrolling Gold Marquee Ticker */}
              <div className="mt-1.5 mx-0.5 h-7 rounded-full bg-gradient-to-r from-[#5c1111]/95 via-[#8c1d18]/95 to-[#5c1111]/95 border border-amber-400/65 flex items-center overflow-hidden shadow-md">
                <div className="animate-mj-marquee whitespace-nowrap text-[11px] font-bold text-[#fef08a]">
                  <span>{tickerString}</span>
                  <span>{tickerString}</span>
                </div>
              </div>
            </div>

            {/* Bottom HUD & Controls */}
            <div className="relative z-20 px-3 pt-1.5 pb-3 bg-gradient-to-t from-[#160b04] via-[#261408]/95 to-transparent space-y-2">
              {/* Win / Bet strip (balance selector is cleanly visible up top!) */}
              <div className="grid grid-cols-2 gap-2 bg-[#120903]/88 border border-amber-500/35 rounded-xl px-3 py-1.5">
                <div className="flex items-center justify-between min-w-0 pr-2 border-r border-amber-500/20">
                  <span className="text-[10px] font-bold uppercase text-emerald-300/90 whitespace-nowrap">
                    {isId ? 'MENANG' : 'WIN'}
                  </span>
                  <span className="text-xs font-black text-[#fde047] font-mono tabular-nums truncate ml-1.5">
                    {roundWinDisplay > 0 ? formatMoney(roundWinDisplay) : '0'}
                  </span>
                </div>
                <div className="flex items-center justify-between min-w-0 pl-1">
                  <span className="text-[10px] font-bold uppercase text-amber-300/90 whitespace-nowrap">
                    {isId ? 'TARUHAN' : 'BET'}
                  </span>
                  <span className="text-xs font-black text-amber-200 font-mono tabular-nums truncate ml-1.5">
                    {formatMoney(inFreeSpins && freeSpinsBet > 0 ? freeSpinsBet : betAmount)}
                  </span>
                </div>
              </div>

              {/* Action Controls Row */}
              <div className="flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    setTurboMode(v => !v);
                  }}
                  className={`flex flex-col items-center justify-center w-11 h-11 rounded-full border text-[8px] font-black uppercase cursor-pointer active:scale-95 transition-colors ${
                    turboMode
                      ? 'bg-amber-500 border-yellow-200 text-[#2d1200] shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                      : 'bg-[#1c1006] border-amber-500/40 text-amber-200'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>Turbo</span>
                </button>

                <button
                  type="button"
                  disabled={isSpinning || inFreeSpins}
                  onClick={() => stepBet(-1)}
                  className="w-10 h-10 rounded-full bg-[#1c1006] border border-amber-500/45 text-amber-200 flex items-center justify-center active:scale-95 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={isSpinning && autoSpinsLeft <= 0 && !inFreeSpins}
                  onClick={() => {
                    if (autoSpinsLeft > 0) {
                      stopAutoSpin();
                      return;
                    }
                    if (!isSpinning && !inFreeSpins) {
                      void runSpin();
                    }
                  }}
                  className={`relative w-[68px] h-[68px] rounded-full flex items-center justify-center border-[3px] transition-transform active:scale-92 cursor-pointer shadow-[0_4px_20px_rgba(16,185,129,0.55)] ${
                    inFreeSpins
                      ? 'bg-gradient-to-b from-[#ef4444] via-[#b91c1c] to-[#7f1d1d] border-[#fde047]'
                      : autoSpinsLeft > 0
                      ? 'bg-gradient-to-b from-[#f59e0b] to-[#b45309] border-[#fef08a]'
                      : 'bg-gradient-to-b from-[#34d399] via-[#059669] to-[#064e3b] border-[#fde047]'
                  }`}
                >
                  {inFreeSpins ? (
                    <div className="text-center leading-none">
                      <div className="text-xl font-black text-[#fef08a] tabular-nums">{freeSpinsLeft}</div>
                      <div className="text-[8px] font-bold text-amber-100 uppercase">FREE</div>
                    </div>
                  ) : autoSpinsLeft > 0 ? (
                    <div className="flex flex-col items-center leading-none text-[#2d1200]">
                      <Square className="w-4 h-4 fill-current mb-0.5" />
                      <span className="text-[11px] font-black tabular-nums">{autoSpinsLeft}</span>
                    </div>
                  ) : (
                    <RotateCw
                      className={`w-8 h-8 text-[#fef08a] ${isSpinning ? 'animate-spin' : ''}`}
                    />
                  )}
                </button>

                <button
                  type="button"
                  disabled={isSpinning || inFreeSpins}
                  onClick={() => stepBet(1)}
                  className="w-10 h-10 rounded-full bg-[#1c1006] border border-amber-500/45 text-amber-200 flex items-center justify-center active:scale-95 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>

                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={inFreeSpins}
                    onClick={() => setOverlay('auto')}
                    className="min-w-[46px] h-[22px] px-2 rounded-full bg-[#1c1006] border border-amber-500/45 text-amber-200 text-[9px] font-black uppercase flex items-center justify-center gap-0.5 cursor-pointer disabled:opacity-40"
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    AUTO
                  </button>
                  <button
                    type="button"
                    disabled={isSpinning || inFreeSpins}
                    onClick={() => setOverlay('buy_fs')}
                    className="min-w-[46px] h-[22px] px-2 rounded-full bg-gradient-to-r from-amber-600 to-red-700 border border-yellow-300/70 text-[#fef9c3] text-[9px] font-black uppercase flex items-center justify-center cursor-pointer disabled:opacity-40"
                  >
                    BUY FS
                  </button>
                </div>
              </div>
            </div>

            {/* ==================== AUTO SPIN SELECTOR ==================== */}
            {overlay === 'auto' && (
              <div className="absolute inset-0 z-40 bg-black/75 flex items-end justify-center p-3">
                <div className="w-full bg-[#1a0f06] border-2 border-amber-400/60 rounded-2xl p-4 space-y-3 animate-slide-down">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-[#fde047] uppercase tracking-wide">
                      {isId ? 'Putar Otomatis' : 'Auto Spin'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setOverlay('none')}
                      className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {AUTO_SPIN_OPTIONS.map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setSelectedAutoCount(cnt)}
                        className={`min-h-[42px] rounded-xl font-black text-xs tabular-nums border cursor-pointer ${
                          selectedAutoCount === cnt
                            ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-[#2d1200] border-yellow-200'
                            : 'bg-[#2a170a] text-amber-100 border-amber-500/30'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOverlay('none');
                      autoSpinsLeftRef.current = selectedAutoCount;
                      setAutoSpinsLeft(selectedAutoCount);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-700 border border-yellow-200 text-white font-black uppercase tracking-wider cursor-pointer"
                  >
                    {isId ? `MULAI ${selectedAutoCount} SPIN` : `START ${selectedAutoCount} SPINS`}
                  </button>
                </div>
              </div>
            )}

            {/* ==================== BUY FREE SPINS MODAL ==================== */}
            {overlay === 'buy_fs' && (
              <div className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
                <div className="w-full bg-gradient-to-b from-[#450a0a] to-[#1a0a04] border-2 border-yellow-400/80 rounded-2xl p-5 text-center space-y-3 shadow-2xl animate-mega-win-slam">
                  <Sparkles className="w-8 h-8 text-yellow-300 mx-auto" />
                  <h4 className="text-lg font-black text-[#fde047] uppercase">
                    {isId ? 'BELI PUTARAN GRATIS' : 'BUY FREE SPINS'}
                  </h4>
                  <p className="text-xs text-amber-100/90 leading-relaxed">
                    {isId
                      ? 'Langsung picu 3+ Scatter 胡 untuk mendapatkan minimal 10 Putaran Gratis dengan semua Gulungan 3 berlapis Emas & pengganda hingga ×10!'
                      : 'Immediately land 3+ 胡 Scatters for 10+ Free Spins with ALL Reel-3 symbols Gold-Plated & multipliers up to ×10!'}
                  </p>
                  <div className="py-2 rounded-xl bg-black/45 border border-yellow-400/40 font-mono font-black text-lg text-[#fef08a] tabular-nums">
                    {formatMoney(buyFsCost)}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setOverlay('none')}
                      className="min-h-[42px] rounded-xl bg-white/10 text-amber-100 font-bold text-xs uppercase cursor-pointer"
                    >
                      {isId ? 'Batal' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOverlay('none');
                        void runSpin({ buyFs: true });
                      }}
                      className="min-h-[42px] rounded-xl bg-gradient-to-b from-yellow-300 via-amber-500 to-orange-700 text-[#2d1200] font-black text-xs uppercase cursor-pointer"
                    >
                      {isId ? 'BELI & PUTAR' : 'BUY & SPIN'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== PAYTABLE & RULES ==================== */}
            {overlay === 'paytable' && (
              <div className="absolute inset-0 z-40 bg-black/90 flex flex-col p-4 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-amber-500/30">
                  <h4 className="text-sm font-black text-[#fde047] uppercase">
                    {isId ? 'Tabel Pembayaran & Aturan' : 'Paytable & Rules'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setOverlay('none')}
                    className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-3 space-y-2.5 text-xs text-amber-100/90">
                  <div className="p-3 rounded-xl bg-[#052922] border border-emerald-500/35 space-y-1">
                    <div className="font-black text-emerald-300">
                      2000 WAYS · RTP {effectivePolicy.rtpPercent.toFixed(1)}%
                    </div>
                    <p className="text-[11px] leading-snug">
                      {isId
                        ? 'Kemenangan dibayar dari kiri ke kanan pada gulungan berurutan (4-5-5-5-4). Simbol emas di gulungan 2–4 yang menang akan berubah menjadi WILD. 3+ Scatter 胡 memicu 10 Putaran Gratis (+2 tiap tambahan Scatter).'
                        : 'Wins pay left to right on adjacent reels (4-5-5-5-4). Winning gold-plated tiles on reels 2–4 transform into WILD. 3+ 胡 Scatters trigger 10 Free Spins (+2 per extra scatter).'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {MAHJONG_SYMBOLS.filter(s => s.category !== 'wild' && s.category !== 'scatter').map(s => (
                      <div
                        key={s.id}
                        className="flex items-center gap-2 p-2 rounded-xl bg-[#122620] border border-amber-400/20"
                      >
                        <div className="w-10 h-12 shrink-0">
                          <MahjongTileArt symbol={s.id} compact />
                        </div>
                        <div className="min-w-0 leading-tight">
                          <div className="text-[10px] font-black text-amber-200 truncate">
                            {isId ? s.labelId : s.labelEn}
                          </div>
                          <div className="text-[10px] font-mono text-emerald-300 tabular-nums">
                            5: {s.pay5}× · 4: {s.pay4}× · 3: {s.pay3}×
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-amber-200/70 text-center pt-1">
                    Max Win: {MAHJONG_MAX_WIN_MULT.toLocaleString('id-ID')}× · Terintegrasi Slot Engine Admin
                  </p>
                </div>
              </div>
            )}

            {/* ==================== HISTORY ==================== */}
            {overlay === 'history' && (
              <div className="absolute inset-0 z-40 bg-black/92 flex flex-col p-4 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-amber-500/30">
                  <h4 className="text-sm font-black text-[#fde047] uppercase">
                    {isId ? 'Riwayat Putaran' : 'Spin History'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setOverlay('none')}
                    className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="py-3 space-y-2">
                  {history.length === 0 ? (
                    <div className="text-center text-xs text-amber-200/60 py-10">
                      {isId ? 'Belum ada putaran tercatat.' : 'No spins recorded yet.'}
                    </div>
                  ) : (
                    history.slice(0, 30).map(h => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-[#0e201b] border border-amber-400/20 text-[11px]"
                      >
                        <div>
                          <div className="font-bold text-white flex items-center gap-1.5">
                            <span>{h.inFreeSpins ? 'Free Spin' : 'Spin'}</span>
                            <span className="text-[10px] text-amber-300 font-mono">
                              ×{h.multiplier.toFixed(2)}
                            </span>
                          </div>
                          <div className="text-[9.5px] text-slate-400 font-mono">
                            {new Date(h.timestamp).toLocaleTimeString()} · #{h.nonce}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className={h.payout > 0 ? 'font-black text-emerald-400' : 'text-slate-400'}>
                            {h.payout > 0 ? `+${formatMoney(h.payout)}` : `-${formatMoney(h.betAmount)}`}
                          </div>
                          <div className="text-[9px] text-slate-500">{h.currency}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ==================== FREE SPINS INTRO OVERLAY ==================== */}
            {fsIntroModal && (
              <div className="absolute inset-0 z-50 bg-black/82 flex items-center justify-center p-5">
                <div className="w-full rounded-3xl bg-gradient-to-b from-[#991b1b] via-[#7f1d1d] to-[#2e0909] border-2 border-[#fde047] p-6 text-center shadow-[0_0_50px_rgba(250,204,21,0.5)] space-y-3 animate-mega-win-slam">
                  <div className="text-xs font-black tracking-[0.2em] uppercase text-yellow-200">
                    {fsIntroModal.scatters} SCATTER 胡
                  </div>
                  <div className="font-poster-display text-5xl font-black text-[#fef08a] tabular-nums">
                    {fsIntroModal.spins}
                  </div>
                  <div className="text-lg font-black uppercase tracking-wider text-white">
                    {isId ? 'PUTARAN GRATIS' : 'FREE SPINS'}
                  </div>
                  <p className="text-xs text-amber-100/90">
                    {isId
                      ? 'Pengganda naik ke ×2 ×4 ×6 ×10 · Semua Gulungan 3 berlapis Emas!'
                      : 'Multipliers boosted to ×2 ×4 ×6 ×10 · All Reel-3 tiles Gold-Plated!'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFsIntroModal(null);
                      inFreeSpinsRef.current = true;
                      setInFreeSpins(true);
                      setActiveMultiplier(MAHJONG_FS_MULTIPLIERS[0]);
                      mahjongAudioService.playGong(0.24);
                      if (musicOn && !muted) mahjongAudioService.startBgm(true);
                    }}
                    className="w-full min-h-[46px] mt-2 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] text-[#2d1200] font-black text-base uppercase tracking-wider border border-white/60 cursor-pointer"
                  >
                    {isId ? 'MULAI' : 'START'}
                  </button>
                </div>
              </div>
            )}

            {/* ==================== BIG / MEGA / SUPER / MAX WIN OVERLAY ==================== */}
            {winCelebration && (
              <div
                onClick={() => {
                  celebrationSkipRef.current = true;
                }}
                className="absolute inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-6 cursor-pointer overflow-hidden"
              >
                {/* Rotating golden sunbeam burst */}
                <div
                  aria-hidden="true"
                  className="absolute w-[520px] h-[520px] rounded-full animate-sunray-spin opacity-35 pointer-events-none"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.55) 0deg 12deg, transparent 12deg 30deg)'
                  }}
                />
                <div className="relative z-10 w-full rounded-3xl bg-gradient-to-b from-[#064e3b]/95 via-[#062922]/95 to-[#1f1004]/98 border-2 border-[#fde047] px-5 py-8 text-center shadow-[0_0_60px_rgba(250,204,21,0.75)] space-y-3 animate-mega-win-slam">
                  <div className="text-xs font-black tracking-[0.22em] uppercase text-emerald-300">
                    {winCelebration.multiplier.toFixed(1)}× BET
                  </div>
                  <div className="font-poster-display text-5xl leading-none font-black uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#fffbeb] via-[#fde047] to-[#ea580c]">
                    {winTierTitle}
                  </div>
                  <div className="text-3xl font-black font-mono text-[#fef08a] tabular-nums">
                    {formatMoney(winCelebration.displayAmount)}
                  </div>
                  <div className="text-[11px] font-bold text-amber-200/75 uppercase tracking-wider pt-2">
                    {isId ? 'Ketuk untuk lanjut' : 'Tap to continue'}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== FREE SPINS SUMMARY OVERLAY ==================== */}
            {fsSummaryModal && (
              <div className="absolute inset-0 z-50 bg-black/84 flex items-center justify-center p-5">
                <div className="w-full rounded-3xl bg-gradient-to-b from-[#065f46] via-[#042f2e] to-[#0b1f1c] border-2 border-[#fde047] p-6 text-center shadow-[0_0_55px_rgba(250,204,21,0.55)] space-y-3 animate-mega-win-slam">
                  <div className="text-xs font-black uppercase tracking-[0.2em] text-amber-200">
                    {isId ? 'TOTAL KEMENANGAN' : 'TOTAL WIN'}
                  </div>
                  <div className="text-4xl font-black font-mono text-[#fef08a] tabular-nums">
                    {formatMoney(fsSummaryModal.totalWin)}
                  </div>
                  <div className="text-xs font-bold text-emerald-200">
                    {fsSummaryModal.spinsPlayed} {isId ? 'Putaran Gratis selesai' : 'Free Spins completed'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFsSummaryModal(null)}
                    className="w-full min-h-[46px] mt-2 rounded-xl bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] text-[#2d1200] font-black text-base uppercase tracking-wider cursor-pointer"
                  >
                    {isId ? 'KLAIM & LANJUT' : 'COLLECT'}
                  </button>
                </div>
              </div>
            )}
            {/* FULL-VIEWPORT BIG Alive BaseRocky Dog Riding Golden Dragon on Scatter 胡! */}
            <MahjongScatterAscentOverlay
              triggerKey={scatterAscent.key}
              scatterCount={scatterAscent.count}
              isId={isId}
            />
          </div>
        )}
      </div>
    </div>
  );
};
