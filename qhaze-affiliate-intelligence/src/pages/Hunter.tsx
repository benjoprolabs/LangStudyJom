import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Target, X } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import { CATEGORIES, categoryByKey, categoryLabel } from '@/lib/categories';
import { marketplaceSearchUrl } from '@/lib/research';
import { db } from '@/db/database';
import { saveSettings } from '@/db/repo';
import { useProducts, useSettings } from '@/hooks/data';
import { ProductBrowser } from '@/components/products';
import { AddFromUrl } from '@/components/AddFromUrl';
import { ResearchLinksPanel } from '@/components/ResearchLinks';
import { cx, EmptyState, ExternalLink, Loading, PageHeader, useToast } from '@/components/ui';

export function HunterPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const settings = useSettings();
  const toast = useToast();
  const [qs, setQs] = useSearchParams();
  const selected = qs.get('category') ?? '';
  const q = (qs.get('q') ?? '').trim();
  const [niche, setNiche] = useState('');
  if (!products) return <Loading />;

  const counts = new Map<string, number>();
  for (const p of products) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  const customs = [...new Set([...settings.customNiches, ...products.map((p) => p.category).filter((c) => c && !categoryByKey(c))])];
  const ql = q.toLowerCase();
  const matches = (key: string) => !ql || categoryLabel(key, lang).toLowerCase().includes(ql) || key.toLowerCase().includes(ql) || (categoryByKey(key)?.seeds.some((s) => s.includes(ql)) ?? false);
  const visible = [...CATEGORIES.map((c) => c.key), ...customs].filter(matches);
  const choose = (k: string) => setQs((x) => { x.set('category', k); x.delete('q'); return x; });
  const addNiche = async (name: string) => {
    const n = name.trim();
    if (!n || settings.customNiches.includes(n) || categoryByKey(n)) return;
    await saveSettings(db, { customNiches: [...settings.customNiches, n] });
    setNiche('');
    toast(t('st.saved'));
    choose(n);
  };
  const cat = categoryByKey(selected);
  const seeds = cat ? cat.seeds : selected ? [selected] : [];

  return (
    <>
      <PageHeader title={t('hu.title')} subtitle={t('hu.help')} icon={<Target className="h-6 w-6" />} />
      {q && <p className="mb-3 text-sm text-muted">{t('hu.searchHint', { q })}</p>}
      {q && !visible.length && (
        <EmptyState title={t('hu.noMatch')} action={<button type="button" className="btn-primary" onClick={() => void addNiche(q)}><Plus className="h-4 w-4" />{t('hu.addNiche')}: {q}</button>} />
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" data-testid="category-grid">
        {visible.map((k) => (
          <button key={k} type="button" onClick={() => choose(k)} data-testid={`cat-${k}`}
            className={cx('card flex min-h-[72px] flex-col items-start justify-between gap-2 p-3 text-left transition-colors hover:border-primary/50', selected === k && 'border-primary/70 bg-primary/10')}>
            <span className="text-sm font-medium leading-snug">{categoryLabel(k, lang)}</span>
            <span className="text-xs text-muted"><span className="num font-mono text-fg">{counts.get(k) ?? 0}</span> {t('c.products')}{!categoryByKey(k) && ` · ${t('hu.custom')}`}</span>
          </button>
        ))}
      </div>
      <form className="mt-3 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); void addNiche(niche); }}>
        <input className="input" value={niche} onChange={(e) => setNiche(e.target.value)} placeholder={t('hu.nichePlaceholder')} aria-label={t('hu.addNiche')} maxLength={60} data-testid="niche-input" />
        <button type="submit" className="btn-secondary shrink-0" disabled={!niche.trim()}><Plus className="h-4 w-4" />{t('hu.addNiche')}</button>
      </form>
      {settings.customNiches.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">{settings.customNiches.map((n) => (
          <span key={n} className="chip">{n}<button type="button" aria-label={`${t('c.remove')} ${n}`} onClick={() => void saveSettings(db, { customNiches: settings.customNiches.filter((x) => x !== n) })}><X className="h-3 w-3" /></button></span>
        ))}</div>
      )}

      {selected && (
        <div className="mt-8" data-testid="category-detail">
          <h2 className="mb-3 text-lg font-semibold">{categoryLabel(selected, lang)}</h2>
          <div className="grid gap-5 xl:grid-cols-2">
            <section className="card card-pad">
              <h3 className="h-section mb-2">{t('hu.seeds')}</h3>
              <ul className="space-y-2 text-sm">
                {seeds.map((s) => (
                  <li key={s} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium">{s}</span>
                    {settings.marketplaces.filter((m) => m !== 'other').map((m) => { const u = marketplaceSearchUrl(m, s); return u ? <ExternalLink key={m} href={u} className="text-xs">{t(`mk.${m}`)}</ExternalLink> : null; })}
                    <ExternalLink href={`https://trends.google.com/trends/explore?geo=MY&q=${encodeURIComponent(s)}`} className="text-xs">Trends</ExternalLink>
                  </li>
                ))}
              </ul>
            </section>
            <ResearchLinksPanel key={selected} marketplace="all" module="hunter" />
          </div>
          <div className="mt-5"><AddFromUrl category={selected} /></div>
          <h3 className="mb-3 mt-6 font-semibold">{t('hu.inCategory')}</h3>
          <ProductBrowser key={selected} products={products.filter((p) => p.category === selected)} hide={['category']}
            empty={<EmptyState title={t('pl.empty')} action={<Link to={`/products/new?category=${encodeURIComponent(selected)}`} className="btn-primary">{t('hu.addHere')}</Link>} />} />
        </div>
      )}
    </>
  );
}
