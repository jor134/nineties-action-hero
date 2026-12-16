// Ragdolls, after You Can't Hide's (jor134/breachline public/js/ragdoll.js, q219), rewritten without three.js. A body is 15 points
// (hips, chest, head, the shoulders, elbows, wrists, hips, knees and ankles) held together by sticks of fixed length (the torso
// nearly rigid, the head a little loose on its neck), moved by gravity, pushed out of floors and walls. chars.js
// (Character.applyRag) turns the points back into bone rotations each frame. No physics engine: pure maths, so the tests run it.
//   - a death: starts a moment into the death clip with the fall's speed, takes the shot's push, settles and sleeps.
//   - held: one point (the chest) pinned to a hand (Jean-Claude Dam's human shield); let go and the body flies on at the hand's speed.
// At most RAG_MAX bodies move at once (sleeping ones cost nothing but their pose); past that a death keeps its clip.
import { STEP_UP, shapeHas } from './world.js';
export const HIPS = 0, CHEST = 1, HEAD = 2, UPL = 3, FOREL = 4, HANDL = 5, UPR = 6, FORER = 7, HANDR = 8, THL = 9, SHL = 10, FTL = 11, THR = 12, SHR = 13, FTR = 14;
export const N = 15;
// the character's role for each point (chars.js b[...])
export const ROLE = ['hips', 'neck', 'head', 'upL', 'foreL', 'handL', 'upR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
export const RAG_MAX = 3;
const RAD = [0.13, 0.13, 0.11, 0.07, 0.06, 0.05, 0.07, 0.06, 0.05, 0.09, 0.07, 0.06, 0.09, 0.07, 0.06];
const MASS = [4, 4, 1.5, 1.2, 1, 0.6, 1.2, 1, 0.6, 2, 1.5, 1, 2, 1.5, 1];
const H = 1 / 60, ITER = 6;

export class Rag {
  // pts: 15 world points [x,y,z]; prev: the same a moment before (dtPrev seconds), for the fall's speed; world: World (ground, boxes)
  // fs: +1 when the body's rest pose has knees bending toward +forward (chars.js works it out)
  constructor(pts, world, { prev = null, dtPrev = 1 / 72, fs = 1 } = {}) {
    this.world = world; this.P = new Float32Array(N * 3); this.Q = new Float32Array(N * 3); this.t = 0; this.still = 0; this.asleep = false; this.acc = 0; this.pin = null; this.pinI = CHEST; this.fs = fs;
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) {
      const p = pts[i][k], v = prev ? Math.max(-4, Math.min(4, (p - prev[i][k]) / Math.max(0.008, dtPrev))) : 0;
      this.P[i * 3 + k] = p; this.Q[i * 3 + k] = p - v * H;
    }
    const d = (a, b) => Math.hypot(this.P[a * 3] - this.P[b * 3], this.P[a * 3 + 1] - this.P[b * 3 + 1], this.P[a * 3 + 2] - this.P[b * 3 + 2]);
    const C = this.C = [];   // [a, b, length, stiffness, only-a-minimum]
    const T6 = [HIPS, CHEST, UPL, UPR, THL, THR]; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) C.push([T6[i], T6[j], d(T6[i], T6[j]), 1, 0]);
    C.push([CHEST, HEAD, d(CHEST, HEAD), 1, 0], [UPL, HEAD, d(UPL, HEAD), 0.4, 0], [UPR, HEAD, d(UPR, HEAD), 0.4, 0]);
    for (const [a, b, c] of [[UPL, FOREL, HANDL], [UPR, FORER, HANDR], [THL, SHL, FTL], [THR, SHR, FTR]]) { const l1 = d(a, b), l2 = d(b, c); C.push([a, b, l1, 1, 0], [b, c, l2, 1, 0], [a, c, (l1 + l2) * (a === THL || a === THR ? 0.45 : 0.3), 1, 1]); }
    C.push([CHEST, SHL, d(CHEST, SHL) * 0.55, 1, 1], [CHEST, SHR, d(CHEST, SHR) * 0.55, 1, 1]);
    this.W = MASS.map(m => 1 / m);
    // the walls and furniture near it (pushed out of them), found once
    const c = this.get(HIPS); this.boxes = world && world.boxes ? world.boxes.filter(b => b.solid && b.max[1] - b.min[1] > 0.05 && c[0] > b.min[0] - 4 && c[0] < b.max[0] + 4 && c[2] > b.min[2] - 4 && c[2] < b.max[2] + 4 && c[1] > b.min[1] - 4 && c[1] < b.max[1] + 4) : [];
  }
  get(i) { return [this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]]; }
  // a push: dv m/s along dir, full at the point nearest pt (or point index), less further off, a little to the whole body
  hit(pt, dir, dv) {
    let best = 0;
    if (typeof pt === 'number') best = pt; else { let bd = 1e9; for (let i = 0; i < N; i++) { const e = Math.hypot(this.P[i * 3] - pt[0], this.P[i * 3 + 1] - pt[1], this.P[i * 3 + 2] - pt[2]); if (e < bd) { bd = e; best = i; } } }
    const c = this.get(best), l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    for (let i = 0; i < N; i++) { const e = Math.hypot(this.P[i * 3] - c[0], this.P[i * 3 + 1] - c[1], this.P[i * 3 + 2] - c[2]), f = (0.25 + 0.75 * Math.max(0, 1 - e / 0.55)) * dv * H / l;
      this.Q[i * 3] -= dir[0] * f; this.Q[i * 3 + 1] -= dir[1] * f; this.Q[i * 3 + 2] -= dir[2] * f; }
    this.wake();
  }
  // the whole body moving at v (a throw)
  launch(v) { for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) this.Q[i * 3 + k] = this.P[i * 3 + k] - v[k] * H; this.wake(); }
  wake() { this.asleep = false; this.still = 0; this.t = Math.min(this.t, 1); }
  // held by the chest at p (a hand); null lets go (with the hand's speed: launch)
  setPin(p) { if (p) { this.pin = p.slice(); this.wake(); } else this.pin = null; }
  // advance dt seconds (fixed steps)
  tick(dt) { if (this.asleep && !this.pin) return; this.acc = Math.min(this.acc + dt, 3 * H); while (this.acc >= H) { this.acc -= H; this.t += H; this.step(); } }
  step() {
    const P = this.P, Q = this.Q, W = this.W, damp = 0.993, g = -9.8 * H * H;
    for (let i = 0; i < N; i++) { const o = i * 3; for (let k = 0; k < 3; k++) { const v = (P[o + k] - Q[o + k]) * damp; Q[o + k] = P[o + k]; P[o + k] += v; } P[o + 1] += g; }
    for (let it = 0; it < ITER; it++) {
      for (const [a, b, len, st, min] of this.C) {
        const ax = a * 3, bx = b * 3, dx = P[bx] - P[ax], dy = P[bx + 1] - P[ax + 1], dz = P[bx + 2] - P[ax + 2], dl = Math.hypot(dx, dy, dz) || 1e-6;
        if (min && dl >= len) continue;
        const f = (dl - len) / dl / (W[a] + W[b]) * st; P[ax] += dx * f * W[a]; P[ax + 1] += dy * f * W[a]; P[ax + 2] += dz * f * W[a]; P[bx] -= dx * f * W[b]; P[bx + 1] -= dy * f * W[b]; P[bx + 2] -= dz * f * W[b];
      }
      this.joints();
      if (this.pin) { const o = this.pinI * 3; P[o] = this.pin[0]; P[o + 1] = this.pin[1]; P[o + 2] = this.pin[2]; }
    }
    this.collide();
    let mv = 0; for (let i = 0; i < N * 3; i++) mv = Math.max(mv, Math.abs(P[i] - Q[i]));
    this.still = mv < 0.0015 ? this.still + 1 : 0;
    if (!this.pin && ((this.still > 40 && this.t > 1) || this.t > 8)) this.asleep = true;
  }
  // knees bend forward, elbows back: a joint gone the wrong way past its straight line is pushed back onto it
  joints() {
    const P = this.P, a = [P[THL * 3] - P[THR * 3], P[THL * 3 + 1] - P[THR * 3 + 1], P[THL * 3 + 2] - P[THR * 3 + 2]], b = [P[CHEST * 3] - P[HIPS * 3], P[CHEST * 3 + 1] - P[HIPS * 3 + 1], P[CHEST * 3 + 2] - P[HIPS * 3 + 2]];
    let F = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const fl = Math.hypot(F[0], F[1], F[2]) || 1; F = F.map(v => v / fl * this.fs);
    for (const [a, b, c, knee] of [[THL, SHL, FTL, 1], [THR, SHR, FTR, 1], [UPL, FOREL, HANDL, 0], [UPR, FORER, HANDR, 0]]) {
      const ao = a * 3, bo = b * 3, co = c * 3, sx = P[co] - P[ao], sy = P[co + 1] - P[ao + 1], sz = P[co + 2] - P[ao + 2], s2 = sx * sx + sy * sy + sz * sz || 1e-6;
      const u = Math.max(0, Math.min(1, ((P[bo] - P[ao]) * sx + (P[bo + 1] - P[ao + 1]) * sy + (P[bo + 2] - P[ao + 2]) * sz) / s2));
      const ox = P[bo] - (P[ao] + sx * u), oy = P[bo + 1] - (P[ao + 1] + sy * u), oz = P[bo + 2] - (P[ao + 2] + sz * u), dd = ox * F[0] + oy * F[1] + oz * F[2];
      const bad = knee ? (dd < 0 ? dd : 0) : (dd > 0.03 ? dd - 0.03 : 0); if (bad) { P[bo] -= F[0] * bad; P[bo + 1] -= F[1] * bad; P[bo + 2] -= F[2] * bad; }
    }
  }
  solidAt(x, y, z, r) { for (const b of this.boxes) if (x > b.min[0] - r && x < b.max[0] + r && z > b.min[2] - r && z < b.max[2] + r && y > b.min[1] + 0.05 && y < b.max[1] && (!(b.ring || b.obb) || shapeHas(b, x, z, r))) return b; return null; }
  collide() {
    const P = this.P, Q = this.Q, w = this.world; let touch = 0;
    for (let i = 0; i < N; i++) {
      const o = i * 3, r = RAD[i]; if (this.pin && i === this.pinI) continue;
      // into a wall or furniture: back out the way it came (sideways first)
      if (this.solidAt(P[o], P[o + 1], P[o + 2], r)) {
        if (!this.solidAt(Q[o], P[o + 1], Q[o + 2], r)) { P[o] = Q[o]; P[o + 2] = Q[o + 2]; } else { P[o] = Q[o]; P[o + 1] = Q[o + 1]; P[o + 2] = Q[o + 2]; }
      }
      const gy = w && w.ground ? w.ground(P[o], P[o + 2], P[o + 1] + 0.2 - STEP_UP) : 0;   // the floor at or just under it (not a table top above)
      // on the floor: it drags, it doesn't skate
      if (gy !== null && Number.isFinite(gy) && P[o + 1] < gy + r) { P[o + 1] = gy + r; Q[o + 1] = P[o + 1]; Q[o] = P[o] - (P[o] - Q[o]) * 0.35; Q[o + 2] = P[o + 2] - (P[o + 2] - Q[o + 2]) * 0.35; touch++; }
    }
    this.touch = touch;
  }
}
// how many bodies are moving now
export function ragsBusy(list) { let n = 0; for (const r of list) if (r && !r.asleep) n++; return n >= RAG_MAX; }
