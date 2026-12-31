import type { Data, Fabric, Project } from './types';

/** Saved by a newer app than this one. It is left alone rather than guessed at. */
export class NewerDataError extends Error {}

/**
 * Bring saved data up to the current version. Only adds what is missing, never changes or drops anything.
 * Version 1 (sewing only) → 2: projects get a craft, inventory items get a kind.
 */
export function migrate(saved: unknown): Data {
  const d = saved as Omit<Data, 'version'> & { version?: number };
  if ((d.version ?? 1) > 2) throw new NewerDataError('Saved by a newer version of the app');
  return {
    ...d,
    version: 2,
    projects: (d.projects ?? []).map((p): Project => ({ ...p, craft: p.craft ?? 'sewing' })),
    fabrics: (d.fabrics ?? []).map((f): Fabric => ({ ...f, kind: f.kind ?? 'fabric' })),
    allocations: d.allocations ?? [],
    entries: d.entries ?? [],
  };
}
