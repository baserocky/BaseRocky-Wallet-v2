import { ethers } from 'ethers';
import { NetworkConfig, NetworkId } from '../types';

export interface OnChainFeeData {
  gasPrice?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
}

export const SUPPORTED_NETWORKS: Record<string, NetworkConfig> = {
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
      'https://1rpc.io/base'
    ],
    blockExplorerUrl: 'https://basescan.org',
    logo: '🔵',
    color: '#0052ff'
  },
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
      'https://cloudflare-eth.com',
      'https://rpc.ankr.com/eth'
    ],
    blockExplorerUrl: 'https://etherscan.io',
    logo: '⟠',
    color: '#627eea'
  },
  'bsc': {
    id: 'bsc',
    name: 'BNB Smart Chain',
    shortName: 'BSC',
    chainId: 56,
    currencySymbol: 'BNB',
    currencyName: 'BNB',
    decimals: 18,
    rpcUrls: [
      'https://binance.llamarpc.com',
      'https://bsc-dataseed.binance.org',
      'https://1rpc.io/bnb'
    ],
    blockExplorerUrl: 'https://bscscan.com',
    logo: '🟡',
    color: '#f3ba2f'
  },
  'arbitrum': {
    id: 'arbitrum',
    name: 'Arbitrum One',
    shortName: 'Arbitrum',
    chainId: 42161,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://arb1.arbitrum.io/rpc',
      'https://arbitrum.llamarpc.com'
    ],
    blockExplorerUrl: 'https://arbiscan.io',
    logo: '🔷',
    color: '#28a0f0'
  },
  'polygon': {
    id: 'polygon',
    name: 'Polygon PoS',
    shortName: 'Polygon',
    chainId: 137,
    currencySymbol: 'POL',
    currencyName: 'POL',
    decimals: 18,
    rpcUrls: [
      'https://polygon-rpc.com',
      'https://polygon.llamarpc.com'
    ],
    blockExplorerUrl: 'https://polygonscan.com',
    logo: '🟣',
    color: '#8247e5'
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
      'https://optimism.llamarpc.com'
    ],
    blockExplorerUrl: 'https://optimistic.etherscan.io',
    logo: '🔴',
    color: '#ff0420'
  },
  'solana': {
    id: 'solana',
    name: 'Solana Mainnet-Beta',
    shortName: 'Solana',
    chainId: 101,
    currencySymbol: 'SOL',
    currencyName: 'Solana',
    decimals: 9,
    rpcUrls: [
      'https://api.mainnet-beta.solana.com'
    ],
    blockExplorerUrl: 'https://solscan.io',
    logo: '◎',
    color: '#14f195'
  },
  'avalanche': {
    id: 'avalanche',
    name: 'Avalanche C-Chain',
    shortName: 'Avalanche',
    chainId: 43114,
    currencySymbol: 'AVAX',
    currencyName: 'AVAX',
    decimals: 18,
    rpcUrls: [
      'https://api.avax.network/ext/bc/C/rpc'
    ],
    blockExplorerUrl: 'https://snowtrace.io',
    logo: '🔺',
    color: '#e84142'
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
      'https://sepolia.base.org'
    ],
    blockExplorerUrl: 'https://sepolia.basescan.org',
    isTestnet: true,
    logo: '🧪',
    color: '#0052ff'
  },
  'robinhood-chain': {
    id: 'robinhood-chain',
    name: 'Robinhood Settlement Chain',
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
    color: '#00c805'
  },
  'morph': {
    id: 'morph',
    name: 'Morph L2',
    shortName: 'Morph',
    chainId: 2818,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://rpc.morphl2.io'
    ],
    blockExplorerUrl: 'https://explorer.morphl2.io',
    logo: '🟢',
    color: '#00ff88'
  }
};

const STORAGE_CUSTOM_NETWORKS = 'baserocky_custom_networks_v2';
const providerCache: Record<string, ethers.JsonRpcProvider> = {};

export function normalizeNetworkId(net?: string): NetworkId {
  const n = (net || '').toLowerCase().trim();
  if (!n || n === 'base' || n === 'base-mainnet' || n === '8453') return 'base-mainnet';
  if (n === 'eth' || n === 'ethereum' || n === '1' || n === 'mainnet') return 'ethereum';
  if (n === 'bsc' || n === 'binance' || n === '56' || n === 'bsc-mainnet') return 'bsc';
  if (n === 'arb' || n === 'arbitrum' || n === '42161') return 'arbitrum';
  if (n === 'polygon' || n === 'matic' || n === '137') return 'polygon';
  if (n === 'optimism' || n === 'op' || n === '10') return 'optimism';
  if (n === 'sol' || n === 'solana' || n === '101') return 'solana';
  if (n === 'avax' || n === 'avalanche' || n === '43114') return 'avalanche';
  if (n === 'robinhood' || n === 'robinhood-chain') return 'robinhood-chain';
  if (n === 'morph' || n === '2818') return 'morph';
  if (n === 'base-sepolia' || n === '84532') return 'base-sepolia';
  return n;
}

export function getCustomNetworks(): NetworkConfig[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_NETWORKS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomNetwork(network: NetworkConfig): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const current = getCustomNetworks().filter(n => n.id !== network.id);
    current.push(network);
    localStorage.setItem(STORAGE_CUSTOM_NETWORKS, JSON.stringify(current));
  } catch {}
}

