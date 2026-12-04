import { nowIso } from '@/lib/dates';
import { scoreProduct } from '@/lib/scoring';
import { commissionPerSale } from '@/lib/money';
import { DEFAULT_SETTINGS, type Comparison, type HistoryEntry, type Product, type Report, type ReportKind, type ReportRow, type Settings } from '@/lib/types';
import type { AffiliateDb } from './database';

export const newId = (): string => (typeof globalThis.crypto?.randomUUID === 'function' ? globalThis.crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

export type ProductDraft = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

export async function log(db: AffiliateDb, entry: Omit<HistoryEntry, 'id' | 'createdAt'>): Promise<void> {
  await db.history.add({ ...entry, id: newId(), createdAt: nowIso() });
}

export class ValidationError extends Error {
  constructor(public fields: Record<string, string>) {
    super('validation');
  }
}

/** Server-side style validation, shared by every write path (form, URL, CSV). */
export function validateProduct(p: ProductDraft): Record<string, string> {
  const e: Record<string, string> = {};
  if (!p.name.trim()) e.name = 'required';
  if (p.name.length > 300) e.name = 'tooLong';
  if (p.url && !/^https?:\/\//i.test(p.url)) e.url = 'invalidUrl';
  const num = (k: keyof ProductDraft, max: number) => {
    const f = p[k] as { value: number | null };
    if (f.value !== null && (!Number.isFinite(f.value) || f.value < 0 || f.value > max)) e[k] = 'range';
  };
  num('price', 10_000_000);
  num('commissionPct', 100);
  num('rating', 5);
  num('reviewCount', 1e10);
  num('soldCount', 1e10);
  num('sellerCount', 1e7);
  for (const s of p.sources) if (!/^https?:\/\//i.test(s.url)) e.sources = 'invalidUrl';
  return e;
}

export async function createProduct(db: AffiliateDb, draft: ProductDraft, module = 'products'): Promise<string> {
  const errors = validateProduct(draft);
  if (Object.keys(errors).length) throw new ValidationError(errors);
  const now = nowIso();
  const id = newId();
  const priceHistory = draft.priceHistory.length || draft.price.value === null ? draft.priceHistory : [{ date: now, price: draft.price.value, status: draft.price.status }];
  await db.transaction('rw', db.products, db.history, async () => {
    await db.products.add({ ...draft, name: draft.name.trim(), priceHistory, id, createdAt: now, updatedAt: now });
    await log(db, { kind: 'product', module, query: draft.name.trim(), detail: 'created', refId: id });
  });
  return id;
}

/** Update a product. A changed price is appended to its price history (with its data status). */
export async function updateProduct(db: AffiliateDb, id: string, patch: Partial<ProductDraft>): Promise<void> {
  await db.transaction('rw', db.products, db.history, async () => {
    const cur = await db.products.get(id);
    if (!cur) throw new Error('notFound');
    const next: Product = { ...cur, ...patch, id, updatedAt: nowIso() };
    const errors = validateProduct(next);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    if (patch.price && patch.price.value !== null && (patch.price.value !== cur.price.value || patch.price.status !== cur.price.status)) {
      next.priceHistory = [...cur.priceHistory, { date: next.updatedAt, price: patch.price.value, status: patch.price.status }];
    }
    await db.products.put(next);
    await log(db, { kind: 'product', module: 'products', query: next.name, detail: 'updated', refId: id });
  });
}

export async function deleteProduct(db: AffiliateDb, id: string): Promise<void> {
  await db.transaction('rw', db.products, db.comparisons, db.history, async () => {
    const p = await db.products.get(id);
    await db.products.delete(id);
    await db.products.toCollection().modify((x) => {
      if (x.competitorIds.includes(id)) x.competitorIds = x.competitorIds.filter((c) => c !== id);
    });
    for (const c of await db.comparisons.toArray()) {
      if (!c.productIds.includes(id)) continue;
      const left = c.productIds.filter((x) => x !== id);
      if (left.length < 2) await db.comparisons.delete(c.id);
      else await db.comparisons.update(c.id, { productIds: left });
    }
    if (p) await log(db, { kind: 'product', module: 'products', query: p.name, detail: 'deleted', refId: id });
  });
}

/** Import drafts; a draft whose URL is already in the database is skipped (no duplicates). */
export async function importDrafts(db: AffiliateDb, drafts: ProductDraft[]): Promise<{ added: number; duplicates: number }> {
  let added = 0, duplicates = 0;
  await db.transaction('rw', db.products, db.history, async () => {
    const urls = new Set((await db.products.toArray()).map((p) => p.url).filter(Boolean));
    const now = nowIso();
    for (const d of drafts) {
      if (d.url && urls.has(d.url)) { duplicates++; continue; }
      if (Object.keys(validateProduct(d)).length) continue;
      if (d.url) urls.add(d.url);
      await db.products.add({ ...d, id: newId(), createdAt: now, updatedAt: now });
      added++;
    }
    await log(db, { kind: 'import', module: 'export', query: 'CSV', detail: `added ${added}, duplicates ${duplicates}` });
  });
  return { added, duplicates };
}

export async function getSettings(db: AffiliateDb): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await db.settings.get('settings')) ?? {}) };
}

