import { commissionPerSale, priceBand, PRICE_BANDS } from './money';
import { scoreProduct } from './scoring';
import { TREND_STATUSES, type Product } from './types';

export const isTrending = (p: Product) => p.trend === 'exploding' || p.trend === 'rising';
/** "High commission": ≥10% or ≥RM10 per sale (shown in the UI next to the figure). */
export const isHighCommission = (p: Product) => {
  const ps = commissionPerSale(p.price, p.commissionPct).value;
  return (p.commissionPct.value ?? 0) >= 10 || (ps ?? 0) >= 10;
};

export interface Overview {
  total: number;
  trending: number;
  highCommission: number;
  pricedCount: number;
  avgPrice: number | null;
  perSaleCount: number;
  avgPerSale: number | null;
  saved: number;
  avgScore: number;
  categories: number;
  byCategory: Map<string, number>;
  byTrend: Map<string, number>;
  byBand: Map<string, number>;
  byMarketplace: Map<string, number>;
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null);
const count = <K>(xs: K[]) => xs.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<K, number>());

/** Every figure is derived from the user's own recorded products. */
export function overview(products: Product[]): Overview {
  const prices = products.map((p) => p.price.value).filter((v): v is number => v !== null);
  const perSales = products.map((p) => commissionPerSale(p.price, p.commissionPct).value).filter((v): v is number => v !== null);
  const byTrend = new Map(TREND_STATUSES.map((s) => [s as string, 0]));
  for (const p of products) byTrend.set(p.trend, (byTrend.get(p.trend) ?? 0) + 1);
  const byBand = new Map(PRICE_BANDS.map((b) => [b.key as string, 0]));
  for (const p of products) { const b = priceBand(p.price.value); if (b) byBand.set(b, (byBand.get(b) ?? 0) + 1); }
  const byCategory = count(products.map((p) => p.category || ''));
  return {
    total: products.length,
    trending: products.filter(isTrending).length,
    highCommission: products.filter(isHighCommission).length,
    pricedCount: prices.length,
    avgPrice: avg(prices),
    perSaleCount: perSales.length,
    avgPerSale: avg(perSales),
    saved: products.filter((p) => p.saved).length,
    avgScore: products.length ? Math.round(products.reduce((n, p) => n + scoreProduct(p).total, 0) / products.length) : 0,
    categories: [...byCategory.keys()].filter(Boolean).length,
    byCategory, byTrend, byBand,
    byMarketplace: count(products.map((p) => p.marketplace as string)),
  };
}
