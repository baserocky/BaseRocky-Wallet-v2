export type HiLoSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type HiLoChoice = 'higher' | 'same' | 'lower';

export interface HiLoCard {
  rank: number; // 1 (A) .. 13 (K)
  suit: HiLoSuit;
}

export interface HiLoTrailEntry {
  id: string;
  card: HiLoCard;
  action: 'start' | 'skip' | 'higher' | 'same' | 'lower';
  outcome: 'start' | 'skip' | 'win' | 'loss';
  multiplierAfter: number;
  stepMultiplier?: number;
}

export interface HiLoOddsOption {
  choice: HiLoChoice;
  labelId: string;
  labelEn: string;
  probability: number; // 0..1
  probabilityPct: string; // e.g. "53.85"
  stepMultiplier: number; // e.g. 1.84
  isEqualAllowed: boolean;
}

export interface HiLoSeeds {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

export interface HiLoRoundRecord {
  id: string;
  timestamp: number;
  currency: string;
  betAmount: number;
  multiplier: number;
  payout: number;
  pnl: number;
  outcome: 'win' | 'loss';
  guessesWon: number;
  skipsUsed: number;
  startCard: HiLoCard;
  lastCard: HiLoCard;
}

const HILO_SEEDS_KEY = 'baserocky_hilo_seeds_v1';
const HILO_HISTORY_KEY = 'baserocky_hilo_history_v1';
const HOUSE_EDGE = 0.01; // 1% classic HiLo edge

export const HILO_SUITS: HiLoSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export function getCardRankLabel(rank: number): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(Math.max(2, Math.min(10, Math.round(rank))));
}

export function getSuitSymbol(suit: HiLoSuit): string {
  switch (suit) {
    case 'hearts':
      return '♥';
    case 'diamonds':
      return '♦';
    case 'clubs':
      return '♣';
    default:
      return '♠';
  }
}

