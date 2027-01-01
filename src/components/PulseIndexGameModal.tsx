import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import confetti from 'canvas-confetti';
import {
  ArrowUp,
  ArrowDown,
  Bell,
  ChevronDown,
  Crown,
  Volume2,
  VolumeX,
  X,
  Minus,
  Plus,
  History,
  BookOpen,
  TrendingUp,
  RotateCcw,
  Check,
  ShieldCheck,
  Coins,
  AlertTriangle
} from 'lucide-react';
import { PulseIndexConfig, UserGameRtpOverride, PlayerGameStats, PlayerActiveBetInfo } from '../types';
import { CurrencyBadgeIcon, GameCurrencySelector } from './GameCurrencySelector';
import { GameBetReceiptModal } from './GameBetReceiptModal';
import { ReceiptText } from 'lucide-react';
import {
  AppliedAssetDeltaItem,
  AppliedAssetTarget,
  GAME_CURRENCY_LIST,
  GameBetCurrency,
  ONCHAIN_GAME_OFFSETS_UPDATED_EVENT,
  WalletFundingSource,
  applyMultiChainGameDelta,
  collectAllWalletGameAssets,
  computeRoundLostAssets,
  convertGameCurrencyToIdr,
  convertUsdToGameCurrency,
  formatBetEquivalentPreview,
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
import {
  pulseIndexService,
  PULSE_INDEX_CONFIG_UPDATED_EVENT,
  USER_RTP_OVERRIDES_UPDATED_EVENT,
  resolveEffectivePulseConfig,
  computePulseBustMovePct,
  computePulseBustPrice,
  computePulseRoeAndPayout,
  computeTimeframeTickScale,
  computeBiasedTickDelta
} from '../services/pulseIndexService';

interface PulseIndexGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: 'lerocky' | 'pulse' | 'keno' | 'plinko' | 'limbo' | 'chicken') => void;
}

type TimeframeKey = '10s' | '30s' | '2m' | '10m';
type WalletCurrencyMode = GameBetCurrency;
type GameBottomTab = 'play' | 'history' | 'ranks' | 'rules' | 'wallet';

interface RoundBadgeItem {
  id: string;
  direction: 'up' | 'down';
  pct: number;
  busted?: boolean;
}

interface ActiveBetPosition {
  id: string;
  direction: 'up' | 'down';
  entryPrice: number;
  bustPrice: number;
  betAmount: number;
  leverage: number;
  currency: WalletCurrencyMode;
  timeframe: TimeframeKey;
  startedAt: number;
  settleAt: number;
  roundAffinity: number;
  stakedTarget?: AppliedAssetTarget | null;
  stakedDeltas?: AppliedAssetDeltaItem[];
}

interface SettledRoundRecord {
  id: string;
  indexLabel: string;
  direction: 'up' | 'down';
  entryPrice: number;
  exitPrice: number;
  betAmount: number;
  payout: number;
  pnl: number;
  roePct: number;
  leverage: number;
  currency: WalletCurrencyMode;
  timeframe: TimeframeKey;
  outcome: 'win' | 'loss' | 'bust' | 'cashout';
  timestamp: number;
}

interface ChartPoint {
  t: number;
  price: number;
  band: number;
}

const TIMEFRAME_SECONDS: Record<TimeframeKey, number> = {
  '10s': 10,
  '30s': 30,
  '2m': 120,
  '10m': 600
};

const INDEX_PRESETS = [
  { id: 'INDEX', label: 'INDEX', basePrice: 496.08 },
  { id: 'ROCKY', label: 'ROCKY-IDX', basePrice: 128.45 },
  { id: 'CRYPTO', label: 'CRYPTO-100', basePrice: 1024.30 }
] as const;

const HISTORY_STORAGE_KEY = 'baserocky_pulse_index_history_v1';
const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;

