import {
  PulseIndexConfig,
  PulseIndexControlMode,
  PulseIndexVolatility,
  UserGameRtpOverride,
  UserRtpControlMode,
  PlayerGameStats,
  PlayerActiveBetInfo,
  PlayerRecentRoundLog,
  LivePlayerActivityRecord,
  LimboConfig,
  PlinkoConfig,
  ChickenConfig,
  KenoConfig,
  SlotEngineConfig
} from '../types';
import { adminFetch, apiFetch } from './adminAuthService';
import {
  LIMBO_CONFIG_STORAGE_KEY,
  LIMBO_CONFIG_UPDATED_EVENT,
  normalizeLimboConfig
} from './limboService';
import {
  PLINKO_CONFIG_STORAGE_KEY,
  PLINKO_CONFIG_UPDATED_EVENT,
  normalizePlinkoConfig
} from './plinkoService';
import {
  CHICKEN_CONFIG_STORAGE_KEY,
  CHICKEN_CONFIG_UPDATED_EVENT,
  normalizeChickenConfig
} from './chickenService';
import {
  KENO_CONFIG_STORAGE_KEY,
  KENO_CONFIG_UPDATED_EVENT,
  normalizeKenoConfig
} from './kenoService';
import {
  SLOT_ENGINE_CONFIG_STORAGE_KEY,
  SLOT_ENGINE_CONFIG_UPDATED_EVENT,
  normalizeSlotEngineConfig
} from './slotEngineService';
import { GameBetCurrency, roundGameCurrencyAmount } from './gameWalletBridge';

export const PULSE_INDEX_CONFIG_STORAGE_KEY = 'baserocky_pulse_index_config_v1';
export const PULSE_INDEX_CONFIG_UPDATED_EVENT = 'pulse-index-config-updated';
export const USER_RTP_OVERRIDES_STORAGE_KEY = 'baserocky_user_rtp_overrides_v1';
export const USER_RTP_OVERRIDES_UPDATED_EVENT = 'user-rtp-overrides-updated';

export const DEFAULT_PULSE_INDEX_CONFIG: PulseIndexConfig = {
  enabled: true,
  rtpPercent: 94.0,
  controlMode: 'auto_rtp',
  volatilityLevel: 'normal',
  houseFeePercent: 0,
  maxLeverage: 500,
  maxPayoutMultiplier: 10,
  totalRounds: 0,
  totalWins: 0,
  totalLosses: 0,
  totalVolumeIdr: 0,
  totalPayoutIdr: 0,
  updatedAt: 0
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function normalizePulseIndexConfig(raw?: Partial<PulseIndexConfig> | null): PulseIndexConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mode: PulseIndexControlMode =
    src.controlMode === 'force_win' || src.controlMode === 'force_lose' || src.controlMode === 'auto_rtp'
      ? src.controlMode
      : 'auto_rtp';
  const vol: PulseIndexVolatility =
    src.volatilityLevel === 'low' || src.volatilityLevel === 'normal' || src.volatilityLevel === 'high'
      ? src.volatilityLevel
      : 'normal';

  const rtpRaw = Number(src.rtpPercent);
  const feeRaw = Number(src.houseFeePercent);
  const maxLevRaw = Number(src.maxLeverage);
  const maxPayRaw = Number(src.maxPayoutMultiplier);

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : true,
    rtpPercent: Number.isFinite(rtpRaw) ? clamp(Math.round(rtpRaw * 10) / 10, 5, 110) : 94.0,
    controlMode: mode,
    volatilityLevel: vol,
    houseFeePercent: Number.isFinite(feeRaw) ? clamp(Math.round(feeRaw * 100) / 100, 0, 15) : 0,
    maxLeverage: Number.isFinite(maxLevRaw) ? clamp(Math.round(maxLevRaw / 10) * 10, 50, 500) : 500,
    maxPayoutMultiplier: Number.isFinite(maxPayRaw) ? clamp(Math.round(maxPayRaw * 10) / 10, 2, 50) : 10,
    totalRounds: Math.max(0, Math.floor(Number(src.totalRounds) || 0)),
    totalWins: Math.max(0, Math.floor(Number(src.totalWins) || 0)),
    totalLosses: Math.max(0, Math.floor(Number(src.totalLosses) || 0)),
    totalVolumeIdr: Math.max(0, Number(src.totalVolumeIdr) || 0),
    totalPayoutIdr: Math.max(0, Number(src.totalPayoutIdr) || 0),
    updatedAt: Number(src.updatedAt) || 0
  };
}

