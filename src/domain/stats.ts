import { daysInMonth, iso, monthsShort, monthTitle, parts, today } from './dates';
import { stockOf } from './inventory';
import { actualMin } from './projects';
import { costOf, gramsOf, metersOf, SKEIN } from './quantity';
import { materialLabel, t, type Key } from '../i18n';
import { ACTIVITIES, activity, categoryLabel, kindLabel, type ActivityLog, type Craft, type Data, type Fabric, type ISODate, type Project, type Status } from './types';

export type Period = { kind: 'all' } | { kind: 'year'; y: number } | { kind: 'month'; y: number; m: number };
export type Slice = { label: string; value: number };

export function rangeOf(p: Period): [ISODate, ISODate] {
  if (p.kind === 'all') return ['0000-01-01', '9999-12-31'];
  if (p.kind === 'year') return [iso(p.y, 1, 1), iso(p.y, 12, 31)];
  return [iso(p.y, p.m, 1), iso(p.y, p.m, daysInMonth(p.y, p.m))];
}
export const periodLabel = (p: Period) => (p.kind === 'all' ? t('All time') : p.kind === 'year' ? String(p.y) : monthTitle(p.y, p.m));

/** Status a project had at the end of a day; undefined if it did not exist yet. */
export function statusAt(p: Project, date: ISODate): Status | undefined {
  let s: Status | undefined;
  for (const l of p.statusLog) if (l.date <= date) s = l.status;
  return s;
}

const total = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
const add = (m: Map<string, number>, k: string, v: number) => { if (v) m.set(k, (m.get(k) ?? 0) + v); };
const slices = (m: Map<string, number>): Slice[] =>
  [...m].map(([label, value]) => ({ label, value })).filter(s => s.value > 0.004).sort((a, b) => b.value - a.value);

/** Which crafts a logged activity counts for: its projects' crafts, or its own if nothing is linked. Parts add up to 1. */
export function craftParts(log: ActivityLog, projects: Project[]): Map<Craft | undefined, number> {
  const linked = log.projectIds.map(id => projects.find(p => p.id === id)).filter(Boolean) as Project[];
  const m = new Map<Craft | undefined, number>();
  if (!linked.length) m.set(activity(log.type).craft, 1);
  linked.forEach(p => m.set(p.craft, (m.get(p.craft) ?? 0) + 1 / linked.length));
  return m;
}

/** One amount of money, spent once, with everything it can be grouped by. */
type Spend = { amount: number; category: string; material: boolean; craft?: Craft; projectId?: string; stash?: Key };

function spending(d: Data, inP: (x?: ISODate) => boolean): Spend[] {
  const out: Spend[] = [];
  const project = new Map(d.projects.map(p => [p.id, p]));
  for (const f of d.fabrics) if (f.status === 'in_stock' && inP(f.purchasedAt) && f.pricePerMeter) {
    // Money is counted once, at purchase, then shared out to the projects the material went to.
    const mine = d.allocations.filter(a => a.fabricId === f.id);
    const allocated = mine.reduce((n, a) => n + (a.usedCm ?? a.cm), 0);
    const scale = allocated > f.purchasedCm ? f.purchasedCm / allocated : 1;
    const row = { category: kindLabel(f.kind), material: true };
    mine.forEach(a => out.push({ ...row, amount: costOf(f, (a.usedCm ?? a.cm) * scale), projectId: a.projectId, craft: project.get(a.projectId)?.craft }));
    out.push({
      ...row, amount: costOf(f, f.purchasedCm - allocated * scale),
      // Leftover yarn and tools could be for knitting or crochet, so they belong to neither.
      craft: f.kind === 'fabric' || f.kind === 'sewing' ? 'sewing' : undefined,
      stash: f.kind === 'fabric' ? 'Fabric not in a project' : f.kind === 'yarn' ? 'Yarn not in a project' : 'Tools and supplies not in a project',
    });
  }
  for (const p of d.projects) for (const e of p.expenses) if (inP(e.date))
    out.push({ amount: e.amount, category: categoryLabel(e.category), material: false, projectId: p.id, craft: p.craft });
  return out;
}

