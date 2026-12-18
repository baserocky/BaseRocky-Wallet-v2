import { ArcadeRtpControlMode, KenoConfig, UserGameRtpOverride } from '../types';
import { GameBetCurrency, roundGameCurrencyAmount } from './gameWalletBridge';

export type KenoRiskLevel = 'classic' | 'low' | 'medium' | 'high';

export type KenoCurrencyMode = GameBetCurrency;

export interface KenoRoundRecord {
  id: string;
  timestamp: number;
  risk: KenoRiskLevel;
  picks: number[];
  drawn: number[];
  hits: number[];
  hitCount: number;
  multiplier: number;
  betAmount: number;
  payout: number;
  houseFee?: number;
  pnl: number;
  currency: KenoCurrencyMode;
  clientSeed: string;
  serverSeedHash: string;
  nonce: number;
  resultHash: string;
}

export interface KenoFairSeeds {
  clientSeed: string;
  serverSeed: string;
  serverSeedHash: string;
  nonce: number;
}

export const KENO_MAX_NUMBERS = 40;
export const KENO_DRAW_COUNT = 10;
export const KENO_MIN_PICKS = 1;
export const KENO_MAX_PICKS = 10;

export const KENO_CONFIG_STORAGE_KEY = 'baserocky_keno_config_v1';
export const KENO_CONFIG_UPDATED_EVENT = 'keno-config-updated';
export const KENO_MAX_MULTIPLIER_CAP = 1000;

export const DEFAULT_KENO_CONFIG: KenoConfig = {
  enabled: true,
  rtpPercent: 99.0,
  controlMode: 'auto_rtp',
  houseFeePercent: 0,
  maxMultiplier: KENO_MAX_MULTIPLIER_CAP,
  totalRounds: 0,
  totalWins: 0,
  totalLosses: 0,
  totalVolumeIdr: 0,
  totalPayoutIdr: 0,
  updatedAt: 0
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function normalizeKenoConfig(raw?: Partial<KenoConfig> | null): KenoConfig {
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
      ? clamp(Math.round(maxMultRaw), 5, KENO_MAX_MULTIPLIER_CAP)
      : KENO_MAX_MULTIPLIER_CAP,
    totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
    totalWins: Math.max(0, Math.floor(Number(src.totalWins) || 0)),
    totalLosses: Math.max(0, Math.floor(Number(src.totalLosses) || 0)),
    totalVolumeIdr: Math.max(0, Number(src.totalVolumeIdr) || 0),
    totalPayoutIdr: Math.max(0, Number(src.totalPayoutIdr) || 0),
    updatedAt: Number(src.updatedAt) || 0
  };
}

const KENO_HISTORY_KEY = 'baserocky_keno_history_v1';
const KENO_SEEDS_KEY = 'baserocky_keno_seeds_v1';

export const KENO_RISK_OPTIONS: {
  id: KenoRiskLevel;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
}[] = [
  {
    id: 'classic',
    labelId: 'Klasik',
    labelEn: 'Classic',
    descId: 'Seimbang, pembayaran stabil',
    descEn: 'Balanced, steady payouts'
  },
  {
    id: 'low',
    labelId: 'Rendah',
    labelEn: 'Low',
    descId: 'Frekuensi menang lebih sering',
    descEn: 'Higher hit frequency'
  },
  {
    id: 'medium',
    labelId: 'Medium',
    labelEn: 'Medium',
    descId: 'Risiko & hadiah seimbang hingga 1000×',
    descEn: 'Balanced risk & up to 1000×'
  },
  {
    id: 'high',
    labelId: 'Tinggi',
    labelEn: 'High',
    descId: 'Volatilitas tinggi, jackpot hingga 1000×',
    descEn: 'High volatility, up to 1000×'
  }
];

/**
 * Verified 1-40 (10 drawn) Keno payout multiplier tables (~98.8% - 99.0% EV).
 * Key = number of picked spots (1..10), Array index = hit count (0..picks).
 */