const normalizeUserControlMode = (val: unknown, fallback: UserRtpControlMode = 'follow_global'): UserRtpControlMode => {
  return val === 'auto_rtp' || val === 'force_win' || val === 'force_lose' || val === 'follow_global'
    ? val
    : fallback;
};

export function normalizeUserRtpOverride(
  walletAddress: string,
  raw?: Partial<UserGameRtpOverride> | null
): UserGameRtpOverride {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanAddr = String(src.walletAddress || walletAddress || '').trim();
  const rtpRaw = Number(src.rtpPercent);
  const slotRtpRaw = Number(src.slotRtpPercent);

  return {
    walletAddress: cleanAddr,
    label: typeof src.label === 'string' ? src.label.trim().slice(0, 48) : undefined,
    controlMode: normalizeUserControlMode(src.controlMode, 'follow_global'),
    rtpPercent: Number.isFinite(rtpRaw) ? clamp(Math.round(rtpRaw * 10) / 10, 5, 110) : 94.0,
    slotControlMode: src.slotControlMode ? normalizeUserControlMode(src.slotControlMode, 'follow_global') : undefined,
    slotRtpPercent: Number.isFinite(slotRtpRaw) ? clamp(Math.round(slotRtpRaw * 10) / 10, 5, 110) : undefined,
    isBlocked: Boolean(src.isBlocked),
    note: typeof src.note === 'string' ? src.note.trim().slice(0, 140) : undefined,
    updatedAt: Number(src.updatedAt) || Date.now()
  };
}

export function normalizeUserRtpOverridesMap(
  raw?: Record<string, Partial<UserGameRtpOverride>> | null
): Record<string, UserGameRtpOverride> {
  const out: Record<string, UserGameRtpOverride> = {};
  if (!raw || typeof raw !== 'object') return out;
  Object.entries(raw).forEach(([key, val]) => {
    const normKey = String(val?.walletAddress || key || '').trim().toLowerCase();
    if (!normKey) return;
    out[normKey] = normalizeUserRtpOverride(val?.walletAddress || key, val);
  });
  return out;
}

export function roundPulseCurrency(amount: number, currency: GameBetCurrency | string, betAmount = 1): number {
  return roundGameCurrencyAmount(amount, currency, betAmount);
}

export function computePulseBustMovePct(leverage: number): number {
  return 100 / Math.max(1, leverage);
}

export function computePulseBustPrice(
  entryPrice: number,
  direction: 'up' | 'down',
  leverage: number
): number {
  const safeEntry = Math.max(0.0001, entryPrice);
  const bustRatio = 1 / Math.max(1, leverage);
  return direction === 'up' ? safeEntry * (1 - bustRatio) : safeEntry * (1 + bustRatio);
}

export interface PulseRoeEvaluation {
  rawMovePct: number;
  roe: number;
  roePct: number;
  isBust: boolean;
  grossPayout: number;
  houseFee: number;
  finalPayout: number;
  pnl: number;
}

