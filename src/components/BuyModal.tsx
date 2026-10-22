import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { buildValidQrisPayload } from '../services/qrisService';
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
  ChevronDown,
  Download,
  Clock,
  ArrowLeft,
  AlertCircle,
  Wallet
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
  const {
    language,
    settings,
    tokens,
    showToast,
    receiveTokens,
    qrisConfig,
    createBuyOrder,
    executeWithdrawal,
    activeAccount,
    activeNetworkId
  } = useWallet();
  const isId = (language || settings?.language || 'id') === 'id';
  const [createdOrderId, setCreatedOrderId] = useState<string>('');

  // Step state: 'input' -> 'pay_qris' | 'pay_bank' | 'success'
  const [step, setStep] = useState<'input' | 'pay_qris' | 'pay_bank' | 'success'>('input');
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>(initialTradeType);
  const [method, setMethod] = useState<'qris' | 'card' | 'bank' | 'p2p'>(defaultMethod);
  const [fiatAmount, setFiatAmount] = useState<string>('100000');
  const [selectedCrypto, setSelectedCrypto] = useState<string>('USDT');
  const [copiedInvoice, setCopiedInvoice] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Bank selection for Transfer Bank (Buy)
  const [selectedDepositBank, setSelectedDepositBank] = useState<'bca' | 'mandiri' | 'bri'>('bca');

  // User Bank Account Form for Sell / Withdrawal Mode
  const [userWithdrawBank, setUserWithdrawBank] = useState<string>('BCA');
  const [userAccountNumber, setUserAccountNumber] = useState<string>('');
  const [userAccountHolder, setUserAccountHolder] = useState<string>('');

  // 15-minute countdown timer for QRIS & Transfer Bank
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(900);

  useEffect(() => {
    if (step === 'pay_qris' || step === 'pay_bank') {
      setTimeLeftSeconds(900);
      const timer = setInterval(() => {
        setTimeLeftSeconds(prev => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [step]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Exchange rate simulation (1 USDT = 16,350 IDR)
  const rateIdrPerUsdt = qrisConfig?.exchangeRateIdrPerUsd && qrisConfig.exchangeRateIdrPerUsd > 10000 
    ? qrisConfig.exchangeRateIdrPerUsd 
    : 16350;
  const numFiat = parseFloat(fiatAmount) || 0;
  const cryptoEstimated = (numFiat / rateIdrPerUsdt).toFixed(2);

  // Dynamic QRIS EMVCo payload
  const merchantName = qrisConfig?.merchantName || 'ALINA CELL';
  const rawQrisPayload = qrisConfig?.qrisPayload || '00020101021126570011ID.DANA.WWW011893600915380380092002098038009200303UMI51440014ID.CO.QRIS.WWW0215ID10243638173610303UMI5204481453033605802ID5910Alina Cell6014Kab. Kepahiang61053937363049AA4';
  const activeQrisPayload = buildValidQrisPayload(rawQrisPayload, numFiat, merchantName);

  // Official Bank Details
  const bankAccounts = {
    bca: {
      name: 'Bank Central Asia (BCA)',
      number: qrisConfig?.accountNumber && qrisConfig.accountNumber !== 'QRIS-LIVE-888' ? qrisConfig.accountNumber : '8038009200',
      holder: qrisConfig?.accountHolderName || 'ALINA CELL / BASEROCKY TREASURY',
      code: '014'
    },
    mandiri: {
      name: 'Bank Mandiri',
      number: '1370019283741',
      holder: 'ALINA CELL / BASEROCKY OFFICIAL',
      code: '008'
    },
    bri: {
      name: 'Bank Rakyat Indonesia (BRI)',
      number: '020601084729503',
      holder: 'ALINA CELL / BASEROCKY TREASURY',
      code: '002'
    }
  };

  const currentBank = bankAccounts[selectedDepositBank];

  const handleNextStep = () => {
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

    if (tradeType === 'sell') {
      if (!userAccountNumber.trim() || !userAccountHolder.trim()) {
        showToast({
          type: 'warning',
          title: isId ? 'Data Rekening Belum Lengkap' : 'Incomplete Account Details',
          message: isId ? 'Silakan isi nomor rekening dan nama pemilik rekening tujuan.' : 'Please enter your bank account number and account holder name.'
        });
        return;
      }
      executePaymentSettlement();
      return;
    }

    // Buy Mode routing
    NativeBridge.hapticFeedback('medium');
    if (method === 'qris') {
      setStep('pay_qris');
    } else if (method === 'bank') {
      setStep('pay_bank');
    } else {
      executePaymentSettlement();
    }
  };

  const executePaymentSettlement = async () => {
    setIsProcessing(true);
    NativeBridge.hapticFeedback('medium');

    const genOrderId = String(Math.floor(100000 + Math.random() * 900000));
    setCreatedOrderId(genOrderId);

    try {
      if (tradeType === 'buy') {
        if (createBuyOrder) {
          await createBuyOrder({
            orderId: genOrderId,
            userAddress: activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            fiatAmount: numFiat,
            fiatCurrency: 'IDR',
            targetCrypto: selectedCrypto,
            targetNetworkId: activeNetworkId || 'base-mainnet',
            cryptoAmount: cryptoEstimated,
            rateUsed: rateIdrPerUsdt,
            paymentMethod: method === 'qris' ? 'qris' : 'bank',
            proofNote: method === 'qris'
              ? `Pembayaran QRIS (${merchantName}) Rp ${numFiat.toLocaleString('id-ID')}`
              : `Transfer Bank ${selectedDepositBank.toUpperCase()} (${currentBank.number}) Rp ${numFiat.toLocaleString('id-ID')}`
          });
        }
      } else {
        // Withdrawal / Sell Crypto to IDR
        if (executeWithdrawal) {
          await executeWithdrawal({
            tokenSymbol: selectedCrypto,
            tokenAmount: cryptoEstimated,
            networkId: activeNetworkId || 'base-mainnet',
            fiatAmount: numFiat,
            fiatCurrency: 'IDR',
            destination: {
              method: 'bank_transfer',
              providerName: userWithdrawBank || 'Bank Transfer',
              accountNumber: userAccountNumber || '-',
              accountHolderName: userAccountHolder || 'User',
              notes: `Pencairan ${cryptoEstimated} ${selectedCrypto} ke ${userWithdrawBank} (${userAccountNumber} a.n ${userAccountHolder})`
            }
          });
        }
      }
    } catch (err) {
      console.error('Error submitting order to developer control:', err);
    }

    setTimeout(() => {
      setIsProcessing(false);
      setStep('success');
      NativeBridge.playNotificationSound('success');
      NativeBridge.hapticFeedback('success');
    }, 1200);
  };

  const handleCopyText = (text: string, type: 'invoice' | 'account' | 'amount') => {
    NativeBridge.copyToClipboard(text);
    NativeBridge.hapticFeedback('success');
    if (type === 'invoice') {
      setCopiedInvoice(true);
      setTimeout(() => setCopiedInvoice(false), 2000);
    } else if (type === 'account') {
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } else if (type === 'amount') {
      setCopiedAmount(true);
      setTimeout(() => setCopiedAmount(false), 2000);
    }
    showToast({
      type: 'success',
      title: isId ? 'Tersalin ke Clipboard' : 'Copied to Clipboard',
      message: text
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md bg-[#0f1521] border border-[#1e2a3c] rounded-3xl p-5 shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#1c2638]">
          <div className="flex items-center gap-2.5">
            {step !== 'input' && step !== 'success' && (
              <button
                type="button"
                onClick={() => setStep('input')}
                className="w-8 h-8 rounded-full bg-[#182130] hover:bg-[#202c40] text-slate-300 hover:text-white flex items-center justify-center transition-colors mr-0.5"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-[#00f0ff] p-0.5 flex items-center justify-center">
              <div className="w-full h-full bg-[#0a111a] rounded-[14px] flex items-center justify-center text-emerald-400">
                {step === 'pay_qris' ? <QrCode className="w-4 h-4 text-[#00f0ff]" /> : <CreditCard className="w-4 h-4" />}
              </div>
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">
                {step === 'pay_qris' && (isId ? 'Pembayaran QRIS Instan' : 'QRIS Instant Payment')}
                {step === 'pay_bank' && (isId ? 'Instruksi Transfer Bank' : 'Bank Transfer Payment')}
                {step === 'success' && (isId ? 'Transaksi Berhasil' : 'Transaction Success')}
                {step === 'input' && (tradeType === 'buy'
                  ? (isId ? 'Beli Kripto Instan' : 'Buy Crypto Instantly')
                  : (isId ? 'Jual Kripto ke Rupiah' : 'Sell Crypto to Fiat'))}
              </h3>
              <p className="text-[11px] text-slate-400">
                {step === 'pay_qris' && (isId ? 'Scan dengan GoPay, OVO, Dana, BCA, Mandiri' : 'Scan with all Indonesian Mobile Banking & E-Wallets')}
                {step === 'pay_bank' && (isId ? 'Transfer ke rekening resmi BaseRocky' : 'Transfer to official BaseRocky treasury account')}
                {step === 'success' && (isId ? 'Saldo telah masuk ke dompet Anda' : 'Tokens deposited directly into your wallet')}
                {step === 'input' && (isId ? 'Metode pembayaran lokal & internasional resmi' : 'Official local & global payment gateways')}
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

        {/* STEP 1: INPUT FORM & PAYMENT METHOD SELECTOR */}
        {step === 'input' && (
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5 pt-3">
            {/* Tab Toggle: Buy vs Sell */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#090e17] border border-[#1d273a] rounded-2xl">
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
                {isId ? 'Beli Kripto (IDR → Kripto)' : 'Buy Crypto'}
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
                {isId ? 'Jual Kripto (Kripto → IDR)' : 'Sell Crypto'}
              </button>
            </div>

            {/* Payment Method Selector (for Buy Mode) */}
            {tradeType === 'buy' && (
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
            )}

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

            {/* FORM REKENING PENCAIRAN (FOR SELL CRYPTO MODE) */}
            {tradeType === 'sell' && (
              <div className="p-3.5 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl space-y-3 animate-fade-in">
                <div className="flex items-center gap-2 text-white font-bold text-xs pb-1 border-b border-[#1c2638]">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                  <span>{isId ? 'Rekening Bank / E-Wallet Tujuan Pencairan:' : 'Destination Bank / E-Wallet Account:'}</span>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">{isId ? 'Pilih Bank / E-Wallet:' : 'Select Bank / E-Wallet:'}</label>
                  <select
                    value={userWithdrawBank}
                    onChange={e => setUserWithdrawBank(e.target.value)}
                    className="w-full px-3 py-2 bg-[#141b27] border border-[#222e40] rounded-xl text-xs text-white focus:outline-none focus:border-emerald-400 font-semibold"
                  >
                    <option value="BCA">BCA (Bank Central Asia)</option>
                    <option value="Mandiri">Bank Mandiri</option>
                    <option value="BRI">Bank BRI</option>
                    <option value="BNI">Bank BNI</option>
                    <option value="DANA">DANA E-Wallet</option>
                    <option value="GoPay">GoPay</option>
                    <option value="OVO">OVO</option>
                    <option value="ShopeePay">ShopeePay</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">{isId ? 'Nomor Rekening / No. HP E-Wallet:' : 'Account Number / Phone Number:'}</label>
                  <input
                    type="text"
                    value={userAccountNumber}
                    onChange={e => setUserAccountNumber(e.target.value)}
                    placeholder="Contoh: 8038009200 / 08123456789"
                    className="w-full px-3 py-2 bg-[#141b27] border border-[#222e40] rounded-xl text-xs text-white font-mono placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">{isId ? 'Nama Pemilik Rekening (Sesuai KTP):' : 'Account Holder Name:'}</label>
                  <input
                    type="text"
                    value={userAccountHolder}
                    onChange={e => setUserAccountHolder(e.target.value)}
                    placeholder="Contoh: BUDI SANTOSO"
                    className="w-full px-3 py-2 bg-[#141b27] border border-[#222e40] rounded-xl text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            )}

            {/* QRIS / Bank Preview Banner */}
            {tradeType === 'buy' && method === 'qris' && (
              <div className="p-3 bg-[#0d131f] border border-[#00f0ff]/30 rounded-2xl flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white p-1 shrink-0 flex items-center justify-center shadow-md">
                  <QrCode className="w-9 h-9 text-black" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block">QRIS Standar Bank Indonesia</span>
                  <p className="text-[10.5px] text-slate-400 leading-relaxed">
                    Kode QRIS dinamis akan muncul di langkah berikutnya untuk discan lewat BCA, Mandiri, GoPay, OVO, Dana, dll.
                  </p>
                </div>
              </div>
            )}

            {tradeType === 'buy' && method === 'bank' && (
              <div className="p-3 bg-[#0d131f] border border-cyan-500/30 rounded-2xl flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#142333] border border-cyan-500/40 p-1 shrink-0 flex items-center justify-center text-cyan-400">
                  <Building2 className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block">Transfer Virtual Account / Bank Resmi</span>
                  <p className="text-[10.5px] text-slate-400 leading-relaxed">
                    Nomor rekening resmi (BCA/Mandiri/BRI) dan panduan transfer akan ditampilkan di langkah berikutnya.
                  </p>
                </div>
              </div>
            )}

            {/* Submit Action Button */}
            <button
              type="button"
              disabled={isProcessing || numFiat <= 0}
              onClick={handleNextStep}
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
                      : (isId ? `Cairkan ${cryptoEstimated} ${selectedCrypto} ke Rekening` : `Confirm Sale of ${cryptoEstimated} ${selectedCrypto}`)}
                  </span>
                </>
              )}
            </button>

            {/* P2P Redirect note */}
            <div className="text-center pt-0.5">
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

        {/* STEP 2A: TAMPILAN KODE QRIS LENGKAP */}
        {step === 'pay_qris' && (
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5 pt-3 animate-fade-in text-center">
            {/* Countdown Badge */}
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#141d2a] border border-[#212d3f] text-xs font-mono">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>{isId ? 'Sisa Waktu Bayar:' : 'Time Remaining:'}</span>
              </span>
              <span className="font-bold text-amber-400">{formatTimer(timeLeftSeconds)}</span>
            </div>

            {/* Big QRIS Card */}
            <div className="p-4 bg-white rounded-3xl shadow-2xl space-y-2.5 max-w-[280px] mx-auto text-black">
              {/* QRIS Top Header Bar */}
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                <div className="text-left">
                  <span className="text-[11px] font-black tracking-tight text-neutral-900 block leading-none">QRIS</span>
                  <span className="text-[7.5px] font-semibold text-neutral-500 uppercase tracking-wider block">Standar Pembayaran Nasional</span>
                </div>
                <div className="px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] tracking-wider">
                  GPN
                </div>
              </div>

              {/* Scannable High-DPI QR Code SVG */}
              <div className="p-2 bg-white rounded-xl flex items-center justify-center shadow-inner border border-neutral-100">
                <QRCodeSVG
                  value={activeQrisPayload}
                  size={200}
                  level="M"
                  includeMargin={false}
                />
              </div>

              {/* Merchant Details */}
              <div className="text-center pt-1 border-t border-neutral-200 space-y-0.5">
                <span className="text-xs font-black text-neutral-900 block uppercase tracking-tight">
                  {merchantName}
                </span>
                <span className="text-[9px] font-mono text-neutral-500 block">
                  NMID: ID1024363817361
                </span>
              </div>
            </div>

            {/* Payment Summary */}
            <div className="p-3 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl flex items-center justify-between">
              <div className="text-left">
                <span className="text-[10px] text-slate-400 block">{isId ? 'Total Tagihan:' : 'Total Amount:'}</span>
                <span className="text-base font-black text-white font-mono">Rp {numFiat.toLocaleString('id-ID')}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText(String(numFiat), 'amount')}
                className="px-2.5 py-1.5 rounded-xl bg-[#141d2a] hover:bg-[#1b2738] text-xs font-bold text-[#00f0ff] border border-[#212d3f] flex items-center gap-1 transition-all"
              >
                {copiedAmount ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAmount ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
              </button>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                disabled={isProcessing}
                onClick={executePaymentSettlement}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-40 text-black font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isId ? 'Memverifikasi Pembayaran...' : 'Verifying Payment...'}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isId ? 'Saya Sudah Bayar (Cek Otomatis)' : 'I Have Paid (Verify Now)'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopyText(activeQrisPayload, 'invoice')}
                className="w-full py-2.5 bg-[#141d2a] hover:bg-[#1c2738] text-slate-300 font-bold text-xs rounded-xl border border-[#212d3f] flex items-center justify-center gap-1.5 transition-all"
              >
                {copiedInvoice ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedInvoice ? (isId ? 'Kode QRIS String Tersalin' : 'QRIS String Copied') : (isId ? 'Salin String Kode QRIS' : 'Copy Raw QRIS String')}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2B: TAMPILAN REKENING TRANSFER BANK */}
        {step === 'pay_bank' && (
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5 pt-3 animate-fade-in">
            {/* Bank Choice Tab */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-300">{isId ? 'Pilih Bank Tujuan Transfer:' : 'Select Destination Bank:'}</label>
              <div className="grid grid-cols-3 gap-2">
                {(['bca', 'mandiri', 'bri'] as const).map(bKey => (
                  <button
                    key={bKey}
                    type="button"
                    onClick={() => {
                      NativeBridge.hapticFeedback('light');
                      setSelectedDepositBank(bKey);
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-center transition-all ${
                      selectedDepositBank === bKey
                        ? 'bg-[#142333] border-[#00f0ff] text-white font-black shadow-md'
                        : 'bg-[#0d131f] border-[#1d273a] text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="text-xs uppercase">{bKey}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bank Account Card */}
            <div className="p-4 bg-[#0d131f] border border-[#1e2a3c] rounded-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-[#1c2638] pb-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-cyan-400" />
                  <span>{currentBank.name}</span>
                </span>
                <span className="text-[10px] font-mono text-cyan-400 bg-cyan-400/10 px-2 py-0.5 rounded">
                  Kode Bank: {currentBank.code}
                </span>
              </div>

              {/* Account Number */}
              <div className="p-3 bg-[#141b27] border border-[#222e40] rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">{isId ? 'Nomor Rekening / Virtual Account:' : 'Account Number:'}</span>
                  <span className="text-base font-black text-white font-mono tracking-wider">{currentBank.number}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(currentBank.number, 'account')}
                  className="p-2 rounded-lg bg-[#1c2432] hover:bg-[#253042] text-cyan-400 flex items-center gap-1 text-xs font-bold transition-colors"
                >
                  {copiedAccount ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedAccount ? (isId ? 'Tersalin' : 'Copied') : (isId ? 'Salin' : 'Copy')}</span>
                </button>
              </div>

              {/* Account Holder */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">{isId ? 'Atas Nama:' : 'Account Holder:'}</span>
                <span className="font-bold text-white uppercase">{currentBank.holder}</span>
              </div>

              {/* Amount to transfer */}
              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#1c2638]">
                <span className="text-slate-400">{isId ? 'Nominal Transfer:' : 'Transfer Amount:'}</span>
                <span className="font-black text-emerald-400 font-mono text-sm">Rp {numFiat.toLocaleString('id-ID')}</span>
              </div>
            </div>

            {/* Transfer Instructions */}
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-300 leading-relaxed space-y-1">
              <span className="font-bold block flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {isId ? 'Petunjuk Transfer:' : 'Instructions:'}
              </span>
              <p>
                {isId
                  ? 'Pastikan mentransfer sesuai nominal tepat Rp ' + numFiat.toLocaleString('id-ID') + '. Begitu dana terkirim, klik tombol konfirmasi di bawah untuk menerima USDT secara instan.'
                  : 'Please transfer the exact amount of IDR ' + numFiat.toLocaleString('id-ID') + '. Once transferred, click the button below to receive USDT instantly.'}
              </p>
            </div>

            {/* Action Button */}
            <button
              type="button"
              disabled={isProcessing}
              onClick={executePaymentSettlement}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-400 via-teal-400 to-[#00f0ff] hover:opacity-90 disabled:opacity-40 text-black font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{isId ? 'Memverifikasi Transfer...' : 'Verifying Transfer...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isId ? 'Saya Sudah Transfer (Konfirmasi)' : 'I Have Transferred (Confirm)'}</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* STEP 3: SUBMISSION SUCCESS & PENDING DEVELOPER CONFIRMATION SCREEN */}
        {step === 'success' && (
          <div className="py-8 text-center space-y-4 animate-fade-in flex-1 flex flex-col justify-center">
            <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-inner">
              <Clock className="w-8 h-8 animate-pulse text-amber-400" />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                {isId ? 'Menunggu Konfirmasi Developer' : 'Pending Developer Approval'}
              </span>

              <h4 className="text-base font-extrabold text-white">
                {isId
                  ? (tradeType === 'buy' ? 'Permintaan Deposit Berhasil Diajukan!' : 'Permintaan Penarikan Berhasil Diajukan!')
                  : (tradeType === 'buy' ? 'Deposit Request Submitted!' : 'Withdrawal Request Submitted!')}
              </h4>

              {createdOrderId && (
                <div className="text-xs font-mono font-bold text-[#00f0ff]">
                  Order ID: #{createdOrderId}
                </div>
              )}

              <p className="text-xs text-slate-300 mt-2 max-w-sm mx-auto leading-relaxed">
                {isId ? (
                  tradeType === 'buy' ? (
                    <>
                      Pembayaran deposit sebesar <strong>Rp {numFiat.toLocaleString('id-ID')}</strong> (~{cryptoEstimated} {selectedCrypto}) telah masuk ke antrean verifikasi Developer Control. Saldo akan otomatis masuk ke dompet Anda begitu disetujui oleh Developer.
                    </>
                  ) : (
                    <>
                      Penarikan sebesar <strong>{cryptoEstimated} {selectedCrypto}</strong> (~Rp {numFiat.toLocaleString('id-ID')}) ke rekening <strong>{userWithdrawBank} ({userAccountNumber} a.n {userAccountHolder})</strong> telah dikirim ke Developer Control. Dana akan ditransfer begitu disetujui.
                    </>
                  )
                ) : (
                  tradeType === 'buy'
                    ? `Your deposit request of IDR ${numFiat.toLocaleString('id-ID')} (~${cryptoEstimated} ${selectedCrypto}) is pending confirmation from Developer Control.`
                    : `Your withdrawal request of ${cryptoEstimated} ${selectedCrypto} to ${userWithdrawBank} (${userAccountNumber}) is pending transfer from Developer Control.`
                )}
              </p>
            </div>

            <div className="pt-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-2xl transition-all cursor-pointer shadow-lg shadow-[#00f0ff]/20"
              >
                {isId ? 'Mengerti & Kembali ke Dompet' : 'Understood & Return to Wallet'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
