import { useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { scoreGrade, scoreProduct } from '@/lib/scoring';
import type { Product } from '@/lib/types';
import { Banner, ScoreRing, StatusBadge } from './ui';

export function ScoreBreakdown({ product }: { product: Product }) {
  const { t } = useI18n();
  const s = scoreProduct(product);
  const explain = (basis: string, values: Record<string, string | number>) => {
    const v = { ...values } as Record<string, string | number>;
    if (typeof v.trend === 'string') v.trend = t(`trend.${v.trend}` as StringKey);
    if (typeof v.level === 'string') v.level = t(`comp.${v.level}` as StringKey);
    if (typeof v.perSale === 'number') v.perSale = v.perSale.toFixed(2);
    if (typeof v.price === 'number') v.price = v.price.toFixed(2);
    for (const k of ['sold', 'reviews', 'sellers']) if (typeof v[k] === 'number') v[k] = (v[k] as number).toLocaleString();
    return t(`sc.basis.${basis}` as StringKey, v);
  };
  return (
    <section className="card card-pad" data-testid="score-breakdown">
      <div className="flex items-center gap-4">
        <ScoreRing score={s.total} size={72} />
        <div>
          <h2 className="font-semibold">{t('sc.title')}</h2>
          <p className="text-sm text-muted">{t(`sc.grade.${scoreGrade(s.total)}` as StringKey)} · {t('f.confidence')}: <span className="num" data-testid="confidence">{s.confidence}%</span></p>
        </div>
      </div>
      {s.confidence < 60 && <div className="mt-4"><Banner tone="warning">{t('sc.lowConfidence')}</Banner></div>}
      <ul className="mt-4 space-y-3">
        {s.parts.map((p) => (
          <li key={p.key} data-testid={`score-${p.key}`}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium">{t(`sc.part.${p.key}` as StringKey)}</span>
              <span className="flex items-center gap-2"><StatusBadge status={p.status} compact /><span className="num font-mono">{p.points}/{p.max}</span></span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${(p.points / p.max) * 100}%` }} /></div>
            <p className="mt-1 text-xs text-muted">{explain(p.basis, p.values)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
