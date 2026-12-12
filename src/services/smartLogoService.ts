import { ethers } from 'ethers';
import { normalizeNetworkId, isServerRpcProxyAvailable } from './networks';

const CONTRACT_LOGO_STORAGE_KEY = 'baserocky_contract_logo_cache_v2';
const failedUrls = new Set<string>();
const validUrlCache = new Map<string, string>();
const persistentContractCache = new Map<string, { url: string | null; ts: number }>();
const inFlightLookups = new Map<string, Promise<string | null>>();

// Hydrate persistent contract logo cache from localStorage once & purge legacy poisoned v1 cache
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('baserocky_contract_logo_cache_v1');
    const raw = localStorage.getItem(CONTRACT_LOGO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const now = Date.now();
      Object.entries(parsed).forEach(([k, v]: [string, any]) => {
        if (v && typeof v === 'object' && now - (v.ts || 0) < 7 * 24 * 3600 * 1000) {
          persistentContractCache.set(k, { url: v.url || null, ts: v.ts || now });
          if (v.url) validUrlCache.set(k, v.url);
        }
      });
    }
  } catch {}
}

function saveContractLogoCache(key: string, url: string | null) {
  persistentContractCache.set(key, { url, ts: Date.now() });
  if (url) validUrlCache.set(key, url);
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, { url: string | null; ts: number }> = {};
    let count = 0;
    for (const [k, v] of persistentContractCache.entries()) {
      obj[k] = v;
      if (++count >= 400) break;
    }
    localStorage.setItem(CONTRACT_LOGO_STORAGE_KEY, JSON.stringify(obj));
  } catch {}
}

export function getChainSlug(networkId?: string): string {
  const norm = normalizeNetworkId(networkId || '');
  if (norm === 'robinhood-chain') return 'robinhood';
  if (norm === 'base-mainnet' || norm === 'base-sepolia') return 'base';
  if (norm === 'ethereum') return 'ethereum';
  if (norm === 'bsc') return 'bsc';
  if (norm === 'arbitrum') return 'arbitrum';
  if (norm === 'polygon') return 'polygon';
  if (norm === 'optimism') return 'optimism';
  if (norm === 'solana') return 'solana';
  if (norm === 'avalanche') return 'avalanche';
  if (norm === 'morph') return 'morph';
  if (norm === 'linea') return 'linea';
  if (norm === 'scroll') return 'scroll';
  if (norm === 'fantom') return 'fantom';
  return norm || 'base';
}

function getSmoldappChainId(slug: string): number | null {
  switch (slug) {
    case 'ethereum': return 1;
    case 'optimism': return 10;
    case 'bsc': return 56;
    case 'polygon': return 137;
    case 'fantom': return 250;
    case 'morph': return 2818;
    case 'base': return 8453;
    case 'arbitrum': return 42161;
    case 'avalanche': return 43114;
    case 'linea': return 59144;
    case 'scroll': return 534352;
    default: return null;
  }
}

function getTrustWalletChainFolder(slug: string): string | null {
  switch (slug) {
    case 'bsc': return 'smartchain';
    case 'base': return 'base';
    case 'ethereum': return 'ethereum';
    case 'arbitrum': return 'arbitrum';
    case 'polygon': return 'polygon';
    case 'optimism': return 'optimism';
    case 'avalanche': return 'avalanchec';
    case 'linea': return 'linea';
    case 'scroll': return 'scroll';
    case 'fantom': return 'fantom';
    case 'solana': return 'solana';
    default: return null;
  }
}

function getGeckoNetworkSlug(slug: string): string {
  switch (slug) {
    case 'bsc': return 'bsc';
    case 'base': return 'base';
    case 'ethereum': return 'eth';
    case 'arbitrum': return 'arbitrum';
    case 'polygon': return 'polygon_pos';
    case 'optimism': return 'optimism';
    case 'avalanche': return 'avax';
    case 'linea': return 'linea';
    case 'scroll': return 'scroll';
    case 'fantom': return 'ftm';
    case 'solana': return 'solana';
    case 'morph': return 'morph';
    default: return slug;
  }
}

function isEvmAddressStr(addr: string): boolean {
  return ethers.isAddress(addr);
}

