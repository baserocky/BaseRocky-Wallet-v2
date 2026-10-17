import React, { useState } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import {
  X,
  QrCode,
  CreditCard,
  Building2,
  Users,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  ChevronDown
} from 'lucide-react';
import { CryptoIcon } from './CryptoIcon';

interface BuyModalProps {
  defaultMethod?: 'qris' | 'card' | 'bank' | 'p2p';
  initialTradeType?: 'buy' | 'sell';
  onClose: () => void;
  onOpenP2P?: () => void;
}

export const BuyModal: React.FC<BuyModalProps> = ({
  defaultMethod = 'qris',
  initialTradeType = 'buy',
  onClose,
  onOpenP2P
}) => {
  const { language, settings, tokens, showToast } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';

  const [tradeType, setTradeType] = useState<'buy' | 'sell'>(initialTradeType);
  const [method, setMethod] = useState<'qris' | 'card' | 'bank' | 'p2p'>(defaultMethod);
  const [fiatAmount, setFiatAmount] = useState<string>('100000');
  const [selectedCrypto, setSelectedCrypto] = useState<string>('USDT');
  const [copiedInvoice, setCopiedInvoice] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Exchange rate simulation (1 USDT = 16,350 IDR)
  const rateIdrPerUsdt = 16350;
  const numFiat = parseFloat(fiatAmount) || 0;
  const cryptoEstimated = (numFiat / rateIdrPerUsdt).toFixed(2);

  const handleExecutePayment = () => {
    if (numFiat < 20000) {
      showToast({
        type: 'warning',
        title: isId ? 'Minimal Transaksi' : 'Minimum Amount',
        message: isId ? 'Minimal transaksi Rp 20.000' : 'Minimum transaction is IDR 20,000'
      });
      return;
    }

    if (method === 'p2p') {
      onClose();
      onOpenP2P?.();
      return;
    }

    setIsProcessing(true);
    NativeBridge.hapticFeedback('medium');

    setTimeout(() => {
      setIsProcessing(false);
      setShowSuccess(true);
      NativeBridge.playNotificationSound('success');
      NativeBridge.hapticFeedback('success');
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-md bg-[#111722] border border-[#1f293d] rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#1c2638]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-[#00f0ff] p-0.5 flex items-center justify-center">
              <div className="w-full h-full bg-[#0a111a] rounded-[14px] flex items-center justify-center text-emerald-400">
                <CreditCard className="w-4 h-4" />
              </div>
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {tradeType === 'buy'
                  ? (isId ? 'Beli Kripto Instan' : 'Buy Crypto Instantly')
                  : (isId ? 'Jual Kripto ke Rupiah' : 'Sell Crypto to Fiat')}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isId ? 'Metode pembayaran lokal & internasional resmi' : 'Official local & global payment gateways'}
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

        {/* Tab Toggle: Buy vs Sell */}
        <div className="grid grid-cols-2 gap-2 my-3 p-1 bg-[#090e17] border border-[#1d273a] rounded-2xl">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setTradeType('buy');
            }}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              tradeType === 'buy'
                ? 'bg-[#00f0ff] text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isId ? 'Beli Kripto' : 'Buy Crypto'}
          </button>
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setTradeType('sell');
            }}
            className={`py-2 text-xs font-bold rounded-xl transition-all ${
              tradeType === 'sell'
                ? 'bg-emerald-400 text-black shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isId ? 'Jual Kripto' : 'Sell Crypto'}
          </button>
        </div>

        {showSuccess ? (
          <div className="py-8 text-center space-y-4 animate-fade-in">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h4 className="text-base font-extrabold text-white">
                {isId ? 'Order Berhasil Dibuat!' : 'Order Placed Successfully!'}
              </h4>
              <p className="text-xs text-slate-300 mt-1 max-w-xs mx-auto">
                {isId
                  ? `Pembayaran ${tradeType === 'buy' ? 'pembelian' : 'penjualan'} ${cryptoEstimated} ${selectedCrypto} sedang diproses.`
                  : `Your ${tradeType === 'buy' ? 'purchase' : 'sale'} of ${cryptoEstimated} ${selectedCrypto} is being settled.`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-2xl transition-all"
            >
              {isId ? 'Selesai' : 'Done'}
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5">
            {/* Payment Method Selector */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-300">
                {isId ? 'Pilih Metode Pembayaran:' : 'Select Payment Method:'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'qris', name: 'QRIS Instan', icon: QrCode, badge: 'Rekomendasi' },
                  { id: 'bank', name: 'Transfer Bank', icon: Building2, badge: 'BCA/Mandiri' },
                  { id: 'card', name: 'Kartu Debit/Kredit', icon: CreditCard, badge: 'Visa/Master' },
                  { id: 'p2p', name: 'P2P Trading', icon: Users, badge: 'Bebas Biaya' }
                ].map(m => {
                  const Icon = m.icon;
                  const isSelected = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        NativeBridge.hapticFeedback('light');
                        setMethod(m.id as any);
                        if (m.id === 'p2p') {
                          onClose();
                          onOpenP2P?.();
                        }
                      }}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#142333] border-[#00f0ff] shadow-md shadow-[#00f0ff]/10'
                          : 'bg-[#0d131f] border-[#1d273a] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-[#00f0ff]' : 'text-slate-400'}`} />
                        <span className="text-[9px] font-mono font-bold text-cyan-400 bg-cyan-400/10 px-1.5 py-0.5 rounded">
                          {m.badge}
                        </span>
                      </div>
                      <span className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                        {m.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Input Amount Calculator */}
            <div className="p-3.5 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{tradeType === 'buy' ? (isId ? 'Jumlah Bayar (IDR):' : 'You Pay (IDR):') : (isId ? 'Jumlah Terima (IDR):' : 'You Receive (IDR):')}</span>
                  <span className="font-mono text-[10px]">Min. Rp 20.000</span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">Rp</span>
                  <input
                    type="number"
                    value={fiatAmount}
                    onChange={e => setFiatAmount(e.target.value)}
                    placeholder="100000"
                    className="w-full pl-10 pr-4 py-2.5 bg-[#141b27] border border-[#222e40] focus:border-[#00f0ff] rounded-xl text-white font-mono text-sm font-bold focus:outline-none"
                  />
                </div>
              </div>

              {/* Quick Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {['50000', '100000', '250000', '500000', '1000000'].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setFiatAmount(val);
                    }}
                    className="px-2 py-1 rounded-lg bg-[#141d2a] hover:bg-[#1b2738] text-[10px] font-mono text-slate-300 border border-[#212d3f]"
                  >
                    Rp {(parseInt(val) / 1000).toLocaleString()}k
                  </button>
                ))}
              </div>

              {/* Estimate crypto */}
              <div className="p-2.5 rounded-xl bg-[#080d15] border border-[#182333] flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">
                    {tradeType === 'buy' ? (isId ? 'Estimasi Diterima:' : 'Estimated Receive:') : (isId ? 'Estimasi Dijual:' : 'Estimated Sell:')}
                  </span>
                  <span className="text-sm font-black text-emerald-400 font-mono">
                    ~{cryptoEstimated} {selectedCrypto}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 bg-[#141c28] px-2.5 py-1 rounded-xl border border-[#202c3e]">
                  <CryptoIcon symbol={selectedCrypto} size={18} />
                  <span className="text-xs font-bold text-white">{selectedCrypto}</span>
                </div>
              </div>
            </div>

            {/* QRIS Display Preview when QRIS is selected */}
            {method === 'qris' && (
              <div className="p-3 bg-[#0d131f] border border-purple-500/30 rounded-2xl flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-white p-1 shrink-0 flex items-center justify-center">
                  <QrCode className="w-10 h-10 text-black" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block">QRIS Standar Nasional</span>
                  <p className="text-[10.5px] text-slate-400 leading-relaxed">
                    Mendukung GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, dan semua mobile banking.
                  </p>
                </div>
              </div>
            )}

            {/* Submit Action Button */}
            <button
              type="button"
              disabled={isProcessing || numFiat <= 0}
              onClick={handleExecutePayment}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-40 text-black font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isId ? 'Memproses Transaksi...' : 'Processing Transaction...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {tradeType === 'buy'
                      ? (isId ? `Lanjut Pembayaran Rp ${numFiat.toLocaleString('id-ID')}` : `Continue Payment Rp ${numFiat.toLocaleString('id-ID')}`)
                      : (isId ? `Konfirmasi Penjualan ${cryptoEstimated} ${selectedCrypto}` : `Confirm Sale of ${cryptoEstimated} ${selectedCrypto}`)}
                  </span>
                </>
              )}
            </button>

            {/* P2P Redirect note */}
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenP2P?.();
                }}
                className="text-[11px] text-[#00f0ff] hover:underline"
              >
                {isId ? 'Atau gunakan Pasar P2P Bebas Biaya (Direct Seller/Buyer) →' : 'Or use Zero-Fee P2P Marketplace (Direct Traders) →'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
