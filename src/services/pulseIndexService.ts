import { PulseIndexConfig, PulseIndexControlMode, PulseIndexVolatility } from '../types';

export const PULSE_INDEX_CONFIG_STORAGE_KEY = 'baserocky_pulse_index_config_v1';
export const PULSE_INDEX_CONFIG_UPDATED_EVENT = 'pulse-index-config-updated';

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
    rtpPercent: Number.isFinite(rtpRaw) ? clamp(Math.round(rtpRaw * 10) / 10, 10, 110) : 94.0,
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

export function roundPulseCurrency(amount: number, currency: 'IDR' | 'USDT' | 'DEMO', betAmount = 1): number {
  if (!Number.isFinite(amount)) return 0;
  if (currency === 'USDT') {
    const scale = betAmount < 1 ? 10000 : 100;
    return Math.round(amount * scale) / scale;
  }
  return Math.round(amount);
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
  currency: 'IDR' | 'USDT' | 'DEMO';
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
      let strength = 0.45 + 0.55 * progress;
      if (currentRoe < -0.55) strength = 1.35; // strong bust shield
      else if (currentRoe > 0.75) strength = 0.08; // avoid runaway 1000%
      rtpDrift = dirSign * tickScale * strength * waveMod;
    } else if (config.controlMode === 'force_lose') {
      // Steer against player's direction smoothly into loss/bust zone
      let strength = 0.48 + 0.62 * progress;
      if (currentRoe > 0.25) strength = 1.15;
      else if (currentRoe < -0.85) strength = 0.28;
      rtpDrift = -dirSign * tickScale * strength * waveMod;
    } else {
      // auto_rtp: blend theoretical target edge + live actual RTP closed-loop correction
      const targetRtp = clamp(config.rtpPercent, 10, 110);
      const theoreticalBias = (targetRtp - 100) / 100; // -0.90 to +0.10

      let adaptiveBias = 0;
      if (config.totalRounds >= 2 && config.totalVolumeIdr > 0) {
        const actualRtp = (config.totalPayoutIdr / config.totalVolumeIdr) * 100;
        adaptiveBias = clamp((targetRtp - actualRtp) / 100, -0.65, 0.65);
      }

      const blendedBias = clamp(
        theoreticalBias * 0.72 + adaptiveBias * 0.48 + activePos.roundAffinity * 0.35,
        -0.95,
        0.75
      );

      // Moderate drift intensity near expiry & avoid runaway extremes
      let damping = 1.0;
      if (blendedBias < 0 && currentRoe < -0.65) damping = 0.4;
      if (blendedBias > 0 && currentRoe > 0.65) damping = 0.25;
      if (blendedBias < 0 && currentRoe > 0.3 && targetRtp < 75) damping = 1.4;

      rtpDrift = dirSign * tickScale * blendedBias * (0.65 + 0.6 * progress) * damping * waveMod;
    }
  }

  const nextVelocity = prevVelocity * 0.44 + meanPull + shock + rtpDrift;
  const minBound = basePrice * 0.82;
  const maxBound = basePrice * 1.18;
  const nextPrice = clamp(prevPrice + nextVelocity, minBound, maxBound);
  const band = Math.max(basePrice * 0.00024, Math.abs(nextVelocity) * 1.85 + tickScale * 0.9);

  return { nextPrice, nextVelocity, band };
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
  }
};
