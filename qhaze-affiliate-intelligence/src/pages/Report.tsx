import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ClipboardList, FileDown, Printer, Save, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import { formatDate, today } from '@/lib/dates';
import { downloadText, fileStamp, slug } from '@/lib/download';
import { reportCsv } from '@/lib/reports';
import { db } from '@/db/database';
import { rankProducts, reportRow, saveReport } from '@/db/repo';
import { useProducts, useSettings } from '@/hooks/data';
import { MarketSummary, marketSummaryText } from '@/components/MarketSummary';
import { ReportTable } from '@/components/ReportTable';
import { Banner, cx, EmptyState, Loading, PageHeader, useConfirm, useToast } from '@/components/ui';

export function ReportPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const settings = useSettings();
  const [qs, setQs] = useSearchParams();
  const toast = useToast();
  const confirm = useConfirm();
  const id = qs.get('id');
  const market = qs.get('kind') === 'market';
  const saved = useLiveQuery(() => db.reports.orderBy('createdAt').reverse().toArray(), []);
  if (!products || !saved) return <Loading />;
  const snapshot = id ? saved.find((r) => r.id === id) : undefined;
  if (id && !snapshot) return <EmptyState title={t('rp.notFound')} action={<Link className="btn-secondary" to="/report">{t('rp.title')}</Link>} />;

  const ranked = rankProducts(products, settings.minConfidence).slice(0, settings.reportSize);
  const rows = snapshot ? snapshot.rows : ranked.map(reportRow);
  const title = snapshot ? snapshot.title : market ? `${t('rp.market')} — ${today()}` : `${t('rp.title')} — ${today()}`;
  const printHref = snapshot ? `/print?kind=report&id=${snapshot.id}` : `/print?kind=${market ? 'market' : 'top20'}`;

  return (
    <>
      <PageHeader title={snapshot ? snapshot.title : t(market ? 'rp.market' : 'rp.title')} icon={<ClipboardList className="h-6 w-6" />}
        subtitle={snapshot ? t('rp.snapshot', { d: formatDate(snapshot.createdAt, lang, true) }) : t('rp.help', { n: settings.reportSize })}
        actions={<>
          {!snapshot && <button type="button" className="btn-primary" disabled={!rows.length} data-testid="save-report" onClick={async () => {
            await saveReport(db, market ? 'market' : 'top20', title, ranked, market ? marketSummaryText(products, t) : '');
            toast(t('rp.saved'));
          }}><Save className="h-4 w-4" />{t('rp.save')}</button>}
          <button type="button" className="btn-secondary" disabled={!rows.length} data-testid="report-csv" onClick={() => downloadText(`${slug(title)}-${fileStamp()}.csv`, reportCsv(rows))}><FileDown className="h-4 w-4" />{t('c.exportCsv')}</button>
          <Link to={printHref} className={cx('btn-secondary', !rows.length && 'pointer-events-none opacity-50')} data-testid="report-pdf"><Printer className="h-4 w-4" />{t('c.exportPdf')}</Link>
        </>}
      />
      {!snapshot && (
        <div className="mb-4 flex gap-2" role="tablist">
          <button type="button" role="tab" aria-selected={!market} className={cx('chip', !market && 'chip-on')} onClick={() => setQs({})}>{t('cmd.top20')}</button>
          <button type="button" role="tab" aria-selected={market} className={cx('chip', market && 'chip-on')} onClick={() => setQs({ kind: 'market' })} data-testid="tab-market">{t('rp.market')}</button>
        </div>
      )}
      {snapshot?.summary && <div className="mb-4"><Banner>{snapshot.summary}</Banner></div>}
      {market && !snapshot && products.length > 0 && <div className="mb-5"><MarketSummary products={products} /></div>}
      {!rows.length ? <EmptyState icon={<ClipboardList className="h-6 w-6" />} title={t('rp.empty')} action={<Link to="/products/new" className="btn-primary">{t('pl.add')}</Link>} /> : <ReportTable rows={rows} />}
      <p className="mt-3 text-xs text-muted">{t('rp.generatedBy')}</p>

      {saved.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-semibold">{t('hi.reports')}</h2>
          <ul className="space-y-2" data-testid="saved-reports">
            {saved.map((r) => (
              <li key={r.id} className={cx('card flex flex-wrap items-center gap-2 px-3 py-2 text-sm', r.id === id && 'border-primary/60')}>
                <Link to={`/report?id=${r.id}`} className="link mr-auto">{r.title}</Link>
                <span className="text-xs text-muted">{r.rows.length} {t('c.products')} · {formatDate(r.createdAt, lang, true)}</span>
                <button type="button" className="btn-ghost px-2" aria-label={t('c.delete')} onClick={async () => { if (await confirm(t('rp.deleteConfirm'), true)) { await db.reports.delete(r.id); if (r.id === id) setQs({}); } }}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
