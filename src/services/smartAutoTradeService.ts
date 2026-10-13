import { NetworkId } from '../types';
import { DexListedMemecoin, executeSmartMemecoinTrade } from './smartDexListingService';

export interface AutoBuySmartRule {
  id: string;
  tokenSymbol: string;
  tokenName: string;
  tokenAddress: string;
  chainId: string;
  networkId: NetworkId;
  networkName: string;
  networkLogo?: string;
  logoUrl?: string;
  triggerType: 'instant_listing' | 'dip_target' | 'volume_breakout' | 'safety_score';
  targetDipPercent?: number; // e.g. -10 (buy on 10% dip)
  targetPriceUsd?: number;
  referencePriceUsd: number;
  minSafetyScore: number;
  paySymbol: string;
  payAmount: number;
  maxSlippage: number;
  antiMev: boolean;
  status: 'active' | 'triggered' | 'paused';
  createdAt: number;
  triggeredAt?: number;
  txHash?: string;
  explorerUrl?: string;
  boughtAmount?: number;
}

export interface AutoSellSmartRule {
  id: string;
  tokenSymbol: string;
  tokenName: string;
  tokenAddress: string;
  chainId: string;
  networkId: NetworkId;
  networkName: string;
  networkLogo?: string;
  logoUrl?: string;
  entryPriceUsd: number;
  highestPriceUsd: number;
  takeProfitPercent: number; // e.g. 100 (+100% or 2x)
  stopLossPercent: number; // e.g. 20 (-20%)
  trailingStop: boolean;
  trailingStopPercent: number; // e.g. 10% from peak
  panicLiquidityPullSell: boolean; // Panic exit if pool drained
  sellPortionPercent: number; // 25, 50, 75, or 100%
  targetReceiveSymbol: string;
  status: 'active' | 'triggered' | 'paused';
  createdAt: number;
  triggeredAt?: number;
  txHash?: string;
  explorerUrl?: string;
  soldAmount?: number;
  profitUsd?: number;
}

const STORAGE_AUTO_BUY_RULES = 'baserocky_smart_auto_buy_rules_v1';
const STORAGE_AUTO_SELL_RULES = 'baserocky_smart_auto_sell_rules_v1';

// -------------------------------------------------------------
// Auto Buy Rules Helpers
// -------------------------------------------------------------

export function getAutoBuySmartRules(): AutoBuySmartRule[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_AUTO_BUY_RULES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveAutoBuySmartRule(rule: AutoBuySmartRule): AutoBuySmartRule[] {
  const rules = getAutoBuySmartRules();
  const idx = rules.findIndex(r => r.id === rule.id);
  if (idx >= 0) {
    rules[idx] = rule;
  } else {
    rules.unshift(rule);
  }
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_BUY_RULES, JSON.stringify(rules));
    window.dispatchEvent(new CustomEvent('smart-auto-rules-updated', { detail: { type: 'buy', rules } }));
  }
  return rules;
}

export function deleteAutoBuySmartRule(id: string): AutoBuySmartRule[] {
  const rules = getAutoBuySmartRules().filter(r => r.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_BUY_RULES, JSON.stringify(rules));
    window.dispatchEvent(new CustomEvent('smart-auto-rules-updated', { detail: { type: 'buy', rules } }));
  }
  return rules;
}

export function toggleAutoBuySmartRule(id: string, active: boolean): AutoBuySmartRule[] {
  const rules = getAutoBuySmartRules().map(r => {
    if (r.id === id) {
      return { ...r, status: active ? 'active' : 'paused' } as AutoBuySmartRule;
    }
    return r;
  });
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_BUY_RULES, JSON.stringify(rules));
    window.dispatchEvent(new CustomEvent('smart-auto-rules-updated', { detail: { type: 'buy', rules } }));
  }
  return rules;
}

// -------------------------------------------------------------
// Auto Sell Rules Helpers
// -------------------------------------------------------------

export function getAutoSellSmartRules(): AutoSellSmartRule[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_AUTO_SELL_RULES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveAutoSellSmartRule(rule: AutoSellSmartRule): AutoSellSmartRule[] {
  const rules = getAutoSellSmartRules();
  const idx = rules.findIndex(r => r.id === rule.id);
  if (idx >= 0) {
    rules[idx] = rule;
  } else {
    rules.unshift(rule);
  }
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_SELL_RULES, JSON.stringify(rules));
    window.dispatchEvent(new CustomEvent('smart-auto-rules-updated', { detail: { type: 'sell', rules } }));
  }
  return rules;
}

