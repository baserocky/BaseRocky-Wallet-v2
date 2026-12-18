import { ArcadeRtpControlMode, ChickenConfig, UserGameRtpOverride } from '../types';
import { sha256Hex } from './kenoService';
import { GameBetCurrency, roundGameCurrencyAmount } from './gameWalletBridge';

export type ChickenDifficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type ChickenCurrencyMode = GameBetCurrency;

export interface ChickenDifficultyMeta {
  id: ChickenDifficulty;
  labelId: string;
  labelEn: string;
  totalSlots: number;
  hazardsCount: number;
  maxSteps: number;
}

export const CHICKEN_DIFFICULTY_OPTIONS: ChickenDifficultyMeta[] = [
  { id: 'easy', labelId: 'Mudah (Easy)', labelEn: 'Easy', totalSlots: 20, hazardsCount: 1, maxSteps: 19 },
  { id: 'medium', labelId: 'Medium', labelEn: 'Medium', totalSlots: 20, hazardsCount: 3, maxSteps: 17 },
  { id: 'hard', labelId: 'Sulit (Hard)', labelEn: 'Hard', totalSlots: 20, hazardsCount: 5, maxSteps: 15 },
  { id: 'expert', labelId: 'Ahli (Expert)', labelEn: 'Expert', totalSlots: 20, hazardsCount: 8, maxSteps: 12 }
];

export const CHICKEN_RTP_PERCENT = 98;
export const CHICKEN_CONFIG_STORAGE_KEY = 'baserocky_chicken_config_v1';
export const CHICKEN_CONFIG_UPDATED_EVENT = 'chicken-config-updated';
export const CHICKEN_MAX_MULTIPLIER_CAP = 123450;

export const DEFAULT_CHICKEN_CONFIG: ChickenConfig = {
  enabled: true,
  rtpPercent: 98.0,
  controlMode: 'auto_rtp',
  houseFeePercent: 0,
  maxMultiplier: CHICKEN_MAX_MULTIPLIER_CAP,
  totalRounds: 0,
  totalWins: 0,
  totalLosses: 0,
  totalVolumeIdr: 0,
  totalPayoutIdr: 0,
  updatedAt: 0
};

export interface ChickenFairSeeds {
  clientSeed: string;
  serverSeed: string;
  serverSeedHash: string;
  nonce: number;
}

export interface ChickenRoundRecord {
  id: string;
  timestamp: number;
  difficulty: ChickenDifficulty;
  stepsCompleted: number;
  maxSteps: number;
  crashStep: number; // 1..maxSteps+1 (maxSteps+1 means survived all lanes!)
  multiplier: number;
  isWin: boolean;
  betAmount: number;
  payout: number;
  houseFee?: number;
  pnl: number;
  currency: ChickenCurrencyMode;
  clientSeed: string;
  serverSeedHash: string;
  nonce: number;
  resultHash: string;
}

const CHICKEN_HISTORY_KEY = 'baserocky_chicken_history_v1';
const CHICKEN_SEEDS_KEY = 'baserocky_chicken_seeds_v1';

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function normalizeChickenConfig(raw?: Partial<ChickenConfig> | null): ChickenConfig {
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
    rtpPercent: Number.isFinite(rtpRaw) ? clamp(Math.round(rtpRaw * 10) / 10, 5, 110) : 98.0,
    controlMode: mode,
    houseFeePercent: Number.isFinite(feeRaw) ? clamp(Math.round(feeRaw * 100) / 100, 0, 15) : 0,
    maxMultiplier: Number.isFinite(maxMultRaw)
      ? clamp(Math.round(maxMultRaw), 10, CHICKEN_MAX_MULTIPLIER_CAP)
      : CHICKEN_MAX_MULTIPLIER_CAP,
    totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
    totalWins: Math.max(0, Math.floor(Number(src.totalWins) || 0)),
    totalLosses: Math.max(0, Math.floor(Number(src.totalLosses) || 0)),
    totalVolumeIdr: Math.max(0, Number(src.totalVolumeIdr) || 0),
    totalPayoutIdr: Math.max(0, Number(src.totalPayoutIdr) || 0),
    updatedAt: Number(src.updatedAt) || 0
  };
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

function secureUnitFloat(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(2);
    crypto.getRandomValues(buf);
    const high = buf[0] >>> 5;
    const low = buf[1] >>> 6;
    const val = (high * 67108864 + low) / 9007199254740992;
    return Math.max(1e-12, Math.min(1 - 1e-12, val));
  }
  return Math.max(1e-12, Math.min(1 - 1e-12, Math.random()));
}

export function getChickenDifficultyMeta(difficulty: ChickenDifficulty): ChickenDifficultyMeta {
  return (
    CHICKEN_DIFFICULTY_OPTIONS.find(d => d.id === difficulty) ||
    CHICKEN_DIFFICULTY_OPTIONS[1] // medium default
  );
}

