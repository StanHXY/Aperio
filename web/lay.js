/* Places from relations. Said is only what there is, how large it is and what it comes out of; where everything stands and how the lines run follows from that.
   Stages run to the right: a thing stands one stage after the last thing it comes out of. What comes about at the same stage is spread downwards, each in a lane that runs on straight as far as it can.
   things: { id: { w, h, from: 'a' | ['a', 'b'], back: 'a', name, note, by, left, right } }, the first of `from` is the one it carries on. With `both` every line has room beside it for one that comes back along it. No DOM in here, so it can be tested on its own. */
const APERIO_LAY = (() => {
  const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const wide = (t, size) => String(t || '').replace(/\\[a-z]+|[_^{}$]/gi, '').length * size * .56;
  /* the middle by weight; between two that weigh the same, halfway */
  const median = (l) => { const s = l.slice().sort((a, b) => a[0] - b[0]), half = s.reduce((n, x) => n + x[1], 0) / 2; let n = 0; for (let k = 0; k < s.length; k++) { n += s[k][1]; if (n > half + 1e-9) return s[k][0]; if (Math.abs(n - half) < 1e-9) return (s[k][0] + s[Math.min(k + 1, s.length - 1)][0]) / 2; } return 0; };

  function stages(ids, T) {
    const at = {}, open = new Set(), kids = {}; for (const i of ids) for (const p of list(T[i].from)) { if (!T[p]) throw new Error(`lay: "${i}" comes out of "${p}", which is not there`); (kids[p] ??= []).push(i); }
    const go = (i) => { if (i in at) return at[i]; if (open.has(i)) throw new Error(`lay: "${i}" comes out of itself; what returns to an earlier thing is written as back`); open.add(i); const r = Math.max(-1, ...list(T[i].from).map(go)) + 1; open.delete(i); return (at[i] = r); };
    ids.forEach(go); for (const i of ids.slice(1)) if (!list(T[i].from).length && kids[i]) at[i] = Math.max(0, Math.min(...kids[i].map((k) => at[k])) - 1);   // what only joins later stands right before where it joins
    return at;
  }

  function arrange(T, o = {}) {
    const ids = Object.keys(T); if (!ids.length) return { at: {}, lines: [], type: 16 };
    for (const i of ids) if (!(T[i].w > 0 && T[i].h > 0)) throw new Error(`lay: "${i}" needs w and h`);
    let out = null, type = o.type || 20; for (let n = 0; n < 3; n++) { out = once(T, ids, o, type); if (o.type) break; type = Math.round(Math.min(34, Math.max(15, out.W / 84, out.H / 44))); } return out;
  }

  function once(T, ids, o, type) {
    const LANE = o.both ? 30 : 14, NEXT = o.both ? 40 : 26;   // between two bends in one gap, between two lines that enter one thing
    const st = stages(ids, T), N = Math.max(...Object.values(st)) + 1, cols = Array.from({ length: N }, () => []), links = [];
    const node = {}; for (const i of ids) cols[st[i]].push((node[i] = { i, r: st[i], w: T[i].w, h: T[i].h, top: T[i].name ? type * 1.75 : 6, near: [] }));
    /* many that join as equals meet in the middle; otherwise the first one is carried on and the others come to it */
    const equal = (i) => list(T[i].from).length > 2;
    /* a line that passes stages on its way holds a lane of its own there */
    for (const i of ids) list(T[i].from).forEach((p, k) => { const chain = [node[p]]; for (let r = st[p] + 1; r < st[i]; r++) { const d = { r, w: 0, h: 0, top: 0, pass: true, near: [] }; cols[r].push(d); chain.push(d); } chain.push(node[i]); links.push({ from: p, to: i, first: !k, chain }); for (let j = 1; j < chain.length; j++) { const a = chain[j - 1], b = chain[j], w = a.pass && b.pass ? 8 : k && !equal(i) ? 1 : 3; a.near.push([b, w, 1]); b.near.push([a, w, -1]); } });

    /* order within a stage: as few crossings as possible, else as it was said */
    const seat = () => cols.forEach((c) => c.forEach((n, k) => { n.k = k; })), cross = () => { let x = 0; for (let r = 1; r < N; r++) { const e = cols[r].flatMap((n) => n.near.filter((q) => q[2] < 0).map((q) => [q[0].k, n.k])); for (let a = 0; a < e.length; a++) for (let b = a + 1; b < e.length; b++) if ((e[a][0] - e[b][0]) * (e[a][1] - e[b][1]) < 0) x++; } return x; };
    seat(); let best = cross(), kept = cols.map((c) => c.slice());
    for (let s = 0; s < 8; s++) { const d = s % 2 ? 1 : -1, order = cols.map((_, r) => r); if (d > 0) order.reverse();
      for (const r of order) { const key = new Map(cols[r].map((n) => { const l = n.near.filter((q) => q[2] === d); return [n, l.length ? l.reduce((v, q) => v + q[0].k, 0) / l.length : n.k]; })); cols[r].sort((a, b) => key.get(a) - key.get(b) || a.k - b.k); cols[r].forEach((n, k) => { n.k = k; }); }
      const x = cross(); if (x < best) { best = x; kept = cols.map((c) => c.slice()); } }
    kept.forEach((c, r) => { cols[r] = c; }); seat();
    for (let again = best > 0, n = 0; again && n < 20; n++) { again = false; for (const c of cols) for (let k = 1; k < c.length; k++) { [c[k - 1], c[k]] = [c[k], c[k - 1]]; seat(); const x = cross(); if (x < best) { best = x; again = true; } else { [c[k - 1], c[k]] = [c[k], c[k - 1]]; seat(); } } }

    /* heights: every lane as straight as its neighbours allow, nothing closer than it may be */
    const air = o.air ?? Math.max(26, type * 1.6), sep = (a, b) => a.h / 2 + b.h / 2 + b.top + (a.pass || b.pass ? Math.max(18, type) : air);
    const fit = (c, want) => { const off = [0]; for (let k = 1; k < c.length; k++) off[k] = off[k - 1] + sep(c[k - 1], c[k]); const B = []; c.forEach((n, k) => { B.push({ v: want[k] - off[k], w: n.pass ? .5 : 1, n: 1 }); while (B.length > 1 && B[B.length - 2].v > B[B.length - 1].v) { const b = B.pop(), a = B.pop(); B.push({ v: (a.v * a.w + b.v * b.w) / (a.w + b.w), w: a.w + b.w, n: a.n + b.n }); } }); let k = 0; for (const b of B) for (let j = 0; j < b.n; j++, k++) c[k].y = b.v + off[k]; };
    cols.forEach((c) => { let y = 0; c.forEach((n, k) => { y += k ? sep(c[k - 1], n) : 0; n.y = y; }); const m = y / 2; c.forEach((n) => { n.y -= m; }); });
    const pull = (c, side) => fit(c, c.map((n) => { const l = n.near.filter((q) => !side || q[2] === side); return l.length ? median(l.map((q) => [q[0].y, q[1]])) : n.y; }));
    for (let n = 0; n < 4; n++) { for (let r = 1; r < N; r++) pull(cols[r], -1); for (let r = N - 2; r >= 0; r--) if (cols[r].some((q) => !q.near.some((e) => e[2] < 0))) pull(cols[r], cols[r].every((q) => !q.near.some((e) => e[2] < 0)) ? 1 : 0); }
    for (let n = 0; n < 12; n++) for (let r = 1; r < N; r++) pull(cols[r], -1);
    /* two that belong only to each other stand level, however much room their neighbours take */
    const only = (n, d) => { const l = n.near.filter((q) => q[2] === d); return l.length === 1 ? l[0][0] : null; };
    for (let r = N - 2; r >= 0; r--) fit(cols[r], cols[r].map((n) => { const k = only(n, 1); return k && (only(k, -1) === n || !n.near.some((q) => q[2] < 0)) ? k.y : n.near.some((q) => q[2] < 0) ? n.y : median(n.near.map((q) => [q[0].y, q[1]])); }));

    /* widths: a gap is smaller than what it holds apart, but its lines and its word have to fit */
    const ws = ids.map((i) => T[i].w).sort((a, b) => a - b), gap = o.gap ?? Math.min(130, Math.max(60, ws[ws.length >> 1] * .55)), bends = Array.from({ length: N }, () => []);
    for (const l of links) { l.lane = l.chain.map((n) => n.y); const v = l.chain[l.chain.length - 1], u = l.chain[l.chain.length - 2], y = u.y, foot = v.y + v.h / 2;
      const under = !l.first && !equal(l.to) && y > foot + 12 && !cols[v.r].some((n) => n !== v && n.y + n.h / 2 > foot && n.y - n.h / 2 - n.top < y + 8);
      l.under = under; if (under) l.lane[l.lane.length - 1] = y; }
    for (const i of ids) { const v = node[i], side = links.filter((l) => l.to === i && !l.under), step = Math.min(NEXT, v.h / (side.length + 1)); if (side.length > 1) { const s = side.slice().sort((a, b) => a.lane[a.lane.length - 2] - b.lane[b.lane.length - 2]), main = equal(i) ? (s.length - 1) / 2 : s.findIndex((l) => l.first); s.forEach((l, k) => { l.lane[l.lane.length - 1] = v.y + (k - main) * step; }); } }
    for (const l of links) for (let j = 1; j < l.lane.length; j++) if (Math.abs(l.lane[j] - l.lane[j - 1]) > .5) { const g = l.chain[j].r, key = j === 1 ? 'out:' + l.from : 'in:' + l.to + ':' + l.from; if (!bends[g].includes(key)) bends[g].push(key); }
    const X = [0], left = (c) => Math.max(0, ...c.map((n) => (n.pass ? 0 : T[n.i].left || 0))), right = (c) => Math.max(0, ...c.map((n) => (n.pass ? 0 : T[n.i].right || 0))), W = cols.map((c) => Math.max(1, ...c.map((n) => n.w))), G = [0];
    for (let r = 1; r < N; r++) { const word = Math.max(0, ...cols[r].map((n) => (n.pass || !T[n.i].by ? 0 : wide(T[n.i].by, type * .8) + 44))); G[r] = Math.max(gap + Math.max(0, bends[r].length - 1) * LANE, word + (bends[r].length ? LANE * bends[r].length : 0)); X[r] = X[r - 1] + W[r - 1] + right(cols[r - 1]) + G[r] + left(cols[r]); }
    const at = {}; for (const i of ids) { const n = node[i], x = X[n.r] + (W[n.r] - n.w) / 2; at[i] = { x, y: n.y - n.h / 2, w: n.w, h: n.h, cx: x + n.w / 2, cy: n.y }; }
    const x0 = left(cols[0]), y0 = Math.min(...ids.map((i) => at[i].y - node[i].top)); for (const i of ids) { at[i].y -= y0; at[i].cy -= y0; }

    const lines = links.map((l) => { const a = at[l.from], b = at[l.to], out = a.x + a.w + (T[l.from].right || 0) + 8, pts = [[out, l.lane[0] - y0]];
      for (let j = 1; j < l.lane.length; j++) { if (Math.abs(l.lane[j] - l.lane[j - 1]) <= .5) continue; const r = l.chain[j].r, key = j === 1 ? 'out:' + l.from : 'in:' + l.to + ':' + l.from, k = bends[r].indexOf(key), x = X[r] - left(cols[r]) - G[r] + 8 + (Math.min(G[r], gap + bends[r].length * LANE) - 16) * (k + 1) / (bends[r].length + 1); pts.push([x, l.lane[j - 1] - y0], [x, l.lane[j] - y0]); }
      const y = l.lane[l.lane.length - 1] - y0; if (l.under) { const s = links.filter((q) => q.to === l.to && q.under), k = s.indexOf(l), x = b.cx + (k - (s.length - 1) / 2) * 22; pts.push([x, y], [x, b.y + b.h + 8]); } else pts.push([b.x - (T[l.to].left || 0) - 8, y]);
      return { from: l.from, to: l.to, pts, by: l.first ? T[l.to].by : undefined }; });
    /* what returns runs around everything, below */
    let floor = Math.max(...ids.map((i) => at[i].y + at[i].h), ...lines.flatMap((l) => l.pts.map((p) => p[1]))), far = Math.max(...ids.map((i) => at[i].x + at[i].w + (T[i].right || 0)));
    for (const i of ids) for (const b of list(T[i].back)) { if (!at[b]) throw new Error(`lay: "${i}" goes back into "${b}", which is not there`); floor += Math.max(30, type * 1.5); const u = at[i], v = at[b], free = !ids.some((q) => q !== i && at[q].y > u.y && at[q].x < u.cx + 10 && at[q].x + at[q].w > u.cx - 10), end = v.x - (T[b].left || 0), y = v.y + v.h - Math.min(12, v.h / 4), side = u.x + u.w + (T[i].right || 0);
      lines.push({ from: i, to: b, back: true, pts: [...(free ? [[u.cx, u.y + u.h + 8]] : [[side + 8, u.cy], [side + 28, u.cy], [side + 28, floor]]), ...(free ? [[u.cx, floor]] : []), [end - 40, floor], [end - 40, y], [end - 8, y]] }); }
    return { at, lines, type, W: far + x0, H: floor };
  }
  /* the way back along a line, beside it: on its right hand as it runs there */
  arrange.beside = (pts, d) => {
    const n = pts.slice(1).map((b, i) => { const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * d, (b[0] - a[0]) / l * d]; });
    return pts.map((p, i) => { const u = n[Math.max(0, i - 1)], v = n[Math.min(n.length - 1, i)], turn = Math.abs(u[0] * v[1] - u[1] * v[0]) > d * d * .5; return turn ? [p[0] + u[0] + v[0], p[1] + u[1] + v[1]] : [p[0] + v[0], p[1] + v[1]]; }).reverse();
  };
  return arrange;
})();
if (typeof module !== 'undefined') module.exports = APERIO_LAY;
