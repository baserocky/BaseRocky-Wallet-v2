import { ethers } from 'ethers';
import { NetworkId, Token } from '../types';
import { SUPPORTED_NETWORKS, executeWithRpcFallback } from './networks';
import { DEFAULT_TOKENS } from './tokens';
import { fetchSolanaNativeBalance, fetchSolanaSplTokenBalance } from './solana';
import { deriveSolanaAddress } from './crypto';

export interface TokenBalanceResult {
  symbol: string;
  address: string;
  balance: string;
  isNative: boolean;
  networkId: NetworkId;
  decimals: number;
}

export interface NetworkBalancesResponse {
  address: string;
  networkId: NetworkId;
  nativeBalance: string;
  tokenBalances: Record<string, string>; // Symbol -> balance string
  multiNetworkBalances?: Record<NetworkId, Record<string, string>>; // networkId -> symbol -> balance
  fetchedAt: number;
  isFromCache?: boolean;
}

const ERC20_MINIMAL_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function decimals() view returns (uint8)'
];

// Memory cache store
const balanceCache = new Map<string, { data: NetworkBalancesResponse; expiresAt: number }>();
// In-flight promise store to prevent duplicate concurrent network queries
const inFlightRequests = new Map<string, Promise<NetworkBalancesResponse>>();

const CACHE_TTL_MS = 6000; // 6 seconds memory cache for rapid UI responsiveness

/**
 * Creates cache key from address and networkId
 */
function getCacheKey(address: string, networkId: NetworkId): string {
  const normAddr = address.toLowerCase();
  return `${normAddr}_${networkId}`;
}

/**
 * Executes a call with strict timeout
 */
async function withTimeout<T>(promise: Promise<T>, ms: number = 3200, fallback: T): Promise<T> {
  let timer: any;
  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  try {
    const res = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timer);
    return res;
  } catch {
    clearTimeout(timer);
    return fallback;
  }
}

export const MAIN_SCAN_NETWORKS: NetworkId[] = [
  'ethereum',
  'bsc',
  'base-mainnet',
  'polygon',
  'arbitrum',
  'optimism',
  'solana',
  'avalanche'
];

/**
 * Scans all supported networks in parallel for an address
 */
export async function scanMultiNetworkBalances(
  walletAddress: string,
  customTokens: Token[] = [],
  forceRefresh: boolean = true
): Promise<Record<NetworkId, NetworkBalancesResponse>> {
  if (!walletAddress) return {} as Record<NetworkId, NetworkBalancesResponse>;

  const results: Record<NetworkId, NetworkBalancesResponse> = {} as Record<NetworkId, NetworkBalancesResponse>;
  const promises = MAIN_SCAN_NETWORKS.map(async (netId) => {
    try {
      const res = await fetchAccountBalancesOptimized(walletAddress, netId, customTokens, forceRefresh);
      results[netId] = res;
    } catch {
      // ignore individual network failure
    }
  });

  await Promise.allSettled(promises);
  return results;
}

/**
 * High-speed parallel RPC balance query for an address on EVM or Solana
 */
