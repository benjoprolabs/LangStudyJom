import { calculateProfit, commissionPerSale, formatMoney, formatSignedMoney, hypotheticalEarnings, priceBand, validateProfit } from './money';
import { scoreProduct } from './scoring';
import { parseProductUrl } from './url';
import { importProducts, parseCsv, parseNumber, productsCsv, toCsv } from './csv';
import { parseCommand } from './commands';
import { generateContent } from './content';
import { researchLinks } from './research';
import { blankProduct } from './testkit';

describe('price bands', () => {
  it.each([[1, 'ultra'], [10, 'ultra'], [10.5, 'budget'], [30, 'budget'], [31, 'affordable'], [60, 'affordable'], [61, 'mid'], [150, 'mid'], [151, 'premium'], [2000, 'premium']])('RM%s → %s', (p, b) => {
    expect(priceBand(p)).toBe(b);
  });
  it('no band for missing or invalid prices', () => {
    expect(priceBand(null)).toBeNull();
    expect(priceBand(0)).toBeNull();
    expect(priceBand(Number.NaN)).toBeNull();
  });
});

describe('commission', () => {
  it('= price × percentage, labelled ESTIMATED, unavailable when an input is missing', () => {
    expect(commissionPerSale({ value: 49.9, status: 'VERIFIED' }, { value: 12, status: 'VERIFIED' })).toEqual({ value: 5.99, status: 'ESTIMATED' });
    expect(commissionPerSale({ value: 49.9, status: 'VERIFIED' }, { value: null, status: 'UNAVAILABLE' })).toEqual({ value: null, status: 'UNAVAILABLE' });
  });
  it('hypothetical earnings for 10, 50, 100 and 500 sales', () => {
    expect(hypotheticalEarnings(5.99)).toEqual([{ sales: 10, earnings: 59.9 }, { sales: 50, earnings: 299.5 }, { sales: 100, earnings: 599 }, { sales: 500, earnings: 2995 }]);
    expect(hypotheticalEarnings(null).every((x) => x.earnings === null)).toBe(true);
  });
  it('profit calculator projects from assumptions and validates input', () => {
    const r = calculateProfit({ price: 30, commissionPct: 10, targetSales: 100, dailyVideos: 3, viewsPerVideo: 1000, conversionRate: 0.5, days: 30 });
    expect(r).toEqual({ perSale: 3, targetEarnings: 300, dailyViews: 3000, dailySales: 15, periodSales: 450, periodEarnings: 1350, daysToTarget: 7 });
    expect(calculateProfit({ price: 30, commissionPct: 10, targetSales: 100, dailyVideos: 0, viewsPerVideo: 1000, conversionRate: 1, days: 30 }).daysToTarget).toBeNull();
    expect(validateProfit({ price: -1, commissionPct: 120, targetSales: 1, dailyVideos: 1, viewsPerVideo: 1, conversionRate: 1, days: 0 })).toEqual({ price: 'nonNegative', commissionPct: 'tooLarge', days: 'days' });
  });
  it('formats ringgit', () => {
    expect(formatMoney(1299.9)).toBe('RM1,299.90');
    expect(formatMoney(null)).toBe('—');
    expect(formatMoney(10, 'SGD', 0.3, 'en')).toBe('SGD 3.00');
    expect([formatSignedMoney(-4), formatSignedMoney(5.1), formatSignedMoney(0)]).toEqual(['-RM4.00', '+RM5.10', 'RM0.00']);
  });
});

