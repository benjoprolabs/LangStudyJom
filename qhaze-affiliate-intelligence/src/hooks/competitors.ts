import { useMemo } from 'react';
import type { Product } from '@/lib/types';
export { useProducts } from './data';
export const useMemoProduct = (products: Product[] | undefined, id: string) => useMemo(() => products?.find((p) => p.id === id), [products, id]);
