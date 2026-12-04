// The VR paths on the mock engine with a fake WebXR session: menu laser, shooting, the gun handling ported from You Can't Hide
// (magazine, charging handle, semi / auto, weapon light, fore-grip, red dot, holsters), snap turn, own body, disarming with the grip.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { makeEngine, FakeCanvas } from './mock-wle.mjs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async (u) => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Game } = await import('../js/game/game.js');
const M = await import('../js/game/math.js');
const { gunPoint, RIFLE } = await import('../js/game/wle/chars.js');

const engine = makeEngine(ROOT); const s = engine.scene;
const player = s.addObject(null); player.name = 'Player';
const g = new Game(engine, { player, cam: s.addObject(player), left: s.addObject(player), right: s.addObject(player) }); await g.boot();
// fake XR: poses in tracking space (relative to the Player object)
const pose = { head: { p: [0, 1.7, 0], q: [0, 0, 0, 1] }, L: { p: [-0.2, 1.2, -0.3], q: [0, 0, 0, 1] }, R: { p: [0.2, 1.2, -0.3], q: [0, 0, 0, 1] } };
const btn = () => Array.from({ length: 7 }, () => ({ pressed: false, value: 0 }));
const src = h => ({ handedness: h === 'L' ? 'left' : 'right', gripSpace: { h }, targetRaySpace: { h }, gamepad: { buttons: btn(), axes: [0, 0, 0, 0], hapticActuators: [{ pulse() { } }] } });
const SL = src('L'), SR = src('R');
const tf = x => ({ transform: { position: { x: x.p[0], y: x.p[1], z: x.p[2] }, orientation: { x: x.q[0], y: x.q[1], z: x.q[2], w: x.q[3] } } });
engine.xr = { session: { inputSources: [SL, SR] }, currentReferenceSpace: {}, frame: { getViewerPose: () => tf(pose.head), getPose: sp => tf(pose[sp.h]) } };
const press = (S, i, v = true) => { S.gamepad.buttons[i].pressed = v; S.gamepad.buttons[i].value = v ? 1 : 0; };
const step = (n = 1) => { for (let i = 0; i < n; i++) g.tick(1 / 72); };
// world point -> tracking-space point
const toLocal = w => M.qrot(M.qconj(M.qyaw(g.p.yaw)), M.sub(w, g.p.feet));
const aimR = w => { const d = M.norm(M.sub(w, g.hand(g.input.R).pos)); pose.R.q = M.qmul(M.qconj(M.qyaw(g.p.yaw)), M.qlook(d)); };
step(5);
assert(g.input.xr && g.body && g.body.visible, 'own body shown in VR');
// menu: stand near the terminal, aim the right controller at the TURNING item, pull the trigger
g.p.body = [-5.5, 0, 0.2]; g.p.feet = [-5.5, 0, 0.2]; g.placeRig(); step(1);
const m = g.menu, r = m.layout()[4], px = (r.x + r.w / 2) / m.cw - 0.5, py = 0.5 - (r.y + r.h / 2) / m.ch;
aimR([-7.7, 1.75 + py * m.h, 0.2 - px * m.w]); step(2); assert(g.aimingMenu, 'laser on the terminal');
const t0 = g.opts.turn; press(SR, 0); step(1); press(SR, 0, false); step(1); assert.notEqual(g.opts.turn, t0, 'trigger selects the menu item');
assert.equal(g.guns.rifle.mag, 30, 'the menu press did not fire');
// shoot a target from the firing line
g.p.body = [0, 0, -5.4]; g.p.feet = [0, 0, -5.4]; g.p.yaw = 0; g.placeRig(); step(1);
const tg = g.targets[2], tp = tg.o.getPositionWorld([0, 0, 0]); tp[1] += 0.45; aimR(tp); step(1);
press(SR, 0); step(3); press(SR, 0, false); step(2);
assert(g.guns.rifle.mag < 30 && tg.hits > 0, 'VR shot hit the target');
// reload, as in You Can't Hide: A drops the mag, the support hand grips at the belt pouch, brings it to the mag well
press(SR, 4); step(1); press(SR, 4, false); step(1); assert(!g.guns.rifle.hasMag && g.guns.rifle.chamber, 'magazine dropped, round still chambered');
pose.L.p = toLocal(g.zonePos('pouch')); step(1); assert.equal(g.zoneO, 'pouch', 'pouch lit'); press(SL, 1); step(2); assert.equal(g.heldMag, 'rifle', 'took a magazine from the pouch');
for (let k = 0; k < 30 && !g.guns.rifle.hasMag; k++) { pose.L.p = toLocal(gunPoint(g.gunObj.rifle, RIFLE.well)); step(1); }
press(SL, 1, false); step(1);
assert(g.guns.rifle.hasMag && g.guns.rifle.mag === 30 && g.guns.rifle.reserve === 4, 'magazine inserted');
// charging handle: grip it with the support hand, pull back along the gun: the live round flies out, a new one is chambered
const rk = gunPoint(g.gunObj.rifle, RIFLE.rack); pose.L.p = toLocal(rk); step(1); assert.equal(g.zoneO, 'rack', 'charging handle lit'); press(SL, 1); step(1);
const back = M.qrot(g.gunObj.rifle.getRotationWorld([0, 0, 0, 1]), [0, 0, 1]); for (let k = 1; k <= 6; k++) { pose.L.p = toLocal(M.addScaled(rk, back, 0.012 * k)); step(1); }
press(SL, 1, false); step(1); assert(g.guns.rifle.mag === 29 && g.guns.rifle.chamber, 'racked');
// semi / auto on the gun hand's stick
press(SR, 3); step(1); press(SR, 3, false); step(1); assert.equal(g.guns.rifle.mode, 'auto', 'stick click: full auto');
// weapon light: A on the support hand
press(SL, 4); step(1); press(SL, 4, false); step(1); assert(g.light && g.lensOn, 'weapon light on');
press(SL, 4); step(1); press(SL, 4, false); step(1); assert(!g.light && !g.lensOn, 'weapon light off');
// two hands: grab the fore-grip, the rifle points from the right hand to the left
pose.L.p = toLocal(gunPoint(g.gunObj.rifle, RIFLE.fore)); step(1); press(SL, 1); step(1); assert(g.support, 'support hand on the fore-grip');
pose.L.p = M.add(pose.R.p, [0.3, 0.1, -0.35]); step(1);
{ const gh = g.hand(g.input.R), up = M.qrot(gh.quat, [0, 1, 0]), d = M.norm(M.sub(M.addScaled(g.hand(g.input.L).pos, up, -0.02), gh.pos));
  assert(M.dot(d, M.qrot(g.gunObj.rifle.getRotationWorld([0, 0, 0, 1]), [0, 0, -1])) > 0.995, 'two hands: the bore aims from the gun hand at 2 cm under the support hand (You Cant Hide)');
  // the hands are drawn locked to the gun: the support hand's knuckles sit by the foregrip, the gun hand's by the pistol grip
  const kn = s => g.body.b['hand' + s].getPositionWorld([0, 0, 0]);
  assert(M.dist(kn('L'), gunPoint(g.gunObj.rifle, RIFLE.fore)) < 0.16, 'support hand on the foregrip');
  assert(M.dist(kn('R'), gunPoint(g.gunObj.rifle, [0, 0, 0])) < 0.16, 'gun hand on the pistol grip'); } press(SL, 1, false); step(1);
