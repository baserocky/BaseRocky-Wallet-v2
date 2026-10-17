import { AppNotificationItem, NotificationSettings, NetworkId } from '../types';
import { NativeBridge } from './nativeBridge';

const STORAGE_NOTIFICATIONS_KEY = 'baserocky_notifications_v2';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  pushNotifications: true,
  transactionAlerts: true,
  priceAlerts: true,
  signalAlerts: true,
  qrisAlerts: true,
  securityAlerts: true,
  rewardAlerts: true,
  soundEnabled: true, // Audio aktif secara default untuk notifikasi transaksi & alert penting
  vibrationEnabled: true
};

export function getInitialNotifications(lang?: string): AppNotificationItem[] {
  const isId = lang ? lang === 'id' : (typeof localStorage !== 'undefined' ? (localStorage.getItem('baserocky_language') !== 'en') : true);

  if (isId) {
    return [
      {
        id: 'notif-welcome-1',
        type: 'system',
        category: 'security',
        title: 'Selamat Datang di BaseRocky Multi-Chain Wallet',
        body: 'Dompet Anda telah terenkripsi penuh dengan AES-256 lokal, mendukung EVM multi-chain dan Solana.',
        timestamp: Date.now() - 3600000 * 4,
        read: true
      },
      {
        id: 'notif-liquidity-pool',
        type: 'reward',
        category: 'reward',
        title: 'Mesin Likuiditas Riil On-Chain Aktif',
        body: 'Hadiah AMM LP otomatis dan penyelesaian saldo riil kini tersinkronisasi di seluruh jaringan blockchain.',
        timestamp: Date.now() - 3600000 * 2,
        read: false
      },
      {
        id: 'notif-price-alert-1',
        type: 'price_alert',
        category: 'price',
        title: 'Peringatan Pasar: Momentum Ethereum',
        body: 'ETH meningkat +3,45% dalam 24 jam dengan volume on-chain yang kuat.',
        timestamp: Date.now() - 1800000,
        read: false,
        tokenSymbol: 'ETH'
      },
      {
        id: 'notif-qris-ready',
        type: 'qris_deposit',
        category: 'qris',
        title: 'Isi Saldo Instan QRIS Standar Nasional Siap',
        body: 'Pindai QRIS Standar Nasional Indonesia untuk deposit rupiah langsung menjadi kripto dalam hitungan detik.',
        timestamp: Date.now() - 900000,
        read: false
      }
    ];
  }

  return [
    {
      id: 'notif-welcome-1',
      type: 'system',
      category: 'security',
      title: 'Welcome to BaseRocky Multi-Chain Wallet',
      body: 'Your wallet is fully initialized with AES-256 client encryption, multi-chain EVM, and Solana support.',
      timestamp: Date.now() - 3600000 * 4,
      read: true
    },
    {
      id: 'notif-liquidity-pool',
      type: 'reward',
      category: 'reward',
      title: 'On-Chain Real Liquidity Engine Active',
      body: 'Automated AMM LP rewards and instant real balance settlements are now synchronized across networks.',
      timestamp: Date.now() - 3600000 * 2,
      read: false
    },
    {
      id: 'notif-price-alert-1',
      type: 'price_alert',
      category: 'price',
      title: 'Market Alert: Ethereum Momentum',
      body: 'ETH has increased +3.45% in 24 hours with strong on-chain volume.',
      timestamp: Date.now() - 1800000,
      read: false,
      tokenSymbol: 'ETH'
    },
    {
      id: 'notif-qris-ready',
      type: 'qris_deposit',
      category: 'qris',
      title: 'QRIS Real-Time Instant Top-Up Ready',
      body: 'Scan Indonesian National Standard QRIS to deposit fiat into crypto seamlessly within seconds.',
      timestamp: Date.now() - 900000,
      read: false
    }
  ];
}

export const INITIAL_NOTIFICATIONS: AppNotificationItem[] = getInitialNotifications('en');

export class NotificationService {
  private static listeners: Array<(items: AppNotificationItem[]) => void> = [];

