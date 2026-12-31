import { RU } from './ru';

/**
 * English is the key; ru.ts holds the Russian text. Using a phrase that has no translation is a type error,
 * so `npm run typecheck` finds anything left untranslated.
 */
export type Key = keyof typeof RU;
export type Lang = 'en' | 'ru';
export type LangChoice = 'auto' | Lang;

let lang: Lang = 'en';
export const getLang = () => lang;
export const resolveLang = (choice: LangChoice | undefined, device: Lang): Lang => (choice === 'en' || choice === 'ru' ? choice : device);
export function setLang(l: Lang) {
  lang = l;
  if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = l;
}
export const locale = () => (lang === 'ru' ? 'ru-RU' : 'en');

/** A key may end in "|context" when one English word needs two translations. */
export function t(key: Key, vars?: Record<string, string | number>): string {
  const text: string = lang === 'ru' ? RU[key] : key.split('|')[0];
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
}

/** English: one, many. Russian: 1 проект, 2 проекта, 5 проектов. */
const WORDS = {
  /** Only used after "Show …", so the Russian is in the accusative. */
  item: { en: ['item', 'items'], ru: ['позицию', 'позиции', 'позиций'] },
  skein: { en: ['skein', 'skeins'], ru: ['моток', 'мотка', 'мотков'] },
  project: { en: ['project', 'projects'], ru: ['проект', 'проекта', 'проектов'] },
  activity: { en: ['activity', 'activities'], ru: ['занятие', 'занятия', 'занятий'] },
  day: { en: ['day', 'days'], ru: ['день', 'дня', 'дней'] },
  craftDay: { en: ['craft day', 'craft days'], ru: ['день рукоделия', 'дня рукоделия', 'дней рукоделия'] },
  sewingDay: { en: ['sewing day', 'sewing days'], ru: ['день шитья', 'дня шитья', 'дней шитья'] },
  knittingDay: { en: ['knitting day', 'knitting days'], ru: ['день вязания спицами', 'дня вязания спицами', 'дней вязания спицами'] },
  crochetDay: { en: ['crochet day', 'crochet days'], ru: ['день вязания крючком', 'дня вязания крючком', 'дней вязания крючком'] },
};
export function word(n: number, w: keyof typeof WORDS): string {
  if (lang === 'en') return WORDS[w].en[n === 1 ? 0 : 1];
  if (!Number.isInteger(n)) return WORDS[w].ru[1]; // 1,5 мотка
  const d = n % 10, dd = n % 100;
  return WORDS[w].ru[d === 1 && dd !== 11 ? 0 : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? 1 : 2];
}
export const count = (n: number, w: keyof typeof WORDS) => `${n} ${word(n, w)}`;

/** Common fibres are stored under their English name, so filters and statistics work the same in both languages. */
const FIBRES: Record<string, string> = {
  Cotton: 'Хлопок', Linen: 'Лён', Wool: 'Шерсть', Silk: 'Шёлк', Viscose: 'Вискоза', Polyester: 'Полиэстер',
  Elastane: 'Эластан', Polyamide: 'Полиамид', Lyocell: 'Лиоцелл', Cashmere: 'Кашемир', Hemp: 'Конопля', Acrylic: 'Акрил',
  'Merino wool': 'Меринос', Alpaca: 'Альпака', Mohair: 'Мохер', Bamboo: 'Бамбук',
};
const plain = (s: string) => s.trim().toLowerCase().replace(/ё/g, 'е');
const byName = new Map(Object.entries(FIBRES).flatMap(([en, ru]) => [[plain(en), en], [plain(ru), en]] as [string, string][]));
byName.set('merino', 'Merino wool');
byName.set('nylon', 'Polyamide');
byName.set('нейлон', 'Polyamide');
export const materialKey = (typed: string) => byName.get(plain(typed)) ?? typed.trim();
export const materialLabel = (stored: string) => { const k = materialKey(stored); return lang === 'ru' ? FIBRES[k] ?? k : k; };
