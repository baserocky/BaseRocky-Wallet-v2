import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  PlusCircle,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Coins,
  CheckCircle2,
  Info,
  Layers,
  ArrowRight,
  Upload,
  Image as ImageIcon,
  Trash2,
  Check,
  Search,
  RefreshCw
} from 'lucide-react';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { NetworkId } from '../types';
import {
  addCustomFuturesPair,
  getCustomFuturesPairs,
  getDeletedFuturesPairSymbols,
  saveCustomFuturesPairs,
  saveDeletedFuturesPairSymbols
} from '../services/tradingBotService';
import { atomicAddCustomFuturesPair, getLastAtomicSaveError, getLastAtomicCloudSynced } from '../services/adminFirestoreAtomicService';
import {
  ExchangeTokenLookupCandidate,
  LISTING_NETWORK_OPTIONS,
  getListingNetworkLabel,
  inferQuickNetworkFromInput,
  lookupExchangeToken,
  normalizeListingNetworkId
} from '../services/futuresMarketControlService';
import { useWallet } from '../context/WalletContext';
import { CryptoIcon } from './CryptoIcon';
import { isAdminSessionActiveSync } from '../services/adminAuthService';
import { isAuthorizedDeveloperWallet } from '../services/developerAuth';

interface AddFuturesPairModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPairAdded?: (symbol: string) => void;
}

