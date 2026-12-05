// Progressive mesh simplification for the in-game mesh editor (a port of tools/qem.c in "keep lock" mode: quadric error,
// Garland & Heckbert). Every collapse moves a vertex onto one of its neighbours, so no new vertices are made: a simpler mesh
// is only a new index list over the original vertices (texture coordinates and skin weights come along untouched).
// The whole collapse order down to `floor` triangles is worked out once (prepare); after that any triangle count is a quick
// replay of the first k collapses (at), so the slider in the headset is instant.
// Open edges (holes, texture seams: glTF splits vertices there) are held by heavy planes and their corners never move, so
// nothing cracks.

function heapPush(H, it) { const h = H.a; let i = h.length; h.push(it); while (i > 0) { const p = (i - 1) >> 1; if (h[p].cost <= it.cost) break; h[i] = h[p]; i = p; } h[i] = it; }
function heapPop(H) {
  const h = H.a, top = h[0], last = h.pop(); if (!h.length) return top;
  let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i, c = last.cost; if (l < h.length && h[l].cost < c) { m = l; c = h[l].cost; } if (r < h.length && h[r].cost < c) m = r; if (m === i) break; h[i] = h[m]; i = m; }
  h[i] = last; return top;
}

// P: Float32Array/Float64Array xyz, I: index array (triangles). Returns { collapses: Int32Array [b0,a0,b1,a1,...] (b moved onto a),
// live: Int32Array (triangles left after k collapses, live[0] = start), nt, nv }
export function prepare(P, I, floor = 500, progress = null) {
  const nv = P.length / 3, nt = I.length / 3, T = Int32Array.from(I), dead = new Uint8Array(nt), vdead = new Uint8Array(nv), stamp = new Int32Array(nv);
  const Q = new Float64Array(nv * 10), locked = new Uint8Array(nv), adj = Array.from({ length: nv }, () => []);
  const qplane = (v, a, b, c, d, w) => { const q = v * 10; Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b; Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d; };
  const fn = f => { const a = T[f * 3] * 3, b = T[f * 3 + 1] * 3, c = T[f * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  for (let f = 0; f < nt; f++) {
    const n = fn(f), l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-18 || T[f * 3] === T[f * 3 + 1] || T[f * 3 + 1] === T[f * 3 + 2] || T[f * 3] === T[f * 3 + 2]) { dead[f] = 1; continue; }
    const a = n[0] / l, b = n[1] / l, c = n[2] / l, p = T[f * 3] * 3, d = -(a * P[p] + b * P[p + 1] + c * P[p + 2]);
    for (let k = 0; k < 3; k++) { qplane(T[f * 3 + k], a, b, c, d, l * 0.5); adj[T[f * 3 + k]].push(f); }
  }
  const H = { a: [] };
  const evaluate = (a, b) => {   // the cheaper end to keep (keep mode: only the two ends are candidates)
    let best = a, bc = Infinity;
    for (const v of [a, b]) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let e = 0;
      for (const s of [a, b]) { const q = s * 10; e += Q[q] * x * x + 2 * Q[q + 1] * x * y + 2 * Q[q + 2] * x * z + 2 * Q[q + 3] * x + Q[q + 4] * y * y + 2 * Q[q + 5] * y * z + 2 * Q[q + 6] * y + Q[q + 7] * z * z + 2 * Q[q + 8] * z + Q[q + 9]; }
      if (e < bc) { bc = e; best = v; } }
    heapPush(H, { cost: Math.max(0, bc), a, b, sa: stamp[a], sb: stamp[b], keep: best });
  };
  // edges: open ones (used by one face) get a plane upright to the face, heavily weighted, and their corners are locked
  const E = new Map();
  for (let f = 0; f < nt; f++) if (!dead[f]) for (let k = 0; k < 3; k++) { let a = T[f * 3 + k], b = T[f * 3 + (k + 1) % 3]; if (a > b) [a, b] = [b, a]; const key = a * nv + b; E.set(key, (E.get(key) || 0) + 1); }
  for (const [key, cnt] of E) {
    const a = Math.floor(key / nv), b = key % nv;
    if (cnt === 1) {
      locked[a] = 1; locked[b] = 1;
      const f = adj[a].find(g => !dead[g] && (T[g * 3] === b || T[g * 3 + 1] === b || T[g * 3 + 2] === b));
      if (f !== undefined) { const n = fn(f), e = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
        const c = [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]], l = Math.hypot(c[0], c[1], c[2]), el2 = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
        if (l > 1e-18) { c[0] /= l; c[1] /= l; c[2] /= l; const d = -(c[0] * P[a * 3] + c[1] * P[a * 3 + 1] + c[2] * P[a * 3 + 2]); qplane(a, c[0], c[1], c[2], d, el2 * 1000); qplane(b, c[0], c[1], c[2], d, el2 * 1000); } }
    }
    evaluate(a, b);
  }
  // a collapse that turns a face over (or folds it more than ~70 degrees) is refused
  const flips = (v, other, to) => {
    for (const f of adj[v]) { if (dead[f]) continue; const t0 = T[f * 3], t1 = T[f * 3 + 1], t2 = T[f * 3 + 2]; if (t0 === other || t1 === other || t2 === other) continue;
      const n0 = fn(f); T[f * 3] = t0 === v ? to : t0; T[f * 3 + 1] = t1 === v ? to : t1; T[f * 3 + 2] = t2 === v ? to : t2; const n1 = fn(f); T[f * 3] = t0; T[f * 3 + 1] = t1; T[f * 3 + 2] = t2;
      const l0 = Math.hypot(n0[0], n0[1], n0[2]), l1 = Math.hypot(n1[0], n1[1], n1[2]); if (l1 < 1e-18) return true; if (l0 < 1e-18) continue;
      if ((n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2]) / (l0 * l1) < 0.3) return true; }
    return false;
  };
  let live = 0; for (let f = 0; f < nt; f++) live += !dead[f];
  const col = [], lv = [live], mark = new Int32Array(nv); let markId = 0, steps = 0;
  while (live > floor && H.a.length) {
    const it = heapPop(H); let a = it.a, b = it.b;
    if (vdead[a] || vdead[b] || it.sa !== stamp[a] || it.sb !== stamp[b]) continue;
    if (it.keep === b) [a, b] = [b, a];                 // a is kept, b moves onto it
    if (locked[a] && locked[b]) continue;
    if (locked[b]) [a, b] = [b, a];                     // never move a locked corner
    if (flips(b, a, a)) continue;
    // link condition: the ends may share only the third corners of the faces on the edge, or the surface tears
    markId++; let shared = 0, edgeFaces = 0;
    for (const f of adj[a]) if (!dead[f]) for (let k = 0; k < 3; k++) mark[T[f * 3 + k]] = markId;
    for (const f of adj[b]) if (!dead[f] && (T[f * 3] === a || T[f * 3 + 1] === a || T[f * 3 + 2] === a)) edgeFaces++;
    markId++;
    for (const f of adj[b]) { if (dead[f]) continue; for (let k = 0; k < 3; k++) { const v = T[f * 3 + k]; if (v === a || v === b) continue; if (mark[v] === markId - 1) { mark[v] = markId; shared++; } } }
    if (shared > edgeFaces) continue;
    for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k];
    for (const f of adj[b]) { if (dead[f]) continue;
      if (T[f * 3] === a || T[f * 3 + 1] === a || T[f * 3 + 2] === a) { dead[f] = 1; live--; }
      else { for (let k = 0; k < 3; k++) if (T[f * 3 + k] === b) T[f * 3 + k] = a; adj[a].push(f); } }
    vdead[b] = 1; stamp[a]++; adj[b] = []; adj[a] = adj[a].filter(f => !dead[f]);
    col.push(b, a); lv.push(live);
    markId++;
    for (const f of adj[a]) for (let k = 0; k < 3; k++) { const v = T[f * 3 + k]; if (v !== a && mark[v] !== markId) { mark[v] = markId; evaluate(a, v); } }
    if (progress && (++steps & 4095) === 0) progress(live);
  }
  return { collapses: Int32Array.from(col), live: Int32Array.from(lv), nt, nv };
}

