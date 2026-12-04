import Dexie, { type EntityTable } from 'dexie';
import type { Comparison, HistoryEntry, Product, Report, Settings } from '@/lib/types';

/** Local-first database (IndexedDB). Schema changes must add a new version, never edit version 1. */
export class AffiliateDb extends Dexie {
  products!: EntityTable<Product, 'id'>;
  history!: EntityTable<HistoryEntry, 'id'>;
  reports!: EntityTable<Report, 'id'>;
  comparisons!: EntityTable<Comparison, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor(name = 'qhaze-affiliate-intelligence') {
    super(name);
    this.version(1).stores({
      products: 'id, name, category, marketplace, trend, competition, saved, watchStatus, researchDate, updatedAt',
      history: 'id, kind, module, createdAt',
      reports: 'id, kind, createdAt',
      comparisons: 'id, createdAt',
      settings: 'id',
    });
  }
}

export const db = new AffiliateDb();