export const AddFuturesPairModal: React.FC<AddFuturesPairModalProps> = ({
  isOpen,
  onClose,
  onPairAdded
}) => {
  const { currentNetworkId, showToast, activeAccount, settings } = useWallet();
  const isAdminAuthorized =
    isAdminSessionActiveSync() ||
    (isAuthorizedDeveloperWallet(activeAccount?.address, settings?.protocolFee?.feeRecipientAddress) && !settings?.hideDeveloperMode);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [networkId, setNetworkId] = useState<NetworkId>(currentNetworkId || 'base-mainnet');
  const [contractAddress, setContractAddress] = useState('');
  const [initialPrice, setInitialPrice] = useState('0.000085');
  const [maxLeverage, setMaxLeverage] = useState(50);
  const [fundingRate, setFundingRate] = useState('0.00015');
  const [volume24h, setVolume24h] = useState('$2.4M');
  const [openInterest, setOpenInterest] = useState('450000');
  const [logoUrl, setLogoUrl] = useState('');
  const [isPriceLocked, setIsPriceLocked] = useState<boolean>(true);
  const [priceMovementMode, setPriceMovementMode] = useState<'locked' | 'stable' | 'organic' | 'pump' | 'high_volatility'>('locked');
  const [creatorWalletAddress, setCreatorWalletAddress] = useState('');
  const [creatorFeeSharePercent, setCreatorFeeSharePercent] = useState<number>(50);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupCandidates, setLookupCandidates] = useState<ExchangeTokenLookupCandidate[]>([]);
  const [networkAutoMode, setNetworkAutoMode] = useState<boolean>(true);
  const [isAutoDetectingNetwork, setIsAutoDetectingNetwork] = useState<boolean>(false);
  const lastAutoLookupKeyRef = useRef<string>('');

  const networkSelectOptions = useMemo(() => {
    const map = new Map<string, string>();
    LISTING_NETWORK_OPTIONS.forEach((opt) => map.set(opt.id, opt.label));
    Object.entries(SUPPORTED_NETWORKS).forEach(([id, net]) => {
      if (!map.has(id)) {
        map.set(id, `${net.name} (${net.currencySymbol})`);
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setNetworkAutoMode(true);
      setIsAutoDetectingNetwork(false);
      lastAutoLookupKeyRef.current = '';
      return;
    }
    if (!networkAutoMode) return;

    const quickNet = inferQuickNetworkFromInput(symbol, contractAddress);
    if (quickNet && quickNet !== networkId) {
      setNetworkId(quickNet as NetworkId);
    }

    const contractClean = contractAddress.trim();
    const symClean = symbol.trim().toUpperCase().replace('/USDT', '').replace(/[^A-Z0-9._-]/g, '');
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
          if (!symbol.trim()) setSymbol(best.symbol);
          if (!name.trim()) setName(best.name);
          setInitialPrice(String(best.priceUsd));
          if (detectedNet) setNetworkId(detectedNet as NetworkId);
          if (!contractAddress.trim() && best.contractAddress) setContractAddress(best.contractAddress);
          setMaxLeverage(best.maxLeverage || 50);
          setVolume24h(best.volume24hUsd || '$1.5M');
          if (best.logoUrl && !logoUrl.startsWith('data:')) setLogoUrl(best.logoUrl);
        }
      } catch {
        // Silent background fallback
      } finally {
        if (!cancelled) setIsAutoDetectingNetwork(false);
      }
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, networkAutoMode, symbol, contractAddress]);

  if (!isOpen || !isAdminAuthorized) return null;

  const cleanBase = symbol.trim().toUpperCase().replace('/USDT', '');
  const pairSymbol = cleanBase ? `${cleanBase}/USDT` : 'TOKEN/USDT';
  const network = SUPPORTED_NETWORKS[networkId];

  const applyLookupCandidate = (cand: ExchangeTokenLookupCandidate) => {
    const resolvedNet =
      normalizeListingNetworkId(cand.networkId) ||
      inferQuickNetworkFromInput(cand.symbol, cand.contractAddress) ||
      '';
    const resolvedContract = String(cand.contractAddress || '').trim();
    lastAutoLookupKeyRef.current = resolvedContract.length >= 24
      ? resolvedContract
      : String(cand.symbol || '').trim().toUpperCase();
    setSymbol(cand.symbol);
    setName(cand.name);
    setInitialPrice(String(cand.priceUsd));
    if (resolvedNet) {
      setNetworkId(resolvedNet as NetworkId);
    }
    setContractAddress(resolvedContract);
    setMaxLeverage(cand.maxLeverage || 50);
    setVolume24h(cand.volume24hUsd || '$1.5M');
    if (cand.logoUrl && !logoUrl.startsWith('data:')) setLogoUrl(cand.logoUrl);
  };

  const handleLookupExchange = async () => {
    const q = (lookupQuery || contractAddress || symbol).trim();
    if (!q) {
      showToast({ type: 'error', title: 'Masukkan Simbol Token', message: 'Contoh: UNI, AAVE, LINK, BONK, atau 0x...' });
      return;
    }
    setIsLookingUp(true);
    try {
      const res = await lookupExchangeToken(q, networkAutoMode ? undefined : networkId);
      if (res.success && res.bestMatch) {
        setLookupCandidates(res.candidates);
        applyLookupCandidate(res.bestMatch);
        showToast({
          type: 'success',
          title: `Data Bursa ${res.bestMatch.symbol} Dimuat`,
          message: `Jaringan ${getListingNetworkLabel(res.bestMatch.networkId)}, harga $${res.bestMatch.priceUsd}, logo & detail terisi otomatis (tetap Kontrol Admin).`
        });
      } else {
        setLookupCandidates([]);
        showToast({ type: 'info', title: 'Tidak Ditemukan di Bursa', message: res.error || 'Silakan isi detail secara manual.' });
      }
    } catch {
      showToast({ type: 'error', title: 'Gagal Mengakses Bursa', message: 'Periksa koneksi internet server.' });
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleQuickPreset = (presetSymbol: string, presetName: string, presetPrice: string, net: NetworkId, lev: number, presetLogo?: string) => {
    lastAutoLookupKeyRef.current = presetSymbol.toUpperCase();
    setSymbol(presetSymbol);
    setName(presetName);
    setInitialPrice(presetPrice);
    setNetworkId(net);
    setMaxLeverage(lev);
    if (presetLogo) setLogoUrl(presetLogo);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      showToast({ type: 'error', title: 'File Terlalu Besar', message: 'Ukuran file gambar maksimal 3MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoUrl(reader.result as string);
      showToast({ type: 'success', title: 'Logo Terunggah', message: 'Logo token berhasil dimuat!' });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanBase) {
      showToast({ type: 'error', title: 'Simbol Wajib Diisi', message: 'Masukkan simbol koin (misal: BONK, FLOKI).' });
      return;
    }

    const priceNum = parseFloat(initialPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      showToast({ type: 'error', title: 'Harga Tidak Valid', message: 'Masukkan harga awal koin yang valid.' });
      return;
    }

    setIsSubmitting(true);
    const prevCustomPairs = getCustomFuturesPairs();
    const prevDeleted = getDeletedFuturesPairSymbols();
    try {
      const cleanContract = contractAddress.trim();
      const cleanLogo = logoUrl.trim();
      const cleanCreatorWallet = creatorWalletAddress.trim();

      const added = addCustomFuturesPair({
        symbol: pairSymbol,
        baseSymbol: cleanBase,
        name: name.trim() || `${cleanBase} Perpetual`,
        networkId: (normalizeListingNetworkId(networkId) || 'base-mainnet') as NetworkId,
        maxLeverage,
        fundingRate: parseFloat(fundingRate) || 0.00015,
        initialPriceUsd: priceNum,
        pricePrecision: priceNum < 0.001 ? 7 : priceNum < 1 ? 4 : 2,
        volume24hUsd: volume24h.trim() || '$1.5M',
        openInterestUsd: parseFloat(openInterest) || 250000,
        isPriceLocked,
        priceMovementMode,
        creatorFeeSharePercent: cleanCreatorWallet ? creatorFeeSharePercent : 0,
        ...(cleanContract ? { contractAddress: cleanContract } : {}),
        ...(cleanLogo ? { logoUrl: cleanLogo } : {}),
        ...(cleanCreatorWallet ? { creatorWalletAddress: cleanCreatorWallet } : {})
      }, { skipFirestoreBroadcast: true, skipServerPost: true });

      await atomicAddCustomFuturesPair(added);

      const syncedGlobally = getLastAtomicCloudSynced();
      showToast({
        type: syncedGlobally ? 'success' : 'info',
        title: syncedGlobally ? 'Listing Global Berhasil!' : 'Tersimpan di Server Lokal Saja',
        message: syncedGlobally
          ? `${added.symbol} kini aktif secara global di Market Futures dengan leverage hingga ${added.maxLeverage}x.`
          : `${added.symbol} tersimpan lokal di server ini. Hubungkan Google Admin di Developer Control Hub agar sinkron global ke semua HP.`
      });

      if (onPairAdded) {
        onPairAdded(added.symbol);
      }
      onClose();
    } catch (err: any) {
      saveDeletedFuturesPairSymbols(prevDeleted);
      saveCustomFuturesPairs(prevCustomPairs, { skipFirestoreBroadcast: true, skipServerPost: true });
      console.error(err);
      showToast({
        type: 'error',
        title: 'Gagal Listing',
        message: err?.message || getLastAtomicSaveError() || 'Terjadi kesalahan saat menyimpan pair futures ke server.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#0e1218] border border-neutral-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-neutral-800/80 flex items-center justify-between bg-[#121720]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-br from-[#00f0ff]/20 to-[#7000ff]/20 rounded-xl border border-[#00f0ff]/30 text-[#00f0ff]">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
                Listing Koin di Futures Market
                <span className="px-2 py-0.5 text-[10px] font-extrabold bg-[#00f0ff]/15 text-[#00f0ff] rounded-md border border-[#00f0ff]/20">
                  Custom Perp
                </span>
              </h3>
              <p className="text-xs text-neutral-400">Tambahkan token atau memecoin baru untuk trading leverage</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-4">
          {/* Exchange Auto-Read Bar */}
          <div className="p-3 bg-[#111822] border border-[#00f0ff]/30 rounded-2xl space-y-2">
            <label className="text-xs font-bold text-[#00f0ff] flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              Baca Otomatis Token Terdaftar di Bursa (cth: UNI, AAVE)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={lookupQuery}
                onChange={e => setLookupQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleLookupExchange();
                  }
                }}
                placeholder="Ketik simbol atau contract (cth: UNI, LINK, 0x...)"
                className="flex-1 px-3 py-2 bg-[#0c1118] border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
              />
              <button
                type="button"
                onClick={handleLookupExchange}
                disabled={isLookingUp}
                className="px-3 py-2 bg-[#00f0ff]/15 hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/40 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLookingUp ? 'animate-spin' : ''}`} />
                <span>{isLookingUp ? 'Membaca...' : 'Baca Bursa'}</span>
              </button>
            </div>
            {lookupCandidates.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {lookupCandidates.slice(0, 4).map((cand, idx) => (
                  <button
                    key={`${cand.symbol}-${cand.globalSource}-${idx}`}
                    type="button"
                    onClick={() => applyLookupCandidate(cand)}
                    className="px-2 py-1 bg-[#161e2b] hover:bg-[#1e293b] border border-neutral-800 rounded-lg text-[10px] text-white flex items-center gap-1.5"
                  >
                    <CryptoIcon symbol={cand.symbol} logoUrl={cand.logoUrl} size={14} />
                    <span className="font-bold">{cand.symbol}</span>
                    <span className="text-neutral-400 font-mono">${cand.priceUsd}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Presets */}
          <div>
            <label className="text-xs font-semibold text-neutral-400 mb-1.5 block flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
              Preset Populer Cepat (Klik untuk Mengisi)
            </label>
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => handleQuickPreset('PEPE', 'Pepe Perpetual', '0.0000108', 'ethereum', 50, 'https://assets.coingecko.com/coins/images/29850/standard/pepe-token.png')}
                className="p-2 bg-[#161c26] hover:bg-[#1f2735] border border-neutral-800 rounded-xl text-left transition-all"
              >
                <div className="text-xs font-bold text-white">PEPE</div>
                <div className="text-[10px] text-neutral-400">50x • Perp</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('BONK', 'Bonk Memecoin', '0.0000215', 'solana', 50, 'https://assets.coingecko.com/coins/images/28600/standard/bonk.jpg')}
                className="p-2 bg-[#161c26] hover:bg-[#1f2735] border border-neutral-800 rounded-xl text-left transition-all"
              >
                <div className="text-xs font-bold text-white">BONK</div>
                <div className="text-[10px] text-neutral-400">Solana • 50x</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('WIF', 'dogwifhat', '2.45', 'solana', 50, 'https://assets.coingecko.com/coins/images/33566/standard/dogwifhat.jpg')}
                className="p-2 bg-[#161c26] hover:bg-[#1f2735] border border-neutral-800 rounded-xl text-left transition-all"
              >
                <div className="text-xs font-bold text-white">WIF</div>
                <div className="text-[10px] text-neutral-400">Solana • 50x</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('BRETT', 'Brett Meme', '0.084', 'base-mainnet', 50, 'https://assets.coingecko.com/coins/images/35480/standard/brett.png')}
                className="p-2 bg-[#161c26] hover:bg-[#1f2735] border border-neutral-800 rounded-xl text-left transition-all"
              >
                <div className="text-xs font-bold text-white">BRETT</div>
                <div className="text-[10px] text-neutral-400">Base • 50x</div>
              </button>
            </div>
          </div>

          {/* Symbol & Name */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-neutral-300 mb-1 block">
                Simbol Token <span className="text-[#fa3481]">*</span>
              </label>
              <input
                type="text"
                placeholder="misal: BONK"
                value={symbol}
                onChange={e => setSymbol(e.target.value.toUpperCase())}
                required
                className="w-full px-3.5 py-2.5 bg-[#141922] border border-neutral-800 rounded-xl text-sm text-white font-mono placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-neutral-300 mb-1 block">Nama Pasar</label>
              <input
                type="text"
                placeholder="misal: Bonk Perpetual"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#141922] border border-neutral-800 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
              />
            </div>
          </div>

          {/* Network Selection */}
          <div>
            <label className="text-xs font-semibold text-neutral-300 mb-1 block flex items-center justify-between gap-2">
              <span>Jaringan Asal Token</span>
              <span className="flex items-center gap-2">
                {networkAutoMode ? (
                  <span className="text-[10px] font-bold text-[#00f0ff] flex items-center gap-1">
                    {isAutoDetectingNetwork && <RefreshCw className="w-2.5 h-2.5 animate-spin" />}
                    <span>{isAutoDetectingNetwork ? 'Deteksi...' : `Auto · ${getListingNetworkLabel(networkId)}`}</span>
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
              </span>
            </label>
            <select
              value={normalizeListingNetworkId(networkId) || networkId}
              onChange={e => {
                setNetworkAutoMode(false);
                setNetworkId(e.target.value as NetworkId);
              }}
              className="w-full px-3.5 py-2.5 bg-[#141922] border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-[#00f0ff]"
            >
              {networkSelectOptions.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-[#141922] text-white">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Contract Address */}
          <div>
            <label className="text-xs font-semibold text-neutral-300 mb-1 block">
              Alamat Smart Contract <span className="text-neutral-500 font-normal">(Opsional)</span>
            </label>
            <input
              type="text"
              placeholder="0x... atau mint address (Solana)"
              value={contractAddress}
              onChange={e => setContractAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#141922] border border-neutral-800 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          {/* Wallet Khusus Pemilik Koin (Penerima Bagi Hasil Trading & Likuidasi) */}
          <div className="p-3 bg-[#111620] border border-[#212c3d] rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-[#00f0ff]" />
                Wallet Pemilik Koin (Penerima Fee & Likuidasi)
              </label>
              <span className="text-[10px] text-emerald-400 font-mono font-bold">Bagi Hasil Otomatis</span>
            </div>
            <input
              type="text"
              placeholder="0x... (Wallet pemilik yang akan menerima fee otomatis)"
              value={creatorWalletAddress}
              onChange={e => setCreatorWalletAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#141922] border border-neutral-800 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
            />
            <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
              <span className="text-[11px]">Bagi Hasil Fee Pemilik Koin:</span>
              <span className="font-bold text-[#00f0ff] font-mono">{creatorFeeSharePercent}%</span>
            </div>
            <div className="flex items-center gap-1.5">
              {[25, 50, 75, 100].map(pct => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setCreatorFeeSharePercent(pct)}
                  className={`flex-1 py-1 text-[11px] rounded-lg font-bold border transition-all ${
                    creatorFeeSharePercent === pct
                      ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#00f0ff]'
                      : 'bg-[#161d28] border-neutral-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 leading-tight">
              Jika diisi, wallet ini akan otomatis menerima bagi hasil setiap ada user yang trading atau terkena likuidasi pada koin ini.
            </p>
          </div>

          {/* Initial Price & Leverage */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-neutral-300 mb-1 block">
                Harga Awal (USD) <span className="text-[#fa3481]">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-neutral-500 font-mono">$</span>
                <input
                  type="number"
                  step="any"
                  placeholder="0.000025"
                  value={initialPrice}
                  onChange={e => setInitialPrice(e.target.value)}
                  required
                  className="w-full pl-7 pr-3 py-2.5 bg-[#141922] border border-neutral-800 rounded-xl text-sm font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-300 mb-1 block flex items-center justify-between">
                <span>Maksimal Leverage</span>
                <span className="text-[#00f0ff] font-bold font-mono">{maxLeverage}x</span>
              </label>
              <select
                value={maxLeverage}
                onChange={e => setMaxLeverage(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-[#141922] border border-neutral-800 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-[#00f0ff]"
              >
                <option value={10}>10x Leverage</option>
                <option value={20}>20x Leverage</option>
                <option value={50}>50x Leverage</option>
                <option value={75}>75x Leverage</option>
                <option value={100}>100x Leverage (Maksimal)</option>
              </select>
            </div>
          </div>

          {/* Pengaturan Kestabilan & Kenaikan Harga (Developer Control) */}
          <div className="p-3 bg-[#111620] border border-[#00f0ff]/20 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#00f0ff]" />
                Kontrol Pergerakan & Kestabilan Harga
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Anti-Pump Runaway</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-slate-300 font-medium mb-1 block">Mode Pergerakan Harga</label>
                <select
                  value={priceMovementMode}
                  onChange={e => {
                    const m = e.target.value as any;
                    setPriceMovementMode(m);
                    if (m === 'locked') setIsPriceLocked(true);
                  }}
                  className="w-full px-2.5 py-2 bg-[#161d28] border border-neutral-700 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value="locked">🔒 Kunci Harga (Statis / Tidak Berubah)</option>
                  <option value="stable">🐢 Stabil (Fluktuasi Halus ±0.02%)</option>
                  <option value="organic">⚖️ Organik Normal (±0.1% - 0.3%)</option>
                  <option value="pump">🚀 Bullish Bertahap (+0.2% pelan)</option>
                  <option value="high_volatility">⚡ Volatilitas Tinggi</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] text-slate-300 font-medium mb-1 block">Status Kunci Harga</label>
                <button
                  type="button"
                  onClick={() => setIsPriceLocked(!isPriceLocked)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-all border flex items-center justify-center gap-1.5 ${
                    isPriceLocked
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  }`}
                >
                  {isPriceLocked ? '🔒 Harga Terkunci (Aman)' : '🔓 Harga Bergerak Bebas'}
                </button>
              </div>
            </div>
            <p className="text-[10px] text-slate-400 leading-tight">
              Jika harga terkunci, harga tidak akan naik/turun drastis secara otomatis dan Anda dapat mengatur persentase kenaikan/penurunan secara signifikan dari Developer Control.
            </p>
          </div>

          {/* Market Stats Simulation (Volume & Open Interest) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-neutral-300 mb-1 block">Estimasi Volume 24H</label>
              <input
                type="text"
                placeholder="$2.5M"
                value={volume24h}
                onChange={e => setVolume24h(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#141922] border border-neutral-800 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-neutral-300 mb-1 block">Initial Open Interest ($)</label>
              <input
                type="text"
                placeholder="500000"
                value={openInterest}
                onChange={e => setOpenInterest(e.target.value)}
                className="w-full px-3.5 py-2 bg-[#141922] border border-neutral-800 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
              />
            </div>
          </div>

          {/* Logo & Ikon Koin (Upload Gambar / URL) */}
          <div className="p-3.5 bg-[#121822] border border-neutral-800 rounded-2xl space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>Logo & Ikon Koin (Upload Gambar / URL)</span>
              </label>
              <span className="text-[10px] text-neutral-400">Opsional</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Paste URL gambar (https://...) atau klik Upload"
                  value={logoUrl}
                  onChange={e => setLogoUrl(e.target.value)}
                  className="w-full pl-3 pr-8 py-2 bg-[#141922] border border-neutral-800 rounded-xl text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-[#00f0ff]"
                />
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="absolute right-2 top-2 text-neutral-400 hover:text-[#fa3481]"
                    title="Hapus Logo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 bg-[#1b2330] hover:bg-[#242e3f] border border-neutral-700 hover:border-[#00f0ff]/50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>Pilih File</span>
              </button>
            </div>
          </div>

          {/* Pair Preview Card */}
          <div className="p-3.5 bg-gradient-to-r from-[#121822] to-[#18202d] border border-neutral-800/80 rounded-2xl">
            <div className="text-[11px] font-semibold text-neutral-400 mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00f0ff]" />
              Pratinjau Listing di Market Futures:
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/20 flex items-center justify-center overflow-hidden shrink-0">
                  <CryptoIcon symbol={cleanBase || 'TOK'} logoUrl={logoUrl} size={36} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-white text-sm">{pairSymbol}</span>
                    <span className="px-1.5 py-0.2 text-[9px] font-bold bg-[#00f0ff]/15 text-[#00f0ff] rounded border border-[#00f0ff]/20">
                      Perp {maxLeverage}x
                    </span>
                    {logoUrl && (
                      <span className="px-1.5 py-0.2 text-[9px] font-bold bg-emerald-500/20 text-emerald-400 rounded border border-emerald-500/30 flex items-center gap-0.5">
                        <Check className="w-2.5 h-2.5" /> Logo
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-neutral-400">{name || `${cleanBase || 'Token'} Perpetual`}</div>
                </div>
              </div>
              <div className="text-right font-mono">
                <div className="font-bold text-white text-sm">${initialPrice || '0.00'}</div>
                <div className="text-[10px] text-neutral-400">{network?.name}</div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || !cleanBase}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-[#00e5ff] to-[#00a3ff] hover:from-[#33ebff] hover:to-[#1ab0ff] text-black font-extrabold text-sm rounded-2xl shadow-lg shadow-[#00e5ff]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSubmitting ? (
              <span>Memproses Listing...</span>
            ) : (
              <>
                <span>Listing di Futures Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
