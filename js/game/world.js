// Collision and queries for one level: a scanned height field (the dam) and/or a flat floor, plus axis-aligned boxes.
// Players and enemies are vertical circles moving over the ground; bullets and sight lines are rays.
import { clamp } from './math.js';

export const STEP_UP = 0.72;    // highest ledge you walk up (scanned curbs are ~0.7 m; the parapets ~0.8 m still stop you)
export const STEP_DOWN = 1.3;   // deepest drop you are allowed to step off (deeper edges act like walls)

export class Heightfield {
  // binary: 'HFLD', x0, z0, cell, scale (f32 x4), nx, nz (i32 x2), then int16 heights (scale units, -32768 = no ground)
  constructor(buf) {
    const dv = new DataView(buf instanceof ArrayBuffer ? buf : buf.buffer, buf.byteOffset || 0);
    if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'HFLD') throw new Error('not a height field');
    this.x0 = dv.getFloat32(4, true); this.z0 = dv.getFloat32(8, true); this.cell = dv.getFloat32(12, true); this.k = dv.getFloat32(16, true);
    this.nx = dv.getInt32(20, true); this.nz = dv.getInt32(24, true);
    this.h = new Int16Array((buf instanceof ArrayBuffer ? buf : buf.buffer).slice((buf.byteOffset || 0) + 28, (buf.byteOffset || 0) + 28 + this.nx * this.nz * 2));
  }
  at(x, z) {
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -Infinity;
    const v = this.h[j * this.nx + i]; return v === -32768 ? -Infinity : v * this.k;
  }
}

