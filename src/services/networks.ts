import { ethers } from 'ethers';
import { NetworkConfig, NetworkId } from '../types';
import {
  fetchSolanaNativeBalance as fetchSolanaNativeRpcBalance,
  fetchSolanaSplTokenBalance,
  testSolanaRpcLatency,
  SOLANA_RPC_ENDPOINTS
} from './solana';

export const normalizeNetworkId = (netId?: string): string => {
  if (!netId) return 'ethereum';
  const low = String(netId).toLowerCase().trim();
  if (low === 'ethereum' || low === 'eth' || low === 'ethereum-mainnet') return 'ethereum';
  if (low === 'bsc' || low === 'binance' || low === 'bsc-mainnet' || low === 'bnb') return 'bsc';
  if (low === 'base' || low === 'base-mainnet' || low === 'base-chain') return 'base-mainnet';
  if (low === 'base-sepolia' || low === 'base_sepolia') return 'base-sepolia';
  if (low === 'polygon' || low === 'matic' || low === 'polygon-mainnet' || low === 'pol') return 'polygon';
  if (low === 'arbitrum' || low === 'arbitrum-one' || low === 'arb') return 'arbitrum';
  if (low === 'optimism' || low === 'op' || low === 'optimism-mainnet') return 'optimism';
  if (low === 'solana' || low === 'sol') return 'solana';
  if (low === 'morph' || low === 'morph-mainnet') return 'morph';
  if (low === 'avalanche' || low === 'avax') return 'avalanche';
  if (low === 'robinhood' || low === 'robinhood-chain' || low === 'rh') return 'robinhood-chain';
  return low;
};

