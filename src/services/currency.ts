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

export function parseUsdCompactString(raw?: string | number | null): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  const cleaned = String(raw).toUpperCase().replace(/VOL\.?/g, '').replace(/[$,\s]/g, '').trim();
  if (!cleaned) return 0;
  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)([TBMK])?$/);
  if (!match) {
    const fallback = parseFloat(cleaned.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(fallback) ? fallback : 0;
  }
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return 0;
  const suffix = match[2];
  if (suffix === 'T') return num * 1_000_000_000_000;
  if (suffix === 'B') return num * 1_000_000_000;
  if (suffix === 'M') return num * 1_000_000;
  if (suffix === 'K') return num * 1_000;
  return num;
}

export function formatCurrencyValue(
  amountUsd: number,
  currency: string = 'USD',
  options?: FormatCurrencyOptions
): string {
  const curr = (currency || 'USD').toUpperCase().trim();
  const rateIdr = options?.rateIdr && options.rateIdr > 0 ? options.rateIdr : 16250;
  const val = Number.isFinite(amountUsd) ? convertUsdToCurrency(amountUsd, curr, rateIdr) : 0;
  const absVal = Math.abs(val);
  const symbol = options?.hideSymbol ? '' : (CURRENCY_SYMBOLS[curr] || '$');
  const sign = val < 0 ? '-' : '';

  if (options?.compact) {
    return formatCompactCurrencyValue(amountUsd, curr, { ...options, compact: false });
  }

  if (curr === 'IDR') {
    if (options?.minimumFractionDigits !== undefined || options?.maximumFractionDigits !== undefined) {
      const minD = options.minimumFractionDigits ?? 0;
      const maxD = options.maximumFractionDigits ?? Math.max(minD, 2);
      const formatted = absVal.toLocaleString('id-ID', {
        minimumFractionDigits: minD,
        maximumFractionDigits: maxD
      });
      return options?.hideSymbol ? `${sign}${formatted}` : `${sign}Rp${formatted}`;
    }

    if (absVal === 0) {
      return options?.hideSymbol ? '0' : 'Rp0';
    }
    if (absVal >= 100) {
      const formatted = Math.round(absVal).toLocaleString('id-ID');
      return options?.hideSymbol ? `${sign}${formatted}` : `${sign}Rp${formatted}`;
    }
    if (absVal >= 1) {
      const formatted = absVal.toLocaleString('id-ID', {
        minimumFractionDigits: absVal < 10 ? 2 : 0,
        maximumFractionDigits: 2
      });
      return options?.hideSymbol ? `${sign}${formatted}` : `${sign}Rp${formatted}`;
    }
    const leadingZeros = Math.max(0, Math.floor(-Math.log10(absVal)));
    const maxDigits = Math.min(10, Math.max(4, leadingZeros + 3));
    const minDigits = Math.min(maxDigits, 2);
    const formatted = absVal.toLocaleString('id-ID', {
      minimumFractionDigits: minDigits,
      maximumFractionDigits: maxDigits
    });
    return options?.hideSymbol ? `${sign}${formatted}` : `${sign}Rp${formatted}`;
  }

  let minDigits: number;
  let maxDigits: number;

  if (options?.minimumFractionDigits !== undefined || options?.maximumFractionDigits !== undefined) {
    minDigits = options.minimumFractionDigits ?? (absVal < 1 && absVal > 0 ? 4 : 2);
    maxDigits = options.maximumFractionDigits ?? Math.max(minDigits, absVal < 1 && absVal > 0 ? 6 : 2);
  } else if (absVal === 0) {
    minDigits = 2;
    maxDigits = 2;
  } else if (absVal >= 1) {
    minDigits = 2;
    maxDigits = 2;
  } else if (absVal >= 0.01) {
    minDigits = 4;
    maxDigits = 5;
  } else if (absVal >= 0.0001) {
    minDigits = 4;
    maxDigits = 6;
  } else {
    const leadingZeros = Math.max(0, Math.floor(-Math.log10(absVal)));
    maxDigits = Math.min(12, Math.max(8, leadingZeros + 4));
    minDigits = Math.min(maxDigits, 6);
  }

  const formatted = absVal.toLocaleString('en-US', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits
  });

  return `${sign}${symbol}${formatted}`;
}

export function formatCompactCurrencyValue(
  amountUsd: number,
  currency: string = 'USD',
  options?: FormatCurrencyOptions
): string {
  const curr = (currency || 'USD').toUpperCase().trim();
  const rateIdr = options?.rateIdr && options.rateIdr > 0 ? options.rateIdr : 16250;
  const val = Number.isFinite(amountUsd) ? convertUsdToCurrency(amountUsd, curr, rateIdr) : 0;
  const absVal = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  const symbol = options?.hideSymbol ? '' : (CURRENCY_SYMBOLS[curr] || '$');
  const locale = curr === 'IDR' ? 'id-ID' : 'en-US';

  if (absVal >= 1_000_000_000_000) {
    return `${sign}${symbol}${(absVal / 1_000_000_000_000).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}T`;
  }
  if (absVal >= 1_000_000_000) {
    return `${sign}${symbol}${(absVal / 1_000_000_000).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}B`;
  }
  if (absVal >= 1_000_000) {
    return `${sign}${symbol}${(absVal / 1_000_000).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M`;
  }
  if (absVal >= 1_000) {
    return `${sign}${symbol}${(absVal / 1_000).toLocaleString(locale, { minimumFractionDigits: absVal >= 100_000 ? 1 : 2, maximumFractionDigits: 2 })}K`;
  }

  return formatCurrencyValue(amountUsd, curr, { ...options, compact: false });
}

