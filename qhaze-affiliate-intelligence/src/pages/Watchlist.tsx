import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { FileDown, Printer, Star, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { comparisonCsv } from '@/lib/compare';
import { downloadText, fileStamp, slug } from '@/lib/download';
import { formatDate } from '@/lib/dates';
import type { Product, WatchStatus } from '@/lib/types';
import { db } from '@/db/database';
import { saveComparison, updateProduct } from '@/db/repo';
import { useProducts } from '@/hooks/data';
import { CompareTable } from '@/components/CompareTable';
import { SaveToggle } from '@/components/products';
import { Banner, cx, EmptyState, FactValue, Loading, MarketplaceBadge, PageHeader, ScoreRing, TrendBadge, useConfirm, useSignedMoney, useToast } from '@/components/ui';
import { scoreProduct } from '@/lib/scoring';

function WatchCard({ p }: { p: Product }) {
  const { t } = useI18n();
  const toast = useToast();
  const signed = useSignedMoney();
  const [note, setNote] = useState(p.watchNote);
  const first = p.priceHistory[0];
  const last = p.priceHistory[p.priceHistory.length - 1];
  const change = first && last && p.priceHistory.length > 1 ? last.price - first.price : null;
  return (
    <li className="card card-pad" data-testid="watch-item" data-name={p.name}>
      <div className="flex items-start gap-3">
        <ScoreRing score={scoreProduct(p).total} size={44} />
        <div className="min-w-0 flex-1">
          <Link to={`/products/${p.id}`} className="line-clamp-2 font-medium hover:text-primary">{p.name}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs"><MarketplaceBadge m={p.marketplace} /><TrendBadge trend={p.trend} /><FactValue fact={p.price} kind="money" /></div>
        </div>
        <SaveToggle p={p} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={t('wl.status')}>
        {(['watching', 'tested', 'rejected'] as WatchStatus[]).map((s) => (
          <button key={s} type="button" role="radio" aria-checked={p.watchStatus === s} data-testid={`watch-${s}`}
            className={cx('chip', p.watchStatus === s && (s === 'rejected' ? 'border-danger/60 bg-danger/10 text-danger' : s === 'tested' ? 'border-success/60 bg-success/10 text-success' : 'chip-on'))}
            onClick={() => void updateProduct(db, p.id, { watchStatus: s })}>{t(`watch.${s}` as StringKey)}</button>
        ))}
        {change !== null && <span className={cx('ml-auto text-xs', change < 0 ? 'text-success' : change > 0 ? 'text-danger' : 'text-muted')} data-testid="price-change">{t('wl.priceChange')}: {signed(change)}</span>}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); await updateProduct(db, p.id, { watchNote: note.trim() }); toast(t('pf.updated')); }}>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('wl.note')} aria-label={t('wl.note')} maxLength={500} data-testid="watch-note" />
        <button type="submit" className="btn-secondary shrink-0" disabled={note === p.watchNote}>{t('c.save')}</button>
      </form>
    </li>
  );
}

