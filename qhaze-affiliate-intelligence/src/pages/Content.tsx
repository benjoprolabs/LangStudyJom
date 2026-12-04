import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Copy, Download, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { CATEGORIES } from '@/lib/categories';
import { contentToText, generateContent, type ContentInput, type ContentPack } from '@/lib/content';
import { downloadText, slug } from '@/lib/download';
import { db } from '@/db/database';
import { log } from '@/db/repo';
import { useProducts } from '@/hooks/data';
import { Banner, cx, EmptyState, Field, Loading, PageHeader } from '@/components/ui';

const SECTIONS = ['hooks', 'script15', 'script30', 'faceless', 'demos', 'story', 'ctas'] as const;

function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn-ghost min-h-[32px] px-2 text-xs" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked: text remains selectable */ }
    }}>{done ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}{done ? t('c.copied') : t('c.copy')}</button>
  );
}

export function ContentPage() {
  const { t, lang } = useI18n();
  const products = useProducts();
  const [qs] = useSearchParams();
  const [productId, setProductId] = useState(qs.get('product') ?? '');
  const [input, setInput] = useState<ContentInput>({ name: '', category: '', price: null, audience: '', problem: '', benefit: '', feature: '', tone: 'casual', lang });
  const [pack, setPack] = useState<ContentPack | null>(null);
  const [nameError, setNameError] = useState(false);
  const set = <K extends keyof ContentInput>(k: K, v: ContentInput[K]) => setInput((x) => ({ ...x, [k]: v }));

  const queryMatch = useMemo(() => {
    const q = (qs.get('q') ?? '').trim().toLowerCase();
    return q ? products?.find((p) => p.name.toLowerCase().includes(q)) : undefined;
  }, [products, qs]);
  useEffect(() => { if (!productId && queryMatch) setProductId(queryMatch.id); }, [queryMatch, productId]);
  useEffect(() => {
    const p = products?.find((x) => x.id === productId);
    if (p) setInput((x) => ({ ...x, name: p.name, category: p.category, price: p.price.value, audience: p.targetAudience, benefit: x.benefit, feature: x.feature, problem: x.problem }));
  }, [productId, products]);
  if (!products) return <Loading />;

  const generate = async () => {
    if (!input.name.trim()) { setNameError(true); return; }
    setNameError(false);
    setPack(generateContent(input));
    await log(db, { kind: 'search', module: 'content', query: input.name.trim(), detail: `content ${input.lang}`, refId: productId || undefined });
  };
  const labels = Object.fromEntries([...SECTIONS, 'hashtags'].map((k) => [k, t(`ct.${k}` as StringKey)])) as Parameters<typeof contentToText>[1];

  return (
    <>
      <PageHeader title={t('ct.title')} subtitle={t('ct.help')} icon={<Sparkles className="h-6 w-6" />} />
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <form className="card card-pad space-y-3 self-start" onSubmit={(e) => { e.preventDefault(); void generate(); }} data-testid="content-form">
          <Field label={t('ct.fromProduct')} htmlFor="ct-product">
            <select id="ct-product" className="input" value={productId} onChange={(e) => setProductId(e.target.value)} data-testid="content-product">
              <option value="">{t('ct.manual')}</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label={t('f.name')} htmlFor="ct-name" error={nameError ? t('c.required') : undefined}>
            <input id="ct-name" className={cx('input', nameError && 'input-error')} value={input.name} onChange={(e) => set('name', e.target.value)} maxLength={200} data-testid="content-name" />
          </Field>
          <Field label={t('f.category')} htmlFor="ct-cat">
            <select id="ct-cat" className="input" value={input.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">—</option>{CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c[lang]}</option>)}
            </select>
          </Field>
          <Field label={t('f.targetAudience')} htmlFor="ct-aud"><input id="ct-aud" className="input" value={input.audience} onChange={(e) => set('audience', e.target.value)} maxLength={120} /></Field>
          <Field label={t('ct.problem')} htmlFor="ct-problem"><input id="ct-problem" className="input" value={input.problem} onChange={(e) => set('problem', e.target.value)} maxLength={200} data-testid="content-problem" /></Field>
          <Field label={t('ct.benefit')} htmlFor="ct-benefit"><input id="ct-benefit" className="input" value={input.benefit} onChange={(e) => set('benefit', e.target.value)} maxLength={200} /></Field>
          <Field label={t('ct.feature')} htmlFor="ct-feature"><input id="ct-feature" className="input" value={input.feature} onChange={(e) => set('feature', e.target.value)} maxLength={200} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('ct.tone')} htmlFor="ct-tone"><select id="ct-tone" className="input" value={input.tone} onChange={(e) => set('tone', e.target.value as ContentInput['tone'])}><option value="casual">{t('ct.casual')}</option><option value="professional">{t('ct.professional')}</option></select></Field>
            <Field label={t('ct.language')} htmlFor="ct-lang"><select id="ct-lang" className="input" value={input.lang} onChange={(e) => set('lang', e.target.value as ContentInput['lang'])}><option value="ms">Bahasa Melayu</option><option value="en">English</option></select></Field>
          </div>
          <button type="submit" className="btn-primary w-full" data-testid="content-generate"><Sparkles className="h-4 w-4" />{t('ct.generate')}</button>
        </form>

        {!pack ? <EmptyState icon={<Sparkles className="h-6 w-6" />} title={t('ct.empty')} /> : (
          <div className="space-y-4" data-testid="content-output">
            <Banner tone="warning">{pack.disclaimer}</Banner>
            {pack.missing.length > 0 && <Banner>{t('ct.missing', { f: pack.missing.map((m) => t(({ name: 'f.name', audience: 'f.targetAudience', problem: 'ct.problem', benefit: 'ct.benefit', feature: 'ct.feature' } as Record<string, StringKey>)[m] ?? 'f.name')).join(', ') })}</Banner>}
            <div className="flex justify-end">
              <button type="button" className="btn-secondary" onClick={() => downloadText(`content-${slug(input.name)}.txt`, contentToText(pack, labels), 'text/plain;charset=utf-8')}><Download className="h-4 w-4" />{t('ct.downloadTxt')}</button>
            </div>
            {SECTIONS.map((k) => (
              <section key={k} className="card card-pad" data-testid={`content-${k}`}>
                <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-semibold">{t(`ct.${k}` as StringKey)}</h2><CopyButton text={pack[k].join('\n')} /></div>
                <ul className="space-y-1.5 text-sm">{pack[k].map((line, i) => <li key={i} className="rounded-lg bg-surface-2/60 px-3 py-2">{line}</li>)}</ul>
              </section>
            ))}
            <section className="card card-pad" data-testid="content-hashtags">
              <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-semibold">{t('ct.hashtags')}</h2><CopyButton text={pack.hashtags.join(' ')} /></div>
              <p className="font-mono text-sm text-accent">{pack.hashtags.join(' ')}</p>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
