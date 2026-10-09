import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { X, Plus, AlertTriangle, CheckCircle2, Search, Coins, Sparkles, RefreshCw } from 'lucide-react';
import { isValidEVMAddress } from '../services/crypto';
import { isValidSolanaAddress } from '../services/solana';
import { fetchTokenMetadata } from '../services/tokens';
import { SUPPORTED_NETWORKS, getAllNetworks } from '../services/networks';
import { NetworkId } from '../types';

interface CustomTokenModalProps {
  onClose: () => void;
}

export const CustomTokenModal: React.FC<CustomTokenModalProps> = ({ onClose }) => {
  const { activeNetworkId, addCustomToken, syncGlobalKeystore, t } = useWallet();

  const allNetworks = getAllNetworks();
  const initialNetwork: NetworkId = (activeNetworkId !== 'all' && allNetworks[activeNetworkId]) ? activeNetworkId : 'base-mainnet';

  const [selectedNetwork, setSelectedNetwork] = useState<NetworkId>(initialNetwork);
  const [address, setAddress] = useState('');
  const [symbol, setSymbol] = useState('');
  const [decimals, setDecimals] = useState('18');
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [detectedInfo, setDetectedInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Auto-detect details on contract address paste or input change
  const handleAddressChange = async (val: string) => {
    setAddress(val);
    setError('');
    setDetectedInfo(null);

    const clean = val.trim();
    const isEvm = isValidEVMAddress(clean);
    const isSol = isValidSolanaAddress(clean);

    if (isEvm || isSol) {
      setLoading(true);
      try {
        const targetNet = isSol ? 'solana' : selectedNetwork;
        if (isSol) {
          setSelectedNetwork('solana');
        }
        const meta = await fetchTokenMetadata(clean, targetNet);
        if (meta) {
          if (meta.symbol && meta.symbol !== 'TOKEN') {
            setSymbol(meta.symbol);
          } else if (!symbol) {
            setSymbol('');
          }
          if (meta.decimals !== undefined && !isNaN(meta.decimals)) {
            setDecimals(meta.decimals.toString());
          }
          if (meta.name && meta.name !== 'Smart Contract Token') {
            setName(meta.name);
          }
          if (meta.logoUrl) setLogoUrl(meta.logoUrl);
          if (meta.networkId && meta.networkId !== 'all' && allNetworks[meta.networkId]) {
            setSelectedNetwork(meta.networkId);
          }
          const newNetName = (meta.networkId && allNetworks[meta.networkId]?.name) ? allNetworks[meta.networkId].name : meta.networkId;
          const switchNote = (meta.networkId && meta.networkId !== selectedNetwork) ? ` (Jaringan otomatis disesuaikan ke ${newNetName})` : '';
          const dispSym = meta.symbol && meta.symbol !== 'TOKEN' ? `$${meta.symbol}` : 'Token';
          const dispName = meta.name && meta.name !== 'Smart Contract Token' ? meta.name : 'Terverifikasi';
          setDetectedInfo(`✓ Terdeteksi di ${newNetName}: ${dispName} (${dispSym}) • Decimals: ${meta.decimals} • Supply: ${meta.totalSupply || '-'}${switchNote}`);
        }
      } catch (err: any) {
        console.warn('Auto-read token metadata error:', err?.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleManualScan = async () => {
    if (!address.trim()) {
      setError('Masukkan alamat contract terlebih dahulu.');
      return;
    }
    await handleAddressChange(address);
  };

  const handleAdd = async () => {
    const clean = address.trim();
    const isEvm = isValidEVMAddress(clean);
    const isSol = isValidSolanaAddress(clean);

    if (!isEvm && !isSol) {
      setError(t('invalidTokenContract') || 'Alamat smart contract tidak valid (harus berupa alamat EVM 0x... atau Solana Base58).');
      return;
    }
    if (!symbol.trim()) {
      setError(t('tokenSymbolRequired') || 'Simbol token wajib diisi.');
      return;
    }
    const decNum = parseInt(decimals);
    if (isNaN(decNum) || decNum < 0 || decNum > 36) {
      setError(t('invalidDecimals') || 'Decimals tidak valid (0 - 36).');
      return;
    }

    try {
      await addCustomToken(
        clean,
        symbol.trim().toUpperCase(),
        decNum,
        name.trim() || symbol.trim().toUpperCase(),
        selectedNetwork,
        logoUrl.trim() || undefined
      );
      syncGlobalKeystore();
      onClose();
    } catch (e: any) {
      setError(e?.message || t('failedToAddToken') || 'Gagal menambahkan token kustom.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{t('addCustomToken') || 'Tambah Token Kustom'}</h3>
              <span className="text-[10px] text-slate-400 font-medium">Auto-Detect EVM & Solana</span>
            </div>
          </div>

          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="text-slate-400 font-medium block mb-1">Pilih Jaringan Target</label>
            <select
              value={selectedNetwork}
              onChange={e => setSelectedNetwork(e.target.value as NetworkId)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {Object.values(allNetworks).filter(n => n.id !== 'all').map(net => (
                <option key={net.id} value={net.id}>
                  {net.name} ({net.currencySymbol})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-slate-400 font-medium block">{t('tokenContractAddress') || 'Alamat Smart Contract / Solana Mint'}</label>
              <button
                type="button"
                onClick={handleManualScan}
                disabled={loading || !address.trim()}
                className="text-[10px] text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                <span>Auto-Read</span>
              </button>
            </div>
            <input
              type="text"
              value={address}
              onChange={e => handleAddressChange(e.target.value)}
              placeholder="0x... atau Solana Mint Address"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 font-mono text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </div>

          {loading && (
            <div className="text-[11px] text-blue-400 flex items-center gap-1.5 bg-blue-500/10 p-2 rounded-lg border border-blue-500/20">
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>Membaca data smart contract & metadata token secara otomatis...</span>
            </div>
          )}

          {detectedInfo && !loading && (
            <div className="text-[11px] text-emerald-400 flex items-center gap-1.5 bg-emerald-500/10 p-2 rounded-lg border border-emerald-500/20">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{detectedInfo}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-slate-400 font-medium block mb-1">{t('tokenSymbol') || 'Simbol Token'}</label>
              <input
                type="text"
                value={symbol}
                onChange={e => setSymbol(e.target.value)}
                placeholder="e.g. BROCK"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 font-bold uppercase focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-400 font-medium block mb-1">{t('decimals') || 'Decimals'}</label>
              <input
                type="number"
                value={decimals}
                onChange={e => setDecimals(e.target.value)}
                placeholder="18"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="text-slate-400 font-medium block mb-1">{t('tokenNameOptional') || 'Nama Token'}</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. BaseRocky Community Token"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-slate-400 font-medium block mb-1">Logo URL (Opsional)</label>
            <input
              type="text"
              value={logoUrl}
              onChange={e => setLogoUrl(e.target.value)}
              placeholder="https://... / logo.png"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-blue-500"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-[11px] text-red-400 bg-red-500/10 p-2 rounded-lg border border-red-500/20">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-400">
            <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>Token ini otomatis tersinkronisasi ke Global Keystore untuk semua pengguna.</span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-1/3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition"
          >
            {t('cancel') || 'Batal'}
          </button>
          <button
            type="button"
            onClick={handleAdd}
            className="w-2/3 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('addTokenAction') || 'Tambahkan Token'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
