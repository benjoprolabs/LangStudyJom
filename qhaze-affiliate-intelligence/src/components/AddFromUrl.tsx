import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2 } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { parseProductUrl } from '@/lib/url';
import { db } from '@/db/database';

/** Paste a product link → detected marketplace/IDs → the new-product form, pre-filled. Never fetches the page. */
export function AddFromUrl({ category }: { category?: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const parsed = text.trim() ? parseProductUrl(text) : null;
  const go = async () => {
    if (!parsed) { setError(t('url.invalid')); return; }
    if (await db.products.filter((p) => p.url === parsed.url).count()) { setError(t('url.duplicate')); return; }
    const qs = new URLSearchParams({ url: parsed.url, marketplace: parsed.marketplace });
    if (parsed.suggestedName) qs.set('name', parsed.suggestedName);
    if (category) qs.set('category', category);
    navigate(`/products/new?${qs}`);
  };
  return (
    <section className="card card-pad" data-testid="add-from-url">
      <h2 className="flex items-center gap-2 font-semibold"><Link2 className="h-4 w-4 text-primary" />{t('url.title')}</h2>
      <p className="mt-1 text-xs text-muted">{t('url.help')}</p>
      <form className="mt-3 flex flex-col gap-2 sm:flex-row" noValidate onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <input className="input" type="url" inputMode="url" placeholder={t('url.placeholder')} value={text} aria-label={t('f.url')} data-testid="url-input"
          onChange={(e) => { setText(e.target.value); setError(''); }} />
        <button type="submit" className="btn-primary shrink-0" data-testid="url-continue">{t('url.continue')}</button>
      </form>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
      {parsed && !error && (
        <p className="mt-2 text-xs text-muted" data-testid="url-detected">
          {t('url.detected', { m: t(`mk.${parsed.marketplace}` as StringKey), id: parsed.productId ? ` · ID ${parsed.productId}` : '' })}
          {parsed.suggestedName && <> · “{parsed.suggestedName}”</>}
        </p>
      )}
    </section>
  );
}
