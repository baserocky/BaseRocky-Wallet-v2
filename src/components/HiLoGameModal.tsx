import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  pulseIndexService,
  USER_RTP_OVERRIDES_UPDATED_EVENT
} from '../services/pulseIndexService';
import {
  slotEngineService,
  SLOT_ENGINE_CONFIG_UPDATED_EVENT
} from '../services/slotEngineService';
import {
  AppliedAssetDeltaItem,
  AppliedAssetTarget,
  GameBetCurrency,
  WalletFundingSource,
  collectAllWalletGameAssets,
  computeRoundLostAssets,
  convertBetweenGameCurrencies,
  convertGameCurrencyToIdr,
  formatBetEquivalentPreview,
  formatGameBalanceText,
  formatGameMoneyWithUnit,
  getAvailableBalanceInCurrency,
  getFundingSourceDisplayLabel,
  getGameCurrencyMeta,
  applyMultiChainGameDelta,
  loadSavedFundingSource,
  loadSavedGameCurrency,
  ONCHAIN_GAME_OFFSETS_UPDATED_EVENT,
  roundGameCurrencyAmount,
  savePreferredFundingSource,
  savePreferredGameCurrency,
  triggerBackgroundTreasurySettlement
} from '../services/gameWalletBridge';
import {
  HiLoCard,
  HiLoChoice,
  HiLoRoundRecord,
  HiLoSeeds,
  HiLoTrailEntry,
  createRandomCardSync,
  drawControlledHiLoCard,
  drawProvablyFairHiLoCard,
  evaluateHiLoGuess,
  generateNewHiLoSeeds,
  getCardOdds,
  getCardRankLabel,
  getSuitSymbol,
  isRedSuit,
  loadHiLoHistory,
  loadHiLoSeeds,
  saveHiLoHistory,
  saveHiLoSeeds
} from '../services/hiloService';
import { ArcadeGameTarget } from './KenoGameModal';
import { NetworkId, SlotEngineConfig, UserGameRtpOverride } from '../types';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ChevronsRight,
  Coins,
  Equal,
  History,
  Layers,
  RefreshCw,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wallet,
  X
} from 'lucide-react';

interface HiLoGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: ArcadeGameTarget) => void;
}

const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;

const GAME_SWITCH_LIST: Array<{ id: ArcadeGameTarget; label: string }> = [
  { id: 'hilo', label: 'HiLo' },
  { id: 'limbo', label: 'Limbo' },
  { id: 'plinko', label: 'Plinko' },
  { id: 'keno', label: 'Keno' },
  { id: 'chicken', label: 'Chicken' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'lerocky', label: 'Le Rocky' }
];

const QUICK_CURRENCY_OPTIONS: GameBetCurrency[] = [
  'IDR',
  'DEMO',
  'USDT',
  'USDC',
  'ETH',
  'BTC',
  'SOL',
  'BROCK'
];

