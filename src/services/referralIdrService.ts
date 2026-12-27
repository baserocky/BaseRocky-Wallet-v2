import { ReferralIdrConfig } from '../types';
import { adminFetch, getConfiguredBackendUrl } from './adminAuthService';
import { isServerRpcProxyAvailable } from './networks';

export const PENDING_REF_CODE_STORAGE_KEY = 'baserocky_pending_ref_code';
export const REFERRAL_IDR_UPDATED_EVENT = 'baserocky_referral_idr_updated';
export const REFERRAL_IDR_CONFIG_STORAGE_KEY = 'baserocky_referral_idr_config_v1';

export const DEFAULT_REFERRAL_IDR_CONFIG: ReferralIdrConfig = {
  enabled: true,
  commissionPerInviteIdr: 10000,
  minWithdrawIdr: 50000,
  minInvitesToWithdraw: 1,
  minDepositRequiredIdr: 0,
  requireAdminApproval: false,
  termsNote: 'Undang teman menggunakan tautan referral Anda. Komisi IDR dapat ditarik ke Saldo Rupiah (IDR) dompet setelah syarat terpenuhi.',
  updatedAt: 0
};

export interface ReferralIdrRecord {
  id: string;
  type: 'commission' | 'withdraw';
  ownerAddress: string;
  fromAddress?: string;
  referralCode: string;
  amountIdr: number;
  status: 'credited' | 'completed' | 'pending' | 'rejected';
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReferralIdrSummary {
  address: string;
  referralCode: string;
  boundReferrerCode?: string;
  invitedCount: number;
  totalEarnedIdr: number;
  totalWithdrawnIdr: number;
  pendingWithdrawIdr: number;
  availableIdr: number;
  userDepositTotalIdr: number;
  canWithdraw: boolean;
  unmetReasons: string[];
  history: ReferralIdrRecord[];
  config: ReferralIdrConfig;
}

export interface AdminReferralIdrOverview {
  config: ReferralIdrConfig;
  stats: {
    totalReferrers: number;
    totalInvites: number;
    totalCommissionIssuedIdr: number;
    totalWithdrawnIdr: number;
    pendingWithdrawCount: number;
    pendingWithdrawTotalIdr: number;
  };
  withdrawals: ReferralIdrRecord[];
  recentCommissions: ReferralIdrRecord[];
  topReferrers: Array<{
    address: string;
    code: string;
    invitedCount: number;
    totalEarnedIdr: number;
    totalWithdrawnIdr: number;
    pendingWithdrawIdr: number;
  }>;
}

/**
 * Returns ordered candidate API origins so a stale saved custom backend URL
 * (which returns 404 "Endpoint API tidak ditemukan") cleanly falls back to
 * same-origin when the current host runs the Express API.
 */
function getCandidateApiBases(): string[] {
  const bases: string[] = [];
  const configured = getConfiguredBackendUrl();
  if (configured) {
    bases.push(configured.replace(/\/+$/, ''));
  }
  if (isServerRpcProxyAvailable()) {
    if (!bases.includes('')) bases.push('');
  }
  return bases;
}

function describeOrigin(base: string): string {
  if (base) return base;
  if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  return 'server';
}

function isMissingEndpointResponse(status: number, data: any): boolean {
  if (status !== 404) return false;
  const errText = String(data?.error || data?.message || '').toLowerCase();
  return errText.includes('endpoint api tidak ditemukan') || errText.includes('cannot post') || errText.includes('cannot get');
}

async function requestReferralApi(
  path: string,
  init: RequestInit = {},
  useAdmin = false
): Promise<{
  ok: boolean;
  status: number;
  data: any;
  usedBase: string;
  missingEverywhere: boolean;
  offline: boolean;
  htmlFallback: boolean;
}> {
  const bases = getCandidateApiBases();
  if (bases.length === 0) {
    return { ok: false, status: 0, data: null, usedBase: '', missingEverywhere: false, offline: true, htmlFallback: false };
  }

  let lastResult = {
    ok: false,
    status: 0,
    data: null as any,
    usedBase: bases[0],
    missingEverywhere: false,
    offline: false,
    htmlFallback: false
  };

  for (let i = 0; i < bases.length; i++) {
    const base = bases[i];
    const resolvedBase =
      !base && useAdmin && typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : base;
    const url = `${resolvedBase}${path}`;
    const hasNext = i < bases.length - 1;
    try {
      const fetcher = useAdmin ? adminFetch : fetch;
      const res = await fetcher(url, init);
      const contentType = String(res.headers?.get?.('content-type') || '').toLowerCase();
      const text = await res.text().catch(() => '');
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = null;
      }
      const looksLikeHtml =
        data === null && (contentType.includes('text/html') || /^\s*<!doctype|^\s*<html/i.test(text));

      // If non-JSON (e.g., HTML SPA fallback), cross-origin 403, or explicit missing route 404, try next origin
      if ((data === null || (hasNext && res.status === 403)) && hasNext) {
        lastResult = {
          ok: false,
          status: res.status,
          data: {},
          usedBase: base,
          missingEverywhere: false,
          offline: false,
          htmlFallback: looksLikeHtml || data === null
        };
        continue;
      }
      if (isMissingEndpointResponse(res.status, data)) {
        lastResult = {
          ok: false,
          status: res.status,
          data,
          usedBase: base,
          missingEverywhere: true,
          offline: false,
          htmlFallback: false
        };
        if (hasNext) continue;
        return lastResult;
      }

      if (data === null) {
        return {
          ok: false,
          status: res.status,
          data: {},
          usedBase: base,
          missingEverywhere: false,
          offline: false,
          htmlFallback: true
        };
      }

      return {
        ok: res.ok,
        status: res.status,
        data,
        usedBase: base,
        missingEverywhere: false,
        offline: false,
        htmlFallback: false
      };
    } catch (err: any) {
      lastResult = {
        ok: false,
        status: 0,
        data: { error: err?.message || 'Network error' },
        usedBase: base,
        missingEverywhere: false,
        offline: false,
        htmlFallback: false
      };
      if (hasNext) continue;
    }
  }