export function WatchlistPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const comparisons = useLiveQuery(() => db.comparisons.orderBy('createdAt').reverse().toArray(), []);
  const confirm = useConfirm();
  const toast = useToast();
  const [qs, setQs] = useSearchParams();
  const tab = qs.get('tab') === 'compare' ? 'compare' : 'list';
  const [statusFilter, setStatusFilter] = useState<WatchStatus | ''>('');
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState('');
  const cmpId = qs.get('cmp');
  useEffect(() => {
    const c = comparisons?.find((x) => x.id === cmpId);
    if (c) { setSelected(c.productIds); setName(c.name); }
  }, [cmpId, comparisons]);
  if (!products || !comparisons) return <Loading />;
  const saved = products.filter((p) => p.saved);
  const shown = saved.filter((p) => !statusFilter || p.watchStatus === statusFilter);
  const pool = [...saved, ...products.filter((p) => !p.saved)];
  const chosen = selected.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 4 ? (toast(t('wl.maxFour'), 'error'), s) : [...s, id]));

  return (
    <>
      <PageHeader title={t('wl.title')} icon={<Star className="h-6 w-6" />} />
      <div className="mb-4 flex gap-2" role="tablist">
        {(['list', 'compare'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} data-testid={`tab-${k}`} className={cx('chip', tab === k && 'chip-on')}
            onClick={() => setQs((x) => { if (k === 'compare') x.set('tab', 'compare'); else x.delete('tab'); x.delete('cmp'); return x; })}>
            {t(k === 'list' ? 'wl.tabList' : 'wl.tabCompare')}{k === 'list' && <span className="font-mono">{saved.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'list' ? (
        !saved.length ? <EmptyState icon={<Star className="h-6 w-6" />} title={t('wl.empty')} action={<Link to="/products" className="btn-secondary">{t('nav.products')}</Link>} /> : (
          <>
            <div className="mb-3 flex flex-wrap gap-1.5">
              <button type="button" className={cx('chip', !statusFilter && 'chip-on')} onClick={() => setStatusFilter('')}>{t('c.all')}</button>
              {(['watching', 'tested', 'rejected'] as WatchStatus[]).map((s) => <button key={s} type="button" className={cx('chip', statusFilter === s && 'chip-on')} onClick={() => setStatusFilter(s)}>{t(`watch.${s}` as StringKey)} <span className="font-mono">{saved.filter((p) => p.watchStatus === s).length}</span></button>)}
            </div>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="watch-list">{shown.map((p) => <WatchCard key={p.id} p={p} />)}</ul>
          </>
        )
      ) : (
        <div className="space-y-5">
          <Banner>{t('wl.compareHelp')}</Banner>
          {products.length < 2 ? <EmptyState title={t('cp.needTwo')} /> : (
            <div className="flex flex-wrap gap-1.5" data-testid="compare-pool">
              {pool.map((p) => (
                <button key={p.id} type="button" aria-pressed={selected.includes(p.id)} className={cx('chip max-w-[260px]', selected.includes(p.id) && 'chip-on')} onClick={() => toggle(p.id)} data-testid="compare-pick">
                  {p.saved && <Star className="h-3 w-3 shrink-0 fill-current text-warning" />}<span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
          )}
          {chosen.length >= 2 && (
            <>
              <CompareTable products={chosen} />
              <div className="card card-pad flex flex-col gap-2 sm:flex-row sm:items-end">
                <label className="flex-1"><span className="label">{t('wl.compareName')}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} data-testid="compare-name" /></label>
                <button type="button" className="btn-primary" data-testid="compare-save" onClick={async () => {
                  const id = await saveComparison(db, name || chosen.map((p) => p.name.split(' ')[0]).join(' vs '), selected);
                  toast(t('wl.savedCompare'));
                  setQs((x) => { x.set('cmp', id); return x; });
                }}>{t('wl.saveCompare')}</button>
                <button type="button" className="btn-secondary" onClick={() => downloadText(`comparison-${fileStamp()}.csv`, comparisonCsv(chosen))} data-testid="compare-csv"><FileDown className="h-4 w-4" />CSV</button>
              </div>
            </>
          )}
          <section>
            <h2 className="mb-2 font-semibold">{t('wl.savedComparisons')}</h2>
            {!comparisons.length ? <p className="text-sm text-muted">—</p> : (
              <ul className="space-y-2" data-testid="saved-comparisons">
                {comparisons.map((c) => (
                  <li key={c.id} className="card flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                    <button type="button" className="link mr-auto text-left" onClick={() => setQs((x) => { x.set('tab', 'compare'); x.set('cmp', c.id); return x; })}>{c.name}</button>
                    <span className="text-xs text-muted">{c.productIds.length} {t('c.products')} · {formatDate(c.createdAt, lang)}</span>
                    <button type="button" className="btn-ghost px-2" aria-label="CSV" onClick={() => downloadText(`${slug(c.name)}.csv`, comparisonCsv(c.productIds.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p)))}><FileDown className="h-4 w-4" /></button>
                    <Link className="btn-ghost px-2" to={`/print?kind=comparison&id=${c.id}`} aria-label={t('c.exportPdf')}><Printer className="h-4 w-4" /></Link>
                    <button type="button" className="btn-ghost px-2" aria-label={t('c.delete')} onClick={async () => { if (await confirm(t('rp.deleteConfirm'), true)) await db.comparisons.delete(c.id); }}><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
