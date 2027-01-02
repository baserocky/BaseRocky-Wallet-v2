import {
  SlotEngineConfig,
  SlotSpinResult,
  SlotGameMode,
  SlotControlMode,
  SlotGameOverrideConfig,
  MultiplierOrb,
  TumbleWinStep,
  UserGameRtpOverride,
  PlayerGameStats
} from '../types';
import { pulseIndexService } from './pulseIndexService';

export interface RockySymbolDef {
  id: string;
  name: string;
  emoji: string;
  category: 'scatter' | 'high' | 'gem';
  color: string;
  bgGradient: string;
  // Paytable for >=8, >=10, >=12 symbols anywhere on 6x5 grid
  pay8: number;
  pay10: number;
  pay12: number;
}

export const ROCKY_SLOT_SYMBOLS: RockySymbolDef[] = [
  {
    id: 'SCATTER',
    name: 'Rocky Scatter Mahkota 3D',
    emoji: '👑',
    category: 'scatter',
    color: '#facc15',
    bgGradient: 'from-amber-500 to-yellow-600',
    pay8: 3, // 4 scatters = 3x + 15 Free Spins, 5 = 5x, 6 = 100x
    pay10: 5,
    pay12: 100
  },
  {
    id: 'ROCKY_PUP',
    name: 'Rocky Eco Hero 3D',
    emoji: '🐶',
    category: 'high',
    color: '#10b981',
    bgGradient: 'from-emerald-500 to-teal-700',
    pay8: 10,
    pay10: 25,
    pay12: 50
  },
  {
    id: 'CHASE',
    name: 'Chase Police Officer 3D',
    emoji: '👮‍♂️',
    category: 'high',
    color: '#3b82f6',
    bgGradient: 'from-blue-600 to-indigo-800',
    pay8: 5,
    pay10: 15,
    pay12: 30
  },
  {
    id: 'MARSHALL',
    name: 'Marshall Firefighter 3D',
    emoji: '🚒',
    category: 'high',
    color: '#ef4444',
    bgGradient: 'from-red-500 to-rose-700',
    pay8: 3,
    pay10: 10,
    pay12: 25
  },
  {
    id: 'SKYE',
    name: 'Skye Flying Aviator 3D',
    emoji: '🚁',
    category: 'high',
    color: '#ec4899',
    bgGradient: 'from-pink-500 to-fuchsia-700',
    pay8: 2.5,
    pay10: 8,
    pay12: 20
  },
  {
    id: 'RUBBLE',
    name: 'Rubble Construction 3D',
    emoji: '🚜',
    category: 'high',
    color: '#eab308',
    bgGradient: 'from-amber-400 to-yellow-600',
    pay8: 2,
    pay10: 5,
    pay12: 15
  },
  {
    id: 'CROWN',
    name: 'Mahkota Royal Eco 3D',
    emoji: '👑',
    category: 'high',
    color: '#eab308',
    bgGradient: 'from-yellow-500 to-amber-700',
    pay8: 1.5,
    pay10: 3,
    pay12: 12
  },
  {
    id: 'ROCKY_BELT',
    name: 'Sabuk Perkakas Eco 3D',
    emoji: '🔧',
    category: 'gem',
    color: '#10b981',
    bgGradient: 'from-emerald-600 to-teal-800',
    pay8: 1,
    pay10: 1.5,
    pay12: 10
  },
  {
    id: 'ROCKY_BADGE',
    name: 'Lencana Berlian Rocky 3D',
    emoji: '🛡️',
    category: 'gem',
    color: '#059669',
    bgGradient: 'from-emerald-500 to-green-700',
    pay8: 0.8,
    pay10: 1.2,
    pay12: 8
  },
  {
    id: 'RED_GEM',
    name: 'Batu Delima Merah 3D',
    emoji: '💎',
    category: 'gem',
    color: '#ef4444',
    bgGradient: 'from-red-500 to-rose-700',
    pay8: 0.5,
    pay10: 1,
    pay12: 5
  },
  {
    id: 'PURPLE_GEM',
    name: 'Batu Amethyst Ungu 3D',
    emoji: '🔮',
    category: 'gem',
    color: '#9333ea',
    bgGradient: 'from-purple-600 to-violet-800',
    pay8: 0.4,
    pay10: 0.8,
    pay12: 4
  },
  {
    id: 'BLUE_GEM',
    name: 'Batu Safir Biru 3D',
    emoji: '🔷',
    category: 'gem',
    color: '#3b82f6',
    bgGradient: 'from-blue-500 to-indigo-700',
    pay8: 0.25,
    pay10: 0.5,
    pay12: 2
  }
];

