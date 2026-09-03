import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import {
  X,
  Plus,
  Key,
  Check,
  Shield,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Zap,
  Eye
} from 'lucide-react';
import { formatAddress } from '../services/crypto';

interface AccountModalProps {
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const {
    activeAccount,
    accounts,
    switchAccount,
    addAccount,
    importNewAccountPK,
    t
  } = useWallet();

  const [mode, setMode] = useState<'list' | 'create' | 'import_pk'>('list');
  const [newAccountName, setNewAccountName] = useState('');
  const [pkInput, setPkInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreateAccount = async () => {
    setLoading(true);
    setError('');
    try {
      await addAccount(newAccountName.trim() || undefined);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Gagal menambahkan akun.');
    } finally {
      setLoading(false);
    }
  };

  const handleImportPK = async () => {
    setLoading(true);
    setError('');
    try {
      await importNewAccountPK(pkInput.trim(), newAccountName.trim() || undefined);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Private Key tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 select-none animate-fade-in">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-white">{t('accounts')}</h3>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono font-semibold">
              {accounts.length} Akun
            </span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode: List of Accounts */}
        {mode === 'list' && (
          <div className="space-y-3">
            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
              {accounts.map(acc => {
                const isActive = acc.id === activeAccount?.id;
                const isWeb3 = acc.type === 'web3_connect';
                const isWatch = acc.type === 'watch_only';

                return (
                  <div
                    key={acc.id}
                    onClick={() => {
                      switchAccount(acc.id);
                      onClose();
                    }}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      isActive
                        ? 'bg-blue-600/15 border-blue-500/60 text-white shadow-sm'
                        : 'bg-slate-950 border-slate-800/80 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-sm shrink-0 ${
                          isWeb3
                            ? 'bg-gradient-to-tr from-amber-500 to-orange-600'
                            : isWatch
                            ? 'bg-gradient-to-tr from-slate-600 to-slate-800'
                            : 'bg-gradient-to-tr from-blue-600 to-indigo-600'
                        }`}
                      >
                        {isWeb3 ? (
                          acc.connector === 'metamask' ? '🦊' : acc.connector === 'phantom' ? '👻' : '⚡'
                        ) : isWatch ? (
                          <Eye className="w-4 h-4 text-slate-300" />
                        ) : (
                          (acc.name || 'AC').slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="truncate min-w-0">
                        <div className="text-xs font-semibold flex items-center gap-1.5 truncate">
                          <span className="truncate">{acc.name}</span>
                          {isWeb3 && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold shrink-0">
                              Web3
                            </span>
                          )}
                          {isWatch && (
                            <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 text-[9px] font-bold shrink-0">
                              Watch
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {formatAddress(acc.address, 6, 4)}
                        </div>
                      </div>
                    </div>

                    {isActive && <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setMode('create')}
                className="py-2 px-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Akun Baru</span>
              </button>

              <button
                onClick={() => setMode('import_pk')}
                className="py-2 px-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all"
              >
                <Key className="w-3.5 h-3.5" />
                <span>Impor Key</span>
              </button>
            </div>
          </div>
        )}

        {/* Mode: Create Account */}
        {mode === 'create' && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-300">Buat Akun Derivasi Baru</h4>
            <input
              type="text"
              value={newAccountName}
              onChange={e => setNewAccountName(e.target.value)}
              placeholder={`Account ${accounts.length + 1}`}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />

            {error && (
              <div className="text-xs text-red-400 bg-red-500/10 p-2 rounded-lg">{error}</div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setMode('list')}
                className="w-1/2 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
              >
                Batal
              </button>
              <button
                disabled={loading}
                onClick={handleCreateAccount}
                className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl"
              >
                {loading ? 'Membuat...' : 'Buat Sekarang'}
              </button>
            </div>
          </div>
        )}

        {/* Mode: Import PK */}
        {mode === 'import_pk' && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-300">Impor via Private Key</h4>

            <input
              type="text"
              value={newAccountName}
              onChange={e => setNewAccountName(e.target.value)}
              placeholder="Nama Akun (Opsional)..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
            />

            <textarea
              rows={3}
              value={pkInput}
              onChange={e => setPkInput(e.target.value)}
              placeholder="0x..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs font-mono text-white focus:outline-none focus:border-blue-500 resize-none"
            />

            {error && (
              <div className="text-xs text-red-400 bg-red-500/10 p-2 rounded-lg">{error}</div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setMode('list')}
                className="w-1/2 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
              >
                Batal
              </button>
              <button
                disabled={loading || !pkInput}
                onClick={handleImportPK}
                className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl"
              >
                {loading ? 'Mengimpor...' : 'Impor Akun'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
