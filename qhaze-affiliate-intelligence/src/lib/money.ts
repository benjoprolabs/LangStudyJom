import type { Fact } from './types';

/** Price bands in RM (requirement F). Upper bounds are inclusive. */
export type PriceBand = 'ultra' | 'budget' | 'affordable' | 'mid' | 'premium';
export const PRICE_BANDS: { key: PriceBand; min: number; max: number | null }[] = [
  { key: 'ultra', min: 1, max: 10 },
  { key: 'budget', min: 11, max: 30 },
  { key: 'affordable', min: 31, max: 60 },
  { key: 'mid', min: 61, max: 150 },
  { key: 'premium', min: 151, max: null },
];

/** Band for a price. Prices between whole-ringgit bounds (e.g. RM10.50) belong to the lower band's ceiling rule: ≤10 ultra, ≤30 budget… */
export function priceBand(price: number | null | undefined): PriceBand | null {
  if (price === null || price === undefined || !Number.isFinite(price) || price <= 0) return null;
  if (price <= 10) return 'ultra';
  if (price <= 30) return 'budget';
  if (price <= 60) return 'affordable';
  if (price <= 150) return 'mid';
  return 'premium';
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Commission per sale = price × commission %. The result is always an ESTIMATE when either input is not VERIFIED. */
export function commissionPerSale(price: Fact<number>, pct: Fact<number>): Fact<number> {
  if (price.value === null || pct.value === null) return { value: null, status: 'UNAVAILABLE' };
  const value = round2((price.value * pct.value) / 100);
  return { value, status: 'ESTIMATED' };
}

export const SALES_TIERS = [10, 50, 100, 500] as const;

/** Hypothetical earnings for 10, 50, 100 and 500 sales. */
export function hypotheticalEarnings(perSale: number | null): { sales: number; earnings: number | null }[] {
  return SALES_TIERS.map((sales) => ({ sales, earnings: perSale === null ? null : round2(perSale * sales) }));
}

export interface ProfitInput {
  price: number;
  commissionPct: number;
  targetSales: number;
  dailyVideos: number;
  /** Assumed average views per video — a planning assumption, not data. */
  viewsPerVideo: number;
  /** Percentage of viewers who buy. */
  conversionRate: number;
  days: number;
}

export interface ProfitResult {
  perSale: number;
  targetEarnings: number;
  dailyViews: number;
  dailySales: number;
  periodSales: number;
  periodEarnings: number;
  /** Days needed to reach the target sales at the assumed rate; null when the rate is zero. */
  daysToTarget: number | null;
}

export type ProfitErrors = Partial<Record<keyof ProfitInput, string>>;

export function validateProfit(input: ProfitInput): ProfitErrors {
  const e: ProfitErrors = {};
  const nonNeg = (k: keyof ProfitInput, max?: number) => {
    const v = input[k];
    if (!Number.isFinite(v) || v < 0) e[k] = 'nonNegative';
    else if (max !== undefined && v > max) e[k] = 'tooLarge';
  };
  nonNeg('price', 1_000_000);
  nonNeg('commissionPct', 100);
  nonNeg('targetSales', 10_000_000);
  nonNeg('dailyVideos', 1000);
  nonNeg('viewsPerVideo', 1_000_000_000);
  nonNeg('conversionRate', 100);
  if (!Number.isFinite(input.days) || input.days < 1 || input.days > 3650) e.days = 'days';
  return e;
}

/** Every value returned is a hypothetical projection from the user's assumptions. */
export function calculateProfit(input: ProfitInput): ProfitResult {
  const perSale = round2((input.price * input.commissionPct) / 100);
  const dailyViews = input.dailyVideos * input.viewsPerVideo;
  const dailySales = (dailyViews * input.conversionRate) / 100;
  const periodSales = dailySales * input.days;
  return {
    perSale,
    targetEarnings: round2(perSale * input.targetSales),
    dailyViews,
    dailySales: round2(dailySales),
    periodSales: round2(periodSales),
    periodEarnings: round2(perSale * periodSales),
    daysToTarget: dailySales > 0 ? Math.ceil(input.targetSales / dailySales) : null,
  };
}

export function formatMoney(value: number | null | undefined, currency = 'MYR', rate = 1, lang: 'ms' | 'en' = 'ms'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const v = value * rate;
  if (currency === 'MYR') return `RM${v.toLocaleString(lang === 'ms' ? 'ms-MY' : 'en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `${currency} ${v.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "+RM5.10" / "-RM4.00" / "RM0.00" — the sign goes before the currency. */
export function formatSignedMoney(value: number | null | undefined, currency = 'MYR', rate = 1, lang: 'ms' | 'en' = 'ms'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return sign + formatMoney(Math.abs(value), currency, rate, lang);
}
