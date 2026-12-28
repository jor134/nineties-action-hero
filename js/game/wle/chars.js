// Rigged characters (hero, terrorists, hostages) posed in code: none of the models come with usable animations.
// Each bone is turned so it points where we want (world space), parent first: legs for walking / kneeling,
// two-bone IK so the hands hold the rifle or reach the player's controllers.
import { setActive, Gfx } from './gfx.js';
import { ROLE as RAG_ROLE, HIPS as R_HIPS, CHEST as R_CHEST, HEAD as R_HEAD, UPL as R_UPL, UPR as R_UPR, THL as R_THL, THR as R_THR } from '../ragdoll.js';
import { HANDSET, DEFAULT_OPEN, DEFAULT_FIST } from '../hands.js';
import { sub, add, norm, scale, addScaled, cross, dot, qrot, qmul, qfromTo, qyaw, qaxis, qnorm, qconj as conj, ikElbow, forward, right, dist } from '../math.js';

const N = s => s.replace(/_\d+$/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const MIXAMO = { hips: 'mixamorighips', spine: 'mixamorigspine1', neck: 'mixamorigneck', head: 'mixamorighead',
  upL: 'mixamorigleftarm', foreL: 'mixamorigleftforearm', handL: 'mixamoriglefthand', upR: 'mixamorigrightarm', foreR: 'mixamorigrightforearm', handR: 'mixamorigrighthand',
  thighL: 'mixamorigleftupleg', shinL: 'mixamorigleftleg', footL: 'mixamorigleftfoot', thighR: 'mixamorigrightupleg', shinR: 'mixamorigrightleg', footR: 'mixamorigrightfoot' };
// k: scale to metres (measured from each model's rest height)
export const RIGS = {
  hero: { file: 'assets/models/hero.glb', k: 1.0, roles: MIXAMO },
  boss: { file: 'assets/models/boss.glb', k: 1.78 / 1.6365, roles: MIXAMO },
  hostage: { file: 'assets/models/hostage.glb', k: 1.098, roles: MIXAMO },   // "Praying Soldier" (Next Stop Willoughby, CC BY 4.0), tools/hero_pack.py
  neo: { file: 'assets/models/neo.glb', k: 1.0, roles: MIXAMO },
  // You Can't Hide's civilians and police (Michael Constantine, CC BY 4.0): the city's hostages, rigged by tools/auto_rig.py (1.80 m; k sets
  // their height)
  civ_m1: { file: 'assets/models/civ_m1.glb', k: 0.98, roles: MIXAMO, female: false }, civ_m2: { file: 'assets/models/civ_m2.glb', k: 1.0, roles: MIXAMO, female: false },
  civ_m3: { file: 'assets/models/civ_m3.glb', k: 0.97, roles: MIXAMO, female: false }, civ_f1: { file: 'assets/models/civ_f1.glb', k: 0.93, roles: MIXAMO, female: true },
  civ_f2: { file: 'assets/models/civ_f2.glb', k: 0.92, roles: MIXAMO, female: true }, cop_m: { file: 'assets/models/cop_m.glb', k: 1.0, roles: MIXAMO, female: false },
  cop_f: { file: 'assets/models/cop_f.glb', k: 0.94, roles: MIXAMO, female: true },
  hero_jcdam: { file: 'assets/models/hero_jcdam.glb', k: 1.0, roles: MIXAMO },   // "Summer Beach Style Muscular Man" (Aayush.Bhattarai), hair + headband added, rigged by Mixamo (four fingers)
  hero_rambo: { file: 'assets/models/hero_rambo.glb', k: 1.0, roles: MIXAMO },
  hero_mcclane: { file: 'assets/models/hero_mcclane.glb', k: 1.0, roles: MIXAMO },
  hero_policebot: { file: 'assets/models/hero_policebot.glb', k: 1.0, roles: MIXAMO, gloss: [0.55, 26] },   // not released yet (heroes.js hidden). gloss: how strong and tight his steel's highlight is
  hero_raptor: { file: 'assets/models/hero_raptor.glb', k: 1, raptor: true, roles: {} },   // The Rapture: his own body (raptor.js). Not released yet
  hero_t800: { file: 'assets/models/hero_t800.glb', k: 1.0, roles: MIXAMO },
  hero_noir: { file: 'assets/models/hero_noir.glb', k: 1.0, roles: MIXAMO },
  hero_cruise: { file: 'assets/models/hero_cruise.glb', k: 1.0, roles: MIXAMO },
  hero_blade: { file: 'assets/models/hero_blade.glb', k: 1.0, roles: MIXAMO },
  hero_predator: { file: 'assets/models/hero_predator.glb', k: 1.0, roles: MIXAMO },
  hero_thug: { file: 'assets/models/hero_thug.glb', k: 1.0, roles: MIXAMO },     // the terrorists rigged as heroes (tools/auto_rig.py thug / gunman,
  hero_gunman: { file: 'assets/models/hero_gunman.glb', k: 1.0, roles: MIXAMO }, // hero_pack 512 px): Ethan Prey in disguise, with hands   // Neo Pintura (Nerorule, CC BY 4.0), rigged by tools/neo_rig.py
  thug: { file: 'assets/models/thug.glb', k: 1.8 / 185.155, roles: { hips: 'hip', spine: 'chest', neck: 'neck', head: 'head', upL: 'larm', foreL: 'lelbow', handL: 'lwrist', upR: 'rarm', foreR: 'relbow', handR: 'rwrist', thighL: 'lleg', shinL: 'lknee', footL: 'lankle', thighR: 'rleg', shinR: 'rknee', footR: 'rankle' } },
  gunman: { file: 'assets/models/gunman.glb', k: 1.78 / 0.019466, roles: { hips: 'roothips', spine: 'spineupper1', neck: 'headnecklower', head: 'headneckupper', upL: 'armleftshoulder2', foreL: 'armleftelbow', handL: 'armleftwrist', upR: 'armrightshoulder2', foreR: 'armrightelbow', handR: 'armrightwrist', thighL: 'legleftthigh', shinL: 'legleftknee', footL: 'legleftankle', thighR: 'legrightthigh', shinR: 'legrightknee', footR: 'legrightankle' } },
};
// the prison's armed prisoners (Mission 04): the terrorists in orange jumpsuits (tools/prisoner_make.py), loaded with that map only
// (the prison's boss was a rogue general until 17 Dec: Castor Trays took his place, levels/prison.js)
RIGS.pris_thug = Object.assign({}, RIGS.thug, { file: 'assets/models/pris_thug.glb' });
RIGS.pris_gunman = Object.assign({}, RIGS.gunman, { file: 'assets/models/pris_gunman.glb' });
RIGS.hero_pris_thug = Object.assign({}, RIGS.hero_thug, { file: 'assets/models/hero_pris_thug.glb' });
RIGS.hero_pris_gunman = Object.assign({}, RIGS.hero_gunman, { file: 'assets/models/hero_pris_gunman.glb' });
// Future City's crew (17 Dec): the same men in white, graphite and cyan (tools/prisoner_make.py)
RIGS.fut_thug = Object.assign({}, RIGS.thug, { file: 'assets/models/fut_thug.glb' });
RIGS.fut_gunman = Object.assign({}, RIGS.gunman, { file: 'assets/models/fut_gunman.glb' });
RIGS.hero_fut_thug = Object.assign({}, RIGS.hero_thug, { file: 'assets/models/hero_fut_thug.glb' });
RIGS.hero_fut_gunman = Object.assign({}, RIGS.hero_gunman, { file: 'assets/models/hero_fut_gunman.glb' });
// the rifle model ("Assault rifle M4A1" by bobeer): centimetres, muzzle along +Z. Our gun frame: origin at the pistol grip, barrel along -Z.
// Gun frames as in You Can't Hide: muzzle toward -Z, +Y up through the sights, origin at the top of the pistol grip (where the web
// of the hand sits). The rifle is You Can't Hide's own M4 file in its own frame (gun = (-x, y, -z) * 0.01 + (0, 0, -0.143)) with the
// points You Can't Hide uses for the full model (actors.js): muzzle, light, well (magazine goes in), rack (charging handle), fore
// (support grip), win (the red dot's sight window: centre height y, half sizes hx hy, at depth z; measured on this model).
// The pistol is You Can't Hide's "Pistol 9mm Custom" (tools/pistol9.py), baked into the gun frame at its sidearm layout (m4.js SIDE):
// 16.6 cm from the magazine foot to the top of the sight, the bore 4 cm over the hand, the middle of the grip 2.2 cm behind the origin
// (the size the earlier pistol had). Points printed by the tool.
// Rambo's machine gun: the Terminator model's Lewis-style diesel gun (tools/mg_extract.py), baked into the gun frame with the grip
// (the stock's wrist) at the origin; no holographic sight (no win: iron sights, no red dot). Points printed by the tool.
// MG: the support hand takes the wooden carrying handle on top (fore; two-handed, the gun aims from the gun hand at a point
// supportDrop under the support controller, so the bore stays level with the handle above it); the charging handle at the back
export const MG = { file: 'assets/models/mg.glb', k: 1, offset: [0, 0, 0], muzzle: [0, 0.0917, -0.9245], light: [0, 0.0586, -0.7995], well: [-0.0333, 0.2021, -0.2861], rack: [0, 0.075, 0.13], fore: [-0.016, 0.166, -0.483], supportDrop: 0.186, sight: [0, 0.1496, -0.012] };
// GP-T800's shotgun (tools/shotgun_import.py): grip (the wrist behind the trigger guard) at the origin; fore: the pump, where the
// support hand cups it; pump: the same point, which slides back PUMP_TRAVEL along the barrel to reload
export const SHOTGUN = { file: 'assets/models/shotgun.glb', k: 1, offset: [0, 0, 0], muzzle: [0, 0.0651, -0.685], fore: [0, 0.012, -0.445], supportDrop: 0.045, sight: [0, 0.075, -0.1], pump: true };
export const RIFLE = { file: 'assets/models/rifle.glb', k: 0.01, offset: [0, 0, -0.143], muzzle: [0, 0.064, -0.665], light: [0.036, 0.064, -0.54], well: [0, -0.02, -0.14], rack: [0, 0.09, 0.03], fore: [0, -0.03, -0.31], win: { y: 0.153, hx: 0.02, hy: 0.014, z: -0.043 }, sight: [0, 0.151, 0.045] };
// Rambo's knife (tools/knife_extract.py): grip at the origin, blade along -Z in the file, held blade up out of the fist (tilt); tip: the point
export const KNIFE = { file: 'assets/models/knife.glb', k: 1, offset: [0, 0, 0], tip: [0, 0, -0.44], mid: [0, 0, -0.24], muzzle: [0, 0, -0.44], sight: [0, 0.02, 0], tilt: 1.13, roll: -0.28, hold: [-0.012, -0.018, 0.012], fist: { i: 0.95, g: 0.95, t: 0.85, thumb: [[-0.75, -0.1, -0.65], [-0.45, -0.3, -0.85], [0.1, -0.45, -0.9]] }, knife: true };
// (23 Dec, measured from Jordan's headset photo: his fingers and blade give the controller's tilt, the dojo's pillars the vertical) in a natural
// fist, straight up is 16 degrees to the outside of the controller and 26 degrees toward where it points, about the line of the knuckles:
// roll and tilt put the blade there. (18 Dec had turned it 29 degrees the other way.) hold: the handle's middle, from the controller (right
// hand, the left mirrored); fist: every finger and the thumb closed round the handle (the others hold like a pistol: index out)
// West Pipes' sword (tools/prop_import.py, "Blade's Daywalker Sword" by Vxcl, CC BY 4.0): 1 m, the hand 5 cm behind the guard at the
// origin, blade along -Z in the file; held at right angles to the controller's pointing line (up out of the fist). base/tip: the
// ends of the cutting edge, sampled along between them for slashes and for blocking bullets.
export const SWORD = { file: 'assets/models/sword.glb', k: 1, offset: [0, 0, 0], tip: [0, 0, -0.86], base: [0, 0, -0.07], muzzle: [0, 0, -0.86], sight: [0, 0.02, 0], tilt: Math.PI / 2 - 15 * Math.PI / 180, knife: true, sword: true };   // tilt: the blade up out of the fist, leaning 15 degrees forward (away from you) from straight up
// West Pipes' SMG (tools/prop_import.py, "Sub Machine Gun" by Liam kendall, CC BY 4.0): on the hip like the pistol, the hand 2.2 cm in
// front of the middle of the pistol grip and 4 cm under the bore; 50-round magazine
export const SMG = { file: 'assets/models/smg.glb', k: 1, offset: [0, 0, 0], muzzle: [0, 0.04, -0.384], well: [0, -0.09, -0.168], rack: [0, 0.07, 0.08], sight: [0, 0.092, 0], tilt: -0.3 };
// Castor's gold Desert Eagle (tools/deagle_import.py): baked into the gun frame like the pistol; iron sights, no light, no red dot
export const DEAGLE = { file: 'assets/models/deagle.glb', k: 1, offset: [0, 0, 0], muzzle: [0, 0.04, -0.1885], sight: [0, 0.058, 0], tilt: -0.3 };
// John Mcellans' pair: the same Desert Eagle, its texture turned brushed steel (silver, like the pistols on his model)
export const SILVER = Object.assign({}, DEAGLE, { file: 'assets/models/deagle_silver.glb' });
// Ethan Prey's: the same pistol with You Can't Hide's suppressor on (tools/pistol9.py ... supp: pistol_supp.glb, fitted in the same
// frame); the shot leaves its tip, and only terrorists who can see him notice it (silent)
export const SUPP_FILE = 'assets/models/pistol_supp.glb';
export const PISTOL = { file: 'assets/models/pistol.glb', k: 1, offset: [0, 0, 0], muzzle: [0, 0.04, -0.1216], light: [0, -0.0084, -0.1498], well: [0, -0.0761, 0.022], rack: [0, 0.04, 0.0577], win: { y: 0.0725, hx: 0.0142, hy: 0.0139, z: -0.038 }, sight: [0, 0.0725, 0], tilt: -0.3 };
// Ethan's silenced pistol: the same pistol a quarter bigger (scaled about the grip, so it stays in the hand), suppressor on
const SUPP_K = 1.25, sk = v => v.map(x => Math.round(x * SUPP_K * 1e4) / 1e4);
export const SPISTOL = { ...PISTOL, k: SUPP_K, muzzle: sk([0, 0.04, -0.3147]), light: sk(PISTOL.light), well: sk(PISTOL.well), rack: sk(PISTOL.rack), sight: sk(PISTOL.sight),
  win: Object.fromEntries(Object.entries(PISTOL.win).map(([k, v]) => [k, Math.round(v * SUPP_K * 1e4) / 1e4])), silent: true };
// GRIP_AT (You Can't Hide): where the controller origin would be for a proper grip, in the gun's frame. The hand is drawn as if
// holding a controller there, so it sits on the gun whatever the real controller is doing.
export const GRIP_AT = { rifle: [0, -0.035, 0.02], pistol: [0, -0.03, 0.012], fore: [0, -0.035, 0] };
// Finger poses (You Can't Hide): i index, g the other three, t thumb; 0 open, 1 fully curled
export const POSE = { gun: { i: 0.3, g: 0.95, t: 0.85, grip: true }, fore: { i: 0.75, g: 0.85, t: 0.5, grip: true }, mag: { i: 0.8, g: 0.88, t: 0.7 }, pinch: { i: 0.9, g: 0.9, t: 0.8 } };
const qmulN = (a, b) => qnorm(qmul(a, b));   // composed every frame: keep rotations unit length
const CURL = [[1.1, 1.3, 0.8], [1.2, 1.4, 0.85]];   // radians per joint at full curl: index, other fingers
export const KICK_T = 0.55;   // a karate kick's length in seconds (Character.walk)
const RELAX = [[0.18, 0.3, 0.15], [0.26, 0.38, 0.2], [0.34, 0.45, 0.24], [0.42, 0.52, 0.28]];   // a relaxed open hand: index to pinky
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
function slerpQ(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d *= s; if (d > 0.9995) return qnorm(a.map((v, i) => v + (b[i] * s - v) * t)); const th = Math.acos(d), w0 = Math.sin((1 - t) * th) / Math.sin(th), w1 = Math.sin(t * th) / Math.sin(th) * s; return a.map((v, i) => v * w0 + b[i] * w1); }
function alignFrame(a0, b0, a1, b1) {
  a0 = norm(a0); a1 = norm(a1);
  const q1 = qfromTo(a0, a1), p = qrot(q1, b0);
  const x = norm(sub(p, scale(a1, dot(p, a1)))), y = norm(sub(b1, scale(a1, dot(b1, a1))));
  return qmul(qaxis(a1, Math.atan2(dot(cross(x, y), a1), dot(x, y))), q1);
}

const DOWN_FALL = 'death from back headshot';   // the fall into the crawl: it ends face-down, as the crawl starts

export class Character {
  // prefab: loaded glTF (engine.loadGLTF); kind: key of RIGS
  constructor(gfx, prefab, kind, parent = null) {
    this.kind = kind; this.rig = RIGS[kind]; this.gfx = gfx;
    this.root = gfx.node(parent, kind); this.holder = gfx.node(this.root, kind + '-model');
    const k = this.rig.k; this.holder.setScalingLocal([k, k, k]); this.holder.setRotationLocal(qyaw(Math.PI));   // models face +Z; ours face -Z
    const inst = gfx.fresh(gfx.engine.scene.instantiate(prefab).root), t = inst.getTransformLocal(new Float32Array(8));
    inst.parent = this.holder; inst.setTransformLocal(t); this.inst = inst;
    if (this.rig.gloss) { const sh = o => { for (const m of o.getComponents('mesh')) if (m.material) Gfx.gloss(m.material, ...this.rig.gloss); for (const c of o.children) sh(c); }; sh(inst); }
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
    // Mixamo rigs some models with four fingers (no pinky): the ring finger is then the hand's outer edge
    this.hasFingers = ['L', 'R'].every(s2 => this.fingers[s2].index && this.fingers[s2].middle && (this.fingers[s2].pinky || this.fingers[s2].ring));
    if (this.ok && this.hasFingers && this.fingers.L.thumb && this.fingers.R.thumb) this.captureYCH();
    if (this.ok) this.captureLegs();
    if (this.ok) this.captureAnim();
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
        // the knuckle (n 0) bends about the hand's side axis, measured flat so the finger keeps its splay; the middle and tip joints
        // bend in the finger's own plane (a shared axis swung splayed fingers sideways into each other)
        let ax = curl, a = flat(par), c = flat(seg);
        if (n > 0) { const cr = cross(norm(par), norm(seg)), l = Math.hypot(cr[0], cr[1], cr[2]); if (l > 0.05) { ax = scale(cr, (dot(cr, curl) < 0 ? -1 : 1) / l); a = norm(par); c = norm(seg); } }
        const bend = Math.atan2(dot(cross(a, c), ax), dot(a, c));
        // for the hand editor: the bone's own direction (twist turns the bend axis about it), its rest position, and the hand's
        // frame (along, back, across) in its parent's space with the parent's units per metre (moving the joint's pivot)
        const pq = conj((n === 0 ? hand : ch[n - 1]).getRotationWorld([0, 0, 0, 1])), cl = Array.from(ch[n + 1].getPositionLocal([0, 0, 0])), cll = Math.hypot(cl[0], cl[1], cl[2]) || 1;
        const ul = cll / Math.max(1e-6, dist(P(ch[n + 1]), P(j))), pl = Array.from(j.getPositionLocal([0, 0, 0])), plw = dist(P(j), P(n === 0 ? hand : ch[n - 1])), pll = Math.hypot(pl[0], pl[1], pl[2]);
        return { j, par: n === 0 ? hand : ch[n - 1], rl: Array.from(j.getRotationLocal([0, 0, 0, 1])), ax: norm(qrot(conj(j.getRotationWorld([0, 0, 0, 1])), ax)), bend, dir: scale(cl, 1 / cll), t0: pl,
          pul: pll > 1e-6 && plw > 1e-6 ? pll / plw : ul, bf: qrot(pq, fn), bb: qrot(pq, b), bc: qrot(pq, curl) };
      });
      // the same frame as hand tracking reads yours (input.js readHand): toward the middle knuckle, out of the back of the hand from
      // the knuckle line (index to little finger). The thumb-based frame above sits ~45 degrees rolled from it.
      const out = F.pinky || F.ring, kb = F.index && out ? norm(scale(cross(fn, sub(P(F.index[0]), P(out[0]))), s === 'L' ? -1 : 1)) : b;
      this.Y[s] = { f0: toM(fn), b0: toM(b), b0k: toM(kb), up0: toM(norm(sub(P(fore), P(up)))), fo0: toM(norm(sub(h, P(fore)))), rq: [Qm(up), Qm(fore), Qm(hand)],
        rl: [up, fore, hand].map(o => Array.from(o.getRotationLocal([0, 0, 0, 1]))), rs: [up, hand].map(o => Array.from(o.getScalingLocal([1, 1, 1]))),
        fingers: ['index', 'middle', 'ring', 'pinky'].filter(k => F[k]).map(k => chain(F[k])), thumb: chain(F.thumb), cur: { i: 0.6, g: 0.7, t: 0.5 } };
    }
  }
  armYCH(s, pos, quat, want, dt = 1 / 72, maxStretch = 1.3) {
    const Y = this.Y && this.Y[s]; if (!Y) return;
    const up = this.b['up' + s], fore = this.b['fore' + s], hand = this.b['hand' + s], R = this.holder.getRotationWorld([0, 0, 0, 1]), M = v => qrot(R, v), P = o => o.getPositionWorld([0, 0, 0]);
    up.setRotationLocal(Y.rl[0]); fore.setRotationLocal(Y.rl[1]); hand.setRotationLocal(Y.rl[2]);   // lengths and positions from the rest chain
    up.setScalingLocal(Y.rs[0]); hand.setScalingLocal(Y.rs[1]);
    const H = HANDSET[this.kind], PL = H && H.place, sx = s === 'R' ? 1 : -1;
    if (PL && PL.rot) quat = qmul(quat, qmul(qaxis([0, 1, 0], sx * PL.rot[1]), qmul(qaxis([1, 0, 0], PL.rot[0]), qaxis([0, 0, 1], sx * PL.rot[2]))));   // the hand editor's placement (left mirrored)
    const kn = PL && PL.kn ? [sx * (HAND_KN[0] + PL.kn[0]), HAND_KN[1] + PL.kn[1], HAND_KN[2] + PL.kn[2]] : [sx * HAND_KN[0], HAND_KN[1], HAND_KN[2]];
    let f1 = qrot(quat, norm([0, -0.25, -1])), b1 = qrot(quat, norm([sx * HAND_BACK[0], HAND_BACK[1], HAND_BACK[2]]));
    const knuckle = add(pos, qrot(quat, kn)), palm = dist(P(hand), P(this.fingers[s].middle[0]));
    let wp = addScaled(knuckle, f1, -palm);
    if (want.wrist) {   // hand tracking: the tracked wrist itself, then the hero's own offset from it (hands.js track; MATCH MY HAND)
      f1 = norm(want.wrist.f); b1 = norm(sub(want.wrist.b, scale(f1, dot(want.wrist.b, f1)))); wp = want.wrist.pos;
      const c1 = scale(norm(cross(f1, b1)), sx), loc = v => add(add(scale(f1, v[0]), scale(b1, v[1])), scale(c1, v[2]));   // c1 mirrored for the left hand
      (this.wrist0 || (this.wrist0 = {}))[s] = { f: f1, b: b1, c: c1, p: wp };
      const TR = H && H.track; if (TR) { wp = add(wp, loc(TR.pos)); const q = TR.rot || [0, 0, 0, 1]; [f1, b1] = [loc(qrot(q, [1, 0, 0])), loc(qrot(q, [0, 1, 0]))]; }
      this.wrist0[s].f1 = f1; this.wrist0[s].b1 = b1;
    }
    const S0 = P(up); let L1 = dist(S0, P(fore)), L2 = dist(P(fore), P(hand));
    // The hero's arms are short for a real person (0.45 m shoulder to wrist; people are 0.55-0.6): when you reach further, the arm
    // stretches so the hand stays on the controller (worked out fresh each frame, so nothing carries over). The hand keeps its size.
    // An empty hand stretches up to 30%; a hand holding the gun up to `maxStretch`, so it never lets go of the grip (You Can't Hide).
    // Hand tracking (the hand editor): the arm stretches as far as it takes to put his wrist on yours, and his hand is sized to
    // yours (your palm length over his), so his fingers lie over your tracked ones.
    if (want.wrist) maxStretch = 3;
    let hs = 1;   // your hand's length (wrist to middle fingertip) over his (sized whole: palm and fingers together)
    if (want.wrist && want.wrist.length > 0.08) { const m = this.fingers[s].middle, his = m ? palm + dist(P(m[0]), P(m[1])) + dist(P(m[1]), P(m[2])) + dist(P(m[2]), P(m[3])) : 0; if (his > 1e-3) hs = Math.min(3, Math.max(0.4, want.wrist.length / his)); }
    this.handScale = hs;
    const st = this.stretchArms === false && !want.wrist ? 1 : Math.min(maxStretch, Math.max(1, dist(S0, wp) / (L1 + L2 - 0.002)));
    if (st > 1) { up.setScalingLocal(scale(Y.rs[0], st)); L1 *= st; L2 *= st; }
    if (st > 1 || hs !== 1) hand.setScalingLocal(scale(Y.rs[1], hs / st));
    const out = s === 'R' ? -1 : 1, pole = M([out * 0.5, -0.75, -0.45]), pole0 = M([0, 0, -1]);
    // elbowAt (actors.js): along the shoulder-wrist line, then out toward the pole
    const d0 = sub(wp, S0), ln = Math.max(0.02, Math.hypot(d0[0], d0[1], d0[2])), d = scale(d0, 1 / ln), dd = Math.min(ln, L1 + L2 - 0.002);
    const along = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, L1 * L1 - along * along)), tb = norm(sub(pole, scale(d, dot(pole, d))));
    const el = add(addScaled(S0, d, along), scale(tb, hh));
    up.setRotationWorld(qnorm(qmul(alignFrame(M(Y.up0), pole0, sub(el, S0), pole), qmul(R, Y.rq[0]))));
    fore.setRotationWorld(qnorm(qmul(alignFrame(M(Y.fo0), pole0, sub(wp, P(fore)), pole), qmul(R, Y.rq[1]))));
    if (want.wrist && want.wrist.roll) b1 = qrot(qaxis(f1, want.wrist.roll * (s === 'L' ? -1 : 1)), b1);   // the hand editor's WRIST TWIST
    const hq = qnorm(qmul(alignFrame(M(Y.f0), M(want.wrist ? Y.b0k : Y.b0), f1, b1), qmul(R, Y.rq[2]))); hand.setRotationWorld(hq);
    // the forearm turns with the wrist (radius over ulna): it takes 60% of the hand's twist about the forearm, so the skin just past
    // the wrist doesn't wring like a sweet wrapper (worst with the arm stretched out straight, where the elbow can't take any of it)
    { const fq = fore.getRotationWorld([0, 0, 0, 1]), axW = norm(sub(P(hand), P(fore))), axL = qrot(conj(fq), axW), rel = qmul(hand.getRotationLocal([0, 0, 0, 1]), conj(Y.rl[2]));
      const tw = 2 * Math.atan2(dot([rel[0], rel[1], rel[2]], axL), rel[3]), t = Math.atan2(Math.sin(tw), Math.cos(tw)) * 0.6;
      fore.setRotationWorld(qmulN(qaxis(axW, t), fq)); hand.setRotationWorld(hq); }
    // fingers: eased toward the wanted pose, each joint its rest rotation then curled about the hand's side axis
    const c = Y.cur, k = Math.min(1, dt * 22); if (want.i !== undefined) { c.i += (want.i - c.i) * k; c.g += (want.g - c.g) * k; c.t += (want.t - c.t) * k; }
    // open = a relaxed hand (a little curl, more toward the pinky), closed = full curl; never dead straight
    // each joint: its rest rotation, then turned about the hand's side axis by the wanted bend. Per hero (hands.js, the hand
    // editor): his own open / fist / grip tables, a twist of each finger's bend axis, and where each joint bends from.
    // want.live: bends straight from your tracked fingers; want.table: show one table as it is.
    const ang = (f5, n) => {
      if (want.live) return want.live[f5][n];
      const op = (H && H.open && H.open[f5]) || DEFAULT_OPEN[f5], fs = (H && H.fist && H.fist[f5]) || DEFAULT_FIST[f5];
      if (want.table) return want.table === 'grip' ? ((H && H.grip && H.grip[f5]) || op.map((o, k) => o + 0.9 * (fs[k] - o)))[n] : (want.table === 'fist' ? fs : op)[n];
      if (want.grip && H && H.grip) return H.grip[f5][n] + (f5 === 1 ? Math.max(0, (c.i - 0.3) / 0.5) * 0.35 : 0);   // the trigger finger squeezes from the grip pose
      const v = f5 === 0 ? c.t : f5 === 1 ? c.i : c.g; return op[n] + v * (fs[n] - op[n]);
    };
    const setJ = (J, f5, n, bendOff) => {
      const tw = H && H.twist ? H.twist[f5] || 0 : 0, ax = tw ? qrot(qaxis(J.dir, tw), J.ax) : J.ax, r = qaxis(ax, ang(f5, n) - bendOff), q = qmul(J.rl, r);
      J.j.setRotationLocal(q);
      const d = H && H.pivot && H.pivot[f5] && H.pivot[f5][n];
      if (d && (d[0] || d[1] || d[2])) {   // bend about a moved pivot: rest position + d - (d turned by this joint's turn)
        const dp = scale(add(add(scale(J.bf, d[0]), scale(J.bb, d[1])), scale(J.bc, d[2])), J.pul), rd = qrot(J.rl, qrot(r, qrot(conj(J.rl), dp)));
        J.j.setPositionLocal(add(J.t0, sub(dp, rd))); J.moved = true;
      } else if (J.moved) { J.j.setPositionLocal(J.t0); J.moved = false; }
    };
    Y.fingers.forEach((ch, fi) => ch.forEach((J, n) => setJ(J, fi + 1, n, J.bend)));
    Y.thumb.forEach((J, n) => setJ(J, 0, n, 0));
    // wrapped round a handle, over the fingers: each thumb joint pointed along want.thumb (the controller's frame, right hand; the left mirrored)
    if (want.thumb) this.fingers[s].thumb.slice(0, 3).forEach((j, n) => { const v = want.thumb[n]; aim(j, this.fingers[s].thumb[n + 1], qrot(quat, [sx * v[0], v[1], v[2]])); });
  }
  // hand frame from the bones: forward = wrist to middle knuckle, palm = the side the fingers curl towards
  handFrame(s) {
    const F = this.fingers[s], h = this.b['hand' + s].getPositionWorld([0, 0, 0]);
    const fwd = norm(sub(F.middle[0].getPositionWorld([0, 0, 0]), h)), across = norm(sub(F.index[0].getPositionWorld([0, 0, 0]), (F.pinky || F.ring)[0].getPositionWorld([0, 0, 0])));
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
  // ---------- legs: You Can't Hide's gait (actors.js gaitFeet + the leg solve), ported ----------
  // Feet are placed each frame from how fast and which way the body is really moving over the ground (so forward, back and sideways
  // all step the right way, stride matching speed), they step round to catch up when you turn on the spot, shift weight when you
  // stand, and stand on the ground even when the hips are lower (crouching). Each leg is a two-bone solve, knee toward the front,
  // bones turned from their rest rotations every frame (nothing carried over, so no drift).
  captureLegs() {
    const H = this.holder, iR = conj(H.getRotationWorld([0, 0, 0, 1])), hp = H.getPositionWorld([0, 0, 0]), P = o => o.getPositionWorld([0, 0, 0]), toM = v => qrot(iR, v);
    this.L2 = {};
    for (const s of ['L', 'R']) {
      const th = this.b['thigh' + s], sh = this.b['shin' + s], ft = this.b['foot' + s]; if (!th || !sh || !ft) return;
      this.L2[s] = { foot0: toM(sub(P(ft), hp)), d0: toM(norm(sub(P(sh), P(th)))), s0: toM(norm(sub(P(ft), P(sh)))), rq: [th, sh].map(o => qmul(iR, o.getRotationWorld([0, 0, 0, 1]))),
        rl: [th, sh, ft].map(o => Array.from(o.getRotationLocal([0, 0, 0, 1]))), len: [dist(P(th), P(sh)), dist(P(sh), P(ft))] };
    }
    this.gait = { vx: 0, vz: 0, ph: 0, lag: 0, step: 0, idle: 0, kick: 0, last: null, lastYaw: null };
  }
  // dt: frame time; groundY: the floor under the character; o: { stride (1 = full, your own legs 0.5), still (dead / down) }
  walk(dt, groundY, o = {}) {
    if (!this.L2 || !this.L2.L || !this.L2.R) return;
    const Gt = this.gait, H = this.holder, R = H.getRotationWorld([0, 0, 0, 1]), iR = conj(R), hp = H.getPositionWorld([0, 0, 0]), yaw = this.yaw ?? 0;
    for (const s of ['L', 'R']) { const L = this.L2[s]; this.b['thigh' + s].setRotationLocal(L.rl[0]); this.b['shin' + s].setRotationLocal(L.rl[1]); this.b['foot' + s].setRotationLocal(L.rl[2]); }
    // velocity over the ground (smoothed), turning since last frame
    if (Gt.last && dt > 0) { const vx = (hp[0] - Gt.last[0]) / Math.max(dt, 1e-3), vz = (hp[2] - Gt.last[2]) / Math.max(dt, 1e-3), k = Math.min(1, dt * 10); if (Math.hypot(vx, vz) < 12) { Gt.vx += (vx - Gt.vx) * k; Gt.vz += (vz - Gt.vz) * k; } }
    Gt.last = hp.slice(); const spd = Math.hypot(Gt.vx, Gt.vz); Gt.idle += dt;
    if (Gt.lastYaw !== null) { let dy = yaw - Gt.lastYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; Gt.lag = Math.max(-1.2, Math.min(1.2, Gt.lag - dy)); }
    Gt.lastYaw = yaw;
    const still = !!o.still, scaleS = o.stride ?? 1, w = still ? 0 : Math.min(1, spd / 0.9), run = Math.max(0, Math.min(1, (spd - 2.2) / 1.6));
    const lv = qrot(iR, [Gt.vx, 0, Gt.vz]); let A = still || spd < 0.15 ? 0 : Math.min(0.4, 0.1 + spd * 0.15) * scaleS, dx = 0, dz = 1;
    if (spd > 0.01) { dx = lv[0] / spd; dz = lv[2] / spd; }
    if (A > 0) Gt.ph += (spd * dt) / (4 * Math.max(0.08, A / scaleS)) * 2 * Math.PI;
    if (A > 0 || still) Gt.lag *= Math.exp(-dt * 8); else if (Math.abs(Gt.lag) > 0.45 && Gt.step <= 0) Gt.step = 0.42;   // turning on the spot: step round
    if (Gt.step > 0) { Gt.step -= dt; Gt.lag *= Math.exp(-dt * 9); }
    const lift = (0.07 + 0.09 * run) * w * scaleS, sh = Gt.step > 0 ? Math.sin(Math.PI * (1 - Gt.step / 0.42) * 2) : 0, shift = A > 0 || still ? 0 : Math.sin(Gt.idle * 0.33);
    // karate front kick (right boot), KICK_T s: knee chambers up, the foot snaps out to chest height, then comes back
    let kUp = 0, kFw = 0;
    if (Gt.kick > 0) {
      const u = 1 - Gt.kick / KICK_T, e = x => x * x * (3 - 2 * x);
      if (u < 0.3) { const k = e(u / 0.3); kUp = 0.65 * k; kFw = 0.2 * k; }                        // chamber: knee up
      else if (u < 0.6) { const k = e((u - 0.3) / 0.3); kUp = 0.65 + 0.4 * k; kFw = 0.2 + 0.85 * k; }   // snap out: leg straight
      else { const k = e(Math.min(1, (u - 0.6) / 0.4)); kUp = 1.05 * (1 - k); kFw = 1.05 * (1 - k); }   // back down
      Gt.kick -= dt;
    }
    const kick = kUp > 0 || kFw > 0;
    const cl = Math.cos(Gt.lag), sl = Math.sin(Gt.lag), knee = qrot(R, [0, 0, 1]);
    for (const [k, s] of [[0, 'L'], [1, 'R']]) {
      const L = this.L2[s], ph = Gt.ph + (k ? Math.PI : 0), f0 = L.foot0, f = [f0[0] * cl - f0[2] * sl, f0[1], f0[0] * sl + f0[2] * cl];
      f[0] += dx * A * Math.sin(ph); f[2] += dz * A * Math.sin(ph); f[1] += lift * Math.max(0, Math.cos(ph)) + (Gt.step > 0 ? Math.max(0, k ? -sh : sh) * 0.08 : 0);
      if (shift) { const relax = Math.max(0, k ? -shift : shift); f[1] += 0.035 * relax; f[2] += 0.05 * relax; }
      if (k === 1 && kick) { f[2] += kFw; f[1] += kUp; }   // the kicking boot
      const fw = add(hp, qrot(R, f)); fw[1] = groundY + f0[1] + (f[1] - f0[1]);   // on the floor, wherever the hips are
      const th = this.b['thigh' + s], shn = this.b['shin' + s], hip = th.getPositionWorld([0, 0, 0]), [L1, L2] = L.len;
      const d0 = sub(fw, hip), ln = Math.max(0.02, Math.hypot(d0[0], d0[1], d0[2])), d = scale(d0, 1 / ln), dd = Math.min(ln, L1 + L2 - 0.002);
      const along = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, L1 * L1 - along * along)), tb = norm(sub(knee, scale(d, dot(knee, d))));
      const kp = add(addScaled(hip, d, along), scale(tb, hh));
      th.setRotationWorld(qnorm(qmul(alignFrame(qrot(R, L.d0), knee, sub(kp, hip), knee), qmul(R, L.rq[0]))));
      shn.setRotationWorld(qnorm(qmul(alignFrame(qrot(R, L.s0), knee, sub(fw, shn.getPositionWorld([0, 0, 0])), knee), qmul(R, L.rq[1]))));
    }
  }
  kickLeg() { if (this.gait) this.gait.kick = KICK_T; }
  // ---------- clips (js/game/anim.js, the Mixamo Pro Rifle Pack): by role, so every rig takes them ----------
  // In the rest pose, in the model frame: each AIM role's direction to its next role bone and its pole (the model's forward, square
  // to that direction: the same rule the baker used), every role's rest rotation, the hips' rest position and height.
  captureAnim() {
    const H = this.holder, iR = conj(H.getRotationWorld([0, 0, 0, 1])), hp = H.getPositionWorld([0, 0, 0]), P = o => o.getPositionWorld([0, 0, 0]), toM = v => qrot(iR, v), b = this.b;
    const next = { hips: 'spine', spine: 'neck', neck: 'head', upL: 'foreL', foreL: 'handL', upR: 'foreR', foreR: 'handR', thighL: 'shinL', shinL: 'footL', thighR: 'shinR', shinR: 'footR' };
    const A = this.A = { d0: {}, p0: {}, q0: {}, hips0: toM(sub(P(b.hips), hp)) };
    A.hipH = Math.max(0.3, A.hips0[1]);
    for (const [role, o] of Object.entries(b)) if (o) A.q0[role] = qmul(iR, o.getRotationWorld([0, 0, 0, 1]));
    for (const [role, n] of Object.entries(next)) {
      if (!b[role] || !b[n]) continue;
      const d = norm(toM(sub(P(b[n]), P(b[role])))), F = [0, 0, 1], dz = dot(F, d);
      A.d0[role] = d; A.p0[role] = Math.abs(dz) < 0.95 ? norm(sub(F, scale(d, dz))) : norm(sub([0, 1, 0], scale(d, d[1])));
    }
    this.animSt = { u: 0, idle: Math.random() * 2, cw: 0 };
    // the ragdoll's 15 points at rest, in the model frame (ragdoll.js), and which way the knees bend
    A.rp = RAG_ROLE.map(r => b[r] ? toM(sub(P(b[r]), hp)) : null);
    if (A.rp.every(Boolean)) { const a = sub(A.rp[R_THL], A.rp[R_THR]), u = sub(A.rp[R_CHEST], A.rp[R_HIPS]); A.ragFs = cross(a, u)[2] >= 0 ? 1 : -1; }
  }
  // ---------- ragdolls (js/game/ragdoll.js, after You Can't Hide's q219) ----------
  ragOk() { return !!(this.A && this.A.rp && this.A.rp.every(Boolean)); }
  ragFs() { return this.A && this.A.ragFs || 1; }
  ragPoints() { return RAG_ROLE.map(r => this.b[r].getPositionWorld([0, 0, 0])); }
  // pose the rig from the ragdoll's points (get(i) -> world [x,y,z]): hips and chest turned to the body's up and across, the neck,
  // arms and legs swung onto their points keeping their parent's twist, hands, head and feet with their parent bone
  applyRag(get) {
    const A = this.A, b = this.b; if (!this.ragOk()) return false;
    const H = this.holder, R = H.getRotationWorld([0, 0, 0, 1]), Rv = v => qrot(R, v), rp = A.rp, L = i => get(i);
    const rest = (i, j) => Rv(sub(rp[j], rp[i])), cur = (i, j) => sub(L(j), L(i));
    const Dh = alignFrame(rest(R_HIPS, R_CHEST), rest(R_THR, R_THL), cur(R_HIPS, R_CHEST), cur(R_THR, R_THL));
    const hpR = rp[R_HIPS];
    const Dc = alignFrame(Rv(sub(scale(add(rp[R_UPL], rp[R_UPR]), 0.5), hpR)), rest(R_UPR, R_UPL), sub(scale(add(L(R_UPL), L(R_UPR)), 0.5), L(R_HIPS)), cur(R_UPR, R_UPL));
    const put = (role, D) => { const o = b[role]; if (o && A.q0[role]) o.setRotationWorld(qnorm(qmul(D, qmul(R, A.q0[role])))); };
    const swing = (D, i, j) => { const a = norm(qrot(D, rest(i, j))), c = norm(cur(i, j)); return qnorm(qmul(qfromTo(a, c), D)); };
    b.hips.setPositionWorld(L(R_HIPS)); put('hips', Dh); put('spine', qnorm(slerpQ(Dh, Dc, 0.6)));
    const Dn = swing(Dc, R_CHEST, R_HEAD); put('neck', Dn); put('head', Dn);
    for (const [u, f, h] of [[3, 4, 5], [6, 7, 8]]) { const Du = swing(Dc, u, f); put(RAG_ROLE[u], Du); const Df = swing(Du, f, h); put(RAG_ROLE[f], Df); put(RAG_ROLE[h], Df); }
    for (const [t, s2, f] of [[9, 10, 11], [12, 13, 14]]) { const Dt = swing(Dh, t, s2); put(RAG_ROLE[t], Dt); const Ds = swing(Dt, s2, f); put(RAG_ROLE[s2], Ds); put(RAG_ROLE[f], Ds); }
    return true;
  }
  // put pose F (anim.js frame, model frame) on the rig. o.parts: 'all' | 'body' (not the arms: the hands are placed after) |
  // 'legs' (your own body: only thighs, shins, feet); o.hipY: false keeps the hips at their rest height (when the game already
  // lowers the body for a crouch); o.hipXZ: the hips' sideways drift (deaths)
  // every bone back to its rest pose (parents first), hips back over the feet: after a ragdoll or a death pose (a revived teammate:
  // the leg animation doesn't touch the spine, neck and head, so they stayed folded on the ground)
  resetPose() {
    const A = this.A, b = this.b; if (!A) return;
    const H = this.holder, R = H.getRotationWorld([0, 0, 0, 1]), hp = H.getPositionWorld([0, 0, 0]);
    if (b.hips) b.hips.setPositionWorld(add(hp, qrot(R, A.hips0)));
    const order = ['hips', 'spine', 'neck', 'head', 'upL', 'foreL', 'handL', 'upR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
    for (const role of [...order, ...Object.keys(b).filter(r => !order.includes(r))]) if (b[role] && A.q0[role]) b[role].setRotationWorld(qmul(R, A.q0[role]));
  }
  applyAnim(F, o = {}) {
    const S = Character.ANIM, A = this.A; if (!S || !A || !F) return false;
    const H = this.holder, R = H.getRotationWorld([0, 0, 0, 1]), hp = H.getPositionWorld([0, 0, 0]), parts = o.parts || 'all', b = this.b;
    if (parts !== 'legs' && b.hips) {
      const off = [o.hipXZ ? F[0] * A.hipH : F[0] * A.hipH * 0.5, o.hipY === false ? 0 : F[1] * A.hipH, o.hipXZ ? F[2] * A.hipH : F[2] * A.hipH * 0.5];
      b.hips.setPositionWorld(add(hp, qrot(R, add(A.hips0, off))));
    }
    const use = role => parts === 'all' || (parts === 'body' ? !/^(up|fore|hand)/.test(role) : /^(thigh|shin|foot)/.test(role));
    const ORDER = ['hips', 'spine', 'neck', 'head', 'upL', 'foreL', 'handL', 'upR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
    for (const role of ORDER) {
      const bone = b[role]; if (!bone || !use(role) || !A.q0[role]) continue;
      const ai = S.aim.indexOf(role), di = S.delta.indexOf(role);
      if (ai >= 0 && A.d0[role]) { const k = S.oAim + ai * 6; bone.setRotationWorld(qnorm(qmul(R, qmul(alignFrame(A.d0[role], A.p0[role], [F[k], F[k + 1], F[k + 2]], [F[k + 3], F[k + 4], F[k + 5]]), A.q0[role])))); }
      else if (di >= 0) { const k = S.oDelta + di * 4; bone.setRotationWorld(qnorm(qmul(R, qmul([F[k], F[k + 1], F[k + 2], F[k + 3]], A.q0[role])))); }
    }
    return true;
  }
  // feet on the floor: each ankle at the clip's height above groundY, where the clip put it sideways, knee the way the clip bent it
  plantFeet(F, groundY) {
    const S = Character.ANIM, A = this.A; if (!S || !A || !this.L2 || !this.L2.L) return;
    const H = this.holder, R = H.getRotationWorld([0, 0, 0, 1]);
    [['L', 0], ['R', 1]].forEach(([s, k]) => {
      const L = this.L2[s], th = this.b['thigh' + s], sh = this.b['shin' + s], ft = this.b['foot' + s]; if (!L || !th || !sh || !ft) return;
      const hip = th.getPositionWorld([0, 0, 0]), kn = sh.getPositionWorld([0, 0, 0]), fw = ft.getPositionWorld([0, 0, 0]);
      fw[1] = groundY + L.foot0[1] + (F[S.oAnkle + k] - S.ankle0[k]) * A.hipH;
      const along = norm(sub(fw, hip)); let knee = sub(kn, add(hip, scale(along, dot(sub(kn, hip), along))));
      if (Math.hypot(knee[0], knee[1], knee[2]) < 1e-4) knee = qrot(R, [0, 0, 1]); knee = norm(knee);
      const q = ft.getRotationWorld([0, 0, 0, 1]); this.legTo(s, fw, knee); ft.setRotationWorld(q);
    });
  }
  // two-bone leg solve: ankle to fw, knee toward `knee` (as walk does)
  legTo(s, fw, knee) {
    const L = this.L2[s], R = this.holder.getRotationWorld([0, 0, 0, 1]), th = this.b['thigh' + s], shn = this.b['shin' + s], hip = th.getPositionWorld([0, 0, 0]), [L1, L2] = L.len;
    const d0 = sub(fw, hip), ln = Math.max(0.02, Math.hypot(d0[0], d0[1], d0[2])), d = scale(d0, 1 / ln), dd = Math.min(ln, L1 + L2 - 0.002);
    const along = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, L1 * L1 - along * along)), tb = norm(sub(knee, scale(d, dot(knee, d))));
    const kp = add(addScaled(hip, d, along), scale(tb, hh)), kn0 = qrot(R, [0, 0, 1]);
    th.setRotationWorld(qnorm(qmul(alignFrame(qrot(R, L.d0), kn0, sub(kp, hip), tb), qmul(R, L.rq[0]))));
    shn.setRotationWorld(qnorm(qmul(alignFrame(qrot(R, L.s0), kn0, sub(fw, shn.getPositionWorld([0, 0, 0])), tb), qmul(R, L.rq[1]))));
  }
  // Walk, run, sprint, crouch, stand from the clips, by how the body really moves (as walk() measures it); falls back to walk()
  // (the You Can't Hide gait) when the clips aren't loaded or for a karate kick. o: { parts, aim (rifle up), crouch (0..1: else
  // from how far the game lowered him), hipY, air (in the air: no feet on the floor) }
  animate(dt, groundY, o = {}) {
    const S = Character.ANIM; if (!S || !this.A || !this.gait || this.gait.kick > 0) return this.walk(dt, groundY, o);
    const Gt = this.gait, H = this.holder, R = H.getRotationWorld([0, 0, 0, 1]), hp = H.getPositionWorld([0, 0, 0]);
    if (Gt.last && dt > 0) { const vx = (hp[0] - Gt.last[0]) / Math.max(dt, 1e-3), vz = (hp[2] - Gt.last[2]) / Math.max(dt, 1e-3), k = Math.min(1, dt * 8); if (Math.hypot(vx, vz) < 12) { Gt.vx += (vx - Gt.vx) * k; Gt.vz += (vz - Gt.vz) * k; } }
    Gt.last = hp.slice();
    const lv = qrot(conj(R), [Gt.vx, 0, Gt.vz]), v = [lv[0] / this.A.hipH, lv[2] / this.A.hipH], still = Math.hypot(v[0], v[1]) < 0.15 / this.A.hipH;
    const drop = groundY - hp[1], crouch = o.crouch ?? Math.max(0, Math.min(1, (drop - 0.15) / 0.35));
    let F = S.locomotion(this.animSt, dt, still ? [0, 0] : v, crouch, o.aim !== false);
    // flying (Neo): the flight pose (anim.js fly: legs straight, together, hanging back) blended in over ~0.2 s, and out as he lands, no walk
    // cycle in the air and no feet pinned to a floor until he's mostly back on it
    const fw = this.flyW = (this.flyW || 0) + ((o.fly ? 1 : 0) - (this.flyW || 0)) * Math.min(1, dt * 6);
    if (fw > 0.01 && S.fly) { this.flyT = (this.flyT || 0) + dt; const FF = S.fly(this.flyT); if (FF) F = S.mix([[F, 1 - fw], [FF, fw]]); } else this.flyT = 0;
    this.lastF = F;
    this.applyAnim(F, { parts: o.parts, hipY: o.hipY ?? !(drop > 0.05) });
    if (!o.air && fw < 0.5) this.plantFeet(F, groundY);
    this.deadT0 = null; this.downing = false;
  }
  // a death clip (anim.js death kinds), t seconds in, faded in from the last pose over 0.2 s; falls back to die()
  dieAnim(t, kind = 0) {
    const S = Character.ANIM; if (!S || !this.A) { this.legs(); return this.die(t); }
    let F = S.death(kind, t); if (!F) return this.die(t);
    if (this.lastF && t < 0.2) F = S.mix([[this.lastF, 1 - t / 0.2], [F, t / 0.2]]);
    this.root.setRotationWorld(qyaw(this.yaw ?? 0)); this.applyAnim(F, { parts: 'all', hipXZ: true });
  }
  // arms his real length again: a friend's are stretched to his reach while he's up
  armsReal() { for (const sd of ['L', 'R']) { const y = this.Y && this.Y[sd], r = this.rest && this.rest[sd], up = y ? y.rs[0] : r && r.up, hd = y ? y.rs[1] : r && r.hand; if (up) this.b['up' + sd].setScalingLocal(up); if (hd) this.b['hand' + sd].setScalingLocal(hd); } }
  // a downed friend on the floor (18 Dec, Jordan: Mixamo's "Crawling"): he falls face-down (the death clip, faded in from where he
  // stood over 0.2 s), then the crawl fades in as he reaches the floor (2.0-2.6 s). t: seconds since he went down; ct: the crawl's own clock
  // (the caller runs it as fast as he really moves, and stops it when he's still). His hips stay over where he is (the fall's
  // forward slide taken out), so the revive spot and the beacon match the body. false: no crawl clip (the caller uses the ragdoll)
  downAnim(t, ct) {
    const S = Character.ANIM; if (!S || !this.A || !S.has('crawling')) return false;
    if (!this.downing) { this.downing = true; this.upF = this.lastF;
      this.armsReal();   // (the gun hand went through the floor)
      this.armReach = undefined; }
    const D = S.has(DOWN_FALL) ? DOWN_FALL : null, dd = D ? S.clips[D].dur : 0, w = D ? Math.max(0, Math.min(1, (t - Math.min(dd - 0.6, 2.0)) / 0.6)) : 1;   // (that fall: on his knees at 1.4 s, down on the floor 2.0-2.6 s)
    let F = S.frame('crawling', ct);
    if (w < 1) F = S.mix([[S.frame(D, t), 1 - w], [F, w]]);
    if (this.upF && t < 0.2) F = S.mix([[this.upF, 1 - t / 0.2], [F, t / 0.2]]);
    F[0] = 0; F[2] = 0; this.downW = w;
    this.applyAnim(F, { parts: 'all', hipXZ: true });
    return true;
  }
  // legs at rest (stateless): for poses that don't walk (dead, the dojo display)
  legs() { if (!this.L2) return; for (const s of ['L', 'R']) { const L = this.L2[s]; if (!L) continue; this.b['thigh' + s].setRotationLocal(L.rl[0]); this.b['shin' + s].setRotationLocal(L.rl[1]); this.b['foot' + s].setRotationLocal(L.rl[2]); } }
  // THE SPLITS (Jean-Claude Dam's): both legs straight out sideways along the floor, knees up, blended in by w (0..1) from the
  // pose the clips gave (call after animate). groundY: the floor; the body itself is lowered by the caller (the view drops)
  splits(w, groundY) {
    if (!this.ok || !this.L2 || !(w > 0)) return;
    const R = this.holder.getRotationWorld([0, 0, 0, 1]), side = qrot(R, [1, 0, 0]), knee = norm(add([0, 1, 0], scale(qrot(R, [0, 0, 1]), 0.3)));
    const hips = { L: this.b.thighL.getPositionWorld([0, 0, 0]), R: this.b.thighR.getPositionWorld([0, 0, 0]) };
    for (const s of ['L', 'R']) {
      const L = this.L2[s]; if (!L) continue; const [L1, L2] = L.len, hip = hips[s], ft = this.b['foot' + s].getPositionWorld([0, 0, 0]);
      const away = Math.sign(dot(sub(hip, hips[s === 'L' ? 'R' : 'L']), side)) || (s === 'L' ? -1 : 1), out = scale(side, away * (L1 + L2) * 0.97);   // each leg out its own side
      const tgt = [hip[0] + out[0], Math.max(groundY + 0.07, hip[1] - 0.05), hip[2] + out[2]];
      this.legTo(s, add(scale(ft, 1 - w), scale(tgt, w)), knee);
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
  // a fighter's guard: both fists up in front of the chin; the punching side (side) draws back with the wind-up (wind 0..1), then
  // drives forward on the strike (strike 1..0)
  fistsUp(wind = 0, strike = 0, side = 'R') {
    if (!this.ok || !this.b.head) return;
    const H = this.b.head.getPositionWorld([0, 0, 0]), r = right(this.yaw), f = forward(this.yaw);
    for (const [s, sg] of [['L', -1], ['R', 1]]) {
      const on = s === side, out = on ? -0.14 * wind + 0.42 * strike : 0;
      this.reach(s, add(addScaled(addScaled(H, r, sg * 0.14), f, 0.26 + out), [0, -0.14 + (on ? 0.04 * wind : 0), 0]), add(addScaled(addScaled(H, r, sg * 0.55), f, -0.1), [0, -0.6, 0]));
    }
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
export function gunModel(gfx, prefab, spec, parent, extras = []) {   // extras: more models in the same frame (a suppressor)
  const o = gfx.node(parent, 'gun'), m = gfx.node(o, 'gun-model');
  if (!prefab) return o;   // model failed to load: an invisible gun still shoots
  m.setPositionLocal(spec.offset); m.setRotationLocal(qyaw(Math.PI)); m.setScalingLocal([spec.k, spec.k, spec.k]);
  for (const pf of [prefab, ...extras]) { if (!pf) continue; const inst = gfx.fresh(gfx.engine.scene.instantiate(pf).root), t = inst.getTransformLocal(new Float32Array(8)); inst.parent = m; inst.setTransformLocal(t); }
  return o;
}
export const gunPoint = (o, local) => { const q = o.getRotationWorld([0, 0, 0, 1]), p = o.getPositionWorld([0, 0, 0]); return add(p, qrot(q, local)); };
export const gunDir = o => qrot(o.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]);
export { cross };