export const GATES_OF_OLYMPUS_SLOT_SYMBOLS: RockySymbolDef[] = [
  {
    id: 'SCATTER',
    name: 'Rocky Scatter Mahkota 3D',
    emoji: '👑',
    category: 'scatter',
    color: '#facc15',
    bgGradient: 'from-amber-500 to-yellow-600',
    pay8: 3, // 4 scatters = 3x + 15 Free Spins, 5 = 5x, 6 = 100x
    pay10: 5,
    pay12: 100
  },
  {
    id: 'ROCKY_PUP',
    name: 'Rocky Pup 3D Hero',
    emoji: '🐶',
    category: 'high',
    color: '#10b981',
    bgGradient: 'from-emerald-500 to-teal-700',
    pay8: 10,
    pay10: 25,
    pay12: 50
  },
  {
    id: 'CHASE',
    name: 'Chase Police Officer 3D',
    emoji: '👮‍♂️',
    category: 'high',
    color: '#3b82f6',
    bgGradient: 'from-blue-600 to-indigo-800',
    pay8: 5,
    pay10: 15,
    pay12: 30
  },
  {
    id: 'MARSHALL',
    name: 'Marshall Firefighter 3D',
    emoji: '🚒',
    category: 'high',
    color: '#ef4444',
    bgGradient: 'from-red-500 to-rose-700',
    pay8: 3,
    pay10: 10,
    pay12: 25
  },
  {
    id: 'SKYE',
    name: 'Skye Flying Aviator 3D',
    emoji: '🚁',
    category: 'high',
    color: '#ec4899',
    bgGradient: 'from-pink-500 to-fuchsia-700',
    pay8: 2.5,
    pay10: 8,
    pay12: 20
  },
  {
    id: 'RUBBLE',
    name: 'Rubble Construction 3D',
    emoji: '🚜',
    category: 'high',
    color: '#eab308',
    bgGradient: 'from-amber-400 to-yellow-600',
    pay8: 2,
    pay10: 5,
    pay12: 15
  },
  {
    id: 'CROWN',
    name: 'Mahkota Royal Eco 3D',
    emoji: '👑',
    category: 'high',
    color: '#eab308',
    bgGradient: 'from-yellow-500 to-amber-700',
    pay8: 1.5,
    pay10: 3,
    pay12: 12
  },
  {
    id: 'ROCKY_BELT',
    name: 'Sabuk Perkakas Eco 3D',
    emoji: '🔧',
    category: 'gem',
    color: '#10b981',
    bgGradient: 'from-emerald-600 to-teal-800',
    pay8: 1,
    pay10: 1.5,
    pay12: 10
  },
  {
    id: 'ROCKY_BADGE',
    name: 'Lencana Berlian Rocky 3D',
    emoji: '🛡️',
    category: 'gem',
    color: '#059669',
    bgGradient: 'from-emerald-500 to-green-700',
    pay8: 0.8,
    pay10: 1.2,
    pay12: 8
  },
  {
    id: 'RED_GEM',
    name: 'Batu Delima Merah 3D',
    emoji: '💎',
    category: 'gem',
    color: '#ef4444',
    bgGradient: 'from-red-500 to-rose-700',
    pay8: 0.5,
    pay10: 1,
    pay12: 5
  },
  {
    id: 'PURPLE_GEM',
    name: 'Batu Amethyst Ungu 3D',
    emoji: '🔮',
    category: 'gem',
    color: '#9333ea',
    bgGradient: 'from-purple-600 to-violet-800',
    pay8: 0.4,
    pay10: 0.8,
    pay12: 4
  },
  {
    id: 'BLUE_GEM',
    name: 'Batu Safir Biru 3D',
    emoji: '🔷',
    category: 'gem',
    color: '#3b82f6',
    bgGradient: 'from-blue-500 to-indigo-700',
    pay8: 0.25,
    pay10: 0.5,
    pay12: 2
  }
];

export const PAW_PATROL_SLOT_SYMBOLS: RockySymbolDef[] = [
  {
    id: 'SCATTER',
    name: 'Chase Police Scatter',
    emoji: '👮‍♂️',
    category: 'scatter',
    color: '#3b82f6',
    bgGradient: 'from-blue-600 to-indigo-800',
    pay8: 3,
    pay10: 5,
    pay12: 100
  },
  {
    id: 'MARSHALL',
    name: 'Marshall Fire Pup',
    emoji: '🚒',
    category: 'high',
    color: '#ef4444',
    bgGradient: 'from-red-500 to-rose-700',
    pay8: 10,
    pay10: 25,
    pay12: 50
  },
  {
    id: 'SKYE',
    name: 'Skye Aviator Pup',
    emoji: '🚁',
    category: 'high',
    color: '#ec4899',
    bgGradient: 'from-pink-500 to-fuchsia-700',
    pay8: 2.5,
    pay10: 10,
    pay12: 25
  },
  {
    id: 'RUBBLE',
    name: 'Rubble Construction Pup',
    emoji: '🚜',
    category: 'high',
    color: '#eab308',
    bgGradient: 'from-amber-400 to-yellow-600',
    pay8: 2,
    pay10: 5,
    pay12: 15
  },
  {
    id: 'ROCKY_PUP',
    name: 'Rocky Eco Pup',
    emoji: '♻️',
    category: 'high',
    color: '#10b981',
    bgGradient: 'from-emerald-500 to-teal-700',
    pay8: 1.5,
    pay10: 2,
    pay12: 12
  },
  {
    id: 'ZUMA',
    name: 'Zuma Water Pup',
    emoji: '🚤',
    category: 'high',
    color: '#f97316',
    bgGradient: 'from-orange-500 to-amber-700',
    pay8: 1.2,
    pay10: 1.8,
    pay12: 10
  },
  {
    id: 'RED_BADGE',
    name: 'Marshall Fire Badge',
    emoji: '🔥',
    category: 'gem',
    color: '#dc2626',
    bgGradient: 'from-red-600 to-rose-800',
    pay8: 1,
    pay10: 1.5,
    pay12: 8
  },
  {
    id: 'PINK_BADGE',
    name: 'Skye Wings Badge',
    emoji: '🪽',
    category: 'gem',
    color: '#db2777',
    bgGradient: 'from-pink-600 to-rose-700',
    pay8: 0.8,
    pay10: 1.2,
    pay12: 5
  },
  {
    id: 'YELLOW_BADGE',
    name: 'Rubble Wrench Badge',
    emoji: '🔧',
    category: 'gem',
    color: '#d97706',
    bgGradient: 'from-amber-500 to-yellow-700',
    pay8: 0.5,
    pay10: 1,
    pay12: 4
  },
  {
    id: 'GREEN_BADGE',
    name: 'Rocky Recycle Badge',
    emoji: '🌱',
    category: 'gem',
    color: '#059669',
    bgGradient: 'from-emerald-600 to-green-800',
    pay8: 0.4,
    pay10: 0.8,
    pay12: 3
  },
  {
    id: 'BLUE_BADGE',
    name: 'Chase Police Star Badge',
    emoji: '⭐',
    category: 'gem',
    color: '#2563eb',
    bgGradient: 'from-blue-600 to-indigo-800',
    pay8: 0.25,
    pay10: 0.5,
    pay12: 2
  }
];

// Unified symbols list (supporting Rocky 3D/5D, Gates of Olympus & Paw Patrol)
export const ALL_SLOT_SYMBOLS: RockySymbolDef[] = [
  ...ROCKY_SLOT_SYMBOLS,
  ...GATES_OF_OLYMPUS_SLOT_SYMBOLS,
  ...PAW_PATROL_SLOT_SYMBOLS
];


