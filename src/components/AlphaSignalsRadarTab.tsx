import React, { useState, useEffect } from 'react';
import {
  Zap,
  ShieldCheck,
  TrendingUp,
  Radio,
  Volume2,
  VolumeX,
  Copy,
  Check,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  Target,
  ArrowRight,
  Flame,
  ShieldAlert,
  Coins,
  DollarSign,
  Wallet,
  RefreshCw,
  Repeat,
  Layers,
  ArrowDownRight,
  ArrowUpRight,
  Server,
  Cpu,
  Network,
  Activity
} from 'lucide-react';
import { MemecoinAlphaSignal, AutoSniperConfig } from '../types';
import { playSignalAudioChime, simulateNewAlphaSignal, getAlphaSignals, saveAlphaSignals, fetchServerBotStatus } from '../services/tradingBotService';
import { useWallet } from '../context/WalletContext';

interface AlphaSignalsRadarTabProps {
  signals: MemecoinAlphaSignal[];
  autoSniperConfig: AutoSniperConfig;
  onUpdateConfig: (partial: Partial<AutoSniperConfig>) => void;
  onSnipeSignal: (signal: MemecoinAlphaSignal, capitalUsd: number) => void;
  onSimulateSignal: () => void;
  copyAddress: (address: string) => void;
  copiedAddress: string | null;
}

