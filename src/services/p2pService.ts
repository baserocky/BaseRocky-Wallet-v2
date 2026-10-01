import { P2POffer, P2POrder, P2PChatMessage, P2PPaymentMethod, NetworkId } from '../types';

const STORAGE_OFFERS_KEY = 'baserocky_p2p_offers_v1';
const STORAGE_ORDERS_KEY = 'baserocky_p2p_orders_v1';

// Default market offers - Empty by default so users are never misled by mock/simulated merchants
export const DEFAULT_P2P_OFFERS: P2POffer[] = [];

// Helper to identify and purge simulated/mock offers
export const isSimulatedP2POffer = (offer: P2POffer | any): boolean => {
  if (!offer) return false;
  const id = String(offer.id || '').toLowerCase();
  const name = String(offer.creatorName || '').toLowerCase();
  return (
    id.startsWith('offer-usdt-rockyexpress') ||
    id.startsWith('offer-usdt-garuda') ||
    id.startsWith('offer-eth-sultan') ||
    id.startsWith('offer-sell-usdt-cashout') ||
    id.startsWith('offer-sell-brock-buyback') ||
    id.startsWith('offer-brock-official') ||
    name.includes('rockyexpress') ||
    name.includes('garudacrypto') ||
    name.includes('sultancrypto') ||
    name.includes('cashoutindo') ||
    name.includes('buyback desk')
  );
};

class P2PService {
  private offers: P2POffer[] = [];
  private orders: P2POrder[] = [];
  private isInitialized = false;