export const SUPPORTED_NETWORKS: Record<string, NetworkConfig> = {
  'ethereum': {
    id: 'ethereum',
    name: 'Ethereum Mainnet',
    shortName: 'Ethereum',
    chainId: 1,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://eth.llamarpc.com',
      'https://ethereum-rpc.publicnode.com',
      'https://cloudflare-eth.com',
      'https://rpc.ankr.com/eth'
    ],
    blockExplorerUrl: 'https://etherscan.io',
    logo: '♦️',
    color: '#627EEA'
  },
  'bsc': {
    id: 'bsc',
    name: 'BNB Smart Chain Mainnet',
    shortName: 'BNB Chain',
    chainId: 56,
    currencySymbol: 'BNB',
    currencyName: 'BNB',
    decimals: 18,
    rpcUrls: [
      'https://bsc-dataseed.binance.org',
      'https://bsc-dataseed1.binance.org',
      'https://bsc-dataseed2.binance.org',
      'https://bsc-rpc.publicnode.com',
      'https://bscrpc.com',
      'https://1rpc.io/bnb',
      'https://binance.nodereal.io',
      'https://bsc.meowrpc.com',
      'https://bsc-dataseed1.defibit.io'
    ],
    blockExplorerUrl: 'https://bscscan.com',
    logo: '🟡',
    color: '#F0B90B'
  },
  'base-mainnet': {
    id: 'base-mainnet',
    name: 'Base Mainnet',
    shortName: 'Base',
    chainId: 8453,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://mainnet.base.org',
      'https://base.llamarpc.com',
      'https://base-rpc.publicnode.com',
      'https://developer-access-mainnet.base.org',
      'https://base.drpc.org'
    ],
    blockExplorerUrl: 'https://basescan.org',
    logo: '🔵',
    color: '#0052FF'
  },
  'arbitrum': {
    id: 'arbitrum',
    name: 'Arbitrum One Mainnet',
    shortName: 'Arbitrum',
    chainId: 42161,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://arb1.arbitrum.io/rpc',
      'https://arbitrum.llamarpc.com',
      'https://arbitrum-one-rpc.publicnode.com',
      'https://arbitrum.drpc.org'
    ],
    blockExplorerUrl: 'https://arbiscan.io',
    logo: '🔷',
    color: '#28A0F0'
  },
  'polygon': {
    id: 'polygon',
    name: 'Polygon PoS Mainnet',
    shortName: 'Polygon',
    chainId: 137,
    currencySymbol: 'POL',
    currencyName: 'Polygon POL',
    decimals: 18,
    rpcUrls: [
      'https://polygon-rpc.com',
      'https://polygon.llamarpc.com',
      'https://polygon-bor-rpc.publicnode.com',
      'https://polygon.drpc.org'
    ],
    blockExplorerUrl: 'https://polygonscan.com',
    logo: '🟣',
    color: '#8247E5'
  },
  'optimism': {
    id: 'optimism',
    name: 'OP Mainnet',
    shortName: 'Optimism',
    chainId: 10,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://mainnet.optimism.io',
      'https://optimism.llamarpc.com',
      'https://optimism-rpc.publicnode.com',
      'https://optimism.drpc.org'
    ],
    blockExplorerUrl: 'https://optimistic.etherscan.io',
    logo: '🔴',
    color: '#FF0420'
  },
  'morph': {
    id: 'morph',
    name: 'Morph Mainnet',
    shortName: 'Morph',
    chainId: 2818,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://rpc-quicknode.morphl2.io',
      'https://rpc.morphl2.io'
    ],
    blockExplorerUrl: 'https://explorer.morphl2.io',
    logo: '🟢',
    color: '#22c55e'
  },
  'avalanche': {
    id: 'avalanche',
    name: 'Avalanche C-Chain',
    shortName: 'Avalanche',
    chainId: 43114,
    currencySymbol: 'AVAX',
    currencyName: 'Avalanche AVAX',
    decimals: 18,
    rpcUrls: [
      'https://api.avax.network/ext/bc/C/rpc',
      'https://avalanche.public-rpc.com',
      'https://1rpc.io/avax/c'
    ],
    blockExplorerUrl: 'https://snowtrace.io',
    logo: '🔺',
    color: '#E84142'
  },
  'robinhood-chain': {
    id: 'robinhood-chain',
    name: 'Robinhood Chain',
    shortName: 'Robinhood',
    chainId: 4663,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://rpc.mainnet.chain.robinhood.com',
      'https://robinhood.drpc.org'
    ],
    blockExplorerUrl: 'https://robinhoodchain.blockscout.com',
    logo: '🏹',
    color: '#00C805'
  },
  'robinhood': {
    id: 'robinhood-chain',
    name: 'Robinhood Chain',
    shortName: 'Robinhood',
    chainId: 4663,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://rpc.mainnet.chain.robinhood.com',
      'https://robinhood.drpc.org'
    ],
    blockExplorerUrl: 'https://robinhoodchain.blockscout.com',
    logo: '🏹',
    color: '#00C805'
  },
  'base-sepolia': {
    id: 'base-sepolia',
    name: 'Base Sepolia Testnet',
    shortName: 'Base Sepolia',
    chainId: 84532,
    currencySymbol: 'ETH',
    currencyName: 'Sepolia Ether',
    decimals: 18,
    rpcUrls: [
      'https://sepolia.base.org',
      'https://base-sepolia-rpc.publicnode.com'
    ],
    blockExplorerUrl: 'https://sepolia.basescan.org',
    isTestnet: true,
    logo: '🧪',
    color: '#0052FF'
  },
  'solana': {
    id: 'solana',
    name: 'Solana Mainnet Beta',
    shortName: 'Solana',
    chainId: 101,
    currencySymbol: 'SOL',
    currencyName: 'Solana',
    decimals: 9,
    rpcUrls: SOLANA_RPC_ENDPOINTS,
    blockExplorerUrl: 'https://solscan.io',
    logo: '🟣',
    color: '#14F195'
  }
};

export const STORAGE_CUSTOM_NETWORKS_KEY = 'baserocky_custom_networks_v2';

export function getCustomNetworks(): NetworkConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_NETWORKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveCustomNetwork(network: NetworkConfig): NetworkConfig[] {
  const current = getCustomNetworks();
  const filtered = current.filter(n => n.id !== network.id && n.chainId !== network.chainId);
  const updated = [...filtered, { ...network, isCustom: true }];
  localStorage.setItem(STORAGE_CUSTOM_NETWORKS_KEY, JSON.stringify(updated));
  return updated;
}

export function deleteCustomNetwork(networkId: string): NetworkConfig[] {
  const current = getCustomNetworks();
  const updated = current.filter(n => n.id !== networkId);
  localStorage.setItem(STORAGE_CUSTOM_NETWORKS_KEY, JSON.stringify(updated));
  return updated;
}

export function getAllNetworks(): Record<string, NetworkConfig> {
  const custom = getCustomNetworks();
  const map: Record<string, NetworkConfig> = { ...SUPPORTED_NETWORKS };
  custom.forEach(n => {
    map[n.id] = n;
  });
  return map;
}

