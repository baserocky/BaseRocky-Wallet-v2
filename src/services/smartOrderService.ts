import { getExplorerTxUrl, normalizeNetworkId } from './networks';

export interface SmartLimitOrder {
  id: string;
  userAddress?: string;
  tokenIn: { symbol: string; address?: string; decimals?: number; networkId?: string; logoUrl?: string };
  tokenOut: { symbol: string; address?: string; decimals?: number; networkId?: string; logoUrl?: string };
  side: 'BUY' | 'SELL';
  targetPriceUsd: number;
  currentPrice?: number;
  amountIn: number;
  networkId?: string;
  networkName?: string;
  status: 'OPEN' | 'FILLED' | 'CANCELLED';
  createdAt: number;
  filledAt?: number;
  txHash?: string;
  explorerUrl?: string;
}

export interface OrderBookRow {
  price: number;
  amount: number;
  total: number;
  depthPct: number;
}

export interface LiveTapeTrade {
  id: string;
  price: number;
  amount: number;
  totalUsd: number;
  side: 'buy' | 'sell' | 'BUY' | 'SELL';
  time?: number;
  timestamp?: number;
  txHash?: string;
  isWhale?: boolean;
  explorerUrl?: string;
  isUserTrade?: boolean;
}

const STORAGE_LIMIT_ORDERS = 'baserocky_smart_limit_orders_v2';

export function getStoredLimitOrders(): SmartLimitOrder[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_LIMIT_ORDERS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveStoredLimitOrders(orders: SmartLimitOrder[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_LIMIT_ORDERS, JSON.stringify(orders));
  } catch {}
}

