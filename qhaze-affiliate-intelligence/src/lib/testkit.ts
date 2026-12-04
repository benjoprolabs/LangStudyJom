import type { Product } from './types';

/** A blank product for tests and new-product forms: every fact UNAVAILABLE, nothing invented. */
export function blankProduct(over: Partial<Product> = {}): Product {
  const now = '2026-12-04T00:00:00.000Z';
  const na = { value: null, status: 'UNAVAILABLE' as const };
  return {
    id: 'p', name: '', category: '', niche: '', marketplace: 'shopee', url: '', sellerName: '',
    price: na, commissionPct: na, rating: na, reviewCount: na, soldCount: na, sellerCount: na,
    trend: 'unknown', trendEvidence: '', competition: 'unknown', complaints: '', differentiation: '', targetAudience: '',
    demand: null, viralPotential: null, videoPotential: null, repeatPurchase: null,
    sources: [], competitorIds: [], notes: '', saved: false, watchStatus: null, watchNote: '', priceHistory: [],
    origin: 'manual', researchDate: now, createdAt: now, updatedAt: now, ...over,
  };
}
