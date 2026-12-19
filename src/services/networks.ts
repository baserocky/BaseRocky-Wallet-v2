import { ethers } from 'ethers';
import { NetworkConfig, NetworkId } from '../types';
import { getStoredAppLanguage } from './i18n';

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
      'https://base-rpc.publicnode.com',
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
      'https://ethereum-rpc.publicnode.com',
      'https://1rpc.io/eth',
      'https://eth.drpc.org',
      'https://cloudflare-eth.com'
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
      'https://bsc-rpc.publicnode.com',
      'https://bsc-dataseed.binance.org',
      'https://bsc-dataseed1.binance.org',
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
      'https://arbitrum-one-rpc.publicnode.com',
      'https://1rpc.io/arb'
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
      'https://polygon-bor-rpc.publicnode.com',
      'https://1rpc.io/matic',
      'https://polygon.drpc.org'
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
      'https://optimism-rpc.publicnode.com',
      'https://1rpc.io/op'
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
      'https://api.mainnet-beta.solana.com',
      'https://api.mainnet.solana.com',
      'https://solana-rpc.publicnode.com',
      'https://solana.publicnode.com'
    ],
    blockExplorerUrl: 'https://solscan.io',
    logo: '◎',
    color: '#14f195'
  },
  'tron': {
    id: 'tron',
    name: 'TRON Mainnet',
    shortName: 'TRON',
    chainId: 728126428,
    currencySymbol: 'TRX',
    currencyName: 'TRON',
    decimals: 6,
    rpcUrls: [
      'https://api.trongrid.io',
      'https://api.tronstack.io'
    ],
    blockExplorerUrl: 'https://tronscan.org',
    logo: '◈',
    color: '#ef0027'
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
      'https://api.avax.network/ext/bc/C/rpc',
      'https://avalanche-c-chain-rpc.publicnode.com',
      'https://1rpc.io/avax/c'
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
      'https://sepolia.base.org',
      'https://base-sepolia-rpc.publicnode.com',
      'https://base-sepolia.drpc.org'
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
      'https://rpc.morphl2.io',
      'https://rpc-quicknode.morphl2.io'
    ],
    blockExplorerUrl: 'https://explorer.morphl2.io',
    logo: '🟢',
    color: '#00ff88'
  },
  'linea': {
    id: 'linea',
    name: 'Linea Mainnet',
    shortName: 'Linea',
    chainId: 59144,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://rpc.linea.build',
      'https://linea-rpc.publicnode.com',
      'https://1rpc.io/linea'
    ],
    blockExplorerUrl: 'https://lineascan.build',
    logo: '🟣',
    color: '#61DFFF'
  },
  'scroll': {
    id: 'scroll',
    name: 'Scroll Mainnet',
    shortName: 'Scroll',
    chainId: 534352,
    currencySymbol: 'ETH',
    currencyName: 'Ether',
    decimals: 18,
    rpcUrls: [
      'https://rpc.scroll.io',
      'https://scroll-rpc.publicnode.com',
      'https://1rpc.io/scroll'
    ],
    blockExplorerUrl: 'https://scrollscan.com',
    logo: '📜',
    color: '#FFE7B9'
  },
  'fantom': {
    id: 'fantom',
    name: 'Fantom Opera',
    shortName: 'Fantom',
    chainId: 250,
    currencySymbol: 'FTM',
    currencyName: 'Fantom',
    decimals: 18,
    rpcUrls: [
      'https://rpcapi.fantom.network',
      'https://1rpc.io/ftm'
    ],
    blockExplorerUrl: 'https://ftmscan.com',
    logo: '👻',
    color: '#1969FF'
  }
};

const STORAGE_CUSTOM_NETWORKS = 'baserocky_custom_networks_v2';
const providerCache: Record<string, ethers.JsonRpcProvider> = {};

const DEPRECATED_RPC_HOSTS = ['llamarpc.com', 'polygon-rpc.com', 'rpc.ankr.com/eth', 'rpc.ankr.com/polygon', 'fantom-rpc.publicnode.com', '1rpc.io/sol'];

function isDeprecatedRpcUrl(url: string): boolean {
  const low = (url || '').toLowerCase();
  return DEPRECATED_RPC_HOSTS.some(bad => low.includes(bad));
}

export function isServerRpcProxyAvailable(): boolean {
  if (typeof window === 'undefined' || !window.location?.origin) return false;
  const origin = window.location.origin.toLowerCase();
  if (origin.startsWith('capacitor://') || origin.startsWith('file://') || origin.startsWith('ionic://')) {
    return false;
  }
  const hasCapacitorNative = Boolean((window as any).Capacitor?.isNativePlatform?.());
  if (hasCapacitorNative && (origin === 'https://localhost' || origin === 'http://localhost')) {
    return false;
  }
  return origin.startsWith('http://') || origin.startsWith('https://');
}

