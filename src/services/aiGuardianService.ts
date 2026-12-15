import { ethers } from 'ethers';
import {
  AiGuardianActivityLog,
  AiGuardianApprovalItem,
  AiGuardianGlobalConfig,
  AiGuardianRiskAnalysis,
  AiGuardianThreatEntry,
  AiGuardianUserPolicy,
  DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG,
  NetworkId,
  Token
} from '../types';
import { adminFetch, apiFetch, parseValidApiJson } from './adminAuthService';
import { executeWithRpcFallback, getAllNetworks, normalizeNetworkId } from './networks';
import { getActiveSolanaNode } from './solana';

export const AI_GUARDIAN_CONFIG_KEY = 'baserocky_ai_guardian_config_v1';
export const AI_GUARDIAN_POLICY_PREFIX = 'baserocky_ai_guardian_policy_v1_';
export const AI_GUARDIAN_THREATS_KEY = 'baserocky_ai_guardian_threats_v1';
export const AI_GUARDIAN_LOGS_PREFIX = 'baserocky_ai_guardian_logs_v1_';
export const AI_GUARDIAN_UPDATED_EVENT = 'baserocky_ai_guardian_updated';

const ERC20_ALLOWANCE_ABI = [
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)'
];

export const KNOWN_SPENDERS: { address: string; name: string; networks?: string[] }[] = [
  { address: '0x000000000022d473030f116ddee9f6b43ac78ba3', name: 'Uniswap Permit2' },
  { address: '0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD', name: 'Uniswap Universal Router' },
  { address: '0x2626664c2603336E57B271c5C0b26F421741e481', name: 'Uniswap SwapRouter02 (Base)', networks: ['base-mainnet'] },
  { address: '0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43', name: 'Aerodrome Router (Base)', networks: ['base-mainnet'] },
  { address: '0x1111111254EEB25477B68fb85Ed929f73A960582', name: '1inch Aggregation Router v5' },
  { address: '0x111111125421cA6dc452d289314280a0f8842A65', name: '1inch Aggregation Router v6' },
  { address: '0x13f4EA83D0bd40E75C8222255bc855a974568Dd4', name: 'PancakeSwap SmartRouter (BSC)', networks: ['bsc'] },
  { address: '0x10ED43C718714eb63d5aA57B78B54704E256024E', name: 'PancakeSwap V2 Router (BSC)', networks: ['bsc'] },
  { address: '0xDef1C0ded9bec7F1a1670819833240f027b25EfF', name: '0x Exchange Proxy' }
];

const BUILTIN_THREATS: AiGuardianThreatEntry[] = [
  {
    address: '0x0000db5c8b030ae20308ac975898e09741e70000',
    label: 'Known Inferno/Pink Drainer Relay',
    category: 'drainer',
    severity: 'critical',
    source: 'builtin',
    createdAt: 1730000000000
  },
  {
    address: '0x000000003b367d4c05e8d95b5930e8a6b0360000',
    label: 'MS Drainer Permit2 Harvester',
    category: 'drainer',
    severity: 'critical',
    source: 'builtin',
    createdAt: 1730000000000
  }
];

function emitGuardianUpdate(detail?: any) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AI_GUARDIAN_UPDATED_EVENT, { detail: detail || {} }));
  }
}

export function normalizeAiGuardianConfig(raw?: Partial<AiGuardianGlobalConfig> | null): AiGuardianGlobalConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const num = (v: any, fallback: number, min = 0, max = 100000) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  const sanitizedThreats = Array.isArray(src.customThreats)
    ? src.customThreats
        .filter((t: any) => t && typeof t.address === 'string' && t.address.trim().length > 0)
        .slice(0, 200)
    : undefined;
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.enabled,
    proUpgradeFeeUsd: num(src.proUpgradeFeeUsd, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.proUpgradeFeeUsd, 0, 500),
    deepAuditFeeUsd: num(src.deepAuditFeeUsd, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.deepAuditFeeUsd, 0, 50),
    revokeServiceFeeUsd: num(src.revokeServiceFeeUsd, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.revokeServiceFeeUsd, 0, 50),
    rescueFeePercent: num(src.rescueFeePercent, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.rescueFeePercent, 0, 10),
    feeRecipientAddress:
      typeof src.feeRecipientAddress === 'string' && src.feeRecipientAddress.trim()
        ? src.feeRecipientAddress.trim()
        : DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.feeRecipientAddress,
    swapFeeDiscountPercent: num(src.swapFeeDiscountPercent, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.swapFeeDiscountPercent, 0, 90),
    proSwapFeeDiscountPercent: num(src.proSwapFeeDiscountPercent, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.proSwapFeeDiscountPercent, 0, 95),
    rekberFeeDiscountPercent: num(src.rekberFeeDiscountPercent, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.rekberFeeDiscountPercent, 0, 90),
    rewardBrockPerRevoke: num(src.rewardBrockPerRevoke, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.rewardBrockPerRevoke, 0, 10000),
    rewardBrockPerReport: num(src.rewardBrockPerReport, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.rewardBrockPerReport, 0, 10000),
    rewardBrockHealthBonus: num(src.rewardBrockHealthBonus, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.rewardBrockHealthBonus, 0, 10000),
    shieldPointsPerScan: num(src.shieldPointsPerScan, DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG.shieldPointsPerScan, 0, 1000),
    totalFeesCollectedUsd: num(src.totalFeesCollectedUsd, 0, 0, 1e12),
    totalRewardsDistributedBrock: num(src.totalRewardsDistributedBrock, 0, 0, 1e12),
    ...(sanitizedThreats ? { customThreats: sanitizedThreats } : {}),
    updatedAt: Number(src.updatedAt || 0)
  };
}

