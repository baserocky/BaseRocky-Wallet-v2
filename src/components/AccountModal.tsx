import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { formatAddress } from '../services/crypto';
import { NativeBridge } from '../services/nativeBridge';
import { WalletAccount } from '../types';
import {
  X,
  Check,
  Plus,
  Key,
  Copy,
  Wallet,
  Shield,
  Trash2,
  AlertTriangle,
  FileText,
  Eye,
  EyeOff
} from 'lucide-react';

interface AccountModalProps {
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const {
    accounts,
    activeAccount,
    switchAccount,
    addAccount,
    deleteAccount,
    importNewAccountPK,
    importNewAccountMnemonic,
    exportPrivateKey,
    exportMnemonic,
    showToast,
    language
  } = useWallet();
  const isId = language === 'id';

  const [mode, setMode] = useState<'list' | 'create' | 'import_pk' | 'import_phrase'>('list');
  const [newAccountName, setNewAccountName] = useState('');
  const [importPk, setImportPk] = useState('');
  const [importPhrase, setImportPhrase] = useState('');
  const [importName, setImportName] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Per-account deletion state
  const [accountToDelete, setAccountToDelete] = useState<WalletAccount | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Per-account secret export modal state
  const [accountToExport, setAccountToExport] = useState<WalletAccount | null>(null);
  const [exportPin, setExportPin] = useState('');
  const [exportError, setExportError] = useState('');
  const [revealedPk, setRevealedPk] = useState<string | null>(null);
  const [revealedMnemonic, setRevealedMnemonic] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState<'pk' | 'phrase' | null>(null);
  const [showSecretText, setShowSecretText] = useState(false);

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

  const handleImportPK = async (e: React.FormEvent) => {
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

  const handleImportPhrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importPhrase.trim()) return;
    setIsSubmitting(true);
    try {
      if (importNewAccountMnemonic) {
        await importNewAccountMnemonic(importPhrase.trim(), importName.trim() || undefined);
      }
      NativeBridge.hapticFeedback('success');
      showToast({
        type: 'success',
        title: isId ? 'Akun Berhasil Diimpor' : 'Account Imported',
        message: importName.trim() || (isId ? 'Seed phrase berhasil diimpor' : 'Seed phrase imported successfully')
      });
      setMode('list');
      setImportPhrase('');
      setImportName('');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengimpor' : 'Import Failed',
        message: err?.message || (isId ? 'Frasa pemulihan tidak valid' : 'Invalid recovery phrase')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm Single Account Deletion
  const confirmDeleteAccount = async () => {
    if (!accountToDelete) return;
    setIsDeleting(true);
    try {
      await deleteAccount(accountToDelete.id);
      NativeBridge.hapticFeedback('success');
      setAccountToDelete(null);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Menghapus' : 'Failed to Delete',
        message: err?.message || (isId ? 'Gagal menghapus akun ini.' : 'Failed to delete this account.')
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Reveal Account Secret Key / Mnemonic
  const handleRevealAccountKey = async () => {
    if (!accountToExport || !exportPin) {
      setExportError(isId ? 'Masukkan PIN / Passcode Anda' : 'Enter your PIN / Passcode');
      return;
    }
    setExportError('');
    try {
      const pk = await exportPrivateKey(accountToExport.id, exportPin);
      setRevealedPk(pk);
      try {
        const phrase = await exportMnemonic(exportPin);
        setRevealedMnemonic(phrase);
      } catch {
        setRevealedMnemonic(null);
      }
      NativeBridge.hapticFeedback('success');
    } catch {
      setExportError(isId ? 'PIN salah. Silakan coba lagi.' : 'Incorrect PIN. Please try again.');
      NativeBridge.hapticFeedback('error');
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
                {mode === 'list' && (isId ? 'Daftar Akun Dompet' : 'Wallet Accounts')}
                {mode === 'create' && (isId ? 'Buat Akun Baru' : 'Create New Account')}
                {mode === 'import_pk' && (isId ? 'Impor Private Key' : 'Import Private Key')}
                {mode === 'import_phrase' && (isId ? 'Impor Seed Phrase' : 'Import Seed Phrase')}
              </h3>
              <p className="text-[11px] text-slate-400">
                {mode === 'list' && (isId ? `${accounts.length} akun aktif di perangkat` : `${accounts.length} accounts on device`)}
                {mode === 'create' && (isId ? 'Tambahkan sub-wallet turunan baru' : 'Add new derived HD sub-account')}
                {mode === 'import_pk' && (isId ? 'Impor dompet via kunci privat' : 'Import wallet using private key')}
                {mode === 'import_phrase' && (isId ? 'Impor dompet via 12 kata pemulihan' : 'Import wallet using recovery phrase')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2332] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content: Account List */}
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
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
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
                            <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] text-[10px] font-bold border border-[#00f0ff]/30 shrink-0">
                              {isId ? 'Aktif' : 'Active'}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono text-slate-400 block truncate">
                          {formatAddress(acc.address)}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons for this Account */}
                    <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                      {/* Copy Address */}
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.address, acc.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1a2332] transition-colors cursor-pointer"
                        title={isId ? 'Salin alamat' : 'Copy address'}
                      >
                        {copiedId === acc.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>

                      {/* View Private Key for this account */}
                      <button
                        type="button"
                        onClick={() => {
                          NativeBridge.hapticFeedback('medium');
                          setAccountToExport(acc);
                          setExportPin('');
                          setExportError('');
                          setRevealedPk(null);
                          setRevealedMnemonic(null);
                        }}
                        className="p-1.5 rounded-lg text-amber-400/80 hover:text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
                        title={isId ? 'Lihat Kunci Privat' : 'View Private Key'}
                      >
                        <Key className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete this single account */}
                      <button
                        type="button"
                        onClick={() => {
                          NativeBridge.hapticFeedback('medium');
                          setAccountToDelete(acc);
                        }}
                        className="p-1.5 rounded-lg text-red-400/80 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
                        title={isId ? 'Hapus Akun Ini' : 'Delete Account'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action buttons: Create, Import PK, Import Phrase */}
            <div className="pt-2 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMode('create')}
                className="py-2.5 px-2 rounded-xl bg-[#121924] border border-[#212c3d] hover:border-[#00f0ff]/50 text-white font-bold text-[11px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#00f0ff]" />
                <span>{isId ? 'Buat Baru' : 'New'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('import_pk')}
                className="py-2.5 px-2 rounded-xl bg-[#121924] border border-[#212c3d] hover:border-purple-500/50 text-white font-bold text-[11px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <Key className="w-4 h-4 text-purple-400" />
                <span>{isId ? 'Impor Kunci' : 'Import Key'}</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('import_phrase')}
                className="py-2.5 px-2 rounded-xl bg-[#121924] border border-[#212c3d] hover:border-amber-500/50 text-white font-bold text-[11px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <FileText className="w-4 h-4 text-amber-400" />
                <span>{isId ? 'Impor Frasa' : 'Import Phrase'}</span>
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
                className="flex-1 py-2.5 rounded-xl bg-[#121924] border border-[#212c3d] text-slate-300 font-bold text-xs hover:bg-[#1a2332] cursor-pointer"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-[#00f0ff] hover:bg-[#33f3ff] text-black font-black text-xs shadow-lg shadow-[#00f0ff]/20 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (isId ? 'Membuat...' : 'Creating...') : (isId ? 'Buat Sekarang' : 'Create Now')}
              </button>
            </div>
          </form>
        )}

