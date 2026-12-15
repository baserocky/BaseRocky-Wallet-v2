import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { X, ShieldCheck, KeyRound, Copy, Check, AlertTriangle } from 'lucide-react';
import { formatAddress } from '../services/crypto';
import { evaluateLocalFirewallPolicy } from '../services/aiGuardianService';

interface SignatureModalProps {
  onClose: () => void;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({ onClose }) => {
  const { activeAccount, signPersonalMessage, t, settings } = useWallet();
  const isId = settings?.language === 'id';
  const [message, setMessage] = useState(
    isId
      ? 'Selamat datang di BaseRocky Wallet! Verifikasi kepemilikan dompet.'
      : 'Welcome to BaseRocky Wallet! Verify wallet ownership.'
  );
  const [signature, setSignature] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const guardianCheck = evaluateLocalFirewallPolicy({
    intentType: 'signature',
    userAddress: activeAccount?.address || '',
    messagePayload: message,
    language: isId ? 'id' : 'en'
  });

  const handleSign = async () => {
    if (!message.trim()) {
      setError(isId ? 'Pesan tidak boleh kosong.' : 'Message cannot be empty.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const sig = await signPersonalMessage(message);
      setSignature(sig);
    } catch (err: any) {
      setError(err?.message || (isId ? 'Gagal menandatangani pesan.' : 'Failed to sign message.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (signature) {
      navigator.clipboard.writeText(signature);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{isId ? 'Tanda Tangani Pesan (personal_sign)' : 'Sign Message (personal_sign)'}</h3>
              <span className="text-[10px] text-slate-400 font-mono">
                {activeAccount ? formatAddress(activeAccount.address, 6, 4) : ''}
              </span>
            </div>
          </div>

          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="text-slate-400 font-medium block mb-1">
              {isId ? 'Isi Pesan / Plaintext Payload:' : 'Message Content / Plaintext Payload:'}
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={e => setMessage(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-200 focus:outline-none focus:border-blue-500 resize-none font-mono"
            />
          </div>

          {guardianCheck.localThreats.length > 0 && (
            <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-[11px] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{guardianCheck.localThreats.join(' ')}</span>
            </div>
          )}

          {error && <div className="text-xs text-red-400">{error}</div>}

          <button
            disabled={loading || guardianCheck.blockedByPolicy}
            onClick={handleSign}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-600/20"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {guardianCheck.blockedByPolicy
                ? isId ? 'Diblokir AI Guardian' : 'Blocked by AI Guardian'
                : loading
                ? isId ? 'Menandatangani...' : 'Signing...'
                : isId ? 'Tandatangani Secara Kriptografis' : 'Cryptographically Sign'}
            </span>
          </button>

          {signature && (
            <div className="space-y-1.5 bg-slate-950 p-3 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                  {isId ? 'Hasil Tanda Tangan (Hex):' : 'Signature Output (Hex):'}
                </span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300 font-medium"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
                </button>
              </div>
              <div className="text-[11px] font-mono text-slate-300 break-all leading-snug">
                {signature}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
