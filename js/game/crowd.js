// A crowd of heroes run by the headset (22 Dec): the cave arena's frame-rate test now, the seed of PvP's bots later. Each walks from point to
// point over the map (round what's in the way: twin.js Pather), looks where he goes, holds his own hero's gun and fires now and then.
// What he gives out is a pose exactly as a teammate's headset sends it (game.js netTick), so he costs what a real player costs to draw.
// Pure logic, no engine.
import { HEROES } from './heroes.js';
import { Pather } from './twin.js';
import { add, addScaled, distXZ, forward, qmul, qaxis, qrot, qyaw, wrapAngle, yawOf, clamp } from './math.js';

const SPEED = 2.6, EYE = 1.68;
export class Crowd {
  // points: where they walk between; ids: hero ids, taken in turn; r: a random number source
  constructor(world, points, ids, n, r = Math.random) {
    this.w = world; this.points = points; this.r = r; this.turn = 0;
    this.bots = Array.from({ length: n }, (_, i) => { const p = points[(i * 7 + 3) % points.length], H = HEROES[ids[i % ids.length]];
      return { id: 'bot:' + i, hero: ids[i % ids.length], pos: p.slice(), yaw: r() * 6.28, path: [], find: null, wait: r() * 2, fire: 1 + r() * 4, stuck: 0, w: H.noGuns ? 'none' : H.primary === 'none' ? 'pistol' : 'rifle' }; });
  }
  // one frame; shots: filled with { o, h, w } for every shot fired
  tick(dt, shots = []) {
    // one search at a time, a little a frame, however many bots there are
    const S = this.bots.filter(b => b.find); if (S.length) { const b = S[this.turn++ % S.length], p = b.find.step(12); if (p) { b.path = p; b.find = null; if (!p.length) b.wait = 0.5; } }
    for (const b of this.bots) {
      if (b.wait > 0) b.wait -= dt;
      else if (b.path.length) {
        const to = b.path[0], d = [to[0] - b.pos[0], 0, to[2] - b.pos[2]], l = Math.hypot(d[0], d[2]);
        if (l < 0.35) { b.path.shift(); if (!b.path.length) b.wait = this.r() * 1.5; }
        else { b.yaw += clamp(wrapAngle(yawOf(d) - b.yaw), -5 * dt, 5 * dt); const s = Math.min(l, SPEED * dt), q = this.w.move(b.pos, d[0] / l * s, d[2] / l * s, 0.25, 1.7); if (!Number.isFinite(q[1]) || distXZ(q, b.pos) < s * 0.2) { if ((b.stuck += dt) > 1) { b.stuck = 0; b.path = []; } } else { b.stuck = 0; } if (Number.isFinite(q[1])) b.pos = q; }
      } else if (!b.find) {
        const near = this.points.filter(p => { const up = Math.abs(p[1] - b.pos[1]), d = distXZ(p, b.pos) + (up > 2 ? up * 5 : 0); return d > 6 && d < (up > 2 ? 30 : 45);   /* another floor: only one near by */ }), to = near[Math.floor(this.r() * near.length)] || this.points[Math.floor(this.r() * this.points.length)];
        b.find = new Pather(this.w, b.pos, to, 5000);
      }
      if (b.w !== 'none' && (b.fire -= dt) <= 0) { b.fire = 1.5 + this.r() * 3; const f = forward(b.yaw), o = add(addScaled(b.pos, f, 0.7), [0, 1.35, 0]); shots.push({ o, h: addScaled(o, f, 25), w: b.w }); }
    }
    return shots;
  }
  // a bot as his headset would send him
  pose(b) {
    const q = qyaw(b.yaw), at = v => add(b.pos, qrot(q, v)), long = b.w === 'rifle', gq = qmul(q, qaxis([1, 0, 0], long ? -0.05 : 0)), R = at(b.w === 'none' ? [0.22, 1.05, -0.2] : [0.14, 1.36, -0.32]), L = at(long ? [0.02, 1.36, -0.64] : [-0.22, 1.05, -0.2]);
    return { t: 'p', b: [...b.pos, b.yaw], h: [...add(b.pos, [0, EYE, 0]), ...q], l: [...L, ...q], r: [...R, ...gq], w: b.w, g: b.w === 'none' ? undefined : [...R, ...gq], hand: 'R', th: long ? 1 : 0, alive: true, mv: b.path.length ? 1 : 0, mode: 'mission', hk: b.hero, ck: 0 };
  }
}
