import dictionary from '../data/translations-tr.json';
import brands from '../data/brand-names.json';
import models from '../data/models.json';
const protectedNames = new Set([...brands, ...models.models.flatMap((m) => [m.name, m.provider])]);

const overrides: Record<string, string> = {
  Modeller: 'Modeller',
  'Diğer araçlar': 'Diğer araçlar',
  Fiyatlar: 'Fiyatlar',
  Gizlilik: 'Gizlilik',
  'How to use aigotools': 'VeriDostu nasıl kullanılır?',
  Pro: 'Pro',
  'A usable website screenshot is not available yet.':
    'Henüz kullanılabilir bir web sitesi ekran görüntüsü bulunmuyor.',

  Business: 'İş dünyası',
  business: 'iş dünyası',
  Data: 'Veri',
  data: 'veri',
  Design: 'Tasarım',
  design: 'tasarım',
  Development: 'Yazılım geliştirme',
  development: 'yazılım geliştirme',
  Education: 'Eğitim',
  education: 'eğitim',
  Lifestyle: 'Günlük yaşam',
  lifestyle: 'günlük yaşam',
  Marketing: 'Pazarlama',
  marketing: 'pazarlama',
  Media: 'Medya',
  media: 'medya',
  Productivity: 'Verimlilik',
  productivity: 'verimlilik',
  Research: 'Araştırma',
  research: 'araştırma',
  Sales: 'Satış',
  sales: 'satış',
  Writing: 'Yazı',
  writing: 'yazı',
  AI: 'Yapay zekâ',
  'AI tools': 'Yapay zekâ araçları',
  Tools: 'Araçlar',
  Tool: 'Araç',
  Scenarios: 'Senaryolar',
  Scenario: 'Senaryo',
  Free: 'Ücretsiz',
  Paid: 'Ücretli',
  Pricing: 'Fiyatlandırma',
  Features: 'Özellikler',
  Limits: 'Sınırlar',
  Home: 'Ana sayfa',
  About: 'Hakkımızda',
  Contact: 'İletişim',
  Privacy: 'Gizlilik',
  Terms: 'Kullanım koşulları',
  Partnerships: 'İş birliği',
  'Other tools': 'Diğer araçlar',
  'Türkçe katalog': 'Diğer araçlar',
  Verified: 'Kaynak kontrolü yapıldı',
  Unknown: 'Belirtilmemiş',
  No: 'Hayır',
  Yes: 'Evet',
  FAQ: 'Sık sorulan sorular',
  'Frequently asked questions': 'Sık sorulan sorular',
  aigotools: 'VeriDostu',
  AIGOTOOLS: 'VeriDostu',
  'aigotools editorial team': 'VeriDostu içerik ekibi',
  For: 'İçin',
  for: 'için',
  By: 'Hazırlayan',
  Updated: 'Güncellendi',
};
export const normalizeCopy = (value: string) => value.replace(/\s+/g, ' ').trim();
const translations: Record<string, string> = dictionary;
export function turkish(value: string) {
  const key = normalizeCopy(value);
  if (protectedNames.has(key) && !/aigotools/i.test(key)) return value;
  if (/[çğıöşüÇĞİÖŞÜâÂ]/.test(key) && !/aigotools/i.test(key)) return value;
  const translated = overrides[key] ?? translations[key];
  if (!translated)
    return value
      .replace(/aigotools/gi, 'VeriDostu')
      .replace(/\/month\b/g, ' / ay')
      .replace(/\/year\b/g, ' / yıl')
      .replace(/\/week\b/g, ' / hafta')
      .replace(/\/user\b/g, ' / kullanıcı')
      .replace(/\/member\b/g, ' / üye')
      .replace(/\/seat\b/g, ' / kullanıcı')
      .replace(/\/account\b/g, ' / hesap')
      .replace(/annual commitment/g, 'yıllık taahhüt')
      .replace(/per user/g, 'kullanıcı başına')
      .replace(/^Redirecting to:/, 'Yönlendiriliyor:')
      .replace(/^Redirecting from$/, 'Yönlendirilen adres');
  return (
    (value.match(/^\s*/)?.[0] || '') + translated.replace(/aigotools/gi, 'VeriDostu') + (value.match(/\s*$/)?.[0] || '')
  );
}
const untouched = new Set([
  'category',
  '@type',
  '@id',
  '@context',
  'id',
  'slug',
  'categorySlug',
  'path',
  'url',
  'href',
  'source',
  'website',
  'icon',
  'kind',
  'status',
  'currency',
  'priceCurrency',
  'datePublished',
  'dateModified',
  'uploadDate',
  'position',
]);
export function translatePublicJson(value: unknown, key = ''): unknown {
  if (key === 'inLanguage') return 'tr-TR';
  if (untouched.has(key)) return value;
  if (typeof value === 'string') return turkish(value);
  if (Array.isArray(value)) return value.map((item) => translatePublicJson(item, key));
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translatePublicJson(v, k)]));
  return value;
}
