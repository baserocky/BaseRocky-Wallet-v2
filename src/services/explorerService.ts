import { ethers } from 'ethers';
import { SUPPORTED_NETWORKS, isServerRpcProxyAvailable } from './networks';
import { getConfiguredBackendUrl } from './adminAuthService';
import { BuyOrderRecord, FuturesPosition, TransactionRecord, WithdrawalOrderRecord } from '../types';

export type ExplorerNetworkTab =
  | 'internal'
  | 'base-mainnet'
  | 'ethereum'
  | 'bsc'
  | 'arbitrum'
  | 'polygon'
  | 'optimism';

export interface ExplorerNetworkMeta {
  id: ExplorerNetworkTab;
  label: string;
  shortLabel: string;
  symbol: string;
  explorerUrl?: string;
  accent: string;
  chainId?: number;
}

export const EXPLORER_NETWORK_TABS: ExplorerNetworkMeta[] = [
  {
    id: 'internal',
    label: 'BaseRocky Ledger',
    shortLabel: 'Internal',
    symbol: 'IDR',
    accent: '#00f0ff'
  },
  {
    id: 'base-mainnet',
    label: 'Base Mainnet',
    shortLabel: 'Base',
    symbol: 'ETH',
    explorerUrl: 'https://basescan.org',
    accent: '#3b82f6',
    chainId: 8453
  },
  {
    id: 'ethereum',
    label: 'Ethereum Mainnet',
    shortLabel: 'ETH',
    symbol: 'ETH',
    explorerUrl: 'https://etherscan.io',
    accent: '#818cf8',
    chainId: 1
  },
  {
    id: 'bsc',
    label: 'BNB Smart Chain',
    shortLabel: 'BSC',
    symbol: 'BNB',
    explorerUrl: 'https://bscscan.com',
    accent: '#f59e0b',
    chainId: 56
  },
  {
    id: 'arbitrum',
    label: 'Arbitrum One',
    shortLabel: 'ARB',
    symbol: 'ETH',
    explorerUrl: 'https://arbiscan.io',
    accent: '#38bdf8',
    chainId: 42161
  },
  {
    id: 'polygon',
    label: 'Polygon PoS',
    shortLabel: 'POL',
    symbol: 'POL',
    explorerUrl: 'https://polygonscan.com',
    accent: '#a855f7',
    chainId: 137
  },
  {
    id: 'optimism',
    label: 'OP Mainnet',
    shortLabel: 'OP',
    symbol: 'ETH',
    explorerUrl: 'https://optimistic.etherscan.io',
    accent: '#f43f5e',
    chainId: 10
  }
];

export interface ExplorerTxItem {
  id: string;
  orderId?: string;
  txHash: string;
  type: 'deposit' | 'withdraw' | 'futures' | 'onchain' | 'swap' | 'send' | 'receive';
  source: 'internal' | 'local' | 'onchain';
  status: string;
  symbol: string;
  amount: string;
  fiatAmount?: number;
  fiatCurrency?: string;
  amountUsd: number;
  networkId: string;
  from: string;
  to: string;
  summary: string;
  timestamp: number;
  createdAt?: number;
  blockNumber?: number;
  side?: string;
  leverage?: number;
  pair?: string;
  entryPrice?: number;
  realizedPnlUsd?: number;
  explorerUrl?: string;
  isOnChain?: boolean;
}

export interface ExplorerBlockItem {
  blockNumber: number;
  hash: string;
  parentHash: string;
  validator: string;
  txCount: number;
  totalVolumeUsd: number;
  timestamp: number;
  status: string;
  gasUsed: string;
  txHashes: string[];
}

export interface ExplorerStats {
  blockHeight: number;
  totalTxs: number;
  liveFeedCount: number;
  totalDeposits: number;
  totalWithdrawals: number;
  totalFuturesTrades: number;
  totalVolumeUsd: number;
  trackedWalletsCount: number;
  offChainLedgerAccounts: number;
  avgBlockTimeSec: number;
  ledgerFeeUsd: number;
}

export interface ExplorerOverviewData {
  explorerName: string;
  chainName: string;
  generatedAt: number;
  stats: ExplorerStats;
  blocks: ExplorerBlockItem[];
  transactions: ExplorerTxItem[];
  isFallback?: boolean;
}

export interface ExplorerAddressSummary {
  address: string;
  maskedAddress: string;
  txCount: number;
  depositCount: number;
  withdrawCount: number;
  futuresCount: number;
  offChainIdrBalance: number;
  lastLedgerUpdate?: number;
}

