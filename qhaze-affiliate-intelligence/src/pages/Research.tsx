import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { categoryLabel } from '@/lib/categories';
import { AFFILIATE_PORTALS } from '@/lib/research';
import type { Marketplace } from '@/lib/types';
import { useProducts } from '@/hooks/data';
import { ResearchLinksPanel } from '@/components/ResearchLinks';
import { AddFromUrl } from '@/components/AddFromUrl';
import { ProductBrowser } from '@/components/products';
import { Banner, BarList, EmptyState, ExternalLink, Loading, PageHeader, useMoney } from '@/components/ui';
import { NotFoundPage } from './NotFound';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function ResearchPage() {
  const { marketplace = '' } = useParams();
  const [qs] = useSearchParams();
  const { t, lang } = useI18n();
  const money = useMoney();
  const all = useProducts();
  if (!['tiktok', 'shopee', 'lazada'].includes(marketplace)) return <NotFoundPage />;
  const m = marketplace as Exclude<Marketplace, 'other'>;
  if (!all) return <Loading />;
  const products = all.filter((p) => p.marketplace === m);
  const prices = products.map((p) => p.price.value).filter((v): v is number => v !== null);
  const bySeller = new Map<string, { n: number; prices: number[] }>();
  for (const p of products) {
    const k = p.sellerName.trim() || t('rs.unknownSeller');
    const e = bySeller.get(k) ?? { n: 0, prices: [] };
    e.n++;
    if (p.price.value !== null) e.prices.push(p.price.value);
    bySeller.set(k, e);
  }
  const ratings = products.map((p) => p.rating.value).filter((v): v is number => v !== null);
  const reviews = products.reduce((n, p) => n + (p.reviewCount.value ?? 0), 0);
  const cats = new Map<string, number>();
  for (const p of products) cats.set(p.category, (cats.get(p.category) ?? 0) + 1);
  const portal = AFFILIATE_PORTALS.find((x) => x.marketplace === m)!;
  const name = t(`mk.${m}` as StringKey);

  return (
    <>
      <PageHeader title={t(`rs.title.${m}` as StringKey)} icon={<ShoppingBag className="h-6 w-6" />} />
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <ResearchLinksPanel key={`${m}-${qs.get('q') ?? ''}`} marketplace={m} module={m} initialQuery={qs.get('q') ?? ''} />
          <AddFromUrl />
        </div>
        <aside className="space-y-5">
          <section className="card card-pad text-sm">
            <h2 className="mb-1 font-semibold">{t('rs.tips')}</h2>
            <p className="text-muted">{t(`rs.tip.${m}` as StringKey)}</p>
            <p className="mt-3"><ExternalLink href={portal.url}>{t('rs.portal')}</ExternalLink></p>
          </section>
          <details className="card card-pad text-sm">
            <summary className="cursor-pointer font-medium">{t('rs.access')}</summary>
            <p className="mt-2 text-muted">{t('rs.accessBody')}</p>
          </details>
        </aside>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">{t('rs.productsHere', { m: name })}</h2>
      {!products.length ? (
        <EmptyState icon={<ShoppingBag className="h-6 w-6" />} title={t('rs.noData', { m: name })} action={<Link to={`/products/new?marketplace=${m}`} className="btn-primary">{t('pl.add')}</Link>} />
      ) : (
        <>
          <div className="mb-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <section className="card card-pad"><h3 className="h-section mb-3">{t('rs.categories')}</h3>
              <BarList items={[...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => ({ label: categoryLabel(k, lang), value: v }))} />
            </section>
            <section className="card card-pad" data-testid="price-compare"><h3 className="h-section mb-3">{t('rs.priceCompare')}</h3>
              {prices.length ? (
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between"><dt className="text-muted">{t('rs.lowest')}</dt><dd className="num">{money(Math.min(...prices))}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">{t('rs.average')}</dt><dd className="num">{money(avg(prices))}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted">{t('rs.highest')}</dt><dd className="num">{money(Math.max(...prices))}</dd></div>
                </dl>
              ) : <p className="text-sm text-muted">—</p>}
            </section>
            <section className="card card-pad"><h3 className="h-section mb-3">{t('rs.sellers')}</h3>
              <BarList items={[...bySeller.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([k, v]) => ({ label: k, value: v.n, hint: `${v.n} · ${money(avg(v.prices))}` }))} />
            </section>
            <section className="card card-pad"><h3 className="h-section mb-3">{t('rs.reviews')}</h3>
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">{t('rs.avgRating')}</dt><dd className="num">{ratings.length ? `${avg(ratings)!.toFixed(2)} ★` : '—'}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{t('rs.totalReviews')}</dt><dd className="num">{reviews.toLocaleString()}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">{t('rs.withComplaints')}</dt><dd className="num">{products.filter((p) => p.complaints.trim()).length}</dd></div>
              </dl>
            </section>
          </div>
          <Banner>{t('dash.basis')}</Banner>
          <div className="mt-4"><ProductBrowser products={products} hide={['marketplace']} /></div>
        </>
      )}
    </>
  );
}
