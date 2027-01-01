/* Draws every plate of web/plates.js into this folder, and the two sheets the agent gets. npm run build && node style/draw.cjs; PLAYWRIGHT names the module.
   node style/draw.cjs --svg <folder> writes the plates as drawings that can be scaled. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), fs = require('node:fs'), path = require('node:path'), W = 1600, H = 1200;
(async () => {
  const at = process.argv.indexOf('--svg'), svg = at > 0, dir = svg ? path.resolve(process.argv[at + 1]) : __dirname, b = await chromium.launch(), board = await b.newPage(), paper = await b.newPage({ viewport: { width: W, height: H } });
  await board.addInitScript(() => { window.acquireVsCodeApi = () => ({ postMessage() {}, getState: () => null, setState() {} }); }); await board.goto('file://' + path.join(__dirname, '../dist/board.html')); fs.mkdirSync(dir, { recursive: true });
  const names = await board.evaluate(() => REVELIO_PLATES.names), keep = async (n, png) => { const w = await board.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', .9); }, png); fs.writeFileSync(path.join(dir, n + '.webp'), Buffer.from(w.split(',')[1], 'base64')); };
  for (const n of names) {
    const s = await board.evaluate(([n, w]) => REVELIO_PLATES.one(n, w), [n, W]); if (svg) { fs.writeFileSync(path.join(dir, n + '.svg'), s); continue; }
    await paper.setContent(`<style>body { margin: 0; background: #0c0c0d } svg { display: block; width: ${W}px; height: ${H}px; padding: 90px; box-sizing: border-box }</style>${s}`); await keep(n, 'data:image/png;base64,' + (await paper.screenshot()).toString('base64'));
  }
  if (!svg) for (const [n, png] of await board.evaluate(() => REVELIO_PLATES.sheets())) await keep(n, png);
  await b.close(); console.log(`${names.length} plates in ${dir}`);
})();
