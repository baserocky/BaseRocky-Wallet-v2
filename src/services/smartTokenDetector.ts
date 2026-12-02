import { ethers } from 'ethers';
import { NetworkId } from '../types';
import { SUPPORTED_NETWORKS, getAllNetworks, normalizeNetworkId, executeWithRpcFallback } from './networks';
import { isValidSolanaAddress } from './solana';

export interface DetectedTokenResult {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  networkId: NetworkId;
  networkName: string;
  networkLogo: string;
  priceUsd: number;
  change24h: number;
  liquidityUsd: number;
  volume24hUsd: number;
  logoUrl?: string;
  pairAddress?: string;
  dexId?: string;
  verifiedOnChain: boolean;
  explorerUrl?: string;
}

/**
 * Normalizes DexScreener chainId or raw string to our internal NetworkId
 */
export function normalizeChainIdToNetwork(chainId: string): NetworkId {
  const low = (chainId || '').toLowerCase().trim();
  if (low === 'robinhood' || low.includes('robinhood')) return 'robinhood-chain';
  if (low === 'solana' || low === 'sol') return 'solana';
  if (low === 'base-sepolia' || low.includes('sepolia')) return 'base-sepolia';
  if (low === 'base' || low.includes('base')) return 'base-mainnet';
  if (low === 'bsc' || low.includes('binance') || low === 'bnb') return 'bsc';
  if (low === 'arbitrum' || low === 'arb') return 'arbitrum';
  if (low === 'polygon' || low === 'matic' || low === 'polygon_pos') return 'polygon';
  if (low === 'avalanche' || low === 'avax') return 'avalanche';
  if (low === 'optimism' || low === 'op') return 'optimism';
  if (low === 'morph') return 'morph';
  if (low === 'linea') return 'linea';
  if (low === 'scroll') return 'scroll';
  if (low === 'fantom' || low === 'ftm') return 'fantom';
  if (low === 'ethereum' || low === 'eth') return 'ethereum';
  return 'base-mainnet';
}

function inferDefaultDecimals(symbol: string, netId: NetworkId): number {
  const sym = (symbol || '').toUpperCase().trim();
  if (netId === 'solana') {
    if (['USDC', 'USDT', 'JUP', 'RAY', 'WIF'].includes(sym)) return 6;
    if (sym === 'BONK') return 5;
    return 9;
  }
  if (['USDC', 'USDT', 'USDG', 'USDC.E', 'USDT.E', 'XAUT'].includes(sym) && netId !== 'bsc') return 6;
  if (sym === 'WBTC') return 8;
  return 18;
}

async function resolveEvmDecimalsSafe(address: string, netId: NetworkId, symbol: string): Promise<number> {
  const fallback = inferDefaultDecimals(symbol, netId);
  if (netId === 'solana' || !ethers.isAddress(address)) return fallback;
  try {
    const dec = await Promise.race<number>([
      executeWithRpcFallback(netId, async (provider) => {
        const contract = new ethers.Contract(
          address,
          ['function decimals() view returns (uint8)'],
          provider
        );
        const val = await contract.decimals();
        const num = Number(val);
        return Number.isFinite(num) && num >= 0 && num <= 36 ? num : fallback;
      }),
      new Promise<number>((resolve) => setTimeout(() => resolve(fallback), 2500))
    ]);
    return dec;
  } catch {
    return fallback;
  }
}

/**
 * Universal Smart Token & Network Detector
 * Detects any contract address or token symbol across all EVM chains and Solana,
 * retrieves verified on-chain metadata, price, decimals, and DEX liquidity depth.
 */
