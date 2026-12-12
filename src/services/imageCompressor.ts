/**
 * Image compression and safe storage service for BaseRocky Presale & Assets
 * Prevents LocalStorage QuotaExceededError by compressing images to lightweight WebP/JPEG
 * and providing quota-safe storage fallback mechanisms.
 */

import { getStoredAppLanguage } from './i18n';

export const compressImageFile = (
  file: File,
  maxWidth: number = 960,
  maxHeight: number = 420,
  quality: number = 0.75
): Promise<string> => {
  const effectiveQuality = maxHeight > 0 && maxHeight <= 1 ? maxHeight : quality;
  const effectiveMaxWidth = maxWidth > 4 ? maxWidth : 256;
  const effectiveMaxHeight = maxHeight > 4 ? maxHeight : effectiveMaxWidth;

  return new Promise((resolve, reject) => {
    const isId = getStoredAppLanguage() === 'id';
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error(isId ? 'File yang dipilih bukan gambar yang valid.' : 'Selected file is not a valid image.'));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error(isId ? 'Gagal membaca file gambar.' : 'Failed to read image file.'));
    reader.onload = (event) => {
      const src = event.target?.result as string;
      if (!src) return reject(new Error(isId ? 'File gambar kosong.' : 'Image file is empty.'));

      // Preserve lightweight vector SVG logos directly without rasterization loss
      if (file.type === 'image/svg+xml' && src.length <= 24000) {
        return resolve(src);
      }

      const img = new Image();
      img.onerror = () => reject(new Error(isId ? 'Format file gambar tidak dapat diproses.' : 'Image file format cannot be processed.'));
      img.onload = () => {
        try {
          let width = img.naturalWidth || img.width || effectiveMaxWidth;
          let height = img.naturalHeight || img.height || effectiveMaxHeight;

          // Scale down proportionally if image exceeds max bounds
          if (width > effectiveMaxWidth || height > effectiveMaxHeight) {
            const ratio = Math.min(effectiveMaxWidth / width, effectiveMaxHeight / height);
            width = Math.max(16, Math.round(width * ratio));
            height = Math.max(16, Math.round(height * ratio));
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return resolve(src);
          }

          ctx.clearRect(0, 0, width, height);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          const hasAlphaChannel =
            file.type === 'image/png' ||
            file.type === 'image/webp' ||
            file.type === 'image/svg+xml' ||
            file.type === 'image/gif';

          // Attempt WebP first (supports alpha + high compression); preserve PNG transparency on fallback
          let compressed = '';
          try {
            compressed = canvas.toDataURL('image/webp', effectiveQuality);
            if (!compressed.startsWith('data:image/webp')) {
              compressed = canvas.toDataURL(hasAlphaChannel ? 'image/png' : 'image/jpeg', effectiveQuality);
            }
          } catch {
            compressed = canvas.toDataURL(hasAlphaChannel ? 'image/png' : 'image/jpeg', effectiveQuality);
          }

          resolve(compressed || src);
        } catch {
          resolve(src);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
};

export const sanitizeCampaignForStorage = (campaign: any, isRecent: boolean = true) => {
  if (!campaign) return campaign;
  const clone = { ...campaign };

  // If banner image is an enormous raw base64 string (> 150KB), prune or limit length for localStorage
  if (clone.bannerImageUrl && typeof clone.bannerImageUrl === 'string' && clone.bannerImageUrl.startsWith('data:image')) {
    if (!isRecent || clone.bannerImageUrl.length > 200000) {
      // For older campaigns or excessively large banners, drop raw base64 from local storage
      // Server and Firestore maintain the full asset
      clone.bannerImageUrl = '';
    }
  }

  // If logo is excessively large (> 80KB)
  if (clone.logoUrl && typeof clone.logoUrl === 'string' && clone.logoUrl.startsWith('data:image') && clone.logoUrl.length > 80000) {
    if (!isRecent) {
      clone.logoUrl = '';
    }
  }

  return clone;
};

export const safeSavePresaleCampaignsToStorage = (
  storageKey: string,
  campaigns: any[]
): boolean => {
  if (!Array.isArray(campaigns)) return false;

  try {
    // 1. Direct save attempt with recent items kept intact
    const sanitized = campaigns.map((c, idx) => sanitizeCampaignForStorage(c, idx <= 2));
    localStorage.setItem(storageKey, JSON.stringify(sanitized));
    return true;
  } catch (err: any) {
    const isQuota =
      err?.name === 'QuotaExceededError' ||
      err?.code === 22 ||
      err?.code === 1014 ||
      (err?.message && String(err.message).toLowerCase().includes('quota'));

    if (isQuota) {
      console.warn(`[SafeStorage] LocalStorage quota exceeded for ${storageKey}. Pruning large image assets...`);
      try {
        // Strip heavy base64 images from all stored copies in localStorage to preserve metadata
        const leanCampaigns = campaigns.map(c => ({
          ...c,
          bannerImageUrl: (c.bannerImageUrl && c.bannerImageUrl.length > 30000) ? '' : c.bannerImageUrl,
          logoUrl: (c.logoUrl && c.logoUrl.length > 30000) ? '' : c.logoUrl
        }));
        localStorage.setItem(storageKey, JSON.stringify(leanCampaigns));
        return true;
      } catch (retryErr) {
        console.warn(`[SafeStorage] Second attempt after pruning also exceeded quota. Stripping all base64 data...`);
        try {
          const minimalCampaigns = campaigns.map(c => ({
            ...c,
            bannerImageUrl: c.bannerImageUrl && c.bannerImageUrl.startsWith('data:') ? '' : c.bannerImageUrl,
            logoUrl: c.logoUrl && c.logoUrl.startsWith('data:') ? '' : c.logoUrl
          }));
          localStorage.setItem(storageKey, JSON.stringify(minimalCampaigns));
          return true;
        } catch {
          // As a last resort, remove temporary caches to free space
          try {
            ['baserocky_tx_cache', 'baserocky_price_history_cache'].forEach(k => localStorage.removeItem(k));
          } catch {}
          console.warn(`[SafeStorage] Could not persist to localStorage, continuing with in-memory and server sync.`);
          return false;
        }
      }
    }
    console.warn(`[SafeStorage] Unhandled error saving ${storageKey}:`, err);
    return false;
  }
};

export const compressBase64Image = (
  dataUrl: string,
  maxWidth: number = 960,
  maxHeight: number = 420,
  quality: number = 0.75
): Promise<string> => {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image') || dataUrl.length < 50000) {
      return resolve(dataUrl);
    }

    // Safety timeout: Never hang longer than 800ms
    const safetyTimer = setTimeout(() => {
      resolve(dataUrl);
    }, 800);

    const img = new Image();
    img.onerror = () => {
      clearTimeout(safetyTimer);
      resolve(dataUrl);
    };
    img.onload = () => {
      clearTimeout(safetyTimer);
      try {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        let result = '';
        try {
          result = canvas.toDataURL('image/webp', quality);
          if (!result.startsWith('data:image/webp')) {
            result = canvas.toDataURL('image/jpeg', quality);
          }
        } catch {
          result = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(result && result.length < dataUrl.length ? result : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.src = dataUrl;
  });
};

export const sanitizeStorageOnLoad = () => {
  try {
    const raw = localStorage.getItem('baserocky_presale_campaigns_v2');
    if (raw && raw.length > 300000) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        safeSavePresaleCampaignsToStorage('baserocky_presale_campaigns_v2', parsed);
      }
    }
  } catch {}
};

// Run automatically on module evaluation in browser
if (typeof window !== 'undefined') {
  sanitizeStorageOnLoad();
}

