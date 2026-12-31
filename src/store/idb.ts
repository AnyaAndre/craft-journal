/** Only the web build uses IndexedDB; see idb.web.ts. */
export async function idb<T>(_store: 'kv' | 'photos', _mode: IDBTransactionMode, _run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  throw new Error('IndexedDB is only available on the web');
}