/**
 * Creates an ethers JsonRpcProvider with fallback redundancy (EVM)
 */
export function getProviderForNetwork(networkId: NetworkId, rpcIndex: number = 0): ethers.JsonRpcProvider {
  const allNets = getAllNetworks();
  const effectiveId = (networkId === 'all' || !networkId) ? 'ethereum' : networkId;
  const network = (effectiveId !== 'solana' && allNets[effectiveId]) ? allNets[effectiveId] : allNets['ethereum'] || SUPPORTED_NETWORKS['ethereum'];
  const rpcList = (network && network.rpcUrls && network.rpcUrls.length > 0) ? network.rpcUrls : ['https://cloudflare-eth.com'];
  const url = rpcList[rpcIndex % rpcList.length] || rpcList[0];
  return new ethers.JsonRpcProvider(url, {
    name: network?.name || 'Ethereum',
    chainId: network?.chainId || 1
  }, { staticNetwork: true });
}

/**
 * Executes a function with multi-RPC fallback across all available endpoints for a network
 */
export async function executeWithRpcFallback<T>(
  networkId: NetworkId,
  fn: (provider: ethers.JsonRpcProvider, rpcUrl: string) => Promise<T>,
  timeoutMs: number = 3500
): Promise<T> {
  const allNets = getAllNetworks();
  const network = (networkId !== 'solana' && allNets[networkId]) ? allNets[networkId] : (allNets['ethereum'] || SUPPORTED_NETWORKS['ethereum']);
  const rpcList = (network && network.rpcUrls && network.rpcUrls.length > 0) ? network.rpcUrls : ['https://cloudflare-eth.com'];
  let lastError: any = null;

  const maxAttempts = Math.min(rpcList.length, 5);
  for (let i = 0; i < maxAttempts; i++) {
    const rpcUrl = rpcList[i];
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl, {
        name: network?.name || 'Ethereum',
        chainId: network?.chainId || 1
      }, { staticNetwork: true });

      const result = await Promise.race([
        fn(provider, rpcUrl),
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error(`RPC timeout (${rpcUrl})`)), timeoutMs)
        )
      ]);

      return result;
    } catch (err: any) {
      lastError = err;
      // Continue to next RPC endpoint
      continue;
    }
  }

  throw lastError || new Error(`All RPC endpoints failed for network ${network?.name || networkId}`);
}

/**
 * Safely fetches on-chain native balance (in Wei) with multi-RPC fallback
 */
export async function getOnChainBalanceSafe(
  address: string,
  networkId: NetworkId
): Promise<bigint> {
  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      return await provider.getBalance(address);
    });
  } catch (e) {
    console.warn(`[RPC Balance Fallback] Failed to query balance for ${address} on ${networkId}:`, e);
    return 0n;
  }
}

export interface OnChainFeeData {
  maxFeePerGas: bigint;
  maxPriorityFeePerGas: bigint;
  gasPrice: bigint;
  isLegacy: boolean;
}

/**
 * Safely fetches fee data with multi-RPC fallback
 */
export async function getOnChainFeeDataSafe(
  networkId: NetworkId
): Promise<OnChainFeeData> {
  const isBsc = networkId === 'bsc';
  try {
    const feeData = await executeWithRpcFallback(networkId, async (provider) => {
      return await provider.getFeeData();
    });

    const standardGasPrice = feeData.gasPrice || (isBsc ? ethers.parseUnits('3', 'gwei') : ethers.parseUnits('15', 'gwei'));

    return {
      maxFeePerGas: feeData.maxFeePerGas || (isBsc ? standardGasPrice : ethers.parseUnits('15', 'gwei')),
      maxPriorityFeePerGas: feeData.maxPriorityFeePerGas || (isBsc ? ethers.parseUnits('1', 'gwei') : ethers.parseUnits('1.5', 'gwei')),
      gasPrice: standardGasPrice,
      isLegacy: isBsc || (!feeData.maxFeePerGas && !!feeData.gasPrice)
    };
  } catch {
    const fallbackGasPrice = isBsc ? ethers.parseUnits('3', 'gwei') : ethers.parseUnits('20', 'gwei');
    return {
      maxFeePerGas: fallbackGasPrice,
      maxPriorityFeePerGas: isBsc ? ethers.parseUnits('1', 'gwei') : ethers.parseUnits('2', 'gwei'),
      gasPrice: fallbackGasPrice,
      isLegacy: isBsc
    };
  }
}

