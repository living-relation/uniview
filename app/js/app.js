/* UniView: lightweight 3D model + document viewer. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), TP = window.Topo, V = TP.V, T3 = THREE;
  const PKEY = 'uniview.prefs.v1';
  const prefs = { style: 'edges', proj: 'ortho', invert: false, units: 'auto', mmode: 'normal', marks: false, up: 'z', tan: 'dashed', theme: 'auto', unit: 'auto', pad: 'auto' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PKEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch (e) { } };
  const S = { files: [], cur: -1, model: null, sel: [], hover: null, measure: false, xray: false, move: false, diag: 100, touch: false, sideOpen: window.innerWidth >= 700 };
  const mq = matchMedia('(prefers-color-scheme: dark)'), rmq = matchMedia('(prefers-reduced-motion: reduce)');
  const isDark = () => prefs.theme === 'dark' || (prefs.theme === 'auto' && mq.matches);
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  /* ---------- icons ---------- */
  const HEX = { T: [12, 2.5], UR: [20.2, 7.25], LR: [20.2, 16.75], B: [12, 21.5], LL: [3.8, 16.75], UL: [3.8, 7.25], C: [12, 12] };
  const TRI = { T: [9.5, 3.5], UR: [20.5, 7], LR: [20.5, 17], B: [14.5, 21], LL: [3.5, 17.5], UL: [3.5, 7.5], C: [14.5, 11] };
  function cubeIcon(o) {
    const P = o.pts || HEX, p = a => a.map(k => P[k].join(',')).join(' '), sw = o.noEdge ? 0 : 1.3;
    const f = (ks, fill) => `<polygon points="${p(ks)}" fill="${fill || 'none'}" stroke="currentColor" stroke-width="${sw}" stroke-linejoin="round"/>`;
    let s = '<svg viewBox="0 0 24 24">' + f(['UL', 'T', 'UR', 'C'], o.top) + f(['UL', 'C', 'B', 'LL'], o.left) + f(['C', 'UR', 'LR', 'B'], o.right);
    if (o.back) s += ['T', 'LL', 'LR'].map(k => `<line x1="${P.C[0]}" y1="${P.C[1]}" x2="${P[k][0]}" y2="${P[k][1]}" stroke="currentColor" stroke-width="1" ${o.back === 'dash' ? 'stroke-dasharray="2 1.7"' : ''}/>`).join('');
    if (o.letter) { const c = { left: [7.9, 16.2], right: [16.1, 16.2], top: [12, 9.6] }[o.at]; s += `<text x="${c[0]}" y="${c[1]}" font-size="${o.letter.length > 1 ? 5.6 : 7}" font-weight="700" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif">${o.letter}</text>`; }
    return s + '</svg>';
  }
  const A = '#d85a30', G1 = '#e2dfd5', G2 = '#b3b0a6', G3 = '#8a877f';
  const VICON = { front: { left: A, letter: 'F', at: 'left' }, left: { left: A, letter: 'L', at: 'left' }, top: { top: A, letter: 'T', at: 'top' }, right: { right: A, letter: 'R', at: 'right' }, back: { right: A, letter: 'Bk', at: 'right' }, bottom: { top: A, letter: 'Bt', at: 'top' }, iso: { top: G1, left: G2, right: G3 }, trimetric: { pts: TRI, top: G1, left: G2, right: G3 } };
  const VNAME = { front: 'Front', back: 'Back', left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom', iso: 'Isometric', trimetric: 'Trimetric' };
  const SICON = { wire: { back: 'solid' }, hidden: { back: 'dash' }, hlr: {}, shaded: { top: G1, left: G2, right: G3, noEdge: 1 }, edges: { top: G1, left: G2, right: G3 } };
  const SNAME = { wire: 'Wireframe', hidden: 'Hidden lines visible', hlr: 'Hidden lines removed', shaded: 'Shaded', edges: 'Shaded with edges' };
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    open: svg('<path d="M3 7h6l2 2h10v10H3z"/>'), fit: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><rect x="9" y="9" width="6" height="6"/>'),
    ruler: svg('<g transform="rotate(-45 12 12)"><rect x="1.5" y="8" width="21" height="8" rx="1"/><path d="M5.5 8v3M9.5 8v4.5M13.5 8v3M17.5 8v4.5"/></g>'),
    marks: svg('<circle cx="12" cy="12" r="6"/><path d="M12 2v20M2 12h20" stroke-dasharray="5 2 1 2"/>'),
    set: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'),
    ortho: svg('<rect x="4" y="6" width="16" height="12"/><path d="M4 6l-2-2M20 6l2-2M4 18l-2 2M20 18l2 2" stroke-width="1"/>'), persp: svg('<path d="M3 4h18l-5 14H8z"/><path d="M12 4v14" stroke-width="1"/>')
  };

  /* ---------- three setup ---------- */
  const vp = $('#vp'); let W = 1, H = 1;
  /* built here, not in index.html, so an older model page gets it too when only its js files are renewed */
  const no3d = document.createElement('div'); no3d.id = 'no3d'; no3d.setAttribute('role', 'alert'); no3d.style.cssText = 'display:none;padding:10px 14px;background:var(--accent);color:#fff;font-size:14px;font-weight:600'; $('#main').before(no3d);
  const say3d = t => { no3d.textContent = t; no3d.style.display = t ? 'block' : 'none'; };
  let renderer;
  try {
    renderer = new T3.WebGLRenderer({ antialias: true, alpha: true });
    renderer.domElement.addEventListener('webglcontextlost', () => say3d('The 3D picture stopped, often because the device ran low on memory. If it does not come back, reload the page.'));
    renderer.domElement.addEventListener('webglcontextrestored', () => { say3d(''); need(); });
  } catch (e) { /* no WebGL: say so, and keep the buttons and documents working with a renderer that draws nothing */
    const no = () => { }; renderer = { domElement: document.createElement('canvas'), setPixelRatio: no, setSize: no, setViewport: no, setScissor: no, setScissorTest: no, clear: no, clearDepth: no, render: no };
    say3d('This browser or app could not start 3D, so models cannot be shown here. Try the page in Chrome. Documents still open.');
  }
  renderer.setPixelRatio(dpr); renderer.autoClear = false; vp.appendChild(renderer.domElement);
  const scene = new T3.Scene(), world = new T3.Group(); scene.add(world);
  const ocam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 10), pcam = new T3.PerspectiveCamera(32, 1, 0.1, 10); let cam = ocam;
  const rig = new T3.Group(); scene.add(rig); rig.add(new T3.AmbientLight(0xffffff, 0.62));
  [[0.45, 0.75, 1, 0.62], [-0.9, -0.2, 0.5, 0.22]].forEach(l => { const d = new T3.DirectionalLight(0xffffff, l[3]); d.position.set(l[0], l[1], l[2]); rig.add(d); rig.add(d.target); });
  const C = { q: new T3.Quaternion(), cx: 0, cy: 0, h: 100, pivot: new T3.Vector3() };
  const VS = `attribute vec3 other; uniform vec2 res; varying float vAxis; void main(){ vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.0); vec4 b=projectionMatrix*modelViewMatrix*vec4(other,1.0); vec2 d=(a.xy/a.w-b.xy/b.w)*res; vAxis=abs(d.x)>abs(d.y)?0.0:1.0; gl_Position=a; }`;
  const FS = `uniform vec3 color; uniform float dash; uniform float period; varying float vAxis; void main(){ float c=vAxis<0.5?gl_FragCoord.x:gl_FragCoord.y; if(mod(c,period)>dash) discard; gl_FragColor=vec4(color,1.0); }`;
  const dashMat = (color, dash, period, o) => new T3.ShaderMaterial(Object.assign({ uniforms: { color: { value: new T3.Color(color) }, res: { value: new T3.Vector2(1, 1) }, dash: { value: dash * dpr }, period: { value: period * dpr } }, vertexShader: VS, fragmentShader: FS }, o || {}));
  const M = {
    mask: new T3.MeshBasicMaterial({ colorWrite: false, side: T3.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    edge: new T3.LineBasicMaterial({ color: 0x1b1b1b }),
    hid: dashMat(0x888888, 4, 8, { depthFunc: T3.GreaterDepth, depthWrite: false }),
    sil: dashMat(0x1b1b1b, 7, 11), silHid: dashMat(0x888888, 3, 8, { depthFunc: T3.GreaterDepth, depthWrite: false }),
    mark: dashMat(0x2f7fe0, 9, 14, { depthTest: false }),
    hl: (strong) => new T3.MeshBasicMaterial({ color: 0xd85a30, transparent: true, opacity: strong ? 0.62 : 0.32, side: T3.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    fat: (color, w) => { const m = new T3.LineMaterial({ color, linewidth: w, depthTest: false, transparent: true }); m.resolution.set(W, H); fats.push(m); return m; }
  };
  const fats = []; const PALETTE = [0x9db7d1, 0xd6b38a, 0xa9c9a4, 0xc9a9c7, 0xd1cf9d, 0x9dd1cd, 0xd19d9d, 0xb0b0d8];

  /* ---------- camera ---------- */
  const _r = new T3.Vector3(), _u = new T3.Vector3(), _d = new T3.Vector3();
  function axes() { _r.set(1, 0, 0).applyQuaternion(C.q); _u.set(0, 1, 0).applyQuaternion(C.q); _d.set(0, 0, 1).applyQuaternion(C.q); }
  function applyCam() {
    axes(); const asp = W / H, persp = prefs.proj === 'persp', D = persp ? C.h / Math.tan(pcam.fov * Math.PI / 360) : S.diag * 10;
    cam = persp ? pcam : ocam;
    if (persp) { pcam.aspect = asp; pcam.near = Math.max(D - S.diag * 4, D * 0.02); pcam.far = D + S.diag * 8; }
    else { ocam.left = -C.h * asp; ocam.right = C.h * asp; ocam.top = C.h; ocam.bottom = -C.h; ocam.near = 0; ocam.far = S.diag * 20; }
    cam.position.copy(C.pivot).addScaledVector(_r, C.cx).addScaledVector(_u, C.cy).addScaledVector(_d, D); cam.quaternion.copy(C.q);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    rig.position.copy(cam.position); rig.quaternion.copy(C.q);
  }
  const VIEWS = { front: [[0, 0, 1], [0, 1, 0]], back: [[0, 0, -1], [0, 1, 0]], right: [[1, 0, 0], [0, 1, 0]], left: [[-1, 0, 0], [0, 1, 0]], top: [[0, 1, 0], [0, 0, -1]], bottom: [[0, -1, 0], [0, 0, 1]], trimetric: [[0.636, 0.362, 0.682], [0, 1, 0]], iso: [[1, 1, 1], [0, 1, 0]] };
  function quatFor(dir, up) { const m = new T3.Matrix4().lookAt(new T3.Vector3(dir[0], dir[1], dir[2]).normalize(), new T3.Vector3(), new T3.Vector3(up[0], up[1], up[2])); return new T3.Quaternion().setFromRotationMatrix(m); }
  const viewQ = n => quatFor(VIEWS[n][0], VIEWS[n][1]);
  const currentView = () => Object.keys(VIEWS).find(n => Math.abs(C.q.dot(viewQ(n))) > 0.99995) || null;
  let anim = 0;
  function goTo(qt, target) {
    cancelAnimationFrame(anim); const q0 = C.q.clone(), s0 = { cx: C.cx, cy: C.cy, h: C.h }, t0 = performance.now(), dur = rmq.matches ? 0 : 240;
    const step = now => { const k = dur ? Math.min(1, (now - t0) / dur) : 1, s = k * k * (3 - 2 * k); C.q.copy(q0).slerp(qt, s); if (target) { C.cx = s0.cx + (target.cx - s0.cx) * s; C.cy = s0.cy + (target.cy - s0.cy) * s; C.h = s0.h + (target.h - s0.h) * s; } draw(); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }
  function fitTarget(bodies, q) {
    const m = S.model; if (!m) return { cx: 0, cy: 0, h: 100 };
    const r = new T3.Vector3(1, 0, 0).applyQuaternion(q), u = new T3.Vector3(0, 1, 0).applyQuaternion(q), p = new T3.Vector3(); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    (bodies && bodies.length ? bodies : m.bodies.filter(b => b.visible)).forEach(b => { const [mn, mx] = b.tp.bbox; for (let i = 0; i < 8; i++) { p.set(i & 1 ? mx[0] : mn[0], i & 2 ? mx[1] : mn[1], i & 4 ? mx[2] : mn[2]).add(b.group.position); m.root.localToWorld(p).sub(C.pivot); const x = p.dot(r), y = p.dot(u); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    if (x0 === Infinity) return { cx: 0, cy: 0, h: C.h };
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, h: Math.max((y1 - y0) / 2, (x1 - x0) / 2 / (W / H), S.diag * 1e-4) * (prefs.proj === 'persp' ? 1.55 : 1.3) };
  }
  const fit = bodies => goTo(C.q.clone(), fitTarget(bodies, C.q));

  /* ---------- bodies ---------- */
  function lineGeo(segs) {
    const n = segs.length / 6, oth = new Float32Array(segs.length);
    for (let i = 0; i < n; i++) { oth.set(segs.subarray(i * 6 + 3, i * 6 + 6), i * 6); oth.set(segs.subarray(i * 6, i * 6 + 3), i * 6 + 3); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(segs, 3)); g.setAttribute('other', new T3.BufferAttribute(oth, 3)); return g;
  }
  function makeBody(part, i) {
    const tp = TP.buildTopo(part.pos, part.idx, part.triFace), g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.BufferAttribute(tp.cpos, 3)); g.setAttribute('normal', new T3.BufferAttribute(tp.cnorm, 3)); g.setIndex(new T3.BufferAttribute(tp.cidx, 1));
    const color = part.color != null ? part.color : PALETTE[i % PALETTE.length];
    const b = { name: part.name || 'Body ' + (i + 1), tp, color, visible: true, group: new T3.Group(), g: new Float32Array(tp.nC), silCap: 0, silKey: '' };
    b.mesh = new T3.Mesh(g, new T3.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05, side: T3.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    b.mask = new T3.Mesh(g, M.mask);
    const eg = lineGeo(tp.segs); b.edges = new T3.LineSegments(eg, M.edge); b.edgesH = new T3.LineSegments(eg, M.hid);
    b.silGeo = new T3.BufferGeometry(); b.sil = new T3.LineSegments(b.silGeo, M.sil); b.silH = new T3.LineSegments(b.silGeo, M.silHid);
    [b.mask, b.mesh, b.edges, b.sil, b.edgesH, b.silH].forEach((o, k) => { o.renderOrder = k; o.frustumCulled = false; b.group.add(o); });
    return b;
  }
  function updateSil(b, ortho, vx, vy, vz) {
    const tp = b.tp, cp = tp.cpos, cn = tp.cnorm, ci = tp.cidx, g = b.g, nC = tp.nC, T = tp.T, eps = ortho ? 1e-5 : 1e-5 * S.diag;
    if (ortho) for (let c = 0; c < nC; c++) g[c] = cn[c * 3] * vx + cn[c * 3 + 1] * vy + cn[c * 3 + 2] * vz - eps;
    else for (let c = 0; c < nC; c++) g[c] = cn[c * 3] * (vx - cp[c * 3]) + cn[c * 3 + 1] * (vy - cp[c * 3 + 1]) + cn[c * 3 + 2] * (vz - cp[c * 3 + 2]) - eps;
    let n = 0, pos = b.silPos, oth = b.silOth; const q = [0, 0, 0, 0, 0, 0];
    for (let t = 0; t < T; t++) {
      const i0 = ci[t * 3], i1 = ci[t * 3 + 1], i2 = ci[t * 3 + 2], g0 = g[i0], g1 = g[i1], g2 = g[i2], s = (g0 > 0) + (g1 > 0) + (g2 > 0);
      if (s === 0 || s === 3) continue;
      let k = 0;
      for (let e = 0; e < 3 && k < 6; e++) {
        const a = e === 0 ? i0 : e === 1 ? i1 : i2, c = e === 0 ? i1 : e === 1 ? i2 : i0, ga = g[a], gc = g[c];
        if ((ga > 0) === (gc > 0)) continue; const f = ga / (ga - gc);
        q[k++] = cp[a * 3] + (cp[c * 3] - cp[a * 3]) * f; q[k++] = cp[a * 3 + 1] + (cp[c * 3 + 1] - cp[a * 3 + 1]) * f; q[k++] = cp[a * 3 + 2] + (cp[c * 3 + 2] - cp[a * 3 + 2]) * f;
      }
      if (k < 6) continue;
      if (n >= b.silCap) {
        b.silCap = Math.max(4096, b.silCap * 2); const p2 = new Float32Array(b.silCap * 6), o2 = new Float32Array(b.silCap * 6); if (pos) { p2.set(pos); o2.set(oth); }
        pos = b.silPos = p2; oth = b.silOth = o2; b.silGeo.dispose(); b.silGeo.setAttribute('position', new T3.BufferAttribute(pos, 3)); b.silGeo.setAttribute('other', new T3.BufferAttribute(oth, 3));
      }
      const o = n * 6; pos[o] = q[0]; pos[o + 1] = q[1]; pos[o + 2] = q[2]; pos[o + 3] = q[3]; pos[o + 4] = q[4]; pos[o + 5] = q[5];
      oth[o] = q[3]; oth[o + 1] = q[4]; oth[o + 2] = q[5]; oth[o + 3] = q[0]; oth[o + 4] = q[1]; oth[o + 5] = q[2]; n++;
    }
    if (pos) { b.silGeo.attributes.position.needsUpdate = true; b.silGeo.attributes.other.needsUpdate = true; } b.silGeo.setDrawRange(0, n * 2);
  }
  function buildMarks(b) {
    const tp = b.tp, P = []; b.marks = [];
    const seg = (p, q) => P.push(p[0], p[1], p[2], q[0], q[1], q[2]);
    tp.edges.forEach(e => {
      if (e.kind !== 'circle') return; if (b.marks.some(k => V.dist(k.c, e.c) < 1e-6 * tp.diag && Math.abs(k.r - e.r) < 1e-6 * tp.diag)) { b.marks.push({ c: e.c, r: e.r, edge: e.id, dup: 1 }); return; }
      const t = Math.abs(e.n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], u = V.norm(V.cross(e.n, t)), v = V.cross(e.n, u), s = e.r * 1.2;
      seg(V.sub(e.c, V.mul(u, s)), V.add(e.c, V.mul(u, s))); seg(V.sub(e.c, V.mul(v, s)), V.add(e.c, V.mul(v, s))); b.marks.push({ c: e.c, r: e.r, edge: e.id });
    });
    if (tp.nF <= 20000) for (let f = 0; f < tp.nF; f++) { const fi = TP.faceInfo(tp, f); if (fi.kind !== 'cyl' || !fi.full) continue; const x = Math.max(fi.h * 0.15, fi.r * 0.35); seg(V.sub(fi.p0, V.mul(fi.d, x)), V.add(fi.p1, V.mul(fi.d, x))); }
    b.markObj = new T3.LineSegments(lineGeo(new Float32Array(P)), M.mark); b.markObj.renderOrder = 8; b.markObj.frustumCulled = false; b.group.add(b.markObj);
  }
  function applyStyle() {
    document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
    const s = prefs.style, dark = isDark(), fg = (s === 'edges') ? 0x1b1b1b : (dark ? 0xecebe6 : 0x1b1b1b), solid = prefs.tan === 'solid';
    M.edge.color.setHex(fg); M.sil.uniforms.color.value.setHex(fg); M.edge.depthTest = M.sil.depthTest = s !== 'wire';
    M.sil.uniforms.dash.value = solid ? 1e9 : 7 * dpr; M.silHid.uniforms.dash.value = 3 * dpr;
    if (S.model) S.model.bodies.forEach(b => {
      b.group.visible = b.visible; b.mesh.visible = s === 'shaded' || s === 'edges'; b.mask.visible = s === 'hidden' || s === 'hlr';
      b.edges.visible = s !== 'shaded'; b.edgesH.visible = s === 'hidden'; b.sil.visible = s !== 'shaded' && prefs.tan !== 'off'; b.silH.visible = s === 'hidden' && prefs.tan !== 'off';
      b.mesh.material.transparent = S.xray; b.mesh.material.opacity = S.xray ? 0.35 : 1; b.mesh.material.depthWrite = !S.xray; b.mesh.material.needsUpdate = true;
      if (prefs.marks && !b.markObj) buildMarks(b); if (b.markObj) b.markObj.visible = prefs.marks;
    });
    document.querySelectorAll('#gStyles button').forEach(x => x.classList.toggle('on', x.dataset.s === s));
    $('#bMarks').classList.toggle('on', prefs.marks); $('#bMeasure').classList.toggle('on', S.measure);
    $('#bProj').innerHTML = (prefs.proj === 'persp' ? ICON.persp + 'Perspective' : ICON.ortho + 'Orthographic');
    need();
  }

  /* ---------- view cube ---------- */
  let CUBE = 230; const CM = 8, CH = 2.45, CS = 0.8, triMats = [];
  const cScene = new T3.Scene(), cCam = new T3.OrthographicCamera(-CH, CH, CH, -CH, 0.1, 50), triad = new T3.Group(); cScene.add(triad);
  function faceTex(label) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#eceae3'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#8f8d86'; x.lineWidth = 5; x.strokeRect(2, 2, 124, 124);
    x.fillStyle = '#2a2926'; x.font = 'bold 31px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 64, 66);
    return new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(c) });
  }
  const cubeMesh = new T3.Mesh(new T3.BoxGeometry(CS * 2, CS * 2, CS * 2), ['RIGHT', 'LEFT', 'TOP', 'BOTTOM', 'FRONT', 'BACK'].map(faceTex)); cScene.add(cubeMesh);
  cScene.add(new T3.LineSegments(new T3.EdgesGeometry(cubeMesh.geometry), new T3.LineBasicMaterial({ color: 0x55544f })));
  const cubeHL = new T3.Mesh(new T3.BoxGeometry(1, 1, 1), new T3.MeshBasicMaterial({ color: 0xd85a30, transparent: true, opacity: 0.85, depthTest: false })); cubeHL.visible = false; cubeHL.renderOrder = 5; cScene.add(cubeHL);
  [[1, 0, 0, '#e5483c', 'X'], [0, 1, 0, '#2fa84a', 'Y'], [0, 0, 1, '#3b7ddd', 'Z']].forEach(a => {
    const d = new T3.Vector3(a[0], a[1], a[2]), g = new T3.LineSegmentsGeometry(); g.setPositions([0, 0, 0, d.x * CS * 3.1, d.y * CS * 3.1, d.z * CS * 3.1]);
    const mat = new T3.LineMaterial({ color: new T3.Color(a[3]).getHex(), linewidth: 3.5 }); mat.resolution.set(CUBE, CUBE); triMats.push(mat); const ln = new T3.LineSegments2(g, mat); ln.renderOrder = 6; triad.add(ln);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = a[3]; x.font = 'bold 50px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(a[4], 32, 35);
    const sp = new T3.Sprite(new T3.SpriteMaterial({ map: new T3.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(0.62, 0.62, 1); sp.position.copy(d).multiplyScalar(CS * 3.5); sp.renderOrder = 7; triad.add(sp);
  });
  let cubeHover = null;
  function drawCube() {
    cCam.position.copy(_d).multiplyScalar(10); cCam.quaternion.copy(C.q); cCam.updateMatrixWorld();
    triad.quaternion.copy(world.quaternion); triad.position.set(-CS, -CS, -CS).applyQuaternion(world.quaternion);
    const x = W - CUBE - CM, y = H - CUBE - CM;
    renderer.setScissorTest(true); renderer.setScissor(x, y, CUBE, CUBE); renderer.setViewport(x, y, CUBE, CUBE); renderer.clearDepth(); renderer.render(cScene, cCam);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  }
  function cubePick(mx, my) {
    const x = mx - (W - CUBE - CM), y = my - CM; if (x < 0 || y < 0 || x > CUBE || y > CUBE) return null;
    const rr = new T3.Raycaster(); rr.setFromCamera(new T3.Vector2(x / CUBE * 2 - 1, 1 - y / CUBE * 2), cCam); const hit = rr.intersectObject(cubeMesh, false)[0]; if (!hit) return null;
    const p = hit.point.clone().multiplyScalar(1 / CS), s = v => Math.abs(v) > 0.6 ? Math.sign(v) : 0, d = [s(p.x), s(p.y), s(p.z)];
    return d[0] || d[1] || d[2] ? d : null;
  }
  function setCubeHover(d) {
    const k = d ? d.join() : ''; if (k === (cubeHover ? cubeHover.join() : '')) return; cubeHover = d; cubeHL.visible = !!d;
    if (d) { cubeHL.position.set(d[0] * CS * 0.8, d[1] * CS * 0.8, d[2] * CS * 0.8); cubeHL.scale.set(d[0] ? CS * 0.42 : CS * 1.2, d[1] ? CS * 0.42 : CS * 1.2, d[2] ? CS * 0.42 : CS * 1.2); }
    need();
  }
  const cubeView = d => goTo(quatFor(d, d[0] === 0 && d[2] === 0 ? (d[1] > 0 ? [0, 0, -1] : [0, 0, 1]) : [0, 1, 0]));

  /* ---------- draw ---------- */
  let pending = false; function need() { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; draw(); }); } }
  const labels = []; const _v = new T3.Vector3(), _iq = new T3.Quaternion();
  function draw() {
    applyCam(); const m = S.model, s = prefs.style;
    if (m && s !== 'shaded' && prefs.tan !== 'off') {
      const ortho = prefs.proj !== 'persp'; _iq.copy(world.quaternion).invert();
      if (ortho) _v.copy(_d).applyQuaternion(_iq); else world.worldToLocal(_v.copy(cam.position));
      m.bodies.forEach(b => { if (!b.visible) return; const x = ortho ? _v.x : _v.x - b.group.position.x, y = ortho ? _v.y : _v.y - b.group.position.y, z = ortho ? _v.z : _v.z - b.group.position.z, key = ortho + '|' + x + '|' + y + '|' + z; if (key !== b.silKey) { b.silKey = key; updateSil(b, ortho, x, y, z); } });
    }
    renderer.setViewport(0, 0, W, H); renderer.clear(); renderer.render(scene, cam); drawCube();
    for (const l of labels) {
      const at = p => { _v.set(p[0], p[1], p[2]); m.root.localToWorld(_v).project(cam); return [(_v.x * 0.5 + 0.5) * W, (0.5 - _v.y * 0.5) * H]; }; let [x, y] = at(l.p.toArray());
      /* the value sits on its line, but a line too short to show past it gets the value just above */
      if (l.seg) { const a = at(l.seg[0]), b = at(l.seg[1]), dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); if (dx < l.el.offsetWidth + 16 && dy < l.el.offsetHeight + 16) y -= dy / 2 + l.el.offsetHeight / 2 + 10; }
      l.el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
    }
  }
  function resize() {
    W = Math.max(1, vp.clientWidth); H = Math.max(1, vp.clientHeight); renderer.setSize(W, H);
    [M.hid, M.sil, M.silHid, M.mark].forEach(x => x.uniforms.res.value.set(W, H)); fats.forEach(x => x.resolution.set(W, H)); CUBE = W < 700 ? 150 : 230; triMats.forEach(x => x.resolution.set(CUBE, CUBE)); placePad(); draw();
  }

  /* ---------- picking ---------- */
  const ray = new T3.Raycaster(), ndc = new T3.Vector2(), _m = new T3.Matrix4(), _mv = new T3.Matrix4();
  function pickAt(mx, my, k) {
    k = k || 1;
    const m = S.model; if (!m) return null; applyCam(); world.updateMatrixWorld(true);
    ndc.set(mx / W * 2 - 1, 1 - my / H * 2); ray.setFromCamera(ndc, cam);
    const vis = m.bodies.filter(b => b.visible), h = ray.intersectObjects(vis.map(b => b.mesh), false)[0], through = prefs.style === 'wire' || S.xray;
    let zHit = Infinity; if (h && !through) zHit = -h.point.clone().applyMatrix4(cam.matrixWorldInverse).z;
    const tol = m.diag * 0.004; let bv = null, be = null; const o = [0, 0, 0];
    for (const b of vis) {
      const tp = b.tp, w = tp.wpos, off = b.group.position; _mv.multiplyMatrices(cam.matrixWorldInverse, b.group.matrixWorld); _m.multiplyMatrices(cam.projectionMatrix, _mv); const e = _m.elements, v = _mv.elements;
      const pr = (x, y, z) => { const ww = e[3] * x + e[7] * y + e[11] * z + e[15]; if (ww <= 0) return false; o[0] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / ww * 0.5 + 0.5) * W; o[1] = (0.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / ww * 0.5) * H; o[2] = -(v[2] * x + v[6] * y + v[10] * z + v[14]); return true; };
      for (const wv of tp.verts) { const x = w[wv * 3], y = w[wv * 3 + 1], z = w[wv * 3 + 2]; if (!pr(x, y, z)) continue; const d = Math.hypot(o[0] - mx, o[1] - my); if (d < 9 * k && o[2] <= zHit + tol && (!bv || d < bv.d)) bv = { d, b, type: 'vertex', id: wv, pick: [x + off.x, y + off.y, z + off.z] }; }
      if (prefs.marks && b.marks) for (const mk of b.marks) { if (!pr(mk.c[0], mk.c[1], mk.c[2])) continue; const d = Math.hypot(o[0] - mx, o[1] - my); if (d < 9 * k && (!bv || d < bv.d)) bv = { d, b, type: 'edge', id: mk.edge, pick: [mk.c[0] + off.x, mk.c[1] + off.y, mk.c[2] + off.z] }; }
      const sg = tp.segs, se = tp.segEdge;
      for (let i = 0; i < tp.nE; i++) {
        if (se[i] < 0) continue; const j = i * 6; if (!pr(sg[j], sg[j + 1], sg[j + 2])) continue; const ax = o[0], ay = o[1], az = o[2]; if (!pr(sg[j + 3], sg[j + 4], sg[j + 5])) continue;
        const dx = o[0] - ax, dy = o[1] - ay, l2 = dx * dx + dy * dy, t = l2 > 0 ? Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / l2)) : 0, d = Math.hypot(mx - ax - t * dx, my - ay - t * dy);
        if (d < 6.5 * k && az + (o[2] - az) * t <= zHit + tol && (!be || d < be.d)) be = { d, b, type: 'edge', id: se[i], pick: [sg[j] + (sg[j + 3] - sg[j]) * t + off.x, sg[j + 1] + (sg[j + 4] - sg[j + 1]) * t + off.y, sg[j + 2] + (sg[j + 5] - sg[j + 2]) * t + off.z] };
      }
    }
    let ent = bv || be;
    if (!ent && h) { const b = vis.find(x => x.mesh === h.object), p = m.root.worldToLocal(h.point.clone()); ent = { b, type: 'face', id: b.tp.triFace[h.faceIndex], pick: [p.x, p.y, p.z] }; }
    if (ent) ent.key = m.bodies.indexOf(ent.b) + ':' + ent.type + ':' + ent.id;
    return ent;
  }
  function hl(ent, strong) {
    const b = ent.b, tp = b.tp; let o;
    if (ent.type === 'face') { const ft = tp.faceTris.subarray(tp.faceStart[ent.id], tp.faceStart[ent.id + 1]), ia = new Uint32Array(ft.length * 3); for (let i = 0; i < ft.length; i++) ia.set(tp.cidx.subarray(ft[i] * 3, ft[i] * 3 + 3), i * 3); const g = new T3.BufferGeometry(); g.setAttribute('position', b.mesh.geometry.attributes.position); g.setIndex(new T3.BufferAttribute(ia, 1)); o = new T3.Mesh(g, M.hl(strong));
      const bd = strong ? TP.faceBorder(tp, ent.id) : []; if (bd.length) { const lg = new T3.LineSegmentsGeometry(); lg.setPositions(bd); const ln = new T3.LineSegments2(lg, M.fat(0xd85a30, 3)); ln.renderOrder = 9; ln.frustumCulled = false; o.add(ln); } }
    else if (ent.type === 'body') o = new T3.Mesh(b.mesh.geometry, M.hl(false));
    else if (ent.type === 'edge') { const e = tp.edges[ent.id], n = e.pts.length / 3, a = []; for (let i = 0; i < n - 1 + (e.closed ? 1 : 0); i++) { const j = (i + 1) % n; a.push(e.pts[i * 3], e.pts[i * 3 + 1], e.pts[i * 3 + 2], e.pts[j * 3], e.pts[j * 3 + 1], e.pts[j * 3 + 2]); } const g = new T3.LineSegmentsGeometry(); g.setPositions(a); o = new T3.LineSegments2(g, M.fat(0xd85a30, strong ? 4.5 : 3)); }
    else { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array([tp.wpos[ent.id * 3], tp.wpos[ent.id * 3 + 1], tp.wpos[ent.id * 3 + 2]]), 3)); o = new T3.Points(g, new T3.PointsMaterial({ color: 0xd85a30, size: (strong ? 12 : 9) * dpr, sizeAttenuation: false, depthTest: false })); }
    o.renderOrder = 9; o.frustumCulled = false; b.group.add(o); return o;
  }
  const drop = o => { if (o && o.parent) o.parent.remove(o); };
  let hoverHL = null, selHL = [], mObjs = [], mLines = [];
  const isSel = e => S.sel.findIndex(x => x.key === e.key);
  function setHover(ent) {
    if ((ent ? ent.key : '') === (S.hover ? S.hover.key : '')) return; S.hover = ent; drop(hoverHL); hoverHL = ent && isSel(ent) < 0 ? hl(ent, false) : null; status(); need();
  }
  function refreshSel() { selHL.forEach(drop); selHL = S.sel.map(e => hl(e, true)); drop(hoverHL); hoverHL = null; S.hover = null; renderSide(); renderMeasure(); status(); need(); }
  const KIND = { vertex: 'Point', edge: 'Edge', face: 'Face', body: 'Body' };
  function describe(e) { if (e.type === 'body') return 'Body: ' + e.b.name; if (e.type === 'vertex') return 'Vertex'; return TP.singleInfo(e.b.tp, e).title; }
  function status() {
    const m = S.model, f = S.files[S.cur]; let t = '';
    if (m) { const tris = m.bodies.reduce((a, b) => a + b.tp.T, 0); t = (S.hover ? describe(S.hover) + ' · ' : '') + f.name + ' · ' + m.bodies.length + (m.bodies.length > 1 ? ' bodies' : ' body') + ' · ' + tris.toLocaleString() + ' triangles · units: ' + fileUnit(); }
    else if (f && f.doc) t = f.name + (f.doc.info ? ' · ' + f.doc.info : '');
    $('#status').textContent = t;
  }

  /* ---------- units + measure ---------- */
  const UF = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 };
  const fileUnit = () => prefs.unit !== 'auto' ? prefs.unit : (S.model ? S.model.unit : 'mm');
  const dispUnits = () => prefs.units === 'auto' ? (fileUnit() === 'in' ? 'in' : 'mm') : prefs.units;
  const num = (x, d) => Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  function fmt(v, t) {
    if (t === 'ang') return [num(v, 2) + '°'];
    const p = t === 'area' ? 2 : t === 'vol' ? 3 : 1, mm = v * Math.pow(UF[fileUnit()], p), inch = mm / Math.pow(25.4, p), sfx = p === 1 ? '' : p === 2 ? '²' : '³';
    const a = num(mm, p === 1 ? 3 : 2) + ' mm' + sfx, b = num(inch, 4) + ' in' + sfx, d = dispUnits();
    return d === 'mm' ? [a] : d === 'in' ? [b] : fileUnit() === 'in' ? [b, a] : [a, b];
  }
  const cell = f => f[0] + (f[1] ? '<small>' + f[1] + '</small>' : '');
  let copyText = '';
  function renderMeasure() {
    mObjs.forEach(drop); mObjs = []; labels.forEach(l => l.el.remove()); labels.length = 0; copyText = ''; mLines = [];
    $('#mp').style.display = S.measure && S.model ? 'block' : 'none'; placePad(); if (!S.measure || !S.model) return;
    document.querySelectorAll('#mUnits button').forEach(b => b.classList.toggle('on', b.dataset.v === dispUnits()));
    document.querySelectorAll('#mMode button').forEach(b => b.classList.toggle('on', b.dataset.v === prefs.mmode));
    const sel = S.sel, m = S.model, segs = [], exts = []; let html = '';
    const rows = rs => '<table>' + rs.map(r => { const f = fmt(r.v, r.t); copyText += r.name + ': ' + f.join(' / ') + '\n'; return `<tr><td>${r.name}</td><td>${cell(f)}</td></tr>`; }).join('') + '</table>';
    const title = t => { copyText += t + '\n'; return `<div class="t">${t}</div>`; };
    const label = (p, f, seg) => { const el = document.createElement('div'); el.className = 'lbl'; el.innerHTML = cell(f); $('#labels').appendChild(el); labels.push({ el, p: new T3.Vector3(p[0], p[1], p[2]), seg }); };
    const G = e => TP.geomOf(e.b.tp, e, e.b.group.position.toArray());
    if (!sel.length) html = '<div class="m">Click a face, an edge or a corner point. Pick 2 or 3 things to measure between them. Click a body name to measure the whole body.</div>';
    else if (sel.length === 1) {
      const e = sel[0];
      if (e.type === 'body') { const tp = e.b.tp, [mn, mx] = tp.bbox; html = title('Body: ' + e.b.name) + rows([{ name: 'Volume', v: tp.volume, t: 'vol' }, { name: 'Surface area', v: tp.area, t: 'area' }, { name: 'Size X', v: mx[0] - mn[0], t: 'len' }, { name: 'Size Y', v: mx[1] - mn[1], t: 'len' }, { name: 'Size Z', v: mx[2] - mn[2], t: 'len' }]) + (tp.closed ? '' : '<div class="m">This body has open edges, so the volume is a rough number.</div>'); }
      else { const info = TP.singleInfo(e.b.tp, e); html = title(info.title) + (info.rows.length ? rows(info.rows) : '<div class="m">Pick a second item to measure a distance.</div>'); const sg = TP.singleSeg(e.b.tp, e, e.b.group.position.toArray()); if (sg) segs.push(sg); if (info.rows.length) label(sg ? V.mul(V.add(sg[0], sg[1]), 0.5) : e.pick, fmt(info.rows[0].v, info.rows[0].t), sg); }
    } else {
      const vs = sel.filter(e => e.type === 'vertex'), ed = sel.find(e => e.type === 'edge'); let done = false;
      if (sel.length === 3 && vs.length === 2 && ed && vs[0].b === ed.b && vs[1].b === ed.b) {
        const L = TP.pathAlong(ed.b.tp, ed.b.tp.edges[ed.id], vs[0].id, vs[1].id);
        if (L !== null) { const a = vs[0].pick, b = vs[1].pick; html = title('Along the edge') + rows([{ name: 'Path length', v: L, t: 'len' }, { name: 'Straight line', v: V.dist(a, b), t: 'len' }]); segs.push([a, b]); label(V.mul(V.add(a, b), 0.5), fmt(L, 'len'), [a, b]); done = true; }
      }
      if (!done) (sel.length === 2 ? [[0, 1]] : [[0, 1], [1, 2], [0, 2]]).forEach(pr => {
        const r = TP.pairMeasure(G(sel[pr[0]]), G(sel[pr[1]]), prefs.mmode), main = r.vals.find(x => x.t === 'len'), ang = r.vals.find(x => x.t === 'ang');
        html += title(`${pr[0] + 1} ${describe(sel[pr[0]])} to ${pr[1] + 1} ${describe(sel[pr[1]])}`) + rows(sel.length === 3 ? r.vals.filter(x => x.t === 'len') : r.vals);
        segs.push(r.seg); exts.push(...r.ext); const f = fmt(main.v, 'len'); label(V.mul(V.add(r.seg[0], r.seg[1]), 0.5), ang && sel.length === 2 ? [fmt(ang.v, 'ang')[0], f.join(' / ')] : f, r.seg);
      });
    }
    mLines = segs;
    if (segs.length) {
      const a = [], pts = []; segs.forEach(s => { a.push(...s[0], ...s[1]); pts.push(...s[0], ...s[1]); });
      const g = new T3.LineSegmentsGeometry(); g.setPositions(a); const ln = new T3.LineSegments2(g, M.fat(isDark() ? 0x35d05a : 0x1f8f3a, 2.5)); ln.renderOrder = 10; ln.frustumCulled = false; m.root.add(ln); mObjs.push(ln);
      if (exts.length) { const eg = new T3.LineSegmentsGeometry(); eg.setPositions(exts.flat(2)); const el = new T3.LineSegments2(eg, M.fat(isDark() ? 0x35d05a : 0x1f8f3a, 1.2)); el.renderOrder = 10; el.frustumCulled = false; m.root.add(el); mObjs.push(el); }
      const pg = new T3.BufferGeometry(); pg.setAttribute('position', new T3.BufferAttribute(new Float32Array(pts), 3)); const po = new T3.Points(pg, new T3.PointsMaterial({ color: isDark() ? 0x35d05a : 0x1f8f3a, size: 8 * dpr, sizeAttenuation: false, depthTest: false, transparent: true })); po.renderOrder = 11; po.frustumCulled = false; m.root.add(po); mObjs.push(po);
    }
    $('#mres').innerHTML = html; placePad(); need();
  }
  function setMeasure(on) { S.measure = on; if (on && prefs.style !== 'edges') { prefs.style = 'edges'; save(); } if (!on) S.sel = []; applyStyle(); refreshSel(); }
  function clickEnt(ent, ctrl) {
    if (S.measure) { if (!ent) return; const i = isSel(ent); if (i >= 0) S.sel.splice(i, 1); else { if (ent.type === 'body' || S.sel.some(e => e.type === 'body')) S.sel = []; if (S.sel.length >= 3) return; S.sel.push(ent); } }
    else if (!ent) S.sel = []; else if (ctrl) { const i = isSel(ent); if (i >= 0) S.sel.splice(i, 1); else S.sel.push(ent); } else S.sel = [ent];
    refreshSel();
  }

  /* ---------- pointer ---------- */
  let dragS = null, hoverRAF = 0, lastMove = null;
  function rotPx(dx, dy) { C.q.premultiply(new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 1, 0), -dx * 0.008)); const r = new T3.Vector3(1, 0, 0).applyQuaternion(C.q); C.q.premultiply(new T3.Quaternion().setFromAxisAngle(r, -dy * 0.008)).normalize(); }
  function zoomAt(mx, my, f) { const nx = mx / W * 2 - 1, ny = 1 - my / H * 2, h2 = Math.max(S.diag * 2e-5, Math.min(S.diag * 60, C.h * f)); C.cx += nx * (W / H) * (C.h - h2); C.cy += ny * (C.h - h2); C.h = h2; draw(); }
  /* touch: one finger pans, two fingers pinch-zoom and pan, tap selects, long press opens the toolbar; rotation is on the arrow pad */
  const tps = new Map(); let tg = null;
  function touchDown(e) {
    S.touch = true; placePad(); const [x, y] = loc(e); tps.set(e.pointerId, { x, y }); cancelAnimationFrame(anim);
    if (tps.size === 1) { const cx = e.clientX, cy = e.clientY; tg = { t: 'one', x, y, moved: false, lp: setTimeout(() => { if (tg && tg.t === 'one' && !tg.moved) { tg.long = true; openCtx({ clientX: cx, clientY: cy }); } }, 550) }; }
    else if (tps.size === 2) { if (tg) clearTimeout(tg.lp); const [a, b] = [...tps.values()]; tg = { t: 'two', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; }
  }
  function touchMove(e) {
    const p = tps.get(e.pointerId); if (!p || !tg) return; const [x, y] = loc(e), dx = x - p.x, dy = y - p.y, upp = 2 * C.h / H; p.x = x; p.y = y;
    if (tg.t === 'one') { if (!tg.moved && Math.hypot(x - tg.x, y - tg.y) > 8) { tg.moved = true; clearTimeout(tg.lp); } if (tg.moved && !tg.long) { C.cx -= dx * upp; C.cy += dy * upp; draw(); } }
    else if (tps.size >= 2) { const [a, b] = [...tps.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; C.cx -= (mx - tg.mx) * upp; C.cy += (my - tg.my) * upp; zoomAt(mx, my, tg.d / d); tg.d = d; tg.mx = mx; tg.my = my; }
  }
  function touchUp(e, cancel) {
    const p = tps.get(e.pointerId); tps.delete(e.pointerId); if (!tg) return;
    if (tg.t === 'one') { clearTimeout(tg.lp); const g = tg; tg = null; if (!cancel && !g.moved && !g.long && p) { const cd = cubePick(p.x, p.y); if (cd) cubeView(cd); else clickEnt(pickAt(p.x, p.y, 2.2)); } }
    else tg = tps.size === 1 ? { t: 'one', x: 0, y: 0, moved: true } : tps.size === 0 ? null : tg;
  }
  const loc = e => { const r = vp.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  vp.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
  vp.addEventListener('auxclick', e => e.preventDefault());
  vp.addEventListener('pointerdown', e => {
    closeCtx(); $('#set').style.display = 'none'; if (!S.model) return; if (e.pointerType === 'touch') { vp.setPointerCapture(e.pointerId); touchDown(e); return; } const [mx, my] = loc(e), rot = e.button === 1 || (e.button === 0 && e.altKey);
    if (e.button === 2) return; vp.setPointerCapture(e.pointerId); cancelAnimationFrame(anim);
    if (rot) { e.preventDefault(); dragS = { t: e.ctrlKey || e.shiftKey || e.metaKey ? 'pan' : 'rot', lx: e.clientX, ly: e.clientY }; vp.style.cursor = 'grabbing'; return; }
    const cd = cubePick(mx, my); if (cd) { dragS = { t: 'cube', cd, x: e.clientX, y: e.clientY }; return; }
    const ent = pickAt(mx, my);
    dragS = { t: S.move && ent && S.model.bodies.length > 1 ? 'move' : 'click', ent, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, ctrl: e.ctrlKey || e.metaKey || e.shiftKey };
  });
  vp.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') { touchMove(e); return; }
    const d = dragS;
    if (!d) { lastMove = e; if (!hoverRAF) hoverRAF = requestAnimationFrame(() => { hoverRAF = 0; if (dragS || !S.model || !lastMove) return; const [mx, my] = loc(lastMove), cd = cubePick(mx, my); setCubeHover(cd); const ent = cd ? null : pickAt(mx, my); setHover(ent); vp.style.cursor = cd || ent ? 'pointer' : 'default'; }); return; }
    const dx = e.clientX - d.lx, dy = e.clientY - d.ly; d.lx = e.clientX; d.ly = e.clientY; const upp = 2 * C.h / H;
    if (d.t === 'rot') { rotPx(dx, dy); draw(); }
    else if (d.t === 'pan') { C.cx -= dx * upp; C.cy += dy * upp; draw(); }
    else if (d.t === 'move' || d.t === 'click') {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
      if (d.moved && d.t === 'move') { axes(); const v = _r.clone().multiplyScalar(dx * upp).addScaledVector(_u, -dy * upp).applyQuaternion(_iq.copy(world.quaternion).invert()); d.ent.b.group.position.add(v); d.ent.b.silKey = ''; if (S.measure) renderMeasure(); draw(); }
    }
  });
  const endDrag = e => {
    if (e.pointerType === 'touch') { touchUp(e); return; }
    const d = dragS; dragS = null; vp.style.cursor = 'default'; if (!d) return;
    if (d.t === 'cube') { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) cubeView(d.cd); }
    else if (d.t === 'click' && !d.moved) clickEnt(d.ent, d.ctrl);
    else if (d.t === 'move' && !d.moved) clickEnt(d.ent, d.ctrl);
  };
  vp.addEventListener('pointerup', endDrag); vp.addEventListener('pointercancel', e => { dragS = null; if (e.pointerType === 'touch') touchUp(e, true); });
  vp.addEventListener('pointerleave', () => { if (!dragS) { setHover(null); setCubeHover(null); } });
  vp.addEventListener('wheel', e => {
    e.preventDefault(); if (!S.model) return; closeCtx(); cancelAnimationFrame(anim); const [mx, my] = loc(e), dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    zoomAt(mx, my, Math.exp(Math.max(-1, Math.min(1, dy * 0.0016)) * (prefs.invert ? -1 : 1)));
  }, { passive: false });
  vp.addEventListener('contextmenu', e => { e.preventDefault(); if (S.model) openCtx(e); });

  /* ---------- rotate pad (touch screens) ---------- */
  const pad = $('#pad'), STEP = Math.PI / 12, PADR = { left: [-1, 0, 0], right: [1, 0, 0], up: [0, -1, 0], down: [0, 1, 0], ccw: [0, 0, 1], cw: [0, 0, -1] };
  function placePad() {
    const on = S.model && (prefs.pad === 'on' || (prefs.pad === 'auto' && (S.touch || matchMedia('(pointer: coarse)').matches))); pad.style.display = on ? 'grid' : 'none';
    const mp = $('#mp'); pad.style.bottom = (W < 700 && mp.style.display === 'block' ? mp.offsetHeight + 16 : 34) + 'px';
  }
  function padTurn(k, ang) { const v = PADR[k]; if (v[2]) C.q.multiply(new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 0, 1), v[2] * ang)).normalize(); else rotPx(v[0] * ang / 0.008, v[1] * ang / 0.008); }
  pad.querySelectorAll('button').forEach(b => {
    const k = b.dataset.r; if (k === 'fit') b.innerHTML = ICON.fit; let hold = 0, rep = 0, held = false; const stop = () => { clearTimeout(hold); clearInterval(rep); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (k === 'fit') return; held = false; cancelAnimationFrame(anim); hold = setTimeout(() => { held = true; rep = setInterval(() => { padTurn(k, 0.04); draw(); }, 25); }, 350); });
    b.addEventListener('pointerup', () => { stop(); if (k === 'fit') { fit(); return; } if (!held) { const q0 = C.q.clone(); padTurn(k, STEP); const qt = C.q.clone(); C.q.copy(q0); goTo(qt); } });
    b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop); b.addEventListener('contextmenu', e => e.preventDefault());
  });

  /* ---------- context toolbar ---------- */
  const ctx = $('#ctx'); function closeCtx() { ctx.style.display = 'none'; }
  function openCtx(e) {
    const [mx, my] = loc(e), ent = pickAt(mx, my), m = S.model, cur = currentView(); ctx.innerHTML = '';
    const btn = (html, title, fn) => { const b = document.createElement('button'); b.innerHTML = html; b.title = title; b.onclick = () => { closeCtx(); fn(); }; ctx.appendChild(b); };
    const sep = () => ctx.appendChild(document.createElement('i'));
    Object.keys(VNAME).filter(v => v !== cur).forEach(v => btn(cubeIcon(VICON[v]), VNAME[v] + ' view', () => goTo(viewQ(v))));
    sep(); btn(ICON.fit + 'Fit', 'Zoom to fit everything', () => fit());
    if (ent && ent.type === 'face') { const fi = TP.faceInfo(ent.b.tp, ent.id); if (fi.kind === 'plane') btn('Look at face', 'Turn the view square-on to this flat face', () => { const n = new T3.Vector3(fi.n[0], fi.n[1], fi.n[2]).applyQuaternion(world.quaternion); goTo(quatFor([n.x, n.y, n.z], Math.abs(n.y) > 0.99 ? [0, 0, n.y > 0 ? -1 : 1] : [0, 1, 0])); }); }
    btn('Turn 90°', 'Roll the view a quarter turn', () => goTo(C.q.clone().multiply(new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 0, 1), Math.PI / 2))));
    btn(prefs.proj === 'persp' ? 'Orthographic' : 'Perspective', 'Switch projection', toggleProj);
    btn(S.xray ? 'Solid' : 'See-through', 'Make bodies see-through', () => { S.xray = !S.xray; $('#sXray').checked = S.xray; applyStyle(); });
    if (ent) {
      sep(); if (m.bodies.length > 1) { btn('Hide body', 'Hide ' + ent.b.name, () => { ent.b.visible = false; S.sel = S.sel.filter(x => x.b !== ent.b); applyStyle(); refreshSel(); }); btn('Show only this', 'Hide every other body', () => { m.bodies.forEach(b => b.visible = b === ent.b); S.sel = S.sel.filter(x => x.b === ent.b); applyStyle(); refreshSel(); }); btn('Zoom to body', 'Fit this body', () => fit([ent.b])); }
      if (!S.measure) btn(ICON.ruler + 'Measure this', 'Start measuring with this item', () => { setMeasure(true); clickEnt(ent); });
    }
    if (m.bodies.some(b => !b.visible)) btn('Show all', 'Show every body', () => { m.bodies.forEach(b => b.visible = true); applyStyle(); renderSide(); });
    if (m.bodies.some(b => b.group.position.lengthSq() > 0)) btn('Put bodies back', 'Undo body moves', () => { m.bodies.forEach(b => { b.group.position.set(0, 0, 0); b.silKey = ''; }); renderMeasure(); need(); });
    if (S.sel.length) btn('Clear selection', 'Unselect everything', () => { S.sel = []; refreshSel(); });
    if (S.measure) { btn('Copy results', 'Copy the measurements as text', copyResults); btn('Stop measuring', 'Close the measure tool', () => setMeasure(false)); }
    ctx.style.display = 'flex'; const r = ctx.getBoundingClientRect(); ctx.style.left = Math.max(4, Math.min(mx + 4, W - r.width - 4)) + 'px'; ctx.style.top = Math.max(4, Math.min(my + 8, H - r.height - 4)) + 'px';
  }
  function copyResults() { try { navigator.clipboard.writeText(copyText).then(() => toast('Copied'), () => toast('Could not copy here')); } catch (e) { toast('Could not copy here'); } }
  function toggleProj() { prefs.proj = prefs.proj === 'persp' ? 'ortho' : 'persp'; save(); if (S.model) S.model.bodies.forEach(b => b.silKey = ''); applyStyle(); }

  /* ---------- side panel, files ---------- */
  const side = $('#side');
  function renderSide() {
    side.innerHTML = ''; side.style.display = S.files.length ? 'block' : 'none'; $('#doc').style.paddingLeft = S.sideOpen && W >= 700 ? '236px' : '';
    const tg2 = document.createElement('button'); tg2.className = 'tgl'; tg2.textContent = S.sideOpen ? '‹ Hide list' : '☰ Files and bodies'; tg2.onclick = () => { S.sideOpen = !S.sideOpen; renderSide(); }; side.appendChild(tg2); side.classList.toggle('shut', !S.sideOpen);
    if (!S.sideOpen) return;
    const h = t => { const e = document.createElement('h4'); e.textContent = t; side.appendChild(e); };
    h('Files');
    S.files.forEach((f, i) => { const r = document.createElement('div'); r.className = 'row' + (i === S.cur ? ' sel' : ''); const s = document.createElement('span'); s.textContent = f.name; s.title = f.name; const x = document.createElement('b'); x.className = 'x'; x.textContent = '✕'; x.title = 'Close'; r.append(s, x); r.onclick = ev => { if (ev.target === x) closeFile(i); else show(i); }; side.appendChild(r); });
    if (!S.model) return; h('Bodies');
    S.model.bodies.forEach(b => {
      const r = document.createElement('div'); r.className = 'row' + (S.sel.some(e => e.type === 'body' && e.b === b) ? ' sel' : ''); const c = document.createElement('input'); c.type = 'checkbox'; c.checked = b.visible; c.title = 'Show or hide';
      const sw = document.createElement('i'); sw.className = 'sw'; sw.style.background = '#' + b.color.toString(16).padStart(6, '0'); const s = document.createElement('span'); s.textContent = b.name; s.title = 'Click to select the whole body';
      c.onclick = ev => { ev.stopPropagation(); b.visible = c.checked; if (!b.visible) S.sel = S.sel.filter(x => x.b !== b); applyStyle(); refreshSel(); };
      r.onclick = () => { const ent = { b, type: 'body', id: 0, key: S.model.bodies.indexOf(b) + ':body:0' }; if (isSel(ent) >= 0) S.sel = []; else S.sel = [ent]; refreshSel(); };
      r.append(c, sw, s); side.appendChild(r);
    });
  }
  function resetView() {
    const m = S.model; if (!m) return; cancelAnimationFrame(anim);
    m.bodies.forEach(b => { b.visible = true; b.group.position.set(0, 0, 0); b.silKey = ''; }); S.sel = []; S.xray = false; S.move = false; $('#sXray').checked = $('#sMove').checked = false;
    world.quaternion.copy(effUp() === 'z' ? new T3.Quaternion().setFromAxisAngle(new T3.Vector3(1, 0, 0), -Math.PI / 2) : new T3.Quaternion()); world.updateMatrixWorld(true);
    S.diag = m.diag; C.pivot.set(m.center[0], m.center[1], m.center[2]); m.root.localToWorld(C.pivot); C.q.copy(viewQ('trimetric')); Object.assign(C, fitTarget(null, C.q));
    applyStyle(); refreshSel(); draw();
  }
  const effUp = () => { const f = S.files[S.cur]; return f && (f.ext === 'glb' || f.ext === 'gltf') ? 'y' : prefs.up; };
  function show(i) {
    S.cur = i; const f = S.files[i]; selHL.forEach(drop); selHL = []; drop(hoverHL); hoverHL = null; S.sel = []; S.hover = null; mObjs.forEach(drop); mObjs = [];
    while (world.children.length) world.remove(world.children[0]); S.model = null; const doc = $('#doc'); doc.innerHTML = ''; doc.style.display = 'none'; $('#dz').style.display = 'none'; $('#drop').style.display = f ? 'none' : 'flex';
    if (f && f.model) { S.model = f.model; world.add(f.model.root); $('#sUnit').value = prefs.unit; resetView(); }
    else if (f && f.doc) { doc.appendChild(f.doc.el); doc.style.display = 'block'; $('#dz').style.display = 'flex'; doc.scrollTop = 0; f.doc.show(); S.measure = false; }
    $('#hint').textContent = S.model ? 'Middle button: rotate · Ctrl + middle: pan · Wheel: zoom · Right-click: toolbar' : '';
    renderSide(); renderMeasure(); status(); applyStyle(); draw();
  }
  function closeFile(i) { S.files.splice(i, 1); show(S.files.length ? Math.min(S.cur >= i ? Math.max(0, S.cur - 1) : S.cur, S.files.length - 1) : -1); }
  function toast(t, ms) { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', ms || 2600); }

  /* ---------- loading ---------- */
  const libs = {}; const lib = src => libs[src] || (libs[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'lib/' + src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); }));
  let occtP = null;
  const occt = () => occtP || (occtP = (async () => { await lib('occt-import-js.js'); await lib('occt-wasm.js'); const s = atob(window.OCCT_WASM_B64); window.OCCT_WASM_B64 = null; const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return window.occtimportjs({ wasmBinary: u }); })());
  function parseSTL(buf) {
    const dv = new DataView(buf), n = buf.byteLength >= 84 ? dv.getUint32(80, true) : 0;
    if (n > 0 && 84 + n * 50 === buf.byteLength) { const pos = new Float32Array(n * 9); for (let i = 0; i < n; i++) { const o = 84 + i * 50 + 12; for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(o + k * 4, true); } return pos; }
    const txt = new TextDecoder().decode(buf), re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g, a = []; let mm; while ((mm = re.exec(txt))) a.push(+mm[1], +mm[2], +mm[3]); return new Float32Array(a);
  }
  function fromObject(obj) {
    obj.updateMatrixWorld(true); const parts = [], v = new T3.Vector3();
    obj.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const g = o.geometry, pa = g.attributes.position, pos = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; } const mat = Array.isArray(o.material) ? o.material[0] : o.material; parts.push({ name: o.name, pos, idx: g.index ? Uint32Array.from(g.index.array) : null, color: mat && mat.color && mat.color.getHex() !== 0xffffff ? mat.color.getHex() : null }); });
    return parts;
  }
  const BREP = { step: 'ReadStepFile', stp: 'ReadStepFile', iges: 'ReadIgesFile', igs: 'ReadIgesFile', brep: 'ReadBrepFile', brp: 'ReadBrepFile' };
  const MESH = ['stl', 'obj', 'ply', '3mf', 'glb', 'gltf'];
  const NATIVE = { sldprt: 'SolidWorks part', sldasm: 'SolidWorks assembly', slddrw: 'SolidWorks drawing', f3d: 'Fusion design', f3z: 'Fusion archive', ipt: 'Inventor part', iam: 'Inventor assembly', catpart: 'CATIA part', catproduct: 'CATIA assembly', x_t: 'Parasolid', x_b: 'Parasolid', sat: 'ACIS', prt: 'NX or Creo part', dwg: 'AutoCAD drawing', '3dm': 'Rhino', fcstd: 'FreeCAD', doc: 'old Word (.doc)', xlsx: 'Excel', pptx: 'PowerPoint' };
  async function parseModel(name, ext, buf) {
    let parts = [], unit = 'mm';
    if (BREP[ext]) {
      const o = await occt(), u8 = new Uint8Array(buf), params = { linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.0006, angularDeflection: 0.2 };
      if (BREP[ext] === 'ReadStepFile' && u8.length < 80e6 && /CONVERSION_BASED_UNIT\s*\(\s*'INCH'/i.test(new TextDecoder().decode(u8))) { unit = 'in'; params.linearUnit = 'inch'; }
      const r = o[BREP[ext]](u8, params); if (!r || !r.success || !r.meshes.length) throw new Error('This file has no solid or surface geometry that can be shown.');
      parts = r.meshes.map(me => { const idx = Uint32Array.from(me.index.array), tf = new Int32Array(idx.length / 3).fill(-1); (me.brep_faces || []).forEach((f, i) => { for (let t = f.first; t <= f.last; t++) tf[t] = i; }); const c = me.color; return { name: me.name, pos: Float32Array.from(me.attributes.position.array), idx, triFace: tf, color: c ? new T3.Color(c[0], c[1], c[2]).getHex() : null }; });
    } else if (ext === 'stl') parts = [{ name: name.replace(/\.[^.]+$/, ''), pos: parseSTL(buf) }];
    else {
      let obj;
      if (ext === 'obj') { await lib('OBJLoader.js'); obj = new T3.OBJLoader().parse(new TextDecoder().decode(buf)); }
      else if (ext === 'ply') { await lib('PLYLoader.js'); obj = new T3.Mesh(new T3.PLYLoader().parse(buf)); }
      else if (ext === '3mf') { await lib('fflate.min.js'); await lib('3MFLoader.js'); obj = new T3.ThreeMFLoader().parse(buf); }
      else { await lib('GLTFLoader.js'); obj = (await new Promise((res, rej) => new T3.GLTFLoader().parse(buf, '', res, rej))).scene; unit = 'm'; }
      parts = fromObject(obj);
    }
    parts = parts.filter(p => p.pos.length >= 9); if (parts.length === 1) parts[0].name = name.replace(/\.[^.]+$/, ''); if (!parts.length) throw new Error('No 3D geometry was found in this file.');
    const root = new T3.Group(), bodies = parts.map(makeBody), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    bodies.forEach((b, i) => { if (!b.name || bodies.findIndex(x => x.name === b.name) !== i) b.name = (b.name || 'Body') + ' ' + (i + 1); root.add(b.group); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], b.tp.bbox[0][k]); mx[k] = Math.max(mx[k], b.tp.bbox[1][k]); } });
    return { root, bodies, unit, diag: V.dist(mn, mx) || 1, center: V.mul(V.add(mn, mx), 0.5) };
  }
  async function loadBuffer(name, buf) {
    const ext = (name.split('.').pop() || '').toLowerCase(); $('#busy').style.display = 'flex'; await new Promise(r => setTimeout(r, 30));
    try {
      let f = null;
      if (BREP[ext] || MESH.includes(ext)) f = { name, ext, model: await parseModel(name, ext, buf) };
      else if (window.Docs.kinds(ext)) f = { name, ext, doc: await window.Docs.open(name, ext, buf, lib) };
      else if (NATIVE[ext]) toast(`${NATIVE[ext]} files (.${ext}) can only be read by their own program. Save or export it as STEP (or PDF for drawings) and open that.`, 9000);
      else toast(`UniView can't open .${ext} files.`, 5000);
      if (f) { S.files.push(f); show(S.files.length - 1); }
    } catch (err) { console.error(err); toast('Could not open ' + name + ': ' + (err && err.message ? err.message : err), 8000); }
    $('#busy').style.display = 'none';
  }
  async function openFiles(list) { for (const f of Array.from(list)) await loadBuffer(f.name, await f.arrayBuffer()); }
  /* name.ext.b64.txt = name.ext stored as base64 text, for hosts that do not serve model files (claude.ai pages) */
  async function openUrl(url, name) {
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
    name = name || decodeURIComponent(url.split(/[?#]/)[0].split('/').pop()); const real = name.replace(/\.b64\.txt$/i, '');
    await loadBuffer(real, real === name ? await r.arrayBuffer() : Uint8Array.from(atob((await r.text()).trim()), c => c.charCodeAt(0)).buffer);
  }

  /* ---------- UI wiring ---------- */
  $('#bOpen').innerHTML = ICON.open + 'Open'; $('#bFit').innerHTML = ICON.fit; $('#bMarks').innerHTML = ICON.marks; $('#bMeasure').innerHTML = ICON.ruler; $('#bSet').innerHTML = ICON.set;
  ['front', 'left', 'top', 'trimetric', 'iso'].forEach(v => { const b = document.createElement('button'); b.innerHTML = cubeIcon(VICON[v]); b.title = VNAME[v] + ' view'; b.onclick = () => S.model && goTo(viewQ(v)); $('#gViews').appendChild(b); });
  Object.keys(SICON).forEach(s => { const b = document.createElement('button'); b.dataset.s = s; b.innerHTML = cubeIcon(SICON[s]); b.title = SNAME[s]; b.onclick = () => { if (S.measure && s !== 'edges') { toast('Measuring uses Shaded with edges. Press Esc to stop measuring first.'); return; } prefs.style = s; save(); applyStyle(); }; $('#gStyles').appendChild(b); });
  $('#bOpen').onclick = () => $('#fin').click(); $('#fin').onchange = e => { openFiles(e.target.files); e.target.value = ''; };
  $('#bFit').onclick = () => S.model && fit(); $('#bReset').onclick = () => { if (S.model) { S.measure = false; resetView(); } };
  $('#bProj').onclick = toggleProj; $('#bMarks').onclick = () => { prefs.marks = !prefs.marks; save(); applyStyle(); };
  $('#bMeasure').onclick = () => S.model && setMeasure(!S.measure);
  $('#bSet').onclick = e => { e.stopPropagation(); const s = $('#set'); s.style.display = s.style.display === 'block' ? 'none' : 'block'; };
  $('#set').addEventListener('pointerdown', e => e.stopPropagation());
  const seg = (id, items, get, set) => items.forEach(([v, t]) => { const b = document.createElement('button'); b.dataset.v = v; b.textContent = t; b.onclick = () => { set(v); save(); renderMeasure(); }; $(id).appendChild(b); });
  seg('#mUnits', [['mm', 'mm'], ['in', 'inch'], ['dual', 'Both']], null, v => prefs.units = v);
  seg('#mMode', [['normal', 'Shortest (square-on)'], ['point', 'Point to point']], null, v => prefs.mmode = v);
  $('#mCopy').onclick = copyResults;
  const bind = (id, key, after) => { const e = $(id); if (e.type === 'checkbox') e.checked = prefs[key]; else e.value = prefs[key]; e.onchange = () => { prefs[key] = e.type === 'checkbox' ? e.checked : e.value; save(); after && after(); }; };
  bind('#sInv', 'invert'); bind('#sUp', 'up', () => S.model && resetView()); bind('#sUnit', 'unit', () => { renderMeasure(); status(); }); bind('#sTan', 'tan', applyStyle); bind('#sPad', 'pad', placePad); bind('#sTheme', 'theme', () => { applyStyle(); renderMeasure(); });
  $('#sXray').onchange = e => { S.xray = e.target.checked; applyStyle(); }; $('#sMove').onchange = e => { S.move = e.target.checked; };
  $('#zIn').onclick = () => S.files[S.cur].doc.zoom(1.2); $('#zOut').onclick = () => S.files[S.cur].doc.zoom(1 / 1.2); $('#zFit').onclick = () => S.files[S.cur].doc.zoom('fit');
  $('#doc').addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); S.files[S.cur].doc.zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); } }, { passive: false });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctx')) closeCtx(); if (!e.target.closest('#set') && !e.target.closest('#bSet')) $('#set').style.display = 'none'; });
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.key === 'Escape') { if (ctx.style.display === 'flex') closeCtx(); else if ($('#set').style.display === 'block') $('#set').style.display = 'none'; else if (S.sel.length) { S.sel = []; refreshSel(); } else if (S.measure) setMeasure(false); }
    else if (e.key === 'f' || e.key === 'F') S.model && fit(); else if (e.key === 'm' || e.key === 'M') S.model && setMeasure(!S.measure);
  });
  window.addEventListener('dragover', e => e.preventDefault()); window.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) openFiles(e.dataTransfer.files); });
  mq.addEventListener('change', () => { applyStyle(); renderMeasure(); }); new ResizeObserver(resize).observe(vp);

  /* ---------- embedding API ---------- */
  window.UniView = { load: loadBuffer, openUrl, openFiles, view: v => VIEWS[v] && goTo(viewQ(v)), style: s => { if (SNAME[s]) { prefs.style = s; applyStyle(); } }, fit: () => fit(), measure: setMeasure, measureLines: () => mLines, state: S, prefs, pickAt, camera: C, project: (p, b) => { applyCam(); world.updateMatrixWorld(true); const v = new T3.Vector3(p[0], p[1], p[2]); if (b) v.add(b.group.position); S.model.root.localToWorld(v).project(cam); const r = vp.getBoundingClientRect(); return [r.left + (v.x * 0.5 + 0.5) * W, r.top + (0.5 - v.y * 0.5) * H]; } };
  window.addEventListener('message', e => { const d = e.data; if (!d || d.type !== 'uniview.load') return; if (d.data) loadBuffer(d.name || 'file', typeof d.data === 'string' ? new TextEncoder().encode(d.data).buffer : d.data); else if (d.url) openUrl(d.url, d.name).catch(err => toast('Could not open ' + d.url)); });
  (async () => {
    resize(); applyStyle(); show(-1);
    const qs = new URLSearchParams(location.search).get('src');
    try { if (qs) for (const u of qs.split(',')) await openUrl(u); else if (location.protocol !== 'file:') { const r = await fetch('files/manifest.json'); if (r.ok) { const mf = await r.json(); for (const n of mf.files || []) try { await openUrl('files/' + n, n); } catch (e) { toast('Could not open ' + n); } if (S.files.length) show(mf.open || 0); } } } catch (e) { }
    try { if (window.parent !== window) window.parent.postMessage({ type: 'uniview.ready' }, '*'); } catch (e) { }
  })();
})();
