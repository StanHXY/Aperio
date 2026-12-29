import { promises as fs, unwatchFile, watch, watchFile, type FSWatcher, type Stats } from 'node:fs';
import * as path from 'node:path';
import { AT_WORK, BoardNote, replaceFile, type Place } from './note.js';

export type FromBoard =
  | { type: 'ready' }
  | { type: 'seen'; seen: Record<string, unknown> }
  | { type: 'faults'; all: Record<string, string[]> }
  | { type: 'move'; id: string; at: Place | null }
  | { type: 'edit'; ask: number; id: string; base: string; text: string }
  | { type: 'remove'; ids: string[] }
  | { type: 'look'; id: string; png: string; place?: string }
  | { type: 'copy'; text: string };

/** What a board needs from the program that shows it. */
export interface Shell {
  /** Tells this board from others, and keeps its name while it is open. */
  readonly id: string;
  /** How an agent finds the note of this board. */
  readonly path: string;
  post(message: object): unknown;
  shown(): boolean;
  /** A question with one way to say yes. */
  ask(question: string, detail: string, yes: string): Promise<boolean>;
  /** Tells him what was done, with a way back. */
  done(what: string, undo: () => Promise<void>): void;
  copy(text: string): unknown;
  /** Something he asked for did not work. */
  complain(e: unknown): void;
  note(e: unknown): void;
}

/* All boards this program has open. What they tell the agent goes into files they share, one after another. */
const open = new Set<BoardHost>(); let telling: Promise<unknown> = Promise.resolve();

/** Before the program ends: nothing that was only for the moment stays on disk. */
export const tidyAll = (): Promise<unknown> => Promise.all([...open].map((b) => b.tidy(true)));

/** One open board: stands between the page and its note. The same in every program; what differs is the shell. */
export class BoardHost {
  private readonly note: BoardNote;
  private ready = false; private closed = false; private first = true; private reading = false; private again = false;
  private timer: NodeJS.Timeout | undefined; private rest: NodeJS.Timeout | undefined; private watcher: FSWatcher | undefined; private busy = false;

  constructor(file: string, private readonly shell: Shell) { this.note = new BoardNote(file); open.add(this); this.arm(); watchFile(this.note.dir, { interval: 700 }, this.replaced); }

  /** Something may have changed on disk. */
  soon(): void { clearTimeout(this.timer); this.timer = setTimeout(() => void this.sync(), 60); }

  /** He came back to this board: what the agent reads has to be about this one again. */
  say(): void { if (this.ready && !this.closed) this.shell.post({ type: 'say' }); }

  /** Shows him one element: a link led to it. */
  go(id: string): void { this.goal = id; if (this.ready && !this.first) this.goThere(); }
  private goal: string | undefined;
  private goThere(): void { if (this.goal) this.shell.post({ type: 'go', id: this.goal }); this.goal = undefined; }

  dispose(): void {
    if (this.closed) return; this.closed = true; open.delete(this); clearTimeout(this.timer); clearTimeout(this.rest); this.watcher?.close(); unwatchFile(this.note.dir, this.replaced);
    this.tidy().catch((e) => this.shell.note(e));
  }

  /** The pictures for the agent, and the word on where he is, hold only while the board is open. */
  async tidy(all = false): Promise<void> {
    if (!all && [...open].some((b) => b !== this && b.note.file === this.note.file)) return;   // the same board is open in another tab as well
    await this.note.forgetLooks();
    await this.tell(async () => { if (await fs.readFile(this.told, 'utf8').then((s) => JSON.parse(s).board === this.shell.path, () => false)) await fs.rm(this.told, { force: true }); });
  }

  private tell(job: () => Promise<void>): Promise<void> { const run = telling.then(job); telling = run.catch(() => undefined); return run; }

  async take(m: FromBoard): Promise<void> {
    const { note, shell } = this; if (this.closed) return;
    try {
      switch (m.type) {
        case 'ready': this.ready = this.first = true; await this.sync(); break;   // a page that starts anew, as when its tab goes to another window, is told everything from the beginning
        case 'seen': if (shell.shown()) await this.tell(async () => { if (!this.closed) await replaceFile(this.told, JSON.stringify({ board: shell.path, at: new Date().toISOString(), ...m.seen }, null, 1) + '\n'); }).catch((e) => shell.note(e)); break;
        case 'faults': if (this.busy || Object.keys(m.all).length) { await note.saveFaults(m.all); this.later(); } else await note.forgetLooks(); break;
        case 'move': await note.move(m.id, m.at); break;
        case 'edit': await shell.post({ type: 'edited', ask: m.ask, result: await note.editWords(m.id, m.base, m.text).catch((e: Error) => ({ ok: false, text: m.base, note: e.message })) }); break;
        case 'remove': {
          const names = await note.titles(m.ids), n = names.length; if (!n || !(await shell.ask(n === 1 ? `Delete “${names[0]}”?` : `Delete ${n} elements?`, n === 1 ? '' : names.join(', '), 'Delete'))) break;
          const undo = await note.remove(m.ids); this.soon(); shell.done(n === 1 ? `“${names[0]}” is deleted.` : `${n} elements are deleted.`, async () => { await undo(); this.soon(); }); break;
        }
        case 'look': await note.saveLook(m.id, m.png, m.place); this.later(); break;
        case 'copy': await shell.copy(m.text); break;
      }
    } catch (e) { shell.complain(e); }
  }

  private async sync(): Promise<void> {
    if (!this.ready || this.closed) return; if (this.reading) { this.again = true; return; } this.reading = true; let first = false;
    try {
      do {
        this.again = false; first = this.first; this.first = false; const s = await this.note.read(); if (this.closed) return;
        this.busy = s.until > Date.now(); if (!this.busy) await this.note.forgetLooks(); else if (s.until < Infinity) this.later(s.until - Date.now());
        await this.shell.post({ type: 'sync', id: this.shell.id, path: this.shell.path, src: s.src, places: s.places, busy: this.busy, live: !first || (this.busy && Date.now() - s.written < 20_000) }); this.goThere();
      } while (this.again);
    } catch (e) { this.first ||= first; this.shell.complain(e); } finally { this.reading = false; }
  }

  /** Looks again when the work here should be over. */
  private later(ms = AT_WORK): void { if (this.closed) return; clearTimeout(this.rest); this.rest = setTimeout(() => this.soon(), ms + 50); }

  /* The board watches the folder of its note: what the program around it watches can miss files in a folder that was itself just made.
     Such a watcher stays with the folder it was given, so when that one is deleted and made anew, it moves over to the new one. */
  private arm(): void {
    this.watcher?.close(); this.watcher = undefined; const base = path.basename(this.note.file).normalize();   // a Mac may spell it another way
    try { const w = this.watcher = watch(this.note.dir, (_, name) => { if (!name || name.normalize() === base) this.soon(); }); w.on('error', (e) => { this.shell.note(e); w.close(); }); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
  }
  private readonly replaced = (now: Stats, was: Stats): void => { if (now.ino !== was.ino) { this.arm(); this.soon(); } };

  /** What the agent reads before it speaks: which board is open, where the person is, what he selected and touched. */
  private get told(): string { return path.join(this.note.dir, '.seen.json'); }
}
