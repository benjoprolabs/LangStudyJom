import { commissionPerSale } from './money';
import { scoreProduct } from './scoring';
import type { Product } from './types';
import { toCsv } from './csv';

/** Rows of a product comparison (metric × product), shared by the screen, CSV and PDF. */
export const COMPARE_METRICS = ['marketplace', 'category', 'price', 'commissionPct', 'perSale', 'rating', 'reviewCount', 'soldCount', 'trend', 'competition', 'score', 'confidence', 'url', 'researchDate'] as const;
export type CompareMetric = (typeof COMPARE_METRICS)[number];

export function compareValue(p: Product, m: CompareMetric): { text: string; status?: string } {
  const f = (v: number | null, status: string, suffix = '') => (v === null ? { text: '' } : { text: `${v}${suffix}`, status });
  switch (m) {
    case 'marketplace': return { text: p.marketplace };
    case 'category': return { text: p.category };
    case 'price': return f(p.price.value, p.price.status);
    case 'commissionPct': return f(p.commissionPct.value, p.commissionPct.status, '%');
    case 'perSale': { const ps = commissionPerSale(p.price, p.commissionPct); return f(ps.value, ps.status); }
    case 'rating': return f(p.rating.value, p.rating.status);
    case 'reviewCount': return f(p.reviewCount.value, p.reviewCount.status);
    case 'soldCount': return f(p.soldCount.value, p.soldCount.status);
    case 'trend': return { text: p.trend };
    case 'competition': return { text: p.competition };
    case 'score': return { text: String(scoreProduct(p).total) };
    case 'confidence': return { text: `${scoreProduct(p).confidence}%` };
    case 'url': return { text: p.url };
    case 'researchDate': return { text: p.researchDate.slice(0, 10) };
  }
}

export const comparisonCsv = (products: Product[]) =>
  toCsv(['metric', ...products.map((p) => p.name)], COMPARE_METRICS.map((m) => [m, ...products.map((p) => { const v = compareValue(p, m); return v.status ? `${v.text} [${v.status}]` : v.text; })]));