        {/* Import Private Key Form */}
        {mode === 'import_pk' && (
          <form onSubmit={handleImportPK} className="space-y-3">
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
                className="flex-1 py-2.5 rounded-xl bg-[#121924] border border-[#212c3d] text-slate-300 font-bold text-xs hover:bg-[#1a2332] cursor-pointer"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !importPk.trim()}
                className="flex-1 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-xs shadow-lg shadow-purple-500/20 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (isId ? 'Mengimpor...' : 'Importing...') : (isId ? 'Impor Akun' : 'Import Account')}
              </button>
            </div>
          </form>
        )}

        {/* Import Seed Phrase Form */}
        {mode === 'import_phrase' && (
          <form onSubmit={handleImportPhrase} className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">
                {isId ? 'Nama Akun (Opsional)' : 'Account Name (Optional)'}
              </label>
              <input
                type="text"
                value={importName}
                onChange={e => setImportName(e.target.value)}
                placeholder={isId ? 'Contoh: Dompet Cadangan' : 'e.g. Backup Wallet'}
                className="w-full px-3.5 py-2.5 bg-[#121924] border border-[#212c3d] rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">
                {isId ? 'Frasa Pemulihan (12 atau 24 kata)' : 'Recovery Phrase (12 or 24 words)'}
              </label>
              <textarea
                rows={3}
                value={importPhrase}
                onChange={e => setImportPhrase(e.target.value)}
                placeholder="word1 word2 word3..."
                className="w-full px-3.5 py-2.5 bg-[#121924] border border-[#212c3d] rounded-xl text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none leading-relaxed"
                autoFocus
              />
            </div>

            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-300 leading-relaxed">
              {isId
                ? '🔒 Frasa pemulihan dienkripsi secara lokal di perangkat Anda dengan AES-256.'
                : '🔒 Recovery phrase is encrypted locally on your device with AES-256.'}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="flex-1 py-2.5 rounded-xl bg-[#121924] border border-[#212c3d] text-slate-300 font-bold text-xs hover:bg-[#1a2332] cursor-pointer"
              >
                {isId ? 'Kembali' : 'Back'}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !importPhrase.trim()}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (isId ? 'Mengimpor...' : 'Importing...') : (isId ? 'Impor Dompet' : 'Import Wallet')}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* MODAL 1: Confirm Delete Single Account */}
      {accountToDelete && (
        <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-[#141a24] border border-red-500/40 rounded-3xl p-6 space-y-4 shadow-2xl text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto shadow-lg shadow-red-500/10">
              <Trash2 className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">
                {isId ? 'Hapus Akun Ini Saja?' : 'Delete This Account Only?'}
              </h3>
              <p className="text-xs font-bold text-amber-300">
                {accountToDelete.name || 'Account'} ({formatAddress(accountToDelete.address)})
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                {accounts.length > 1
                  ? isId
                    ? `Hanya akun ini yang akan dihapus. Sisa ${accounts.length - 1} akun Anda lainnya akan tetap aman tersimpan di perangkat.`
                    : `Only this account will be removed. Your other ${accounts.length - 1} accounts will remain safe on this device.`
                  : isId
                  ? 'Ini adalah satu-satunya akun di dompet Anda. Menghapusnya akan mereset dompet dari perangkat ini.'
                  : 'This is your only account. Deleting it will erase the wallet from this device.'}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAccountToDelete(null)}
                className="w-1/2 py-3 rounded-xl bg-[#1c2432] text-slate-300 font-bold text-xs hover:bg-[#253042] transition-colors cursor-pointer"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteAccount}
                className="w-1/2 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs shadow-lg shadow-red-600/30 transition-all cursor-pointer"
              >
                {isDeleting ? (isId ? 'Menghapus...' : 'Deleting...') : (isId ? 'Hapus Akun Ini' : 'Delete Account')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Reveal Secret Key for Specific Account */}
      {accountToExport && (
        <div className="fixed inset-0 z-60 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-[#141a24] border border-amber-500/40 rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#212c3d] pb-2.5">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <Key className="w-4 h-4 text-amber-400" />
                <span>{isId ? 'Kunci Privat Akun' : 'Account Private Key'}</span>
              </div>
              <button
                onClick={() => setAccountToExport(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-300">
              <span className="text-slate-400 block">{isId ? 'Akun:' : 'Account:'}</span>
              <span className="font-bold text-white">{accountToExport.name || 'Account'}</span>
              <span className="font-mono text-slate-400 block text-[11px]">{formatAddress(accountToExport.address)}</span>
            </div>

            {!revealedPk ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  {isId ? 'Masukkan PIN / Passcode untuk melihat kunci privat:' : 'Enter your PIN / Passcode to view private key:'}
                </p>
                <input
                  type="password"
                  value={exportPin}
                  onChange={e => {
                    setExportPin(e.target.value);
                    setExportError('');
                  }}
                  placeholder="PIN / Passcode..."
                  className="w-full bg-[#0e1218] border border-[#212c3d] rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-400 font-mono text-center tracking-widest"
                  autoFocus
                />

                {exportError && (
                  <div className="text-xs text-red-400 bg-red-950/40 p-2.5 rounded-xl border border-red-500/30">
                    {exportError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleRevealAccountKey}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
                >
                  {isId ? 'Buka Kunci Privat' : 'Unlock Private Key'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-amber-300 font-bold">
                    <span>Private Key (EVM)</span>
                    <button
                      type="button"
                      onClick={() => setShowSecretText(!showSecretText)}
                      className="text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      {showSecretText ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{showSecretText ? (isId ? 'Sembunyikan' : 'Hide') : (isId ? 'Tampilkan' : 'Show')}</span>
                    </button>
                  </div>
                  <div className="bg-[#0e1218] p-3 rounded-xl border border-[#212c3d] text-xs font-mono text-amber-300 break-all select-all max-h-24 overflow-y-auto">
                    {showSecretText ? revealedPk : '••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      NativeBridge.copyToClipboard(revealedPk);
                      setCopiedSecret('pk');
                      setTimeout(() => setCopiedSecret(null), 2000);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-amber-500/30 cursor-pointer"
                  >
                    {copiedSecret === 'pk' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSecret === 'pk' ? (isId ? 'Private Key Disalin!' : 'Copied!') : (isId ? 'Salin Private Key' : 'Copy Private Key')}</span>
                  </button>
                </div>

                {revealedMnemonic && (
                  <div className="space-y-1 pt-1 border-t border-[#212c3d]">
                    <span className="text-[11px] text-yellow-300 font-bold block">
                      {isId ? 'Frasa Pemulihan (Seed Phrase HD)' : 'HD Recovery Phrase'}
                    </span>
                    <div className="bg-[#0e1218] p-3 rounded-xl border border-[#212c3d] text-xs font-mono text-yellow-200 select-all leading-relaxed">
                      {showSecretText ? revealedMnemonic : '•••• •••• •••• •••• •••• •••• •••• •••• •••• •••• •••• ••••'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        NativeBridge.copyToClipboard(revealedMnemonic);
                        setCopiedSecret('phrase');
                        setTimeout(() => setCopiedSecret(null), 2000);
                      }}
                      className="w-full py-2 rounded-xl bg-yellow-500/20 border border-yellow-500/40 text-yellow-300 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-yellow-500/30 cursor-pointer"
                    >
                      {copiedSecret === 'phrase' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSecret === 'phrase' ? (isId ? 'Frasa Disalin!' : 'Copied!') : (isId ? 'Salin Frasa' : 'Copy Phrase')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
