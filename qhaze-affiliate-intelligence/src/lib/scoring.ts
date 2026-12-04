import { commissionPerSale, priceBand } from './money';
import type { DataStatus, Product, Rating } from './types';

/** Requirement I weights (total 100). */
export const WEIGHTS = { demand: 20, commission: 20, pricing: 15, viral: 15, competition: 10, video: 10, repeat: 10 } as const;
export type ScoreKey = keyof typeof WEIGHTS;
export const SCORE_KEYS = Object.keys(WEIGHTS) as ScoreKey[];

export interface ScorePart {
  key: ScoreKey;
  max: number;
  points: number;
  /** What the points were based on, as a translatable code plus values (rendered by the UI). */
  basis: string;
  values: Record<string, string | number>;
  /** VERIFIED/UNVERIFIED when based on recorded facts, ESTIMATED when based on a researcher rating, UNAVAILABLE when no data. */
  status: DataStatus;
}

export interface Score {
  total: number;
  parts: ScorePart[];
  /** Share of the 100 points for which any data exists (0–100). A high score with low confidence is weak evidence. */
  confidence: number;
}

const ratingPoints = (r: Rating, max: number) => (r === null ? 0 : Math.round((r / 5) * max * 10) / 10);
const worst = (a: DataStatus, b: DataStatus): DataStatus => {
  const order: DataStatus[] = ['VERIFIED', 'UNVERIFIED', 'ESTIMATED', 'UNAVAILABLE'];
  return order[Math.max(order.indexOf(a), order.indexOf(b))]!;
};

function demand(p: Product): ScorePart {
  const max = WEIGHTS.demand;
  const sold = p.soldCount.value;
  if (sold !== null) {
    const points = sold >= 10_000 ? 20 : sold >= 1_000 ? 16 : sold >= 100 ? 10 : sold > 0 ? 5 : 0;
    return { key: 'demand', max, points, basis: 'sold', values: { sold }, status: p.soldCount.status };
  }
  const reviews = p.reviewCount.value;
  if (reviews !== null) {
    const points = reviews >= 2_000 ? 18 : reviews >= 500 ? 14 : reviews >= 100 ? 9 : reviews > 0 ? 4 : 0;
    return { key: 'demand', max, points, basis: 'reviews', values: { reviews }, status: p.reviewCount.status };
  }
  if (p.demand !== null) return { key: 'demand', max, points: ratingPoints(p.demand, max), basis: 'rating', values: { rating: p.demand }, status: 'ESTIMATED' };
  return { key: 'demand', max, points: 0, basis: 'none', values: {}, status: 'UNAVAILABLE' };
}

function commission(p: Product): ScorePart {
  const max = WEIGHTS.commission;
  const pct = p.commissionPct.value;
  if (pct === null) return { key: 'commission', max, points: 0, basis: 'none', values: {}, status: 'UNAVAILABLE' };
  const pctPoints = pct >= 15 ? 20 : pct >= 10 ? 16 : pct >= 7 ? 12 : pct >= 4 ? 8 : pct > 0 ? 4 : 0;
  const perSale = commissionPerSale(p.price, p.commissionPct).value;
  const rmPoints = perSale === null ? 0 : perSale >= 20 ? 20 : perSale >= 10 ? 16 : perSale >= 5 ? 12 : perSale >= 2 ? 8 : perSale > 0 ? 4 : 0;
  const points = Math.max(pctPoints, rmPoints);
  return {
    key: 'commission', max, points,
    basis: rmPoints > pctPoints ? 'perSale' : 'pct',
    values: { pct, perSale: perSale ?? '—' },
    status: perSale === null ? p.commissionPct.status : worst(p.commissionPct.status, p.price.status),
  };
}

function pricing(p: Product): ScorePart {
  const max = WEIGHTS.pricing;
  const band = priceBand(p.price.value);
  if (!band) return { key: 'pricing', max, points: 0, basis: 'none', values: {}, status: 'UNAVAILABLE' };
  // Impulse-friendly RM11–60 converts best for short-video selling; ultra-cheap earns little per sale; premium converts slower.
  const points = { ultra: 9, budget: 15, affordable: 15, mid: 12, premium: (p.price.value ?? 0) > 500 ? 5 : 8 }[band];
  return { key: 'pricing', max, points, basis: band, values: { price: p.price.value ?? 0 }, status: p.price.status };
}

function viral(p: Product): ScorePart {
  const max = WEIGHTS.viral;
  if (p.viralPotential !== null) return { key: 'viral', max, points: ratingPoints(p.viralPotential, max), basis: 'rating', values: { rating: p.viralPotential }, status: 'ESTIMATED' };
  const byTrend = { exploding: 15, rising: 12, evergreen: 9, stable: 8, declining: 3, unknown: 0 }[p.trend];
  if (p.trend === 'unknown') return { key: 'viral', max, points: 0, basis: 'none', values: {}, status: 'UNAVAILABLE' };
  return { key: 'viral', max, points: byTrend, basis: 'trend', values: { trend: p.trend }, status: p.trendEvidence.trim() ? 'UNVERIFIED' : 'ESTIMATED' };
}

function competition(p: Product): ScorePart {
  const max = WEIGHTS.competition;
  if (p.competition !== 'unknown') {
    const points = { low: 10, medium: 6, high: 2 }[p.competition];
    return { key: 'competition', max, points, basis: 'level', values: { level: p.competition }, status: 'ESTIMATED' };
  }
  const sellers = p.sellerCount.value;
  if (sellers !== null) {
    const points = sellers <= 5 ? 10 : sellers <= 20 ? 6 : 2;
    return { key: 'competition', max, points, basis: 'sellers', values: { sellers }, status: p.sellerCount.status };
  }
  return { key: 'competition', max, points: 0, basis: 'none', values: {}, status: 'UNAVAILABLE' };
}

const rated = (key: 'video' | 'repeat', r: Rating): ScorePart =>
  r === null
    ? { key, max: WEIGHTS[key], points: 0, basis: 'none', values: {}, status: 'UNAVAILABLE' }
    : { key, max: WEIGHTS[key], points: ratingPoints(r, WEIGHTS[key]), basis: 'rating', values: { rating: r }, status: 'ESTIMATED' };

export function scoreProduct(p: Product): Score {
  const parts = [demand(p), commission(p), pricing(p), viral(p), competition(p), rated('video', p.videoPotential), rated('repeat', p.repeatPurchase)];
  const total = Math.round(parts.reduce((n, x) => n + x.points, 0));
  const confidence = parts.reduce((n, x) => n + (x.status === 'UNAVAILABLE' ? 0 : x.max), 0);
  return { total, parts, confidence };
}

export type ScoreGrade = 'excellent' | 'good' | 'fair' | 'weak';
export const scoreGrade = (total: number): ScoreGrade => (total >= 75 ? 'excellent' : total >= 60 ? 'good' : total >= 40 ? 'fair' : 'weak');