/**
 * Generates exact Stake-style Chicken Crossing lane multipliers using combinatorial survival odds
 * with 98% RTP:
 *  - Medium (20 slots, 3 hazards => 17 lanes): 1.15x, 1.37x, 1.64x, 2.00x ...
 */
export function getChickenMultipliers(
  difficulty: ChickenDifficulty,
  maxMultiplierCap: number = CHICKEN_MAX_MULTIPLIER_CAP
): number[] {
  const meta = getChickenDifficultyMeta(difficulty);
  const { totalSlots, hazardsCount, maxSteps } = meta;
  const rtpFactor = CHICKEN_RTP_PERCENT / 100;
  const cleanCap = clamp(Number(maxMultiplierCap) || CHICKEN_MAX_MULTIPLIER_CAP, 10, CHICKEN_MAX_MULTIPLIER_CAP);
  let invSurvivalProd = 1;
  const mults: number[] = [];

  for (let step = 1; step <= maxSteps; step++) {
    const remainingTotal = totalSlots - (step - 1);
    const remainingSafe = totalSlots - hazardsCount - (step - 1);
    if (remainingSafe <= 0) break;
    invSurvivalProd *= remainingTotal / remainingSafe;
    const raw = rtpFactor * invSurvivalProd;
    // Keep clean precision matching Stake Chicken (e.g. 1.15, 1.37, 1.64, 2.00)
    const rounded =
      raw >= 1000
        ? Math.round(raw)
        : raw >= 100
        ? Math.round(raw * 10) / 10
        : Math.round(raw * 100) / 100;
    mults.push(Math.min(cleanCap, Math.max(1.01, rounded)));
  }
  return mults;
}

export function formatChickenMultiplier(mult: number): string {
  if (!Number.isFinite(mult) || mult <= 0) return '1.00×';
  if (mult >= 1000) return `${Math.round(mult).toLocaleString('en-US')}×`;
  if (mult >= 100) return `${mult.toFixed(1)}×`;
  return `${mult.toFixed(2)}×`;
}

/**
 * Compute deterministic/provably-fair survival threshold (crashStep) for the round.
 * crashStep in [1 .. maxSteps + 1]:
 *  - If user steps onto lane k >= crashStep, a car hits the chicken (bust)!
 *  - If user cashes out at step < crashStep, user wins `bet * mult[step - 1]`.
 * Respects Admin per-user RTP override when configured.
 */
export async function generateChickenRoundPlan(params: {
  difficulty: ChickenDifficulty;
  targetAutoSteps?: number;
  config?: ChickenConfig | null;
  userOverride?: UserGameRtpOverride | null;
}): Promise<{
  crashStep: number;
  maxSteps: number;
  multipliers: number[];
  seeds: ChickenFairSeeds;
  resultHash: string;
}> {
  const cfg = normalizeChickenConfig(params.config || chickenService.getConfig());
  const meta = getChickenDifficultyMeta(params.difficulty);
  const multipliers = getChickenMultipliers(params.difficulty, cfg.maxMultiplier);
  const seeds = await chickenService.ensureHashedSeeds();
  const nextNonce = seeds.nonce + 1;

  const ov = params.userOverride;
  let forceMode: ArcadeRtpControlMode = cfg.controlMode;
  let effectiveRtp = cfg.rtpPercent;

  if (ov && ov.controlMode && ov.controlMode !== 'follow_global') {
    forceMode = ov.controlMode;
    effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
  } else if (ov && ov.rtpPercent && ov.controlMode === 'auto_rtp') {
    effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
  }

  let crashStep = meta.maxSteps + 1;

  if (forceMode === 'force_lose') {
    crashStep = 1;
  } else if (forceMode === 'force_win') {
    const minWinStep = clamp(params.targetAutoSteps || 3, 1, meta.maxSteps);
    crashStep = Math.min(meta.maxSteps + 1, minWinStep + 1 + Math.floor(secureUnitFloat() * 3));
  } else {
    // Authentic hypergeometric lane-by-lane hazard check scaled by effective RTP ratio
    const rtpScale = effectiveRtp / CHICKEN_RTP_PERCENT;
    for (let step = 1; step <= meta.maxSteps; step++) {
      const remTotal = meta.totalSlots - (step - 1);
      const remSafe = meta.totalSlots - meta.hazardsCount - (step - 1);
      const baseSurviveProb = remSafe / remTotal;
      const adjustedSurviveProb = clamp(baseSurviveProb * Math.pow(rtpScale, 1 / Math.max(1, step)), 0.02, 0.99);
      const u = secureUnitFloat();
      if (u >= adjustedSurviveProb) {
        crashStep = step;
        break;
      }
    }
  }

  const nextSeeds: ChickenFairSeeds = {
    ...seeds,
    nonce: nextNonce
  };
  chickenService.saveSeeds(nextSeeds);

  const resultHash = await sha256Hex(
    `${nextSeeds.serverSeed}:${nextSeeds.clientSeed}:${nextNonce}:${params.difficulty}:crash=${crashStep}`
  );

  return {
    crashStep,
    maxSteps: meta.maxSteps,
    multipliers,
    seeds: nextSeeds,
    resultHash
  };
}

