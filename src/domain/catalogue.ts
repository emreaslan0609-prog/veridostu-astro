import catalogue from '../data/catalogue.json';
import models from '../data/models.json';
import prices from '../data/prices.json';
import unitDictionary from '../data/price-units-tr.json';
import { turkish } from './turkish';
const unitTranslations: Record<string, string> = unitDictionary;
export const translatedPriceUnit = (value: string | null | undefined) => unitTranslations[value || ''] || value || '';
const translatedPlanName = (value: string) =>
  (unitTranslations[value] || unitTranslations[value.toLowerCase()] || turkish(value))
    .replace(/per month/gi, '/ ay')
    .replace(/per year/gi, '/ yıl')
    .replace(/minimum commitment/gi, 'asgari taahhüt')
    .replace(/billed annually/gi, 'yıllık ödeme')
    .replace(/billed monthly/gi, 'aylık ödeme');
import { sitePath } from './site';
export type CatalogueCard = {
  name: string;
  icon?: string;
  category: string;
  description: string;
  tag: string;
  url: string;
  label: string;
};
const number = (value: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 6 }).format(value);
const money = (value: number | null, currency: string) =>
  value == null ? 'Belirtilmemiş' : `${number(value)} ${currency}`;
export function catalogueCards(kind: string): CatalogueCard[] {
  if (kind === 'models')
    return models.models.map((m) => ({
      name: m.name,
      category: m.provider,
      description: `Bağlam: ${number(m.context)} token\nGirdi: ${money(m.input_price, 'USD')} / 1 milyon token\nÇıktı: ${money(m.output_price, 'USD')} / 1 milyon token\nGirdi türleri: ${m.inputs.map((input) => ({ text: 'metin', image: 'görsel', audio: 'ses', video: 'video', file: 'dosya' })[input] || input).join(', ')}`,
      tag: m.free ? 'Ücretsiz sürüm' : 'Kullanıma göre ücretli',
      url: `https://openrouter.ai/${m.id}`,
      label: 'Model kaynağı ↗',
    }));
  if (kind === 'prices')
    return prices.tools.map((t) => ({
      name: t.name,
      category: t.pricingModelTr || 'Belirtilmemiş',
      description:
        t.plans
          .map(
            (p) =>
              `${translatedPlanName(p.nameTr || p.name)}: ${p.isFree ? 'Ücretsiz' : `Aylık ${money(p.monthly, t.currency)} · Yıllık ödemede aylık ${money(p.annualPerMonth, t.currency)}`}\n${translatedPriceUnit(p.unitTr || p.unit)}`,
          )
          .join('\n\n') + `\nFiyat kontrolü: ${t.pricesCheckedAt || 'Belirtilmemiş'}`,
      tag: t.freePlan ? 'Ücretsiz plan var' : 'Planları inceleyin',
      url: t.url,
      label: 'Fiyat kaynağı ↗',
    }));
  return catalogue.map((t) => ({
    name: t.name,
    icon: `https://www.google.com/s2/favicons?domain=${new URL(t.url).hostname}&sz=128`,
    category: t.category,
    description: t.description,
    tag: t.pricing,
    url: sitePath('/araclar/' + t.id),
    label: 'İncele →',
  }));
}
export const snapshotDates = { models: models.updated, prices: prices.generatedAt };
