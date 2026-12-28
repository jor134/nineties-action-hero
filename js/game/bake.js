// Light baked into the dojo's walls and floors (25 Dec, Jordan: "let's do the baked lighting"; under the dev lock while he compares).
// tools/bake_dojo.sh traces the light offline (lamps, glowing paper walls, bounces, soft shadows) and writes one brightness per point
// of a grid on every flat face; here each face is cut into that grid and coloured. Drawn unlit (the "Baked Textured" pipeline: the
// texture times that colour), so these surfaces cost no lamp work on any pixel. Heroes, hands and props keep the live lamps.
// File: 'BKD1', u32 hash of the faces it was made for, then per kind in order: per face u8 n, u8 m (0: never seen, left out) or for
// loose triangles u8 1; then RGB bytes, all kinds in order. A file made for other geometry is refused (null): bake again.
export function faces(g) {   // a Geo's flat quads, and the rest (posts, pedestals: round) as vertices with their own colours
  const quads = [], tris = [], P = k => [g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]];
  for (let i = 0; i < g.i.length;) {
    const [a, b, c, d, e, f] = g.i.slice(i, i + 6);
    if (b === a + 1 && c === a + 2 && d === a && e === a + 2 && f === a + 3) { const q = [P(a), P(b), P(c), P(f)]; if ([0, 1, 2].every(k => Math.abs(q[0][k] + q[2][k] - q[1][k] - q[3][k]) < 1e-6)) { quads.push(a); i += 6; continue; } }
    tris.push(a, b, c); i += 3;
  }
  const verts = [...new Set(tris)]; return { quads, tris, verts };
}
export function hash(G) {
  let h = 2166136261; const add = v => { v = Math.round(v * 1000) | 0; for (let k = 0; k < 4; k++) { h ^= (v >> (k * 8)) & 255; h = Math.imul(h, 16777619); } };
  for (const k of Object.keys(G)) { for (const v of G[k].p) add(v); for (const v of G[k].i) add(v / 1000); } return h >>> 0;
}
export function applyBake(G, buf) {
  const D = new DataView(buf), B = new Uint8Array(buf); if (B.length < 8 || String.fromCharCode(...B.slice(0, 4)) !== 'BKD1' || D.getUint32(4, true) !== hash(G)) return null;
  let o = 8; const F = {}, dims = {}; for (const k of Object.keys(G)) { F[k] = faces(G[k]); dims[k] = F[k].quads.map(() => [B[o++], B[o++]]); }
  const out = {}; let left = 0;
  for (const k of Object.keys(G)) {
    const g = G[k], pos = [], nrm = [], uv = [], col = [], idx = [], c = () => { col.push(B[o] / 255, B[o + 1] / 255, B[o + 2] / 255, 1); o += 3; };
    F[k].quads.forEach((a, qi) => {
      const [n, m] = dims[k][qi]; if (!n) { left++; return; } const b = pos.length / 3;
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const s = i / n, t = j / m;   // p0 to p1 is s, p0 to p3 is t
        for (let x = 0; x < 3; x++) { const at = v => g.p[(a + v) * 3 + x]; pos.push(at(0) + (at(1) - at(0)) * s + (at(3) - at(0)) * t); nrm.push(g.n[a * 3 + x]); }
        for (let x = 0; x < 2; x++) { const at = v => g.t[(a + v) * 2 + x]; uv.push(at(0) + (at(1) - at(0)) * s + (at(3) - at(0)) * t); } c(); }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = b + j * (n + 1) + i; idx.push(v, v + 1, v + n + 2, v, v + n + 2, v + n + 1); }
    });
    const at = new Map(); for (const v of F[k].verts) { at.set(v, pos.length / 3); for (let x = 0; x < 3; x++) { pos.push(g.p[v * 3 + x]); nrm.push(g.n[v * 3 + x]); } uv.push(g.t[v * 2], g.t[v * 2 + 1]); c(); }
    for (const v of F[k].tris) idx.push(at.get(v));
    const vc = pos.length / 3; if (vc) out[k] = { vertexCount: vc, pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv), col: new Float32Array(col), idx: vc > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
  }
  return o === B.length ? { meshes: out, left } : null;
}
// Light baked onto a map's pieces made in code (28 Dec: the Dam's rooms had none; tools/bake_map.py writes assets/<map>_geo.bin): the same
// pieces, cut finer where the light changes, with a colour on every point. 'loose' pieces (they move from game to game) are left out.
// File: 'BKG1', u32 hash of the pieces it was made for, u32 length of a JSON list [kind, points, indices], the list, then per kind
// positions f32x3, texture coordinates f32x2, normals s8x4, colours u8x4, indices u32
export const FIXED = G => Object.keys(G).filter(k => k !== 'loose' && G[k].count);
export const geoHash = G => hash(Object.fromEntries(FIXED(G).map(k => [k, G[k]])));
export function unpackGeo(G, buf) {
  const D = new DataView(buf), B = new Uint8Array(buf); if (B.length < 12 || String.fromCharCode(...B.slice(0, 4)) !== 'BKG1' || D.getUint32(4, true) !== geoHash(G)) return null;
  const n = D.getUint32(8, true), out = {}; let o = 12 + n;
  for (const [k, v, c] of JSON.parse(new TextDecoder().decode(B.slice(12, 12 + n)))) {
    const f = q => { const a = new Float32Array(buf.slice(o, o + q * 4)); o += q * 4; return a; }, pos = f(v * 3), uv = f(v * 2), nrm = new Float32Array(v * 3), col = new Float32Array(v * 4);
    for (let i = 0; i < v; i++) for (let x = 0; x < 3; x++) nrm[i * 3 + x] = D.getInt8(o + i * 4 + x) / 127; o += v * 4;
    for (let i = 0; i < v * 4; i++) col[i] = B[o + i] / 255; o += v * 4;
    const I = new Uint32Array(buf.slice(o, o + c * 4)); o += c * 4; out[k] = { vertexCount: v, pos, uv, nrm, col, idx: v > 65535 ? I : new Uint16Array(I) };
  }
  return o === B.length ? out : null;
}
