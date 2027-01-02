/* Thirty-six drawings of nothing, by the hand that draws on this board: what an agent sees its style by, without a subject to copy. They are drawn here, with the board's own colours, and go to the agent as one sheet of them whole and one of them close by.
   Each: its name, the part of its plane that is seen, where to look closely (a share of it, and how close), and the drawing.
   They are all given, always: a few of them would become models. style/ holds each as a picture; node style/draw.cjs makes these anew. */
const REVELIO_PLATES = (() => {
  const C = CW.C, { white: W, gray: G, lilac: L, orange: O } = C, BG = '#0c0c0d', COLS = 6, ROWS = 6; let out = [], q = 17;
  const put = (tag, a) => { out.push(`<${tag}${Object.entries(a).map(([k, v]) => (v === undefined ? '' : ` ${k}="${v}"`)).join('')}/>`); }, u = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  const cells = (n, f) => { for (let i = 0; i < n; i++) { const c = f(i); put('rect', { x: c.x, y: c.y, width: c.w, height: c.h, rx: Math.min(2.5, c.w * .16), fill: c.color, 'fill-opacity': c.opacity }); } };
  const PLATES = [
    ['field', [-10, -10, 1025, 629], [.66, .42, 3], () => {
      const n = 56, m = 34, s = 15, gap = 3;
      const rnd = (i,j) => { const v = Math.sin(i*127.1 + j*311.7) * 43758.5453; return v - Math.floor(v); };
      const hill = (i,j,a,b,r) => Math.exp(-((i-a)**2 + ((j-b)*1.25)**2) / (2*r*r));
      const lit = (i,j) => hill(i,j,37,14,5.2) + .62*hill(i,j,15,22,7) + .3*hill(i,j,48,29,5);
      cells(n*m, k => { const i = k%n, j = (k/n)|0, v = lit(i,j), r = rnd(i,j);
        const hot = i===37 && j>=4 && j<=24;
        return { x:i*(s+gap), y:j*(s+gap), w:s, h:s, color: hot ? C.orange : (v*(.55+.7*r) > .07 ? C.lilac : C.gray), opacity: hot ? .35+.65*lit(i,j) : Math.min(1, .07 + .05*r + v*(.32+.75*r)) }; });
    }],
    ['lens', [-10, 30, 1020, 560], [.62, .52, 3], () => {
      const n = 1.52, R = 430, xl = 400, half = 58, H = 214, c1 = xl - half + R, c2 = xl + half - R, cut = (x, y, dx, dy, cx, side) => { const X = x - cx, Y = y - 310, b = X * dx + Y * dy, D = b * b - (X * X + Y * Y - R * R), t = -b + side * Math.sqrt(D); return [x + dx * t, y + dy * t]; };
      const bend = (dx, dy, nx, ny, r) => { const c = -(nx * dx + ny * dy), s = 1 - r * r * (1 - c * c); if (s < 0) return null; const q = r * c - Math.sqrt(s); return [r * dx + q * nx, r * dy + q * ny]; };
      const edge = Math.sqrt(R * R - H * H), x1 = c1 - edge, x2 = c2 + edge;
      put('path', { d: 'M' + x1 + ',' + (310 - H) + 'A' + R + ',' + R + ' 0 0 0 ' + x1 + ',' + (310 + H) + 'L' + x2 + ',' + (310 + H) + 'A' + R + ',' + R + ' 0 0 0 ' + x2 + ',' + (310 - H) + 'Z', fill: L, 'fill-opacity': .07, stroke: L, 'stroke-opacity': .55, 'stroke-width': 1.1 });
      for (let k = 1; k < 7; k++) { const z = k / 7, w = (x1 - (xl - half)) , yy = H * z; put('path', { d: 'M' + (xl - half * .82 * (1 - z * .2)) + ',' + (310 - yy) + 'Q' + (xl - half * .95) + ',310 ' + (xl - half * .82 * (1 - z * .2)) + ',' + (310 + yy), fill: 'none', stroke: L, 'stroke-opacity': .05 + .02 * k, 'stroke-width': .8 }); }
      for (let k = -30; k <= 30; k++) { const y = 310 + k * 6.6, p = cut(0, y, 1, 0, c1, -1), m = bend(1, 0, (p[0] - c1) / R, (p[1] - 310) / R, 1 / n), q = cut(...p, ...m, c2, 1), o = bend(...m, -(q[0] - c2) / R, -(q[1] - 310) / R, n); if (!o) continue; const T = (1000 - q[0]) / o[0], hot = k === 17, d = 'M0,' + y + 'L' + p + 'L' + q + 'L1000,' + (q[1] + o[1] * T);
        if (hot) put('path', { d, fill: 'none', stroke: O, 'stroke-width': 7, 'stroke-opacity': .1 }); put('path', { d, fill: 'none', stroke: hot ? O : k % 3 ? G : L, 'stroke-width': hot ? 2 : .9, 'stroke-opacity': hot ? 1 : k % 3 ? .2 : .42 }); }
      put('path', { d: 'M0,310H1000', stroke: G, 'stroke-opacity': .4, 'stroke-dasharray': '2 7' });
    }],
    ['terrain', [-75, -240, 1149, 802], [.52, .78, 3.2], () => {
      const f = (x,y) => .2*(x*x*.6 + y*y*.9) - .95*Math.exp(-((x-.35)**2+(y+.1)**2)/.62) + .5*Math.exp(-((x+.95)**2+(y+.75)**2)/.28) + .28*Math.exp(-((x-1.35)**2+(y-1.0)**2)/.22);
      const a = .72, at = (x,y,z) => { const X = x*Math.cos(a)-y*Math.sin(a), Y = x*Math.sin(a)+y*Math.cos(a); return [500+X*205, 300+Y*142-z*122]; };
      const n = 46, R = 1.95, v = i => -R + 2*R*i/n;
      for (let i=0;i<n;i++) for (let j=0;j<n;j++) { const p = [[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([g,h]) => at(v(g),v(h),f(v(g),v(h)))), z = f(v(i+.5),v(j+.5)), low = Math.max(0, Math.min(1, (.42-z)/1.05));
        put('polygon', { points:p.map(w=>w.map(k=>k.toFixed(1)).join(',')).join(' '), fill:BG, stroke:low>.12?L:G, 'stroke-width':.8, 'stroke-opacity':.16+.62*low }); }
      let x = -1.55, y = 1.35, dx = 0, dy = 0; const way = [];
      for (let k=0;k<330;k++) { const e = .001, gx = (f(x+e,y)-f(x-e,y))/(2*e), gy = (f(x,y+e)-f(x,y-e))/(2*e); dx = dx*.952 - gx*.0026; dy = dy*.952 - gy*.0026; x += dx; y += dy; way.push(at(x,y,f(x,y)+.03)); }
      const d = 'M'+way.map(w=>w.map(k=>k.toFixed(1)).join(',')).join('L'), [ex,ey] = way.at(-1);
      put('path', { d, fill:'none', stroke:O, 'stroke-width':8, 'stroke-opacity':.1 }); put('path', { d, fill:'none', stroke:O, 'stroke-width':2 });
      for (const [r,o] of [[44,.16],[30,.3],[17,.5]]) put('ellipse', { cx:ex, cy:ey, rx:r, ry:r*.5, fill:'none', stroke:O, 'stroke-opacity':o, 'stroke-width':1.2 });
      put('circle', { cx:ex, cy:ey-8, r:9, fill:O });
    }],
    ['apart', [-20, -4, 1040, 628], [.47, .5, 3.1], () => {
      const at = (x, a, b) => [(96 + x * .84 + a * .5).toFixed(1), (520 - x * .385 + a * .27 - b).toFixed(1)], line = (p, c, o, w = 1, more = {}) => put('path', { d: 'M' + p.map((v) => v.join(',')).join('L'), fill: 'none', stroke: c, 'stroke-opacity': o, 'stroke-width': w, 'stroke-linejoin': 'round', ...more });
      const ring = (x, r, a = 0, b = 360, n = 72) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return at(x, r * Math.cos(t), r * Math.sin(t)); }), flat = (p, c, f, o, w) => line([...p, p[0]], c, o, w, { fill: c, 'fill-opacity': f });
      const hole = (x, R, r, c, f, o, w = 1) => put('path', { d: [ring(x, R), ring(x, r)].map((p) => 'M' + p.map((v) => v.join(',')).join('L') + 'Z').join(''), fill: c, 'fill-opacity': f, 'fill-rule': 'evenodd', stroke: c, 'stroke-opacity': o, 'stroke-width': w });
      /* where a round body ends for the eye */
      const A = -63.5, B = 116.5, tube = (x, y, r, c, f, o) => { flat([...ring(x, r, A, B, 36), ...ring(y, r, A, B, 36).reverse()], c, f, 0); flat(ring(y, r), c, f * .8, o * .5); for (const t of [A, B]) line([ring(x, r, t, t, 1)[0], ring(y, r, t, t, 1)[0]], c, o); for (let t = A + 9; t < B; t += 9) line([ring(x, r, t, t, 1)[0], ring(y, r, t, t, 1)[0]], c, o * .16, .8); };
      const teeth = (x, n, r, h) => { const p = []; for (let i = 0; i < n; i++) for (const [u, v] of [[-.3, 0], [-.17, h], [.17, h], [.3, 0]]) { const t = (i + u) / n * 6.28318; p.push(at(x, (r + v) * Math.cos(t), (r + v) * Math.sin(t))); } return p; };
      line([at(-70, 0, 0), at(1035, 0, 0)], W, .2, .9, { 'stroke-dasharray': '9 5 1.5 5' });
      /* the last first: what is nearer lies over it */
      tube(918, 950, 92, G, .05, .5); hole(918, 92, 30, G, .1, .7); for (let k = 0; k < 6; k++) { const t = k / 6 * 6.28318 + .3, c = (r) => Array.from({ length: 25 }, (_, i) => at(918, 64 * Math.cos(t) + r * Math.cos(i * .2618), 64 * Math.sin(t) + r * Math.sin(i * .2618))); flat(c(8), G, .12, .6, .9); line(c(4.6), G, .4, .8); } for (const r of [88, 36]) line(ring(918, r), G, .35, .8);
      const coil = []; for (let i = 0; i <= 420; i++) { const t = i / 420 * 7 * 6.28318; coil.push(at(764 + i / 420 * 92, 33 * Math.cos(t), 33 * Math.sin(t))); } line(coil, O, .16, 6); line(coil, O, .9, 1.5);
      tube(690, 722, 40, L, .1, .6); hole(690, 40, 18, L, .2, .9, 1.2);
      tube(408, 640, 96, G, .035, .5); tube(408, 640, 74, G, .02, .22); for (const x of [452, 500, 548, 596]) line(ring(x, 96, A, B, 36), G, .3, .8);
      for (let k = 0; k < 9; k++) { const t = k / 9 * 6.28318 + .2, c = (x, r) => Array.from({ length: 25 }, (_, i) => at(x, 58 * Math.cos(t) + r * Math.cos(i * .2618), 58 * Math.sin(t) + r * Math.sin(i * .2618))); flat(c(470, 14), k === 1 ? O : L, k === 1 ? .55 : .13, k === 1 ? 1 : .5, 1); }
      line(ring(470, 43), L, .5); tube(390, 408, 112, G, .07, .6); hole(390, 112, 74, G, .1, .75, 1.1); for (const r of [108, 79]) line(ring(390, r), G, .4, .8); for (let t = 0; t < 360; t += 6) line([ring(390, 83, t, t, 1)[0], ring(390, 104, t, t, 1)[0]], G, .22, .7);
      { const f = teeth(252, 34, 74, 11), b = teeth(282, 34, 74, 11); flat(b, L, .06, .35, .8); for (let i = 0; i < f.length; i++) { const t = (i >> 2) / 34 * 360; if (t < B + 8 || t > A + 352) flat([f[i], b[i], b[(i + 1) % b.length], f[(i + 1) % f.length]], L, .09, .28, .7); } flat(f, L, .16, .95, 1.2); for (const r of [66, 60]) line(ring(252, r), L, .45, .8);
        for (let k = 0; k < 5; k++) { const t = k / 5 * 360 + 20; flat([...ring(252, 53, t, t + 50, 12), ...ring(252, 31, t, t + 50, 12).reverse()], BG, 1, 0); line([...ring(252, 53, t, t + 50, 12), ...ring(252, 31, t, t + 50, 12).reverse(), ring(252, 53, t, t, 1)[0]], L, .7); } hole(252, 24, 13, L, .2, .9, 1.1); }
      tube(40, 206, 13, L, .16, .8); tube(28, 44, 22, L, .14, .7); hole(28, 22, .1, L, .2, .95, 1.2); flat(ring(28, 7), L, .3, .9); for (let x = 70; x < 196; x += 6) line(ring(x, 13, A, B, 18), L, .3, .7);
      /* a dot on each, and a hairline out into the free room */
      for (const [x, a, b, dx, dy] of [[126, 4, 2, 44, 92], [252, 62, -28, 30, 108], [390, 88, -44, 26, 96], [560, 50, -70, 40, 104], [470, 44, 44, -74, -150], [706, -6, 20, -46, -128], [812, 4, 33, -34, -112], [934, 58, -62, 20, 96]]) { const [u, v] = at(x, a, b).map(Number); line([[u, v], [u + dx, v + dy]], W, .42, .9); line([[u + dx - 15, v + dy + Math.sign(dy) * 7], [u + dx + 15, v + dy + Math.sign(dy) * 7]], W, .3, 2.6, { 'stroke-linecap': 'round' }); put('circle', { cx: u, cy: v, r: 2.6, fill: W }); }
    }],
    ['plan', [-10, -10, 1000, 640], [.2, .3, 3], () => {
      const G = C.gray, L = C.lilac, B = C.blue, O = C.orange;
      const rnd = (a,b,c) => { const w = Math.sin(a*83.1 + b*29.7 + c*61.3)*15731.7; return w - Math.floor(w); };
      const box = (x,y,w,h,fill,o,more) => put('rect', { x, y, width:w, height:h, fill, 'fill-opacity':o, ...more });
      const frame = (x,y,w,h,o,c) => box(x,y,w,h,c||G,.03,{ rx:4, stroke:c||G, 'stroke-opacity':o, 'stroke-width':1 });
      frame(130,0,720,620,.4);
      const module = (x,y,w,h,on) => { box(x,y,w,h,L,on?.1:.035,{ rx:2, stroke:L, 'stroke-opacity':on?.5:.14, 'stroke-width':.8 });
        const q = (w-13)/2, r = (h-8)/2; for (let a=0;a<2;a++) for (let b=0;b<2;b++) box(x+3+a*(q+2), y+3+b*(r+2), q, r, L, on ? .62+.38*rnd(x,a,b+y) : .13+.1*rnd(x,a,b+y));
        box(x+w-6, y+3, 3, h-6, on?O:G, on?.8:.2); };
      const mods = (x,y,w,h,n,m,on) => { const W = (w-(n-1)*6)/n, H = (h-(m-1)*6)/m; for (let i=0;i<n;i++) for (let j=0;j<m;j++) if (rnd(i+x,j+y,3) > .06) module(x+i*(W+6), y+j*(H+6), W, H, on); };
      frame(150,20,330,250,.75,L); mods(160,30,310,230,6,7,true);
      frame(500,20,150,250,.24); for (let i=0;i<11;i++) for (let j=0;j<19;j++) box(510+i*12, 30+j*12.2, 9.5, 9.5, G, .1+.22*rnd(i,j,5), { rx:1.5 });
      frame(670,20,160,250,.24); mods(680,30,140,230,3,5,false);
      box(150,290,456,44,G,.3,{ rx:3, stroke:G, 'stroke-opacity':.6, 'stroke-width':1 }); box(612,290,218,44,G,.09,{ rx:3, stroke:G, 'stroke-opacity':.24, 'stroke-width':1 });
      frame(150,354,190,246,.24); for (let j=0;j<12;j++) { box(160,364+j*19,170,14.5,G,.09,{ rx:1.5 }); box(160,364+j*19,170*(.25+.7*rnd(j,2,8)),14.5,G,.16,{ rx:1.5 }); }
      frame(360,354,470,246,.24); mods(370,364,450,226,8,6,false);
      for (const x of [0,884]) for (let k=0;k<3;k++) { const on = !x && k===1, y = 18+k*206; frame(x,y,96,172,on?.8:.26,on?B:G); for (let i=0;i<4;i++) for (let j=0;j<7;j++) box(x+9+i*20, y+9+j*22.3, 17, 19, on ? B : G, on ? .5+.38*rnd(i,j,k) : .1+.12*rnd(i,j,k+x), { rx:2 }); }
      box(97,268,32,88,O,.13); const way = 'M97,312L138,312Q142,312 142,308L142,284Q142,280 146,280L312,280Q316,280 316,276L316,271';
      put('path', { d:way, fill:'none', stroke:O, 'stroke-width':7, 'stroke-opacity':.12 }); put('path', { d:way, fill:'none', stroke:O, 'stroke-width':1.8 });
    }],
    ['smoke', [-30, 37, 1025, 529], [.33, .4, 3], () => {
      const V = [[250, 215, 1], [395, 395, -1], [540, 215, 1], [690, 395, -1], [850, 235, .8]], f = (v) => v.toFixed(1), H = .048; let a = 0, b = 0; const vel = (x, y) => { a = b = 0; for (let k = 0; k < 5; k++) { const v = V[k], dx = x - v[0], dy = y - v[1], r = v[2] * 5200 / (dx * dx + dy * dy + 900); a -= dy * r; b += dx * r; } };
      for (let l = 0; l < 46; l++) { const y0 = 120 + l * 8.1, hot = l === 25, P = []; for (let i = 0; i <= 420; i++) { let x = 30 + i * 2.25, y = y0; for (let s = 0; s < 75; s++) { vel(x, y); vel(x + a * H / 2, y + b * H / 2); x += a * H; y += b * H; } P.push([x, y]); }
        let d = '', pen = false; for (let i = 0; i < P.length; i++) { const jump = i && Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) > 34; d += (pen && !jump ? 'L' : 'M') + f(P[i][0]) + ',' + f(P[i][1]); pen = true; } if (hot) put('path', { d, fill: 'none', stroke: O, 'stroke-width': 6, 'stroke-opacity': .1 }); put('path', { d, fill: 'none', stroke: hot ? O : l % 4 === 1 ? L : l % 2 ? L : G, 'stroke-width': hot ? 1.8 : .9, 'stroke-opacity': hot ? 1 : l % 4 === 1 ? .7 : .3 }); }
    }],
    ['membrane', [-12, -35, 1024, 637], [.53, .53, 3], () => {
      const mid = (x) => 300 + 34 * Math.sin(x / 190 + .4), f = (v) => v.toFixed(1), gap = [430, 570];
      for (let i = 0; i < 230; i++) { const x = u() * 1000, up = u() < .7, y = up ? mid(x) - 120 - u() * 170 : mid(x) + 120 + u() * 160; put('circle', { cx: x, cy: y, r: 2.6, fill: up ? O : G, 'fill-opacity': up ? .16 + .4 * u() : .3 }); }
      for (const s of [-1, 1]) for (let i = 0; i < 62; i++) { const x = 6 + i * 16.2; if (x > gap[0] - 6 && x < gap[1] + 6) continue; const sl = 34 / 190 * Math.cos(x / 190 + .4), y = mid(x) + s * 78, near = Math.exp(-((x - 500) ** 2) / 30000); for (const q of [-3.4, 3.4]) { let d = 'M' + f(x + q) + ',' + f(y - s * 9); for (let k = 1; k <= 6; k++) d += 'L' + f(x + q + (k % 2 ? 2.4 : -2.4) + u() * 1.6 - s * sl * k * 2) + ',' + f(y - s * (9 + k * 10.6)); put('path', { d, fill: 'none', stroke: L, 'stroke-opacity': .2 + .4 * near, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }); } put('circle', { cx: x, cy: y, r: 7.4, fill: L, 'fill-opacity': .22 + .55 * near, stroke: L, 'stroke-opacity': .5 + .4 * near }); put('circle', { cx: x - 2.2, cy: y - 2.4, r: 2, fill: W, 'fill-opacity': .12 + .4 * near }); }
      for (const m of [-1, 1]) { const c = mid(500), X = (a) => 500 + m * a, d = 'M' + X(66) + ',' + (c - 112) + 'C' + X(74) + ',' + (c - 60) + ' ' + X(66) + ',' + (c + 60) + ' ' + X(62) + ',' + (c + 112) + 'C' + X(40) + ',' + (c + 126) + ' ' + X(30) + ',' + (c + 96) + ' ' + X(27) + ',' + (c + 60) + 'C' + X(24) + ',' + (c + 20) + ' ' + X(10) + ',' + (c + 8) + ' ' + X(11) + ',' + (c - 14) + 'C' + X(13) + ',' + (c - 50) + ' ' + X(30) + ',' + (c - 80) + ' ' + X(36) + ',' + (c - 108) + 'C' + X(44) + ',' + (c - 128) + ' ' + X(60) + ',' + (c - 128) + ' ' + X(66) + ',' + (c - 112) + 'Z'; put('path', { d, fill: G, 'fill-opacity': .22, stroke: W, 'stroke-opacity': .75, 'stroke-width': 1.3 }); for (let k = 0; k < 9; k++) { const y = c - 92 + k * 23; put('path', { d: 'M' + X(62) + ',' + y + 'Q' + X(48) + ',' + (y + 9) + ' ' + X(30 + Math.abs(k - 3.5) * 2) + ',' + (y + 3), fill: 'none', stroke: W, 'stroke-opacity': .2, 'stroke-width': 1 }); } }
      for (let k = 0; k < 11; k++) { const y = 130 + k * 34, x = 500 + (Math.abs(y - 290) > 60 ? 7 * Math.sin(k * 2.2) : 0); put('circle', { cx: x, cy: y, r: 9, fill: O, 'fill-opacity': .12 }); put('circle', { cx: x, cy: y, r: 4.6, fill: O, 'fill-opacity': .55 + .045 * k }); }
    }],
    ['contour', [-10, -10, 1010, 601], [.3, .42, 2.8], () => {
      const nx = 150, ny = 88, s = 6.6, hills = [[44,34,17,12,1],[62,56,13,16,.72],[103,38,20,15,.95],[120,64,12,10,.6],[24,68,14,10,.5],[84,14,14,8,.45]];
      const h = (x,y) => { let v = 0; for (const [a,b,p,r,k] of hills) v += k*Math.exp(-((x-a)**2/(2*p*p)+(y-b)**2/(2*r*r))); return v + .035*Math.sin(x*.31+y*.17) + .03*Math.sin(y*.43-x*.12); };
      const F = Array.from({ length:ny+1 }, (_,j) => Array.from({ length:nx+1 }, (_,i) => h(i,j)));
      for (let l=0;l<17;l++) { const c = .1+l*.062, hot = l===9; let d = ''; for (let j=0;j<ny;j++) for (let i=0;i<nx;i++) { const v = [F[j][i],F[j][i+1],F[j+1][i+1],F[j+1][i]], P = [[i,j],[i+1,j],[i+1,j+1],[i,j+1]], e = []; for (let k=0;k<4;k++) { const a = v[k], b = v[(k+1)%4]; if ((a<c) !== (b<c)) { const t = (c-a)/(b-a); e.push([P[k][0]+(P[(k+1)%4][0]-P[k][0])*t, P[k][1]+(P[(k+1)%4][1]-P[k][1])*t]); } } for (let k=0;k+1<e.length;k+=2) d += `M${(e[k][0]*s).toFixed(1)},${(e[k][1]*s).toFixed(1)}L${(e[k+1][0]*s).toFixed(1)},${(e[k+1][1]*s).toFixed(1)}`; }
        put('path', { d, fill:'none', stroke:hot?O:l>3?L:G, 'stroke-linecap':'round', 'stroke-width':hot?2.1:1.1, 'stroke-opacity':hot?1:l>3?.2+.05*(l-3):.32 }); }
    }],
    ['cube', [298, 104, 405, 428], [.5, .5, 2.4], () => {
      const N = 11, s = 17.5, iso = (x, y, z) => [500 + (x - y) * s, 330 + (x + y) * s * .5 - z * s * 1.12], gone = (x, y, z) => x > 4 && y > 4 && z > 4, core = (x, y, z) => Math.hypot(x - 5, y - 5, z - 5) < 2.4, face = (q, c, o) => put('polygon', { points: q.map((k) => iso(...k).map((v) => v.toFixed(1)).join()).join(' '), fill: c, 'fill-opacity': o, stroke: BG, 'stroke-width': 1 });
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) { if (gone(x, y, z)) continue; const top = z === N - 1 || gone(x, y, z + 1), left = y === N - 1 || gone(x, y + 1, z), right = x === N - 1 || gone(x + 1, y, z); if (!top && !left && !right) continue; const h = core(x, y, z), inn = (top && z < N - 1) || (left && y < N - 1) || (right && x < N - 1), d = Math.hypot(x - 5, y - 5, z - 5), v = inn ? Math.exp(-((d - 1) ** 2) / 14) : .16 + .1 * u(), c = h ? O : inn ? L : G, e = .04, a = x + e, b = x + 1 - e, g = y + e, i = y + 1 - e, j = z + e, k = z + 1 - e, t = h ? 1 : v + .08 * u();
        if (left) { face([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], BG, 1); face([[a, y + 1, j], [b, y + 1, j], [b, y + 1, k], [a, y + 1, k]], c, .52 * t); } if (right) { face([[x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x + 1, y, z + 1]], BG, 1); face([[x + 1, g, j], [x + 1, i, j], [x + 1, i, k], [x + 1, g, k]], c, .3 * t); } if (top) { face([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], BG, 1); face([[a, g, z + 1], [b, g, z + 1], [b, i, z + 1], [a, i, z + 1]], c, .85 * t); } }
    }],
    ['flow', [5, -96, 990, 702], [.26, .5, 2.8], () => {
      const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]], div=(a,b)=>{const m=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/m,(a[1]*b[0]-a[0]*b[1])/m];}, sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
      const c0 = [-.11,.13], Rr = Math.hypot(1-c0[0],c0[1]), al = .14, be = Math.asin(c0[1]/Rr), Ga = 2*Rr*Math.sin(al+be);
      const vel = z => { const s = sub(z,c0), p = div([1,0],s), w = sub([Math.cos(al),-Math.sin(al)], mul([Rr*Rr*Math.cos(al),Rr*Rr*Math.sin(al)], mul(p,p))), t = [w[0]-Ga*p[1], w[1]+Ga*p[0]], D = sub([1,0], div([1,0], mul(z,z))), V = div(t,D); return { V:[V[0],-V[1]], D }; };
      const step = (z,h) => { const g = p => { const { V, D } = vel(p), s = Math.max(.05, Math.hypot(...V)), k = div([V[0]/s,V[1]/s], D); return k; }, a = g(z), b = g([z[0]+a[0]*h/2, z[1]+a[1]*h/2]); return [z[0]+b[0]*h, z[1]+b[1]*h]; };
      const map = z => { const p = div([1,0],z); return [500+(z[0]+p[0])*150, 300-(z[1]+p[1])*150]; };
      const lines = 47; for (let i=0;i<lines;i++) { let z = [-3.6, -2.25+4.1*i/(lines-1)], run = [], s0 = null; const hot = i===22, flush = () => { if (run.length > 1) put('path', { d:'M'+run.map(p=>p.map(k=>k.toFixed(1)).join(',')).join('L'), fill:'none', stroke:hot?O:s0>.2?L:G, 'stroke-width':hot?2:1.1, 'stroke-opacity':hot?1:Math.min(.95,.2+.75*s0) }); };
        for (let k=0;k<420;k++) { const p = map(z); if (p[0] > 985) break; const sp = Math.max(0, Math.min(1, Math.round((Math.hypot(...vel(z).V)-1.02)*9)/7)); if (s0 === null) s0 = sp; if (p[0] > 15) { run.push(p); if (sp !== s0 && !hot) { flush(); run = [p]; s0 = sp; } } z = step(z,.022); if (Math.hypot(...sub(z,c0)) < Rr) break; } flush(); }
      let wing = ''; for (let k=0;k<=240;k++) { const t = k/240*6.28318, p = map([c0[0]+Rr*Math.cos(t), c0[1]+Rr*Math.sin(t)]); wing += (k?'L':'M')+p.map(v=>v.toFixed(1)).join(','); }
      put('path', { d:wing+'Z', fill:BG, stroke:W, 'stroke-opacity':.75, 'stroke-width':1.4 });
    }],
    ['city', [10, 27, 980, 525], [.56, .36, 3.2], () => {
      const iso = (x, y, z) => [500 + (x - y) * 21, 60 + (x + y) * 10.5 - z], poly = (p, c, o, s) => put('polygon', { points: p.map((q) => q.map((v) => v.toFixed(1)).join()).join(' '), fill: c, 'fill-opacity': o, stroke: s || c, 'stroke-opacity': Math.min(1, o * 1.5 + .06), 'stroke-width': .7 });
      const N = 23; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i % 6 === 5 || j % 6 === 5) continue; const d = Math.hypot(i - 9, j - 8), h = 6 + 150 * Math.exp(-d * d / 34) * (.35 + .9 * u() ** 1.4) + 14 * u(), hot = i === 14 && j === 9, H = hot ? 128 : h, c = hot ? O : h > 62 ? L : G, k = hot ? 1 : Math.min(1, .25 + h / 130), a = .07, b = .93, p = [[i + a, j + a], [i + b, j + a], [i + b, j + b], [i + a, j + b]], top = p.map(([x, y]) => iso(x, y, H)), low = p.map(([x, y]) => iso(x, y, 0));
        poly([top[1], top[2], low[2], low[1]], BG, 1); poly([top[2], top[3], low[3], low[2]], BG, 1); poly(top, BG, 1); poly([top[1], top[2], low[2], low[1]], c, .16 * k); poly([top[2], top[3], low[3], low[2]], c, .3 * k); poly(top, c, .62 * k);
        if (H > 46) for (let z = 12; z < H - 6; z += 9) { const m = iso(i + b, j + a, z), n = iso(i + b, j + b, z), e = iso(i + a, j + b, z); put('path', { d: 'M' + m + 'L' + n + 'L' + e, fill: 'none', stroke: hot ? BG : c, 'stroke-opacity': hot ? .55 : .22, 'stroke-width': .7 }); } }
    }],
    ['helix', [10, -11, 939, 421], [.5, .42, 2.8], () => {
      const N = 58, W0 = 900, amp = 150, turn = i => i/N*Math.PI*4.1, at = (i,s) => { const t = turn(i)+(s?Math.PI*.86:0); return [30+i/N*W0, 200-Math.cos(t)*amp - (i/N-.5)*90, Math.sin(t)]; }, items = [];
      const hot = i => i>=28 && i<=32;
      for (let i=0;i<=N;i++) { const a = at(i,0), b = at(i,1), m = [(a[0]+b[0])/2,(a[1]+b[1])/2]; const z = (a[2]+b[2])/2; for (const [p,s] of [[a,0],[b,1]]) { items.push([p[2]-.02, 'path', { d:`M${p[0]},${p[1]}L${m[0]},${m[1]}`, stroke:hot(i)?O:G, 'stroke-width':hot(i)?2.4:1.4, 'stroke-opacity':hot(i)?.55+.45*(p[2]+1)/2:.16+.3*(p[2]+1)/2 }]); items.push([p[2], 'circle', { cx:p[0], cy:p[1], r:6.4+4.2*p[2], fill:hot(i)?O:s?W:L, 'fill-opacity':(s&&!hot(i)?.62:1)*(.26+.74*((p[2]+1)/2)**1.3) }]); }
        if (i<N) for (const s of [0,1]) { const p = at(i,s), r = at(i+1,s); items.push([p[2]-.01, 'path', { d:`M${p[0]},${p[1]}L${r[0]},${r[1]}`, stroke:s?W:L, 'stroke-width':1.6+1.2*p[2], 'stroke-opacity':(s?.5:.85)*(.18+.72*(p[2]+1)/2) }]); } }
      for (const [,t,a] of items.sort((a,b) => a[0]-b[0])) { if (t==='circle') put('circle', { cx:a.cx, cy:a.cy, r:a.r+1.4, fill:BG }); put(t, a); }
    }],
    ['ridge', [-10, -56, 940, 660], [.62, .5, 2.8], () => {
      const rows = 42, W = 920, dy = 13.5;
      const wave = (x,k) => { const t = k/rows, c = .5 + .16*Math.sin(t*5.2), e = Math.exp(-((x-c)**2)/(2*(.075+.05*t)**2)), f = .55*Math.exp(-((x-c-.2+.1*t)**2)/.004); return 128*(e*(.35+.65*Math.sin(t*3.1416)) + f*Math.sin(t*3.1416)**2) * (1 + .1*Math.sin(x*60+k)) + 4*Math.sin(x*24+k*1.7)*e; };
      let lit = '';
      for (let k=0;k<rows;k++) { const y = k*dy; let d = ''; for (let i=0;i<=230;i++) { const x = i/230; d += (i?'L':'M') + (x*W).toFixed(1) + ',' + (y - wave(x,k)).toFixed(1); }
        const on = k===24; put('path', { d:d+`L${W},${y+40}L0,${y+40}Z`, fill:BG });
        if (on) lit = d; else put('path', { d, fill:'none', stroke:C.white, 'stroke-width':1, 'stroke-opacity':.12+.34*(k/rows) }); }
      put('path', { d:lit, fill:'none', stroke:C.lilac, 'stroke-width':8, 'stroke-opacity':.1 });
      put('path', { d:lit, fill:'none', stroke:C.lilac, 'stroke-width':2.2 });
    }],
    ['glass', [258, 19, 484, 582], [.5, .58, 2.8], () => {
      const w = (y) => { const t = Math.abs(y - 310) / 270; return 9 + 196 * Math.pow(Math.max(0, Math.sin(Math.min(1, t) * 1.62)), 1.25) * (t > .9 ? 1 - (t - .9) * .3 : 1); };
      const side = (m, a, b) => { let d = ''; for (let y = a; y <= b; y += 3) d += (y === a ? 'M' : 'L') + (500 + m * w(y)).toFixed(1) + ',' + y; return d; };
      for (const m of [-1, 1]) { put('path', { d: side(m, 45, 575), fill: 'none', stroke: W, 'stroke-opacity': .6, 'stroke-width': 1.3 }); put('path', { d: side(m * .93, 60, 560), fill: 'none', stroke: L, 'stroke-opacity': .22, 'stroke-width': 1 }); }
      for (const y of [36, 584]) put('rect', { x: 268, y: y - 7, width: 464, height: 14, rx: 7, fill: G, 'fill-opacity': .16, stroke: G, 'stroke-opacity': .6 });
      for (let i = 0; i < 2600; i++) { const y = 150 + 158 * Math.sqrt(u()), x = (u() * 2 - 1) * (w(y) - 5), top = 150 + 46 * Math.exp(-(x * x) / 2600); if (y < top) continue; const n = Math.exp(-(x * x) / 1500) * ((y - 150) / 160); put('circle', { cx: 500 + x, cy: y, r: 1.25, fill: L, 'fill-opacity': .22 + .3 * u() + .4 * n }); }
      for (let i = 0; i < 2400; i++) { const y = 572 - 190 * u() ** 1.5, x = (u() * 2 - 1) * (w(y) - 6), top = 420 + Math.abs(x) * .62 ; if (y < top) continue; put('circle', { cx: 500 + x, cy: y, r: 1.25, fill: L, 'fill-opacity': .12 + .45 * u() * Math.exp(-(y - top) / 70) + .1 }); }
      for (let i = 0; i < 170; i++) { const y = 300 + 122 * u(); put('circle', { cx: 500 + (u() - .5) * (4 + (y - 300) * .05), cy: y, r: 1.4, fill: O, 'fill-opacity': .95 }); } for (let i = 0; i < 90; i++) { const a = u() * 3.14159, r = 26 * u() ** .6; put('circle', { cx: 500 + r * 1.5 * Math.cos(a), cy: 424 - r * .7 * Math.sin(a) + Math.abs(r * 1.5 * Math.cos(a)) * .5, r: 1.3, fill: O, 'fill-opacity': .35 + .6 * u() }); }
    }],
    ['layers', [204, -391, 592, 676], [.72, .42, 2.8], () => {
      const N = 13, u = 22, v = 11, up = 74, floors = 6;
      const iso = (i,j,f) => [500 + (i-j)*u, (i+j)*v - f*up];
      const rnd = (i,j,f) => { const w = Math.sin(i*91.7 + j*47.3 + f*17.9)*24634.63; return w - Math.floor(w); };
      const sheet = f => put('polygon', { points:[[-.5,-.5],[N-.5,-.5],[N-.5,N-.5],[-.5,N-.5]].map(([a,b]) => iso(a,b,f).join(',')).join(' '), fill:BG, 'fill-opacity':.8 });
      for (let f=0; f<floors; f++) for (let i=0;i<N;i++) for (let j=0;j<N;j++) { if (!i && !j) sheet(f); const p = .43, c = [[i-p,j-p],[i+p,j-p],[i+p,j+p],[i-p,j+p]].map(([a,b]) => iso(a,b,f).map(q=>q.toFixed(1)).join(',')).join(' '), hit = i>=11 && j>=5 && j<=6, top = f===floors-1;
        put('polygon', { points:c, fill: hit ? C.orange : top ? C.lilac : C.gray, 'fill-opacity': hit ? .42 + .58*(f/(floors-1)) : top ? .16 + .5*rnd(i,j,f)**2 : .06 + .045*f*(.5+rnd(i,j,f)) }); }
    }],
    ['bundle', [206, 16, 588, 588], [.72, .42, 2.8], () => {
      const groups = [14, 9, 17, 11, 20, 8, 13], N = groups.reduce((a, b) => a + b), at = []; let a = -1.4; const cx = 500, cy = 310, R = 262, p = (r, t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)], f = (q) => q.map((v) => v.toFixed(1)).join();
      groups.forEach((n, g) => { const w = n / N * (6.28318 - 7 * .1); for (let i = 0; i < n; i++) at.push([a + (i + .5) / n * w, g]); const s = p(R + 22, a), e = p(R + 22, a + w); put('path', { d: 'M' + f(s) + 'A' + (R + 22) + ',' + (R + 22) + ' 0 ' + (w > 3.14 ? 1 : 0) + ' 1 ' + f(e), fill: 'none', stroke: g === 4 ? L : G, 'stroke-width': 5, 'stroke-opacity': g === 4 ? .9 : .3 }); a += w + .1; });
      const edges = []; for (let k = 0; k < 330; k++) { const i = Math.floor(u() * N), j = Math.floor(u() * N); if (i !== j) edges.push([i, j]); } const c = groups.map((_, g) => { const l = at.filter((q) => q[1] === g); return l[l.length >> 1][0]; });
      const draw = ([i, j], col, o, w) => { const A = at[i], B = at[j], s = p(R, A[0]), e = p(R, B[0]), m = p(R * .5, c[A[1]]), n = p(R * .5, c[B[1]]); put('path', { d: 'M' + f(s) + 'C' + f(m) + ' ' + f(n) + ' ' + f(e), fill: 'none', stroke: col, 'stroke-opacity': o, 'stroke-width': w }); };
      for (const e of edges) if (at[e[0]][1] !== 4) draw(e, G, .16, .8); for (const e of edges) if (at[e[0]][1] === 4) draw(e, L, .42, 1); const hot = edges.filter((e) => e[0] === edges.find((q) => at[q[0]][1] === 1)[0]).slice(0, 5); const h = hot[0][0]; for (const j of [3, 33, 52, 60, 78, 88]) { draw([h, j], O, .12, 6); draw([h, j], O, 1, 1.7); }
      at.forEach(([t, g], i) => { const q = p(R + 7, t), big = i === h; put('circle', { cx: q[0], cy: q[1], r: big ? 6 : 3.2, fill: big ? O : g === 4 ? L : G, 'fill-opacity': big || g === 4 ? 1 : .55 }); });
    }],
    ['tissue', [-9, -7, 978, 605], [.58, .5, 2.8], () => {
      const pts = [], Wd = 960, Hh = 590; for (let j=0;j<9;j++) for (let i=0;i<14;i++) pts.push([(i+.5+(j%2)*.5-.25+(u()-.5)*.62)*Wd/14, (j+.5+(u()-.5)*.62)*Hh/9]);
      const cell = k => { const [x,y] = pts[k]; let p = [[0,0],[Wd,0],[Wd,Hh],[0,Hh]]; pts.forEach(([a,b],q) => { if (q===k) return; const nx = a-x, ny = b-y, c = (a*a+b*b-x*x-y*y)/2, out = []; for (let i=0;i<p.length;i++) { const A = p[i], B = p[(i+1)%p.length], s = nx*A[0]+ny*A[1]-c, t = nx*B[0]+ny*B[1]-c; if (s<=0) out.push(A); if ((s<0)!==(t<0)) { const r = s/(s-t); out.push([A[0]+(B[0]-A[0])*r, A[1]+(B[1]-A[1])*r]); } } p = out; }); return p; };
      const mid = pts.reduce((b,p,i) => Math.hypot(p[0]-560,p[1]-270) < Math.hypot(pts[b][0]-560,pts[b][1]-270) ? i : b, 0);
      pts.forEach(([x,y],k) => { const p = cell(k), cx = p.reduce((a,v)=>a+v[0],0)/p.length, cy = p.reduce((a,v)=>a+v[1],0)/p.length, in_ = p.map(([a,b]) => { const r = Math.hypot(a-cx,b-cy), t = (r-4.5)/r; return [cx+(a-cx)*t, cy+(b-cy)*t]; }), dist = Math.hypot(cx-pts[mid][0],cy-pts[mid][1]), near = Math.exp(-dist*dist/26000), hot = k===mid;
        let d = ''; in_.forEach((v,i) => { const a = in_[(i+in_.length-1)%in_.length], b = in_[(i+1)%in_.length], c = (z) => { const r = Math.hypot(z[0]-v[0],z[1]-v[1]), t = Math.min(.42,13/r); return [v[0]+(z[0]-v[0])*t, v[1]+(z[1]-v[1])*t].map(k=>k.toFixed(1)).join(','); }; d += (i?'L':'M')+c(a)+`Q${v.map(k=>k.toFixed(1)).join(',')} `+c(b); });
        put('path', { d:d+'Z', fill:hot?O:near>.12?L:G, 'fill-opacity':hot?.2:.045+.4*near, stroke:hot?O:near>.12?L:G, 'stroke-opacity':hot?1:.3+.5*near, 'stroke-width':hot?1.8:1 }); put('circle', { cx:cx+(u()-.5)*10, cy:cy+(u()-.5)*10, r:hot?9:6+u()*2, fill:hot?O:near>.12?L:G, 'fill-opacity':hot?1:.22+.6*near }); });
    }],
    ['stacks', [-24, 58, 1059, 535], [.31, .22, 3], () => {
      const heights = [12,21,9,30,15,18,7,24,13,10,19,16], cap = 20, s = 14, g = 3, w = 4;
      const X = k => k*(w*(s+g)+18), base = 34*(s+g);
      heights.forEach((h,k) => { const top = h*w - ((k*7)%4); for (let i=0;i<Math.max(top,cap*w);i++) { const c = i%w, r = (i/w)|0, on = i<top, over = r>=cap; put('rect', { x:X(k)+c*(s+g), y:base-(r+1)*(s+g), width:s, height:s, rx:2.4, fill:on?(over?O:L):'none', 'fill-opacity':over?1:.42+.42*u(), ...(on?{}:{ stroke:G, 'stroke-opacity':.2, 'stroke-width':1 }) }); } });
      const y = base-cap*(s+g)-g/2+1, end = X(12)-18-g; put('path', { d:`M-14,${y}H${end+14}`, stroke:O, 'stroke-width':1.6 }); put('path', { d:`M-14,${base+5}H${end+14}`, stroke:G, 'stroke-opacity':.5 });
    }],
    ['ripple', [-13, -14, 998, 567], [.33, .5, 3], () => {
      const n = 82, m = 46, s = 12, A = [22.5,23], B = [59.5,23];
      for (let j=0;j<m;j++) for (let i=0;i<n;i++) { const a = Math.hypot(i-A[0],j-A[1]), b = Math.hypot(i-B[0],j-B[1]), k = 1.02, w = (Math.cos(a*k)/Math.sqrt(1+a*.16) + Math.cos(b*k)/Math.sqrt(1+b*.16))/1.5, v = Math.max(0,w); if (Math.min(a,b) < 1.6) continue;
        put('circle', { cx:i*s, cy:j*s, r:(1.1+3.7*Math.min(1,v*1.15)).toFixed(2), fill:v>.14?L:G, 'fill-opacity':(v>.14 ? .2+.8*Math.min(1,v*1.1) : .2).toFixed(2) }); }
      for (const [x,y] of [A,B]) { put('circle', { cx:x*s, cy:y*s, r:7, fill:O }); put('circle', { cx:x*s, cy:y*s, r:14, fill:'none', stroke:O, 'stroke-opacity':.5, 'stroke-width':1.3 }); }
    }],
    ['strata', [-12, -10, 1025, 645], [.34, .45, 3], () => {
      const X = 1000, y0 = (k, x) => 40 + k * 76 + 17 * Math.sin(x / 170 + k * .55) + 8 * Math.sin(x / 63 + k * 1.7) + (x > 640 ? 38 : 0), f = (v) => v.toFixed(1), line = (k, a, b) => { let d = ''; for (let x = a; x <= b; x += 8) d += (d ? 'L' : 'M') + x + ',' + f(y0(k, x)); return d; }, inside = (k, x, m = 3) => { const a = y0(k, x) + m, b = y0(k + 1, x) - m; return [a, b]; };
      const tone = [G, G, L, G, L, G, G], lit = [.5, .35, .95, .4, .7, .4, .3];
      for (let k = 0; k < 7; k++) { const c = tone[k], o = lit[k]; for (const [a, b] of [[0, 640], [648, X]]) { const top = line(k, a, b), low = line(k + 1, a, b).slice(1).split('L').reverse().join('L'); put('path', { d: top + 'L' + low + 'Z', fill: c, 'fill-opacity': .035 + .13 * (c === L ? o : .15) }); put('path', { d: top, fill: 'none', stroke: c, 'stroke-opacity': .35 + .4 * o, 'stroke-width': 1.1 }); }
        if (k % 7 === 0) for (let i = 0; i < 420; i++) { const x = u() * X, [a, b] = inside(k, x, 5); put('circle', { cx: x, cy: a + (b - a) * u(), r: .7 + u() * 1.2, fill: c, 'fill-opacity': .5 }); }
        if (k === 1) for (let x = 4; x < X - 24; x += 22) for (let r = 0; r < 4; r++) { const q = x + (r % 2) * 11, [a, b] = inside(k, q); if (q > 628 && q < 648) continue; put('path', { d: 'M' + q + ',' + f(a + (b - a) * (r + .5) / 4) + 'h12', stroke: c, 'stroke-opacity': .42, 'stroke-width': 1 }); }
        if (k === 2) for (let i = 0; i < 1500; i++) { const x = u() * X, [a, b] = inside(k, x, 4); put('circle', { cx: x, cy: a + (b - a) * u(), r: .8 + .9 * u(), fill: c, 'fill-opacity': .25 + .65 * u() }); }
        if (k === 3) for (let x = 0; x < X - 40; x += 9) { const [a] = inside(k, x), [, b] = inside(k, x + 34); if ((x < 640) !== (x + 34 < 640)) continue; put('path', { d: 'M' + x + ',' + f(a) + 'L' + (x + 34) + ',' + f(b), stroke: c, 'stroke-opacity': .3, 'stroke-width': .8 }); }
        if (k === 4) for (let r = 1; r < 9; r++) { let d = ''; for (let x = 0; x <= X; x += 8) { const [a, b] = inside(k, x, 0); d += (d && Math.abs(x - 648) > 4 ? 'L' : 'M') + x + ',' + f(a + (b - a) * r / 9 + 1.6 * Math.sin(x / 13 + r)); } put('path', { d, fill: 'none', stroke: c, 'stroke-opacity': .2 + .5 * ((r * 7) % 5) / 5, 'stroke-width': .9 }); }
        if (k === 5) for (let x = 8; x < X; x += 20) for (let r = 0; r < 4; r++) { const q = x + (r % 2) * 10, [a, b] = inside(k, q), y = a + (b - a) * (r + .5) / 4; put('path', { d: 'M' + (q - 3) + ',' + f(y) + 'h6M' + q + ',' + f(y - 3) + 'v6', stroke: c, 'stroke-opacity': .4, 'stroke-width': .9 }); } }
      put('path', { d: 'M624,10L668,600', stroke: W, 'stroke-opacity': .5, 'stroke-width': 1.2, 'stroke-dasharray': '9 5' }); put('rect', { x: 296, y: 0, width: 12, height: 470, rx: 2, fill: BG, stroke: O, 'stroke-opacity': .9, 'stroke-width': 1.3 }); for (let k = 0; k < 5; k++) { const a = y0(k, 302), b = y0(k + 1, 302); put('rect', { x: 299, y: a + 3, width: 6, height: b - a - 6, fill: O, 'fill-opacity': k === 2 ? 1 : .22 + .08 * k }); }
    }],
    ['wheel', [4, -6, 632, 632], [.32, .38, 2.8], () => {
      const cx = 320, cy = 310, rings = 13;
      const pt = (r,t) => [cx+r*Math.cos(t), cy-r*Math.sin(t)];
      const arc = (r,a,b) => { const [x,y] = pt(r,a), [X,Y] = pt(r,b); return `M${x},${y}A${r},${r} 0 ${b-a>3.14159?1:0} 0 ${X},${Y}`; };
      for (let k=0;k<120;k++) { const t = k/120*6.28318, [x,y] = pt(306,t), [X,Y] = pt(k%10?299:291,t); put('path', { d:`M${x},${y}L${X},${Y}`, stroke:G, 'stroke-opacity':k%10?.28:.6, 'stroke-width':1 }); }
      for (let i=0;i<rings;i++) { const r = 46+i*18.6, end = .55+(rings-i)**1.22*.215, hot = i===7; put('circle', { cx, cy, r, fill:'none', stroke:G, 'stroke-opacity':.16, 'stroke-width':1 });
        const m = 26; for (let k=0;k<m;k++) put('path', { d:arc(r, .3+(end)*k/m, .3+(end)*(k+1.04)/m), fill:'none', stroke:hot?O:L, 'stroke-width':hot?3.4:2.4, 'stroke-opacity':(hot?1:.72)*(k/m)**1.7 });
        const [x,y] = pt(r,.3+end); put('circle', { cx:x, cy:y, r:hot?6.5:4.2, fill:hot?O:L, 'fill-opacity':hot?1:.92 }); if (hot) put('path', { d:`M${cx},${cy}L${x},${y}`, stroke:O, 'stroke-opacity':.55, 'stroke-width':1.2 }); }
      put('circle', { cx, cy, r:3, fill:W });
    }],
    ['weave', [-14, -14, 1015, 609], [.42, .42, 3.2], () => {
      const n = 34, m = 20, s = 29, w = 20, thread = (x, y, a, b, c, o, up) => { put('rect', { x, y, width: a, height: b, rx: 5, fill: BG }); put('rect', { x, y, width: a, height: b, rx: 5, fill: c, 'fill-opacity': o * .62 }); for (const t of [.24, .5, .76]) put('path', { d: up ? 'M' + (x + a * t) + ',' + (y + 2) + 'V' + (y + b - 2) : 'M' + (x + 2) + ',' + (y + b * t) + 'H' + (x + a - 2), stroke: c, 'stroke-width': .9, 'stroke-opacity': Math.min(1, o * (t === .5 ? 1.7 : 1.1)) }); };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const d = Math.hypot((i - 13) / 9, (j - 10) / 6.4), v = Math.exp(-d * d * 1.1), over = (i + j) % 4 < 2, x = i * s, y = j * s; if (over) { thread(x - 4.5, y + 4.5, s + 9, w, j === 7 ? O : W, j === 7 ? .85 : .1 + .06 * u()); } else thread(x + 4.5, y - 4.5, w, s + 9, L, .1 + .72 * v + .05 * u(), true); }
    }],
    ['noise', [-10, -10, 1017, 659], [.62, .62, 3], () => {
      let q = 61;
      const u = () => { q = (q*16807)%2147483647; return q/2147483647; }, g = () => Math.sqrt(-2*Math.log(u()))*Math.cos(6.28318*u());
      const n = 24, s = 7.5, T = n*s, gap = 24, keep = [1,.86,.58,.27,0], mark = [[17,7,'lilac'],[4,20,'orange']];
      const shape = (i,j) => { const x = i-11.5, y = j-11.5, r = Math.hypot(x,y), ring = 1/(1+Math.exp((Math.abs(r-7.4)-1.5)*3)), cut = 1/(1+Math.exp((x*.8+y*.6-4.6)*-2)); return Math.max(0, ring*(1-cut)); };
      keep.forEach((a,k) => { const X = k*(T+gap); cells(n*n, c => { const i = c%n, j = (c/n)|0, v = a*(shape(i,j)*2-1) + Math.sqrt(1-a*a)*g()*.75; return { x:X+i*s, y:j*s, w:s+.15, h:s+.15, color:C.white, opacity:Math.max(0, Math.min(.96, (v+1)/2)) }; });
        put('rect', { x:X, y:0, width:T, height:T, fill:'none', stroke:C.gray, 'stroke-opacity':.4 });
        for (const [i,j,c] of mark) put('rect', { x:X+i*s-2.5, y:j*s-2.5, width:s+5, height:s+5, fill:'none', stroke:C[c], 'stroke-width':2 }); });
      const x0 = T/2, W = 4*(T+gap), mid = 428, N = 260, amp = 80;
      for (let k=0;k<5;k++) put('path', { d:`M${x0+k*(T+gap)},${T+26}V620`, stroke:C.gray, 'stroke-opacity':.16 });
      put('path', { d:`M${x0},${mid}H${x0+W}`, stroke:C.gray, 'stroke-opacity':.22 });
      const walk = from => { let v = from, d = ''; for (let i=0;i<=N;i++) { const t = i/N, b = .0008+.021*t; d += (i?'L':'M') + (x0+t*W).toFixed(1) + ',' + (mid - v*amp).toFixed(1); v = v*(1-b/2*1.6) + Math.sqrt(b)*g()*1.12; } return [d, mid - v*amp]; };
      for (let i=0;i<34;i++) { const up = i%2; put('path', { d:walk(up?1:-1)[0], fill:'none', stroke:up?C.lilac:C.orange, 'stroke-opacity':.2, 'stroke-width':1 }); }
      for (const [v,c] of [[-1,'orange'],[1,'lilac']]) { const [d] = walk(v); put('path', { d, fill:'none', stroke:C[c], 'stroke-width':2.1, 'stroke-linejoin':'round' }); const e = d.slice(d.lastIndexOf('L')+1).split(','); put('circle', { cx:e[0], cy:e[1], r:5.5, fill:C[c] }); }
    }],
    ['shell', [112, -86, 824, 660], [.3, .52, 2.8], () => {
      const k = .1759, r = (t) => 2.1 * Math.exp(k * t), p = (R, t) => [430 + R * Math.cos(t), 330 + R * Math.sin(t)], end = 31.2, start = 6.3, f = (v) => v.toFixed(1);
      for (let i = 0; i < 34; i++) { const t = end - i * .372; if (t < start + 6.4) break; const a = r(t - 6.28318), b = r(t), A = p(a, t), B = p(b, t), t2 = t - .372, a2 = r(t2 - 6.28318), b2 = r(t2), E = p(a2, t2), F = p(b2, t2), g = Math.min(1, (t - 12) / 18), hot = i === 5, mid = (R1, R2, tt, s) => p((R1 + R2) / 2, tt - s);
        const m = mid(a, b, t, .3), m2 = mid(a2, b2, t2, .3); put('path', { d: 'M' + A.map(f) + 'Q' + m.map(f) + ' ' + B.map(f) + 'A' + f(b) + ',' + f(b) + ' 0 0 0 ' + F.map(f) + 'Q' + m2.map(f) + ' ' + E.map(f) + 'A' + f(a) + ',' + f(a) + ' 0 0 1 ' + A.map(f) + 'Z', fill: hot ? O : L, 'fill-opacity': hot ? .32 : .025 + .2 * Math.exp(-((i - 5) ** 2) / 22) + .03 * (i % 2), stroke: hot ? O : L, 'stroke-opacity': hot ? 1 : .2 + .5 * Math.exp(-((i - 5) ** 2) / 30), 'stroke-width': hot ? 1.8 : 1 });
        for (let s = 1; s < 9; s++) { const q = s / 9, tt = t - .372 * q, a3 = r(tt - 6.28318), b3 = r(tt), P0 = p(a3, tt), P1 = p(b3, tt), M = p((a3 + b3) / 2, tt - .3); put('path', { d: 'M' + P0.map(f) + 'Q' + M.map(f) + ' ' + P1.map(f), fill: 'none', stroke: hot ? O : L, 'stroke-opacity': hot ? .35 : .07 + .22 * Math.exp(-((i - 5) ** 2) / 22), 'stroke-width': .7 }); } }
      let d = ''; for (let t = 0; t <= end; t += .05) { const q = p(r(t), t); d += (t ? 'L' : 'M') + q.map(f); } put('path', { d, fill: 'none', stroke: W, 'stroke-opacity': .75, 'stroke-width': 1.5 });
    }],
    ['lanes', [-10, -43, 980, 507], [.58, .42, 2.8], () => {
      const now = 560, H0 = 40, lanes = 11;
      for (let k=0;k<=12;k++) put('path', { d:`M${k*80},-14V${lanes*H0+4}`, stroke:G, 'stroke-opacity':.13 });
      for (let j=0;j<lanes;j++) { let x = 40*((j*3)%5)*.6; put('path', { d:`M0,${j*H0+13}H960`, stroke:G, 'stroke-opacity':.12 }); while (x < 950) { const w = Math.min(960-x, 34+Math.round(u()*u()*210/10)*10), live = x <= now && x+w > now, past = x+w <= now, lit = j===4;
          put('rect', { x, y:j*H0, width:w-4, height:26, rx:4, fill:live?(lit?O:L):past?L:G, 'fill-opacity':live?(lit?1:.62):past?(lit?.42:.2):.1 }); if (live) put('rect', { x:now, y:j*H0, width:Math.max(0,x+w-4-now), height:26, rx:4, fill:BG, 'fill-opacity':.62 }); x += w + (u()<.34 ? 20+u()*50 : 0); } }
      put('path', { d:`M${now},-26V${lanes*H0+14}`, stroke:W, 'stroke-width':1.6 }); put('circle', { cx:now, cy:-28, r:4.5, fill:W });
    }],
    ['harmonograph', [26, 6, 913, 587], [.5, .5, 3], () => {
      const p = (t) => { const d = Math.exp(-t * .0032), e = Math.exp(-t * .0046); return [500 + 330 * d * Math.sin(2.006 * t + .6) + 150 * e * Math.sin(3.0 * t + 1.3), 300 + 215 * d * Math.sin(3.004 * t) + 80 * e * Math.sin(2 * t + 2.1)]; };
      const T = 470, step = .035, seg = 60; let k = 0; for (let t = 0; t < T; t += step * seg, k++) { let d = ''; for (let i = 0; i <= seg; i++) d += (i ? 'L' : 'M') + p(t + i * step).map((v) => v.toFixed(1)).join(); const q = t / T; put('path', { d, fill: 'none', stroke: q < .5 ? G : L, 'stroke-width': .7, 'stroke-opacity': q < .5 ? .16 + .1 * q : .22 + .4 * (q - .5) }); }
      let d = ''; for (let i = 0; i <= 182; i++) d += (i ? 'L' : 'M') + p(T + i * step).map((v) => v.toFixed(1)).join(); put('path', { d, fill: 'none', stroke: O, 'stroke-width': 7, 'stroke-opacity': .1 }); put('path', { d, fill: 'none', stroke: O, 'stroke-width': 1.9 }); const e = p(T + 182 * step); put('circle', { cx: e[0], cy: e[1], r: 6, fill: O });
    }],
    ['cutaway', [0, 0, 621, 620], [.62, .4, 2.8], () => {
      const cx = 310, cy = 310, R = 300, P = (r,t) => [cx+r*Math.cos(t), cy-r*Math.sin(t)], a0 = -.62, a1 = 1.18;
      for (let k=1;k<9;k++) { const y = -R+2*R*k/9, w = Math.sqrt(R*R-y*y); put('ellipse', { cx, cy:cy+y, rx:w, ry:w*.16, fill:'none', stroke:G, 'stroke-opacity':.2, 'stroke-width':1 }); }
      for (let k=0;k<6;k++) put('ellipse', { cx, cy, rx:R*Math.cos(k*.27+.08), ry:R, fill:'none', stroke:G, 'stroke-opacity':.17, 'stroke-width':1 });
      put('circle', { cx, cy, r:R, fill:'none', stroke:G, 'stroke-opacity':.55, 'stroke-width':1.2 });
      const sector = (r0,r1,a,b,o) => { const [x,y] = P(r1,a), [X,Y] = P(r1,b), [m,n] = P(r0,b), [e,f] = P(r0,a); put('path', { d:`M${x},${y}A${r1},${r1} 0 0 0 ${X},${Y}L${m},${n}A${r0},${r0} 0 0 1 ${e},${f}Z`, ...o }); };
      sector(0,R+1,a0,a1,{ fill:BG });
      const layers = [[58,96,9,.95],[100,150,14,.5],[154,190,22,.3],[194,262,26,.16],[266,284,40,.42],[288,300,52,.2]];
      for (const [r0,r1,n,o] of layers) for (let k=0;k<n;k++) { const w = (a1-a0)/n, g = 1.5/r0; sector(r0, r1, a0+k*w+g, a0+(k+1)*w-g, { fill:L, 'fill-opacity':(o*(.62+.5*u())).toFixed(3) }); }
      sector(0,54,a0+.03,a1-.03,{ fill:O });
      for (const t of [a0,a1]) { const [x,y] = P(R,t); put('path', { d:`M${cx},${cy}L${x},${y}`, stroke:W, 'stroke-opacity':.4, 'stroke-width':1 }); }
    }],
    ['page', [-44, -44, 1038, 660], [.48, .4, 2.8], () => {
      const bar = (x, y, w, c, o, h = 11) => put('rect', { x, y, width: w, height: h, rx: 3, fill: c, 'fill-opacity': o }); let y = 0; const spots = [];
      put('rect', { x: -34, y: -34, width: 610, height: 640, rx: 10, fill: G, 'fill-opacity': .035, stroke: G, 'stroke-opacity': .3 }); bar(0, 0, 268, W, .7, 17); y = 46;
      for (let p = 0; p < 4; p++) { const lines = [6, 5, 7, 4][p]; for (let l = 0; l < lines; l++) { let x = 0; const last = l === lines - 1 ? 250 : 542; while (x < last - 20) { const w = Math.min(14 + 62 * u() ** 1.3, last - x), lit = (p === 1 && (l === 1 || l === 2) && x > (l === 1 ? 240 : -1) && x < (l === 1 ? 600 : 250)), hot = p === 2 && l === 3 && x > 190 && x < 290; bar(x, y, w, hot ? O : lit ? L : G, hot ? .95 : lit ? .55 + .4 * u() : .13 + .12 * u()); if (hot) spots.push([x + w, y + 5.5]); if (lit && l === 1) spots.unshift([x + w, y + 5.5]); x += w + 7; } y += 20; } y += 17; }
      const link = (a, X, Y, c) => { const d = 'M' + (a[0] + 5) + ',' + a[1] + 'C' + (a[0] + 90) + ',' + a[1] + ' ' + (X - 90) + ',' + Y + ' ' + (X - 8) + ',' + Y; put('path', { d, fill: 'none', stroke: c, 'stroke-width': 6, 'stroke-opacity': .1 }); put('path', { d, fill: 'none', stroke: c, 'stroke-width': 1.5, 'stroke-opacity': .95 }); };
      for (const [k, c] of [[0, L], [spots.length - 1, O]]) put('path', { d: 'M' + (spots[k][0] + 6) + ',' + (spots[k][1] + 9) + 'H576', stroke: c, 'stroke-width': 1.2, 'stroke-opacity': .55 }); link([571, spots[0][1] + 9], 720, 96, L); link([571, spots.at(-1)[1] + 9], 720, 392, O);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const v = Math.exp(-((i - 3) ** 2 + (j - 3) ** 2) / 7); put('rect', { x: 720 + i * 29, y: 0 + j * 29, width: 25, height: 25, rx: 3, fill: L, 'fill-opacity': .06 + .85 * v * (.6 + .4 * u()) }); }
      for (let i = 0; i < 26; i++) { const h = 14 + 150 * Math.exp(-((i - 9) ** 2) / 26) * (.75 + .3 * u()); put('rect', { x: 720 + i * 10, y: 480 - h, width: 7, height: h, rx: 1.5, fill: i === 9 ? O : G, 'fill-opacity': i === 9 ? 1 : .26 }); } put('path', { d: 'M716,484H984', stroke: G, 'stroke-opacity': .5 });
    }],
    ['branch', [-10, -434, 1232, 1341], [.4, .42, 3], () => {
      const all = [];
      const grow = (x,y,t,len,w,depth,path) => { const bend = (u()-.5)*.35, X = x+Math.cos(t)*len, Y = y+Math.sin(t)*len, mx = (x+X)/2-Math.sin(t)*len*bend, my = (y+Y)/2+Math.cos(t)*len*bend; all.push({ d:`M${x.toFixed(1)},${y.toFixed(1)}Q${mx.toFixed(1)},${my.toFixed(1)} ${X.toFixed(1)},${Y.toFixed(1)}`, w, depth, path, X, Y });
        if (depth === 0) return; const n = depth > 6 ? 2 : u() < .16 ? 1 : 2, spread = .2+.16*u(); for (let k=0;k<n;k++) grow(X, Y, t*.8 + (n===1 ? (u()-.5)*.3 : (k?1:-1)*spread*(.7+.6*u())), len*(.84+.13*u()), w*.74, depth-1, path+k); };
      grow(0,310,0,170,12,9,'');
      const pick = all.filter(b => b.depth===0 && b.X > 860).sort((a,b) => Math.abs(a.Y-170)-Math.abs(b.Y-170))[0].path;
      for (const b of all) { const on = pick.startsWith(b.path); if (!on) put('path', { d:b.d, fill:'none', stroke:b.depth<3?L:G, 'stroke-linecap':'round', 'stroke-width':Math.max(.8,b.w), 'stroke-opacity':b.depth<3?.6:.26+.035*b.depth }); }
      for (const b of all) if (pick.startsWith(b.path)) { put('path', { d:b.d, fill:'none', stroke:O, 'stroke-linecap':'round', 'stroke-width':Math.max(1.8,b.w) }); if (!b.depth) put('circle', { cx:b.X, cy:b.Y, r:5.5, fill:O }); }
    }],
    ['seeds', [193, 4, 612, 610], [.3, .34, 3], () => {
      const g = 2.399963, n = 1150; for (let i = 6; i < n; i++) { const r = 8.6 * Math.sqrt(i), t = i * g, x = 500 + r * Math.cos(t), y = 310 + r * Math.sin(t), fam = i % 34, hot = fam === 5 && i > 60, near = [4, 6].includes(fam) && i > 60, v = Math.exp(-((r - 135) ** 2) / 9000), s = 1.3 + 3.5 * (i / n) ** .6; put('ellipse', { cx: x.toFixed(1), cy: y.toFixed(1), rx: (s * 1.18).toFixed(2), ry: (s * .8).toFixed(2), transform: 'rotate(' + (t * 57.2958 % 360).toFixed(0) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')', fill: hot ? O : L, 'fill-opacity': hot ? .95 : (.1 + .8 * v * (i % 21 === 3 ? 1 : .66)).toFixed(2) }); }
    }],
    ['inside', [-10, -10, 1060, 648], [.66, .42, 3], () => {
      const X = 0, Y = 0, c = 26, g = 5;
      const rnd = (i,j) => { const w = Math.sin(i*57.31 + j*113.7)*9631.17; return w - Math.floor(w); };
      for (let b=0;b<6;b++) { const bx = (b%2)*182, by = ((b/2)|0)*214; put('rect', { x:bx, y:by, width:168, height:200, rx:9, fill:'none', stroke:C.gray, 'stroke-opacity':b===3?.75:.26, 'stroke-width':1 });
        for (let i=0;i<5;i++) for (let j=0;j<6;j++) { const on = b===3 && i===4 && j===2; put('rect', { x:bx+9.5+i*(c+g), y:by+9.5+j*(c+g), width:c, height:c, rx:3, fill:on?C.lilac:C.gray, 'fill-opacity':on?1:.1+.2*rnd(i+b*7,j) }); } }
      const ox = 520, oy = 60, size = 520, sx = 182+9.5+4*(c+g), sy = 214+9.5+2*(c+g);
      put('path', { d:`M${sx+c},${sy}L${ox},${oy}M${sx+c},${sy+c}L${ox},${oy+size}`, stroke:C.lilac, 'stroke-opacity':.3, 'stroke-width':1, fill:'none' });
      put('rect', { x:ox, y:oy, width:size, height:size, rx:16, fill:C.lilac, 'fill-opacity':.035, stroke:C.lilac, 'stroke-opacity':.55, 'stroke-width':1.2 });
      for (let i=0;i<16;i++) for (let j=0;j<9;j++) { const w = 26, h = 26, live = j===4 || (j===5 && i<7); put('rect', { x:ox+30+i*(w+3), y:oy+34+j*(h+3), width:w, height:h, rx:2.5, fill:C.lilac, 'fill-opacity':live ? .55+.45*rnd(i,j+3) : .07+.13*rnd(i,j) }); }
      for (let k=0;k<4;k++) put('rect', { x:ox+30+k*116, y:oy+330, width:109, height:64, rx:6, fill:C.gray, 'fill-opacity':k===1?.34:.12 });
      put('rect', { x:ox+30, y:oy+424, width:460, height:60, rx:6, fill:C.gray, 'fill-opacity':.12 });
      put('rect', { x:ox+30, y:oy+424, width:168, height:60, rx:6, fill:C.lilac, 'fill-opacity':.5 });
    }],
    ['sound', [-10, -23, 1019, 608], [.5, .72, 3], () => {
      const env = (t) => .15 + .85 * Math.abs(Math.sin(t * 9.1) * Math.sin(t * 3.3 + .4)) ** .8 * (1 - .4 * t) + .3 * Math.exp(-((t - .62) ** 2) / .004);
      for (let i = 0; i < 250; i++) { const t = i / 250, h = 104 * env(t) * (.35 + .65 * Math.abs(Math.sin(i * 1.9) * Math.cos(i * .73))) + 2, past = i < 155, at = i === 155; put('rect', { x: i * 4, y: 120 - h, width: 2, height: 2 * h, rx: 1, fill: past ? L : G, 'fill-opacity': past ? .35 + .6 * h / 110 : .34 }); }
      const N = 125, M = 34; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const t = i / N, f0 = 3.2 + 1.3 * Math.sin(t * 8) + 1.2 * t; let v = 0; for (let k = 1; k < 9; k++) v += Math.exp(-((j - f0 * k) ** 2) / (.5 + .1 * k)) * (1 / k ** .55); v *= env(t); const form = 13 + 5 * Math.sin(t * 6.1 + .8), hot = Math.abs(j - form) < .62 && t < .62; put('rect', { x: i * 8, y: 560 - j * 9.4, width: 6.6, height: 8, rx: 1, fill: hot ? O : t < .62 ? L : G, 'fill-opacity': hot ? .95 : Math.min(1, .05 + (t < .62 ? .85 : .5) * v * (.7 + .5 * u())) }); }
      put('path', { d: 'M621,-10V574', stroke: W, 'stroke-width': 1.2, 'stroke-opacity': .85 }); put('circle', { cx: 621, cy: -10, r: 3.5, fill: W });
    }],
    ['warp', [-10, -28, 981, 653], [.62, .5, 2.8], () => {
      const n = 40, m = 25, s = 24, cx = 20.5, cy = 12.2, map = (i,j) => { const x = i-cx, y = j-cy, r = Math.hypot(x,y), k = Math.exp(-r*r/62), t = 1.05*k, z = 1+.55*k; return [(cx+(x*Math.cos(t)-y*Math.sin(t))*z)*s, (cy+(x*Math.sin(t)+y*Math.cos(t))*z)*s]; };
      const area = (i,j) => { const [a,b,c,d] = [map(i,j),map(i+1,j),map(i+1,j+1),map(i,j+1)]; return [[a,b,c,d], Math.abs((c[0]-a[0])*(d[1]-b[1])-(c[1]-a[1])*(d[0]-b[0]))/2/s/s]; };
      for (let i=0;i<n;i++) for (let j=0;j<m;j++) { const [p,a] = area(i,j), v = Math.max(0,Math.min(1,(a-1)/1.35)), hot = i===24 && j===9; put('polygon', { points:p.map(w=>w.map(k=>k.toFixed(1)).join(',')).join(' '), fill:hot?O:L, 'fill-opacity':hot?1:.02+.5*v, stroke:v>.06?L:G, 'stroke-opacity':.2+.5*v, 'stroke-width':1 }); }
    }],
    ['lattice', [153, -124, 740, 736], [.62, .42, 3], () => {
      const a = .56, b = .38, atoms = [], at = (x, y, z) => { const X = x * Math.cos(a) - z * Math.sin(a), Z = x * Math.sin(a) + z * Math.cos(a), Y = y * Math.cos(b) - Z * Math.sin(b), D = y * Math.sin(b) + Z * Math.cos(b), k = 22 / (22 + D); return [500 + X * 112 * k, 310 - Y * 112 * k, D, k]; };
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { atoms.push([i, j, k, 0]); if (i < 2 && j < 2 && k < 2) atoms.push([i + .5, j + .5, k + .5, 1]); }
      const near = (d) => Math.max(0, Math.min(1, (2.9 - d) / 5.8)), hot = (q) => q[0] === .5 && q[1] === .5 && q[2] === -1.5, list = [];
      for (const q of atoms) { const p = at(...q); list.push([p[2], () => { const h = hot(q), v = near(p[2]), r = (q[3] ? 11 : 5) * p[3] ** 2, c = h ? O : q[3] ? L : G; put('circle', { cx: p[0], cy: p[1], r: r + 1.6, fill: BG }); if (h) for (const [m, o] of [[30, .08], [20, .14]]) put('circle', { cx: p[0], cy: p[1], r: m, fill: O, 'fill-opacity': o }); put('circle', { cx: p[0], cy: p[1], r, fill: c, 'fill-opacity': h ? 1 : .14 + .78 * v ** 1.8 }); if (q[3]) put('circle', { cx: p[0] - r * .3, cy: p[1] - r * .34, r: r * .34, fill: W, 'fill-opacity': h ? .7 : .05 + .5 * v ** 2 }); }]);
        if (q[3]) for (const s of [-.5, .5]) for (const t of [-.5, .5]) for (const w of [-.5, .5]) { const e = at(q[0] + s, q[1] + t, q[2] + w), v = near((p[2] + e[2]) / 2); list.push([(p[2] + e[2]) / 2 + .01, () => put('path', { d: 'M' + p[0] + ',' + p[1] + 'L' + e[0] + ',' + e[1], stroke: hot(q) ? O : v > .55 ? L : G, 'stroke-width': hot(q) ? 1.8 : .5 + .7 * v, 'stroke-opacity': hot(q) ? .9 : .07 + .3 * v ** 1.6 })]); } }
      list.sort((m, n) => n[0] - m[0]).forEach((q) => q[1]());
    }],
    ['fan', [-10, -15, 920, 670], [.12, .22, 3], () => {
      const n = 40, H = 640, W = 900, y = i => i*(H/(n-1));
      const to = i => { const g = 5, a = i%g, b = (i/g)|0; return a*(n/g) + b; };
      const lead = new Set([5,6,7,8,9]);
      const curve = (i, o) => put('path', { d:`M34,${y(i)}C${W*.42},${y(i)} ${W*.58},${y(to(i))} ${W-34},${y(to(i))}`, fill:'none', ...o });
      for (let i=0;i<n;i++) if (!lead.has(i)) curve(i, { stroke:C.gray, 'stroke-width':1, 'stroke-opacity':.2 });
      for (const i of lead) { curve(i, { stroke:C.orange, 'stroke-width':7, 'stroke-opacity':.07 }); curve(i, { stroke:C.orange, 'stroke-width':1.7, 'stroke-opacity':.92 }); }
      for (let i=0;i<n;i++) { const a = lead.has(i), b = [...lead].some(q => to(q)===i);
        put('rect', { x:0, y:y(i)-5, width:28, height:10, rx:2, fill:a?C.orange:C.gray, 'fill-opacity':a?.95:.24 });
        put('rect', { x:W-28, y:y(i)-5, width:28, height:10, rx:2, fill:b?C.orange:C.gray, 'fill-opacity':b?.95:.24 }); }
    }],
    ['cloud', [38, -51, 900, 678], [.2, .36, 3], () => {
      let q = 7;
      const u = () => { q = (q*16807)%2147483647; return q/2147483647; };
      const g = () => Math.sqrt(-2*Math.log(u()))*Math.cos(6.28318*u());
      const groups = [[250,210,62,44,-.5,'lilac',.9],[610,150,48,70,.3,'gray',.62],[500,430,86,46,.25,'gray',.62],[820,390,46,46,0,'gray',.62],[190,480,50,34,.7,'gray',.5]];
      for (const [x,y,a,b,t,c,o] of groups) { const at = (r,w) => { const X = r*a*Math.cos(w), Y = r*b*Math.sin(w); return [x+X*Math.cos(t)-Y*Math.sin(t), y+X*Math.sin(t)+Y*Math.cos(t)]; };
        for (const [r,p] of [[2.35,.05],[1.6,.06],[.9,.07]]) put('ellipse', { cx:x, cy:y, rx:a*r, ry:b*r, transform:`rotate(${t*57.2958} ${x} ${y})`, fill:C[c], 'fill-opacity':c==='gray'?p*.5:p*1.3 });
        put('ellipse', { cx:x, cy:y, rx:a*2.35, ry:b*2.35, transform:`rotate(${t*57.2958} ${x} ${y})`, fill:'none', stroke:C[c], 'stroke-opacity':c==='gray'?.2:.42, 'stroke-width':1 });
        for (let i=0;i<150;i++) { const G = g(), K = g(), X = G*a*.95, Y = K*b*.95; if (Math.hypot(G,K)>2.3) continue; put('circle', { cx:x+X*Math.cos(t)-Y*Math.sin(t), cy:y+X*Math.sin(t)+Y*Math.cos(t), r:c==='gray'?1.7:2.1, fill:C[c], 'fill-opacity':(c==='gray'?.42:.9)*Math.exp(-.12*(G*G+K*K)) }); } }
      const way = 'M250,210C360,330 420,110 610,150S700,360 820,390';
      put('path', { d:way, fill:'none', stroke:C.orange, 'stroke-width':8, 'stroke-opacity':.09 });
      put('path', { d:way, fill:'none', stroke:C.orange, 'stroke-width':1.8 });
      for (const [x,y] of [[250,210],[820,390]]) { put('circle', { cx:x, cy:y, r:8, fill:BG, stroke:C.orange, 'stroke-width':2 }); put('circle', { cx:x, cy:y, r:3, fill:C.orange }); }
    }],
  ];
  const drawing = (name) => { out = []; q = 17; PLATES.find((p) => p[0] === name)[3](); const s = out.join(''); out = []; return s; };
  const svg = (view, fit, body, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view.join(' ')}" preserveAspectRatio="xMidYMid ${fit}">${body}</svg>`;
  const load = async (src) => { const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('plates')); img.src = src; }); return img; };
  const picture = async (text) => { const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' })); try { return await load(url); } finally { URL.revokeObjectURL(url); } };
  const ground = (w, h) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.fillStyle = BG; g.fillRect(0, 0, w, h); return [c, g]; };
  const idle = () => new Promise((r) => { if (window.requestIdleCallback) requestIdleCallback(r, { timeout: 400 }); else setTimeout(r, 30); });
  /* all of them on two sheets: each whole with room around it, and a part of each, close by. One at a time, when there is nothing else to do, so whoever is on the board meanwhile doesn't notice */
  const X = 332, Y = 250; let made = null;
  const both = () => (made ||= (async () => {
    const [all, a] = ground(COLS * X, ROWS * Y), [close, b] = ground(COLS * X, ROWS * Y);
    for (const [i, [name, view, [px, py, z]]] of PLATES.entries()) {
      await idle(); const body = drawing(name), x = (i % COLS) * X, y = Math.floor(i / COLS) * Y, w = X - 48, h = Y - 40, W1 = X - 8, H1 = Y - 8, s = view[2] / z, t = s * H1 / W1;
      a.drawImage(await picture(svg(view, 'meet', body, w, h)), x + 24, y + 20, w, h); await idle(); b.drawImage(await picture(svg([view[0] + view[2] * px - s / 2, view[1] + view[3] * py - t / 2, s, t], 'slice', body, W1, H1)), x + 4, y + 4, W1, H1);
    }
    return [all, close];
  })());
  const sheets = async () => { const [all, close] = await both(); return [['style-all', all.toDataURL('image/png')], ['style-close', close.toDataURL('image/png')]]; };
  /* a picture in the middle of them: nine by five places, and three by three of these are its own */
  async function around(png) {
    const [all] = await both(), k = .75, x = X * k, y = Y * k, [c, g] = ground(9 * x, 5 * y), img = await load(png), s = Math.min((3 * x - 30) / img.width, (3 * y - 24) / img.height); g.imageSmoothingQuality = 'high'; let n = 0;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) if (!(i > 2 && i < 6 && j > 0 && j < 4)) { g.drawImage(all, (n % COLS) * X, Math.floor(n / COLS) * Y, X, Y, i * x, j * y, x, y); n++; }
    g.drawImage(img, 4.5 * x - img.width * s / 2, 2.5 * y - img.height * s / 2, img.width * s, img.height * s); return c.toDataURL('image/png');
  }
  /* one of them by itself, w wide: for the folder style/ */
  const names = PLATES.map((p) => p[0]), one = (name, w) => { const v = PLATES.find((p) => p[0] === name)[1]; return svg(v, 'meet', drawing(name), w, Math.round(w * v[3] / v[2])); };
  return { sheets, around, names, one };
})();
