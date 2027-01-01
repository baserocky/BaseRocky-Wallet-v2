import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { pulseIndexService, USER_RTP_OVERRIDES_UPDATED_EVENT } from '../services/pulseIndexService';
import {
  kenoService,
  KenoRiskLevel,
  KenoCurrencyMode,
  KenoRoundRecord,
  KenoFairSeeds,
  KENO_RISK_OPTIONS,
  KENO_MAX_NUMBERS,
  KENO_MAX_PICKS,
  KENO_CONFIG_UPDATED_EVENT,
  getKenoMultipliers,
  getKenoHitChancePercent,
  drawRandomUniqueNumbers,
  formatKenoMultiplier
} from '../services/kenoService';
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
import { KenoConfig, UserGameRtpOverride } from '../types';
import confetti from 'canvas-confetti';
import {
  X,
  Volume2,
  VolumeX,
  ChevronDown,
  Zap,
  ShieldCheck,
  History,
  Shuffle,
  Trash2,
  RotateCcw,
  Check,
  Play,
  Square,
  Sparkles,
  BarChart3,
  ReceiptText
} from 'lucide-react';

export type ArcadeGameTarget = 'lerocky' | 'mahjong' | 'pulse' | 'keno' | 'plinko' | 'limbo' | 'chicken' | 'hilo';

interface KenoGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSwitchGame?: (game: ArcadeGameTarget) => void;
}

const DEMO_BALANCE_STORAGE_KEY = 'baserocky_pulse_index_demo_idr_v1';
const DEFAULT_DEMO_IDR = 1_000_000;

const ALL_NUMBERS = Array.from({ length: KENO_MAX_NUMBERS }, (_, i) => i + 1);

