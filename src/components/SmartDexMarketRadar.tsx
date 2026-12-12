import React, { useState, useEffect, useMemo } from 'react';
import {
  Radio,
  RefreshCw,
  Zap,
  Flame,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  Filter,
  Layers,
  ArrowUpRight,
  Droplets,
  Clock,
  ChevronRight,
  Bot,
  Target,
  ArrowDownRight,
  Sliders,
  Play,
  Activity
} from 'lucide-react';
import {
  DexListedMemecoin,
  fetchLiveDexNewListings,
  getCachedDexListings,
  FALLBACK_NEW_LISTINGS
} from '../services/smartDexListingService';
import { SmartTokenLogo } from './SmartTokenLogo';
import {
  evaluateSmartAutoRules,
  getAutoBuySmartRules,
  getAutoSellSmartRules,
  AutoBuySmartRule,
  AutoSellSmartRule
} from '../services/smartAutoTradeService';
import { NativeBridge } from '../services/nativeBridge';
import { useWallet } from '../context/WalletContext';
import { LivePriceFlash } from './LivePriceFlash';

interface SmartDexMarketRadarProps {
  onSelectTokenForTrade: (token: DexListedMemecoin, initialTab?: 'swap' | 'chart_order' | 'auto_buy' | 'auto_sell' | 'futures') => void;
  onOpenTradingBot?: (tab?: 'memecoin' | 'signals') => void;
  onOpenFutures?: (pairSymbol: string) => void;
  searchQuery?: string;
}

const AutoScanCountdown: React.FC<{ isId: boolean; resetKey: number; onCycleComplete: () => void }> = ({
  isId,
  resetKey,
  onCycleComplete
}) => {
  const [countdown, setCountdown] = useState<number>(12);
  const onCycleRef = React.useRef(onCycleComplete);
  onCycleRef.current = onCycleComplete;

  useEffect(() => {
    setCountdown(12);
  }, [resetKey]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          onCycleRef.current();
          return 12;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-1.5 tabular-nums">
      <Clock className="w-3 h-3 text-[#00f0ff]" />
      <span>
        {isId ? 'Auto-scan dalam' : 'Auto-scan in'}: <b className="text-white inline-block min-w-[22px] text-right">{countdown}s</b>
      </span>
    </div>
  );
};

