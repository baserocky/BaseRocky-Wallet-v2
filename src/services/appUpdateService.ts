/**
 * App Update & Cache-Busting Service
 * Automatically detects new deployments from GitHub / Hosting in WebViews, Android APKs, and browsers.
 * Allows users to receive new updates immediately without reinstalling the APK.
 */

import { resolveApiUrl } from './adminAuthService';
import { getStoredAppLanguage } from './i18n';

export interface UpdateInfo {
  hasUpdate: boolean;
  currentBuildId: string;
  latestBuildId: string | null;
  currentVersion: string;
  serverVersion: string;
  serverBuildNumber?: string;
  changelog?: string[];
  lastChecked: number;
  isChecking: boolean;
  message?: string;
}

type UpdateListener = (info: UpdateInfo) => void;

// Current bundled client build version
export const CLIENT_VERSION = '6.4.1';
export const CLIENT_BUILD_ID = 'v6.4.1-idr-wallet-2026.12.20';

class AppUpdateService {
  private currentBuildId: string = CLIENT_BUILD_ID;
  private latestBuildId: string | null = null;
  private serverVersion: string = CLIENT_VERSION;
  private serverBuildNumber: string = '2026.12.20.01';
  private changelog: string[] = [];
  private hasUpdate: boolean = false;
  private isChecking: boolean = false;
  private lastChecked: number = 0;
  private statusMessage: string = '';
  private listeners: Set<UpdateListener> = new Set();
  private checkInterval: any = null;

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    // Detect current script hashes / build identifier
    this.currentBuildId = this.detectCurrentBuildId();

    // Listen for tab/app focus changes (e.g. user resumes the Android APK)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.checkForUpdates();
      }
    });

    // Listen for network coming online
    window.addEventListener('online', () => {
      this.checkForUpdates();
    });

    // Periodic check every 2 minutes
    this.checkInterval = setInterval(() => {
      this.checkForUpdates();
    }, 120000);

    // Initial check after 3 seconds
    setTimeout(() => {
      this.checkForUpdates();
    }, 3000);
  }

  /**
   * Identifies the current loaded script tag sources / meta tags
   */
  public detectCurrentBuildId(): string {
    if (typeof document === 'undefined') return CLIENT_BUILD_ID;

    // 1. Check if meta tag exists
    const metaTag = document.querySelector('meta[name="app-build-id"]');
    if (metaTag) {
      const content = metaTag.getAttribute('content');
      if (content) return content;
    }

    // 2. Scan script tags in document
    const scripts = Array.from(document.querySelectorAll('script[src]'));
    const srcList = scripts.map(s => s.getAttribute('src') || '').filter(Boolean).sort().join('|');
    return srcList || CLIENT_BUILD_ID;
  }

  /**
   * Checks the live server / hosting for an updated version via API & HTML
   */
  public async checkForUpdates(): Promise<UpdateInfo> {
    if (typeof window === 'undefined') {
      return this.getStatus();
    }

    if (this.isChecking) {
      return this.getStatus();
    }

    const isId = getStoredAppLanguage() === 'id';
    try {
      this.isChecking = true;
      this.lastChecked = Date.now();
      this.statusMessage = isId ? 'Memeriksa pembaruan live server...' : 'Checking live server updates...';
      this.notifyListeners();

      let detectedNewVersion = false;
      let newBuild = '';

      // Strategy 1: Fast API Version Check
      try {
        const apiRes = await fetch(resolveApiUrl(`/api/app-version?_t=${Date.now()}&_r=${Math.random().toString(36).substring(2, 8)}`), {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache'
          }
        });

        if (apiRes.ok) {
          const apiData = await apiRes.json();
          if (apiData && apiData.version) {
            this.serverVersion = apiData.version;
            this.serverBuildNumber = apiData.buildNumber || '';
            this.changelog = apiData.changelog || [];

            // Check if server build timestamp is newer than stored client runtime timestamp
            const storedBuildTime = Number(localStorage.getItem('baserocky_last_applied_build') || '0');
            if (apiData.buildTimestamp && storedBuildTime > 0 && apiData.buildTimestamp > storedBuildTime + 60000) {
              detectedNewVersion = true;
              newBuild = `v${apiData.version}-${apiData.buildNumber || apiData.buildTimestamp}`;
            }
          }
        }
      } catch {
        // Fallback to HTML check below
      }

      // Strategy 2: HTML Head / Script Tag inspection
      try {
        const cacheBustUrl = `/?_t=${Date.now()}&_r=${Math.random().toString(36).substring(2, 9)}`;
        const response = await fetch(cacheBustUrl, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
          }
        });

        if (response.ok) {
          const htmlText = await response.text();
          const parser = new DOMParser();
          const doc = parser.parseFromString(htmlText, 'text/html');

          const newMeta = doc.querySelector('meta[name="app-build-id"]');
          let docBuildId = newMeta ? newMeta.getAttribute('content') : '';

          if (!docBuildId) {
            const newScripts = Array.from(doc.querySelectorAll('script[src]'));
            docBuildId = newScripts.map(s => s.getAttribute('src') || '').filter(Boolean).sort().join('|');
          }

          if (docBuildId && this.currentBuildId && docBuildId !== this.currentBuildId) {
            detectedNewVersion = true;
            newBuild = docBuildId;
          }
        }
      } catch {
        // Ignore network errors
      }

      if (detectedNewVersion) {
        this.latestBuildId = newBuild;
        this.hasUpdate = true;
        this.statusMessage = isId ? 'Pembaruan fitur baru terdeteksi dari server!' : 'New feature update detected from server!';
      } else {
        this.hasUpdate = false;
        this.statusMessage = isId ? 'Aplikasi sudah dalam versi terbaru (Live Sync OK).' : 'App is up to date (Live Sync OK).';
      }
    } catch {
      this.statusMessage = isId ? 'Gagal memeriksa pembaruan (offline / koneksi terputus).' : 'Failed to check updates (offline / connection lost).';
    } finally {
      this.isChecking = false;
      this.notifyListeners();
    }

    return this.getStatus();
  }

  /**
   * Subscribes to update changes
   */
  public subscribe(listener: UpdateListener): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    const status = this.getStatus();
    this.listeners.forEach(cb => {
      try {
        cb(status);
      } catch (e) {
        console.error('Update listener error:', e);
      }
    });
  }

  public getStatus(): UpdateInfo {
    return {
      hasUpdate: this.hasUpdate,
      currentBuildId: this.currentBuildId,
      latestBuildId: this.latestBuildId,
      currentVersion: CLIENT_VERSION,
      serverVersion: this.serverVersion,
      serverBuildNumber: this.serverBuildNumber,
      changelog: this.changelog,
      lastChecked: this.lastChecked,
      isChecking: this.isChecking,
      message: this.statusMessage
    };
  }

  /**
   * Forces a clean cache wipe and page reload to immediately load the new version
   */
  public async applyUpdate(): Promise<void> {
    if (typeof window === 'undefined') return;

    try {
      // Record current timestamp as applied build
      localStorage.setItem('baserocky_last_applied_build', Date.now().toString());

      // 1. Wipe CacheStorage (Service Worker & WebView cache)
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }

      // 2. Unregister any service workers if present
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const registration of registrations) {
          await registration.unregister();
        }
      }
    } catch {
      // Continue to reload even if cache clearing errors
    }

    // 3. Perform a hard reload with cache-busting timestamp
    const cleanUrl = window.location.origin + window.location.pathname + `?_upd=${Date.now()}`;
    window.location.replace(cleanUrl);
  }
}

export const appUpdateService = new AppUpdateService();
