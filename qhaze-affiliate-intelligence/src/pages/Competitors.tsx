import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Swords } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import { categoryLabel } from '@/lib/categories';
import { db } from '@/db/database';
import { updateProduct } from '@/db/repo';
import { useProducts, useMemoProduct } from '@/hooks/competitors';
import { Banner, cx, EmptyState, FactValue, Loading, MarketplaceBadge, PageHeader, useSignedMoney, useToast } from '@/components/ui';

const STOP = new Set(['dan', 'yang', 'tidak', 'tak', 'ini', 'itu', 'untuk', 'dengan', 'ada', 'the', 'and', 'not', 'is', 'it', 'to', 'a', 'of', 'too', 'very', 'sangat', 'terlalu', 'saya', 'i', 'was', 'but', 'tapi']);

/** Words that recur across competitors' recorded complaints (at least twice). */
export function complaintKeywords(texts: string[]): { word: string; n: number }[] {
  const m = new Map<string, number>();
  for (const text of texts) {
    for (const w of new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])) if (!STOP.has(w)) m.set(w, (m.get(w) ?? 0) + 1);
  }
  return [...m.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([word, n]) => ({ word, n }));
}

export function CompetitorsPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const toast = useToast();
  const signed = useSignedMoney();
  const [qs, setQs] = useSearchParams();
  const mainId = qs.get('product') ?? '';
  const main = useMemoProduct(products, mainId);
  const [sameCat, setSameCat] = useState(true);
  const [chosen, setChosen] = useState<string[]>([]);
  const [diff, setDiff] = useState('');
  useEffect(() => { setChosen(main?.competitorIds ?? []); setDiff(main?.differentiation ?? ''); }, [main?.id, main?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const candidates = useMemo(() => (products ?? []).filter((p) => p.id !== mainId && (!sameCat || !main || p.category === main.category)), [products, mainId, sameCat, main]);
  if (!products) return <Loading />;
  if (products.length < 2) return <><PageHeader title={t('cp.title')} icon={<Swords className="h-6 w-6" />} /><EmptyState title={t('cp.needTwo')} action={<Link to="/products/new" className="btn-primary">{t('pl.add')}</Link>} /></>;

  const comps = products.filter((p) => chosen.includes(p.id));
  const mainPrice = main?.price.value ?? null;
  const compPrices = comps.map((c) => c.price.value).filter((v): v is number => v !== null);
  const avgComp = compPrices.length ? compPrices.reduce((a, b) => a + b, 0) / compPrices.length : null;
  const mostReviewed = [...comps, ...(main ? [main] : [])].filter((p) => p.reviewCount.value !== null).sort((a, b) => b.reviewCount.value! - a.reviewCount.value!)[0];
  const keywords = complaintKeywords([...comps, ...(main ? [main] : [])].map((p) => p.complaints).filter(Boolean));
  const save = async () => {
    if (!main) return;
    await updateProduct(db, main.id, { competitorIds: chosen, differentiation: diff.trim() });
    toast(t('cp.savedList'));
  };

  return (
    <>
      <PageHeader title={t('cp.title')} subtitle={t('cp.help')} icon={<Swords className="h-6 w-6" />} />
      <div className="card card-pad mb-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label><span className="label">{t('cp.main')}</span>
          <select className="input" value={mainId} onChange={(e) => setQs((x) => { x.set('product', e.target.value); return x; })} data-testid="main-product">
            <option value="">{t('cp.choose')}</option>
            {[...products].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="flex min-h-[40px] items-center gap-2 text-sm"><input type="checkbox" checked={sameCat} onChange={(e) => setSameCat(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--primary))]" />{t('cp.sameCategory')}</label>
      </div>
      {!main ? <EmptyState icon={<Swords className="h-6 w-6" />} title={t('cp.choose')} /> : (
        <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
          <section className="card card-pad">
            <h2 className="h-section mb-2">{t('cp.candidates')}</h2>
            {candidates.length ? (
              <ul className="max-h-[420px] space-y-1 overflow-auto">
                {candidates.map((p) => (
                  <li key={p.id}>
                    <label className={cx('flex min-h-[40px] cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2', chosen.includes(p.id) && 'bg-primary/10')}>
                      <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--primary))]" checked={chosen.includes(p.id)} data-testid="competitor-check"
                        onChange={(e) => setChosen((c) => (e.target.checked ? [...c, p.id] : c.filter((x) => x !== p.id)))} />
                      <span className="min-w-0"><span className="line-clamp-2">{p.name}</span><span className="text-xs text-muted">{categoryLabel(p.category, lang)}</span></span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{t('pl.empty')}</p>}
            <button type="button" className="btn-primary mt-3 w-full" onClick={() => void save()} data-testid="save-competitors">{t('cp.saveCompetitors')}</button>
          </section>
          <div className="space-y-5">
            {!comps.length ? <Banner>{t('cp.none')}</Banner> : (
              <>
                <div className="card overflow-x-auto">
                  <table className="tbl" data-testid="competitor-table">
                    <thead><tr><th>{t('c.product')}</th><th>{t('f.price')}</th><th>{t('cp.priceDiff')}</th><th>{t('f.rating')}</th><th>{t('f.reviewCount')}</th><th>{t('f.soldCount')}</th><th>{t('f.sellerCount')}</th><th>{t('f.complaints')}</th></tr></thead>
                    <tbody>
                      {[main, ...comps].map((p, i) => {
                        const d = i > 0 && mainPrice !== null && p.price.value !== null ? p.price.value - mainPrice : null;
                        return (
                          <tr key={p.id} className={i === 0 ? 'bg-primary/5' : ''}>
                            <td className="min-w-[180px]"><Link to={`/products/${p.id}`} className="font-medium hover:text-primary">{p.name}</Link><div className="mt-1"><MarketplaceBadge m={p.marketplace} /></div></td>
                            <td><FactValue fact={p.price} kind="money" /></td>
                            <td className={cx('num font-mono', d !== null && (d < 0 ? 'text-danger' : d > 0 ? 'text-success' : ''))} data-testid={i > 0 ? 'price-diff' : undefined}>
                              {i === 0 ? '—' : d === null ? '—' : `${signed(d)} (${d > 0 ? '+' : ''}${((d / mainPrice!) * 100).toFixed(0)}%)`}
                            </td>
                            <td><FactValue fact={p.rating} kind="rating" /></td>
                            <td><FactValue fact={p.reviewCount} kind="int" /></td>
                            <td><FactValue fact={p.soldCount} kind="int" /></td>
                            <td><FactValue fact={p.sellerCount} kind="int" /></td>
                            <td className="max-w-[240px] text-xs text-muted">{p.complaints || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <section className="card card-pad text-sm" data-testid="competitor-insights">
                  <h2 className="h-section mb-2">{t('cp.insights')}</h2>
                  <ul className="list-disc space-y-1 pl-5">
                    {mainPrice !== null && <li>{t('cp.cheaper', { n: compPrices.filter((v) => v < mainPrice).length })} {t('cp.pricier', { n: compPrices.filter((v) => v > mainPrice).length })}</li>}
                    {mainPrice !== null && avgComp !== null && <li>{t('cp.position', { p: `${mainPrice >= avgComp ? '+' : ''}${(((mainPrice - avgComp) / avgComp) * 100).toFixed(0)}%` })}</li>}
                    {mostReviewed && <li>{t('cp.mostReviews', { name: mostReviewed.name, n: mostReviewed.reviewCount.value!.toLocaleString() })}</li>}
                  </ul>
                  <h3 className="h-section mb-2 mt-4">{t('cp.keywords')}</h3>
                  {keywords.length ? <div className="flex flex-wrap gap-1.5">{keywords.map((k) => <span key={k.word} className="chip">{k.word} <span className="font-mono">×{k.n}</span></span>)}</div> : <p className="text-muted">{t('cp.noComplaints')}</p>}
                </section>
              </>
            )}
            <section className="card card-pad">
              <label><span className="h-section mb-2 block">{t('cp.differentiate')}</span>
                <textarea className="input" rows={3} value={diff} onChange={(e) => setDiff(e.target.value)} maxLength={2000} data-testid="differentiation" />
              </label>
              <button type="button" className="btn-secondary mt-2" onClick={() => void save()}>{t('c.save')}</button>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
