import React, { useState, useEffect, useRef } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  slotEngineService,
  ROCKY_SLOT_SYMBOLS,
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
  Play
} from 'lucide-react';

interface SlotMachineModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SlotMachineModal: React.FC<SlotMachineModalProps> = ({ isOpen, onClose }) => {
  const {
    activeAccount,
    getAccountBalances,
    manualAdjustUserBalance,
    showToast,
    settings,
    language,
    livePrices
  } = useWallet();

  const isId = language === 'id' || settings?.language === 'id';

  // Config synced with service & admin panel
  const [config, setConfig] = useState<SlotEngineConfig>(() => slotEngineService.getConfig());

  // Pragmatic Play Loading Screen State
  const [isLoadingScreen, setIsLoadingScreen] = useState<boolean>(true);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [loadingReady, setLoadingReady] = useState<boolean>(false);

  // Game Mode: 'free' | 'wager'
  const [activeTab, setActiveTab] = useState<'free' | 'wager'>('free');
  const [selectedTokenSymbol, setSelectedTokenSymbol] = useState<string>('BROCK');
  const [baseBetAmount, setBaseBetAmount] = useState<number>(100);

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

  // Bet Settings Modal
  const [showBetModal, setShowBetModal] = useState<boolean>(false);

  // 6x5 Reel Grid (6 columns, 5 rows = 30 symbols)
  const [grid, setGrid] = useState<string[][]>(() => {
    return Array.from({ length: 6 }, () =>
      Array.from({ length: 5 }, () =>
        ROCKY_SLOT_SYMBOLS[Math.floor(Math.random() * (ROCKY_SLOT_SYMBOLS.length - 1)) + 1].id
      )
    );
  });

  // Active Multipliers on Screen
  const [activeOrbs, setActiveOrbs] = useState<MultiplierOrb[]>([]);

  // Free Spins State
  const [inFreeSpinsRound, setInFreeSpinsRound] = useState<boolean>(false);
  const [freeSpinsRemaining, setFreeSpinsRemaining] = useState<number>(0);
  const [totalMultiplier, setTotalMultiplier] = useState<number>(1);
  const [accumulatedBonusWin, setAccumulatedBonusWin] = useState<number>(0);
  const [showFreeSpinsIntro, setShowFreeSpinsIntro] = useState<boolean>(false);

  // Spin Engine States
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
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

  // Sound Engine
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [spinNonce, setSpinNonce] = useState<number>(() => Date.now() % 10000);

