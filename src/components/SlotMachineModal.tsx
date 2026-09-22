import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  slotEngineService,
  PAW_PATROL_SLOT_SYMBOLS,
  RockySymbolDef,
  MULTIPLIER_ORB_TIERS
} from '../services/slotEngineService';
import { SlotEngineConfig, SlotSpinResult, MultiplierOrb, TumbleWinStep } from '../types';
import { RockySlotIcon, PragmaticMultiplierOrb, RockyZeusMascot } from './RockySlotSymbols';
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
  LogOut
} from 'lucide-react';

interface SlotMachineModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Realistic Video Game Loading Steps
const VIDEO_GAME_LOADING_STEPS = [
  { pct: 14, tag: 'CORE:BOOT', msg: 'INITIALIZING UNREAL TUMBLE ENGINE v4.2 & 60FPS SHADERS...' },
  { pct: 29, tag: 'NET:BASE_L2', msg: 'CONNECTING SECURE RPC TO BASE L2 • SMART CONTRACT VERIFIED' },
  { pct: 48, tag: 'CRYPTO:RNG', msg: 'COMPUTING SHA-256 PROVABLY FAIR SEED HASHES & SECURE ENTROPY...' },
  { pct: 67, tag: 'PUPS:4K', msg: 'STREAMING PAW PATROL HEROES (CHASE, MARSHALL, SKYE, RUBBLE, ROCKY)...' },
  { pct: 83, tag: 'AUDIO:3D', msg: 'DECODING SPATIAL SOUND EFFECTS & RESCUE MULTIPLIER SYNTHESIZER...' },
  { pct: 96, tag: 'CONFIG:BET', msg: 'CALIBRATING MIN BET $0.01 & 10.000x MAXWIN THRESHOLD...' },
  { pct: 100, tag: 'READY', msg: 'SYSTEM ONLINE • PAW PATROL GATES OF ADVENTURE LOADED 100%' }
];

