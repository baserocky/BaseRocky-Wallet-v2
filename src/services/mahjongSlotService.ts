import { PlayerGameStats, UserGameRtpOverride } from '../types';
import { slotEngineService } from './slotEngineService';

export type MahjongSymbolId =
  | 'WILD'
  | 'SCATTER'
  | 'FA'      // 發 Green Dragon (highest paying regular)
  | 'ZHONG'   // 中 Red Dragon
  | 'BAIBAN'  // White Dragon (Blue ornate frame)
  | 'WAN8'    // 八萬 Eight Characters
  | 'BAM5'    // 5 Bamboo
  | 'DOT5'    // 5 Dots
  | 'BAM2'    // 2 Bamboo
  | 'DOT2';   // 2 Dots

export interface MahjongTileCell {
  id: string;
  symbol: MahjongSymbolId;
  goldPlated: boolean;       // Appears on reels 1, 2, 3; transforms into WILD on winning cascade!
  justTransformed?: boolean; // Set for tiles newly turned into WILD from gold-plated win
}

export interface MahjongSymbolDef {
  id: MahjongSymbolId;
  labelId: string;
  labelEn: string;
  category: 'wild' | 'scatter' | 'high' | 'mid' | 'low';
  weight: number;
  // Ways payout multipliers (× total bet) for 3, 4, 5 reels left-to-right
  pay3: number;
  pay4: number;
  pay5: number;
}

export const MAHJONG_REEL_HEIGHTS = [4, 5, 5, 5, 4] as const; // 4×5×5×5×4 = 2000 Ways
export const MAHJONG_REEL_COUNT = 5;
export const MAHJONG_BASE_MULTIPLIERS = [1, 2, 3, 5] as const;
export const MAHJONG_FS_MULTIPLIERS = [2, 4, 6, 10] as const;
export const MAHJONG_MAX_WIN_MULT = 10000;

export const MAHJONG_SYMBOLS: MahjongSymbolDef[] = [
  { id: 'WILD',    labelId: 'Wild Batang Emas', labelEn: 'Golden Wild Ingot', category: 'wild',    weight: 0,  pay3: 0,    pay4: 0,   pay5: 0 },
  { id: 'SCATTER', labelId: 'Scatter 胡',        labelEn: 'Scatter Hu',        category: 'scatter', weight: 3.1, pay3: 0,    pay4: 0,   pay5: 0 },
  { id: 'FA',      labelId: 'Naga Hijau 發',     labelEn: 'Green Dragon 發',   category: 'high',    weight: 6.5, pay3: 0.5,  pay4: 2.0, pay5: 5.0 },
  { id: 'ZHONG',   labelId: 'Naga Merah 中',     labelEn: 'Red Dragon 中',     category: 'high',    weight: 7.5, pay3: 0.4,  pay4: 1.5, pay5: 4.0 },
  { id: 'BAIBAN',  labelId: 'Bingkai Biru',      labelEn: 'White Dragon',      category: 'high',    weight: 9.0, pay3: 0.3,  pay4: 1.0, pay5: 3.0 },
  { id: 'WAN8',    labelId: 'Delapan Wan 八萬',  labelEn: '8 Characters 八萬', category: 'mid',     weight: 12.0, pay3: 0.25, pay4: 0.8, pay5: 2.0 },
  { id: 'BAM5',    labelId: '5 Bambu',           labelEn: '5 Bamboo',          category: 'mid',     weight: 14.5, pay3: 0.18, pay4: 0.5, pay5: 1.2 },
  { id: 'DOT5',    labelId: '5 Koin',            labelEn: '5 Dots',            category: 'mid',     weight: 14.5, pay3: 0.18, pay4: 0.5, pay5: 1.2 },
  { id: 'BAM2',    labelId: '2 Bambu',           labelEn: '2 Bamboo',          category: 'low',     weight: 17.5, pay3: 0.1,  pay4: 0.3, pay5: 0.7 },
  { id: 'DOT2',    labelId: '2 Koin',            labelEn: '2 Dots',            category: 'low',     weight: 17.5, pay3: 0.1,  pay4: 0.3, pay5: 0.7 }
];

const REGULAR_SYMBOLS: MahjongSymbolId[] = [
  'FA', 'ZHONG', 'BAIBAN', 'WAN8', 'BAM5', 'DOT5', 'BAM2', 'DOT2'
];

export interface MahjongWinLine {
  symbol: MahjongSymbolId;
  reelsMatched: number; // 3..5
  ways: number;
  coords: Array<{ reel: number; row: number }>;
  baseMult: number;
}

