import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  X,
  Search,
  ExternalLink,
  Compass,
  ShieldCheck,
  Sparkles,
  Layers,
  ArrowUpRight,
  TrendingUp,
  Cpu,
  Globe
} from 'lucide-react';

interface DAppsModalProps {
  onClose: () => void;
  onOpenWeb3Connect?: () => void;
}

interface DAppItem {
  name: string;
  category: 'defi' | 'dex' | 'nft' | 'tools';
  url: string;
  icon: string;
  descriptionId: string;
  descriptionEn: string;
  isPopular?: boolean;
}

const DAPPS_LIST: DAppItem[] = [
  {
    name: 'Uniswap V3',
    category: 'dex',
    url: 'https://app.uniswap.org',
    icon: '🦄',
    descriptionId: 'DEX multichain terbesar untuk swap token on-chain.',
    descriptionEn: 'The leading decentralized crypto trading protocol.',
    isPopular: true
  },
  {
    name: 'Aerodrome Finance',
    category: 'dex',
    url: 'https://aerodrome.finance',
    icon: '✈️',
    descriptionId: 'Hub likuiditas utama & automated market maker di Base network.',
    descriptionEn: 'Central liquidity hub and AMM on Base network.',
    isPopular: true
  },
  {
    name: 'DexScreener',
    category: 'tools',
    url: 'https://dexscreener.com',
    icon: '📊',
    descriptionId: 'Grafik real-time, orderbook, dan tracking token baru.',
    descriptionEn: 'Real-time charts, liquidity analytics, and trending pairs.',
    isPopular: true
  },
  {
    name: 'Aave V3',
    category: 'defi',
    url: 'https://app.aave.com',
    icon: '👻',
    descriptionId: 'Protokol pinjam-meminjam likuiditas non-kustodial terkemuka.',
    descriptionEn: 'Non-custodial liquidity protocol to earn interest & borrow.',
    isPopular: true
  },
  {
    name: 'OpenSea',
    category: 'nft',
    url: 'https://opensea.io',
    icon: '🌊',
    descriptionId: 'Pasar NFT multichain terbesar di Web3.',
    descriptionEn: 'The largest Web3 marketplace for NFTs and crypto collectibles.'
  },
  {
    name: 'Raydium',
    category: 'dex',
    url: 'https://raydium.io',
    icon: '⚡',
    descriptionId: 'AMM on-chain cepat di ekosistem Solana.',
    descriptionEn: 'High-speed on-chain AMM powered by Solana.'
  },
  {
    name: '1inch Network',
    category: 'dex',
    url: 'https://app.1inch.io',
    icon: '🦄',
    descriptionId: 'Agregator DEX untuk mendapatkan harga swap terbaik.',
    descriptionEn: 'DEX aggregator offering the best swap rates across pools.'
  },
  {
    name: 'CoinGecko On-Chain',
    category: 'tools',
    url: 'https://www.coingecko.com',
    icon: '🦎',
    descriptionId: 'Data fundamental dan harga aset kripto global.',
    descriptionEn: 'Comprehensive cryptocurrency market data and intelligence.'
  }
];

export const DAppsModal: React.FC<DAppsModalProps> = ({ onClose, onOpenWeb3Connect }) => {
  const { language, settings } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<'all' | 'dex' | 'defi' | 'nft' | 'tools'>('all');

  const filteredDApps = DAPPS_LIST.filter(item => {
    const matchesCat = selectedCat === 'all' || item.category === selectedCat;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (isId ? item.descriptionId : item.descriptionEn).toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleOpenDApp = (url: string) => {
    NativeBridge.hapticFeedback('medium');
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-[#111722] border border-[#1f293d] rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#1c2638]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#00f0ff]/20 to-purple-500/20 border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff]">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>{isId ? 'Penjelajah Web3 DApps' : 'Web3 DApps Explorer'}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/15 text-[#00f0ff] text-[10px] font-mono font-bold">
                  EVM & Solana
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                {isId ? 'Jelajahi dan hubungkan ke ribuan aplikasi terdesentralisasi' : 'Discover and interact with top decentralized applications'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#1c2432] hover:bg-[#253042] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search bar & Web3Connect Trigger */}
        <div className="pt-3 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={isId ? 'Cari nama dApp atau URL...' : 'Search dApp name or URL...'}
              className="w-full pl-9 pr-4 py-2.5 bg-[#0a0f18] border border-[#1e2a3c] focus:border-[#00f0ff] rounded-2xl text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
            />
          </div>

          {onOpenWeb3Connect && (
            <div className="p-3 bg-gradient-to-r from-purple-950/40 via-[#101827] to-[#09222c] border border-purple-500/30 rounded-2xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-purple-400 shrink-0" />
                <span className="text-xs text-slate-200">
                  {isId ? 'Ingin koneksikan dompet ke DApp eksternal?' : 'Connect wallet to external DApp?'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWeb3Connect();
                }}
                className="px-3 py-1.5 bg-purple-500 hover:bg-purple-400 text-white font-extrabold text-[11px] rounded-xl transition-all shadow-md shrink-0 cursor-pointer"
              >
                {isId ? 'Buka Web3 Connect' : 'Open Web3 Connect'}
              </button>
            </div>
          )}

          {/* Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {[
              { id: 'all', labelId: 'Semua', labelEn: 'All' },
              { id: 'dex', labelId: 'DEX & Swap', labelEn: 'DEX & Swap' },
              { id: 'defi', labelId: 'DeFi & Yield', labelEn: 'DeFi & Yield' },
              { id: 'nft', labelId: 'NFT Pasar', labelEn: 'NFT Markets' },
              { id: 'tools', labelId: 'Analitik & Tools', labelEn: 'Analytics' }
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setSelectedCat(cat.id as any);
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all ${
                  selectedCat === cat.id
                    ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                    : 'bg-[#141d2a] text-slate-300 hover:bg-[#1b2638] border border-[#202c3e]'
                }`}
              >
                {isId ? cat.labelId : cat.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* DApp Cards List */}
        <div className="flex-1 overflow-y-auto mt-3 pr-0.5 space-y-2">
          {filteredDApps.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Globe className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-xs">{isId ? 'Tidak ada DApp yang cocok' : 'No DApps matched your search'}</p>
            </div>
          ) : (
            filteredDApps.map((dapp, idx) => (
              <div
                key={idx}
                onClick={() => handleOpenDApp(dapp.url)}
                className="p-3 bg-[#0d131e] hover:bg-[#131b2b] border border-[#1d273a] hover:border-[#00f0ff]/40 rounded-2xl flex items-center justify-between gap-3 cursor-pointer group transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#172132] border border-[#233146] flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform shadow-inner">
                    {dapp.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white group-hover:text-[#00f0ff] transition-colors truncate">
                        {dapp.name}
                      </span>
                      {dapp.isPopular && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          HOT
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {isId ? dapp.descriptionId : dapp.descriptionEn}
                    </p>
                    <span className="text-[9.5px] font-mono text-slate-500 block truncate">
                      {dapp.url}
                    </span>
                  </div>
                </div>

                <div className="p-2 rounded-xl bg-[#141e2c] group-hover:bg-[#00f0ff] group-hover:text-black text-slate-400 shrink-0 transition-all">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Security badge */}
        <div className="pt-3 border-t border-[#1c2638] mt-2 flex items-center justify-between text-[10px] text-slate-400">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isId ? 'Koneksi Non-Kustodial Aman' : 'Secure Non-Custodial Connection'}</span>
          </div>
          <span>BaseRocky Web3 Browser</span>
        </div>
      </div>
    </div>
  );
};