export const SmartDexMarketRadar: React.FC<SmartDexMarketRadarProps> = ({
  onSelectTokenForTrade,
  onOpenTradingBot,
  onOpenFutures,
  searchQuery = ''
}) => {
  const { formatCurrency, settings, language, activeAccount, showToast } = useWallet();
  const isId = language === 'id' || settings?.language === 'id';

  const [listings, setListings] = useState<DexListedMemecoin[]>(() => getCachedDexListings());
  const [selectedChain, setSelectedChain] = useState<string>('all');
  const [selectedSort, setSelectedSort] = useState<'newest' | 'trending' | 'liquidity'>('newest');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [scanResetCounter, setScanResetCounter] = useState<number>(0);
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null);

  // Active smart automation counts
  const [activeBuyCount, setActiveBuyCount] = useState<number>(0);
  const [activeSellCount, setActiveSellCount] = useState<number>(0);

  const refreshRulesCount = () => {
    const buys = getAutoBuySmartRules().filter(r => r.status === 'active');
    const sells = getAutoSellSmartRules().filter(r => r.status === 'active');
    setActiveBuyCount(buys.length);
    setActiveSellCount(sells.length);
  };

  useEffect(() => {
    refreshRulesCount();
    const handleRulesUpdate = () => refreshRulesCount();
    window.addEventListener('smart-auto-rules-updated', handleRulesUpdate);
    return () => window.removeEventListener('smart-auto-rules-updated', handleRulesUpdate);
  }, []);

  // Listen to auto trade triggers for live toast notifications
  useEffect(() => {
    const handleAutoBuy = (e: any) => {
      const d = e?.detail;
      if (d?.rule) {
        NativeBridge.hapticFeedback('success');
        showToast({
          type: 'success',
          title: isId ? '🎯 Auto Buy Terpicu On-Chain!' : '🎯 Auto Buy Triggered On-Chain!',
          message: isId
            ? `Berhasil membeli +${d.tradeRes?.tradedTokenAmount?.toLocaleString()} $${d.rule.tokenSymbol} di ${d.rule.networkName}!`
            : `Executed buy for +${d.tradeRes?.tradedTokenAmount?.toLocaleString()} $${d.rule.tokenSymbol} on-chain!`
        });
        refreshRulesCount();
      }
    };

    const handleAutoSell = (e: any) => {
      const d = e?.detail;
      if (d?.rule) {
        NativeBridge.hapticFeedback('success');
        showToast({
          type: 'success',
          title: isId ? '🛡️ Auto Sell Terpicu On-Chain!' : '🛡️ Auto Sell Triggered On-Chain!',
          message: isId
            ? `Berhasil mengamankan profit +${d.tradeRes?.tradedValueAmount} ${d.tradeRes?.spentOrReceivedSymbol} dari $${d.rule.tokenSymbol}!`
            : `Executed sell and locked profit for $${d.rule.tokenSymbol} on-chain!`
        });
        refreshRulesCount();
      }
    };

    window.addEventListener('smart-auto-buy-triggered', handleAutoBuy);
    window.addEventListener('smart-auto-sell-triggered', handleAutoSell);
    return () => {
      window.removeEventListener('smart-auto-buy-triggered', handleAutoBuy);
      window.removeEventListener('smart-auto-sell-triggered', handleAutoSell);
    };
  }, [isId]);

  const loadRadarData = React.useCallback(async (showLoading: boolean = false) => {
    if (showLoading) setIsRefreshing(true);
    try {
      const data = await fetchLiveDexNewListings(selectedChain);
      if (data.length > 0) {
        setListings(prev => {
          if (
            prev.length === data.length &&
            prev.every((item, i) =>
              item.address === data[i]?.address &&
              item.chainId === data[i]?.chainId &&
              item.priceUsd === data[i]?.priceUsd &&
              item.change5m === data[i]?.change5m
            )
          ) {
            return prev;
          }
          return data;
        });
        evaluateSmartAutoRules(data, activeAccount?.address).catch(() => {});
      }
    } catch (err) {
      console.warn('Radar auto-scan error:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedChain, activeAccount?.address]);

  // Initial fetch & external listing event listener (countdown ticks isolated in AutoScanCountdown)
  useEffect(() => {
    let isMounted = true;
    loadRadarData(false);

    const handleUpdate = (e: any) => {
      if (isMounted && e?.detail?.items) {
        setListings(e.detail.items);
        evaluateSmartAutoRules(e.detail.items, activeAccount?.address).catch(() => {});
      }
    };
    window.addEventListener('smart-dex-listings-updated', handleUpdate);

    return () => {
      isMounted = false;
      window.removeEventListener('smart-dex-listings-updated', handleUpdate);
    };
  }, [loadRadarData, activeAccount?.address]);

  const handleManualScan = async () => {
    NativeBridge.hapticFeedback('medium');
    setScanResetCounter(c => c + 1);
    await loadRadarData(true);
  };

  const handleCopyCA = (address: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  // Filter and sort listings
  const filteredListings = useMemo(() => {
    let result = [...listings];

    // Filter chain
    if (selectedChain !== 'all') {
      result = result.filter(item => {
        if (selectedChain === 'robinhood-chain') {
          return item.chainId === 'robinhood-chain' || item.chainId === 'robinhood' || item.networkId === 'robinhood-chain';
        }
        return item.chainId === selectedChain || item.networkId === selectedChain;
      });
    }

    // Filter search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        item =>
          item.symbol.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.address.toLowerCase().includes(q)
      );
    }

    // Deduplicate by chainId and lowercased address
    const seen = new Set<string>();
    result = result.filter(item => {
      const key = `${item.chainId}-${item.address.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Sort
    if (selectedSort === 'newest') {
      result.sort((a, b) => b.listedAt - a.listedAt);
    } else if (selectedSort === 'trending') {
      result.sort((a, b) => b.change5m - a.change5m);
    } else if (selectedSort === 'liquidity') {
      result.sort((a, b) => b.liquidityUsd - a.liquidityUsd);
    }

    return result;
  }, [listings, selectedChain, searchQuery, selectedSort]);

  return (
    <div className="space-y-3">
      {/* 1. Radar Header & Live Scanner Status */}
      <div className="p-3.5 bg-gradient-to-r from-[#121824] via-[#162132] to-[#121824] border border-[#212b3d] rounded-3xl shadow-lg space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] shrink-0">
              <Radio className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#00f0ff]" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs sm:text-sm font-black text-white truncate">
                  {isId ? 'Radar DEX Memecoin Baru Listing' : 'DEX New Listing Radar'}
                </h3>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                  LIVE ON-CHAIN
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                {isId
                  ? 'Membaca otomatis memecoin yang baru terdaftar di DEX semua jaringan & Robinhood'
                  : 'Auto-detecting fresh memecoin pairs across all DEXs & Robinhood Chain'}
              </p>
            </div>
          </div>

          <button
            onClick={handleManualScan}
            disabled={isRefreshing}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black font-extrabold text-[11px] border border-[#00f0ff]/40 shadow-sm transition-colors active:scale-95 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? (isId ? 'Memindai...' : 'Scanning...') : (isId ? 'Pindai' : 'Scan')}</span>
          </button>
        </div>

        {/* Live Auto-Scan Progress Bar & Auto Trade Indicators */}
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-[#1e2a3c]">
          <AutoScanCountdown
            isId={isId}
            resetKey={scanResetCounter}
            onCycleComplete={() => loadRadarData(false)}
          />

          <div className="flex items-center gap-2">
            {(activeBuyCount > 0 || activeSellCount > 0) && (
              <div className="flex items-center gap-1.5 bg-[#1b2536] px-2 py-0.5 rounded-full border border-emerald-500/30">
                {activeBuyCount > 0 && (
                  <span className="text-[9px] text-emerald-400 font-bold flex items-center gap-0.5">
                    <Target className="w-2.5 h-2.5" /> {activeBuyCount} Auto Buy
                  </span>
                )}
                {activeSellCount > 0 && (
                  <span className="text-[9px] text-rose-400 font-bold flex items-center gap-0.5">
                    <ShieldCheck className="w-2.5 h-2.5" /> {activeSellCount} Auto Sell
                  </span>
                )}
              </div>
            )}

            <span className="text-emerald-400 font-bold">
              {filteredListings.length} {isId ? 'Koin Terdeteksi' : 'Coins'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Chain Selection Pill Filter (Includes Robinhood Chain!) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {[
          { id: 'all', label: isId ? 'Semua Jaringan' : 'All Chains', icon: '🌐' },
          { id: 'robinhood-chain', label: 'Robinhood Chain', icon: '🏹' },
          { id: 'solana', label: 'Solana (Pump/Raydium)', icon: '🟣' },
          { id: 'base', label: 'Base L2 (Aerodrome)', icon: '🔵' },
          { id: 'bsc', label: 'BNB Smart Chain', icon: '🟡' },
          { id: 'ethereum', label: 'Ethereum (Uni)', icon: '🔷' }
        ].map(chain => (
          <button
            key={chain.id}
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setSelectedChain(chain.id);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer ${
              selectedChain === chain.id
                ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                : 'bg-[#161c24] text-slate-400 hover:text-slate-200 border border-[#212835]'
            }`}
          >
            <span>{chain.icon}</span>
            <span>{chain.label}</span>
          </button>
        ))}
      </div>

      {/* 3. Sort Filter Badges (Newest vs Trending vs Liquidity) */}
      <div className="flex items-center justify-between text-xs px-1">
        <span className="text-slate-400 text-[11px] font-mono">
          {isId ? 'Daftar Koin Baru Terdeteksi:' : 'Freshly Detected Memecoins:'}
        </span>
        <div className="flex items-center gap-1">
          {[
            { id: 'newest', label: isId ? 'Terbaru' : 'Newest' },
            { id: 'trending', label: isId ? 'Trending 5m' : 'Trending' },
            { id: 'liquidity', label: isId ? 'Likuiditas' : 'Liquidity' }
          ].map(sort => (
            <button
              key={sort.id}
              onClick={() => setSelectedSort(sort.id as any)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                selectedSort === sort.id
                  ? 'bg-[#243044] text-[#00f0ff] border border-[#00f0ff]/40'
                  : 'bg-[#131720] text-slate-400 hover:text-slate-200'
              }`}
            >
              {sort.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Token Cards List */}
      <div className="space-y-2 [overflow-anchor:none] [contain:layout_style]">
        {filteredListings.length === 0 ? (
          <div className="text-center py-10 bg-[#161c24] border border-[#212835] rounded-3xl p-6 text-slate-400 space-y-2">
            <Radio className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-xs font-medium">
              {isId ? 'Tidak ada koin yang sesuai dengan filter.' : 'No memecoins match the current filter.'}
            </p>
            <button
              onClick={() => setSelectedChain('all')}
              className="text-xs text-[#00f0ff] hover:underline font-bold"
            >
              {isId ? 'Tampilkan Semua Jaringan' : 'Show All Chains'}
            </button>
          </div>
        ) : (
          filteredListings.map((item) => {
            const isPos = item.change5m >= 0;
            const uniqueKey = `${item.chainId}-${item.address.toLowerCase()}`;

            return (
              <div
                key={uniqueKey}
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onSelectTokenForTrade(item, 'swap');
                }}
                className="p-3 bg-[#161c24] hover:bg-[#1a222e] border border-[#212835] hover:border-[#00f0ff]/40 rounded-2xl transition-colors cursor-pointer group shadow-sm hover:shadow-md space-y-2.5"
              >
                {/* Top Row: Token Logo, Symbol, Network, DEX badge & Price */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SmartTokenLogo
                      symbol={item.symbol}
                      name={item.name}
                      address={item.address}
                      networkId={item.chainId || item.networkId}
                      logoUrl={item.logoUrl}
                      size="md"
                      rounded="xl"
                      showNetworkBadge={true}
                      glowOnHover={true}
                    />

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-white text-sm group-hover:text-[#00f0ff] transition-colors truncate">
                          {item.symbol}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded font-bold bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20 shrink-0">
                          {item.dexName}
                        </span>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono shrink-0 font-bold ${
                          item.chainId === 'robinhood-chain' || item.chainId === 'robinhood'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-[#212a3a] text-slate-300'
                        }`}>
                          {item.networkName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <span className="truncate max-w-[120px]">{item.name}</span>
                        <span>•</span>
                        <span className="text-amber-300 font-mono font-bold shrink-0">{item.listedAgoFormatted}</span>
                      </div>
                    </div>
                  </div>

                  {/* Price & Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right min-w-[78px] tabular-nums">
                      <div className="text-xs sm:text-sm font-black font-mono text-white tracking-tight leading-tight tabular-nums">
                        <LivePriceFlash price={item.priceUsd} resetKey={uniqueKey}>
                          {item.priceUsd < 0.0001 ? `$${item.priceUsd.toFixed(7)}` : `$${item.priceUsd.toFixed(4)}`}
                        </LivePriceFlash>
                      </div>
                      <div className={`text-[11px] font-semibold font-mono leading-tight tabular-nums ${isPos ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
                        <LivePriceFlash price={item.priceUsd} resetKey={uniqueKey}>
                          {isPos ? '+' : ''}{Number(item.change5m || 0).toFixed(2)}% (5m)
                        </LivePriceFlash>
                      </div>
                    </div>

                    {/* Quick Smart Trade Buttons */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          NativeBridge.hapticFeedback('medium');
                          onSelectTokenForTrade(item, 'futures');
                        }}
                        className="h-8 px-2 flex items-center justify-center bg-amber-500/15 hover:bg-amber-400 text-amber-300 hover:text-black font-extrabold text-[10px] rounded-xl border border-amber-500/30 transition-colors cursor-pointer shadow-sm"
                        title="Futures 50x Perpetual Trade"
                      >
                        <Flame className="w-3 h-3 mr-0.5 text-amber-400 fill-current" />
                        <span>50x</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          NativeBridge.hapticFeedback('medium');
                          onSelectTokenForTrade(item, 'auto_buy');
                        }}
                        className="h-8 px-2 flex items-center justify-center bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black font-extrabold text-[10px] rounded-xl border border-emerald-500/30 transition-colors cursor-pointer"
                        title={isId ? 'Auto Buy Cerdas' : 'Auto Buy Smart'}
                      >
                        <Target className="w-3 h-3 mr-0.5" />
                        <span className="hidden sm:inline">Auto Buy</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          NativeBridge.hapticFeedback('medium');
                          onSelectTokenForTrade(item, 'auto_sell');
                        }}
                        className="h-8 px-2 flex items-center justify-center bg-rose-500/15 hover:bg-rose-500 text-rose-400 hover:text-white font-extrabold text-[10px] rounded-xl border border-rose-500/30 transition-colors cursor-pointer"
                        title={isId ? 'Auto Sell Cerdas' : 'Auto Sell Smart'}
                      >
                        <ShieldCheck className="w-3 h-3 mr-0.5" />
                        <span className="hidden sm:inline">Auto Sell</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          NativeBridge.hapticFeedback('medium');
                          onSelectTokenForTrade(item, 'swap');
                        }}
                        className="h-8 px-2.5 min-w-[54px] flex items-center justify-center bg-gradient-to-r from-[#00f0ff] to-cyan-400 hover:from-[#00d8e6] hover:to-cyan-300 text-black font-black text-xs rounded-xl shadow-md shadow-[#00f0ff]/20 active:scale-95 transition-colors shrink-0 cursor-pointer"
                      >
                        <Zap className="w-3 h-3 fill-black mr-0.5" />
                        <span>{isId ? 'Tukar' : 'Trade'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Quick Tags & CA Copy */}
                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-[#1e2634]">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {item.safetyBadges.slice(0, 2).map((badge, bIdx) => (
                      <span key={bIdx} className="px-1.5 py-0.5 rounded bg-[#10151f] text-slate-300 border border-[#212b3d] shrink-0 font-mono text-[9px]">
                        {badge}
                      </span>
                    ))}
                    <span className="text-slate-500 font-mono">
                      MCap ${Math.round(item.marketCapUsd).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={(e) => handleCopyCA(item.address, e)}
                      className="text-slate-400 hover:text-[#00f0ff] font-mono text-[10px] flex items-center gap-1 transition-colors"
                      title={isId ? 'Salin Contract Address' : 'Copy Contract Address'}
                    >
                      {copiedAddress === item.address ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400 font-bold">{isId ? 'Tersalin' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>CA</span>
                        </>
                      )}
                    </button>

                    <a
                      href={item.dexScreenerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-slate-400 hover:text-white transition-colors"
                      title={isId ? 'Buka di DexScreener' : 'Open on DexScreener'}
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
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
