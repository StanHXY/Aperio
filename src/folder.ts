import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { parse, withText } from '../web/element.js';

/** Where he put something: an element under its id, from where the layout has it; a box of words under `id#n`, from its picture, with the size he gave it. */
export type Place = { x?: number; y?: number; w?: number; h?: number };
/** `unseen`: elements without a picture of what they are now, so the agent could not look at them yet. */
export type Snapshot = { src: string; files: [string, string][]; places: Record<string, Place>; newest: number; unseen: string[] };
export type Edited = { ok: true } | { ok: false; text: string; note: string };

const PLACES = '.places.json', LOOKS = '.look';
const missing = (e: unknown) => (e as NodeJS.ErrnoException)?.code === 'ENOENT';

/** The file that makes a folder a board. Boards from before the project got its name end in .aperio; they are the same and stay as they are. */
export const ENDS = ['.revelio', '.aperio'], isBoard = (name: string): boolean => ENDS.some((e) => name.endsWith(e));

/** A board on disk: one .revelio file (title and main line) and one .md file per element beside it. */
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
    const names = (await fs.readdir(this.dir).catch((e) => { if (missing(e)) return [] as string[]; throw e; })).filter((n) => n.endsWith('.md') && !n.startsWith('.'));
    const found = await Promise.all(names.map(async (name) => {
      try {
        const p = path.join(this.dir, name), [src, st] = await Promise.all([fs.readFile(p, 'utf8'), fs.stat(p)]);
        const id = name.slice(0, -3), look = await fs.stat(path.join(this.dir, LOOKS, `${id}.png`)).catch(() => null);
        return { id, src, born: st.birthtimeMs || st.ctimeMs, seen: !!look && look.mtimeMs >= st.mtimeMs };
      } catch (e) { if (missing(e)) return null; throw e; }   // deleted between listing and reading
    }));
    const files = found.filter((f) => f !== null).sort((a, b) => a.born - b.born || a.id.localeCompare(b.id));
    return {
      src: await fs.readFile(this.file, 'utf8').catch((e) => { if (missing(e)) return ''; throw e; }),
      files: files.map((f) => [f.id, f.src]), places: await this.places(), newest: files.at(-1)?.born ?? 0, unseen: files.filter((f) => !f.seen).map((f) => f.id),
    };
  }

  private async places(): Promise<Record<string, Place>> {
    try { return JSON.parse(await fs.readFile(path.join(this.dir, PLACES), 'utf8')); } catch { return {}; }
  }

  /** Reads and writes that depend on each other run one after another. */
  private inTurn<T>(job: () => Promise<T>): Promise<T> {
    const run = this.writes.then(job, job); this.writes = run.catch(() => undefined); return run;
  }

  move(id: string, at: Place | null): Promise<void> {
    this.elementPath(id.replace(/#\d+$/, ''));
    return this.inTurn(async () => {
      const all = await this.places(); if (at) all[id] = Object.fromEntries((['x', 'y', 'w', 'h'] as const).filter((k) => Number.isFinite(at[k])).map((k) => [k, Math.round(at[k]!)])); else delete all[id];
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

  /** What is wrong with the drawings of this board, by element, next to their pictures. */
  saveFaults(all: Record<string, string[]>): Promise<void> {
    return this.inTurn(async () => { if (await this.looks()) await replaceFile(path.join(this.dir, LOOKS, 'errors.json'), JSON.stringify(all, null, 1) + '\n'); });
  }

  /** The folder for what the agent looks at, or nothing when the board is gone: a deleted board must not come back as an empty folder. */
  private async looks(): Promise<string | undefined> {
    const dir = path.join(this.dir, LOOKS);
    try { await fs.mkdir(dir); } catch (e) { if (missing(e)) return undefined; if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
    return dir;
  }

  /** The figure as the person sees it, for the agent to look at: the whole first, then each place he can go to inside it. */
  saveLook(id: string, png: string, place?: string): Promise<void> {
    this.elementPath(id); const head = 'data:image/png;base64,';
    if (!png.startsWith(head) || png.length > 12e6) throw new Error(`Not a picture: ${id}`);
    return this.inTurn(async () => {
      const dir = await this.looks(); if (!dir) return;
      await replaceFile(path.join(dir, `${id}${place ? `@${place.replace(/[^\p{L}\p{N}]+/gu, '-')}` : ''}.png`), Buffer.from(png.slice(head.length), 'base64'));
      const there = new Set((await fs.readdir(this.dir)).map((n) => n.replace(/\.md$/, '.png')));
      for (const n of await fs.readdir(dir)) if (n.endsWith('.png') && (!there.has(n.replace(/@[^@]*(?=\.png$)/, '')) || (!place && n.startsWith(`${id}@`)))) await fs.rm(path.join(dir, n), { force: true });
    });
  }

  elementFile(id: string): string { return this.elementPath(id); }
}

/** Readers never see a half-written file. */
export async function replaceFile(target: string, content: string | Uint8Array): Promise<void> {
  const tmp = `${target}.${process.pid}.tmp`;
  try { await fs.writeFile(tmp, content); await fs.rename(tmp, target); } catch (e) { await fs.rm(tmp, { force: true }); throw e; }
}
