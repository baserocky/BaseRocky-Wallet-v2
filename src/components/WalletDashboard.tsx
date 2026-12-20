import React, { useState, useEffect, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId, Token } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { NativeBridge } from '../services/nativeBridge';
import { formatAddress, deriveSolanaAddress } from '../services/crypto';
import {
  SlidersHorizontal,
  Copy,
  Check,
  ChevronDown,
  RefreshCw,
  ChevronRight,
  Zap,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowUpDown,
  Server,
  ShieldCheck,
  Plus,
  PiggyBank,
  Landmark
} from 'lucide-react';
import { SolanaNodeModal } from './SolanaNodeModal';
import { getActiveSolanaNode, getAllSolanaNodes } from '../services/solana';
import { deriveTronAddress } from '../services/crypto';
import { LivePriceFlash } from './LivePriceFlash';
import { calculateSecurityHealthScore, getAiGuardianUserPolicy } from '../services/aiGuardianService';

interface WalletDashboardProps {
  onOpenSend: (token?: Token) => void;
  onOpenReceive: () => void;
  onOpenSwap: (token?: Token) => void;
  onOpenBuy?: () => void;
  onOpenDeposit: () => void;
  onOpenAddToken: () => void;
  onOpenSigner: () => void;
  onOpenHistory?: () => void;
  onOpenAccountModal?: () => void;
  onSelectTokenDetail?: (token: Token) => void;
  onOpenP2P?: () => void;
  onOpenAiGuardian?: () => void;
  onOpenDepositIdr?: () => void;
  onOpenEarn?: () => void;
  onOpenLoan?: () => void;
}

