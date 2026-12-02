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

export class World {
  constructor({ hf = null, floorY = null } = {}) { this.hf = hf; this.floorY = floorY; this.boxes = []; }
  // walk: its top can be stood on; solid: blocks movement; shoot: stops bullets and sight
  addBox(min, max, tag = 'wall', { walk = true, solid = true, shoot = true } = {}) { const b = { min, max, tag, walk, solid, shoot }; this.boxes.push(b); return b; }
  baseGround(x, z) { let g = this.hf ? this.hf.at(x, z) : -Infinity; if (this.floorY !== null) g = Math.max(g, this.floorY); return g; }
  // ground height under (x, z) for something whose feet are at y (box tops above the knee do not count)
  ground(x, z, y = Infinity) {
    let g = this.baseGround(x, z);
    for (const b of this.boxes) if (b.walk && x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] && b.max[1] <= y + STEP_UP && b.max[1] > g) g = b.max[1];
    return g;
  }
  blockedAt(x, z, y, r, h) {   // is a circle of radius r standing at feet height y (height h) inside a solid box?
    for (const b of this.boxes) {
      if (!b.solid || b.max[1] <= y + STEP_UP || b.min[1] >= y + h) continue;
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