// the index list for about `target` triangles: replay the first k collapses, drop the faces that closed up
export function at(S, I, target) {
  let lo = 0, hi = S.live.length - 1;   // first k with live[k] <= target
  if (target >= S.live[0]) hi = 0; else { while (lo < hi) { const m = (lo + hi) >> 1; if (S.live[m] <= target) hi = m; else lo = m + 1; } }
  const k = hi, par = new Int32Array(S.nv); for (let v = 0; v < S.nv; v++) par[v] = v;
  for (let i = 0; i < k; i++) par[S.collapses[i * 2]] = S.collapses[i * 2 + 1];
  const find = v => { let r = v; while (par[r] !== r) r = par[r]; while (par[v] !== r) { const n = par[v]; par[v] = r; v = n; } return r; };
  const out = new Uint32Array(I.length); let n = 0;
  const keep = new Uint8Array(I.length / 3);   // which input faces survive (for splitting the result back into its parts)
  for (let f = 0; f < I.length / 3; f++) { const a = find(I[f * 3]), b = find(I[f * 3 + 1]), c = find(I[f * 3 + 2]); if (a === b || b === c || a === c) continue; out[n++] = a; out[n++] = b; out[n++] = c; keep[f] = 1; }
  return { I: out.subarray(0, n), tris: n / 3, keep, steps: k };
}

// Corners that share a position and texture coordinate (split only for hard normals) are made one vertex first, or every
// hard edge would read as an open edge and be locked. UV may be null. Returns the index list over the first copy of each.
export function weld(P, UV, I, part = null) {   // part: each vertex's primitive (corners are only welded within one part)
  const m = new Map(), canon = new Int32Array(P.length / 3);
  for (let v = 0; v < canon.length; v++) {
    const k = (part ? part[v] + ':' : '') + Math.round(P[v * 3] * 1e5) + ',' + Math.round(P[v * 3 + 1] * 1e5) + ',' + Math.round(P[v * 3 + 2] * 1e5) + (UV ? ',' + Math.round(UV[v * 2] * 1e6) + ',' + Math.round(UV[v * 2 + 1] * 1e6) : '');
    const c = m.get(k); if (c === undefined) { m.set(k, v); canon[v] = v; } else canon[v] = c;
  }
  return Uint32Array.from(I, v => canon[v]);
}