export const WalletDashboard: React.FC<WalletDashboardProps> = ({
  onOpenSend,
  onOpenReceive,
  onOpenSwap,
  onOpenBuy,
  onOpenDeposit,
  onOpenAddToken,
  onOpenSigner,
  onOpenHistory,
  onOpenAccountModal,
  onSelectTokenDetail,
  onOpenP2P,
  onOpenAiGuardian,
  onOpenDepositIdr,
  onOpenEarn,
  onOpenLoan
}) => {
  const {
    activeAccount,
    activeAccountId,
    tokens,
    livePrices,
    totalPortfolioUsd,
    formatCurrency,
    convertCurrency,
    currencySymbol,
    refreshBalances,
    getAccountBalances,
    qrisConfig,
    t,
    settings,
    language
  } = useWallet();
  const isId = language === 'id' || settings?.language === 'id';
  const [copied, setCopied] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [idrTick, setIdrTick] = useState(0);

  useEffect(() => {
    const onBalUpdate = () => setIdrTick(v => v + 1);
    window.addEventListener('baserocky_balances_updated', onBalUpdate);
    window.addEventListener('storage', onBalUpdate);
    return () => {
      window.removeEventListener('baserocky_balances_updated', onBalUpdate);
      window.removeEventListener('storage', onBalUpdate);
    };
  }, []);

  const idrRate = Number(qrisConfig?.exchangeRateIdrPerUsd) > 0 ? Number(qrisConfig.exchangeRateIdrPerUsd) : 16350;

  const idrWalletBalance = useMemo(() => {
    const addr = activeAccount?.address || activeAccountId || '';
    if (!addr) return 0;
    const candidates: NetworkId[] = Array.from(
      new Set<NetworkId>([
        'base-mainnet',
        ...(settings.activeNetworkId !== 'all' ? [settings.activeNetworkId] : []),
        'ethereum',
        'bsc',
        'solana',
        'tron'
      ])
    );
    let best = 0;
    candidates.forEach(netId => {
      const map = getAccountBalances(addr, netId);
      const raw = map['IDR'] ?? map['idr'];
      const parsed = parseFloat(String(raw || '0').replace(/,/g, ''));
      if (Number.isFinite(parsed) && parsed > best) best = parsed;
    });
    const tokMatch = (tokens || []).find(tok => tok?.symbol?.toUpperCase() === 'IDR');
    if (tokMatch) {
      const parsedTok = parseFloat(String(tokMatch.balance || '0').replace(/,/g, ''));
      if (Number.isFinite(parsedTok) && parsedTok > best) best = parsedTok;
    }
    return best;
  }, [activeAccount?.address, activeAccountId, settings.activeNetworkId, getAccountBalances, tokens, idrTick]);

  const idrBalanceUsd = idrRate > 0 ? idrWalletBalance / idrRate : 0;

  const displayTotalFormatted = formatCurrency(totalPortfolioUsd || 0);

  const [showSolanaNodeModal, setShowSolanaNodeModal] = useState(false);
  const isSolana = settings.activeNetworkId === 'solana';
  const isTron = settings.activeNetworkId === 'tron';
  const activeAddress = activeAccount?.address
    ? (isSolana
        ? deriveSolanaAddress(activeAccount.address)
        : isTron
        ? deriveTronAddress(activeAccount.address)
        : activeAccount.address)
    : '';

  const activeSolanaUrl = getActiveSolanaNode();
  const allNodes = getAllSolanaNodes();
  const matchedNode = allNodes.find(n => n.url === activeSolanaUrl);
  const activeNodeName = matchedNode?.name || 'Solana Labs Official Beta';

  const handleCopyAddress = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeAddress) {
      NativeBridge.copyToClipboard(activeAddress);
      setCopied(true);
      NativeBridge.hapticFeedback('light');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRefresh = async () => {
    NativeBridge.hapticFeedback('light');
    setIsRefreshing(true);
    try {
      await Promise.race([
        refreshBalances(true),
        new Promise(resolve => setTimeout(resolve, 3500))
      ]);
    } catch {
      // Ignored: sync error handled internally
    } finally {
      setTimeout(() => setIsRefreshing(false), 300);
    }
  };

  return (
    <div className="space-y-4 select-none animate-fade-in max-w-md mx-auto pb-12">
      {/* 1. Account Selector Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenAccountModal}
            className="flex items-center gap-1.5 text-sm font-bold text-slate-200 hover:text-white transition-colors group"
          >
            <span>{activeAccount?.name || (isId ? 'Dompet Utama' : 'Main Wallet')}</span>
            <span className="text-xs text-slate-400 font-mono">
              ({activeAddress ? formatAddress(activeAddress, 4, 4) : 'c0f4'})
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white" />
          </button>

          <button
            onClick={handleCopyAddress}
            title={isId ? 'Salin alamat dompet' : 'Copy wallet address'}
            className="p-1 text-slate-400 hover:text-white transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#00f0ff]" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[10px] font-bold text-[#00f0ff]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] animate-ping" />
            <span>LIVE</span>
          </div>

          <button
            onClick={handleRefresh}
            title={isId ? 'Segarkan saldo dan harga live' : 'Refresh balance and live prices'}
            className="p-1.5 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-[#161c24]"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#00f0ff]' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. Primary Wallet Balance Card (IDR & USD Clean Display) */}
      <div className="bg-gradient-to-br from-[#161c24] via-[#141a23] to-[#0f141c] border border-[#212835] hover:border-[#00f0ff]/30 transition-colors rounded-3xl p-4.5 space-y-3 shadow-xl relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-[#00f0ff] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20">
              {isId ? 'Total Saldo Dompet' : 'Total Portfolio Balance'}
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              {settings.activeNetworkId === 'all' ? 'Multi-Chain' : settings.activeNetworkId.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-semibold font-mono bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            <span>+2.15%</span>
            <span className="text-slate-500">• 24h</span>
          </div>
        </div>

        {/* Primary Clean Balance */}
        <div className="space-y-1">
          <div className="flex items-baseline gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-[#00f0ff] font-mono px-2 py-0.5 rounded-lg bg-[#00f0ff]/10 border border-[#00f0ff]/25 shrink-0">
              {currencySymbol}
            </span>
            <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono truncate">
              {Math.round(convertCurrency(totalPortfolioUsd || 0)).toLocaleString(settings.currency === 'IDR' ? 'id-ID' : 'en-US')}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-slate-400 pt-0.5">
            <span className="font-medium">≈ ${(totalPortfolioUsd || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">{tokens?.length || 0} {t('tokens')}</span>
          </div>
        </div>
      </div>

      {/* 2b. Solana Real Node Status Bar */}
      {isSolana && (
        <div
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            setShowSolanaNodeModal(true);
          }}
          className="p-3 bg-[#14F195]/10 border border-[#14F195]/30 hover:border-[#14F195]/60 rounded-2xl flex items-center justify-between transition-all cursor-pointer group shadow-sm active:scale-[0.99]"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-xl bg-[#14F195]/20 text-[#14F195] flex items-center justify-center shrink-0">
              <Server className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 pr-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-white group-hover:text-[#14F195] transition-colors">
                  {isId ? 'Node Solana Terbagus' : 'Top Solana Node'}
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-[#14F195]/20 text-[#14F195] border border-[#14F195]/30">
                  {isId ? '100% On-Chain Asli' : '100% Native On-Chain'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                {activeNodeName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-bold text-[#14F195] shrink-0 pl-2">
            <span>{isId ? 'Kelola' : 'Manage'}</span>
            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      )}

      {/* 3. Top Action Buttons: Deposit, Send, Swap, P2P */}
      <div className="grid grid-cols-4 gap-2">
        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenDeposit();
          }}
          className="p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all group active:scale-95 shadow-sm"
        >
          <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
            <ArrowDownLeft className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-bold text-slate-200 group-hover:text-white">{t('deposit')}</span>
        </button>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenSend();
          }}
          className="p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all group active:scale-95 shadow-sm"
        >
          <div className="w-8 h-8 rounded-full bg-[#00f0ff]/15 border border-[#00f0ff]/30 flex items-center justify-center text-[#00f0ff] group-hover:scale-105 transition-transform">
            <ArrowUpRight className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-bold text-slate-200 group-hover:text-white">{t('send')}</span>
        </button>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenSwap();
          }}
          className="p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all group active:scale-95 shadow-sm"
        >
          <div className="w-8 h-8 rounded-full bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 group-hover:scale-105 transition-transform">
            <Zap className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-bold text-slate-200 group-hover:text-white">{t('swap')}</span>
        </button>

        <button
          onClick={() => {
            NativeBridge.hapticFeedback('medium');
            onOpenP2P?.();
          }}
          className="p-2.5 bg-[#161c24] hover:bg-[#1c2430] border border-[#212835] rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all group active:scale-95 shadow-sm"
        >
          <div className="w-8 h-8 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-105 transition-transform">
            <ArrowUpDown className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-bold text-slate-200 group-hover:text-white">{isId ? 'Rekber' : 'P2P'}</span>
        </button>
      </div>

      {/* 3b. AI Security Guardian Status Strip */}
      {(() => {
        const gPolicy = getAiGuardianUserPolicy(activeAccount?.address);
        const gScore = calculateSecurityHealthScore(gPolicy, 0);
        return (
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              if (onOpenAiGuardian) onOpenAiGuardian();
              else window.dispatchEvent(new CustomEvent('open_ai_guardian'));
            }}
            className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 transition-all active:scale-[0.99] text-left ${
              gPolicy.panicLock
                ? 'bg-rose-950/35 border-rose-500/45 hover:border-rose-400'
                : 'bg-[#121924] border-[#212c3d] hover:border-[#00f0ff]/45'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  gPolicy.panicLock
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-[#00f0ff]/12 text-[#00f0ff]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-white truncate">AI Security Guardian</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                      gPolicy.panicLock
                        ? 'bg-rose-500/25 text-rose-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {gPolicy.panicLock ? 'LOCKED' : `${gScore}%`}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 truncate">
                  {gPolicy.panicLock
                    ? isId ? 'Panic Lock aktif • Transaksi keluar diblokir' : 'Panic Lock active • Outgoing blocked'
                    : isId ? 'Anti-Drainer • Audit AI • Revoke & Bonus BROCK' : 'Anti-Drainer • AI Audit • Revoke & BROCK Rewards'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        );
      })()}

      {/* 3c. Dedicated Global Fiat Balance Card: Saldo Rupiah (IDR) */}
      <div className="bg-gradient-to-br from-[#191521] via-[#141a24] to-[#10151e] border border-rose-500/25 rounded-2xl p-3.5 space-y-2.5 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <CryptoIcon symbol="IDR" size={34} chainBadge="FIAT" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold text-white truncate">
                  {isId ? 'Saldo Rupiah (IDR)' : 'Rupiah Balance (IDR)'}
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 block truncate">
                1 USD ≈ Rp {Math.round(idrRate).toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-sm font-black text-white font-mono">
              Rp {Math.round(idrWalletBalance).toLocaleString('id-ID')}
            </div>
            <div className="text-[10px] font-mono text-emerald-400">
              ≈ ${idrBalanceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-white/5">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              if (onOpenDepositIdr) onOpenDepositIdr();
              else if (onOpenBuy) onOpenBuy();
              else onOpenDeposit();
            }}
            className="py-1.5 px-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-3 h-3 shrink-0" />
            <span className="truncate">{isId ? 'Isi IDR' : 'Top Up'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenP2P?.();
            }}
            className="py-1.5 px-1.5 rounded-xl bg-[#182130] hover:bg-[#202c40] border border-[#253247] text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
          >
            <ArrowUpDown className="w-3 h-3 text-[#00f0ff] shrink-0" />
            <span className="truncate">P2P</span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              if (onOpenEarn) onOpenEarn();
              else window.dispatchEvent(new CustomEvent('open_earn_modal'));
            }}
            className="py-1.5 px-1.5 rounded-xl bg-[#182130] hover:bg-[#202c40] border border-[#253247] text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
          >
            <PiggyBank className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="truncate">Earn</span>
          </button>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              if (onOpenLoan) onOpenLoan();
              else window.dispatchEvent(new CustomEvent('open_loan_modal'));
            }}
            className="py-1.5 px-1.5 rounded-xl bg-[#182130] hover:bg-[#202c40] border border-[#253247] text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
          >
            <Landmark className="w-3 h-3 text-amber-300 shrink-0" />
            <span className="truncate">{isId ? 'Pinjam' : 'Loan'}</span>
          </button>
        </div>
      </div>

      {/* 3. Section: Tokens Total & Filter */}
      <div className="pt-1">
        <div className="flex items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-400">{t('tokens')}</span>
            <span className="text-base font-extrabold text-white font-mono transition-all duration-300">
              {displayTotalFormatted}
            </span>
          </div>

          <button
            onClick={onOpenAddToken}
            title={isId ? 'Kelola dan tambah token' : 'Filter and add tokens'}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#161c24] transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Tokens List Content with Live Prices and On-Chain Balances */}
        <div className="space-y-1">
          {(tokens || []).map((token, idx) => {
            const liveP = livePrices[token.symbol] || {
              priceUsd: token.priceUsd || 1.0,
              change24h: token.change24h || 0.0,
              direction: 'neutral'
            };
            const isPositive = liveP.change24h >= 0;
            const netKey = token.networkId || settings.activeNetworkId;
            const chainBadge = netKey === 'solana'
              ? 'SOL'
              : netKey === 'tron'
              ? 'TRC20'
              : netKey === 'bsc'
              ? 'BSC'
              : netKey === 'polygon'
              ? 'POL'
              : netKey === 'base-mainnet'
              ? 'BASE'
              : netKey === 'morph'
              ? 'MORPH'
              : netKey === 'avalanche'
              ? 'AVAX'
              : netKey === 'arbitrum'
              ? 'ARB'
              : netKey === 'optimism'
              ? 'OP'
              : netKey === 'robinhood-chain' || netKey === 'robinhood'
              ? 'RH'
              : netKey === 'linea'
              ? 'LINEA'
              : netKey === 'scroll'
              ? 'SCROLL'
              : netKey === 'fantom'
              ? 'FTM'
              : netKey === 'base-sepolia'
              ? 'SEPOLIA'
              : netKey === 'ethereum'
              ? 'ETH'
              : undefined;

            const balNum = parseFloat(token.balance || '0');
            const tokenUsd = balNum * liveP.priceUsd;

            return (
              <div
                key={`${token.networkId || 'net'}_${token.address}_${idx}`}
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  if (onSelectTokenDetail) {
                    onSelectTokenDetail(token);
                  } else {
                    onOpenSend(token);
                  }
                }}
                className="py-3 px-2 flex items-center justify-between cursor-pointer hover:bg-[#161c24] rounded-2xl transition-all group"
              >
                {/* Left: Vector Logo + Symbol & Live Real-time Price */}
                <div className="flex items-center gap-3">
                  <CryptoIcon
                    symbol={token.symbol}
                    logoUrl={token.logoUrl}
                    address={token.address}
                    networkId={netKey !== 'all' ? netKey : undefined}
                    size={38}
                    chainBadge={chainBadge}
                  />

                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-extrabold text-white group-hover:text-[#00f0ff] transition-colors">
                        {token.symbol}
                      </span>
                      {settings.activeNetworkId === 'all' && token.networkId && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 bg-[#1c2432] text-slate-400 border border-[#2d3848] rounded uppercase">
                          {token.networkId.replace('-mainnet', '')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-1.5 font-mono">
                      <LivePriceFlash
                        price={liveP.priceUsd}
                        resetKey={`${token.networkId || 'net'}_${token.symbol}`}
                        className="text-slate-300"
                      >
                        {formatCurrency(liveP.priceUsd)}
                      </LivePriceFlash>
                      <span
                        className={`font-semibold text-[11px] ${
                          isPositive ? 'text-[#00d182]' : 'text-[#ff3b69]'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {liveP.change24h}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Balance & Converted Value in IDR */}
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-white font-mono">
                    {token.balance || '0.00'}
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono flex items-center justify-end gap-1">
                    <span className="text-[#00f0ff] font-semibold text-[10px]">{currencySymbol}</span>
                    <span>{Math.round(convertCurrency(tokenUsd)).toLocaleString(settings.currency === 'IDR' ? 'id-ID' : 'en-US')}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 4. Banner: Enjoy 6.09% APY */}
        <div
          onClick={() => {
            NativeBridge.hapticFeedback('light');
            onOpenSwap();
          }}
          className="mt-3 p-3.5 bg-gradient-to-r from-[#09262c] to-[#161c24] border border-[#00f0ff]/20 hover:border-[#00f0ff]/40 rounded-2xl flex items-center justify-between cursor-pointer transition-all group"
        >
          <span className="text-xs font-bold text-[#00f0ff] group-hover:underline">
            {isId ? 'Nikmati 6.09% APY' : 'Enjoy 6.09% APY'}
          </span>
          <ChevronRight className="w-4 h-4 text-[#00f0ff]" />
        </div>
      </div>

      <SolanaNodeModal
        isOpen={showSolanaNodeModal}
        onClose={() => setShowSolanaNodeModal(false)}
      />
    </div>
  );
};