export const HiLoGameModal: React.FC<HiLoGameModalProps> = ({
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

  // Unified global RTP & per-user override sync
  const [slotEngineConfig, setSlotEngineConfig] = useState<SlotEngineConfig>(() =>
    slotEngineService.getConfig()
  );
  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const userOverrideRef = useRef<UserGameRtpOverride | null>(userOverride);
  userOverrideRef.current = userOverride;

  useEffect(() => {
    if (!isOpen) return;
    setSlotEngineConfig(slotEngineService.getConfig());
    setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    const onSlotUpdate = () => setSlotEngineConfig(slotEngineService.getConfig());
    const onOvUpdate = () =>
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    window.addEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, onSlotUpdate);
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    return () => {
      window.removeEventListener(SLOT_ENGINE_CONFIG_UPDATED_EVENT, onSlotUpdate);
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
        gameType: 'hilo',
        event: 'heartbeat'
      });
      if (cancelled || !res) return;
      if (res.userOverride !== undefined) setUserOverride(res.userOverride);
      if (res.slotEngineConfig) setSlotEngineConfig(res.slotEngineConfig);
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
        gameType: 'hilo',
        event: 'idle',
        activeBet: null
      });
    };
  }, [isOpen, activeAccount?.address]);

  const [currencyMode, setCurrencyMode] = useState<GameBetCurrency>(() =>
    loadSavedGameCurrency('IDR')
  );
  const [fundingSource, setFundingSource] = useState<WalletFundingSource>(() =>
    loadSavedFundingSource()
  );
  const [betInput, setBetInput] = useState<string>(() => {
    const saved = loadSavedGameCurrency('IDR');
    return String(getGameCurrencyMeta(saved).defaultBet || 1000);
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showCurrencyMenu, setShowCurrencyMenu] = useState<boolean>(false);
  const [showGameMenu, setShowGameMenu] = useState<boolean>(false);
  const [showFairnessModal, setShowFairnessModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);

  // Provably Fair seeds & history
  const [seeds, setSeeds] = useState<HiLoSeeds>(() => loadHiLoSeeds());
  const [history, setHistory] = useState<HiLoRoundRecord[]>(() => loadHiLoHistory());

  useEffect(() => {
    if (!isOpen) return;
    if (seeds.serverSeedHash.endsWith('...init')) {
      void generateNewHiLoSeeds(seeds.clientSeed).then(s => {
        if (mountedRef.current) setSeeds(s);
      });
    }
  }, [isOpen, seeds.clientSeed, seeds.serverSeedHash]);

  // Game round state
  const [currentCard, setCurrentCard] = useState<HiLoCard>(() => createRandomCardSync());
  const [trail, setTrail] = useState<HiLoTrailEntry[]>([]);
  const [isRoundActive, setIsRoundActive] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [cardAnimKey, setCardAnimKey] = useState<number>(0);
  const [cardTransitionMode, setCardTransitionMode] = useState<'idle' | 'flip' | 'skip'>('idle');
  const [exitingCard, setExitingCard] = useState<{
    id: number;
    card: HiLoCard;
    mode: 'guess' | 'skip';
  } | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const busyTimerRef = useRef<number | null>(null);
  const [lastOutcomeFlash, setLastOutcomeFlash] = useState<'win' | 'loss' | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      if (busyTimerRef.current !== null) window.clearTimeout(busyTimerRef.current);
    };
  }, []);

  const triggerCardTransition = useCallback((prevCard: HiLoCard, mode: 'guess' | 'skip') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setExitingCard({ id, card: prevCard, mode });
    setCardTransitionMode(mode === 'skip' ? 'skip' : 'flip');
    setCardAnimKey(k => k + 1);

    if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    exitTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setExitingCard(null);
      exitTimerRef.current = null;
    }, mode === 'skip' ? 370 : 410);
  }, []);

  const unlockBusyAfter = useCallback((ms: number) => {
    if (busyTimerRef.current !== null) window.clearTimeout(busyTimerRef.current);
    busyTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setIsBusy(false);
      busyTimerRef.current = null;
    }, ms);
  }, []);
  const [currentMultiplier, setCurrentMultiplier] = useState<number>(1);
  const [guessesWon, setGuessesWon] = useState<number>(0);
  const [skipsUsed, setSkipsUsed] = useState<number>(0);
  const [activeBetAmount, setActiveBetAmount] = useState<number>(0);
  const [activeRoundCurrency, setActiveRoundCurrency] = useState<GameBetCurrency>(currencyMode);
  const [roundCursor, setRoundCursor] = useState<number>(0);
  const [stakedTarget, setStakedTarget] = useState<AppliedAssetTarget | null>(null);
  const [stakedDeltas, setStakedDeltas] = useState<AppliedAssetDeltaItem[]>([]);

  const trailScrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (trailScrollRef.current) {
      trailScrollRef.current.scrollTo({
        left: trailScrollRef.current.scrollWidth,
        behavior: 'smooth'
      });
    }
  }, [trail.length]);

  // Keep initial trail synced with current card when idle & trail empty
  useEffect(() => {
    if (trail.length === 0) {
      setTrail([
        {
          id: `init_${Date.now()}`,
          card: currentCard,
          action: 'start',
          outcome: 'start',
          multiplierAfter: 1
        }
      ]);
    }
  }, [currentCard, trail.length]);

  // Audio synthesizer
  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseBufferRef = useRef<AudioBuffer | null>(null);
  const playSound = useCallback(
    (type: 'flip' | 'skip' | 'win' | 'loss' | 'cashout' | 'click') => {
      if (!soundEnabled) return;
      try {
        if (!audioCtxRef.current) {
          const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (Ctx) audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current;
        if (!ctx) return;
        if (ctx.state === 'suspended') void ctx.resume();
        const now = ctx.currentTime;

        const getNoiseBuffer = () => {
          if (noiseBufferRef.current && noiseBufferRef.current.sampleRate === ctx.sampleRate) {
            return noiseBufferRef.current;
          }
          const len = Math.floor(ctx.sampleRate * 0.45);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = buf.getChannelData(0);
          // Slightly shaped pink-ish white noise for natural glossy cardstock texture
          let last = 0;
          for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            last = last * 0.42 + white * 0.58;
            data[i] = last;
          }
          noiseBufferRef.current = buf;
          return buf;
        };

        const playCardSwipe = (opts: {
          dur: number;
          vol: number;
          fStart: number;
          fPeak: number;
          fEnd: number;
          q: number;
          delay?: number;
          flickSnap?: boolean;
        }) => {
          const t0 = now + (opts.delay || 0);
          const buf = getNoiseBuffer();

          // Main brushed-paper sliding swoosh
          const src = ctx.createBufferSource();
          src.buffer = buf;

          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.setValueAtTime(opts.q, t0);
          bp.frequency.setValueAtTime(opts.fStart, t0);
          bp.frequency.exponentialRampToValueAtTime(opts.fPeak, t0 + opts.dur * 0.42);
          bp.frequency.exponentialRampToValueAtTime(opts.fEnd, t0 + opts.dur);

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(opts.vol, t0 + opts.dur * 0.24);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);

          src.connect(bp);
          bp.connect(gain);
          gain.connect(ctx.destination);
          src.start(t0, Math.random() * 0.08);
          src.stop(t0 + opts.dur + 0.03);

          // Crisp fingertip/edge snap when peeling a card off the deck
          if (opts.flickSnap) {
            const snapSrc = ctx.createBufferSource();
            snapSrc.buffer = buf;

            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(2400, t0);
            hp.frequency.exponentialRampToValueAtTime(4200, t0 + 0.032);

            const snapGain = ctx.createGain();
            snapGain.gain.setValueAtTime(0.0001, t0);
            snapGain.gain.linearRampToValueAtTime(opts.vol * 0.55, t0 + 0.006);
            snapGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.042);

            snapSrc.connect(hp);
            hp.connect(snapGain);
            snapGain.connect(ctx.destination);
            snapSrc.start(t0, Math.random() * 0.12);
            snapSrc.stop(t0 + 0.055);
          }
        };

        const beep = (oscType: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = oscType;
          o.frequency.setValueAtTime(f0, now + delay);
          o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + delay + dur);
          g.gain.setValueAtTime(0.0001, now + delay);
          g.gain.linearRampToValueAtTime(vol, now + delay + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + delay);
          o.stop(now + delay + dur + 0.02);
        };

        if (type === 'click') beep('triangle', 480, 320, 0.05, 0.06);
        else if (type === 'flip') {
          // Outgoing toss brush + incoming card flip snap
          playCardSwipe({
            dur: 0.16,
            vol: 0.24,
            fStart: 950,
            fPeak: 3100,
            fEnd: 1350,
            q: 1.5,
            delay: 0,
            flickSnap: true
          });
          playCardSwipe({
            dur: 0.13,
            vol: 0.16,
            fStart: 1300,
            fPeak: 3600,
            fEnd: 1650,
            q: 1.9,
            delay: 0.09,
            flickSnap: false
          });
        } else if (type === 'skip') {
          // Smooth horizontal card slide across the deck
          playCardSwipe({
            dur: 0.19,
            vol: 0.25,
            fStart: 1150,
            fPeak: 2600,
            fEnd: 780,
            q: 1.35,
            delay: 0,
            flickSnap: true
          });
        } else if (type === 'win') {
          beep('triangle', 523.25, 659.25, 0.12, 0.09, 0.12);
          beep('triangle', 659.25, 783.99, 0.16, 0.09, 0.18);
        } else if (type === 'cashout') {
          beep('triangle', 523.25, 523.25, 0.12, 0.12, 0);
          beep('triangle', 659.25, 659.25, 0.12, 0.12, 0.07);
          beep('triangle', 783.99, 1046.5, 0.24, 0.14, 0.14);
        } else if (type === 'loss') {
          beep('sawtooth', 220, 95, 0.25, 0.08, 0.14);
        }
      } catch {
        // ignore audio errors
      }
    },
    [soundEnabled]
  );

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

  const walletPortfolioRef = useRef(walletPortfolio);
  walletPortfolioRef.current = walletPortfolio;
  const fundingSourceRef = useRef(fundingSource);
  fundingSourceRef.current = fundingSource;

  const applyBalanceDelta = useCallback(
    async (
      mode: GameBetCurrency,
      delta: number,
      note: string,
      preferredTarget?: AppliedAssetTarget | null
    ): Promise<{ ok: boolean; primaryTarget: AppliedAssetTarget | null; deltas: AppliedAssetDeltaItem[] }> => {
      if (mode === 'DEMO') {
        setDemoBalanceIdr(prev => Math.max(0, Math.round(prev + delta)));
        return { ok: true, primaryTarget: null, deltas: [] };
      }
      if (!activeAccount?.address) {
        return { ok: false, primaryTarget: null, deltas: [] };
      }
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
        return {
          ok: Boolean(res.ok),
          primaryTarget: res.primaryTarget || null,
          deltas: res.deltas || []
        };
      } catch (err) {
        console.warn('HiLo balance update warning:', err);
        return { ok: false, primaryTarget: null, deltas: [] };
      }
    },
    [activeAccount?.address, idrPerUsd, manualAdjustUserBalance, refreshBalances]
  );

  const parsedBet = useMemo(() => {
    const clean = betInput.replace(/,/g, '.').trim();
    const n = parseFloat(clean);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [betInput]);

  const effectiveBetForPreview = isRoundActive ? activeBetAmount : parsedBet;
  const effectiveCurrency = isRoundActive ? activeRoundCurrency : currencyMode;

  const odds = useMemo(() => getCardOdds(currentCard.rank), [currentCard.rank]);
  const currencyMeta = useMemo(() => getGameCurrencyMeta(effectiveCurrency), [effectiveCurrency]);

  const estCashoutPayout = useMemo(() => {
    if (!isRoundActive) return 0;
    return activeBetAmount * currentMultiplier;
  }, [isRoundActive, activeBetAmount, currentMultiplier]);

  const calcNextProfit = useCallback(
    (stepMult: number): number => {
      const base = isRoundActive ? activeBetAmount * currentMultiplier : parsedBet;
      return Math.max(0, base * stepMult - (isRoundActive ? activeBetAmount : parsedBet));
    },
    [isRoundActive, activeBetAmount, currentMultiplier, parsedBet]
  );

  const equivalentDisplay = useMemo(
    () => formatBetEquivalentPreview(parsedBet, currencyMode, idrPerUsd),
    [parsedBet, currencyMode, idrPerUsd]
  );

  const handleCurrencyChange = (next: GameBetCurrency) => {
    if (isRoundActive) {
      showToast({
        type: 'warning',
        title: isId ? 'Ronde Sedang Berjalan' : 'Round In Progress',
        message: isId
          ? 'Selesaikan atau Cashout ronde ini sebelum mengganti mata uang.'
          : 'Finish or Cashout the current round before switching currency.'
      });
      return;
    }
    const prev = currencyMode;
    savePreferredGameCurrency(next);
    setCurrencyMode(next);
    setActiveRoundCurrency(next);
    const meta = getGameCurrencyMeta(next);
    const converted = convertBetweenGameCurrencies(parsedBet || meta.defaultBet, prev, next, idrPerUsd);
    const rounded = roundGameCurrencyAmount(Math.max(meta.minBet, converted || meta.defaultBet), next, meta.minBet);
    setBetInput(String(rounded));
    setShowCurrencyMenu(false);
    playSound('click');
  };

  const adjustBet = (factor: 'half' | 'double' | 'max') => {
    if (isRoundActive || isBusy) return;
    playSound('click');
    NativeBridge.hapticFeedback('light');
    const meta = getGameCurrencyMeta(currencyMode);
    const base = parsedBet > 0 ? parsedBet : meta.defaultBet;
    let next = base;
    if (factor === 'half') next = base / 2;
    else if (factor === 'double') next = base * 2;
    else next = activeBalance;
    const clamped = Math.max(meta.minBet, activeBalance > 0 ? Math.min(activeBalance, next) : next);
    setBetInput(String(roundGameCurrencyAmount(clamped, currencyMode, meta.minBet)));
  };

  const pushHistoryRecord = useCallback((rec: HiLoRoundRecord) => {
    setHistory(prev => {
      const next = [rec, ...prev].slice(0, 50);
      saveHiLoHistory(next);
      return next;
    });
  }, []);

  const reportActivity = useCallback(
    (rec: HiLoRoundRecord, target: AppliedAssetTarget | null, deltas: AppliedAssetDeltaItem[]) => {
      if (!activeAccount?.address) return;
      const netLog: NetworkId = target?.networkId || (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId);
      const lostAssets =
        rec.currency !== 'DEMO'
          ? computeRoundLostAssets({
              betAmount: rec.betAmount,
              payoutAmount: rec.payout,
              currency: rec.currency,
              idrPerUsd,
              stakedDeltas: deltas,
              fallbackTarget: target
            })
          : [];
      if (lostAssets.length > 0) {
        triggerBackgroundTreasurySettlement({
          roundId: rec.id,
          userAddress: activeAccount.address,
          lostAssets,
          reason: 'HiLo Card Game',
          settleGameTreasuryTransfer
        });
      }
      const toIdr = (v: number) => convertGameCurrencyToIdr(v, rec.currency as GameBetCurrency, idrPerUsd);
      void pulseIndexService.reportGameActivity({
        userAddress: activeAccount.address,
        gameType: 'hilo',
        event: 'hilo_round',
        activeBet: null,
        settledRound: {
          id: rec.id,
          gameType: 'hilo',
          indexLabel: `HiLo (${rec.guessesWon} streak)`,
          currency: rec.currency,
          betAmount: rec.betAmount,
          payout: rec.payout,
          pnl: rec.pnl,
          multiplier: rec.multiplier,
          networkId: netLog,
          outcome: rec.outcome,
          lostAssets,
          timestamp: rec.timestamp,
          volumeIdr: rec.currency === 'DEMO' ? 0 : toIdr(rec.betAmount),
          payoutIdr: rec.currency === 'DEMO' ? 0 : toIdr(rec.payout)
        }
      });
    },
    [activeAccount?.address, activeNetworkId, idrPerUsd, settleGameTreasuryTransfer]
  );

  // Start a new HiLo round (debits stake upfront)
  const handleStartRound = async () => {
    if (isRoundActive || isBusy) return;
    const livePolicy = slotEngineService.resolveEffectiveSlotPolicy({
      userAddress: activeAccount?.address,
      gameId: 'hilo',
      userOverride: userOverrideRef.current
    });
    if (livePolicy.isBlocked) {
      showToast({
        type: 'warning',
        title: isId ? 'Akses Game Dibatasi' : 'Game Access Restricted',
        message: isId
          ? 'Akun Anda dibatasi sementara oleh admin.'
          : 'Your account is temporarily restricted by admin.'
      });
      return;
    }
    const meta = getGameCurrencyMeta(currencyMode);
    if (!Number.isFinite(parsedBet) || parsedBet < meta.minBet) {
      showToast({
        type: 'warning',
        title: isId ? 'Nominal Terlalu Kecil' : 'Bet Too Small',
        message: isId
          ? `Minimal taruhan ${formatGameMoneyWithUnit(meta.minBet, currencyMode)}.`
          : `Minimum bet is ${formatGameMoneyWithUnit(meta.minBet, currencyMode)}.`
      });
      return;
    }
    if (currencyMode !== 'DEMO' && parsedBet > activeBalance + 1e-9) {
      showToast({
        type: 'error',
        title: isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance',
        message: isId
          ? `Saldo ${currencyMode} Anda tidak mencukupi. Silakan isi saldo atau gunakan mode DEMO.`
          : `Insufficient ${currencyMode} balance. Deposit or switch to DEMO mode.`
      });
      return;
    }
    if (currencyMode === 'DEMO' && parsedBet > demoBalanceIdr) {
      showToast({
        type: 'error',
        title: isId ? 'Saldo Demo Tidak Cukup' : 'Insufficient Demo Balance',
        message: isId ? 'Kurangi jumlah taruhan Demo Anda.' : 'Lower your demo bet amount.'
      });
      return;
    }

    setIsBusy(true);
    setLastOutcomeFlash(null);
    NativeBridge.hapticFeedback('medium');

    const stakedRes = await applyBalanceDelta(
      currencyMode,
      -parsedBet,
      `HiLo Bet (${getCardRankLabel(currentCard.rank)}${getSuitSymbol(currentCard.suit)})`
    );

    if (currencyMode !== 'DEMO' && (!stakedRes.ok || stakedRes.deltas.length === 0)) {
      setIsBusy(false);
      showToast({
        type: 'error',
        title: isId ? 'Gagal Memotong Saldo' : 'Balance Debit Failed',
        message: isId
          ? 'Saldo tidak mencukupi atau gagal diperbarui. Silakan coba lagi.'
          : 'Insufficient balance or debit failed. Please try again.'
      });
      return;
    }

    playSound('flip');
    setStakedTarget(stakedRes.primaryTarget);
    setStakedDeltas(stakedRes.deltas);
    setActiveBetAmount(parsedBet);
    setActiveRoundCurrency(currencyMode);
    setCurrentMultiplier(1);
    setGuessesWon(0);
    setSkipsUsed(0);
    setRoundCursor(1);
    setTrail([
      {
        id: `start_${Date.now()}`,
        card: currentCard,
        action: 'start',
        outcome: 'start',
        multiplierAfter: 1
      }
    ]);
    setIsRoundActive(true);
    setIsBusy(false);
  };

  // Skip / change current card (free skip, keeps current multiplier & trail!)
  const handleSkipCard = async () => {
    if (isBusy) return;
    setIsBusy(true);
    playSound('skip');
    NativeBridge.hapticFeedback('light');

    const nextCursor = roundCursor + 1;
    let drawn: HiLoCard;
    if (isRoundActive) {
      const res = await drawProvablyFairHiLoCard(seeds, nextCursor);
      drawn = res.card;
      setRoundCursor(nextCursor);
      setSkipsUsed(s => s + 1);
      setTrail(prev => [
        ...prev,
        {
          id: `skip_${Date.now()}_${nextCursor}`,
          card: drawn,
          action: 'skip',
          outcome: 'skip',
          multiplierAfter: currentMultiplier
        }
      ]);
    } else {
      drawn = createRandomCardSync();
      setTrail([
        {
          id: `start_${Date.now()}`,
          card: drawn,
          action: 'start',
          outcome: 'start',
          multiplierAfter: 1
        }
      ]);
    }

    const prevCard = currentCard;
    triggerCardTransition(prevCard, 'skip');
    setCurrentCard(drawn);
    setLastOutcomeFlash(null);
    unlockBusyAfter(220);
  };

  // Predict Higher / Same / Lower (when idle, auto-starts round on tap just like instant HiLo!)
  const handleGuess = async (choice: HiLoChoice) => {
    if (isBusy) return;

    let roundBet = activeBetAmount;
    let roundCur = activeRoundCurrency;
    let roundTarget = stakedTarget;
    let roundDeltas = stakedDeltas;
    let baseMult = currentMultiplier;
    let baseStreak = guessesWon;
    let baseSkips = skipsUsed;
    let cursorToUse = roundCursor + 1;
    let baseTrail = trail;
    const prevCard = currentCard;

    // Auto-start round if user taps Higher/Same/Lower directly
    if (!isRoundActive) {
      const startPolicy = slotEngineService.resolveEffectiveSlotPolicy({
        userAddress: activeAccount?.address,
        gameId: 'hilo',
        userOverride: userOverrideRef.current
      });
      if (startPolicy.isBlocked) {
        showToast({
          type: 'warning',
          title: isId ? 'Akses Game Dibatasi' : 'Game Access Restricted',
          message: isId
            ? 'Akun Anda dibatasi sementara oleh admin.'
            : 'Your account is temporarily restricted by admin.'
        });
        return;
      }
      const meta = getGameCurrencyMeta(currencyMode);
      if (!Number.isFinite(parsedBet) || parsedBet < meta.minBet) {
        showToast({
          type: 'warning',
          title: isId ? 'Nominal Terlalu Kecil' : 'Bet Too Small',
          message: isId
            ? `Minimal taruhan ${formatGameMoneyWithUnit(meta.minBet, currencyMode)}.`
            : `Minimum bet is ${formatGameMoneyWithUnit(meta.minBet, currencyMode)}.`
        });
        return;
      }
      if (currencyMode !== 'DEMO' && parsedBet > activeBalance + 1e-9) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance',
          message: isId
            ? `Saldo ${currencyMode} Anda tidak mencukupi. Isi saldo atau gunakan mode DEMO.`
            : `Insufficient ${currencyMode} balance. Deposit or switch to DEMO mode.`
        });
        return;
      }
      if (currencyMode === 'DEMO' && parsedBet > demoBalanceIdr) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo Demo Tidak Cukup' : 'Insufficient Demo Balance',
          message: isId ? 'Kurangi jumlah taruhan Demo Anda.' : 'Lower your demo bet amount.'
        });
        return;
      }

      setIsBusy(true);
      const stakedRes = await applyBalanceDelta(
        currencyMode,
        -parsedBet,
        `HiLo Bet (${getCardRankLabel(prevCard.rank)}${getSuitSymbol(prevCard.suit)})`
      );
      if (currencyMode !== 'DEMO' && (!stakedRes.ok || stakedRes.deltas.length === 0)) {
        setIsBusy(false);
        showToast({
          type: 'error',
          title: isId ? 'Gagal Memotong Saldo' : 'Balance Debit Failed',
          message: isId
            ? 'Saldo tidak mencukupi atau gagal diperbarui. Silakan coba lagi.'
            : 'Insufficient balance or debit failed. Please try again.'
        });
        return;
      }

      roundBet = parsedBet;
      roundCur = currencyMode;
      roundTarget = stakedRes.primaryTarget;
      roundDeltas = stakedRes.deltas;
      baseMult = 1;
      baseStreak = 0;
      baseSkips = 0;
      cursorToUse = 1;
      baseTrail = [
        {
          id: `start_${Date.now()}`,
          card: prevCard,
          action: 'start',
          outcome: 'start',
          multiplierAfter: 1
        }
      ];

      setStakedTarget(roundTarget);
      setStakedDeltas(roundDeltas);
      setActiveBetAmount(roundBet);
      setActiveRoundCurrency(roundCur);
      setIsRoundActive(true);
    } else {
      setIsBusy(true);
    }

    const livePolicy = slotEngineService.resolveEffectiveSlotPolicy({
      userAddress: activeAccount?.address,
      gameId: 'hilo',
      userOverride: userOverrideRef.current
    });
    const opt = getCardOdds(prevCard.rank)[choice];
    const { card: drawn } = await drawControlledHiLoCard({
      seeds,
      cursor: cursorToUse,
      currentCard: prevCard,
      choice,
      controlMode: livePolicy.controlMode,
      rtpPercent: livePolicy.rtpPercent
    });
    const isWin = evaluateHiLoGuess(prevCard, drawn, choice);

    playSound('flip');
    triggerCardTransition(prevCard, 'guess');
    setCurrentCard(drawn);
    setRoundCursor(cursorToUse);

    if (isWin) {
      const nextMult = Math.max(1.01, Math.floor(baseMult * opt.stepMultiplier * 100) / 100);
      playSound('win');
      NativeBridge.hapticFeedback('light');
      setCurrentMultiplier(nextMult);
      setGuessesWon(baseStreak + 1);
      setLastOutcomeFlash('win');
      setTrail([
        ...baseTrail,
        {
          id: `win_${Date.now()}_${cursorToUse}`,
          card: drawn,
          action: choice,
          outcome: 'win',
          multiplierAfter: nextMult,
          stepMultiplier: opt.stepMultiplier
        }
      ]);
      window.setTimeout(() => mountedRef.current && setLastOutcomeFlash(null), 620);
    } else {
      // Lost round! Balance already debited upfront. Advance nonce and log round.
      playSound('loss');
      NativeBridge.hapticFeedback('error');
      setLastOutcomeFlash('loss');
      setTrail([
        ...baseTrail,
        {
          id: `loss_${Date.now()}_${cursorToUse}`,
          card: drawn,
          action: choice,
          outcome: 'loss',
          multiplierAfter: 0,
          stepMultiplier: opt.stepMultiplier
        }
      ]);

      const nextSeeds = { ...seeds, nonce: seeds.nonce + 1 };
      setSeeds(nextSeeds);
      saveHiLoSeeds(nextSeeds);

      const rec: HiLoRoundRecord = {
        id: `hilo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        currency: roundCur,
        betAmount: roundBet,
        multiplier: 0,
        payout: 0,
        pnl: -roundBet,
        outcome: 'loss',
        guessesWon: baseStreak,
        skipsUsed: baseSkips,
        startCard: baseTrail[0]?.card || prevCard,
        lastCard: drawn
      };
      pushHistoryRecord(rec);
      reportActivity(rec, roundTarget, roundDeltas);

      setIsRoundActive(false);
      setCurrentMultiplier(1);
      setGuessesWon(0);
      setSkipsUsed(0);
      setStakedTarget(null);
      setStakedDeltas([]);
    }

    unlockBusyAfter(260);
  };

  // Cashout current multiplier winnings
  const handleCashout = async () => {
    if (!isRoundActive || isBusy || guessesWon < 1) return;
    setIsBusy(true);

    const payout = Math.round(activeBetAmount * currentMultiplier * 1e6) / 1e6;
    const creditRes = await applyBalanceDelta(
      activeRoundCurrency,
      payout,
      `HiLo Cashout ${currentMultiplier.toFixed(2)}×`,
      stakedTarget
    );

    if (activeRoundCurrency !== 'DEMO' && !creditRes.ok) {
      setIsBusy(false);
      showToast({
        type: 'error',
        title: isId ? 'Gagal Cashout' : 'Cashout Failed',
        message: isId ? 'Terjadi kendala saat mengkredit saldo. Coba lagi.' : 'Could not credit payout. Please try again.'
      });
      return;
    }

    playSound('cashout');
    NativeBridge.hapticFeedback('success');
    if (currentMultiplier >= 2.5) {
      try {
        confetti({
          particleCount: 30,
          spread: 65,
          disableForReducedMotion: true,
          origin: { y: 0.45 },
          colors: ['#00e701', '#06b6d4', '#f59e0b', '#ffffff']
        });
      } catch {
        // ignore
      }
    }

    const nextSeeds = { ...seeds, nonce: seeds.nonce + 1 };
    setSeeds(nextSeeds);
    saveHiLoSeeds(nextSeeds);

    const rec: HiLoRoundRecord = {
      id: `hilo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      currency: activeRoundCurrency,
      betAmount: activeBetAmount,
      multiplier: currentMultiplier,
      payout,
      pnl: payout - activeBetAmount,
      outcome: 'win',
      guessesWon,
      skipsUsed,
      startCard: trail[0]?.card || currentCard,
      lastCard: currentCard
    };
    pushHistoryRecord(rec);
    reportActivity(rec, stakedTarget, stakedDeltas);

    showToast({
      type: 'success',
      title: isId
        ? `Cashout ${currentMultiplier.toFixed(2).replace('.', ',')}×!`
        : `Cashed Out ${currentMultiplier.toFixed(2)}×!`,
      message: `+${formatGameMoneyWithUnit(payout, activeRoundCurrency)}`
    });

    setIsRoundActive(false);
    setCurrentMultiplier(1);
    setGuessesWon(0);
    setSkipsUsed(0);
    setStakedTarget(null);
    setStakedDeltas([]);
    setIsBusy(false);
  };

  if (!isOpen) return null;

  const isRed = isRedSuit(currentCard.suit);
  const rankText = getCardRankLabel(currentCard.rank);
  const suitGlyph = getSuitSymbol(currentCard.suit);
  const fmtMult = (m: number) => `${m.toFixed(2).replace('.', isId ? ',' : '.')}×`;
  const fmtPct = (p: string) => `${isId ? p.replace('.', ',') : p}%`;
  const fmtVal = (val: number) => formatGameBalanceText(val, effectiveCurrency);

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0b1720] text-white overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top,12px))] pb-2.5 bg-[#10202b] border-b border-[#1d3242]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isRoundActive) {
                showToast({
                  type: 'warning',
                  title: isId ? 'Ronde Aktif' : 'Active Round',
                  message: isId ? 'Cashout atau selesaikan ronde sebelum keluar.' : 'Cashout or finish the round before closing.'
                });
                return;
              }
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-[#182d3b] hover:bg-[#213b4c] flex items-center justify-center text-slate-200 shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowGameMenu(v => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#182d3b] hover:bg-[#213b4c] text-xs font-extrabold tracking-tight"
            >
              <span className="text-white">HiLo</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {showGameMenu && onSwitchGame && (
              <div className="absolute left-0 mt-1.5 w-36 rounded-xl bg-[#132634] border border-[#243f52] shadow-2xl py-1 z-30">
                {GAME_SWITCH_LIST.map(g => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setShowGameMenu(false);
                      if (g.id !== 'hilo') onSwitchGame(g.id);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-bold ${
                      g.id === 'hilo'
                        ? 'text-[#00e701] bg-[#1a3446]'
                        : 'text-slate-200 hover:bg-[#1a3446]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Balance Pill */}
        <button
          type="button"
          onClick={() => setShowCurrencyMenu(v => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0b1720] border border-[#243f52] hover:border-[#00f0ff]/60 transition-colors min-w-0 max-w-[180px]"
        >
          <span className="text-[11px] font-bold text-[#00f0ff] shrink-0">{currencyMode}</span>
          <span className="text-xs font-mono font-bold text-white truncate">
            {formatGameBalanceText(activeBalance, currencyMode)}
          </span>
          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
        </button>

        {/* Right Utility Icons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled(v => !v)}
            className="w-9 h-9 rounded-xl bg-[#182d3b] hover:bg-[#213b4c] flex items-center justify-center text-slate-300"
            aria-label="Sound"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="w-9 h-9 rounded-xl bg-[#182d3b] hover:bg-[#213b4c] flex items-center justify-center text-slate-300"
            aria-label="History"
          >
            <History className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 max-w-md w-full mx-auto pb-[max(1.25rem,env(safe-area-inset-bottom,16px))]">
        {/* 1. Card Sequence History Trail */}
        <div className="rounded-2xl bg-[#0f212e] border border-[#1d3343] p-2.5">
          <div
            ref={trailScrollRef}
            className="flex items-start gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            {trail.map((item, idx) => {
              const red = isRedSuit(item.card.suit);
              const isStart = idx === 0;
              const isSkip = item.outcome === 'skip';
              const isLoss = item.outcome === 'loss';

              const isNewest = idx === trail.length - 1 && trail.length > 1;

              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-1.5 shrink-0 ${isNewest ? 'animate-hilo-trail-pop' : ''}`}
                >
                  {!isStart && (
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shadow ${
                        isSkip
                          ? 'bg-white text-amber-500'
                          : isLoss
                          ? 'bg-rose-500 text-white'
                          : 'bg-white text-emerald-600'
                      }`}
                    >
                      {isSkip ? (
                        <ChevronsRight className="w-3.5 h-3.5" />
                      ) : item.action === 'higher' ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : item.action === 'lower' ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <Equal className="w-3 h-3" />
                      )}
                    </div>
                  )}

                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`relative w-11 h-14 rounded-lg bg-white flex flex-col items-start justify-between p-1 shadow ${
                        isSkip ? 'opacity-55' : ''
                      } ${isLoss ? 'ring-2 ring-rose-500' : ''}`}
                    >
                      <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 px-1 rounded bg-[#0f212e] border border-[#2a4559] text-[8px] font-mono font-bold text-slate-200 leading-tight">
                        {idx + 1}
                      </span>
                      <span className={`text-xs font-black leading-none mt-0.5 ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                        {getCardRankLabel(item.card.rank)}
                      </span>
                      <span className={`text-sm leading-none self-center mb-0.5 ${red ? 'text-rose-600' : 'text-slate-900'}`}>
                        {getSuitSymbol(item.card.suit)}
                      </span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold leading-none whitespace-nowrap ${
                        isStart
                          ? 'bg-[#213746] text-slate-200'
                          : isSkip
                          ? 'bg-[#213746] text-amber-300'
                          : isLoss
                          ? 'bg-rose-500/90 text-white'
                          : 'bg-[#00e701] text-[#052e05]'
                      }`}
                    >
                      {isStart
                        ? isId
                          ? 'Mulai'
                          : 'Start'
                        : isSkip
                        ? 'Skip'
                        : isLoss
                        ? fmtMult(0)
                        : fmtMult(item.multiplierAfter)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Main HiLo Table */}
        <div
          className={`rounded-2xl bg-[#0f212e] border transition-colors p-4 ${
            lastOutcomeFlash === 'win'
              ? 'border-[#00e701]/70'
              : lastOutcomeFlash === 'loss'
              ? 'border-rose-500/80'
              : 'border-[#1d3343]'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            {/* Left K <-> A Scale */}
            <div className="flex flex-col items-center justify-between h-44 py-1 text-xs font-extrabold text-slate-400 select-none shrink-0 w-5">
              <span className={currentCard.rank === 13 ? 'text-amber-400' : ''}>K</span>
              <div className="flex-1 w-[2px] my-1.5 bg-gradient-to-b from-slate-500/70 via-slate-600/30 to-slate-500/70 relative flex flex-col justify-between items-center">
                <ChevronUp className="w-3.5 h-3.5 -mt-1.5 text-slate-400" />
                <div
                  className="w-2.5 h-2.5 rounded-full bg-[#00f0ff] border-2 border-[#0f212e] transition-all duration-300"
                  style={{
                    position: 'absolute',
                    top: `${((13 - currentCard.rank) / 12) * 100}%`,
                    transform: 'translateY(-50%)'
                  }}
                />
                <ChevronDown className="w-3.5 h-3.5 -mb-1.5 text-slate-400" />
              </div>
              <span className={currentCard.rank === 1 ? 'text-violet-400' : ''}>A</span>
            </div>

            {/* Center Stacked White Playing Card */}
            <div className="flex flex-col items-center gap-3 flex-1 min-w-0">
              <div className="relative w-[124px] h-[176px] hilo-card-stage">
                {/* Stacked Deck Layers */}
                <div className="absolute inset-x-0 top-3 -bottom-2 rounded-2xl bg-slate-300/70 border border-slate-400/40" />
                <div className="absolute inset-x-0 top-2 -bottom-1 rounded-2xl bg-slate-200/85 border border-slate-300/60" />
                <div className="absolute inset-x-0 top-1 bottom-0 rounded-2xl bg-slate-100 border border-slate-200" />

                {/* Active Top Card (outer wrapper handles win glow / loss shake without clobbering 3D flip) */}
                <div
                  key={`wrap_${cardAnimKey}`}
                  className={`absolute inset-0 z-10 rounded-2xl ${
                    lastOutcomeFlash === 'win'
                      ? 'animate-hilo-win-glow'
                      : lastOutcomeFlash === 'loss'
                      ? 'animate-hilo-loss-shake'
                      : ''
                  }`}
                >
                  <div
                    className={`relative w-full h-full hilo-card-3d ${
                      cardTransitionMode === 'flip'
                        ? 'animate-hilo-flip-in'
                        : cardTransitionMode === 'skip'
                        ? 'animate-hilo-rise-in'
                        : ''
                    }`}
                  >
                    {/* Card Front Face */}
                    <div
                      className={`hilo-face-front absolute inset-0 rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col items-start justify-between p-3.5 transition-shadow duration-200 ${
                        lastOutcomeFlash === 'win'
                          ? 'ring-4 ring-[#00e701]/75'
                          : lastOutcomeFlash === 'loss'
                          ? 'ring-4 ring-rose-500/80'
                          : ''
                      }`}
                    >
                      <div className="flex flex-col items-center leading-none">
                        <span className={`text-4xl font-black tracking-tight ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                          {rankText}
                        </span>
                      </div>
                      <div className="w-full flex items-center justify-center flex-1">
                        <span className={`text-6xl leading-none select-none ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
                          {suitGlyph}
                        </span>
                      </div>
                    </div>

                    {/* Card Back Face (visible during 3D Y-axis flip) */}
                    <div className="hilo-face-back absolute inset-0 rounded-2xl border-2 border-cyan-400/50 shadow-2xl overflow-hidden hilo-card-back-pattern flex items-center justify-center p-2.5">
                      <div className="w-full h-full rounded-xl border border-cyan-300/35 flex items-center justify-center bg-[#0f212e]/45">
                        <div className="w-11 h-11 rounded-lg border-2 border-cyan-400/60 bg-cyan-500/10 rotate-45 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.3)]">
                          <span className="-rotate-45 text-cyan-300 font-black text-base tracking-tighter">
                            BR
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Flying Outgoing Previous Card Overlay */}
                {exitingCard && (
                  <div
                    key={`exit_${exitingCard.id}`}
                    className={`pointer-events-none absolute inset-0 z-20 rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col items-start justify-between p-3.5 ${
                      exitingCard.mode === 'skip'
                        ? 'animate-hilo-exit-skip'
                        : 'animate-hilo-exit-guess'
                    }`}
                    aria-hidden="true"
                  >
                    <div className="flex flex-col items-center leading-none">
                      <span
                        className={`text-4xl font-black tracking-tight ${
                          isRedSuit(exitingCard.card.suit) ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {getCardRankLabel(exitingCard.card.rank)}
                      </span>
                    </div>
                    <div className="w-full flex items-center justify-center flex-1">
                      <span
                        className={`text-6xl leading-none select-none ${
                          isRedSuit(exitingCard.card.suit) ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {getSuitSymbol(exitingCard.card.suit)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Deck Fairness & Skip Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFairnessModal(true)}
                  className="w-11 h-9 rounded-lg bg-[#213746] hover:bg-[#2a4557] flex items-center justify-center text-slate-300 transition-colors"
                  title={isId ? 'Provably Fair' : 'Provably Fair'}
                >
                  <Layers className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleSkipCard()}
                  className="w-11 h-9 rounded-lg bg-[#213746] hover:bg-[#2a4557] flex items-center justify-center text-white transition-colors disabled:opacity-50"
                  title={isId ? 'Ganti Kartu (Skip)' : 'Skip Card'}
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right Prediction Buttons (Higher / Same / Lower) */}
            <div className="flex flex-col gap-2 w-[132px] shrink-0">
              {/* Higher / Same on King */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGuess('higher')}
                className="relative w-full min-h-[66px] pt-4 pb-2.5 px-2 bg-[#233745] hover:bg-[#2b4252] active:scale-[0.97] border-2 border-amber-500 rounded-xl rounded-t-2xl flex flex-col items-center justify-center gap-0.5 transition-all shadow-lg shadow-amber-500/10 disabled:opacity-50"
                style={{
                  clipPath: 'polygon(50% 0%, 100% 24%, 100% 100%, 0% 100%, 0% 24%)'
                }}
              >
                <span className="text-[11px] font-bold text-white leading-tight text-center">
                  {isId ? odds.higher.labelId : odds.higher.labelEn}
                </span>
                <span className="flex items-center gap-1 text-xs font-mono font-extrabold text-amber-300">
                  <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                  {fmtPct(odds.higher.probabilityPct)}
                </span>
              </button>

              {/* Same */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGuess('same')}
                className="w-full min-h-[46px] py-2 px-2 bg-[#233745] hover:bg-[#2b4252] active:scale-[0.97] border-2 border-cyan-500 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-cyan-500/10 disabled:opacity-50"
              >
                <span className="text-[11px] font-bold text-white">
                  {isId ? odds.same.labelId : odds.same.labelEn}
                </span>
                <Equal className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-xs font-mono font-extrabold text-cyan-300">
                  {fmtPct(odds.same.probabilityPct)}
                </span>
              </button>

              {/* Lower / Same on Ace */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGuess('lower')}
                className="relative w-full min-h-[66px] pt-2.5 pb-4 px-2 bg-[#233745] hover:bg-[#2b4252] active:scale-[0.97] border-2 border-violet-500 rounded-xl rounded-b-2xl flex flex-col items-center justify-center gap-0.5 transition-all shadow-lg shadow-violet-500/10 disabled:opacity-50"
                style={{
                  clipPath: 'polygon(0% 0%, 100% 0%, 100% 76%, 50% 100%, 0% 76%)'
                }}
              >
                <span className="text-[11px] font-bold text-white leading-tight text-center">
                  {isId ? odds.lower.labelId : odds.lower.labelEn}
                </span>
                <span className="flex items-center gap-1 text-xs font-mono font-extrabold text-violet-300">
                  <ChevronDown className="w-3.5 h-3.5 text-violet-400" />
                  {fmtPct(odds.lower.probabilityPct)}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Potential Profit Breakdown (Clean 3-Column Layout — No Overlap) */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#0f212e] border border-[#1d3343] p-2.5">
          {[
            {
              key: 'higher' as const,
              icon: <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />,
              mult: odds.higher.stepMultiplier,
              profit: calcNextProfit(odds.higher.stepMultiplier),
              color: 'text-amber-300'
            },
            {
              key: 'same' as const,
              icon: <Equal className="w-3 h-3 text-cyan-400 shrink-0" />,
              mult: odds.same.stepMultiplier,
              profit: calcNextProfit(odds.same.stepMultiplier),
              color: 'text-cyan-300'
            },
            {
              key: 'lower' as const,
              icon: <ArrowDown className="w-3 h-3 text-violet-400 shrink-0" />,
              mult: odds.lower.stepMultiplier,
              profit: calcNextProfit(odds.lower.stepMultiplier),
              color: 'text-violet-300'
            }
          ].map(col => (
            <div key={col.key} className="min-w-0 space-y-1">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                {col.icon}
                <span className={`font-mono font-bold truncate ${col.color}`}>{fmtMult(col.mult)}</span>
              </div>
              <div className="rounded-lg bg-[#0b1720] border border-[#1f3444] px-2 py-1.5 text-[11px] font-mono font-bold text-white truncate text-center">
                {fmtVal(col.profit)}
              </div>
            </div>
          ))}
        </div>

        {/* 4. Primary Action Buttons */}
        <div className="space-y-2">
          {isRoundActive ? (
            <button
              type="button"
              disabled={isBusy || guessesWon < 1}
              onClick={() => void handleCashout()}
              className={`w-full min-h-[48px] py-3 px-4 rounded-xl font-extrabold text-sm transition-all flex items-center justify-center gap-2 ${
                guessesWon >= 1
                  ? 'bg-[#00e701] hover:bg-[#19f11a] text-[#052e05] shadow-lg shadow-[#00e701]/20 active:scale-[0.98]'
                  : 'bg-[#1c3a54] text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>{isId ? 'Cashout' : 'Cashout'}</span>
              {guessesWon >= 1 && (
                <span className="font-mono">
                  · {fmtMult(currentMultiplier)} · {formatGameMoneyWithUnit(estCashoutPayout, activeRoundCurrency)}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleStartRound()}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#00e701] hover:bg-[#19f11a] active:scale-[0.98] text-[#052e05] font-extrabold text-sm shadow-lg shadow-[#00e701]/20 transition-all disabled:opacity-50"
            >
              {isId ? 'Mulai Taruhan' : 'Bet'}
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleSkipCard()}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#213746] hover:bg-[#2a4557] text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <span>{isId ? 'Ganti Kartu' : 'Skip Card'}</span>
            <ChevronsRight className="w-4 h-4 text-slate-300" />
          </button>
        </div>

        {/* 5. Bet Amount & Wallet Source Controls */}
        <div className="rounded-2xl bg-[#0f212e] border border-[#1d3343] p-3.5 space-y-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300">
              {isId ? 'Jumlah Taruhan' : 'Bet Amount'}
            </span>
            <span className="font-mono text-slate-400">{equivalentDisplay || currencyMeta.label}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <input
                type="number"
                inputMode="decimal"
                disabled={isRoundActive}
                value={isRoundActive ? String(activeBetAmount) : betInput}
                onChange={e => setBetInput(e.target.value)}
                className="w-full bg-[#0b1720] border border-[#243f52] rounded-xl py-2.5 pl-3 pr-14 text-sm font-mono font-bold text-white focus:outline-none focus:border-[#00f0ff] disabled:opacity-60"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#00f0ff]">
                {effectiveCurrency}
              </span>
            </div>
            {(['half', 'double', 'max'] as const).map(op => (
              <button
                key={op}
                type="button"
                disabled={isRoundActive || isBusy}
                onClick={() => adjustBet(op)}
                className="min-h-[42px] px-2.5 rounded-xl bg-[#182d3b] hover:bg-[#233d4f] text-[11px] font-extrabold text-slate-200 border border-[#243f52] disabled:opacity-50"
              >
                {op === 'half' ? '½' : op === 'double' ? '2×' : 'MAX'}
              </button>
            ))}
          </div>

          {/* Active Round Summary / Source */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-[#1b2e3d]">
            <span className="flex items-center gap-1.5 truncate">
              <Wallet className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
              <span className="truncate">
                {getFundingSourceDisplayLabel(fundingSource, walletPortfolio, isId)}
              </span>
            </span>
            {isRoundActive ? (
              <span className="font-mono font-bold text-[#00e701] shrink-0">
                {guessesWon}× streak · {fmtMult(currentMultiplier)}
              </span>
            ) : (
              onOpenDeposit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDeposit();
                  }}
                  className="text-[#00f0ff] font-bold shrink-0"
                >
                  + {isId ? 'Isi Saldo' : 'Deposit'}
                </button>
              )
            )}
          </div>
        </div>
      </main>

      {/* Currency & Source Modal */}
      {showCurrencyMenu && (
        <div
          className="fixed inset-0 z-[80] bg-black/82 flex items-end justify-center"
          onClick={() => setShowCurrencyMenu(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-[#10202b] border-t border-[#243f52] p-4 pb-[max(1.5rem,env(safe-area-inset-bottom,16px))] space-y-4 max-h-[80vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#00f0ff]" />
                {isId ? 'Pilih Mata Uang Taruhan' : 'Select Bet Currency'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCurrencyMenu(false)}
                className="p-1.5 rounded-lg bg-[#182d3b] text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {QUICK_CURRENCY_OPTIONS.map(cur => {
                const bal = getAvailableBalanceInCurrency({
                  portfolio: walletPortfolio,
                  fundingSource,
                  betCurrency: cur,
                  demoBalanceIdr,
                  idrPerUsd
                });
                const active = currencyMode === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => handleCurrencyChange(cur)}
                    className={`p-2 rounded-xl border text-center transition-all ${
                      active
                        ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white'
                        : 'bg-[#0b1720] border-[#1f3444] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{cur}</div>
                    <div className="text-[9px] font-mono text-slate-400 truncate mt-0.5">
                      {formatGameBalanceText(bal, cur)}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-slate-400">
                {isId ? 'Sumber Saldo Dompet' : 'Wallet Funding Source'}
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    savePreferredFundingSource('ALL_NETWORKS');
                    setFundingSource('ALL_NETWORKS');
                    setShowCurrencyMenu(false);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl border text-left text-xs font-bold flex items-center justify-between ${
                    fundingSource === 'ALL_NETWORKS'
                      ? 'bg-[#00f0ff]/10 border-[#00f0ff]/60 text-white'
                      : 'bg-[#0b1720] border-[#1f3444] text-slate-300'
                  }`}
                >
                  <span>{isId ? 'Semua Jaringan + Off-Chain IDR' : 'All Networks + Off-Chain IDR'}</span>
                </button>
                {walletPortfolio.positiveAssets.slice(0, 8).map(asset => (
                  <button
                    key={asset.key}
                    type="button"
                    onClick={() => {
                      savePreferredFundingSource(asset.key);
                      setFundingSource(asset.key);
                      setShowCurrencyMenu(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl border text-left text-xs flex items-center justify-between ${
                      fundingSource === asset.key
                        ? 'bg-[#00f0ff]/10 border-[#00f0ff]/60 text-white'
                        : 'bg-[#0b1720] border-[#1f3444] text-slate-300'
                    }`}
                  >
                    <span className="font-bold">
                      {asset.symbol} <span className="text-slate-400 font-normal">· {asset.networkName}</span>
                    </span>
                    <span className="font-mono font-bold text-emerald-400">
                      {asset.amount.toLocaleString('en-US', { maximumFractionDigits: asset.symbol === 'IDR' ? 0 : 4 })}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Provably Fair Modal */}
      {showFairnessModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/82 flex items-center justify-center p-4"
          onClick={() => setShowFairnessModal(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#10202b] border border-[#243f52] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#00e701]" />
                Provably Fair (SHA-256)
              </h3>
              <button
                type="button"
                onClick={() => setShowFairnessModal(false)}
                className="p-1.5 rounded-lg bg-[#182d3b] text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-[11px]">
              <div>
                <div className="text-slate-400 mb-0.5">Server Seed Hash</div>
                <div className="p-2 rounded-lg bg-[#0b1720] border border-[#1f3444] font-mono text-[10px] break-all text-cyan-300">
                  {seeds.serverSeedHash}
                </div>
              </div>
              <div>
                <div className="text-slate-400 mb-0.5">Client Seed</div>
                <div className="p-2 rounded-lg bg-[#0b1720] border border-[#1f3444] font-mono text-[10px] break-all text-white">
                  {seeds.clientSeed}
                </div>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#0b1720] border border-[#1f3444]">
                <span className="text-slate-400">Nonce</span>
                <span className="font-mono font-bold text-white">{seeds.nonce}</span>
              </div>
            </div>
            <button
              type="button"
              disabled={isRoundActive}
              onClick={async () => {
                const next = await generateNewHiLoSeeds();
                setSeeds(next);
                showToast({
                  type: 'success',
                  title: isId ? 'Seed Diperbarui' : 'Seeds Rotated',
                  message: isId ? 'Pasangan seed SHA-256 baru aktif.' : 'New SHA-256 seed pair active.'
                });
              }}
              className="w-full py-2.5 rounded-xl bg-[#213746] hover:bg-[#2a4557] text-xs font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {isId ? 'Acak Seed Baru' : 'Rotate Seed Pair'}
            </button>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/82 flex items-end justify-center"
          onClick={() => setShowHistoryModal(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-[#10202b] border-t border-[#243f52] p-4 pb-[max(1.5rem,env(safe-area-inset-bottom,16px))] space-y-3 max-h-[75vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#00f0ff]" />
                {isId ? 'Riwayat Ronde HiLo' : 'HiLo Round History'}
              </h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1.5 rounded-lg bg-[#182d3b] text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {history.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {isId ? 'Belum ada riwayat permainan HiLo.' : 'No HiLo rounds played yet.'}
              </div>
            ) : (
              <div className="divide-y divide-[#1b2e3d]">
                {history.map(r => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <span className="font-mono">
                          {getCardRankLabel(r.startCard.rank)}{getSuitSymbol(r.startCard.suit)} → {getCardRankLabel(r.lastCard.rank)}{getSuitSymbol(r.lastCard.suit)}
                        </span>
                        <span className="text-[10px] text-slate-400">· {r.guessesWon} streak</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {formatGameMoneyWithUnit(r.betAmount, r.currency)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-mono font-extrabold ${r.outcome === 'win' ? 'text-[#00e701]' : 'text-rose-400'}`}>
                        {r.outcome === 'win' ? fmtMult(r.multiplier) : fmtMult(0)}
                      </div>
                      <div className={`text-[10px] font-mono ${r.outcome === 'win' ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {r.pnl >= 0 ? '+' : ''}{formatGameBalanceText(r.pnl, r.currency)} {r.currency}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