  constructor() {
    this.loadFromStorage();
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        this.syncWithServer().catch(() => {});
      }, 50);
    }
  }

  private loadFromStorage() {
    try {
      const rawOffers = localStorage.getItem(STORAGE_OFFERS_KEY);
      if (rawOffers) {
        const parsed = JSON.parse(rawOffers);
        if (Array.isArray(parsed)) {
          // Strictly purge all simulation offers
          const cleaned = parsed.filter(o => !isSimulatedP2POffer(o));
          this.offers = cleaned;
          if (cleaned.length !== parsed.length) {
            this.saveOffersToStorage();
          }
        } else {
          this.offers = [];
          this.saveOffersToStorage();
        }
      } else {
        this.offers = [];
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
      this.offers = [];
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

  // Sync with server if available (Bidirectional global sync across all devices)
  public async syncWithServer(): Promise<void> {
    try {
      const res = await fetch('/api/p2p/sync');
      if (res.ok) {
        const data = await res.json();
        
        // 1. Process server offers
        const serverOffers: P2POffer[] = Array.isArray(data.offers)
          ? data.offers.filter((o: any) => !isSimulatedP2POffer(o))
          : [];

        // 2. Identify local active offers that the server doesn't have yet (e.g. created on this device)
        const localActiveOffers = this.offers.filter(o => !isSimulatedP2POffer(o) && o.status === 'active');
        const missingOnServer = localActiveOffers.filter(lo => !serverOffers.some(so => so.id === lo.id));

        // Push any missing local offers to the server so other phones (Hp B) can immediately see them
        if (missingOnServer.length > 0) {
          for (const missing of missingOnServer) {
            fetch('/api/p2p/offers', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(missing)
            }).catch(() => {});
          }
        }

        // 3. Merge server offers with local offers (avoiding duplicates)
        const offerMap = new Map<string, P2POffer>();
        serverOffers.forEach(o => offerMap.set(o.id, o));
        missingOnServer.forEach(o => offerMap.set(o.id, o));

        this.offers = Array.from(offerMap.values());
        this.saveOffersToStorage();

        // 4. Process server orders
        const serverOrders: P2POrder[] = Array.isArray(data.orders) ? data.orders : [];
        const localOrders = this.orders || [];
        const orderMap = new Map<string, P2POrder>();
        serverOrders.forEach(o => orderMap.set(o.id, o));
        localOrders.forEach(o => {
          if (!orderMap.has(o.id)) {
            orderMap.set(o.id, o);
            fetch('/api/p2p/orders', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(o)
            }).catch(() => {});
          }
        });

        this.orders = Array.from(orderMap.values());
        this.saveOrdersToStorage();

        // 5. Process verified merchants across all devices (Hp A <-> Hp B)
        if (Array.isArray(data.merchants) && data.merchants.length > 0) {
          try {
            const rawFeatures = localStorage.getItem('baserocky_system_features_v1');
            let features: any = {};
            if (rawFeatures) features = JSON.parse(rawFeatures);
            const currentMerchants: any[] = features.p2pVerifiedMerchants || [];
            const merchantMap = new Map<string, any>();
            currentMerchants.forEach(m => merchantMap.set((m.walletAddress || '').toLowerCase().trim(), m));
            data.merchants.forEach((m: any) => merchantMap.set((m.walletAddress || '').toLowerCase().trim(), m));
            features.p2pVerifiedMerchants = Array.from(merchantMap.values());
            localStorage.setItem('baserocky_system_features_v1', JSON.stringify(features));
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('system-features-updated', { detail: features }));
              window.dispatchEvent(new CustomEvent('p2p-merchants-updated', { detail: features.p2pVerifiedMerchants }));
            }
          } catch {}
        }

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
          window.dispatchEvent(new CustomEvent('p2p-orders-updated'));
        }
      }
    } catch (e) {
      console.warn('[P2P] Failed to sync with server:', e);
    }
  }

  // Get all offers (for developer/admin control)
  public getAllOffers(): P2POffer[] {
    if (!this.isInitialized) this.loadFromStorage();
    return [...this.offers];
  }

  // Purge any simulated or mock offers permanently
  public purgeSimulationOffers(): number {
    if (!this.isInitialized) this.loadFromStorage();
    const countBefore = this.offers.length;
    this.offers = this.offers.filter(o => !isSimulatedP2POffer(o));
    const removedCount = countBefore - this.offers.length;
    this.saveOffersToStorage();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
    }
    // Also notify server
    fetch('/api/p2p/offers/purge-simulation', { method: 'POST' }).catch(() => {});
    return removedCount;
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
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
    }

    // Broadcast to server
    fetch('/api/p2p/offers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(offer)
    }).catch(() => {});

    // If marked as merchant or has verification badge, also ensure merchant profile is registered globally
    if (offer.isMerchant && offer.creatorAddress) {
      fetch('/api/p2p/merchants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress: offer.creatorAddress,
          name: offer.creatorName || 'Merchant Mandiri',
          badge: offer.verificationBadge || 'blue',
          depositBondUsd: 1000,
          completionRate: offer.creatorCompletionRate || 100.0,
          ordersCompleted: offer.creatorOrdersCompleted || 1,
          isActive: true
        })
      }).catch(() => {});
    }

    return offer;
  }

  public updateOffer(id: string, updates: Partial<P2POffer>): P2POffer | null {
    if (!this.isInitialized) this.loadFromStorage();
    const idx = this.offers.findIndex(o => o.id === id);
    if (idx === -1) return null;

    this.offers[idx] = {
      ...this.offers[idx],
      ...updates
    };

    this.saveOffersToStorage();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
    }

    fetch(`/api/p2p/offers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.offers[idx])
    }).catch(() => {});

    return this.offers[idx];
  }

  public deleteOffer(id: string): boolean {
    const idx = this.offers.findIndex(o => o.id === id);
    if (idx !== -1) {
      this.offers.splice(idx, 1);
      this.saveOffersToStorage();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
      }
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
          text: `Halo ${takerName}! Silakan transfer sejumlah IDR ${fiatAmount.toLocaleString('id-ID')} ke rekening ${selectedPaymentMethod.name} (${selectedPaymentMethod.accountNumber} a.n. ${selectedPaymentMethod.accountHolder}). Jangan lupa klik 'Saya Sudah Bayar' setelah transfer selesai.`,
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
