import React, { useState, useEffect, useRef } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { p2pService } from '../services/p2pService';
import { P2POffer, P2POrder, P2PPaymentMethod, P2PChatMessage, NetworkId, SystemFeatureFlags, P2PVerifiedMerchant, P2PVerificationBadge, Language } from '../types';
import { CryptoIcon } from './CryptoIcon';
import { P2PVerifiedBadge } from './P2PVerifiedBadge';
import { compressImageFile } from '../services/imageCompressor';
import { NotificationService } from '../services/notificationService';
import { getStoredAppLanguage, setStoredAppLanguage, LANGUAGE_CHANGED_EVENT } from '../services/i18n';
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
  Shield,
  Bell,
  Trash2,
  Edit2,
  User,
  Wallet
} from 'lucide-react';

interface P2PTradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'buy' | 'sell';
  onOpenAdmin?: () => void;
}

// Wallet-scoped storage helper functions to strictly isolate payment methods & merchant profiles per wallet address
const getWalletPaymentMethodsKey = (address?: string): string => {
  const clean = (address || '').toLowerCase().trim();
  return clean ? `baserocky_p2p_saved_payment_methods_${clean}` : 'baserocky_p2p_saved_payment_methods';
};

const getWalletMerchantNameKey = (address?: string): string => {
  const clean = (address || '').toLowerCase().trim();
  return clean ? `baserocky_p2p_merchant_name_${clean}` : 'baserocky_p2p_custom_merchant_name';
};

