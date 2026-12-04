import { useState } from 'react';
import { ExternalLink as ExtIcon, Search } from 'lucide-react';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { researchLinks, type ResearchLink } from '@/lib/research';
import type { Marketplace } from '@/lib/types';
import { db } from '@/db/database';
import { log } from '@/db/repo';
import { useSettings } from '@/hooks/data';
import { cx, useToast } from './ui';

/** Keyword → public research links (opened by the user). Each generated search is recorded in History. */
export function ResearchLinksPanel({ marketplace, module, initialQuery = '', kinds, title }: { marketplace: Marketplace | 'all'; module: string; initialQuery?: string; kinds?: ResearchLink['kind'][]; title?: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const settings = useSettings();
  const [q, setQ] = useState(initialQuery);
  const [links, setLinks] = useState<ResearchLink[]>(() => (initialQuery ? researchLinks(initialQuery, marketplace, settings.googleDomain) : []));
  const generate = async () => {
    const l = researchLinks(q, marketplace, settings.googleDomain).filter((x) => !kinds || kinds.includes(x.kind));
    setLinks(l);
    if (l.length) {
      await log(db, { kind: 'search', module, query: q.trim(), detail: marketplace });
      toast(t('rs.logged'), 'info');
    }
  };
  return (
    <section className="card card-pad" data-testid="research-links">
      <h2 className="flex items-center gap-2 font-semibold"><Search className="h-4 w-4 text-primary" />{title ?? t('rs.links')}</h2>
      <p className="mt-1 text-xs text-muted">{t('rs.linksHelp')}</p>
      <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void generate(); }}>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('rs.query')} aria-label={t('rs.query')} maxLength={120} data-testid="research-query" />
        <button type="submit" className="btn-primary shrink-0" disabled={!q.trim()} data-testid="research-go">{t('rs.go')}</button>
      </form>
      {links.length > 0 && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="research-link-list">
          {links.map((l) => (
            <li key={l.id}>
              <a href={l.url} target={settings.openLinksInNewTab ? '_blank' : undefined} rel="noopener noreferrer nofollow" data-kind={l.kind}
                className={cx('flex min-h-[44px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:border-primary/60', l.kind === 'trend' ? 'border-accent/30' : 'border-border')}>
                <span className="truncate">{t(l.label as StringKey)}</span>
                <ExtIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
