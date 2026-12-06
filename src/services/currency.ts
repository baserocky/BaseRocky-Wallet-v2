export type CurrencyCode =
  | 'USD'
  | 'USDT'
  | 'IDR'
  | 'EUR'
  | 'CAD'
  | 'CNY'
  | 'INR'
  | 'GBP'
  | 'JPY'
  | 'SGD'
  | 'MYR'
  | 'AUD';

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  USDT: '₮',
  IDR: 'Rp',
  EUR: '€',
  CAD: 'CA$',
  CNY: '¥',
  INR: '₹',
  GBP: '£',
  JPY: '¥',
  SGD: 'S$',
  MYR: 'RM',
  AUD: 'A$'
};

export interface FormatCurrencyOptions {
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  rateIdr?: number;
  hideSymbol?: boolean;
  compact?: boolean;
}

export function convertUsdToCurrency(
  amountUsd: number,
  currency: string = 'USD',
  rateIdr: number = 16250
): number {
  if (isNaN(amountUsd) || !amountUsd) return 0;
  const curr = currency.toUpperCase().trim();

  if (curr === 'IDR') {
    const rate = rateIdr > 0 ? rateIdr : 16250;
    return amountUsd * rate;
  }
  if (curr === 'EUR') return amountUsd * 0.92;
  if (curr === 'CAD') return amountUsd * 1.38;
  if (curr === 'INR') return amountUsd * 84.5;
  if (curr === 'GBP') return amountUsd * 0.78;
  if (curr === 'JPY') return amountUsd * 155.0;
  if (curr === 'SGD') return amountUsd * 1.35;
  if (curr === 'MYR') return amountUsd * 4.45;
  if (curr === 'CNY') return amountUsd * 7.25;
  if (curr === 'AUD') return amountUsd * 1.52;

  return amountUsd;
}

export function formatCurrencyValue(
  amountUsd: number,
  currency: string = 'USD',
  options?: FormatCurrencyOptions
): string {
  const curr = (currency || 'USD').toUpperCase().trim();
  const rateIdr = options?.rateIdr && options.rateIdr > 0 ? options.rateIdr : 16250;
  const val = convertUsdToCurrency(amountUsd, curr, rateIdr);
  const symbol = options?.hideSymbol ? '' : (CURRENCY_SYMBOLS[curr] || '$');

  if (curr === 'IDR') {
    const formatted = Math.round(val).toLocaleString('id-ID');
    return options?.hideSymbol ? formatted : `Rp${formatted}`;
  }

  const minDigits = options?.minimumFractionDigits !== undefined ? options.minimumFractionDigits : (val < 1 && val > 0 ? 4 : 2);
  const maxDigits = options?.maximumFractionDigits !== undefined ? options.maximumFractionDigits : (val < 1 && val > 0 ? 6 : 2);

  const formatted = val.toLocaleString('en-US', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits
  });

  return `${symbol}${formatted}`;
}
