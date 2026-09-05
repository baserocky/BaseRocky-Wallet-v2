import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  X,
  Plus,
  Trash2,
  Copy,
  Check,
  AlertCircle,
  Users,
  KeyRound,
  ExternalLink
} from 'lucide-react';
import {
  MASTER_DEVELOPER_WALLET,
  getAuthorizedDeveloperWallets,
  getCustomDeveloperWallets,
  addAuthorizedDeveloperWallet,
  removeAuthorizedDeveloperWallet,
  isValidEvmAddress
} from '../../services/developerAuth';
import { useWallet } from '../../context/WalletContext';
import { NativeBridge } from '../../services/nativeBridge';

interface DeveloperWalletWhitelistModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DeveloperWalletWhitelistModal: React.FC<DeveloperWalletWhitelistModalProps> = ({
  isOpen,
  onClose
}) => {
  const { settings, activeAccount, showToast } = useWallet();
  const [customWallets, setCustomWallets] = useState<string[]>([]);
  const [newWalletInput, setNewWalletInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null);

  const feeRecipient = settings.protocolFee?.feeRecipientAddress;

  const loadWallets = () => {
    setCustomWallets(getCustomDeveloperWallets());
  };

  useEffect(() => {
    if (isOpen) {
      loadWallets();
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddWallet = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const clean = newWalletInput.trim();
    if (!clean) {
      setErrorMsg('Masukkan alamat wallet EVM (0x...).');
      NativeBridge.hapticFeedback('error');
      return;
    }

    const result = addAuthorizedDeveloperWallet(clean);
    if (result.success) {
      NativeBridge.hapticFeedback('success');
      setSuccessMsg(result.message);
      setNewWalletInput('');
      loadWallets();
      showToast('Alamat wallet berhasil ditambahkan ke Whitelist Pengembang!', 'success');
    } else {
      NativeBridge.hapticFeedback('error');
      setErrorMsg(result.message);
    }
  };

  const handleRemoveWallet = (addr: string) => {
    NativeBridge.hapticFeedback('medium');
    const result = removeAuthorizedDeveloperWallet(addr);
    if (result.success) {
      setSuccessMsg(result.message);
      loadWallets();
      showToast('Alamat telah dihapus dari Whitelist.', 'info');
    } else {
      setErrorMsg(result.message);
    }
  };

  const handleCopy = (address: string) => {
    navigator.clipboard.writeText(address);
    setCopiedAddress(address);
    NativeBridge.hapticFeedback('light');
    setTimeout(() => setCopiedAddress(null), 2000);
  };

  const allAuthorized = getAuthorizedDeveloperWallets(feeRecipient);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#111622] border border-[#233146] rounded-3xl p-6 space-y-5 shadow-2xl animate-fade-in relative overflow-hidden">
        {/* Ambient Top Glow */}
        <div className="absolute -top-20 -right-20 w-40 h-40 bg-[#00f0ff]/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1f2a3c] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Whitelist Alamat Pengembang</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {allAuthorized.length} Terdaftar
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Hanya alamat di bawah ini yang diizinkan mengakses Developer Control.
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

        {/* Info Banner */}
        <div className="p-3 bg-[#0a0e14] border border-[#1b2535] rounded-2xl text-[11px] text-slate-400 space-y-1">
          <div className="flex items-center gap-1.5 text-amber-400 font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>Perlindungan Kriptografis Akses Penuh</span>
          </div>
          <p>
            User global atau alamat dompet publik yang tidak ada di daftar ini akan <strong>diblokir secara otomatis</strong> tanpa menampilkan form autentikasi apapun.
          </p>
        </div>

        {/* Add Address Form */}
        <form onSubmit={handleAddWallet} className="space-y-2">
          <label className="text-xs font-bold text-slate-300 block font-mono">
            + Tambah Alamat Wallet Pengembang
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newWalletInput}
              onChange={(e) => {
                setNewWalletInput(e.target.value);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              placeholder="0x..."
              className="flex-1 px-3.5 py-2.5 bg-[#0a0e14] border border-[#222d3e] focus:border-[#00f0ff] rounded-xl text-xs font-mono text-white outline-none placeholder:text-slate-600"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-md shadow-[#00f0ff]/20 transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Daftarkan</span>
            </button>
          </div>
          {errorMsg && (
            <p className="text-xs text-[#ff3b69] font-medium flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{errorMsg}</span>
            </p>
          )}
          {successMsg && (
            <p className="text-xs text-emerald-400 font-medium flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>{successMsg}</span>
            </p>
          )}
        </form>

        {/* Address List */}
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">
            Daftar Alamat Berwenang:
          </div>

          {/* 1. Master Developer Wallet */}
          <div className="p-3 bg-[#0a0e14] border border-[#222f42] rounded-xl flex items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  Master Owner
                </span>
                {activeAccount?.address?.toLowerCase() === MASTER_DEVELOPER_WALLET.toLowerCase() && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                    Akun Anda
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-white truncate">{MASTER_DEVELOPER_WALLET}</p>
            </div>
            <button
              onClick={() => handleCopy(MASTER_DEVELOPER_WALLET)}
              className="p-2 text-slate-400 hover:text-[#00f0ff] rounded-lg transition-colors shrink-0"
              title="Salin Alamat"
            >
              {copiedAddress === MASTER_DEVELOPER_WALLET ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* 2. Configured Fee Recipient (if different) */}
          {feeRecipient && isValidEvmAddress(feeRecipient) && feeRecipient.toLowerCase() !== MASTER_DEVELOPER_WALLET.toLowerCase() && (
            <div className="p-3 bg-[#0a0e14] border border-[#222f42] rounded-xl flex items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30">
                    Fee Recipient / Treasury
                  </span>
                  {activeAccount?.address?.toLowerCase() === feeRecipient.toLowerCase() && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                      Akun Anda
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-white truncate">{feeRecipient}</p>
              </div>
              <button
                onClick={() => handleCopy(feeRecipient)}
                className="p-2 text-slate-400 hover:text-[#00f0ff] rounded-lg transition-colors shrink-0"
                title="Salin Alamat"
              >
                {copiedAddress === feeRecipient ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          )}

          {/* 3. Custom Registered Team Wallets */}
          {customWallets.map((addr) => (
            <div
              key={addr}
              className="p-3 bg-[#0a0e14] border border-[#1e2837] rounded-xl flex items-center justify-between gap-2"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    Pengembang Tambahan
                  </span>
                  {activeAccount?.address?.toLowerCase() === addr.toLowerCase() && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                      Akun Anda
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-white truncate">{addr}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => handleCopy(addr)}
                  className="p-2 text-slate-400 hover:text-[#00f0ff] rounded-lg transition-colors"
                  title="Salin Alamat"
                >
                  {copiedAddress === addr ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => handleRemoveWallet(addr)}
                  className="p-2 text-slate-400 hover:text-[#ff3b69] rounded-lg transition-colors"
                  title="Hapus dari Whitelist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-[#1f2a3c] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-6 bg-[#1a2332] hover:bg-[#233044] text-white font-bold text-xs rounded-xl transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
