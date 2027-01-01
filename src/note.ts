import { promises as fs, statSync, writeFileSync, type Stats } from 'node:fs';
import * as path from 'node:path';
import { parse, putBack, split, withItem, withText } from '../web/element.js';

/* One board is one Markdown note, `<name>.revelio.md`; everything he learns from is in it. Beside it lies only what is no part of it, under hidden names:
   where he put things (`.<name>.places.json`), and, while somebody is at work there, what the agent looks at (`.look/<name>/`). */
export const END = '.revelio.md';
export const isBoard = (file: string): boolean => file.toLowerCase().endsWith(END) && path.basename(file).length > END.length;
export const nameOf = (file: string): string => path.basename(file).slice(0, -END.length);

/** Where he put something, and how large he made it. A box of words has the key `id#n`. */
export type Place = { x?: number; y?: number; w?: number; h?: number };
/** `written`: when the agent last changed it. `until`: how long somebody is at work here, as far as the note tells. */
export type Snapshot = { src: string; places: Record<string, Place>; written: number; until: number };
export type Edited = { ok: true } | { ok: false; text: string; note: string };

/** Whoever writes looks at the result within this time; who has only written the names is still reading up on it, and that can take longer. */
export const AT_WORK = 10 * 60_000;
const missing = (e: unknown): boolean => ['ENOENT', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code ?? '');
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/* What he writes into a note himself is no sign of an agent at work. By file: when that was, and what the time of the agent's own last change is. */
const own = new Map<string, { at: number; written: number }>();

export class BoardNote {
  readonly dir: string; readonly name: string;
  private writes: Promise<unknown> = Promise.resolve();

  constructor(readonly file: string) { this.dir = path.dirname(file); this.name = nameOf(file); }

  private get placesFile(): string { return path.join(this.dir, `.${this.name}.places.json`); }
  private get looksDir(): string { return path.join(this.dir, '.look', this.name); }

  /** The note as it is when nobody is in the middle of writing it: whoever does empties it first. */
  private async text(): Promise<{ src: string; st: Stats | undefined }> {
    for (let n = 0; ; n++) {
      try {
        const a = await fs.stat(this.file), src = await fs.readFile(this.file, 'utf8'), st = await fs.stat(this.file);
        if ((src && a.mtimeMs === st.mtimeMs && a.size === st.size) || n > 15) return { src, st };
      } catch (e) { if (!missing(e)) throw e; if (n > 3) return { src: '', st: undefined }; }
      await pause(25);
    }
  }

  private written(st: Stats | undefined): number { const mine = own.get(this.file); return !st ? 0 : mine && mine.at === st.mtimeMs ? mine.written : st.mtimeMs; }

  async read(): Promise<Snapshot> {
    const { src, st } = await this.text(), written = this.written(st), all = split(src).items.map((q) => parse(q.src)), draft = all.some((f) => f.rel.draft), begun = !!all.length && all.every((f) => !f.kind && !f.text);
    return { src, places: await this.places(), written, until: draft ? Infinity : written ? written + (begun ? 6 : 1) * AT_WORK : 0 };
  }

  private async places(): Promise<Record<string, Place>> {
    try { return JSON.parse(await fs.readFile(this.placesFile, 'utf8')); } catch { return {}; }
  }

  /** Reads and writes that depend on each other run one after another. */
  private inTurn<T>(job: () => Promise<T>): Promise<T> {
    const run = this.writes.then(job, job); this.writes = run.catch(() => undefined); return run;
  }

  /** Changes the note where it stands. When the agent was faster, it is read again: nothing of his is lost. */
  private async change<T>(job: (src: string) => { next: string | null; out: T }): Promise<T> {
    for (let n = 0; ; n++) {
      const { src, st } = await this.text(); if (!st) throw new Error(`${path.basename(this.file)} is gone.`);
      const { next, out } = job(src); if (next === null || next === src) return out;
      const written = this.written(st), now = statSync(this.file); if ((now.mtimeMs !== st.mtimeMs || now.size !== st.size) && n < 20) continue;
      writeFileSync(this.file, next); own.set(this.file, { at: statSync(this.file).mtimeMs, written }); return out;   // in one go, so that nobody comes in between
    }
  }

  private async keep(all: Record<string, Place>): Promise<void> {
    if (Object.keys(all).length) await replaceFile(this.placesFile, JSON.stringify(all, null, 1) + '\n'); else await fs.rm(this.placesFile, { force: true });
  }

  move(key: string, at: Place | null): Promise<void> {
    return this.inTurn(async () => {
      const all = await this.places(); if (at) all[key] = Object.fromEntries((['x', 'y', 'w', 'h'] as const).filter((k) => Number.isFinite(at[k])).map((k) => [k, Math.round(at[k]!)])); else delete all[key];
      await this.keep(all);
    });
  }

