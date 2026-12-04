/**
 * End-to-end test of every module in a real Chromium against the production build (vite preview).
 * Uses only data the test itself enters — nothing is fetched from marketplaces.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const PORT = 4321;
const BASE = `http://127.0.0.1:${PORT}/`;
const SHOTS = process.env.E2E_SHOTS;
let n = 0;
const ok = (msg) => console.log(`  ✓ ${++n}. ${msg}`);

async function startServer() {
  spawnSync('pkill', ['-f', `vite preview --port ${PORT}`]);
  const p = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: ['ignore', 'pipe', 'inherit'] });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(BASE)).ok) return p; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('preview server did not start');
}

const dl = mkdtempSync(join(tmpdir(), 'qai-dl-'));
async function download(page, click) {
  const [d] = await Promise.all([page.waitForEvent('download'), click()]);
  const path = join(dl, d.suggestedFilename());
  await d.saveAs(path);
  return { name: d.suggestedFilename(), text: readFileSync(path, 'utf-8'), path };
}
const go = (page, hash) => page.goto(`${BASE}#${hash}`);
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function main() {
  const server = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
    ctx.setDefaultTimeout(15000);
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));

    // ── Empty state ──
    await go(page, '/');
    await page.getByText('Mulakan penyelidikan pertama anda').waitFor();
    assert.equal(await page.getByTestId('product-row').count(), 0);
    if (SHOTS) await page.screenshot({ path: join(SHOTS, '01-empty-dashboard.png') });
    ok('Empty database: dashboard shows onboarding, no invented products or figures (Bahasa Melayu by default)');

    // ── Command bar → TikTok research ──
    await page.getByTestId('command-input').fill('/tik');
    await page.getByTestId('command-list').getByText('/tiktok').waitFor();
    await page.getByTestId('command-input').fill('/tiktok kipas mini');
    await page.getByTestId('command-input').press('Enter');
    await page.waitForURL(/#\/research\/tiktok\?q=kipas/);
    const links = page.getByTestId('research-link-list').locator('a');
    await links.first().waitFor();
    const hrefs = await links.evaluateAll((as) => as.map((a) => a.href));
    assert.ok(hrefs.includes('https://www.tiktok.com/search?q=kipas%20mini'), hrefs.join());
    assert.ok(hrefs.some((h) => h.startsWith('https://trends.google.com/trends/explore?geo=MY')));
    await page.getByTestId('research-query').fill('kipas mudah alih');
    await page.getByTestId('research-go').click();
    await page.getByText('Carian direkod dalam Sejarah.').waitFor();
    await page.getByTestId('command-input').fill('/nonsense');
    await page.getByTestId('command-input').press('Enter');
    await page.getByText('Arahan tidak dikenali').waitFor();
    ok('Command bar: suggestions, /tiktok opens TikTok research with public search/trend links; unknown command rejected; search logged');

    // ── Add product from a Shopee link, with validation ──
    await go(page, '/research/shopee');
    await page.getByTestId('url-input').fill('notaurl');
    await page.getByTestId('url-continue').click();
    await page.getByText('Ini bukan pautan http(s) yang sah.').waitFor();
    await page.getByTestId('url-input').fill('https://shopee.com.my/Botol-Air-Sukan-1L-i.12345.67890?sp_atk=x');
    await page.getByTestId('url-detected').getByText('ID 67890').waitFor();
    await page.getByTestId('url-continue').click();
    await page.waitForURL(/#\/products\/new/);
    assert.equal(await page.getByTestId('f-name').inputValue(), 'Botol Air Sukan 1L');
    assert.equal(await page.getByTestId('f-url').inputValue(), 'https://shopee.com.my/Botol-Air-Sukan-1L-i.12345.67890');
    await page.getByTestId('f-name').fill('');
    await page.getByTestId('f-commissionPct').fill('150');
    await page.getByTestId('product-save').click();
    await page.getByText('Wajib diisi.').waitFor();
    await page.getByText('Nilai di luar julat yang dibenarkan.').waitFor();
    await page.getByTestId('f-name').fill('Botol Air Sukan 1L');
    await page.getByTestId('f-category').selectOption('travel');
    await page.getByTestId('f-price').fill('RM39.90');
    await page.getByTestId('f-price-status').selectOption('VERIFIED');
    await page.getByTestId('f-commissionPct').fill('12');
    await page.getByTestId('f-commissionPct-status').selectOption('VERIFIED');
    await page.getByTestId('f-soldCount').fill('2.5k');
    await page.getByTestId('f-soldCount-status').selectOption('VERIFIED');
    await page.getByTestId('f-trend').selectOption('rising');
    await page.getByTestId('f-competition').selectOption('medium');
    await page.getByTestId('f-audience').fill('pelajar dan pekerja pejabat');
    await page.getByRole('radio', { name: 'Potensi video 5' }).click();
    await page.getByRole('radio', { name: 'Pembelian berulang 3' }).click();
    await page.getByTestId('product-save').click();
    await page.getByTestId('product-view').waitFor();
    assert.equal(await page.getByTestId('per-sale').innerText(), 'RM4.79');
    const score = await page.getByTestId('score-breakdown').locator('[data-score]').getAttribute('data-score');
    assert.equal(score, '81');
    assert.equal(await page.getByTestId('confidence').innerText(), '100%');
    await page.getByTestId('score-viral').getByText('ANGGARAN').waitFor();
    if (SHOTS) await page.screenshot({ path: join(SHOTS, '02-product-score.png'), fullPage: true });
    ok('Product from Shopee URL: name/URL prefilled (tracking removed), validation errors shown, saved; RM per sale = 39.90 × 12% = RM4.79; score 81/100 with per-part evidence and data labels');

    // ── More products (manual) ──
    const addManual = async ({ name, mk, cat, price, pct, trend, comp, sold, complaints, video }) => {
      await go(page, '/products/new');
      await page.getByTestId('f-name').fill(name);
      await page.getByTestId('f-marketplace').selectOption(mk);
      await page.getByTestId('f-category').selectOption(cat);
      if (price) await page.getByTestId('f-price').fill(price);
      if (pct) await page.getByTestId('f-commissionPct').fill(pct);
      if (sold) await page.getByTestId('f-soldCount').fill(sold);
      if (trend) await page.getByTestId('f-trend').selectOption(trend);
      if (comp) await page.getByTestId('f-competition').selectOption(comp);
      if (complaints) await page.getByLabel('Aduan pelanggan (daripada ulasan)').fill(complaints);
      if (video) await page.getByRole('radio', { name: `Potensi video ${video}` }).click();
      await page.getByTestId('product-save').click();
      await page.getByTestId('product-view').waitFor();
      return page.url().split('/products/')[1];
    };
    await addManual({ name: 'Kipas Mini USB', mk: 'tiktok', cat: 'tech', price: '8.90', pct: '15', trend: 'exploding', comp: 'high', complaints: 'bateri cepat habis, bising' });
    await addManual({ name: 'Air Fryer 4L', mk: 'lazada', cat: 'home', price: '199', pct: '5', trend: 'evergreen', comp: 'low', video: 4 });
    await addManual({ name: 'Botol Air Kaca 750ml', mk: 'shopee', cat: 'travel', price: '45', pct: '8', trend: 'stable', complaints: 'mudah pecah, bising semasa dibawa' });
    ok('Three more products added manually (TikTok Shop, Lazada, Shopee) with partial data — missing facts stay UNAVAILABLE');

    // ── CSV import with preview and row errors ──
    await go(page, '/export');
    const csv = 'name,price,commission_pct,commission_status,marketplace,category,url,sold_count,trend\nSerum Vitamin C,RM29.90,10%,VERIFIED,shopee,beauty,https://shopee.com.my/serum-i.1.2,1.2k,rising\n,5,,,,,,,\nPasir Kucing 10L,abc,6,,tiktok,Pets,ftp://bad,,evergreen\nBotol dup,10,5,,shopee,travel,https://shopee.com.my/Botol-Air-Sukan-1L-i.12345.67890,,\n';
    const csvPath = join(dl, 'import.csv');
    writeFileSync(csvPath, csv);
    await page.getByTestId('import-file').setInputFiles(csvPath);
    await page.getByTestId('import-preview').getByText('3 produk sedia diimport').waitFor();
    const errText = await page.getByTestId('import-errors').innerText();
    assert.ok(errText.includes('#3') && errText.includes('#4') && errText.includes('pautan tidak sah'), errText);
    await page.getByTestId('import-confirm').click();
    await page.getByText('2 produk diimport, 1 pendua dilangkau.').waitFor();
    ok('CSV import: preview with per-row issues (empty name skipped, invalid number/URL left empty), duplicate URL skipped, 2 imported as UNVERIFIED');

    // ── Dashboard figures ──
    await go(page, '/');
    await page.getByTestId('dashboard-stats').waitFor();
    const stat = async (id) => (await page.getByTestId(id).locator('[data-value]').innerText()).trim();
    assert.equal(await stat('stat-total'), '6');
    assert.equal(await stat('stat-trending'), '3');
    assert.equal(await stat('stat-highcomm'), '3'); // Air Fryer: RM9.95 per sale is just under the RM10 threshold
    assert.equal(await page.getByTestId('top5-item').count(), 5);
    assert.equal(await page.getByTestId('top5-item').first().locator('a').innerText(), 'Botol Air Sukan 1L');
    if (SHOTS) await page.screenshot({ path: join(SHOTS, '03-dashboard.png'), fullPage: true });
    ok('Dashboard: 6 researched, 3 trending, 3 high-commission, Top 5 ranked by score (Botol Air Sukan 1L first); charts from own data');

    // ── Trend scanner ──
    await go(page, '/trends');
    await page.getByTestId('trend-item').nth(2).waitFor();
    assert.equal(await page.getByTestId('trend-item').count(), 3);
    await page.getByTestId('trend-tab-evergreen').click();
    await page.getByTestId('trend-item').filter({ hasText: 'Air Fryer 4L' }).waitFor();
    assert.equal(await page.getByTestId('trend-item').count(), 2);
    const item = page.getByTestId('trend-item').filter({ hasText: 'Air Fryer 4L' });
    await item.getByText('Tiada bukti direkod').waitFor();
    await item.getByTestId('trend-select').selectOption('rising');
    await item.getByLabel('Bukti trend').fill('Google Trends MY naik 3 bulan');
    await item.getByTestId('trend-save').click();
    await page.getByTestId('trend-tab-viral').click();
    await page.getByTestId('trend-item').filter({ hasText: 'Google Trends MY naik' }).waitFor();
    ok('Trend scanner: viral/evergreen tabs, unsupported statuses flagged, trend updated with evidence and research date');

    // ── Price hunter ──
    await go(page, '/price');
    await page.getByTestId('band-ultra').click();
    await page.getByTestId('price-results').getByTestId('result-count').getByText('1 keputusan').waitFor();
    await page.getByTestId('price-min').fill('50');
    await page.getByTestId('price-max').fill('10');
    await page.getByText('Min mesti kurang daripada atau sama dengan maks.').waitFor();
    await go(page, '/price?max=30');
    await page.getByTestId('price-results').getByTestId('result-count').getByText('2 keputusan').waitFor();
    ok('Price hunter: band filter (Ultra Budget = 1), range validation, /cheap range (≤RM30 = 2)');

    // ── Commission hunter ──
    await go(page, '/commission');
    await page.getByTestId('row-per-sale').nth(4).waitFor();
    const perSales = await page.getByTestId('row-per-sale').allInnerTexts();
    assert.deepEqual(perSales, ['RM9.95', 'RM4.79', 'RM3.60', 'RM2.99', 'RM1.34']);
    const comCsv = await download(page, () => page.getByTestId('commission-csv').click());
    assert.ok(comCsv.text.includes('est_500_sales') && comCsv.text.includes('Air Fryer 4L,lazada'), comCsv.text.slice(0, 300));
    await page.getByTestId('min-pct').fill('10');
    await page.waitForTimeout(200);
    assert.equal(await page.getByTestId('commission-row').count(), 3);
    ok('Commission hunter: sorted by RM per sale (Air Fryer RM9.95 first), 10/50/100/500-sale projections, CSV export, minimum % filter');

    // ── Competitor analyzer ──
    const products = await page.evaluate(() => new Promise((res) => { const q = indexedDB.open('qhaze-affiliate-intelligence'); q.onsuccess = () => { const r = q.result.transaction('products').objectStore('products').getAll(); r.onsuccess = () => res(r.result); }; }));
    const main = products.find((p) => p.name === 'Botol Air Sukan 1L');
    await go(page, `/competitors?product=${main.id}`);
    await page.getByTestId('competitor-check').first().check();
    await page.getByTestId('competitor-table').waitFor();
    assert.equal(await page.getByTestId('price-diff').first().innerText(), '+RM5.10 (+13%)');
    await page.getByTestId('competitor-insights').getByText('1 pesaing lebih mahal').waitFor();
    await page.getByTestId('differentiation').fill('Tambah tali bawa; tekankan tahan lasak');
    await page.getByTestId('save-competitors').click();
    await page.getByText('Senarai pesaing disimpan.').waitFor();
    ok('Competitor analyzer: price difference vs main (+RM5.10, +13%), insights, differentiation saved with the competitor list');

    // ── Content studio ──
    await go(page, `/content?product=${main.id}`);
    await page.waitForFunction(() => document.querySelector('[data-testid=content-name]')?.value === 'Botol Air Sukan 1L');
    await page.getByTestId('content-problem').fill('Lupa minum air');
    await page.getByTestId('content-generate').click();
    await page.getByTestId('content-output').waitFor();
    for (const s of ['hooks', 'script15', 'script30', 'faceless', 'demos', 'story', 'ctas', 'hashtags']) await page.getByTestId(`content-${s}`).waitFor();
    const out = (await page.getByTestId('content-output').innerText()).toLowerCase();
    assert.ok(out.includes('rm39.90') && out.includes('lupa minum air') && out.includes('[manfaat utama]'));
    assert.ok(!out.includes('saya dah guna') && !out.includes('terjual'));
    ok('Content studio: hooks, 15s/30s scripts, faceless, demos, story, CTAs, hashtags from product facts; missing facts as [placeholders]; no testimonials');

    // ── Profit calculator via command ──
    await page.getByTestId('command-input').fill('/profit RM49.90 10');
    await page.getByTestId('command-input').press('Enter');
    await page.waitForURL(/#\/profit\?price=49.90&pct=10/);
    await page.getByTestId('pr.perSale').getByText('RM4.99').waitFor();
    await page.getByTestId('pr.daysToTarget').getByText('20').waitFor();
    await page.getByTestId('pr-conversionRate').fill('-1');
    await page.getByText('Masukkan nombor 0 atau lebih.').waitFor();
    ok('Profit calculator: /profit 49.90 10 → RM4.99 per sale, 2 videos × 500 views × 0.5% → 20 days to 100 sales; invalid input rejected; labelled estimates');

    // ── Watchlist and comparison ──
    await go(page, '/products');
    for (const name of ['Botol Air Sukan 1L', 'Kipas Mini USB']) await page.getByTestId('product-row').filter({ hasText: name }).getByTestId('save-toggle').click();
    await go(page, '/watchlist');
    await page.getByTestId('watch-item').nth(1).waitFor();
    assert.equal(await page.getByTestId('watch-item').count(), 2);
    const kipas = page.getByTestId('watch-item').filter({ hasText: 'Kipas Mini USB' });
    await kipas.getByTestId('watch-tested').click();
    await kipas.getByTestId('watch-note').fill('Video ujian 1 siap');
    await kipas.getByRole('button', { name: 'Simpan' }).click();
    await page.getByTestId('tab-compare').click();
    await page.getByTestId('compare-pick').filter({ hasText: 'Botol Air Sukan 1L' }).click();
    await page.getByTestId('compare-pick').filter({ hasText: 'Kipas Mini USB' }).click();
    await page.getByTestId('compare-table').waitFor();
    await page.getByTestId('compare-name').fill('Botol vs Kipas');
    await page.getByTestId('compare-save').click();
    await page.getByTestId('saved-comparisons').getByText('Botol vs Kipas').waitFor();
    const cmpCsv = await download(page, () => page.getByTestId('compare-csv').click());
    assert.ok(cmpCsv.text.startsWith('﻿metric,Botol Air Sukan 1L,Kipas Mini USB'), cmpCsv.text.slice(0, 80));
    ok('Watchlist: save, mark tested, note; compare 2 products side by side, save comparison, comparison CSV');

    // ── Price change tracking ──
    await go(page, `/products/${main.id}?edit=1`);
    await page.getByTestId('f-price').fill('35.90');
    await page.getByTestId('product-save').click();
    await page.getByTestId('price-history').locator('li').nth(1).waitFor();
    await go(page, '/watchlist');
    await page.getByTestId('watch-item').filter({ hasText: 'Botol Air Sukan 1L' }).getByTestId('price-change').getByText('-RM4.00').waitFor();
    ok('Price changes are recorded in the history and shown on the watchlist (−RM4.00)');

    // ── Daily report, save, CSV, PDF view, market report ──
    await page.getByTestId('command-input').fill('/daily');
    await page.getByTestId('command-input').press('Enter');
    await page.waitForURL(/#\/report$/);
    await page.getByTestId('report-row').nth(5).waitFor();
    assert.equal(await page.getByTestId('report-row').count(), 6);
    assert.equal(await page.getByTestId('report-table').locator('thead th').count(), 15);
    await page.getByTestId('save-report').click();
    await page.getByTestId('saved-reports').locator('li').first().waitFor();
    const rcsv = await download(page, () => page.getByTestId('report-csv').click());
    assert.ok(rcsv.text.includes('rank,product_name,category,marketplace,product_url,price'), rcsv.text.slice(0, 120));
    assert.equal(rcsv.text.trim().split('\r\n').length, 7);
    await page.getByTestId('report-pdf').click();
    await page.getByTestId('print-doc').getByTestId('report-row').nth(5).waitFor();
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'A4', landscape: true, printBackground: true });
    await page.emulateMedia({ media: 'screen' });
    assert.ok(pdf.subarray(0, 5).toString() === '%PDF-');
    if (SHOTS) writeFileSync(join(SHOTS, 'report.pdf'), pdf);
    await go(page, '/report?kind=market');
    await page.getByTestId('market-summary').getByText('6 produk dikaji merentasi 5 kategori').waitFor();
    ok('Daily report: Top 20 with all 14 fields (+rank), snapshot saved, CSV (6 rows), printable PDF, full market report summary');

    // ── Product hunter and niches ──
    await page.getByTestId('command-input').fill('/niche kucing');
    await page.getByTestId('command-input').press('Enter');
    await page.getByTestId('cat-pets').click();
    await page.getByTestId('category-detail').getByTestId('product-row').filter({ hasText: 'Pasir Kucing 10L' }).waitFor();
    await page.getByTestId('niche-input').fill('Produk Muslimah');
    await page.getByRole('button', { name: 'Tambah niche' }).click();
    await page.getByTestId('category-detail').getByRole('heading', { name: 'Produk Muslimah' }).waitFor();
    ok('Product hunter: /niche finds Pets by keyword, category shows starter keywords + products; custom niche added');

    // ── History ──
    await go(page, '/history');
    await page.getByTestId('history-item').first().waitFor();
    for (const k of ['search', 'product', 'report', 'comparison', 'import', 'command']) assert.ok(Number(await page.getByTestId(`hist-kind-${k}`).locator('span').innerText()) > 0, k);
    ok('History: searches, product research, reports, comparisons, imports and commands recorded with dates');

    // ── Settings: language, backup, reset, restore ──
    await go(page, '/settings');
    const backup = await download(page, () => page.getByTestId('backup-download').click());
    const b = JSON.parse(backup.text);
    assert.equal(b.app, 'qhaze-affiliate-intelligence');
    assert.equal(b.data.products.length, 6);
    await page.getByTestId('st-language').selectOption('en');
    await page.getByTestId('settings-save').click();
    await page.getByRole('heading', { name: 'Settings', exact: true, level: 1 }).waitFor();
    await page.getByTestId('reset-all').click();
    await page.getByTestId('confirm-ok').click();
    await go(page, '/');
    await page.getByText('Mulakan penyelidikan pertama anda').waitFor(); // language reset with the data
    await go(page, '/settings');
    const bad = join(dl, 'bad.json');
    writeFileSync(bad, '{"app":"other"}');
    await page.getByTestId('restore-file').setInputFiles(bad);
    await page.getByText('bukan sandaran QHAZE').waitFor();
    await page.getByTestId('restore-file').setInputFiles(backup.path);
    await page.getByTestId('confirm-ok').click();
    await page.getByText('Restored', { exact: false }).or(page.getByText('Sandaran dipulihkan: 6 produk.')).first().waitFor();
    await go(page, '/products');
    await page.getByTestId('result-count').getByText('6').waitFor();
    ok('Settings: English UI, JSON backup (6 products), delete-all with confirmation, invalid backup rejected, restore brings everything back');

    // ── Phone layout ──
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    phone.setDefaultTimeout(15000);
    const m = await phone.newPage();
    m.on('pageerror', (e) => errors.push(String(e)));
    await m.goto(`${BASE}#/settings`);
    await m.getByTestId('restore-file').setInputFiles(backup.path);
    await m.getByTestId('confirm-ok').click();
    await m.waitForTimeout(500);
    for (const h of ['/', '/products', '/commission', '/report', '/watchlist', '/trends', '/content', '/profit', '/export', '/hunter']) {
      await m.goto(`${BASE}#${h}`);
      await m.waitForTimeout(350);
      assert.ok((await overflow(m)) <= 0, `no horizontal page scroll on ${h}`);
    }
    await m.goto(`${BASE}#/products`);
    await m.getByTestId('product-card').first().waitFor();
    if (SHOTS) await m.screenshot({ path: join(SHOTS, '04-phone-products.png') });
    await m.getByTestId('menu-button').click();
    await m.getByRole('link', { name: 'Pemburu Komisen' }).click();
    await m.waitForURL(/#\/commission/);
    await m.goto(`${BASE}#/`);
    if (SHOTS) await m.screenshot({ path: join(SHOTS, '05-phone-dashboard.png'), fullPage: true });
    ok('Phone (390px): menu drawer navigation, compact product cards, no horizontal scroll on 10 pages');
    await phone.close();

    assert.deepEqual(errors.filter((e) => !e.includes('Download')), []);
    ok('No console errors');
    console.log(`\nE2E passed (${n} checks).`);
  } finally {
    await browser.close();
    server.kill();
  }
}

main().then(() => process.exit(0), (e) => { console.error('E2E FAILED:', e); process.exit(1); });
