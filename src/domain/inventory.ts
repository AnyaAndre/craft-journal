import { materialKey } from '../i18n';
import { gramsOf, metersOf, unitSize } from './quantity';
import type { Allocation, Data, Fabric, Kind, YarnWeight } from './types';

export type Stock = {
  /** Physically owned right now. */
  onHand: number;
  /** Promised to projects that have not used it yet. */
  reserved: number;
  /** Left for other projects: onHand − reserved. */
  free: number;
  consumed: number;
};

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
export const isReserved = (a: Allocation) => a.usedCm === undefined;
export const allocationsOf = (allocs: Allocation[], fabricId: string) => allocs.filter(a => a.fabricId === fabricId);

/** The single place where stock levels are worked out. Nothing here is ever stored. */
export function stockOf(f: Fabric, allocs: Allocation[]): Stock {
  const mine = allocationsOf(allocs, f.id);
  const reserved = sum(mine.filter(isReserved).map(a => a.cm));
  if (f.status === 'want') return { onHand: 0, reserved, free: 0, consumed: 0 };
  const used = sum(mine.map(a => a.usedCm ?? 0));
  const adjusted = sum(f.adjustments.map(a => a.cm));
  const onHand = f.purchasedCm - used + adjusted;
  const usedElsewhere = -sum(f.adjustments.filter(a => a.kind === 'used').map(a => a.cm));
  return { onHand, reserved, free: onHand - reserved, consumed: used + usedElsewhere };
}

/** Most that one allocation can hold. Fabric still to be bought has no limit. */
export function maxFor(f: Fabric, allocs: Allocation[], allocationId?: string): number {
  if (f.status === 'want') return Infinity;
  const own = allocs.find(a => a.id === allocationId);
  return stockOf(f, allocs).free + (own ? own.usedCm ?? own.cm : 0);
}

export type FabricFilter = {
  status: 'all' | 'in_stock' | 'want';
  reservation: 'all' | 'reserved' | 'free';
  minFreeCm: number;
  fibres: { material: string; min: number }[];
  kind: Kind | 'all';
  // Yarn
  yarnWeights: YarnWeight[];
  brands: string[];
  color: string;
  minG: number;
  minM: number;
};
export const noFilter: FabricFilter = { status: 'all', reservation: 'all', minFreeCm: 0, fibres: [], kind: 'all', yarnWeights: [], brands: [], color: '', minG: 0, minM: 0 };
export const filterCount = (f: FabricFilter) =>
  (f.status !== 'all' ? 1 : 0) + (f.reservation !== 'all' ? 1 : 0) + (f.minFreeCm > 0 ? 1 : 0) + f.fibres.length
  + (f.kind !== 'all' ? 1 : 0) + (f.yarnWeights.length ? 1 : 0) + (f.brands.length ? 1 : 0) + (f.color.trim() ? 1 : 0) + (f.minG > 0 ? 1 : 0) + (f.minM > 0 ? 1 : 0);
const wantsYarn = (f: FabricFilter) => f.yarnWeights.length > 0 || f.brands.length > 0 || !!f.color.trim() || f.minG > 0 || f.minM > 0;

const norm = (s: string) => materialKey(s).toLowerCase();
export const fibrePct = (f: Fabric, material: string) =>
  sum(f.composition.filter(c => norm(c.material) === norm(material) || (norm(material) === 'wool' && norm(c.material) === 'merino wool')).map(c => c.pct));
const has = (text: string | undefined, part: string) => !!text && text.toLowerCase().includes(part.trim().toLowerCase());

export function matches(f: Fabric, allocs: Allocation[], q: FabricFilter): boolean {
  const s = stockOf(f, allocs);
  if (q.status !== 'all' && f.status !== q.status) return false;
  if (q.reservation === 'reserved' && s.reserved <= 0) return false;
  if (q.reservation === 'free' && s.reserved > 0) return false;
  if (q.kind !== 'all' && f.kind !== q.kind) return false;
  if (q.minFreeCm > 0 && (f.kind !== 'fabric' || s.free < q.minFreeCm)) return false;
  if (wantsYarn(q)) {
    if (f.kind !== 'yarn') return false;
    if (q.yarnWeights.length && !(f.yarnWeight && q.yarnWeights.includes(f.yarnWeight))) return false;
    if (q.brands.length && !q.brands.some(b => b.toLowerCase() === f.brand?.trim().toLowerCase())) return false;
    if (q.color.trim() && !has(f.colorName, q.color) && !has(f.colorCode, q.color) && !has(f.name, q.color)) return false;
    // Yarn whose label data is missing can't prove it has enough, so it is left out.
    if (q.minG > 0 && Math.round(gramsOf(f, s.free) ?? -1) < q.minG) return false;
    if (q.minM > 0 && Math.round(metersOf(f, s.free) ?? -1) < q.minM) return false;
  }
  return q.fibres.every(r => { const p = fibrePct(f, r.material); return p > 0 && p >= r.min; });
}

export type FabricSort = 'newest' | 'name' | 'most' | 'least' | 'price';
export function sortFabrics(list: Fabric[], allocs: Allocation[], by: FabricSort): Fabric[] {
  const free = new Map(list.map(f => [f.id, stockOf(f, allocs).free / unitSize(f)]));
  const c: Record<FabricSort, (a: Fabric, b: Fabric) => number> = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    name: (a, b) => a.name.localeCompare(b.name),
    most: (a, b) => free.get(b.id)! - free.get(a.id)!,
    least: (a, b) => free.get(a.id)! - free.get(b.id)!,
    price: (a, b) => (a.pricePerMeter ?? Infinity) - (b.pricePerMeter ?? Infinity),
  };
  return [...list].sort(c[by]);
}

/** Tools are kept, not used up, so they are never reserved. */
export const canReserve = (f: { kind: Kind }) => f.kind !== 'tools';

export const knownBrands = (d: Data): string[] =>
  [...new Map(d.fabrics.filter(f => f.kind === 'yarn' && f.brand?.trim()).map(f => [f.brand!.trim().toLowerCase(), f.brand!.trim()])).values()].sort((a, b) => a.localeCompare(b));

/** Every material the user has typed so far plus the usual ones, without case duplicates. */
export function knownMaterials(d: Data, defaults: string[]): string[] {
  const seen = new Map(defaults.map(m => [norm(m), m]));
  d.fabrics.forEach(f => f.composition.forEach(c => { if (!seen.has(norm(c.material))) seen.set(norm(c.material), materialKey(c.material)); }));
  return [...seen.values()];
}
