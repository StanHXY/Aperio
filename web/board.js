/* Aperio board: an endless canvas of elements. One element = one figure and the words that go with it = one file.
   The conversation lives in the agent; this page draws the files and reports what the person looks at, selects and touches. */
(() => {
  const $ = (q) => document.querySelector(q), el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.appendChild(e); return e; };
  const root = $('#w'), world = $('#world'), links = $('#links'), names = $('#names'), head = $('#head'), pct = $('#zoom'), brush = $('#brush');
  /* where the words sit belongs to the place that shows an element, not to its file: beside the figure or under it */
  const beside = $('#beside'); let W = 900; const SIDE = 140, NEXT = 150, TOGETHER = 28;
  const store = window.APERIO_WIRE, E = new Map(); let board = { title: '', route: [] }, boardId = null, prefix = '', places = {}, stubs = [];

  /* ---- words: markdown + LaTeX; html in a file is shown as text ---- */
  const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function md(src) {
    const held = [], hold = (m, d) => { let h; try { h = katex.renderToString(m, { displayMode: d, throwOnError: true, strict: false }); } catch (e) { h = safe(m); } return '\u0001' + (held.push(h) - 1) + '\u0001'; };
    const s = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => hold(m.trim(), true)).replace(/\$([^\n$]+?)\$/g, (_, m) => hold(m.trim(), false));
    return marked.parse(safe(s)).replace(/href="(?!https:)[^"]*"/g, '').replace(/<a /g, '<a target="_blank" rel="noopener" ').replace(/<table>/g, '<div class="tb"><table>').replace(/<\/table>/g, '</table></div>').replace(/\u0001(\d+)\u0001/g, (_, i) => held[+i]);
  }

  delete window.APERIO_WIRE; const { parse, parseBoard } = APERIO_FILE;

  /* ---- run a figure's statements in one scope of its own, each as soon as it is whole ---- */
  const LEX = new Set(['S', 'CW', 'THREE', 'ctx', 'undefined']);
  const scope = () => new Proxy(Object.create(null), { has: (t, k) => typeof k === 'string' && !LEX.has(k), get: (t, k) => { if (typeof k !== 'string') return undefined; if (k in t) return t[k]; const v = window[k]; if (v === undefined && !(k in window)) throw new ReferenceError(k + ' is not defined'); return typeof v === 'function' && /^[a-z]/.test(k) ? v.bind(window) : v; }, set: (t, k, v) => { t[k] = v; return true; } });
  let made = null, compiling = false, noEval = false; window.__made = (f) => { made = f; };
  addEventListener('error', (e) => { if (compiling) e.preventDefault(); });
  function compile(code) {
    const body = code.replace(/^(const|let)(?=\s)/gm, 'var').replace(/^(async\s+)?function\s+(\w+)/gm, 'var $2 = $1function $2'), src = 'with(ctx){' + body + '\n}';
    if (!noEval) { try { return new Function('ctx', 'S', 'CW', 'THREE', src); } catch (e) { if (!(e instanceof EvalError)) return null; noEval = true; } }
    made = null; compiling = true; const s = document.createElement('script'); s.textContent = '__made(function(ctx,S,CW,THREE){' + src + '})'; document.head.appendChild(s); s.remove(); compiling = false; return made;
  }
  function runner(h, ctx, errs, onDraw) {
    let buf = '', seen = 0;
    const flush = (end) => {
      if (!buf.trim()) { buf = ''; return; }
      const f = compile(buf); if (!f) { if (end) { errs.push('syntax: ' + buf.trim().slice(0, 160)); buf = ''; } return; }
      const n0 = h.S.g ? h.S.g.childNodes.length : 0;
      try { f(ctx, h.S, CW, THREE); } catch (e) { errs.push(String(e.message || e) + '  @ ' + buf.trim().slice(0, 160)); }
      buf = '';
      if (h.S.g && h.S.live) for (let i = n0; i < h.S.g.childNodes.length; i++) h.S.g.childNodes[i].classList && h.S.g.childNodes[i].classList.add('fresh');
      const drew = h.S.g ? h.S.g.childNodes.length > n0 : h.S.group.children.length > seen; if (h.S.group) seen = h.S.group.children.length;
      if (drew) onDraw();
    };
    return { line(s) { if (buf.trim() && /^[^\s)\]}.,;:?&|+*/=<>-]/.test(s) && !/^(else|catch|finally)\b/.test(s)) flush(false); buf += s + '\n'; }, end() { flush(true); } };
  }
  const lineage = (e) => { const L = []; for (let x = e, n = 0; x && n < 20; n++) { L.unshift(x); x = x.f.rel.from ? E.get(x.f.rel.from) : null; } return L; };
  async function draw(e, live) { e.drawing = (e.drawing || 0) + 1; try { await sketch(e, live); } finally { e.drawing--; } }
  async function sketch(e, live) {
    const run = (e.run = (e.run || 0) + 1); if (e.uid) APERIO.close(e.uid); e.errs = []; e.fig.innerHTML = ''; e.ctl.innerHTML = ''; e.box.classList.remove('wide'); e.fig.hidden = !e.f.kind; e.fig.className = 'stage'; e.fig.removeAttribute('style'); if (!e.f.kind) return;
    e.uid = e.id + '~' + run; e.box.dataset.id = e.uid; if (e.f.kind === '2d') { const v = document.createElementNS(CW.NS, 'svg'); v.setAttribute('class', 'sc-svg'); v.setAttribute('viewBox', '0 0 860 480'); e.fig.appendChild(v); }
    e.fig.classList.add('blank'); const ctx = scope(), chain = lineage(e);
    for (const part of chain) {
      const own = part === e, h = APERIO.open(e.box, e.uid, e.f.kind, own && live); h.S.quick = !own;
      const r = runner(h, ctx, own ? e.errs : [], () => { e.fig.classList.remove('blank'); h.frame(own && live ? 450 : 0); });
      for (const s of part.f.code.split('\n')) { r.line(s); if (own && live) { await new Promise((f) => setTimeout(f, Math.min(130, 10 + s.length * .45))); if (e.run !== run) return; } }
      r.end(); h.frame(own && live ? 500 : 0);
      try { const p = h.rec.enter && h.rec.enter(false); if (p && p.catch) p.catch((x) => e.errs.push(String(x.message || x))); } catch (x) { e.errs.push(String(x.message || x)); }
    }
    e.box.classList.toggle('wide', [...e.ctl.querySelectorAll('.seg')].some((x) => x.scrollWidth > 266)); e.fig.classList.remove('blank'); CW.init && !sketch.once && (sketch.once = CW.init() || true);
  }

  /* ---- elements ---- */
  /* an element's address is its file: unique, readable, and the same text works in any agent */
  const address = (id) => '@' + prefix + '/' + id + '.md';
  function make(id) {
    const box = el('section', 'el', world), top = el('header', '', box), hd = el('h2', '', top), addr = el('button', 'addr', top), fig = el('div', 'stage', box), foot = el('div', 'foot', box), ctl = el('div', 'sc-ctl', foot), words = el('div', 'words', foot), name = el('button', 'name', names);
    const e = { id, box, hd, fig, ctl, words, name, src: null, f: null, x: 0, y: 0, h: 0, at: places[id] || null, errs: [] }; box.dataset.el = id; addr.type = 'button'; addr.onclick = () => { store.copy(address(id)); addr.textContent = 'Copied'; addr.classList.add('done'); clearTimeout(e.t); e.t = setTimeout(() => { addr.textContent = address(id); addr.classList.remove('done'); }, 1100); }; addr.textContent = address(id); name.type = 'button'; name.onclick = () => { select([id]); flyTo(id); };
    E.set(id, e); size.observe(box); return e;
  }
  /* words sit under the figure in two columns: controls and headings in the narrow one, reading in the wide one */
  function set(box, text) {
    const t = el('div'); t.innerHTML = md(text); box.innerHTML = ''; let sec = null;
    const open = (html) => { const s = el('div', 'sec' + (html ? '' : ' lead'), box); if (html) el('h3', '', s).innerHTML = html; sec = el('div', 'tx', s); };
    for (const n of [...t.childNodes]) { if (/^H[1-6]$/.test(n.nodeName)) open(n.innerHTML); else { if (!sec) { if (!n.textContent.trim()) continue; open(''); } sec.appendChild(n); } }
  }
  function edit(e) {
    if (!store.edit || e.edit || e.drawing) return; let base = e.f.text, asked = false; const box = el('textarea', 'edit'), note = el('p', 'note'); box.value = base; box.spellcheck = false; e.words.replaceChildren(box, note);
    const fit = () => { box.style.height = 'auto'; box.style.height = box.scrollHeight + 2 + 'px'; }, close = () => { if (!e.edit) return; e.edit = null; set(e.words, e.f.text); };
    const save = async () => { if (!e.edit || asked) return; if (box.value.trim() === base.trim()) return close(); asked = true; const r = await store.edit(e.id, base, box.value); asked = false; if (!e.edit) return; if (r.ok) { e.f.text = box.value.trim(); close(); } else { base = r.text; note.textContent = r.note; box.focus(); } };
    e.edit = { latest(t) { if (t === box.value.trim()) base = t; } };
    box.addEventListener('input', fit); box.addEventListener('blur', save); box.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Escape') close(); else if (k.key === 'Enter' && (k.metaKey || k.ctrlKey)) save(); }); fit(); box.focus({ preventScroll: true });
  }
  const size = new ResizeObserver(() => soon());
  function put(id, src, live) {
    let e = E.get(id); if (e && e.src === src) return null; const old = e && e.f; e = e || make(id); e.src = src; const f = (e.f = parse(src));
e.hd.textContent = f.title || id; if (e.edit) e.edit.latest(f.text); else set(e.words, f.text); e.name.textContent = f.title || id;
    const same = old && old.code === f.code && old.kind === f.kind && old.rel.from === f.rel.from; layout();
    return same ? null : e;
  }
  let line = Promise.resolve(); const gen = { n: 0 };
  function take(files, live) {   // files: [[id, src]] in the order they were written
    const g = gen.n, todo = files.map(([id, src]) => put(id, src, live)).filter(Boolean), also = [...E.values()].filter((e) => !todo.includes(e) && lineage(e).some((x) => todo.includes(x)));
    if (live && todo.length && E.size > todo.length && !inView(todo[0])) flyTo(todo[0].id);
    line = line.then(async () => { for (const e of [...todo, ...also]) { if (g !== gen.n) return; await draw(e, live && todo.includes(e)).catch((x) => e.errs.push(String(x.message || x))); } say(); });
    return line;
  }
  function drop(id) { const e = E.get(id); if (!e) return; if (e.uid) APERIO.close(e.uid); size.unobserve(e.box); e.box.remove(); e.name.remove(); E.delete(id); picked.delete(id); layout(); }

  /* ---- where things go: the main line runs down, a detour grows out to the right, parts of one whole stay close ---- */
  let frame = 0; const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; layout(); }); };
  function layout() {
    const all = [...E.values()], kids = (id, k) => all.filter((e) => e.f.rel[k] === id), free = [], done = new Set(); let last = null;
    const place = (e, c, y) => {
      if (done.has(e)) return; done.add(e); e.h = e.box.offsetHeight; e.y0 = Math.max(y, free[c] ?? -1e9); e.x0 = c * (W + SIDE); free[c] = e.y0 + e.h + NEXT; if (!c) last = e;
      for (const o of kids(e.id, 'with')) { free[c] = e.y0 + e.h + TOGETHER; place(o, c, free[c]); }
      for (const o of kids(e.id, 'off')) place(o, c + 1, e.y0);
      for (const o of kids(e.id, 'after')) place(o, c, free[c]);
    };
    for (const e of all) { const r = e.f.rel; if (!['after', 'off', 'with'].some((k) => r[k] && E.has(r[k]) && r[k] !== e.id)) place(e, 0, free[0] ?? 0); }
    for (const e of all) if (!done.has(e)) place(e, 0, free[0] ?? 0);
    for (const e of all) { e.x = e.x0 + (e.at ? e.at.x : 0); e.y = e.y0 + (e.at ? e.at.y : 0); e.box.style.transform = `translate(${e.x}px,${e.y}px)`; const r = e.f.rel; e.box.classList.toggle('side', !!r.off || (!!r.after && !!E.get(r.after) && E.get(r.after).box.classList.contains('side'))); e.name.classList.toggle('side', e.box.classList.contains('side')); }
    head.textContent = board.title; const top = all.length ? Math.min(...all.map((e) => e.y)) : 0; head.style.transform = `translate(0px,${top}px) translateY(-100%)`;
    const ahead = board.route.filter(([id]) => !E.has(id)); while (stubs.length > ahead.length) stubs.pop().remove(); while (stubs.length < ahead.length) stubs.push(el('div', 'stub', world));
    ahead.forEach(([, t], i) => { const s = stubs[i]; s.textContent = t; s.y = (last ? last.y + last.h + NEXT * .6 : 0) + i * 74; s.x = last ? last.x + W / 2 : 10; s.style.transform = `translate(${s.x}px,${s.y}px)`; });
    wire(last); paint();
  }
  function wire(last) {
    const path = (a, b, cls) => { let d;
      if (cls === 'off') { const x1 = a.x + W, y1 = a.y + 38, x2 = b.x, y2 = b.y + 38; d = Math.abs(y1 - y2) < 2 ? `M${x1} ${y1}H${x2}` : `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`; }
      else { const x1 = a.x + W / 2, y1 = a.y + a.h, x2 = b.x + W / 2, y2 = b.y, k = Math.max(40, Math.abs(y2 - y1) / 2); d = Math.abs(x1 - x2) < 2 ? `M${x1} ${y1}V${y2}` : `M${x1} ${y1}C${x1} ${y1 + k} ${x2} ${y2 - k} ${x2} ${y2}`; }
      return `<path class="${cls}" d="${d}"/>`; };
    let h = ''; for (const e of E.values()) { const r = e.f.rel; if (r.after && E.get(r.after)) { let a = E.get(r.after), w; while ((w = [...E.values()].filter((x) => x.f.rel.with === a.id).pop())) a = w; h += path(a, e, 'after'); } else if (r.off && E.get(r.off)) h += path(E.get(r.off), e, 'off'); }
    if (last && stubs.length) h += `<path class="ahead" d="M${last.x + W / 2} ${last.y + last.h}V${stubs[stubs.length - 1].y + 24}"/>`;
    links.innerHTML = h;
  }

  let side = innerWidth >= 1180;
  function fitWords() { const vw = root.clientWidth, slim = vw < 620; root.classList.toggle('beside', side && !slim); W = slim ? vw - 24 : side ? 1312 : 900; root.style.setProperty('--w', W + 'px'); beside.setAttribute('aria-pressed', String(side)); beside.hidden = slim; }
  beside.onclick = () => { const at = looking()[0]; side = !side; store.prefer(side); fitWords(); layout(); APERIO.moved(); if (at && cam.z >= .5) flyTo(at, 0); else if (at) flyAll(); };

  /* ---- camera ---- */
  const cam = { x: 0, y: 0, z: 1 }; let flight = 0, settle = 0, before = null; const Z0 = .06, Z1 = 8;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paint() {
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`; pct.textContent = Math.round(cam.z * 100) + '%'; root.style.setProperty('--z', cam.z);
    const far = cam.z < .5; root.classList.toggle('far', far); if (far) { for (const e of E.values()) { e.name.style.transform = `translate(${cam.x + e.x * cam.z}px,${cam.y + e.y * cam.z}px) translateY(-100%)`; e.name.style.maxWidth = (W + SIDE * .7) * cam.z + 'px'; } }
    clearTimeout(settle); settle = setTimeout(() => { APERIO.moved(); keep(); say(); }, 160);
  }
  const stop = () => { flight++; };
  function fly(to, ms = 650) { const me = ++flight, a = { ...cam }, t0 = performance.now(); if (quiet) ms = 0; const step = (now) => { if (me !== flight) return; const p = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1, k = 1 - Math.pow(1 - p, 3), z = Math.exp(Math.log(a.z) + (Math.log(to.z) - Math.log(a.z)) * k), u = Math.abs(to.z - a.z) < 1e-4 ? k : (z - a.z) / (to.z - a.z); const wx = (q) => (root.clientWidth / 2 - q.x) / q.z, wy = (q) => (root.clientHeight / 2 - q.y) / q.z; cam.z = z; const cx = wx(a) + (wx(to) - wx(a)) * k, cy = wy(a) + (wy(to) - wy(a)) * k; cam.x = root.clientWidth / 2 - cx * z; cam.y = root.clientHeight / 2 - cy * z; if (p >= 1) Object.assign(cam, to); paint(); if (p < 1) requestAnimationFrame(step); }; step(t0); }
  const bounds = (L) => { const x = Math.min(...L.map((e) => e.x)), y = Math.min(...L.map((e) => e.y)); return { x, y, w: Math.max(...L.map((e) => e.x + W)) - x, h: Math.max(...L.map((e) => e.y + e.h)) - y }; };
  const frameOf = (b, pad, zmax, top) => { const vw = root.clientWidth, vh = root.clientHeight, z = Math.max(Z0, Math.min(zmax, (vw - 2 * pad) / b.w, top ? 9 : (vh - 2 * pad) / b.h)); return { z, x: (vw - b.w * z) / 2 - b.x * z, y: top ? pad - b.y * z : (vh - b.h * z) / 2 - b.y * z }; };
  const pad = () => (root.clientWidth < 620 ? 12 : 44);
  function flyTo(id, ms) { const e = E.get(id); if (e) fly(frameOf(bounds([e]), pad(), 1.15, true), ms); }
  const flyAll = () => { const L = [...E.values()]; if (L.length) { const b = bounds(L); b.y -= 130; b.h += 130 + stubs.length * 74; fly(frameOf(b, 48, 1)); } };
  const start = (ms) => { const e = [...E.values()][0], b = e ? bounds([e]) : { x: 0, y: 0, w: W, h: 1 }, h = head.offsetHeight; b.y -= h; fly(frameOf(b, pad(), 1.15, true), ms); };
  const inView = (e) => { const a = cam.y + e.y * cam.z, x = cam.x + e.x * cam.z; return cam.z > .5 && a > -40 && a < root.clientHeight * .5 && x > -60 && x < root.clientWidth * .5; };
  const zoomAt = (px, py, f) => { stop(); const z = Math.min(Z1, Math.max(Z0, cam.z * f)); cam.x = px - (px - cam.x) * z / cam.z; cam.y = py - (py - cam.y) * z / cam.z; cam.z = z; paint(); };
  APERIO.zoom = () => cam.z;
  APERIO.near = (n) => { const b = n.getBoundingClientRect(); return b.bottom > -80 && b.top < innerHeight + 80 && b.right > -80 && b.left < innerWidth + 80; };
  pct.onclick = () => { if (before) { fly(before); before = null; } else { const b = { ...cam }; flyAll(); before = b; } };
  const keep = () => { if (boardId) store.keep(boardId, { ...cam }); };

  /* the browser scrolls a clipped box to keep the caret in sight; here that has to be the camera's move */
  root.addEventListener('scroll', () => { const dx = root.scrollLeft, dy = root.scrollTop; if (!dx && !dy) return; root.scrollLeft = root.scrollTop = 0; stop(); cam.x -= dx; cam.y -= dy; paint(); });

  /* ---- hands: wheel pans, pinch zooms, space drags the canvas, an element moves by any part that isn't itself a control ---- */
  const picked = new Set(); let space = false, act = null; const ptr = new Map(); let pinch = null;
  function select(ids, add) { if (!add) picked.clear(); for (const i of ids) add && picked.has(i) ? picked.delete(i) : picked.add(i); for (const e of E.values()) { e.box.classList.toggle('on', picked.has(e.id)); e.name.classList.toggle('on', picked.has(e.id)); } say(); }
  root.addEventListener('wheel', (e) => { if (e.target.closest('textarea')) return; e.preventDefault(); before = null; const u = e.deltaMode ? 18 : 1; if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * .01)); else { stop(); cam.x -= e.deltaX * u; cam.y -= e.deltaY * u; paint(); } }, { passive: false });
  const typing = (t) => t && t.matches && t.matches('input:not([type=range]), textarea, [contenteditable=true]');
  addEventListener('keydown', (e) => {
    if (typing(e.target)) return;
    if (e.code === 'Space') { if (e.target.matches && e.target.matches('button:focus-visible')) return; e.preventDefault(); if (!space) { space = true; root.classList.add('pan'); } return; }
    if (e.key === 'Escape') select([]); if ((e.key === 'Backspace' || e.key === 'Delete') && picked.size) store.remove([...picked]);
    if (e.shiftKey && e.code === 'Digit1') flyAll(); else if (e.shiftKey && e.code === 'Digit2' && picked.size) fly(frameOf(bounds([...picked].map((i) => E.get(i))), pad(), 1.6)); else if (e.shiftKey && e.code === 'Digit0') zoomAt(root.clientWidth / 2, root.clientHeight / 2, 1 / cam.z);
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space') { space = false; root.classList.remove('pan'); } }); addEventListener('blur', () => { space = false; root.classList.remove('pan'); });
  addEventListener('copy', (e) => { if (typing(e.target)) return; const t = picked.size && !String(getSelection()) ? [...picked].map(address).join(' ') : ''; if (t) { e.clipboardData.setData('text/plain', t); e.preventDefault(); } });
  const elOf = (n) => { const b = n.closest && n.closest('.el'); return b ? E.get(b.dataset.el) : null; };
  root.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.chrome')) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); act = null; return; }
    if (space || e.button === 1) { e.preventDefault(); e.stopPropagation(); stop(); before = null; act = { k: 'pan', x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; root.setPointerCapture(e.pointerId); root.classList.add('grab'); return; }
    if (e.button) return; const on = elOf(e.target), t = e.target;
    if (on) { const own = t.closest('.sc-ctl, a, button, .handle, textarea') || (t.closest('.stage') && on.f.kind === '3d'), text = t.closest('.tx > *'); act = own || text ? { k: 'click', on, x: e.clientX, y: e.clientY } : { k: 'move', on, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; return; }
    if (e.pointerType === 'touch') { stop(); act = { k: 'pan', x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; return; }
    if (!t.closest('.name')) act = { k: 'brush', x: e.clientX, y: e.clientY, add: e.shiftKey };
  }, true);
  root.addEventListener('pointermove', (e) => {
    if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinch); pinch = d; return; }
    if (!act) return; const dx = e.clientX - act.x, dy = e.clientY - act.y;
    if (act.k === 'move' && act.touch) { if (Math.hypot(dx, dy) > 6) act = { k: 'pan', x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; return; }
    if (act.k === 'pan') { cam.x = act.cx + dx; cam.y = act.cy + dy; paint(); return; }
    if (!act.moved && Math.hypot(dx, dy) < 4) return;
    if (act.k === 'move') { if (!act.moved) { act.moved = true; root.setPointerCapture(e.pointerId); root.classList.add('grab'); act.all = (picked.has(act.on.id) ? [...picked] : [act.on.id]).map((i) => { const q = E.get(i); return [q, q.at ? q.at.x : 0, q.at ? q.at.y : 0]; }); CW.hideTip(); } for (const [q, x, y] of act.all) q.at = { x: x + dx / cam.z, y: y + dy / cam.z }; layout(); }
    else if (act.k === 'brush') { act.moved = true; const x = Math.min(act.x, e.clientX), y = Math.min(act.y, e.clientY), w = Math.abs(dx), h = Math.abs(dy); Object.assign(brush.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); brush.hidden = false; act.hit = [...E.values()].filter((q) => { const l = cam.x + q.x * cam.z, t = cam.y + q.y * cam.z; return l < x + w && l + W * cam.z > x && t < y + h && t + q.h * cam.z > y; }).map((q) => q.id); }
  });
  let eat = false; const up = (e) => {
    ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; root.classList.remove('grab'); const a = act; act = null; brush.hidden = true; if (!a || e.type === 'pointercancel') return;
    if (a.k === 'move' && a.moved) { eat = true; setTimeout(() => { eat = false; }, 0); for (const [q] of a.all) store.move(q.id, q.at); return; }
    if (a.k === 'brush') { if (a.moved) select(a.hit, a.add); else if (!a.add) select([]); return; }
    if (a.on && !(a.k === 'click' && String(getSelection()))) select([a.on.id], e.shiftKey);
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('click', (e) => { if (eat) { e.stopPropagation(); e.preventDefault(); } }, true);
  world.addEventListener('dblclick', (e) => { const q = elOf(e.target); if (q && e.target.closest('.tx') && !e.target.closest('a, textarea')) { getSelection().removeAllRanges(); return edit(q); } if (q && !e.target.closest('.sc-ctl, .tx') && !(e.target.closest('.stage') && q.f.kind === '3d')) flyTo(q.id); });
  head.addEventListener('click', () => select([...E.keys()]));

  /* ---- board → agent ---- */
  const view = { touched: [] }; let timer = 0;
  const faults = () => [...E.values()].flatMap((e) => e.errs.map((x) => address(e.id) + ': ' + x));
  const looking = () => [...E.values()].map((e) => { const t = cam.y + e.y * cam.z, b = t + e.h * cam.z, l = cam.x + e.x * cam.z, r = l + W * cam.z; return [e.id, Math.max(0, Math.min(b, root.clientHeight) - Math.max(t, 0)) * Math.max(0, Math.min(r, root.clientWidth) - Math.max(l, 0))]; }).filter((x) => x[1] > 6e3).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
  const say = () => { clearTimeout(timer); timer = setTimeout(() => { if (!boardId) return; const q = String(getSelection()), n = q && getSelection().anchorNode, on = n && elOf(n.nodeType === 1 ? n : n.parentElement);
    store.report({ looking: looking().map(address), selected: [...picked].map(address), quote: on ? { in: address(on.id), text: q.slice(0, 400) } : null, touched: view.touched, errors: faults().slice(0, 8) }); }, 400); };
  function touch(id, what) { if (!what) return; const k = id + ': ' + what.split('=')[0], last = view.touched[view.touched.length - 1]; if (last === id + ': ' + what || (last && what.includes('=') && last.startsWith(k + '='))) view.touched.pop(); view.touched.push(id + ': ' + what); view.touched = view.touched.slice(-6); say(); }
  APERIO.onTouch = (uid, name) => touch(uid.split('~')[0], name);
  world.addEventListener('input', (e) => { const q = elOf(e.target), w = e.target.closest('.at-slider'); if (q && w) touch(q.id, w.querySelector('.at-row').firstChild.textContent.trim() + ' = ' + e.target.value); });
  world.addEventListener('click', (e) => { const q = elOf(e.target), b = e.target.closest('.seg button'); if (q && b) touch(q.id, b.textContent.trim()); });
  document.addEventListener('selectionchange', say);

  /* ---- one state of the folder in, one state of the person out; how they travel is the wire's business ---- */
  function reset(id) { gen.n++; line = Promise.resolve(); for (const k of [...E.keys()]) drop(k); board = { title: '', route: [] }; boardId = id; picked.clear(); view.touched = []; before = null; }
  function sync(s) {   // s: { id, prefix, src, files: [[id, src]], places, cam, live }
    const opening = s.id !== boardId, bare = !opening && !E.size; if (opening) { reset(s.id); places = s.places || {}; } prefix = s.prefix; board = parseBoard(s.src);
    const have = new Set(s.files.map((x) => x[0])); for (const k of [...E.keys()]) if (!have.has(k)) drop(k);
    const p = take(s.files, s.live); layout(); if (opening) { if (s.cam && !s.live) { Object.assign(cam, s.cam); paint(); } else requestAnimationFrame(() => start(0)); } else if (bare && E.size) requestAnimationFrame(() => start(0)); return p.then(soon);
  }
  new ResizeObserver(() => { fitWords(); layout(); }).observe(root); fitWords(); paint();
  window.APERIO_BOARD = { sync, say, words: (b) => { side = b; fitWords(); layout(); }, E, cam, view, select, flyAll, flyTo, looking, errors: () => faults() };
  store.connect(window.APERIO_BOARD);
})();
