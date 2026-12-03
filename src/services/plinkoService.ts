import { UserGameRtpOverride } from '../types';
import { sha256Hex } from './kenoService';

export type PlinkoRiskLevel = 'low' | 'medium' | 'high';
export type PlinkoRows = 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16;
export type PlinkoCurrencyMode = 'IDR' | 'USDT' | 'DEMO';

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

export function getPlinkoMultipliers(risk: PlinkoRiskLevel, rows: PlinkoRows): number[] {
  return PLINKO_PAYOUT_TABLES[risk]?.[rows] || PLINKO_PAYOUT_TABLES.low[16];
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

export const plinkoService = {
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
    userOverride?: UserGameRtpOverride | null;
  }): Promise<{
    round: PlinkoRoundRecord;
    nextSeeds: PlinkoFairSeeds;
  }> {
    const seeds = await this.ensureHashedSeeds();
    const nextNonce = seeds.nonce + 1;
    const multTable = getPlinkoMultipliers(params.risk, params.rows);

    let directions: ('L' | 'R')[] = [];
    for (let i = 0; i < params.rows; i++) {
      directions.push(secureRandomBit() === 1 ? 'R' : 'L');
    }

    const ov = params.userOverride;
    if (ov && ov.controlMode && ov.controlMode !== 'follow_global') {
      if (ov.controlMode === 'force_win') {
        const winBuckets = multTable
          .map((m, idx) => ({ m, idx }))
          .filter(x => x.m >= 1.4);
        if (winBuckets.length > 0) {
          const picked = winBuckets[Math.floor(Math.random() * winBuckets.length)];
          directions = shuffleDirections(picked.idx, params.rows);
        }
      } else if (ov.controlMode === 'force_lose') {
        const loseBuckets = multTable
          .map((m, idx) => ({ m, idx }))
          .filter(x => x.m < 1);
        if (loseBuckets.length > 0) {
          const picked = loseBuckets[Math.floor(Math.random() * loseBuckets.length)];
          directions = shuffleDirections(picked.idx, params.rows);
        }
      }
    }

    const bucketIndex = directions.filter(d => d === 'R').length;
    const multiplier = multTable[bucketIndex] ?? 0;

    const rawPayout = params.betAmount * multiplier;
    const payout =
      params.currency === 'USDT'
        ? Math.round(rawPayout * 1000000) / 1000000
        : Math.round(rawPayout);
    const pnl =
      params.currency === 'USDT'
        ? Math.round((payout - params.betAmount) * 1000000) / 1000000
        : Math.round(payout - params.betAmount);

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
