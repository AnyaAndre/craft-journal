import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { newId } from '../domain/mutations';

/**
 * Photos are shrunk and copied into the app's documents folder. Only the file name is stored,
 * because iOS changes the full path of that folder whenever the app is updated.
 */
const dir = () => new Directory(Paths.document, 'photos');

export async function savePhoto(uri: string, width: number, height: number): Promise<string> {
  const d = dir();
  if (!d.exists) d.create({ intermediates: true });
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > 1400) ctx.resize(width >= height ? { width: 1400 } : { height: 1400 });
  const small = await (await ctx.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const name = `${newId()}.jpg`;
  await new File(small.uri).copy(new File(d, name));
  return name;
}
export const photoUri = async (id: string): Promise<string | undefined> => {
  const f = new File(dir(), id);
  return f.exists ? f.uri : undefined;
};
/** Delete image files that no project or fabric points to any more. */
export async function prunePhotos(keep: string[]) {
  const d = dir();
  if (!d.exists) return;
  for (const f of d.list()) if (!keep.includes(f.name)) f.delete();
}
