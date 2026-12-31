import { create } from 'zustand';
import { noFilter, type FabricFilter, type FabricSort } from '../domain/inventory';
import type { ProjectSort } from '../domain/projects';
import type { Craft, Status } from '../domain/types';

/** What the lists are showing right now. Not saved. */
export const useView = create<{ projectStatus: Status | 'all'; projectCraft: Craft | 'all'; projectSort: ProjectSort; fabricFilter: FabricFilter; fabricSort: FabricSort }>(() => ({
  projectStatus: 'all', projectCraft: 'all', projectSort: 'newest', fabricFilter: noFilter, fabricSort: 'newest',
}));
