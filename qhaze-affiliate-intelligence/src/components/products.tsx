import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Search, Star } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { CATEGORIES, categoryLabel } from '@/lib/categories';
import { commissionPerSale, PRICE_BANDS, priceBand, type PriceBand } from '@/lib/money';
import { scoreProduct } from '@/lib/scoring';
import { MARKETPLACES, TREND_STATUSES, type Marketplace, type Product, type TrendStatus } from '@/lib/types';
import { db } from '@/db/database';
import { updateProduct } from '@/db/repo';
import { CompetitionBadge, cx, FactValue, MarketplaceBadge, ScoreRing, TrendBadge, useMoney, useToast } from './ui';

export type SortKey = 'score' | 'price' | 'commission' | 'perSale' | 'date' | 'name';

export interface BrowserFilters {
  q: string;
  category: string;
  marketplace: Marketplace | '';
  trend: TrendStatus | '';
  band: PriceBand | '';
  sort: SortKey;
  dir: 'asc' | 'desc';
}

export const DEFAULT_FILTERS: BrowserFilters = { q: '', category: '', marketplace: '', trend: '', band: '', sort: 'score', dir: 'desc' };

export function applyFilters(products: Product[], f: BrowserFilters): Product[] {
  const q = f.q.trim().toLowerCase();
  const scored = products
    .filter((p) => !q || [p.name, p.niche, p.sellerName, p.targetAudience, p.notes].some((x) => x.toLowerCase().includes(q)))
    .filter((p) => !f.category || p.category === f.category)
    .filter((p) => !f.marketplace || p.marketplace === f.marketplace)
    .filter((p) => !f.trend || p.trend === f.trend)
    .filter((p) => !f.band || priceBand(p.price.value) === f.band)
    .map((p) => ({ p, score: scoreProduct(p).total, perSale: commissionPerSale(p.price, p.commissionPct).value }));
  const val = (x: (typeof scored)[number]): number | string | null => {
    switch (f.sort) {
      case 'score': return x.score;
      case 'price': return x.p.price.value;
      case 'commission': return x.p.commissionPct.value;
      case 'perSale': return x.perSale;
      case 'date': return x.p.researchDate;
      case 'name': return x.p.name.toLowerCase();
    }
  };
  const sign = f.dir === 'asc' ? 1 : -1;
  return scored
    .sort((a, b) => {
      const va = val(a), vb = val(b);
      if (va === null && vb === null) return 0;
      if (va === null) return 1; // missing values always last
      if (vb === null) return -1;
      return (va < vb ? -1 : va > vb ? 1 : 0) * sign;
    })
    .map((x) => x.p);
}

export function SaveToggle({ p }: { p: Product }) {
  const { t } = useI18n();
  const toast = useToast();
  return (
    <button
      type="button"
      className={cx('grid h-9 w-9 place-items-center rounded-lg border transition-colors', p.saved ? 'border-warning/50 bg-warning/10 text-warning' : 'border-border text-muted hover:text-fg')}
      aria-pressed={p.saved}
      aria-label={p.saved ? t('c.removeWatch') : t('c.unsaved')}
      title={p.saved ? t('c.removeWatch') : t('c.unsaved')}
      data-testid="save-toggle"
      onClick={async () => {
        try {
          await updateProduct(db, p.id, { saved: !p.saved, watchStatus: !p.saved ? (p.watchStatus ?? 'watching') : p.watchStatus });
        } catch {
          toast(t('c.errorGeneric'), 'error');
        }
      }}
    >
      <Star className={cx('h-4 w-4', p.saved && 'fill-current')} />
    </button>
  );
}

function FilterSelect<V extends string>({ label, value, onChange, options }: { label: string; value: V | ''; onChange: (v: V | '') => void; options: { value: V; label: string }[] }) {
  const { t } = useI18n();
  return (
    <label className="min-w-0">
      <span className="sr-only">{label}</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value as V | '')} aria-label={label}>
        <option value="">{label}: {t('c.all')}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

