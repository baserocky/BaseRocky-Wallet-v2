import { ArcadeRtpControlMode, PlinkoConfig, UserGameRtpOverride } from '../types';
import { sha256Hex } from './kenoService';
import { GameBetCurrency, roundGameCurrencyAmount } from './gameWalletBridge';

export type PlinkoRiskLevel = 'low' | 'medium' | 'high';
export type PlinkoRows = 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16;
export type PlinkoCurrencyMode = GameBetCurrency;

export interface PlinkoRoundRecord {
  id: string;
  timestamp: number;
  risk: PlinkoRiskLevel;
  rows: PlinkoRows;
  directions: ('L' | 'R')[];
  bucketIndex: number;
  multiplier: number;
  betAmount: number;
  payout: number;
  houseFee?: number;
  pnl: number;
  currency: PlinkoCurrencyMode;
  clientSeed: string;
  serverSeedHash: string;
  nonce: number;
  resultHash: string;
}

export interface PlinkoFairSeeds {
  clientSeed: string;
  serverSeed: string;
  serverSeedHash: string;
  nonce: number;
}

export const PLINKO_ROW_OPTIONS: PlinkoRows[] = [8, 9, 10, 11, 12, 13, 14, 15, 16];

export const PLINKO_RISK_OPTIONS: {
  id: PlinkoRiskLevel;
  labelId: string;
  labelEn: string;
}[] = [
  { id: 'low', labelId: 'Rendah', labelEn: 'Low' },
  { id: 'medium', labelId: 'Medium', labelEn: 'Medium' },
  { id: 'high', labelId: 'Tinggi', labelEn: 'High' }
];

export const PLINKO_CONFIG_STORAGE_KEY = 'baserocky_plinko_config_v1';
export const PLINKO_CONFIG_UPDATED_EVENT = 'plinko-config-updated';
export const PLINKO_MAX_MULTIPLIER_CAP = 1000;

export const DEFAULT_PLINKO_CONFIG: PlinkoConfig = {
  enabled: true,
  rtpPercent: 99.0,
  controlMode: 'auto_rtp',
  houseFeePercent: 0,
  maxMultiplier: PLINKO_MAX_MULTIPLIER_CAP,
  totalRounds: 0,
  totalWins: 0,
  totalLosses: 0,
  totalVolumeIdr: 0,
  totalPayoutIdr: 0,
  updatedAt: 0
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function normalizePlinkoConfig(raw?: Partial<PlinkoConfig> | null): PlinkoConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mode: ArcadeRtpControlMode =
    src.controlMode === 'force_win' || src.controlMode === 'force_lose' || src.controlMode === 'auto_rtp'
      ? src.controlMode
      : 'auto_rtp';
  const rtpRaw = Number(src.rtpPercent);
  const feeRaw = Number(src.houseFeePercent);
  const maxMultRaw = Number(src.maxMultiplier);

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : true,
    rtpPercent: Number.isFinite(rtpRaw) ? clamp(Math.round(rtpRaw * 10) / 10, 5, 110) : 99.0,
    controlMode: mode,
    houseFeePercent: Number.isFinite(feeRaw) ? clamp(Math.round(feeRaw * 100) / 100, 0, 15) : 0,
    maxMultiplier: Number.isFinite(maxMultRaw)
      ? clamp(Math.round(maxMultRaw), 5, PLINKO_MAX_MULTIPLIER_CAP)
      : PLINKO_MAX_MULTIPLIER_CAP,
    totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
    totalWins: Math.max(0, Math.floor(Number(src.totalWins) || 0)),
    totalLosses: Math.max(0, Math.floor(Number(src.totalLosses) || 0)),
    totalVolumeIdr: Math.max(0, Number(src.totalVolumeIdr) || 0),
    totalPayoutIdr: Math.max(0, Number(src.totalPayoutIdr) || 0),
    updatedAt: Number(src.updatedAt) || 0
  };
}

const PLINKO_HISTORY_KEY = 'baserocky_plinko_history_v1';
const PLINKO_SEEDS_KEY = 'baserocky_plinko_seeds_v1';

/**
 * Verified Binomial Plinko payout tables (~98.9% - 99.1% EV across all 8-16 rows & risks).
 */
