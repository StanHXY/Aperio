/* Aperio board runtime, second set of pens.
   A scene grows step by step. kind "3d": one THREE scene, lit, with an orbiting camera; kind "2d": one svg.
   Everything a step draws lives in its own group, so stepping back removes exactly what that step added. */
const APERIO = (() => {
  const scenes = {}, errors = [], T = window.THREE, api = { errors, scenes, onTouch: null, zoom: () => 1, near: () => true };
  const C = { lilac: '#b3a6ff', orange: '#ffa53d', blue: '#8fc7ff', white: '#e6e8f2', gray: '#8a8d99', ink: '#eef0f8', dim: '#4a4c58' };
  const hex = (c) => C[c] || c;
  const BG = '#0b0b0c';
  let gl = null; const shared = () => { if (!gl) { gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.setPixelRatio(1); } return gl; };
  const instant = () => !!window.CW_INSTANT || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  let dotTex = null;
  const dot = () => { if (dotTex) return dotTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(.72, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (dotTex = new T.CanvasTexture(c)); };

  function stage3d(sc) {
    const host = sc.root.querySelector('.stage'), canvas = document.createElement('canvas'); host.prepend(canvas);
    const layer = document.createElement('div'); layer.className = 'st-labels'; host.appendChild(layer);
    const paper = canvas.getContext('2d'), world = new T.Scene(); world.fog = new T.Fog(new T.Color(BG), 10, 60);
    world.add(new T.HemisphereLight(0xffffff, 0x20222c, 1.5)); const key = new T.DirectionalLight(0xffffff, 2.1); key.position.set(-4, 7, 6); world.add(key);
    const persp = new T.PerspectiveCamera(36, 1, .01, 1000), flat = new T.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
    const st = { host, canvas, layer, world, cam: persp, flat: null, home: null, view: { yaw: .6, pitch: .38, dist: 8, at: new T.Vector3() }, labels: [], loops: [], tweens: [], dirty: true, picks: [] };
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
      world.traverseVisible((o) => { if (!o.geometry || !o.geometry.attributes.position || o.userData.bg) return; const p = o.geometry.attributes.position, s = Math.max(1, Math.floor(p.count / 400)); for (let i = 0; i < p.count; i += s) { const q = new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (isFinite(q.x + q.y + q.z)) pts.push(q); } });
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
    canvas.addEventListener('dblclick', () => { st.held = false; if (st.home) st.goto(st.home, 500); });
    canvas.addEventListener('click', (e) => { const hit = pick(e); if (hit) { hit.on.click(hit); st.dirty = true; } });
    st.hits = [];
    const ray = new T.Raycaster(); ray.params.Points.threshold = .08;
    function pick(e) { const b = canvas.getBoundingClientRect(), v = new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(v, st.cam); let best = null; for (const h of st.hits) { if (!shown(h.obj)) continue; const r = ray.intersectObject(h.obj, true)[0]; if (r && (!best || r.distance < best.d)) best = { d: r.distance, i: r.index, point: r.point, on: h.on }; } return best; }
    function hover(e) {
      const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let best = null;
      for (const p of st.picks) { if (!shown(p.obj)) continue; const pos = p.obj.geometry.attributes.position, v = new T.Vector3();
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(p.obj.matrixWorld).project(st.cam); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * b.width - mx, (1 - v.y) / 2 * b.height - my); if (d < 11 && (!best || d < best.d - 1 || (d < best.d + 1 && v.z < best.z))) best = { d, z: v.z, p, i }; } }
      canvas.style.cursor = best || (st.hits.length && pick(e)) ? 'pointer' : st.flat ? 'default' : 'grab';
      if (best) CW.showTip(e, best.p.f(best.i)); else CW.hideTip();
    }
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    st.draw = (now) => {
      if (st.tweens.length) { st.tweens = st.tweens.filter((w) => { const k = Math.min(1, (now - w.t0) / w.ms); w.f(ease(Math.max(0, k))); if (k >= 1 && w.done) w.done(); return k < 1; }); st.dirty = true; }
      for (const l of st.loops) if (shown(l.g)) { l.f((now - l.t0) / 1000); st.dirty = true; }
      if (!st.dirty || !api.near(host)) return; st.dirty = false;
      const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
      const R = shared(), q = Math.min(3, (devicePixelRatio || 1) * Math.max(1, api.zoom())), W = Math.round(w * q), H = Math.round(h * q);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } R.setSize(W, H, false); R.render(world, st.cam); paper.clearRect(0, 0, W, H); paper.drawImage(R.domElement, 0, 0);
      const v = new T.Vector3();
      // words keep clear of the frame and of each other: earlier ones stay, later ones step aside
      const put = [], k = w < 520 ? .85 : 1;
      for (const l of st.labels) {
        const on = shown(l.g); l.el.style.display = on ? '' : 'none'; if (!on) continue;
        v.copy(l.p).project(st.cam); l.el.style.visibility = v.z > 1 ? 'hidden' : ''; if (v.z > 1) continue;
        if (l.k !== k || !l.w) { l.el.style.fontSize = l.size * k + 'px'; l.k = k; l.w = l.el.offsetWidth / 2; l.h = l.el.offsetHeight / 2; }
        if (!l.w) continue;
        const x = Math.max(l.w + 6, Math.min(w - l.w - 6, (v.x + 1) / 2 * w + l.dx)), y0 = Math.max(l.h + 4, Math.min(h - l.h - 4, (1 - v.y) / 2 * h + l.dy));
        const hit = (y) => put.find((q) => Math.abs(q.x - x) < q.w + l.w + 2 && Math.abs(q.y - y) < q.h + l.h - 3);
        let y = y0; const near = hit(y0);
        if (near) { const free = []; for (const d of [-1, 1]) { let t = y0, q = near, n = 0; while (q && n++ < 4) { t = q.y + d * (q.h + l.h - 2); q = hit(t); } if (!q && t > l.h && t < h - l.h) free.push(t); } free.sort((a, b) => Math.abs(a - y0) - Math.abs(b - y0)); if (free.length && Math.abs(free[0] - y0) < l.h * 5) y = free[0]; }
        put.push({ x, y, w: l.w, h: l.h }); l.el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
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
    const wait = (ms, f) => new Promise((done) => { if (!ms || instant() || S.quick) { f(1); touch(); return done(); } st.tweens.push({ t0: performance.now(), ms, f, done }); });
    const add = (o, k) => { g.add(o); touch(); return o; };
    S.on = (h, on) => { st.hits.push({ obj: h.obj || h, on: { ...on, click: (x) => { touched(sc, on.name); on.click && on.click(x); } } }); return h; };
    S.tween = wait; S.loop = (f, n) => { st.loops.push({ g, f: n ? (t) => { f(Math.min(t, n)); if (t >= n) st.loops = st.loops.filter((l) => l.f0 !== f); } : f, f0: f, t0: performance.now() - (S.quick && n ? n * 1000 : 0) }); if (instant()) f(n || 0); };
    S.cam = (yaw, pitch, pad) => { S._cam = { yaw, pitch, pad }; };
    S.flat = (x0, x1, y0, y1) => { st.flat = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }; st.apply(); };
    S.points = (n, at, o = {}) => {
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new T.Color();
      const put = (f) => { for (let i = 0; i < n; i++) { const p = f(i); pos[3 * i] = p[0]; pos[3 * i + 1] = p[1]; pos[3 * i + 2] = p[2] || 0; } };
      const paint = (f) => { for (let i = 0; i < n; i++) { c.set(hex(typeof f === 'function' ? f(i) : f)); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; } };
      put(at); paint(o.color || 'lilac');
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.PointsMaterial({ size: (o.size || .06) * 3.08, map: dot(), vertexColors: true, transparent: true, opacity: o.opacity ?? .95, alphaTest: .02, depthWrite: (o.opacity ?? 1) > .8, sizeAttenuation: true });
      const obj = new T.Points(geo, m); obj.frustumCulled = false; add(obj);
      const up = () => { geo.attributes.position.needsUpdate = true; touch(); };
      if (S.live) { const o1 = m.opacity; m.opacity = 0; H_fade(o1); }
      function H_fade(o1) { let own = true; st.tweens.push({ t0: performance.now(), ms: 500, f: (k) => { if (own) m.opacity = o1 * k; } }); geo.userData = { stop: () => { own = false; } }; }
      const H = { obj, n, at: (i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], set(f) { put(f); up(); return H; }, color(f) { paint(f); geo.attributes.color.needsUpdate = true; touch(); return H; }, opacity(v) { if (geo.userData.stop) geo.userData.stop(); m.opacity = v; touch(); return H; },
        to(f, ms = 900) { const a = pos.slice(), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p = f(i); b[3 * i] = p[0]; b[3 * i + 1] = p[1]; b[3 * i + 2] = p[2] || 0; } return wait(ms, (k) => { for (let i = 0; i < pos.length; i++) pos[i] = a[i] + (b[i] - a[i]) * k; up(); }); },
        tip(f) { st.picks.push({ obj, f }); return H; } };
      return H;
    };
    S.line = (pts, o = {}) => {
      const r = (o.width || 2) * .006 * (o.scale || 1), mk = (p) => { const q = p.map(V); if (q.length < 2) return new T.BufferGeometry(); return new T.TubeGeometry(o.straight || q.length === 2 ? q.slice(1).reduce((path, b, i) => { path.add(new T.LineCurve3(q[i], b)); return path; }, new T.CurvePath()) : new T.CatmullRomCurve3(q), Math.min(600, Math.max(o.straight ? 240 : q.length === 2 ? 1 : 24, q.length * 3)), r, 6); };
      const m = new T.MeshBasicMaterial({ color: hex(o.color || 'white'), transparent: true, opacity: o.opacity ?? 1 }), obj = add(new T.Mesh(mk(pts), m)); obj.frustumCulled = false;
      const cut = (k) => { const c = obj.geometry.index ? obj.geometry.index.count : 0; obj.geometry.setDrawRange(0, Math.floor(c * k / 36) * 36); touch(); };
      if (S.live) { obj.geometry.setDrawRange(0, 0); wait(600, cut).then(() => obj.geometry.setDrawRange(0, Infinity)); }
      return { obj, set(p) { obj.geometry.dispose(); obj.geometry = mk(p); touch(); return this; }, opacity(v) { m.opacity = v; touch(); return this; }, grow: (ms = 900) => wait(ms, cut).then(() => obj.geometry.setDrawRange(0, Infinity)) };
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
    S.mesh = (geo, o = {}) => { const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: hex(o.color || 'lilac'), roughness: .5, metalness: .05, transparent: true, opacity: o.opacity ?? 1, side: T.DoubleSide })); if (o.at) m.position.copy(V(o.at)); return add(m); };
    S.label = (html, at, o = {}) => { const el = document.createElement('div'); el.className = 'st-label'; if (window.KATEX_RENDER) html = KATEX_RENDER(html); el.innerHTML = html; el.style.color = hex(o.color || 'ink'); st.layer.appendChild(el); const l = { g, el, p: V(at).clone(), dx: o.dx || 0, dy: o.dy || 0, size: o.size || 14 }; st.labels.push(l); touch(); return { el, move(p) { l.p.copy(V(p)); touch(); return this; }, text(t) { el.innerHTML = window.KATEX_RENDER ? KATEX_RENDER(t) : t; l.w = 0; touch(); return this; } }; };
    return { show: (on) => { g.visible = on; touch(); } };
  }

  /* 2D scene: the svg's viewBox is the camera. Pinch or ⌘/Ctrl + wheel zooms, drag pans once zoomed in, double click goes back. */
  function stage2d(sc) {
    const svg = sc.svg, host = svg.parentElement, st = { tweens: [], loops: [], detail: [], raf: 0 }; sc.W = 860; sc.H = 480;
    let v = { x: 0, y: 0, w: sc.W, h: sc.H };
    const put = (n) => { const k = Math.min(1, Math.max(1 / 16, n.w / sc.W)); const w = sc.W * k, h = sc.H * k; v = { w, h, x: Math.min(sc.W - w, Math.max(0, n.x)), y: Math.min(sc.H - h, Math.max(0, n.y)) }; svg.setAttribute('viewBox', `${v.x} ${v.y} ${w} ${h}`); for (const d of st.detail) { const o = Math.max(0, Math.min(1, (Math.max(1, api.zoom()) / k - d.k * .85) / (d.k * .15 || 1))); d.el.style.opacity = o; d.el.style.pointerEvents = o < .5 ? 'none' : ''; } };
    const frame = (now) => { st.raf = 0; st.tweens = st.tweens.filter((w) => { const k = Math.min(1, (now - w.t0) / w.ms); w.f(ease(Math.max(0, k))); if (k >= 1 && w.done) w.done(); return k < 1; });
      for (const l of st.loops.slice()) { if (!l.on()) { l.t0 += now - (l.last || now); l.last = now; continue; } l.last = now; const t = (now - l.t0) / 1000; l.f(l.n ? Math.min(t, l.n) : t); if (l.n && t >= l.n) st.loops.splice(st.loops.indexOf(l), 1); }
      if (st.gone) return; if (st.tweens.length || st.loops.some((l) => l.on())) wake(); };
    const wake = () => { if (!st.raf) st.raf = requestAnimationFrame(frame); };
    st.tween = (ms, f) => new Promise((done) => { if (!ms || instant()) { f(1); return done(); } st.tweens.push({ t0: performance.now(), ms, f, done }); wake(); });
    st.loop = (f, n, on) => { if (instant()) return f(n || 0); st.loops.push({ f, n, on, t0: performance.now() }); wake(); };
    st.wake = wake; let run = 0; st.zoom = () => sc.W / v.w;
    st.look = (x, y, w, h, ms = 700) => { const me = ++run, a = { ...v }; if (w == null) { x = y = 0; w = sc.W; h = sc.H; } const W = Math.max(w, h * sc.W / sc.H), H = W * sc.H / sc.W, b = { x: x - (W - w) / 2, y: y - (H - h) / 2, w: W }; return st.tween(ms, (k) => { if (me !== run) return; put({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k }); }); };
    st.size = (H) => { sc.H = Math.max(200, Math.min(1200, H)); host.style.aspectRatio = sc.W + ' / ' + sc.H; put({ x: 0, y: 0, w: sc.W }); };
    st.refresh = () => put(v);
    return st;
  }
  function pens2d(S, sc, rec) {
    const g = CW.el('g', {}, sc.svg), st = sc.s2 || (sc.s2 = stage2d(sc)); rec.g = g; rec.on = true; rec.show = (on) => { rec.on = on; g.style.display = on ? '' : 'none'; if (on) st.wake(); };
    Object.assign(S, { g, svg: sc.svg, look: (x, y, w, h, ms) => st.look(x, y, w, h, S.quick ? 0 : ms), tween: (ms, f) => st.tween(S.quick ? 0 : ms, f), loop: (f, n) => (S.quick && n ? f(n) : st.loop(f, n, () => rec.on && api.near(sc.svg))), size: (h) => { st.size(h); S.H = sc.H; },
      detail(el, k = 2) { st.detail.push({ el, k }); el.style.transition = 'none'; st.refresh(); return el; },
      on(n, on) { n.style.cursor = 'pointer'; n.addEventListener('click', (e) => { touched(sc, on.name); on.click && on.click(e); }); return n; } });
    S.W = sc.W; S.H = sc.H; rec.drop = () => { rec.on = false; g.remove(); };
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
    const rec = { ctl, caption: '', enter: null, undo: null };
    const S = { ctl, data: sc.data, step: i, C, live, enter(f) { rec.enter = f; }, undo(f) { rec.undo = f; }, name(k, v) { sc.objs[k] = v; return v; }, get(k) { if (!(k in sc.objs)) throw new Error('no object named "' + k + '"'); return sc.objs[k]; } };
    if (kind === '3d') { const p = pens3d(S, sc, sc.st); rec.show = p.show; }
    else pens2d(S, sc, rec);
    sc.recs.push(rec);
    const frame = (ms) => { if (!sc.st) return; const c = S._cam || (i ? null : { yaw: .6, pitch: .38 }) || sc.cam; if (S._cam || !i) sc.cam = c; rec.view = sc.st.fit(c.yaw, c.pitch, c.pad); sc.st.home = rec.view; if (!sc.st.held) sc.st.goto(rec.view, ms); };
    return { sc, rec, S, i, frame, drop() { rec.show(false); if (rec.drop) rec.drop(); ctl.remove(); sc.recs.pop(); } };
  }
  api.open = open;
  api.close = (uid) => { const sc = scenes[uid]; if (!sc) return; for (const st of [sc.st, sc.s2]) if (st) st.gone = true; if (sc.st) sc.st.world.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); delete scenes[uid]; };
  api.moved = () => { for (const k in scenes) { const sc = scenes[k]; if (sc.st) sc.st.dirty = true; if (sc.s2) { sc.s2.refresh(); sc.s2.wake(); } } };
  return api;
})();
