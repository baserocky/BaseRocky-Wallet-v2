import { PlayerGameStats, UserGameRtpOverride } from '../types';
import { pulseIndexService } from './pulseIndexService';
import { slotEngineService } from './slotEngineService';

export type LeRockySymbolId =
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A'
  | 'WORM_HOOK'
  | 'BLUE_FISH'
  | 'ANCHOR'
  | 'GOLDEN_LURE'
  | 'RAINBOW_HOOK'
  | 'FS';

export type LeRockyFeatureMode =
  | 'none'
  | 'bonushunt'
  | 'golden_catch'
  | 'bonus_bounty'
  | 'hidden_epic';

export type LeRockyBonusKind = 'none' | 'bonus_bounty' | 'hidden_epic';

export type GoldenSquareRevealType =
  | 'bronze_coin'
  | 'silver_coin'
  | 'gold_coin'
  | 'clover_mult'
  | 'collector_pot';

export interface GoldenSquareRevealItem {
  col: number;
  row: number;
  tier: number; // 1 = Bronze, 2 = Silver, 3 = Gold
  revealType: GoldenSquareRevealType;
  value: number; // multiplier value (e.g. 2 for 2x coin, or 3 for x3 clover)
  collectedAmount?: number;
}

export interface LeRockySymbolDef {
  id: LeRockySymbolId;
  label: string;
  labelId: string;
  category: 'low' | 'high' | 'special' | 'scatter';
  weight: number;
  // Base payout multipliers (× bet) for cluster sizes 5, 6, 7-8, 9-10, 11-12, 13+
  pay5: number;
  pay6: number;
  pay8: number;
  pay10: number;
  pay12: number;
}

export const LE_ROCKY_SYMBOLS: LeRockySymbolDef[] = [
  {
    id: '10',
    label: '10',
    labelId: '10',
    category: 'low',
    weight: 22,
    pay5: 0.1,
    pay6: 0.2,
    pay8: 0.4,
    pay10: 0.8,
    pay12: 2.0
  },
  {
    id: 'J',
    label: 'J',
    labelId: 'J',
    category: 'low',
    weight: 21,
    pay5: 0.1,
    pay6: 0.25,
    pay8: 0.5,
    pay10: 1.0,
    pay12: 2.5
  },
  {
    id: 'Q',
    label: 'Q',
    labelId: 'Q',
    category: 'low',
    weight: 19,
    pay5: 0.15,
    pay6: 0.3,
    pay8: 0.6,
    pay10: 1.2,
    pay12: 3.0
  },
  {
    id: 'K',
    label: 'K',
    labelId: 'K',
    category: 'low',
    weight: 18,
    pay5: 0.2,
    pay6: 0.4,
    pay8: 0.8,
    pay10: 1.6,
    pay12: 4.0
  },
  {
    id: 'A',
    label: 'A',
    labelId: 'A',
    category: 'low',
    weight: 17,
    pay5: 0.25,
    pay6: 0.5,
    pay8: 1.0,
    pay10: 2.0,
    pay12: 5.0
  },
  {
    id: 'WORM_HOOK',
    label: 'Bait Worm',
    labelId: 'Umpan Cacing',
    category: 'high',
    weight: 13,
    pay5: 0.4,
    pay6: 0.8,
    pay8: 1.8,
    pay10: 4.0,
    pay12: 12.0
  },
  {
    id: 'BLUE_FISH',
    label: 'River Trout',
    labelId: 'Ikan Sungai',
    category: 'high',
    weight: 11,
    pay5: 0.6,
    pay6: 1.2,
    pay8: 2.5,
    pay10: 6.0,
    pay12: 20.0
  },
  {
    id: 'ANCHOR',
    label: 'Kelp Anchor',
    labelId: 'Jangkar Lumut',
    category: 'high',
    weight: 9,
    pay5: 1.0,
    pay6: 2.0,
    pay8: 4.5,
    pay10: 10.0,
    pay12: 35.0
  },
  {
    id: 'GOLDEN_LURE',
    label: 'Golden Tackle',
    labelId: 'Kail Emas Raja',
    category: 'high',
    weight: 6.5,
    pay5: 1.5,
    pay6: 3.5,
    pay8: 8.0,
    pay10: 20.0,
    pay12: 65.0
  },
  {
    id: 'RAINBOW_HOOK',
    label: 'Rainbow Hook',
    labelId: 'Kail Pelangi',
    category: 'special',
    weight: 1.4,
    pay5: 0,
    pay6: 0,
    pay8: 0,
    pay10: 0,
    pay12: 0
  },
  {
    id: 'FS',
    label: 'FS Scatter',
    labelId: 'Scatter Pelampung FS',
    category: 'scatter',
    weight: 1.8,
    pay5: 0,
    pay6: 0,
    pay8: 0,
    pay10: 0,
    pay12: 0
  }
];

