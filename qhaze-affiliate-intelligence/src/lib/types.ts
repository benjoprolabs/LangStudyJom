/**
 * Domain model. Every market fact carries a data status so the interface never presents an
 * unconfirmed number as fact: VERIFIED (confirmed from an accessible source), ESTIMATED (calculated
 * or inferred), UNVERIFIED (entered but not confirmed), UNAVAILABLE (cannot currently be accessed).
 */
export type DataStatus = 'VERIFIED' | 'ESTIMATED' | 'UNVERIFIED' | 'UNAVAILABLE';
export const DATA_STATUSES: DataStatus[] = ['VERIFIED', 'ESTIMATED', 'UNVERIFIED', 'UNAVAILABLE'];

export type Marketplace = 'tiktok' | 'shopee' | 'lazada' | 'other';
export const MARKETPLACES: Marketplace[] = ['tiktok', 'shopee', 'lazada', 'other'];

export type TrendStatus = 'exploding' | 'rising' | 'stable' | 'evergreen' | 'declining' | 'unknown';
export const TREND_STATUSES: TrendStatus[] = ['exploding', 'rising', 'stable', 'evergreen', 'declining', 'unknown'];

export type Competition = 'low' | 'medium' | 'high' | 'unknown';
export const COMPETITION_LEVELS: Competition[] = ['low', 'medium', 'high', 'unknown'];

export type WatchStatus = 'watching' | 'tested' | 'rejected';

/** A fact with its provenance. `value` is null when nothing is known. */
export interface Fact<T> {
  value: T | null;
  status: DataStatus;
}

export interface SourceLink {
  url: string;
  title: string;
  /** ISO date the source was checked. */
  checkedAt: string;
}

export interface PricePoint {
  date: string;
  price: number;
  status: DataStatus;
}

/** A 1–5 judgement made by the researcher (always an estimate), or null when not assessed. */
export type Rating = 1 | 2 | 3 | 4 | 5 | null;

export interface Product {
  id: string;
  name: string;
  category: string;
  niche: string;
  marketplace: Marketplace;
  url: string;
  sellerName: string;
  price: Fact<number>;
  commissionPct: Fact<number>;
  rating: Fact<number>;
  reviewCount: Fact<number>;
  soldCount: Fact<number>;
  sellerCount: Fact<number>;
  trend: TrendStatus;
  trendEvidence: string;
  competition: Competition;
  complaints: string;
  differentiation: string;
  targetAudience: string;
  demand: Rating;
  viralPotential: Rating;
  videoPotential: Rating;
  repeatPurchase: Rating;
  sources: SourceLink[];
  competitorIds: string[];
  notes: string;
  saved: boolean;
  watchStatus: WatchStatus | null;
  watchNote: string;
  priceHistory: PricePoint[];
  origin: 'manual' | 'url' | 'csv';
  researchDate: string;
  createdAt: string;
  updatedAt: string;
}

export type HistoryKind = 'search' | 'product' | 'report' | 'comparison' | 'import' | 'command';

export interface HistoryEntry {
  id: string;
  kind: HistoryKind;
  module: string;
  query: string;
  detail: string;
  refId?: string;
  createdAt: string;
}

export type ReportKind = 'top20' | 'market' | 'comparison' | 'niche';

export interface ReportRow {
  productId: string;
  name: string;
  category: string;
  marketplace: Marketplace;
  url: string;
  price: Fact<number>;
  commissionPct: Fact<number>;
  perSale: Fact<number>;
  trend: TrendStatus;
  competition: Competition;
  targetAudience: string;
  videoPotential: Rating;
  score: number;
  confidence: number;
  source: string;
  researchDate: string;
}

export interface Report {
  id: string;
  kind: ReportKind;
  title: string;
  createdAt: string;
  rows: ReportRow[];
  summary: string;
}

export interface Comparison {
  id: string;
  name: string;
  productIds: string[];
  createdAt: string;
}

export interface Settings {
  id: 'settings';
  language: 'ms' | 'en';
  currency: string;
  /** Units of `currency` per RM1, entered by the user (no exchange-rate service is used). */
  currencyRate: number;
  marketplaces: Marketplace[];
  defaultMarketplace: Marketplace;
  priceMin: number | null;
  priceMax: number | null;
  defaultCategory: string;
  reportSize: number;
  minConfidence: number;
  openLinksInNewTab: boolean;
  googleDomain: string;
  /** Niches the user explores beyond the 15 core categories. */
  customNiches: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  language: 'ms',
  currency: 'MYR',
  currencyRate: 1,
  marketplaces: ['tiktok', 'shopee', 'lazada'],
  defaultMarketplace: 'shopee',
  priceMin: null,
  priceMax: null,
  defaultCategory: '',
  reportSize: 20,
  minConfidence: 0,
  openLinksInNewTab: true,
  googleDomain: 'www.google.com.my',
  customNiches: [],
};

export const fact = <T>(value: T | null, status?: DataStatus): Fact<T> => ({
  value,
  status: value === null ? 'UNAVAILABLE' : (status ?? 'UNVERIFIED'),
});