// Two more shapes for round buildings (the prison). Both are kept in world.boxes like any box (min/max their bounding box, so code
// that only reads boxes still sees roughly where they are), with the exact shape in b.ring or b.obb:
//   ring: { c: [x, z], r0, r1, gaps: [[a0, w], ...] }  an annulus (r0 0: a disc) open in its gaps: a gap starts at angle a0 (radians,
//         from +x toward +z, 0..2pi) and is w wide. A round wall with doorways, a gallery floor with a stairwell, a round tower.
//   obb:  { c: [x, z], h: [hx, hz], cs, sn }  a box turned in plan: its own x axis is (cs, sn) in (x, z). Radial walls, radial stairs.
const TAU = Math.PI * 2;
const inGap = (a, g) => { let d = (a - g[0]) % TAU; if (d < 0) d += TAU; return d; };
// does a circle of radius r at (x, z) overlap shape b in plan? (plain boxes: their rectangle)
export function shapeHas(b, x, z, r = 0) {
  if (b.ring) {
    const R = b.ring, dx = x - R.c[0], dz = z - R.c[1], d = Math.hypot(dx, dz);
    if (d + r <= R.r0 || d - r >= R.r1) return false;
    if (!R.gaps) return true;
    const a = Math.atan2(dz, dx), da = r > 0 ? (d > r ? Math.asin(r / d) : Math.PI) : 0;
    for (const g of R.gaps) if (inGap(a - da, g) + 2 * da <= g[1]) return false;   // the whole circle is inside a doorway
    return true;
  }
  if (b.obb) {
    const O = b.obb, dx = x - O.c[0], dz = z - O.c[1], lx = dx * O.cs + dz * O.sn, lz = -dx * O.sn + dz * O.cs;
    const cx = clamp(lx, -O.h[0], O.h[0]), cz = clamp(lz, -O.h[1], O.h[1]); return (lx - cx) ** 2 + (lz - cz) ** 2 < r * r || (r === 0 && cx === lx && cz === lz);
  }
  if (r === 0) return x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2];
  const cx = clamp(x, b.min[0], b.max[0]), cz = clamp(z, b.min[2], b.max[2]); return (x - cx) ** 2 + (z - cz) ** 2 < r * r;
}
// the way out of shape b for a circle of radius r at (x, z): its new (x, z)
function pushOut(b, x, z, r) {
  if (b.ring) {
    const R = b.ring, dx = x - R.c[0], dz = z - R.c[1], d = Math.hypot(dx, dz) || 1e-6, mid = (R.r0 + R.r1) / 2, to = d < mid && R.r0 > 0 ? R.r0 - r * 1.01 : R.r1 + r * 1.01;
    return [R.c[0] + dx / d * Math.max(0, to), R.c[1] + dz / d * Math.max(0, to)];
  }
  if (b.obb) {
    const O = b.obb, dx = x - O.c[0], dz = z - O.c[1]; let lx = dx * O.cs + dz * O.sn, lz = -dx * O.sn + dz * O.cs;
    const cx = clamp(lx, -O.h[0], O.h[0]), cz = clamp(lz, -O.h[1], O.h[1]); let ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
    if (d < 1e-5) { const opts = [[-O.h[0] - r - lx, 0], [O.h[0] + r - lx, 0], [0, -O.h[1] - r - lz], [0, O.h[1] + r - lz]].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1])); lx += opts[0][0]; lz += opts[0][1]; }
    else { lx = cx + ox / d * r * 1.01; lz = cz + oz / d * r * 1.01; }
    return [O.c[0] + lx * O.cs - lz * O.sn, O.c[1] + lx * O.sn + lz * O.cs];
  }
  return null;
}
// ray from o along unit d into shape b (between its min and max y): the distance to where it first meets it, or null
function rayShape(b, o, d, maxT) {
  let t0 = 0, t1 = maxT;
  if (Math.abs(d[1]) < 1e-9) { if (o[1] < b.min[1] || o[1] > b.max[1]) return null; }
  else { let ta = (b.min[1] - o[1]) / d[1], tb = (b.max[1] - o[1]) / d[1]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; }
  if (b.obb) {
    const O = b.obb, ox = o[0] - O.c[0], oz = o[2] - O.c[1], lo = [ox * O.cs + oz * O.sn, -ox * O.sn + oz * O.cs], ld = [d[0] * O.cs + d[2] * O.sn, -d[0] * O.sn + d[2] * O.cs];
    for (let a = 0; a < 2; a++) {
      if (Math.abs(ld[a]) < 1e-9) { if (lo[a] < -O.h[a] || lo[a] > O.h[a]) return null; continue; }
      let ta = (-O.h[a] - lo[a]) / ld[a], tb = (O.h[a] - lo[a]) / ld[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null;
    }
    return t0;
  }
  const R = b.ring, ox = o[0] - R.c[0], oz = o[2] - R.c[1], A = d[0] * d[0] + d[2] * d[2];
  const solid = t => { if (!R.gaps) return true; const a = Math.atan2(oz + d[2] * t, ox + d[0] * t); for (const g of R.gaps) if (inGap(a, g) <= g[1]) return false; return true; };
  if (A < 1e-12) { const r = Math.hypot(ox, oz); return r >= R.r0 && r <= R.r1 && solid(t0) ? t0 : null; }
  const B = ox * d[0] + oz * d[2], C = ox * ox + oz * oz, D1 = B * B - A * (C - R.r1 * R.r1); if (D1 < 0) return null;
  const s1 = Math.sqrt(D1), spans = [];
  let e0 = (-B - s1) / A, e1 = (-B + s1) / A;
  const D0 = R.r0 > 0 ? B * B - A * (C - R.r0 * R.r0) : -1;
  if (D0 > 0) { const s0 = Math.sqrt(D0); spans.push([e0, (-B - s0) / A], [(-B + s0) / A, e1]); } else spans.push([e0, e1]);
  const step = 0.05 / Math.sqrt(A);
  for (let [p, q] of spans) {
    p = Math.max(p, t0); q = Math.min(q, t1); if (p > q) continue;
    for (let t = p; t < q + step; t += step) { const tt = Math.min(t, q); if (solid(tt)) return tt; }
  }
  return null;
}

export class World {
  constructor({ hf = null, floorY = null } = {}) { this.hf = hf; this.floorY = floorY; this.boxes = []; }
  // walk: its top can be stood on; solid: blocks movement; shoot: stops bullets and sight
  addBox(min, max, tag = 'wall', { walk = true, solid = true, shoot = true } = {}) { const b = { min, max, tag, walk, solid, shoot }; this.boxes.push(b); return b; }
  // a ring between heights y0 and y1 (see shapeHas): c [x, z], radii r0 < r1, gaps [[a0, w], ...]
  addRing(c, r0, r1, y0, y1, gaps = null, tag = 'wall', opts = {}) {
    const b = this.addBox([c[0] - r1, y0, c[1] - r1], [c[0] + r1, y1, c[1] + r1], tag, opts);
    b.ring = { c: c.slice(), r0, r1, gaps: gaps && gaps.length ? gaps.map(([a, w]) => [((a % TAU) + TAU) % TAU, w]) : null }; return b;
  }
  // a box turned in plan: centre c [x, z], half sizes h [along its own x, along its own z], its x axis at angle ang (radians from +x toward +z)
  addObb(c, h, ang, y0, y1, tag = 'wall', opts = {}) {
    const cs = Math.cos(ang), sn = Math.sin(ang), ex = Math.abs(cs) * h[0] + Math.abs(sn) * h[1], ez = Math.abs(sn) * h[0] + Math.abs(cs) * h[1];
    const b = this.addBox([c[0] - ex, y0, c[1] - ez], [c[0] + ex, y1, c[1] + ez], tag, opts); b.obb = { c: c.slice(), h: h.slice(), cs, sn }; return b;
  }
  baseGround(x, z) { let g = this.hf ? this.hf.at(x, z) : -Infinity; if (this.floorY !== null) g = Math.max(g, this.floorY); return g; }
  // ground height under (x, z) for something whose feet are at y (box tops above the knee do not count)
  ground(x, z, y = Infinity) {
    let g = this.baseGround(x, z);
    for (const b of this.boxes) if (b.walk && x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] && b.max[1] <= y + STEP_UP && b.max[1] > g && (!(b.ring || b.obb) || shapeHas(b, x, z))) g = b.max[1];
    return g;
  }
  blockedAt(x, z, y, r, h) {   // is a circle of radius r standing at feet height y (height h) inside a solid box?
    for (const b of this.boxes) {
      if (!b.solid || b.max[1] <= y + STEP_UP || b.min[1] >= y + h) continue;
      if (b.ring || b.obb) { if (x > b.min[0] - r && x < b.max[0] + r && z > b.min[2] - r && z < b.max[2] + r && shapeHas(b, x, z, r)) return b; continue; }
      const cx = clamp(x, b.min[0], b.max[0]), cz = clamp(z, b.min[2], b.max[2]);
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return b;
    }
    return null;
  }
  // try to move feet position p by (dx, dz); slides along walls and edges; returns the new [x, y, z]
  move(p, dx, dz, r = 0.25, h = 1.7) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2)); let [x, y, z] = p;
    for (let s = 0; s < steps; s++) {
      for (const [mx, mz] of [[dx / steps, dz / steps], [dx / steps, 0], [0, dz / steps]]) {
        if (!mx && !mz) continue;
        const nx = x + mx, nz = z + mz, g = this.ground(nx, nz, y);
        if (g === -Infinity || g - y > STEP_UP || y - g > STEP_DOWN) continue;
        // keep a radius away from edges too: check the ground a radius further along the move
        const ax = nx + Math.sign(mx) * r * 0.8, az = nz + Math.sign(mz) * r * 0.8, ga = this.ground(ax, az, y);
        if (ga === -Infinity || ga - y > STEP_UP || y - ga > STEP_DOWN) continue;
        if (this.blockedAt(nx, nz, g, r, h)) continue;
        x = nx; z = nz; y = g; break;
      }
    }
    // push out of any box we still overlap (spawn inside, moving doors)
    for (let k = 0; k < 3; k++) {
      const b = this.blockedAt(x, z, y, r, h); if (!b) break;
      if (b.ring || b.obb) { [x, z] = pushOut(b, x, z, r); continue; }
      const cx = clamp(x, b.min[0], b.max[0]), cz = clamp(z, b.min[2], b.max[2]); let ox = x - cx, oz = z - cz, d = Math.hypot(ox, oz);
      if (d < 1e-5) { const opts = [[b.min[0] - x, 0], [b.max[0] - x, 0], [0, b.min[2] - z], [0, b.max[2] - z]].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1])); x += opts[0][0] + Math.sign(opts[0][0]) * r; z += opts[0][1] + Math.sign(opts[0][1]) * r; }
      else { x = cx + ox / d * r * 1.01; z = cz + oz / d * r * 1.01; }
    }
    return [x, this.ground(x, z, y), z];
  }
  // ray from o along unit d up to maxT: nearest hit {t, tag, box} or null
  ray(o, d, maxT = 120) {
    let best = maxT, hit = null;
    for (const b of this.boxes) {
      if (!b.shoot) continue;
      if (b.ring || b.obb) { const t = rayShape(b, o, d, best); if (t !== null && t < best) { best = t; hit = { t, tag: b.tag, box: b }; } continue; }
      let t0 = 0, t1 = best, ok = true;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-9) { if (o[a] < b.min[a] || o[a] > b.max[a]) { ok = false; break; } continue; }
        let ta = (b.min[a] - o[a]) / d[a], tb = (b.max[a] - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best) { best = t0; hit = { t: t0, tag: b.tag, box: b }; }
    }
    const tg = this.rayGround(o, d, best);
    if (tg !== null && tg < best) hit = { t: tg, tag: 'ground', box: null };
    return hit;
  }
  rayGround(o, d, maxT) {
    const st = this.hf ? 0.3 : 0; let prev = 0;
    if (!this.hf) { if (this.floorY === null || d[1] >= 0) return null; const t = (this.floorY - o[1]) / d[1]; return t >= 0 && t < maxT ? t : null; }
    for (let t = st; t < maxT; t += st) {
      const y = o[1] + d[1] * t, g = this.baseGround(o[0] + d[0] * t, o[2] + d[2] * t);
      if (y < g - 0.02) {            // refine between prev and t
        let a = prev, b = t;
        for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (o[1] + d[1] * m < this.baseGround(o[0] + d[0] * m, o[2] + d[2] * m) - 0.02) b = m; else a = m; }
        return b;
      }
      prev = t;
    }
    return null;
  }
  los(a, b) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]); if (l < 1e-6) return true; d[0] /= l; d[1] /= l; d[2] /= l; const h = this.ray(a, d, l - 0.05); return !h; }
}