function yarnStats(d: Data, inP: (x?: ISODate) => boolean, craft: Craft | 'all') {
  const zero = () => ({ g: 0, m: 0, skeins: 0 });
  const purchased = zero(), consumed = zero(), onHand = zero();
  const byFibre = new Map<string, number>();
  let any = false, incomplete = false;
  const put = (to: { g: number; m: number; skeins: number }, f: Fabric, q: number) => {
    to.g += gramsOf(f, q) ?? 0; to.m += metersOf(f, q) ?? 0; to.skeins += q / SKEIN;
  };
  for (const f of d.fabrics) if (f.kind === 'yarn' && f.status === 'in_stock') {
    any = true;
    if (!f.skeinG || !f.skeinM) incomplete = true;
    put(onHand, f, stockOf(f, d.allocations).onHand);
    if (craft === 'all') f.adjustments.forEach(a => { if (a.kind === 'used' && inP(a.date)) put(consumed, f, -a.cm); });
    d.allocations.forEach(a => {
      if (a.fabricId === f.id && a.usedCm && inP(a.usedAt) && (craft === 'all' || d.projects.find(p => p.id === a.projectId)?.craft === craft)) put(consumed, f, a.usedCm);
    });
    if (inP(f.purchasedAt)) { put(purchased, f, f.purchasedCm); addFibres(byFibre, f, gramsOf(f, f.purchasedCm) ?? 0); }
  }
  return { any, incomplete, purchased, consumed, onHand, byFibre: slices(byFibre) };
}

function addFibres(to: Map<string, number>, f: Fabric, amount: number) {
  let known = 0;
  for (const c of f.composition) {
    const name = materialLabel(c.material).toLowerCase();
    add(to, name.charAt(0).toUpperCase() + name.slice(1), (amount * c.pct) / 100);
    known += c.pct;
  }
  add(to, t('Not specified'), (amount * Math.max(0, 100 - known)) / 100);
}