export const KENO_PAYOUT_TABLES: Record<KenoRiskLevel, Record<number, number[]>> = {
  classic: {
    1: [0, 3.96],
    2: [0, 1.9, 4.5],
    3: [0, 1.0, 3.1, 10.4],
    4: [0, 0.8, 1.8, 5.0, 22.5],
    5: [0, 0.25, 1.4, 4.1, 16.5, 36],
    6: [0, 0, 1, 3.68, 7, 16.5, 40],
    7: [0, 0, 0.47, 3, 4.5, 14, 31, 60],
    8: [0, 0, 0, 2.2, 4, 13, 22, 55, 70],
    9: [0, 0, 0, 1.55, 3, 8, 15, 44, 60, 85],
    10: [0, 0, 0, 1.4, 2.25, 4.5, 8, 17, 50, 80, 100]
  },
  low: {
    1: [0.7, 1.85],
    2: [0, 2, 3.8],
    3: [0, 1.1, 1.38, 26],
    4: [0, 0, 2.2, 7.9, 90],
    5: [0, 0, 1.5, 4.2, 13, 300],
    6: [0, 0, 1.1, 2, 6.2, 100, 700],
    7: [0, 0, 1.1, 1.6, 3.5, 15, 225, 700],
    8: [0, 0, 1.1, 1.5, 2, 5.5, 39, 100, 800],
    9: [0, 0, 1.1, 1.3, 1.7, 2.5, 7.5, 50, 250, 1000],
    10: [0, 0, 1.1, 1.2, 1.3, 1.8, 3.5, 13, 50, 250, 1000]
  },
  medium: {
    1: [0.4, 2.75],
    2: [0, 1.8, 5.1],
    3: [0, 0, 2.8, 50],
    4: [0, 0, 1.7, 10, 100],
    5: [0, 0, 1.4, 4, 14, 390],
    6: [0, 0, 0, 3, 9, 180, 710],
    7: [0, 0, 0, 2, 7, 30, 400, 800],
    8: [0, 0, 0, 2, 4, 11, 67, 400, 900],
    9: [0, 0, 0, 2, 2.5, 5, 15, 100, 500, 1000],
    10: [0, 0, 0, 1.6, 2, 4, 7, 26, 100, 500, 1000]
  },
  high: {
    1: [0, 3.96],
    2: [0, 0, 17.1],
    3: [0, 0, 0, 81.5],
    4: [0, 0, 0, 10, 259],
    5: [0, 0, 0, 4.5, 48, 450],
    6: [0, 0, 0, 0, 11, 350, 710],
    7: [0, 0, 0, 0, 7, 90, 400, 800],
    8: [0, 0, 0, 0, 5, 20, 270, 600, 900],
    9: [0, 0, 0, 0, 4, 11, 56, 500, 800, 1000],
    10: [0, 0, 0, 0, 3.5, 8, 13, 63, 500, 800, 1000]
  }
};

function combination(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) {
    r = (r * (n - i + 1)) / i;
  }
  return r;
}

const TOTAL_40_C_10 = combination(KENO_MAX_NUMBERS, KENO_DRAW_COUNT);

export function getKenoHitChancePercent(picks: number, hits: number): number {
  if (picks < 1 || picks > 10 || hits < 0 || hits > picks) return 0;
  const ways =
    combination(picks, hits) *
    combination(KENO_MAX_NUMBERS - picks, KENO_DRAW_COUNT - hits);
  return (ways / TOTAL_40_C_10) * 100;
}