export const MULTIPLIER_ORB_TIERS = [
  { min: 2, max: 8, color: '#10b981', weight: 45 }, // Green
  { min: 10, max: 25, color: '#3b82f6', weight: 30 }, // Blue
  { min: 50, max: 100, color: '#a855f7', weight: 15 }, // Purple
  { min: 250, max: 500, color: '#ef4444', weight: 8 }, // Red Fire
  { min: 1000, max: 10000, color: '#f59e0b', weight: 2 } // Golden Winged Maxwin
];

export const SLOT_ENGINE_CONFIG_STORAGE_KEY = 'baserocky_slot_engine_config_v1';
export const SLOT_ENGINE_CONFIG_UPDATED_EVENT = 'slot-config-updated';
const DEFAULT_SERVER_SEED = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';
const DEFAULT_SERVER_SEED_HASH = '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8';

export interface SlotHubGameDefinition {
  id: string;
  title: string;
  grid: string;
  mechanic: string;
  defaultMaxWinMult: number;
  activeInHub: boolean;
}

export const REGISTERED_SLOT_GAMES: SlotHubGameDefinition[] = [
  {
    id: 'le_rocky',
    title: 'Le Rocky',
    grid: '6×5 Cluster',
    mechanic: 'Cascade + Golden Squares + Rainbow Hook',
    defaultMaxWinMult: 15000,
    activeInHub: true
  },
  {
    id: 'mahjong_fortune',
    title: 'Mahjong Fortune 2',
    grid: '4-5-5-5-4 (2000 Ways)',
    mechanic: 'Gold→Wild + Scatter Free Spins (×10)',
    defaultMaxWinMult: 10000,
    activeInHub: true
  }
];

export const DEFAULT_SLOT_CONFIG: SlotEngineConfig = {
  enabled: true,
  gameMode: 'hybrid',
  controlMode: 'auto_rtp',
  rtpPercent: 96.5,
  jackpotMultiplier: 50,
  maxwinMultiplier: 15000,
  freeSpinBuyCostMultiplier: 100,
  anteBetMultiplier: 1.25,
  dailyFreeSpinsLimit: 3,
  freeSpinRewardBrock: 100,
  supportedTokens: ['IDR', 'USDT', 'BROCK', 'ETH'],
  minBetIdr: 200,
  maxBetIdr: 1000000,
  minBetBrock: 1,
  maxBetBrock: 10000,
  minBetEth: 0.000005,
  maxBetEth: 0.05,
  minBetUsdt: 0.01,
  maxBetUsdt: 100,
  burnPercent: 2.0,
  devFeePercent: 1.0,
  serverSeed: DEFAULT_SERVER_SEED,
  serverSeedHash: DEFAULT_SERVER_SEED_HASH,
  totalSpinsAllTime: 0,
  totalWins: 0,
  totalLosses: 0,
  totalVolumeUsdAllTime: 0,
  totalPayoutUsdAllTime: 0,
  totalBurnedBrockAllTime: 0,
  gameOverrides: {},
  updatedAt: 0
};

export interface EffectiveSlotPolicy {
  enabled: boolean;
  gameEnabled: boolean;
  gameMode: SlotGameMode;
  controlMode: SlotControlMode;
  rtpPercent: number;
  maxwinMultiplier: number;
  isBlocked: boolean;
  burnPercent: number;
  devFeePercent: number;
  serverSeed: string;
  serverSeedHash: string;
  source:
    | 'blocked'
    | 'user_slot_override'
    | 'user_global_override'
    | 'game_override'
    | 'global_slot_engine';
}

export function normalizeSlotControlMode(mode: unknown, allowFollow = false): SlotControlMode | 'follow_global' {
  if (allowFollow && mode === 'follow_global') return 'follow_global';
  if (mode === 'force_win' || mode === 'force_lose' || mode === 'auto_rtp') return mode;
  return allowFollow ? 'follow_global' : 'auto_rtp';
}

export function normalizeSlotEngineConfig(raw?: Partial<SlotEngineConfig> | null): SlotEngineConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const supported =
    Array.isArray(src.supportedTokens) && src.supportedTokens.includes('IDR')
      ? src.supportedTokens
      : [...DEFAULT_SLOT_CONFIG.supportedTokens];

  const rtpRaw = Number(src.rtpPercent);
  const clampedRtp = Number.isFinite(rtpRaw) ? Math.min(110, Math.max(5, Number(rtpRaw.toFixed(1)))) : DEFAULT_SLOT_CONFIG.rtpPercent;

  const rawGameOverrides =
    src.gameOverrides && typeof src.gameOverrides === 'object' ? src.gameOverrides : {};
  const cleanGameOverrides: Record<string, SlotGameOverrideConfig> = {};
  for (const [gId, gCfg] of Object.entries(rawGameOverrides)) {
    if (!gCfg || typeof gCfg !== 'object') continue;
    const gRtp = Number(gCfg.rtpPercent);
    const gMaxWin = Number(gCfg.maxwinMultiplier);
    cleanGameOverrides[gId] = {
      enabled: gCfg.enabled !== false,
      controlMode: normalizeSlotControlMode(gCfg.controlMode, true),
      ...(Number.isFinite(gRtp) ? { rtpPercent: Math.min(110, Math.max(5, Number(gRtp.toFixed(1)))) } : {}),
      ...(Number.isFinite(gMaxWin) && gMaxWin > 0 ? { maxwinMultiplier: gMaxWin } : {})
    };
  }

  return {
    ...DEFAULT_SLOT_CONFIG,
    ...src,
    enabled: src.enabled !== false,
    gameMode:
      src.gameMode === 'free_only' || src.gameMode === 'wager_only' || src.gameMode === 'hybrid'
        ? src.gameMode
        : 'hybrid',
    controlMode: normalizeSlotControlMode(src.controlMode, false) as SlotControlMode,
    rtpPercent: clampedRtp,
    maxwinMultiplier:
      Number.isFinite(Number(src.maxwinMultiplier)) && Number(src.maxwinMultiplier) >= 100
        ? Number(src.maxwinMultiplier)
        : DEFAULT_SLOT_CONFIG.maxwinMultiplier,
    supportedTokens: supported,
    minBetIdr: Number(src.minBetIdr) > 0 ? Number(src.minBetIdr) : DEFAULT_SLOT_CONFIG.minBetIdr,
    maxBetIdr: Number(src.maxBetIdr) > 0 ? Number(src.maxBetIdr) : DEFAULT_SLOT_CONFIG.maxBetIdr,
    minBetUsdt: Number(src.minBetUsdt) > 0 ? Math.min(Number(src.minBetUsdt), 0.01) : DEFAULT_SLOT_CONFIG.minBetUsdt,
    minBetBrock: Number(src.minBetBrock) > 0 ? Math.min(Number(src.minBetBrock), 1) : DEFAULT_SLOT_CONFIG.minBetBrock,
    totalSpinsAllTime: Math.max(0, Number(src.totalSpinsAllTime) || 0),
    totalWins: Math.max(0, Number(src.totalWins) || 0),
    totalLosses: Math.max(0, Number(src.totalLosses) || 0),
    totalVolumeUsdAllTime: Math.max(0, Number(src.totalVolumeUsdAllTime) || 0),
    totalPayoutUsdAllTime: Math.max(0, Number(src.totalPayoutUsdAllTime) || 0),
    totalBurnedBrockAllTime: Math.max(0, Number(src.totalBurnedBrockAllTime) || 0),
    gameOverrides: cleanGameOverrides,
    updatedAt: Number(src.updatedAt) || 0
  };
}