export function isNonNativeContractAddress(address?: string): boolean {
  const clean = (address || '').trim();
  if (!clean) return false;
  if (/^0x0+$/i.test(clean)) return false;
  if (clean === '11111111111111111111111111111111') return false;
  if (isEvmAddressStr(clean)) return true;
  // Solana SPL mint length (32-44 base58 chars)
  if (!clean.startsWith('0x') && clean.length >= 32 && clean.length <= 48 && /^[1-9A-HJ-NP-Za-km-z]+$/.test(clean)) {
    return true;
  }
  return false;
}

const GRADIENT_PALETTES = [
  'linear-gradient(135deg, #00f0ff 0%, #0072ff 100%)',
  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
  'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)'
];

export function getDeterministicGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % GRADIENT_PALETTES.length;
  return GRADIENT_PALETTES[index];
}

function getLocalStoredTokenLogoByContract(cleanAddr: string, sym: string, networkId?: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const keys = ['baserocky_custom_tokens', 'baserocky_deployed_tokens_v1'];
    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) continue;
      // Prefer exact contract address match
      if (cleanAddr) {
        const byAddr = list.find((t: any) => {
          const a = (t?.address || t?.contractAddress || '').toLowerCase();
          return a && a === cleanAddr.toLowerCase() && t?.logoUrl;
        });
        if (byAddr?.logoUrl) return byAddr.logoUrl;
      }
      // Fallback symbol + network match
      if (sym) {
        const normNet = networkId ? normalizeNetworkId(networkId) : '';
        const bySym = list.find((t: any) =>
          (t?.symbol || '').toUpperCase() === sym &&
          (!normNet || !t?.networkId || normalizeNetworkId(t.networkId) === normNet) &&
          t?.logoUrl
        );
        if (bySym?.logoUrl) return bySym.logoUrl;
      }
    }
  } catch {}
  return undefined;
}

const KNOWN_SYMBOL_LOGOS: Record<string, string> = {
  BTC: 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  WBTC: 'https://assets.coingecko.com/coins/images/7598/small/wrapped_bitcoin_wbtc.png',
  ETH: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  WETH: 'https://assets.coingecko.com/coins/images/2518/small/weth.png',
  SOL: 'https://assets.coingecko.com/coins/images/4128/small/solana.png',
  WSOL: 'https://assets.coingecko.com/coins/images/4128/small/solana.png',
  BNB: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png',
  WBNB: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png',
  USDT: 'https://assets.coingecko.com/coins/images/325/small/Tether.png',
  USDC: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  DAI: 'https://assets.coingecko.com/coins/images/9956/small/Badge_Dai.png',
  ARB: 'https://assets.coingecko.com/coins/images/16547/small/arbitrum-shield.png',
  POL: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png',
  MATIC: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png',
  OP: 'https://assets.coingecko.com/coins/images/25244/small/Optimism.png',
  AVAX: 'https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png',
  FTM: 'https://assets.coingecko.com/coins/images/4001/small/Fantom_round.png',
  XAUT: 'https://assets.coingecko.com/coins/images/10481/small/Tether_Gold.png',
  UNI: 'https://assets.coingecko.com/coins/images/12504/small/uniswap-uni.png',
  AERO: 'https://assets.coingecko.com/coins/images/31745/small/token.png',
  CAKE: 'https://assets.coingecko.com/coins/images/12632/small/pancakeswap-cake-logo_.png',
  LINK: 'https://assets.coingecko.com/coins/images/877/small/chainlink-new-logo.png',
  AAVE: 'https://assets.coingecko.com/coins/images/12645/small/aave-token-round.png',
  BGB: 'https://assets.coingecko.com/coins/images/11610/small/icon_colour.png',
  DOGE: 'https://assets.coingecko.com/coins/images/5/small/dogecoin.png',
  SHIB: 'https://assets.coingecko.com/coins/images/11939/small/shiba.png',
  PEPE: 'https://assets.coingecko.com/coins/images/29850/small/pepe-token.png',
  BONK: 'https://assets.coingecko.com/coins/images/28600/small/bonk.jpg',
  JUP: 'https://assets.coingecko.com/coins/images/34188/small/jup.png',
  RAY: 'https://assets.coingecko.com/coins/images/13928/small/PSigc4ie_400x400.jpg',
  WIF: 'https://assets.coingecko.com/coins/images/33566/small/dogwifhat.jpg'
};

