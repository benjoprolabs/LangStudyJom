import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, Boxes, ClipboardList, Flame, Link2, Percent, Star, Tag, Upload, Wallet } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { categoryLabel } from '@/lib/categories';
import { commissionPerSale, PRICE_BANDS } from '@/lib/money';
import { formatDate } from '@/lib/dates';
import { scoreProduct } from '@/lib/scoring';
import { overview } from '@/lib/stats';
import { TREND_STATUSES } from '@/lib/types';
import { db } from '@/db/database';
import { rankProducts } from '@/db/repo';
import { useProducts, useSettings } from '@/hooks/data';
import { BarList, EmptyState, Loading, MarketplaceBadge, PageHeader, ScoreRing, Stat, StatusBadge, TrendBadge, useMoney } from '@/components/ui';
import { AddFromUrl } from '@/components/AddFromUrl';

export function DashboardPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const reports = useLiveQuery(() => db.reports.orderBy('createdAt').reverse().limit(4).toArray(), []);
  const settings = useSettings();
  const money = useMoney();
  const navigate = useNavigate();
  if (!products || !reports) return <Loading />;

  if (!products.length) {
    return (
      <>
        <PageHeader title={t('dash.title')} subtitle={t('tagline')} icon={<BarChart3 className="h-6 w-6" />} />
        <EmptyState icon={<BarChart3 className="h-6 w-6" />} title={t('dash.empty.title')}
          body={<><p>{t('dash.empty.body')}</p><ol className="mt-4 space-y-1.5 text-left">{(['dash.empty.step1', 'dash.empty.step2', 'dash.empty.step3'] as const).map((k, i) => <li key={k}><span className="font-mono text-primary">{i + 1}.</span> {t(k)}</li>)}</ol></>}
          action={<><Link to="/research/tiktok" className="btn-primary">{t('nav.tiktok')}</Link><Link to="/research/shopee" className="btn-secondary">{t('nav.shopee')}</Link><Link to="/products/new" className="btn-secondary"><Link2 className="h-4 w-4" />{t('pl.add')}</Link><Link to="/export" className="btn-secondary"><Upload className="h-4 w-4" />{t('ex.import')}</Link></>} />
        <div className="mt-5"><AddFromUrl /></div>
      </>
    );
  }

  const o = overview(products);
  const top = rankProducts(products, settings.minConfidence).slice(0, 5);
  return (
    <>
      <PageHeader title={t('dash.title')} subtitle={t('dash.basis')} icon={<BarChart3 className="h-6 w-6" />}
        actions={<><Link to="/report" className="btn-primary"><ClipboardList className="h-4 w-4" />{t('nav.report')}</Link><Link to="/products/new" className="btn-secondary">{t('pl.add')}</Link></>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-testid="dashboard-stats">
        <Stat testId="stat-total" label={t('dash.total')} value={o.total} icon={<Boxes className="h-4 w-4" />} />
        <Stat testId="stat-trending" label={t('dash.trending')} value={o.trending} hint={t('dash.trendingHint')} icon={<Flame className="h-4 w-4" />} tone="warning" />
        <Stat testId="stat-highcomm" label={t('dash.highComm')} value={o.highCommission} hint={t('dash.highCommHint')} icon={<Percent className="h-4 w-4" />} tone="success" />
        <Stat testId="stat-avgprice" label={t('dash.avgPrice')} value={money(o.avgPrice)} hint={t('dash.avgPriceHint', { n: o.pricedCount })} icon={<Tag className="h-4 w-4" />} tone="accent" />
        <Stat testId="stat-potential" label={t('dash.potential')} value={money(o.avgPerSale)} hint={`${t('dash.potentialHint')} · ${t('status.ESTIMATED')}`} icon={<Wallet className="h-4 w-4" />} tone="accent" />
        <Stat testId="stat-saved" label={t('dash.saved')} value={o.saved} icon={<Star className="h-4 w-4" />} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="card card-pad" data-testid="top5">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{t('dash.top5')}</h2><Link to="/report" className="link text-xs">{t('cmd.top20')} →</Link></div>
          <ol className="divide-y divide-border/60">
            {top.map((p, i) => {
              const s = scoreProduct(p);
              const ps = commissionPerSale(p.price, p.commissionPct);
              return (
                <li key={p.id} className="flex items-center gap-3 py-3" data-testid="top5-item">
                  <span className="w-5 font-mono text-sm text-muted">{i + 1}</span>
                  <ScoreRing score={s.total} size={44} confidence={s.confidence} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/products/${p.id}`} className="line-clamp-1 font-medium hover:text-primary">{p.name}</Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted"><MarketplaceBadge m={p.marketplace} /> {categoryLabel(p.category, lang)} <TrendBadge trend={p.trend} /></div>
                  </div>
                  <div className="hidden text-right text-sm sm:block">
                    <p className="num font-mono">{ps.value === null ? '—' : money(ps.value)}</p>
                    <p className="text-[11px] text-muted">{t('f.perSale')}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
        <section className="card card-pad">
          <h2 className="mb-3 font-semibold">{t('dash.latestReports')}</h2>
          {reports.length ? (
            <ul className="space-y-2">
              {reports.map((r) => (
                <li key={r.id}><Link to={`/report?id=${r.id}`} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:border-primary/50"><span className="truncate">{r.title}</span><span className="shrink-0 text-xs text-muted">{formatDate(r.createdAt, lang)}</span></Link></li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">{t('dash.noReports')}</p>}
          <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">{(['VERIFIED', 'ESTIMATED', 'UNVERIFIED', 'UNAVAILABLE'] as const).map((s) => <StatusBadge key={s} status={s} />)}</div>
        </section>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-3">
        <section className="card card-pad"><h2 className="h-section mb-3">{t('dash.byCategory')}</h2>
          <BarList items={[...o.byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: categoryLabel(k, lang), value: v, onClick: k ? () => navigate(`/hunter?category=${encodeURIComponent(k)}`) : undefined }))} />
        </section>
        <section className="card card-pad"><h2 className="h-section mb-3">{t('dash.byTrend')}</h2>
          <BarList items={TREND_STATUSES.map((s) => ({ label: t(`trend.${s}` as StringKey), value: o.byTrend.get(s) ?? 0, onClick: () => navigate(`/trends?status=${s}`) }))} />
        </section>
        <section className="card card-pad"><h2 className="h-section mb-3">{t('dash.byBand')}</h2>
          <BarList items={PRICE_BANDS.map((b) => ({ label: t(`band.${b.key}` as StringKey), value: o.byBand.get(b.key) ?? 0, onClick: () => navigate(`/price?band=${b.key}`) }))} />
        </section>
      </div>
    </>
  );
}
