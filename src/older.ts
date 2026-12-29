import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { END, replaceFile, type Place } from './note.js';

/* Before 0.9 a board was a folder: one file with the title and the route, and one more for every element. This makes one note of it. */
export const OLD_ENDS = ['.revelio', '.aperio'];
export const OLDER = { text: 'This board was made by an earlier version: a folder with one file for every step. A board is a single note now. Making one of it keeps everything, also where you put things; the old files go to the trash.', button: 'Make It One Note' };

type Old = { id: string; title: string; rel: [string, string][]; body: string };

function element(id: string, raw: string): Old {
  const src = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), m = /^---\n([\s\S]*?)\n---\n?/.exec(src), old: Old = { id, title: '', rel: [], body: (m ? src.slice(m[0].length) : src).trim() };
  for (const l of m ? m[1].split('\n') : []) { const k = /^(\w+):\s*(.*)$/.exec(l), v = k?.[2].trim().replace(/^(["'])(.*)\1$/, '$2'); if (!k || !v) continue; if (k[1] === 'title') old.title = v; else old.rel.push([k[1], v.replace(/^([^@#]*?)\.md(?=$|[@#])/, '$1')]); }
  let fence = ''; old.body = old.body.split('\n').map((l) => { const f = /^(`{3,}|~{3,})/.exec(l); if (f) fence = fence ? (f[1].startsWith(fence) ? '' : fence) : f[1]; return !fence && /^##[ \t]/.test(l) ? '#' + l : l; }).join('\n'); return old;
}

/** One note out of the title, the route and the elements. What followed something, stood with it or came out of it now stands right after it. */
export function oneNote(board: string, files: [string, string][]): string {
  const title = /^#\s+(.+)/m.exec(board)?.[1].trim() ?? '', route = [...board.matchAll(/^-\s+(\S+)\s+(.+)/gm)].map((m) => [m[1], m[2].trim()] as const);
  const all = new Map(files.map(([id, src]) => [id, element(id, src)])), to = (o: Old, k: string) => o.rel.find(([n]) => n === k)?.[1].split(/[@#]/)[0], out: Old[] = [], done = new Set<string>();
  const kids = (id: string, k: string) => [...all.values()].filter((o) => to(o, k) === id && !(k === 'after' && route.some(([r]) => r === o.id)));
  const put = (o: Old) => { if (done.has(o.id)) return; done.add(o.id); out.push(o); for (const k of ['with', 'off', 'after']) kids(o.id, k).forEach(put); };
  for (const [key, name] of route) { if (key.includes('@')) continue; const o = all.get(key); put(o ? { ...o, title: o.title || name } : { id: key, title: name, rel: [], body: '' }); }
  for (const o of all.values()) if (!done.has(o.id) && !['with', 'off', 'after'].some((k) => all.has(to(o, k) ?? ''))) { const last = out.at(-1); if (route.length && last) o.rel.push(['off', last.id]); put(o); }   // on no route: it stood beside what he had last
  for (const o of all.values()) put(o);
  for (const [key, name] of route) { const [id, room] = key.split('@'), o = room && out.find((q) => q.id === id); if (!o) continue; const at = new RegExp(`^@ +${room.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\t]*$`, 'm').exec(o.body), head = `### ${name}`; o.body = at ? o.body.slice(0, at.index + at[0].length) + `\n${head}\n` + o.body.slice(at.index + at[0].length).replace(/^\n+/, '') : `${o.body}\n\n@ ${room}\n${head}`; }
  const text = (o: Old) => `## ${o.title || o.id}\n<!-- ${[`id: ${o.id}`, ...o.rel.filter(([k]) => k !== 'after').map(([k, v]) => `${k}: ${v}`)].join('; ')} -->\n${o.body}`.trimEnd();
  return [`# ${title || 'Board'}`, ...out.map(text)].join('\n\n') + '\n';
}

/** Writes the note beside the folder of the old board. `old`: what it replaces, for the trash; the whole folder when nothing else is in it. */
export async function convert(file: string): Promise<{ note: string; old: string[] }> {
  const dir = path.dirname(file), name = path.basename(file).replace(/\.[^.]+$/, ''), names = await fs.readdir(dir, { withFileTypes: true }), mine = names.filter((n) => n.isFile() && n.name.endsWith('.md') && !n.name.startsWith('.') && !n.name.endsWith(END)).map((n) => n.name);
  const read = await Promise.all(mine.map(async (n) => { const p = path.join(dir, n), st = await fs.stat(p); return { id: n.slice(0, -3), src: await fs.readFile(p, 'utf8'), born: st.birthtimeMs || st.ctimeMs }; }));
  const files = read.sort((a, b) => a.born - b.born || a.id.localeCompare(b.id)).map((f) => [f.id, f.src] as [string, string]), text = oneNote(await fs.readFile(file, 'utf8'), files), places: Record<string, Place> = await fs.readFile(path.join(dir, '.places.json'), 'utf8').then(JSON.parse).catch(() => ({}));
  const home = path.dirname(dir); let note = ''; for (let n = 1; ; n++) { const own = n > 1 ? `${name}-${n}` : name; note = path.join(home, own + END); try { await fs.writeFile(note, text, { flag: 'wx' }); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') continue; throw e; } if (Object.keys(places).length) await replaceFile(path.join(home, `.${own}.places.json`), JSON.stringify(places, null, 1) + '\n'); break; }
  const others = names.filter((n) => !n.name.startsWith('.') && !mine.includes(n.name) && n.name !== path.basename(file)); return { note, old: others.length ? [file, ...mine.map((n) => path.join(dir, n))] : [dir] };
}