export interface MahjongCascadeStep {
  step: number; // 1-indexed
  gridBefore: MahjongTileCell[][];
  gridAfterTransform: MahjongTileCell[][]; // gold-plated winners become WILD here (non-gold removed)
  gridAfterDrop: MahjongTileCell[][];      // refilled grid after gravity cascade
  wins: MahjongWinLine[];
  winningCoords: Array<{ reel: number; row: number }>;
  transformedCoords: Array<{ reel: number; row: number }>; // gold-plated -> WILD
  multiplier: number; // 1/2/3/5 or 2/4/6/10
  stepBaseMult: number;
  stepTotalMult: number;
}

export interface MahjongSpinOutcome {
  id: string;
  timestamp: number;
  currency: string;
  betAmount: number;
  inFreeSpins: boolean;
  initialGrid: MahjongTileCell[][];
  finalGrid: MahjongTileCell[][];
  cascades: MahjongCascadeStep[];
  scatterCount: number;
  awardedFreeSpins: number; // 10 for 3 scatters, +2 per extra scatter
  totalMultiplier: number;
  payoutAmount: number;
  isMaxWin: boolean;
  highestWinTier: 'none' | 'win' | 'big' | 'mega' | 'super' | 'max';
  clientSeed: string;
  nonce: number;
  resultHash: string;
}

export interface MahjongHistoryEntry {
  id: string;
  timestamp: number;
  currency: string;
  betAmount: number;
  multiplier: number;
  payout: number;
  pnl: number;
  isWin: boolean;
  scatterCount: number;
  cascades: number;
  inFreeSpins: boolean;
  resultHash: string;
  clientSeed: string;
  nonce: number;
}

const HISTORY_STORAGE_KEY = 'baserocky_mahjong_fortune_history_v1';

let tileUid = 1;
function makeTileId(): string {
  tileUid = (tileUid + 1) % 1_000_000_000;
  return `mj_${Date.now().toString(36)}_${tileUid}`;
}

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
  return Math.abs(h >>> 0).toString(16).padStart(64, '5');
}

function cloneGrid(grid: MahjongTileCell[][]): MahjongTileCell[][] {
  return grid.map(col => col.map(cell => ({ ...cell })));
}

function getSymbolDef(sym: MahjongSymbolId): MahjongSymbolDef {
  return MAHJONG_SYMBOLS.find(s => s.id === sym) || MAHJONG_SYMBOLS[9];
}

function countScatters(grid: MahjongTileCell[][]): number {
  let count = 0;
  for (let r = 0; r < MAHJONG_REEL_COUNT; r++) {
    for (let row = 0; row < grid[r].length; row++) {
      if (grid[r][row].symbol === 'SCATTER') count++;
    }
  }
  return count;
}

function evaluateWaysWins(grid: MahjongTileCell[][]): MahjongWinLine[] {
  const wins: MahjongWinLine[] = [];

  for (const sym of REGULAR_SYMBOLS) {
    const matchesPerReel: number[][] = [];
    for (let r = 0; r < MAHJONG_REEL_COUNT; r++) {
      const matchingRows: number[] = [];
      for (let row = 0; row < grid[r].length; row++) {
        const cellSym = grid[r][row].symbol;
        if (cellSym === sym || cellSym === 'WILD') {
          matchingRows.push(row);
        }
      }
      if (matchingRows.length === 0) break;
      matchesPerReel.push(matchingRows);
    }

    if (matchesPerReel.length >= 3) {
      const reelsMatched = matchesPerReel.length;
      const ways = matchesPerReel.reduce((acc, rows) => acc * rows.length, 1);
      const def = getSymbolDef(sym);
      const unitPay =
        reelsMatched >= 5 ? def.pay5 : reelsMatched === 4 ? def.pay4 : def.pay3;
      const baseMult = Number((unitPay * Math.min(ways, 24) * 0.48 + unitPay * Math.max(0, ways - 24) * 0.18).toFixed(2));
      if (baseMult > 0) {
        const coords: Array<{ reel: number; row: number }> = [];
        matchesPerReel.forEach((rows, rIdx) => {
          rows.forEach(row => coords.push({ reel: rIdx, row }));
        });
        wins.push({ symbol: sym, reelsMatched, ways, coords, baseMult });
      }
    }
  }

  return wins;
}

