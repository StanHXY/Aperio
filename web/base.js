/* concept-widget base.js — shared helpers. Copy this file into the widget folder (don't retype it) and load it before the
   widget's own script (a script tag with src="base.js"), then  const { el, showTip, ... } = CW; CW.init();
   It expects the card <section class="w" id="w"> and the tooltip <div class="tip" id="tip"> from skeleton.html.

   el(tag, attrs, parent)              create an SVG element
   svgPoint(svg, event)                pointer position in the svg's viewBox units
   mi mn mo frac par norm abs sub M num  MathML string builders; fences don't stretch around one-line content; num(-0.5) is one token
   heat(v, vmax, warn)                 magnitude → lilac (or orange) with opacity, for matrix cells
   showTip(event, { what, ans, deriv: [[lhs, rhs]], facts: [[k, v]], status, bad, meta, outside }) · hideTip()
                                       outside: an element the tooltip must not cover (e.g. the screen); it then sits below it
                                       tooltip in reading order: what → answer → derivation (MathML, aligned at =) → status → meta
   focusMarks(svg, marks, onSet)       add .hl to marks whose index is in onSet, .focus on the svg (CSS dims the rest)
   animNum(id, to, fmt)                count a number to its new value
   measureScreen(svg, screen, bw, bh, pad = 15, minH = 40) → { W, H, sc }
                                       set the svg viewBox to the screen's px size; sc = px per data unit fitting bw × bh
   zoomPan(svg, () => G, redraw, { zin, zout, val, reset }, zmax) → { Z, zoomAt, reset, sync, dragging }
                                       lay out at zoom 1 in px, then draw points through Z.x(x), Z.y(y) and lengths through Z.k;
                                       any orientation; drag pans only when zoomed in, so drags at 1× reach your own handles
   segment(segEl, onPick)              wire a .seg control (buttons with data-v)
   init()                              slider fills, segmented-control thumbs, resize handling; call once

   Atoms: building blocks with the look built in and no layout. Positions are px in the svg (pass Z.x(...) etc. under zoom).
   C                                   palette: C.lilac C.orange C.gray C.white C.blue C.ink C.ink2 C.ink3; C.series = the order
                                       lilac → orange → gray → white → blue (plot lines without a color take it in turn)
   label(svg, x, y, 'W_{Q}', o)        text with sub/superscripts (_x _{..} ^x ^{..}; q_norm stays literal), \frac{a}{b}, \sqrt{a} and signs such as \sigma; o: { size, anchor, base, color, italic, mono, weight, raw,
                                       plate (a dark backing so it reads on top of cells or lines) }
   labelAt(svg, [[x, y, anchor], …], text, o)   a label that moves with the data: the first candidate spot that stays inside the
                                       svg and clear of other labels and the zoom buttons; returns null (label skipped, keep it
                                       in the hover) if none fits, unless o.force. Draw fixed labels first and moving ones last
   labelIn(svg, x, y, text, maxWidth, o)   draw a label only if it fits in maxWidth px (semantic zoom: names appear as you zoom in)
   matrix(svg, { x, y, rows, cols, cell | cw, ch, gap, value(i, j), vmax, color (hex or (i, j, v) → css),
                 name: 'Q', shape: '10×128', eq: 'Q = XW_{Q}', rowLabels, colLabels, tip(i, j) → tooltip payload,
                 blocks: [br, bc] + blockGap (tiles), ghost(i, j) → true for a dashed empty cell, cellText(i, j) → number shown
                 in the cell, onClick(i, j) })   under zoom, pass x: Z.x(x0), y: Z.y(y0), cell: c * Z.k
       → { g, x, y, w, h, cells[i][j], center(i, j), box(r0, r1, c0, c1), light({ rows: [r0, r1], cols: [c0, c1], dim }), clear() }
                                       a tensor as cells (magnitude → opacity of its color), labeled the way the field writes it;
                                       light() picks out the rows/cols/block taking part in the current step and dims the rest
   contour(svg, f(x, y), { xr, yr, X, Y, levels, n, color })   iso-lines of a 2D field (loss surfaces, potentials)
   draggable(svgEl, (x, y) => …)       make a mark draggable (start points, positions); it never triggers a pan
   fitInto(g, { x, y, w, h }, { pad, maxScale, align })   scale an already drawn group to fit a box (e.g. a block's insides)
   op(svg, cx, cy, 'W_{Q}', '7168×128', { w, h })   an operator: a framed symbol with its shape
   arrow(svg, x1, y1, x2, y2, { color, width, bend, dash, label })
   vector(svg, ox, oy, angle, len, { color, label, dash })   angle in radians, counter-clockwise from +x as in math
   arc(svg, cx, cy, r, a0, a1, { color, fill, label })       the angle a0 → a1; fill shades the sector
   plot(svg, { x, y, w, h, xr, yr, logX, logY, xTicks, yTicks, xLabel, yLabel, fmt })
       → { g, X(v), Y(v), line(points, { color, width, dash }), dot(x, y, o), vline(x, { color, label }), hline(y, o) }
   slider(div, { label, min, max, step, value, fmt, onInput }) → { input, get(), set(v) }
   seg(div, { label, options: [[value, text], …], value, onPick }) → { set(v) }
   stepper(div, { label, n, value, onStep(i), play, ms, fmt }) → { set(i), get() }   back, slider, next and play; playing only moves the control
   build(div, { captions: ['…', …], value, onStep(i, from, instant) }) → { set(i), get(), n }
                                       the build-up: ◀ ● ● ○ ▶ and one caption line; step i draws the scene with the first i+1 things in it
   legend(div, [[color, text, 'box' | 'line' | 'dash' | 'ring'], …]) */
