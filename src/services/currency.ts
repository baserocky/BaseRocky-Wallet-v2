import { Currency } from '../types';

export const DEFAULT_EXCHANGE_RATES: Record<Currency, number> = {
  USD: 1,
  IDR: 16350,
  EUR: 0.92
};

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  USD: '$',
  IDR: 'Rp',
  EUR: '€'
};

export interface FormatCurrencyOptions {
  showCode?: boolean;
  compact?: boolean;
  decimals?: number;
  rateIdr?: number;
}

export function convertUsdToCurrency(
  amountUsd: number,
  currency: Currency = 'USD',
  rateIdr: number = DEFAULT_EXCHANGE_RATES.IDR
): number {
  if (isNaN(amountUsd) || !isFinite(amountUsd)) return 0;
  
  if (currency === 'IDR') {
    return amountUsd * (rateIdr || DEFAULT_EXCHANGE_RATES.IDR);
  }
  if (currency === 'EUR') {
    return amountUsd * DEFAULT_EXCHANGE_RATES.EUR;
  }
  return amountUsd;
}

export function formatCurrencyValue(
  amountUsd: number,
  currency: Currency = 'USD',
  options?: FormatCurrencyOptions
): string {
  const rateIdr = options?.rateIdr || DEFAULT_EXCHANGE_RATES.IDR;
  const converted = convertUsdToCurrency(amountUsd, currency, rateIdr);
  const symbol = CURRENCY_SYMBOLS[currency] || '$';

  if (currency === 'IDR') {
    if (options?.compact && Math.abs(converted) >= 1_000_000_000) {
      return `${symbol} ${(converted / 1_000_000_000).toFixed(2)} Milyar`;
    }
    if (options?.compact && Math.abs(converted) >= 1_000_000) {
      return `${symbol} ${(converted / 1_000_000).toFixed(2)} Juta`;
    }
    if (options?.compact && Math.abs(converted) >= 1_000) {
      return `${symbol} ${(converted / 1_000).toFixed(1)} Rb`;
    }

    const formatted = Math.round(converted).toLocaleString('id-ID');
    return `${symbol} ${formatted}${options?.showCode ? ' IDR' : ''}`;
  }

  if (currency === 'EUR') {
    const decimals = options?.decimals !== undefined ? options.decimals : 2;
    const formatted = converted.toLocaleString('de-DE', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return `${symbol}${formatted}${options?.showCode ? ' EUR' : ''}`;
  }

  // Default USD
  const decimals = options?.decimals !== undefined ? options.decimals : 2;
  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  return `${symbol}${formatted}${options?.showCode ? ' USD' : ''}`;
}
