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
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'granted') {
      return 'granted';
    }
    try {
      const perm = await Notification.requestPermission();
      return perm;
    } catch {
      return Notification.permission as any;
    }
  },

  /**
   * Get current Notification Permission
   */
  getNotificationPermission(): 'granted' | 'denied' | 'default' | 'unsupported' {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission as any;
  },

  /**
   * Dispatch a browser system push/banner notification
   */
  sendSystemNotification(title: string, body?: string, icon?: string): boolean {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return false;
    }
    if (Notification.permission !== 'granted') {
      return false;
    }

    try {
      new Notification(title, {
        body: body || 'BaseRocky Web3 Notification',
        icon: icon || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
        badge: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
        silent: false
      });
      return true;
    } catch (e) {
      console.warn('Notification display failed:', e);
      return false;
    }
  },

  /**
   * Synthesize clean audio chimes for notification events using Web Audio API
   */
  playNotificationSound(type: 'success' | 'alert' | 'receive' | 'warning' = 'success'): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'success') {
        // High ascending double chime (E6 -> A6)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1318.51, now);
        osc.frequency.exponentialRampToValueAtTime(1760.00, now + 0.12);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'receive') {
        // Coin receive bright melodic chime (C6 -> G6 -> C7)
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1046.50, now);
        osc.frequency.setValueAtTime(1567.98, now + 0.08);
        osc.frequency.setValueAtTime(2093.00, now + 0.16);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type === 'alert') {
        // Pulsed warm prompt (A5 -> F#5)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880.00, now);
        osc.frequency.exponentialRampToValueAtTime(739.99, now + 0.15);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === 'warning') {
        // Low cautionary double beep
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440.00, now);
        osc.frequency.setValueAtTime(370.00, now + 0.1);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      }
    } catch {
      // Audio context blocked or unavailable in background
    }
  }
};
