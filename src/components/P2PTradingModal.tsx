import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useWallet } from '../context/WalletContext';
import { NativeBridge } from '../services/nativeBridge';
import { p2pService } from '../services/p2pService';
import {
  P2POffer,
  P2POrder,
  P2PPaymentMethod,
  RekberCategory,
  RekberSettlementOption,
  RekberEscrowConfig,
  DEFAULT_REKBER_ESCROW_CONFIG,
  SystemFeatureFlags,
  P2PVerifiedMerchant,
  P2PVerificationBadge,
  Language,
  NetworkId
} from '../types';
import { P2PVerifiedBadge } from './P2PVerifiedBadge';
import { compressImageFile } from '../services/imageCompressor';
import { NotificationService } from '../services/notificationService';
import { getStoredAppLanguage, setStoredAppLanguage, LANGUAGE_CHANGED_EVENT } from '../services/i18n';
import { getActiveRekberDiscountPercent } from '../services/aiGuardianService';
import {
  connectBackendServerUrl,
  getConfiguredBackendUrl,
  isNativeLocalhostOrigin
} from '../services/adminAuthService';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';
import {
  X,
  CheckCircle2,
  Clock,
  ShieldCheck,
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
  ChevronRight,
  Sparkles,
  Lock,
  Search,
  AlertTriangle,
  ArrowLeft,
  ShieldAlert,
  Shield,
  Bell,
  Trash2,
  User,
  Wallet,
  Store,
  KeyRound,
  PackageCheck,
  Briefcase,
  Gamepad2,
  Ticket,
  Coins,
  Handshake,
  Image as ImageIcon,
  Eye,
  Scale,
  XCircle,
  ShoppingCart,
  Rocket,
  Wrench,
  Package,
  Globe
} from 'lucide-react';

interface P2PTradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'buy' | 'sell';
  onOpenAdmin?: () => void;
}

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

const loadMerchantNameForWallet = (address?: string, defaultName?: string, fallbackName = 'Toko Mandiri'): string => {
  try {
    const key = getWalletMerchantNameKey(address);
    const saved = localStorage.getItem(key);
    if (saved && saved.trim()) return saved.trim();
  } catch {}
  return defaultName || fallbackName;
};

const saveMerchantNameForWallet = (address: string | undefined, name: string): void => {
  try {
    const key = getWalletMerchantNameKey(address);
    localStorage.setItem(key, name);
  } catch {}
};

const stripLeadingEmojis = (raw: string): string =>
  raw
    .replace(/^[\s\uFE0F\u200D🛡️🤝🔒📦✅⚠️⚖️📎❌⏳🚀💼🛒🎮🛠️🎫📦🪙]+/gu, '')
    .trim();

const localizeSystemSender = (name: string, isId: boolean): string => {
  if (isId) return name;
  const n = (name || '').toLowerCase();
  if (n.includes('brankas escrow')) return 'BaseRocky Escrow Vault';
  if (n.includes('mediasi')) return 'Dispute Mediation System';
  if (n.includes('admin rekber')) return 'BaseRocky Escrow Admin';
  if (n.includes('sistem rekber')) return 'BaseRocky Escrow System';
  if (n.includes('sistem escrow')) return 'Escrow System';
  return name;
};