export function deleteCustomNetwork(id: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const current = getCustomNetworks().filter(n => n.id !== id);
    localStorage.setItem(STORAGE_CUSTOM_NETWORKS, JSON.stringify(current));
  } catch {}
}

export function getAllNetworks(): Record<string, NetworkConfig> {
  const customs = getCustomNetworks();
  const res = { ...SUPPORTED_NETWORKS };
  for (const c of customs) {
    res[c.id] = c;
  }
  return res;
}

export function getProviderForNetwork(networkId: NetworkId): ethers.JsonRpcProvider {
  const norm = normalizeNetworkId(networkId);
  if (providerCache[norm]) return providerCache[norm];

  const allNets = getAllNetworks();
  const config = allNets[norm] || allNets['base-mainnet'] || SUPPORTED_NETWORKS['base-mainnet'];
  const rpcUrl = config.rpcUrls[0] || 'https://mainnet.base.org';

  const fetchReq = new ethers.FetchRequest(rpcUrl);
  fetchReq.timeout = 7000;

  const provider = new ethers.JsonRpcProvider(
    fetchReq,
    config.chainId ? {
      name: config.shortName || config.name,
      chainId: config.chainId
    } : undefined,
    { staticNetwork: true }
  );

  providerCache[norm] = provider;
  return provider;
}

export async function executeWithRpcFallback<T>(
  networkId: NetworkId,
  callback: (provider: ethers.JsonRpcProvider) => Promise<T>
): Promise<T> {
  const norm = normalizeNetworkId(networkId);
  const allNets = getAllNetworks();
  const config = allNets[norm] || SUPPORTED_NETWORKS['base-mainnet'];
  const rpcs = [...(config.rpcUrls && config.rpcUrls.length > 0 ? config.rpcUrls : ['https://mainnet.base.org'])];
  if (typeof window !== 'undefined' && window.location?.origin) {
    rpcs.push(`${window.location.origin}/api/evm-rpc/${norm}`);
  }

  const networkDef = config.chainId ? {
    name: config.shortName || config.name,
    chainId: config.chainId
  } : undefined;

  let lastErr: any = null;
  for (const rpc of rpcs) {
    try {
      const fetchReq = new ethers.FetchRequest(rpc);
      fetchReq.timeout = 8000;
      const p = new ethers.JsonRpcProvider(fetchReq, networkDef, { staticNetwork: true });
      return await callback(p);
    } catch (err) {
      lastErr = err;
    }
  }

  // Fallback to cached default provider
  const fallback = getProviderForNetwork(norm);
  try {
    return await callback(fallback);
  } catch {
    throw lastErr || new Error(`All RPC endpoints failed for network ${networkId}`);
  }
}

export function getExplorerTokenUrl(networkId: NetworkId, contractAddress: string): string {
  const norm = normalizeNetworkId(networkId);
  const net = getAllNetworks()[norm] || SUPPORTED_NETWORKS['base-mainnet'];
  const base = (net.blockExplorerUrl || 'https://basescan.org').replace(/\/+$/, '');
  return `${base}/token/${contractAddress}`;
}

export function getExplorerTxUrl(networkId: NetworkId, txHash: string): string {
  const norm = normalizeNetworkId(networkId);
  const net = getAllNetworks()[norm] || SUPPORTED_NETWORKS['base-mainnet'];
  const base = (net.blockExplorerUrl || 'https://basescan.org').replace(/\/+$/, '');
  return `${base}/tx/${txHash}`;
}

export async function fetchMainnetNativeBalance(address: string, networkId: NetworkId): Promise<string> {
  if (!address || !ethers.isAddress(address)) return '0.00';
  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      const balWei = await provider.getBalance(address);
      return parseFloat(ethers.formatEther(balWei)).toFixed(4);
    });
  } catch {
    return '0.00';
  }
}

export async function fetchMainnetErc20Balance(
  tokenAddress: string,
  walletAddress: string,
  networkId: NetworkId,
  decimals: number = 18
): Promise<string> {
  if (!walletAddress || !ethers.isAddress(walletAddress) || !tokenAddress || !ethers.isAddress(tokenAddress)) {
    return '0.00';
  }
  const abi = ['function balanceOf(address account) external view returns (uint256)'];
  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      const contract = new ethers.Contract(tokenAddress, abi, provider);
      const bal: bigint = await contract.balanceOf(walletAddress);
      return parseFloat(ethers.formatUnits(bal, decimals)).toFixed(2);
    });
  } catch {
    return '0.00';
  }
}

export async function getOnChainBalanceSafe(address: string, networkId: NetworkId): Promise<bigint> {
  if (!address || !ethers.isAddress(address)) return 0n;
  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      return await provider.getBalance(address);
    });
  } catch {
    return 0n;
  }
}

export async function getOnChainFeeDataSafe(networkId: NetworkId): Promise<OnChainFeeData> {
  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      const fd = await provider.getFeeData();
      return {
        gasPrice: fd.gasPrice ? ethers.formatUnits(fd.gasPrice, 'gwei') : '0.1',
        maxFeePerGas: fd.maxFeePerGas ? ethers.formatUnits(fd.maxFeePerGas, 'gwei') : undefined,
        maxPriorityFeePerGas: fd.maxPriorityFeePerGas ? ethers.formatUnits(fd.maxPriorityFeePerGas, 'gwei') : undefined
      };
    });
  } catch {
    return { gasPrice: '0.1' };
  }
}
