import { ethers } from 'ethers';
import { NetworkId, Token } from '../types';
import { SUPPORTED_NETWORKS, executeWithRpcFallback } from './networks';
import { DEFAULT_TOKENS } from './tokens';
import { fetchSolanaNativeBalance, fetchSolanaSplTokenBalance } from './solana';
import { fetchTronNativeBalance, fetchRealOnChainTrc20Balance, isValidTronAddress } from './tron';
import { deriveSolanaAddress, deriveTronAddress } from './crypto';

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
  nativeBalance?: string;
  tokenBalances: Record<string, string>; // Symbol -> balance string
  multiNetworkBalances?: Record<NetworkId, Record<string, string>>; // networkId -> symbol -> balance
  fetchedAt: number;
  isFromCache?: boolean;
  success?: boolean;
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
 * Accurately formats balance numbers without truncating dust/small values or adding unnecessary zeroes
 */
export function formatBalancePrecise(val: string | number): string {
  const str = typeof val === 'string' ? val.trim() : '';
  const num = typeof val === 'number' ? val : parseFloat(str || '0');
  if (!Number.isFinite(num) || num <= 0) return '0.00';
  if (num < 0.0001) {
    if (str && !/[eE]/.test(str) && str.includes('.')) {
      const dotIdx = str.indexOf('.');
      const trimmed = `${str.slice(0, dotIdx)}.${str.slice(dotIdx + 1, dotIdx + 19).replace(/0+$/, '')}`;
      const cleaned = trimmed.replace(/\.$/, '');
      if (parseFloat(cleaned) > 0) return cleaned;
    }
    return num.toFixed(12).replace(/\.?0+$/, '') || '0.00';
  }
  if (num < 1) {
    return num.toFixed(8).replace(/\.?0+$/, '');
  }
  if (num < 1000) {
    return num.toFixed(6).replace(/\.?0+$/, '');
  }
  return num.toFixed(2);
}

/**
 * Creates cache key from address and networkId
 */
function getCacheKey(address: string, networkId: NetworkId): string {
  const normAddr = address.toLowerCase();
  return `${normAddr}_${networkId}`;
}

/**
 * Executes a call with timeout
 */
async function withTimeout<T>(promise: Promise<T>, ms: number = 7000, fallback: T): Promise<T> {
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
  'base-mainnet',
  'ethereum',
  'bsc',
  'arbitrum',
  'polygon',
  'optimism',
  'solana',
  'tron',
  'avalanche',
  'morph',
  'robinhood-chain'
];

/**
 * Scans all supported networks in parallel for an address
 */