export function computePulseRoeAndPayout(params: {
  direction: 'up' | 'down';
  entryPrice: number;
  currentPrice: number;
  betAmount: number;
  leverage: number;
  houseFeePercent: number;
  maxPayoutMultiplier: number;
  currency: GameBetCurrency | string;
  forceBust?: boolean;
}): PulseRoeEvaluation {
  const {
    direction,
    entryPrice,
    currentPrice,
    betAmount,
    leverage,
    houseFeePercent,
    maxPayoutMultiplier,
    currency,
    forceBust
  } = params;

  const safeEntry = Math.max(0.0001, entryPrice);
  const safeLev = Math.max(1, leverage);
  const bustPrice = computePulseBustPrice(safeEntry, direction, safeLev);

  const rawMove =
    direction === 'up'
      ? (currentPrice - safeEntry) / safeEntry
      : (safeEntry - currentPrice) / safeEntry;
  const rawRoe = rawMove * safeLev;

  const hitBust =
    Boolean(forceBust) ||
    rawRoe <= -1 ||
    (direction === 'up' && currentPrice <= bustPrice) ||
    (direction === 'down' && currentPrice >= bustPrice);

  if (hitBust) {
    return {
      rawMovePct: -100 / safeLev,
      roe: -1,
      roePct: -100,
      isBust: true,
      grossPayout: 0,
      houseFee: 0,
      finalPayout: 0,
      pnl: roundPulseCurrency(-betAmount, currency, betAmount)
    };
  }

  const maxRoe = Math.max(0.5, (Number.isFinite(maxPayoutMultiplier) ? maxPayoutMultiplier : 10) - 1);
  const cappedRoe = clamp(rawRoe, -1, maxRoe);
  const grossPayout = Math.max(0, betAmount * (1 + cappedRoe));
  const profit = Math.max(0, grossPayout - betAmount);
  const feeRate = clamp(Number.isFinite(houseFeePercent) ? houseFeePercent : 0, 0, 25) / 100;
  const houseFee = profit * feeRate;
  const netPayoutRaw = Math.max(0, grossPayout - houseFee);
  const finalPayout = roundPulseCurrency(netPayoutRaw, currency, betAmount);
  const pnl = roundPulseCurrency(finalPayout - betAmount, currency, betAmount);

  return {
    rawMovePct: rawMove * 100,
    roe: cappedRoe,
    roePct: cappedRoe * 100,
    isBust: false,
    grossPayout,
    houseFee,
    finalPayout,
    pnl
  };
}

export function computeTimeframeTickScale(
  basePrice: number,
  durationSeconds: number,
  volatilityLevel: PulseIndexVolatility
): number {
  const safeDuration = Math.max(10, durationSeconds);
  const ticksInRound = safeDuration / 0.28; // ~280ms avg tick interval
  const volMult = volatilityLevel === 'low' ? 0.68 : volatilityLevel === 'high' ? 1.42 : 1.0;
  // Target ~0.22% round RMS price excursion adjusted for AR(1) momentum (~1.6x amplification)
  const roundTargetSigma = 0.0022 * volMult;
  return (basePrice * roundTargetSigma) / (1.6 * Math.sqrt(ticksInRound));
}

// Smooth Gaussian-like sample in [-1, 1] using sum of 3 uniforms (Irwin-Hall) to eliminate unrealistic uniform spikes
function sampleSmoothNormal(): number {
  return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
}

export interface BiasedTickParams {
  basePrice: number;
  prevPrice: number;
  prevVelocity: number;
  durationSeconds: number;
  config: PulseIndexConfig;
  activePos?: {
    direction: 'up' | 'down';
    entryPrice: number;
    leverage: number;
    startedAt: number;
    settleAt: number;
    roundAffinity: number; // [-0.16, 0.16] per-round natural variance
  } | null;
}

