// The Rapture's body (22 Dec): a two-legged animal can't use the heroes' human skeleton (chars.js Character), so he has his own: the clips
// from his model (tools/raptor_make.py: idle, walk, run, roar) blended by how fast he moves over the ground, his arms put on your
// controllers, his jaw opened on a slash. Same calls as Character where the game shares them.
import { setActive, Gfx } from './gfx.js';
import { sub, add, norm, scale, addScaled, cross, dot, qrot, qmul, qfromTo, qyaw, qaxis, qnorm, ikElbow, forward, right, dist, clamp } from '../math.js';

const P = o => o.getPositionWorld([0, 0, 0]), Q = o => o.getRotationWorld([0, 0, 0, 1]);
const turn = (o, q) => o.setRotationWorld(qnorm(qmul(q, Q(o))));
function aim(bone, child, dir) { const c = sub(P(child), P(bone)), l = Math.hypot(c[0], c[1], c[2]); if (l > 1e-6) turn(bone, qfromTo(scale(c, 1 / l), norm(dir))); }

export class Raptor {
  static ANIM = null; static load = null;
  static ready() { return Raptor.load || (Raptor.load = fetch('assets/anim/raptor.json').then(r => r.arrayBuffer()).then(b => { Raptor.ANIM = JSON.parse(new TextDecoder().decode(b)); }).catch(e => { console.warn('raptor clips', e); Raptor.load = null; })); }
  constructor(gfx, prefab, kind, parent = null) {
    this.kind = kind; this.raptor = true; this.ok = true; this.gfx = gfx; this.b = {}; this.len = {}; this.visible = true;
    this.root = gfx.node(parent, kind); this.holder = gfx.node(this.root, kind + '-model'); this.holder.setRotationLocal(qyaw(Math.PI));   // the model faces +Z; ours face -Z
    const inst = gfx.fresh(gfx.engine.scene.instantiate(prefab).root), t = inst.getTransformLocal(new Float32Array(8)); inst.parent = this.holder; inst.setTransformLocal(t); this.inst = inst;
    { const sh = o => { for (const m of o.getComponents('mesh')) if (m.material) Gfx.gloss(m.material, 0.3, 18); for (const c of o.children) sh(c); }; sh(inst); }   // wet hide, as in his film
    this.by = new Map(); const walk = o => { if (o.name && !this.by.has(o.name)) this.by.set(o.name, o); for (const c of o.children) walk(c); }; walk(inst);
    this.w = { idle: 1, walk: 0, run: 0, roar: 0 }; this.ph = { idle: Math.random(), walk: 0, run: 0, roar: 0 }; this.v = 0; this.last = null; this.bite = 0; this.downT = 0; this.yaw = 0; this.pos = [0, 0, 0];
    Raptor.ready();
  }
  setVisible(v) { if (this.visible === v) return; this.visible = v; setActive(this.root, v); }
  place(pos, yaw) { this.yaw = yaw; this.pos = pos; const lie = clamp(this.downT / 0.7, 0, 1) ** 2; this.root.setPositionWorld(lie > 0 ? [pos[0], pos[1] + 0.26 * lie, pos[2]] : pos); this.root.setRotationWorld(this.downT > 0 ? qmul(qyaw(yaw), qaxis([0, 0, 1], -1.45 * lie)) : qyaw(yaw)); }
  hideHead() { const n = this.by.get('neck1'); if (n) n.setScalingLocal([0.001, 0.001, 0.001]); }   // your own: the camera sits where his head is
  strike() { this.bite = 0.45; } roar() { this.roarT = Raptor.ANIM ? Raptor.ANIM.clips.roar.T - 0.2 : 0; }
  kickLeg() { } splits() { } resetPose() { this.downT = 0; } downAnim() { return true; } ragOk() { return false; }
  // the clips, blended by his own speed over the ground (from where he was placed), each played as fast as his feet need
  animate(dt) {
    const A = Raptor.ANIM; if (!A || !(dt > 0)) return; const C = A.clips;
    if (!this.nodes) this.nodes = A.joints.map(n => this.by.get(n) || null);
    const d = this.last ? Math.hypot(this.pos[0] - this.last[0], this.pos[2] - this.last[2]) / dt : 0; this.last = this.pos.slice(); this.v += (Math.min(d, 9) - this.v) * Math.min(1, dt * 8);
    if (this.roarT > 0) this.roarT -= dt; if (this.bite > 0) this.bite = Math.max(0, this.bite - dt);
    const v = this.downT > 0 ? 0 : this.v, still = clamp((v - 0.15) / 0.5, 0, 1), fast = clamp((v - 2) / 1, 0, 1), roar = this.roarT > 0 && v < 0.5 && !(this.downT > 0) ? 1 : 0;
    const want = { idle: (1 - still) * (1 - roar), walk: still * (1 - fast), run: still * fast, roar: (1 - still) * roar }, k = Math.min(1, dt * 7); let sum = 0;
    for (const n in want) { this.w[n] += (want[n] - this.w[n]) * k; if (this.w[n] < 0.01) this.w[n] = 0; sum += this.w[n]; }
    if (this.w.walk > 0 && this.w.run > 0) this.ph.run = this.ph.run || this.ph.walk;
    const on = []; for (const n in want) { const c = C[n], rate = c.speed ? Math.max(0.35, v / c.speed) : this.downT > 0 ? 0 : 1; if (n === 'roar' && !roar && this.w.roar === 0) this.ph.roar = 0; if (this.w[n] > 0) { this.ph[n] = (this.ph[n] + dt * rate / c.T) % 1; on.push([c, this.w[n] / sum, this.ph[n] * c.n]); } }
    const nj = A.joints.length, H = [0, 0, 0];
    for (const [c, w, t] of on) { const a = Math.floor(t) % c.n, b = (a + 1) % c.n, f = t - Math.floor(t); for (let i = 0; i < 3; i++) H[i] += w * (c.h[a * 3 + i] * (1 - f) + c.h[b * 3 + i] * f); }
    const q = [0, 0, 0, 0];
    for (let j = 0; j < nj; j++) {
      const o = this.nodes[j]; if (!o) continue; q[0] = q[1] = q[2] = q[3] = 0; let r = null;
      for (const [c, w, t] of on) {
        const a = (Math.floor(t) % c.n) * nj * 4 + j * 4, b = ((Math.floor(t) + 1) % c.n) * nj * 4 + j * 4, f = t - Math.floor(t), Z = c.q; r = r || [Z[a], Z[a + 1], Z[a + 2], Z[a + 3]];
        for (const [i0, wt] of [[a, w * (1 - f)], [b, w * f]]) { const s = Z[i0] * r[0] + Z[i0 + 1] * r[1] + Z[i0 + 2] * r[2] + Z[i0 + 3] * r[3] < 0 ? -wt : wt; q[0] += Z[i0] * s; q[1] += Z[i0 + 1] * s; q[2] += Z[i0 + 2] * s; q[3] += Z[i0 + 3] * s; }
      }
      o.setRotationLocal(qnorm(q.slice()));
    }
    const hip = this.by.get('hip'); if (hip) hip.setPositionLocal(H);
    if (this.bite > 0 && this.by.get('jaw')) { const s = Math.sin(Math.PI * (1 - this.bite / 0.45)), r = right(this.yaw); turn(this.by.get('neck1'), qaxis(r, -0.35 * s)); turn(this.by.get('jaw'), qaxis(r, -0.6 * s)); for (const sd of ['L', 'R']) turn(this.by.get('arm.001.' + sd), qaxis(r, 0.9 * s)); }
  }
  // his claw on side s ('L' | 'R') at a controller (world): the arm bends at the elbow and lengthens as far as it must
  reach(s, pos, quat) {
    const up = this.by.get('arm.001.' + s), fore = this.by.get('arm.002.' + s), hand = this.by.get('hand.' + s), mid = this.by.get('finger.b.001.' + s); if (!up || !fore || !hand) return;
    this.rest = this.rest || {}; const R = this.rest[s] || (this.rest[s] = [up, hand].map(o => Array.from(o.getScalingLocal([0, 0, 0]))));
    up.setScalingLocal(R[0]); hand.setScalingLocal(R[1]);
    const S = P(up); let a = dist(S, P(fore)), b = dist(P(fore), P(hand)); const palm = mid ? dist(P(hand), P(mid)) : 0.1, fw = qrot(quat, [0, 0, -1]), T = addScaled(pos, fw, -palm), k = clamp(dist(S, T) / (a + b - 0.004), 1, 3.2);
    if (k > 1) { up.setScalingLocal(R[0].map(v => v * k)); hand.setScalingLocal(R[1].map(v => v / k)); a *= k; b *= k; }
    const f = forward(this.yaw), E = ikElbow(S, T, a, b, add(addScaled(S, f, -0.6), [0, -1, 0])); aim(up, fore, sub(E, S)); aim(fore, hand, sub(T, P(fore)));
    if (mid) { aim(hand, mid, fw); const c = norm(sub(P(this.by.get('finger.c.001.' + s) || mid), P(this.by.get('finger.a.001.' + s) || mid))), side = norm(cross(fw, qrot(quat, [0, 1, 0]))), n = norm(sub(c, scale(fw, dot(c, fw)))), want = s === 'L' ? side : scale(side, -1); turn(hand, qaxis(fw, Math.atan2(dot(cross(n, want), fw), dot(n, want)))); }
    const dn = qrot(quat, [0, -1, 0]);   // his claws reach out ahead of the hand, tips hooked down (at rest they fold under: you'd never see them)
    for (const f3 of ['a', 'b', 'c']) { const j = [1, 2, 3].map(i => this.by.get(`finger.${f3}.00${i}.` + s)); if (j[0] && j[1]) aim(j[0], j[1], add(scale(fw, 0.95), scale(dn, 0.2))); if (j[1] && j[2]) aim(j[1], j[2], add(scale(fw, 0.75), scale(dn, 0.65))); }
  }
  // where his shoulders are from his own origin (metres ahead): your own body is set so they sit just behind your eyes
  shoulderAhead() { const a = this.by.get('arm.001.L'), b = this.by.get('arm.001.R'); if (!a || !b) return 0.7; const m = scale(add(P(a), P(b)), 0.5), f = forward(this.yaw); return dot(sub(m, this.pos), f); }
}
