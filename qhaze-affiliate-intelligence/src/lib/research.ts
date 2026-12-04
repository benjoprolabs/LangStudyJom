import type { Marketplace } from './types';

/**
 * Public research entry points. The app cannot read marketplace pages itself (browser security and the
 * marketplaces' terms), so research happens in the user's browser on these public pages; findings are then
 * recorded with a data status. No private affiliate dashboard or internal sales data is accessed.
 */
export interface ResearchLink {
  id: string;
  url: string;
  /** Translation key for the label. */
  label: string;
  kind: 'marketplace' | 'search' | 'trend' | 'affiliate';
}

const q = encodeURIComponent;

export function marketplaceSearchUrl(m: Marketplace, query: string): string | null {
  const text = query.trim();
  if (!text) return null;
  if (m === 'shopee') return `https://shopee.com.my/search?keyword=${q(text)}`;
  if (m === 'lazada') return `https://www.lazada.com.my/catalog/?q=${q(text)}`;
  if (m === 'tiktok') return `https://www.tiktok.com/search?q=${q(text)}`;
  return null;
}

export function researchLinks(query: string, marketplace: Marketplace | 'all', googleDomain = 'www.google.com.my'): ResearchLink[] {
  const text = query.trim();
  if (!text) return [];
  const links: ResearchLink[] = [];
  const add = (id: string, url: string, label: string, kind: ResearchLink['kind']) => links.push({ id, url, label, kind });
  const markets: Marketplace[] = marketplace === 'all' ? ['tiktok', 'shopee', 'lazada'] : [marketplace];
  for (const m of markets) {
    const url = marketplaceSearchUrl(m, text);
    if (url) add(`${m}-search`, url, `links.${m}Search`, 'marketplace');
  }
  const site = marketplace === 'shopee' ? 'shopee.com.my' : marketplace === 'lazada' ? 'lazada.com.my' : marketplace === 'tiktok' ? 'tiktok.com' : null;
  add('google', `https://${googleDomain}/search?q=${q(site ? `${text} site:${site}` : `${text} Malaysia`)}`, site ? 'links.googleSite' : 'links.google', 'search');
  add('google-reviews', `https://${googleDomain}/search?q=${q(`${text} review Malaysia`)}`, 'links.reviews', 'search');
  add('trends', `https://trends.google.com/trends/explore?geo=MY&date=today%203-m&q=${q(text)}`, 'links.trends', 'trend');
  if (marketplace === 'tiktok' || marketplace === 'all') {
    add('tiktok-tag', `https://www.tiktok.com/tag/${q(text.replace(/\s+/g, '').toLowerCase())}`, 'links.tiktokTag', 'trend');
    add('creative-center', 'https://ads.tiktok.com/business/creativecenter/top-products/pc/en?region=MY', 'links.creativeCenter', 'trend');
  }
  return links;
}

/** Where commission rates can be checked by the user (login required; the app never reads them). */
export const AFFILIATE_PORTALS: { marketplace: Marketplace; url: string }[] = [
  { marketplace: 'tiktok', url: 'https://affiliate.tiktok.com/' },
  { marketplace: 'shopee', url: 'https://affiliate.shopee.com.my/' },
  { marketplace: 'lazada', url: 'https://adsense.lazada.com.my/' },
];

/** Public trend sources without login. */
export const TREND_SOURCES: { id: string; url: string }[] = [
  { id: 'googleTrendsMY', url: 'https://trends.google.com/trending?geo=MY' },
  { id: 'creativeCenter', url: 'https://ads.tiktok.com/business/creativecenter/top-products/pc/en?region=MY' },
  { id: 'creativeHashtags', url: 'https://ads.tiktok.com/business/creativecenter/inspiration/popular/hashtag/pc/en?region=MY' },
];
