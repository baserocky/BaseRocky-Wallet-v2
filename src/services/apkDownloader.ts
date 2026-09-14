import { NativeBridge } from './nativeBridge';

export interface ApkDownloadInfo {
  version: string;
  fileName: string;
  packageName: string;
  primaryUrl: string;
  mirrorUrl: string;
  sizeMb: string;
  minAndroid: string;
}

export const APK_INFO: ApkDownloadInfo = {
  version: '6.4.0',
  fileName: 'BaseRocky-Wallet-v6.4.0.apk',
  packageName: 'com.baserocky.wallet',
  primaryUrl: '/baserocky-wallet.apk',
  mirrorUrl: 'https://github.com/baserocky/baserocky/releases/latest/download/BaseRocky-Wallet-v6.4.0.apk',
  sizeMb: '32.2 MB',
  minAndroid: '8.0 (Oreo) or Higher'
};

// Check if dynamic release metadata was published by GitHub Actions
if (typeof window !== 'undefined') {
  fetch('/api/apk-release.json', { cache: 'no-store' })
    .then(res => res.ok ? res.json() : null)
    .then(data => {
      if (data && data.releaseUrl) {
        APK_INFO.mirrorUrl = data.releaseUrl;
      }
      if (data && data.version) {
        APK_INFO.version = data.version;
      }
    })
    .catch(() => {
      // Keep defaults
    });
}

export const getApkDownloadUrl = (): string => {
  return `${APK_INFO.primaryUrl}?v=${APK_INFO.version}`;
};

/**
 * Automatically triggers the direct download of the BaseRocky Wallet Android APK.
 * Works seamlessly across Android browsers (Chrome, Samsung Internet, Firefox, Edge, Opera).
 */
export const triggerApkDownload = (customUrl?: string): boolean => {
  try {
    NativeBridge.hapticFeedback('success');
    const downloadUrl = customUrl || getApkDownloadUrl();

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = APK_INFO.fileName;
    link.setAttribute('download', APK_INFO.fileName);
    link.target = '_self'; // '_self' is best for Android Chrome file downloads to avoid blank tabs
    link.rel = 'noopener noreferrer';

    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      try {
        document.body.removeChild(link);
      } catch {
        // already removed
      }
    }, 1000);

    return true;
  } catch (err) {
    console.error('Failed to trigger automatic APK download:', err);
    // Fallback: direct window navigation
    try {
      window.location.href = customUrl || APK_INFO.primaryUrl;
      return true;
    } catch {
      return false;
    }
  }
};

/**
 * Checks if current browser is running on an Android device.
 */
export const isAndroidDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent || '');
};
