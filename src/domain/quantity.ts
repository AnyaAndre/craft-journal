import { count, locale, t } from '../i18n';
import { fmtLength } from './format';
import type { Fabric } from './types';

type Item = Pick<Fabric, 'kind' | 'skeinG' | 'skeinM' | 'pricePerMeter'>;

/**
 * Yarn is stored as millionths of a skein. A skein is the one thing every yarn has; grams and meters follow from
 * that yarn's own label. So each yarn keeps its own weight-to-length ratio, and yarn without label data still works.
 */
export const SKEIN = 1_000_000;
/** Base units in one priced unit: a meter, a skein or a piece. */
export const unitSize = (f: Pick<Fabric, 'kind'>) => (f.kind === 'fabric' ? 100 : f.kind === 'yarn' ? SKEIN : 1);
export const costOf = (f: Item, q: number) => (q * (f.pricePerMeter ?? 0)) / unitSize(f);

export const gramsOf = (f: Item, q: number) => (f.kind === 'yarn' && f.skeinG ? (q / SKEIN) * f.skeinG : undefined);
export const metersOf = (f: Item, q: number) => (f.kind === 'yarn' && f.skeinM ? (q / SKEIN) * f.skeinM : undefined);

export const num = (n: number, digits = 2) => n.toLocaleString(locale(), { maximumFractionDigits: digits });
// Non-breaking spaces keep a number and its unit on one line.
const whole = (n: number) => num(n, Math.abs(n) < 10 ? 1 : 0);
export const fmtGrams = (g: number) => `${whole(g)}\u00a0${t('g')}`;
export const fmtYarnMeters = (m: number) => `${whole(m)}\u00a0${t('m')}`;
export const fmtSkeins = (q: number) => { const n = Math.round((q / SKEIN) * 100) / 100; return count(n, 'skein').replace(String(n), num(n)); };

/** "2 m 50 cm" for fabric, "150 g, 315 m" for yarn (skeins if the label is unknown), "3 pcs" for the rest. */
export function fmtQty(f: Item, q: number): string {
  if (f.kind === 'fabric') return fmtLength(q);
  if (f.kind !== 'yarn') return `${num(q)} ${t('pcs')}`;
  const g = gramsOf(f, q), m = metersOf(f, q);
  return [g === undefined ? '' : fmtGrams(g), m === undefined ? '' : fmtYarnMeters(m)].filter(Boolean).join(', ') || fmtSkeins(q);
}

/** Amounts are shown rounded, so "all of it" typed from the screen may be a hair too much. Treat that as all of it. */
export function snap(f: Item, q: number, max: number): number {
  if (f.kind !== 'yarn' || q <= max) return q;
  const slack = Math.max(0.005, f.skeinG ? 0.5 / f.skeinG : 0, f.skeinM ? 0.5 / f.skeinM : 0) * SKEIN;
  return q - max <= slack ? max : q;
}
