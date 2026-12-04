import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { categoryLabel } from '@/lib/categories';
import { commissionPerSale } from '@/lib/money';
import { scoreProduct } from '@/lib/scoring';
import { formatDate } from '@/lib/dates';
import type { Product } from '@/lib/types';
import { CompetitionBadge, ExternalLink, FactValue, MarketplaceBadge, ScoreRing, StatusBadge, TrendBadge, useMoney } from './ui';

/** Metric × product comparison; the best value in numeric rows is highlighted. */
export function CompareTable({ products, print }: { products: Product[]; print?: boolean }) {
  const { t, lang } = useI18n();
  const money = useMoney();
  const scores = products.map((p) => scoreProduct(p));
  const perSales = products.map((p) => commissionPerSale(p.price, p.commissionPct));
  const best = (vals: (number | null)[], high = true) => {
    const xs = vals.filter((v): v is number => v !== null);
    return xs.length > 1 ? (high ? Math.max(...xs) : Math.min(...xs)) : null;
  };
  const hl = (v: number | null, b: number | null) => (v !== null && v === b ? 'text-success font-semibold' : '');
  const bPrice = best(products.map((p) => p.price.value), false);
  const bPct = best(products.map((p) => p.commissionPct.value));
  const bPer = best(perSales.map((x) => x.value));
  const bScore = best(scores.map((s) => s.total));
  const row = (label: StringKey, cells: React.ReactNode[]) => (
    <tr><th scope="row" className="!normal-case !tracking-normal">{t(label)}</th>{cells.map((c, i) => <td key={i}>{c}</td>)}</tr>
  );
  return (
    <div className="card overflow-x-auto">
      <table className="tbl" data-testid="compare-table">
        <thead><tr><th />{products.map((p) => <th key={p.id} className="min-w-[160px] !normal-case !tracking-normal !text-fg">{print ? p.name : <Link to={`/products/${p.id}`} className="hover:text-primary">{p.name}</Link>}</th>)}</tr></thead>
        <tbody>
          {row('f.score', scores.map((s) => <span className={hl(s.total, bScore)}>{print ? `${s.total}/100` : <ScoreRing score={s.total} size={40} />}</span>))}
          {row('f.confidence', scores.map((s) => `${s.confidence}%`))}
          {row('f.marketplace', products.map((p) => <MarketplaceBadge m={p.marketplace} />))}
          {row('f.category', products.map((p) => categoryLabel(p.category, lang)))}
          {row('f.price', products.map((p) => <span className={hl(p.price.value, bPrice)}><FactValue fact={p.price} kind="money" /></span>))}
          {row('f.commissionPct', products.map((p) => <span className={hl(p.commissionPct.value, bPct)}><FactValue fact={p.commissionPct} kind="pct" /></span>))}
          {row('f.perSale', perSales.map((x) => <span className={`inline-flex items-center gap-1.5 ${hl(x.value, bPer)}`}><span className="num">{money(x.value)}</span><StatusBadge status={x.status} compact /></span>))}
          {row('f.rating', products.map((p) => <FactValue fact={p.rating} kind="rating" />))}
          {row('f.reviewCount', products.map((p) => <FactValue fact={p.reviewCount} kind="int" />))}
          {row('f.soldCount', products.map((p) => <FactValue fact={p.soldCount} kind="int" />))}
          {row('f.trend', products.map((p) => <TrendBadge trend={p.trend} />))}
          {row('f.competition', products.map((p) => <CompetitionBadge level={p.competition} />))}
          {row('f.targetAudience', products.map((p) => p.targetAudience || '—'))}
          {row('f.url', products.map((p) => (p.url ? (print ? <span className="break-all text-[10px]">{p.url}</span> : <ExternalLink href={p.url}>{t('c.open')}</ExternalLink>) : '—')))}
          {row('f.researchDate', products.map((p) => formatDate(p.researchDate, lang)))}
        </tbody>
      </table>
    </div>
  );
}
