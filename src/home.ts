import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { replaceFile } from './folder.js';

/* Where boards are kept. By default each project keeps its own, in `revelio/`. A person who wants nothing of this in his projects
   chooses one folder outside of them. The choice is a plain file with the path in it, because two sides have to agree on it
   without talking to each other: this extension and whichever agent is teaching. */

const FILE = '.revelio', BEFORE = '.aperio';   // the name this file had once
export const pointer = (home = os.homedir()): string => path.join(home, FILE);

/** The chosen folder, or undefined when every project keeps its own. A file that names no usable place is an error, never silently the project. */
export async function chosen(home = os.homedir()): Promise<string | undefined> {
  const text = await fs.readFile(pointer(home), 'utf8').catch((e: NodeJS.ErrnoException) => { if (e.code === 'ENOENT') return undefined; throw e; });
  if (text === undefined) return undefined;
  const line = text.split(/\r?\n/)[0].trim(), full = line === '~' || /^~[\\/]/.test(line) ? path.join(home, line.slice(1)) : line;
  if (!path.isAbsolute(full)) throw new Error(`${pointer(home)} has to hold the full path of a folder.`);
  return path.normalize(full);
}

/** A choice made under the old name still counts. */
export async function adopt(home = os.homedir()): Promise<void> {
  const old = await fs.readFile(path.join(home, BEFORE), 'utf8').catch(() => undefined); if (old === undefined) return;
  await fs.writeFile(pointer(home), old, { flag: 'wx' }).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'EEXIST') throw e; });
}

export async function choose(dir: string | undefined, home = os.homedir()): Promise<void> {
  if (dir === undefined) { await fs.rm(path.join(home, BEFORE), { force: true }); return fs.rm(pointer(home), { force: true }); }
  await fs.mkdir(dir, { recursive: true }); await replaceFile(pointer(home), short(dir, home) + '\n');
}

/** The folder that holds the boards of one project. */
export const boardsOf = (project: string, base: string | undefined): string => (base ? path.join(base, path.basename(project)) : path.join(project, 'revelio'));

/** A path as a person writes it, and as an agent finds it from any project. */
export function short(p: string, home = os.homedir()): string {
  const r = path.relative(home, p); return (r && !r.startsWith('..') && !path.isAbsolute(r) ? `~/${r}` : p).split(path.sep).join('/');
}
