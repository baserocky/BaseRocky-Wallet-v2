const failedUrls = new Set<string>();
const validUrlCache = new Map<string, string>();

export function getChainSlug(networkId?: string): string {
  const norm = (networkId || '').toLowerCase();
  if (norm.includes('base')) return 'base';
  if (norm.includes('eth')) return 'ethereum';
  if (norm.includes('bsc') || norm.includes('binance')) return 'bsc';
  if (norm.includes('arb')) return 'arbitrum';
  if (norm.includes('polygon') || norm.includes('matic')) return 'polygon';
  if (norm.includes('opt')) return 'optimism';
  if (norm.includes('sol')) return 'solana';
  if (norm.includes('avax')) return 'avalanche';
  return 'base';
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

export function getSmartLogoCandidateUrls(params: {
  symbol: string;
  address?: string;
  networkId?: string;
  initialLogoUrl?: string;
}): string[] {
  const { symbol, address, networkId, initialLogoUrl } = params;
  const sym = (symbol || '').toUpperCase().trim();
  const cleanAddr = (address || '').trim().toLowerCase();
  const chain = getChainSlug(networkId);
  const cacheKey = `${sym}-${cleanAddr}-${networkId || ''}`;

  if (validUrlCache.has(cacheKey)) {
    const cached = validUrlCache.get(cacheKey)!;
    if (!failedUrls.has(cached)) {
      return [cached];
    }
  }

  const candidates: string[] = [];

  if (initialLogoUrl && !failedUrls.has(initialLogoUrl)) {
    candidates.push(initialLogoUrl);
  }

  // Well known native crypto logos
  const nativeLogos: Record<string, string> = {
    BTC: 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
    ETH: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
    SOL: 'https://assets.coingecko.com/coins/images/4128/small/solana.png',
    BNB: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png',
    USDT: 'https://assets.coingecko.com/coins/images/325/small/Tether.png',
    USDC: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
    ARB: 'https://assets.coingecko.com/coins/images/16547/small/arbitrum-shield.png',
    POL: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png',
    MATIC: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png',
    OP: 'https://assets.coingecko.com/coins/images/25244/small/Optimism.png',
    AVAX: 'https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png',
    DOGE: 'https://assets.coingecko.com/coins/images/5/small/dogecoin.png',
    SHIB: 'https://assets.coingecko.com/coins/images/11939/small/shiba.png',
    PEPE: 'https://assets.coingecko.com/coins/images/29850/small/pepe-token.png',
    BONK: 'https://assets.coingecko.com/coins/images/28600/small/bonk.jpg'
  };

  if (nativeLogos[sym] && !failedUrls.has(nativeLogos[sym])) {
    candidates.push(nativeLogos[sym]);
  }

  // TrustWallet token assets
  if (cleanAddr && cleanAddr.startsWith('0x') && cleanAddr.length === 42) {
    const trustChain = chain === 'bsc' ? 'smartchain' : chain;
    const twUrl = `https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/${trustChain}/assets/${ethersAddressChecksum(cleanAddr)}/logo.png`;
    if (!failedUrls.has(twUrl)) {
      candidates.push(twUrl);
    }
  }

  return candidates;
}

function ethersAddressChecksum(address: string): string {
  try {
    const chars = address.toLowerCase().replace('0x', '').split('');
    return '0x' + chars.map((c, i) => (i % 2 === 0 ? c.toUpperCase() : c)).join('');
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
