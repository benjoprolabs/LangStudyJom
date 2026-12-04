import { categoryByKey } from './categories';

/**
 * AI Affiliate Content Studio — a local, rule-based generator (no paid API). It only uses facts the user
 * supplies; anything unknown becomes a visible [placeholder]. It never writes testimonials, personal
 * experiences, sales claims or results ("I used it for a week", "10,000 sold") — those would be fabricated.
 */
export interface ContentInput {
  name: string;
  category: string;
  price: number | null;
  audience: string;
  problem: string;
  benefit: string;
  feature: string;
  tone: 'casual' | 'professional';
  lang: 'ms' | 'en';
}

export interface ContentPack {
  hooks: string[];
  script15: string[];
  script30: string[];
  faceless: string[];
  demos: string[];
  story: string[];
  ctas: string[];
  hashtags: string[];
  disclaimer: string;
  missing: string[];
}

const tag = (s: string) => '#' + s.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

export function generateContent(i: ContentInput): ContentPack {
  const ms = i.lang === 'ms';
  const missing: string[] = [];
  const ph = (v: string, key: string, msLabel: string, enLabel: string) => {
    if (v.trim()) return v.trim();
    missing.push(key);
    return `[${ms ? msLabel : enLabel}]`;
  };
  const name = ph(i.name, 'name', 'nama produk', 'product name');
  const audience = ph(i.audience, 'audience', 'sasaran pembeli', 'target buyer');
  const problem = ph(i.problem, 'problem', 'masalah yang diselesaikan', 'problem it solves');
  const benefit = ph(i.benefit, 'benefit', 'manfaat utama', 'main benefit');
  const feature = ph(i.feature, 'feature', 'ciri yang boleh ditunjuk', 'feature you can show');
  const price = i.price !== null && i.price > 0 ? `RM${i.price.toFixed(2)}` : ms ? '[harga semasa — semak di halaman produk]' : '[current price — check the product page]';
  const casual = i.tone === 'casual';
  const cat = categoryByKey(i.category);

  const hooks = ms
    ? [
        `${casual ? 'Siapa' : 'Untuk'} ${audience} yang selalu ${problem.toLowerCase()} — tengok ni.`,
        `3 saat untuk faham kenapa ${name} ramai cari.`,
        `Jangan beli ${cat ? cat.ms.toLowerCase() : 'produk ni'} sebelum tengok ciri ini: ${feature}.`,
        `${problem}? Ini satu cara nak atasinya.`,
        `Harga ${price} — apa sebenarnya yang anda dapat?`,
      ]
    : [
        `${casual ? 'If you' : 'For'} ${audience}${casual ? ' always deal with' : ' dealing with'} ${problem.toLowerCase()} — watch this.`,
        `3 seconds to see why people search for ${name}.`,
        `Don't buy ${cat ? cat.en.toLowerCase() : 'this'} before you see this feature: ${feature}.`,
        `${problem}? Here is one way to handle it.`,
        `${price} — what do you actually get?`,
      ];

  const script15 = ms
    ? [
        `0–3s (Hook): "${hooks[0]}"`,
        `3–9s (Tunjuk): Close-up ${feature}. Teks skrin: "${benefit}".`,
        `9–13s (Bukti boleh dilihat): Tunjuk produk digunakan — tiada dakwaan hasil yang anda belum uji.`,
        `13–15s (CTA): "Link ada dalam beg kuning / bakul — semak harga terkini."`,
      ]
    : [
        `0–3s (Hook): "${hooks[0]}"`,
        `3–9s (Show): Close-up of ${feature}. On-screen text: "${benefit}".`,
        `9–13s (Visible proof): Show the product in use — no result claims you have not tested.`,
        `13–15s (CTA): "Link in the basket — check today's price."`,
      ];

  const script30 = ms
    ? [
        `0–3s Hook: "${hooks[3]}"`,
        `3–8s Masalah: Tunjuk situasi ${problem.toLowerCase()} yang biasa dialami ${audience}.`,
        `8–18s Penyelesaian: Perkenalkan ${name}. Demo ${feature} langkah demi langkah.`,
        `18–24s Manfaat: "${benefit}". Sebut harga ${price} dan apa yang ada dalam kotak (semak halaman produk).`,
        `24–27s Jujur: Nyatakan satu perkara yang perlu pembeli tahu (saiz, kesesuaian, cara guna).`,
        `27–30s CTA: "Tekan link produk untuk semak harga dan baucar hari ini."`,
      ]
    : [
        `0–3s Hook: "${hooks[3]}"`,
        `3–8s Problem: Show the everyday ${problem.toLowerCase()} situation for ${audience}.`,
        `8–18s Solution: Introduce ${name}. Demonstrate ${feature} step by step.`,
        `18–24s Benefit: "${benefit}". Mention ${price} and what is in the box (check the product page).`,
        `24–27s Honest note: one thing buyers should know (size, suitability, how to use).`,
        `27–30s CTA: "Tap the product link to check today's price and vouchers."`,
      ];

  const faceless = ms
    ? [
        `Unboxing tangan sahaja: buka bungkusan ${name}, susun isi kandungan, teks skrin untuk setiap komponen.`,
        `Sebelum/selepas situasi (bukan hasil): susunan masalah → guna ${feature} → keadaan tersusun.`,
        `Senarai semak teks skrin: "3 sebab ${audience} pilih ${cat ? cat.ms.toLowerCase() : 'produk'} seperti ini" dengan rakaman B-roll produk.`,
        `ASMR: bunyi semula jadi produk digunakan, tanpa suara, kapsyen ringkas.`,
      ]
    : [
        `Hands-only unboxing: open ${name}, lay out the contents, on-screen text for each part.`,
        `Situation before/after (not results): messy problem setup → use ${feature} → tidy setup.`,
        `On-screen checklist: "3 reasons ${audience} choose ${cat ? cat.en.toLowerCase() : 'products'} like this" over product B-roll.`,
        `ASMR: natural sounds of the product in use, no voice, short captions.`,
      ];

  const demos = ms
    ? [`Demo 1 langkah: tunjuk ${feature} berfungsi dalam satu rakaman tanpa potongan.`, `Perbandingan saiz: letak ${name} di sebelah objek harian (telefon, tangan) untuk skala.`, `Cara guna: 3 langkah pantas dengan teks nombor 1-2-3.`, `Jawab soalan lazim pembeli daripada ruangan ulasan (petik soalan, bukan ulasan palsu).`]
    : [`One-take demo: show ${feature} working with no cuts.`, `Size comparison: place ${name} next to everyday objects (phone, hand) for scale.`, `How-to: 3 quick steps with numbered 1-2-3 text.`, `Answer common buyer questions from the review section (quote questions, never invent reviews).`];

  const story = ms
    ? [`Masalah: ${audience} — ${problem.toLowerCase()}.`, `Ketegangan: kenapa cara biasa tak selesai (huraikan secara umum, tanpa kisah peribadi rekaan).`, `Penyelesaian: ${name} dengan ${feature}.`, `Hasil yang boleh ditunjuk: ${benefit} — tunjuk, jangan janji.`, `Tindakan: semak harga ${price} melalui link.`]
    : [`Problem: ${audience} — ${problem.toLowerCase()}.`, `Tension: why the usual fix falls short (describe generally, no invented personal story).`, `Solution: ${name} with ${feature}.`, `Showable outcome: ${benefit} — show it, don't promise it.`, `Action: check the ${price} price via the link.`];

  const ctas = ms
    ? ['Tekan beg kuning untuk semak harga terkini.', 'Simpan video ni untuk rujukan bila nak beli.', 'Komen "LINK" kalau nak saya kongsi pautan produk.', 'Bandingkan dulu — link ada dalam bio/bakul.']
    : ['Tap the basket to check the latest price.', 'Save this video for when you are ready to buy.', 'Comment "LINK" and I will share the product link.', 'Compare first — the link is in the bio/basket.'];

  const base = ms ? ['#tiktokshopmalaysia', '#shopeemy', '#affiliatemalaysia', '#racunshopee', '#barangviral'] : ['#tiktokshopmalaysia', '#shopeemy', '#tiktokmademebuyit', '#malaysia', '#affiliate'];
  const hashtags = [...new Set([...base, ...(i.name.trim() ? [tag(i.name)] : []), ...(cat ? cat.seeds.slice(0, 2).map(tag) : []), ...(i.audience.trim() ? [tag(i.audience)] : [])])].filter((h) => h.length > 1).slice(0, 10);

  return {
    hooks, script15, script30, faceless, demos, story, ctas, hashtags,
    disclaimer: ms
      ? 'Semua skrip ialah templat. Jangan cipta testimoni, pengalaman peribadi, angka jualan atau hasil yang belum anda sahkan. Nyatakan bahawa ini pautan affiliate.'
      : 'All scripts are templates. Do not invent testimonials, personal experiences, sales figures or results you have not verified. Disclose that this is an affiliate link.',
    missing,
  };
}

/** Plain-text version for copying or saving. */
export function contentToText(p: ContentPack, labels: Record<keyof Omit<ContentPack, 'disclaimer' | 'missing'>, string>): string {
  const sec = (k: keyof typeof labels, items: string[]) => `## ${labels[k]}\n${items.map((x) => `- ${x}`).join('\n')}`;
  return [sec('hooks', p.hooks), sec('script15', p.script15), sec('script30', p.script30), sec('faceless', p.faceless), sec('demos', p.demos), sec('story', p.story), sec('ctas', p.ctas), `## ${labels.hashtags}\n${p.hashtags.join(' ')}`, `\n${p.disclaimer}`].join('\n\n');
}