export const LE_ROCKY_COLS = 6;
export const LE_ROCKY_ROWS = 5;
export const LE_ROCKY_MAX_WIN_MULT = 15000;

export interface LeRockyCascadeStep {
  step: number;
  grid: LeRockySymbolId[][];
  nextGrid: LeRockySymbolId[][];
  clusters: {
    symbolId: LeRockySymbolId;
    coords: { col: number; row: number }[];
    multiplier: number;
  }[];
  explodingCoords: { col: number; row: number }[];
  markedSquaresAfterStep: number[][]; // 6x5 matrix of tier 0..3
  stepMultiplier: number;
}

export interface LeRockySpinOutcome {
  id: string;
  timestamp: number;
  currency: string;
  baseBet: number;
  totalCost: number;
  featureMode: LeRockyFeatureMode;
  initialGrid: LeRockySymbolId[][];
  finalGrid: LeRockySymbolId[][];
  cascades: LeRockyCascadeStep[];
  goldenSquaresFinal: number[][]; // 6x5 tier matrix
  rainbowTriggered: boolean;
  goldenReveals: GoldenSquareRevealItem[];
  clusterWinMult: number;
  goldenRevealWinMult: number;
  totalMultiplier: number;
  payoutAmount: number;
  scatterCount: number;
  triggeredBonus: LeRockyBonusKind;
  awardedFreeSpins: number;
  bigCatchIncrement: number;
  isMaxWin: boolean;
  clientSeed: string;
  nonce: number;
  resultHash: string;
}

export interface LeRockyHistoryEntry {
  id: string;
  timestamp: number;
  currency: string;
  betAmount: number;
  totalCost: number;
  featureMode: LeRockyFeatureMode;
  multiplier: number;
  payout: number;
  pnl: number;
  isWin: boolean;
  scatterCount: number;
  rainbowTriggered: boolean;
  inBonus: boolean;
  resultHash: string;
  clientSeed: string;
  nonce: number;
}

export interface LeRockyFeatureBuyOption {
  id: LeRockyFeatureMode;
  costMult: number;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  volatilityId: string;
  volatilityEn: string;
  badgeText: string;
}

export const LE_ROCKY_BUY_OPTIONS: LeRockyFeatureBuyOption[] = [
  {
    id: 'bonushunt',
    costMult: 3,
    titleId: 'BONUSHUNT FEATURESPINS™',
    titleEn: 'BONUSHUNT FEATURESPINS™',
    descId: 'Setiap putaran memiliki peluang 5 kali lebih tinggi untuk memicu permainan bonus!',
    descEn: 'Each spin is 5 times more likely to trigger a bonus game!',
    volatilityId: 'Tinggi',
    volatilityEn: 'High',
    badgeText: 'FS ×5'
  },
  {
    id: 'golden_catch',
    costMult: 50,
    titleId: 'TANGKAPAN EMAS FEATURESPINS™',
    titleEn: 'GOLDEN CATCH FEATURESPINS™',
    descId: 'Menjamin minimal 1 cluster pemenang + Kail Pelangi memicu semua Kotak Emas!',
    descEn: 'Guarantees a winning cluster plus Rainbow Hook revealing all Golden Squares!',
    volatilityId: 'Sangat Tinggi',
    volatilityEn: 'Very High',
    badgeText: 'KAIL ✦'
  },
  {
    id: 'bonus_bounty',
    costMult: 100,
    titleId: 'BONUS BOUNTY',
    titleEn: 'BONUS BOUNTY',
    descId: 'Picu 10 Putaran Gratis langsung dengan Bilah Tangkapan Besar & Kotak Emas progresif!',
    descEn: 'Triggers 10 Free Spins with Big Catch Bar & progressive Golden Squares!',
    volatilityId: 'Sangat Tinggi',
    volatilityEn: 'Very High',
    badgeText: '10 FS'
  },
  {
    id: 'hidden_epic',
    costMult: 250,
    titleId: 'HIDDEN EPIC BONUS',
    titleEn: 'HIDDEN EPIC BONUS',
    descId: '12 Putaran Gratis Epik! Semua Kotak Emas tetap menempel sepanjang seluruh ronde bonus!',
    descEn: '12 Epic Free Spins! All Golden Squares remain sticky throughout the entire bonus!',
    volatilityId: 'Ekstrem',
    volatilityEn: 'Extreme',
    badgeText: 'EPIC 12 FS'
  }
];

