/**
 * Smart Token Logo Service
 * Generates and cascades high-resolution logo URLs for tokens across all supported blockchains
 * (Robinhood Chain, Base, Solana, BSC, Ethereum, Arbitrum, Polygon).
 * Supports automatic fallback across TrustWallet CDN, DexScreener CDN, CoinGecko, CryptoIcons,
 * and curated vector SVGs to ensure crisp, clear icons with zero broken images.
 */

// In-memory cache of validated and failed logo URLs to prevent redundant network requests
const failedLogoUrls = new Set<string>();
const cachedValidLogoUrls = new Map<string, string>();

/**
 * Curated high-definition logos for major and trending ecosystem tokens
 */
export const CURATED_TOKEN_LOGOS: Record<string, string> = {
  // Robinhood Ecosystem
  HOOD: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x91F5d808F0075c3fEbDb615594C5F74C379c6B19/logo.png',
  DOGERH: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/assets/0xba2ae424d960c26247dd6c32edc70b295c744c43/logo.png',
  ROBIN: 'https://assets.coingecko.com/coins/images/325/large/Tether.png',

  // Base Ecosystem
  BROCK: '/baserocky-icon.svg',
  ROCKY: '/baserocky-icon.svg',
  BASEROCKY: '/baserocky-icon.svg',
  BRETT: 'https://dd.dexscreener.com/ds-data/tokens/base/0x532f27101965dd16442e59d40670faf5ebb142e4.png',
  DEGEN: 'https://dd.dexscreener.com/ds-data/tokens/base/0x4ed4e862860bed51a9570b96d89af5e1b0efefed.png',
  TOSHI: 'https://dd.dexscreener.com/ds-data/tokens/base/0xac1bd2486aaf3b5c0fc3fd868558b082a531b2b4.png',
  AERO: 'https://dd.dexscreener.com/ds-data/tokens/base/0x940181a94a35a4569e4529a3cdfb74e38fd98631.png',

  // Solana Ecosystem
  SOL: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/info/logo.png',
  WSOL: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/info/logo.png',
  BONK: 'https://dd.dexscreener.com/ds-data/tokens/solana/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263.png',
  WIF: 'https://dd.dexscreener.com/ds-data/tokens/solana/EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm.png',
  POPCAT: 'https://dd.dexscreener.com/ds-data/tokens/solana/7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr.png',
  BOME: 'https://dd.dexscreener.com/ds-data/tokens/solana/ukHH6c7mMyiWCf1b9pnWe25TSpkDDt3H5pQZgZ74J82.png',
  RAY: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/assets/4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R/logo.png',
  JUP: 'https://dd.dexscreener.com/ds-data/tokens/solana/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN.png',

  // Major Cryptocurrencies
  BTC: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/assets/0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c/logo.png',
  WBTC: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599/logo.png',
  ETH: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
  WETH: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2/logo.png',
  BNB: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png',
  WBNB: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/assets/0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c/logo.png',
  USDT: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png',
  USDC: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png',
  MATIC: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png',
  POL: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png',
  ARB: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png',
  OP: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png',
  AVAX: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/avalanchec/info/logo.png',
  DOGE: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/doge/info/logo.png',
  SHIB: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE/logo.png',
  PEPE: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x6982508145454Ce325dDbE47a25d4ec3d2311933/logo.png',
  FLOKI: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/assets/0xfb5b838b6cffd840f28e82330598e7653008577c/logo.png'
};

/**
 * Maps chain id / network name to TrustWallet / DexScreener directory names
 */
