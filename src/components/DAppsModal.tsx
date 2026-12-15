import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { BASE_DAPPS } from '../services/dapps';
import { DAppItem } from '../types';
import { NativeBridge } from '../services/nativeBridge';
import {
  X,
  Compass,
  Search,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Link2
} from 'lucide-react';
import { evaluateLocalFirewallPolicy } from '../services/aiGuardianService';

interface DAppsModalProps {
  onClose: () => void;
  onOpenWeb3Connect?: () => void;
}

export const DAppsModal: React.FC<DAppsModalProps> = ({ onClose, onOpenWeb3Connect }) => {
  const { language, activeAddress, showToast } = useWallet();
  const isId = language === 'id';

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = ['All', 'DeFi', 'DEX', 'NFT', 'Tools'];

  const searchUrlRisk = search.includes('.') || search.startsWith('http')
    ? evaluateLocalFirewallPolicy({
        intentType: 'dapp',
        userAddress: activeAddress || '',
        dappUrl: search.trim(),
        language: isId ? 'id' : 'en'
      })
    : null;

  const filteredDApps = BASE_DAPPS.filter(app => {
    const matchesSearch = !search ||
      app.name.toLowerCase().includes(search.toLowerCase()) ||
      app.description.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === 'All' || app.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCat;
  });

  const handleOpenDApp = (dapp: DAppItem) => {
    const check = evaluateLocalFirewallPolicy({
      intentType: 'dapp',
      userAddress: activeAddress || '',
      dappUrl: dapp.url,
      language: isId ? 'id' : 'en'
    });
    if (check.blockedByPolicy) {
      NativeBridge.hapticFeedback('error');
      showToast({
        type: 'error',
        title: isId ? 'dApp Diblokir AI Guardian!' : 'dApp Blocked by AI Guardian!',
        message: check.policyReason || 'Suspicious dApp URL'
      });
      return;
    }
    NativeBridge.hapticFeedback('medium');
    NativeBridge.copyToClipboard(dapp.url);
    showToast({
      type: 'success',
      title: isId ? 'URL dApp Aman & Disalin' : 'Safe dApp URL Copied',
      message: `${dapp.name} lolos verifikasi AI Security Guardian.`
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="w-full sm:max-w-lg bg-[#0a0f18] border border-[#1d2737] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1d2737] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center">
              <Compass className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {isId ? 'Jelajah Web3 dApps' : 'Explore Web3 dApps'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isId ? 'DEX, DeFi Hub & Ekosistem Terdesentralisasi' : 'DEX, DeFi Hub & Decentralized Ecosystem'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenWeb3Connect && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWeb3Connect();
                }}
                className="px-2.5 py-1 rounded-xl bg-[#00f0ff]/10 hover:bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30 text-xs font-bold flex items-center gap-1 transition-all"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>WalletConnect</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2332] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Categories */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={isId ? 'Cari dApp atau masukkan URL...' : 'Search dApp or enter URL...'}
              className="w-full pl-9 pr-3.5 py-2.5 bg-[#121924] border border-[#212c3d] rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-400"
            />
          </div>

          {searchUrlRisk?.blockedByPolicy ? (
            <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-[11px] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{searchUrlRisk.policyReason}</span>
            </div>
          ) : (
            <div className="px-2.5 py-1.5 rounded-xl bg-emerald-950/25 border border-emerald-500/25 text-emerald-300 text-[11px] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{isId ? 'AI Guardian Phishing Shield Aktif memindai URL dApp' : 'AI Guardian Phishing Shield Active'}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setSelectedCategory(cat);
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-[#121924] text-slate-400 hover:text-white border border-[#212c3d]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* dApps List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {filteredDApps.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              {isId ? 'Tidak ada dApp yang cocok' : 'No matching dApps found'}
            </div>
          ) : (
            filteredDApps.map(dapp => (
              <div
                key={dapp.id}
                onClick={() => handleOpenDApp(dapp)}
                className="p-3.5 rounded-2xl bg-[#121924] border border-[#212c3d] hover:border-purple-500/40 transition-all cursor-pointer flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#0d121a] border border-[#212c3d] flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                    {dapp.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white group-hover:text-purple-300 transition-colors">
                        {dapp.name}
                      </span>
                      {dapp.badge && (
                        <span className="px-1.5 py-0.2 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-bold border border-purple-500/30">
                          {dapp.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {dapp.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-slate-500 group-hover:text-purple-400 shrink-0">
                  <ExternalLink className="w-4 h-4" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