export const PLINKO_PAYOUT_TABLES: Record<PlinkoRiskLevel, Record<PlinkoRows, number[]>> = {
  low: {
    8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    9: [5.6, 2, 1.6, 1, 0.7, 0.7, 1, 1.6, 2, 5.6],
    10: [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
    11: [8.4, 3, 1.9, 1.3, 1, 0.7, 0.7, 1, 1.3, 1.9, 3, 8.4],
    12: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    13: [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7, 0.7, 0.9, 1.2, 1.9, 3, 4, 8.1],
    14: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
    15: [15, 8, 3, 2, 1.5, 1.1, 1, 0.7, 0.7, 1, 1.1, 1.5, 2, 3, 8, 15],
    16: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16]
  },
  medium: {
    8: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    9: [18, 4, 1.7, 0.9, 0.5, 0.5, 0.9, 1.7, 4, 18],
    10: [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
    11: [24, 6, 3, 1.8, 0.7, 0.5, 0.5, 0.7, 1.8, 3, 6, 24],
    12: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    13: [43, 13, 6, 3, 1.3, 0.7, 0.4, 0.4, 0.7, 1.3, 3, 6, 13, 43],
    14: [58, 15, 7, 4, 1.9, 1, 0.5, 0.2, 0.5, 1, 1.9, 4, 7, 15, 58],
    15: [88, 18, 11, 5, 3, 1.3, 0.5, 0.3, 0.3, 0.5, 1.3, 3, 5, 11, 18, 88],
    16: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110]
  },
  high: {
    8: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
    9: [43, 7, 2, 0.6, 0.2, 0.2, 0.6, 2, 7, 43],
    10: [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76],
    11: [120, 14, 5.2, 1.4, 0.4, 0.2, 0.2, 0.4, 1.4, 5.2, 14, 120],
    12: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170],
    13: [260, 37, 11, 4, 1, 0.2, 0.2, 0.2, 0.2, 1, 4, 11, 37, 260],
    14: [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 5, 18, 56, 420],
    15: [620, 83, 27, 8, 3, 0.5, 0.2, 0.2, 0.2, 0.2, 0.5, 3, 8, 27, 83, 620],
    16: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000]
  }
};

export function getPlinkoMultipliers(
  risk: PlinkoRiskLevel,
  rows: PlinkoRows,
  maxMultiplierCap: number = PLINKO_MAX_MULTIPLIER_CAP
): number[] {
  const base = PLINKO_PAYOUT_TABLES[risk]?.[rows] || PLINKO_PAYOUT_TABLES.low[16];
  const cleanCap = clamp(Number(maxMultiplierCap) || PLINKO_MAX_MULTIPLIER_CAP, 5, PLINKO_MAX_MULTIPLIER_CAP);
  if (cleanCap >= PLINKO_MAX_MULTIPLIER_CAP) return base;
  return base.map(m => (m > cleanCap ? cleanCap : m));
}

function combination(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) {
    r = (r * (n - i + 1)) / i;
  }
  return r;
}

export function getPlinkoBucketChancePercent(rows: number, bucketIndex: number): number {
  if (bucketIndex < 0 || bucketIndex > rows) return 0;
  return (combination(rows, bucketIndex) / Math.pow(2, rows)) * 100;
}

export function formatPlinkoMultiplier(mult: number): string {
  if (!Number.isFinite(mult) || mult <= 0) return '0.00×';
  if (mult >= 100) return `${Math.round(mult)}×`;
  if (Number.isInteger(mult)) return `${mult}.0×`;
  return `${mult}×`;
}

export function formatPlinkoBucketText(mult: number, useCommaDecimal: boolean = true): string {
  if (!Number.isFinite(mult)) return '0';
  if (mult >= 10) {
    const str = Number.isInteger(mult) ? String(mult) : mult.toFixed(1);
    return useCommaDecimal ? str.replace('.', ',') : str;
  }
  const str = mult.toFixed(1);
  return useCommaDecimal ? str.replace('.', ',') : str;
}

function randomHex(bytes: number = 16): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}

function secureRandomBit(): 0 | 1 {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] & 1) === 1 ? 1 : 0;
  }
  return Math.random() >= 0.5 ? 1 : 0;
}

