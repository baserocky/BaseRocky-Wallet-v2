import { LimboConfig, LimboControlMode, UserGameRtpOverride } from '../types';
import { sha256Hex } from './kenoService';
import { GameBetCurrency, roundGameCurrencyAmount } from './gameWalletBridge';

export type LimboCurrencyMode = GameBetCurrency;

export interface LimboRoundRecord {
  id: string;
  timestamp: number;
  targetMultiplier: number;
  winChancePercent: number;
  rolledMultiplier: number;
  isWin: boolean;
  betAmount: number;
  payout: number;
  houseFee: number;
  pnl: number;
  currency: LimboCurrencyMode;
  effectiveRtpPercent: number;
  clientSeed: string;
  serverSeedHash: string;
  nonce: number;
  resultHash: string;
}

export interface LimboFairSeeds {
  clientSeed: string;
  serverSeed: string;
  serverSeedHash: string;
  nonce: number;
}

export const LIMBO_MIN_MULTIPLIER = 1.01;
export const LIMBO_MAX_MULTIPLIER_CAP = 1_000_000;

export const LIMBO_CONFIG_STORAGE_KEY = 'baserocky_limbo_config_v1';
export const LIMBO_CONFIG_UPDATED_EVENT = 'limbo-config-updated';
const LIMBO_HISTORY_KEY = 'baserocky_limbo_history_v1';
const LIMBO_SEEDS_KEY = 'baserocky_limbo_seeds_v1';

export const DEFAULT_LIMBO_CONFIG: LimboConfig = {
  enabled: true,
  rtpPercent: 99.0,
  controlMode: 'auto_rtp',
  houseFeePercent: 0,
  maxMultiplier: LIMBO_MAX_MULTIPLIER_CAP,
  totalRounds: 0,
  totalWins: 0,
  totalLosses: 0,
  totalVolumeIdr: 0,
  totalPayoutIdr: 0,
  updatedAt: 0
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function normalizeLimboConfig(raw?: Partial<LimboConfig> | null): LimboConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mode: LimboControlMode =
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
      ? clamp(Math.round(maxMultRaw), 100, LIMBO_MAX_MULTIPLIER_CAP)
      : LIMBO_MAX_MULTIPLIER_CAP,
    totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
    totalWins: Math.max(0, Math.floor(Number(src.totalWins) || 0)),
    totalLosses: Math.max(0, Math.floor(Number(src.totalLosses) || 0)),
    totalVolumeIdr: Math.max(0, Number(src.totalVolumeIdr) || 0),
    totalPayoutIdr: Math.max(0, Number(src.totalPayoutIdr) || 0),
    updatedAt: Number(src.updatedAt) || 0
  };
}

export function clampLimboMultiplier(val: number, maxCap: number = LIMBO_MAX_MULTIPLIER_CAP): number {
  const cleanMax = clamp(Math.round(maxCap || LIMBO_MAX_MULTIPLIER_CAP), LIMBO_MIN_MULTIPLIER, LIMBO_MAX_MULTIPLIER_CAP);
  if (!Number.isFinite(val)) return 2.0;
  return clamp(Math.round(val * 100) / 100, LIMBO_MIN_MULTIPLIER, cleanMax);
}

export function computeLimboWinChancePercent(
  targetMultiplier: number,
  rtpPercent: number = 99.0
): number {
  const cleanTarget = Math.max(LIMBO_MIN_MULTIPLIER, Number(targetMultiplier) || 2.0);
  const cleanRtp = clamp(Number(rtpPercent) || 99.0, 5, 110);
  return clamp(cleanRtp / cleanTarget, 0.000001, 99.5);
}

export function computeLimboTargetFromChance(
  winChancePercent: number,
  rtpPercent: number = 99.0,
  maxCap: number = LIMBO_MAX_MULTIPLIER_CAP
): number {
  const cleanChance = clamp(Number(winChancePercent) || 49.5, 0.000001, 99.5);
  const cleanRtp = clamp(Number(rtpPercent) || 99.0, 5, 110);
  return clampLimboMultiplier(cleanRtp / cleanChance, maxCap);
}

