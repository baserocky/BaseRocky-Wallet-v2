import { ethers } from 'ethers';
import { NetworkId, Token } from '../types';
import { SUPPORTED_NETWORKS } from './networks';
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

/**
 * Universal Smart Token & Network Detector
 * Detects any contract address or token symbol across all EVM chains and Solana,
 * retrieves verified on-chain metadata, price, and DEX liquidity depth.
 */
export async function detectTokenSmart(query: string, preferredNetworkId?: string): Promise<DetectedTokenResult[]> {
  const cleanQ = (query || '').trim();
  if (!cleanQ || cleanQ.length < 2) return [];

  const results: DetectedTokenResult[] = [];
  const isEvmAddr = ethers.isAddress(cleanQ);
  const isSolAddr = isValidSolanaAddress(cleanQ);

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
            // Prioritize preferredNetworkId first, then highest liquidity
            pairs.sort((a: any, b: any) => {
              if (preferredNetworkId) {
                const aMatch = normalizeChainIdToNetwork(a.chainId) === preferredNetworkId ? 1 : 0;
                const bMatch = normalizeChainIdToNetwork(b.chainId) === preferredNetworkId ? 1 : 0;
                if (aMatch !== bMatch) return bMatch - aMatch;
              }
              return parseFloat(b.liquidity?.usd || '0') - parseFloat(a.liquidity?.usd || '0');
            });
            const p = pairs[0];
            const netId = normalizeChainIdToNetwork(p.chainId);
            const netDef = SUPPORTED_NETWORKS[netId];

            results.push({
              address: p.baseToken?.address || cleanQ,
              name: p.baseToken?.name || p.baseToken?.symbol || 'Unknown Token',
              symbol: (p.baseToken?.symbol || 'TOKEN').toUpperCase(),
              decimals: isSolAddr ? 9 : 18,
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
              explorerUrl: netDef?.blockExplorerUrl ? `${netDef.blockExplorerUrl}/token/${p.baseToken?.address || cleanQ}` : undefined
            });
            return results;
          }
        }
      } catch (err) {
        console.warn('DexScreener token direct query error:', err);
      }

      // If address not on DexScreener but is EVM address, attempt direct RPC multi-chain detection
      if (isEvmAddr) {
        const chainsToTest: NetworkId[] = [
          ...(preferredNetworkId ? [normalizeChainIdToNetwork(preferredNetworkId)] : []),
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
          'morph'
        ];
        const erc20Abi = [
          'function name() view returns (string)',
          'function symbol() view returns (string)',
          'function decimals() view returns (uint8)'
        ];

        for (const testNet of chainsToTest) {
          try {
            const netDef = SUPPORTED_NETWORKS[testNet];
            if (!netDef || !netDef.rpcUrls?.[0]) continue;
            const provider = new ethers.JsonRpcProvider(netDef.rpcUrls[0]);
            const code = await provider.getCode(cleanQ);
            if (code && code !== '0x' && code.length > 10) {
              const contract = new ethers.Contract(cleanQ, erc20Abi, provider);
              const [name, sym, dec] = await Promise.allSettled([
                contract.name(),
                contract.symbol(),
                contract.decimals()
              ]);

              const tokenName = name.status === 'fulfilled' ? name.value : 'Custom Token';
              const tokenSym = sym.status === 'fulfilled' ? sym.value : 'TOKEN';
              const tokenDec = dec.status === 'fulfilled' ? Number(dec.value) : 18;

              results.push({
                address: cleanQ,
                name: tokenName,
                symbol: tokenSym.toUpperCase(),
                decimals: tokenDec,
                networkId: testNet,
                networkName: netDef.name,
                networkLogo: netDef.logo || '⚡',
                priceUsd: 0,
                change24h: 0,
                liquidityUsd: 0,
                volume24hUsd: 0,
                verifiedOnChain: true,
                explorerUrl: `${netDef.blockExplorerUrl}/token/${cleanQ}`
              });
              return results;
            }
          } catch {
            // Check next network
          }
        }
      }
    }

    // 2. Search query by symbol or name across all DEX pools
    const searchUrl = `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(cleanQ)}`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return results;

    const data = await res.json();
    const pairs = data?.pairs || [];
    if (!Array.isArray(pairs) || pairs.length === 0) return results;

    // Filter and score matching pairs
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

        if (preferredNetworkId && p.chainId?.toLowerCase().includes(preferredNetworkId.toLowerCase())) {
          score += 150;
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

      const netDef = SUPPORTED_NETWORKS[netId];
      const isSol = netId === 'solana';

      results.push({
        address: addr,
        name: p.baseToken?.name || p.baseToken?.symbol,
        symbol: (p.baseToken?.symbol || 'TOKEN').toUpperCase(),
        decimals: isSol ? 9 : 18,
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
