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
    /* smooth groups keep the shading as it was; what a click picks is one real face: a flat, a round or a free curve */
    const smooth = triFace, nS = nF; let faceFlat = null;
    if (!given) { const r = splitFaces({ wpos, tri, T, triN, triA, twin, sharp, diag }); triFace = r.face; nF = r.nF; faceFlat = r.flat; }
    const faceStart = new Uint32Array(nF + 1), faceTris = new Uint32Array(T);
    for (let t = 0; t < T; t++) faceStart[triFace[t] + 1]++;
    for (let f = 0; f < nF; f++) faceStart[f + 1] += faceStart[f];
    { const fill = faceStart.slice(0, nF); for (let t = 0; t < T; t++) faceTris[fill[triFace[t]]++] = t; }
    /* render corners: one per (welded vertex, face), angle-weighted smooth normal inside a face */
    const cidx = new Uint32Array(T * 3), cmap = new Map(); let nC = 0; const cv = [];
    for (let h = 0; h < T * 3; h++) {
      const key = tri[h] * nS + smooth[(h / 3) | 0]; let c = cmap.get(key);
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
    /* feature edges: face borders and open borders (a mesh face that runs smoothly into the next one has no line there) */
    let nE = 0; for (let h = 0; h < T * 3; h++) { const o = twin[h]; if (o < 0 || (h < o && (sharp[h] || smooth[(h / 3) | 0] !== smooth[(o / 3) | 0]))) nE++; }
    const feA = new Uint32Array(nE), feB = new Uint32Array(nE), feF1 = new Int32Array(nE), feF2 = new Int32Array(nE), segs = new Float32Array(nE * 6);
    nE = 0;
    for (let h = 0; h < T * 3; h++) {
      const o = twin[h], t = (h / 3) | 0; if (!(o < 0 || (h < o && (sharp[h] || smooth[t] !== smooth[(o / 3) | 0])))) continue;
      const a = tri[h], b = tri[t * 3 + (h - t * 3 + 1) % 3];
      feA[nE] = a; feB[nE] = b; feF1[nE] = triFace[t]; feF2[nE] = o < 0 ? -1 : triFace[(o / 3) | 0];
      segs.set([wpos[a * 3], wpos[a * 3 + 1], wpos[a * 3 + 2], wpos[b * 3], wpos[b * 3 + 1], wpos[b * 3 + 2]], nE * 6); nE++;
    }
    const topo = { wpos, tri, T, triFace, triN, triA, nF, given, faceFlat, faceStart, faceTris, cpos, cnorm, cidx, nC, segs, nE, feA, feB, feF1, feF2, twin, area, volume: Math.abs(vol), closed: open === 0, bbox: [mn, mx], diag, center: mul(add(mn, mx), 0.5), edges: [], verts: [], segEdge: new Int32Array(nE).fill(-1), _fi: new Map() };
    if (nE <= (opts.maxEdges || 400000)) buildChains(topo);
    return topo;
  }

  /* Mesh files carry no faces. Split the surface into the faces a person would point at:
     1. patches of triangles that lie in one plane; 2. rows of patches that lie on one cylinder become a round face;
     3. of what is left, a patch much wider than the smooth patches around it is a flat face; 4. the rest joins into free curves. */
  function splitFaces(q) {
    const { wpos, tri, T, triN, triA, twin, sharp, diag } = q, P = v => [wpos[v * 3], wpos[v * 3 + 1], wpos[v * 3 + 2]], N = t => [triN[t * 3], triN[t * 3 + 1], triN[t * 3 + 2]];
    const dst = h => { const t = (h / 3) | 0; return tri[t * 3 + (h - t * 3 + 1) % 3]; };
    /* how coarsely the file rounds its numbers: some programs keep only 3 decimals, which tilts narrow triangles */
    let err = 3e-7 * diag;
    for (const g of [1e-2, 1e-3, 1e-4, 1e-5]) { let ok = 1; for (let i = 0; i < wpos.length; i++) { const v = wpos[i], x = v / g; if (Math.abs(x - Math.round(x)) * g > 1e-7 * Math.abs(v) + 0.02 * g) { ok = 0; break; } } if (ok) { err = Math.max(err, g); break; } }
    if (err > 1e-3 * diag) err = 3e-7 * diag; /* a plain shape with round sizes, not a rounded file */
    const tol = Math.max(2e-5 * diag, 1.5 * err);
    /* 1. flat patches, largest triangle first so a sliver never sets the plane */
    const patch = new Int32Array(T).fill(-1), order = new Uint32Array(T), pn = [], pt = []; let nP = 0; const stack = [];
    for (let t = 0; t < T; t++) order[t] = t; order.sort((a, b) => triA[b] - triA[a]);
    for (let i = 0; i < T; i++) {
      const s = order[i]; if (patch[s] >= 0) continue; let n = N(s), d = dot(n, P(tri[s * 3])), seen = 0; const list = [s]; patch[s] = nP; stack.push(s);
      while (stack.length || (list.length > 2 && list.length > seen)) {
        if (!stack.length) { /* set the plane again from the whole patch, then see if more fits */
          seen = list.length; let m = [0, 0, 0], q0 = 0, a = 0; for (const t of list) { m = add(m, mul(N(t), triA[t])); a += triA[t]; } n = norm(m);
          for (const t of list) for (let k = 0; k < 3; k++) q0 += triA[t] * dot(n, P(tri[t * 3 + k])) / 3; d = q0 / a; for (const t of list) stack.push(t);
        }
        const t = stack.pop();
        for (let k = 0; k < 3; k++) {
          const o = twin[t * 3 + k]; if (o < 0) continue; const u = (o / 3) | 0; if (patch[u] >= 0) continue;
          let L = 0, off = 0; for (let j = 0; j < 3; j++) { const a = P(tri[u * 3 + j]); off = Math.max(off, Math.abs(dot(n, a) - d)); L = Math.max(L, dist(a, P(tri[u * 3 + (j + 1) % 3]))); }
          if (off > tol || len(cross(n, N(u))) > 0.0044 + 2 * err * L / (2 * triA[u] || 1e-30) || (dot(n, N(u)) < 0 && 2 * triA[u] / L > 4 * err)) continue;
          patch[u] = nP; list.push(u); stack.push(u);
        }
      }
      pn.push(n); pt.push(list); nP++;
    }
    /* patch neighbours over smooth edges, patch widths */
    const nb = new Array(nP).fill(null), width = new Float64Array(nP), area = new Float64Array(nP);
    for (let p = 0; p < nP; p++) {
      let A = 0, per = 0; const m = new Map();
      for (const t of pt[p]) { A += triA[t]; for (let k = 0; k < 3; k++) { const h = t * 3 + k, o = twin[h], r = o < 0 ? -1 : patch[(o / 3) | 0]; if (r === p) continue; per += dist(P(tri[h]), P(dst(h))); if (r < 0 || sharp[h]) continue; const l = m.get(r); if (l) l.push(h); else m.set(r, [h]); } }
      nb[p] = m; area[p] = A; width[p] = per ? 2 * A / per : Infinity;
    }
    /* the border two patches share, as one straight line, or null */
    const border = hs => {
      let a = P(tri[hs[0]]), b = P(dst(hs[0])), L = dist(a, b), best = L;
      for (let i = 1; i < hs.length; i++) { const u = P(tri[hs[i]]), v = P(dst(hs[i])); L += dist(u, v); for (const w of [u, v]) { const da = dist(w, a), db = dist(w, b); if (da > best && da >= db) { b = w; best = da; } else if (db > best) { a = w; best = db; } } }
      return best > 0 && (hs.length === 1 || L <= best * 1.001 + tol) ? { a, d: mul(sub(b, a), 1 / best), L: best } : null;
    };
    /* 2. round faces */
    const face = new Int32Array(nP).fill(-1), seen = new Uint8Array(nP), flat = []; let nF = 0;
    const far = (p, s, d) => { let best = null, bd = -1; for (const t of pt[p]) for (let k = 0; k < 3; k++) { const r = sub(P(tri[t * 3 + k]), s), v = sub(r, mul(d, dot(r, d))), l = len(v); if (l > bd) { bd = l; best = v; } } return best; };
    const round = (p, r0, hs) => {
      const e = border(hs); if (!e) return null; const s = e.a, d = e.d, a = far(p, s, d), b = far(r0, s, d), x = norm(a), y = cross(d, x);
      const ax = len(a), bx = dot(b, x), by = dot(b, y), w = Math.min(ax, len(b)); if (Math.abs(by) < 1e-12 * diag) return null;
      const cx = ax / 2, cy = (bx * bx + by * by - ax * bx) / (2 * by); let R = Math.hypot(cx, cy), c = add(s, add(mul(x, cx), mul(y, cy))); if (!(R < 50 * diag)) return null;
      let fit = Math.min(3e-4 * R, 0.03 * w) + 3e-6 * diag + 8 * err; const turn0 = len(cross(pn[p], pn[r0])), tilt = 0.05 * turn0 + 3e-4 + 2 * err / w;
      const ok = r => { if (Math.abs(dot(pn[r], d)) > tilt) return false; let bad = 0; for (const t of pt[r]) for (let k = 0; k < 3; k++) { const v = sub(P(tri[t * 3 + k]), c); if (Math.abs(len(sub(v, mul(d, dot(v, d)))) - R) > fit) { bad += triA[t]; if (bad > 0.03 * area[r]) return false; break; } } return true; }; /* a stray sliver may cling to a strip */
      if (!ok(p) || !ok(r0)) return null; const got = new Set([p, r0]), todo = [p, r0];
      /* a circle through three close points is rough in a rounded file, so fit it again as strips join */
      let xs = [], ys = [], next = 3; const take = r => { for (const t of pt[r]) for (let k = 0; k < 3; k++) { const v = sub(P(tri[t * 3 + k]), s); xs.push(dot(v, x)); ys.push(dot(v, y)); } };
      const refit = () => { const f = fitCircle2(xs, ys); if (!f || !(f.r < 50 * diag)) return; R = f.r; c = add(s, add(mul(x, f.cx), mul(y, f.cy))); fit = Math.min(3e-4 * R, 0.03 * w) + 3e-6 * diag + (got.size < 6 ? 8 : 2) * err; };
      take(p); take(r0);
      while (todo.length) { const u = todo.pop(); for (const [r, h2] of nb[u]) { if (face[r] >= 0 || got.has(r)) continue; const e2 = border(h2); if (!e2 || len(cross(e2.d, d)) > tilt + 2 * tol / e2.L || !ok(r)) continue; got.add(r); todo.push(r); take(r); if (got.size >= next) { next = next < 8 ? next + 1 : next * 2; refit(); } } }
      /* a flat between two equal strips also lies on a circle, so strips must be about as wide as each other */
      const ws = [...got].map(r => width[r]).sort((a, b) => a - b), n = ws.length;
      if (n < 3 || (n === 3 && ws[2] > 1.2 * ws[0]) || ws[n - 1] > 2.5 * ws[n >> 1]) return null;
      /* a neat next strip that did not fit means a cone, ring or ball, not a cylinder */
      let twins = 0;
      for (const g of got) { let tw = 0; for (const [r, h2] of nb[g]) {
        if (got.has(r) || Math.abs(width[r] - width[g]) > 0.25 * width[g]) continue; const e2 = border(h2);
        if (!e2 || len(cross(e2.d, d)) > 0.25) { if (Math.abs(area[r] - area[g]) < 0.3 * area[g]) tw = 1; continue; }
        const turn = len(cross(pn[g], pn[r])), own = Math.min(1, w / R); if (Math.abs(turn - own) < 0.25 * own) { if (n > 3) got.forEach(x => { seen[x]++; }); return null; }
      } twins += tw; }
      if (twins <= n / 2) return got;
      got.forEach(g => { seen[g]++; }); return null; /* rows of like strips side by side: also a ring or a ball */
    };
    for (let p = 0; p < nP; p++) {
      if (face[p] >= 0 || seen[p] > 1 || pt[p].length < 2) continue; let tries = 0;
      for (const [r, hs] of nb[p]) { if (face[r] >= 0) continue; if (++tries > 12 || seen[p] > 1) break; /* a few failed tries are enough, or big rings take minutes */ const got = round(p, r, hs); if (got) { got.forEach(g => { face[g] = nF; }); flat.push(0); nF++; break; } }
    }
    const nR = nF;
    /* 3. flat faces */
    const isFlat = new Uint8Array(nP);
    for (let p = 0; p < nP; p++) {
      if (face[p] >= 0) continue; let L = 0, W = 0;
      for (const [r, hs] of nb[p]) { if (face[r] >= 0) continue; let l = 0; for (const h of hs) l += dist(P(tri[h]), P(dst(h))); L += l; W += l * width[r]; }
      if (!L || width[p] > 3 * W / L) isFlat[p] = 1;
    }
    for (let p = 0; p < nP; p++) if (isFlat[p]) { face[p] = nF++; flat.push(1); }
    /* 4. free curves; one or two lone patches are flats that meet at a shallow angle */
    for (let p = 0; p < nP; p++) {
      if (face[p] >= 0) continue; const g = [p]; face[p] = nF; for (let i = 0; i < g.length; i++) for (const r of nb[g[i]].keys()) if (face[r] < 0) { face[r] = nF; g.push(r); }
      if (g.length <= 2) g.forEach(r => { face[r] = nF++; flat.push(1); }); else { nF++; flat.push(0); }
    }
    /* a small round caught inside a free curve belongs to that curve */
    const kind = new Int8Array(nF), fA = new Float64Array(nF), into = new Int32Array(nF).fill(-1); flat.forEach((x, f) => { kind[f] = x ? 1 : 0; }); for (let f = nR; f < nF; f++) if (!flat[f]) kind[f] = 2;
    for (let p = 0; p < nP; p++) fA[face[p]] += area[p];
    const edgeTo = new Map(), all = new Float64Array(nR);
    for (let p = 0; p < nP; p++) { const f = face[p]; if (f >= nR) continue; for (const [r, hs] of nb[p]) { const g = face[r]; if (g === f) continue; let l = 0; for (const h of hs) l += dist(P(tri[h]), P(dst(h))); all[f] += l; if (kind[g] === 2) { let m = edgeTo.get(f); if (!m) edgeTo.set(f, m = new Map()); m.set(g, (m.get(g) || 0) + l); } } }
    for (const [f, m] of edgeTo) for (const [g, l] of m) if (l > 0.5 * all[f] && fA[f] < 0.1 * fA[g]) into[f] = g;
    for (let p = 0; p < nP; p++) if (into[face[p]] >= 0) face[p] = into[face[p]];
    /* number the faces in file order */
    const out = new Int32Array(T), no = new Int32Array(nF).fill(-1), fl = []; let n = 0;
    for (let t = 0; t < T; t++) { const f = face[patch[t]]; if (no[f] < 0) { no[f] = n++; fl.push(flat[f]); } out[t] = no[f]; }
    return { face: out, nF: n, flat: fl };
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
      if (tp.faceFlat ? !tp.faceFlat[f] : dot(n, nm) < 1 - 2e-5) planar = false;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M[r][c] += a * n[r] * n[c];
    }
    const P = v => [wpos[v * 3], wpos[v * 3 + 1], wpos[v * 3 + 2]], t0 = faceTris[faceStart[f]];
    if (planar) {
      fi.kind = 'plane'; fi.n = nm; fi.p = P(tri[t0 * 3]); let per = 0;
      for (let i = faceStart[f]; i < faceStart[f + 1]; i++) { const t = faceTris[i]; for (let k = 0; k < 3; k++) { const o = twin[t * 3 + k]; if (o < 0 || triFace[(o / 3) | 0] !== f) per += dist(P(tri[t * 3 + k]), P(tri[t * 3 + (k + 1) % 3])); } }
      fi.perim = per; const es = tp.edges.filter(e => e.f1 === f || e.f2 === f);
      if (es.length === 1 && es[0].kind === 'circle' && Math.abs(per - es[0].len) < 0.02 * per) { fi.circ = { c: es[0].c, r: es[0].r }; fi.perim = es[0].len; fi.area = Math.PI * es[0].r * es[0].r; }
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
    off = off || [0, 0, 0]; const o = p => add(p, off), pick = ent.pick || null, tol = 1e-4 * tp.diag;
    const span = (a, b) => { const d = norm(sub(b, a)), L = dist(a, b), pts = []; for (let i = 0; i <= 20; i++) pts.push(add(a, mul(d, L * i / 20))); return { tol, pts, near: p => add(a, mul(d, Math.max(0, Math.min(L, dot(sub(p, a), d))))) }; };
    if (ent.type === 'vertex') { const p = o([tp.wpos[ent.id * 3], tp.wpos[ent.id * 3 + 1], tp.wpos[ent.id * 3 + 2]]); return { k: 'point', p, pick: p, near: () => p, tol: 1e-4 * tp.diag }; }
    if (ent.type === 'edge') {
      const e = tp.edges[ent.id];
      if (e.kind === 'line') return Object.assign(span(o(e.p), o(e.q)), { k: 'line', p: o(e.p), d: e.d, pick: pick || o(mul(add(e.p, e.q), 0.5)) });
      if (e.kind === 'circle' || e.kind === 'arc') return { k: 'point', p: o(e.c), n: e.n, center: true, pick: pick || o(e.c), near: () => o(e.c), tol };
      return { k: 'generic', pts: sample(e.pts, off), pick: pick || o([e.pts[0], e.pts[1], e.pts[2]]) };
    }
    const fi = faceInfo(tp, ent.id);
    const idx = tp.faceTris.subarray(tp.faceStart[ent.id], tp.faceStart[ent.id + 1]);
    if (fi.kind === 'plane') {
      const pts = [], st = Math.max(1, Math.ceil(idx.length / 300)), C = (t, k) => { const v = tp.tri[t * 3 + k] * 3; return [tp.wpos[v], tp.wpos[v + 1], tp.wpos[v + 2]]; };
      for (let i = 0; i < idx.length; i += st) { const a = C(idx[i], 0), b = C(idx[i], 1), c = C(idx[i], 2); pts.push(o(mul(add(add(a, b), c), 1 / 3)), o(mul(add(a, b), 0.5)), o(mul(add(b, c), 0.5)), o(mul(add(c, a), 0.5))); }
      const near = p => { const w = sub(p, off); let best = null, bd = Infinity; for (let i = 0; i < idx.length; i++) { const r = nearTri(w, C(idx[i], 0), C(idx[i], 1), C(idx[i], 2)), d = dist(r, w); if (d < bd) { bd = d; best = r; } } return o(best); };
      return { k: 'plane', p: o(fi.p), n: fi.n, pick: pick || o(fi.p), pts, near, tol, on: p => faceIndex(tp, ent.id).hit(sub(p, off), tol) };
    }
    if (fi.kind === 'cyl') return Object.assign(span(o(fi.p0), o(fi.p1)), { k: 'line', p: o(fi.p0), d: fi.d, axis: true, pick: pick || o(fi.p0) });
    const step = Math.max(1, Math.ceil(idx.length / 700)), pts = [];
    for (let i = 0; i < idx.length; i += step) for (let k = 0; k < 3; k++) { const v = tp.tri[idx[i] * 3 + k] * 3; pts.push(o([tp.wpos[v], tp.wpos[v + 1], tp.wpos[v + 2]])); }
    return { k: 'generic', pts, pick: pick || pts[0] };
  }
  function sample(flat, off) { const n = flat.length / 3, step = Math.max(1, Math.ceil(n / 1500)), out = []; for (let i = 0; i < n; i += step) out.push([flat[i * 3] + off[0], flat[i * 3 + 1] + off[1], flat[i * 3 + 2] + off[2]]); return out; }
  /* does a point lie on a flat face? The triangles sit in a tree of boxes in the face's own plane, so a face with many holes costs a few triangles per question, not all of them.
     Kept per face; tests = triangles looked at so far. */
  function faceIndex(tp, f) {
    if (!tp._ix) tp._ix = new Map(); let ix = tp._ix.get(f); if (ix) return ix;
    const { tri, wpos } = tp, [u, v] = basis(faceInfo(tp, f).n), T = tp.faceTris.slice(tp.faceStart[f], tp.faceStart[f + 1]), m = T.length, bb = new Float64Array(m * 4), ord = new Uint32Array(m);
    const C = (t, k) => { const i = tri[t * 3 + k] * 3; return [wpos[i], wpos[i + 1], wpos[i + 2]]; };
    const grow = (b, i, x0, y0, x1, y1) => { if (x0 < b[i]) b[i] = x0; if (y0 < b[i + 1]) b[i + 1] = y0; if (x1 > b[i + 2]) b[i + 2] = x1; if (y1 > b[i + 3]) b[i + 3] = y1; };
    for (let i = 0; i < m; i++) { ord[i] = i; bb.set([Infinity, Infinity, -Infinity, -Infinity], i * 4); for (let k = 0; k < 3; k++) { const p = C(T[i], k), x = dot(p, u), y = dot(p, v); grow(bb, i * 4, x, y, x, y); } }
    /* node: box + either two child nodes (a, b) or a run of ord (a = -1 - start, b = end) */
    const box = [], na = [], nb = [], node = () => { box.push(Infinity, Infinity, -Infinity, -Infinity); na.push(0); return nb.push(0) - 1; }, todo = [[node(), 0, m]];
    while (todo.length) {
      const [n, s, e] = todo.pop(), mid = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = s; i < e; i++) { const b = ord[i] * 4, x = bb[b] + bb[b + 2], y = bb[b + 1] + bb[b + 3]; grow(box, n * 4, bb[b], bb[b + 1], bb[b + 2], bb[b + 3]); grow(mid, 0, x, y, x, y); }
      const ax = mid[2] - mid[0] >= mid[3] - mid[1] ? 0 : 1, cut = (mid[ax] + mid[ax + 2]) / 2; let j = s;
      if (e - s > 4) for (let i = s; i < e; i++) { const b = ord[i] * 4 + ax; if (bb[b] + bb[b + 2] < cut) { const t = ord[i]; ord[i] = ord[j]; ord[j++] = t; } }
      if (j === s || j === e) { na[n] = -1 - s; nb[n] = e; continue; }
      na[n] = node(); nb[n] = node(); todo.push([na[n], s, j], [nb[n], j, e]);
    }
    ix = {
      tests: 0,
      hit(p, tol) {
        const x = dot(p, u), y = dot(p, v), st = [0], out = (b, i) => x < b[i] - tol || y < b[i + 1] - tol || x > b[i + 2] + tol || y > b[i + 3] + tol;
        while (st.length) {
          const n = st.pop(); if (out(box, n * 4)) continue; if (na[n] >= 0) { st.push(na[n], nb[n]); continue; }
          for (let i = -1 - na[n]; i < nb[n]; i++) { const q = ord[i]; if (out(bb, q * 4)) continue; ix.tests++; if (dist(nearTri(p, C(T[q], 0), C(T[q], 1), C(T[q], 2)), p) <= tol) return true; }
        }
        return false;
      },
    };
    tp._ix.set(f, ix); return ix;
  }
  /* nearest point of triangle abc to p */
  function nearTri(p, a, b, c) {
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, mul(ab, d1 / (d1 - d3)));
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, mul(ac, d2 / (d2 - d6)));
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, mul(sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
    const k = 1 / (va + vb + vc); return add(a, add(mul(ab, vb * k), mul(ac, vc * k)));
  }
  /* parallel picks: put the square-on line where it touches both picked items, as near to the clicks as it can */
  function squareOn(A, B) {
    const foot = (X, p) => X.k === 'plane' ? onPlane(X, p) : onLine(X, p), on = (X, p) => X.on ? X.on(p) : dist(X.near(p), p) <= X.tol, mid = mul(add(A.pick, B.pick), 0.5);
    const a0 = foot(A, A.pick), b0 = foot(B, a0); if (on(B, b0) && on(A, a0)) return [a0, b0];
    const a1 = foot(A, foot(B, B.pick)), b1 = foot(B, a1); if (on(A, a1) && on(B, b1)) return [a1, b1];
    const c = []; [...A.pts, ...B.pts].forEach(p => { const a = foot(A, p); c.push([a, foot(B, a)]); }); /* always A first, then B: from a face to an edge beside it, the way back would be slanted */
    c.forEach(x => { x.d = dist(mul(add(x[0], x[1]), 0.5), mid); }); c.sort((x, y) => x.d - y.d);
    for (const x of c) if (on(A, x[0]) && on(B, x[1])) return [x[0], x[1]];
    return [a0, b0];
  }
  const RANK = { point: 0, line: 1, plane: 2, generic: 3 };
  const PARS = Math.sin(0.02 * Math.PI / 180), PAR = Math.cos(0.02 * Math.PI / 180); /* under 0.02 degrees counts as parallel (mesh rounding) */
  const deg = r => r * 180 / Math.PI;
  const onLine = (L, p) => add(L.p, mul(L.d, dot(sub(p, L.p), L.d)));
  const onPlane = (Pn, p) => sub(p, mul(Pn.n, dot(sub(p, Pn.p), Pn.n)));

  /* returns {vals:[{name,v,t:'len'|'ang'}], seg:[P,Q], ext:[[P,Q]..]} (ext: thin helper lines from an end that lies off the picked item back to it); mode 'normal' (shortest / perpendicular) or 'point' (between the picked points) */
  function pairMeasure(A, B, mode) {
    if (RANK[A.k] > RANK[B.k]) { const t = A; A = B; B = t; }
    const vals = [], key = A.k + '-' + B.k; let seg = [A.pick, B.pick], ang = null;
    if (key === 'line-line') { const c = Math.abs(dot(A.d, B.d)); if (c < PAR) ang = deg(Math.acos(Math.min(1, c))); }
    if (key === 'line-plane') { const s = Math.abs(dot(A.d, B.n)); if (s > PARS) ang = deg(Math.asin(Math.min(1, s))); }
    if (key === 'plane-plane') { const c = Math.abs(dot(A.n, B.n)); if (c < PAR) ang = deg(Math.acos(Math.min(1, c))); }
    if (mode === 'point') { vals.push({ name: 'Point to point', v: dist(seg[0], seg[1]), t: 'len' }); if (ang !== null) vals.push({ name: 'Angle', v: ang, t: 'ang' }); return { vals, seg, ext: [] }; }
    let d = null, name = 'Distance';
    if (key === 'point-point') { seg = [A.p, B.p]; d = dist(A.p, B.p); if (A.center && B.center) name = 'Center distance'; }
    else if (key === 'point-line') { seg = [A.p, onLine(B, A.p)]; d = dist(seg[0], seg[1]); if (B.axis) name = 'Distance to axis'; }
    else if (key === 'point-plane') { seg = [A.p, onPlane(B, A.p)]; d = dist(seg[0], seg[1]); }
    else if (key === 'line-line') {
      if (ang === null) { seg = squareOn(A, B); d = dist(seg[0], seg[1]); if (A.axis && B.axis) name = 'Axis distance'; }
      else {
        const w = sub(A.p, B.p), b = dot(A.d, B.d), dd = dot(A.d, w), e = dot(B.d, w), den = 1 - b * b, s = (b * e - dd) / den, t = (e - b * dd) / den;
        seg = [add(A.p, mul(A.d, s)), add(B.p, mul(B.d, t))]; d = dist(seg[0], seg[1]); name = 'Shortest distance';
      }
    }
    else if (key === 'line-plane') { if (ang === null) { seg = squareOn(A, B); d = dist(seg[0], seg[1]); } else { d = dist(seg[0], seg[1]); name = 'Between picked points'; } }
    else if (key === 'plane-plane') { if (ang === null) { seg = squareOn(A, B); d = dist(seg[0], seg[1]); } else { d = dist(seg[0], seg[1]); name = 'Between picked points'; } }
    else {
      const pa = A.k === 'generic' ? A.pts : null, pb = B.pts; let best = Infinity;
      const tryPt = (q, other) => { let f; if (other.k === 'point') f = other.p; else if (other.k === 'line') f = onLine(other, q); else f = onPlane(other, q); const x = dist(q, f); if (x < best) { best = x; seg = [q, f]; } };
      if (pa) for (const p of pa) for (const q of pb) { const x = dist(p, q); if (x < best) { best = x; seg = [p, q]; } }
      else for (const q of pb) tryPt(q, A);
      d = best; name = 'Shortest distance';
    }
    if (ang !== null) vals.push({ name: 'Angle', v: ang, t: 'ang' });
    vals.push({ name, v: d, t: 'len' });
    const ext = []; if (name !== 'Between picked points') [A, B].forEach((X, i) => { if (!X.near) return; const q = X.near(seg[i]); if (dist(q, seg[i]) > X.tol) ext.push([seg[i], q]); });
    return { vals, seg, ext };
  }
  /* the line that one pick's first value is measured along (length, diameter, radius), or null (an area has none) */
  function singleSeg(tp, ent, off) {
    off = off || [0, 0, 0]; const o = p => add(p, off), pick = ent.pick ? sub(ent.pick, off) : null;
    const across = (c, n, r, full) => { let v = pick ? sub(pick, c) : [0, 0, 0]; v = sub(v, mul(n, dot(v, n))); v = len(v) > 1e-3 * r ? norm(v) : basis(n)[0]; return [o(full ? sub(c, mul(v, r)) : c), o(add(c, mul(v, r)))]; };
    if (ent.type === 'edge') { const e = tp.edges[ent.id]; return e.kind === 'line' ? [o(e.p), o(e.q)] : e.kind === 'circle' || e.kind === 'arc' ? across(e.c, e.n, e.r, e.kind === 'circle') : null; }
    if (ent.type !== 'face') return null; const fi = faceInfo(tp, ent.id);
    if (fi.circ) return across(fi.circ.c, fi.n, fi.circ.r, true);
    if (fi.kind === 'cyl') { const c = pick ? add(fi.p0, mul(fi.d, dot(sub(pick, fi.p0), fi.d))) : mul(add(fi.p0, fi.p1), 0.5); return across(c, fi.d, fi.r, fi.full); }
    return null;
  }
  /* outline of one face as pairs of points, flat xyz list */
  function faceBorder(tp, f) {
    const out = []; for (let i = tp.faceStart[f]; i < tp.faceStart[f + 1]; i++) { const t = tp.faceTris[i]; for (let k = 0; k < 3; k++) { const x = tp.twin[t * 3 + k]; if (x >= 0 && tp.triFace[(x / 3) | 0] === f) continue; for (const v of [tp.tri[t * 3 + k], tp.tri[t * 3 + (k + 1) % 3]]) out.push(tp.wpos[v * 3], tp.wpos[v * 3 + 1], tp.wpos[v * 3 + 2]); } }
    return out;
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

  const api = { buildTopo, faceInfo, geomOf, pairMeasure, singleInfo, singleSeg, faceBorder, faceIndex, pathAlong, V, eig3, fitCircle2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.Topo = api;
})(typeof window !== 'undefined' ? window : globalThis);
