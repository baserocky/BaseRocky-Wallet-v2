import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkId } from '../types';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { fetchTokenMetadata } from '../services/tokens';
import { NativeBridge } from '../services/nativeBridge';
import {
  X,
  Plus,
  Coins,
  Search,
  Sparkles,
  Layers,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface CustomTokenModalProps {
  onClose: () => void;
}

export const CustomTokenModal: React.FC<CustomTokenModalProps> = ({ onClose }) => {
  const { addCustomToken, activeNetworkId, showToast, language } = useWallet();
  const isId = language === 'id';

  const [contractAddress, setContractAddress] = useState('');
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [decimals, setDecimals] = useState<number>(18);
  const [logoUrl, setLogoUrl] = useState('');
  const [selectedNetwork, setSelectedNetwork] = useState<NetworkId>(
    activeNetworkId !== 'all' ? activeNetworkId : 'base-mainnet'
  );
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Auto-detect metadata on paste or address change
  const handleAddressChange = async (val: string) => {
    setContractAddress(val);
    const trimmed = val.trim();
    if (trimmed.length === 42 && trimmed.startsWith('0x')) {
      setIsSearching(true);
      try {
        const meta = await fetchTokenMetadata(trimmed, selectedNetwork);
        if (meta) {
          if (meta.symbol) setSymbol(meta.symbol);
          if (meta.name) setName(meta.name);
          if (meta.decimals !== undefined) setDecimals(meta.decimals);
          NativeBridge.hapticFeedback('success');
        }
      } catch {} finally {
        setIsSearching(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractAddress.trim() || !symbol.trim()) return;

    setIsSaving(true);
    try {
      await addCustomToken(
        contractAddress.trim(),
        symbol.trim().toUpperCase(),
        decimals || 18,
        name.trim() || symbol.trim().toUpperCase(),
        selectedNetwork,
        logoUrl.trim() || undefined
      );

      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: isId ? 'Token Ditambahkan' : 'Token Added',
        message: `$${symbol.trim().toUpperCase()} (${name || symbol}) ${isId ? 'berhasil ditambahkan ke daftar token dompet Anda.' : 'successfully added to your wallet.'}`
      });
      onClose();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Menambahkan' : 'Failed to Add',
        message: err?.message || (isId ? 'Gagal menyimpan token kustom' : 'Failed to save custom token')
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="w-full sm:max-w-md bg-[#0d121a] border border-[#212c3d] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#212c3d] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <Coins className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {isId ? 'Impor Token Kustom' : 'Import Custom Token'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isId ? 'Tambahkan smart contract token ERC-20 / EVM' : 'Add custom ERC-20 / EVM token address'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2332] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 flex-1 overflow-y-auto pr-1">
          {/* Network Selection */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300">
              {isId ? 'Jaringan Blockchain' : 'Blockchain Network'}
            </label>
            <select
              value={selectedNetwork}
              onChange={e => setSelectedNetwork(e.target.value as NetworkId)}
              className="w-full px-3 py-2 bg-[#121924] border border-[#212c3d] rounded-xl text-xs text-white focus:outline-none focus:border-[#00f0ff]"
            >
              {Object.values(SUPPORTED_NETWORKS).map(net => (
                <option key={net.id} value={net.id}>
                  {net.name} ({net.currencySymbol})
                </option>
              ))}
            </select>
          </div>

          {/* Contract Address */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300">
                {isId ? 'Alamat Kontrak Token' : 'Token Contract Address'}
              </label>
              {isSearching && (
                <span className="text-[10px] text-[#00f0ff] animate-pulse">
                  {isId ? 'Mendeteksi...' : 'Detecting...'}
                </span>
              )}
            </div>
            <input
              type="text"
              value={contractAddress}
              onChange={e => handleAddressChange(e.target.value)}
              placeholder="0x..."
              className="w-full px-3.5 py-2.5 bg-[#121924] border border-[#212c3d] rounded-xl text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
              autoFocus
            />
          </div>

          {/* Symbol */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">
                {isId ? 'Simbol' : 'Symbol'}
              </label>
              <input
                type="text"
                value={symbol}
                onChange={e => setSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. PEPE"
                className="w-full px-3 py-2 bg-[#121924] border border-[#212c3d] rounded-xl text-xs font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">
                Decimals
              </label>
              <input
                type="number"
                value={decimals}
                onChange={e => setDecimals(Number(e.target.value) || 18)}
                placeholder="18"
                className="w-full px-3 py-2 bg-[#121924] border border-[#212c3d] rounded-xl text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
              />
            </div>
          </div>

          {/* Token Name */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300">
              {isId ? 'Nama Token' : 'Token Name'}
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Pepe Coin"
              className="w-full px-3.5 py-2 bg-[#121924] border border-[#212c3d] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          {/* Logo URL */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300">
              {isId ? 'URL Logo Token (Opsional)' : 'Token Logo URL (Optional)'}
            </label>
            <input
              type="url"
              value={logoUrl}
              onChange={e => setLogoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2 bg-[#121924] border border-[#212c3d] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSaving || !contractAddress.trim() || !symbol.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-[#00f0ff] hover:from-emerald-300 hover:to-[#33f3ff] text-black font-black text-xs shadow-lg shadow-emerald-500/20 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isSaving ? (isId ? 'Menyimpan...' : 'Saving...') : (isId ? 'Tambahkan Token' : 'Add Token')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
