import { getLang, locale, t } from '../i18n';

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function fmtLength(cm: number): string {
  const neg = cm < 0 ? '−' : '';
  const a = Math.abs(Math.round(cm));
  const m = Math.floor(a / 100), c = a % 100;
  if (!m) return c ? `${neg}${c} ${t('cm')}` : `0 ${t('m')}`;
  return `${neg}${m} ${t('m')}${c ? ` ${c} ${t('cm')}` : ''}`;
}
export const fmtMeters = (cm: number) => `${(Math.round(cm) / 100).toLocaleString(locale(), { maximumFractionDigits: 2 })} ${t('m')}`;

export function fmtTime(min: number): string {
  const neg = min < 0 ? '−' : '';
  const a = Math.abs(Math.round(min));
  const h = Math.floor(a / 60), m = a % 60;
  if (!h) return `${neg}${m} ${t('min')}`;
  return `${neg}${h} ${t('h')}${m ? ` ${m} ${t('min')}` : ''}`;
}

/** A number as the user would type it: 12.5 or 12,5. */
export const numText = (n?: number) => (n === undefined ? '' : getLang() === 'ru' ? String(n).replace('.', ',') : String(n));

export const CURRENCIES = ['EUR', 'USD', 'GBP', 'AUD', 'BRL', 'BGN', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'HUF', 'ILS', 'INR', 'JPY', 'KRW', 'KZT', 'MXN', 'NOK', 'NZD', 'PLN', 'RON', 'RSD', 'RUB', 'SEK', 'TRY', 'UAH', 'ZAR'];
export function fmtMoney(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat(locale(), { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

/** Accepts "12,5" as well as "12.5". Returns undefined for blank or non-numeric input. */
export function parseNum(s: string): number | undefined {
  const t = s.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return undefined;
  return Number(t);
}

/** Only web links are ever opened. "example.com/x" becomes "https://example.com/x". */
export function safeUrl(s?: string): string | undefined {
  const t = s?.trim();
  if (!t) return undefined;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^/]+:\d/.test(t) ? t : `https://${t}`;
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(withScheme) ? withScheme : undefined;
}
