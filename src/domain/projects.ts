import { flexEnd } from './dates';
import { costOf } from './quantity';
import { KINDS, type Allocation, type Data, type Entry, type Kind, type Project } from './types';

/** Time from Craft Days. An activity shared by several projects is split evenly, so no minute counts twice. */
export function trackedMin(projectId: string, entries: Entry[]): number {
  let t = 0;
  for (const e of entries) for (const a of e.activities)
    if (a.minutes && a.projectIds.includes(projectId)) t += a.minutes / a.projectIds.length;
  return Math.round(t);
}
export const actualMin = (p: Project, entries: Entry[]) => Math.max(0, trackedMin(p.id, entries) + p.timeAdjustMin);

export const allocationCost = (a: Allocation, d: Data) => {
  const f = d.fabrics.find(x => x.id === a.fabricId);
  return f ? costOf(f, a.usedCm ?? a.cm) : 0;
};

export function projectCost(p: Project, d: Data) {
  let materials = 0, toBuy = 0;
  const byKind = new Map<Kind, number>();
  for (const a of d.allocations) if (a.projectId === p.id) {
    const f = d.fabrics.find(x => x.id === a.fabricId), cost = allocationCost(a, d);
    if (!f || !cost) continue;
    if (f.status === 'want') toBuy += cost;
    else { materials += cost; byKind.set(f.kind, (byKind.get(f.kind) ?? 0) + cost); }
  }
  const expenses = p.expenses.reduce((s, e) => s + e.amount, 0);
  return { materials, byKind: KINDS.flatMap(k => (byKind.has(k.id) ? [{ kind: k.id, amount: byKind.get(k.id)! }] : [])), expenses, total: materials + expenses, toBuy };
}

export type ProjectSort = 'newest' | 'name' | 'due' | 'status';
const ORDER = { in_progress: 0, planned: 1, on_hold: 2, completed: 3 };
export function sortProjects(list: Project[], by: ProjectSort): Project[] {
  const due = (p: Project) => (p.due ? flexEnd(p.due) : '9999');
  const c: Record<ProjectSort, (a: Project, b: Project) => number> = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    name: (a, b) => a.name.localeCompare(b.name),
    due: (a, b) => due(a).localeCompare(due(b)),
    status: (a, b) => ORDER[a.status] - ORDER[b.status],
  };
  return [...list].sort(c[by]);
}
