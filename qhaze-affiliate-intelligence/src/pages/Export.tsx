import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileDown, FileUp, Printer } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { importProducts, importTemplate, productsCsv, type ImportResult } from '@/lib/csv';
import { comparisonCsv } from '@/lib/compare';
import { downloadText, fileStamp, slug } from '@/lib/download';
import { formatDate } from '@/lib/dates';
import { reportCsv } from '@/lib/reports';
import type { Product } from '@/lib/types';
import { db } from '@/db/database';
import { importDrafts, rankProducts, reportRow } from '@/db/repo';
import { useProducts } from '@/hooks/data';
import { Banner, cx, Loading, PageHeader, useToast } from '@/components/ui';

export function ExportPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const reports = useLiveQuery(() => db.reports.orderBy('createdAt').reverse().toArray(), []);
  const comparisons = useLiveQuery(() => db.comparisons.orderBy('createdAt').reverse().toArray(), []);
  const toast = useToast();
  const [scope, setScope] = useState<'all' | 'saved'>('all');
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!products || !reports || !comparisons) return <Loading />;
  const scoped = scope === 'saved' ? products.filter((p) => p.saved) : products;

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setFileName(f.name);
    setPreview(importProducts(await f.text(), new Date().toISOString()));
  };
  const doImport = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const r = await importDrafts(db, preview.products);
      toast(t('ex.imported', { a: r.added, d: r.duplicates }));
      setPreview(null);
      setFileName('');
      if (fileRef.current) fileRef.current.value = '';
    } catch {
      toast(t('c.errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={t('ex.title')} icon={<FileDown className="h-6 w-6" />} />
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card card-pad space-y-3" data-testid="export-products">
          <h2 className="font-semibold">{t('ex.products')}</h2>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('ex.scope')}>
            {(['all', 'saved'] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={scope === s} className={cx('chip', scope === s && 'chip-on')} onClick={() => setScope(s)}>
                {t(s === 'all' ? 'ex.scopeAll' : 'ex.scopeSaved')} <span className="font-mono">{(s === 'all' ? products : products.filter((p) => p.saved)).length}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={!scoped.length} data-testid="export-products-csv" onClick={() => downloadText(`products-${scope}-${fileStamp()}.csv`, productsCsv(scoped))}><FileDown className="h-4 w-4" />{t('c.exportCsv')}</button>
            <Link to={`/print?kind=products&scope=${scope}`} className={cx('btn-secondary', !scoped.length && 'pointer-events-none opacity-50')}><Printer className="h-4 w-4" />{t('c.exportPdf')}</Link>
          </div>
          <p className="text-xs text-muted">{t('ex.pdfNote')}</p>
        </section>

        <section className="card card-pad space-y-3" data-testid="import-products">
          <h2 className="font-semibold">{t('ex.import')}</h2>
          <p className="text-xs text-muted">{t('ex.importHelp')}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => downloadText('qhaze-products-template.csv', importTemplate())}><FileDown className="h-4 w-4" />{t('ex.template')}</button>
            <label className="btn-secondary cursor-pointer"><FileUp className="h-4 w-4" />{t('ex.chooseFile')}
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" data-testid="import-file" onChange={(e) => void onFile(e.target.files?.[0])} />
            </label>
          </div>
          {preview && (
            <div className="space-y-2" data-testid="import-preview">
              <p className="text-sm"><span className="font-mono text-muted">{fileName}</span> — {t('ex.preview', { n: preview.products.length })}</p>
              {preview.errors.length > 0 && (
                <Banner tone="warning">
                  <p className="font-medium">{t('ex.rowErrors')}</p>
                  <ul className="mt-1 max-h-40 list-disc overflow-auto pl-5 text-xs" data-testid="import-errors">
                    {preview.errors.map((e, i) => <li key={i}>{e.row ? `#${e.row}` : ''} {e.field}: {t(`ex.err.${e.message}` as StringKey)}</li>)}
                  </ul>
                </Banner>
              )}
              {preview.products.length > 0 && <button type="button" className="btn-primary" disabled={busy} onClick={() => void doImport()} data-testid="import-confirm">{t('ex.doImport', { n: preview.products.length })}</button>}
            </div>
          )}
        </section>

        <section className="card card-pad space-y-2" data-testid="export-reports">
          <h2 className="font-semibold">{t('ex.reports')}</h2>
          <ul className="space-y-1.5 text-sm">
            <li className="flex flex-wrap items-center gap-2">
              <span className="mr-auto">{t('ex.liveTop')}</span>
              <button type="button" className="btn-ghost min-h-[34px] px-2 text-xs" disabled={!products.length} onClick={() => downloadText(`top20-${fileStamp()}.csv`, reportCsv(rankProducts(products).slice(0, 20).map(reportRow)))}>CSV</button>
              <Link to="/print?kind=top20" className="btn-ghost min-h-[34px] px-2 text-xs">PDF</Link>
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <span className="mr-auto">{t('rp.market')}</span>
              <Link to="/print?kind=market" className="btn-ghost min-h-[34px] px-2 text-xs">PDF</Link>
            </li>
            {reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2">
                <span className="mr-auto truncate">{r.title} <span className="text-xs text-muted">· {formatDate(r.createdAt, lang)}</span></span>
                <button type="button" className="btn-ghost min-h-[34px] px-2 text-xs" onClick={() => downloadText(`${slug(r.title)}.csv`, reportCsv(r.rows))}>CSV</button>
                <Link to={`/print?kind=report&id=${r.id}`} className="btn-ghost min-h-[34px] px-2 text-xs">PDF</Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card card-pad space-y-2">
          <h2 className="font-semibold">{t('ex.comparisons')}</h2>
          {!comparisons.length ? <p className="text-sm text-muted">—</p> : (
            <ul className="space-y-1.5 text-sm">{comparisons.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2">
                <span className="mr-auto truncate">{c.name}</span>
                <button type="button" className="btn-ghost min-h-[34px] px-2 text-xs" onClick={() => downloadText(`${slug(c.name)}.csv`, comparisonCsv(c.productIds.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p)))}>CSV</button>
                <Link to={`/print?kind=comparison&id=${c.id}`} className="btn-ghost min-h-[34px] px-2 text-xs">PDF</Link>
              </li>
            ))}</ul>
          )}
          <h2 className="pt-3 font-semibold">{t('ex.backup')}</h2>
          <p className="text-sm text-muted">{t('ex.backupHelp')} <Link to="/settings" className="link">{t('nav.settings')}</Link></p>
        </section>
      </div>
    </>
  );
}
