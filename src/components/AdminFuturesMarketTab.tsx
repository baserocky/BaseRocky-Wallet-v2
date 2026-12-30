import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Coins,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import {
  AssetVerificationBadge,
  CustomFuturesPairInput,
  FuturesConfig,
  FuturesMarketAdminConfig,
  FuturesMarketPair
} from '../types';
import { CryptoIcon } from './CryptoIcon';
import { AssetVerifiedBadge } from './AssetVerifiedBadge';
import {
  DEFAULT_PRICES,
  LivePriceData,
  getCustomPriceOverrides,
  subscribeToLivePrices
} from '../services/liveMarket';
import {
  ExchangeTokenLookupCandidate,
  LISTING_NETWORK_OPTIONS,
  applyFuturesMarketAdminConfig,
  buildUpdatedFuturesPairMetadataConfig,
  buildUpdatedFuturesPairModeConfig,
  getFuturesGlobalFeedLabel,
  getFuturesMarketAdminConfig,
  getListingNetworkLabel,
  inferQuickNetworkFromInput,
  lookupExchangeToken,
  normalizeFuturesMarketConfig,
  normalizeListingNetworkId,
  resolveAssetVerificationBadge,
  resolveFuturesPairMode,
  syncFuturesGlobalMarketNow
} from '../services/futuresMarketControlService';
import {
  addCustomFuturesPair,
  getAllFuturesPairs,
  getCustomFuturesPairs,
  getDeletedFuturesPairSymbols,
  removeCustomFuturesPair,
  restoreDefaultFuturesPairs,
  saveCustomFuturesPairs,
  saveDeletedFuturesPairSymbols,
  syncFuturesPairsWithServer,
  updateCustomFuturesPair,
  updateCustomFuturesPairCreator
} from '../services/tradingBotService';
import {
  AdminAtomicPersistenceController,
  atomicAddCustomFuturesPair,
  atomicDeleteCustomFuturesPair,
  atomicRestoreDefaultFuturesPairs,
  atomicUpdateFuturesConfig,
  atomicUpdateFuturesMarketConfig,
  atomicUpdatePriceOverrides,
  atomicSaveMarketPriceControl,
  getLastAtomicSaveError,
  getLastAtomicCloudSynced
} from '../services/adminFirestoreAtomicService';

const parseLocaleNumber = (raw: string | number | null | undefined): number => {
  return parseFloat(String(raw ?? '').trim().replace(',', '.'));
};
import { broadcastDeveloperControlGlobally } from '../services/globalDeveloperSyncService';
import { compressImageFile } from '../services/imageCompressor';
import { NativeBridge } from '../services/nativeBridge';
import { AdminLaunchpadQueueSection } from './AdminLaunchpadQueueSection';

interface AdminFuturesMarketTabProps {
  futuresConfig: FuturesConfig;
  onUpdateFuturesConfig: (cfg: Partial<FuturesConfig>) => Promise<void> | void;
  atomicController?: AdminAtomicPersistenceController;
  onToast?: (opts: { type: 'success' | 'error' | 'info'; title: string; message?: string }) => void;
}

type FuturesFilterCategory = 'all' | 'verified' | 'live' | 'locked' | 'crypto' | 'stock_perps' | 'custom' | 'hidden';

const STOCK_PERP_SET = new Set(['QQQ', 'SPY', 'NVDA', 'MU', 'AMD', 'SPCX', 'AAPL', 'SNDK', 'TSLA', 'MSFT', 'GOOGL', 'AMZN', 'META', 'COIN', 'GLD', 'SLV', 'USO', 'TLT']);

function formatFuturesUsd(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '$0.00';
  if (price >= 100) return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  if (price >= 0.001) return `$${price.toFixed(5)}`;
  return `$${price.toFixed(7)}`;
}