  return lastResult;
}

function formatHtmlFallbackError(usedBase?: string): string {
  const origin = describeOrigin(usedBase || '');
  return `Server di ${origin} mengembalikan halaman HTML, bukan API Referral JSON. Pastikan aplikasi terhubung ke server Node.js terbaru (bukan hosting statis) atau perbarui URL Backend di Pengaturan.`;
}

function extractReferralApiError(
  res: { status: number; data: any; usedBase?: string; htmlFallback?: boolean },
  fallback: string
): string {
  if (res?.htmlFallback) return formatHtmlFallbackError(res.usedBase);
  const serverMsg = String(res?.data?.error || res?.data?.message || '').trim();
  if (serverMsg) return serverMsg;
  if (res?.status > 0 && res.status !== 200) return `${fallback} (HTTP ${res.status})`;
  if (res?.status === 200) return formatHtmlFallbackError(res.usedBase);
  return fallback;
}

function formatMissingEndpointError(usedBase: string): string {
  const origin = describeOrigin(usedBase);
  const configured = getConfiguredBackendUrl();
  if (configured && usedBase === configured.replace(/\/+$/, '')) {
    return `Server backend (${origin}) belum memiliki endpoint Referral IDR. Perbarui server backend di hosting tersebut atau reset URL Backend di Pengaturan.`;
  }
  return `Endpoint Referral IDR belum aktif di ${origin}. Pastikan menggunakan server Node.js terbaru.`;
}

export function formatIdrShort(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function normalizeReferralIdrConfig(raw?: Partial<ReferralIdrConfig> | null): ReferralIdrConfig {
  const cfg = raw || {};
  const clamp = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };
  return {
    enabled: cfg.enabled !== false,
    commissionPerInviteIdr: clamp(cfg.commissionPerInviteIdr, 0, 50_000_000, DEFAULT_REFERRAL_IDR_CONFIG.commissionPerInviteIdr),
    minWithdrawIdr: clamp(cfg.minWithdrawIdr, 1000, 100_000_000, DEFAULT_REFERRAL_IDR_CONFIG.minWithdrawIdr),
    minInvitesToWithdraw: clamp(cfg.minInvitesToWithdraw, 0, 1000, DEFAULT_REFERRAL_IDR_CONFIG.minInvitesToWithdraw),
    minDepositRequiredIdr: clamp(cfg.minDepositRequiredIdr, 0, 500_000_000, DEFAULT_REFERRAL_IDR_CONFIG.minDepositRequiredIdr),
    requireAdminApproval: Boolean(cfg.requireAdminApproval),
    termsNote:
      typeof cfg.termsNote === 'string' && cfg.termsNote.trim()
        ? cfg.termsNote.trim().slice(0, 300)
        : DEFAULT_REFERRAL_IDR_CONFIG.termsNote,
    updatedAt: Number(cfg.updatedAt || 0)
  };
}

