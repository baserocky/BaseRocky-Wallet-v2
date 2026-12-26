const DEFAULT_PUBLIC_APP_ORIGIN = 'https://baserocky.com';

function normalizeOrigin(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    return u.origin.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function isLocalOrEmbeddedOrigin(rawOrigin?: string | null): boolean {
  const s = String(rawOrigin || '').trim().toLowerCase();
  if (!s || s === 'null' || s === 'about:blank') return true;
  if (
    s.startsWith('capacitor:') ||
    s.startsWith('ionic:') ||
    s.startsWith('file:') ||
    s.startsWith('content:')
  ) {
    return true;
  }
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return true;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.localhost')
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function getPublicShareOrigin(): string {
  const envOrigin = normalizeOrigin(
    typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_PUBLIC_APP_URL : undefined
  );
  const fallbackOrigin = envOrigin && !isLocalOrEmbeddedOrigin(envOrigin)
    ? envOrigin
    : DEFAULT_PUBLIC_APP_ORIGIN;

  if (typeof window === 'undefined' || !window.location?.origin) {
    return fallbackOrigin;
  }
  const winOrigin = window.location.origin;
  if (isLocalOrEmbeddedOrigin(winOrigin)) {
    return fallbackOrigin;
  }
  return winOrigin.replace(/\/+$/, '');
}

export function buildPublicShareUrl(pathOrQuery: string = ''): string {
  const base = getPublicShareOrigin();
  const suffix = String(pathOrQuery || '').trim();
  if (!suffix) return base;
  if (suffix.startsWith('?') || suffix.startsWith('/') || suffix.startsWith('#')) {
    return `${base}${suffix}`;
  }
  return `${base}/${suffix}`;
}

export function getPublicShareCurrentUrl(): string {
  const base = getPublicShareOrigin();
  if (typeof window === 'undefined' || !window.location) {
    return base;
  }
  if (isLocalOrEmbeddedOrigin(window.location.origin)) {
    const pathname = window.location.pathname && window.location.pathname !== '/' ? window.location.pathname : '';
    const search = window.location.search || '';
    return `${base}${pathname}${search}`;
  }
  return window.location.href || base;
}