export function getAiGuardianGlobalConfig(): AiGuardianGlobalConfig {
  try {
    const raw = localStorage.getItem(AI_GUARDIAN_CONFIG_KEY);
    if (raw) {
      return normalizeAiGuardianConfig(JSON.parse(raw));
    }
  } catch {}
  return { ...DEFAULT_AI_GUARDIAN_GLOBAL_CONFIG };
}

export function applyAiGuardianConfigLocal(cfg: Partial<AiGuardianGlobalConfig>): AiGuardianGlobalConfig {
  const normalized = normalizeAiGuardianConfig({
    ...getAiGuardianGlobalConfig(),
    ...cfg
  });
  try {
    localStorage.setItem(AI_GUARDIAN_CONFIG_KEY, JSON.stringify(normalized));
    if (Array.isArray(normalized.customThreats) && normalized.customThreats.length > 0) {
      localStorage.setItem(AI_GUARDIAN_THREATS_KEY, JSON.stringify(normalized.customThreats));
    }
  } catch {}
  emitGuardianUpdate({ type: 'config', config: normalized });
  return normalized;
}

export async function saveAiGuardianGlobalConfig(
  cfg: Partial<AiGuardianGlobalConfig>
): Promise<{ ok: boolean; config: AiGuardianGlobalConfig; via?: 'dedicated' | 'admin_config'; error?: string }> {
  const next = applyAiGuardianConfigLocal({ ...cfg, updatedAt: Date.now() });
  let primaryError = '';
  try {
    const res = await adminFetch('/api/ai-guardian/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: next })
    });
    const parsed = await parseValidApiJson(res);
    if (res.ok && parsed?.success && parsed.config) {
      const synced = applyAiGuardianConfigLocal(parsed.config);
      return { ok: true, config: synced, via: 'dedicated' };
    }
    primaryError = parsed?.message || parsed?.error || `HTTP ${res.status}`;
  } catch (err: any) {
    primaryError = err?.message || 'Network error';
  }

  // Fallback to universal /api/admin/config when connected backend has not yet exposed /api/ai-guardian/config (404)
  try {
    const fallbackRes = await adminFetch('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aiGuardianConfig: next })
    });
    const fallbackParsed = await parseValidApiJson(fallbackRes);
    const serverCfg = fallbackParsed?.config?.aiGuardianConfig || fallbackParsed?.aiGuardianConfig;
    if (fallbackRes.ok && fallbackParsed?.success) {
      const synced = applyAiGuardianConfigLocal(serverCfg || next);
      return { ok: true, config: synced, via: 'admin_config' };
    }
    const fallbackErr = fallbackParsed?.message || fallbackParsed?.error || `HTTP ${fallbackRes.status}`;
    return { ok: false, config: next, error: fallbackErr || primaryError };
  } catch (err: any) {
    return { ok: false, config: next, error: primaryError || err?.message || 'Network error' };
  }
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDefaultUserPolicy(): AiGuardianUserPolicy {
  return {
    enabled: true,
    tier: 'basic',
    panicLock: false,
    blockSilentTransfers: true,
    blockUnlimitedApprovals: true,
    maxSingleTxUsd: 5000,
    dailyLimitUsd: 10000,
    dailySpentUsd: 0,
    dailySpentDate: getTodayIsoDate(),
    requireWhitelistOnly: false,
    whitelistedAddresses: [],
    rescueVaultAddress: '',
    shieldPoints: 0,
    totalRevokesCount: 0,
    totalAuditsCount: 0,
    totalBlockedThreats: 0,
    totalBrockEarned: 0
  };
}

export function getAiGuardianUserPolicy(userAddress?: string): AiGuardianUserPolicy {
  const key = `${AI_GUARDIAN_POLICY_PREFIX}${String(userAddress || 'default').toLowerCase()}`;
  const defaults = getDefaultUserPolicy();
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      const today = getTodayIsoDate();
      const dailySpentUsd = parsed?.dailySpentDate === today ? Number(parsed.dailySpentUsd || 0) : 0;
      return {
        ...defaults,
        ...parsed,
        dailySpentDate: today,
        dailySpentUsd,
        whitelistedAddresses: Array.isArray(parsed?.whitelistedAddresses) ? parsed.whitelistedAddresses : []
      };
    }
  } catch {}
  return defaults;
}

