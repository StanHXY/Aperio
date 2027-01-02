const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs/promises'), { readFileSync, writeFileSync } = require('node:fs'), os = require('node:os'), path = require('node:path');
const { split, parse, read, withText, withItem, putBack, partsOf, withPart, titled, boxesOf, withBox } = require('../web/element.js');
require('esbuild').buildSync({ entryPoints: ['src/note.ts', 'src/host.ts', 'src/watch.ts', 'src/older.ts', 'src/home.ts'], outdir: 'dist/test', bundle: true, platform: 'node', format: 'cjs', logLevel: 'error' });
const { BoardNote, isBoard, nameOf, followNote, forgetNote } = require('../dist/test/note.js'), { oneNote, convert } = require('../dist/test/older.js');

const F = '```', FORWARD = `## Forward process\n<!-- id: forward -->\n${F}js 2d\nconst a = \`x\`;\nif (a) {\n  a;\n}\n${F}\n第一段 $x_t$。\n\n### Why\nBecause.`;
const NOTE = `---\ntags: [ml]\n---\n# Diffusion\n\n${FORWARD}\n\n## Why not at once?\n<!--\nid: ask\noff: forward@one step#t.c\n-->\nWords.\n\n## Reverse process\n<!-- id: reverse; from: forward; draft: true -->\n${F}js 3d\nS.points(3)\n${F}\n\n@ net\n### Inside the network\nThere.\n\n## Sampling\n<!-- id: sample -->\n`;
const tmp = () => fs.mkdtemp(path.join(os.tmpdir(), 'revelio-')), wait = (ms) => new Promise((r) => setTimeout(r, ms)), there = (p) => fs.access(p).then(() => true, () => false);
const board = async (text = NOTE) => { const dir = await tmp(), file = path.join(dir, 'b.revelio.md'); await fs.writeFile(file, text); return { dir, file, b: new BoardNote(file), src: () => fs.readFile(file, 'utf8') }; };
const item = (src, id) => split(src).items.find((q) => q.id === id), words = (src, id) => parse(item(src, id).src).text;