/** Everything on the Statistics tab, for all crafts together or for one of them. */
export function computeStats(d: Data, period: Period, now: ISODate = today(), craft: Craft | 'all' = 'all') {
  const [from, to] = rangeOf(period);
  const inP = (x?: ISODate) => !!x && x >= from && x <= to;
  const asOf = to < now ? to : now;

  // Projects
  const projects = d.projects.filter(p => craft === 'all' || p.craft === craft);
  const created = projects.filter(p => inP(p.createdAt));
  const completed = projects.filter(p => p.status === 'completed' && inP(p.completedAt));
  const at = (s: Status) => projects.filter(p => (period.kind === 'all' ? p.status : statusAt(p, asOf)) === s).length;
  const timed = completed.map(p => actualMin(p, d.entries)).filter(m => m > 0);

  // Fabric
  let purchased = 0, consumed = 0, onHand = 0;
  const byFibre = new Map<string, number>();
  const fabrics = d.fabrics.filter(f => f.kind === 'fabric');
  for (const f of fabrics) if (f.status === 'in_stock') {
    onHand += stockOf(f, d.allocations).onHand;
    f.adjustments.forEach(a => { if (a.kind === 'used' && inP(a.date)) consumed -= a.cm; });
    if (inP(f.purchasedAt)) { purchased += f.purchasedCm; addFibres(byFibre, f, f.purchasedCm); }
  }
  d.allocations.forEach(a => { if (a.usedCm && inP(a.usedAt) && fabrics.some(f => f.id === a.fabricId)) consumed += a.usedCm; });

  // Money
  const spends = spending(d, inP).filter(s => craft === 'all' || s.craft === craft);
  const byCategory = new Map<string, number>(), byProject = new Map<string, number>(), stash = new Map<string, number>();
  let materials = 0, noCraft = 0;
  for (const s of spends) {
    add(byCategory, s.category, s.amount);
    if (s.projectId) add(byProject, s.projectId, s.amount);
    if (s.stash) add(stash, t(s.stash), s.amount);
    if (s.material) materials += s.amount;
    if (!s.craft) noCraft += s.amount;
  }
  const projectSpend = [...byProject].map(([id, value]) => ({ label: d.projects.find(p => p.id === id)?.name ?? '', value }))
    .filter(s => s.value > 0.004).sort((a, b) => b.value - a.value);

  // Activity
  const days = new Set<string>(), timedDays = new Set<string>();
  const count = new Map<string, number>(), mins = new Map<string, number>();
  let minutes = 0, noCraftMinutes = 0;
  for (const e of d.entries) if (inP(e.date)) for (const a of e.activities) {
    const parts = craftParts(a, d.projects), part = craft === 'all' ? 1 : parts.get(craft) ?? 0;
    if (!part) continue;
    days.add(e.date);
    count.set(a.type, (count.get(a.type) ?? 0) + 1);
    if (a.minutes) {
      minutes += a.minutes * part; add(mins, a.type, a.minutes * part); timedDays.add(e.date);
      noCraftMinutes += a.minutes * (parts.get(undefined) ?? 0);
    }
  }

  return {
    projects: {
      created: created.length,
      completed: completed.length,
      inProgress: at('in_progress'),
      onHold: at('on_hold'),
      planned: at('planned'),
      /** Share of the projects created in this period that are finished by now. */
      completionRate: created.length ? created.filter(p => p.status === 'completed').length / created.length : undefined,
      avgMinPerCompleted: timed.length ? timed.reduce((a, b) => a + b, 0) / timed.length : undefined,
    },
    fabric: { purchased, consumed, onHand, byFibre: slices(byFibre) },
    yarn: yarnStats(d, inP, craft),
    money: { total: total(byCategory), materials, noCraft, byProject: [...projectSpend, ...slices(stash)], byCategory: slices(byCategory) },
    activity: {
      days: days.size,
      minutes,
      /** Yarn work that is linked to no project, so it can't be told apart as knitting or crochet. */
      noCraftMinutes: craft === 'all' ? noCraftMinutes : 0,
      avgMinPerDay: timedDays.size ? minutes / timedDays.size : undefined,
      timedDays: timedDays.size,
      byType: ACTIVITIES.filter(a => count.has(a.id))
        .map(a => ({ label: activity(a.id).short, value: count.get(a.id)!, minutes: mins.get(a.id) ?? 0 }))
        .sort((a, b) => b.value - a.value),
    },
    timeline: timeline(d, period, now, craft),
  };
}

/** Craft days per month (or per year once there are several). */
function timeline(d: Data, period: Period, now: ISODate, craft: Craft | 'all'): Slice[] {
  const days = [...new Set(d.entries.filter(e => e.activities.some(a => craft === 'all' || craftParts(a, d.projects).has(craft))).map(e => e.date))];
  if (period.kind === 'month') return [];
  const years = days.map(x => parts(x).y);
  if (period.kind === 'all' && new Set(years).size > 1) {
    const lo = Math.min(...years), hi = Math.max(...years);
    return Array.from({ length: hi - lo + 1 }, (_, i) => ({ label: String(lo + i), value: years.filter(y => y === lo + i).length }));
  }
  const y = period.kind === 'year' ? period.y : years[0] ?? parts(now).y;
  return monthsShort().map((label, i) => ({ label, value: days.filter(x => x.startsWith(iso(y, i + 1, 1).slice(0, 7))).length }));
}

/** First year that has anything recorded, so the period picker knows how far back to go. */
export function firstYear(d: Data, now: ISODate = today()): number {
  const all = [
    ...d.projects.flatMap(p => [p.createdAt, p.completedAt, ...p.expenses.map(e => e.date)]),
    ...d.fabrics.map(f => f.purchasedAt), ...d.entries.map(e => e.date), now,
  ].filter(Boolean) as string[];
  return Math.min(...all.map(x => parts(x).y));
}
