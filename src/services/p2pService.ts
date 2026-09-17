import { P2POffer, P2POrder, P2PChatMessage, P2PPaymentMethod, NetworkId } from '../types';

const STORAGE_OFFERS_KEY = 'baserocky_p2p_offers_v1';
const STORAGE_ORDERS_KEY = 'baserocky_p2p_orders_v1';

// Initial realistic default market offers for Indonesian Rupiah (IDR)
export const DEFAULT_P2P_OFFERS: P2POffer[] = [
  {
    id: 'offer-usdt-rockyexpress',
    creatorAddress: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    creatorName: 'RockyExpress ⚡',
    creatorOrdersCompleted: 1420,
    creatorCompletionRate: 99.8,
    type: 'sell', // Maker sells crypto -> User BUYS crypto
    cryptoAsset: 'USDT',
    cryptoSymbol: 'USDT',
    networkId: 'base-mainnet' as NetworkId,
    fiatCurrency: 'IDR',
    pricePerUnit: 15820,
    availableAmount: 8500,
    minLimitFiat: 50000,
    maxLimitFiat: 15000000,
    terms: 'Transaksi super cepat 2-5 menit! Pastikan transfer menggunakan rekening atas nama sendiri. Sertakan nomor order pada berita transfer.',
    paymentTimeLimitMinutes: 15,
    createdAt: Date.now() - 3600000 * 24,
    status: 'active',
    isMerchant: true,
    paymentMethods: [
      {
        id: 'pm-bca-1',
        type: 'bank_transfer',
        name: 'Bank Central Asia (BCA)',
        accountNumber: '8295018291',
        accountHolder: 'Rocky Express Global'
      },
      {
        id: 'pm-dana-1',
        type: 'e_wallet',
        name: 'DANA',
        accountNumber: '081299882211',
        accountHolder: 'Rocky Express'
      },
      {
        id: 'pm-gopay-1',
        type: 'e_wallet',
        name: 'GoPay',
        accountNumber: '081299882211',
        accountHolder: 'Rocky Express'
      },
      {
        id: 'pm-qris-1',
        type: 'qris',
        name: 'QRIS Instan',
        accountNumber: 'NMID-ID102030405060',
        accountHolder: 'Rocky Express Merchant'
      }
    ]
  },
  {
    id: 'offer-usdt-garuda',
    creatorAddress: '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
    creatorName: 'GarudaCrypto Indo 🇮🇩',
    creatorOrdersCompleted: 890,
    creatorCompletionRate: 99.4,
    type: 'sell', // Maker sells crypto -> User BUYS crypto
    cryptoAsset: 'USDT',
    cryptoSymbol: 'USDT',
    networkId: 'base-mainnet' as NetworkId,
    fiatCurrency: 'IDR',
    pricePerUnit: 15835,
    availableAmount: 14200,
    minLimitFiat: 100000,
    maxLimitFiat: 25000000,
    terms: 'Menerima transfer dari Bank Mandiri, BRI, dan SeaBank. Mohon upload screenshot bukti transfer setelah bayar.',
    paymentTimeLimitMinutes: 15,
    createdAt: Date.now() - 3600000 * 18,
    status: 'active',
    isMerchant: true,
    paymentMethods: [
      {
        id: 'pm-mandiri-1',
        type: 'bank_transfer',
        name: 'Bank Mandiri',
        accountNumber: '1370019283741',
        accountHolder: 'Garuda Crypto Mitra'
      },
      {
        id: 'pm-bri-1',
        type: 'bank_transfer',
        name: 'Bank BRI',
        accountNumber: '020601009823501',
        accountHolder: 'Garuda Crypto Mitra'
      },
      {
        id: 'pm-seabank-1',
        type: 'bank_transfer',
        name: 'SeaBank',
        accountNumber: '901238491029',
        accountHolder: 'Garuda Crypto Mitra'
      }
    ]
  },
  {
    id: 'offer-brock-official',
    creatorAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    creatorName: 'BaseRocky Official Desk 🛡️',
    creatorOrdersCompleted: 3210,
    creatorCompletionRate: 100.0,
    type: 'sell', // Maker sells crypto -> User BUYS crypto
    cryptoAsset: 'BROCK',
    cryptoSymbol: 'BROCK',
    networkId: 'base-mainnet' as NetworkId,
    fiatCurrency: 'IDR',
    pricePerUnit: 0.85,
    availableAmount: 50000000,
    minLimitFiat: 20000,
    maxLimitFiat: 10000000,
    terms: 'Layanan P2P resmi BaseRocky Token. 0% Fee Escrow, konfirmasi otomatis, dan bonus reward loyalitas di dompet Anda.',
    paymentTimeLimitMinutes: 15,
    createdAt: Date.now() - 3600000 * 48,
    status: 'active',
    isMerchant: true,
    paymentMethods: [
      {
        id: 'pm-bca-official',
        type: 'bank_transfer',
        name: 'Bank Central Asia (BCA)',
        accountNumber: '7401928301',
        accountHolder: 'PT BaseRocky Nusantara'
      },
      {
        id: 'pm-qris-official',
        type: 'qris',
        name: 'QRIS Resmi BaseRocky',
        accountNumber: 'ID102030998811',
        accountHolder: 'BaseRocky Official'
      },
      {
        id: 'pm-dana-official',
        type: 'e_wallet',
        name: 'DANA Bisnis',
        accountNumber: '081388772299',
        accountHolder: 'BaseRocky Official'
      }
    ]
  },
  {
    id: 'offer-eth-sultan',
    creatorAddress: '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65',
    creatorName: 'SultanCrypto ETH 🚀',
    creatorOrdersCompleted: 640,
    creatorCompletionRate: 99.1,
    type: 'sell', // Maker sells crypto -> User BUYS crypto
    cryptoAsset: 'ETH',
    cryptoSymbol: 'ETH',
    networkId: 'base-mainnet' as NetworkId,
    fiatCurrency: 'IDR',
    pricePerUnit: 42500000,
    availableAmount: 18.5,
    minLimitFiat: 250000,
    maxLimitFiat: 50000000,
    terms: 'Ethereum jaringan Base & Mainnet. Transfer antar rekening BCA / BNI / Mandiri.',
    paymentTimeLimitMinutes: 20,
    createdAt: Date.now() - 3600000 * 12,
    status: 'active',
    isMerchant: true,
    paymentMethods: [
      {
        id: 'pm-bca-sultan',
        type: 'bank_transfer',
        name: 'Bank Central Asia (BCA)',
        accountNumber: '5271928374',
        accountHolder: 'Sultan Crypto Mandiri'
      },
      {
        id: 'pm-bni-sultan',
        type: 'bank_transfer',
        name: 'Bank BNI',
        accountNumber: '0981726354',
        accountHolder: 'Sultan Crypto Mandiri'
      }
    ]
  },
  // MAKER BUYS CRYPTO -> USER SELLS CRYPTO FOR RUPIAH
  {
    id: 'offer-sell-usdt-cashout',
    creatorAddress: '0x9965507D1a55bcC2695C58ba16FB37d819B0A4df',
    creatorName: 'CashOutIndo (Instant Rupiah) 💸',
    creatorOrdersCompleted: 1150,
    creatorCompletionRate: 99.7,
    type: 'buy', // Maker buys crypto -> User SELLS crypto for fiat
    cryptoAsset: 'USDT',
    cryptoSymbol: 'USDT',
    networkId: 'base-mainnet' as NetworkId,
    fiatCurrency: 'IDR',
    pricePerUnit: 15760,
    availableAmount: 15000,
    minLimitFiat: 100000,
    maxLimitFiat: 30000000,
    terms: 'Pencairan Rupiah instan langsung ke rekening Anda dalam 1-3 menit setelah Escrow terkunci. Pastikan nomor rekening Anda benar!',
    paymentTimeLimitMinutes: 15,
    createdAt: Date.now() - 3600000 * 8,
    status: 'active',
    isMerchant: true,
    paymentMethods: [
      {
        id: 'pm-bca-cashout',
        type: 'bank_transfer',
        name: 'Bank Central Asia (BCA)',
        accountNumber: 'Terima Transfer',
        accountHolder: 'CashOut Indo'
      },
      {
        id: 'pm-mandiri-cashout',
        type: 'bank_transfer',
        name: 'Bank Mandiri',
        accountNumber: 'Terima Transfer',
        accountHolder: 'CashOut Indo'
      },
      {
        id: 'pm-dana-cashout',
        type: 'e_wallet',
        name: 'DANA',
        accountNumber: 'Terima Transfer',
        accountHolder: 'CashOut Indo'
      },
      {
        id: 'pm-gopay-cashout',
        type: 'e_wallet',
        name: 'GoPay',
        accountNumber: 'Terima Transfer',
        accountHolder: 'CashOut Indo'
      }
    ]
  },
  {
    id: 'offer-sell-brock-buyback',
    creatorAddress: '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
    creatorName: 'BaseRocky Buyback Desk 🛡️',
    creatorOrdersCompleted: 2900,
    creatorCompletionRate: 100.0,
    type: 'buy', // Maker buys crypto -> User SELLS crypto for fiat
    cryptoAsset: 'BROCK',
    cryptoSymbol: 'BROCK',
    networkId: 'base-mainnet' as NetworkId,
    fiatCurrency: 'IDR',
    pricePerUnit: 0.82,
    availableAmount: 40000000,
    minLimitFiat: 50000,
    maxLimitFiat: 10000000,
    terms: 'Tukar token $BROCK Anda langsung menjadi Rupiah tunai. Dana dikirim instan via BCA / DANA / QRIS ke rekening Anda.',
    paymentTimeLimitMinutes: 15,
    createdAt: Date.now() - 3600000 * 30,
    status: 'active',
    isMerchant: true,
    paymentMethods: [
      {
        id: 'pm-bca-bb',
        type: 'bank_transfer',
        name: 'Bank Central Asia (BCA)',
        accountNumber: 'Terima Transfer',
        accountHolder: 'BaseRocky Buyback'
      },
      {
        id: 'pm-dana-bb',
        type: 'e_wallet',
        name: 'DANA',
        accountNumber: 'Terima Transfer',
        accountHolder: 'BaseRocky Buyback'
      }
    ]
  }
];

