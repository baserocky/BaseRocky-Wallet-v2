import React, { useEffect, useMemo, useState } from 'react';
import { useWallet } from '../context/WalletContext';
import {
  LoanBorrowSymbol,
  LoanCollateralSymbol,
  LoanPositionRecord,
  LoanTermDays
} from '../types';
import {
  LOAN_BORROW_ASSETS,
  LOAN_COLLATERAL_ASSETS,
  LOAN_TERM_OPTIONS,
  calculateLiveLoanMetrics,
  formatLoanAmount,
  getLoanLookupAddresses
} from '../services/loanService';
import { deriveSolanaAddress } from '../services/crypto';
import { NativeBridge } from '../services/nativeBridge';
import { CryptoIcon } from './CryptoIcon';
import {
  X,
  Landmark,
  ShieldCheck,
  AlertTriangle,
  Plus,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Wallet,
  ArrowRight,
  Lock
} from 'lucide-react';

interface LoanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDeposit?: () => void;
}

const renderAssetIcon = (sym: string) => {
  if (sym === 'IDR') {
    return (
      <div className="w-6 h-6 rounded-full bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-[10px] font-black text-rose-300 shrink-0">
        Rp
      </div>
    );
  }
  return <CryptoIcon symbol={sym} size="sm" />;
};