export function deleteAutoSellSmartRule(id: string): AutoSellSmartRule[] {
  const rules = getAutoSellSmartRules().filter(r => r.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_SELL_RULES, JSON.stringify(rules));
    window.dispatchEvent(new CustomEvent('smart-auto-rules-updated', { detail: { type: 'sell', rules } }));
  }
  return rules;
}

export function toggleAutoSellSmartRule(id: string, active: boolean): AutoSellSmartRule[] {
  const rules = getAutoSellSmartRules().map(r => {
    if (r.id === id) {
      return { ...r, status: active ? 'active' : 'paused' } as AutoSellSmartRule;
    }
    return r;
  });
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_SELL_RULES, JSON.stringify(rules));
    window.dispatchEvent(new CustomEvent('smart-auto-rules-updated', { detail: { type: 'sell', rules } }));
  }
  return rules;
}

// -------------------------------------------------------------
// Core Engine: Evaluation Loop
// -------------------------------------------------------------

export async function evaluateSmartAutoRules(
  currentTokens: DexListedMemecoin[],
  userAddress?: string
): Promise<{ executedBuys: number; executedSells: number }> {
  let executedBuys = 0;
  let executedSells = 0;

  if (!currentTokens || currentTokens.length === 0) {
    return { executedBuys, executedSells };
  }

  const tokenMap = new Map<string, DexListedMemecoin>();
  for (const t of currentTokens) {
    tokenMap.set(t.address.toLowerCase(), t);
    tokenMap.set(t.symbol.toUpperCase(), t);
  }

  // 1. Evaluate Active Auto Buy Rules
  const buyRules = getAutoBuySmartRules();
  let buyUpdated = false;

  for (const rule of buyRules) {
    if (rule.status !== 'active') continue;

    const liveToken = tokenMap.get(rule.tokenAddress.toLowerCase()) || tokenMap.get(rule.tokenSymbol.toUpperCase());
    if (!liveToken) continue;

    let shouldTrigger = false;
    let triggerReason = '';

    const currentPrice = liveToken.priceUsd;
    const refPrice = rule.referencePriceUsd || currentPrice;
    const priceChangeFromRef = refPrice > 0 ? ((currentPrice - refPrice) / refPrice) * 100 : 0;

    if (rule.triggerType === 'instant_listing') {
      // Trigger instant listing buy immediately on first scan match
      shouldTrigger = true;
      triggerReason = `Listing sniper terpicu untuk $${rule.tokenSymbol} di ${liveToken.dexName}`;
    } else if (rule.triggerType === 'dip_target') {
      const targetDip = rule.targetDipPercent || 10;
      if (priceChangeFromRef <= -targetDip) {
        shouldTrigger = true;
        triggerReason = `Dip sniper terpicu: harga turun ${priceChangeFromRef.toFixed(1)}% (target -${targetDip}%)`;
      }
    } else if (rule.triggerType === 'volume_breakout') {
      if (liveToken.change5m >= 12 || liveToken.volume24hUsd >= 50000) {
        shouldTrigger = true;
        triggerReason = `Breakout terpicu: pump +${liveToken.change5m}% dalam 5m`;
      }
    } else if (rule.triggerType === 'safety_score') {
      if (liveToken.safetyScore >= rule.minSafetyScore) {
        shouldTrigger = true;
        triggerReason = `Safety check lulus: score ${liveToken.safetyScore}/100`;
      }
    }

    if (shouldTrigger) {
      try {
        const tradeRes = executeSmartMemecoinTrade({
          token: liveToken,
          action: 'BUY',
          paySymbol: rule.paySymbol,
          payAmount: rule.payAmount,
          slippagePercent: rule.maxSlippage,
          userAddress,
          isAuto: true
        });

        if (tradeRes.success) {
          rule.status = 'triggered';
          rule.triggeredAt = Date.now();
          rule.txHash = tradeRes.txHash;
          rule.explorerUrl = tradeRes.explorerUrl;
          rule.boughtAmount = tradeRes.tradedTokenAmount;
          buyUpdated = true;
          executedBuys++;

          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('smart-auto-buy-triggered', {
                detail: { rule, tradeRes, reason: triggerReason }
              })
            );
          }
        }
      } catch (err) {
        console.warn('Auto Buy execution error for rule:', rule.id, err);
      }
    }
  }

  if (buyUpdated && typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_BUY_RULES, JSON.stringify(buyRules));
  }

  // 2. Evaluate Active Auto Sell Rules
  const sellRules = getAutoSellSmartRules();
  let sellUpdated = false;

  for (const rule of sellRules) {
    if (rule.status !== 'active') continue;

    const liveToken = tokenMap.get(rule.tokenAddress.toLowerCase()) || tokenMap.get(rule.tokenSymbol.toUpperCase());
    if (!liveToken) continue;

    const currentPrice = liveToken.priceUsd;
    const entryPrice = rule.entryPriceUsd || currentPrice;
    rule.highestPriceUsd = Math.max(rule.highestPriceUsd || entryPrice, currentPrice);

    const gainPercent = entryPrice > 0 ? ((currentPrice - entryPrice) / entryPrice) * 100 : 0;
    const dropFromPeak = rule.highestPriceUsd > 0 ? ((currentPrice - rule.highestPriceUsd) / rule.highestPriceUsd) * 100 : 0;

    let shouldTrigger = false;
    let triggerReason = '';

    // Take profit check
    if (gainPercent >= rule.takeProfitPercent) {
      shouldTrigger = true;
      triggerReason = `🎯 Auto Sell: Target Take Profit tercapai (+${gainPercent.toFixed(1)}% ≥ +${rule.takeProfitPercent}%)`;
    }
    // Stop loss check
    else if (gainPercent <= -rule.stopLossPercent) {
      shouldTrigger = true;
      triggerReason = `🛑 Auto Sell: Stop Loss terpicu (${gainPercent.toFixed(1)}% ≤ -${rule.stopLossPercent}%) untuk melindungi modal`;
    }
    // Trailing stop check
    else if (rule.trailingStop && dropFromPeak <= -rule.trailingStopPercent && gainPercent > 5) {
      shouldTrigger = true;
      triggerReason = `📉 Auto Sell: Trailing Stop terpicu (koreksi ${dropFromPeak.toFixed(1)}% dari harga tertinggi)`;
    }
    // Panic LP drain check
    else if (rule.panicLiquidityPullSell && liveToken.liquidityUsd < 5000 && liveToken.safetyScore < 60) {
      shouldTrigger = true;
      triggerReason = `🚨 Auto Sell Darurat: Deteksi rugpull / penurunan likuiditas pool`;
    }

    if (shouldTrigger) {
      try {
        // Compute token amount to sell from user's balance
        let userTokenBal = 0;
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('baserocky_balances_v2') || '{}';
            const balances = JSON.parse(raw);
            const accKey = userAddress || 'default_account';
            const netKey = liveToken.networkId;
            const balStr = balances[accKey]?.[netKey]?.[liveToken.symbol] || '0';
            userTokenBal = parseFloat(balStr) || 0;
          } catch {}
        }

        const sellPortion = rule.sellPortionPercent / 100;
        const sellTokenAmount = userTokenBal > 0 ? Math.floor(userTokenBal * sellPortion) : 1000;

        const tradeRes = executeSmartMemecoinTrade({
          token: liveToken,
          action: 'SELL',
          paySymbol: rule.targetReceiveSymbol || 'USDT',
          tokenSellAmount: sellTokenAmount,
          slippagePercent: 3.0,
          userAddress,
          isAuto: true
        });

        if (tradeRes.success) {
          rule.status = 'triggered';
          rule.triggeredAt = Date.now();
          rule.txHash = tradeRes.txHash;
          rule.explorerUrl = tradeRes.explorerUrl;
          rule.soldAmount = tradeRes.tradedTokenAmount;
          rule.profitUsd = ((currentPrice - entryPrice) * sellTokenAmount);
          sellUpdated = true;
          executedSells++;

          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('smart-auto-sell-triggered', {
                detail: { rule, tradeRes, reason: triggerReason }
              })
            );
          }
        }
      } catch (err) {
        console.warn('Auto Sell execution error for rule:', rule.id, err);
      }
    }
  }

  if (sellUpdated && typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_AUTO_SELL_RULES, JSON.stringify(sellRules));
  }

  return { executedBuys, executedSells };
}
