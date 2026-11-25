export const ADMIN_AUTH_CHANGED_EVENT = 'baserocky_admin_auth_changed';

export interface AdminAuthStatus {
  configured: boolean;
  authenticated: boolean;
  role?: string;
  viaEnv?: boolean;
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
    if (!res.ok) return cachedStatus;
    const data = await res.json();
    const next: AdminAuthStatus = {
      configured: Boolean(data?.configured),
      authenticated: Boolean(data?.authenticated),
      role: typeof data?.role === 'string' ? data.role : undefined,
      viaEnv: Boolean(data?.viaEnv)
    };
    notifyAuthChange(next);
    return next;
  } catch {
    return cachedStatus;
  }
}

export interface AdminLoginResult {
  success: boolean;
  message?: string;
  retryAfterSeconds?: number;
  statusCode?: number;
}

export async function loginAdminWithPasscode(pin: string): Promise<AdminLoginResult> {
  try {
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      credentials: 'include',
      headers: getAdminRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ pin })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      notifyAuthChange({
        configured: true,
        authenticated: true,
        role: data.role || 'master_developer'
      });
      return { success: true, message: data.message };
    }
    return {
      success: false,
      message: data?.message || 'Kunci sandi pengembang salah.',
      retryAfterSeconds: data?.retryAfterSeconds,
      statusCode: res.status
    };
  } catch {
    return {
      success: false,
      message: 'Gagal terhubung ke server autentikasi admin.'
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
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      notifyAuthChange({
        configured: true,
        authenticated: true,
        role: data.role || 'master_developer'
      });
      return { success: true, message: data.message };
    }
    return {
      success: false,
      message: data?.message || 'Gagal menyiapkan kode sandi admin.',
      statusCode: res.status
    };
  } catch {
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
    const data = await res.json().catch(() => ({}));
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