export interface ExplorerSearchResponse {
  query: string;
  matches: ExplorerTxItem[];
  blocks: ExplorerBlockItem[];
  addressSummary: ExplorerAddressSummary | null;
}

export interface OnChainNetworkStats {
  networkId: ExplorerNetworkTab;
  chainId: number;
  blockNumber: number;
  gasPriceGwei: string;
  latestBlockHash: string;
  latestBlockTimestamp: number;
  latestTxCount: number;
  rpcEndpointLabel: string;
  updatedAt: number;
}

export interface OnChainLookupResult {
  kind: 'tx' | 'address' | 'block';
  networkId: ExplorerNetworkTab;
  query: string;
  explorerUrl: string;
  tx?: {
    hash: string;
    status: 'success' | 'failed' | 'pending';
    blockNumber?: number;
    from: string;
    to: string;
    valueNative: string;
    symbol: string;
    gasUsed?: string;
    gasPriceGwei?: string;
    nonce?: number;
    timestamp?: number;
  };
  address?: {
    address: string;
    balanceNative: string;
    symbol: string;
    nonce: number;
    isContract: boolean;
  };
  block?: {
    number: number;
    hash: string;
    parentHash: string;
    timestamp: number;
    txCount: number;
    miner: string;
    gasUsed: string;
    gasLimit: string;
    sampleTxHashes: string[];
  };
}

export function getExplorerApiBaseUrl(): string | null {
  const configured = getConfiguredBackendUrl();
  if (configured) return configured.replace(/\/+$/, '');
  if (isServerRpcProxyAvailable()) return '';
  return null;
}

export function shortExplorerHash(value?: string, head = 8, tail = 6): string {
  const str = String(value || '').trim();
  if (!str) return '-';
  if (str.length <= head + tail + 3) return str;
  return `${str.slice(0, head)}...${str.slice(-tail)}`;
}

export function getSafeExternalExplorerUrl(
  networkId: string,
  kind: 'tx' | 'address' | 'block',
  value: string
): string | null {
  const cleanVal = String(value || '').trim();
  if (!cleanVal) return null;
  const meta = EXPLORER_NETWORK_TABS.find((t) => t.id === networkId);
  const netBase = meta?.explorerUrl || SUPPORTED_NETWORKS[networkId]?.blockExplorerUrl;
  if (!netBase || !/^https:\/\//i.test(netBase)) return null;
  const safeBase = netBase.replace(/\/+$/, '');
  if (kind === 'tx') return `${safeBase}/tx/${encodeURIComponent(cleanVal)}`;
  if (kind === 'address') return `${safeBase}/address/${encodeURIComponent(cleanVal)}`;
  return `${safeBase}/block/${encodeURIComponent(cleanVal)}`;
}

export function formatTimeAgoId(timestamp: number, isId: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Number(timestamp || Date.now())) / 1000));
  if (diffSec < 60) return isId ? `${diffSec} dtk lalu` : `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isId ? `${diffMin} mnt lalu` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isId ? `${diffHr} jam lalu` : `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return isId ? `${diffDay} hr lalu` : `${diffDay}d ago`;
}

function pseudoHashFromSeed(seed: string): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part = (n: number) => ((n >>> 0).toString(16)).padStart(8, '0');
  const base = part(h1) + part(h2) + part(h1 ^ 0xa5a5a5a5) + part(h2 ^ 0x5a5a5a5a);
  return '0x' + base + base.split('').reverse().join('');
}

async function fetchWithTimeout(url: string, timeoutMs = 6000, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  }
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

export async function fetchInternalExplorerOverview(signal?: AbortSignal): Promise<ExplorerOverviewData | null> {
  const baseUrl = getExplorerApiBaseUrl();
  if (baseUrl === null) return null;
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/explorer/overview`, 6500, signal);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    return {
      explorerName: data.explorerName || 'RockyScan',
      chainName: data.chainName || 'BaseRocky Internal Ledger',
      generatedAt: Number(data.generatedAt || Date.now()),
      stats: data.stats,
      blocks: Array.isArray(data.blocks) ? data.blocks : [],
      transactions: Array.isArray(data.transactions) ? data.transactions : []
    };
  } catch {
    return null;
  }
}

export async function searchInternalExplorer(
  query: string,
  signal?: AbortSignal
): Promise<ExplorerSearchResponse | null> {
  const clean = String(query || '').trim();
  if (!clean) return null;
  const baseUrl = getExplorerApiBaseUrl();
  if (baseUrl === null) return null;
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/explorer/search?q=${encodeURIComponent(clean)}`,
      6500,
      signal
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success) return null;
    return {
      query: data.query || clean,
      matches: Array.isArray(data.matches) ? data.matches : [],
      blocks: Array.isArray(data.blocks) ? data.blocks : [],
      addressSummary: data.addressSummary || null
    };
  } catch {
    return null;
  }
}

