import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { formatAddress } from '../services/crypto';
import { NativeBridge } from '../services/nativeBridge';
import {
  X,
  Check,
  Plus,
  Key,
  Copy,
  ExternalLink,
  Wallet,
  Shield,
  Layers
} from 'lucide-react';

interface AccountModalProps {
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const { accounts, activeAccount, switchAccount, addAccount, importNewAccountPK, showToast, t, language } = useWallet();
  const isId = language === 'id';

  const [mode, setMode] = useState<'list' | 'create' | 'import'>('list');
  const [newAccountName, setNewAccountName] = useState('');
  const [importPk, setImportPk] = useState('');
  const [importName, setImportName] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelectAccount = (id: string) => {
    NativeBridge.hapticFeedback('medium');
    switchAccount(id);
    onClose();
  };

  const handleCopy = (address: string, id: string) => {
    NativeBridge.copyToClipboard(address);
    NativeBridge.hapticFeedback('success');
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    showToast({
      type: 'success',
      title: isId ? 'Alamat Disalin' : 'Address Copied',
      message: address
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await addAccount(newAccountName.trim() || undefined);
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: isId ? 'Akun Baru Dibuat' : 'New Account Created',
        message: newAccountName.trim() || (isId ? 'Akun baru berhasil ditambahkan' : 'Account successfully added')
      });
      setMode('list');
      setNewAccountName('');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal' : 'Failed',
        message: err?.message || (isId ? 'Gagal membuat akun' : 'Failed to create account')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importPk.trim()) return;
    setIsSubmitting(true);
    try {
      await importNewAccountPK(importPk.trim(), importName.trim() || undefined);
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: isId ? 'Akun Berhasil Diimpor' : 'Account Imported',
        message: importName.trim() || (isId ? 'Private key berhasil diimpor' : 'Private key imported successfully')
      });
      setMode('list');
      setImportPk('');
      setImportName('');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengimpor' : 'Import Failed',
        message: err?.message || (isId ? 'Private key tidak valid' : 'Invalid private key')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="w-full sm:max-w-md bg-[#0d121a] border border-[#212c3d] rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#212c3d] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-[#00f0ff]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {mode === 'list' && (isId ? 'Pilih Akun Dompet' : 'Select Wallet Account')}
                {mode === 'create' && (isId ? 'Buat Akun Baru' : 'Create New Account')}
                {mode === 'import' && (isId ? 'Impor Private Key' : 'Import Private Key')}
              </h3>
              <p className="text-[11px] text-slate-400">
                {mode === 'list' && (isId ? `${accounts.length} akun terdaftar` : `${accounts.length} accounts available`)}
                {mode === 'create' && (isId ? 'Tambahkan sub-wallet turunan HD' : 'Add derived HD sub-account')}
                {mode === 'import' && (isId ? 'Impor dompet mandiri eksternal' : 'Import external self-custody wallet')}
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

        {/* Content */}
        {mode === 'list' && (
          <div className="space-y-3 flex-1 overflow-y-auto pr-1">
            <div className="space-y-2">
              {accounts.map((acc, index) => {
                const isActive = acc.id === activeAccount?.id;
                return (
                  <div
                    key={acc.id}
                    onClick={() => handleSelectAccount(acc.id)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isActive
                        ? 'bg-[#00f0ff]/10 border-[#00f0ff]/50 shadow-md shadow-[#00f0ff]/5'
                        : 'bg-[#121924] border-[#212c3d] hover:border-[#00f0ff]/30'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                          isActive
                            ? 'bg-[#00f0ff] text-black font-black'
                            : 'bg-[#1a2332] text-slate-300 font-mono'
                        }`}
                      >
                        {index + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white truncate">
                            {acc.name || `Account ${index + 1}`}
                          </span>
                          {isActive && (
                            <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] text-[10px] font-bold border border-[#00f0ff]/30">
                              {isId ? 'Aktif' : 'Active'}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono text-slate-400 block truncate">
                          {formatAddress(acc.address)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.address, acc.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#1a2332] transition-colors"
                        title="Copy address"
                      >
                        {copiedId === acc.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action buttons */}
            <div className="pt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('create')}
                className="py-2.5 px-3 rounded-xl bg-[#121924] border border-[#212c3d] hover:border-[#00f0ff]/50 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <Plus className="w-3.5 h-3.5 text-[#00f0ff]" />
                <span>{isId ? 'Buat Akun Baru' : 'New Account'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('import')}
                className="py-2.5 px-3 rounded-xl bg-[#121924] border border-[#212c3d] hover:border-purple-500/50 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <Key className="w-3.5 h-3.5 text-purple-400" />
                <span>{isId ? 'Impor Private Key' : 'Import Key'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Create Account Form */}
        {mode === 'create' && (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">
                {isId ? 'Nama Akun' : 'Account Name'}
              </label>
              <input
                type="text"
                value={newAccountName}
                onChange={e => setNewAccountName(e.target.value)}
                placeholder={isId ? 'Contoh: Akun Trading / Tabungan' : 'e.g. Trading Account'}
                className="w-full px-3.5 py-2.5 bg-[#121924] border border-[#212c3d] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                autoFocus
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="flex-1 py-2.5 rounded-xl bg-[#121924] border border-[#212c3d] text-slate-300 font-bold text-xs hover:bg-[#1a2332]"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#33f3ff] text-black font-black text-xs shadow-lg shadow-[#00f0ff]/20 disabled:opacity-50"
              >
                {isSubmitting ? (isId ? 'Membuat...' : 'Creating...') : (isId ? 'Buat Sekarang' : 'Create Now')}
              </button>
            </div>
          </form>
        )}

        {/* Import Private Key Form */}
        {mode === 'import' && (
          <form onSubmit={handleImport} className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">
                {isId ? 'Nama Akun (Opsional)' : 'Account Name (Optional)'}
              </label>
              <input
                type="text"
                value={importName}
                onChange={e => setImportName(e.target.value)}
                placeholder={isId ? 'Contoh: Dompet External' : 'e.g. External Wallet'}
                className="w-full px-3.5 py-2.5 bg-[#121924] border border-[#212c3d] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">
                Private Key
              </label>
              <input
                type="password"
                value={importPk}
                onChange={e => setImportPk(e.target.value)}
                placeholder="0x..."
                className="w-full px-3.5 py-2.5 bg-[#121924] border border-[#212c3d] rounded-xl text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-400"
                autoFocus
              />
            </div>

            <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-[11px] text-purple-300 leading-relaxed">
              {isId
                ? '🔒 Private key dienkripsi secara lokal di perangkat Anda dengan AES-256 dan tidak pernah dikirim ke server manapun.'
                : '🔒 Private key is encrypted locally on your device with AES-256 and never sent to any server.'}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="flex-1 py-2.5 rounded-xl bg-[#121924] border border-[#212c3d] text-slate-300 font-bold text-xs hover:bg-[#1a2332]"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !importPk.trim()}
                className="flex-1 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-xs shadow-lg shadow-purple-500/20 disabled:opacity-50"
              >
                {isSubmitting ? (isId ? 'Mengimpor...' : 'Importing...') : (isId ? 'Impor Akun' : 'Import Account')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