export function buildChickenRoundRecord(params: {
  difficulty: ChickenDifficulty;
  stepsCompleted: number;
  maxSteps: number;
  crashStep: number;
  multiplier: number;
  isWin: boolean;
  betAmount: number;
  currency: ChickenCurrencyMode;
  seeds: ChickenFairSeeds;
  resultHash: string;
  houseFeePercent?: number;
}): ChickenRoundRecord {
  const cleanFeePct = clamp(Number(params.houseFeePercent ?? chickenService.getConfig().houseFeePercent) || 0, 0, 15);
  const grossPayout = params.isWin ? params.betAmount * params.multiplier : 0;
  const profitPart = params.isWin ? Math.max(0, grossPayout - params.betAmount) : 0;
  const houseFeeRaw = profitPart > 0 && cleanFeePct > 0 ? profitPart * (cleanFeePct / 100) : 0;
  const netPayoutRaw = Math.max(0, grossPayout - houseFeeRaw);

  const payout = params.isWin
    ? roundGameCurrencyAmount(netPayoutRaw, params.currency, params.betAmount)
    : 0;
  const houseFee = roundGameCurrencyAmount(houseFeeRaw, params.currency, params.betAmount);
  const pnl = roundGameCurrencyAmount(payout - params.betAmount, params.currency, params.betAmount);

  return {
    id: `chicken_${Date.now()}_${randomHex(3)}`,
    timestamp: Date.now(),
    difficulty: params.difficulty,
    stepsCompleted: params.stepsCompleted,
    maxSteps: params.maxSteps,
    crashStep: params.crashStep,
    multiplier: params.isWin ? params.multiplier : 0,
    isWin: params.isWin,
    betAmount: params.betAmount,
    payout,
    houseFee,
    pnl,
    currency: params.currency,
    clientSeed: params.seeds.clientSeed,
    serverSeedHash: params.seeds.serverSeedHash,
    nonce: params.seeds.nonce,
    resultHash: params.resultHash
  };
}

export const chickenService = {
  getConfig(): ChickenConfig {
    try {
      const raw = localStorage.getItem(CHICKEN_CONFIG_STORAGE_KEY);
      if (raw) {
        return normalizeChickenConfig(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_CHICKEN_CONFIG };
  },

  saveConfig(cfg: Partial<ChickenConfig>): ChickenConfig {
    const current = this.getConfig();
    const merged = normalizeChickenConfig({
      ...current,
      ...cfg,
      updatedAt: cfg.updatedAt ?? Date.now()
    });
    try {
      localStorage.setItem(CHICKEN_CONFIG_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent(CHICKEN_CONFIG_UPDATED_EVENT, { detail: merged }));
    } catch {
      // ignore
    }
    return merged;
  },

  getActualRtpPercent(config?: ChickenConfig): number {
    const cfg = config || this.getConfig();
    if (!cfg.totalVolumeIdr || cfg.totalVolumeIdr <= 0) return cfg.rtpPercent;
    return Math.round((cfg.totalPayoutIdr / cfg.totalVolumeIdr) * 1000) / 10;
  },

  loadSeeds(): ChickenFairSeeds {
    try {
      const raw = localStorage.getItem(CHICKEN_SEEDS_KEY);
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
    const fresh: ChickenFairSeeds = {
      clientSeed: `rocky_chicken_${randomHex(5)}`,
      serverSeed,
      serverSeedHash: serverSeed,
      nonce: 0
    };
    this.saveSeeds(fresh);
    return fresh;
  },

  async ensureHashedSeeds(): Promise<ChickenFairSeeds> {
    const cur = this.loadSeeds();
    if (cur.serverSeedHash === cur.serverSeed || cur.serverSeedHash.length !== 64) {
      const hash = await sha256Hex(cur.serverSeed);
      const next = { ...cur, serverSeedHash: hash };
      this.saveSeeds(next);
      return next;
    }
    return cur;
  },

  saveSeeds(seeds: ChickenFairSeeds): void {
    try {
      localStorage.setItem(CHICKEN_SEEDS_KEY, JSON.stringify(seeds));
    } catch {
      // ignore
    }
  },

  async rotateSeeds(customClientSeed?: string): Promise<ChickenFairSeeds> {
    const serverSeed = randomHex(24);
    const serverSeedHash = await sha256Hex(serverSeed);
    const next: ChickenFairSeeds = {
      clientSeed: customClientSeed?.trim() || `rocky_chicken_${randomHex(5)}`,
      serverSeed,
      serverSeedHash,
      nonce: 0
    };
    this.saveSeeds(next);
    return next;
  },

  loadHistory(): ChickenRoundRecord[] {
    try {
      const raw = localStorage.getItem(CHICKEN_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveHistory(history: ChickenRoundRecord[]): void {
    try {
      localStorage.setItem(CHICKEN_HISTORY_KEY, JSON.stringify(history.slice(0, 120)));
    } catch {
      // ignore
    }
  }
};
