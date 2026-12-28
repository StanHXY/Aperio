/* The file format, shared by the board (browser) and the extension host (Node).
   element: front matter, at most one ```js 2d|3d block, words.  board: "# title" and "- id  name" lines, the main line in order. */
const REVELIO_FILE = (() => {
  const FRONT = /^---\n([\s\S]*?)\n---\n?/, FIGURE = /^```js (2d|3d)[^\n]*\n([\s\S]*?)(?:\n```[ \t]*(?:\n|(?![\s\S]))|(?![\s\S]))/m;
  const lf = (s) => String(s).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  function parse(raw) {
    const src = lf(raw), f = { title: '', rel: {}, kind: null, code: '', text: '' }, m = FRONT.exec(src), rest = m ? src.slice(m[0].length) : src;
    if (m) for (const l of m[1].split('\n')) { const k = /^(\w+):\s*(.*)$/.exec(l); if (!k) continue; const v = k[2].trim().replace(/^(["'])(.*)\1$/, '$2'); if (k[1] === 'title') f.title = v; else if (v) { const [, id, room, part] = /^(.*?)(?:\.md)?(?:@([^#]+))?(?:#(.+))?$/.exec(v); f.rel[k[1]] = id; if (room || part) f.spot = { room: room || null, part: part || null }; } }   // it may have come out of one place or one part of the other
    const c = FIGURE.exec(rest); if (c) { f.kind = c[1]; f.code = c[2]; f.text = (rest.slice(0, c.index) + rest.slice(c.index + c[0].length)).trim(); } else f.text = rest.trim();
    return f;
  }
  /* the same file with other words; front matter and figure stay byte for byte */
  function withText(raw, text) {
    const src = lf(raw), m = FRONT.exec(src), front = m ? src.slice(0, m[0].length) : '', rest = src.slice(front.length), c = FIGURE.exec(rest);
    return front + (c ? c[0].replace(/\n?$/, '\n') : '') + (text.trim() ? text.trim() + '\n' : '');
  }
  /* the words come in parts: those for the whole picture, and after a line "@ name" those for what is inside the place of that name */
  function partsOf(text) { const l = String(text).split(/^@ +(\S.*?)[ \t]*$/m), out = [[null, l[0].trim()]]; for (let i = 1; i < l.length; i += 2) out.push([l[i], l[i + 1].trim()]); return out; }
  const withPart = (text, name, words) => partsOf(text).map(([n, w]) => (n === null ? '' : '@ ' + n + '\n\n') + (n === name ? words.trim() : w)).filter(Boolean).join('\n\n');
  /* a line of only "---" begins another box of words */
  const boxesOf = (words) => String(words).split(/^---+[ \t]*$/m).map((w) => w.trim()).filter((w, i) => w || !i);
  const withBox = (words, n, text) => boxesOf(words).map((w, i) => (i === n ? text.trim() : w)).filter((w, i) => w || !i).join('\n\n---\n\n');
  function parseBoard(raw) { const b = { title: '', route: [] }; for (const l of lf(raw).split('\n')) { let m; if ((m = /^#\s+(.+)/.exec(l))) b.title = m[1].trim(); else if ((m = /^-\s+(\S+)\s+(.+)/.exec(l))) b.route.push([m[1], m[2].trim()]); } return b; }
  return { parse, withText, partsOf, withPart, boxesOf, withBox, parseBoard };
})();
if (typeof module !== 'undefined') module.exports = REVELIO_FILE;
