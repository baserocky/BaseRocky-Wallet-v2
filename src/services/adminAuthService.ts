import { getStoredAppLanguage } from './i18n';

export const ADMIN_AUTH_CHANGED_EVENT = 'baserocky_admin_auth_changed';

export interface AdminAuthStatus {
  configured: boolean;
  authenticated: boolean;
  role?: string;
  viaEnv?: boolean;
  serverReachable?: boolean;
  diagnosticHint?: string;
}

let cachedStatus: AdminAuthStatus = {
  configured: true,
  authenticated: false
};

function notifyAuthChange(next: AdminAuthStatus) {
  cachedStatus = { ...next };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ADMIN_AUTH_CHANGED_EVENT, { detail: cachedStatus }));
  }
}

export function isNativeLocalhostOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = String(window.location?.protocol || '').toLowerCase();
  const host = String(window.location?.hostname || '').toLowerCase();
  const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
  const isCapacitorNative = Boolean((window as any).Capacitor?.isNativePlatform?.());
  if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') {
    return true;
  }
  if ((host === 'localhost' || host === '127.0.0.1') && (isCapacitorNative || /Capacitor|Cordova|Android.*wv/i.test(ua))) {
    return true;
  }
  return false;
}

type NonJsonKind = 'spa_index' | 'warmup' | 'google_auth' | 'empty' | 'other';

interface ParsedApiResult {
  okJson: boolean;
  data: any;
  kind?: NonJsonKind;
  contentType: string;
  diagnostic: string;
}

function classifyNonJsonBody(res: Response, text: string): { kind: NonJsonKind; diagnostic: string } {
  const ct = String(res.headers.get('content-type') || 'unknown').split(';')[0].trim();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const low = text.toLowerCase();

  let kind: NonJsonKind = 'other';
  if (!text.trim()) {
    kind = 'empty';
  } else if (
    low.includes('bitget-preloader') ||
    low.includes('<title>baserocky wallet</title>') ||
    low.includes('baserocky foundation')
  ) {
    kind = 'spa_index';
  } else if (
    low.includes('warmup') ||
    low.includes('waking up') ||
    low.includes('starting up') ||
    low.includes('please wait while')
  ) {
    kind = 'warmup';
  } else if (
    low.includes('accounts.google.com') ||
    low.includes('sign in - google') ||
    low.includes('forbidden')
  ) {
    kind = 'google_auth';
  }

  const titleMatch = text.match(/<title[^>]*>([^<]{1,60})<\/title>/i);
  const titleHint = titleMatch?.[1]?.trim() ? ` (${titleMatch[1].trim()})` : '';
  const diagnostic = `HTTP ${res.status} • ${ct} • ${kind}${titleHint} @ ${origin}`;
  return { kind, diagnostic };
}

async function parseApiJsonWithText(res: Response): Promise<ParsedApiResult> {
  const ct = String(res.headers.get('content-type') || 'unknown').split(';')[0].trim();
  let text = '';
  try {
    text = await res.text();
  } catch {
    return {
      okJson: false,
      data: null,
      kind: 'empty',
      contentType: ct,
      diagnostic: `HTTP ${res.status} • unreadable body`
    };
  }
  if (!text) {
    return {
      okJson: false,
      data: null,
      kind: 'empty',
      contentType: ct,
      diagnostic: `HTTP ${res.status} • ${ct} • empty`
    };
  }
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      return { okJson: true, data: parsed, contentType: ct, diagnostic: '' };
    }
  } catch {
    // Non-JSON response, inspect HTML/text below
  }
  const cls = classifyNonJsonBody(res, text);
  return { okJson: false, data: null, kind: cls.kind, contentType: ct, diagnostic: cls.diagnostic };
}