export function getSmartLogoCandidateUrls(params: {
  symbol: string;
  address?: string;
  networkId?: string;
  initialLogoUrl?: string;
}): string[] {
  const { symbol, address, networkId, initialLogoUrl } = params;
  const sym = (symbol || '').toUpperCase().trim();
  const rawAddr = (address || '').trim();
  const cleanAddrLower = rawAddr.toLowerCase();
  const chainSlug = getChainSlug(networkId);
  const normNet = normalizeNetworkId(networkId || '');
  const contractCacheKey = rawAddr ? `${normNet}:${cleanAddrLower}` : '';
  const symbolCacheKey = `${sym}-${cleanAddrLower}-${normNet}`;

  const candidates: string[] = [];
  const pushUnique = (u?: string | null) => {
    if (u && typeof u === 'string' && u.trim() !== '' && !failedUrls.has(u) && !candidates.includes(u)) {
      candidates.push(u.trim());
    }
  };

  const canonicalLogo = KNOWN_SYMBOL_LOGOS[sym];
  const isCanonicalMajorAsset = Boolean(
    canonicalLogo &&
    ['BTC', 'WBTC', 'ETH', 'WETH', 'SOL', 'WSOL', 'BNB', 'WBNB', 'USDT', 'USDT.E', 'USDC', 'DAI', 'ARB', 'POL', 'MATIC', 'OP', 'AVAX', 'FTM', 'XAUT', 'UNI', 'AERO', 'CAKE', 'LINK', 'AAVE', 'BGB'].includes(sym)
  );

  // 1. Explicit initial logo URL provided by caller / API (skip if canonical major asset so pool images never override)
  if (!isCanonicalMajorAsset) {
    pushUnique(initialLogoUrl);
  } else {
    pushUnique(canonicalLogo);
  }

  // 2. Runtime memory & persistent contract cache
  if (contractCacheKey && validUrlCache.has(contractCacheKey)) {
    pushUnique(validUrlCache.get(contractCacheKey));
  }
  if (validUrlCache.has(symbolCacheKey)) {
    pushUnique(validUrlCache.get(symbolCacheKey));
  }

  // 3. Stored custom/deployed tokens from user wallet
  if (!isCanonicalMajorAsset) {
    pushUnique(getLocalStoredTokenLogoByContract(rawAddr, sym, networkId));
  }

  // 4. Contract-based CDN logos across ALL EVM chains & Solana SPL mints
  const hasRealContract = isNonNativeContractAddress(rawAddr);
  if (hasRealContract) {
    if (isEvmAddressStr(rawAddr)) {
      const checksumAddr = ethersAddressChecksum(rawAddr);
      const trustFolder = getTrustWalletChainFolder(chainSlug);
      if (trustFolder) {
        pushUnique(`https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/${trustFolder}/assets/${checksumAddr}/logo.png`);
      }
      const smolChainId = getSmoldappChainId(chainSlug);
      if (smolChainId) {
        pushUnique(`https://assets.smold.app/api/token/${smolChainId}/${checksumAddr}/logo-128.png`);
      }
    } else if (chainSlug === 'solana' || (!rawAddr.startsWith('0x') && rawAddr.length >= 32)) {
      // Solana SPL mint address on TrustWallet CDN
      pushUnique(`https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/assets/${rawAddr}/logo.png`);
    }
  }

  // 5. Native asset or canonical symbol fallback
  if (!hasRealContract || sym === 'ETH' || sym === 'BNB' || sym === 'SOL' || sym === 'POL' || sym === 'AVAX' || sym === 'FTM' || KNOWN_SYMBOL_LOGOS[sym]) {
    pushUnique(KNOWN_SYMBOL_LOGOS[sym]);
  }

  return candidates;
}

/**
 * Queries contract metadata across all chains (server proxy -> DexScreener -> GeckoTerminal)
 * and persists the resolved logoUrl for instant display across every view.
 */
