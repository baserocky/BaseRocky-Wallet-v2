import React, { useState } from 'react';
import { X, ArrowDownLeft, Gift, Zap, CheckCircle2, History, Filter } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ReferralRewardRecord } from '../types';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface ReferralHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  rewards: ReferralRewardRecord[];
  totalEarnedUsd: number;
}

export const ReferralHistoryModal: React.FC<ReferralHistoryModalProps> = ({
  isOpen,
  onClose,
  rewards,
  totalEarnedUsd
}) => {
  const { isId } = useAppLanguage();
  const [filter, setFilter] = useState<'all' | 'invite_bonus' | 'trade_rebate' | 'bind_bonus'>('all');

  if (!isOpen) return null;

  const safeRewards = rewards || [];
  const filteredRewards = safeRewards.filter(r => {
    if (filter === 'all') return true;
    return r.type === filter;
  });

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          className="relative w-full max-w-md rounded-3xl bg-[#0d111b] border border-gray-800 shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 border-b border-gray-800/80 bg-gray-900/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
                <History className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{isId ? 'Riwayat Hadiah' : 'Rewards History'}</h3>
                <p className="text-[11px] text-gray-400">
                  {isId ? 'Semua bonus & rabat trading yang dikreditkan' : 'All credited bonuses & trading rebates'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stats Bar */}
          <div className="p-4 bg-gradient-to-r from-cyan-950/40 via-gray-900 to-blue-950/30 border-b border-gray-800/60 flex items-center justify-between">
            <div>
              <span className="text-xs text-gray-400">{isId ? 'Total Hadiah Terkumpul' : 'Cumulative Rewards'}</span>
              <div className="text-2xl font-black text-white mt-0.5">
                +{totalEarnedUsd.toFixed(2)} <span className="text-sm font-semibold text-cyan-400">USDT</span>
              </div>
            </div>
            <div className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isId ? 'Langsung ke Saldo Dompet' : 'Direct Wallet Balance'}</span>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800/60 overflow-x-auto">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-cyan-500 text-black font-bold'
                  : 'bg-gray-800/80 text-gray-400 hover:text-white'
              }`}
            >
              {isId ? 'Semua' : 'All'} ({safeRewards.length})
            </button>
            <button
              onClick={() => setFilter('invite_bonus')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'invite_bonus'
                  ? 'bg-cyan-500 text-black font-bold'
                  : 'bg-gray-800/80 text-gray-400 hover:text-white'
              }`}
            >
              {isId ? 'Undangan' : 'Invites'}
            </button>
            <button
              onClick={() => setFilter('trade_rebate')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'trade_rebate'
                  ? 'bg-cyan-500 text-black font-bold'
                  : 'bg-gray-800/80 text-gray-400 hover:text-white'
              }`}
            >
              {isId ? 'Rabat Swap' : 'Swap Rebates'}
            </button>
            <button
              onClick={() => setFilter('bind_bonus')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'bind_bonus'
                  ? 'bg-cyan-500 text-black font-bold'
                  : 'bg-gray-800/80 text-gray-400 hover:text-white'
              }`}
            >
              {isId ? 'Bonus Sambutan' : 'Welcome Bonus'}
            </button>
          </div>

          {/* Records List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {filteredRewards.length === 0 ? (
              <div className="py-12 text-center text-gray-500 text-sm">
                {isId ? 'Tidak ada catatan hadiah pada filter ini.' : 'No reward records found under this filter.'}
              </div>
            ) : (
              filteredRewards.map(record => (
                <div
                  key={record.id}
                  className="p-3 rounded-2xl bg-gray-900/60 border border-gray-800 flex items-center justify-between hover:border-gray-700 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        record.type === 'trade_rebate'
                          ? 'bg-blue-500/10 text-blue-400'
                          : record.type === 'bind_bonus'
                          ? 'bg-purple-500/10 text-purple-400'
                          : 'bg-cyan-500/10 text-cyan-400'
                      }`}
                    >
                      {record.type === 'trade_rebate' ? (
                        <Zap className="w-5 h-5" />
                      ) : (
                        <Gift className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-white">{record.title}</div>
                      <div className="text-[11px] text-gray-400 flex items-center gap-2 mt-0.5">
                        <span>
                          {new Date(record.timestamp).toLocaleDateString(isId ? 'id-ID' : 'en-US')}{' '}
                          {new Date(record.timestamp).toLocaleTimeString(isId ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {record.fromUser && (
                          <span className="font-mono text-cyan-400">
                            {isId ? 'dari' : 'via'} {record.fromUser}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-bold text-emerald-400">
                      +{record.amountUsd.toFixed(2)} USDT
                    </div>
                    <div className="text-[10px] text-emerald-400/80 uppercase font-semibold mt-0.5">
                      {isId ? 'Dikreditkan' : 'Credited'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-3 border-t border-gray-800/80 bg-gray-950/60 text-center text-xs text-gray-400">
            {isId ? (
              <>Hadiah dikreditkan otomatis ke <span className="text-cyan-400 font-semibold">saldo USDT aktif</span> Anda.</>
            ) : (
              <>Rewards are automatically credited to your live <span className="text-cyan-400 font-semibold">USDT balance</span>.</>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
