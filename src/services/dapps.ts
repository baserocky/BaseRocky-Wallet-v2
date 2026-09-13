import { DAppItem } from '../types';
import { broadcastDeveloperControlGlobally } from './globalDeveloperSyncService';

export const BASE_DAPPS: DAppItem[] = [
  {
    id: 'baserocky-official',
    name: 'BaseRocky Official Hub',
    category: 'DeFi',
    description: 'Official BaseRocky Web3 portal, Staking, Rewards & decentralized ecosystem on Base Mainnet.',
    url: 'https://baserocky.com',
    icon: '💎',
    badge: 'Official',
    verified: true,
    networks: ['base-mainnet', 'base-sepolia', 'ethereum', 'bsc', 'arbitrum', 'polygon', 'optimism', 'solana']
  },
  {
    id: 'aerodrome',
    name: 'Aerodrome Finance',
    category: 'DEX',
    description: 'The premier decentralized exchange and liquidity hub on Base.',
    url: 'https://aerodrome.finance',
    icon: '✈️',
    badge: 'Popular',
    verified: true,
    networks: ['base-mainnet']
  },
  {
    id: 'uniswap-base',
    name: 'Uniswap v3',
    category: 'DEX',
    description: 'Trade tokens seamlessly on Base with concentrated liquidity.',
    url: 'https://app.uniswap.org',
    icon: '🦄',
    badge: 'Top DEX',
    verified: true,
    networks: ['base-mainnet', 'ethereum', 'arbitrum', 'optimism', 'polygon']
  },
  {
    id: 'jupiter-solana',
    name: 'Jupiter Aggregator (Solana)',
    category: 'DEX',
    description: 'The premier swap aggregator and liquidity router on Solana.',
    url: 'https://jup.ag',
    icon: '🪐',
    badge: 'Top Solana DEX',
    verified: true,
    networks: ['solana']
  },
  {
    id: 'raydium-solana',
    name: 'Raydium Protocol (Solana)',
    category: 'DEX',
    description: 'On-chain order book AMM for lightning-fast Solana trades and yield farming.',
    url: 'https://raydium.io',
    icon: '⚡',
    badge: 'Solana AMM',
    verified: true,
    networks: ['solana']
  },
  {
    id: 'baseswap',
    name: 'BaseSwap DEX',
    category: 'DEX',
    description: 'Community-driven decentralized exchange native to Base chain.',
    url: 'https://baseswap.fi',
    icon: '🔄',
    verified: true,
    networks: ['base-mainnet']
  },
  {
    id: 'opensea-base',
    name: 'OpenSea Base',
    category: 'NFT',
    description: 'Discover, buy, and sell exclusive NFT collectibles on Base.',
    url: 'https://opensea.io',
    icon: '⛵',
    badge: 'NFT Hub',
    verified: true,
    networks: ['base-mainnet', 'ethereum', 'polygon', 'arbitrum']
  },
  {
    id: 'farcaster-base',
    name: 'Warpcast / Farcaster',
    category: 'Social',
    description: 'Decentralized social network built with crypto-native identity on Base.',
    url: 'https://warpcast.com',
    icon: '🟣',
    badge: 'Trending',
    verified: true,
    networks: ['base-mainnet', 'optimism']
  },
  {
    id: 'aave-base',
    name: 'Aave v3 (Base)',
    category: 'DeFi',
    description: 'Lend and borrow digital assets with variable and stable interest rates.',
    url: 'https://app.aave.com',
    icon: '👻',
    verified: true,
    networks: ['base-mainnet', 'ethereum', 'arbitrum', 'polygon']
  },
  {
    id: 'superbridge',
    name: 'Superbridge',
    category: 'Bridge',
    description: 'Fast, secure native bridging between Ethereum Mainnet, Base, and OP Stack.',
    url: 'https://superbridge.app/base',
    icon: '🌉',
    badge: 'Fast Bridge',
    verified: true,
    networks: ['base-mainnet', 'ethereum', 'optimism', 'arbitrum']
  }
];

const CUSTOM_DAPPS_STORAGE_KEY = 'baserocky_custom_dapps_v1';
const DELETED_DAPPS_STORAGE_KEY = 'baserocky_deleted_dapps_v1';

export function getDeletedDAppIds(): string[] {
  try {
    const data = localStorage.getItem(DELETED_DAPPS_STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDeletedDAppIds(ids: string[]): void {
  try {
    localStorage.setItem(DELETED_DAPPS_STORAGE_KEY, JSON.stringify(ids));
  } catch (e) {
    console.error('Failed to save deleted dapps:', e);
  }
}

export function getCustomDApps(): DAppItem[] {
  try {
    const data = localStorage.getItem(CUSTOM_DAPPS_STORAGE_KEY) || localStorage.getItem('baserocky_custom_dapps');
    if (!data) return [];
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Failed to load custom dapps:', e);
    return [];
  }
}

export function saveCustomDApps(dapps: DAppItem[]): void {
  try {
    localStorage.setItem(CUSTOM_DAPPS_STORAGE_KEY, JSON.stringify(dapps));
    localStorage.setItem('baserocky_custom_dapps', JSON.stringify(dapps));
    // Broadcast globally to Firestore and server API for all APKs & web clients
    broadcastDeveloperControlGlobally({ customDApps: dapps }).catch((err) => {
      console.warn('[DApps Service] Broadcast error:', err);
    });
  } catch (e) {
    console.error('Failed to save custom dapps:', e);
  }
}

export function deleteDApp(id: string): void {
  // Remove from custom dapps if present
  const custom = getCustomDApps();
  const updatedCustom = custom.filter(d => d.id !== id);
  saveCustomDApps(updatedCustom);

  // Add to deleted IDs list
  const deletedIds = getDeletedDAppIds();
  if (!deletedIds.includes(id)) {
    saveDeletedDAppIds([...deletedIds, id]);
  }
}

export function restoreAllDefaultDApps(): void {
  saveDeletedDAppIds([]);
}

export function getAllMergedDApps(): DAppItem[] {
  const deletedIds = new Set(getDeletedDAppIds());
  const custom = getCustomDApps().filter(d => !deletedIds.has(d.id));
  const customIds = new Set(custom.map(d => d.id));
  const baseFiltered = BASE_DAPPS.filter(d => !customIds.has(d.id) && !deletedIds.has(d.id));
  return [...custom, ...baseFiltered];
}