export function saveAiGuardianUserPolicy(
  userAddress: string | undefined,
  patch: Partial<AiGuardianUserPolicy>
): AiGuardianUserPolicy {
  const key = `${AI_GUARDIAN_POLICY_PREFIX}${String(userAddress || 'default').toLowerCase()}`;
  const current = getAiGuardianUserPolicy(userAddress);
  const next: AiGuardianUserPolicy = {
    ...current,
    ...patch,
    dailySpentDate: getTodayIsoDate(),
    whitelistedAddresses: Array.isArray(patch.whitelistedAddresses)
      ? patch.whitelistedAddresses
      : current.whitelistedAddresses
  };
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {}
  emitGuardianUpdate({ type: 'policy', userAddress, policy: next });
  return next;
}

export function recordDailySpendingUsd(userAddress: string | undefined, usdAmount: number): void {
  if (!Number.isFinite(usdAmount) || usdAmount <= 0) return;
  const current = getAiGuardianUserPolicy(userAddress);
  saveAiGuardianUserPolicy(userAddress, {
    dailySpentUsd: Number((current.dailySpentUsd + usdAmount).toFixed(2))
  });
}

export function getActiveSwapDiscountPercent(userAddress?: string): number {
  const globalCfg = getAiGuardianGlobalConfig();
  if (!globalCfg.enabled) return 0;
  const policy = getAiGuardianUserPolicy(userAddress);
  if (!policy.enabled) return 0;
  return policy.tier === 'pro' ? globalCfg.proSwapFeeDiscountPercent : globalCfg.swapFeeDiscountPercent;
}

export function getActiveRekberDiscountPercent(userAddress?: string): number {
  const globalCfg = getAiGuardianGlobalConfig();
  if (!globalCfg.enabled) return 0;
  const policy = getAiGuardianUserPolicy(userAddress);
  if (!policy.enabled) return 0;
  return globalCfg.rekberFeeDiscountPercent;
}

export function calculateSecurityHealthScore(
  policy: AiGuardianUserPolicy,
  unlimitedApprovalsCount: number = 0
): number {
  if (!policy.enabled) return 25;
  let score = 40;
  if (policy.blockSilentTransfers) score += 20;
  if (policy.blockUnlimitedApprovals) score += 15;
  if (policy.maxSingleTxUsd > 0 && policy.maxSingleTxUsd <= 25000) score += 10;
  if (policy.rescueVaultAddress.trim().length >= 20) score += 10;
  if (policy.whitelistedAddresses.length > 0 || policy.tier === 'pro') score += 5;
  if (unlimitedApprovalsCount > 0) {
    score -= Math.min(35, unlimitedApprovalsCount * 15);
  }
  return Math.max(10, Math.min(100, score));
}

