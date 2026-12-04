import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/i18n';
import { categoryLabel } from '@/lib/categories';
import { formatDate } from '@/lib/dates';
import type { ReportRow } from '@/lib/types';
import { CompetitionBadge, ExternalLink, FactValue, MarketplaceBadge, StatusBadge, TrendBadge, useMoney } from './ui';

/** The 14 report fields per product (requirement N), plus rank and confidence. */
export function ReportTable({ rows, print }: { rows: ReportRow[]; print?: boolean }) {
  const { t, lang } = useI18n();
  const money = useMoney();
  return (
    <div className={print ? '' : 'card overflow-x-auto'}>
      <table className="tbl" data-testid="report-table">
        <thead>
          <tr>
            <th>{t('rp.rank')}</th><th>{t('f.name')}</th><th>{t('f.category')}</th><th>{t('f.marketplace')}</th><th>{t('f.url')}</th><th>{t('f.price')}</th><th>{t('f.commissionPct')}</th>
            <th>{t('f.perSale')}</th><th>{t('f.trend')}</th><th>{t('f.competition')}</th><th>{t('f.targetAudience')}</th><th>{t('rp.video')}</th><th>{t('f.score')}</th><th>{t('rp.source')}</th><th>{t('f.researchDate')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.productId}-${i}`} data-testid="report-row">
              <td className="font-mono text-muted">{i + 1}</td>
              <td className="min-w-[180px] font-medium">{print ? r.name : <Link to={`/products/${r.productId}`} className="hover:text-primary">{r.name}</Link>}</td>
              <td>{categoryLabel(r.category, lang)}</td>
              <td><MarketplaceBadge m={r.marketplace} /></td>
              <td className="max-w-[160px]">{r.url ? (print ? <span className="break-all text-[9px]">{r.url}</span> : <ExternalLink href={r.url}>{t('c.open')}</ExternalLink>) : '—'}</td>
              <td><FactValue fact={r.price} kind="money" /></td>
              <td><FactValue fact={r.commissionPct} kind="pct" /></td>
              <td><span className="inline-flex items-center gap-1"><span className="num">{money(r.perSale.value)}</span><StatusBadge status={r.perSale.status} compact /></span></td>
              <td><TrendBadge trend={r.trend} /></td>
              <td><CompetitionBadge level={r.competition} /></td>
              <td className="max-w-[160px] text-xs">{r.targetAudience || '—'}</td>
              <td className="num">{r.videoPotential === null ? '—' : `${r.videoPotential}/5`}</td>
              <td className="num font-mono font-semibold" data-testid="report-score">{r.score}<span className="text-[10px] font-normal text-muted"> · {r.confidence}%</span></td>
              <td className="max-w-[140px] text-xs">{r.source ? (print ? <span className="break-all text-[9px]">{r.source}</span> : <ExternalLink href={r.source}>{(() => { try { return new URL(r.source).hostname.replace(/^www\./, ''); } catch { return r.source; } })()}</ExternalLink>) : '—'}</td>
              <td className="whitespace-nowrap text-xs">{formatDate(r.researchDate, lang)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
