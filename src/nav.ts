import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Kind } from './domain/types';
import { useNavigation } from '@react-navigation/native';

export type Routes = {
  Tabs: undefined;
  Project: { id: string };
  Fabric: { id: string };
  ProjectForm: { id?: string };
  FabricForm: { id?: string; buy?: boolean; kind?: Kind };
  EntryForm: { id?: string; date?: string; projectId?: string };
  AllocationForm: { id?: string; projectId?: string; fabricId?: string };
  ExpenseForm: { projectId: string; id?: string; supplyId?: string };
  SupplyForm: { projectId: string; id?: string };
  TimeForm: { projectId: string };
  Complete: { projectId: string };
  AdjustFabric: { id: string };
  FabricFilter: undefined;
  Settings: undefined;
};
export type ScreenProps<K extends keyof Routes> = NativeStackScreenProps<Routes, K>;
export type Go = <K extends keyof Routes>(...a: undefined extends Routes[K] ? [K] | [K, Routes[K]] : [K, Routes[K]]) => void;
export const useGo = (): Go => { const n = useNavigation<any>(); return ((k: string, p?: object) => n.navigate(k, p)) as Go; };