export function normalizeNetworkId(net?: string): NetworkId {
  const n = (net || '').toLowerCase().trim();
  if (!n || n === 'base' || n === 'base-mainnet' || n === '8453') return 'base-mainnet';
  if (n === 'eth' || n === 'ethereum' || n === '1' || n === 'mainnet') return 'ethereum';
  if (n === 'bsc' || n === 'binance' || n === '56' || n === 'bsc-mainnet' || n === 'bnb') return 'bsc';
  if (n === 'arb' || n === 'arbitrum' || n === 'arbitrum-one' || n === '42161') return 'arbitrum';
  if (n === 'polygon' || n === 'polygon-pos' || n === 'matic' || n === '137') return 'polygon';
  if (n === 'optimism' || n === 'optimism-mainnet' || n === 'op' || n === '10') return 'optimism';
  if (n === 'sol' || n === 'solana' || n === '101') return 'solana';
  if (n === 'tron' || n === 'trx' || n === 'trc20' || n === 'trc-20' || n === '728126428') return 'tron';
  if (n === 'avax' || n === 'avalanche' || n === '43114') return 'avalanche';
  if (n === 'robinhood' || n === 'robinhood-chain' || n === '4663') return 'robinhood-chain';
  if (n === 'morph' || n === '2818') return 'morph';
  if (n === 'base-sepolia' || n === '84532') return 'base-sepolia';
  if (n === 'linea' || n === '59144') return 'linea';
  if (n === 'scroll' || n === '534352') return 'scroll';
  if (n === 'fantom' || n === 'ftm' || n === '250') return 'fantom';
  return n;
}

export function getCustomNetworks(): NetworkConfig[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_NETWORKS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as NetworkConfig[];
    return Array.isArray(parsed)
      ? parsed.map(net => {
          const normId = normalizeNetworkId(net.id);
          const builtin = SUPPORTED_NETWORKS[normId];
          const cleanedUrls = (net.rpcUrls || []).filter(u => u && !isDeprecatedRpcUrl(u));
          if (builtin) {
            return {
              ...builtin,
              ...net,
              id: normId,
              rpcUrls: Array.from(new Set([...cleanedUrls, ...builtin.rpcUrls]))
            };
          }
          return {
            ...net,
            rpcUrls: cleanedUrls.length > 0 ? cleanedUrls : (net.rpcUrls || [])
          };
        })
      : [];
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
    delete providerCache[normalizeNetworkId(network.id)];
  } catch {}
}