/**
 * Real Solana Native SOL Balance Query via JSON-RPC
 */
export async function fetchSolanaNativeBalance(address: string): Promise<string> {
  return await fetchSolanaNativeRpcBalance(address);
}

/**
 * Real Mainnet Native Coin Balance Query (EVM & Solana)
 */
export async function fetchMainnetNativeBalance(
  address: string,
  networkId: NetworkId
): Promise<string> {
  try {
    if (networkId === 'solana') {
      return await fetchSolanaNativeRpcBalance(address);
    }

    const allNets = getAllNetworks();
    const network = (networkId !== 'solana' && allNets[networkId]) ? allNets[networkId] : (allNets['ethereum'] || SUPPORTED_NETWORKS['ethereum']);
    const rpcList = (network && network.rpcUrls && network.rpcUrls.length > 0) ? network.rpcUrls : ['https://cloudflare-eth.com'];
    // Try primary RPC, fallback to secondary
    for (const rpc of rpcList.slice(0, 2)) {
      try {
        const provider = new ethers.JsonRpcProvider(rpc, undefined, { staticNetwork: true });
        const balanceWei = await Promise.race([
          provider.getBalance(address),
          new Promise<bigint>((_, reject) => setTimeout(() => reject(new Error('RPC timeout')), 3500))
        ]);
        const formatted = ethers.formatEther(balanceWei);
        return parseFloat(formatted) > 0 ? parseFloat(formatted).toFixed(6) : '0.0000';
      } catch {
        continue;
      }
    }
    return '0.0000';
  } catch {
    return '0.0000';
  }
}

/**
 * Real Mainnet Token Balance Query (EVM ERC-20 & Solana SPL)
 */
export async function fetchMainnetErc20Balance(
  tokenContractAddress: string,
  walletAddress: string,
  networkId: NetworkId,
  decimals: number = 18
): Promise<string> {
  try {
    if (!tokenContractAddress || tokenContractAddress === '0x0') {
      return '0.00';
    }

    if (networkId === 'solana') {
      const splRes = await fetchSolanaSplTokenBalance(tokenContractAddress, walletAddress);
      if (splRes) {
        return parseFloat(splRes.balance) > 0 ? parseFloat(splRes.balance).toFixed(4) : '0.00';
      }
      return '0.00';
    }

    if (tokenContractAddress.length !== 42) {
      return '0.00';
    }

    const allNets = getAllNetworks();
    const network = (networkId !== 'solana' && allNets[networkId]) ? allNets[networkId] : (allNets['ethereum'] || SUPPORTED_NETWORKS['ethereum']);
    const rpcList = (network && network.rpcUrls && network.rpcUrls.length > 0) ? network.rpcUrls : ['https://cloudflare-eth.com'];
    const erc20Abi = ['function balanceOf(address owner) view returns (uint256)'];

    for (const rpc of rpcList.slice(0, 2)) {
      try {
        const provider = new ethers.JsonRpcProvider(rpc, undefined, { staticNetwork: true });
        const contract = new ethers.Contract(tokenContractAddress, erc20Abi, provider);
        const bal: bigint = await Promise.race([
          contract.balanceOf(walletAddress),
          new Promise<bigint>((_, reject) => setTimeout(() => reject(new Error('RPC timeout')), 3500))
        ]);
        const formatted = ethers.formatUnits(bal, decimals);
        return parseFloat(formatted) > 0 ? parseFloat(formatted).toFixed(4) : '0.00';
      } catch {
        continue;
      }
    }
    return '0.00';
  } catch {
    return '0.00';
  }
}

/**
 * Tests an RPC URL and returns latency in milliseconds
 */
export async function testRpcLatency(rpcUrl: string, isSolana: boolean = false): Promise<number | null> {
  if (isSolana || rpcUrl.includes('solana') || rpcUrl.includes('helius') || rpcUrl.includes('sol')) {
    return await testSolanaRpcLatency(rpcUrl);
  }

  const start = Date.now();
  try {
    const provider = new ethers.JsonRpcProvider(rpcUrl, undefined, { staticNetwork: true });
    await Promise.race([
      provider.getBlockNumber(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000))
    ]);
    return Date.now() - start;
  } catch {
    return null;
  }
}