export function getMahjongWinTier(
  multiplier: number,
  maxWinMult = MAHJONG_MAX_WIN_MULT
): 'none' | 'win' | 'big' | 'mega' | 'super' | 'max' {
  if (multiplier <= 0) return 'none';
  if (multiplier >= maxWinMult) return 'max';
  if (multiplier >= 75) return 'super';
  if (multiplier >= 35) return 'mega';
  if (multiplier >= 15) return 'big';
  return 'win';
}

export const mahjongSlotService = {
  loadHistory(): MahjongHistoryEntry[] {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveHistory(entries: MahjongHistoryEntry[]): void {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 80)));
    } catch {
      // ignore
    }
  },

  buildSampleOpeningGrid(): MahjongTileCell[][] {
    const preset: MahjongSymbolId[][] = [
      ['WAN8', 'BAM5', 'FA', 'DOT2'],
      ['DOT5', 'ZHONG', 'BAM2', 'BAIBAN', 'FA'],
      ['BAM2', 'SCATTER', 'ZHONG', 'WAN8', 'DOT5'],
      ['FA', 'DOT2', 'BAM5', 'SCATTER', 'BAIBAN'],
      ['BAIBAN', 'WAN8', 'DOT5', 'ZHONG']
    ];
    return preset.map((col, r) =>
      col.map((sym, row) => ({
        id: `sample_${r}_${row}`,
        symbol: sym,
        goldPlated: (r === 1 && row === 1) || (r === 2 && row === 2) || (r === 3 && row === 2)
      }))
    );
  },

  buildRandomSpinBlurGrid(): MahjongTileCell[][] {
    return MAHJONG_REEL_HEIGHTS.map((h, r) =>
      Array.from({ length: h }, (_, row) => {
        const sym = REGULAR_SYMBOLS[Math.floor(Math.random() * REGULAR_SYMBOLS.length)];
        return {
          id: `blur_${r}_${row}_${Math.random()}`,
          symbol: sym,
          goldPlated: r >= 1 && r <= 3 && Math.random() < 0.25
        };
      })
    );
  },

  pickSymbol(
    randVal: number,
    opts: { allowScatter: boolean; scatterBoost?: number; highBoost?: number }
  ): MahjongSymbolId {
    const { allowScatter, scatterBoost = 1, highBoost = 1 } = opts;
    const weighted = MAHJONG_SYMBOLS.filter(s => s.id !== 'WILD').map(s => {
      let w = s.weight;
      if (s.id === 'SCATTER') {
        w = allowScatter ? s.weight * scatterBoost : 0;
      } else if (s.category === 'high') {
        w = s.weight * highBoost;
      }
      return { id: s.id, w };
    });
    const total = weighted.reduce((sum, x) => sum + x.w, 0);
    let cursor = Math.max(0, Math.min(0.99999, randVal)) * total;
    for (const item of weighted) {
      if (cursor < item.w) return item.id;
      cursor -= item.w;
    }
    return 'DOT2';
  },

  makeTile(
    randSym: number,
    randGold: number,
    reelIdx: number,
    opts: { allowScatter: boolean; inFreeSpins: boolean; scatterBoost?: number; highBoost?: number; goldChance?: number }
  ): MahjongTileCell {
    const sym = this.pickSymbol(randSym, opts);
    let goldPlated = false;
    if (sym !== 'SCATTER' && reelIdx >= 1 && reelIdx <= 3) {
      if (opts.inFreeSpins && reelIdx === 2) {
        // Signature Mahjong Ways 2 Free Spins rule: ALL reel-3 symbols are gold-plated!
        goldPlated = true;
      } else {
        const baseChance = opts.goldChance ?? (opts.inFreeSpins ? 0.34 : 0.22);
        goldPlated = randGold < baseChance;
      }
    }
    return {
      id: makeTileId(),
      symbol: sym,
      goldPlated
    };
  },

  async executeSpin(params: {
    userAddress: string;
    currency: string;
    betAmount: number;
    nonce: number;
    inFreeSpins?: boolean;
    buyFreeSpins?: boolean;
    userOverride?: UserGameRtpOverride | null;
    userStats?: PlayerGameStats | null;
  }): Promise<MahjongSpinOutcome> {
    const {
      userAddress,
      currency,
      betAmount,
      nonce,
      inFreeSpins = false,
      buyFreeSpins = false,
      userOverride: passedOverride,
      userStats
    } = params;

    // Unified Slot Engine RTP & Admin Policy
    const policy = slotEngineService.resolveEffectiveSlotPolicy({
      userAddress,
      gameId: 'mahjong_fortune',
      userOverride: passedOverride
    });
    const controlMode = policy.controlMode;
    const effectiveRtp = policy.rtpPercent;
    const maxWinCap = Math.max(100, policy.maxwinMultiplier || MAHJONG_MAX_WIN_MULT);

    const clientSeed = `${(userAddress || 'guest').toLowerCase()}-mahjong-${nonce}-${Date.now()}`;
    const resultHash = await sha256Hex(`${policy.serverSeed}:${clientSeed}:${nonce}`);

    let rngIdx = 0;
    const nextRand = (): number => {
      const slice = resultHash.slice((rngIdx * 5) % 56, ((rngIdx * 5) % 56) + 8);
      rngIdx++;
      const parsed = parseInt(slice, 16);
      const jitter = Math.floor(Math.random() * 10000);
      return (((Number.isFinite(parsed) ? parsed : 0) + jitter) % 100000) / 100000;
    };

    const actualUserRtp =
      userStats && userStats.totalVolumeIdr > 0
        ? (userStats.totalPayoutIdr / userStats.totalVolumeIdr) * 100
        : effectiveRtp;
    const deficit = effectiveRtp - actualUserRtp;

    const scatterBoost =
      buyFreeSpins
        ? 4.0
        : controlMode === 'force_lose'
        ? 0
        : controlMode === 'force_win'
        ? 2.2
        : inFreeSpins
        ? 0.55
        : effectiveRtp >= 98
        ? 1.35
        : effectiveRtp < 70
        ? 0.45
        : 0.9;

    const highBoost =
      controlMode === 'force_win' ? 1.8 : inFreeSpins ? 1.25 : 1.0;
    const goldChance =
      controlMode === 'force_win' ? 0.55 : inFreeSpins ? 0.36 : 0.24;

    const grid: MahjongTileCell[][] = MAHJONG_REEL_HEIGHTS.map((height, r) =>
      Array.from({ length: height }, () =>
        this.makeTile(nextRand(), nextRand(), r, {
          allowScatter: controlMode !== 'force_lose',
          inFreeSpins,
          scatterBoost,
          highBoost,
          goldChance
        })
      )
    );

    const ensureNoWins = (targetGrid: MahjongTileCell[][]) => {
      const reel0Symbols = new Set(targetGrid[0].map(cell => cell.symbol));
      const safeSymbol =
        REGULAR_SYMBOLS.find(sym => !reel0Symbols.has(sym)) || REGULAR_SYMBOLS[0];
      for (let pass = 0; pass < 8; pass++) {
        const wins = evaluateWaysWins(targetGrid);
        if (wins.length === 0) break;
        for (const w of wins) {
          for (const c of w.coords) {
            if (c.reel === 2) {
              const alt =
                REGULAR_SYMBOLS.find(sym => !reel0Symbols.has(sym) && sym !== w.symbol) ||
                safeSymbol;
              targetGrid[c.reel][c.row] = {
                ...targetGrid[c.reel][c.row],
                symbol: alt,
                goldPlated: inFreeSpins ? true : targetGrid[c.reel][c.row].goldPlated
              };
            }
          }
        }
      }
      // Absolute guarantee: if any way still survives (e.g. reel 0 covers all regular symbols), clear reel 1 & 2 match
      if (evaluateWaysWins(targetGrid).length > 0) {
        for (let row = 0; row < targetGrid[2].length; row++) {
          targetGrid[2][row] = {
            ...targetGrid[2][row],
            symbol: safeSymbol,
            goldPlated: false
          };
        }
      }
      // Cap scatters below 3 when losing
      let sc = 0;
      for (let r = 0; r < MAHJONG_REEL_COUNT; r++) {
        for (let row = 0; row < targetGrid[r].length; row++) {
          if (targetGrid[r][row].symbol === 'SCATTER') {
            sc++;
            if (sc >= 3) {
              targetGrid[r][row] = {
                ...targetGrid[r][row],
                symbol: safeSymbol
              };
            }
          }
        }
      }
    };

    const injectWinningWay = (sym: MahjongSymbolId, reelsSpan: number, goldMiddle = true) => {
      for (let r = 0; r < Math.min(reelsSpan, MAHJONG_REEL_COUNT); r++) {
        const row = Math.floor(nextRand() * targetHeight(r));
        targetSet(r, row, sym, goldMiddle && r >= 1 && r <= 3);
        // Add a second matching tile on middle reels for dramatic multi-way cascades
        if (r >= 1 && r <= 2 && nextRand() < 0.65) {
          const row2 = (row + 1) % targetHeight(r);
          targetSet(r, row2, sym, r === 2 ? true : nextRand() < 0.55);
        }
      }
    };
    const targetHeight = (r: number) => MAHJONG_REEL_HEIGHTS[r];
    const targetSet = (r: number, row: number, sym: MahjongSymbolId, gold: boolean) => {
      if (grid[r][row].symbol === 'SCATTER') return;
      grid[r][row] = {
        id: makeTileId(),
        symbol: sym,
        goldPlated: sym !== 'SCATTER' && r >= 1 && r <= 3 && (gold || (inFreeSpins && r === 2))
      };
    };

    // Place 3 scatters if directly bought or lucky
    if (buyFreeSpins && !inFreeSpins) {
      let placed = countScatters(grid);
      const reelOrder = [0, 2, 4, 1, 3];
      for (const r of reelOrder) {
        if (placed >= 3) break;
        const row = Math.floor(nextRand() * grid[r].length);
        if (grid[r][row].symbol !== 'SCATTER') {
          grid[r][row] = { id: makeTileId(), symbol: 'SCATTER', goldPlated: false };
          placed++;
        }
      }
    }

    // Apply unified Slot Engine RTP & Admin Overrides
    if (controlMode === 'force_lose' && !buyFreeSpins) {
      ensureNoWins(grid);
    } else if (controlMode === 'force_win') {
      const highSym: MahjongSymbolId =
        nextRand() < 0.45 ? 'FA' : nextRand() < 0.75 ? 'ZHONG' : 'BAIBAN';
      injectWinningWay(highSym, nextRand() < 0.45 ? 5 : 4, true);
      if (nextRand() < 0.25 && !inFreeSpins) {
        // Occasional scatter tease/trigger on force win
        [0, 2, 4].forEach(r => {
          const row = Math.floor(nextRand() * grid[r].length);
          grid[r][row] = { id: makeTileId(), symbol: 'SCATTER', goldPlated: false };
        });
      }
    } else if (!buyFreeSpins) {
      // Auto-RTP balance calibrated from effectiveRtp (5% - 110%)
      const initialWins = evaluateWaysWins(grid);
      if (initialWins.length > 0 && !inFreeSpins) {
        let allowProb: number;
        if (effectiveRtp < 70 && userStats && userStats.totalVolumeIdr > 0 && actualUserRtp > effectiveRtp + 5) {
          allowProb = Math.max(0.04, effectiveRtp / 170);
        } else if (effectiveRtp <= 35) {
          allowProb = Math.max(0.05, Math.min(0.35, (effectiveRtp + Math.max(0, deficit) * 0.25) / 110));
        } else {
          allowProb = Math.max(0.08, Math.min(0.96, (effectiveRtp + deficit * 0.42) / 104));
        }
        if (nextRand() > allowProb) {
          ensureNoWins(grid);
        }
      } else if (initialWins.length === 0) {
        const boost = inFreeSpins
          ? Math.max(0.18, Math.min(0.56, 0.52 * (effectiveRtp / 96.5)))
          : effectiveRtp >= 98 || deficit > 12
          ? Math.min(0.45, Math.max(0.12, (effectiveRtp - 78 + Math.max(0, deficit) * 0.45) / 60))
          : 0;
        if (nextRand() < boost) {
          const pool: MahjongSymbolId[] = ['FA', 'ZHONG', 'BAIBAN', 'WAN8', 'BAM5', 'DOT5'];
          injectWinningWay(pool[Math.floor(nextRand() * pool.length)], nextRand() < 0.35 ? 4 : 3, true);
        }
      }
    }

    // Cap scatters to max 4 on non-buy spins for balanced drama
    let seenSc = 0;
    for (let r = 0; r < MAHJONG_REEL_COUNT; r++) {
      for (let row = 0; row < grid[r].length; row++) {
        if (grid[r][row].symbol === 'SCATTER') {
          seenSc++;
          if (seenSc > 4 || (inFreeSpins && seenSc > 3 && nextRand() < 0.7)) {
            grid[r][row] = {
              id: makeTileId(),
              symbol: REGULAR_SYMBOLS[(r + row) % REGULAR_SYMBOLS.length],
              goldPlated: inFreeSpins && r === 2
            };
          }
        }
      }
    }

    const initialGrid = cloneGrid(grid);
    const multRail = inFreeSpins ? MAHJONG_FS_MULTIPLIERS : MAHJONG_BASE_MULTIPLIERS;
    const cascades: MahjongCascadeStep[] = [];
    let currentGrid = cloneGrid(grid);
    let totalMultiplier = 0;
    const maxSteps = controlMode === 'force_lose' ? 0 : 12;

    for (let step = 1; step <= maxSteps; step++) {
      const wins = evaluateWaysWins(currentGrid);
      if (wins.length === 0) break;

      const winKeySet = new Set<string>();
      let stepBaseMult = 0;
      for (const w of wins) {
        stepBaseMult += w.baseMult;
        for (const c of w.coords) {
          winKeySet.add(`${c.reel}-${c.row}`);
        }
      }

      const multiplier = multRail[Math.min(multRail.length - 1, step - 1)];
      const stepTotalMult = Number((stepBaseMult * multiplier).toFixed(2));
      totalMultiplier += stepTotalMult;

      const winningCoords: Array<{ reel: number; row: number }> = [];
      const transformedCoords: Array<{ reel: number; row: number }> = [];

      const gridAfterTransform = cloneGrid(currentGrid);
      for (let r = 0; r < MAHJONG_REEL_COUNT; r++) {
        for (let row = 0; row < gridAfterTransform[r].length; row++) {
          const key = `${r}-${row}`;
          if (!winKeySet.has(key)) continue;
          winningCoords.push({ reel: r, row });
          const cell = gridAfterTransform[r][row];
          if (cell.goldPlated && cell.symbol !== 'WILD' && cell.symbol !== 'SCATTER') {
            // Signature mechanic: winning GOLD-PLATED tile transforms into WILD in-place!
            gridAfterTransform[r][row] = {
              id: makeTileId(),
              symbol: 'WILD',
              goldPlated: false,
              justTransformed: true
            };
            transformedCoords.push({ reel: r, row });
          }
        }
      }

      // Gravity tumble: remove non-gold winning tiles & regular wilds that won; keep transformed WILDs!
      const transformedKeySet = new Set(transformedCoords.map(c => `${c.reel}-${c.row}`));
      const gridAfterDrop: MahjongTileCell[][] = [];
      for (let r = 0; r < MAHJONG_REEL_COUNT; r++) {
        const height = MAHJONG_REEL_HEIGHTS[r];
        const survivors: MahjongTileCell[] = [];
        for (let row = height - 1; row >= 0; row--) {
          const key = `${r}-${row}`;
          if (transformedKeySet.has(key)) {
            survivors.unshift({ ...gridAfterTransform[r][row], justTransformed: false });
          } else if (!winKeySet.has(key)) {
            survivors.unshift({ ...currentGrid[r][row], justTransformed: false });
          }
        }
        while (survivors.length < height) {
          survivors.unshift(
            this.makeTile(nextRand(), nextRand(), r, {
              allowScatter: step <= 2 && controlMode !== 'force_lose',
              inFreeSpins,
              scatterBoost: scatterBoost * 0.5,
              highBoost,
              goldChance
            })
          );
        }
        gridAfterDrop.push(survivors);
      }

      cascades.push({
        step,
        gridBefore: cloneGrid(currentGrid),
        gridAfterTransform: cloneGrid(gridAfterTransform),
        gridAfterDrop: cloneGrid(gridAfterDrop),
        wins,
        winningCoords,
        transformedCoords,
        multiplier,
        stepBaseMult: Number(stepBaseMult.toFixed(2)),
        stepTotalMult
      });

      currentGrid = gridAfterDrop;
    }

    totalMultiplier = Number(totalMultiplier.toFixed(2));
    let isMaxWin = false;
    if (totalMultiplier >= maxWinCap) {
      totalMultiplier = maxWinCap;
      isMaxWin = true;
    }

    const payoutAmount = Number((betAmount * totalMultiplier).toFixed(8));
    const scatterCount = countScatters(currentGrid);
    const awardedFreeSpins =
      scatterCount >= 3 ? 10 + (scatterCount - 3) * 2 : 0;

    return {
      id: `mj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      currency,
      betAmount,
      inFreeSpins,
      initialGrid,
      finalGrid: currentGrid,
      cascades,
      scatterCount,
      awardedFreeSpins,
      totalMultiplier,
      payoutAmount,
      isMaxWin,
      highestWinTier: getMahjongWinTier(totalMultiplier, maxWinCap),
      clientSeed,
      nonce,
      resultHash
    };
  }
};