class P2PService {
  private offers: P2POffer[] = [];
  private orders: P2POrder[] = [];
  private isInitialized = false;

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const rawOffers = localStorage.getItem(STORAGE_OFFERS_KEY);
      if (rawOffers) {
        const parsed = JSON.parse(rawOffers);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.offers = parsed;
        } else {
          this.offers = [...DEFAULT_P2P_OFFERS];
          this.saveOffersToStorage();
        }
      } else {
        this.offers = [...DEFAULT_P2P_OFFERS];
        this.saveOffersToStorage();
      }

      const rawOrders = localStorage.getItem(STORAGE_ORDERS_KEY);
      if (rawOrders) {
        const parsedOrders = JSON.parse(rawOrders);
        if (Array.isArray(parsedOrders)) {
          this.orders = parsedOrders;
        }
      }
    } catch {
      this.offers = [...DEFAULT_P2P_OFFERS];
      this.orders = [];
    }
    this.isInitialized = true;
  }

  private saveOffersToStorage() {
    try {
      localStorage.setItem(STORAGE_OFFERS_KEY, JSON.stringify(this.offers));
    } catch (e) {
      console.warn('[P2P] Failed to save offers to storage:', e);
    }
  }

  private saveOrdersToStorage() {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(this.orders));
    } catch (e) {
      console.warn('[P2P] Failed to save orders to storage:', e);
    }
  }

  // Sync with server if available
  public async syncWithServer(): Promise<void> {
    try {
      const res = await fetch('/api/p2p/sync');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.offers) && data.offers.length > 0) {
          this.offers = data.offers;
          this.saveOffersToStorage();
        }
        if (Array.isArray(data.orders)) {
          this.orders = data.orders;
          this.saveOrdersToStorage();
        }
      }
    } catch {
      // Offline fallback is fine
    }
  }

  // Get offers with optional filters
  public getOffers(filters?: {
    type?: 'buy' | 'sell';
    cryptoAsset?: string;
    paymentMethodType?: string;
    fiatAmount?: number;
  }): P2POffer[] {
    if (!this.isInitialized) this.loadFromStorage();
    let result = [...this.offers].filter(o => o.status === 'active');

    if (filters?.type) {
      result = result.filter(o => o.type === filters.type);
    }
    if (filters?.cryptoAsset && filters.cryptoAsset !== 'ALL') {
      result = result.filter(o => o.cryptoAsset.toUpperCase() === filters.cryptoAsset!.toUpperCase());
    }
    if (filters?.paymentMethodType && filters.paymentMethodType !== 'ALL') {
      result = result.filter(o => o.paymentMethods.some(pm => pm.name.toLowerCase().includes(filters.paymentMethodType!.toLowerCase()) || pm.type === filters.paymentMethodType));
    }
    if (filters?.fiatAmount && filters.fiatAmount > 0) {
      result = result.filter(o => filters.fiatAmount! >= o.minLimitFiat && filters.fiatAmount! <= o.maxLimitFiat);
    }

    return result;
  }

  public getOfferById(id: string): P2POffer | undefined {
    return this.offers.find(o => o.id === id);
  }

  // Create a new P2P ad/offer
  public createOffer(newOffer: Omit<P2POffer, 'id' | 'createdAt' | 'status'>): P2POffer {
    const offer: P2POffer = {
      ...newOffer,
      id: `offer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: Date.now(),
      status: 'active'
    };
    this.offers.unshift(offer);
    this.saveOffersToStorage();

    // Broadcast to server
    fetch('/api/p2p/offers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(offer)
    }).catch(() => {});

    return offer;
  }

  public deleteOffer(id: string): boolean {
    const idx = this.offers.findIndex(o => o.id === id);
    if (idx !== -1) {
      this.offers.splice(idx, 1);
      this.saveOffersToStorage();
      fetch(`/api/p2p/offers/${id}`, { method: 'DELETE' }).catch(() => {});
      return true;
    }
    return false;
  }

  // Orders
  public getOrders(userAddress?: string): P2POrder[] {
    if (!this.isInitialized) this.loadFromStorage();
    if (!userAddress) return this.orders;
    const addr = userAddress.toLowerCase();
    return this.orders.filter(o => 
      o.buyerAddress.toLowerCase() === addr || o.sellerAddress.toLowerCase() === addr
    ).sort((a, b) => b.createdAt - a.createdAt);
  }

  public getOrderById(id: string): P2POrder | undefined {
    return this.orders.find(o => o.id === id);
  }

  // Create a new P2P trade order
  public createOrder(params: {
    offer: P2POffer;
    takerAddress: string;
    takerName: string;
    takerType: 'buy' | 'sell';
    cryptoAmount: number;
    fiatAmount: number;
    selectedPaymentMethod: P2PPaymentMethod;
  }): P2POrder {
    const { offer, takerAddress, takerName, takerType, cryptoAmount, fiatAmount, selectedPaymentMethod } = params;
    const now = Date.now();
    const orderNumber = `P2P-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    let buyerAddress = '';
    let buyerName = '';
    let sellerAddress = '';
    let sellerName = '';

    if (takerType === 'buy') {
      // User is BUYING crypto from the maker (seller)
      buyerAddress = takerAddress;
      buyerName = takerName;
      sellerAddress = offer.creatorAddress;
      sellerName = offer.creatorName;
    } else {
      // User is SELLING crypto to the maker (buyer)
      sellerAddress = takerAddress;
      sellerName = takerName;
      buyerAddress = offer.creatorAddress;
      buyerName = offer.creatorName;
    }

    const order: P2POrder = {
      id: `order-${now}-${Math.random().toString(36).substring(2, 7)}`,
      orderNumber,
      offerId: offer.id,
      takerType,
      buyerAddress,
      buyerName,
      sellerAddress,
      sellerName,
      cryptoAsset: offer.cryptoAsset,
      cryptoSymbol: offer.cryptoSymbol,
      cryptoAmount,
      pricePerUnit: offer.pricePerUnit,
      fiatAmount,
      fiatCurrency: offer.fiatCurrency,
      selectedPaymentMethod,
      status: 'pending_payment',
      escrowStatus: 'locked',
      escrowAmount: cryptoAmount,
      createdAt: now,
      expiresAt: now + (offer.paymentTimeLimitMinutes || 15) * 60 * 1000,
      messages: [
        {
          id: `msg-${now}-1`,
          senderAddress: 'system',
          senderName: 'Sistem Escrow BaseRocky',
          text: `Pesanan ${orderNumber} berhasil dibuat. Sebanyak ${cryptoAmount.toLocaleString()} ${offer.cryptoSymbol} telah DIKUNCI di rekening bersama Escrow. Dana penjual aman dan tidak dapat ditarik selama transaksi berlangsung.`,
          timestamp: now,
          isSystem: true
        },
        {
          id: `msg-${now}-2`,
          senderAddress: offer.creatorAddress,
          senderName: offer.creatorName,
          text: `Halo ${takerName}! Silakan transfer sejumlah Rp ${fiatAmount.toLocaleString('id-ID')} ke rekening ${selectedPaymentMethod.name} (${selectedPaymentMethod.accountNumber} a.n. ${selectedPaymentMethod.accountHolder}). Jangan lupa klik 'Saya Sudah Bayar' setelah transfer selesai.`,
          timestamp: now + 500
        }
      ]
    };

    this.orders.unshift(order);
    this.saveOrdersToStorage();

    // Broadcast to server
    fetch('/api/p2p/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    }).catch(() => {});

    return order;
  }

  // Mark order as paid by buyer
  public markOrderAsPaid(orderId: string, proofImageUrl?: string, note?: string): P2POrder {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) throw new Error('Order tidak ditemukan');

    const now = Date.now();
    order.status = 'paid_pending_release';
    order.paidAt = now;
    if (proofImageUrl) {
      order.paymentProofImageUrl = proofImageUrl;
    }

    order.messages.push({
      id: `msg-${now}-${Math.random().toString(36).substring(2, 6)}`,
      senderAddress: 'system',
      senderName: 'Sistem Escrow',
      text: `Pembeli telah menandai pembayaran SELESAI. Penjual diwajibkan memeriksa mutasi rekening dan melepaskan kripto jika dana sudah masuk.`,
      timestamp: now,
      isSystem: true
    });

    if (note) {
      order.messages.push({
        id: `msg-${now}-note`,
        senderAddress: order.buyerAddress,
        senderName: order.buyerName,
        text: `Catatan pembayaran: ${note}`,
        timestamp: now + 100
      });
    }

    if (proofImageUrl) {
      order.messages.push({
        id: `msg-${now}-proof`,
        senderAddress: order.buyerAddress,
        senderName: order.buyerName,
        text: 'Bukti transfer telah dilampirkan.',
        proofImageUrl,
        timestamp: now + 200
      });
    }

    this.saveOrdersToStorage();
    fetch(`/api/p2p/orders/${orderId}/mark-paid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ proofImageUrl, note })
    }).catch(() => {});

    return order;
  }

  // Release crypto escrow by seller
  public releaseEscrow(orderId: string): P2POrder {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) throw new Error('Order tidak ditemukan');

    const now = Date.now();
    order.status = 'completed';
    order.escrowStatus = 'released';
    order.completedAt = now;

    order.messages.push({
      id: `msg-${now}-${Math.random().toString(36).substring(2, 6)}`,
      senderAddress: 'system',
      senderName: 'Sistem Escrow',
      text: `Penjual telah mengonfirmasi penerimaan dana Rupiah! Sebanyak ${order.cryptoAmount.toLocaleString()} ${order.cryptoSymbol} telah DILEPASKAN dari Escrow dan masuk ke dompet ${order.buyerName} (${order.buyerAddress}). Transaksi P2P SELESAI.`,
      timestamp: now,
      isSystem: true
    });

    this.saveOrdersToStorage();
    fetch(`/api/p2p/orders/${orderId}/release`, { method: 'POST' }).catch(() => {});

    return order;
  }

  // Cancel order
  public cancelOrder(orderId: string, reason?: string): P2POrder {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) throw new Error('Order tidak ditemukan');

    const now = Date.now();
    order.status = 'cancelled';
    order.escrowStatus = 'refunded';
    order.cancelledAt = now;

    order.messages.push({
      id: `msg-${now}-${Math.random().toString(36).substring(2, 6)}`,
      senderAddress: 'system',
      senderName: 'Sistem Escrow',
      text: `Pesanan P2P DIBATALKAN (${reason || 'Dibatalkan oleh pengguna'}). Aset kripto sebanyak ${order.cryptoAmount.toLocaleString()} ${order.cryptoSymbol} telah dikembalikan ke dompet penjual.`,
      timestamp: now,
      isSystem: true
    });

    this.saveOrdersToStorage();
    fetch(`/api/p2p/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    }).catch(() => {});

    return order;
  }

  // Dispute order
  public disputeOrder(orderId: string, reason: string): P2POrder {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) throw new Error('Order tidak ditemukan');

    const now = Date.now();
    order.status = 'disputed';
    order.disputedAt = now;
    order.disputeReason = reason;

    order.messages.push({
      id: `msg-${now}-${Math.random().toString(36).substring(2, 6)}`,
      senderAddress: 'system',
      senderName: 'Sistem Mediasi Sengketa',
      text: `⚠️ SENGKETA DIAJUKAN: "${reason}". Aset kripto tetap diamankan di rekening Escrow. Tim Mediasi Admin BaseRocky sedang meninjau bukti transaksi. Silakan unggah bukti transfer dan riwayat mutasi bank Anda.`,
      timestamp: now,
      isSystem: true
    });

    this.saveOrdersToStorage();
    fetch(`/api/p2p/orders/${orderId}/dispute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    }).catch(() => {});

    return order;
  }

  // Send message in P2P chat
  public sendChatMessage(orderId: string, senderAddress: string, senderName: string, text: string, proofImageUrl?: string): P2PChatMessage {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) throw new Error('Order tidak ditemukan');

    const msg: P2PChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      senderAddress,
      senderName,
      text,
      proofImageUrl,
      timestamp: Date.now()
    };

    order.messages.push(msg);
    this.saveOrdersToStorage();

    fetch(`/api/p2p/orders/${orderId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msg)
    }).catch(() => {});

    return msg;
  }
}

export const p2pService = new P2PService();