export async function fetchAccountBalancesOptimized(
  walletAddress: string,
  networkId: NetworkId,
  customTokens: Token[] = [],
  forceRefresh: boolean = false
): Promise<NetworkBalancesResponse> {
  if (!walletAddress) {
    return {
      address: '',
      networkId,
      nativeBalance: '0.0000',
      tokenBalances: {},
      fetchedAt: Date.now()
    };
  }

  // If 'all' networks is requested, query all main networks in parallel
  if (networkId === 'all') {
    const multiResults = await scanMultiNetworkBalances(walletAddress, customTokens, forceRefresh);
    const aggregatedTokens: Record<string, string> = {};
    const multiNetMap: Record<NetworkId, Record<string, string>> = {} as any;

    let primaryNative = '0.0000';
    Object.entries(multiResults).forEach(([net, resp]) => {
      multiNetMap[net as NetworkId] = resp.tokenBalances || {};
      if (net === 'ethereum' || net === 'base-mainnet') {
        if (resp.nativeBalance && resp.nativeBalance !== '0.0000') {
          primaryNative = resp.nativeBalance;
        }
      }
      Object.entries(resp.tokenBalances || {}).forEach(([sym, bal]) => {
        aggregatedTokens[sym] = bal;
      });
    });

    return {
      address: walletAddress,
      networkId: 'all',
      nativeBalance: primaryNative,
      tokenBalances: aggregatedTokens,
      multiNetworkBalances: multiNetMap,
      fetchedAt: Date.now(),
      isFromCache: false
    };
  }

  const isSolana = networkId === 'solana';
  const effectiveAddress = isSolana ? deriveSolanaAddress(walletAddress) : walletAddress;
  const cacheKey = getCacheKey(effectiveAddress, networkId);

  // 1. Check Memory Cache if not forcing refresh
  if (!forceRefresh) {
    const cached = balanceCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return { ...cached.data, isFromCache: true };
    }
  }

  // 2. Check In-Flight deduplication
  const existingInFlight = inFlightRequests.get(cacheKey);
  if (existingInFlight && !forceRefresh) {
    return existingInFlight;
  }

  // 3. Initiate parallel query execution
  const fetchPromise = (async (): Promise<NetworkBalancesResponse> => {
    const tokenList = [
      ...(DEFAULT_TOKENS[networkId] || []),
      ...customTokens.filter(t => t.networkId === networkId)
    ];

    const tokenBalances: Record<string, string> = {};
    let nativeBalance = '0.0000';

    if (isSolana) {
      // --- SOLANA HIGH SPEED FETCH ---
      const [nativeResult, splResults] = await Promise.allSettled([
        withTimeout(fetchSolanaNativeBalance(effectiveAddress), 3500, '0.0000'),
        Promise.allSettled(
          tokenList
            .filter(t => !t.isNative && t.address && t.address.length >= 32)
            .map(async (token) => {
              const res = await withTimeout(
                fetchSolanaSplTokenBalance(token.address, effectiveAddress),
                3500,
                null
              );
              return {
                symbol: token.symbol.toUpperCase(),
                balance: res ? res.balance : '0.00'
              };
            })
        )
      ]);

      if (nativeResult.status === 'fulfilled') {
        nativeBalance = nativeResult.value;
        tokenBalances['SOL'] = nativeBalance;
      }

      if (splResults.status === 'fulfilled') {
        splResults.value.forEach((item) => {
          if (item.status === 'fulfilled' && item.value) {
            tokenBalances[item.value.symbol] = item.value.balance;
          }
        });
      }
    } else {
      // --- EVM HIGH SPEED PARALLEL FETCH WITH MULTI-RPC FALLBACK ---
      const network = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['ethereum'];
      
      // Fetch Native Balance with fallback
      const nativePromise = withTimeout(
        executeWithRpcFallback(networkId, async (provider) => {
          const bal = await provider.getBalance(effectiveAddress);
          const val = ethers.formatEther(bal);
          return parseFloat(val) > 0 ? parseFloat(val).toFixed(6) : '0.0000';
        }, 2800).catch(() => '0.0000'),
        3200,
        '0.0000'
      );

      // Fetch ERC-20 Balances in parallel
      const erc20Tokens = tokenList.filter(t => !t.isNative && t.address && t.address.startsWith('0x') && t.address.length === 42);

      const erc20Promises = erc20Tokens.map(async (tok) => {
        try {
          const formatted = await executeWithRpcFallback(networkId, async (provider) => {
            const contract = new ethers.Contract(tok.address, ERC20_MINIMAL_ABI, provider);
            const balRaw: bigint = await contract.balanceOf(effectiveAddress);
            return ethers.formatUnits(balRaw, tok.decimals || 18);
          }, 2800);

          const num = parseFloat(formatted);
          return {
            symbol: tok.symbol.toUpperCase(),
            balance: num > 0 ? (num < 0.0001 ? num.toFixed(6) : num.toFixed(4)) : '0.00'
          };
        } catch {
          return { symbol: tok.symbol.toUpperCase(), balance: '0.00' };
        }
      });

      const [nativeRes, ...erc20ResList] = await Promise.allSettled([
        nativePromise,
        ...erc20Promises
      ]);

      if (nativeRes.status === 'fulfilled') {
        nativeBalance = nativeRes.value;
        tokenBalances[network.currencySymbol.toUpperCase()] = nativeBalance;
      }

      erc20ResList.forEach((res) => {
        if (res.status === 'fulfilled' && res.value) {
          tokenBalances[res.value.symbol] = res.value.balance;
        }
      });
    }

    const result: NetworkBalancesResponse = {
      address: effectiveAddress,
      networkId,
      nativeBalance,
      tokenBalances,
      fetchedAt: Date.now(),
      isFromCache: false
    };

    // Save to cache
    balanceCache.set(cacheKey, {
      data: result,
      expiresAt: Date.now() + CACHE_TTL_MS
    });

    return result;
  })()
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, fetchPromise);
  return fetchPromise;
}

/**
 * Clears balance cache for an address or completely
 */
export function invalidateBalanceCache(address?: string, networkId?: NetworkId) {
  if (address && networkId) {
    balanceCache.delete(getCacheKey(address, networkId));
  } else if (address) {
    const norm = address.toLowerCase();
    for (const key of balanceCache.keys()) {
      if (key.startsWith(norm)) {
        balanceCache.delete(key);
      }
    }
  } else {
    balanceCache.clear();
  }
}
