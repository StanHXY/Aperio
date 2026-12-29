import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

/* Where boards are kept. By default each project keeps its own, in `revelio/`. A person who wants nothing of this in his projects
   chooses one folder outside of them. The choice is a plain file with the path in it, because two sides have to agree on it
   without talking to each other: whoever makes boards, and whatever shows them. Here it is only read. */

export const pointer = (home = os.homedir()): string => path.join(home, '.revelio');

/** The chosen folder, or undefined when every project keeps its own. A file that names no usable place is an error, never silently the project. */
export async function chosen(home = os.homedir()): Promise<string | undefined> {
  const text = await fs.readFile(pointer(home), 'utf8').catch((e: NodeJS.ErrnoException) => { if (e.code === 'ENOENT') return undefined; throw e; });
  if (text === undefined) return undefined;
  const line = text.split(/\r?\n/)[0].trim(), full = line === '~' || /^~[\\/]/.test(line) ? path.join(home, line.slice(1)) : line;
  if (!path.isAbsolute(full)) throw new Error(`${pointer(home)} has to hold the full path of a folder.`);
  return path.normalize(full);
}

/** In there each project has a folder of its own. */
export const boardsOf = (project: string, base: string): string => path.join(base, path.basename(project));

/** A path as a person writes it, and as an agent finds it from any project. */
export function short(p: string, home = os.homedir()): string {
  const r = path.relative(home, p); return (r && !r.startsWith('..') && !path.isAbsolute(r) ? `~/${r}` : p).split(path.sep).join('/');
}