export async function scanMultiNetworkBalances(
  walletAddress: string,
  customTokens: Token[] = [],
  forceRefresh: boolean = false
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
      nativeBalance: '0.00',
      tokenBalances: {},
      fetchedAt: Date.now(),
      success: false
    };
  }

  // If 'all' networks is requested, query all main networks in parallel
  if (networkId === 'all') {
    const multiResults = await scanMultiNetworkBalances(walletAddress, customTokens, forceRefresh);
    const aggregatedTokens: Record<string, string> = {};
    const multiNetMap: Record<NetworkId, Record<string, string>> = {} as any;

    let primaryNative = '0.00';
    Object.entries(multiResults).forEach(([net, resp]) => {
      const netKey = net as NetworkId;
      const netTokens = { ...(resp.tokenBalances || {}) };

      // Ensure native currency is included in the network's token map
      const netDef = SUPPORTED_NETWORKS[netKey];
      if (netDef && resp.nativeBalance && resp.nativeBalance !== '0.00') {
        netTokens[netDef.currencySymbol.toUpperCase()] = resp.nativeBalance;
      }

      multiNetMap[netKey] = netTokens;

      if (net === 'ethereum' || net === 'base-mainnet') {
        if (resp.nativeBalance && resp.nativeBalance !== '0.00' && parseFloat(resp.nativeBalance) > 0) {
          primaryNative = resp.nativeBalance;
        }
      }

      // Populate aggregated map prioritizing non-zero balances
      Object.entries(netTokens).forEach(([sym, bal]) => {
        const balNum = parseFloat(bal || '0');
        if (!aggregatedTokens[sym] || balNum > parseFloat(aggregatedTokens[sym] || '0')) {
          aggregatedTokens[sym] = bal;
        }
      });
    });

    return {
      address: walletAddress,
      networkId: 'all',
      nativeBalance: primaryNative,
      tokenBalances: aggregatedTokens,
      multiNetworkBalances: multiNetMap,
      fetchedAt: Date.now(),
      isFromCache: false,
      success: true
    };
  }

  const isSolana = networkId === 'solana';
  const isTron = networkId === 'tron';
  const effectiveAddress = isSolana
    ? deriveSolanaAddress(walletAddress)
    : isTron
    ? deriveTronAddress(walletAddress)
    : walletAddress;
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
    let nativeBalance: string | undefined = undefined;
    let querySucceeded = false;

    if (isSolana) {
      // --- SOLANA HIGH SPEED FETCH ---
      const [nativeResult, splResults] = await Promise.allSettled([
        withTimeout<string | null>(fetchSolanaNativeBalance(effectiveAddress), 5000, null),
        Promise.allSettled(
          tokenList
            .filter(t => !t.isNative && t.address && t.address.length >= 32)
            .map(async (token) => {
              const res = await withTimeout<{ balance: string | number } | null>(
                fetchSolanaSplTokenBalance(token.address, effectiveAddress),
                5000,
                null
              );
              return {
                symbol: token.symbol.toUpperCase(),
                balance: res ? formatBalancePrecise(res.balance) : undefined,
                success: res !== null
              };
            })
        )
      ]);

      if (nativeResult.status === 'fulfilled' && nativeResult.value !== null) {
        nativeBalance = formatBalancePrecise(nativeResult.value);
        tokenBalances['SOL'] = nativeBalance;
        querySucceeded = true;
      }

      if (splResults.status === 'fulfilled') {
        splResults.value.forEach((item) => {
          if (item.status === 'fulfilled' && item.value && item.value.success && item.value.balance !== undefined) {
            tokenBalances[item.value.symbol] = item.value.balance;
            querySucceeded = true;
          }
        });
      }
    } else if (isTron) {
      // --- TRON (TVM / TRC-20) HIGH SPEED FETCH ---
      const [nativeResult, trc20Results] = await Promise.allSettled([
        withTimeout<string | null>(fetchTronNativeBalance(effectiveAddress), 6000, null),
        Promise.allSettled(
          tokenList
            .filter(t => !t.isNative && t.address && isValidTronAddress(t.address))
            .map(async (token) => {
              const res = await withTimeout<{ balance: string } | null>(
                fetchRealOnChainTrc20Balance(token.address, effectiveAddress, token.decimals || 6),
                6000,
                null
              );
              return {
                symbol: token.symbol.toUpperCase(),
                balance: res ? formatBalancePrecise(res.balance) : undefined,
                success: res !== null
              };
            })
        )
      ]);

      if (nativeResult.status === 'fulfilled' && nativeResult.value !== null) {
        nativeBalance = formatBalancePrecise(nativeResult.value);
        tokenBalances['TRX'] = nativeBalance;
        querySucceeded = true;
      }

      if (trc20Results.status === 'fulfilled') {
        trc20Results.value.forEach((item) => {
          if (item.status === 'fulfilled' && item.value && item.value.success && item.value.balance !== undefined) {
            tokenBalances[item.value.symbol] = item.value.balance;
            querySucceeded = true;
          }
        });
      }
    } else {
      // --- EVM HIGH SPEED PARALLEL FETCH WITH MULTI-RPC FALLBACK ---
      const network = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['ethereum'];
      
      // Fetch Native Balance with fallback and rapid timeout
      const nativePromise = withTimeout<string | null>(
        executeWithRpcFallback<string>(networkId, async (provider) => {
          const cleanOwner = ethers.isAddress(effectiveAddress) ? ethers.getAddress(effectiveAddress.toLowerCase()) : effectiveAddress;
          const bal = await provider.getBalance(cleanOwner);
          const val = ethers.formatEther(bal);
          return formatBalancePrecise(val);
        }).catch(() => null),
        5000,
        null
      );

      // Fetch ERC-20 Balances in parallel
      const erc20Tokens = tokenList.filter(t => !t.isNative && t.address && t.address.startsWith('0x') && t.address.length === 42);

      const erc20Promises = erc20Tokens.map(async (tok) => {
        try {
          const cleanAddr = ethers.getAddress(tok.address.toLowerCase());
          const cleanOwner = ethers.isAddress(effectiveAddress) ? ethers.getAddress(effectiveAddress.toLowerCase()) : effectiveAddress;
          const formatted = await executeWithRpcFallback<string>(networkId, async (provider) => {
            const contract = new ethers.Contract(cleanAddr, ERC20_MINIMAL_ABI, provider);
            const balRaw: bigint = await contract.balanceOf(cleanOwner);
            return ethers.formatUnits(balRaw, tok.decimals || 18);
          });

          return {
            symbol: tok.symbol.toUpperCase(),
            balance: formatBalancePrecise(formatted),
            success: true
          };
        } catch {
          return { symbol: tok.symbol.toUpperCase(), balance: undefined, success: false };
        }
      });

      const [nativeRes, ...erc20ResList] = await Promise.allSettled([
        nativePromise,
        ...erc20Promises
      ]);

      if (nativeRes.status === 'fulfilled' && nativeRes.value !== null) {
        nativeBalance = String(nativeRes.value);
        tokenBalances[network.currencySymbol.toUpperCase()] = nativeBalance;
        querySucceeded = true;
      }

      erc20ResList.forEach((res) => {
        if (res.status === 'fulfilled' && res.value && res.value.success && res.value.balance !== undefined) {
          tokenBalances[res.value.symbol] = res.value.balance;
          querySucceeded = true;
        }
      });
    }

    const result: NetworkBalancesResponse = {
      address: effectiveAddress,
      networkId,
      nativeBalance,
      tokenBalances,
      fetchedAt: Date.now(),
      isFromCache: false,
      success: querySucceeded
    };

    // Save to cache only if at least partial query succeeded
    if (querySucceeded) {
      balanceCache.set(cacheKey, {
        data: result,
        expiresAt: Date.now() + CACHE_TTL_MS
      });
    }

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
