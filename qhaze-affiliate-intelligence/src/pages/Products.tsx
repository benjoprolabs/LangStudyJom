import { Link, useSearchParams } from 'react-router-dom';
import { Boxes, Plus } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import { useProducts } from '@/hooks/data';
import { ProductBrowser } from '@/components/products';
import { AddFromUrl } from '@/components/AddFromUrl';
import { EmptyState, Loading, PageHeader } from '@/components/ui';

export function ProductsPage() {
  const { t } = useI18n();
  const products = useProducts();
  const [qs] = useSearchParams();
  if (!products) return <Loading />;
  return (
    <>
      <PageHeader title={t('pl.title')} icon={<Boxes className="h-6 w-6" />} actions={<Link to="/products/new" className="btn-primary" data-testid="add-product"><Plus className="h-4 w-4" />{t('pl.add')}</Link>} />
      <div className="mb-5"><AddFromUrl /></div>
      {products.length ? (
        <ProductBrowser key={qs.toString()} products={products} initial={{ q: qs.get('q') ?? '' }} />
      ) : (
        <EmptyState icon={<Boxes className="h-6 w-6" />} title={t('pl.emptyDb')} action={<Link to="/products/new" className="btn-primary">{t('pl.add')}</Link>} />
      )}
    </>
  );
}
