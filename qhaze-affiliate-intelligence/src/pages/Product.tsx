import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Calculator, Pencil, Sparkles, Swords, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { categoryLabel } from '@/lib/categories';
import { commissionPerSale, hypotheticalEarnings } from '@/lib/money';
import { formatDate } from '@/lib/dates';
import { blankProduct } from '@/lib/testkit';
import { MARKETPLACES, type Marketplace, type Product } from '@/lib/types';
import { db } from '@/db/database';
import { deleteProduct, type ProductDraft } from '@/db/repo';
import { useProduct, useSettings } from '@/hooks/data';
import { ProductForm } from '@/components/ProductForm';
import { ScoreBreakdown } from '@/components/ScoreBreakdown';
import { SaveToggle } from '@/components/products';
import { Banner, CompetitionBadge, EmptyState, ExternalLink, FactValue, Loading, MarketplaceBadge, PageHeader, StatusBadge, TrendBadge, useConfirm, useMoney, useToast } from '@/components/ui';

const toDraft = ({ id: _i, createdAt: _c, updatedAt: _u, ...rest }: Product): ProductDraft => rest;

export function ProductPage() {
  const { id = '' } = useParams();
  const [qs] = useSearchParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const { t } = useI18n();
  const isNew = id === 'new';
  const editing = isNew || qs.get('edit') === '1';
  const product = useProduct(isNew ? undefined : id);

  const newDraft = useMemo(() => {
    const mk = qs.get('marketplace') as Marketplace | null;
    const url = qs.get('url') ?? '';
    return toDraft(blankProduct({
      name: qs.get('name') ?? '', url: /^https?:\/\//i.test(url) ? url : '', marketplace: mk && MARKETPLACES.includes(mk) ? mk : settings.defaultMarketplace,
      category: qs.get('category') ?? settings.defaultCategory, origin: url ? 'url' : 'manual', researchDate: new Date().toISOString(),
    }));
  }, [qs, settings.defaultMarketplace, settings.defaultCategory]);

  if (isNew) {
    return (
      <>
        <PageHeader title={t('pf.new')} />
        <ProductForm initial={newDraft} notice={qs.get('name') ? t('pf.fromUrl') : undefined} onDone={(nid) => navigate(`/products/${nid}`, { replace: true })} onCancel={() => navigate(-1)} />
      </>
    );
  }
  if (product === undefined) return <Loading />;
  if (product === null) return <EmptyState title={t('pf.notFound')} action={<Link className="btn-secondary" to="/products">{t('nav.products')}</Link>} />;
  if (editing) {
    return (
      <>
        <PageHeader title={t('pf.edit')} subtitle={product.name} />
        <ProductForm key={product.updatedAt} id={product.id} initial={toDraft(product)} onDone={() => navigate(`/products/${product.id}`, { replace: true })} onCancel={() => navigate(`/products/${product.id}`, { replace: true })} />
      </>
    );
  }
  return <ProductView p={product} />;
}

