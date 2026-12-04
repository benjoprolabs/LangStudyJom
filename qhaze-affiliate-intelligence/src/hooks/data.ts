import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import { getSettings } from '@/db/repo';
import { DEFAULT_SETTINGS, type Product, type Settings } from '@/lib/types';

/** All products (undefined while loading). */
export const useProducts = (): Product[] | undefined => useLiveQuery(() => db.products.toArray(), []);

export const useSettings = (): Settings => useLiveQuery(() => getSettings(db), []) ?? DEFAULT_SETTINGS;

export const useProduct = (id: string | undefined): Product | null | undefined =>
  useLiveQuery(async () => (id ? ((await db.products.get(id)) ?? null) : null), [id]);