export function getThreatRegistry(): AiGuardianThreatEntry[] {
  try {
    const raw = localStorage.getItem(AI_GUARDIAN_THREATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  const cfg = getAiGuardianGlobalConfig();
  if (Array.isArray(cfg.customThreats) && cfg.customThreats.length > 0) {
    return cfg.customThreats;
  }
  return BUILTIN_THREATS;
}

export function getGuardianActivityLogs(userAddress?: string): AiGuardianActivityLog[] {
  const key = `${AI_GUARDIAN_LOGS_PREFIX}${String(userAddress || 'default').toLowerCase()}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function appendLocalActivityLog(userAddress: string | undefined, log: AiGuardianActivityLog) {
  const key = `${AI_GUARDIAN_LOGS_PREFIX}${String(userAddress || 'default').toLowerCase()}`;
  const current = getGuardianActivityLogs(userAddress);
  const next = [log, ...current.filter(x => x.id !== log.id)].slice(0, 80);
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {}
  emitGuardianUpdate({ type: 'logs', userAddress, logs: next });
}

export async function syncAiGuardianStateFromServer(userAddress?: string): Promise<{
  config: AiGuardianGlobalConfig;
  threats: AiGuardianThreatEntry[];
  events: AiGuardianActivityLog[];
}> {
  const q = userAddress ? `?userAddress=${encodeURIComponent(userAddress)}` : '';
  try {
    const res = await apiFetch(`/api/ai-guardian/state${q}`);
    const parsed = await parseValidApiJson(res);
    if (res.ok && parsed?.success) {
      const cfg = parsed.config ? applyAiGuardianConfigLocal(parsed.config) : getAiGuardianGlobalConfig();
      const threats = Array.isArray(parsed.threats) ? parsed.threats : getThreatRegistry();
      try {
        localStorage.setItem(AI_GUARDIAN_THREATS_KEY, JSON.stringify(threats));
      } catch {}
      if (Array.isArray(parsed.events) && userAddress) {
        const key = `${AI_GUARDIAN_LOGS_PREFIX}${userAddress.toLowerCase()}`;
        const localLogs = getGuardianActivityLogs(userAddress);
        const mergedMap = new Map<string, AiGuardianActivityLog>();
        localLogs.forEach(l => mergedMap.set(l.id, l));
        parsed.events.forEach((e: AiGuardianActivityLog) => {
          if (e?.id) mergedMap.set(e.id, e);
        });
        const merged = Array.from(mergedMap.values()).sort((a, b) => b.timestamp - a.timestamp).slice(0, 80);
        try {
          localStorage.setItem(key, JSON.stringify(merged));
        } catch {}
        emitGuardianUpdate({ type: 'sync', config: cfg, threats, logs: merged });
        return { config: cfg, threats, events: merged };
      }
      return { config: cfg, threats, events: getGuardianActivityLogs(userAddress) };
    }
  } catch {}

  // Fallback to /api/config when /api/ai-guardian/state is not available yet (e.g. un-republished server)
  try {
    const cfgRes = await apiFetch('/api/config');
    const cfgParsed = await parseValidApiJson(cfgRes);
    const remoteCfg = cfgParsed?.aiGuardianConfig || cfgParsed?.config?.aiGuardianConfig;
    if (cfgRes.ok && remoteCfg && typeof remoteCfg === 'object') {
      const cfg = applyAiGuardianConfigLocal(remoteCfg);
      const threats = Array.isArray(cfg.customThreats) && cfg.customThreats.length > 0
        ? cfg.customThreats
        : getThreatRegistry();
      try {
        localStorage.setItem(AI_GUARDIAN_THREATS_KEY, JSON.stringify(threats));
      } catch {}
      emitGuardianUpdate({ type: 'sync', config: cfg, threats });
      return { config: cfg, threats, events: getGuardianActivityLogs(userAddress) };
    }
  } catch {}

  return {
    config: getAiGuardianGlobalConfig(),
    threats: getThreatRegistry(),
    events: getGuardianActivityLogs(userAddress)
  };
}

export async function recordGuardianLedgerEvent(params: {
  userAddress: string;
  kind: AiGuardianActivityLog['kind'];
  title: string;
  detail: string;
  feeUsd?: number;
  brockReward?: number;
  shieldPoints?: number;
  txHash?: string;
}): Promise<AiGuardianActivityLog> {
  const evt: AiGuardianActivityLog = {
    id: `ag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: params.kind,
    title: params.title,
    detail: params.detail,
    feeUsd: Math.max(0, Number(params.feeUsd || 0)),
    brockReward: Math.max(0, Number(params.brockReward || 0)),
    shieldPoints: Math.max(0, Number(params.shieldPoints || 0)),
    txHash: params.txHash,
    timestamp: Date.now(),
    userAddress: params.userAddress
  };
  appendLocalActivityLog(params.userAddress, evt);

  const policy = getAiGuardianUserPolicy(params.userAddress);
  saveAiGuardianUserPolicy(params.userAddress, {
    shieldPoints: policy.shieldPoints + evt.shieldPoints,
    totalBrockEarned: Number((policy.totalBrockEarned + evt.brockReward).toFixed(4)),
    totalRevokesCount: params.kind === 'revoke' ? policy.totalRevokesCount + 1 : policy.totalRevokesCount,
    totalAuditsCount: params.kind === 'audit' ? policy.totalAuditsCount + 1 : policy.totalAuditsCount,
    totalBlockedThreats: params.kind === 'blocked_tx' ? policy.totalBlockedThreats + 1 : policy.totalBlockedThreats
  });

  try {
    const res = await apiFetch('/api/ai-guardian/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(evt)
    });
    const parsed = await parseValidApiJson(res);
    if (res.ok && parsed?.config) {
      applyAiGuardianConfigLocal(parsed.config);
    }
  } catch {}

  return evt;
}