// SHA-256 helper using browser crypto
async function sha256(message: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const msgUint8 = new TextEncoder().encode(message);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // fallback pseudo-hash
    }
  }
  let hash = 0;
  for (let i = 0; i < message.length; i++) {
    hash = ((hash << 5) - hash) + message.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(64, 'a');
}

export const slotEngineService = {
  getRegisteredGames(): SlotHubGameDefinition[] {
    return REGISTERED_SLOT_GAMES;
  },

  getConfig(): SlotEngineConfig {
    try {
      const raw = localStorage.getItem(SLOT_ENGINE_CONFIG_STORAGE_KEY);
      if (raw) {
        return normalizeSlotEngineConfig(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_SLOT_CONFIG };
  },

  saveConfig(config: Partial<SlotEngineConfig>, options?: { preserveTimestamp?: boolean }): SlotEngineConfig {
    const current = this.getConfig();
    const updated = normalizeSlotEngineConfig({
      ...current,
      ...config,
      updatedAt: options?.preserveTimestamp && config.updatedAt ? config.updatedAt : Date.now()
    });
    try {
      localStorage.setItem(SLOT_ENGINE_CONFIG_STORAGE_KEY, JSON.stringify(updated));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(SLOT_ENGINE_CONFIG_UPDATED_EVENT, { detail: updated }));
      }
    } catch {
      // ignore
    }
    return updated;
  },

  resolveEffectiveSlotPolicy(params: {
    userAddress?: string;
    gameId?: string;
    userOverride?: UserGameRtpOverride | null;
  }): EffectiveSlotPolicy {
    const config = this.getConfig();
    const { userAddress, gameId = 'le_rocky', userOverride: passedOverride } = params;

    const userOverride =
      passedOverride !== undefined
        ? passedOverride
        : userAddress
        ? pulseIndexService.getUserRtpOverride(userAddress)
        : null;

    const gameCfg = config.gameOverrides?.[gameId];
    const gameEnabled = config.enabled && (gameCfg?.enabled !== false);
    const registered = REGISTERED_SLOT_GAMES.find(g => g.id === gameId);
    const baseMaxWin = Number(gameCfg?.maxwinMultiplier || config.maxwinMultiplier || registered?.defaultMaxWinMult || 15000);
    const baseGameOrGlobalRtp =
      Number.isFinite(Number(gameCfg?.rtpPercent))
        ? Math.min(110, Math.max(5, Number(gameCfg!.rtpPercent)))
        : config.rtpPercent;

    if (userOverride?.isBlocked) {
      return {
        enabled: config.enabled,
        gameEnabled: false,
        gameMode: config.gameMode,
        controlMode: 'force_lose',
        rtpPercent: 5,
        maxwinMultiplier: baseMaxWin,
        isBlocked: true,
        burnPercent: config.burnPercent,
        devFeePercent: config.devFeePercent,
        serverSeed: config.serverSeed,
        serverSeedHash: config.serverSeedHash,
        source: 'blocked'
      };
    }

    if (userOverride?.slotControlMode && userOverride.slotControlMode !== 'follow_global') {
      const rtp = Number(userOverride.slotRtpPercent ?? userOverride.rtpPercent ?? baseGameOrGlobalRtp);
      return {
        enabled: config.enabled,
        gameEnabled,
        gameMode: config.gameMode,
        controlMode: userOverride.slotControlMode,
        rtpPercent: Math.min(110, Math.max(5, Number.isFinite(rtp) ? rtp : baseGameOrGlobalRtp)),
        maxwinMultiplier: baseMaxWin,
        isBlocked: false,
        burnPercent: config.burnPercent,
        devFeePercent: config.devFeePercent,
        serverSeed: config.serverSeed,
        serverSeedHash: config.serverSeedHash,
        source: 'user_slot_override'
      };
    }

    if (userOverride && userOverride.controlMode !== 'follow_global') {
      const rtp = Number(userOverride.slotRtpPercent ?? userOverride.rtpPercent ?? baseGameOrGlobalRtp);
      return {
        enabled: config.enabled,
        gameEnabled,
        gameMode: config.gameMode,
        controlMode: userOverride.controlMode,
        rtpPercent: Math.min(110, Math.max(5, Number.isFinite(rtp) ? rtp : baseGameOrGlobalRtp)),
        maxwinMultiplier: baseMaxWin,
        isBlocked: false,
        burnPercent: config.burnPercent,
        devFeePercent: config.devFeePercent,
        serverSeed: config.serverSeed,
        serverSeedHash: config.serverSeedHash,
        source: 'user_global_override'
      };
    }

    if (gameCfg?.controlMode && gameCfg.controlMode !== 'follow_global') {
      return {
        enabled: config.enabled,
        gameEnabled,
        gameMode: config.gameMode,
        controlMode: gameCfg.controlMode,
        rtpPercent: baseGameOrGlobalRtp,
        maxwinMultiplier: baseMaxWin,
        isBlocked: false,
        burnPercent: config.burnPercent,
        devFeePercent: config.devFeePercent,
        serverSeed: config.serverSeed,
        serverSeedHash: config.serverSeedHash,
        source: 'game_override'
      };
    }

    return {
      enabled: config.enabled,
      gameEnabled,
      gameMode: config.gameMode,
      controlMode: (config.controlMode || 'auto_rtp') as SlotControlMode,
      rtpPercent: baseGameOrGlobalRtp,
      maxwinMultiplier: baseMaxWin,
      isBlocked: false,
      burnPercent: config.burnPercent,
      devFeePercent: config.devFeePercent,
      serverSeed: config.serverSeed,
      serverSeedHash: config.serverSeedHash,
      source: 'global_slot_engine'
    };
  },

  recordSlotRoundStats(params: {
    betUsd: number;
    payoutUsd: number;
    burnedBrock?: number;
    isWin: boolean;
  }): SlotEngineConfig {
    const config = this.getConfig();
    // Preserve server updatedAt so local spin stats never make localStorage look newer than admin RTP edits
    return this.saveConfig(
      {
        totalSpinsAllTime: (config.totalSpinsAllTime || 0) + 1,
        totalWins: (config.totalWins || 0) + (params.isWin ? 1 : 0),
        totalLosses: (config.totalLosses || 0) + (params.isWin ? 0 : 1),
        totalVolumeUsdAllTime: (config.totalVolumeUsdAllTime || 0) + Math.max(0, Number(params.betUsd) || 0),
        totalPayoutUsdAllTime: (config.totalPayoutUsdAllTime || 0) + Math.max(0, Number(params.payoutUsd) || 0),
        totalBurnedBrockAllTime: (config.totalBurnedBrockAllTime || 0) + Math.max(0, Number(params.burnedBrock) || 0),
        updatedAt: config.updatedAt
      },
      { preserveTimestamp: true }
    );
  },

  getStats() {
    const config = this.getConfig();
    return {
      totalSpins: config.totalSpinsAllTime,
      totalWins: config.totalWins || 0,
      totalLosses: config.totalLosses || 0,
      totalWagerUsd: config.totalVolumeUsdAllTime,
      totalPayoutUsd: config.totalPayoutUsdAllTime,
      totalBurnedBrock: config.totalBurnedBrockAllTime,
    };
  },

  async rotateServerSeed(): Promise<{ newSeed: string; newHash: string }> {
    const array = new Uint8Array(32);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(array);
    } else {
      for (let i = 0; i < 32; i++) array[i] = Math.floor(Math.random() * 256);
    }
    const newSeed = Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
    const newHash = await sha256(newSeed);

    this.saveConfig({
      serverSeed: newSeed,
      serverSeedHash: newHash
    });

    return { newSeed, newHash };
  },

  getDailyKey(userAddress: string): string {
    const today = new Date().toISOString().slice(0, 10);
    return `baserocky_slot_daily_${userAddress.toLowerCase()}_${today}`;
  },

  getDailyFreeSpinsUsed(userAddress: string): number {
    if (!userAddress) return 0;
    try {
      const key = this.getDailyKey(userAddress);
      const val = localStorage.getItem(key);
      return val ? parseInt(val, 10) || 0 : 0;
    } catch {
      return 0;
    }
  },

  recordDailyFreeSpin(userAddress: string): number {
    if (!userAddress) return 0;
    try {
      const key = this.getDailyKey(userAddress);
      const used = this.getDailyFreeSpinsUsed(userAddress);
      const updated = used + 1;
      localStorage.setItem(key, updated.toString());
      return updated;
    } catch {
      return 1;
    }
  },

  getRemainingFreeSpins(userAddress: string, limit: number): number {
    const used = this.getDailyFreeSpinsUsed(userAddress);
    return Math.max(0, limit - used);
  },

  getTimeUntilReset(): string {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const diffMs = tomorrow.getTime() - now.getTime();
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  },

  // Helper to pick symbol based on weights (Rocky 3D/5D real game symbols)
  pickWeightedSymbol(randomVal: number, hasAnteBet: boolean = false): string {
    const weights: Record<string, number> = {
      SCATTER: hasAnteBet ? 4.5 : 2.5,
      ROCKY_PUP: 5,
      CHASE: 7,
      MARSHALL: 9,
      SKYE: 11,
      RUBBLE: 13,
      CROWN: 15,
      ROCKY_BELT: 18,
      ROCKY_BADGE: 22,
      RED_GEM: 26,
      PURPLE_GEM: 30,
      BLUE_GEM: 34
    };
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let r = randomVal * total;
    for (const [id, w] of Object.entries(weights)) {
      if (r < w) return id;
      r -= w;
    }
    return 'BLUE_GEM';
  },

  // Generate Multiplier Orb (Petir Rocky Zeus)
  generateMultiplierOrb(col: number, row: number, randVal: number): MultiplierOrb {
    // Determine tier
    const tiers = MULTIPLIER_ORB_TIERS;
    const totalWeight = tiers.reduce((s, t) => s + t.weight, 0);
    let r = randVal * totalWeight;
    let selectedTier = tiers[0];
    for (const t of tiers) {
      if (r < t.weight) {
        selectedTier = t;
        break;
      }
      r -= t.weight;
    }

    // Values in tier
    const commonValues: Record<string, number[]> = {
      '#10b981': [2, 3, 4, 5, 8],
      '#3b82f6': [10, 12, 15, 20, 25],
      '#a855f7': [50, 100],
      '#ef4444': [250, 500],
      '#f59e0b': [1000, 2500, 5000, 10000]
    };
    const pool = commonValues[selectedTier.color] || [2, 3, 5];
    const val = pool[Math.floor(Math.random() * pool.length)];

    return {
      col,
      row,
      value: val,
      color: selectedTier.color
    };
  },

  // Generates 6x5 tumble reels with Provably Fair hash
  async executeSpin(params: {
    userAddress: string;
    isFreeSpin: boolean;
    tokenSymbol: string;
    betAmount: number;
    tokenPriceUsd: number;
    nonce: number;
    isBonusBuy?: boolean;
    hasAnteBet?: boolean;
    inFreeSpinsMode?: boolean;
    currentGlobalMultiplier?: number;
    userOverride?: UserGameRtpOverride | null;
    userStats?: PlayerGameStats | null;
  }): Promise<SlotSpinResult> {
    const config = this.getConfig();
    const {
      userAddress,
      isFreeSpin,
      tokenSymbol,
      betAmount,
      tokenPriceUsd,
      nonce,
      isBonusBuy = false,
      hasAnteBet = false,
      inFreeSpinsMode = false,
      currentGlobalMultiplier = 1,
      userOverride: passedOverride,
      userStats,
      gameId = 'generic_slot'
    } = params as typeof params & { gameId?: string };

    // Resolve universal Slot Engine policy (per-user -> per-game -> global)
    const policy = this.resolveEffectiveSlotPolicy({
      userAddress,
      gameId,
      userOverride: passedOverride
    });
    const resolvedSlotMode = policy.controlMode;
    const effectiveRtp = policy.rtpPercent;

    // Client Seed & Hash
    const clientSeed = `${userAddress.toLowerCase()}-${nonce}-${Date.now()}`;
    const combo = `${config.serverSeed}:${clientSeed}:${nonce}`;
    const resultHash = await sha256(combo);

    // Initial 6x5 Grid (6 columns, 5 rows)
    const COLS = 6;
    const ROWS = 5;
    const grid: string[][] = Array.from({ length: COLS }, () => Array(ROWS).fill(''));

    // Populate initial grid using deterministic PRNG from hash
    let hashOffset = 0;
    const nextRandom = (): number => {
      const slice = resultHash.slice(hashOffset % 56, (hashOffset % 56) + 8);
      hashOffset += 5;
      const intVal = parseInt(slice, 16) || Math.floor(Math.random() * 1000000);
      return (intVal % 10000) / 10000;
    };

    // If Bonus Buy, guarantee 4+ Scatters!
    const scatterPositions: { col: number; row: number }[] = [];
    if (isBonusBuy) {
      const scatterCount = 4 + (Math.random() < 0.2 ? 1 : 0);
      while (scatterPositions.length < scatterCount) {
        const c = Math.floor(Math.random() * COLS);
        const r = Math.floor(Math.random() * ROWS);
        if (!scatterPositions.some(p => p.col === c && p.row === r)) {
          scatterPositions.push({ col: c, row: r });
        }
      }
    }

    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (scatterPositions.some(p => p.col === c && p.row === r)) {
          grid[c][r] = 'SCATTER';
        } else {
          grid[c][r] = this.pickWeightedSymbol(nextRandom(), hasAnteBet);
        }
      }
    }

    // Helper: count initial grid symbols
    const countGridSymbols = (targetGrid: string[][]) => {
      const counts: Record<string, { col: number; row: number }[]> = {};
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const s = targetGrid[c][r];
          if (!counts[s]) counts[s] = [];
          counts[s].push({ col: c, row: r });
        }
      }
      return counts;
    };

    // Helper: flatten grid so no natural winning cluster (>=8) or scatter trigger (>=4 unless bonus buy) exists
    const flattenGridToLoss = (targetGrid: string[][]) => {
      const fillerPool = ['BLUE_GEM', 'PURPLE_GEM', 'RED_GEM', 'ROCKY_BADGE', 'ROCKY_BELT', 'CROWN', 'RUBBLE', 'SKYE', 'MARSHALL', 'CHASE'];
      for (let pass = 0; pass < 6; pass++) {
        const counts = countGridSymbols(targetGrid);
        let changed = false;
        for (const [sym, coords] of Object.entries(counts)) {
          const limit = sym === 'SCATTER' ? (isBonusBuy ? 6 : 3) : 6;
          if (coords.length > limit) {
            changed = true;
            const excess = coords.length - limit;
            for (let i = 0; i < excess; i++) {
              const pos = coords[i];
              const replacement =
                fillerPool.find(cand => cand !== sym && (counts[cand]?.length || 0) < 5) ||
                fillerPool.find(cand => cand !== sym && (counts[cand]?.length || 0) < 6) ||
                fillerPool[(pos.col + pos.row + pass) % fillerPool.length];
              targetGrid[pos.col][pos.row] = replacement;
              if (!counts[replacement]) counts[replacement] = [];
              counts[replacement].push(pos);
            }
          }
        }
        if (!changed) break;
      }
      // Deterministic safety net if any regular symbol somehow stays >= 8
      const finalCounts = countGridSymbols(targetGrid);
      if (Object.entries(finalCounts).some(([id, list]) => id !== 'SCATTER' && list.length >= 8)) {
        for (let c = 0; c < COLS; c++) {
          for (let r = 0; r < ROWS; r++) {
            if (targetGrid[c][r] !== 'SCATTER') {
              targetGrid[c][r] = fillerPool[(c * ROWS + r) % fillerPool.length];
            }
          }
        }
      }
    };

    // Helper: guarantee at least 1 winning cluster (>=8 matching symbols)
    const ensureGridHasWin = (targetGrid: string[][], targetCount = 9) => {
      const counts = countGridSymbols(targetGrid);
      const alreadyWins = Object.entries(counts).some(([id, list]) => id !== 'SCATTER' && list.length >= 8);
      if (alreadyWins) return;
      const winPool = ['BLUE_GEM', 'PURPLE_GEM', 'RED_GEM', 'ROCKY_BADGE', 'ROCKY_BELT', 'CROWN', 'SKYE', 'MARSHALL'];
      const chosen = winPool[Math.floor(Math.random() * (effectiveRtp >= 98 ? winPool.length : 5))];
      const existing = counts[chosen]?.length || 0;
      let needed = Math.max(0, targetCount - existing);
      const positions: { col: number; row: number }[] = [];
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          if (targetGrid[c][r] !== chosen && targetGrid[c][r] !== 'SCATTER') {
            positions.push({ col: c, row: r });
          }
        }
      }
      // Shuffle & replace
      for (let i = positions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [positions[i], positions[j]] = [positions[j], positions[i]];
      }
      for (let i = 0; i < Math.min(needed, positions.length); i++) {
        targetGrid[positions[i].col][positions[i].row] = chosen;
      }
    };

    if (resolvedSlotMode === 'force_lose' && !isBonusBuy) {
      flattenGridToLoss(grid);
    } else if (resolvedSlotMode === 'force_win') {
      ensureGridHasWin(grid, 9 + Math.floor(Math.random() * 3));
    } else {
      // Auto RTP calibration per user or global
      const actualUserRtp =
        userStats && userStats.totalVolumeIdr > 0
          ? (userStats.totalPayoutIdr / userStats.totalVolumeIdr) * 100
          : config.totalVolumeUsdAllTime > 0
          ? (config.totalPayoutUsdAllTime / config.totalVolumeUsdAllTime) * 100
          : effectiveRtp;

      const counts = countGridSymbols(grid);
      const hasNaturalWin = Object.entries(counts).some(([id, list]) => id !== 'SCATTER' && list.length >= 8);
      const rtpDeficit = effectiveRtp - actualUserRtp; // positive = user behind target RTP, negative = user ahead

      if (hasNaturalWin && !isBonusBuy) {
        let allowWinProb: number;
        if (effectiveRtp < 70 && userStats && userStats.totalVolumeIdr > 0 && actualUserRtp > effectiveRtp + 5) {
          allowWinProb = Math.max(0.02, effectiveRtp / 180);
        } else if (effectiveRtp <= 35) {
          allowWinProb = Math.max(0.03, Math.min(0.32, (effectiveRtp + Math.max(0, rtpDeficit) * 0.25) / 115));
        } else {
          allowWinProb = Math.max(0.05, Math.min(0.98, (effectiveRtp + rtpDeficit * 0.45) / 105));
        }
        if (Math.random() > allowWinProb) {
          flattenGridToLoss(grid);
        }
      } else if (!hasNaturalWin && (effectiveRtp >= 98 || (effectiveRtp >= 65 && rtpDeficit > 12))) {
        const boostChance = Math.max(0.1, Math.min(0.62, (effectiveRtp - 82 + Math.max(0, rtpDeficit) * 0.6) / 60));
        if (Math.random() < boostChance) {
          ensureGridHasWin(grid, 8 + Math.floor(Math.random() * 2));
        }
      }
    }

    // Now simulate Pragmatic Play Tumble Mechanic!
    // Check symbols with >= 8 matches anywhere on 6x5 grid
    let currentGrid = grid.map(col => [...col]);
    const tumbles: TumbleWinStep[] = [];
    const allMultipliers: MultiplierOrb[] = [];
    let cumulativeBaseWin = 0;
    let stepCount = 0;
    const maxTumbles = resolvedSlotMode === 'force_lose' && !isBonusBuy ? 0 : 15;

    // Scale multiplier bomb chance strictly with effectiveRtp so low admin RTP is never overshot
    const rtpScaleFactor = Math.max(0.15, Math.min(1.25, effectiveRtp / 96.5));
    const multiplierChance =
      resolvedSlotMode === 'force_lose'
        ? 0
        : resolvedSlotMode === 'force_win'
        ? (inFreeSpinsMode ? 0.72 : 0.48)
        : (inFreeSpinsMode ? 0.45 : 0.22) * rtpScaleFactor;
    if (nextRandom() < multiplierChance) {
      const orbCol = Math.floor(nextRandom() * COLS);
      const orbRow = Math.floor(nextRandom() * ROWS);
      const orb = this.generateMultiplierOrb(orbCol, orbRow, nextRandom());
      allMultipliers.push(orb);
    }

    while (stepCount < maxTumbles) {
      stepCount++;
      // Count symbols on currentGrid
      const counts: Record<string, { count: number; coords: { col: number; row: number }[] }> = {};
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const sym = currentGrid[c][r];
          if (!sym) continue;
          if (!counts[sym]) counts[sym] = { count: 0, coords: [] };
          counts[sym].count++;
          counts[sym].coords.push({ col: c, row: r });
        }
      }

      // Find winning symbols (count >= 8, or SCATTER >= 4 on first step)
      const matchedSymbols: { symbolId: string; count: number; winAmount: number }[] = [];
      const explodingCoords: { col: number; row: number }[] = [];

      for (const [symId, data] of Object.entries(counts)) {
        if (symId === 'SCATTER') {
          // Scatters pay and trigger bonus, but do not explode/tumble in Pragmatic Play!
          if (stepCount === 1 && data.count >= 4) {
            const def = ALL_SLOT_SYMBOLS.find(s => s.id === 'SCATTER') || ROCKY_SLOT_SYMBOLS.find(s => s.id === 'SCATTER');
            const scatterWin = data.count >= 6 ? def!.pay12 : data.count === 5 ? def!.pay10 : def!.pay8;
            matchedSymbols.push({ symbolId: 'SCATTER', count: data.count, winAmount: scatterWin });
          }
          continue;
        }

        if (data.count >= 8) {
          const def = ALL_SLOT_SYMBOLS.find(s => s.id === symId || (symId === 'ROCKY_CROWN' && s.id === 'CROWN'));
          if (def) {
            const pay = data.count >= 12 ? def.pay12 : data.count >= 10 ? def.pay10 : def.pay8;
            matchedSymbols.push({ symbolId: symId, count: data.count, winAmount: pay });
            explodingCoords.push(...data.coords);
          }
        }
      }

      if (matchedSymbols.length === 0) {
        // No more winning matches, cascade stops
        break;
      }

      // Step win calculation
      const stepWin = matchedSymbols.reduce((acc, m) => acc + m.winAmount, 0);
      cumulativeBaseWin += stepWin;

      // New multipliers may drop during tumble
      const newOrbsThisStep: MultiplierOrb[] = [];
      if (nextRandom() < (inFreeSpinsMode ? 0.35 : 0.15)) {
        const mc = Math.floor(nextRandom() * COLS);
        const mr = Math.floor(nextRandom() * ROWS);
        const newOrb = this.generateMultiplierOrb(mc, mr, nextRandom());
        allMultipliers.push(newOrb);
        newOrbsThisStep.push(newOrb);
      }

      // Apply tumble fall: remove exploding coordinates
      const nextGrid: string[][] = Array.from({ length: COLS }, () => Array(ROWS).fill(''));
      for (let c = 0; c < COLS; c++) {
        const surviving: string[] = [];
        for (let r = ROWS - 1; r >= 0; r--) {
          const isExploded = explodingCoords.some(coord => coord.col === c && coord.row === r);
          if (!isExploded) {
            surviving.unshift(currentGrid[c][r]);
          }
        }
        // Fill from top with new symbols
        while (surviving.length < ROWS) {
          surviving.unshift(this.pickWeightedSymbol(nextRandom(), hasAnteBet));
        }
        nextGrid[c] = surviving;
      }

      tumbles.push({
        step: stepCount,
        grid: currentGrid.map(col => [...col]),
        nextGrid: nextGrid.map(col => [...col]),
        explodingCoords,
        matchedSymbols,
        stepWin,
        newMultipliers: newOrbsThisStep
      });

      currentGrid = nextGrid;
    }

    // Scatters count on the initial grid
    let scatterCount = 0;
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (grid[c][r] === 'SCATTER') scatterCount++;
      }
    }
    const isFreeSpinsTriggered = scatterCount >= 4;

    // Calculate total multiplier from Orbs
    const totalOrbMultiplier = allMultipliers.reduce((sum, orb) => sum + orb.value, 0);

    // Realistic Pragmatic Play Multiplier & Free Spins Math:
    // In Base Game: Multiplier orbs sum together (e.g. 5x + 10x = 15x) and multiply the round's base win.
    // If no win occurs in base game, orbs do not apply.
    // In Free Spins Mode:
    // When a tumble win occurs:
    //   - If new multiplier orbs dropped, their sum is ADDED to the persistent global multiplier:
    //     effectiveMultiplier = (currentGlobalMultiplier > 1 ? currentGlobalMultiplier : (totalOrbMultiplier > 0 ? 0 : 1)) + totalOrbMultiplier;
    //   - If NO new orbs dropped, the existing currentGlobalMultiplier is used!
    //   - If NO win occurs, orbs are NOT added to the global multiplier (just like Pragmatic).
    let activeMultiplier = 1;
    if (inFreeSpinsMode) {
      if (cumulativeBaseWin > 0) {
        if (totalOrbMultiplier > 0) {
          const prevGlobal = currentGlobalMultiplier && currentGlobalMultiplier > 1 ? currentGlobalMultiplier : 0;
          activeMultiplier = prevGlobal + totalOrbMultiplier;
        } else {
          activeMultiplier = Math.max(1, currentGlobalMultiplier || 1);
        }
      } else {
        activeMultiplier = 1;
      }
    } else {
      activeMultiplier = totalOrbMultiplier > 0 ? totalOrbMultiplier : 1;
    }

    // Base tumble win (without multiplier applied)
    const baseWinPayout = isFreeSpin
      ? (cumulativeBaseWin > 0 ? config.freeSpinRewardBrock * Math.max(1, cumulativeBaseWin / 5) : 0)
      : betAmount * cumulativeBaseWin;

    // Final win calculation
    let finalMultiplier = cumulativeBaseWin > 0 ? (cumulativeBaseWin * activeMultiplier) : 0;
    let isMaxWin = false;

    // Pragmatic Play Cap: 10,000x Maxwin!
    const MAXWIN_CAP = config.maxwinMultiplier || 10000;
    if (finalMultiplier >= MAXWIN_CAP) {
      finalMultiplier = MAXWIN_CAP;
      isMaxWin = true;
    }

    const isWin = finalMultiplier > 0;
    let payoutAmount = 0;
    if (isFreeSpin) {
      payoutAmount = isWin ? (config.freeSpinRewardBrock * Math.max(1, finalMultiplier / 5)) : 0;
    } else {
      payoutAmount = isWin ? betAmount * finalMultiplier : 0;
    }

    // Token burn and dev fee computation
    let burnedAmount = 0;
    let devFeeAmount = 0;
    if (!isFreeSpin && betAmount > 0) {
      burnedAmount = (betAmount * config.burnPercent) / 100;
      devFeeAmount = (betAmount * config.devFeePercent) / 100;
    }

    // Legacy 3-reels fallback
    const selectedReels: [string, string, string] = isMaxWin
      ? ['777', '777', '777']
      : isWin
      ? ['BROCK', 'BROCK', 'BROCK']
      : ['CHERRY', 'BTC', 'ETH'];

    const spinRecord: SlotSpinResult = {
      id: `slot_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
      userAddress,
      isFreeSpin,
      tokenSymbol,
      betAmount,
      reels: selectedReels,
      grid: currentGrid,
      initialGrid: grid,
      multiplier: finalMultiplier,
      totalMultiplierSum: totalOrbMultiplier,
      baseTumbleWin: baseWinPayout,
      payoutAmount,
      isWin,
      isJackpot: isMaxWin,
      isMaxWin,
      isFreeSpinsTriggered,
      scatterCount,
      multipliers: allMultipliers,
      tumbles,
      burnedAmount,
      devFeeAmount,
      clientSeed,
      nonce,
      resultHash,
      txHash: `0x${resultHash.slice(0, 40)}`
    };

    // Update aggregate stats
    const betUsd = isFreeSpin ? 0 : betAmount * tokenPriceUsd;
    const payoutUsd = isFreeSpin ? 0 : payoutAmount * tokenPriceUsd;
    const burnedBrock = tokenSymbol === 'BROCK' ? burnedAmount : 0;

    this.recordSlotRoundStats({
      betUsd,
      payoutUsd,
      burnedBrock,
      isWin
    });

    // Save to user history
    this.saveUserSpinHistory(userAddress, spinRecord);

    if (isFreeSpin) {
      this.recordDailyFreeSpin(userAddress);
    }

    return spinRecord;
  },

  saveUserSpinHistory(userAddress: string, spin: SlotSpinResult): void {
    if (!userAddress) return;
    try {
      const key = `baserocky_slot_history_${userAddress.toLowerCase()}`;
      const raw = localStorage.getItem(key);
      const list: SlotSpinResult[] = raw ? JSON.parse(raw) : [];
      list.unshift(spin);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 30)));
    } catch {
      // ignore
    }
  },

  getUserSpinHistory(userAddress: string): SlotSpinResult[] {
    if (!userAddress) return [];
    try {
      const key = `baserocky_slot_history_${userAddress.toLowerCase()}`;
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
};

