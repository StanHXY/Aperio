/* Aperio board: an endless canvas of elements. One element = one figure and the words that go with it = one file.
   The conversation lives in the agent; this page draws the files and reports what the person looks at, selects and touches. */
(() => {
  const $ = (q) => document.querySelector(q), el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.appendChild(e); return e; };
  const root = $('#w'), world = $('#world'), names = $('#names'), links = $('#links'), head = $('#head'), pct = $('#zoom'), brush = $('#brush');
  const SIDE = 140, NEXT = 150, TOGETHER = 28, AXIS = 674;   // the pictures of the main line hang on one axis, so a wide one grows to both sides and moves nothing; their words stand to the right of it
  const store = window.APERIO_WIRE, E = new Map(); let board = { title: '', route: [] }, boardId = null, prefix = '', places = {}, stubs = [];

  /* ---- words: markdown + LaTeX; html in a file is shown as text ---- */
  const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function md(src) {
    const held = [], hold = (m, d) => { let h; try { h = katex.renderToString(m, { displayMode: d, throwOnError: true, strict: false }); } catch (e) { h = safe(m); } return '\u0001' + (held.push(h) - 1) + '\u0001'; };
    const s = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => hold(m.trim(), true)).replace(/\$([^\n$]+?)\$/g, (_, m) => hold(m.trim(), false));
    return marked.parse(safe(s)).replace(/<a href="#([^"]+)"[^>]*>([\s\S]*?)<\/a>([，。；：、！？）,.;:!?)]?)/g, (_, id, t, end) => { const w = `<span class="ref" data-ref="${id}">${t}</span>`; return end ? `<span class="hold">${w}${end}</span>` : w; }).replace(/href="(?!https:)[^"]*"/g, '').replace(/<a /g, '<a target="_blank" rel="noopener" ').replace(/<table>/g, '<div class="tb"><table>').replace(/<\/table>/g, '</table></div>').replace(/\u0001(\d+)\u0001/g, (_, i) => held[+i]);
  }

  /* the parts of a picture that the words of its element point at: [decoder](#dec) */
  const nameOf = (id) => { try { return decodeURIComponent(id); } catch (e) { return id; } }, refsIn = (text) => [...text.matchAll(/\]\(#([^)\s]+)\)/g)].map((m) => nameOf(m[1]));
  delete window.APERIO_WIRE; const { parse, partsOf, withPart, boxesOf, withBox, parseBoard } = APERIO_FILE;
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
  const SLOW = 700;   // ms of work before a figure is there
  const rest = (ms) => new Promise((f) => setTimeout(f, ms));
  const lineage = (e) => { const L = []; for (let x = e, n = 0; x && n < 20; n++) { L.unshift(x); x = x.f.rel.from ? E.get(x.f.rel.from) || drafts.get(x.f.rel.from) : null; } return L; };
  async function draw(e, live) { e.drawing = (e.drawing || 0) + 1; try { await sketch(e, live); } finally { e.drawing--; } }
  /* run a figure's code, and that of the figures it continues, in a stage. still: no motion, straight to where everything ends up */
  async function raise(e, { uid, box, fig, live, still, errs, alive, frame }) {
    box.dataset.id = uid; if (e.f.kind === '2d') { const v = document.createElementNS(CW.NS, 'svg'); v.setAttribute('class', 'sc-svg'); v.setAttribute('viewBox', '0 0 860 480'); fig.appendChild(v); }
    fig.classList.add('blank'); const L = lineage(e), parts = L.map((p) => statements(p.f.code, p === e ? errs : [])), stages = [], make = program(parts), play = make && make(stages, (x, i, k) => { if (L[i] === e) errs.push(String((x && x.message) || x) + '  @ ' + parts[i][k].says); }, CW, THREE);
    if (!make) errs.push('syntax: the statements can be read one by one, but not together');
    for (const [i, part] of L.entries()) {
      const own = part === e, h = APERIO.open(box, uid, e.f.kind, own && live); h.S.quick = still || !own; h.S.still = still; stages[i] = h.S; if (frame) APERIO.fit(uid, frame);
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
      if (still) APERIO.fit(uid);
      if (!own) h.rec.ctl.replaceChildren();   // a picture has the controls of its own question, not of the one before
    }
    fig.classList.remove('blank');
  }
  async function sketch(e, live) {
    const stood = e.uid ? APERIO.path(e.uid) : [], had = e.insides; if (e.rooms.length) { e.rooms = []; tell(e); }
    const run = (e.run = (e.run || 0) + 1); if (e.uid) APERIO.close(e.uid); e.errs = []; e.fig.innerHTML = ''; e.ctl.innerHTML = ''; e.fig.hidden = !e.f.kind; e.fig.className = 'stage'; e.fig.removeAttribute('style'); if (!e.f.kind) return;
    e.uid = e.id + '~' + run; const alive = () => e.run === run; await raise(e, { uid: e.uid, box: e.box, fig: e.fig, live, still: false, errs: e.errs, alive, frame: e.frame }); if (!alive()) return; e.parts = APERIO.parts(e.uid); e.insides = new Set(APERIO.rooms(e.uid).map((r) => r.name));
    /* made anew, it shows him the place where he stood; and a step that was added inside of it is where he goes next */
    APERIO.back(e.uid, stood); const next = live && had && [...e.insides].find((n) => !had.has(n)); if (next) { if (!inView(e)) flyTo(e.id); APERIO.into(e.uid, next); } soon();
    CW.init && !sketch.once && (sketch.once = CW.init() || true);
  }
  /* a rehearsal out of sight: the same figure at rest, for its picture (the agent looks at it) and its frame (every state its controls lead to has to fit) */
  /* what goes wrong in the figure's own handlers while it is being tried */
  let hears = null; addEventListener('error', (x) => { if (hears && x.message) { hears.push(x.message.replace(/^Uncaught /, '')); x.preventDefault(); } });
  let shots = 0; const along = (n) => { const a = +n.min, z = +n.max, k = Math.max(1, Math.min(8, n.step > 0 ? Math.round((z - a) / n.step) : 8)); return Array.from({ length: k + 1 }, (_, i) => a + (z - a) * i / k); };
  async function rehearse(e, shoot, now = () => E.get(e.id) === e) {
    if (!e.f.kind) return; const flat = e.f.kind === '2d'; if (!flat && !shoot) return;
    const uid = e.id + '~shot' + ++shots, box = el('div', 'shot', root), fig = el('div', 'stage', box), ctl = el('div', 'sc-ctl', box), late = [], told = (m, room) => (room ? `inside "${room.name}": ${m}` : m), seen = [], snap = async (name, room) => { if (!shoot || seen.length >= 8) return; const png = await APERIO.picture(uid); if (png && !seen.some((q) => q[0] === png)) seen.push([png, (room ? room.name + ': ' : '') + name]); }, mark = (l, room) => { for (const m of l) if (!e.marks.some((k) => k.startsWith(told(m, room)))) e.marks.push(told(m, room)); };
    try {
      await raise(e, { uid, box, fig, live: false, still: true, errs: e.trial || [], alive: () => true }); e.parts = APERIO.parts(uid); e.held = new Set(APERIO.rooms(uid).map((r) => r.name));
      if (flat) { APERIO.fit(uid); e.marks = APERIO.faults(uid); }
      if (shoot) { const png = await APERIO.picture(uid); if (png) late.push([png]); }
      if (flat) { APERIO.fit(uid); for (const p of APERIO.places(uid).slice(0, 8)) { APERIO.stand(uid, p.at); if (p.room) mark(APERIO.faults(uid, p.room), p.room); const png = shoot && await APERIO.picture(uid); if (png) late.push([png, p.name]); } APERIO.stand(uid, null); }
      if (flat && APERIO.fit(uid)) {
        const tried = (f, doing) => { hears = []; f(); mark([...new Set(hears)].map((m) => `${m} (${doing})`)); hears = null; }, rooms = APERIO.rooms(uid);
        for (const room of [null, ...rooms]) {   // the controls of the whole first, then those he only has inside of a place, tried from there
          const t0 = performance.now(), mine = (n) => (room ? room.ctl.contains(n) : !rooms.some((r) => r.ctl.contains(n))), after = async (what) => { await rest(0); APERIO.fit(uid); mark(APERIO.faults(uid, room).filter((m) => !e.marks.some((k) => k.startsWith(told(m, room)))).map((m) => m + ` (with ${what})`), room); };
          if (room) APERIO.stand(uid, room.at[0]);
          for (const n of [...ctl.querySelectorAll('input[type=range]')].filter(mine)) {
            const name = (n.closest('.at-ctl')?.querySelector('.at-name')?.textContent || 'the slider').trim(), put = async (v) => { n.value = v; tried(() => n.dispatchEvent(new Event('input', { bubbles: true })), `moving "${name}"`); await rest(0); }, home = n.value, l = along(n); await put(home); const was = APERIO.reading(uid);
            const steps = !!n.closest('.at-stepper'), show = new Set(steps ? l : [l[0], l[Math.floor(l.length / 2)], l[l.length - 1]]); for (const v of l) { if (performance.now() - t0 > 4000) break; await put(v); await after(`the slider at ${+(+v).toFixed(2)}`); if (show.has(v)) await snap(`${name}: ${n.closest('.at-ctl')?.querySelector('.val')?.textContent || +(+v).toFixed(2)}`, room); }
            await put(home); const other = APERIO.unlike(was, APERIO.reading(uid)); if (other) e.marks.push(`a position of "${name}" doesn't have one picture: moved away from ${+(+home).toFixed(2)} and back, it shows something else than before: ${other}`);
          }
          for (const b of [...ctl.querySelectorAll('.seg button')].filter(mine)) { if (performance.now() - t0 > 6000) break; tried(() => b.click(), `choosing "${b.textContent.trim()}"`); await after(`"${b.textContent.trim()}" chosen`); await snap(`${(b.closest('.at-ctl')?.querySelector('.at-name')?.textContent || '').trim()}: ${b.textContent.trim()}`, room); }
        }
        APERIO.stand(uid, null); if (seen.length > 1) { const png = await APERIO.together(seen); if (png) late.push([png, 'controls']); }
        e.frame = APERIO.fit(uid);
      }
    } catch (x) { console.warn('rehearsal of ' + e.id, x); } finally { APERIO.close(uid); box.remove(); }
    if (now()) { store.faults(wrong(), true); for (const [png, name] of late) store.look(e.id, png, name); }   // the picture comes last: when it is there, everything about it has been said
  }

  /* ---- elements ---- */
  /* an element's address is its file: unique, readable, and the same text works in any agent */
  const address = (id) => '@' + prefix + '/' + id.replace(/^([^@#]*)/, '$1.md');
  /* what is shown of it: a board kept outside the project has a long way to it, and only its end tells him anything */
  const label = (id) => (/^(~|\/|[A-Za-z]:)/.test(prefix) ? '@' + prefix.split('/').pop() + address(id).slice(prefix.length + 1) : address(id));
  /* the picture carries the element's address; a box of words carries that and its number, for it is a passage of the same file */
  function signed(on, of) {
    const b = el('button', 'addr', on); let t = 0; const write = () => { b.textContent = label(of()); }; b.type = 'button';
    b.onclick = () => { store.copy(address(of())); b.textContent = 'Copied'; b.classList.add('done'); clearTimeout(t); t = setTimeout(() => { b.classList.remove('done'); write(); }, 1100); }; write(); return write;
  }
  const passage = (e, n) => { const p = e.f && partFor(e); return e.f && !pictured(e) && e.says.length < 2 ? e.id : e.id + (p ? '@' + p : '') + '#' + (n + 1); };
  function make(id) {
    const box = el('section', 'el', world), pic = el('div', 'pic', box); el('div', 'grip', pic); const pane = el('div', 'pane', pic), fig = el('div', 'stage', pane), ctl = el('div', 'sc-ctl', pane), words = el('div', 'words', box), top = el('header', '', null), out = el('button', 'origin', top), hd = el('h2', '', top), name = el('button', 'name', names);
    const e = { id, box, hd, fig, ctl, words, name, src: null, f: null, x: 0, y: 0, w: 0, h: 0, at: places[id] || null, errs: [], rooms: [], insides: null, top, out, says: [] }; out.type = 'button'; out.hidden = true; box.dataset.el = id; signed(pic, () => id); name.type = 'button'; name.onclick = () => { select([id]); flyTo(id); };
    /* words and picture point at each other: what is named here stands out there, and the other way round */
    const refs = () => [...words.querySelectorAll('.ref')]; let at = null; const go = (part, fromWords) => { if (part === at) return; at = part; for (const n of refs()) n.classList.toggle('on', part !== null && nameOf(n.dataset.ref) === part); if (fromWords && e.uid) APERIO.point(e.uid, part); };
    words.addEventListener('pointerover', (k) => { const n = k.target.closest('.ref'); go(n ? nameOf(n.dataset.ref) : null, true); }); words.addEventListener('pointerleave', () => go(null, true));
    fig.addEventListener('pointermove', (k) => { const l = refs(); if (l.length && e.uid && !k.buttons) go(APERIO.under(e.uid, k, new Set(l.map((n) => nameOf(n.dataset.ref)))), false); }); fig.addEventListener('pointerleave', () => go(null, false));
    e.pic = pic; E.set(id, e); size.observe(box); size.observe(ctl); return e;
  }
  /* words come in sections, each with its heading */
  function set(box, text) {
    const t = el('div'); t.innerHTML = md(text); box.innerHTML = ''; let sec = null;
    const open = (html) => { const s = el('div', 'sec' + (html ? '' : ' lead'), box); if (html) el('h3', '', s).innerHTML = html; sec = el('div', 'tx', s); };
    for (const n of [...t.childNodes]) { if (/^H[1-6]$/.test(n.nodeName)) open(n.innerHTML); else { if (!sec) { if (!n.textContent.trim()) continue; open(''); } sec.appendChild(n); } }
  }
  /* the words beside a picture belong to where he stands in it: the innermost place that has its own, or the whole */
  const partFor = (e) => { const has = partsOf(e.f.text).map(([n]) => n); return e.rooms.find((n) => has.includes(n)) ?? null; };
  const said = (e, part) => (partsOf(e.f.text).find(([n]) => n === part) || [0, ''])[1];
  function tell(e) {
    const p = partFor(e), step = p && board.route.find(([k]) => k === e.id + '@' + p), l = boxesOf(said(e, p)); e.hd.textContent = step ? step[1] : e.f.title || e.id; if (e.edit) return;
    while (e.says.length > l.length) { const q = e.says.pop(); size.unobserve(q.box); q.box.remove(); }
    while (e.says.length < l.length) { const box = el('div', 'say', e.words), grip = el('div', 'grip', box), body = el('div', 'body', box); for (const g of ['e', 's', 'se']) el('i', '', grip).dataset.g = g; if (!e.says.length) body.append(e.top); box.dataset.n = e.says.length; const n = e.says.length; e.says.push({ box, body, text: el('div', 'text', body), sign: signed(box, () => passage(e, n)) }); size.observe(box); }
    l.forEach((t, n) => { set(e.says[n].text, t); e.says[n].sign(); arrange(e, n); });
  }
  /* where he put a box of words and how large he made it, measured from its picture; a box he never touched has no entry */
  const spot = (e, n) => places[e.id + '#' + n] || null, pictured = (e) => !!e.f.kind;
  function arrange(e, n) {
    const { box, body } = e.says[n], q = spot(e, n) || {}, free = q.x != null && pictured(e), px = (v) => (v == null ? '' : v + 'px'); box.classList.toggle('free', free); box.classList.toggle('narrow', q.w != null && q.w < 560); box.style.left = px(free ? q.x : null); box.style.top = px(free ? q.y : null); box.style.width = px(q.w);
    const k = parseFloat(getComputedStyle(e.box).getPropertyValue('--k')) || 1; body.style.height = q.h == null ? '' : q.h / k + 'px'; body.classList.toggle('short', q.h != null);
  }
  APERIO.onStand = (uid, rooms) => { const e = E.get(uid.split('~')[0]); if (!e || e.uid !== uid) return; if (rooms.join('\n') !== e.rooms.join('\n')) { e.rooms = rooms; tell(e); soon(); stand(); } say(); };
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
if (e.edit) e.edit.latest(f.text); tell(e); e.name.textContent = f.title || id;
    const same = old && old.code === f.code && old.kind === f.kind && old.rel.from === f.rel.from; layout();
    return same ? null : e;
  }
  let line = Promise.resolve(); const gen = { n: 0 };
  function take(files, live, unseen = []) {   // files: [[id, src]] in the order they were written
    const g = gen.n, fresh = [], ready = files.filter(([id, src]) => { const f = parse(src); if (!f.rel.draft || wanted.has(id)) { drafts.delete(id); return true; } const d = drafts.get(id); if (!d || d.src !== src) { const n = { id, src, f, trial: [], marks: [], errs: [] }; drafts.set(id, n); fresh.push(n); } return false; });
    for (const d of fresh) line = line.then(async () => { if (g === gen.n && drafts.get(d.id) === d) { await rehearse(d, true, () => drafts.get(d.id) === d); say(); } });
    const todo = ready.map(([id, src]) => put(id, src, live)).filter(Boolean), also = [...E.values()].filter((e) => !todo.includes(e) && lineage(e).some((x) => todo.includes(x)));
    if (live && todo.length && E.size > todo.length && !inView(todo[0])) flyTo(todo[0].id);
    line = line.then(async () => { for (const e of [...todo, ...also]) { if (g !== gen.n) return; e.frame = null; await rehearse(e, live || unseen.includes(e.id)); }
      for (const e of [...todo, ...also]) { if (g !== gen.n) return; await draw(e, live && todo.includes(e)).catch((x) => e.errs.push(String(x.message || x))); } say(); });
    return line;
  }
  function drop(id) { const e = E.get(id); if (!e) return; if (e.uid) APERIO.close(e.uid); size.unobserve(e.box); size.unobserve(e.ctl); e.box.remove(); e.name.remove(); E.delete(id); picked.delete(id); layout(); }

  /* ---- where things go: the main line runs down, a detour grows out to the right, parts of one whole stay close ---- */
  let frame = 0; const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; layout(); }); };
  /* a formula is seen whole: where the column is narrower than it, it is set smaller, and only a very long one still has to be scrolled */
  const squeeze = (box) => { for (const d of box.querySelectorAll('.katex-display')) { const w = d.clientWidth; if (!w || d.fits === w) continue; d.style.fontSize = ''; d.fits = w; const k = w / d.scrollWidth; if (k < 1) d.style.fontSize = Math.max(.62, k * .99) * 100 + '%'; } };
  document.fonts.addEventListener('loadingdone', () => { for (const d of world.querySelectorAll('.katex-display')) d.fits = 0; soon(); });   // measured before its letters were there, it would seem narrower than it is
  /* how far an element reaches: its picture and its words, wherever he put them */
  function measure(e) {
    e.pw = e.pic.offsetWidth; const l = [...(e.pw ? [e.pic] : []), ...e.says.map((q) => q.box)].map((n) => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]); if (!e.pw) { e.pw = e.w = e.box.offsetWidth; e.h = Math.max(e.box.offsetHeight, ...l.map((q) => q[1] + q[3])); e.l = e.t = 0; return; }
    e.l = Math.min(0, ...l.map((q) => q[0])); e.t = Math.min(0, ...l.map((q) => q[1])); e.w = Math.max(...l.map((q) => q[0] + q[2])); e.h = Math.max(...l.map((q) => q[1] + q[3]));
  }
  let order = [];
  function layout() { for (const e of E.values()) squeeze(e.words);
    const all = [...E.values()], kids = (id, k) => all.filter((e) => e.f.rel[k] === id), free = [], done = new Set(), wide = [], own = []; let last = null; for (const e of all) measure(e);
    const place = (e, c, y) => {
      if (done.has(e)) return; done.add(e); e.c = c; wide[c] = Math.max(wide[c] || 0, c ? e.w : e.w - e.pw / 2); e.y0 = Math.max(y, free[c] === undefined ? -1e9 : free[c] + (E.has(e.f.rel.off) ? 50 : 0));   // above its name stands where it came from
      free[c] = e.y0 + e.h + NEXT; if (!c) last = e;
      for (const o of kids(e.id, 'with')) { free[c] = e.y0 + e.h + TOGETHER; place(o, c, free[c]); }
      for (const o of kids(e.id, 'off')) place(o, c + 1, e.y0);
      for (const o of kids(e.id, 'after')) place(o, c, free[c]);
    };
    for (const e of all) { const r = e.f.rel; if (!['after', 'off', 'with'].some((k) => r[k] && E.has(r[k]) && r[k] !== e.id)) own.push(e); }
    const line = board.route.map(([k]) => k.split('@')[0]), turn = (e) => { const i = line.indexOf(e.id); return i < 0 ? line.length : i; }; own.sort((a, b) => turn(a) - turn(b));   // the route says what comes first, not which file was written first: a copied board has no such order
    const main = new Set(line), aside = (e) => main.size && !main.has(e.id) && own.some((o) => main.has(o.id)); for (const e of own) if (!aside(e)) place(e, 0, free[0] ?? 0);
    for (const e of own) if (aside(e)) { const was = all.slice(0, all.indexOf(e)).filter((o) => done.has(o) && !o.c).pop(); place(e, 1, was ? was.y0 : 0); }   // it came up on the way and belongs to nothing on the route: it stands beside what he had last
    for (const e of all) if (!done.has(e)) place(e, 0, free[0] ?? 0); order = [...done];
    const from = [0, AXIS + (wide[0] || 0) + SIDE]; for (let c = 2; c < wide.length; c++) from[c] = from[c - 1] + wide[c - 1] + SIDE;
    for (const e of all) { e.x0 = e.c ? from[e.c] : AXIS - e.pw / 2; e.x = e.x0 + (e.at ? e.at.x : 0); e.y = e.y0 + (e.at ? e.at.y : 0); e.box.style.transform = `translate(${e.x}px,${e.y}px)`; e.name.classList.toggle('side', !!e.c); }
    head.textContent = board.title; const top = all.length ? Math.min(...all.map((e) => e.y)) : 0; head.style.transform = `translate(${all.length ? order.find((e) => !e.c).x : 0}px,${top}px) translateY(-100%)`;
    const ahead = route().filter((s) => !s.done); while (stubs.length > ahead.length) stubs.pop().remove(); while (stubs.length < ahead.length) stubs.push(el('div', 'stub', world));
    ahead.forEach(({ id, title }, i) => { const s = stubs[i], d = drafts.has(id); s.textContent = title; s.classList.toggle('drawing', d); s.onclick = d ? () => { wanted.add(id); sync(latest); } : null; s.y = (last ? last.y + last.h + NEXT * .6 : 0) + i * 74; s.x = last ? last.x + last.pw / 2 : 0; s.style.transform = `translate(${s.x}px,${s.y}px)`; });
    for (const e of all) origin(e); wire(last); marks(); paint(); const seen = aim && E.get(aim.id); if (seen && aim.was !== extents(seen)) show(aim.id, 420, aim.title);   // it turned out another size: look again
  }
  /* the steps he was promised: an element, or a place inside of one, written "element@place" */
  const route = () => board.route.map(([key, title]) => { const [id, room] = key.split('@'), e = E.get(id); return { id, room: room || null, title, done: !!e && (!room || (e.insides || e.held || new Set()).has(room)) }; });

  /* quiet lines from picture to picture: the main line runs down through their middle, what a question brought up leaves to the right, all of it from one point. A line touches the picture it belongs to, and keeps clear of words */
  function wire(last) {
    const has = (e) => e.pic.offsetWidth > 0, foot = (e) => { const x = e.pw / 2, l = [...(has(e) ? [e.pic] : []), ...e.says.map((q) => q.box)].filter((n) => n.offsetLeft < x && n.offsetLeft + n.offsetWidth > x).map((n) => [n.offsetTop + n.offsetHeight, n]).sort((a, b) => b[0] - a[0])[0]; return l ? e.y + l[0] + (l[1] === e.pic ? 0 : 14) : e.y + e.h; };
    const down = (a, b) => { const x1 = a.x + a.pw / 2, y1 = foot(a), x2 = b.x + b.pw / 2, y2 = b.y - (has(b) && !b.pic.offsetTop ? 0 : 12), k = Math.max(40, Math.abs(y2 - y1) / 2); return Math.abs(x1 - x2) < 2 ? `M${x1} ${y1}V${y2}` : `M${x1} ${y1}C${x1} ${y1 + k} ${x2} ${y2 - k} ${x2} ${y2}`; };
    const across = (a, b) => { const high = (e) => e.y + (has(e) ? e.pic.offsetTop + 17 : 38), x1 = a.x + (has(a) ? a.pic.offsetLeft + a.pic.offsetWidth : a.w), xs = Math.max(x1, a.x + a.w), y1 = high(a), x2 = b.x + (has(b) ? 0 : 14), y2 = high(b), k = Math.max(50, (x2 - xs) * .6); return `M${x1} ${y1}H${xs}` + (Math.abs(y1 - y2) < 2 && x2 > xs ? `H${x2}` : `C${xs + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`); };   // out of the picture and over the words, then it parts in the space between
    const group = (e) => { let w; while ((w = order.filter((o) => o.f.rel.with === e.id && o !== e).pop())) e = w; return e; };
    links.innerHTML = order.map((e) => { const r = e.f.rel, off = E.get(r.off), a = E.get(r.after); return off && off !== e ? `<path class="side" d="${e.x < off.x + off.w && e.y > off.y + off.h ? down(off, e) : across(off, e)}"/>` : a && a !== e ? `<path class="${e.c ? 'side' : ''}" d="${down(group(a), e)}"/>` : ''; }).join('') + (last && stubs.length ? `<path class="ahead" d="M${last.x + last.pw / 2} ${foot(last)}V${stubs[stubs.length - 1].y + 24}"/>` : '');
  }

  /* ---- how one thing led to another. The steps he was promised run straight down; what a question brought up grows out of the element, the place or the part it was asked about, as deep as he goes ---- */
  const named = (id, room) => { const s = route().find((s) => s.id === id && s.room === room), e = E.get(id); return s ? s.title : room || (e && e.f.title) || id; };
  /* above the title of such an element stands what it came out of; pointing at it lights that up, and a click leads there */
  function origin(e) {
    const p = E.get(e.f.rel.off), { room, part } = (p && e.f.spot) || {}; e.out.hidden = !p || p === e; delete e.name.dataset.from; if (e.out.hidden) return;
    const word = part && new RegExp('\\[([^\\]]+)\\]\\(#' + part.replace(/[^\w-]/g, '\\$&') + '\\)').exec(p.f.text); e.out.textContent = [named(p.id, room || null), word ? word[1].replace(/[$*`]/g, '') : ''].filter(Boolean).join(' › ');
    e.name.dataset.from = e.out.textContent;
    const light = (v) => { if (p.uid && (!v || (part && p.parts && p.parts.has(part)))) APERIO.point(p.uid, v ? part : null); };
    e.out.onpointerenter = () => light(true); e.out.onpointerleave = () => light(false);
    e.out.onclick = () => { e.out.blur(); light(false); go(p.id, room || null); clearTimeout(p.lit); p.lit = setTimeout(() => { light(true); p.lit = setTimeout(() => light(false), 1800); }, room ? 950 : 700); };   // once he is there
  }
  const go = (id, room) => { flyTo(id); const e = E.get(id); if (!e.uid) return; if (room) APERIO.into(e.uid, room); else APERIO.back(e.uid, null, 900); };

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
      rail.innerHTML = `<svg width="60" height="${ROW * l.length}" aria-hidden="true">${l.map(tie).join('')}${l.map((s, i) => `<circle class="${s.ahead ? 'ahead' : s.room ? 'in' : ''}" cx="${x(i)}" cy="${y(i)}" r="${s.room ? 2.2 : 2.6}"/>`).join('')}</svg>`;
      l.forEach((s, i) => { const b = el('button', s.ahead ? 'ahead' : '', rail); b.type = 'button'; b.disabled = !!s.ahead; b.style.paddingLeft = x(i) + 14 + 'px'; el('span', '', b).textContent = s.title; b.setAttribute('aria-label', s.title); b.onclick = () => { b.blur(); go(s.id, s.room); }; });
    }
    rail.hidden = l.length < 2; stand();
  }
  const stand = () => { const id = looking()[0], e = id && E.get(id), room = e && e.rooms.find((r) => steps.some((s) => s.id === id && s.room === r)) || null, dots = rail.querySelectorAll('circle'); rail.querySelectorAll('button').forEach((b, i) => { const on = steps[i].id === id && steps[i].room === room && !steps[i].ahead; for (const n of [b, dots[i]]) n.classList.toggle('here', on); if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); };

  /* where he has not placed the words himself, they stand beside the picture if the window has room for both, else under it */
  function fitWords() {
    const vw = root.clientWidth, slim = vw < 620, side = vw >= 1180, turned = side !== root.classList.contains('beside') && E.size; root.classList.toggle('beside', side); root.classList.toggle('slim', slim); root.style.setProperty('--w', (slim ? vw - 24 : 900) + 'px');
    if (turned) { const at = looking()[0]; layout(); APERIO.moved(); if (at && cam.z >= .5) flyTo(at, 0); }
  }

  /* ---- camera ---- */
  const cam = { x: 0, y: 0, z: 1 }; let flight = 0, settle = 0, before = null; const Z0 = .06, Z1 = 8;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paint() {
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`; pct.textContent = Math.round(cam.z * 100) + '%'; root.style.setProperty('--z', cam.z);
    const far = cam.z < .5; root.classList.toggle('far', far); if (far) { for (const e of E.values()) { e.name.style.transform = `translate(${cam.x + e.x * cam.z}px,${cam.y + e.y * cam.z}px) translateY(-100%)`; e.name.style.maxWidth = (e.w + SIDE * .7) * cam.z + 'px'; } }
    clearTimeout(settle); settle = setTimeout(() => { APERIO.moved(); keep(); say(); stand(); }, 160);
  }
  let aim = null;   // what the board itself brought into view, until he takes the camera
  const stop = () => { flight++; aim = null; };
  function fly(to, ms = 650) { const me = ++flight, a = { ...cam }, t0 = performance.now(); if (quiet) ms = 0; const step = (now) => { if (me !== flight) return; const p = ms ? Math.min(1, Math.max(0, now - t0) / ms) : 1, k = 1 - Math.pow(1 - p, 3), z = Math.exp(Math.log(a.z) + (Math.log(to.z) - Math.log(a.z)) * k), u = Math.abs(to.z - a.z) < 1e-4 ? k : (z - a.z) / (to.z - a.z); const wx = (q) => (root.clientWidth / 2 - q.x) / q.z, wy = (q) => (root.clientHeight / 2 - q.y) / q.z; cam.z = z; const cx = wx(a) + (wx(to) - wx(a)) * k, cy = wy(a) + (wy(to) - wy(a)) * k; cam.x = root.clientWidth / 2 - cx * z; cam.y = root.clientHeight / 2 - cy * z; if (p >= 1) Object.assign(cam, to); paint(); if (p < 1) requestAnimationFrame(step); }; step(t0); }
  const bounds = (L) => { const x = Math.min(...L.map((e) => e.x + e.l)), y = Math.min(...L.map((e) => e.y + e.t)); return { x, y, w: Math.max(...L.map((e) => e.x + e.w)) - x, h: Math.max(...L.map((e) => e.y + e.h)) - y }; };
  const frameOf = (b, pad, zmax, top) => { const vw = root.clientWidth, vh = root.clientHeight, z = Math.max(Z0, Math.min(zmax, (vw - 2 * pad) / b.w, top ? 9 : (vh - 2 * pad) / b.h)); return { z, x: (vw - b.w * z) / 2 - b.x * z, y: top ? pad - b.y * z : (vh - b.h * z) / 2 - b.y * z }; };
  const pad = () => (root.clientWidth < 620 ? 12 : 44);
  /* an element is brought into view so that all of its picture and its controls are seen; only the words may run on below */
  const reach = (e) => Math.round(((e.ctl.offsetHeight ? e.ctl : e.fig).getBoundingClientRect().bottom - e.box.getBoundingClientRect().top) / cam.z), extents = (e) => e.w + 'x' + e.h + 'x' + (e.f.kind ? reach(e) : 0);
  function show(id, ms, title = false) {
    const e = E.get(id); if (!e) return; const b = bounds([e]), over = title ? head.offsetHeight : 0, p = pad(); b.y -= over;
    const tall = e.f.kind ? reach(e) + over : 0, z = Math.min(1.15, tall ? Math.max(.52, (root.clientHeight - 2 * p) / tall) : 9);
    fly(frameOf(b, p, z, true), ms); aim = { id, title, was: extents(e) };
  }
  const flyTo = (id, ms) => show(id, ms);
  const flyAll = () => { aim = null; const L = [...E.values()]; if (L.length) { const b = bounds(L); b.y -= 130; b.h += 130 + stubs.length * 74; fly(frameOf(b, 48, 1)); } };
  const start = (ms) => { const e = order[0]; if (e) return show(e.id, ms, true); const h = head.offsetHeight; fly(frameOf({ x: 0, y: -h, w: 900, h: 1 }, pad(), 1.15, true), ms); };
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
  root.addEventListener('wheel', (e) => { if (e.target.closest('textarea')) return; const cut = e.target.closest('.body.short'); if (cut && !e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && (e.deltaY < 0 ? cut.scrollTop > 0 : cut.scrollTop < cut.scrollHeight - cut.clientHeight - 1)) return;   // a box he made shorter than its words
    e.preventDefault(); before = null; const u = e.deltaMode ? 18 : 1; if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * .01)); else { stop(); cam.x -= e.deltaX * u; cam.y -= e.deltaY * u; paint(); } }, { passive: false });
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
    if (on) { const own = t.closest('.sc-ctl, a, button, .handle, textarea') || (t.closest('.stage') && on.f.kind === '3d'), text = t.closest('.text'), say = !own && t.closest('.say'), n = say && !root.classList.contains('slim') ? +say.dataset.n : -1, g = t.dataset.g || 'move'; if (n >= 0 && !text && (t.closest('.grip, header')) && (g !== 'move' || pictured(on) || n)) { act = { k: 'box', on, n, g, x: e.clientX, y: e.clientY }; return; } act = own || text ? { k: 'click', on, x: e.clientX, y: e.clientY } : { k: 'move', on, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; return; }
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
    if (act.k === 'box') {   // by its edge or its title a box is moved, by its right and lower edge it is made another size
      const { on, n, g } = act, q = on.says[n]; if (!act.moved) { act.moved = true; stop(); root.setPointerCapture(e.pointerId); CW.hideTip(); q.box.classList.add('held'); root.style.cursor = g === 'move' ? 'grabbing' : getComputedStyle(e.target).cursor; act.was = { ...spot(on, n) }; act.from = { x: q.box.offsetLeft, y: q.box.offsetTop, w: q.box.offsetWidth, h: q.box.offsetHeight }; }
      const { was, from } = act, X = dx / cam.z, Y = dy / cam.z, now = { ...was }, r = Math.round; if (g === 'move') Object.assign(now, { x: r(from.x + X), y: r(from.y + Y), w: was.w ?? from.w }); if (g === 'e' || g === 'se') now.w = r(Math.max(140, from.w + X)); if (g === 's' || g === 'se') now.h = r(Math.max(48, from.h + Y));
      places[on.id + '#' + n] = now; arrange(on, n); if (now.h != null && q.body.scrollHeight <= q.body.clientHeight) { delete now.h; arrange(on, n); } return;   // as high as its words is as high as it needs to be
    }
    if (act.k === 'move') { if (!act.moved) { act.moved = true; root.setPointerCapture(e.pointerId); root.classList.add('grab'); act.all = (picked.has(act.on.id) ? [...picked] : [act.on.id]).map((i) => { const q = E.get(i); return [q, q.at ? q.at.x : 0, q.at ? q.at.y : 0]; }); CW.hideTip(); } for (const [q, x, y] of act.all) q.at = { x: x + dx / cam.z, y: y + dy / cam.z }; layout(); }
    else if (act.k === 'brush') { act.moved = true; const x = Math.min(act.x, e.clientX), y = Math.min(act.y, e.clientY), w = Math.abs(dx), h = Math.abs(dy); Object.assign(brush.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); brush.hidden = false; act.hit = [...E.values()].filter((q) => { const l = cam.x + q.x * cam.z, t = cam.y + q.y * cam.z; return l < x + w && l + q.w * cam.z > x && t < y + h && t + q.h * cam.z > y; }).map((q) => q.id); }
  });
  let eat = false; const up = (e) => {
    ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; root.classList.remove('grab'); root.style.cursor = ''; const a = act; act = null; brush.hidden = true; if (a && a.k === 'box' && a.moved) { a.on.says[a.n].box.classList.remove('held'); eat = true; setTimeout(() => { eat = false; }, 0); keepSpot(a.on, a.n, places[a.on.id + '#' + a.n]); layout(); return; } if (!a || e.type === 'pointercancel') return;
    if (a.k === 'move' && a.moved) { eat = true; setTimeout(() => { eat = false; }, 0); for (const [q] of a.all) store.move(q.id, q.at); return; }
    if (a.k === 'brush') { if (a.moved) select(a.hit, a.add); else if (!a.add) select([]); return; }
    if (a.on && !(a.k === 'click' && String(getSelection()))) select([a.on.id], e.shiftKey);
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('click', (e) => { if (eat) { e.stopPropagation(); e.preventDefault(); } }, true);
  world.addEventListener('dblclick', (e) => { const q = elOf(e.target); if (q && e.target.closest('.tx') && !e.target.closest('a, textarea')) { getSelection().removeAllRanges(); return edit(q, +e.target.closest('.say').dataset.n); } const g = q && e.target.closest('.grip'); if (g && g.parentNode === q.pic) { q.at = null; delete places[q.id]; store.move(q.id, null); layout(); return; } if (g) { const n = +g.parentNode.dataset.n; keepSpot(q, n, null); arrange(q, n); layout(); return; } if (q && !e.target.closest('.sc-ctl, .tx') && !(e.target.closest('.stage') && q.f.kind === '3d')) flyTo(q.id); });
  head.addEventListener('click', () => select([...E.keys()]));

  /* ---- board → agent ---- */
  const view = { touched: [] }; let timer = 0;
  const strays = (e) => { const parts = e.f.kind ? e.parts : new Set(); return parts ? [...new Set(refsIn(e.f.text))].filter((n) => !parts.has(n)).map((n) => `the words point at "#${n}", and no part of the picture has that name${parts.size ? '; there are: ' + [...parts].join(', ') : ''}`).concat(partsOf(e.f.text).filter(([n]) => n !== null && !(e.held || new Set()).has(n)).map(([n]) => `the words after "@ ${n}" are for what is inside a place, and no S.inside has that name`)).concat(e.f.rel.off && !E.has(e.f.rel.off) && !drafts.has(e.f.rel.off) ? [`"off: ${e.f.rel.off}": there is no such element`] : []) : []; };
  const wrong = () => Object.fromEntries([...[...E.values()].filter((e) => !drafts.has(e.id)), ...drafts.values()].map((e) => [e.id, [...new Set([...e.errs, ...(e.trial || []), ...(e.marks || []), ...strays(e)])].slice(0, 8)]).filter(([, l]) => l.length));
  const faults = () => Object.entries(wrong()).flatMap(([id, l]) => l.map((x) => address(id) + ': ' + x));
  /* where he is: the element that is most completely in view, or that fills the view; of two equally so, the upper one */
  const looking = () => { const vw = root.clientWidth, vh = root.clientHeight; return [...E.values()].map((e) => { const t = cam.y + e.y * cam.z, l = cam.x + e.x * cam.z, w = e.w * cam.z, h = e.h * cam.z, a = Math.max(0, Math.min(t + h, vh) - Math.max(t, 0)) * Math.max(0, Math.min(l + w, vw) - Math.max(l, 0)); return { id: e.id, a, y: t, k: Math.round(10 * Math.max(a / (w * h || 1), a / (vw * vh || 1))) }; }).filter((x) => x.a > 6e3).sort((p, q) => q.k - p.k || p.y - q.y).slice(0, 4).map((x) => x.id); };
  const say = () => { clearTimeout(timer); timer = setTimeout(() => { if (!boardId) return; const q = String(getSelection()), n = q && getSelection().anchorNode, on = n && elOf(n.nodeType === 1 ? n : n.parentElement);
    store.report({ looking: looking().map((id) => { const at = E.get(id).uid ? APERIO.path(E.get(id).uid) : []; return address(id) + (at.length ? ' @ ' + at.join(' › ') : ''); }), selected: [...picked].map(address), quote: on ? { in: address(passage(on, +((n.nodeType === 1 ? n : n.parentElement).closest('.say')?.dataset.n ?? 0))), text: q.slice(0, 400) } : null, touched: view.touched }); store.faults(wrong()); }, 400); };
  function touch(id, what) { if (!what) return; const k = id + ': ' + what.split('=')[0], last = view.touched[view.touched.length - 1]; if (last === id + ': ' + what || (last && what.includes('=') && last.startsWith(k + '='))) view.touched.pop(); view.touched.push(id + ': ' + what); view.touched = view.touched.slice(-6); say(); }
  APERIO.onTouch = (uid, name) => touch(uid.split('~')[0], name);
  world.addEventListener('input', (e) => { const q = elOf(e.target), w = e.target.closest('.at-slider'); if (q && w) touch(q.id, w.querySelector('.at-row').firstChild.textContent.trim() + ' = ' + e.target.value); });
  world.addEventListener('click', (e) => { const q = elOf(e.target), b = e.target.closest('.seg button'); if (q && b) touch(q.id, b.textContent.trim()); });
  for (const k of ['input', 'click', 'pointerup']) world.addEventListener(k, (e) => { const q = elOf(e.target); if (q && q.uid) APERIO.settle(q.uid); });
  document.addEventListener('selectionchange', say);

  /* ---- one state of the folder in, one state of the person out; how they travel is the wire's business ---- */
  function reset(id) { gen.n++; line = Promise.resolve(); for (const k of [...E.keys()]) drop(k); board = { title: '', route: [] }; boardId = id; drafts.clear(); wanted.clear(); picked.clear(); view.touched = []; before = null; }
  let latest = null;
  function sync(s) {   // s: { id, prefix, src, files: [[id, src]], places, cam, live, unseen }
    const opening = s.id !== boardId, bare = !opening && !E.size; if (opening) { reset(s.id); places = s.places || {}; } prefix = s.prefix; board = parseBoard(s.src);
    const have = new Set(s.files.map((x) => x[0])); for (const k of [...E.keys()]) if (!have.has(k)) drop(k); for (const k of [...drafts.keys()]) if (!have.has(k)) drafts.delete(k); latest = s;
    const p = take(s.files, s.live, s.unseen); layout(); if (opening) { if (s.cam && !s.live) { Object.assign(cam, s.cam); paint(); } else requestAnimationFrame(() => start(0)); } else if (bare && E.size) requestAnimationFrame(() => start(0)); return p.then(soon);
  }
  new ResizeObserver(() => { fitWords(); layout(); }).observe(root); fitWords(); paint();
  window.APERIO_BOARD = { sync, say, layout, E, cam, view, select, flyAll, flyTo, looking, errors: () => faults() };
  store.connect(window.APERIO_BOARD);
})();
