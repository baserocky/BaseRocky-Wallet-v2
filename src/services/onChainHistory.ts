import { SUPPORTED_NETWORKS, getAllNetworks, normalizeNetworkId } from './networks';
import { fetchSolanaSignaturesForAddress } from './solana';
import { deriveSolanaAddress, isValidSolanaAddress, deriveTronAddress, isValidTronAddress } from './crypto';
import { TransactionRecord, NetworkId } from '../types';

export interface OnChainTxInfo {
  hash: string;
  from: string;
  to: string;
  value: string;
  symbol: string;
  timestamp: number;
  explorerUrl: string;
  status: 'confirmed' | 'pending' | 'failed';
  networkId: NetworkId;
  type: 'send' | 'receive' | 'contract';
  blockNumber?: number;
}

function resolveNetworkInfo(networkId: NetworkId = 'ethereum') {
  const norm = normalizeNetworkId(networkId);
  const allNets = getAllNetworks();
  return {
    norm,
    net: allNets[norm] || SUPPORTED_NETWORKS[norm] || SUPPORTED_NETWORKS['ethereum']
  };
}

/**
 * Returns the official block explorer link for an address across all networks (EVM + Solana + Custom).
 */
export function getExplorerAccountUrl(address: string, networkId: NetworkId = 'ethereum'): string {
  const { norm, net } = resolveNetworkInfo(networkId);
  if (norm === 'solana' || (!address.startsWith('0x') && isValidSolanaAddress(address))) {
    const solAddr = address.startsWith('0x') ? deriveSolanaAddress(address) : address;
    return `https://solscan.io/account/${solAddr}`;
  }
  if (norm === 'tron' || isValidTronAddress(address)) {
    const tronAddr = isValidTronAddress(address) ? address : deriveTronAddress(address);
    return `https://tronscan.org/#/address/${tronAddr}`;
  }

  const base = (net?.blockExplorerUrl || 'https://etherscan.io').replace(/\/$/, '');
  return `${base}/address/${address}`;
}

/**
 * Returns the official block explorer link for a transaction hash across all networks.
 */
export function getExplorerTxUrl(txHash: string, networkId: NetworkId = 'ethereum'): string {
  const { norm, net } = resolveNetworkInfo(networkId);
  if (norm === 'solana' || (txHash && !txHash.startsWith('0x') && txHash.length > 40 && norm !== 'tron')) {
    return `https://solscan.io/tx/${txHash}`;
  }
  if (norm === 'tron') {
    const clean = String(txHash || '').trim().replace(/^0x/i, '');
    return `https://tronscan.org/#/transaction/${clean}`;
  }

  const base = (net?.blockExplorerUrl || 'https://etherscan.io').replace(/\/$/, '');
  return `${base}/tx/${txHash}`;
}

const EXPLORER_API_ENDPOINTS: Record<string, string[]> = {
  ethereum: [
    'https://eth.blockscout.com/api',
    'https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api'
  ],
  'base-mainnet': [
    'https://base.blockscout.com/api',
    'https://api.routescan.io/v2/network/mainnet/evm/8453/etherscan/api'
  ],
  'base-sepolia': [
    'https://base-sepolia.blockscout.com/api',
    'https://api.routescan.io/v2/network/testnet/evm/84532/etherscan/api'
  ],
  bsc: [
    'https://api.routescan.io/v2/network/mainnet/evm/56/etherscan/api'
  ],
  arbitrum: [
    'https://arbitrum.blockscout.com/api',
    'https://api.routescan.io/v2/network/mainnet/evm/42161/etherscan/api'
  ],
  polygon: [
    'https://polygon.blockscout.com/api',
    'https://api.routescan.io/v2/network/mainnet/evm/137/etherscan/api'
  ],
  optimism: [
    'https://optimism.blockscout.com/api',
    'https://api.routescan.io/v2/network/mainnet/evm/10/etherscan/api'
  ],
  avalanche: [
    'https://api.routescan.io/v2/network/mainnet/evm/43114/etherscan/api'
  ],
  morph: [
    'https://explorer-api.morphl2.io/api'
  ],
  'robinhood-chain': [
    'https://robinhoodchain.blockscout.com/api'
  ],
  linea: [
    'https://api.routescan.io/v2/network/mainnet/evm/59144/etherscan/api'
  ],
  scroll: [
    'https://api.routescan.io/v2/network/mainnet/evm/534352/etherscan/api'
  ],
  fantom: [
    'https://api.routescan.io/v2/network/mainnet/evm/250/etherscan/api'
  ]
};