export function capturePendingRefCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('ref') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (ref && ref.length >= 3 && ref.length <= 16) {
      localStorage.setItem(PENDING_REF_CODE_STORAGE_KEY, ref);
      return ref;
    }
    return localStorage.getItem(PENDING_REF_CODE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearPendingRefCode(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_REF_CODE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function readCachedReferralIdrConfig(): ReferralIdrConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(REFERRAL_IDR_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return normalizeReferralIdrConfig(parsed);
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveCachedReferralIdrConfig(config: Partial<ReferralIdrConfig>): ReferralIdrConfig {
  const normalized = normalizeReferralIdrConfig(config);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(REFERRAL_IDR_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent(REFERRAL_IDR_UPDATED_EVENT, { detail: normalized }));
    } catch {
      // ignore
    }
  }
  return normalized;
}

export async function fetchReferralIdrConfig(): Promise<ReferralIdrConfig> {
  const res = await requestReferralApi('/api/referral-idr/config');
  if (res.ok && res.data?.config) {
    return saveCachedReferralIdrConfig(res.data.config);
  }
  const cached = readCachedReferralIdrConfig();
  if (cached) return cached;
  return DEFAULT_REFERRAL_IDR_CONFIG;
}

export async function fetchReferralIdrSummary(address?: string, code?: string): Promise<ReferralIdrSummary | null> {
  if (!address) return null;
  const qs = new URLSearchParams({ address });
  if (code) qs.set('code', code);
  const res = await requestReferralApi(`/api/referral-idr/summary?${qs.toString()}`);
  if (!res.ok || !res.data?.success || !res.data?.summary) return null;
  const normCfg = normalizeReferralIdrConfig(res.data.summary.config);
  const cached = readCachedReferralIdrConfig();
  const resolvedCfg = cached && (cached.updatedAt || 0) > (normCfg.updatedAt || 0) ? cached : saveCachedReferralIdrConfig(normCfg);
  return {
    ...res.data.summary,
    config: resolvedCfg
  };
}

export async function registerReferralCodeOnServer(
  address: string,
  code: string
): Promise<{ success: boolean; code?: string; htmlFallback?: boolean; error?: string }> {
  if (!address || !code) return { success: false, error: 'Offline' };
  const res = await requestReferralApi('/api/referral-idr/register-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, code })
  });
  if (res.offline) return { success: false, error: 'Server tidak terjangkau (offline)' };
  if (res.missingEverywhere) {
    return { success: false, error: formatMissingEndpointError(res.usedBase) };
  }
  if (!res.ok || !res.data?.success) {
    return {
      success: false,
      htmlFallback: res.htmlFallback,
      error: extractReferralApiError(res, 'Failed to register referral code')
    };
  }
  return { success: true, code: res.data.code };
}

export async function claimReferralInviteOnServer(
  inviteeAddress: string,
  referrerCode: string
): Promise<{
  success: boolean;
  commissionIdr?: number;
  referrerCode?: string;
  alreadyBound?: boolean;
  error?: string;
}> {
  const res = await requestReferralApi('/api/referral-idr/claim-invite', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inviteeAddress, referrerCode })
  });
  if (res.offline) return { success: false, error: 'Server tidak terjangkau' };
  if (res.missingEverywhere) {
    return { success: false, error: formatMissingEndpointError(res.usedBase) };
  }
  if (!res.ok || !res.data?.success) {
    return {
      success: false,
      alreadyBound: Boolean(res.data?.alreadyBound),
      error: extractReferralApiError(res, 'Failed to apply referral code')
    };
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REFERRAL_IDR_UPDATED_EVENT));
  }
  return {
    success: true,
    commissionIdr: Number(res.data.commissionIdr || 0),
    referrerCode: res.data.referrerCode
  };
}

