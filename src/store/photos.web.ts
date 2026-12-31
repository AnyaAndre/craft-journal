import { newId } from '../domain/mutations';
import { idb } from './idb';

const cache = new Map<string, string>();

export async function savePhoto(uri: string, _w: number, _h: number): Promise<string> {
  const img = document.createElement('img');
  img.src = uri;
  await img.decode();
  const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const data = c.toDataURL('image/jpeg', 0.8);
  const id = newId();
  await idb('photos', 'readwrite', s => s.put(data, id));
  cache.set(id, data);
  return id;
}
export async function photoUri(id: string): Promise<string | undefined> {
  if (!cache.has(id)) {
    const v = (await idb('photos', 'readonly', s => s.get(id))) as string | undefined;
    if (v) cache.set(id, v);
  }
  return cache.get(id);
}
export async function prunePhotos(keep: string[]) {
  const keys = (await idb('photos', 'readonly', s => s.getAllKeys())) as string[];
  for (const k of keys) if (!keep.includes(k)) await idb('photos', 'readwrite', s => s.delete(k));
}