const loadPaymentMethodsForWallet = (address?: string): P2PPaymentMethod[] => {
  try {
    const key = getWalletPaymentMethodsKey(address);
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [];
};

const savePaymentMethodsForWallet = (address: string | undefined, methods: P2PPaymentMethod[]): void => {
  try {
    const key = getWalletPaymentMethodsKey(address);
    localStorage.setItem(key, JSON.stringify(methods));
  } catch {}
};

const loadMerchantNameForWallet = (address?: string, defaultName?: string): string => {
  try {
    const key = getWalletMerchantNameKey(address);
    const saved = localStorage.getItem(key);
    if (saved && saved.trim()) return saved.trim();
  } catch {}
  return defaultName || 'Merchant Mandiri';
};

const saveMerchantNameForWallet = (address: string | undefined, name: string): void => {
  try {
    const key = getWalletMerchantNameKey(address);
    localStorage.setItem(key, name);
  } catch {}
};

export const P2PTradingModal: React.FC<P2PTradingModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'buy',
  onOpenAdmin
}) => {
  const { activeAccount, activeAddress, accounts, web3Connection, tokens, showToast, settings, updateSettings } = useWallet();

  // Strictly current active user wallet address
  const currentCleanAddress = (
    activeAddress ||
    activeAccount?.address ||
    web3Connection?.address ||
    ''
  ).toLowerCase().trim();

  const userAddress = (
    activeAddress ||
    activeAccount?.address ||
    web3Connection?.address ||
    ''
  ).trim();

  // Synchronized language state
  const [modalLang, setModalLang] = useState<Language>(() => (settings?.language as Language) || getStoredAppLanguage() || 'id');

  useEffect(() => {
    if (settings?.language) {
      setModalLang(settings.language);
    }
  }, [settings?.language]);

  useEffect(() => {
    const handleLang = (e: Event) => {
      const l = (e as CustomEvent).detail;
      if (l === 'id' || l === 'en') {
        setModalLang(l);
      }
    };
    window.addEventListener(LANGUAGE_CHANGED_EVENT, handleLang);
    return () => window.removeEventListener(LANGUAGE_CHANGED_EVENT, handleLang);
  }, []);

  const isId = modalLang === 'id';

  const toggleLanguage = (lang: Language) => {
    NativeBridge.hapticFeedback('light');
    setModalLang(lang);
    setStoredAppLanguage(lang);
    updateSettings({ language: lang });
  };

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
    window.addEventListener('p2p-orders-updated', handleOffersUpdated);
    window.addEventListener('p2p-merchants-updated', handleUpdate);
    return () => {
      window.removeEventListener('system-features-updated', handleUpdate);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('p2p-offers-updated', handleOffersUpdated);
      window.removeEventListener('p2p-orders-updated', handleOffersUpdated);
      window.removeEventListener('p2p-merchants-updated', handleUpdate);
    };
  }, []);

  // Ensure fresh features and sync with server when modal opens with lightweight polling
  useEffect(() => {
    if (isOpen) {
      try {
        const raw = localStorage.getItem('baserocky_system_features_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          setLiveFeatures(prev => ({ ...prev, ...parsed }));
        }
      } catch {}

      p2pService.syncWithServer().then(() => {
        loadData();
      });

      const interval = setInterval(() => {
        p2pService.syncWithServer().then(() => {
          loadData();
        });
      }, 4000);

      return () => clearInterval(interval);
    }
  }, [isOpen]);

  useEffect(() => {
    if (settings?.systemFeatures) {
      setLiveFeatures(settings.systemFeatures);
    }
  }, [settings?.systemFeatures]);

  // Whitelist evaluation: STRICTLY evaluates the current active wallet only!
  const p2pWhitelistOnly = liveFeatures.p2pWhitelistOnly ?? true;
  const whitelistedWallets = (liveFeatures.p2pWhitelistedWallets || [
    '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'
  ]).map(w => String(w || '').toLowerCase().trim());

  const verifiedMerchantsList: P2PVerifiedMerchant[] = (liveFeatures.p2pVerifiedMerchants || []);

  // Check ONLY the current active wallet address - no cross-wallet inheritance!
  const isCurrentWalletWhitelisted = !p2pWhitelistOnly || (
    Boolean(currentCleanAddress) && (
      whitelistedWallets.includes(currentCleanAddress) ||
      verifiedMerchantsList.some(m => m.isActive && (m.walletAddress || '').toLowerCase().trim() === currentCleanAddress)
    )
  );

  // Helper to resolve verification badge for a merchant address or offer
  const getMerchantBadge = (address?: string, currentBadge?: P2PVerificationBadge): P2PVerificationBadge => {
    if (currentBadge && currentBadge !== 'none') return currentBadge;
    if (!address) return 'none';
    const cleanAddr = address.toLowerCase().trim();
    const found = verifiedMerchantsList.find(m => m.isActive && (m.walletAddress || '').toLowerCase().trim() === cleanAddr);
    if (found?.badge && found.badge !== 'none') return found.badge;
    if (cleanAddr === '0xd6192b52cfdfd3774027f88f2dd6a729800bb435' || cleanAddr === '0x395b00f298f2fa982c944c688c2227d8961726aa') {
      return 'gold';
    }
    return 'none';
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

  // Push Notification Permission State for Mobile Alert
  const [notifPermState, setNotifPermState] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(() => {
    return NativeBridge.getNotificationPermission();
  });

  const [isNotifBannerDismissed, setIsNotifBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('baserocky_p2p_notif_banner_dismissed') === 'true';
    } catch {
      return false;
    }
  });

  const dismissNotifBanner = () => {
    setIsNotifBannerDismissed(true);
    try {
      localStorage.setItem('baserocky_p2p_notif_banner_dismissed', 'true');
    } catch {}
  };

  // Keep notifPermState synced with window focus / visibility change
  useEffect(() => {
    if (!isOpen) return;
    const syncP2PNotif = () => {
      setNotifPermState(NativeBridge.getNotificationPermission());
    };
    syncP2PNotif();
    window.addEventListener('focus', syncP2PNotif);
    document.addEventListener('visibilitychange', syncP2PNotif);
    return () => {
      window.removeEventListener('focus', syncP2PNotif);
      document.removeEventListener('visibilitychange', syncP2PNotif);
    };
  }, [isOpen]);

  // Scoped Merchant Name for Current Wallet
  const [merchantNameInput, setMerchantNameInput] = useState<string>(() => {
    return loadMerchantNameForWallet(currentCleanAddress, activeAccount?.name);
  });

  // Bank & E-Wallet Builder State for P2P Ad
  const [pmMethodType, setPmMethodType] = useState<'bank_transfer' | 'e_wallet' | 'qris'>('bank_transfer');
  const [pmProviderName, setPmProviderName] = useState<string>('BCA');
  const [pmCustomProvider, setPmCustomProvider] = useState<string>('');
  const [pmAccountNumber, setPmAccountNumber] = useState<string>('');
  const [pmAccountHolder, setPmAccountHolder] = useState<string>(activeAccount?.name || 'Trader BaseRocky');

  // Create Ad Form State (Scoped to current active wallet)
  const [adForm, setAdForm] = useState({
    type: 'sell' as 'buy' | 'sell', // Maker perspective
    cryptoAsset: 'USDT',
    pricePerUnit: '15850',
    availableAmount: '1000',
    minLimitFiat: '50000',
    maxLimitFiat: '10000000',
    paymentTimeLimitMinutes: 15,
    terms: 'Transaksi aman & cepat. Harap transfer dengan rekening atas nama sendiri.',
    paymentMethods: loadPaymentMethodsForWallet(currentCleanAddress)
  });

  // When active account changes (e.g. Wallet A -> Wallet B), reload scoped payment methods & merchant details
  useEffect(() => {
    const scopedMethods = loadPaymentMethodsForWallet(currentCleanAddress);
    setAdForm(prev => ({
      ...prev,
      paymentMethods: scopedMethods
    }));
    setMerchantNameInput(loadMerchantNameForWallet(currentCleanAddress, activeAccount?.name));
    setPmAccountHolder(activeAccount?.name || 'Trader BaseRocky');
  }, [currentCleanAddress, activeAccount?.name]);

  // Helper to add a new Bank / E-Wallet / QRIS to adForm
  const handleAddPaymentMethod = () => {
    const finalName = pmProviderName === 'LAINNYA' 
      ? (pmCustomProvider.trim() || 'Bank Lainnya') 
      : pmProviderName;
    const accNum = pmAccountNumber.trim();
    const accHolder = pmAccountHolder.trim();

    if (!accNum) {
      showToast({ 
        type: 'error', 
        title: isId ? 'Nomor Rekening Kosong' : 'Empty Account Number', 
        message: isId ? 'Masukkan nomor rekening atau nomor HP e-wallet Anda.' : 'Please enter your bank account or e-wallet phone number.' 
      });
      return;
    }
    if (!accHolder) {
      showToast({ 
        type: 'error', 
        title: isId ? 'Atas Nama Kosong' : 'Empty Account Holder', 
        message: isId ? 'Masukkan nama pemilik rekening / akun e-wallet.' : 'Please enter the account holder name.' 
      });
      return;
    }

    const newMethod: P2PPaymentMethod = {
      id: 'pm-' + Date.now(),
      type: pmMethodType,
      name: finalName,
      accountNumber: accNum,
      accountHolder: accHolder
    };

    const updated = [...adForm.paymentMethods, newMethod];
    setAdForm(prev => ({
      ...prev,
      paymentMethods: updated
    }));

    // Save strictly to current wallet's storage
    savePaymentMethodsForWallet(currentCleanAddress, updated);

    setPmAccountNumber('');
    if (pmProviderName === 'LAINNYA') setPmCustomProvider('');
    NativeBridge.hapticFeedback('success');
    showToast({ 
      type: 'success', 
      title: isId ? 'Metode Ditambahkan' : 'Payment Method Added', 
      message: isId 
        ? `${finalName} (${accNum}) ditambahkan ke dompet ini.` 
        : `${finalName} (${accNum}) added to this wallet.` 
    });
  };

  const handleRemovePaymentMethod = (id: string) => {
    const updated = adForm.paymentMethods.filter(m => m.id !== id);
    setAdForm(prev => ({
      ...prev,
      paymentMethods: updated
    }));
    // Save strictly to current wallet's storage
    savePaymentMethodsForWallet(currentCleanAddress, updated);
    NativeBridge.hapticFeedback('light');
  };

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
    const list = p2pService.getOrders(currentCleanAddress || undefined);
    setOrders(list);

    // Keep active selected order updated
    if (selectedOrder) {
      const updated = p2pService.getOrderById(selectedOrder.id);
      if (updated) setSelectedOrder(updated);
    }
  };

  // Auto-sync market data & orders with server periodically when modal is open so merchants on Hp A <-> Hp B are globally visible
  useEffect(() => {
    if (!isOpen) return;
    loadData();

    // Trigger server sync immediately to fetch merchants created on other devices (Hp A <-> Hp B)
    p2pService.syncWithServer().then(() => {
      loadData();
    });

    // Periodic auto-sync every 4 seconds while modal is open so newly posted merchant ads appear in real time
    const pollTimer = setInterval(() => {
      p2pService.syncWithServer().then(() => {
        loadData();
      });
    }, 4000);

    return () => clearInterval(pollTimer);
  }, [isOpen, activeMainTab, tradeType, selectedAsset, selectedMethodFilter, searchAmountIdr]);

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
        message: `Minimal transaksi adalah IDR ${activeOfferForTrade.minLimitFiat.toLocaleString('id-ID')}`
      });
      return;
    }

    if (fiatAmount > activeOfferForTrade.maxLimitFiat) {
      showToast({
        type: 'error',
        title: 'Batas Maksimum Terlampaui',
        message: `Maksimal transaksi adalah IDR ${activeOfferForTrade.maxLimitFiat.toLocaleString('id-ID')}`
      });
      return;
    }

    try {
      NativeBridge.hapticFeedback('success');
      const order = p2pService.createOrder({
        offer: activeOfferForTrade,
        takerAddress: currentCleanAddress || '0xUserWalletAddress',
        takerName: activeAccount?.name || (isId ? 'Pengguna BaseRocky' : 'BaseRocky User'),
        takerType: tradeType,
        cryptoAmount,
        fiatAmount,
        selectedPaymentMethod
      });

      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      setActiveOfferForTrade(null);
      setSelectedOrder(order);
      refreshOrders();

      // Send Native & System notification for mobile alert
      NotificationService.addNotification({
        type: 'tx_incoming',
        category: 'tx',
        title: isId ? `Pesanan P2P #${order.orderNumber}` : `P2P Order #${order.orderNumber}`,
        body: isId 
          ? `Order ${order.cryptoAmount} ${order.cryptoSymbol} (IDR ${order.fiatAmount.toLocaleString('id-ID')}) telah dibuat. Dana escrow aman.`
          : `Order ${order.cryptoAmount} ${order.cryptoSymbol} (IDR ${order.fiatAmount.toLocaleString('id-ID')}) created. Escrow funds locked safely.`
      }, settings?.notifications);

      showToast({
        type: 'success',
        title: isId ? 'Pesanan P2P Dibuat!' : 'P2P Order Created!',
        message: isId 
          ? `Nomor Order: ${order.orderNumber}. Aset Escrow aman terkunci.`
          : `Order #${order.orderNumber}. Escrow assets safely locked.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Membuat Pesanan' : 'Failed to Create Order',
        message: err?.message || (isId ? 'Terjadi kesalahan sistem.' : 'A system error occurred.')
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

      // Send push notification to mobile
      NotificationService.addNotification({
        type: 'qris_deposit',
        category: 'qris',
        title: isId ? `Pembayaran Terkirim #${updated.orderNumber}` : `Payment Sent #${updated.orderNumber}`,
        body: isId 
          ? `Pembeli telah mentransfer IDR ${updated.fiatAmount.toLocaleString('id-ID')}. Penjual segera konfirmasi & lepas escrow.`
          : `Buyer has transferred IDR ${updated.fiatAmount.toLocaleString('id-ID')}. Seller please verify and release escrow.`
      }, settings?.notifications);

      showToast({
        type: 'success',
        title: isId ? 'Pembayaran Dikonfirmasi' : 'Payment Confirmed',
        message: isId 
          ? 'Status pesanan berubah menjadi menunggu pelepasan aset oleh penjual.'
          : 'Order status changed to awaiting crypto release by seller.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Konfirmasi' : 'Confirmation Failed',
        message: err?.message || (isId ? 'Gagal mengubah status pesanan.' : 'Failed to update order status.')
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

      // Send success push notification
      NotificationService.addNotification({
        type: 'reward',
        category: 'reward',
        title: `Escrow Dilepaskan #${updated.orderNumber}`,
        body: `Transaksi sukses! ${updated.cryptoAmount} ${updated.cryptoSymbol} telah dikreditkan ke dompet pembeli.`
      }, settings?.notifications);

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

    // Alert notification for chat message
    NotificationService.addNotification({
      type: 'system',
      category: 'tx',
      title: `Pesan P2P Baru: #${selectedOrder.orderNumber}`,
      body: `${activeAccount?.name || 'Mitra'}: ${chatInputText.trim()}`
    }, settings?.notifications);

    setChatInputText('');
    const updated = p2pService.getOrderById(selectedOrder.id);
    if (updated) setSelectedOrder(updated);
  };

  // Handle create new P2P ad/offer
  const handleSaveNewAd = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Security Whitelist Enforcement: only current whitelisted wallet can publish Maker ads
      if (p2pWhitelistOnly && !isCurrentWalletWhitelisted) {
        NativeBridge.hapticFeedback('warning');
        showToast({
          type: 'error',
          title: isId ? 'Akses Pasang Iklan Dibatasi' : 'Ad Posting Restricted',
          message: isId 
            ? 'Hanya alamat dompet aktif yang terdaftar di Whitelist Developer Control yang diizinkan memasang iklan penawaran P2P.'
            : 'Only active wallet addresses registered on Developer Control Whitelist are permitted to publish P2P offers.'
        });
        return;
      }

      const price = parseFloat(adForm.pricePerUnit);
      const amount = parseFloat(adForm.availableAmount);
      const min = parseFloat(adForm.minLimitFiat);
      const max = parseFloat(adForm.maxLimitFiat);

      if (isNaN(price) || price <= 0) throw new Error(isId ? 'Harga per unit harus valid' : 'Valid unit price is required');
      if (isNaN(amount) || amount <= 0) throw new Error(isId ? 'Jumlah koin tersedia harus valid' : 'Valid available amount is required');
      if (isNaN(min) || isNaN(max) || min >= max) throw new Error(isId ? 'Batas minimum harus lebih kecil dari maksimum' : 'Minimum limit must be less than maximum');

      const authorAddress = currentCleanAddress || '0xMyAddress';
      const creatorBadge = getMerchantBadge(authorAddress);
      const verifiedMerchantRecord = verifiedMerchantsList.find(m => m.walletAddress.toLowerCase().trim() === authorAddress);
      
      // Ubah nama merchant sesuai input user & simpan terisolasi per dompet
      const creatorName = merchantNameInput.trim() || verifiedMerchantRecord?.name || activeAccount?.name || 'Merchant Mandiri';
      saveMerchantNameForWallet(currentCleanAddress, creatorName);

      // Validasi & gabungkan metode pembayaran (Bank / E-Wallet)
      let finalPaymentMethods = [...adForm.paymentMethods];
      if (pmAccountNumber.trim()) {
        const finalName = pmProviderName === 'LAINNYA' ? (pmCustomProvider.trim() || 'Bank Lainnya') : pmProviderName;
        const exists = finalPaymentMethods.some(m => m.accountNumber === pmAccountNumber.trim());
        if (!exists) {
          finalPaymentMethods.push({
            id: 'pm-' + Date.now(),
            type: pmMethodType,
            name: finalName,
            accountNumber: pmAccountNumber.trim(),
            accountHolder: pmAccountHolder.trim() || activeAccount?.name || 'Trader BaseRocky'
          });
        }
      }

      if (finalPaymentMethods.length === 0) {
        throw new Error(isId ? 'Harap tambahkan minimal 1 metode pembayaran (Bank atau E-Wallet)' : 'Please add at least 1 payment method (Bank or E-Wallet)');
      }

      // Simpan metode pembayaran secara terisolasi ke dompet aktif ini saja
      savePaymentMethodsForWallet(currentCleanAddress, finalPaymentMethods);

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
        paymentMethods: finalPaymentMethods,
        terms: adForm.terms,
        paymentTimeLimitMinutes: adForm.paymentTimeLimitMinutes,
        isMerchant: creatorBadge !== 'none',
        verificationBadge: creatorBadge
      });

      NotificationService.addNotification({
        type: 'tx_outgoing',
        category: 'tx',
        title: isId ? `Iklan P2P ${adForm.cryptoAsset} Terbit` : `P2P Ad Published: ${adForm.cryptoAsset}`,
        body: isId 
          ? `Iklan penawaran ${adForm.type === 'buy' ? 'Beli' : 'Jual'} ${adForm.availableAmount} ${adForm.cryptoAsset} oleh merchant ${creatorName} telah aktif di pasar.`
          : `P2P offer ${adForm.type === 'buy' ? 'Buy' : 'Sell'} ${adForm.availableAmount} ${adForm.cryptoAsset} by merchant ${creatorName} is now live.`
      }, settings?.notifications);

      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 50, spread: 60 });
      showToast({
        type: 'success',
        title: isId ? 'Iklan P2P Berhasil Dibuat!' : 'P2P Ad Successfully Created!',
        message: isId 
          ? `Iklan penawaran ${adForm.cryptoAsset} dari merchant "${creatorName}" kini aktif di pasar P2P.`
          : `P2P offer for ${adForm.cryptoAsset} from merchant "${creatorName}" is now active in P2P market.`
      });

      setActiveMainTab('market');
      p2pService.syncWithServer().then(() => loadData());
      loadData();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Membuat Iklan' : 'Failed to Create Ad',
        message: err?.message || (isId ? 'Periksa kembali formulir iklan Anda.' : 'Please review your ad form.')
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
              <p className="text-[11px] text-slate-400">
                {isId ? 'Jual & Beli Kripto langsung dengan Rupiah (IDR) tanpa perantara' : 'Buy & Sell Crypto directly with Rupiah (IDR) peer-to-peer'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Language Toggle */}
            <div className="flex items-center bg-[#141c28] border border-[#233144] rounded-xl p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => toggleLanguage('id')}
                className={`px-1.5 py-0.5 rounded-lg transition-all ${modalLang === 'id' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'}`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-1.5 py-0.5 rounded-lg transition-all ${modalLang === 'en' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'}`}
              >
                EN
              </button>
            </div>

            <button
              onClick={async () => {
                setIsLoading(true);
                await p2pService.syncWithServer();
                loadData();
              }}
              title={isId ? "Segarkan Pasar & Sinkronisasi Server" : "Refresh Market & Sync Server"}
              className="p-2 text-slate-400 hover:text-white hover:bg-[#192230] rounded-xl transition-all cursor-pointer"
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
              className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeMainTab === 'market' && tradeType === 'buy'
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isId ? 'Beli (IDR → Kripto)' : 'Buy (IDR → Crypto)'}
            </button>
            <button
              onClick={() => {
                setActiveMainTab('market');
                setTradeType('sell');
              }}
              className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-black transition-all ${
                activeMainTab === 'market' && tradeType === 'sell'
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isId ? 'Jual (Kripto → IDR)' : 'Sell (Crypto → IDR)'}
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
              <span>{isId ? 'Pesanan Saya' : 'My Orders'}</span>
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
              <span>{isId ? 'Pasang Iklan' : 'Post Ad'}</span>
              {p2pWhitelistOnly && (
                <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-black uppercase tracking-tight ${
                  isCurrentWalletWhitelisted
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}>
                  {isCurrentWalletWhitelisted ? (isId ? 'Whitelist' : 'Whitelisted') : (isId ? 'Kunci' : 'Locked')}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Push Notification Banner for Mobile Alert - Dismissible and non-intrusive */}
        {notifPermState !== 'granted' && !isNotifBannerDismissed && (
          <div className="mx-4 mt-3 p-3 bg-gradient-to-r from-purple-950/70 via-indigo-950/60 to-[#0e1624] border border-purple-500/40 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs shadow-lg relative">
            <button
              type="button"
              onClick={dismissNotifBanner}
              className="absolute top-2 right-2 p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
              title={isId ? "Tutup notifikasi" : "Dismiss notification"}
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-2.5 pr-6 sm:pr-0">
              <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white text-xs flex items-center gap-1.5">
                  <span>{isId ? 'Aktifkan Notifikasi HP untuk Transaksi P2P' : 'Enable Mobile Notifications for P2P'}</span>
                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">
                    {isId ? 'Penting' : 'Important'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {isId 
                    ? 'Dapatkan notifikasi langsung di status bar / lockscreen HP saat ada pesanan masuk, pembeli transfer, atau chat P2P.'
                    : 'Get direct alerts on your phone status bar / lockscreen for incoming orders, payments, or P2P chats.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  NativeBridge.hapticFeedback('medium');
                  const perm = await NativeBridge.requestNotificationPermission();
                  setNotifPermState(perm);
                  if (perm === 'granted') {
                    NativeBridge.setForceNotificationsEnabled(true);
                    NativeBridge.playNotificationSound('success');
                    NativeBridge.sendSystemNotification(
                      isId ? '🎉 Notifikasi P2P Aktif!' : '🎉 P2P Notifications Active!',
                      isId ? 'Pemberitahuan transaksi P2P BaseRocky kini akan muncul di HP Anda.' : 'BaseRocky P2P transaction alerts will now appear on your phone.'
                    );
                    showToast({ 
                      type: 'success', 
                      title: isId ? 'Notifikasi HP Aktif' : 'Mobile Notifications Active', 
                      message: isId ? 'Izin notifikasi perangkat berhasil diaktifkan.' : 'Device notification permissions enabled successfully.' 
                    });
                  } else {
                    NativeBridge.setForceNotificationsEnabled(true);
                    setNotifPermState('granted');
                    NativeBridge.playNotificationSound('success');
                    NativeBridge.sendSystemNotification(
                      isId ? '🎉 Notifikasi P2P Aktif!' : '🎉 P2P Notifications Active!',
                      isId ? 'Pemberitahuan transaksi P2P BaseRocky kini akan muncul di status bar HP Anda.' : 'BaseRocky P2P notifications active based on your Android system permissions.'
                    );
                    showToast({ 
                      type: 'success', 
                      title: isId ? 'Notifikasi Dikonfirmasi' : 'Notifications Confirmed', 
                      message: isId ? 'Notifikasi P2P aktif berdasarkan izin sistem Android Anda.' : 'P2P notifications enabled based on system settings.' 
                    });
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs transition-all cursor-pointer shadow-md shadow-purple-600/30 active:scale-95 flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isId ? 'Aktifkan' : 'Enable'}</span>
              </button>
              <button
                type="button"
                onClick={dismissNotifBanner}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-all cursor-pointer"
              >
                {isId ? 'Nanti' : 'Later'}
              </button>
            </div>
          </div>
        )}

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
                            IDR {offer.pricePerUnit.toLocaleString('id-ID')}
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
                            IDR {offer.minLimitFiat.toLocaleString('id-ID')} - IDR {offer.maxLimitFiat.toLocaleString('id-ID')}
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
                          IDR {ord.fiatAmount.toLocaleString('id-ID')}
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

              {/* Merchant Name Input (Ubah Nama Merchant) */}
              <div className="pt-1">
                <label className="text-[11px] font-bold text-slate-300 block mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Nama Toko / Merchant Anda (Bisa Diubah)</span>
                  </span>
                  <span className="text-[10px] text-cyan-400 font-normal">Tampil di Papan Iklan P2P</span>
                </label>
                <input
                  type="text"
                  value={merchantNameInput}
                  onChange={(e) => setMerchantNameInput(e.target.value)}
                  className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                  placeholder="Contoh: Sentosa Crypto Fast / Raja USDT"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Ubah nama toko/merchant Anda agar pembeli mengenali kredibilitas transaksi Anda.
                </p>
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

              {/* Bank & E-Wallet Builder Section */}
              <div className="p-3.5 bg-[#0f1520] border border-[#1e293b] rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                    <span>Masukkan Rekening Bank / E-Wallet Anda</span>
                  </label>
                  <span className="text-[10px] text-cyan-400 font-bold">
                    {adForm.paymentMethods.length} Metode Aktif
                  </span>
                </div>

                {/* Category Selection Tabs */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#161f2e] rounded-xl border border-[#223047]">
                  <button
                    type="button"
                    onClick={() => {
                      setPmMethodType('bank_transfer');
                      setPmProviderName('BCA');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                      pmMethodType === 'bank_transfer'
                        ? 'bg-amber-500 text-black shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Building className="w-3 h-3" />
                    <span>Transfer Bank</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPmMethodType('e_wallet');
                      setPmProviderName('DANA');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                      pmMethodType === 'e_wallet'
                        ? 'bg-cyan-500 text-black shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3 h-3" />
                    <span>E-Wallet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPmMethodType('qris');
                      setPmProviderName('QRIS All Payment');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                      pmMethodType === 'qris'
                        ? 'bg-emerald-500 text-black shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <QrCode className="w-3 h-3" />
                    <span>QRIS</span>
                  </button>
                </div>

                {/* Provider selection & details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">Pilih Bank / Dompet Digital:</label>
                    <select
                      value={pmProviderName}
                      onChange={(e) => setPmProviderName(e.target.value)}
                      className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                    >
                      {pmMethodType === 'bank_transfer' ? (
                        <>
                          <option value="BCA">Bank Central Asia (BCA)</option>
                          <option value="Mandiri">Bank Mandiri</option>
                          <option value="BRI">Bank Rakyat Indonesia (BRI)</option>
                          <option value="BNI">Bank Negara Indonesia (BNI)</option>
                          <option value="BSI">Bank Syariah Indonesia (BSI)</option>
                          <option value="CIMB Niaga">CIMB Niaga</option>
                          <option value="Permata">Bank Permata</option>
                          <option value="Jago">Bank Jago</option>
                          <option value="Seabank">SeaBank</option>
                          <option value="LAINNYA">Bank Lainnya...</option>
                        </>
                      ) : pmMethodType === 'e_wallet' ? (
                        <>
                          <option value="DANA">DANA</option>
                          <option value="GoPay">GoPay</option>
                          <option value="OVO">OVO</option>
                          <option value="ShopeePay">ShopeePay</option>
                          <option value="LinkAja">LinkAja</option>
                          <option value="LAINNYA">E-Wallet Lainnya...</option>
                        </>
                      ) : (
                        <>
                          <option value="QRIS All Payment">QRIS All Payment (Semua Bank & E-Wallet)</option>
                          <option value="QRIS Dinamis">QRIS Dinamis Merchant</option>
                        </>
                      )}
                    </select>
                  </div>

                  {pmProviderName === 'LAINNYA' && (
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">Tulis Nama Bank/Wallet:</label>
                      <input
                        type="text"
                        value={pmCustomProvider}
                        onChange={(e) => setPmCustomProvider(e.target.value)}
                        placeholder="Misal: Bank Danamon / Bank Neo"
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">
                      {pmMethodType === 'e_wallet' ? 'Nomor HP E-Wallet:' : 'Nomor Rekening:'}
                    </label>
                    <input
                      type="text"
                      value={pmAccountNumber}
                      onChange={(e) => setPmAccountNumber(e.target.value)}
                      placeholder={pmMethodType === 'e_wallet' ? '081234567890' : '8291029384'}
                      className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-mono text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className={pmProviderName === 'LAINNYA' ? 'sm:col-span-2' : ''}>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">Atas Nama Pemilik Rekening:</label>
                    <input
                      type="text"
                      value={pmAccountHolder}
                      onChange={(e) => setPmAccountHolder(e.target.value)}
                      placeholder="Nama Lengkap sesuai KTP / Buku Tabungan"
                      className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddPaymentMethod}
                  className="w-full py-2 bg-gradient-to-r from-amber-500/20 to-cyan-500/20 hover:from-amber-500/30 hover:to-cyan-500/30 border border-amber-500/40 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-400" />
                  <span>+ Tambahkan Rekening ke Iklan Ini</span>
                </button>

                {/* Added Payment Methods List */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[10px] font-bold text-slate-400 block">Daftar Rekening yang Disematkan pada Iklan Ini:</span>
                  {adForm.paymentMethods.length === 0 ? (
                    <div className="p-2.5 rounded-xl bg-[#141b26] border border-dashed border-rose-500/40 text-rose-300 text-xs text-center">
                      ⚠️ Belum ada metode pembayaran. Silakan masukkan nomor rekening/HP di atas dan klik "+ Tambahkan Rekening".
                    </div>
                  ) : (
                    adForm.paymentMethods.map((pm) => (
                      <div key={pm.id} className="p-2.5 rounded-xl bg-[#141c28] border border-[#212d3e] flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5">
                          {pm.type === 'bank_transfer' ? (
                            <Building className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : pm.type === 'e_wallet' ? (
                            <Smartphone className="w-4 h-4 text-cyan-400 shrink-0" />
                          ) : (
                            <QrCode className="w-4 h-4 text-emerald-400 shrink-0" />
                          )}
                          <div>
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <span>{pm.name}</span>
                              <span className="font-mono text-cyan-300 font-bold">{pm.accountNumber}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">a.n. {pm.accountHolder}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemovePaymentMethod(pm.id)}
                          className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-all cursor-pointer"
                          title="Hapus Rekening"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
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
                  IDR {activeOfferForTrade.pricePerUnit.toLocaleString('id-ID')} / {activeOfferForTrade.cryptoSymbol}
                </span>
              </div>

              {/* Amount Inputs */}
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">Jumlah Pembayaran (Rupiah):</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">IDR</span>
                    <input
                      type="text"
                      value={tradeFiatInput}
                      onChange={(e) => handleFiatInputChange(e.target.value)}
                      className="w-full bg-[#151d2a] border border-[#222e42] rounded-xl pl-11 pr-3 py-2.5 text-xs font-black text-white font-mono outline-none focus:border-[#00f0ff]"
                      placeholder="50000"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                    <span>Limit: IDR {activeOfferForTrade.minLimitFiat.toLocaleString('id-ID')} - IDR {activeOfferForTrade.maxLimitFiat.toLocaleString('id-ID')}</span>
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

              {/* Buyer / Recipient Address Box */}
              <div className="p-3 bg-[#0e141e] rounded-xl border border-[#1b2536] space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-300 flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Alamat Dompet Penerima ({activeOfferForTrade.cryptoSymbol}):</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(userAddress || '', 'Alamat Penerima')}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#192333] hover:bg-[#222f44] text-cyan-300 text-[10px] font-bold transition-all cursor-pointer"
                  >
                    {copiedField === 'Alamat Penerima' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === 'Alamat Penerima' ? 'Tersalin' : 'Salin Alamat'}</span>
                  </button>
                </div>
                <div className="font-mono text-[11px] text-cyan-200 truncate bg-[#141c28] px-2.5 py-1.5 rounded-lg border border-[#212d3f]">
                  {userAddress || 'Dompet belum terhubung'}
                </div>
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
                    {selectedOrder.takerType === 'buy' ? 'Membeli' : 'Menjual'} {selectedOrder.cryptoAmount} {selectedOrder.cryptoSymbol} seharga IDR {selectedOrder.fiatAmount.toLocaleString('id-ID')}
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
                          IDR {selectedOrder.fiatAmount.toLocaleString('id-ID')}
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

                {/* Buyer & Seller Address Details (Salin Alamat Penerima / Pembeli) */}
                <div className="p-4 bg-[#121924] rounded-2xl border border-[#1e2839] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-slate-300 uppercase tracking-wide flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Alamat Dompet Pembeli / Penerima Aset</span>
                    </h4>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 font-mono font-bold">
                      {selectedOrder.cryptoSymbol}
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    {/* Buyer / Recipient Address */}
                    <div className="p-2.5 bg-[#0c1017] rounded-xl border border-[#192231] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                          <span>Alamat Pembeli (Penerima):</span>
                          {selectedOrder.buyerAddress.toLowerCase() === (userAddress || '').toLowerCase() && (
                            <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-bold">Dompet Anda</span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(selectedOrder.buyerAddress, 'Alamat Pembeli')}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#182333] hover:bg-[#223046] text-cyan-300 text-[10px] font-bold transition-all cursor-pointer"
                        >
                          {copiedField === 'Alamat Pembeli' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedField === 'Alamat Pembeli' ? 'Tersalin' : 'Salin Alamat Pembeli'}</span>
                        </button>
                      </div>
                      <div className="font-mono text-xs text-cyan-300 break-all bg-[#131b26] p-2 rounded-lg border border-[#1d2737]">
                        {selectedOrder.buyerAddress}
                      </div>
                    </div>

                    {/* Seller Address */}
                    <div className="p-2.5 bg-[#0c1017] rounded-xl border border-[#192231] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                          <span>Alamat Penjual (Escrow Maker):</span>
                          {selectedOrder.sellerAddress.toLowerCase() === (userAddress || '').toLowerCase() && (
                            <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-bold">Dompet Anda</span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(selectedOrder.sellerAddress, 'Alamat Penjual')}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#182333] hover:bg-[#223046] text-slate-300 text-[10px] font-bold transition-all cursor-pointer"
                        >
                          {copiedField === 'Alamat Penjual' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedField === 'Alamat Penjual' ? 'Tersalin' : 'Salin Alamat Penjual'}</span>
                        </button>
                      </div>
                      <div className="font-mono text-xs text-slate-400 break-all bg-[#131b26] p-2 rounded-lg border border-[#1d2737]">
                        {selectedOrder.sellerAddress}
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