describe('opportunity score', () => {
  it('a product with no data scores 0 with 0% confidence — nothing is assumed', () => {
    const s = scoreProduct(blankProduct());
    expect(s.total).toBe(0);
    expect(s.confidence).toBe(0);
    expect(s.parts.every((p) => p.status === 'UNAVAILABLE')).toBe(true);
    expect(s.parts.reduce((n, p) => n + p.max, 0)).toBe(100);
  });
  it('uses recorded facts first and researcher ratings as estimates', () => {
    const p = blankProduct({
      price: { value: 39.9, status: 'VERIFIED' }, commissionPct: { value: 12, status: 'VERIFIED' }, soldCount: { value: 2500, status: 'VERIFIED' },
      trend: 'rising', competition: 'medium', videoPotential: 5, repeatPurchase: 3,
    });
    const s = scoreProduct(p);
    const byKey = Object.fromEntries(s.parts.map((x) => [x.key, x]));
    expect(byKey.demand).toMatchObject({ points: 16, basis: 'sold', status: 'VERIFIED' });
    expect(byKey.commission).toMatchObject({ points: 16, basis: 'pct', status: 'VERIFIED' });
    expect(byKey.pricing).toMatchObject({ points: 15, basis: 'affordable' });
    expect(byKey.viral).toMatchObject({ points: 12, basis: 'trend', status: 'ESTIMATED' });
    expect(byKey.competition).toMatchObject({ points: 6, status: 'ESTIMATED' });
    expect(byKey.video!.points).toBe(10);
    expect(byKey.repeat!.points).toBe(6);
    expect(s.total).toBe(81);
    expect(s.confidence).toBe(100);
  });
  it('a high RM-per-sale can outscore a low percentage on premium items', () => {
    const s = scoreProduct(blankProduct({ price: { value: 900, status: 'UNVERIFIED' }, commissionPct: { value: 3, status: 'UNVERIFIED' } }));
    expect(s.parts.find((x) => x.key === 'commission')).toMatchObject({ points: 20, basis: 'perSale', status: 'UNVERIFIED' });
    expect(s.parts.find((x) => x.key === 'pricing')!.points).toBe(5);
  });
});

describe('product URLs', () => {
  it('Shopee name-i.shop.item, with tracking removed', () => {
    expect(parseProductUrl('https://shopee.com.my/Botol-Air-Sukan-1L-i.12345.67890?sp_atk=abc&xptdk=1&color=red')).toEqual({
      marketplace: 'shopee', url: 'https://shopee.com.my/Botol-Air-Sukan-1L-i.12345.67890?color=red', shopId: '12345', productId: '67890', suggestedName: 'Botol Air Sukan 1L',
    });
    expect(parseProductUrl('https://shopee.com.my/product/111/222')).toMatchObject({ shopId: '111', productId: '222', suggestedName: null });
  });
  it('TikTok Shop and Lazada', () => {
    expect(parseProductUrl('https://shop.tiktok.com/view/product/1729384756?region=MY')).toMatchObject({ marketplace: 'tiktok', productId: '1729384756' });
    expect(parseProductUrl('https://www.tiktok.com/shop/pdp/portable-blender-500ml/1730000000001')).toMatchObject({ marketplace: 'tiktok', productId: '1730000000001', suggestedName: 'portable blender 500ml' });
    expect(parseProductUrl('https://www.lazada.com.my/products/xiaomi-power-bank-20000mah-i3456789-s987654.html')).toMatchObject({ marketplace: 'lazada', productId: '3456789', suggestedName: 'xiaomi power bank 20000mah' });
  });
  it('rejects non-URLs and non-http schemes', () => {
    expect(parseProductUrl('not a url')).toBeNull();
    expect(parseProductUrl('javascript:alert(1)')).toBeNull();
    expect(parseProductUrl('https://example.com/x')?.marketplace).toBe('other');
  });
});

