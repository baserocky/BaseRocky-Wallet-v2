/**
 * Native Bridge Service
 * Provides platform-agnostic bridge helpers for Native/Capacitor/Cordova/Web:
 * - Haptic feedback (vibrate)
 * - WebAuthn / Biometric authentication check
 * - Clipboard operations with fallback
 * - Device info & status
 * - Native Web3 injection helpers
 */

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
      (window.navigator as any).standalone === true ||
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
   */
  async requestNotificationPermission(): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
    if (typeof window === 'undefined') {
      return 'unsupported';
    }

    const forceEnabled = typeof localStorage !== 'undefined' && localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
    if (forceEnabled) {
      return 'granted';
    }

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
        } catch {}
      }

      return (perm || Notification.permission || 'default') as any;
    } catch (err) {
      console.warn('[NativeBridge] requestNotificationPermission caught error:', err);
      return (Notification.permission || 'default') as any;
    }
  },

  /**
   * Get current Notification Permission
   */
  getNotificationPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined') {
      return 'unsupported';
    }
    const forceEnabled = typeof localStorage !== 'undefined' && localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
    if (forceEnabled) {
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
   * Dispatch a browser / Android OS system push notification
   * Menggunakan ServiceWorkerRegistration agar notifikasi muncul di Notification Tray HP & Layar Kunci
   */
  sendSystemNotification(title: string, body?: string, icon?: string): boolean {
    if (typeof window === 'undefined') {
      return false;
    }

    const forceEnabled = typeof localStorage !== 'undefined' && localStorage.getItem('baserocky_force_notifications_enabled') === 'true';
    const hasNotification = typeof Notification !== 'undefined';
    
    // Check permission - if Notification.permission is granted OR user force-confirmed Android permission
    const isGranted = (hasNotification && Notification.permission === 'granted') || forceEnabled;
    if (!isGranted && hasNotification && Notification.permission === 'denied') {
      return false;
    }

    const defaultIcon = icon || '/baserocky-192.png';

    // Helper fallback
    const triggerFallbackNotification = () => {
      try {
        if (hasNotification && Notification.permission !== 'denied') {
          new Notification(title, {
            body: body || 'BaseRocky Web3 Notification',
            icon: defaultIcon,
            badge: defaultIcon,
            silent: false
          });
          return true;
        }
      } catch (e) {
        console.warn('[BaseRocky Notification] Fallback notification failed:', e);
      }
      return false;
    };

    // Utamakan Service Worker showNotification untuk kompatibilitas Android & latar belakang
    if ('serviceWorker' in navigator) {
      Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 800))
      ])
        .then((registration) => {
          if (registration && typeof registration.showNotification === 'function') {
            registration.showNotification(title, {
              body: body || 'BaseRocky Web3 Notification',
              icon: defaultIcon,
              badge: defaultIcon,
              silent: false,
              vibrate: [200, 100, 200],
              tag: 'baserocky-' + Date.now(),
              renotify: true,
              data: { url: window.location.origin },
              actions: [
                { action: 'open_radar', title: '🔍 Buka Radar' },
                { action: 'snipe', title: '⚡ Snipe $10' }
              ]
            } as any);
          } else {
            triggerFallbackNotification();
          }
        })
        .catch(() => {
          triggerFallbackNotification();
        });

      return true;
    }

    return triggerFallbackNotification();
  },

  /**
   * Synthesize clean audio chimes for notification events using Web Audio API
   * Dinonaktifkan (Silent) sesuai permintaan pengguna agar audio notifikasi tidak mengganggu
   */
  playNotificationSound(_type: 'success' | 'alert' | 'receive' | 'warning' = 'success'): void {
    // Silent mode: Audio notifikasi dimatikan sepenuhnya atas permintaan pengguna
    return;
  },

  deferredInstallPrompt: null as any,

  initInstallPromptListener(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeinstallprompt', (e: any) => {
        e.preventDefault();
        (NativeBridge as any).deferredInstallPrompt = e;
        window.dispatchEvent(new CustomEvent('pwa-installable'));
      });
    }
  },

  async promptInstallPWA(): Promise<boolean> {
    const promptEvent = (NativeBridge as any).deferredInstallPrompt;
    if (promptEvent && promptEvent.prompt) {
      promptEvent.prompt();
      const choiceResult = await promptEvent.userChoice;
      (NativeBridge as any).deferredInstallPrompt = null;
      return choiceResult.outcome === 'accepted';
    }
    return false;
  }
};

NativeBridge.initInstallPromptListener();