export function isRedSuit(suit: HiLoSuit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function getCardOdds(currentRank: number, houseEdge: number = HOUSE_EDGE): {
  higher: HiLoOddsOption;
  same: HiLoOddsOption;
  lower: HiLoOddsOption;
} {
  const rank = Math.max(1, Math.min(13, Math.round(currentRank)));
  const rtp = Math.max(0.5, Math.min(0.999, 1 - houseEdge));

  const calcMult = (prob: number): number => {
    if (prob <= 0) return 0;
    const raw = rtp / prob;
    return Math.max(1.01, Math.floor(raw * 100) / 100);
  };

  // Classic HiLo rules (matches Stake HiLo probabilities exactly):
  // - Rank 2..12: Higher = strictly > rank, Same = equal, Lower = strictly < rank
  // - Ace (1):    Higher = strictly > 1 (12/13), Same = equal (1/13), Lower = equal (1/13)
  // - King (13):  Higher = equal (1/13), Same = equal (1/13), Lower = strictly < 13 (12/13)
  const higherEqualAllowed = rank === 13;
  const lowerEqualAllowed = rank === 1;

  const higherCount = rank === 13 ? 1 : 13 - rank;
  const lowerCount = rank === 1 ? 1 : rank - 1;
  const sameCount = 1;

  const higherProb = higherCount / 13;
  const sameProb = sameCount / 13;
  const lowerProb = lowerCount / 13;

  return {
    higher: {
      choice: 'higher',
      labelId: higherEqualAllowed ? 'Sama / Tinggi' : 'Tinggi',
      labelEn: higherEqualAllowed ? 'Same' : 'Higher',
      probability: higherProb,
      probabilityPct: (higherProb * 100).toFixed(2),
      stepMultiplier: calcMult(higherProb),
      isEqualAllowed: higherEqualAllowed
    },
    same: {
      choice: 'same',
      labelId: 'Sama',
      labelEn: 'Same',
      probability: sameProb,
      probabilityPct: (sameProb * 100).toFixed(2),
      stepMultiplier: calcMult(sameProb),
      isEqualAllowed: true
    },
    lower: {
      choice: 'lower',
      labelId: lowerEqualAllowed ? 'Sama / Rendah' : 'Lebih rendah',
      labelEn: lowerEqualAllowed ? 'Same' : 'Lower',
      probability: lowerProb,
      probabilityPct: (lowerProb * 100).toFixed(2),
      stepMultiplier: calcMult(lowerProb),
      isEqualAllowed: lowerEqualAllowed
    }
  };
}

export function evaluateHiLoGuess(
  currentCard: HiLoCard,
  nextCard: HiLoCard,
  choice: HiLoChoice
): boolean {
  const cur = currentCard.rank;
  const nxt = nextCard.rank;

  if (choice === 'same') {
    return nxt === cur;
  }
  if (choice === 'higher') {
    if (cur === 13) return nxt === 13;
    return nxt > cur;
  }
  // choice === 'lower'
  if (cur === 1) return nxt === 1;
  return nxt < cur;
}

function randomHex(byteLen: number = 16): string {
  const bytes = new Uint8Array(byteLen);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLen; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(message: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(message);
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuf), b => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback hash if WebCrypto subtle is unavailable
  let h1 = 0xdeadbeef ^ message.length;
  let h2 = 0x41c6ce57 ^ message.length;
  for (let i = 0; i < message.length; i++) {
    const ch = message.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0').repeat(4) + (h1 >>> 0).toString(16).padStart(8, '0').repeat(4);
}

export async function generateNewHiLoSeeds(existingClientSeed?: string): Promise<HiLoSeeds> {
  const serverSeed = randomHex(24);
  const serverSeedHash = await sha256Hex(serverSeed);
  const clientSeed = (existingClientSeed && existingClientSeed.trim()) || randomHex(8);
  const seeds: HiLoSeeds = {
    serverSeed,
    serverSeedHash,
    clientSeed,
    nonce: 0
  };
  saveHiLoSeeds(seeds);
  return seeds;
}

export function loadHiLoSeeds(): HiLoSeeds {
  try {
    const raw = localStorage.getItem(HILO_SEEDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.serverSeed === 'string' && typeof parsed.clientSeed === 'string') {
        return {
          serverSeed: parsed.serverSeed,
          serverSeedHash: parsed.serverSeedHash || parsed.serverSeed.slice(0, 32),
          clientSeed: parsed.clientSeed,
          nonce: Number.isFinite(Number(parsed.nonce)) ? Number(parsed.nonce) : 0
        };
      }
    }
  } catch {
    // ignore
  }
  const serverSeed = randomHex(24);
  const seeds: HiLoSeeds = {
    serverSeed,
    serverSeedHash: serverSeed.slice(0, 16) + '...init',
    clientSeed: randomHex(8),
    nonce: 0
  };
  return seeds;
}

export function saveHiLoSeeds(seeds: HiLoSeeds): void {
  try {
    localStorage.setItem(HILO_SEEDS_KEY, JSON.stringify(seeds));
  } catch {
    // ignore
  }
}

export function loadHiLoHistory(): HiLoRoundRecord[] {
  try {
    const raw = localStorage.getItem(HILO_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 50) : [];
  } catch {
    return [];
  }
}

export function saveHiLoHistory(history: HiLoRoundRecord[]): void {
  try {
    localStorage.setItem(HILO_HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function createRandomCardSync(): HiLoCard {
  const bytes = new Uint8Array(2);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    bytes[0] = Math.floor(Math.random() * 256);
    bytes[1] = Math.floor(Math.random() * 256);
  }
  return {
    rank: (bytes[0] % 13) + 1,
    suit: HILO_SUITS[bytes[1] % 4]
  };
}

export async function drawProvablyFairHiLoCard(
  seeds: HiLoSeeds,
  cursor: number
): Promise<{ card: HiLoCard; hash: string }> {
  const payload = `${seeds.serverSeed}:${seeds.clientSeed}:${seeds.nonce}:${cursor}`;
  const hash = await sha256Hex(payload);
  const slice = hash.slice(0, 8);
  const value = parseInt(slice, 16) % 52;
  const rank = (value % 13) + 1;
  const suit = HILO_SUITS[Math.floor(value / 13) % 4];
  return {
    card: { rank, suit },
    hash
  };
}

export async function drawControlledHiLoCard(params: {
  seeds: HiLoSeeds;
  cursor: number;
  currentCard: HiLoCard;
  choice: HiLoChoice;
  controlMode?: 'auto_rtp' | 'force_win' | 'force_lose';
  rtpPercent?: number;
}): Promise<{ card: HiLoCard; hash: string }> {
  const {
    seeds,
    cursor,
    currentCard,
    choice,
    controlMode = 'auto_rtp',
    rtpPercent = 96.5
  } = params;

  const base = await drawProvablyFairHiLoCard(seeds, cursor);
  const baseWins = evaluateHiLoGuess(currentCard, base.card, choice);

  const pickMatchingCard = (shouldWin: boolean): HiLoCard => {
    const candidates: number[] = [];
    for (let rank = 1; rank <= 13; rank++) {
      const ok = evaluateHiLoGuess(currentCard, { rank, suit: base.card.suit }, choice);
      if (ok === shouldWin) candidates.push(rank);
    }
    if (candidates.length === 0) return base.card;
    const pickedIdx = parseInt(base.hash.slice(8, 16), 16) % candidates.length;
    return {
      rank: candidates[Number.isFinite(pickedIdx) ? Math.abs(pickedIdx) : 0],
      suit: base.card.suit
    };
  };

  if (controlMode === 'force_lose') {
    return baseWins ? { card: pickMatchingCard(false), hash: base.hash } : base;
  }

  if (controlMode === 'force_win') {
    return !baseWins ? { card: pickMatchingCard(true), hash: base.hash } : base;
  }

  // Calibrated auto RTP: compare desired hit prob against natural hit prob
  const odds = getCardOdds(currentCard.rank);
  const naturalProb = Math.max(0.01, Math.min(0.99, odds[choice].probability));
  const clampedRtp = Math.max(5, Math.min(110, Number(rtpPercent) || 96.5));
  const targetProb = Math.max(0.01, Math.min(0.98, naturalProb * (clampedRtp / 99)));
  const roll = (parseInt(base.hash.slice(16, 24), 16) % 10000) / 10000;
  const shouldWin = roll < targetProb;

  if (baseWins === shouldWin) return base;
  return { card: pickMatchingCard(shouldWin), hash: base.hash };
}

