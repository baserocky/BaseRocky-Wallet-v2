import { getStoredAppLanguage } from './i18n';

export const ADMIN_AUTH_CHANGED_EVENT = 'baserocky_admin_auth_changed';
export const BACKEND_URL_CHANGED_EVENT = 'baserocky_backend_url_changed';
const BACKEND_URL_STORAGE_KEY = 'baserocky_backend_api_url_v1';

// Server-issued Bearer session token kept strictly in JS memory (never localStorage/sessionStorage)
let inMemoryAdminToken: string | null = null;

export type NonJsonKind = 'spa_index' | 'warmup' | 'google_auth' | 'empty' | 'other';

export interface AdminAuthStatus {
  configured: boolean;
  authenticated: boolean;
  role?: string;
  viaEnv?: boolean;
  serverReachable?: boolean;
  diagnosticHint?: string;
  nonJsonKind?: NonJsonKind;
  activeBackendOrigin?: string;
  isCustomBackend?: boolean;
}

const DISALLOWED_NON_BACKEND_HOSTS = new Set([
  'google.com',
  'www.google.com',
  'accounts.google.com',
  'youtube.com',
  'www.youtube.com',
  'bing.com',
  'www.bing.com',
  'yahoo.com',
  'facebook.com',
  'www.facebook.com'
]);

