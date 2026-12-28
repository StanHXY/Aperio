const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const { parse, withText, partsOf, withPart, boxesOf, withBox, parseBoard } = require('../web/element.js');
require('esbuild').buildSync({ entryPoints: ['src/folder.ts', 'src/setup.ts', 'src/home.ts'], outdir: 'dist/test', bundle: true, platform: 'node', format: 'cjs', logLevel: 'error' });
const { BoardFolder } = require('../dist/test/folder.js'), { skillState, writeSkill, SKILL_FILES } = require('../dist/test/setup.js');

const FILE = '---\ntitle: "Reverse: back"\nafter: forward.md\nfrom: forward\n---\n```js 2d\nconst a = `x`;\nif (a) {\n  a;\n}\n```\n第一段 $x_t$。\n\n### Why\nBecause.\n';
const board = async () => { const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'revelio-')); await fs.writeFile(path.join(dir, 'b.revelio'), '# B\n- one  One\n'); await fs.writeFile(path.join(dir, 'one.md'), FILE); return { dir, b: new BoardFolder(path.join(dir, 'b.revelio')) }; };

test('an element file comes apart and goes back together', () => {
  const f = parse(FILE); assert.equal(f.title, 'Reverse: back'); assert.deepEqual(f.rel, { after: 'forward', from: 'forward' }); assert.equal(f.kind, '2d'); assert.match(f.text, /^第一段/);
  assert.equal(withText(FILE, f.text), FILE);
  const g = parse(withText(FILE, '新的。')); assert.equal(g.text, '新的。'); assert.equal(g.code, f.code); assert.deepEqual(g.rel, f.rel);
});
test('Windows line ends, no front matter, no figure, a figure still being written', () => {
  assert.equal(parse(FILE.replace(/\n/g, '\r\n')).code, parse(FILE).code);
  assert.deepEqual(parse('only words'), { title: '', rel: {}, kind: null, code: '', text: 'only words' });
  const half = parse('---\ntitle: T\n---\n```js 3d\nS.points(3'); assert.equal(half.kind, '3d'); assert.equal(half.code, 'S.points(3'); assert.equal(half.text, '');
  assert.equal(withText('words', 'other'), 'other\n');
});
test('an element can come out of a part of another', () => { const rel = (v) => { const f = parse(`---\noff: ${v}\n---\nx`); return [f.rel.off, f.spot && f.spot.room, f.spot && f.spot.part]; };
  assert.deepEqual(rel('chip'), ['chip', undefined, undefined]); assert.deepEqual(rel('chip.md#2'), ['chip', null, '2']); assert.deepEqual(rel('chip@SM'), ['chip', 'SM', null]); assert.deepEqual(rel('chip.md@one step#t.c'), ['chip', 'one step', 't.c']); assert.deepEqual(rel('attention-注意力#q'), ['attention-注意力', null, 'q']);
});
test('the main line keeps its order', () => assert.deepEqual(parseBoard('# T\n- a  A one\n- b  B\n'), { title: 'T', route: [['a', 'A one'], ['b', 'B']] }));