const HISTORY_STORAGE_KEY = 'baserocky_le_rocky_history_v1';

async function sha256Hex(message: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(message);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // fallback
    }
  }
  let h = 2166136261;
  for (let i = 0; i < message.length; i++) {
    h ^= message.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0).toString(16).padStart(64, '7');
}

function getSymbolDef(id: LeRockySymbolId): LeRockySymbolDef {
  return LE_ROCKY_SYMBOLS.find(s => s.id === id) || LE_ROCKY_SYMBOLS[0];
}

function getClusterPayMultiplier(id: LeRockySymbolId, size: number): number {
  const def = getSymbolDef(id);
  if (size < 5 || def.category === 'scatter' || def.category === 'special') return 0;
  if (size >= 12) return def.pay12 * (size > 12 ? 1 + (size - 12) * 0.15 : 1);
  if (size >= 10) return def.pay10;
  if (size >= 8) return def.pay8;
  if (size >= 6) return def.pay6;
  return def.pay5;
}

function cloneGrid(grid: LeRockySymbolId[][]): LeRockySymbolId[][] {
  return grid.map(col => [...col]);
}

function cloneMatrix(m: number[][]): number[][] {
  return m.map(col => [...col]);
}

function createEmptyMatrix(): number[][] {
  return Array.from({ length: LE_ROCKY_COLS }, () => Array(LE_ROCKY_ROWS).fill(0));
}

function findConnectedClusters(grid: LeRockySymbolId[][]) {
  const visited: boolean[][] = Array.from({ length: LE_ROCKY_COLS }, () =>
    Array(LE_ROCKY_ROWS).fill(false)
  );
  const clusters: {
    symbolId: LeRockySymbolId;
    coords: { col: number; row: number }[];
    multiplier: number;
  }[] = [];

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  for (let c = 0; c < LE_ROCKY_COLS; c++) {
    for (let r = 0; r < LE_ROCKY_ROWS; r++) {
      if (visited[c][r]) continue;
      const sym = grid[c][r];
      if (!sym || sym === 'FS' || sym === 'RAINBOW_HOOK') {
        visited[c][r] = true;
        continue;
      }

      const stack: [number, number][] = [[c, r]];
      const group: { col: number; row: number }[] = [];
      visited[c][r] = true;

      while (stack.length > 0) {
        const [cc, rr] = stack.pop()!;
        group.push({ col: cc, row: rr });
        for (const [dc, dr] of dirs) {
          const nc = cc + dc;
          const nr = rr + dr;
          if (
            nc >= 0 &&
            nc < LE_ROCKY_COLS &&
            nr >= 0 &&
            nr < LE_ROCKY_ROWS &&
            !visited[nc][nr] &&
            grid[nc][nr] === sym
          ) {
            visited[nc][nr] = true;
            stack.push([nc, nr]);
          }
        }
      }

      if (group.length >= 5) {
        const mult = getClusterPayMultiplier(sym, group.length);
        if (mult > 0) {
          clusters.push({
            symbolId: sym,
            coords: group,
            multiplier: Number(mult.toFixed(2))
          });
        }
      }
    }
  }

  return clusters;
}