export async function resolveTokenLogoFromContract(
  address?: string,
  networkId?: string,
  symbol?: string
): Promise<string | null> {
  const rawAddr = (address || '').trim();
  if (!isNonNativeContractAddress(rawAddr)) {
    return null;
  }

  const normNet = normalizeNetworkId(networkId || '');
  const chainSlug = getChainSlug(normNet);
  const cleanAddr = ethers.isAddress(rawAddr) ? ethersAddressChecksum(rawAddr) : rawAddr;
  const cacheKey = `${normNet}:${cleanAddr.toLowerCase()}`;

  const cached = persistentContractCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 6 * 3600 * 1000) {
    if (cached.url && !failedUrls.has(cached.url)) {
      return cached.url;
    }
    if (!cached.url && Date.now() - cached.ts < 5 * 60 * 1000) {
      return null;
    }
  }

  if (inFlightLookups.has(cacheKey)) {
    return inFlightLookups.get(cacheKey)!;
  }

  const lookupPromise = (async (): Promise<string | null> => {
    try {
      const symUpper = (symbol || '').toUpperCase().trim();
      if (KNOWN_SYMBOL_LOGOS[symUpper] && ['BTC', 'WBTC', 'ETH', 'WETH', 'SOL', 'WSOL', 'BNB', 'WBNB', 'USDT', 'USDT.E', 'USDC', 'DAI', 'ARB', 'POL', 'MATIC', 'OP', 'AVAX', 'FTM', 'XAUT', 'UNI', 'AERO', 'CAKE', 'LINK', 'AAVE', 'BGB'].includes(symUpper)) {
        return KNOWN_SYMBOL_LOGOS[symUpper];
      }

      // 1. Prefer same-origin cached backend resolver (avoids CORS & rate limits)
      if (isServerRpcProxyAvailable()) {
        try {
          const url = `${window.location.origin}/api/token-logo/${encodeURIComponent(normNet)}/${encodeURIComponent(cleanAddr)}${symbol ? `?symbol=${encodeURIComponent(symbol)}` : ''}`;
          const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
          if (res.ok) {
            const json = await res.json();
            if (json?.logoUrl && !failedUrls.has(json.logoUrl)) {
              saveContractLogoCache(cacheKey, json.logoUrl);
              return json.logoUrl;
            }
          }
        } catch {}
      }

      // 2. GeckoTerminal token endpoint (strictly keyed by token contract)
      try {
        const geckoSlug = getGeckoNetworkSlug(chainSlug);
        const geckoToken = isEvmAddressStr(cleanAddr) ? cleanAddr.toLowerCase() : cleanAddr;
        const res = await fetch(`https://api.geckoterminal.com/api/v2/networks/${encodeURIComponent(geckoSlug)}/tokens/${encodeURIComponent(geckoToken)}`, {
          signal: AbortSignal.timeout(3500)
        });
        if (res.ok) {
          const data = await res.json();
          const img = data?.data?.attributes?.image_url;
          if (img && typeof img === 'string' && !img.includes('missing.png') && !failedUrls.has(img)) {
            saveContractLogoCache(cacheKey, img);
            return img;
          }
        }
      } catch {}

      // 3. Direct DexScreener token endpoint fallback (ONLY accept imageUrl when cleanAddr is strictly baseToken!)
      try {
        const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(cleanAddr)}`, {
          signal: AbortSignal.timeout(3500)
        });
        if (res.ok) {
          const data = await res.json();
          const pairs: any[] = Array.isArray(data?.pairs) ? data.pairs : [];
          const cleanAddrLower = cleanAddr.toLowerCase();
          const basePairs = pairs.filter(p => String(p?.baseToken?.address || '').toLowerCase() === cleanAddrLower);
          if (basePairs.length > 0) {
            const sorted = [...basePairs].sort((a, b) => {
              const aMatch = normalizeNetworkId(a?.chainId || '') === normNet ? 1 : 0;
              const bMatch = normalizeNetworkId(b?.chainId || '') === normNet ? 1 : 0;
              if (aMatch !== bMatch) return bMatch - aMatch;
              return parseFloat(b?.liquidity?.usd || '0') - parseFloat(a?.liquidity?.usd || '0');
            });
            for (const p of sorted) {
              if (p?.info?.imageUrl && !failedUrls.has(p.info.imageUrl)) {
                saveContractLogoCache(cacheKey, p.info.imageUrl);
                return p.info.imageUrl;
              }
            }
          }
        }
      } catch {}

      saveContractLogoCache(cacheKey, null);
      return null;
    } finally {
      inFlightLookups.delete(cacheKey);
    }
  })();

  inFlightLookups.set(cacheKey, lookupPromise);
  return lookupPromise;
}

/**
 * Genuine EIP-55 Checksum address formatter (required by TrustWallet & Smoldapp asset CDNs)
 */
export function ethersAddressChecksum(address: string): string {
  try {
    if (ethers.isAddress(address)) {
      return ethers.getAddress(address);
    }
    return address;
  } catch {
    return address;
  }
}

export function markLogoUrlAsFailed(url: string): void {
  if (url) failedUrls.add(url);
}

export function markLogoUrlAsValid(cacheKey: string, url: string): void {
  if (cacheKey && url) validUrlCache.set(cacheKey, url);
}