export const LoanModal: React.FC<LoanModalProps> = ({ isOpen, onClose, onOpenDeposit }) => {
  const {
    activeAccount,
    activeAddress,
    loanConfig,
    loanPositions,
    loanSyncStatus,
    fetchServerLoanData,
    getLoanAssetPriceUsd,
    getLoanAvailableBalance,
    borrowCryptoLoan,
    repayCryptoLoan,
    addLoanCollateral,
    qrisConfig,
    formatCurrency,
    language,
    settings
  } = useWallet();
  const isId = (language || settings?.language) === 'id';

  const [viewTab, setViewTab] = useState<'borrow' | 'positions'>('borrow');
  const [collateralSymbol, setCollateralSymbol] = useState<LoanCollateralSymbol>('BTC');
  const [borrowSymbol, setBorrowSymbol] = useState<LoanBorrowSymbol>('USDT');
  const [collateralAmountInput, setCollateralAmountInput] = useState<string>('');
  const [ltvPercent, setLtvPercent] = useState<number>(50);
  const [termDays, setTermDays] = useState<LoanTermDays>(30);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [copiedWallet, setCopiedWallet] = useState<string | null>(null);

  // Per-card drawer state for Repay or Add Collateral
  const [activeActionCard, setActiveActionCard] = useState<{
    id: string;
    mode: 'repay' | 'collateral';
    amountInput: string;
  } | null>(null);
  const [isProcessingCard, setIsProcessingCard] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    const baseAddr = (activeAccount?.address || activeAddress || '').trim();
    fetchServerLoanData(false, baseAddr).catch(() => {});
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    const pollTimer = setInterval(() => {
      fetchServerLoanData(false, baseAddr).catch(() => {});
    }, 6000);
    return () => {
      clearInterval(timer);
      clearInterval(pollTimer);
    };
  }, [isOpen, activeAddress, activeAccount?.address, fetchServerLoanData]);

  const userPositions = useMemo(() => {
    const lookupLower = new Set(
      getLoanLookupAddresses(activeAccount?.address, [activeAddress]).map(a => a.toLowerCase())
    );
    if (lookupLower.size === 0) return [];
    return (loanPositions || []).filter((p) => {
      const pAddr = (p.userAddress || '').trim().toLowerCase();
      return Boolean(pAddr && lookupLower.has(pAddr));
    });
  }, [loanPositions, activeAddress, activeAccount?.address]);

  const activeOrPendingPositions = useMemo(
    () => userPositions.filter((p) => p.status === 'active' || p.status === 'pending_approval'),
    [userPositions]
  );

  const idrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 0 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;

  const colConfig = loanConfig.collateralAssets[collateralSymbol];
  const borConfig = loanConfig.borrowAssets[borrowSymbol];
  const maxAllowedLtv = Math.min(loanConfig.initialMaxLtvPercent || 70, colConfig?.maxLtvPercent || 70);

  useEffect(() => {
    if (ltvPercent > maxAllowedLtv) {
      setLtvPercent(maxAllowedLtv);
    }
  }, [maxAllowedLtv, ltvPercent]);

  const colBalanceInfo = useMemo(
    () => getLoanAvailableBalance(collateralSymbol),
    [collateralSymbol, getLoanAvailableBalance]
  );

  const previewCalculations = useMemo(() => {
    const colAmt = parseFloat(collateralAmountInput) || 0;
    const colPriceUsd = colBalanceInfo.livePriceUsd || 0;
    const colValueUsd = colAmt * colPriceUsd;
    const borrowUsd = colValueUsd * (ltvPercent / 100);
    const borrowAmount = borrowSymbol === 'IDR' ? Math.round(borrowUsd * idrRate) : borrowUsd;
    const liqLtv = loanConfig.liquidationLtvPercent || 85;
    const healthFactor = ltvPercent > 0 ? liqLtv / ltvPercent : 99;
    const liquidationPriceUsd =
      colAmt > 0 && liqLtv > 0 ? borrowUsd / (colAmt * (liqLtv / 100)) : 0;
    const estimatedInterest = borrowAmount * ((borConfig?.aprPercent || 0) / 100) * (termDays / 365);

    return {
      colAmt,
      colPriceUsd,
      colValueUsd,
      borrowUsd,
      borrowAmount,
      healthFactor,
      liquidationPriceUsd,
      estimatedInterest
    };
  }, [
    borConfig?.aprPercent,
    borrowSymbol,
    colBalanceInfo.livePriceUsd,
    collateralAmountInput,
    idrRate,
    loanConfig.liquidationLtvPercent,
    ltvPercent,
    termDays
  ]);

  const summaryStats = useMemo(() => {
    let totalLockedCollateralUsd = 0;
    let totalDebtUsd = 0;
    userPositions.forEach((p) => {
      if (p.status === 'active' || p.status === 'pending_approval') {
        const curPrice = getLoanAssetPriceUsd(p.collateralSymbol);
        const metrics = calculateLiveLoanMetrics(p, curPrice, idrRate, nowTick);
        totalLockedCollateralUsd += metrics.collateralValueUsd;
        totalDebtUsd += metrics.totalDebtUsd;
      }
    });
    return {
      totalLockedCollateralUsd,
      totalDebtUsd,
      avgLtv: totalLockedCollateralUsd > 0 ? (totalDebtUsd / totalLockedCollateralUsd) * 100 : 0
    };
  }, [getLoanAssetPriceUsd, idrRate, nowTick, userPositions]);

  if (!isOpen) return null;

  const targetDevWallet =
    collateralSymbol === 'SOL' ? loanConfig.devCollateralSolanaWallet : loanConfig.devCollateralEvmWallet;

  const handleSetPercentCollateral = (pct: number) => {
    NativeBridge.hapticFeedback('light');
    const raw = colBalanceInfo.totalAvailable * pct;
    const formatted =
      raw <= 0
        ? ''
        : collateralSymbol === 'IDR'
        ? Math.floor(raw).toString()
        : collateralSymbol === 'BROCK' || collateralSymbol === 'USDT' || collateralSymbol === 'USDC'
        ? raw.toFixed(2).replace(/\.?0+$/, '')
        : raw.toFixed(6).replace(/\.?0+$/, '');
    setCollateralAmountInput(formatted);
    setErrorMsg(null);
  };

  const handleSubmitBorrow = async () => {
    setErrorMsg(null);
    const colAmt = parseFloat(collateralAmountInput);
    if (!Number.isFinite(colAmt) || colAmt <= 0) {
      setErrorMsg(
        isId
          ? `Masukkan jumlah jaminan ${collateralSymbol} terlebih dahulu.`
          : `Please enter the ${collateralSymbol} collateral amount first.`
      );
      return;
    }
    setIsSubmitting(true);
    try {
      await borrowCryptoLoan({
        collateralSymbol,
        collateralAmount: colAmt,
        borrowSymbol,
        ltvPercent,
        termDays
      });
      setCollateralAmountInput('');
      setViewTab('positions');
    } catch (err: any) {
      setErrorMsg(err?.message || (isId ? 'Gagal mengajukan pinjaman.' : 'Failed to submit loan request.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopiedWallet(txt);
    setTimeout(() => setCopiedWallet(null), 1800);
  };

  const handleCardActionSubmit = async (pos: LoanPositionRecord) => {
    if (!activeActionCard) return;
    setErrorMsg(null);
    const amt = parseFloat(activeActionCard.amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg(isId ? 'Masukkan nominal yang valid.' : 'Please enter a valid amount.');
      return;
    }
    setIsProcessingCard(true);
    try {
      if (activeActionCard.mode === 'repay') {
        await repayCryptoLoan({ positionId: pos.id, repayAmount: amt });
      } else {
        await addLoanCollateral({ positionId: pos.id, addAmount: amt });
      }
      setActiveActionCard(null);
    } catch (err: any) {
      setErrorMsg(err?.message || (isId ? 'Gagal memproses transaksi.' : 'Failed to process transaction.'));
    } finally {
      setIsProcessingCard(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 animate-fade-in">
      <div className="w-full max-w-lg max-h-[92vh] bg-[#0b0e14] border border-[#1f2937] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-[#1c2330] bg-[#10151f] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500/20 to-cyan-500/20 border border-amber-400/30 flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-white tracking-tight truncate">
                {isId ? 'Pinjaman Kripto (Crypto Loan)' : 'Crypto Loan'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isId
                  ? 'Jaminkan BTC / ETH / BNB / SOL / BROCK / USDT / USDC / IDR'
                  : 'Pledge BTC / ETH / BNB / SOL / BROCK / USDT / USDC / IDR'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={async () => {
                setIsRefreshing(true);
                const baseAddr = (activeAccount?.address || activeAddress || '').trim();
                await fetchServerLoanData(false, baseAddr).catch(() => {});
                setIsRefreshing(false);
              }}
              className="p-2 rounded-xl bg-[#18202c] hover:bg-[#222d3d] text-slate-400 hover:text-white transition-colors"
              title={isId ? 'Refresh Data Pinjaman' : 'Refresh Loan Data'}
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#00f0ff]' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-[#18202c] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip + View Tabs */}
        <div className="px-4 sm:px-5 pt-3 pb-2 bg-[#0d1118] border-b border-[#1b2230] space-y-3 shrink-0">
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-[#131924] border border-[#1f2937] rounded-2xl p-2.5">
              <p className="text-[10px] text-slate-400 font-medium">{isId ? 'Jaminan Terkunci' : 'Locked Collateral'}</p>
              <p className="text-xs sm:text-sm font-black text-white font-mono mt-0.5 truncate">
                {formatCurrency(summaryStats.totalLockedCollateralUsd)}
              </p>
            </div>
            <div className="bg-[#131924] border border-[#1f2937] rounded-2xl p-2.5">
              <p className="text-[10px] text-slate-400 font-medium">{isId ? 'Total Hutang Aktif' : 'Active Debt'}</p>
              <p className="text-xs sm:text-sm font-black text-amber-300 font-mono mt-0.5 truncate">
                {formatCurrency(summaryStats.totalDebtUsd)}
              </p>
            </div>
            <div className="bg-[#131924] border border-[#1f2937] rounded-2xl p-2.5">
              <p className="text-[10px] text-slate-400 font-medium">{isId ? 'Batas Likuidasi' : 'Liquidation Limit'}</p>
              <p className="text-xs sm:text-sm font-black text-cyan-300 font-mono mt-0.5">
                {loanConfig.liquidationLtvPercent}% LTV
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#131924] rounded-2xl border border-[#1e2634]">
            <button
              onClick={() => {
                setViewTab('borrow');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                viewTab === 'borrow'
                  ? 'bg-gradient-to-r from-amber-400 to-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isId ? 'Ajukan Pinjaman' : 'Borrow Funds'}
            </button>
            <button
              onClick={() => {
                setViewTab('positions');
                setErrorMsg(null);
              }}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
                viewTab === 'positions'
                  ? 'bg-gradient-to-r from-amber-400 to-[#00f0ff] text-black shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>{isId ? 'Pinjaman Saya' : 'My Loans'}</span>
              {activeOrPendingPositions.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-black/30">
                  {activeOrPendingPositions.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {!loanConfig.enabled && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                {isId
                  ? 'Layanan Pinjaman / Loan sedang dinonaktifkan sementara oleh Admin.'
                  : 'Crypto Loan service is temporarily disabled by Admin.'}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {viewTab === 'borrow' ? (
            <div className="space-y-4">
              {/* Step 1: Collateral Selection */}
              <div className="bg-[#121721] border border-[#1f2937] rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white">
                    {isId ? '1. Aset Jaminan (Collateral)' : '1. Collateral Asset'}
                  </span>
                  <button
                    onClick={() => {
                      if (onOpenDeposit) {
                        onClose();
                        onOpenDeposit();
                      }
                    }}
                    className="text-[11px] font-bold text-[#00f0ff] hover:underline flex items-center gap-1"
                  >
                    <Wallet className="w-3 h-3" />
                    {isId ? 'Saldo:' : 'Balance:'} {formatLoanAmount(colBalanceInfo.totalAvailable, collateralSymbol)}
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {LOAN_COLLATERAL_ASSETS.map((sym) => {
                    const cfg = loanConfig.collateralAssets[sym];
                    const selected = collateralSymbol === sym;
                    const disabled = cfg && !cfg.enabled;
                    return (
                      <button
                        key={sym}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setCollateralSymbol(sym);
                          setErrorMsg(null);
                        }}
                        className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                          disabled
                            ? 'opacity-40 cursor-not-allowed bg-[#0e131c] border-[#1b2230]'
                            : selected
                            ? 'bg-amber-500/15 border-amber-400 text-white shadow-md shadow-amber-500/10'
                            : 'bg-[#0d1118] border-[#1f2937] text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        {renderAssetIcon(sym)}
                        <span className="text-[10px] font-black">{sym}</span>
                        <span className="text-[9px] text-amber-300/90 font-mono">
                          Max {cfg?.maxLtvPercent || 70}%
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={collateralAmountInput}
                      onChange={(e) => {
                        setCollateralAmountInput(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder={
                        isId
                          ? `Jumlah ${collateralSymbol} (Min ${formatLoanAmount(colConfig?.minCollateral || 0.001, collateralSymbol)})`
                          : `Amount ${collateralSymbol} (Min ${formatLoanAmount(colConfig?.minCollateral || 0.001, collateralSymbol)})`
                      }
                      className="w-full bg-[#090c11] border border-[#232d3f] focus:border-amber-400 rounded-xl pl-3.5 pr-16 py-3 text-sm font-mono font-bold text-white outline-none"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-extrabold text-amber-300">
                      {collateralSymbol}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 font-mono">
                      {isId ? 'Nilai Jaminan:' : 'Collateral Value:'} ≈ {formatCurrency(previewCalculations.colValueUsd)}
                    </span>
                    <div className="flex items-center gap-1">
                      {[0.25, 0.5, 1].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleSetPercentCollateral(pct)}
                          className="px-2 py-1 rounded-lg bg-[#1a2230] hover:bg-[#243044] text-[10px] font-extrabold text-cyan-300 transition-colors"
                        >
                          {pct === 1 ? 'MAX' : `${pct * 100}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Borrow Asset & LTV Slider */}
              <div className="bg-[#121721] border border-[#1f2937] rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white">
                    {isId ? '2. Aset Pinjaman & Rasio LTV' : '2. Borrow Asset & LTV Ratio'}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400 font-bold">
                    APR {borConfig?.aprPercent || 0}% / {isId ? 'thn' : 'yr'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {LOAN_BORROW_ASSETS.map((sym) => {
                    const cfg = loanConfig.borrowAssets[sym];
                    const selected = borrowSymbol === sym;
                    const disabled = cfg && !cfg.enabled;
                    return (
                      <button
                        key={sym}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          NativeBridge.hapticFeedback('light');
                          setBorrowSymbol(sym);
                          setErrorMsg(null);
                        }}
                        className={`p-2.5 rounded-xl border flex items-center gap-2 transition-all ${
                          disabled
                            ? 'opacity-40 cursor-not-allowed bg-[#0e131c] border-[#1b2230]'
                            : selected
                            ? 'bg-cyan-500/15 border-[#00f0ff] text-white shadow-md shadow-cyan-500/10'
                            : 'bg-[#0d1118] border-[#1f2937] text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        {renderAssetIcon(sym)}
                        <div className="text-left min-w-0">
                          <div className="text-xs font-black">{sym}</div>
                          <div className="text-[10px] text-emerald-400 font-mono">
                            {cfg?.aprPercent || 0}% APR
                          </div>
                          <div className="text-[9px] text-slate-400 font-mono truncate">
                            Min {cfg?.minBorrow ? (sym === 'IDR' ? `Rp ${Math.round(cfg.minBorrow).toLocaleString('id-ID')}` : cfg.minBorrow) : 0}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Live Borrow Limit Banner */}
                <div className="px-3 py-2 rounded-xl bg-[#090d14] border border-[#1d2738] flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono">
                  <span className="text-slate-400">
                    {isId ? 'Minimal Pinjam:' : 'Min Borrow:'}{' '}
                    <strong className="text-cyan-300">
                      {formatLoanAmount(borConfig?.minBorrow || 0, borrowSymbol)}
                    </strong>
                  </span>
                  <span className="text-slate-400">
                    {isId ? 'Maksimal:' : 'Max:'}{' '}
                    <strong className="text-slate-200">
                      {formatLoanAmount(borConfig?.maxBorrow || 0, borrowSymbol)}
                    </strong>
                  </span>
                </div>

                {/* LTV Slider */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">{isId ? 'Rasio Pinjaman (LTV)' : 'Loan-to-Value (LTV)'}</span>
                    <span
                      className={`font-mono font-black ${
                        ltvPercent >= maxAllowedLtv - 5
                          ? 'text-amber-300'
                          : 'text-[#00f0ff]'
                      }`}
                    >
                      {ltvPercent}% / Max {maxAllowedLtv}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={Math.max(15, maxAllowedLtv)}
                    step={1}
                    value={Math.min(Math.max(15, maxAllowedLtv), Math.max(15, ltvPercent))}
                    onChange={(e) => setLtvPercent(Number(e.target.value))}
                    className="w-full accent-[#00f0ff] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500">
                    <span>{isId ? '15% (Sangat Aman)' : '15% (Very Safe)'}</span>
                    <span>
                      {maxAllowedLtv > 100
                        ? `${Math.round((15 + maxAllowedLtv) / 2)}%`
                        : (isId ? '50% (Standar)' : '50% (Standard)')}
                    </span>
                    <span>{isId ? `${maxAllowedLtv}% (Maksimal)` : `${maxAllowedLtv}% (Max)`}</span>
                  </div>
                </div>

                {/* Tenor Selection */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-xs text-slate-400">
                    {isId ? 'Tenor Pinjaman (Bebas dilunasi kapan saja)' : 'Loan Term (Repay anytime with no penalty)'}
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {LOAN_TERM_OPTIONS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setTermDays(days)}
                        className={`py-2 rounded-xl text-xs font-extrabold border transition-all ${
                          termDays === days
                            ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-[#00f0ff]'
                            : 'bg-[#0d1118] border-[#1f2937] text-slate-400 hover:text-white'
                        }`}
                      >
                        {days} {isId ? 'Hari' : 'Days'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Preview Box */}
              <div className="bg-gradient-to-br from-[#131c29] to-[#0f1520] border border-cyan-500/25 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-semibold">
                    {isId ? 'Nominal Pinjaman Diterima' : 'Loan Amount Received'}
                  </span>
                  <span className="text-lg font-black text-emerald-400 font-mono">
                    {formatLoanAmount(previewCalculations.borrowAmount, borrowSymbol)}
                  </span>
                </div>

                {previewCalculations.colAmt > 0 && borConfig?.minBorrow > 0 && previewCalculations.borrowAmount < borConfig.minBorrow && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10.5px] text-amber-300">
                    {isId
                      ? `Di bawah minimal pinjaman ${borrowSymbol} (${formatLoanAmount(borConfig.minBorrow, borrowSymbol)}). Naikkan jumlah jaminan atau rasio LTV.`
                      : `Below minimum ${borrowSymbol} loan (${formatLoanAmount(borConfig.minBorrow, borrowSymbol)}). Increase collateral or LTV.`}
                  </div>
                )}
                {previewCalculations.colAmt > 0 && borConfig?.maxBorrow > 0 && previewCalculations.borrowAmount > borConfig.maxBorrow && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10.5px] text-rose-300">
                    {isId
                      ? `Melebihi batas maksimal pinjaman ${borrowSymbol} (${formatLoanAmount(borConfig.maxBorrow, borrowSymbol)}).`
                      : `Exceeds maximum ${borrowSymbol} loan (${formatLoanAmount(borConfig.maxBorrow, borrowSymbol)}).`}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-white/5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Health Factor</span>
                    <span
                      className={`font-mono font-bold ${
                        previewCalculations.healthFactor >= 1.5
                          ? 'text-emerald-400'
                          : previewCalculations.healthFactor >= 1.2
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {previewCalculations.healthFactor.toFixed(2)}x
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{isId ? 'Harga Likuidasi' : 'Liquidation Price'}</span>
                    <span className="font-mono font-bold text-rose-300">
                      ${previewCalculations.liquidationPriceUsd.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">
                      {isId ? `Estimasi Bunga (${termDays}H)` : `Est. Interest (${termDays}D)`}
                    </span>
                    <span className="font-mono font-bold text-amber-300">
                      {formatLoanAmount(previewCalculations.estimatedInterest, borrowSymbol)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{isId ? 'Proses Pencairan' : 'Disbursement'}</span>
                    <span className="font-bold text-cyan-300">
                      {loanConfig.autoApproveInstantLoan
                        ? isId ? 'Cair Instan' : 'Instant'
                        : isId ? 'Review Admin' : 'Admin Review'}
                    </span>
                  </div>
                </div>

                {/* Dev Escrow Info */}
                <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1 truncate">
                    <Lock className="w-3 h-3 text-amber-300 shrink-0" />
                    Vault Escrow: {targetDevWallet.slice(0, 8)}...{targetDevWallet.slice(-6)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(targetDevWallet)}
                    className="text-cyan-300 hover:text-white flex items-center gap-1 shrink-0"
                  >
                    {copiedWallet === targetDevWallet ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedWallet === targetDevWallet ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={isSubmitting || !loanConfig.enabled}
                onClick={handleSubmitBorrow}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-cyan-300 to-[#00f0ff] hover:brightness-110 active:scale-[0.99] disabled:opacity-50 text-black font-black text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isId ? 'Mengunci Jaminan & Memproses...' : 'Locking Collateral & Processing...'}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {isId
                        ? `Kunci ${collateralSymbol} & Pinjam ${formatLoanAmount(previewCalculations.borrowAmount, borrowSymbol)}`
                        : `Lock ${collateralSymbol} & Borrow ${formatLoanAmount(previewCalculations.borrowAmount, borrowSymbol)}`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {loanSyncStatus?.warning && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                  <span className="leading-snug">{loanSyncStatus.warning}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      setIsRefreshing(true);
                      await fetchServerLoanData(false, (activeAccount?.address || activeAddress || '').trim()).catch(() => {});
                      setIsRefreshing(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-bold shrink-0"
                  >
                    {isId ? 'Coba Lagi' : 'Retry'}
                  </button>
                </div>
              )}
              {userPositions.length === 0 ? (
                <div className="py-12 text-center space-y-3 bg-[#11161f] rounded-2xl border border-[#1d2534]">
                  <Landmark className="w-10 h-10 text-slate-600 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-300">{isId ? 'Belum Ada Pinjaman' : 'No Active Loans'}</p>
                    <p className="text-xs text-slate-500">
                      {isId
                        ? 'Jaminkan aset kripto Anda untuk mendapatkan dana USDT, USDC, atau IDR secara instan.'
                        : 'Use your crypto assets as collateral to borrow USDT, USDC, or IDR instantly.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewTab('borrow')}
                    className="px-4 py-2 rounded-xl bg-[#00f0ff] text-black text-xs font-black"
                  >
                    {isId ? 'Ajukan Pinjaman Sekarang' : 'Apply for a Loan Now'}
                  </button>
                </div>
              ) : (
                userPositions.map((pos) => {
                  const curColPrice = getLoanAssetPriceUsd(pos.collateralSymbol);
                  const metrics = calculateLiveLoanMetrics(pos, curColPrice, idrRate, nowTick);
                  const isEditingThis = activeActionCard?.id === pos.id;
                  const ltvBarWidth = Math.min(100, Math.max(4, metrics.currentLtvPercent));

                  return (
                    <div
                      key={pos.id}
                      className="bg-[#121721] border border-[#1f2937] rounded-2xl p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderAssetIcon(pos.collateralSymbol)}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black text-white">
                                {isId ? 'Jaminan' : 'Collateral'} {formatLoanAmount(pos.collateralAmount, pos.collateralSymbol)}
                              </span>
                              <span className="text-slate-500">→</span>
                              <span className="text-xs font-black text-[#00f0ff]">
                                {formatLoanAmount(pos.principalAmount, pos.borrowSymbol)}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 font-mono">
                              APR {pos.aprPercent}% · {isId ? `Tenor ${pos.termDays}H` : `${pos.termDays}D Term`} ·{' '}
                              {pos.settlementType === 'onchain' ? 'On-Chain Escrow' : 'Vault Ledger'}
                            </p>
                          </div>
                        </div>

                        {(() => {
                          const isUnsyncedLocal =
                            pos.serverSynced === false ||
                            (loanSyncStatus?.lastSyncedAt > 0 && Array.isArray(loanSyncStatus?.unsyncedIds) && loanSyncStatus.unsyncedIds.includes(pos.id));
                          return (
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase shrink-0 ${
                                isUnsyncedLocal && pos.status === 'pending_approval'
                                  ? 'bg-orange-500/20 text-orange-300 border border-orange-400/40'
                                  : pos.status === 'active'
                                  ? metrics.isMarginCall
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                  : pos.status === 'pending_approval'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                                  : pos.status === 'repaid'
                                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                                  : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                              }`}
                            >
                              {isUnsyncedLocal && pos.status === 'pending_approval'
                                ? isId ? 'Belum Tersinkron' : 'Not Synced'
                                : pos.status === 'active'
                                ? metrics.isMarginCall
                                  ? 'Margin Call'
                                  : isId ? 'Aktif' : 'Active'
                                : pos.status === 'pending_approval'
                                ? isId ? 'Menunggu Admin' : 'Pending Admin'
                                : pos.status === 'repaid'
                                ? isId ? 'Lunas' : 'Repaid'
                                : pos.status === 'liquidated'
                                ? isId ? 'Terlikuidasi' : 'Liquidated'
                                : isId ? 'Ditolak' : 'Rejected'}
                            </span>
                          );
                        })()}
                      </div>

                      {/* LTV Bar */}
                      {(pos.status === 'active' || pos.status === 'pending_approval') && (
                        <div className="space-y-1.5 bg-[#0d1118] border border-[#1b2230] rounded-xl p-2.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">{isId ? 'LTV Saat Ini' : 'Current LTV'}</span>
                            <span
                              className={`font-mono font-black ${
                                metrics.isLiquidatable
                                  ? 'text-rose-400'
                                  : metrics.isMarginCall
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {metrics.currentLtvPercent.toFixed(1)}% ({isId ? 'Likuidasi' : 'Liquidation'} {pos.liquidationLtvPercent}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#1a2230] overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                metrics.isLiquidatable
                                  ? 'bg-rose-500'
                                  : metrics.isMarginCall
                                  ? 'bg-amber-400'
                                  : 'bg-gradient-to-r from-emerald-400 to-[#00f0ff]'
                              }`}
                              style={{ width: `${ltvBarWidth}%` }}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] pt-1 font-mono">
                            <div className="flex justify-between">
                              <span className="text-slate-500">{isId ? 'Sisa Hutang + Bunga:' : 'Total Debt + Interest:'}</span>
                              <span className="text-white font-bold">
                                {formatLoanAmount(metrics.totalDebt, pos.borrowSymbol)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">{isId ? 'Bunga Berjalan:' : 'Accrued Interest:'}</span>
                              <span className="text-amber-300 font-bold">
                                +{formatLoanAmount(metrics.accruedInterest, pos.borrowSymbol)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Health Factor:</span>
                              <span className={metrics.healthFactor >= 1.3 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                {metrics.healthFactor.toFixed(2)}x
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">{isId ? 'Harga Likuidasi:' : 'Liquidation Price:'}</span>
                              <span className="text-rose-300 font-bold">
                                ${metrics.liquidationPriceUsd.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {pos.status === 'pending_approval' && (() => {
                        const isUnsyncedLocal =
                          pos.serverSynced === false ||
                          (loanSyncStatus?.lastSyncedAt > 0 && Array.isArray(loanSyncStatus?.unsyncedIds) && loanSyncStatus.unsyncedIds.includes(pos.id));
                        return isUnsyncedLocal ? (
                          <div className="flex items-center justify-between gap-2 text-[11px] text-orange-200 bg-orange-500/10 border border-orange-400/30 rounded-xl p-2.5">
                            <span>
                              {isId
                                ? 'Data ini belum diterima server Admin. Tekan Kirim Ulang agar tampil di Admin Panel.'
                                : 'This loan has not reached the Admin server yet. Tap Resend so it appears in Admin Panel.'}
                            </span>
                            <button
                              type="button"
                              disabled={isRefreshing}
                              onClick={async () => {
                                setIsRefreshing(true);
                                await fetchServerLoanData(false, (activeAccount?.address || activeAddress || '').trim()).catch(() => {});
                                setIsRefreshing(false);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-orange-400/20 hover:bg-orange-400/30 text-orange-100 font-bold text-[10px] shrink-0"
                            >
                              {isId ? 'Kirim Ulang' : 'Resend'}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-400/25 rounded-xl p-2.5">
                            <Clock className="w-4 h-4 shrink-0" />
                            <span>
                              {isId
                                ? 'Jaminan Anda sudah dikunci aman & terdaftar di server. Dana pinjaman akan dicairkan setelah disetujui Admin.'
                                : 'Your collateral is safely locked & synced with the server. Loan funds will be disbursed upon Admin approval.'}
                            </span>
                          </div>
                        );
                      })()}

                      {pos.status === 'rejected' && (
                        <div className="flex items-center gap-2 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-xl p-2.5">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            {isId
                              ? `Pengajuan pinjaman ditolak Admin.${pos.note ? ` Catatan: ${pos.note}` : ' Jaminan dikembalikan ke saldo Anda.'}`
                              : `Loan request rejected by Admin.${pos.note ? ` Note: ${pos.note}` : ' Collateral refunded to your balance.'}`}
                          </span>
                        </div>
                      )}

                      {pos.status === 'liquidated' && (
                        <div className="flex items-center gap-2 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-xl p-2.5">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            {isId
                              ? `Pinjaman telah dilikuidasi.${pos.note ? ` Catatan: ${pos.note}` : ''}`
                              : `Loan has been liquidated.${pos.note ? ` Note: ${pos.note}` : ''}`}
                          </span>
                        </div>
                      )}

                      {pos.status === 'repaid' && (
                        <div className="flex items-center justify-between text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-xl p-2.5">
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>
                              {isId ? 'Pinjaman Lunas · Jaminan dikembalikan' : 'Loan Repaid · Collateral returned'}
                            </span>
                          </span>
                          <span className="font-mono font-bold">
                            {isId ? 'Total Bayar:' : 'Total Repaid:'} {formatLoanAmount(pos.totalRepaidAmount, pos.borrowSymbol)}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono text-slate-500">
                        <span>ID: {pos.id.slice(-10)}</span>
                        <span>
                          {new Date(pos.createdAt).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      {/* Explorer link if onchain */}
                      {pos.explorerUrl && (
                        <a
                          href={pos.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-[#00f0ff] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {isId ? 'Lihat Bukti Escrow On-Chain' : 'View On-Chain Escrow Proof'}
                        </a>
                      )}

                      {/* Action Buttons for active loan */}
                      {pos.status === 'active' && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setErrorMsg(null);
                                if (isEditingThis && activeActionCard?.mode === 'collateral') {
                                  setActiveActionCard(null);
                                } else {
                                  setActiveActionCard({ id: pos.id, mode: 'collateral', amountInput: '' });
                                }
                              }}
                              className="py-2 px-3 rounded-xl bg-[#182130] hover:bg-[#222f44] border border-[#2a384f] text-xs font-extrabold text-amber-300 flex items-center justify-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{isId ? 'Tambah Jaminan' : 'Add Collateral'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setErrorMsg(null);
                                if (isEditingThis && activeActionCard?.mode === 'repay') {
                                  setActiveActionCard(null);
                                } else {
                                  const suggested =
                                    pos.borrowSymbol === 'IDR'
                                      ? String(Math.ceil(metrics.totalDebt))
                                      : metrics.totalDebt.toFixed(4);
                                  setActiveActionCard({ id: pos.id, mode: 'repay', amountInput: suggested });
                                }
                              }}
                              className="py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-400 to-[#00f0ff] text-black text-xs font-extrabold flex items-center justify-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isId ? 'Bayar / Lunasi' : 'Repay Loan'}</span>
                            </button>
                          </div>

                          {isEditingThis && activeActionCard && (
                            <div className="p-3 rounded-xl bg-[#0c1017] border border-cyan-500/30 space-y-2.5 animate-fade-in">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-white">
                                  {activeActionCard.mode === 'repay'
                                    ? isId ? `Nominal Bayar (${pos.borrowSymbol})` : `Repay Amount (${pos.borrowSymbol})`
                                    : isId ? `Tambah Jaminan (${pos.collateralSymbol})` : `Add Collateral (${pos.collateralSymbol})`}
                                </span>
                                <span className="text-slate-400 font-mono">
                                  {isId ? 'Saldo:' : 'Balance:'}{' '}
                                  {formatLoanAmount(
                                    getLoanAvailableBalance(
                                      activeActionCard.mode === 'repay' ? pos.borrowSymbol : pos.collateralSymbol
                                    ).totalAvailable,
                                    activeActionCard.mode === 'repay' ? pos.borrowSymbol : pos.collateralSymbol
                                  )}
                                </span>
                              </div>

                              <div className="flex gap-2">
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  value={activeActionCard.amountInput}
                                  onChange={(e) =>
                                    setActiveActionCard({ ...activeActionCard, amountInput: e.target.value })
                                  }
                                  className="flex-1 bg-[#141b26] border border-[#283548] rounded-xl px-3 py-2 text-xs font-mono font-bold text-white outline-none focus:border-[#00f0ff]"
                                />
                                {activeActionCard.mode === 'repay' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveActionCard({
                                        ...activeActionCard,
                                        amountInput:
                                          pos.borrowSymbol === 'IDR'
                                            ? String(Math.ceil(metrics.totalDebt))
                                            : metrics.totalDebt.toFixed(6)
                                      })
                                    }
                                    className="px-2.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 text-[10px] font-black"
                                  >
                                    {isId ? 'LUNAS 100%' : 'REPAY 100%'}
                                  </button>
                                )}
                              </div>

                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveActionCard(null)}
                                  className="flex-1 py-2 rounded-xl bg-[#18202c] text-slate-300 text-xs font-bold"
                                >
                                  {isId ? 'Batal' : 'Cancel'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessingCard}
                                  onClick={() => handleCardActionSubmit(pos)}
                                  className="flex-1 py-2 rounded-xl bg-[#00f0ff] text-black text-xs font-black disabled:opacity-50"
                                >
                                  {isProcessingCard
                                    ? isId ? 'Memproses...' : 'Processing...'
                                    : isId ? 'Konfirmasi' : 'Confirm'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              {loanSyncStatus?.lastSyncedAt > 0 && (
                <p className="text-[9.5px] font-mono text-slate-500 text-center pt-1 break-all">
                  {isId ? 'Sinkron terakhir' : 'Last sync'}:{' '}
                  {new Date(loanSyncStatus.lastSyncedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  {loanSyncStatus.backendOrigin ? ` · ${loanSyncStatus.backendOrigin.replace(/^https?:\/\//i, '')}` : ''}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