describe('CSV', () => {
  it('parses quotes, commas, embedded newlines and BOM', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","he said ""hi""\nok"\n')).toEqual([['a', 'b'], ['x, y', 'he said "hi"\nok']]);
  });
  it('writes CSV safely (quotes, formula injection)', () => {
    expect(toCsv(['a'], [['=SUM(A1)'], ['x,y'], [-5]])).toBe('﻿a\r\n\'=SUM(A1)\r\n"x,y"\r\n-5\r\n');
  });
  it('parses RM, %, k and thousands separators', () => {
    expect(parseNumber('RM1,299.90')).toBe(1299.9);
    expect(parseNumber('12.5%')).toBe(12.5);
    expect(parseNumber('10k+')).toBe(10000);
    expect(parseNumber('')).toBeNull();
    expect(Number.isNaN(parseNumber('abc'))).toBe(true);
  });
  it('imports products as UNVERIFIED unless a status is given, and reports row errors', () => {
    const csv = 'Nama,Harga,commission_pct,commission_status,marketplace,category,url,sold\nBotol,RM19.90,10%,VERIFIED,Shopee,travel,https://shopee.com.my/x,1.2k\n,5,,,,,,\nBeg,abc,5,,tiktok,Fashion & Clothing,ftp://x,\n';
    const r = importProducts(csv, '2026-12-04T00:00:00.000Z');
    expect(r.products).toHaveLength(2);
    expect(r.products[0]).toMatchObject({ name: 'Botol', marketplace: 'shopee', category: 'travel', price: { value: 19.9, status: 'UNVERIFIED' }, commissionPct: { value: 10, status: 'VERIFIED' }, soldCount: { value: 1200, status: 'UNVERIFIED' }, origin: 'csv' });
    expect(r.products[0]!.priceHistory).toHaveLength(1);
    expect(r.products[1]).toMatchObject({ name: 'Beg', marketplace: 'tiktok', category: 'fashion', price: { value: null, status: 'UNAVAILABLE' }, url: '' });
    expect(r.errors.map((e) => `${e.row}:${e.field}:${e.message}`)).toEqual(['3:name:required', '4:url:invalidUrl', '4:price:invalidNumber']);
    expect(importProducts('a,b\n1,2', 'x').errors[0]!.message).toBe('missingNameColumn');
  });
  it('round-trips export → import', () => {
    const p = blankProduct({ name: 'Serum "Glow", 30ml', category: 'beauty', price: { value: 45, status: 'VERIFIED' }, commissionPct: { value: 8, status: 'ESTIMATED' }, trend: 'rising', demand: 4 });
    const back = importProducts(productsCsv([p]), 'x').products[0]!;
    expect(back).toMatchObject({ name: 'Serum "Glow", 30ml', category: 'beauty', price: { value: 45, status: 'VERIFIED' }, commissionPct: { value: 8, status: 'ESTIMATED' }, trend: 'rising', demand: 4 });
  });
});

describe('commands', () => {
  it.each([
    ['/daily', '/report'], ['/top20', '/report'], ['/report', '/report?kind=market'], ['/viral', '/trends?status=viral'], ['/evergreen', '/trends?status=evergreen'],
    ['/cheap', '/price?max=30'], ['/highcommission', '/commission'], ['/niche kucing', '/hunter?q=kucing'], ['/tiktok air fryer', '/research/tiktok?q=air+fryer'],
    ['/shopee', '/research/shopee'], ['/compare', '/watchlist?tab=compare'], ['/profit RM49.90 12%', '/profit?price=49.90&pct=12'], ['/content serum', '/content?q=serum'],
  ])('%s → %s', (input, route) => {
    expect(parseCommand(input)?.route).toBe(route);
  });
  it('unknown commands and plain text are not commands', () => {
    expect(parseCommand('/unknown')).toBeNull();
    expect(parseCommand('daily')).toBeNull();
  });
});

describe('content studio', () => {
  it('uses only supplied facts and marks missing ones as placeholders', () => {
    const c = generateContent({ name: 'Botol Air 1L', category: 'travel', price: 19.9, audience: '', problem: 'Lupa minum air', benefit: 'Penanda masa pada botol', feature: 'penanda masa', tone: 'casual', lang: 'ms' });
    expect(c.missing).toEqual(['audience']);
    expect(c.hooks).toHaveLength(5);
    expect(c.script15.join(' ')).toContain('penanda masa');
    expect(c.script30.join(' ')).toContain('RM19.90');
    expect(c.hooks[0]).toContain('[sasaran pembeli]');
    expect(c.hashtags).toContain('#botolair1l');
    const all = JSON.stringify(c).toLowerCase();
    for (const fake of ['saya dah guna', 'i used it', 'terjual', 'sold out', 'testimoni:']) expect(all).not.toContain(fake);
  });
  it('English output', () => {
    expect(generateContent({ name: '', category: '', price: null, audience: '', problem: '', benefit: '', feature: '', tone: 'professional', lang: 'en' }).hooks[1]).toBe('3 seconds to see why people search for [product name].');
  });
});

describe('research links', () => {
  it('builds public search, trend and review links; nothing for an empty query', () => {
    const l = researchLinks('air fryer', 'shopee');
    expect(l.map((x) => x.id)).toEqual(['shopee-search', 'google', 'google-reviews', 'trends']);
    expect(l[0]!.url).toBe('https://shopee.com.my/search?keyword=air%20fryer');
    expect(l[1]!.url).toContain('site%3Ashopee.com.my');
    expect(researchLinks('  ', 'all')).toEqual([]);
    expect(researchLinks('kopi', 'all').map((x) => x.id)).toContain('creative-center');
  });
});
