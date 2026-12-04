import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Printer } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import { formatDate, today } from '@/lib/dates';
import type { Product } from '@/lib/types';
import { db } from '@/db/database';
import { rankProducts, reportRow } from '@/db/repo';
import { useProducts, useSettings } from '@/hooks/data';
import { CompareTable } from '@/components/CompareTable';
import { MarketSummary } from '@/components/MarketSummary';
import { ReportTable } from '@/components/ReportTable';
import { Loading } from '@/components/ui';

/** Printable documents. "PDF export" = the browser's print dialog → "Save as PDF" (no server, no library). */
export function PrintPage() {
  const { t, lang } = useI18n();
  const [qs] = useSearchParams();
  const navigate = useNavigate();
  const products = useProducts();
  const settings = useSettings();
  const reports = useLiveQuery(() => db.reports.toArray(), []);
  const comparisons = useLiveQuery(() => db.comparisons.toArray(), []);
  if (!products || !reports || !comparisons) return <Loading />;
  const kind = qs.get('kind') ?? 'top20';
  const id = qs.get('id');
  let title = '';
  let body: React.ReactNode = null;
  let created = new Date().toISOString();
  if (kind === 'report') {
    const r = reports.find((x) => x.id === id);
    if (r) { title = r.title; created = r.createdAt; body = <>{r.summary && <p className="mb-3 text-sm">{r.summary}</p>}<ReportTable rows={r.rows} print /></>; }
  } else if (kind === 'top20' || kind === 'market') {
    const rows = rankProducts(products, settings.minConfidence).slice(0, settings.reportSize).map(reportRow);
    title = `${t(kind === 'market' ? 'rp.market' : 'rp.title')} — ${today()}`;
    if (rows.length) body = <>{kind === 'market' && <div className="mb-4"><MarketSummary products={products} /></div>}<ReportTable rows={rows} print /></>;
  } else if (kind === 'comparison') {
    const c = comparisons.find((x) => x.id === id);
    const ps = c ? c.productIds.map((pid) => products.find((p) => p.id === pid)).filter((p): p is Product => !!p) : [];
    if (c && ps.length) { title = c.name; created = c.createdAt; body = <CompareTable products={ps} print />; }
  } else if (kind === 'products') {
    const ps = qs.get('scope') === 'saved' ? products.filter((p) => p.saved) : products;
    title = `${t(qs.get('scope') === 'saved' ? 'nav.watchlist' : 'nav.products')} — ${today()}`;
    if (ps.length) body = <ReportTable rows={rankProducts(ps).concat(ps.filter((p) => p.watchStatus === 'rejected')).map(reportRow)} print />;
  }
  return (
    <div className="min-h-screen bg-bg">
      <div className="no-print sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-surface px-4 py-2">
        <button type="button" className="btn-ghost" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" />{t('print.back')}</button>
        <button type="button" className="btn-primary ml-auto" onClick={() => window.print()} disabled={!body} data-testid="print-button"><Printer className="h-4 w-4" />{t('c.print')}</button>
      </div>
      <article className="mx-auto max-w-[1100px] p-6" data-testid="print-doc">
        <header className="mb-4 border-b border-border pb-3">
          <p className="text-xs uppercase tracking-widest text-muted">QHAZE Affiliate Intelligence</p>
          <h1 className="text-xl font-semibold">{title || t('print.title')}</h1>
          <p className="text-xs text-muted">{formatDate(created, lang, true)}</p>
        </header>
        {body ?? <p className="text-sm text-muted">{t('print.empty')}</p>}
        <footer className="mt-4 border-t border-border pt-2 text-[10px] text-muted">{t('rp.generatedBy')} {t('c.estimateBanner')}</footer>
      </article>
    </div>
  );
}
