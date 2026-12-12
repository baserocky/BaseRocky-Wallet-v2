import {
  findDexPair,
  getPinnedDexPair,
  fetchRealDexTrades,
  RealDexTrade
} from './dexTradesService';

export interface MarketOrderBookLevel {
  price: number;
  amount: number;
  usdValue: number;
  isWhale?: boolean;
  realTradeCount?: number;
}

export interface MarketLiveTrade {
  id: string;
  side: 'BUY' | 'SELL';
  priceUsd: number;
  tokenAmount: number;
  amountUsd: number;
  wallet: string;
  timestamp: number;
  txHash?: string;
  isOnChain: boolean;
  isWhale: boolean;
  explorerUrl?: string;
  source?: 'binance' | 'geckoterminal' | 'futures';
}

export interface MarketOrderBookTradesSnapshot {
  success: boolean;
  mode: 'cex_orderbook' | 'onchain_amm' | 'market_pool';
  sourceLabel: string;
  chainId?: string;
  dexId?: string;
  pairAddress?: string;
  dexScreenerUrl?: string;
  priceUsd: number;
  liquidityUsd: number;
  top20BuyPct: number;
  top20SellPct: number;
  takerBuyPct: number;
  takerSellPct: number;
  txns5m?: { buys: number; sells: number };
  bids: MarketOrderBookLevel[];
  asks: MarketOrderBookLevel[];
  trades: MarketLiveTrade[];
  updatedAt: number;
}

const KNOWN_BINANCE_MAJORS = new Set([
  'BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'LTC', 'AVAX', 'SUI', 'LINK', 'DOT',
  'SHIB', 'PEPE', 'ARB', 'OP', 'TON', 'NEAR', 'BONK', 'WIF', 'FLOKI', 'MATIC', 'POL',
  'TRX', 'ZEC', 'UNI', 'HYPE', 'XMR', 'AAVE', 'MKR', 'INJ', 'APT', 'TIA', 'SEI', 'FET', 'RENDER',
  'WLD', 'JUP', 'PYTH', 'ENA', 'PENDLE', 'ONDO', 'TAO', 'STX', 'IMX', 'GRT', 'LDO', 'CRV',
  'SNX', 'COMP', 'SUSHI', 'CAKE', 'GMX', 'DYDX', 'STRK', 'ZK', 'EIGEN', 'FTM', 'XLM', 'ALGO',
  'FIL', 'HBAR', 'BCH', 'ICP', 'ETC', 'KAS', 'MEME', 'ANT', 'USDC'
]);