  /** Change an element's words. `base` is what the person started from: if the note says something else by now, nothing is lost. */
  editWords(id: string, base: string, text: string): Promise<Edited> {
    return this.inTurn(() => this.change<Edited>((src) => {
      const q = split(src).items.find((x) => x.id === id); if (!q) return { next: null, out: { ok: false, text: base, note: 'This element is no longer in the note.' } };
      const now = parse(q.src).text; if (now.trim() !== base.trim() && now.trim() !== text.trim()) return { next: null, out: { ok: false, text: now, note: 'This text was just changed by someone else. Save again to replace it with yours.' } };
      return { next: withItem(src, id, withText(q.src, text)), out: { ok: true } };
    }));
  }

  async titles(ids: string[]): Promise<string[]> { return split((await this.text()).src).items.filter((q) => ids.includes(q.id)).map((q) => (parse(q.src).title || q.id).replace(/\$([^$\n]+)\$/g, (_: string, m: string) => m.replace(/[{}\\]/g, ''))); }

  /** Takes elements out of the note. What comes back puts them in again, where they were. */
  remove(ids: string[]): Promise<() => Promise<void>> {
    return this.inTurn(async () => {
      const gone = await this.change((src) => {
        const { items } = split(src), out = items.map((q, i) => ({ id: q.id, src: q.src, before: items[i + 1]?.id })).filter((q) => ids.includes(q.id));
        return { next: out.reduce((s, q) => withItem(s, q.id, null) ?? s, src), out };
      });
      const all = await this.places(), theirs = Object.entries(all).filter(([k]) => ids.includes(k.replace(/#\d+$/, ''))); for (const [k] of theirs) delete all[k]; if (theirs.length) await this.keep(all);
      return () => this.inTurn(async () => {
        await this.change((src) => ({ next: gone.reduceRight((s, q) => (split(s).items.some((x) => x.id === q.id) ? s : putBack(s, q.src, q.before)), src), out: undefined }));
        if (theirs.length) await this.keep({ ...(await this.places()), ...Object.fromEntries(theirs) });
      });
    });
  }

  /** What is wrong with the drawings of this board, by element, next to their pictures. */
  saveFaults(all: Record<string, string[]>): Promise<void> {
    return this.inTurn(async () => { if (await this.looks()) await replaceFile(path.join(this.looksDir, 'errors.json'), JSON.stringify(all, null, 1) + '\n'); });
  }

  /** Makes the folder for what the agent looks at, unless the board is gone. */
  private async looks(): Promise<boolean> { try { await fs.access(this.file); await fs.mkdir(this.looksDir, { recursive: true }); return true; } catch (e) { if (missing(e)) return false; throw e; } }

  /** The figure as the person sees it, for the agent to look at: the whole first, then each place he can go to inside it. */
  saveLook(id: string, png: string, place?: string): Promise<void> {
    const head = 'data:image/png;base64,'; if (!id || id.startsWith('.') || /[\\/\0]/.test(id)) throw new Error(`Not an element: ${id}`);
    if (!png.startsWith(head) || png.length > 12e6) throw new Error(`Not a picture: ${id}`);
    return this.inTurn(async () => {
      if (!(await this.looks())) return;
      await replaceFile(path.join(this.looksDir, `${id}${place ? `@${place.replace(/[^\p{L}\p{N}]+/gu, '-')}` : ''}.png`), Buffer.from(png.slice(head.length), 'base64'));
      if (!place) for (const n of await fs.readdir(this.looksDir)) if (n.startsWith(`${id}@`)) await fs.rm(path.join(this.looksDir, n), { force: true });
    });
  }

  /** What the agent looked at is of no use to anybody afterwards. */
  forgetLooks(): Promise<void> {
    return this.inTurn(async () => { await fs.rm(this.looksDir, { recursive: true, force: true }); await fs.rmdir(path.dirname(this.looksDir)).catch(() => undefined); });   // the outer one goes with its last board
  }
}

/** He gave the note another name or another folder: where he put things goes with it. */
export async function followNote(from: string, to: string): Promise<void> {
  const at = (f: string) => path.join(path.dirname(f), `.${nameOf(f)}.places.json`); own.delete(from);
  await fs.rename(at(from), at(to)).catch((e) => { if (!missing(e)) throw e; });
}

/** He deleted the note. Some programs replace a file by deleting it first, so look again before believing it. */
export async function forgetNote(file: string): Promise<void> {
  await pause(3000); if (await fs.access(file).then(() => true, () => false)) return;
  await fs.rm(path.join(path.dirname(file), `.${nameOf(file)}.places.json`), { force: true });
}

/** Readers never see a half-written file; until it is whole it has a hidden name, which programs that list the folder pass over. */
export async function replaceFile(target: string, content: string | Uint8Array): Promise<void> {
  const tmp = path.join(path.dirname(target), `.${path.basename(target).replace(/^\./, '')}.${process.pid}.tmp`);
  try { await fs.writeFile(tmp, content); await fs.rename(tmp, target); } catch (e) { await fs.rm(tmp, { force: true }); throw e; }
}