export async function saveSettings(db: AffiliateDb, patch: Partial<Settings>): Promise<void> {
  await db.settings.put({ ...(await getSettings(db)), ...patch, id: 'settings' });
}

export function reportRow(p: Product): ReportRow {
  const s = scoreProduct(p);
  return {
    productId: p.id, name: p.name, category: p.category, marketplace: p.marketplace, url: p.url, price: p.price, commissionPct: p.commissionPct,
    perSale: commissionPerSale(p.price, p.commissionPct), trend: p.trend, competition: p.competition, targetAudience: p.targetAudience,
    videoPotential: p.videoPotential, score: s.total, confidence: s.confidence, source: p.sources[0]?.url ?? p.url, researchDate: p.researchDate,
  };
}

/** Rank products by score (ties: higher confidence, then newer research). */
export function rankProducts(products: Product[], minConfidence = 0): Product[] {
  return products
    .map((p) => ({ p, s: scoreProduct(p) }))
    .filter((x) => x.s.confidence >= minConfidence && x.p.watchStatus !== 'rejected')
    .sort((a, b) => b.s.total - a.s.total || b.s.confidence - a.s.confidence || b.p.researchDate.localeCompare(a.p.researchDate))
    .map((x) => x.p);
}

export async function saveReport(db: AffiliateDb, kind: ReportKind, title: string, products: Product[], summary: string): Promise<string> {
  const id = newId();
  await db.transaction('rw', db.reports, db.history, async () => {
    await db.reports.add({ id, kind, title, createdAt: nowIso(), rows: products.map(reportRow), summary });
    await log(db, { kind: 'report', module: 'report', query: title, detail: `${products.length} products`, refId: id });
  });
  return id;
}

export async function saveComparison(db: AffiliateDb, name: string, productIds: string[]): Promise<string> {
  if (productIds.length < 2) throw new ValidationError({ productIds: 'atLeastTwo' });
  const id = newId();
  const c: Comparison = { id, name: name.trim() || 'Comparison', productIds, createdAt: nowIso() };
  await db.transaction('rw', db.comparisons, db.history, async () => {
    await db.comparisons.add(c);
    await log(db, { kind: 'comparison', module: 'watchlist', query: c.name, detail: `${productIds.length} products`, refId: id });
  });
  return id;
}

// ─── Backup & restore ──────────────────────────────────────────────────────

export const BACKUP_APP = 'qhaze-affiliate-intelligence';
export interface Backup {
  app: typeof BACKUP_APP;
  schema: 1;
  exportedAt: string;
  data: { products: Product[]; history: HistoryEntry[]; reports: Report[]; comparisons: Comparison[]; settings: Settings[] };
}

export async function exportBackup(db: AffiliateDb): Promise<Backup> {
  return {
    app: BACKUP_APP, schema: 1, exportedAt: nowIso(),
    data: { products: await db.products.toArray(), history: await db.history.toArray(), reports: await db.reports.toArray(), comparisons: await db.comparisons.toArray(), settings: await db.settings.toArray() },
  };
}

/** Validate a backup file before anything is changed. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('invalidJson');
  }
  const b = raw as Partial<Backup>;
  if (!b || b.app !== BACKUP_APP || b.schema !== 1 || !b.data) throw new Error('notABackup');
  for (const k of ['products', 'history', 'reports', 'comparisons', 'settings'] as const) if (!Array.isArray(b.data[k])) throw new Error('notABackup');
  for (const p of b.data.products) if (typeof p?.id !== 'string' || typeof p.name !== 'string' || !p.price || !p.commissionPct) throw new Error('corruptProducts');
  return b as Backup;
}

/** Replace all data with the backup, atomically (all or nothing). */
export async function restoreBackup(db: AffiliateDb, b: Backup): Promise<void> {
  await db.transaction('rw', [db.products, db.history, db.reports, db.comparisons, db.settings], async () => {
    await Promise.all([db.products.clear(), db.history.clear(), db.reports.clear(), db.comparisons.clear(), db.settings.clear()]);
    await db.products.bulkAdd(b.data.products);
    await db.history.bulkAdd(b.data.history);
    await db.reports.bulkAdd(b.data.reports);
    await db.comparisons.bulkAdd(b.data.comparisons);
    await db.settings.bulkAdd(b.data.settings);
  });
}

export async function resetAll(db: AffiliateDb): Promise<void> {
  await db.transaction('rw', [db.products, db.history, db.reports, db.comparisons, db.settings], async () => {
    await Promise.all([db.products.clear(), db.history.clear(), db.reports.clear(), db.comparisons.clear(), db.settings.clear()]);
  });
}
