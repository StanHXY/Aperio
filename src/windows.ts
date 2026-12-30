import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { boardsOf } from './home.js';

/* Several windows can be open, and a new board belongs in one of them. Each window leaves word of its projects; how fresh that word is says when he was last in it. */

const inside = (dir: string, file: string): boolean => { const r = path.relative(dir.normalize('NFC'), file.normalize('NFC')); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
const running = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };

export class Windows {
  private readonly own: string;
  constructor(private readonly dir: string, private readonly pid = process.pid) { this.own = path.join(dir, `${pid}.json`); }

  async open(projects: string[]): Promise<void> { await fs.mkdir(this.dir, { recursive: true }); await fs.writeFile(this.own, JSON.stringify(projects)); }
  async used(): Promise<void> { const now = new Date(); await fs.utimes(this.own, now, now); }
  async close(): Promise<void> { await fs.rm(this.own, { force: true }); }

  /** Whether a board made at this place is for this window: the one that has the project it was made for, or else the one he was in last. */
  async mine(board: string, base: string): Promise<boolean> {
    const all: { pid: number; projects: string[]; at: number }[] = [];
    for (const name of await fs.readdir(this.dir).catch(() => [])) {
      const file = path.join(this.dir, name), pid = parseInt(name, 10); if (!pid) continue; if (pid !== this.pid && !running(pid)) { await fs.rm(file, { force: true }); continue; }
      try { all.push({ pid, projects: JSON.parse(await fs.readFile(file, 'utf8')), at: (await fs.stat(file)).mtimeMs }); } catch { /* that window is just being closed */ }
    }
    const its = all.filter((w) => w.projects.some((p) => inside(p, board) || inside(boardsOf(p, base), board))); if (its.length) return its.some((w) => w.pid === this.pid);
    const last = all.sort((a, b) => b.at - a.at)[0]; return !last || last.pid === this.pid;
  }
}
