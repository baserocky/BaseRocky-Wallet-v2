import React, { useState, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { Token } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { PriceChart } from './PriceChart';
import { AssetVerifiedBadge } from './AssetVerifiedBadge';
import { getAssetVerificationBadgeBySymbol } from '../services/futuresMarketControlService';
import { TokenMetadataCard } from './TokenMetadataCard';
import { TokenLiquidityFeesTab } from './TokenLiquidityFeesTab';
import { getAllFuturesPairs } from '../services/tradingBotService';
import { NativeBridge } from '../services/nativeBridge';
import { formatAddress, deriveSolanaAddress, deriveTronAddress } from '../services/crypto';
import { SUPPORTED_NETWORKS } from '../services/networks';
import {
  X,
  MoreHorizontal,
  ExternalLink,
  Copy,
  QrCode,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  Check,
  Clock,
  Zap,
  TrendingUp,
  LineChart,
  FileCode2,
  History,
  ShieldCheck,
  Coins,
  Droplets
} from 'lucide-react';

interface TokenDetailModalProps {
  token: Token;
  onClose: () => void;
  onOpenDeposit: () => void;
  onOpenTransfer: () => void;
  onOpenTrade: () => void;
}

export const TokenDetailModal: React.FC<TokenDetailModalProps> = ({
  token,
  onClose,
  onOpenDeposit,
  onOpenTransfer,
  onOpenTrade
}) => {
  const {
    activeAccount,
    livePrices,
    formatCurrency,
    transactions,
    activeNetworkId,
    settings,
    t
  } = useWallet();

  const [activeTab, setActiveTab] = useState<'chart' | 'liquidity_fees' | 'metadata' | 'history'>('chart');
  const [copied, setCopied] = useState(false);

  // Identify if token was registered/listed by admin or developer
  const customPair = useMemo(() => {
    const all = getAllFuturesPairs();
    const cleanSym = (token.symbol || '').toUpperCase().trim();
    
    // 1. Direct match with custom futures pairs
    const directCustom = all.find(p => {
      const pBase = (p.baseSymbol || '').toUpperCase().trim();
      const pSym = (p.symbol || '').toUpperCase().trim();
      return p.isCustom && (pBase === cleanSym || pSym === `${cleanSym}/USDT` || pSym === cleanSym);
    });
    if (directCustom) return directCustom;

    // 2. Listed with a designated creator wallet address
    const withCreator = all.find(p => {
      const pBase = (p.baseSymbol || '').toUpperCase().trim();
      return Boolean(p.creatorWalletAddress && pBase === cleanSym);
    });
    if (withCreator) return withCreator;

    // 3. Known admin-registered memecoins/tokens or custom marked tokens
    const isKnownAdminToken = ['SEGO', 'SG', 'BROCK', 'PEPE', 'DV', 'BONK'].includes(cleanSym) ||
      Boolean(token.metadata?.isCustom) ||
      Boolean((token as any).isCustom);

    if (isKnownAdminToken) {
      return all.find(p => {
        const pBase = (p.baseSymbol || '').toUpperCase().trim();
        return pBase === cleanSym || p.symbol.toUpperCase().includes(cleanSym);
      }) || {
        symbol: `${cleanSym}/USDT`,
        baseSymbol: cleanSym,
        name: token.name || `${cleanSym} Perpetual`,
        isCustom: true,
        maxLeverage: 50,
        volume24hUsd: '$1.85M',
        creatorWalletAddress: '',
        creatorFeeSharePercent: 50,
        creatorEarningsUsd: 0,
        priceMovementMode: 'organic'
      };
    }

    return null;
  }, [token.symbol, token.name, token.metadata]);

  const isRegisteredByAdmin = Boolean(
    customPair?.isCustom ||
    customPair?.creatorWalletAddress ||
    token.metadata?.isCustom ||
    (token as any).isCustom ||
    ['SEGO', 'SG', 'BROCK', 'PEPE', 'DV'].includes(token.symbol.toUpperCase()) ||
    Boolean(customPair)
  );

  const livePriceInfo = livePrices[token.symbol] || {
    priceUsd: token.priceUsd || 1.0,
    change24h: token.change24h || 0.0
  };

  const userAddress = activeAccount?.address || '0xd6192B73428905206981248900800bB435';
  const effectiveNetworkId = token.networkId || activeNetworkId;
  const isSolana = effectiveNetworkId === 'solana' || token.symbol === 'SOL';
  const isTron = !isSolana && (effectiveNetworkId === 'tron' || (token.symbol || '').toUpperCase() === 'TRX');
  const effectiveAddress = isSolana
    ? deriveSolanaAddress(userAddress)
    : isTron
    ? deriveTronAddress(userAddress)
    : userAddress;
  const network = SUPPORTED_NETWORKS[effectiveNetworkId] || SUPPORTED_NETWORKS['ethereum'];

  const balanceNum = parseFloat(token.balance || '0');
  const usdVal = balanceNum * livePriceInfo.priceUsd;
  const isPositive = livePriceInfo.change24h >= 0;

  // Filter real transactions for this token & active network
  const tokenTransactions = transactions.filter(tx => {
    return (
      (tx.symbol === token.symbol || tx.amount.includes(token.symbol)) &&
      (!tx.networkId || tx.networkId === effectiveNetworkId)
    );
  }).slice(0, 8);

  const handleCopy = () => {
    NativeBridge.copyToClipboard(effectiveAddress);
    NativeBridge.hapticFeedback('success');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0d1117] flex flex-col justify-between overflow-y-auto select-none animate-fade-in custom-scrollbar">
      <div className="max-w-md mx-auto w-full p-4 sm:p-5 space-y-4 pb-16">
        {/* 1. Top Header: X, Token Logo + Symbol + Network Badge, More */}
        <div className="flex items-center justify-between pt-1">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-9 h-9 rounded-full bg-[#161c24] hover:bg-[#1c2430] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5">
            <CryptoIcon
              symbol={token.symbol}
              logoUrl={token.logoUrl || token.metadata?.logo}
              address={token.address}
              networkId={token.networkId}
              size={28}
              chainBadge={
                token.symbol === 'BNB'
                  ? 'BSC'
                  : (token.symbol || '').toUpperCase() === 'TRX' && effectiveNetworkId === 'tron'
                  ? undefined
                  : network?.shortName
              }
            />
            <div>
              <div className="text-sm font-extrabold text-white leading-none flex items-center gap-1.5">
                <span>{token.symbol}</span>
                <AssetVerifiedBadge badge={getAssetVerificationBadgeBySymbol(token.symbol)} size="sm" />
                <span className="text-[10px] text-emerald-400 bg-emerald-500/15 px-1.5 py-0.2 rounded font-bold">
                  {network?.name || 'On-Chain'}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 font-medium leading-tight">
                {token.symbol === 'BNB' ? 'BNB Chain' : token.name}
              </div>
            </div>
          </div>

          <button className="w-9 h-9 rounded-full bg-[#161c24] hover:bg-[#1c2430] text-slate-300 hover:text-white flex items-center justify-center transition-colors">
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Big Balance & Value Section */}
        <div className="space-y-1 pt-1 bg-[#11161d] border border-[#212835] rounded-3xl p-4 shadow-sm">
          <div className="text-[11px] text-slate-400 font-medium">{t('yourWalletBalance')}</div>
          <div className="flex items-baseline justify-between">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight font-mono">
              {token.balance || '0.0000'} <span className="text-lg text-[#00f0ff]">{token.symbol}</span>
            </h1>
          </div>

          <div className="flex items-center justify-between text-xs pt-1 border-t border-[#212835]/60">
            <div className="text-slate-400 font-mono">
              ≈ {formatCurrency(usdVal)}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-slate-400">{settings.language === 'id' ? 'Perubahan 24j:' : '24h Change:'}</span>
              <span
                className={`font-semibold font-mono ${
                  isPositive ? 'text-[#00d182]' : 'text-[#ff3b69]'
                }`}
              >
                {isPositive ? '+' : ''}
                {livePriceInfo.change24h}%
              </span>
            </div>
          </div>
        </div>

        {/* 3. Action Buttons: Deposit, Transfer, Trade */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onOpenDeposit();
            }}
            className="py-3 px-3 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-2xl text-xs font-bold text-white transition-all shadow-sm text-center flex items-center justify-center gap-1.5"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t('deposit')}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onOpenTransfer();
            }}
            className="py-3 px-3 bg-[#161c24] hover:bg-[#1c2430] active:scale-95 border border-[#212835] rounded-2xl text-xs font-bold text-white transition-all shadow-sm text-center flex items-center justify-center gap-1.5"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>{t('transfer')}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onOpenTrade();
            }}
            className="py-3 px-3 bg-[#00f0ff] hover:bg-[#00d8e6] active:scale-95 rounded-2xl text-xs font-extrabold text-black transition-all shadow-lg shadow-[#00f0ff]/20 text-center flex items-center justify-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{t('tradeSwap')}</span>
          </button>
        </div>

        {/* 4. Receiving Address Card */}
        <div className="p-3.5 bg-[#161c24] border border-[#212835] rounded-2xl flex items-center justify-between shadow-sm">
          <div>
            <div className="text-[11px] text-slate-400 font-medium">{t('receivingAddress')} ({network?.shortName || 'Wallet'})</div>
            <div className="text-xs text-slate-200 font-mono mt-0.5 font-semibold">
              {formatAddress(effectiveAddress, 8, 8)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] flex items-center justify-center text-slate-300 hover:text-white transition-colors"
              title={t('copyAddressTitle')}
            >
              {copied ? <Check className="w-4 h-4 text-[#00f0ff]" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              onClick={onOpenDeposit}
              className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] border border-[#2b3749] flex items-center justify-center text-slate-300 hover:text-white transition-colors"
              title={t('showQRCode')}
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5. Sub-Tabs: [Grafik & Pasar] | [Likuiditas & Biaya (Admin/Dev)] | [Metadata & On-Chain] | [Riwayat Transaksi] */}
        <div className="flex items-center bg-[#161c24] p-1.5 rounded-2xl border border-[#212835] overflow-x-auto no-scrollbar gap-1.5">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('chart');
            }}
            className={`shrink-0 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'chart'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <LineChart className="w-3.5 h-3.5 shrink-0" />
            <span>{t('priceChartTab')}</span>
          </button>

          {isRegisteredByAdmin && (
            <button
              onClick={() => {
                NativeBridge.hapticFeedback('light');
                setActiveTab('liquidity_fees');
              }}
              className={`shrink-0 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeTab === 'liquidity_fees'
                  ? 'bg-gradient-to-r from-[#00f0ff] to-[#00ffa3] text-black shadow-md'
                  : 'text-amber-400 hover:text-white hover:bg-[#1f2733]'
              }`}
            >
              <Droplets className="w-3.5 h-3.5 shrink-0" />
              <span>{settings.language === 'id' ? 'Likuiditas & Biaya' : 'Liquidity & Fees'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            </button>
          )}

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('metadata');
            }}
            className={`shrink-0 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'metadata'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t('metadataAndInfoTab')}</span>
          </button>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setActiveTab('history');
            }}
            className={`shrink-0 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>{t('historyTab')} ({tokenTransactions.length})</span>
          </button>
        </div>

        {/* TAB CONTENT: 1. PRICE CHART */}
        {activeTab === 'chart' && (
          <div className="space-y-4 animate-fade-in">
            <PriceChart
              key={`detail-${token.symbol}-${token.address || ''}-${effectiveNetworkId || ''}`}
              marketType="spot"
              symbol={token.symbol}
              currentPrice={livePriceInfo.priceUsd}
              change24h={livePriceInfo.change24h}
              height={250}
              showControls={true}
              showIndicators={true}
              networkId={effectiveNetworkId}
              networkName={network?.name}
              contractAddress={token.address}
              isPumpToken={false}
            />

            {/* Quick Market Overview cards */}
            <div className="grid grid-cols-2 gap-3">
              <div
                onClick={onOpenTrade}
                className="p-4 bg-[#161c24] border border-[#212835] rounded-2xl space-y-1 cursor-pointer hover:bg-[#1c2430] transition-all"
              >
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  <span>{settings.language === 'id' ? `Tukar ${token.symbol}` : `Swap ${token.symbol}`}</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-[11px] text-[#00f0ff] font-semibold">{t('dexInstantSwap')}</div>
              </div>

              <div
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setActiveTab('metadata');
                }}
                className="p-4 bg-[#161c24] border border-[#212835] rounded-2xl space-y-1 cursor-pointer hover:bg-[#1c2430] transition-all"
              >
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  <span>{t('tokenMetrics')}</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-[11px] text-slate-400 font-semibold">{t('supplyFdvContract')}</div>
              </div>
            </div>
          </div>
        )}

        {/* TAB CONTENT: LIQUIDITY & FEES (Admin Registered Tokens) */}
        {activeTab === 'liquidity_fees' && isRegisteredByAdmin && (
          <TokenLiquidityFeesTab
            token={token}
            customPair={customPair}
            onOpenTrade={onOpenTrade}
          />
        )}

        {/* TAB CONTENT: 2. TOKEN METADATA & ON-CHAIN SPECIFICATIONS */}
        {activeTab === 'metadata' && (
          <div className="animate-fade-in">
            <TokenMetadataCard
              symbol={token.symbol}
              networkId={effectiveNetworkId}
              customMetadata={{
                name: token.name,
                contractAddress: token.isNative ? 'native' : token.address,
                decimals: token.decimals,
                isNative: token.isNative
              }}
              currentPriceUsd={livePriceInfo.priceUsd}
            />
          </div>
        )}

        {/* TAB CONTENT: 3. TRANSACTION HISTORY */}
        {activeTab === 'history' && (
          <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 shadow-sm animate-fade-in">
            <div className="flex items-center justify-between border-b border-[#212835] pb-2.5">
              <h3 className="text-sm font-bold text-white">{t('transactionHistoryFor')} {token.symbol}</h3>
              <span className="text-[10px] text-slate-500 font-mono">
                {tokenTransactions.length} {t('onChainActivities')}
              </span>
            </div>

            <div className="space-y-2.5">
              {tokenTransactions.length > 0 ? (
                tokenTransactions.map(tx => {
                  const isReceive = tx.type === 'receive';
                  const isSend = tx.type === 'send';
                  const isPending = tx.status === 'pending';
                  const isFailed = tx.status === 'failed';

                  return (
                    <div key={tx.id} className="flex items-center justify-between py-1.5 border-b border-[#212835]/40 last:border-0">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                            isPending
                              ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                              : isFailed
                              ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                              : isReceive
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                              : isSend
                              ? 'bg-blue-500/10 border-blue-500/20 text-[#00f0ff]'
                              : 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                          }`}
                        >
                          {isPending ? (
                            <Clock className="w-4 h-4 animate-pulse" />
                          ) : isReceive ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : isSend ? (
                            <ArrowUpRight className="w-4 h-4" />
                          ) : (
                            <Zap className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white">
                            {tx.settlementType === 'gateway_qris'
                              ? 'Deposit QRIS'
                              : isReceive
                              ? (settings.language === 'id' ? 'Terima' : 'Receive')
                              : isSend
                              ? (settings.language === 'id' ? 'Kirim' : 'Send')
                              : (settings.language === 'id' ? 'Tukar' : 'Swap')}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {new Date(tx.timestamp).toLocaleDateString(
                              settings.language === 'id' ? 'id-ID' : 'en-US',
                              { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div
                          className={`text-xs font-bold font-mono ${
                            isPending
                              ? 'text-amber-400'
                              : isFailed
                              ? 'text-rose-400 line-through'
                              : isReceive
                              ? 'text-emerald-400'
                              : 'text-slate-100'
                          }`}
                        >
                          {tx.amount}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {isPending
                            ? (settings.language === 'id' ? 'Menunggu' : 'Pending')
                            : tx.isOnChain
                            ? 'On-Chain'
                            : (settings.language === 'id' ? 'Selesai (Gateway)' : 'Settled (Gateway)')}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-6 text-center text-xs text-slate-500 space-y-1">
                  <div>{t('noTransactionActivityFor')} {token.symbol}</div>
                  <div className="text-[10px] text-slate-600">{t('useDepositOrTradeToStart')}</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
