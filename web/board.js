/* Revelio board: an endless canvas of elements. One element = one figure and the words that go with it = one named section of the board's note.
   The conversation lives in the agent; this page draws the note and reports what the person looks at, selects and touches. */
(() => {
  const $ = (q) => document.querySelector(q), el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.appendChild(e); return e; };
  const root = $('#w'), world = $('#world'), links = $('#links'), head = $('#head'), pct = $('#zoom'), brush = $('#brush');
  const SIDE = 140, NEXT = 150, TOGETHER = 28, AXIS = 674;   // the pictures of the main line hang on one axis, so a wide one grows to both sides and moves nothing; their words stand to the left of it
  const store = window.REVELIO_WIRE, E = new Map(); let board = { title: '', route: [], lead: '', twins: [] }, boardId = null, home = '', places = {}, stubs = [], rank = new Map();

  /* ---- words: markdown + LaTeX; html in a file is shown as text ---- */
  const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  /* a formula. `\href{#part}{…}` around any piece of it points at that part of the picture: the piece keeps its place in the formula, and what lights up behind it is as high and as deep as the piece itself, which KaTeX knows */
  const typeset = new Map(), linked = (c) => c.command === '\\href' && c.url[0] === '#';
  function math(m, d) {
    const key = (d ? '$$' : '$') + m; let r = typeset.get(key); if (r) return r; if (typeset.size > 600) typeset.clear();
    try {
      const tree = katex.__renderToDomTree(m, { displayMode: d, throwOnError: true, strict: false, trust: linked });
      const gap = (n) => n && n.classes && n.classes.includes('mspace');
      (function each(n) {   // the space between a piece and its neighbour belongs to neither
        if (!n.children) return; const to = n.attributes && n.attributes.href;
        for (const c of n.children) each(c); if (n.height === undefined) return;
        n.children = n.children.flatMap((c) => { if (!c.attributes || !c.attributes['data-ref']) return [c]; const l = c.children, a = l.findIndex((q) => !gap(q)), z = l.findLastIndex((q) => !gap(q)) + 1; if (a < 0) return [c]; c.children = l.slice(a, z); return [...l.slice(0, a), c, ...l.slice(z)]; });
        if (to) { n.classes.push('ref'); n.attributes = { 'data-ref': to.slice(1) }; n.style['--up'] = n.height.toFixed(3); n.style['--down'] = n.depth.toFixed(3); }
      })(tree);
      r = { html: tree.toMarkup().replace(/<a /g, '<span ').replace(/<\/a>/g, '</span>'), up: tree.children.at(-1).height, down: tree.children.at(-1).depth };
    } catch (e) { r = { html: safe(m), wrong: String(e.message).replace(/^KaTeX parse error: /, '') }; }
    typeset.set(key, r); return r;
  }
  const formulas = (text, put) => text.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => put(math(m.trim(), true), m.trim())).replace(/\$([^\n$]+?)\$/g, (_, m) => put(math(m.trim(), false), m.trim()));
  /* a line right under a table that has no cells is no row of it, but what the text goes on with */
  const TABLE = /((?:^|\n)[^\n]*\|[^\n]*\n[ \t]*\|?[ \t]*:?-+:?[ \t]*\|[-:| \t]*(?:\n[^\n]*\|[^\n]*)*)\n(?=[^\n|]*[^\s|][^\n|]*(?:\n|$))/g;
  function md(src) {
    const held = [], s = formulas(src, (q) => '\u0001' + (held.push(q) - 1) + '\u0001').replace(TABLE, '$1\n\n');
    const tall = (t) => { const l = [...t.matchAll(/\u0001(\d+)\u0001/g)].map((q) => held[+q[1]]).filter((q) => q.up); return l.length ? ` style="--up:${Math.max(...l.map((q) => q.up)).toFixed(3)};--down:${Math.max(...l.map((q) => q.down)).toFixed(3)}"` : ''; };
    return marked.parse(safe(s).replace(/\]\(#([^)\n]+)\)/g, (_, to) => `](#${to.split(',').map((n) => n.trim()).join(',').replace(/\s/g, '%20')})`)).replace(/<a href="#([^"]+)"[^>]*>([\s\S]*?)<\/a>([，。；：、！？）,.;:!?)]?)/g, (_, id, t, end) => { const w = `<span class="ref" data-ref="${id}"${tall(t)}>${t}</span>`; return end && /\u0001$/.test(t) && t.replace(/\u0001\d+\u0001/g, '').length < 14 ? `<span class="hold">${w}${end}</span>` : w + end; }).replace(/href="(?!https:)[^"]*"/g, '').replace(/<a /g, '<a target="_blank" rel="noopener" ').replace(/<table>/g, '<div class="tb"><table>').replace(/<\/table>/g, '</table></div>').replace(/\u0001(\d+)\u0001([，。；：、！？）,.;:!?)]?)/g, (_, i, end) => { const h = held[+i].html; return end && !h.includes('katex-display') && h.split('class="base"').length < 3 ? `<span class="hold">${h}${end}</span>` : end && !h.includes('katex-display') && /(<\/span>){3}$/.test(h) ? h.slice(0, -21) + `<span class="end">${end}</span>` + h.slice(-21) : h + end; });   // no line begins with the mark that ends the one before
  }

  /* a name can hold a formula too; written again only when it changes, since names are set with every layout */
  const TEX = /\$([^$\n]+)\$/, TEX_ALL = /\$[^$\n]+\$/g, bare = (t) => t.replace(/\$([^$\n]+)\$/g, (_, m) => m.replace(/\\(?:mathrm|text|mathbf)|[{}\\]/g, ''));
  const write = (n, t) => { if (n.wrote === t) return; n.wrote = t; if (!TEX.test(t)) { n.textContent = t; return; } n.replaceChildren(...t.split(/(\$[^$\n]+\$)/).filter(Boolean).map((q) => { if (!TEX.test(q)) return document.createTextNode(q); const m = document.createElement('span'); try { katex.render(q.slice(1, -1), m, { throwOnError: true, strict: false, output: 'html' }); } catch (e) { m.textContent = q; } return m; })); };

  /* the parts of a picture that the words of its element point at: [decoder](#dec), several at once [K and V](#K,V), and in a formula \href{#dec}{x} */
  const nameOf = (id) => { try { return decodeURIComponent(id); } catch (e) { return id; } }, namesOf = (to) => [...new Set(nameOf(to).split(',').map((n) => n.trim()).filter(Boolean))], LINK = /\[((?:[^[\]]|\[[^\]]*\])*)\]\(#([^)\n]+)\)|\\href\s*\{\s*#([^}]+)\}/g, linksIn = (text) => [...text.matchAll(LINK)].map((m) => [m[1] ?? '', namesOf(m[2] ?? m[3].trim().replace(/\\([#$%&~_^{}])/g, '$1'))]), refsIn = (text) => linksIn(text).flatMap(([, l]) => l);
  delete window.REVELIO_WIRE; const { parse, read, partsOf, withPart, titled, boxesOf, withBox } = REVELIO_FILE;
  /* a draft is drawn out of sight, for the agent alone. The person goes on seeing what was finished last, or the name of what is being drawn; if he wants to see it as it is, he clicks the name */
  const drafts = new Map(), wanted = new Set();

  /* ---- run a figure's statements one after the other, as code a browser can make fast ---- */
  let made = null, compiling = false, noEval = false; window.__made = (f) => { made = f; };
  addEventListener('error', (e) => { if (compiling) e.preventDefault(); });
  function compile(args, body, star = '') {   // null: it can't be read
    if (!noEval) { try { return new Function(`return function${star}(${args}){${body}\n}`)(); } catch (e) { if (!(e instanceof EvalError)) return null; noEval = true; } }
    made = null; compiling = true; const s = document.createElement('script'); s.textContent = `__made(function${star}(${args}){${body}\n})`; document.head.appendChild(s); s.remove(); compiling = false; return made;
  }
  /* what is declared at the top of a figure is there for all of it, and for the figures that continue it */
  const opened = (code) => {   // `const` and `let` outside of every bracket, wherever on the line they stand
    let out = '', i = 0, deep = 0, last = '', from = 0; const ends = [], to = (re) => { re.lastIndex = i; const m = re.exec(code); i = m ? re.lastIndex : code.length; };
    while (i < code.length) {
      const c = code[i], two = code.substr(i, 2);
      if (two === '//') to(/\n|$/g); else if (two === '/*') { i += 2; to(/\*\//g); }
      else if (c === "'" || c === '"') { i++; to(c === '"' ? /(?:[^"\\]|\\[^])*"/g : /(?:[^'\\]|\\[^])*'/g); last = 'x'; }
      else if (c === '`' || (c === '}' && ends[ends.length - 1] === deep)) { if (c === '}') { ends.pop(); deep--; } i++; for (; i < code.length && code[i] !== '`'; i++) { if (code[i] === '\\') i++; else if (code.substr(i, 2) === '${') { ends.push(++deep); i++; break; } } i++; last = 'x'; }
      else if (c === '/' && /^$|[(,=:[!&|?{};+\-*%~^<>]|^(return|typeof|case|in|of)$/.test(last)) { i++; to(/(?:[^\\/[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])*\/[a-z]*/g); last = 'x'; }
      else if (/[A-Za-z_$]/.test(c)) { const w = /[\w$]+/y; w.lastIndex = i; const word = w.exec(code)[0]; if (!deep && (word === 'const' || word === 'let') && last !== '.' && /^\s+[\w$[{]|^[[{]/.test(code.slice(i + word.length, i + word.length + 40))) { out += code.slice(from, i) + 'var'; from = i + word.length; } i += word.length; last = word; }
      else { if ('([{'.includes(c)) deep++; else if (')]}'.includes(c)) deep--; if (!/\s/.test(c)) last = c; i++; }
    }
    return out + code.slice(from);
  };
  const shared = (code) => opened(code).replace(/^(const|let)(?=\s)/gm, 'var').replace(/^(async\s+)?function(\s*\*\s*|\s+)(\w+)/gm, 'var $3 = $1function$2$3').replace(/^class\s+(\w+)/gm, 'var $1 = class $1');
  /* its statements, each with the lines it takes; one that can't be read is said, and with it all that comes after, since where it ends is not known */
  function statements(code, errs) {
    const out = []; let buf = '', lines = [];
    const cut = (end) => { if (!buf.trim()) { buf = ''; return; } let js = shared(buf); if (!compile('', js, '*') && compile('', buf, '*')) js = buf; if (!compile('', js, '*')) { if (!end) return; errs.push('syntax: ' + buf.trim().slice(0, 160)); } else out.push({ js, lines, says: buf.trim().slice(0, 160) }); buf = ''; lines = []; };
    for (const s of code.split('\n')) { if (buf.trim() && /^[^\s)\]}.,;:?&|+*/=<>-]/.test(s) && !/^(else|catch|finally)\b/.test(s)) cut(false); buf += s + '\n'; lines.push(s); } cut(true); return out;
  }
  /* one function for the figure and everything it continues, that stops after each statement: a loop in it runs as fast as anywhere else. A statement that fails is said, and the next one goes on */
  function program(parts) {
    const body = parts.map((p, i) => p.map((q, k) => `{let S=$[${i}];try{${q.js}\n}catch(e){$fail(e,${i},${k})}}yield;`).join('\n')).join('\n'), loose = new Set();
    for (const m of body.matchAll(/(?:^|[;{}])\s*([A-Za-z_]\w*)\s*=(?![=>])/gm)) if (!(m[1] in window) && !new RegExp('\\b(?:var|let|const|function|class)\\s+' + m[1] + '\\b').test(body)) loose.add(m[1]);   // assigned but never declared: it stays in the figure
    return compile('$,$fail,CW,THREE', (loose.size ? `var ${[...loose].join(',')};` : '') + body, '*');
  }
  /* a colour that isn't there would leave a thing without any, so it can't be seen and nothing says why */
  const pens = (errs) => Object.create(CW, { C: { value: new Proxy(CW.C, { get: (c, k) => { if (typeof k !== 'string' || k in c) return c[k]; errs.push(`there is no colour CW.C.${k}; there are ${Object.keys(c).filter((n) => typeof c[n] === 'string').join(', ')}`); return c.gray; } }) } });
  const SLOW = 700;   // ms of work before a figure is there
  const rest = (ms) => new Promise((f) => setTimeout(f, ms));
  const lineage = (e) => { const L = []; for (let x = e, n = 0; x && n < 20; n++) { L.unshift(x); x = x.f.rel.from ? E.get(x.f.rel.from) || drafts.get(x.f.rel.from) : null; } return L; };
  async function draw(e, live) { e.drawing = (e.drawing || 0) + 1; try { await sketch(e, live); } finally { e.drawing--; if (owed && e === scene) refit(); } }
  /* run a figure's code, and that of the figures it continues, in a stage. still: no motion, straight to where everything ends up */
  async function raise(e, { uid, box, fig, live, still, errs, alive, frame }) {
    box.dataset.id = uid; if (e.f.kind === '2d') { const v = document.createElementNS(CW.NS, 'svg'); v.setAttribute('class', 'sc-svg'); v.setAttribute('viewBox', '0 0 860 480'); fig.appendChild(v); }
    fig.classList.add('blank'); const L = lineage(e), parts = L.map((p) => statements(p.f.code, p === e ? errs : [])), stages = [], make = program(parts), play = make && make(stages, (x, i, k) => { if (L[i] === e) errs.push(String((x && x.message) || x) + '  @ ' + parts[i][k].says); }, pens(errs), THREE);
    if (!make) errs.push('syntax: the statements can be read one by one, but not together');
    for (const [i, part] of L.entries()) {
      const own = part === e, h = REVELIO.open(box, uid, e.f.kind, own && live); h.S.quick = still || !own; h.S.still = still; stages[i] = h.S; if (frame) REVELIO.fit(uid, frame);
      const cost = (s) => Math.min(130, 10 + s.length * .45), pace = Math.min(1, 1400 / part.f.code.split('\n').reduce((n, s) => n + cost(s), 0)), things = () => (h.S.g ? h.S.g.childNodes.length : h.S.group.children.length); let owed = 0, busy = 0;
      if (play) for (const q of parts[i]) {
        const n0 = things(), t0 = performance.now(); play.next(); busy += performance.now() - t0;
        if (h.S.g && h.S.live) for (let n = n0; n < h.S.g.childNodes.length; n++) h.S.g.childNodes[n].classList && h.S.g.childNodes[n].classList.add('fresh');
        if (things() > n0) { fig.classList.remove('blank'); h.frame(own && live ? 450 : 0); }
        if (own && live) { for (const s of q.lines) owed += cost(s) * pace; if (owed > 16) { await rest(owed); owed = 0; if (!alive()) return; } }
      }
      h.frame(own && live ? 500 : 0); if (own && busy > SLOW) errs.push(`working it out takes ${(busy / 1000).toFixed(1)} s, and the board stands still meanwhile: give it its form by hand or by a short formula instead`);
      let entry = null; try { entry = h.rec.enter && h.rec.enter(false); if (entry && entry.catch) entry.catch((x) => errs.push(String(x.message || x))); } catch (x) { errs.push(String(x.message || x)); }
      if (still) await Promise.race([Promise.resolve(entry).catch(() => {}), rest(3000)]);
      if (still) REVELIO.fit(uid);
      if (!own) h.rec.ctl.replaceChildren();   // a picture has the controls of its own question, not of the one before
    }
    fig.classList.remove('blank');
  }
  async function sketch(e, live) {
    const stood = e.uid ? REVELIO.path(e.uid) : [], had = e.insides; if (e.rooms.length) { e.rooms = []; tell(e); }
    const run = (e.run = (e.run || 0) + 1); if (e.uid) REVELIO.close(e.uid); e.errs = []; e.fig.innerHTML = ''; e.ctl.innerHTML = ''; e.fig.hidden = !e.f.kind; e.fig.className = 'stage'; e.fig.removeAttribute('style'); if (!e.f.kind) return;
    e.uid = e.id + '~' + run; const alive = () => e.run === run; await raise(e, { uid: e.uid, box: e.box, fig: e.fig, live, still: false, errs: e.errs, alive, frame: e.frame }); if (!alive()) return; e.parts = REVELIO.parts(e.uid); e.written = REVELIO.written(e.uid); e.insides = new Set(REVELIO.rooms(e.uid).map((r) => r.name)); e.shine(null);
    /* made anew, it shows him the place where he stood; and a step that was added inside of it is where he goes next */
    REVELIO.back(e.uid, stood); const next = live && had && [...e.insides].find((n) => !had.has(n)); if (next) { if (!inView(e)) flyTo(e.id); REVELIO.into(e.uid, next); } soon();
    CW.init && !sketch.once && (sketch.once = CW.init() || true);
  }
  /* a rehearsal out of sight: the same figure at rest, for its picture (the agent looks at it) and its frame (every state its controls lead to has to fit) */
  /* what goes wrong in the figure's own handlers while it is being tried */
  let hears = null; addEventListener('error', (x) => { if (hears && x.message) { hears.push(x.message.replace(/^Uncaught /, '')); x.preventDefault(); } });
  let shots = 0; const along = (n) => { const a = +n.min, z = +n.max, k = Math.max(1, Math.min(8, n.step > 0 ? Math.round((z - a) / n.step) : 8)); return Array.from({ length: k + 1 }, (_, i) => a + (z - a) * i / k); };
  /* the controls of a picture: where each stands, and how to put it elsewhere */
  const knobs = (ctl) => [...ctl.querySelectorAll('input[type=range], .seg')].map((n) => { const l = [...n.querySelectorAll('button')]; return l.length ? { n, at: (v) => l[v], now: () => l.findIndex((b) => b.getAttribute('aria-pressed') === 'true'), put: (v) => l[v].click(), far: () => .5 } : { n, at: () => n, now: () => +n.value, put: (v) => { n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); }, far: (v) => Math.abs(v - n.value) / (n.max - n.min || 1), of: (v) => (v - n.min) / (n.max - n.min || 1) }; });
  /* a part that isn't to be seen just now is there in another position of the controls: the one closest to where they are, as the rehearsal found it. The same for a symbol: where the part is called m_1 at this moment, the word m goes to where it is m */
  function way(e, n) {
    const names = namesOf(n.dataset.ref); if (!e.uid || !e.ways || !names.some((n) => e.ways.of.has(n))) return null; const here = REVELIO.seen(e.uid, names), f = n.closest('.katex') || n.querySelector('.katex-html'), sign = !f || names.length > 1 ? [] : ((n.closest('.katex') ? n : f).textContent.normalize('NFKC').replace(/\u200b/g, '').match(/[\p{L}\p{N}′']+/gu) || []).filter((t) => /\p{L}/u.test(t)), wants = (l) => sign.length === 1 && l.some((t) => letters(t) === sign[0]);
    const there = names.flatMap((n) => e.ways.of.get(n) || []), called = there.filter((c) => wants(c.says)); if (here.size && (!called.length || wants([...here.values()].flat()))) return null; const l = knobs(e.ctl), now = l.map((k) => k.now()), in_ = REVELIO.path(e.uid); if (l.length !== e.ways.first.length) return null; let best = null;
    for (const c of called.length ? called : there) { const off = l.map((_, k) => k).filter((k) => c.all[k] !== now[k]), k = off.includes(c.k) ? c.k : off[0]; if (!off.length || (c.room && !c.room.some((n) => in_.includes(n)))) continue; const cost = l[k].far(c.all[k]) + off.length; if (!best || cost < best.cost) best = { cost, v: c.all[k], knob: l[k], all: c.all }; }
    return best && { ...best, all: () => l.forEach((q, i) => { if (q.now() !== best.all[i]) q.put(best.all[i]); }) };
  }
  /* how much of the colour in a picture is lilac, orange and blue */
  async function hueOf(png) {
    const i = new Image(); i.src = png; await i.decode(); const w = 240, h = Math.max(1, Math.round(w * i.height / i.width)), c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = w; c.canvas.height = h; c.drawImage(i, 0, 0, w, h); const d = c.getImageData(0, 0, w, h).data, n = { lilac: 0, orange: 0, blue: 0 };
    for (let k = 0; k < d.length; k += 4) { const [r, g, b] = [d[k], d[k + 1], d[k + 2]], top = Math.max(r, g, b), s = top - Math.min(r, g, b); if (s < 15 || top < 30) continue; if (top === r) n.orange += s; else if (top === b) n[r > g ? 'lilac' : 'blue'] += s; }
    const all = n.lilac + n.orange + n.blue; return all && { lilac: n.lilac / all, orange: n.orange / all, blue: n.blue / all };
  }
  async function rehearse(e, shoot, now = () => E.get(e.id) === e) {
    if (!e.f.kind) return; const flat = e.f.kind === '2d'; if (!flat && !shoot) return;
    const uid = e.id + '~shot' + ++shots, box = el('div', 'shot', root), fig = el('div', 'stage', box), ctl = el('div', 'sc-ctl', box), late = [], told = (m, room) => (room ? `inside "${room.name}": ${m}` : m), seen = [], lit = new Set(), odd = new Set(), tint = { n: 0 }, light = () => { for (const n of REVELIO.shown(uid, [...e.parts].filter((n) => !lit.has(n)))) lit.add(n); hues(); }, hues = () => { if (e.f.rel.colors === 'own') return; for (const c of REVELIO.strange(uid)) odd.add(c); const [such, of] = REVELIO.tinted(uid); if (such.length > tint.n) Object.assign(tint, { n: such.length, of, such: such[0] }); }, snap = async (name, room) => { if (!shoot || seen.length >= 8) return; const png = await REVELIO.picture(uid); if (png && !seen.some((q) => q[0] === png)) seen.push([png, (room ? room.name + ': ' : '') + name]); }, mark = (l, room) => { for (const m of l) if (!e.marks.some((k) => k.startsWith(told(m, room)))) e.marks.push(told(m, room)); }; let turned = [], at = null; const learn = (n, room) => { const all = turned.map((k) => k.now()), k = n ? turned.findIndex((q) => q.n.contains(n)) : -1; for (const [p, says] of REVELIO.seen(uid, [...e.parts])) { if (!at.of.has(p)) at.of.set(p, []); at.of.get(p).push({ k, all, says, room: room && room.at.map((q) => q.name) }); } };
    let blue = null;   // how much of it is blue
    try {
      await raise(e, { uid, box, fig, live: false, still: true, errs: e.trial || [], alive: () => true }); e.parts = REVELIO.parts(uid); e.written = REVELIO.written(uid); e.held = new Set(REVELIO.rooms(uid).map((r) => r.name));
      if (flat) { REVELIO.fit(uid); e.marks = REVELIO.faults(uid); light(); turned = knobs(ctl); at = { first: turned.map((k) => k.now()), of: new Map() }; learn(); }
      else { e.marks = []; hues(); }
      if (shoot) { const png = await REVELIO.picture(uid), bare = png && await REVELIO.picture(uid, true); if (png) late.push([png], [bare, 'bare'], [await REVELIO_PLATES.around(png), 'beside']); if (bare && e.f.rel.colors !== 'own') blue = await hueOf(bare); }
      if (flat) { REVELIO.fit(uid); for (const p of REVELIO.places(uid).slice(0, 8)) { REVELIO.stand(uid, p.at); light(); if (p.room) mark(REVELIO.faults(uid, p.room), p.room); const png = shoot && await REVELIO.picture(uid); if (png) late.push([png, p.name]); } REVELIO.stand(uid, null); }
      if (flat && REVELIO.fit(uid)) {
        const tried = (f, doing) => { hears = []; f(); mark([...new Set(hears)].map((m) => `${m} (${doing})`)); hears = null; }, rooms = REVELIO.rooms(uid);
        for (const room of [null, ...rooms]) {   // the controls of the whole first, then those he only has inside of a place, tried from there
          const t0 = performance.now(), mine = (n) => (room ? room.ctl.contains(n) : !rooms.some((r) => r.ctl.contains(n))), after = async (what) => { await rest(0); REVELIO.fit(uid); light(); mark(REVELIO.faults(uid, room).filter((m) => !e.marks.some((k) => k.startsWith(told(m, room)))).map((m) => m + ` (with ${what})`), room); };
          if (room) REVELIO.stand(uid, room.at[0]);
          for (const n of [...ctl.querySelectorAll('input[type=range]')].filter(mine)) {
            const name = (n.closest('.at-ctl')?.querySelector('.at-name')?.textContent || 'the slider').trim(), put = async (v) => { n.value = v; tried(() => n.dispatchEvent(new Event('input', { bubbles: true })), `moving "${name}"`); await rest(0); }, home = n.value, l = along(n); await put(home); const was = REVELIO.reading(uid);
            const steps = !!n.closest('.at-stepper'), show = new Set(steps ? l : [l[0], l[Math.floor(l.length / 2)], l[l.length - 1]]); for (const v of l) { if (performance.now() - t0 > 4000) break; await put(v); await after(`the slider at ${+(+v).toFixed(2)}`); learn(n, room); if (show.has(v)) await snap(`${name}: ${n.closest('.at-ctl')?.querySelector('.val')?.textContent || +(+v).toFixed(2)}`, room); }
            await put(home); const other = REVELIO.unlike(was, REVELIO.reading(uid)); if (other) e.marks.push(`a position of "${name}" doesn't have one picture: moved away from ${+(+home).toFixed(2)} and back, it shows something else than before: ${other}`);
          }
          const looks = new Map(); for (const b of [...ctl.querySelectorAll('.seg button')].filter(mine)) { if (performance.now() - t0 > 6000) break; tried(() => b.click(), `choosing "${b.textContent.trim()}"`); await after(`"${b.textContent.trim()}" chosen`); learn(b, room); const seg = b.closest('.seg'), l = looks.get(seg) || looks.set(seg, []).get(seg), look = REVELIO.reading(uid), twin = l.find(([, r]) => !REVELIO.unlike(r, look)); if (twin) mark([`"${twin[0]}" and "${b.textContent.trim()}" show the same picture`], room); l.push([b.textContent.trim(), look]); await snap(`${(b.closest('.at-ctl')?.querySelector('.at-name')?.textContent || '').trim()}: ${b.textContent.trim()}`, room); }
        }
        REVELIO.stand(uid, null); if (seen.length > 1) { const png = await REVELIO.together(seen); if (png) late.push([png, 'controls']); }
        e.frame = REVELIO.fit(uid);
      }
      /* a coloured word here and there is fine; as a habit it takes the colour from the things */
      if (tint.n > 2 && tint.n > tint.of / 4) e.marks.push(`${tint.n} of its ${tint.of} labels are coloured, such as "${tint.such}". Where so many are, colour no longer tells him which thing is meant: white and gray for the writing, and colour at most for the one or two he has to find first`);
      if (blue && blue.blue > .15 && blue.blue > Math.min(blue.lilac, blue.orange) + .03) e.marks.push(`blue is ${Math.round(blue.blue * 100)}% of its colour, lilac ${Math.round(blue.lilac * 100)}% and orange ${Math.round(blue.orange * 100)}%. Lilac and orange carry a picture, and what is neither is gray: blue is for what nothing else tells apart, and the least of the three`);
      if (odd.size) e.marks.unshift(`${odd.size > 1 ? `${odd.size} colours are` : 'a colour is'} not the board's, such as ${[...odd][0]}: it has CW.C.lilac and CW.C.orange, CW.C.gray for what is neither, and CW.C.blue where nothing else tells two things apart; what should be weaker is the same one with less opacity. Only where colour itself is the subject do others belong; then "colors: own" goes into the comment under the name`);
      e.dark = flat ? [...e.parts].filter((n) => !lit.has(n)) : []; e.ways = at;
    } catch (x) { console.warn('rehearsal of ' + e.id, x); } finally { REVELIO.close(uid); box.remove(); }
    if (now()) { store.faults(wrong(), true); for (const [png, name] of late) store.look(e.id, png, name); }   // the picture comes last: when it is there, everything about it has been said
  }

  /* ---- elements ---- */
  /* an element's address is the note and its name in there: unique, readable, and the same text works in any agent */
  const address = (id) => '@' + home + '#' + id;
  /* what is shown of it: the way to the note tells him nothing */
  const label = (id) => '@' + home.split('/').pop().replace(/\.revelio\.md$/i, '') + '#' + id;
  /* the picture carries the element's address; a box of words carries that and its number, for it is a passage of the same element */
  function signed(on, of) {
    const b = el('button', 'addr', on); let t = 0; const write = () => { b.textContent = label(of()); }; b.type = 'button';
    b.onclick = () => { store.copy(address(of())); b.textContent = 'Copied'; b.classList.add('done'); clearTimeout(t); t = setTimeout(() => { b.classList.remove('done'); write(); }, 1100); }; write(); return write;
  }
  const passage = (e, n) => { const p = e.f && partFor(e); return e.f && !pictured(e) && e.says.length < 2 ? e.id : e.id + (p ? '@' + p : '') + '/' + (n + 1); };
  let pinned = null; const release = () => { const e = pinned; if (e) e.pin(null); return !!e; };   // the element of which he holds a word; there is one at a time
  function make(id) {
    const box = el('section', 'el', world), pic = el('div', 'pic', box); el('div', 'grip', pic); const pane = el('div', 'pane', pic), fig = el('div', 'stage', pane), ctl = el('div', 'sc-ctl', pane), words = el('div', 'words', box), top = el('header', 'title', box), out = el('button', 'origin', top), hd = el('h2', '', top);
    const e = { id, box, hd, fig, ctl, words, src: null, f: null, x: 0, y: 0, w: 0, h: 0, at: places[id] || null, errs: [], rooms: [], insides: null, top, out, says: [] }; out.type = 'button'; out.hidden = true; box.dataset.el = id; signed(pic, () => id); hd.onclick = () => { if (kOf(e) * cam.z < .5) flyTo(id); };   // seen from afar it is the way in
    /* words and picture point at each other. From a word all the parts it names stand out, and the word again wherever it means the same; from a part, every word that speaks of it, alone or among others. A word that is clicked is held: it stays so, whatever he does with the picture, until he lets go of it */
    const refs = () => [...words.querySelectorAll('.ref')], NONE = [], same = (a, b) => !!a && !!b && a.join() === b.join(); let at = '', held = null, shown = '', off = null;
    const shine = (names) => { const l = names || held || NONE, is = l.length ? e.uid + '>' + l.join() : ''; if (is === shown) return; shown = is; if (e.uid) REVELIO.point(e.uid, l); };
    const go = (names, word) => { const is = (word ? '>' : '') + names.join(); if (is === at) return; at = is; for (const n of refs()) { const own = namesOf(n.dataset.ref); n.classList.toggle('on', word ? names.length > 0 && same(own, names) : own.some((k) => names.includes(k))); } shine(word && names.length ? names : null); };
    const mark = () => { const l = refs(), own = l.map((n) => namesOf(n.dataset.ref)); if (held && !own.some((q) => same(q, held))) { held = null; if (pinned === e) pinned = null; } l.forEach((n, i) => n.classList.toggle('held', same(own[i], held))); shine(null); };
    const dim = () => { off = refs().find((n) => n.matches(':hover')) || null; go(NONE); lead(null); hush(); };   // as if the pointer were not there: what he let go of is seen to be off
    e.shine = shine; e.relit = mark; e.dim = dim; e.pin = (names) => { held = names; if (names && pinned && pinned !== e) pinned.pin(null); pinned = names ? e : pinned === e ? null : pinned; mark(); if (!names) dim(); };
    let asked = null, soon = 0; const hush = () => { clearTimeout(soon); if (asked && asked.told) CW.hideTip(); asked = null; };
    /* and what the picture says of that part is said at the word, when he stays on it */
    const ask = (n, k) => { if (n === (asked && asked.n)) return; hush(); if (!n || !e.uid || k.buttons) return; const names = namesOf(n.dataset.ref), me = asked = { n }, p = { clientX: k.clientX, clientY: k.clientY }; if (names.length === 1) soon = setTimeout(() => { const q = asked === me && n.isConnected && REVELIO.says(e.uid, names[0]); if (q && !n.textContent.toLowerCase().includes(q.toLowerCase())) { me.told = true; CW.showTip(p, { what: q, outside: n, within: words }); } }, 320); };
    /* what it names may be there only in another position of a control: that position lights up, and a click on the word goes there */
    let led = null; const lead = (n) => { const w = n && way(e, n); if (led) { led.classList.remove('lead'); led = null; } if (n) n.classList.toggle('later', !!w); if (!w) return; led = w.knob.at(w.v); if (w.knob.of) led.style.setProperty('--to', w.knob.of(w.v)); led.classList.add('lead'); };
    const parted = (n) => { const l = namesOf(n.dataset.ref); return e.uid && e.parts && l.some((k) => e.parts.has(k)) ? l : null; };   // there is something to hold
    words.addEventListener('pointerover', (k) => { const n = k.target.closest('.ref'); if (n && n === off) return; off = null; if (n) n.classList.toggle('live', !!parted(n)); go(n ? namesOf(n.dataset.ref) : NONE, !!n); lead(k.buttons ? null : n); ask(n, k); }); words.addEventListener('pointerleave', () => { off = null; go(NONE); lead(null); hush(); }); words.addEventListener('pointerdown', hush);
    words.addEventListener('click', async (k) => {
      const n = k.target.closest('.ref'), names = n && parted(n); if (!names || k.detail > 2 || (String(getSelection()) && k.detail < 2)) return; const w = way(e, n);
      if (!w) return e.pin(same(held, names) ? null : names);
      const uid = e.uid, there = () => uid !== e.uid || (REVELIO.shown(uid, names).length && !way(e, n)); e.pin(names); CW.soft(() => w.knob.put(w.v)); lead(null); await rest(260); if (!there()) { CW.soft(w.all); await rest(260); } if (uid !== e.uid) return; at = ''; if (n.matches(':hover')) go(names, true);
    });
    fig.addEventListener('pointermove', (k) => { const l = refs(); if (l.length && e.uid && !k.buttons) go(REVELIO.under(e.uid, k, new Set(l.flatMap((n) => namesOf(n.dataset.ref))))); }); fig.addEventListener('pointerleave', () => go(NONE));
    e.pic = pic; e.pane = pane; E.set(id, e); size.observe(box); size.observe(ctl); return e;
  }
  /* words come in sections, each with its heading */
  function set(box, text) {
    const t = el('div'); t.innerHTML = md(text); box.innerHTML = ''; let sec = null;
    const open = (html, sub) => { const s = el('div', 'sec' + (html ? (sub ? ' sub' : '') : ' lead'), box); if (html) el('h3', '', s).innerHTML = html; sec = el('div', 'tx', s); };
    for (const p of t.querySelectorAll('p')) if (p.querySelector('.katex') && !p.closest('li, td') && ![...p.childNodes].some(function words(n) { return n.nodeType === 3 ? /[^\s,.;:!?，。；：、！？]/.test(n.data) : !n.classList.contains('katex') && !n.classList.contains('katex-display') && [...n.childNodes].some(words); })) p.classList.add('lone');   // nothing but a formula
    for (const n of [...t.childNodes]) { if (/^H[1-6]$/.test(n.nodeName)) open(n.innerHTML, n.nodeName > 'H3'); else { if (!sec) { if (!n.textContent.trim()) continue; open(''); } sec.appendChild(n); } }
  }
  /* the words beside a picture belong to where he stands in it: the innermost place that has its own, or the whole */
  const partFor = (e) => { const has = partsOf(e.f.text).map(([n]) => n); return e.rooms.find((n) => has.includes(n)) ?? null; };
  const said = (e, part) => (partsOf(e.f.text).find(([n]) => n === part) || [0, ''])[1];
  function tell(e) {
    const l = boxesOf(said(e, partFor(e))); write(e.hd, e.f.title || e.id); if (e.edit) return;
    while (e.says.length > l.length) { const q = e.says.pop(); size.unobserve(q.box); q.box.remove(); }
    while (e.says.length < l.length) { const box = el('div', 'say', e.words), grip = el('div', 'grip', box), body = el('div', 'body', box); for (const g of ['e', 'w', 's', 'se', 'sw']) el('i', '', grip).dataset.g = g; box.dataset.n = e.says.length; const n = e.says.length; e.says.push({ box, body, text: el('div', 'text', body), sign: signed(box, () => passage(e, n)) }); size.observe(box); }
    l.forEach((t, n) => { set(e.says[n].text, t); e.says[n].sign(); arrange(e, n); }); e.relit(); e.box.classList.toggle('worded', e.says.some((q) => q.text.querySelector('.tx')));   // said here, for its words may be lent
  }
  /* where he put a box of words and how large he made it, measured from its picture; a box he never touched has no entry */
  const spot = (e, n) => places[e.id + '#' + n] || null, pictured = (e) => !!e.f.kind;
  function arrange(e, n) {
    const { box, body } = e.says[n], q = spot(e, n) || {}, free = q.x != null && pictured(e), px = (v) => (v == null ? '' : v + 'px'); box.classList.toggle('free', free); box.classList.toggle('narrow', q.w != null && q.w < 560); box.style.left = px(free ? q.x : null); box.style.top = px(free ? q.y : null); box.style.width = px(q.w);
    const k = parseFloat(getComputedStyle(e.box).getPropertyValue('--k')) || 1; body.style.height = q.h == null ? '' : q.h / k + 'px'; body.classList.toggle('short', q.h != null);
  }
  REVELIO.onStand = (uid, rooms) => { const e = E.get(uid.split('~')[0]); if (!e || e.uid !== uid) return; if (rooms.join('\n') !== e.rooms.join('\n')) { e.rooms = rooms; tell(e); soon(); stand(); } say(); };
  function edit(e, n = 0) {
    if (!store.edit || e.edit || e.drawing) return; const part = partFor(e), words = (t) => boxesOf((partsOf(t).find(([k]) => k === part) || [0, ''])[1])[n] || ''; let base = e.f.text, asked = false; const box = el('textarea', 'edit'), note = el('p', 'note'); box.value = words(base); box.spellcheck = false; e.says[n].body.classList.remove('short'); e.says[n].body.style.height = ''; e.says[n].text.replaceChildren(box, note);
    const fit = () => { box.style.height = 'auto'; box.style.height = box.scrollHeight + 2 + 'px'; }, close = () => { if (!e.edit) return; e.edit = null; tell(e); };
    const save = async () => { if (!e.edit || asked) return; if (box.value.trim() === words(base)) return close(); asked = true; const all = withPart(base, part, withBox((partsOf(base).find(([k]) => k === part) || [0, ''])[1], n, box.value)), r = await store.edit(e.id, base, all); asked = false; if (!e.edit) return; if (r.ok) { if (n && !box.value.trim()) for (let i = n; i < e.says.length; i++) keepSpot(e, i, spot(e, i + 1)); e.f.text = all; close(); } else { base = r.text; note.textContent = r.note; box.focus(); } };
    e.edit = { latest(t) { if (words(t) === box.value.trim()) base = t; } };
    box.addEventListener('input', fit); box.addEventListener('blur', save); box.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Escape') close(); else if (k.key === 'Enter' && (k.metaKey || k.ctrlKey)) save(); }); fit(); box.focus({ preventScroll: true });
  }
  /* the place of a box, kept with the board; nothing: back to where the layout puts it */
  function keepSpot(e, n, q) { const k = e.id + '#' + n; if (!q && !places[k]) return; if (q) places[k] = q; else delete places[k]; store.move(k, q); }
  const size = new ResizeObserver(() => soon());
  function put(id, src, live) {
    let e = E.get(id); if (e && e.src === src) return null; const old = e && e.f; e = e || make(id); e.src = src; const f = (e.f = parse(src));
if (e.edit) e.edit.latest(f.text); tell(e);
    const same = old && old.code === f.code && old.kind === f.kind && old.rel.from === f.rel.from; layout();
    return same ? null : e;
  }
  let line = Promise.resolve(); const gen = { n: 0 };
  function take(files, live, look) {   // files: [[id, src]] in their order; look: the agent may be waiting for pictures of what was there already
    const g = gen.n, fresh = [], ready = files.filter(([id, src]) => { const f = parse(src); if (!f.rel.draft || wanted.has(id)) { drafts.delete(id); return true; } const d = drafts.get(id); if (!d || d.src !== src) { const n = { id, src, f, trial: [], marks: [], errs: [] }; drafts.set(id, n); fresh.push(n); } return false; });
    for (const d of fresh) line = line.then(async () => { if (g === gen.n && drafts.get(d.id) === d) { await rehearse(d, true, () => drafts.get(d.id) === d); say(); } });
    const todo = ready.map(([id, src]) => put(id, src, live)).filter(Boolean), also = [...E.values()].filter((e) => !todo.includes(e) && lineage(e).some((x) => todo.includes(x)));
    const first = beside ? todo.find((e) => !e.uid) : todo[0];   // he is not called away from what he reads, but for something new
    if (live && first && E.size > todo.length) { if (inView(first) && !beside) led = first.id; else flyTo(first.id); }
    line = line.then(async () => { for (const e of [...todo, ...also]) { if (g !== gen.n) return; e.frame = null; await rehearse(e, live); }
      for (const e of [...todo, ...also]) { if (g !== gen.n) return; await draw(e, live && todo.includes(e)).catch((x) => e.errs.push(String(x.message || x))); } say(); });
    const seen = line; if (look && !live) line = line.then(async () => { for (const e of todo) { if (g !== gen.n) return; if (E.get(e.id) === e) await rehearse(e, true); } });   // he does not wait for them
    return seen;
  }
  function drop(id) { const e = E.get(id); if (!e) return; if (e === pinned) release(); if (e === beside || e === scene) leave(); if (e.uid) REVELIO.close(e.uid); size.unobserve(e.box); size.unobserve(e.ctl); e.box.remove(); E.delete(id); picked.delete(id); layout(); }

  const kOf = (e) => parseFloat(getComputedStyle(e.box).getPropertyValue('--k')) || 1;   // how much larger than usual its picture is, and with it its words

  /* ---- where things go: the main line runs down, a detour grows out to the right, parts of one whole stay close ---- */
  let frame = 0; const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; layout(); }); };
  /* a formula is seen whole: where the column is narrower than it, it is set smaller, and only a very long one still has to be scrolled */
  const squeeze = (box) => { for (const d of box.querySelectorAll('.katex-display, .tb')) { const w = d.clientWidth, t = d.classList.contains('tb') ? d.firstElementChild : d; if (!w || d.fits === w) continue; t.style.fontSize = ''; d.fits = w; const k = w / d.scrollWidth; if (k < 1) t.style.fontSize = t === d ? Math.max(.62, k * .99) * 100 + '%' : Math.max(.72, k * .97) * parseFloat(getComputedStyle(t).fontSize) + 'px'; } };
  document.fonts.addEventListener('loadingdone', () => { for (const d of root.querySelectorAll('.katex-display, .tb')) d.fits = 0; for (const e of E.values()) e.titled = null; soon(); });   // measured before its letters were there, it would seem narrower than it is
  /* how far an element reaches: its picture and its words, wherever he put them, and above them all its title */
  function measure(e) {
    extent(e); const k = kOf(e), span = e.w - e.l, t = e.top.style, is = [e.hd.wrote, e.out.hidden ? '' : e.out.wrote, k, span].join('\n'), at = e.l + ' ' + e.t;
    if (e.titled !== is) { e.titled = is; t.setProperty('--span', span + 'px'); t.setProperty('--s', 1); e.head = e.top.offsetHeight; t.removeProperty('--s'); }   // as high as it is seen from near by, whatever the board is zoomed to
    if (e.topAt !== at) { e.topAt = at; t.left = e.l + 'px'; t.bottom = `calc(100% + ${-e.t}px)`; } e.t -= e.head;
  }
  function extent(e) {
    const at = (n) => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]; e.pw = e.pic.offsetWidth; const l = [...(e.pw ? [at(e.pic)] : []), ...(e.away || e.says.map((q) => at(q.box)))]; if (!e.pw) { e.pw = e.w = e.box.offsetWidth; e.h = Math.max(e.box.offsetHeight, ...l.map((q) => q[1] + q[3])); e.l = e.t = 0; return; }
    e.l = Math.min(0, ...l.map((q) => q[0])); e.t = Math.min(0, ...l.map((q) => q[1])); e.w = Math.max(...l.map((q) => q[0] + q[2])); e.h = Math.max(...l.map((q) => q[1] + q[3]));
  }
  let order = [], ways = [], tail = null;   // in what order they stand, which two each line joins, and the last on the main line
  function layout() { for (const e of E.values()) squeeze(e.words);
    const all = [...E.values()].sort((a, b) => rank.get(a.id) - rank.get(b.id)), way = board.route.map(([k]) => E.get(k)).filter(Boolean); for (const e of all) delete e.f.rel.after; way.forEach((e, i) => { if (i) e.f.rel.after = way[i - 1].id; });   // the main line: one after the other, as they stand in the note
    const kids = (id, k) => all.filter((e) => e.f.rel[k] === id), free = [], done = new Set(), wide = [], left = [], own = []; let last = null; for (const e of all) origin(e); for (const e of all) measure(e);
    const place = (e, c, y) => {
      if (done.has(e)) return; done.add(e); e.c = c; wide[c] = Math.max(wide[c] || 0, c ? e.w : e.w - e.pw / 2); left[c] = Math.max(left[c] || 0, -e.l); e.y0 = Math.max(y, free[c] === undefined ? -1e9 : free[c]) + e.head;
      free[c] = e.y0 + e.h + NEXT; if (!c) last = e;
      for (const o of kids(e.id, 'with')) { free[c] = e.y0 + e.h + TOGETHER; place(o, c, free[c]); }
      for (const o of kids(e.id, 'off')) place(o, c + 1, e.y0 - e.head);
      for (const o of kids(e.id, 'after')) place(o, c, free[c]);
    };
    for (const e of all) { const r = e.f.rel; if (!['after', 'off', 'with'].some((k) => r[k] && E.has(r[k]) && r[k] !== e.id)) own.push(e); }
    const line = board.route.map(([k]) => k.split('@')[0]), turn = (e) => { const i = line.indexOf(e.id); return i < 0 ? line.length : i; }; own.sort((a, b) => turn(a) - turn(b));   // the route says what comes first, not which file was written first: a copied board has no such order
    const main = new Set(line), aside = (e) => main.size && !main.has(e.id) && own.some((o) => main.has(o.id)); for (const e of own) if (!aside(e)) place(e, 0, free[0] ?? 0);
    for (const e of own) if (aside(e)) { const was = all.slice(0, all.indexOf(e)).filter((o) => done.has(o) && !o.c).pop(); place(e, 1, was ? was.y0 - was.head : 0); }   // it came up on the way and belongs to nothing on the route: it stands beside what he had last
    for (const e of all) if (!done.has(e)) place(e, 0, free[0] ?? 0); order = [...done];
    const from = [0, AXIS + (wide[0] || 0) + SIDE + (left[1] || 0)]; for (let c = 2; c < wide.length; c++) from[c] = from[c - 1] + wide[c - 1] + SIDE + left[c];
    for (const e of all) { e.x0 = e.c ? from[e.c] : AXIS - e.pw / 2; e.x = e.x0 + (e.at ? e.at.x : 0); e.y = e.y0 + (e.at ? e.at.y : 0); e.box.style.transform = `translate(${e.x}px,${e.y}px)`; }
    write(head, board.title); const top = all.length ? Math.min(...all.map((e) => e.y + e.t)) : 0, first = order.find((e) => !e.c); head.style.transform = `translate(${first ? first.x + first.l : 0}px,${top}px) translateY(-100%) scale(var(--s))`;
    const ahead = route().filter((s) => !s.done); while (stubs.length > ahead.length) stubs.pop().remove(); while (stubs.length < ahead.length) stubs.push(el('div', 'stub', world));
    const k = last ? kOf(last) : 1; ahead.forEach(({ id, title }, i) => { const s = stubs[i], d = drafts.has(id); write(s, title); s.classList.toggle('drawing', d); s.onclick = d ? () => { wanted.add(id); sync(latest); } : null; s.style.setProperty('--k', k); s.y = (last ? last.y + last.h + NEXT * .6 : 0) + i * 62 * k; s.mid = s.y + 15 * k; s.x = last ? last.x + last.l : 0; s.style.transform = `translate(${s.x}px,${s.y}px)`; });
    tail = last; wire(last); frames(); marks(); paint(); follow(); const seen = aim && E.get(aim.id); if (seen && aim.was !== extents(seen)) show(aim.id, 420, aim.title);   // it turned out another size: look again
  }
  /* the steps he was promised: an element, or a place inside of one, written "element@place" */
  const route = () => board.route.map(([key, title]) => { const [id, room] = key.split('@'), e = E.get(id); return { id, room: room || null, title, done: !!e && (!room || (e.insides || e.held || new Set()).has(room)) }; });

  /* the way from one to the next, drawn like the small tree at the edge: every element has a point beside its title, at its upper left corner, and the line runs from point to point down that margin, where nothing stands.
     What a question brought up leaves its element to the right and turns into the point of the new one */
  const LANE = 28, MID = 30.75;   // from the title to the way, and from what stands under the title to the middle of its last line (board.css)
  const point = (e) => ({ x: e.x + e.l - LANE, y: e.y + e.t + e.head - MID * kOf(e) });
  function wire(last) {
    const at = new Map(order.map((e) => [e, point(e)])), foot = (e) => e.y + e.h, num = (v) => Math.round(v * 10) / 10, R = 14; for (const [e, q] of at) e.mark = q; let lines = '', fades = ''; ways = [];
    const down = (a, b) => { const p = at.get(a), q = at.get(b), y1 = Math.max(p.y, foot(a)), y2 = Math.min(q.y, b.y + b.t), k = (y2 - y1) / 2; return Math.abs(p.x - q.x) < 1 ? `M${num(p.x)} ${num(p.y)}V${num(q.y)}` : y2 - y1 > 30 ? `M${num(p.x)} ${num(p.y)}V${num(y1)}C${num(p.x)} ${num(y1 + k)} ${num(q.x)} ${num(y2 - k)} ${num(q.x)} ${num(y2)}V${num(q.y)}` : bend(p, q); };
    const bend = (p, q) => { const k = Math.max(60, Math.abs(q.y - p.y) / 2); return `M${num(p.x)} ${num(p.y)}C${num(p.x)} ${num(p.y + k)} ${num(q.x)} ${num(q.y - k)} ${num(q.x)} ${num(q.y)}`; };
    const across = (a, b, i) => {
      const q = at.get(b), x1 = a.x + a.w, kids = order.filter((o) => o !== a && E.get(o.f.rel.off) === a).sort((m, n) => at.get(m).y - at.get(n).y), t = Math.max(x1 + 34, Math.min(...kids.map((o) => at.get(o).x).filter((x) => x > x1 + 34 + R)) - 44), on = kids.filter((o) => at.get(o).x >= t + R);
      if (!on.includes(b)) return q.y > foot(a) ? down(a, b) : bend(at.get(a), q);   // he has put it somewhere else
      const n = on.indexOf(b), y1 = Math.min(foot(a) - 40, Math.max(a.y + a.t + 17, at.get(on[0]).y)), y0 = n ? at.get(on[n - 1]).y : y1, v = q.y - y0, c = Math.min(R, Math.abs(v) / 2), g = Math.sign(v), turn = `V${num(q.y - g * c)}Q${num(t)} ${num(q.y)} ${num(t + c)} ${num(q.y)}H${num(q.x)}`; if (n) return `M${num(t)} ${num(y0)}${turn}`;   // it leaves the line of the one before
      fades += `<linearGradient id="from${i}" gradientUnits="userSpaceOnUse" x1="${num(x1)}" y1="0" x2="${num(t)}" y2="0"><stop offset="0" stop-color="#eef0f8" stop-opacity="0"/><stop offset="1" stop-color="#eef0f8"/></linearGradient>`;
      return [Math.abs(v) < 1 ? `M${num(x1)} ${num(y1)}H${num(q.x)}V${num(y1 + .01)}` : `M${num(x1)} ${num(y1)}H${num(t - c)}Q${num(t)} ${num(y1)} ${num(t)} ${num(y1 + g * c)}${turn}`, `url(#from${i})`];
    };
    const group = (e) => { let w; while ((w = order.filter((o) => o.f.rel.with === e.id && o !== e).pop())) e = w; return e; }, prev = (e) => { const l = order.filter((o) => o.f.rel.with === e.f.rel.with && o !== e && order.indexOf(o) < order.indexOf(e)).pop(); return l || E.get(e.f.rel.with); };
    order.forEach((e, i) => { const r = e.f.rel, off = E.get(r.off), a = E.get(r.after), w = E.get(r.with), from = off && off !== e ? off : a && a !== e ? group(a) : w && w !== e ? prev(e) : null, d = !from ? null : from === off ? across(off, e, i) : down(from, e); if (d) ways.push([from, e]); if (d) lines += Array.isArray(d) ? `<path class="side" d="${d[0]}" style="stroke:${d[1]}"/>` : `<path class="${e.c ? 'side' : ''}" d="${d}"/>`; });
    if (last && stubs.length) { const p = at.get(last); lines += `<path class="ahead" d="M${num(p.x)} ${num(p.y)}V${num(stubs[stubs.length - 1].mid)}"/>`; }
    const only = order.length + stubs.length < 2 ? ' only' : '', dots = [...at].map(([e, q]) => ['ring', 'dot'].map((k) => `<circle class="${k}${e.c ? ' side' : ''}${only}${picked.has(e.id) ? ' on' : ''}" data-of="${CW.esc(e.id)}" cx="${num(q.x)}" cy="${num(q.y)}"/>`).join('')).join('') + (last ? stubs.map((s) => `<circle class="ahead" cx="${num(at.get(last).x)}" cy="${num(s.mid)}"/>`).join('') : '');
    links.innerHTML = (fades && `<defs>${fades}</defs>`) + lines + dots;
  }

  /* ---- how one thing led to another. The steps he was promised run straight down; what a question brought up grows out of the element, the place or the part it was asked about, as deep as he goes ---- */
  const named = (id, room) => { const s = route().find((s) => s.id === id && s.room === room), e = E.get(id); return s ? s.title : room || (e && e.f.title) || id; };
  /* above the title of such an element stands what it came out of; pointing at it lights that up, and a click leads there */
  function origin(e) {
    const p = E.get(e.f.rel.off), { room, part } = (p && e.f.spot) || {}; e.out.hidden = !p || p === e; if (e.out.hidden) return;
    const word = part && linksIn(p.f.text).find(([t, l]) => t && l.includes(part)), came = [named(p.id, room || null), word ? word[0].replace(/[*`]/g, '') : ''].filter(Boolean).join(' › '); write(e.out, came);
    const light = (v) => { if (!v || (part && p.parts && p.parts.has(part))) p.shine(v ? [part] : null); };
    e.out.onpointerenter = () => light(true); e.out.onpointerleave = () => light(false);
    e.out.onclick = () => { e.out.blur(); light(false); go(p.id, room || null); clearTimeout(p.lit); p.lit = setTimeout(() => { light(true); p.lit = setTimeout(() => light(false), 1800); }, room ? 950 : 700); };   // once he is there
  }
  const go = (id, room) => { flyTo(id); const e = E.get(id); if (!e.uid) return; if (room) REVELIO.into(e.uid, room); else REVELIO.back(e.uid, null, 900); };

  /* the same as a small tree at the edge of the window, with the place where he is */
  const rail = $('#rail'); let steps = [];
  function marks() {
    const l = [], find = (id, room = null) => { const i = l.findIndex((s) => s.id === id && s.room === room); return i < 0 ? null : i; };
    for (const e of order) {
      const q = e.f.rel, up = q.off && E.has(q.off) ? find(q.off, (e.f.spot || {}).room || null) ?? find(q.off) : find(q.after) ?? find(q.with); l.push({ id: e.id, room: null, title: named(e.id, null), lane: up === null ? e.c : l[up].lane + (q.off && E.has(q.off) ? 1 : 0), up });
      const me = l.length - 1; for (const r of e.insides || []) if (board.route.some(([k]) => k === e.id + '@' + r) || partsOf(e.f.text).some(([n]) => n === r)) l.push({ id: e.id, room: r, title: named(e.id, r), lane: l[me].lane + 1, up: me });
    }
    let last = l.map((s, i) => (s.lane || s.room ? -1 : i)).reduce((a, i) => Math.max(a, i), -1); for (const s of route()) if (!s.done) { const up = s.room ? find(s.id) : last < 0 ? null : last; l.push({ id: s.id, room: s.room, title: s.title, lane: s.room ? 1 : 0, up, ahead: true }); if (!s.room) last = l.length - 1; }
    const was = JSON.stringify(l); steps = l; if (was !== rail.dataset.is) {
      rail.dataset.is = was; const ROW = 22, gap = Math.min(12, 34 / Math.max(1, ...l.map((s) => s.lane))), x = (i) => 9 + l[i].lane * gap, y = (i) => ROW * (i + .5);
      const tie = (s, i) => { const u = s.up, k = Math.min(7, gap); return u === null ? '' : `<path class="${s.ahead ? 'ahead' : ''}" d="${s.lane === l[u].lane ? `M${x(u)} ${y(u) + 6}V${y(i) - 6}` : `M${x(u)} ${y(u) + 6}V${y(i) - k}Q${x(u)} ${y(i)} ${x(u) + k} ${y(i)}H${x(i) - 5}`}"/>`; };
      rail.innerHTML = `<svg width="60" height="${ROW * l.length}" aria-hidden="true">${l.map(tie).join('')}${l.map((s, i) => (s.ahead || s.room ? '' : `<circle class="ring${picked.has(s.id) ? ' on' : ''}" data-of="${CW.esc(s.id)}" cx="${x(i)}" cy="${y(i)}" r="5.6"/>`)).join('')}${l.map((s, i) => `<circle class="dot ${s.ahead ? 'ahead' : s.room ? 'in' : ''}" cx="${x(i)}" cy="${y(i)}" r="${s.room ? 2.2 : 2.6}"/>`).join('')}</svg>`;
      l.forEach((s, i) => { const b = el('button', s.ahead ? 'ahead' : '', rail); b.type = 'button'; b.disabled = !!s.ahead; b.style.paddingLeft = x(i) + 14 + 'px'; write(el('span', '', b), s.title); b.setAttribute('aria-label', bare(s.title)); b.onclick = () => { b.blur(); go(s.id, s.room); }; });
    }
    rail.hidden = l.length < 2; stand();
  }
  const stand = () => { const id = looking()[0], e = id && E.get(id), room = e && e.rooms.find((r) => steps.some((s) => s.id === id && s.room === r)) || null, dots = rail.querySelectorAll('.dot'); rail.querySelectorAll('button').forEach((b, i) => { const on = steps[i].id === id && steps[i].room === room && !steps[i].ahead; for (const n of [b, dots[i]]) n.classList.toggle('here', on); if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); light(); };

  /* where he has not placed the words himself, they stand beside the picture if the window has room for both, else under it */
  function fitWords() {
    const vw = root.clientWidth, slim = vw < 620, side = vw >= 1180, turned = side !== root.classList.contains('beside') && E.size; root.classList.toggle('beside', side); root.classList.toggle('slim', slim); root.style.setProperty('--w', (slim ? vw - 24 : 900) + 'px');
    const at = vw < 900 ? 'below' : words, other = at !== root.dataset.words || (vw < 900) !== root.classList.contains('low'), e = beside, line = e && (turned || other) && here(); if (e && line !== false) { back(e); layout(); } if (line && (at === 'below') !== (root.dataset.words === 'below')) line.y = null; lodge(); if (e && line !== false) { away(e); layout(); hold(line); }
    if (turned || (e && other)) { const at = looking()[0]; layout(); REVELIO.moved(); if (at && (e || cam.z >= .5)) flyTo(at, 0); }
  }

  /* ---- reading: the words of one element stand beside the board and stay there, while the board goes on being moved and zoomed. They are the same words, lent from their place: what they point at still lights up, and they can be edited.
     On the board their place is kept, so nothing else moves ---- */
  const panel = $('#read'), column = $('.col', panel), name = $('h2', panel), next = $('.next', panel), edge = $('.edge', panel), where = [...panel.querySelectorAll('.where button')], bar = $('#bar'), opener = $('#reading'); let beside = null, words = 'left';   // the one he reads, and where he likes its words to stand
  const sizes = { wide: null, tall: null };   // how much room he has given them
  /* at the left, at the right or below; a narrow window has them below in any case */
  function lodge() {
    const vw = root.clientWidth, low = vw < 900, at = low ? 'below' : words, size = (n, v, least, most) => { if (v) root.style.setProperty(n, Math.round(Math.max(least, Math.min(v, most))) + 'px'); else root.style.removeProperty(n); };
    root.dataset.words = at; root.classList.toggle('low', low); for (const b of where) b.setAttribute('aria-pressed', String(b.dataset.at === words)); size('--side', sizes.wide, 320, Math.min(860, vw * .56)); size('--tall', sizes.tall, 200, root.clientHeight * .7);
  }
  const readable = (e) => !!e && (!!e.edit || e.says.some((q) => q.text.textContent.trim()));
  const away = (e) => { e.away = e.says.map(({ box: n }) => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]); column.insertBefore(e.words, next); e.box.classList.add('lent'); lines.observe(e.words); }, back = (e) => { e.away = null; for (const a of e.words.getAnimations()) a.cancel(); lines.unobserve(e.words); e.pic.after(e.words); e.box.classList.remove('lent'); };
  /* the line he is at: the first that is in view. It is in view again, and at the same height if it can be, when the words have gone to another place or got another width */
  const LINES = '.sec > h3, .tx > :not(ul, ol), .tx li';
  const lineAt = (e, top) => { for (const n of e.words.querySelectorAll(LINES)) { const r = n.getBoundingClientRect(); if (r.bottom > top + 24) return r.top < root.clientHeight ? { n, y: r.top } : null; } return null; };
  const here = () => (column.scrollTop > 30 ? lineAt(beside, column.getBoundingClientRect().top) : null);   // null at the beginning
  const hold = (at) => { if (at && at.n.isConnected) column.scrollTop += at.n.getBoundingClientRect().top - (at.y ?? column.getBoundingClientRect().top + 30); };
  /* how far he is, and how much there is: a small bar at the side that is away from the picture, there only if the words are longer than their room. It can be taken, and the keys that turn pages turn these */
  function roll() {
    const room = column.clientHeight, more = column.scrollHeight - room; bar.hidden = !beside || more < 3; if (bar.hidden) return 0; const track = room - 32 - (root.dataset.words === 'below' && !root.classList.contains('low') ? 44 : 0), size = Math.max(40, track * room / (room + more)), way = track - size;   // below it ends above the buttons in the corner
    bar.style.height = size + 'px'; bar.style.transform = `translateY(${column.getBoundingClientRect().top - root.getBoundingClientRect().top + 16 + way * Math.min(1, column.scrollTop / more)}px)`; return more / way;
  }
  let still = 0; column.addEventListener('scroll', () => { roll(); bar.classList.add('on'); clearTimeout(still); still = setTimeout(() => bar.classList.remove('on'), 900); }, { passive: true });
  /* what is taken is held until it is let go of */
  const taken = (n, start) => n.addEventListener('pointerdown', (k) => { if (k.button) return; k.preventDefault(); n.setPointerCapture(k.pointerId); n.classList.add('held'); const [move, done] = start(k), end = () => { n.classList.remove('held'); for (const t of ['pointerup', 'pointercancel']) n.removeEventListener(t, end); n.removeEventListener('pointermove', move); if (done) done(); }; n.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, end); });
  taken(bar, (k) => { const was = column.scrollTop, by = roll(); return [(m) => { column.scrollTop = was + (m.clientY - k.clientY) * by; }]; });
  function turn(key) { const page = column.clientHeight * .85, by = { ArrowDown: 90, ArrowUp: -90, PageDown: page, PageUp: -page, Home: -1e7, End: 1e7 }[key]; if (!by) return false; column.scrollBy({ top: by, behavior: quiet ? 'auto' : 'smooth' }); return true; }
  const lines = new ResizeObserver(() => roll()); lines.observe(column);
  /* whose picture is seen while he reads: that of the element, or, beside words without one, the picture before it. The view stays with it: its middle is always somewhere on the picture, and it is never smaller than whole */
  let scene = null; const inked = (e) => ({ x: e.x, y: e.y, w: e.pw, h: reach(e) });
  function within(c, q = inked(scene)) { const v = eye(), x = v.x + v.w / 2, y = v.h / 2, in_ = (v, a, b) => Math.max(a, Math.min(b, v)); return { z: c.z, x: x - in_((x - c.x) / c.z, q.x, q.x + q.w) * c.z, y: y - in_((y - c.y) / c.z, q.y, q.y + q.h) * c.z }; }
  const framed = (e) => { const v = eye(), p = Math.min(36, v.w * .035), b = pictured(e) ? inked(e) : { x: e.x, y: e.y, w: e.w, h: 1 }; return frameOf(b, p, 1.6); };
  function follow() {   // its name, and where the way goes on
    if (beside && !readable(beside)) leave(); opener.hidden = ![...E.values()].some((e) => pictured(e) && readable(e)); opener.classList.toggle('on', !!beside); root.classList.toggle('reading', !!beside); roll(); if (!beside) return; write(name, beside.f.title || beside.id); const e = order.slice(order.indexOf(beside) + 1).find(readable); next.hidden = !e; if (e) { write(next.firstChild, e.f.title || e.id); next.onclick = () => { next.blur(); flyTo(e.id, 900); }; }
  }
  let stays = false;   // it stood there before
  const earlier = (e) => { const l = order.filter(pictured), i = order.indexOf(e); return l.filter((q) => order.indexOf(q) < i).pop() || l[0] || null; };
  function see(e) { stays = !!e && scene === e; if (scene) scene.box.classList.remove('scene'); scene = e; if (e) e.box.classList.add('scene'); }
  function lay(e) { if (beside === e) return; const was = beside; aim = null; if (was) { if (was.edit) document.activeElement.blur(); was.dim(); back(was); } beside = e; if (pinned !== e) release(); away(e); panel.dataset.el = e.id; see(pictured(e) ? e : scene || earlier(e)); if (picked.size !== 1 || !picked.has(e.id)) select([e.id]); column.scrollTop = 0; layout(); if (was && !quiet) { for (const n of [name, e.words, next]) n.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,.7,.2,1)' }); } stand(); say(); keep(); }
  let came = null, turned = 0;   // what he saw when he opened it, and when he last went in or out
  const calm = { duration: 620, easing: 'cubic-bezier(.22,.7,.2,1)' };
  function open(e, from = cam) {
    came = { id: e.id, cam: { ...from } }; turned = performance.now(); const at = lineAt(e, 0), r = e.words.getBoundingClientRect(), z = cam.z * kOf(e), seen = at && z > .4 && r.right > 0 && r.left < root.clientWidth && r.top < root.clientHeight; panel.hidden = false; lay(e);
    const below = root.dataset.words === 'below', top = column.getBoundingClientRect().top; if (seen && at.n !== e.words.querySelector(LINES)) hold(below ? { n: at.n, y: null } : { n: at.n, y: at.y + Math.max(0, top - Math.max(0, at.y)) });
    if (!quiet) { const to = e.words.getBoundingClientRect(), y = seen ? at.n.getBoundingClientRect().top : 0, origin = { transformOrigin: `0 ${y - to.top}px` };
      e.words.animate(seen && !below ? [{ ...origin, transform: `translate(${r.left + parseFloat(getComputedStyle(e.words).paddingLeft) - to.left}px,${at.y - y}px) scale(${z})` }, { ...origin, transform: 'none' }] : [{ opacity: 0, transform: below ? 'translateY(24px)' : `translateX(${root.dataset.words === 'left' ? -24 : 24}px)` }, { opacity: 1, transform: 'none' }], calm);
      for (const q of [name, next]) q.animate([{ opacity: 0 }, { opacity: 1 }], calm); panel.animate([{ '--veil': 0 }, { '--veil': 1 }], calm); }
    flyTo(e.id, 760);
  }
  function leave() { const e = beside; if (!e) return null; if (e.edit) document.activeElement.blur(); e.dim(); back(e); beside = came = null; release(); see(null); panel.hidden = true; delete panel.dataset.el; return e; }
  function shut() {   // back to the board as he saw it before. Has he gone on to another one that was not to be seen then, it stands where the first one stood
    const was = came, e = leave(), first = was && E.get(was.id); aim = null; select([]); layout(); turned = performance.now();
    if (!was) show(e.id, 700); else { const to = { ...was.cam }; if (first && first !== e && !there(e, to)) { to.x += (first.x - e.x) * to.z; to.y += (first.y - e.y) * to.z; } fly(to, 700); }
    if (!quiet) e.words.animate([{ opacity: 0 }, { opacity: 1 }], calm); stand(); say(); keep();
  }
  opener.onclick = () => { opener.blur(); if (beside) return shut(); const one = picked.size === 1 && E.get([...picked][0]), l = looking().map((id) => E.get(id)).filter(readable), e = readable(one) ? one : l.find(pictured) || l[0] || order.find(readable); if (e) open(e); };
  /* their edge can be taken, and a double click gives it back its place. If the board itself had brought the picture into view it does so again for the room that is left; else what he had in the middle stays in the middle */
  const held = () => { const v = eye(); return { look: !!aim && aim.id === beside.id, x: v.x + v.w / 2, y: v.h / 2 }; }, settleIn = (was, ms) => { if (was.look) return flyTo(beside.id, ms); const v = eye(), c = { x: cam.x + v.x + v.w / 2 - was.x, y: cam.y + v.h / 2 - was.y, z: cam.z }; fly(scene ? within(c) : c, ms); };
  taken(edge, (k) => {
    const at = here(), at0 = root.dataset.words, tall = at0 === 'below', sum = tall ? panel.offsetHeight + k.clientY : at0 === 'left' ? panel.offsetWidth - k.clientX : panel.offsetWidth + k.clientX, was = held(); let moved = false;
    return [(m) => { const d = tall ? m.clientY - k.clientY : m.clientX - k.clientX; if (!moved && Math.abs(d) < 3) return; moved = true; sizes[tall ? 'tall' : 'wide'] = tall ? sum - m.clientY : at0 === 'left' ? sum + m.clientX : sum - m.clientX; lodge(); squeeze(beside.words); hold(at); }, () => { if (!moved || !beside) return; layout(); hold(at); if (was.look) settleIn(was, 420); else stand(); keep(); }];
  });
  edge.addEventListener('dblclick', () => { const at = here(), was = held(); sizes[root.dataset.words === 'below' ? 'tall' : 'wide'] = null; lodge(); layout(); hold(at); if (was.look) settleIn(was, 420); keep(); });
  function place(at) {
    if (at === words) return; if (!beside) { words = at; return lodge(); } const line = here(), was = held(), from = root.dataset.words; words = at; lodge(); if (line && (from === 'below') !== (at === 'below')) line.y = null; layout(); hold(line); settleIn(was, 620);
    if (!quiet && panel.checkVisibility()) { const [x, y] = { left: [-24, 0], right: [24, 0], below: [0, 24] }[root.dataset.words]; for (const n of [name, beside.words, next]) n.animate([{ opacity: 0, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], calm); panel.animate([{ '--veil': 0 }, { '--veil': 1 }], calm); } stand(); keep();
  }
  for (const b of where) b.onclick = () => { b.blur(); place(b.dataset.at); store.like({ words }); };

  /* ---- camera ---- */
  const cam = { x: 0, y: 0, z: 1 }; let flight = 0, settle = 0, before = null; const Z0 = .06, Z1 = 8;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving = () => { if (!world.style.willChange) world.style.willChange = 'transform'; };   // while it moves it is moved as one picture, and drawn sharp again where it comes to rest
  function paint() {
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`; pct.textContent = Math.round(cam.z * 100) + '%'; for (const n of [links, head, ...stubs, ...[...E.values()].map((e) => e.top)]) if (n.z !== cam.z) { n.z = cam.z; n.style.setProperty('--z', cam.z); }   // only to the few that keep their size on the screen: on the root it would be worked out anew for every line of every picture
    root.classList.toggle('far', cam.z < .5);
    clearTimeout(settle); settle = setTimeout(() => { world.style.willChange = ''; REVELIO.moved(); keep(); say(); stand(); }, 160);
  }
  let aim = null;   // what the board itself brought into view, until he takes the camera
  const stop = () => { flight++; aim = null; };
  function fly(to, ms = 650) { const me = ++flight, a = { ...cam }, t0 = performance.now(); if (quiet) ms = 0; if (ms) moving(); const step = (now) => { if (me !== flight) return; const p = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1, k = 1 - Math.pow(1 - p, 3), z = Math.exp(Math.log(a.z) + (Math.log(to.z) - Math.log(a.z)) * k), u = Math.abs(to.z - a.z) < 1e-4 ? k : (z - a.z) / (to.z - a.z); const wx = (q) => (root.clientWidth / 2 - q.x) / q.z, wy = (q) => (root.clientHeight / 2 - q.y) / q.z; cam.z = z; const cx = wx(a) + (wx(to) - wx(a)) * k, cy = wy(a) + (wy(to) - wy(a)) * k; cam.x = root.clientWidth / 2 - cx * z; cam.y = root.clientHeight / 2 - cy * z; if (p >= 1) Object.assign(cam, to); paint(); if (p < 1) requestAnimationFrame(step); }; step(t0); }
  const bounds = (L) => { const x = Math.min(...L.map((e) => e.x + e.l - LANE - 6)), y = Math.min(...L.map((e) => e.y + e.t)); return { x, y, w: Math.max(...L.map((e) => e.x + e.w)) - x, h: Math.max(...L.map((e) => e.y + e.h)) - y }; };
  /* the part of the window in which the board is seen: all of it, or what the words beside it leave */
  const eye = () => { const w = root.clientWidth, h = root.clientHeight, at = root.dataset.words, side = beside ? panel.offsetWidth : 0; return !beside ? { x: 0, w, h } : at === 'below' ? { x: 0, w, h: h - panel.offsetHeight } : { x: at === 'left' ? side : 0, w: w - side, h }; };
  const frameOf = (b, pad, zmax, top) => { const { x, w: vw, h: vh } = eye(), z = Math.max(Z0, Math.min(zmax, (vw - 2 * pad) / b.w, top ? 9 : (vh - 2 * pad) / b.h)); return { z, x: x + (vw - b.w * z) / 2 - b.x * z, y: top ? pad - b.y * z : (vh - b.h * z) / 2 - b.y * z }; };
  const pad = () => (root.clientWidth < 620 ? 12 : 44);
  /* an element is brought into view so that all of its picture and its controls are seen; only the words may run on below */
  const reach = (e) => Math.round(((e.ctl.offsetHeight ? e.ctl : e.fig).getBoundingClientRect().bottom - e.box.getBoundingClientRect().top) / cam.z), extents = (e) => e.w + 'x' + e.h + 'x' + (e.f.kind ? reach(e) : 0);
  const goal = (e, over = 0) => {
    if (e === beside) return !scene || (stays && !pictured(e)) ? { ...cam } : framed(scene);   // words without a picture leave him with the one he saw
    const b = bounds([e]), p = pad(); b.y -= over; const tall = e.f.kind ? reach(e) - e.t + over : 0; return frameOf(b, p, Math.min(1.15, tall ? Math.max(.52, (eye().h - 2 * p) / tall) : 9), true);
  };
  function show(id, ms, title = false) {
    const e = E.get(id); if (!e) return; if (beside && e !== beside) { if (readable(e)) lay(e); else { leave(); select([]); layout(); } }   // a picture without words is seen on the board
    led = id; fly(goal(e, title ? head.offsetHeight : 0), ms); aim = { id, title, was: extents(e) };
  }
  const flyTo = (id, ms) => show(id, ms);
  const whole = () => { REVELIO.home(scene.uid); fly(framed(scene), 420); aim = { id: beside.id, title: false, was: extents(beside) }; };
  const flyAll = () => { if (scene) return whole(); aim = null; const L = [...E.values()]; if (L.length) { const b = bounds(L); b.y -= 130; b.h += 130 + stubs.length * 74; fly(frameOf(b, 48, 1)); } };
  const start = (ms) => { const e = order[0]; if (e) return show(e.id, ms, true); const h = head.offsetHeight; fly(frameOf({ x: 0, y: -h, w: 900, h: 1 }, pad(), 1.15, true), ms); };
  const inView = (e) => { const v = eye(), a = cam.y + e.y * cam.z, x = cam.x + e.x * cam.z - v.x; return cam.z > .5 && a > -40 && a < v.h * .5 && x > -60 && x < v.w * .5; };
  const zoomAt = (px, py, f) => {
    moving(); if (scene) {   // the smaller it gets, the nearer it comes to the middle, until it stands there whole
      const q = inked(scene), whole = framed(scene), z = Math.min(Z1, Math.max(whole.z, cam.z * f)), k = z < cam.z ? Math.max(0, z - whole.z) / Math.max(1e-6, cam.z - whole.z) : 1, v = eye(), mid = (c) => [(v.x + v.w / 2 - c.x) / c.z, (v.h / 2 - c.y) / c.z], to = { z, x: px - (px - cam.x) * z / cam.z, y: py - (py - cam.y) * z / cam.z }, [a, b] = mid(to), [m, n] = mid(whole); stop();
      Object.assign(cam, within({ z, x: v.x + v.w / 2 - (m + (a - m) * k) * z, y: v.h / 2 - (n + (b - n) * k) * z }, q)); return paint();
    }
    stop(); const z = Math.min(Z1, Math.max(Z0, cam.z * f)); cam.x = px - (px - cam.x) * z / cam.z; cam.y = py - (py - cam.y) * z / cam.z; cam.z = z; paint();
  };
  REVELIO.zoom = () => cam.z;
  REVELIO.near = (n) => { const b = n.getBoundingClientRect(); return b.bottom > -80 && b.top < innerHeight + 80 && b.right > -80 && b.left < innerWidth + 80; };
  pct.onclick = () => { if (scene) return whole(); if (before) { fly(before); before = null; } else { const b = { ...cam }; flyAll(); before = b; } };
  const keep = () => { if (boardId) store.keep(boardId, { ...cam, ...(beside && { read: beside.id }), ...(sizes.wide && { wide: sizes.wide }), ...(sizes.tall && { tall: sizes.tall }) }); };

  /* the browser scrolls a clipped box to keep the caret in sight; here that has to be the camera's move */
  root.addEventListener('scroll', () => { const dx = root.scrollLeft, dy = root.scrollTop; if (!dx && !dy) return; root.scrollLeft = root.scrollTop = 0; stop(); cam.x -= dx; cam.y -= dy; paint(); });

  /* ---- what he moves comes to stand straight: a few pixels before it lines up with something he sees, it is there. First the line that joins two of them, then edges, like with like. Nothing is shown for it, and with cmd or ctrl held it goes exactly where the hand goes ---- */
  const WAY = 6, EDGE = 4, inSight = (e) => { const x = cam.x + e.x * cam.z, y = cam.y + e.y * cam.z; return x + e.l * cam.z < root.clientWidth && x + e.w * cam.z > 0 && y + e.t * cam.z < root.clientHeight && y + e.h * cam.z > 0; };
  /* the few that stand closest to it: with everything on the board to line up with, it would catch at every step */
  const around = (own, l, t, r, b, n = 3) => [...E.values()].filter((o) => !own.has(o) && inSight(o)).map((o) => [Math.hypot(Math.max(0, o.x + o.l - r, l - o.x - o.w), Math.max(0, o.y + o.t - b, t - o.y - o.h)), o]).sort((p, q) => p[0] - q[0]).slice(0, n).map((p) => p[1]);
  const nearest = (...lists) => { for (const [reach, pairs] of lists) { let d = null; for (const [is, to] of pairs) if (Math.abs(to - is) * cam.z <= reach && (d === null || Math.abs(to - is) < Math.abs(d))) d = to - is; if (d !== null) return d; } return 0; };
  const below = (e) => e.pic.offsetTop + e.pane.offsetTop + e.fig.offsetTop + e.fig.offsetHeight, inset = (e) => (e.f.kind === '2d' ? 34 : 0);   // where in its frame a drawing begins
  const straight = (X, Y) => [[[X, 0]].filter(() => Math.abs(Y) * cam.z > 24), [[Y, 0]].filter(() => Math.abs(X) * cam.z > 24)];   // moved down, it stays in its column; moved across, at its height
  function lineUp(on, all, X, Y) {   // elements: where they would be, and what stays where it is
    const own = new Set(all.map(([q]) => q)), [, sx, sy] = all.find(([q]) => q === on), ox = on.x0 + sx + X - on.x, oy = on.y0 + sy + Y - on.y, tx = [], ty = [], [x, y] = straight(X, Y);
    for (const [a, b] of ways) if (own.has(a) !== own.has(b)) { const [m, o] = own.has(a) ? [a, b] : [b, a]; tx.push([m.mark.x + ox, o.mark.x]); ty.push([m.mark.y + oy, o.mark.y]); }
    for (const o of around(own, on.x + ox + on.l, on.y + oy + on.t, on.x + ox + on.w, on.y + oy + on.h)) {
      x.push([on.mark.x + ox, o.mark.x]); y.push([on.mark.y + oy, o.mark.y]); if (!pictured(on) || !pictured(o)) continue;
      for (const k of [0, .5, 1]) x.push([on.x + ox + k * on.pw, o.x + k * o.pw]); y.push([on.y + oy, o.y], [on.y + oy + below(on), o.y + below(o)]);
    }
    return [X + nearest([WAY, tx], [EDGE, x]), Y + nearest([WAY, ty], [EDGE, y])];
  }
  function lineUpBox(on, n, g, from, X, Y) {   // a box of words, or the edge of it he pulls: what belongs to it comes first, its picture and the other boxes there; then the boxes of the next elements
    const k = kOf(on), tx = [], ty = [], far = [[], []], [ox, oy] = g === 'move' ? straight(X, Y) : [[], []], move = g === 'move', W = g === 'w' || g === 'sw', L = from.x + X, T = from.y + Y, R = L + from.w, B = T + from.h; let x = ox, y = oy; const left = (to, l = x) => { if (move || W) l.push([L, to]); }, right = (to) => { if (move || g === 'e' || g === 'se') x.push([R, to]); }, top = (to) => { if (move) y.push([T, to]); }, bottom = (to) => { if (move || g[0] === 's') y.push([B, to]); };
    if (pictured(on)) { const i = inset(on), h = below(on); left(i); right(on.pw - i); right(-40 * k); left(on.pw + 40 * k); top(17 * k); bottom(h - i); top(on.pic.offsetHeight + 44 * k); if (move) { x.push([(L + R) / 2, on.pw / 2]); y.push([(T + B) / 2, on.fig.offsetTop + on.fig.offsetHeight / 2]); } }
    for (const o of [on, ...around(new Set([on]), on.x + L, on.y + T, on.x + R, on.y + B)]) { if (o !== on) [x, y] = far; o.says.forEach(({ box: b }, i) => { if (o === on && i === n) return; const l = o.x - on.x + b.offsetLeft, t = o.y - on.y + b.offsetTop; left(l); right(l + b.offsetWidth); top(t); bottom(t + b.offsetHeight); if (o === on) { top(t + b.offsetHeight + 30 * k); bottom(t - 30 * k); } }); }
    const rest = Math.min(0, ...on.says.filter((q, i) => i !== n).map((q) => q.box.offsetLeft)); for (const [a, b] of ways) if (a === on || b === on) { const o = a === on ? b : a, to = o.mark.x + LANE - on.x; if (to <= rest) left(to, tx); }
    return [X + nearest([WAY, tx], [EDGE, ox], [EDGE, far[0]]), Y + nearest([WAY, ty], [EDGE, oy], [EDGE, far[1]])];
  }

  /* ---- hands: wheel pans, pinch zooms, space drags the canvas, an element moves by any part that isn't itself a control ---- */
  /* how it is shown what he chose. Its point on the way is lit; and the others step back, as long as it is in view and the board has not led him on to another one since. The rest of his program keeps which of the two he likes */
  let choice = 'apart', led = null; const how = $('#choice');
  const there = (e, c = cam) => { const v = eye(), x = c.x + e.x * c.z - v.x, y = c.y + e.y * c.z; return x < v.w - 40 && y < v.h - 40 && x + e.w * c.z > 40 && y + e.h * c.z > 40; };
  function light() {
    const l = [...picked].map((id) => E.get(id)).filter(Boolean); root.classList.toggle('chosen', l.length > 0); root.classList.toggle('apart', choice === 'apart' && (!led || picked.has(led)) && l.some((e) => there(e)));
    for (const n of root.querySelectorAll('circle[data-of]')) n.classList.toggle('on', picked.has(n.dataset.of));
  }
  function choose(c) { choice = c === 'point' ? c : 'apart'; how.dataset.is = choice; how.title = choice === 'point' ? 'Selected: its point is lit' : 'Selected: the others step back'; how.setAttribute('aria-label', how.title); light(); }
  how.onclick = () => { how.blur(); choose(choice === 'point' ? 'apart' : 'point'); store.like({ selection: choice }); };
  const like = (taste) => { choose(taste.selection); place(taste.words); };
  /* what he took hold of: the picture, or one box of its words */
  const frames = () => { const slim = root.classList.contains('slim'); for (const e of E.values()) { const on = picked.has(e.id), n = !on ? null : pictured(e) && (slim || !e.says[e.hold]) ? -1 : e.says[e.hold] ? e.hold : 0; e.pic.classList.toggle('sel', n === -1); e.says.forEach((q, i) => q.box.classList.toggle('sel', n === i)); } light(); };
  const picked = new Set(); let space = false, act = null; const ptr = new Map(); let pinch = null;
  function select(ids, add, hold = -1) { led = null; if (!add) picked.clear(); for (const i of ids) if (E.has(i)) E.get(i).hold = hold; for (const i of ids) add && picked.has(i) ? picked.delete(i) : picked.add(i); for (const e of E.values()) { e.box.classList.toggle('on', picked.has(e.id)); } frames(); say(); const one = ids.length === 1 && !add && E.get(ids[0]); if (beside && one && one !== beside && readable(one)) flyTo(one.id); }
  root.addEventListener('wheel', (e) => { if (e.target.closest('textarea')) return; if (panel.contains(e.target) || e.target === bar) { if (!e.ctrlKey && !e.metaKey) { if (!column.contains(e.target)) column.scrollTop += e.deltaY * (e.deltaMode ? 18 : 1); return; } e.preventDefault(); const v = eye(); zoomAt(v.x + v.w / 2, v.h / 2, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .01)); return; } const cut = e.target.closest('.body.short'); if (cut && !e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && (e.deltaY < 0 ? cut.scrollTop > 0 : cut.scrollTop < cut.scrollHeight - cut.clientHeight - 1)) return;   // a box he made shorter than its words
    e.preventDefault(); before = null; const u = e.deltaMode ? 18 : 1; if (scene && !e.ctrlKey && !e.metaKey) return zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * .0032));   // an open picture is all there is: there is nowhere to go, only nearer
    if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * .01)); else { stop(); moving(); cam.x -= e.deltaX * u; cam.y -= e.deltaY * u; paint(); } }, { passive: false });
  const typing = (t) => t && t.matches && t.matches('input:not([type=range]), textarea, [contenteditable=true]');
  addEventListener('keydown', (e) => {
    if (typing(e.target)) return;
    if (e.code === 'Space') { if (e.target.matches && e.target.matches('button:focus-visible')) return; e.preventDefault(); if (!space) { space = true; root.classList.add('pan'); } return; }
    if (beside && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target.matches && e.target.matches('input')) && turn(e.key)) return e.preventDefault();
    if (e.key === 'Escape' && !release()) { if (beside) shut(); else select([]); } if ((e.key === 'Backspace' || e.key === 'Delete') && picked.size) store.remove([...picked]);
    if (e.shiftKey && e.code === 'Digit1') flyAll(); else if (e.shiftKey && e.code === 'Digit2' && picked.size) scene ? whole() : fly(frameOf(bounds([...picked].map((i) => E.get(i))), pad(), 1.6)); else if (e.shiftKey && e.code === 'Digit0') { const v = eye(); zoomAt(v.x + v.w / 2, v.h / 2, 1 / cam.z); }
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space') { space = false; root.classList.remove('pan'); } }); addEventListener('blur', () => { space = false; root.classList.remove('pan'); });
  addEventListener('copy', (e) => { if (typing(e.target)) return; const t = picked.size && !String(getSelection()) ? [...picked].map(address).join(' ') : ''; if (t) { e.clipboardData.setData('text/plain', t); e.preventDefault(); } });
  const elOf = (n) => { const b = n.closest && n.closest('.el, #read'); return b ? E.get(b.dataset.el) : null; };
  const two = () => { const [a, b] = [...ptr.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  root.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.chrome')) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { stop(); before = null; pinch = two(); act = null; return; }
    if (space || e.button === 1) { e.preventDefault(); e.stopPropagation(); stop(); before = null; act = { k: 'pan', x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; root.setPointerCapture(e.pointerId); root.classList.add('grab'); return; }
    if (e.button) return; const on = elOf(e.target), t = e.target; if (beside) { if (!t.closest('.sc-ctl-step > *, a, button, input, textarea, .handle') && !(e.pointerType !== 'touch' && on && on.f.kind === '3d' && t.closest('.stage'))) act = { k: 'pan', soft: true, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; return; }   // an open picture is moved under the eye, not on the board
    if (on) { const own = t.closest('.sc-ctl, a, button, .handle, textarea') || (t.closest('.stage') && on.f.kind === '3d'), text = t.closest('.text'), say = !own && t.closest('.say'), n = say && !root.classList.contains('slim') ? +say.dataset.n : -1, g = t.dataset.g || 'move', touch = e.pointerType === 'touch' && !(t.closest('.sc-ctl input, .handle, textarea') || (own && on.f.kind === '3d' && t.closest('.stage'))) && !(n >= 0 && !text && picked.has(on.id) && on.hold === n);   // a finger moves the board wherever it is put down, but for what is itself made to be dragged, and the frame of a box he chose before
      if (!touch && n >= 0 && !text && t.closest('.grip') && (g !== 'move' || pictured(on) || n)) { act = { k: 'box', on, n, g, x: e.clientX, y: e.clientY }; return; } const held = t.closest('.say') ? +t.closest('.say').dataset.n : -1; act = (own || text) && !touch ? { k: 'click', on, held, x: e.clientX, y: e.clientY } : { k: 'move', on, held, x: e.clientX, y: e.clientY, touch }; return; }
    if (e.pointerType === 'touch') { stop(); act = { k: 'pan', bare: true, x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; return; }
    act = { k: 'brush', x: e.clientX, y: e.clientY, add: e.shiftKey };
  }, true);
  root.addEventListener('pointermove', (e) => {
    if (act && !e.buttons && e.pointerType === 'mouse' && e.isTrusted) { act = null; ptr.delete(e.pointerId); root.classList.remove('grab'); }   // let go of outside of the window before it had moved
    if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptr.size === 2) { const now = two(); cam.x += now.x - pinch.x; cam.y += now.y - pinch.y; zoomAt(now.x, now.y, now.d / pinch.d); pinch = now; return; }
    if (!act) return; const dx = e.clientX - act.x, dy = e.clientY - act.y;
    if (act.k === 'move' && act.touch) { if (Math.hypot(dx, dy) > 6) stop(), before = null, act = { k: 'pan', x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; return; }
    if (act.k === 'pan') { if (act.soft) { if (Math.hypot(dx, dy) < 4) return; act.soft = false; stop(); before = null; root.setPointerCapture(e.pointerId); root.classList.add('grab'); CW.hideTip(); } moving(); const c = { z: cam.z, x: act.cx + dx, y: act.cy + dy }; Object.assign(cam, scene ? within(c) : c); paint(); return; }
    if (!act.moved && Math.hypot(dx, dy) < 4) return;
    if (act.k === 'box') {   // by its edge a box is moved, by its sides and its lower edge it is made another size
      const { on, n, g } = act, q = on.says[n]; if (!act.moved) { act.moved = true; stop(); root.setPointerCapture(e.pointerId); CW.hideTip(); select([on.id], false, n); root.style.cursor = g === 'move' ? 'grabbing' : getComputedStyle(e.target).cursor; act.was = { ...spot(on, n) }; act.from = { x: q.box.offsetLeft, y: q.box.offsetTop, w: q.box.offsetWidth, h: q.box.offsetHeight }; }
      const { was, from } = act, [X, Y] = e.metaKey || e.ctrlKey ? [dx / cam.z, dy / cam.z] : lineUpBox(on, n, g, from, dx / cam.z, dy / cam.z), now = { ...was }, r = Math.round; if (g === 'move') Object.assign(now, { x: r(from.x + X), y: r(from.y + Y), w: was.w ?? from.w }); if (g === 'e' || g === 'se') now.w = r(Math.max(140, from.w + X)); if (g === 'w' || g === 'sw') { now.w = r(Math.max(140, from.w - X)); if (was.x != null) now.x = r(from.x + from.w - now.w); } if (g[0] === 's') now.h = r(Math.max(48, from.h + Y));
      places[on.id + '#' + n] = now; arrange(on, n); if (now.h != null && q.body.scrollHeight <= q.body.clientHeight) { delete now.h; arrange(on, n); } measure(on); wire(tail); return;   // as high as its words is as high as it needs to be
    }
    if (act.k === 'move') { if (!act.moved) { act.moved = true; root.setPointerCapture(e.pointerId); root.classList.add('grab'); if (!picked.has(act.on.id) || picked.size < 2) select([act.on.id], false, act.held); act.all = (picked.has(act.on.id) ? [...picked] : [act.on.id]).map((i) => { const q = E.get(i); return [q, q.at ? q.at.x : 0, q.at ? q.at.y : 0]; }); CW.hideTip(); } const [X, Y] = e.metaKey || e.ctrlKey ? [dx / cam.z, dy / cam.z] : lineUp(act.on, act.all, dx / cam.z, dy / cam.z); for (const [q, x, y] of act.all) q.at = { x: x + X, y: y + Y }; layout(); }
    else if (act.k === 'brush') { act.moved = true; const x = Math.min(act.x, e.clientX), y = Math.min(act.y, e.clientY), w = Math.abs(dx), h = Math.abs(dy); Object.assign(brush.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); brush.hidden = false; act.hit = [...E.values()].filter((q) => { const l = cam.x + (q.x + q.l) * cam.z, t = cam.y + (q.y + q.t) * cam.z; return l < x + w && l + (q.w - q.l) * cam.z > x && t < y + h && t + (q.h - q.t) * cam.z > y; }).map((q) => q.id); }
  });
  let eat = false; const up = (e) => {
    ptr.delete(e.pointerId); const held = pinch && ptr.size === 1 && [...ptr.values()][0]; if (ptr.size < 2) pinch = null; root.classList.remove('grab'); root.style.cursor = ''; const a = act; act = held ? { k: 'pan', x: held[0], y: held[1], cx: cam.x, cy: cam.y } : null; brush.hidden = true; if (a && a.k === 'box' && a.moved) { eat = true; setTimeout(() => { eat = false; }, 0); keepSpot(a.on, a.n, places[a.on.id + '#' + a.n]); layout(); return; } if (!a || e.type === 'pointercancel') return;
    if (a.k === 'move' && a.moved) { eat = true; setTimeout(() => { eat = false; }, 0); for (const [q] of a.all) store.move(q.id, q.at); return; }
    if (a.k === 'pan') { if (a.soft === false) { eat = true; setTimeout(() => { eat = false; }, 0); } if (a.bare && cam.x === a.cx && cam.y === a.cy) select([]); return; }
    if (a.k === 'brush') { if (a.moved) select(a.hit, a.add); else if (!a.add) select([]); return; }
    if (a.on && !(a.k === 'click' && String(getSelection()))) select([a.on.id], e.shiftKey, a.k === 'box' ? a.n : a.held);
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('click', (e) => { if (eat) { e.stopPropagation(); e.preventDefault(); } }, true);
  /* two clicks open an element, its picture as large as it can be and its words beside it; the next two lead back to the board. One click chooses on the board; in an open picture it goes into a place, and of a word he holds it lets go. Controls, links and whatever answers in the picture keep their clicks, and two on words edit them */
  let down = null, first = null; const own = 'button, a, input, textarea, .handle, .sc-ctl-step > *, .ref, .stub, #head', asks = (n) => n.closest('.stage') && getComputedStyle(n).cursor === 'pointer', inside = (e) => e.uid && REVELIO.path(e.uid).length > 0, opens = (e) => !!e && readable(e) && order.some(pictured);
  root.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', marked: !!String(getSelection()) }; }, true);
  const clean = (e, but = null) => down && !e.button && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !down.marked && !String(getSelection()) && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4 && [null, but].includes(e.target.closest('.chrome')) && !e.target.closest(own);
  /* a mouse says itself which click is the second; of taps not every browser does */
  const second = (e) => !!first && (down && down.touch ? e.timeStamp - first.t < 420 && Math.hypot(e.clientX - first.x, e.clientY - first.y) < 28 : e.detail > 0 && !(e.detail % 2));
  root.addEventListener('click', (e) => {
    const q = elOf(e.target), two = second(e), was = first; first = two ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY, q, cam: { ...cam } }; if (!clean(e, panel) || asks(e.target)) return;
    if (two) {
      const edge = e.target.closest('.grip'), moved = edge && q && (edge.parentNode === q.pic ? q.at : spot(q, +edge.parentNode.dataset.n)); if (panel.contains(e.target) || e.target.closest('.tx') || was.q !== q) return;
      if (beside ? !q || q === beside || q === scene : opens(q) && !q.edit && !moved) { e.stopImmediatePropagation(); if (q && q.uid) REVELIO.undo(q.uid); if (beside) shut(); else open(q, was.cam); } return;
    }
    if (pinned && (!q || q === pinned)) { release(); return e.stopImmediatePropagation(); }   // before anything else
    if (!beside && opens(q) && !inside(q) && e.target.closest('.stage')) e.stopPropagation();   // on the board a click is for the element as a whole
  }, true);
  world.addEventListener('dblclick', (e) => { if (beside || performance.now() - turned < 600) return; const q = elOf(e.target); if (q && e.target.closest('.tx') && !e.target.closest('a, textarea')) { getSelection().removeAllRanges(); return edit(q, +e.target.closest('.say').dataset.n); } const g = q && e.target.closest('.grip'); if (g && g.parentNode === q.pic) { q.at = null; delete places[q.id]; store.move(q.id, null); layout(); return; } if (g) { const n = +g.parentNode.dataset.n; keepSpot(q, n, null); arrange(q, n); layout(); return; } if (q && !opens(q) && !asks(e.target) && !e.target.closest('.sc-ctl, .tx') && !(e.target.closest('.stage') && q.f.kind === '3d')) flyTo(q.id); });
  head.addEventListener('click', () => select([...E.keys()]));

  panel.addEventListener('dblclick', (e) => { const say = e.target.closest('.say'); if (say && e.target.closest('.tx') && !e.target.closest('a, textarea')) { getSelection().removeAllRanges(); edit(beside, +say.dataset.n); } });

  /* ---- board → agent ---- */
  const view = { touched: [] }; let timer = 0, atWork = false;   // what could be better in the words is said only while they are being written
  const unread = (text) => { const l = []; formulas(text, (q, m) => { if (q.wrong) l.push(`the formula "${m.length > 60 ? m.slice(0, 60) + '…' : m}" can't be read, so he sees its source: ${q.wrong}`); return ''; }); return l; };
  const SYMBOL = /^\\?[A-Za-z]+(?:[_^](?:\{[^{}]*\}|\\?[A-Za-z0-9]+))*$/, letters = (t) => t.replace(/\\(?:mathrm|mathbf|text|top)|[^\p{L}\p{N}]/gu, '');
  /* what can be seen in the picture and the words name without a link: a symbol that is written there or is the name of a part, and whatever is a link in another place, in the same words. A name counts as itself only when it stands alone: the c in "cache" or in $W^c$ is something else */
  const plainTex = (t) => t.replace(/\s+/g, ' ').replace(/\\(?:mathrm|mathbf|text|operatorname)\s*\{([^{}]*)\}/g, '‹$1›').replace(/([_^])\{([A-Za-z0-9])\}/g, '$1$2').trim(), unlinked = (t) => { let r = '', i = 0; for (const m of t.matchAll(/\\href\s*\{\s*#[^}]*\}\s*\{/g)) { if (m.index < i) continue; r += t.slice(i, m.index) + ' ; '; let d = 1, j = m.index + m[0].length; for (; j < t.length && d; j++) d += t[j] === '{' ? 1 : t[j] === '}' ? -1 : 0; i = j; } return r + t.slice(i); };
  /* in a formula a sign stands for itself unless it is in a script, in a word or a command, or has a script of its own */
  const stands = (t, m) => { for (let i = m.indexOf(t); i >= 0; i = m.indexOf(t, i + 1)) if (!/(?:\\[A-Za-z]*|[_^]|[_^]\{[^{}]*|‹[^›]*)$/.test(m.slice(0, i)) && !/^[_^']/.test(m.slice(i + t.length)) && !(/\\[A-Za-z]+$/.test(t) && /^[A-Za-z]/.test(m.slice(i + t.length)))) return true; return false; }, alone = (t, prose) => new RegExp(`(?<![-A-Za-z0-9_^])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![-A-Za-z0-9_^])`).test(prose);
  const silent = (e) => {
    const l = new Set(), own = new Set([...(e.parts || []), ...(e.written || [])].map(letters)); formulas(e.f.text.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '').replace(LINK, ' ; '), (q, m) => { for (const t of plainTex(unlinked(m)).split(/\\q?quad|\\[,;: ]|[\s,;、]+/)) if (SYMBOL.test(t) && /[A-Za-z]/.test(t) && own.has(letters(t))) l.add(`$${t.replace(/‹([^›]*)›/g, '\\text{$1}')}$`); return ''; });
    for (const [, words] of partsOf(e.f.text)) {
      const text = words.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, ''), signs = new Map(), names = new Set(), sign = (t) => signs.has(plainTex(t)) || signs.set(plainTex(t), t);
      for (const m of text.matchAll(/\[((?:[^[\]]|\[[^\]]*\])*)\]\(#[^)\n]+\)/g)) { const t = m[1].replace(/\*\*|__|\*/g, '').trim(), f = /^\$([^$]+)\$$/.exec(t); if (f) sign(f[1]); else if (/[A-Za-z]/.test(t) && !/[$\d]/.test(t) && !/^(?:[Aa]|I)$/.test(t)) names.add(t); }
      for (const m of text.matchAll(/\\href\s*\{\s*#[^}]*\}\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)) sign(m[1]);
      const rest = text.replace(/\[((?:[^[\]]|\[[^\]]*\])*)\]\(#[^)\n]+\)/g, ' ; '), maths = []; let prose = formulas(rest, (q, m) => { maths.push(plainTex(unlinked(m))); return ' ; '; });
      for (const [t, as] of signs) if (/[A-Za-z]/.test(t) && maths.some((m) => stands(t, m))) l.add(`$${as}$`);
      for (const t of [...names].sort((a, b) => b.length - a.length)) if (alone(t, prose)) { l.add(`"${t}"`); prose = prose.replaceAll(t, ' ; '); }
    }
    return l.size ? [`the words name ${[...l].join(', ')} without a link, and the picture shows ${l.size > 1 ? 'them' : 'it'}`] : [];
  };
  const pointed = (e) => [...new Set(refsIn(e.f.text))], strays = (e) => { const parts = e.f.kind ? e.parts : new Set(); return parts ? pointed(e).filter((n) => !parts.has(n)).map((n) => `the words point at "#${n}", and no part of the picture has that name${parts.size ? '; there are: ' + [...parts].join(', ') : ''}`).concat(pointed(e).filter((n) => (e.dark || []).includes(n)).map((n) => `the words point at "#${n}", but nothing in the picture stands out then: there is nothing to be seen of what has that name`)).concat(partsOf(e.f.text).filter(([n, w]) => n !== null && titled(w)[1] && !(e.held || new Set()).has(n)).map(([n]) => `the words after "@ ${n}" are for what is inside a place, and no S.inside has that name`)).concat(['off', 'with', 'from'].filter((k) => { const o = e.f.rel[k]; return o && !E.has(o) && !drafts.has(o); }).map((k) => `"${k}: ${e.f.rel[k]}": there is no such element`)).concat(unread(e.f.text)).concat(atWork ? silent(e) : []).concat(board.twins.includes(e.id) ? ['another element has the same id; this one is now called "' + e.id + '"'] : []) : []; };
  const drawn = () => Object.fromEntries([...(/^```js [23]d\b/m.test(board.lead) ? [['(top)', ['the picture before the first "## " is not on the board: give it a name']]] : []), ...[...[...E.values()].filter((e) => !drafts.has(e.id)), ...drafts.values()].map((e) => [e.id, [...new Set([...e.errs, ...(e.trial || []), ...(e.marks || []), ...strays(e)])].slice(0, 8)])].filter(([, l]) => l.length));
  /* a name that holds a formula without its $…$ */
  const raw = () => [...new Map([...board.route, ...[...E.values()].map((e) => [e.id, e.f.title])])].filter(([, t]) => /[A-Za-z][_^]\{|[A-Za-z]\^[A-Za-z0-9]/.test(String(t || '').replace(TEX_ALL, ''))).map(([id, t]) => [id.split('@')[0], `the name "${t}" holds a formula without its $…$, so he sees its source`]);
  const wrong = () => { const all = drawn(), add = (id, x) => { all[id] = [...(all[id] || []), x]; }; if (atWork) for (const [id, x] of raw()) add(id, x); return all; };
  const faults = () => Object.entries(wrong()).flatMap(([id, l]) => l.map((x) => address(id) + ': ' + x));
  /* where he is: the element that is most completely in view, or that fills the view; of two equally so, the upper one */
  const looking = () => { if (beside) return [beside.id]; const { x: vx, w: vw, h: vh } = eye(); return [...E.values()].map((e) => { const t = cam.y + e.y * cam.z, l = cam.x + e.x * cam.z - vx, w = e.w * cam.z, h = e.h * cam.z, a = Math.max(0, Math.min(t + h, vh) - Math.max(t, 0)) * Math.max(0, Math.min(l + w, vw) - Math.max(l, 0)); return { id: e.id, a, y: t, k: Math.round(10 * Math.max(a / (w * h || 1), a / (vw * vh || 1))) }; }).filter((x) => x.a > 6e3).sort((p, q) => q.k - p.k || p.y - q.y).map((x) => x.id).slice(0, 4); };
  const say = () => { clearTimeout(timer); timer = setTimeout(() => { if (!boardId) return; const q = String(getSelection()), n = q && getSelection().anchorNode, on = n && elOf(n.nodeType === 1 ? n : n.parentElement);
    store.report({ looking: looking().map((id) => { const at = E.get(id).uid ? REVELIO.path(E.get(id).uid) : []; return address(id) + (at.length ? ' @ ' + at.join(' › ') : ''); }), selected: [...picked].map(address), quote: on ? { in: address(passage(on, +((n.nodeType === 1 ? n : n.parentElement).closest('.say')?.dataset.n ?? 0))), text: q.slice(0, 400) } : null, touched: view.touched }); store.faults(wrong()); }, 400); };
  function touch(id, what) { if (!what) return; const k = id + ': ' + what.split('=')[0], last = view.touched[view.touched.length - 1]; if (last === id + ': ' + what || (last && what.includes('=') && last.startsWith(k + '='))) view.touched.pop(); view.touched.push(id + ': ' + what); view.touched = view.touched.slice(-6); say(); }
  REVELIO.onTouch = (uid, name) => touch(uid.split('~')[0], name);
  world.addEventListener('input', (e) => { const q = elOf(e.target), w = e.target.closest('.at-slider'); if (q && w) touch(q.id, w.querySelector('.at-row').firstChild.textContent.trim() + ' = ' + e.target.value); });
  world.addEventListener('click', (e) => { const q = elOf(e.target), b = e.target.closest('.seg button'); if (q && b) touch(q.id, b.textContent.trim()); });
  for (const k of ['input', 'click', 'pointerup']) world.addEventListener(k, (e) => { const q = elOf(e.target); if (q && q.uid) REVELIO.settle(q.uid); });
  document.addEventListener('selectionchange', say);

  /* ---- one state of the note in, one state of the person out; how they travel is the wire's business ---- */
  function reset(id) { gen.n++; line = Promise.resolve(); for (const k of [...E.keys()]) drop(k); board = { title: '', route: [], lead: '', twins: [] }; boardId = id; drafts.clear(); wanted.clear(); picked.clear(); led = null; view.touched = []; before = null; shown = false; }
  let latest = null, shown = false;
  function sync(s) {   // s: { id, path, src, places, cam, live, busy }
    atWork = !!s.busy; if (s.taste) like(s.taste);
    const opening = s.id !== boardId, bare = !opening && !E.size; if (opening) { reset(s.id); places = s.places || {}; } home = s.path; board = read(s.src); const { files } = board; rank = new Map(files.map(([id], i) => [id, i])); const have = new Set(files.map((x) => x[0])); for (const k of [...E.keys()]) if (!have.has(k)) drop(k); for (const k of [...drafts.keys()]) if (!have.has(k)) drafts.delete(k); latest = s;
    const p = take(files, s.live, s.busy); layout(); if (opening) { if (s.cam) { const { x, y, z, read, wide, tall } = s.cam; Object.assign(cam, { x, y, z }); Object.assign(sizes, { wide: wide || null, tall: tall || null }); lodge(); if (read && readable(E.get(read))) { panel.hidden = false; lay(E.get(read)); } paint(); } else requestAnimationFrame(() => start(0)); } else if (bare && E.size) requestAnimationFrame(() => start(0));
    if (!atWork) shown = false; else if (!shown) { shown = true; void p.then(REVELIO_PLATES.sheets).then((all) => { for (const [name, png] of all) if (atWork) store.look(name, png); }); }   // what the agent sees the style of the board by, there as long as it is at work
    return p.then(soon);
  }
  /* an open picture stays in its window when that changes: measured once it is drawn, for before it has no size */
  let room = '', owed = false; const refit = () => { owed = !!scene && (!scene.uid || scene.drawing > 0); if (!scene || owed) return; const all = framed(scene); fly(aim || cam.z < all.z ? all : within({ ...cam }), 0); };
  new ResizeObserver(() => { const was = room; room = root.clientWidth + 'x' + root.clientHeight; fitWords(); layout(); if (was && was !== room && !/^0x|x0$/.test(was) && !/^0x|x0$/.test(room)) refit(); }).observe(root); fitWords(); paint();
  /* a link led him to one element */
  const goTo = (id) => { if (E.has(id)) void line.then(() => requestAnimationFrame(() => { if (E.has(id)) go(id, null); })); };
  window.REVELIO_BOARD = { sync, say, goTo, like, layout, E, cam, view, select, flyAll, flyTo, way, looking, errors: () => faults() };
  store.connect(window.REVELIO_BOARD);
})();
