// Minimal glTF binary (.glb) reading and writing for the in-game rigger: positions, normals, UVs, indices, node transforms,
// skins (joint names, parents, inverse bind matrices), and a writer for one skinned mesh with one texture.
const TYPES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

export function parseGlb(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a .glb file');
  const jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl)));
  const bin = u8.subarray(20 + jl + 8, 20 + jl + 8 + dv.getUint32(20 + jl, true));
  return { json, bin };
}
export function accessor(G, i) {
  const a = G.json.accessors[i], v = G.json.bufferViews[a.bufferView], n = TYPES[a.type], T = COMP[a.componentType], sz = T.BYTES_PER_ELEMENT;
  const off = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * sz, out = new Float32Array(a.count * n);
  const dv = new DataView(G.bin.buffer, G.bin.byteOffset, G.bin.byteLength);
  const rd = { 5120: o => dv.getInt8(o), 5121: o => dv.getUint8(o), 5122: o => dv.getInt16(o, true), 5123: o => dv.getUint16(o, true), 5125: o => dv.getUint32(o, true), 5126: o => dv.getFloat32(o, true) }[a.componentType];
  const norm = a.normalized ? { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType] : 1;
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = rd(off + k * stride + c * sz) / norm;
  return out;
}
const mat = (n) => {
  if (n.matrix) return Float64Array.from(n.matrix);
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return Float64Array.from([(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]);
};
export const mmul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
export const mpt = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
export function worldMatrices(G) {
  const N = G.json.nodes || [], par = new Array(N.length).fill(-1), W = new Array(N.length);
  N.forEach((n, i) => (n.children || []).forEach(c => { par[c] = i; }));
  const wm = i => W[i] || (W[i] = par[i] < 0 ? mat(N[i]) : mmul(wm(par[i]), mat(N[i])));
  N.forEach((_, i) => wm(i)); return { W, par };
}
// every triangle of every mesh in the scene, in scene space: { P: Float32Array xyz, I: Uint32Array, bounds }
export function sceneMesh(G) {
  const { W } = worldMatrices(G), P = [], I = []; let base = 0;
  (G.json.nodes || []).forEach((n, ni) => {
    if (n.mesh === undefined) return;
    for (const pr of G.json.meshes[n.mesh].primitives) {
      if (pr.attributes.POSITION === undefined || (pr.mode !== undefined && pr.mode !== 4)) continue;
      const pos = accessor(G, pr.attributes.POSITION), m = W[ni], cnt = pos.length / 3;
      for (let k = 0; k < cnt; k++) P.push(...mpt(m, [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]));
      const idx = pr.indices !== undefined ? accessor(G, pr.indices) : Float32Array.from({ length: cnt }, (_, k) => k);
      for (const v of idx) I.push(v + base); base += cnt;
    }
  });
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < P.length; k += 3) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[k + c]); hi[c] = Math.max(hi[c], P[k + c]); }
  return { P: Float32Array.from(P), I: Uint32Array.from(I), lo, hi };
}
// a skin's joints: names (without the mixamorig prefix), parent joint indices, bind positions in scene space
export function skinJoints(G, si = 0) {
  const S = G.json.skins[si], { par, W } = worldMatrices(G), ib = accessor(G, S.inverseBindMatrices), N = G.json.nodes;
  const mn = N.findIndex(n => n.skin === si), MW = mn >= 0 ? W[mn] : null;   // bind space is the skinned mesh node's: to scene space
  const idx = new Map(S.joints.map((j, k) => [j, k]));
  return S.joints.map((j, k) => {
    const m = Float64Array.from(ib.subarray(k * 16, k * 16 + 16)), inv = invert(m);
    let p = par[j]; while (p >= 0 && !idx.has(p)) p = par[p];
    const b = [inv[12], inv[13], inv[14]];
    return { name: N[j].name.split(':').pop().replace(/^mixamorig_?/, ''), parent: p >= 0 ? idx.get(p) : -1, pos: MW ? mpt(MW, b) : b };
  });
}
function invert(m) {   // rigid-ish 4x4 inverse (general)
  const a = m, o = new Float64Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
  const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
  return o;
}
export { invert };
// Everything the mesh editor needs to draw a model as it stands (bind pose, no skinning): all primitives merged into one
// vertex list in scene space (positions, normals, UVs) and one index list, with each primitive's triangle range and its
// colour (base colour factor and texture image, as bytes + mime type).
export function scenePrims(G) {
  const { W } = worldMatrices(G), P = [], N = [], UV = [], I = [], prims = []; let base = 0;
  const J = G.json, mats = J.materials || [];
  const image = ti => { const t = J.textures && J.textures[ti], im = t && J.images && J.images[t.source]; if (!im || im.bufferView === undefined) return null;
    const v = J.bufferViews[im.bufferView]; return { mime: im.mimeType || 'image/png', bytes: G.bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), key: t.source }; };
  (J.nodes || []).forEach((n, ni) => {
    if (n.mesh === undefined) return;
    const m = W[ni];
    for (const pr of J.meshes[n.mesh].primitives) {
      if (pr.attributes.POSITION === undefined || (pr.mode !== undefined && pr.mode !== 4)) continue;
      const pos = accessor(G, pr.attributes.POSITION), cnt = pos.length / 3, nor = pr.attributes.NORMAL !== undefined ? accessor(G, pr.attributes.NORMAL) : null;
      const uv = pr.attributes.TEXCOORD_0 !== undefined ? accessor(G, pr.attributes.TEXCOORD_0) : null;
      for (let k = 0; k < cnt; k++) {
        P.push(...mpt(m, [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]));
        if (nor) { const x = nor[k * 3], y = nor[k * 3 + 1], z = nor[k * 3 + 2], w = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z], l = Math.hypot(...w) || 1; N.push(w[0] / l, w[1] / l, w[2] / l); }
        else N.push(0, 1, 0);
        UV.push(uv ? uv[k * 2] : 0, uv ? uv[k * 2 + 1] : 0);
      }
      const idx = pr.indices !== undefined ? accessor(G, pr.indices) : Float32Array.from({ length: cnt }, (_, k) => k), start = I.length / 3;
      for (const v of idx) I.push(v + base); base += cnt;
      const mt = mats[pr.material] || {}, pb = mt.pbrMetallicRoughness || {};
      prims.push({ start, count: idx.length / 3, vbase: base - cnt, vcount: cnt, node: ni, mesh: n.mesh, prim: J.meshes[n.mesh].primitives.indexOf(pr), color: pb.baseColorFactor || [1, 1, 1, 1], image: pb.baseColorTexture ? image(pb.baseColorTexture.index) : null });
    }
  });
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < P.length; k += 3) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[k + c]); hi[c] = Math.max(hi[c], P[k + c]); }
  return { P: Float32Array.from(P), N: Float32Array.from(N), UV: Float32Array.from(UV), I: Uint32Array.from(I), prims, lo, hi };
}
// The same .glb with new triangle lists: idx = [{ mesh, prim, I (local vertex indices) }]. The new index data is added to
// the end of the binary chunk; everything else (vertices, skin, textures) is kept as it was.
export function withIndices(G, idx) {
  const J = JSON.parse(JSON.stringify(G.json)), parts = [G.bin]; let off = G.bin.byteLength;
  const pad = n => (4 - (n % 4)) % 4;
  for (const { mesh, prim, I } of idx) {
    let max = 0; for (const v of I) if (v > max) max = v;
    const arr = max > 65535 ? Uint32Array.from(I) : Uint16Array.from(I), bytes = new Uint8Array(arr.buffer);
    const p0 = pad(off); if (p0) { parts.push(new Uint8Array(p0)); off += p0; }
    J.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: bytes.byteLength, target: 34963 });
    J.accessors.push({ bufferView: J.bufferViews.length - 1, componentType: max > 65535 ? 5125 : 5123, count: arr.length, type: 'SCALAR' });
    J.meshes[mesh].primitives[prim].indices = J.accessors.length - 1;
    parts.push(bytes); off += bytes.byteLength;
  }
  const p1 = pad(off); if (p1) { parts.push(new Uint8Array(p1)); off += p1; }
  J.buffers = [{ byteLength: off }];
  let js = new TextEncoder().encode(JSON.stringify(J)); const jp = pad(js.length); if (jp) { const t = new Uint8Array(js.length + jp).fill(0x20); t.set(js); js = t; }
  const out = new Uint8Array(12 + 8 + js.length + 8 + off), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, js.length, true); dv.setUint32(16, 0x4E4F534A, true); out.set(js, 20);
  let o = 20 + js.length; dv.setUint32(o, off, true); dv.setUint32(o + 4, 0x004E4942, true); o += 8;
  for (const p of parts) { out.set(p, o); o += p.byteLength; }
  return out.buffer;
}
