import { NotificationSettings, PriceAlertRule, StockAsset } from '../types';
import { LivePriceData } from './liveMarket';
import { NotificationService } from './notificationService';

export const STORAGE_PRICE_ALERTS_KEY = 'baserocky_price_alerts_v1';
export const PRICE_ALERTS_UPDATED_EVENT = 'price-alerts-updated';

const REPEAT_ALERT_COOLDOWN_MS = 60_000;
const recentTriggeredCache = new Map<string, number>();

export function formatAlertPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '0.00';
  if (price >= 1000) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (price >= 1) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  if (price >= 0.001) {
    return price.toFixed(6);
  }
  return price.toPrecision(4);
}

function emitAlertsUpdated(alerts: PriceAlertRule[]): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PRICE_ALERTS_UPDATED_EVENT, { detail: alerts }));
  }
}

export function getPriceAlerts(): PriceAlertRule[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_PRICE_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a): a is PriceAlertRule =>
        Boolean(a && typeof a.id === 'string' && typeof a.symbol === 'string' && Number.isFinite(Number(a.targetPrice)))
    );
  } catch {
    return [];
  }
}

export function savePriceAlerts(alerts: PriceAlertRule[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_PRICE_ALERTS_KEY, JSON.stringify(alerts));
    emitAlertsUpdated(alerts);
  } catch {}
}

export function addPriceAlert(params: {
  symbol: string;
  pairSymbol?: string;
  marketType: 'futures' | 'stock';
  condition: 'above' | 'below';
  targetPrice: number;
  createdAtPrice: number;
  repeat?: boolean;
  note?: string;
}): PriceAlertRule {
  const cleanSymbol = params.symbol.toUpperCase().trim().replace('/USDT', '');
  const pairSym = params.pairSymbol || (params.marketType === 'futures' ? `${cleanSymbol}/USDT` : cleanSymbol);

  const rule: PriceAlertRule = {
    id: `pa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    symbol: cleanSymbol,
    pairSymbol: pairSym,
    marketType: params.marketType,
    condition: params.condition,
    targetPrice: params.targetPrice,
    createdAtPrice: params.createdAtPrice,
    isActive: true,
    repeat: Boolean(params.repeat),
    note: params.note?.trim() || undefined,
    createdAt: Date.now()
  };

  const current = getPriceAlerts();
  const next = [rule, ...current];
  savePriceAlerts(next);
  return rule;
}

export function togglePriceAlert(id: string): PriceAlertRule[] {
  const current = getPriceAlerts();
  const next = current.map(rule =>
    rule.id === id
      ? {
          ...rule,
          isActive: !rule.isActive,
          triggeredAt: !rule.isActive ? undefined : rule.triggeredAt
        }
      : rule
  );
  savePriceAlerts(next);
  return next;
}

export function deletePriceAlert(id: string): PriceAlertRule[] {
  const current = getPriceAlerts();
  const next = current.filter(rule => rule.id !== id);
  recentTriggeredCache.delete(id);
  savePriceAlerts(next);
  return next;
}

export function clearTriggeredPriceAlerts(): PriceAlertRule[] {
  const current = getPriceAlerts();
  const next = current.filter(rule => rule.isActive);
  savePriceAlerts(next);
  return next;
}

export function getActiveAlertsCount(symbol?: string, marketType?: 'futures' | 'stock'): number {
  const alerts = getPriceAlerts();
  const cleanSym = symbol ? symbol.toUpperCase().trim().replace('/USDT', '') : null;
  return alerts.filter(a => {
    if (!a.isActive) return false;
    if (marketType && a.marketType !== marketType) return false;
    if (cleanSym && a.symbol.toUpperCase() !== cleanSym) return false;
    return true;
  }).length;
}

export function evaluatePriceAlerts(
  livePrices: Record<string, LivePriceData>,
  stocksList: StockAsset[],
  notifSettings?: NotificationSettings,
  onTrigger?: (rule: PriceAlertRule, currentPrice: number) => void
): PriceAlertRule[] {
  if (notifSettings && (notifSettings.enabled === false || notifSettings.priceAlerts === false)) {
    return [];
  }

  const alerts = getPriceAlerts();
  const activeAlerts = alerts.filter(a => a.isActive);
  if (activeAlerts.length === 0) return [];

  const stockMap = new Map<string, StockAsset>();
  for (const s of stocksList) {
    stockMap.set(s.symbol.toUpperCase(), s);
  }

  const now = Date.now();
  const triggered: { rule: PriceAlertRule; currentPrice: number }[] = [];

  const updated = alerts.map(rule => {
    if (!rule.isActive) return rule;

    const cleanSym = rule.symbol.toUpperCase();
    let currentPrice = 0;

    if (rule.marketType === 'stock') {
      const stockObj = stockMap.get(cleanSym);
      if (stockObj && Number.isFinite(stockObj.priceUsd) && stockObj.priceUsd > 0) {
        currentPrice = stockObj.priceUsd;
      } else if (livePrices[cleanSym]?.priceUsd > 0) {
        currentPrice = livePrices[cleanSym].priceUsd;
      }
    } else {
      const cryptoObj = livePrices[cleanSym];
      if (cryptoObj && Number.isFinite(cryptoObj.priceUsd) && cryptoObj.priceUsd > 0) {
        currentPrice = cryptoObj.priceUsd;
      } else {
        const stockFallback = stockMap.get(cleanSym);
        if (stockFallback && stockFallback.priceUsd > 0) {
          currentPrice = stockFallback.priceUsd;
        }
      }
    }

    if (!Number.isFinite(currentPrice) || currentPrice <= 0) return rule;

    const hitAbove = rule.condition === 'above' && currentPrice >= rule.targetPrice;
    const hitBelow = rule.condition === 'below' && currentPrice <= rule.targetPrice;
    if (!hitAbove && !hitBelow) return rule;

    const lastHit = recentTriggeredCache.get(rule.id) || rule.triggeredAt || 0;
    if (now - lastHit < REPEAT_ALERT_COOLDOWN_MS) return rule;

    recentTriggeredCache.set(rule.id, now);
    const updatedRule: PriceAlertRule = {
      ...rule,
      isActive: rule.repeat ? true : false,
      triggeredAt: now,
      lastTriggeredPrice: currentPrice
    };
    triggered.push({ rule: updatedRule, currentPrice });
    return updatedRule;
  });

  if (triggered.length > 0) {
    savePriceAlerts(updated);

    for (const { rule, currentPrice } of triggered) {
      const marketLabel = rule.marketType === 'stock' ? 'Saham 24x7' : 'Futures Perp';
      const dirLabel = rule.condition === 'above' ? 'naik menembus' : 'turun menyentuh';
      const title = `${rule.condition === 'above' ? '📈' : '📉'} Peringatan Harga ${rule.pairSymbol}`;
      const body = `[${marketLabel}] ${rule.pairSymbol} ${dirLabel} $${formatAlertPrice(rule.targetPrice)} (Harga saat ini: $${formatAlertPrice(currentPrice)})${rule.note ? ` — "${rule.note}"` : ''}`;

      NotificationService.addNotification({
        type: 'price_alert',
        category: 'price',
        title,
        body,
        tokenSymbol: rule.symbol,
        amount: `$${formatAlertPrice(currentPrice)}`
      });

      onTrigger?.(rule, currentPrice);
    }
  }

  return triggered.map(t => t.rule);
}
