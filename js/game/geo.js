// Geometry builder for the level pieces made in code (dojo, building interiors, props, targets).
// Collects triangles with normals and world-scaled texture coordinates; finish() gives typed arrays for a mesh.
import { sub, cross, norm } from './math.js';

export class Geo {
  constructor() { this.p = []; this.n = []; this.t = []; this.i = []; }
  get count() { return this.p.length / 3; }
  // a flat quad p0..p3 (counter-clockwise seen from the front); uv in metres / tile
  quad(p0, p1, p2, p3, tile = 1, uv0 = null) {
    const n = norm(cross(sub(p1, p0), sub(p3, p0))), b = this.count;
    const ax = Math.abs(n[0]) > Math.abs(n[1]) && Math.abs(n[0]) > Math.abs(n[2]) ? 0 : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
    for (const p of [p0, p1, p2, p3]) {
      this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]);
      if (uv0) continue;
      const u = ax === 0 ? p[2] * Math.sign(n[0]) : p[0] * (ax === 1 ? 1 : -Math.sign(n[2])), v = ax === 1 ? p[2] : p[1];
      this.t.push(u / tile, -v / tile);
    }
    if (uv0) this.t.push(...uv0);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); return this;
  }
  // axis-aligned box; skip: set of faces to leave out ('top','bottom','px','nx','pz','nz')
  box(min, max, tile = 1, skip = null) {
    const [x0, y0, z0] = min, [x1, y1, z1] = max, s = f => !(skip && skip.includes(f));
    if (s('top')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tile);
    if (s('bottom')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], tile);
    if (s('pz')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], tile);
    if (s('nz')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], tile);
    if (s('px')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], tile);
    if (s('nx')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], tile);
    return this;
  }
  // box rotated about Y by yaw around its centre c, size sz
  obox(c, sz, yaw, tile = 1) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), hx = sz[0] / 2, hy = sz[1] / 2, hz = sz[2] / 2;
    const P = (x, y, z) => [c[0] + x * cs + z * sn, c[1] + y, c[2] - x * sn + z * cs];
    const v = [P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz), P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz)];
    this.quad(v[0], v[1], v[2], v[3], tile); this.quad(v[4], v[5], v[6], v[7], tile); this.quad(v[1], v[4], v[7], v[2], tile);
    this.quad(v[5], v[0], v[3], v[6], tile); this.quad(v[3], v[2], v[7], v[6], tile); this.quad(v[5], v[4], v[1], v[0], tile);
    return this;
  }
  // upright cylinder (or cone when r1 differs) centred on c at its base
  cyl(c, r0, h, seg = 12, r1 = r0, tile = 1) {
    const b = this.count;
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      this.p.push(c[0] + x * r0, c[1], c[2] + z * r0, c[0] + x * r1, c[1] + h, c[2] + z * r1);
      this.n.push(x, 0, z, x, 0, z); this.t.push(k / seg * Math.PI * 2 * r0 / tile, 0, k / seg * Math.PI * 2 * r0 / tile, -h / tile);
    }
    for (let k = 0; k < seg; k++) { const a = b + 2 * k; this.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    const top = this.count; this.p.push(c[0], c[1] + h, c[2]); this.n.push(0, 1, 0); this.t.push(0, 0);
    for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2; this.p.push(c[0] + Math.sin(a) * r1, c[1] + h, c[2] + Math.cos(a) * r1); this.n.push(0, 1, 0); this.t.push(Math.sin(a) * r1 / tile, Math.cos(a) * r1 / tile); }
    for (let k = 0; k < seg; k++) this.i.push(top, top + 1 + k, top + 2 + k);
    return this;
  }
  // flat ring on the ground (target rings, landing-zone circle)
  ring(c, r0, r1, seg = 32, y = 0) {
    const b = this.count;
    for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, s = Math.sin(a), co = Math.cos(a); this.p.push(c[0] + s * r0, c[1] + y, c[2] + co * r0, c[0] + s * r1, c[1] + y, c[2] + co * r1); this.n.push(0, 1, 0, 0, 1, 0); this.t.push(k / seg, 0, k / seg, 1); }
    for (let k = 0; k < seg; k++) { const a = b + 2 * k; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    return this;
  }
  finish() {
    const vc = this.count;
    return { vertexCount: vc, pos: new Float32Array(this.p), nrm: new Float32Array(this.n), uv: new Float32Array(this.t), idx: vc > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) };
  }
}