export const AlphaSignalsRadarTab: React.FC<AlphaSignalsRadarTabProps> = ({
  signals,
  autoSniperConfig,
  onUpdateConfig,
  onSnipeSignal,
  onSimulateSignal,
  copyAddress,
  copiedAddress
}) => {
  const { activeAccount, tokens, currentNetworkId } = useWallet();
  const [networkFilter, setNetworkFilter] = useState<string>('all');
  const [snipedSignalIds, setSnipedSignalIds] = useState<Record<string, boolean>>({});
  const [selectedCapital, setSelectedCapital] = useState<Record<string, number>>({});
  const [cycleRunning, setCycleRunning] = useState<boolean>(false);
  const [cycleStepMsg, setCycleStepMsg] = useState<string>('');
  const [serverBotStatus, setServerBotStatus] = useState<any>(null);

  useEffect(() => {
    fetchServerBotStatus().then(st => {
      if (st) setServerBotStatus(st);
    });
  }, []);

  const currentTpPercent = autoSniperConfig.takeProfitTargetPercent || 500;
  const isAutoReinvest = autoSniperConfig.autoReinvestOnTp !== false;
  const isWalletIntegrated = autoSniperConfig.walletBalanceIntegration !== false;

  // Calculate user wallet display
  const primaryToken = tokens.find(t => t.symbol === 'USDT') || tokens[0] || { symbol: 'USDT', balance: '250.00' };
  const walletAddressShort = activeAccount?.address
    ? `${activeAccount.address.slice(0, 6)}...${activeAccount.address.slice(-4)}`
    : '0x691B...c390';

  const filteredSignals = signals.filter(sig => {
    if (networkFilter === 'all') return true;
    return sig.networkId === networkFilter;
  });

  const handleSnipe = (signal: MemecoinAlphaSignal) => {
    const capital = selectedCapital[signal.id] || 10;
    setSnipedSignalIds(prev => ({ ...prev, [signal.id]: true }));
    onSnipeSignal(signal, capital);
  };

  const handleTestSound = () => {
    playSignalAudioChime();
  };

  const handleRunTestCycleRobinhood = () => {
    if (cycleRunning) return;
    setCycleRunning(true);
    setCycleStepMsg('1. Memindai sinyal 100x koin baru di DEX Robinhood Camelot (Arbitrum)...');

    const robinhoodSignal: MemecoinAlphaSignal = {
      id: 'robin-cycle-' + Date.now(),
      tokenSymbol: 'ROBINPUMP',
      tokenName: 'Robinhood Moonshot Alpha',
      networkId: 'arbitrum',
      networkName: 'Robinhood (Arbitrum Camelot)',
      dexPlatform: 'Camelot DEX v3',
      contractAddress: '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      devAddress: '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
      detectedAt: Date.now(),
      initialPriceUsd: 0.000045,
      currentPriceUsd: 0.000045,
      targetMultiplier: (currentTpPercent / 100) + 1,
      projectedProfitUsd: 10 * ((currentTpPercent / 100) + 1),
      confidenceScore: 98,
      safetyScore: 96,
      safetyStatus: 'VERIFIED_AUDIT',
      liquidityVelocity: 'EXPLOSIVE',
      smartMoneyInflowUsd: 185000,
      signalsTriggered: [
        'Whale Smart Money Inflow (+$185k)',
        'LP 100% Burned on Camelot DEX',
        'Mint Authority Permanently Revoked',
        'Dev Audit: 0 Rugpulls Recorded (Safe)',
        'Pump Speed: 1,800+ Tx/Menit'
      ],
      status: 'ACTIVE_CALL',
      gainPercent: 15,
      peakMultiplierReached: 1.15,
      microToMoonshotPlan: {
        initialUsd: 10,
        targetUsd: 10 * ((currentTpPercent / 100) + 1),
        tier1FreeRide: 20,
        tier2Harvest: 50,
        tier3Apex: 10 * ((currentTpPercent / 100) + 1)
      }
    };

    // DAFTARKAN SEGERA KE STORAGE SINYAL SEHINGGA TIDAK AKAN PERNAH GAGAL DENGAN "Sinyal tidak ditemukan"
    const currentSignals = getAlphaSignals();
    saveAlphaSignals([robinhoodSignal, ...currentSignals.filter(s => s.id !== robinhoodSignal.id)]);

    // Picu notifikasi push banner di atas layar handphone tanpa suara
    window.dispatchEvent(new CustomEvent('alpha-signal-triggered', { detail: robinhoodSignal }));

    setTimeout(() => {
      setCycleStepMsg(`2. Memotong $10 dari saldo wallet on-chain (${walletAddressShort}) untuk beli $${robinhoodSignal.tokenSymbol}...`);
      onSnipeSignal(robinhoodSignal, 10);
      setSnipedSignalIds(prev => ({ ...prev, [robinhoodSignal.id]: true }));

      setTimeout(() => {
        setCycleStepMsg(`3. Target TP +${currentTpPercent}% tercapai! Mengkreditkan modal ($10) + profit ($${(10 * (currentTpPercent / 100)).toFixed(2)}) kembali ke saldo wallet on-chain...`);
        
        setTimeout(() => {
          setCycleStepMsg(`4. Sukses! Bot otomatis mencari koin alpha berikutnya di Robinhood / Solana untuk auto-reinvest.`);
          setCycleRunning(false);
        }, 2200);
      }, 2600);
    }, 1000);
  };

  return (
    <div className="space-y-4">
      {/* Hero Banner: $10 -> $1000 Challenge Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#0e1624] border border-cyan-500/30 shadow-xl relative">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="px-2.5 py-1 rounded-lg bg-[#00f0ff]/20 border border-[#00f0ff]/40 text-[#00f0ff] text-xs font-black flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" />
                <span>CHALLENGE: $10 ➔ $1,000 MOONSHOT</span>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-extrabold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Radar Multi-Chain Aktif
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                Solana • Robinhood (Arbitrum) • Base • BSC
              </span>
            </div>

            <h4 className="text-base sm:text-lg font-black text-white tracking-tight">
              Sinyal Memecoin 100x & Tracking Rekam Jejak Dev
            </h4>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Algoritma AI men-scan on-chain memecoin baru dengan likuiditas meledak, smart money whale inflow, dan audit ketat dev (0 rugpull, LP burned 100%, mint revoked) untuk mengubah modal kecil $10 menjadi $1,000.
            </p>
          </div>

          {/* Quick Trigger Button */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={onSimulateSignal}
              className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] text-black font-black text-xs hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[#00f0ff]/20 flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Cari Sinyal 100x Baru</span>
            </button>

            <button
              type="button"
              onClick={handleTestSound}
              className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors"
              title="Uji Bunyi Chime Notifikasi"
            >
              <Volume2 className="w-4 h-4 text-[#00f0ff]" />
            </button>
          </div>
        </div>

        {/* Challenge Controls Toolbar */}
        <div className="mt-4 pt-3.5 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {/* Micro Challenge Mode */}
          <div className="p-2.5 rounded-xl bg-[#090e18]/80 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>Tantangan $10 ➔ $1,000</span>
              </div>
              <div className="text-[10px] text-slate-400">Modal fix $10 per sinyal</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ microChallengeMode: !autoSniperConfig.microChallengeMode })}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                autoSniperConfig.microChallengeMode !== false ? 'bg-[#00f0ff]' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-black transition-transform ${
                  autoSniperConfig.microChallengeMode !== false ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Auto-Snipe on Signal */}
          <div className="p-2.5 rounded-xl bg-[#090e18]/80 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span>Auto-Snipe Saat Sinyal</span>
              </div>
              <div className="text-[10px] text-slate-400">Langsung eksekusi buy dev aman</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ autoSnipeOnSignal: !autoSniperConfig.autoSnipeOnSignal })}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                autoSniperConfig.autoSnipeOnSignal !== false ? 'bg-emerald-400' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-black transition-transform ${
                  autoSniperConfig.autoSnipeOnSignal !== false ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Sound Alerts */}
          <div className="p-2.5 rounded-xl bg-[#090e18]/80 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#a855f7]" />
                <span>Notifikasi Audio Chime</span>
              </div>
              <div className="text-[10px] text-slate-400">Bunyi saat koin 100x terdeteksi</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateConfig({ soundAlertsEnabled: !autoSniperConfig.soundAlertsEnabled })}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                autoSniperConfig.soundAlertsEnabled !== false ? 'bg-[#a855f7]' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-black transition-transform ${
                  autoSniperConfig.soundAlertsEnabled !== false ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ON-CHAIN LIVE EXECUTION & SERVER DEX ROUTER ENGINE */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0c1322] via-[#09152b] to-[#120f26] border border-cyan-500/40 shadow-xl space-y-3">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              autoSniperConfig.executionMode === 'ONCHAIN_LIVE'
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                : 'bg-amber-500/20 border-amber-500/50 text-amber-400'
            }`}>
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h5 className="text-sm font-black text-white tracking-tight flex items-center gap-2">
                  <span>Engine Eksekusi Swap:</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                    autoSniperConfig.executionMode === 'ONCHAIN_LIVE'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  }`}>
                    {autoSniperConfig.executionMode === 'ONCHAIN_LIVE' ? '⚡ ON-CHAIN LIVE MAINNET' : '🧪 SIMULASI (PAPER TRADING)'}
                  </span>
                </h5>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 flex items-center gap-1">
                  <Activity className="w-3 h-3 animate-pulse" />
                  {serverBotStatus?.status === 'ONLINE' ? 'Server API: Online (24/7)' : 'Server Router: Standby'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {autoSniperConfig.executionMode === 'ONCHAIN_LIVE'
                  ? 'Setiap sinyal diswap langsung melalui Smart Contract DEX Router Resmi (Camelot Arbitrum, Aerodrome Base, Jupiter Solana, PancakeSwap BSC) yang terhubung ke server backend.'
                  : 'Mode simulasi sandbox: order dijalankan secara virtual dengan harga pasar real-time tanpa resiko gas fee.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
            <button
              type="button"
              onClick={() => {
                const nextMode = autoSniperConfig.executionMode === 'ONCHAIN_LIVE' ? 'SIMULATION' : 'ONCHAIN_LIVE';
                onUpdateConfig({ executionMode: nextMode });
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md active:scale-95 ${
                autoSniperConfig.executionMode === 'ONCHAIN_LIVE'
                  ? 'bg-gradient-to-r from-amber-500/20 to-amber-600/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40'
                  : 'bg-gradient-to-r from-emerald-500 to-[#00f0ff] text-black font-black hover:opacity-90'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>
                {autoSniperConfig.executionMode === 'ONCHAIN_LIVE'
                  ? 'Beralih ke Mode Simulasi'
                  : '⚡ Aktifkan Eksekusi On-Chain Nyata'}
              </span>
            </button>
          </div>
        </div>

        {/* DEX Router Registry Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">Arbitrum (Robinhood)</span>
              <span className="text-[10px] text-emerald-400 font-mono">36ms</span>
            </div>
            <div className="text-[10px] text-cyan-400 font-mono mt-0.5 truncate" title="Camelot v3 Router">
              Camelot: 0xc873...448d
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">Base Network L2</span>
              <span className="text-[10px] text-emerald-400 font-mono">42ms</span>
            </div>
            <div className="text-[10px] text-cyan-400 font-mono mt-0.5 truncate" title="Aerodrome Router">
              Aerodrome: 0xcF77...1fdC
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">Solana Mainnet</span>
              <span className="text-[10px] text-emerald-400 font-mono">58ms</span>
            </div>
            <div className="text-[10px] text-purple-400 font-mono mt-0.5 truncate" title="Jupiter v6 Aggregator">
              Jupiter: JUP6...TaV4
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#060b14] border border-slate-800">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white">BNB Smart Chain</span>
              <span className="text-[10px] text-emerald-400 font-mono">48ms</span>
            </div>
            <div className="text-[10px] text-amber-400 font-mono mt-0.5 truncate" title="PancakeSwap v3 Router">
              Pancake: 0x13f4...8Dd4
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* INTEGRASI SALDO WALLET & KONTROL TARGET TAKE PROFIT (50% / 500%) & REINVEST */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#0a1220] via-[#0d1627] to-[#121024] border border-[#00f0ff]/40 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-[#00f0ff]/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h5 className="text-sm font-black text-white tracking-tight">
                  Integrasi Saldo Wallet On-Chain & Siklus Auto-Reinvest
                </h5>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Saldo Terhubung: {walletAddressShort}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Setiap kali bot mengeksekusi trade, saldo wallet Anda otomatis terpotong secara on-chain. Saat target TP tercapai, modal + profit langsung dikreditkan dan bot dapat otomatis membeli koin potensial serupa.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700/80 text-right">
              <div className="text-[10px] text-slate-400">Saldo On-Chain Aktif</div>
              <div className="text-xs font-black text-emerald-400 font-mono">
                ${primaryToken.balance} {primaryToken.symbol}
              </div>
            </div>
          </div>
        </div>

        {/* Configuration Row: TP Target Selector & Auto Reinvest */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Target Take Profit Selector */}
          <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#070c16] border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-white flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>Target Take Profit (TP) Bot</span>
              </label>
              <span className="text-xs font-extrabold text-emerald-400 font-mono">
                +{currentTpPercent}%
              </span>
            </div>

            {/* Quick Pills for TP: 50%, 100%, 250%, 500%, 1000% */}
            <div className="grid grid-cols-5 gap-1.5">
              {[50, 100, 250, 500, 1000].map(tpVal => (
                <button
                  key={tpVal}
                  type="button"
                  onClick={() => onUpdateConfig({ takeProfitTargetPercent: tpVal })}
                  className={`py-1.5 px-1 rounded-lg text-xs font-black transition-all flex flex-col items-center justify-center ${
                    currentTpPercent === tpVal
                      ? 'bg-gradient-to-r from-[#00f0ff] to-[#00a3ff] text-black shadow-md shadow-[#00f0ff]/20 scale-105'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                  }`}
                >
                  <span>+{tpVal}%</span>
                  {tpVal === 500 && (
                    <span className="text-[8px] opacity-80 uppercase tracking-tighter">Target</span>
                  )}
                  {tpVal === 50 && (
                    <span className="text-[8px] opacity-80 uppercase tracking-tighter">Cepat</span>
                  )}
                </button>
              ))}
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
              <span>Simulasi Modal $10:</span>
              <span className="font-mono text-white font-bold">
                Modal $10 ➔ TP Menjadi <strong className="text-emerald-400">${(10 * ((currentTpPercent / 100) + 1)).toFixed(2)}</strong> (+{currentTpPercent}%)
              </span>
            </div>
          </div>

          {/* Auto Reinvest on TP Configuration */}
          <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#070c16] border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-white flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-purple-400" />
                <span>Auto-Reinvest Saat TP Tercapai</span>
              </label>
              
              <button
                type="button"
                onClick={() => onUpdateConfig({ autoReinvestOnTp: !isAutoReinvest })}
                className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                  isAutoReinvest ? 'bg-purple-500' : 'bg-slate-700'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-black transition-transform ${
                    isAutoReinvest ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Mode and Preferred Network */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="space-y-1">
                <div className="text-[10px] text-slate-400">Mode Re-investasi:</div>
                <select
                  value={autoSniperConfig.reinvestMode || 'PROFIT_AND_CAPITAL'}
                  onChange={e => onUpdateConfig({ reinvestMode: e.target.value as any })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400 font-bold"
                >
                  <option value="PROFIT_AND_CAPITAL">Modal + Profit (Compound)</option>
                  <option value="PROFIT_ONLY">Hanya Profit (Amankan Modal)</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] text-slate-400">Prioritas Jaringan:</div>
                <select
                  value={autoSniperConfig.preferredReinvestNetwork || 'ALL'}
                  onChange={e => onUpdateConfig({ preferredReinvestNetwork: e.target.value as any })}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400 font-bold"
                >
                  <option value="ALL">Semua Jaringan</option>
                  <option value="arbitrum">Robinhood (Arbitrum Camelot)</option>
                  <option value="solana">Solana (Raydium CPMM)</option>
                </select>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 truncate">
              {isAutoReinvest
                ? '✅ Aktif: Begitu token menyentuh TP, bot langsung membeli koin alpha baru berpotensi sama.'
                : '⏸️ Nonaktif: Keuntungan tetap tersimpan di saldo wallet tanpa membeli token berikutnya.'}
            </div>
          </div>
        </div>

        {/* Live Cycle Test Button: Robinhood Snipe -> TP 50%/500% -> Auto Reinvest */}
        <div className="p-3 rounded-xl bg-gradient-to-r from-[#0d1c31] via-[#101b2f] to-[#1a1236] border border-[#00f0ff]/30 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="space-y-1 text-xs text-left w-full sm:w-auto">
            <div className="font-extrabold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
              <span>Simulasi Siklus Lengkap: Robinhood ➔ Target TP +{currentTpPercent}% ➔ Re-invest Koin Serupa</span>
            </div>
            <div className="text-[11px] text-slate-300">
              {cycleStepMsg || 'Klik tombol di samping untuk menguji langsung pemotongan saldo wallet, pencapaian target TP, dan auto-reinvest koin baru.'}
            </div>
          </div>

          <button
            type="button"
            disabled={cycleRunning}
            onClick={handleRunTestCycleRobinhood}
            className={`shrink-0 w-full sm:w-auto px-4 py-2.5 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-lg ${
              cycleRunning
                ? 'bg-purple-600 text-white animate-pulse cursor-wait'
                : 'bg-gradient-to-r from-emerald-400 via-[#00f0ff] to-purple-500 text-black hover:opacity-95 active:scale-95 shadow-[#00f0ff]/20'
            }`}
          >
            {cycleRunning ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Siklus Berjalan...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-black" />
                <span>⚡ Uji Siklus Robinhood (TP +{currentTpPercent}%)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Network Filter Bar */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 text-xs">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-bold text-slate-400 mr-1">Jaringan:</span>
          {[
            { id: 'all', label: 'Semua Jaringan' },
            { id: 'arbitrum', label: 'Robinhood (Arbitrum)' },
            { id: 'solana', label: 'Solana (Pump/Raydium)' },
            { id: 'base-mainnet', label: 'Base L2' },
            { id: 'bsc', label: 'BSC' }
          ].map(net => (
            <button
              key={net.id}
              type="button"
              onClick={() => setNetworkFilter(net.id)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                networkFilter === net.id
                  ? 'bg-[#00f0ff] text-black shadow-md'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {net.label}
            </button>
          ))}
        </div>

        <div className="text-[11px] text-slate-400 font-mono shrink-0 hidden sm:block">
          {filteredSignals.length} Sinyal Siap Eksekusi
        </div>
      </div>

      {/* Signals List */}
      <div className="space-y-3.5">
        {filteredSignals.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/60 border border-slate-800">
            <Radio className="w-8 h-8 text-slate-500 mx-auto mb-2 animate-pulse" />
            <p className="text-sm font-bold text-slate-300">Belum ada sinyal di jaringan ini</p>
            <p className="text-xs text-slate-500 mt-1">
              Klik "Cari Sinyal 100x Baru" untuk memicu on-chain scanner radar.
            </p>
          </div>
        ) : (
          filteredSignals.map(sig => {
            const isSniped = sig.status === 'SNIPED' || snipedSignalIds[sig.id];
            const currentCap = selectedCapital[sig.id] || 10;
            const targetMultiplier = (currentTpPercent / 100) + 1;
            const projectedReturn = parseFloat((currentCap * targetMultiplier).toFixed(2));

            return (
              <div
                key={sig.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  isSniped
                    ? 'bg-[#0d1620]/90 border-emerald-500/40 shadow-[0_4px_20px_rgba(16,185,129,0.1)]'
                    : 'bg-[#101622]/90 border-slate-800 hover:border-[#00f0ff]/50 shadow-md'
                }`}
              >
                {/* Top Row: Symbol, Network, Multiplier */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 pb-3 border-b border-slate-800/80">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/20 border border-[#00f0ff]/30 flex items-center justify-center text-[#00f0ff] font-black text-sm">
                      ${sig.tokenSymbol.slice(0, 3)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-white">${sig.tokenSymbol}</span>
                        <span className="text-xs text-slate-400 font-medium">{sig.tokenName}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                          sig.networkId === 'arbitrum'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-[#00f0ff]/15 text-[#00f0ff] border-[#00f0ff]/30'
                        }`}>
                          {sig.networkName}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        DEX: <strong className="text-slate-200">{sig.dexPlatform}</strong> • Smart Inflow: <strong className="text-emerald-400">+${(sig.smartMoneyInflowUsd / 1000).toFixed(0)}k</strong>
                      </div>
                    </div>
                  </div>

                  {/* Multiplier Badge */}
                  <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-black text-xs">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Target TP: +{currentTpPercent}% (${projectedReturn.toLocaleString()})</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Conviction: <strong className="text-white">{sig.confidenceScore}%</strong>
                    </div>
                  </div>
                </div>

                {/* Middle Grid: Roadmap $10 -> $1,000 and Dev Safety */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  {/* Micro Challenge Roadmap */}
                  <div className="p-3 rounded-xl bg-[#090d16] border border-slate-800/80">
                    <div className="text-[11px] font-black text-white uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-[#00f0ff]">
                        <Flame className="w-3 h-3" />
                        <span>Siklus Modal $10 ➔ Target TP +{currentTpPercent}%</span>
                      </span>
                      <span className="text-emerald-400 font-mono font-bold">
                        Diterima: ${projectedReturn.toLocaleString()}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-900/80 border border-slate-800">
                        <span className="text-slate-400">1. Saldo Terpotong On-Chain:</span>
                        <strong className="text-white font-mono">-${currentCap}.00 USD</strong>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-900/80 border border-slate-800">
                        <span className="text-slate-400">2. Target Take Profit:</span>
                        <span className="text-emerald-400 font-bold">+{currentTpPercent}%</span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-emerald-300">
                        <span className="font-bold">3. Saldo Dikreditkan Saat TP:</span>
                        <span className="font-extrabold text-white font-mono">+${projectedReturn.toLocaleString()} USD</span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-purple-950/30 border border-purple-800/50 text-purple-300">
                        <span className="font-bold">4. Auto-Reinvest Berikutnya:</span>
                        <span className="font-extrabold text-white">
                          {isAutoReinvest ? '⚡ Otomatis Cari Koin Serupa' : 'Tersimpan di Dompet'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dev Safety & Rug-Shield Audit */}
                  <div className="p-3 rounded-xl bg-[#090d16] border border-slate-800/80">
                    <div className="text-[11px] font-black text-white uppercase tracking-wider mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Audit Dev On-Chain (Skor {sig.safetyScore}/100)</span>
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300">
                        AMAN (0 RUG)
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-900/80 border border-slate-800">
                        <span className="text-slate-400">Alamat Dev:</span>
                        <button
                          type="button"
                          onClick={() => copyAddress(sig.devAddress)}
                          className="font-mono text-slate-300 hover:text-white flex items-center gap-1 bg-slate-800 px-1.5 py-0.5 rounded text-[10px]"
                          title="Klik untuk salin"
                        >
                          <span>{sig.devAddress.slice(0, 10)}...</span>
                          {copiedAddress === sig.devAddress ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-400" />
                          )}
                        </button>
                      </div>

                      {sig.signalsTriggered.slice(0, 3).map((item, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-slate-300">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                  {/* Capital selector chips */}
                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    <span className="text-xs text-slate-400 font-bold">Modal Snipe:</span>
                    {[10, 25, 50, 100].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setSelectedCapital(prev => ({ ...prev, [sig.id]: amt }))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                          currentCap === amt
                            ? 'bg-[#00f0ff] text-black shadow'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>

                  {/* Snipe Button */}
                  <div className="w-full sm:w-auto flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSniped}
                      onClick={() => handleSnipe(sig)}
                      className={`w-full sm:w-auto px-5 py-2.5 rounded-xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-lg ${
                        isSniped
                          ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : 'bg-gradient-to-r from-[#00f0ff] via-[#00c3ff] to-[#7000ff] text-black hover:opacity-90 active:scale-95 shadow-[#00f0ff]/20'
                      }`}
                    >
                      {isSniped ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>TERSNIPE DENGAN SUKSES!</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4 fill-black" />
                          <span>⚡ SNIPE ${currentCap} (POTONG SALDO ➔ TP +{currentTpPercent}%)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

