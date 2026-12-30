import { LiquidityPool, UserLiquidityPosition, NetworkId } from '../types';
import { getStoredAppLanguage } from './i18n';

export const STORAGE_POOLS_KEY = 'baserocky_dex_pools_v1';
export const STORAGE_USER_POSITIONS_KEY = 'baserocky_user_lp_positions_v1';

export const DEFAULT_POOLS: LiquidityPool[] = [
  {
    id: 'pool_brock_eth',
    pairName: 'BROCK/ETH',
    tokenA: {
      symbol: 'BROCK',
      name: 'BaseRocky',
      address: '0xc72Ff2428533D20225AaBa77bEB368844dfd7898',
      reserve: '50000000',
      priceUsd: 0.0000536
    },
    tokenB: {
      symbol: 'ETH',
      name: 'Ethereum',
      address: '0x0000000000000000000000000000000000000000',
      reserve: '1.00',
      priceUsd: 2680.0
    },
    networkId: 'base-mainnet',
    totalLiquidityUsd: 5360.0,
    volume24hUsd: 14200.0,
    feeApyPercent: 36.4,
    totalLpTokens: '2680.0',
    poolFeePercent: 0.30,
    createdAt: Date.now() - 86400000 * 4
  },
  {
    id: 'pool_sol_usdc',
    pairName: 'SOL/USDC',
    tokenA: {
      symbol: 'SOL',
      name: 'Solana',
      address: 'So11111111111111111111111111111111111111112',
      reserve: '250.0',
      priceUsd: 146.50
    },
    tokenB: {
      symbol: 'USDC',
      name: 'USD Coin',
      address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      reserve: '36625.0',
      priceUsd: 1.0
    },
    networkId: 'solana',
    totalLiquidityUsd: 73250.0,
    volume24hUsd: 284000.0,
    feeApyPercent: 24.8,
    totalLpTokens: '36625.0',
    poolFeePercent: 0.25,
    createdAt: Date.now() - 86400000 * 10
  },
  {
    id: 'pool_eth_usdt',
    pairName: 'ETH/USDT',
    tokenA: {
      symbol: 'ETH',
      name: 'Ethereum',
      address: '0x0000000000000000000000000000000000000000',
      reserve: '15.0',
      priceUsd: 2680.0
    },
    tokenB: {
      symbol: 'USDT',
      name: 'Tether USD',
      address: '0xdac17f958d2ee523a2206206994597c13d831ec7',
      reserve: '40200.0',
      priceUsd: 1.0
    },
    networkId: 'ethereum',
    totalLiquidityUsd: 80400.0,
    volume24hUsd: 590000.0,
    feeApyPercent: 18.2,
    totalLpTokens: '40200.0',
    poolFeePercent: 0.30,
    createdAt: Date.now() - 86400000 * 12
  },
  {
    id: 'pool_bnb_usdt',
    pairName: 'BNB/USDT',
    tokenA: {
      symbol: 'BNB',
      name: 'BNB',
      address: '0x0000000000000000000000000000000000000000',
      reserve: '60.0',
      priceUsd: 580.0
    },
    tokenB: {
      symbol: 'USDT',
      name: 'Tether USD',
      address: '0x55d398326f99059fF775485246999027B3197955',
      reserve: '34800.0',
      priceUsd: 1.0
    },
    networkId: 'bsc',
    totalLiquidityUsd: 69600.0,
    volume24hUsd: 310000.0,
    feeApyPercent: 22.4,
    totalLpTokens: '34800.0',
    poolFeePercent: 0.25,
    createdAt: Date.now() - 86400000 * 8
  }
];

export function getLocalPools(): LiquidityPool[] {
  try {
    const raw = localStorage.getItem(STORAGE_POOLS_KEY);
    if (!raw) return DEFAULT_POOLS;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_POOLS;
  }
}

export function saveLocalPools(pools: LiquidityPool[]): void {
  try {
    localStorage.setItem(STORAGE_POOLS_KEY, JSON.stringify(pools));
  } catch (e) {
    console.error('Failed to save pools:', e);
  }
}

export function getLocalUserPositions(userAddress?: string): UserLiquidityPosition[] {
  try {
    const raw = localStorage.getItem(STORAGE_USER_POSITIONS_KEY);
    if (!raw) return [];
    const all = JSON.parse(raw);
    if (!Array.isArray(all)) return [];
    if (!userAddress) return all;
    return all.filter(p => p && p.userAddress && p.userAddress.toLowerCase() === userAddress.toLowerCase());
  } catch {
    return [];
  }
}

export function saveLocalUserPositions(positions: UserLiquidityPosition[]): void {
  try {
    localStorage.setItem(STORAGE_USER_POSITIONS_KEY, JSON.stringify(positions));
  } catch (e) {
    console.error('Failed to save user positions:', e);
  }
}

export async function fetchServerPools(): Promise<{ pools: LiquidityPool[]; userPositions: UserLiquidityPosition[] }> {
  try {
    const res = await fetch('/api/pools');
    const data = await res.json();
    if (data.success && Array.isArray(data.pools)) {
      saveLocalPools(data.pools);
      if (Array.isArray(data.userPositions)) {
        saveLocalUserPositions(data.userPositions);
      }
      return { pools: data.pools, userPositions: data.userPositions || [] };
    }
  } catch {}
  return { pools: getLocalPools(), userPositions: getLocalUserPositions() };
}

export async function createPoolOnServer(params: {
  pairName?: string;
  tokenA: { symbol: string; name: string; address: string; reserve: string; priceUsd?: number };
  tokenB: { symbol: string; name: string; address: string; reserve: string; priceUsd?: number };
  networkId: string;
  userAddress: string;
  feeApyPercent?: number;
  poolFeePercent?: number;
  isOnChain?: boolean;
  txHash?: string;
  pairAddress?: string;
  routerName?: string;
  feeTxHash?: string;
}): Promise<{ success: boolean; pool: LiquidityPool; position: UserLiquidityPosition; allPools: LiquidityPool[]; userPositions: UserLiquidityPosition[]; message?: string }> {
  const res = await fetch('/api/pools/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  const data = await res.json();
  if (!data.success) {
    const isId = getStoredAppLanguage() === 'id';
    throw new Error(data.message || (isId ? 'Gagal membuat pool likuiditas di smart contract DEX.' : 'Failed to create liquidity pool on DEX smart contract.'));
  }
  if (Array.isArray(data.allPools)) {
    saveLocalPools(data.allPools);
  }
  if (Array.isArray(data.userPositions)) {
    saveLocalUserPositions(data.userPositions);
  }
  return data;
}