export function buildLocalExplorerItems(params: {
  buyOrders?: BuyOrderRecord[];
  withdrawalOrders?: WithdrawalOrderRecord[];
  futuresPositions?: FuturesPosition[];
  transactions?: TransactionRecord[];
  activeAddress?: string;
}): ExplorerTxItem[] {
  const items: ExplorerTxItem[] = [];
  const maskedSelf = params.activeAddress
    ? shortExplorerHash(params.activeAddress, 6, 4)
    : 'My Wallet';

  (Array.isArray(params.transactions) ? params.transactions : []).slice(0, 30).forEach((tx) => {
    const txHash =
      tx.hash && tx.hash.startsWith('0x') && tx.hash.length >= 20
        ? tx.hash
        : pseudoHashFromSeed(`local-tx:${tx.id || ''}:${tx.timestamp}`);
    const netId = tx.networkId || 'base-mainnet';
    const rawType = String(tx.type || 'send').toLowerCase();
    const mappedType: ExplorerTxItem['type'] =
      rawType.includes('swap')
        ? 'swap'
        : rawType.includes('receive') || rawType.includes('deposit')
        ? 'receive'
        : rawType.includes('withdraw')
        ? 'withdraw'
        : tx.isOnChain
        ? 'onchain'
        : 'send';
    items.push({
      id: `local_${tx.id || txHash.slice(0, 10)}`,
      orderId: tx.orderId,
      txHash,
      type: mappedType,
      source: tx.isOnChain ? 'onchain' : 'local',
      status: String(tx.status || 'confirmed').toLowerCase(),
      symbol: String(tx.symbol || 'ETH').toUpperCase(),
      amount: String(tx.amount || '0'),
      amountUsd: 0,
      networkId: netId,
      from: tx.from ? shortExplorerHash(tx.from, 6, 4) : maskedSelf,
      to: tx.to ? shortExplorerHash(tx.to, 6, 4) : 'Contract',
      summary: tx.settlementNote || `${mappedType.toUpperCase()} ${tx.amount || ''} ${tx.symbol || ''}`.trim(),
      timestamp: Number(tx.timestamp || Date.now()),
      isOnChain: Boolean(tx.isOnChain),
      explorerUrl: tx.explorerUrl || (tx.isOnChain ? getSafeExternalExplorerUrl(netId, 'tx', txHash) || undefined : undefined)
    });
  });

  (Array.isArray(params.futuresPositions) ? params.futuresPositions : []).slice(0, 20).forEach((pos) => {
    const pHash =
      pos.txHash && pos.txHash.startsWith('0x') && pos.txHash.length >= 20
        ? pos.txHash
        : pseudoHashFromSeed(`local-fut:${pos.id}:${pos.openedAt}`);
    const side = String(pos.side || 'LONG').toUpperCase();
    const pair = String(pos.symbol || 'PERP').toUpperCase();
    items.push({
      id: `local_fut_${pos.id}`,
      orderId: pos.id.slice(0, 14).toUpperCase(),
      txHash: pHash,
      type: 'futures',
      source: 'local',
      status: String(pos.status || 'open').toLowerCase(),
      symbol: pair.split('/')[0] || 'PERP',
      amount: String(pos.marginUsd ?? 0),
      amountUsd: Number(pos.notionalSizeUsd || Number(pos.marginUsd || 0) * Number(pos.leverage || 1) || 0),
      networkId: 'baserocky-ledger',
      from: maskedSelf,
      to: 'BaseRocky Perps Engine',
      side,
      leverage: Number(pos.leverage || 1),
      pair,
      entryPrice: Number(pos.entryPrice || 0) || undefined,
      realizedPnlUsd: Number.isFinite(Number(pos.realizedPnlUsd)) ? Number(pos.realizedPnlUsd) : undefined,
      summary: `${side} ${pos.leverage || 1}x ${pair}`,
      timestamp: Number(pos.closedAt || pos.openedAt || Date.now())
    });
  });

  (Array.isArray(params.buyOrders) ? params.buyOrders : []).slice(0, 15).forEach((ord) => {
    const oHash =
      ord.txHash && ord.txHash.startsWith('0x') && ord.txHash.length >= 20
        ? ord.txHash
        : pseudoHashFromSeed(`local-dep:${ord.orderId || ord.id}:${ord.createdAt}`);
    items.push({
      id: `local_dep_${ord.id || ord.orderId}`,
      orderId: ord.orderId,
      txHash: oHash,
      type: 'deposit',
      source: 'local',
      status: String(ord.status || 'pending').toLowerCase(),
      symbol: String(ord.targetCrypto || 'IDR').toUpperCase(),
      amount: String(ord.cryptoAmount || ord.fiatAmount || '0'),
      fiatAmount: Number(ord.fiatAmount || 0) || undefined,
      fiatCurrency: ord.fiatCurrency || 'IDR',
      amountUsd: Number(ord.fiatAmount || 0) / (Number(ord.rateUsed || 16350) || 16350),
      networkId: ord.targetNetworkId || 'base-mainnet',
      from: 'QRIS / Bank',
      to: maskedSelf,
      summary: `Deposit ${String(ord.paymentMethod || 'qris').toUpperCase()} → ${ord.targetCrypto || 'IDR'}`,
      timestamp: Number(ord.completedAt || ord.createdAt || Date.now())
    });
  });

  (Array.isArray(params.withdrawalOrders) ? params.withdrawalOrders : []).slice(0, 15).forEach((wd) => {
    const wHash =
      wd.txHash && wd.txHash.startsWith('0x') && wd.txHash.length >= 20
        ? wd.txHash
        : pseudoHashFromSeed(`local-wd:${wd.orderId || wd.id}:${wd.createdAt}`);
    items.push({
      id: `local_wd_${wd.id || wd.orderId}`,
      orderId: wd.orderId,
      txHash: wHash,
      type: 'withdraw',
      source: 'local',
      status: String(wd.status || 'pending').toLowerCase(),
      symbol: String(wd.tokenSymbol || 'USDT').toUpperCase(),
      amount: String(wd.tokenAmount || '0'),
      fiatAmount: Number(wd.fiatAmount || 0) || undefined,
      fiatCurrency: wd.fiatCurrency || 'IDR',
      amountUsd: Number(wd.fiatAmount || 0) / (Number(wd.exchangeRate || 16350) || 16350),
      networkId: wd.networkId || 'base-mainnet',
      from: maskedSelf,
      to: 'Bank / E-Wallet',
      summary: `Withdraw ${wd.tokenSymbol || 'USDT'}`,
      timestamp: Number(wd.completedAt || wd.createdAt || Date.now())
    });
  });

  return items;
}

