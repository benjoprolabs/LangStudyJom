import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tags } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { PRICE_BANDS, priceBand, type PriceBand } from '@/lib/money';
import { useProducts, useSettings } from '@/hooks/data';
import { ProductBrowser } from '@/components/products';
import { cx, Loading, PageHeader } from '@/components/ui';

export function PriceHunterPage() {
  const { t } = useI18n();
  const products = useProducts();
  const settings = useSettings();
  const [qs, setQs] = useSearchParams();
  const band = (qs.get('band') as PriceBand | null) ?? '';
  const urlMin = qs.get('min') ?? (settings.priceMin !== null && !qs.get('band') && !qs.get('max') ? String(settings.priceMin) : '');
  const urlMax = qs.get('max') ?? (settings.priceMax !== null && !qs.get('band') && !qs.get('min') ? String(settings.priceMax) : '');
  const [min, setMin] = useState(urlMin);
  const [max, setMax] = useState(urlMax);
  // A new link (e.g. /cheap) replaces whatever range was typed before.
  useEffect(() => { setMin(urlMin); setMax(urlMax); }, [qs.toString()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!products) return <Loading />;
  const lo = min.trim() === '' ? null : Number(min);
  const hi = max.trim() === '' ? null : Number(max);
  const invalid = (lo !== null && (Number.isNaN(lo) || lo < 0)) || (hi !== null && (Number.isNaN(hi) || hi < 0)) || (lo !== null && hi !== null && lo > hi);
  const priced = products.filter((p) => p.price.value !== null);
  const list = priced.filter((p) => {
    const v = p.price.value!;
    if (band && priceBand(v) !== band) return false;
    if (invalid) return true;
    return (lo === null || v >= lo) && (hi === null || v <= hi);
  });
  const setBand = (b: PriceBand | '') => setQs((x) => { if (b) x.set('band', b); else x.delete('band'); return x; });
  return (
    <>
      <PageHeader title={t('ph.title')} icon={<Tags className="h-6 w-6" />} />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist">
        <button type="button" role="tab" aria-selected={!band} className={cx('chip shrink-0', !band && 'chip-on')} onClick={() => setBand('')}>{t('c.all')} <span className="font-mono">{priced.length}</span></button>
        {PRICE_BANDS.map((b) => (
          <button key={b.key} type="button" role="tab" aria-selected={band === b.key} data-testid={`band-${b.key}`} className={cx('chip shrink-0', band === b.key && 'chip-on')} onClick={() => setBand(b.key)}>
            {t(`band.${b.key}` as StringKey)} <span className="font-mono">{priced.filter((p) => priceBand(p.price.value) === b.key).length}</span>
          </button>
        ))}
      </div>
      <div className="card card-pad mb-4 flex flex-wrap items-end gap-3">
        <span className="h-section w-full">{t('ph.custom')}</span>
        <label className="w-32"><span className="label">{t('c.min')}</span><input className={cx('input', invalid && 'input-error')} inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} data-testid="price-min" /></label>
        <label className="w-32"><span className="label">{t('c.max')}</span><input className={cx('input', invalid && 'input-error')} inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} data-testid="price-max" /></label>
        {invalid && <p className="text-xs text-danger" role="alert">{t('ph.invalidRange')}</p>}
      </div>
      {products.length > priced.length && <p className="mb-3 text-xs text-muted">{t('ph.noPrice', { n: products.length - priced.length })}</p>}
      <ProductBrowser key={`${band}|${lo}|${hi}`} products={list} hide={['band']} initial={{ sort: 'price', dir: 'asc' }} testId="price-results" />
    </>
  );
}
