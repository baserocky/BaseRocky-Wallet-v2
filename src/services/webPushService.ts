/**
 * WebPushService - Layanan Push Notification Latar Belakang (Background Push)
 * Memungkinkan notifikasi muncul di bilah status & layar kunci HP Android
 * bahkan ketika aplikasi BaseRocky sedang DITUTUP / KELUAR / DIMINIMALKAN (persis seperti notifikasi Bitget Wallet / Binance).
 */

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface WebPushSubscriptionStatus {
  isSupported: boolean;
  isSubscribed: boolean;
  permission: NotificationPermission | 'unsupported';
  endpoint?: string;
}

export const WebPushService = {
  /**
   * Cek apakah Web Push & Service Worker didukung di browser HP pengguna
   */
  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  },

  /**
   * Dapatkan status langganan Push saat ini
   */
  async getSubscriptionStatus(): Promise<WebPushSubscriptionStatus> {
    if (!this.isSupported()) {
      return {
        isSupported: false,
        isSubscribed: false,
        permission: 'unsupported'
      };
    }

    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      return {
        isSupported: true,
        isSubscribed: !!sub,
        permission: Notification.permission,
        endpoint: sub?.endpoint
      };
    } catch (err) {
      return {
        isSupported: true,
        isSubscribed: false,
        permission: Notification.permission
      };
    }
  },

  /**
   * Daftarkan perangkat pengguna ke server Web Push VAPID
   */
  async subscribeUser(): Promise<{ success: boolean; error?: string; subscription?: any }> {
    if (!this.isSupported()) {
      return { success: false, error: 'Web Push tidak didukung pada browser ini.' };
    }

    try {
      // 1. Minta izin Notifikasi jika belum granted
      if (Notification.permission !== 'granted') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          return {
            success: false,
            error: 'Izin notifikasi tidak diberikan oleh pengguna.'
          };
        }
      }

      // 2. Ambil VAPID Public Key dari server
      const keyRes = await fetch('/api/push/public-key');
      if (!keyRes.ok) {
        throw new Error('Gagal mengambil VAPID Public Key dari server');
      }
      const { publicKey } = await keyRes.json();
      if (!publicKey) {
        throw new Error('Public key kosong');
      }

      // 3. Daftarkan Service Worker PushManager
      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();

      if (!subscription) {
        const convertedKey = urlBase64ToUint8Array(publicKey);
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedKey
        });
      }

      // 4. Kirim langganan ke server
      const subRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription })
      });

      if (!subRes.ok) {
        throw new Error('Gagal mendaftarkan langganan ke server');
      }

      localStorage.setItem('baserocky_webpush_subscribed', 'true');
      return { success: true, subscription };
    } catch (err: any) {
      console.warn('[WebPush] Subscription error:', err);
      return { success: false, error: err?.message || 'Gagal berlangganan notifikasi' };
    }
  },

  /**
   * Kirim perintah ke server untuk menjadwalkan notifikasi latar belakang.
   * Notifikasi ini dikirim langsung dari SERVER ke Google FCM, sehingga
   * AKAN MASUK KE STATUS BAR HP MESKIPUN APLIKASI TELAH DITUTUP / KELUAR!
   */
  async scheduleServerBackgroundPush(delaySeconds: number = 5, title?: string, body?: string): Promise<{ success: boolean; message?: string }> {
    try {
      // Pastikan langganan aktif dulu
      const status = await this.getSubscriptionStatus();
      if (!status.isSubscribed) {
        const subResult = await this.subscribeUser();
        if (!subResult.success) {
          return { success: false, message: subResult.error };
        }
      }

      const res = await fetch('/api/push/send-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title || 'BTC breaks out 🚀',
          body: body || 'BTC breaks above $83,000, now at $83,240. Sinyal trading BaseRocky aktif.',
          delaySeconds
        })
      });

      if (!res.ok) {
        throw new Error('Server gagal menjadwalkan push notification');
      }

      const data = await res.json();
      return { success: true, message: data.message };
    } catch (err: any) {
      console.warn('[WebPush] Schedule test error:', err);
      return { success: false, message: err?.message || 'Gagal mengirim push test' };
    }
  }
};
