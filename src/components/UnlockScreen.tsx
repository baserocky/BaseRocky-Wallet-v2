import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { formatAddress } from '../services/crypto';
import { BaseRockyLogo } from './BaseRockyLogo';
import {
  Lock,
  AlertTriangle,
  Delete,
  Fingerprint,
  RotateCcw,
  Sparkles
} from 'lucide-react';

export const UnlockScreen: React.FC = () => {
  const { activeAccount, unlock, resetWallet, settings, toggleLanguage, t } = useWallet();
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [checkedLostSeed, setCheckedLostSeed] = useState(false);
  const [checkedRestoreSeed, setCheckedRestoreSeed] = useState(false);

  const handleKeypadPress = async (num: string) => {
    if (loading) return;
    NativeBridge.hapticFeedback('light');
    setError('');

    if (passcode.length < 6) {
      const nextPin = passcode + num;
      setPasscode(nextPin);

      if (nextPin.length === 6) {
        setLoading(true);
        try {
          const success = await unlock(nextPin);
          if (!success) {
            NativeBridge.hapticFeedback('error');
            setError(t('wrongPassword'));
            setTimeout(() => {
              setPasscode('');
            }, 600);
          } else {
            NativeBridge.hapticFeedback('success');
          }
        } catch {
          NativeBridge.hapticFeedback('error');
          setError(t('wrongPassword'));
          setTimeout(() => {
            setPasscode('');
          }, 600);
        } finally {
          setLoading(false);
        }
      }
    }
  };

  const handleBackspace = () => {
    if (loading) return;
    NativeBridge.hapticFeedback('light');
    setError('');
    setPasscode(prev => prev.slice(0, -1));
  };

  return (
    <div className="min-h-screen bg-[#0d1117] flex flex-col justify-between p-6 max-w-md mx-auto text-white select-none">
      {/* Top Header / Account profile info + Language Switcher */}
      <div>
        <div className="flex justify-end pt-1">
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              toggleLanguage();
            }}
            className="px-2.5 py-1 rounded-full bg-[#161c24] hover:bg-[#1c2430] border border-[#2b3749] text-xs font-bold text-slate-300 hover:text-white transition-all flex items-center gap-1 active:scale-95 shadow-sm cursor-pointer"
            title={settings.language === 'id' ? 'Ganti ke English' : 'Switch to Bahasa Indonesia'}
          >
            <span>{settings.language === 'id' ? '🇮🇩' : '🇺🇸'}</span>
            <span className="font-mono text-[10px] text-[#00f0ff] uppercase">{settings.language || 'ID'}</span>
          </button>
        </div>

        <div className="pt-2 flex flex-col items-center space-y-3 text-center">
          {/* Avatar badge (BaseRocky mascot puppy) */}
          <div className="relative">
            <BaseRockyLogo size={72} showGlow={true} />
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#00f0ff] border-2 border-[#0d1117] flex items-center justify-center text-[10px] text-black font-bold">
              ✓
            </div>
          </div>

          <div className="space-y-0.5">
            <h2 className="text-lg font-bold text-white tracking-tight">
              {activeAccount?.name || (settings.language === 'id' ? 'Dompet Saya' : 'My Wallet')}
            </h2>
            <p className="text-xs font-mono text-slate-400">
              ID: {activeAccount ? formatAddress(activeAccount.address, 4, 4) : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Center / Passcode section (Screenshot 4 & 5) */}
      <div className="space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-bold text-white tracking-tight">{t('enterPasscode')}</h1>
          <p className="text-xs text-slate-400">{t('enterPasscodeDesc')}</p>
        </div>

        {/* 6 Indicator boxes */}
        <div className="flex justify-center items-center gap-3 py-1">
          {[0, 1, 2, 3, 4, 5].map(idx => {
            const isFilled = idx < passcode.length;
            const isActive = idx === passcode.length;

            return (
              <div
                key={idx}
                className={`w-11 h-13 rounded-2xl flex items-center justify-center transition-all ${
                  isActive
                    ? 'border-2 border-[#00f0ff] bg-[#161c24]'
                    : isFilled
                    ? 'bg-[#1a2332] border border-slate-700'
                    : 'bg-[#161c24] border border-[#212937]'
                }`}
              >
                {isFilled ? (
                  <div className="w-3.5 h-3.5 rounded-full bg-white animate-scale-in" />
                ) : isActive ? (
                  <div className="w-0.5 h-5 bg-[#00f0ff] animate-pulse" />
                ) : null}
              </div>
            );
          })}
        </div>

        {error && (
          <div className="flex items-center justify-center gap-2 text-xs text-[#ff3b69] bg-[#ff3b69]/10 p-2.5 rounded-xl border border-[#ff3b69]/20">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Bottom Numeric Keypad (Screenshot 4 & 5) */}
      <div className="space-y-4 pb-2">
        <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
            <button
              key={num}
              onClick={() => handleKeypadPress(num)}
              className="h-15 rounded-2xl bg-transparent hover:bg-slate-800/60 active:bg-slate-700/60 text-2xl font-semibold text-white flex items-center justify-center transition-all"
            >
              {num}
            </button>
          ))}

          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setShowResetModal(true);
            }}
            title={t('resetWallet')}
            className="h-15 rounded-2xl bg-transparent hover:bg-slate-800/60 active:bg-slate-700/60 text-xs font-semibold text-slate-400 flex items-center justify-center transition-all"
          >
            {t('forgot')}
          </button>

          <button
            onClick={() => handleKeypadPress('0')}
            className="h-15 rounded-2xl bg-transparent hover:bg-slate-800/60 active:bg-slate-700/60 text-2xl font-semibold text-white flex items-center justify-center transition-all"
          >
            0
          </button>

          <button
            onClick={handleBackspace}
            className="h-15 rounded-2xl bg-transparent hover:bg-slate-800/60 active:bg-slate-700/60 text-white flex items-center justify-center transition-all"
          >
            <Delete className="w-6 h-6 text-slate-300" />
          </button>
        </div>
      </div>

      {/* Delete / Reset Wallet Confirmation Modal (Screenshot 6) */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm animate-fade-in p-4">
          <div className="w-full max-w-md bg-[#161c24] border-t border-[#252e3e] rounded-3xl p-6 pb-8 space-y-6 shadow-2xl relative">
            <div className="w-12 h-1.5 bg-slate-600 rounded-full mx-auto" />

            {/* Glowing Pink Warning Icon Badge (Screenshot 6) */}
            <div className="flex flex-col items-center space-y-2">
              <div className="w-16 h-16 rounded-2xl bg-[#ff3b69]/10 border border-[#ff3b69]/30 flex items-center justify-center text-[#ff3b69] shadow-lg shadow-[#ff3b69]/20">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight">{t('deleteWalletPrompt')}</h2>
            </div>

            {/* Checkbox Cards (Screenshot 6) */}
            <div className="space-y-3">
              <div
                onClick={() => setCheckedLostSeed(!checkedLostSeed)}
                className="p-4 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center gap-3 cursor-pointer transition-all"
              >
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                    checkedLostSeed
                      ? 'bg-[#00f0ff] text-black'
                      : 'border-2 border-slate-500'
                  }`}
                >
                  {checkedLostSeed && <span className="font-black text-xs">✓</span>}
                </div>
                <span className="text-xs text-slate-200 leading-relaxed">
                  {t('deleteSeedWarning')}
                </span>
              </div>

              <div
                onClick={() => setCheckedRestoreSeed(!checkedRestoreSeed)}
                className="p-4 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center gap-3 cursor-pointer transition-all"
              >
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                    checkedRestoreSeed
                      ? 'bg-[#00f0ff] text-black'
                      : 'border-2 border-slate-500'
                  }`}
                >
                  {checkedRestoreSeed && <span className="font-black text-xs">✓</span>}
                </div>
                <span className="text-xs text-slate-200 leading-relaxed">
                  {t('deleteRestoreWarning')}
                </span>
              </div>
            </div>

            {/* Action Buttons (Screenshot 6) */}
            <div className="space-y-3 pt-2">
              <button
                disabled={!checkedLostSeed || !checkedRestoreSeed}
                onClick={resetWallet}
                className={`w-full py-4 rounded-full font-bold text-sm transition-all text-center ${
                  checkedLostSeed && checkedRestoreSeed
                    ? 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black shadow-lg shadow-[#00f0ff]/20'
                    : 'bg-[#1c2430] text-slate-500 cursor-not-allowed'
                }`}
              >
                {settings.language === 'id' ? 'Konfirmasi Hapus' : 'Confirm Delete'}
              </button>

              <button
                onClick={() => setShowResetModal(false)}
                className="w-full py-4 bg-[#09262c] hover:bg-[#0d343c] border border-[#164752] text-[#00f0ff] font-bold text-sm rounded-full transition-all text-center"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
