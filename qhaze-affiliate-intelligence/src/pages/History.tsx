import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { History as HistoryIcon, Trash2 } from 'lucide-react';
import { useI18n, tKey } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { formatDate } from '@/lib/dates';
import type { HistoryEntry, HistoryKind } from '@/lib/types';
import { db } from '@/db/database';
import { cx, EmptyState, Loading, PageHeader, useConfirm, useToast } from '@/components/ui';

const KINDS: HistoryKind[] = ['search', 'product', 'report', 'comparison', 'import', 'command'];

function target(h: HistoryEntry): string | null {
  if (h.kind === 'product' && h.refId && h.detail !== 'deleted') return `/products/${h.refId}`;
  if (h.kind === 'report' && h.refId) return `/report?id=${h.refId}`;
  if (h.kind === 'comparison' && h.refId) return `/watchlist?tab=compare&cmp=${h.refId}`;
  if (h.kind === 'command') return h.detail;
  if (h.kind === 'search') {
    const q = encodeURIComponent(h.query);
    if (['tiktok', 'shopee', 'lazada'].includes(h.module)) return `/research/${h.module}?q=${q}`;
    if (h.module === 'trends') return `/trends?q=${q}`;
    if (h.module === 'content') return h.refId ? `/content?product=${h.refId}` : `/content?q=${q}`;
    return `/products?q=${q}`;
  }
  return null;
}

export function HistoryPage() {
  const { t, lang } = useI18n();
  const entries = useLiveQuery(() => db.history.orderBy('createdAt').reverse().limit(1000).toArray(), []);
  const reports = useLiveQuery(() => db.reports.orderBy('createdAt').reverse().toArray(), []);
  const confirm = useConfirm();
  const toast = useToast();
  const [kind, setKind] = useState<HistoryKind | ''>('');
  const [q, setQ] = useState('');
  if (!entries || !reports) return <Loading />;
  const shown = entries.filter((h) => (!kind || h.kind === kind) && (!q.trim() || h.query.toLowerCase().includes(q.trim().toLowerCase())));
  const groups = new Map<string, HistoryEntry[]>();
  for (const h of shown) { const d = h.createdAt.slice(0, 10); groups.set(d, [...(groups.get(d) ?? []), h]); }
  return (
    <>
      <PageHeader title={t('hi.title')} icon={<HistoryIcon className="h-6 w-6" />}
        actions={entries.length > 0 && <button type="button" className="btn-danger" data-testid="clear-history" onClick={async () => { if (await confirm(t('hi.clearConfirm'), true)) { await db.history.clear(); toast(t('hi.clear')); } }}><Trash2 className="h-4 w-4" />{t('hi.clear')}</button>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            <button type="button" className={cx('chip', !kind && 'chip-on')} onClick={() => setKind('')}>{t('c.all')}</button>
            {KINDS.map((k) => <button key={k} type="button" className={cx('chip', kind === k && 'chip-on')} onClick={() => setKind(k)} data-testid={`hist-kind-${k}`}>{t(`hi.kind.${k}` as StringKey)} <span className="font-mono">{entries.filter((h) => h.kind === k).length}</span></button>)}
          </div>
          <input className="input mb-3" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('c.search')} aria-label={t('c.search')} />
          {!shown.length ? <EmptyState icon={<HistoryIcon className="h-6 w-6" />} title={t('hi.empty')} /> : (
            <div className="space-y-4" data-testid="history-list">
              {[...groups.entries()].map(([d, hs]) => (
                <section key={d}>
                  <h2 className="h-section mb-2">{formatDate(`${d}T00:00:00Z`, lang)}</h2>
                  <ul className="card divide-y divide-border/60">
                    {hs.map((h) => {
                      const to = target(h);
                      return (
                        <li key={h.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm" data-testid="history-item" data-kind={h.kind}>
                          <span className="chip pointer-events-none">{t(`hi.kind.${h.kind}` as StringKey)}</span>
                          <span className="min-w-0 flex-1 truncate">{to ? <Link to={to} className="hover:text-primary">{h.query || '—'}</Link> : h.query || '—'}</span>
                          <span className="text-xs text-muted">{h.module} · {tKey(t, `hi.detail.${h.detail}`)} · {new Date(h.createdAt).toLocaleTimeString(lang === 'ms' ? 'ms-MY' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
        <aside className="card card-pad self-start">
          <h2 className="mb-2 font-semibold">{t('hi.reports')}</h2>
          {!reports.length ? <p className="text-sm text-muted">{t('dash.noReports')}</p> : (
            <ul className="space-y-2 text-sm">{reports.map((r) => <li key={r.id}><Link to={`/report?id=${r.id}`} className="link">{r.title}</Link><span className="block text-xs text-muted">{formatDate(r.createdAt, lang, true)} · {r.rows.length} {t('c.products')}</span></li>)}</ul>
          )}
        </aside>
      </div>
    </>
  );
}
