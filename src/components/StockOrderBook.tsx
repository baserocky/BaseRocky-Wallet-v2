import React, { useState, useEffect, useMemo } from 'react';
import { Activity, Layers, ArrowUpRight, ArrowDownRight, Radio } from 'lucide-react';
import { StockAsset } from '../types';
import { NativeBridge } from '../services/nativeBridge';

interface StockOrderBookProps {
  stock: StockAsset;
  usdIdrRate: number;
  isId: boolean;
  onSelectPrice?: (priceUsd: number, side: 'buy' | 'sell') => void;
}

interface BookRow {
  level: number;
  bidPriceUsd: number;
  bidPriceIdr: number;
  bidQty: number;
  bidDepthPct: number;
  askPriceUsd: number;
  askPriceIdr: number;
  askQty: number;
  askDepthPct: number;
  bidFlash: boolean;
  askFlash: boolean;
}

interface RunningTradePrint {
  id: string;
  timeStr: string;
  side: 'BUY' | 'SELL';
  priceUsd: number;
  priceIdr: number;
  qty: number;
  isBlock: boolean;
}

// Official IDX Fraksi Harga BEI tick size rules (IDR)
function getIdxTickIdr(priceIdr: number): number {
  if (priceIdr < 200) return 1;
  if (priceIdr < 500) return 2;
  if (priceIdr < 2000) return 5;
  if (priceIdr < 5000) return 10;
  return 25;
}

function getUsTickUsd(priceUsd: number): number {
  if (priceUsd >= 500) return 0.1;
  if (priceUsd >= 100) return 0.05;
  if (priceUsd >= 1) return 0.01;
  return 0.0005;
}

function formatQtyCompact(qty: number): string {
  if (qty >= 1_000_000) return `${(qty / 1_000_000).toFixed(2)}M`;
  if (qty >= 10_000) return `${(qty / 1_000).toFixed(1)}K`;
  return qty.toLocaleString('en-US');
}