  // Pragmatic Play Loading Simulation
  useEffect(() => {
    if (isOpen) {
      setIsLoadingScreen(true);
      setLoadingProgress(0);
      setLoadingReady(false);

      const interval = setInterval(() => {
        setLoadingProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            setLoadingReady(true);
            return 100;
          }
          return prev + Math.floor(Math.random() * 15) + 10;
        });
      }, 150);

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
      setConfig(slotEngineService.getConfig());
      refreshUserData();
      if (config.gameMode === 'free_only') setActiveTab('free');
      else if (config.gameMode === 'wager_only') setActiveTab('wager');
    }
  }, [isOpen, activeAccount?.address, config.dailyFreeSpinsLimit, config.gameMode]);

  // Realistic Pragmatic Sound Synthesizer
  const playSound = (type: 'spin' | 'drop' | 'explode' | 'lightning' | 'win' | 'scatter' | 'maxwin' | 'click') => {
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
      } else if (type === 'spin') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(120, now + 0.25);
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
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'explode') {
        // Pragmatic symbol shattering pop
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(350, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.18);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (type === 'lightning') {
        // Zeus Thunderclap sound for Multiplier Bomb!
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(900, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.45);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type === 'scatter') {
        // High ascending chime
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(783.99, now);
        osc.frequency.setValueAtTime(1046.50, now + 0.1);
        osc.frequency.setValueAtTime(1318.51, now + 0.2);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'win') {
        // Gates of Olympus fanfare arpeggio
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          gain.gain.setValueAtTime(0.12, now + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.3);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.3);
        });
      } else if (type === 'maxwin') {
        // Pragmatic 10,000x Max Win siren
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
      // Audio not supported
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

  const userBalances = activeAccount ? getAccountBalances(activeAccount.address) : {};
  const currentTokenBalance = userBalances[selectedTokenSymbol] || 0;

  // Execute single spin round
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
            ? `Batas putaran harian gratis telah habis. Reset dalam ${resetCountdown}`
            : `Daily free spins limit reached. Reset in ${resetCountdown}`,
          'info'
        );
        setAutoSpinsLeft(0);
        return;
      }
    } else if (!inFreeSpinsRound) {
      if (currentTokenBalance < betCostToDeduct) {
        showToast(
          isId
            ? `Saldo ${selectedTokenSymbol} tidak cukup (${betCostToDeduct} ${selectedTokenSymbol})`
            : `Insufficient ${selectedTokenSymbol} balance (${betCostToDeduct} ${selectedTokenSymbol})`,
          'error'
        );
        setAutoSpinsLeft(0);
        return;
      }

      // Deduct bet from balance
      manualAdjustUserBalance(
        activeAccount.address,
        selectedTokenSymbol,
        -betCostToDeduct,
        isBonusBuy
          ? `Gates of Rocky: Beli Fitur 15 Free Spins (${betCostToDeduct} ${selectedTokenSymbol})`
          : `Gates of Rocky Bet (${betCostToDeduct} ${selectedTokenSymbol})`
      );
    }

    setIsSpinning(true);
    setExplodingCoords([]);
    setRoundWinAmount(0);
    setRoundMultiplier(0);
    setRockyWinning(false);
    NativeBridge.hapticFeedback('medium');
    playSound('spin');

    const tokenPriceUsd = livePrices[selectedTokenSymbol]?.price || (selectedTokenSymbol === 'BROCK' ? 0.0025 : 1);
    const nextNonce = spinNonce + 1;
    setSpinNonce(nextNonce);

    try {
      // Execute the 6x5 Pragmatic tumble calculation
      const spinResult = await slotEngineService.executeSpin({
        userAddress: activeAccount.address,
        isFreeSpin: isFree,
        tokenSymbol: isFree ? 'BROCK' : selectedTokenSymbol,
        betAmount: isBonusBuy ? baseBetAmount : inFreeSpinsRound ? baseBetAmount : betCostToDeduct,
        tokenPriceUsd,
        nonce: nextNonce,
        isBonusBuy,
        hasAnteBet,
        inFreeSpinsMode: inFreeSpinsRound,
        currentGlobalMultiplier: totalMultiplier
      });

      // Show initial dropped symbols
      if (spinResult.grid) {
        setGrid(spinResult.grid);
      }
      setActiveOrbs(spinResult.multipliers || []);

      // If Zeus Rocky strikes lightning!
      if (spinResult.multipliers && spinResult.multipliers.length > 0) {
        setRockyStriking(true);
        playSound('lightning');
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
                ? `🏆 Ronde Free Spins Berakhir! Total Menang: ${accumulatedBonusWin + spinResult.payoutAmount} ${selectedTokenSymbol}`
                : `🏆 Free Spins Round Finished! Total Won: ${accumulatedBonusWin + spinResult.payoutAmount} ${selectedTokenSymbol}`,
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
          rewardSymbol,
          spinResult.payoutAmount,
          spinResult.isMaxWin
            ? `⚡ GATES OF ROCKY MAXWIN 10.000x (${spinResult.payoutAmount} ${rewardSymbol})`
            : `⚡ Gates of Rocky Win ${spinResult.multiplier}x (${spinResult.payoutAmount} ${rewardSymbol})`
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
      setAutoSpinsLeft(0);
      console.error('Spin execution failed:', err);
      showToast(isId ? 'Gagal memproses putaran' : 'Spin failed', 'error');
    }
  };

  if (!isOpen) return null;

  // 1. Authentic Pragmatic Play Loading Screen
  if (isLoadingScreen) {
    return (
      <div className="fixed inset-0 z-50 bg-[#06080e] flex flex-col items-center justify-center p-4 select-none">
        {/* Ambient Olympus Purple Glow */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#19102c] via-[#0d0918] to-[#05040a] opacity-90 pointer-events-none" />
        
        {/* Floating Sparks */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent pointer-events-none" />

        <div className="relative z-10 max-w-md w-full flex flex-col items-center text-center space-y-6">
          
          {/* Pragmatic Style Game Logo */}
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <span className="text-3xl filter drop-shadow-[0_0_15px_#fde047] animate-pulse">⚡</span>
              <h1 className="text-3xl sm:text-4xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-300 filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
                GATES OF ROCKY
              </h1>
              <span className="text-3xl filter drop-shadow-[0_0_15px_#fde047] animate-pulse">⚡</span>
            </div>
            <p className="text-xs font-mono font-bold tracking-widest text-amber-300 uppercase">
              Pragmatic Tumble Engine • 10.000x Maxwin
            </p>
          </div>

          {/* Rocky Zeus Mascot Hero Preview */}
          <div className="py-2">
            <RockyZeusMascot isStriking={false} isWinning={false} />
          </div>

          {/* Feature Highlights Banner */}
          <div className="w-full bg-[#161228]/80 border border-amber-500/40 rounded-2xl p-3 shadow-2xl space-y-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 block">
              {isId ? 'FITUR MULTIPLIER HINGGA 10.000x' : 'MULTIPLIER UP TO 10,000x'}
            </span>
            <p className="text-[10px] text-slate-300">
              {isId
                ? 'Rocky dapat menyambar secara acak dengan bola petir perkalian 2x hingga 10.000x di setiap putaran!'
                : 'Zeus Rocky can strike randomly with multiplier lightning orbs from 2x up to 10,000x!'}
            </p>
          </div>

          {/* Loading Bar or Play Button */}
          {!loadingReady ? (
            <div className="w-full space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-400 px-1">
                <span>MEMUAT...</span>
                <span>{loadingProgress}%</span>
              </div>
              <div className="w-full h-3 bg-[#111] rounded-full overflow-hidden border border-amber-500/50 p-0.5 shadow-inner">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 rounded-full transition-all duration-200 shadow-[0_0_10px_#fde047]"
                  style={{ width: `${loadingProgress}%` }}
                />
              </div>
            </div>
          ) : (
            <button
              onClick={() => {
                playSound('click');
                setIsLoadingScreen(false);
              }}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-black font-black text-sm uppercase tracking-widest shadow-2xl hover:scale-105 active:scale-95 transition-all border-2 border-amber-200 animate-pulse flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-black" />
              <span>{isId ? 'KLIK DI MANA SAJA UNTUK BERMAIN' : 'TAP ANYWHERE TO PLAY'}</span>
            </button>
          )}

          <div className="text-[10px] font-mono text-slate-400 flex items-center gap-3">
            <span>RTP: {config.rtpPercent}%</span>
            <span>•</span>
            <span>VOLATILITAS: TINGGI ⚡⚡⚡⚡⚡</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. Main Pragmatic Play Gates of Rocky Interface
  return (
    <div className="fixed inset-0 z-50 bg-[#08090f]/95 backdrop-blur-md flex items-center justify-center p-1 sm:p-3 overflow-y-auto select-none">
      
      {/* Outer Cabinet Container */}
      <div className="w-full max-w-4xl bg-gradient-to-b from-[#130f24] via-[#101322] to-[#07080e] border-2 border-amber-500/50 rounded-3xl p-2.5 sm:p-4 shadow-2xl relative space-y-2 sm:space-y-3 my-auto">
        
        {/* Top Header Bar: Gates of Olympus Header */}
        <div className="flex items-center justify-between border-b border-[#262438] pb-2">
          {/* Logo & Maxwin Badge */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-400 to-yellow-600 flex items-center justify-center text-lg shadow-md shadow-amber-500/30">
              ⚡
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400">
                  GATES OF ROCKY
                </span>
                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
                  10.000x
                </span>
              </div>
              <span className="text-[9px] text-slate-400 font-mono block">
                Pragmatic Pay Anywhere 6x5
              </span>
            </div>
          </div>

          {/* Mode Switcher (Free Daily Spin vs Crypto Wager) */}
          {config.gameMode === 'hybrid' && !inFreeSpinsRound && (
            <div className="flex p-0.5 bg-[#17152b] rounded-xl border border-[#2b2746] text-xs font-bold">
              <button
                onClick={() => {
                  if (!isSpinning) setActiveTab('free');
                }}
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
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
                className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
                  activeTab === 'wager'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Coins className="w-3 h-3 text-amber-400" />
                <span className="text-[11px]">{isId ? 'Taruhan Crypto' : 'Crypto Wager'}</span>
              </button>
            </div>
          )}

          {/* Quick Header Controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-1.5 rounded-xl bg-[#1a1730] border border-[#2d284e] text-slate-400 hover:text-white"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowPaytableModal(true)}
              className="p-1.5 rounded-xl bg-[#1a1730] border border-[#2d284e] text-slate-400 hover:text-amber-300"
              title="Paytable Info"
            >
              <Info className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-[#1a1730] border border-[#2d284e] text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Free Spins Active Golden Banner */}
        {inFreeSpinsRound && (
          <div className="p-2 rounded-2xl bg-gradient-to-r from-amber-600/30 via-yellow-500/30 to-amber-600/30 border-2 border-amber-400 flex items-center justify-between px-4 animate-pulse">
            <div className="flex items-center gap-2">
              <span className="text-2xl">👑</span>
              <div>
                <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider block">
                  {isId ? 'PUTARAN GRATIS' : 'FREE SPINS ROUND'}
                </span>
                <span className="text-xs font-mono font-black text-white">
                  {freeSpinsRemaining} {isId ? 'Putaran Tersisa' : 'Spins Remaining'}
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[9px] text-amber-300 font-mono block">TOTAL KEMENANGAN</span>
              <span className="text-sm font-black font-mono text-emerald-400">
                {accumulatedBonusWin.toLocaleString()} {selectedTokenSymbol}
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
                  ? 'opacity-40 cursor-not-allowed bg-[#181528] border-[#292442]'
                  : 'bg-gradient-to-b from-amber-500/30 via-yellow-600/20 to-[#181328] border-amber-400 hover:border-yellow-300 shadow-amber-500/20'
              }`}
            >
              <span className="text-[10px] font-black tracking-wider text-amber-300 uppercase leading-none">
                {isId ? 'BELI SPIN' : 'BUY FREE SPINS'}
              </span>
              <span className="text-xs sm:text-sm font-black font-mono text-white">
                {(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100)).toLocaleString()} {selectedTokenSymbol}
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
                  : 'bg-[#151326] border-[#292442] text-slate-400 hover:text-white'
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

            {/* Persistent Global Multiplier Indicator (Free spins or current tumble) */}
            <div className="hidden md:flex flex-col items-center p-2 rounded-2xl bg-[#151326] border border-amber-500/30 text-center">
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
          <div className="md:col-span-8 bg-gradient-to-b from-[#0e0c1a] via-[#120f24] to-[#080711] border-2 border-amber-500/50 rounded-2xl p-1.5 sm:p-2.5 shadow-2xl relative overflow-hidden">
            
            {/* Background Olympus Pillars */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent pointer-events-none" />

            {/* 6x5 Grid */}
            <div className="grid grid-cols-6 gap-1 sm:gap-1.5 relative z-10">
              {Array.from({ length: 6 }).map((_, colIdx) => (
                <div key={colIdx} className="flex flex-col gap-1 sm:gap-1.5">
                  {Array.from({ length: 5 }).map((_, rowIdx) => {
                    const symbolId = grid[colIdx]?.[rowIdx] || 'BLUE_GEM';
                    const isExploding = explodingCoords.some(c => c.col === colIdx && c.row === rowIdx);
                    const orb = activeOrbs.find(o => o.col === colIdx && o.row === rowIdx);

                    return (
                      <div
                        key={`${colIdx}-${rowIdx}`}
                        className={`relative aspect-square rounded-xl flex items-center justify-center p-1 transition-all duration-150 select-none overflow-hidden ${
                          isExploding
                            ? 'scale-110 bg-amber-400/40 border-2 border-amber-300 shadow-xl shadow-amber-400/60 ring-2 ring-yellow-300 animate-pulse'
                            : 'bg-[#151228]/80 border border-[#2b2548] hover:border-amber-400/40'
                        }`}
                      >
                        {/* Custom Rocky Symbol Icon */}
                        <RockySlotIcon
                          id={symbolId}
                          className="w-full h-full p-0.5"
                          isScatter={symbolId === 'SCATTER'}
                        />

                        {/* Multiplier Orb Falling on Cell (Petir Rocky) */}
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
                <span>🎉 KEMENANGAN TOTAL:</span>
                <span className="font-mono">{roundWinAmount.toLocaleString()} {selectedTokenSymbol}</span>
                {roundMultiplier > 1 && (
                  <span className="bg-black/20 px-2 py-0.5 rounded text-xs font-mono font-black">
                    ({roundMultiplier}x)
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right Side: Floating Zeus Rocky Mascot */}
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
            <span className="text-[10px] font-black text-amber-300 uppercase tracking-widest mt-1">
              {rockyStriking ? '⚡ PETIR!' : rockyWinning ? '🏆 MAXWIN!' : 'ROCKY ZEUS'}
            </span>
          </div>
        </div>

        {/* Pragmatic Play Bottom Control Bar */}
        <div className="bg-[#120e24] p-2 sm:p-3 rounded-2xl border border-[#2a2446] flex flex-col sm:flex-row items-center justify-between gap-2">
          
          {/* Left: System Menu, Audio, Bet Token Selector */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-xl bg-[#1b1633] border border-[#2f2752] text-slate-300 hover:text-white"
              title="Pengaturan Sistem"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Token Selector (for Wager mode) */}
            {activeTab === 'wager' ? (
              <div className="flex items-center gap-1 bg-[#0b0914] p-1 rounded-xl border border-[#272044]">
                {config.supportedTokens.map(sym => (
                  <button
                    key={sym}
                    disabled={isSpinning || inFreeSpinsRound}
                    onClick={() => {
                      playSound('click');
                      setSelectedTokenSymbol(sym);
                      if (sym === 'BROCK') setBaseBetAmount(config.minBetBrock);
                      else if (sym === 'ETH') setBaseBetAmount(config.minBetEth);
                      else setBaseBetAmount(config.minBetUsdt);
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all ${
                      selectedTokenSymbol === sym
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-2.5 py-1 rounded-xl bg-[#1a1530] border border-amber-500/40 text-[10px] font-mono text-amber-300">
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
                {currentTokenBalance.toLocaleString('en-US', { maximumFractionDigits: 2 })} {selectedTokenSymbol}
              </span>
            </div>

            <div>
              <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                {isId ? 'TARUHAN' : 'BET'}
              </span>
              <span className="text-xs font-black text-amber-300">
                {effectiveBetAmount.toLocaleString()} {selectedTokenSymbol}
              </span>
            </div>

            <div>
              <span className="text-[9px] text-slate-400 uppercase tracking-wider block">
                {isId ? 'MENANG' : 'WIN'}
              </span>
              <span className="text-xs font-black text-emerald-400">
                {roundWinAmount.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Right: Bet (-) (+), Pragmatic Circular Spin Button & Autoplay */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            
            {/* (-) Minus Bet */}
            <button
              disabled={isSpinning || inFreeSpinsRound}
              onClick={() => {
                playSound('click');
                setBaseBetAmount(prev => Math.max(config.minBetBrock, prev - (selectedTokenSymbol === 'BROCK' ? 50 : 1)));
              }}
              className="w-8 h-8 rounded-full bg-[#1b1633] hover:bg-[#27204a] border border-[#332a58] flex items-center justify-center text-slate-300"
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
                    ? 'bg-[#1d1933] text-slate-500 border-slate-600 cursor-not-allowed'
                    : 'bg-gradient-to-b from-[#221c3d] via-[#100d20] to-[#07050e] text-white hover:border-yellow-200 shadow-amber-500/40 group'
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
              onClick={() => {
                playSound('click');
                setBaseBetAmount(prev => prev + (selectedTokenSymbol === 'BROCK' ? 50 : 1));
              }}
              className="w-8 h-8 rounded-full bg-[#1b1633] hover:bg-[#27204a] border border-[#332a58] flex items-center justify-center text-slate-300"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Drawer Tabs: Fairness, History, Rules */}
        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 px-1 font-mono">
          <button
            onClick={() => setShowProvablyFair(!showProvablyFair)}
            className="hover:text-amber-300 flex items-center gap-1"
          >
            <ShieldCheck className="w-3 h-3 text-[#00f0ff]" />
            <span>SHA-256 FAIRNESS</span>
          </button>

          <button
            onClick={() => setShowHistory(!showHistory)}
            className="hover:text-amber-300 flex items-center gap-1"
          >
            <History className="w-3 h-3 text-purple-400" />
            <span>RIWAYAT PUTARAN</span>
          </button>

          <div className="flex items-center gap-1 text-rose-400">
            <Flame className="w-3 h-3" />
            <span>{config.burnPercent}% BURNED</span>
          </div>
        </div>

        {/* Modal: Buy Free Spins Confirmation */}
        {showBuyConfirmModal && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#161228] border-2 border-amber-400 rounded-3xl p-5 text-center space-y-4 shadow-2xl animate-fadeIn">
              <span className="text-4xl">👑</span>
              <div>
                <h3 className="text-lg font-black text-white uppercase tracking-wide">
                  {isId ? 'BELI PUTARAN GRATIS' : 'BUY FREE SPINS'}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {isId
                    ? `Beli 15 Putaran Gratis seharga ${(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100)).toLocaleString()} ${selectedTokenSymbol}?`
                    : `Buy 15 Free Spins for ${(baseBetAmount * (config.freeSpinBuyCostMultiplier || 100)).toLocaleString()} ${selectedTokenSymbol}?`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => setShowBuyConfirmModal(false)}
                  className="py-2.5 rounded-xl bg-[#231e3d] text-slate-300 font-bold text-xs hover:bg-[#2d274e]"
                >
                  {isId ? 'BATAL' : 'CANCEL'}
                </button>
                <button
                  onClick={() => {
                    setShowBuyConfirmModal(false);
                    executeSpinRound({ isBonusBuy: true });
                  }}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-black font-black text-xs uppercase tracking-wider hover:brightness-110"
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
            <div className="w-full max-w-sm bg-[#161228] border-2 border-amber-400/50 rounded-3xl p-5 space-y-4 shadow-2xl animate-fadeIn">
              <div className="flex items-center justify-between border-b border-[#292346] pb-2">
                <span className="text-xs font-black uppercase text-amber-300">
                  {isId ? 'PENGATURAN MAIN OTOMATIS' : 'AUTOPLAY SETTINGS'}
                </span>
                <button onClick={() => setShowAutoplayModal(false)}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {/* Number of spins options */}
              <div className="space-y-1.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">
                  {isId ? 'JUMLAH PUTARAN OTOMATIS' : 'NUMBER OF AUTO SPINS'}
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
                      className="py-2 rounded-xl bg-[#221c3d] hover:bg-amber-500/20 hover:text-amber-300 border border-[#332b57] text-xs font-black font-mono text-white"
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed toggles */}
              <div className="space-y-2 pt-1 border-t border-[#292346]">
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
            <div className="w-full max-w-lg bg-[#141026] border-2 border-amber-400 rounded-3xl p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[#292346] pb-2">
                <span className="text-sm font-black text-amber-300 uppercase">
                  {isId ? `ATURAN PERMAINAN (${paytablePage}/2)` : `GAME RULES (${paytablePage}/2)`}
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
                    {ROCKY_SLOT_SYMBOLS.map(sym => (
                      <div key={sym.id} className="p-2 rounded-xl bg-[#1b1633] border border-[#2b2548] flex items-center gap-2">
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
                  <div className="p-3 rounded-2xl bg-[#1b1633] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">FITUR TUMBLE (RUNTUHAN)</span>
                    <p className="text-[11px] leading-relaxed">
                      Setelah setiap putaran, kombinasi kemenangan dibayarkan dan semua simbol kemenangan menghilang. Simbol di atasnya akan jatuh dan posisi kosong digantikan oleh simbol baru yang jatuh dari atas.
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#1b1633] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">SIMBOL PENGALI (PETIR ROCKY)</span>
                    <p className="text-[11px] leading-relaxed">
                      Karakter Rocky dapat secara acak melontarkan bola perkalian dengan nilai 2x, 3x, 5x, 8x, 10x, 25x, 50x, 100x, 250x, 500x, hingga 10.000x Maxwin!
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-[#1b1633] border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-300 uppercase block">ATURAN PUTARAN GRATIS</span>
                    <p className="text-[11px] leading-relaxed">
                      4 atau lebih simbol SCATTER memicu 15 Putaran Gratis. Selama ronde bonus, setiap kali ada bola perkalian yang muncul pada kemenangan runtuhan, nilainya akan ditambahkan ke PENGALI TOTAL permanen!
                    </p>
                  </div>
                </div>
              )}

              {/* Navigation pagination */}
              <div className="flex items-center justify-between pt-2 border-t border-[#292346]">
                <button
                  disabled={paytablePage === 1}
                  onClick={() => setPaytablePage(1)}
                  className="px-3 py-1 rounded-xl bg-[#231e3d] text-xs font-bold disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-slate-400">Halaman {paytablePage} dari 2</span>
                <button
                  disabled={paytablePage === 2}
                  onClick={() => setPaytablePage(2)}
                  className="px-3 py-1 rounded-xl bg-[#231e3d] text-xs font-bold disabled:opacity-30"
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
            <div className="w-full max-w-sm bg-[#161228] border-2 border-amber-400/50 rounded-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#292346] pb-2">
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
          <div className="p-3 bg-[#130f24] rounded-2xl border border-cyan-500/30 text-[10px] font-mono text-slate-300 space-y-1.5 animate-fadeIn">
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
          <div className="p-3 bg-[#130f24] rounded-2xl border border-purple-500/30 text-xs space-y-1.5 animate-fadeIn max-h-40 overflow-y-auto">
            <span className="font-bold text-purple-300 block">RIWAYAT PUTARAN GATES OF ROCKY</span>
            {historyList.length === 0 ? (
              <p className="text-slate-500 text-center py-2 text-xs">Belum ada catatan putaran</p>
            ) : (
              <div className="space-y-1">
                {historyList.map(spin => (
                  <div key={spin.id} className="p-1.5 bg-[#1b1633] rounded-xl flex items-center justify-between text-[11px]">
                    <div>
                      <span className="font-bold text-white">
                        {spin.isMaxWin ? '⚡ MAXWIN 10.000x!' : spin.multiplier > 1 ? `Menang ${spin.multiplier}x` : 'Kalah'}
                      </span>
                      <span className="text-[9px] text-slate-500 block font-mono">
                        {new Date(spin.timestamp).toLocaleTimeString()} • Bet: {spin.betAmount} {spin.tokenSymbol}
                      </span>
                    </div>
                    <span className={`font-mono font-bold ${spin.isWin ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {spin.isWin ? `+${spin.payoutAmount.toLocaleString()}` : '0'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. Epic Pragmatic MAX WIN 10,000x Celebration Screen */}
        {isMaxWinScreen && (
          <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-6 text-center animate-fadeIn select-none">
            <div className="relative max-w-md w-full space-y-4 animate-bounce">
              <div className="text-7xl filter drop-shadow-[0_0_20px_#fde047]">👑⚡</div>
              
              <h1 className="text-4xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-amber-400 to-yellow-300 tracking-widest filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
                MAX WIN!
              </h1>

              <div className="p-4 rounded-3xl bg-amber-500/20 border-2 border-amber-300 text-white font-mono space-y-1">
                <span className="text-sm font-black uppercase text-amber-300 tracking-widest block">
                  10.000x MULTIPLIER CAP REACHED
                </span>
                <span className="text-3xl sm:text-4xl font-black text-emerald-400 block">
                  +{roundWinAmount.toLocaleString()} {selectedTokenSymbol}
                </span>
              </div>

              <p className="text-xs text-slate-300">
                {isId
                  ? 'Selamat! Anda meraih jackpot tertinggi dari sang dewa Gates of Rocky!'
                  : 'Congratulations! You unlocked the highest jackpot of Gates of Rocky!'}
              </p>

              <button
                onClick={() => setIsMaxWinScreen(false)}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black font-black text-sm uppercase tracking-widest shadow-2xl hover:scale-105 active:scale-95 transition-transform"
              >
                {isId ? 'KLAIM PAYOUT MAXWIN' : 'CLAIM MAXWIN PAYOUT'}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