const CW = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const svgPoint = (svg, e) => { const b = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal; return { x: vb.x + (e.clientX - b.left) * vb.width / b.width, y: vb.y + (e.clientY - b.top) * vb.height / b.height }; };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const card = () => document.getElementById('w'), tipEl = () => document.getElementById('tip');

  /* MathML builders: native browser math, no library */
  const mi = (s) => '<mi>' + s + '</mi>', mn = (s) => '<mn>' + s + '</mn>', mo = (s) => '<mo>' + s + '</mo>';
  const frac = (a, b) => '<mfrac><mrow>' + a + '</mrow><mrow>' + b + '</mrow></mfrac>';
  /* fences stretch only around a fraction; around one-line content they could jump to a 2× size variant  */
  const fence = (l, r, x) => { const s = x.includes('<mfrac') ? '' : ' stretchy="false"'; return '<mrow><mo' + s + '>' + l + '</mo>' + x + '<mo' + s + '>' + r + '</mo></mrow>'; };
  const par = (x) => fence('(', ')', x), norm = (x) => fence('‖', '‖', x), abs = (x) => fence('|', '|', x);
  const sub = (a, b) => '<msub><mi>' + a + '</mi><mtext>' + b + '</mtext></msub>';
  const M = (x) => '<math>' + x + '</math>';
  const num = (v, d = 3) => mn((v < 0 ? '−' : '') + Math.abs(v).toFixed(d)); // a negative number is one token

  /* magnitude → opacity of the accent (or of orange for a problem) */
  const heat = (v, vmax, warn) => 'rgba(' + (warn ? '255,165,61' : '179,166,255') + ',' + (0.08 + 0.92 * Math.min(1, Math.abs(v) / vmax)).toFixed(3) + ')';

  /* tooltip: what → answer → derivation (aligned at =) → status → meta */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // p = { what, ans (html), deriv: [[lhs, rhs] MathML], facts: [[k, v]], status, bad, meta, outside }
  // outside: an element (usually the screen) the tooltip must not cover; it then sits just below it (or above, if no room)
  /* plain text with $formula$ in it */
  const rich = (s) => String(s).split(/(\$[^$]+\$)/).map((t, i) => (i % 2 && window.KATEX_RENDER ? window.KATEX_RENDER(t) : esc(t))).join('');
  /* what a control is called and the value it stands at: k_j and $k_j$ look as they do in the picture */
  const named = (s) => String(s).split(/(\$[^$]+\$)/).map((t, i) => (i % 2 ? rich(t) : esc(t).replace(/(?<![\p{L}\p{N}])(\p{L})([_^])(?:\{([^{}]*)\}|([\p{L}\p{N}])(?![\p{L}\p{N}]))/gu, (_, a, k, b, c) => `${a}<${k === '_' ? 'sub' : 'sup'}>${b ?? c}</${k === '_' ? 'sub' : 'sup'}>`))).join('');
  function showTip(e, p) {
    let h = p.what == null ? '' : '<div class="what">' + rich(p.what) + '</div>';
    if (p.ans) h += '<div class="big">' + p.ans + '</div>';
    if (p.deriv) h += '<div class="deriv">' + p.deriv.map(([l, r]) => '<span>' + (l ? M(l) : '') + '</span><span>' + M(r) + '</span>').join('') + '</div>';
    if (p.facts) h += '<div class="facts">' + p.facts.map(([k, v]) => '<span>' + rich(k) + '</span><span>' + rich(v) + '</span>').join('') + '</div>';
    if (p.status) h += '<div class="status' + (p.bad ? ' bad' : '') + '">' + esc(p.status) + '</div>';
    if (p.meta) h += '<div class="meta">' + esc(p.meta) + '</div>';
    const tip = tipEl(), W = p.within && p.within.getBoundingClientRect(); tip.innerHTML = h; tip.classList.toggle('brief', !!W); tip.style.maxWidth = W ? Math.max(180, W.width) + 'px' : '';
    const cb = card().getBoundingClientRect(); tip.classList.add('on');
    let x = e.clientX - cb.left + 16, y = e.clientY - cb.top + 16;
    if (x + tip.offsetWidth > cb.width - 8) x = e.clientX - cb.left - tip.offsetWidth - 16;
    if (p.outside) {   // below the view, else above, else beside it, else by the pointer
      const r = p.outside.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      const L = r.left - cb.left, R = r.right - cb.left, T = r.top - cb.top, B = r.bottom - cb.top;
      const px = Math.min(Math.max(8, e.clientX - cb.left - 24), cb.width - tw - 8), py = Math.min(Math.max(8, e.clientY - cb.top - 24), cb.height - th - 8);
      if (B + 8 + th <= cb.height - 8) { x = px; y = B + 8; }
      else if (T - 8 - th >= 8) { x = px; y = T - 8 - th; }
      else if (R + 8 + tw <= cb.width - 8) { x = R + 8; y = py; }
      else if (L - 8 - tw >= 8) { x = L - 8 - tw; y = py; }
      else { y = Math.min(e.clientY - cb.top + 16, cb.height - th - 8); }
    } else if (y + tip.offsetHeight > cb.height - 8) y = e.clientY - cb.top - tip.offsetHeight - 16;
    if (W) x = Math.min(x, W.right - cb.left - tip.offsetWidth);
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  const hideTip = () => { const t = tipEl(); if (t) t.classList.remove('on'); };

  /* highlight: .focus on the svg and .hl on the focused marks; CSS makes them glow and dims the rest */
  function focusMarks(svg, marks, on) { svg.classList.toggle('focus', on.size > 0); marks.forEach((m, i) => m.classList.toggle('hl', on.has(i))); }


  const numState = {};
  function animNum(id, to, fmt) { // numbers count to their new value
    const node = document.getElementById(id), from = numState[id] ?? to; numState[id] = to;
    if (reduce || from === to) { node.textContent = fmt(to); return; }
    const start = performance.now();
    const step = (now) => { const p = Math.min(1, (now - start) / 420), k = 1 - Math.pow(1 - p, 3); node.textContent = fmt(from + (to - from) * k); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* slider fill: call after every value change */
  const fillRange = (r) => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%');

  /* a view that fills its screen: viewBox = the screen's size in px, so text stays real size; sc = px per data unit that fits
     bw × bh (data units) with padding. minH lets short strips through. */
  function measureScreen(svg, screen, bw, bh, pad = 15, minH = 40) {
    const r = screen.getBoundingClientRect(), W = Math.max(120, Math.round(r.width)), H = Math.max(minH, Math.round(r.height));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    return { W, H, sc: Math.min((H - 2 * pad) / bh, (W - 2 * pad) / bw) };
  }

  /* zoom and pan, in screen px, any orientation. Lay the view out once at zoom 1 in the screen's px (measureScreen sets the
     viewBox to them), then draw every point through Z.x(x), Z.y(y) and every length through Z.k. Redraw from scratch, so lines
     stay thin; keep label font sizes fixed and hide labels that don't fit at the current zoom (they appear as you zoom in).
     g() returns the current { W, H }. Drag pans; after one click on the view, plain wheel zooms around the pointer, and leaving
     the view gives the wheel back to the note (⌘/Ctrl + wheel and pinch zoom any time); double-click resets. Unused wheel
     events pass on to the page, and the plugin forwards them to a canvas. Hover handlers skip while zp.dragging(). */
  function zoomPan(svg, g, redraw, ui = {}, zmax = 12) {
    const Z = { k: 1, tx: 0, ty: 0, x: (x) => Z.tx + x * Z.k, y: (y) => Z.ty + y * Z.k };
    const clamp = () => { const { W, H } = g(); Z.tx = Math.min(0, Math.max(W - W * Z.k, Z.tx)); Z.ty = Math.min(0, Math.max(H - H * Z.k, Z.ty)); };
    const sync = () => { clamp(); redraw(); if (ui.val) ui.val.textContent = Z.k.toFixed(1) + '×'; if (ui.reset) ui.reset.hidden = Z.k < 1.01; svg.style.touchAction = Z.k > 1.01 ? 'none' : 'pan-y'; };
    const zoomAt = (px, py, f) => { const k = Math.min(zmax, Math.max(1, Z.k * f)); Z.tx = px - (px - Z.tx) * k / Z.k; Z.ty = py - (py - Z.ty) * k / Z.k; Z.k = k; sync(); };
    const reset = () => { Z.k = 1; Z.tx = 0; Z.ty = 0; sync(); };
    if (ui.zin) ui.zin.addEventListener('click', () => { const { W, H } = g(); zoomAt(W / 2, H / 2, 1.6); });
    if (ui.zout) ui.zout.addEventListener('click', () => { const { W, H } = g(); zoomAt(W / 2, H / 2, 1 / 1.6); });
    if (ui.reset) ui.reset.addEventListener('click', reset);
    svg.addEventListener('dblclick', reset);
    let active = false; const host = svg.parentElement;
    const setActive = (on) => { active = on; host.classList.toggle('on', on); };
    host.addEventListener('pointerleave', () => setActive(false));
    svg.addEventListener('wheel', (e) => { if (!(active || e.ctrlKey || e.metaKey)) return; e.preventDefault(); const p = svgPoint(svg, e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); }, { passive: false });
    const ptrs = new Map(); let drag = null, pinch = null;
    const unit = () => { const b = svg.getBoundingClientRect(); return svg.viewBox.baseVal.width / (b.width || 1); };   // svg units per client px
    svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.pointerType === 'mouse') setActive(true);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, tx: Z.tx, ty: Z.ty, moved: false };
      else if (ptrs.size === 2) { drag = null; const [a, c] = [...ptrs.values()]; pinch = Math.hypot(a[0] - c[0], a[1] - c[1]); }
    });
    svg.addEventListener('pointermove', (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && ptrs.size === 2) { const [a, c] = [...ptrs.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]); const m = svgPoint(svg, { clientX: (a[0] + c[0]) / 2, clientY: (a[1] + c[1]) / 2 }); zoomAt(m.x, m.y, d / pinch); pinch = d; return; }
      if (!drag || Z.k <= 1.001) return;          // at 1× there is nothing to pan; let the drag reach handles and the page
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) <= 3) return;
      if (!drag.moved) { drag.moved = true; svg.classList.add('dragging'); svg.setPointerCapture(e.pointerId); hideTip(); }
      const u = unit(); Z.tx = drag.tx + dx * u; Z.ty = drag.ty + dy * u; sync();
    });
    const end = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) { drag = null; svg.classList.remove('dragging'); } };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    return { Z, zoomAt, reset, sync, dragging: () => !!(drag && drag.moved) || !!pinch };
  }

  /* SVG text in fixed-viewBox charts shrinks with the chart on phones: scale it back up (CSS uses var(--fs)) */
  function fitText() { document.querySelectorAll('.sheet svg').forEach((sv) => { const w = sv.getBoundingClientRect().width || 640; sv.style.setProperty('--fs', Math.min(1.9, Math.max(1, sv.viewBox.baseVal.width / w)).toFixed(2)); }); }

  function placeThumbs(instant) { // slide on click; snap on resize (an overshooting spring would poke out of the control)
    document.querySelectorAll('.seg').forEach((seg) => {
      const on = seg.querySelector('button[aria-pressed="true"]'), t = seg.querySelector('.thumb');
      if (!on || !t) return;
      if (instant) t.style.transition = 'none';
      t.style.width = on.offsetWidth + 'px'; t.style.transform = 'translateX(' + on.offsetLeft + 'px)';
      if (instant) { t.offsetWidth; t.style.transition = ''; }
    });
  }

  /* a segmented control: <div class="seg"><button data-v="a" aria-pressed="true">…</button>…</div>; onPick(value) */
  function segment(seg, onPick) {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      placeThumbs(); onPick(b.dataset.v);
    });
  }

  /* call once after the markup exists: slider fills, segmented thumbs, resize handling */
  function init() {
    document.querySelectorAll('input[type="range"]').forEach((r) => { fillRange(r); r.addEventListener('input', () => fillRange(r)); });
    document.querySelectorAll('.seg').forEach((seg) => { if (seg.querySelector('.thumb')) return; const t = document.createElement('span'); t.className = 'thumb'; t.setAttribute('aria-hidden', 'true'); seg.prepend(t); });
    let lastW = 0, lastH = 0;
    new ResizeObserver(() => { const r = card().getBoundingClientRect(); if (Math.abs(r.width - lastW) > 1 || Math.abs(r.height - lastH) > 1) { lastW = r.width; lastH = r.height; placeThumbs(true); fitText(); } }).observe(card());
    requestAnimationFrame(() => placeThumbs(true));
  }


  /* ---------------- atoms: building blocks with the look built in; no layout ---------------- */
  const C = { lilac: '#b3a6ff', orange: '#ffa53d', blue: '#8fc7ff', white: '#e6e8f2', gray: '#8a8d99', dim: '#71747f', ink: '#eef0f8', ink2: 'rgba(238,240,248,.6)', ink3: 'rgba(238,240,248,.2)' };
  C.series = [C.lilac, C.orange, C.gray, C.white, C.blue];   // the palette order; plot lines take it by default
  const g_ = (parent, cls) => el('g', cls ? { class: cls } : {}, parent);
  const h_ = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
  const hexA = (hex, a) => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`; };

  const signs = new Map(), signOf = (n) => { if (!signs.has(n)) { let c = { left: '\u200b', right: '\u200b', quad: '\u2003', qquad: '\u2003\u2003' }[n] || ''; if (!c) try { const d = document.createElement('div'); window.katex.render('\\' + n, d, { output: 'html' }); c = d.textContent; } catch (e) { /* not a sign */ } signs.set(n, c || '\\' + n); } return signs.get(n); };   // \partial, \top, \sigma: written as what they stand for
  /* a label written like a formula in the words: its $…$, the blanks between its signs and the kinds of letters mean the same here; \u0002…\u0003 is bold */
  const OVER = { tilde: '\u02dc', hat: '\u02c6', bar: '\u02c9', vec: '\u2192', dot: '\u02d9' };   // the sign over a letter, as in \tilde{q}. A sign of its own, set in its middle: what is made to go on top of a letter lands beside it in some fonts
  const plainly = (s) => s.replace(/\$([^$\n]+)\$/g, (all, m) => (/[\\_^]|^[A-Za-z]$/.test(m) || !/^\d/.test(m) ? m : all)).replace(/\\?(?:mathbf|boldsymbol|bm)\{([^{}]*)\}/g, '\u0002$1\u0003').replace(/\\(?:text|mathrm|mathit|mathcal|operatorname)\{([^{}]*)\}/g, '$1').replace(/\\[;:, ]/g, ' ').replace(/\\!/g, '');
  const FRAC = /(?:\\f|\f)rac\{([^{}]*)\}\{([^{}]*)\}/g, ROOT = /\\?sqrt\{([^{}]*)\}/g;
  const plain = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'), size_ = (t) => parseFloat(t.style.fontSize || t.getAttribute('font-size') || getComputedStyle(t).fontSize) || 12;
  /* whose words are changed later, by textContent like everywhere, stays written like a formula */
  const speaks = (t, says) => Object.defineProperty(t, 'textContent', { configurable: true, get: () => plain.get.call(t), set: (s) => { s = s == null ? '' : String(s); if (t.of === s && t.kids === t.childNodes.length) return; says(s); t.kids = t.childNodes.length; } });
  const elem = (tag, a, p) => { const e = el(tag, a, p); return tag === 'text' ? speaks(e, (s) => { if (/[\\_^$]/.test(s)) return typeset(e, s, size_(e), {}); e.style.whiteSpace = ''; e.of = s; plain.set.call(e, s); }) : e; };
  function label(parent, x, y, s, o = {}) {
    const size = o.size || 12;
    const t = el('text', { x, y, 'text-anchor': o.anchor || 'start', 'dominant-baseline': o.base || 'auto', class: 'at-label' + (o.cls ? ' ' + o.cls : '') }, parent);
    t.style.fontSize = size + 'px';
    if (o.color) t.style.fill = o.color;
    if (o.weight) t.style.fontWeight = o.weight;
    if (o.mono) t.style.fontFamily = 'var(--mono)';
    let plate = null; const write = (s) => { typeset(t, s, size, o); if (!o.plate) return; const b = t.getBBox(); plate = plate || parent.insertBefore(el('rect', { rx: 3, class: 'at-plate' }), t); for (const [k, v] of Object.entries({ x: b.x - 3, y: b.y - 1, width: b.width + 6, height: b.height + 2 })) plate.setAttribute(k, v); };
    write(String(s)); return speaks(t, write);
  }
  function typeset(t, s, size, o) {
    t.of = s; t.replaceChildren(); if (!o.raw && /[$\\]|mathbf\{/.test(s)) s = plainly(s);
    /* everything is one line of tspans in one <text>, each placed from where the last one ended, so the label stays a thing that can be moved, measured and pointed at whole */
    const wide = !o.raw && (/rac\{|sqrt\{|\\(?:tilde|hat|bar|vec|dot)(?![A-Za-z])/.test(s) || (/_/.test(s) && /\^/.test(s)));   // only what stands over or under something has to know how wide it is, and asking lays out the whole page
    let off = 0, pen = 0, skip = 0, bold = false; const shift = (d) => { skip += d; pen += d; };
    const put = (txt, sz, y, k = '') => { const ts = el('tspan', { dy: (y - off).toFixed(2) }, t); if (skip) ts.setAttribute('dx', skip.toFixed(2)); off = y; skip = 0; if (sz !== size) ts.style.fontSize = sz + 'px'; if (o.italic && !k) ts.style.fontStyle = 'italic'; if (bold) ts.style.fontWeight = 600; ts.textContent = txt; if (wide) pen += ts.getComputedTextLength(); return ts; };
    const rule = (w, sz, y) => { const x = pen, ts = put('—', sz, y, '-'); ts.setAttribute('lengthAdjust', 'spacingAndGlyphs'); ts.setAttribute('textLength', w.toFixed(2)); pen = x + w; };   // a dash as long as it has to be
    const group = (s, i) => { const sign = /^\\[A-Za-z]+/.exec(s.slice(i, i + 24)); if (sign) return [sign[0], i + sign[0].length]; if (s[i] !== '{') return [s[i] || '', i + 1]; let d = 0, j = i; for (; j < s.length; j++) if (s[j] === '{') d++; else if (s[j] === '}' && !--d) break; return [s.slice(i + 1, j), j + 1]; };
    const flat = (s) => { let r = s; do { s = r; r = s.replace(FRAC, '$1/$2').replace(ROOT, '√$1'); } while (r !== s); return r; };
    const write = (s, sz, y) => {
      let i = 0, buf = '', script = null; const flush = () => { if (buf) { put(buf, sz, y); buf = ''; } };
      while (i < s.length) {
        const c = s[i]; if (c === '\u0002' || c === '\u0003') { flush(); bold = c === '\u0002'; i++; continue; } const made = o.raw ? null : /^(?:(?:\\f|\f)rac|\\?sqrt)(?=\{)/.exec(s.slice(i, i + 6));
        if (made) {
          flush(); let a, b; [a, i] = group(s, i + made[0].length); const n = t.childNodes.length, x = pen;
          if (made[0].endsWith('sqrt')) { put('√', sz, y); const x = pen; write(a, sz, y); const w = pen - x; shift(-w); rule(w, sz, y - sz * .44); continue; }
          [b, i] = group(s, i); const q = sz * .84, high = /\frac|\\frac/;   // one part above the other, on the height of the minus sign; the bar comes first, since the label begins where its first sign does
          rule(1, sz, y); const na = t.childNodes.length, xa = pen; write(a, q, y - sz * (high.test(a) ? 1.02 : /_/.test(a) ? .76 : .6)); const wa = pen - xa, nb = t.childNodes.length, xb = pen; write(b, q, y + sz * (high.test(b) ? .98 : /\^/.test(b) ? .6 : .48));
          const wb = pen - xb, w = Math.max(wa, wb) + sz * .3, move = (n, d) => { const e = t.childNodes[n]; if (e) e.setAttribute('dx', (+(e.getAttribute('dx') || 0) + d).toFixed(2)); }; t.childNodes[n].setAttribute('textLength', w.toFixed(2)); move(na, -(w + wa) / 2); move(nb, -(wa + wb) / 2); pen = x + (w + wb) / 2; shift((w - wb) / 2);
          continue;
        }
        const over = o.raw ? null : /^\\(tilde|hat|bar|vec|dot)(?![A-Za-z]) */.exec(s.slice(i, i + 12));
        if (over) {
          flush(); let a; [a, i] = group(s, i + over[0].length); const x = pen; write(a, sz, y); const w = pen - x, vec = over[1] === 'vec', m = put(OVER[over[1]], vec ? sz * .6 : sz, y - sz * ((vec ? .66 : 0) + (/[A-Zbdfhklt]|^\\/.test(a) ? .2 : 0)), '-'), wm = pen - x - w;
          m.setAttribute('dx', (+(m.getAttribute('dx') || 0) - (w + wm) / 2).toFixed(2)); pen = x + (w + wm) / 2; shift((w - wm) / 2); continue;
        }
        const sign = o.raw ? null : /^\\([A-Za-z]+) ?/.exec(s.slice(i, i + 24)); if (sign) { const g = signOf(sign[1]); buf += g + (sign[0].endsWith(' ') && /[·×⊙±≤≥≈≠∈→←⋅∗]/.test(g) ? ' ' : ''); i += sign[0].length; continue; }
        // _x / ^x only before a non-letter (W_Q, x_t^2); q_norm and d_model stay literal; use _{..} for longer scripts; o.raw skips this
        if (!o.raw && (c === '_' || c === '^') && i + 1 < s.length && s[i + 1] !== ' ' && (/[{\\]/.test(s[i + 1]) || !/[A-Za-z0-9]/.test(s[i + 2] || ''))) { flush(); let a; const both = script && script.at === i && script.c !== c ? script : null, x = both ? both.x : pen; [a, i] = group(s, i + 1); if (both) shift(x - pen);   // one above and one below: both stand right behind the sign
          if (a) put(flat(a).replace(/[\u0002\u0003]/g, '').replace(/\\([A-Za-z]+) ?/g, (_, n) => signOf(n)), sz * .72, y + sz * (c === '_' ? .3 : -.42), c); if (both && pen < both.end) shift(both.end - pen); script = { at: i, c, x, end: pen }; }
        else { buf += c; i++; }
      }
      flush();
    };
    t.style.whiteSpace = ''; if (!o.raw && /(?:rac|sqrt)\{/.test(s)) { t.style.whiteSpace = 'pre'; s = s.replace(/\s*[ \n]\s*/g, ' '); }   // a blank before a fraction counts from the start
    write(s, size, 0);
  }

  /* labelAt(svg, [[x, y, anchor?], …], 'text', o): place a label at the first candidate spot that overlaps no other label
     already in the svg; for labels that move with the data (vector tips, moving markers) */
  function labelAt(parent, spots, s, o = {}) {
    const svg = parent.ownerSVGElement || parent, S = svg.getBoundingClientRect();
    const host = svg.parentElement, others = [...svg.querySelectorAll('text')].map((t) => t.getBoundingClientRect())
      .concat(host ? [...host.querySelectorAll('button')].map((b) => b.getBoundingClientRect()) : []);
    const hit = (r) => r.left < S.left || r.right > S.right || r.top < S.top || r.bottom > S.bottom ||
      others.some((b) => Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1);
    for (const [x, y, anchor] of spots) {
      const t = label(parent, x, y, s, Object.assign({}, o, anchor ? { anchor } : {}));
      if (!hit(t.getBoundingClientRect())) return t;
      const pl = t.previousSibling; if (pl && pl.classList && pl.classList.contains('at-plate')) pl.remove();
      t.remove();
    }
    return o.force ? label(parent, spots[0][0], spots[0][1], s, Object.assign({}, o, spots[0][2] ? { anchor: spots[0][2] } : {})) : null;
  }

  /* labelIn(svg, x, y, text, maxWidth, o): draw the label only if it fits in maxWidth px (e.g. the width of the block it names,
     times Z.k under zoom); otherwise draw nothing and return null. Labels then appear as the learner zooms in. */
  function labelIn(parent, x, y, s, maxWidth, o = {}) {
    const t = label(parent, x, y, s, o);
    if (t.getComputedTextLength() > maxWidth) { const pl = t.previousSibling; if (pl && pl.classList && pl.classList.contains('at-plate')) pl.remove(); t.remove(); return null; }
    return t;
  }

  function matrix(parent, o) {
    const g = g_(parent, 'at-mx'), cw = o.cw || o.cell || 10, ch = o.ch || o.cell || 10, gap = o.gap ?? 1;
    const vmax = o.vmax || 1, base = o.color || C.lilac, ls = o.labelSize || 11;
    const [br, bc] = o.blocks || [0, 0], bg = o.blockGap ?? 4;               // extra gap every br rows / bc cols
    const X = (j) => o.x + j * cw + (bc ? Math.floor(j / bc) * bg : 0), Y = (i) => o.y + i * ch + (br ? Math.floor(i / br) * bg : 0);
    const w = X(o.cols - 1) + cw - o.x, h = Y(o.rows - 1) + ch - o.y, cells = [];
    const fillOf = (i, j) => { const v = o.value ? o.value(i, j) : vmax; if (typeof base === 'function') return base(i, j, v); return hexA(base, 0.12 + 0.88 * Math.min(1, Math.abs(v) / vmax)); };
    for (let i = 0; i < o.rows; i++) {
      const row = [];
      for (let j = 0; j < o.cols; j++) {
        const ghost = o.ghost && o.ghost(i, j);
        const r = el('rect', { x: X(j), y: Y(i), width: Math.max(0.5, cw - gap), height: Math.max(0.5, ch - gap), class: 'at-cell' + (ghost ? ' at-ghost' : '') }, g);
        if (!ghost) r.setAttribute('fill', fillOf(i, j));
        if (o.cellText) { const t = o.cellText(i, j); if (t != null && t !== '') label(g, X(j) + (cw - gap) / 2, Y(i) + (ch - gap) / 2, t, { size: Math.min(ls, ch * 0.42), anchor: 'middle', base: 'middle', mono: true, color: C.ink }); }
        if (o.tip) { r.addEventListener('pointermove', (e) => showTip(e, o.tip(i, j))); r.addEventListener('pointerleave', hideTip); }
        if (o.onClick) { r.style.cursor = 'pointer'; r.addEventListener('click', () => o.onClick(i, j)); }
        row.push(r);
      }
      cells.push(row);
    }
    const top = o.colLabels ? Math.max(...o.colLabels.map((s) => String(s).length)) * ls * 0.55 + 10 : 8;
    if (o.name) label(g, o.x + w / 2, o.y - top, o.name, { size: 15, anchor: 'middle', color: C.ink, italic: true });
    if (o.shape) label(g, o.x + w, o.y + h + ls + 3, o.shape, { size: ls - 1, anchor: 'end', mono: true, cls: 'at-dim' });
    if (o.eq) label(g, o.x + w / 2, o.y + h + (o.shape ? ls * 2 + 8 : ls + 6), o.eq, { size: ls + 1, anchor: 'middle', color: C.ink });
    (o.rowLabels || []).forEach((s, i) => label(g, o.x - 6, Y(i) + ch / 2, s, { size: ls, anchor: 'end', base: 'middle' }));
    (o.colLabels || []).forEach((s, j) => { const cx = X(j) + cw / 2, t = label(g, cx, o.y - 5, s, { size: ls, base: 'middle' }); t.setAttribute('transform', `rotate(-60 ${cx} ${o.y - 5})`); });
    const hl = el('rect', { class: 'at-hl', fill: 'none', visibility: 'hidden' }, g);
    const box = (r0, r1, c0, c1) => ({ x: X(c0), y: Y(r0), w: X(c1) + cw - gap - X(c0), h: Y(r1) + ch - gap - Y(r0) });
    function light(sel = {}) {
      const [r0, r1] = sel.rows || [0, o.rows - 1], [c0, c1] = sel.cols || [0, o.cols - 1];
      cells.forEach((row, i) => row.forEach((c, j) => { c.style.opacity = (i >= r0 && i <= r1 && j >= c0 && j <= c1) ? 1 : (sel.dim ?? 0.22); }));
      const b = box(r0, r1, c0, c1);
      hl.setAttribute('x', b.x - 1.5); hl.setAttribute('y', b.y - 1.5); hl.setAttribute('width', b.w + 3); hl.setAttribute('height', b.h + 3); hl.setAttribute('visibility', 'visible');
    }
    function clear() { cells.forEach((row) => row.forEach((c) => { c.style.opacity = 1; })); hl.setAttribute('visibility', 'hidden'); }
    return { g, x: o.x, y: o.y, w, h, cells, center: (i, j) => [X(j) + cw / 2, Y(i) + ch / 2], box, light, clear };
  }

  /* contour(svg, f(x, y), { xr, yr, X, Y, levels: [...], n = 80, color, width }): iso-lines of a 2D field (marching squares);
     X, Y map data → px (e.g. a plot's X, Y). Returns the <g>. */
  function contour(parent, f, o) {
    const g = g_(parent, 'at-contour'), n = o.n || 80, [x0, x1] = o.xr, [y0, y1] = o.yr, dx = (x1 - x0) / n, dy = (y1 - y0) / n;
    const v = []; for (let i = 0; i <= n; i++) { v.push([]); for (let j = 0; j <= n; j++) v[i].push(f(x0 + i * dx, y0 + j * dy)); }
    for (const L of o.levels) {
      let d = '';
      const P = (i, j, a, b) => { const t = (L - a) / (b - a); return t; };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const a = v[i][j], b = v[i + 1][j], c = v[i + 1][j + 1], e = v[i][j + 1], pts = [];
        const xA = x0 + i * dx, yA = y0 + j * dy;
        if ((a < L) !== (b < L)) pts.push([xA + P(0, 0, a, b) * dx, yA]);
        if ((b < L) !== (c < L)) pts.push([xA + dx, yA + P(0, 0, b, c) * dy]);
        if ((e < L) !== (c < L)) pts.push([xA + P(0, 0, e, c) * dx, yA + dy]);
        if ((a < L) !== (e < L)) pts.push([xA, yA + P(0, 0, a, e) * dy]);
        for (let k = 0; k + 1 < pts.length; k += 2) d += `M${o.X(pts[k][0]).toFixed(1)} ${o.Y(pts[k][1]).toFixed(1)}L${o.X(pts[k + 1][0]).toFixed(1)} ${o.Y(pts[k + 1][1]).toFixed(1)}`;
      }
      if (d) el('path', { d, fill: 'none', stroke: o.color || 'rgba(238,240,248,.16)', 'stroke-width': o.width || 1 }, g);
    }
    return g;
  }

  /* draggable(el, (x, y) => …): drag an svg element; the callback gets the pointer in svg viewBox units. The drag doesn't pan.
     The drag lives on the svg, so the callback may redraw everything (svg.innerHTML = '') and recreate the handle. */
  function draggable(node, onDrag) {
    const svg = node.ownerSVGElement || node, frame = node.closest && node.closest('[data-inside]'); node.classList.add('handle');   // inside a place, the pointer is where it is in there
    node.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault(); svg.setPointerCapture(e.pointerId); hideTip();
      const id = e.pointerId;
      const move = (ev) => { if (ev.pointerId !== id) return; const p = frame ? new DOMPoint(ev.clientX, ev.clientY).matrixTransform(frame.getScreenCTM().inverse()) : svgPoint(svg, ev); onDrag(p.x, p.y, ev); };
      const up = (ev) => { if (ev.pointerId !== id) return; for (const [t, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) svg.removeEventListener(t, f);
        const eat = (c) => { c.stopPropagation(); }; svg.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => svg.removeEventListener('click', eat, true), 0); };   // letting go of it is not a click on the picture
      svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    });
    return node;
  }

  /* fitInto(g, { x, y, w, h }, { pad = 8, maxScale = 1, align = 'center' }): scale and move an already drawn group so it fits the
     box; use it when a block's contents are drawn at their natural size and the block's space comes from the layout */
  function fitInto(g, box, o = {}) {
    g.removeAttribute('transform');
    const b = g.getBBox(), pad = o.pad ?? 8;
    if (!b.width || !b.height) return 1;
    const k = Math.min(o.maxScale ?? 1, (box.w - 2 * pad) / b.width, (box.h - 2 * pad) / b.height);
    const tx = box.x + pad + ((box.w - 2 * pad) - b.width * k) * (o.align === 'start' ? 0 : 0.5) - b.x * k;
    const ty = box.y + pad + ((box.h - 2 * pad) - b.height * k) / 2 - b.y * k;
    g.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${k.toFixed(4)})`);
    return k;
  }

  function op(parent, cx, cy, name, shape, o = {}) {
    const g = g_(parent, 'at-op'), w = o.w || 64, h = o.h || (shape ? 40 : 28);
    el('rect', { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: 6, class: 'at-op-box' }, g);
    label(g, cx, cy - (shape ? 4 : -1), name, { size: o.size || 14, anchor: 'middle', base: 'middle', color: C.ink, italic: true });
    if (shape) label(g, cx, cy + h / 2 - 7, shape, { size: 9.5, anchor: 'middle', mono: true, cls: 'at-dim' });
    return { g, x: cx - w / 2, y: cy - h / 2, w, h };
  }

  function arrow(parent, x1, y1, x2, y2, o = {}) {
    const g = g_(parent, 'at-arrow'), col = o.color || 'rgba(238,240,248,.45)';
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, bend = o.bend || 0;
    const qx = (x1 + x2) / 2 - dy / L * bend, qy = (y1 + y2) / 2 + dx / L * bend;
    const p = el('path', { d: `M${x1} ${y1} Q${qx} ${qy} ${x2} ${y2}`, fill: 'none', stroke: col, 'stroke-width': o.width || 1.4 }, g);
    if (o.dash) p.setAttribute('stroke-dasharray', o.dash);
    const a = Math.atan2(y2 - qy, x2 - qx), s = 6 + (o.width || 1.4) * 1.5;
    el('path', { d: `M${x2} ${y2} L${x2 - s * Math.cos(a - 0.4)} ${y2 - s * Math.sin(a - 0.4)} L${x2 - s * Math.cos(a + 0.4)} ${y2 - s * Math.sin(a + 0.4)} Z`, fill: col }, g);
    if (o.label) label(g, qx, qy - 6, o.label, { size: 11, anchor: 'middle' });
    return g;
  }

  function vector(parent, ox, oy, ang, len, o = {}) {
    const col = o.color || C.lilac, g = arrow(parent, ox, oy, ox + len * Math.cos(ang), oy - len * Math.sin(ang), { color: col, width: o.width || 2, dash: o.dash });
    if (o.label) label(g, ox + (len + 13) * Math.cos(ang), oy - (len + 13) * Math.sin(ang), o.label, { size: 13, anchor: 'middle', base: 'middle', color: col, italic: true });
    return g;
  }

  function arc(parent, cx, cy, r, a0, a1, o = {}) {
    const g = g_(parent, 'at-arc'), col = o.color || C.ink2, P = (a) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    const d = a1 - a0, [x0, y0] = P(a0), [x1, y1] = P(a1);
    if (Math.abs(d) >= 2 * Math.PI - 1e-6) el('circle', { cx, cy, r, fill: o.fill || 'none', stroke: col, 'stroke-width': 1.2 }, g);
    else {
      const big = Math.abs(d) > Math.PI ? 1 : 0, sweep = d > 0 ? 0 : 1;
      el('path', { d: (o.fill ? `M${cx} ${cy} L${x0} ${y0} ` : `M${x0} ${y0} `) + `A${r} ${r} 0 ${big} ${sweep} ${x1} ${y1}` + (o.fill ? ' Z' : ''), fill: o.fill || 'none', stroke: col, 'stroke-width': 1.2 }, g);
    }
    if (o.label) { const am = a0 + d / 2; label(g, cx + (r + 14) * Math.cos(am), cy - (r + 14) * Math.sin(am), o.label, { size: 11, anchor: 'middle', base: 'middle', color: col }); }
    return g;
  }

  function plot(parent, o) {
    const g = g_(parent, 'at-plot'), lx = (v) => (o.logX ? Math.log10(v) : v), ly = (v) => (o.logY ? Math.log10(v) : v);
    const [xa, xb] = o.xr.map(lx), [ya, yb] = o.yr.map(ly);
    const X = (v) => o.x + (lx(v) - xa) / (xb - xa) * o.w, Y = (v) => o.y + o.h - (ly(v) - ya) / (yb - ya) * o.h;
    const fmt = o.fmt || ((v) => (Math.abs(v) >= 1e6 ? +(v / 1e6).toPrecision(3) + 'M' : Math.abs(v) >= 1000 ? +(v / 1000).toPrecision(3) + 'k' : String(+(+v).toPrecision(3))));
    const ticks = (r, log) => {
      if (log) { const out = []; for (let e = Math.ceil(Math.log10(r[0]) - 1e-9); e <= Math.floor(Math.log10(r[1]) + 1e-9); e++) out.push(10 ** e); return out; }
      const raw = (r[1] - r[0]) / 4, e = 10 ** Math.floor(Math.log10(raw)), f = raw / e, st = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e;
      const out = []; for (let v = Math.ceil(r[0] / st - 1e-9) * st; v <= r[1] + st * 1e-9; v += st) out.push(+v.toPrecision(12)); return out;
    };
    for (const v of o.xTicks || ticks(o.xr, o.logX)) { el('line', { x1: X(v), x2: X(v), y1: o.y, y2: o.y + o.h, class: 'at-grid' }, g); label(g, X(v), o.y + o.h + 14, fmt(v), { size: 10, anchor: 'middle', mono: true, cls: 'at-dim' }); }
    for (const v of o.yTicks || ticks(o.yr, o.logY)) { el('line', { x1: o.x, x2: o.x + o.w, y1: Y(v), y2: Y(v), class: 'at-grid' }, g); label(g, o.x - 6, Y(v), fmt(v), { size: 10, anchor: 'end', base: 'middle', mono: true, cls: 'at-dim' }); }
    el('line', { x1: o.x, x2: o.x + o.w, y1: o.y + o.h, y2: o.y + o.h, class: 'at-axis' }, g);
    el('line', { x1: o.x, x2: o.x, y1: o.y, y2: o.y + o.h, class: 'at-axis' }, g);
    if (o.xLabel) label(g, o.x + o.w, o.y + o.h + 30, o.xLabel, { size: 11, anchor: 'end' });
    if (o.yLabel) label(g, o.x, o.y - 8, o.yLabel, { size: 11 });
    const path = (pts) => pts.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('');
    let nLine = 0;
    return {
      g, X, Y,
      line: (pts, s = {}) => { const p = el('path', { d: path(pts), fill: 'none', stroke: s.color || C.series[nLine++ % C.series.length], 'stroke-width': s.width || 1.6 }, g); if (s.dash) p.setAttribute('stroke-dasharray', s.dash); return p; },
      dot: (x, y, s = {}) => el('circle', { cx: X(x), cy: Y(y), r: s.r || 3.5, fill: s.color || C.lilac }, g),
      vline: (x, s = {}) => { const l = el('line', { x1: X(x), x2: X(x), y1: o.y, y2: o.y + o.h, stroke: s.color || C.ink2, 'stroke-dasharray': s.dash || '3 3' }, g); if (s.label) label(g, X(x) + 4, o.y + 10, s.label, { size: 10.5, color: s.color }); return l; },
      hline: (y, s = {}) => { const l = el('line', { x1: o.x, x2: o.x + o.w, y1: Y(y), y2: Y(y), stroke: s.color || C.ink2, 'stroke-dasharray': s.dash || '3 3' }, g); if (s.label) label(g, o.x + o.w - 4, Y(y) - 5, s.label, { size: 10.5, anchor: 'end', color: s.color }); return l; },
    };
  }

  function slider(box, o) {
    const w = h_('label', 'at-ctl at-slider', box), row = h_('span', 'at-row', w);
    h_('span', 'at-name', row, named(o.label || '')); const val = h_('span', 'val', row);
    const inp = h_('input', null, w); Object.assign(inp, { type: 'range', min: o.min, max: o.max, step: o.step ?? 'any', value: o.value });
    const fmt = o.fmt || ((v) => String(v)), show = () => { val.innerHTML = named(fmt(+inp.value)); fillRange(inp); };
    inp.addEventListener('input', () => { show(); if (o.onInput) o.onInput(+inp.value); }); show();
    return { input: inp, get: () => +inp.value, set: (v) => { inp.value = v; show(); } };
  }

  /* A picture is what the controls say, so nothing plays when he uses one. Dragging shows each position at once; a click, which leaps, is softened:
     whatever is set during it goes straight from how it looks to how it is, all together. */
  let gentle = 0; const soft = (f) => { gentle = 220; try { return f(); } finally { gentle = 0; } }, softness = () => gentle;

  function seg(box, o) {
    const w = h_('div', 'at-ctl', box); if (o.label) h_('span', 'at-name', w, named(o.label));
    const s = h_('div', 'seg', w);
    for (const [v, t] of o.options) { const b = h_('button', null, s, named(t)); b.type = 'button'; b.dataset.v = v; b.setAttribute('aria-pressed', String(String(v) === String(o.value))); }
    const t = document.createElement('span'); t.className = 'thumb'; t.setAttribute('aria-hidden', 'true'); s.prepend(t);
    segment(s, (v) => { const q = o.options.find(([k]) => String(k) === v); if (o.onPick) soft(() => o.onPick(q ? q[0] : v)); });   // as it was given: 0 and not '0'
    requestAnimationFrame(() => placeThumbs(true));
    return { el: s, set: (v) => { s.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); placeThumbs(); } };
  }

  const ICON = { prev: 'M10 3.5L5.5 8l4.5 4.5', next: 'M6 3.5L10.5 8 6 12.5', play: 'M5.5 3.8v8.4L12 8z', pause: 'M5.8 4v8M10.2 4v8' };
  function stepper(box, o) {
    const w = h_('div', 'at-ctl at-stepper', box), row = h_('span', 'at-row', w);
    h_('span', 'at-name', row, named(o.label || '')); const val = h_('span', 'val', row), line = h_('div', 'at-step-line', w);
    const icon = (b, k) => { b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path class="${k}" d="${ICON[k]}"/></svg>`; b.setAttribute('aria-label', k); };
    const button = (k) => { const b = h_('button', 'zb', line); b.type = 'button'; icon(b, k); return b; };
    const prev = button('prev'), inp = h_('input', null, line), next = button('next'), playB = o.play === false ? null : button('play');
    Object.assign(inp, { type: 'range', min: 0, max: o.n - 1, step: 1, value: o.value || 0 });
    const fmt = o.fmt || ((k) => (k + 1) + ' / ' + o.n), rest = (ms) => new Promise((r) => setTimeout(r, ms));
    let i = +inp.value, run = 0;                    // run changes whenever he takes over, which ends the playing
    const show = (k) => { i = Math.max(0, Math.min(o.n - 1, k)); inp.value = i; val.innerHTML = named(fmt(i)); fillRange(inp); prev.disabled = i === 0; next.disabled = i === o.n - 1; };
    const go = (k) => { show(k); return o.onStep ? o.onStep(i) : null; };
    const stop = () => { run++; if (playB) icon(playB, 'play'); };
    prev.onclick = () => { stop(); soft(() => go(i - 1)); }; next.onclick = () => { stop(); soft(() => go(i + 1)); };
    inp.addEventListener('input', () => { stop(); go(+inp.value); });
    let playing = -1;
    if (playB) playB.onclick = async () => {
      if (playing === run) return stop();
      const me = playing = ++run; icon(playB, 'pause');
      for (let k = i >= o.n - 1 ? 0 : i + 1; k < o.n && me === run; k++) { soft(() => go(k)); if (me === run && k < o.n - 1) await rest(o.ms ?? Math.max(60, Math.min(1100, 9000 / o.n))); }   // playing is moving the control for him: few steps are given time to be read, many run on
      if (me === run) stop();
    };
    show(i);
    return { set: show, get: () => i };
  }

  /* the build-up: the widget's steps on one scene. captions[i] is the one line shown at step i (what just came in).
     onStep(i, from, instant) draws step i; `from` is the step it came from (-1 on first draw), so the newcomer can be played in;
     instant = true (set by check.js through window.CW_INSTANT) means: draw the end state of the step at once, no playing.
     Registers the steps on window.CW_BUILD so check.js can walk them. */
  function build(box, o) {
    const n = o.captions.length, w = h_('div', 'at-build', box), nav = h_('div', 'at-build-nav', w);
    const prev = h_('button', 'zb', nav, '◀'), dots = h_('span', 'at-build-dots', nav), next = h_('button', 'zb', nav, '▶'), cap = h_('p', 'at-build-cap', w);
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'previous step'); next.setAttribute('aria-label', 'next step');
    const ds = o.captions.map((_, k) => { const d = h_('button', 'at-build-dot', dots); d.type = 'button'; d.setAttribute('aria-label', 'step ' + (k + 1)); d.onclick = () => go(k); return d; });
    let i = -1;
    function go(k) { k = Math.max(0, Math.min(n - 1, k)); const from = i; i = k; ds.forEach((d, j) => { d.classList.toggle('on', j === k); d.classList.toggle('done', j < k); });
      cap.innerHTML = o.captions[k]; prev.style.visibility = k ? '' : 'hidden'; next.style.visibility = k < n - 1 ? '' : 'hidden'; w.dataset.step = k; if (o.onStep) o.onStep(k, from, !!window.CW_INSTANT); }
    prev.onclick = () => go(i - 1); next.onclick = () => go(i + 1);
    w.tabIndex = 0; w.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });
    window.CW_BUILD = { n, go, get: () => i };
    go(o.value || 0);
    return { set: go, get: () => i, n };
  }

  function legend(box, items) {
    const w = h_('div', 'at-legend', box);
    for (const [c, t, k = 'box'] of items) { const it = h_('span', null, w); h_('i', 'at-sw at-sw-' + k, it).style.setProperty('--c', c); h_('span', null, it, esc(t)); }
    return w;
  }

  return { NS, el: elem, svgPoint, reduce, mi, mn, mo, frac, fence, par, norm, abs, sub, M, num, heat, esc, showTip, hideTip, focusMarks,
           animNum, fillRange, measureScreen, zoomPan, fitText, placeThumbs, segment, init,
           C, label, labelAt, labelIn, matrix, contour, draggable, fitInto, op, arrow, vector, arc, plot, slider, seg, stepper, soft, softness, build, legend };
})();