export function computeBiasedTickDelta(params: BiasedTickParams): {
  nextPrice: number;
  nextVelocity: number;
  band: number;
} {
  const { basePrice, prevPrice, prevVelocity, durationSeconds, config, activePos } = params;
  const tickScale = computeTimeframeTickScale(basePrice, durationSeconds, config.volatilityLevel);
  const shock = sampleSmoothNormal() * tickScale;

  // Gentle mean pull keeps the index anchored near basePrice over long sessions
  const meanPull = (basePrice - prevPrice) * 0.012;
  let rtpDrift = 0;

  if (activePos) {
    const dirSign = activePos.direction === 'up' ? 1 : -1;
    const totalMs = Math.max(1000, activePos.settleAt - activePos.startedAt);
    const elapsedMs = Math.max(0, Date.now() - activePos.startedAt);
    const progress = clamp(elapsedMs / totalMs, 0, 1);

    const safeEntry = Math.max(0.0001, activePos.entryPrice);
    const currentRoe = ((prevPrice - safeEntry) / safeEntry) * dirSign * Math.max(1, activePos.leverage);

    // Subtle sinusoidal ripple keeps trajectory organic even under force modes
    const waveMod = 0.78 + 0.35 * Math.sin(progress * Math.PI * 5.2 + activePos.roundAffinity * 12);

    if (config.controlMode === 'force_win') {
      // Steer strongly into profit and defend against bust while preserving natural wiggle
      let strength = 0.55 + 0.75 * progress;
      if (currentRoe < -0.45) strength = 1.65; // strong bust shield & recovery
      else if (currentRoe <= 0.05 && progress > 0.55) strength = 1.45; // ensure end in profit
      else if (currentRoe > 0.85) strength = 0.08; // avoid runaway 1000%
      rtpDrift = dirSign * tickScale * strength * waveMod;
    } else if (config.controlMode === 'force_lose') {
      // Steer against player's direction smoothly into loss/bust zone
      let strength = 0.58 + 0.82 * progress;
      if (currentRoe > 0.15) strength = 1.45 + 0.45 * progress;
      else if (currentRoe >= -0.05 && progress > 0.55) strength = 1.55; // ensure round closes negative
      else if (currentRoe < -0.9) strength = 0.32;
      rtpDrift = -dirSign * tickScale * strength * waveMod;
    } else {
      // auto_rtp: blend theoretical target edge + live actual RTP closed-loop correction
      const targetRtp = clamp(config.rtpPercent, 5, 110);
      const theoreticalBias = (targetRtp - 100) / 100; // -0.95 to +0.10

      let adaptiveBias = 0;
      if (config.totalRounds >= 1 && config.totalVolumeIdr > 0) {
        const actualRtp = (config.totalPayoutIdr / config.totalVolumeIdr) * 100;
        adaptiveBias = clamp((targetRtp - actualRtp) / 100, -0.75, 0.75);
      }

      const blendedBias = clamp(
        theoreticalBias * 0.74 + adaptiveBias * 0.52 + activePos.roundAffinity * 0.3,
        -1.05,
        0.82
      );

      // Moderate drift intensity near expiry & avoid runaway extremes
      let damping = 1.0;
      if (blendedBias < 0 && currentRoe < -0.68) damping = 0.42;
      if (blendedBias > 0 && currentRoe > 0.65) damping = 0.25;
      if (blendedBias < 0 && currentRoe > 0.2 && targetRtp < 75) damping = 1.45;

      rtpDrift = dirSign * tickScale * blendedBias * (0.65 + 0.65 * progress) * damping * waveMod;
    }
  }

  const nextVelocity = prevVelocity * 0.44 + meanPull + shock + rtpDrift;
  const minBound = basePrice * 0.82;
  const maxBound = basePrice * 1.18;
  const nextPrice = clamp(prevPrice + nextVelocity, minBound, maxBound);
  const band = Math.max(basePrice * 0.00024, Math.abs(nextVelocity) * 1.85 + tickScale * 0.9);

  return { nextPrice, nextVelocity, band };
}

export function resolveEffectivePulseConfig(params: {
  globalConfig: PulseIndexConfig;
  userAddress?: string;
  userOverride?: UserGameRtpOverride | null;
  userStats?: PlayerGameStats | null;
}): {
  effectiveConfig: PulseIndexConfig;
  userOverride: UserGameRtpOverride | null;
  isBlocked: boolean;
} {
  const { globalConfig, userAddress, userStats } = params;
  const override =
    params.userOverride !== undefined
      ? params.userOverride
      : userAddress
      ? pulseIndexService.getUserRtpOverride(userAddress)
      : null;

  if (!override) {
    return { effectiveConfig: globalConfig, userOverride: null, isBlocked: false };
  }

  const isBlocked = Boolean(override.isBlocked);
  if (override.controlMode === 'follow_global') {
    return { effectiveConfig: globalConfig, userOverride: override, isBlocked };
  }

  const effectiveConfig: PulseIndexConfig = normalizePulseIndexConfig({
    ...globalConfig,
    controlMode: override.controlMode,
    rtpPercent: override.rtpPercent,
    // Feed user's own stats into closed-loop auto_rtp so per-user RTP converges accurately!
    ...(userStats && userStats.totalRounds > 0
      ? {
          totalRounds: userStats.totalRounds,
          totalWins: userStats.totalWins,
          totalLosses: userStats.totalLosses,
          totalVolumeIdr: userStats.totalVolumeIdr,
          totalPayoutIdr: userStats.totalPayoutIdr
        }
      : {})
  });

  return { effectiveConfig, userOverride: override, isBlocked };
}

export interface AdminPlayersResponse {
  success: boolean;
  players: LivePlayerActivityRecord[];
  userRtpOverrides: Record<string, UserGameRtpOverride>;
  summary: {
    activePlayingCount: number;
    onlineCount: number;
    totalTrackedPlayers: number;
    totalVolumeIdr: number;
    totalPayoutIdr: number;
    houseProfitIdr: number;
  };
  serverTime: number;
}