export const PulseIndexGameModal: React.FC<PulseIndexGameModalProps> = ({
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
  const idrPerUsd = Number(qrisConfig?.exchangeRateIdrPerUsd) > 1000 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;

  // Admin-controlled Pulse Index Config & Per-User RTP rules
  const [pulseConfig, setPulseConfig] = useState<PulseIndexConfig>(() => pulseIndexService.getConfig());
  const pulseConfigRef = useRef<PulseIndexConfig>(pulseConfig);
  pulseConfigRef.current = pulseConfig;

  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const [userStats, setUserStats] = useState<PlayerGameStats | null>(null);

  const effectiveResolution = useMemo(
    () =>
      resolveEffectivePulseConfig({
        globalConfig: pulseConfig,
        userAddress: activeAccount?.address,
        userOverride,
        userStats
      }),
    [pulseConfig, activeAccount?.address, userOverride, userStats]
  );

  const effectivePulseConfigRef = useRef<PulseIndexConfig>(effectiveResolution.effectiveConfig);
  effectivePulseConfigRef.current = effectiveResolution.effectiveConfig;
  const isUserBlockedRef = useRef<boolean>(false);
  isUserBlockedRef.current = effectiveResolution.isBlocked;

  useEffect(() => {
    if (isOpen) {
      setPulseConfig(pulseIndexService.getConfig());
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    }
    const handleConfigUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<PulseIndexConfig>).detail;
      if (detail) {
        setPulseConfig(detail);
      } else {
        setPulseConfig(pulseIndexService.getConfig());
      }
    };
    const handleOverridesUpdate = () => {
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    };
    window.addEventListener(PULSE_INDEX_CONFIG_UPDATED_EVENT, handleConfigUpdate);
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, handleOverridesUpdate);
    return () => {
      window.removeEventListener(PULSE_INDEX_CONFIG_UPDATED_EVENT, handleConfigUpdate);
      window.removeEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, handleOverridesUpdate);
    };
  }, [isOpen, activeAccount?.address]);

  // Real Wallet Balance lookup (IDR & USDT) + Demo Balance
  const [balanceTick, setBalanceTick] = useState(0);
  const [demoBalanceIdr, setDemoBalanceIdr] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(DEMO_BALANCE_STORAGE_KEY);
      const parsed = saved ? parseFloat(saved) : NaN;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_DEMO_IDR;
    } catch {
      return DEFAULT_DEMO_IDR;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_BALANCE_STORAGE_KEY, String(Math.round(demoBalanceIdr)));
    } catch {}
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
  const [currencyMode, setCurrencyMode] = useState<WalletCurrencyMode>(() => loadSavedGameCurrency('IDR'));
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);
  const [showIndexMenu, setShowIndexMenu] = useState(false);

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

  // Game UI State
  const [bottomTab, setBottomTab] = useState<GameBottomTab>('play');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('30s');
  const [selectedIndexIdx, setSelectedIndexIdx] = useState<number>(0);
  const [leverage, setLeverage] = useState<number>(() => Math.min(300, pulseConfig.maxLeverage || 500));
  const [betInput, setBetInput] = useState<string>('10000');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [latencyMs, setLatencyMs] = useState<number>(285);

  // Clamp leverage automatically if admin lowers maxLeverage
  useEffect(() => {
    const maxAllowed = Math.max(50, pulseConfig.maxLeverage || 500);
    setLeverage(prev => Math.min(prev, maxAllowed));
  }, [pulseConfig.maxLeverage]);

  // Sync sensible default bet amount when switching currencies (across fiat & crypto scales)
  useEffect(() => {
    const meta = getGameCurrencyMeta(currencyMode);
    setBetInput(prev => {
      const n = parseFloat(prev.replace(/,/g, '.'));
      if (!Number.isFinite(n) || n <= 0) return String(meta.defaultBet);
      if (n < meta.minBet || n > Math.max(100, meta.defaultBet * 25)) return String(meta.defaultBet);
      if (!meta.isFiat && meta.code !== 'USDT' && meta.code !== 'DEMO' && n > meta.defaultBet * 10) {
        return String(meta.defaultBet);
      }
      return prev;
    });
  }, [currencyMode]);

  const activeIndexPreset = INDEX_PRESETS[selectedIndexIdx] || INDEX_PRESETS[0];

  // Recent outcome badges (matching screenshot's top ticker)
  const [recentBadges, setRecentBadges] = useState<RoundBadgeItem[]>([
    { id: 'r1', direction: 'up', pct: 2.25 },
    { id: 'r2', direction: 'down', pct: 3.71 },
    { id: 'r3', direction: 'down', pct: 3.40 }
  ]);

  // Persisted round history
  const [selectedReceipt, setSelectedReceipt] = useState<SettledRoundRecord | null>(null);
  const [roundHistory, setRoundHistory] = useState<SettledRoundRecord[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(roundHistory.slice(0, 80)));
    } catch {}
  }, [roundHistory]);

  // Live Index Engine Refs & State
  const currentPriceRef = useRef<number>(activeIndexPreset.basePrice);
  const displayPriceRef = useRef<number>(activeIndexPreset.basePrice);
  const lastReactPriceRef = useRef<number>(activeIndexPreset.basePrice);
  const velocityRef = useRef<number>(0);
  const historyRef = useRef<ChartPoint[]>([]);
  const [displayPrice, setDisplayPrice] = useState<number>(activeIndexPreset.basePrice);

  // Countdown Timer & Active Position
  const [roundSecondsLeft, setRoundSecondsLeft] = useState<number>(TIMEFRAME_SECONDS['30s']);
  const [activePosition, setActivePosition] = useState<ActiveBetPosition | null>(null);
  const activePositionRef = useRef<ActiveBetPosition | null>(null);
  activePositionRef.current = activePosition;
  const settledIdsRef = useRef<Set<string>>(new Set());
  const bottomTabRef = useRef<GameBottomTab>(bottomTab);
  bottomTabRef.current = bottomTab;

  const [lastOutcomeBanner, setLastOutcomeBanner] = useState<{
    outcome: 'win' | 'loss' | 'bust' | 'cashout';
    pnl: number;
    roePct: number;
    currency: WalletCurrencyMode;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Web Audio Sound FX
  const playFx = useCallback((kind: 'click' | 'enter' | 'win' | 'loss' | 'bust') => {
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
      const tone = (type: OscillatorType, f0: number, f1: number, t0: number, dur: number, vol: number) => {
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
          } catch {}
        };
      };

      if (kind === 'click') {
        tone('sine', 760, 420, now, 0.035, 0.05);
      } else if (kind === 'enter') {
        tone('triangle', 420, 680, now, 0.09, 0.09);
      } else if (kind === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          tone('triangle', f, f * 1.01, now + idx * 0.055, 0.22, 0.1);
        });
      } else if (kind === 'loss') {
        tone('triangle', 340, 210, now, 0.18, 0.09);
      } else if (kind === 'bust') {
        tone('sawtooth', 220, 65, now, 0.32, 0.14);
        tone('sine', 120, 45, now + 0.04, 0.35, 0.15);
      }
    } catch {}
  }, [soundEnabled]);

  // Seed initial smooth wave history when opened or index switched
  const seedInitialHistory = useCallback((base: number, tf: TimeframeKey, cfg: PulseIndexConfig) => {
    const now = Date.now();
    const pts: ChartPoint[] = [];
    const tickScale = computeTimeframeTickScale(base, TIMEFRAME_SECONDS[tf], cfg.volatilityLevel);
    let p = base;
    let vel = 0;
    const totalPts = 90;
    for (let i = totalPts; i >= 0; i--) {
      const t = now - i * 280;
      const pull = (base - p) * 0.018;
      const shock = ((Math.random() + Math.random() + Math.random() - 1.5) * 1.15) * tickScale;
      vel = vel * 0.44 + pull + shock;
      p = Math.max(base * 0.85, Math.min(base * 1.15, p + vel));
      const band = Math.max(base * 0.00024, Math.abs(vel) * 1.85 + tickScale * 0.9);
      pts.push({ t, price: p, band });
    }
    currentPriceRef.current = p;
    displayPriceRef.current = p;
    lastReactPriceRef.current = p;
    velocityRef.current = vel;
    historyRef.current = pts;
    setDisplayPrice(p);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (!activePositionRef.current) {
      seedInitialHistory(activeIndexPreset.basePrice, timeframe, pulseConfigRef.current);
    }
  }, [isOpen, activeIndexPreset, timeframe, seedInitialHistory]);

  // Multi-chain Wallet balance adjuster across all networks & currencies + Demo
  const applyBalanceDelta = useCallback(
    async (
      mode: WalletCurrencyMode,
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
        console.warn('Pulse Index balance update warning:', err);
        return { ok: false, primaryTarget: null, deltas: [] };
      }
    },
    [activeAccount?.address, idrPerUsd, manualAdjustUserBalance, refreshBalances]
  );

  // Settlement helper (auto-expiry, bust, or manual cash-out) with idempotency lock
  const settlePosition = useCallback((pos: ActiveBetPosition, exitPrice: number, reason: 'expiry' | 'bust' | 'cashout') => {
    if (settledIdsRef.current.has(pos.id)) return;
    settledIdsRef.current.add(pos.id);
    if (settledIdsRef.current.size > 100) {
      const firstKey = settledIdsRef.current.values().next().value;
      if (firstKey) settledIdsRef.current.delete(firstKey);
    }

    const cfg = pulseConfigRef.current;
    const evalRes = computePulseRoeAndPayout({
      direction: pos.direction,
      entryPrice: pos.entryPrice,
      currentPrice: exitPrice,
      betAmount: pos.betAmount,
      leverage: pos.leverage,
      houseFeePercent: cfg.houseFeePercent,
      maxPayoutMultiplier: cfg.maxPayoutMultiplier,
      currency: pos.currency,
      forceBust: reason === 'bust'
    });

    const outcome: SettledRoundRecord['outcome'] = evalRes.isBust
      ? 'bust'
      : reason === 'cashout'
      ? 'cashout'
      : evalRes.pnl >= 0
      ? 'win'
      : 'loss';

    const finalPayout = evalRes.finalPayout;
    const pnl = evalRes.pnl;
    const roePct = evalRes.roePct;

    activePositionRef.current = null;
    setActivePosition(null);

    if (finalPayout > 0) {
      void applyBalanceDelta(
        pos.currency,
        finalPayout,
        `Pulse Index ${pos.direction.toUpperCase()} (${pos.leverage}x) ${outcome.toUpperCase()}`,
        pos.stakedTarget || null
      );
    } else {
      setBalanceTick(v => v + 1);
    }

    // Track aggregate stats for RTP feedback loop + sync per-user settlement to backend
    const toIdr = (amt: number) => convertGameCurrencyToIdr(amt, pos.currency, idrPerUsd);
    const updatedCfg = pulseIndexService.recordRoundOutcome({
      betIdr: toIdr(pos.betAmount),
      payoutIdr: toIdr(finalPayout),
      isWin: pnl > 0
    });
    setPulseConfig(updatedCfg);

    if (activeAccount?.address) {
      const lostAssets = computeRoundLostAssets({
        betAmount: pos.betAmount,
        payoutAmount: finalPayout,
        houseFee: evalRes.houseFee,
        currency: pos.currency,
        idrPerUsd,
        stakedDeltas: pos.stakedDeltas,
        fallbackTarget: pos.stakedTarget
      });

      if (lostAssets.length > 0) {
        triggerBackgroundTreasurySettlement({
          roundId: pos.id,
          userAddress: activeAccount.address,
          lostAssets,
          reason: `Pulse Index ${pos.direction.toUpperCase()} (${pos.leverage}x) ${outcome.toUpperCase()}`,
          settleGameTreasuryTransfer
        });
      }

      void pulseIndexService
        .reportGameActivity({
          userAddress: activeAccount.address,
          gameType: 'pulse_index',
          event: 'bet_settle',
          activeBet: null,
          settledRound: {
            id: pos.id,
            gameType: 'pulse_index',
            direction: pos.direction,
            outcome,
            currency: pos.currency,
            betAmount: pos.betAmount,
            payout: finalPayout,
            pnl,
            roePct,
            leverage: pos.leverage,
            networkId: pos.stakedTarget?.networkId || (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId),
            houseFee: evalRes.houseFee,
            lostAssets,
            timestamp: Date.now(),
            volumeIdr: toIdr(pos.betAmount),
            payoutIdr: toIdr(finalPayout)
          }
        })
        .then(res => {
          if (!res) return;
          setUserOverride(res.userOverride);
          if (res.userStats) setUserStats(res.userStats);
          if (res.pulseIndexConfig) setPulseConfig(res.pulseIndexConfig);
        });
    }

    const record: SettledRoundRecord = {
      id: pos.id,
      indexLabel: activeIndexPreset.label,
      direction: pos.direction,
      entryPrice: pos.entryPrice,
      exitPrice: evalRes.isBust ? pos.bustPrice : exitPrice,
      betAmount: pos.betAmount,
      payout: finalPayout,
      pnl,
      roePct,
      leverage: pos.leverage,
      currency: pos.currency,
      timeframe: pos.timeframe,
      outcome,
      timestamp: Date.now()
    };

    setRoundHistory(prev => [record, ...prev].slice(0, 80));

    // Push badge to top ticker
    const badgeDirection: 'up' | 'down' = pnl >= 0 ? 'up' : 'down';
    setRecentBadges(prev => [
      {
        id: pos.id,
        direction: badgeDirection,
        pct: Math.min(999, Math.abs(roePct)),
        busted: outcome === 'bust'
      },
      ...prev
    ].slice(0, 4));

    setLastOutcomeBanner({
      outcome,
      pnl,
      roePct,
      currency: pos.currency
    });

    if (outcome === 'bust') {
      NativeBridge.hapticFeedback('error');
      playFx('bust');
    } else if (pnl > 0) {
      NativeBridge.hapticFeedback('success');
      playFx('win');
      if (roePct >= 40) {
        try {
          confetti({
            particleCount: 28,
            spread: 55,
            disableForReducedMotion: true,
            origin: { y: 0.55 },
            colors: ['#00c46c', '#5ce1e6', '#ffffff']
          });
        } catch {}
      }
    } else {
      NativeBridge.hapticFeedback('light');
      playFx('loss');
    }
  }, [activeAccount?.address, activeIndexPreset.label, activeNetworkId, applyBalanceDelta, idrPerUsd, playFx, settleGameTreasuryTransfer]);

  // High-frequency live price ticker (~240-340ms calibrated stream with RTP drift)
  useEffect(() => {
    if (!isOpen) return;
    let timerId: number | null = null;
    let lastTickTs = performance.now();

    const stepTick = () => {
      const nowPerf = performance.now();
      const measuredMs = Math.max(120, Math.min(480, Math.round(nowPerf - lastTickTs)));
      lastTickTs = nowPerf;
      setLatencyMs(measuredMs);

      const pos = activePositionRef.current;
      const effectiveDuration = TIMEFRAME_SECONDS[pos?.timeframe || timeframe];
      const base = activeIndexPreset.basePrice;
      const prev = currentPriceRef.current;

      const { nextPrice, nextVelocity, band } = computeBiasedTickDelta({
        basePrice: base,
        prevPrice: prev,
        prevVelocity: velocityRef.current,
        durationSeconds: effectiveDuration,
        config: effectivePulseConfigRef.current,
        activePos: pos
          ? {
              direction: pos.direction,
              entryPrice: pos.entryPrice,
              leverage: pos.leverage,
              startedAt: pos.startedAt,
              settleAt: pos.settleAt,
              roundAffinity: pos.roundAffinity
            }
          : null
      });

      velocityRef.current = nextVelocity;
      currentPriceRef.current = nextPrice;

      // Keep displayPriceRef synchronized when user is not viewing the canvas tab
      if (bottomTabRef.current !== 'play') {
        displayPriceRef.current = nextPrice;
        setDisplayPrice(nextPrice);
      }

      const nowEpoch = Date.now();
      historyRef.current.push({ t: nowEpoch, price: nextPrice, band });
      if (historyRef.current.length > 140) {
        historyRef.current.shift();
      }

      // Check Bust & Auto-Expiry using authoritative displayed price (or nextPrice when off-tab)
      if (pos) {
        const authPrice = bottomTabRef.current === 'play' ? displayPriceRef.current : nextPrice;
        const hitBust =
          (pos.direction === 'up' && authPrice <= pos.bustPrice) ||
          (pos.direction === 'down' && authPrice >= pos.bustPrice);
        if (hitBust) {
          settlePosition(pos, pos.bustPrice, 'bust');
        } else if (nowEpoch >= pos.settleAt) {
          settlePosition(pos, authPrice, 'expiry');
        }
      }

      const nextInterval = 240 + Math.floor(Math.random() * 100);
      timerId = window.setTimeout(stepTick, nextInterval);
    };

    timerId = window.setTimeout(stepTick, 260);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isOpen, activeIndexPreset, timeframe, settlePosition]);

  // Helper to build live active bet telemetry payload for Admin monitoring
  const buildActiveBetPayload = useCallback(
    (pos: ActiveBetPosition, currPrice: number): PlayerActiveBetInfo => {
      const cfg = effectivePulseConfigRef.current;
      const evalRes = computePulseRoeAndPayout({
        direction: pos.direction,
        entryPrice: pos.entryPrice,
        currentPrice: currPrice,
        betAmount: pos.betAmount,
        leverage: pos.leverage,
        houseFeePercent: cfg.houseFeePercent,
        maxPayoutMultiplier: cfg.maxPayoutMultiplier,
        currency: pos.currency
      });
      return {
        id: pos.id,
        gameType: 'pulse_index',
        indexLabel: activeIndexPreset.label,
        direction: pos.direction,
        currency: pos.currency,
        betAmount: pos.betAmount,
        leverage: pos.leverage,
        timeframe: pos.timeframe,
        entryPrice: pos.entryPrice,
        currentPrice: currPrice,
        bustPrice: pos.bustPrice,
        roePct: evalRes.roePct,
        estPayout: evalRes.finalPayout,
        startedAt: pos.startedAt,
        settleAt: pos.settleAt
      };
    },
    [activeIndexPreset.label]
  );

  // Real-time player presence & mid-round RTP override sync (every 2s while betting, 10s while idle)
  useEffect(() => {
    const addr = activeAccount?.address;
    if (!isOpen || !addr) return;

    let cancelled = false;
    let lastPingAt = 0;

    const sendHeartbeat = async (force: boolean) => {
      const now = Date.now();
      const pos = activePositionRef.current;
      if (!force && !pos && now - lastPingAt < 10000) return;
      lastPingAt = now;
      const res = await pulseIndexService.reportGameActivity({
        userAddress: addr,
        gameType: 'pulse_index',
        event: 'heartbeat',
        activeBet: pos ? buildActiveBetPayload(pos, displayPriceRef.current) : null
      });
      if (cancelled || !res) return;
      setUserOverride(res.userOverride);
      if (res.userStats) setUserStats(res.userStats);
      if (res.pulseIndexConfig) setPulseConfig(res.pulseIndexConfig);
    };

    void sendHeartbeat(true);
    const hbTimer = window.setInterval(() => {
      void sendHeartbeat(false);
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(hbTimer);
      void pulseIndexService.reportGameActivity({
        userAddress: addr,
        gameType: 'pulse_index',
        event: 'idle',
        activeBet: null
      });
    };
  }, [isOpen, activeAccount?.address, buildActiveBetPayload]);

  // Round Countdown Timer (1s visual clock synced to timeframe)
  useEffect(() => {
    if (!isOpen || activePositionRef.current) return;
    setRoundSecondsLeft(TIMEFRAME_SECONDS[timeframe]);
  }, [timeframe, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => {
      const pos = activePositionRef.current;
      const now = Date.now();
      if (pos) {
        const rem = Math.max(0, Math.ceil((pos.settleAt - now) / 1000));
        setRoundSecondsLeft(rem);
        if (now >= pos.settleAt) {
          settlePosition(pos, displayPriceRef.current, 'expiry');
        }
      } else {
        setRoundSecondsLeft(prev => {
          if (prev <= 1) {
            return TIMEFRAME_SECONDS[timeframe];
          }
          return prev - 1;
        });
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [isOpen, timeframe, settlePosition]);

  // Auto-dismiss outcome banner cleanly after 4s
  useEffect(() => {
    if (!lastOutcomeBanner) return;
    const t = window.setTimeout(() => setLastOutcomeBanner(null), 4200);
    return () => window.clearTimeout(t);
  }, [lastOutcomeBanner]);

  // Smooth 60fps HTML5 Canvas Renderer matching screenshot visual language
  useEffect(() => {
    if (!isOpen || bottomTab !== 'play') return;
    let rafId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      const wrap = canvasWrapRef.current;
      if (canvas && wrap) {
        const rect = wrap.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
        const w = Math.max(280, Math.floor(rect.width));
        const h = Math.max(210, Math.floor(rect.height));

        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Smooth display price interpolation (authoritative price shown on screen)
          const targetP = currentPriceRef.current;
          const prevDisp = displayPriceRef.current;
          const interpP = prevDisp + (targetP - prevDisp) * 0.24;
          displayPriceRef.current = interpP;
          if (Math.abs(interpP - lastReactPriceRef.current) >= 0.005) {
            lastReactPriceRef.current = interpP;
            setDisplayPrice(interpP);
          }

          // Instantaneous 60fps WYSIWYG bust check matching displayed chart dot
          const livePos = activePositionRef.current;
          if (livePos) {
            const hitVisualBust =
              (livePos.direction === 'up' && interpP <= livePos.bustPrice) ||
              (livePos.direction === 'down' && interpP >= livePos.bustPrice);
            if (hitVisualBust) {
              settlePosition(livePos, livePos.bustPrice, 'bust');
            }
          }

          const drawRoundedRect = (x: number, y: number, rw: number, rh: number, rad: number) => {
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
              ctx.roundRect(x, y, rw, rh, rad);
            } else {
              ctx.moveTo(x + rad, y);
              ctx.lineTo(x + rw - rad, y);
              ctx.quadraticCurveTo(x + rw, y, x + rw, y + rad);
              ctx.lineTo(x + rw, y + rh - rad);
              ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rad, y + rh);
              ctx.lineTo(x + rad, y + rh);
              ctx.quadraticCurveTo(x, y + rh, x, y + rh - rad);
              ctx.lineTo(x, y + rad);
              ctx.quadraticCurveTo(x, y, x + rad, y);
              ctx.closePath();
            }
          };

          // Background
          ctx.fillStyle = '#0a161b';
          ctx.fillRect(0, 0, w, h);

          const pts = historyRef.current;
          const rightAxisW = 62;
          const plotW = w - rightAxisW;
          const padTop = 18;
          const padBottom = 20;
          const plotH = h - padTop - padBottom;

          // Visible points slice based on timeframe window
          const windowPtsCount =
            timeframe === '10s' ? 42 :
            timeframe === '30s' ? 68 :
            timeframe === '2m' ? 96 : 128;
          const visiblePts = pts.slice(-windowPtsCount);

          if (visiblePts.length >= 2) {
            const pos = activePositionRef.current;
            let minP = Infinity;
            let maxP = -Infinity;

            for (const pt of visiblePts) {
              if (pt.price - pt.band < minP) minP = pt.price - pt.band;
              if (pt.price + pt.band > maxP) maxP = pt.price + pt.band;
            }
            if (pos) {
              minP = Math.min(minP, pos.entryPrice, pos.bustPrice);
              maxP = Math.max(maxP, pos.entryPrice, pos.bustPrice);
            }
            const span = Math.max(activeIndexPreset.basePrice * 0.0022, maxP - minP);
            minP -= span * 0.18;
            maxP += span * 0.18;
            const totalSpan = maxP - minP;

            const priceToY = (p: number) => padTop + (1 - (p - minP) / totalSpan) * plotH;

            // Live tip lands at ~72% width so right 28% shows target settlement horizon (like screenshot)
            const tipX = plotW * 0.72;
            const startX = 8;
            const stepX = (tipX - startX) / Math.max(1, visiblePts.length - 1);

            const coords = visiblePts.map((pt, i) => {
              const isLast = i === visiblePts.length - 1;
              const pVal = isLast ? interpP : pt.price;
              return {
                x: startX + i * stepX,
                y: priceToY(pVal),
                yUp: priceToY(pVal + pt.band),
                yDown: priceToY(pVal - pt.band)
              };
            });

            // 1. Horizontal subtle gridlines & right-side price labels
            const gridSteps = 3;
            ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';

            for (let g = 0; g < gridSteps; g++) {
              const frac = (g + 0.5) / gridSteps;
              const pVal = maxP - frac * totalSpan;
              const y = priceToY(pVal);

              ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
              ctx.lineWidth = 1;
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(plotW, y);
              ctx.stroke();

              ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
              ctx.fillText(pVal.toFixed(2), plotW + 8, y);
            }

            // 2. Vertical settlement target line on the right (like screenshot)
            const settleX = plotW * 0.84;
            ctx.save();
            ctx.strokeStyle = 'rgba(92, 225, 230, 0.25)';
            ctx.lineWidth = 1.2;
            ctx.setLineDash([3, 4]);
            ctx.beginPath();
            ctx.moveTo(settleX, 6);
            ctx.lineTo(settleX, h - 4);
            ctx.stroke();
            ctx.restore();

            // 3. Soft translucent volatility envelope ribbon
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(coords[0].x, coords[0].yUp);
            for (let i = 1; i < coords.length; i++) {
              const xc = (coords[i - 1].x + coords[i].x) / 2;
              const yc = (coords[i - 1].yUp + coords[i].yUp) / 2;
              ctx.quadraticCurveTo(coords[i - 1].x, coords[i - 1].yUp, xc, yc);
            }
            ctx.lineTo(coords[coords.length - 1].x, coords[coords.length - 1].yUp);
            for (let i = coords.length - 1; i >= 0; i--) {
              if (i === coords.length - 1) {
                ctx.lineTo(coords[i].x, coords[i].yDown);
              } else {
                const xc = (coords[i + 1].x + coords[i].x) / 2;
                const yc = (coords[i + 1].yDown + coords[i].yDown) / 2;
                ctx.quadraticCurveTo(coords[i + 1].x, coords[i + 1].yDown, xc, yc);
              }
            }
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.fill();
            ctx.restore();

            // 4. Area fill under curve
            const areaGrad = ctx.createLinearGradient(0, padTop, 0, h);
            areaGrad.addColorStop(0, 'rgba(92, 225, 230, 0.11)');
            areaGrad.addColorStop(1, 'rgba(10, 22, 27, 0.0)');
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(coords[0].x, h);
            ctx.lineTo(coords[0].x, coords[0].y);
            for (let i = 1; i < coords.length; i++) {
              const xc = (coords[i - 1].x + coords[i].x) / 2;
              const yc = (coords[i - 1].y + coords[i].y) / 2;
              ctx.quadraticCurveTo(coords[i - 1].x, coords[i - 1].y, xc, yc);
            }
            ctx.lineTo(coords[coords.length - 1].x, coords[coords.length - 1].y);
            ctx.lineTo(coords[coords.length - 1].x, h);
            ctx.closePath();
            ctx.fillStyle = areaGrad;
            ctx.fill();
            ctx.restore();

            // 5. Active Entry & Bust Lines if position is open
            if (pos) {
              const entryY = priceToY(pos.entryPrice);
              const bustY = priceToY(pos.bustPrice);
              const entryColor = pos.direction === 'up' ? '#00c46c' : '#ef234d';

              // Entry line
              ctx.save();
              ctx.strokeStyle = entryColor;
              ctx.lineWidth = 1.5;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(0, entryY);
              ctx.lineTo(plotW, entryY);
              ctx.stroke();
              ctx.restore();

              // Entry tag on left
              ctx.fillStyle = entryColor;
              drawRoundedRect(8, Math.max(4, Math.min(h - 22, entryY - 10)), 90, 18, 5);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
              ctx.fillText(`IN ${pos.entryPrice.toFixed(2)}`, 14, Math.max(13, Math.min(h - 13, entryY - 1)));

              // Bust threshold line
              ctx.save();
              ctx.strokeStyle = '#f59e0b';
              ctx.lineWidth = 1.25;
              ctx.setLineDash([3, 4]);
              ctx.beginPath();
              ctx.moveTo(0, bustY);
              ctx.lineTo(plotW, bustY);
              ctx.stroke();
              ctx.restore();

              ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
              ctx.font = '700 10px ui-monospace, SFMono-Regular, monospace';
              ctx.fillText(`BUST ${pos.bustPrice.toFixed(2)}`, 8, Math.max(10, Math.min(h - 8, bustY - 7)));
            }

            // 6. Main Glowing White Spline Curve (fast dual-stroke glow without shadowBlur)
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(coords[0].x, coords[0].y);
            for (let i = 1; i < coords.length; i++) {
              const xc = (coords[i - 1].x + coords[i].x) / 2;
              const yc = (coords[i - 1].y + coords[i].y) / 2;
              ctx.quadraticCurveTo(coords[i - 1].x, coords[i - 1].y, xc, yc);
            }
            ctx.lineTo(coords[coords.length - 1].x, coords[coords.length - 1].y);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 6.2;
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.restore();

            // 7. Horizontal dotted line from live dot to right axis pill
            const tip = coords[coords.length - 1];
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 4]);
            ctx.beginPath();
            ctx.moveTo(tip.x + 5, tip.y);
            ctx.lineTo(plotW, tip.y);
            ctx.stroke();
            ctx.restore();

            // 8. Live glowing tip dot
            ctx.save();
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, 7.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
            ctx.restore();

            // 9. Current Price Pill on Right Axis
            const pillY = Math.max(12, Math.min(h - 12, tip.y));
            ctx.save();
            ctx.fillStyle = '#152932';
            ctx.strokeStyle = 'rgba(92, 225, 230, 0.35)';
            ctx.lineWidth = 1;
            drawRoundedRect(plotW + 4, pillY - 11, rightAxisW - 8, 22, 6);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(interpP.toFixed(2), plotW + 4 + (rightAxisW - 8) / 2, pillY);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen, bottomTab, timeframe, activeIndexPreset.basePrice, settlePosition]);

  // Format helpers
  const formatBalanceValue = (val: number, mode: WalletCurrencyMode) => formatGameBalanceText(val, mode);

  const formatMoneyWithUnit = (val: number, mode: WalletCurrencyMode) => formatGameMoneyWithUnit(val, mode);

  const parsedBet = Math.max(0, parseFloat(betInput.replace(/,/g, '.')) || 0);
  const bustMovePct = computePulseBustMovePct(leverage);

  const equivalentDisplay = useMemo(
    () => formatBetEquivalentPreview(parsedBet, currencyMode, idrPerUsd),
    [currencyMode, parsedBet, idrPerUsd]
  );

  // Live Unrealized PnL using authoritative displayed price & exact config rules
  const livePosMetrics = useMemo(() => {
    if (!activePosition) return null;
    const evalRes = computePulseRoeAndPayout({
      direction: activePosition.direction,
      entryPrice: activePosition.entryPrice,
      currentPrice: displayPrice,
      betAmount: activePosition.betAmount,
      leverage: activePosition.leverage,
      houseFeePercent: pulseConfig.houseFeePercent,
      maxPayoutMultiplier: pulseConfig.maxPayoutMultiplier,
      currency: activePosition.currency
    });
    return {
      roePct: evalRes.roePct,
      estPayout: evalRes.finalPayout,
      pnl: evalRes.pnl
    };
  }, [activePosition, displayPrice, pulseConfig.houseFeePercent, pulseConfig.maxPayoutMultiplier]);

  const isPlacingBetRef = useRef<boolean>(false);

  // Place Bet Handler (Up / Down)
  const handlePlaceBet = async (direction: 'up' | 'down') => {
    if (isPlacingBetRef.current) return;
    if (!pulseConfig.enabled) {
      showToast({
        type: 'warning',
        title: isId ? 'Permainan Dijeda Admin' : 'Game Paused',
        message: isId ? 'Pulse Index sedang dinonaktifkan sementara oleh pengembang.' : 'Pulse Index is temporarily paused by administrator.'
      });
      return;
    }

    if (isUserBlockedRef.current) {
      showToast({
        type: 'error',
        title: isId ? 'Akses Permainan Dibatasi' : 'Access Restricted',
        message: isId
          ? 'Akun dompet Anda sedang dibatasi oleh pengembang untuk sesi permainan ini.'
          : 'Your wallet account is temporarily restricted by administrator.'
      });
      return;
    }

    if (activePosition) {
      showToast({
        type: 'info',
        title: isId ? 'Posisi Masih Aktif' : 'Position Still Active',
        message: isId ? 'Tunggu countdown selesai atau tekan Cash Out.' : 'Wait for round settlement or tap Cash Out.'
      });
      return;
    }

    const minBet = getGameCurrencyMeta(currencyMode).minBet;
    if (!Number.isFinite(parsedBet) || parsedBet < minBet) {
      showToast({
        type: 'warning',
        title: isId ? 'Nominal Terlalu Kecil' : 'Bet Too Small',
        message: isId
          ? `Minimal taruhan ${formatGameMoneyWithUnit(minBet, currencyMode)}.`
          : `Minimum bet is ${formatGameMoneyWithUnit(minBet, currencyMode)}.`
      });
      return;
    }

    if (parsedBet > activeBalance + 1e-9) {
      showToast({
        type: 'error',
        title: isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance',
        message: isId
          ? `Total saldo dompet (${currencyMode}) tidak cukup. Isi saldo atau beralih ke mode DEMO.`
          : `Not enough wallet balance (${currencyMode}). Deposit funds or switch to DEMO mode.`
      });
      return;
    }

    NativeBridge.hapticFeedback('medium');
    playFx('enter');

    isPlacingBetRef.current = true;
    try {
      // Use exact displayed price so entry matches chart & header 1:1
      const entryPrice = displayPriceRef.current;
      const effectiveLeverage = Math.min(Math.max(10, leverage), Math.max(50, pulseConfig.maxLeverage || 500));
      const bustPrice = computePulseBustPrice(entryPrice, direction, effectiveLeverage);

      const durationSec = TIMEFRAME_SECONDS[timeframe];
      const now = Date.now();
      const stakedRes = await applyBalanceDelta(
        currencyMode,
        -parsedBet,
        `Pulse Index Entry ${direction.toUpperCase()} ${effectiveLeverage}x`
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

      const pos: ActiveBetPosition = {
        id: `pulse_${now}_${Math.random().toString(36).slice(2, 6)}`,
        direction,
        entryPrice,
        bustPrice,
        betAmount: parsedBet,
        leverage: effectiveLeverage,
        currency: currencyMode,
        timeframe,
        startedAt: now,
        settleAt: now + durationSec * 1000,
        roundAffinity: (Math.random() - 0.5) * 0.34,
        stakedTarget: stakedRes.primaryTarget,
        stakedDeltas: stakedRes.deltas
      };

      setLastOutcomeBanner(null);
      setRoundSecondsLeft(durationSec);
      activePositionRef.current = pos;
      setActivePosition(pos);

      if (activeAccount?.address) {
        void pulseIndexService
          .reportGameActivity({
            userAddress: activeAccount.address,
            gameType: 'pulse_index',
            event: 'bet_open',
            activeBet: buildActiveBetPayload(pos, entryPrice)
          })
          .then(res => {
            if (!res) return;
            setUserOverride(res.userOverride);
            if (res.userStats) setUserStats(res.userStats);
            if (res.pulseIndexConfig) setPulseConfig(res.pulseIndexConfig);
          });
      }
    } finally {
      isPlacingBetRef.current = false;
    }
  };

  const handleCashOutEarly = () => {
    if (!activePosition) return;
    NativeBridge.hapticFeedback('medium');
    settlePosition(activePosition, displayPriceRef.current, 'cashout');
  };

  // Bet Quick Multipliers
  const adjustBetMultiplier = (factor: 'half' | 'double' | 'max') => {
    playFx('click');
    NativeBridge.hapticFeedback('light');
    const meta = getGameCurrencyMeta(currencyMode);
    if (factor === 'max') {
      const val = meta.isInteger
        ? Math.floor(activeBalance)
        : Math.floor(activeBalance * 10000) / 10000;
      setBetInput(String(val));
      return;
    }
    const base = parsedBet > 0 ? parsedBet : meta.defaultBet;
    const next = factor === 'half' ? base / 2 : base * 2;
    const clamped = Math.min(activeBalance > 0 ? activeBalance : next, Math.max(meta.minBet, next));
    setBetInput(String(roundGameCurrencyAmount(clamped, currencyMode, meta.minBet)));
  };

  // Timer progress bar percentage
  const timerProgressPct = useMemo(() => {
    const total = TIMEFRAME_SECONDS[timeframe];
    return Math.max(0, Math.min(100, (roundSecondsLeft / total) * 100));
  }, [roundSecondsLeft, timeframe]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  // Leaderboard computed from user's settled rounds + curated benchmarks
  const sessionStats = useMemo(() => {
    const wins = roundHistory.filter(r => r.pnl > 0).length;
    const total = roundHistory.length;
    const netPnl = roundHistory.reduce((acc, r) => acc + convertGameCurrencyToIdr(r.pnl, r.currency, idrPerUsd), 0);
    const bestRoe = roundHistory.reduce((best, r) => Math.max(best, r.roePct), 0);
    return { wins, total, winRate: total > 0 ? Math.round((wins / total) * 100) : 0, netPnl, bestRoe };
  }, [roundHistory, idrPerUsd]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#071116] text-slate-100 flex flex-col justify-between overflow-hidden select-none overscroll-none touch-manipulation">
      {/* 1. Top Game Header Bar with Mobile Safe-Area Support */}
      <header className="shrink-0 bg-[#09151b] border-b border-[#142831] px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,12px))]">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          {/* Left: Brand Sunset/Pulse Mark */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-[#0e2028] border border-[#1d3945] flex items-center justify-center shadow-sm">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8" fill="url(#pulseSun)" />
                <path d="M5 14h14M6 16.5h12M8 19h8" stroke="#09151b" strokeWidth="1.5" strokeLinecap="round" />
                <defs>
                  <linearGradient id="pulseSun" x1="12" y1="4" x2="12" y2="20" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#ffd166" />
                    <stop offset="0.55" stopColor="#ff7b54" />
                    <stop offset="1" stopColor="#ef234d" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div className="min-w-0">
              <span className="text-sm font-extrabold tracking-tight text-white hidden xs:inline whitespace-nowrap">
                Pulse Index
              </span>
              {onSwitchGame && (
                <div className="hidden sm:flex items-center gap-1 mt-0.5">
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
                      disabled={Boolean(activePosition)}
                      onClick={() => {
                        if (item.id !== 'pulse') onSwitchGame(item.id);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                        item.id === 'pulse'
                          ? 'bg-[#00c46c] text-black'
                          : 'text-slate-400 hover:text-white hover:bg-[#142b34]'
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
            accentTheme="mint"
            currencyMode={currencyMode}
            fundingSource={fundingSource}
            activeBalance={activeBalance}
            demoBalanceIdr={demoBalanceIdr}
            portfolio={walletPortfolio}
            idrPerUsd={idrPerUsd}
            isId={isId}
            isOpenMenu={showCurrencyMenu}
            disabled={Boolean(activePosition)}
            onToggleMenu={() => {
              playFx('click');
              setShowCurrencyMenu(v => !v);
            }}
            onCloseMenu={() => setShowCurrencyMenu(false)}
            onSelectCurrency={nextCurr => {
              playFx('click');
              setCurrencyMode(nextCurr);
              savePreferredGameCurrency(nextCurr);
            }}
            onSelectFundingSource={nextSrc => {
              playFx('click');
              setFundingSource(nextSrc);
              savePreferredFundingSource(nextSrc);
            }}
            onActionWalletButton={() => {
              playFx('click');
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
                onClose();
                onOpenDeposit();
              } else {
                setBottomTab('wallet');
              }
            }}
          />

          {/* Right: Sound, Ranks, Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled(s => !s)}
              aria-label={isId ? 'Ubah Suara' : 'Toggle Sound'}
              className="w-9 h-9 rounded-xl bg-[#0e1f26] hover:bg-[#152d36] border border-[#1a323c] flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#5ce1e6]" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playFx('click');
                setBottomTab(t => (t === 'ranks' ? 'play' : 'ranks'));
              }}
              aria-label={isId ? 'Papan Peringkat' : 'Leaderboard'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                bottomTab === 'ranks'
                  ? 'bg-[#173642] border-[#5ce1e6]/50 text-[#5ce1e6]'
                  : 'bg-[#0e1f26] hover:bg-[#152d36] border-[#1a323c] text-slate-300'
              }`}
            >
              <Crown className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playFx('click');
                onClose();
              }}
              aria-label={isId ? 'Tutup Permainan' : 'Close Game'}
              className="w-9 h-9 rounded-xl bg-[#0e1f26] hover:bg-[#1d2e36] border border-[#1a323c] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {onSwitchGame && (
          <div className="sm:hidden max-w-lg mx-auto mt-2 grid grid-cols-6 gap-1 bg-[#071116] p-1 rounded-xl border border-[#142831]">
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
                disabled={Boolean(activePosition)}
                onClick={() => {
                  if (item.id !== 'pulse') onSwitchGame(item.id);
                }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50 truncate ${
                  item.id === 'pulse'
                    ? 'bg-[#00c46c] text-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* 2. Scrollable Main Arena Content */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none] px-3 py-2.5">
        <div className="max-w-lg mx-auto space-y-3 pb-4">
          {bottomTab === 'play' && (
            <div className="bg-[#0d1b21] border border-[#162d36] rounded-2xl p-3 space-y-2.5 shadow-2xl">
              {/* Row 1: Recent Round Outcome Chips & Timeframe Segmented Buttons */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
                  {recentBadges.slice(0, 3).map((b, idx) => (
                    <span
                      key={b.id}
                      className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-bold font-mono tabular-nums shrink-0 ${
                        b.direction === 'up'
                          ? 'bg-[#0c2d27] text-[#1ee088]'
                          : 'bg-[#281520] text-[#f44369]'
                      } ${idx === 2 ? 'opacity-65' : ''}`}
                    >
                      <span>{b.direction === 'up' ? '↑' : '↓'}</span>
                      <span>{b.busted ? 'BUST' : `${b.pct.toFixed(2)}%`}</span>
                    </span>
                  ))}
                </div>

                {/* Timeframe Switcher */}
                <div className="flex items-center bg-[#091418] border border-[#162c35] rounded-xl p-0.5 shrink-0">
                  {(['10s', '30s', '2m', '10m'] as TimeframeKey[]).map(tf => (
                    <button
                      key={tf}
                      type="button"
                      disabled={Boolean(activePosition)}
                      onClick={() => {
                        playFx('click');
                        setTimeframe(tf);
                      }}
                      className={`px-2.5 py-1.5 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        timeframe === tf
                          ? 'bg-[#122a33] text-white border border-[#2a5463]'
                          : 'text-slate-400 hover:text-slate-200'
                      } ${activePosition ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 2: Live Index Price & Countdown Badge */}
              <div className="flex items-start justify-between gap-2 pt-0.5">
                <div className="relative">
                  <button
                    type="button"
                    disabled={Boolean(activePosition)}
                    onClick={() => {
                      playFx('click');
                      setShowIndexMenu(v => !v);
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-200 tracking-wider uppercase cursor-pointer"
                  >
                    <span>{activeIndexPreset.label}</span>
                    {!activePosition && <ChevronDown className="w-3 h-3" />}
                  </button>
                  <div className="text-2xl font-extrabold text-white font-mono tabular-nums tracking-tight leading-tight">
                    {displayPrice.toFixed(2)}
                  </div>

                  {showIndexMenu && !activePosition && (
                    <div className="absolute top-full left-0 mt-1 w-40 bg-[#0d1d24] border border-[#1d3945] rounded-xl shadow-xl p-1 z-30">
                      {INDEX_PRESETS.map((preset, i) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            playFx('click');
                            setSelectedIndexIdx(i);
                            setShowIndexMenu(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between cursor-pointer ${
                            selectedIndexIdx === i ? 'bg-[#15313d] text-[#5ce1e6]' : 'text-slate-300 hover:bg-[#11262f]'
                          }`}
                        >
                          <span>{preset.label}</span>
                          <span className="font-mono text-[10px] text-slate-400">{preset.basePrice.toFixed(0)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Countdown Bell Pill + Cyan Underline */}
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#091418] border border-[#1c3844] text-xs font-extrabold font-mono tabular-nums text-white">
                    <Bell className="w-3.5 h-3.5 text-[#5ce1e6]" />
                    <span>{formatTimer(roundSecondsLeft)}</span>
                  </div>
                  <div className="w-16 h-[3px] rounded-full bg-[#132933] overflow-hidden">
                    <div
                      className="h-full bg-[#5ce1e6] transition-all duration-200"
                      style={{ width: `${timerProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Row 3: 60fps Live Spline Canvas Chart */}
              <div
                ref={canvasWrapRef}
                className="relative w-full h-[230px] sm:h-[260px] rounded-xl overflow-hidden bg-[#0a161b] border border-[#132831]"
              >
                <canvas ref={canvasRef} className="w-full h-full block" />

                {/* Live Floating Active Position P&L Overlay */}
                {activePosition && livePosMetrics && (
                  <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1.5 rounded-xl bg-[#071318]/95 border border-[#1b3a46] flex items-center gap-2.5 shadow-lg">
                    <span
                      className={`text-[11px] font-black px-1.5 py-0.5 rounded ${
                        activePosition.direction === 'up'
                          ? 'bg-[#00c46c]/20 text-[#1ee088]'
                          : 'bg-[#ef234d]/20 text-[#ff4d70]'
                      }`}
                    >
                      {activePosition.direction === 'up' ? '↑ UP' : '↓ DOWN'} {activePosition.leverage}×
                    </span>
                    <div className="font-mono tabular-nums text-xs">
                      <span
                        className={`font-extrabold ${
                          livePosMetrics.pnl >= 0 ? 'text-[#1ee088]' : 'text-[#ff4d70]'
                        }`}
                      >
                        {livePosMetrics.pnl >= 0 ? '+' : ''}
                        {formatMoneyWithUnit(livePosMetrics.pnl, activePosition.currency)}
                      </span>
                      <span className="text-slate-400 text-[10px] ml-1.5">
                        ({livePosMetrics.roePct >= 0 ? '+' : ''}
                        {livePosMetrics.roePct.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                )}

                {/* Settled Outcome Toast Inside Chart */}
                {lastOutcomeBanner && !activePosition && (
                  <div
                    className={`absolute top-2.5 left-2.5 z-10 px-3 py-1.5 rounded-xl border shadow-lg text-xs font-mono font-extrabold tabular-nums ${
                      lastOutcomeBanner.pnl >= 0
                        ? 'bg-[#08241d]/95 border-[#00c46c]/60 text-[#1ee088]'
                        : 'bg-[#2a0f18]/95 border-[#ef234d]/60 text-[#ff4d70]'
                    }`}
                  >
                    {lastOutcomeBanner.outcome === 'bust'
                      ? `BUST · -100%`
                      : `${lastOutcomeBanner.pnl >= 0 ? (isId ? 'MENANG' : 'WIN') : (isId ? 'KALAH' : 'LOSS')} · ${lastOutcomeBanner.pnl >= 0 ? '+' : ''}${formatMoneyWithUnit(lastOutcomeBanner.pnl, lastOutcomeBanner.currency)} (${lastOutcomeBanner.roePct >= 0 ? '+' : ''}${lastOutcomeBanner.roePct.toFixed(1)}%)`}
                  </div>
                )}

                {/* Bottom-Left Live Latency Telemetry */}
                <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#09151b]/90 border border-[#182f3a] flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-200 pointer-events-none">
                  <span className="text-slate-300 font-semibold">Live</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#ef234d]" />
                  <span className="text-slate-300">{latencyMs} ms</span>
                </div>
              </div>

              {/* Admin Pause Notice */}
              {!pulseConfig.enabled && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-xs text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isId
                      ? 'Arena taruhan sedang dijeda sementara oleh Admin.'
                      : 'Betting arena is temporarily paused by Administrator.'}
                  </span>
                </div>
              )}

              {/* Row 4: Up / Down Action Buttons OR Active Cash Out */}
              {!activePosition ? (
                <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                  <button
                    type="button"
                    disabled={!pulseConfig.enabled}
                    onClick={() => handlePlaceBet('up')}
                    className="h-12 rounded-xl bg-[#00c46c] hover:bg-[#00d878] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-[#00c46c]/15 transition-all cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.7]" />
                    <span>{isId ? 'Naik' : 'Up'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!pulseConfig.enabled}
                    onClick={() => handlePlaceBet('down')}
                    className="h-12 rounded-xl bg-[#ef234d] hover:bg-[#ff335c] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-[#ef234d]/15 transition-all cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4 stroke-[2.7]" />
                    <span>{isId ? 'Turun' : 'Down'}</span>
                  </button>
                </div>
              ) : (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={handleCashOutEarly}
                    className={`w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-lg ${
                      (livePosMetrics?.pnl || 0) >= 0
                        ? 'bg-[#00c46c] hover:bg-[#00d878] text-white shadow-[#00c46c]/20'
                        : 'bg-[#1a333e] hover:bg-[#22414f] text-slate-100 border border-[#2d5869]'
                    }`}
                  >
                    <span>
                      {isId ? 'Tarik Sekarang' : 'Cash Out'} ·{' '}
                      {formatMoneyWithUnit(livePosMetrics?.estPayout || 0, activePosition.currency)}
                    </span>
                    <span className="text-xs font-mono opacity-90">
                      ({(livePosMetrics?.roePct || 0) >= 0 ? '+' : ''}
                      {(livePosMetrics?.roePct || 0).toFixed(1)}%)
                    </span>
                  </button>
                </div>
              )}

              {/* Row 5: Bet Amount Controls */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">
                    {isId ? 'Jumlah taruhan' : 'Bet amount'}
                  </span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {equivalentDisplay}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 bg-[#091418] border border-[#182f39] rounded-xl p-1.5">
                  <div className="flex items-center gap-2 flex-1 min-w-0 pl-1.5">
                    <CurrencyBadgeIcon code={currencyMode} size={22} />

                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      <span className="text-sm font-bold text-slate-400 shrink-0">
                        {currencyMode === 'DEMO' ? 'IDR' : currencyMode}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        disabled={Boolean(activePosition)}
                        value={betInput}
                        onChange={e => setBetInput(e.target.value)}
                        className="w-full bg-transparent text-sm font-extrabold text-white font-mono tabular-nums focus:outline-none min-w-0"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(activePosition)}
                      onClick={() => adjustBetMultiplier('half')}
                      className="h-9 min-w-[38px] px-2.5 rounded-lg bg-[#0f222a] hover:bg-[#16313c] border border-[#1d3946] text-xs font-extrabold text-slate-200 transition-colors cursor-pointer"
                    >
                      ½
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(activePosition)}
                      onClick={() => adjustBetMultiplier('double')}
                      className="h-9 min-w-[38px] px-2.5 rounded-lg bg-[#0f222a] hover:bg-[#16313c] border border-[#1d3946] text-xs font-extrabold text-slate-200 transition-colors cursor-pointer"
                    >
                      2×
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(activePosition)}
                      onClick={() => adjustBetMultiplier('max')}
                      className="h-9 min-w-[44px] px-2.5 rounded-lg bg-[#0f222a] hover:bg-[#16313c] border border-[#1d3946] text-xs font-extrabold text-slate-200 transition-colors cursor-pointer"
                    >
                      max
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 6: Leverage Slider & Bust Threshold */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">Leverage</span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {isId
                      ? `Bust pada gerak ${bustMovePct.toFixed(2)}%`
                      : `Bust at a ${bustMovePct.toFixed(2)}% move`}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(activePosition) || leverage <= 10}
                    onClick={() => {
                      playFx('click');
                      setLeverage(v => Math.max(10, v - 10));
                    }}
                    className="w-11 h-11 rounded-xl bg-[#091418] hover:bg-[#11252d] border border-[#182f39] flex items-center justify-center text-slate-200 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                    aria-label={isId ? 'Kurangi Leverage' : 'Decrease Leverage'}
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <div className="flex-1 h-11 rounded-xl bg-[#091418] border border-[#182f39] px-3 flex items-center gap-3">
                    <span className="text-sm font-extrabold text-white font-mono tabular-nums min-w-[44px] shrink-0">
                      {leverage}×
                    </span>

                    <input
                      type="range"
                      min={10}
                      max={Math.max(50, pulseConfig.maxLeverage || 500)}
                      step={10}
                      disabled={Boolean(activePosition)}
                      value={Math.min(leverage, Math.max(50, pulseConfig.maxLeverage || 500))}
                      onChange={e => setLeverage(Number(e.target.value))}
                      className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#9bf2ea] bg-[#1a3440]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(activePosition) || leverage >= Math.max(50, pulseConfig.maxLeverage || 500)}
                    onClick={() => {
                      playFx('click');
                      setLeverage(v => Math.min(Math.max(50, pulseConfig.maxLeverage || 500), v + 10));
                    }}
                    className="w-11 h-11 rounded-xl bg-[#091418] hover:bg-[#11252d] border border-[#182f39] flex items-center justify-center text-slate-200 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                    aria-label={isId ? 'Tambah Leverage' : 'Increase Leverage'}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* History Tab */}
          {bottomTab === 'history' && (
            <div className="bg-[#0d1b21] border border-[#162d36] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  {isId ? 'Riwayat Putaran Anda' : 'Your Round History'}
                </h3>
                {roundHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRoundHistory([])}
                    className="text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                  >
                    {isId ? 'Bersihkan' : 'Clear'}
                  </button>
                )}
              </div>

              {roundHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {isId
                    ? 'Belum ada putaran selesai. Pilih Up atau Down pada tab Arena untuk mulai bermain.'
                    : 'No settled rounds yet. Choose Up or Down on the Play tab to start.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto">
                  {roundHistory.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setSelectedReceipt(item);
                      }}
                      className="w-full text-left p-3 rounded-xl bg-[#091418] hover:bg-[#0e2026] border border-[#162c35] hover:border-[#2a5464] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 text-xs font-extrabold">
                          <span className={item.direction === 'up' ? 'text-[#1ee088]' : 'text-[#ff4d70]'}>
                            {item.direction === 'up' ? '↑ UP' : '↓ DOWN'}
                          </span>
                          <span className="text-white">{item.indexLabel}</span>
                          <span className="text-slate-400 font-mono">{item.leverage}×</span>
                          <span className="text-slate-500 font-mono text-[11px]">{item.timeframe}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {item.entryPrice.toFixed(2)} → {item.exitPrice.toFixed(2)} · {formatMoneyWithUnit(item.betAmount, item.currency)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right font-mono tabular-nums">
                          <div className={`text-xs font-extrabold ${item.pnl >= 0 ? 'text-[#1ee088]' : 'text-[#ff4d70]'}`}>
                            {item.pnl >= 0 ? '+' : ''}
                            {formatMoneyWithUnit(item.pnl, item.currency)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {item.outcome === 'bust' ? 'BUST (-100%)' : `${item.roePct >= 0 ? '+' : ''}${item.roePct.toFixed(2)}%`}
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

          {/* Ranks / Stats Tab */}
          {bottomTab === 'ranks' && (
            <div className="bg-[#0d1b21] border border-[#162d36] rounded-2xl p-4 space-y-4">
              <h3 className="text-sm font-extrabold text-white">
                {isId ? 'Statistik Sesi & Peringkat' : 'Session Stats & Ranks'}
              </h3>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 rounded-xl bg-[#091418] border border-[#162c35] text-center">
                  <div className="text-[11px] text-slate-400">{isId ? 'Putaran' : 'Rounds'}</div>
                  <div className="text-base font-extrabold text-white font-mono tabular-nums mt-0.5">{sessionStats.total}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#091418] border border-[#162c35] text-center">
                  <div className="text-[11px] text-slate-400">{isId ? 'Rasio Menang' : 'Win Rate'}</div>
                  <div className="text-base font-extrabold text-[#1ee088] font-mono tabular-nums mt-0.5">{sessionStats.winRate}%</div>
                </div>
                <div className="p-3 rounded-xl bg-[#091418] border border-[#162c35] text-center">
                  <div className="text-[11px] text-slate-400">{isId ? 'ROE Terbaik' : 'Best ROE'}</div>
                  <div className="text-base font-extrabold text-[#5ce1e6] font-mono tabular-nums mt-0.5">
                    +{sessionStats.bestRoe.toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#091418] border border-[#162c35] flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">{isId ? 'Total Profit Bersih (Est. IDR)' : 'Session Net P&L (Est. IDR)'}</span>
                <span className={`font-mono font-extrabold tabular-nums ${sessionStats.netPnl >= 0 ? 'text-[#1ee088]' : 'text-[#ff4d70]'}`}>
                  {sessionStats.netPnl >= 0 ? '+' : ''}Rp {Math.round(sessionStats.netPnl).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          )}

          {/* Rules Tab */}
          {bottomTab === 'rules' && (
            <div className="bg-[#0d1b21] border border-[#162d36] rounded-2xl p-4 space-y-3 text-xs text-slate-300 leading-relaxed">
              <h3 className="text-sm font-extrabold text-white">
                {isId ? 'Cara Bermain Pulse Index' : 'How Pulse Index Works'}
              </h3>
              <p>
                {isId
                  ? `1. Pilih durasi putaran (10s, 30s, 2m, atau 10m), jumlah taruhan, dan leverage dari 10× hingga ${Math.max(50, pulseConfig.maxLeverage || 500)}×.`
                  : `1. Select a round duration (10s, 30s, 2m, or 10m), your bet amount, and leverage from 10× up to ${Math.max(50, pulseConfig.maxLeverage || 500)}×.`}
              </p>
              <p>
                {isId
                  ? '2. Tekan Up jika yakin harga Index naik di akhir timer, atau Down jika yakin harga turun.'
                  : '2. Tap Up if you predict the Index price rises before expiry, or Down if it falls.'}
              </p>
              <p>
                {isId
                  ? `3. Keuntungan/kerugian dihitung proporsional: ROE% = Pergerakan Harga (%) × Leverage (maks. payout ${pulseConfig.maxPayoutMultiplier}× taruhan${pulseConfig.houseFeePercent > 0 ? `, biaya platform ${pulseConfig.houseFeePercent}% dari profit` : ''}). Anda juga dapat Cash Out lebih awal kapan saja.`
                  : `3. Return is proportional: ROE% = Price Move (%) × Leverage (max payout ${pulseConfig.maxPayoutMultiplier}× bet${pulseConfig.houseFeePercent > 0 ? `, ${pulseConfig.houseFeePercent}% profit fee` : ''}). You may Cash Out early anytime.`}
              </p>
              <p className="text-amber-300 font-semibold">
                {isId
                  ? `4. Batas Bust: Jika harga bergerak berlawanan sebesar ${bustMovePct.toFixed(2)}% pada leverage ${leverage}×, posisi otomatis Bust (-100%).`
                  : `4. Bust Rule: If price moves ${bustMovePct.toFixed(2)}% against your direction at ${leverage}× leverage, the position busts immediately (-100%).`}
              </p>
            </div>
          )}

          {/* Wallet Tab */}
          {bottomTab === 'wallet' && (
            <div className="bg-[#0d1b21] border border-[#162d36] rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  {isId ? 'Dompet Multi-Jaringan' : 'Multi-Chain Game Wallet'}
                </h3>
                <span className="text-xs font-mono font-bold text-[#5ce1e6]">
                  Total ${walletPortfolio.totalUsd.toFixed(2)}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {isId ? 'Pilih Mata Uang Taruhan' : 'Select Betting Currency'}
                </div>
                <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                  {GAME_CURRENCY_LIST.map(item => {
                    const val =
                      item.code === 'DEMO'
                        ? demoBalanceIdr
                        : fundingSource && fundingSource !== 'ALL_NETWORKS'
                        ? (() => {
                            const picked = walletPortfolio.assets.find(a => a.key === fundingSource);
                            if (!picked) return 0;
                            return picked.symbol === item.code
                              ? picked.amount
                              : convertUsdToGameCurrency(picked.valueUsd, item.code, idrPerUsd);
                          })()
                        : convertUsdToGameCurrency(walletPortfolio.totalUsd, item.code, idrPerUsd);
                    const active = currencyMode === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          playFx('click');
                          setCurrencyMode(item.code);
                          savePreferredGameCurrency(item.code);
                        }}
                        className={`w-full p-2.5 rounded-xl border flex items-center justify-between transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#122a33] border-[#5ce1e6]/60 text-white'
                            : 'bg-[#091418] border-[#162c35] text-slate-300 hover:bg-[#0f2128]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 text-left">
                          <Check className={`w-4 h-4 shrink-0 ${active ? 'text-[#5ce1e6]' : 'opacity-0'}`} />
                          <CurrencyBadgeIcon code={item.code} size={20} />
                          <div>
                            <div className="text-xs font-extrabold">{item.code}</div>
                            <div className="text-[10px] text-slate-400">
                              {isId ? item.nameId : item.nameEn}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold font-mono tabular-nums text-[#5ce1e6]">
                          {formatBalanceValue(val, item.code)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {currencyMode !== 'DEMO' && (
                <div className="space-y-1.5 border-t border-[#162d36] pt-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {isId ? 'Sumber Saldo Jaringan (BNB · SOL · POL · TRX · ETH · BTC)' : 'Wallet Network Source'}
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        playFx('click');
                        setFundingSource('ALL_NETWORKS');
                        savePreferredFundingSource('ALL_NETWORKS');
                      }}
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                        fundingSource === 'ALL_NETWORKS'
                          ? 'bg-[#122a33] border-emerald-400/50 text-white'
                          : 'bg-[#091418] border-[#162c35] text-slate-300'
                      }`}
                    >
                      <span className="font-bold">
                        {isId ? 'Semua Jaringan Wallet (Auto)' : 'All Wallet Networks (Auto)'}
                      </span>
                      <span className="font-mono text-emerald-300 font-bold">
                        ${walletPortfolio.totalUsd.toFixed(2)}
                      </span>
                    </button>

                    {walletPortfolio.positiveAssets.map(asset => {
                      const active = fundingSource === asset.key;
                      return (
                        <button
                          key={asset.key}
                          type="button"
                          onClick={() => {
                            playFx('click');
                            setFundingSource(asset.key);
                            savePreferredFundingSource(asset.key);
                          }}
                          className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                            active
                              ? 'bg-[#122a33] border-[#5ce1e6]/60 text-white'
                              : 'bg-[#091418] border-[#162c35] text-slate-300'
                          }`}
                        >
                          <div className="text-left">
                            <span className="font-bold">{asset.symbol}</span>{' '}
                            <span className="text-[10px] text-slate-400">({asset.networkName})</span>
                          </div>
                          <span className="font-mono text-[#5ce1e6]">
                            {asset.amount.toLocaleString('en-US', { maximumFractionDigits: 6 })} {asset.symbol} · ${asset.valueUsd.toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playFx('click');
                    setDemoBalanceIdr(DEFAULT_DEMO_IDR);
                    setCurrencyMode('DEMO');
                    showToast({
                      type: 'success',
                      title: isId ? 'Saldo Demo Siap' : 'Demo Ready',
                      message: isId
                        ? 'Saldo Demo diatur ke Rp 1.000.000.'
                        : 'Demo balance set to Rp 1,000,000.'
                    });
                  }}
                  className="h-11 rounded-xl bg-[#091418] hover:bg-[#132933] border border-[#1d3945] text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#5ce1e6]" />
                  <span>{isId ? 'Reset Demo' : 'Reset Demo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playFx('click');
                    onClose();
                    onOpenDeposit?.();
                  }}
                  className="h-11 rounded-xl bg-[#9bf2ea] hover:bg-[#7ae8de] text-[#062025] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>{isId ? 'Deposit QRIS' : 'Deposit'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* 3. Bottom Navigation Bar (5 Functional Tabs) */}
      <nav className="shrink-0 bg-[#09151b] border-t border-[#142831] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,8px))]">
        <div className="max-w-lg mx-auto grid grid-cols-5 gap-1">
          {(
            [
              { id: 'play', label: isId ? 'Arena' : 'Play', icon: TrendingUp },
              { id: 'history', label: isId ? 'Riwayat' : 'History', icon: History },
              { id: 'ranks', label: isId ? 'Skor' : 'Ranks', icon: Crown },
              { id: 'rules', label: isId ? 'Aturan' : 'Rules', icon: BookOpen },
              { id: 'wallet', label: isId ? 'Dompet' : 'Wallet', icon: ShieldCheck }
            ] as const
          ).map(tab => {
            const Icon = tab.icon;
            const active = bottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playFx('click');
                  setBottomTab(tab.id);
                }}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-[#5ce1e6]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="text-[11px] font-semibold whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <GameBetReceiptModal
        receipt={
          selectedReceipt
            ? {
                id: selectedReceipt.id,
                gameType: 'pulse',
                gameTitle: 'Pulse Index',
                playerName: activeAccount?.name || 'Player',
                timestamp: selectedReceipt.timestamp,
                betAmount: selectedReceipt.betAmount,
                multiplier:
                  selectedReceipt.betAmount > 0 && selectedReceipt.payout > 0
                    ? selectedReceipt.payout / selectedReceipt.betAmount
                    : 0,
                payoutAmount: selectedReceipt.payout,
                currency: selectedReceipt.currency,
                isWin: selectedReceipt.pnl > 0,
                subtitle: `${selectedReceipt.direction === 'up' ? '↑ UP' : '↓ DOWN'} · ${selectedReceipt.indexLabel}`,
                extraMeta: [
                  { label: 'Leverage', value: `${selectedReceipt.leverage}×` },
                  {
                    label: isId ? 'Harga' : 'Price',
                    value: `${selectedReceipt.entryPrice.toFixed(2)} → ${selectedReceipt.exitPrice.toFixed(2)}`
                  }
                ],
                formatMoney: formatMoneyWithUnit
              }
            : null
        }
        isId={isId}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
