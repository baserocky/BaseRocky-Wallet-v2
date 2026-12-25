/**
 * WebPushService - Layanan Push Notification Latar Belakang (Background Push)
 * Memungkinkan notifikasi muncul di bilah status & layar kunci HP Android
 * bahkan ketika aplikasi BaseRocky sedang DITUTUP / KELUAR / DIMINIMALKAN (persis seperti notifikasi Bitget Wallet / Binance).
 */

import { NativeBridge } from './nativeBridge';
import { getStoredAppLanguage } from './i18n';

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
  isInsideIframe: boolean;
  endpoint?: string;
  registeredOnServer?: boolean;
}

export const WebPushService = {
  /**
   * Cek apakah aplikasi sedang dibuka di dalam iframe preview
   */
  isInsideIframe(): boolean {
    if (NativeBridge.isNativeApp()) {
      return false; // Native APK is never considered an iframe
    }
    try {
      return typeof window !== 'undefined' && window.self !== window.top;
    } catch {
      return true;
    }
  },

  /**
   * Cek apakah Web Push & Service Worker didukung di browser HP pengguna
   * (atau apakah aplikasi berjalan di Native Android APK)
   */
  isSupported(): boolean {
    if (NativeBridge.isNativeApp()) {
      return true;
    }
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
    const isIframe = this.isInsideIframe();

    if (NativeBridge.isNativeApp()) {
      return {
        isSupported: true,
        isSubscribed: true,
        isInsideIframe: false,
        permission: 'granted'
      };
    }

    if (!this.isSupported()) {
      return {
        isSupported: false,
        isSubscribed: false,
        isInsideIframe: isIframe,
        permission: 'unsupported'
      };
    }

    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000))
      ]);

      if (!reg) {
        return {
          isSupported: true,
          isSubscribed: false,
          isInsideIframe: isIframe,
          permission: Notification.permission
        };
      }

      const sub = await reg.pushManager.getSubscription();
      return {
        isSupported: true,
        isSubscribed: !!sub,
        isInsideIframe: isIframe,
        permission: Notification.permission,
        endpoint: sub?.endpoint
      };
    } catch (err) {
      return {
        isSupported: true,
        isSubscribed: false,
        isInsideIframe: isIframe,
        permission: Notification.permission
      };
    }
  },

  /**
   * Daftarkan perangkat pengguna ke server Web Push VAPID
   */
  async subscribeUser(): Promise<{ success: boolean; error?: string; subscription?: any; isIframe?: boolean }> {
    const isId = getStoredAppLanguage() === 'id';
    if (NativeBridge.isNativeApp()) {
      return { success: true };
    }

    if (this.isInsideIframe()) {
      return {
        success: false,
        isIframe: true,
        error: isId
          ? 'Aplikasi sedang berjalan di dalam pratinjau iFrame. Buka langsung di browser Chrome HP (tab baru) atau jalankan di APK.'
          : 'App is running inside an iFrame preview. Open directly in mobile Chrome (new tab) or run in the APK.'
      };
    }

    if (!this.isSupported()) {
      return { success: true }; // Allow graceful fallback
    }

    try {
      // 1. Check notification permission
      if (typeof Notification !== 'undefined') {
        if (Notification.permission === 'denied') {
          return {
            success: false,
            error: isId
              ? 'Izin notifikasi diblokir di browser Chrome Anda. Ketuk ikon gembok di sebelah kiri alamat web (URL) > Izin > Notifikasi > ubah ke "Izinkan".'
              : 'Notification permission is blocked in Chrome. Tap the lock icon next to the URL > Permissions > Notifications > change to "Allow".'
          };
        }

        if (Notification.permission !== 'granted') {
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') {
            return {
              success: false,
              error: isId
                ? 'Izin notifikasi belum diberikan. Pilih "Izinkan" pada pop-up Chrome agar notifikasi dapat muncul di bilah atas HP.'
                : 'Notification permission not granted. Select "Allow" on the Chrome prompt so alerts appear in your status bar.'
            };
          }
        }
      }

      // 2. Fetch VAPID Public Key from server
      const keyRes = await fetch('/api/push/public-key');
      if (!keyRes.ok) {
        throw new Error(
          isId
            ? 'Gagal mengambil kunci otentikasi Push dari server (Status ' + keyRes.status + ')'
            : 'Failed to retrieve Push authentication key from server (Status ' + keyRes.status + ')'
        );
      }
      const keyData = await keyRes.json();
      const publicKey = keyData.publicKey;
      if (!publicKey) {
        throw new Error(isId ? 'Kunci publik Push kosong dari server' : 'Empty Push public key from server');
      }

      // 3. Register Service Worker PushManager
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<any>((_, reject) => setTimeout(() => reject(new Error(isId ? 'Timeout menunggu Service Worker aktif' : 'Timeout waiting for active Service Worker')), 5000))
      ]);

      if (!reg || !reg.pushManager) {
        throw new Error(
          isId
            ? 'Service Worker PushManager tidak tersedia pada perangkat.'
            : 'Service Worker PushManager is unavailable on this device.'
        );
      }

      let subscription = await reg.pushManager.getSubscription();

      if (!subscription) {
        const convertedKey = urlBase64ToUint8Array(publicKey);
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedKey
        });
      }

      // 4. Safely serialize subscription via toJSON()
      const subJSON = subscription.toJSON ? subscription.toJSON() : {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: (subscription as any).getKey ? btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array((subscription as any).getKey('p256dh'))))) : '',
          auth: (subscription as any).getKey ? btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array((subscription as any).getKey('auth'))))) : ''
        }
      };

      if (!subJSON.endpoint) {
        throw new Error(isId ? 'Endpoint langganan Push tidak valid.' : 'Invalid Push subscription endpoint.');
      }

      // 5. Send subscription to server
      const subRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subJSON })
      });

      if (!subRes.ok) {
        const errJson = await subRes.json().catch(() => ({}));
        throw new Error(errJson.error || (isId ? 'Server menolak pendaftaran perangkat (' + subRes.status + ')' : 'Server rejected device registration (' + subRes.status + ')'));
      }

      localStorage.setItem('baserocky_webpush_subscribed', 'true');
      console.log('[WebPush] Successfully subscribed device to server:', subJSON.endpoint);
      return { success: true, subscription: subJSON };
    } catch (err: any) {
      console.warn('[WebPush] Subscription error:', err);
      return { success: false, error: err?.message || (isId ? 'Gagal mendaftarkan perangkat ke server notifikasi' : 'Failed to register device with notification server') };
    }
  },

  /**
   * Kirim perintah ke server untuk menjadwalkan notifikasi latar belakang.
   * Notifikasi ini dikirim langsung dari SERVER ke Google FCM, sehingga
   * AKAN MASUK KE STATUS BAR HP MESKIPUN APLIKASI TELAH DITUTUP / KELUAR!
   */
  async scheduleServerBackgroundPush(delaySeconds: number = 8, title?: string, body?: string): Promise<{ success: boolean; message?: string; isIframe?: boolean }> {
    const isId = getStoredAppLanguage() === 'id';
    try {
      const finalTitle = title || (isId ? 'BTC Melonjak Naik' : 'BTC breaks out');
      const finalBody = body || (isId ? 'BTC menembus di atas $81.000, sekarang di harga $81.014.' : 'BTC breaks above $81,000, now at $81,014.');

      // 1. Android Native APK / Capacitor: Tembakkan ke AlarmManager OS Android asli (channel prioritas tinggi)
      if (NativeBridge.isNativeApp()) {
        const scheduled = await NativeBridge.scheduleDelayedNotification(delaySeconds, finalTitle, finalBody);
        if (!scheduled) {
          return {
            success: false,
            message: isId
              ? 'Izin notifikasi Android belum diaktifkan. Aktifkan di Pengaturan Aplikasi HP terlebih dahulu.'
              : 'Android notification permission is not granted. Enable it in your phone App Settings first.'
          };
        }
        return {
          success: true,
          message: isId
            ? `Notifikasi sistem Android dijadwalkan dalam ${delaySeconds} detik.`
            : `Android system notification scheduled in ${delaySeconds} seconds.`
        };
      }

      if (this.isInsideIframe()) {
        return {
          success: false,
          isIframe: true,
          message: isId
            ? 'Anda membuka aplikasi di jendela preview iFrame. Notifikasi push Android memerlukan aplikasi dibuka langsung di browser tab baru.'
            : 'You opened the app in a preview iFrame. Android push notifications require opening directly in a new browser tab.'
        };
      }

      // 2. Web Browser jika PushManager tidak didukung
      if (!this.isSupported()) {
        const scheduled = await NativeBridge.scheduleDelayedNotification(delaySeconds, finalTitle, finalBody);
        return {
          success: scheduled,
          message: scheduled
            ? isId
              ? `Notifikasi browser dijadwalkan dalam ${delaySeconds} detik.`
              : `Browser notification scheduled in ${delaySeconds} seconds.`
            : isId
              ? 'Izin notifikasi browser belum aktif.'
              : 'Browser notification permission is not enabled.'
        };
      }

      // Pastikan langganan aktif dulu
      const subResult = await this.subscribeUser();
      if (!subResult.success) {
        return { success: false, message: subResult.error, isIframe: subResult.isIframe };
      }

      const res = await fetch('/api/push/send-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: finalTitle,
          body: finalBody,
          delaySeconds,
          endpoint: subResult.subscription?.endpoint
        })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || (isId ? 'Server gagal menjadwalkan push notification' : 'Server failed to schedule push notification'));
      }

      return { success: true, message: data.message };
    } catch (err: any) {
      console.warn('[WebPush] Schedule test error:', err);
      return { success: false, message: err?.message || (isId ? 'Gagal mengirim push test' : 'Failed to send test push') };
    }
  }
};
