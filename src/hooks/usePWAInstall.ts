import { useEffect, useState, useCallback } from 'react';
import { NativeBridge } from '../services/nativeBridge';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function detectInstallEnvironment() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isInAppBrowser: false,
      isIOSSafari: false,
      inAppName: ''
    };
  }
  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(uaLower) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(uaLower);

  let inAppName = '';
  if (/fban|fbav|fb_iab/.test(uaLower)) inAppName = 'Facebook';
  else if (/instagram/.test(uaLower)) inAppName = 'Instagram';
  else if (/whatsapp/.test(uaLower)) inAppName = 'WhatsApp';
  else if (/bytedance|tiktok|musical_ly/.test(uaLower)) inAppName = 'TikTok';
  else if (/telegram/.test(uaLower)) inAppName = 'Telegram';
  else if (/\bline\//.test(uaLower)) inAppName = 'LINE';
  else if (/twitter|x-client/.test(uaLower)) inAppName = 'X';
  else if (/wv\)/.test(uaLower) && isAndroid && !NativeBridge.isNativeApp()) inAppName = 'WebView';

  const isInAppBrowser = Boolean(inAppName);
  const isOtherIOSBrowser = /crios|fxios|edgios|opios|duckduckgo/.test(uaLower);
  const isIOSSafari = isIOS && /safari/.test(uaLower) && !isOtherIOSBrowser && !isInAppBrowser;

  return {
    isIOS,
    isAndroid,
    isInAppBrowser,
    isIOSSafari,
    inAppName
  };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window !== 'undefined') {
      return ((NativeBridge as any).deferredInstallPrompt as BeforeInstallPromptEvent) || null;
    }
    return null;
  });
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      NativeBridge.isNativeApp() ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });
  const [env, setEnv] = useState(() => detectInstallEnvironment());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkStandalone = () => {
      const isNativeShell = NativeBridge.isNativeApp();
      const isStandaloneMedia =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      return isNativeShell || isStandaloneMedia;
    };

    setIsInstalled(checkStandalone());
    setEnv(detectInstallEnvironment());

    const existingPrompt = (NativeBridge as any).deferredInstallPrompt as BeforeInstallPromptEvent | null;
    if (existingPrompt) {
      setDeferredPrompt(existingPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEv = e as BeforeInstallPromptEvent;
      (NativeBridge as any).deferredInstallPrompt = promptEv;
      setDeferredPrompt(promptEv);
    };

    const handleBridgeInstallable = () => {
      const next = (NativeBridge as any).deferredInstallPrompt as BeforeInstallPromptEvent | null;
      if (next) {
        setDeferredPrompt(next);
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      (NativeBridge as any).deferredInstallPrompt = null;
    };

    const mqStandalone = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = () => {
      setIsInstalled(checkStandalone());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('pwa-installable', handleBridgeInstallable);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('pwa-installed', handleAppInstalled);
    if (typeof mqStandalone.addEventListener === 'function') {
      mqStandalone.addEventListener('change', handleDisplayModeChange);
    } else if (typeof (mqStandalone as any).addListener === 'function') {
      (mqStandalone as any).addListener(handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('pwa-installable', handleBridgeInstallable);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('pwa-installed', handleAppInstalled);
      if (typeof mqStandalone.removeEventListener === 'function') {
        mqStandalone.removeEventListener('change', handleDisplayModeChange);
      } else if (typeof (mqStandalone as any).removeListener === 'function') {
        (mqStandalone as any).removeListener(handleDisplayModeChange);
      }
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    const activePrompt =
      deferredPrompt ||
      ((NativeBridge as any).deferredInstallPrompt as BeforeInstallPromptEvent | null);
    if (!activePrompt || typeof activePrompt.prompt !== 'function') {
      return false;
    }
    try {
      await activePrompt.prompt();
      const { outcome } = await activePrompt.userChoice;
      setDeferredPrompt(null);
      (NativeBridge as any).deferredInstallPrompt = null;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        window.dispatchEvent(new CustomEvent('pwa-installed'));
        return true;
      }
    } catch (err) {
      console.warn('[PWA] Install prompt error:', err);
      setDeferredPrompt(null);
      (NativeBridge as any).deferredInstallPrompt = null;
    }
    return false;
  }, [deferredPrompt]);

  return {
    isInstallable: !!(
      deferredPrompt ||
      (typeof window !== 'undefined' && (NativeBridge as any).deferredInstallPrompt)
    ),
    isInstalled,
    isIOS: env.isIOS,
    isAndroid: env.isAndroid,
    isInAppBrowser: env.isInAppBrowser,
    isIOSSafari: env.isIOSSafari,
    inAppName: env.inAppName,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