export function formatLimboMultiplier(mult: number): string {
  if (!Number.isFinite(mult) || mult <= 0) return '1.00×';
  if (mult >= 10000) {
    return `${Math.round(mult).toLocaleString('en-US')}×`;
  }
  return `${mult.toFixed(2)}×`;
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
    // Construct 53-bit precision float in (0, 1)
    const high = buf[0] >>> 5; // 27 bits
    const low = buf[1] >>> 6;  // 26 bits
    const val = (high * 67108864 + low) / 9007199254740992;
    return Math.max(1e-12, Math.min(1 - 1e-12, val));
  }
  return Math.max(1e-12, Math.min(1 - 1e-12, Math.random()));
}

export const limboService = {
  getConfig(): LimboConfig {
    try {
      const raw = localStorage.getItem(LIMBO_CONFIG_STORAGE_KEY);
      if (raw) {
        return normalizeLimboConfig(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_LIMBO_CONFIG };
  },

  saveConfig(cfg: Partial<LimboConfig>): LimboConfig {
    const current = this.getConfig();
    const merged = normalizeLimboConfig({
      ...current,
      ...cfg,
      updatedAt: cfg.updatedAt ?? Date.now()
    });
    try {
      localStorage.setItem(LIMBO_CONFIG_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent(LIMBO_CONFIG_UPDATED_EVENT, { detail: merged }));
    } catch {
      // ignore
    }
    return merged;
  },

  getActualRtpPercent(config?: LimboConfig): number {
    const cfg = config || this.getConfig();
    if (!cfg.totalVolumeIdr || cfg.totalVolumeIdr <= 0) return cfg.rtpPercent;
    return Math.round((cfg.totalPayoutIdr / cfg.totalVolumeIdr) * 1000) / 10;
  },

  loadSeeds(): LimboFairSeeds {
    try {
      const raw = localStorage.getItem(LIMBO_SEEDS_KEY);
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
    const fresh: LimboFairSeeds = {
      clientSeed: `rocky_limbo_${randomHex(5)}`,
      serverSeed,
      serverSeedHash: serverSeed,
      nonce: 0
    };
    this.saveSeeds(fresh);
    return fresh;
  },

  async ensureHashedSeeds(): Promise<LimboFairSeeds> {
    const cur = this.loadSeeds();
    if (cur.serverSeedHash === cur.serverSeed || cur.serverSeedHash.length !== 64) {
      const hash = await sha256Hex(cur.serverSeed);
      const next = { ...cur, serverSeedHash: hash };
      this.saveSeeds(next);
      return next;
    }
    return cur;
  },

  saveSeeds(seeds: LimboFairSeeds): void {
    try {
      localStorage.setItem(LIMBO_SEEDS_KEY, JSON.stringify(seeds));
    } catch {
      // ignore
    }
  },

  async rotateSeeds(customClientSeed?: string): Promise<LimboFairSeeds> {
    const serverSeed = randomHex(24);
    const serverSeedHash = await sha256Hex(serverSeed);
    const next: LimboFairSeeds = {
      clientSeed: customClientSeed?.trim() || `rocky_limbo_${randomHex(5)}`,
      serverSeed,
      serverSeedHash,
      nonce: 0
    };
    this.saveSeeds(next);
    return next;
  },

  loadHistory(): LimboRoundRecord[] {
    try {
      const raw = localStorage.getItem(LIMBO_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveHistory(history: LimboRoundRecord[]): void {
    try {
      localStorage.setItem(LIMBO_HISTORY_KEY, JSON.stringify(history.slice(0, 120)));
    } catch {
      // ignore
    }
  },

  async executeRoll(params: {
    targetMultiplier: number;
    betAmount: number;
    currency: LimboCurrencyMode;
    config?: LimboConfig | null;
    userOverride?: UserGameRtpOverride | null;
  }): Promise<{
    round: LimboRoundRecord;
    nextSeeds: LimboFairSeeds;
  }> {
    const cfg = normalizeLimboConfig(params.config || this.getConfig());
    const targetMultiplier = clampLimboMultiplier(params.targetMultiplier, cfg.maxMultiplier);
    const seeds = await this.ensureHashedSeeds();
    const nextNonce = seeds.nonce + 1;

    // Resolve effective control mode & RTP (Per-user override takes priority over global Limbo config)
    const ov = params.userOverride;
    let effectiveMode: LimboControlMode = cfg.controlMode;
    let effectiveRtp = cfg.rtpPercent;

    if (ov && ov.controlMode && ov.controlMode !== 'follow_global') {
      effectiveMode = ov.controlMode;
      effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
    } else if (ov && ov.rtpPercent && ov.controlMode === 'auto_rtp') {
      effectiveRtp = clamp(Number(ov.rtpPercent) || cfg.rtpPercent, 5, 110);
    }

    const winChancePercent = computeLimboWinChancePercent(targetMultiplier, effectiveRtp);
    const winProbability = clamp(winChancePercent / 100, 1e-8, 0.995);

    const uOutcome = secureUnitFloat();
    let isWin = false;
    if (effectiveMode === 'force_win') {
      isWin = true;
    } else if (effectiveMode === 'force_lose') {
      isWin = false;
    } else {
      isWin = uOutcome < winProbability;
    }

    // Generate authentic Pareto-distributed multiplier conditioned on win vs loss
    let rolledMultiplier = 1.0;
    const uMag = secureUnitFloat();

    if (isWin) {
      // Conditional Pareto above targetMultiplier: P(X >= x | X >= T) = T / x
      const minX = targetMultiplier;
      const maxX = Math.max(minX, cfg.maxMultiplier);
      if (minX >= maxX) {
        rolledMultiplier = maxX;
      } else {
        const rawPareto = minX / Math.max(1e-7, 1 - uMag * (1 - minX / maxX));
        rolledMultiplier = clamp(Math.floor(rawPareto * 100) / 100, minX, maxX);
      }
    } else {
      // Sample losing multiplier in [1.00, targetMultiplier - 0.01] following inverse tail shape
      const maxLose = Math.max(1.0, Math.floor((targetMultiplier - 0.01) * 100) / 100);
      if (maxLose <= 1.0) {
        rolledMultiplier = 1.0;
      } else {
        const inv = 1 / (1 - uMag * (1 - 1 / maxLose));
        rolledMultiplier = clamp(Math.floor(inv * 100) / 100, 1.0, maxLose);
      }
    }

    const grossPayout = isWin ? params.betAmount * targetMultiplier : 0;
    const profitPart = isWin ? Math.max(0, grossPayout - params.betAmount) : 0;
    const houseFeeRaw = isWin && cfg.houseFeePercent > 0 ? profitPart * (cfg.houseFeePercent / 100) : 0;
    const netPayoutRaw = Math.max(0, grossPayout - houseFeeRaw);

    const roundMoney = (v: number) =>
      roundGameCurrencyAmount(v, params.currency, params.betAmount);

    const payout = roundMoney(netPayoutRaw);
    const houseFee = roundMoney(houseFeeRaw);
    const pnl = roundMoney(payout - params.betAmount);

    const resultHash = await sha256Hex(
      `${seeds.serverSeed}:${seeds.clientSeed}:${nextNonce}:${targetMultiplier}:${rolledMultiplier}`
    );

    const nextSeeds: LimboFairSeeds = {
      ...seeds,
      nonce: nextNonce
    };
    this.saveSeeds(nextSeeds);

    const round: LimboRoundRecord = {
      id: `limbo_${Date.now()}_${randomHex(3)}`,
      timestamp: Date.now(),
      targetMultiplier,
      winChancePercent,
      rolledMultiplier,
      isWin,
      betAmount: params.betAmount,
      payout,
      houseFee,
      pnl,
      currency: params.currency,
      effectiveRtpPercent: effectiveRtp,
      clientSeed: seeds.clientSeed,
      serverSeedHash: seeds.serverSeedHash,
      nonce: nextNonce,
      resultHash
    };

    return { round, nextSeeds };
  }
};