test('words come in parts and boxes, and one can change without the others', () => {
  const T = 'whole\n\n---\n\nmore @ here\n\n@ SM\n\ninside\n\n| a | b |\n|---|---|\n| 1 | 2 |'; assert.deepEqual(partsOf(T).map(([n]) => n), [null, 'SM']); assert.deepEqual(boxesOf(partsOf(T)[0][1]), ['whole', 'more @ here']); assert.equal(boxesOf(partsOf(T)[1][1]).length, 1);
  assert.equal(withPart(T, 'SM', 'new'), 'whole\n\n---\n\nmore @ here\n\n@ SM\n\nnew'); assert.equal(withPart(T, null, withBox(partsOf(T)[0][1], 1, 'x')).startsWith('whole\n\n---\n\nx\n\n@ SM\n\ninside'), true); assert.equal(withBox('a\n---\nb', 1, ' '), 'a');
  assert.deepEqual(partsOf(''), [[null, '']]); assert.deepEqual(boxesOf(''), ['']); assert.deepEqual(partsOf('@revelio/x/y.md is a file'), [[null, '@revelio/x/y.md is a file']]);
});
test('a box of words has a place and a size of its own, and can be put back', async () => {
  const { b } = await board(); await b.move('one', { x: 1, y: 2 }); await b.move('one#0', { x: 5.4, y: 6, w: 300 }); assert.deepEqual((await b.read()).places, { one: { x: 1, y: 2 }, 'one#0': { x: 5, y: 6, w: 300 } }); await b.move('one#0', null); assert.deepEqual((await b.read()).places, { one: { x: 1, y: 2 } }); assert.throws(() => b.move('../x#1', null));
});
test('elements come in the order they were made', async () => {
  const { dir, b } = await board(); await new Promise((r) => setTimeout(r, 30)); await fs.writeFile(path.join(dir, 'a-later.md'), 'x'); await fs.writeFile(path.join(dir, '.hidden.md'), 'x');
  assert.deepEqual((await b.read()).files.map((f) => f[0]), ['one', 'a-later']);
});
test('changing words leaves the figure alone', async () => {
  const { dir, b } = await board(); assert.deepEqual(await b.editWords('one', parse(FILE).text, '我的话'), { ok: true });
  const now = parse(await fs.readFile(path.join(dir, 'one.md'), 'utf8')); assert.equal(now.text, '我的话'); assert.equal(now.code, parse(FILE).code);
});
test('words the agent changed meanwhile are not overwritten silently', async () => {
  const { dir, b } = await board(); await fs.writeFile(path.join(dir, 'one.md'), withText(FILE, 'agent'));
  const r = await b.editWords('one', parse(FILE).text, 'mine'); assert.equal(r.ok, false); assert.equal(r.text, 'agent'); assert.equal(parse(await fs.readFile(path.join(dir, 'one.md'), 'utf8')).text, 'agent');
  assert.deepEqual(await b.editWords('one', r.text, 'mine'), { ok: true });
});
test('the picture of an element is kept beside it, and goes with it', async () => {
  const { dir, b } = await board(), png = 'data:image/png;base64,' + Buffer.from('p').toString('base64'), looks = () => fs.readdir(path.join(dir, '.look'));
  await fs.writeFile(path.join(dir, 'two.md'), 'x'); await b.saveLook('two', png); await b.saveLook('one', png); assert.deepEqual((await looks()).sort(), ['one.png', 'two.png']); assert.equal(await fs.readFile(path.join(dir, '.look/one.png'), 'utf8'), 'p');
  await fs.rm(path.join(dir, 'two.md')); await b.saveLook('one', png); assert.deepEqual(await looks(), ['one.png']); assert.deepEqual((await b.read()).files.map((f) => f[0]), ['one']);
  assert.throws(() => b.saveLook('../x', png)); assert.throws(() => b.saveLook('one', 'data:text/html;base64,'));
});
test('many moves at once all arrive', async () => {
  const { b } = await board(); await Promise.all(Array.from({ length: 30 }, (_, i) => b.move('e' + i, { x: i + .4, y: -i })));
  const { places } = await b.read(); assert.equal(Object.keys(places).length, 30); assert.deepEqual(places.e7, { x: 7, y: -7 });
});
test('an id can only name a file in the board folder', async () => {
  const { b } = await board(); for (const id of ['../x', 'a/b', 'a\\b', '', '.seen']) { assert.throws(() => b.elementFile(id)); assert.throws(() => b.move(id, { x: 0, y: 0 })); }
});
test('the skill goes where both agents look, and a changed copy is reported', async () => {
  const { dir } = await board(); assert.deepEqual((await skillState(dir, 'S')).absent, SKILL_FILES); await writeSkill(dir, SKILL_FILES, 'S'); assert.deepEqual(await skillState(dir, 'S'), { absent: [], differs: [] });
  await fs.writeFile(path.join(dir, SKILL_FILES[0]), 'mine'); assert.deepEqual((await skillState(dir, 'S')).differs, [SKILL_FILES[0]]);
});
test('boards can be kept outside of all projects', async () => {
  const { adopt, chosen, choose, boardsOf, short, pointer } = require('../dist/test/home.js'), home = await fs.mkdtemp(path.join(os.tmpdir(), 'revelio-home-'));
  assert.equal(await chosen(home), undefined); assert.equal(boardsOf('/work/llm', undefined), path.join('/work/llm', 'revelio'));
  const dir = path.join(home, 'My boards'); await choose(dir, home); assert.equal(await fs.readFile(pointer(home), 'utf8'), '~/My boards\n'); assert.ok((await fs.stat(dir)).isDirectory());
  assert.equal(await chosen(home), dir); assert.equal(boardsOf('/work/llm', dir), path.join(dir, 'llm'));
  await fs.writeFile(pointer(home), '/data/boards/\r\nsecond line\n'); assert.equal(boardsOf('/work/llm', await chosen(home)), path.normalize('/data/boards/llm'));
  for (const bad of ['', 'boards', '\n']) { await fs.writeFile(pointer(home), bad); await assert.rejects(chosen(home), /full path/); }
  await choose(undefined, home); assert.equal(await chosen(home), undefined);
  await fs.writeFile(path.join(home, '.aperio'), '~/older\n'); await adopt(home); assert.equal(await chosen(home), path.join(home, 'older'));   // the choice made under the old name
  await choose(dir, home); await adopt(home); assert.equal(await chosen(home), dir); await choose(undefined, home); await adopt(home); assert.equal(await chosen(home), undefined);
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
test('what cannot be is said plainly', () => { assert.throws(() => lay({ a: M(9, 9, 'b') }), /not there/); assert.throws(() => lay({ a: M(9, 9, 'b'), b: M(9, 9, 'a') }), /out of itself/); assert.throws(() => lay({ a: { w: 9 } }), /needs w and h/); });
test('what comes back along a line has room beside it', () => {
  const T = { x: M(100, 100), mu: M(90, 50, 'x'), sg: M(90, 50, 'x'), e: M(90, 50), z: M(200, 90, ['mu', 'sg', 'e']) }, r = lay(T, { both: true });
  assert.deepEqual(lay.beside([[0, 0], [50, 0], [50, 40], [90, 40]], 10), [[90, 50], [40, 50], [40, 10], [0, 10]]);
  const near = (p, a, b) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l || 1))); return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1])); };
  for (const l of r.lines) { const q = lay.beside(l.pts, 13); for (let k = 1; k < q.length; k++) for (let t = 0; t <= 1; t += .1) { const p = [q[k - 1][0] + t * (q[k][0] - q[k - 1][0]), q[k - 1][1] + t * (q[k][1] - q[k - 1][1])]; for (let j = 1; j < l.pts.length; j++) assert.ok(near(p, l.pts[j - 1], l.pts[j]) > 12.9, 'the way back touches the way there'); } }
});
