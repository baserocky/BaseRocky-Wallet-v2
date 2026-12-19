import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NetworkConfig, NetworkId } from '../types';
import { SUPPORTED_NETWORKS, getAllNetworks } from '../services/networks';
import { CryptoIcon } from './CryptoIcon';
import { NativeBridge } from '../services/nativeBridge';
import {
  X,
  Search,
  Check,
  Plus,
  ArrowLeft,
  Zap,
  Globe,
  Radio,
  Trash2,
  ExternalLink,
  Layers,
  Server
} from 'lucide-react';
import { SolanaNodeModal } from './SolanaNodeModal';

interface NetworkModalProps {
  onClose: () => void;
}

interface NetworkListItem {
  id: string;
  name: string;
  symbol: string;
  networkId?: NetworkId;
  isAll?: boolean;
  isCustom?: boolean;
  color?: string;
  chainId?: number;
}

const PRESET_NETWORKS: Array<Omit<NetworkConfig, 'logo'>> = [
  {
    id: 'morph',
    name: 'Morph Mainnet',
    shortName: 'Morph',
    chainId: 2818,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: ['https://rpc-quicknode.morphl2.io', 'https://rpc.morphl2.io'],
    blockExplorerUrl: 'https://explorer.morphl2.io',
    color: '#22c55e'
  },
  {
    id: 'avalanche',
    name: 'Avalanche C-Chain',
    shortName: 'Avalanche',
    chainId: 43114,
    currencySymbol: 'AVAX',
    currencyName: 'Avalanche AVAX',
    decimals: 18,
    rpcUrls: ['https://api.avax.network/ext/bc/C/rpc', 'https://1rpc.io/avax/c'],
    blockExplorerUrl: 'https://snowtrace.io',
    color: '#E84142'
  },
  {
    id: 'linea',
    name: 'Linea Mainnet',
    shortName: 'Linea',
    chainId: 59144,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: ['https://rpc.linea.build', 'https://linea.blockpi.network/v1/rpc/public'],
    blockExplorerUrl: 'https://lineascan.build',
    color: '#61DFFF'
  },
  {
    id: 'scroll',
    name: 'Scroll Mainnet',
    shortName: 'Scroll',
    chainId: 534352,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: ['https://rpc.scroll.io', 'https://1rpc.io/scroll'],
    blockExplorerUrl: 'https://scrollscan.com',
    color: '#FFE7B9'
  },
  {
    id: 'fantom',
    name: 'Fantom Opera',
    shortName: 'Fantom',
    chainId: 250,
    currencySymbol: 'FTM',
    currencyName: 'Fantom',
    decimals: 18,
    rpcUrls: ['https://rpcapi.fantom.network', 'https://1rpc.io/ftm'],
    blockExplorerUrl: 'https://ftmscan.com',
    color: '#1969FF'
  }
];

