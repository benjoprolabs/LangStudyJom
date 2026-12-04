import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Database, Download, Settings as SettingsIcon, Trash2, Upload } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { CATEGORIES } from '@/lib/categories';
import { downloadText, fileStamp } from '@/lib/download';
import { MARKETPLACES, type Marketplace, type Settings } from '@/lib/types';
import { db } from '@/db/database';
import { exportBackup, parseBackup, resetAll, restoreBackup, saveSettings } from '@/db/repo';
import { useSettings } from '@/hooks/data';
import { Banner, Field, PageHeader, useConfirm, useToast } from '@/components/ui';

export function SettingsPage() {
  const { t, lang } = useI18n();
  const saved = useSettings();
  const toast = useToast();
  const confirm = useConfirm();
  const counts = useLiveQuery(async () => ({ p: await db.products.count(), r: await db.reports.count(), h: await db.history.count() }), []);
  const [s, setS] = useState<Settings>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => setS(saved), [saved]);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((x) => ({ ...x, [k]: v }));
  const num = (v: string) => (v.trim() === '' ? null : Number(v));

  const save = async () => {
    const e: Record<string, string> = {};
    if (!/^[A-Z]{3}$/.test(s.currency)) e.currency = 'range';
    if (!(s.currencyRate > 0 && s.currencyRate < 100000)) e.currencyRate = 'range';
    if (s.priceMin !== null && (Number.isNaN(s.priceMin) || s.priceMin < 0)) e.priceMin = 'range';
    if (s.priceMax !== null && (Number.isNaN(s.priceMax) || s.priceMax < 0 || (s.priceMin !== null && s.priceMax < s.priceMin))) e.priceMax = 'range';
    if (!Number.isInteger(s.reportSize) || s.reportSize < 5 || s.reportSize > 100) e.reportSize = 'range';
    if (!(s.minConfidence >= 0 && s.minConfidence <= 100)) e.minConfidence = 'range';
    if (!s.marketplaces.length) e.marketplaces = 'required';
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(s.googleDomain)) e.googleDomain = 'range';
    setErrors(e);
    if (Object.keys(e).length) { toast(t('pf.fixErrors'), 'error'); return; }
    await saveSettings(db, { ...s, currency: s.currency.toUpperCase(), defaultMarketplace: s.marketplaces.includes(s.defaultMarketplace) ? s.defaultMarketplace : s.marketplaces[0]! });
    toast(t('st.saved'));
  };
  const err = (k: string) => (errors[k] ? t(`c.${errors[k]}` as StringKey) : undefined);

  const restore = async (f: File | undefined) => {
    if (!f) return;
    try {
      const b = parseBackup(await f.text());
      if (!(await confirm(t('st.restoreConfirm', { f: f.name, n: counts?.p ?? 0 }), true))) return;
      await restoreBackup(db, b);
      toast(t('st.restored', { n: b.data.products.length }));
    } catch (x) {
      const code = x instanceof Error ? x.message : '';
      toast(['invalidJson', 'notABackup', 'corruptProducts'].includes(code) ? t(`st.restoreErr.${code}` as StringKey) : t('c.errorGeneric'), 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <PageHeader title={t('st.title')} icon={<SettingsIcon className="h-6 w-6" />} />
      <div className="grid gap-5 xl:grid-cols-2">
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate data-testid="settings-form">
          <section className="card card-pad grid gap-4 sm:grid-cols-2">
            <Field label={t('st.language')} htmlFor="st-lang">
              <select id="st-lang" className="input" value={s.language} onChange={(e) => set('language', e.target.value as Settings['language'])} data-testid="st-language">
                <option value="ms">Bahasa Melayu</option><option value="en">English</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('st.currency')} htmlFor="st-cur" error={err('currency')}><input id="st-cur" className="input uppercase" maxLength={3} value={s.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
              <Field label={t('st.rate')} htmlFor="st-rate" error={err('currencyRate')}><input id="st-rate" className="input" inputMode="decimal" value={String(s.currencyRate)} disabled={s.currency === 'MYR'} onChange={(e) => set('currencyRate', Number(e.target.value))} /></Field>
            </div>
            <p className="text-xs text-muted sm:col-span-2">{t('st.rateHelp')}</p>
          </section>
          <section className="card card-pad space-y-3">
            <h2 className="h-section">{t('st.marketplaces')}</h2>
            <div className="flex flex-wrap gap-3">
              {MARKETPLACES.map((m) => (
                <label key={m} className="flex min-h-[40px] items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--primary))]" checked={s.marketplaces.includes(m)}
                  onChange={(e) => set('marketplaces', e.target.checked ? [...s.marketplaces, m] : s.marketplaces.filter((x) => x !== m))} />{t(`mk.${m}` as StringKey)}</label>
              ))}
            </div>
            {err('marketplaces') && <p className="text-xs text-danger">{err('marketplaces')}</p>}
            <Field label={t('st.defaultMarketplace')} htmlFor="st-dm">
              <select id="st-dm" className="input" value={s.defaultMarketplace} onChange={(e) => set('defaultMarketplace', e.target.value as Marketplace)}>{s.marketplaces.map((m) => <option key={m} value={m}>{t(`mk.${m}` as StringKey)}</option>)}</select>
            </Field>
          </section>
          <section className="card card-pad space-y-3">
            <h2 className="h-section">{t('st.priceFilters')}</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('c.min')} htmlFor="st-min" error={err('priceMin')}><input id="st-min" className="input" inputMode="decimal" value={s.priceMin ?? ''} onChange={(e) => set('priceMin', num(e.target.value))} /></Field>
              <Field label={t('c.max')} htmlFor="st-max" error={err('priceMax')}><input id="st-max" className="input" inputMode="decimal" value={s.priceMax ?? ''} onChange={(e) => set('priceMax', num(e.target.value))} /></Field>
            </div>
          </section>
          <section className="card card-pad grid gap-4 sm:grid-cols-2">
            <h2 className="h-section sm:col-span-2">{t('st.research')}</h2>
            <Field label={t('st.defaultCategory')} htmlFor="st-cat">
              <select id="st-cat" className="input" value={s.defaultCategory} onChange={(e) => set('defaultCategory', e.target.value)}><option value="">—</option>{CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c[lang]}</option>)}</select>
            </Field>
            <Field label={t('st.reportSize')} htmlFor="st-size" error={err('reportSize')}><input id="st-size" className="input" inputMode="numeric" value={String(s.reportSize)} onChange={(e) => set('reportSize', Number(e.target.value))} data-testid="st-report-size" /></Field>
            <Field label={t('st.minConfidence')} htmlFor="st-conf" error={err('minConfidence')}><input id="st-conf" className="input" inputMode="numeric" value={String(s.minConfidence)} onChange={(e) => set('minConfidence', Number(e.target.value))} /></Field>
          </section>
          <section className="card card-pad space-y-3">
            <h2 className="h-section">{t('st.sources')}</h2>
            <label className="flex min-h-[40px] items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--primary))]" checked={s.openLinksInNewTab} onChange={(e) => set('openLinksInNewTab', e.target.checked)} />{t('st.newTab')}</label>
            <Field label={t('st.googleDomain')} htmlFor="st-g" error={err('googleDomain')}><input id="st-g" className="input" value={s.googleDomain} onChange={(e) => set('googleDomain', e.target.value.trim())} /></Field>
            <p className="text-xs text-muted">{t('st.sourcesInfo')}</p>
          </section>
          <button type="submit" className="btn-primary" data-testid="settings-save">{t('c.save')}</button>
        </form>

        <div className="space-y-5">
          <section className="card card-pad space-y-3" data-testid="backup">
            <h2 className="flex items-center gap-2 font-semibold"><Database className="h-4 w-4 text-primary" />{t('st.backup')}</h2>
            <Banner>{t('st.backupHelp')}</Banner>
            {counts && <p className="text-sm text-muted">{t('st.storage')}: {t('st.storageInfo', counts)}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" data-testid="backup-download" onClick={async () => downloadText(`qhaze-affiliate-backup-${fileStamp()}.json`, JSON.stringify(await exportBackup(db), null, 2), 'application/json')}>
                <Download className="h-4 w-4" />{t('st.download')}
              </button>
              <label className="btn-secondary cursor-pointer"><Upload className="h-4 w-4" />{t('st.restore')}
                <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" data-testid="restore-file" onChange={(e) => void restore(e.target.files?.[0])} />
              </label>
            </div>
          </section>
          <section className="card card-pad space-y-3 border-danger/30">
            <h2 className="font-semibold text-danger">{t('st.reset')}</h2>
            <button type="button" className="btn-danger" data-testid="reset-all" onClick={async () => { if (await confirm(t('st.resetConfirm'), true)) { await resetAll(db); toast(t('st.resetDone')); } }}>
              <Trash2 className="h-4 w-4" />{t('st.reset')}
            </button>
          </section>
          <p className="text-xs text-muted">{t('st.version')} {__APP_VERSION__}</p>
        </div>
      </div>
    </>
  );
}
