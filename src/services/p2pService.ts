import {
  P2POffer,
  P2POrder,
  P2PChatMessage,
  P2PPaymentMethod,
  RekberCategory,
  RekberEscrowConfig,
  DEFAULT_REKBER_ESCROW_CONFIG,
  NetworkId
} from '../types';
import {
  apiFetch,
  adminFetch,
  resolveApiUrl,
  isAdminSessionActiveSync,
  getConfiguredBackendUrl,
  isNativeLocalhostOrigin,
  BACKEND_URL_CHANGED_EVENT
} from './adminAuthService';
import { getStoredAppLanguage } from './i18n';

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
  private rekberFeePercent = 0;
  private rekberEscrowConfig: RekberEscrowConfig = { ...DEFAULT_REKBER_ESCROW_CONFIG };
  private isInitialized = false;
  private eventSource: EventSource | null = null;
  private activeStreamAddress = '';
  private serverSyncIssue: 'missing_backend' | 'warmup' | 'google_auth' | null = null;

  constructor() {
    this.loadFromStorage();
    if (typeof window !== 'undefined') {
      window.addEventListener(BACKEND_URL_CHANGED_EVENT, () => {
        this.serverSyncIssue = null;
        const addr = this.activeStreamAddress;
        this.stopRealtimeSync();
        if (addr) {
          this.startRealtimeSync(addr);
        }
        this.syncWithServer(addr || undefined).catch(() => {});
      });
      setTimeout(() => {
        this.syncWithServer().catch(() => {});
      }, 50);
    }
  }

  public getServerSyncIssue(): 'missing_backend' | 'warmup' | 'google_auth' | null {
    return this.serverSyncIssue;
  }

  private async requestP2PJson<T = any>(
    path: string,
    init: RequestInit = {},
    fallbackError?: string,
    useAdminAuth = false
  ): Promise<T> {
    const isId = getStoredAppLanguage() === 'id';
    const resolvedFallback = fallbackError || (isId ? 'Gagal memproses permintaan ke server Rekber' : 'Failed to process request to Escrow server');
    const doFetch = () => (useAdminAuth ? adminFetch(path, init) : apiFetch(path, init));
    let res = await doFetch();
    let text = await res.text().catch(() => '');
    let trimmed = text.trim();
    let ct = String(res.headers.get('content-type') || '').toLowerCase();

    const isWarmupHtml = (body: string) => {
      const low = body.toLowerCase();
      return (
        low.includes('warmup') ||
        low.includes('waking up') ||
        low.includes('starting up') ||
        low.includes('please wait while')
      );
    };

    // Retry once automatically if Cloud Run container is waking up or restarting
    if ((res.status === 502 || res.status === 503 || isWarmupHtml(trimmed)) && (!init.method || init.method.toUpperCase() === 'GET' || isWarmupHtml(trimmed))) {
      await new Promise((r) => setTimeout(r, 1200));
      res = await doFetch();
      text = await res.text().catch(() => '');
      trimmed = text.trim();
      ct = String(res.headers.get('content-type') || '').toLowerCase();
    }

    if (!trimmed) {
      throw new Error(
        res.ok
          ? (isId ? 'Server mengembalikan respons kosong.' : 'Server returned an empty response.')
          : `${resolvedFallback} (HTTP ${res.status})`
      );
    }

    if (trimmed.startsWith('<') || ct.includes('text/html')) {
      const low = trimmed.toLowerCase();
      if (isWarmupHtml(low)) {
        this.serverSyncIssue = 'warmup';
        throw new Error(
          isId
            ? 'Server backend sedang memulai ulang (warmup). Tunggu 3–5 detik lalu coba lagi.'
            : 'Backend server is starting up (warmup). Please wait 3–5 seconds and try again.'
        );
      }
      if (low.includes('accounts.google.com') || low.includes('sign in - google') || low.includes('forbidden')) {
        this.serverSyncIssue = 'google_auth';
        throw new Error(
          isId
            ? 'Server membutuhkan autentikasi akses. Buka URL Server aktif langsung di browser atau hubungkan URL Server Backend di Pengaturan.'
            : 'Server requires access authentication. Open the active Server URL directly in your browser or connect the Backend Server URL in Settings.'
        );
      }
      this.serverSyncIssue = 'missing_backend';
      const noConfiguredUrl = !getConfiguredBackendUrl();
      if (isNativeLocalhostOrigin() && noConfiguredUrl) {
        throw new Error(
          isId
            ? 'Aplikasi lokal/APK belum terhubung ke URL Server Backend. Hubungkan URL Server Backend BaseRocky agar Rekber & Toko Global aktif.'
            : 'Local app/APK is not connected to a Backend Server URL. Connect the BaseRocky Backend Server URL to enable Escrow & Global Store.'
        );
      }
      throw new Error(
        isId
          ? 'Host aplikasi saat ini hanya menyajikan halaman statis tanpa backend API Rekber. Hubungkan URL Server Backend BaseRocky di bawah atau buka langsung dari URL Server aktif.'
          : 'The current app host only serves static pages without the Escrow API backend. Connect the BaseRocky Backend Server URL below or open directly from the active Server URL.'
      );
    }

    let parsed: any;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error(`${resolvedFallback} (${isId ? 'respons server bukan JSON valid' : 'invalid JSON response'}, HTTP ${res.status})`);
    }

    this.serverSyncIssue = null;
    if (!res.ok) {
      throw new Error(parsed?.error || parsed?.message || `${resolvedFallback} (HTTP ${res.status})`);
    }
    return parsed as T;
  }

  private loadFromStorage() {
    try {
      const rawOffers = localStorage.getItem(STORAGE_OFFERS_KEY);
      if (rawOffers) {
        const parsed = JSON.parse(rawOffers);
        if (Array.isArray(parsed)) {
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

      const rawFeatures = localStorage.getItem('baserocky_system_features_v1');
      if (rawFeatures) {
        const parsedFeatures = JSON.parse(rawFeatures);
        if (typeof parsedFeatures?.rekberFeePercent === 'number' && Number.isFinite(parsedFeatures.rekberFeePercent)) {
          this.rekberFeePercent = Math.max(0, Math.min(10, parsedFeatures.rekberFeePercent));
        }
        if (parsedFeatures?.rekberEscrowConfig && typeof parsedFeatures.rekberEscrowConfig === 'object') {
          this.rekberEscrowConfig = {
            ...DEFAULT_REKBER_ESCROW_CONFIG,
            ...parsedFeatures.rekberEscrowConfig
          };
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

  private upsertLocalOrder(order: P2POrder) {
    if (!order || !order.id) return;
    const idx = this.orders.findIndex(o => o.id === order.id);
    if (idx !== -1) {
      this.orders[idx] = order;
    } else {
      this.orders.unshift(order);
    }
    this.saveOrdersToStorage();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('p2p-orders-updated', { detail: order }));
    }
  }

  private upsertLocalOffer(offer: P2POffer) {
    if (!offer || !offer.id || isSimulatedP2POffer(offer)) return;
    const idx = this.offers.findIndex(o => o.id === offer.id);
    if (idx !== -1) {
      this.offers[idx] = offer;
    } else {
      this.offers.unshift(offer);
    }
    this.saveOffersToStorage();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('p2p-offers-updated', { detail: offer }));
    }
  }

  private isRecentLocalAdminConfigEdit(): boolean {
    try {
      const ts = Number(localStorage.getItem('baserocky_dev_control_local_timestamp_v1') || 0);
      return ts > 0 && Date.now() - ts < 120000;
    } catch {
      return false;
    }
  }

  private applyRekberFeeFromServer(rawFee: number): void {
    const cleanFee = Math.max(0, Math.min(10, Number(rawFee) || 0));
    if (this.isRecentLocalAdminConfigEdit()) return;
    this.rekberFeePercent = cleanFee;
    try {
      const rawFeatures = localStorage.getItem('baserocky_system_features_v1');
      const features: any = rawFeatures ? JSON.parse(rawFeatures) : {};
      if (features.rekberFeePercent !== cleanFee) {
        features.rekberFeePercent = cleanFee;
        localStorage.setItem('baserocky_system_features_v1', JSON.stringify(features));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('system-features-updated', { detail: features }));
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('p2p-config-updated', {
            detail: { rekberFeePercent: cleanFee, rekberEscrowConfig: this.rekberEscrowConfig }
          })
        );
      }
    } catch {}
  }

  private applyRekberEscrowConfigFromServer(rawConfig: Partial<RekberEscrowConfig> | null | undefined): void {
    if (!rawConfig || typeof rawConfig !== 'object') return;
    if (this.isRecentLocalAdminConfigEdit()) return;
    const merged: RekberEscrowConfig = {
      ...DEFAULT_REKBER_ESCROW_CONFIG,
      ...this.rekberEscrowConfig,
      ...rawConfig
    };
    this.rekberEscrowConfig = merged;
    try {
      const rawFeatures = localStorage.getItem('baserocky_system_features_v1');
      const features: any = rawFeatures ? JSON.parse(rawFeatures) : {};
      features.rekberEscrowConfig = merged;
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(features));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('system-features-updated', { detail: features }));
        window.dispatchEvent(
          new CustomEvent('p2p-config-updated', {
            detail: { rekberFeePercent: this.rekberFeePercent, rekberEscrowConfig: merged }
          })
        );
      }
    } catch {}
  }

  private applyVerifiedMerchantsUpdate(merchants: any[]) {
    if (!Array.isArray(merchants)) return;
    try {
      const rawFeatures = localStorage.getItem('baserocky_system_features_v1');
      let features: any = {};
      if (rawFeatures) features = JSON.parse(rawFeatures);
      const currentMerchants: any[] = features.p2pVerifiedMerchants || [];
      const merchantMap = new Map<string, any>();
      currentMerchants.forEach(m => merchantMap.set((m.walletAddress || '').toLowerCase().trim(), m));
      merchants.forEach((m: any) => merchantMap.set((m.walletAddress || '').toLowerCase().trim(), m));
      features.p2pVerifiedMerchants = Array.from(merchantMap.values());
      if (!this.isRecentLocalAdminConfigEdit() && (this.rekberFeePercent > 0 || features.rekberFeePercent === undefined)) {
        features.rekberFeePercent = this.rekberFeePercent;
      }
      localStorage.setItem('baserocky_system_features_v1', JSON.stringify(features));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('system-features-updated', { detail: features }));
        window.dispatchEvent(new CustomEvent('p2p-merchants-updated', { detail: features.p2pVerifiedMerchants }));
      }
    } catch {}
  }

  public async syncWalletBalanceFromServer(userAddress?: string): Promise<void> {
    if (!userAddress || typeof window === 'undefined') return;
    try {
      const isId = getStoredAppLanguage() === 'id';
      const data = await this.requestP2PJson(
        `/api/balances?address=${encodeURIComponent(userAddress)}`,
        { cache: 'no-store' },
        isId ? 'Gagal sinkronisasi saldo' : 'Failed to sync balance'
      );
      if (!data?.success || !data?.balances || typeof data.balances !== 'object') return;
      const rawLocal = localStorage.getItem('baserocky_balances_v1');
      const localMap = rawLocal ? JSON.parse(rawLocal) : {};
      const merged = { ...localMap };
      Object.entries(data.balances).forEach(([addrKey, netMap]: [string, any]) => {
        if (!netMap || typeof netMap !== 'object') return;
        merged[addrKey] = { ...(merged[addrKey] || {}) };
        Object.entries(netMap).forEach(([netId, tokMap]: [string, any]) => {
          if (!tokMap || typeof tokMap !== 'object') return;
          merged[addrKey][netId] = { ...(merged[addrKey][netId] || {}), ...tokMap };
        });
      });
      localStorage.setItem('baserocky_balances_v1', JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent('baserocky_balances_updated', { detail: { balances: merged } }));
    } catch {}
  }

  public getRekberFeePercent(): number {
    return this.rekberFeePercent;
  }

  public setRekberFeePercent(fee: number): void {
    const clean = Math.max(0, Math.min(10, Math.round((Number(fee) || 0) * 100) / 100));
    this.rekberFeePercent = clean;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('p2p-config-updated', {
          detail: { rekberFeePercent: clean, rekberEscrowConfig: this.rekberEscrowConfig }
        })
      );
    }
  }

  public getRekberEscrowConfig(): RekberEscrowConfig {
    return this.rekberEscrowConfig;
  }

  public setRekberEscrowConfig(config: RekberEscrowConfig): void {
    this.rekberEscrowConfig = {
      ...DEFAULT_REKBER_ESCROW_CONFIG,
      ...config
    };
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('p2p-config-updated', {
          detail: { rekberFeePercent: this.rekberFeePercent, rekberEscrowConfig: this.rekberEscrowConfig }
        })
      );
    }
  }

  // Real-time SSE subscription so all stores/services & Rekber orders update instantly across phones
  public startRealtimeSync(userAddress?: string): void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    const cleanAddr = String(userAddress || '').trim().toLowerCase();
    if (this.eventSource && this.activeStreamAddress === cleanAddr) return;
    this.stopRealtimeSync();
    this.activeStreamAddress = cleanAddr;

    try {
      const qs = cleanAddr ? `?userAddress=${encodeURIComponent(cleanAddr)}` : '';
      const streamUrl = resolveApiUrl(`/api/p2p/stream${qs}`);
      const es = new EventSource(streamUrl);
      this.eventSource = es;

      const handlePayload = (rawData: string) => {
        try {
          const data = JSON.parse(rawData);
          if (typeof data.rekberFeePercent === 'number') {
            this.applyRekberFeeFromServer(data.rekberFeePercent);
          }
          if (data.rekberEscrowConfig && typeof data.rekberEscrowConfig === 'object') {
            this.applyRekberEscrowConfigFromServer(data.rekberEscrowConfig);
          }
          if (Array.isArray(data.offers)) {
            this.offers = data.offers.filter((o: any) => !isSimulatedP2POffer(o));
            this.saveOffersToStorage();
            window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
          } else if (data.offer) {
            this.upsertLocalOffer(data.offer);
          }
          if (Array.isArray(data.orders)) {
            const map = new Map<string, P2POrder>();
            this.orders.forEach(o => map.set(o.id, o));
            data.orders.forEach((o: P2POrder) => map.set(o.id, o));
            this.orders = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
            this.saveOrdersToStorage();
            window.dispatchEvent(new CustomEvent('p2p-orders-updated'));
          } else if (data.order) {
            this.upsertLocalOrder(data.order);
          }
          if (Array.isArray(data.merchants)) {
            this.applyVerifiedMerchantsUpdate(data.merchants);
          }
          if (
            data.balanceUpdatedFor &&
            cleanAddr &&
            String(data.balanceUpdatedFor).toLowerCase() === cleanAddr
          ) {
            this.syncWalletBalanceFromServer(cleanAddr).catch(() => {});
          }
        } catch {}
      };

      es.addEventListener('init', (ev: any) => handlePayload(ev.data));
      es.addEventListener('offer_upserted', (ev: any) => handlePayload(ev.data));
      es.addEventListener('offer_deleted', (ev: any) => {
        try {
          const data = JSON.parse(ev.data);
          if (data?.id) {
            this.offers = this.offers.filter(o => o.id !== data.id);
            this.saveOffersToStorage();
            window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
          }
        } catch {}
      });
      es.addEventListener('offers_synced', (ev: any) => handlePayload(ev.data));
      es.addEventListener('order_updated', (ev: any) => handlePayload(ev.data));
      es.addEventListener('merchants_updated', (ev: any) => handlePayload(ev.data));
      es.addEventListener('config_updated', (ev: any) => handlePayload(ev.data));
      es.onerror = () => {
        // Keep silent; EventSource auto-reconnects and polling fallback continues
      };
    } catch {}
  }

  public stopRealtimeSync(): void {
    if (this.eventSource) {
      try {
        this.eventSource.close();
      } catch {}
      this.eventSource = null;
      this.activeStreamAddress = '';
    }
  }

  // Sync with server (Bidirectional global sync across all devices)
  public async syncWithServer(userAddress?: string): Promise<void> {
    try {
      const cleanAddr = String(userAddress || '').trim();
      const qs = cleanAddr ? `?userAddress=${encodeURIComponent(cleanAddr)}` : '';
      const isId = getStoredAppLanguage() === 'id';
      const data = await this.requestP2PJson(
        `/api/p2p/sync${qs}`,
        { cache: 'no-store' },
        isId ? 'Gagal sinkronisasi etalase global' : 'Failed to sync global marketplace'
      );
      if (data) {
        if (typeof data.rekberFeePercent === 'number') {
          this.applyRekberFeeFromServer(data.rekberFeePercent);
        }
        if (data.rekberEscrowConfig && typeof data.rekberEscrowConfig === 'object') {
          this.applyRekberEscrowConfigFromServer(data.rekberEscrowConfig);
        }

        // 1. Server offers are global across all user devices
        const serverOffers: P2POffer[] = Array.isArray(data.offers)
          ? data.offers.filter((o: any) => !isSimulatedP2POffer(o))
          : [];

        // 2. Only preserve very fresh (< 2 min) local active offers that may not have finished uploading yet;
        // stale offers missing from server were deleted/closed globally and must not be resurrected.
        const freshCutoff = Date.now() - 120_000;
        const freshUnsyncedOffers = this.offers.filter(
          o =>
            !isSimulatedP2POffer(o) &&
            o.status === 'active' &&
            Number(o.createdAt || 0) >= freshCutoff &&
            !serverOffers.some(so => so.id === o.id)
        );
        if (freshUnsyncedOffers.length > 0) {
          for (const pending of freshUnsyncedOffers) {
            apiFetch('/api/p2p/offers', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(pending)
            }).catch(() => {});
          }
        }

        const offerMap = new Map<string, P2POffer>();
        serverOffers.forEach(o => offerMap.set(o.id, o));
        freshUnsyncedOffers.forEach(o => offerMap.set(o.id, o));
        this.offers = Array.from(offerMap.values()).sort((a, b) => b.createdAt - a.createdAt);
        this.saveOffersToStorage();

        // 3. Merge server orders (authoritative state overrides stale local status)
        const serverOrders: P2POrder[] = Array.isArray(data.orders) ? data.orders : [];
        const localOrders = this.orders || [];
        const orderMap = new Map<string, P2POrder>();
        localOrders.forEach(o => orderMap.set(o.id, o));
        serverOrders.forEach(so => orderMap.set(so.id, so));

        this.orders = Array.from(orderMap.values()).sort((a, b) => b.createdAt - a.createdAt);
        this.saveOrdersToStorage();

        if (Array.isArray(data.merchants)) {
          this.applyVerifiedMerchantsUpdate(data.merchants);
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

  public getAllOffers(): P2POffer[] {
    if (!this.isInitialized) this.loadFromStorage();
    return [...this.offers];
  }

  public purgeSimulationOffers(): number {
    if (!this.isInitialized) this.loadFromStorage();
    const countBefore = this.offers.length;
    this.offers = this.offers.filter(o => !isSimulatedP2POffer(o));
    const removedCount = countBefore - this.offers.length;
    this.saveOffersToStorage();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
    }
    if (isAdminSessionActiveSync()) {
      adminFetch('/api/p2p/offers/purge-simulation', { method: 'POST' }).catch(() => {});
    }
    return removedCount;
  }

  // Get offers with universal filters (Toko, Jasa, Akun, Produk Digital, Barang, Kripto)
  public getOffers(filters?: {
    listingCategory?: 'ALL' | RekberCategory;
    type?: 'buy' | 'sell';
    cryptoAsset?: string;
    paymentMethodType?: string;
    fiatAmount?: number;
    searchQuery?: string;
  }): P2POffer[] {
    if (!this.isInitialized) this.loadFromStorage();
    let result = [...this.offers].filter(o => o.status === 'active' && o.isPublicGlobal !== false);

    if (filters?.listingCategory && filters.listingCategory !== 'ALL') {
      const targetCat = String(filters.listingCategory).trim().toLowerCase();
      result = result.filter(o => String(o.listingCategory || 'crypto').trim().toLowerCase() === targetCat);
    }

    if (filters?.type) {
      result = result.filter(o => o.type === filters.type);
    }

    if (filters?.cryptoAsset && filters.cryptoAsset !== 'ALL') {
      result = result.filter(o => String(o.cryptoAsset || '').toUpperCase() === filters.cryptoAsset!.toUpperCase());
    }

    if (filters?.paymentMethodType && filters.paymentMethodType !== 'ALL') {
      if (filters.paymentMethodType === 'wallet_escrow') {
        result = result.filter(
          o =>
            o.settlementMode === 'wallet_escrow' ||
            o.settlementMode === 'both' ||
            (o.listingCategory && o.listingCategory !== 'crypto')
        );
      } else {
        result = result.filter(o =>
          (o.paymentMethods || []).some(
            pm =>
              pm.name.toLowerCase().includes(filters.paymentMethodType!.toLowerCase()) ||
              pm.type === filters.paymentMethodType
          )
        );
      }
    }

    if (filters?.fiatAmount && filters.fiatAmount > 0) {
      result = result.filter(o => filters.fiatAmount! >= o.minLimitFiat && filters.fiatAmount! <= o.maxLimitFiat);
    }

    if (filters?.searchQuery && filters.searchQuery.trim()) {
      const q = filters.searchQuery.trim().toLowerCase();
      result = result.filter(o => {
        const hay = [
          o.title,
          o.storeName,
          o.creatorName,
          o.description,
          o.deliverables,
          o.cryptoAsset,
          o.listingCategory
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }

    return result.sort((a, b) => {
      // Verified stores / newer ads prioritized cleanly
      const badgeScore = (o: P2POffer) =>
        o.verificationBadge === 'gold' ? 2 : o.verificationBadge === 'blue' ? 1 : 0;
      const diff = badgeScore(b) - badgeScore(a);
      if (diff !== 0) return diff;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  public getOfferById(id: string): P2POffer | undefined {
    return this.offers.find(o => o.id === id);
  }

  // Create a new global Store / Service / Account / Crypto ad
  public async createOffer(newOffer: Omit<P2POffer, 'id' | 'createdAt' | 'status'>): Promise<P2POffer> {
    const offer: P2POffer = {
      ...newOffer,
      id: `offer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: Date.now(),
      status: 'active',
      isPublicGlobal: newOffer.isPublicGlobal !== false
    };

    const isId = getStoredAppLanguage() === 'id';
    const data = await this.requestP2PJson(
      '/api/p2p/offers',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(offer)
      },
      isId ? 'Gagal menerbitkan iklan toko/jasa ke server global' : 'Failed to publish store/service listing to global server'
    );
    const savedOffer: P2POffer = data?.offer || offer;
    this.upsertLocalOffer(savedOffer);
    return savedOffer;
  }

  public updateOffer(id: string, updates: Partial<P2POffer>, callerAddress?: string): P2POffer | null {
    if (!this.isInitialized) this.loadFromStorage();
    const idx = this.offers.findIndex(o => o.id === id);
    if (idx === -1) return null;

    this.offers[idx] = { ...this.offers[idx], ...updates };
    this.saveOffersToStorage();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
    }

    const reqFn = isAdminSessionActiveSync() ? adminFetch : apiFetch;
    reqFn(`/api/p2p/offers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...this.offers[idx], callerAddress })
    }).catch(() => {});

    return this.offers[idx];
  }

  public deleteOffer(id: string, callerAddress?: string): boolean {
    const idx = this.offers.findIndex(o => o.id === id);
    if (idx !== -1) {
      const target = this.offers[idx];
      this.offers.splice(idx, 1);
      this.saveOffersToStorage();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('p2p-offers-updated'));
      }
      const qs = callerAddress ? `?callerAddress=${encodeURIComponent(callerAddress)}` : '';
      const reqFn = isAdminSessionActiveSync() ? adminFetch : apiFetch;
      reqFn(`/api/p2p/offers/${id}${qs}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callerAddress: callerAddress || target.creatorAddress })
      }).catch(() => {});
      return true;
    }
    return false;
  }

  // Orders
  public getOrders(userAddress?: string): P2POrder[] {
    if (!this.isInitialized) this.loadFromStorage();
    if (!userAddress) return [...this.orders].sort((a, b) => b.createdAt - a.createdAt);
    const addr = userAddress.toLowerCase().trim();
    return this.orders
      .filter(
        o =>
          (o.buyerAddress && o.buyerAddress.toLowerCase() === addr) ||
          (o.sellerAddress && o.sellerAddress.toLowerCase() === addr)
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  public getOrderById(id: string): P2POrder | undefined {
    return this.orders.find(o => o.id === id);
  }

  // Create a new P2P / Marketplace Rekber order from a listing
  public async createOrder(params: {
    offer: P2POffer;
    takerAddress: string;
    takerName: string;
    takerType: 'buy' | 'sell';
    cryptoAmount: number;
    fiatAmount: number;
    selectedPaymentMethod: P2PPaymentMethod;
    settlementMode?: 'wallet_escrow' | 'manual_transfer';
    escrowCurrency?: 'IDR' | 'USDT';
    buyerNote?: string;
  }): Promise<P2POrder> {
    const {
      offer,
      takerAddress,
      takerName,
      takerType,
      cryptoAmount,
      fiatAmount,
      selectedPaymentMethod,
      settlementMode,
      escrowCurrency,
      buyerNote
    } = params;
    const now = Date.now();
    const category = offer.listingCategory || 'crypto';
    const isUniversal = category !== 'crypto';
    const prefix = isUniversal ? 'RKB' : 'P2P';
    const orderNumber = `${prefix}-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const inviteCode = `RKB-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    let buyerAddress = '';
    let buyerName = '';
    let sellerAddress = '';
    let sellerName = '';

    if (takerType === 'buy') {
      buyerAddress = takerAddress;
      buyerName = takerName;
      sellerAddress = offer.creatorAddress;
      sellerName = offer.storeName || offer.creatorName;
    } else {
      sellerAddress = takerAddress;
      sellerName = takerName;
      buyerAddress = offer.creatorAddress;
      buyerName = offer.storeName || offer.creatorName;
    }

    const resolvedSettlement: 'wallet_escrow' | 'manual_transfer' =
      settlementMode ||
      (selectedPaymentMethod.type === 'wallet_escrow' ? 'wallet_escrow' : 'manual_transfer');

    const isId = getStoredAppLanguage() === 'id';
    const orderTitle = offer.title || (isId ? `${takerType === 'buy' ? 'Beli' : 'Jual'} ${offer.cryptoSymbol}` : `${takerType === 'buy' ? 'Buy' : 'Sell'} ${offer.cryptoSymbol}`);

    const introText = isUniversal
      ? (isId
          ? `Room Rekber ${orderNumber} (${orderTitle}) aktif. Kode Undangan: ${inviteCode}. ${
              resolvedSettlement === 'wallet_escrow'
                ? 'Silakan Pembeli klik "Kunci Saldo Dompet ke Escrow" agar Penjual bisa memproses penyerahan akun/jasa dengan aman.'
                : `Silakan transfer IDR ${fiatAmount.toLocaleString('id-ID')} lalu unggah bukti bayar agar Penjual menyerahkan pesanan di room ini.`
            }`
          : `Escrow Room ${orderNumber} (${orderTitle}) is active. Invite Code: ${inviteCode}. ${
              resolvedSettlement === 'wallet_escrow'
                ? 'Buyer, please click "Lock Wallet Balance to Escrow" so the Seller can safely deliver the account/service.'
                : `Please transfer IDR ${fiatAmount.toLocaleString('id-ID')} and upload payment proof so the Seller can deliver in this room.`
            }`)
      : (isId
          ? `Pesanan ${orderNumber} berhasil dibuat. Sebanyak ${cryptoAmount.toLocaleString()} ${offer.cryptoSymbol} diamankan dengan perlindungan Escrow BaseRocky.`
          : `Order ${orderNumber} created successfully. ${cryptoAmount.toLocaleString()} ${offer.cryptoSymbol} is secured under BaseRocky Escrow protection.`);

    const messages: P2PChatMessage[] = [
      {
        id: `msg-${now}-1`,
        senderAddress: 'system',
        senderName: isId ? 'Sistem Rekber BaseRocky' : 'BaseRocky Escrow System',
        text: introText,
        timestamp: now,
        isSystem: true
      }
    ];

    if (buyerNote && buyerNote.trim()) {
      messages.push({
        id: `msg-${now}-note`,
        senderAddress: takerAddress,
        senderName: takerName,
        text: isId ? `Catatan pesanan: ${buyerNote.trim()}` : `Order note: ${buyerNote.trim()}`,
        timestamp: now + 200
      });
    }

    const order: P2POrder = {
      id: `order-${now}-${Math.random().toString(36).substring(2, 7)}`,
      orderNumber,
      offerId: offer.id,
      takerType,
      listingCategory: category,
      orderTitle,
      orderDescription: offer.description,
      deliverables: offer.deliverables,
      warrantyHours: offer.warrantyHours ?? 24,
      settlementMode: resolvedSettlement,
      escrowCurrency: escrowCurrency || offer.escrowAsset || 'IDR',
      customInviteCode: inviteCode,
      buyerAddress,
      buyerName,
      sellerAddress,
      sellerName,
      cryptoAsset: offer.cryptoAsset,
      cryptoSymbol: offer.cryptoSymbol,
      cryptoAmount,
      pricePerUnit: offer.pricePerUnit,
      fiatAmount,
      fiatCurrency: escrowCurrency || offer.fiatCurrency || 'IDR',
      selectedPaymentMethod,
      status: 'pending_payment',
      escrowStatus: 'locked',
      escrowAmount: resolvedSettlement === 'wallet_escrow' && (escrowCurrency || offer.escrowAsset) === 'IDR' ? fiatAmount : cryptoAmount,
      createdAt: now,
      expiresAt: now + Math.max(15, offer.paymentTimeLimitMinutes || 60) * 60 * 1000,
      messages
    };

    const data = await this.requestP2PJson(
      '/api/p2p/orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      },
      isId ? 'Gagal membuat pesanan Rekber' : 'Failed to create Escrow order'
    );
    const saved: P2POrder = data?.order || order;
    this.upsertLocalOrder(saved);
    return saved;
  }

  // Create a direct 1-on-1 Custom Rekber Room (Seller <-> Buyer for ANY Account / Service / Item)
  public async createDirectRekberOrder(params: {
    creatorAddress: string;
    creatorName: string;
    creatorRole: 'buyer' | 'seller';
    counterpartyAddress?: string;
    counterpartyName?: string;
    category: RekberCategory;
    title: string;
    description: string;
    deliverables: string;
    priceAmount: number;
    currency: 'IDR' | 'USDT';
    settlementMode: 'wallet_escrow' | 'manual_transfer';
    paymentMethod?: P2PPaymentMethod;
    warrantyHours?: number;
  }): Promise<P2POrder> {
    const now = Date.now();
    const orderNumber = `RKB-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const inviteCode = `RKB-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const cleanCounterparty = (params.counterpartyAddress || '').trim();
    const hasCounterparty = cleanCounterparty.length >= 10;

    const buyerAddress =
      params.creatorRole === 'buyer'
        ? params.creatorAddress
        : hasCounterparty
        ? cleanCounterparty
        : 'OPEN_INVITE';
    const isId = getStoredAppLanguage() === 'id';
    const buyerName =
      params.creatorRole === 'buyer'
        ? params.creatorName
        : hasCounterparty
        ? params.counterpartyName || `${isId ? 'Pembeli' : 'Buyer'} (${cleanCounterparty.slice(0, 8)}...)`
        : isId ? 'Menunggu Pembeli (Via Kode Rekber)' : 'Awaiting Buyer (Via Escrow Code)';

    const sellerAddress =
      params.creatorRole === 'seller'
        ? params.creatorAddress
        : hasCounterparty
        ? cleanCounterparty
        : 'OPEN_INVITE';
    const sellerName =
      params.creatorRole === 'seller'
        ? params.creatorName
        : hasCounterparty
        ? params.counterpartyName || `${isId ? 'Penjual' : 'Seller'} (${cleanCounterparty.slice(0, 8)}...)`
        : isId ? 'Menunggu Penjual (Via Kode Rekber)' : 'Awaiting Seller (Via Escrow Code)';

    const escCfg = this.rekberEscrowConfig || DEFAULT_REKBER_ESCROW_CONFIG;
    const defaultPm: P2PPaymentMethod =
      params.paymentMethod ||
      (params.settlementMode === 'manual_transfer' && escCfg.bankName && escCfg.bankAccountNumber
        ? {
            id: 'pm-escrow-bank',
            type: 'bank_transfer',
            name: escCfg.bankName,
            accountNumber: escCfg.bankAccountNumber,
            accountHolder: escCfg.bankAccountHolder || 'BaseRocky Escrow Official'
          }
        : params.settlementMode === 'manual_transfer' && escCfg.ewalletProvider && escCfg.ewalletNumber
        ? {
            id: 'pm-escrow-ewallet',
            type: 'e_wallet',
            name: escCfg.ewalletProvider,
            accountNumber: escCfg.ewalletNumber,
            accountHolder: escCfg.ewalletHolder || 'BaseRocky Escrow Official'
          }
        : params.settlementMode === 'manual_transfer' && (escCfg.qrisImageUrl || escCfg.qrisPayload)
        ? {
            id: 'pm-escrow-qris',
            type: 'qris',
            name: 'QRIS Resmi Escrow',
            accountNumber: escCfg.qrisMerchantName || 'BaseRocky Escrow Official',
            accountHolder: escCfg.qrisMerchantName || 'BaseRocky Escrow Official'
          }
        : {
            id: 'pm-wallet-escrow',
            type: 'wallet_escrow',
            name: isId
              ? `Escrow Resmi BaseRocky (${params.currency})`
              : `BaseRocky Official Escrow (${params.currency})`,
            accountNumber: escCfg.escrowWalletAddress || '0xd6192B52cFdFD3774027f88F2dd6a729800bB435',
            accountHolder: escCfg.bankAccountHolder || escCfg.qrisMerchantName || (isId ? 'BaseRocky Escrow Resmi' : 'BaseRocky Official Escrow')
          });

    const isUsdt = params.currency === 'USDT';
    const order: P2POrder = {
      id: `order-${now}-${Math.random().toString(36).substring(2, 7)}`,
      orderNumber,
      offerId: 'custom-rekber-direct',
      takerType: params.creatorRole === 'buyer' ? 'buy' : 'sell',
      listingCategory: params.category,
      orderTitle: params.title.trim(),
      orderDescription: params.description.trim(),
      deliverables: params.deliverables.trim(),
      warrantyHours: params.warrantyHours ?? 24,
      settlementMode: params.settlementMode,
      escrowCurrency: params.currency,
      customInviteCode: inviteCode,
      initiatedByRole: params.creatorRole,
      buyerAddress,
      buyerName,
      sellerAddress,
      sellerName,
      cryptoAsset: isUsdt ? 'USDT' : 'IDR',
      cryptoSymbol: isUsdt ? 'USDT' : 'IDR',
      cryptoAmount: isUsdt ? params.priceAmount : 1,
      pricePerUnit: params.priceAmount,
      fiatAmount: isUsdt ? Math.round(params.priceAmount * 16500) : params.priceAmount,
      fiatCurrency: params.currency,
      selectedPaymentMethod: defaultPm,
      status: 'pending_payment',
      escrowStatus: 'locked',
      escrowAmount: params.priceAmount,
      createdAt: now,
      expiresAt: now + 24 * 60 * 60 * 1000,
      messages: [
        {
          id: `msg-${now}-init`,
          senderAddress: 'system',
          senderName: isId ? 'Sistem Rekber BaseRocky' : 'BaseRocky Escrow System',
          text: isId
            ? `Room Rekber Khusus "${params.title.trim()}" dibuat! Kode Undangan Room: ${inviteCode}. Bagikan kode ini ke ${
                params.creatorRole === 'seller' ? 'Pembeli' : 'Penjual'
              } Anda agar mereka bisa masuk & melihat transaksi secara global dari HP mana pun.`
            : `Custom Escrow Room "${params.title.trim()}" created! Room Invite Code: ${inviteCode}. Share this code with your ${
                params.creatorRole === 'seller' ? 'Buyer' : 'Seller'
              } so they can join & view the transaction globally from any phone.`,
          timestamp: now,
          isSystem: true
        }
      ]
    };

    const data = await this.requestP2PJson(
      '/api/p2p/orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      },
      isId ? 'Gagal membuat Room Rekber' : 'Failed to create Escrow Room'
    );
    const saved: P2POrder = data?.order || order;
    this.upsertLocalOrder(saved);
    return saved;
  }

  public async joinRekberByCode(code: string, callerAddress: string, callerName: string): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const data = await this.requestP2PJson(
      '/api/p2p/orders/join-by-code',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim().toUpperCase(), callerAddress, callerName })
      },
      isId ? 'Gagal bergabung ke Room Rekber' : 'Failed to join Escrow Room'
    );
    if (!data?.order) {
      throw new Error(data?.error || (isId ? 'Room Rekber tidak ditemukan' : 'Escrow Room not found'));
    }
    this.upsertLocalOrder(data.order);
    return data.order;
  }

  // Lock Buyer's Wallet Balance (IDR / USDT) into Escrow on server
  public async lockWalletEscrow(orderId: string, callerAddress: string, networkId: NetworkId = 'base-mainnet'): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const fallback = isId ? 'Gagal mengunci saldo ke Escrow' : 'Failed to lock balance into Escrow';
    const data = await this.requestP2PJson(
      `/api/p2p/orders/${orderId}/lock-wallet-escrow`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callerAddress, networkId })
      },
      fallback
    );
    if (!data?.order) {
      throw new Error(data?.error || fallback);
    }
    this.upsertLocalOrder(data.order);
    return data.order;
  }

  // Mark order as paid by buyer (Manual Bank / E-Wallet / QRIS)
  public async markOrderAsPaid(
    orderId: string,
    proofImageUrl?: string,
    note?: string,
    callerAddress?: string
  ): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const fallback = isId ? 'Gagal mengonfirmasi pembayaran' : 'Failed to confirm payment';
    const data = await this.requestP2PJson(
      `/api/p2p/orders/${orderId}/mark-paid`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proofImageUrl, note, callerAddress })
      },
      fallback
    );
    if (!data?.order) {
      throw new Error(data?.error || fallback);
    }
    this.upsertLocalOrder(data.order);
    return data.order;
  }

  // Seller submits Account credentials / Service deliverables / Shipping proof
  public async submitOrderDelivery(
    orderId: string,
    callerAddress: string,
    deliveryPayloadText: string,
    deliveryProofImageUrl?: string
  ): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const fallback = isId ? 'Gagal mengirim data penyerahan pesanan' : 'Failed to submit order delivery details';
    const data = await this.requestP2PJson(
      `/api/p2p/orders/${orderId}/deliver`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callerAddress, deliveryPayloadText, deliveryProofImageUrl })
      },
      fallback
    );
    if (!data?.order) {
      throw new Error(data?.error || fallback);
    }
    this.upsertLocalOrder(data.order);
    return data.order;
  }

  // Release Escrow funds/crypto
  public async releaseEscrow(orderId: string, callerAddress?: string): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const fallback = isId ? 'Gagal melepaskan dana Escrow' : 'Failed to release Escrow funds';
    const data = await this.requestP2PJson(
      `/api/p2p/orders/${orderId}/release`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callerAddress })
      },
      fallback
    );
    if (!data?.order) {
      throw new Error(data?.error || fallback);
    }
    this.upsertLocalOrder(data.order);
    if (callerAddress) {
      this.syncWalletBalanceFromServer(callerAddress).catch(() => {});
    }
    return data.order;
  }

  // Cancel order
  public async cancelOrder(orderId: string, reason?: string, callerAddress?: string): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const fallback = isId ? 'Gagal membatalkan pesanan' : 'Failed to cancel order';
    const data = await this.requestP2PJson(
      `/api/p2p/orders/${orderId}/cancel`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, callerAddress })
      },
      fallback
    );
    if (!data?.order) {
      throw new Error(data?.error || fallback);
    }
    this.upsertLocalOrder(data.order);
    if (callerAddress) {
      this.syncWalletBalanceFromServer(callerAddress).catch(() => {});
    }
    return data.order;
  }

  // Dispute order
  public async disputeOrder(orderId: string, reason: string, callerAddress?: string): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const fallback = isId ? 'Gagal mengajukan sengketa' : 'Failed to submit dispute';
    const data = await this.requestP2PJson(
      `/api/p2p/orders/${orderId}/dispute`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, callerAddress })
      },
      fallback
    );
    if (!data?.order) {
      throw new Error(data?.error || fallback);
    }
    this.upsertLocalOrder(data.order);
    return data.order;
  }

  // Admin Dispute Resolution
  public async resolveDisputeAdmin(
    orderId: string,
    resolution: 'release_to_seller' | 'release_to_buyer' | 'refund_to_buyer',
    adminAddress: string,
    notes: string
  ): Promise<P2POrder> {
    const isId = getStoredAppLanguage() === 'id';
    const fallback = isId ? 'Gagal menyelesaikan sengketa' : 'Failed to resolve dispute';
    const data = await this.requestP2PJson(
      `/api/admin/p2p/orders/${orderId}/resolve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolution, adminAddress, notes })
      },
      fallback,
      true
    );
    if (!data?.order) {
      throw new Error(data?.error || fallback);
    }
    this.upsertLocalOrder(data.order);
    return data.order;
  }

  // Send message in P2P/Rekber live chat
  public async sendChatMessage(
    orderId: string,
    senderAddress: string,
    senderName: string,
    text: string,
    proofImageUrl?: string,
    useAdminAuth: boolean = false
  ): Promise<P2PChatMessage> {
    const isId = getStoredAppLanguage() === 'id';
    const isAdminSender = Boolean(useAdminAuth || senderAddress.trim().toLowerCase() === 'admin');
    const msg: P2PChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      senderAddress: isAdminSender ? 'admin' : senderAddress,
      senderName,
      text,
      proofImageUrl,
      timestamp: Date.now()
    };

    try {
      const data = await this.requestP2PJson(
        `/api/p2p/orders/${orderId}/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg)
        },
        isId ? 'Gagal mengirim pesan chat Rekber' : 'Failed to send Escrow chat message',
        isAdminSender
      );
      if (data?.order) {
        this.upsertLocalOrder(data.order);
        return data.message || msg;
      }
      if (isAdminSender) {
        throw new Error(data?.error || (isId ? 'Gagal mengirim balasan Admin ke server' : 'Failed to send Admin reply to server'));
      }
    } catch (err) {
      if (isAdminSender) {
        throw err;
      }
    }

    const order = this.orders.find(o => o.id === orderId);
    if (order) {
      order.messages.push(msg);
      this.saveOrdersToStorage();
    }
    return msg;
  }
}

export const p2pService = new P2PService();
