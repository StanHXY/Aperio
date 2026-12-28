/* keeps a real VS Code open on a folder while an agent teaches in it; photographs every change. node test/live.cjs <bin> <ws> <shots> <stopfile> */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), { spawn, execFileSync } = require('node:child_process'), fs = require('node:fs');
const [bin, ws, shots, stop] = process.argv.slice(2), data = '/tmp/revelio-data2', ext = '/tmp/revelio-ext2', sleep = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(), log = (...a) => { const l = ((Date.now() - t0) / 1000).toFixed(1) + 's ' + a.join(' '); console.log(l); fs.appendFileSync(shots + '/log.txt', new Date().toISOString() + ' ' + l + '\n'); };
(async () => {
  for (const d of [data, ext, shots]) fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(shots, { recursive: true }); fs.mkdirSync(ws, { recursive: true }); fs.mkdirSync(data + '/User', { recursive: true });
  fs.writeFileSync(data + '/User/settings.json', JSON.stringify({ 'security.workspace.trust.enabled': false, 'workbench.startupEditor': 'none', 'telemetry.telemetryLevel': 'off', 'workbench.colorTheme': 'Default Dark Modern', 'chat.disableAIFeatures': true }));
  execFileSync(bin, ['--user-data-dir', data, '--extensions-dir', ext, '--install-extension', fs.readdirSync('.').filter((f) => f.endsWith('.vsix')).sort().pop()]);
  const cs = spawn(bin, ['--auth', 'none', '--bind-addr', '127.0.0.1:8202', '--user-data-dir', data, '--extensions-dir', ext, '--disable-telemetry', '--disable-update-check', ws], { stdio: 'ignore' }); await sleep(4000);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1900, height: 1050 } });
  await p.goto(`http://127.0.0.1:8202/?folder=${ws}`); await p.waitForSelector('.monaco-workbench', { timeout: 40000 }); await sleep(4000); await p.keyboard.press('F1'); await sleep(600); await p.keyboard.type('Revelio: Set Up'); await sleep(600); await p.keyboard.press('Enter'); await sleep(1500); await p.keyboard.press('Control+Alt+B'); await sleep(300); await p.keyboard.press('Control+B');
  await p.screenshot({ path: shots + '/0.png' }); log('ready', fs.existsSync(ws + '/.claude/skills/revelio/SKILL.md')); let last = '', n = 0;
  while (!fs.existsSync(stop)) {
    await sleep(500); let now = '', f = null; for (const x of p.frames()) { const s = await x.evaluate(() => (window.REVELIO_BOARD && document.querySelector('#w').clientWidth > 0 ? document.querySelector('#head').textContent + ' | ' + [...REVELIO_BOARD.E.values()].map((e) => e.id + ':' + e.src.length).join(' ') + ' | errors ' + REVELIO_BOARD.errors().join(';') : null)).catch(() => null); if (s) { now = s; f = x; } }
    if (now && now !== last) { last = now; n++; log(now); await sleep(1200); await p.screenshot({ path: `${shots}/${n}-a.png` }); await sleep(7000); await p.screenshot({ path: `${shots}/${n}-b.png` }); }
    if (f && fs.existsSync(shots + '/do.js')) { const js = fs.readFileSync(shots + '/do.js', 'utf8'); fs.rmSync(shots + '/do.js'); log('did', JSON.stringify(await f.evaluate(js).catch((e) => String(e)))); await sleep(1500); await p.screenshot({ path: `${shots}/${++n}-do.png` }); }
  }
  await b.close(); cs.kill(); process.exit(0);
})().catch((e) => { log('ERR', e); process.exit(2); });
