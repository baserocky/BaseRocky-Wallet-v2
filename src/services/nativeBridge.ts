/**
 * Native Bridge Service
 * Provides platform-agnostic bridge helpers for Native/Capacitor/Cordova/Web:
 * - Haptic feedback (vibrate)
 * - WebAuthn / Biometric authentication check
 * - Clipboard operations with fallback
 * - Device info & status
 * - Native Web3 injection helpers
 */

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export interface DeviceInfo {
  isMobile: boolean;
  platform: 'ios' | 'android' | 'web';
  hasBiometrics: boolean;
  isOnline: boolean;
}

export const NativeBridge = {
  /**
   * Trigger haptic feedback (vibration pattern)
   */
  hapticFeedback(type: 'light' | 'medium' | 'success' | 'warning' | 'error' | 'selection' = 'light'): void {
    if (typeof window === 'undefined' || !('vibrate' in navigator)) return;

    try {
      switch (type) {
        case 'light':
        case 'selection':
          navigator.vibrate(15);
          break;
        case 'medium':
          navigator.vibrate(30);
          break;
        case 'success':
          navigator.vibrate([20, 50, 20]);
          break;
        case 'warning':
          navigator.vibrate([40, 50, 40]);
          break;
        case 'error':
          navigator.vibrate([60, 60, 60, 60]);
          break;
      }
    } catch {
      // Ignore vibration errors on unsupported devices
    }
  },

  /**
   * Check if device supports WebAuthn / Biometrics
   */
  async checkBiometricsAvailable(): Promise<boolean> {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      return false;
    }
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  },

  /**
   * Copy text to clipboard with fallback
   */
  async copyToClipboard(text: string): Promise<boolean> {
    this.hapticFeedback('light');
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback
      }
    }

    // Fallback using textarea
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      textArea.remove();
      return successful;
    } catch {
      return false;
    }
  },

  /**
   * Share content via Web Share API or fallback
   */
  async shareContent(data: { title: string; text?: string; url?: string }): Promise<boolean> {
    if (navigator.share) {
      try {
        await navigator.share(data);
        return true;
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.warn('Share error:', err);
        }
        return false;
      }
    }
    // Fallback to copy URL
    if (data.url) {
      return await this.copyToClipboard(data.url);
    }
    return false;
  },

  /**
   * Check if running inside Capacitor / Cordova / Native Android APK or Standalone PWA
   */
  isNativeApp(): boolean {
    if (typeof window === 'undefined') return false;

    // 1. Capacitor native platform flag
    const cap = (window as any).Capacitor;
    if (cap) {
      if (typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
        return true;
      }
      if (cap.platform === 'android' || cap.platform === 'ios') {
        return true;
      }
    }

    // 2. Custom protocols used by Capacitor or Cordova
    const proto = window.location.protocol;
    if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') {
      return true;
    }

    // 3. User-Agent checks for Capacitor or Android WebView
    const ua = navigator.userAgent || '';
    if (/Capacitor|Cordova/i.test(ua)) {
      return true;
    }
    // Android WebView pattern
    if (/Android.*wv/i.test(ua) || (/(Android|Linux)/i.test(ua) && /Version\/[0-9.]+/i.test(ua) && /Chrome\/[0-9.]+/i.test(ua) && !/Mobile Safari/i.test(ua))) {
      return true;
    }

    // 4. Standalone Display Mode (Installed PWA / WebAPK / TWA)
    const isStandalone =
      (window.navigator as any)?.standalone === true ||
      (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches));
    if (isStandalone) {
      return true;
    }

    // 5. Hostname check for local embedded Capacitor server on mobile
    if ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && /Android|iPhone|iPad/i.test(ua)) {
      return true;
    }

    return false;
  },

  /**
   * Get device environment info
   */
  getDeviceInfo(): DeviceInfo {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    const isAndroid = /Android/.test(ua);
    const isMobile = isIOS || isAndroid || (typeof window !== 'undefined' && window.innerWidth < 768);

    return {
      isMobile,
      platform: isIOS ? 'ios' : isAndroid ? 'android' : 'web',
      hasBiometrics: typeof window !== 'undefined' && !!window.PublicKeyCredential,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    };
  },

  /**
   * Check or Request System Notification Permission
   * Supports Android Native (Capacitor POST_NOTIFICATIONS) and Standard Web Notification
   */
  async requestNotificationPermission(): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
    if (typeof window === 'undefined') {
      return 'unsupported';
    }

    const forceEnabled = typeof localStorage !== 'undefined' && localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
    if (forceEnabled) {
      return 'granted';
    }

    // 1. Android Native APK / Capacitor
    if (this.isNativeApp()) {
      try {
        const check = await LocalNotifications.checkPermissions();
        if (check.display === 'granted') {
          this.setForceNotificationsEnabled(true);
          return 'granted';
        }
        const req = await LocalNotifications.requestPermissions();
        if (req.display === 'granted') {
          this.setForceNotificationsEnabled(true);
          return 'granted';
        } else if (req.display === 'denied') {
          return 'denied';
        }
        return 'default';
      } catch (err) {
        console.warn('[NativeBridge] LocalNotifications requestPermissions warning:', err);
      }
    }

    // 2. Web Browser
    if (!('Notification' in window)) {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        return 'default';
      }
      return 'unsupported';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    try {
      let perm: string = Notification.permission;
      const maybePromise = Notification.requestPermission();
      if (maybePromise && typeof (maybePromise as any).then === 'function') {
        perm = await maybePromise;
      } else {
        // Fallback for callback-based Android/WebKit implementations
        perm = await new Promise((resolve) => {
          try {
            (Notification as any).requestPermission((res: any) => {
              resolve(res || Notification.permission || 'default');
            });
          } catch {
            resolve(Notification.permission || 'default');
          }
        });
      }

      if (perm === 'granted') {
        try {
          localStorage.setItem('baserocky_force_notifications_enabled', 'true');
          // Auto-daftarkan perangkat ke server Web Push VAPID agar notifikasi tetap masuk saat aplikasi ditutup
          import('./webPushService').then((m) => {
            m.WebPushService.subscribeUser().catch(() => {});
          });
        } catch {}
      }

      return (perm || Notification.permission || 'default') as any;
    } catch (err) {
      console.warn('[NativeBridge] requestNotificationPermission caught error:', err);
      return (Notification.permission || 'default') as any;
    }
  },

  /**
   * Get raw browser permission from window.Notification without overrides
   */
  getRealBrowserPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined') {
      return 'unsupported';
    }
    if (this.isNativeApp()) {
      const forceEnabled = typeof localStorage !== 'undefined' && localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
      return forceEnabled ? 'granted' : 'default';
    }
    if (!('Notification' in window)) {
      return 'unsupported';
    }
    return (Notification.permission || 'default') as any;
  },

  /**
   * Get current Notification Permission (considers force confirmed Android OS permission)
   */
  getNotificationPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined') {
      return 'unsupported';
    }
    const forceEnabled = typeof localStorage !== 'undefined' && localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
    if (forceEnabled) {
      return 'granted';
    }
    if (this.isNativeApp()) {
      return 'granted';
    }
    if (!('Notification' in window)) {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        return 'default';
      }
      return 'unsupported';
    }
    return (Notification.permission || 'default') as any;
  },

  /**
   * Manually confirm or clear notification activation state
   */
  setForceNotificationsEnabled(enabled: boolean): void {
    if (typeof localStorage !== 'undefined') {
      if (enabled) {
        localStorage.setItem('baserocky_force_notifications_enabled', 'true');
      } else {
        localStorage.removeItem('baserocky_force_notifications_enabled');
      }
    }
  },

  isForceNotificationsEnabled(): boolean {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
    }
    return false;
  },

  /**
   * Register Service Worker for PWA and Background Push Notifications
   */
  registerServiceWorker(): void {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const registerSW = () => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then((registration) => {
            console.log('[BaseRocky SW] Registered with scope:', registration.scope);
            // Daftarkan push otomatis ke server jika izin sudah granted
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              import('./webPushService').then((m) => {
                m.WebPushService.subscribeUser().catch(() => {});
              });
            }
          })
          .catch((err) => {
            console.warn('[BaseRocky SW] Registration failed:', err);
          });
      };

      if (document.readyState === 'complete') {
        registerSW();
      } else {
        window.addEventListener('load', registerSW);
      }
    }
  },

  /**
   * Dispatch a real OS system push notification to status bar & notification shade
   * (Persis seperti notifikasi Bitget Wallet di Android)
   */
  sendSystemNotification(title: string, body?: string, icon?: string): boolean {
    if (typeof window === 'undefined') {
      return false;
    }

    const origin = typeof window !== 'undefined' && window.location ? window.location.origin : '';
    const defaultIcon = icon || (origin ? `${origin}/notification-logo.png` : '/notification-logo.png');
    const defaultBadge = origin ? `${origin}/notification-badge-96.png` : '/notification-badge-96.png';
    const finalBody = body || 'BaseRocky Web3 Notification';

    // 1. Android Native APK / Capacitor: Tembakkan langsung ke Android NotificationManager asli
    if (this.isNativeApp()) {
      try {
        LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Math.random() * 1000000) + 1,
              title,
              body: finalBody,
              schedule: { at: new Date(Date.now() + 100) },
              smallIcon: 'notification_icon',
              largeIcon: defaultIcon,
              iconColor: '#0055ff',
              sound: undefined,
              actionTypeId: '',
              extra: null
            }
          ]
        }).catch((err) => {
          console.warn('[NativeBridge] LocalNotifications schedule error:', err);
        });
        return true;
      } catch (e) {
        console.warn('[NativeBridge] LocalNotifications.schedule native call error:', e);
      }
    }

    const realPermission = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
    const forceEnabled = typeof localStorage !== 'undefined' && localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
    const isAllowed = realPermission === 'granted' || forceEnabled;

    if (!isAllowed && realPermission === 'denied') {
      return false;
    }

    // Helper fallback
    const triggerFallbackNotification = () => {
      try {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification(title, {
            body: finalBody,
            icon: defaultIcon,
            badge: defaultBadge,
            image: defaultIcon,
            tag: 'baserocky-' + Date.now(),
            silent: false
          } as any);
          return true;
        }
      } catch (e) {
        console.warn('[BaseRocky Notification] Fallback notification failed:', e);
      }
      return false;
    };

    // 2. Web Browser: Kirim ke Notification Tray HP via Service Worker
    if ('serviceWorker' in navigator && (realPermission === 'granted' || forceEnabled)) {
      if (navigator.serviceWorker.controller) {
        try {
          navigator.serviceWorker.controller.postMessage({
            type: 'SHOW_NOTIFICATION',
            title,
            options: {
              body: finalBody,
              icon: defaultIcon,
              badge: defaultBadge,
              vibrate: [200, 100, 200]
            }
          });
        } catch {}
      }

      navigator.serviceWorker.ready
        .then((registration) => {
          if (registration && typeof registration.showNotification === 'function') {
            return registration.showNotification(title, {
              body: finalBody,
              icon: defaultIcon,
              badge: defaultBadge,
              image: defaultIcon,
              silent: false,
              vibrate: [200, 100, 200],
              tag: 'baserocky-' + Date.now(),
              renotify: true,
              data: { url: window.location.origin }
            } as any);
          } else {
            triggerFallbackNotification();
          }
        })
        .catch((err) => {
          console.warn('[BaseRocky SW] showNotification error:', err);
          triggerFallbackNotification();
        });

      return true;
    } else if (realPermission === 'granted') {
      return triggerFallbackNotification();
    }

    return true;
  },

  /**
   * Menjadwalkan notifikasi berjangka waktu (misal 8 detik).
   * Pada Android Native APK (seperti Bitget Wallet), notifikasi didaftarkan ke AlarmManager OS Android
   * sehingga notifikasi AKAN TETAP MUNCUL DI STATUS BAR BAHKAN SAAT APLIKASI DITUTUP / KELUAR!
   */
  async scheduleDelayedNotification(delaySeconds: number = 8, title?: string, body?: string): Promise<boolean> {
    const isId = typeof localStorage !== 'undefined' ? (localStorage.getItem('baserocky_language') !== 'en') : true;
    const finalTitle = title || (isId ? 'BTC Melonjak Naik' : 'BTC breaks out');
    const finalBody = body || (isId ? 'BTC menembus di atas $81.000, sekarang di harga $81.014.' : 'BTC breaks above $81,000, now at $81,014.');

    this.hapticFeedback('medium');

    // 1. Android Native APK: Gunakan Capacitor LocalNotifications (terhubung langsung ke AlarmManager OS)
    if (this.isNativeApp()) {
      try {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Math.random() * 1000000) + 1,
              title: finalTitle,
              body: finalBody,
              schedule: { at: new Date(Date.now() + delaySeconds * 1000) },
              sound: undefined,
              actionTypeId: '',
              extra: null
            }
          ]
        });
        console.log(`[NativeBridge] Native Android alarm notification scheduled in ${delaySeconds}s`);
        return true;
      } catch (err) {
        console.warn('[NativeBridge] LocalNotifications native schedule error:', err);
      }
    }

    // 2. Web Browser Fallback
    return new Promise((resolve) => {
      setTimeout(() => {
        const sent = this.sendSystemNotification(finalTitle, finalBody);
        resolve(sent);
      }, delaySeconds * 1000);
    });
  },

  /**
   * Synthesize clean audio chimes for notification events using Web Audio API
   * Menghasilkan nada lonceng jernih dan terdengar jelas di speaker HP Android
   */
  playNotificationSound(type: 'success' | 'alert' | 'receive' | 'warning' = 'success'): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) return;
      
      const ctx = new AudioCtxClass();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.35, now);
      masterGain.connect(ctx.destination);

      if (type === 'success' || type === 'receive') {
        // Dual-tone harmonic chime (E5: 659.25Hz -> A5: 880Hz)
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(659.25, now);
        gain1.gain.setValueAtTime(0.28, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc1.connect(gain1);
        gain1.connect(masterGain);
        osc1.start(now);
        osc1.stop(now + 0.22);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880.0, now + 0.1);
        gain2.gain.setValueAtTime(0.001, now);
        gain2.gain.setValueAtTime(0.35, now + 0.1);
        gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        osc2.connect(gain2);
        gain2.connect(masterGain);
        osc2.start(now + 0.1);
        osc2.stop(now + 0.45);
      } else {
        // Alert chime (C5 -> E5 -> G5)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.4);
      }

      // Cleanup
      setTimeout(() => {
        try {
          ctx.close();
        } catch {}
      }, 1000);
    } catch (e) {
      console.warn('[Audio] Failed to synthesize notification sound:', e);
    }
  },

  deferredInstallPrompt: null as any,

  initInstallPromptListener(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeinstallprompt', (e: any) => {
        e.preventDefault();
        (NativeBridge as any).deferredInstallPrompt = e;
        window.dispatchEvent(new CustomEvent('pwa-installable'));
      });
      window.addEventListener('appinstalled', () => {
        (NativeBridge as any).deferredInstallPrompt = null;
        window.dispatchEvent(new CustomEvent('pwa-installed'));
      });
    }
  },

  async promptInstallPWA(): Promise<boolean> {
    const promptEvent = (NativeBridge as any).deferredInstallPrompt;
    if (promptEvent && typeof promptEvent.prompt === 'function') {
      try {
        await promptEvent.prompt();
        const choiceResult = await promptEvent.userChoice;
        (NativeBridge as any).deferredInstallPrompt = null;
        if (choiceResult?.outcome === 'accepted') {
          window.dispatchEvent(new CustomEvent('pwa-installed'));
          return true;
        }
        return false;
      } catch (err) {
        console.warn('[NativeBridge] PWA install prompt failed:', err);
        (NativeBridge as any).deferredInstallPrompt = null;
        return false;
      }
    }
    return false;
  },

  /**
   * Keluar dari aplikasi atau minimalkan ke layar depan HP (Android/iOS)
   */
  exitApp(): void {
    this.hapticFeedback('medium');

    // 1. Jika berjalan di Capacitor Native Android APK
    try {
      const cap = (window as any).Capacitor;
      if (cap?.Plugins?.App?.exitApp) {
        cap.Plugins.App.exitApp();
        return;
      }
    } catch (e) {
      console.warn('[NativeBridge] Capacitor exitApp error:', e);
    }

    // 2. Jika dibuka sebagai popup window
    try {
      if (window.opener && !window.opener.closed) {
        window.close();
        return;
      }
    } catch {}

    // 3. Fallback: arahkan ke halaman depan (Landing Page) dan kunci wallet
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app-request-lock-and-home'));
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = '/';
        }
      }
    } catch {}
  }
};

NativeBridge.initInstallPromptListener();
