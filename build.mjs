import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const read = (f) => fs.readFileSync(f, 'utf8'), script = (f) => `<script>${read(f).replace(/<\/script/gi, '<\\/script')}</script>`, katex = 'node_modules/katex/dist';
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist');
await build({ entryPoints: ['src/extension.ts'], outfile: 'dist/extension.js', bundle: true, platform: 'node', target: 'node18', format: 'cjs', external: ['vscode'], minify: false });
const math = read(`${katex}/katex.min.css`).replace(/src:url\((fonts\/[^)]+\.woff2)\) format\("woff2"\)[^;}]*/g, (_, f) => `src:url(data:font/woff2;base64,${fs.readFileSync(path.join(katex, f)).toString('base64')}) format("woff2")`);
/* one page, everything inside it; the policy leaves no way out to a network */
fs.writeFileSync('dist/board.html', `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Revelio</title><style>${read('web/base.css')}\n${math}\n${read('web/board.css')}</style></head><body>
<main id="w"><div id="world"><svg id="links" aria-hidden="true"></svg><h1 id="head"></h1></div><div id="names"></div><div id="brush" hidden></div>
<nav class="chrome" id="rail" aria-label="steps"></nav>
<div class="chrome br"><button type="button" id="zoom" aria-label="zoom">100%</button></div>
<div class="tip" id="tip" role="status"></div></main>
${['web/base.js', 'web/three.min.js', `${katex}/katex.min.js`, 'node_modules/marked/marked.min.js'].map(script).join('\n')}
<script>window.KATEX_RENDER = (s) => String(s).replace(/\\$([^$]+)\\$/g, (_, m) => katex.renderToString(m, { throwOnError: false, strict: false }));</script>
${['web/element.js', 'web/lay.js', 'web/stage.js', 'web/wire.js', 'web/board.js'].map(script).join('\n')}</body></html>`);
/* the same board as a plugin for Obsidian: the page travels inside the script, so three small files are all of it */
await build({ entryPoints: ['src/obsidian.ts'], outfile: 'dist/obsidian/main.js', bundle: true, platform: 'node', target: 'chrome120', format: 'cjs', external: ['obsidian', 'electron'], loader: { '.html': 'text' }, minify: false });
for (const f of ['manifest.json', 'styles.css']) fs.copyFileSync(`obsidian/${f}`, `dist/obsidian/${f}`);
/* VS Code's page for the extension can only load pictures from the web; this one has to work offline, so it goes without */
fs.writeFileSync('dist/README.md', '# Revelio\n\n' + read('README.md').replace(/<!-- web only -->[\s\S]*?<!-- \/web only -->\n+/g, ''));
