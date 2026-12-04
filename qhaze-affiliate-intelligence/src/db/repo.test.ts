import { AffiliateDb } from './database';
import { createProduct, deleteProduct, exportBackup, importDrafts, parseBackup, rankProducts, restoreBackup, saveComparison, saveReport, updateProduct, ValidationError } from './repo';
import { blankProduct } from '@/lib/testkit';
import type { ProductDraft } from './repo';

const draft = (over: Partial<ProductDraft> = {}): ProductDraft => {
  const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = blankProduct(over);
  return rest;
};
let n = 0;
const fresh = () => new AffiliateDb(`test-${++n}`);

describe('repositories', () => {
  it('validates, creates with price history, tracks price changes and logs history', async () => {
    const db = fresh();
    await expect(createProduct(db, draft({ name: ' ' }))).rejects.toBeInstanceOf(ValidationError);
    await expect(createProduct(db, draft({ name: 'X', commissionPct: { value: 150, status: 'UNVERIFIED' } }))).rejects.toMatchObject({ fields: { commissionPct: 'range' } });
    const id = await createProduct(db, draft({ name: 'Air fryer', price: { value: 199, status: 'VERIFIED' } }));
    await updateProduct(db, id, { price: { value: 179, status: 'VERIFIED' } });
    await updateProduct(db, id, { notes: 'no price change' });
    const p = (await db.products.get(id))!;
    expect(p.priceHistory.map((x) => x.price)).toEqual([199, 179]);
    expect((await db.history.toArray()).map((h) => h.detail).sort()).toEqual(['created', 'updated', 'updated']);
  });

  it('deleting a product removes it from competitors and comparisons', async () => {
    const db = fresh();
    const a = await createProduct(db, draft({ name: 'A' }));
    const b = await createProduct(db, draft({ name: 'B' }));
    const c = await createProduct(db, draft({ name: 'C' }));
    await updateProduct(db, a, { competitorIds: [b, c] });
    const two = await saveComparison(db, 'AB', [a, b]);
    const three = await saveComparison(db, 'ABC', [a, b, c]);
    await deleteProduct(db, b);
    expect((await db.products.get(a))!.competitorIds).toEqual([c]);
    expect(await db.comparisons.get(two)).toBeUndefined();
    expect((await db.comparisons.get(three))!.productIds).toEqual([a, c]);
    await expect(saveComparison(db, 'x', [a])).rejects.toBeInstanceOf(ValidationError);
  });

  it('imports without duplicating URLs', async () => {
    const db = fresh();
    await createProduct(db, draft({ name: 'A', url: 'https://shopee.com.my/a' }));
    const r = await importDrafts(db, [draft({ name: 'A again', url: 'https://shopee.com.my/a' }), draft({ name: 'B', url: 'https://shopee.com.my/b' }), draft({ name: 'B twice', url: 'https://shopee.com.my/b' })]);
    expect(r).toEqual({ added: 1, duplicates: 2 });
    expect(await db.products.count()).toBe(2);
  });

  it('ranks by score, excludes rejected and low-confidence products, and snapshots reports', async () => {
    const db = fresh();
    await createProduct(db, draft({ name: 'Strong', price: { value: 40, status: 'VERIFIED' }, commissionPct: { value: 12, status: 'VERIFIED' }, demand: 5 }));
    await createProduct(db, draft({ name: 'Weak', price: { value: 5, status: 'VERIFIED' } }));
    await createProduct(db, draft({ name: 'Rejected', price: { value: 40, status: 'VERIFIED' }, commissionPct: { value: 20, status: 'VERIFIED' }, watchStatus: 'rejected' }));
    const all = await db.products.toArray();
    expect(rankProducts(all).map((p) => p.name)).toEqual(['Strong', 'Weak']);
    expect(rankProducts(all, 50).map((p) => p.name)).toEqual(['Strong']);
    const id = await saveReport(db, 'top20', 'Top', rankProducts(all), '');
    const r = (await db.reports.get(id))!;
    expect(r.rows[0]).toMatchObject({ name: 'Strong', perSale: { value: 4.8, status: 'ESTIMATED' } });
  });

  it('backup → restore is lossless and invalid files change nothing', async () => {
    const db = fresh();
    await createProduct(db, draft({ name: 'Kept', price: { value: 10, status: 'VERIFIED' } }));
    const backup = await exportBackup(db);
    const text = JSON.stringify(backup);
    await createProduct(db, draft({ name: 'Added later' }));
    expect(() => parseBackup('{')).toThrow('invalidJson');
    expect(() => parseBackup('{"app":"other"}')).toThrow('notABackup');
    await restoreBackup(db, parseBackup(text));
    expect((await db.products.toArray()).map((p) => p.name)).toEqual(['Kept']);
    expect(await exportBackup(db)).toMatchObject({ data: backup.data });
  });
});