export function normalizeBackendBaseUrl(raw: string, depth = 0): string {
  if (depth > 3) return '';
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate)) {
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(candidate);
    candidate = `${isLocal ? 'http' : 'https'}://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password) return '';
    const host = parsed.hostname.toLowerCase();
    // Unwrap Google redirect links (e.g. https://www.google.com/url?sa=E&q=https://ais-pre-...run.app)
    if ((host === 'google.com' || host === 'www.google.com') && parsed.pathname === '/url') {
      const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (target) {
        return normalizeBackendBaseUrl(target, depth + 1);
      }
      return '';
    }
    if (DISALLOWED_NON_BACKEND_HOSTS.has(host)) return '';
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

function getBuildDefaultBackendUrl(): string {
  try {
    const raw = String((import.meta as any).env?.VITE_API_BASE_URL || '').trim();
    return raw ? normalizeBackendBaseUrl(raw) : '';
  } catch {
    return '';
  }
}

function syncBackendUrlFromQueryOnce(): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search || '');
    const paramUrl = params.get('apiUrl') || params.get('backendUrl');
    if (paramUrl) {
      const normalized = normalizeBackendBaseUrl(paramUrl);
      if (normalized) {
        localStorage.setItem(BACKEND_URL_STORAGE_KEY, normalized);
      }
    }
  } catch {}
}

if (typeof window !== 'undefined') {
  syncBackendUrlFromQueryOnce();
}

export function getConfiguredBackendUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const rawSaved = localStorage.getItem(BACKEND_URL_STORAGE_KEY) || '';
      if (rawSaved) {
        const saved = normalizeBackendBaseUrl(rawSaved);
        if (!saved) {
          // Purge any invalid/disallowed URL previously saved
          localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
        } else {
          // Avoid redundant cross-origin prefix when already visiting that same origin
          if (window.location?.origin && saved.toLowerCase() === window.location.origin.toLowerCase()) {
            return '';
          }
          return saved;
        }
      }
    } catch {}
  }
  const buildDefault = getBuildDefaultBackendUrl();
  if (buildDefault && typeof window !== 'undefined' && window.location?.origin) {
    if (buildDefault.toLowerCase() === window.location.origin.toLowerCase()) {
      return '';
    }
  }
  return buildDefault;
}

export function getActiveBackendOriginLabel(): string {
  const configured = getConfiguredBackendUrl();
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

export function resolveApiUrl(pathOrUrl: string): string {
  const s = String(pathOrUrl || '').trim();
  if (!s) return s;
  if (/^https?:\/\//i.test(s)) return s;
  const base = getConfiguredBackendUrl();
  if (!base) return s;
  if (s.startsWith('/')) return `${base}${s}`;
  return `${base}/${s}`;
}

// Chromium/WebView hard-rejects fetch(..., { keepalive: true }) whenever body > 64 KiB
// or concurrent keepalive buffers saturate. Guard all interactive API requests against this.
function sanitizeFetchInit(init: RequestInit = {}): RequestInit {
  if (!init.keepalive) return init;
  const body = init.body;
  if (typeof body !== 'string' || body.length > 24_000) {
    const { keepalive: _drop, ...rest } = init;
    return rest;
  }
  return init;
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const safeInit = sanitizeFetchInit(init);
  const resolvedInput = typeof input === 'string' ? resolveApiUrl(input) : input;
  const headers = new Headers(safeInit.headers);
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'BaseRocky');
  }
  return fetch(resolvedInput, {
    ...safeInit,
    credentials: safeInit.credentials || 'include',
    headers
  });
}

let cachedStatus: AdminAuthStatus = {
  configured: true,
  authenticated: false
};

function notifyAuthChange(next: AdminAuthStatus) {
  cachedStatus = {
    ...next,
    activeBackendOrigin: getActiveBackendOriginLabel(),
    isCustomBackend: Boolean(getConfiguredBackendUrl())
  };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ADMIN_AUTH_CHANGED_EVENT, { detail: cachedStatus }));
  }
}

export function setConfiguredBackendUrl(rawUrl: string): { ok: boolean; normalized: string } {
  const normalized = normalizeBackendBaseUrl(rawUrl);
  if (!normalized) {
    return { ok: false, normalized: '' };
  }
  inMemoryAdminToken = null;
  if (typeof window !== 'undefined') {
    try {
      if (window.location?.origin && normalized.toLowerCase() === window.location.origin.toLowerCase()) {
        localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
      } else {
        localStorage.setItem(BACKEND_URL_STORAGE_KEY, normalized);
      }
      window.dispatchEvent(new CustomEvent(BACKEND_URL_CHANGED_EVENT, { detail: { url: normalized } }));
    } catch {}
  }
  notifyAuthChange({
    configured: true,
    authenticated: false,
    serverReachable: undefined,
    diagnosticHint: undefined,
    nonJsonKind: undefined
  });
  return { ok: true, normalized };
}

export function clearConfiguredBackendUrl(): void {
  inMemoryAdminToken = null;
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent(BACKEND_URL_CHANGED_EVENT, { detail: { url: '' } }));
    } catch {}
  }
  notifyAuthChange({
    configured: true,
    authenticated: false,
    serverReachable: undefined,
    diagnosticHint: undefined,
    nonJsonKind: undefined
  });
}

export async function connectBackendServerUrl(rawUrl: string): Promise<{
  ok: boolean;
  normalized: string;
  status?: AdminAuthStatus;
  errorKind?: NonJsonKind | 'invalid_url' | 'network';
  diagnosticHint?: string;
}> {
  const normalized = normalizeBackendBaseUrl(rawUrl);
  if (!normalized) {
    return {
      ok: false,
      normalized: '',
      errorKind: 'invalid_url',
      diagnosticHint: 'URL tidak valid. Salin URL langsung (misal https://ais-pre-....run.app), bukan link redirect google.com.'
    };
  }
  try {
    const probe = async () => {
      const res = await fetch(`${normalized}/api/admin/auth/status?_t=${Date.now()}`, {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'X-Requested-With': 'BaseRocky' }
      });
      const parsed = await parseApiJsonWithText(res, normalized);
      return { res, parsed };
    };

    let { res, parsed } = await probe();
    if ((!parsed.okJson || !res.ok) && parsed.kind === 'warmup') {
      await new Promise((r) => setTimeout(r, 1500));
      ({ res, parsed } = await probe());
    }

    if (parsed.okJson && res.ok && typeof parsed.data?.configured === 'boolean') {
      setConfiguredBackendUrl(normalized);
      const next: AdminAuthStatus = {
        configured: Boolean(parsed.data.configured),
        authenticated: Boolean(parsed.data.authenticated),
        role: typeof parsed.data.role === 'string' ? parsed.data.role : undefined,
        viaEnv: Boolean(parsed.data.viaEnv),
        serverReachable: true,
        diagnosticHint: undefined,
        nonJsonKind: undefined
      };
      notifyAuthChange(next);
      return { ok: true, normalized, status: next };
    }
    return {
      ok: false,
      normalized,
      errorKind: parsed.kind || 'other',
      diagnosticHint: parsed.diagnostic || `HTTP ${res.status} @ ${normalized}`
    };
  } catch {
    let isAiStudioPreviewProxy = false;
    try {
      const host = new URL(normalized).hostname.toLowerCase();
      isAiStudioPreviewProxy = host.startsWith('ais-pre-') || host.startsWith('ais-dev-');
    } catch {}
    return {
      ok: false,
      normalized,
      errorKind: isAiStudioPreviewProxy ? 'google_auth' : 'network',
      diagnosticHint: isAiStudioPreviewProxy
        ? 'URL ais-pre/ais-dev diblokir proxy cookie Google AI Studio jika diakses dari APK. Gunakan URL hasil Deploy Cloud Run (tanpa ais-pre-) atau buka langsung URL tersebut di browser HP.'
        : `CORS / Network unreachable @ ${normalized}`
    };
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

interface ParsedApiResult {
  okJson: boolean;
  data: any;
  kind?: NonJsonKind;
  contentType: string;
  diagnostic: string;
}

function classifyNonJsonBody(res: Response, text: string, targetOrigin: string): { kind: NonJsonKind; diagnostic: string } {
  const ct = String(res.headers.get('content-type') || 'unknown').split(';')[0].trim();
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
  const diagnostic = `HTTP ${res.status} • ${ct} • ${kind}${titleHint} @ ${targetOrigin}`;
  return { kind, diagnostic };
}

async function parseApiJsonWithText(res: Response, targetOrigin: string): Promise<ParsedApiResult> {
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
      diagnostic: `HTTP ${res.status} • unreadable body @ ${targetOrigin}`
    };
  }
  if (!text) {
    return {
      okJson: false,
      data: null,
      kind: 'empty',
      contentType: ct,
      diagnostic: `HTTP ${res.status} • ${ct} • empty @ ${targetOrigin}`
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
  const cls = classifyNonJsonBody(res, text, targetOrigin);
  return { okJson: false, data: null, kind: cls.kind, contentType: ct, diagnostic: cls.diagnostic };
}

function buildNonJsonErrorMessage(parsed: ParsedApiResult, status: number, targetOrigin: string): string {
  const isId = getStoredAppLanguage() === 'id';

  if (parsed.kind === 'spa_index' || (!getConfiguredBackendUrl() && isNativeLocalhostOrigin())) {
    return isId
      ? `Host ini (${targetOrigin}) hanya menyajikan file statis/SPA tanpa backend Node.js (/api/admin/auth mengembalikan index.html). Hubungkan URL server backend Node.js di bawah atau buka langsung URL server aktif. [${parsed.diagnostic}]`
      : `This host (${targetOrigin}) only serves static SPA files without the Node.js backend (/api/admin/auth returned index.html). Connect your active Node.js backend server URL below or open the server URL directly. [${parsed.diagnostic}]`;
  }

  if (parsed.kind === 'warmup') {
    return isId
      ? `Server backend (${targetOrigin}) sedang memulai ulang (warmup). Tunggu 3–5 detik lalu coba lagi. [${parsed.diagnostic}]`
      : `Backend server (${targetOrigin}) is warming up / restarting. Wait 3–5 seconds and try again. [${parsed.diagnostic}]`;
  }

  if (parsed.kind === 'google_auth') {
    return isId
      ? `Server target (${targetOrigin}) dilindungi login/proxy Google Workspace. Buka URL server tersebut langsung di tab browser untuk masuk Admin, atau gunakan server Node.js publik. [${parsed.diagnostic}]`
      : `Target server (${targetOrigin}) is gated behind Google Workspace proxy auth. Open that server URL directly in your browser tab to sign in, or point to a public Node.js backend. [${parsed.diagnostic}]`;
  }

  return isId
    ? `Endpoint autentikasi server tidak mengembalikan JSON (HTTP ${status}). Pastikan URL server Node.js benar dan aktif. [${parsed.diagnostic}]`
    : `Server auth endpoint did not return JSON (HTTP ${status}). Verify your Node.js server URL is correct and running. [${parsed.diagnostic}]`;
}

const delayMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function isAdminSessionActiveSync(): boolean {
  return Boolean(cachedStatus.authenticated);
}

export function getCachedAdminAuthStatus(): AdminAuthStatus {
  return {
    ...cachedStatus,
    activeBackendOrigin: getActiveBackendOriginLabel(),
    isCustomBackend: Boolean(getConfiguredBackendUrl())
  };
}

export function getAdminRequestHeaders(extraHeaders?: HeadersInit): Headers {
  const headers = new Headers(extraHeaders);
  headers.set('X-Requested-With', 'BaseRocky');
  if (inMemoryAdminToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAdminToken}`);
  }
  return headers;
}

