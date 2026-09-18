import React, { useState, useEffect, useRef } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { p2pService } from '../services/p2pService';
import { P2POffer, P2POrder, P2PPaymentMethod, P2PChatMessage, NetworkId, SystemFeatureFlags, P2PVerifiedMerchant, P2PVerificationBadge } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { P2PVerifiedBadge } from './P2PVerifiedBadge';
import { compressImageFile } from '../services/imageCompressor';
import confetti from 'canvas-confetti';
import {
  X,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  Upload,
  Send,
  Copy,
  Check,
  MessageCircle,
  Plus,
  RefreshCw,
  CreditCard,
  Building,
  Smartphone,
  QrCode,
  ArrowUpDown,
  ChevronRight,
  Sparkles,
  Lock,
  Search,
  CheckCircle,
  HelpCircle,
  AlertTriangle,
  ArrowLeft,
  ShieldAlert,
  Shield
} from 'lucide-react';

interface P2PTradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'buy' | 'sell';
  onOpenAdmin?: () => void;
}

export const P2PTradingModal: React.FC<P2PTradingModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'buy',
  onOpenAdmin
}) => {
  const { activeAccount, activeAddress, accounts, web3Connection, tokens, showToast, settings } = useWallet();

  // Resolved user wallet address
  const userAddress = (
    activeAddress ||
    activeAccount?.address ||
    (accounts && accounts.length > 0 ? accounts[0].address : '') ||
    web3Connection?.address ||
    ''
  ).trim();

  // Live synchronizer for developer control system feature flags
  const [liveFeatures, setLiveFeatures] = useState<SystemFeatureFlags>(() => {
    try {
      const raw = localStorage.getItem('baserocky_system_features_v1');
      if (raw) return JSON.parse(raw);
    } catch {}
    return settings?.systemFeatures || {
      depositEnabled: true,
      withdrawEnabled: true,
      swapEnabled: true,
      maintenanceMode: false,
      p2pEnabled: true,
      p2pWhitelistOnly: true,
      p2pWhitelistedWallets: ['0xd6192B52cFdFD3774027f88F2dd6a729800bB435'],
      futuresEnabled: true,
      presaleEnabled: true,
      dexSwapEnabled: true,
      qrisDepositEnabled: true,
      withdrawFiatEnabled: true
    };
  });

  // Navigation tabs
  const [activeMainTab, setActiveMainTab] = useState<'market' | 'my_orders' | 'create_ad'>('market');

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setLiveFeatures(detail);
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'baserocky_system_features_v1' && e.newValue) {
        try {
          setLiveFeatures(JSON.parse(e.newValue));
        } catch {}
      }
    };
    const handleOffersUpdated = () => {
      loadData();
    };
    window.addEventListener('system-features-updated', handleUpdate);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('p2p-offers-updated', handleOffersUpdated);
    return () => {
      window.removeEventListener('system-features-updated', handleUpdate);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('p2p-offers-updated', handleOffersUpdated);
    };
  }, []);

  // Ensure fresh features when modal opens or tab changes
  useEffect(() => {
    if (isOpen) {
      try {
        const raw = localStorage.getItem('baserocky_system_features_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          setLiveFeatures(prev => ({ ...prev, ...parsed }));
        }
      } catch {}
      loadData();
    }
  }, [isOpen, activeMainTab]);

  useEffect(() => {
    if (settings?.systemFeatures) {
      setLiveFeatures(settings.systemFeatures);
    }
  }, [settings?.systemFeatures]);

  // Whitelist evaluation (configured from Developer Control)
  const p2pWhitelistOnly = liveFeatures.p2pWhitelistOnly ?? true;
  const whitelistedWallets = (liveFeatures.p2pWhitelistedWallets || [
    '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'
  ]).map(w => String(w || '').toLowerCase().trim());

  const verifiedMerchantsList: P2PVerifiedMerchant[] = (liveFeatures.p2pVerifiedMerchants || []);

  // Check all potential wallet representations for current user
  const candidateAddresses = [
    userAddress,
    activeAddress,
    activeAccount?.address,
    web3Connection?.address,
    ...(accounts || []).map(a => a?.address)
  ].filter((a): a is string => Boolean(a && typeof a === 'string')).map(a => a.toLowerCase().trim());

  const isCurrentWalletWhitelisted = !p2pWhitelistOnly || (
    candidateAddresses.some(addr => 
      whitelistedWallets.includes(addr) ||
      verifiedMerchantsList.some(m => m.isActive && m.walletAddress.toLowerCase().trim() === addr)
    )
  );

  // Helper to resolve verification badge for a merchant address or offer
  const getMerchantBadge = (address?: string, currentBadge?: P2PVerificationBadge): P2PVerificationBadge => {
    if (currentBadge && currentBadge !== 'none') return currentBadge;
    if (!address) return 'none';
    const cleanAddr = address.toLowerCase().trim();
    const found = verifiedMerchantsList.find(m => m.isActive && m.walletAddress.toLowerCase().trim() === cleanAddr);
    return found?.badge || 'none';
  };

  // Navigation tabs
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>(initialTab);

  // Filter state
  const [selectedAsset, setSelectedAsset] = useState<string>('ALL');
  const [selectedMethodFilter, setSelectedMethodFilter] = useState<string>('ALL');
  const [searchAmountIdr, setSearchAmountIdr] = useState<string>('');

  // Data state
  const [offers, setOffers] = useState<P2POffer[]>([]);
  const [orders, setOrders] = useState<P2POrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Trade flow state
  const [activeOfferForTrade, setActiveOfferForTrade] = useState<P2POffer | null>(null);
  const [tradeFiatInput, setTradeFiatInput] = useState<string>('');
  const [tradeCryptoInput, setTradeCryptoInput] = useState<string>('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<P2PPaymentMethod | null>(null);

  // Active Order Detail Modal
  const [selectedOrder, setSelectedOrder] = useState<P2POrder | null>(null);
  const [chatInputText, setChatInputText] = useState<string>('');
  const [isUploadingProof, setIsUploadingProof] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Dispute & Cancel Modals
  const [showDisputeModal, setShowDisputeModal] = useState<boolean>(false);
  const [disputeReasonInput, setDisputeReasonInput] = useState<string>('');
  const [showCancelModal, setShowCancelModal] = useState<boolean>(false);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>('');

  // Create Ad Form State
  const [adForm, setAdForm] = useState({
    type: 'sell' as 'buy' | 'sell', // Maker perspective
    cryptoAsset: 'USDT',
    pricePerUnit: '15850',
    availableAmount: '1000',
    minLimitFiat: '50000',
    maxLimitFiat: '10000000',
    paymentTimeLimitMinutes: 15,
    terms: 'Transaksi aman & cepat. Harap transfer dengan rekening atas nama sendiri.',
    paymentMethods: [
      {
        id: 'pm-1',
        type: 'bank_transfer' as const,
        name: 'Bank Central Asia (BCA)',
        accountNumber: '8291029384',
        accountHolder: activeAccount?.name || 'Trader BaseRocky'
      }
    ]
  });

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Initial load
  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, tradeType, selectedAsset, selectedMethodFilter]);

  // Periodic polling for active orders
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      refreshOrders();
    }, 4000);
    return () => clearInterval(interval);
  }, [isOpen, activeAddress, selectedOrder]);

  // Auto-scroll chat
  useEffect(() => {
    if (selectedOrder?.messages) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedOrder?.messages?.length]);

  const loadData = () => {
    setIsLoading(true);
    // When user wants to 'buy', they look for makers who want to 'sell' crypto
    // When user wants to 'sell', they look for makers who want to 'buy' crypto
    const makerTypeNeeded: 'buy' | 'sell' = tradeType === 'buy' ? 'sell' : 'buy';
    const amountNum = searchAmountIdr ? parseFloat(searchAmountIdr.replace(/\D/g, '')) : undefined;

    const list = p2pService.getOffers({
      type: makerTypeNeeded,
      cryptoAsset: selectedAsset,
      paymentMethodType: selectedMethodFilter,
      fiatAmount: amountNum
    });

    setOffers(list);
    refreshOrders();
    setIsLoading(false);
  };

  const refreshOrders = () => {
    const list = p2pService.getOrders(activeAddress || undefined);
    setOrders(list);

    // Keep active selected order updated
    if (selectedOrder) {
      const updated = p2pService.getOrderById(selectedOrder.id);
      if (updated) setSelectedOrder(updated);
    }
  };

  // Copy helper
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    NativeBridge.hapticFeedback('light');
    showToast({
      type: 'info',
      title: 'Disalin ke Papan Klip',
      message: `${label}: ${text}`
    });
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Open trade modal
  const handleInitiateTrade = (offer: P2POffer) => {
    NativeBridge.hapticFeedback('medium');
    setActiveOfferForTrade(offer);
    const minFiat = offer.minLimitFiat;
    setTradeFiatInput(minFiat.toString());
    const initialCrypto = (minFiat / offer.pricePerUnit).toFixed(offer.cryptoAsset === 'BROCK' ? 0 : 4);
    setTradeCryptoInput(initialCrypto);
    setSelectedPaymentMethod(offer.paymentMethods[0] || null);
  };

  // Calculations for Trade inputs
  const handleFiatInputChange = (val: string) => {
    const clean = val.replace(/\D/g, '');
    setTradeFiatInput(clean);
    if (!activeOfferForTrade) return;
    const num = parseFloat(clean) || 0;
    const crypto = (num / activeOfferForTrade.pricePerUnit).toFixed(activeOfferForTrade.cryptoAsset === 'BROCK' ? 0 : 4);
    setTradeCryptoInput(crypto);
  };

  const handleCryptoInputChange = (val: string) => {
    setTradeCryptoInput(val);
    if (!activeOfferForTrade) return;
    const num = parseFloat(val) || 0;
    const fiat = Math.round(num * activeOfferForTrade.pricePerUnit);
    setTradeFiatInput(fiat.toString());
  };

  // Confirm and Create Order
  const handleConfirmOrder = () => {
    if (!activeOfferForTrade || !selectedPaymentMethod) return;

    const fiatAmount = parseFloat(tradeFiatInput) || 0;
    const cryptoAmount = parseFloat(tradeCryptoInput) || 0;

    if (fiatAmount < activeOfferForTrade.minLimitFiat) {
      showToast({
        type: 'error',
        title: 'Batas Minimum Belum Terpenuhi',
        message: `Minimal transaksi adalah Rp ${activeOfferForTrade.minLimitFiat.toLocaleString('id-ID')}`
      });
      return;
    }

    if (fiatAmount > activeOfferForTrade.maxLimitFiat) {
      showToast({
        type: 'error',
        title: 'Batas Maksimum Terlampaui',
        message: `Maksimal transaksi adalah Rp ${activeOfferForTrade.maxLimitFiat.toLocaleString('id-ID')}`
      });
      return;
    }

    try {
      NativeBridge.hapticFeedback('success');
      const order = p2pService.createOrder({
        offer: activeOfferForTrade,
        takerAddress: userAddress || activeAddress || '0xUserWalletAddress',
        takerName: activeAccount?.name || 'Pengguna BaseRocky',
        takerType: tradeType,
        cryptoAmount,
        fiatAmount,
        selectedPaymentMethod
      });

      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      setActiveOfferForTrade(null);
      setSelectedOrder(order);
      refreshOrders();

      showToast({
        type: 'success',
        title: 'Pesanan P2P Dibuat!',
        message: `Nomor Order: ${order.orderNumber}. Aset Escrow aman terkunci.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Membuat Pesanan',
        message: err?.message || 'Terjadi kesalahan sistem.'
      });
    }
  };

  // Mark as paid
  const handleMarkAsPaid = async (proofBase64?: string, note?: string) => {
    if (!selectedOrder) return;
    try {
      NativeBridge.hapticFeedback('medium');
      const updated = p2pService.markOrderAsPaid(selectedOrder.id, proofBase64, note);
      setSelectedOrder(updated);
      refreshOrders();
      showToast({
        type: 'success',
        title: 'Pembayaran Dikonfirmasi',
        message: 'Status pesanan berubah menjadi menunggu pelepasan aset oleh penjual.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Konfirmasi',
        message: err?.message || 'Gagal mengubah status pesanan.'
      });
    }
  };

  // Proof upload handler
  const handleProofFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploadingProof(true);
      const compressed = await compressImageFile(file, 800, 800, 0.75);
      await handleMarkAsPaid(compressed, 'Bukti transfer diunggah.');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Unggah Bukti',
        message: err?.message || 'Gagal memproses gambar bukti transfer.'
      });
    } finally {
      setIsUploadingProof(false);
      e.target.value = '';
    }
  };

  // Release Escrow
  const handleReleaseEscrow = () => {
    if (!selectedOrder) return;
    if (!confirm('Apakah Anda sudah mengecek mutasi rekening dan memastikan uang Rupiah benar-benar masuk?')) {
      return;
    }
    try {
      NativeBridge.hapticFeedback('success');
      const updated = p2pService.releaseEscrow(selectedOrder.id);
      setSelectedOrder(updated);
      refreshOrders();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.5 } });
      showToast({
        type: 'success',
        title: 'Kripto Berhasil Dilepaskan!',
        message: `Sebanyak ${updated.cryptoAmount} ${updated.cryptoSymbol} telah dikirimkan ke pembeli.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Melepaskan Escrow',
        message: err?.message || 'Terjadi kesalahan sistem.'
      });
    }
  };

  // Cancel order handler
  const handleConfirmCancelOrder = () => {
    if (!selectedOrder) return;
    try {
      NativeBridge.hapticFeedback('light');
      const updated = p2pService.cancelOrder(selectedOrder.id, cancelReasonInput || 'Dibatalkan oleh pembeli');
      setSelectedOrder(updated);
      setShowCancelModal(false);
      setCancelReasonInput('');
      refreshOrders();
      showToast({
        type: 'info',
        title: 'Pesanan Dibatalkan',
        message: 'Aset Escrow telah dikembalikan secara otomatis.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Membatalkan',
        message: err?.message || 'Gagal membatalkan pesanan.'
      });
    }
  };

  // Dispute order handler
  const handleConfirmDispute = () => {
    if (!selectedOrder) return;
    if (!disputeReasonInput.trim()) {
      showToast({ type: 'error', title: 'Alasan Wajib Diisi', message: 'Tuliskan kendala yang Anda alami.' });
      return;
    }
    try {
      NativeBridge.hapticFeedback('error');
      const updated = p2pService.disputeOrder(selectedOrder.id, disputeReasonInput.trim());
      setSelectedOrder(updated);
      setShowDisputeModal(false);
      setDisputeReasonInput('');
      refreshOrders();
      showToast({
        type: 'warning',
        title: 'Sengketa Diajukan ke Admin',
        message: 'Tim mediasi BaseRocky akan memeriksa bukti transfer dan status bank Anda.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Mengajukan Sengketa',
        message: err?.message || 'Terjadi kesalahan sistem.'
      });
    }
  };

  // Send chat message
  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedOrder || !chatInputText.trim()) return;

    p2pService.sendChatMessage(
      selectedOrder.id,
      activeAddress || '0xUser',
      activeAccount?.name || 'Saya',
      chatInputText.trim()
    );

    setChatInputText('');
    const updated = p2pService.getOrderById(selectedOrder.id);
    if (updated) setSelectedOrder(updated);
  };

  // Handle create new P2P ad/offer
  const handleSaveNewAd = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Security Whitelist Enforcement: only whitelisted wallets can publish Maker ads
      if (p2pWhitelistOnly && !isCurrentWalletWhitelisted) {
        NativeBridge.hapticFeedback('warning');
        showToast({
          type: 'error',
          title: 'Akses Pasang Iklan Dibatasi',
          message: 'Hanya alamat wallet terdaftar di Whitelist Developer Control yang diizinkan memasang iklan penawaran P2P.'
        });
        return;
      }

      const price = parseFloat(adForm.pricePerUnit);
      const amount = parseFloat(adForm.availableAmount);
      const min = parseFloat(adForm.minLimitFiat);
      const max = parseFloat(adForm.maxLimitFiat);

      if (isNaN(price) || price <= 0) throw new Error('Harga per unit harus valid');
      if (isNaN(amount) || amount <= 0) throw new Error('Jumlah koin tersedia harus valid');
      if (isNaN(min) || isNaN(max) || min >= max) throw new Error('Batas minimum harus lebih kecil dari maksimum');

      const authorAddress = userAddress || activeAddress || activeAccount?.address || '0xMyAddress';
      const creatorBadge = getMerchantBadge(authorAddress);
      const verifiedMerchantRecord = verifiedMerchantsList.find(m => m.walletAddress.toLowerCase().trim() === authorAddress.toLowerCase().trim());
      const creatorName = verifiedMerchantRecord?.name || activeAccount?.name || 'Merchant Mandiri';

      p2pService.createOffer({
        creatorAddress: authorAddress,
        creatorName,
        creatorOrdersCompleted: verifiedMerchantRecord?.ordersCompleted || 1,
        creatorCompletionRate: verifiedMerchantRecord?.completionRate || 100.0,
        type: adForm.type,
        cryptoAsset: adForm.cryptoAsset,
        cryptoSymbol: adForm.cryptoAsset,
        networkId: 'base-mainnet',
        fiatCurrency: 'IDR',
        pricePerUnit: price,
        availableAmount: amount,
        minLimitFiat: min,
        maxLimitFiat: max,
        paymentMethods: adForm.paymentMethods,
        terms: adForm.terms,
        paymentTimeLimitMinutes: adForm.paymentTimeLimitMinutes,
        isMerchant: creatorBadge !== 'none',
        verificationBadge: creatorBadge
      });

      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 50, spread: 60 });
      showToast({
        type: 'success',
        title: 'Iklan P2P Berhasil Dibuat!',
        message: `Iklan penawaran ${adForm.cryptoAsset} Anda kini aktif di pasar P2P.`
      });

      setActiveMainTab('market');
      loadData();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Membuat Iklan',
        message: err?.message || 'Periksa kembali formulir iklan Anda.'
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-2xl max-h-[92vh] bg-[#0c1017] border border-[#1e2736] rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-[#1c2432] bg-[#0f141d]/90 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#00f0ff]/20 to-emerald-500/20 border border-[#00f0ff]/40 flex items-center justify-center text-[#00f0ff]">
              <ArrowUpDown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white tracking-wide">BaseRocky P2P Express</h2>
                <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Escrow Safe</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400">Jual & Beli Kripto langsung dengan Rupiah (IDR) tanpa perantara</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              title="Refresh Market"
              className="p-2 text-slate-400 hover:text-white hover:bg-[#192230] rounded-xl transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#00f0ff]' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-rose-500/10 hover:text-rose-400 rounded-xl transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Navigation Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-[#171f2c] bg-[#0c1017] flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-1 bg-[#131a24] p-1 rounded-2xl border border-[#202a3a]">
            <button
              onClick={() => {
                setActiveMainTab('market');
                setTradeType('buy');
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeMainTab === 'market' && tradeType === 'buy'
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Beli (IDR → Kripto)
            </button>
            <button
              onClick={() => {
                setActiveMainTab('market');
                setTradeType('sell');
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeMainTab === 'market' && tradeType === 'sell'
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Jual (Kripto → IDR)
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveMainTab('my_orders')}
              className={`relative px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                activeMainTab === 'my_orders'
                  ? 'bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/40'
                  : 'bg-[#131a24] text-slate-400 border-[#202a3a] hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Pesanan Saya</span>
              {orders.filter(o => o.status === 'pending_payment' || o.status === 'paid_pending_release').length > 0 && (
                <span className="w-2 h-2 rounded-full bg-[#00f0ff] animate-ping" />
              )}
            </button>

            <button
              onClick={() => setActiveMainTab('create_ad')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                activeMainTab === 'create_ad'
                  ? 'bg-purple-500/15 text-purple-300 border-purple-500/40'
                  : 'bg-[#131a24] text-slate-400 border-[#202a3a] hover:text-white'
              }`}
            >
              {p2pWhitelistOnly && !isCurrentWalletWhitelisted ? (
                <Lock className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Pasang Iklan</span>
              {p2pWhitelistOnly && (
                <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-black uppercase tracking-tight ${
                  isCurrentWalletWhitelisted
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  {isCurrentWalletWhitelisted ? 'Whitelist' : 'Kunci'}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* TAB 1: P2P MARKETPLACE */}
        {activeMainTab === 'market' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            
            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2">
              {/* Asset Selectors */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {['ALL', 'USDT', 'BROCK', 'ETH', 'BTC'].map((asset) => (
                  <button
                    key={asset}
                    onClick={() => setSelectedAsset(asset)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 ${
                      selectedAsset === asset
                        ? 'bg-white text-black font-black shadow-sm'
                        : 'bg-[#151c27] text-slate-400 hover:text-white border border-[#212c3d]'
                    }`}
                  >
                    {asset === 'ALL' ? 'Semua Koin' : asset}
                  </button>
                ))}
              </div>

              {/* Payment Filter */}
              <div className="flex items-center gap-2">
                <select
                  value={selectedMethodFilter}
                  onChange={(e) => setSelectedMethodFilter(e.target.value)}
                  className="bg-[#151c27] border border-[#212c3d] text-xs font-semibold rounded-xl px-2.5 py-1.5 text-slate-200 outline-none focus:border-[#00f0ff]"
                >
                  <option value="ALL">Semua Pembayaran</option>
                  <option value="BCA">Bank BCA</option>
                  <option value="Mandiri">Bank Mandiri</option>
                  <option value="BRI">Bank BRI</option>
                  <option value="DANA">DANA</option>
                  <option value="GoPay">GoPay</option>
                  <option value="QRIS">QRIS Instan</option>
                </select>
              </div>
            </div>

            {/* Live Offers List */}
            {offers.length === 0 ? (
              <div className="text-center py-16 px-4 bg-[#111722] rounded-2xl border border-dashed border-[#232f42] space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#1c2636] flex items-center justify-center mx-auto text-slate-400">
                  <Search className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white">Tidak Ada Iklan yang Cocok</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Belum ada penawaran aktif untuk filter ini. Coba pilih "Semua Koin" atau pasang iklan penawaran Anda sendiri!
                </p>
                <button
                  onClick={() => {
                    setSelectedAsset('ALL');
                    setSelectedMethodFilter('ALL');
                  }}
                  className="px-4 py-2 bg-[#1d2737] hover:bg-[#28364c] text-xs font-bold text-[#00f0ff] rounded-xl transition-all"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {offers.map((offer) => {
                  const isUserMaker = offer.creatorAddress.toLowerCase() === (activeAddress || '').toLowerCase();
                  return (
                    <div
                      key={offer.id}
                      className="p-4 bg-[#121924] hover:bg-[#151f2d] border border-[#1e2838] hover:border-[#2d3a50] rounded-2xl transition-all space-y-3 shadow-sm"
                    >
                      {/* Top Row: Merchant Info & Stats */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center font-bold text-xs text-white">
                            {offer.creatorName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black text-white">{offer.creatorName}</span>
                              <P2PVerifiedBadge
                                badge={offer.verificationBadge || getMerchantBadge(offer.creatorAddress, offer.isMerchant ? 'blue' : 'none')}
                                size="sm"
                                showText={false}
                              />
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-2">
                              <span>{offer.creatorOrdersCompleted} pesanan</span>
                              <span>•</span>
                              <span className="text-emerald-400 font-bold">{offer.creatorCompletionRate}% sukses</span>
                              <span>•</span>
                              <span>⏱️ {offer.paymentTimeLimitMinutes}m</span>
                            </div>
                          </div>
                        </div>

                        {/* Price Unit */}
                        <div className="text-right">
                          <div className="text-xs text-slate-400">Harga Satuan</div>
                          <div className="text-sm sm:text-base font-black text-white font-mono">
                            Rp {offer.pricePerUnit.toLocaleString('id-ID')}
                          </div>
                        </div>
                      </div>

                      {/* Middle Row: Available & Limits */}
                      <div className="grid grid-cols-2 gap-2 text-xs bg-[#0b0f16]/60 p-2.5 rounded-xl border border-[#1b2330]">
                        <div>
                          <span className="text-[10px] text-slate-400 block">Jumlah Tersedia:</span>
                          <span className="font-bold text-slate-200 font-mono">
                            {offer.availableAmount.toLocaleString('id-ID')} {offer.cryptoSymbol}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">Batas Transaksi:</span>
                          <span className="font-bold text-slate-200 font-mono">
                            Rp {offer.minLimitFiat.toLocaleString('id-ID')} - Rp {offer.maxLimitFiat.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Row: Payment Methods & Action Button */}
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {offer.paymentMethods.map((pm) => (
                            <span
                              key={pm.id}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#18212e] text-slate-300 border border-[#232f42] flex items-center gap-1"
                            >
                              {pm.type === 'bank_transfer' ? <Building className="w-2.5 h-2.5 text-amber-400" /> : pm.type === 'qris' ? <QrCode className="w-2.5 h-2.5 text-rose-400" /> : <Smartphone className="w-2.5 h-2.5 text-cyan-400" />}
                              <span>{pm.name}</span>
                            </span>
                          ))}
                        </div>

                        <div>
                          {isUserMaker ? (
                            <button
                              onClick={() => {
                                p2pService.deleteOffer(offer.id);
                                loadData();
                                showToast({ type: 'info', title: 'Iklan Dihapus', message: 'Iklan P2P Anda telah dinonaktifkan.' });
                              }}
                              className="px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-bold transition-all"
                            >
                              Hapus Iklan
                            </button>
                          ) : (
                            <button
                              onClick={() => handleInitiateTrade(offer)}
                              className={`px-4 py-2 rounded-xl text-xs font-black transition-all shadow-md active:scale-95 flex items-center gap-1.5 ${
                                tradeType === 'buy'
                                  ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20'
                                  : 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20'
                              }`}
                            >
                              <span>{tradeType === 'buy' ? 'Beli' : 'Jual'} {offer.cryptoSymbol}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MY ORDERS */}
        {activeMainTab === 'my_orders' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Riwayat Pesanan P2P Anda</h3>
              <span className="text-xs text-slate-500">{orders.length} total pesanan</span>
            </div>

            {orders.length === 0 ? (
              <div className="text-center py-16 px-4 bg-[#111722] rounded-2xl border border-dashed border-[#232f42] space-y-2">
                <Clock className="w-8 h-8 text-slate-500 mx-auto" />
                <h4 className="text-sm font-bold text-white">Belum Ada Pesanan</h4>
                <p className="text-xs text-slate-400">Pilih penawaran di tab Beli / Jual untuk mulai bertransaksi dengan aman.</p>
              </div>
            ) : (
              orders.map((ord) => {
                const isBuyer = ord.buyerAddress.toLowerCase() === (activeAddress || '').toLowerCase();
                const statusColor = 
                  ord.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                  ord.status === 'pending_payment' ? 'bg-amber-500/10 text-amber-300 border-amber-500/30' :
                  ord.status === 'paid_pending_release' ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30' :
                  ord.status === 'disputed' ? 'bg-purple-500/10 text-purple-300 border-purple-500/30' :
                  'bg-rose-500/10 text-rose-400 border-rose-500/30';

                const statusLabel = 
                  ord.status === 'completed' ? 'Selesai' :
                  ord.status === 'pending_payment' ? 'Menunggu Bayar' :
                  ord.status === 'paid_pending_release' ? 'Menunggu Escrow' :
                  ord.status === 'disputed' ? 'Sengketa Aktif' :
                  'Dibatalkan';

                return (
                  <div
                    key={ord.id}
                    onClick={() => setSelectedOrder(ord)}
                    className="p-4 bg-[#121924] hover:bg-[#16202e] border border-[#1e2838] hover:border-[#2b394f] rounded-2xl transition-all cursor-pointer space-y-2.5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          ord.takerType === 'buy' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}>
                          {ord.takerType === 'buy' ? 'BELI' : 'JUAL'} {ord.cryptoSymbol}
                        </span>
                        <span className="text-xs font-mono font-bold text-white">{ord.orderNumber}</span>
                      </div>

                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusColor}`}>
                        {statusLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Jumlah Rupiah</span>
                        <span className="font-mono font-black text-white text-sm">
                          Rp {ord.fiatAmount.toLocaleString('id-ID')}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Aset Kripto</span>
                        <span className="font-mono font-black text-cyan-400 text-sm">
                          {ord.cryptoAmount} {ord.cryptoSymbol}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-[#1a2332]">
                      <span>Mitra: {isBuyer ? ord.sellerName : ord.buyerName}</span>
                      <span className="text-cyan-400 font-semibold flex items-center gap-1">
                        <span>Buka Chat & Detail</span>
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: CREATE AD */}
        {activeMainTab === 'create_ad' && (
          <form onSubmit={handleSaveNewAd} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            
            {/* Whitelist Guard Banner */}
            {p2pWhitelistOnly && !isCurrentWalletWhitelisted ? (
              <div className="bg-gradient-to-b from-[#1c1626] to-[#121924] border border-amber-500/40 p-5 rounded-3xl space-y-4 shadow-xl text-center">
                <div className="w-14 h-14 rounded-3xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-lg shadow-amber-500/20">
                  <ShieldAlert className="w-7 h-7" />
                </div>

                <div className="space-y-1.5 max-w-md mx-auto">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-black">
                    <Lock className="w-3 h-3" />
                    <span>FITUR PEMASANGAN IKLAN TERKUNCI</span>
                  </div>
                  <h3 className="text-base font-extrabold text-white">
                    Hanya Wallet Whitelist yang Diizinkan Pasang Iklan
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Untuk mencegah spam, penipuan, dan menjamin keamanan likuiditas pengguna, hanya akun dompet yang terdaftar di Whitelist Merchant yang diizinkan mempublikasikan iklan penawaran P2P (<em>Maker</em>).
                  </p>
                </div>

                {/* Current Wallet Status */}
                <div className="p-3.5 bg-[#17202d] border border-[#243144] rounded-2xl max-w-md mx-auto text-left space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400 font-medium">Alamat Dompet Terhubung:</span>
                    <span className="text-rose-400 font-bold flex items-center gap-1 text-[10px]">
                      <X className="w-3 h-3" /> Belum Terdaftar di Whitelist
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-[#111722] p-2.5 rounded-xl border border-[#1f2937] font-mono text-xs text-white">
                    <span className="truncate mr-2 font-bold">{userAddress || 'Dompet Tidak Terhubung'}</span>
                    {userAddress && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(userAddress);
                          NativeBridge.hapticFeedback('light');
                          showToast({
                            type: 'info',
                            title: 'Alamat Disalin',
                            message: 'Alamat dompet disalin ke clipboard.'
                          });
                        }}
                        className="p-1.5 rounded-lg bg-[#1f2937] hover:bg-[#283547] text-slate-300 transition-colors shrink-0 cursor-pointer"
                        title="Salin Alamat"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Information Notice without developer button */}
                <div className="p-3 bg-[#101722] border border-[#1f2a3a] rounded-2xl max-w-md mx-auto text-left text-xs text-slate-400 space-y-1">
                  <p className="text-[11px] text-slate-300 font-semibold flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Perlindungan Merchant Terverifikasi</span>
                  </p>
                  <p className="text-[10px] text-slate-400 leading-normal">
                    Pengguna umum tetap bebas melakukan transaksi <strong>Beli (Buy)</strong> dan <strong>Jual (Sell)</strong> dengan aman pada daftar penawaran yang sudah disediakan oleh Merchant terdaftar.
                  </p>
                </div>
              </div>
            ) : (
              /* If Whitelisted, show verified maker banner */
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between text-xs text-emerald-300">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-extrabold text-white block">Dompet Terverifikasi Whitelist Maker</span>
                    <span className="text-[11px] text-emerald-200/80">Akun Anda memiliki hak akses penuh untuk mempublikasikan iklan penawaran P2P di seluruh ekosistem BaseRocky.</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-bold shrink-0">
                  WHITELISTED
                </span>
              </div>
            )}

            <div className={`bg-[#121924] p-4 rounded-2xl border border-[#1e2838] space-y-3 ${
              p2pWhitelistOnly && !isCurrentWalletWhitelisted ? 'opacity-60 pointer-events-none' : ''
            }`}>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>Pasang Iklan Jual / Beli Anda di Pasar P2P</span>
              </h3>
              <p className="text-xs text-slate-400">
                Sebagai pembuat iklan (*Maker*), penawaran Anda akan tampil untuk semua pengguna di platform BaseRocky.
              </p>

              {/* Ad Type */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAdForm(prev => ({ ...prev, type: 'sell' }))}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                    adForm.type === 'sell'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-[#151c27] text-slate-400 border-[#212c3d]'
                  }`}
                >
                  Saya Ingin Menjual Kripto (Taker Beli)
                </button>
                <button
                  type="button"
                  onClick={() => setAdForm(prev => ({ ...prev, type: 'buy' }))}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                    adForm.type === 'buy'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                      : 'bg-[#151c27] text-slate-400 border-[#212c3d]'
                  }`}
                >
                  Saya Ingin Membeli Kripto (Taker Jual)
                </button>
              </div>

              {/* Asset & Price */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">Pilih Kripto</label>
                  <select
                    value={adForm.cryptoAsset}
                    onChange={(e) => setAdForm(prev => ({ ...prev, cryptoAsset: e.target.value }))}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                  >
                    <option value="USDT">USDT (Tether USD)</option>
                    <option value="BROCK">BROCK (BaseRocky)</option>
                    <option value="ETH">ETH (Ethereum)</option>
                    <option value="BTC">BTC (Bitcoin)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">Harga per Unit (IDR)</label>
                  <input
                    type="number"
                    value={adForm.pricePerUnit}
                    onChange={(e) => setAdForm(prev => ({ ...prev, pricePerUnit: e.target.value }))}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                    placeholder="Contoh: 15850"
                  />
                </div>
              </div>

              {/* Amount & Limits */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">Total Koin</label>
                  <input
                    type="number"
                    value={adForm.availableAmount}
                    onChange={(e) => setAdForm(prev => ({ ...prev, availableAmount: e.target.value }))}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none"
                    placeholder="1000"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">Batas Min (IDR)</label>
                  <input
                    type="number"
                    value={adForm.minLimitFiat}
                    onChange={(e) => setAdForm(prev => ({ ...prev, minLimitFiat: e.target.value }))}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none"
                    placeholder="50000"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">Batas Max (IDR)</label>
                  <input
                    type="number"
                    value={adForm.maxLimitFiat}
                    onChange={(e) => setAdForm(prev => ({ ...prev, maxLimitFiat: e.target.value }))}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none"
                    placeholder="10000000"
                  />
                </div>
              </div>

              {/* Terms */}
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Catatan & Syarat Transaksi</label>
                <textarea
                  rows={2}
                  value={adForm.terms}
                  onChange={(e) => setAdForm(prev => ({ ...prev, terms: e.target.value }))}
                  className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl p-2.5 text-xs text-slate-200 outline-none focus:border-[#00f0ff]"
                  placeholder="Misal: Harap transfer menggunakan rekening bank atas nama sendiri..."
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={p2pWhitelistOnly && !isCurrentWalletWhitelisted}
                className={`w-full py-3.5 font-black text-xs rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 ${
                  p2pWhitelistOnly && !isCurrentWalletWhitelisted
                    ? 'bg-slate-800/80 text-slate-500 border border-slate-700/60 cursor-not-allowed'
                    : 'bg-gradient-to-r from-[#00f0ff] to-cyan-400 hover:from-cyan-400 hover:to-[#00f0ff] text-black shadow-[#00f0ff]/20 cursor-pointer'
                }`}
              >
                {p2pWhitelistOnly && !isCurrentWalletWhitelisted ? (
                  <>
                    <Lock className="w-4 h-4 text-slate-500" />
                    <span>Pemasangan Iklan Terkunci (Perlu Masuk Whitelist)</span>
                  </>
                ) : (
                  <span>Publikasikan Iklan P2P Sekarang</span>
                )}
              </button>
            </div>
          </form>
        )}

        {/* BOTTOM MODAL: TRADE INITIATION (ORDER PLACEMENT) */}
        {activeOfferForTrade && (
          <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-sm p-4 flex items-center justify-center animate-fade-in">
            <div className="w-full max-w-md bg-[#101622] border border-[#202c3e] rounded-3xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#1b2535] pb-3">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    tradeType === 'buy' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                  }`}>
                    {tradeType === 'buy' ? 'BELI' : 'JUAL'} {activeOfferForTrade.cryptoSymbol}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-300 font-bold">{activeOfferForTrade.creatorName}</span>
                    <P2PVerifiedBadge
                      badge={activeOfferForTrade.verificationBadge || getMerchantBadge(activeOfferForTrade.creatorAddress, activeOfferForTrade.isMerchant ? 'blue' : 'none')}
                      size="sm"
                      showText={false}
                    />
                  </div>
                </div>
                <button
                  onClick={() => setActiveOfferForTrade(null)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Price Banner */}
              <div className="flex items-center justify-between bg-[#151d2a] p-3 rounded-xl border border-[#222e42] text-xs">
                <span className="text-slate-400">Harga Kesepakatan:</span>
                <span className="font-mono font-black text-white">
                  Rp {activeOfferForTrade.pricePerUnit.toLocaleString('id-ID')} / {activeOfferForTrade.cryptoSymbol}
                </span>
              </div>

              {/* Amount Inputs */}
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">Jumlah Pembayaran (Rupiah):</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">Rp</span>
                    <input
                      type="text"
                      value={tradeFiatInput}
                      onChange={(e) => handleFiatInputChange(e.target.value)}
                      className="w-full bg-[#151d2a] border border-[#222e42] rounded-xl pl-9 pr-3 py-2.5 text-xs font-black text-white font-mono outline-none focus:border-[#00f0ff]"
                      placeholder="50000"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                    <span>Limit: Rp {activeOfferForTrade.minLimitFiat.toLocaleString('id-ID')} - Rp {activeOfferForTrade.maxLimitFiat.toLocaleString('id-ID')}</span>
                    <button
                      type="button"
                      onClick={() => handleFiatInputChange(activeOfferForTrade.maxLimitFiat.toString())}
                      className="text-[#00f0ff] font-bold"
                    >
                      Maksimum
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">Aset yang Diterima ({activeOfferForTrade.cryptoSymbol}):</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={tradeCryptoInput}
                      onChange={(e) => handleCryptoInputChange(e.target.value)}
                      className="w-full bg-[#151d2a] border border-[#222e42] rounded-xl px-3 py-2.5 text-xs font-black text-white font-mono outline-none focus:border-[#00f0ff]"
                      placeholder="0.00"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Method Selection */}
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1.5">Pilih Metode Pembayaran Penjual:</label>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {activeOfferForTrade.paymentMethods.map((pm) => (
                    <div
                      key={pm.id}
                      onClick={() => setSelectedPaymentMethod(pm)}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer flex items-center justify-between transition-all ${
                        selectedPaymentMethod?.id === pm.id
                          ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white'
                          : 'bg-[#151d2a] border-[#222e42] text-slate-300 hover:bg-[#1a2433]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {pm.type === 'bank_transfer' ? <Building className="w-3.5 h-3.5 text-amber-400" /> : <Smartphone className="w-3.5 h-3.5 text-cyan-400" />}
                        <span className="font-bold">{pm.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">{pm.accountHolder}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Terms snippet */}
              <div className="text-[10px] text-slate-400 bg-[#0d121a] p-2.5 rounded-xl border border-[#1a2332]">
                <span className="font-bold text-slate-300 block mb-0.5">Catatan Penjual:</span>
                <p>{activeOfferForTrade.terms}</p>
              </div>

              {/* Confirm button */}
              <button
                type="button"
                onClick={handleConfirmOrder}
                className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-xs rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Buka Pesanan & Kunci Escrow (0% Fee)</span>
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE ORDER DETAIL & LIVE CHAT MODAL */}
        {selectedOrder && (
          <div className="absolute inset-0 z-30 bg-[#090d14] flex flex-col animate-fade-in">
            {/* Order Header */}
            <div className="p-3.5 sm:p-4 bg-[#0e131d] border-b border-[#1b2535] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#192230]"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-white">{selectedOrder.orderNumber}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      🔒 Escrow Terkunci
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {selectedOrder.takerType === 'buy' ? 'Membeli' : 'Menjual'} {selectedOrder.cryptoAmount} {selectedOrder.cryptoSymbol} seharga Rp {selectedOrder.fiatAmount.toLocaleString('id-ID')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {selectedOrder.status !== 'completed' && selectedOrder.status !== 'cancelled' && (
                  <button
                    onClick={() => setShowDisputeModal(true)}
                    className="px-2.5 py-1 text-[11px] font-bold text-purple-300 bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 rounded-lg transition-all"
                  >
                    Bantuan / Sengketa
                  </button>
                )}
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Content: Split on larger screen, vertical scroll on mobile */}
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              
              {/* Left Column: Order Information & Action buttons */}
              <div className="w-full md:w-1/2 p-4 overflow-y-auto space-y-4 border-b md:border-b-0 md:border-r border-[#192333] bg-[#0c1017]">
                
                {/* Status Card */}
                <div className="p-3.5 bg-[#121924] rounded-2xl border border-[#1e2839] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Status Pesanan:</span>
                    <span className="font-black text-white capitalize">
                      {selectedOrder.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {selectedOrder.status === 'pending_payment' && (
                    <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20">
                      <Clock className="w-4 h-4 shrink-0 animate-pulse" />
                      <span>Selesaikan transfer pembayaran sebelum waktu habis agar order tidak dibatalkan otomatis.</span>
                    </div>
                  )}

                  {selectedOrder.status === 'paid_pending_release' && (
                    <div className="flex items-center gap-2 text-xs text-cyan-300 bg-cyan-500/10 p-2.5 rounded-xl border border-cyan-500/20">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-cyan-400" />
                      <span>Pembeli telah menandai bayar. Penjual sedang memverifikasi dana di mutasi rekening.</span>
                    </div>
                  )}

                  {selectedOrder.status === 'completed' && (
                    <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 p-2.5 rounded-xl border border-emerald-500/20">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>Transaksi P2P SELESAI. Aset kripto telah dilepaskan ke dompet penerima.</span>
                    </div>
                  )}
                </div>

                {/* Seller Payment Details Box */}
                <div className="p-4 bg-[#121924] rounded-2xl border border-[#1e2839] space-y-3">
                  <h4 className="text-xs font-black text-slate-300 uppercase tracking-wide">
                    Rekening Pembayaran Penjual
                  </h4>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between p-2 bg-[#0c1017] rounded-xl border border-[#192231]">
                      <span className="text-slate-400">Bank / E-Wallet</span>
                      <span className="font-bold text-white">{selectedOrder.selectedPaymentMethod.name}</span>
                    </div>

                    <div className="flex items-center justify-between p-2 bg-[#0c1017] rounded-xl border border-[#192231]">
                      <span className="text-slate-400">Nomor Rekening / HP</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#00f0ff]">{selectedOrder.selectedPaymentMethod.accountNumber}</span>
                        <button
                          onClick={() => handleCopy(selectedOrder.selectedPaymentMethod.accountNumber, 'Nomor Rekening')}
                          className="p-1 hover:text-[#00f0ff]"
                        >
                          {copiedField === 'Nomor Rekening' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 bg-[#0c1017] rounded-xl border border-[#192231]">
                      <span className="text-slate-400">Atas Nama Penerima</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{selectedOrder.selectedPaymentMethod.accountHolder}</span>
                        <button
                          onClick={() => handleCopy(selectedOrder.selectedPaymentMethod.accountHolder, 'Nama Penerima')}
                          className="p-1 hover:text-[#00f0ff]"
                        >
                          {copiedField === 'Nama Penerima' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2 bg-[#0c1017] rounded-xl border border-[#192231]">
                      <span className="text-slate-400">Total Transfer</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-emerald-400 text-sm">
                          Rp {selectedOrder.fiatAmount.toLocaleString('id-ID')}
                        </span>
                        <button
                          onClick={() => handleCopy(selectedOrder.fiatAmount.toString(), 'Nominal')}
                          className="p-1 hover:text-[#00f0ff]"
                        >
                          {copiedField === 'Nominal' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Proof Image Preview if available */}
                {selectedOrder.paymentProofImageUrl && (
                  <div className="p-3 bg-[#121924] rounded-2xl border border-[#1e2839] space-y-2">
                    <span className="text-[11px] font-bold text-slate-300 block">Bukti Transfer yang Diunggah:</span>
                    <div className="w-full max-h-48 overflow-hidden rounded-xl border border-[#212c3d]">
                      <img
                        src={selectedOrder.paymentProofImageUrl}
                        alt="Bukti Transfer"
                        className="w-full h-auto object-contain"
                      />
                    </div>
                  </div>
                )}

                {/* Primary Action Buttons */}
                <div className="space-y-2 pt-2">
                  {/* If active user is Buyer */}
                  {selectedOrder.status === 'pending_payment' && (
                    <>
                      <label className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-xs rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 flex items-center justify-center gap-2 cursor-pointer">
                        {isUploadingProof ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Mengunggah Bukti...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" />
                            <span>Saya Sudah Bayar & Unggah Bukti</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleProofFileUpload}
                          disabled={isUploadingProof}
                          className="hidden"
                        />
                      </label>

                      <button
                        onClick={() => handleMarkAsPaid(undefined, 'Pembeli menandai transfer manual.')}
                        className="w-full py-2 bg-[#17202c] hover:bg-[#202c3d] text-slate-300 text-xs font-bold rounded-xl transition-all"
                      >
                        Konfirmasi Tanpa Bukti Foto
                      </button>

                      <button
                        onClick={() => setShowCancelModal(true)}
                        className="w-full py-1.5 text-rose-400 text-xs hover:underline"
                      >
                        Batalkan Pesanan
                      </button>
                    </>
                  )}

                  {/* If status is paid_pending_release */}
                  {selectedOrder.status === 'paid_pending_release' && (
                    <button
                      onClick={handleReleaseEscrow}
                      className="w-full py-3 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-black font-black text-xs rounded-xl transition-all shadow-lg shadow-cyan-500/20 active:scale-95 flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Lepaskan Kripto (Release Escrow)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Live Chat Room */}
              <div className="w-full md:w-1/2 flex flex-col bg-[#090d14] h-72 md:h-auto">
                <div className="px-4 py-2.5 bg-[#0e131d] border-b border-[#18212e] text-xs font-bold text-slate-300 flex items-center gap-2">
                  <MessageCircle className="w-3.5 h-3.5 text-[#00f0ff]" />
                  <span>Obrolan Transaksi P2P (Live Chat)</span>
                </div>

                {/* Messages Box */}
                <div className="flex-1 p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  {(selectedOrder.messages || []).map((msg) => {
                    const isMe = msg.senderAddress.toLowerCase() === (activeAddress || '').toLowerCase();
                    const isSys = msg.isSystem;

                    if (isSys) {
                      return (
                        <div key={msg.id} className="p-2.5 bg-[#121a26] border border-[#1e293b] rounded-xl text-slate-300 text-[11px] leading-relaxed">
                          <span className="font-bold text-[#00f0ff] block mb-0.5">🤖 {msg.senderName}</span>
                          <p>{msg.text}</p>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[9px] text-slate-500 mb-0.5">{msg.senderName}</span>
                        <div
                          className={`max-w-[82%] p-2.5 rounded-2xl ${
                            isMe
                              ? 'bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-white rounded-br-none'
                              : 'bg-[#151c27] border border-[#212c3d] text-slate-200 rounded-bl-none'
                          }`}
                        >
                          <p className="break-words">{msg.text}</p>
                          {msg.proofImageUrl && (
                            <img
                              src={msg.proofImageUrl}
                              alt="Lampiran"
                              className="mt-1.5 rounded-lg max-h-36 object-contain"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input */}
                <form onSubmit={handleSendMessage} className="p-2.5 bg-[#0e131d] border-t border-[#18212e] flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInputText}
                    onChange={(e) => setChatInputText(e.target.value)}
                    placeholder="Tulis pesan ke mitra P2P..."
                    className="flex-1 bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                  />
                  <button
                    type="submit"
                    className="p-2 bg-[#00f0ff] hover:bg-cyan-400 text-black rounded-xl font-bold transition-all shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* CANCEL MODAL */}
        {showCancelModal && (
          <div className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#121824] border border-[#212c3d] rounded-2xl p-4 space-y-3">
              <h4 className="text-sm font-black text-white">Yakin Ingin Membatalkan Pesanan?</h4>
              <p className="text-xs text-slate-400">
                Aset Escrow penjual akan dikembalikan secara aman. Jangan batalkan jika Anda sudah mentransfer uang ke rekening penjual.
              </p>
              <input
                type="text"
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
                placeholder="Alasan pembatalan (opsional)..."
                className="w-full bg-[#16202e] border border-[#232f42] rounded-xl p-2.5 text-xs text-white outline-none"
              />
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setShowCancelModal(false)}
                  className="flex-1 py-2 bg-[#1a2332] text-xs font-bold text-slate-300 rounded-xl"
                >
                  Kembali
                </button>
                <button
                  onClick={handleConfirmCancelOrder}
                  className="flex-1 py-2 bg-rose-500 hover:bg-rose-400 text-xs font-black text-white rounded-xl"
                >
                  Ya, Batalkan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DISPUTE MODAL */}
        {showDisputeModal && (
          <div className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#121824] border border-[#212c3d] rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-purple-400 font-black text-sm">
                <AlertTriangle className="w-4 h-4" />
                <span>Ajukan Mediasi Sengketa</span>
              </div>
              <p className="text-xs text-slate-400">
                Jelaskan masalah transaksi Anda. Admin Developer BaseRocky akan menengahi dan memeriksa mutasi rekening bank kedua belah pihak.
              </p>
              <textarea
                rows={3}
                value={disputeReasonInput}
                onChange={(e) => setDisputeReasonInput(e.target.value)}
                placeholder="Contoh: Saya sudah transfer namun penjual belum melepas kripto, atau dana belum masuk..."
                className="w-full bg-[#16202e] border border-[#232f42] rounded-xl p-2.5 text-xs text-white outline-none focus:border-purple-400"
              />
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setShowDisputeModal(false)}
                  className="flex-1 py-2 bg-[#1a2332] text-xs font-bold text-slate-300 rounded-xl"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmDispute}
                  className="flex-1 py-2 bg-purple-600 hover:bg-purple-500 text-xs font-black text-white rounded-xl"
                >
                  Kirim ke Admin
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
