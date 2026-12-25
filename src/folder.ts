import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { parse, withText } from '../web/element.js';

export type Place = { x: number; y: number };
export type Snapshot = { src: string; files: [string, string][]; places: Record<string, Place>; newest: number };
export type Edited = { ok: true } | { ok: false; text: string; note: string };

const PLACES = '.places.json';
const missing = (e: unknown) => (e as NodeJS.ErrnoException)?.code === 'ENOENT';

/** A board on disk: one .aperio file (title and main line) and one .md file per element beside it. */
export class BoardFolder {
  readonly dir: string;
  private writes: Promise<unknown> = Promise.resolve();

  constructor(readonly file: string) { this.dir = path.dirname(file); }

  /** Element ids come from the board page, so they must name a file directly in this folder. */
  private elementPath(id: string): string {
    if (!id || id.startsWith('.') || /[\\/\0]/.test(id)) throw new Error(`Not an element: ${id}`);
    return path.join(this.dir, `${id}.md`);
  }

  async read(): Promise<Snapshot> {
    const names = (await fs.readdir(this.dir)).filter((n) => n.endsWith('.md') && !n.startsWith('.'));
    const found = await Promise.all(names.map(async (name) => {
      try {
        const p = path.join(this.dir, name), [src, st] = await Promise.all([fs.readFile(p, 'utf8'), fs.stat(p)]);
        return { id: name.slice(0, -3), src, born: st.birthtimeMs || st.ctimeMs };
      } catch (e) { if (missing(e)) return null; throw e; }   // deleted between listing and reading
    }));
    const files = found.filter((f) => f !== null).sort((a, b) => a.born - b.born || a.id.localeCompare(b.id));
    return {
      src: await fs.readFile(this.file, 'utf8').catch((e) => { if (missing(e)) return ''; throw e; }),
      files: files.map((f) => [f.id, f.src]), places: await this.places(), newest: files.at(-1)?.born ?? 0,
    };
  }

  private async places(): Promise<Record<string, Place>> {
    try { return JSON.parse(await fs.readFile(path.join(this.dir, PLACES), 'utf8')); } catch { return {}; }
  }

  /** Reads and writes that depend on each other run one after another. */
  private inTurn<T>(job: () => Promise<T>): Promise<T> {
    const run = this.writes.then(job, job); this.writes = run.catch(() => undefined); return run;
  }

  move(id: string, at: Place): Promise<void> {
    this.elementPath(id);
    return this.inTurn(async () => {
      const all = await this.places(); all[id] = { x: Math.round(at.x), y: Math.round(at.y) };
      await replaceFile(path.join(this.dir, PLACES), JSON.stringify(all, null, 1) + '\n');
    });
  }

  /** Change an element's words. `base` is what the person started from: if the file says something else by now, nothing is lost. */
  editWords(id: string, base: string, text: string): Promise<Edited> {
    const p = this.elementPath(id);
    return this.inTurn(async () => {
      const raw = await fs.readFile(p, 'utf8'), now = parse(raw).text;
      if (now.trim() !== base.trim() && now.trim() !== text.trim()) return { ok: false, text: now, note: 'This text was just changed by someone else. Save again to replace it with yours.' };
      await replaceFile(p, withText(raw, text)); return { ok: true };
    });
  }

  elementFile(id: string): string { return this.elementPath(id); }
}

/** Readers never see a half-written file. */
export async function replaceFile(target: string, content: string): Promise<void> {
  const tmp = `${target}.${process.pid}.tmp`;
  try { await fs.writeFile(tmp, content, 'utf8'); await fs.rename(tmp, target); } catch (e) { await fs.rm(tmp, { force: true }); throw e; }
}