export async function adminFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const safeInit = sanitizeFetchInit(init);
  const resolvedInput = typeof input === 'string' ? resolveApiUrl(input) : input;
  const headers = getAdminRequestHeaders(safeInit.headers);
  const res = await fetch(resolvedInput, {
    ...safeInit,
    credentials: 'include',
    headers
  });
  if (res.status === 401 && (cachedStatus.authenticated || inMemoryAdminToken)) {
    inMemoryAdminToken = null;
    notifyAuthChange({ ...cachedStatus, authenticated: false });
  }
  return res;
}

export async function parseValidApiJson(res: Response | null | undefined): Promise<any | null> {
  if (!res || !res.ok) return null;
  const ct = String(res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) return null;
  let text = '';
  try {
    text = await res.clone().text();
  } catch {
    return null;
  }
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith('<')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

async function trySameOriginRecoveryIfCustomFailed(): Promise<AdminAuthStatus | null> {
  if (!getConfiguredBackendUrl()) return null;
  const currentOrigin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  try {
    const res = await fetch(`/api/admin/auth/status?_t=${Date.now()}`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'X-Requested-With': 'BaseRocky' }
    });
    const parsed = await parseApiJsonWithText(res, currentOrigin);
    if (parsed.okJson && res.ok && typeof parsed.data?.configured === 'boolean') {
      clearConfiguredBackendUrl();
      const recovered: AdminAuthStatus = {
        configured: Boolean(parsed.data.configured),
        authenticated: Boolean(parsed.data.authenticated),
        role: typeof parsed.data.role === 'string' ? parsed.data.role : undefined,
        viaEnv: Boolean(parsed.data.viaEnv),
        serverReachable: true,
        diagnosticHint: undefined,
        nonJsonKind: undefined
      };
      notifyAuthChange(recovered);
      return recovered;
    }
  } catch {}
  return null;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  const targetOrigin = getActiveBackendOriginLabel();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/auth/status?_t=${Date.now()}`), {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: getAdminRequestHeaders()
      });
      const parsed = await parseApiJsonWithText(res, targetOrigin);
      if (parsed.okJson && res.ok && typeof parsed.data?.configured === 'boolean') {
        const next: AdminAuthStatus = {
          configured: Boolean(parsed.data.configured),
          authenticated: Boolean(parsed.data.authenticated),
          role: typeof parsed.data.role === 'string' ? parsed.data.role : undefined,
          viaEnv: Boolean(parsed.data.viaEnv),
          serverReachable: true,
          diagnosticHint: undefined,
          nonJsonKind: undefined
        };
        notifyAuthChange(next);
        return next;
      }

      if (attempt === 0 && (parsed.kind === 'warmup' || res.status === 502 || res.status === 503 || res.status === 504)) {
        await delayMs(1600);
        continue;
      }

      const recovered = await trySameOriginRecoveryIfCustomFailed();
      if (recovered) return recovered;

      const unreachable: AdminAuthStatus = {
        ...cachedStatus,
        authenticated: false,
        serverReachable: false,
        diagnosticHint: parsed.diagnostic || `HTTP ${res.status} @ ${targetOrigin}`,
        nonJsonKind: parsed.kind
      };
      notifyAuthChange(unreachable);
      return unreachable;
    } catch {
      if (attempt === 0) {
        await delayMs(1000);
        continue;
      }
      const recovered = await trySameOriginRecoveryIfCustomFailed();
      if (recovered) return recovered;

      const isCustom = Boolean(getConfiguredBackendUrl());
      const unreachable: AdminAuthStatus = {
        ...cachedStatus,
        authenticated: false,
        serverReachable: false,
        nonJsonKind: 'other',
        diagnosticHint: isCustom
          ? `CORS / Network unreachable @ ${targetOrigin}`
          : `Network error @ ${targetOrigin}`
      };
      notifyAuthChange(unreachable);
      return unreachable;
    }
  }
  return getCachedAdminAuthStatus();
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
  const targetOrigin = getActiveBackendOriginLabel();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(resolveApiUrl('/api/admin/auth'), {
        method: 'POST',
        credentials: 'include',
        headers: getAdminRequestHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ pin })
      });
      const parsed = await parseApiJsonWithText(res, targetOrigin);
      if (!parsed.okJson) {
        if (attempt === 0 && (parsed.kind === 'warmup' || res.status === 502 || res.status === 503 || res.status === 504)) {
          await delayMs(1600);
          continue;
        }
        notifyAuthChange({
          ...cachedStatus,
          authenticated: false,
          serverReachable: false,
          diagnosticHint: parsed.diagnostic,
          nonJsonKind: parsed.kind
        });
        return {
          success: false,
          message: buildNonJsonErrorMessage(parsed, res.status, targetOrigin),
          statusCode: res.status
        };
      }

      const data = parsed.data;
      if (res.ok && data?.success) {
        if (typeof data.token === 'string' && data.token.length >= 32) {
          inMemoryAdminToken = data.token;
        }
        notifyAuthChange({
          configured: true,
          authenticated: true,
          role: data.role || 'master_developer',
          viaEnv: cachedStatus.viaEnv,
          serverReachable: true,
          diagnosticHint: undefined,
          nonJsonKind: undefined
        });
        return { success: true, message: data.message };
      }

      if (res.status === 409 && data?.needsSetup) {
        notifyAuthChange({
          configured: false,
          authenticated: false,
          viaEnv: false,
          serverReachable: true,
          diagnosticHint: undefined,
          nonJsonKind: undefined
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
        await delayMs(1000);
        continue;
      }
      notifyAuthChange({
        ...cachedStatus,
        authenticated: false,
        serverReachable: false,
        diagnosticHint: `CORS / Network unreachable @ ${targetOrigin}`
      });
      return {
        success: false,
        message: !getConfiguredBackendUrl() && isNativeLocalhostOrigin()
          ? (isId
              ? `Koneksi backend tidak tersedia di mode offline/APK lokal (${window.location.origin}). Hubungkan URL server Node.js di atas atau buka dari URL server web.`
              : `Backend unavailable in offline/local APK mode (${window.location.origin}). Connect your Node.js server URL above or open from the web app URL.`)
          : (isId
              ? `Gagal terhubung ke server autentikasi (${targetOrigin}). Jika menggunakan URL preview AI Studio, buka langsung URL tersebut di tab browser.`
              : `Failed to reach auth server (${targetOrigin}). If using an AI Studio preview URL, open that URL directly in a browser tab.`)
      };
    }
  }
  return { success: false, message: isId ? 'Gagal menghubungi server.' : 'Failed to reach server.' };
}

export async function setupAdminPasscode(pin: string): Promise<AdminLoginResult> {
  const isId = getStoredAppLanguage() === 'id';
  const targetOrigin = getActiveBackendOriginLabel();
  try {
    const res = await fetch(resolveApiUrl('/api/admin/auth/setup'), {
      method: 'POST',
      credentials: 'include',
      headers: getAdminRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ pin })
    });
    const parsed = await parseApiJsonWithText(res, targetOrigin);
    if (!parsed.okJson) {
      notifyAuthChange({
        ...cachedStatus,
        authenticated: false,
        serverReachable: false,
        diagnosticHint: parsed.diagnostic,
        nonJsonKind: parsed.kind
      });
      return {
        success: false,
        message: buildNonJsonErrorMessage(parsed, res.status, targetOrigin),
        statusCode: res.status
      };
    }
    const data = parsed.data;
    if (res.ok && data?.success) {
      if (typeof data.token === 'string' && data.token.length >= 32) {
        inMemoryAdminToken = data.token;
      }
      notifyAuthChange({
        configured: true,
        authenticated: true,
        role: data.role || 'master_developer',
        viaEnv: cachedStatus.viaEnv,
        serverReachable: true,
        diagnosticHint: undefined,
        nonJsonKind: undefined
      });
      return { success: true, message: data.message };
    }
    return {
      success: false,
      message: data?.message || (isId ? 'Gagal menyiapkan kode sandi admin.' : 'Failed to setup admin passcode.'),
      statusCode: res.status
    };
  } catch {
    notifyAuthChange({
      ...cachedStatus,
      authenticated: false,
      serverReachable: false,
      diagnosticHint: `CORS / Network unreachable @ ${targetOrigin}`
    });
    return {
      success: false,
      message: isId ? `Gagal terhubung ke server (${targetOrigin}).` : `Failed to connect to server (${targetOrigin}).`
    };
  }
}

export async function changeAdminPasscode(currentPin: string, newPin: string): Promise<AdminLoginResult> {
  const isId = getStoredAppLanguage() === 'id';
  const targetOrigin = getActiveBackendOriginLabel();
  try {
    const res = await adminFetch('/api/admin/auth/change-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPin, newPin })
    });
    const parsed = await parseApiJsonWithText(res, targetOrigin);
    if (!parsed.okJson) {
      return {
        success: false,
        message: buildNonJsonErrorMessage(parsed, res.status, targetOrigin),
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
  inMemoryAdminToken = null;
  notifyAuthChange({ ...cachedStatus, authenticated: false });
}