function buildNonJsonErrorMessage(parsed: ParsedApiResult, status: number): string {
  const isId = getStoredAppLanguage() === 'id';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  if (isNativeLocalhostOrigin() || parsed.kind === 'spa_index') {
    return isId
      ? `Halaman ini berjalan di shell statis / APK lokal (${origin}) tanpa backend Node.js (/api/admin/auth mengembalikan index.html). Buka langsung dari URL web server aplikasi (Node.js) untuk login admin. [${parsed.diagnostic}]`
      : `This page is running in a static host / local APK shell (${origin}) without the Node.js backend (/api/admin/auth returned index.html). Open the active Node.js web server URL to sign in. [${parsed.diagnostic}]`;
  }

  if (parsed.kind === 'warmup') {
    return isId
      ? `Server backend sedang memulai ulang (warmup). Tunggu 3–5 detik lalu muat ulang halaman dan coba lagi. [${parsed.diagnostic}]`
      : `Backend server is warming up / restarting. Wait 3–5 seconds, reload the page, and try again. [${parsed.diagnostic}]`;
  }

  if (parsed.kind === 'google_auth') {
    return isId
      ? `Sesi akses preview kedaluwarsa atau terblokir proxy. Muat ulang halaman utama preview terlebih dahulu. [${parsed.diagnostic}]`
      : `Preview access session expired or blocked by proxy. Please reload the main preview page first. [${parsed.diagnostic}]`;
  }

  return isId
    ? `Endpoint autentikasi server tidak mengembalikan JSON (HTTP ${status}). Pastikan Anda mengakses URL server Node.js aktif, bukan file statis. [${parsed.diagnostic}]`
    : `Server auth endpoint did not return JSON (HTTP ${status}). Make sure you are on the active Node.js server URL rather than a static build. [${parsed.diagnostic}]`;
}

const delayMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function isAdminSessionActiveSync(): boolean {
  return Boolean(cachedStatus.authenticated);
}

export function getCachedAdminAuthStatus(): AdminAuthStatus {
  return { ...cachedStatus };
}

export function getAdminRequestHeaders(extraHeaders?: HeadersInit): Headers {
  const headers = new Headers(extraHeaders);
  headers.set('X-Requested-With', 'BaseRocky');
  return headers;
}

export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = getAdminRequestHeaders(init.headers);
  const res = await fetch(input, {
    ...init,
    credentials: 'include',
    headers
  });
  if (res.status === 401 && cachedStatus.authenticated) {
    notifyAuthChange({ ...cachedStatus, authenticated: false });
  }
  return res;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`/api/admin/auth/status?_t=${Date.now()}`, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: getAdminRequestHeaders()
      });
      const parsed = await parseApiJsonWithText(res);
      if (parsed.okJson && res.ok && typeof parsed.data?.configured === 'boolean') {
        const next: AdminAuthStatus = {
          configured: Boolean(parsed.data.configured),
          authenticated: Boolean(parsed.data.authenticated),
          role: typeof parsed.data.role === 'string' ? parsed.data.role : undefined,
          viaEnv: Boolean(parsed.data.viaEnv),
          serverReachable: true,
          diagnosticHint: undefined
        };
        notifyAuthChange(next);
        return next;
      }

      if (attempt === 0 && (parsed.kind === 'warmup' || res.status === 502 || res.status === 503 || res.status === 504)) {
        await delayMs(1600);
        continue;
      }

      const unreachable: AdminAuthStatus = {
        ...cachedStatus,
        authenticated: false,
        serverReachable: false,
        diagnosticHint: parsed.diagnostic || `HTTP ${res.status}`
      };
      notifyAuthChange(unreachable);
      return unreachable;
    } catch {
      if (attempt === 0) {
        await delayMs(1200);
        continue;
      }
      const unreachable: AdminAuthStatus = {
        ...cachedStatus,
        authenticated: false,
        serverReachable: false,
        diagnosticHint: `Network error @ ${typeof window !== 'undefined' ? window.location.origin : ''}`
      };
      notifyAuthChange(unreachable);
      return unreachable;
    }
  }
  return cachedStatus;
}

export interface AdminLoginResult {
  success: boolean;
  message?: string;
  retryAfterSeconds?: number;
  statusCode?: number;
  needsSetup?: boolean;
}