export async function requestReferralIdrWithdraw(
  address: string,
  amountIdr: number,
  extraAddressVariants?: string[]
): Promise<{
  success: boolean;
  record?: ReferralIdrRecord;
  summary?: ReferralIdrSummary;
  newOffChainIdrBalance?: number;
  updatedAt?: number;
  status?: 'completed' | 'pending';
  message?: string;
  error?: string;
}> {
  const res = await requestReferralApi('/api/referral-idr/withdraw', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      address,
      amountIdr: Math.round(Number(amountIdr) || 0),
      extraAddressVariants
    })
  });
  if (res.offline) return { success: false, error: 'Server tidak terjangkau' };
  if (res.missingEverywhere) {
    return { success: false, error: formatMissingEndpointError(res.usedBase) };
  }
  if (!res.ok || !res.data?.success) {
    return { success: false, error: extractReferralApiError(res, 'Penarikan komisi IDR gagal') };
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REFERRAL_IDR_UPDATED_EVENT));
  }
  return {
    success: true,
    record: res.data.record,
    summary: res.data.summary ? { ...res.data.summary, config: normalizeReferralIdrConfig(res.data.summary.config) } : undefined,
    newOffChainIdrBalance: typeof res.data.newOffChainIdrBalance === 'number' ? res.data.newOffChainIdrBalance : undefined,
    updatedAt: typeof res.data.updatedAt === 'number' ? res.data.updatedAt : undefined,
    status: res.data.status,
    message: res.data.message
  };
}

// =========================================================================
// ADMIN API HELPERS (Uses adminFetch with authenticated admin session)
// =========================================================================
export async function fetchAdminReferralIdrOverview(): Promise<AdminReferralIdrOverview | null> {
  const res = await requestReferralApi('/api/admin/referral-idr/overview', {}, true);
  if (!res.ok || !res.data?.success) return null;
  return {
    config: normalizeReferralIdrConfig(res.data.config),
    stats: res.data.stats,
    withdrawals: Array.isArray(res.data.withdrawals) ? res.data.withdrawals : [],
    recentCommissions: Array.isArray(res.data.recentCommissions) ? res.data.recentCommissions : [],
    topReferrers: Array.isArray(res.data.topReferrers) ? res.data.topReferrers : []
  };
}

export async function saveAdminReferralIdrConfig(
  config: Partial<ReferralIdrConfig>
): Promise<{ success: boolean; config?: ReferralIdrConfig; htmlFallback?: boolean; missingEverywhere?: boolean; error?: string }> {
  const res = await requestReferralApi(
    '/api/admin/referral-idr/config',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config })
    },
    true
  );
  if (res.offline) return { success: false, error: 'Server tidak terjangkau' };
  if (res.missingEverywhere) {
    return { success: false, missingEverywhere: true, error: formatMissingEndpointError(res.usedBase) };
  }
  if (!res.ok || !res.data?.success) {
    return {
      success: false,
      htmlFallback: res.htmlFallback,
      error: extractReferralApiError(res, 'Gagal menyimpan konfigurasi referral IDR')
    };
  }
  return { success: true, config: saveCachedReferralIdrConfig(res.data.config) };
}

export async function actOnReferralIdrWithdrawal(
  recordId: string,
  action: 'approve' | 'reject',
  note?: string
): Promise<{ success: boolean; record?: ReferralIdrRecord; htmlFallback?: boolean; error?: string }> {
  const res = await requestReferralApi(
    `/api/admin/referral-idr/withdrawals/${encodeURIComponent(recordId)}/action`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note })
    },
    true
  );
  if (res.offline) return { success: false, error: 'Server tidak terjangkau' };
  if (res.missingEverywhere) return { success: false, error: formatMissingEndpointError(res.usedBase) };
  if (!res.ok || !res.data?.success) {
    return {
      success: false,
      htmlFallback: res.htmlFallback,
      error: extractReferralApiError(res, 'Gagal memproses permintaan tarik komisi')
    };
  }
  return { success: true, record: res.data.record };
}
