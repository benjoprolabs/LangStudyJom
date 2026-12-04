import { toCsv } from './csv';
import type { ReportRow } from './types';

export const REPORT_COLUMNS = [
  'rank', 'product_name', 'category', 'marketplace', 'product_url', 'price', 'price_status', 'commission_pct', 'commission_status',
  'est_earnings_per_sale', 'earnings_status', 'trend_status', 'competition', 'target_audience', 'video_opportunity', 'opportunity_score', 'data_confidence', 'research_source', 'research_date',
];

export const reportCsv = (rows: ReportRow[]) =>
  toCsv(REPORT_COLUMNS, rows.map((r, i) => [
    i + 1, r.name, r.category, r.marketplace, r.url, r.price.value ?? '', r.price.status, r.commissionPct.value ?? '', r.commissionPct.status,
    r.perSale.value ?? '', r.perSale.status, r.trend, r.competition, r.targetAudience, r.videoPotential ?? '', r.score, `${r.confidence}%`, r.source, r.researchDate.slice(0, 10),
  ]));
