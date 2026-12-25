import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Check,
  Clock,
  DollarSign,
  Edit3,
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
  TrendingDown,
  TrendingUp,
  Unlock,
  Upload,
  X
} from 'lucide-react';
import { StockAsset, StockMarketAdminConfig } from '../types';
import { StockLogo } from './StockLogo';
import {
  StockChartPreviewCandle,
  StockLookupCandidate,
  StockLookupDetail,
  applyStockMarketAdminConfig,
  buildUpdatedStockModeConfig,
  cacheResolvedStockLogo,
  fetchStockChartPreview,
  fetchStockLookupDetail,
  getAllStocksForAdmin,
  getStockMarketAdminConfig,
  getStockMarketUsdIdrRate,
  isValidSafeLogoUrl,
  lookupStocksFromMarket,
  normalizeStockMarketConfig,
  syncStocksFromMarketApi
} from '../services/stockMarketService';
import {
  atomicUpdateFeatureFlags,
  atomicUpdateStockMarketConfig,
  atomicSaveMarketPriceControl,
  getLastAtomicSaveError
} from '../services/adminFirestoreAtomicService';
import { getCustomPriceOverrides } from '../services/liveMarket';
import { compressImageFile } from '../services/imageCompressor';
import { NativeBridge } from '../services/nativeBridge';

const parseLocaleNumber = (raw: string | number | null | undefined): number => {
  return parseFloat(String(raw ?? '').trim().replace(',', '.'));
};

interface AdminStockMarketTabProps {
  onToast?: (opts: { type: 'success' | 'error' | 'info'; title: string; message?: string }) => void;
}

type StockFilterCategory = 'all' | 'global' | 'indonesia' | 'etf' | 'commodity' | 'locked' | 'custom';

