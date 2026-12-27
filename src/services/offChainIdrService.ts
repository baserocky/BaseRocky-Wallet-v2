import { ethers } from 'ethers';
import { deriveSolanaAddress } from './solana';
import { deriveTronAddress } from './tron';

export const OFFCHAIN_IDR_STORAGE_KEY = 'baserocky_offchain_idr_v1';
export const OFFCHAIN_IDR_UPDATED_EVENT = 'baserocky_offchain_idr_updated';
const LEGACY_BALANCES_STORAGE_KEY = 'baserocky_balances_v2';

export interface OffChainIdrEntry {
  balance: number; // Integer IDR >= 0
  updatedAt: number; // Epoch ms of last authoritative mutation
  lastSource?: string; // 'admin_inject' | 'game_delta' | 'withdrawal' | 'gateway_qris' | 'admin_purge' | 'migration'
}

export type OffChainIdrLedgerMap = Record<string, OffChainIdrEntry>;

interface StoredOffChainIdrPayload {
  balances: OffChainIdrLedgerMap;
  resetEpoch: number;
}

const LEGACY_SCAN_NETWORKS = [
  'base-mainnet',
  'ethereum',
  'bsc',
  'solana',
  'tron',
  'polygon',
  'arbitrum',
  'optimism',
  'avalanche'
];

export function isOffChainCurrencySymbol(symbol?: string | null): boolean {
  return String(symbol || '').toUpperCase().trim() === 'IDR';
}

function isGenericAddr(addr?: string | null): boolean {
  const k = String(addr || '').trim().toLowerCase();
  if (!k) return true;
  return (
    /^acc_\d+(_\d+)?$/i.test(k) ||
    /^account[-_]?\d+$/i.test(k) ||
    k === 'default_account' ||
    k === 'guest' ||
    k === 'undefined' ||
    k === 'null'
  );
}

/**
 * Returns all lowercase address variants (EVM + derived Solana + derived TRON)
 * belonging to the same wallet so Off-Chain IDR stays identical across all networks.
 */
export function resolveOffChainIdrAddressVariants(
  address?: string | null,
  extraVariants?: string[] | null
): string[] {
  const out = new Set<string>();
  const addRaw = (raw?: string | null) => {
    const clean = String(raw || '').trim();
    if (!clean || isGenericAddr(clean)) return;
    out.add(clean.toLowerCase());
    if (ethers.isAddress(clean)) {
      try {
        out.add(ethers.getAddress(clean).toLowerCase());
      } catch {
        // ignore
      }
      try {
        const sol = deriveSolanaAddress(clean);
        if (sol && !isGenericAddr(sol)) out.add(sol.toLowerCase());
      } catch {
        // ignore
      }
      try {
        const tron = deriveTronAddress(clean);
        if (tron && !isGenericAddr(tron)) out.add(tron.toLowerCase());
      } catch {
        // ignore
      }
    }
  };
  addRaw(address);
  if (Array.isArray(extraVariants)) {
    extraVariants.forEach(addRaw);
  }
  return Array.from(out);
}

/**
 * Returns raw casing + lowercase address variants suitable for sending to backend APIs.
 */
export function resolveOffChainIdrRawAddressVariants(
  address?: string | null,
  extraVariants?: string[] | null
): string[] {
  const out = new Set<string>();
  const addRaw = (raw?: string | null) => {
    const clean = String(raw || '').trim();
    if (!clean || isGenericAddr(clean)) return;
    out.add(clean);
    out.add(clean.toLowerCase());
    if (ethers.isAddress(clean)) {
      try {
        const cs = ethers.getAddress(clean);
        out.add(cs);
        out.add(cs.toLowerCase());
      } catch {
        // ignore
      }
      try {
        const sol = deriveSolanaAddress(clean);
        if (sol && !isGenericAddr(sol)) {
          out.add(sol);
          out.add(sol.toLowerCase());
        }
      } catch {
        // ignore
      }
      try {
        const tron = deriveTronAddress(clean);
        if (tron && !isGenericAddr(tron)) {
          out.add(tron);
          out.add(tron.toLowerCase());
        }
      } catch {
        // ignore
      }
    }
  };
  addRaw(address);
  if (Array.isArray(extraVariants)) {
    extraVariants.forEach(addRaw);
  }
  return Array.from(out);
}

export function getCanonicalOffChainIdrKey(
  address?: string | null,
  extraVariants?: string[] | null
): string {
  const clean = String(address || '').trim();
  if (clean && !isGenericAddr(clean) && ethers.isAddress(clean)) {
    return clean.toLowerCase();
  }
  if (Array.isArray(extraVariants)) {
    const evmVar = extraVariants.find(v => v && ethers.isAddress(v));
    if (evmVar) return evmVar.trim().toLowerCase();
  }
  if (clean && !isGenericAddr(clean)) {
    return clean.toLowerCase();
  }
  return '';
}

