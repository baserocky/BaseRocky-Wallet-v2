import React from 'react';
import { NativeBridge } from '../services/nativeBridge';
import { useWallet } from '../context/WalletContext';
import {
  X,
  CreditCard,
  QrCode,
  ArrowDownLeft,
  ChevronRight,
  Sparkles,
  AlertTriangle,
  ArrowUpDown
} from 'lucide-react';

interface DepositModalProps {
  onClose: () => void;
  onSelectQRIS: () => void;
  onSelectBuyCrypto: () => void;
  onSelectReceiveCrypto: () => void;
  onSelectSellCrypto?: () => void;
  onSelectP2P?: () => void;
}

export const DepositModal: React.FC<DepositModalProps> = ({
  onClose,
  onSelectQRIS,
  onSelectBuyCrypto,
  onSelectReceiveCrypto,
  onSelectSellCrypto,
  onSelectP2P
}) => {
  const { settings, showToast } = useWallet();

  const isDepositEnabled = settings.systemFeatures?.depositEnabled !== false;
  const isWithdrawEnabled = settings.systemFeatures?.withdrawEnabled !== false;
  const isQRISEnabled = settings.systemFeatures?.qrisEnabled !== false && isDepositEnabled;
  const maintenanceMode = settings.systemFeatures?.maintenanceMode;

  const handleDepositClick = (action: () => void, isQris: boolean = false) => {
    if (isQris && !isQRISEnabled) {
      NativeBridge.hapticFeedback('warning');
      showToast?.('Fitur QRIS dinonaktifkan sementara oleh developer.', 'error');
      return;
    }
    if (!isDepositEnabled) {
      NativeBridge.hapticFeedback('warning');
      showToast?.('Fitur Deposit dinonaktifkan sementara oleh developer.', 'error');
      return;
    }
    NativeBridge.hapticFeedback('medium');
    onClose();
    action();
  };

  const handleWithdrawClick = () => {
    if (!isWithdrawEnabled) {
      NativeBridge.hapticFeedback('warning');
      showToast?.('Fitur Penarikan (Withdraw) dinonaktifkan sementara oleh developer.', 'error');
      return;
    }
    NativeBridge.hapticFeedback('medium');
    onClose();
    onSelectSellCrypto?.();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center select-none animate-fade-in">
      <div className="w-full max-w-xl bg-[#161c24] border-t border-[#212835] rounded-t-[32px] p-5 pb-8 space-y-4 shadow-2xl animate-slide-up">
        {/* Top Handle Bar */}
        <div className="w-12 h-1 bg-slate-600 rounded-full mx-auto" />

        {/* Header */}
        <div className="flex items-center justify-between pt-1">
          <h2 className="text-xl font-bold text-white tracking-tight">Deposit & Tarik Dana</h2>
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-[#1c2430] hover:bg-[#252e3e] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {maintenanceMode && (
          <div className="p-3 bg-amber-500/15 border border-amber-500/40 rounded-2xl flex items-center gap-2.5 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>{settings.systemFeatures?.maintenanceNotice || 'Sistem sedang dalam mode pemeliharaan.'}</span>
          </div>
        )}

        {/* Options List */}
        <div className="space-y-2.5 pt-1">
          {/* Option 1: QRIS (Recommended) */}
          <div
            onClick={() => handleDepositClick(onSelectQRIS, true)}
            className={`p-4 bg-[#1c2430] border rounded-2xl flex items-center justify-between transition-all group ${
              isQRISEnabled
                ? 'hover:bg-[#222c3b] border-[#2b3749] cursor-pointer active:scale-[0.99]'
                : 'opacity-50 border-slate-700/50 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-3.5">
              {/* QRIS Logo Badge */}
              <div className="w-11 h-11 rounded-full bg-white text-black font-black text-xs flex items-center justify-center shadow-md tracking-tighter shrink-0 border border-slate-200">
                QRIS
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-base font-bold text-white ${isQRISEnabled ? 'group-hover:text-[#00f0ff]' : ''} transition-colors`}>
                  QRIS Deposit
                </span>
                {isQRISEnabled ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] text-[10px] font-bold">
                    Recommended
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-bold">
                    Tutup Sementara
                  </span>
                )}
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
          </div>

          {/* Option 1.5: P2P Trading IDR (BCA, Mandiri, BRI, DANA, GoPay) */}
          {onSelectP2P && (
            <div
              onClick={() => {
                NativeBridge.hapticFeedback('medium');
                onClose();
                onSelectP2P();
              }}
              className="p-4 bg-gradient-to-r from-[#112328] to-[#161f2b] border border-cyan-500/40 hover:border-cyan-400 rounded-2xl flex items-center justify-between transition-all group cursor-pointer active:scale-[0.99] shadow-lg shadow-cyan-500/5"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0 border border-cyan-500/40 group-hover:scale-105 transition-transform">
                  <ArrowUpDown className="w-5 h-5" />
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-white group-hover:text-[#00f0ff] transition-colors">
                      P2P Trading Express
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-black">
                      0% FEE
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    Beli & Jual USDT/IDR via BCA, Mandiri, BRI, DANA, GoPay
                  </div>
                </div>
              </div>

              <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
            </div>
          )}

          {/* Option 2: Buy crypto (Debit/credit card, bank transfer, etc.) */}
          <div
            onClick={() => handleDepositClick(onSelectBuyCrypto, false)}
            className={`p-4 bg-[#1c2430] border rounded-2xl flex items-center justify-between transition-all group ${
              isDepositEnabled
                ? 'hover:bg-[#222c3b] border-[#2b3749] cursor-pointer active:scale-[0.99]'
                : 'opacity-50 border-slate-700/50 cursor-not-allowed'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[#09262c] text-[#00f0ff] flex items-center justify-center shrink-0 border border-[#164752]">
                <CreditCard className="w-5 h-5" />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-base font-bold text-white ${isDepositEnabled ? 'group-hover:text-[#00f0ff]' : ''} transition-colors`}>
                    Buy crypto
                  </span>
                  {!isDepositEnabled && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-bold">
                      Tutup Sementara
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  Debit/credit card, instant transfer, etc.
                </div>
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
          </div>

          {/* Option 3: Sell / Withdraw crypto */}
          {onSelectSellCrypto && (
            <div
              onClick={handleWithdrawClick}
              className={`p-4 bg-[#1c2430] border rounded-2xl flex items-center justify-between transition-all group ${
                isWithdrawEnabled
                  ? 'hover:bg-[#222c3b] border-[#2b3749] cursor-pointer active:scale-[0.99]'
                  : 'opacity-50 border-slate-700/50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#2c131a] text-[#ff3b69] flex items-center justify-center shrink-0 border border-[#4d1f2b]">
                  <CreditCard className="w-5 h-5" />
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-base font-bold text-white ${isWithdrawEnabled ? 'group-hover:text-[#ff3b69]' : ''} transition-colors`}>
                      Sell / Tarik Saldo (Withdraw)
                    </span>
                    {isWithdrawEnabled ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#ff3b69]/15 border border-[#ff3b69]/30 text-[#ff3b69] text-[10px] font-bold">
                        Bank & E-Wallet
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[10px] font-bold">
                        Tutup Sementara
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">
                    Tarik saldo onchain & offchain ke BCA, Mandiri, DANA, OVO dll
                  </div>
                </div>
              </div>

              <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
            </div>
          )}

          {/* Option 4: Receive crypto assets */}
          <div
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onClose();
              onSelectReceiveCrypto();
            }}
            className="p-4 bg-[#1c2430] hover:bg-[#222c3b] border border-[#2b3749] rounded-2xl flex items-center justify-between cursor-pointer transition-all active:scale-[0.99] group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[#09262c] text-[#00f0ff] flex items-center justify-center shrink-0 border border-[#164752]">
                <ArrowDownLeft className="w-5 h-5" />
              </div>

              <div>
                <div className="text-base font-bold text-white group-hover:text-[#00f0ff] transition-colors">
                  Receive crypto assets
                </div>
                <div className="text-xs text-slate-400">
                  Send from another wallet or exchange
                </div>
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white transition-colors" />
          </div>
        </div>
      </div>
    </div>
  );
};