/** Search, filter, sort and list products: a table on wide screens, compact cards on phones. */
export function ProductBrowser({ products, initial, hide = [], empty, testId = 'product-browser', rowExtra }: {
  products: Product[];
  initial?: Partial<BrowserFilters>;
  hide?: (keyof BrowserFilters)[];
  empty?: ReactNode;
  testId?: string;
  rowExtra?: (p: Product) => ReactNode;
}) {
  const { t, lang } = useI18n();
  const [f, setF] = useState<BrowserFilters>({ ...DEFAULT_FILTERS, ...initial });
  const set = <K extends keyof BrowserFilters>(k: K, v: BrowserFilters[K]) => setF((x) => ({ ...x, [k]: v }));
  const list = useMemo(() => applyFilters(products, f), [products, f]);
  const money = useMoney();
  const customCats = [...new Set(products.map((p) => p.category).filter((c) => c && !CATEGORIES.some((x) => x.key === c)))];
  const filtered = list.length !== products.length;

  return (
    <section data-testid={testId}>
      <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 no-print">
        {!hide.includes('q') && (
          <label className="relative sm:col-span-2 lg:col-span-2">
            <span className="sr-only">{t('c.search')}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-9" placeholder={t('pl.searchPlaceholder')} value={f.q} onChange={(e) => set('q', e.target.value)} data-testid="filter-q" />
          </label>
        )}
        {!hide.includes('category') && (
          <FilterSelect label={t('f.category')} value={f.category} onChange={(v) => set('category', v)}
            options={[...CATEGORIES.map((c) => ({ value: c.key, label: c[lang] })), ...customCats.map((c) => ({ value: c, label: c }))]} />
        )}
        {!hide.includes('marketplace') && <FilterSelect label={t('f.marketplace')} value={f.marketplace} onChange={(v) => set('marketplace', v)} options={MARKETPLACES.map((m) => ({ value: m, label: t(`mk.${m}` as StringKey) }))} />}
        {!hide.includes('trend') && <FilterSelect label={t('f.trend')} value={f.trend} onChange={(v) => set('trend', v)} options={TREND_STATUSES.map((s) => ({ value: s, label: t(`trend.${s}` as StringKey) }))} />}
        {!hide.includes('band') && <FilterSelect label={t('f.price')} value={f.band} onChange={(v) => set('band', v)} options={PRICE_BANDS.map((b) => ({ value: b.key, label: t(`band.${b.key}` as StringKey) }))} />}
        <div className="flex gap-2">
          <select className="input" aria-label={t('c.sortBy')} value={f.sort} onChange={(e) => set('sort', e.target.value as SortKey)} data-testid="sort">
            {(['score', 'perSale', 'commission', 'price', 'date', 'name'] as SortKey[]).map((k) => <option key={k} value={k}>{t('c.sortBy')}: {t(`pl.sort.${k}` as StringKey)}</option>)}
          </select>
          <button type="button" className="btn-secondary px-2.5" onClick={() => set('dir', f.dir === 'asc' ? 'desc' : 'asc')} aria-label={t(f.dir === 'asc' ? 'pl.dir.asc' : 'pl.dir.desc')} title={t(f.dir === 'asc' ? 'pl.dir.asc' : 'pl.dir.desc')} data-testid="sort-dir">
            {f.dir === 'asc' ? '↑' : '↓'}
          </button>
        </div>
      </div>
      <div className="mb-2 flex items-center justify-between text-xs text-muted no-print">
        <span data-testid="result-count">{t('c.results', { n: list.length })}</span>
        {filtered && <button type="button" className="link" onClick={() => setF({ ...DEFAULT_FILTERS, ...initial })}>{t('c.clearFilters')}</button>}
      </div>

      {!list.length ? (
        empty ?? <p className="card card-pad text-sm text-muted" data-testid="no-results">{t('pl.empty')}</p>
      ) : (
        <>
          <div className="card hidden overflow-x-auto md:block">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('f.score')}</th><th>{t('c.product')}</th><th>{t('f.price')}</th><th>{t('f.commissionPct')}</th><th>{t('f.perSale')}</th><th>{t('f.trend')}</th><th>{t('f.competition')}</th><th className="sr-only">★</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const s = scoreProduct(p);
                  const ps = commissionPerSale(p.price, p.commissionPct);
                  return (
                    <tr key={p.id} data-testid="product-row" data-name={p.name}>
                      <td><ScoreRing score={s.total} size={40} confidence={s.confidence} /></td>
                      <td className="min-w-[220px]">
                        <Link to={`/products/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <MarketplaceBadge m={p.marketplace} />
                          <span>{categoryLabel(p.category, lang)}</span>
                          {rowExtra?.(p)}
                        </div>
                      </td>
                      <td><FactValue fact={p.price} kind="money" /></td>
                      <td><FactValue fact={p.commissionPct} kind="pct" /></td>
                      <td className="num">{ps.value === null ? '—' : money(ps.value)}</td>
                      <td><TrendBadge trend={p.trend} /></td>
                      <td><CompetitionBadge level={p.competition} /></td>
                      <td><SaveToggle p={p} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 md:hidden">
            {list.map((p) => {
              const s = scoreProduct(p);
              const ps = commissionPerSale(p.price, p.commissionPct);
              return (
                <li key={p.id} className="card p-3" data-testid="product-card" data-name={p.name}>
                  <div className="flex items-start gap-3">
                    <ScoreRing score={s.total} size={44} confidence={s.confidence} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/products/${p.id}`} className="line-clamp-2 font-medium leading-snug">{p.name}</Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        <MarketplaceBadge m={p.marketplace} /> <TrendBadge trend={p.trend} /> {rowExtra?.(p)}
                      </div>
                    </div>
                    <SaveToggle p={p} />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div><dt className="text-muted">{t('f.price')}</dt><dd><FactValue fact={p.price} kind="money" /></dd></div>
                    <div><dt className="text-muted">{t('f.commissionPct')}</dt><dd><FactValue fact={p.commissionPct} kind="pct" /></dd></div>
                    <div><dt className="text-muted">{t('f.perSale')}</dt><dd className="num">{ps.value === null ? '—' : money(ps.value)}</dd></div>
                  </dl>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