function ProductView({ p }: { p: Product }) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const money = useMoney();
  const perSale = commissionPerSale(p.price, p.commissionPct);
  const remove = async () => {
    if (!(await confirm(t('pf.deleteConfirm'), true))) return;
    await deleteProduct(db, p.id);
    toast(t('pf.deleted'));
    navigate('/products', { replace: true });
  };
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-start justify-between gap-3 border-b border-border/60 py-2 text-sm last:border-0"><dt className="text-muted">{label}</dt><dd className="text-right">{value}</dd></div>
  );
  return (
    <div data-testid="product-view">
      <PageHeader
        title={p.name}
        subtitle={<span className="flex flex-wrap items-center gap-2"><MarketplaceBadge m={p.marketplace} /> {categoryLabel(p.category, lang)}{p.niche && ` · ${p.niche}`} · {t('tr.checked')} {formatDate(p.researchDate, lang)}</span>}
        actions={<>
          <SaveToggle p={p} />
          <Link to={`/products/${p.id}?edit=1`} className="btn-secondary" data-testid="edit-product"><Pencil className="h-4 w-4" />{t('c.edit')}</Link>
          <Link to={`/content?product=${p.id}`} className="btn-secondary"><Sparkles className="h-4 w-4" />{t('nav.content')}</Link>
          <Link to={`/profit?product=${p.id}`} className="btn-secondary"><Calculator className="h-4 w-4" />{t('nav.profit')}</Link>
          <Link to={`/competitors?product=${p.id}`} className="btn-secondary"><Swords className="h-4 w-4" />{t('nav.competitors')}</Link>
          <button type="button" className="btn-danger" onClick={remove} data-testid="delete-product"><Trash2 className="h-4 w-4" />{t('c.delete')}</button>
        </>}
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <section className="card card-pad">
            <h2 className="h-section mb-2">{t('pf.facts')}</h2>
            <dl>
              {row(t('f.url'), p.url ? <ExternalLink href={p.url} className="break-all">{p.url.replace(/^https?:\/\//, '').slice(0, 60)}</ExternalLink> : '—')}
              {row(t('f.price'), <FactValue fact={p.price} kind="money" />)}
              {row(t('f.commissionPct'), <FactValue fact={p.commissionPct} kind="pct" />)}
              {row(t('f.perSale'), <span className="inline-flex items-center gap-1.5"><span className="num" data-testid="per-sale">{perSale.value === null ? '—' : money(perSale.value)}</span><StatusBadge status={perSale.status} compact /></span>)}
              {row(t('f.soldCount'), <FactValue fact={p.soldCount} kind="int" />)}
              {row(t('f.reviewCount'), <FactValue fact={p.reviewCount} kind="int" />)}
              {row(t('f.rating'), <FactValue fact={p.rating} kind="rating" />)}
              {row(t('f.sellerCount'), <FactValue fact={p.sellerCount} kind="int" />)}
              {row(t('f.seller'), p.sellerName || '—')}
              {row(t('f.trend'), <TrendBadge trend={p.trend} />)}
              {row(t('f.competition'), <CompetitionBadge level={p.competition} />)}
              {row(t('f.targetAudience'), p.targetAudience || '—')}
              {row(t('f.origin'), p.origin)}
            </dl>
          </section>
          <section className="card card-pad">
            <h2 className="h-section mb-3">{t('co.title')}</h2>
            {perSale.value === null ? <p className="text-sm text-muted">{t('co.missing', { n: 1 })}</p> : (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {hypotheticalEarnings(perSale.value).map((x) => (
                    <div key={x.sales} className="rounded-lg border border-border bg-surface-2/50 p-3">
                      <p className="text-xs text-muted">{t('co.sales', { n: x.sales })}</p>
                      <p className="num mt-1 font-mono font-semibold">{money(x.earnings)}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3"><Banner tone="estimate">{t('c.estimateBanner')}</Banner></div>
              </>
            )}
          </section>
          {(p.trendEvidence || p.complaints || p.differentiation || p.notes) && (
            <section className="card card-pad space-y-3 text-sm">
              {p.trendEvidence && <div><h3 className="h-section mb-1">{t('f.trendEvidence')}</h3><p className="whitespace-pre-wrap">{p.trendEvidence}</p></div>}
              {p.complaints && <div><h3 className="h-section mb-1">{t('f.complaints')}</h3><p className="whitespace-pre-wrap">{p.complaints}</p></div>}
              {p.differentiation && <div><h3 className="h-section mb-1">{t('f.differentiation')}</h3><p className="whitespace-pre-wrap">{p.differentiation}</p></div>}
              {p.notes && <div><h3 className="h-section mb-1">{t('f.notes')}</h3><p className="whitespace-pre-wrap">{p.notes}</p></div>}
            </section>
          )}
        </div>
        <div className="space-y-5">
          <ScoreBreakdown product={p} />
          <section className="card card-pad">
            <h2 className="h-section mb-2">{t('f.sources')}</h2>
            {p.sources.length ? (
              <ul className="space-y-1.5 text-sm">{p.sources.map((s, i) => <li key={i}><ExternalLink href={s.url} className="break-all">{s.title || s.url}</ExternalLink><span className="ml-1 text-xs text-muted">· {formatDate(s.checkedAt, lang)}</span></li>)}</ul>
            ) : <p className="text-sm text-muted">—</p>}
          </section>
          <section className="card card-pad">
            <h2 className="h-section mb-2">{t('pf.priceHistory')}</h2>
            {p.priceHistory.length ? (
              <ul className="space-y-1 text-sm" data-testid="price-history">
                {[...p.priceHistory].reverse().map((h, i) => <li key={i} className="flex justify-between gap-2"><span className="text-muted">{formatDate(h.date, lang, true)}</span><span className="flex items-center gap-1.5"><span className="num">{money(h.price)}</span><StatusBadge status={h.status} compact /></span></li>)}
              </ul>
            ) : <p className="text-sm text-muted">{t('pf.noHistory')}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

export type { StringKey };
