import type { Marketplace } from './types';

export interface ParsedProductUrl {
  marketplace: Marketplace;
  /** Normalised URL without tracking parameters. */
  url: string;
  productId: string | null;
  shopId: string | null;
  /** Name inferred from the URL slug — an ESTIMATE until checked on the page. */
  suggestedName: string | null;
}

const TRACKING = /^(utm_|sp_atk|xptdk|spm|_r|is_from|scene|share|sender|u_code|source|aff|af_)/i;

const slugToName = (slug: string): string | null => {
  let s = slug;
  try {
    s = decodeURIComponent(slug);
  } catch {
    /* keep raw */
  }
  s = s.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length >= 3 ? s : null;
};

/** Recognise TikTok Shop, Shopee and Lazada product URLs. Returns null for text that is not an http(s) URL. */
export function parseProductUrl(input: string): ParsedProductUrl | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.hash = '';
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const path = u.pathname;
  const clean = u.toString();

  if (/(^|\.)shopee\.com\.my$/.test(host) || host === 'shp.ee') {
    let m = path.match(/^\/(.+)-i\.(\d+)\.(\d+)\/?$/);
    if (m) return { marketplace: 'shopee', url: clean, shopId: m[2]!, productId: m[3]!, suggestedName: slugToName(m[1]!) };
    m = path.match(/^\/product\/(\d+)\/(\d+)\/?$/);
    if (m) return { marketplace: 'shopee', url: clean, shopId: m[1]!, productId: m[2]!, suggestedName: null };
    return { marketplace: 'shopee', url: clean, shopId: null, productId: null, suggestedName: null };
  }
  if (/(^|\.)tiktok\.com$/.test(host)) {
    const m = path.match(/\/product\/(\d+)/) ?? path.match(/\/pdp\/(?:[^/]+\/)?(\d+)/);
    const slug = path.match(/\/pdp\/([^/]+)\/\d+/);
    return { marketplace: 'tiktok', url: clean, shopId: null, productId: m ? m[1]! : null, suggestedName: slug ? slugToName(slug[1]!) : null };
  }
  if (/(^|\.)lazada\.com\.my$/.test(host)) {
    const m = path.match(/\/products\/(.+?)-i(\d+)(?:-s(\d+))?\.html$/);
    if (m) return { marketplace: 'lazada', url: clean, shopId: null, productId: m[2]!, suggestedName: slugToName(m[1]!) };
    return { marketplace: 'lazada', url: clean, shopId: null, productId: null, suggestedName: null };
  }
  return { marketplace: 'other', url: clean, shopId: null, productId: null, suggestedName: null };
}

export const isHttpUrl = (s: string): boolean => parseProductUrl(s) !== null;