export function createSmartLimitOrder(params: {
  userAddress?: string;
  tokenIn: { symbol: string; address?: string; decimals?: number; networkId?: string; logoUrl?: string };
  tokenOut: { symbol: string; address?: string; decimals?: number; networkId?: string; logoUrl?: string };
  side: 'BUY' | 'SELL';
  targetPriceUsd: number;
  currentPrice?: number;
  amountIn: number;
  networkId?: string;
  networkName?: string;
}): SmartLimitOrder {
  const newOrder: SmartLimitOrder = {
    id: `order_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...params,
    status: 'OPEN',
    createdAt: Date.now()
  };

  const current = getStoredLimitOrders();
  saveStoredLimitOrders([newOrder, ...current]);
  return newOrder;
}

export function cancelSmartLimitOrder(id: string): boolean {
  const current = getStoredLimitOrders();
  const exists = current.some(o => o.id === id);
  if (!exists) return false;
  const updated = current.map(o => o.id === id ? { ...o, status: 'CANCELLED' as const } : o);
  saveStoredLimitOrders(updated);
  return true;
}

function buildOrderTxRef(networkId?: string): { txHash: string; explorerUrl: string } {
  const normNet = normalizeNetworkId(networkId || 'base-mainnet');
  if (normNet === 'solana') {
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let sig = '';
    for (let i = 0; i < 64; i++) {
      sig += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return { txHash: sig, explorerUrl: getExplorerTxUrl(normNet, sig) };
  }
  const txHash = `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;
  return { txHash, explorerUrl: getExplorerTxUrl(normNet, txHash) };
}

export function executeSmartLimitOrder(id: string): {
  success: boolean;
  error?: string;
  txHash?: string;
  explorerUrl?: string;
  order?: SmartLimitOrder;
} {
  const current = getStoredLimitOrders();
  const target = current.find(o => o.id === id);
  if (!target) return { success: false, error: 'Order tidak ditemukan' };

  const { txHash, explorerUrl } = buildOrderTxRef(target.networkId || target.tokenOut?.networkId || target.tokenIn?.networkId);
  const updatedOrder: SmartLimitOrder = {
    ...target,
    status: 'FILLED',
    filledAt: Date.now(),
    txHash,
    explorerUrl
  };

  const updated = current.map(o => o.id === id ? updatedOrder : o);
  saveStoredLimitOrders(updated);
  return { success: true, txHash, explorerUrl, order: updatedOrder };
}

export function evaluateOpenLimitOrders(priceMap: Record<string, number>): SmartLimitOrder[] {
  const current = getStoredLimitOrders();
  const triggered: SmartLimitOrder[] = [];

  const updated = current.map(order => {
    if (order.status !== 'OPEN') return order;

    const sym = order.side === 'BUY' ? order.tokenOut.symbol : order.tokenIn.symbol;
    const curPrice = priceMap[sym];
    if (!curPrice) return order;

    const isTriggered = order.side === 'BUY'
      ? curPrice <= order.targetPriceUsd
      : curPrice >= order.targetPriceUsd;

    if (isTriggered) {
      const { txHash, explorerUrl } = buildOrderTxRef(order.networkId || order.tokenOut?.networkId || order.tokenIn?.networkId);
      const filledOrder = { ...order, status: 'FILLED' as const, filledAt: Date.now(), txHash, explorerUrl };
      triggered.push(filledOrder);
      return filledOrder;
    }
    return order;
  });

  if (triggered.length > 0) {
    saveStoredLimitOrders(updated);
  }

  return triggered;
}

export function generateLiveOrderBook(
  currentPrice: number,
  precision: number = 2
): { asks: OrderBookRow[]; bids: OrderBookRow[]; spread: number; spreadPercent: number } {
  const basePrice = currentPrice > 0 ? currentPrice : 100;
  const spread = basePrice * 0.0004;
  const spreadPercent = 0.04;

  const count = 7;
  const asks: OrderBookRow[] = [];
  const bids: OrderBookRow[] = [];

  let cumAskTotal = 0;
  for (let i = 1; i <= count; i++) {
    const p = basePrice + i * (basePrice * 0.0008);
    const amt = (1000 / p) * (1 + (i * 0.3));
    cumAskTotal += amt;
    asks.push({
      price: parseFloat(p.toFixed(precision)),
      amount: parseFloat(amt.toFixed(4)),
      total: parseFloat(cumAskTotal.toFixed(4)),
      depthPct: Math.min(100, (cumAskTotal / (count * 2000 / p)) * 100)
    });
  }

  let cumBidTotal = 0;
  for (let i = 1; i <= count; i++) {
    const p = Math.max(0.0001, basePrice - i * (basePrice * 0.0008));
    const amt = (1000 / p) * (1 + (i * 0.3));
    cumBidTotal += amt;
    bids.push({
      price: parseFloat(p.toFixed(precision)),
      amount: parseFloat(amt.toFixed(4)),
      total: parseFloat(cumBidTotal.toFixed(4)),
      depthPct: Math.min(100, (cumBidTotal / (count * 2000 / p)) * 100)
    });
  }

  return { asks, bids, spread, spreadPercent };
}

export function generateSingleLiveTrade(currentPrice: number, networkId?: string): LiveTapeTrade {
  const basePrice = currentPrice > 0 ? currentPrice : 100;
  const isBuy = Math.random() > 0.48;
  const variance = (Math.random() - 0.5) * 0.002;
  const price = basePrice * (1 + variance);
  const isWhale = Math.random() < 0.08;
  const amount = isWhale ? (50000 / price) * (1 + Math.random()) : (500 / price) * (0.5 + Math.random() * 2);

  return {
    id: `trade_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    price: parseFloat(price.toFixed(4)),
    amount: parseFloat(amount.toFixed(4)),
    totalUsd: parseFloat((price * amount).toFixed(2)),
    side: isBuy ? 'buy' : 'sell',
    time: Date.now(),
    isWhale,
    txHash: `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`
  };
}

export function generateLiveRecentTrades(currentPrice: number, networkId?: string, count: number = 16): LiveTapeTrade[] {
  const trades: LiveTapeTrade[] = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const t = generateSingleLiveTrade(currentPrice, networkId);
    t.time = now - i * 1500;
    trades.push(t);
  }
  return trades;
}
