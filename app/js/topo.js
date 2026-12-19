/* UniView topology + measure maths. Pure functions, no DOM: runs in the browser and in Node (tests). */
(function (G) {
  'use strict';
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const dist = (a, b) => len(sub(a, b));
  const V = { sub, add, mul, dot, cross, len, norm, dist };

  function eig3(A) {
    const a = [A[0].slice(), A[1].slice(), A[2].slice()], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let it = 0; it < 40; it++) {
      let p = 0, q = 1, mx = Math.abs(a[0][1]);
      if (Math.abs(a[0][2]) > mx) { mx = Math.abs(a[0][2]); p = 0; q = 2; }
      if (Math.abs(a[1][2]) > mx) { mx = Math.abs(a[1][2]); p = 1; q = 2; }
      if (mx < 1e-15) break;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
    }
    const o = [0, 1, 2].sort((i, j) => a[i][i] - a[j][j]);
    return { val: o.map(i => a[i][i]), vec: o.map(i => [v[0][i], v[1][i], v[2][i]]) };
  }

  function fitCircle2(xs, ys) {
    const n = xs.length; let mx = 0, my = 0;
    for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; } mx /= n; my /= n;
    let sxx = 0, sxy = 0, syy = 0, sxz = 0, syz = 0, sz = 0;
    for (let i = 0; i < n; i++) { const x = xs[i] - mx, y = ys[i] - my, z = x * x + y * y; sxx += x * x; sxy += x * y; syy += y * y; sxz += x * z; syz += y * z; sz += z; }
    const det = sxx * syy - sxy * sxy; if (Math.abs(det) < 1e-30) return null;
    const a = (sxz * syy - syz * sxy) / (2 * det), b = (syz * sxx - sxz * sxy) / (2 * det);
    return { cx: a + mx, cy: b + my, r: Math.sqrt(a * a + b * b + sz / n) };
  }
  function basis(n) { const t = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const u = norm(cross(n, t)); return [u, cross(n, u)]; }

  /* pos: Float32Array xyz; idx: Uint32Array or null (triangle soup); triFaceIn: Int32Array per triangle or null */
  function buildTopo(pos, idx, triFaceIn, opts) {
    opts = opts || {};
    const nV = pos.length / 3, nT0 = idx ? idx.length / 3 : nV / 3;
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < nV; i++) for (let k = 0; k < 3; k++) { const v = pos[i * 3 + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    const diag = len(sub(mx, mn)) || 1;
    /* weld vertices */
    const inv = 1 / Math.max(diag * 2e-6, 1e-12);
    let cap = 16; while (cap < nV * 2) cap <<= 1; const mask = cap - 1;
    const tab = new Int32Array(cap).fill(-1), remap = new Uint32Array(nV);
    const qa = new Int32Array(nV), qb = new Int32Array(nV), qc = new Int32Array(nV);
    let wposA = new Float32Array(nV * 3), nW = 0;
    for (let i = 0; i < nV; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const a = Math.round((x - mn[0]) * inv), b = Math.round((y - mn[1]) * inv), c = Math.round((z - mn[2]) * inv);
      let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask;
      for (;;) {
        const j = tab[h];
        if (j < 0) { tab[h] = nW; qa[nW] = a; qb[nW] = b; qc[nW] = c; wposA[nW * 3] = x; wposA[nW * 3 + 1] = y; wposA[nW * 3 + 2] = z; remap[i] = nW++; break; }
        if (qa[j] === a && qb[j] === b && qc[j] === c) { remap[i] = j; break; }
        h = (h + 1) & mask;
      }
    }
    const wpos = wposA.slice(0, nW * 3);
    /* triangles (drop degenerate) */
    let tri = new Uint32Array(nT0 * 3), triFace = new Int32Array(nT0), T = 0;
    for (let t = 0; t < nT0; t++) {
      const a = remap[idx ? idx[t * 3] : t * 3], b = remap[idx ? idx[t * 3 + 1] : t * 3 + 1], c = remap[idx ? idx[t * 3 + 2] : t * 3 + 2];
      if (a === b || b === c || a === c) continue;
      tri[T * 3] = a; tri[T * 3 + 1] = b; tri[T * 3 + 2] = c; triFace[T] = triFaceIn ? triFaceIn[t] : -1; T++;
    }
    tri = tri.subarray(0, T * 3); triFace = triFace.subarray(0, T);
    /* normals, areas, volume */
    const triN = new Float32Array(T * 3), triA = new Float32Array(T); let area = 0, vol = 0;
    for (let t = 0; t < T; t++) {
      const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3;
      const ax = wpos[a], ay = wpos[a + 1], az = wpos[a + 2];
      const ux = wpos[b] - ax, uy = wpos[b + 1] - ay, uz = wpos[b + 2] - az, vx = wpos[c] - ax, vy = wpos[c + 1] - ay, vz = wpos[c + 2] - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1e-30;
      triN[t * 3] = nx / l; triN[t * 3 + 1] = ny / l; triN[t * 3 + 2] = nz / l; triA[t] = l / 2; area += l / 2;
      vol += (ax * (wpos[b + 1] * wpos[c + 2] - wpos[b + 2] * wpos[c + 1]) - ay * (wpos[b] * wpos[c + 2] - wpos[b + 2] * wpos[c]) + az * (wpos[b] * wpos[c + 1] - wpos[b + 1] * wpos[c])) / 6;
    }
    /* half-edge twins */
    const twin = new Int32Array(T * 3).fill(-1), emap = new Map(); let open = 0;
    for (let h = 0; h < T * 3; h++) {
      const t = (h / 3) | 0, k = h - t * 3, a = tri[h], b = tri[t * 3 + (k + 1) % 3];
      const key = a < b ? a * nW + b : b * nW + a, o = emap.get(key);
      if (o === undefined) emap.set(key, h); else { twin[h] = o; twin[o] = h; emap.delete(key); }
    }
    open = emap.size; emap.clear();
    /* faces: given (b-rep) or grown by crease angle */
    let nF = 0; const given = !!triFaceIn;
    if (given) { for (let t = 0; t < T; t++) if (triFace[t] >= nF) nF = triFace[t] + 1; for (let t = 0; t < T; t++) if (triFace[t] < 0) triFace[t] = nF++; }
    else {
      const cosT = Math.cos((opts.angle || 15) * Math.PI / 180), stack = [];
      for (let s = 0; s < T; s++) {
        if (triFace[s] >= 0) continue; triFace[s] = nF; stack.push(s);
        while (stack.length) {
          const t = stack.pop();
          for (let k = 0; k < 3; k++) {
            const o = twin[t * 3 + k]; if (o < 0) continue; const u = (o / 3) | 0; if (triFace[u] >= 0) continue;
            if (triN[t * 3] * triN[u * 3] + triN[t * 3 + 1] * triN[u * 3 + 1] + triN[t * 3 + 2] * triN[u * 3 + 2] >= cosT) { triFace[u] = nF; stack.push(u); }
          }
        }
        nF++;
      }
    }
    /* meshes: creases inside one face group are edges too; a crease that fades out is carried on in a straight line */
    const sharp = new Uint8Array(T * 3);
    if (!given) {
      const cosT = Math.cos((opts.angle || 15) * Math.PI / 180), dg = new Uint16Array(nW), dotN = (t, u) => triN[t * 3] * triN[u * 3] + triN[t * 3 + 1] * triN[u * 3 + 1] + triN[t * 3 + 2] * triN[u * 3 + 2];
      const dst = h => { const t = (h / 3) | 0; return tri[t * 3 + (h - t * 3 + 1) % 3]; };
      for (let h = 0; h < T * 3; h++) { const o = twin[h]; if (o >= 0 && h > o) continue; if (o < 0 || dotN((h / 3) | 0, (o / 3) | 0) < cosT) { sharp[h] = 1; if (o >= 0) sharp[o] = 1; dg[tri[h]]++; dg[dst(h)]++; } }
      const vs = new Uint32Array(nW + 1); for (let h = 0; h < T * 3; h++) vs[tri[h] + 1]++; for (let v = 0; v < nW; v++) vs[v + 1] += vs[v];
      const vh = new Uint32Array(T * 3), fl = vs.slice(0, nW); for (let h = 0; h < T * 3; h++) vh[fl[tri[h]]++] = h;
      const ends = []; for (let h = 0; h < T * 3; h++) if (sharp[h]) { if (dg[tri[h]] === 1) ends.push(dst(h), tri[h]); }
      for (let i = 0; i < ends.length; i += 2) {
        let p = ends[i], v = ends[i + 1];
        for (let step = 0; step < 100000; step++) {
          const dx = wpos[v * 3] - wpos[p * 3], dy = wpos[v * 3 + 1] - wpos[p * 3 + 1], dz = wpos[v * 3 + 2] - wpos[p * 3 + 2], dl = Math.hypot(dx, dy, dz) || 1; let best = -1, bc = 0.85;
          for (let j = vs[v]; j < vs[v + 1]; j++) { const h = vh[j], o = twin[h]; if (o < 0 || sharp[h]) continue; const w = dst(h), ex = wpos[w * 3] - wpos[v * 3], ey = wpos[w * 3 + 1] - wpos[v * 3 + 1], ez = wpos[w * 3 + 2] - wpos[v * 3 + 2], c = (dx * ex + dy * ey + dz * ez) / (dl * (Math.hypot(ex, ey, ez) || 1)); if (c > bc && dotN((h / 3) | 0, (o / 3) | 0) < 0.99966) { bc = c; best = h; } }
          if (best < 0) break; const w = dst(best); sharp[best] = sharp[twin[best]] = 1; dg[v]++; const hit = dg[w] > 0; dg[w]++; if (hit) break; p = v; v = w;
        }
      }
    }
    const faceStart = new Uint32Array(nF + 1), faceTris = new Uint32Array(T);
    for (let t = 0; t < T; t++) faceStart[triFace[t] + 1]++;
    for (let f = 0; f < nF; f++) faceStart[f + 1] += faceStart[f];
    { const fill = faceStart.slice(0, nF); for (let t = 0; t < T; t++) faceTris[fill[triFace[t]]++] = t; }
    /* render corners: one per (welded vertex, face), angle-weighted smooth normal inside a face */
    const cidx = new Uint32Array(T * 3), cmap = new Map(); let nC = 0; const cv = [];
    for (let h = 0; h < T * 3; h++) {
      const key = tri[h] * nF + triFace[(h / 3) | 0]; let c = cmap.get(key);
      if (c === undefined) { c = nC++; cmap.set(key, c); cv.push(tri[h]); }
      cidx[h] = c;
    }
    cmap.clear();
    const cpos = new Float32Array(nC * 3), cnorm = new Float32Array(nC * 3);
    for (let c = 0; c < nC; c++) { const w = cv[c] * 3; cpos[c * 3] = wpos[w]; cpos[c * 3 + 1] = wpos[w + 1]; cpos[c * 3 + 2] = wpos[w + 2]; }
    for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
      const p = tri[t * 3 + k] * 3, q = tri[t * 3 + (k + 1) % 3] * 3, r = tri[t * 3 + (k + 2) % 3] * 3;
      const ux = wpos[q] - wpos[p], uy = wpos[q + 1] - wpos[p + 1], uz = wpos[q + 2] - wpos[p + 2], vx = wpos[r] - wpos[p], vy = wpos[r + 1] - wpos[p + 1], vz = wpos[r + 2] - wpos[p + 2];
      const d = (ux * vx + uy * vy + uz * vz) / ((Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz)) || 1e-30), w = Math.acos(Math.max(-1, Math.min(1, d)));
      const c = cidx[t * 3 + k] * 3; cnorm[c] += triN[t * 3] * w; cnorm[c + 1] += triN[t * 3 + 1] * w; cnorm[c + 2] += triN[t * 3 + 2] * w;
    }
    for (let c = 0; c < nC; c++) { const l = Math.hypot(cnorm[c * 3], cnorm[c * 3 + 1], cnorm[c * 3 + 2]) || 1; cnorm[c * 3] /= l; cnorm[c * 3 + 1] /= l; cnorm[c * 3 + 2] /= l; }
    /* feature edges: face borders and open borders */
    let nE = 0; for (let h = 0; h < T * 3; h++) { const o = twin[h]; if (o < 0 || (h < o && (sharp[h] || triFace[(h / 3) | 0] !== triFace[(o / 3) | 0]))) nE++; }
    const feA = new Uint32Array(nE), feB = new Uint32Array(nE), feF1 = new Int32Array(nE), feF2 = new Int32Array(nE), segs = new Float32Array(nE * 6);
    nE = 0;
    for (let h = 0; h < T * 3; h++) {
      const o = twin[h], t = (h / 3) | 0; if (!(o < 0 || (h < o && (sharp[h] || triFace[t] !== triFace[(o / 3) | 0])))) continue;
      const a = tri[h], b = tri[t * 3 + (h - t * 3 + 1) % 3];
      feA[nE] = a; feB[nE] = b; feF1[nE] = triFace[t]; feF2[nE] = o < 0 ? -1 : triFace[(o / 3) | 0];
      segs.set([wpos[a * 3], wpos[a * 3 + 1], wpos[a * 3 + 2], wpos[b * 3], wpos[b * 3 + 1], wpos[b * 3 + 2]], nE * 6); nE++;
    }
    const topo = { wpos, tri, T, triFace, triN, triA, nF, given, faceStart, faceTris, cpos, cnorm, cidx, nC, segs, nE, feA, feB, feF1, feF2, twin, area, volume: Math.abs(vol), closed: open === 0, bbox: [mn, mx], diag, center: mul(add(mn, mx), 0.5), edges: [], verts: [], segEdge: new Int32Array(nE).fill(-1), _fi: new Map() };
    if (nE <= (opts.maxEdges || 400000)) buildChains(topo);
    return topo;
  }

  function buildChains(tp) {
    const { nE, feA, feB, feF1, feF2, wpos, nF } = tp, nW = wpos.length / 3;
    const deg = new Uint32Array(nW + 1);
    for (let e = 0; e < nE; e++) { deg[feA[e] + 1]++; deg[feB[e] + 1]++; }
    for (let v = 0; v < nW; v++) deg[v + 1] += deg[v];
    const inc = new Uint32Array(nE * 2), fill = deg.slice(0, nW);
    for (let e = 0; e < nE; e++) { inc[fill[feA[e]]++] = e; inc[fill[feB[e]]++] = e; }
    const pk = e => { const a = Math.min(feF1[e], feF2[e]), b = Math.max(feF1[e], feF2[e]); return (a + 1) * (nF + 1) + b + 1; };
    const other = (e, v) => feA[e] === v ? feB[e] : feA[e];
    const P = v => [wpos[v * 3], wpos[v * 3 + 1], wpos[v * 3 + 2]];
    const junc = new Uint8Array(nW);
    for (let v = 0; v < nW; v++) {
      const d = deg[v + 1] - deg[v]; if (d === 0) continue;
      if (d !== 2) { junc[v] = 1; continue; }
      const e1 = inc[deg[v]], e2 = inc[deg[v] + 1];
      if (pk(e1) !== pk(e2)) { junc[v] = 1; continue; }
      const p = P(v), d1 = norm(sub(P(other(e1, v)), p)), d2 = norm(sub(P(other(e2, v)), p));
      if (-dot(d1, d2) < 0.7) junc[v] = 1;
    }
    const seen = new Uint8Array(nE);
    const walk = (v0, e0, closed) => {
      const vi = [v0]; let v = v0, e = e0; const id = tp.edges.length;
      for (;;) {
        seen[e] = 1; tp.segEdge[e] = id; v = other(e, v);
        if (v === v0 && closed) break; vi.push(v); if (junc[v]) break;
        const a = inc[deg[v]], b = inc[deg[v] + 1]; e = a === e ? b : a; if (seen[e]) break;
      }
      tp.edges.push(classifyEdge(tp, { id, vi: Uint32Array.from(vi), closed: closed && v === v0, f1: feF1[e0], f2: feF2[e0] }));
    };
    for (let v = 0; v < nW; v++) if (junc[v]) { tp.verts.push(v); for (let i = deg[v]; i < deg[v + 1]; i++) if (!seen[inc[i]]) walk(v, inc[i], false); }
    for (let e = 0; e < nE; e++) if (!seen[e]) walk(feA[e], e, true);
  }

  function classifyEdge(tp, e) {
    const w = tp.wpos, m = e.vi.length, pts = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) pts.set(w.subarray(e.vi[i] * 3, e.vi[i] * 3 + 3), i * 3);
    e.pts = pts; const P = i => [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]];
    let L = 0; for (let i = 1; i < m; i++) L += dist(P(i), P(i - 1)); if (e.closed) L += dist(P(m - 1), P(0));
    e.len = L; e.kind = 'curve'; const tol = 1e-6 * tp.diag;
    if (!e.closed) {
      const a = P(0), b = P(m - 1), d = norm(sub(b, a)); let dev = 0;
      for (let i = 1; i < m - 1; i++) { const r = sub(P(i), a); dev = Math.max(dev, len(sub(r, mul(d, dot(r, d))))); }
      if (dev <= tol + 1e-5 * L) { e.kind = 'line'; e.p = a; e.q = b; e.d = d; return e; }
    }
    if (m < (e.closed ? 8 : 4)) return e;
    let n = [0, 0, 0]; const c0 = P(0);
    for (let i = 1; i < m - 1; i++) n = add(n, cross(sub(P(i), c0), sub(P(i + 1), c0)));
    if (len(n) < 1e-20) return e; n = norm(n);
    const [u, v] = basis(n), xs = [], ys = []; let off = 0;
    for (let i = 0; i < m; i++) { const r = sub(P(i), c0); xs.push(dot(r, u)); ys.push(dot(r, v)); off = Math.max(off, Math.abs(dot(r, n))); }
    const f = fitCircle2(xs, ys); if (!f) return e;
    let res = 0; for (let i = 0; i < m; i++) res = Math.max(res, Math.abs(Math.hypot(xs[i] - f.cx, ys[i] - f.cy) - f.r));
    if (res > 2e-3 * f.r + tol || off > 2e-3 * f.r + tol) return e;
    e.c = add(c0, add(mul(u, f.cx), mul(v, f.cy))); e.r = f.r; e.n = n;
    if (e.closed) { e.kind = 'circle'; e.ang = 2 * Math.PI; }
    else {
      let ang = 0; for (let i = 1; i < m; i++) { const a = norm(sub(P(i - 1), e.c)), b = norm(sub(P(i), e.c)); ang += Math.acos(Math.max(-1, Math.min(1, dot(a, b)))); }
      if (ang < 0.05) return e; e.kind = 'arc'; e.ang = ang;
    }
    e.len = e.r * e.ang; return e;
  }

  function faceInfo(tp, f) {
    let fi = tp._fi.get(f); if (fi) return fi;
    const { faceStart, faceTris, triN, triA, tri, wpos, twin, triFace } = tp; let A = 0, nm = [0, 0, 0];
    for (let i = faceStart[f]; i < faceStart[f + 1]; i++) { const t = faceTris[i], a = triA[t]; A += a; nm[0] += triN[t * 3] * a; nm[1] += triN[t * 3 + 1] * a; nm[2] += triN[t * 3 + 2] * a; }
    fi = { kind: 'other', area: A }; tp._fi.set(f, fi); nm = norm(nm);
    let planar = true; const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = faceStart[f]; i < faceStart[f + 1]; i++) {
      const t = faceTris[i], n = [triN[t * 3], triN[t * 3 + 1], triN[t * 3 + 2]], a = triA[t] / (A || 1);
      if (dot(n, nm) < 1 - 2e-5) planar = false;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M[r][c] += a * n[r] * n[c];
    }
    const P = v => [wpos[v * 3], wpos[v * 3 + 1], wpos[v * 3 + 2]], t0 = faceTris[faceStart[f]];
    if (planar) {
      fi.kind = 'plane'; fi.n = nm; fi.p = P(tri[t0 * 3]); let per = 0;
      for (let i = faceStart[f]; i < faceStart[f + 1]; i++) { const t = faceTris[i]; for (let k = 0; k < 3; k++) { const o = twin[t * 3 + k]; if (o < 0 || triFace[(o / 3) | 0] !== f) per += dist(P(tri[t * 3 + k]), P(tri[t * 3 + (k + 1) % 3])); } }
      fi.perim = per; const es = tp.edges.filter(e => e.f1 === f || e.f2 === f);
      if (es.length === 1 && es[0].kind === 'circle') { fi.circ = { c: es[0].c, r: es[0].r }; fi.perim = es[0].len; fi.area = Math.PI * es[0].r * es[0].r; }
      return fi;
    }
    const E = eig3(M);
    if (E.val[0] < 5e-3 && E.val[1] > 1e-4) {
      const ax = norm(E.vec[0]), [u, v] = basis(ax), o = P(tri[t0 * 3]), xs = [], ys = []; let h0 = Infinity, h1 = -Infinity;
      for (let i = faceStart[f]; i < faceStart[f + 1]; i++) { const t = faceTris[i]; for (let k = 0; k < 3; k++) { const r = sub(P(tri[t * 3 + k]), o); xs.push(dot(r, u)); ys.push(dot(r, v)); const h = dot(r, ax); if (h < h0) h0 = h; if (h > h1) h1 = h; } }
      const c = fitCircle2(xs, ys);
      if (c) {
        let res = 0; for (let i = 0; i < xs.length; i++) res = Math.max(res, Math.abs(Math.hypot(xs[i] - c.cx, ys[i] - c.cy) - c.r));
        if (res <= 3e-3 * c.r + 1e-6 * tp.diag && c.r < 50 * tp.diag) {
          const base = add(o, add(mul(u, c.cx), mul(v, c.cy)));
          fi.kind = 'cyl'; fi.r = c.r; fi.d = ax; fi.p0 = add(base, mul(ax, h0)); fi.p1 = add(base, mul(ax, h1)); fi.h = h1 - h0;
          fi.span = Math.min(2 * Math.PI, A / (c.r * (fi.h || 1e-30))); fi.full = fi.span > 0.97 * 2 * Math.PI; if (fi.full) fi.span = 2 * Math.PI;
        }
      }
    }
    return fi;
  }

  /* ---- measure ---- ent: {type:'vertex'|'edge'|'face', id, pick:[x,y,z]}; off: body offset; returns geometry in root space */
  function geomOf(tp, ent, off) {
    off = off || [0, 0, 0]; const o = p => add(p, off), pick = ent.pick || null;
    if (ent.type === 'vertex') { const p = o([tp.wpos[ent.id * 3], tp.wpos[ent.id * 3 + 1], tp.wpos[ent.id * 3 + 2]]); return { k: 'point', p, pick: p }; }
    if (ent.type === 'edge') {
      const e = tp.edges[ent.id];
      if (e.kind === 'line') return { k: 'line', p: o(e.p), d: e.d, pick: pick || o(mul(add(e.p, e.q), 0.5)) };
      if (e.kind === 'circle' || e.kind === 'arc') return { k: 'point', p: o(e.c), n: e.n, center: true, pick: pick || o(e.c) };
      return { k: 'generic', pts: sample(e.pts, off), pick: pick || o([e.pts[0], e.pts[1], e.pts[2]]) };
    }
    const fi = faceInfo(tp, ent.id);
    if (fi.kind === 'plane') return { k: 'plane', p: o(fi.p), n: fi.n, pick: pick || o(fi.p) };
    if (fi.kind === 'cyl') return { k: 'line', p: o(fi.p0), d: fi.d, axis: true, pick: pick || o(fi.p0) };
    const idx = tp.faceTris.subarray(tp.faceStart[ent.id], tp.faceStart[ent.id + 1]), step = Math.max(1, Math.ceil(idx.length / 700)), pts = [];
    for (let i = 0; i < idx.length; i += step) for (let k = 0; k < 3; k++) { const v = tp.tri[idx[i] * 3 + k] * 3; pts.push(o([tp.wpos[v], tp.wpos[v + 1], tp.wpos[v + 2]])); }
    return { k: 'generic', pts, pick: pick || pts[0] };
  }
  function sample(flat, off) { const n = flat.length / 3, step = Math.max(1, Math.ceil(n / 1500)), out = []; for (let i = 0; i < n; i += step) out.push([flat[i * 3] + off[0], flat[i * 3 + 1] + off[1], flat[i * 3 + 2] + off[2]]); return out; }
  const RANK = { point: 0, line: 1, plane: 2, generic: 3 };
  const deg = r => r * 180 / Math.PI;
  const onLine = (L, p) => add(L.p, mul(L.d, dot(sub(p, L.p), L.d)));
  const onPlane = (Pn, p) => sub(p, mul(Pn.n, dot(sub(p, Pn.p), Pn.n)));

  /* returns {vals:[{name,v,t:'len'|'ang'}], seg:[P,Q]} ; mode 'normal' (shortest / perpendicular) or 'point' (between the picked points) */
  function pairMeasure(A, B, mode) {
    if (RANK[A.k] > RANK[B.k]) { const t = A; A = B; B = t; }
    const vals = [], key = A.k + '-' + B.k; let seg = [A.pick, B.pick], ang = null;
    if (key === 'line-line') { const c = Math.abs(dot(A.d, B.d)); if (c < 1 - 1e-9) ang = deg(Math.acos(Math.min(1, c))); }
    if (key === 'line-plane') { const s = Math.abs(dot(A.d, B.n)); if (s > 1e-7) ang = deg(Math.asin(Math.min(1, s))); }
    if (key === 'plane-plane') { const c = Math.abs(dot(A.n, B.n)); if (c < 1 - 1e-9) ang = deg(Math.acos(Math.min(1, c))); }
    if (mode === 'point') { vals.push({ name: 'Point to point', v: dist(seg[0], seg[1]), t: 'len' }); if (ang !== null) vals.push({ name: 'Angle', v: ang, t: 'ang' }); return { vals, seg }; }
    let d = null, name = 'Distance';
    if (key === 'point-point') { seg = [A.p, B.p]; d = dist(A.p, B.p); if (A.center && B.center) name = 'Center distance'; }
    else if (key === 'point-line') { seg = [A.p, onLine(B, A.p)]; d = dist(seg[0], seg[1]); if (B.axis) name = 'Distance to axis'; }
    else if (key === 'point-plane') { seg = [A.p, onPlane(B, A.p)]; d = dist(seg[0], seg[1]); }
    else if (key === 'line-line') {
      if (ang === null) { const p = onLine(A, A.pick); seg = [p, onLine(B, p)]; d = dist(seg[0], seg[1]); if (A.axis && B.axis) name = 'Axis distance'; }
      else {
        const w = sub(A.p, B.p), b = dot(A.d, B.d), dd = dot(A.d, w), e = dot(B.d, w), den = 1 - b * b, s = (b * e - dd) / den, t = (e - b * dd) / den;
        seg = [add(A.p, mul(A.d, s)), add(B.p, mul(B.d, t))]; d = dist(seg[0], seg[1]); name = 'Shortest distance';
      }
    }
    else if (key === 'line-plane') { if (ang === null) { const p = onLine(A, A.pick); seg = [p, onPlane(B, p)]; d = dist(seg[0], seg[1]); } else { d = dist(seg[0], seg[1]); name = 'Between picked points'; } }
    else if (key === 'plane-plane') { if (ang === null) { seg = [A.pick, onPlane(B, A.pick)]; d = dist(seg[0], seg[1]); } else { d = dist(seg[0], seg[1]); name = 'Between picked points'; } }
    else {
      const pa = A.k === 'generic' ? A.pts : null, pb = B.pts; let best = Infinity;
      const tryPt = (q, other) => { let f; if (other.k === 'point') f = other.p; else if (other.k === 'line') f = onLine(other, q); else f = onPlane(other, q); const x = dist(q, f); if (x < best) { best = x; seg = [q, f]; } };
      if (pa) for (const p of pa) for (const q of pb) { const x = dist(p, q); if (x < best) { best = x; seg = [p, q]; } }
      else for (const q of pb) tryPt(q, A);
      d = best; name = 'Shortest distance';
    }
    if (ang !== null) vals.push({ name: 'Angle', v: ang, t: 'ang' });
    vals.push({ name, v: d, t: 'len' });
    return { vals, seg };
  }

  function singleInfo(tp, ent) {
    const rows = [];
    if (ent.type === 'vertex') return { title: 'Vertex', rows };
    if (ent.type === 'edge') {
      const e = tp.edges[ent.id];
      if (e.kind === 'line') return { title: 'Straight edge', rows: [{ name: 'Length', v: e.len, t: 'len' }] };
      if (e.kind === 'circle') return { title: 'Circular edge', rows: [{ name: 'Diameter', v: 2 * e.r, t: 'len' }, { name: 'Circumference', v: e.len, t: 'len' }] };
      if (e.kind === 'arc') return { title: 'Arc edge', rows: [{ name: 'Radius', v: e.r, t: 'len' }, { name: 'Arc length', v: e.len, t: 'len' }, { name: 'Arc angle', v: deg(e.ang), t: 'ang' }] };
      return { title: 'Curved edge', rows: [{ name: 'Length', v: e.len, t: 'len' }] };
    }
    const fi = faceInfo(tp, ent.id);
    if (fi.kind === 'plane') { rows.push({ name: 'Area', v: fi.area, t: 'area' }, { name: 'Perimeter', v: fi.perim, t: 'len' }); if (fi.circ) rows.unshift({ name: 'Diameter', v: 2 * fi.circ.r, t: 'len' }); return { title: fi.circ ? 'Circular flat face' : 'Flat face', rows }; }
    if (fi.kind === 'cyl') {
      if (fi.full) rows.push({ name: 'Diameter', v: 2 * fi.r, t: 'len' }); else rows.push({ name: 'Radius', v: fi.r, t: 'len' }, { name: 'Arc length', v: fi.r * fi.span, t: 'len' });
      rows.push({ name: 'Length', v: fi.h, t: 'len' }, { name: 'Area', v: fi.area, t: 'area' }); return { title: fi.full ? 'Cylinder face' : 'Round face (partial)', rows };
    }
    return { title: 'Curved face', rows: [{ name: 'Area', v: fi.area, t: 'area' }] };
  }
  /* path length along an edge between two of its points (vertex ids), or null */
  function pathAlong(tp, e, va, vb) {
    const ia = e.vi.indexOf(va), ib = e.vi.indexOf(vb); if (ia < 0 || ib < 0) return null;
    const P = i => [e.pts[i * 3], e.pts[i * 3 + 1], e.pts[i * 3 + 2]]; let L = 0;
    for (let i = Math.min(ia, ib); i < Math.max(ia, ib); i++) L += dist(P(i), P(i + 1));
    if (e.kind === 'arc' || e.kind === 'circle') { const a = norm(sub(P(ia), e.c)), b = norm(sub(P(ib), e.c)); if (!e.closed) L = e.r * (e.ang * L / (function () { let s = 0; for (let i = 1; i < e.vi.length; i++) s += dist(P(i), P(i - 1)); return s; })()); else L = e.r * Math.acos(Math.max(-1, Math.min(1, dot(a, b)))); }
    return L;
  }

  const api = { buildTopo, faceInfo, geomOf, pairMeasure, singleInfo, pathAlong, V, eig3, fitCircle2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.Topo = api;
})(typeof window !== 'undefined' ? window : globalThis);