export const leRockySlotService = {
  loadHistory(): LeRockyHistoryEntry[] {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveHistory(entries: LeRockyHistoryEntry[]): void {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 80)));
    } catch {
      // ignore
    }
  },

  buildSampleOpeningGrid(): LeRockySymbolId[][] {
    // Matches the visual variety of Screenshot 3 cleanly on initial board open
    return [
      ['10', 'BLUE_FISH', 'FS', 'BLUE_FISH', 'A'],
      ['K', 'K', 'WORM_HOOK', 'WORM_HOOK', '10'],
      ['Q', 'Q', 'ANCHOR', '10', '10'],
      ['A', 'A', 'WORM_HOOK', 'BLUE_FISH', 'K'],
      ['WORM_HOOK', 'WORM_HOOK', 'BLUE_FISH', 'BLUE_FISH', 'BLUE_FISH'],
      ['A', 'ANCHOR', 'ANCHOR', '10', '10']
    ];
  },

  pickWeightedSymbol(
    randVal: number,
    options: {
      featureMode: LeRockyFeatureMode;
      inBonus: LeRockyBonusKind;
      allowSpecial: boolean;
      rainbowBoost?: number;
    }
  ): LeRockySymbolId {
    const { featureMode, inBonus, allowSpecial, rainbowBoost = 1 } = options;
    const weighted: { id: LeRockySymbolId; w: number }[] = LE_ROCKY_SYMBOLS.map(s => {
      let w = s.weight;
      if (s.id === 'FS') {
        if (!allowSpecial) w = 0;
        else if (featureMode === 'bonushunt') w = s.weight * 4.4;
        else if (inBonus !== 'none') w = s.weight * 0.7;
      } else if (s.id === 'RAINBOW_HOOK') {
        if (!allowSpecial) w = 0;
        else if (inBonus === 'hidden_epic') w = s.weight * 3.2 * rainbowBoost;
        else if (inBonus === 'bonus_bounty') w = s.weight * 2.2 * rainbowBoost;
        else w = s.weight * rainbowBoost;
      }
      return { id: s.id, w };
    });

    const total = weighted.reduce((sum, item) => sum + item.w, 0);
    let cursor = Math.max(0, Math.min(0.99999, randVal)) * total;
    for (const item of weighted) {
      if (cursor < item.w) return item.id;
      cursor -= item.w;
    }
    return '10';
  },

  async executeSpin(params: {
    userAddress: string;
    currency: string;
    baseBet: number;
    featureMode: LeRockyFeatureMode;
    nonce: number;
    inBonusMode?: LeRockyBonusKind;
    existingGoldenSquares?: number[][];
    bigCatchLevel?: number; // 0..3 upgrades coin floor
    userOverride?: UserGameRtpOverride | null;
    userStats?: PlayerGameStats | null;
  }): Promise<LeRockySpinOutcome> {
    const {
      userAddress,
      currency,
      baseBet,
      featureMode,
      nonce,
      inBonusMode = 'none',
      existingGoldenSquares,
      bigCatchLevel = 0,
      userOverride: passedOverride,
      userStats
    } = params;

    const policy = slotEngineService.resolveEffectiveSlotPolicy({
      userAddress,
      gameId: 'le_rocky',
      userOverride: passedOverride
    });
    const resolvedMode = policy.controlMode;
    const effectiveRtp = policy.rtpPercent;

    const buyOpt = LE_ROCKY_BUY_OPTIONS.find(o => o.id === featureMode);
    const totalCost =
      inBonusMode !== 'none'
        ? 0
        : Number((baseBet * (buyOpt ? buyOpt.costMult : 1)).toFixed(8));

    const clientSeed = `${(userAddress || 'guest').toLowerCase()}-lerocky-${nonce}-${Date.now()}`;
    const combo = `${policy.serverSeed}:${clientSeed}:${nonce}`;
    const resultHash = await sha256Hex(combo);

    let rngIdx = 0;
    const nextRand = (): number => {
      const hex = resultHash.slice((rngIdx * 5) % 56, ((rngIdx * 5) % 56) + 8);
      rngIdx++;
      const parsed = parseInt(hex, 16);
      const jitter = Math.floor(Math.random() * 10000);
      return (((Number.isFinite(parsed) ? parsed : 0) + jitter) % 100000) / 100000;
    };

    const grid: LeRockySymbolId[][] = Array.from({ length: LE_ROCKY_COLS }, () =>
      Array(LE_ROCKY_ROWS).fill('10')
    );

    const goldenMatrix = existingGoldenSquares
      ? cloneMatrix(existingGoldenSquares)
      : createEmptyMatrix();

    // Determine initial scatter placements for direct Bonus Buys
    const forcedScatters: { col: number; row: number }[] = [];
    if (inBonusMode === 'none' && (featureMode === 'bonus_bounty' || featureMode === 'hidden_epic')) {
      const needed = featureMode === 'hidden_epic' ? 5 : 3 + (nextRand() < 0.18 ? 1 : 0);
      while (forcedScatters.length < needed) {
        const c = Math.floor(nextRand() * LE_ROCKY_COLS);
        const r = Math.floor(nextRand() * LE_ROCKY_ROWS);
        if (!forcedScatters.some(p => p.col === c && p.row === r)) {
          forcedScatters.push({ col: c, row: r });
        }
      }
    }

    const rainbowBoost =
      featureMode === 'golden_catch'
        ? 4.0
        : resolvedMode === 'force_win'
        ? 3.0
        : 1.0;

    for (let c = 0; c < LE_ROCKY_COLS; c++) {
      for (let r = 0; r < LE_ROCKY_ROWS; r++) {
        if (forcedScatters.some(p => p.col === c && p.row === r)) {
          grid[c][r] = 'FS';
        } else {
          grid[c][r] = this.pickWeightedSymbol(nextRand(), {
            featureMode,
            inBonus: inBonusMode,
            allowSpecial: true,
            rainbowBoost
          });
        }
      }
    }

    // Guarantee Golden Catch FeatureSpins or force_win has a crisp connected cluster + Rainbow Hook
    const injectCluster = (targetSym: LeRockySymbolId, size: number) => {
      const startC = Math.floor(nextRand() * (LE_ROCKY_COLS - 2));
      const startR = Math.floor(nextRand() * (LE_ROCKY_ROWS - 2));
      const coords: [number, number][] = [
        [startC, startR],
        [startC + 1, startR],
        [startC + 1, startR + 1],
        [startC, startR + 1],
        [startC + 2, startR + 1],
        [startC + 2, startR],
        [startC + 1, startR + 2],
        [startC + 2, startR + 2]
      ];
      for (let i = 0; i < Math.min(size, coords.length); i++) {
        const [cc, rr] = coords[i];
        if (cc < LE_ROCKY_COLS && rr < LE_ROCKY_ROWS && grid[cc][rr] !== 'FS') {
          grid[cc][rr] = targetSym;
        }
      }
    };

    const ensureNoClusters = (targetGrid: LeRockySymbolId[][]) => {
      const lowCycle: LeRockySymbolId[] = ['10', 'J', 'Q', 'K', 'A', 'WORM_HOOK', 'BLUE_FISH'];
      for (let pass = 0; pass < 16; pass++) {
        const clusters = findConnectedClusters(targetGrid);
        if (clusters.length === 0) break;
        for (const cl of clusters) {
          for (let i = 0; i < cl.coords.length; i += 2) {
            const { col, row } = cl.coords[i];
            const alt = lowCycle[(col * 3 + row * 2 + pass) % lowCycle.length];
            if (alt !== cl.symbolId) targetGrid[col][row] = alt;
          }
        }
      }
      // Deterministic anti-cluster checkerboard fallback if any cluster still exists
      if (findConnectedClusters(targetGrid).length > 0) {
        const safeCycle: LeRockySymbolId[] = ['10', 'J', 'Q', 'K', 'A'];
        for (let c = 0; c < LE_ROCKY_COLS; c++) {
          for (let r = 0; r < LE_ROCKY_ROWS; r++) {
            if (targetGrid[c][r] !== 'FS') {
              targetGrid[c][r] = safeCycle[(c * 2 + r) % safeCycle.length];
            }
          }
        }
      }
      // Also strip RAINBOW_HOOK & cap FS below 3 on force_lose
      let fsCount = 0;
      for (let c = 0; c < LE_ROCKY_COLS; c++) {
        for (let r = 0; r < LE_ROCKY_ROWS; r++) {
          if (targetGrid[c][r] === 'RAINBOW_HOOK') {
            targetGrid[c][r] = lowCycle[(c + r) % 5];
          } else if (targetGrid[c][r] === 'FS') {
            fsCount++;
            if (fsCount >= 3) {
              targetGrid[c][r] = lowCycle[(c + r + 1) % 5];
            }
          }
        }
      }
    };

    if (inBonusMode === 'none' && featureMode === 'golden_catch') {
      injectCluster('BLUE_FISH', 7);
      // Place Rainbow Hook in a non-cluster cell
      const rc = LE_ROCKY_COLS - 1;
      const rr = LE_ROCKY_ROWS - 1;
      if (grid[rc][rr] !== 'FS') grid[rc][rr] = 'RAINBOW_HOOK';
    } else if (resolvedMode === 'force_lose' && featureMode !== 'bonus_bounty' && featureMode !== 'hidden_epic') {
      ensureNoClusters(grid);
    } else if (resolvedMode === 'force_win') {
      const highPool: LeRockySymbolId[] = ['BLUE_FISH', 'ANCHOR', 'GOLDEN_LURE'];
      injectCluster(highPool[Math.floor(nextRand() * highPool.length)], 7 + (nextRand() < 0.45 ? 1 : 0));
      if (inBonusMode !== 'none' || nextRand() < 0.78) {
        const rc = 0;
        const rr = LE_ROCKY_ROWS - 1;
        if (grid[rc][rr] !== 'FS') grid[rc][rr] = 'RAINBOW_HOOK';
      }
    } else {
      // Auto RTP tuning balanced against player history (supports 5% - 110% RTP)
      const actualUserRtp =
        userStats && userStats.totalVolumeIdr > 0
          ? (userStats.totalPayoutIdr / userStats.totalVolumeIdr) * 100
          : effectiveRtp;
      const deficit = effectiveRtp - actualUserRtp;
      const initialClusters = findConnectedClusters(grid);
      if (
        initialClusters.length > 0 &&
        featureMode !== 'bonus_bounty' &&
        featureMode !== 'hidden_epic' &&
        inBonusMode === 'none'
      ) {
        let allowProb: number;
        if (effectiveRtp < 70 && userStats && userStats.totalVolumeIdr > 0 && actualUserRtp > effectiveRtp + 5) {
          allowProb = Math.max(0.02, effectiveRtp / 180);
        } else if (effectiveRtp <= 35) {
          allowProb = Math.max(0.03, Math.min(0.32, (effectiveRtp + Math.max(0, deficit) * 0.25) / 115));
        } else {
          allowProb = Math.max(0.04, Math.min(0.98, (effectiveRtp + deficit * 0.45) / 108));
        }
        if (nextRand() > allowProb) {
          ensureNoClusters(grid);
        }
      } else if (initialClusters.length === 0 && (inBonusMode !== 'none' || (effectiveRtp >= 65 && deficit > 10) || effectiveRtp >= 99)) {
        const boost = inBonusMode !== 'none'
          ? Math.max(0.12, Math.min(0.58, 0.58 * (effectiveRtp / 96.5)))
          : Math.min(0.58, Math.max(0.1, (effectiveRtp - 80 + Math.max(0, deficit) * 0.5) / 58));
        if (nextRand() < boost) {
          const symPool: LeRockySymbolId[] = ['10', 'J', 'Q', 'K', 'A', 'WORM_HOOK', 'BLUE_FISH'];
          injectCluster(symPool[Math.floor(nextRand() * symPool.length)], 5 + (nextRand() < 0.35 ? 1 : 0));
        }
      }
    }

    const initialGrid = cloneGrid(grid);

    // Run Cluster Cascade Loop
    let currentGrid = cloneGrid(grid);
    const cascades: LeRockyCascadeStep[] = [];
    let clusterWinMult = 0;
    const isBonusBuyTrigger =
      inBonusMode === 'none' && (featureMode === 'bonus_bounty' || featureMode === 'hidden_epic');
    const maxSteps = resolvedMode === 'force_lose' && !isBonusBuyTrigger ? 0 : 12;

    for (let step = 1; step <= maxSteps; step++) {
      const clusters = findConnectedClusters(currentGrid);
      if (clusters.length === 0) break;

      const explodingCoords: { col: number; row: number }[] = [];
      let stepMult = 0;

      for (const cl of clusters) {
        stepMult += cl.multiplier;
        for (const coord of cl.coords) {
          explodingCoords.push(coord);
          // Mark / upgrade Golden Square (tier 1 -> 2 -> 3)
          const curTier = goldenMatrix[coord.col][coord.row] || 0;
          goldenMatrix[coord.col][coord.row] = Math.min(3, curTier + 1);
        }
      }

      clusterWinMult += stepMult;

      // Gravity tumble per column
      const nextGrid: LeRockySymbolId[][] = Array.from({ length: LE_ROCKY_COLS }, () => []);
      for (let c = 0; c < LE_ROCKY_COLS; c++) {
        const surviving: LeRockySymbolId[] = [];
        for (let r = LE_ROCKY_ROWS - 1; r >= 0; r--) {
          const isBoom = explodingCoords.some(p => p.col === c && p.row === r);
          if (!isBoom) {
            surviving.unshift(currentGrid[c][r]);
          }
        }
        while (surviving.length < LE_ROCKY_ROWS) {
          surviving.unshift(
            this.pickWeightedSymbol(nextRand(), {
              featureMode,
              inBonus: inBonusMode,
              allowSpecial: step <= 2,
              rainbowBoost: inBonusMode !== 'none' ? 1.8 : 1.0
            })
          );
        }
        nextGrid[c] = surviving;
      }

      cascades.push({
        step,
        grid: cloneGrid(currentGrid),
        nextGrid: cloneGrid(nextGrid),
        clusters,
        explodingCoords,
        markedSquaresAfterStep: cloneMatrix(goldenMatrix),
        stepMultiplier: Number(stepMult.toFixed(2))
      });

      currentGrid = nextGrid;
    }

    // Count FS Scatters and Rainbow Hooks on final settled grid
    let scatterCount = 0;
    let hasRainbow = false;
    let markedCount = 0;
    for (let c = 0; c < LE_ROCKY_COLS; c++) {
      for (let r = 0; r < LE_ROCKY_ROWS; r++) {
        if (currentGrid[c][r] === 'FS') scatterCount++;
        if (currentGrid[c][r] === 'RAINBOW_HOOK') hasRainbow = true;
        if (goldenMatrix[c][r] > 0) markedCount++;
      }
    }

    // In Golden Catch FeatureSpins or Bonus modes, block rainbow coin reveals during force_lose
    const rainbowTriggered = resolvedMode !== 'force_lose' && hasRainbow && markedCount > 0;
    const goldenReveals: GoldenSquareRevealItem[] = [];
    let goldenRevealWinMult = 0;

    if (rainbowTriggered) {
      // First reveal all marked Golden Squares
      const coinItems: GoldenSquareRevealItem[] = [];
      for (let c = 0; c < LE_ROCKY_COLS; c++) {
        for (let r = 0; r < LE_ROCKY_ROWS; r++) {
          const tier = goldenMatrix[c][r];
          if (tier <= 0) continue;

          const effectiveTier = Math.min(3, tier + (bigCatchLevel >= 2 ? 1 : 0));
          const roll = nextRand();

          let revealType: GoldenSquareRevealType = 'bronze_coin';
          let val = 1;

          if (roll < 0.08 && markedCount >= 4) {
            revealType = 'clover_mult';
            const multPool = effectiveTier >= 3 ? [3, 5, 10] : [2, 3, 4];
            val = multPool[Math.floor(nextRand() * multPool.length)];
          } else if (effectiveTier === 1 && bigCatchLevel === 0) {
            const pool = [0.5, 1, 2, 3, 4];
            revealType = 'bronze_coin';
            val = pool[Math.floor(nextRand() * pool.length)];
          } else if (effectiveTier === 2 || (effectiveTier === 1 && bigCatchLevel >= 1)) {
            const pool = [5, 10, 15, 20];
            revealType = 'silver_coin';
            val = pool[Math.floor(nextRand() * pool.length)];
          } else {
            const pool = [25, 50, 100, 250, 500];
            // Weight lower gold coins more heavily
            const weightedIdx = Math.floor(Math.pow(nextRand(), 2.2) * pool.length);
            revealType = 'gold_coin';
            val = pool[Math.min(pool.length - 1, weightedIdx)];
          }

          coinItems.push({
            col: c,
            row: r,
            tier: effectiveTier,
            revealType,
            value: val
          });
        }
      }

      // Apply Clover adjacent multipliers (8-connected neighbors)
      for (const clover of coinItems.filter(i => i.revealType === 'clover_mult')) {
        for (const target of coinItems) {
          if (target.revealType === 'clover_mult') continue;
          if (
            Math.abs(target.col - clover.col) <= 1 &&
            Math.abs(target.row - clover.row) <= 1
          ) {
            target.value = Number((target.value * clover.value).toFixed(2));
          }
        }
      }

      for (const item of coinItems) {
        goldenReveals.push(item);
        if (item.revealType !== 'clover_mult') {
          goldenRevealWinMult += item.value;
        }
      }
    }

    let totalMultiplier = Number((clusterWinMult + goldenRevealWinMult).toFixed(2));
    let isMaxWin = false;
    const cap = Math.max(100, policy.maxwinMultiplier || LE_ROCKY_MAX_WIN_MULT);
    if (totalMultiplier >= cap) {
      totalMultiplier = cap;
      isMaxWin = true;
    }

    const payoutAmount = Number((baseBet * totalMultiplier).toFixed(8));

    // Bonus Trigger check
    let triggeredBonus: LeRockyBonusKind = 'none';
    let awardedFreeSpins = 0;

    if (inBonusMode === 'none') {
      if (scatterCount >= 5 || featureMode === 'hidden_epic') {
        triggeredBonus = 'hidden_epic';
        awardedFreeSpins = 12;
      } else if (scatterCount >= 3 || featureMode === 'bonus_bounty') {
        triggeredBonus = 'bonus_bounty';
        awardedFreeSpins = scatterCount >= 4 ? 12 : 10;
      }
    } else {
      // Retrigger during Free Spins!
      if (scatterCount >= 3) {
        awardedFreeSpins = scatterCount >= 4 ? 4 : 2;
      }
    }

    // Golden Squares clear after Rainbow Hook UNLESS in Hidden Epic Bonus!
    const goldenSquaresFinal = cloneMatrix(goldenMatrix);
    if (rainbowTriggered && inBonusMode !== 'hidden_epic') {
      for (let c = 0; c < LE_ROCKY_COLS; c++) {
        for (let r = 0; r < LE_ROCKY_ROWS; r++) {
          goldenSquaresFinal[c][r] = 0;
        }
      }
    }

    const bigCatchIncrement =
      inBonusMode !== 'none'
        ? (rainbowTriggered ? 1 : 0) + (cascades.length >= 2 ? 1 : 0)
        : 0;

    return {
      id: `lerocky_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      currency,
      baseBet,
      totalCost,
      featureMode,
      initialGrid,
      finalGrid: currentGrid,
      cascades,
      goldenSquaresFinal,
      rainbowTriggered,
      goldenReveals,
      clusterWinMult: Number(clusterWinMult.toFixed(2)),
      goldenRevealWinMult: Number(goldenRevealWinMult.toFixed(2)),
      totalMultiplier,
      payoutAmount,
      scatterCount,
      triggeredBonus,
      awardedFreeSpins,
      bigCatchIncrement,
      isMaxWin,
      clientSeed,
      nonce,
      resultHash
    };
  }
};
