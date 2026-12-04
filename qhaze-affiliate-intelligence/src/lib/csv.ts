import { CATEGORIES } from './categories';
import { DATA_STATUSES, MARKETPLACES, TREND_STATUSES, COMPETITION_LEVELS, type Competition, type DataStatus, type Fact, type Marketplace, type Product, type Rating, type TrendStatus } from './types';

/** RFC 4180 CSV: quoted fields, doubled quotes, CRLF or LF, embedded newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

const cell = (v: unknown): string => {
  const s = v === null || v === undefined ? '' : String(v);
  // Neutralise spreadsheet formula injection for text that starts with = + - @ (numbers are unaffected).
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function toCsv(header: string[], rows: unknown[][]): string {
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Columns of the product CSV (export and import template). */
export const PRODUCT_COLUMNS = [
  'name', 'category', 'niche', 'marketplace', 'url', 'seller', 'price', 'price_status', 'commission_pct', 'commission_status',
  'rating', 'rating_status', 'review_count', 'review_status', 'sold_count', 'sold_status', 'seller_count', 'seller_count_status',
  'trend', 'trend_evidence', 'competition', 'target_audience', 'demand', 'viral_potential', 'video_potential', 'repeat_purchase',
  'complaints', 'differentiation', 'notes', 'source_url', 'research_date',
] as const;

const factCells = (f: Fact<number>) => [f.value ?? '', f.value === null ? '' : f.status];

export function productRow(p: Product): unknown[] {
  return [
    p.name, p.category, p.niche, p.marketplace, p.url, p.sellerName, ...factCells(p.price), ...factCells(p.commissionPct),
    ...factCells(p.rating), ...factCells(p.reviewCount), ...factCells(p.soldCount), ...factCells(p.sellerCount),
    p.trend, p.trendEvidence, p.competition, p.targetAudience, p.demand ?? '', p.viralPotential ?? '', p.videoPotential ?? '', p.repeatPurchase ?? '',
    p.complaints, p.differentiation, p.notes, p.sources[0]?.url ?? '', p.researchDate.slice(0, 10),
  ];
}

export const productsCsv = (products: Product[]) => toCsv([...PRODUCT_COLUMNS], products.map(productRow));

/** Parse "RM1,299.90", "12.5%", "1.2k", "10k+" → number; null for empty; NaN for invalid. */
export function parseNumber(raw: string): number | null {
  const s = raw.trim().replace(/^rm\s*/i, '').replace(/%$/, '').replace(/\+$/, '').trim();
  if (!s) return null;
  const k = s.match(/^(\d+(?:\.\d+)?)\s*([kKjJ])$/); // k = thousand, j/J = "ribu"-style shorthand used locally
  if (k) return parseFloat(k[1]!) * 1000;
  const m = s.match(/^(\d+(?:\.\d+)?)\s*[mM]$/);
  if (m) return parseFloat(m[1]!) * 1_000_000;
  if (!/^-?[\d,]*\.?\d+$/.test(s)) return NaN;
  return parseFloat(s.replace(/,/g, ''));
}

export interface ImportRowError {
  row: number;
  field: string;
  message: string;
}

export interface ImportResult {
  products: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[];
  errors: ImportRowError[];
  skipped: number;
}

const norm = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, '_');
const ALIASES: Record<string, string> = { product: 'name', product_name: 'name', nama: 'name', harga: 'price', commission: 'commission_pct', komisen: 'commission_pct', link: 'url', product_url: 'url', kategori: 'category', sold: 'sold_count', reviews: 'review_count' };

