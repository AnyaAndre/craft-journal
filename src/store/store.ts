import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import * as M from '../domain/mutations';
import { migrate, NewerDataError } from '../domain/migrate';
import { emptyData, type Data } from '../domain/types';
import { CURRENCIES } from '../domain/format';
import { resolveLang, setLang, type Lang } from '../i18n';
import { readItem, writeItem } from './disk';
import { prunePhotos } from './photos';

const KEY = 'sewing-journal-v1';

type State = { data: Data; ready: boolean; saveFailed: boolean };
export const useStore = create<State>(() => ({ data: emptyData(), ready: false, saveFailed: false }));
export const useData = () => useStore(s => s.data);
export const getData = () => useStore.getState().data;

const localCurrency = () => {
  const c = getLocales()[0]?.currencyCode;
  return c && CURRENCIES.includes(c) ? c : 'EUR';
};

export const deviceLang = (): Lang => (getLocales()[0]?.languageCode === 'ru' ? 'ru' : 'en');

/** If reading failed, saved data may still be there, so nothing is written over it. */
let loadFailed = false;

export async function load() {
  let data = emptyData(localCurrency());
  let saveFailed = false;
  loadFailed = false;
  try {
    const raw = await readItem(KEY);
    if (raw) {
      try {
        const old = JSON.parse(raw) as { version?: number };
        const saved = migrate(old);
        // Before the first save in the new format, keep an untouched copy of the old one.
        if ((old.version ?? 1) < saved.version) await writeItem(`${KEY}-backup-of-version-${old.version ?? 1}`, raw);
        data = { ...data, ...saved, settings: { ...data.settings, ...saved.settings } };
      } catch (err) {
        if (err instanceof NewerDataError) throw err;
        await writeItem(`${KEY}-damaged-${Date.now()}`, raw); // never overwrite what could not be read
      }
    }
    prunePhotos(M.photoIds(data)).catch(() => {});
  } catch {
    saveFailed = loadFailed = true;
  }
  setLang(resolveLang(data.settings.lang, deviceLang()));
  useStore.setState({ data, ready: true, saveFailed });
}

let queue: Promise<unknown> = Promise.resolve();
/** Apply a change and save it straight away. A broken rule throws before anything changes. */
export function update(change: (d: Data) => Data) {
  const data = change(getData());
  useStore.setState({ data });
  if (loadFailed) return;
  const text = JSON.stringify(data);
  queue = queue.then(() => writeItem(KEY, text)).then(
    () => useStore.setState({ saveFailed: false }),
    () => useStore.setState({ saveFailed: true }),
  );
}