export function mergeExplorerItems(serverItems: ExplorerTxItem[], localItems: ExplorerTxItem[]): ExplorerTxItem[] {
  const map = new Map<string, ExplorerTxItem>();
  serverItems.forEach((item) => {
    const key = (item.txHash || item.orderId || item.id).toLowerCase();
    map.set(key, item);
  });
  localItems.forEach((item) => {
    const key = (item.txHash || item.orderId || item.id).toLowerCase();
    if (!map.has(key)) {
      map.set(key, item);
    }
  });
  return Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
}

async function runWithRpcProvider<T>(
  networkId: ExplorerNetworkTab,
  fn: (provider: ethers.JsonRpcProvider, rpcLabel: string) => Promise<T>
): Promise<T> {
  const cfg = SUPPORTED_NETWORKS[networkId];
  if (!cfg || !Array.isArray(cfg.rpcUrls) || cfg.rpcUrls.length === 0) {
    throw new Error(`Unsupported EVM network: ${networkId}`);
  }
  const network = new ethers.Network(cfg.name, cfg.chainId);
  let lastError: unknown;

  for (const rpcUrl of cfg.rpcUrls.slice(0, 3)) {
    let label = rpcUrl;
    try {
      label = new URL(rpcUrl).hostname;
    } catch {
      label = 'RPC Node';
    }
    const provider = new ethers.JsonRpcProvider(rpcUrl, network, {
      staticNetwork: network,
      batchMaxCount: 1
    });
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('RPC timeout')), 4500)
      );
      const result = await Promise.race([fn(provider, label), timeoutPromise]);
      return result;
    } catch (err) {
      lastError = err;
    } finally {
      try {
        provider.destroy();
      } catch {
        // ignore cleanup error
      }
    }
  }
  throw lastError || new Error('All RPC endpoints failed');
}