  static getStoredNotifications(lang?: string): AppNotificationItem[] {
    if (typeof window === 'undefined') return getInitialNotifications(lang);
    try {
      const stored = localStorage.getItem(STORAGE_NOTIFICATIONS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Filter out any lingering simulated notifications
          return parsed.filter(item => {
            if (item.type === 'memecoin_signal') {
              if (item.signalData && item.signalData.isRealOnChain !== true) return false;
              if (item.title?.includes('ROBINPUMP') || item.title?.includes('ROBIN-CYCLE') || item.body?.includes('ROBINPUMP')) return false;
            }
            return true;
          });
        }
      }
    } catch {
      // fallback
    }
    return getInitialNotifications(lang);
  }

  /**
   * Bersihkan semua notifikasi simulasi yang sempat tersimpan sebelumnya
   */
  static cleanSimulatedNotifications(): void {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem(STORAGE_NOTIFICATIONS_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(item => {
          if (item.type === 'memecoin_signal') {
            if (item.signalData && item.signalData.isRealOnChain !== true) return false;
            if (item.title?.includes('ROBINPUMP') || item.title?.includes('ROBIN-CYCLE') || item.body?.includes('ROBINPUMP')) return false;
          }
          return true;
        });
        if (cleaned.length !== parsed.length) {
          localStorage.setItem(STORAGE_NOTIFICATIONS_KEY, JSON.stringify(cleaned));
          this.notifyListeners(cleaned);
        }
      }
    } catch {}
  }

  static saveNotifications(items: AppNotificationItem[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_NOTIFICATIONS_KEY, JSON.stringify(items));
      this.notifyListeners(items);
    } catch {
      // ignore
    }
  }

  static subscribe(listener: (items: AppNotificationItem[]) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private static notifyListeners(items: AppNotificationItem[]) {
    this.listeners.forEach(l => l(items));
  }

  static addNotification(
    item: Omit<AppNotificationItem, 'id' | 'timestamp' | 'read'>,
    settings?: NotificationSettings
  ): AppNotificationItem {
    const effectiveSettings = settings || DEFAULT_NOTIFICATION_SETTINGS;
    
    // Check if general notifications are enabled
    if (!effectiveSettings.enabled) {
      const newItem: AppNotificationItem = {
        ...item,
        id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        timestamp: Date.now(),
        read: false
      };
      const current = this.getStoredNotifications();
      this.saveNotifications([newItem, ...current.slice(0, 99)]);
      return newItem;
    }

    const current = this.getStoredNotifications();

    // Strict filter: Sinyal memecoin HANYA boleh jika koin adalah REAL on-chain (Simulasi ditolak)
    if (item.type === 'memecoin_signal') {
      const isReal = item.signalData?.isRealOnChain === true;
      const isSimulated = !isReal ||
        item.title.includes('ROBINPUMP') ||
        item.title.includes('ROBIN-CYCLE') ||
        item.body.includes('ROBINPUMP') ||
        item.body.includes('simulasi') ||
        item.title.includes('Simulasi');

      if (isSimulated) {
        // Abaikan notifikasi simulasi agar tidak mengganggu pengguna
        return {
          ...item,
          id: 'sim-rejected-' + Date.now(),
          timestamp: Date.now(),
          read: true
        } as AppNotificationItem;
      }
    }

    // Deduplication check: Prevent duplicate notification with same title & body within last 3 minutes
    const now = Date.now();
    const isDuplicate = current.some(
      existing =>
        existing.title === item.title &&
        existing.body === item.body &&
        now - existing.timestamp < 180000
    );
    if (isDuplicate) {
      // Return the most recent matching notification without re-alerting
      return current[0];
    }

    // Check category settings
    let categoryAllowed = true;
    if (item.category === 'tx' && !effectiveSettings.transactionAlerts) categoryAllowed = false;
    if (item.category === 'price' && !effectiveSettings.priceAlerts) categoryAllowed = false;
    if (item.category === 'signal' && effectiveSettings.signalAlerts === false) categoryAllowed = false;
    if (item.category === 'qris' && !effectiveSettings.qrisAlerts) categoryAllowed = false;
    if (item.category === 'security' && !effectiveSettings.securityAlerts) categoryAllowed = false;
    if (item.category === 'reward' && !effectiveSettings.rewardAlerts) categoryAllowed = false;

    const newItem: AppNotificationItem = {
      ...item,
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      timestamp: Date.now(),
      read: false
    };

    this.saveNotifications([newItem, ...current.slice(0, 99)]);

    if (categoryAllowed) {
      // Audio chime
      if (effectiveSettings.soundEnabled) {
        if (item.type === 'memecoin_signal') {
          NativeBridge.playNotificationSound('receive');
        } else if (item.type === 'tx_incoming' || item.type === 'qris_deposit' || item.type === 'reward') {
          NativeBridge.playNotificationSound('receive');
        } else if (item.type === 'security') {
          NativeBridge.playNotificationSound('warning');
        } else if (item.type === 'price_alert') {
          NativeBridge.playNotificationSound('alert');
        } else {
          NativeBridge.playNotificationSound('success');
        }
      }

      // Vibration
      if (effectiveSettings.vibrationEnabled) {
        if (item.type === 'security') {
          NativeBridge.hapticFeedback('warning');
        } else if (item.type === 'tx_incoming' || item.type === 'reward') {
          NativeBridge.hapticFeedback('success');
        } else {
          NativeBridge.hapticFeedback('medium');
        }
      }

      // Native browser notification
      if (effectiveSettings.pushNotifications) {
        NativeBridge.sendSystemNotification(newItem.title, newItem.body);
      }
    }

    return newItem;
  }

  static markAsRead(id: string): void {
    const current = this.getStoredNotifications();
    const updated = current.map(item => (item.id === id ? { ...item, read: true } : item));
    this.saveNotifications(updated);
  }

  static markAllAsRead(): void {
    const current = this.getStoredNotifications();
    const updated = current.map(item => ({ ...item, read: true }));
    this.saveNotifications(updated);
  }

  static deleteNotification(id: string): void {
    const current = this.getStoredNotifications();
    const updated = current.filter(item => item.id !== id);
    this.saveNotifications(updated);
  }

  static clearAll(): void {
    this.saveNotifications([]);
  }
}