export function deleteCustomNetwork(id: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const current = getCustomNetworks().filter(n => n.id !== id);
    localStorage.setItem(STORAGE_CUSTOM_NETWORKS, JSON.stringify(current));
    delete providerCache[normalizeNetworkId(id)];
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

function buildJsonRpcProvider(
  rpcUrl: string,
  config: NetworkConfig,
  customRpcHeader?: string
): ethers.JsonRpcProvider {
  const fetchReq = new ethers.FetchRequest(rpcUrl);
  fetchReq.timeout = 9000;
  if (customRpcHeader) {
    fetchReq.setHeader('X-Rpc-Urls', customRpcHeader);
  }
  return new ethers.JsonRpcProvider(
    fetchReq,
    config.chainId
      ? {
          name: config.shortName || config.name,
          chainId: config.chainId
        }
      : undefined,
    { staticNetwork: true, batchMaxCount: 1 }
  );
}

export function getProviderForNetwork(networkId: NetworkId): ethers.JsonRpcProvider {
  const norm = normalizeNetworkId(networkId);
  if (providerCache[norm]) return providerCache[norm];

  const allNets = getAllNetworks();
  const config = allNets[norm] || allNets['base-mainnet'] || SUPPORTED_NETWORKS['base-mainnet'];
  const isBuiltin = Boolean(SUPPORTED_NETWORKS[norm]);

  let rpcUrl = config.rpcUrls.find(u => u && !isDeprecatedRpcUrl(u)) || config.rpcUrls[0] || 'https://mainnet.base.org';
  let customHdr: string | undefined;

  if (isServerRpcProxyAvailable()) {
    rpcUrl = `${window.location.origin}/api/evm-rpc/${encodeURIComponent(norm)}`;
    if (!isBuiltin && config.rpcUrls?.length) {
      customHdr = config.rpcUrls.join(',');
    }
  }

  const provider = buildJsonRpcProvider(rpcUrl, config, customHdr);
  providerCache[norm] = provider;
  return provider;
}

function isDeterministicOnChainError(err: any): boolean {
  const msg = String(err?.shortMessage || err?.reason || err?.info?.error?.message || err?.message || '').toLowerCase();
  return (
    msg.includes('insufficient funds') ||
    msg.includes('gas * price + value') ||
    msg.includes('nonce too low') ||
    msg.includes('replacement transaction underpriced') ||
    msg.includes('transaction underpriced') ||
    msg.includes('already known') ||
    msg.includes('execution reverted') ||
    msg.includes('intrinsic gas too low') ||
    msg.includes('exceeds block gas limit') ||
    msg.includes('max fee per gas less than block base fee') ||
    msg.includes('saldo') ||
    msg.includes('alamat penerima')
  );
}

export async function executeWithRpcFallback<T>(
  networkId: NetworkId,
  callback: (provider: ethers.JsonRpcProvider) => Promise<T>
): Promise<T> {
  const norm = normalizeNetworkId(networkId);
  const allNets = getAllNetworks();
  const config = allNets[norm] || SUPPORTED_NETWORKS['base-mainnet'];
  const isBuiltin = Boolean(SUPPORTED_NETWORKS[norm]);

  const directRpcs = (config.rpcUrls && config.rpcUrls.length > 0 ? config.rpcUrls : ['https://mainnet.base.org'])
    .filter(u => u && !isDeprecatedRpcUrl(u));

  const proxyUrl = isServerRpcProxyAvailable()
    ? `${window.location.origin}/api/evm-rpc/${encodeURIComponent(norm)}`
    : null;

  const customHdr = !isBuiltin && directRpcs.length > 0 ? directRpcs.join(',') : undefined;

  // On browser/Web, try server relay proxy FIRST (no CORS + multi-node failover server-side),
  // then direct verified public RPCs as redundancy. For custom non-builtin networks, try custom RPCs + proxy.
  const rpcs: Array<{ url: string; header?: string }> = [];
  if (proxyUrl && isBuiltin) {
    rpcs.push({ url: proxyUrl });
  }
  for (const url of directRpcs) {
    rpcs.push({ url });
  }
  if (proxyUrl && !isBuiltin) {
    rpcs.push({ url: proxyUrl, header: customHdr });
  }

  let lastErr: any = null;
  for (const entry of rpcs) {
    try {
      const p = buildJsonRpcProvider(entry.url, config, entry.header);
      return await callback(p);
    } catch (err: any) {
      if (isDeterministicOnChainError(err)) {
        throw err;
      }
      lastErr = err;
    }
  }

  const rawErrMsg = String(lastErr?.shortMessage || lastErr?.message || '');
  const isId = getStoredAppLanguage() === 'id';
  if (rawErrMsg.toLowerCase().includes('not valid json') || rawErrMsg.toLowerCase().includes('unexpected token')) {
    throw new Error(
      isId
        ? `Node RPC jaringan ${config.name} tidak memberikan respons JSON yang valid atau sedang sibuk. Silakan coba kirim ulang dalam beberapa detik.`
        : `The RPC node for ${config.name} did not return valid JSON or is currently busy. Please retry in a few seconds.`
    );
  }
  throw lastErr || new Error(
    isId
      ? `Semua endpoint RPC gagal merespons untuk jaringan ${config.name}`
      : `All RPC endpoints failed to respond for ${config.name}`
  );
}

export function getExplorerTokenUrl(networkId: NetworkId, contractAddress: string): string {
  const norm = normalizeNetworkId(networkId);
  const net = getAllNetworks()[norm] || SUPPORTED_NETWORKS['base-mainnet'];
  const base = (net.blockExplorerUrl || 'https://basescan.org').replace(/\/+$/, '');
  if (norm === 'tron') {
    return `https://tronscan.org/#/token20/${contractAddress}`;
  }
  return `${base}/token/${contractAddress}`;
}

export function getExplorerTxUrl(networkId: NetworkId, txHash: string): string {
  const norm = normalizeNetworkId(networkId);
  if (norm === 'tron') {
    const clean = String(txHash || '').trim().replace(/^0x/i, '');
    return `https://tronscan.org/#/transaction/${clean}`;
  }
  const net = getAllNetworks()[norm] || SUPPORTED_NETWORKS['base-mainnet'];
  const base = (net.blockExplorerUrl || 'https://basescan.org').replace(/\/+$/, '');
  return `${base}/tx/${txHash}`;
}

function trimDecimalPrecision(raw: string, maxDecimals = 12): string {
  if (!raw || Number(raw) === 0) return '0.00';
  const dotIdx = raw.indexOf('.');
  if (dotIdx === -1) return raw;
  const intPart = raw.slice(0, dotIdx);
  const fracPart = raw.slice(dotIdx + 1, dotIdx + 1 + maxDecimals).replace(/0+$/, '');
  return fracPart ? `${intPart}.${fracPart}` : intPart;
}

export async function fetchMainnetNativeBalance(address: string, networkId: NetworkId): Promise<string> {
  if (!address || !ethers.isAddress(address)) return '0.00';
  try {
    return await executeWithRpcFallback(networkId, async (provider) => {
      const balWei = await provider.getBalance(address);
      if (balWei === 0n) return '0.00';
      return trimDecimalPrecision(ethers.formatEther(balWei), 18);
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
      if (bal === 0n) return '0.00';
      return trimDecimalPrecision(ethers.formatUnits(bal, decimals), Math.min(18, Math.max(2, decimals)));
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