test('a note comes apart into its elements', () => {
  const r = read(NOTE); assert.equal(r.title, 'Diffusion'); assert.deepEqual(r.files.map((f) => f[0]), ['forward', 'ask', 'reverse']);
  assert.deepEqual(r.route, [['forward', 'Forward process'], ['reverse', 'Reverse process'], ['reverse@net', 'Inside the network'], ['sample', 'Sampling']]);   // a detour is no step, an empty one is still ahead
  const f = parse(r.files[0][1]); assert.equal(f.title, 'Forward process'); assert.equal(f.kind, '2d'); assert.match(f.code, /^const a = `x`;[^]*\}$/); assert.match(f.text, /^第一段[^]*### Why\nBecause\.$/);
  const a = parse(r.files[1][1]); assert.deepEqual([a.rel.off, a.spot], ['forward', { room: 'one step', part: 't.c' }]); assert.deepEqual(parse(r.files[2][1]).rel, { from: 'forward', draft: 'true' });
});
test('what a name is, and what is none', () => {
  const ids = (s) => split(s).items.map((q) => q.id);
  assert.deepEqual(ids(`# T\n## A\n${F}py\n## not one\n${F}\n### nor this\n## B`), ['a', 'b']); assert.deepEqual(ids(`## A\n~~~\n${F}\n## no\n~~~\n## B`), ['a', 'b']);
  assert.deepEqual(ids(`## A\n${F}js 2d\nconst a = 1;\n\n## B\n${F}js 2d\nb();\n${F}`), ['a', 'b']);   // a picture somebody forgot to close, or is still writing, takes no other with it
  assert.equal(parse(item(`## A\n${F}js 2d\nconst a = 1;\n\n## B`, 'a').src).code.trim(), 'const a = 1;');
  assert.deepEqual(ids('## 注意力 (QK)\n## The *KV* cache!\n## $x_t$'), ['注意力-qk', 'the-kv-cache', 'x-t']); assert.deepEqual(read('## A\nx\n## A\ny').twins, ['a-2']); assert.deepEqual(ids('## X\n<!-- id: ../../a b -->'), ['a-b']);
  assert.deepEqual(ids(NOTE.replace(/\n/g, '\r\n')), ids(NOTE)); assert.deepEqual(read(''), { title: '', lead: '', route: [], files: [], twins: [] }); assert.equal(read('# T\n\n#ml\n').title, 'T');
  assert.equal(parse('## A\n<!-- id: a; draft -->\nx').rel.draft, 'true'); assert.equal(parse('## A\n<!-- id: a; draft: false -->\nx').rel.draft, undefined); assert.equal(parse('## A\n\n<!-- id: q -->\n\nx').id, 'q');
});
test('one element changes and the rest stays byte for byte', () => {
  const next = withItem(NOTE, 'forward', withText(item(NOTE, 'forward').src, '新的。')); assert.equal(words(next, 'forward'), '新的。'); assert.equal(next.replace('新的。', '第一段 $x_t$。\n\n### Why\nBecause.'), NOTE);
  assert.equal(withItem(NOTE, 'forward', withText(item(NOTE, 'forward').src, parse(FORWARD).text)), NOTE); assert.equal(withItem(NOTE, 'nobody', 'x'), null);
  const t = withItem(NOTE, 'ask', withText(item(NOTE, 'ask').src, `a\n## b\n${F}py\n## c`)); assert.deepEqual(split(t).items.map((q) => q.id), split(NOTE).items.map((q) => q.id)); assert.equal(words(t, 'ask'), `a\n### b\n${F}py\n## c\n${F}`);   // what he types can't break the note
  for (const id of ['forward', 'ask', 'reverse', 'sample']) { const i = split(NOTE).items, k = i.findIndex((q) => q.id === id), out = withItem(NOTE, id, null); assert.equal(split(out).items.length, 3); assert.equal(putBack(out, i[k].src, i[k + 1] && i[k + 1].id).trim(), NOTE.trim()); }
});
test('words come in parts and boxes, and one can change without the others', () => {
  const T = 'whole\n\n---\n\nmore @ here\n\n@ SM\n\ninside\n\n| a | b |\n|---|---|\n| 1 | 2 |'; assert.deepEqual(partsOf(T).map(([n]) => n), [null, 'SM']); assert.deepEqual(boxesOf(partsOf(T)[0][1]), ['whole', 'more @ here']); assert.equal(boxesOf(partsOf(T)[1][1]).length, 1);
  assert.equal(withPart(T, 'SM', 'new'), 'whole\n\n---\n\nmore @ here\n\n@ SM\n\nnew'); assert.equal(withPart(T, null, withBox(partsOf(T)[0][1], 1, 'x')).startsWith('whole\n\n---\n\nx\n\n@ SM\n\ninside'), true); assert.equal(withBox('a\n---\nb', 1, ' '), 'a');
  assert.deepEqual(partsOf(''), [[null, '']]); assert.deepEqual(boxesOf(''), ['']); assert.deepEqual(partsOf('@revelio/x.revelio.md#y is one'), [[null, '@revelio/x.revelio.md#y is one']]); assert.deepEqual(titled('### Name\n\nx'), ['Name', 'x']); assert.deepEqual(titled('x\n### Name'), [null, 'x\n### Name']);
});
test('which files are boards', () => { for (const [f, is] of [['a/mla.revelio.md', true], ['.revelio.md', false], ['mla.md', false], ['mla.revelio', false], ['MLA.Revelio.MD', true]]) assert.equal(isBoard(f), is, f); assert.equal(nameOf('/x/注意力.revelio.md'), '注意力'); });