// red dot: an eye behind the sight window sees it, an eye off to the side does not
{ const o = g.gunObj.rifle, W = RIFLE.win, eye = gunPoint(o, [0, W.y, 0.12]); g.input.eyes = [toLocal(eye)]; g.reticleTick(o, g.gunPose()); assert(g.reticleOn, 'red dot seen through the sight');
  g.input.eyes = [toLocal(gunPoint(o, [0.05, W.y, 0.12]))]; g.reticleTick(o, g.gunPose()); assert(!g.reticleOn, 'red dot gone when looking past the sight'); }
// holster: right grip puts the rifle on the chest; grip at the hip draws the pistol, which sits tilted from the controller
press(SR, 1); step(1); press(SR, 1, false); step(1); assert.equal(g.gunId, null, 'rifle holstered');
pose.R.p = toLocal(g.holsterPose('pistol').pos); step(1); assert.equal(g.zoneG, 'pistol', 'pistol lit'); press(SR, 1); step(1); press(SR, 1, false); step(1); assert.equal(g.gunId, 'pistol', 'pistol drawn');
pose.R.p = [0.2, 1.2, -0.3]; pose.R.q = [0, 0, 0, 1]; step(1);
{ const up = M.qrot(g.gunObj.pistol.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]); assert(up[1] < -0.25, 'pistol tilted from the controller as in You Cant Hide'); }
press(SR, 1); step(1); press(SR, 1, false); step(1); pose.R.p = toLocal(g.holsterPose('rifle').pos); step(1); press(SR, 1); step(1); press(SR, 1, false); step(1); assert.equal(g.gunId, 'rifle', 'rifle drawn again');
pose.R.p = [0.2, 1.2, -0.3]; step(1);
// snap turn keeps the head in place
g.opts.turn = 'snap'; const h0 = g.headWorld(), y0 = g.p.yaw; SR.gamepad.axes[2] = 1; step(1); SR.gamepad.axes[2] = 0; step(1); 
assert(Math.abs(g.p.yaw - y0 + Math.PI / 6) < 1e-6 && M.dist(h0, g.headWorld()) < 1e-6, 'snap turn about the head');
// stick: walk forward
SL.gamepad.axes[3] = -1; step(72); SL.gamepad.axes[3] = 0; assert(M.dist(h0, g.headWorld()) > 1, 'stick moves');
// mission: grip next to a charge disarms it
await g.enterMission(2); step(2);
const c = g.mission.charges[1], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sx = c.pos[0] + fx * 0.55, sz = c.pos[2] + fz * 0.55; g.p.yaw = Math.atan2(fx, fz); g.p.body = g.world.move([sx, g.world.ground(sx, sz, c.pos[1] - 0.8), sz], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig();
g.mission.enemies.forEach(e => g.mission.hitEnemy(e.id, 'head', 999, 'me'));
pose.L.p = toLocal(c.pos); step(1); press(SL, 1); step(72 * 3.3); press(SL, 1, false); step(2);
assert(!g.mission.charges[1].armed, 'grip disarms the charge');
// pause with the left menu button
press(SL, 6); step(1); press(SL, 6, false); step(1); assert(g.paused && g.menu.visible, 'menu button pauses');

// ---- arms and hands stay healthy (they used to wring out over time, and the palms were back to front) ----
{
  const { Character } = await import('../js/game/wle/chars.js');
  const B = g.body.b, rots = () => { const rq = M.qconj((B.spine || B.hips).getRotationWorld([0, 0, 0, 1])); return ['upR', 'foreR', 'handR', 'upL', 'foreL', 'handL'].map(k => M.qmul(rq, B[k].getRotationWorld([0, 0, 0, 1]))); };   // relative to the torso (the body turns to follow you)
  const qang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI;
  const wristTwist = s => { const rest = g.body.armRest[s], f = B['fore' + s], h = B['hand' + s];
    const ax = M.qrot(M.qconj(f.getRotationWorld([0, 0, 0, 1])), M.norm(M.sub(h.getPositionWorld([0, 0, 0]), f.getPositionWorld([0, 0, 0]))));
    const d = M.qmul(h.getRotationLocal([0, 0, 0, 1]), M.qconj(rest[2])); return Math.abs(2 * Math.atan2(M.dot([d[0], d[1], d[2]], ax), d[3]) * 180 / Math.PI); };
  // the palm is the side the fingers curl to (checked on the hero's rest pose, which has curled fingers)
  const c = new Character(g.gfx, g.prefabs.hero, 'hero'); c.place([0, 0, 0], 0);
  for (const sd of ['L', 'R']) { const f = c.handFrame(sd), ch = c.fingers[sd].middle, P = o => o.getPositionWorld([0, 0, 0]), curl = M.sub(P(ch[3]), P(ch[0]));
    assert(M.dot(f.palm, M.norm(M.sub(curl, M.scale(f.fwd, M.dot(curl, f.fwd))))) > 0.8, 'palm on the curl side of the ' + sd + ' hand'); }
  // same controllers -> same arms, however they moved in between (arm stretching off: it adapts to your reach on purpose)
  press(SL, 6); step(1); press(SL, 6, false); step(1); assert(!g.paused, 'unpaused');
  const st = g.L.start[0]; g.gunId = 'rifle'; g.body.stretchArms = false; g.p.body = st.slice(); g.p.feet = st.slice(); g.p.yaw = 0; g.placeRig();
  const home = { L: { p: [-0.15, 1.3, -0.45], q: [0, 0, 0, 1] }, R: { p: [0.12, 1.25, -0.2], q: [0, 0, 0, 1] } };
  pose.L = { ...home.L }; pose.R = { ...home.R }; g.bodyYaw = 0; step(10); const A = rots();
  let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  for (let i = 0; i < 600; i++) { pose.R = { p: [rnd(0, 0.3), rnd(1, 1.5), rnd(-0.5, -0.1)], q: M.qnorm([rnd(-0.4, 0.4), rnd(-0.6, 0.6), rnd(-0.4, 0.4), 1]) }; pose.L = { p: [rnd(-0.4, 0), rnd(1, 1.5), rnd(-0.6, -0.2)], q: M.qnorm([rnd(-0.4, 0.4), rnd(-0.6, 0.6), rnd(-0.4, 0.4), 1]) }; step(1); }
  pose.L = { ...home.L }; pose.R = { ...home.R }; g.bodyYaw = 0; step(10);   // the body's facing lags your hands on purpose: start both from the same
  const A2 = rots(), worst = Math.max(...A.map((q, i) => qang(q, A2[i])));
  assert(worst < 3, 'arms come back to the same pose: worst bone off by ' + worst.toFixed(1) + ' deg');
  // holding the rifle two-handed: wrists not wrung, hands on the grips
  pose.R = { p: [0.16, 1.38, -0.28], q: [0, 0, 0, 1] }; pose.L = { p: [0.02, 1.4, -0.62], q: [0, 0, 0, 1] }; press(SL, 1); step(40);
  assert(g.support, 'support hand on the handguard');
  for (const sd of ['L', 'R']) assert(wristTwist(sd) < 50, sd + ' wrist twist ' + wristTwist(sd).toFixed(0) + ' deg');
  const kn = sd => g.body.fingers[sd].middle[0].getPositionWorld([0, 0, 0]);
  assert(M.dist(kn('R'), gunPoint(g.gunObj.rifle, [0, -0.04, 0])) < 0.09, 'gun hand knuckles at the pistol grip');
  assert(M.dist(kn('L'), gunPoint(g.gunObj.rifle, RIFLE.fore)) < 0.09, 'support hand knuckles at the foregrip');
  // palms face the grips: right palm toward the gun's left (-x), left palm toward its right (+x)
  const gx = M.qrot(g.gunObj.rifle.getRotationWorld([0, 0, 0, 1]), [1, 0, 0]);
  assert(M.dot(g.body.handFrame('R').palm, gx) < -0.3, 'right palm faces the grip'); assert(M.dot(g.body.handFrame('L').palm, gx) > 0.3, 'left palm faces the foregrip');
  // fingers: wrapped round the grips but never folded past what a finger does
  const bends = sd => { const P = o => o.getPositionWorld([0, 0, 0]), f = g.body.handFrame(sd), out = [];
    for (const fn of ['index', 'middle', 'ring', 'pinky']) { const ch = g.body.fingers[sd][fn]; if (!ch) continue; let prev = f.fwd;
      for (let i = 0; i < 3; i++) { const d = M.norm(M.sub(P(ch[i + 1]), P(ch[i]))); out.push(Math.acos(Math.max(-1, Math.min(1, M.dot(prev, d)))) * 180 / Math.PI); prev = d; } } return out; };
  for (const sd of ['L', 'R']) { const b = bends(sd); assert(Math.max(...b) < 100, sd + ' finger joint bent ' + Math.max(...b).toFixed(0) + ' deg'); assert(b.filter(x => x > 45).length >= 6, sd + ' hand wraps the grip'); }
  press(SL, 1, false); step(40);
  assert(Math.max(...bends('L')) < 30, 'a free hand opens: ' + Math.max(...bends('L')).toFixed(0) + ' deg');
  g.body.stretchArms = true; step(2);
  console.log('arms ok: drift', worst.toFixed(2), 'deg, wrist twist R', wristTwist('R').toFixed(0), 'L', wristTwist('L').toFixed(0));
}
console.log('ok');
