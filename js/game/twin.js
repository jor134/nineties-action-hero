// The Rapture's twin (22 Dec, Jordan): the raptor you aren't. He runs himself on your headset: retraces the path you took (a line of
// points you left, so he takes the same stairs and doors), breaks off to slash terrorists who come near, and carries out one order at a
// time: go there, get him, free that hostage, take that bomb. Off your path he looks for a way with a small grid search. Pure logic,
// no engine: the tests run it on the real maps.
import { distXZ, wrapAngle, yawOf, clamp } from './math.js';

export const TWIN = { speed: 6, near: 2.6, crumb: 0.6, hunt: 9, post: 5, slash: 1.35, cool: 0.7, work: 0.5, r: 0.3, h: 1.5 };   // work: how fast he does an objective against you (half)
const CELL = 0.6;

// A* over the floor as the game walks it (world.move), a little each frame so nothing hitches. path: null while searching; [] = no way
export class Pather {
  constructor(world, from, to, max = 4000) {
    /* the search looks at thousands of spots: each is tested against the walls near it only (sorted into 4 m squares once), not the whole map's */
    this.w = Object.create(world); this.sq = new Map(); for (const b of world.boxes || []) for (let x = Math.floor((b.min[0] - 1) / 4); x <= Math.floor((b.max[0] + 1) / 4); x++) for (let z = Math.floor((b.min[2] - 1) / 4); z <= Math.floor((b.max[2] + 1) / 4); z++) { const k = x + ',' + z, a = this.sq.get(k); if (a) a.push(b); else this.sq.set(k, [b]); }
    this.to = to; this.max = max; this.n = 0; this.path = null; this.o = from.slice(); this.open = []; this.best = new Map();
    this.push({ i: 0, k: 0, p: from.slice(), g: 0, up: null });
  }
  h(p) { return distXZ(p, this.to) + Math.abs(p[1] - this.to[1]) * 1.5; }
  push(N) { N.f = N.g + this.h(N.p) * 1.15; const id = N.i + ',' + N.k + ',' + Math.round(N.p[1] / 1.4), b = this.best.get(id); if (b !== undefined && b <= N.g) return; this.best.set(id, N.g); const H = this.open; let c = H.length; H.push(N); while (c > 0) { const q = (c - 1) >> 1; if (H[q].f <= N.f) break; H[c] = H[q]; c = q; } H[c] = N; }
  pop() { const H = this.open, t = H[0], l = H.pop(); if (H.length) { let c = 0; for (;;) { let k = 2 * c + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1].f < H[k].f) k++; if (H[k].f >= l.f) break; H[c] = H[k]; c = k; } H[c] = l; } return t; }
  step(n) {
    while (n-- > 0 && !this.path) {
      if (!this.open.length || ++this.n > this.max) { this.path = []; break; }
      const N = this.pop(); this.w.boxes = this.sq.get(Math.floor(N.p[0] / 4) + ',' + Math.floor(N.p[2] / 4)) || [];
      if (distXZ(N.p, this.to) < CELL * 1.2 && Math.abs(N.p[1] - this.to[1]) < 1.3) { const out = [this.to.slice()]; for (let q = N; q && q.up; q = q.up) out.push(q.p); this.path = out.reverse(); break; }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue; const x = this.o[0] + (N.i + a) * CELL, z = this.o[2] + (N.k + b) * CELL, q = this.w.move(N.p, x - N.p[0], z - N.p[2], TWIN.r, TWIN.h);
        if (Math.hypot(q[0] - x, q[2] - z) > 0.12 || !Number.isFinite(q[1])) continue;
        this.push({ i: N.i + a, k: N.k + b, p: q, g: N.g + Math.hypot(a, b) * CELL, up: N });
      }
    }
    return this.path;
  }
}