export const SlotMachineModal: React.FC<SlotMachineModalProps> = ({ isOpen, onClose }) => {
  const {
    activeAccount,
    activeNetworkId,
    getTokenBalance,
    getAccountBalances,
    manualAdjustUserBalance,
    showToast,
    settings,
    language
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';

  // Config synced with service & admin panel
  const [config, setConfig] = useState<SlotEngineConfig>(() => slotEngineService.getConfig());

  // Realistic Video Game Loading Screen State
  const [isLoadingScreen, setIsLoadingScreen] = useState<boolean>(true);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [loadingLogIndex, setLoadingLogIndex] = useState<number>(0);
  const [loadingReady, setLoadingReady] = useState<boolean>(false);

  // Game Mode: 'free' | 'wager'
  const [activeTab, setActiveTab] = useState<'free' | 'wager'>('wager');
  const [selectedTokenSymbol, setSelectedTokenSymbol] = useState<string>('USDT');
  // Min bet default is 0.01$ for USDT as requested by user
  const [baseBetAmount, setBaseBetAmount] = useState<number>(0.01);

  // Ante Bet (Taruhan Ganda +25%)
  const [hasAnteBet, setHasAnteBet] = useState<boolean>(false);
  const effectiveBetAmount = hasAnteBet ? baseBetAmount * (config.anteBetMultiplier || 1.25) : baseBetAmount;

  // Spin Settings
  const [isTurbo, setIsTurbo] = useState<boolean>(false);
  const [isQuickSpin, setIsQuickSpin] = useState<boolean>(false);

  // Autoplay
  const [autoSpinsTotal, setAutoSpinsTotal] = useState<number>(0);
  const [autoSpinsLeft, setAutoSpinsLeft] = useState<number>(0);
  const [showAutoplayModal, setShowAutoplayModal] = useState<boolean>(false);
  const isAutoSpinning = autoSpinsLeft > 0;

  // Buy Free Spins Modal
  const [showBuyConfirmModal, setShowBuyConfirmModal] = useState<boolean>(false);

  // 6x5 Reel Grid (6 columns, 5 rows = 30 symbols)
  const [grid, setGrid] = useState<string[][]>(() => {
    return Array.from({ length: 6 }, () =>
      Array.from({ length: 5 }, () =>
        PAW_PATROL_SLOT_SYMBOLS[Math.floor(Math.random() * (PAW_PATROL_SLOT_SYMBOLS.length - 1)) + 1].id
      )
    );
  });

  // Reel spinning / blur states for authentic slot physics
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [spinningColumns, setSpinningColumns] = useState<boolean[]>([false, false, false, false, false, false]);

  // Active Multipliers on Screen
  const [activeOrbs, setActiveOrbs] = useState<MultiplierOrb[]>([]);

  // Free Spins State
  const [inFreeSpinsRound, setInFreeSpinsRound] = useState<boolean>(false);
  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState<number>(0);
  const [totalMultiplier, setTotalMultiplier] = useState<number>(1);
  const [accumulatedBonusWin, setAccumulatedBonusWin] = useState<number>(0);
  const [showFreeSpinsIntro, setShowFreeSpinsIntro] = useState<boolean>(false);

  // Spin Engine States
  const [explodingCoords, setExplodingCoords] = useState<{ col: number; row: number }[]>([]);
  const [roundWinAmount, setRoundWinAmount] = useState<number>(0);
  const [roundMultiplier, setRoundMultiplier] = useState<number>(0);
  const [isMaxWinScreen, setIsMaxWinScreen] = useState<boolean>(false);
  const [rockyStriking, setRockyStriking] = useState<boolean>(false);
  const [rockyWinning, setRockyWinning] = useState<boolean>(false);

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
  const [showExitConfirmModal, setShowExitConfirmModal] = useState<boolean>(false);

  // Sound Engine
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Realistic Video Game Loading Sequence
  useEffect(() => {
    if (isOpen) {
      setIsLoadingScreen(true);
      setLoadingProgress(0);
      setLoadingLogIndex(0);
      setLoadingReady(false);

      const interval = setInterval(() => {
        setLoadingProgress(prev => {
          const next = prev + Math.floor(Math.random() * 8) + 4;
          if (next >= 100) {
            clearInterval(interval);
            setLoadingReady(true);
            playSound('gameBoot');
            return 100;
          }
          // Update corresponding loading step log
          const stepIdx = VIDEO_GAME_LOADING_STEPS.findIndex(s => next <= s.pct);
          if (stepIdx !== -1) {
            setLoadingLogIndex(stepIdx);
          }
          return next;
        });
      }, 100);

      return () => clearInterval(interval);
    }
  }, [isOpen]);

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
      const currentConfig = slotEngineService.getConfig();
      setConfig(currentConfig);
      refreshUserData();
      if (currentConfig.gameMode === 'free_only') setActiveTab('free');
      else if (currentConfig.gameMode === 'wager_only') setActiveTab('wager');
    }
  }, [isOpen, activeAccount?.address]);

  // Authentic Pragmatic & Video Game Sound Synthesizer
  const playSound = (type: 'spin' | 'drop' | 'explode' | 'lightning' | 'win' | 'scatter' | 'maxwin' | 'click' | 'gameBoot' | 'whoosh') => {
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

      if (type === 'click') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.03);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        osc.start(now);
        osc.stop(now + 0.03);
      } else if (type === 'gameBoot') {
        // Video game triumphant boot chime
        [329.63, 440.00, 554.37, 659.25, 880.00].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.setValueAtTime(freq, now + idx * 0.07);
          gain.gain.setValueAtTime(0.15, now + idx * 0.07);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
          osc.start(now + idx * 0.07);
          osc.stop(now + idx * 0.07 + 0.35);
        });
      } else if (type === 'whoosh') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === 'spin') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.linearRampToValueAtTime(130, now + 0.25);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'drop') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.07);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.07);
      } else if (type === 'explode') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(380, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.18);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (type === 'lightning') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(950, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.45);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type === 'scatter') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(783.99, now);
        osc.frequency.setValueAtTime(1046.50, now + 0.1);
        osc.frequency.setValueAtTime(1318.51, now + 0.2);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'win') {
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          gain.gain.setValueAtTime(0.14, now + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.3);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.3);
        });
      } else if (type === 'maxwin') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.linearRampToValueAtTime(1200, now + 0.4);
        osc.frequency.linearRampToValueAtTime(600, now + 0.8);
        osc.frequency.linearRampToValueAtTime(1600, now + 1.3);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
        osc.start(now);
        osc.stop(now + 1.8);
      }
    } catch {
      // Audio fallback
    }
  };

  // Keyboard shortcut: Spacebar to spin
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isLoadingScreen && !isSpinning && isOpen) {
        e.preventDefault();
        executeSpinRound();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLoadingScreen, isSpinning, isOpen]);

  // Safely retrieve and normalize current token balance as a number
  const currentTokenBalance: number = useMemo(() => {
    if (!activeAccount) return 0;
    try {
      if (typeof getTokenBalance === 'function') {
        const bal = getTokenBalance(selectedTokenSymbol, activeNetworkId, activeAccount.address);
        if (typeof bal === 'number' && !isNaN(bal)) return bal;
        const parsed = parseFloat(String(bal));
        if (!isNaN(parsed)) return parsed;
      }
      if (typeof getAccountBalances === 'function') {
        const userBalances = getAccountBalances(activeAccount.address, activeNetworkId || 'base-mainnet');
        const val = userBalances?.[selectedTokenSymbol] || userBalances?.[selectedTokenSymbol.toUpperCase()] || 0;
        const parsedVal = typeof val === 'number' ? val : parseFloat(String(val));
        return isNaN(parsedVal) ? 0 : parsedVal;
      }
    } catch {
      return 0;
    }
    return 0;
  }, [activeAccount, getTokenBalance, getAccountBalances, selectedTokenSymbol, activeNetworkId]);

  // Exit Game Handlers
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

  // Stepper for Bet amount (Min bet 0.01$ for USDT)
  const stepBet = (direction: 'up' | 'down') => {
    playSound('click');
    if (selectedTokenSymbol === 'USDT') {
      const steps = [0.01, 0.02, 0.05, 0.10, 0.20, 0.50, 1.00, 2.00, 5.00, 10.00, 25.00, 50.00, 100.00];
      if (direction === 'up') {
        const next = steps.find(s => s > baseBetAmount + 0.001);
        setBaseBetAmount(next !== undefined ? next : 100);
      } else {
        const prev = [...steps].reverse().find(s => s < baseBetAmount - 0.001);
        setBaseBetAmount(prev !== undefined ? prev : 0.01);
      }
    } else if (selectedTokenSymbol === 'ETH') {
      const steps = [0.000005, 0.00001, 0.00002, 0.00005, 0.0001, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05];
      if (direction === 'up') {
        const next = steps.find(s => s > baseBetAmount + 0.0000001);
        setBaseBetAmount(next !== undefined ? next : 0.05);
      } else {
        const prev = [...steps].reverse().find(s => s < baseBetAmount - 0.0000001);
        setBaseBetAmount(prev !== undefined ? prev : 0.000005);
      }
    } else {
      // BROCK
      const steps = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
      if (direction === 'up') {
        const next = steps.find(s => s > baseBetAmount + 0.1);
        setBaseBetAmount(next !== undefined ? next : 10000);
      } else {
        const prev = [...steps].reverse().find(s => s < baseBetAmount - 0.1);
        setBaseBetAmount(prev !== undefined ? prev : 1);
      }
    }
  };

  // Quick Bet presets
  const quickBetChips = selectedTokenSymbol === 'USDT'
    ? [0.01, 0.05, 0.10, 0.50, 1.00, 5.00]
    : selectedTokenSymbol === 'ETH'
    ? [0.000005, 0.00005, 0.0005, 0.001, 0.01]
    : [1, 10, 50, 100, 500, 1000];

  // Execute single spin round with realistic Pragmatic Play reel drop & tumble sequencing
  const executeSpinRound = async (options?: { isBonusBuy?: boolean }) => {
    if (isSpinning) return;
    if (!activeAccount) {
      showToast(isId ? 'Buka kunci dompet terlebih dahulu' : 'Unlock wallet first', 'error');
      return;
    }

    const isFree = activeTab === 'free' && !inFreeSpinsRound;
    const isBonusBuy = options?.isBonusBuy || false;
    const buyCost = isBonusBuy ? baseBetAmount * (config.freeSpinBuyCostMultiplier || 100) : 0;
    const betCostToDeduct = isBonusBuy ? buyCost : inFreeSpinsRound ? 0 : effectiveBetAmount;

    // Balance & Quota Check
    if (isFree) {
      if (remainingFreeSpins <= 0) {
        showToast(
          isId
            ? `Batas putaran gratis habis. Reset dalam ${resetCountdown}`
            : `Daily free spins limit reached. Reset in ${resetCountdown}`,
          'warning'
        );
        return;
      }
    } else if (!inFreeSpinsRound) {
      if (currentTokenBalance < betCostToDeduct) {
        showToast(
          isId
            ? `Saldo ${selectedTokenSymbol} tidak cukup! Diperlukan: ${betCostToDeduct.toFixed(2)} ${selectedTokenSymbol}`
            : `Insufficient ${selectedTokenSymbol} balance! Required: ${betCostToDeduct.toFixed(2)} ${selectedTokenSymbol}`,
          'error'
        );
        return;
      }
      // Deduct bet amount
      manualAdjustUserBalance(
        activeAccount.address,
        activeNetworkId || 'base-mainnet',
        selectedTokenSymbol,
        -betCostToDeduct,
        isBonusBuy
          ? `Beli 15 Free Spins Paw Patrol (${buyCost.toFixed(2)} ${selectedTokenSymbol})`
          : `Taruhan Gates of Paw Patrol (${effectiveBetAmount.toFixed(2)} ${selectedTokenSymbol})`
      );
    }

    // Begin Spin
    setIsSpinning(true);
    setRoundWinAmount(0);
    setRoundMultiplier(0);
    setActiveOrbs([]);
    setExplodingCoords([]);
    setRockyWinning(false);
    playSound('spin');

    // Reel spinning animation: Blur columns sequentially (Pragmatic reel tumble feel)
    setSpinningColumns([true, true, true, true, true, true]);
    const reelSpinTime = isTurbo ? 150 : isQuickSpin ? 280 : 450;
    await new Promise(r => setTimeout(r, reelSpinTime));

    try {
      // Execute RNG on-chain backend
      const spinResult = await slotEngineService.executeSpin({
        userAddress: activeAccount.address,
        isFreeSpin: isFree,
        tokenSymbol: selectedTokenSymbol,
        betAmount: baseBetAmount,
        tokenPriceUsd: selectedTokenSymbol === 'USDT' ? 1 : selectedTokenSymbol === 'ETH' ? 3000 : 0.05,
        nonce: Date.now() % 100000,
        isBonusBuy,
        hasAnteBet,
        inFreeSpinsMode: inFreeSpinsRound,
        currentGlobalMultiplier: totalMultiplier
      });

      // Stop column spinning staggered column by column with crisp sound
      for (let c = 0; c < 6; c++) {
        await new Promise(r => setTimeout(r, isTurbo ? 25 : 60));
        setSpinningColumns(prev => {
          const next = [...prev];
          next[c] = false;
          return next;
        });
        playSound('drop');
      }

      // Initial grid state
      setGrid(spinResult.grid);

      // If initial spin has multipliers
      if (spinResult.multipliers && spinResult.multipliers.length > 0) {
        setRockyStriking(true);
        playSound('lightning');
        setActiveOrbs(spinResult.multipliers);
        setTimeout(() => setRockyStriking(false), 800);
      }

      // Pragmatic Play Tumble Animation Sequencing
      const delay = isTurbo ? 160 : isQuickSpin ? 280 : 420;
      const tumbles = spinResult.tumbles || [];

      for (let i = 0; i < tumbles.length; i++) {
        const step = tumbles[i];

        // 1. Highlight exploding winning symbols
        setExplodingCoords(step.explodingCoords);
        playSound('explode');
        NativeBridge.hapticFeedback('selection');

        await new Promise(r => setTimeout(r, delay));

        // 2. Clear exploding symbols & drop new tumbling symbols from top
        setGrid(step.grid);
        setExplodingCoords([]);
        playSound('drop');

        // 3. If new multiplier orbs drop from the sky!
        if (step.newMultipliers && step.newMultipliers.length > 0) {
          setRockyStriking(true);
          playSound('lightning');
          setActiveOrbs(prev => [...prev, ...step.newMultipliers]);
          await new Promise(r => setTimeout(r, delay));
          setRockyStriking(false);
        }

        await new Promise(r => setTimeout(r, delay / 2));
      }

      // Tumbles Completed
      setIsSpinning(false);
      setSpinningColumns([false, false, false, false, false, false]);
      refreshUserData();
      setRoundMultiplier(spinResult.multiplier);

      // Check for MAXWIN (10,000x)
      if (spinResult.isMaxWin || spinResult.multiplier >= (config.maxwinMultiplier || 10000)) {
        setIsMaxWinScreen(true);
        setRockyWinning(true);
        playSound('maxwin');
        confetti({
          particleCount: 250,
          spread: 120,
          origin: { y: 0.5 }
        });
      } else if (spinResult.isWin) {
        setRockyWinning(true);
        playSound('win');
        if (spinResult.multiplier >= 20) {
          confetti({
            particleCount: 80,
            spread: 80,
            origin: { y: 0.6 }
          });
        }
      }

      // 4+ Scatters trigger 15 Free Spins!
      if (spinResult.isFreeSpinsTriggered) {
        playSound('scatter');
        setShowFreeSpinsIntro(true);
        setInFreeSpinsRound(true);
        setFreeSpinsRemaining(prev => prev + 15);
      }

      // In Free Spins Mode: accumulate multipliers and track bonus winnings
      if (inFreeSpinsRound) {
        if (spinResult.totalMultiplierSum && spinResult.totalMultiplierSum > 0 && spinResult.isWin) {
          setTotalMultiplier(prev => prev + (spinResult.totalMultiplierSum || 0));
        }
        setAccumulatedBonusWin(prev => prev + spinResult.payoutAmount);
        setFreeSpinsRemaining(prev => {
          const next = prev - 1;
          if (next <= 0) {
            setInFreeSpinsRound(false);
            showToast(
              isId
                ? `🏆 Ronde Free Spins Berakhir! Total Menang: ${(accumulatedBonusWin + spinResult.payoutAmount).toFixed(2)} ${selectedTokenSymbol}`
                : `🏆 Free Spins Round Finished! Total Won: ${(accumulatedBonusWin + spinResult.payoutAmount).toFixed(2)} ${selectedTokenSymbol}`,
              'success'
            );
          }
          return Math.max(0, next);
        });
      }

      // Payout handling
      if (spinResult.isWin && spinResult.payoutAmount > 0) {
        setRoundWinAmount(spinResult.payoutAmount);
        const rewardSymbol = isFree ? 'BROCK' : selectedTokenSymbol;
        manualAdjustUserBalance(
          activeAccount.address,
          activeNetworkId || 'base-mainnet',
          rewardSymbol,
          spinResult.payoutAmount,
          spinResult.isMaxWin
            ? `⚡ GATES OF PAW PATROL MAXWIN 10.000x (${spinResult.payoutAmount.toFixed(2)} ${rewardSymbol})`
            : `⚡ Paw Patrol Win ${spinResult.multiplier}x (${spinResult.payoutAmount.toFixed(2)} ${rewardSymbol})`
        );
      }

      // Autoplay next iteration
      if (autoSpinsLeft > 1) {
        setAutoSpinsLeft(prev => prev - 1);
        setTimeout(() => executeSpinRound(), isTurbo ? 250 : 700);
      } else {
        setAutoSpinsLeft(0);
      }
    } catch (err) {
      setIsSpinning(false);
      setSpinningColumns([false, false, false, false, false, false]);
      setAutoSpinsLeft(0);
      console.error('Spin execution failed:', err);
      showToast(isId ? 'Gagal memproses putaran' : 'Spin failed', 'error');
    }
  };

  if (!isOpen) return null;

  // 1. Realistic Video Game Boot & Loading Screen
  if (isLoadingScreen) {
    const currentStep = VIDEO_GAME_LOADING_STEPS[loadingLogIndex] || VIDEO_GAME_LOADING_STEPS[0];

    return (
      <div className="fixed inset-0 z-50 bg-[#05060b] flex flex-col items-center justify-center p-4 select-none overflow-hidden font-sans">
        {/* Futuristic Cyber / Video Game Grid Background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293715_1px,transparent_1px),linear-gradient(to_bottom,#1f293715_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />
        
        {/* Ambient Hero Blue & Gold Glow */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-600/20 via-amber-500/10 to-transparent pointer-events-none" />

        {/* Video Game Scanline Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[size:100%_4px] pointer-events-none opacity-40" />

        {/* Top Exit Game Button on Loading Screen */}
        <div className="absolute top-4 right-4 z-20">
          <button
            onClick={() => {
              playSound('click');
              onClose();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-950/70 hover:bg-red-900/90 border border-red-500/50 text-red-200 hover:text-white text-xs font-bold transition-all shadow-lg shadow-red-950/50 active:scale-95 group cursor-pointer"
            title={isId ? 'Keluar dari Game' : 'Exit Game'}
          >
            <LogOut className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform text-red-400 group-hover:text-white" />
            <span>{isId ? 'Keluar Game' : 'Exit Game'}</span>
          </button>
        </div>

        <div className="relative z-10 max-w-lg w-full flex flex-col items-center text-center space-y-5">
          
          {/* Studio Banner & Tech Header */}
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/60 border border-blue-500/40 text-[10px] font-mono font-bold text-blue-300 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>BASE L2 STUDIOS • UNREAL TUMBLE v4.2</span>
          </div>

          {/* Paw Patrol 3D Video Game Logo */}
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <span className="text-3xl filter drop-shadow-[0_0_15px_#3b82f6] animate-bounce">🚨</span>
              <h1 className="text-3xl sm:text-4xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-yellow-400 to-amber-300 filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
                GATES OF PAW PATROL
              </h1>
              <span className="text-3xl filter drop-shadow-[0_0_15px_#fde047] animate-bounce">⚡</span>
            </div>
            <p className="text-xs font-mono font-black tracking-widest text-amber-300 uppercase">
              Rocky Adventure Edition • 10.000x Maxwin
            </p>
          </div>

          {/* Hero Pup Preview */}
          <div className="py-2 transform hover:scale-105 transition-transform">
            <RockyZeusMascot isStriking={false} isWinning={false} />
          </div>

          {/* Video Game Telemetry & Loading Terminal */}
          <div className="w-full bg-[#0d111d]/90 border border-blue-500/40 rounded-2xl p-3.5 shadow-2xl space-y-2.5 text-left">
            <div className="flex items-center justify-between border-b border-blue-900/40 pb-1.5 text-[10px] font-mono text-blue-400 font-bold">
              <div className="flex items-center gap-1.5">
                <Terminal className="w-3 h-3 text-cyan-400" />
                <span>BOOT SEQUENCE</span>
              </div>
              <span className="text-amber-300">MIN BET $0.01 • MAX 10,000x</span>
            </div>

            {/* Dynamic Console Status Log */}
            <div className="space-y-1 font-mono text-[11px]">
              <div className="flex items-center gap-2 text-cyan-300">
                <span className="px-1.5 py-0.2 rounded bg-cyan-950 border border-cyan-500/50 text-[9px] font-bold">
                  {currentStep.tag}
                </span>
                <span className="truncate">{currentStep.msg}</span>
              </div>
            </div>

            {/* Video Game Progress Bar */}
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-[11px] font-mono font-black text-slate-300">
                <span className="flex items-center gap-1 text-blue-400">
                  <Activity className="w-3 h-3 text-blue-400 animate-pulse" />
                  LOADING ASSETS
                </span>
                <span className="text-amber-400">{loadingProgress}%</span>
              </div>
              <div className="w-full h-3.5 bg-[#070a12] rounded-full overflow-hidden border border-blue-500/50 p-0.5 shadow-inner relative">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 via-yellow-400 to-amber-300 rounded-full transition-all duration-150 shadow-[0_0_12px_#3b82f6]"
                  style={{ width: `${loadingProgress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Action: Ready Button */}
          {loadingReady ? (
            <button
              onClick={() => {
                playSound('click');
                setIsLoadingScreen(false);
              }}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-yellow-400 to-amber-500 text-black font-black text-sm uppercase tracking-widest shadow-2xl hover:scale-105 active:scale-95 transition-all border-2 border-yellow-200 animate-pulse flex items-center justify-center gap-2 shadow-amber-500/40"
            >
              <Play className="w-4 h-4 fill-black" />
              <span>{isId ? 'TEKAN UNTUK MEMULAI (START)' : 'PRESS ANYWHERE TO START'}</span>
            </button>
          ) : (
            <div className="w-full py-3.5 rounded-2xl bg-[#0b0e18] border border-blue-500/30 text-slate-400 text-xs font-mono font-bold flex items-center justify-center gap-2">
              <RotateCw className="w-4 h-4 animate-spin text-cyan-400" />
              <span>{isId ? 'MEMUAT GAME VIDEO ENGINE...' : 'LOADING VIDEO GAME ENGINE...'}</span>
            </div>
          )}

          {/* Telemetry Hardware Badges */}
          <div className="text-[10px] font-mono text-slate-400 flex items-center justify-center gap-4 flex-wrap pt-1">
            <span className="flex items-center gap-1 text-emerald-400">
              <Wifi className="w-3 h-3" />
              BASE L2: 9ms
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 text-cyan-400">
              <Cpu className="w-3 h-3" />
              60 FPS
            </span>
            <span>•</span>
            <span className="text-amber-300 font-bold">RTP: {config.rtpPercent}%</span>
            <span>•</span>
            <span className="text-rose-400 font-bold">VOLATILITY: HIGH ⚡⚡⚡⚡⚡</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. Main Pragmatic Play Gates of Paw Patrol Interface
  return (
    <div className="fixed inset-0 z-50 bg-[#08090f]/95 backdrop-blur-md flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto overflow-x-hidden select-none font-sans">
      
      {/* Outer Cabinet Container */}
      <div className="w-full max-w-4xl bg-gradient-to-b from-[#0e1424] via-[#0f152a] to-[#070912] border-2 border-blue-500/40 rounded-3xl p-2.5 sm:p-4 shadow-2xl relative space-y-2 sm:space-y-3 my-auto overflow-hidden box-border">
        
        {/* Top Header Bar - Clean Responsive Layout */}
        <div className="border-b border-[#1e293b] pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            {/* Logo & Maxwin Badge */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-blue-500 to-amber-500 flex items-center justify-center text-base sm:text-lg shadow-md shadow-blue-500/30 shrink-0">
                🚨
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm md:text-base font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-yellow-300 to-amber-400 truncate">
                    GATES OF PAW PATROL
                  </span>
                  <span className="text-[8px] sm:text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono shrink-0">
                    10.000x
                  </span>
                </div>
                <span className="text-[8px] sm:text-[9px] text-slate-400 font-mono block truncate">
                  Pragmatic Pay Anywhere 6x5 • Min Bet $0.01
                </span>
              </div>
            </div>

            {/* Mode Switcher (Desktop view in header) */}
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

            {/* Header Controls: Sound, Info, Exit */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="p-1.5 sm:p-2 rounded-xl bg-[#131b2e] border border-[#243048] text-slate-400 hover:text-white transition-colors"
                title={soundEnabled ? 'Mute' : 'Unmute'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              </button>
              <button
                onClick={() => setShowPaytableModal(true)}
                className="p-1.5 sm:p-2 rounded-xl bg-[#131b2e] border border-[#243048] text-slate-400 hover:text-amber-300 transition-colors"
                title="Paytable Info"
              >
                <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              
              {/* Dedicated Exit Game Button (Tidy & Contained) */}
              <button
                onClick={handleExitClick}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-bold text-[11px] sm:text-xs border border-red-400/50 shadow-md shadow-red-950/50 active:scale-95 transition-all group cursor-pointer"
                title={isId ? 'Keluar dari Game' : 'Exit Game'}
              >
                <LogOut className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                <span className="inline">{isId ? 'Keluar' : 'Exit'}</span>
              </button>
            </div>
          </div>

          {/* Mode Switcher (Mobile view: neat centered bar below title) */}
          {config.gameMode === 'hybrid' && !inFreeSpinsRound && (
            <div className="flex md:hidden p-0.5 bg-[#0f172a] rounded-xl border border-[#1e293b] text-xs font-bold w-full">
              <button
                onClick={() => {
                  if (!isSpinning) setActiveTab('free');
                }}
                className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'free'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Gift className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[11px]">{isId ? 'Harian Gratis' : 'Daily Free'}</span>
              </button>

              <button
                onClick={() => {
                  if (!isSpinning) setActiveTab('wager');
                }}
                className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'wager'
                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/50 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Coins className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-[11px]">{isId ? 'Taruhan On-Chain' : 'On-Chain Wager'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Free Spins Active Golden Banner */}
        {inFreeSpinsRound && (
          <div className="p-2 rounded-2xl bg-gradient-to-r from-blue-600/30 via-amber-500/30 to-blue-600/30 border-2 border-amber-400 flex items-center justify-between px-4 animate-pulse">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🚨</span>
              <div>
                <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider block">
                  {isId ? 'PUTARAN GRATIS PAW PATROL' : 'PAW PATROL FREE SPINS'}
                </span>
                <span className="text-xs font-mono font-black text-white">
                  {freeSpinsRemaining} {isId ? 'Putaran Tersisa' : 'Spins Remaining'}
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[9px] text-amber-300 font-mono block">TOTAL KEMENANGAN</span>
              <span className="text-sm font-black font-mono text-emerald-400">
                {accumulatedBonusWin.toFixed(2)} {selectedTokenSymbol}
              </span>
            </div>
          </div>
        )}

        {/* The Pragmatic Arena: Left Sidebars, Center 6x5 Grid, Right Mascot */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 sm:gap-3 items-center">
          
          {/* Left Side: Pragmatic Buy Free Spins & Ante Bet Switches */}
          <div className="md:col-span-2 flex flex-row md:flex-col gap-2 justify-between md:justify-start">
            
            {/* BUY FREE SPINS BUTTON (100x Bet) */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => {
                playSound('click');
                setShowBuyConfirmModal(true);
              }}
              className={`flex-1 md:flex-none p-2.5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all text-center shadow-lg active:scale-95 ${
                inFreeSpinsRound
                  ? 'opacity-40 cursor-not-allowed bg-[#131b2e] border-[#243048]'
                  : 'bg-gradient-to-b from-amber-500/30 via-yellow-600/20 to-[#10172a] border-amber-400 hover:border-yellow-300 shadow-amber-500/20'
              }`}
            >
              <span className="text-[10px] font-black tracking-wider text-amber-300 uppercase leading-none">
                {isId ? 'BELI SPIN' : 'BUY FREE SPINS'}
              </span>
              <span className="text-xs sm:text-sm font-black font-mono text-white">
                {(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100)).toFixed(2)} {selectedTokenSymbol}
              </span>
              <span className="text-[8px] text-amber-400 font-bold bg-amber-950/80 px-1.5 py-0.2 rounded border border-amber-500/40">
                15 PUTARAN
              </span>
            </button>

            {/* ANTE BET / TARUHAN GANDA (+25%) */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => {
                playSound('click');
                setHasAnteBet(!hasAnteBet);
              }}
              className={`flex-1 md:flex-none p-2 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all text-center active:scale-95 ${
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
                {hasAnteBet ? '+25% AKTIF' : 'NONAKTIF'}
              </span>
              <span className="text-[8px] text-slate-400">Peluang Scatter 2x</span>
            </button>

            {/* Persistent Global Multiplier Indicator */}
            <div className="hidden md:flex flex-col items-center p-2 rounded-2xl bg-[#10172a] border border-amber-500/30 text-center">
              <span className="text-[8px] font-black text-amber-300 uppercase block">
                {isId ? 'PENGALI TOTAL' : 'TOTAL MULTIPLIER'}
              </span>
              <div className="text-lg font-black font-mono text-white flex items-center gap-1">
                <span>⚡</span>
                <span>{inFreeSpinsRound ? totalMultiplier : roundMultiplier > 1 ? roundMultiplier : 1}x</span>
              </div>
            </div>
          </div>

          {/* Center: The 6 Columns x 5 Rows Grid */}
          <div className="md:col-span-8 bg-gradient-to-b from-[#090e1a] via-[#0d1424] to-[#060810] border-2 border-blue-500/40 rounded-2xl p-1.5 sm:p-2.5 shadow-2xl relative overflow-hidden">
            
            {/* Background Paw Patrol Energy Mesh */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-500/10 via-transparent to-transparent pointer-events-none" />

            {/* 6x5 Grid */}
            <div className="grid grid-cols-6 gap-1 sm:gap-1.5 relative z-10">
              {Array.from({ length: 6 }).map((_, colIdx) => (
                <div
                  key={colIdx}
                  className={`flex flex-col gap-1 sm:gap-1.5 transition-all ${
                    spinningColumns[colIdx] ? 'filter blur-[1.5px] scale-95 opacity-80' : ''
                  }`}
                >
                  {Array.from({ length: 5 }).map((_, rowIdx) => {
                    const symbolId = grid[colIdx]?.[rowIdx] || 'BLUE_BADGE';
                    const isExploding = explodingCoords.some(c => c.col === colIdx && c.row === rowIdx);
                    const orb = activeOrbs.find(o => o.col === colIdx && o.row === rowIdx);

                    return (
                      <div
                        key={`${colIdx}-${rowIdx}`}
                        className={`relative aspect-square rounded-xl flex items-center justify-center p-0.5 sm:p-1 transition-all duration-150 select-none overflow-hidden ${
                          isExploding
                            ? 'scale-110 bg-amber-400/40 border-2 border-amber-300 shadow-xl shadow-amber-400/60 ring-2 ring-yellow-300 animate-pulse'
                            : 'bg-[#10172a]/90 border border-[#1e293b] hover:border-amber-400/40'
                        }`}
                      >
                        {/* Paw Patrol Character / Badge Symbol Icon */}
                        <RockySlotIcon
                          id={symbolId}
                          className="w-full h-full p-0.5"
                          isScatter={symbolId === 'SCATTER'}
                        />

                        {/* Multiplier Orb Falling on Cell */}
                        {orb && <PragmaticMultiplierOrb orb={orb} />}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Win Display Ribbon during Tumbles */}
            {roundWinAmount > 0 && (
              <div className="absolute inset-x-4 bottom-3 p-2 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-black font-black text-xs sm:text-sm text-center shadow-2xl border-2 border-white/60 animate-bounce flex items-center justify-center gap-2 z-30">
                <span>🎉 MENANG:</span>
                <span className="font-mono">{roundWinAmount.toFixed(2)} {selectedTokenSymbol}</span>
                {roundMultiplier > 1 && (
                  <span className="bg-black/20 px-2 py-0.5 rounded text-xs font-mono font-black">
                    ({roundMultiplier}x)
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right Side: Floating Paw Patrol Hero Mascot (Chase) */}
          <div className="hidden md:flex md:col-span-2 flex-col items-center justify-center relative">
            <RockyZeusMascot
              isStriking={rockyStriking}
              isWinning={rockyWinning}
              onPoseClick={() => {
                setRockyStriking(true);
                playSound('lightning');
                setTimeout(() => setRockyStriking(false), 800);
              }}
            />
            <span className="text-[10px] font-black text-blue-300 uppercase tracking-widest mt-1">
              {rockyStriking ? '⚡ PETIR RESCUE!' : rockyWinning ? '🏆 MAXWIN!' : 'CHASE HERO PUP'}
            </span>
          </div>
        </div>

        {/* Quick Bet Denominations Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-1 text-[10px] font-mono font-black no-scrollbar border-t border-[#1e293b]/60">
          <span className="text-slate-400 text-[9px] uppercase shrink-0">TARUHAN CEPAT:</span>
          {quickBetChips.map(chip => (
            <button
              key={chip}
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => {
                playSound('click');
                setBaseBetAmount(chip);
              }}
              className={`px-2.5 py-1 rounded-lg border transition-all shrink-0 ${
                Math.abs(baseBetAmount - chip) < 0.0000001
                  ? 'bg-amber-400 text-black border-amber-300 shadow-sm'
                  : 'bg-[#10172a] text-slate-300 border-[#243048] hover:border-amber-400/50'
              }`}
            >
              {selectedTokenSymbol === 'USDT' ? `$${chip.toFixed(2)}` : chip}
            </button>
          ))}
          <button
            disabled={isSpinning || inFreeSpinsRound}
            onClick={() => {
              playSound('click');
              const max = selectedTokenSymbol === 'USDT' ? 100 : selectedTokenSymbol === 'ETH' ? 0.05 : 10000;
              setBaseBetAmount(max);
            }}
            className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 shrink-0 uppercase"
          >
            MAX
          </button>
        </div>

        {/* Pragmatic Play Bottom Control Bar */}
        <div className="bg-[#0b101d] p-2 sm:p-3 rounded-2xl border border-[#1e293b] flex flex-col sm:flex-row items-center justify-between gap-2">
          
          {/* Left: System Menu & Token Selector */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-xl bg-[#131b2e] border border-[#243048] text-slate-300 hover:text-white"
              title="Pengaturan Sistem"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Token Selector (for Wager mode) */}
            {activeTab === 'wager' ? (
              <div className="flex items-center gap-1 bg-[#070b14] p-1 rounded-xl border border-[#1e293b]">
                {config.supportedTokens.map(sym => (
                  <button
                    key={sym}
                    disabled={isSpinning || inFreeSpinsRound}
                    onClick={() => {
                      playSound('click');
                      setSelectedTokenSymbol(sym);
                      if (sym === 'BROCK') setBaseBetAmount(1);
                      else if (sym === 'ETH') setBaseBetAmount(0.000005);
                      else setBaseBetAmount(0.01); // Min bet 0.01$ for USDT
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                      selectedTokenSymbol === sym
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-2.5 py-1 rounded-xl bg-[#131b2e] border border-amber-500/40 text-[10px] font-mono text-amber-300">
                Sisa Gratis: <b>{remainingFreeSpins}</b>
              </div>
            )}
          </div>

          {/* Center: Pragmatic Credit, Bet & Win Displays */}
          <div className="flex items-center gap-3 sm:gap-6 text-center font-mono">
            <div>
              <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                {isId ? 'KREDIT' : 'CREDIT'}
              </span>
              <span className="text-xs font-black text-white">
                {selectedTokenSymbol === 'USDT'
                  ? `$${Number(currentTokenBalance || 0).toFixed(2)}`
                  : `${Number(currentTokenBalance || 0).toLocaleString('en-US', { maximumFractionDigits: 4 })} ${selectedTokenSymbol}`}
              </span>
            </div>

            <div>
              <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                {isId ? 'TARUHAN' : 'BET'}
              </span>
              <span className="text-xs font-black text-amber-300">
                {selectedTokenSymbol === 'USDT' ? `$${effectiveBetAmount.toFixed(2)}` : `${effectiveBetAmount} ${selectedTokenSymbol}`}
              </span>
            </div>

            <div>
              <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                {isId ? 'MENANG' : 'WIN'}
              </span>
              <span className="text-xs font-black text-emerald-400">
                {selectedTokenSymbol === 'USDT' ? `$${roundWinAmount.toFixed(2)}` : roundWinAmount.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Right: Bet (-) (+), Pragmatic Circular Spin Button & Autoplay */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            
            {/* (-) Minus Bet */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => stepBet('down')}
              className="w-8 h-8 rounded-full bg-[#131b2e] hover:bg-[#1e293b] border border-[#243048] flex items-center justify-center text-slate-300 active:scale-95"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            {/* Iconic Pragmatic Circular Spin Button */}
            <div className="flex flex-col items-center">
              <button
                disabled={isSpinning || (activeTab === 'free' && remainingFreeSpins <= 0 && !inFreeSpinsRound)}
                onClick={() => executeSpinRound()}
                className={`w-14 h-14 rounded-full border-2 border-amber-300 shadow-2xl flex items-center justify-center transition-all active:scale-95 ${
                  isSpinning
                    ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                    : activeTab === 'free' && remainingFreeSpins <= 0 && !inFreeSpinsRound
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
              
              {/* Autoplay Button */}
              <button
                disabled={isSpinning || inFreeSpinsRound}
                onClick={() => setShowAutoplayModal(true)}
                className="text-[9px] font-black font-mono tracking-wider text-slate-400 hover:text-amber-300 mt-0.5 uppercase"
              >
                {isAutoSpinning ? `AUTO (${autoSpinsLeft})` : 'AUTOPLAY'}
              </button>
            </div>

            {/* (+) Plus Bet */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => stepBet('up')}
              className="w-8 h-8 rounded-full bg-[#131b2e] hover:bg-[#1e293b] border border-[#243048] flex items-center justify-center text-slate-300 active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Drawer Tabs: Fairness, History, Rules, Exit */}
        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 px-1 font-mono flex-wrap gap-2">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={() => setShowProvablyFair(!showProvablyFair)}
              className="hover:text-amber-300 flex items-center gap-1 transition-colors"
            >
              <ShieldCheck className="w-3 h-3 text-[#00f0ff]" />
              <span>SHA-256 FAIRNESS</span>
            </button>

            <button
              onClick={() => setShowHistory(!showHistory)}
              className="hover:text-amber-300 flex items-center gap-1 transition-colors"
            >
              <History className="w-3 h-3 text-purple-400" />
              <span>RIWAYAT PUTARAN</span>
            </button>

            <div className="flex items-center gap-1 text-rose-400">
              <Flame className="w-3 h-3" />
              <span>{config.burnPercent}% BURNED</span>
            </div>
          </div>

          {/* Bottom Keluar Game Action */}
          <button
            onClick={handleExitClick}
            className="hover:text-red-300 text-rose-400 flex items-center gap-1 font-bold transition-colors cursor-pointer ml-auto"
            title={isId ? 'Keluar dari Game' : 'Exit Game'}
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400" />
            <span>{isId ? 'KELUAR GAME' : 'EXIT GAME'}</span>
          </button>
        </div>

        {/* Modal: Exit Game Confirmation (if in free spins or auto spinning) */}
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
                    ? (isId
                        ? `Anda masih memiliki ${freeSpinsRemaining} putaran gratis yang sedang aktif. Yakin ingin keluar sekarang?`
                        : `You still have ${freeSpinsRemaining} active free spins. Are you sure you want to exit now?`)
                    : isAutoSpinning
                    ? (isId
                        ? `Putaran otomatis masih tersisa ${autoSpinsLeft} putaran. Yakin ingin keluar sekarang?`
                        : `Auto-spins still has ${autoSpinsLeft} spins left. Are you sure you want to exit now?`)
                    : (isId
                        ? 'Apakah Anda yakin ingin keluar dari game Gates of Paw Patrol?'
                        : 'Are you sure you want to exit Gates of Paw Patrol?')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => setShowExitConfirmModal(false)}
                  className="py-2.5 rounded-xl bg-[#1a233a] text-slate-300 font-bold text-xs hover:bg-[#222e4d] transition-colors"
                >
                  {isId ? 'LANJUT MAIN' : 'CONTINUE'}
                </button>
                <button
                  onClick={confirmExitGame}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-lg shadow-red-500/30 transition-all flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isId ? 'YA, KELUAR' : 'YES, EXIT'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Buy Free Spins Confirmation */}
        {showBuyConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0e1526] border-2 border-amber-400 rounded-3xl p-5 text-center space-y-4 shadow-2xl animate-fadeIn">
              <span className="text-4xl">🚨</span>
              <div>
                <h3 className="text-lg font-black text-white uppercase tracking-wide">
                  {isId ? 'BELI PUTARAN GRATIS' : 'BUY FREE SPINS'}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {isId
                    ? `Beli 15 Putaran Gratis seharga ${(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100)).toFixed(2)} ${selectedTokenSymbol}?`
                    : `Buy 15 Free Spins for ${(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100)).toFixed(2)} ${selectedTokenSymbol}?`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => setShowBuyConfirmModal(false)}
                  className="py-2.5 rounded-xl bg-[#1a233a] text-slate-300 font-bold text-xs hover:bg-[#222e4d]"
                >
                  {isId ? 'BATAL' : 'CANCEL'}
                </button>
                <button
                  onClick={() => {
                    setShowBuyConfirmModal(false);
                    executeSpinRound({ isBonusBuy: true });
                  }}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-lg"
                >
                  {isId ? 'BELI SEKARANG' : 'BUY NOW'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Autoplay Settings */}
        {showAutoplayModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0e1526] border-2 border-amber-400/50 rounded-3xl p-5 space-y-4 shadow-2xl animate-fadeIn">
              <div className="flex items-center justify-between border-b border-[#1e293b] pb-2">
                <span className="text-xs font-black uppercase text-amber-300">
                  {isId ? 'PENGATURAN MAIN OTOMATIS' : 'AUTOPLAY SETTINGS'}
                </span>
                <button onClick={() => setShowAutoplayModal(false)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-slate-300 font-bold block">
                  {isId ? 'Jumlah Putaran Otomatis:' : 'Number of Auto Spins:'}
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[10, 20, 50, 100].map(count => (
                    <button
                      key={count}
                      onClick={() => {
                        setAutoSpinsTotal(count);
                        setAutoSpinsLeft(count);
                        setShowAutoplayModal(false);
                        executeSpinRound();
                      }}
                      className="py-2 rounded-xl bg-[#131b2e] hover:bg-amber-500/20 hover:text-amber-300 border border-[#243048] text-xs font-black font-mono text-white"
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed toggles */}
              <div className="space-y-2 pt-1 border-t border-[#1e293b]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold">Turbo Spin</span>
                  <input
                    type="checkbox"
                    checked={isTurbo}
                    onChange={e => setIsTurbo(e.target.checked)}
                    className="accent-amber-400 w-4 h-4"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-bold">Quick Spin</span>
                  <input
                    type="checkbox"
                    checked={isQuickSpin}
                    onChange={e => setIsQuickSpin(e.target.checked)}
                    className="accent-amber-400 w-4 h-4"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Official Pragmatic Multi-Page Paytable ("i") */}
        {showPaytableModal && (
          <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-[#0e1526] border-2 border-amber-400 rounded-3xl p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#1e293b] pb-2">
                <span className="text-sm font-black text-amber-300 uppercase">
                  {isId ? `TABEL PEMBAYARAN PAW PATROL (${paytablePage}/2)` : `PAW PATROL PAYTABLE (${paytablePage}/2)`}
                </span>
                <button onClick={() => setShowPaytableModal(false)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {paytablePage === 1 ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">
                    {isId
                      ? 'Simbol membayar di mana saja pada grid (Pay Anywhere). Total jumlah simbol yang sama di layar menentukan nilai kemenangan.'
                      : 'Symbols pay anywhere on the screen. The total number of the same symbol on the screen at the end of a spin determines the win value.'}
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    {PAW_PATROL_SLOT_SYMBOLS.map(sym => (
                      <div key={sym.id} className="p-2 rounded-xl bg-[#131b2e] border border-[#243048] flex items-center gap-2">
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
                    <span className="font-bold text-amber-300 uppercase block">FITUR TUMBLE (RUNTUHAN)</span>
                    <p className="text-[11px] leading-relaxed">
                      Setelah setiap putaran, kombinasi kemenangan dibayarkan dan semua simbol kemenangan menghilang. Simbol di atasnya akan runtuh dan simbol baru berjatuhan dari atas.
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#131b2e] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">SIMBOL PENGALI (BOM PETIR HERO PUP)</span>
                    <p className="text-[11px] leading-relaxed">
                      Karakter Chase / Rocky dapat secara acak melontarkan bola perkalian dengan nilai 2x, 5x, 10x, 25x, 50x, 100x, 250x, 500x, hingga 10.000x Maxwin!
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#131b2e] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">ATURAN 15 PUTARAN GRATIS</span>
                    <p className="text-[11px] leading-relaxed">
                      4 atau lebih simbol CHASE SCATTER memicu 15 Putaran Gratis. Selama ronde bonus, setiap kali ada bola perkalian yang muncul pada kemenangan runtuhan, nilainya ditambahkan ke PENGALI TOTAL permanen!
                    </p>
                  </div>
                </div>
              )}

              {/* Navigation pagination */}
              <div className="flex items-center justify-between pt-2 border-t border-[#1e293b]">
                <button
                  disabled={paytablePage === 1}
                  onClick={() => setPaytablePage(1)}
                  className="px-3 py-1 rounded-xl bg-[#1a233a] text-xs font-bold disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-slate-400">Halaman {paytablePage} dari 2</span>
                <button
                  disabled={paytablePage === 2}
                  onClick={() => setPaytablePage(2)}
                  className="px-3 py-1 rounded-xl bg-[#1a233a] text-xs font-bold disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: System Settings */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0e1526] border-2 border-amber-400/50 rounded-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#1e293b] pb-2">
                <span className="text-xs font-black uppercase text-amber-300">PENGATURAN SISTEM</span>
                <button onClick={() => setShowSettingsModal(false)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">Efek Suara Game</span>
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={e => setSoundEnabled(e.target.checked)}
                    className="accent-amber-400 w-4 h-4"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">Putaran Cepat (Quick Spin)</span>
                  <input
                    type="checkbox"
                    checked={isQuickSpin}
                    onChange={e => setIsQuickSpin(e.target.checked)}
                    className="accent-amber-400 w-4 h-4"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">Putaran Turbo (Turbo Spin)</span>
                  <input
                    type="checkbox"
                    checked={isTurbo}
                    onChange={e => setIsTurbo(e.target.checked)}
                    className="accent-amber-400 w-4 h-4"
                  />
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
            <div className="flex items-center justify-between text-purple-400 font-bold border-b border-[#1e293b] pb-1">
              <span>RIWAYAT PUTARAN TERAKHIR</span>
              <span>{historyList.length} REKOR</span>
            </div>
            {historyList.length === 0 ? (
              <div className="text-slate-500 text-center py-2">Belum ada riwayat putaran</div>
            ) : (
              <div className="space-y-1.5">
                {historyList.slice(0, 8).map((h, idx) => (
                  <div key={h.id || (h as any).spinId || idx} className="flex items-center justify-between p-1.5 rounded-lg bg-[#131b2e]">
                    <div className="flex items-center gap-1.5">
                      <span className={h.isWin ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {h.isWin ? `WIN ${h.multiplier}x` : 'LOSS'}
                      </span>
                      <span className="text-slate-400">Taruhan: {h.betAmount.toFixed(2)} {h.tokenSymbol}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-white">+{h.payoutAmount.toFixed(2)} {h.tokenSymbol}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Modal: Free Spins Intro Splash */}
        {showFreeSpinsIntro && (
          <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-gradient-to-b from-[#152238] to-[#0a101d] border-2 border-amber-400 rounded-3xl p-6 text-center space-y-4 shadow-2xl animate-bounce">
              <span className="text-5xl">🚨</span>
              <h2 className="text-2xl font-black text-amber-300 uppercase tracking-widest">
                15 FREE SPINS!
              </h2>
              <p className="text-xs text-slate-300">
                {isId
                  ? 'Selamat! 4 atau lebih Scatter mendarat. Selamat bermain 15 Putaran Gratis dengan Multiplier Akumulatif!'
                  : 'Congratulations! 4+ Scatters landed. Enjoy 15 Free Spins with Accumulating Multipliers!'}
              </p>
              <button
                onClick={() => setShowFreeSpinsIntro(false)}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider hover:brightness-110 shadow-lg"
              >
                MULAI PUTARAN GRATIS
              </button>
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
                  TOTAL KEMENANGAN: {roundWinAmount.toFixed(2)} {selectedTokenSymbol}
                </div>
                <p className="text-xs text-slate-300">
                  {isId
                    ? 'Luar biasa! Anda telah mencapai batas kemenangan maksimal 10.000x Gates of Paw Patrol!'
                    : 'Incredible! You reached the 10,000x Maximum Win cap of Gates of Paw Patrol!'}
                </p>
                <button
                  onClick={() => setIsMaxWinScreen(false)}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-widest hover:brightness-110"
                >
                  KLAIM HADIAH SEKARANG
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
