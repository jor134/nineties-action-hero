// Rigged characters (hero, terrorists, hostages) posed in code: none of the models come with usable animations.
// Each bone is turned so it points where we want (world space), parent first: legs for walking / kneeling,
// two-bone IK so the hands hold the rifle or reach the player's controllers.
import { setActive } from './gfx.js';
import { sub, add, norm, scale, addScaled, cross, dot, qrot, qmul, qfromTo, qyaw, qaxis, qnorm, qconj as conj, ikElbow, forward, right, dist } from '../math.js';

const N = s => s.replace(/_\d+$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const MIXAMO = { hips: 'mixamorighips', spine: 'mixamorigspine1', neck: 'mixamorigneck', head: 'mixamorighead',
  upL: 'mixamorigleftarm', foreL: 'mixamorigleftforearm', handL: 'mixamoriglefthand', upR: 'mixamorigrightarm', foreR: 'mixamorigrightforearm', handR: 'mixamorigrighthand',
  thighL: 'mixamorigleftupleg', shinL: 'mixamorigleftleg', footL: 'mixamorigleftfoot', thighR: 'mixamorigrightupleg', shinR: 'mixamorigrightleg', footR: 'mixamorigrightfoot' };
// k: scale to metres (measured from each model's rest height)
export const RIGS = {
  hero: { file: 'assets/models/hero.glb', k: 1.0, roles: MIXAMO },
  boss: { file: 'assets/models/boss.glb', k: 1.78 / 1.6365, roles: MIXAMO },
  thug: { file: 'assets/models/thug.glb', k: 1.8 / 185.155, roles: { hips: 'hip', spine: 'chest', neck: 'neck', head: 'head', upL: 'larm', foreL: 'lelbow', handL: 'lwrist', upR: 'rarm', foreR: 'relbow', handR: 'rwrist', thighL: 'lleg', shinL: 'lknee', footL: 'lankle', thighR: 'rleg', shinR: 'rknee', footR: 'rankle' } },
  gunman: { file: 'assets/models/gunman.glb', k: 1.78 / 0.019466, roles: { hips: 'roothips', spine: 'spineupper1', neck: 'headnecklower', head: 'headneckupper', upL: 'armleftshoulder2', foreL: 'armleftelbow', handL: 'armleftwrist', upR: 'armrightshoulder2', foreR: 'armrightelbow', handR: 'armrightwrist', thighL: 'legleftthigh', shinL: 'legleftknee', footL: 'legleftankle', thighR: 'legrightthigh', shinR: 'legrightknee', footR: 'legrightankle' } },
};
// the rifle model ("Assault rifle M4A1" by bobeer): centimetres, muzzle along +Z. Our gun frame: origin at the pistol grip, barrel along -Z.
// Gun frames as in You Can't Hide: muzzle toward -Z, +Y up through the sights, origin at the top of the pistol grip (where the web
// of the hand sits). The rifle is You Can't Hide's own M4 file in its own frame (gun = (-x, y, -z) * 0.01 + (0, 0, -0.143)) with the
// points You Can't Hide uses for the full model (actors.js): muzzle, light, well (magazine goes in), rack (charging handle), fore
// (support grip), win (the red dot's sight window: centre height y, half sizes hx hy, at depth z; measured on this model).
// The pistol is a different model than You Can't Hide's, fitted to its sidearm layout (m4.js SIDE): 16.6 cm from the magazine foot
// to the top of the sight, the bore 4 cm over the hand, the middle of the grip 2.2 cm behind the origin. It was half real size.
export const RIFLE = { file: 'assets/models/rifle.glb', k: 0.01, offset: [0, 0, -0.143], muzzle: [0, 0.064, -0.665], light: [0.036, 0.064, -0.54], well: [0, -0.02, -0.14], rack: [0, 0.09, 0.03], fore: [0, -0.03, -0.31], win: { y: 0.153, hx: 0.02, hy: 0.014, z: -0.043 }, sight: [0, 0.151, 0.045] };
export const PISTOL = { file: 'assets/models/pistol.glb', k: 0.01585, offset: [0, 0.0279, -0.0489], muzzle: [0, 0.04, -0.302], light: [0, 0.0195, -0.14], well: [0, -0.0765, 0.022], rack: [0, 0.04, 0.056], win: { y: 0.0764, hx: 0.0112, hy: 0.008, z: -0.0237 }, sight: [0, 0.0764, 0], tilt: -0.3 };
// GRIP_AT (You Can't Hide): where the controller origin would be for a proper grip, in the gun's frame. The hand is drawn as if
// holding a controller there, so it sits on the gun whatever the real controller is doing.
export const GRIP_AT = { rifle: [0, -0.035, 0.02], pistol: [0, -0.03, 0.012], fore: [0, -0.035, 0] };
// Finger poses (You Can't Hide): i index, g the other three, t thumb; 0 open, 1 fully curled
export const POSE = { gun: { i: 0.3, g: 0.95, t: 0.85 }, fore: { i: 0.75, g: 0.85, t: 0.5 }, mag: { i: 0.8, g: 0.88, t: 0.7 }, pinch: { i: 0.9, g: 0.9, t: 0.8 } };
const qmulN = (a, b) => qnorm(qmul(a, b));   // composed every frame: keep rotations unit length
const CURL = [[1.25, 1.5, 0.95], [1.4, 1.65, 1.05]];   // radians per joint at full curl: index, other fingers
// a hand round a controller (You Can't Hide, actors.js): knuckles forward and a little down, back of the hand out and a little up,
// the knuckles at a small fixed offset from the controller origin (x mirrored for the left hand)
const HAND_FWD = [0, -0.25, -1], HAND_BACK = [0.85, 0.5, -0.1], HAND_KN = [0.018, -0.012, -0.01];
// The most an arm lengthens to reach the hand (You Can't Hide's ARM_STRETCH): real arms are rarely the model's length.
const ARM_STRETCH = 1.75;

const DOWN = [0, -1, 0];
function aim(bone, child, dir) {
  const p = bone.getPositionWorld([0, 0, 0]), c = child.getPositionWorld([0, 0, 0]), cur = sub(c, p), l = Math.hypot(cur[0], cur[1], cur[2]);
  if (l < 1e-6) return;
  const q = qfromTo(scale(cur, 1 / l), norm(dir)); bone.setRotationWorld(qmulN(q, bone.getRotationWorld([0, 0, 0, 1])));
}

// rotation taking direction a0 to a1 and, about it, side vector b0 to b1 (b vectors need not be exactly perpendicular)
function alignFrame(a0, b0, a1, b1) {
  a0 = norm(a0); a1 = norm(a1);
  const q1 = qfromTo(a0, a1), p = qrot(q1, b0);
  const x = norm(sub(p, scale(a1, dot(p, a1)))), y = norm(sub(b1, scale(a1, dot(b1, a1))));
  return qmul(qaxis(a1, Math.atan2(dot(cross(x, y), a1), dot(x, y))), q1);
}

export class Character {
  // prefab: loaded glTF (engine.loadGLTF); kind: key of RIGS
  constructor(gfx, prefab, kind, parent = null) {
    this.kind = kind; this.rig = RIGS[kind]; this.gfx = gfx;
    this.root = gfx.node(parent, kind); this.holder = gfx.node(this.root, kind + '-model');
    const k = this.rig.k; this.holder.setScalingLocal([k, k, k]); this.holder.setRotationLocal(qyaw(Math.PI));   // models face +Z; ours face -Z
    const inst = gfx.engine.scene.instantiate(prefab).root, t = inst.getTransformLocal(new Float32Array(8));
    inst.parent = this.holder; inst.setTransformLocal(t); this.inst = inst;
    const byName = new Map(); const walk = o => { const n = N(o.name || ''); if (n && !byName.has(n)) byName.set(n, o); for (const c of o.children) walk(c); }; walk(inst);
    this.b = {}; this.ok = true;
    for (const [role, name] of Object.entries(this.rig.roles)) { this.b[role] = byName.get(name) || null; if (!this.b[role] && !['spine', 'neck'].includes(role)) this.ok = false; }
    if (!this.ok) console.warn('character rig incomplete', kind, Object.entries(this.b).filter(([, v]) => !v).map(([k2]) => k2));
    this.len = {};
    if (this.ok) for (const s of ['L', 'R']) {
      const u = this.b['up' + s].getPositionWorld([0, 0, 0]), f = this.b['fore' + s].getPositionWorld([0, 0, 0]), h = this.b['hand' + s].getPositionWorld([0, 0, 0]);
      const th = this.b['thigh' + s].getPositionWorld([0, 0, 0]), sh = this.b['shin' + s].getPositionWorld([0, 0, 0]), ft = this.b['foot' + s].getPositionWorld([0, 0, 0]);
      this.len['arm' + s] = [dist(u, f), dist(f, h)]; this.len['leg' + s] = [dist(th, sh), dist(sh, ft)];
    }
    this.fall = 0; this.visible = true;
    // finger chains (mixamo rigs): [joint1, joint2, joint3, tip]
    this.fingers = { L: {}, R: {} };
    for (const [side, nm] of [['L', 'left'], ['R', 'right']]) for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
      const ch = [1, 2, 3, 4].map(k => byName.get(`mixamorig${nm}hand${f}${k}`)); if (ch.every(Boolean)) this.fingers[side][f] = ch;
    }
    this.hasFingers = ['L', 'R'].every(s2 => ['index', 'middle', 'pinky'].every(f => this.fingers[s2][f]));
    if (this.ok && this.hasFingers && this.fingers.L.thumb && this.fingers.R.thumb) this.captureYCH();
  }
  // ---------- You Can't Hide's arm and hand solve (breachline public/js/actors.js, poseSkin), ported line for line ----------
  // Everything is measured once in the rest pose, in the model's frame (the holder: +Z forward, -X its right), then each frame:
  // the hand is a fist round the controller (knuckles forward and a little down, back of the hand out and up), the wrist one palm
  // length behind the knuckles, the elbow from a two-bone solve bent toward (out 0.5, down 0.75, back 0.45), each bone turned from
  // its rest rotation by the rotation that carries its rest direction and rest "pole" onto the new ones, fingers curled from rest.
  captureYCH() {
    const iR = conj(this.holder.getRotationWorld([0, 0, 0, 1])), P = o => o.getPositionWorld([0, 0, 0]), toM = v => qrot(iR, v), Qm = o => qmul(iR, o.getRotationWorld([0, 0, 0, 1]));
    this.Y = {};
    for (const s of ['L', 'R']) {
      const F = this.fingers[s], hand = this.b['hand' + s], fore = this.b['fore' + s], up = this.b['up' + s], h = P(hand);
      const f = sub(P(F.middle[0]), h), t = sub(P(F.thumb[0]), h), b = norm(s === 'R' ? cross(f, t) : cross(t, f)), fn = norm(f), curl = norm(cross(b, fn));
      // You Can't Hide's characters rest with straight fingers; ours rests with them curled round a rifle grip, so each joint's rest
      // bend (toward the palm, about the hand's side axis) is measured and taken off: the pose curls from straight, not on top
      const chain = ch => ch.slice(0, 3).map((j, n) => {
        const par = n === 0 ? fn : norm(sub(P(ch[n]), P(ch[n - 1]))), seg = sub(P(ch[n + 1]), P(j)), flat = v => norm(sub(v, scale(curl, dot(v, curl))));
        const a = flat(par), c = flat(seg), bend = Math.atan2(dot(cross(a, c), curl), dot(a, c));
        return { j, rl: Array.from(j.getRotationLocal([0, 0, 0, 1])), ax: norm(qrot(conj(j.getRotationWorld([0, 0, 0, 1])), curl)), bend };
      });
      this.Y[s] = { f0: toM(fn), b0: toM(b), up0: toM(norm(sub(P(fore), P(up)))), fo0: toM(norm(sub(h, P(fore)))), rq: [Qm(up), Qm(fore), Qm(hand)],
        rl: [up, fore, hand].map(o => Array.from(o.getRotationLocal([0, 0, 0, 1]))), rs: [up, hand].map(o => Array.from(o.getScalingLocal([1, 1, 1]))),
        fingers: ['index', 'middle', 'ring', 'pinky'].filter(k => F[k]).map(k => chain(F[k])), thumb: chain(F.thumb), cur: { i: 0.6, g: 0.7, t: 0.5 } };
    }
  }
  armYCH(s, pos, quat, want, dt = 1 / 72) {
    const Y = this.Y && this.Y[s]; if (!Y) return;
    const up = this.b['up' + s], fore = this.b['fore' + s], hand = this.b['hand' + s], R = this.holder.getRotationWorld([0, 0, 0, 1]), M = v => qrot(R, v), P = o => o.getPositionWorld([0, 0, 0]);
    up.setRotationLocal(Y.rl[0]); fore.setRotationLocal(Y.rl[1]); hand.setRotationLocal(Y.rl[2]);   // lengths and positions from the rest chain
    up.setScalingLocal(Y.rs[0]); hand.setScalingLocal(Y.rs[1]);
    const sx = s === 'R' ? 1 : -1, f1 = qrot(quat, norm([0, -0.25, -1])), b1 = qrot(quat, norm([sx * HAND_BACK[0], HAND_BACK[1], HAND_BACK[2]]));
    const knuckle = add(pos, qrot(quat, [sx * HAND_KN[0], HAND_KN[1], HAND_KN[2]])), palm = dist(P(hand), P(this.fingers[s].middle[0]));
    const wp = addScaled(knuckle, f1, -palm), S0 = P(up); let L1 = dist(S0, P(fore)), L2 = dist(P(fore), P(hand));
    // The hero's arms are short for a real person (0.45 m shoulder to wrist; people are 0.55-0.6): when you reach further, the arm
    // stretches up to 30% so the hand stays on the controller (worked out fresh each frame, so nothing carries over). The hand keeps its size.
    const st = this.stretchArms === false ? 1 : Math.min(1.3, Math.max(1, dist(S0, wp) / (L1 + L2 - 0.002)));
    if (st > 1) { up.setScalingLocal(scale(Y.rs[0], st)); hand.setScalingLocal(scale(Y.rs[1], 1 / st)); L1 *= st; L2 *= st; }
    const out = s === 'R' ? -1 : 1, pole = M([out * 0.5, -0.75, -0.45]), pole0 = M([0, 0, -1]);
    // elbowAt (actors.js): along the shoulder-wrist line, then out toward the pole
    const d0 = sub(wp, S0), ln = Math.max(0.02, Math.hypot(d0[0], d0[1], d0[2])), d = scale(d0, 1 / ln), dd = Math.min(ln, L1 + L2 - 0.002);
    const along = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, L1 * L1 - along * along)), tb = norm(sub(pole, scale(d, dot(pole, d))));
    const el = add(addScaled(S0, d, along), scale(tb, hh));
    up.setRotationWorld(qnorm(qmul(alignFrame(M(Y.up0), pole0, sub(el, S0), pole), qmul(R, Y.rq[0]))));
    fore.setRotationWorld(qnorm(qmul(alignFrame(M(Y.fo0), pole0, sub(wp, P(fore)), pole), qmul(R, Y.rq[1]))));
    hand.setRotationWorld(qnorm(qmul(alignFrame(M(Y.f0), M(Y.b0), f1, b1), qmul(R, Y.rq[2]))));
    // fingers: eased toward the wanted pose, each joint its rest rotation then curled about the hand's side axis
    const c = Y.cur, k = Math.min(1, dt * 22); c.i += (want.i - c.i) * k; c.g += (want.g - c.g) * k; c.t += (want.t - c.t) * k;
    Y.fingers.forEach((ch, fi) => { const a = fi ? CURL[1] : CURL[0], v = fi ? c.g : c.i; ch.forEach((J, n) => J.j.setRotationLocal(qmul(J.rl, qaxis(J.ax, v * a[n] - J.bend)))); });
    Y.thumb.forEach((J, n) => J.j.setRotationLocal(qmul(J.rl, qaxis(J.ax, c.t * [0.3, 0.5, 0.4][n]))));
  }
  // hand frame from the bones: forward = wrist to middle knuckle, palm = the side the fingers curl towards
  handFrame(s) {
    const F = this.fingers[s], h = this.b['hand' + s].getPositionWorld([0, 0, 0]);
    const fwd = norm(sub(F.middle[0].getPositionWorld([0, 0, 0]), h)), across = norm(sub(F.index[0].getPositionWorld([0, 0, 0]), F.pinky[0].getPositionWorld([0, 0, 0])));
    const palm = norm(cross(across, fwd)); if (s === 'L') scale(palm, -1, palm);   // checked against the rest pose: the fingers curl toward it
    return { fwd, palm };
  }
  // turn the hand so its forward and palm point along the given world directions
  orientHand(s, fwd, palm) {
    const hand = this.b['hand' + s]; if (!hand || !this.hasFingers) return;
    const cur = this.handFrame(s), q1 = qfromTo(cur.fwd, norm(fwd)), p1 = qrot(q1, cur.palm), f = norm(fwd);
    const a = norm(sub(p1, scale(f, dot(p1, f)))), b = norm(sub(palm, scale(f, dot(palm, f))));
    const ang = Math.atan2(dot(cross(a, b), f), dot(a, b)), q = qmul(qaxis(f, ang), q1);
    hand.setRotationWorld(qmulN(q, hand.getRotationWorld([0, 0, 0, 1])));
  }
  // Fingers: eased each frame toward a pose { i, g, t } (You Can't Hide). Each joint starts from its rest rotation and turns only
  // about the finger's bend axis (toward the palm), so the fingers never twist about their length.
  pose(s, want, dt = 1 / 72) {
    if (!this.hasFingers) return;
    this.fRest = this.fRest || {}; if (!this.fRest[s]) this.fRest[s] = Object.fromEntries(Object.entries(this.fingers[s]).map(([f, ch]) => [f, ch.map(j => Array.from(j.getRotationLocal([0, 0, 0, 1])))]));
    this.cur = this.cur || {}; const c = this.cur[s] = this.cur[s] || { i: 0.1, g: 0.1, t: 0.1 }, k = Math.min(1, dt * 22);
    c.i += (want.i - c.i) * k; c.g += (want.g - c.g) * k; c.t += (want.t - c.t) * k;
    const rest = this.fRest[s]; for (const [f, ch] of Object.entries(this.fingers[s])) ch.forEach((j, n) => j.setRotationLocal(rest[f][n]));
    const { fwd, palm } = this.handFrame(s), axis = norm(cross(fwd, palm)), sg = s === 'R' ? 1 : -1;   // turning +angle about axis takes fwd toward the palm
    for (const [f, ch] of Object.entries(this.fingers[s])) {
      if (f === 'thumb') { let th = 0.15; for (let n = 1; n < 3; n++) { th += c.t * [0.5, 0.45][n - 1]; const j = ch[n]; if (j) j.setRotationWorld(qmulN(qaxis(fwd, sg * th * 0.6), j.getRotationWorld([0, 0, 0, 1]))); } continue; }
      // absolute bends: each joint ends up a[n] * v from straight (the hero's rest pose already has curled fingers - adding to it
      // over-bent the last joints and left "open" hands half closed). Bend is measured about the hand's side axis, toward the palm.
      const a = f === 'index' ? CURL[0] : CURL[1], v = f === 'index' ? c.i : c.g, P = o => o.getPositionWorld([0, 0, 0]);
      for (let n = 0; n < 3; n++) {
        const j = ch[n], parent = n === 0 ? fwd : norm(sub(P(ch[n]), P(ch[n - 1]))), seg = sub(P(ch[n + 1]), P(j));
        const flat = norm(sub(seg, scale(axis, dot(seg, axis)))), pf = norm(sub(parent, scale(axis, dot(parent, axis))));
        const now = Math.atan2(dot(cross(pf, flat), axis), dot(pf, flat));
        j.setRotationWorld(qmulN(qaxis(axis, a[n] * v - now), j.getRotationWorld([0, 0, 0, 1])));
      }
    }
  }
  // The hand drawn as if round a controller at pose (pos, q) (You Can't Hide's hand solve): the knuckles at HAND_KN from the controller,
  // the wrist one palm length behind them, the hand turned to HAND_FWD / HAND_BACK. For a gun the pose is the gun's GRIP_AT point.
  atController(s, pos, q, pole, fingers, dt) {
    if (!this.ok) return;
    const sx = s === 'R' ? 1 : -1, f1 = norm(qrot(q, HAND_FWD)), b1 = norm(qrot(q, [sx * HAND_BACK[0], HAND_BACK[1], HAND_BACK[2]]));
    this.palmLen = this.palmLen || {}; if (this.palmLen[s] == null) this.palmLen[s] = this.hasFingers ? dist(this.b['hand' + s].getPositionWorld([0, 0, 0]), this.fingers[s].middle[0].getPositionWorld([0, 0, 0])) : 0.09;
    const knuckle = add(pos, qrot(q, [sx * HAND_KN[0], HAND_KN[1], HAND_KN[2]]));
    this.reach(s, addScaled(knuckle, f1, -this.palmLen[s]), pole);
    this.orientHand(s, f1, scale(b1, -1));
    this.shareTwist(s, () => this.orientHand(s, f1, scale(b1, -1)));
    if (fingers) this.pose(s, fingers, dt);
  }
  // A forearm turns with the wrist (radius over ulna): give the forearm part of the hand's twist about the forearm so the skin at
  // the wrist doesn't wring like a sweet wrapper, then put the hand back where it was. reorient: re-applies the hand's rotation.
  shareTwist(s, reorient, share = 0.6) {
    const fore = this.b['fore' + s], hand = this.b['hand' + s]; if (!fore || !hand) return;
    const rest = this.armRest && this.armRest[s]; if (!rest) return;
    const axW = norm(sub(hand.getPositionWorld([0, 0, 0]), fore.getPositionWorld([0, 0, 0]))), axL = qrot(conj(fore.getRotationWorld([0, 0, 0, 1])), axW);
    const relF = qmul(hand.getRotationLocal([0, 0, 0, 1]), conj(rest[2]));   // the hand's turn away from rest, in the forearm's frame
    const tw = 2 * Math.atan2(dot([relF[0], relF[1], relF[2]], axL), relF[3]);
    const t = Math.atan2(Math.sin(tw), Math.cos(tw)) * share;
    fore.setRotationWorld(qmulN(qaxis(axW, t), fore.getRotationWorld([0, 0, 0, 1]))); reorient();
  }
  // older callers (enemies, the dojo display): a hand on a gun at its grip, or an open hand at a controller pose
  holdGrip(s, point, q, pole) { this.atController(s, point, q, pole, POSE.gun); }
  openHand(s, pos, q, pole) { this.atController(s, pos, q, pole, { i: 0.05, g: 0.08, t: 0.1 }); }
  grip() { /* fingers are posed every frame now (pose) */ }
  setVisible(v) { if (this.visible === v) return; this.visible = v; setActive(this.root, v); }
  place(pos, yaw) { this.yaw = yaw; this.root.setPositionWorld(pos); this.root.setRotationWorld(qyaw(yaw)); this.pos = pos; }
  hideHead() { if (this.b.head) this.b.head.setScalingLocal([0.001, 0.001, 0.001]); }   // own body: the camera sits in the head
  legs(walkPhase = 0, moving = false) {
    if (!this.ok) return;
    const f = forward(this.yaw), r = right(this.yaw);
    for (const [s, ph] of [['L', 0], ['R', Math.PI]]) {
      const sw = moving ? Math.sin(walkPhase + ph) * 0.45 : 0, bend = moving ? Math.max(0, -Math.cos(walkPhase + ph)) * 0.7 : 0.03;
      const th = addScaled(scale(DOWN, Math.cos(sw)), f, Math.sin(sw)); aim(this.b['thigh' + s], this.b['shin' + s], th);
      const a = sw - bend; aim(this.b['shin' + s], this.b['foot' + s], addScaled(scale(DOWN, Math.cos(a)), f, Math.sin(a)));
      void r;
    }
  }
  kneel() {
    if (!this.ok) return;
    const f = forward(this.yaw);
    for (const s of ['L', 'R']) { aim(this.b['thigh' + s], this.b['shin' + s], addScaled(DOWN, f, 0.25)); aim(this.b['shin' + s], this.b['foot' + s], addScaled(scale(f, -1), DOWN, 0.15)); }
  }
  // hand on side s ('L' | 'R') reaches target T (world), elbow pulled towards pole P
  reach(s, T, P) {
    if (!this.ok) return;
    const up = this.b['up' + s], fore = this.b['fore' + s], hand = this.b['hand' + s]; let [a, b] = this.len['arm' + s];
    const S = up.getPositionWorld([0, 0, 0]);
    if (this.stretchArms) {
      // As You Can't Hide does it: when the hand (on a controller, or locked to a gun's grip) is further from the shoulder than the
      // model's arm is long, upper arm and forearm lengthen together and the hand keeps its size. reach: the furthest the hands have
      // got from the shoulders lately (fading 2 cm a second), so the arms take on your arm length and keep a natural elbow bend at
      // shorter reaches, instead of only lengthening when a hand is out of range. A long one-off reach fades in seconds.
      const d = dist(S, T), L = a + b, now = typeof performance !== 'undefined' ? performance.now() / 1000 : 0, dt = Math.min(0.1, Math.max(0, now - (this.reachT || now))); this.reachT = now;
      this.armReach = Math.max(d < L * 1.3 ? d : 0, (this.armReach ?? L * 1.1) - dt * 0.02);
      const k = Math.min(ARM_STRETCH, Math.max(1, this.armReach * 0.97 / L, d / (L - 0.004)));
      this.rest = this.rest || {}; if (!this.rest[s]) this.rest[s] = { up: Array.from(up.getScalingLocal([0, 0, 0])), hand: Array.from(hand.getScalingLocal([0, 0, 0])) };
      const r = this.rest[s]; up.setScalingLocal(r.up.map(v => v * k)); hand.setScalingLocal(r.hand.map(v => v / k)); a *= k; b *= k;
    }
    const E = ikElbow(S, T, a, b, P);
    // Start from the rest pose every frame: turning bones from where they were last frame lets twist about each bone's length
    // build up (the arms got more and more wrung out the longer you played).
    this.armRest = this.armRest || {}; if (!this.armRest[s]) this.armRest[s] = [up, fore, hand].map(o => Array.from(o.getRotationLocal([0, 0, 0, 1])));
    const R = this.armRest[s]; up.setRotationLocal(R[0]); fore.setRotationLocal(R[1]); hand.setRotationLocal(R[2]);
    // upper arm: along shoulder -> elbow, rolled so the elbow bends in the plane of shoulder, elbow and hand, then the forearm hinges
    // to the hand. The elbow's hinge axis comes from the rest pose: the hero's rest pose is already bent (a rifle hold), the enemy
    // rigs rest with straight arms, where the hinge is the one that swings the forearm forward.
    const F0 = fore.getPositionWorld([0, 0, 0]), u0 = norm(sub(F0, S)), f0 = norm(sub(hand.getPositionWorld([0, 0, 0]), F0));
    let n0 = cross(u0, f0); n0 = Math.hypot(n0[0], n0[1], n0[2]) > 0.25 ? norm(n0) : norm(cross(u0, forward(this.yaw ?? 0)));
    const u = norm(sub(E, S)), fd = sub(T, E); let n = cross(u, fd);
    if (Math.hypot(n[0], n[1], n[2]) < 1e-5) n = cross(u, forward(this.yaw ?? 0)); n = norm(n);
    up.setRotationWorld(qmulN(alignFrame(u0, n0, u, n), up.getRotationWorld([0, 0, 0, 1])));
    aim(fore, hand, sub(T, fore.getPositionWorld([0, 0, 0])));
  }
  armsDown() {
    if (!this.ok) return;
    const r = right(this.yaw), f = forward(this.yaw);
    for (const [s, sg] of [['L', -1], ['R', 1]]) { const S = this.b['up' + s].getPositionWorld([0, 0, 0]), [a, b] = this.len['arm' + s]; this.reach(s, add(addScaled(S, r, sg * 0.12), [0, -(a + b) * 0.97, 0]), addScaled(addScaled(S, f, -0.3), r, sg * 0.3)); }
  }
  handsOnHead() {
    if (!this.ok || !this.b.head) return;
    const H = this.b.head.getPositionWorld([0, 0, 0]), r = right(this.yaw), f = forward(this.yaw);
    for (const [s, sg] of [['L', -1], ['R', 1]]) this.reach(s, add(addScaled(addScaled(H, r, sg * 0.09), f, -0.06), [0, 0.06, 0]), addScaled(addScaled(H, r, sg * 0.6), f, 0.2));
  }
  // hold a gun whose grip and fore-grip are world points
  holdGun(grip, fore) {
    const r = right(this.yaw), f = forward(this.yaw);
    if (this.b.upR) { const S = this.b.upR.getPositionWorld([0, 0, 0]); this.reach('R', grip, add(addScaled(addScaled(S, r, 0.35), f, -0.2), [0, -0.5, 0])); }
    if (fore && this.b.upL) { const S = this.b.upL.getPositionWorld([0, 0, 0]); this.reach('L', fore, add(addScaled(S, r, -0.4), [0, -0.5, 0])); }
  }
  // fall over backwards over ~0.6 s (t: seconds since death)
  die(t) {
    const a = Math.min(1, t / 0.6) * Math.PI / 2 * 0.98, r = right(this.yaw);
    this.root.setRotationWorld(qmulN(qaxis(r, a), qyaw(this.yaw)));
    this.root.setPositionWorld([this.pos[0], this.pos[1] + Math.sin(a) * 0.12, this.pos[2]]);
  }
}

// a gun model in our gun frame (grip at the origin, barrel along -Z)
export function gunModel(gfx, prefab, spec, parent) {
  const o = gfx.node(parent, 'gun'), m = gfx.node(o, 'gun-model');
  if (!prefab) return o;   // model failed to load: an invisible gun still shoots
  m.setPositionLocal(spec.offset); m.setRotationLocal(qyaw(Math.PI)); m.setScalingLocal([spec.k, spec.k, spec.k]);
  const inst = gfx.engine.scene.instantiate(prefab).root, t = inst.getTransformLocal(new Float32Array(8)); inst.parent = m; inst.setTransformLocal(t);
  return o;
}
export const gunPoint = (o, local) => { const q = o.getRotationWorld([0, 0, 0, 1]), p = o.getPositionWorld([0, 0, 0]); return add(p, qrot(q, local)); };
export const gunDir = o => qrot(o.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]);
export { cross };
