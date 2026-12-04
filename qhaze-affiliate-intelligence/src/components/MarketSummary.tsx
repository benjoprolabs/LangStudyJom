import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { categoryLabel } from '@/lib/categories';
import { PRICE_BANDS } from '@/lib/money';
import { overview } from '@/lib/stats';
import { TREND_STATUSES, type Product } from '@/lib/types';
import { BarList, useMoney } from './ui';

export function marketSummaryText(products: Product[], t: ReturnType<typeof useI18n>['t']) {
  const o = overview(products);
  return t('rp.summaryText', { n: o.total, c: o.categories, t: o.trending, h: o.highCommission, s: o.avgScore });
}

/** Full market report body: aggregates of the user's own research. */
export function MarketSummary({ products }: { products: Product[] }) {
  const { t, lang } = useI18n();
  const money = useMoney();
  const o = overview(products);
  return (
    <div className="space-y-4" data-testid="market-summary">
      <section className="card card-pad">
        <h2 className="h-section mb-2">{t('rp.summary')}</h2>
        <p className="text-sm">{marketSummaryText(products, t)}</p>
        <p className="mt-1 text-sm text-muted">{t('dash.avgPrice')}: {money(o.avgPrice)} · {t('dash.potential')}: {money(o.avgPerSale)} ({t('status.ESTIMATED')})</p>
      </section>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <section className="card card-pad"><h3 className="h-section mb-3">{t('dash.byCategory')}</h3><BarList items={[...o.byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: categoryLabel(k, lang), value: v }))} /></section>
        <section className="card card-pad"><h3 className="h-section mb-3">{t('rp.byMarketplace')}</h3><BarList items={[...o.byMarketplace.entries()].map(([k, v]) => ({ label: t(`mk.${k}` as StringKey), value: v }))} /></section>
        <section className="card card-pad"><h3 className="h-section mb-3">{t('dash.byTrend')}</h3><BarList items={TREND_STATUSES.map((s) => ({ label: t(`trend.${s}` as StringKey), value: o.byTrend.get(s) ?? 0 }))} /></section>
        <section className="card card-pad"><h3 className="h-section mb-3">{t('dash.byBand')}</h3><BarList items={PRICE_BANDS.map((b) => ({ label: t(`band.${b.key}` as StringKey), value: o.byBand.get(b.key) ?? 0 }))} /></section>
      </div>
    </div>
  );
}