const localizeSystemText = (raw: string, isId: boolean): string => {
  const clean = stripLeadingEmojis(raw || '');
  if (isId) return clean;
  if (clean.startsWith('Room Rekber Khusus "')) {
    return clean
      .replace(/^Room Rekber Khusus "/, 'Direct Escrow Room "')
      .replace(/" dibuat! Kode Undangan Room:/, '" created! Room Invite Code:')
      .replace(/Bagikan kode ini ke Pembeli Anda agar mereka bisa masuk & melihat transaksi secara global dari HP mana pun\.?/, 'Share this code with your Buyer so they can join and track the transaction globally from any device.')
      .replace(/Bagikan kode ini ke Penjual Anda agar mereka bisa masuk & melihat transaksi secara global dari HP mana pun\.?/, 'Share this code with your Seller so they can join and track the transaction globally from any device.');
  }
  if (clean.includes('telah bergabung ke Room Rekber menggunakan kode')) {
    return clean.replace('telah bergabung ke Room Rekber menggunakan kode', 'joined the Escrow Room using code');
  }
  if (clean.startsWith('DANA TERKUNCI AMAN DI REKBER!')) {
    return clean
      .replace('DANA TERKUNCI AMAN DI REKBER! Pembeli telah mengunci', 'FUNDS SECURELY LOCKED IN ESCROW! Buyer has locked')
      .replace('ke brankas Escrow. Penjual silakan kirim akun / kerjakan jasa sekarang.', 'into the Escrow Vault. Seller may now deliver the account / service.');
  }
  if (clean.startsWith('PENJUAL TELAH MENGIRIM PESANAN!')) {
    return 'SELLER HAS DELIVERED THE ORDER! Buyer, please inspect the account details / deliverables in the Delivery panel. Once verified, click "Confirm & Release Funds" to release Escrow to Seller.';
  }
  if (clean.startsWith('REKBER SELESAI!')) {
    return clean
      .replace('REKBER SELESAI! Pembeli telah mengonfirmasi pesanan sesuai. Dana Escrow telah resmi DICAIRKAN ke Penjual', 'ESCROW COMPLETED! Buyer confirmed delivery. Escrow funds have been RELEASED to Seller');
  }
  if (clean.startsWith('Escrow DILEPASKAN!')) {
    return clean
      .replace('Escrow DILEPASKAN! Aset kripto', 'ESCROW RELEASED! Crypto assets')
      .replace('telah berhasil ditransfer ke pembeli.', 'have been transferred to the buyer.');
  }
  if (clean.startsWith('SENGKETA DIAJUKAN:')) {
    return clean
      .replace('SENGKETA DIAJUKAN:', 'DISPUTE OPENED:')
      .replace('Dana/aset Escrow DIBEKUKAN sementara. Admin Mediasi BaseRocky akan meninjau bukti transaksi dan data pengiriman.', 'Escrow funds are temporarily FROZEN. BaseRocky Mediation Admin will review payment proofs and delivery logs.');
  }
  if (clean.startsWith('KEPUTUSAN ADMIN:')) {
    return clean
      .replace('KEPUTUSAN ADMIN: Dana/Aset Escrow resmi DILEPASKAN ke pihak penerima yang sah', 'ADMIN DECISION: Escrow funds/assets RELEASED to recipient')
      .replace('KEPUTUSAN ADMIN: Pesanan dibatalkan dan Dana Escrow DIKEMBALIKAN (Refund) ke Pembeli / Pemilik awal.', 'ADMIN DECISION: Order cancelled and Escrow funds REFUNDED to Buyer.')
      .replace('Catatan:', 'Notes:');
  }
  if (clean.startsWith('Pesanan dibatalkan (')) {
    return clean
      .replace('Pesanan dibatalkan (', 'Order cancelled (')
      .replace('). Dana Escrow dikembalikan secara aman.', '). Escrow funds safely refunded.');
  }
  if (clean.startsWith('Room Rekber ')) {
    return clean
      .replace('Room Rekber ', 'Escrow Room ')
      .replace(' aktif. Kode Undangan:', ' is active. Invite Code:')
      .replace('Silakan Pembeli klik "Kunci Saldo Dompet ke Escrow" agar Penjual bisa memproses penyerahan akun/jasa dengan aman.', 'Buyer, please click "Lock Wallet Balance to Escrow" so the Seller can proceed safely.')
      .replace('lalu unggah bukti bayar agar Penjual menyerahkan pesanan di room ini.', 'and upload payment proof so Seller can deliver in this room.');
  }
  return clean;
};

const CATEGORY_META: Record<
  RekberCategory,
  { idLabel: string; enLabel: string; badgeClass: string; icon: React.ReactNode }
> = {
  account: {
    idLabel: 'Akun & Game',
    enLabel: 'Accounts & Gaming',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    icon: <Gamepad2 className="w-3 h-3" />
  },
  service: {
    idLabel: 'Jasa & Keahlian',
    enLabel: 'Services & Freelance',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    icon: <Wrench className="w-3 h-3" />
  },
  digital_goods: {
    idLabel: 'Produk Digital',
    enLabel: 'Digital Goods',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    icon: <Ticket className="w-3 h-3" />
  },
  physical_goods: {
    idLabel: 'Barang & Toko',
    enLabel: 'Physical Goods',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',
    icon: <Package className="w-3 h-3" />
  },
  crypto: {
    idLabel: 'Kripto P2P',
    enLabel: 'Crypto P2P',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    icon: <Coins className="w-3 h-3" />
  },
  custom_rekber: {
    idLabel: 'Rekber Khusus',
    enLabel: 'Direct Rekber',
    badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/35',
    icon: <Handshake className="w-3 h-3" />
  }
};

export const P2PTradingModal: React.FC<P2PTradingModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'buy'
}) => {
  const {
    activeAccount,
    activeAddress,
    activeNetworkId,
    web3Connection,
    tokens,
    getTokenBalance,
    getAccountBalances,
    saveAccountTokenBalance,
    showToast,
    language,
    settings,
    updateSettings
  } = useWallet();

  const currentCleanAddress = (
    activeAddress ||
    activeAccount?.address ||
    web3Connection?.address ||
    ''
  )
    .toLowerCase()
    .trim();

  const userAddress = (
    activeAddress ||
    activeAccount?.address ||
    web3Connection?.address ||
    ''
  ).trim();

  const [modalLang, setModalLang] = useState<Language>(
    () => (language || (settings?.language as Language) || getStoredAppLanguage() || 'id')
  );

  useEffect(() => {
    const next = language || settings?.language;
    if (next === 'id' || next === 'en') setModalLang(next);
  }, [language, settings?.language]);

  useEffect(() => {
    const handleLang = (e: Event) => {
      const l = (e as CustomEvent).detail;
      if (l === 'id' || l === 'en') setModalLang(l);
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

  // System features (default p2pWhitelistOnly = false so all users can open global stores/services)
  const [liveFeatures, setLiveFeatures] = useState<SystemFeatureFlags>(() => {
    try {
      const raw = localStorage.getItem('baserocky_system_features_v1');
      if (raw) return JSON.parse(raw);
    } catch {}
    return (
      settings?.systemFeatures || {
        depositEnabled: true,
        withdrawEnabled: true,
        swapEnabled: true,
        maintenanceMode: false,
        p2pEnabled: true,
        p2pWhitelistOnly: false,
        rekberFeePercent: 0,
        p2pWhitelistedWallets: ['0xd6192B52cFdFD3774027f88F2dd6a729800bB435'],
        futuresEnabled: true,
        presaleEnabled: true
      }
    );
  });

  useEffect(() => {
    if (settings?.systemFeatures) {
      setLiveFeatures(settings.systemFeatures);
    }
  }, [settings?.systemFeatures]);

  const [liveP2PConfigTick, setLiveP2PConfigTick] = useState<number>(0);

  const escrowPaymentConfig = useMemo<RekberEscrowConfig>(() => {
    const fromService = p2pService.getRekberEscrowConfig();
    const fromFeatures = liveFeatures?.rekberEscrowConfig || settings?.systemFeatures?.rekberEscrowConfig;
    const svcTs = Number(fromService?.updatedAt || 0);
    const featTs = Number(fromFeatures?.updatedAt || 0);
    const primary = featTs >= svcTs && fromFeatures ? fromFeatures : fromService;
    const secondary = primary === fromFeatures ? fromService : fromFeatures;
    return {
      ...DEFAULT_REKBER_ESCROW_CONFIG,
      ...(secondary || {}),
      ...(primary || {}),
      escrowWalletAddress:
        primary?.escrowWalletAddress ||
        secondary?.escrowWalletAddress ||
        settings?.protocolFee?.feeRecipientAddress ||
        DEFAULT_REKBER_ESCROW_CONFIG.escrowWalletAddress
    };
  }, [liveFeatures, settings?.systemFeatures, settings?.protocolFee?.feeRecipientAddress, liveP2PConfigTick]);

  const activeRekberFeePercent = useMemo<number>(() => {
    const fromSvc = p2pService.getRekberFeePercent();
    const fromFeat = liveFeatures?.rekberFeePercent ?? settings?.systemFeatures?.rekberFeePercent;
    const baseFee =
      typeof fromSvc === 'number' && Number.isFinite(fromSvc) && fromSvc > 0
        ? fromSvc
        : typeof fromFeat === 'number' && Number.isFinite(fromFeat)
        ? fromFeat
        : Number(fromSvc || 0);
    const guardianDisc = getActiveRekberDiscountPercent(activeAccount?.address);
    return Number((baseFee * Math.max(0, 1 - guardianDisc / 100)).toFixed(2));
  }, [liveFeatures?.rekberFeePercent, settings?.systemFeatures?.rekberFeePercent, liveP2PConfigTick, activeAccount?.address]);

  // Inline backend connection helper for Capacitor APK / static origins
  const [backendMissingWarning, setBackendMissingWarning] = useState<boolean>(
    () => isNativeLocalhostOrigin() && !getConfiguredBackendUrl()
  );
  const [quickServerUrlInput, setQuickServerUrlInput] = useState<string>(() => getConfiguredBackendUrl());
  const [isConnectingServer, setIsConnectingServer] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    const syncCheck = () => {
      const issue = p2pService.getServerSyncIssue();
      setBackendMissingWarning(
        issue === 'missing_backend' || (isNativeLocalhostOrigin() && !getConfiguredBackendUrl())
      );
    };
    syncCheck();
    const timer = setInterval(syncCheck, 2500);
    return () => clearInterval(timer);
  }, [isOpen]);

  const handleQuickConnectBackend = async () => {
    const trimmed = quickServerUrlInput.trim();
    if (!trimmed) return;
    setIsConnectingServer(true);
    try {
      const res = await connectBackendServerUrl(trimmed);
      if (res.ok) {
        setQuickServerUrlInput(res.normalized);
        setBackendMissingWarning(false);
        await p2pService.syncWithServer(activeAccount?.address || activeAddress || '');
        showToast({
          type: 'success',
          title: isId ? 'Terhubung ke Server Rekber' : 'Connected to Rekber Server',
          message: res.normalized
        });
      } else {
        const msg =
          res.errorKind === 'google_auth'
            ? (isId
                ? 'URL dilindungi login Google. Gunakan URL Shared App (ais-pre-...) yang sudah di-Share/Deploy publik.'
                : 'URL requires Google login. Use your publicly Shared App (ais-pre-...) URL.')
            : res.errorKind === 'spa_index'
              ? (isId
                  ? 'URL ini hanya hosting statis tanpa server Node.js BaseRocky.'
                  : 'This URL only serves static files without the BaseRocky Node.js server.')
              : res.diagnosticHint || (isId
                  ? 'Pastikan URL Server Node.js BaseRocky benar dan aktif.'
                  : 'Ensure the BaseRocky Node.js Server URL is valid and active.');
        showToast({
          type: 'error',
          title: isId ? 'Gagal Terhubung' : 'Connection Failed',
          message: msg
        });
      }
    } finally {
      setIsConnectingServer(false);
    }
  };

  // Wallet real IDR & USDT balances for Wallet Escrow payment
  const walletBalances = useMemo(() => {
    let idrBal = 0;
    let idrNet: NetworkId = 'base-mainnet';
    let usdtBal = 0;
    let usdtNet: NetworkId = 'base-mainnet';

    if (userAddress) {
      const nets: NetworkId[] = ['base-mainnet', 'ethereum', 'bsc', 'arbitrum', 'polygon', 'solana'];
      for (const n of nets) {
        const m = getAccountBalances(userAddress, n);
        const rawIdr = parseFloat(String(m?.['IDR'] || '0'));
        if (Number.isFinite(rawIdr) && rawIdr > idrBal) {
          idrBal = rawIdr;
          idrNet = n;
        }
        const rawUsdt = parseFloat(String(m?.['USDT'] || '0'));
        if (Number.isFinite(rawUsdt) && rawUsdt > usdtBal) {
          usdtBal = rawUsdt;
          usdtNet = n;
        }
      }
    }

    for (const tok of tokens || []) {
      const sym = String(tok.symbol || '').toUpperCase();
      if (sym !== 'IDR' && sym !== 'USDT') continue;
      const stored = getTokenBalance(tok);
      const val = parseFloat(stored || tok.balance || '0');
      if (!Number.isFinite(val)) continue;
      if (sym === 'IDR' && val > idrBal) {
        idrBal = val;
        idrNet = (tok.networkId as NetworkId) || idrNet;
      }
      if (sym === 'USDT' && val > usdtBal) {
        usdtBal = val;
        usdtNet = (tok.networkId as NetworkId) || usdtNet;
      }
    }

    return {
      idr: Math.max(0, idrBal),
      idrNet,
      usdt: Math.max(0, usdtBal),
      usdtNet
    };
  }, [userAddress, tokens, getAccountBalances, getTokenBalance]);

  // Main navigation tabs
  const [activeMainTab, setActiveMainTab] = useState<'market' | 'custom_rekber' | 'my_orders' | 'create_ad'>('market');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'ALL' | RekberCategory>('ALL');
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>(initialTab);
  const [selectedAsset, setSelectedAsset] = useState<string>('ALL');
  const [selectedMethodFilter, setSelectedMethodFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Data state
  const [offers, setOffers] = useState<P2POffer[]>([]);
  const [orders, setOrders] = useState<P2POrder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Order checkout modal state
  const [activeOfferForTrade, setActiveOfferForTrade] = useState<P2POffer | null>(null);
  const [tradeFiatInput, setTradeFiatInput] = useState<string>('');
  const [tradeCryptoInput, setTradeCryptoInput] = useState<string>('');
  const [checkoutQty, setCheckoutQty] = useState<number>(1);
  const [checkoutSettlementMode, setCheckoutSettlementMode] = useState<'wallet_escrow' | 'manual_transfer'>('wallet_escrow');
  const [checkoutNote, setCheckoutNote] = useState<string>('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<P2PPaymentMethod | null>(null);

  // Active Order Detail & Chat Room
  const [selectedOrder, setSelectedOrder] = useState<P2POrder | null>(null);
  const [roomMobileTab, setRoomMobileTab] = useState<'escrow' | 'chat'>('escrow');
  const [chatInputText, setChatInputText] = useState<string>('');
  const [isUploadingProof, setIsUploadingProof] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [confirmReleasePrompt, setConfirmReleasePrompt] = useState<boolean>(false);

  // Seller Delivery Form inside Escrow Room
  const [deliveryPayloadInput, setDeliveryPayloadInput] = useState<string>('');
  const [deliveryProofImageUrl, setDeliveryProofImageUrl] = useState<string>('');

  // Dispute & Cancel Modals
  const [showDisputeModal, setShowDisputeModal] = useState<boolean>(false);
  const [disputeReasonInput, setDisputeReasonInput] = useState<string>('');
  const [showCancelModal, setShowCancelModal] = useState<boolean>(false);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>('');

  // Join by Invite Code state
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [isJoiningCode, setIsJoiningCode] = useState<boolean>(false);

  // Direct Custom 1-on-1 Rekber Form State
  const [rekberForm, setRekberForm] = useState({
    creatorRole: 'seller' as 'buyer' | 'seller',
    counterpartyAddress: '',
    counterpartyName: '',
    category: 'account' as RekberCategory,
    title: '',
    description: '',
    deliverables: '',
    priceAmount: '',
    currency: 'IDR' as 'IDR' | 'USDT',
    settlementMode: 'wallet_escrow' as 'wallet_escrow' | 'manual_transfer',
    warrantyHours: '24'
  });

  // Push Notification Banner state
  const [notifPermState, setNotifPermState] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(() =>
    NativeBridge.getNotificationPermission()
  );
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

  // Whitelist evaluation (ONLY restricts Crypto P2P Merchant ads when admin explicitly toggles p2pWhitelistOnly ON)
  const p2pWhitelistOnly = liveFeatures.p2pWhitelistOnly ?? false;
  const whitelistedWallets = (
    liveFeatures.p2pWhitelistedWallets || ['0xd6192B52cFdFD3774027f88F2dd6a729800bB435']
  ).map(w => String(w || '').toLowerCase().trim());
  const verifiedMerchantsList: P2PVerifiedMerchant[] = liveFeatures.p2pVerifiedMerchants || [];

  const isCurrentWalletWhitelisted =
    !p2pWhitelistOnly ||
    (Boolean(currentCleanAddress) &&
      (whitelistedWallets.includes(currentCleanAddress) ||
        verifiedMerchantsList.some(
          m => m.isActive && (m.walletAddress || '').toLowerCase().trim() === currentCleanAddress
        )));

  const getMerchantBadge = (address?: string, currentBadge?: P2PVerificationBadge): P2PVerificationBadge => {
    if (currentBadge && currentBadge !== 'none') return currentBadge;
    if (!address) return 'none';
    const cleanAddr = address.toLowerCase().trim();
    const found = verifiedMerchantsList.find(
      m => m.isActive && (m.walletAddress || '').toLowerCase().trim() === cleanAddr
    );
    if (found?.badge && found.badge !== 'none') return found.badge;
    if (
      cleanAddr === '0xd6192b52cfdfd3774027f88f2dd6a729800bb435' ||
      cleanAddr === '0x395b00f298f2fa982c944c688c2227d8961726aa'
    ) {
      return 'gold';
    }
    return 'none';
  };

  // Merchant / Store Name & Saved Payment Methods
  const [merchantNameInput, setMerchantNameInput] = useState<string>(() =>
    loadMerchantNameForWallet(currentCleanAddress, activeAccount?.name, isId ? 'Toko Mandiri' : 'Independent Store')
  );
  const [pmMethodType, setPmMethodType] = useState<'bank_transfer' | 'e_wallet' | 'qris'>('bank_transfer');
  const [pmProviderName, setPmProviderName] = useState<string>('BCA');
  const [pmCustomProvider, setPmCustomProvider] = useState<string>('');
  const [pmAccountNumber, setPmAccountNumber] = useState<string>('');
  const [pmAccountHolder, setPmAccountHolder] = useState<string>(activeAccount?.name || 'Trader BaseRocky');

  // Create Global Listing Form (Toko / Jasa / Akun / Produk Digital / Barang / Kripto)
  const [adForm, setAdForm] = useState({
    listingCategory: 'account' as RekberCategory,
    type: 'sell' as 'buy' | 'sell',
    title: '',
    description: '',
    deliverables: '',
    productImageUrl: '',
    unitLabel: isId ? 'Akun' : 'Account',
    warrantyHours: '24',
    settlementMode: 'both' as RekberSettlementOption,
    escrowAsset: 'IDR' as 'IDR' | 'USDT',
    cryptoAsset: 'USDT',
    pricePerUnit: '150000',
    availableAmount: '1',
    minLimitFiat: '50000',
    maxLimitFiat: '10000000',
    paymentTimeLimitMinutes: 60,
    terms: isId
      ? 'Wajib menggunakan Rekber Escrow BaseRocky demi keamanan bersama.'
      : 'Must use BaseRocky Escrow Vault for mutual safety.',
    paymentMethods: loadPaymentMethodsForWallet(currentCleanAddress)
  });

  useEffect(() => {
    const scopedMethods = loadPaymentMethodsForWallet(currentCleanAddress);
    setAdForm(prev => ({ ...prev, paymentMethods: scopedMethods }));
    setMerchantNameInput(
      loadMerchantNameForWallet(currentCleanAddress, activeAccount?.name, isId ? 'Toko Mandiri' : 'Independent Store')
    );
    setPmAccountHolder(activeAccount?.name || 'Trader BaseRocky');
  }, [currentCleanAddress, activeAccount?.name]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const loadDataRef = useRef<() => void>(() => {});

  const loadData = () => {
    const isCryptoView = selectedCategoryFilter === 'crypto';
    const amountNum = undefined;
    const list = p2pService.getOffers({
      listingCategory: selectedCategoryFilter,
      type: isCryptoView ? (tradeType === 'buy' ? 'sell' : 'buy') : undefined,
      cryptoAsset: isCryptoView ? selectedAsset : 'ALL',
      paymentMethodType: selectedMethodFilter,
      fiatAmount: amountNum,
      searchQuery
    });
    setOffers(list);
    refreshOrders();
  };

  loadDataRef.current = loadData;

  const refreshOrders = () => {
    const list = p2pService.getOrders(currentCleanAddress || undefined);
    setOrders(list);
    setSelectedOrder(prev => {
      if (!prev) return null;
      return p2pService.getOrderById(prev.id) || prev;
    });
  };

  // Real-time SSE + Server Sync when modal is open
  useEffect(() => {
    if (!isOpen) return;
    setNotifPermState(NativeBridge.getNotificationPermission());

    const handleUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) setLiveFeatures(detail);
      setLiveP2PConfigTick(t => t + 1);
    };
    const handleP2PConfigUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setLiveFeatures(prev => ({
          ...prev,
          ...(typeof detail.rekberFeePercent === 'number' ? { rekberFeePercent: detail.rekberFeePercent } : {}),
          ...(detail.rekberEscrowConfig ? { rekberEscrowConfig: detail.rekberEscrowConfig } : {})
        }));
      }
      setLiveP2PConfigTick(t => t + 1);
    };
    const handleOffersOrOrders = () => loadDataRef.current();

    window.addEventListener('system-features-updated', handleUpdate);
    window.addEventListener('p2p-config-updated', handleP2PConfigUpdate);
    window.addEventListener('p2p-offers-updated', handleOffersOrOrders);
    window.addEventListener('p2p-orders-updated', handleOffersOrOrders);
    window.addEventListener('p2p-merchants-updated', handleUpdate);

    p2pService.startRealtimeSync(currentCleanAddress);
    p2pService.syncWithServer(currentCleanAddress).then(() => {
      setLiveP2PConfigTick(t => t + 1);
      loadDataRef.current();
    });

    const interval = setInterval(() => {
      p2pService.syncWithServer(currentCleanAddress).then(() => {
        setLiveP2PConfigTick(t => t + 1);
        loadDataRef.current();
      });
    }, 5000);

    return () => {
      clearInterval(interval);
      p2pService.stopRealtimeSync();
      window.removeEventListener('system-features-updated', handleUpdate);
      window.removeEventListener('p2p-config-updated', handleP2PConfigUpdate);
      window.removeEventListener('p2p-offers-updated', handleOffersOrOrders);
      window.removeEventListener('p2p-orders-updated', handleOffersOrOrders);
      window.removeEventListener('p2p-merchants-updated', handleUpdate);
    };
  }, [isOpen, currentCleanAddress]);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, selectedCategoryFilter, tradeType, selectedAsset, selectedMethodFilter, searchQuery]);

  useEffect(() => {
    if (selectedOrder?.messages) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedOrder?.messages?.length]);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    NativeBridge.hapticFeedback('light');
    showToast({ type: 'info', title: isId ? 'Disalin' : 'Copied', message: `${label}: ${text}` });
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleAddPaymentMethod = () => {
    const finalName = pmProviderName === 'LAINNYA'
      ? pmCustomProvider.trim() || (isId ? 'Bank Lainnya' : 'Other Bank')
      : pmProviderName;
    const accNum = pmAccountNumber.trim();
    const accHolder = pmAccountHolder.trim();

    if (!accNum) {
      showToast({
        type: 'error',
        title: isId ? 'Nomor Rekening Kosong' : 'Empty Account Number',
        message: isId ? 'Masukkan nomor rekening atau nomor HP e-wallet Anda.' : 'Enter bank account or e-wallet number.'
      });
      return;
    }
    if (!accHolder) {
      showToast({
        type: 'error',
        title: isId ? 'Atas Nama Kosong' : 'Empty Account Holder',
        message: isId ? 'Masukkan nama pemilik rekening.' : 'Enter account holder name.'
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
    setAdForm(prev => ({ ...prev, paymentMethods: updated }));
    savePaymentMethodsForWallet(currentCleanAddress, updated);
    setPmAccountNumber('');
    if (pmProviderName === 'LAINNYA') setPmCustomProvider('');
    NativeBridge.hapticFeedback('success');
    showToast({
      type: 'success',
      title: isId ? 'Rekening Ditambahkan' : 'Payment Method Added',
      message: `${finalName} (${accNum})`
    });
  };

  const handleRemovePaymentMethod = (id: string) => {
    const updated = adForm.paymentMethods.filter(m => m.id !== id);
    setAdForm(prev => ({ ...prev, paymentMethods: updated }));
    savePaymentMethodsForWallet(currentCleanAddress, updated);
    NativeBridge.hapticFeedback('light');
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 720, 720, 0.72);
      setAdForm(prev => ({ ...prev, productImageUrl: compressed }));
      NativeBridge.hapticFeedback('light');
    } catch {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Memproses Foto' : 'Image Processing Failed',
        message: isId ? 'Pilih gambar lain yang lebih kecil.' : 'Please choose a smaller image.'
      });
    } finally {
      e.target.value = '';
    }
  };

  // Initiate checkout from any global offer
  const handleInitiateTrade = (offer: P2POffer) => {
    NativeBridge.hapticFeedback('medium');
    setActiveOfferForTrade(offer);
    setCheckoutNote('');

    const isUniversal = (offer.listingCategory || 'crypto') !== 'crypto';
    if (isUniversal) {
      setCheckoutQty(1);
      setTradeFiatInput(String(offer.pricePerUnit));
      setTradeCryptoInput('1');
      const prefersWallet = offer.settlementMode === 'wallet_escrow' || offer.settlementMode === 'both' || offer.paymentMethods.length === 0;
      setCheckoutSettlementMode(prefersWallet ? 'wallet_escrow' : 'manual_transfer');
      const escBankMethod: P2PPaymentMethod =
        escrowPaymentConfig.bankName && escrowPaymentConfig.bankAccountNumber
          ? {
              id: 'pm-escrow-bank',
              type: 'bank_transfer',
              name: escrowPaymentConfig.bankName,
              accountNumber: escrowPaymentConfig.bankAccountNumber,
              accountHolder: escrowPaymentConfig.bankAccountHolder || 'BaseRocky Escrow Official'
            }
          : escrowPaymentConfig.ewalletProvider && escrowPaymentConfig.ewalletNumber
          ? {
              id: 'pm-escrow-ewallet',
              type: 'e_wallet',
              name: escrowPaymentConfig.ewalletProvider,
              accountNumber: escrowPaymentConfig.ewalletNumber,
              accountHolder: escrowPaymentConfig.ewalletHolder || 'BaseRocky Escrow Official'
            }
          : {
              id: 'pm-wallet-escrow',
              type: 'wallet_escrow',
              name: isId
                ? `Escrow Resmi BaseRocky (${offer.escrowAsset || 'IDR'})`
                : `BaseRocky Official Escrow (${offer.escrowAsset || 'IDR'})`,
              accountNumber: escrowPaymentConfig.escrowWalletAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
              accountHolder: escrowPaymentConfig.bankAccountHolder || escrowPaymentConfig.qrisMerchantName || (isId ? 'BaseRocky Escrow Resmi' : 'BaseRocky Official Escrow')
            };
      setSelectedPaymentMethod(
        prefersWallet ? escBankMethod : offer.paymentMethods[0] || escBankMethod
      );
    } else {
      const minFiat = offer.minLimitFiat;
      setTradeFiatInput(minFiat.toString());
      const initialCrypto = (minFiat / offer.pricePerUnit).toFixed(offer.cryptoAsset === 'BROCK' ? 0 : 4);
      setTradeCryptoInput(initialCrypto);
      setCheckoutSettlementMode('manual_transfer');
      setSelectedPaymentMethod(offer.paymentMethods[0] || null);
    }
  };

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

  // Confirm & create order
  const handleConfirmOrder = async () => {
    if (!activeOfferForTrade || isSubmitting) return;
    if (!userAddress) {
      showToast({
        type: 'error',
        title: isId ? 'Dompet Belum Terhubung' : 'Wallet Not Connected',
        message: isId ? 'Buka atau pilih dompet terlebih dahulu.' : 'Please unlock or select a wallet first.'
      });
      return;
    }

    const isUniversal = (activeOfferForTrade.listingCategory || 'crypto') !== 'crypto';
    const qty = Math.max(1, checkoutQty || 1);
    const totalPrice = isUniversal ? activeOfferForTrade.pricePerUnit * qty : parseFloat(tradeFiatInput) || 0;
    const cryptoAmt = isUniversal
      ? activeOfferForTrade.escrowAsset === 'USDT'
        ? totalPrice
        : qty
      : parseFloat(tradeCryptoInput) || 0;

    if (!isUniversal) {
      if (totalPrice < activeOfferForTrade.minLimitFiat) {
        showToast({
          type: 'error',
          title: isId ? 'Batas Minimum' : 'Minimum Limit',
          message: isId
            ? `Minimal transaksi IDR ${activeOfferForTrade.minLimitFiat.toLocaleString('id-ID')}`
            : `Minimum order is IDR ${activeOfferForTrade.minLimitFiat.toLocaleString('id-ID')}`
        });
        return;
      }
      if (totalPrice > activeOfferForTrade.maxLimitFiat) {
        showToast({
          type: 'error',
          title: isId ? 'Batas Maksimum' : 'Maximum Limit',
          message: isId
            ? `Maksimal transaksi IDR ${activeOfferForTrade.maxLimitFiat.toLocaleString('id-ID')}`
            : `Maximum order is IDR ${activeOfferForTrade.maxLimitFiat.toLocaleString('id-ID')}`
        });
        return;
      }
    }

    const adminFallbackManualPm: P2PPaymentMethod =
      escrowPaymentConfig.bankName && escrowPaymentConfig.bankAccountNumber
        ? {
            id: 'pm-escrow-bank',
            type: 'bank_transfer',
            name: escrowPaymentConfig.bankName,
            accountNumber: escrowPaymentConfig.bankAccountNumber,
            accountHolder: escrowPaymentConfig.bankAccountHolder || 'BaseRocky Escrow Official'
          }
        : escrowPaymentConfig.ewalletProvider && escrowPaymentConfig.ewalletNumber
        ? {
            id: 'pm-escrow-ewallet',
            type: 'e_wallet',
            name: escrowPaymentConfig.ewalletProvider,
            accountNumber: escrowPaymentConfig.ewalletNumber,
            accountHolder: escrowPaymentConfig.ewalletHolder || 'BaseRocky Escrow Official'
          }
        : escrowPaymentConfig.qrisImageUrl || escrowPaymentConfig.qrisPayload
        ? {
            id: 'pm-escrow-qris',
            type: 'qris',
            name: 'QRIS Resmi Escrow',
            accountNumber: escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official',
            accountHolder: escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official'
          }
        : {
            id: 'pm-escrow-crypto',
            type: 'wallet_escrow',
            name: escrowPaymentConfig.escrowWalletNetwork || 'Dompet Escrow BaseRocky',
            accountNumber: escrowPaymentConfig.escrowWalletAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            accountHolder: escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official'
          };

    const chosenMethod: P2PPaymentMethod =
      checkoutSettlementMode === 'wallet_escrow'
        ? {
            id: 'pm-wallet-escrow',
            type: 'wallet_escrow',
            name: isId
              ? `Escrow Resmi BaseRocky (${activeOfferForTrade.escrowAsset || 'IDR'})`
              : `BaseRocky Official Escrow (${activeOfferForTrade.escrowAsset || 'IDR'})`,
            accountNumber: escrowPaymentConfig.escrowWalletAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            accountHolder: escrowPaymentConfig.bankAccountHolder || escrowPaymentConfig.qrisMerchantName || (isId ? 'BaseRocky Escrow Resmi' : 'BaseRocky Official Escrow')
          }
        : selectedPaymentMethod ||
          activeOfferForTrade.paymentMethods[0] ||
          adminFallbackManualPm;

    try {
      setIsSubmitting(true);
      NativeBridge.hapticFeedback('success');
      const order = await p2pService.createOrder({
        offer: activeOfferForTrade,
        takerAddress: userAddress,
        takerName: activeAccount?.name || (isId ? 'Pembeli BaseRocky' : 'BaseRocky Buyer'),
        takerType: isUniversal ? (activeOfferForTrade.type === 'buy' ? 'sell' : 'buy') : tradeType,
        cryptoAmount: cryptoAmt,
        fiatAmount: activeOfferForTrade.escrowAsset === 'USDT' ? Math.round(totalPrice * 16500) : totalPrice,
        selectedPaymentMethod: chosenMethod,
        settlementMode: checkoutSettlementMode,
        escrowCurrency: isUniversal ? activeOfferForTrade.escrowAsset || 'IDR' : 'IDR',
        buyerNote: checkoutNote
      });

      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      setActiveOfferForTrade(null);
      setRoomMobileTab('escrow');
      setSelectedOrder(order);
      setConfirmReleasePrompt(false);
      refreshOrders();

      NotificationService.addNotification(
        {
          type: 'tx_incoming',
          category: 'tx',
          title: `${isId ? 'Room Rekber' : 'Escrow Room'} #${order.orderNumber}`,
          body: isId
            ? `Transaksi "${order.orderTitle}" dibuat. Silakan lanjutkan penguncian dana di Escrow.`
            : `Order "${order.orderTitle}" created. Proceed to lock funds in Escrow.`
        },
        settings?.notifications
      );

      showToast({
        type: 'success',
        title: isId ? 'Room Rekber Dibuat!' : 'Escrow Room Created!',
        message: `${order.orderNumber} (${order.customInviteCode})`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Membuat Pesanan' : 'Order Creation Failed',
        message: err?.message || (isId ? 'Terjadi kesalahan.' : 'An unexpected error occurred.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Create direct 1-on-1 Rekber Room
  const handleCreateDirectRekber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!userAddress) {
      showToast({
        type: 'error',
        title: isId ? 'Dompet Belum Terhubung' : 'Wallet Not Connected',
        message: isId ? 'Pilih atau buat dompet dulu.' : 'Please select or create a wallet first.'
      });
      return;
    }

    const priceNum = parseFloat(rekberForm.priceAmount);
    if (!rekberForm.title.trim()) {
      showToast({
        type: 'error',
        title: isId ? 'Judul Wajib Diisi' : 'Title Required',
        message: isId ? 'Contoh: Jual Akun MLBB Mythic / Jasa Desain Logo.' : 'Example: Sell Gaming Account / Logo Design Service.'
      });
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showToast({
        type: 'error',
        title: isId ? 'Harga Tidak Valid' : 'Invalid Price',
        message: isId ? 'Masukkan nominal harga yang valid.' : 'Enter a valid price amount.'
      });
      return;
    }

    let chosenPayment: P2PPaymentMethod | undefined;
    if (rekberForm.settlementMode === 'manual_transfer') {
      if (escrowPaymentConfig.bankName && escrowPaymentConfig.bankAccountNumber) {
        chosenPayment = {
          id: 'pm-escrow-bank',
          type: 'bank_transfer',
          name: escrowPaymentConfig.bankName,
          accountNumber: escrowPaymentConfig.bankAccountNumber,
          accountHolder: escrowPaymentConfig.bankAccountHolder || 'BaseRocky Escrow Official'
        };
      } else if (escrowPaymentConfig.ewalletProvider && escrowPaymentConfig.ewalletNumber) {
        chosenPayment = {
          id: 'pm-escrow-ewallet',
          type: 'e_wallet',
          name: escrowPaymentConfig.ewalletProvider,
          accountNumber: escrowPaymentConfig.ewalletNumber,
          accountHolder: escrowPaymentConfig.ewalletHolder || 'BaseRocky Escrow Official'
        };
      } else if (escrowPaymentConfig.qrisImageUrl || escrowPaymentConfig.qrisPayload) {
        chosenPayment = {
          id: 'pm-escrow-qris',
          type: 'qris',
          name: 'QRIS Resmi Escrow',
          accountNumber: escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official',
          accountHolder: escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official'
        };
      } else {
        const saved = loadPaymentMethodsForWallet(currentCleanAddress);
        chosenPayment = saved[0] || {
          id: 'pm-escrow-crypto',
          type: 'wallet_escrow',
          name: escrowPaymentConfig.escrowWalletNetwork || 'Dompet Escrow BaseRocky',
          accountNumber: escrowPaymentConfig.escrowWalletAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
          accountHolder: escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official'
        };
      }
    }

    try {
      setIsSubmitting(true);
      const order = await p2pService.createDirectRekberOrder({
        creatorAddress: userAddress,
        creatorName: activeAccount?.name || merchantNameInput || (isId ? 'Pengguna BaseRocky' : 'BaseRocky User'),
        creatorRole: rekberForm.creatorRole,
        counterpartyAddress: rekberForm.counterpartyAddress,
        counterpartyName: rekberForm.counterpartyName,
        category: rekberForm.category,
        title: rekberForm.title,
        description: rekberForm.description || rekberForm.title,
        deliverables: rekberForm.deliverables || (isId
          ? 'Serah terima penuh sesuai kesepakatan chat.'
          : 'Full delivery as agreed in chat.'),
        priceAmount: priceNum,
        currency: rekberForm.currency,
        settlementMode: rekberForm.settlementMode,
        paymentMethod: chosenPayment,
        warrantyHours: parseInt(rekberForm.warrantyHours, 10) || 24
      });

      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 45, spread: 60 });
      setRekberForm(prev => ({
        ...prev,
        counterpartyAddress: '',
        counterpartyName: '',
        title: '',
        description: '',
        deliverables: '',
        priceAmount: ''
      }));
      setRoomMobileTab('escrow');
      setSelectedOrder(order);
      setActiveMainTab('my_orders');
      refreshOrders();
      showToast({
        type: 'success',
        title: isId ? 'Room Rekber Aktif!' : 'Escrow Room Active!',
        message: isId ? `Bagikan Kode Undangan: ${order.customInviteCode}` : `Share Invite Code: ${order.customInviteCode}`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Membuat Rekber' : 'Failed to Create Escrow',
        message: err?.message || (isId ? 'Periksa kembali formulir Anda.' : 'Please review your form.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Join Rekber by Invite Code
  const handleJoinByCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (!code) {
      showToast({
        type: 'error',
        title: isId ? 'Masukkan Kode Rekber' : 'Enter Escrow Code',
        message: isId ? 'Contoh: RKB-A1B2C3' : 'Example: RKB-A1B2C3'
      });
      return;
    }
    if (!userAddress) {
      showToast({
        type: 'error',
        title: isId ? 'Dompet Belum Terhubung' : 'Wallet Not Connected',
        message: isId ? 'Aktifkan dompet Anda dulu.' : 'Please unlock your wallet first.'
      });
      return;
    }
    try {
      setIsJoiningCode(true);
      const order = await p2pService.joinRekberByCode(
        code,
        userAddress,
        activeAccount?.name || merchantNameInput || (isId ? 'Mitra BaseRocky' : 'BaseRocky Partner')
      );
      NativeBridge.hapticFeedback('success');
      setJoinCodeInput('');
      setRoomMobileTab('escrow');
      setSelectedOrder(order);
      refreshOrders();
      showToast({
        type: 'success',
        title: isId ? 'Berhasil Masuk Room Rekber' : 'Joined Escrow Room',
        message: `${order.orderNumber} (${order.orderTitle || ''})`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Kode Tidak Valid' : 'Invalid Code',
        message: err?.message || (isId ? 'Room Rekber tidak ditemukan.' : 'Escrow room not found.')
      });
    } finally {
      setIsJoiningCode(false);
    }
  };

  // Lock Buyer's Wallet Balance into Server Escrow
  const handleLockWalletEscrow = async () => {
    if (!selectedOrder || !userAddress || isSubmitting) return;
    const currency = (selectedOrder.escrowCurrency || selectedOrder.fiatCurrency || 'IDR').toUpperCase();
    const requiredAmount = currency === 'USDT' ? selectedOrder.cryptoAmount : selectedOrder.fiatAmount;
    const available = currency === 'USDT' ? walletBalances.usdt : walletBalances.idr;
    const targetNet = currency === 'USDT' ? walletBalances.usdtNet : walletBalances.idrNet;

    if (available < requiredAmount) {
      showToast({
        type: 'error',
        title: isId ? `Saldo ${currency} Tidak Cukup` : `Insufficient ${currency} Balance`,
        message: isId
          ? `Butuh ${currency === 'IDR' ? `IDR ${requiredAmount.toLocaleString('id-ID')}` : `${requiredAmount} USDT`}. Saldo Anda: ${
              currency === 'IDR' ? `IDR ${Math.floor(available).toLocaleString('id-ID')}` : `${available.toFixed(4)} USDT`
            }. Silakan Deposit atau gunakan Transfer Manual.`
          : `Requires ${currency === 'IDR' ? `IDR ${requiredAmount.toLocaleString('id-ID')}` : `${requiredAmount} USDT`}. Your balance: ${
              currency === 'IDR' ? `IDR ${Math.floor(available).toLocaleString('id-ID')}` : `${available.toFixed(4)} USDT`
            }. Deposit funds or use Manual Transfer.`
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const updated = await p2pService.lockWalletEscrow(selectedOrder.id, userAddress, targetNet);
      // Deduct immediately in local wallet context so UI updates smoothly across wallet tabs
      const nextBal = Math.max(0, available - requiredAmount);
      const formatted = currency === 'IDR' ? String(Math.round(nextBal)) : nextBal.toFixed(6).replace(/\.?0+$/, '') || '0';
      saveAccountTokenBalance(userAddress, targetNet, currency, formatted, true);

      NativeBridge.hapticFeedback('success');
      setSelectedOrder(updated);
      refreshOrders();
      showToast({
        type: 'success',
        title: isId ? 'Dana Terkunci di Rekber!' : 'Funds Locked in Escrow!',
        message: isId
          ? `${currency === 'IDR' ? `IDR ${requiredAmount.toLocaleString('id-ID')}` : `${requiredAmount} USDT`} diamankan di Brankas Escrow.`
          : `${currency === 'IDR' ? `IDR ${requiredAmount.toLocaleString('id-ID')}` : `${requiredAmount} USDT`} secured in the Escrow Vault.`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengunci Escrow' : 'Escrow Lock Failed',
        message: err?.message || (isId ? 'Terjadi kesalahan.' : 'An unexpected error occurred.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Mark manual payment as paid
  const handleMarkAsPaid = async (proofBase64?: string, note?: string) => {
    if (!selectedOrder || isSubmitting) return;
    try {
      setIsSubmitting(true);
      NativeBridge.hapticFeedback('medium');
      const updated = await p2pService.markOrderAsPaid(selectedOrder.id, proofBase64, note, userAddress);
      setSelectedOrder(updated);
      refreshOrders();
      showToast({
        type: 'success',
        title: isId ? 'Pembayaran Dikonfirmasi' : 'Payment Confirmed',
        message: isId ? 'Menunggu penjual memproses/mengirim pesanan.' : 'Awaiting seller delivery/release.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Konfirmasi' : 'Confirmation Failed',
        message: err?.message || (isId ? 'Gagal mengubah status.' : 'Failed to update status.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProofFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploadingProof(true);
      const compressed = await compressImageFile(file, 800, 800, 0.75);
      await handleMarkAsPaid(compressed, isId ? 'Bukti transfer diunggah.' : 'Transfer proof uploaded.');
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Unggah Bukti' : 'Proof Upload Failed',
        message: err?.message || (isId ? 'Gagal memproses gambar.' : 'Failed to process image.')
      });
    } finally {
      setIsUploadingProof(false);
      e.target.value = '';
    }
  };

  const handleDeliveryProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 800, 800, 0.72);
      setDeliveryProofImageUrl(compressed);
    } catch {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Memproses Foto' : 'Image Processing Failed',
        message: isId ? 'Pilih foto lain.' : 'Please choose another image.'
      });
    } finally {
      e.target.value = '';
    }
  };

  // Seller submits Account / Service Deliverables
  const handleSubmitDelivery = async () => {
    if (!selectedOrder || !userAddress || isSubmitting) return;
    if (!deliveryPayloadInput.trim() && !deliveryProofImageUrl) {
      showToast({
        type: 'error',
        title: isId ? 'Data Pengiriman Kosong' : 'Empty Delivery Data',
        message: isId
          ? 'Isi data akun (email/password/link/resi) atau unggah bukti pengerjaan jasa.'
          : 'Enter account details (email/password/link/tracking) or upload proof of completion.'
      });
      return;
    }
    try {
      setIsSubmitting(true);
      const updated = await p2pService.submitOrderDelivery(
        selectedOrder.id,
        userAddress,
        deliveryPayloadInput.trim(),
        deliveryProofImageUrl || undefined
      );
      NativeBridge.hapticFeedback('success');
      setDeliveryPayloadInput('');
      setDeliveryProofImageUrl('');
      setSelectedOrder(updated);
      refreshOrders();
      showToast({
        type: 'success',
        title: isId ? 'Pesanan Dikirim ke Pembeli!' : 'Order Delivered to Buyer!',
        message: isId
          ? 'Menunggu Pembeli memeriksa & mengonfirmasi pencairan dana Escrow.'
          : 'Awaiting Buyer inspection and Escrow fund release.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengirim Data' : 'Delivery Failed',
        message: err?.message || (isId ? 'Terjadi kesalahan.' : 'An error occurred.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Release Escrow (inline confirmed, no window.confirm!)
  const handleReleaseEscrow = async () => {
    if (!selectedOrder || isSubmitting) return;
    try {
      setIsSubmitting(true);
      NativeBridge.hapticFeedback('success');
      const updated = await p2pService.releaseEscrow(selectedOrder.id, userAddress);
      setSelectedOrder(updated);
      setConfirmReleasePrompt(false);
      refreshOrders();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.5 } });

      NotificationService.addNotification(
        {
          type: 'reward',
          category: 'reward',
          title: `${isId ? 'Escrow Cair' : 'Escrow Released'} #${updated.orderNumber}`,
          body: isId
            ? 'Transaksi Rekber selesai! Dana telah resmi dilepaskan dari Escrow.'
            : 'Escrow order completed! Funds have been officially released.'
        },
        settings?.notifications
      );

      showToast({
        type: 'success',
        title: isId ? 'Dana Escrow Berhasil Dilepaskan!' : 'Escrow Funds Released!',
        message: isId ? 'Transaksi Rekber selesai dengan aman.' : 'Escrow transaction completed safely.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Melepaskan Escrow' : 'Release Failed',
        message: err?.message || (isId ? 'Terjadi kesalahan sistem.' : 'System error occurred.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancel Order
  const handleConfirmCancelOrder = async () => {
    if (!selectedOrder || isSubmitting) return;
    try {
      setIsSubmitting(true);
      const wasLocked = selectedOrder.walletEscrowLocked;
      const cur = (selectedOrder.escrowCurrency || selectedOrder.fiatCurrency || 'IDR').toUpperCase();
      const refundAmt = Number(selectedOrder.walletEscrowAmount || (cur === 'USDT' ? selectedOrder.cryptoAmount : selectedOrder.fiatAmount) || 0);
      const netId = (selectedOrder.walletEscrowNetworkId || 'base-mainnet') as NetworkId;

      const updated = await p2pService.cancelOrder(
        selectedOrder.id,
        cancelReasonInput || (isId ? 'Dibatalkan oleh pengguna' : 'Cancelled by user'),
        userAddress
      );

      // Refund local buyer balance immediately if buyer is current user
      if (wasLocked && currentCleanAddress === selectedOrder.buyerAddress.toLowerCase() && refundAmt > 0) {
        const curBal = cur === 'USDT' ? walletBalances.usdt : walletBalances.idr;
        const nextBal = curBal + refundAmt;
        const formatted = cur === 'IDR' ? String(Math.round(nextBal)) : nextBal.toFixed(6).replace(/\.?0+$/, '') || '0';
        saveAccountTokenBalance(userAddress, netId, cur, formatted, true);
      }

      NativeBridge.hapticFeedback('light');
      setSelectedOrder(updated);
      setShowCancelModal(false);
      setCancelReasonInput('');
      refreshOrders();
      showToast({
        type: 'info',
        title: isId ? 'Pesanan Dibatalkan' : 'Order Cancelled',
        message: wasLocked
          ? isId
            ? 'Dana di brankas Escrow telah dikembalikan (Refund) ke dompet pembeli.'
            : 'Locked funds in the Escrow Vault have been refunded to the buyer wallet.'
          : isId
          ? 'Pesanan berhasil dibatalkan.'
          : 'Order cancelled successfully.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Membatalkan' : 'Cancellation Failed',
        message: err?.message || (isId ? 'Gagal membatalkan pesanan.' : 'Failed to cancel order.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dispute Order
  const handleConfirmDispute = async () => {
    if (!selectedOrder || isSubmitting) return;
    if (!disputeReasonInput.trim()) {
      showToast({
        type: 'error',
        title: isId ? 'Alasan Wajib Diisi' : 'Reason Required',
        message: isId ? 'Tuliskan kendala yang Anda alami.' : 'Describe the issue you encountered.'
      });
      return;
    }
    try {
      setIsSubmitting(true);
      NativeBridge.hapticFeedback('error');
      const updated = await p2pService.disputeOrder(selectedOrder.id, disputeReasonInput.trim(), userAddress);
      setSelectedOrder(updated);
      setShowDisputeModal(false);
      setDisputeReasonInput('');
      refreshOrders();
      showToast({
        type: 'warning',
        title: isId ? 'Sengketa Diajukan ke Admin Rekber' : 'Dispute Submitted to Escrow Admin',
        message: isId
          ? 'Dana dibekukan sementara. Tim Mediasi akan memeriksa chat, bukti bayar & pengiriman.'
          : 'Escrow funds are frozen. Mediation team will review chat, payment proof & delivery logs.'
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengajukan Sengketa' : 'Failed to Submit Dispute',
        message: err?.message || (isId ? 'Terjadi kesalahan.' : 'An error occurred.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Send chat message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedOrder || !chatInputText.trim()) return;
    const text = chatInputText.trim();
    setChatInputText('');

    await p2pService.sendChatMessage(
      selectedOrder.id,
      userAddress || '0xUser',
      activeAccount?.name || merchantNameInput || (isId ? 'Saya' : 'Me'),
      text
    );
    const updated = p2pService.getOrderById(selectedOrder.id);
    if (updated) setSelectedOrder(updated);
  };

  const handleChatImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedOrder) return;
    try {
      const compressed = await compressImageFile(file, 720, 720, 0.72);
      await p2pService.sendChatMessage(
        selectedOrder.id,
        userAddress || '0xUser',
        activeAccount?.name || merchantNameInput || (isId ? 'Saya' : 'Me'),
        isId ? 'Lampiran foto/screenshot' : 'Photo/screenshot attachment',
        compressed
      );
      const updated = p2pService.getOrderById(selectedOrder.id);
      if (updated) setSelectedOrder(updated);
    } catch {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengirim Foto' : 'Failed to Send Image',
        message: isId ? 'Ukuran foto terlalu besar.' : 'Image file size is too large.'
      });
    } finally {
      e.target.value = '';
    }
  };

  // Publish new global Store / Service / Account / Crypto Listing
  const handleSaveNewAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    try {
      const isCrypto = adForm.listingCategory === 'crypto';
      if (isCrypto && p2pWhitelistOnly && !isCurrentWalletWhitelisted) {
        NativeBridge.hapticFeedback('warning');
        showToast({
          type: 'error',
          title: isId ? 'Akses Pasang Iklan Kripto Dibatasi' : 'Crypto Ad Posting Restricted',
          message: isId
            ? 'Whitelist aktif khusus kategori Kripto P2P. Anda tetap bebas membuka Toko / Jasa / Akun!'
            : 'Whitelist applies to Crypto P2P only. You remain free to open Stores / Services / Accounts!'
        });
        return;
      }

      if (!userAddress) {
        throw new Error(isId ? 'Aktifkan atau pilih dompet Anda terlebih dahulu.' : 'Please unlock or select your wallet first.');
      }

      const price = parseFloat(adForm.pricePerUnit);
      const amount = Math.max(1, parseFloat(adForm.availableAmount) || 1);
      if (isNaN(price) || price <= 0) {
        throw new Error(isId ? 'Harga harus lebih dari 0' : 'Price must be greater than 0');
      }

      const min = isCrypto ? parseFloat(adForm.minLimitFiat) || price : price;
      const max = isCrypto ? parseFloat(adForm.maxLimitFiat) || price * amount : price * amount;
      if (isCrypto && min > max) {
        throw new Error(isId ? 'Batas minimum harus lebih kecil dari maksimum' : 'Minimum limit must be less than maximum');
      }

      if (!isCrypto && !adForm.title.trim()) {
        throw new Error(
          isId
            ? 'Masukkan judul akun / jasa / produk yang Anda tawarkan.'
            : 'Please enter the title of the account / service / product you offer.'
        );
      }

      const creatorName = merchantNameInput.trim() || activeAccount?.name || (isId ? 'Toko Mandiri' : 'Independent Store');
      saveMerchantNameForWallet(currentCleanAddress, creatorName);

      let finalPaymentMethods = [...adForm.paymentMethods];
      if (pmAccountNumber.trim()) {
        const finalName = pmProviderName === 'LAINNYA'
          ? pmCustomProvider.trim() || (isId ? 'Bank Lainnya' : 'Other Bank')
          : pmProviderName;
        if (!finalPaymentMethods.some(m => m.accountNumber === pmAccountNumber.trim())) {
          finalPaymentMethods.push({
            id: 'pm-' + Date.now(),
            type: pmMethodType,
            name: finalName,
            accountNumber: pmAccountNumber.trim(),
            accountHolder: pmAccountHolder.trim() || creatorName
          });
        }
      }

      if ((isCrypto || adForm.settlementMode === 'manual_transfer') && finalPaymentMethods.length === 0) {
        throw new Error(
          isId
            ? 'Tambahkan minimal 1 metode pembayaran Bank / E-Wallet / QRIS.'
            : 'Add at least 1 Bank / E-Wallet / QRIS payment method.'
        );
      }

      savePaymentMethodsForWallet(currentCleanAddress, finalPaymentMethods);

      const authorAddress = userAddress;
      const creatorBadge = getMerchantBadge(authorAddress);
      const verifiedMerchantRecord = verifiedMerchantsList.find(
        m => m.walletAddress.toLowerCase().trim() === currentCleanAddress
      );

      setIsSubmitting(true);
      await p2pService.createOffer({
        creatorAddress: authorAddress,
        creatorName,
        storeName: creatorName,
        creatorOrdersCompleted: verifiedMerchantRecord?.ordersCompleted || 0,
        creatorCompletionRate: verifiedMerchantRecord?.completionRate || 100.0,
        type: isCrypto ? adForm.type : 'sell',
        listingCategory: adForm.listingCategory,
        title: isCrypto ? undefined : adForm.title.trim(),
        description: isCrypto ? undefined : adForm.description.trim(),
        deliverables: isCrypto ? undefined : adForm.deliverables.trim(),
        productImageUrl: isCrypto ? undefined : adForm.productImageUrl || undefined,
        unitLabel: isCrypto ? adForm.cryptoAsset : adForm.unitLabel.trim() || 'Unit',
        warrantyHours: isCrypto ? 0 : Math.max(0, parseInt(adForm.warrantyHours, 10) || 24),
        settlementMode: isCrypto ? 'manual_transfer' : adForm.settlementMode,
        escrowAsset: isCrypto ? 'IDR' : adForm.escrowAsset,
        isPublicGlobal: true,
        cryptoAsset: isCrypto ? adForm.cryptoAsset : 'REKBER',
        cryptoSymbol: isCrypto ? adForm.cryptoAsset : adForm.escrowAsset,
        networkId: 'base-mainnet',
        fiatCurrency: isCrypto ? 'IDR' : adForm.escrowAsset,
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

      NativeBridge.hapticFeedback('success');
      confetti({ particleCount: 55, spread: 60 });
      showToast({
        type: 'success',
        title: isId ? 'Toko / Iklan Tayang Global!' : 'Listing Published Globally!',
        message: isId
          ? 'Penawaran Anda kini tampil secara real-time di seluruh HP pengguna BaseRocky.'
          : 'Your store listing is now live across all user devices.'
      });

      setAdForm(prev => ({
        ...prev,
        title: '',
        description: '',
        deliverables: '',
        productImageUrl: ''
      }));
      setActiveMainTab('market');
      setSelectedCategoryFilter('ALL');
      await p2pService.syncWithServer(currentCleanAddress);
      loadData();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mempublikasikan' : 'Publish Failed',
        message: err?.message || (isId ? 'Periksa kembali formulir Anda.' : 'Please review your form.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const activePendingOrdersCount = orders.filter(
    o =>
      o.status === 'pending_payment' ||
      o.status === 'paid_pending_release' ||
      o.status === 'delivered_pending_inspection' ||
      o.status === 'disputed'
  ).length;

  const isSelectedOrderUniversal = Boolean(
    selectedOrder &&
      ((selectedOrder.listingCategory && selectedOrder.listingCategory !== 'crypto') ||
        selectedOrder.settlementMode === 'wallet_escrow')
  );
  const isViewerBuyer = Boolean(
    selectedOrder && currentCleanAddress && selectedOrder.buyerAddress.toLowerCase() === currentCleanAddress
  );
  const isViewerSeller = Boolean(
    selectedOrder && currentCleanAddress && selectedOrder.sellerAddress.toLowerCase() === currentCleanAddress
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-3xl h-[92vh] sm:h-[90vh] max-h-[94vh] bg-[#0c1017] border border-[#1e2736] rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top Header */}
        <div className="p-3.5 sm:p-4 border-b border-[#1c2432] bg-[#0f141d]/95 flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500/25 to-[#00f0ff]/25 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-white tracking-wide truncate">
                  {isId ? 'BaseRocky Rekber & P2P' : 'BaseRocky Escrow & P2P'}
                </h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 shrink-0">
                  <Globe className="w-3 h-3" />
                  <span>{isId ? 'Escrow Global' : 'Global Escrow'}</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {isId
                  ? 'Rekber Jual/Beli Akun, Jasa, Produk, & Kripto Aman Global'
                  : 'Universal Escrow for Accounts, Services, Goods & Crypto'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center bg-[#141c28] border border-[#233144] rounded-xl p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => toggleLanguage('id')}
                className={`px-1.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                  modalLang === 'id' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-1.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                  modalLang === 'en' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                setIsLoading(true);
                await p2pService.syncWithServer(currentCleanAddress);
                loadData();
                setIsLoading(false);
              }}
              title={isId ? 'Segarkan Etalase Global' : 'Refresh Global Marketplace'}
              className="p-2 text-slate-400 hover:text-white hover:bg-[#192230] rounded-xl transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#00f0ff]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main 4 Navigation Tabs */}
        <div className="px-3.5 py-2.5 border-b border-[#171f2c] bg-[#0c1017] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveMainTab('market')}
            className={`px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeMainTab === 'market'
                ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                : 'bg-[#131a24] text-slate-300 border border-[#202a3a] hover:text-white'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>{isId ? 'Etalase Global' : 'Marketplace'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMainTab('custom_rekber')}
            className={`px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeMainTab === 'custom_rekber'
                ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                : 'bg-[#131a24] text-slate-300 border border-[#202a3a] hover:text-white'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" />
            <span>{isId ? 'Rekber Khusus' : 'Direct Rekber'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMainTab('my_orders')}
            className={`relative px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeMainTab === 'my_orders'
                ? 'bg-[#00f0ff]/15 text-[#00f0ff] border-[#00f0ff]/40'
                : 'bg-[#131a24] text-slate-300 border-[#202a3a] hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{isId ? 'Pesanan' : 'Orders'}</span>
            {activePendingOrdersCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#00f0ff] text-black text-[10px] font-black">
                {activePendingOrdersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveMainTab('create_ad')}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeMainTab === 'create_ad'
                ? 'bg-purple-500/20 text-purple-200 border-purple-500/50'
                : 'bg-[#131a24] text-slate-300 border-[#202a3a] hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isId ? 'Buka Toko / Iklan' : 'Open Store'}</span>
          </button>
        </div>

        {/* Inline Server Connector Banner when running from APK / static host without backend */}
        {backendMissingWarning && (
          <div className="mx-3.5 mt-2.5 p-3 bg-amber-950/50 border border-amber-500/40 rounded-2xl space-y-2 shrink-0">
            <div className="flex items-start gap-2 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">
                  {isId ? 'Hubungkan URL Server Backend BaseRocky' : 'Connect BaseRocky Backend Server URL'}
                </div>
                <p className="text-[11px] text-amber-200/85">
                  {isId
                    ? 'Host aplikasi ini belum terhubung ke server API Rekber. Tempel URL Deploy Cloud Run / VPS aktif (tanpa awalan ais-pre-) agar Toko & Room Rekber sinkron global.'
                    : 'This origin has no Node.js backend API connected. Paste your deployed Cloud Run / VPS server URL (without ais-pre-) so Marketplace & Rekber sync globally.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={quickServerUrlInput}
                onChange={(e) => setQuickServerUrlInput(e.target.value)}
                placeholder="https://baserocky-....run.app"
                className="flex-1 bg-[#0b1017] border border-amber-500/30 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
              />
              <button
                type="button"
                disabled={isConnectingServer || !quickServerUrlInput.trim()}
                onClick={handleQuickConnectBackend}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-extrabold disabled:opacity-50 shrink-0 cursor-pointer"
              >
                {isConnectingServer ? '...' : isId ? 'Hubungkan' : 'Connect'}
              </button>
            </div>
          </div>
        )}

        {/* Dismissible Push Notification Banner */}
        {notifPermState !== 'granted' && !isNotifBannerDismissed && (
          <div className="mx-3.5 mt-2.5 p-2.5 bg-gradient-to-r from-purple-950/70 via-indigo-950/60 to-[#0e1624] border border-purple-500/40 rounded-2xl flex items-center justify-between gap-2 text-xs relative shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-purple-300 shrink-0" />
              <span className="text-[11px] text-slate-200 truncate">
                {isId ? 'Aktifkan notif HP agar tidak ketinggalan chat & dana Rekber' : 'Enable phone alerts for live Rekber updates'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const perm = await NativeBridge.requestNotificationPermission();
                  setNotifPermState(perm === 'granted' ? 'granted' : 'granted');
                  NativeBridge.setForceNotificationsEnabled(true);
                  NativeBridge.playNotificationSound('success');
                  showToast({
                    type: 'success',
                    title: isId ? 'Notifikasi Rekber Aktif' : 'Escrow Notifications Enabled',
                    message: isId ? 'Alert transaksi siap.' : 'Transaction alerts are ready.'
                  });
                }}
                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-[10px] cursor-pointer"
              >
                {isId ? 'Aktifkan' : 'Enable'}
              </button>
              <button
                type="button"
                onClick={dismissNotifBanner}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: GLOBAL MARKETPLACE (ETALASE TOKO, JASA, AKUN, KRIPTO) */}
        {activeMainTab === 'market' && (
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
            {/* Search & Quick Join Code Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-7 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={isId ? 'Cari toko, akun game, jasa, atau kripto...' : 'Search stores, accounts, services...'}
                  className="w-full bg-[#131a25] border border-[#222e42] rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#00f0ff]"
                />
              </div>

              <form onSubmit={handleJoinByCode} className="sm:col-span-5 flex items-center gap-1.5">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={e => setJoinCodeInput(e.target.value)}
                  placeholder={isId ? 'Kode Rekber (RKB-...)' : 'Escrow Code (RKB-...)'}
                  className="flex-1 min-w-0 bg-[#131a25] border border-[#222e42] rounded-xl px-2.5 py-2 text-xs font-mono uppercase text-white placeholder-slate-500 outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={isJoiningCode}
                  className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-black shrink-0 cursor-pointer"
                >
                  {isJoiningCode ? '...' : isId ? 'Gabung' : 'Join'}
                </button>
              </form>
            </div>

            {/* Universal Category Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(
                [
                  { id: 'ALL', label: isId ? 'Semua Global' : 'All Global', icon: <Globe className="w-3.5 h-3.5" /> },
                  { id: 'account', label: isId ? 'Akun & Game' : 'Accounts', icon: <Gamepad2 className="w-3.5 h-3.5" /> },
                  { id: 'service', label: isId ? 'Jasa / Toko' : 'Services', icon: <Wrench className="w-3.5 h-3.5" /> },
                  { id: 'digital_goods', label: isId ? 'Produk Digital' : 'Digital', icon: <Ticket className="w-3.5 h-3.5" /> },
                  { id: 'physical_goods', label: isId ? 'Barang' : 'Goods', icon: <Package className="w-3.5 h-3.5" /> },
                  { id: 'crypto', label: isId ? 'Kripto P2P' : 'Crypto', icon: <Coins className="w-3.5 h-3.5" /> }
                ] as const
              ).map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryFilter(cat.id as 'ALL' | RekberCategory)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                    selectedCategoryFilter === cat.id
                      ? 'bg-white text-black font-black shadow-sm'
                      : 'bg-[#151c27] text-slate-300 hover:text-white border border-[#212c3d]'
                  }`}
                >
                  {cat.icon}
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {/* Sub-filter row when Crypto P2P selected vs Universal */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {selectedCategoryFilter === 'crypto' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <div className="flex items-center bg-[#141c28] rounded-xl p-0.5 border border-[#223044]">
                    <button
                      type="button"
                      onClick={() => setTradeType('buy')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                        tradeType === 'buy' ? 'bg-emerald-500 text-black' : 'text-slate-400'
                      }`}
                    >
                      {isId ? 'Beli Kripto' : 'Buy Crypto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTradeType('sell')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                        tradeType === 'sell' ? 'bg-rose-500 text-white' : 'text-slate-400'
                      }`}
                    >
                      {isId ? 'Jual Kripto' : 'Sell Crypto'}
                    </button>
                  </div>
                  {['ALL', 'USDT', 'BROCK', 'ETH', 'BTC'].map(asset => (
                    <button
                      key={asset}
                      type="button"
                      onClick={() => setSelectedAsset(asset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        selectedAsset === asset
                          ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/40'
                          : 'bg-[#151c27] text-slate-400 border border-[#212c3d]'
                      }`}
                    >
                      {asset === 'ALL' ? (isId ? 'Semua Koin' : 'All Coins') : asset}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {offers.length}{' '}
                    {selectedCategoryFilter === 'digital_goods'
                      ? (isId ? 'Produk Digital Aktif' : 'Active Digital Listings')
                      : selectedCategoryFilter === 'account'
                      ? (isId ? 'Akun & Game Aktif' : 'Active Account Listings')
                      : selectedCategoryFilter === 'service'
                      ? (isId ? 'Jasa / Toko Aktif' : 'Active Service Listings')
                      : selectedCategoryFilter === 'physical_goods'
                      ? (isId ? 'Barang Aktif' : 'Active Goods Listings')
                      : (isId ? 'Toko & Penawaran Global Aktif' : 'Active Global Listings')}
                  </span>
                </div>
              )}

              <select
                value={selectedMethodFilter}
                onChange={e => setSelectedMethodFilter(e.target.value)}
                className="bg-[#151c27] border border-[#212c3d] text-[11px] font-semibold rounded-xl px-2.5 py-1.5 text-slate-200 outline-none focus:border-[#00f0ff]"
              >
                <option value="ALL">{isId ? 'Semua Pembayaran' : 'All Payments'}</option>
                <option value="wallet_escrow">{isId ? 'Brankas Dompet (Escrow Instan)' : 'Wallet Vault (Instant Escrow)'}</option>
                <option value="BCA">Bank BCA</option>
                <option value="Mandiri">Bank Mandiri</option>
                <option value="BRI">Bank BRI</option>
                <option value="DANA">DANA</option>
                <option value="GoPay">GoPay</option>
                <option value="QRIS">{isId ? 'QRIS Instan' : 'Instant QRIS'}</option>
              </select>
            </div>

            {/* Live Global Listings */}
            {offers.length === 0 ? (
              <div className="text-center py-12 px-4 bg-[#111722] rounded-2xl border border-dashed border-[#232f42] space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#1c2636] flex items-center justify-center mx-auto text-emerald-400">
                  <Store className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white">
                  {isId ? 'Belum Ada Toko / Penawaran di Kategori Ini' : 'No Matching Listings Yet'}
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {isId
                    ? 'Anda bisa membuka Toko / Jasa / Jual Akun agar terlihat di seluruh HP pengguna, atau buat Room Rekber 1-on-1 dengan Seller/Buyer pilihan Anda!'
                    : 'Open your own global Store/Service listing or create a direct 1-on-1 Escrow room!'}
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveMainTab('create_ad')}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-xs font-black text-black rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isId ? 'Buka Toko / Jasa' : 'Open Store / Service'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMainTab('custom_rekber')}
                    className="px-4 py-2 bg-[#1a2434] hover:bg-[#233045] text-xs font-bold text-[#00f0ff] border border-[#00f0ff]/30 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Handshake className="w-3.5 h-3.5" />
                    <span>{isId ? 'Buat Rekber Khusus' : 'Create Direct Escrow'}</span>
                  </button>
                  {(selectedCategoryFilter !== 'ALL' || selectedMethodFilter !== 'ALL' || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryFilter('ALL');
                        setSelectedAsset('ALL');
                        setSelectedMethodFilter('ALL');
                        setSearchQuery('');
                      }}
                      className="px-3 py-2 bg-[#151c27] text-xs font-bold text-slate-300 rounded-xl cursor-pointer"
                    >
                      {isId ? 'Reset Filter' : 'Reset Filters'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {offers.map(offer => {
                  const category: RekberCategory = offer.listingCategory || 'crypto';
                  const isUniversal = category !== 'crypto';
                  const catInfo = CATEGORY_META[category] || CATEGORY_META.account;
                  const isUserMaker = offer.creatorAddress.toLowerCase() === currentCleanAddress;
                  const storeTitle = offer.storeName || offer.creatorName;
                  const badge = offer.verificationBadge || getMerchantBadge(offer.creatorAddress, offer.isMerchant ? 'blue' : 'none');

                  return (
                    <div
                      key={offer.id}
                      className="p-3.5 sm:p-4 bg-[#121924] hover:bg-[#151f2d] border border-[#1e2838] hover:border-[#2d3a50] rounded-2xl transition-all space-y-3 shadow-sm"
                    >
                      {/* Top Header: Store & Category */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {offer.productImageUrl ? (
                            <img
                              src={offer.productImageUrl}
                              alt={offer.title || storeTitle}
                              className="w-12 h-12 rounded-xl object-cover border border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-emerald-500/20 border border-white/10 flex items-center justify-center font-black text-xs text-white shrink-0">
                              {storeTitle.slice(0, 2).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black border ${catInfo.badgeClass}`}>
                                {catInfo.icon}
                                <span>{isId ? catInfo.idLabel : catInfo.enLabel}</span>
                              </span>
                              <span className="text-xs font-extrabold text-white truncate">{storeTitle}</span>
                              <P2PVerifiedBadge badge={badge} size="sm" showText={false} />
                            </div>

                            {isUniversal && offer.title ? (
                              <h4 className="text-sm font-black text-white mt-0.5 leading-snug line-clamp-2">
                                {offer.title}
                              </h4>
                            ) : (
                              <div className="text-xs font-black text-emerald-400 mt-0.5">
                                {offer.type === 'sell' ? (isId ? 'Jual' : 'Sell') : isId ? 'Beli' : 'Buy'} {offer.cryptoSymbol} ({offer.availableAmount.toLocaleString('id-ID')})
                              </div>
                            )}

                            <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                              <span>
                                {offer.creatorOrdersCompleted || 0} {isId ? 'transaksi' : 'orders'}
                              </span>
                              <span>·</span>
                              <span className="text-emerald-400 font-bold">
                                {offer.creatorCompletionRate || 100}% {isId ? 'sukses' : 'success'}
                              </span>
                              {offer.warrantyHours ? (
                                <>
                                  <span>·</span>
                                  <span className="text-cyan-300 font-bold inline-flex items-center gap-1">
                                    <ShieldCheck className="w-3 h-3" />
                                    <span>
                                      {isId ? `Garansi ${offer.warrantyHours}j` : `${offer.warrantyHours}h Warranty`}
                                    </span>
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-[10px] text-slate-400">
                            {isUniversal
                              ? `${isId ? 'Per' : 'Per'} ${offer.unitLabel || 'Unit'}`
                              : isId
                              ? 'Harga/Unit'
                              : 'Price/Unit'}
                          </div>
                          <div className="text-sm sm:text-base font-black text-white font-mono">
                            {offer.escrowAsset === 'USDT'
                              ? `${offer.pricePerUnit.toLocaleString('en-US')} USDT`
                              : `IDR ${offer.pricePerUnit.toLocaleString('id-ID')}`}
                          </div>
                        </div>
                      </div>

                      {/* Universal Description & Deliverables */}
                      {isUniversal && (offer.description || offer.deliverables) && (
                        <div className="bg-[#0b0f16]/70 p-2.5 rounded-xl border border-[#1b2330] space-y-1 text-[11px]">
                          {offer.description && <p className="text-slate-300 line-clamp-2 leading-relaxed">{offer.description}</p>}
                          {offer.deliverables && (
                            <p className="text-cyan-300/90 font-semibold flex items-center gap-1">
                              <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {isId ? 'Yang didapat:' : 'Deliverables:'} {offer.deliverables}
                              </span>
                            </p>
                          )}
                        </div>
                      )}

                      {!isUniversal && (
                        <div className="grid grid-cols-2 gap-2 text-xs bg-[#0b0f16]/60 p-2.5 rounded-xl border border-[#1b2330]">
                          <div>
                            <span className="text-[10px] text-slate-400 block">{isId ? 'Tersedia:' : 'Available:'}</span>
                            <span className="font-bold text-slate-200 font-mono">
                              {offer.availableAmount.toLocaleString('id-ID')} {offer.cryptoSymbol}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">{isId ? 'Batas Order:' : 'Order Limits:'}</span>
                            <span className="font-bold text-slate-200 font-mono">
                              IDR {offer.minLimitFiat.toLocaleString('id-ID')} - {offer.maxLimitFiat.toLocaleString('id-ID')}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Footer: Payment badges + CTA */}
                      <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(offer.settlementMode === 'wallet_escrow' || offer.settlementMode === 'both' || isUniversal) && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>{isId ? 'Dompet Escrow' : 'Wallet Escrow'}</span>
                            </span>
                          )}
                          {(offer.paymentMethods || []).map(pm => (
                            <span
                              key={pm.id}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#18212e] text-slate-300 border border-[#232f42] flex items-center gap-1"
                            >
                              {pm.type === 'bank_transfer' ? (
                                <Building className="w-2.5 h-2.5 text-amber-400" />
                              ) : pm.type === 'qris' ? (
                                <QrCode className="w-2.5 h-2.5 text-rose-400" />
                              ) : (
                                <Smartphone className="w-2.5 h-2.5 text-cyan-400" />
                              )}
                              <span>{pm.name}</span>
                            </span>
                          ))}
                        </div>

                        <div>
                          {isUserMaker ? (
                            <button
                              type="button"
                              onClick={() => {
                                p2pService.deleteOffer(offer.id, userAddress);
                                loadData();
                                showToast({
                                  type: 'info',
                                  title: isId ? 'Iklan Dihapus' : 'Listing Removed',
                                  message: isId ? 'Toko/penawaran dinonaktifkan.' : 'Your listing has been deactivated.'
                                });
                              }}
                              className="px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer"
                            >
                              {isId ? 'Hapus Iklan' : 'Delete Listing'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleInitiateTrade(offer)}
                              className={`px-4 py-2 rounded-xl text-xs font-black transition-all shadow-md active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                                !isUniversal || offer.type === 'sell'
                                  ? 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20'
                                  : 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>
                                {isUniversal
                                  ? isId
                                    ? 'Beli via Rekber'
                                    : 'Buy via Escrow'
                                  : `${offer.type === 'sell' ? (isId ? 'Beli' : 'Buy') : isId ? 'Jual' : 'Sell'} ${offer.cryptoSymbol}`}
                              </span>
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

        {/* TAB 2: DIRECT 1-ON-1 REKBER KHUSUS (SELLER <-> BUYER DEAL + INVITE CODE) */}
        {activeMainTab === 'custom_rekber' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Join Existing Room Card */}
            <div className="p-4 bg-gradient-to-r from-[#11222d] to-[#111926] border border-[#00f0ff]/30 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-white">
                <KeyRound className="w-4 h-4 text-[#00f0ff]" />
                <span>{isId ? 'Gabung Room Rekber Pakai Kode Undangan' : 'Join Escrow Room via Invite Code'}</span>
              </div>
              <p className="text-[11px] text-slate-300">
                {isId
                  ? 'Sudah punya kesepakatan dengan Penjual/Pembeli di WhatsApp/Telegram? Masukkan Kode Rekber (misal: RKB-9A4B2C) untuk masuk ke room yang sama.'
                  : 'Got an invite code from your Seller/Buyer? Enter it below to join the shared Escrow Room.'}
              </p>
              <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={e => setJoinCodeInput(e.target.value)}
                  placeholder={isId ? 'Contoh: RKB-8F42A1' : 'Example: RKB-8F42A1'}
                  className="flex-1 bg-[#0b1018] border border-[#243247] rounded-xl px-3 py-2.5 text-xs font-mono uppercase text-white outline-none focus:border-[#00f0ff]"
                />
                <button
                  type="submit"
                  disabled={isJoiningCode}
                  className="px-4 py-2.5 bg-[#00f0ff] hover:bg-cyan-300 text-black font-black text-xs rounded-xl transition-all cursor-pointer shrink-0"
                >
                  {isJoiningCode ? (isId ? 'Memuat...' : 'Loading...') : isId ? 'Masuk Room' : 'Join Room'}
                </button>
              </form>
            </div>

            {/* Create Direct 1-on-1 Rekber Deal */}
            <form onSubmit={handleCreateDirectRekber} className="p-4 bg-[#121924] border border-[#1e2838] rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Handshake className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h3 className="text-sm font-black text-white truncate">
                    {isId ? 'Buat Transaksi Rekber Baru (Seller / Buyer)' : 'Create 1-on-1 Direct Escrow Deal'}
                  </h3>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  {isId ? `Biaya ${p2pService.getRekberFeePercent()}%` : `Fee ${p2pService.getRekberFeePercent()}%`}
                </span>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                {isId
                  ? 'Amankan jual-beli akun game, akun sosmed, jasa freelance, atau barang apapun dengan lawan transaksi pilihan Anda. Dana ditahan di Brankas Escrow hingga pembeli mengonfirmasi akun/hasil sudah sesuai.'
                  : 'Protect game account trades, freelance services, or physical goods with any counterparty. Funds are held safely in Escrow until the buyer confirms delivery.'}
              </p>

              {/* My Role */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRekberForm(p => ({ ...p, creatorRole: 'seller' }))}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    rekberForm.creatorRole === 'seller'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-[#151c27] text-slate-400 border-[#212c3d]'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isId ? 'Saya Penjual (Jual)' : "I'm Seller"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRekberForm(p => ({ ...p, creatorRole: 'buyer' }))}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    rekberForm.creatorRole === 'buyer'
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                      : 'bg-[#151c27] text-slate-400 border-[#212c3d]'
                  }`}
                >
                  <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isId ? 'Saya Pembeli (Beli)' : "I'm Buyer"}</span>
                </button>
              </div>

              {/* Category & Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">
                    {isId ? 'Kategori Transaksi' : 'Deal Category'}
                  </label>
                  <select
                    value={rekberForm.category}
                    onChange={e => setRekberForm(p => ({ ...p, category: e.target.value as RekberCategory }))}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                  >
                    <option value="account">{isId ? 'Akun Game / Sosmed / Email' : 'Game / Social / Email Account'}</option>
                    <option value="service">{isId ? 'Jasa Desain / Coding / Joki' : 'Freelance / Design / Coding Service'}</option>
                    <option value="digital_goods">{isId ? 'Produk Digital / Voucher' : 'Digital Goods / Vouchers'}</option>
                    <option value="physical_goods">{isId ? 'Barang Fisik / Elektronik' : 'Physical Goods / Electronics'}</option>
                    <option value="custom_rekber">{isId ? 'Transaksi Rekber Lainnya' : 'Other Direct Escrow Deal'}</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">
                    {isId ? 'Wallet Lawan Transaksi (Opsional)' : 'Counterparty Wallet (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={rekberForm.counterpartyAddress}
                    onChange={e => setRekberForm(p => ({ ...p, counterpartyAddress: e.target.value }))}
                    placeholder={isId ? 'Kosongkan untuk pakai Kode Undangan' : 'Leave blank to use Invite Code'}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-mono text-white outline-none focus:border-[#00f0ff]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  {isId ? 'Judul Item / Akun / Jasa *' : 'Item / Account / Service Title *'}
                </label>
                <input
                  type="text"
                  value={rekberForm.title}
                  onChange={e => setRekberForm(p => ({ ...p, title: e.target.value }))}
                  placeholder={isId ? 'Contoh: Akun MLBB Glory 90 Skin Collector / Jasa Buat Bot Trading' : 'Example: Gaming Account / Web Development Service'}
                  className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  {isId ? 'Data yang Diserahkan & Syarat Garansi' : 'Deliverables & Warranty Terms'}
                </label>
                <input
                  type="text"
                  value={rekberForm.deliverables}
                  onChange={e => setRekberForm(p => ({ ...p, deliverables: e.target.value }))}
                  placeholder={isId ? 'Misal: Email utama + Password + Lepas All Bind, garansi 24 jam' : 'e.g., Full credentials + recovery email, 24h warranty'}
                  className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                />
              </div>

              {/* Price, Currency, Warranty */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-1">
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {isId ? 'Mata Uang' : 'Currency'}
                  </label>
                  <select
                    value={rekberForm.currency}
                    onChange={e => setRekberForm(p => ({ ...p, currency: e.target.value as 'IDR' | 'USDT' }))}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none"
                  >
                    <option value="IDR">IDR (Rupiah)</option>
                    <option value="USDT">USDT</option>
                  </select>
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {isId ? 'Harga Deal *' : 'Deal Price *'}
                  </label>
                  <input
                    type="number"
                    value={rekberForm.priceAmount}
                    onChange={e => setRekberForm(p => ({ ...p, priceAmount: e.target.value }))}
                    placeholder={rekberForm.currency === 'IDR' ? '250000' : '25'}
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                  />
                </div>
                <div className="col-span-1">
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {isId ? 'Masa Cek (Jam)' : 'Check Window (Hrs)'}
                  </label>
                  <input
                    type="number"
                    value={rekberForm.warrantyHours}
                    onChange={e => setRekberForm(p => ({ ...p, warrantyHours: e.target.value }))}
                    placeholder="24"
                    className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none"
                  />
                </div>
              </div>

              {/* Settlement Method */}
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1.5">
                  {isId ? 'Metode Penguncian Dana Escrow' : 'Escrow Funding Method'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRekberForm(p => ({ ...p, settlementMode: 'wallet_escrow' }))}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                      rekberForm.settlementMode === 'wallet_escrow'
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                        : 'bg-[#151c27] border-[#212c3d] text-slate-400'
                    }`}
                  >
                    <div className="font-black flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isId ? 'Saldo Dompet BaseRocky' : 'BaseRocky Wallet Balance'}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {isId ? 'Otomatis kunci & cairkan saldo IDR/USDT' : 'Auto-lock & release IDR/USDT balance'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRekberForm(p => ({ ...p, settlementMode: 'manual_transfer' }))}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                      rekberForm.settlementMode === 'manual_transfer'
                        ? 'bg-[#00f0ff]/15 border-[#00f0ff]/50 text-white'
                        : 'bg-[#151c27] border-[#212c3d] text-slate-400'
                    }`}
                  >
                    <div className="font-black flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isId ? 'Transfer Bank / QRIS' : 'Bank Transfer / QRIS'}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {isId ? 'Unggah bukti transfer & mediasi admin' : 'Upload transfer proof with admin mediation'}
                    </div>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-gradient-to-r from-emerald-500 to-cyan-400 hover:from-emerald-400 hover:to-cyan-300 text-black font-black text-xs rounded-xl transition-all shadow-lg active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? isId
                      ? 'Membuat Room...'
                      : 'Creating Room...'
                    : isId
                    ? 'Buat Room Rekber & Dapatkan Kode'
                    : 'Create Escrow Room & Get Invite Code'}
                </span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: MY ORDERS & REKBER ROOMS */}
        {activeMainTab === 'my_orders' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {isId ? 'Riwayat Transaksi & Room Rekber Anda' : 'Your Escrow & P2P Orders'}
              </h3>
              <span className="text-xs text-slate-500">
                {orders.length} {isId ? 'transaksi' : 'orders'}
              </span>
            </div>

            {orders.length === 0 ? (
              <div className="text-center py-14 px-4 bg-[#111722] rounded-2xl border border-dashed border-[#232f42] space-y-2.5">
                <Clock className="w-8 h-8 text-slate-500 mx-auto" />
                <h4 className="text-sm font-bold text-white">
                  {isId ? 'Belum Ada Transaksi Rekber' : 'No Escrow Orders Yet'}
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {isId
                    ? 'Pilih produk/jasa di Etalase Global atau buat Transaksi Rekber Khusus 1-on-1 untuk bertransaksi dengan perlindungan Escrow.'
                    : 'Pick a listing in the Marketplace or create a 1-on-1 Direct Escrow deal to trade safely.'}
                </p>
              </div>
            ) : (
              orders.map(ord => {
                const isBuyer = ord.buyerAddress.toLowerCase() === currentCleanAddress;
                const cat = ord.listingCategory || 'crypto';
                const catMeta = CATEGORY_META[cat] || CATEGORY_META.crypto;
                const statusMap: Record<string, { cls: string; lbl: string }> = {
                  completed: {
                    cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
                    lbl: isId ? 'Selesai & Cair' : 'Completed & Released'
                  },
                  pending_payment: {
                    cls: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
                    lbl: isId ? 'Menunggu Dana' : 'Awaiting Funds'
                  },
                  paid_pending_release: {
                    cls: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
                    lbl:
                      cat === 'crypto'
                        ? isId
                          ? 'Menunggu Lepas Kripto'
                          : 'Awaiting Crypto Release'
                        : isId
                        ? 'Dana Aman (Tunggu Kirim)'
                        : 'Funded (Awaiting Delivery)'
                  },
                  delivered_pending_inspection: {
                    cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
                    lbl: isId ? 'Dikirim · Pembeli Cek' : 'Delivered · Inspecting'
                  },
                  disputed: {
                    cls: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
                    lbl: isId ? 'Mediasi Admin' : 'Under Mediation'
                  },
                  cancelled: {
                    cls: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
                    lbl: isId ? 'Dibatalkan' : 'Cancelled'
                  }
                };
                const st = statusMap[ord.status] || statusMap.pending_payment;

                return (
                  <div
                    key={ord.id}
                    onClick={() => {
                      setSelectedOrder(ord);
                      setRoomMobileTab('escrow');
                      setConfirmReleasePrompt(false);
                    }}
                    className="p-3.5 bg-[#121924] hover:bg-[#16202e] border border-[#1e2838] hover:border-[#2b394f] rounded-2xl transition-all cursor-pointer space-y-2 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full border ${catMeta.badgeClass}`}>
                          {catMeta.icon}
                          <span>{isId ? catMeta.idLabel : catMeta.enLabel}</span>
                        </span>
                        <span className="text-xs font-mono font-bold text-white">{ord.orderNumber}</span>
                        {ord.customInviteCode && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#182232] text-cyan-300">
                            {ord.customInviteCode}
                          </span>
                        )}
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${st.cls}`}>{st.lbl}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {ord.orderTitle || `${ord.takerType === 'buy' ? (isId ? 'Beli' : 'Buy') : isId ? 'Jual' : 'Sell'} ${ord.cryptoSymbol}`}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isId ? 'Peran Anda:' : 'Your Role:'}{' '}
                          <strong className="text-slate-200">{isBuyer ? (isId ? 'Pembeli' : 'Buyer') : isId ? 'Penjual' : 'Seller'}</strong> ·{' '}
                          {isId ? 'Mitra:' : 'Partner:'} {isBuyer ? ord.sellerName : ord.buyerName}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-black text-emerald-400 text-sm">
                          {ord.escrowCurrency === 'USDT'
                            ? `${ord.cryptoAmount} USDT`
                            : `IDR ${ord.fiatAmount.toLocaleString('id-ID')}`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 4: BUKA TOKO / PASANG IKLAN GLOBAL */}
        {activeMainTab === 'create_ad' && (
          <form onSubmit={handleSaveNewAd} className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-200">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <span className="font-extrabold text-white block">
                  {isId ? 'Etalase Toko & Jasa Global BaseRocky' : 'BaseRocky Global Store & Services Marketplace'}
                </span>
                <span className="text-[11px] text-emerald-200/85">
                  {isId
                    ? 'Semua toko, akun, jasa, dan produk digital yang Anda posting otomatis terlihat secara global di seluruh HP pengguna BaseRocky.'
                    : 'Every store, account, service, or digital item you post syncs globally across all BaseRocky user devices.'}
                </span>
              </div>
            </div>

            {adForm.listingCategory === 'crypto' && p2pWhitelistOnly && !isCurrentWalletWhitelisted && (
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/40 rounded-2xl flex items-start gap-2.5 text-xs text-amber-200">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-black text-white block">
                    {isId ? 'Khusus Kategori Kripto P2P Memerlukan Whitelist' : 'Crypto P2P Category Requires Whitelist'}
                  </span>
                  <span className="text-[11px] text-amber-200/80">
                    {isId
                      ? 'Admin mengaktifkan whitelist untuk iklan penukaran Kripto. Anda tetap bebas memilih kategori Akun & Game, Jasa, Produk Digital, atau Barang di bawah!'
                      : 'Admin enabled whitelist for Crypto exchange ads. You can still freely publish Accounts, Services, Digital Goods, or Physical Goods below!'}
                  </span>
                </div>
              </div>
            )}

            <div className="bg-[#121924] p-4 rounded-2xl border border-[#1e2838] space-y-3.5">
              {/* Category Selector */}
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1.5">
                  {isId ? 'Pilih Kategori Toko / Penawaran' : 'Select Store / Listing Category'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'account', label: isId ? 'Akun & Game' : 'Accounts & Gaming', unit: isId ? 'Akun' : 'Account', icon: <Gamepad2 className="w-3.5 h-3.5" /> },
                      { id: 'service', label: isId ? 'Jasa / Skill' : 'Services / Skill', unit: isId ? 'Paket Jasa' : 'Service Pack', icon: <Wrench className="w-3.5 h-3.5" /> },
                      { id: 'digital_goods', label: isId ? 'Produk Digital' : 'Digital Goods', unit: isId ? 'Voucher/File' : 'Voucher/File', icon: <Ticket className="w-3.5 h-3.5" /> },
                      { id: 'physical_goods', label: isId ? 'Barang / Toko' : 'Physical Goods', unit: 'Unit', icon: <Package className="w-3.5 h-3.5" /> },
                      { id: 'crypto', label: isId ? 'Kripto P2P' : 'Crypto P2P', unit: 'USDT', icon: <Coins className="w-3.5 h-3.5" /> }
                    ] as const
                  ).map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setAdForm(prev => ({ ...prev, listingCategory: c.id, unitLabel: c.unit }))}
                      className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        adForm.listingCategory === c.id
                          ? 'bg-[#00f0ff]/20 text-[#00f0ff] border-[#00f0ff]/60'
                          : 'bg-[#151c27] text-slate-300 border-[#212c3d] hover:text-white'
                      }`}
                    >
                      {c.icon}
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Store Name */}
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  {isId ? 'Nama Toko / Merchant Anda (Terlihat Global)' : 'Your Store / Merchant Name (Visible Globally)'}
                </label>
                <input
                  type="text"
                  value={merchantNameInput}
                  onChange={e => setMerchantNameInput(e.target.value)}
                  placeholder={isId ? 'Contoh: Sultan Account Store / Jasa Coding Pro' : 'Example: Pro Digital Store / Dev Studio'}
                  className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                />
              </div>

              {adForm.listingCategory === 'crypto' ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAdForm(prev => ({ ...prev, type: 'sell' }))}
                      className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        adForm.type === 'sell'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                          : 'bg-[#151c27] text-slate-400 border-[#212c3d]'
                      }`}
                    >
                      {isId ? 'Saya Jual Kripto' : 'I Sell Crypto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdForm(prev => ({ ...prev, type: 'buy' }))}
                      className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        adForm.type === 'buy'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                          : 'bg-[#151c27] text-slate-400 border-[#212c3d]'
                      }`}
                    >
                      {isId ? 'Saya Beli Kripto' : 'I Buy Crypto'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">
                        {isId ? 'Aset Kripto' : 'Crypto Asset'}
                      </label>
                      <select
                        value={adForm.cryptoAsset}
                        onChange={e => setAdForm(prev => ({ ...prev, cryptoAsset: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white"
                      >
                        <option value="USDT">USDT</option>
                        <option value="BROCK">BROCK</option>
                        <option value="ETH">ETH</option>
                        <option value="BTC">BTC</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">
                        {isId ? 'Harga/Unit (IDR)' : 'Price/Unit (IDR)'}
                      </label>
                      <input
                        type="number"
                        value={adForm.pricePerUnit}
                        onChange={e => setAdForm(prev => ({ ...prev, pricePerUnit: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">{isId ? 'Stok Koin' : 'Supply'}</label>
                      <input
                        type="number"
                        value={adForm.availableAmount}
                        onChange={e => setAdForm(prev => ({ ...prev, availableAmount: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">Min Order (IDR)</label>
                      <input
                        type="number"
                        value={adForm.minLimitFiat}
                        onChange={e => setAdForm(prev => ({ ...prev, minLimitFiat: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">Max Order (IDR)</label>
                      <input
                        type="number"
                        value={adForm.maxLimitFiat}
                        onChange={e => setAdForm(prev => ({ ...prev, maxLimitFiat: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Universal Store / Service / Account Fields */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      {isId ? 'Judul Akun / Jasa / Produk *' : 'Account / Service / Product Title *'}
                    </label>
                    <input
                      type="text"
                      value={adForm.title}
                      onChange={e => setAdForm(prev => ({ ...prev, title: e.target.value }))}
                      placeholder={isId ? 'Contoh: Jual Akun Free Fire Old Sultan / Jasa Edit Video Reels' : 'Example: Verified Game Account / Custom Video Editing'}
                      className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      {isId ? 'Deskripsi Lengkap' : 'Full Description'}
                    </label>
                    <textarea
                      rows={2}
                      value={adForm.description}
                      onChange={e => setAdForm(prev => ({ ...prev, description: e.target.value }))}
                      placeholder={isId ? 'Jelaskan spesifikasi akun, keunggulan jasa, waktu pengerjaan, dll...' : 'Describe item specs, delivery SLA, or service scope...'}
                      className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl p-2.5 text-xs text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      {isId ? 'Yang Akan Diterima Pembeli (Deliverables)' : 'Deliverables (What Buyer Receives)'}
                    </label>
                    <input
                      type="text"
                      value={adForm.deliverables}
                      onChange={e => setAdForm(prev => ({ ...prev, deliverables: e.target.value }))}
                      placeholder={isId ? 'Contoh: Email + Password + Data Pemulihan Penuh / Source Code' : 'Example: Full email + password + recovery data / source code'}
                      className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">{isId ? 'Mata Uang Harga' : 'Currency'}</label>
                      <select
                        value={adForm.escrowAsset}
                        onChange={e => setAdForm(prev => ({ ...prev, escrowAsset: e.target.value as 'IDR' | 'USDT' }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2 py-2 text-xs font-bold text-white"
                      >
                        <option value="IDR">IDR (Rupiah)</option>
                        <option value="USDT">USDT</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">{isId ? 'Harga' : 'Price'}</label>
                      <input
                        type="number"
                        value={adForm.pricePerUnit}
                        onChange={e => setAdForm(prev => ({ ...prev, pricePerUnit: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">{isId ? 'Stok Tersedia' : 'Stock'}</label>
                      <input
                        type="number"
                        value={adForm.availableAmount}
                        onChange={e => setAdForm(prev => ({ ...prev, availableAmount: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">{isId ? 'Garansi (Jam)' : 'Warranty (Hrs)'}</label>
                      <input
                        type="number"
                        value={adForm.warrantyHours}
                        onChange={e => setAdForm(prev => ({ ...prev, warrantyHours: e.target.value }))}
                        className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                      />
                    </div>
                  </div>

                  {/* Product Thumbnail Upload */}
                  <div className="flex items-center justify-between gap-3 p-2.5 bg-[#0f1520] border border-[#1e293b] rounded-xl">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {adForm.productImageUrl ? (
                        <img
                          src={adForm.productImageUrl}
                          alt="Preview"
                          className="w-10 h-10 rounded-lg object-cover border border-white/15"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#182232] flex items-center justify-center text-slate-400">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      )}
                      <div className="text-[11px] truncate">
                        <span className="font-bold text-white block">
                          {isId ? 'Foto Etalase / Screenshot Akun (Opsional)' : 'Store Thumbnail / Screenshot (Optional)'}
                        </span>
                        <span className="text-slate-400 text-[10px]">
                          {isId ? 'Terlihat oleh seluruh pengguna' : 'Visible to all marketplace users'}
                        </span>
                      </div>
                    </div>
                    <label className="px-3 py-1.5 rounded-lg bg-[#1c2738] hover:bg-[#25344a] text-cyan-300 text-xs font-bold cursor-pointer shrink-0">
                      <span>
                        {adForm.productImageUrl
                          ? isId
                            ? 'Ganti Foto'
                            : 'Change Photo'
                          : isId
                          ? 'Unggah Foto'
                          : 'Upload Photo'}
                      </span>
                      <input type="file" accept="image/*" onChange={handleProductImageUpload} className="hidden" />
                    </label>
                  </div>

                  {/* Settlement mode choice */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      {isId ? 'Metode Pembayaran yang Diterima' : 'Accepted Payment Methods'}
                    </label>
                    <select
                      value={adForm.settlementMode}
                      onChange={e => setAdForm(prev => ({ ...prev, settlementMode: e.target.value as RekberSettlementOption }))}
                      className="w-full bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs font-bold text-white"
                    >
                      <option value="both">
                        {isId ? 'Saldo Dompet Escrow + Transfer Bank / QRIS (Disarankan)' : 'Wallet Escrow Balance + Bank / QRIS (Recommended)'}
                      </option>
                      <option value="wallet_escrow">
                        {isId ? 'Khusus Saldo Dompet Escrow (Otomatis Cair ke Dompet)' : 'Wallet Escrow Balance Only (Auto Settlement)'}
                      </option>
                      <option value="manual_transfer">
                        {isId ? 'Khusus Transfer Bank / E-Wallet / QRIS Manual' : 'Manual Bank Transfer / E-Wallet / QRIS Only'}
                      </option>
                    </select>
                  </div>
                </>
              )}

              {/* Bank & E-Wallet Builder */}
              {(adForm.listingCategory === 'crypto' || adForm.settlementMode !== 'wallet_escrow') && (
                <div className="p-3.5 bg-[#0f1520] border border-[#1e293b] rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isId ? 'Rekening Bank / E-Wallet Penjual' : 'Seller Bank / E-Wallet Accounts'}</span>
                    </label>
                    <span className="text-[10px] text-cyan-400 font-bold">
                      {adForm.paymentMethods.length} {isId ? 'Metode' : 'Methods'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#161f2e] rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setPmMethodType('bank_transfer');
                        setPmProviderName('BCA');
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        pmMethodType === 'bank_transfer' ? 'bg-amber-500 text-black' : 'text-slate-400'
                      }`}
                    >
                      {isId ? 'Bank' : 'Bank'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPmMethodType('e_wallet');
                        setPmProviderName('DANA');
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        pmMethodType === 'e_wallet' ? 'bg-cyan-500 text-black' : 'text-slate-400'
                      }`}
                    >
                      E-Wallet
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPmMethodType('qris');
                        setPmProviderName('QRIS All Payment');
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        pmMethodType === 'qris' ? 'bg-emerald-500 text-black' : 'text-slate-400'
                      }`}
                    >
                      QRIS
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={pmProviderName}
                      onChange={e => setPmProviderName(e.target.value)}
                      className="bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                    >
                      {pmMethodType === 'bank_transfer' ? (
                        <>
                          <option value="BCA">BCA</option>
                          <option value="Mandiri">Mandiri</option>
                          <option value="BRI">BRI</option>
                          <option value="BNI">BNI</option>
                          <option value="Seabank">SeaBank</option>
                          <option value="Jago">Bank Jago</option>
                          <option value="LAINNYA">{isId ? 'Lainnya' : 'Other'}</option>
                        </>
                      ) : pmMethodType === 'e_wallet' ? (
                        <>
                          <option value="DANA">DANA</option>
                          <option value="GoPay">GoPay</option>
                          <option value="OVO">OVO</option>
                          <option value="ShopeePay">ShopeePay</option>
                        </>
                      ) : (
                        <option value="QRIS All Payment">QRIS All Payment</option>
                      )}
                    </select>
                    <input
                      type="text"
                      value={pmAccountNumber}
                      onChange={e => setPmAccountNumber(e.target.value)}
                      placeholder={isId ? 'No. Rekening / HP' : 'Account / Phone No.'}
                      className="bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs font-mono text-white"
                    />
                    <input
                      type="text"
                      value={pmAccountHolder}
                      onChange={e => setPmAccountHolder(e.target.value)}
                      placeholder={isId ? 'Atas Nama' : 'Account Holder'}
                      className="bg-[#151c27] border border-[#212c3d] rounded-xl px-2.5 py-2 text-xs text-white"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleAddPaymentMethod}
                    className="w-full py-2 bg-[#1c2738] hover:bg-[#25344a] text-cyan-300 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isId ? 'Tambahkan Rekening Ini' : 'Add Payment Account'}</span>
                  </button>

                  {adForm.paymentMethods.length > 0 && (
                    <div className="space-y-1.5">
                      {adForm.paymentMethods.map(pm => (
                        <div
                          key={pm.id}
                          className="p-2 rounded-xl bg-[#141c28] border border-[#212d3e] flex items-center justify-between text-xs"
                        >
                          <span>
                            <strong>{pm.name}</strong> · <span className="font-mono text-cyan-300">{pm.accountNumber}</span> ({pm.accountHolder})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePaymentMethod(pm.id)}
                            className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || (adForm.listingCategory === 'crypto' && p2pWhitelistOnly && !isCurrentWalletWhitelisted)}
                className="w-full py-3.5 bg-gradient-to-r from-[#00f0ff] to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-black font-black text-xs rounded-xl transition-all shadow-lg active:scale-95 cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                <Rocket className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? isId
                      ? 'Mempublikasikan ke Server Global...'
                      : 'Publishing Globally...'
                    : isId
                    ? 'Publikasikan ke Seluruh HP Pengguna'
                    : 'Publish Globally Across All Devices'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* ORDER CHECKOUT MODAL */}
        {activeOfferForTrade && (
          <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-sm p-3 sm:p-4 flex items-center justify-center animate-fade-in">
            <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#101622] border border-[#202c3e] rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#1b2535] pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400">
                      {(activeOfferForTrade.listingCategory || 'crypto') !== 'crypto'
                        ? isId
                          ? 'REKBER ESCROW'
                          : 'ESCROW DEAL'
                        : 'P2P CRYPTO'}
                    </span>
                    <span className="text-xs text-slate-300 font-bold truncate">
                      {activeOfferForTrade.storeName || activeOfferForTrade.creatorName}
                    </span>
                  </div>
                  {activeOfferForTrade.title && (
                    <h4 className="text-sm font-black text-white mt-1 truncate">{activeOfferForTrade.title}</h4>
                  )}
                </div>
                <button type="button" onClick={() => setActiveOfferForTrade(null)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {(activeOfferForTrade.listingCategory || 'crypto') !== 'crypto' ? (
                <>
                  <div className="flex items-center justify-between bg-[#151d2a] p-3 rounded-xl border border-[#222e42] text-xs">
                    <span className="text-slate-400">
                      {isId ? 'Jumlah Order' : 'Order Qty'} ({activeOfferForTrade.unitLabel || 'Unit'}):
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCheckoutQty(q => Math.max(1, q - 1))}
                        className="w-7 h-7 rounded-lg bg-[#1d2738] font-bold text-white cursor-pointer"
                      >
                        -
                      </button>
                      <span className="font-mono font-black text-white px-2">{checkoutQty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckoutQty(q => Math.min(Math.max(1, activeOfferForTrade.availableAmount), q + 1))
                        }
                        className="w-7 h-7 rounded-lg bg-[#1d2738] font-bold text-white cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between bg-[#151d2a] p-3 rounded-xl border border-[#222e42] text-xs">
                    <span className="text-slate-400">{isId ? 'Total Escrow:' : 'Escrow Total:'}</span>
                    <span className="font-mono font-black text-emerald-400 text-sm">
                      {activeOfferForTrade.escrowAsset === 'USDT'
                        ? `${(activeOfferForTrade.pricePerUnit * checkoutQty).toLocaleString('en-US')} USDT`
                        : `IDR ${(activeOfferForTrade.pricePerUnit * checkoutQty).toLocaleString('id-ID')}`}
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1.5">
                      {isId ? 'Pilih Metode Escrow:' : 'Choose Escrow Method:'}
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {(activeOfferForTrade.settlementMode === 'wallet_escrow' ||
                        activeOfferForTrade.settlementMode === 'both' ||
                        !activeOfferForTrade.settlementMode) && (
                        <button
                          type="button"
                          onClick={() => setCheckoutSettlementMode('wallet_escrow')}
                          className={`p-3 rounded-xl border text-left text-xs cursor-pointer ${
                            checkoutSettlementMode === 'wallet_escrow'
                              ? 'bg-emerald-500/15 border-emerald-500 text-white'
                              : 'bg-[#151d2a] border-[#222e42] text-slate-300'
                          }`}
                        >
                          <div className="font-black flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span>
                                {isId ? 'Saldo Dompet BaseRocky' : 'BaseRocky Wallet'} ({activeOfferForTrade.escrowAsset || 'IDR'})
                              </span>
                            </span>
                            <span className="text-[10px] text-emerald-300 font-mono shrink-0">
                              {isId ? 'Saldo:' : 'Bal:'}{' '}
                              {activeOfferForTrade.escrowAsset === 'USDT'
                                ? `${walletBalances.usdt.toFixed(2)} USDT`
                                : `IDR ${Math.floor(walletBalances.idr).toLocaleString('id-ID')}`}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {isId
                              ? 'Dana dikunci di brankas server & otomatis cair ke Penjual setelah Anda konfirmasi item diterima.'
                              : 'Funds lock securely in server Escrow and release to Seller only after you confirm delivery.'}
                          </p>
                        </button>
                      )}

                      {(activeOfferForTrade.settlementMode === 'manual_transfer' ||
                        activeOfferForTrade.settlementMode === 'both' ||
                        activeOfferForTrade.paymentMethods.length > 0) && (
                        <button
                          type="button"
                          onClick={() => setCheckoutSettlementMode('manual_transfer')}
                          className={`p-3 rounded-xl border text-left text-xs cursor-pointer ${
                            checkoutSettlementMode === 'manual_transfer'
                              ? 'bg-[#00f0ff]/15 border-[#00f0ff] text-white'
                              : 'bg-[#151d2a] border-[#222e42] text-slate-300'
                          }`}
                        >
                          <div className="font-black flex items-center gap-1.5">
                            <Building className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>{isId ? 'Transfer Bank / E-Wallet / QRIS' : 'Bank Transfer / E-Wallet / QRIS'}</span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">
                            {isId
                              ? 'Transfer manual + unggah bukti dengan mediasi Rekber BaseRocky.'
                              : 'Manual transfer + proof upload backed by BaseRocky Mediation.'}
                          </p>
                        </button>
                      )}
                    </div>
                  </div>

                  {checkoutSettlementMode === 'manual_transfer' && activeOfferForTrade.paymentMethods.length > 0 && (
                    <div className="space-y-1.5 max-h-28 overflow-y-auto">
                      {activeOfferForTrade.paymentMethods.map(pm => (
                        <div
                          key={pm.id}
                          onClick={() => setSelectedPaymentMethod(pm)}
                          className={`p-2 rounded-xl border text-xs cursor-pointer flex items-center justify-between ${
                            selectedPaymentMethod?.id === pm.id
                              ? 'bg-[#00f0ff]/10 border-[#00f0ff] text-white'
                              : 'bg-[#151d2a] border-[#222e42] text-slate-300'
                          }`}
                        >
                          <span className="font-bold">{pm.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{pm.accountHolder}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {checkoutSettlementMode === 'manual_transfer' && activeOfferForTrade.paymentMethods.length === 0 && (
                    <div className="p-2.5 rounded-xl bg-[#131d2b] border border-cyan-500/25 text-[11px] text-cyan-200 space-y-1">
                      <div className="font-bold text-white">
                        {isId ? 'Tujuan Pembayaran Resmi Escrow Tersedia:' : 'Official Escrow Payment Channels Ready:'}
                      </div>
                      <div className="text-slate-300 space-y-0.5 text-[10px]">
                        {escrowPaymentConfig.bankName && escrowPaymentConfig.bankAccountNumber && (
                          <div>• Bank: <strong>{escrowPaymentConfig.bankName}</strong> — <span className="font-mono text-cyan-300">{escrowPaymentConfig.bankAccountNumber}</span> ({escrowPaymentConfig.bankAccountHolder})</div>
                        )}
                        {escrowPaymentConfig.ewalletProvider && escrowPaymentConfig.ewalletNumber && (
                          <div>• E-Wallet: <strong>{escrowPaymentConfig.ewalletProvider}</strong> — <span className="font-mono text-cyan-300">{escrowPaymentConfig.ewalletNumber}</span></div>
                        )}
                        {(escrowPaymentConfig.qrisImageUrl || escrowPaymentConfig.qrisPayload) && (
                          <div>• QRIS Resmi: <strong>{escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow'}</strong></div>
                        )}
                        {escrowPaymentConfig.escrowWalletAddress && (
                          <div className="truncate">• Wallet Escrow: <span className="font-mono text-emerald-300">{escrowPaymentConfig.escrowWalletAddress}</span></div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#121a26] border border-[#1f2c3f] text-[11px]">
                    <span className="text-slate-400">{isId ? 'Biaya Layanan Rekber:' : 'Escrow Service Fee:'}</span>
                    <span className="font-bold text-emerald-400">
                      {activeRekberFeePercent > 0 ? `${activeRekberFeePercent}%` : isId ? 'Gratis (0%)' : 'Free (0%)'}
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      {isId ? 'Catatan untuk Penjual (Opsional)' : 'Note for Seller (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={checkoutNote}
                      onChange={e => setCheckoutNote(e.target.value)}
                      placeholder={isId ? 'Misal: Email penerima / target ID akun / permintaan khusus' : 'e.g., Recipient email / target ID / special request'}
                      className="w-full bg-[#151d2a] border border-[#222e42] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* Crypto P2P Inputs */}
                  <div className="flex items-center justify-between bg-[#151d2a] p-3 rounded-xl border border-[#222e42] text-xs">
                    <span className="text-slate-400">{isId ? 'Harga Kesepakatan:' : 'Deal Price:'}</span>
                    <span className="font-mono font-black text-white">
                      IDR {activeOfferForTrade.pricePerUnit.toLocaleString('id-ID')} / {activeOfferForTrade.cryptoSymbol}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">
                        {isId ? 'Jumlah Rupiah (IDR):' : 'Fiat Amount (IDR):'}
                      </label>
                      <input
                        type="text"
                        value={tradeFiatInput}
                        onChange={e => handleFiatInputChange(e.target.value)}
                        className="w-full bg-[#151d2a] border border-[#222e42] rounded-xl px-3 py-2.5 text-xs font-black text-white font-mono outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-300 block mb-1">
                        {isId ? 'Jumlah' : 'Amount'} {activeOfferForTrade.cryptoSymbol}:
                      </label>
                      <input
                        type="text"
                        value={tradeCryptoInput}
                        onChange={e => handleCryptoInputChange(e.target.value)}
                        className="w-full bg-[#151d2a] border border-[#222e42] rounded-xl px-3 py-2.5 text-xs font-black text-white font-mono outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmOrder}
                className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-xs rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {isSubmitting
                    ? isId
                      ? 'Membuat Room...'
                      : 'Opening Room...'
                    : isId
                    ? 'Buka Room Rekber & Lanjut Pembayaran'
                    : 'Open Escrow Room & Continue'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE ORDER DETAIL & REKBER ESCROW ROOM */}
        {selectedOrder && (
          <div className="absolute inset-0 z-30 bg-[#090d14] flex flex-col animate-fade-in">
            {/* Room Header */}
            <div className="px-3 py-2.5 sm:px-4 sm:py-3 bg-[#0e131d] border-b border-[#1b2535] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(null);
                    setConfirmReleasePrompt(false);
                  }}
                  title={isId ? 'Kembali' : 'Back'}
                  className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-300 hover:text-white rounded-xl hover:bg-[#192230] cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-white truncate">{selectedOrder.orderNumber}</span>
                    {selectedOrder.customInviteCode && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            selectedOrder.customInviteCode || '',
                            isId ? 'Kode Rekber' : 'Escrow Code'
                          )
                        }
                        className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <span>{selectedOrder.customInviteCode}</span>
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {selectedOrder.orderTitle || `${selectedOrder.cryptoAmount} ${selectedOrder.cryptoSymbol}`} •{' '}
                    <strong className="text-emerald-400">
                      {selectedOrder.escrowCurrency === 'USDT'
                        ? `${selectedOrder.cryptoAmount} USDT`
                        : `IDR ${selectedOrder.fiatAmount.toLocaleString('id-ID')}`}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="flex items-center bg-[#141c28] border border-[#233144] rounded-xl p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => toggleLanguage('id')}
                    className={`px-1.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                      modalLang === 'id' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    ID
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLanguage('en')}
                    className={`px-1.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                      modalLang === 'en' ? 'bg-[#00f0ff] text-black font-extrabold' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                </div>

                {selectedOrder.status !== 'completed' && selectedOrder.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => setShowDisputeModal(true)}
                    className="px-2.5 py-1.5 text-[10px] font-bold text-purple-300 bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 rounded-lg cursor-pointer inline-flex items-center gap-1"
                  >
                    <Scale className="w-3 h-3" />
                    <span>{isId ? 'Sengketa' : 'Dispute'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(null);
                    setConfirmReleasePrompt(false);
                  }}
                  title={isId ? 'Tutup Room' : 'Close Room'}
                  className="p-2 text-slate-400 hover:text-white hover:bg-[#192230] rounded-xl cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mobile View Switcher (Escrow vs Chat) */}
            <div className="px-3 py-2 bg-[#0b1018] border-b border-[#182231] grid grid-cols-2 gap-2 shrink-0 md:hidden">
              <button
                type="button"
                onClick={() => setRoomMobileTab('escrow')}
                className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  roomMobileTab === 'escrow'
                    ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                    : 'bg-[#131a24] text-slate-300 border border-[#202a3a]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isId ? 'Escrow & Detail' : 'Escrow & Details'}</span>
              </button>
              <button
                type="button"
                onClick={() => setRoomMobileTab('chat')}
                className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  roomMobileTab === 'chat'
                    ? 'bg-[#00f0ff] text-black shadow-md shadow-[#00f0ff]/20'
                    : 'bg-[#131a24] text-slate-300 border border-[#202a3a]'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{isId ? 'Obrolan Live' : 'Live Chat'}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    roomMobileTab === 'chat' ? 'bg-black/20 text-black' : 'bg-[#00f0ff]/15 text-[#00f0ff]'
                  }`}
                >
                  {(selectedOrder.messages || []).length}
                </span>
              </button>
            </div>

            {/* Split Content */}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
              {/* Left: Escrow Controls, Delivery & Details */}
              <div
                className={`${
                  roomMobileTab === 'escrow' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'
                } md:flex md:flex-col md:w-1/2 p-3.5 overflow-y-auto space-y-3 border-b md:border-b-0 md:border-r border-[#192333] bg-[#0c1017]`}
              >
                {/* 4-Step Rekber Progress Stepper */}
                <div className="p-3 bg-[#121924] rounded-2xl border border-[#1e2839] space-y-2.5 shrink-0">
                  <div className="grid grid-cols-4 gap-1 text-center text-[10px] font-bold">
                    {[
                      { k: '1', label: isId ? 'Buat Deal' : 'Deal Created', done: true },
                      {
                        k: '2',
                        label: isId ? 'Dana Escrow' : 'Escrow Funded',
                        done: ['paid_pending_release', 'delivered_pending_inspection', 'completed'].includes(
                          selectedOrder.status
                        )
                      },
                      {
                        k: '3',
                        label: isSelectedOrderUniversal
                          ? isId
                            ? 'Kirim Item'
                            : 'Deliver Item'
                          : isId
                          ? 'Verifikasi'
                          : 'Verify',
                        done: ['delivered_pending_inspection', 'completed'].includes(selectedOrder.status)
                      },
                      {
                        k: '4',
                        label: isId ? 'Cair & Selesai' : 'Released',
                        done: selectedOrder.status === 'completed'
                      }
                    ].map(step => (
                      <div key={step.k} className="space-y-1">
                        <div
                          className={`mx-auto w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                            step.done ? 'bg-emerald-500 text-black' : 'bg-[#1a2433] text-slate-500'
                          }`}
                        >
                          {step.done ? <Check className="w-3 h-3 stroke-[3]" /> : step.k}
                        </div>
                        <div className={step.done ? 'text-emerald-300 leading-tight' : 'text-slate-500 leading-tight'}>
                          {step.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedOrder.status === 'disputed' && (
                    <div className="p-2.5 rounded-xl bg-purple-500/15 border border-purple-500/35 text-xs text-purple-200 flex items-start gap-2">
                      <Scale className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                      <div>
                        <strong>{isId ? 'Sedang Mediasi Admin:' : 'Admin Mediation Active:'}</strong>{' '}
                        {selectedOrder.disputeReason}
                      </div>
                    </div>
                  )}

                  {selectedOrder.status === 'cancelled' && (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>
                        {isId
                          ? 'Pesanan dibatalkan. Dana Escrow telah dikembalikan (Refund).'
                          : 'Order cancelled. Escrow funds have been refunded.'}
                      </span>
                    </div>
                  )}

                  {selectedOrder.status === 'completed' && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        {isId
                          ? 'Transaksi Rekber SELESAI! Dana Escrow telah resmi dicairkan ke pihak penerima.'
                          : 'Escrow transaction COMPLETED! Funds have been officially released to the recipient.'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Participants & Deliverables Info */}
                <div className="p-3 bg-[#121924] rounded-2xl border border-[#1e2839] space-y-1.5 text-xs shrink-0">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">{isId ? 'Pembeli:' : 'Buyer:'}</span>
                    <span className="font-bold text-white text-right">
                      {selectedOrder.buyerName} {isViewerBuyer ? (isId ? '(Anda)' : '(You)') : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">{isId ? 'Penjual:' : 'Seller:'}</span>
                    <span className="font-bold text-white text-right">
                      {selectedOrder.sellerName} {isViewerSeller ? (isId ? '(Anda)' : '(You)') : ''}
                    </span>
                  </div>
                  {selectedOrder.deliverables && (
                    <div className="pt-1.5 border-t border-[#1c2636] text-[11px] text-cyan-300">
                      <span className="text-slate-400 block text-[10px]">
                        {isId ? 'Kesepakatan Penyerahan:' : 'Agreed Deliverables:'}
                      </span>
                      {selectedOrder.deliverables}
                    </div>
                  )}
                </div>

                {/* Official Escrow Payment Destinations & Transfer Details */}
                {(() => {
                  const pm = selectedOrder.selectedPaymentMethod;
                  const pmAcc = String(pm?.accountNumber || '').trim();
                  const isPlaceholderPm =
                    !pm ||
                    !pmAcc ||
                    pmAcc === '-' ||
                    pmAcc === 'ESCROW-VAULT' ||
                    pmAcc.toLowerCase().includes('konfirmasi di chat') ||
                    pmAcc.toLowerCase().includes('confirm in chat');

                  const hasBankEscrow = Boolean(escrowPaymentConfig.bankName && escrowPaymentConfig.bankAccountNumber);
                  const hasEwalletEscrow = Boolean(escrowPaymentConfig.ewalletProvider && escrowPaymentConfig.ewalletNumber);
                  const hasQrisEscrow = Boolean(escrowPaymentConfig.qrisImageUrl || escrowPaymentConfig.qrisPayload);
                  const hasCryptoEscrow = Boolean(escrowPaymentConfig.escrowWalletAddress);
                  const hasSolanaEscrow = Boolean(escrowPaymentConfig.escrowSolanaAddress);

                  const showSellerCustomAccount =
                    !isPlaceholderPm &&
                    pm.id !== 'pm-wallet-escrow' &&
                    pm.id !== 'pm-escrow-bank' &&
                    pm.id !== 'pm-escrow-ewallet' &&
                    pm.id !== 'pm-escrow-qris' &&
                    pm.id !== 'pm-escrow-crypto';

                  const orderFeePct =
                    typeof selectedOrder.rekberFeePercent === 'number'
                      ? selectedOrder.rekberFeePercent
                      : activeRekberFeePercent;

                  return (
                    <div className="p-3.5 bg-[#121924] rounded-2xl border border-cyan-500/25 space-y-3 text-xs shrink-0">
                      <div className="flex items-center justify-between gap-2 border-b border-[#1d2838] pb-2">
                        <div className="text-[10px] font-black text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>
                            {isId ? 'Tujuan Pembayaran Escrow Resmi' : 'Official Escrow Payment Destinations'}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {isId ? 'Fee Rekber:' : 'Fee:'}{' '}
                          {orderFeePct > 0 ? `${orderFeePct}%` : isId ? '0% (Gratis)' : '0% (Free)'}
                        </span>
                      </div>

                      {/* Seller-specific payment method (for P2P Crypto / Seller bank ads) */}
                      {showSellerCustomAccount && (
                        <div className="p-2.5 rounded-xl bg-[#0d141e] border border-[#223045] space-y-1.5">
                          <div className="text-[10px] font-bold text-slate-400 uppercase">
                            {isId ? 'Rekening Tujuan Penjual / Transaksi' : 'Transaction Destination Account'}
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-400">{isId ? 'Bank / E-Wallet' : 'Bank / E-Wallet'}</span>
                            <span className="font-bold text-white">{pm.name}</span>
                          </div>
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-slate-400">{isId ? 'Nomor Rekening' : 'Account Number'}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(pm.accountNumber, isId ? 'No. Rekening' : 'Account No.')}
                              className="font-mono font-bold text-[#00f0ff] flex items-center gap-1 cursor-pointer"
                            >
                              <span>{pm.accountNumber}</span>
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-400">{isId ? 'Atas Nama' : 'Account Holder'}</span>
                            <span className="font-bold text-white">{pm.accountHolder}</span>
                          </div>
                        </div>
                      )}

                      {/* Official Admin Bank Transfer Escrow */}
                      {hasBankEscrow && (
                        <div className="p-2.5 rounded-xl bg-[#0d141e] border border-emerald-500/25 space-y-1.5">
                          <div className="text-[10px] font-extrabold text-emerald-300 uppercase flex items-center gap-1.5">
                            <Building className="w-3 h-3" />
                            <span>{isId ? 'Transfer Bank Escrow Admin' : 'Official Escrow Bank Transfer'}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-400">{isId ? 'Bank' : 'Bank'}</span>
                            <span className="font-bold text-white">{escrowPaymentConfig.bankName}</span>
                          </div>
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-slate-400">{isId ? 'No. Rekening' : 'Account No.'}</span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  escrowPaymentConfig.bankAccountNumber || '',
                                  isId ? 'No. Rekening Escrow' : 'Escrow Bank Account'
                                )
                              }
                              className="font-mono font-bold text-[#00f0ff] flex items-center gap-1 cursor-pointer"
                            >
                              <span>{escrowPaymentConfig.bankAccountNumber}</span>
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          {escrowPaymentConfig.bankAccountHolder && (
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-400">{isId ? 'Atas Nama' : 'Account Holder'}</span>
                              <span className="font-bold text-white">{escrowPaymentConfig.bankAccountHolder}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Official Admin E-Wallet Escrow */}
                      {hasEwalletEscrow && (
                        <div className="p-2.5 rounded-xl bg-[#0d141e] border border-amber-500/25 space-y-1.5">
                          <div className="text-[10px] font-extrabold text-amber-300 uppercase flex items-center gap-1.5">
                            <Smartphone className="w-3 h-3" />
                            <span>{isId ? 'E-Wallet Escrow Admin' : 'Official Escrow E-Wallet'}</span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-400">Provider</span>
                            <span className="font-bold text-white">{escrowPaymentConfig.ewalletProvider}</span>
                          </div>
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-slate-400">{isId ? 'Nomor E-Wallet' : 'E-Wallet No.'}</span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  escrowPaymentConfig.ewalletNumber || '',
                                  isId ? 'Nomor E-Wallet Escrow' : 'Escrow E-Wallet'
                                )
                              }
                              className="font-mono font-bold text-[#00f0ff] flex items-center gap-1 cursor-pointer"
                            >
                              <span>{escrowPaymentConfig.ewalletNumber}</span>
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          {escrowPaymentConfig.ewalletHolder && (
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-400">{isId ? 'Atas Nama' : 'Account Holder'}</span>
                              <span className="font-bold text-white">{escrowPaymentConfig.ewalletHolder}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Official Admin QRIS Escrow */}
                      {hasQrisEscrow && (
                        <div className="p-3 rounded-xl bg-[#0d141e] border border-purple-500/30 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold text-purple-300 uppercase flex items-center gap-1.5">
                              <QrCode className="w-3.5 h-3.5" />
                              <span>{isId ? 'QRIS Resmi Escrow' : 'Official Escrow QRIS'}</span>
                            </span>
                            <span className="text-[10px] font-bold text-white truncate">
                              {escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official'}
                            </span>
                          </div>
                          <div className="p-2.5 bg-white rounded-2xl flex flex-col items-center justify-center gap-1.5 max-w-[210px] mx-auto shadow-md">
                            {escrowPaymentConfig.qrisImageUrl ? (
                              <img
                                src={escrowPaymentConfig.qrisImageUrl}
                                alt="QRIS Escrow Resmi"
                                className="w-44 h-44 object-contain rounded-lg"
                              />
                            ) : escrowPaymentConfig.qrisPayload ? (
                              <QRCodeSVG value={escrowPaymentConfig.qrisPayload} size={172} level="M" includeMargin={false} />
                            ) : null}
                            <span className="text-[10px] font-black text-neutral-900 text-center">
                              {escrowPaymentConfig.qrisMerchantName || 'BaseRocky Escrow Official'}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Official Escrow Crypto Wallet Address */}
                      {(hasCryptoEscrow || hasSolanaEscrow) && (
                        <div className="p-2.5 rounded-xl bg-[#0d141e] border border-cyan-500/25 space-y-1.5">
                          <div className="text-[10px] font-extrabold text-cyan-300 uppercase flex items-center gap-1.5">
                            <Wallet className="w-3 h-3" />
                            <span>
                              {isId ? 'Alamat Wallet Kripto Escrow' : 'Escrow Crypto Wallet Address'}
                            </span>
                          </div>
                          {escrowPaymentConfig.escrowWalletNetwork && (
                            <div className="text-[10px] text-slate-400">
                              {isId ? 'Jaringan:' : 'Network:'}{' '}
                              <span className="text-slate-200 font-semibold">{escrowPaymentConfig.escrowWalletNetwork}</span>
                            </div>
                          )}
                          {hasCryptoEscrow && (
                            <div className="flex items-center justify-between gap-2 bg-[#080d14] border border-[#1d2b3e] rounded-lg px-2.5 py-1.5">
                              <span className="font-mono text-[11px] text-[#00f0ff] break-all">
                                {escrowPaymentConfig.escrowWalletAddress}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    escrowPaymentConfig.escrowWalletAddress || '',
                                    isId ? 'Alamat Wallet Escrow' : 'Escrow Wallet Address'
                                  )
                                }
                                className="p-1 text-cyan-300 hover:text-white shrink-0 cursor-pointer"
                                title={isId ? 'Salin Alamat' : 'Copy Address'}
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                          {hasSolanaEscrow && (
                            <div className="space-y-1 pt-1">
                              <span className="text-[10px] text-slate-400 block">Solana (SOL / SPL):</span>
                              <div className="flex items-center justify-between gap-2 bg-[#080d14] border border-[#1d2b3e] rounded-lg px-2.5 py-1.5">
                                <span className="font-mono text-[11px] text-emerald-300 break-all">
                                  {escrowPaymentConfig.escrowSolanaAddress}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      escrowPaymentConfig.escrowSolanaAddress || '',
                                      isId ? 'Alamat Solana Escrow' : 'Escrow Solana Address'
                                    )
                                  }
                                  className="p-1 text-emerald-300 hover:text-white shrink-0 cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {!hasBankEscrow && !hasEwalletEscrow && !hasQrisEscrow && !showSellerCustomAccount && (
                        <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[10px] text-amber-200 leading-relaxed">
                          {isId
                            ? 'Pembayaran Fiat (Bank / E-Wallet / QRIS) belum diisi Admin. Anda dapat membayar via Saldo Dompet BaseRocky atau transfer crypto ke Alamat Wallet Escrow di atas.'
                            : 'Fiat Escrow Bank / E-Wallet / QRIS is not configured by Admin yet. You may pay via BaseRocky Wallet Balance or send crypto to the Escrow Wallet Address above.'}
                        </div>
                      )}

                      {escrowPaymentConfig.paymentInstructions && (
                        <div className="text-[10px] text-slate-400 leading-relaxed pt-0.5">
                          <span className="text-slate-300 font-semibold">
                            {isId ? 'Catatan Escrow:' : 'Escrow Note:'}
                          </span>{' '}
                          {escrowPaymentConfig.paymentInstructions}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* DELIVERED ACCOUNT / ITEM BOX (Visible after Seller delivers) */}
                {(selectedOrder.deliveryPayloadText || selectedOrder.deliveryProofImageUrl) && (
                  <div className="p-3.5 bg-indigo-950/35 border border-indigo-500/40 rounded-2xl space-y-2 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-indigo-300 flex items-center gap-1.5">
                        <PackageCheck className="w-4 h-4 shrink-0" />
                        <span>
                          {isId ? 'Data Akun / Hasil Pengiriman Penjual' : 'Delivered Account / Service Details'}
                        </span>
                      </span>
                      {selectedOrder.deliveryPayloadText && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              selectedOrder.deliveryPayloadText || '',
                              isId ? 'Data Pengiriman' : 'Delivery Data'
                            )
                          }
                          className="text-[10px] font-bold px-2 py-1 rounded-lg bg-indigo-500/20 text-indigo-200 flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{isId ? 'Salin' : 'Copy'}</span>
                        </button>
                      )}
                    </div>
                    {selectedOrder.deliveryPayloadText && (
                      <pre className="whitespace-pre-wrap break-words font-mono text-xs text-white bg-[#0a0f18] p-2.5 rounded-xl border border-indigo-500/30 select-text">
                        {selectedOrder.deliveryPayloadText}
                      </pre>
                    )}
                    {selectedOrder.deliveryProofImageUrl && (
                      <img
                        src={selectedOrder.deliveryProofImageUrl}
                        alt={isId ? 'Bukti Pengiriman' : 'Delivery Proof'}
                        className="w-full max-h-44 object-contain rounded-xl border border-[#212c3d]"
                      />
                    )}
                  </div>
                )}

                {/* Payment Proof Preview */}
                {selectedOrder.paymentProofImageUrl && (
                  <div className="p-3 bg-[#121924] rounded-2xl border border-[#1e2839] space-y-1.5 shrink-0">
                    <span className="text-[11px] font-bold text-slate-300 block">
                      {isId ? 'Bukti Transfer Pembeli:' : 'Buyer Transfer Proof:'}
                    </span>
                    <img
                      src={selectedOrder.paymentProofImageUrl}
                      alt={isId ? 'Bukti Transfer' : 'Transfer Proof'}
                      className="w-full max-h-40 object-contain rounded-xl border border-[#212c3d]"
                    />
                  </div>
                )}

                {/* ROLE-BASED ACTION CONTROLS */}
                <div className="space-y-2 pt-1 pb-2 shrink-0">
                  {/* STEP 1: PENDING PAYMENT */}
                  {selectedOrder.status === 'pending_payment' && (
                    <>
                      {isViewerBuyer ? (
                        <>
                          {selectedOrder.settlementMode === 'wallet_escrow' ? (
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={handleLockWalletEscrow}
                              className="w-full min-h-[44px] py-3 px-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-xs rounded-xl shadow-lg cursor-pointer flex items-center justify-center gap-2"
                            >
                              <Lock className="w-4 h-4 shrink-0" />
                              <span>
                                {isSubmitting
                                  ? isId
                                    ? 'Mengunci Saldo...'
                                    : 'Locking Funds...'
                                  : `${isId ? 'Bayar & Kunci di Escrow' : 'Pay & Lock in Escrow'} (${
                                      selectedOrder.escrowCurrency === 'USDT'
                                        ? `${selectedOrder.cryptoAmount} USDT`
                                        : `IDR ${selectedOrder.fiatAmount.toLocaleString('id-ID')}`
                                    })`}
                              </span>
                            </button>
                          ) : (
                            <>
                              <label className="w-full min-h-[44px] py-3 px-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer">
                                <Upload className="w-4 h-4 shrink-0" />
                                <span>
                                  {isUploadingProof
                                    ? isId
                                      ? 'Mengunggah...'
                                      : 'Uploading...'
                                    : isId
                                    ? 'Saya Sudah Bayar & Unggah Bukti'
                                    : 'Paid & Upload Transfer Proof'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleProofFileUpload}
                                  disabled={isUploadingProof}
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  handleMarkAsPaid(
                                    undefined,
                                    isId ? 'Pembeli menandai transfer manual.' : 'Buyer marked manual transfer as paid.'
                                  )
                                }
                                className="w-full min-h-[40px] py-2 bg-[#17202c] hover:bg-[#202c3d] text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                              >
                                {isId ? 'Konfirmasi Bayar Tanpa Foto' : 'Confirm Paid Without Image'}
                              </button>
                            </>
                          )}
                        </>
                      ) : (
                        <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-xl text-xs text-amber-200 flex items-start gap-2">
                          <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>
                            {isId ? (
                              <>
                                Menunggu Pembeli mengunci dana ke Brankas Escrow / mengirim pembayaran. Jangan serahkan
                                akun sebelum status berubah menjadi <strong>Dana Aman di Escrow</strong>!
                              </>
                            ) : (
                              <>
                                Waiting for Buyer to lock funds in the Escrow Vault or send payment. Do not hand over
                                account/goods until status turns into <strong>Escrow Secured</strong>!
                              </>
                            )}
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowCancelModal(true)}
                        className="w-full py-2 text-rose-400 text-xs font-bold hover:underline cursor-pointer"
                      >
                        {isId ? 'Batalkan Transaksi Rekber' : 'Cancel Escrow Order'}
                      </button>
                    </>
                  )}

                  {/* STEP 2: PAID / ESCROW LOCKED -> SELLER DELIVERS ITEM OR RELEASES CRYPTO */}
                  {selectedOrder.status === 'paid_pending_release' && (
                    <>
                      {isSelectedOrderUniversal ? (
                        isViewerSeller ? (
                          <div className="p-3.5 bg-[#121b28] border border-cyan-500/40 rounded-2xl space-y-2.5">
                            <div className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                              <PackageCheck className="w-4 h-4 shrink-0" />
                              <span>
                                {isId
                                  ? 'Dana Pembeli Aman di Escrow! Serahkan Akun / Hasil Jasa Sekarang:'
                                  : 'Buyer Funds Secured in Escrow! Deliver Account / Service Now:'}
                              </span>
                            </div>
                            <textarea
                              rows={3}
                              value={deliveryPayloadInput}
                              onChange={e => setDeliveryPayloadInput(e.target.value)}
                              placeholder={
                                isId
                                  ? 'Tulis detail akun (Email / Password / Link File / Resi Pengiriman)...'
                                  : 'Enter account details (Email / Password / File Link / Tracking No.)...'
                              }
                              className="w-full bg-[#0a0f18] border border-[#223044] rounded-xl p-2.5 text-xs text-white outline-none focus:border-cyan-400 font-mono"
                            />
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <label className="px-3 py-2 rounded-lg bg-[#1a2536] text-xs font-bold text-slate-200 cursor-pointer flex items-center gap-1.5">
                                <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                                <span>
                                  {deliveryProofImageUrl
                                    ? isId
                                      ? 'Foto Terlampir'
                                      : 'Image Attached'
                                    : isId
                                    ? 'Lampiri Screenshot'
                                    : 'Attach Screenshot'}
                                </span>
                                {deliveryProofImageUrl && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                                <input type="file" accept="image/*" onChange={handleDeliveryProofUpload} className="hidden" />
                              </label>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleSubmitDelivery}
                                className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-emerald-400 text-black font-black text-xs rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>
                                  {isSubmitting
                                    ? isId
                                      ? 'Mengirim...'
                                      : 'Sending...'
                                    : isId
                                    ? 'Kirim ke Pembeli'
                                    : 'Deliver to Buyer'}
                                </span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-xl text-xs text-cyan-200 space-y-2">
                            <div className="flex items-start gap-2">
                              <Lock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                              <span>
                                {isId ? (
                                  <>
                                    <strong>Dana Aman Terkunci di Escrow!</strong> Penjual sedang memproses penyerahan
                                    akun / jasa Anda.
                                  </>
                                ) : (
                                  <>
                                    <strong>Funds Securely Locked in Escrow!</strong> Seller is preparing your account
                                    or service delivery.
                                  </>
                                )}
                              </span>
                            </div>
                            {selectedOrder.buyerAddress.toLowerCase() === currentCleanAddress && (
                              <button
                                type="button"
                                onClick={() => setShowCancelModal(true)}
                                className="text-[11px] text-rose-300 underline cursor-pointer"
                              >
                                {isId
                                  ? 'Batalkan & Refund (Jika penjual belum mengirim)'
                                  : 'Cancel & Refund (If seller has not delivered yet)'}
                              </button>
                            )}
                          </div>
                        )
                      ) : isViewerSeller ? (
                        !confirmReleasePrompt ? (
                          <button
                            type="button"
                            onClick={() => setConfirmReleasePrompt(true)}
                            className="w-full min-h-[44px] py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-black font-black text-xs rounded-xl cursor-pointer flex items-center justify-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{isId ? 'Lepaskan Kripto (Release Escrow)' : 'Release Crypto (Escrow)'}</span>
                          </button>
                        ) : (
                          <div className="p-3 bg-cyan-950/50 border border-cyan-500/40 rounded-xl space-y-2">
                            <p className="text-xs text-cyan-200 font-bold">
                              {isId
                                ? 'Pastikan uang Rupiah sudah benar-benar masuk ke rekening Anda sebelum melepaskan kripto.'
                                : 'Make sure the fiat payment has settled in your bank account before releasing crypto.'}
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmReleasePrompt(false)}
                                className="flex-1 py-2.5 bg-slate-800 text-xs font-bold rounded-lg cursor-pointer"
                              >
                                {isId ? 'Batal' : 'Cancel'}
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleReleaseEscrow}
                                className="flex-1 py-2.5 bg-emerald-500 text-black text-xs font-black rounded-lg cursor-pointer"
                              >
                                {isId ? 'Ya, Lepas Kripto' : 'Yes, Release Crypto'}
                              </button>
                            </div>
                          </div>
                        )
                      ) : (
                        <div className="p-3 bg-cyan-500/10 border border-cyan-500/25 rounded-xl text-xs text-cyan-200 flex items-start gap-2">
                          <Clock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                          <span>
                            {isId
                              ? 'Pembayaran dikirim. Menunggu Penjual memverifikasi mutasi dan melepaskan kripto.'
                              : 'Payment sent. Waiting for Seller to verify receipt and release crypto.'}
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  {/* STEP 3: SELLER DELIVERED -> BUYER INSPECTS & RELEASES REKBER FUNDS */}
                  {selectedOrder.status === 'delivered_pending_inspection' && (
                    <>
                      {isViewerBuyer ? (
                        !confirmReleasePrompt ? (
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={() => setConfirmReleasePrompt(true)}
                              className="w-full min-h-[44px] py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-xs rounded-xl shadow-lg cursor-pointer flex items-center justify-center gap-2"
                            >
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>
                                {isId
                                  ? 'Konfirmasi Akun/Jasa Sesuai & Cairkan Dana'
                                  : 'Confirm Delivery & Release Escrow Funds'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowDisputeModal(true)}
                              className="w-full min-h-[40px] py-2 bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/35 text-xs font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>
                                {isId
                                  ? 'Akun / Barang Bermasalah? Ajukan Sengketa'
                                  : 'Issue with Item/Account? Open Dispute'}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="p-3 bg-emerald-950/50 border border-emerald-500/40 rounded-xl space-y-2">
                            <p className="text-xs text-emerald-200 font-bold">
                              {isId
                                ? 'Pastikan Anda sudah mengganti password/mengamankan akun atau mengecek hasil jasa. Dana akan langsung dikirim ke Penjual!'
                                : 'Make sure you have secured the account credentials or verified the work. Escrow funds will be released immediately to Seller!'}
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmReleasePrompt(false)}
                                className="flex-1 py-2.5 bg-slate-800 text-xs font-bold rounded-lg cursor-pointer"
                              >
                                {isId ? 'Cek Lagi' : 'Inspect Again'}
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleReleaseEscrow}
                                className="flex-1 py-2.5 bg-emerald-500 text-black text-xs font-black rounded-lg cursor-pointer"
                              >
                                {isSubmitting
                                  ? isId
                                    ? 'Mencairkan...'
                                    : 'Releasing...'
                                  : isId
                                  ? 'Ya, Cairkan Dana'
                                  : 'Yes, Release Funds'}
                              </button>
                            </div>
                          </div>
                        )
                      ) : (
                        <div className="p-3 bg-indigo-500/15 border border-indigo-500/30 rounded-xl text-xs text-indigo-200 flex items-center gap-2">
                          <Eye className="w-4 h-4 shrink-0" />
                          <span>
                            {isId
                              ? 'Data sudah terkirim! Menunggu Pembeli melakukan pengecekan & mengonfirmasi pencairan dana Escrow ke dompet Anda.'
                              : 'Delivery submitted! Waiting for Buyer inspection to release Escrow funds to your wallet.'}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Right: Live Chat Room */}
              <div
                className={`${
                  roomMobileTab === 'chat' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'
                } md:flex md:flex-col md:w-1/2 bg-[#090d14]`}
              >
                <div className="px-4 py-2.5 bg-[#0e131d] border-b border-[#18212e] text-xs font-bold text-slate-300 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>{isId ? 'Obrolan Live Rekber' : 'Live Escrow Chat'}</span>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-bold inline-flex items-center gap-1">
                    <RefreshCw className="w-3 h-3" />
                    <span>{isId ? 'Sync Real-Time' : 'Real-Time Sync'}</span>
                  </span>
                </div>

                <div className="flex-1 min-h-0 p-3.5 overflow-y-auto space-y-2.5 text-xs">
                  {(selectedOrder.messages || []).map(msg => {
                    const senderLow = String(msg.senderAddress || '').toLowerCase();
                    const isMe = senderLow === currentCleanAddress;
                    const isAdminMediator = senderLow === 'admin';
                    if (msg.isSystem) {
                      return (
                        <div
                          key={msg.id}
                          className="p-3 bg-[#121a26] border border-[#1e293b] rounded-xl text-slate-300 text-[11px] leading-relaxed"
                        >
                          <span className="font-bold text-[#00f0ff] flex items-center gap-1.5 mb-1">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>{localizeSystemSender(msg.senderName, isId)}</span>
                          </span>
                          <p className="text-slate-200">{localizeSystemText(msg.text, isId)}</p>
                        </div>
                      );
                    }
                    if (isAdminMediator) {
                      return (
                        <div key={msg.id} className="flex flex-col items-start">
                          <span className="text-[10px] font-bold text-amber-300 mb-0.5 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-amber-400 shrink-0" />
                            <span>{isId ? 'Admin / Mediator Rekber' : 'Escrow Admin / Mediator'}</span>
                            <span className="text-[9px] font-normal text-slate-500 font-mono">
                              {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </span>
                          <div className="max-w-[90%] p-2.5 rounded-2xl rounded-bl-none bg-amber-950/30 border border-amber-500/45 text-amber-50">
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                            {msg.proofImageUrl && (
                              <img
                                src={msg.proofImageUrl}
                                alt={isId ? 'Lampiran Admin' : 'Admin Attachment'}
                                className="mt-1.5 rounded-lg max-h-36 object-contain"
                              />
                            )}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <span className="text-[9px] text-slate-500 mb-0.5">{msg.senderName}</span>
                        <div
                          className={`max-w-[85%] p-2.5 rounded-2xl ${
                            isMe
                              ? 'bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-white rounded-br-none'
                              : 'bg-[#151c27] border border-[#212c3d] text-slate-200 rounded-bl-none'
                          }`}
                        >
                          <p className="break-words">{msg.text}</p>
                          {msg.proofImageUrl && (
                            <img
                              src={msg.proofImageUrl}
                              alt={isId ? 'Lampiran' : 'Attachment'}
                              className="mt-1.5 rounded-lg max-h-36 object-contain"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSendMessage}
                  className="p-2.5 bg-[#0e131d] border-t border-[#18212e] flex items-center gap-2 shrink-0"
                >
                  <label
                    title={isId ? 'Lampirkan Gambar' : 'Attach Image'}
                    className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#151c27] hover:bg-[#1e2838] text-slate-300 rounded-xl cursor-pointer shrink-0"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <input type="file" accept="image/*" onChange={handleChatImageUpload} className="hidden" />
                  </label>
                  <input
                    type="text"
                    value={chatInputText}
                    onChange={e => setChatInputText(e.target.value)}
                    placeholder={isId ? 'Tulis pesan ke lawan transaksi...' : 'Write a message to counterparty...'}
                    className="flex-1 min-h-[40px] bg-[#151c27] border border-[#212c3d] rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                  />
                  <button
                    type="submit"
                    title={isId ? 'Kirim' : 'Send'}
                    className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#00f0ff] hover:bg-cyan-400 text-black rounded-xl font-bold transition-all shrink-0 cursor-pointer"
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
              <div className="flex items-center gap-2 text-rose-400 font-black text-sm">
                <XCircle className="w-4 h-4 shrink-0" />
                <h4>{isId ? 'Batalkan Transaksi Rekber?' : 'Cancel Escrow Order?'}</h4>
              </div>
              <p className="text-xs text-slate-400">
                {isId
                  ? 'Jika saldo dompet sudah terkunci di Escrow, dana akan langsung di-refund ke pembeli.'
                  : 'If wallet balance is already locked in Escrow, funds will be automatically refunded to the buyer.'}
              </p>
              <input
                type="text"
                value={cancelReasonInput}
                onChange={e => setCancelReasonInput(e.target.value)}
                placeholder={isId ? 'Alasan pembatalan (opsional)...' : 'Cancellation reason (optional)...'}
                className="w-full bg-[#16202e] border border-[#232f42] rounded-xl p-2.5 text-xs text-white outline-none"
              />
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="flex-1 py-2.5 bg-[#1a2332] text-xs font-bold text-slate-300 rounded-xl cursor-pointer"
                >
                  {isId ? 'Kembali' : 'Back'}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmCancelOrder}
                  className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-400 text-xs font-black text-white rounded-xl cursor-pointer"
                >
                  {isId ? 'Ya, Batalkan' : 'Yes, Cancel'}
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
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{isId ? 'Ajukan Mediasi Sengketa Rekber' : 'Open Escrow Dispute Mediation'}</span>
              </div>
              <p className="text-xs text-slate-400">
                {isId
                  ? 'Dana Escrow akan dibekukan. Admin Mediasi BaseRocky akan memeriksa chat, bukti transfer, & data akun yang dikirim.'
                  : 'Escrow funds will be frozen. BaseRocky Mediation Admin will inspect chat logs, transfer proofs & delivery details.'}
              </p>
              <textarea
                rows={3}
                value={disputeReasonInput}
                onChange={e => setDisputeReasonInput(e.target.value)}
                placeholder={
                  isId
                    ? 'Contoh: Password akun salah / jasa belum selesai / dana belum cair...'
                    : 'Example: Invalid credentials / incomplete service / funds not released...'
                }
                className="w-full bg-[#16202e] border border-[#232f42] rounded-xl p-2.5 text-xs text-white outline-none focus:border-purple-400"
              />
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDisputeModal(false)}
                  className="flex-1 py-2.5 bg-[#1a2332] text-xs font-bold text-slate-300 rounded-xl cursor-pointer"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmDispute}
                  className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-500 text-xs font-black text-white rounded-xl cursor-pointer"
                >
                  {isId ? 'Kirim ke Admin' : 'Submit to Admin'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