export async function fetchMarketOrderBookAndTrades(params: {
  symbol: string;
  pairAddress?: string;
  networkId?: string;
  contractAddress?: string;
  globalSource?: string;
  globalSymbol?: string;
  priceUsd?: number;
  isAdminControlled?: boolean;
}): Promise<MarketOrderBookTradesSnapshot | null> {
  const sym = String(params.symbol || '').toUpperCase().replace('/USDT', '').trim();
  if (!sym) return null;

  // 1. Try server-side zero-CORS endpoint first
  try {
    const qs = new URLSearchParams({
      symbol: sym,
      ...(params.pairAddress ? { pairAddress: params.pairAddress } : {}),
      ...(params.networkId ? { networkId: params.networkId } : {}),
      ...(params.contractAddress ? { contractAddress: params.contractAddress } : {}),
      ...(params.globalSource ? { globalSource: params.globalSource } : {}),
      ...(params.globalSymbol ? { globalSymbol: params.globalSymbol } : {}),
      ...(params.priceUsd && params.priceUsd > 0 ? { priceUsd: String(params.priceUsd) } : {})
    });
    const res = await fetch(`/api/markets/orderbook-trades?${qs.toString()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4800)
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.success && Array.isArray(data.bids) && Array.isArray(data.asks)) {
        return data as MarketOrderBookTradesSnapshot;
      }
    }
  } catch {}

  // 2. Direct Client / Capacitor Fallback (Zero dependency on Node backend)
  try {
    const gSrc = String(params.globalSource || 'auto').toLowerCase();
    const isBinanceDirect =
      !params.isAdminControlled &&
      gSrc !== 'dexscreener' &&
      gSrc !== 'yahoo' &&
      (gSrc === 'binance' || (!params.contractAddress && KNOWN_BINANCE_MAJORS.has(sym)));

    if (isBinanceDirect) {
      const rawTicker = (params.globalSymbol || sym).toUpperCase().replace('/USDT', '').replace(/[^A-Z0-9]/g, '');
      const ticker = rawTicker.endsWith('USDT') ? rawTicker : `${rawTicker}USDT`;
      const [dRes, tRes] = await Promise.all([
        fetch(`https://data-api.binance.vision/api/v3/depth?symbol=${encodeURIComponent(ticker)}&limit=20`, { signal: AbortSignal.timeout(3500) }).catch(() => null),
        fetch(`https://data-api.binance.vision/api/v3/trades?symbol=${encodeURIComponent(ticker)}&limit=35`, { signal: AbortSignal.timeout(3500) }).catch(() => null)
      ]);
      if (dRes && dRes.ok) {
        const dJson = await dRes.json();
        const tJson = tRes && tRes.ok ? await tRes.json().catch(() => []) : [];
        const bids: MarketOrderBookLevel[] = (dJson?.bids || []).slice(0, 20).map((b: any) => {
          const price = parseFloat(b[0]);
          const amount = parseFloat(b[1]);
          const usdValue = price * amount;
          return { price, amount, usdValue, isWhale: usdValue >= 1000 };
        }).filter((x: MarketOrderBookLevel) => x.price > 0 && x.amount > 0);
        const asks: MarketOrderBookLevel[] = (dJson?.asks || []).slice(0, 20).map((a: any) => {
          const price = parseFloat(a[0]);
          const amount = parseFloat(a[1]);
          const usdValue = price * amount;
          return { price, amount, usdValue, isWhale: usdValue >= 1000 };
        }).filter((x: MarketOrderBookLevel) => x.price > 0 && x.amount > 0);

        if (bids.length > 0 && asks.length > 0) {
          const trades: MarketLiveTrade[] = (Array.isArray(tJson) ? tJson : []).slice(-35).reverse().map((tr: any) => {
            const priceUsd = parseFloat(tr.price);
            const tokenAmount = parseFloat(tr.qty);
            const amountUsd = Number(tr.quoteQty) > 0 ? parseFloat(tr.quoteQty) : priceUsd * tokenAmount;
            return {
              id: `bn_${tr.id || tr.time}`,
              side: tr.isBuyerMaker ? 'SELL' : 'BUY',
              priceUsd,
              tokenAmount,
              amountUsd: Math.round(amountUsd * 100) / 100,
              wallet: 'Binance Spot',
              timestamp: Number(tr.time) || Date.now(),
              isOnChain: false,
              isWhale: amountUsd >= 1000,
              source: 'binance'
            };
          });
          const bidSum = bids.reduce((s, r) => s + r.usdValue, 0);
          const askSum = asks.reduce((s, r) => s + r.usdValue, 0);
          const top20BuyPct = bidSum + askSum > 0 ? Number(((bidSum / (bidSum + askSum)) * 100).toFixed(2)) : 50;
          const buyUsd = trades.filter(t => t.side === 'BUY').reduce((s, t) => s + t.amountUsd, 0);
          const sellUsd = trades.filter(t => t.side === 'SELL').reduce((s, t) => s + t.amountUsd, 0);
          const takerBuyPct = buyUsd + sellUsd > 0 ? Number(((buyUsd / (buyUsd + sellUsd)) * 100).toFixed(2)) : top20BuyPct;
          return {
            success: true,
            mode: 'cex_orderbook',
            sourceLabel: 'Binance Spot Live',
            chainId: 'cex',
            dexId: 'binance',
            pairAddress: ticker,
            priceUsd: (bids[0].price + asks[0].price) / 2,
            liquidityUsd: Math.round(bidSum + askSum),
            top20BuyPct,
            top20SellPct: Number((100 - top20BuyPct).toFixed(2)),
            takerBuyPct,
            takerSellPct: Number((100 - takerBuyPct).toFixed(2)),
            bids,
            asks,
            trades,
            updatedAt: Date.now()
          };
        }
      }
    }

    // Direct On-Chain DexScreener + GeckoTerminal fallback across ALL networks
    if (!params.isAdminControlled && gSrc !== 'yahoo') {
      const dexPair =
        params.pairAddress && params.networkId
          ? await getPinnedDexPair(params.networkId, params.pairAddress)
          : await findDexPair({
              contractAddress: params.contractAddress,
              symbol: sym,
              networkId: params.networkId
            });

      if (dexPair) {
        const realTrades: RealDexTrade[] = await fetchRealDexTrades(dexPair.chainId, dexPair.pairAddress);
        const mappedTrades: MarketLiveTrade[] = realTrades.map(t => ({
          id: t.id,
          side: t.type,
          priceUsd: t.priceUsd,
          tokenAmount: t.tokenAmount,
          amountUsd: t.amountUsd,
          wallet: t.wallet,
          timestamp: t.timestamp,
          txHash: t.txHash,
          isOnChain: true,
          isWhale: t.amountUsd >= 100,
          explorerUrl: t.explorerUrl,
          source: 'geckoterminal'
        }));

        const safeSpot = dexPair.priceUsd > 0 ? dexPair.priceUsd : (params.priceUsd || 1);
        const singleSideReserve = Math.max(1000, dexPair.liquidityUsd || 25000) / 2;
        const tradeBuyUsd = mappedTrades.filter(t => t.side === 'BUY').reduce((s, t) => s + t.amountUsd, 0);
        const tradeSellUsd = mappedTrades.filter(t => t.side === 'SELL').reduce((s, t) => s + t.amountUsd, 0);
        const takerBuyPct =
          tradeBuyUsd + tradeSellUsd > 0
            ? Number(((tradeBuyUsd / (tradeBuyUsd + tradeSellUsd)) * 100).toFixed(2))
            : 50;

        const steps = [0.0008, 0.0018, 0.0032, 0.005, 0.0075, 0.0105, 0.014, 0.0185, 0.024, 0.031, 0.04, 0.052, 0.068, 0.088, 0.115, 0.15];
        const bids: MarketOrderBookLevel[] = [];
        const asks: MarketOrderBookLevel[] = [];
        const buyW = Math.max(0.65, Math.min(1.45, takerBuyPct / 50));
        const sellW = Math.max(0.65, Math.min(1.45, (100 - takerBuyPct) / 50));

        steps.forEach((pct, i) => {
          const prev = i === 0 ? 0 : steps[i - 1];
          const w = pct - prev;
          const bidPrice = Math.max(safeSpot * 0.0001, safeSpot * (1 - pct));
          const askPrice = safeSpot * (1 + pct);
          const nearBuys = mappedTrades.filter(t => t.side === 'BUY' && Math.abs(t.priceUsd - bidPrice) / Math.max(safeSpot, 1e-12) <= w * 1.4);
          const nearSells = mappedTrades.filter(t => t.side === 'SELL' && Math.abs(t.priceUsd - askPrice) / Math.max(safeSpot, 1e-12) <= w * 1.4);
          const bidUsd = Math.max(1, singleSideReserve * w * 0.45 * buyW + nearBuys.reduce((s, t) => s + t.amountUsd, 0));
          const askUsd = Math.max(1, singleSideReserve * w * 0.45 * sellW + nearSells.reduce((s, t) => s + t.amountUsd, 0));
          bids.push({
            price: bidPrice,
            amount: bidUsd / Math.max(bidPrice, 1e-12),
            usdValue: Number(bidUsd.toFixed(2)),
            isWhale: bidUsd >= 500 || nearBuys.some(t => t.isWhale),
            realTradeCount: nearBuys.length
          });
          asks.push({
            price: askPrice,
            amount: askUsd / Math.max(askPrice, 1e-12),
            usdValue: Number(askUsd.toFixed(2)),
            isWhale: askUsd >= 500 || nearSells.some(t => t.isWhale),
            realTradeCount: nearSells.length
          });
        });

        const bidSum = bids.reduce((s, r) => s + r.usdValue, 0);
        const askSum = asks.reduce((s, r) => s + r.usdValue, 0);
        const top20BuyPct = bidSum + askSum > 0 ? Number(((bidSum / (bidSum + askSum)) * 100).toFixed(2)) : takerBuyPct;
        const chainPretty = dexPair.chainId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

        return {
          success: true,
          mode: 'onchain_amm',
          sourceLabel: `On-Chain ${chainPretty} • ${dexPair.dexId.toUpperCase()}`,
          chainId: dexPair.chainId,
          dexId: dexPair.dexId,
          pairAddress: dexPair.pairAddress,
          dexScreenerUrl: dexPair.url,
          priceUsd: safeSpot,
          liquidityUsd: Math.round(dexPair.liquidityUsd),
          top20BuyPct,
          top20SellPct: Number((100 - top20BuyPct).toFixed(2)),
          takerBuyPct,
          takerSellPct: Number((100 - takerBuyPct).toFixed(2)),
          bids,
          asks,
          trades: mappedTrades,
          updatedAt: Date.now()
        };
      }
    }
  } catch {}

  return null;
}