export async function reportThreatToServer(params: {
  address: string;
  label: string;
  category: AiGuardianThreatEntry['category'];
  severity?: AiGuardianThreatEntry['severity'];
  reportedBy?: string;
}): Promise<{ ok: boolean; threats: AiGuardianThreatEntry[]; config?: AiGuardianGlobalConfig; error?: string }> {
  try {
    const res = await apiFetch('/api/ai-guardian/threats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const parsed = await parseValidApiJson(res);
    if (res.ok && parsed?.success && Array.isArray(parsed.threats)) {
      try {
        localStorage.setItem(AI_GUARDIAN_THREATS_KEY, JSON.stringify(parsed.threats));
      } catch {}
      const syncedCfg = parsed.config
        ? applyAiGuardianConfigLocal(parsed.config)
        : applyAiGuardianConfigLocal({ customThreats: parsed.threats });
      emitGuardianUpdate({ type: 'threats', threats: parsed.threats });
      return { ok: true, threats: parsed.threats, config: syncedCfg };
    }
  } catch {}

  // Fallback for admin / offline or 404 server: persist into aiGuardianConfig.customThreats + /api/admin/config
  const cleanAddr = String(params.address || '').trim();
  if (!cleanAddr || cleanAddr.length < 10) {
    return { ok: false, threats: getThreatRegistry(), error: 'Alamat kontrak / domain tidak valid.' };
  }
  const current = getThreatRegistry();
  const entry: AiGuardianThreatEntry = {
    address: cleanAddr,
    label: String(params.label || 'Suspicious Drainer Contract').slice(0, 120),
    category: params.category || 'drainer',
    severity: params.severity || 'critical',
    source: params.reportedBy === 'admin' ? 'admin' : 'community',
    reportedBy: params.reportedBy,
    createdAt: Date.now()
  };
  const nextThreats = [
    entry,
    ...current.filter(t => String(t.address || '').toLowerCase() !== cleanAddr.toLowerCase())
  ].slice(0, 200);
  try {
    localStorage.setItem(AI_GUARDIAN_THREATS_KEY, JSON.stringify(nextThreats));
  } catch {}
  emitGuardianUpdate({ type: 'threats', threats: nextThreats });

  if (params.reportedBy === 'admin') {
    const savedCfg = await saveAiGuardianGlobalConfig({ customThreats: nextThreats });
    return { ok: savedCfg.ok, threats: nextThreats, config: savedCfg.config, error: savedCfg.error };
  }
  return { ok: true, threats: nextThreats, config: applyAiGuardianConfigLocal({ customThreats: nextThreats }) };
}

export async function deleteThreatFromServer(address: string): Promise<{ ok: boolean; threats: AiGuardianThreatEntry[]; config?: AiGuardianGlobalConfig }> {
  try {
    const res = await adminFetch(`/api/ai-guardian/threats/${encodeURIComponent(address)}`, {
      method: 'DELETE'
    });
    const parsed = await parseValidApiJson(res);
    if (res.ok && parsed?.success && Array.isArray(parsed.threats)) {
      try {
        localStorage.setItem(AI_GUARDIAN_THREATS_KEY, JSON.stringify(parsed.threats));
      } catch {}
      const syncedCfg = parsed.config
        ? applyAiGuardianConfigLocal(parsed.config)
        : applyAiGuardianConfigLocal({ customThreats: parsed.threats });
      emitGuardianUpdate({ type: 'threats', threats: parsed.threats });
      return { ok: true, threats: parsed.threats, config: syncedCfg };
    }
  } catch {}

  const target = String(address || '').trim().toLowerCase();
  const nextThreats = getThreatRegistry().filter(t => String(t.address || '').toLowerCase() !== target);
  try {
    localStorage.setItem(AI_GUARDIAN_THREATS_KEY, JSON.stringify(nextThreats));
  } catch {}
  emitGuardianUpdate({ type: 'threats', threats: nextThreats });
  const savedCfg = await saveAiGuardianGlobalConfig({ customThreats: nextThreats });
  return { ok: savedCfg.ok, threats: nextThreats, config: savedCfg.config };
}

export interface GuardianInspectionInput {
  intentType: 'transaction' | 'swap' | 'signature' | 'dapp' | 'contract_audit';
  userAddress: string;
  networkId?: string;
  toAddress?: string;
  amount?: string;
  tokenSymbol?: string;
  usdValue?: number;
  calldata?: string;
  messagePayload?: string;
  dappUrl?: string;
  language?: 'id' | 'en';
  useServerAi?: boolean;
}

export function evaluateLocalFirewallPolicy(input: GuardianInspectionInput): {
  blockedByPolicy: boolean;
  policyReason?: string;
  localScore: number;
  localThreats: string[];
} {
  const isId = input.language !== 'en';
  const policy = getAiGuardianUserPolicy(input.userAddress);
  const globalCfg = getAiGuardianGlobalConfig();
  const threats: string[] = [];
  let score = 5;
  let blockedByPolicy = false;
  let policyReason: string | undefined;

  if (!globalCfg.enabled || !policy.enabled) {
    return { blockedByPolicy: false, localScore: 0, localThreats: [] };
  }

  if (policy.panicLock && input.intentType !== 'contract_audit') {
    blockedByPolicy = true;
    policyReason = isId
      ? 'MODE DARURAT (Panic Lock) AKTIF: Semua transfer, swap, dan tanda tangan keluar diblokir otomatis oleh AI Guardian.'
      : 'EMERGENCY PANIC LOCK ACTIVE: All outgoing transfers, swaps, and signatures are frozen by AI Guardian.';
    threats.push(policyReason);
    score = 100;
  }

  const cleanTo = String(input.toAddress || '').trim().toLowerCase();
  const registry = getThreatRegistry();
  const matchedThreat = registry.find(t => {
    const addr = String(t.address || '').toLowerCase();
    return (cleanTo && addr === cleanTo) || (input.dappUrl && input.dappUrl.toLowerCase().includes(addr));
  });
  if (matchedThreat) {
    blockedByPolicy = true;
    const msg = isId
      ? `Alamat tujuan terdeteksi di Blacklist Drainer: ${matchedThreat.label}`
      : `Destination matches Drainer Blacklist: ${matchedThreat.label}`;
    threats.push(msg);
    policyReason = policyReason || msg;
    score = Math.max(score, 96);
  }

  if (
    policy.requireWhitelistOnly &&
    cleanTo &&
    (input.intentType === 'transaction' || input.intentType === 'swap')
  ) {
    const isWhitelisted = policy.whitelistedAddresses.some(w => w.toLowerCase() === cleanTo);
    const isRescue = policy.rescueVaultAddress && policy.rescueVaultAddress.toLowerCase() === cleanTo;
    const isSelf = input.userAddress && input.userAddress.toLowerCase() === cleanTo;
    if (!isWhitelisted && !isRescue && !isSelf) {
      blockedByPolicy = true;
      const msg = isId
        ? 'Mode Whitelist Ketat Aktif: Alamat tujuan belum masuk daftar alamat tepercaya Anda.'
        : 'Strict Whitelist Active: Destination address is not in your trusted whitelist.';
      threats.push(msg);
      policyReason = policyReason || msg;
      score = Math.max(score, 85);
    }
  }

  const usdVal = Number(input.usdValue || 0);
  if (usdVal > 0 && policy.maxSingleTxUsd > 0 && usdVal > policy.maxSingleTxUsd && input.intentType === 'transaction') {
    blockedByPolicy = true;
    const msg = isId
      ? `Nilai transaksi ($${usdVal.toFixed(2)}) melebihi batas aman per transaksi ($${policy.maxSingleTxUsd.toLocaleString('en-US')}).`
      : `Transaction value ($${usdVal.toFixed(2)}) exceeds your max single-tx guard ($${policy.maxSingleTxUsd.toLocaleString('en-US')}).`;
    threats.push(msg);
    policyReason = policyReason || msg;
    score = Math.max(score, 82);
  }

  if (
    usdVal > 0 &&
    policy.dailyLimitUsd > 0 &&
    policy.dailySpentUsd + usdVal > policy.dailyLimitUsd &&
    input.intentType === 'transaction'
  ) {
    blockedByPolicy = true;
    const msg = isId
      ? `Total keluar harian ($${(policy.dailySpentUsd + usdVal).toFixed(2)}) melewati limit harian ($${policy.dailyLimitUsd.toLocaleString('en-US')}).`
      : `Daily outgoing total ($${(policy.dailySpentUsd + usdVal).toFixed(2)}) exceeds your daily cap ($${policy.dailyLimitUsd.toLocaleString('en-US')}).`;
    threats.push(msg);
    policyReason = policyReason || msg;
    score = Math.max(score, 82);
  }

  const cleanData = String(input.calldata || '').trim().toLowerCase();
  const cleanMsg = String(input.messagePayload || '');
  if (
    cleanData.startsWith('0x095ea7b3') &&
    (cleanData.includes('ffffffffffffffffffffffffffffffff') || cleanData.includes('7fffffffffffffff'))
  ) {
    const msg = isId
      ? 'Izin Unlimited Approve (tak terbatas) terdeteksi! Kontrak dapat menguras seluruh token Anda.'
      : 'Unlimited token Approve detected! Spender could drain your entire token balance.';
    threats.push(msg);
    score = Math.max(score, 88);
    if (policy.blockUnlimitedApprovals) {
      blockedByPolicy = true;
      policyReason = policyReason || msg;
    }
  }

  if (cleanData.startsWith('0xa22cb465')) {
    const msg = isId
      ? 'setApprovalForAll() terdeteksi — berisiko menguras seluruh aset NFT/koleksi.'
      : 'setApprovalForAll() detected — high risk of draining entire asset collection.';
    threats.push(msg);
    score = Math.max(score, 86);
    if (policy.blockUnlimitedApprovals) {
      blockedByPolicy = true;
      policyReason = policyReason || msg;
    }
  }

  if (/permit2|setapprovalforall|seaport|blur|claim.*airdrop|wallet.*rectify/i.test(cleanMsg)) {
    const msg = isId
      ? 'Payload tanda tangan mengandung pola Permit/Approval berisiko tinggi.'
      : 'Signature payload contains high-risk Permit/Approval drainer keywords.';
    threats.push(msg);
    score = Math.max(score, 80);
  }

  if (input.dappUrl && /(claim-?airdrop|free-?mint|wallet-?sync|rectify|drainer)/i.test(input.dappUrl)) {
    const msg = isId
      ? 'URL dApp memiliki pola situs phishing / drainer.'
      : 'dApp URL matches known phishing / drainer domain patterns.';
    threats.push(msg);
    score = Math.max(score, 90);
    blockedByPolicy = true;
    policyReason = policyReason || msg;
  }

  return { blockedByPolicy, policyReason, localScore: score, localThreats: threats };
}

export async function analyzeIntentWithGuardian(
  input: GuardianInspectionInput
): Promise<AiGuardianRiskAnalysis> {
  const isId = input.language !== 'en';
  const local = evaluateLocalFirewallPolicy(input);

  if (input.useServerAi === false) {
    const riskLevel =
      local.localScore >= 80 ? 'critical' : local.localScore >= 55 ? 'high' : local.localScore >= 25 ? 'caution' : 'safe';
    return {
      riskScore: local.localScore,
      riskLevel,
      verdict: local.blockedByPolicy
        ? (isId ? 'Diblokir Kebijakan Guardian' : 'Blocked by Guardian Policy')
        : riskLevel === 'safe'
        ? (isId ? 'Aman Terverifikasi Firewall' : 'Firewall Verified Safe')
        : (isId ? 'Perlu Verifikasi Pemilik' : 'Owner Verification Required'),
      summary: local.localThreats.length > 0
        ? local.localThreats.join(' ')
        : (isId ? 'Tidak ada pelanggaran aturan keamanan maupun blacklist.' : 'No security policy violations or blacklist hits.'),
      threats: local.localThreats,
      recommendedAction: local.blockedByPolicy ? 'block' : riskLevel === 'safe' ? 'allow' : 'warn',
      blockedByPolicy: local.blockedByPolicy,
      policyReason: local.policyReason,
      analyzedBy: 'local-heuristic',
      timestamp: Date.now()
    };
  }

  try {
    const res = await apiFetch('/api/ai-guardian/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        intentType: input.intentType,
        networkId: input.networkId || 'base-mainnet',
        fromAddress: input.userAddress,
        toAddress: input.toAddress || '',
        amount: input.amount || '',
        tokenSymbol: input.tokenSymbol || '',
        usdValue: input.usdValue || 0,
        calldata: input.calldata || '',
        messagePayload: input.messagePayload || '',
        dappUrl: input.dappUrl || '',
        language: isId ? 'id' : 'en'
      })
    });
    const parsed = await parseValidApiJson(res);
    if (res.ok && parsed?.success && parsed.analysis) {
      const a = parsed.analysis as AiGuardianRiskAnalysis;
      const mergedScore = Math.max(local.localScore, a.riskScore || 0);
      const mergedBlocked = local.blockedByPolicy || a.blockedByPolicy;
      const mergedThreats = Array.from(new Set([...local.localThreats, ...(a.threats || [])]));
      return {
        ...a,
        riskScore: mergedScore,
        riskLevel: mergedScore >= 80 ? 'critical' : mergedScore >= 55 ? 'high' : mergedScore >= 25 ? 'caution' : 'safe',
        threats: mergedThreats,
        blockedByPolicy: mergedBlocked,
        policyReason: local.policyReason || (mergedBlocked ? a.summary : undefined),
        recommendedAction: mergedBlocked ? 'block' : a.recommendedAction
      };
    }

    const fallback = parsed?.fallbackAnalysis;
    const rawErr = parsed?.error || `HTTP ${res.status}`;
    const isRouteUnavailable = res.status === 404 || res.status === 405;
    const mergedScore = Math.max(local.localScore, Number(fallback?.riskScore || 0));
    const defaultLocalSummary =
      local.localThreats.length > 0
        ? local.localThreats.join(' ')
        : mergedScore >= 25
        ? (isId
            ? 'Firewall lokal mendeteksi indikator kehati-hatian. Periksa ulang alamat tujuan sebelum konfirmasi.'
            : 'Local firewall flagged caution indicators. Double-check destination before confirming.')
        : (isId
            ? 'Firewall lokal aktif — alamat tujuan, batas harian, dan daftar drainer lolos pemeriksaan.'
            : 'Local firewall active — destination, daily limits, and drainer registry checks passed.');
    return {
      riskScore: mergedScore,
      riskLevel: mergedScore >= 80 ? 'critical' : mergedScore >= 55 ? 'high' : mergedScore >= 25 ? 'caution' : 'safe',
      verdict: fallback?.verdict || (isId ? 'Firewall Lokal Aktif' : 'Local Firewall Active'),
      summary: local.localThreats.length > 0 ? local.localThreats.join(' ') : (fallback?.summary || defaultLocalSummary),
      threats: Array.from(new Set([...local.localThreats, ...(fallback?.threats || [])])),
      recommendedAction: local.blockedByPolicy ? 'block' : (fallback?.recommendedAction || (mergedScore >= 25 ? 'warn' : 'allow')),
      blockedByPolicy: local.blockedByPolicy || Boolean(fallback?.blockedByPolicy),
      policyReason: local.policyReason,
      analyzedBy: 'local-heuristic',
      aiError: isRouteUnavailable ? undefined : rawErr,
      timestamp: Date.now()
    };
  } catch {
    const mergedScore = local.localScore;
    const defaultOfflineSummary = isId
      ? 'Firewall lokal aktif — alamat tujuan, batas harian, dan daftar drainer lolos pemeriksaan.'
      : 'Local firewall active — destination, daily limits, and drainer registry checks passed.';
    return {
      riskScore: mergedScore,
      riskLevel: mergedScore >= 80 ? 'critical' : mergedScore >= 55 ? 'high' : mergedScore >= 25 ? 'caution' : 'safe',
      verdict: local.blockedByPolicy
        ? (isId ? 'Diblokir Firewall Lokal' : 'Blocked by Local Firewall')
        : (isId ? 'Firewall Lokal Aktif' : 'Local Firewall Active'),
      summary: local.localThreats.length > 0 ? local.localThreats.join(' ') : defaultOfflineSummary,
      threats: local.localThreats,
      recommendedAction: local.blockedByPolicy ? 'block' : (mergedScore >= 25 ? 'warn' : 'allow'),
      blockedByPolicy: local.blockedByPolicy,
      policyReason: local.policyReason,
      analyzedBy: 'local-heuristic',
      timestamp: Date.now()
    };
  }
}