export const NetworkModal: React.FC<NetworkModalProps> = ({ onClose }) => {
  const {
    activeNetworkId,
    switchNetwork,
    customNetworks,
    addCustomNetwork,
    deleteCustomNetwork,
    showToast,
    language,
    settings
  } = useWallet();
  const isId = (language || settings?.language) === 'id';

  const [search, setSearch] = useState('');
  const [view, setView] = useState<'list' | 'add_form'>('list');
  const [isEditMode, setIsEditMode] = useState(false);

  // Form State for Adding Custom Network
  const [formName, setFormName] = useState('');
  const [formRpcUrl, setFormRpcUrl] = useState('');
  const [formChainId, setFormChainId] = useState('');
  const [formSymbol, setFormSymbol] = useState('');
  const [formExplorer, setFormExplorer] = useState('');
  const [formColor, setFormColor] = useState('#00f0ff');
  const [isTestingRpc, setIsTestingRpc] = useState(false);
  const [rpcStatus, setRpcStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [showSolanaNodeModal, setShowSolanaNodeModal] = useState<boolean>(false);

  // Assemble dynamic list
  const allNets = getAllNetworks();
  const networkItems: NetworkListItem[] = [
    { id: 'all', name: isId ? 'Semua jaringan' : 'All networks', symbol: 'ALL', isAll: true },
    { id: 'solana', name: 'Solana', symbol: 'SOL', networkId: 'solana' },
    { id: 'tron', name: 'TRON (TRC-20)', symbol: 'TRX', networkId: 'tron' },
    { id: 'ethereum', name: 'Ethereum', symbol: 'ETH', networkId: 'ethereum' },
    { id: 'bsc', name: 'BNB Chain', symbol: 'BNB', networkId: 'bsc' },
    { id: 'base-mainnet', name: 'Base', symbol: 'BASE', networkId: 'base-mainnet' },
    { id: 'morph', name: 'Morph', symbol: 'MORPH', networkId: 'morph' },
    { id: 'polygon', name: 'Polygon', symbol: 'POL', networkId: 'polygon' },
    { id: 'arbitrum', name: 'Arbitrum', symbol: 'ARB', networkId: 'arbitrum' },
    { id: 'optimism', name: 'Optimism', symbol: 'OP', networkId: 'optimism' },
    { id: 'avalanche', name: 'Avalanche', symbol: 'AVAX', networkId: 'avalanche' },
    { id: 'robinhood-chain', name: 'Robinhood Chain', symbol: 'ETH', networkId: 'robinhood-chain' }
  ];

  // Append any extra custom networks added by user
  customNetworks.forEach(c => {
    if (!networkItems.some(n => n.networkId === c.id)) {
      networkItems.push({
        id: c.id,
        name: c.name,
        symbol: c.currencySymbol,
        networkId: c.id as NetworkId,
        isCustom: true,
        color: c.color,
        chainId: c.chainId
      });
    }
  });

  const filteredNetworks = networkItems.filter(net =>
    net.name.toLowerCase().includes(search.toLowerCase()) ||
    net.symbol.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelectNetwork = (item: NetworkListItem) => {
    NativeBridge.hapticFeedback('medium');
    if (item.isAll || item.id === 'all') {
      switchNetwork('all');
    } else if (item.networkId) {
      switchNetwork(item.networkId);
    }
    setTimeout(() => {
      onClose();
    }, 200);
  };

  const handleQuickAddPreset = (preset: Omit<NetworkConfig, 'logo'>) => {
    NativeBridge.hapticFeedback('medium');
    const netConfig: NetworkConfig = {
      ...preset,
      logo: '🌐'
    };
    addCustomNetwork(netConfig);
    switchNetwork(netConfig.id);
    setTimeout(() => {
      onClose();
    }, 250);
  };

  const handleTestRpc = async () => {
    if (!formRpcUrl.trim()) return;
    setIsTestingRpc(true);
    setRpcStatus('idle');
    try {
      const resp = await fetch(formRpcUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_chainId',
          params: [],
          id: 1
        })
      });
      const data = await resp.json();
      if (data.result) {
        const detectedChainId = parseInt(data.result, 16);
        if (!formChainId) setFormChainId(detectedChainId.toString());
        setRpcStatus('success');
        showToast({
          type: 'success',
          title: isId ? 'RPC Terhubung' : 'RPC Connected',
          message: isId
            ? `Koneksi berhasil! Chain ID terdeteksi: ${detectedChainId}`
            : `Connection successful! Detected Chain ID: ${detectedChainId}`
        });
      } else {
        setRpcStatus('error');
      }
    } catch {
      setRpcStatus('error');
      showToast({
        type: 'error',
        title: isId ? 'Gagal Menghubungi RPC' : 'Failed to Connect RPC',
        message: isId
          ? 'Pastikan URL RPC benar dan mendukung CORS / JSON-RPC.'
          : 'Make sure the RPC URL is valid and supports CORS / JSON-RPC.'
      });
    } finally {
      setIsTestingRpc(false);
    }
  };

  const handleSaveCustomNetwork = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formRpcUrl.trim() || !formChainId.trim() || !formSymbol.trim()) {
      showToast({
        type: 'error',
        title: isId ? 'Form Belum Lengkap' : 'Incomplete Form',
        message: isId
          ? 'Harap isi Nama Jaringan, URL RPC, Chain ID, dan Simbol.'
          : 'Please fill in Network Name, RPC URL, Chain ID, and Symbol.'
      });
      return;
    }

    const netId = formName.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 20) || `net-${Date.now()}`;
    const newConfig: NetworkConfig = {
      id: netId as NetworkId,
      name: formName.trim(),
      shortName: formName.trim(),
      chainId: parseInt(formChainId.trim(), 10) || 1,
      currencySymbol: formSymbol.trim().toUpperCase(),
      currencyName: formSymbol.trim().toUpperCase(),
      decimals: 18,
      rpcUrls: [formRpcUrl.trim()],
      blockExplorerUrl: formExplorer.trim() || 'https://etherscan.io',
      logo: '🌐',
      color: formColor,
      isCustom: true
    };

    addCustomNetwork(newConfig);
    switchNetwork(newConfig.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 select-none animate-fade-in">
      <div className="w-full max-w-md bg-[#0d1117] border border-[#212835] rounded-t-[32px] sm:rounded-[32px] p-5 space-y-4 max-h-[92vh] flex flex-col justify-between shadow-2xl overflow-hidden">
        {view === 'list' ? (
          <div className="space-y-4 flex flex-col flex-1 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between pb-1 shrink-0">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  onClose();
                }}
                className="text-slate-400 hover:text-white p-1"
                title={isId ? 'Tutup' : 'Close'}
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#00f0ff]" />
                {isId ? 'Pilih Jaringan' : 'Select Network'}
              </h2>

              <button
                onClick={() => setIsEditMode(!isEditMode)}
                className={`text-xs font-semibold px-2 py-1 rounded-lg transition-colors ${
                  isEditMode ? 'bg-[#00f0ff]/20 text-[#00f0ff]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {isEditMode ? (isId ? 'Selesai' : 'Done') : (isId ? 'Ubah' : 'Edit')}
              </button>
            </div>

            {/* Search Box */}
            <div className="relative shrink-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={isId ? 'Cari jaringan...' : 'Search for networks...'}
                className="w-full pl-10 pr-4 py-2.5 bg-[#161c24] border border-[#212835] rounded-2xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] transition-colors"
              />
            </div>

            {/* Network List Items */}
            <div className="space-y-1 overflow-y-auto flex-1 pr-1 no-scrollbar max-h-[380px]">
              {filteredNetworks.map(item => {
                const isSelected = item.isAll
                  ? activeNetworkId === 'all'
                  : item.networkId === activeNetworkId;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectNetwork(item)}
                    className={`flex items-center justify-between p-3 rounded-2xl cursor-pointer transition-all group ${
                      isSelected
                        ? 'bg-[#00f0ff]/10 border border-[#00f0ff]/30'
                        : 'hover:bg-[#161c24] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      {item.isAll ? (
                        <div className="w-[34px] h-[34px] rounded-full bg-gradient-to-tr from-[#00f0ff] via-[#8247E5] to-[#FF0420] p-0.5 flex items-center justify-center shadow-sm">
                          <div className="w-full h-full bg-[#0d1117] rounded-full flex items-center justify-center">
                            <Layers className="w-4 h-4 text-[#00f0ff]" />
                          </div>
                        </div>
                      ) : (
                        <CryptoIcon symbol={item.symbol} size={34} />
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-bold transition-colors ${
                            isSelected ? 'text-[#00f0ff]' : 'text-white group-hover:text-[#00f0ff]'
                          }`}>
                            {item.name}
                          </span>
                          {item.isCustom && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-md">
                              {isId ? 'Kustom' : 'Custom'}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {item.isAll ? (isId ? 'Semua Koin & Token Terpadu' : 'Unified Multi-Chain Assets') : item.symbol}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isEditMode && item.isCustom && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            NativeBridge.hapticFeedback('medium');
                            if (item.networkId) deleteCustomNetwork(item.networkId);
                          }}
                          className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded-lg transition-colors"
                          title={isId ? 'Hapus Jaringan' : 'Delete Network'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      {item.networkId === 'solana' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            NativeBridge.hapticFeedback('light');
                            setShowSolanaNodeModal(true);
                          }}
                          className="py-1 px-2.5 rounded-lg bg-[#14F195]/20 hover:bg-[#14F195]/30 text-[#14F195] text-[10px] font-bold flex items-center gap-1 border border-[#14F195]/40 transition-colors shadow-sm"
                          title={isId ? 'Kelola & Uji Node Solana' : 'Manage & Test Solana Nodes'}
                        >
                          <Server className="w-3 h-3" />
                          <span>Node</span>
                        </button>
                      )}
                      {isSelected && (
                        <Check className="w-5 h-5 text-[#00f0ff]" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Button: Add network */}
            <div className="pt-2 shrink-0">
              <button
                onClick={() => {
                  NativeBridge.hapticFeedback('medium');
                  setView('add_form');
                }}
                className="w-full py-3.5 bg-white hover:bg-slate-200 active:scale-[0.98] text-black font-bold text-sm rounded-full transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                <Plus className="w-4 h-4" />
                {isId ? 'Tambah Jaringan' : 'Add Network'}
              </button>
            </div>
          </div>
        ) : (
          /* Add Network View */
          <div className="space-y-4 flex flex-col flex-1 overflow-hidden">
            {/* Top Bar with Back */}
            <div className="flex items-center justify-between pb-1 shrink-0">
              <button
                onClick={() => setView('list')}
                className="text-slate-400 hover:text-white p-1 flex items-center gap-1 text-xs font-semibold"
              >
                <ArrowLeft className="w-4 h-4" />
                {isId ? 'Kembali' : 'Back'}
              </button>
              <h2 className="text-base font-bold text-white">
                {isId ? 'Tambah Jaringan Kustom' : 'Add Custom Network'}
              </h2>
              <div className="w-6" />
            </div>

            {/* Quick Presets */}
            <div className="space-y-2 shrink-0">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold px-1">
                <span>{isId ? 'Tambah Cepat Populer' : 'Popular Quick Add'}</span>
                <Zap className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {PRESET_NETWORKS.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleQuickAddPreset(p)}
                    className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#161c24] hover:bg-[#1f2835] border border-[#212835] hover:border-[#00f0ff]/40 rounded-xl text-xs text-white font-medium transition-all"
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                    <Plus className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Network Form */}
            <form onSubmit={handleSaveCustomNetwork} className="space-y-3 overflow-y-auto flex-1 pr-1 no-scrollbar">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  {isId ? 'Nama Jaringan *' : 'Network Name *'}
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder={isId ? 'Contoh: Morph L2 / Linea' : 'e.g., Morph L2 / Linea'}
                  required
                  className="w-full px-3.5 py-2.5 bg-[#161c24] border border-[#212835] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1 flex justify-between">
                  <span>{isId ? 'URL RPC Baru *' : 'New RPC URL *'}</span>
                  {rpcStatus === 'success' && <span className="text-emerald-400">{isId ? '✓ RPC Valid' : '✓ Valid RPC'}</span>}
                  {rpcStatus === 'error' && <span className="text-rose-400">{isId ? '✗ RPC Gagal' : '✗ RPC Failed'}</span>}
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={formRpcUrl}
                    onChange={e => {
                      setFormRpcUrl(e.target.value);
                      setRpcStatus('idle');
                    }}
                    placeholder="https://..."
                    required
                    className="flex-1 px-3.5 py-2.5 bg-[#161c24] border border-[#212835] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                  />
                  <button
                    type="button"
                    onClick={handleTestRpc}
                    disabled={isTestingRpc || !formRpcUrl.trim()}
                    className="px-3 py-2.5 bg-[#212835] hover:bg-[#2b3545] disabled:opacity-50 text-xs font-semibold text-[#00f0ff] rounded-xl transition-all"
                  >
                    {isTestingRpc ? 'Ping...' : (isId ? 'Tes RPC' : 'Test RPC')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    {isId ? 'ID Rantai (Chain ID) *' : 'Chain ID *'}
                  </label>
                  <input
                    type="number"
                    value={formChainId}
                    onChange={e => setFormChainId(e.target.value)}
                    placeholder={isId ? 'Contoh: 2818' : 'e.g., 2818'}
                    required
                    className="w-full px-3.5 py-2.5 bg-[#161c24] border border-[#212835] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    {isId ? 'Simbol Mata Uang *' : 'Currency Symbol *'}
                  </label>
                  <input
                    type="text"
                    value={formSymbol}
                    onChange={e => setFormSymbol(e.target.value)}
                    placeholder={isId ? 'Contoh: ETH / AVAX' : 'e.g., ETH / AVAX'}
                    required
                    className="w-full px-3.5 py-2.5 bg-[#161c24] border border-[#212835] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  {isId ? 'URL Block Explorer (Opsional)' : 'Block Explorer URL (Optional)'}
                </label>
                <input
                  type="url"
                  value={formExplorer}
                  onChange={e => setFormExplorer(e.target.value)}
                  placeholder="https://explorer..."
                  className="w-full px-3.5 py-2.5 bg-[#161c24] border border-[#212835] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d0df] text-black font-bold text-xs rounded-xl shadow-lg shadow-[#00f0ff]/20 transition-all flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  {isId ? 'Simpan & Aktifkan Jaringan' : 'Save & Activate Network'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      <SolanaNodeModal
        isOpen={showSolanaNodeModal}
        onClose={() => setShowSolanaNodeModal(false)}
      />
    </div>
  );
};

