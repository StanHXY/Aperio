import { unwatchFile, watch, watchFile, type FSWatcher, type Stats } from 'node:fs';
import * as path from 'node:path';

/** Calls whenever a file on this computer's disk may have changed, until what it returns is called.
    It watches the folder of the file: what the program around it watches can miss files in a folder that was itself just made.
    Such a watcher stays with the folder it was given, so when that one is deleted and made anew, it moves over to the new one. */
export function watchDisk(file: string, changed: () => void, note: (e: unknown) => void): () => void {
  const dir = path.dirname(file), base = path.basename(file).normalize(); let watcher: FSWatcher | undefined;   // a Mac may spell it another way
  const arm = (): void => {
    watcher?.close(); watcher = undefined;
    try { const w = watcher = watch(dir, (_, name) => { if (!name || name.normalize() === base) changed(); }); w.on('error', (e) => { note(e); w.close(); }); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
  };
  const replaced = (now: Stats, was: Stats): void => { if (now.ino !== was.ino) { arm(); changed(); } };
  arm(); watchFile(dir, { interval: 700 }, replaced);
  return () => { watcher?.close(); unwatchFile(dir, replaced); };
}
