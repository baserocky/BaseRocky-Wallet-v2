export const ADMIN_AUTH_CHANGED_EVENT = 'baserocky_admin_auth_changed';

export interface AdminAuthStatus {
  configured: boolean;
  authenticated: boolean;
  role?: string;
  viaEnv?: boolean;
  serverReachable?: boolean;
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
  const isCapacitorNative = Boolean((window as any).Capacitor?.isNativePlatform?.());
  if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') {
    return true;
  }
  return isCapacitorNative && (host === 'localhost' || host === '127.0.0.1');
}

async function parseApiJson(res: Response): Promise<{ okJson: boolean; data: any }> {
  try {
    const text = await res.text();
    if (!text) return { okJson: false, data: null };
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      return { okJson: true, data: parsed };
    }
    return { okJson: false, data: null };
  } catch {
    return { okJson: false, data: null };
  }
}

function buildNonJsonErrorMessage(status: number): string {
  if (isNativeLocalhostOrigin()) {
    return `Koneksi backend tidak tersedia di mode offline/APK lokal (${window.location.origin}). Buka dari URL web server aplikasi (Node.js) untuk login admin.`;
  }
  return `Endpoint autentikasi server tidak mengembalikan JSON (HTTP ${status}). Pastikan Anda mengakses URL aplikasi aktif (bukan file statis) atau muat ulang halaman jika server baru saja restart.`;
}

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
  try {
    const res = await fetch(`/api/admin/auth/status?_t=${Date.now()}`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: getAdminRequestHeaders()
    });
    const { okJson, data } = await parseApiJson(res);
    if (!res.ok || !okJson || typeof data?.configured !== 'boolean') {
      const unreachable: AdminAuthStatus = {
        ...cachedStatus,
        authenticated: false,
        serverReachable: false
      };
      notifyAuthChange(unreachable);
      return unreachable;
    }
    const next: AdminAuthStatus = {
      configured: Boolean(data.configured),
      authenticated: Boolean(data.authenticated),
      role: typeof data.role === 'string' ? data.role : undefined,
      viaEnv: Boolean(data.viaEnv),
      serverReachable: true
    };
    notifyAuthChange(next);
    return next;
  } catch {
    const unreachable: AdminAuthStatus = {
      ...cachedStatus,
      authenticated: false,
      serverReachable: false
    };
    notifyAuthChange(unreachable);
    return unreachable;
  }
}

export interface AdminLoginResult {
  success: boolean;
  message?: string;
  retryAfterSeconds?: number;
  statusCode?: number;
  needsSetup?: boolean;
}

export async function loginAdminWithPasscode(pin: string): Promise<AdminLoginResult> {
  try {
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      credentials: 'include',
      headers: getAdminRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ pin })
    });
    const { okJson, data } = await parseApiJson(res);
    if (!okJson) {
      notifyAuthChange({ ...cachedStatus, authenticated: false, serverReachable: false });
      return {
        success: false,
        message: buildNonJsonErrorMessage(res.status),
        statusCode: res.status
      };
    }

    if (res.ok && data?.success) {
      notifyAuthChange({
        configured: true,
        authenticated: true,
        role: data.role || 'master_developer',
        viaEnv: cachedStatus.viaEnv,
        serverReachable: true
      });
      return { success: true, message: data.message };
    }

    if (res.status === 409 && data?.needsSetup) {
      notifyAuthChange({
        configured: false,
        authenticated: false,
        viaEnv: false,
        serverReachable: true
      });
    }

    return {
      success: false,
      message: data?.message || `Kunci sandi pengembang ditolak server (HTTP ${res.status}).`,
      retryAfterSeconds: data?.retryAfterSeconds,
      statusCode: res.status,
      needsSetup: Boolean(data?.needsSetup)
    };
  } catch {
    notifyAuthChange({ ...cachedStatus, authenticated: false, serverReachable: false });
    return {
      success: false,
      message: isNativeLocalhostOrigin()
        ? `Koneksi backend tidak tersedia di mode offline/APK lokal (${window.location.origin}). Buka dari URL web server aplikasi (Node.js).`
        : 'Gagal terhubung ke server autentikasi admin.'
    };
  }
}

export async function setupAdminPasscode(pin: string): Promise<AdminLoginResult> {
  try {
    const res = await fetch('/api/admin/auth/setup', {
      method: 'POST',
      credentials: 'include',
      headers: getAdminRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ pin })
    });
    const { okJson, data } = await parseApiJson(res);
    if (!okJson) {
      notifyAuthChange({ ...cachedStatus, authenticated: false, serverReachable: false });
      return {
        success: false,
        message: buildNonJsonErrorMessage(res.status),
        statusCode: res.status
      };
    }
    if (res.ok && data?.success) {
      notifyAuthChange({
        configured: true,
        authenticated: true,
        role: data.role || 'master_developer',
        viaEnv: cachedStatus.viaEnv,
        serverReachable: true
      });
      return { success: true, message: data.message };
    }
    return {
      success: false,
      message: data?.message || 'Gagal menyiapkan kode sandi admin.',
      statusCode: res.status
    };
  } catch {
    notifyAuthChange({ ...cachedStatus, authenticated: false, serverReachable: false });
    return {
      success: false,
      message: 'Gagal terhubung ke server.'
    };
  }
}

export async function changeAdminPasscode(currentPin: string, newPin: string): Promise<AdminLoginResult> {
  try {
    const res = await adminFetch('/api/admin/auth/change-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPin, newPin })
    });
    const { okJson, data } = await parseApiJson(res);
    if (!okJson) {
      return {
        success: false,
        message: buildNonJsonErrorMessage(res.status),
        statusCode: res.status
      };
    }
    return {
      success: Boolean(res.ok && data?.success),
      message: data?.message,
      statusCode: res.status
    };
  } catch {
    return { success: false, message: 'Gagal mengubah kode sandi admin.' };
  }
}

export async function logoutAdminSession(): Promise<void> {
  try {
    await adminFetch('/api/admin/auth/logout', { method: 'POST' });
  } catch {}
  notifyAuthChange({ ...cachedStatus, authenticated: false });
}
