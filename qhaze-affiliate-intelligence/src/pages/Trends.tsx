import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Flame } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { categoryLabel } from '@/lib/categories';
import { formatDate, daysSince } from '@/lib/dates';
import { TREND_SOURCES } from '@/lib/research';
import { isTrending } from '@/lib/stats';
import { TREND_STATUSES, type Product, type TrendStatus } from '@/lib/types';
import { db } from '@/db/database';
import { updateProduct } from '@/db/repo';
import { useProducts } from '@/hooks/data';
import { ResearchLinksPanel } from '@/components/ResearchLinks';
import { cx, EmptyState, ExternalLink, Loading, MarketplaceBadge, PageHeader, TrendBadge, useToast } from '@/components/ui';

type Tab = 'viral' | TrendStatus;

function TrendEditor({ p }: { p: Product }) {
  const { t } = useI18n();
  const toast = useToast();
  const [trend, setTrend] = useState(p.trend);
  const [evidence, setEvidence] = useState(p.trendEvidence);
  const dirty = trend !== p.trend || evidence !== p.trendEvidence;
  return (
    <form className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr_auto]" onSubmit={async (e) => {
      e.preventDefault();
      await updateProduct(db, p.id, { trend, trendEvidence: evidence.trim(), researchDate: new Date().toISOString() });
      toast(t('pf.updated'));
    }}>
      <select className="input" value={trend} onChange={(e) => setTrend(e.target.value as TrendStatus)} aria-label={t('f.trend')} data-testid="trend-select">
        {TREND_STATUSES.map((s) => <option key={s} value={s}>{t(`trend.${s}` as StringKey)}</option>)}
      </select>
      <input className="input" value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder={t('f.trendEvidence')} aria-label={t('f.trendEvidence')} maxLength={1000} />
      <button type="submit" className="btn-secondary" disabled={!dirty} data-testid="trend-save">{t('tr.update')}</button>
    </form>
  );
}

export function TrendsPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const [qs, setQs] = useSearchParams();
  const tab = (qs.get('status') as Tab | null) ?? 'viral';
  const q = (qs.get('q') ?? '').toLowerCase();
  const counts = useMemo(() => {
    const m = new Map<Tab, number>([['viral', 0], ...TREND_STATUSES.map((s) => [s, 0] as [Tab, number])]);
    for (const p of products ?? []) { m.set(p.trend, (m.get(p.trend) ?? 0) + 1); if (isTrending(p)) m.set('viral', (m.get('viral') ?? 0) + 1); }
    return m;
  }, [products]);
  if (!products) return <Loading />;
  const list = products
    .filter((p) => (tab === 'viral' ? isTrending(p) : p.trend === tab))
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.niche.toLowerCase().includes(q))
    .sort((a, b) => (a.trend === 'exploding' ? -1 : 0) - (b.trend === 'exploding' ? -1 : 0) || b.researchDate.localeCompare(a.researchDate));
  const tabs: Tab[] = ['viral', ...TREND_STATUSES];
  return (
    <>
      <PageHeader title={t('tr.title')} subtitle={t('tr.help')} icon={<Flame className="h-6 w-6" />} />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {tabs.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={tab === s} data-testid={`trend-tab-${s}`}
            className={cx('chip shrink-0', tab === s && 'chip-on')} onClick={() => setQs((x) => { x.set('status', s); return x; })}>
            {s === 'viral' ? t('tr.viral') : t(`trend.${s}` as StringKey)} <span className="num font-mono">{counts.get(s) ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div>
          {list.length ? (
            <ul className="space-y-3" data-testid="trend-list">
              {list.map((p) => (
                <li key={p.id} className="card card-pad" data-testid="trend-item">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link to={`/products/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted"><MarketplaceBadge m={p.marketplace} /> {categoryLabel(p.category, lang)} · {t('tr.checked')} {formatDate(p.researchDate, lang)} ({daysSince(p.researchDate)}d)</div>
                    </div>
                    <TrendBadge trend={p.trend} />
                  </div>
                  <div className="mt-2 text-sm">
                    <span className="text-muted">{t('tr.evidence')}: </span>
                    {p.trendEvidence ? <span>{p.trendEvidence}</span> : <span className="text-warning">{t('tr.noEvidence')}</span>}
                  </div>
                  {p.sources.length > 0 && <div className="mt-1 flex flex-wrap gap-3 text-xs">{p.sources.map((s, i) => <ExternalLink key={i} href={s.url}>{s.title || new URL(s.url).hostname}</ExternalLink>)}</div>}
                  <TrendEditor key={p.updatedAt} p={p} />
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={<Flame className="h-6 w-6" />} title={t('tr.empty')} action={<Link to="/products" className="btn-secondary">{t('nav.products')}</Link>} />}
        </div>
        <aside className="space-y-5">
          <ResearchLinksPanel marketplace="all" module="trends" kinds={['trend', 'search']} title={t('tr.researchTrend')} initialQuery={qs.get('q') ?? ''} />
          <section className="card card-pad">
            <h2 className="mb-2 font-semibold">{t('tr.sources')}</h2>
            <ul className="space-y-2 text-sm">{TREND_SOURCES.map((s) => <li key={s.id}><ExternalLink href={s.url}>{t((s.id === 'creativeCenter' ? 'links.creativeCenterSrc' : `links.${s.id}`) as StringKey)}</ExternalLink></li>)}</ul>
          </section>
        </aside>
      </div>
    </>
  );
}