/** Build products from CSV text. Values without an explicit status column are UNVERIFIED (imported, not confirmed). */
export function importProducts(text: string, now: string): ImportResult {
  const rows = parseCsv(text);
  const errors: ImportRowError[] = [];
  const products: ImportResult['products'] = [];
  if (!rows.length) return { products, errors: [{ row: 0, field: '', message: 'empty' }], skipped: 0 };
  const header = rows[0]!.map(norm).map((h) => ALIASES[h] ?? h);
  if (!header.includes('name')) return { products, errors: [{ row: 1, field: 'name', message: 'missingNameColumn' }], skipped: rows.length - 1 };
  let skipped = 0;
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const get = (k: string) => (header.indexOf(k) >= 0 ? (r[header.indexOf(k)] ?? '').trim() : '');
    const name = get('name');
    if (!name) { skipped++; errors.push({ row: line, field: 'name', message: 'required' }); return; }
    const num = (k: string, statusKey: string, opts: { max?: number; int?: boolean } = {}): Fact<number> => {
      const v = parseNumber(get(k));
      if (v === null) return { value: null, status: 'UNAVAILABLE' };
      if (Number.isNaN(v) || v < 0 || (opts.max !== undefined && v > opts.max)) {
        errors.push({ row: line, field: k, message: 'invalidNumber' });
        return { value: null, status: 'UNAVAILABLE' };
      }
      const st = get(statusKey).toUpperCase() as DataStatus;
      return { value: opts.int ? Math.round(v) : v, status: DATA_STATUSES.includes(st) && st !== 'UNAVAILABLE' ? st : 'UNVERIFIED' };
    };
    const rating = (k: string): Rating => {
      const v = parseNumber(get(k));
      if (v === null) return null;
      if (!Number.isInteger(v) || v < 1 || v > 5) { errors.push({ row: line, field: k, message: 'invalidRating' }); return null; }
      return v as Rating;
    };
    const mk = get('marketplace').toLowerCase().replace(/\s+/g, '');
    const marketplace: Marketplace = mk.includes('tiktok') ? 'tiktok' : (MARKETPLACES as string[]).includes(mk) ? (mk as Marketplace) : 'other';
    const tr = get('trend').toLowerCase() as TrendStatus;
    const comp = get('competition').toLowerCase() as Competition;
    const catRaw = get('category');
    const cat = CATEGORIES.find((c) => c.key === catRaw.toLowerCase() || c.en.toLowerCase() === catRaw.toLowerCase() || c.ms.toLowerCase() === catRaw.toLowerCase());
    const url = get('url');
    const urlOk = !url || /^https?:\/\//i.test(url);
    if (!urlOk) errors.push({ row: line, field: 'url', message: 'invalidUrl' });
    const source = get('source_url');
    const date = /^\d{4}-\d{2}-\d{2}/.test(get('research_date')) ? new Date(get('research_date').slice(0, 10) + 'T00:00:00Z').toISOString() : now;
    const product = {
      name, category: cat?.key ?? catRaw, niche: get('niche'), marketplace, url: urlOk ? url : '', sellerName: get('seller'),
      price: num('price', 'price_status', { max: 10_000_000 }), commissionPct: num('commission_pct', 'commission_status', { max: 100 }),
      rating: num('rating', 'rating_status', { max: 5 }), reviewCount: num('review_count', 'review_status', { int: true }),
      soldCount: num('sold_count', 'sold_status', { int: true }), sellerCount: num('seller_count', 'seller_count_status', { int: true }),
      trend: (TREND_STATUSES as string[]).includes(tr) ? tr : 'unknown', trendEvidence: get('trend_evidence'),
      competition: (COMPETITION_LEVELS as string[]).includes(comp) ? comp : 'unknown', complaints: get('complaints'), differentiation: get('differentiation'),
      targetAudience: get('target_audience'), demand: rating('demand'), viralPotential: rating('viral_potential'), videoPotential: rating('video_potential'),
      repeatPurchase: rating('repeat_purchase'),
      sources: source && /^https?:\/\//i.test(source) ? [{ url: source, title: source, checkedAt: date }] : [],
      competitorIds: [] as string[], notes: get('notes'), saved: false, watchStatus: null, watchNote: '', priceHistory: [] as Product['priceHistory'], origin: 'csv' as const, researchDate: date,
    } satisfies Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
    if (product.price.value !== null) product.priceHistory.push({ date, price: product.price.value, status: product.price.status });
    products.push(product);
  });
  return { products, errors, skipped };
}

export const importTemplate = () =>
  toCsv([...PRODUCT_COLUMNS], [[
    'Contoh: Botol air 1L (padam baris ini)', 'travel', 'hiking', 'shopee', 'https://shopee.com.my/...', '', '', '', '', '', '', '', '', '', '', '', '', '',
    'unknown', '', 'unknown', '', '', '', '', '', '', '', 'Isikan data yang anda semak sendiri', '', '',
  ]]);
