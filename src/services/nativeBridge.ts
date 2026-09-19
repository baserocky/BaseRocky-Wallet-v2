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
   * Get raw browser permission from window.Notification without overrides
   */
  getRealBrowserPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined' || !('Notification' in window)) {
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

    const defaultIcon = icon || '/baserocky-192.png';

    // 1. Selalu luncurkan Heads-Up Push Banner di dalam aplikasi agar terlihat seketika di layar HP
    window.dispatchEvent(
      new CustomEvent('baserocky-heads-up-alert', {
        detail: {
          title,
          body: body || 'BaseRocky Web3 Notification',
          icon: defaultIcon,
          timestamp: Date.now()
        }
      })
    );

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

    // 2. Kirim ke System Notification Bar HP via Service Worker (bila izin browser granted)
    if ('serviceWorker' in navigator && realPermission === 'granted') {
      // Direct postMessage to active Service Worker controller
      if (navigator.serviceWorker.controller) {
        try {
          navigator.serviceWorker.controller.postMessage({
            type: 'SHOW_NOTIFICATION',
            title,
            options: {
              body: body || 'BaseRocky Web3 Notification',
              icon: defaultIcon,
              badge: defaultIcon,
              vibrate: [200, 100, 200]
            }
          });
        } catch {}
      }

      navigator.serviceWorker.ready
        .then((registration) => {
          if (registration && typeof registration.showNotification === 'function') {
            return registration.showNotification(title, {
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
   * Mengirim notifikasi berjangka waktu (misal 5 detik).
   * Memberikan kesempatan bagi pengguna untuk menekan tombol Home atau mematikan/mengunci layar HP,
   * sehingga notifikasi muncul langsung di Notification Shade dan Lock Screen Android!
   */
  scheduleDelayedNotification(delaySeconds: number = 5, title?: string, body?: string): Promise<boolean> {
    const finalTitle = title || '🎉 BaseRocky Wallet: Sinyal & Pembayaran';
    const finalBody = body || 'Notifikasi masuk ke layar kunci & status bar HP Anda saat aplikasi di latar belakang!';

    return new Promise((resolve) => {
      this.hapticFeedback('medium');
      this.playNotificationSound('receive');

      setTimeout(() => {
        const sent = this.sendSystemNotification(finalTitle, finalBody);
        this.playNotificationSound('success');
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
