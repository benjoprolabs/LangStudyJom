import { overview } from './stats';
import { blankProduct } from './testkit';

it('overview figures come only from recorded data', () => {
  const o = overview([
    blankProduct({ id: 'a', category: 'pets', trend: 'rising', price: { value: 20, status: 'VERIFIED' }, commissionPct: { value: 10, status: 'VERIFIED' }, saved: true }),
    blankProduct({ id: 'b', category: 'pets', trend: 'stable', price: { value: 300, status: 'UNVERIFIED' }, commissionPct: { value: 4, status: 'UNVERIFIED' } }),
    blankProduct({ id: 'c', category: '' }),
  ]);
  expect(o).toMatchObject({ total: 3, trending: 1, highCommission: 2, pricedCount: 2, avgPrice: 160, perSaleCount: 2, avgPerSale: 7, saved: 1, categories: 1 });
  expect(o.byBand.get('budget')).toBe(1);
  expect(o.byBand.get('premium')).toBe(1);
  expect(overview([]).avgPrice).toBeNull();
});
