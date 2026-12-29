/* The file format, shared by the board (browser) and the programs around it (Node). A board is one Markdown note:
   "# title", and every "## name" in it is an element: a comment with what else there is to say about it, at most one ```js 2d|3d block, words.
   Their order is the main line; one with nothing in it is still ahead. */
const REVELIO_FILE = (() => {
  const TOP = /^---\n[\s\S]*?\n---(?:\n|$)/, HEAD = /^##[ \t]+(\S.*?)[ \t]*$/, NOTE = /^\s*<!--([\s\S]*?)-->[ \t]*\n?/, FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
  const FIGURE = /^```js (2d|3d)[^\n]*\n([\s\S]*?)(?:\n```[ \t]*(?:\n|(?![\s\S]))|(?![\s\S]))/m;
  const lf = (s) => String(s).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  /* a name others can call it by, in an address and as the name of a file */
  const slug = (s) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, ''), plain = (s) => s.trim().replace(/[\\/:*?"<>|#@\s\0]+/g, '-').replace(/^[.-]+|-+$/g, '');

  /* what is between fences is no heading. A figure ends at the next name even when its fence was left open: no JavaScript begins like that */
  function* lines(src) {
    let at = 0, open = null;
    for (const l of src.split('\n')) {
      const m = FENCE.exec(l), from = at; at += l.length + 1;
      if (open && open.figure && HEAD.test(l)) open = null;
      if (open) { if (m && m[1][0] === open.mark[0] && m[1].length >= open.mark.length && !m[2].trim()) open = null; continue; }
      if (m && !(m[1][0] === '`' && m[2].includes('`'))) { open = { mark: m[1], figure: /^js [23]d\b/.test(m[2].trim()) }; continue; }
      yield [l, from];
    }
    if (open) yield [null, open.mark];
  }
  /* the note in its pieces: { title, lead, items: [{ id, src, from, to }] }. What stands before the first name (lead) is not on the board */
  function split(raw) {
    const src = lf(raw), top = (TOP.exec(src) || [''])[0].length, items = [], ids = new Set(); let title = '', lead = top;
    for (const [l, at] of lines(src.slice(top))) {
      if (l === null) break; const h = HEAD.exec(l), t = !items.length && !title && /^#[ \t]+(\S.*?)[ \t]*$/.exec(l);
      if (t) { title = t[1]; lead = top + at + l.length; } if (h) items.push({ from: top + at });
    }
    items.forEach((q, i) => { q.to = i + 1 < items.length ? items[i + 1].from : src.length; q.src = src.slice(q.from, q.to).trimEnd(); const f = parse(q.src), own = plain(f.id) || slug(f.title) || 'step'; let id = own; for (let n = 2; ids.has(id.toLowerCase()); n++) id = `${own}-${n}`; ids.add(id.toLowerCase()); q.id = id; q.twin = id !== own; });
    return { src, title, lead: src.slice(lead, items.length ? items[0].from : src.length).trim(), items };
  }
  /* one element. rel: how it relates to others; spot: the place or part of the other one it came out of */
  function parse(raw) {
    const src = lf(raw), f = { id: '', title: '', rel: {}, spot: null, kind: null, code: '', text: '' }, { title, note, rest } = pieces(src); f.title = title;
    for (const l of (note ? NOTE.exec(note)[1] : '').split(/[;\n]/)) {
      const k = /^\s*(\w+)\s*(?::\s*(.*?))?\s*$/.exec(l); if (!k) continue; const v = k[2] ?? 'true'; if (!v || (k[1] === 'draft' && v === 'false')) continue; if (k[1] === 'id') { f.id = v; continue; }
      const [, id, room, part] = /^#?(.*?)(?:@([^#]+))?(?:#(.+))?$/.exec(v); f.rel[k[1]] = plain(id); if (room || part) f.spot = { room: room || null, part: part || null };
    }
    const c = FIGURE.exec(rest); if (c) { f.kind = c[1]; f.code = c[2]; f.text = (rest.slice(0, c.index) + rest.slice(c.index + c[0].length)).trim(); } else f.text = rest.trim();
    return f;
  }
  function pieces(src) { const h = HEAD.exec(src.split('\n', 1)[0]), head = h ? src.slice(0, src.indexOf('\n') + 1 || src.length) : '', n = NOTE.exec(src.slice(head.length)), note = n && /^\s*\w+\s*(:|;|$)/m.test(n[1]) ? n[0] : ''; return { title: h ? h[1] : '', head, note, rest: src.slice(head.length + note.length) }; }
  /* the same element with other words; its name, its comment and its figure stay byte for byte */
  function withText(raw, text) {
    const { head, note, rest } = pieces(lf(raw)), c = FIGURE.exec(rest), nl = (s) => s && s.replace(/\n?$/, '\n'); return nl(head) + nl(note) + (c ? nl(c[0]) : '') + tame(text);
  }
  /* words stay inside their element: no new name begins in them, and a fence that was opened is closed */
  function tame(text) { let t = lf(text).trim(); if (!t) return ''; const cut = []; let open = null; for (const [l, at] of lines(t)) { if (l === null) open = at; else if (HEAD.test(l)) cut.push(at); } for (const at of cut.reverse()) t = t.slice(0, at) + '#' + t.slice(at); return t + '\n' + (open ? open + '\n' : ''); }

  /* the whole note with one element changed, taken out (src = null) or put back in before another */
  const join = (l) => l.map((s) => s.trim()).filter(Boolean).join('\n\n') + '\n';
  function withItem(raw, id, src) { const b = split(raw), i = b.items.findIndex((q) => q.id === id); if (i < 0) return null; const { from, to } = b.items[i], tail = b.src.slice(to); return src === null ? join([b.src.slice(0, from), tail]) : b.src.slice(0, from) + src.trimEnd() + (tail ? '\n\n' + tail : '\n'); }
  function putBack(raw, src, before) { const b = split(raw), q = b.items.find((x) => x.id === before), at = q ? q.from : b.src.length; return join([b.src.slice(0, at), src, b.src.slice(at)]); }

  /* the words come in parts: those for the whole picture, and after a line "@ name" those for what is inside the place of that name */
  function partsOf(text) { const l = String(text).split(/^@ +(\S.*?)[ \t]*$/m), out = [[null, l[0].trim()]]; for (let i = 1; i < l.length; i += 2) out.push([l[i], l[i + 1].trim()]); return out; }
  const withPart = (text, name, words) => partsOf(text).map(([n, w]) => (n === null ? '' : '@ ' + n + '\n\n') + (n === name ? words.trim() : w)).filter(Boolean).join('\n\n');
  /* a place that is a step of its own has a name: the heading its words begin with */
  function titled(words) { const m = /^###[ \t]+(\S.*?)[ \t]*(?:\n|$)/.exec(words); return m ? [m[1], words.slice(m[0].length).trim()] : [null, words]; }
  /* a line of only "---" begins another box of words */
  const boxesOf = (words) => String(words).split(/^---+[ \t]*$/m).map((w) => w.trim()).filter((w, i) => w || !i);
  const withBox = (words, n, text) => boxesOf(words).map((w, i) => (i === n ? text.trim() : w)).filter((w, i) => w || !i).join('\n\n---\n\n');

  /* what the board draws: the elements that have something in them, and the way through them all, "id" or "id@place" with the name of the step */
  function read(raw) {
    const b = split(raw), files = [], route = []; for (const { id, src } of b.items) {
      const f = parse(src); if (f.kind || f.text) files.push([id, src]); if (!f.rel.off && !f.rel.with) route.push([id, f.title]);
      for (const [n, w] of partsOf(f.text)) if (n !== null && titled(w)[0]) route.push([id + '@' + n, titled(w)[0]]);
    }
    return { title: b.title, lead: b.lead, route, files, twins: b.items.filter((q) => q.twin).map((q) => q.id) };
  }
  return { split, parse, read, withText, withItem, putBack, partsOf, withPart, titled, boxesOf, withBox, slug };
})();
if (typeof module !== 'undefined') module.exports = REVELIO_FILE;
