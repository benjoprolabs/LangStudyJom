# QHAZE Affiliate Intelligence v1.0

An affiliate research platform for the Malaysian market: TikTok Shop Malaysia, Shopee Malaysia and Lazada Malaysia,
in RM, with Bahasa Melayu by default (English available). It runs entirely in your browser: no paid API, no API key,
no server, and data stored locally (IndexedDB).

> **Data integrity rule.** The app never invents products, prices, commissions, reviews, sales or URLs. It starts
> empty. Every fact you record has a label — **VERIFIED / DISAHKAN** (confirmed from an accessible source),
> **ESTIMATED / ANGGARAN** (calculated or inferred), **UNVERIFIED / BELUM DISAHKAN** (entered, not confirmed),
> **UNAVAILABLE / TIADA DATA** (no data). Calculations such as RM per sale and earnings projections are always
> labelled as estimates, never as actual earnings.

## Modules (all functional)

| | Module | What it does |
|---|---|---|
| A | Executive Dashboard | Researched products, trending, high-commission (≥10% or ≥RM10/sale), average price, average est. RM per sale, saved, latest reports, Top 5, charts by category / trend / price range |
| B | Viral Trend Scanner | Exploding / rising / stable / evergreen / declining tabs; evidence, research date and source links per product; inline trend update; public trend sources (Google Trends MY, TikTok Creative Center) |
| C | TikTok Shop Research | Keyword → public research links (TikTok search, hashtags, Creative Center, Google, Trends); add product from a TikTok Shop link; category popularity, price, seller and review analysis of your TikTok data; affiliate-portal link to check commissions |
| D | Shopee Research | Same workspace for Shopee Malaysia (and Lazada as an extra source): search, bestseller checks, sellers, reviews, prices |
| E | Product Hunter | The 15 business categories plus your own niches; starter keywords with marketplace/Trends links; products per category |
| F | Price Hunter | RM1–10 Ultra Budget · RM11–30 Budget · RM31–60 Affordable · RM61–150 Mid-Range · RM151+ Premium; custom RM range with validation |
| G | Commission Hunter | Price, commission %, est. RM per sale (= price × %), marketplace, commission verification status, projections for 10/50/100/500 sales, CSV |
| H | Competitor Analyzer | Main product vs chosen competitors: price difference (RM and %), reviews, rating, sold, sellers, complaints, recurring complaint words, differentiation notes |
| I | Opportunity Scoring | Score /100: demand 20, commission 20, pricing 15, viral 15, competition 10, video 10, repeat 10 — each part explained with its evidence and data label, plus a data-confidence %; missing data scores 0, never assumed |
| J | AI Affiliate Content Studio | Hooks, 15 s and 30 s scripts, faceless concepts, demos, problem–solution story, CTAs, hashtags (Malay or English), from the product's facts only; unknown facts become visible `[placeholders]`; no testimonials or invented experiences |
| K | Profit Calculator | Price, commission %, target sales, videos/day, assumed views/video, conversion %, period → per-sale, target earnings, projected sales and commission, days to target; validated, labelled hypothetical |
| L | Product Watchlist | Save, notes, watching / tested / rejected, price-change tracking (every price edit is recorded), compare 2–4 products, saved comparisons |
| M | Research History | Searches, product research, reports, comparisons, imports and commands, by date, filterable, re-openable |
| N | Daily Intelligence Report | Top 20 (configurable) with the 14 required fields + rank + confidence; save as a dated snapshot; full market report |
| O | Export Center | Products CSV (all / watchlist), CSV import with preview and per-row errors (duplicates skipped), CSV template, report and comparison CSV, PDF via the print view |
| P | Settings | Language, display currency (+ your own rate), marketplaces, default price filter, research preferences, data-source settings, custom niches, backup / restore / delete-all |

**Commands** (type in the top bar, or press `/`): `/daily` `/viral` `/cheap` `/highcommission` `/evergreen`
`/niche <category>` `/tiktok [keyword]` `/shopee [keyword]` `/compare` `/profit [price] [percent]` `/content [product]`
`/top20` `/report`. Plain text searches your products.

## How research works (and why there is no "live scraping")

A browser app cannot read TikTok Shop, Shopee or Lazada pages itself (browser cross-origin rules), the marketplaces'
terms restrict automated collection, and affiliate dashboards need your login. So the app does **not** pretend to
have live or internal marketplace data. Instead it supports the honest alternatives:

1. **Public research links** generated from a keyword (marketplace search, Google site search, reviews, Google
   Trends Malaysia, TikTok hashtags, TikTok Creative Center) — opened in your browser.
2. **Manual product URL input** — paste a product link; the app detects the marketplace, IDs and a suggested name
   from the link itself (removing tracking parameters) and opens a pre-filled form.
3. **Recording what you saw** with the correct data label and the research date and sources.
4. **CSV import** of product lists you prepared yourself.
5. **Affiliate portal links** (TikTok Shop Affiliate, Shopee Affiliate, Lazada Affiliate) to verify commission rates
   yourself.

## Technology and why

React 19 + TypeScript + Vite + Tailwind CSS, IndexedDB through Dexie, react-router (hash routing), lucide icons.
Chosen because it builds to static files that work from any host or locally, needs no server or paid service, keeps
data on the device, and the same stack is proven elsewhere in this repository. IndexedDB (not SQLite) is used because
it is built into every browser — no native module or server is needed. The data layer is isolated in `src/db`, so
cloud sync can be added later without changing the modules.