function shuffleDirections(rightCount: number, totalRows: number): ('L' | 'R')[] {
  const arr: ('L' | 'R')[] = [];
  for (let i = 0; i < totalRows; i++) {
    arr.push(i < rightCount ? 'R' : 'L');
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function sampleCalibratedPlinkoBucket(
  rows: number,
  multTable: number[],
  targetRtpPercent: number
): number {
  const probs: number[] = [];
  let baseEv = 0;
  for (let i = 0; i <= rows; i++) {
    const p = combination(rows, i) / Math.pow(2, rows);
    probs.push(p);
    baseEv += p * (multTable[i] ?? 0);
  }
  const targetEv = clamp(targetRtpPercent / 100, 0.05, 1.1);
  if (Math.abs(targetEv - baseEv) <= 0.005) {
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < probs.length; i++) {
      acc += probs[i];
      if (r <= acc) return i;
    }
    return probs.length - 1;
  }

  const computeWeighted = (beta: number) => {
    const weights = probs.map((p, i) => {
      const m = Math.max(0.05, multTable[i] ?? 0.05);
      return p * Math.exp(beta * Math.log(m));
    });
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    let ev = 0;
    const norm = weights.map((w, i) => {
      const q = w / sumW;
      ev += q * (multTable[i] ?? 0);
      return q;
    });
    return { norm, ev };
  };

  let lo = -12;
  let hi = 12;
  let best = computeWeighted(0);
  for (let iter = 0; iter < 32; iter++) {
    const mid = (lo + hi) / 2;
    const res = computeWeighted(mid);
    best = res;
    if (res.ev < targetEv) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const r = Math.random();
  let acc = 0;
  for (let i = 0; i < best.norm.length; i++) {
    acc += best.norm[i];
    if (r <= acc) return i;
  }
  return best.norm.length - 1;
}

export const plinkoService = {
  getConfig(): PlinkoConfig {
    try {
      const raw = localStorage.getItem(PLINKO_CONFIG_STORAGE_KEY);
      if (raw) {
        return normalizePlinkoConfig(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_PLINKO_CONFIG };
  },

  saveConfig(cfg: Partial<PlinkoConfig>): PlinkoConfig {
    const current = this.getConfig();
    const merged = normalizePlinkoConfig({
      ...current,
      ...cfg,
      updatedAt: cfg.updatedAt ?? Date.now()
    });
    try {
      localStorage.setItem(PLINKO_CONFIG_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent(PLINKO_CONFIG_UPDATED_EVENT, { detail: merged }));
    } catch {
      // ignore
    }
    return merged;
  },

  getActualRtpPercent(config?: PlinkoConfig): number {
    const cfg = config || this.getConfig();
    if (!cfg.totalVolumeIdr || cfg.totalVolumeIdr <= 0) return cfg.rtpPercent;
    return Math.round((cfg.totalPayoutIdr / cfg.totalVolumeIdr) * 1000) / 10;
  },

  loadSeeds(): PlinkoFairSeeds {
    try {
      const raw = localStorage.getItem(PLINKO_SEEDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.clientSeed && parsed.serverSeedHash) {
          return {
            clientSeed: String(parsed.clientSeed),
            serverSeed: String(parsed.serverSeed || randomHex(24)),
            serverSeedHash: String(parsed.serverSeedHash),
            nonce: Math.max(0, Number(parsed.nonce) || 0)
          };
        }
      }
    } catch {
      // ignore
    }
    const serverSeed = randomHex(24);
    const fresh: PlinkoFairSeeds = {
      clientSeed: `rocky_plinko_${randomHex(5)}`,
      serverSeed,
      serverSeedHash: serverSeed,
      nonce: 0
    };
    this.saveSeeds(fresh);
    return fresh;
  },

  async ensureHashedSeeds(): Promise<PlinkoFairSeeds> {
    const cur = this.loadSeeds();
    if (cur.serverSeedHash === cur.serverSeed || cur.serverSeedHash.length !== 64) {
      const hash = await sha256Hex(cur.serverSeed);
      const next = { ...cur, serverSeedHash: hash };
      this.saveSeeds(next);
      return next;
    }
    return cur;
  },

  saveSeeds(seeds: PlinkoFairSeeds): void {
    try {
      localStorage.setItem(PLINKO_SEEDS_KEY, JSON.stringify(seeds));
    } catch {
      // ignore
    }
  },

  async rotateSeeds(customClientSeed?: string): Promise<PlinkoFairSeeds> {
    const serverSeed = randomHex(24);
    const serverSeedHash = await sha256Hex(serverSeed);
    const next: PlinkoFairSeeds = {
      clientSeed: customClientSeed?.trim() || `rocky_plinko_${randomHex(5)}`,
      serverSeed,
      serverSeedHash,
      nonce: 0
    };
    this.saveSeeds(next);
    return next;
  },

  loadHistory(): PlinkoRoundRecord[] {
    try {
      const raw = localStorage.getItem(PLINKO_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveHistory(history: PlinkoRoundRecord[]): void {
    try {
      localStorage.setItem(PLINKO_HISTORY_KEY, JSON.stringify(history.slice(0, 120)));
    } catch {
      // ignore
    }
  },

  async prepareDrop(params: {
    risk: PlinkoRiskLevel;
    rows: PlinkoRows;
    betAmount: number;
    currency: PlinkoCurrencyMode;
    config?: PlinkoConfig | null;
    userOverride?: UserGameRtpOverride | null;
  }): Promise<{
    round: PlinkoRoundRecord;
    nextSeeds: PlinkoFairSeeds;
  }> {
    const cfg = normalizePlinkoConfig(params.config || this.getConfig());
    const seeds = await this.ensureHashedSeeds();
    const nextNonce = seeds.nonce + 1;
    const multTable = getPlinkoMultipliers(params.risk, params.rows, cfg.maxMultiplier);

    const ov = params.userOverride;
    let effectiveMode: ArcadeRtpControlMode = cfg.controlMode;
    let effectiveRtp = cfg.rtpPercent;

    if (ov && ov.controlMode && ov.controlMode !== 'follow_global') {
      effectiveMode = ov.controlMode;
      effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
    } else if (ov && ov.rtpPercent && ov.controlMode === 'auto_rtp') {
      effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
    }

    let directions: ('L' | 'R')[] = [];
    if (effectiveMode === 'force_win') {
      const winBuckets = multTable
        .map((m, idx) => ({ m, idx }))
        .filter(x => x.m >= 1.4);
      const fallbackWin = winBuckets.length > 0 ? winBuckets : multTable.map((m, idx) => ({ m, idx })).filter(x => x.m > 1);
      if (fallbackWin.length > 0) {
        const picked = fallbackWin[Math.floor(Math.random() * fallbackWin.length)];
        directions = shuffleDirections(picked.idx, params.rows);
      }
    } else if (effectiveMode === 'force_lose') {
      const loseBuckets = multTable
        .map((m, idx) => ({ m, idx }))
        .filter(x => x.m < 1);
      if (loseBuckets.length > 0) {
        const picked = loseBuckets[Math.floor(Math.random() * loseBuckets.length)];
        directions = shuffleDirections(picked.idx, params.rows);
      }
    }

    if (directions.length === 0) {
      if (Math.abs(effectiveRtp - 99.0) <= 0.5) {
        for (let i = 0; i < params.rows; i++) {
          directions.push(secureRandomBit() === 1 ? 'R' : 'L');
        }
      } else {
        const targetBucket = sampleCalibratedPlinkoBucket(params.rows, multTable, effectiveRtp);
        directions = shuffleDirections(targetBucket, params.rows);
      }
    }

    const bucketIndex = directions.filter(d => d === 'R').length;
    const multiplier = multTable[bucketIndex] ?? 0;

    const grossPayout = params.betAmount * multiplier;
    const profitPart = Math.max(0, grossPayout - params.betAmount);
    const houseFeeRaw = profitPart > 0 && cfg.houseFeePercent > 0 ? profitPart * (cfg.houseFeePercent / 100) : 0;
    const netPayoutRaw = Math.max(0, grossPayout - houseFeeRaw);

    const payout = roundGameCurrencyAmount(netPayoutRaw, params.currency, params.betAmount);
    const houseFee = roundGameCurrencyAmount(houseFeeRaw, params.currency, params.betAmount);
    const pnl = roundGameCurrencyAmount(payout - params.betAmount, params.currency, params.betAmount);

    const resultHash = await sha256Hex(
      `${seeds.serverSeed}:${seeds.clientSeed}:${nextNonce}:${directions.join('')}`
    );

    const nextSeeds: PlinkoFairSeeds = {
      ...seeds,
      nonce: nextNonce
    };
    this.saveSeeds(nextSeeds);

    const round: PlinkoRoundRecord = {
      id: `plinko_${Date.now()}_${randomHex(3)}`,
      timestamp: Date.now(),
      risk: params.risk,
      rows: params.rows,
      directions,
      bucketIndex,
      multiplier,
      betAmount: params.betAmount,
      payout,
      houseFee,
      pnl,
      currency: params.currency,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
      nonce: nextNonce,
      resultHash
    };

    return { round, nextSeeds };
  }
};