export class Twin {
  constructor(world, pos, yaw, hp) { this.w = world; this.pos = pos.slice(); this.yaw = yaw; this.hp = hp; this.order = { k: 'follow' }; this.trail = []; this.cool = 0; this.look = 0; this.prey = null; this.skip = new Map(); this.stuck = 0; this.nav = null; this.t = 0; }
  // you and he change places: the path between you runs the other way
  swap(pos, yaw, hp) { const was = { pos: this.pos, yaw: this.yaw, hp: this.hp }; this.pos = pos.slice(); this.yaw = yaw; this.hp = hp; this.trail.reverse(); this.nav = null; this.prey = null; this.stuck = 0; if (this.order.k !== 'stay') this.order = { k: 'follow' }; else this.order = { k: 'stay', at: this.pos.slice() }; return was; }
  command(o) { this.order = o; this.nav = null; this.prey = null; this.stuck = 0; if (o.k === 'follow') this.skip.clear(); }
  // where you are, a point every TWIN.crumb metres (a lift or a ladder: a jump in height he makes too)
  crumb(p) { const l = this.trail[this.trail.length - 1] || this.pos; if (distXZ(p, l) > TWIN.crumb || Math.abs(p[1] - l[1]) > 1.2) { this.trail.push(p.slice()); if (this.trail.length > 600) this.trail.shift(); } }
  face(d, dt) { if (Math.hypot(d[0], d[2]) > 1e-3) this.yaw += clamp(wrapAngle(yawOf([d[0], 0, d[2]]) - this.yaw), -9 * dt, 9 * dt); }
  walk(to, dt, sp) {
    const d = [to[0] - this.pos[0], 0, to[2] - this.pos[2]], l = Math.hypot(d[0], d[2]); if (l < 1e-3) return 0; this.face(d, dt);
    const s = Math.min(l, sp * dt), q = this.w.move(this.pos, d[0] / l * s, d[2] / l * s, TWIN.r, TWIN.h); if (!Number.isFinite(q[1])) return 0; const m = distXZ(q, this.pos); this.pos = q; return m / s;
  }
  // toward `to`: straight while that works, else round by a searched path; 'no' when there is no way
  go(to, dt, sp) {
    const N = this.nav;
    if (N && distXZ(N.to, to) > 1.5) { this.nav = null; this.stuck = 0; }
    else if (N && N.path && N.path.length) { while (N.path.length > 1 && distXZ(this.pos, N.path[0]) < 0.35) N.path.shift(); if (this.walk(N.path[0], dt, sp) < 0.3) { if ((this.stuck += dt) > 1) { this.nav = null; this.stuck = 0.6; } } else this.stuck = 0; return 'path'; }
    else if (N) { const p = N.step(25); if (p && !p.length) { this.nav = null; this.stuck = 0; return 'no'; } return 'think'; }
    const was = distXZ(this.pos, to); this.walk(to, dt, sp); const now = distXZ(this.pos, to), flat = Math.abs(this.pos[1] - to[1]) < 1.3;
    if (was - now < sp * dt * 0.3 || (!flat && now < 0.5)) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt);
    if (this.stuck > 0.3) { this.nav = new Pather(this.w, this.pos, to); this.stuck = 0; }
    return 'straight';
  }
  // one frame. you: { pos }; enemies as the mission has them; job(order): is that objective still to do. Returns what he did:
  // { hit: enemy id } a slash, { work: kind, id, dt }, { say }
  tick(dt, you, enemies, job) {
    const out = []; this.t += dt; this.cool = Math.max(0, this.cool - dt); if (you) this.crumb(you.pos);
    const O = this.order, post = O.k === 'stay', busy = O.k === 'work', eye = [this.pos[0], this.pos[1] + 1.4, this.pos[2]];
    const can = (e, i, r) => e && e.alive && !e.boss && !e.held && !e.thrown && !e.thrownC && !((this.skip.get(i) || 0) > this.t) && Math.abs(e.pos[1] - this.pos[1]) < (r === Infinity ? 99 : 1.6) && distXZ(e.pos, this.pos) < r;
    if ((this.look -= dt) <= 0) {   // who's near: four looks a second
      this.look = 0.25; let bd = post ? TWIN.post : TWIN.hunt; this.prey = null; const from = post && O.at ? O.at : this.pos;
      if (O.k === 'kill') { if (can(enemies[O.id], O.id, Infinity)) this.prey = O.id; else { this.command({ k: 'follow' }); } }
      else enemies.forEach((e, i) => { if (!can(e, i, 99)) return; const d = distXZ(e.pos, from); if (d < bd && this.w.los(eye, [e.pos[0], e.pos[1] + 1.2, e.pos[2]])) { bd = d; this.prey = i; } });
    }
    if (this.prey !== null) {
      const e = enemies[this.prey];
      if (!can(e, this.prey, Infinity)) this.prey = null;
      else if (distXZ(e.pos, this.pos) < TWIN.slash && Math.abs(e.pos[1] - this.pos[1]) < 1.6) { this.face([e.pos[0] - this.pos[0], 0, e.pos[2] - this.pos[2]], dt); if (this.cool <= 0) { this.cool = TWIN.cool; out.push({ hit: this.prey }); this.look = 0; } return out; }
      else { if (this.go(e.pos, dt, TWIN.speed) === 'no') { this.skip.set(this.prey, this.t + 6); if (O.k === 'kill') { out.push({ say: 'TWIN: CAN\'T REACH HIM' }); this.command({ k: 'follow' }); } this.prey = null; } return out; }
    }
    if (O.k === 'go' || busy) {
      if (busy && job && !job(O)) { out.push({ say: 'TWIN: DONE' }); this.command({ k: 'follow' }); return out; }
      const d = distXZ(this.pos, O.at);
      if (d < (busy ? 1.5 : 0.6) && Math.abs(this.pos[1] - O.at[1]) < 1.8) { if (busy) { this.face([O.at[0] - this.pos[0], 0, O.at[2] - this.pos[2]], dt); out.push({ work: O.kind, id: O.id, dt: dt * TWIN.work }); } else this.command({ k: 'stay', at: this.pos.slice() }); return out; }
      if (this.go(O.at, dt, TWIN.speed) === 'no') { out.push({ say: 'TWIN: CAN\'T GET THERE' }); this.command({ k: 'follow' }); }
      return out;
    }
    if (post) { if (O.at && distXZ(this.pos, O.at) > 1) this.go(O.at, dt, TWIN.speed * 0.6); return out; }
    // follow: along the points you left
    const T = this.trail, yd = you ? distXZ(this.pos, you.pos) : 0;
    if (you && yd < TWIN.near && Math.abs(you.pos[1] - this.pos[1]) < 1.6) { T.length = 0; this.stuck = 0; this.nav = null; return out; }
    if (T.length > 3) { let bi = -1; for (let i = T.length - 1; i > 0; i--) if (distXZ(T[i], this.pos) < 1 && Math.abs(T[i][1] - this.pos[1]) < 1) { bi = i; break; } if (bi > 0) T.splice(0, bi); }   // a corner cut off
    if (!T.length) return out;
    const a = T[0], jump = Math.abs(a[1] - this.pos[1]) > 1.2 && distXZ(a, this.pos) < 4;
    if (jump) { if ((this.leapT = (this.leapT || 0) + dt) > 0.6) { this.leapT = 0; this.pos = a.slice(); T.shift(); } return out; }   // up a ladder, a lift, off a ledge: he leaps it
    if (distXZ(this.pos, a) < 0.45) { T.shift(); this.lag = 0; return out; }
    const was = this.pos.slice(), sp = yd > 7 ? TWIN.speed * 1.25 : yd > 4 ? TWIN.speed : TWIN.speed * 0.55, l = distXZ(a, this.pos);
    if (l < 1.3) { const k = Math.min(1, sp * dt / l); this.face([a[0] - this.pos[0], 0, a[2] - this.pos[2]], dt); this.nav = null; this.lag = 0; this.pos = this.pos.map((v, i) => v + (a[i] - v) * k); return out; }   // on your line: you stood on every point of it, so no walls to check (steps down a stair he'd balk at)
    this.go(a, dt, sp);
    if (distXZ(was, this.pos) < dt * 0.5) { if ((this.lag = (this.lag || 0) + dt) > 3) { this.lag = 0; this.nav = null; this.pos = a.slice(); T.shift(); } } else this.lag = Math.max(0, (this.lag || 0) - dt);   // held up for 3 s: put back on your path
    return out;
  }
}
