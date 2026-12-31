import { round2 } from './format';
import { isReserved, maxFor, stockOf } from './inventory';
import { t } from '../i18n';
import type { Allocation, Data, Entry, Expense, Fabric, ISODate, Project, Status, Supply } from './types';

/** Every change to the data is a pure function here: (data, …) => data. The store only calls these. */
let n = 0;
export const newId = () => `${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some(x => x.id === item.id) ? list.map(x => (x.id === item.id ? item : x)) : [item, ...list];
const without = <T extends { id: string }>(list: T[], id: string) => list.filter(x => x.id !== id);
const patchProject = (d: Data, id: string, f: (p: Project) => Project): Data =>
  ({ ...d, projects: d.projects.map(p => (p.id === id ? f(p) : p)) });

export class RuleError extends Error {}

// Projects -------------------------------------------------------------------
export const saveProject = (d: Data, p: Project): Data => ({ ...d, projects: upsert(d.projects, p) });

export const setStatus = (d: Data, id: string, status: Status, date: ISODate): Data =>
  patchProject(d, id, p => (p.status === status ? p : {
    ...p, status,
    statusLog: [...p.statusLog, { status, date }],
    completedAt: status === 'completed' ? date : undefined,
  }));

/** Finish a project: record what each reservation really used. Whatever is left goes back to stock. */
export function completeProject(d: Data, id: string, date: ISODate, used: Record<string, number>, resultPhoto?: string): Data {
  let next = d;
  for (const a of d.allocations.filter(x => x.projectId === id && isReserved(x))) {
    const f = next.fabrics.find(x => x.id === a.fabricId)!;
    if (f.status === 'want') {
      // It is in a finished project, so it must have been bought: move it to stock with enough to cover every plan.
      const need = next.allocations.filter(x => x.fabricId === f.id)
        .reduce((s, x) => s + (x.id === a.id ? Math.max(x.cm, used[a.id] ?? x.cm) : x.usedCm ?? x.cm), 0);
      next = saveFabric(next, { ...f, status: 'in_stock', purchasedCm: Math.max(f.purchasedCm, need), purchasedAt: date });
    }
    next = saveAllocation(next, { ...a, usedCm: used[a.id] ?? a.cm, usedAt: date });
  }
  next = setStatus(next, id, 'completed', date);
  return patchProject(next, id, p => ({ ...p, completedAt: date, resultPhoto: resultPhoto ?? p.resultPhoto }));
}

/** Reserved material is freed. Material already used stays used, so stock does not jump back up. */
export function deleteProject(d: Data, id: string): Data {
  const mine = d.allocations.filter(a => a.projectId === id);
  return {
    ...d,
    projects: without(d.projects, id),
    allocations: d.allocations.filter(a => a.projectId !== id),
    fabrics: d.fabrics.map(f => {
      const used = mine.filter(a => a.fabricId === f.id && a.usedCm);
      return used.length
        ? { ...f, adjustments: [...f.adjustments, ...used.map(a => ({ id: newId(), date: a.usedAt!, cm: -a.usedCm!, kind: 'used' as const }))] }
        : f;
    }),
    entries: d.entries.map(e => ({ ...e, activities: e.activities.map(a => ({ ...a, projectIds: a.projectIds.filter(x => x !== id) })) })),
  };
}

export const saveExpense = (d: Data, projectId: string, e: Expense): Data =>
  patchProject(d, projectId, p => ({ ...p, expenses: upsert(p.expenses, { ...e, amount: round2(e.amount) }) }));
export const deleteExpense = (d: Data, projectId: string, id: string): Data =>
  patchProject(d, projectId, p => ({ ...p, expenses: without(p.expenses, id) }));
export const saveSupply = (d: Data, projectId: string, s: Supply): Data =>
  patchProject(d, projectId, p => ({ ...p, supplies: p.supplies.some(x => x.id === s.id) ? upsert(p.supplies, s) : [...p.supplies, s] }));
export const deleteSupply = (d: Data, projectId: string, id: string): Data =>
  patchProject(d, projectId, p => ({
    ...p, supplies: without(p.supplies, id),
    expenses: p.expenses.map(e => (e.supplyId === id ? { ...e, supplyId: undefined } : e)),
  }));

// Inventory (fabric, yarn, supplies) --------------------------------------------------------------------
export function saveFabric(d: Data, f: Fabric): Data {
  const next = { ...d, fabrics: upsert(d.fabrics, f) };
  if (f.status === 'in_stock') {
    const s = stockOf(f, d.allocations);
    if (s.onHand < 0) throw new RuleError(t('More of this has been used than that.'));
    if (s.free < 0) throw new RuleError(t('More of this is reserved than that.'));
  } else if (d.allocations.some(a => a.fabricId === f.id && !isReserved(a))) {
    throw new RuleError(t('A project has already used this, so it can’t go back to Want to buy.'));
  }
  return next;
}
export const deleteFabric = (d: Data, id: string): Data =>
  ({ ...d, fabrics: without(d.fabrics, id), allocations: d.allocations.filter(a => a.fabricId !== id) });

/** Set the remaining amount by hand. The difference is logged, so history stays correct. */
export function setOnHand(d: Data, id: string, cm: number, kind: 'used' | 'correction', date: ISODate): Data {
  const f = d.fabrics.find(x => x.id === id)!;
  const diff = cm - stockOf(f, d.allocations).onHand;
  if (!diff) return d;
  return saveFabric(d, { ...f, adjustments: [...f.adjustments, { id: newId(), date, cm: diff, kind: diff > 0 ? 'correction' : kind }] });
}

// Reservations ----------------------------------------------------------------
export function saveAllocation(d: Data, a: Allocation): Data {
  const f = d.fabrics.find(x => x.id === a.fabricId);
  if (!f) throw new RuleError(t('That item no longer exists.'));
  if ((a.usedCm ?? a.cm) > maxFor(f, d.allocations, a.id)) throw new RuleError(t('There isn’t that much available.'));
  return { ...d, allocations: d.allocations.some(x => x.id === a.id) ? d.allocations.map(x => (x.id === a.id ? a : x)) : [...d.allocations, a] };
}
export const deleteAllocation = (d: Data, id: string): Data => ({ ...d, allocations: without(d.allocations, id) });

// Craft days -----------------------------------------------------------------
export const saveEntry = (d: Data, e: Entry): Data => ({ ...d, entries: upsert(d.entries, e) });
export const deleteEntry = (d: Data, id: string): Data => ({ ...d, entries: without(d.entries, id) });

export const photoIds = (d: Data): string[] =>
  [...d.projects.flatMap(p => [p.refPhoto, p.resultPhoto]), ...d.fabrics.map(f => f.photo)].filter(Boolean) as string[];
