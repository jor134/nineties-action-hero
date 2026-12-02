// The VR paths on the mock engine with a fake WebXR session: menu laser, shooting, magazine reload with the
// support hand, two-handed grip, snap turn, own body posing, disarming with the grip button.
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
aimR([-7.85, 1.75 + py * m.h, 0.2 - px * m.w]); step(2); assert(g.aimingMenu, 'laser on the terminal');
const t0 = g.opts.turn; press(SR, 0); step(1); press(SR, 0, false); step(1); assert.notEqual(g.opts.turn, t0, 'trigger selects the menu item');
assert.equal(g.guns.rifle.mag, 30, 'the menu press did not fire');
// shoot a target from the firing line
g.p.body = [0, 0, -5.4]; g.p.feet = [0, 0, -5.4]; g.p.yaw = 0; g.placeRig(); step(1);
const tg = g.targets[2], tp = tg.o.getPositionWorld([0, 0, 0]); tp[1] += 0.45; aimR(tp); step(1);
press(SR, 0); step(3); press(SR, 0, false); step(2);
assert(g.guns.rifle.mag < 30 && tg.hits > 0, 'VR shot hit the target');
// reload: B drops the mag, left grip at the chest takes one, bring it to the mag well
press(SR, 5); step(1); press(SR, 5, false); step(1); assert(!g.guns.rifle.hasMag, 'magazine dropped');
const chest = M.addScaled(M.addScaled(g.headWorld(), [0, -1, 0], 0.5), M.forward(g.headYaw()), 0.12);
pose.L.p = toLocal(chest); step(1); press(SL, 1); step(2); assert(g.heldMag, 'took a magazine from the vest');
for (let k = 0; k < 30 && !g.guns.rifle.hasMag; k++) { pose.L.p = toLocal(gunPoint(g.gunObj.rifle, RIFLE.well)); step(1); }
press(SL, 1, false); step(1);
assert(g.guns.rifle.hasMag && g.guns.rifle.mag >= 29, 'magazine inserted');
// two hands: grab the fore-grip, the rifle points from the right hand to the left
pose.L.p = toLocal(gunPoint(g.gunObj.rifle, RIFLE.fore)); step(1); press(SL, 1); step(1); assert(g.twoHand, 'support hand on the fore-grip');
pose.L.p = M.add(pose.R.p, [0.3, 0.1, -0.35]); step(1);
const d = M.norm(M.sub(g.hand(g.input.L).pos, g.hand(g.input.R).pos)), gd = M.qrot(g.gunObj.rifle.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]);
assert(M.dot(d, gd) > 0.99, 'rifle follows the support hand'); press(SL, 1, false); step(1);
// snap turn keeps the head in place
g.opts.turn = 'snap'; const h0 = g.headWorld(), y0 = g.p.yaw; SR.gamepad.axes[2] = 1; step(1); SR.gamepad.axes[2] = 0; step(1); 
assert(Math.abs(g.p.yaw - y0 + Math.PI / 6) < 1e-6 && M.dist(h0, g.headWorld()) < 1e-6, 'snap turn about the head');
// stick: walk forward
SL.gamepad.axes[3] = -1; step(72); SL.gamepad.axes[3] = 0; assert(M.dist(h0, g.headWorld()) > 1, 'stick moves');
// mission: grip next to a charge disarms it
await g.enterMission(2); step(2);
const c = g.mission.charges[1]; g.p.yaw = 0; g.p.body = g.world.move([c.pos[0], c.pos[1] - 0.9, c.pos[2] - 0.7], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig();
g.mission.enemies.forEach(e => g.mission.hitEnemy(e.id, 'head', 999, 'me'));
pose.L.p = toLocal(c.pos); step(1); press(SL, 1); step(72 * 3.3); press(SL, 1, false); step(2);
assert(!g.mission.charges[1].armed, 'grip disarms the charge');
// pause with the left menu button
press(SL, 6); step(1); press(SL, 6, false); step(1); assert(g.paused && g.menu.visible, 'menu button pauses');
console.log('ok');
