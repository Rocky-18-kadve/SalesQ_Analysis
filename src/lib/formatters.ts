import { CurrencyCode } from './types';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; rateFromInr: number; locale: string; name: string }
> = {
  INR: { symbol: '₹', rateFromInr: 1.0, locale: 'en-IN', name: 'Indian Rupee (INR)' },
  USD: { symbol: '$', rateFromInr: 0.0119, locale: 'en-US', name: 'US Dollar (USD)' },
  EUR: { symbol: '€', rateFromInr: 0.0110, locale: 'de-DE', name: 'Euro (EUR)' },
  GBP: { symbol: '£', rateFromInr: 0.0094, locale: 'en-GB', name: 'British Pound (GBP)' },
};

export function convertAmount(amountInr: number, currency: CurrencyCode): number {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  return amountInr * meta.rateFromInr;
}

export function formatCurrency(amountInr: number, currency: CurrencyCode = 'INR', compact = false): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  const val = amountInr * meta.rateFromInr;
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);

  if (compact) {
    if (currency === 'INR') {
      if (abs >= 1e7) return `${sign}${meta.symbol}${(abs / 1e7).toFixed(2)} Cr`;
      if (abs >= 1e5) return `${sign}${meta.symbol}${(abs / 1e5).toFixed(2)} L`;
      if (abs >= 1e3) return `${sign}${meta.symbol}${(abs / 1e3).toFixed(1)}K`;
    } else {
      if (abs >= 1e6) return `${sign}${meta.symbol}${(abs / 1e6).toFixed(2)}M`;
      if (abs >= 1e3) return `${sign}${meta.symbol}${(abs / 1e3).toFixed(1)}K`;
    }
  }

  return `${sign}${meta.symbol}${abs.toLocaleString(meta.locale, {
    minimumFractionDigits: abs >= 1000 ? 0 : 2,
    maximumFractionDigits: abs >= 1000 ? 0 : 2,
  })}`;
}

export function formatCurrencyFull(amountInr: number, currency: CurrencyCode = 'INR'): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  const val = amountInr * meta.rateFromInr;
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  return `${sign}${meta.symbol}${abs.toLocaleString(meta.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-IN');
}

export function formatPercent(value: number, showSign = false): string {
  if (!Number.isFinite(value)) return '0.0%';
  const prefix = showSign && value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(1)}%`;
}

export function formatMonthName(monthIndex1Based: number): string {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return names[monthIndex1Based - 1] ?? String(monthIndex1Based);
}