export function getChainSlug(networkId?: string): { trustwallet: string; dexscreener: string; badgeColor: string; name: string } {
  const nid = (networkId || '').toLowerCase();

  if (nid.includes('robin') || nid === 'robinhood-chain') {
    return { trustwallet: 'ethereum', dexscreener: 'robinhood', badgeColor: '#10b981', name: 'Robinhood' };
  }
  if (nid.includes('solana') || nid === 'sol') {
    return { trustwallet: 'solana', dexscreener: 'solana', badgeColor: '#9945FF', name: 'Solana' };
  }
  if (nid.includes('base')) {
    return { trustwallet: 'base', dexscreener: 'base', badgeColor: '#0052FF', name: 'Base' };
  }
  if (nid.includes('bsc') || nid.includes('binance')) {
    return { trustwallet: 'binance', dexscreener: 'bsc', badgeColor: '#F3BA2F', name: 'BSC' };
  }
  if (nid.includes('arb') || nid.includes('arbitrum')) {
    return { trustwallet: 'arbitrum', dexscreener: 'arbitrum', badgeColor: '#28A0F0', name: 'Arbitrum' };
  }
  if (nid.includes('polygon') || nid.includes('matic')) {
    return { trustwallet: 'polygon', dexscreener: 'polygon', badgeColor: '#8247E5', name: 'Polygon' };
  }
  return { trustwallet: 'ethereum', dexscreener: 'ethereum', badgeColor: '#627EEA', name: 'Ethereum' };
}

/**
 * Generate an ordered list of high-res logo candidate URLs for a token
 */
export function getSmartLogoCandidateUrls(options: {
  symbol?: string;
  address?: string;
  networkId?: string;
  initialLogoUrl?: string;
}): string[] {
  const { symbol, address, networkId, initialLogoUrl } = options;
  const cleanSym = (symbol || '').toUpperCase().trim();
  const candidates: string[] = [];

  // Check in-memory valid cache first
  const cacheKey = `${cleanSym}-${address || ''}-${networkId || ''}`;
  if (cachedValidLogoUrls.has(cacheKey)) {
    candidates.push(cachedValidLogoUrls.get(cacheKey)!);
  }

  // 1. Initial logo URL if provided and not marked failed
  if (initialLogoUrl && initialLogoUrl.trim() !== '' && !failedLogoUrls.has(initialLogoUrl)) {
    candidates.push(initialLogoUrl.trim());
  }

  // 2. Curated ecosystem logos
  if (cleanSym && CURATED_TOKEN_LOGOS[cleanSym]) {
    const curated = CURATED_TOKEN_LOGOS[cleanSym];
    if (!failedLogoUrls.has(curated) && !candidates.includes(curated)) {
      candidates.push(curated);
    }
  }

  // 3. DexScreener CDN (by contract address & chain slug)
  const chainInfo = getChainSlug(networkId);
  if (address && address.length > 5 && address !== '0x0000000000000000000000000000000000000000') {
    const dsUrl = `https://dd.dexscreener.com/ds-data/tokens/${chainInfo.dexscreener}/${address.toLowerCase()}.png`;
    if (!failedLogoUrls.has(dsUrl) && !candidates.includes(dsUrl)) {
      candidates.push(dsUrl);
    }

    // 4. TrustWallet Assets CDN (checksum address)
    const twUrl = `https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/${chainInfo.trustwallet}/assets/${address}/logo.png`;
    if (!failedLogoUrls.has(twUrl) && !candidates.includes(twUrl)) {
      candidates.push(twUrl);
    }
  }

  // 5. CryptoIcons CDN (atomiclabs repository)
  if (cleanSym && cleanSym.length >= 2) {
    const cryptoIconUrl = `https://cdn.jsdelivr.net/gh/atomiclabs/cryptocurrency-icons@1a63539be1e3742f1f8551f318d07e5fa6b70bf9/128/color/${cleanSym.toLowerCase()}.png`;
    if (!failedLogoUrls.has(cryptoIconUrl) && !candidates.includes(cryptoIconUrl)) {
      candidates.push(cryptoIconUrl);
    }
  }

  return candidates;
}

/**
 * Report a broken image URL so all future requests avoid it
 */
export function markLogoUrlAsFailed(url: string) {
  if (url) failedLogoUrls.add(url);
}

/**
 * Register a successfully loaded logo URL to fast-path future components
 */
export function markLogoUrlAsValid(key: string, url: string) {
  if (key && url) cachedValidLogoUrls.set(key, url);
}

/**
 * Generates an aesthetic, vibrant, deterministic gradient for a token symbol
 */
export function getDeterministicGradient(symbol: string = 'TOKEN'): string {
  let hash = 0;
  const s = symbol.toUpperCase();
  for (let i = 0; i < s.length; i++) {
    hash = s.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue1 = Math.abs(hash % 360);
  const hue2 = (hue1 + 50) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 85%, 45%), hsl(${hue2}, 95%, 32%))`;
}
