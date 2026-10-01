import { SUPPORTED_NETWORKS } from './networks';
import { fetchSolanaSignaturesForAddress } from './solana';
import { deriveSolanaAddress } from './crypto';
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

/**
 * Returns the official block explorer link for an address.
 * Solscan for Solana uses /account/:address
 * EVM explorers use /address/:address
 */
export function getExplorerAccountUrl(address: string, networkId: NetworkId = 'ethereum'): string {
  if (networkId === 'solana') {
    const solAddr = address.startsWith('0x') ? deriveSolanaAddress(address) : address;
    return `https://solscan.io/account/${solAddr}`;
  }

  const net = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['ethereum'];
  const base = net.blockExplorerUrl || 'https://etherscan.io';
  return `${base}/address/${address}`;
}

/**
 * Returns the official block explorer link for a transaction hash.
 */
export function getExplorerTxUrl(txHash: string, networkId: NetworkId = 'ethereum'): string {
  if (networkId === 'solana') {
    return `https://solscan.io/tx/${txHash}`;
  }

  const net = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['ethereum'];
  const base = net.blockExplorerUrl || 'https://etherscan.io';
  return `${base}/tx/${txHash}`;
}

/**
 * Fetches real on-chain transaction history directly from public blockchain explorers/RPCs.
 */
export async function fetchLiveOnChainHistory(
  address: string,
  networkId: NetworkId = 'ethereum'
): Promise<TransactionRecord[]> {
  try {
    if (networkId === 'solana') {
      const solAddr = address.startsWith('0x') ? deriveSolanaAddress(address) : address;
      const sigs = await fetchSolanaSignaturesForAddress(solAddr, 10);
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

    // EVM Networks: fetch via Blockscout or public explorers
    let explorerApi = '';
    if (networkId === 'base-mainnet' || networkId === 'base-sepolia') {
      explorerApi = `https://base.blockscout.com/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=10&sort=desc`;
    } else if (networkId === 'arbitrum') {
      explorerApi = `https://arbitrum.blockscout.com/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=10&sort=desc`;
    } else if (networkId === 'polygon') {
      explorerApi = `https://polygon.blockscout.com/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=10&sort=desc`;
    } else if (networkId === 'optimism') {
      explorerApi = `https://optimism.blockscout.com/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=10&sort=desc`;
    } else {
      explorerApi = `https://eth.blockscout.com/api?module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=1&offset=10&sort=desc`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(explorerApi, { signal: controller.signal }).finally(() => clearTimeout(timeout));
    if (!res.ok) return [];

    const json = await res.json();
    if (json.status === '1' && Array.isArray(json.result)) {
      const net = SUPPORTED_NETWORKS[networkId] || SUPPORTED_NETWORKS['ethereum'];
      return json.result.map((txItem: any) => {
        const isSender = (txItem.from || '').toLowerCase() === address.toLowerCase();
        const etherVal = txItem.value ? (parseFloat(txItem.value) / 1e18).toFixed(4) : '0.00';
        return {
          id: `evm_onchain_${txItem.hash.slice(0, 10)}`,
          hash: txItem.hash,
          from: txItem.from,
          to: txItem.to,
          amount: etherVal,
          symbol: net.currencySymbol,
          type: isSender ? ('send' as const) : ('receive' as const),
          status: txItem.isError === '0' ? ('confirmed' as const) : ('failed' as const),
          timestamp: parseInt(txItem.timeStamp || '0', 10) * 1000 || Date.now(),
          networkId,
          gasFee: txItem.gasUsed ? `${(parseFloat(txItem.gasUsed) * (parseFloat(txItem.gasPrice || '0') / 1e18)).toFixed(6)} ${net.currencySymbol}` : undefined,
          explorerUrl: `${net.blockExplorerUrl}/tx/${txItem.hash}`,
          isOnChain: true,
          settlementType: 'onchain',
          settlementNote: `Block #${txItem.blockNumber} Verified On-Chain`
        };
      });
    }
  } catch (err) {
    // Network / timeout fallback
  }

  return [];
}
