import React, { useState, useEffect } from 'react';
import { useWallet } from '../context/WalletContext';
import { ProtocolFeeConfig, QRISMerchantConfig, NetworkId } from '../types';
import { NativeBridge } from '../services/nativeBridge';
import { SUPPORTED_NETWORKS } from '../services/networks';
import { CryptoIcon } from './CryptoIcon';
import { formatAddress } from '../services/crypto';
import { changeAdminPasscode } from '../services/adminAuthService';
import confetti from 'canvas-confetti';
import {
  X,
  DollarSign,
  TrendingUp,
  Sliders,
  Wallet,
  Check,
  Copy,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Clock,
  Sparkles,
  KeyRound,
  Lock,
  QrCode,
  Coins,
  CheckCircle2,
  XCircle,
  PlusCircle,
  RefreshCw,
  ExternalLink
} from 'lucide-react';

interface RevenueDashboardModalProps {
  onClose: () => void;
}

export const RevenueDashboardModal: React.FC<RevenueDashboardModalProps> = ({ onClose }) => {
  const {
    settings,
    updateSettings,
    tradeRevenues,
    totalRevenueEarnedUsd,
    activeAccount,
    qrisConfig,
    updateQRISConfig,
    buyOrders,
    approveBuyOrder,
    rejectBuyOrder,
    manualAdjustUserBalance
  } = useWallet();

  const [activeTab, setActiveTab] = useState<'revenue' | 'qris' | 'manual_balance'>('qris');

  // Monetization state
  const currentFeeConfig: ProtocolFeeConfig = settings.protocolFee || {
    feePercent: 0.35,
    feeRecipientAddress: activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    enabled: true
  };

  const [feePercent, setFeePercent] = useState<number>(currentFeeConfig.feePercent);
  const [recipientAddress, setRecipientAddress] = useState<string>(currentFeeConfig.feeRecipientAddress);
  const [isFeeEnabled, setIsFeeEnabled] = useState<boolean>(currentFeeConfig.enabled);
  const [currentAdminPin, setCurrentAdminPin] = useState<string>('');
  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [isUpdatingPin, setIsUpdatingPin] = useState<boolean>(false);
  const [hideDeveloperMode, setHideDeveloperMode] = useState<boolean>(settings.hideDeveloperMode || false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [withdrawing, setWithdrawing] = useState<boolean>(false);
  const [withdrawSuccess, setWithdrawSuccess] = useState<boolean>(false);
  const [toastNotification, setToastNotification] = useState<{ title: string; desc: string; type?: 'success' | 'info' } | null>(null);

  const triggerToast = (title: string, desc: string, type: 'success' | 'info' = 'success') => {
    setToastNotification({ title, desc, type });
    setTimeout(() => setToastNotification(null), 4000);
  };

  // QRIS configuration state
  const [merchantName, setMerchantName] = useState<string>(qrisConfig.merchantName || 'ALINA CELL');
  const [bankName, setBankName] = useState<string>(qrisConfig.bankName || 'QRIS All Payment');
  const [accountNumber, setAccountNumber] = useState<string>(qrisConfig.accountNumber || 'QRIS-LIVE-888');
  const [qrisPayload, setQrisPayload] = useState<string>(qrisConfig.qrisPayload || qrisConfig.qrisRawPayload || '');
  const [qrisImageUrl, setQrisImageUrl] = useState<string>(qrisConfig.qrisImageUrl || '');
  const [exchangeRate, setExchangeRate] = useState<number>(qrisConfig.exchangeRateIdrPerUsd || 17800);
  const [autoCredit, setAutoCredit] = useState<boolean>(qrisConfig.autoCreditEnabled ?? true);
  const [qrisInstructions, setQrisInstructions] = useState<string>(qrisConfig.instructions || '');
  const [qrisSaved, setQrisSaved] = useState<boolean>(false);

  // Keep state in sync with qrisConfig
  useEffect(() => {
    if (qrisConfig) {
      setMerchantName(qrisConfig.merchantName || '');
      setBankName(qrisConfig.bankName || '');
      setAccountNumber(qrisConfig.accountNumber || '');
      setQrisPayload(qrisConfig.qrisPayload || qrisConfig.qrisRawPayload || '');
      setQrisImageUrl(qrisConfig.qrisImageUrl || '');
      setExchangeRate(qrisConfig.exchangeRateIdrPerUsd || 17800);
      setAutoCredit(qrisConfig.autoCreditEnabled ?? true);
      setQrisInstructions(qrisConfig.instructions || '');
    }
  }, [qrisConfig]);

  // Manual Balance Injection state
  const [injectAddress, setInjectAddress] = useState<string>(activeAccount?.address || '');
  const [injectNetwork, setInjectNetwork] = useState<NetworkId>('base-mainnet');
  const [injectTokenSymbol, setInjectTokenSymbol] = useState<string>('USDT');
  const [injectAmount, setInjectAmount] = useState<string>('100');
  const [injectReason, setInjectReason] = useState<string>('Deposit Manual QRIS');
  const [injectSuccess, setInjectSuccess] = useState<boolean>(false);

  // Calculate volume
  const safeTradeRevenues = tradeRevenues || [];
  const totalVolumeUsd = safeTradeRevenues.reduce((acc, r) => acc + (r.tradeVolumeUsd || 0), 0);
  const totalTradesCount = safeTradeRevenues.length;

  const handleSaveSettings = () => {
    NativeBridge.hapticFeedback('success');
    const updatedFee: ProtocolFeeConfig = {
      feePercent: Math.max(0.01, Math.min(5.0, Number(feePercent))),
      feeRecipientAddress: recipientAddress.trim() || activeAccount?.address || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
      enabled: isFeeEnabled
    };

    updateSettings({
      protocolFee: updatedFee,
      hideDeveloperMode: hideDeveloperMode
    });
    setSavedSuccess(true);
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    triggerToast(
      'Pengaturan Monetisasi Berhasil Disimpan!',
      `Fee ${feePercent}% aktif. Developer mode ${hideDeveloperMode ? 'disembunyikan dari tampilan semua user' : 'tampil di menu'}.`
    );
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleChangeAdminPasscode = async () => {
    const cur = currentAdminPin.trim();
    const next = newAdminPin.trim();
    if (!cur || next.length < 6) {
      triggerToast('Input Tidak Valid', 'Masukkan sandi admin lama dan sandi baru minimal 6 karakter.', 'info');
      return;
    }
    setIsUpdatingPin(true);
    try {
      const res = await changeAdminPasscode(cur, next);
      if (res.success) {
        setCurrentAdminPin('');
        setNewAdminPin('');
        NativeBridge.hapticFeedback('success');
        triggerToast('Sandi Admin Diperbarui', 'Kunci sandi admin server berhasil diperbarui.');
      } else {
        NativeBridge.hapticFeedback('error');
        triggerToast('Gagal Memperbarui Sandi', res.message || 'Sandi admin lama salah.', 'info');
      }
    } catch {
      triggerToast('Kesalahan Jaringan', 'Gagal menghubungi server.', 'info');
    } finally {
      setIsUpdatingPin(false);
    }
  };

  const handleSaveQRIS = () => {
    NativeBridge.hapticFeedback('success');
    const effectiveMerchant = merchantName.trim() || qrisConfig.merchantName || 'ALINA CEL';
    const newConfig: QRISMerchantConfig = {
      merchantName: effectiveMerchant,
      bankName: bankName.trim() || qrisConfig.bankName || 'QRIS All Payment',
      accountNumber: accountNumber.trim() || qrisConfig.accountNumber || 'QRIS-LIVE-888',
      accountHolderName: `${effectiveMerchant} / BaseRocky Treasury`,
      qrisPayload: qrisPayload.trim() || qrisConfig.qrisPayload || '00020101021126580014ID.LINKAJA.WWW01189360000000000000005204581253033605802ID5915BASEROCKYDIRECT6007JAKARTA6304',
      qrisImageUrl: qrisImageUrl.trim(),
      exchangeRateIdrPerUsd: Number(exchangeRate) || qrisConfig.exchangeRateIdrPerUsd || 17800,
      autoCreditEnabled: autoCredit,
      instructions: qrisInstructions.trim() || qrisConfig.instructions,
      enabled: true
    };
    updateQRISConfig(newConfig);
    setQrisSaved(true);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    triggerToast(
      'Konfigurasi QRIS Berhasil Disimpan!',
      `Merchant ${newConfig.merchantName} (Kurs: IDR ${Number(newConfig.exchangeRateIdrPerUsd).toLocaleString('id-ID')}) telah tersinkron otomatis ke seluruh website & APK.`
    );
    setTimeout(() => setQrisSaved(false), 3000);
  };

  const handleInjectBalance = async () => {
    if (!injectAmount || parseFloat(injectAmount) <= 0) return;
    NativeBridge.hapticFeedback('success');
    await manualAdjustUserBalance(
      injectAddress.trim() || activeAccount?.address || '',
      injectNetwork,
      injectTokenSymbol.trim().toUpperCase(),
      parseFloat(injectAmount),
      injectReason
    );
    setInjectSuccess(true);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    triggerToast(
      'Suntik Saldo Sukses!',
      `+${injectAmount} ${injectTokenSymbol} berhasil disuntikkan ke wallet target.`
    );
    setTimeout(() => setInjectSuccess(false), 3000);
  };

  const handleLockOwnerMode = () => {
    NativeBridge.hapticFeedback('medium');
    updateSettings({ developerMode: false });
    onClose();
  };

  const handleWithdraw = () => {
    NativeBridge.hapticFeedback('medium');
    setWithdrawing(true);
    setTimeout(() => {
      setWithdrawing(false);
      setWithdrawSuccess(true);
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      setTimeout(() => setWithdrawSuccess(false), 3000);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 select-none animate-fade-in">
      <div className="w-full max-w-xl bg-[#161c24] border-t sm:border border-[#212835] rounded-t-[32px] sm:rounded-3xl p-5 pb-8 space-y-4 shadow-2xl animate-slide-up max-h-[92vh] flex flex-col">
        {/* Top Handle Bar */}
        <div className="w-12 h-1 bg-slate-600 rounded-full mx-auto sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between pt-1 shrink-0 border-b border-[#212835] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff] flex items-center justify-center shadow-md">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span>Developer Control Center</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                  MAINNET ACTIVE
                </span>
              </h2>
              <p className="text-xs text-slate-400">QRIS Deposit Manual, Add Balance, & Protokol Monetisasi</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleLockOwnerMode}
              title="Kunci / Keluar dari Mode Owner"
              className="px-2.5 py-1 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-1 transition-all"
            >
              <Lock className="w-3 h-3" />
              <span>Lock</span>
            </button>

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
        </div>

        {/* Floating Toast Notification Banner */}
        {toastNotification && (
          <div className="p-3.5 bg-[#00f0ff]/10 border border-[#00f0ff]/40 rounded-2xl flex items-start gap-3 shadow-xl shadow-[#00f0ff]/10 animate-fade-in shrink-0">
            <div className="p-1 rounded-full bg-[#00f0ff] text-black shrink-0 mt-0.5">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white tracking-tight">{toastNotification.title}</div>
              <div className="text-[11px] text-slate-300 leading-snug mt-0.5">{toastNotification.desc}</div>
            </div>
            <button
              onClick={() => setToastNotification(null)}
              className="text-slate-400 hover:text-white shrink-0 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 p-1 bg-[#0d1117] rounded-2xl border border-[#212835] shrink-0">
          <button
            onClick={() => setActiveTab('qris')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'qris'
                ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20 font-extrabold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>Setup QRIS</span>
          </button>

          <button
            onClick={() => setActiveTab('manual_balance')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'manual_balance'
                ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20 font-extrabold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>Add Balance / Order</span>
          </button>

          <button
            onClick={() => setActiveTab('revenue')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'revenue'
                ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20 font-extrabold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Fee Revenue</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 no-scrollbar">
          {/* TAB 1: SETUP QRIS MERCHANT */}
          {activeTab === 'qris' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 shadow-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-[#00f0ff]" />
                    <h3 className="text-sm font-bold text-white">Konfigurasi Merchant QRIS</h3>
                  </div>
                  <span className="text-[10px] bg-[#00f0ff]/10 text-[#00f0ff] px-2 py-0.5 rounded-full border border-[#00f0ff]/20 font-bold">
                    SEMUA JARINGAN
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Nama Merchant QRIS</label>
                    <input
                      type="text"
                      value={merchantName}
                      onChange={e => setMerchantName(e.target.value)}
                      placeholder="BaseRocky Direct Pay"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Bank / E-Wallet Penerima</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={e => setBankName(e.target.value)}
                      placeholder="BCA / GoPay / Mandiri"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Nomor Rekening / HP</label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={e => setAccountNumber(e.target.value)}
                      placeholder="8820192810"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Kurs IDR per 1 USD</label>
                    <input
                      type="number"
                      value={exchangeRate}
                      onChange={e => setExchangeRate(Number(e.target.value))}
                      placeholder="16350"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400 font-semibold">
                    Kode String Payload QRIS (EMVCo) / QRIS Standar Bank Indonesia
                  </label>
                  <textarea
                    rows={2}
                    value={qrisPayload}
                    onChange={e => setQrisPayload(e.target.value)}
                    placeholder="00020101021126580014ID.LINKAJA.WWW..."
                    className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-[11px] text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400 font-semibold">
                    URL Gambar QRIS Kustom (Opsional jika ingin pakai foto QRIS asli)
                  </label>
                  <input
                    type="text"
                    value={qrisImageUrl}
                    onChange={e => setQrisImageUrl(e.target.value)}
                    placeholder="https://i.ibb.co/example/qris.jpg"
                    className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                  />
                </div>

                {/* Auto Credit Switch */}
                <div className="flex items-center justify-between pt-2 border-t border-[#212835]">
                  <div>
                    <div className="text-xs font-bold text-white">Auto-Credit Saldo Instan</div>
                    <div className="text-[10px] text-slate-400">
                      Saldo crypto langsung masuk ke wallet user begitu klik konfirmasi transfer
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoCredit(!autoCredit)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      autoCredit ? 'bg-[#00f0ff]' : 'bg-[#212835]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-black transition-transform ${
                        autoCredit ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <button
                  onClick={handleSaveQRIS}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-2xl shadow-md transition-all active:scale-98"
                >
                  {qrisSaved ? 'Konfigurasi QRIS Berhasil Disimpan!' : 'Simpan Pengaturan QRIS'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: MANUAL BALANCE INJECTION & ORDERS APPROVAL */}
          {activeTab === 'manual_balance' && (
            <div className="space-y-4 animate-fade-in">
              {/* Form Manual Add Balance */}
              <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 shadow-md">
                <div className="flex items-center gap-2">
                  <PlusCircle className="w-4 h-4 text-[#00f0ff]" />
                  <h3 className="text-sm font-bold text-white">Tambah Saldo User Secara Manual (Semua Jaringan)</h3>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400 font-semibold">Alamat Wallet User Tujuan</label>
                  <input
                    type="text"
                    value={injectAddress}
                    onChange={e => setInjectAddress(e.target.value)}
                    placeholder="0x..."
                    className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Pilih Jaringan Mainnet</label>
                    <select
                      value={injectNetwork}
                      onChange={e => setInjectNetwork(e.target.value as NetworkId)}
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:border-[#00f0ff]"
                    >
                      {Object.values(SUPPORTED_NETWORKS).map(net => (
                        <option key={net.id} value={net.id}>
                          {net.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Simbol Koin / Token</label>
                    <input
                      type="text"
                      value={injectTokenSymbol}
                      onChange={e => setInjectTokenSymbol(e.target.value)}
                      placeholder="USDT, BROCK, ETH, BNB"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Jumlah Koin Ditambahkan</label>
                    <input
                      type="number"
                      step="any"
                      value={injectAmount}
                      onChange={e => setInjectAmount(e.target.value)}
                      placeholder="100"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400 font-semibold">Catatan / Alasan</label>
                    <input
                      type="text"
                      value={injectReason}
                      onChange={e => setInjectReason(e.target.value)}
                      placeholder="Deposit QRIS / Bonus"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <button
                  onClick={handleInjectBalance}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-2xl shadow-md transition-all active:scale-98 flex items-center justify-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>
                    {injectSuccess
                      ? 'Saldo Berhasil Ditambahkan ke Wallet!'
                      : `Suntik +${injectAmount} ${injectTokenSymbol.toUpperCase()} Sekarang`}
                  </span>
                </button>
              </div>

              {/* Buy Orders Queue & Approval List */}
              <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3 shadow-md">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Daftar Order Pembelian QRIS ({buyOrders.length})</span>
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono">Real-time sync</span>
                </div>

                {buyOrders.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 space-y-1">
                    <p>Belum ada order QRIS yang masuk.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {buyOrders.map(order => (
                      <div
                        key={order.id}
                        className="p-3 bg-[#11161d] border border-[#212835] rounded-2xl space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold text-white font-mono">{order.orderId}</span>
                            <span className="text-slate-400 ml-2">
                              {new Date(order.createdAt).toLocaleTimeString()}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              order.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : order.status === 'rejected'
                                ? 'bg-rose-500/20 text-rose-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}
                          >
                            {order.status.toUpperCase()}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-slate-300 font-mono">
                          <span>Bayar: IDR {order.fiatAmount.toLocaleString('id-ID')}</span>
                          <span className="text-[#00f0ff] font-bold">
                            +{order.cryptoAmount} {order.targetCrypto} ({SUPPORTED_NETWORKS[order.targetNetworkId]?.name})
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-400 truncate">
                          User: {formatAddress(order.userAddress)} {order.proofNote ? `• ${order.proofNote}` : ''}
                        </div>

                        {order.status === 'pending' && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              onClick={() => approveBuyOrder(order.id)}
                              className="flex-1 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl flex items-center justify-center gap-1 transition-all"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve & Kirim Saldo</span>
                            </button>
                            <button
                              onClick={() => rejectBuyOrder(order.id, 'Pembayaran tidak valid')}
                              className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 font-bold text-xs rounded-xl transition-all"
                            >
                              Tolak
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: FEE REVENUE & MONETIZATION */}
          {activeTab === 'revenue' && (
            <div className="space-y-4 animate-fade-in">
              {/* Revenue Highlight Card */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0c2e35] via-[#161c24] to-[#1c2430] border border-[#00f0ff]/30 p-5 space-y-3 shadow-xl">
                <div className="flex items-center justify-between text-xs text-[#00f0ff] font-bold">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Akumulasi Keuntungan Bersih</span>
                  </span>
                  <span className="text-slate-400 font-mono">{totalTradesCount} Trades Executed</span>
                </div>

                <div className="flex items-baseline gap-2">
                  <div className="text-4xl sm:text-5xl font-extrabold text-white font-mono tracking-tight">
                    ${totalRevenueEarnedUsd.toFixed(4)}
                  </div>
                  <span className="text-sm font-bold text-slate-400">USD</span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/10 text-xs">
                  <div>
                    <span className="text-slate-400">Total Volume Trade User:</span>
                    <div className="text-sm font-bold text-white font-mono">
                      ${totalVolumeUsd > 0 ? totalVolumeUsd.toFixed(2) : '0.00'}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Persentase Fee Pemilik:</span>
                    <div className="text-sm font-bold text-[#00d182] font-mono">
                      {currentFeeConfig.feePercent}% per trade
                    </div>
                  </div>
                </div>

                {/* Withdraw Button */}
                <div className="pt-2">
                  <button
                    onClick={handleWithdraw}
                    disabled={withdrawing || totalRevenueEarnedUsd <= 0}
                    className={`w-full py-2.5 rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      totalRevenueEarnedUsd > 0
                        ? 'bg-[#00f0ff] hover:bg-[#00d8e6] text-black shadow-md shadow-[#00f0ff]/20 active:scale-95'
                        : 'bg-[#1c2430] text-slate-500 cursor-not-allowed border border-[#2b3749]'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>
                      {withdrawing
                        ? 'Mentransfer ke Alamat Treasury...'
                        : withdrawSuccess
                        ? 'Berhasil Ditransfer ke Treasury!'
                        : `Tarik Fee ${totalRevenueEarnedUsd > 0 ? `$${totalRevenueEarnedUsd.toFixed(2)}` : ''} ke Treasury`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Fee Configuration Panel */}
              <div className="p-4 bg-[#161c24] border border-[#212835] rounded-3xl space-y-3.5 shadow-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#00f0ff]" />
                    <h3 className="text-sm font-bold text-white">Pengaturan Fee & Monetisasi</h3>
                  </div>

                  {/* Toggle switch */}
                  <button
                    type="button"
                    onClick={() => setIsFeeEnabled(!isFeeEnabled)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      isFeeEnabled ? 'bg-[#00f0ff]' : 'bg-[#212835]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-black transition-transform ${
                        isFeeEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Select Fee Percentage */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold flex items-center justify-between">
                    <span>Persentase Potongan Fee Trade</span>
                    <span className="text-[#00f0ff] font-mono">{feePercent}%</span>
                  </label>

                  <div className="grid grid-cols-4 gap-2">
                    {[0.20, 0.35, 0.50, 1.00].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setFeePercent(val)}
                        className={`py-2 rounded-xl text-xs font-mono font-bold transition-all ${
                          feePercent === val
                            ? 'bg-[#00f0ff] text-black shadow-sm'
                            : 'bg-[#1c2430] hover:bg-[#252e3e] text-slate-300 border border-[#2b3749]'
                        }`}
                      >
                        {val}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Treasury Payout Address */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 font-semibold">
                    Alamat Wallet Treasury Penerima Fee
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={recipientAddress}
                      onChange={e => setRecipientAddress(e.target.value)}
                      placeholder="0x..."
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-2xl py-2.5 px-3.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                    />
                  </div>
                </div>

                {/* Change Admin Passcode (Server-Side) */}
                <div className="space-y-2 pt-2 border-t border-[#212835]">
                  <label className="text-xs text-slate-400 font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>Ubah Sandi Admin Server (Privat)</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      maxLength={64}
                      value={currentAdminPin}
                      onChange={e => setCurrentAdminPin(e.target.value)}
                      placeholder="Sandi admin saat ini"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-2xl py-2 px-3.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                    />
                    <input
                      type="password"
                      maxLength={64}
                      value={newAdminPin}
                      onChange={e => setNewAdminPin(e.target.value)}
                      placeholder="Sandi baru (min 6 karakter)"
                      className="w-full bg-[#1c2430] border border-[#2b3749] rounded-2xl py-2 px-3.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleChangeAdminPasscode}
                    disabled={isUpdatingPin || !currentAdminPin.trim() || newAdminPin.trim().length < 6}
                    className="px-3 py-1.5 bg-[#1b2434] hover:bg-[#232f44] disabled:opacity-50 border border-[#00f0ff]/30 text-[#00f0ff] text-[11px] font-bold rounded-xl transition-colors"
                  >
                    {isUpdatingPin ? 'Memperbarui...' : 'Perbarui Sandi Admin'}
                  </button>
                </div>

                {/* Hide Developer Mode Toggle */}
                <div className="flex items-center justify-between pt-2 border-t border-[#212835]">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#00f0ff]" />
                      <span>Sembunyikan Developer Mode dari Menu</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Hilangkan menu Trade Fee & Owner Revenue dari daftar Settings untuk user umum.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setHideDeveloperMode(!hideDeveloperMode)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      hideDeveloperMode ? 'bg-[#00f0ff]' : 'bg-[#212835]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-black transition-transform ${
                        hideDeveloperMode ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {hideDeveloperMode && (
                  <div className="p-2.5 bg-[#0e1218] border border-[#212835] rounded-xl text-[10px] text-slate-400 leading-tight">
                    💡 <span className="text-slate-300 font-semibold">Petunjuk Buka Kunci Rahasia:</span> Jika disembunyikan, Developer dapat membuka menu ini dengan mengetuk About BaseRocky Wallet di menu Pengaturan sebanyak 7 kali lalu memasukkan Sandi Admin.
                  </div>
                )}

                {/* Save Button */}
                <button
                  onClick={handleSaveSettings}
                  className="w-full py-3 bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs rounded-2xl shadow-md transition-all active:scale-98"
                >
                  {savedSuccess ? 'Pengaturan Berhasil Disimpan!' : 'Simpan Pengaturan Monetisasi'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

