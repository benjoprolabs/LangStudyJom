import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { CATEGORIES } from '@/lib/categories';
import { parseNumber } from '@/lib/csv';
import { COMPETITION_LEVELS, DATA_STATUSES, MARKETPLACES, TREND_STATUSES, type DataStatus, type Fact, type Product } from '@/lib/types';
import { createProduct, updateProduct, ValidationError, type ProductDraft } from '@/db/repo';
import { db } from '@/db/database';
import { today } from '@/lib/dates';
import { Banner, cx, Field, RatingPicker, useToast } from './ui';

type NumKey = 'price' | 'commissionPct' | 'rating' | 'reviewCount' | 'soldCount' | 'sellerCount';
const NUM_KEYS: NumKey[] = ['price', 'commissionPct', 'rating', 'reviewCount', 'soldCount', 'sellerCount'];
type NumState = Record<NumKey, { text: string; status: DataStatus }>;

const toState = (f: Fact<number>) => ({ text: f.value === null ? '' : String(f.value), status: f.value === null ? ('UNVERIFIED' as DataStatus) : f.status });

export function ProductForm({ initial, id, onDone, onCancel, notice }: { initial: ProductDraft; id?: string; onDone: (id: string) => void; onCancel: () => void; notice?: string }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [d, setD] = useState<ProductDraft>(initial);
  const [nums, setNums] = useState<NumState>(() => Object.fromEntries(NUM_KEYS.map((k) => [k, toState(initial[k])])) as NumState);
  const [date, setDate] = useState(initial.researchDate.slice(0, 10) || today());
  const [customCat, setCustomCat] = useState(initial.category !== '' && !CATEGORIES.some((c) => c.key === initial.category));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ProductDraft>(k: K, v: ProductDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const err = (k: string) => (errors[k] ? t(`c.${errors[k]}` as StringKey) : undefined);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const fieldErrors: Record<string, string> = {};
    const facts = {} as Record<NumKey, Fact<number>>;
    for (const k of NUM_KEYS) {
      const v = parseNumber(nums[k].text);
      if (v !== null && Number.isNaN(v)) fieldErrors[k] = 'range';
      facts[k] = v === null || Number.isNaN(v) ? { value: null, status: 'UNAVAILABLE' } : { value: v, status: nums[k].status === 'UNAVAILABLE' ? 'UNVERIFIED' : nums[k].status };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fieldErrors.researchDate = 'required';
    const draft: ProductDraft = { ...d, ...facts, researchDate: new Date(`${date}T00:00:00Z`).toISOString(), sources: d.sources.filter((s) => s.url.trim()) };
    if (Object.keys(fieldErrors).length) { setErrors(fieldErrors); toast(t('pf.fixErrors'), 'error'); return; }
    setBusy(true);
    try {
      if (id) {
        await updateProduct(db, id, draft);
        toast(t('pf.updated'));
        onDone(id);
      } else {
        const newId = await createProduct(db, draft, 'products');
        toast(t('pf.created'));
        onDone(newId);
      }
    } catch (x) {
      if (x instanceof ValidationError) { setErrors(x.fields); toast(t('pf.fixErrors'), 'error'); }
      else { console.error(x); toast(t('c.errorGeneric'), 'error'); }
    } finally {
      setBusy(false);
    }
  };

  const factInput = (k: NumKey, labelKey: StringKey, unit?: string) => (
    <Field label={labelKey ? t(labelKey) : k} error={err(k)} htmlFor={`f-${k}`}>
      <div className="flex gap-2">
        <input id={`f-${k}`} className={cx('input', errors[k] && 'input-error')} inputMode="decimal" placeholder={unit ?? '—'} value={nums[k].text}
          onChange={(e) => setNums((x) => ({ ...x, [k]: { ...x[k], text: e.target.value } }))} data-testid={`f-${k}`} />
        <select className="input w-[9.5rem] shrink-0 text-xs" aria-label={`${t('f.dataStatus')} — ${t(labelKey)}`} disabled={!nums[k].text.trim()}
          value={nums[k].text.trim() ? nums[k].status : 'UNAVAILABLE'} onChange={(e) => setNums((x) => ({ ...x, [k]: { ...x[k], status: e.target.value as DataStatus } }))} data-testid={`f-${k}-status`}>
          {DATA_STATUSES.filter((s) => s !== 'UNAVAILABLE' || !nums[k].text.trim()).map((s) => <option key={s} value={s}>{t(`status.${s}` as StringKey)}</option>)}
        </select>
      </div>
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-5" noValidate data-testid="product-form">
      {notice && <Banner>{notice}</Banner>}
      <fieldset className="card card-pad space-y-4">
        <legend className="h-section px-1">{t('pf.basics')}</legend>
        <Field label={t('f.name')} error={err('name')} htmlFor="f-name">
          <input id="f-name" className={cx('input', errors.name && 'input-error')} value={d.name} onChange={(e) => set('name', e.target.value)} maxLength={300} required data-testid="f-name" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('f.category')} htmlFor="f-category">
            <select id="f-category" className="input" value={customCat ? '__custom' : d.category} data-testid="f-category"
              onChange={(e) => { if (e.target.value === '__custom') { setCustomCat(true); set('category', ''); } else { setCustomCat(false); set('category', e.target.value); } }}>
              <option value="">—</option>
              {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c[lang]}</option>)}
              <option value="__custom">{t('pf.newCategory')}</option>
            </select>
            {customCat && <input className="input mt-2" aria-label={t('pf.newCategory')} value={d.category} onChange={(e) => set('category', e.target.value)} maxLength={60} />}
          </Field>
          <Field label={t('f.niche')} htmlFor="f-niche"><input id="f-niche" className="input" value={d.niche} onChange={(e) => set('niche', e.target.value)} maxLength={100} /></Field>
          <Field label={t('f.marketplace')} htmlFor="f-mk">
            <select id="f-mk" className="input" value={d.marketplace} onChange={(e) => set('marketplace', e.target.value as ProductDraft['marketplace'])} data-testid="f-marketplace">
              {MARKETPLACES.map((m) => <option key={m} value={m}>{t(`mk.${m}` as StringKey)}</option>)}
            </select>
          </Field>
          <Field label={t('f.seller')} htmlFor="f-seller"><input id="f-seller" className="input" value={d.sellerName} onChange={(e) => set('sellerName', e.target.value)} maxLength={120} /></Field>
        </div>
        <Field label={t('f.url')} error={err('url')} htmlFor="f-url">
          <input id="f-url" className={cx('input', errors.url && 'input-error')} type="url" value={d.url} onChange={(e) => set('url', e.target.value.trim())} placeholder="https://" data-testid="f-url" />
        </Field>
      </fieldset>

      <fieldset className="card card-pad space-y-4">
        <legend className="h-section px-1">{t('pf.facts')}</legend>
        <p className="text-xs text-muted">{t('pf.factsHelp')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {factInput('price', 'f.price', 'RM')}
          {factInput('commissionPct', 'f.commissionPct', '%')}
          {factInput('soldCount', 'f.soldCount')}
          {factInput('reviewCount', 'f.reviewCount')}
          {factInput('rating', 'f.rating')}
          {factInput('sellerCount', 'f.sellerCount')}
        </div>
        <Field label={t('f.researchDate')} error={err('researchDate')} htmlFor="f-date">
          <input id="f-date" type="date" className="input sm:w-56" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </fieldset>

      <fieldset className="card card-pad space-y-4">
        <legend className="h-section px-1">{t('pf.trend')}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('f.trend')} htmlFor="f-trend">
            <select id="f-trend" className="input" value={d.trend} onChange={(e) => set('trend', e.target.value as ProductDraft['trend'])} data-testid="f-trend">
              {TREND_STATUSES.map((s) => <option key={s} value={s}>{t(`trend.${s}` as StringKey)}</option>)}
            </select>
          </Field>
          <Field label={t('f.competition')} htmlFor="f-comp">
            <select id="f-comp" className="input" value={d.competition} onChange={(e) => set('competition', e.target.value as ProductDraft['competition'])} data-testid="f-competition">
              {COMPETITION_LEVELS.map((s) => <option key={s} value={s}>{t(`comp.${s}` as StringKey)}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t('f.trendEvidence')} htmlFor="f-evidence"><textarea id="f-evidence" rows={2} className="input" value={d.trendEvidence} onChange={(e) => set('trendEvidence', e.target.value)} maxLength={1000} /></Field>
        <Field label={t('f.complaints')} htmlFor="f-complaints"><textarea id="f-complaints" rows={2} className="input" value={d.complaints} onChange={(e) => set('complaints', e.target.value)} maxLength={2000} /></Field>
        <Field label={t('f.differentiation')} htmlFor="f-diff"><textarea id="f-diff" rows={2} className="input" value={d.differentiation} onChange={(e) => set('differentiation', e.target.value)} maxLength={2000} /></Field>
      </fieldset>

      <fieldset className="card card-pad space-y-4">
        <legend className="h-section px-1">{t('pf.potential')}</legend>
        <p className="text-xs text-muted">{t('f.ratingHelp')}</p>
        <Field label={t('f.targetAudience')} htmlFor="f-aud"><input id="f-aud" className="input" value={d.targetAudience} onChange={(e) => set('targetAudience', e.target.value)} maxLength={200} data-testid="f-audience" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['demand', 'viralPotential', 'videoPotential', 'repeatPurchase'] as const).map((k) => (
            <Field key={k} label={t(`f.${k}` as StringKey)}><RatingPicker label={t(`f.${k}` as StringKey)} value={d[k]} onChange={(r) => set(k, r)} /></Field>
          ))}
        </div>
      </fieldset>

      <fieldset className="card card-pad space-y-3">
        <legend className="h-section px-1">{t('f.sources')}</legend>
        {err('sources') && <p className="text-xs text-danger">{err('sources')}</p>}
        {d.sources.map((s, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input className="input" type="url" aria-label={t('f.sourceUrl')} placeholder="https://" value={s.url} onChange={(e) => set('sources', d.sources.map((x, j) => (j === i ? { ...x, url: e.target.value.trim() } : x)))} />
            <input className="input" aria-label={t('f.sourceTitle')} placeholder={t('f.sourceTitle')} value={s.title} onChange={(e) => set('sources', d.sources.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <button type="button" className="btn-ghost" onClick={() => set('sources', d.sources.filter((_, j) => j !== i))} aria-label={t('c.remove')}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        <button type="button" className="btn-secondary" onClick={() => set('sources', [...d.sources, { url: '', title: '', checkedAt: new Date().toISOString() }])}><Plus className="h-4 w-4" />{t('pf.addSource')}</button>
        <Field label={t('f.notes')} htmlFor="f-notes"><textarea id="f-notes" rows={3} className="input" value={d.notes} onChange={(e) => set('notes', e.target.value)} maxLength={5000} /></Field>
      </fieldset>

      <div className="sticky bottom-0 -mx-3 flex justify-end gap-2 border-t border-border bg-bg/90 px-3 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <button type="button" className="btn-secondary" onClick={onCancel}>{t('c.cancel')}</button>
        <button type="submit" className="btn-primary" disabled={busy} data-testid="product-save">{busy ? t('c.saving') : t('c.save')}</button>
      </div>
    </form>
  );
}

export type { Product };
