/** The 15 core business categories, plus any custom niches the user adds. Keys are stable identifiers. */
export interface Category {
  key: string;
  ms: string;
  en: string;
  /** Search terms used to seed marketplace and trend searches (Malay + English buyers). */
  seeds: string[];
  /** Typical repeat-purchase nature, used only as a hint in the content studio — never as data. */
  consumable: boolean;
}

export const CATEGORIES: Category[] = [
  { key: 'beauty', ms: 'Kecantikan & Penjagaan Kulit', en: 'Beauty & Skincare', seeds: ['skincare', 'serum', 'sunscreen', 'pelembap'], consumable: true },
  { key: 'health', ms: 'Kesihatan & Kesejahteraan', en: 'Health & Wellness', seeds: ['vitamin', 'supplement', 'urut', 'kesihatan'], consumable: true },
  { key: 'home', ms: 'Rumah & Dapur', en: 'Home & Kitchen', seeds: ['peralatan dapur', 'air fryer', 'storage box', 'pembersih'], consumable: false },
  { key: 'tech', ms: 'Teknologi & Gajet', en: 'Technology & Gadgets', seeds: ['earbuds', 'powerbank', 'phone holder', 'smart watch'], consumable: false },
  { key: 'fashion', ms: 'Fesyen & Pakaian', en: 'Fashion & Clothing', seeds: ['baju kurung', 'tudung', 'kemeja', 'seluar'], consumable: false },
  { key: 'food', ms: 'Makanan & Minuman', en: 'Food & Beverage', seeds: ['kerepek', 'sambal', 'kopi', 'snek'], consumable: true },
  { key: 'baby', ms: 'Bayi & Keibubapaan', en: 'Baby & Parenting', seeds: ['lampin', 'botol susu', 'mainan bayi', 'stroller'], consumable: true },
  { key: 'automotive', ms: 'Automotif', en: 'Automotive', seeds: ['aksesori kereta', 'dashcam', 'car vacuum', 'pewangi kereta'], consumable: false },
  { key: 'sports', ms: 'Sukan & Kecergasan', en: 'Sports & Fitness', seeds: ['yoga mat', 'dumbbell', 'kasut lari', 'resistance band'], consumable: false },
  { key: 'pets', ms: 'Haiwan Peliharaan', en: 'Pets', seeds: ['makanan kucing', 'pasir kucing', 'mainan kucing', 'cat litter'], consumable: true },
  { key: 'education', ms: 'Pendidikan & Alat Tulis', en: 'Education & Stationery', seeds: ['alat tulis', 'buku latihan', 'planner', 'pen'], consumable: true },
  { key: 'travel', ms: 'Pelancongan & Luar', en: 'Travel & Outdoor', seeds: ['beg travel', 'khemah', 'botol air', 'luggage'], consumable: false },
  { key: 'gaming', ms: 'Permainan Video', en: 'Gaming', seeds: ['gaming mouse', 'controller', 'headset gaming', 'keyboard'], consumable: false },
  { key: 'furniture', ms: 'Perabot & Hiasan', en: 'Furniture & Decoration', seeds: ['rak', 'lampu hiasan', 'langsir', 'karpet'], consumable: false },
  { key: 'accessories', ms: 'Aksesori Peribadi', en: 'Personal Accessories', seeds: ['jam tangan', 'beg tangan', 'cermin mata', 'dompet'], consumable: false },
];

export const categoryByKey = (key: string): Category | undefined => CATEGORIES.find((c) => c.key === key);

/** Display name for a category key; custom niches are stored as free text and shown as written. */
export const categoryLabel = (key: string, lang: 'ms' | 'en'): string => {
  const c = categoryByKey(key);
  return c ? c[lang] : key || (lang === 'ms' ? 'Tanpa kategori' : 'Uncategorised');
};