function sanitizeIdrAmount(val: any): number {
  const num = typeof val === 'number' ? val : parseFloat(String(val ?? '0').replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.max(0, Math.round(num));
}

function readStoredPayload(): StoredOffChainIdrPayload {
  try {
    const raw = localStorage.getItem(OFFCHAIN_IDR_STORAGE_KEY);
    if (!raw) return { balances: {}, resetEpoch: 0 };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { balances: {}, resetEpoch: 0 };
    const rawBals = parsed.balances && typeof parsed.balances === 'object' ? parsed.balances : {};
    const balances: OffChainIdrLedgerMap = {};
    Object.entries(rawBals).forEach(([k, v]: [string, any]) => {
      const lower = String(k || '').trim().toLowerCase();
      if (!lower || isGenericAddr(lower) || !v || typeof v !== 'object') return;
      const updatedAt = Number(v.updatedAt || 0);
      if (!Number.isFinite(updatedAt) || updatedAt <= 0) return;
      balances[lower] = {
        balance: sanitizeIdrAmount(v.balance),
        updatedAt,
        ...(typeof v.lastSource === 'string' && v.lastSource ? { lastSource: v.lastSource } : {})
      };
    });
    const resetEpoch = Number(parsed.resetEpoch || 0);
    return {
      balances,
      resetEpoch: Number.isFinite(resetEpoch) && resetEpoch > 0 ? resetEpoch : 0
    };
  } catch {
    return { balances: {}, resetEpoch: 0 };
  }
}

function writeStoredPayload(payload: StoredOffChainIdrPayload): void {
  try {
    localStorage.setItem(OFFCHAIN_IDR_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function readOffChainIdrLedger(): OffChainIdrLedgerMap {
  return readStoredPayload().balances;
}

export function getOffChainIdrResetEpoch(): number {
  return readStoredPayload().resetEpoch;
}

function dispatchOffChainIdrUpdated(address: string, balance: number, updatedAt: number, lastSource?: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent(OFFCHAIN_IDR_UPDATED_EVENT, {
        detail: {
          address,
          balance,
          updatedAt,
          lastSource: lastSource || 'offchain_idr'
        }
      })
    );
  } catch {
    // ignore
  }
}

/**
 * Strips duplicate IDR keys across all on-chain network buckets in legacy `baserocky_balances_v2`
 * and mirrors the single authoritative value cleanly under `base-mainnet.IDR` ONLY when desired.
 */
function syncLegacyIdrMirror(
  address: string,
  balance: number,
  extraVariants?: string[] | null,
  writeMirrorValue: boolean = true
): void {
  try {
    const raw = localStorage.getItem(LEGACY_BALANCES_STORAGE_KEY);
    if (!raw && !writeMirrorValue) return;
    const parsed: Record<string, any> = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object') return;
    const lowerVariants = new Set(resolveOffChainIdrAddressVariants(address, extraVariants));
    const formatted = String(sanitizeIdrAmount(balance));
    let changed = false;

    Object.keys(parsed).forEach(accKey => {
      if (!lowerVariants.has(accKey.toLowerCase())) return;
      const netTree = parsed[accKey];
      if (!netTree || typeof netTree !== 'object') return;
      Object.keys(netTree).forEach(netKey => {
        const tokMap = netTree[netKey];
        if (!tokMap || typeof tokMap !== 'object') return;
        const isBase = netKey.toLowerCase() === 'base-mainnet' || netKey.toLowerCase() === 'base';
        Object.keys(tokMap).forEach(symKey => {
          if (symKey.toUpperCase().trim() === 'IDR') {
            if (!isBase || !writeMirrorValue || symKey !== 'IDR') {
              delete tokMap[symKey];
              changed = true;
            }
          }
        });
        if (isBase && writeMirrorValue) {
          if (tokMap['IDR'] !== formatted) {
            tokMap['IDR'] = formatted;
            changed = true;
          }
        }
      });
    });

    if (writeMirrorValue) {
      const writeTargets = new Set<string>();
      const clean = String(address || '').trim();
      if (clean && !isGenericAddr(clean)) {
        writeTargets.add(clean);
        if (ethers.isAddress(clean)) {
          try { writeTargets.add(ethers.getAddress(clean)); } catch {}
        }
        writeTargets.add(clean.toLowerCase());
      }
      writeTargets.forEach(k => {
        if (!parsed[k] || typeof parsed[k] !== 'object') parsed[k] = {};
        if (!parsed[k]['base-mainnet'] || typeof parsed[k]['base-mainnet'] !== 'object') {
          parsed[k]['base-mainnet'] = {};
        }
        if (parsed[k]['base-mainnet']['IDR'] !== formatted) {
          parsed[k]['base-mainnet']['IDR'] = formatted;
          changed = true;
        }
      });
    }

    if (changed) {
      localStorage.setItem(LEGACY_BALANCES_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch {
    // ignore
  }
}

/**
 * One-time read-only fallback for wallets that have NOT yet been migrated into `baserocky_offchain_idr_v1`.
 * Once ANY entry (including `balance: 0` from spending or purge) exists in `baserocky_offchain_idr_v1`,
 * legacy storage is NEVER consulted again.
 */
function readLegacyFallbackIdr(address: string, extraVariants?: string[] | null): number {
  try {
    const raw = localStorage.getItem(LEGACY_BALANCES_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return 0;
    const lowerVariants = new Set(resolveOffChainIdrAddressVariants(address, extraVariants));
    let best = 0;
    Object.entries(parsed).forEach(([accKey, netTree]) => {
      if (!lowerVariants.has(accKey.toLowerCase()) || !netTree || typeof netTree !== 'object') return;
      LEGACY_SCAN_NETWORKS.forEach(netId => {
        const tokMap = (netTree as Record<string, any>)[netId];
        if (!tokMap || typeof tokMap !== 'object') return;
        const val = tokMap['IDR'] ?? tokMap['idr'];
        const num = sanitizeIdrAmount(val);
        if (num > best) best = num;
      });
    });
    return best;
  } catch {
    return 0;
  }
}

export function getOffChainIdrEntry(
  address?: string | null,
  extraVariants?: string[] | null
): (OffChainIdrEntry & { key: string }) | null {
  if (!address && (!extraVariants || extraVariants.length === 0)) return null;
  const payload = readStoredPayload();
  const variants = resolveOffChainIdrAddressVariants(address, extraVariants);
  let best: (OffChainIdrEntry & { key: string }) | null = null;
  for (const v of variants) {
    const rec = payload.balances[v];
    if (!rec) continue;
    if (!best || rec.updatedAt > best.updatedAt) {
      best = { ...rec, key: v };
    }
  }
  return best;
}

export function getOffChainIdrBalance(
  address?: string | null,
  extraVariants?: string[] | null
): number {
  if (!address && (!extraVariants || extraVariants.length === 0)) return 0;
  const entry = getOffChainIdrEntry(address, extraVariants);
  if (entry) {
    return sanitizeIdrAmount(entry.balance);
  }
  // One-time read-only legacy fallback ONLY if wallet has never been recorded in the dedicated IDR ledger
  return readLegacyFallbackIdr(String(address || ''), extraVariants);
}

export function setOffChainIdrBalance(params: {
  address: string;
  extraVariants?: string[] | null;
  balance: number;
  updatedAt?: number;
  lastSource?: string;
  mirrorLegacy?: boolean;
  emitEvent?: boolean;
}): OffChainIdrEntry {
  const {
    address,
    extraVariants,
    balance,
    updatedAt = Date.now(),
    lastSource = 'offchain_idr',
    mirrorLegacy = true,
    emitEvent = true
  } = params;
  const cleanBal = sanitizeIdrAmount(balance);
  const ts = Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now();
  const entry: OffChainIdrEntry = {
    balance: cleanBal,
    updatedAt: ts,
    lastSource
  };

  const payload = readStoredPayload();
  const variants = resolveOffChainIdrAddressVariants(address, extraVariants);
  const canon = getCanonicalOffChainIdrKey(address, extraVariants);
  if (canon && !variants.includes(canon)) variants.push(canon);
  if (variants.length === 0) return entry;

  variants.forEach(v => {
    payload.balances[v] = entry;
  });
  writeStoredPayload(payload);

  if (mirrorLegacy) {
    syncLegacyIdrMirror(address, cleanBal, extraVariants, true);
  }

  if (emitEvent) {
    dispatchOffChainIdrUpdated(canon || address, cleanBal, ts, lastSource);
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('baserocky_balances_updated', {
            detail: {
              source: 'offchain_idr',
              account: address,
              networkId: 'base-mainnet',
              symbol: 'IDR',
              balance: String(cleanBal),
              updatedAt: ts
            }
          })
        );
      }
    } catch {
      // ignore
    }
  }

  return entry;
}

export function adjustOffChainIdrBalance(params: {
  address: string;
  extraVariants?: string[] | null;
  deltaIdr: number;
  updatedAt?: number;
  lastSource?: string;
  emitEvent?: boolean;
}): { prev: number; next: number; entry: OffChainIdrEntry } {
  const prev = getOffChainIdrBalance(params.address, params.extraVariants);
  const rawNext = prev + Number(params.deltaIdr || 0);
  const next = Math.max(0, Math.round(rawNext));
  const entry = setOffChainIdrBalance({
    address: params.address,
    extraVariants: params.extraVariants,
    balance: next,
    updatedAt: params.updatedAt || Date.now(),
    lastSource: params.lastSource || 'game_delta',
    mirrorLegacy: true,
    emitEvent: params.emitEvent !== false
  });
  return { prev, next, entry };
}

/**
 * Merges incoming server/Firestore Off-Chain IDR ledger entries strictly by per-wallet timestamp.
 * Never allows an older snapshot or pre-reset entry to overwrite a newer local mutation (inject, bet loss, win, withdrawal, or purge).
 */
export function mergeIncomingOffChainIdrLedger(
  incoming?: Record<string, any> | null,
  incomingResetEpoch?: number | null
): boolean {
  if (!incoming || typeof incoming !== 'object') return false;
  const payload = readStoredPayload();
  const effectiveReset = Math.max(payload.resetEpoch, Number(incomingResetEpoch || 0) || 0);
  let changed = false;

  if (Number(incomingResetEpoch || 0) > payload.resetEpoch) {
    payload.resetEpoch = Number(incomingResetEpoch);
    changed = true;
  }

  const lastUpdatedKeys: Array<{ addr: string; balance: number; updatedAt: number; lastSource?: string }> = [];

  Object.entries(incoming).forEach(([rawKey, rawRec]: [string, any]) => {
    const lowerKey = String(rawKey || '').trim().toLowerCase();
    if (!lowerKey || isGenericAddr(lowerKey) || !rawRec || typeof rawRec !== 'object') return;
    const incTs = Number(rawRec.updatedAt || 0);
    if (!Number.isFinite(incTs) || incTs <= 0) return;
    if (effectiveReset > 0 && incTs < effectiveReset) return;

    const incBal = sanitizeIdrAmount(rawRec.balance);
    const incSource = typeof rawRec.lastSource === 'string' && rawRec.lastSource ? rawRec.lastSource : 'server_sync';

    // Check against ALL linked address variants (EVM + derived Solana + derived TRON)
    // so a stale variant can NEVER overwrite a newer inject, game debit, or admin purge.
    const variants = resolveOffChainIdrAddressVariants(rawKey);
    if (!variants.includes(lowerKey)) variants.push(lowerKey);
    let maxExistingTs = 0;
    for (const v of variants) {
      const rec = payload.balances[v];
      if (rec && Number(rec.updatedAt || 0) > maxExistingTs) {
        maxExistingTs = Number(rec.updatedAt || 0);
      }
    }
    if (maxExistingTs > 0 && incTs <= maxExistingTs) {
      return;
    }

    const nextEntry: OffChainIdrEntry = {
      balance: incBal,
      updatedAt: incTs,
      lastSource: incSource
    };
    variants.forEach(v => {
      payload.balances[v] = nextEntry;
    });
    syncLegacyIdrMirror(rawKey, incBal, variants, true);
    lastUpdatedKeys.push({ addr: rawKey, balance: incBal, updatedAt: incTs, lastSource: incSource });
    changed = true;
  });

  if (changed) {
    writeStoredPayload(payload);
    if (lastUpdatedKeys.length > 0) {
      const latest = lastUpdatedKeys[lastUpdatedKeys.length - 1];
      dispatchOffChainIdrUpdated(latest.addr, latest.balance, latest.updatedAt, latest.lastSource);
      try {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('baserocky_balances_updated', {
              detail: {
                source: 'offchain_idr',
                account: latest.addr,
                networkId: 'base-mainnet',
                symbol: 'IDR',
                balance: String(latest.balance),
                updatedAt: latest.updatedAt
              }
            })
          );
        }
      } catch {
        // ignore
      }
    }
  }
  return changed;
}

/**
 * Purges a wallet's Off-Chain IDR with an authoritative tombstone (`balance: 0, updatedAt: ts`)
 * so stale legacy buckets can never resurrect the purged Rupiah balance.
 */
export function purgeOffChainIdrEntry(
  address?: string | null,
  extraVariants?: string[] | null,
  ts: number = Date.now()
): void {
  if (!address && (!extraVariants || extraVariants.length === 0)) return;
  setOffChainIdrBalance({
    address: String(address || ''),
    extraVariants,
    balance: 0,
    updatedAt: ts,
    lastSource: 'admin_purge',
    mirrorLegacy: true,
    emitEvent: true
  });
}

const LEGACY_IDR_SNAP_KEY = 'baserocky_legacy_idr_snap_v1';

function readLegacyIdrSnapshots(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LEGACY_IDR_SNAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLegacyIdrSnapshots(snaps: Record<string, number>): void {
  try {
    localStorage.setItem(LEGACY_IDR_SNAP_KEY, JSON.stringify(snaps));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Syncs Off-Chain IDR from legacy backend responses that return `balances[addr]['base-mainnet']['IDR']`
 * WITHOUT an authoritative `offChainIdr` ledger map or `updatedAt` timestamp (e.g. older Railway deployments).
 * Uses a per-wallet last-seen snapshot so server-side changes (Loan Approve, Manual Balance, Reset) always
 * propagate immediately without resurrecting purged or withdrawn local balances.
 */
export function syncLegacyServerIdrBalance(
  address: string,
  extraVariants: string[] | null | undefined,
  serverBalancesMap?: Record<string, any> | null
): boolean {
  if (!serverBalancesMap || typeof serverBalancesMap !== 'object') return false;
  const variants = resolveOffChainIdrAddressVariants(address, extraVariants);
  const canon = getCanonicalOffChainIdrKey(address, extraVariants);
  if (!canon || variants.length === 0) return false;
  const variantSet = new Set(variants);

  let foundIdr = false;
  let serverIdrVal = 0;

  Object.entries(serverBalancesMap).forEach(([accKey, netTree]) => {
    if (!variantSet.has(String(accKey || '').trim().toLowerCase()) || !netTree || typeof netTree !== 'object') return;
    const baseMap = (netTree as Record<string, any>)['base-mainnet'] || (netTree as Record<string, any>)['base'];
    if (baseMap && typeof baseMap === 'object') {
      Object.entries(baseMap).forEach(([sym, val]) => {
        if (sym.toUpperCase().trim() === 'IDR') {
          const parsed = sanitizeIdrAmount(val);
          if (!foundIdr || parsed > serverIdrVal) {
            serverIdrVal = parsed;
            foundIdr = true;
          }
        }
      });
    }
    if (!foundIdr) {
      LEGACY_SCAN_NETWORKS.forEach((netId) => {
        const tokMap = (netTree as Record<string, any>)[netId];
        if (!tokMap || typeof tokMap !== 'object') return;
        const val = tokMap['IDR'] ?? tokMap['idr'];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          const parsed = sanitizeIdrAmount(val);
          if (!foundIdr || parsed > serverIdrVal) {
            serverIdrVal = parsed;
            foundIdr = true;
          }
        }
      });
    }
  });

  if (!foundIdr) return false;

  const snaps = readLegacyIdrSnapshots();
  const prevSnap = typeof snaps[canon] === 'number' && Number.isFinite(snaps[canon]) ? snaps[canon] : undefined;
  const localEntry = getOffChainIdrEntry(address, extraVariants);

  let shouldApply = false;
  if (!localEntry) {
    shouldApply = true;
  } else if (prevSnap !== undefined && serverIdrVal !== prevSnap) {
    // Legacy server value changed since our last read (e.g. Admin Loan Approve, Manual Balance, or Reset)
    shouldApply = true;
  } else if (
    prevSnap === undefined &&
    serverIdrVal !== localEntry.balance &&
    localEntry.lastSource !== 'admin_purge' &&
    localEntry.lastSource !== 'withdrawal' &&
    (localEntry.balance === 0 || (localEntry.lastSource !== 'game_delta' && serverIdrVal > 0))
  ) {
    // First read from legacy server while local ledger is stale/zero
    shouldApply = true;
  }

  snaps[canon] = serverIdrVal;
  writeLegacyIdrSnapshots(snaps);

  if (!shouldApply) return false;

  setOffChainIdrBalance({
    address,
    extraVariants,
    balance: serverIdrVal,
    updatedAt: Date.now(),
    lastSource: 'legacy_server_sync',
    mirrorLegacy: true,
    emitEvent: true
  });
  return true;
}

export function resetAllOffChainIdrLedger(epochTs: number = Date.now()): void {
  const ts = Number.isFinite(epochTs) && epochTs > 0 ? epochTs : Date.now();
  writeStoredPayload({ balances: {}, resetEpoch: ts });
  try {
    localStorage.removeItem(LEGACY_IDR_SNAP_KEY);
  } catch {}
  dispatchOffChainIdrUpdated('', 0, ts, 'global_reset');
}