```
src/lib        pure domain logic (types, money & commissions, scoring, CSV, URL parsing, commands, content, stats) — unit-tested
src/db         IndexedDB schema and repositories (validation, price history, import, reports, comparisons, backup/restore) — unit-tested
src/i18n       every UI string as [Bahasa Melayu, English]
src/components layout + command bar, product browser (search/filter/sort, table + phone cards), forms, score breakdown, tables
src/pages      the 16 modules + product page + print view
scripts/e2e.mjs end-to-end test of every workflow in Chromium (desktop and 390 px phone)
```

## Installation and running

Requirements: Node.js 20+ and npm.

```bash
cd qhaze-affiliate-intelligence
npm install
npm run dev        # development server → http://localhost:5173
npm run build      # production build → dist/
npm run preview    # serve the production build → http://localhost:4173
```

`dist/` is a static site (relative paths, hash routing): open it from any static host or web server. Opening
`dist/index.html` straight from the file system is not supported by most browsers for module scripts — use
`npm run preview` or any static server.

## Database backup and restore

Data lives only in the browser profile you use (IndexedDB database `qhaze-affiliate-intelligence`). Clearing site
data, private windows and another browser or device will not have it.

- **Back up:** Settings → *Muat turun sandaran (.json)* / *Download backup*. The file contains all products, reports,
  comparisons, history and settings.
- **Restore:** Settings → *Pulihkan daripada sandaran* / *Restore from backup* → choose the file → confirm. The file is
  validated first; an invalid file changes nothing. A valid one replaces all current data in one transaction.
- **Move to another device:** back up on one, restore on the other.
- Products can also be exported/imported as CSV (Export Center) for use in spreadsheets.

## Tests

```bash
npm test           # 49 unit tests: commissions, price bands, profit maths, scoring, URL parsing, CSV import/export,
                   # commands, content generator, dashboard stats, repositories, backup/restore
npm run build && npm run test:e2e   # 20 end-to-end checks in Chromium (desktop + phone)
```

### Feature testing checklist (all covered by `npm run test:e2e`; use it for manual checks too)

- [ ] Empty database shows onboarding, no invented data, Bahasa Melayu by default
- [ ] Command bar suggestions; `/tiktok kipas mini` opens TikTok research with public links; unknown command rejected
- [ ] Add product from a Shopee link: name and clean URL pre-filled; empty name and 150% commission rejected
- [ ] RM per sale 39.90 × 12% = RM4.79; score breakdown shows 7 parts with labels and confidence
- [ ] CSV import preview lists row issues; duplicate URL skipped; imported values UNVERIFIED
- [ ] Dashboard counts and Top 5 match the data
- [ ] Trend tabs, missing evidence flagged, trend update with evidence
- [ ] Price bands and custom range (min > max rejected); `/cheap` = up to RM30
- [ ] Commission table sorted by RM per sale with 10/50/100/500 projections; CSV
- [ ] Competitor price difference and insights; differentiation saved
- [ ] Content studio sections generated from facts; placeholders for unknowns; no testimonials
- [ ] `/profit 49.90 10` → RM4.99 per sale; negative input rejected
- [ ] Watchlist save / tested / note; compare 2–4; saved comparison; CSV
- [ ] Price edit appears in price history and as a watchlist price change
- [ ] Daily report (Top 20, 14 fields), saved snapshot, CSV, PDF print view, market report
- [ ] `/niche kucing` → Pets; custom niche added
- [ ] History records searches, products, reports, comparisons, imports, commands
- [ ] English UI; backup download; delete all; invalid backup rejected; restore
- [ ] Phone width: drawer navigation, product cards, no horizontal scrolling
- [ ] No console errors

## Known limitations

- **No live marketplace data.** No scraping, no official marketplace API, no access to affiliate dashboards or
  internal sales data (see "How research works"). Figures are only as current as your last check — each product shows
  its research date.
- **Trend status is a judgement you record** from evidence (Google Trends, Creative Center, videos); the app shows
  whether evidence was recorded.
- **Content Studio is rule-based templates**, not a large language model (no paid API by default). Review every
  script; disclose affiliate links as the platforms require.
- **Profit projections are hypothetical**: they follow your assumptions (views, conversion), not real performance.
- **Other currencies** use a rate you enter; no exchange-rate service is used. Stored values are always RM.
- **PDF export** uses the browser print dialog (“Save as PDF”); embedded or sandboxed viewers may block printing or
  downloads — open the app in a normal browser tab for those.
- **Single device / browser** until cloud sync is added; use backup/restore to move data.
- Product names suggested from URLs are taken from the link text and labelled for checking.

## Future cloud deployment

The build is static, so hosting is simple; sync needs a small backend.

1. **Hosting (no backend):** deploy `dist/` to any static host — e.g. Cloudflare Pages, Netlify, Vercel, GitHub Pages
   or an S3/CloudFront bucket. Build command `npm run build`, output `dist`. Hash routing means no rewrite rules are
   needed. Each user's data stays in their own browser.
2. **Cloud sync (later):** add a service with authentication (for example Supabase, Firebase or a small Node/Postgres
   API). Every record already has a UUID and `createdAt`/`updatedAt`, which supports last-write-wins sync. Implement
   sync in `src/db` (push local changes, pull remote changes by `updatedAt`) — pages read through the same hooks and
   do not change. Keep the backup format (`app`, `schema`, `data`) as the import/export contract.
3. **Optional server-side research:** a backend job could collect public data where the marketplaces' terms and
   official APIs allow (e.g. an approved affiliate API), storing results as VERIFIED with source and date. Respect
   robots.txt and terms of service; never store personal data.
4. **Optional LLM content:** the Content Studio's input/output types (`src/lib/content.ts`) can be backed by an LLM
   endpoint later, with the same rule: only supplied facts, no fabricated testimonials.