export const pulseIndexService = {
  getConfig(): PulseIndexConfig {
    try {
      const raw = localStorage.getItem(PULSE_INDEX_CONFIG_STORAGE_KEY);
      if (raw) {
        return normalizePulseIndexConfig(JSON.parse(raw));
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEFAULT_PULSE_INDEX_CONFIG };
  },

  saveConfig(patch: Partial<PulseIndexConfig>): PulseIndexConfig {
    const current = this.getConfig();
    const updated = normalizePulseIndexConfig({
      ...current,
      ...patch,
      updatedAt: patch.updatedAt ?? Date.now()
    });
    try {
      localStorage.setItem(PULSE_INDEX_CONFIG_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent(PULSE_INDEX_CONFIG_UPDATED_EVENT, { detail: updated }));
    } catch {
      // ignore storage errors
    }
    return updated;
  },

  getUserRtpOverrides(): Record<string, UserGameRtpOverride> {
    try {
      const raw = localStorage.getItem(USER_RTP_OVERRIDES_STORAGE_KEY);
      if (raw) {
        return normalizeUserRtpOverridesMap(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return {};
  },

  getUserRtpOverride(userAddress?: string): UserGameRtpOverride | null {
    if (!userAddress) return null;
    const map = this.getUserRtpOverrides();
    return map[userAddress.trim().toLowerCase()] || null;
  },

  saveUserRtpOverrides(overrides: Record<string, Partial<UserGameRtpOverride>>): Record<string, UserGameRtpOverride> {
    const normalized = normalizeUserRtpOverridesMap(overrides);
    try {
      const json = JSON.stringify(normalized);
      if (localStorage.getItem(USER_RTP_OVERRIDES_STORAGE_KEY) !== json) {
        localStorage.setItem(USER_RTP_OVERRIDES_STORAGE_KEY, json);
        window.dispatchEvent(new CustomEvent(USER_RTP_OVERRIDES_UPDATED_EVENT, { detail: normalized }));
      }
    } catch {
      // ignore
    }
    return normalized;
  },

  upsertLocalUserRtpOverride(override: UserGameRtpOverride): Record<string, UserGameRtpOverride> {
    const map = this.getUserRtpOverrides();
    const key = override.walletAddress.trim().toLowerCase();
    if (!key) return map;
    const next = {
      ...map,
      [key]: normalizeUserRtpOverride(override.walletAddress, override)
    };
    return this.saveUserRtpOverrides(next);
  },

  recordRoundOutcome(params: { betIdr: number; payoutIdr: number; isWin: boolean }): PulseIndexConfig {
    const current = this.getConfig();
    const updated = normalizePulseIndexConfig({
      ...current,
      totalRounds: current.totalRounds + 1,
      totalWins: current.totalWins + (params.isWin ? 1 : 0),
      totalLosses: current.totalLosses + (params.isWin ? 0 : 1),
      totalVolumeIdr: current.totalVolumeIdr + Math.max(0, params.betIdr),
      totalPayoutIdr: current.totalPayoutIdr + Math.max(0, params.payoutIdr),
      updatedAt: current.updatedAt
    });
    try {
      localStorage.setItem(PULSE_INDEX_CONFIG_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent(PULSE_INDEX_CONFIG_UPDATED_EVENT, { detail: updated }));
    } catch {
      // ignore
    }
    return updated;
  },

  resetStats(): PulseIndexConfig {
    return this.saveConfig({
      totalRounds: 0,
      totalWins: 0,
      totalLosses: 0,
      totalVolumeIdr: 0,
      totalPayoutIdr: 0,
      updatedAt: Date.now()
    });
  },

  getActualRtpPercent(config?: PulseIndexConfig): number {
    const cfg = config || this.getConfig();
    if (!cfg.totalVolumeIdr || cfg.totalVolumeIdr <= 0) return cfg.rtpPercent;
    return Math.round((cfg.totalPayoutIdr / cfg.totalVolumeIdr) * 1000) / 10;
  },

  async reportGameActivity(payload: {
    userAddress: string;
    gameType: 'pulse_index' | 'slot_machine' | 'keno' | 'plinko' | 'limbo' | 'chicken' | 'hilo';
    event: 'heartbeat' | 'bet_open' | 'bet_settle' | 'slot_spin' | 'keno_draw' | 'plinko_drop' | 'limbo_roll' | 'chicken_round' | 'hilo_round' | 'idle';
    activeBet?: PlayerActiveBetInfo | null;
    settledRound?: PlayerRecentRoundLog & {
      volumeIdr?: number;
      payoutIdr?: number;
      networkId?: string;
      houseFee?: number;
      lostAssets?: Array<{ networkId: string; symbol: string; tokenAmount: number; usdValue?: number }>;
      onChainTreasuryTxHash?: string;
    };
  }): Promise<{
    userOverride: UserGameRtpOverride | null;
    userStats: PlayerGameStats | null;
    pulseIndexConfig?: PulseIndexConfig;
    limboConfig?: LimboConfig;
    plinkoConfig?: PlinkoConfig;
    chickenConfig?: ChickenConfig;
    kenoConfig?: KenoConfig;
    slotEngineConfig?: SlotEngineConfig;
    treasuryCreditInfo?: {
      address: string;
      networkId: string;
      symbol: string;
      creditedAmount: number;
      newBalance: string;
    } | null;
    treasuryCredits?: Array<{
      address: string;
      networkId: string;
      symbol: string;
      creditedAmount: number;
      newBalance: string;
    }>;
  } | null> {
    if (!payload.userAddress) return null;
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 3500) : null;
      const res = await apiFetch('/api/games/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      }).finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.success) return null;

      if (data.pulseIndexConfig && typeof data.pulseIndexConfig === 'object') {
        const normalized = normalizePulseIndexConfig(data.pulseIndexConfig);
        localStorage.setItem(PULSE_INDEX_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
        window.dispatchEvent(new CustomEvent(PULSE_INDEX_CONFIG_UPDATED_EVENT, { detail: normalized }));
      }
      if (data.limboConfig && typeof data.limboConfig === 'object') {
        const normalizedLimbo = normalizeLimboConfig(data.limboConfig);
        localStorage.setItem(LIMBO_CONFIG_STORAGE_KEY, JSON.stringify(normalizedLimbo));
        window.dispatchEvent(new CustomEvent(LIMBO_CONFIG_UPDATED_EVENT, { detail: normalizedLimbo }));
      }
      if (data.plinkoConfig && typeof data.plinkoConfig === 'object') {
        const normalizedPlinko = normalizePlinkoConfig(data.plinkoConfig);
        localStorage.setItem(PLINKO_CONFIG_STORAGE_KEY, JSON.stringify(normalizedPlinko));
        window.dispatchEvent(new CustomEvent(PLINKO_CONFIG_UPDATED_EVENT, { detail: normalizedPlinko }));
      }
      if (data.chickenConfig && typeof data.chickenConfig === 'object') {
        const normalizedChicken = normalizeChickenConfig(data.chickenConfig);
        localStorage.setItem(CHICKEN_CONFIG_STORAGE_KEY, JSON.stringify(normalizedChicken));
        window.dispatchEvent(new CustomEvent(CHICKEN_CONFIG_UPDATED_EVENT, { detail: normalizedChicken }));
      }
      if (data.kenoConfig && typeof data.kenoConfig === 'object') {
        const normalizedKeno = normalizeKenoConfig(data.kenoConfig);
        localStorage.setItem(KENO_CONFIG_STORAGE_KEY, JSON.stringify(normalizedKeno));
        window.dispatchEvent(new CustomEvent(KENO_CONFIG_UPDATED_EVENT, { detail: normalizedKeno }));
      }
      if (data.slotEngineConfig && typeof data.slotEngineConfig === 'object') {
        const normalizedSlot = normalizeSlotEngineConfig(data.slotEngineConfig);
        localStorage.setItem(SLOT_ENGINE_CONFIG_STORAGE_KEY, JSON.stringify(normalizedSlot));
        window.dispatchEvent(new CustomEvent(SLOT_ENGINE_CONFIG_UPDATED_EVENT, { detail: normalizedSlot }));
      }
      const normalizedOverride = data.userOverride
        ? normalizeUserRtpOverride(payload.userAddress, data.userOverride)
        : null;
      const curMap = this.getUserRtpOverrides();
      const key = payload.userAddress.trim().toLowerCase();
      if (normalizedOverride) {
        this.saveUserRtpOverrides({ ...curMap, [key]: normalizedOverride });
      } else if (curMap[key]) {
        const { [key]: _removed, ...rest } = curMap;
        this.saveUserRtpOverrides(rest);
      }

      const creditList: Array<{
        address: string;
        networkId: string;
        symbol: string;
        creditedAmount: number;
        newBalance: string;
      }> = Array.isArray(data.treasuryCredits) && data.treasuryCredits.length > 0
        ? data.treasuryCredits
        : data.treasuryCreditInfo && data.treasuryCreditInfo.address && data.treasuryCreditInfo.newBalance !== undefined
        ? [data.treasuryCreditInfo]
        : [];

      if (creditList.length > 0) {
        try {
          const STORAGE_BAL_KEY = 'baserocky_balances_v2';
          const rawBal = localStorage.getItem(STORAGE_BAL_KEY);
          const parsedBal: Record<string, any> = rawBal ? JSON.parse(rawBal) : {};

          creditList.forEach((info) => {
            if (!info?.address || info.newBalance === undefined) return;
            const addrVariants = new Set<string>([
              info.address,
              info.address.toLowerCase()
            ]);
            Object.keys(parsedBal).forEach(existingKey => {
              if (existingKey.toLowerCase() === info.address.toLowerCase()) {
                addrVariants.add(existingKey);
              }
            });
            const upperSym = String(info.symbol || 'IDR').toUpperCase();
            addrVariants.forEach(variant => {
              if (!parsedBal[variant] || typeof parsedBal[variant] !== 'object') parsedBal[variant] = {};
              if (!parsedBal[variant][info.networkId] || typeof parsedBal[variant][info.networkId] !== 'object') {
                parsedBal[variant][info.networkId] = {};
              }
              parsedBal[variant][info.networkId][upperSym] = String(info.newBalance);
            });
            window.dispatchEvent(new CustomEvent('baserocky_balances_updated', {
              detail: {
                account: info.address,
                networkId: info.networkId,
                symbol: upperSym,
                balance: String(info.newBalance)
              }
            }));
          });

          localStorage.setItem(STORAGE_BAL_KEY, JSON.stringify(parsedBal));
        } catch {
          // ignore local balance sync errors
        }
      }

      return {
        userOverride: normalizedOverride,
        userStats: data.userStats || null,
        pulseIndexConfig: data.pulseIndexConfig ? normalizePulseIndexConfig(data.pulseIndexConfig) : undefined,
        limboConfig: data.limboConfig ? normalizeLimboConfig(data.limboConfig) : undefined,
        plinkoConfig: data.plinkoConfig ? normalizePlinkoConfig(data.plinkoConfig) : undefined,
        chickenConfig: data.chickenConfig ? normalizeChickenConfig(data.chickenConfig) : undefined,
        kenoConfig: data.kenoConfig ? normalizeKenoConfig(data.kenoConfig) : undefined,
        slotEngineConfig: data.slotEngineConfig ? normalizeSlotEngineConfig(data.slotEngineConfig) : undefined,
        treasuryCreditInfo: data.treasuryCreditInfo || null,
        treasuryCredits: creditList
      };
    } catch {
      return null;
    }
  },

  async fetchAdminPlayers(): Promise<AdminPlayersResponse | null> {
    try {
      const res = await adminFetch(`/api/admin/players?_t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.success) return null;
      if (data.userRtpOverrides && typeof data.userRtpOverrides === 'object') {
        this.saveUserRtpOverrides(data.userRtpOverrides);
      }
      return data as AdminPlayersResponse;
    } catch {
      return null;
    }
  },

  async saveAdminUserRtpOverride(params: {
    walletAddress: string;
    action?: 'upsert' | 'delete' | 'reset_stats';
    override?: Partial<UserGameRtpOverride>;
  }): Promise<{
    success: boolean;
    override: UserGameRtpOverride | null;
    userRtpOverrides: Record<string, UserGameRtpOverride>;
  } | null> {
    try {
      const res = await adminFetch('/api/admin/user-rtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.success) return null;
      if (data.userRtpOverrides && typeof data.userRtpOverrides === 'object') {
        this.saveUserRtpOverrides(data.userRtpOverrides);
      }
      return data;
    } catch {
      return null;
    }
  }
};

