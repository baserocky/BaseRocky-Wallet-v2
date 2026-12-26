import { ReferralIdrConfig } from '../types';
import { adminFetch, getConfiguredBackendUrl } from './adminAuthService';
import { isServerRpcProxyAvailable } from './networks';

export const PENDING_REF_CODE_STORAGE_KEY = 'baserocky_pending_ref_code';
export const REFERRAL_IDR_UPDATED_EVENT = 'baserocky_referral_idr_updated';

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

function getApiBase(): string | null {
  const configured = getConfiguredBackendUrl();
  if (configured) return configured.replace(/\/+$/, '');
  if (isServerRpcProxyAvailable()) return '';
  return null;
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

export async function fetchReferralIdrConfig(): Promise<ReferralIdrConfig> {
  const base = getApiBase();
  if (base === null) return DEFAULT_REFERRAL_IDR_CONFIG;
  try {
    const res = await fetch(`${base}/api/referral-idr/config`);
    if (!res.ok) return DEFAULT_REFERRAL_IDR_CONFIG;
    const data = await res.json();
    return normalizeReferralIdrConfig(data?.config);
  } catch {
    return DEFAULT_REFERRAL_IDR_CONFIG;
  }
}

export async function fetchReferralIdrSummary(address?: string, code?: string): Promise<ReferralIdrSummary | null> {
  const base = getApiBase();
  if (base === null || !address) return null;
  try {
    const qs = new URLSearchParams({ address });
    if (code) qs.set('code', code);
    const res = await fetch(`${base}/api/referral-idr/summary?${qs.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success || !data?.summary) return null;
    return {
      ...data.summary,
      config: normalizeReferralIdrConfig(data.summary.config)
    };
  } catch {
    return null;
  }
}

export async function registerReferralCodeOnServer(
  address: string,
  code: string
): Promise<{ success: boolean; code?: string; error?: string }> {
  const base = getApiBase();
  if (base === null || !address || !code) return { success: false, error: 'Offline' };
  try {
    const res = await fetch(`${base}/api/referral-idr/register-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, code })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Failed to register referral code' };
    }
    return { success: true, code: data.code };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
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
  const base = getApiBase();
  if (base === null) return { success: false, error: 'Server unavailable' };
  try {
    const res = await fetch(`${base}/api/referral-idr/claim-invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteeAddress, referrerCode })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return {
        success: false,
        alreadyBound: Boolean(data?.alreadyBound),
        error: data?.error || 'Failed to apply referral code'
      };
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(REFERRAL_IDR_UPDATED_EVENT));
    }
    return {
      success: true,
      commissionIdr: Number(data.commissionIdr || 0),
      referrerCode: data.referrerCode
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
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
  const base = getApiBase();
  if (base === null) return { success: false, error: 'Server unavailable' };
  try {
    const res = await fetch(`${base}/api/referral-idr/withdraw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address,
        amountIdr: Math.round(Number(amountIdr) || 0),
        extraAddressVariants
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Penarikan komisi IDR gagal' };
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(REFERRAL_IDR_UPDATED_EVENT));
    }
    return {
      success: true,
      record: data.record,
      summary: data.summary ? { ...data.summary, config: normalizeReferralIdrConfig(data.summary.config) } : undefined,
      newOffChainIdrBalance: typeof data.newOffChainIdrBalance === 'number' ? data.newOffChainIdrBalance : undefined,
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : undefined,
      status: data.status,
      message: data.message
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}

// =========================================================================
// ADMIN API HELPERS (Uses adminFetch with authenticated admin session)
// =========================================================================
export async function fetchAdminReferralIdrOverview(): Promise<AdminReferralIdrOverview | null> {
  const base = getApiBase();
  if (base === null) return null;
  try {
    const res = await adminFetch(`${base}/api/admin/referral-idr/overview`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    return {
      config: normalizeReferralIdrConfig(data.config),
      stats: data.stats,
      withdrawals: Array.isArray(data.withdrawals) ? data.withdrawals : [],
      recentCommissions: Array.isArray(data.recentCommissions) ? data.recentCommissions : [],
      topReferrers: Array.isArray(data.topReferrers) ? data.topReferrers : []
    };
  } catch {
    return null;
  }
}

export async function saveAdminReferralIdrConfig(
  config: Partial<ReferralIdrConfig>
): Promise<{ success: boolean; config?: ReferralIdrConfig; error?: string }> {
  const base = getApiBase();
  if (base === null) return { success: false, error: 'Server unavailable' };
  try {
    const res = await adminFetch(`${base}/api/admin/referral-idr/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Gagal menyimpan konfigurasi referral IDR' };
    }
    return { success: true, config: normalizeReferralIdrConfig(data.config) };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function actOnReferralIdrWithdrawal(
  recordId: string,
  action: 'approve' | 'reject',
  note?: string
): Promise<{ success: boolean; record?: ReferralIdrRecord; error?: string }> {
  const base = getApiBase();
  if (base === null) return { success: false, error: 'Server unavailable' };
  try {
    const res = await adminFetch(`${base}/api/admin/referral-idr/withdrawals/${encodeURIComponent(recordId)}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Gagal memproses permintaan tarik komisi' };
    }
    return { success: true, record: data.record };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}
