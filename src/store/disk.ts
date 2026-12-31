import Storage from 'expo-sqlite/kv-store';

/** Native: a SQLite key-value table inside the app. Writes are transactional. */
export const readItem = async (key: string) => Storage.getItemSync(key);
export const writeItem = async (key: string, value: string) => { Storage.setItemSync(key, value); };
