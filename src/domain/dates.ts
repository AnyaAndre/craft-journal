import { getLang } from '../i18n';
import type { FlexDate, ISODate } from './types';

const NAMES = {
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    week: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  },
  ru: {
    months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
    short: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
    days: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
    week: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  },
};
/** Russian months change form after a day number: "20 ноября", "20 мая". */
const RU_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const names = () => NAMES[getLang()];
const monthOf = (m: number) => (getLang() === 'ru' ? RU_OF : NAMES.en.months)[m - 1];
const monthOfShort = (m: number) => (getLang() === 'ru' ? RU_OF[m - 1].slice(0, 3) : NAMES.en.short[m - 1]);
export const monthsShort = () => names().short;
export const weekdays = () => names().week;
export const monthTitle = (y: number, m: number) => `${names().months[m - 1]} ${y}`;

const p2 = (n: number) => String(n).padStart(2, '0');
export const iso = (y: number, m: number, d: number): ISODate => `${y}-${p2(m)}-${p2(d)}`;
export const parts = (s: ISODate) => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
export const today = (now = new Date()): ISODate => iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
export const addDays = (s: ISODate, n: number): ISODate => { const { y, m, d } = parts(s); return today(new Date(y, m - 1, d + n)); };
export const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();
export const shiftMonth = (y: number, m: number, by: number) => {
  const i = y * 12 + (m - 1) + by;
  return { y: Math.floor(i / 12), m: (i % 12) + 1 };
};

/** Weeks of a month, Monday first; null for cells outside the month. */
export function monthGrid(y: number, m: number): (ISODate | null)[][] {
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const cells: (ISODate | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth(y, m); d++) cells.push(iso(y, m, d));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export const fmtDate = (s: ISODate) => { const { y, m, d } = parts(s); return `${d} ${monthOfShort(m)} ${y}`; };
export const fmtDayLong = (s: ISODate) => { const { y, m, d } = parts(s); return `${names().days[new Date(y, m - 1, d).getDay()]}, ${d} ${monthOf(m)}`; };
export const fmtFlex = (f: FlexDate) => (f.m ? (f.d ? `${f.d} ${monthOf(f.m)} ${f.y}` : getLang() === 'ru' ? monthTitle(f.y, f.m).toLowerCase() : monthTitle(f.y, f.m)) : String(f.y));
/** Last day the flexible date covers, used for sorting and "overdue". */
export const flexEnd = (f: FlexDate): ISODate => iso(f.y, f.m ?? 12, f.d ?? daysInMonth(f.y, f.m ?? 12));
