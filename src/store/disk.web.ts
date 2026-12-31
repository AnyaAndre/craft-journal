import { idb } from './idb';

export const readItem = async (key: string) => ((await idb('kv', 'readonly', s => s.get(key))) as string | undefined) ?? null;
export const writeItem = async (key: string, value: string) => { await idb('kv', 'readwrite', s => s.put(value, key)); };