export function getKenoMultipliers(
  risk: KenoRiskLevel,
  pickCount: number,
  maxMultiplierCap: number = KENO_MAX_MULTIPLIER_CAP
): number[] {
  const clamped = Math.max(1, Math.min(10, Math.round(pickCount)));
  const base = KENO_PAYOUT_TABLES[risk]?.[clamped] || KENO_PAYOUT_TABLES.medium[clamped];
  const cleanCap = clamp(Number(maxMultiplierCap) || KENO_MAX_MULTIPLIER_CAP, 5, KENO_MAX_MULTIPLIER_CAP);
  if (cleanCap >= KENO_MAX_MULTIPLIER_CAP) return base;
  return base.map(m => (m > cleanCap ? cleanCap : m));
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

export async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0') +
    randomHex(16)
  ).slice(0, 64);
}

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
    let v = 0;
    do {
      crypto.getRandomValues(buf);
      v = buf[0];
    } while (v >= limit);
    return v % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function drawRandomUniqueNumbers(count: number, exclude: number[] = []): number[] {
  const excludedSet = new Set(exclude);
  const pool: number[] = [];
  for (let n = 1; n <= KENO_MAX_NUMBERS; n++) {
    if (!excludedSet.has(n)) pool.push(n);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function formatKenoMultiplier(mult: number): string {
  if (!Number.isFinite(mult) || mult <= 0) return '0.00×';
  if (mult >= 100) return `${Math.round(mult)}×`;
  if (Number.isInteger(mult)) return `${mult}.00×`;
  const str = mult.toFixed(2);
  return `${str}×`;
}

function sampleCalibratedKenoHits(
  pickCount: number,
  multTable: number[],
  targetRtpPercent: number
): number {
  const probs: number[] = [];
  let baseEv = 0;
  for (let h = 0; h <= pickCount; h++) {
    const p = getKenoHitChancePercent(pickCount, h) / 100;
    probs.push(p);
    baseEv += p * (multTable[h] ?? 0);
  }
  const targetEv = clamp(targetRtpPercent / 100, 0.05, 1.1);

  const computeWeighted = (beta: number) => {
    const weights = probs.map((p, h) => {
      const m = Math.max(0.05, multTable[h] ?? 0.05);
      return p * Math.exp(beta * Math.log(m));
    });
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    let ev = 0;
    const norm = weights.map((w, h) => {
      const q = w / sumW;
      ev += q * (multTable[h] ?? 0);
      return q;
    });
    return { norm, ev };
  };

  if (Math.abs(targetEv - baseEv) <= 0.005) {
    const r = Math.random();
    let acc = 0;
    for (let h = 0; h < probs.length; h++) {
      acc += probs[h];
      if (r <= acc) return h;
    }
    return 0;
  }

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
  for (let h = 0; h < best.norm.length; h++) {
    acc += best.norm[h];
    if (r <= acc) return h;
  }
  return best.norm.length - 1;
}

export const kenoService = {
  getConfig(): KenoConfig {
    try {
      const raw = localStorage.getItem(KENO_CONFIG_STORAGE_KEY);
      if (raw) {
        return normalizeKenoConfig(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_KENO_CONFIG };
  },

  saveConfig(cfg: Partial<KenoConfig>): KenoConfig {
    const current = this.getConfig();
    const merged = normalizeKenoConfig({
      ...current,
      ...cfg,
      updatedAt: cfg.updatedAt ?? Date.now()
    });
    try {
      localStorage.setItem(KENO_CONFIG_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent(KENO_CONFIG_UPDATED_EVENT, { detail: merged }));
    } catch {
      // ignore
    }
    return merged;
  },

  getActualRtpPercent(config?: KenoConfig): number {
    const cfg = config || this.getConfig();
    if (!cfg.totalVolumeIdr || cfg.totalVolumeIdr <= 0) return cfg.rtpPercent;
    return Math.round((cfg.totalPayoutIdr / cfg.totalVolumeIdr) * 1000) / 10;
  },

  loadSeeds(): KenoFairSeeds {
    try {
      const raw = localStorage.getItem(KENO_SEEDS_KEY);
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
    const fresh: KenoFairSeeds = {
      clientSeed: `rocky_${randomHex(6)}`,
      serverSeed,
      serverSeedHash: serverSeed, // upgraded asynchronously when rotated/used
      nonce: 0
    };
    this.saveSeeds(fresh);
    return fresh;
  },

  async ensureHashedSeeds(): Promise<KenoFairSeeds> {
    const cur = this.loadSeeds();
    if (cur.serverSeedHash === cur.serverSeed || cur.serverSeedHash.length !== 64) {
      const hash = await sha256Hex(cur.serverSeed);
      const next = { ...cur, serverSeedHash: hash };
      this.saveSeeds(next);
      return next;
    }
    return cur;
  },

  saveSeeds(seeds: KenoFairSeeds): void {
    try {
      localStorage.setItem(KENO_SEEDS_KEY, JSON.stringify(seeds));
    } catch {
      // ignore
    }
  },

  async rotateSeeds(customClientSeed?: string): Promise<KenoFairSeeds> {
    const serverSeed = randomHex(24);
    const serverSeedHash = await sha256Hex(serverSeed);
    const next: KenoFairSeeds = {
      clientSeed: customClientSeed?.trim() || `rocky_${randomHex(6)}`,
      serverSeed,
      serverSeedHash,
      nonce: 0
    };
    this.saveSeeds(next);
    return next;
  },

  loadHistory(): KenoRoundRecord[] {
    try {
      const raw = localStorage.getItem(KENO_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveHistory(history: KenoRoundRecord[]): void {
    try {
      localStorage.setItem(KENO_HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
    } catch {
      // ignore
    }
  },

  async executeRound(params: {
    picks: number[];
    risk: KenoRiskLevel;
    betAmount: number;
    currency: KenoCurrencyMode;
    config?: KenoConfig | null;
    userOverride?: UserGameRtpOverride | null;
  }): Promise<{
    round: KenoRoundRecord;
    nextSeeds: KenoFairSeeds;
  }> {
    const cfg = normalizeKenoConfig(params.config || this.getConfig());
    const picks = [...new Set(params.picks)]
      .filter(n => n >= 1 && n <= KENO_MAX_NUMBERS)
      .sort((a, b) => a - b)
      .slice(0, KENO_MAX_PICKS);

    const seeds = await this.ensureHashedSeeds();
    const nextNonce = seeds.nonce + 1;
    const multTable = getKenoMultipliers(params.risk, picks.length, cfg.maxMultiplier);

    const ov = params.userOverride;
    let effectiveMode: ArcadeRtpControlMode = cfg.controlMode;
    let effectiveRtp = cfg.rtpPercent;

    if (ov && ov.controlMode && ov.controlMode !== 'follow_global') {
      effectiveMode = ov.controlMode;
      effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
    } else if (ov && ov.rtpPercent && ov.controlMode === 'auto_rtp') {
      effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
    }

    let drawn: number[];
    const shufflePool = (arr: number[]) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = secureRandomInt(i + 1);
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    };

    if (effectiveMode === 'force_win') {
      const winningHits = multTable.findIndex(m => m >= 1.5);
      const fallbackHits = winningHits >= 0 ? winningHits : multTable.findIndex(m => m > 1);
      const desiredHits = Math.min(picks.length, Math.max(1, fallbackHits > 0 ? fallbackHits : Math.ceil(picks.length / 2)));
      const forcedPicks = shufflePool(picks).slice(0, desiredHits);
      const fillers = drawRandomUniqueNumbers(KENO_DRAW_COUNT - forcedPicks.length, picks);
      drawn = shufflePool([...forcedPicks, ...fillers]);
    } else if (effectiveMode === 'force_lose') {
      let loseHits = 0;
      let lowestMult = multTable[0] ?? 0;
      for (let h = 0; h < multTable.length; h++) {
        if ((multTable[h] ?? 0) < lowestMult) {
          lowestMult = multTable[h] ?? 0;
          loseHits = h;
        }
      }
      if (loseHits === 0) {
        drawn = drawRandomUniqueNumbers(KENO_DRAW_COUNT, picks);
      } else {
        const forcedPicks = shufflePool(picks).slice(0, loseHits);
        const fillers = drawRandomUniqueNumbers(KENO_DRAW_COUNT - forcedPicks.length, picks);
        drawn = shufflePool([...forcedPicks, ...fillers]);
      }
    } else if (Math.abs(effectiveRtp - 99.0) <= 0.5) {
      drawn = drawRandomUniqueNumbers(KENO_DRAW_COUNT);
    } else {
      const desiredHits = sampleCalibratedKenoHits(picks.length, multTable, effectiveRtp);
      const forcedPicks = shufflePool(picks).slice(0, desiredHits);
      const fillers = drawRandomUniqueNumbers(KENO_DRAW_COUNT - forcedPicks.length, picks);
      drawn = shufflePool([...forcedPicks, ...fillers]);
    }

    const pickSet = new Set(picks);
    const hits = drawn.filter(n => pickSet.has(n)).sort((a, b) => a - b);
    const hitCount = hits.length;
    const multiplier = multTable[hitCount] ?? 0;

    const grossPayout = params.betAmount * multiplier;
    const profitPart = Math.max(0, grossPayout - params.betAmount);
    const houseFeeRaw = profitPart > 0 && cfg.houseFeePercent > 0 ? profitPart * (cfg.houseFeePercent / 100) : 0;
    const netPayoutRaw = Math.max(0, grossPayout - houseFeeRaw);

    const payout = roundGameCurrencyAmount(netPayoutRaw, params.currency, params.betAmount);
    const houseFee = roundGameCurrencyAmount(houseFeeRaw, params.currency, params.betAmount);
    const pnl = roundGameCurrencyAmount(payout - params.betAmount, params.currency, params.betAmount);

    const resultHash = await sha256Hex(
      `${seeds.serverSeed}:${seeds.clientSeed}:${nextNonce}:${drawn.join(',')}`
    );

    const nextSeeds: KenoFairSeeds = {
      ...seeds,
      nonce: nextNonce
    };
    this.saveSeeds(nextSeeds);

    const round: KenoRoundRecord = {
      id: `keno_${Date.now()}_${randomHex(3)}`,
      timestamp: Date.now(),
      risk: params.risk,
      picks,
      drawn,
      hits,
      hitCount,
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
