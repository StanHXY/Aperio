/* The file format, shared by the board (browser) and the extension host (Node).
   element: front matter, at most one ```js 2d|3d block, words.  board: "# title" and "- id  name" lines, the main line in order. */
const APERIO_FILE = (() => {
  const FRONT = /^---\n([\s\S]*?)\n---\n?/, FIGURE = /^```js (2d|3d)[^\n]*\n([\s\S]*?)(?:\n```[ \t]*(?:\n|(?![\s\S]))|(?![\s\S]))/m;
  const lf = (s) => String(s).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  function parse(raw) {
    const src = lf(raw), f = { title: '', rel: {}, kind: null, code: '', text: '' }, m = FRONT.exec(src), rest = m ? src.slice(m[0].length) : src;
    if (m) for (const l of m[1].split('\n')) { const k = /^(\w+):\s*(.*)$/.exec(l); if (!k) continue; const v = k[2].trim().replace(/^(["'])(.*)\1$/, '$2'); if (k[1] === 'title') f.title = v; else if (v) f.rel[k[1]] = v.replace(/\.md$/, ''); }
    const c = FIGURE.exec(rest); if (c) { f.kind = c[1]; f.code = c[2]; f.text = (rest.slice(0, c.index) + rest.slice(c.index + c[0].length)).trim(); } else f.text = rest.trim();
    return f;
  }
  /* the same file with other words; front matter and figure stay byte for byte */
  function withText(raw, text) {
    const src = lf(raw), m = FRONT.exec(src), front = m ? src.slice(0, m[0].length) : '', rest = src.slice(front.length), c = FIGURE.exec(rest);
    return front + (c ? c[0].replace(/\n?$/, '\n') : '') + (text.trim() ? text.trim() + '\n' : '');
  }
  function parseBoard(raw) { const b = { title: '', route: [] }; for (const l of lf(raw).split('\n')) { let m; if ((m = /^#\s+(.+)/.exec(l))) b.title = m[1].trim(); else if ((m = /^-\s+(\S+)\s+(.+)/.exec(l))) b.route.push([m[1], m[2].trim()]); } return b; }
  return { parse, withText, parseBoard };
})();
if (typeof module !== 'undefined') module.exports = APERIO_FILE;