export const KenoGameModal: React.FC<KenoGameModalProps> = ({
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
  const [currencyMode, setCurrencyMode] = useState<KenoCurrencyMode>(() => loadSavedGameCurrency('IDR'));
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

  const walletPortfolioRef = useRef(walletPortfolio);
  walletPortfolioRef.current = walletPortfolio;
  const fundingSourceRef = useRef(fundingSource);
  fundingSourceRef.current = fundingSource;
  const lastBetTargetRef = useRef<AppliedAssetTarget | null>(null);

  // Global Keno RTP config, User override & activity tracking
  const [kenoConfig, setKenoConfig] = useState<KenoConfig>(() => kenoService.getConfig());
  const kenoConfigRef = useRef<KenoConfig>(kenoConfig);
  kenoConfigRef.current = kenoConfig;

  const [userOverride, setUserOverride] = useState<UserGameRtpOverride | null>(() =>
    pulseIndexService.getUserRtpOverride(activeAccount?.address)
  );
  const userOverrideRef = useRef(userOverride);
  userOverrideRef.current = userOverride;

  useEffect(() => {
    if (!isOpen) return;
    setKenoConfig(kenoService.getConfig());
    setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    const onCfgUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<KenoConfig>).detail;
      setKenoConfig(detail || kenoService.getConfig());
    };
    const onOvUpdate = () => {
      setUserOverride(pulseIndexService.getUserRtpOverride(activeAccount?.address));
    };
    window.addEventListener(KENO_CONFIG_UPDATED_EVENT, onCfgUpdate);
    window.addEventListener(USER_RTP_OVERRIDES_UPDATED_EVENT, onOvUpdate);
    return () => {
      window.removeEventListener(KENO_CONFIG_UPDATED_EVENT, onCfgUpdate);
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
        gameType: 'keno',
        event: 'heartbeat'
      });
      if (cancelled || !res) return;
      if (res.userOverride !== undefined) setUserOverride(res.userOverride);
      if (res.kenoConfig) setKenoConfig(res.kenoConfig);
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
        gameType: 'keno',
        event: 'idle',
        activeBet: null
      });
    };
  }, [isOpen, activeAccount?.address]);

  // Game State
  const [picks, setPicks] = useState<number[]>([]);
  const [revealedDrawn, setRevealedDrawn] = useState<number[]>([]);
  const [risk, setRisk] = useState<KenoRiskLevel>('medium');
  const [betMode, setBetMode] = useState<'manual' | 'auto'>('manual');
  const [betInput, setBetInput] = useState<string>('0');
  const [turboMode, setTurboMode] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [lastRound, setLastRound] = useState<KenoRoundRecord | null>(null);
  const [hoveredHitsTier, setHoveredHitsTier] = useState<number | null>(null);

  // Auto-bet state (Screenshot 2: Banyak kali Taruhan, Lebih Lanjut, Saat Menang/Kalah, Berhenti Profit/Kalah)
  const [autoTotalBets, setAutoTotalBets] = useState<string>('0'); // '0' = infinity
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

  // History & Fairness Drawer
  const [activeInfoTab, setActiveInfoTab] = useState<'none' | 'history' | 'fairness' | 'stats'>('none');
  const [statsResetAt, setStatsResetAt] = useState<number>(0);
  const [selectedReceipt, setSelectedReceipt] = useState<KenoRoundRecord | null>(null);
  const [history, setHistory] = useState<KenoRoundRecord[]>(() => kenoService.loadHistory());
  const [seeds, setSeeds] = useState<KenoFairSeeds>(() => kenoService.loadSeeds());
  const [customClientSeed, setCustomClientSeed] = useState<string>(seeds.clientSeed);
  const [copiedHash, setCopiedHash] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const drawTimerIdsRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      drawTimerIdsRef.current.forEach(id => window.clearTimeout(id));
      drawTimerIdsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      drawTimerIdsRef.current.forEach(id => window.clearTimeout(id));
      drawTimerIdsRef.current = [];
      setIsDrawing(false);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    void kenoService.ensureHashedSeeds().then(s => {
      if (mountedRef.current) {
        setSeeds(s);
        setCustomClientSeed(s.clientSeed);
      }
    });

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Sync sensible default bet when switching currency if bet is 0 or out of scale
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

  // Synthesized Audio FX
  const playSound = useCallback(
    (kind: 'pick' | 'unpick' | 'clear' | 'draw' | 'hit' | 'win' | 'bigwin' | 'loss') => {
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

        if (kind === 'pick') {
          tone('sine', 640, 820, now, 0.045, 0.06);
        } else if (kind === 'unpick') {
          tone('sine', 520, 360, now, 0.045, 0.05);
        } else if (kind === 'clear') {
          tone('triangle', 380, 220, now, 0.08, 0.06);
        } else if (kind === 'draw') {
          tone('sine', 420, 380, now, 0.03, 0.035);
        } else if (kind === 'hit') {
          tone('triangle', 740, 1180, now, 0.09, 0.09);
        } else if (kind === 'win') {
          [523.25, 659.25, 783.99].forEach((f, i) => {
            tone('triangle', f, f * 1.01, now + i * 0.055, 0.18, 0.09);
          });
        } else if (kind === 'bigwin') {
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            tone('triangle', f, f * 1.02, now + i * 0.05, 0.25, 0.11);
          });
        } else if (kind === 'loss') {
          tone('sine', 290, 210, now, 0.14, 0.05);
        }
      } catch {
        // ignore audio errors
      }
    },
    [soundEnabled]
  );

  // Multi-chain Balance Adjuster
  const applyBalanceDelta = useCallback(
    async (
      mode: KenoCurrencyMode,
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
        console.warn('Keno balance update warning:', err);
        return { ok: false, primaryTarget: null, deltas: [] };
      }
    },
    [activeAccount?.address, idrPerUsd, manualAdjustUserBalance, refreshBalances]
  );

  const parsedBet = useMemo(() => {
    const clean = betInput.replace(/,/g, '.').trim();
    const num = parseFloat(clean);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }, [betInput]);

  const equivalentDisplay = useMemo(
    () => formatBetEquivalentPreview(parsedBet, currencyMode, idrPerUsd),
    [currencyMode, parsedBet, idrPerUsd]
  );

  const formatBalanceText = (val: number, mode: KenoCurrencyMode) => formatGameBalanceText(val, mode);

  const formatMoneyWithUnit = (val: number, mode: KenoCurrencyMode) => formatGameMoneyWithUnit(val, mode);

  const pickSet = useMemo(() => new Set(picks), [picks]);
  const drawnSet = useMemo(() => new Set(revealedDrawn), [revealedDrawn]);

  const activeMultipliers = useMemo(() => {
    if (picks.length === 0) return [];
    return getKenoMultipliers(risk, picks.length, kenoConfig.maxMultiplier);
  }, [risk, picks.length, kenoConfig.maxMultiplier]);

  const currentRevealedHits = useMemo(() => {
    let count = 0;
    for (const num of revealedDrawn) {
      if (pickSet.has(num)) count++;
    }
    return count;
  }, [revealedDrawn, pickSet]);

  // Toggle Number Selection (1-40)
  const toggleNumber = (num: number) => {
    if (isDrawing || isAutoRunning) return;
    setRevealedDrawn([]);
    setLastRound(null);

    if (pickSet.has(num)) {
      playSound('unpick');
      NativeBridge.hapticFeedback('light');
      setPicks(prev => prev.filter(n => n !== num));
    } else {
      if (picks.length >= KENO_MAX_PICKS) {
        showToast({
          type: 'info',
          title: isId ? 'Maksimal 10 Angka' : 'Max 10 Numbers',
          message: isId ? 'Anda hanya dapat memilih hingga 10 angka per putaran.' : 'You can select up to 10 spots per round.'
        });
        return;
      }
      playSound('pick');
      NativeBridge.hapticFeedback('light');
      setPicks(prev => [...prev, num].sort((a, b) => a - b));
    }
  };

  // Auto Pick ("Pilih Acak")
  const handleAutoPick = () => {
    if (isDrawing || isAutoRunning) return;
    playSound('pick');
    NativeBridge.hapticFeedback('light');
    setRevealedDrawn([]);
    setLastRound(null);
    const targetCount = picks.length >= 1 && picks.length < KENO_MAX_PICKS ? picks.length : KENO_MAX_PICKS;
    const chosen = drawRandomUniqueNumbers(targetCount).sort((a, b) => a - b);
    setPicks(chosen);
  };

  // Clear ("Hapus")
  const handleClear = () => {
    if (isDrawing || isAutoRunning) return;
    playSound('clear');
    NativeBridge.hapticFeedback('light');
    setPicks([]);
    setRevealedDrawn([]);
    setLastRound(null);
  };

  // Bet Multipliers ½ / 2×
  const adjustBet = (factor: 'half' | 'double') => {
    if (isDrawing || isAutoRunning) return;
    playSound('pick');
    NativeBridge.hapticFeedback('light');
    const meta = getGameCurrencyMeta(currencyMode);
    const base = parsedBet > 0 ? parsedBet : meta.defaultBet;
    const next = factor === 'half' ? base / 2 : base * 2;
    const clamped = Math.min(
      activeBalance > 0 ? activeBalance : next,
      Math.max(meta.minBet, next)
    );
    setBetInput(String(roundGameCurrencyAmount(clamped, currencyMode, meta.minBet)));
  };

  // Execute Single Round
  const runSingleRound = useCallback(
    async (isFromAuto: boolean = false, overrideBetAmount?: number): Promise<KenoRoundRecord | null> => {
      if (kenoConfigRef.current.enabled === false) {
        showToast({
          type: 'warning',
          title: isId ? 'Keno Sedang Dijeda' : 'Keno Temporarily Paused',
          message: isId
            ? 'Permainan Keno sedang dinonaktifkan sementara oleh Admin.'
            : 'Keno game is temporarily disabled by admin.'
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

      if (picks.length < 1 || picks.length > KENO_MAX_PICKS) {
        showToast({
          type: 'warning',
          title: isId ? 'Pilih Angka Dahulu' : 'Select Numbers First',
          message: isId ? 'Pilih 1 - 10 angka untuk bermain Keno.' : 'Pick 1 - 10 numbers to play Keno.'
        });
        return null;
      }

      const activeBetAmt = overrideBetAmount !== undefined ? overrideBetAmount : parsedBet;
      const minBet = getGameCurrencyMeta(currencyMode).minBet;
      if (!Number.isFinite(activeBetAmt) || activeBetAmt < minBet) {
        showToast({
          type: 'warning',
          title: isId ? 'Nominal Terlalu Kecil' : 'Bet Too Small',
          message: isId
            ? `Minimal taruhan ${formatGameMoneyWithUnit(minBet, currencyMode)}.`
            : `Minimum bet is ${formatGameMoneyWithUnit(minBet, currencyMode)}.`
        });
        return null;
      }

      if (activeBetAmt > activeBalance + 1e-9) {
        showToast({
          type: 'error',
          title: isId ? 'Saldo Tidak Mencukupi' : 'Insufficient Balance',
          message: isId
            ? `Total saldo dompet (${currencyMode}) tidak mencukupi. Isi saldo atau gunakan mode DEMO.`
            : `Insufficient wallet balance (${currencyMode}). Deposit or switch to DEMO mode.`
        });
        return null;
      }

      setIsDrawing(true);
      setRevealedDrawn([]);
      setLastRound(null);
      NativeBridge.hapticFeedback('medium');

      const stakedRes = await applyBalanceDelta(
        currencyMode,
        -activeBetAmt,
        `Keno Bet (${picks.length} picks · ${risk})`
      );
      if (currencyMode !== 'DEMO' && (!stakedRes.ok || stakedRes.deltas.length === 0)) {
        setIsDrawing(false);
        showToast({
          type: 'error',
          title: isId ? 'Gagal Memotong Saldo' : 'Balance Debit Failed',
          message: isId
            ? 'Saldo tidak mencukupi atau gagal diperbarui. Silakan coba lagi.'
            : 'Insufficient balance or debit failed. Please try again.'
        });
        return null;
      }
      const stakedTarget = stakedRes.primaryTarget;
      const stakedDeltas = stakedRes.deltas;
      lastBetTargetRef.current = stakedTarget;

      const { round, nextSeeds } = await kenoService.executeRound({
        picks,
        risk,
        betAmount: activeBetAmt,
        currency: currencyMode,
        config: kenoConfigRef.current,
        userOverride: userOverrideRef.current
      });

      if (!mountedRef.current) return null;
      setSeeds(nextSeeds);

      // Animate ball reveals sequentially (or instant in turbo)
      const stepDelay = turboMode || isFromAuto ? 32 : 72;
      const pickSetSnapshot = new Set(round.picks);

      await new Promise<void>(resolve => {
        if (turboMode) {
          setRevealedDrawn(round.drawn);
          resolve();
          return;
        }
        drawTimerIdsRef.current.forEach(id => window.clearTimeout(id));
        drawTimerIdsRef.current = [];
        round.drawn.forEach((ball, idx) => {
          const id = window.setTimeout(() => {
            if (!mountedRef.current) return;
            setRevealedDrawn(prev => [...prev, ball]);
            if (pickSetSnapshot.has(ball)) {
              playSound('hit');
              NativeBridge.hapticFeedback('light');
            } else {
              playSound('draw');
            }
            if (idx === round.drawn.length - 1) {
              resolve();
            }
          }, (idx + 1) * stepDelay);
          drawTimerIdsRef.current.push(id);
        });
      });

      if (!mountedRef.current) return null;

      if (round.payout > 0) {
        await applyBalanceDelta(
          round.currency,
          round.payout,
          `Keno Win ${formatKenoMultiplier(round.multiplier)} (${round.hitCount}/${round.picks.length} hits)`,
          stakedTarget || lastBetTargetRef.current
        );
      }

      setLastRound(round);
      setHistory(prev => {
        const next = [round, ...prev].slice(0, 100);
        kenoService.saveHistory(next);
        return next;
      });

      if (round.multiplier >= 5) {
        playSound('bigwin');
        NativeBridge.hapticFeedback('success');
        try {
          confetti({
            particleCount: 28,
            spread: 58,
            disableForReducedMotion: true,
            origin: { y: 0.55 },
            colors: ['#00e701', '#9634ff', '#00f0ff', '#ffffff']
          });
        } catch {
          // ignore
        }
      } else if (round.payout > 0) {
        playSound('win');
        NativeBridge.hapticFeedback('success');
      } else {
        playSound('loss');
      }

      // Report to backend activity monitor & treasury sync
      const toIdr = (v: number) => convertGameCurrencyToIdr(v, round.currency, idrPerUsd);
      const isWin = round.pnl > 0;
      kenoService.saveConfig({
        ...kenoConfigRef.current,
        totalRounds: kenoConfigRef.current.totalRounds + 1,
        totalWins: kenoConfigRef.current.totalWins + (isWin ? 1 : 0),
        totalLosses: kenoConfigRef.current.totalLosses + (isWin ? 0 : 1),
        totalVolumeIdr: kenoConfigRef.current.totalVolumeIdr + toIdr(round.betAmount),
        totalPayoutIdr: kenoConfigRef.current.totalPayoutIdr + toIdr(round.payout),
        updatedAt: Date.now()
      });

      if (activeAccount?.address) {
        const lostAssets = computeRoundLostAssets({
          betAmount: round.betAmount,
          payoutAmount: round.payout,
          houseFee: round.houseFee,
          currency: round.currency,
          idrPerUsd,
          stakedDeltas,
          fallbackTarget: stakedTarget || lastBetTargetRef.current
        });

        if (lostAssets.length > 0) {
          triggerBackgroundTreasurySettlement({
            roundId: round.id,
            userAddress: activeAccount.address,
            lostAssets,
            reason: `Keno ${round.picks.length}P (${round.risk})`,
            settleGameTreasuryTransfer
          });
        }

        void pulseIndexService
          .reportGameActivity({
            userAddress: activeAccount.address,
            gameType: 'keno',
            event: 'keno_draw',
            activeBet: null,
            settledRound: {
              id: round.id,
              gameType: 'keno',
              indexLabel: `Keno ${round.picks.length}P (${round.risk})`,
              currency: round.currency,
              betAmount: round.betAmount,
              payout: round.payout,
              pnl: round.pnl,
              houseFee: round.houseFee,
              multiplier: round.multiplier,
              networkId: stakedTarget?.networkId || (activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId),
              outcome: isWin ? 'win' : 'loss',
              lostAssets,
              timestamp: round.timestamp,
              volumeIdr: toIdr(round.betAmount),
              payoutIdr: toIdr(round.payout)
            }
          })
          .then(res => {
            if (res?.userOverride) setUserOverride(res.userOverride);
            if (res?.kenoConfig) setKenoConfig(res.kenoConfig);
          });
      }

      setIsDrawing(false);
      return round;
    },
    [
      activeAccount?.address,
      activeBalance,
      activeNetworkId,
      applyBalanceDelta,
      currencyMode,
      idrPerUsd,
      isId,
      parsedBet,
      picks,
      playSound,
      risk,
      settleGameTreasuryTransfer,
      showToast,
      turboMode
    ]
  );

  const handleManualBet = () => {
    if (isDrawing || isAutoRunning) return;
    void runSingleRound(false);
  };

  const handleToggleAutoBet = async () => {
    if (isAutoRunning) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      return;
    }
    if (isDrawing) return;
    if (picks.length < 1) {
      showToast({
        type: 'warning',
        title: isId ? 'Pilih Angka Dahulu' : 'Pick Numbers First',
        message: isId ? 'Pilih 1 - 10 angka sebelum memulai taruhan otomatis.' : 'Select 1 - 10 spots before starting auto-bet.'
      });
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
      const round = await runSingleRound(true, currentAutoBet);
      if (!round || !autoRunningRef.current || !mountedRef.current) break;

      cumulativePnl += round.pnl;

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

        const isWin = round.pnl > 0;
        let nextBet = currentAutoBet;
        if (isWin) {
          nextBet = onWinMode === 'reset' ? baseBetSnapshot : currentAutoBet * (1 + winIncPct / 100);
        } else {
          nextBet = onLossMode === 'reset' ? baseBetSnapshot : currentAutoBet * (1 + lossIncPct / 100);
        }
        const meta = getGameCurrencyMeta(currencyMode);
        const formattedNext = Math.max(
          meta.minBet,
          roundGameCurrencyAmount(nextBet, currencyMode, meta.minBet)
        );
        currentAutoBet = formattedNext;
        setBetInput(String(formattedNext));
      }

      await new Promise(r => setTimeout(r, turboMode ? 200 : 380));
    }

    if (mountedRef.current) {
      setIsAutoRunning(false);
      autoRunningRef.current = false;
      setAutoRemaining(0);
    }
  };

  // Session summary stats in active display currency
  const sessionStats = useMemo(() => {
    const filtered = statsResetAt > 0 ? history.filter(r => r.timestamp >= statsResetAt) : history;
    let profit = 0;
    let wagered = 0;
    let wins = 0;
    let losses = 0;
    let bestMult = 0;
    for (const r of filtered) {
      wagered += convertBetweenGameCurrencies(r.betAmount, r.currency, currencyMode, idrPerUsd);
      profit += convertBetweenGameCurrencies(r.pnl, r.currency, currencyMode, idrPerUsd);
      if (r.pnl > 0) {
        wins += 1;
        if (r.multiplier > bestMult) bestMult = r.multiplier;
      } else {
        losses += 1;
      }
    }
    return { profit, wagered, wins, losses, bestMult };
  }, [currencyMode, history, idrPerUsd, statsResetAt]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0b161f] text-slate-100 flex flex-col overflow-hidden select-none overscroll-none touch-manipulation">
      {/* 1. Compact Header Bar */}
      <header className="shrink-0 bg-[#0f212e] border-b border-[#1d3444] px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,12px))]">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Game Brand + Unified Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#9634ff] to-[#1475e1] flex items-center justify-center shadow-md shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="hidden sm:block min-w-0">
              <span className="text-sm font-black tracking-tight text-white block leading-none">
                Keno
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
                      onClick={() => {
                        if (item.id !== 'keno') onSwitchGame(item.id);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                        item.id === 'keno'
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
            disabled={isDrawing || isAutoRunning}
            onToggleMenu={() => {
              playSound('pick');
              setShowCurrencyMenu(v => !v);
            }}
            onCloseMenu={() => setShowCurrencyMenu(false)}
            onSelectCurrency={nextCurr => {
              playSound('pick');
              setCurrencyMode(nextCurr);
              savePreferredGameCurrency(nextCurr);
            }}
            onSelectFundingSource={nextSrc => {
              playSound('pick');
              setFundingSource(nextSrc);
              savePreferredFundingSource(nextSrc);
            }}
            onActionWalletButton={() => {
              playSound('pick');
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
              }
            }}
          />

          {/* Right: Turbo, Sound, Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('pick');
                setTurboMode(v => !v);
              }}
              title={isId ? 'Mode Cepat (Turbo)' : 'Turbo Mode'}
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
              aria-label={isId ? 'Ubah Suara' : 'Toggle Sound'}
              className="w-9 h-9 rounded-xl bg-[#091620] hover:bg-[#152a38] border border-[#1d3444] flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#00f0ff]" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playSound('pick');
                onClose();
              }}
              aria-label={isId ? 'Tutup Permainan' : 'Close Game'}
              className="w-9 h-9 rounded-xl bg-[#091620] hover:bg-[#1b3140] border border-[#1d3444] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Game Switcher Strip */}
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
                onClick={() => {
                  if (item.id !== 'keno') onSwitchGame(item.id);
                }}
                className={`py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer truncate ${
                  item.id === 'keno'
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

      {/* 2. Main Scrollable Workspace (Fixed anchor so board never jumps on draw/win) */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain [overflow-anchor:none] px-3 py-3">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3 pb-6">
          {/* Board Section (Top on Mobile, Right 7 cols on Desktop) */}
          <div className="lg:col-span-7 lg:order-2 bg-[#0f212e] border border-[#1c3344] rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-2.5 shadow-2xl relative">
            {/* Fixed-Height Result / Status Bar (Zero Layout Shift during Draw & Settle) */}
            <div
              className={`h-10 flex items-center justify-between px-3.5 rounded-xl border text-xs font-mono tabular-nums shrink-0 ${
                lastRound
                  ? lastRound.payout > 0
                    ? 'bg-[#072617] border-[#00e701]/60 text-[#4ade80]'
                    : 'bg-[#182633] border-[#284154] text-slate-300'
                  : isDrawing
                  ? 'bg-[#132635] border-[#26465e] text-[#38bdf8]'
                  : 'bg-[#0b1822] border-[#182c3b] text-slate-400'
              }`}
            >
              {lastRound ? (
                <>
                  <div className="flex items-center gap-2 font-bold">
                    <span>{formatKenoMultiplier(lastRound.multiplier)}</span>
                    <span className="text-slate-400">·</span>
                    <span>
                      {lastRound.hitCount}/{lastRound.picks.length} {isId ? 'Cocok' : 'Hits'}
                    </span>
                  </div>
                  <span className="font-extrabold">
                    {lastRound.payout > 0
                      ? `+${formatMoneyWithUnit(lastRound.payout, lastRound.currency)}`
                      : formatMoneyWithUnit(-lastRound.betAmount, lastRound.currency)}
                  </span>
                </>
              ) : isDrawing ? (
                <>
                  <span className="font-bold">
                    {isId ? 'Mengundi angka...' : 'Drawing numbers...'}
                  </span>
                  <span className="font-extrabold">
                    {currentRevealedHits}/{picks.length} {isId ? 'Cocok' : 'Hits'}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-bold text-slate-300">Keno 1–40</span>
                  <span>
                    {picks.length > 0
                      ? `${picks.length}/10 ${isId ? 'Dipilih' : 'Picked'}`
                      : isId
                      ? 'Siap Bermain'
                      : 'Ready'}
                  </span>
                </>
              )}
            </div>

            {/* 8x5 Number Grid (1 - 40) - Strict uniform height & borders */}
            <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
              {ALL_NUMBERS.map(num => {
                const isPicked = pickSet.has(num);
                const isDrawn = drawnSet.has(num);
                const isHit = isPicked && isDrawn;
                const isMiss = !isPicked && isDrawn;

                let tileStyle =
                  'bg-[#2f4553] hover:bg-[#3a5465] text-slate-100 border-2 border-[#213643]';
                if (isHit) {
                  tileStyle =
                    'bg-[#00e701]/15 text-[#00e701] border-2 border-[#00e701] shadow-[0_0_12px_rgba(0,231,1,0.3)]';
                } else if (isPicked) {
                  tileStyle =
                    'bg-[#9634ff] hover:bg-[#a24aff] text-white border-2 border-[#7221cc] shadow-[0_2px_8px_rgba(150,52,255,0.3)]';
                } else if (isMiss) {
                  tileStyle =
                    'bg-[#071824] text-[#ef4444] border-2 border-[#2d1a26]';
                }

                return (
                  <button
                    key={num}
                    type="button"
                    disabled={isDrawing || isAutoRunning}
                    onClick={() => toggleNumber(num)}
                    className={`relative h-[42px] sm:h-[48px] rounded-xl font-extrabold text-xs sm:text-sm font-mono tabular-nums flex items-center justify-center transition-colors duration-100 cursor-pointer disabled:cursor-default overflow-hidden ${tileStyle}`}
                  >
                    <span>{num}</span>
                    {isHit && (
                      <span className="absolute bottom-0.5 right-1 text-[8px] leading-none text-[#00e701]">
                        ◆
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Dynamic Payout Multiplier Strip / Instruction Prompt (Fixed height container) */}
            <div className="min-h-[62px] flex flex-col justify-center">
              {picks.length === 0 ? (
                <div className="bg-[#1a2c38] border border-[#263d4d] rounded-xl py-2.5 px-4 text-center text-xs font-bold text-slate-200">
                  {isId ? 'Pilih 1 - 10 angka untuk bermain' : 'Select 1 - 10 numbers to play'}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-stretch gap-1 overflow-x-auto no-scrollbar pb-0.5">
                    {activeMultipliers.map((mult, hitIdx) => {
                      const isAchieved =
                        lastRound !== null && lastRound.hitCount === hitIdx;
                      const isLiveMatched =
                        isDrawing && revealedDrawn.length > 0 && currentRevealedHits === hitIdx;

                      return (
                        <button
                          key={hitIdx}
                          type="button"
                          onMouseEnter={() => setHoveredHitsTier(hitIdx)}
                          onMouseLeave={() => setHoveredHitsTier(null)}
                          onClick={() => setHoveredHitsTier(prev => (prev === hitIdx ? null : hitIdx))}
                          className={`flex-1 min-w-[54px] rounded-lg px-2 py-1.5 text-center border transition-colors cursor-pointer ${
                            isAchieved
                              ? 'bg-[#00e701]/20 border-[#00e701] text-[#00e701]'
                              : isLiveMatched
                              ? 'bg-[#9634ff]/25 border-[#9634ff] text-white'
                              : mult > 0
                              ? 'bg-[#1a2c38] border-[#263d4d] text-slate-200 hover:border-[#3c5c72]'
                              : 'bg-[#12222d] border-[#1c303f] text-slate-400'
                          }`}
                        >
                          <div className="text-[10px] sm:text-[11px] font-extrabold font-mono tabular-nums whitespace-nowrap">
                            {formatKenoMultiplier(mult)}
                          </div>
                          <div className="text-[9px] font-mono text-slate-400 mt-0.5">
                            {hitIdx}×
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-1">
                    <span>
                      {picks.length} {isId ? 'Angka Dipilih' : 'Selected'}
                    </span>
                    <span>
                      {hoveredHitsTier !== null
                        ? `${hoveredHitsTier}× Hit · ${getKenoHitChancePercent(picks.length, hoveredHitsTier).toFixed(4)}%`
                        : `${isId ? 'Maks' : 'Max'} ${formatKenoMultiplier(activeMultipliers[activeMultipliers.length - 1] || 0)}`}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Controls Panel (Bottom on Mobile just like Screenshot, Left 5 cols on Desktop) */}
          <div className="lg:col-span-5 lg:order-1 bg-[#162734] border border-[#203849] rounded-2xl p-3.5 space-y-3 shadow-xl">
            {/* 1. Primary Action Button ("Taruhan" / "Stop Otomatis") */}
            {betMode === 'manual' ? (
              <button
                type="button"
                disabled={isDrawing || picks.length === 0 || kenoConfig.enabled === false}
                onClick={handleManualBet}
                className={`w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-lg ${
                  kenoConfig.enabled === false || picks.length === 0
                    ? 'bg-[#1b467a]/70 text-slate-400 cursor-not-allowed'
                    : isDrawing
                    ? 'bg-[#1475e1]/80 text-white cursor-wait'
                    : 'bg-[#1475e1] hover:bg-[#1e84f5] text-white shadow-[#1475e1]/25'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {kenoConfig.enabled === false
                    ? isId
                      ? 'Dijeda Admin'
                      : 'Paused'
                    : isDrawing
                    ? isId
                      ? 'Mengundi...'
                      : 'Drawing...'
                    : isId
                    ? 'Taruhan'
                    : 'Bet'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!isAutoRunning && (isDrawing || picks.length === 0 || kenoConfig.enabled === false)}
                onClick={() => void handleToggleAutoBet()}
                className={`w-full h-12 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-lg ${
                  isAutoRunning
                    ? 'bg-[#ef234d] hover:bg-[#ff335c] text-white shadow-[#ef234d]/25'
                    : kenoConfig.enabled === false || picks.length === 0
                    ? 'bg-[#1b467a]/70 text-slate-400 cursor-not-allowed'
                    : 'bg-[#1475e1] hover:bg-[#1e84f5] text-white shadow-[#1475e1]/25'
                }`}
              >
                {isAutoRunning ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>
                      {isId ? 'Hentikan Otomatis' : 'Stop Auto'}
                      {autoRemaining > 0 ? ` (${autoRemaining})` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {kenoConfig.enabled === false
                        ? isId
                          ? 'Dijeda Admin'
                          : 'Paused'
                        : isId
                        ? 'Mulai Otomatis'
                        : 'Start Autobet'}
                    </span>
                  </>
                )}
              </button>
            )}

            {/* 2. Bet Amount Input ("Jumlah Taruhan" + USDT equivalent + ½ / 2×) */}
            <StakeWagerInput
              label={isId ? 'Jumlah Taruhan' : 'Bet Amount'}
              value={betInput}
              onChange={setBetInput}
              currency={currencyMode}
              idrPerUsd={idrPerUsd}
              rightSubLabel={equivalentDisplay}
              disabled={isDrawing || isAutoRunning}
              onHalf={() => adjustBet('half')}
              onDouble={() => adjustBet('double')}
            />

            {/* 3. Auto Pick ("Pilih Acak") & Clear ("Hapus") */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isDrawing || isAutoRunning}
                onClick={handleAutoPick}
                className="h-11 rounded-xl bg-[#2a4252] hover:bg-[#355266] disabled:opacity-50 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>{isId ? 'Pilih Acak' : 'Auto Pick'}</span>
              </button>

              <button
                type="button"
                disabled={isDrawing || isAutoRunning}
                onClick={handleClear}
                className="h-11 rounded-xl bg-[#2a4252] hover:bg-[#355266] disabled:opacity-50 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isId ? 'Hapus' : 'Clear'}</span>
              </button>
            </div>

            {/* 4. Risk Difficulty ("Tingkat Kesulitan") */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">
                {isId ? 'Tingkat Kesulitan' : 'Risk'}
              </label>
              <div className="relative">
                <select
                  disabled={isDrawing || isAutoRunning}
                  value={risk}
                  onChange={e => {
                    playSound('pick');
                    setRisk(e.target.value as KenoRiskLevel);
                  }}
                  className="w-full h-11 px-3 pr-9 rounded-xl bg-[#0f212e] border border-[#2a4254] text-sm font-bold text-white focus:outline-none focus:border-[#1475e1] appearance-none cursor-pointer"
                >
                  {KENO_RISK_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id} className="bg-[#0f212e] text-white">
                      {isId ? opt.labelId : opt.labelEn}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Auto-Bet Options matching Screenshot 2 ("Banyak kali Taruhan", "Lebih Lanjut", "Saat Menang", "Saat Kalah", "Berhenti saat Profit/Kalah") */}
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
                      playSound('pick');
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
                              playSound('pick');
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
                              playSound('pick');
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
                              playSound('pick');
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
                              playSound('pick');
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
                          {currencyMode === 'DEMO' ? 'IDR' : currencyMode}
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
                          {currencyMode === 'DEMO' ? 'IDR' : currencyMode}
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

            {/* 5. Manual | Otomatis Segmented Mode Tabs */}
            <div className="grid grid-cols-2 bg-[#0f212e] border border-[#203849] rounded-full p-1">
              <button
                type="button"
                disabled={isAutoRunning}
                onClick={() => {
                  playSound('pick');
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
                  playSound('pick');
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
                <StakeLiveStatsPanel
                  isId={isId}
                  currency={currencyMode}
                  profitAmount={sessionStats.profit}
                  totalWageredAmount={sessionStats.wagered}
                  wins={sessionStats.wins}
                  losses={sessionStats.losses}
                  bestMultiplier={sessionStats.bestMult}
                  bestMultiplierLabel={isId ? 'Pengali Tertinggi' : 'Best Multiplier'}
                  onResetStats={() => setStatsResetAt(Date.now())}
                />
              )}

              {activeInfoTab === 'history' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-white">
                      {isId ? 'Riwayat Taruhan Keno' : 'Keno Bet History'}
                    </h4>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistory([]);
                          kenoService.saveHistory([]);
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
                      {history.slice(0, 25).map(r => (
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
                                r.payout > 0
                                  ? 'bg-[#00e701]/15 text-[#00e701]'
                                  : 'bg-[#e9113c]/15 text-[#ff5c7c]'
                              }`}
                            >
                              {formatKenoMultiplier(r.multiplier)}
                            </span>
                            <div className="truncate">
                              <span className="text-white font-bold">
                                {r.hitCount}/{r.picks.length} {isId ? 'Cocok' : 'Hits'}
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
                                  r.pnl >= 0 ? 'text-[#00e701]' : 'text-rose-400'
                                }`}
                              >
                                {r.pnl >= 0 ? '+' : ''}
                                {formatMoneyWithUnit(r.pnl, r.currency)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {isId ? 'Taruhan' : 'Bet'} {formatMoneyWithUnit(r.betAmount, r.currency)}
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
                            void kenoService.rotateSeeds(customClientSeed).then(next => {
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
                gameType: 'keno',
                gameTitle: 'Keno',
                playerName: activeAccount?.name || 'Player',
                timestamp: selectedReceipt.timestamp,
                betAmount: selectedReceipt.betAmount,
                multiplier: selectedReceipt.payout > 0 ? selectedReceipt.multiplier : 0,
                payoutAmount: selectedReceipt.payout,
                currency: selectedReceipt.currency,
                isWin: selectedReceipt.payout > 0,
                extraMeta: [
                  {
                    label: isId ? 'Cocok' : 'Hits',
                    value: `${selectedReceipt.hitCount}/${selectedReceipt.picks.length}`
                  },
                  {
                    label: isId ? 'Risiko' : 'Risk',
                    value: selectedReceipt.risk.toUpperCase()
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