test('where he put things is kept beside the note, and goes when there is nothing to keep', async () => {
  const { dir, b } = await board(), P = path.join(dir, '.b.places.json'); await b.move('forward', { x: 1, y: 2 }); await b.move('forward#0', { x: 5.4, y: 6, w: 300 }); assert.deepEqual((await b.read()).places, { forward: { x: 1, y: 2 }, 'forward#0': { x: 5, y: 6, w: 300 } });
  await b.move('forward#0', null); assert.deepEqual((await b.read()).places, { forward: { x: 1, y: 2 } }); await b.move('forward', null); assert.ok(!(await there(P)));
  await Promise.all(Array.from({ length: 30 }, (_, i) => b.move('e' + i, { x: i + .4, y: -i }))); const { places } = await b.read(); assert.equal(Object.keys(places).length, 30); assert.deepEqual(places.e7, { x: 7, y: -7 });
  await fs.mkdir(path.join(dir, 'sub')); await fs.rename(path.join(dir, 'b.revelio.md'), path.join(dir, 'sub/c.revelio.md')); await followNote(path.join(dir, 'b.revelio.md'), path.join(dir, 'sub/c.revelio.md')); assert.equal(Object.keys((await new BoardNote(path.join(dir, 'sub/c.revelio.md')).read()).places).length, 30);
  await forgetNote(path.join(dir, 'sub/c.revelio.md')); assert.ok(await there(path.join(dir, 'sub/.c.places.json'))); await fs.rm(path.join(dir, 'sub/c.revelio.md')); await forgetNote(path.join(dir, 'sub/c.revelio.md')); assert.deepEqual(await fs.readdir(path.join(dir, 'sub')), []);
});
test('changing words leaves everything else alone', async () => {
  const { b, src } = await board(); assert.deepEqual(await b.editWords('forward', parse(FORWARD).text, '我的话'), { ok: true }); assert.equal(words(await src(), 'forward'), '我的话'); assert.equal((await src()).replace('我的话', parse(FORWARD).text), NOTE);
});
test('words the agent changed meanwhile are not overwritten silently', async () => {
  const { file, b, src } = await board(); await fs.writeFile(file, withItem(NOTE, 'ask', withText(item(NOTE, 'ask').src, 'agent')));
  const r = await b.editWords('ask', 'Words.', 'mine'); assert.equal(r.ok, false); assert.equal(r.text, 'agent'); assert.equal(words(await src(), 'ask'), 'agent'); assert.deepEqual(await b.editWords('ask', r.text, 'mine'), { ok: true }); assert.equal((await b.editWords('nobody', 'x', 'y')).ok, false);
});
test('he and the agent write at the same time, and nothing is lost', async () => {
  const { file, b, src } = await board(); let base = 'Words.'; const mine = (async () => { for (let i = 0; i < 40; i++) { const r = await b.editWords('ask', base, 'mine ' + i); assert.ok(r.ok, JSON.stringify(r)); base = 'mine ' + i; await wait(3); } })();
  let n = 0; for (let i = 0; i < 60; i++) { const now = readFileSync(file, 'utf8'); writeFileSync(file, now.replace(/## Sampling[^]*$/, `## Sampling\n<!-- id: sample -->\nagent ${i}\n`)); n = i; await wait(i % 5); }
  await mine; const end = await src(); assert.equal(words(end, 'sample'), 'agent ' + n); assert.equal(split(end).items.length, 4); assert.match(words(end, 'ask'), /^mine \d+$/);
});
test('a note that is being written is not taken for an empty one', async () => {
  const { file, b } = await board(); await fs.writeFile(file, ''); setTimeout(() => fs.writeFile(file, NOTE), 90); assert.equal((await b.read()).src, NOTE); await fs.rm(file); assert.equal((await b.read()).src, '');
});
test('elements are taken out and put back where they were, with their places', async () => {
  const { b, src } = await board(); await b.move('ask', { x: 1, y: 1 }); await b.move('ask#0', { x: 2, y: 2 }); await b.move('forward', { x: 3, y: 3 }); assert.deepEqual(await b.titles(['forward', 'ask', 'nobody']), ['Forward process', 'Why not at once?']);
  const undo = await b.remove(['forward', 'ask']); assert.deepEqual(split(await src()).items.map((q) => q.id), ['reverse', 'sample']); assert.deepEqual((await b.read()).places, {}); assert.match(await src(), /^---\ntags: \[ml\]\n---\n# Diffusion\n\n## Reverse/);
  await undo(); assert.equal((await src()).trim(), NOTE.trim()); assert.equal(Object.keys((await b.read()).places).length, 3); await undo(); assert.equal((await src()).trim(), NOTE.trim());
  const all = await b.remove(['forward', 'ask', 'reverse', 'sample']); assert.equal((await b.read()).src, '---\ntags: [ml]\n---\n# Diffusion\n'); await all(); assert.equal((await src()).trim(), NOTE.trim());
});
test('what he changes himself is no sign of an agent at work', async () => { const { b, file } = await board(NOTE.replace('; draft: true', '')); const old = new Date(Date.now() - 864e5); await fs.utimes(file, old, old); await b.editWords('ask', 'Words.', 'mine'); await b.editWords('ask', 'mine', 'mine 2'); assert.ok(Math.abs((await b.read()).written - old) < 5); await fs.appendFile(file, '\nmore'); assert.ok(Date.now() - (await b.read()).written < 5000); });

test('what the agent looks at is there while somebody is at work, and gone afterwards', async () => {
  const { BoardHost, tasteChanged, tasteOf, tidyAll } = require('../dist/test/host.js'), { watchDisk } = require('../dist/test/watch.js'), { AT_WORK } = require('../dist/test/note.js'), png = 'data:image/png;base64,cA==', plain = NOTE.replace('; draft: true', '');
  const { dir, file } = await board(plain), outer = path.join(dir, '.look'), look = path.join(outer, 'b'), told = path.join(dir, '.seen.json'), age = (ms) => fs.utimes(file, new Date(), new Date(Date.now() - ms)); let answer = false; const notes = [];
  let taste = tasteOf(); const start = async (agent = true) => { const got = [], fail = (e) => { throw e; }, h = new BoardHost(file, { id: file, path: 'x/b.revelio.md', agent, watch: (changed) => watchDisk(file, changed, fail), post: (m) => got.push(m), shown: () => true, ask: async (...q) => { notes.push(q); return answer; }, done: (...q) => notes.push(q), copy: fail, taste: () => taste, keepTaste: (t) => { taste = t; tasteChanged(); }, complain: fail, note: fail }); await h.take({ type: 'ready' }); return { h, got }; };
  let { h, got } = await start(); assert.equal(got[0].busy, true); assert.equal(got[0].live, true); await h.take({ type: 'faults', all: {} }); await h.take({ type: 'look', id: 'forward', png }); await h.take({ type: 'look', id: 'forward', place: 'one step', png }); await h.take({ type: 'seen', seen: { looking: ['x'] } });
  assert.deepEqual((await fs.readdir(look)).sort(), ['errors.json', 'forward.png', 'forward@one-step.png']); await h.take({ type: 'look', id: 'forward', png }); assert.deepEqual((await fs.readdir(look)).sort(), ['errors.json', 'forward.png']); assert.equal(JSON.parse(await fs.readFile(told, 'utf8')).board, 'x/b.revelio.md');
  for (const id of ['../x', 'a/b', 'a\\b', '', '.seen']) await assert.rejects(async () => h.note.saveLook(id, png)); await assert.rejects(async () => h.note.saveLook('forward', 'data:text/html;base64,'));
  await age(AT_WORK - 400); h.soon(); await wait(200); assert.ok(await there(look), 'still at work'); await wait(800); assert.ok(!(await there(outer)), 'over by itself'); assert.ok(await there(told));
  await h.take({ type: 'faults', all: {} }); assert.ok(!(await there(look)), 'nothing wrong is nothing to write'); await h.take({ type: 'faults', all: { forward: ['broken'] } }); assert.ok(await there(look), 'what breaks later is said'); await h.take({ type: 'faults', all: {} }); assert.ok(!(await there(look)));
  await fs.writeFile(file, NOTE); await age(AT_WORK * 9); h.soon(); await wait(200); await h.take({ type: 'look', id: 'reverse', png }); h.soon(); await wait(200); assert.ok(await there(look), 'a draft is work that is not done');
  { const names = '# T\n\n## A\n<!-- id: a -->\n\n## B\n'; await fs.writeFile(file, names); const s = await h.note.read(); assert.equal(s.until - s.written, 6 * AT_WORK, 'who has only written the names is still reading up'); await fs.writeFile(file, names + 'words\n'); const t = await h.note.read(); assert.equal(t.until - t.written, AT_WORK); await fs.writeFile(file, NOTE); }
  await h.take({ type: 'remove', ids: ['ask'] }); assert.deepEqual(notes.pop(), ['Delete “Why not at once?”?', '', 'Delete']); assert.equal(split(await fs.readFile(file, 'utf8')).items.length, 4); answer = true; await h.take({ type: 'remove', ids: ['ask', 'forward'] }); assert.equal(split(await fs.readFile(file, 'utf8')).items.length, 2); await notes.pop()[1](); assert.equal((await fs.readFile(file, 'utf8')).trim(), NOTE.trim());
  const other = path.join(outer, 'other'); await fs.mkdir(other); const { h: twin, got: also } = await start(); await twin.take({ type: 'taste', taste: { selection: 'point' } }); assert.deepEqual([got, also].map((l) => l.at(-1)), Array(2).fill({ type: 'taste', taste: { selection: 'point', words: 'left' } }), 'every open board follows'); await twin.take({ type: 'taste', taste: { words: 'below' } }); assert.deepEqual(taste, { selection: 'point', words: 'below' }, 'one does not undo the other'); await twin.take({ type: 'taste', taste: { selection: 'x', words: 'x' } }); assert.deepEqual(taste, { selection: 'apart', words: 'left' }); h.dispose(); await wait(100); assert.ok(await there(look), 'open in another tab'); twin.dispose(); await wait(100); assert.ok(!(await there(look))); assert.ok(await there(other), 'the pictures of another board stay'); assert.ok(!(await there(told))); await twin.take({ type: 'look', id: 'forward', png }); assert.ok(!(await there(look)), 'closed is closed');
  await fs.writeFile(file, plain); await age(AT_WORK * 9); await fs.mkdir(look); ({ h, got } = await start()); assert.equal(got[0].busy, false); assert.equal(got[0].live, false); assert.ok(!(await there(look)), 'what an older version left');
  h.go('forward'); assert.deepEqual(got.pop(), { type: 'go', id: 'forward' }); await fs.writeFile(told, JSON.stringify({ board: 'x/other.revelio.md' })); await h.take({ type: 'look', id: 'forward', png }); await tidyAll(); assert.ok(!(await there(look))); assert.ok(await there(told), 'another board speaks there'); h.dispose();
  await fs.writeFile(file, NOTE); await fs.mkdir(look, { recursive: true }); await fs.writeFile(path.join(look, 'forward.png'), 'theirs'); ({ h, got } = await start(false)); assert.equal(got[0].busy, false); assert.equal(got[0].live, false);
  await h.take({ type: 'look', id: 'reverse', png }); await h.take({ type: 'faults', all: { forward: ['broken'] } }); await h.take({ type: 'seen', seen: {} }); await fs.appendFile(file, '\n'); await wait(300); assert.ok(got.length > 1, 'it still follows the note');
  h.dispose(); await wait(100); assert.deepEqual(await fs.readdir(look), ['forward.png'], 'where no agent is, nothing is written for one, and nothing of another\'s is taken away'); assert.equal(JSON.parse(await fs.readFile(told, 'utf8')).board, 'x/other.revelio.md');
});

test('a board from before it was one note becomes one', async () => {
  const dir = await tmp(), old = path.join(dir, 'mla'); await fs.mkdir(path.join(old, '.look'), { recursive: true });
  const put = async (n, s) => { await fs.writeFile(path.join(old, n), s); await wait(12); };
  await put('mla.aperio', '# MLA\n- cache  The KV cache\n- cache@SM  Inside a head\n- latent  Caching a latent\n- rope  Decoupled RoPE\n'); await put('latent.md', `---\ntitle: "Caching: a latent"\nafter: cache\nfrom: cache.md\n---\n${F}js 2d\nx();\n${F}\nL.\n`); await put('cache.md', `---\ntitle: The KV cache\n---\n${F}js 2d\nconst a = 1;\n${F}\nC.\n\n## Why\nx\n${F}py\n## py\n${F}\n\n@ SM\n\nHead.\n`);
  await put('ask.md', '---\ntitle: Why heads?\noff: cache.md@SM#q\n---\nQ.\n'); await put('more.md', '---\ntitle: More\nafter: ask\n---\nM.\n'); await put('stray.md', 'S.\n'); await put('.places.json', '{"cache":{"x":1,"y":2},"cache#0":{"w":320}}');
  const { note, old: gone } = await convert(path.join(old, 'mla.aperio')); assert.equal(note, path.join(dir, 'mla.revelio.md')); assert.deepEqual(gone, [old]);
  assert.equal(await fs.readFile(note, 'utf8'), `# MLA\n\n## The KV cache\n<!-- id: cache -->\n${F}js 2d\nconst a = 1;\n${F}\nC.\n\n### Why\nx\n${F}py\n## py\n${F}\n\n@ SM\n### Inside a head\nHead.\n\n## Why heads?\n<!-- id: ask; off: cache@SM#q -->\nQ.\n\n## More\n<!-- id: more -->\nM.\n\n## Caching: a latent\n<!-- id: latent; from: cache -->\n${F}js 2d\nx();\n${F}\nL.\n\n## Decoupled RoPE\n<!-- id: rope -->\n\n## stray\n<!-- id: stray; off: rope -->\nS.\n`);
  assert.deepEqual((await new BoardNote(note).read()).places, { cache: { x: 1, y: 2 }, 'cache#0': { w: 320 } }); await fs.writeFile(path.join(old, 'mine.txt'), 'x'); const again = await convert(path.join(old, 'mla.aperio')); assert.equal(again.note, path.join(dir, 'mla-2.revelio.md')); assert.ok(!again.old.includes(old) && again.old.length === 6);
});
test('boards can be kept outside of all projects', async () => {
  const { chosen, boardsOf, short, pointer } = require('../dist/test/home.js'), home = await fs.mkdtemp(path.join(os.tmpdir(), 'revelio-home-')), say = (text) => fs.writeFile(pointer(home), text), dir = path.join(home, 'My boards');
  assert.equal(await chosen(home), undefined); for (const [text, is] of [['~/My boards\n', dir], [`${dir}`, dir], ['~', home], ['/data/boards/\r\nsecond line\n', path.normalize('/data/boards/')]]) { await say(text); assert.equal(await chosen(home), is); } assert.ok(!(await there(dir)), 'it is only read');
  assert.equal(boardsOf('/work/llm', dir), path.join(dir, 'llm')); for (const bad of ['', 'boards', '\n']) { await say(bad); await assert.rejects(chosen(home), /full path/); }
  assert.equal(short(path.join(home, 'a/b'), home), '~/a/b'); assert.equal(short('/elsewhere/b', home), '/elsewhere/b'); assert.equal(short(home + '-other/b', home), home + '-other/b');
});
const lay = require('../web/lay.js'), M = (w, h, from, x = {}) => ({ w, h, from, name: 'n', ...x });
const sound = (T) => {   // nothing overlaps, everything stands after what it comes out of, no line runs through a thing
  const r = lay(T), ids = Object.keys(T), A = (i) => [].concat(T[i].from || []);
  for (const a of ids) for (const b of ids) if (a !== b) { const p = r.at[a], q = r.at[b]; assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${a} and ${b} overlap`); }
  for (const i of ids) for (const p of A(i)) assert.ok(r.at[p].x + r.at[p].w < r.at[i].x, `${i} stands before ${p}`);
  for (const l of r.lines) for (let k = 1; k < l.pts.length; k++) { const [a, b] = [l.pts[k - 1], l.pts[k]]; assert.ok(Math.abs(a[0] - b[0]) < 1 || Math.abs(a[1] - b[1]) < 1, 'a line runs askew'); for (const i of ids) { const q = r.at[i], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); assert.ok(x1 <= q.x || x0 >= q.x + q.w || y1 <= q.y || y0 >= q.y + q.h, `${l.from} to ${l.to} runs through ${i}`); const t = q.y - r.type * 1.5; assert.ok(x1 <= q.x || x0 >= q.x + r.type * .6 * T[i].name.length || y1 <= t || y0 >= q.y, `${l.from} to ${l.to} runs through the name of ${i}`); } }
  return r;
};
test('places follow from what comes out of what', () => {
  const T = { X: M(128, 192, null, { left: 60 }), WQ: M(128, 128, 'X'), WK: M(128, 128, 'X'), WV: M(128, 128, 'X'), Q: M(128, 192, 'WQ'), K: M(128, 192, 'WK'), V: M(128, 192, 'WV'), KT: M(192, 128, 'K'), S: M(192, 192, ['Q', 'KT']), A: M(192, 192, 'S', { by: 'softmax' }), Z: M(128, 192, ['A', 'V']), p: M(224, 32, 'Z', { back: 'X' }) };
  const { at, lines } = sound(T); assert.ok(at.Q.x === at.K.x && at.K.x === at.V.x, 'siblings share a stage'); assert.ok(at.Q.cy < at.K.cy && at.K.cy < at.V.cy); for (const [a, b] of [['WQ', 'Q'], ['WK', 'K'], ['WV', 'V'], ['X', 'WK'], ['Q', 'S'], ['S', 'A'], ['A', 'Z']]) assert.ok(Math.abs(at[a].cy - at[b].cy) < 1, `${a} and ${b} are level`); assert.equal(lines.filter((l) => l.back).length, 1);
});
test('and hold for any relations', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 400; n++) { const T = {}, N = 2 + Math.floor(rnd() * 11); for (let i = 0; i < N; i++) { const from = []; if (i) for (let k = 0; k < 1 + Math.floor(rnd() * 2.4); k++) { const p = 'n' + Math.floor(rnd() * i); if (!from.includes(p) && rnd() > .06) from.push(p); } T['n' + i] = M(30 + Math.floor(rnd() * 200), 24 + Math.floor(rnd() * 200), from.length ? from : null); } sound(T); }
});
test('a thing stands where it was asked to, and the lines find their way there', () => {
  const T = { x: M(120, 176), q: M(64, 176, 'x', { by: 'W' }), a: M(176, 176, ['q', 'k']), k: M(176, 64, 'x', { at: (P) => [P.a.x, P.a.y - 134] }), o: M(64, 176, 'a') }, r = lay(T), n = (l) => l.from + '>' + l.to;
  assert.deepEqual([r.at.k.x, r.at.k.y], [r.at.a.x, r.at.a.y - 134]); assert.ok(r.at.x.x < r.at.q.x && r.at.q.x < r.at.a.x && r.at.a.x < r.at.o.x);
  assert.deepEqual(r.lines.map(n).sort(), ['a>o', 'k>a', 'q>a', 'x>k', 'x>q']);
  for (const l of r.lines) for (let k = 1; k < l.pts.length; k++) { const [p, q] = [l.pts[k - 1], l.pts[k]]; assert.ok(Math.abs(p[0] - q[0]) < .6 || Math.abs(p[1] - q[1]) < .6); for (const i in r.at) if (i !== l.from && i !== l.to) { const b = r.at[i]; assert.ok(!(Math.max(p[0], q[0]) > b.x && Math.min(p[0], q[0]) < b.x + b.w && Math.max(p[1], q[1]) > b.y && Math.min(p[1], q[1]) < b.y + b.h), n(l) + ' goes through ' + i); } }
  assert.throws(() => lay({ a: M(9, 9), b: M(9, 9, 'a', { at: () => 3 }) }), /has to give \[x, y\]/);
});
test('every script of the page can be read', () => { const fs = require('node:fs'), vm = require('node:vm'), dir = require('node:path').join(__dirname, '../web'); for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(dir + '/' + f, 'utf8'), { filename: f }), f); });
test('what is about the same rows or columns stands in line', () => {
  const T = { q: M(64, 20), k: M(64, 20), v: M(64, 20), K: M(64, 176, 'k'), s: M(20, 176, ['K', 'q'], { along: 'K' }), a: M(20, 176, 's', { along: 'K', by: 'softmax' }), V: M(64, 176, 'v', { along: 'K' }), o: M(64, 20, ['V', 'a']) }, r = lay(T), at = r.at, P = (a, b) => r.lines.find((l) => l.from === a && l.to === b).pts;
  for (const i of ['s', 'a', 'V']) assert.equal(at[i].y, at.K.y, i); assert.ok(at.K.x < at.s.x && at.s.x < at.a.x && at.a.x < at.V.x && at.V.x < at.o.x);
  assert.equal(P('K', 's').length, 2); assert.equal(P('s', 'a').length, 2); assert.ok(P('a', 'o').at(-1)[0] < at.V.x);   // the weights go into the values, and these lead to the output
  const C = lay({ k: M(20, 64), K: M(176, 64, 'k'), a: M(176, 20, 'K', { along: 'K', by: 'softmax' }), V: M(176, 64, 'k', { along: 'K' }), o: M(20, 64, 'V') }); for (const i of ['a', 'V']) assert.equal(C.at[i].x, C.at.K.x); assert.ok(C.at.K.y < C.at.a.y && C.at.a.y < C.at.V.y); const d = C.lines.find((l) => l.from === 'K' && l.to === 'a').pts; assert.ok(d.length === 2 && d[0][0] === d[1][0]);
  assert.throws(() => lay({ a: M(9, 9), b: M(9, 9, 'a', { along: 'c' }) }), /not there/); assert.throws(() => lay({ a: M(9, 9), b: M(5, 9, 'a'), c: M(9, 9, 'b', { along: 'a' }) }), /can't be one row/);
});
test('what cannot be is said plainly', () => { assert.throws(() => lay({ a: M(9, 9, 'b') }), /not there/); assert.throws(() => lay({ a: M(9, 9, 'b'), b: M(9, 9, 'a') }), /out of itself/); assert.throws(() => lay({ a: { w: 9 } }), /needs w and h/); });
test('what comes back along a line has room beside it', () => {
  const T = { x: M(100, 100), mu: M(90, 50, 'x'), sg: M(90, 50, 'x'), e: M(90, 50), z: M(200, 90, ['mu', 'sg', 'e']) }, r = lay(T, { both: true });
  assert.deepEqual(lay.beside([[0, 0], [50, 0], [50, 40], [90, 40]], 10), [[90, 50], [40, 50], [40, 10], [0, 10]]);
  const near = (p, a, b) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l || 1))); return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1])); };
  for (const l of r.lines) { const q = lay.beside(l.pts, 13); for (let k = 1; k < q.length; k++) for (let t = 0; t <= 1; t += .1) { const p = [q[k - 1][0] + t * (q[k][0] - q[k - 1][0]), q[k - 1][1] + t * (q[k][1] - q[k - 1][1])]; for (let j = 1; j < l.pts.length; j++) assert.ok(near(p, l.pts[j - 1], l.pts[j]) > 12.9, 'the way back touches the way there'); } }
});