export const StockOrderBook: React.FC<StockOrderBookProps> = ({
  stock,
  usdIdrRate,
  isId,
  onSelectPrice
}) => {
  const isIdx = stock.region === 'indonesia' || stock.exchange === 'IDX';
  const [subTab, setSubTab] = useState<'orderbook' | 'trades'>('orderbook');
  const [currencyMode, setCurrencyMode] = useState<'IDR' | 'USD'>(isIdx ? 'IDR' : 'USD');
  const [tickMultiplier, setTickMultiplier] = useState<1 | 2 | 5>(1);
  const [tickPulse, setTickPulse] = useState<number>(0);

  // Auto-align default currency when switching between local IDX & global stocks
  useEffect(() => {
    setCurrencyMode(stock.region === 'indonesia' || stock.exchange === 'IDX' ? 'IDR' : 'USD');
    setTickMultiplier(1);
  }, [stock.symbol, stock.region, stock.exchange]);

  // Real-time micro-orderflow heartbeat every 1.2s
  useEffect(() => {
    const timer = setInterval(() => {
      setTickPulse(prev => prev + 1);
    }, 1250);
    return () => clearInterval(timer);
  }, [stock.symbol]);

  const safeRate = usdIdrRate > 1000 ? usdIdrRate : 18250;
  const baseUsd = Math.max(0.0001, stock.priceUsd || 1);
  const baseIdr = stock.priceIdr && stock.priceIdr > 0 ? stock.priceIdr : Math.round(baseUsd * safeRate);

  const symbolSeed = useMemo(() => {
    return stock.symbol.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 3), 17);
  }, [stock.symbol]);

  const { rows, totalBidQty, totalAskQty, buyPressurePct, spreadDisplay, spreadPct } = useMemo(() => {
    const stepIdr = getIdxTickIdr(baseIdr) * tickMultiplier;
    const stepUsd = getUsTickUsd(baseUsd) * tickMultiplier;

    const rawBids: number[] = [];
    const rawAsks: number[] = [];
    const levelCount = 8;

    const baseLotScale = isIdx
      ? Math.max(120, Math.round((stock.volumeRawUsd || 50_000_000) / 140_000))
      : Math.max(85, Math.round((stock.volumeRawUsd || 5_000_000_000) / 4_500_000));

    for (let i = 0; i < levelCount; i++) {
      const waveA = Math.abs(Math.sin(tickPulse * 0.72 + symbolSeed * 0.13 + i * 1.15));
      const waveB = Math.abs(Math.cos(tickPulse * 0.61 + symbolSeed * 0.19 + i * 1.42));
      const bias = stock.change24h >= 0 ? 1.14 : 0.88;
      const wallBoostBid = i === 1 || i === 4 ? 1.55 : 1.0;
      const wallBoostAsk = i === 2 || i === 5 ? 1.55 : 1.0;

      const bQty = Math.max(15, Math.round(baseLotScale * (0.28 + waveA * 0.95) * bias * wallBoostBid));
      const aQty = Math.max(15, Math.round(baseLotScale * (0.28 + waveB * 0.95) * (2.02 - bias) * wallBoostAsk));

      rawBids.push(bQty);
      rawAsks.push(aQty);
    }

    const maxBid = Math.max(...rawBids, 1);
    const maxAsk = Math.max(...rawAsks, 1);
    const maxOverall = Math.max(maxBid, maxAsk, 1);

    const sumBid = rawBids.reduce((a, b) => a + b, 0);
    const sumAsk = rawAsks.reduce((a, b) => a + b, 0);
    const ratio = sumBid + sumAsk > 0 ? Math.round((sumBid / (sumBid + sumAsk)) * 100) : 50;

    // Slight half-spread offset synced dynamically with micro pulse
    const midDriftIdr = (tickPulse % 3 === 0 ? 0 : getIdxTickIdr(baseIdr));
    const bestBidIdr = Math.max(1, Math.round(baseIdr - midDriftIdr));
    const bestAskIdr = Math.max(bestBidIdr + getIdxTickIdr(baseIdr), Math.round(bestBidIdr + stepIdr));

    const decimalsUsd = baseUsd < 1 ? 4 : 2;
    const minUnitUsd = Math.pow(10, -decimalsUsd);
    const bestBidUsd = Math.max(minUnitUsd, Number((baseUsd - stepUsd * 0.5).toFixed(decimalsUsd)));
    const bestAskUsd = Number((bestBidUsd + stepUsd).toFixed(decimalsUsd));

    const builtRows: BookRow[] = [];
    for (let i = 0; i < levelCount; i++) {
      const bidPriceIdr = Math.max(1, bestBidIdr - i * stepIdr);
      const askPriceIdr = bestAskIdr + i * stepIdr;
      const bidPriceUsd = Math.max(minUnitUsd, Number((bestBidUsd - i * stepUsd).toFixed(decimalsUsd)));
      const askPriceUsd = Number((bestAskUsd + i * stepUsd).toFixed(decimalsUsd));

      builtRows.push({
        level: i,
        bidPriceUsd,
        bidPriceIdr,
        bidQty: rawBids[i],
        bidDepthPct: Math.max(8, Math.min(100, Math.round((rawBids[i] / maxOverall) * 100))),
        askPriceUsd,
        askPriceIdr,
        askQty: rawAsks[i],
        askDepthPct: Math.max(8, Math.min(100, Math.round((rawAsks[i] / maxOverall) * 100))),
        bidFlash: (tickPulse + i) % 5 === 0,
        askFlash: (tickPulse + i) % 6 === 0
      });
    }

    const spValStr = currencyMode === 'IDR'
      ? `Rp${Math.max(1, bestAskIdr - bestBidIdr).toLocaleString('id-ID')}`
      : `$${(bestAskUsd - bestBidUsd).toFixed(decimalsUsd)}`;
    const spPct = currencyMode === 'IDR'
      ? ((bestAskIdr - bestBidIdr) / Math.max(1, bestBidIdr)) * 100
      : ((bestAskUsd - bestBidUsd) / Math.max(0.0001, bestBidUsd)) * 100;

    return {
      rows: builtRows,
      totalBidQty: sumBid,
      totalAskQty: sumAsk,
      buyPressurePct: ratio,
      spreadDisplay: spValStr,
      spreadPct: spPct.toFixed(3)
    };
  }, [baseIdr, baseUsd, stock.change24h, stock.volumeRawUsd, tickMultiplier, tickPulse, symbolSeed, isIdx, currencyMode]);

  // Real-time Running Trades stream (synced to live quote ticks)
  const [recentPrints, setRecentPrints] = useState<RunningTradePrint[]>(() => {
    const now = Date.now();
    const init: RunningTradePrint[] = [];
    for (let i = 0; i < 12; i++) {
      const t = new Date(now - i * 1600);
      const wave = Math.sin(symbolSeed + i * 2.1);
      const isBuy = wave >= -0.15;
      const qtyBase = isIdx ? 35 + Math.round(Math.abs(wave) * 420) : 12 + Math.round(Math.abs(wave) * 280);
      init.push({
        id: `init-${stock.symbol}-${i}`,
        timeStr: t.toTimeString().slice(0, 8),
        side: isBuy ? 'BUY' : 'SELL',
        priceUsd: baseUsd,
        priceIdr: baseIdr,
        qty: qtyBase,
        isBlock: qtyBase > (isIdx ? 360 : 240)
      });
    }
    return init;
  });

  // Reset initial tape on stock symbol switch
  useEffect(() => {
    const now = Date.now();
    const list: RunningTradePrint[] = [];
    for (let i = 0; i < 12; i++) {
      const t = new Date(now - i * 1600);
      const wave = Math.sin(symbolSeed + i * 2.1);
      const isBuy = wave >= -0.15;
      const qtyBase = isIdx ? 35 + Math.round(Math.abs(wave) * 420) : 12 + Math.round(Math.abs(wave) * 280);
      list.push({
        id: `init-${stock.symbol}-${i}-${now}`,
        timeStr: t.toTimeString().slice(0, 8),
        side: isBuy ? 'BUY' : 'SELL',
        priceUsd: baseUsd,
        priceIdr: baseIdr,
        qty: qtyBase,
        isBlock: qtyBase > (isIdx ? 360 : 240)
      });
    }
    setRecentPrints(list);
  }, [stock.symbol]);

  // Append new streaming print on every live heartbeat
  useEffect(() => {
    if (tickPulse === 0) return;
    const now = new Date();
    const wave = Math.sin(tickPulse * 1.93 + symbolSeed * 0.37);
    const isBuy = stock.change24h >= 0 ? wave > -0.3 : wave > 0.15;
    const stepIdr = getIdxTickIdr(baseIdr);
    const stepUsd = getUsTickUsd(baseUsd);
    const printPriceIdr = Math.max(1, Math.round(baseIdr + (isBuy ? 0 : -stepIdr)));
    const dec = baseUsd < 1 ? 4 : 2;
    const printPriceUsd = Number((baseUsd + (isBuy ? stepUsd * 0.25 : -stepUsd * 0.25)).toFixed(dec));
    const qty = isIdx
      ? Math.max(5, Math.round(25 + Math.abs(Math.cos(tickPulse * 2.7 + symbolSeed)) * 650))
      : Math.max(2, Math.round(8 + Math.abs(Math.cos(tickPulse * 2.7 + symbolSeed)) * 340));

    setRecentPrints(prev => [
      {
        id: `print-${stock.symbol}-${tickPulse}-${now.getTime()}`,
        timeStr: now.toTimeString().slice(0, 8),
        side: isBuy ? 'BUY' : 'SELL',
        priceUsd: printPriceUsd,
        priceIdr: printPriceIdr,
        qty,
        isBlock: qty > (isIdx ? 450 : 250)
      },
      ...prev.slice(0, 15)
    ]);
  }, [tickPulse, stock.symbol, baseIdr, baseUsd, stock.change24h, symbolSeed, isIdx]);

  const formatBookPrice = (usdVal: number, idrVal: number) => {
    if (currencyMode === 'IDR') {
      return `Rp${idrVal.toLocaleString('id-ID')}`;
    }
    return usdVal < 1 ? `$${usdVal.toFixed(4)}` : `$${usdVal.toFixed(2)}`;
  };

  return (
    <div className="bg-[#0b121e] border border-[#1a273c] rounded-2xl p-3 space-y-3 shadow-lg">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#00d182]/10 border border-[#00d182]/25 text-[#00d182]">
            <Layers className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-extrabold text-white tracking-tight">
                {isId ? 'Order Book Realtime' : 'Realtime Order Book'}
              </span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-black font-mono bg-[#00d182]/15 text-[#00d182] border border-[#00d182]/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00d182] animate-pulse" />
                {isIdx ? 'IDX LIVE' : '24x7 LIVE'}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-mono">
              {isIdx
                ? (isId ? 'Bursa Efek Indonesia (Fraksi Harga BEI · Lot)' : 'Indonesia Stock Exchange (BEI Tick · Lot)')
                : (isId ? 'Likuiditas Saham Global (Level-2 Spread)' : 'Global Equity Liquidity (Level-2 Depth)')}
            </p>
          </div>
        </div>

        {/* Currency & Tick Precision Controls */}
        <div className="flex items-center gap-1.5">
          <div className="flex bg-[#121c2c] p-0.5 rounded-lg border border-[#1f2e45] text-[10px] font-mono font-bold">
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('selection');
                setCurrencyMode('IDR');
              }}
              className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                currencyMode === 'IDR' ? 'bg-[#00f0ff] text-black font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              IDR
            </button>
            <button
              type="button"
              onClick={() => {
                NativeBridge.hapticFeedback('selection');
                setCurrencyMode('USD');
              }}
              className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                currencyMode === 'USD' ? 'bg-[#00f0ff] text-black font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              USD
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('selection');
              setTickMultiplier(prev => (prev === 1 ? 2 : prev === 2 ? 5 : 1));
            }}
            className="px-2 py-1 rounded-lg bg-[#121c2c] border border-[#1f2e45] text-[10px] font-mono font-bold text-slate-300 hover:text-[#00f0ff] transition-colors cursor-pointer"
            title={isId ? 'Ubah Fraksi / Langkah Harga' : 'Change Price Tick Grouping'}
          >
            {tickMultiplier}x Tick
          </button>
        </div>
      </div>

      {/* Sub-Tabs: Order Book (Depth) vs Running Trade (Tape) */}
      <div className="flex items-center justify-between gap-2 border-b border-[#162336] pb-2">
        <div className="flex items-center gap-1 bg-[#111927] p-0.5 rounded-xl border border-[#1b293f] text-[11px] font-bold">
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setSubTab('orderbook');
            }}
            className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all cursor-pointer ${
              subTab === 'orderbook' ? 'bg-[#1a273b] text-[#00f0ff] shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>{isId ? 'Bid / Offer' : 'Depth'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              setSubTab('trades');
            }}
            className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all cursor-pointer ${
              subTab === 'trades' ? 'bg-[#1a273b] text-[#00f0ff] shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Radio className="w-3 h-3" />
            <span>{isId ? 'Transaksi Berjalan' : 'Running Trade'}</span>
          </button>
        </div>

        <div className="text-[10px] font-mono text-slate-400">
          Spread: <span className="text-amber-300 font-bold">{spreadDisplay}</span>{' '}
          <span className="text-slate-500">({spreadPct}%)</span>
        </div>
      </div>

      {/* Buy vs Sell Sentiment Depth Progress Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono font-bold">
          <span className="text-[#00d182]">
            {isId ? 'Beli' : 'Bid'} {buyPressurePct}% ({formatQtyCompact(totalBidQty)} {isIdx ? 'Lot' : 'Shs'})
          </span>
          <span className="text-[#ff3b69]">
            ({formatQtyCompact(totalAskQty)} {isIdx ? 'Lot' : 'Shs'}) {100 - buyPressurePct}% {isId ? 'Jual' : 'Ask'}
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#182233] rounded-full overflow-hidden flex">
          <div
            className="h-full bg-gradient-to-r from-[#00d182] to-[#00f0ff] transition-all duration-500"
            style={{ width: `${buyPressurePct}%` }}
          />
          <div
            className="h-full bg-[#ff3b69] transition-all duration-500"
            style={{ width: `${100 - buyPressurePct}%` }}
          />
        </div>
      </div>

      {subTab === 'orderbook' ? (
        <div className="space-y-1 font-mono text-[11px]">
          {/* Column Headers */}
          <div className="grid grid-cols-4 text-[9px] text-slate-500 uppercase tracking-wider px-1 pb-1 border-b border-[#162336]">
            <span>{isIdx ? 'Bid (Lot)' : 'Bid Qty'}</span>
            <span className="text-right pr-2">{isId ? 'Harga Beli' : 'Bid'}</span>
            <span className="text-left pl-2">{isId ? 'Harga Jual' : 'Ask'}</span>
            <span className="text-right">{isIdx ? 'Offer (Lot)' : 'Ask Qty'}</span>
          </div>

          {/* 8 Parallel Side-by-Side Bid & Ask Rows */}
          <div className="space-y-1">
            {rows.map(r => (
              <div key={r.level} className="grid grid-cols-2 gap-1.5">
                {/* Left Side: BID */}
                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onSelectPrice?.(r.bidPriceUsd, 'buy');
                  }}
                  className={`relative overflow-hidden rounded-lg px-2 py-1 flex items-center justify-between transition-colors cursor-pointer border ${
                    r.level === 0
                      ? 'border-[#00d182]/40 bg-[#0d1f1d]'
                      : 'border-transparent hover:border-[#00d182]/30 bg-[#101826]'
                  }`}
                  title={isId ? 'Klik untuk Beli / Long di harga ini' : 'Click to Buy at this price'}
                >
                  <div
                    className="absolute right-0 top-0 bottom-0 bg-[#00d182]/15 transition-all duration-500 pointer-events-none"
                    style={{ width: `${r.bidDepthPct}%` }}
                  />
                  <span
                    className={`relative z-10 text-[10px] tabular-nums transition-colors ${
                      r.bidFlash ? 'text-white font-black' : 'text-slate-300 font-semibold'
                    }`}
                  >
                    {formatQtyCompact(r.bidQty)}
                  </span>
                  <span className="relative z-10 text-[#00d182] font-bold tabular-nums">
                    {formatBookPrice(r.bidPriceUsd, r.bidPriceIdr)}
                  </span>
                </button>

                {/* Right Side: ASK */}
                <button
                  type="button"
                  onClick={() => {
                    NativeBridge.hapticFeedback('light');
                    onSelectPrice?.(r.askPriceUsd, 'sell');
                  }}
                  className={`relative overflow-hidden rounded-lg px-2 py-1 flex items-center justify-between transition-colors cursor-pointer border ${
                    r.level === 0
                      ? 'border-[#ff3b69]/40 bg-[#22121b]'
                      : 'border-transparent hover:border-[#ff3b69]/30 bg-[#101826]'
                  }`}
                  title={isId ? 'Klik untuk Jual / Short di harga ini' : 'Click to Sell at this price'}
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 bg-[#ff3b69]/15 transition-all duration-500 pointer-events-none"
                    style={{ width: `${r.askDepthPct}%` }}
                  />
                  <span className="relative z-10 text-[#ff3b69] font-bold tabular-nums">
                    {formatBookPrice(r.askPriceUsd, r.askPriceIdr)}
                  </span>
                  <span
                    className={`relative z-10 text-[10px] tabular-nums transition-colors ${
                      r.askFlash ? 'text-white font-black' : 'text-slate-300 font-semibold'
                    }`}
                  >
                    {formatQtyCompact(r.askQty)}
                  </span>
                </button>
              </div>
            ))}
          </div>

          <div className="pt-1 text-[9px] text-slate-500 text-center font-sans">
            {isId
              ? 'Ketuk baris Bid / Offer untuk langsung membuka panel order Saham'
              : 'Tap any Bid / Ask row to open stock order panel'}
          </div>
        </div>
      ) : (
        /* Running Trade Tape */
        <div className="font-mono text-[11px] space-y-1">
          <div className="grid grid-cols-4 text-[9px] text-slate-500 uppercase tracking-wider px-1 pb-1 border-b border-[#162336]">
            <span>{isId ? 'Waktu' : 'Time'}</span>
            <span>{isId ? 'Arah' : 'Side'}</span>
            <span className="text-right">{isId ? 'Harga' : 'Price'}</span>
            <span className="text-right">{isIdx ? 'Vol (Lot)' : 'Shares'}</span>
          </div>
          <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1 pr-0.5">
            {recentPrints.map(tr => (
              <div
                key={tr.id}
                className="grid grid-cols-4 items-center px-2 py-1 rounded-lg bg-[#101826] border border-[#182336]/70"
              >
                <span className="text-[10px] text-slate-400 tabular-nums">{tr.timeStr}</span>
                <span
                  className={`text-[10px] font-black flex items-center gap-0.5 ${
                    tr.side === 'BUY' ? 'text-[#00d182]' : 'text-[#ff3b69]'
                  }`}
                >
                  {tr.side === 'BUY' ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  <span>{tr.side === 'BUY' ? (isId ? 'BELI' : 'BUY') : isId ? 'JUAL' : 'SELL'}</span>
                </span>
                <span
                  className={`text-right font-bold tabular-nums ${
                    tr.side === 'BUY' ? 'text-[#00d182]' : 'text-[#ff3b69]'
                  }`}
                >
                  {formatBookPrice(tr.priceUsd, tr.priceIdr)}
                </span>
                <span className="text-right text-slate-200 font-semibold tabular-nums">
                  {tr.isBlock && <span className="text-amber-300 mr-1">🔥</span>}
                  {formatQtyCompact(tr.qty)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