export const AdminFuturesMarketTab: React.FC<AdminFuturesMarketTabProps> = ({
  futuresConfig,
  onUpdateFuturesConfig,
  atomicController,
  onToast
}) => {
  const [config, setConfig] = useState<FuturesMarketAdminConfig>(() => getFuturesMarketAdminConfig());
  const [pairs, setPairs] = useState<FuturesMarketPair[]>(() => getAllFuturesPairs(true));
  const [livePrices, setLivePrices] = useState<Record<string, LivePriceData>>({});

  // Futures economic parameters draft
  const [feeInput, setFeeInput] = useState<string>(() => String(futuresConfig.tradingFeePercent ?? 0.08));
  const [liqFeeInput, setLiqFeeInput] = useState<string>(() => String(futuresConfig.liquidationFeePercent ?? 0.5));
  const [maxLevInput, setMaxLevInput] = useState<string>(() => String(futuresConfig.maxLeverage ?? 100));
  const [minMarginInput, setMinMarginInput] = useState<string>(() => String(futuresConfig.minMarginUsd ?? 1));
  const [maintMarginInput, setMaintMarginInput] = useState<string>(() => String(futuresConfig.maintenanceMarginPercent ?? 0.5));

  useEffect(() => {
    setFeeInput(String(futuresConfig.tradingFeePercent ?? 0.08));
    setLiqFeeInput(String(futuresConfig.liquidationFeePercent ?? 0.5));
    setMaxLevInput(String(futuresConfig.maxLeverage ?? 100));
    setMinMarginInput(String(futuresConfig.minMarginUsd ?? 1));
    setMaintMarginInput(String(futuresConfig.maintenanceMarginPercent ?? 0.5));
  }, [
    futuresConfig.tradingFeePercent,
    futuresConfig.liquidationFeePercent,
    futuresConfig.maxLeverage,
    futuresConfig.minMarginUsd,
    futuresConfig.maintenanceMarginPercent
  ]);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterCat, setFilterCat] = useState<FuturesFilterCategory>('all');

  // Inline price, 24h change & global feed drafts
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [changeDrafts, setChangeDrafts] = useState<Record<string, string>>({});
  const [feedSourceDrafts, setFeedSourceDrafts] = useState<Record<string, 'auto' | 'binance' | 'yahoo' | 'dexscreener' | 'coingecko'>>({});
  const [feedSymbolDrafts, setFeedSymbolDrafts] = useState<Record<string, string>>({});

  // Inline drawers
  const [editingCreator, setEditingCreator] = useState<{
    symbol: string;
    creatorWalletAddress: string;
    creatorFeeSharePercent: number;
  } | null>(null);
  const [confirmDeleteSym, setConfirmDeleteSym] = useState<string | null>(null);

  // Loading & feedback states
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSyncingLive, setIsSyncingLive] = useState<boolean>(false);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  // Add listing modal
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [addForm, setAddForm] = useState<{
    baseSymbol: string;
    name: string;
    networkId: string;
    maxLeverage: number;
    contractAddress: string;
    globalSource: 'auto' | 'binance' | 'yahoo' | 'dexscreener' | 'coingecko';
    globalSymbol: string;
    initialMode: 'live' | 'locked';
    initialPriceUsd: string;
    change24h: string;
    volume24hUsd: string;
    logoUrl: string;
    creatorWalletAddress: string;
    creatorFeeSharePercent: number;
    isPopular: boolean;
    verificationBadge: AssetVerificationBadge;
  }>({
    baseSymbol: '',
    name: '',
    networkId: 'solana',
    maxLeverage: 50,
    contractAddress: '',
    globalSource: 'auto',
    globalSymbol: '',
    initialMode: 'locked',
    initialPriceUsd: '1',
    change24h: '0',
    volume24hUsd: '$1.5M',
    logoUrl: '',
    creatorWalletAddress: '',
    creatorFeeSharePercent: 50,
    isPopular: true,
    verificationBadge: 'blue'
  });
  const [lookupQuery, setLookupQuery] = useState<string>('');
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [lookupCandidates, setLookupCandidates] = useState<ExchangeTokenLookupCandidate[]>([]);
  const [lookupStatusMsg, setLookupStatusMsg] = useState<string | null>(null);
  const [networkAutoMode, setNetworkAutoMode] = useState<boolean>(true);
  const [isAutoDetectingNetwork, setIsAutoDetectingNetwork] = useState<boolean>(false);
  const lastAutoLookupKeyRef = useRef<string>('');
  const [pullingCardSym, setPullingCardSym] = useState<string | null>(null);

  useEffect(() => {
    if (!isAddModalOpen) {
      setNetworkAutoMode(true);
      setIsAutoDetectingNetwork(false);
      lastAutoLookupKeyRef.current = '';
      return;
    }
    if (!networkAutoMode) return;

    const quickNet = inferQuickNetworkFromInput(addForm.baseSymbol, addForm.contractAddress);
    if (quickNet && quickNet !== addForm.networkId) {
      setAddForm((prev) => ({ ...prev, networkId: quickNet }));
    }

    const contractClean = addForm.contractAddress.trim();
    const symClean = addForm.baseSymbol.trim().toUpperCase().replace('/USDT', '').replace(/[^A-Z0-9._-]/g, '');
    const looksLikeContract =
      (contractClean.startsWith('0x') && contractClean.length >= 24) ||
      (!contractClean.includes(' ') && contractClean.length >= 28);
    const autoQuery = looksLikeContract ? contractClean : (symClean.length >= 2 && symClean.length <= 12 ? symClean : '');
    if (!autoQuery || lastAutoLookupKeyRef.current === autoQuery) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      lastAutoLookupKeyRef.current = autoQuery;
      setIsAutoDetectingNetwork(true);
      try {
        const res = await lookupExchangeToken(autoQuery, undefined);
        if (cancelled) return;
        if (res.success && res.bestMatch) {
          const best = res.bestMatch;
          const detectedNet =
            normalizeListingNetworkId(best.networkId) ||
            inferQuickNetworkFromInput(best.symbol, best.contractAddress) ||
            '';
          const resolvedContract = best.contractAddress || (looksLikeContract ? contractClean : '');
          if (resolvedContract.length >= 24) {
            lastAutoLookupKeyRef.current = resolvedContract;
          } else if (best.symbol) {
            lastAutoLookupKeyRef.current = best.symbol.toUpperCase();
          }
          setLookupCandidates(res.candidates);
          setAddForm((prev) => ({
            ...prev,
            baseSymbol: prev.baseSymbol.trim() || best.symbol,
            name: prev.name.trim() ? prev.name : best.name,
            networkId: detectedNet || prev.networkId,
            maxLeverage: best.maxLeverage || prev.maxLeverage,
            contractAddress: prev.contractAddress.trim() || best.contractAddress || '',
            globalSource: best.globalSource,
            globalSymbol: best.globalSymbol || best.symbol,
            initialPriceUsd: String(best.priceUsd),
            change24h: String(best.change24h ?? 0),
            volume24hUsd: best.volume24hUsd || prev.volume24hUsd,
            logoUrl: prev.logoUrl.startsWith('data:') ? prev.logoUrl : (best.logoUrl || prev.logoUrl)
          }));
          setLookupStatusMsg(
            `✓ Auto-deteksi ${getListingNetworkLabel(detectedNet || best.networkId)} · ${best.symbol} ($${best.priceUsd})`
          );
        }
      } catch {
        // Silent fallback on background auto-detection
      } finally {
        if (!cancelled) setIsAutoDetectingNetwork(false);
      }
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isAddModalOpen, networkAutoMode, addForm.baseSymbol, addForm.contractAddress]);

  useEffect(() => {
    const unsubPrices = subscribeToLivePrices((snapshot) => {
      setLivePrices(snapshot);
    });
    const refreshPairsAndCfg = () => {
      setConfig(getFuturesMarketAdminConfig());
      setPairs([...getAllFuturesPairs(true)]);
    };
    window.addEventListener('futures-pairs-updated', refreshPairsAndCfg);
    window.addEventListener('futures-market-config-updated', refreshPairsAndCfg);
    window.addEventListener('price-lock-changed', refreshPairsAndCfg);

    syncFuturesPairsWithServer().then(() => setPairs([...getAllFuturesPairs(true)])).catch(() => {});

    return () => {
      unsubPrices();
      window.removeEventListener('futures-pairs-updated', refreshPairsAndCfg);
      window.removeEventListener('futures-market-config-updated', refreshPairsAndCfg);
      window.removeEventListener('price-lock-changed', refreshPairsAndCfg);
    };
  }, []);

  const persistMarketConfig = async (
    nextCfg: FuturesMarketAdminConfig,
    msgTitle?: string,
    msgBody?: string,
    options?: { includeCustomPairs?: boolean }
  ): Promise<boolean> => {
    setIsSaving(true);
    try {
      const normalized = normalizeFuturesMarketConfig(nextCfg);
      setConfig(normalized);

      // Sync customFuturesPairs entries that match overrides so pair initialPriceUsd / lock state stay aligned
      const customPairs = getCustomFuturesPairs();
      let pairsModified = Boolean(options?.includeCustomPairs);
      customPairs.forEach((cp) => {
        const base = (cp.baseSymbol || cp.symbol || '').toUpperCase().replace('/USDT', '').trim();
        const ov = normalized.overrides[base];
        if (!ov) return;
        const nextLocked = ov.mode === 'locked';
        const nextPrice =
          ov.mode === 'locked' && typeof ov.manualPriceUsd === 'number' && ov.manualPriceUsd >= 0
            ? ov.manualPriceUsd
            : cp.initialPriceUsd;
        const nextMoveMode = nextLocked ? 'locked' : 'organic';
        if (
          cp.isPriceLocked !== nextLocked ||
          cp.initialPriceUsd !== nextPrice ||
          cp.priceMovementMode !== nextMoveMode
        ) {
          pairsModified = true;
          updateCustomFuturesPair(
            cp.symbol,
            {
              isPriceLocked: nextLocked,
              priceMovementMode: nextMoveMode,
              ...(nextPrice !== undefined ? { initialPriceUsd: nextPrice } : {})
            },
            { skipFirestoreBroadcast: true, skipServerPost: true }
          );
        }
      });

      const currentPo = getCustomPriceOverrides();
      const saved = await atomicSaveMarketPriceControl({
        priceOverrides: currentPo,
        priceOverridesReplaceAll: true,
        futuresMarketConfig: normalized,
        ...(pairsModified ? { customFuturesPairs: getCustomFuturesPairs() } : {})
      });
      if (!saved) {
        throw new Error(
          getLastAtomicSaveError() || 'Server belum mengonfirmasi penyimpanan konfigurasi futures.'
        );
      }
      setPairs([...getAllFuturesPairs(true)]);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 1800);
      if (msgTitle && onToast) {
        onToast({ type: 'success', title: msgTitle, message: msgBody });
      }
      return true;
    } catch (err: any) {
      onToast?.({
        type: 'error',
        title: 'Gagal Menyimpan Kontrol Futures',
        message: err?.message || String(err)
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleForceLiveGlobalSync = async () => {
    if (isSyncingLive) return;
    NativeBridge.hapticFeedback('light');
    setIsSyncingLive(true);
    try {
      await syncFuturesGlobalMarketNow();
      setPairs([...getAllFuturesPairs(true)]);
      onToast?.({
        type: 'success',
        title: 'Harga Global Futures Diperbarui',
        message: 'Seluruh pasangan mode LIVE telah disinkronkan ke feed Binance, Yahoo Finance & DexScreener.'
      });
    } finally {
      setIsSyncingLive(false);
    }
  };

  const handleSaveGlobalParameters = async () => {
    NativeBridge.hapticFeedback('medium');
    setIsSaving(true);
    try {
      const nextFutCfg: FuturesConfig = {
        ...futuresConfig,
        tradingFeePercent: (() => {
          const parsed = parseFloat(feeInput);
          if (!Number.isFinite(parsed) || parsed < 0 || parsed > 0.5) return 0.08;
          return Number(parsed.toFixed(4));
        })(),
        liquidationFeePercent: Math.max(0, Math.min(10, parseFloat(liqFeeInput) || 0.5)),
        maxLeverage: Math.max(1, Math.min(200, Math.round(parseFloat(maxLevInput) || 100))),
        minMarginUsd: Math.max(0.5, parseFloat(minMarginInput) || 1),
        maintenanceMarginPercent: Math.max(0.1, Math.min(2.5, parseFloat(maintMarginInput) || 0.5))
      };

      await onUpdateFuturesConfig(nextFutCfg);
      if (atomicController) {
        await atomicController.updateFuturesConfigAtomic(nextFutCfg);
      } else {
        await atomicUpdateFuturesConfig(nextFutCfg);
      }

      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 1800);
      onToast?.({
        type: 'success',
        title: 'Parameter Futures Global Tersimpan',
        message: `Fee ${nextFutCfg.tradingFeePercent}%, Max Lev ${nextFutCfg.maxLeverage}x, disiarkan ke seluruh user.`
      });
    } catch (err: any) {
      onToast?.({
        type: 'error',
        title: 'Gagal Menyimpan Parameter',
        message: err?.message || String(err)
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAllToGlobalLive = async () => {
    NativeBridge.hapticFeedback('medium');
    const nextOverrides: FuturesMarketAdminConfig['overrides'] = {};
    pairs.forEach((p) => {
      const sym = p.baseSymbol.toUpperCase();
      const prev = config.overrides[sym];
      nextOverrides[sym] = {
        symbol: sym,
        mode: 'live',
        ...(prev?.globalSource || p.globalSource ? { globalSource: prev?.globalSource || p.globalSource } : {}),
        ...(prev?.globalSymbol || p.globalSymbol ? { globalSymbol: prev?.globalSymbol || p.globalSymbol } : {}),
        ...(typeof (prev?.isPopular ?? p.isPopular) === 'boolean' ? { isPopular: prev?.isPopular ?? p.isPopular } : {}),
        ...(typeof (prev?.hidden ?? p.hidden) === 'boolean' ? { hidden: prev?.hidden ?? p.hidden } : {}),
        updatedAt: Date.now()
      };
    });

    const nextCfg: FuturesMarketAdminConfig = {
      ...config,
      globalAutoSyncEnabled: true,
      overrides: nextOverrides,
      updatedAt: Date.now()
    };

    applyFuturesMarketAdminConfig(nextCfg, { saveLocal: true, resyncLive: true });
    await persistMarketConfig(
      nextCfg,
      'Semua Pair Futures Mengikuti Harga Global!',
      'Seluruh kunci harga manual dilepas. Harga otomatis mengikuti pasar global real-time.'
    );
    await syncFuturesGlobalMarketNow();
  };

  const handleSetPairMode = async (pair: FuturesMarketPair, mode: 'live' | 'locked') => {
    NativeBridge.hapticFeedback('medium');
    const base = pair.baseSymbol.toUpperCase();
    const curPrice = livePrices[base]?.priceUsd ?? pair.initialPriceUsd ?? DEFAULT_PRICES[base]?.priceUsd ?? 1;
    const curChange = livePrices[base]?.change24h ?? 0;

    const draftP = parseLocaleNumber(priceDrafts[base]);
    const draftC = parseLocaleNumber(changeDrafts[base]);

    const manualInput = mode === 'locked'
      ? {
          priceUsd: Number.isFinite(draftP) && draftP >= 0 ? draftP : curPrice,
          change24h: Number.isFinite(draftC) ? draftC : curChange
        }
      : undefined;

    const nextCfg = buildUpdatedFuturesPairModeConfig(base, mode, manualInput);

    if (mode === 'live') {
      setPriceDrafts((prev) => {
        const copy = { ...prev };
        delete copy[base];
        return copy;
      });
      setChangeDrafts((prev) => {
        const copy = { ...prev };
        delete copy[base];
        return copy;
      });
    }

    await persistMarketConfig(
      nextCfg,
      mode === 'live' ? `${pair.symbol}: Live Global Aktif` : `${pair.symbol}: Harga Dikunci Manual`,
      mode === 'live'
        ? `${pair.symbol} sekarang mengikuti harga global (${getFuturesGlobalFeedLabel(pair, nextCfg)}).`
        : `${pair.symbol} dikunci di harga manual admin.`
    );

    if (mode === 'live') {
      await syncFuturesGlobalMarketNow();
    }
  };

  const handleApplyManualPrice = async (pair: FuturesMarketPair) => {
    const base = pair.baseSymbol.toUpperCase();
    const curPrice = livePrices[base]?.priceUsd ?? pair.initialPriceUsd ?? DEFAULT_PRICES[base]?.priceUsd ?? 1;
    const curChange = livePrices[base]?.change24h ?? 0;

    const rawP = parseLocaleNumber(priceDrafts[base]);
    const rawC = parseLocaleNumber(changeDrafts[base]);

    const effectivePrice = Number.isFinite(rawP) && rawP >= 0 ? rawP : curPrice;
    const effectiveChange = Number.isFinite(rawC) ? rawC : curChange;

    const nextCfg = buildUpdatedFuturesPairModeConfig(base, 'locked', {
      priceUsd: effectivePrice,
      change24h: effectiveChange
    });

    await persistMarketConfig(
      nextCfg,
      `Harga Manual ${pair.symbol} Diterapkan`,
      `${pair.symbol} dikunci di ${formatFuturesUsd(effectivePrice)} (${effectiveChange >= 0 ? '+' : ''}${effectiveChange.toFixed(2)}%).`
    );
  };

  const handleQuickAdjustPercent = async (pair: FuturesMarketPair, deltaPct: number) => {
    NativeBridge.hapticFeedback('light');
    const base = pair.baseSymbol.toUpperCase();
    const curPrice = livePrices[base]?.priceUsd || pair.initialPriceUsd || DEFAULT_PRICES[base]?.priceUsd || 1;
    const curChange = livePrices[base]?.change24h ?? 0;
    const rawNext = Math.max(0.00000001, curPrice * (1 + deltaPct / 100));
    const nextUsd = rawNext < 0.0001
      ? Number(rawNext.toPrecision(8))
      : Number(rawNext.toFixed(rawNext < 0.01 ? 6 : rawNext < 1 ? 4 : 2));
    const nextChange = Number((curChange + deltaPct).toFixed(2));

    setPriceDrafts((prev) => ({ ...prev, [base]: String(nextUsd) }));
    setChangeDrafts((prev) => ({ ...prev, [base]: String(nextChange) }));

    const nextCfg = buildUpdatedFuturesPairModeConfig(base, 'locked', {
      priceUsd: nextUsd,
      change24h: nextChange
    });
    await persistMarketConfig(nextCfg);
  };

  const handleSavePairFeed = async (pair: FuturesMarketPair) => {
    NativeBridge.hapticFeedback('light');
    const base = pair.baseSymbol.toUpperCase();
    const nextSource = feedSourceDrafts[base] ?? config.overrides[base]?.globalSource ?? pair.globalSource ?? 'auto';
    const nextSym = (feedSymbolDrafts[base] ?? config.overrides[base]?.globalSymbol ?? pair.globalSymbol ?? '').toUpperCase().trim();

    if (pair.isCustom) {
      updateCustomFuturesPair(pair.symbol, {
        globalSource: nextSource,
        ...(nextSym ? { globalSymbol: nextSym } : {})
      }, { skipFirestoreBroadcast: true, skipServerPost: true });
    }

    const nextCfg = buildUpdatedFuturesPairMetadataConfig(base, {
      globalSource: nextSource,
      globalSymbol: nextSym
    });

    await persistMarketConfig(
      nextCfg,
      `Sumber Feed ${pair.symbol} Diperbarui`,
      `Menggunakan sumber ${nextSource.toUpperCase()}${nextSym ? ` (${nextSym})` : ''}.`,
      { includeCustomPairs: Boolean(pair.isCustom) }
    );
    await syncFuturesGlobalMarketNow();
  };

  const handleTogglePairFlag = async (pair: FuturesMarketPair, flag: 'isPopular' | 'hidden') => {
    NativeBridge.hapticFeedback('light');
    const base = pair.baseSymbol.toUpperCase();
    const currentVal = flag === 'hidden' ? Boolean(config.overrides[base]?.hidden ?? pair.hidden) : Boolean(config.overrides[base]?.isPopular ?? pair.isPopular);
    const nextVal = !currentVal;

    const nextCfg = buildUpdatedFuturesPairMetadataConfig(base, { [flag]: nextVal });
    await persistConfigFlag(nextCfg);
  };

  const handleSetVerificationBadge = async (
    pair: FuturesMarketPair,
    badge: AssetVerificationBadge
  ) => {
    NativeBridge.hapticFeedback('light');
    const base = pair.baseSymbol.toUpperCase();
    const nextCfg = buildUpdatedFuturesPairMetadataConfig(base, {
      verificationBadge: badge,
      ...(badge !== 'none' ? { isPopular: true } : {})
    });
    const badgeLabel =
      badge === 'blue'
        ? 'Centang Biru (Verified)'
        : badge === 'green'
        ? 'Centang Hijau (Safe Pick)'
        : badge === 'gold'
        ? 'Centang Emas (Top Pick)'
        : 'Nonaktif';
    await persistMarketConfig(
      nextCfg,
      `Verifikasi ${pair.symbol}: ${badgeLabel}`,
      badge === 'none'
        ? 'Lencana verifikasi trader dihapus dari pair ini.'
        : `Trader sekarang melihat lencana ${badgeLabel} pada pair ini.`
    );
  };

  const persistConfigFlag = async (nextCfg: FuturesMarketAdminConfig) => {
    await persistMarketConfig(nextCfg);
  };

  const handleSavePairCreator = async (symbol: string, wallet: string, sharePct: number) => {
    NativeBridge.hapticFeedback('medium');
    const updated = updateCustomFuturesPairCreator(symbol, wallet, sharePct, {
      skipFirestoreBroadcast: true,
      skipServerPost: true
    });
    if (updated) {
      try {
        await (atomicController
          ? atomicController.addFuturesPairAtomic(updated)
          : atomicAddCustomFuturesPair(updated));
      } catch {
        await broadcastDeveloperControlGlobally({ customFuturesPairs: getCustomFuturesPairs() }).catch(() => {});
      }
      setPairs([...getAllFuturesPairs(true)]);
      setEditingCreator(null);
      onToast?.({
        type: 'success',
        title: `Wallet Pemilik ${symbol} Disimpan`,
        message: `Bagi hasil ${sharePct}% aktif real-time.`
      });
    } else {
      const base = symbol.replace('/USDT', '').toUpperCase();
      const promoted = updateCustomFuturesPair(symbol, {
        creatorWalletAddress: wallet.trim() || undefined,
        creatorFeeSharePercent: sharePct
      }, { skipFirestoreBroadcast: true, skipServerPost: true });
      if (promoted) {
        try {
          await (atomicController
            ? atomicController.addFuturesPairAtomic(promoted)
            : atomicAddCustomFuturesPair(promoted));
        } catch {}
        setPairs([...getAllFuturesPairs(true)]);
        setEditingCreator(null);
        onToast?.({
          type: 'success',
          title: `Wallet Pemilik ${base}/USDT Disimpan`
        });
      }
    }
  };

  const handleDeletePair = async (pairSymbol: string) => {
    NativeBridge.hapticFeedback('medium');
    const prevCustomPairs = getCustomFuturesPairs();
    const prevDeleted = getDeletedFuturesPairSymbols();
    removeCustomFuturesPair(pairSymbol, { skipFirestoreBroadcast: true, skipServerPost: true });
    try {
      await (atomicController
        ? atomicController.deleteFuturesPairAtomic(pairSymbol)
        : atomicDeleteCustomFuturesPair(pairSymbol));
      setConfirmDeleteSym(null);
      setPairs([...getAllFuturesPairs(true)]);
      const syncedGlobally = getLastAtomicCloudSynced();
      onToast?.({
        type: 'info',
        title: syncedGlobally
          ? `Pair ${pairSymbol} Dihapus Permanen (Global)`
          : `Pair ${pairSymbol} Dihapus di Server Lokal Saja`,
        message: syncedGlobally
          ? 'Perubahan tersimpan di Cloud Firestore & dapat dipulihkan kapan saja via Pulihkan Bawaan.'
          : 'Klik "Hubungkan Google Admin" di bagian atas Panel Kontrol agar terhapus GLOBAL di semua HP & saat hapus cache.'
      });
    } catch (err: any) {
      saveDeletedFuturesPairSymbols(prevDeleted);
      saveCustomFuturesPairs(prevCustomPairs, { skipFirestoreBroadcast: true, skipServerPost: true });
      setConfirmDeleteSym(null);
      setPairs([...getAllFuturesPairs(true)]);
      onToast?.({
        type: 'error',
        title: `Gagal Menghapus ${pairSymbol}`,
        message: err?.message || getLastAtomicSaveError() || 'Sesi Admin server belum aktif atau server gagal merespons.'
      });
    }
  };

  const applyLookupCandidate = (cand: ExchangeTokenLookupCandidate) => {
    const resolvedNet =
      normalizeListingNetworkId(cand.networkId) ||
      inferQuickNetworkFromInput(cand.symbol, cand.contractAddress) ||
      'ethereum';
    const resolvedContract = String(cand.contractAddress || '').trim();
    lastAutoLookupKeyRef.current = resolvedContract.length >= 24
      ? resolvedContract
      : String(cand.symbol || '').trim().toUpperCase();
    setAddForm((prev) => ({
      ...prev,
      baseSymbol: cand.symbol,
      name: cand.name,
      networkId: resolvedNet,
      maxLeverage: cand.maxLeverage || prev.maxLeverage,
      contractAddress: resolvedContract,
      globalSource: cand.globalSource,
      globalSymbol: cand.globalSymbol || cand.symbol,
      initialPriceUsd: String(cand.priceUsd),
      change24h: String(cand.change24h ?? 0),
      volume24hUsd: cand.volume24hUsd || '$1.5M',
      logoUrl: prev.logoUrl.startsWith('data:') ? prev.logoUrl : (cand.logoUrl || prev.logoUrl)
    }));
    setLookupStatusMsg(`✓ Terisi dari ${cand.sourceLabel} (${getListingNetworkLabel(resolvedNet)}): ${cand.symbol} ($${cand.priceUsd})`);
  };

  const handleLookupExchange = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? (lookupQuery.trim() || addForm.contractAddress.trim() || addForm.baseSymbol)).trim();
    if (!q) {
      onToast?.({ type: 'error', title: 'Masukkan Simbol atau Kontrak', message: 'Contoh: UNI, AAVE, LINK, NVDA, atau 0x...' });
      return;
    }
    setIsLookingUp(true);
    setLookupStatusMsg(null);
    try {
      const res = await lookupExchangeToken(q, networkAutoMode ? undefined : addForm.networkId);
      if (res.success && res.bestMatch) {
        setLookupCandidates(res.candidates);
        applyLookupCandidate(res.bestMatch);
        onToast?.({
          type: 'success',
          title: `Data Bursa ${res.bestMatch.symbol} Dimuat`,
          message: `Jaringan ${getListingNetworkLabel(res.bestMatch.networkId)}, harga $${res.bestMatch.priceUsd}, logo & metadata terisi otomatis (tetap Kontrol Admin kecuali Anda ubah ke Live Global).`
        });
      } else {
        setLookupCandidates([]);
        setLookupStatusMsg(`✗ ${res.error || 'Token belum terdaftar di bursa global.'}`);
        onToast?.({ type: 'info', title: 'Tidak Ditemukan di Bursa', message: res.error || 'Isi manual jika token kustom belum listing.' });
      }
    } catch {
      setLookupStatusMsg('✗ Gagal menghubungi server pencarian bursa.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handlePullExchangeSnapshotToDraft = async (pair: FuturesMarketPair) => {
    const base = pair.baseSymbol.toUpperCase();
    setPullingCardSym(base);
    try {
      const query = pair.contractAddress || pair.globalSymbol || base;
      const hintNet = pair.contractAddress ? (normalizeListingNetworkId(pair.networkId) || undefined) : undefined;
      const res = await lookupExchangeToken(query, hintNet);
      if (res.success && res.bestMatch) {
        setPriceDrafts((prev) => ({ ...prev, [base]: String(res.bestMatch!.priceUsd) }));
        setChangeDrafts((prev) => ({ ...prev, [base]: String(res.bestMatch!.change24h ?? 0) }));
        onToast?.({
          type: 'success',
          title: `Harga Bursa ${base} Ditarik ke Draft`,
          message: `$${res.bestMatch.priceUsd} (${res.bestMatch.sourceLabel}). Klik "Set Harga" untuk menerapkan ke token ini.`
        });
      } else {
        onToast?.({ type: 'info', title: `Data ${base} Tidak Ditemukan`, message: res.error });
      }
    } finally {
      setPullingCardSym(null);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 200, 200, 0.85);
      setAddForm((prev) => ({ ...prev, logoUrl: compressed }));
    } catch {
      onToast?.({ type: 'error', title: 'Gagal memproses gambar logo' });
    }
  };

  const handleSubmitNewListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBase = addForm.baseSymbol.toUpperCase().replace('/USDT', '').replace(/[^A-Z0-9._-]/g, '').trim();
    if (!cleanBase) {
      onToast?.({ type: 'error', title: 'Simbol Koin Wajib Diisi' });
      return;
    }

    const priceNum = Math.max(0.00000001, parseFloat(addForm.initialPriceUsd) || 0.01);
    const changeNum = parseFloat(addForm.change24h) || 0;
    const isLocked = addForm.initialMode === 'locked';

    const payload: CustomFuturesPairInput = {
      symbol: `${cleanBase}/USDT`,
      baseSymbol: cleanBase,
      name: addForm.name.trim() || `${cleanBase} Perpetual`,
      initialPriceUsd: priceNum,
      networkId: normalizeListingNetworkId(addForm.networkId) || 'solana',
      contractAddress: addForm.contractAddress.trim() || undefined,
      maxLeverage: Math.max(1, Math.min(200, addForm.maxLeverage || 50)),
      volume24hUsd: addForm.volume24hUsd.trim() || '$1.5M',
      openInterestUsd: 250000,
      fundingRate: 0.00015,
      logoUrl: addForm.logoUrl.trim() || undefined,
      isPriceLocked: isLocked,
      priceMovementMode: isLocked ? 'locked' : 'organic',
      globalSource: addForm.globalSource,
      globalSymbol: addForm.globalSymbol.trim().toUpperCase() || undefined,
      creatorWalletAddress: addForm.creatorWalletAddress.trim() || undefined,
      creatorFeeSharePercent: addForm.creatorFeeSharePercent,
      verificationBadge: addForm.verificationBadge
    };

    const prevCustomPairs = getCustomFuturesPairs();
    const prevDeleted = getDeletedFuturesPairSymbols();
    const added = addCustomFuturesPair(payload, { skipFirestoreBroadcast: true, skipServerPost: true });
    try {
      await (atomicController
        ? atomicController.addFuturesPairAtomic(added)
        : atomicAddCustomFuturesPair(added));
    } catch (err: any) {
      saveDeletedFuturesPairSymbols(prevDeleted);
      saveCustomFuturesPairs(prevCustomPairs, { skipFirestoreBroadcast: true, skipServerPost: true });
      setPairs([...getAllFuturesPairs(true)]);
      onToast?.({
        type: 'error',
        title: `Gagal Menambahkan ${added.symbol}`,
        message: err?.message || getLastAtomicSaveError() || 'Sesi Admin server belum aktif atau server gagal menyimpan koin.'
      });
      return;
    }

    const nextCfg = buildUpdatedFuturesPairModeConfig(
      cleanBase,
      addForm.initialMode,
      isLocked ? { priceUsd: priceNum, change24h: changeNum } : undefined,
      {
        globalSource: addForm.globalSource,
        ...(addForm.globalSymbol.trim() ? { globalSymbol: addForm.globalSymbol.trim().toUpperCase() } : {}),
        isPopular: addForm.isPopular,
        verificationBadge: addForm.verificationBadge
      }
    );

    const cfgSaved = await persistMarketConfig(
      nextCfg,
      getLastAtomicCloudSynced()
        ? `Pair Futures ${added.symbol} Ditambahkan (Global)`
        : `Pair Futures ${added.symbol} Disimpan di Server Lokal Saja`,
      !getLastAtomicCloudSynced()
        ? 'Klik "Hubungkan Google Admin" di bagian atas agar koin baru sinkron GLOBAL ke semua HP.'
        : isLocked
        ? `Terkunci di ${formatFuturesUsd(priceNum)}.`
        : `Tersambung ke feed Live Global (${getFuturesGlobalFeedLabel(added, nextCfg)}).`,
      { includeCustomPairs: true }
    );
    setPairs([...getAllFuturesPairs(true)]);

    if (cfgSaved && !isLocked) {
      await syncFuturesGlobalMarketNow();
    }

    setIsAddModalOpen(false);
    setLookupQuery('');
    setLookupCandidates([]);
    setLookupStatusMsg(null);
    setNetworkAutoMode(true);
    lastAutoLookupKeyRef.current = '';
    setAddForm({
      baseSymbol: '',
      name: '',
      networkId: 'solana',
      maxLeverage: 50,
      contractAddress: '',
      globalSource: 'auto',
      globalSymbol: '',
      initialMode: 'locked',
      initialPriceUsd: '1',
      change24h: '0',
      volume24hUsd: '$1.5M',
      logoUrl: '',
      creatorWalletAddress: '',
      creatorFeeSharePercent: 50,
      isPopular: true,
      verificationBadge: 'blue'
    });
  };

  const stats = useMemo(() => {
    let liveCount = 0;
    let lockedCount = 0;
    let stockPerpCount = 0;
    let hiddenCount = 0;
    let customCount = 0;
    let verifiedCount = 0;

    pairs.forEach((p) => {
      const base = p.baseSymbol.toUpperCase();
      const mode = resolveFuturesPairMode(p, config);
      if (mode === 'locked') lockedCount++;
      else liveCount++;
      if (STOCK_PERP_SET.has(base) || config.overrides[base]?.globalSource === 'yahoo') stockPerpCount++;
      if (config.overrides[base]?.hidden || p.hidden) hiddenCount++;
      if (p.isCustom) customCount++;
      if (resolveAssetVerificationBadge(p, config) !== 'none') verifiedCount++;
    });

    return {
      total: pairs.length,
      verifiedCount,
      liveCount,
      lockedCount,
      stockPerpCount,
      hiddenCount,
      customCount
    };
  }, [pairs, config]);

  const filteredPairs = useMemo(() => {
    return pairs.filter((p) => {
      const base = p.baseSymbol.toUpperCase();
      const mode = resolveFuturesPairMode(p, config);
      const isHidden = Boolean(config.overrides[base]?.hidden ?? p.hidden);
      const isStockPerp = STOCK_PERP_SET.has(base) || config.overrides[base]?.globalSource === 'yahoo';
      const vBadge = resolveAssetVerificationBadge(p, config);

      if (filterCat === 'verified' && vBadge === 'none') return false;
      if (filterCat === 'live' && mode !== 'live') return false;
      if (filterCat === 'locked' && mode !== 'locked') return false;
      if (filterCat === 'stock_perps' && !isStockPerp) return false;
      if (filterCat === 'crypto' && isStockPerp) return false;
      if (filterCat === 'custom' && !p.isCustom) return false;
      if (filterCat === 'hidden' && !isHidden) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          p.symbol.toLowerCase().includes(q) ||
          p.baseSymbol.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.globalSymbol || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [pairs, config, filterCat, searchQuery]);

  return (
    <div className="space-y-4">
      <AdminLaunchpadQueueSection
        onPairApproved={() => {
          syncFuturesPairsWithServer().then(() => setPairs(getAllFuturesPairs(true))).catch(() => setPairs(getAllFuturesPairs(true)));
        }}
        onToast={onToast}
      />
      {/* Header & Global Master Switches */}
      <div className="bg-[#0e1520] border border-[#1f2c3f] rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1b2738] pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white flex flex-wrap items-center gap-2">
                <span>Kontrol Market Futures (Harga Global & Manual)</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                    config.globalAutoSyncEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                  }`}
                >
                  {config.globalAutoSyncEnabled ? 'LIVE GLOBAL AKTIF' : 'AUTO-SYNC DIJEDA'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Pair mode <span className="text-emerald-300 font-semibold">Live Global</span> otomatis mengikuti Binance, Yahoo Finance (Stock Perps) & DexScreener. Kunci ke mode <span className="text-amber-300 font-semibold">Manual</span> kapan saja per pasangan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleForceLiveGlobalSync}
              disabled={isSyncingLive}
              className="px-3 py-2 bg-[#162131] hover:bg-[#1e2c41] border border-[#283a55] text-cyan-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin' : ''}`} />
              <span>{isSyncingLive ? 'Menarik...' : 'Sync Live Global'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="px-3.5 py-2 bg-[#00f0ff] hover:bg-[#00d8e6] text-black text-xs font-black rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Listing Koin Baru</span>
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div className="bg-[#090e16] border border-[#192434] rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400">Total Pasangan</div>
            <div className="text-base font-black text-white font-mono tabular-nums mt-0.5">{stats.total}</div>
          </div>
          <div className="bg-[#090e16] border border-[#192434] rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400">Mode Live Global</div>
            <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-0.5">{stats.liveCount}</div>
          </div>
          <div className="bg-[#090e16] border border-[#192434] rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400">Terkunci Manual</div>
            <div className="text-base font-black text-amber-300 font-mono tabular-nums mt-0.5">{stats.lockedCount}</div>
          </div>
          <div className="bg-[#090e16] border border-[#192434] rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400">Stock Perpetuals</div>
            <div className="text-base font-black text-cyan-300 font-mono tabular-nums mt-0.5">{stats.stockPerpCount}</div>
          </div>
          <div className="bg-[#090e16] border border-[#192434] rounded-xl p-2.5">
            <div className="text-[10px] text-slate-400">Disembunyikan</div>
            <div className="text-base font-black text-slate-300 font-mono tabular-nums mt-0.5">{stats.hiddenCount}</div>
          </div>
        </div>

        {/* Master Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 bg-[#090e16] border border-[#192434] rounded-xl flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <span>Aktifkan Market Perpetual Futures</span>
                <span className={`text-[10px] font-bold ${futuresConfig.enabled ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {futuresConfig.enabled ? 'AKTIF' : 'NONAKTIF'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Mengaktifkan akses trading kontrak perpetual hingga {futuresConfig.maxLeverage}x untuk pengguna.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateFuturesConfig({ enabled: !futuresConfig.enabled })}
              className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${futuresConfig.enabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
            >
              <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${futuresConfig.enabled ? 'left-5' : 'left-0.5'}`} />
            </button>
          </div>

          <div className="p-3 bg-[#090e16] border border-[#192434] rounded-xl flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <span>Ikuti Harga Pasar Global Real-Time</span>
                <span className={`text-[10px] font-bold ${config.globalAutoSyncEnabled ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {config.globalAutoSyncEnabled ? 'AUTO LIVE' : 'MANUAL HOLD'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Sync otomatis harga global setiap 10 detik untuk seluruh pasangan non-locked.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                persistMarketConfig(
                  { ...config, globalAutoSyncEnabled: !config.globalAutoSyncEnabled, updatedAt: Date.now() },
                  !config.globalAutoSyncEnabled ? 'Auto-Sync Global Aktif' : 'Auto-Sync Global Dijeda'
                )
              }
              className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${config.globalAutoSyncEnabled ? 'bg-emerald-400' : 'bg-slate-700'}`}
            >
              <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${config.globalAutoSyncEnabled ? 'left-5' : 'left-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Futures Economic Parameters */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end bg-[#090e16] border border-[#192434] rounded-xl p-3">
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-slate-300">Fee Trading (%) <span className="text-slate-500 font-normal">≤0.5</span></label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="0.5"
              value={feeInput}
              onChange={(e) => setFeeInput(e.target.value)}
              className="w-full bg-[#111926] border border-[#223147] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-slate-300">Fee Likuidasi (%)</label>
            <input
              type="number"
              step="0.05"
              min="0"
              max="10"
              value={liqFeeInput}
              onChange={(e) => setLiqFeeInput(e.target.value)}
              className="w-full bg-[#111926] border border-[#223147] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-slate-300">Max Leverage (x)</label>
            <input
              type="number"
              step="1"
              min="1"
              max="200"
              value={maxLevInput}
              onChange={(e) => setMaxLevInput(e.target.value)}
              className="w-full bg-[#111926] border border-[#223147] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-slate-300">Min Margin ($)</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={minMarginInput}
              onChange={(e) => setMinMarginInput(e.target.value)}
              className="w-full bg-[#111926] border border-[#223147] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-slate-300">Maint. Margin (%)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              max="2.5"
              value={maintMarginInput}
              onChange={(e) => setMaintMarginInput(e.target.value)}
              className="w-full bg-[#111926] border border-[#223147] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSaveGlobalParameters}
              disabled={isSaving}
              className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 transition-colors ${
                savedFeedback ? 'bg-emerald-400 text-black' : 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black'
              }`}
            >
              {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : savedFeedback ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>Simpan</span>
            </button>

            <button
              type="button"
              onClick={handleResetAllToGlobalLive}
              title="Reset Semua ke Harga Global Live"
              className="p-2 bg-[#162233] hover:bg-[#1e2e45] border border-[#273a56] text-amber-300 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Pair Controls */}
      <div className="bg-[#0e1520] border border-[#1f2c3f] rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari pair futures (BTC, ETH, SOL, NVDA, QQQ, BROCK...)"
              className="w-full bg-[#090e16] border border-[#1e2b3e] rounded-xl py-2 pl-9 pr-8 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'all', label: `Semua (${stats.total})` },
                { id: 'verified', label: `Terverifikasi ✓ (${stats.verifiedCount})` },
                { id: 'live', label: `Live Global (${stats.liveCount})` },
                { id: 'locked', label: `Manual (${stats.lockedCount})` },
                { id: 'crypto', label: 'Crypto' },
                { id: 'stock_perps', label: `Stock Perps (${stats.stockPerpCount})` },
                { id: 'custom', label: `Kustom (${stats.customCount})` },
                { id: 'hidden', label: `Tersembunyi (${stats.hiddenCount})` }
              ] as { id: FuturesFilterCategory; label: string }[]
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterCat(chip.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors border ${
                  filterCat === chip.id
                    ? 'bg-[#00f0ff]/15 border-[#00f0ff]/45 text-[#00f0ff]'
                    : 'bg-[#090e16] border-[#1b2738] text-slate-400 hover:text-white'
                }`}
              >
                {chip.label}
              </button>
            ))}

            <button
              type="button"
              onClick={async () => {
                const prevDeleted = getDeletedFuturesPairSymbols();
                restoreDefaultFuturesPairs();
                try {
                  if (atomicController?.restoreDefaultFuturesPairsAtomic) {
                    await atomicController.restoreDefaultFuturesPairsAtomic();
                  } else {
                    await atomicRestoreDefaultFuturesPairs();
                  }
                  setPairs([...getAllFuturesPairs(true)]);
                  const syncedGlobally = getLastAtomicCloudSynced();
                  onToast?.({
                    type: syncedGlobally ? 'success' : 'info',
                    title: syncedGlobally ? 'Pair Bawaan Dipulihkan (Global)' : 'Pair Bawaan Dipulihkan (Lokal Saja)',
                    message: syncedGlobally
                      ? undefined
                      : 'Klik "Hubungkan Google Admin" di bagian atas untuk sinkron ke Cloud Global.'
                  });
                } catch (err: any) {
                  saveDeletedFuturesPairSymbols(prevDeleted);
                  setPairs([...getAllFuturesPairs(true)]);
                  onToast?.({
                    type: 'error',
                    title: 'Gagal Memulihkan Pair Bawaan',
                    message: err?.message || getLastAtomicSaveError() || 'Sesi Admin server belum aktif.'
                  });
                }
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap bg-[#090e16] border border-[#1b2738] text-cyan-300 hover:border-cyan-400/50"
            >
              Pulihkan Bawaan
            </button>
          </div>
        </div>

        {/* Per-Pair Cards */}
        <div className="space-y-2.5">
          {filteredPairs.map((pair) => {
            const base = pair.baseSymbol.toUpperCase();
            const mode = resolveFuturesPairMode(pair, config);
            const isLocked = mode === 'locked';
            const ov = config.overrides[base];
            const isHidden = Boolean(ov?.hidden ?? pair.hidden);
            const isPopular = Boolean(ov?.isPopular ?? pair.isPopular);
            const verifiedBadge = resolveAssetVerificationBadge(pair, config);
            const liveInfo = livePrices[base];
            const currentPrice = liveInfo?.priceUsd || pair.initialPriceUsd || DEFAULT_PRICES[base]?.priceUsd || 0.01;
            const currentChange = liveInfo?.change24h ?? ov?.change24h ?? 0;
            const isPos = currentChange >= 0;

            const priceInputVal = priceDrafts[base] ?? String(currentPrice);
            const changeInputVal = changeDrafts[base] ?? String(Number(currentChange).toFixed(2));
            const feedSourceVal = feedSourceDrafts[base] ?? ov?.globalSource ?? pair.globalSource ?? 'auto';
            const feedSymbolVal = feedSymbolDrafts[base] ?? ov?.globalSymbol ?? pair.globalSymbol ?? '';

            return (
              <div
                key={pair.symbol}
                className={`p-3.5 rounded-xl border space-y-3 ${
                  isHidden
                    ? 'bg-[#090d14] border-rose-500/25 opacity-65'
                    : isLocked
                    ? 'bg-[#121620] border-amber-500/35'
                    : 'bg-[#0b111b] border-[#1c283a]'
                }`}
              >
                {/* Row 1: Identity + Price + Mode Switch */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CryptoIcon symbol={pair.baseSymbol} logoUrl={pair.logoUrl} size={34} className="rounded-full shrink-0" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-white">{pair.symbol}</span>
                        <AssetVerifiedBadge badge={verifiedBadge} size="sm" />
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 ${
                            isLocked
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                          }`}
                        >
                          {isLocked ? <Lock className="w-2.5 h-2.5" /> : <Activity className="w-2.5 h-2.5" />}
                          <span>{isLocked ? 'MANUAL' : 'LIVE GLOBAL'}</span>
                        </span>
                        {pair.isCustom && (
                          <span className="text-[10px] font-semibold text-purple-300">Kustom Dev</span>
                        )}
                        {isHidden && (
                          <span className="text-[10px] font-semibold text-rose-400">Disembunyikan</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[300px]">
                        {pair.name} · Max {pair.maxLeverage}x{pair.networkId ? ` · ${getListingNetworkLabel(pair.networkId)}` : ''} · {getFuturesGlobalFeedLabel(pair, config)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 ml-auto">
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-black text-white">{formatFuturesUsd(currentPrice)}</div>
                      <div className="text-[10px] text-slate-400 flex items-center justify-end gap-1.5">
                        <span>Vol {pair.volume24hUsd || '$1.2M'}</span>
                        <span className={isPos ? 'text-[#00d182] font-bold' : 'text-[#ff3b69] font-bold'}>
                          {isPos ? '+' : ''}{Number(currentChange).toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center bg-[#070b10] p-1 rounded-xl border border-[#1c283a] gap-1">
                      <button
                        type="button"
                        onClick={() => handleSetPairMode(pair, 'live')}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold flex items-center gap-1 transition-colors ${
                          !isLocked ? 'bg-emerald-400 text-black' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        <span>Live Global</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetPairMode(pair, 'locked')}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold flex items-center gap-1 transition-colors ${
                          isLocked ? 'bg-amber-400 text-black' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>Manual</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Row 2: Inline Manual Price Editor & Quick Adjusters + Flags */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-2 border-t border-[#182334]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center bg-[#080c13] border border-[#223147] rounded-lg px-2 py-1 gap-1">
                      <span className="text-[10px] font-mono text-slate-400 font-bold">$</span>
                      <input
                        type="number"
                        step="any"
                        value={priceInputVal}
                        onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [base]: e.target.value }))}
                        className="w-24 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center bg-[#080c13] border border-[#223147] rounded-lg px-2 py-1 gap-1">
                      <span className="text-[10px] text-slate-400 font-bold">24j:</span>
                      <input
                        type="number"
                        step="0.1"
                        value={changeInputVal}
                        onChange={(e) => setChangeDrafts((prev) => ({ ...prev, [base]: e.target.value }))}
                        className="w-14 bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
                      />
                      <span className="text-[10px] text-slate-400">%</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplyManualPrice(pair)}
                      className="px-2.5 py-1.5 bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/35 rounded-lg text-[11px] font-extrabold transition-colors"
                    >
                      Set Harga
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePullExchangeSnapshotToDraft(pair)}
                      disabled={pullingCardSym === base}
                      title="Baca harga terbaru dari bursa ke kolom draft tanpa membuka kunci Kontrol Admin"
                      className="px-2 py-1.5 bg-[#152031] hover:bg-[#1e2d44] text-cyan-300 border border-[#263a57] rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${pullingCardSym === base ? 'animate-spin' : ''}`} />
                      <span>Baca Bursa</span>
                    </button>

                    <div className="flex items-center gap-1 ml-0.5">
                      {[-5, -1, 1, 5].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleQuickAdjustPercent(pair, pct)}
                          className={`px-2 py-1.5 rounded-lg text-[10px] font-mono tabular-nums font-bold border transition-colors ${
                            pct > 0
                              ? 'bg-emerald-500/10 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300'
                              : 'bg-rose-500/10 hover:bg-rose-500/25 border-rose-500/30 text-rose-300'
                          }`}
                        >
                          {pct > 0 ? `+${pct}%` : `${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Global Feed & Toggles */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={feedSourceVal}
                      onChange={(e) =>
                        setFeedSourceDrafts((prev) => ({ ...prev, [base]: e.target.value as any }))
                      }
                      className="bg-[#080c13] border border-[#223147] rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-200 focus:outline-none focus:border-[#00f0ff]"
                    >
                      <option value="auto">Auto Global</option>
                      <option value="binance">Binance</option>
                      <option value="yahoo">Yahoo Finance</option>
                      <option value="dexscreener">DexScreener</option>
                      <option value="coingecko">CoinGecko</option>
                    </select>

                    <input
                      type="text"
                      value={feedSymbolVal}
                      onChange={(e) =>
                        setFeedSymbolDrafts((prev) => ({ ...prev, [base]: e.target.value.toUpperCase() }))
                      }
                      placeholder="Ticker feed (opsional)"
                      className="w-28 bg-[#080c13] border border-[#223147] rounded-lg px-2 py-1 text-[10px] font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
                    />

                    <button
                      type="button"
                      onClick={() => handleSavePairFeed(pair)}
                      className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#162233] hover:bg-[#1f3047] border border-[#283c58] text-cyan-300"
                    >
                      Sync Feed
                    </button>

                    {/* Verifikasi Koin untuk Trader: Off / Biru / Hijau / Emas */}
                    <div
                      className="flex items-center bg-[#080c13] border border-[#1f2c3f] rounded-lg p-0.5 gap-0.5"
                      title="Atur Centang Verifikasi Trader (Biru / Hijau / Emas)"
                    >
                      {(
                        [
                          { id: 'none', label: 'Off', activeCls: 'bg-slate-700 text-white' },
                          { id: 'blue', label: 'Biru', activeCls: 'bg-sky-500/25 border border-sky-400/50 text-sky-200' },
                          { id: 'green', label: 'Hijau', activeCls: 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200' },
                          { id: 'gold', label: 'Emas', activeCls: 'bg-amber-500/25 border border-amber-400/50 text-amber-200' }
                        ] as { id: AssetVerificationBadge; label: string; activeCls: string }[]
                      ).map((opt) => {
                        const isActive = verifiedBadge === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSetVerificationBadge(pair, opt.id)}
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 transition-colors ${
                              isActive ? opt.activeCls : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {opt.id !== 'none' && <AssetVerifiedBadge badge={opt.id} size="xs" />}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTogglePairFlag(pair, 'isPopular')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 ${
                        isPopular
                          ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                          : 'bg-[#080c13] border-[#1f2c3f] text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      <span>Populer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePairFlag(pair, 'hidden')}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 ${
                        isHidden
                          ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                          : 'bg-[#080c13] border-[#1f2c3f] text-slate-300 hover:text-white'
                      }`}
                    >
                      {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{isHidden ? 'Tampilkan' : 'Sembunyikan'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setEditingCreator(
                          editingCreator?.symbol === pair.symbol
                            ? null
                            : {
                                symbol: pair.symbol,
                                creatorWalletAddress: pair.creatorWalletAddress || '',
                                creatorFeeSharePercent: pair.creatorFeeSharePercent ?? 50
                              }
                        )
                      }
                      className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#080c13] border border-[#1f2c3f] text-slate-300 hover:text-white flex items-center gap-1"
                      title="Atur Wallet Pemilik & Bagi Hasil"
                    >
                      <Coins className="w-3 h-3 text-[#00f0ff]" />
                      <span>Pemilik</span>
                    </button>

                    {confirmDeleteSym === pair.symbol ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeletePair(pair.symbol)}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-rose-500 text-white"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSym(null)}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#162131] text-slate-300"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSym(pair.symbol)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
                        title="Hapus Pair"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Creator Revenue Share Drawer */}
                {editingCreator?.symbol === pair.symbol && (
                  <div className="p-3 bg-[#080c13] border border-[#00f0ff]/35 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>Wallet Pemilik Koin ({pair.symbol})</span>
                      <span className="text-[10px] text-emerald-400 font-mono">Bagi Hasil Real-Time</span>
                    </div>
                    <input
                      type="text"
                      value={editingCreator.creatorWalletAddress}
                      onChange={(e) =>
                        setEditingCreator({ ...editingCreator, creatorWalletAddress: e.target.value })
                      }
                      placeholder="0x... atau kosongkan untuk 100% Dev Treasury"
                      className="w-full bg-[#111926] border border-[#223147] rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                    <div className="flex items-center gap-1.5">
                      {[25, 50, 75, 100].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setEditingCreator({ ...editingCreator, creatorFeeSharePercent: pct })}
                          className={`flex-1 py-1 text-[10px] rounded font-bold border ${
                            editingCreator.creatorFeeSharePercent === pct
                              ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff]'
                              : 'bg-[#121a27] border-[#223147] text-slate-400'
                          }`}
                        >
                          {pct}% Pemilik
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingCreator(null)}
                        className="px-3 py-1 text-xs rounded-lg bg-[#162131] text-slate-300"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSavePairCreator(
                            pair.symbol,
                            editingCreator.creatorWalletAddress,
                            editingCreator.creatorFeeSharePercent
                          )
                        }
                        className="px-3.5 py-1 text-xs rounded-lg bg-[#00f0ff] text-black font-extrabold"
                      >
                        Simpan Pemilik
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {filteredPairs.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              Tidak ada pasangan futures yang cocok dengan filter Anda.
            </div>
          )}
        </div>
      </div>

      {/* Add New Pair Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSubmitNewListing}
            className="w-full max-w-lg bg-[#0d131d] border border-[#223248] rounded-2xl p-5 space-y-3.5 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1c2839] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00f0ff]" />
                <h4 className="text-sm font-black text-white">Listing Koin Futures Baru (Global / Manual)</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#172233]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Exchange Auto-Read Bar */}
            <div className="p-3 bg-[#090f18] border border-[#00f0ff]/30 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#00f0ff] flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  Baca Otomatis Token Terdaftar di Bursa
                </span>
                <span className="text-[10px] text-slate-400">Isi Simbol, Logo & Harga instan</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleLookupExchange();
                    }
                  }}
                  placeholder="Ketik simbol / kontrak (cth: UNI, AAVE, LINK, NVDA, 0x...)"
                  className="flex-1 bg-[#0d1420] border border-[#223248] rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                />
                <button
                  type="button"
                  onClick={() => handleLookupExchange()}
                  disabled={isLookingUp}
                  className="px-3.5 py-2 bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/40 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLookingUp ? 'animate-spin' : ''}`} />
                  <span>{isLookingUp ? 'Membaca...' : 'Baca Bursa'}</span>
                </button>
              </div>
              {lookupStatusMsg && (
                <div className={`text-[10px] font-mono ${lookupStatusMsg.startsWith('✓') ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {lookupStatusMsg}
                </div>
              )}
              {lookupCandidates.length > 1 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {lookupCandidates.slice(0, 4).map((cand, idx) => (
                    <button
                      key={`${cand.symbol}-${cand.globalSource}-${idx}`}
                      type="button"
                      onClick={() => applyLookupCandidate(cand)}
                      className="px-2 py-1 bg-[#111927] hover:bg-[#1a263b] border border-[#263751] rounded-lg text-[10px] text-white flex items-center gap-1.5 transition-colors"
                    >
                      <CryptoIcon symbol={cand.symbol} logoUrl={cand.logoUrl} size={16} />
                      <span className="font-bold">{cand.symbol}</span>
                      <span className="text-slate-400 font-mono">${cand.priceUsd}</span>
                      <span className="text-cyan-400 text-[9px]">{cand.globalSource}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Simbol Koin *</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required
                    placeholder="Contoh: UNI / SUI / BBCA"
                    value={addForm.baseSymbol}
                    onChange={(e) => setAddForm((prev) => ({ ...prev, baseSymbol: e.target.value.toUpperCase() }))}
                    className="flex-1 bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-[#00f0ff]"
                  />
                  {addForm.logoUrl && (
                    <CryptoIcon symbol={addForm.baseSymbol || 'TOK'} logoUrl={addForm.logoUrl} size={28} className="rounded-full shrink-0" />
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Nama Pasangan</label>
                <input
                  type="text"
                  placeholder="Uniswap Perpetual"
                  value={addForm.name}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Mode Harga</label>
                <select
                  value={addForm.initialMode}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, initialMode: e.target.value as 'live' | 'locked' }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value="locked">Kontrol Admin Saja (Manual - Direkomendasikan)</option>
                  <option value="live">Live Bursa Global (Auto)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Sumber Global</label>
                <select
                  value={addForm.globalSource}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, globalSource: e.target.value as any }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value="auto">Auto Global</option>
                  <option value="binance">Binance</option>
                  <option value="yahoo">Yahoo Finance</option>
                  <option value="dexscreener">DexScreener</option>
                  <option value="coingecko">CoinGecko</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Ticker Feed (Opsional)</label>
                <input
                  type="text"
                  placeholder="SUIUSDT / NVDA"
                  value={addForm.globalSymbol}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, globalSymbol: e.target.value.toUpperCase() }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Harga Awal (USD)</label>
                <input
                  type="number"
                  step="any"
                  value={addForm.initialPriceUsd}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, initialPriceUsd: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">24j (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={addForm.change24h}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, change24h: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Max Leverage</label>
                <select
                  value={addForm.maxLeverage}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, maxLeverage: parseInt(e.target.value, 10) }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value={10}>10x</option>
                  <option value={20}>20x</option>
                  <option value={50}>50x</option>
                  <option value={100}>100x</option>
                  <option value={125}>125x</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center justify-between gap-1.5">
                  <span>Jaringan</span>
                  {networkAutoMode ? (
                    <span className="text-[10px] font-bold text-[#00f0ff] flex items-center gap-1">
                      {isAutoDetectingNetwork && <RefreshCw className="w-2.5 h-2.5 animate-spin" />}
                      <span>{isAutoDetectingNetwork ? 'Deteksi...' : 'Auto'}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setNetworkAutoMode(true);
                        lastAutoLookupKeyRef.current = '';
                      }}
                      className="text-[10px] font-bold text-amber-300 hover:text-[#00f0ff] underline"
                    >
                      Manual · Reset Auto
                    </button>
                  )}
                </label>
                <select
                  value={normalizeListingNetworkId(addForm.networkId) || 'solana'}
                  onChange={(e) => {
                    setNetworkAutoMode(false);
                    setAddForm((prev) => ({ ...prev, networkId: e.target.value }));
                  }}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  {LISTING_NETWORK_OPTIONS.map((net) => (
                    <option key={net.id} value={net.id}>
                      {net.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Contract Address (Opsional DEX)</label>
                <input
                  type="text"
                  placeholder="0x... atau Mint"
                  value={addForm.contractAddress}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, contractAddress: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">URL Logo / Upload (Opsional)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="https://..."
                  value={addForm.logoUrl}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, logoUrl: e.target.value }))}
                  className="flex-1 bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                />
                <input ref={logoInputRef} type="file" accept="image/*" onChange={handleUploadLogo} className="hidden" />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="px-3 py-2 bg-[#162233] hover:bg-[#1e2f47] border border-[#293e5d] rounded-xl text-xs font-bold text-cyan-300 flex items-center gap-1 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="text-[11px] font-semibold text-slate-300 block">
                Centang Verifikasi Trader (Pengganti HOT)
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'Off', activeCls: 'bg-slate-700/60 border-slate-400 text-white' },
                    { id: 'blue', label: 'Biru', activeCls: 'bg-sky-500/20 border-sky-400 text-sky-200' },
                    { id: 'green', label: 'Hijau', activeCls: 'bg-emerald-500/20 border-emerald-400 text-emerald-200' },
                    { id: 'gold', label: 'Emas', activeCls: 'bg-amber-500/20 border-amber-400 text-amber-200' }
                  ] as { id: AssetVerificationBadge; label: string; activeCls: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAddForm((prev) => ({ ...prev, verificationBadge: opt.id }))}
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      addForm.verificationBadge === opt.id
                        ? opt.activeCls
                        : 'bg-[#090d14] border-[#1f2c3f] text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.id !== 'none' && <AssetVerifiedBadge badge={opt.id} size="xs" />}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={addForm.isPopular}
                  onChange={(e) => setAddForm((prev) => ({ ...prev, isPopular: e.target.checked }))}
                  className="accent-[#00f0ff]"
                />
                <span>Tampilkan di kategori Trending / Populer</span>
              </label>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-black text-xs rounded-xl"
              >
                Listing & Siarkan Pair
              </button>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2.5 bg-[#172232] text-slate-300 text-xs font-bold rounded-xl"
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