async function safeFetchExplorerJson(url: string, timeoutMs: number = 4000): Promise<any | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const raw = (await res.text()).trim();
    if (!raw || raw.startsWith('<')) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchSingleChainOnChainHistory(
  address: string,
  networkId: NetworkId
): Promise<TransactionRecord[]> {
  const { norm, net } = resolveNetworkInfo(networkId);
  if (!address) return [];

  // 1. Solana Mainnet history
  if (norm === 'solana') {
    const solAddr = address.startsWith('0x') ? deriveSolanaAddress(address) : address;
    const sigs = await fetchSolanaSignaturesForAddress(solAddr, 12);
    if (!sigs || sigs.length === 0) return [];

    return sigs.map((s, idx) => ({
      id: `sol_onchain_${s.signature.slice(0, 12)}_${idx}`,
      hash: s.signature,
      from: solAddr,
      to: 'Solana Network',
      amount: '0.00',
      symbol: 'SOL',
      type: 'send' as const,
      status: s.err ? ('failed' as const) : ('confirmed' as const),
      timestamp: s.blockTime ? s.blockTime * 1000 : Date.now() - idx * 60000,
      networkId: 'solana',
      gasFee: '<0.000005 SOL',
      explorerUrl: `https://solscan.io/tx/${s.signature}`,
      isOnChain: true,
      settlementType: 'onchain',
      settlementNote: `Solana Slot #${s.slot} Verified On-Chain`
    }));
  }

  // Only valid EVM addresses beyond this point
  if (!address.startsWith('0x') || address.length < 40) return [];

  // 2. Build candidate explorer API bases (preset + custom network fallback)
  const customApiCandidate =
    !EXPLORER_API_ENDPOINTS[norm] && net?.blockExplorerUrl
      ? [`${net.blockExplorerUrl.replace(/\/$/, '')}/api`]
      : [];
  const apiCandidates = EXPLORER_API_ENDPOINTS[norm] || customApiCandidate;
  if (!apiCandidates.length) return [];

  const resultsMap = new Map<string, TransactionRecord>();
  const explorerBase = (net?.blockExplorerUrl || 'https://etherscan.io').replace(/\/$/, '');

  for (const apiBase of apiCandidates) {
    // Query native txlist and ERC-20 tokentx in parallel on this explorer endpoint
    const nativeUrl = `${apiBase}?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=12&sort=desc`;
    const tokenUrl = `${apiBase}?module=account&action=tokentx&address=${address}&startblock=0&endblock=99999999&page=1&offset=12&sort=desc`;

    const [nativeJson, tokenJson] = await Promise.all([
      safeFetchExplorerJson(nativeUrl, 3800),
      safeFetchExplorerJson(tokenUrl, 3800)
    ]);

    if (nativeJson?.status === '1' && Array.isArray(nativeJson.result)) {
      nativeJson.result.forEach((txItem: any) => {
        if (!txItem?.hash) return;
        const isSender = (txItem.from || '').toLowerCase() === address.toLowerCase();
        const rawVal = parseFloat(txItem.value || '0') / 1e18;
        const etherVal = rawVal > 0 ? (rawVal < 0.0001 ? rawVal.toFixed(6) : rawVal.toFixed(4)) : '0.00';
        const hasCalldata = Boolean(txItem.input && txItem.input !== '0x' && txItem.input.length > 10);
        const txType: 'send' | 'receive' | 'swap' | 'contract' = hasCalldata && rawVal === 0
          ? 'contract'
          : isSender
          ? 'send'
          : 'receive';

        resultsMap.set(`${norm}_${txItem.hash.toLowerCase()}`, {
          id: `evm_onchain_${norm}_${txItem.hash.slice(0, 12)}`,
          hash: txItem.hash,
          from: txItem.from,
          to: txItem.to || 'Contract Interaction',
          amount: etherVal,
          symbol: net?.currencySymbol || 'ETH',
          type: txType,
          status: txItem.isError === '1' ? ('failed' as const) : ('confirmed' as const),
          timestamp: parseInt(txItem.timeStamp || '0', 10) * 1000 || Date.now(),
          networkId: norm,
          gasFee: txItem.gasUsed
            ? `${(parseFloat(txItem.gasUsed) * (parseFloat(txItem.gasPrice || '0') / 1e18)).toFixed(6)} ${net?.currencySymbol || 'ETH'}`
            : undefined,
          explorerUrl: `${explorerBase}/tx/${txItem.hash}`,
          isOnChain: true,
          settlementType: 'onchain',
          settlementNote: `${net?.name || norm} • Block #${txItem.blockNumber}`
        });
      });
    }

    if (tokenJson?.status === '1' && Array.isArray(tokenJson.result)) {
      tokenJson.result.forEach((tokItem: any) => {
        if (!tokItem?.hash) return;
        const decimals = parseInt(tokItem.tokenDecimal || '18', 10) || 18;
        const rawAmt = parseFloat(tokItem.value || '0') / Math.pow(10, decimals);
        const amtStr = rawAmt >= 1 ? rawAmt.toFixed(2) : rawAmt.toFixed(6).replace(/\.?0+$/, '');
        const isSender = (tokItem.from || '').toLowerCase() === address.toLowerCase();
        const key = `${norm}_${tokItem.hash.toLowerCase()}`;
        const existing = resultsMap.get(key);

        resultsMap.set(key, {
          id: existing?.id || `erc20_onchain_${norm}_${tokItem.hash.slice(0, 12)}`,
          hash: tokItem.hash,
          from: tokItem.from,
          to: tokItem.to,
          amount: amtStr || '0',
          symbol: tokItem.tokenSymbol || 'TOKEN',
          contractAddress: tokItem.contractAddress,
          type: isSender ? ('send' as const) : ('receive' as const),
          status: 'confirmed',
          timestamp: parseInt(tokItem.timeStamp || '0', 10) * 1000 || Date.now(),
          networkId: norm,
          gasFee: existing?.gasFee,
          explorerUrl: `${explorerBase}/tx/${tokItem.hash}`,
          isOnChain: true,
          settlementType: 'onchain',
          settlementNote: `${net?.name || norm} ERC-20 • ${tokItem.tokenName || tokItem.tokenSymbol || 'Token'}`
        });
      });
    }

    if (resultsMap.size > 0) break;
  }

  return Array.from(resultsMap.values()).sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Fetches real on-chain transaction history across ALL supported networks (or a single specific network).
 */
export async function fetchLiveOnChainHistory(
  address: string,
  networkId: NetworkId = 'ethereum'
): Promise<TransactionRecord[]> {
  try {
    const cleanAddr = (address || '').trim();
    if (!cleanAddr || cleanAddr === '0x0000000000000000000000000000000000000000') return [];

    // Multi-chain parallel aggregation when active network is 'all'
    if (networkId === 'all') {
      const allNets = getAllNetworks();
      const targetChainIds = Object.keys(allNets).filter(id => id !== 'all' && id !== 'base-sepolia');
      const queries = targetChainIds.map(id => {
        const queryAddr = id === 'solana'
          ? (cleanAddr.startsWith('0x') ? deriveSolanaAddress(cleanAddr) : cleanAddr)
          : cleanAddr;
        return fetchSingleChainOnChainHistory(queryAddr, id);
      });

      const settled = await Promise.allSettled(queries);
      const merged = new Map<string, TransactionRecord>();
      settled.forEach(res => {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          res.value.forEach(tx => {
            const key = `${tx.networkId}_${(tx.hash || tx.id).toLowerCase()}`;
            if (!merged.has(key)) merged.set(key, tx);
          });
        }
      });

      return Array.from(merged.values()).sort((a, b) => b.timestamp - a.timestamp).slice(0, 60);
    }

    return await fetchSingleChainOnChainHistory(cleanAddr, networkId);
  } catch {
    return [];
  }
}