export async function fetchOnChainNetworkStats(
  networkId: ExplorerNetworkTab
): Promise<OnChainNetworkStats | null> {
  if (networkId === 'internal') return null;
  const cfg = SUPPORTED_NETWORKS[networkId];
  if (!cfg) return null;

  try {
    return await runWithRpcProvider(networkId, async (provider, rpcLabel) => {
      const [block, feeData] = await Promise.all([
        provider.getBlock('latest'),
        provider.getFeeData().catch(() => null)
      ]);
      const blockNumber = block?.number ?? (await provider.getBlockNumber());
      const gasWei = feeData?.gasPrice ?? feeData?.maxFeePerGas ?? null;
      const gasPriceGwei = gasWei
        ? Number(ethers.formatUnits(gasWei, 'gwei')).toFixed(
            Number(ethers.formatUnits(gasWei, 'gwei')) < 1 ? 4 : 2
          )
        : '--';
      return {
        networkId,
        chainId: cfg.chainId,
        blockNumber,
        gasPriceGwei,
        latestBlockHash: block?.hash || '',
        latestBlockTimestamp: block ? Number(block.timestamp) * 1000 : Date.now(),
        latestTxCount: block?.transactions?.length || 0,
        rpcEndpointLabel: rpcLabel,
        updatedAt: Date.now()
      };
    });
  } catch {
    return null;
  }
}

export async function lookupOnChainEntity(
  networkId: ExplorerNetworkTab,
  rawQuery: string
): Promise<OnChainLookupResult | null> {
  if (networkId === 'internal') return null;
  const cfg = SUPPORTED_NETWORKS[networkId];
  if (!cfg) return null;
  const query = String(rawQuery || '').trim();
  if (!query) return null;

  const isTxHash = /^0x[a-fA-F0-9]{64}$/.test(query);
  const isAddress = /^0x[a-fA-F0-9]{40}$/.test(query);
  const isBlockNum = /^\d{1,12}$/.test(query);

  if (!isTxHash && !isAddress && !isBlockNum) return null;

  try {
    return await runWithRpcProvider(networkId, async (provider) => {
      if (isTxHash) {
        const [tx, receipt] = await Promise.all([
          provider.getTransaction(query),
          provider.getTransactionReceipt(query).catch(() => null)
        ]);
        if (!tx && !receipt) return null;
        const block = tx?.blockNumber
          ? await provider.getBlock(tx.blockNumber).catch(() => null)
          : null;
        const gasPrice = tx?.gasPrice ?? receipt?.gasPrice ?? null;
        return {
          kind: 'tx',
          networkId,
          query,
          explorerUrl: getSafeExternalExplorerUrl(networkId, 'tx', query) || cfg.blockExplorerUrl,
          tx: {
            hash: query,
            status: receipt ? (receipt.status === 1 ? 'success' : 'failed') : 'pending',
            blockNumber: tx?.blockNumber ?? receipt?.blockNumber ?? undefined,
            from: tx?.from || receipt?.from || '-',
            to: tx?.to || receipt?.to || 'Contract Creation',
            valueNative: tx?.value != null ? ethers.formatEther(tx.value) : '0',
            symbol: cfg.currencySymbol,
            gasUsed: receipt?.gasUsed ? receipt.gasUsed.toString() : undefined,
            gasPriceGwei: gasPrice ? Number(ethers.formatUnits(gasPrice, 'gwei')).toFixed(3) : undefined,
            nonce: tx?.nonce,
            timestamp: block ? Number(block.timestamp) * 1000 : undefined
          }
        };
      }

      if (isAddress) {
        const checksumAddr = ethers.getAddress(query);
        const [balance, nonce, code] = await Promise.all([
          provider.getBalance(checksumAddr),
          provider.getTransactionCount(checksumAddr),
          provider.getCode(checksumAddr).catch(() => '0x')
        ]);
        return {
          kind: 'address',
          networkId,
          query: checksumAddr,
          explorerUrl: getSafeExternalExplorerUrl(networkId, 'address', checksumAddr) || cfg.blockExplorerUrl,
          address: {
            address: checksumAddr,
            balanceNative: Number(ethers.formatEther(balance)).toFixed(6),
            symbol: cfg.currencySymbol,
            nonce,
            isContract: Boolean(code && code !== '0x' && code.length > 2)
          }
        };
      }

      const blockNum = Number(query);
      const block = await provider.getBlock(blockNum);
      if (!block) return null;
      return {
        kind: 'block',
        networkId,
        query: String(block.number),
        explorerUrl: getSafeExternalExplorerUrl(networkId, 'block', String(block.number)) || cfg.blockExplorerUrl,
        block: {
          number: block.number,
          hash: block.hash || '',
          parentHash: block.parentHash || '',
          timestamp: Number(block.timestamp) * 1000,
          txCount: block.transactions.length,
          miner: block.miner || '-',
          gasUsed: block.gasUsed.toString(),
          gasLimit: block.gasLimit.toString(),
          sampleTxHashes: block.transactions.slice(0, 8)
        }
      };
    });
  } catch {
    return null;
  }
}
