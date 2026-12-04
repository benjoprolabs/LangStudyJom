import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Percent } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { commissionPerSale, hypotheticalEarnings, SALES_TIERS } from '@/lib/money';
import { toCsv } from '@/lib/csv';
import { downloadText, fileStamp } from '@/lib/download';
import { MARKETPLACES, type Marketplace } from '@/lib/types';
import { useProducts } from '@/hooks/data';
import { Banner, EmptyState, FactValue, Loading, MarketplaceBadge, PageHeader, StatusBadge, useMoney } from '@/components/ui';

export function CommissionPage() {
  const { t } = useI18n();
  const products = useProducts();
  const money = useMoney();
  const [qs] = useSearchParams();
  const [minPct, setMinPct] = useState('');
  const [mk, setMk] = useState<Marketplace | ''>('');
  const [q, setQ] = useState(qs.get('q') ?? '');
  if (!products) return <Loading />;
  const min = Number(minPct) || 0;
  const rows = products
    .map((p) => ({ p, ps: commissionPerSale(p.price, p.commissionPct) }))
    .filter((x) => x.ps.value !== null)
    .filter((x) => (x.p.commissionPct.value ?? 0) >= min && (!mk || x.p.marketplace === mk) && (!q.trim() || x.p.name.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.ps.value! - a.ps.value!);
  const missing = products.filter((p) => commissionPerSale(p.price, p.commissionPct).value === null).length;
  const exportCsv = () => downloadText(`commission-${fileStamp()}.csv`, toCsv(
    ['name', 'marketplace', 'url', 'price', 'price_status', 'commission_pct', 'commission_status', 'est_rm_per_sale', ...SALES_TIERS.map((n) => `est_${n}_sales`)],
    rows.map(({ p, ps }) => [p.name, p.marketplace, p.url, p.price.value, p.price.status, p.commissionPct.value, p.commissionPct.status, ps.value, ...hypotheticalEarnings(ps.value).map((x) => x.earnings)]),
  ));
  return (
    <>
      <PageHeader title={t('co.title')} subtitle={t('co.help')} icon={<Percent className="h-6 w-6" />}
        actions={<button type="button" className="btn-secondary" onClick={exportCsv} disabled={!rows.length} data-testid="commission-csv">{t('c.exportCsv')}</button>} />
      <Banner tone="estimate">{t('c.estimateBanner')}</Banner>
      <div className="my-4 grid gap-2 sm:grid-cols-3">
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('pl.searchPlaceholder')} aria-label={t('c.search')} />
        <label><span className="sr-only">{t('co.minPct')}</span><input className="input" inputMode="decimal" value={minPct} onChange={(e) => setMinPct(e.target.value)} placeholder={t('co.minPct')} aria-label={t('co.minPct')} data-testid="min-pct" /></label>
        <select className="input" value={mk} onChange={(e) => setMk(e.target.value as Marketplace | '')} aria-label={t('f.marketplace')}>
          <option value="">{t('f.marketplace')}: {t('c.all')}</option>
          {MARKETPLACES.map((m) => <option key={m} value={m}>{t(`mk.${m}` as StringKey)}</option>)}
        </select>
      </div>
      {missing > 0 && <p className="mb-3 text-xs text-muted">{t('co.missing', { n: missing })}</p>}
      {!rows.length ? <EmptyState icon={<Percent className="h-6 w-6" />} title={t('pl.empty')} action={<Link to="/products/new" className="btn-secondary">{t('pl.add')}</Link>} /> : (
        <div className="card overflow-x-auto">
          <table className="tbl" data-testid="commission-table">
            <thead><tr><th>{t('c.product')}</th><th>{t('f.price')}</th><th>{t('f.commissionPct')}</th><th>{t('f.perSale')}</th>{SALES_TIERS.map((n) => <th key={n} className="text-right">{t('co.sales', { n })}</th>)}</tr></thead>
            <tbody>
              {rows.map(({ p, ps }) => (
                <tr key={p.id} data-testid="commission-row">
                  <td className="min-w-[200px]"><Link to={`/products/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link><div className="mt-1 flex items-center gap-1.5"><MarketplaceBadge m={p.marketplace} /><span className="text-[11px] text-muted">{t('co.verify')}:</span><StatusBadge status={p.commissionPct.status} /></div></td>
                  <td><FactValue fact={p.price} kind="money" /></td>
                  <td><FactValue fact={p.commissionPct} kind="pct" hideBadge /></td>
                  <td className="num font-mono font-semibold text-success" data-testid="row-per-sale">{money(ps.value)}</td>
                  {hypotheticalEarnings(ps.value).map((x) => <td key={x.sales} className="num text-right font-mono text-muted">{money(x.earnings)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