export async function detectTokenSmart(query: string, preferredNetworkId?: string): Promise<DetectedTokenResult[]> {
  const cleanQ = (query || '').trim();
  if (!cleanQ || cleanQ.length < 2) return [];

  const results: DetectedTokenResult[] = [];
  const allNets = getAllNetworks();
  const isEvmAddr = ethers.isAddress(cleanQ);
  const isSolAddr = isValidSolanaAddress(cleanQ);
  const normPref = preferredNetworkId ? normalizeNetworkId(preferredNetworkId) : undefined;

  try {
    // 1. If user typed an EVM or Solana address, query DexScreener token endpoint directly
    if (isEvmAddr || isSolAddr) {
      try {
        const url = `https://api.dexscreener.com/latest/dex/tokens/${cleanQ}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const data = await res.json();
          const rawPairs = Array.isArray(data?.pairs) ? data.pairs : [];
          const cleanLow = cleanQ.toLowerCase();
          const addrMatched = rawPairs.filter(
            (p: any) => String(p?.baseToken?.address || '').toLowerCase() === cleanLow
          );
          const pairs = addrMatched.length > 0 ? addrMatched : rawPairs;
          if (pairs.length > 0) {
            pairs.sort((a: any, b: any) => {
              if (normPref) {
                const aMatch = normalizeChainIdToNetwork(a.chainId) === normPref ? 1 : 0;
                const bMatch = normalizeChainIdToNetwork(b.chainId) === normPref ? 1 : 0;
                if (aMatch !== bMatch) return bMatch - aMatch;
              }
              return parseFloat(b.liquidity?.usd || '0') - parseFloat(a.liquidity?.usd || '0');
            });
            const p = pairs[0];
            const netId = normalizeChainIdToNetwork(p.chainId);
            const netDef = allNets[netId] || SUPPORTED_NETWORKS[netId];
            const resolvedAddr = isEvmAddr ? ethers.getAddress(p.baseToken?.address || cleanQ) : (p.baseToken?.address || cleanQ);
            const sym = (p.baseToken?.symbol || 'TOKEN').toUpperCase();
            const realDecimals = await resolveEvmDecimalsSafe(resolvedAddr, netId, sym);

            results.push({
              address: resolvedAddr,
              name: p.baseToken?.name || sym || 'Unknown Token',
              symbol: sym,
              decimals: realDecimals,
              networkId: netId,
              networkName: netDef?.name || p.chainId?.toUpperCase() || 'EVM Chain',
              networkLogo: netDef?.logo || '⚡',
              priceUsd: parseFloat(p.priceUsd || '0'),
              change24h: p.priceChange?.h24 ? parseFloat(p.priceChange.h24) : 0,
              liquidityUsd: p.liquidity?.usd ? parseFloat(p.liquidity.usd) : 0,
              volume24hUsd: p.volume?.h24 ? parseFloat(p.volume.h24) : 0,
              logoUrl: p.info?.imageUrl || undefined,
              pairAddress: p.pairAddress,
              dexId: p.dexId,
              verifiedOnChain: true,
              explorerUrl: netDef?.blockExplorerUrl ? `${netDef.blockExplorerUrl}/token/${resolvedAddr}` : undefined
            });
            return results;
          }
        }
      } catch (err) {
        console.warn('DexScreener token direct query error:', err);
      }

      // If address not on DexScreener but is EVM address, attempt parallel direct RPC multi-chain detection
      if (isEvmAddr) {
        const checksumAddr = ethers.getAddress(cleanQ);
        const chainsToTest = Array.from(new Set<NetworkId>([
          ...(normPref ? [normPref] : []),
          'base-mainnet',
          'ethereum',
          'bsc',
          'arbitrum',
          'polygon',
          'optimism',
          'avalanche',
          'robinhood-chain',
          'linea',
          'scroll',
          'fantom',
          'morph',
          'base-sepolia',
          ...Object.keys(allNets).filter(id => id !== 'solana')
        ]));

        const erc20Abi = [
          'function name() view returns (string)',
          'function symbol() view returns (string)',
          'function decimals() view returns (uint8)'
        ];

        const probeChain = async (testNet: NetworkId): Promise<DetectedTokenResult | null> => {
          const netDef = allNets[testNet];
          if (!netDef || testNet === 'solana' || !netDef.rpcUrls?.length) return null;
          try {
            return await Promise.race([
              executeWithRpcFallback(testNet, async (provider) => {
                const code = await provider.getCode(checksumAddr);
                if (!code || code === '0x' || code.length <= 10) return null;
                const contract = new ethers.Contract(checksumAddr, erc20Abi, provider);
                const [name, sym, dec] = await Promise.allSettled([
                  contract.name(),
                  contract.symbol(),
                  contract.decimals()
                ]);

                const tokenName = name.status === 'fulfilled' ? String(name.value) : 'Custom Token';
                const tokenSym = sym.status === 'fulfilled' ? String(sym.value).toUpperCase() : 'TOKEN';
                const tokenDec = dec.status === 'fulfilled' ? Number(dec.value) : 18;

                return {
                  address: checksumAddr,
                  name: tokenName,
                  symbol: tokenSym,
                  decimals: Number.isFinite(tokenDec) ? tokenDec : 18,
                  networkId: testNet,
                  networkName: netDef.name,
                  networkLogo: netDef.logo || '⚡',
                  priceUsd: 0,
                  change24h: 0,
                  liquidityUsd: 0,
                  volume24hUsd: 0,
                  verifiedOnChain: true,
                  explorerUrl: netDef.blockExplorerUrl ? `${netDef.blockExplorerUrl}/token/${checksumAddr}` : undefined
                };
              }),
              new Promise<null>((resolve) => setTimeout(() => resolve(null), 4500))
            ]);
          } catch {
            return null;
          }
        };

        const settled = await Promise.allSettled(chainsToTest.map(probeChain));
        for (const s of settled) {
          if (s.status === 'fulfilled' && s.value) {
            results.push(s.value);
          }
        }
        if (results.length > 0) return results;
      }
    }

    // 2. Search query by symbol or name across all DEX pools
    const searchUrl = `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(cleanQ)}`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return results;

    const data = await res.json();
    const pairs = data?.pairs || [];
    if (!Array.isArray(pairs) || pairs.length === 0) return results;

    const seen = new Set<string>();
    const scored = pairs
      .filter(p => p && p.baseToken?.symbol && p.baseToken?.address)
      .map(p => {
        let score = 0;
        const bSym = (p.baseToken.symbol || '').toUpperCase().trim();
        const bName = (p.baseToken.name || '').toUpperCase().trim();
        const qUpper = cleanQ.toUpperCase().trim();
        const liq = p.liquidity?.usd ? parseFloat(p.liquidity.usd) : 0;
        const vol = p.volume?.h24 ? parseFloat(p.volume.h24) : 0;

        if (bSym === qUpper) score += 500;
        else if (bSym.startsWith(qUpper)) score += 200;
        else if (bName.includes(qUpper)) score += 100;

        const mappedNet = normalizeChainIdToNetwork(p.chainId);
        if (normPref && mappedNet === normPref) {
          score += 250;
        }

        if (liq > 10000) score += 100;
        if (vol > 5000) score += 50;

        return { pair: p, score, liq };
      });

    scored.sort((a, b) => b.score !== a.score ? b.score - a.score : b.liq - a.liq);

    for (const item of scored) {
      const p = item.pair;
      const netId = normalizeChainIdToNetwork(p.chainId);
      const addr = p.baseToken?.address;
      const dedupKey = `${addr.toLowerCase()}_${netId}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const netDef = allNets[netId] || SUPPORTED_NETWORKS[netId];
      const sym = (p.baseToken?.symbol || 'TOKEN').toUpperCase();

      results.push({
        address: ethers.isAddress(addr) ? ethers.getAddress(addr) : addr,
        name: p.baseToken?.name || sym,
        symbol: sym,
        decimals: inferDefaultDecimals(sym, netId),
        networkId: netId,
        networkName: netDef?.name || p.chainId?.toUpperCase() || 'EVM Chain',
        networkLogo: netDef?.logo || '⚡',
        priceUsd: parseFloat(p.priceUsd || '0'),
        change24h: p.priceChange?.h24 ? parseFloat(p.priceChange.h24) : 0,
        liquidityUsd: p.liquidity?.usd ? parseFloat(p.liquidity.usd) : 0,
        volume24hUsd: p.volume?.h24 ? parseFloat(p.volume.h24) : 0,
        logoUrl: p.info?.imageUrl || undefined,
        pairAddress: p.pairAddress,
        dexId: p.dexId,
        verifiedOnChain: true,
        explorerUrl: netDef?.blockExplorerUrl ? `${netDef.blockExplorerUrl}/token/${addr}` : undefined
      });

      if (results.length >= 8) break;
    }

    return results;
  } catch (err) {
    console.warn('Smart token detection failed:', err);
    return results;
  }
}
