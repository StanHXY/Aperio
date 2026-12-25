const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const { parse, withText, parseBoard } = require('../web/element.js');
require('esbuild').buildSync({ entryPoints: ['src/folder.ts', 'src/setup.ts'], outdir: 'dist/test', bundle: true, platform: 'node', format: 'cjs', logLevel: 'error' });
const { BoardFolder } = require('../dist/test/folder.js'), { skillState, writeSkill, SKILL_FILES } = require('../dist/test/setup.js');

const FILE = '---\ntitle: "Reverse: back"\nafter: forward.md\nfrom: forward\n---\n```js 2d\nconst a = `x`;\nif (a) {\n  a;\n}\n```\n第一段 $x_t$。\n\n### Why\nBecause.\n';
const board = async () => { const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aperio-')); await fs.writeFile(path.join(dir, 'b.aperio'), '# B\n- one  One\n'); await fs.writeFile(path.join(dir, 'one.md'), FILE); return { dir, b: new BoardFolder(path.join(dir, 'b.aperio')) }; };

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
test('the main line keeps its order', () => assert.deepEqual(parseBoard('# T\n- a  A one\n- b  B\n'), { title: 'T', route: [['a', 'A one'], ['b', 'B']] }));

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
