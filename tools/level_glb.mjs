// Dev tool: the dam level's code-built geometry (levels/dam.js: interior walls, floors, props, furnishing, cover, the LZ) as a
// flat-coloured glb, to render together with the map model (tools/level_render.py). Not part of npm test.
// usage: node tools/level_glb.mjs /tmp/level.glb
import { readFileSync, writeFileSync } from 'node:fs';
import { Heightfield, World } from '../js/game/world.js';
import { buildDam, CAR_KINDS } from '../js/game/levels/dam.js';
const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/dam_height.bin', import.meta.url))));
const L = buildDam(new World({ hf }), +(process.argv[3] || 5));
const COL = { house: [0.85, 0.84, 0.8], concrete: [0.7, 0.7, 0.68], floor: [0.55, 0.56, 0.58], roof: [0.4, 0.4, 0.42], metal: [0.55, 0.58, 0.62], screen: [0.1, 0.8, 0.3], crate: [0.62, 0.45, 0.25],
  rail: [0.9, 0.75, 0.1], trim: [0.8, 0.78, 0.7], lz: [0.95, 0.8, 0.1], red: [0.75, 0.1, 0.08], lamp: [1, 1, 0.9], dark: [0.15, 0.15, 0.16], yellow: [1, 0.78, 0.12], blue: [0.22, 0.38, 0.78],
  green: [0.32, 0.52, 0.36], orange: [1, 0.42, 0.08], wood: [0.7, 0.55, 0.35], car: [0.3, 0.35, 0.5] };
const parts = Object.entries(L.geo).map(([k, g]) => [k, g.finish()]);
// the cars as boxes of their size
const cars = { pos: [], nrm: [], idx: [] };
for (const c of L.cars) {
  const [l, w, h] = CAR_KINDS[c.kind], cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), b = cars.pos.length / 3;
  const P = (x, y, z) => [c.pos[0] + x * cs + z * sn, c.pos[1] + y, c.pos[2] - x * sn + z * cs];
  const v = [P(-w / 2, 0, -l / 2), P(w / 2, 0, -l / 2), P(w / 2, 0, l / 2), P(-w / 2, 0, l / 2), P(-w / 2, h, -l / 2), P(w / 2, h, -l / 2), P(w / 2, h, l / 2), P(-w / 2, h, l / 2)];
  for (const p of v) cars.pos.push(...p), cars.nrm.push(0, 1, 0);
  for (const f of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) cars.idx.push(b + f[0], b + f[1], b + f[2], b + f[0], b + f[2], b + f[3]);
}
parts.push(['car', { pos: new Float32Array(cars.pos), nrm: new Float32Array(cars.nrm), idx: new Uint32Array(cars.idx) }]);
const bufs = [], views = [], accs = [], meshes = [], mats = [], nodes = []; let off = 0;
const add = (arr, target) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (off % 4)) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); off += pad; } views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); bufs.push(b); off += b.length; return views.length - 1; };
for (const [k, g] of parts) {
  if (!g.idx.length) continue;
  const P = g.pos instanceof Float32Array ? g.pos : new Float32Array(g.pos), I = new Uint32Array(g.idx), mn = [0, 1, 2].map(a => Math.min(...P.filter((_, i) => i % 3 === a))), mx = [0, 1, 2].map(a => Math.max(...P.filter((_, i) => i % 3 === a)));
  const a = accs.length;
  accs.push({ bufferView: add(P, 34962), componentType: 5126, count: P.length / 3, type: 'VEC3', min: mn, max: mx }, { bufferView: add(I, 34963), componentType: 5125, count: I.length, type: 'SCALAR' });
  mats.push({ name: k, pbrMetallicRoughness: { baseColorFactor: [...(COL[k] || [0.8, 0.8, 0.8]), 1] } });
  meshes.push({ primitives: [{ attributes: { POSITION: a }, indices: a + 1, material: mats.length - 1 }] }); nodes.push({ name: k, mesh: meshes.length - 1 });
}
const bin = Buffer.concat(bufs), J = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: mats, accessors: accs, bufferViews: views, buffers: [{ byteLength: bin.length }] };
let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const binp = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
const h = Buffer.alloc(12); h.writeUInt32LE(0x46546C67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + js.length + 8 + binp.length, 8);
const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4E4F534A, 4); const c2 = Buffer.alloc(8); c2.writeUInt32LE(binp.length, 0); c2.writeUInt32LE(0x004E4942, 4);
writeFileSync(process.argv[2], Buffer.concat([h, c1, js, c2, binp])); console.log('level', process.argv[2], parts.map(([k, g]) => k + ' ' + g.idx.length / 3).join(', '));
