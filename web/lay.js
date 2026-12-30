/* Places from relations. Said is only what there is, how large it is and what it comes out of; where everything stands and how the lines run follows from that.
   Stages run to the right: a thing stands one stage after the last thing it comes out of. What comes about at the same stage is spread downwards, each in a lane that runs on straight as far as it can.
   things: { id: { w, h, from: 'a' | ['a', 'b'], back: 'a', name, note, by, left, right } }, the first of `from` is the one it carries on. With `both` every line has room beside it for one that comes back along it.
   What says `along: 'a'` is about the same rows or columns as `a`, whatever it comes out of: it stands in line with it, so the eye goes across from one to the other.
   The one who draws has the last word: a thing with `at` stands where that says, `at: (P) => [x, y]` being told where the others are, and the lines find their way to it.  No DOM in here, so it can be tested on its own. */
const REVELIO_LAY = (() => {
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
    const own = ids.some((i) => T[i].along) ? lined : ids.some((i) => T[i].at) ? chosen : once;
    let out = null, type = o.type || 20; for (let n = 0; n < 3; n++) { out = own(T, ids, o, type); if (o.type) break; type = Math.round(Math.min(34, Math.max(15, out.W / 84, out.H / 44))); } return out;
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
    for (let r = 1; r < N; r++) { const word = Math.max(0, ...cols[r].map((n) => (n.pass || !T[n.i].by || list(T[n.i].from).length > 1 ? 0 : wide(T[n.i].by, type * .8) + 44))); G[r] = Math.max(gap + Math.max(0, bends[r].length - 1) * LANE, word + (bends[r].length ? LANE * bends[r].length : 0)); X[r] = X[r - 1] + W[r - 1] + right(cols[r - 1]) + G[r] + left(cols[r]); }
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
  /* what is about the same rows, or the same columns, is one thing for the arrangement: a row of them side by side, or a column of them one under the other. In there the first one stands first, then the others as they were said */
  function lined(T, ids, o, type) {
    const head = {}, find = (i, n = 0) => { const a = T[i].along; if (!a || T[i].at) return i; if (!T[a]) throw new Error(`lay: "${i}" is along "${a}", which is not there`); if (n > ids.length) throw new Error(`lay: "${i}" is along itself`); return find(a, n + 1); }; for (const i of ids) head[i] = find(i);
    const rows = {}; for (const i of ids) if (head[i] !== i) (rows[head[i]] ??= [head[i]]).push(i);
    const title = (i) => (T[i].name ? wide(T[i].name, type) + (T[i].note ? type * .5 + wide(T[i].note, type * .72) : 0) + (T[i].by && list(T[i].from).length > 1 ? type * .5 + wide(T[i].by, type * .72) : 0) : 0), F = {}, seat = {};
    for (const h in rows) {
      const l = rows[h], down = !l.some((i) => T[i].h === T[h].h && T[i].w !== T[h].w) && l.some((i) => T[i].w === T[h].w && T[i].h !== T[h].h); let far = 0, across = 0;
      l.forEach((i, k) => {
        const p = l[k - 1], word = T[i].by && list(T[i].from).length < 2 && T[i].from && list(T[i].from)[0] === p ? wide(T[i].by, type * .8) + 48 : 0;
        if (down) { if (k) far += Math.max(type * 2.6, word ? type * 3.4 : 0); seat[i] = [0, far]; far += T[i].h; across = Math.max(across, T[i].w, title(i)); }
        else { if (k) far += Math.max(type * 1.9, word, title(p) + type - T[p].w) + (T[p].right || 0) + (T[i].left || 0); seat[i] = [far, 0]; far += T[i].w; across = Math.max(across, T[i].h); }
      });
      seat[h].down = down; seat[h].size = down ? [across, far] : [far + Math.max(0, title(l[l.length - 1]) - T[l[l.length - 1]].w), across];
    }
    const whole = ids.filter((i) => head[i] === i); for (const i of whole) { const l = rows[i] || [i], from = [...new Set(l.flatMap((j) => list(T[j].from)).map((p) => { if (!T[p]) throw new Error(`lay: "${i}" comes out of "${p}", which is not there`); return head[p]; }))].filter((p) => p !== i); F[i] = { ...T[i], from, along: undefined, back: undefined, ...(rows[i] ? { w: seat[i].size[0], h: seat[i].size[1], by: undefined, right: T[l[l.length - 1]].right, left: (T[i].left || 0) + Math.max(0, ...(seat[i].down ? l : [i]).map((j) => (T[j].by && list(T[j].from).length === 1 && head[list(T[j].from)[0]] !== i ? wide(T[j].by, type * .8) + 44 - (o.gap ?? 60) : 0))) } : {}) }; }
    let base; try { base = (whole.some((i) => F[i].at) ? chosen : once)(F, whole, o, type); } catch (e) { if (!/out of itself/.test(e.message)) throw e; throw new Error(`lay: what stands in line with "${Object.keys(rows).join('", "')}" is partly made out of something that comes out of it, so it can't be one row; leave that one out of the line`); }
    const at = {}; for (const i of ids) { const b = base.at[head[i]], [dx, dy] = rows[head[i]] ? seat[i] : [0, 0], { w, h } = T[i], x = b.x + dx, y = b.y + dy; at[i] = { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }; }
    /* what several in one line bring about together: the last of them leads there, the others go into the next in line, not around it */
    const step = (p, i) => { const l = rows[head[p]], after = l && head[i] !== head[p] ? l.slice(l.indexOf(p) + 1) : []; return after.some((q) => list(T[i].from).includes(q)) ? after[0] : i; };
    /* one under the other: straight down, past the name of the lower one */
    const down = (p, i) => { const l = rows[head[p]]; if (!l || head[i] !== head[p] || !seat[head[p]].down || l.indexOf(i) !== l.indexOf(p) + 1) return null; const a = at[p], b = at[i], x = b.x + Math.min(b.w - 10, Math.max(b.w / 2, title(i) + type)); return [[x, a.y + a.h + 8], [x, b.y - 8]]; };
    return laid(T, ids, type, at, base, (i) => !!rows[head[i]], step, down);
  }
  /* some places are chosen. The rest is arranged as if those were not there, only the order through them is kept; then they are put where they were asked to be, and every line that has to do with them is found anew */
  function chosen(T, ids, o, type) {
    const comes = (i) => list(T[i].from), fixed = (i) => !!T[i].at, free = ids.filter((i) => !fixed(i)), F = {};
    for (const i of ids) for (const p of comes(i)) if (!T[p]) throw new Error(`lay: "${i}" comes out of "${p}", which is not there`);
    stages(ids, Object.fromEntries(ids.map((i) => [i, { from: comes(i) }])));   // says so when something comes out of itself
    const before = (i, seen = new Set()) => [...new Set(comes(i).flatMap((p) => { if (!fixed(p)) return [p]; if (seen.has(p)) return []; seen.add(p); return before(p, seen); }))];
    for (const i of free) F[i] = { ...T[i], from: before(i), back: undefined };
    const base = free.length ? once(F, free, o, type) : { at: {}, lines: [] }, at = { ...base.at };
    for (const i of ids) if (fixed(i)) { const q = typeof T[i].at === 'function' ? T[i].at(at) : T[i].at, [x, y] = Array.isArray(q) ? q : [NaN]; if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`lay: "at" of "${i}" has to give [x, y]; it knows the places of ${Object.keys(at).join(', ') || 'nothing yet'}`); const { w, h } = T[i]; at[i] = { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }; }
    return laid(T, ids, type, at, base, fixed);
  }
  /* the lines, once everything has its place: those between things that were only arranged are there already, the others are found */
  function laid(T, ids, type, at, base, fixed, step = (p, i) => i, straight = () => null) {
    const solid = ids.map((i) => ({ i, x0: at[i].x - (T[i].left || 0), x1: at[i].x + at[i].w + (T[i].right || 0), y0: at[i].y - (T[i].name ? type * 1.6 : 0), y1: at[i].y + at[i].h })), hits = (pts, a, b) => solid.some((q) => q.i !== a && q.i !== b && pts.some((p, k) => k && Math.max(p[0], pts[k - 1][0]) > q.x0 && Math.min(p[0], pts[k - 1][0]) < q.x1 && Math.max(p[1], pts[k - 1][1]) > q.y0 && Math.min(p[1], pts[k - 1][1]) < q.y1));
    const lines = [], todo = [];
    for (const i of ids) list(T[i].from).forEach((p, k) => { const l = base.lines.find((q) => q.from === p && q.to === i); if (l && !fixed(i) && !fixed(p) && !hits(l.pts, p, i)) lines.push({ ...l, by: k ? undefined : T[i].by }); else todo.push([p, i, k ? undefined : T[i].by]); });
    for (const i of ids) for (const b of list(T[i].back)) { if (!at[b]) throw new Error(`lay: "${i}" goes back into "${b}", which is not there`); todo.push([i, b, undefined, true]); }
    for (const [from, to, by, back] of todo) { const next = back ? to : step(from, to), same = next !== to && (lines.find((l) => l.from === from && l.to === next) || todo.find(([a, b, , c]) => !c && a === from && b === next)); if (same) continue; lines.push({ from, to, by: next === to ? by : undefined, ...(back ? { back } : {}), pts: straight(from, next) || way(solid, from, next, lines.map((l) => l.pts), at) }); }
    const xs = solid.flatMap((q) => [q.x0, q.x1]), ys = solid.flatMap((q) => [q.y0, q.y1]);
    return { at, lines, type, W: Math.max(...xs) - Math.min(...xs), H: Math.max(...ys) - Math.min(...ys) };
  }
  /* the shortest way from one thing to another that goes through nothing, with few corners, and that neither runs along a line already there nor crosses one without need */
  function way(solid, from, to, laid, at) {
    const OFF = 8, ARM = 16, A = solid.find((q) => q.i === from), B = solid.find((q) => q.i === to), D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const doors = (q, o, other) => D.flatMap(([dx, dy], d) => { const flat = dx !== 0, lo = flat ? o.y : o.x, len = flat ? o.h : o.w, mid = lo + len / 2, step = Math.min(24, len / 4), l2 = flat ? other.y : other.x, h2 = l2 + (flat ? other.h : other.w), a = Math.max(lo, l2), b = Math.min(lo + len, h2);
      const spots = [mid, mid - step, mid + step, ...(b - a > 8 ? [(a + b) / 2] : [])]; return spots.map((v, k) => ({ d, x: flat ? (dx > 0 ? q.x1 : q.x0) + dx * OFF : v, y: flat ? v : (dy > 0 ? q.y1 : q.y0) + dy * OFF, off: Math.abs(v - mid) * .8 + (dy < 0 && q.y0 < o.y ? 40 : 0) })); });
    const outs = doors(A, at[from], at[to]), ins = doors(B, at[to], at[from]), arm = (p) => [p.x + D[p.d][0] * ARM, p.y + D[p.d][1] * ARM];
    const uniq = (l) => [...new Set(l.map((v) => Math.round(v * 10) / 10))].sort((a, b) => a - b), ends = [...outs, ...ins].map(arm);
    const xs = uniq([...ends.map((p) => p[0]), ...solid.flatMap((q) => [q.x0 - ARM - OFF, q.x1 + ARM + OFF])]), ys = uniq([...ends.map((p) => p[1]), ...solid.flatMap((q) => [q.y0 - ARM - OFF, q.y1 + ARM + OFF])]);
    const old = laid.flatMap((p) => p.slice(1).map((b, k) => [p[k], b]));
    const cost = (a, b) => { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); if (solid.some((q) => x1 > q.x0 - 3 && x0 < q.x1 + 3 && y1 > q.y0 - 3 && y0 < q.y1 + 3)) return Infinity; let c = x1 - x0 + y1 - y0; const flat = y0 === y1;
      for (const [u, v] of old) { const X0 = Math.min(u[0], v[0]), X1 = Math.max(u[0], v[0]), Y0 = Math.min(u[1], v[1]), Y1 = Math.max(u[1], v[1]), same = flat === (Y0 === Y1); if (same) { const far = flat ? Math.abs(Y0 - y0) : Math.abs(X0 - x0), shared = flat ? Math.min(x1, X1) - Math.max(x0, X0) : Math.min(y1, Y1) - Math.max(y0, Y0); if (far < 10 && shared > 0) c += 200 + shared * 4; } else if (flat ? X0 > x0 && X0 < x1 && y0 > Y0 && y0 < Y1 : Y0 > y0 && Y0 < y1 && x0 > X0 && x0 < X1) c += 160; } return c; };
    /* facing each other with nothing between: straight across */
    let best = null; for (const p of outs) for (const q of ins) { if ((p.d + 2) % 4 !== q.d) continue; const flat = p.d % 2 === 0, run = flat ? (q.x - p.x) * D[p.d][0] : (q.y - p.y) * D[p.d][1]; if (Math.abs(flat ? p.y - q.y : p.x - q.x) > .5 || run < 4) continue; const c = cost([p.x + D[p.d][0], p.y + D[p.d][1]], [q.x + D[q.d][0], q.y + D[q.d][1]]) + p.off + q.off; if (!best || c < best.c) best = { c, pts: [[p.x, p.y], flat ? [q.x, p.y] : [p.x, q.y]] }; }
    if (best && best.c < 1e4) return best.pts;
    const N = xs.length, key = (i, j, d) => (j * N + i) * 4 + d, seat = (l, v) => l.indexOf(Math.round(v * 10) / 10), dist = new Map(), prev = new Map(), heap = [], done = new Set();
    const push = (c, k) => { let n = heap.push([c, k]) - 1; while (n) { const m = (n - 1) >> 1; if (heap[m][0] <= heap[n][0]) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } }, pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; for (let n = 0; ;) { let m = 2 * n + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1][0] < heap[m][0]) m++; if (heap[n][0] <= heap[m][0]) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
    const goal = new Map(); for (const p of outs) { const a = arm(p), c = cost([p.x + D[p.d][0], p.y + D[p.d][1]], a); if (c === Infinity) continue; const k = key(seat(xs, a[0]), seat(ys, a[1]), p.d); if (!(dist.get(k) <= c + p.off)) { dist.set(k, c + p.off); prev.set(k, p); push(c + p.off, k); } }
    for (const q of ins) { const a = arm(q), c = cost(a, [q.x + D[q.d][0], q.y + D[q.d][1]]); if (c === Infinity) continue; const k = key(seat(xs, a[0]), seat(ys, a[1]), (q.d + 2) % 4), v = c + q.off; if (!goal.has(k) || goal.get(k).v > v) goal.set(k, { v, q }); }
    let end = null; while (heap.length) { const [c, k] = pop(); if (done.has(k)) continue; done.add(k); if (end && c >= end.c) break; const g = goal.get(k); if (g && (!end || c + g.v < end.c)) end = { c: c + g.v, k, q: g.q };
      const d = k % 4, i = ((k - d) / 4) % N, j = ((k - d) / 4 - i) / N; for (let e = 0; e < 4; e++) { if ((e + 2) % 4 === d) continue; if (e !== d) { const n = key(i, j, e), v = c + 60; if (!(dist.get(n) <= v)) { dist.set(n, v); prev.set(n, k); push(v, n); } continue; } const I = i + D[d][0], J = j + D[d][1]; if (I < 0 || J < 0 || I >= N || J >= ys.length) continue; const w = cost([xs[i], ys[j]], [xs[I], ys[J]]); if (w === Infinity) continue; const n = key(I, J, d), v = c + w; if (!(dist.get(n) <= v)) { dist.set(n, v); prev.set(n, k); push(v, n); } } }
    if (!end) return [[(A.x0 + A.x1) / 2 < (B.x0 + B.x1) / 2 ? A.x1 + OFF : A.x0 - OFF, at[from].cy], [(A.x0 + A.x1) / 2 < (B.x0 + B.x1) / 2 ? B.x0 - OFF : B.x1 + OFF, at[to].cy]];   // walled in: straight, and the check will say what it goes through
    const pts = [[end.q.x, end.q.y]]; let k = end.k; for (; typeof k === 'number'; k = prev.get(k)) { const d = k % 4, m = (k - d) / 4; pts.push([xs[m % N], ys[(m - m % N) / N]]); } pts.push([k.x, k.y]); pts.reverse(); for (let n = pts.length - 1; n; n--) if (Math.hypot(pts[n][0] - pts[n - 1][0], pts[n][1] - pts[n - 1][1]) < .11) pts.splice(n === pts.length - 1 ? n - 1 : n, 1);
    return pts.filter((p, n) => { const a = pts[n - 1], b = pts[n + 1]; return !a || !b || !((Math.abs(a[0] - p[0]) < .11 && Math.abs(p[0] - b[0]) < .11) || (Math.abs(a[1] - p[1]) < .11 && Math.abs(p[1] - b[1]) < .11)); });
  }

  /* the way back along a line, beside it: on its right hand as it runs there */
  arrange.beside = (pts, d) => {
    const n = pts.slice(1).map((b, i) => { const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * d, (b[0] - a[0]) / l * d]; });
    return pts.map((p, i) => { const u = n[Math.max(0, i - 1)], v = n[Math.min(n.length - 1, i)], turn = Math.abs(u[0] * v[1] - u[1] * v[0]) > d * d * .5; return turn ? [p[0] + u[0] + v[0], p[1] + u[1] + v[1]] : [p[0] + v[0], p[1] + v[1]]; }).reverse();
  };
  return arrange;
})();
if (typeof module !== 'undefined') module.exports = REVELIO_LAY;