export const AdminStockMarketTab: React.FC<AdminStockMarketTabProps> = ({ onToast }) => {
  const [config, setConfig] = useState<StockMarketAdminConfig>(() => getStockMarketAdminConfig());
  const [stocks, setStocks] = useState<StockAsset[]>(() => getAllStocksForAdmin());
  const [liveFxRate, setLiveFxRate] = useState<number>(() => getStockMarketUsdIdrRate());

  // Global form drafts
  const [feeInput, setFeeInput] = useState<string>(() => String(getStockMarketAdminConfig().tradingFeePercent ?? 0.08));
  const [maxLevInput, setMaxLevInput] = useState<string>(() => String(getStockMarketAdminConfig().maxLeverage ?? 50));
  const [fxOverrideInput, setFxOverrideInput] = useState<string>(() => {
    const val = getStockMarketAdminConfig().usdIdrOverride;
    return val && val > 1000 ? String(val) : '';
  });

  // Filters & search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterCat, setFilterCat] = useState<StockFilterCategory>('all');

  // Per-stock inline price & 24h edit drafts
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [changeDrafts, setChangeDrafts] = useState<Record<string, string>>({});

  // Sync / Save loading flags
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSyncingLive, setIsSyncingLive] = useState<boolean>(false);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  // Add / Edit Custom Stock modal
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingSymbol, setEditingSymbol] = useState<string | null>(null);
  const [customForm, setCustomForm] = useState<{
    symbol: string;
    name: string;
    fullName: string;
    region: 'global' | 'indonesia';
    category: 'stock' | 'etf' | 'commodity';
    exchange: string;
    yahooSymbol: string;
    initialMode: 'live' | 'locked';
    initialPriceNative: string;
    change24h: string;
    marketCap: string;
    volume24h: string;
    logoUrl: string;
    is24x7: boolean;
    isPopular: boolean;
  }>({
    symbol: '',
    name: '',
    fullName: '',
    region: 'global',
    category: 'stock',
    exchange: 'NASDAQ',
    yahooSymbol: '',
    initialMode: 'live',
    initialPriceNative: '100',
    change24h: '0',
    marketCap: '$50.00B',
    volume24h: '$1.20B',
    logoUrl: '',
    is24x7: true,
    isPopular: false
  });

  // Auto-read stock market lookup & live chart preview state
  const [autoQuery, setAutoQuery] = useState<string>('');
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string>('');
  const [otherRegionHint, setOtherRegionHint] = useState<'global' | 'indonesia' | null>(null);
  const [lookupCandidates, setLookupCandidates] = useState<StockLookupCandidate[]>([]);
  const [autoMeta, setAutoMeta] = useState<Partial<StockLookupDetail> | null>(null);
  const [previewCandles, setPreviewCandles] = useState<StockChartPreviewCandle[]>([]);
  const [previewTimeframe, setPreviewTimeframe] = useState<'15m' | '1H' | '4H' | '1D' | '1W'>('1D');
  const [isLoadingPreviewChart, setIsLoadingPreviewChart] = useState<boolean>(false);

  useEffect(() => {
    const refreshFromService = () => {
      const nextCfg = getStockMarketAdminConfig();
      setConfig(nextCfg);
      setStocks([...getAllStocksForAdmin()]);
      setLiveFxRate(getStockMarketUsdIdrRate());
    };
    window.addEventListener('stocks-updated', refreshFromService);
    window.addEventListener('stock-market-config-updated', refreshFromService);
    return () => {
      window.removeEventListener('stocks-updated', refreshFromService);
      window.removeEventListener('stock-market-config-updated', refreshFromService);
    };
  }, []);

  const persistConfig = async (nextCfg: StockMarketAdminConfig, msgTitle?: string, msgBody?: string) => {
    setIsSaving(true);
    try {
      const normalized = normalizeStockMarketConfig(nextCfg);
      setConfig(normalized);
      applyStockMarketAdminConfig(normalized, { saveLocal: true, resyncLive: false });
      const saved = await atomicSaveMarketPriceControl({
        stockMarketConfig: normalized,
        priceOverrides: getCustomPriceOverrides()
      });
      if (!saved) {
        throw new Error(
          getLastAtomicSaveError() || 'Server belum mengonfirmasi penyimpanan konfigurasi saham.'
        );
      }
      await atomicUpdateFeatureFlags({ stocksEnabled: normalized.enabled });
      setStocks([...getAllStocksForAdmin()]);
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2000);
      if (msgTitle && onToast) {
        onToast({ type: 'success', title: msgTitle, message: msgBody });
      }
    } catch (err: any) {
      onToast?.({
        type: 'error',
        title: 'Gagal Menyimpan Kontrol Saham',
        message: err?.message || String(err)
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleForceLiveMarketSync = async () => {
    if (isSyncingLive) return;
    NativeBridge.hapticFeedback('light');
    setIsSyncingLive(true);
    try {
      await syncStocksFromMarketApi(true);
      setStocks([...getAllStocksForAdmin()]);
      setLiveFxRate(getStockMarketUsdIdrRate());
      onToast?.({
        type: 'success',
        title: 'Harga Live Global & IDX Diperbarui',
        message: 'Semua saham mode LIVE telah disinkronkan dengan Yahoo Finance terkini.'
      });
    } finally {
      setIsSyncingLive(false);
    }
  };

  const handleSaveGlobalSettings = async () => {
    NativeBridge.hapticFeedback('medium');
    const rawFeeParsed = parseLocaleNumber(feeInput);
    const feeParsed = Number.isFinite(rawFeeParsed) && rawFeeParsed >= 0 && rawFeeParsed <= 0.5 ? rawFeeParsed : 0.08;
    const levParsed = Math.max(1, Math.min(200, Math.round(parseLocaleNumber(maxLevInput) || 50)));
    const fxParsed = parseLocaleNumber(fxOverrideInput);
    const fxOverride = Number.isFinite(fxParsed) && fxParsed > 1000 ? Math.round(fxParsed) : 0;

    const nextCfg: StockMarketAdminConfig = {
      ...config,
      tradingFeePercent: Number(feeParsed.toFixed(4)),
      maxLeverage: levParsed,
      usdIdrOverride: fxOverride,
      updatedAt: Date.now()
    };
    await persistConfig(
      nextCfg,
      'Pengaturan Market Saham Tersimpan',
      `Biaya trading ${nextCfg.tradingFeePercent}%, Max Leverage ${nextCfg.maxLeverage}x, disiarkan ke seluruh user.`
    );
  };

  const handleResetAllToLiveMarket = async () => {
    NativeBridge.hapticFeedback('medium');
    const nextOverrides: StockMarketAdminConfig['overrides'] = {};
    Object.entries(config.overrides || {}).forEach(([sym, rawOv]) => {
      const ov = rawOv as StockMarketAdminConfig['overrides'][string];
      nextOverrides[sym] = {
        symbol: sym,
        mode: 'live',
        ...(typeof ov?.is24x7 === 'boolean' ? { is24x7: ov.is24x7 } : {}),
        ...(typeof ov?.isPopular === 'boolean' ? { isPopular: ov.isPopular } : {}),
        ...(typeof ov?.hidden === 'boolean' ? { hidden: ov.hidden } : {}),
        updatedAt: Date.now()
      };
    });

    const nextCfg: StockMarketAdminConfig = {
      ...config,
      globalAutoSyncEnabled: true,
      overrides: nextOverrides,
      updatedAt: Date.now()
    };
    applyStockMarketAdminConfig(nextCfg, { saveLocal: true, resyncLive: true });
    await persistConfig(
      nextCfg,
      'Semua Saham Mengikuti Market Live!',
      'Seluruh kunci harga manual dilepas. Harga Global US & Indonesia IDX kini live mengikuti market.'
    );
    await syncStocksFromMarketApi(true);
  };

  const handleSetStockMode = async (stock: StockAsset, mode: 'live' | 'locked') => {
    NativeBridge.hapticFeedback('medium');
    const sym = stock.symbol.toUpperCase();
    const isIndo = stock.region === 'indonesia';
    const draftPrice = parseLocaleNumber(priceDrafts[sym]);
    const draftChange = parseLocaleNumber(changeDrafts[sym]);

    const manualInput = mode === 'locked'
      ? {
          ...(isIndo
            ? { priceIdr: Number.isFinite(draftPrice) && draftPrice >= 0 ? draftPrice : (stock.priceIdr || Math.round(stock.priceUsd * liveFxRate)) }
            : { priceUsd: Number.isFinite(draftPrice) && draftPrice >= 0 ? draftPrice : stock.priceUsd }),
          change24h: Number.isFinite(draftChange) ? draftChange : stock.change24h
        }
      : undefined;

    const nextCfg = buildUpdatedStockModeConfig(sym, mode, manualInput);
    if (mode === 'live') {
      setPriceDrafts((prev) => {
        const copy = { ...prev };
        delete copy[sym];
        return copy;
      });
      setChangeDrafts((prev) => {
        const copy = { ...prev };
        delete copy[sym];
        return copy;
      });
    }

    await persistConfig(
      nextCfg,
      mode === 'live' ? `${sym}: Ikuti Market Live` : `${sym}: Harga Dikunci Manual`,
      mode === 'live'
        ? `${sym} kini otomatis mengikuti harga pasar ${isIndo ? 'Indonesia (IDX)' : 'Global US'}.`
        : `${sym} dikunci pada harga kontrol Admin.`
    );
    if (mode === 'live') {
      await syncStocksFromMarketApi(true);
    }
  };

  const handleApplyManualPrice = async (stock: StockAsset) => {
    const sym = stock.symbol.toUpperCase();
    const isIndo = stock.region === 'indonesia';
    const rawP = parseLocaleNumber(priceDrafts[sym]);
    const rawC = parseLocaleNumber(changeDrafts[sym]);

    const effectivePrice = Number.isFinite(rawP) && rawP >= 0
      ? rawP
      : (isIndo ? (stock.priceIdr || Math.round(stock.priceUsd * liveFxRate)) : stock.priceUsd);
    const effectiveChange = Number.isFinite(rawC) ? rawC : stock.change24h;

    const nextCfg = buildUpdatedStockModeConfig(sym, 'locked', {
      ...(isIndo ? { priceIdr: effectivePrice } : { priceUsd: effectivePrice }),
      change24h: effectiveChange
    });

    await persistConfig(
      nextCfg,
      `Harga ${sym} Diperbarui`,
      isIndo
        ? `Harga manual ${sym} diset ke Rp${Math.round(effectivePrice).toLocaleString('id-ID')} (${effectiveChange >= 0 ? '+' : ''}${effectiveChange.toFixed(2)}%).`
        : `Harga manual ${sym} diset ke $${effectivePrice.toFixed(effectivePrice < 1 ? 4 : 2)} (${effectiveChange >= 0 ? '+' : ''}${effectiveChange.toFixed(2)}%).`
    );
  };

  const handleQuickAdjustPercent = async (stock: StockAsset, deltaPct: number) => {
    NativeBridge.hapticFeedback('light');
    const sym = stock.symbol.toUpperCase();
    const isIndo = stock.region === 'indonesia';
    const factor = 1 + deltaPct / 100;
    const nextChange = Number(((stock.change24h || 0) + deltaPct).toFixed(2));

    if (isIndo) {
      const curIdr = stock.priceIdr || Math.round(stock.priceUsd * liveFxRate);
      const nextIdr = Math.max(1, Math.round(curIdr * factor));
      setPriceDrafts((prev) => ({ ...prev, [sym]: String(nextIdr) }));
      setChangeDrafts((prev) => ({ ...prev, [sym]: String(nextChange) }));
      const nextCfg = buildUpdatedStockModeConfig(sym, 'locked', {
        priceIdr: nextIdr,
        change24h: nextChange
      });
      await persistConfig(nextCfg);
    } else {
      const nextUsd = Number(Math.max(0.0001, stock.priceUsd * factor).toFixed(stock.priceUsd < 1 ? 4 : 2));
      setPriceDrafts((prev) => ({ ...prev, [sym]: String(nextUsd) }));
      setChangeDrafts((prev) => ({ ...prev, [sym]: String(nextChange) }));
      const nextCfg = buildUpdatedStockModeConfig(sym, 'locked', {
        priceUsd: nextUsd,
        change24h: nextChange
      });
      await persistConfig(nextCfg);
    }
  };

  const handleToggleStockFlag = async (stock: StockAsset, flag: 'is24x7' | 'isPopular' | 'hidden') => {
    NativeBridge.hapticFeedback('light');
    const sym = stock.symbol.toUpperCase();
    const prevOv = config.overrides[sym] || { symbol: sym, mode: 'live' as const };
    const currentVal = flag === 'hidden' ? Boolean(prevOv.hidden) : Boolean(stock[flag]);

    const nextCfg: StockMarketAdminConfig = {
      ...config,
      updatedAt: Date.now(),
      overrides: {
        ...config.overrides,
        [sym]: {
          ...prevOv,
          symbol: sym,
          [flag]: !currentVal,
          updatedAt: Date.now()
        }
      }
    };
    await persistConfig(nextCfg);
  };

  const loadPreviewChart = async (
    sym: string,
    yahooSym: string,
    region: 'global' | 'indonesia',
    tf: '15m' | '1H' | '4H' | '1D' | '1W'
  ) => {
    if (!sym || !yahooSym) return;
    setIsLoadingPreviewChart(true);
    try {
      const candles = await fetchStockChartPreview(sym, yahooSym, region, tf);
      setPreviewCandles(candles);
    } finally {
      setIsLoadingPreviewChart(false);
    }
  };

  const applyLookupDetailToForm = (detail: StockLookupDetail) => {
    const isIndo = detail.region === 'indonesia';
    if (detail.tvSlug) {
      cacheResolvedStockLogo(detail.symbol, detail.tvSlug, true);
    } else if (detail.logoUrl && isValidSafeLogoUrl(detail.logoUrl)) {
      cacheResolvedStockLogo(detail.symbol, detail.logoUrl, false);
    }
    setAutoMeta(detail);
    setCustomForm((prev) => ({
      ...prev,
      symbol: detail.symbol,
      name: detail.name || detail.symbol,
      fullName: detail.fullName || detail.name || detail.symbol,
      region: detail.region,
      category: detail.category || 'stock',
      exchange: detail.exchange || (isIndo ? 'IDX' : 'NASDAQ'),
      yahooSymbol: detail.yahooSymbol,
      initialMode: 'live',
      initialPriceNative: String(
        isIndo
          ? (detail.priceIdr > 0 ? Math.round(detail.priceIdr) : Math.round(detail.priceUsd * liveFxRate))
          : (detail.priceUsd > 0 ? detail.priceUsd : '')
      ),
      change24h: String(Number((detail.change24h || 0).toFixed(2))),
      marketCap: detail.marketCap || (isIndo ? 'Rp0' : '$0'),
      volume24h: detail.volume24h || (isIndo ? 'Rp0' : '$0'),
      logoUrl: detail.logoUrl && isValidSafeLogoUrl(detail.logoUrl) ? detail.logoUrl : prev.logoUrl
    }));
    setPreviewCandles(Array.isArray(detail.candles) ? detail.candles : []);
    setPreviewTimeframe('1D');
    if (!detail.candles || detail.candles.length === 0) {
      void loadPreviewChart(detail.symbol, detail.yahooSymbol, detail.region, '1D');
    }
  };

  const handleSelectLookupCandidate = async (candidate: StockLookupCandidate) => {
    NativeBridge.hapticFeedback('light');
    setLookupError('');
    setLookupCandidates([]);
    setAutoQuery(`${candidate.symbol} — ${candidate.name}`);
    setIsLoadingDetail(true);
    try {
      const detail = await fetchStockLookupDetail(candidate);
      if (detail) {
        applyLookupDetailToForm(detail);
        onToast?.({
          type: 'success',
          title: `Data ${detail.symbol} Dibaca Otomatis`,
          message: `Harga, logo resmi, dan grafik live ${detail.region === 'indonesia' ? 'IDX' : detail.exchange} berhasil dimuat.`
        });
      } else {
        setLookupError('Gagal membaca harga detail saham ini. Silakan coba kandidat lain atau isi manual.');
      }
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleRunAutoLookup = async (overrideQuery?: string, overrideRegion?: 'global' | 'indonesia') => {
    const q = String(overrideQuery ?? (autoQuery || customForm.symbol || customForm.name)).trim();
    const targetRegion = overrideRegion ?? customForm.region;
    if (!q) {
      setLookupError('Ketik nama perusahaan atau kode saham terlebih dahulu.');
      setOtherRegionHint(null);
      return;
    }
    NativeBridge.hapticFeedback('light');
    setLookupError('');
    setOtherRegionHint(null);
    setIsLookingUp(true);
    try {
      const { candidates, usdIdrRate, otherRegionHint: hint } = await lookupStocksFromMarket(q, targetRegion);
      if (usdIdrRate > 1000) setLiveFxRate(usdIdrRate);
      setLookupCandidates(candidates);
      if (candidates.length === 0) {
        if (hint) {
          setOtherRegionHint(hint);
        }
        setLookupError(
          hint === 'global'
            ? `"${q}" ditemukan di bursa Global (US/NYSE/NASDAQ), bukan IDX.`
            : hint === 'indonesia'
            ? `"${q}" ditemukan di bursa Indonesia (IDX), bukan Global.`
            : targetRegion === 'indonesia'
            ? `Saham "${q}" tidak ditemukan di bursa Indonesia (IDX). Coba cek nama/ticker atau pindah ke Global.`
            : `Saham "${q}" tidak ditemukan di bursa Global (US/NYSE/NASDAQ). Coba cek nama/ticker atau pindah ke IDX.`
        );
        return;
      }
      // If exact symbol match exists, auto-fill immediately for effortless 1-click experience
      const exact = candidates.find((c) => c.symbol.toUpperCase() === q.toUpperCase());
      if (exact || candidates.length === 1) {
        await handleSelectLookupCandidate(exact || candidates[0]);
      }
    } catch (err: any) {
      setLookupError(err?.message || 'Gagal menghubungi feed data saham.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const openAddCustomStockModal = (existing?: StockAsset) => {
    setAutoQuery('');
    setLookupError('');
    setOtherRegionHint(null);
    setLookupCandidates([]);
    setAutoMeta(null);
    setPreviewCandles([]);
    setPreviewTimeframe('1D');
    if (existing) {
      const isIndo = existing.region === 'indonesia';
      setEditingSymbol(existing.symbol);
      const existingLogo = existing.logoUrl || '';
      const ySym = existing.yahooSymbol || (isIndo ? `${existing.symbol}.JK` : existing.symbol);
      setCustomForm({
        symbol: existing.symbol,
        name: existing.name,
        fullName: existing.fullName,
        region: existing.region === 'indonesia' ? 'indonesia' : 'global',
        category: existing.category,
        exchange: existing.exchange || (isIndo ? 'IDX' : 'NASDAQ'),
        yahooSymbol: ySym,
        initialMode: config.overrides[existing.symbol]?.mode === 'locked' ? 'locked' : 'live',
        initialPriceNative: String(isIndo ? (existing.priceIdr || Math.round(existing.priceUsd * liveFxRate)) : existing.priceUsd),
        change24h: String(existing.change24h || 0),
        marketCap: existing.marketCap || '$10.00B',
        volume24h: existing.volume24h || '$500.00M',
        logoUrl: existingLogo,
        is24x7: existing.is24x7,
        isPopular: Boolean(existing.isPopular)
      });
      void loadPreviewChart(existing.symbol, ySym, isIndo ? 'indonesia' : 'global', '1D');
      if (existingLogo.startsWith('data:image/') && typeof window !== 'undefined') {
        const probe = new Image();
        probe.onload = () => {
          if (probe.naturalWidth <= 8 || probe.naturalHeight <= 8) {
            setCustomForm((prev) => (prev.logoUrl === existingLogo ? { ...prev, logoUrl: '' } : prev));
          }
        };
        probe.onerror = () => {
          setCustomForm((prev) => (prev.logoUrl === existingLogo ? { ...prev, logoUrl: '' } : prev));
        };
        probe.src = existingLogo;
      }
    } else {
      const defaultRegion: 'global' | 'indonesia' = filterCat === 'global' ? 'global' : 'indonesia';
      setEditingSymbol(null);
      setCustomForm({
        symbol: '',
        name: '',
        fullName: '',
        region: defaultRegion,
        category: 'stock',
        exchange: defaultRegion === 'indonesia' ? 'IDX' : 'NASDAQ',
        yahooSymbol: '',
        initialMode: 'live',
        initialPriceNative: '',
        change24h: '0',
        marketCap: '',
        volume24h: '',
        logoUrl: '',
        is24x7: true,
        isPopular: true
      });
    }
    setIsAddModalOpen(true);
  };

  const handleSaveCustomStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const sym = customForm.symbol.toUpperCase().replace(/[^A-Z0-9._-]/g, '').trim();
    if (!sym || !customForm.name.trim()) {
      onToast?.({ type: 'error', title: 'Simbol & Nama Wajib Diisi', message: 'Gunakan fitur Baca Otomatis di atas atau isi simbol & nama.' });
      return;
    }

    const cleanedLogo = customForm.logoUrl.trim();
    if (cleanedLogo && !isValidSafeLogoUrl(cleanedLogo)) {
      onToast?.({ type: 'error', title: 'URL Logo Tidak Valid', message: 'Gunakan URL https:// atau unggah gambar PNG/JPG/WEBP.' });
      return;
    }

    const isIndo = customForm.region === 'indonesia';
    const rawNative = parseFloat(customForm.initialPriceNative) || (isIndo ? 1000 : 100);
    const priceIdr = isIndo ? Math.max(1, Math.round(rawNative)) : Math.max(1, Math.round(rawNative * liveFxRate));
    const priceUsd = isIndo ? Number(Math.max(0.0001, rawNative / liveFxRate).toFixed(4)) : Number(rawNative.toFixed(rawNative < 1 ? 4 : 2));
    const change24h = parseFloat(customForm.change24h) || 0;
    const yahooSym = customForm.yahooSymbol.trim() || (isIndo && !sym.includes('.') ? `${sym}.JK` : sym);

    if (autoMeta?.tvSlug) {
      cacheResolvedStockLogo(sym, autoMeta.tvSlug, true);
    } else if (cleanedLogo) {
      cacheResolvedStockLogo(sym, cleanedLogo, false);
    }

    const newStock: StockAsset = {
      symbol: sym,
      name: customForm.name.trim(),
      fullName: customForm.fullName.trim() || customForm.name.trim(),
      category: customForm.category,
      region: customForm.region,
      exchange: customForm.exchange.trim() || (isIndo ? 'IDX' : 'NASDAQ'),
      yahooSymbol: yahooSym,
      priceUsd,
      ...(isIndo ? { priceIdr } : {}),
      change24h,
      changeUsd: Number(((priceUsd * change24h) / 100).toFixed(priceUsd < 1 ? 4 : 2)),
      volume24h: customForm.volume24h.trim() || autoMeta?.volume24h || (isIndo ? 'Rp0' : '$0'),
      volumeRawUsd: autoMeta?.volumeRawUsd || 0,
      high24h: autoMeta?.high24h || Number((priceUsd * 1.02).toFixed(priceUsd < 1 ? 4 : 2)),
      low24h: autoMeta?.low24h || Number((priceUsd * 0.98).toFixed(priceUsd < 1 ? 4 : 2)),
      week52High: autoMeta?.week52High || Number((priceUsd * 1.25).toFixed(priceUsd < 1 ? 4 : 2)),
      week52Low: autoMeta?.week52Low || Number((priceUsd * 0.72).toFixed(priceUsd < 1 ? 4 : 2)),
      marketCap: customForm.marketCap.trim() || autoMeta?.marketCap || (isIndo ? 'Rp0' : '$0'),
      sharesOutstanding: autoMeta?.sharesOutstanding || '—',
      ...(autoMeta?.peRatio ? { peRatio: autoMeta.peRatio } : {}),
      ...(autoMeta?.eps !== undefined ? { eps: autoMeta.eps } : {}),
      ...(autoMeta?.dividendYield ? { dividendYield: autoMeta.dividendYield } : {}),
      ...(autoMeta?.beta ? { beta: autoMeta.beta } : {}),
      is24x7: customForm.is24x7,
      isPopular: customForm.isPopular,
      isCustom: true,
      logoBgColor: isIndo ? '#0f3d2e' : '#0b2545',
      ...(cleanedLogo ? { logoUrl: cleanedLogo } : {}),
      turnoverRank: (config.customStocks?.length || 0) + 100
    };

    const existingCustom = (config.customStocks || []).filter((s) => s.symbol.toUpperCase() !== sym);
    const nextOverrides = { ...config.overrides };
    nextOverrides[sym] = {
      ...(nextOverrides[sym] || { symbol: sym }),
      symbol: sym,
      mode: customForm.initialMode,
      is24x7: customForm.is24x7,
      isPopular: customForm.isPopular,
      ...(customForm.initialMode === 'locked'
        ? {
            manualPriceUsd: priceUsd,
            ...(isIndo ? { manualPriceIdr: priceIdr } : {}),
            change24h
          }
        : {}),
      updatedAt: Date.now()
    };

    const nextCfg: StockMarketAdminConfig = {
      ...config,
      customStocks: [newStock, ...existingCustom],
      overrides: nextOverrides,
      updatedAt: Date.now()
    };

    setIsAddModalOpen(false);
    await persistConfig(
      nextCfg,
      editingSymbol ? `Saham ${sym} Diperbarui` : `Saham Baru ${sym} Ditambahkan!`,
      customForm.initialMode === 'live'
        ? `Terhubung ke feed pasar ${isIndo ? 'Indonesia (IDX)' : 'Global'} (${yahooSym}) lengkap dengan harga, logo & grafik.`
        : `Ditambahkan dengan harga manual terkunci.`
    );
    if (customForm.initialMode === 'live') {
      await syncStocksFromMarketApi(true);
    }
  };

  const handleDeleteCustomStock = async (symbol: string) => {
    NativeBridge.hapticFeedback('medium');
    const sym = symbol.toUpperCase();
    const nextCustom = (config.customStocks || []).filter((s) => s.symbol.toUpperCase() !== sym);
    const nextOverrides = { ...config.overrides };
    delete nextOverrides[sym];

    const nextCfg: StockMarketAdminConfig = {
      ...config,
      customStocks: nextCustom,
      overrides: nextOverrides,
      updatedAt: Date.now()
    };
    await persistConfig(nextCfg, `Saham Kustom ${sym} Dihapus`);
  };

  const handleUploadCustomLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 200, 200, 0.88);
      setCustomForm((prev) => ({ ...prev, logoUrl: compressed }));
    } catch {
      onToast?.({ type: 'error', title: 'Gagal memproses gambar logo' });
    } finally {
      e.target.value = '';
    }
  };

  const stats = useMemo(() => {
    let globalCount = 0;
    let indoCount = 0;
    let lockedCount = 0;
    let hiddenCount = 0;
    let customCount = 0;
    stocks.forEach((s) => {
      const sym = s.symbol.toUpperCase();
      if (s.region === 'indonesia') indoCount++;
      else globalCount++;
      if (config.overrides[sym]?.mode === 'locked') lockedCount++;
      if (config.overrides[sym]?.hidden) hiddenCount++;
      if (s.isCustom) customCount++;
    });
    return {
      total: stocks.length,
      globalCount,
      indoCount,
      lockedCount,
      liveCount: stocks.length - lockedCount,
      hiddenCount,
      customCount
    };
  }, [stocks, config.overrides]);

  const filteredStocks = useMemo(() => {
    return stocks.filter((s) => {
      const sym = s.symbol.toUpperCase();
      const ov = config.overrides[sym];
      if (filterCat === 'global' && s.region === 'indonesia') return false;
      if (filterCat === 'indonesia' && s.region !== 'indonesia') return false;
      if (filterCat === 'etf' && s.category !== 'etf') return false;
      if (filterCat === 'commodity' && s.category !== 'commodity') return false;
      if (filterCat === 'locked' && ov?.mode !== 'locked') return false;
      if (filterCat === 'custom' && !s.isCustom) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          s.symbol.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [stocks, config.overrides, filterCat, searchQuery]);

  return (
    <div className="space-y-4">
      {/* 1. HEADER & MASTER SWITCHES */}
      <div className="bg-gradient-to-br from-[#101927] via-[#131e2e] to-[#0c141f] border border-[#22324a] rounded-3xl p-4 space-y-4 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1c283a] pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-400 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white flex flex-wrap items-center gap-2">
                <span>Kontrol Market Saham (Global US & Indonesia IDX)</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                    config.globalAutoSyncEnabled
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                  }`}
                >
                  {config.globalAutoSyncEnabled ? '🟢 SYNC GLOBAL & IDX AKTIF' : '⏸️ AUTO-SYNC DIJEDA'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Saham dengan mode <strong className="text-emerald-300">LIVE</strong> otomatis mengikuti harga bursa Global (NASDAQ/NYSE/ETF) & Indonesia (BEI/IDX `.JK`). Kunci manual kapan saja per aset.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleForceLiveMarketSync}
              disabled={isSyncingLive}
              className="px-3 py-2 bg-[#172334] hover:bg-[#1f2f46] border border-[#2a3f5e] text-cyan-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin' : ''}`} />
              <span>{isSyncingLive ? 'Menarik...' : 'Sync Market Live'}</span>
            </button>

            <button
              type="button"
              onClick={() => openAddCustomStockModal()}
              className="px-3.5 py-2 bg-gradient-to-r from-[#00f0ff] to-[#00a8ff] hover:opacity-95 text-black text-xs font-black rounded-xl flex items-center gap-1.5 shadow-md shadow-[#00f0ff]/20 transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>Tambah Saham</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <div className="bg-[#0b111a] border border-[#1a2637] rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Total Aset Saham</div>
            <div className="text-base font-black text-white font-mono mt-0.5">{stats.total}</div>
          </div>
          <div className="bg-[#0b111a] border border-[#1a2637] rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Global US / ETF</div>
            <div className="text-base font-black text-cyan-300 font-mono mt-0.5">{stats.globalCount}</div>
          </div>
          <div className="bg-[#0b111a] border border-[#1a2637] rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Indonesia (IDX)</div>
            <div className="text-base font-black text-emerald-300 font-mono mt-0.5">{stats.indoCount}</div>
          </div>
          <div className="bg-[#0b111a] border border-[#1a2637] rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Mode Live Market</div>
            <div className="text-base font-black text-emerald-400 font-mono mt-0.5">{stats.liveCount}</div>
          </div>
          <div className="bg-[#0b111a] border border-[#1a2637] rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Terkunci Manual</div>
            <div className="text-base font-black text-amber-300 font-mono mt-0.5">{stats.lockedCount}</div>
          </div>
          <div className="bg-[#0b111a] border border-[#1a2637] rounded-2xl p-2.5">
            <div className="text-[10px] text-slate-400">Kurs USD / IDR</div>
            <div className="text-sm font-black text-white font-mono mt-1">
              Rp{liveFxRate.toLocaleString('id-ID')}
            </div>
          </div>
        </div>

        {/* Global Control Parameters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="p-3 bg-[#0c131d] border border-[#1d2b3e] rounded-2xl flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <span>Aktifkan Tab Market Saham</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${config.enabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                  {config.enabled ? 'AKTIF' : 'NONAKTIF'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Menampilkan menu & trading Saham 24x7 (US/ETF/IDX) ke seluruh pengguna.
              </p>
            </div>
            <button
              type="button"
              onClick={() => persistConfig({ ...config, enabled: !config.enabled, updatedAt: Date.now() })}
              className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${config.enabled ? 'bg-[#00f0ff]' : 'bg-slate-700'}`}
            >
              <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${config.enabled ? 'left-6' : 'left-0.5'}`} />
            </button>
          </div>

          <div className="p-3 bg-[#0c131d] border border-[#1d2b3e] rounded-2xl flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <span>Ikuti Harga Pasar Global & IDX</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${config.globalAutoSyncEnabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                  {config.globalAutoSyncEnabled ? 'AUTO LIVE' : 'MANUAL'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Otomatis polling harga bursa dunia & IDX setiap 15 detik untuk aset non-locked.
              </p>
            </div>
            <button
              type="button"
              onClick={() => persistConfig({ ...config, globalAutoSyncEnabled: !config.globalAutoSyncEnabled, updatedAt: Date.now() })}
              className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${config.globalAutoSyncEnabled ? 'bg-emerald-400' : 'bg-slate-700'}`}
            >
              <span className={`w-5 h-5 rounded-full bg-white transition-transform block absolute top-0.5 ${config.globalAutoSyncEnabled ? 'left-6' : 'left-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Trading Fee, Max Leverage & FX Override */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end bg-[#0c131d] border border-[#1d2b3e] rounded-2xl p-3">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-300">Biaya Trading Saham (%) <span className="text-slate-500 font-normal">≤0.5</span></label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="0.5"
              value={feeInput}
              onChange={(e) => setFeeInput(e.target.value)}
              className="w-full bg-[#131d2c] border border-[#23334a] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-300">Max Leverage Perps (x)</label>
            <input
              type="number"
              step="1"
              min="1"
              max="200"
              value={maxLevInput}
              onChange={(e) => setMaxLevInput(e.target.value)}
              className="w-full bg-[#131d2c] border border-[#23334a] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-300">
              Override Kurs IDR (0 = Live)
            </label>
            <input
              type="number"
              step="50"
              min="0"
              placeholder="Contoh: 16500 (kosong = live)"
              value={fxOverrideInput}
              onChange={(e) => setFxOverrideInput(e.target.value)}
              className="w-full bg-[#131d2c] border border-[#23334a] rounded-xl px-3 py-2 text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveGlobalSettings}
              disabled={isSaving}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                savedFeedback
                  ? 'bg-emerald-400 text-black'
                  : 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black'
              }`}
            >
              {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : savedFeedback ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>{savedFeedback ? 'Tersimpan!' : 'Simpan Global'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetAllToLiveMarket}
              title="Lepas semua kunci harga manual & ikuti Market Live"
              className="p-2 bg-[#162233] hover:bg-[#1e2e45] border border-[#273a56] text-amber-300 rounded-xl transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. FILTER BAR & SEARCH */}
      <div className="bg-[#111722] border border-[#1e2736] rounded-3xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode saham atau nama emiten (QQQ, NVDA, BBCA, BBRI, GOTO...)"
              className="w-full bg-[#0a0f17] border border-[#202c3d] rounded-2xl py-2.5 pl-10 pr-8 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'all', label: `Semua (${stocks.length})` },
                { id: 'global', label: `US Global (${stats.globalCount})` },
                { id: 'indonesia', label: `IDX Indo (${stats.indoCount})` },
                { id: 'etf', label: 'ETFs' },
                { id: 'commodity', label: 'Komoditas' },
                { id: 'locked', label: `Manual (${stats.lockedCount})` },
                { id: 'custom', label: `Kustom (${stats.customCount})` }
              ] as { id: StockFilterCategory; label: string }[]
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterCat(chip.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all border ${
                  filterCat === chip.id
                    ? 'bg-[#00f0ff]/15 border-[#00f0ff]/50 text-[#00f0ff]'
                    : 'bg-[#0b1018] border-[#1c2636] text-slate-400 hover:text-white'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3. PER-STOCK CONTROL LIST (Separating Global & IDX cleanly) */}
        {(() => {
          const renderStockCard = (stock: StockAsset) => {
            const sym = stock.symbol.toUpperCase();
            const ov = config.overrides[sym];
            const isLocked = ov?.mode === 'locked';
            const isHidden = Boolean(ov?.hidden);
            const isIndo = stock.region === 'indonesia';
            const displayIdr = stock.priceIdr || Math.round(stock.priceUsd * liveFxRate);
            const isPos = stock.change24h >= 0;
            const currentNativeInputVal = priceDrafts[sym] ?? String(isIndo ? displayIdr : stock.priceUsd);
            const currentChangeInputVal = changeDrafts[sym] ?? String(Number(stock.change24h || 0).toFixed(2));

            return (
              <div
                key={sym}
                className={`p-3.5 rounded-2xl border transition-all space-y-3 ${
                  isHidden
                    ? 'bg-[#090d14] border-rose-500/25 opacity-65'
                    : isLocked
                    ? 'bg-[#151821] border-amber-500/35'
                    : 'bg-[#0d141e] border-[#1d2a3d]'
                }`}
              >
                {/* Top Row: Stock Identity + Live Price + Mode Switch */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StockLogo symbol={stock.symbol} logoUrl={stock.logoUrl} size={36} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-white">{stock.symbol}</span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded font-mono ${
                            isIndo
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                          }`}
                        >
                          {stock.exchange || (isIndo ? 'IDX' : 'US')}
                        </span>
                        {stock.isCustom && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                            KUSTOM
                          </span>
                        )}
                        <span
                          className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded flex items-center gap-1 ${
                            isLocked
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {isLocked ? <Lock className="w-2.5 h-2.5" /> : <Activity className="w-2.5 h-2.5" />}
                          <span>{isLocked ? 'MANUAL LOCKED' : 'LIVE MARKET'}</span>
                        </span>
                        {isHidden && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            DISEMBUNYIKAN
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[230px]">
                        {stock.fullName || stock.name}
                      </div>
                    </div>
                  </div>

                  {/* Current Price & Dual Conversion + Mode Toggle Buttons */}
                  <div className="flex flex-wrap items-center gap-3 ml-auto">
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-black text-white">
                        {isIndo
                          ? `Rp${displayIdr.toLocaleString('id-ID')}`
                          : `$${stock.priceUsd < 1 ? stock.priceUsd.toFixed(4) : stock.priceUsd.toFixed(2)}`}
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center justify-end gap-1.5">
                        <span>
                          {isIndo
                            ? `$${stock.priceUsd.toFixed(stock.priceUsd < 1 ? 4 : 2)}`
                            : `Rp${displayIdr.toLocaleString('id-ID')}`}
                        </span>
                        <span className={isPos ? 'text-[#00d182] font-bold' : 'text-[#ff3b69] font-bold'}>
                          {isPos ? '+' : ''}{Number(stock.change24h || 0).toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center bg-[#080c12] p-1 rounded-xl border border-[#1d2a3d] gap-1">
                      <button
                        type="button"
                        onClick={() => handleSetStockMode(stock, 'live')}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold flex items-center gap-1 transition-all ${
                          !isLocked
                            ? 'bg-emerald-400 text-black shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        <span>Live Market</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetStockMode(stock, 'locked')}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold flex items-center gap-1 transition-all ${
                          isLocked
                            ? 'bg-amber-400 text-black shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>Manual</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Price Control + Quick % + Toggles */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2 border-t border-[#182334]">
                  {/* Manual Price + 24h Input + Apply */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center bg-[#090e16] border border-[#223147] rounded-xl px-2.5 py-1.5 gap-1.5">
                      <span className="text-[10px] font-mono text-slate-400 font-bold">
                        {isIndo ? 'Rp' : '$'}
                      </span>
                      <input
                        type="number"
                        step={isIndo ? '1' : '0.01'}
                        value={currentNativeInputVal}
                        onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [sym]: e.target.value }))}
                        className="w-24 bg-transparent text-xs font-mono text-white focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center bg-[#090e16] border border-[#223147] rounded-xl px-2.5 py-1.5 gap-1">
                      <span className="text-[10px] text-slate-400 font-bold">24j:</span>
                      <input
                        type="number"
                        step="0.1"
                        value={currentChangeInputVal}
                        onChange={(e) => setChangeDrafts((prev) => ({ ...prev, [sym]: e.target.value }))}
                        className="w-14 bg-transparent text-xs font-mono text-white focus:outline-none"
                      />
                      <span className="text-[10px] text-slate-400">%</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplyManualPrice(stock)}
                      className="px-3 py-1.5 bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/35 rounded-xl text-[11px] font-extrabold transition-all"
                    >
                      Set Harga
                    </button>

                    <div className="flex items-center gap-1 ml-1">
                      {[-5, -1, 1, 5].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleQuickAdjustPercent(stock, pct)}
                          className={`px-2 py-1.5 rounded-lg text-[10px] font-mono font-bold border transition-all active:scale-95 ${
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

                  {/* Quick Flags & Custom Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleStockFlag(stock, 'is24x7')}
                      className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border flex items-center gap-1 transition-all ${
                        stock.is24x7
                          ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                          : 'bg-[#090e16] border-[#1f2c3f] text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      <span>24x7</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleStockFlag(stock, 'isPopular')}
                      className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border flex items-center gap-1 transition-all ${
                        stock.isPopular
                          ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                          : 'bg-[#090e16] border-[#1f2c3f] text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Star className="w-3 h-3" />
                      <span>Populer</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleStockFlag(stock, 'hidden')}
                      className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border flex items-center gap-1 transition-all ${
                        isHidden
                          ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                          : 'bg-[#090e16] border-[#1f2c3f] text-slate-300 hover:text-white'
                      }`}
                    >
                      {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{isHidden ? 'Tampilkan' : 'Sembunyikan'}</span>
                    </button>

                    {stock.isCustom && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAddCustomStockModal(stock)}
                          className="p-1.5 rounded-xl bg-[#162131] hover:bg-[#1f2e45] text-slate-300 hover:text-white border border-[#24354d]"
                          title="Edit saham kustom"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomStock(stock.symbol)}
                          className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
                          title="Hapus saham kustom"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          };

          const globalList = filteredStocks.filter((s) => s.region !== 'indonesia');
          const indoList = filteredStocks.filter((s) => s.region === 'indonesia');
          const showSeparated = filterCat === 'all' || filterCat === 'locked' || filterCat === 'custom';

          if (filteredStocks.length === 0) {
            return (
              <div className="py-10 text-center text-xs text-slate-500">
                Tidak ada saham yang cocok dengan filter pencarian Anda.
              </div>
            );
          }

          if (!showSeparated) {
            return <div className="space-y-2.5">{filteredStocks.map(renderStockCard)}</div>;
          }

          return (
            <div className="space-y-5">
              {globalList.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1 border-b border-[#1c293c] pb-1.5">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-300">
                      <Globe className="w-3.5 h-3.5" />
                      <span>Saham Global (US / ETF / Komoditas)</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{globalList.length} aset · USD</span>
                  </div>
                  {globalList.map(renderStockCard)}
                </div>
              )}

              {indoList.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1 border-b border-[#183129] pb-1.5">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span>Saham Indonesia (IDX / BEI)</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{indoList.length} emiten · IDR</span>
                  </div>
                  {indoList.map(renderStockCard)}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* 4. ADD / EDIT CUSTOM STOCK MODAL (AUTO-READ PRICE, LOGO & CHART) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveCustomStock}
            className="w-full max-w-lg bg-[#0d131d] border border-[#223248] rounded-3xl p-5 space-y-3.5 max-h-[92vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1c2839] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00f0ff]" />
                <h4 className="text-sm font-black text-white">
                  {editingSymbol ? `Edit Saham ${editingSymbol}` : 'Tambah Saham Baru'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-[#172233]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* AUTO-READ STOCK BY NAME / TICKER */}
            <div className="bg-[#09111b] border border-[#1d344a] rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#00f0ff] flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  <span>Baca Otomatis dari Pasar (Harga, Logo & Grafik)</span>
                </span>
                {(isLookingUp || isLoadingDetail) && (
                  <RefreshCw className="w-3.5 h-3.5 text-[#00f0ff] animate-spin" />
                )}
              </div>

              {/* Region Selector First so IDX & Global stay cleanly separated */}
              <div className="grid grid-cols-2 gap-1.5 bg-[#060a10] p-1 rounded-xl border border-[#1b293b]">
                <button
                  type="button"
                  disabled={Boolean(editingSymbol)}
                  onClick={() => {
                    setCustomForm((prev) => ({
                      ...prev,
                      region: 'indonesia',
                      exchange: 'IDX',
                      yahooSymbol: prev.symbol && !prev.symbol.includes('.') ? `${prev.symbol}.JK` : prev.yahooSymbol
                    }));
                    setLookupCandidates([]);
                    setLookupError('');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-all ${
                    customForm.region === 'indonesia'
                      ? 'bg-emerald-500 text-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Indonesia (IDX / BEI)
                </button>
                <button
                  type="button"
                  disabled={Boolean(editingSymbol)}
                  onClick={() => {
                    setCustomForm((prev) => ({
                      ...prev,
                      region: 'global',
                      exchange: prev.exchange === 'IDX' ? 'NASDAQ' : prev.exchange,
                      yahooSymbol: prev.yahooSymbol.endsWith('.JK') ? prev.yahooSymbol.replace(/\.JK$/i, '') : prev.yahooSymbol
                    }));
                    setLookupCandidates([]);
                    setLookupError('');
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold transition-all ${
                    customForm.region === 'global'
                      ? 'bg-[#00f0ff] text-black shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Global (US / NASDAQ / NYSE)
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={autoQuery}
                  onChange={(e) => {
                    setAutoQuery(e.target.value);
                    if (lookupError) setLookupError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleRunAutoLookup();
                    }
                  }}
                  placeholder={
                    customForm.region === 'indonesia'
                      ? 'Ketik nama/kode IDX: BUMI, Telkom, BBCA, ANTM...'
                      : 'Ketik nama/kode Global: NFLX, Tesla, Apple, Palantir...'
                  }
                  className="flex-1 min-w-0 bg-[#05080d] border border-[#22354c] rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                />
                <button
                  type="button"
                  disabled={isLookingUp || isLoadingDetail}
                  onClick={() => void handleRunAutoLookup()}
                  className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#00a8ff] text-black text-xs font-black shrink-0 disabled:opacity-60 flex items-center gap-1"
                >
                  {isLookingUp ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Baca</span>
                </button>
              </div>

              {lookupError && (
                <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-2.5 py-2 space-y-1.5">
                  <div>{lookupError}</div>
                  {otherRegionHint && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomForm((prev) => ({
                          ...prev,
                          region: otherRegionHint,
                          exchange: otherRegionHint === 'indonesia' ? 'IDX' : 'NASDAQ'
                        }));
                        setOtherRegionHint(null);
                        setLookupError('');
                        void handleRunAutoLookup(autoQuery, otherRegionHint);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#00f0ff]/15 border border-[#00f0ff]/40 text-[#00f0ff] font-bold text-[10px] hover:bg-[#00f0ff]/25 transition-colors"
                    >
                      {otherRegionHint === 'global'
                        ? 'Pindah & Baca di Global (US / NASDAQ / NYSE)'
                        : 'Pindah & Baca di Indonesia (IDX / BEI)'}
                    </button>
                  )}
                </div>
              )}

              {lookupCandidates.length > 0 && (
                <div className="max-h-52 overflow-y-auto divide-y divide-[#172333] bg-[#060a10] border border-[#1d2e42] rounded-xl">
                  {lookupCandidates.map((cand) => {
                    const isIndoCand = cand.region === 'indonesia';
                    const isPos = (cand.change24h || 0) >= 0;
                    return (
                      <button
                        key={`${cand.region}:${cand.exchange}:${cand.symbol}`}
                        type="button"
                        onClick={() => void handleSelectLookupCandidate(cand)}
                        className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#111d2b] transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <StockLogo symbol={cand.symbol} logoUrl={cand.logoUrl} size={28} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-white">{cand.symbol}</span>
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded font-mono ${isIndoCand ? 'bg-emerald-500/15 text-emerald-300' : 'bg-cyan-500/15 text-cyan-300'}`}>
                                {cand.exchange}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[190px]">
                              {cand.fullName}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <div className="text-xs font-bold text-white">
                            {isIndoCand
                              ? cand.priceIdr > 0 ? `Rp${Math.round(cand.priceIdr).toLocaleString('id-ID')}` : '—'
                              : cand.priceUsd > 0 ? `$${cand.priceUsd.toFixed(cand.priceUsd < 1 ? 4 : 2)}` : '—'}
                          </div>
                          {cand.priceUsd > 0 && (
                            <div className={`text-[10px] font-bold ${isPos ? 'text-[#00d182]' : 'text-[#ff3b69]'}`}>
                              {isPos ? '+' : ''}{Number(cand.change24h || 0).toFixed(2)}%
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Live Market Chart Preview */}
              {(previewCandles.length > 0 || isLoadingPreviewChart || customForm.symbol) && (
                <div className="bg-[#060a10] border border-[#1a293b] rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <StockLogo symbol={customForm.symbol || '?'} logoUrl={customForm.logoUrl.trim() || undefined} size={26} />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {customForm.symbol || '—'} · {customForm.name || 'Preview Pasar'}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {customForm.region === 'indonesia'
                            ? `IDX · Rp${(parseFloat(customForm.initialPriceNative) || 0).toLocaleString('id-ID')}`
                            : `${customForm.exchange || 'US'} · $${Number(customForm.initialPriceNative || 0).toFixed(2)}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {([
                        { key: '15m' as const, label: '15m' },
                        { key: '1H' as const, label: '1j' },
                        { key: '4H' as const, label: '4j' },
                        { key: '1D' as const, label: '1H' },
                        { key: '1W' as const, label: '1M' }
                      ]).map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setPreviewTimeframe(item.key);
                            const ySym = customForm.yahooSymbol.trim() || (customForm.region === 'indonesia' && !customForm.symbol.includes('.') && !customForm.symbol.startsWith('^') ? `${customForm.symbol}.JK` : customForm.symbol);
                            void loadPreviewChart(customForm.symbol, ySym, customForm.region, item.key);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono ${
                            previewTimeframe === item.key
                              ? 'bg-[#00f0ff] text-black'
                              : 'bg-[#101824] text-slate-400 hover:text-white'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isLoadingPreviewChart ? (
                    <div className="h-20 flex items-center justify-center text-[10px] text-slate-400 gap-1.5">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>Memuat grafik {previewTimeframe === '1H' ? '1j' : previewTimeframe === '4H' ? '4j' : previewTimeframe === '1D' ? '1H' : previewTimeframe === '1W' ? '1M' : previewTimeframe}...</span>
                    </div>
                  ) : previewCandles.length >= 2 ? (
                    (() => {
                      const closes = previewCandles.map((c) => c.close);
                      const min = Math.min(...closes);
                      const max = Math.max(...closes);
                      const span = Math.max(max - min, min * 0.001, 1e-6);
                      const w = 360;
                      const h = 72;
                      const pts = closes.map((val, idx) => {
                        const x = (idx / Math.max(1, closes.length - 1)) * w;
                        const y = h - 6 - ((val - min) / span) * (h - 12);
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      });
                      const isUp = closes[closes.length - 1] >= closes[0];
                      const stroke = isUp ? '#00d182' : '#ff3b69';
                      const areaPath = `M 0,${h} L ${pts.join(' L ')} L ${w},${h} Z`;
                      const linePath = `M ${pts.join(' L ')}`;
                      return (
                        <div className="relative h-20 w-full">
                          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
                            <defs>
                              <linearGradient id="stockPreviewGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
                                <stop offset="100%" stopColor={stroke} stopOpacity="0.02" />
                              </linearGradient>
                            </defs>
                            <path d={areaPath} fill="url(#stockPreviewGrad)" />
                            <path d={linePath} fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
                          </svg>
                          <div className="absolute bottom-0 right-1 text-[9px] font-mono text-slate-400">
                            {previewCandles.length} candle live · Yahoo Finance
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="h-12 flex items-center justify-center gap-2 text-[10px] text-slate-400">
                      <span>{customForm.symbol ? 'Grafik belum tersedia.' : 'Pilih saham di atas untuk menampilkan grafik pasar langsung.'}</span>
                      {customForm.symbol && (
                        <button
                          type="button"
                          onClick={() => {
                            const ySym = customForm.yahooSymbol.trim() || (customForm.region === 'indonesia' && !customForm.symbol.includes('.') && !customForm.symbol.startsWith('^') ? `${customForm.symbol}.JK` : customForm.symbol);
                            void loadPreviewChart(customForm.symbol, ySym, customForm.region, previewTimeframe);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#101824] hover:bg-[#1a293b] text-[#00f0ff] border border-[#00f0ff]/30 font-semibold"
                        >
                          <RefreshCw className="w-2.5 h-2.5" />
                          Muat Ulang
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Kode Simbol *</label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingSymbol)}
                  placeholder="Contoh: BUMI / NFLX"
                  value={customForm.symbol}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, symbol: e.target.value.toUpperCase() }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white font-mono uppercase focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Wilayah Bursa *</label>
                <select
                  value={customForm.region}
                  onChange={(e) => {
                    const reg = e.target.value as 'global' | 'indonesia';
                    setCustomForm((prev) => ({
                      ...prev,
                      region: reg,
                      exchange: reg === 'indonesia' ? 'IDX' : 'NASDAQ'
                    }));
                  }}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value="indonesia">Indonesia (IDX / BEI)</option>
                  <option value="global">Global (US / NASDAQ / NYSE)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Nama Tampilan *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bumi Resources"
                  value={customForm.name}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Kategori Aset</label>
                <select
                  value={customForm.category}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, category: e.target.value as any }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value="stock">Saham (Stock)</option>
                  <option value="etf">ETF</option>
                  <option value="commodity">Komoditas</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Nama Perusahaan Lengkap</label>
                <input
                  type="text"
                  placeholder="PT Bumi Resources Tbk"
                  value={customForm.fullName}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Ticker Yahoo Finance (Opsional)</label>
                <input
                  type="text"
                  placeholder={customForm.region === 'indonesia' ? 'Otomatis: BUMI.JK' : 'Otomatis: NFLX'}
                  value={customForm.yahooSymbol}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, yahooSymbol: e.target.value.toUpperCase() }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Mode Harga</label>
                <select
                  value={customForm.initialMode}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, initialMode: e.target.value as 'live' | 'locked' }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value="live">Live Yahoo Finance</option>
                  <option value="locked">Kunci Harga Manual</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">
                  Harga Awal ({customForm.region === 'indonesia' ? 'IDR' : 'USD'})
                </label>
                <input
                  type="number"
                  step="any"
                  value={customForm.initialPriceNative}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, initialPriceNative: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Perubahan 24j (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={customForm.change24h}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, change24h: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-2.5 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Market Cap</label>
                <input
                  type="text"
                  value={customForm.marketCap}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, marketCap: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">Volume 24j</label>
                <input
                  type="text"
                  value={customForm.volume24h}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, volume24h: e.target.value }))}
                  className="w-full bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-300">URL Logo Kustom atau Upload Gambar (Opsional)</label>
                {customForm.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setCustomForm((prev) => ({ ...prev, logoUrl: '' }))}
                    className="text-[10px] font-bold text-rose-400 hover:text-rose-300"
                  >
                    Hapus Logo
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <StockLogo
                  symbol={customForm.symbol || '?'}
                  logoUrl={customForm.logoUrl.trim() || undefined}
                  size={38}
                />
                <input
                  type="text"
                  placeholder="https://... (kosongkan untuk logo otomatis TradingView)"
                  value={customForm.logoUrl}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, logoUrl: e.target.value }))}
                  className="flex-1 min-w-0 bg-[#090d14] border border-[#1f2c3f] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                />
                <label className="px-3 py-2 bg-[#162233] hover:bg-[#1e2f47] border border-[#293e5d] rounded-xl text-xs font-bold text-cyan-300 cursor-pointer flex items-center gap-1 shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input type="file" accept="image/*" onChange={handleUploadCustomLogo} className="hidden" />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customForm.is24x7}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, is24x7: e.target.checked }))}
                  className="accent-[#00f0ff]"
                />
                <span>Trading 24x7</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customForm.isPopular}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, isPopular: e.target.checked }))}
                  className="accent-[#00f0ff]"
                />
                <span>Tandai Populer</span>
              </label>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 py-2.5 bg-gradient-to-r from-[#00f0ff] to-[#00a8ff] text-black font-black text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20"
              >
                {editingSymbol ? 'Simpan Perubahan Saham' : 'Tambahkan & Siarkan Saham'}
              </button>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2.5 bg-[#172232] hover:bg-[#1f2d42] text-slate-300 text-xs font-bold rounded-xl"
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