export async function scanOnChainApprovals(params: {
  ownerAddress: string;
  solanaAddress?: string;
  tokens: Token[];
  customSpender?: string;
}): Promise<AiGuardianApprovalItem[]> {
  const results: AiGuardianApprovalItem[] = [];
  const allNets = getAllNetworks();
  const threats = getThreatRegistry();

  // 1. EVM ERC-20 Allowances across user's ERC-20 tokens
  const erc20Tokens = params.tokens
    .filter(t => !t.isNative && t.address && t.address.startsWith('0x') && ethers.isAddress(t.address) && t.networkId !== 'solana')
    .slice(0, 8);

  const customSpenderClean =
    params.customSpender && ethers.isAddress(params.customSpender.trim())
      ? ethers.getAddress(params.customSpender.trim())
      : null;

  for (const tok of erc20Tokens) {
    const netId = normalizeNetworkId(tok.networkId || 'base-mainnet');
    const netInfo = allNets[netId];
    if (!netInfo) continue;

    const spendersToCheck = [
      ...KNOWN_SPENDERS.filter(s => !s.networks || s.networks.includes(netId)),
      ...(customSpenderClean ? [{ address: customSpenderClean, name: 'Custom Spender Check' }] : [])
    ];

    try {
      await executeWithRpcFallback(netId, async (provider) => {
        const contract = new ethers.Contract(tok.address, ERC20_ALLOWANCE_ABI, provider);
        const checks = await Promise.allSettled(
          spendersToCheck.map(async sp => {
            const raw: bigint = await contract.allowance(params.ownerAddress, sp.address);
            if (raw > 0n) {
              const isUnlimited = raw >= ethers.MaxUint256 / 2n;
              const isFlagged = threats.some(t => t.address.toLowerCase() === sp.address.toLowerCase() && t.severity === 'critical');
              const formatted = isUnlimited
                ? 'UNLIMITED (∞)'
                : `${Number(ethers.formatUnits(raw, tok.decimals || 18)).toLocaleString('en-US', { maximumFractionDigits: 4 })} ${tok.symbol}`;
              results.push({
                id: `erc20_${netId}_${tok.address}_${sp.address}`.toLowerCase(),
                networkId: netId,
                networkName: netInfo.shortName || netInfo.name,
                tokenSymbol: tok.symbol,
                tokenAddress: tok.address,
                tokenDecimals: tok.decimals || 18,
                spenderAddress: sp.address,
                spenderName: sp.name,
                allowanceRaw: raw.toString(),
                allowanceFormatted: formatted,
                isUnlimited,
                riskLevel: isFlagged ? 'critical' : isUnlimited ? 'high' : 'caution',
                type: 'erc20_allowance'
              });
            }
          })
        );
        return checks;
      });
    } catch {
      // Skip RPC timeout for single token silently so other tokens continue scanning
    }
  }

  // 2. Solana SPL Token Delegates Check
  if (params.solanaAddress) {
    try {
      const rpcUrl = getActiveSolanaNode();
      const res = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getTokenAccountsByOwner',
          params: [
            params.solanaAddress,
            { programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' },
            { encoding: 'jsonParsed' }
          ]
        })
      });
      if (res.ok) {
        const data = await res.json();
        const list = data?.result?.value || [];
        for (const item of list) {
          const info = item?.account?.data?.parsed?.info;
          if (info?.delegate) {
            const amt = info?.delegatedAmount?.uiAmountString || String(info?.delegatedAmount?.uiAmount || 'Unlimited');
            results.push({
              id: `spl_${item.pubkey}_${info.delegate}`,
              networkId: 'solana',
              networkName: 'Solana Mainnet',
              tokenSymbol: info.mint ? `SPL (${info.mint.slice(0, 4)}..)` : 'SPL Token',
              tokenAddress: item.pubkey,
              tokenDecimals: Number(info?.tokenAmount?.decimals || 6),
              spenderAddress: info.delegate,
              spenderName: 'Solana Token Delegate',
              allowanceRaw: String(info?.delegatedAmount?.amount || '0'),
              allowanceFormatted: `${amt} delegated`,
              isUnlimited: Number(info?.delegatedAmount?.uiAmount || 0) > 1_000_000,
              riskLevel: 'high',
              type: 'spl_delegate'
            });
          }
        }
      }
    } catch {}
  }

  return results;
}

export async function revokeErc20ApprovalOnChain(params: {
  privateKey: string;
  networkId: NetworkId;
  tokenAddress: string;
  spenderAddress: string;
}): Promise<{ txHash: string; explorerUrl: string }> {
  const allNets = getAllNetworks();
  const netId = normalizeNetworkId(params.networkId);
  const net = allNets[netId];
  if (!net) throw new Error('Network not supported');

  return await executeWithRpcFallback(netId, async (provider) => {
    const wallet = new ethers.Wallet(params.privateKey, provider);
    const contract = new ethers.Contract(params.tokenAddress, ERC20_ALLOWANCE_ABI, wallet);
    const tx = await contract.approve(params.spenderAddress, 0n);
    const explorerBase = (net.blockExplorerUrl || 'https://etherscan.io').replace(/\/+$/, '');
    return {
      txHash: tx.hash,
      explorerUrl: `${explorerBase}/tx/${tx.hash}`
    };
  });
}