export async function loginAdminWithPasscode(pin: string): Promise<AdminLoginResult> {
  const isId = getStoredAppLanguage() === 'id';
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        credentials: 'include',
        headers: getAdminRequestHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ pin })
      });
      const parsed = await parseApiJsonWithText(res);
      if (!parsed.okJson) {
        if (attempt === 0 && (parsed.kind === 'warmup' || res.status === 502 || res.status === 503 || res.status === 504)) {
          await delayMs(1600);
          continue;
        }
        notifyAuthChange({
          ...cachedStatus,
          authenticated: false,
          serverReachable: false,
          diagnosticHint: parsed.diagnostic
        });
        return {
          success: false,
          message: buildNonJsonErrorMessage(parsed, res.status),
          statusCode: res.status
        };
      }

      const data = parsed.data;
      if (res.ok && data?.success) {
        notifyAuthChange({
          configured: true,
          authenticated: true,
          role: data.role || 'master_developer',
          viaEnv: cachedStatus.viaEnv,
          serverReachable: true,
          diagnosticHint: undefined
        });
        return { success: true, message: data.message };
      }

      if (res.status === 409 && data?.needsSetup) {
        notifyAuthChange({
          configured: false,
          authenticated: false,
          viaEnv: false,
          serverReachable: true,
          diagnosticHint: undefined
        });
      }

      return {
        success: false,
        message: data?.message || (isId ? `Kunci sandi pengembang ditolak server (HTTP ${res.status}).` : `Developer passcode rejected by server (HTTP ${res.status}).`),
        retryAfterSeconds: data?.retryAfterSeconds,
        statusCode: res.status,
        needsSetup: Boolean(data?.needsSetup)
      };
    } catch {
      if (attempt === 0) {
        await delayMs(1200);
        continue;
      }
      notifyAuthChange({ ...cachedStatus, authenticated: false, serverReachable: false });
      return {
        success: false,
        message: isNativeLocalhostOrigin()
          ? (isId
              ? `Koneksi backend tidak tersedia di mode offline/APK lokal (${window.location.origin}). Buka dari URL web server aplikasi (Node.js).`
              : `Backend unavailable in offline/local APK mode (${window.location.origin}). Open from the Node.js web app URL.`)
          : (isId ? 'Gagal terhubung ke server autentikasi admin.' : 'Failed to connect to admin authentication server.')
      };
    }
  }
  return { success: false, message: isId ? 'Gagal menghubungi server.' : 'Failed to reach server.' };
}

export async function setupAdminPasscode(pin: string): Promise<AdminLoginResult> {
  const isId = getStoredAppLanguage() === 'id';
  try {
    const res = await fetch('/api/admin/auth/setup', {
      method: 'POST',
      credentials: 'include',
      headers: getAdminRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ pin })
    });
    const parsed = await parseApiJsonWithText(res);
    if (!parsed.okJson) {
      notifyAuthChange({
        ...cachedStatus,
        authenticated: false,
        serverReachable: false,
        diagnosticHint: parsed.diagnostic
      });
      return {
        success: false,
        message: buildNonJsonErrorMessage(parsed, res.status),
        statusCode: res.status
      };
    }
    const data = parsed.data;
    if (res.ok && data?.success) {
      notifyAuthChange({
        configured: true,
        authenticated: true,
        role: data.role || 'master_developer',
        viaEnv: cachedStatus.viaEnv,
        serverReachable: true,
        diagnosticHint: undefined
      });
      return { success: true, message: data.message };
    }
    return {
      success: false,
      message: data?.message || (isId ? 'Gagal menyiapkan kode sandi admin.' : 'Failed to setup admin passcode.'),
      statusCode: res.status
    };
  } catch {
    notifyAuthChange({ ...cachedStatus, authenticated: false, serverReachable: false });
    return {
      success: false,
      message: isId ? 'Gagal terhubung ke server.' : 'Failed to connect to server.'
    };
  }
}

export async function changeAdminPasscode(currentPin: string, newPin: string): Promise<AdminLoginResult> {
  const isId = getStoredAppLanguage() === 'id';
  try {
    const res = await adminFetch('/api/admin/auth/change-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPin, newPin })
    });
    const parsed = await parseApiJsonWithText(res);
    if (!parsed.okJson) {
      return {
        success: false,
        message: buildNonJsonErrorMessage(parsed, res.status),
        statusCode: res.status
      };
    }
    return {
      success: Boolean(res.ok && parsed.data?.success),
      message: parsed.data?.message,
      statusCode: res.status
    };
  } catch {
    return { success: false, message: isId ? 'Gagal mengubah kode sandi admin.' : 'Failed to update admin passcode.' };
  }
}

export async function logoutAdminSession(): Promise<void> {
  try {
    await adminFetch('/api/admin/auth/logout', { method: 'POST' });
  } catch {}
  notifyAuthChange({ ...cachedStatus, authenticated: false });
}
