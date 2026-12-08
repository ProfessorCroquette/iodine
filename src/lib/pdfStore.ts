import { readFile, writeFile, mkdir, remove, BaseDirectory } from '@tauri-apps/plugin-fs';

const DIR = 'pdfs';
const base = { baseDir: BaseDirectory.AppData };

/**
 * PDFs are copied into the app's own data folder and stored in the database
 * as a RELATIVE path ("pdfs/<uuid>.pdf"). Anything else (e.g. "C:\...\x.pdf"
 * from before this change) is treated as a legacy external path.
 */
export function isStoredPath(path: string): boolean {
  return path.startsWith(`${DIR}/`);
}

/** Copy a picked file (desktop path or Android content:// URI) into the app folder. */
export async function importPdf(sourcePath: string): Promise<string> {
  const bytes = await readFile(sourcePath);
  await mkdir(DIR, { ...base, recursive: true });
  const rel = `${DIR}/${crypto.randomUUID()}.pdf`;
  await writeFile(rel, bytes, base);
  return rel;
}

/** Read a PDF whether it is stored in the app folder or a legacy external path. */
export function readPdf(path: string): Promise<Uint8Array> {
  return isStoredPath(path) ? readFile(path, base) : readFile(path);
}

/** Delete a stored copy. Never touches legacy external files. */
export async function removeStoredPdf(path: string | null | undefined): Promise<void> {
  if (!path || !isStoredPath(path)) return;
  try {
    await remove(path, base);
  } catch (e) {
    console.warn('Could not remove stored PDF', e);
  }
}