/* Revelio board runtime, second set of pens.
   A scene grows step by step. kind "3d": one THREE scene, lit, with an orbiting camera; kind "2d": one svg.
   Everything a step draws lives in its own group, so stepping back removes exactly what that step added. */
const REVELIO = (() => {
  const scenes = {}, errors = [], T = window.THREE, api = { errors, scenes, onTouch: null, zoom: () => 1, near: () => true }, told = new WeakMap(), named = new WeakMap();   // named: the names that stand beside a thing.    told: what a drawn thing says when it is pointed at
  const C = { lilac: '#b3a6ff', orange: '#ffa53d', blue: '#8fc7ff', white: '#e6e8f2', gray: '#8a8d99', ink: '#eef0f8', dim: '#4a4c58' };
  const hex = (c) => C[c] || c;
  const BG = getComputedStyle(document.documentElement).getPropertyValue('--screen').trim() || '#0b0b0c'; C.bg = CW.C.bg = BG;
  let gl = null; const shared = () => { if (!gl) { gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.setPixelRatio(1); } return gl; };
  const instant = () => !!window.CW_INSTANT || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  let dotTex = null;
  const dot = () => { if (dotTex) return dotTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(.72, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (dotTex = new T.CanvasTexture(c)); };

  /* many small parts that keep their identity: i is the same part before and after, whatever is done to it.
     f(i, now) names only what is different; order(i) in 0..1 says who goes first */
  function flock(n, keys, first, f0, wait, draw) {
    const c = new T.Color(), full = (a, b) => { if (!b) return a; for (const k in b) if (b[k] == null) delete b[k]; if (!Object.keys(b).length) return a; const r = { ...a }; for (const k of keys) if (b[k] != null) r[k] = b[k]; if (b.color != null) { c.set(hex(b.color)); r.rgb = [c.r, c.g, c.b]; } r.opacity = b.opacity ?? a.opacity; r.live = b.live ?? a.live; return r; };
    let now = Array.from({ length: n }, (_, i) => full(full(first, { color: 'lilac', opacity: 1 }), f0(i, first))), goal = now, run = 0; draw(now);
    const mix = (a, b, k) => { if (a === b) return b; const r = {}; for (const x of keys) r[x] = a[x] + (b[x] - a[x]) * k; r.rgb = a.rgb.map((v, j) => v + (b.rgb[j] - v) * k); r.opacity = a.opacity + (b.opacity - a.opacity) * k; r.live = b.live; return r; };
    /* they are where the controls put them, at once. After a click, which leaps, they go there from how they look now, briefly and all together */
    return { at: (i) => goal[i], goal: () => goal, set(f) {
      const me = ++run, a = now, b = goal = goal.map((q, i) => full(q, f(i, q))), ms = CW.softness(); if (!ms) return draw(now = b);
      wait(ms, (k) => { if (me !== run) return; now = k >= 1 ? b : a.map((q, i) => mix(q, b[i], k)); draw(now); });
    } };
  }

  function stage3d(sc) {
    const host = sc.root.querySelector('.stage'), canvas = document.createElement('canvas'); host.prepend(canvas);
    const layer = document.createElement('div'); layer.className = 'st-labels'; host.appendChild(layer);
    const paper = canvas.getContext('2d'), world = new T.Scene(); world.fog = new T.Fog(new T.Color(BG), 10, 60);
    world.add(new T.HemisphereLight(0xffffff, 0x20222c, 1.5)); const key = new T.DirectionalLight(0xffffff, 2.1); key.position.set(-4, 7, 6); world.add(key);
    const persp = new T.PerspectiveCamera(36, 1, .01, 1000), flat = new T.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
    const st = { host, canvas, layer, world, cam: persp, flat: null, home: null, view: { yaw: .6, pitch: .38, dist: 8, at: new T.Vector3() }, labels: [], loops: [], tweens: [], dots: [], dirty: true, picks: [] };
    const apply = () => {
      const v = st.view, w = host.clientWidth || 800, h = host.clientHeight || 460, a = w / h;
      if (st.flat) { const f = st.flat, hx = Math.max(f.w, f.h * a) / 2, hy = hx / a; Object.assign(flat, { left: -hx, right: hx, top: hy, bottom: -hy }); flat.position.set(f.x, f.y, 100); flat.lookAt(f.x, f.y, 0); flat.updateProjectionMatrix(); st.cam = flat; world.fog.near = 1e4; world.fog.far = 1e5; }
      else { persp.aspect = a; persp.position.set(v.at.x + v.dist * Math.cos(v.pitch) * Math.sin(v.yaw), v.at.y + v.dist * Math.sin(v.pitch), v.at.z + v.dist * Math.cos(v.pitch) * Math.cos(v.yaw)); persp.lookAt(v.at); persp.updateProjectionMatrix(); st.cam = persp; world.fog.near = v.dist * 1.1; world.fog.far = v.dist * 3.2; }
      st.dirty = true;
    };
    st.apply = apply;
    st.goto = (to, ms) => { st.camRun = (st.camRun || 0) + 1; const run = st.camRun; const from = { ...st.view, at: st.view.at.clone() }; const set = (k) => { if (run !== st.camRun) return; st.view = { yaw: from.yaw + (to.yaw - from.yaw) * k, pitch: from.pitch + (to.pitch - from.pitch) * k, dist: from.dist + (to.dist - from.dist) * k, at: from.at.clone().lerp(to.at, k) }; apply(); }; if (!ms || instant()) return set(1); st.tweens.push({ t0: performance.now(), ms, f: set }); };
    /* the frame that just holds what is drawn, from a direction */
    st.fit = (yaw, pitch, pad = 1.0) => {
      const pts = []; world.updateMatrixWorld(true);
      world.traverseVisible((o) => { if (o.userData.corners) { o.userData.corners((q) => pts.push(q.applyMatrix4(o.matrixWorld))); return; } if (!o.geometry || !o.geometry.attributes.position || o.userData.bg) return; const p = o.geometry.attributes.position, s = Math.max(1, Math.floor(p.count / 400)); for (let i = 0; i < p.count; i += s) { const q = new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (isFinite(q.x + q.y + q.z)) pts.push(q); } });
      for (const l of st.labels) if (shown(l.g)) pts.push(l.p.clone());
      if (!pts.length) return { yaw, pitch, dist: 8, at: new T.Vector3() };
      const box = new T.Box3().setFromPoints(pts), at = box.getCenter(new T.Vector3());
      const f = new T.Vector3(-Math.cos(pitch) * Math.sin(yaw), -Math.sin(pitch), -Math.cos(pitch) * Math.cos(yaw)), r = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(r, f);
      const a = (host.clientWidth || 800) / (host.clientHeight || 460), ty = Math.tan(18 * Math.PI / 180), tx = ty * a; let d = 8;
      for (let it = 0; it < 6; it++) {           // centre what is seen, then pull the camera in until it just fits
        d = .3; for (const q of pts) { const v = q.clone().sub(at), z = v.dot(f); d = Math.max(d, Math.abs(v.dot(u)) / ty - z, Math.abs(v.dot(r)) / tx - z); }
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of pts) { const v = q.clone().sub(at), z = v.dot(f) + d; const x = v.dot(r) / z, y = v.dot(u) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        at.addScaledVector(r, (x0 + x1) / 2 * d).addScaledVector(u, (y0 + y1) / 2 * d);
      }
      return { yaw, pitch, dist: d * 1.1 * pad, at };
    };
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { if (st.flat) return; st.camRun = (st.camRun || 0) + 1; st.held = true; drag = { x: e.clientX, y: e.clientY, yaw: st.view.yaw, pitch: st.view.pitch }; canvas.setPointerCapture(e.pointerId); CW.hideTip(); });
    canvas.addEventListener('pointermove', (e) => { if (drag) { st.view.yaw = drag.yaw - (e.clientX - drag.x) * .008; st.view.pitch = Math.max(-1.45, Math.min(1.45, drag.pitch + (e.clientY - drag.y) * .006)); apply(); } else hover(e); });
    const up = () => { drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => CW.hideTip());
    canvas.addEventListener('click', (e) => { const hit = pick(e); if (hit) { e.taken = true; hit.on.click(hit); st.dirty = true; } });
    st.hits = [];
    const ray = new T.Raycaster(); ray.params.Points.threshold = .08;
    function pick(e) { const b = canvas.getBoundingClientRect(), v = new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(v, st.cam); let best = null; for (const h of st.hits) { if (!shown(h.obj)) continue; const r = ray.intersectObject(h.obj, true)[0]; if (r && (!best || r.distance < best.d)) best = { d: r.distance, i: r.instanceId ?? r.index, point: r.point, on: h.on }; } return best; }
    function hover(e) {
      const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let best = null;
      for (const p of st.picks) { if (!shown(p.obj)) continue; if (p.obj.isInstancedMesh) { ray.setFromCamera(new T.Vector2(mx / b.width * 2 - 1, 1 - my / b.height * 2), st.cam); const r = ray.intersectObject(p.obj)[0]; if (r && !best) best = { d: 0, p, i: r.instanceId }; continue; } const pos = p.obj.geometry.attributes.position, v = new T.Vector3();
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(p.obj.matrixWorld).project(st.cam); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * b.width - mx, (1 - v.y) / 2 * b.height - my); if (d < 11 && (!best || d < best.d - 1 || (d < best.d + 1 && v.z < best.z))) best = { d, z: v.z, p, i }; } }
      canvas.style.cursor = best || (st.hits.length && pick(e)) ? 'pointer' : st.flat ? 'default' : 'grab';
      if (best) CW.showTip(e, best.p.f(best.i)); else CW.hideTip();
    }
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    st.draw = (now, force) => {
      if (st.tweens.length) { st.tweens = st.tweens.filter((w) => { const k = Math.min(1, (now - w.t0) / w.ms); w.f(ease(Math.max(0, k)), Math.max(0, k)); if (k >= 1 && w.done) w.done(); return k < 1; }); st.dirty = true; }
      for (const l of st.loops) if (shown(l.g)) { l.f((now - l.t0) / 1000); st.dirty = true; }
      if (!force && (!st.dirty || !api.near(host))) return; st.dirty = false;
      const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
      const R = shared(), q = Math.min(3, (devicePixelRatio || 1) * Math.max(1, api.zoom())), W = Math.round(w * q), H = Math.round(h * q);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } R.setSize(W, H, false); for (const d of st.dots) d.m.size = st.flat ? d.size * H / (flat.top - flat.bottom) : d.size * 3.08;   // a point is as wide as it says, seen from a point in space or straight on
       R.render(world, st.cam); paper.clearRect(0, 0, W, H); paper.drawImage(R.domElement, 0, 0);
      const v = new T.Vector3();
      // words keep clear of the frame and of each other: earlier ones stay, later ones step aside
      const put = [], k = w < 520 ? .85 : 1;
      for (const l of st.labels) {
        const on = shown(l.g) && (!l.thing || shown(l.thing)); l.el.style.display = on ? '' : 'none'; if (l.line) { l.line.setAttribute('d', 'M0 0'); l.dot.style.display = 'none'; if (on) l.of(l.p); } if (!on) continue;
        v.copy(l.p).project(st.cam); l.el.style.visibility = v.z > 1 ? 'hidden' : ''; if (v.z > 1) continue;
        if (l.k !== k || !l.w) { l.el.style.fontSize = l.size * k + 'px'; l.k = k; l.w = l.el.offsetWidth / 2; l.h = l.el.offsetHeight / 2; }
        if (!l.w) continue;
        const x = Math.max(l.w + 6, Math.min(w - l.w - 6, (v.x + 1) / 2 * w + l.dx)), y0 = Math.max(l.h + 4, Math.min(h - l.h - 4, (1 - v.y) / 2 * h + l.dy));
        const hit = (y) => put.find((q) => Math.abs(q.x - x) < q.w + l.w + 2 && Math.abs(q.y - y) < q.h + l.h - 3);
        let y = y0; const near = hit(y0);
        if (near) { const free = []; for (const d of [-1, 1]) { let t = y0, q = near, n = 0; while (q && n++ < 4) { t = q.y + d * (q.h + l.h - 2); q = hit(t); } if (!q && t > l.h && t < h - l.h) free.push(t); } free.sort((a, b) => Math.abs(a - y0) - Math.abs(b - y0)); if (free.length && Math.abs(free[0] - y0) < l.h * 5) y = free[0]; }
        put.push({ x, y, w: l.w, h: l.h }); l.el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        if (l.line) { const px = (v.x + 1) / 2 * w, py = (1 - v.y) / 2 * h, c = 1 / Math.max(Math.abs(px - x) / (l.w + 6), Math.abs(py - y) / (l.h + 1), 1e-6); l.dot.style.display = ''; l.dot.setAttribute('cx', px.toFixed(1)); l.dot.setAttribute('cy', py.toFixed(1)); if (c < 1) l.line.setAttribute('d', `M${(x + (px - x) * c).toFixed(1)} ${(y + (py - y) * c).toFixed(1)}L${px.toFixed(1)} ${py.toFixed(1)}`); }
      }
    };
    const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; apply(); };
    st.size = size; new ResizeObserver(size).observe(host); size();
    const tick = (now) => { if (st.gone) return; if (host.clientWidth) st.draw(now); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    return st;
  }

  function pens3d(S, sc, st) {
    const g = new T.Group(); st.world.add(g); S.group = g; S.THREE = T; S.world = st.world;
    const V = (p) => p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2] || 0), touch = () => { st.dirty = true; };
    const wait = (ms, f) => new Promise((done) => { if (!ms || instant() || S.quick) { f(1, 1); touch(); return done(); } st.tweens.push({ t0: performance.now(), ms, f, done }); });
    const now = (f) => { f(1, 1); touch(); return Promise.resolve(); };   // boards from before asked for time; what they lead to is there at once
    const add = (o, k) => { g.add(o); touch(); return o; };
    S.on = (h, on) => { st.hits.push({ obj: h.obj || h, on: { ...on, click: (x) => { touched(sc, on.name); on.click && CW.soft(() => on.click(x)); } } }); return h; };
    S.tween = (ms, f) => now(f); S.loop = (f, n) => { if (S.still || n || instant()) { f(n || 1); return touch(); } st.loops.push({ g, f, f0: f, t0: performance.now() }); };
    S.cam = (yaw, pitch, pad) => { S._cam = { yaw, pitch, pad }; };
    S.flat = (x0, x1, y0, y1) => { st.flat = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }; st.apply(); };
    S.points = (n, at, o = {}) => {
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new T.Color();
      const put = (f) => { for (let i = 0; i < n; i++) { const p = f(i); pos[3 * i] = p[0]; pos[3 * i + 1] = p[1]; pos[3 * i + 2] = p[2] || 0; } };
      const paint = (f) => { for (let i = 0; i < n; i++) { c.set(hex(typeof f === 'function' ? f(i) : f)); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; } };
      put(at); paint(o.color || 'lilac');
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.PointsMaterial({ size: 1, map: dot(), vertexColors: true, transparent: true, opacity: o.opacity ?? .95, alphaTest: .02, depthWrite: (o.opacity ?? 1) > .8, sizeAttenuation: true });
      const obj = new T.Points(geo, m); obj.frustumCulled = false; add(obj); st.dots.push({ m, size: o.size || .06 });
      let run = 0; const up = () => { geo.attributes.position.needsUpdate = true; touch(); };
      const H = { obj, n, at: (i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], set(f) {
        const me = ++run, ms = S.quick ? 0 : CW.softness(); if (!ms) { put(f); up(); return H; }
        const a = pos.slice(); put(f); const b = pos.slice(); pos.set(a); wait(ms, (k) => { if (me !== run) return; for (let i = 0; i < pos.length; i++) pos[i] = a[i] + (b[i] - a[i]) * k; up(); }); return H; }, color(f) { paint(f); geo.attributes.color.needsUpdate = true; touch(); return H; }, opacity(v) { m.opacity = v; touch(); return H; },
        to(f) { H.set(f); return Promise.resolve(); },
        tip(f) { st.picks.push({ obj, f }); return H; } };
      return H;
    };
    S.line = (pts, o = {}) => {
      const r = (o.width || 2) * .006 * (o.scale || 1), mk = (p) => { const q = p.map(V); if (q.length < 2) return new T.BufferGeometry(); return new T.TubeGeometry(o.straight || q.length === 2 ? q.slice(1).reduce((path, b, i) => { path.add(new T.LineCurve3(q[i], b)); return path; }, new T.CurvePath()) : new T.CatmullRomCurve3(q), Math.min(600, Math.max(o.straight ? 240 : q.length === 2 ? 1 : 24, q.length * 3)), r, 6); };
      const m = new T.MeshBasicMaterial({ color: hex(o.color || 'white'), transparent: true, opacity: o.opacity ?? 1 }), obj = add(new T.Mesh(mk(pts), m)); obj.frustumCulled = false;
      return { obj, set(p) { obj.geometry.dispose(); obj.geometry = mk(p); touch(); return this; }, opacity(v) { m.opacity = v; touch(); return this; }, grow: () => Promise.resolve() };
    };
    S.arrow = (a, b, o = {}) => {
      const w = (o.width || 2) * .007 * (o.scale || 1), m = new T.MeshBasicMaterial({ color: hex(o.color || 'orange'), transparent: true, opacity: o.opacity ?? 1 }), G = new T.Group(), s = new T.Mesh(new T.CylinderGeometry(w, w, 1, 8), m), h = new T.Mesh(new T.ConeGeometry(w * 3.4, w * 9, 14), m); G.add(s, h); add(G);
      const set = (p, q) => { p = V(p); q = V(q); const d = q.clone().sub(p), L = d.length() || 1e-6, hl = Math.min(w * 9, L * .5); G.position.copy(p); G.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); s.scale.set(1, Math.max(1e-6, L - hl), 1); s.position.y = (L - hl) / 2; h.scale.setScalar(hl / (w * 9)); h.position.y = L - hl / 2; touch(); };
      set(a, b); return { obj: G, set(p, q) { set(p, q); return this; }, opacity(v) { m.opacity = v; touch(); return this; } };
    };
    S.surface = (f, o = {}) => {
      const [x0, x1] = o.xr || [-2, 2], [z0, z1] = o.zr || [-2, 2], n = o.n || 72, geo = new T.PlaneGeometry(1, 1, n, n), p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color();
      const put = (f) => { for (let i = 0; i < p.count; i++) { const u = (i % (n + 1)) / n, v = Math.floor(i / (n + 1)) / n, x = x0 + u * (x1 - x0), z = z0 + v * (z1 - z0), y = f(x, z); p.setXYZ(i, x, y, z); c.set(hex(typeof o.color === 'function' ? o.color(x, z, y) : o.color || 'dim')); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; } p.needsUpdate = true; if (geo.attributes.color) geo.attributes.color.needsUpdate = true; geo.computeVertexNormals(); touch(); };
      geo.setAttribute('color', new T.BufferAttribute(col, 3)); put(f);
      const obj = add(new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .05, side: T.DoubleSide, transparent: true, opacity: o.opacity ?? 1, depthWrite: (o.opacity ?? 1) > .7 }))); obj.frustumCulled = false;
      let grid = null; if (o.grid !== false) { const seg = []; const m = o.lines || 16; const draw = (f) => { seg.length = 0; for (let k = 0; k <= m; k++) for (let j = 0; j < n; j++) { const a = x0 + k / m * (x1 - x0), b0 = z0 + j / n * (z1 - z0), b1 = z0 + (j + 1) / n * (z1 - z0), e = z0 + k / m * (z1 - z0), d0 = x0 + j / n * (x1 - x0), d1 = x0 + (j + 1) / n * (x1 - x0); seg.push(a, f(a, b0) + .004, b0, a, f(a, b1) + .004, b1, d0, f(d0, e) + .004, e, d1, f(d1, e) + .004, e); } return new T.BufferAttribute(new Float32Array(seg), 3); };
        const gg = new T.BufferGeometry(); gg.setAttribute('position', draw(f)); grid = add(new T.LineSegments(gg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .13 }))); grid.frustumCulled = false; grid.userData.draw = draw; }
      return { obj, set(f) { put(f); if (grid) grid.geometry.setAttribute('position', grid.userData.draw(f)); touch(); return this; } };
    };
    S.cells = (n, f) => {
      const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: .55, metalness: .04 }), n), M = new T.Matrix4(), c = new T.Color(), bg = new T.Color(BG); m.frustumCulled = false;
      const flat = (h) => (...a) => { const v = h(...a) || {}, r = { ...v }; if (v.at) [r.x, r.y, r.z = 0] = v.at; if (v.size != null) [r.w, r.h, r.d] = Array.isArray(v.size) ? v.size : [v.size, v.size, v.size]; return r; };
      const K = flock(n, ['x', 'y', 'z', 'w', 'h', 'd'], { x: 0, y: 0, z: 0, w: .2, h: .2, d: .2 }, flat(f), wait, (now) => {
        now.forEach((q, i) => { const on = q.opacity > .004 ? 1 : 0; M.makeScale(q.w * on, q.h * on, q.d * on).setPosition(q.x, q.y, q.z); m.setMatrixAt(i, M); c.setRGB(...q.rgb).lerp(bg, 1 - Math.pow(Math.min(1, q.opacity), 1.6)); m.setColorAt(i, c); });
        m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.boundingSphere = null; touch();
      });
      m.userData.corners = (put) => { for (const q of K.goal()) if (q.opacity > .004) for (const [a, b, c] of [[1, 1, 1], [-1, -1, -1], [1, -1, 1], [-1, 1, -1]]) put(new T.Vector3(q.x + a * q.w / 2, q.y + b * q.h / 2, q.z + c * q.d / 2)); };
      add(m);
      /* the camera goes with what is being rearranged, once his hand rests, unless he is holding it */
      let due = 0;
      const follow = (ms) => { if (st.flat || !st.home) return; st.home = st.fit(st.home.yaw, st.home.pitch); if (!st.held) st.goto(st.home, S.quick || instant() ? 0 : ms); };
      const H = { obj: m, n, at: (i) => { const q = K.at(i); return [q.x, q.y, q.z]; }, set(h) { K.set(flat(h)); const ms = CW.softness(); clearTimeout(due); if (ms || S.quick) follow(ms * 3); else due = setTimeout(() => { if (!st.gone) follow(500); }, 300); return H; }, to(h) { H.set(h); return Promise.resolve(); }, tip(h) { st.picks.push({ obj: m, f: h }); return H; } };
      return H;
    };
    S.mesh = (geo, o = {}) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: hex(o.color || 'lilac'), roughness: .5, metalness: .05, transparent: true, opacity: o.opacity ?? 1, side: T.DoubleSide })); if (o.at) m.position.copy(V(o.at)); return add(m); };
    /* a name that stands beside a thing, with a hairline to a dot on it; the dot goes where the thing goes. [dx, dy]: how far from the dot, in pixels; at: the point of the thing, in its own measure */
    S.name = (thing, html, [dx, dy] = [60, -60], o = {}) => {
      const n = thing.obj || thing, box = new T.Box3(), own = o.at && typeof o.at !== 'function' ? V(o.at).clone() : null, L = S.label(html, [0, 0, 0], { dx, dy, size: o.size || 15 }), l = st.labels[st.labels.length - 1]; if (!st.lines) { st.lines = CW.el('svg', {}); st.lines.classList.add('st-lines'); st.layer.prepend(st.lines); }
      l.line = CW.el('path', { fill: 'none', stroke: C.ink, 'stroke-opacity': .45 }, st.lines); l.dot = CW.el('circle', { r: 2.1, fill: C.ink }, st.lines); l.of = (p) => { if (typeof o.at === 'function') return p.copy(V(o.at())); n.updateWorldMatrix(true, false); if (own) return p.copy(own).applyMatrix4(n.matrixWorld); box.setFromObject(n); return box.getCenter(p); }; l.thing = n; l.of(l.p); return L;
    };
    S.label = (html, at, o = {}) => { const el = document.createElement('div'); el.className = 'st-label'; if (window.KATEX_RENDER) html = KATEX_RENDER(html); el.innerHTML = html; el.style.color = hex(o.color || 'ink'); st.layer.appendChild(el); const l = { g, el, p: V(at).clone(), dx: o.dx || 0, dy: o.dy || 0, size: o.size || 14 }; st.labels.push(l); touch(); return { el, move(p) { l.p.copy(V(p)); touch(); return this; }, text(t) { el.innerHTML = window.KATEX_RENDER ? KATEX_RENDER(t) : t; l.w = 0; touch(); return this; } }; };
    return { show: (on) => { g.visible = on; touch(); } };
  }

  /* 2D scene: an endless sheet. Nobody says how large a picture is; its frame is measured from what is drawn, and the card takes that size.
     The svg's viewBox is the camera inside the frame. A board from before (S.size) keeps the frame it asked for. */
  const PAD = 10, LEAST = { w: 420, h: 150 };
  /* at work now: an outline that breathes where the thing is. It has no beginning, so nothing starts over when a control moves, and it is there in the agent's picture too */
  const alive = (n, v, c) => { if (!v === !n.classList.contains('alive') && (!v || n.getAttribute('stroke') === c)) return; n.classList.toggle('alive', !!v); if (v) { n.setAttribute('stroke', c); n.setAttribute('stroke-width', 2); } else { n.removeAttribute('stroke'); n.removeAttribute('stroke-width'); } };
  /* what is really to be seen of a drawing: hidden, faded and empty parts don't count */
  function extent(svg) {
    const base = svg.getCTM(); if (!base) return null; const back = base.inverse(), seen = new Map([[svg, true]]);
    const shown = (n) => { if (seen.has(n)) return seen.get(n); const s = n.style, off = s.display === 'none' || s.visibility === 'hidden' || n.getAttribute('display') === 'none' || n.getAttribute('visibility') === 'hidden' || +(s.opacity || n.getAttribute('opacity') || 1) < .02 || /^(defs|clipPath|mask|marker|symbol|linearGradient|radialGradient|pattern)$/.test(n.tagName); const r = !off && shown(n.parentNode); seen.set(n, r); return r; };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const n of svg.querySelectorAll('rect, circle, ellipse, line, path, polyline, polygon, text, image, use')) {
      if (n.tagName === 'rect' && (!(+n.getAttribute('width') > 0) || !(+n.getAttribute('height') > 0) || (n.hasAttribute('fill-opacity') && +n.getAttribute('fill-opacity') < .02))) continue;
      if (!shown(n)) continue; const b = n.getBBox(); if (!b.width && !b.height) continue;
      const m = back.multiply(n.getCTM()); for (const [x, y] of [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]) { const u = m.a * x + m.c * y + m.e, v = m.b * x + m.d * y + m.f; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    }
    return x1 < x0 ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const join = (a, b) => { if (!a || !b) return a || b; const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };
  function stage2d(sc) {
    const apart = sc.id.includes('~shot');   // raised out of sight, it is judged by itself, whatever the board is zoomed to
    const svg = sc.svg, host = svg.parentElement, st = { tweens: [], loops: [], detail: [], places: [], rooms: [], raf: 0, drawn: null, asked: false }; let F = { x: 0, y: 0, w: 860, h: 480 }, v = { ...F };
    const put = (n) => { const k = Math.min(1, Math.max(1 / 4096, n.w / F.w)), w = F.w * k, h = F.h * k; v = { w, h, x: Math.min(F.x + F.w - w, Math.max(F.x, n.x)), y: Math.min(F.y + F.h - h, Math.max(F.y, n.y)) }; svg.setAttribute('viewBox', `${v.x} ${v.y} ${w} ${h}`); for (const d of st.detail) { const at = d.k.place ? .6 * F.w / wide(d.k.place) : d.k, soft = d.k.place ? .3 : .15, o = Math.max(0, Math.min(1, (Math.max(1, apart ? 1 : api.zoom()) / k - at * (1 - soft)) / (at * soft || 1))); d.el.style.opacity = o; d.el.style.visibility = o ? '' : 'hidden'; d.el.style.pointerEvents = o < .5 ? 'none' : ''; } };
    const wide = (p) => Math.max(p.w, p.h * F.w / F.h) * 1.16;   // how much of the sheet is in view when he stands at a place
    const setFrame = (n) => { const home = v.w >= F.w - .5; F = n; host.style.aspectRatio = F.w + ' / ' + F.h; sc.root.style.setProperty('--fig', F.w + 'px'); sc.root.style.setProperty('--k', Math.min(1.8, Math.max(1, F.w / 1150, F.h / 720)).toFixed(2)); put(home ? F : v); };
    /* the frame holds everything that has been drawn so far; it grows, and never closes in on something that may come back */
    st.fit = (known) => {
      if (st.asked) return; const all = join(st.drawn, known || extent(svg)); if (!all) return; st.drawn = all;
      const w = Math.ceil(Math.max(LEAST.w, all.w + 2 * PAD)), h = Math.ceil(Math.max(LEAST.h, all.h + 2 * PAD)), n = { x: all.x - (w - all.w) / 2, y: all.y - (h - all.h) / 2, w, h };
      if (Math.abs(n.x - F.x) + Math.abs(n.y - F.y) + Math.abs(n.w - F.w) + Math.abs(n.h - F.h) > 4) setFrame(n);   // letters measure a hair differently when seen from close by; that is no reason to move everything
    };
    let due = 0; st.settle = () => { clearTimeout(due); due = setTimeout(() => { if (!st.gone && !st.tweens.length) st.fit(); }, 90); };
    const frame = (now) => { st.raf = 0; st.tweens = st.tweens.filter((w) => { const k = Math.min(1, (now - w.t0) / w.ms); w.f(ease(Math.max(0, k)), Math.max(0, k)); if (k >= 1 && w.done) w.done(); return k < 1; });
      for (const l of st.loops.slice()) { if (!l.on()) { l.t0 += now - (l.last || now); l.last = now; continue; } l.last = now; const t = (now - l.t0) / 1000; l.f(l.n ? Math.min(t, l.n) : t); if (l.n && t >= l.n) st.loops.splice(st.loops.indexOf(l), 1); }
      if (st.gone) return; if (st.tweens.length || st.loops.some((l) => l.on())) wake(); else st.settle(); };
    const wake = () => { if (!st.raf) st.raf = requestAnimationFrame(frame); };
    st.tween = (ms, f) => new Promise((done) => { if (!ms || instant()) { f(1, 1); return done(); } st.tweens.push({ t0: performance.now(), ms, f, done }); wake(); });
    st.loop = (f, n, on) => { if (instant()) return f(n || 0); st.loops.push({ f, n, on, t0: performance.now() }); wake(); };
    st.wake = wake; let run = 0; st.zoom = () => F.w / v.w;
    st.look = (x, y, w, h, ms = 700) => { const me = ++run, a = { ...v }; if (w == null) ({ x, y, w, h } = F); const W = Math.max(w, h * F.w / F.h), H = W * F.h / F.w, b = { x: x - (W - w) / 2, y: y - (H - h) / 2, w: W }; return st.tween(ms, (k) => { if (me !== run) return; put({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k }); }); };
    st.size = (w, h) => { if (h == null) [w, h] = [860, w]; st.asked = true; setFrame({ x: 0, y: 0, w, h }); };
    st.refresh = () => put(v);
    /* places: parts of the drawing he can go to. Everything is one sheet, so going there only moves the camera; the smallest place under the pointer is the one meant, and where he stands already leads back out */
    const inside = (p, q) => { if (p === q) return false; const d = Math.min(.5, q.w * .02); return p.x >= q.x - d && p.y >= q.y - d && p.x + p.w <= q.x + q.w + d && p.y + p.h <= q.y + q.h + d && p.w * p.h < q.w * q.h; };
    const small = (l) => l.reduce((a, p) => (!a || p.w * p.h < a.w * a.h ? p : a), null), above = (p) => small(st.places.filter((q) => inside(p, q))); st.above = above; st.within = inside;
    st.here = null; st.came = [];   // where he stood on the way in: a click back out goes there, so it takes as many clicks as going in did
    const way = document.createElement('nav'); way.className = 'way'; way.hidden = true;
    const trail = () => { const l = []; for (let p = st.here; p; p = above(p)) l.unshift(p); way.hidden = !l.length; way.replaceChildren(...[null, ...l].map((p) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = p ? p.name : 'Whole'; b.disabled = p === st.here; b.onclick = (e) => { e.stopPropagation(); st.go(p); }; return b; })); };
    /* rooms: what is inside of a place. He is in one while he stands there or deeper, and its own controls are out as long; everything keeps the state it was left in */
    const chain = (p) => { const l = []; for (; p; p = above(p)) l.push(p); return l; };
    const enter = (p) => {
      for (let r = p && p.host; r; r = r.host) r.put(r.cur);
      const l = chain(p), into = l.map((q) => q.room).filter(Boolean); for (const r of st.rooms) { const q = l.find((q) => q.room === r); if (q) r.put(q); r.near(!!q); }
      const own = into.find((r) => r.ctl.childElementCount); for (const c of sc.recs) c.ctl.hidden = !!own; for (const r of st.rooms) r.ctl.hidden = r !== own; CW.placeThumbs(true); st.wake(); if (api.onStand) api.onStand(sc.id, into.map((r) => r.name));
    };
    st.at = (e) => chain(under(e)).map((q) => q.room).filter(Boolean); st.stood = () => chain(st.here).map((q) => q.room).filter(Boolean);
    st.go = (p, ms = 900) => { st.came = p ? [...st.came, st.here].filter((q) => q && inside(p, q)) : []; st.here = p; CW.hideTip(); trail(); enter(p); if (!p) return st.look(undefined, 0, null, 0, ms); const W = wide(p), H = W * F.h / F.w; return st.look(p.x + p.w / 2 - W / 2, p.y + p.h / 2 - H / 2, W, H, ms); };
    const under = (e) => { const m = svg.getScreenCTM(); if (!m) return null; const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return small(st.places.filter((p) => p.on() && q.x >= p.x && q.x <= p.x + p.w && q.y >= p.y && q.y <= p.y + p.h)); };
    /* a click on the place where he stands, or outside of it, leads back to where he came in from; anything smaller or beside it leads there */
    const meant = (e) => { const p = under(e); return !p || p === st.here || (st.here && inside(st.here, p)) ? (st.here ? st.came[st.came.length - 1] || null : undefined) : p; };
    st.place = (p) => {
      if (!st.places.length) {
        host.appendChild(way);
        svg.addEventListener('click', (e) => { clearTimeout(st.due); if (e.taken || e.detail > 1) return; const p = meant(e); if (p === undefined) return; e.taken = true; const from = [st.here, st.came]; st.due = setTimeout(() => { st.before = { from, t: performance.now() }; st.go(p); touched(sc, p ? p.name : 'Whole'); }, 190); });   // it may be the first of two, which mean the picture as a whole
        svg.addEventListener('dblclick', (e) => { if (under(e) || st.here) e.stopPropagation(); });
      }
      st.places.push(p); return p;
    };
    return st;
  }
  let rooms = 0;
  function pens2d(S, sc, rec) {
    let host = null, g = sc.sheet || (sc.sheet = CW.el('g', {}, sc.svg)), st = sc.s2 || (sc.s2 = stage2d(sc)), svgOf = () => sc.svg; rec.on = true;   // a picture and the one it continues are one sheet: what is drawn later lies on top, whoever's function draws it
    Object.assign(S, { g, svg: sc.svg, look: (x, y, w, h, ms) => st.look(x, y, w, h, S.quick ? 0 : ms), tween: (ms, f) => { f(1, 1); return Promise.resolve(); }, loop: (f, n) => (S.still || n ? f(n || 1) : st.loop(f, 0, ((r) => () => rec.on && (!r || r.here) && api.near(sc.svg))(host))), size: (w, h) => st.size(w, h),
      place(name, x, y, w, h) {
        const r = host, own = { x, y, w, h }, at = () => (r ? r.toSheet(own) : own), p = st.place({ name: String(name), host: r, own, get x() { return at().x; }, get y() { return at().y; }, get w() { return at().w; }, get h() { return at().h; }, on: () => rec.on && (!r || r.here) });
        return { place: p, go: (ms) => st.go(p, S.quick ? 0 : ms) };
      },
      /* what is inside of these places, drawn once and at a size of its own, and set in with a little room around it. The real one is where he stands and answers there; the others show what it looks like from outside, without its words */
      inside(name, where, w, h, draw) {
        const at = [where].flat().map((p) => p && p.place); if (typeof draw !== 'function' || !(w > 0) || !(h > 0) || !at.length || at.some((p) => !p)) throw new Error("S.inside(name, places, w, h, () => { … }): places are what S.place returned, w and h the size it is drawn at");
        const taken = at.find((p) => p.room); if (taken) throw new Error(`"${taken.name}" already has something inside of it`); if (at.some((p) => p.host !== host)) throw new Error(`the places of "${name}" are not all in the same drawing`);
        const fit = ({ own: o }) => { const k = .95 * Math.min(o.w / w, o.h / h); return { k, x: o.x + (o.w - w * k) / 2, y: o.y + (o.h - h * k) / 2 }; }, set = (n, f) => n.setAttribute('transform', `translate(${f.x} ${f.y}) scale(${f.k})`);
        const id = 'inside-' + ++rooms, copy = CW.el('g', { id }, CW.el('defs', {}, g)), seen = at.map((p) => { const u = CW.el('use', { href: '#' + id, 'pointer-events': 'none' }, g); set(u, fit(p)); return u; }), frame = CW.el('g', { 'data-inside': name, class: 'inside far' }, g), ctl = document.createElement('div'); ctl.className = 'sc-ctl-step'; ctl.hidden = true; S.ctl.parentElement.appendChild(ctl);
        const r = { name: String(name), host, at, w, h, frame, ctl, seen, cur: null, here: false, shows: null,
          view: (F) => { const o = r.cur.own, k = fit(r.cur).k, W = Math.max(o.w, o.h * F.w / F.h) * 1.16 / k; return { w: W, h: W * F.h / F.w }; },   // how much of its own size he sees when he stands there
          toSheet: (o) => { const f = fit(r.cur), q = { x: f.x + o.x * f.k, y: f.y + o.y * f.k, w: o.w * f.k, h: o.h * f.k }; return r.host ? r.host.toSheet(q) : q; },
          put(p) { if (r.cur === p) return; if (r.cur) seen[at.indexOf(r.cur)].style.visibility = ''; r.cur = p; seen[at.indexOf(p)].style.visibility = 'hidden'; set(frame, fit(p)); },
          near(v) { if (r.here === v) return; r.here = v; frame.classList.toggle('far', !v); if (!v) r.show(); },
          show() { const c = [...frame.children].map((n) => n.cloneNode(true)), all = c.flatMap((n) => [n, ...n.querySelectorAll('*')]); for (const n of all) { for (const k of ['id', 'data-inside', 'data-names']) n.removeAttribute(k); n.classList.remove('fresh', 'alive', 'unit', 'away', 'far'); if (n.tagName === 'text' || 'flow' in n.dataset) n.remove(); } const l = c.filter((n) => n.tagName !== 'text' && !('flow' in n.dataset)), s = l.map((n) => n.outerHTML).join(''); if (s !== r.shows) { r.shows = s; copy.replaceChildren(...l); } } };
        const was = [host, g, S.ctl]; r.put(at[0]); for (const p of at) p.room = r; st.rooms.push(r); host = r; g = S.g = frame; S.ctl = ctl;
        try { draw(); } finally { [host, g, S.ctl] = was; S.g = g; r.show(); }
        rec.parts.set(r.name, () => [...seen, frame]);
      },
      /* a connection: a line with its head, that stands still, in its colour if it has one. on(true): something passes now, and light keeps running along it the way it goes; on(false): nothing does, and it steps back. Nothing travels across the picture, and it never begins anew */
      flow(pts, o = {}) {
        const G = CW.el('g', { fill: 'none', 'stroke-linejoin': 'round', 'data-flow': o.name || '' }, o.in || g), way = CW.el('path', { 'data-way': '', stroke: hex(o.track || 'gray'), 'stroke-width': 1.4, 'stroke-opacity': .5 }, G), head = CW.el('path', { fill: hex(o.track || 'gray'), 'fill-opacity': .8, d: 'M0,0L-8,-3.6L-8,3.6z' }, G),
          light = CW.el('g', { 'data-light': '', 'stroke-linecap': 'round', stroke: hex(o.color || 'lilac'), opacity: 0 }, G), beams = [[7, .16, 30], [2.4, .5, 30], [2.4, 1, 12]].map(([w, a, l]) => ({ l, p: CW.el('path', { 'stroke-width': w, 'stroke-opacity': a }, light) })), hand = CW.el('path', { stroke: '#000', 'stroke-opacity': 0, 'stroke-width': 18, 'pointer-events': 'stroke' }, G);
        let on = null, looping = false, asked = false; const room = host, show = () => { const own = asked || (on === null && o.color), c = hex(own ? o.color || 'lilac' : o.track || 'gray'); way.setAttribute('stroke', c); way.setAttribute('stroke-opacity', asked ? 1 : own ? .85 : .5); head.setAttribute('fill', c); };
        const put = (p) => {   // corners are rounded, as far as the way to the next one allows
          let d = `M${p[0]}`; for (let i = 1; i < p.length - 1; i++) { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, r = Math.min(10, u / 2, w / 2); d += `L${b[0] + (a[0] - b[0]) * r / u},${b[1] + (a[1] - b[1]) * r / u}Q${b}  ${b[0] + (c[0] - b[0]) * r / w},${b[1] + (c[1] - b[1]) * r / w}`; }
          const e = p[p.length - 1], f = p[p.length - 2]; d += `L${e}`; way.setAttribute('d', d); for (const b of beams) b.p.setAttribute('d', d); hand.setAttribute('d', d); head.setAttribute('transform', `translate(${e}) rotate(${Math.atan2(e[1] - f[1], e[0] - f[0]) * 180 / Math.PI})`); 
        };
        /* the light has a bright front and a tail; the clock is the picture's own, so two lines that meet run in step */
        put(pts); const EACH = 104, at = (t) => { for (const { l, p } of beams) { p.setAttribute('stroke-dasharray', `${l} ${EACH - l}`); p.setAttribute('stroke-dashoffset', l - (t * 62) % EACH); } };
        const H = { obj: G, light, set(p) { put(p); return H; }, ask(v) { asked = !!v; show(); return H; }, color(c) { o.color = c; light.setAttribute('stroke', hex(c)); show(); return H; }, run: () => Promise.resolve(),
          on(v = true) { on = !!v; show(); const lit = on && !S.still && !instant(); light.setAttribute('opacity', on && (lit || S.still) ? .8 : 0); if (on && S.still) at(1.2);   // at rest it shows its colour all the same
             if (lit && !looping) { looping = true; at(performance.now() / 1000); st.loop(() => at(performance.now() / 1000), 0, () => on && rec.on && (!room || room.here) && api.near(svgOf())); } else if (lit) st.wake(); return H; } };
        show(); return H;
      },
      /* things and what they come out of; the board finds the places, writes the names and lays the connections */
      /* a name for something drawn, by which the words can point at it; what `lay` places has one already */
      part(name, what) { rec.parts.set(String(name), what); return what; },
      lay(things, o = {}) {
        const r = REVELIO_LAY(things, o), flows = {}; for (const id in r.at) rec.parts.set(id, { ...r.at[id], type: r.type, room: host }); const names = CW.el('g', {}, g), many = (id) => [].concat(things[id].from || []).length > 1, say = (x, y, t, p) => CW.label(names, x, y, t, p); names.dataset.names = '';
        for (const l of r.lines) { flows[l.from + '>' + l.to] = S.flow(l.pts, { name: l.from + ' › ' + l.to }); if (l.by && !many(l.to)) { const n = l.pts.length, b = l.pts[n - 1], a = l.pts[n - 2]; if (Math.abs(a[0] - b[0]) < 1) say(b[0] + r.type * .5, (a[1] + b[1]) / 2 + r.type * .28, l.by, { size: r.type * .8, color: C.gray }); else say((a[0] + b[0]) / 2 - 4, b[1] - r.type * .5, l.by, { size: r.type * .8, anchor: 'middle', color: C.gray }); } }
        /* a thing says how it comes about, and so do the connections that bring it about: also the one into something fixed, which is only passed on the way there */
        const made = (id, n = 0) => things[id].tip || (n > 4 ? null : r.lines.filter((l) => !l.back && l.from === id).map((l) => made(l.to, n + 1)).find(Boolean)), into = (id) => r.lines.filter((l) => l.to === id && !l.back).map((l) => flows[l.from + '>' + l.to]);
        for (const l of r.lines) { const tip = l.back ? things[l.from].next : made(l.to); if (tip) S.tip(flows[l.from + '>' + l.to], tip); }
        for (const id in r.at) { const t = things[id], b = r.at[id]; if (t.name) { const n = say(b.x, b.y - r.type * .55, t.name, { size: r.type, color: t.gray ? C.gray : C.ink }); if (t.tip) S.tip(n, t.tip, (v) => into(id).forEach((f) => f.ask(v))); let x = b.x + n.getBBox().width + r.type * .5; const more = (w) => { x += say(x, b.y - r.type * .55, w, { size: r.type * .72, color: C.gray }).getBBox().width + r.type * .5; };
          if (t.by && many(id)) more(t.by); if (t.note) more(t.note); /* what is done with several at once belongs to none of the lines that bring them, but to what they become */ } }
        /* what comes back along a connection runs beside it */
        const backs = {}, back = (a, b, q = {}) => { const k = a + '>' + b, l = r.lines.find((l) => l.from === a && l.to === b); if (!l) throw new Error(`no connection from "${a}" to "${b}"`); if (!o.both) throw new Error('what comes back needs room beside the connections: S.lay(things,{both:true})'); return (backs[k] ??= S.flow(REVELIO_LAY.beside(l.pts, 13), { color: q.color || 'orange', name: b + ' › ' + a })); };
        return { ...r, back, flow: (a, b) => { const f = flows[a + '>' + b]; if (!f) throw new Error(`no connection from "${a}" to "${b}"`); return f; }, flows };
      },
      /* anything drawn answers when it is pointed at. `near(true)` as the pointer comes, `near(false)` as it goes: what belongs to it can light up meanwhile. A connection grows bright while it is asked about */
      tip(thing, say, near) {
        const n = thing.obj || thing; let in_ = false; if (n.dataset) n.dataset.tells = '1'; told.set(n, typeof say === 'function' ? say : () => say); if (n.tagName === 'text') n.classList.add('asks'); const come = (v) => { if (in_ === v) return; in_ = v; if (thing.ask) thing.ask(v); if (near) near(v); };
        n.addEventListener('pointermove', (e) => { const p = typeof say === 'function' ? say(e.target.dataset && e.target.dataset.i ? +e.target.dataset.i : undefined) : say; if (!p) { come(false); return CW.hideTip(); } come(true); CW.showTip(e, p); });
        n.addEventListener('pointerleave', () => { come(false); CW.hideTip(); }); return thing;
      },
      /* a name that stands beside the thing: a hairline leads from it to a dot on the very thing, and the dot stays there however the thing is moved, turned or made another size. `at` says where on it, in parts of its width and height, or is a function that says it in the drawing */
      name(thing, text, pos, o = {}) {
        const p = typeof thing === 'string' ? rec.parts.get(thing) : thing, all = () => (p && drawnOf(p)) || []; if (typeof thing === 'string' && !p) throw new Error(`no part is called "${thing}"`);
        const G = CW.el('g', { 'data-named': '' }, g), line = CW.el('path', { fill: 'none', stroke: C.ink, 'stroke-opacity': .45, 'stroke-width': 1 }, G), dot = CW.el('circle', { r: 2.1, fill: C.ink }, G), word = CW.label(G, 0, 0, text, { size: o.size || 15, anchor: 'middle', color: C.ink }), num = (v) => v.toFixed(1); let was = '';
        const put = () => {
          const n = all().find((q) => q.isConnected), home = G.getCTM(); if (!n || !home) return; let q = null, seen = 1; const b = n.getBBox(); if (typeof o.at === 'function') q = o.at(); else if (b.width || b.height) { const [fx, fy] = o.at || [.5, .5], z = new DOMPoint(b.x + b.width * fx, b.y + b.height * fy).matrixTransform(home.inverse().multiply(n.getCTM())); q = [z.x, z.y]; }
          for (let k = n; k && k !== sc.svg; k = k.parentNode) seen *= k.style.display === 'none' || k.getAttribute('display') === 'none' || k.getAttribute('visibility') === 'hidden' ? 0 : +(k.classList.contains('unit') ? k.style.getPropertyValue('--own') || 1 : k.style.opacity || k.getAttribute('opacity') || 1); if (!q) seen = 0;
          const [x, y] = typeof pos === 'function' ? pos(q) : pos, w = word.getBBox(), dx = x - (w.x + w.width / 2), dy = y - (w.y + w.height / 2), W = w.width / 2 + 6, H = w.height / 2 + 1, is = [seen, q, x, y, w.width].join(); if (is === was) return; was = is; G.setAttribute('opacity', num(seen)); if (!seen) return;
          word.setAttribute('transform', `translate(${num(dx)} ${num(dy)})`); dot.setAttribute('cx', num(q[0])); dot.setAttribute('cy', num(q[1])); const ux = q[0] - x, uy = q[1] - y, k = Math.min(1, 1 / Math.max(Math.abs(ux) / W, Math.abs(uy) / H, 1e-6)); line.setAttribute('d', k < 1 ? `M${num(x + ux * k)} ${num(y + uy * k)}L${num(q[0])} ${num(q[1])}` : 'M0 0');
        };
        if (!sc.names) { sc.names = new Set(); let due = 0; const eye = new MutationObserver(() => { if (!due) due = requestAnimationFrame(() => { due = 0; if (scenes[sc.id] !== sc) return eye.disconnect(); api.names(sc); eye.takeRecords(); }); }); eye.observe(sc.svg, { subtree: true, childList: true, attributes: true }); }
        sc.names.add(put); for (const n of all()) named.set(n, [...(named.get(n) || []), G]); put(); const say = () => { const n = all().find((q) => told.has(q)); return n ? told.get(n)() : null; }; word.addEventListener('pointerenter', () => { word.style.cursor = ''; }); S.tip(word, say); return { obj: G, put };
      },
      glow(thing, v = true) { { const n = thing.obj || thing, own = n.getAttribute('fill'); alive(n, v, own && own !== 'none' ? own : C.lilac); }; return thing; },
      detail(el, k = 2) { st.detail.push({ el, k }); el.style.transition = 'none'; st.refresh(); return el; },
      on(n, on) { const t = n.obj || n; t.style.cursor = 'pointer'; if (t.tagName === 'text') t.classList.add('asks'); t.addEventListener('click', (e) => { if (e.target.dataset && e.target.dataset.i) e.i = +e.target.dataset.i; e.taken = true; touched(sc, on.name); on.click && CW.soft(() => on.click(e)); }); return n; },
      cells(n, f) {
        const obj = CW.el('g', { 'data-cells': '' }, g), rs = Array.from({ length: n }, (_, i) => CW.el('rect', { 'data-i': i }, obj)), c = new T.Color(), seen = [];
        const K = flock(n, ['x', 'y', 'w', 'h'], { x: 0, y: 0, w: 16, h: 16 }, f, (ms, h) => st.tween(S.quick ? 0 : ms, h), (now) => now.forEach((q, i) => { if (seen[i] === q) return; seen[i] = q; const r = rs[i], w = Math.max(0, q.w), h = Math.max(0, q.h);
          r.setAttribute('x', q.x); r.setAttribute('y', q.y); r.setAttribute('width', w); r.setAttribute('height', h); r.setAttribute('rx', Math.min(2.5, w * .16, h * .16)); r.setAttribute('fill', c.setRGB(...q.rgb).getStyle()); r.setAttribute('fill-opacity', Math.max(0, q.opacity)); alive(r, q.live && q.opacity > .02, r.getAttribute('fill')); }));
        const H = { obj, n, at: (i) => { const q = K.at(i); return [q.x, q.y]; }, set(h) { K.set(h); return H; }, to(h) { K.set(h); return Promise.resolve(); }, tip(h) { obj.dataset.tells = '1'; told.set(obj, h); obj.addEventListener('pointermove', (e) => { const i = e.target.dataset.i; if (i) CW.showTip(e, h(+i)); else CW.hideTip(); }); obj.addEventListener('pointerleave', () => CW.hideTip()); return H; } };
        return H;
      } });
    S.W = 860; S.H = 480; 
  }
  const touched = (sc, name) => { if (api.onTouch) api.onTouch(sc.id, name); };

  function sceneOf(id) {
    if (scenes[id]) return scenes[id];
    const root = document.querySelector('[data-id="' + id + '"]'), sc = { id, root, kind: root.dataset.kind, recs: [], objs: {}, data: {} };
    if (sc.kind === '3d') sc.st = stage3d(sc); else sc.svg = root.querySelector('svg.sc-svg');
    return (scenes[id] = sc);
  }

  function open(root, id, kind, live) {
    root.dataset.id = id; root.dataset.kind = kind; const sc = sceneOf(id), i = sc.recs.length;
    const ctl = document.createElement('div'); ctl.className = 'sc-ctl-step'; root.querySelector('.sc-ctl').appendChild(ctl);
    const rec = { ctl, caption: '', enter: null, undo: null, parts: new Map() };
    const S = { ctl, data: sc.data, step: i, C, live, enter(f) { rec.enter = f; }, undo(f) { rec.undo = f; }, name(k, v) { sc.objs[k] = v; return v; }, get(k) { if (!(k in sc.objs)) throw new Error('no object named "' + k + '"'); return sc.objs[k]; } };
    if (kind === '3d') { const p = pens3d(S, sc, sc.st); rec.show = p.show; }
    else pens2d(S, sc, rec);
    sc.recs.push(rec);
    const frame = (ms) => { if (!sc.st) return; const c = S._cam || (i ? null : { yaw: .6, pitch: .38 }) || sc.cam; if (S._cam || !i) sc.cam = c; rec.view = sc.st.fit(c.yaw, c.pitch, c.pad); sc.st.home = rec.view; if (!sc.st.held) sc.st.goto(rec.view, ms); };
    return { sc, rec, S, i, frame };
  }
  api.open = open;
  api.names = (sc) => { if (sc && sc.names) for (const f of sc.names) f(); };   // where they belong now, not a frame later
  api.close = (uid) => { const sc = scenes[uid]; if (!sc) return; for (const st of [sc.st, sc.s2]) if (st) st.gone = true; if (sc.st) sc.st.world.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); delete scenes[uid]; };
  /* a png of a scene as it stands, a little wider than its frame so that what is cut off shows too */
  const LOOK = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'visibility', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'image-rendering'];
  const sheet = (w, h, W) => { const c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * h / w); const g = c.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, c.width, c.height); return [c, g]; };
  api.picture = async (uid, bare) => {   // bare: without anything written in it
    const sc = scenes[uid]; if (!sc) return null;
    if (sc.svg) {
      api.names(sc); const svg = sc.svg, copy = svg.cloneNode(true), styled = 'text, tspan, [data-flow], [class], [style], [fill*="var("], [stroke*="var("]', b = svg.viewBox.baseVal, m = 14, w = b.width + 2 * m, h = b.height + 2 * m;
      const from = svg.querySelectorAll(styled), to = copy.querySelectorAll(styled); from.forEach((n, i) => { const s = getComputedStyle(n); for (const k of LOOK) { const v = s.getPropertyValue(k); if (v && k !== 'visibility') to[i].style.setProperty(k, v); } }); if (bare) for (const n of copy.querySelectorAll('text, foreignObject, [data-named]')) n.remove();
      const [c, g] = sheet(w, h, Math.round(Math.min(2000, Math.max(1200, w * 1.55)))); copy.removeAttribute('class'); copy.removeAttribute('style'); for (const [k, v] of Object.entries({ xmlns: CW.NS, viewBox: `${b.x - m} ${b.y - m} ${w} ${h}`, width: c.width, height: c.height })) copy.setAttribute(k, v);
      const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('svg')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)); });
      g.drawImage(img, 0, 0); return c.toDataURL('image/png');
    }
    const st = sc.st, w = st.host.clientWidth, h = st.host.clientHeight; if (!w || !h) return null; st.apply(); st.draw(performance.now(), true);
    const W = 1400, [c, g] = sheet(w, h, W), k = W / w; g.drawImage(st.canvas, 0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = BG; g.shadowBlur = 6 * k;
    if (!bare) for (const l of st.labels) { const at = /translate\(([-\d.]+)px, ?([-\d.]+)px\)$/.exec(l.el.style.transform); if (!at || l.el.style.display === 'none' || l.el.style.visibility === 'hidden') continue;
      const s = getComputedStyle(l.el), math = l.el.querySelectorAll('.katex-mathml'); math.forEach((n) => n.remove()); g.font = `${parseFloat(s.fontSize) * k}px ${s.fontFamily}`; g.fillStyle = s.color; g.fillText(l.el.textContent, at[1] * k, at[2] * k); if (l.line && l.dot.style.display !== 'none') { const d = (l.line.getAttribute('d').match(/-?[\d.]+/g) || []).map((q) => q * k); g.save(); g.shadowBlur = 0; g.strokeStyle = C.ink; g.globalAlpha = .45; g.lineWidth = k; g.beginPath(); if (d.length > 3) { g.moveTo(d[0], d[1]); g.lineTo(d[2], d[3]); } g.stroke(); g.globalAlpha = 1; g.fillStyle = C.ink; g.beginPath(); g.arc(l.dot.getAttribute('cx') * k, l.dot.getAttribute('cy') * k, 2.1 * k, 0, 7); g.fill(); g.restore(); } }
    return c.toDataURL('image/png');
  };
  /* several pictures on one sheet, each with its name, so that a control can be seen in all its positions at one look */
  api.together = async (list) => {
    if (!list.length) return null; const all = await Promise.all(list.map(async ([png, name]) => { const i = new Image(); i.src = png; await i.decode(); return [i, name]; }));
    const cols = all.length > 1 ? 2 : 1, W = 900, H = Math.max(...all.map(([i]) => W * i.height / i.width)), HEAD = 40, GAP = 16, c = document.createElement('canvas'); c.width = cols * W + (cols - 1) * GAP; c.height = Math.ceil(all.length / cols) * (H + HEAD + GAP); const g = c.getContext('2d'); g.fillStyle = '#26272d'; g.fillRect(0, 0, c.width, c.height); g.font = '500 22px sans-serif'; g.textBaseline = 'middle';
    all.forEach(([i, name], n) => { const x = (n % cols) * (W + GAP), y = Math.floor(n / cols) * (H + HEAD + GAP); g.fillStyle = '#eef0f8'; g.fillText(name, x + 14, y + HEAD / 2, W - 28); g.drawImage(i, x, y + HEAD, W, W * i.height / i.width); });
    return c.toDataURL('image/png');
  };
  /* a part of a picture is a place with all that is drawn in it, or the drawn things themselves */
  const partsOf = (sc) => new Map(sc.recs.flatMap((r) => [...r.parts])), REACH = 6;
  const drawnOf = (p) => { const v = typeof p === 'function' ? p() : p; return v && typeof v.w === 'number' && !v.obj && !v.nodeType ? null : [v].flat().filter(Boolean).map((n) => n.obj || n).filter((n) => n.nodeType).flatMap((n) => [n, ...(named.get(n) || [])]); };
  const holds = (b, x, y) => x >= b.x - REACH && x <= b.x + b.w + REACH && y >= b.y - (b.type || 0) * 1.6 - REACH && y <= b.y + b.h + REACH;   // its name stands above it
  /* what stands written in a picture */
  /* the names a text holds, one by one: "$k_j = W^{UK} c_j$" is k_j, W^{UK} and c_j */
  const NAME = /\\?\p{L}+(?:[_^](?:\{[^{}]*\}|\\\p{L}+|[\p{L}\p{N}](?!\p{L})))*[\p{N}′']*/gu, namesIn = (n) => String(n.of || n.textContent).normalize('NFKC').replace(/\\(?:mathrm|mathbf|text|operatorname)\{([^{}]*)\}/g, '$1').replace(/\\(tilde|hat|bar|vec|dot)\{?(\p{L})\}?/gu, '$1$2').match(NAME) || [];
  /* all that is written in the picture: each label as a whole, and the symbols that stand inside of one */
  api.written = (uid) => { const sc = scenes[uid]; return new Set(sc && sc.svg ? [...sc.svg.querySelectorAll('text')].flatMap((n) => [n.textContent.trim(), ...namesIn(n).filter((t) => /[_^]/.test(t.replace(/\^\{?\\\p{L}+\}?/u, '')))]).filter(Boolean) : []); };
  api.parts = (uid) => { const sc = scenes[uid]; return new Set(sc && sc.svg ? partsOf(sc).keys() : []); };
  /* a picture taken apart as far as one part of it needs: a group that is only partly in it is opened, so that of many blocks drawn at once those that are meant stand out */
  const apart = (sc, name) => {
    const p = name === null ? null : partsOf(sc).get(name), own = p && drawnOf(p), v = typeof p === 'function' && !own ? p() : p, home = v && v.room ? v.room.frame : null, open = (n) => 'names' in n.dataset || 'inside' in n.dataset, roomOf = (n) => n.parentNode.closest('[data-inside]'), frame = v && !own && (home || sc.sheet).getCTM().inverse(), ways = new Map(), way = (n) => { if (n.transform && n.transform.baseVal.numberOfItems) return frame.multiply(n.getCTM()); const p = n.parentNode; if (!ways.has(p)) ways.set(p, frame.multiply(p.getCTM())); return ways.get(p); };
    const area = (n) => { const b = n.getBBox(), m = way(n), a = new DOMPoint(b.x, b.y).matrixTransform(m), z = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(m); return { x: Math.min(a.x, z.x), y: Math.min(a.y, z.y), w: Math.abs(z.x - a.x), h: Math.abs(z.y - a.y) }; };
    const partly = (n) => { if (own) return own.some((o) => o !== n && n.contains(o)) && !own.some((o) => o.contains(n)); if (roomOf(n) !== home) return false; const b = area(n), x = v.x + v.w, y = v.y + v.h, R = REACH; return b.x < x && b.x + b.w > v.x && b.y < y && b.y + b.h > v.y && (b.x < v.x - R || b.x + b.w > x + R || b.y < v.y - R || b.y + b.h > y + R); };
    const each = (n) => (open(n) || (v && n.tagName === 'g' && n.childElementCount && !('flow' in n.dataset) && partly(n)) ? [...n.children].flatMap(each) : [n]), all = [...sc.sheet.children].flatMap(each); if (!v) return { all, keep: null };
    const mine = own ? (n) => own.some((o) => o.contains(n)) : (n) => { if ('flow' in n.dataset && n.dataset.flow.includes(' › ')) return n.dataset.flow.endsWith(' › ' + name); if (roomOf(n) !== home) return false; const b = area(n), word = n.tagName === 'text'; return holds(v, b.x + (word ? 0 : b.w / 2), b.y + b.h / 2) && (word || (b.w <= 1.5 * v.w + 2 * REACH && b.h <= 1.5 * v.h + 2 * REACH)); };   // a frame around much more than this has its middle here by chance
    return { all, keep: all.map(mine) };
  };
  /* several parts at once: taken apart as far as any of them needs, and kept where one of them is */
  const together = (sc, names) => {
    const each = names.map((n) => apart(sc, n)); if (each.length < 2) return each[0] || { all: [], keep: null };
    const inner = new Set(each.flatMap((q) => q.all)), all = [...inner].filter((n) => ![...inner].some((o) => o !== n && n.contains(o))), of = (q) => new Set(q.all.filter((n, i) => q.keep[i])), kept = each.map(of); return { all, keep: all.map((n) => kept.some((k) => { for (let o = n; o && o !== sc.sheet; o = o.parentNode) if (k.has(o)) return true; return false; })) };
  };
  const SHAPES = 'rect, circle, ellipse, line, path, polyline, polygon, text, use, image', shows = (n, top) => (n.matches(SHAPES) ? [n] : [...n.querySelectorAll(SHAPES)]).some((q) => { if (q.tagName === 'text' ? !q.textContent.trim() : (q.getAttribute('fill') === 'none' || +(q.getAttribute('fill-opacity') ?? 1) < .04) && (!q.getAttribute('stroke') || +(q.getAttribute('stroke-opacity') ?? 1) < .04)) return false; let o = 1; for (let k = q; k && k !== top; k = k.parentNode) { if (k.getAttribute('display') === 'none' || k.style.display === 'none' || k.getAttribute('visibility') === 'hidden') return false; o *= +(k.style.opacity || k.getAttribute('opacity') || 1); } return o > .04; });
  /* which of these parts there is something to be seen of, now, and the names that are written there */
  api.seen = (uid, names) => { const sc = scenes[uid], l = new Map(); if (sc && sc.svg) for (const n of names) { if (!partsOf(sc).has(n)) continue; const { all, keep } = apart(sc, n), here = all.filter((q, i) => keep[i] && shows(q, sc.svg)); if (here.length) l.set(n, here.flatMap((q) => (q.tagName === 'text' ? [q] : [...q.querySelectorAll('text')]).flatMap(namesIn))); } return l; };
  api.shown = (uid, names) => [...api.seen(uid, names).keys()];
  /* what the picture itself says about a part when it is pointed at, so that a word can say it too. A part of many cells has an answer for each: only what holds for all of them is said of the whole. One line, no numbers: those are in the picture */
  api.says = (uid, name) => {
    const sc = scenes[uid]; if (!sc || !sc.svg || !partsOf(sc).has(name)) return null; const { all, keep } = apart(sc, name), here = all.filter((n, i) => keep[i] && shows(n, sc.svg)), l = [], cells = (n) => [...(n.dataset.i ? [n] : n.querySelectorAll('[data-i]'))].map((q) => +q.dataset.i);
    const hear = (n, of) => { for (const i of of.length ? [...new Set(of.filter((_, i) => !(i % Math.ceil(of.length / 60))).concat(of[of.length - 1]))] : [undefined]) { let q = null; try { q = told.get(n)(i); } catch (e) { /* it has nothing to say about this one */ } if (q && q.what) l.push(q); } };
    for (const n of here) { const own = [n, ...n.querySelectorAll('[data-tells]')].filter((q) => told.has(q)); if (own.length) for (const q of own) hear(q, cells(q)); else { let q = n.parentNode; while (q && q !== sc.svg && !told.has(q)) q = q.parentNode; if (q && told.has(q)) hear(q, cells(n)); } }
    if (!l.length) return null; const w = l.map((q) => String(q.what)); if (w.every((q) => q === w[0])) return w[0];
    /* "query of the new token, head 1", "… head 2": what they all begin with, as far as it is a phrase */
    let n = 0; while (w.every((q) => n < q.length && q[n] === w[0][n])) n++; const same = w[0].slice(0, n), cut = Math.max(...[...same.matchAll(/[,;:(]| of | for | \$/g)].map((m) => m.index), 0); return cut > 4 && (same.slice(0, cut).match(/\$/g) || []).length % 2 === 0 ? same.slice(0, cut) : null;
  };
  /* let some parts stand out: everything else steps back; none brings it all back, and so do parts of which nothing is to be seen just now. The picture goes on living meanwhile: what a control, an answer to the pointer or its own course changes in it is followed */
  const LIVES = { subtree: true, childList: true, characterData: true, attributeFilter: ['opacity', 'style', 'display', 'visibility', 'transform', 'd', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'width', 'height', 'points'] };
  const own = (n) => { const v = String(n.getAttribute('opacity') ?? 1); if (n.style.getPropertyValue('--own') !== v) n.style.setProperty('--own', v); };
  function aim(sc) {
    const names = sc.pointed.filter((n) => partsOf(sc).has(n)), { all, keep } = together(sc, names), plain = (n) => { n.classList.remove('unit'); n.style.removeProperty('--own'); }, before = sc.units || [];
    clearTimeout(sc.calm); if (!keep || !all.some((n, i) => keep[i] && shows(n, sc.svg))) { for (const n of before) n.classList.remove('away'); sc.calm = setTimeout(() => { before.forEach(plain); sc.units = null; if (sc.eyes) sc.eyes.takeRecords(); }, 240); return; }
    const now = new Set(all); for (const n of before) if (!now.has(n)) { n.classList.remove('away'); plain(n); } sc.units = all;
    all.forEach((n, i) => { own(n); n.classList.add('unit'); n.classList.toggle('away', !keep[i]); });
  }
  function watch(sc) {
    if (sc.eyes) return; let due = 0, cost = 0; const again = () => { due = 0; if (sc.eyes && sc.svg.isConnected) { const t = performance.now(); aim(sc); cost = performance.now() - t; sc.eyes.takeRecords(); } };
    sc.eyes = new MutationObserver((l) => { let other = false; for (const m of l) { if (m.attributeName === 'opacity' && m.target.classList.contains('unit')) own(m.target); if (m.type !== 'attributes' || !m.target.closest('[data-flow]') || /^(opacity|display|visibility)$/.test(m.attributeName)) other = true; } sc.eyes.takeRecords(); if (other && !due) due = setTimeout(again, Math.max(40, cost * 6)); }); sc.eyes.observe(sc.sheet, LIVES);
  }
  api.point = (uid, names) => { const sc = scenes[uid]; if (!sc || !sc.svg) return; sc.pointed = names; aim(sc); if (names.length) watch(sc); else if (sc.eyes) { sc.eyes.disconnect(); sc.eyes = null; } if (sc.eyes) sc.eyes.takeRecords(); };
  /* which of these parts are under the pointer: the smallest thing first, and whatever other name it has; then what a connection leads to, then the place */
  const sizeOf = (l) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const n of l) { const q = n.getBoundingClientRect(); if (!q.width && !q.height) continue; a = Math.min(a, q.left); b = Math.min(b, q.top); c = Math.max(c, q.right); d = Math.max(d, q.bottom); } return Math.max(0, c - a) * Math.max(0, d - b); };
  api.under = (uid, e, among) => {
    const sc = scenes[uid], m = sc && sc.svg && sc.svg.getScreenCTM(); if (!m) return []; const parts = [...partsOf(sc)].filter(([k]) => among.has(k)), on = parts.map(([k, p]) => [k, drawnOf(p)]).filter(([, l]) => l && l.some((n) => n.contains(e.target))).map(([k, l]) => [k, sizeOf(l)]);
    if (on.length) { const least = Math.min(...on.map((q) => q[1])); return on.filter((q) => q[1] <= least * 1.02 + 1).map((q) => q[0]); }
    const into = sc.s2.at(e).find((r) => !r.here && among.has(r.name)); if (into) return [into.name];
    const flow = e.target.closest('[data-flow]'), to = flow && flow.dataset.flow.split(' › ')[1]; if (to) return among.has(to) ? [to] : [];
    const at = parts.find(([, p]) => { if (drawnOf(p) || (p.room && !p.room.here)) return false; const q = new DOMPoint(e.clientX, e.clientY).matrixTransform((p.room ? p.room.frame.getScreenCTM() : m).inverse()); return holds(p, q.x, q.y); }); return at ? [at[0]] : [];
  };
  /* the frame of a scene: measured here, or known from before */
  api.fit = (uid, known) => { const sc = scenes[uid]; if (!sc || !sc.s2) return null; api.names(sc); sc.s2.fit(known); return sc.s2.asked ? null : sc.s2.drawn; };
  /* colours that are not the board's: neither one of its own nor one between two of them, or between one and the ground */
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), judged = new Map(), rgb = (c) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = c; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const foreign = (c) => {
    if (judged.has(c)) return judged.get(c); const solid = String(c).replace(/^(rgb|hsl)a?\(([^)]*)\)$/, (_, f, l) => `${f}(${l.split(/[,/]/).slice(0, 3).join()})`), q = rgb(solid), hues = ['lilac', 'orange', 'blue'].map((k) => rgb(C[k])), all = [...hues, rgb(BG)];
    const off = (a, b) => { const d = b.map((v, i) => v - a[i]), t = Math.max(0, Math.min(1, d.reduce((n, v, i) => n + v * (q[i] - a[i]), 0) / (d.reduce((n, v) => n + v * v, 0) || 1))); return Math.hypot(...a.map((v, i) => v + d[i] * t - q[i])); }, is = Math.max(...q) - Math.min(...q) > 24 && !hues.some((a) => all.some((b) => off(a, b) < 6)); judged.set(c, is); return is;
  };
  api.strange = (uid) => {
    const sc = scenes[uid], out = new Set(); if (!sc) return out; const see = (c) => { if (c && !/^(none|transparent|currentcolor|inherit|url|context|var)/i.test(c) && foreign(c)) out.add(c); };
    if (sc.svg) { for (const n of sc.svg.querySelectorAll('[fill], [stroke], [style], stop')) for (const k of ['fill', 'stroke', 'stop-color']) see(n.style.getPropertyValue(k) || n.getAttribute(k)); return out; }
    const c = new T.Color(); sc.st.world.traverse((o) => { const m = o.material, v = o.instanceColor || (m && m.vertexColors && o.geometry.attributes.color); if (v) for (let i = 0, k = Math.max(1, Math.floor(v.count / 200)); i < v.count; i += k) see('#' + c.setRGB(v.getX(i), v.getY(i), v.getZ(i)).getHexString()); else if (m) for (const q of [m].flat()) if (q.color) see('#' + q.color.getHexString()); }); return out;
  };
  /* the labels in it that are coloured, and how many there are, each name once: two things told apart by colour all through a picture are two; a bare number is none, it may wear what its block wears */
  api.tinted = (uid) => {
    const sc = scenes[uid]; if (!sc) return [[], 0]; const top = sc.svg || (sc.st && sc.st.layer), there = (n) => { for (; n && n !== top; n = n.parentNode) { const c = getComputedStyle(n); if (c.display === 'none' || +c.opacity < .02) return false; } return true; }, all = sc.svg ? [...sc.svg.querySelectorAll('text, foreignObject > *')] : sc.st ? sc.st.labels.map((l) => l.el) : [], words = all.filter((n) => /[^\d\s.,+−-]/.test(n.textContent) && there(n));
    const hue = (n) => { const s = getComputedStyle(n), q = rgb(n.tagName === 'text' ? s.fill : s.color); return Math.max(...q) - Math.min(...q) > 48; }; const names = (l) => [...new Set(l.map((n) => n.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)))]; return [names(words.filter(hue)), names(words).length];
  };
  /* what is plainly wrong with a drawing at rest, whatever it shows: words on words, a line through words or through a block, words too small for the window he sees it in */
  api.faults = (uid, room = null) => {   // of the whole, or of what is inside a place, seen from there: each is one picture, judged at its own size
    const sc = scenes[uid]; if (!sc || !sc.s2) return []; const svg = room ? room.frame : sc.svg, base = svg.getCTM(); if (!base) return []; const back = base.inverse(), whole = sc.s2.drawn || { w: 860, h: 480 }, F = room ? room.view(whole) : whole, out = [];
    if (room) { const b = svg.getBBox(), d = Math.max(room.w, room.h) * .01; if (b.x < -d || b.y < -d || b.x + b.width > room.w + d || b.y + b.height > room.h + d) out.push(`it reaches from (${Math.round(b.x)}, ${Math.round(b.y)}) to (${Math.round(b.x + b.width)}, ${Math.round(b.y + b.height)}), beyond its size of ${room.w} × ${room.h}`); }
    const seen = new Map([[svg, true]]), shown = (n) => { if (seen.has(n)) return seen.get(n); const s = n.style, r = !(s.display === 'none' || s.visibility === 'hidden' || n.getAttribute('display') === 'none' || n.getAttribute('visibility') === 'hidden' || +(s.opacity || n.getAttribute('opacity') || 1) < .02 || n.tagName === 'defs' || 'inside' in n.dataset) && shown(n.parentNode); seen.set(n, r); return r; };
    const box = (n) => { const b = n.getBBox(), m = back.multiply(n.getCTM()), a = new DOMPoint(b.x, b.y).matrixTransform(m), z = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(m); return { x: Math.min(a.x, z.x), y: Math.min(a.y, z.y), w: Math.abs(z.x - a.x), h: Math.abs(z.y - a.y), k: Math.hypot(m.a, m.b) }; };
    const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim() && shown(t)).map((t) => { const b = box(t), q = b.h * .22; return { ...b, n: t, y: b.y + q, h: b.h - 2 * q, t: t.textContent.trim().slice(0, 40), size: parseFloat(getComputedStyle(t).fontSize) * b.k }; });
    for (let i = 0; i < texts.length && out.length < 6; i++) for (let j = i + 1; j < texts.length; j++) { const a = texts[i], b = texts[j], w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 2 && h > 2 && w * h > .1 * Math.min(a.w * a.h, b.w * b.h)) out.push(`"${a.t}" and "${b.t}" stand on top of each other`); }
    if (out.length < 6) { let close = 0, such = null; for (let i = 0; i < texts.length; i++) for (let j = 0; j < texts.length; j++) { const a = texts[i], b = texts[j], gap = b.x - (a.x + a.w); if (i !== j && gap > -2 && gap < .27 * Math.min(a.size, b.size) && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > .6 * Math.min(a.h, b.h)) { close++; such = such || `"${a.t}" and "${b.t}"`; } } if (close) out.push(`words run into each other${close > 1 ? ` in ${close} places` : ''}, such as ${such}`); }
    /* black on the dark ground, as text is that was given no colour, or one there is not */
    const light = (n) => { const c = (getComputedStyle(n).fill.match(/[\d.]+/g) || []).map(Number); return c.length < 3 || c[3] === 0 ? null : (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255; }, black = texts.filter((t) => { const l = light(t.n); return l !== null && l < .16; });
    if (black.length) { const under = [...svg.querySelectorAll('rect, circle, ellipse, path, polygon')].filter((n) => shown(n) && +(n.getAttribute('fill-opacity') ?? 1) > .3 && light(n) > .25).map(box), lost = black.filter((t) => !under.some((b) => t.x + t.w / 2 > b.x && t.x + t.w / 2 < b.x + b.w && t.y + t.h / 2 > b.y && t.y + t.h / 2 < b.y + b.h)); if (lost.length) out.push(`${lost.length > 1 ? `${lost.length} texts` : 'a text'} can't be seen, black on the dark ground: "${lost[0].t}"`); }
    const cells = [...svg.querySelectorAll('[data-cells] rect')].filter((r) => +r.getAttribute('fill-opacity') > .03 && +r.getAttribute('width') > 1 && shown(r)).map(box);
    for (const p of svg.querySelectorAll('path[data-way]')) { if (!shown(p)) continue; const L = p.getTotalLength(), m = back.multiply(p.getCTM()); let word = null, block = 0; for (let s = 0; s <= L; s += 5) { const q = p.getPointAtLength(s).matrixTransform(m); word = word || texts.find((t) => q.x > t.x + 2 && q.x < t.x + t.w - 2 && q.y > t.y && q.y < t.y + t.h); if (s > 4 && s < L - 4 && cells.some((c) => q.x > c.x && q.x < c.x + c.w && q.y > c.y && q.y < c.y + c.h)) block++; } if (word) out.push(`a connection runs through "${word.t}"`); if (block > 2) out.push(`the connection that starts at ${[0, L].map((s) => { const q = p.getPointAtLength(s).matrixTransform(m); return `(${Math.round(q.x)}, ${Math.round(q.y)})`; }).join(' and ends at ')} runs through a block`); }
    const near = room ? 1 : sc.s2.zoom(), least = Math.max(F.w / 135, F.h / 70, 9) / near,   // measured from where the camera stands
       tiny = texts.filter((t) => t.size < least * .97); if (tiny.length) out.push(`${tiny.length} text${tiny.length > 1 ? 's' : ''} too small to read when the whole picture is in his window, such as "${tiny[0].t}": ${tiny[0].size.toFixed(near > 1.05 ? 1 : 0)} where at least ${near > 1.05 ? least.toFixed(1) : Math.ceil(least)} is needed`);
    /* connections that can't be told apart: two on one track, or a tangle. Those that leave or reach the same place the same way may share it */
    const laid = (n) => { const d = n.querySelector('[data-way]').getAttribute('d'), c = d.match(/-?[\d.]+/g).map(Number); return d.includes('Q') || Math.abs(c[0] - c[2]) < 1 || Math.abs(c[1] - c[3]) < 1; };   // straight and slanted: a mapping, where crossing can be the very thing to see
    const ways = [...svg.querySelectorAll('[data-flow]')].filter((n) => shown(n) && laid(n)).map((n) => { const p = n.querySelector('[data-way]'), L = p.getTotalLength(), m = back.multiply(p.getCTM()), q = []; for (let s = 0; s <= L; s += 6) { const c = p.getPointAtLength(s).matrixTransform(m); q.push([c.x, c.y]); } return { q, name: n.dataset.flow || (q.length ? `the one from (${q[0].map(Math.round)}) to (${q[q.length - 1].map(Math.round)})` : '') }; }).filter((w) => w.q.length > 2 && w.q.length < 900);
    const by = (a, b, d) => Math.abs(a[0] - b[0]) < d && Math.abs(a[1] - b[1]) < d, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let one = null, cross = 0, many = {};
    if (ways.length < 80) for (let i = 0; i < ways.length; i++) for (let j = i + 1; j < ways.length; j++) { const A = ways[i].q, B = ways[j].q, ends = by(A[0], B[0], 16) || by(A[A.length - 1], B[B.length - 1], 16); let same = 0, met = false;
      for (let k = 0; k + 1 < A.length; k++) { let on = false; for (let l = 0; l + 1 < B.length; l++) { if (!by(A[k], B[l], 14)) continue; if (Math.hypot(A[k][0] - B[l][0], A[k][1] - B[l][1]) < 4.5) on = true; if (!met && !ends && side(A[k], A[k + 1], B[l]) * side(A[k], A[k + 1], B[l + 1]) < 0 && side(B[l], B[l + 1], A[k]) * side(B[l], B[l + 1], A[k + 1]) < 0) met = true; } same += on ? 6 : 0; }
      if (!ends && same > 30) one = one || `"${ways[i].name}" and "${ways[j].name}" run on the same track`; if (met) { cross++; for (const w of [ways[i], ways[j]]) many[w.name] = (many[w.name] || 0) + 1; } }
    if (one) out.push(one); if (cross > 4) out.push(`the connections cross each other ${cross} times, most of all "${Object.entries(many).sort((a, b) => b[1] - a[1])[0][0]}": he can't follow them. What belongs together stands too far apart; the relation has to stay visible, so it is the places that have to change`);
    const mute = [...svg.querySelectorAll('[data-flow]')].filter((n) => !n.dataset.tells && shown(n)); if (mute.length) { const q = mute[0], w = q.querySelector('[data-way]'), a = w.getPointAtLength(0); out.push(`${mute.length > 1 ? mute.length + ' connections say' : 'a connection says'} nothing when he points at ${mute.length > 1 ? 'them, such as' : 'it:'} ${q.dataset.flow || `the one that starts at (${Math.round(a.x)}, ${Math.round(a.y)})`}`); }
    return [...new Set(out)].slice(0, 6);
  };
  /* what a picture shows, written down: the same picture gives the same text, however it was reached */
  api.reading = (uid) => {   // every thing that shows, with all that makes its look
    const sc = scenes[uid]; if (!sc || !sc.s2) return []; api.names(sc); const num = (v) => v.replace(/-?\d+\.\d+(e-?\d+)?/g, (x) => (+x).toFixed(1)), toSheet = sc.sheet.getCTM().inverse();
    return [...sc.svg.querySelectorAll('rect, circle, ellipse, line, path, polyline, polygon, text, use')].filter((n) => !n.closest('[data-light], defs')).map((n) => {
      const m = toSheet.multiply(n.getCTM()), is = {};   // where it is in the figure, whatever the frame shows of it
      let o = 1; for (let p = n; p && p !== sc.svg; p = p.parentNode) o *= +(p.style.opacity || p.getAttribute('opacity') || 1); if (o < .02 || +(n.getAttribute('fill-opacity') ?? 1) < .02 || (n.tagName === 'text' && !n.textContent.trim())) return null;
      for (const a of n.attributes) if (!/^(id|class|data-.*|opacity|clip-path|mask|filter)$/.test(a.name)) is[a.name] = num(a.value); is.place = num([m.a, m.b, m.c, m.d, m.e, m.f].map((v) => v.toFixed(2)).join()); is.opacity = o.toFixed(2); if (n.tagName === 'text') is.says = n.textContent;
      const b = n.getBBox(), c = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2).matrixTransform(m); return { n, is, key: n.tagName + JSON.stringify(Object.entries(is).sort()), name: n.tagName === 'text' ? `the text "${n.textContent.trim().slice(0, 40)}"` : `the ${n.tagName} at (${Math.round(c.x)}, ${Math.round(c.y)})` };
    }).filter(Boolean);
  };
  /* what is different between two readings of one figure, in words; nothing when they are the same */
  api.unlike = (was, now) => {
    const left = (a, b) => { const k = new Map(); for (const r of b) k.set(r.key, (k.get(r.key) || 0) + 1); return a.filter((r) => { const c = k.get(r.key) || 0; if (c) k.set(r.key, c - 1); return !c; }); }, gone = left(was, now), come = left(now, was), out = []; if (!gone.length && !come.length) return '';
    for (const g of gone) { const c = come.find((r) => r.n === g.n); out.push(c ? `${g.name} differs in ${[...new Set([...Object.keys(g.is), ...Object.keys(c.is)])].filter((k) => g.is[k] !== c.is[k]).map((k) => (k === 'says' ? `what it says, now "${c.is.says.trim().slice(0, 40)}"` : k)).join(', ')}` : `${g.name} is gone`); }
    for (const c of come) if (!gone.some((r) => r.n === c.n)) out.push(`${c.name} is new`);
    return out.slice(0, 3).join('; ') + (out.length > 3 ? `; and ${out.length - 3} more` : '');
  };
  /* the places of a scene that look different, each with its name: one for what is inside of many, and one of each kind (SM 0 stands for SM 1 too) of those with nothing of their own inside */
  api.places = (uid) => { const sc = scenes[uid], l = sc && sc.s2 ? sc.s2.places : [], kind = (p) => (p.room ? p.room.name : p.name.replace(/[\s#-]*\d+$/, '')); return l.filter((p, i) => l.findIndex((q) => q.room === p.room && kind(q) === kind(p)) === i).map((p) => ({ at: p, name: p.room ? p.room.name : p.name, room: p.room || null })); };
  api.stand = (uid, p) => scenes[uid].s2.go(p, 0);
  /* where he stands, in names from the outside in, and going back there in another drawing of the same thing; `into` leads into what is inside a place by its name */
  api.path = (uid) => { const st = scenes[uid] && scenes[uid].s2, l = []; for (let p = st && st.here; p; p = st.above(p)) l.unshift(p.name); return l; };
  /* the click before was the first of two: what it did in the picture is taken back */
  api.undo = (uid) => { const st = scenes[uid] && scenes[uid].s2, b = st && st.before; if (!st) return; clearTimeout(st.due); st.before = null; if (b && performance.now() - b.t < 600) { st.go(b.from[0], 300); st.came = b.from[1]; } };
  api.home = (uid) => { const st = scenes[uid] && scenes[uid].st; if (st && st.home && st.held) { st.held = false; st.goto(st.home, 500); } };   // a picture in space as it was first seen
  api.back = (uid, names, ms = 0) => { const st = scenes[uid] && scenes[uid].s2; if (!st) return; if (!names) { if (st.here) st.go(null, ms); return; } for (const n of names) { const p = st.places.find((p) => p.name === n && (!st.here || st.within(p, st.here))); if (!p) return; st.go(p, ms); } };
  api.into = (uid, name) => { const st = scenes[uid] && scenes[uid].s2, r = st && st.rooms.find((r) => r.name === name); if (!r) return; const l = []; for (let q = r; q; q = q.host) l.unshift(q.at.includes(st.here) ? st.here : q.at[0]); for (const [i, p] of l.entries()) st.go(p, i < l.length - 1 ? 0 : 900); };
  api.rooms = (uid) => { const sc = scenes[uid]; return sc && sc.s2 ? sc.s2.rooms : []; };
  api.settle = (uid) => { const sc = scenes[uid]; if (sc && sc.s2) sc.s2.settle(); else if (sc && sc.st) sc.st.dirty = true; };   // in space a handler may have moved a thing itself
  api.moved = () => { for (const k in scenes) { const sc = scenes[k]; if (sc.st) sc.st.dirty = true; if (sc.s2) { sc.s2.refresh(); sc.s2.wake(); } } };
  return api;
})();
