import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calculator } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { calculateProfit, hypotheticalEarnings, validateProfit, type ProfitInput } from '@/lib/money';
import { useProducts } from '@/hooks/data';
import { Banner, cx, Field, Loading, PageHeader, StatusBadge, useMoney } from '@/components/ui';

type Form = Record<keyof ProfitInput, string>;
const KEYS: { k: keyof ProfitInput; label: StringKey }[] = [
  { k: 'price', label: 'f.price' }, { k: 'commissionPct', label: 'f.commissionPct' }, { k: 'targetSales', label: 'pr.targetSales' },
  { k: 'dailyVideos', label: 'pr.dailyVideos' }, { k: 'viewsPerVideo', label: 'pr.views' }, { k: 'conversionRate', label: 'pr.conversion' }, { k: 'days', label: 'pr.days' },
];

export function ProfitPage() {
  const { t } = useI18n();
  const money = useMoney();
  const products = useProducts();
  const [qs] = useSearchParams();
  const fromProduct = products?.find((p) => p.id === qs.get('product'));
  const [form, setForm] = useState<Form | null>(null);
  const initial: Form = {
    price: qs.get('price') ?? (fromProduct?.price.value?.toString() ?? ''), commissionPct: qs.get('pct') ?? (fromProduct?.commissionPct.value?.toString() ?? ''),
    targetSales: '100', dailyVideos: '2', viewsPerVideo: '500', conversionRate: '0.5', days: '30',
  };
  const f = form ?? initial;
  const parsed = useMemo(() => Object.fromEntries(KEYS.map(({ k }) => [k, f[k].trim() === '' ? Number.NaN : Number(f[k].replace(/^rm/i, '').replace('%', ''))])) as unknown as ProfitInput, [f]);
  const errors = validateProfit(parsed);
  const ok = !Object.keys(errors).length;
  const r = ok ? calculateProfit(parsed) : null;
  if (!products) return <Loading />;
  const set = (k: keyof ProfitInput, v: string) => setForm({ ...f, [k]: v });

  return (
    <>
      <PageHeader title={t('pr.title')} icon={<Calculator className="h-6 w-6" />} />
      <Banner tone="estimate">{t('c.estimateBanner')}</Banner>
      <div className="mt-5 grid gap-5 lg:grid-cols-[380px_1fr]">
        <form className="card card-pad space-y-3 self-start" onSubmit={(e) => e.preventDefault()} noValidate data-testid="profit-form">
          <Field label={t('pr.fromProduct')} htmlFor="pr-product">
            <select id="pr-product" className="input" value={fromProduct?.id ?? ''} onChange={(e) => {
              const p = products.find((x) => x.id === e.target.value);
              if (p) setForm({ ...f, price: p.price.value?.toString() ?? '', commissionPct: p.commissionPct.value?.toString() ?? '' });
            }}>
              <option value="">—</option>
              {products.filter((p) => p.price.value !== null).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <p className="h-section pt-1">{t('pr.assumptions')}</p>
          {KEYS.map(({ k, label }) => (
            <Field key={k} label={t(label)} htmlFor={`pr-${k}`} error={errors[k] ? t(`pr.err.${errors[k]}` as StringKey) : undefined}>
              <input id={`pr-${k}`} className={cx('input', errors[k] && 'input-error')} inputMode="decimal" value={f[k]} onChange={(e) => set(k, e.target.value)} data-testid={`pr-${k}`} />
            </Field>
          ))}
        </form>
        <div className="space-y-5" data-testid="profit-results">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {([
              ['pr.perSale', r ? money(r.perSale) : '—'],
              ['pr.targetEarnings', r ? money(r.targetEarnings) : '—'],
              ['pr.dailySales', r ? r.dailySales.toLocaleString() : '—'],
              ['pr.periodSales', r ? r.periodSales.toLocaleString() : '—'],
              ['pr.periodEarnings', r ? money(r.periodEarnings) : '—'],
              ['pr.daysToTarget', r ? (r.daysToTarget === null ? t('pr.never') : r.daysToTarget.toLocaleString()) : '—'],
            ] as [StringKey, string][]).map(([k, v]) => (
              <div key={k} className="card card-pad" data-testid={k}>
                <div className="flex items-center justify-between gap-2"><p className="text-xs text-muted">{t(k)}</p><StatusBadge status="ESTIMATED" compact /></div>
                <p className="num mt-2 font-mono text-xl font-semibold">{v}</p>
              </div>
            ))}
          </div>
          <section className="card card-pad">
            <h2 className="h-section mb-3">{t('pr.tiers')}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {hypotheticalEarnings(r ? r.perSale : null).map((x) => (
                <div key={x.sales} className="rounded-lg border border-border bg-surface-2/50 p-3"><p className="text-xs text-muted">{t('co.sales', { n: x.sales })}</p><p className="num mt-1 font-mono font-semibold">{money(x.earnings)}</p></div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
