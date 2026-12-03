// Rigged characters (hero, terrorists, hostages) posed in code: none of the models come with usable animations.
// Each bone is turned so it points where we want (world space), parent first: legs for walking / kneeling,
// two-bone IK so the hands hold the rifle or reach the player's controllers.
import { setActive } from './gfx.js';
import { sub, add, norm, scale, addScaled, cross, dot, qrot, qmul, qfromTo, qyaw, qaxis, ikElbow, forward, right, dist } from '../math.js';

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
// Handling points in the gun frame (grip at the origin, barrel along -Z), measured on the models (tools: side and front renders):
// muzzle, fore (vertical fore-grip), well (where the held magazine goes in), rack (charging handle / slide serrations: grip it and
// pull back), light (front of the weapon light), win (the red dot's sight window: centre height y, half sizes hx hy, at depth z).
export const RIFLE = { file: 'assets/models/rifle.glb', k: 0.0085, offset: [0, 0.055, -0.16], muzzle: [0, 0.117, -0.62], fore: [0, 0.02, -0.3], well: [0, -0.04, -0.13], rack: [0, 0.138, 0.0], light: [0, 0.16, -0.45], win: { y: 0.185, hx: 0.017, hy: 0.012, z: -0.075 }, sight: [0, 0.155, 0] };
export const PISTOL = { file: 'assets/models/pistol.glb', k: 0.0085, offset: [0, 0.034, -0.026], muzzle: [0, 0.051, -0.17], well: [0, -0.035, 0.012], rack: [0, 0.046, 0.022], light: [0, 0.028, -0.07], win: { y: 0.062, hx: 0.005, hy: 0.0035, z: 0.0 }, sight: [0, 0.067, 0], tilt: -0.3 };
// You Can't Hide: a controller is held steeper than a pistol grip, so in VR the pistol is turned 0.3 rad up from the controller
// (PISTOL_TILT); the hand drawn on it is turned back so it still matches the controller.
// The most an arm lengthens to reach the hand (You Can't Hide's ARM_STRETCH): real arms are rarely the model's length.
const ARM_STRETCH = 1.75;

const DOWN = [0, -1, 0];
function aim(bone, child, dir) {
  const p = bone.getPositionWorld([0, 0, 0]), c = child.getPositionWorld([0, 0, 0]), cur = sub(c, p), l = Math.hypot(cur[0], cur[1], cur[2]);
  if (l < 1e-6) return;
  const q = qfromTo(scale(cur, 1 / l), norm(dir)); bone.setRotationWorld(qmul(q, bone.getRotationWorld([0, 0, 0, 1])));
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
  }
  // hand frame from the bones: forward = wrist to middle knuckle, palm = the side the fingers curl towards
  handFrame(s) {
    const F = this.fingers[s], h = this.b['hand' + s].getPositionWorld([0, 0, 0]);
    const fwd = norm(sub(F.middle[0].getPositionWorld([0, 0, 0]), h)), across = norm(sub(F.index[0].getPositionWorld([0, 0, 0]), F.pinky[0].getPositionWorld([0, 0, 0])));
    const palm = norm(cross(fwd, across)); if (s === 'L') scale(palm, -1, palm);
    return { fwd, palm };
  }
  // turn the hand so its forward and palm point along the given world directions
  orientHand(s, fwd, palm) {
    const hand = this.b['hand' + s]; if (!hand || !this.hasFingers) return;
    const cur = this.handFrame(s), q1 = qfromTo(cur.fwd, norm(fwd)), p1 = qrot(q1, cur.palm), f = norm(fwd);
    const a = norm(sub(p1, scale(f, dot(p1, f)))), b = norm(sub(palm, scale(f, dot(palm, f))));
    const ang = Math.atan2(dot(cross(a, b), f), dot(a, b)), q = qmul(qaxis(f, ang), q1);
    hand.setRotationWorld(qmul(q, hand.getRotationWorld([0, 0, 0, 1])));
  }
  // curl the fingers once into a grip (local rotations persist while the arm is posed every frame).
  // amount per joint in radians; trigger: how far the index finger curls (0..1 of the others)
  grip(s, amount = [0.95, 1.15, 0.8], trigger = 0.55) {
    if (!this.hasFingers || this.gripped && this.gripped[s]) return; (this.gripped = this.gripped || {})[s] = true;
    const { fwd, palm } = this.handFrame(s), axis = norm(cross(fwd, palm));   // rotating about this turns fingers towards the palm
    for (const [f, ch] of Object.entries(this.fingers[s])) {
      if (f === 'thumb') { for (let k = 0; k < 2; k++) { const j = ch[k + 1]; j.setRotationWorld(qmul(qaxis(fwd, (s === 'R' ? 1 : -1) * 0.35), j.getRotationWorld([0, 0, 0, 1]))); } continue; }
      const k0 = f === 'index' ? trigger : 1;
      for (let k = 0; k < 3; k++) {
        const j = ch[k], tip0 = ch[3].getPositionWorld([0, 0, 0]), base = ch[0].getPositionWorld([0, 0, 0]);
        let q = qaxis(axis, amount[k] * k0);
        // make sure the curl goes towards the palm (rigs differ in which way the axis points)
        const test = qrot(q, sub(tip0, j.getPositionWorld([0, 0, 0])));
        if (dot(test, palm) < dot(sub(tip0, j.getPositionWorld([0, 0, 0])), palm)) q = qaxis(axis, -amount[k] * k0);
        j.setRotationWorld(qmul(q, j.getRotationWorld([0, 0, 0, 1]))); void base;
      }
    }
  }
  // put hand s on a grip: point is where the palm closes, q the gun's world rotation (barrel along -Z), side +1 right hand / -1 left
  holdGrip(s, point, q, pole) {
    // tuned in the editor preview: wrist level with and behind the grip, knuckles forward and a little down
    const sg = s === 'R' ? 1 : -1, wrist = add(point, qrot(q, [sg * 0.03, 0.025, 0.085]));
    this.reach(s, wrist, pole);
    this.orientHand(s, qrot(q, norm([sg * 0.25, -0.3, -0.92])), qrot(q, [-sg, 0, 0]));
  }
  // an empty hand at a controller pose (q: aim orientation)
  openHand(s, pos, q, pole) {
    const sg = s === 'R' ? 1 : -1; this.reach(s, add(pos, qrot(q, [0, 0, 0.07])), pole);
    this.orientHand(s, qrot(q, [0, -0.2, -1]), qrot(q, [-sg, 0, 0]));
  }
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
    aim(up, fore, sub(E, S)); aim(fore, hand, sub(T, fore.getPositionWorld([0, 0, 0])));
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
    this.root.setRotationWorld(qmul(qaxis(r, a), qyaw(this.yaw)));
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
