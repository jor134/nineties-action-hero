// The VR paths on the mock engine with a fake WebXR session: menu laser, shooting, the gun handling ported from You Can't Hide
// (magazine, charging handle, semi / auto, weapon light, fore-grip, red dot, holsters), snap turn, own body, disarming with the grip.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { makeEngine, FakeCanvas } from './mock-wle.mjs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async (u) => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b.toString()) }; };
globalThis.localStorage = globalThis.localStorage || (() => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; })();
// Jean-Claude Dam has no guns (heroes.js noGuns, 15 Dec). These tests use him as the hero with ordinary guns to test the gun
// handling, so his lock is off here (vr.test.mjs's NO GUNS test switches it back on)
const { HEROES: H0 } = await import('../js/game/heroes.js'); const NOGUNS = H0.jcvd.noGuns; delete H0.jcvd.noGuns; void NOGUNS;
const { Game } = await import('../js/game/game.js');
const DM = (await import('../js/game/levels/dojo.js')).DOJO.menu;   // the Matrix terminal
const M = await import('../js/game/math.js');
const { gunPoint, RIFLE, Character } = await import('../js/game/wle/chars.js');
const { HANDSET } = await import('../js/game/hands.js'); const HANDS = () => HANDSET.hero_rambo;

const engine = makeEngine(ROOT); const s = engine.scene;
const player = s.addObject(null); player.name = 'Player';
const g = new Game(engine, { player, cam: s.addObject(player), left: s.addObject(player), right: s.addObject(player) }); g.heroId = 'jcvd'; g.prog.all = true; await g.boot();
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
g.menuSettings(); g.p.body = [DM.pos[0] + 2.2, 0, DM.pos[2]]; g.p.feet = [DM.pos[0] + 2.2, 0, DM.pos[2]]; g.placeRig(); step(1);
const m = g.menu, r = m.layout()[m.items.findIndex(it => it.id === 'turn')], px = (r.x + r.w / 2) / m.cw - 0.5, py = 0.5 - (r.y + r.h / 2) / m.ch;
aimR([DM.pos[0], 1.75 + py * m.h, DM.pos[2] - px * m.w]); step(2); assert(g.aimingMenu, 'laser on the terminal');
const t0 = g.opts.turn; press(SR, 0); step(1); press(SR, 0, false); step(1); assert.notEqual(g.opts.turn, t0, 'trigger selects the menu item'); g.menuMain();
assert.equal(g.guns.rifle.mag, 30, 'the menu press did not fire');
// shoot a target from the firing line
g.p.body = [0, 0, -5.4]; g.p.feet = [0, 0, -5.4]; g.p.yaw = 0; g.placeRig(); step(1);
const tg = g.targets[2], tp = tg.o.getPositionWorld([0, 0, 0]); tp[1] += 0.45; aimR(tp); step(1);
press(SR, 0); step(3); press(SR, 0, false); step(2);
assert(g.guns.rifle.mag < 30 && tg.hits > 0, 'VR shot hit the target');
// reload, as in You Can't Hide: A drops the mag, the support hand grips at the belt pouch, brings it to the mag well
press(SR, 4); step(1); press(SR, 4, false); step(1); assert(!g.guns.rifle.hasMag && g.guns.rifle.chamber, 'magazine dropped, round still chambered');
const shown = o => { let on = false; const w = x => { for (const c of x.getComponents('mesh')) if (c.active !== false) on = true; x.children.forEach(w); }; w(o); return on; };
assert(g.rifleMagNode && !shown(g.rifleMagNode) && g.drops.length === 1, 'the magazine leaves the rifle and drops');
{ const d = g.drops[0], y0 = d.o.getPositionWorld([0, 0, 0])[1]; step(90); const p = d.o.getPositionWorld([0, 0, 0]); assert(d.rest && p[1] < y0 - 0.3 && Math.abs(p[1] - g.world.ground(p[0], p[2], p[1] + 0.3)) < 0.05, 'dropped magazine falls to the floor'); }
pose.L.p = toLocal(g.zonePos('pouch')); step(1); assert.equal(g.zoneO, 'pouch', 'pouch lit'); press(SL, 1); step(2); assert.equal(g.heldMag, 'rifle', 'took a magazine from the pouch');
assert(shown(g.heldRifleMag) && M.dist(g.heldRifleMag.getPositionWorld([0, 0, 0]), g.hand(g.input.L).pos) < 0.01, 'the magazine shows in the support hand');
for (let k = 0; k < 30 && !g.guns.rifle.hasMag; k++) { pose.L.p = toLocal(gunPoint(g.gunObj.rifle, RIFLE.well)); step(1); }
press(SL, 1, false); step(1);
assert(g.guns.rifle.hasMag && g.guns.rifle.mag === 30 && g.guns.rifle.reserve === 4, 'magazine inserted');
step(1); assert(shown(g.rifleMagNode) && !shown(g.heldRifleMag), 'the magazine is back in the rifle, not in the hand');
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
}
press(SL, 1, false); step(1);
// red dot: an eye behind the sight window sees it, an eye off to the side does not
{ const o = g.gunObj.rifle, W = RIFLE.win, eye = gunPoint(o, [0, W.y, 0.12]); g.input.eyes = [toLocal(eye)]; g.reticleTick(o, g.gunPose()); assert(g.reticleOn, 'red dot seen through the sight');
  g.input.eyes = [toLocal(gunPoint(o, [0.05, W.y, 0.12]))]; g.reticleTick(o, g.gunPose()); assert(!g.reticleOn, 'red dot gone when looking past the sight');
  // right eye through the sight, left eye 6.4 cm to its left: only the right eye's dot shows, and it sits so close to that eye that
  // it is outside the left eye's view (more than 55 degrees to its nose side)
  const eR = gunPoint(o, [0, W.y, 0.12]), eL = gunPoint(o, [-0.064, W.y, 0.12]); g.input.eyes = [toLocal(eL), toLocal(eR)]; g.reticleTick(o, g.gunPose());
  const shown = r => { let on = false; const w = x => { for (const c of x.getComponents('mesh')) if (c.active !== false) on = true; x.children.forEach(w); }; w(r); return on; };
  assert(!shown(g.reticles[0]) && shown(g.reticles[1]), 'only the eye looking through the sight gets a dot');
  const dp = g.reticles[1].getPositionWorld([0, 0, 0]), fwd = M.qrot(o.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]), toDot = M.norm(M.sub(dp, eL));
  const ang = Math.acos(M.dot(toDot, fwd)) * 180 / Math.PI; assert(ang > 55, 'the right eye\'s dot is ' + ang.toFixed(0) + ' degrees off the left eye\'s view');
  const aim = M.norm(M.sub(dp, eR)); assert(M.dot(aim, fwd) > 0.995, 'and on the right eye\'s line to the point of aim'); }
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
// JCVD abilities: click the move stick (left) while moving to sprint, without touching semi / auto (that is the turn stick);
// pull the trigger of the hand without the gun to kick the terrorist in front
{
  const mode = g.guns.rifle.mode; SL.gamepad.axes[3] = -1; step(2); press(SL, 3); step(1); press(SL, 3, false); step(6);
  assert(g.abil.sprinting && g.abil.meter < 1, 'move-stick click sprints'); assert.equal(g.guns.rifle.mode, mode, 'sprint click leaves the fire mode alone');
  SL.gamepad.axes[3] = 0; step(2); assert(!g.abil.sprinting, 'sprint ends when the stick is let go');
  const e = g.mission.enemies.find(x => x.alive), f = M.forward(g.headYaw());
  e.pos = [g.p.body[0] + f[0] * 1.1, g.p.body[1], g.p.body[2] + f[2] * 1.1]; const hp = e.hp;
  const puffs = [], sa = g.smokeAt.bind(g); g.smokeAt = (p, sz = 1, life = 0.7) => { puffs.push({ at: p.slice(), s: sz, life }); return sa(p, sz, life); };
  press(SL, 0); step(1); press(SL, 0, false); step(14); assert.equal(e.hp, hp, 'the boot has not landed yet');
  assert(g.hopY() > 0.05, 'a little hop with the kick');
  { let top = -1e9; for (let i = 0; i < 25; i++) { step(1); top = Math.max(top, g.body.b.footR.getPositionWorld([0, 0, 0])[1] - g.p.feet[1]); }
    assert(top > 0.9, 'karate kick: the boot comes up to chest height: ' + top.toFixed(2)); }
  step(20);
  assert(g.hopY() === 0, 'back on the ground');
  assert(e.hp < hp && e.stun > 0, 'off-hand trigger kicks the terrorist in front: hurt and stunned');
  // (21 Dec) and you can see it land: a burst of dust on the front of him, the side toward you, about waist high
  { const me = g.p.body, ahead = q => (q.at[0] - me[0]) * f[0] + (q.at[2] - me[2]) * f[2], sm = puffs.filter(q => ahead(q) > 0.5 && ahead(q) < 1.0);   // (he's been knocked back since: by where the boot met him, 1.1 m ahead, less the 0.3 m to his front)
    assert(sm.length >= 1, 'a puff of dust where the kick lands, just in front of you: ' + JSON.stringify(puffs.map(q => [+ahead(q).toFixed(2), q.s])));
    const P = sm[0]; assert(P.s >= 3 && P.at[1] > me[1] + 0.7 && P.at[1] < me[1] + 1.5, 'kick-sized, at boot height: ' + P.at[1].toFixed(2) + ' s ' + P.s); g.smokeAt = sa; }
  assert(/RUN .* KICK/.test(g.wrist.lines), 'wrist shows the sprint meter and kick');
  // a fist (grip + trigger) on the hand without the gun swung into a terrorist punches him; that trigger is no kick
  step(80); e.stun = 0; const hp2 = e.hp, kc = g.abil.kickCool;
  const ep = [e.pos[0], e.pos[1] + 1.3, e.pos[2]], pull = M.sub(g.headWorld(), ep); pull[1] = 0; const pd = M.norm(pull);
  pose.L.p = toLocal(M.addScaled(ep, pd, 0.45)); step(1); press(SL, 1); press(SL, 0); step(2);
  for (let k = 1; k <= 3; k++) { pose.L.p = toLocal(M.addScaled(ep, pd, 0.45 - 0.15 * k)); step(1); }
  press(SL, 1, false); press(SL, 0, false); step(10);
  assert(e.hp < hp2, 'fist punch landed'); assert(g.abil.kickCool <= kc, 'closing the fist did not kick');
  // GRAB: an empty hand's grip (no trigger) on his chest takes him by the collar; he hangs from that hand as a human shield
  { step(200); e.stun = 0; e.hp = 100; const ep2 = [e.pos[0], e.pos[1] + 1.3, e.pos[2]]; pose.L.p = toLocal(M.addScaled(ep2, pd, 0.2)); step(2); press(SL, 1); step(3);
    assert(g.grab && g.grab.id === e.id && e.held === (g.net.id || 'me'), 'gripped by the collar');
    pose.L.p = toLocal(M.addScaled(ep2, pd, 0.6)); step(20); const lh = g.hand(g.input.L).pos;
    assert(Math.hypot(e.pos[0] - lh[0], e.pos[2] - lh[2]) < 0.05 && g.enemyChars[e.id].rag && g.enemyChars[e.id].rag.pin, 'he hangs from your hand (a ragdoll pinned by the chest)');
    // a terrorist beyond him shooting at you hits him instead
    const sh = g.mission.enemies.find(x => x.alive && x !== e), away = M.norm(M.sub(e.pos, g.p.body)); sh.pos = M.addScaled(g.p.body, away, 9); sh.pos[1] = g.p.body[1];
    sh.accuracy = 1; sh.alertT = 5; const hpE = e.hp, n0 = g.mission.events.length; for (let k = 0; k < 4; k++) g.mission.shoot(sh, g.mission.players[0], 9);
    const ev = g.mission.events.slice(n0).filter(v => v.t === 'eshot'); assert(ev.length === 4 && ev.every(v => v.hit === null && v.shield === e.id) && e.hp < hpE, 'his friend\'s shots hit the human shield: ' + e.hp);
    // (18 Dec) killed while you hold him: his ragdoll is let go (it hung upright in the air where your hand was)
    { const ec = g.enemyChars[e.id], st = e.state; e.state = 'dead'; e.deadT = 0; step(1); assert(ec.rag && !ec.rag.pin, 'killed in your grip: the ragdoll is let go'); e.state = st; e.deadT = 0; step(2); assert(ec.rag.pin, 'held again'); }
    // THROW: let go while swinging: he flies and bowls over the terrorist in his path
    e.hp = 100; const tgt = sh; tgt.pos = M.addScaled(e.pos, pd.map(v => -v), 3.0); tgt.pos[1] = e.pos[1]; tgt.stun = 0; tgt.hp = 100; const thp = tgt.hp;
    for (let k = 1; k <= 4; k++) { pose.L.p = toLocal(M.addScaled(g.hand(g.input.L).pos, pd, -0.12)); step(1); }
    press(SL, 1, false); step(1); assert(!g.grab && e.thrown, 'thrown: ' + JSON.stringify(e.thrown && e.thrown.v));
    step(120); assert(!e.thrown && tgt.hp < thp && tgt.stun > 0 && e.hp < 100, 'he flew into his friend: both down (' + tgt.hp + ', ' + e.hp + ')'); }
  // THE SPLITS: off-hand Y: down into the splits (view drops, legs out sideways) and back up; the next punch is the DEATH PUNCH (kills);
  // untouchable for 15 s; 20 s before the next. (No wrist button any more: the dance starts with the left hand held up.)
  { step(240); const v = g.mission.enemies.find(x => x.alive && x.stun <= 0); v.stun = 0; v.hp = 100; const f2 = M.forward(g.headYaw()); v.pos = [g.p.body[0] + f2[0] * 1.0, g.p.body[1], g.p.body[2] + f2[2] * 1.0];
    assert(!g.cloakBtn || !g.cloakBtn.active, 'no button on his wrist');
    const head0 = g.headWorld()[1]; press(SL, 5); step(1); press(SL, 5, false);
    assert(g.dpArmed === 'any' && g.invulnT > 14.9 && g.dpCool > 19.9, 'Y: the splits - death punch ready, untouchable');
    step(Math.round(72 * 0.5)); const low = g.headWorld()[1];
    const th = g.body.b.thighL.getPositionWorld([0, 0, 0]), ftL = g.body.b.footL.getPositionWorld([0, 0, 0]), ftR = g.body.b.footR.getPositionWorld([0, 0, 0]);
    assert(head0 - low > 0.75 && M.dist(ftL, ftR) > 1.3 && Math.abs(ftL[1] - ftR[1]) < 0.25 && th[1] - g.p.body[1] < 0.45, 'down in the splits: view ' + (head0 - low).toFixed(2) + ' m lower, feet ' + M.dist(ftL, ftR).toFixed(2) + ' m apart, hips ' + (th[1] - g.p.body[1]).toFixed(2) + ' m up');
    step(72 * 1.2); assert(Math.abs(g.headWorld()[1] - head0) < 0.02, 'and back up');
    const hp0 = g.p.hp; g.hurt(40, null, null, true); g.hurt(40); assert(g.p.hp === hp0, 'untouchable: fists and bullets');
    press(SL, 5); step(1); press(SL, 5, false); assert(g.splitT === null || g.splitT === undefined, 'not again for 20 s');
    const vp = [v.pos[0], v.pos[1] + 1.3, v.pos[2]], pv = M.norm([g.headWorld()[0] - vp[0], 0, g.headWorld()[2] - vp[2]]);
    pose.R.p = toLocal(M.addScaled(vp, pv, 0.45)); step(2); press(SR, 1); press(SR, 0); step(1);
    for (let k = 1; k <= 3; k++) { pose.R.p = toLocal(M.addScaled(vp, pv, 0.45 - 0.15 * k)); step(1); }
    press(SR, 1, false); press(SR, 0, false); step(3);
    assert(v.state === 'dead' && v.kv && !g.dpArmed, 'one death punch: dead, sent flying');
    step(72 * 14); assert(!(g.invulnT > 0), 'untouchable for 15 s, then not'); g.hurt(10); assert(g.p.hp < hp0, 'hurt again'); g.p.hp = 100;
    pose.R = { p: [0.2, 1.2, -0.3], q: [0, 0, 0, 1] }; step(2); }
  // DANCE: hold the left hand up in the air for 3 s and the music starts (everyone hears it, the terrorists come looking);
  // dancing heals, standing still doesn't; still for 3 s and the music stops
  { let heardN = 0; const heard0 = g.mission.heard.bind(g.mission); g.mission.heard = (...a) => { heardN++; return heard0(...a); };
    const still = () => { pose.head = { p: [0, 1.7, 0], q: [0, 0, 0, 1] }; pose.L = { p: [-0.2, 1.2, -0.3], q: [0, 0, 0, 1] }; pose.R = { p: [0.2, 1.2, -0.3], q: [0, 0, 0, 1] }; };
    const dance = (sec) => { for (let k = 0; k < 72 * sec; k++) { const t = k / 72, s2 = Math.sin(t * 2 * Math.PI * 2); pose.head = { p: [0, 1.7 + 0.06 * s2, 0], q: [0, 0, 0, 1] }; pose.L = { p: [-0.25 + 0.08 * s2, 1.3 + 0.1 * s2, -0.3], q: [0, 0, 0, 1] }; pose.R = { p: [0.25 - 0.08 * s2, 1.3 - 0.1 * s2, -0.3], q: [0, 0, 0, 1] }; step(1); } };
    g.danceCool = 0; g.p.hp = 50; still(); step(72 * 2); assert(!(g.danceT > 0) && g.p.hp === 50, 'standing still: no music, no healing (' + g.p.hp + ')');
    dance(3); assert(!(g.danceT > 0), 'dancing alone does not start the music (a fist fight would)');
    const up = () => { pose.L = { p: [-0.2, 2.05, -0.1], q: [0, 0, 0, 1] }; };   // left hand up in the air, above the head
    up(); step(72 * 1.5); assert(!(g.danceT > 0) && !g.dpArmed, 'left hand up 1.5 s: not yet');
    up(); step(72 * 1.7); assert(g.danceT > 0 && g.dancers.has('me'), 'left hand up 3 s: the music starts');
    dance(3);
    assert(g.p.hp > 56, 'dancing heals: ' + g.p.hp.toFixed(1)); assert(heardN >= 2, 'the terrorists hear the music (a noise a second): ' + heardN); g.mission.heard = heard0;
    still(); step(72 * 4); assert(!(g.danceT > 0) && !g.dancers.has('me'), 'still for 3 s: the music stops'); g.p.hp = 100; step(2); }
  // NO GUNS: Jean-Claude Dam fights with fists and feet only - no rifle or pistol, ever
  { H0.jcvd.noGuns = NOGUNS; g.gunId = null; step(3);
    assert(g.unarmed() && !g.gunId, 'Jean-Claude Dam: unarmed, no gun out');
    delete H0.jcvd.noGuns; step(2); }
  // every hero can grab: the robot (shotgun in his right hand) takes a terrorist by the collar with his empty left hand
  { const { heroMoves: HM } = await import('../js/game/heroes.js');
    for (const id of Object.keys(H0).filter(x => !H0[x].pair)) assert(H0[id].grab && HM(id).some(r => r[0] === 'HUMAN SHIELD'), id + ' can grab (and his moves say how)');
    g.setHero('t800'); step(30); const e = g.mission.enemies.find(x => x.alive && x.state !== 'dead' && !x.held); e.stun = 0; e.hp = 100;
    const f2 = M.forward(g.headYaw()); e.pos = [g.p.body[0] + f2[0] * 0.8, g.p.body[1], g.p.body[2] + f2[2] * 0.8];
    const ec = [e.pos[0], e.pos[1] + 1.3, e.pos[2]], pd2 = M.norm([g.headWorld()[0] - ec[0], 0, g.headWorld()[2] - ec[2]]);
    pose.L = { p: toLocal(M.addScaled(ec, pd2, 0.2)), q: [0, 0, 0, 1] }; step(2); press(SL, 1); step(3);
    assert(g.grab && g.grab.id === e.id, 'GP-T800 grabs him too');
    press(SL, 1, false); step(3); assert(!g.grab, 'and lets go'); pose.L = { p: [-0.2, 1.2, -0.3], q: [0, 0, 0, 1] }; g.setHero('jcvd'); step(3); }
  // BLOCK: a terrorist within arm's reach winds up and punches (15); a forearm across your face takes it, and that arm then
  // can't block for 5 s (the other one still can)
  { const got = [], tp = g.takePunch.bind(g); g.takePunch = (dmg, from, push) => { const hp0 = g.p.hp, b = tp(dmg, from, push); got.push({ b, lost: hp0 - g.p.hp, L: g.blockCool.L, R: g.blockCool.R }); return b; };
    const e = g.mission.enemies.find(x => x.alive && x.state !== 'dead' && !x.held); e.stun = 0; e.hp = 100; e.state = 'alert'; e.react = 0; e.blind = false; e.accuracy = 0; e.meleeCool = 0;
    const f2 = M.forward(g.headYaw()); e.pos = [g.p.body[0] + f2[0] * 0.75, g.p.body[1], g.p.body[2] + f2[2] * 0.75];
    const down = () => { pose.L = { p: [-0.25, 1.0, -0.1], q: [0, 0, 0, 1] }; pose.R = { p: [0.25, 1.0, -0.1], q: [0, 0, 0, 1] }; };
    const guard = sd => { pose[sd] = { p: [sd === 'L' ? -0.05 : 0.05, 1.62, -0.25], q: [0, 0, 0, 1] }; };
    const nextPunch = () => { const n = got.length; for (let k = 0; k < 72 * 4 && got.length === n; k++) { e.pos = [g.p.body[0] + f2[0] * 0.75, g.p.body[1], g.p.body[2] + f2[2] * 0.75]; step(1); } return got[n]; };
    g.p.hp = 100; down(); step(2); let r = nextPunch();
    assert(r && !r.b && r.lost === 15, 'guard down: the punch lands (' + JSON.stringify(r) + ')');
    g.p.hp = 100; guard('L'); step(2); r = nextPunch();
    assert(r && r.b && r.lost === 0 && r.L > 4.5, 'left forearm up: blocked, the left arm cools down (' + JSON.stringify(r) + ')');
    r = nextPunch(); assert(r && !r.b && r.lost === 15, 'the same arm again within 5 s: no block (' + JSON.stringify(r) + ')');
    guard('R'); step(2); r = nextPunch(); assert(r && r.b && r.R > 4.5, 'the other arm still blocks');
    const sn = g.mission.snapshot(); assert(sn.en[e.id].length >= 12, 'the wind-up goes out in the snapshot');
    g.takePunch = tp; down(); g.p.hp = 100; e.pos = [e.pos[0] + 30, e.pos[1], e.pos[2]]; e.state = 'idle'; step(2); }
}
const c = g.mission.charges[1], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sx = c.pos[0] + fx * 0.55, sz = c.pos[2] + fz * 0.55; g.p.yaw = Math.atan2(fx, fz); g.p.body = g.world.move([sx, g.world.ground(sx, sz, c.pos[1] - 0.8), sz], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig();
g.mission.enemies.forEach(e => g.mission.hitEnemy(e.id, 'head', 999, 'me'));
pose.L.p = toLocal(c.pos); step(1); press(SL, 1); step(72 * 3.3); press(SL, 1, false); step(2);
assert(!g.mission.charges[1].armed, 'grip disarms the charge');
// pause with the left menu button
press(SL, 6); step(1); press(SL, 6, false); step(1); assert(g.paused && g.menu.visible, 'menu button pauses');
{ // pause menu > MAP & OBJECTIVES: the plan, the objectives with what's done, beside the menu; resume closes it
  assert(g.menu.items.some(it => it.id === 'map'), 'the pause menu has MAP & OBJECTIVES'); g.pick({ id: 'map' }); step(1);
  const d = g.mapData(); assert(g.mapBoard.visible && d.boxes.length > 20 && d.objectives.length >= 3 && d.charges.length === g.mission.charges.length, 'the map shows the level, its targets and the objectives: ' + d.objectives.map(o => o.text).join(' | '));
}

// ---- the gun aims along the controller's pointing ray, not its grip space (as You Can't Hide). On Quest the grip space is pitched
// steeply up from the ray: following it pointed the gun at the sky while the hand was held naturally.
{
  const getPose0 = engine.xr.frame.getPose, up45 = M.qaxis([1, 0, 0], 0.8);
  SR.gripSpace = { h: 'R', grip: true }; SL.gripSpace = { h: 'L', grip: true };
  engine.xr.frame.getPose = sp => { const t = tf(pose[sp.h]); if (sp.grip) { const q = M.qmul([t.transform.orientation.x, t.transform.orientation.y, t.transform.orientation.z, t.transform.orientation.w], up45); t.transform.orientation = { x: q[0], y: q[1], z: q[2], w: q[3] }; t.transform.position = { x: t.transform.position.x, y: t.transform.position.y - 0.03, z: t.transform.position.z + 0.02 }; } return t; };
  pose.R = { p: [0.16, 1.38, -0.28], q: [0, 0, 0, 1] }; step(2);
  const ray = M.qrot(pose.R.q, [0, 0, -1]), handF = M.qrot(g.input.R.quat, [0, 0, -1]);
  assert(M.dot(ray, handF) > 0.999, 'hand rotation comes from the pointing ray');
  assert(Math.abs(g.input.R.pos[1] - (1.38 - 0.03 + g.input.floorOffset)) < 1e-6 || Math.abs(g.input.R.pos[2] - (-0.28 + 0.02)) < 1e-6, 'hand position comes from the grip');
  engine.xr.frame.getPose = getPose0; SR.gripSpace = { h: 'R' }; SL.gripSpace = { h: 'L' }; step(1);
}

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
  // holding the rifle two-handed (arm stretching back on, as in play)
  g.body.stretchArms = true;
  pose.R = { p: [0.16, 1.38, -0.28], q: [0, 0, 0, 1] }; pose.L = { p: [0.02, 1.4, -0.62], q: [0, 0, 0, 1] }; press(SL, 1); step(40);
  assert(g.support, 'support hand on the handguard');
  // each hand: knuckles where You Can't Hide puts them round the controller, knuckles forward and a little down, back of the hand out and up
  for (const sd of ['L', 'R']) {
    const h = g.hand(g.input[sd]), sx = sd === 'R' ? 1 : -1, f1 = M.qrot(h.quat, M.norm([0, -0.25, -1])), b1 = M.qrot(h.quat, M.norm([sx * 0.85, 0.5, -0.1])), fr = g.body.handFrame(sd);
    assert(M.dist(g.body.fingers[sd].middle[0].getPositionWorld([0, 0, 0]), M.add(h.pos, M.qrot(h.quat, [sx * 0.018, -0.012, -0.01]))) < 0.05, sd + ' knuckles round the controller');
    assert(M.dot(fr.fwd, f1) > 0.85, sd + ' knuckles point along the controller: ' + M.dot(fr.fwd, f1).toFixed(2));
    assert(M.dot(fr.palm, b1) < -0.6, sd + ' back of the hand out and up: ' + M.dot(fr.palm, b1).toFixed(2));
    const S0 = g.body.b['up' + sd].getPositionWorld([0, 0, 0]), E = g.body.b['fore' + sd].getPositionWorld([0, 0, 0]), W = g.body.b['hand' + sd].getPositionWorld([0, 0, 0]);
    assert(E[1] < (S0[1] + W[1]) / 2, sd + ' elbow hangs below the shoulder-to-wrist line');
  }
  // fingers: wrapped round the grips but never folded past what a finger does
  const bends = sd => { const P = o => o.getPositionWorld([0, 0, 0]), f = g.body.handFrame(sd), out = [];
    for (const fn of ['index', 'middle', 'ring', 'pinky']) { const ch = g.body.fingers[sd][fn]; if (!ch) continue; let prev = f.fwd;
      for (let i = 0; i < 3; i++) { const d = M.norm(M.sub(P(ch[i + 1]), P(ch[i]))); out.push(Math.acos(Math.max(-1, Math.min(1, M.dot(prev, d)))) * 180 / Math.PI); prev = d; } } return out; };
  for (const sd of ['L', 'R']) { const b = bends(sd); assert(Math.max(...b) < 100, sd + ' finger joint bent ' + Math.max(...b).toFixed(0) + ' deg'); assert(b.filter(x => x > 45).length >= 6, sd + ' hand wraps the grip'); }
  // arms out straight with the rifle: both hands stay on it (the arms stretch as far as they must, You Can't Hide)
  { const keepR = pose.R, keepL = pose.L; pose.R = { p: [0.16, 1.4, -0.62], q: [0, 0, 0, 1] }; pose.L = { p: [0.03, 1.42, -1.0], q: [0, 0, 0, 1] }; step(30);
    for (const sd of ['L', 'R']) { const h = g.hand(g.input[sd]), sx = sd === 'R' ? 1 : -1;
      const gap = M.dist(g.body.fingers[sd].middle[0].getPositionWorld([0, 0, 0]), M.add(h.pos, M.qrot(h.quat, [sx * 0.018, -0.012, -0.01])));
      assert(gap < 0.03, sd + ' hand stays on the rifle with the arms out: ' + gap.toFixed(3) + ' m off'); }
    pose.R = keepR; pose.L = keepL; step(30); }
  press(SL, 1, false); step(40);
  assert(Math.max(...bends('L')) < 40, 'a free hand opens (fingers splay a little): ' + Math.max(...bends('L')).toFixed(0) + ' deg');
  g.body.stretchArms = true; step(2);
  console.log('arms ok: drift', worst.toFixed(2), 'deg, hands on their controllers');
}
// either hand draws either gun from its holster (no gun-hand setting)
{
  g.gunId = 'rifle'; g.gunSide = 'R'; g.support = false; step(2);
  pose.R = { p: [0.3, 1.1, 0.2], q: [0, 0, 0, 1] }; press(SR, 1); step(1); press(SR, 1, false); step(1); assert.equal(g.gunId, null, 'rifle holstered');
  pose.L.p = toLocal(g.holsterPose('rifle').pos); step(1); press(SL, 1); step(1); press(SL, 1, false); step(2);
  assert(g.gunId === 'rifle' && g.gunSide === 'L', 'left hand drew the rifle');
  assert(M.dist(g.gunObj.rifle.getPositionWorld([0, 0, 0]), g.hand(g.input.L).pos) < 0.3, 'the rifle is in the left hand');
  pose.L = { p: [-0.4, 1.1, 0.2], q: [0, 0, 0, 1] }; step(1); press(SL, 1); step(1); press(SL, 1, false); step(1); assert.equal(g.gunId, null, 'left hand holsters it');
  pose.R.p = toLocal(g.holsterPose('pistol').pos); step(1); press(SR, 1); step(1); press(SR, 1, false); step(2);
  assert(g.gunId === 'pistol' && g.gunSide === 'R', 'right hand drew the pistol');
}
// your own legs step as you move (You Can't Hide's gait) and stand on the ground
{
  const st = g.L.start[0]; g.p.body = st.slice(); g.p.feet = st.slice(); g.p.yaw = 0; g.placeRig(); pose.head = { p: [0, 1.7, 0], q: [0, 0, 0, 1] }; step(150);   // let the body finish turning from earlier steps
  const foot = sd => g.body.b['foot' + sd].getPositionWorld([0, 0, 0]), fwd = M.forward(g.body.yaw);
  let mn = 1e9, mx = -1e9, lowest = 1e9, highest = -1e9;
  SL.gamepad.axes[3] = -1; for (let k = 0; k < 150; k++) { step(1); const d = M.dot(M.sub(foot('L'), foot('R')), fwd); mn = Math.min(mn, d); mx = Math.max(mx, d); for (const sd of ['L', 'R']) { const y = foot(sd)[1] - g.p.feet[1]; lowest = Math.min(lowest, y); highest = Math.max(highest, y); } }
  SL.gamepad.axes[3] = 0;
  assert(mx > 0.12 && mn < -0.12, 'the feet take turns in front: ' + mn.toFixed(2) + '..' + mx.toFixed(2));
  assert(lowest > -0.05 && highest < 0.35, 'feet stay on the ground while stepping: ' + lowest.toFixed(2) + '..' + highest.toFixed(2));
  // the clips (anim.js): loaded, deaths picked by where the shot came from, mirrored left deaths
  { assert(Character.ANIM && Character.ANIM.sets.walk && Character.ANIM.sets.run && Character.ANIM.sets.crouch, 'the Pro Rifle Pack clips are loaded');
    const { deathKind } = await import('../js/game/anim.js'), S = Character.ANIM;
    assert.equal(deathKind([0, 0, 0], 0, [0, 0, -5], false), 0, 'shot from in front (yaw 0 faces -Z)'); assert.equal(deathKind([0, 0, 0], 0, [0, 0, 5], true), 5, 'from behind, in the head');
    assert.equal(deathKind([0, 0, 0], 0, [5, 0, 0], false), 2, 'from his right (+X)'); assert.equal(deathKind([0, 0, 0], 0, [-5, 0, 0], false), 3, 'from his left');
    const R = S.death(2, 1.5), L = S.death(3, 1.5); assert(Math.abs(R[0] + L[0]) < 1e-6 && Math.abs(R[2] - L[2]) < 1e-6, 'a death from the left is the right one mirrored');
    const st = {}; let F; for (let k = 0; k < 60; k++) F = S.locomotion(st, 1 / 60, [0, 1.3], 0); assert(st.u > 0, 'walking advances the cycle'); assert(F.every(Number.isFinite), 'a finite pose'); }
  g.body.gait.idle = 0;   // the idle weight shift (a slow sway, You Can't Hide's) starts from zero, so this measures the stance
  step(90); const gap = Math.abs(M.dot(M.sub(foot('L'), foot('R')), fwd));
  assert(gap < (Character.ANIM ? 0.45 : 0.15), 'standing still, the feet come together (the clips: a rifleman\'s staggered stance): ' + gap.toFixed(2));
}
// BODY FIT moves your own body under the headset
{ step(2); const y0 = g.body.root.getPositionWorld([0, 0, 0])[1]; g.fitStep('up'); g.fitStep('up'); step(2);
  assert(Math.abs(g.body.root.getPositionWorld([0, 0, 0])[1] - y0 - 0.04) < 0.005, 'body up 4 cm'); g.fitStep('reset'); step(1); }
// Neo: his rig works as your own body (hands at the controllers, fingers found), and he flies for about 10 s, then falls; bullet time on his wrist
{
  assert(g.setHero('neo') && g.heroId === 'neo' && g.body && g.body.kind === 'neo' && g.body.ok, 'became Neo with his own rig');
  assert(g.body.Y && g.body.Y.L.fingers.length === 4 && g.body.Y.R.thumb.length === 3, 'his fingers and thumbs are rigged');
  pose.R = { p: [0.16, 1.38, -0.28], q: [0, 0, 0, 1] }; pose.L = { p: [-0.2, 1.3, -0.35], q: [0, 0, 0, 1] }; step(20);
  for (const sd of ['L', 'R']) { const h = g.hand(g.input[sd]), sx = sd === 'R' ? 1 : -1;
    const gap = M.dist(g.body.fingers[sd].middle[0].getPositionWorld([0, 0, 0]), M.add(h.pos, M.qrot(h.quat, [sx * 0.018, -0.012, -0.01])));
    assert(gap < 0.05, 'Neo\'s ' + sd + ' knuckles at the controller: ' + gap.toFixed(3) + ' m'); }
  const y0 = g.headWorld()[1]; SL.gamepad.axes[3] = 0; press(SR, 5); step(72);
  assert(g.abil.flying && g.p.air > 0.3 && g.headWorld()[1] > y0 + 0.3, 'holding B he lifts off: ' + g.p.air.toFixed(2) + ' m, flying ' + g.abil.flying + ', head ' + (g.headWorld()[1] - y0).toFixed(2));
  pose.head = { p: [0, 1.7, 0], q: M.qaxis([1, 0, 0], 0.6) }; SL.gamepad.axes[3] = -1; const a1 = g.p.air; step(36); assert(g.p.air > a1 + 0.3, 'looking up and pushing the stick, he climbs');
  pose.head = { p: [0, 1.7, 0], q: [0, 0, 0, 1] }; SL.gamepad.axes[3] = 0; step(20);
  { // the body flies with him: under his head at its usual height, in the flight pose, feet off the floor
    const hd = g.headWorld(), root = g.body.holder.getPositionWorld([0, 0, 0]), feetY = Math.max(...['L', 'R'].map(sd => g.body.footPos ? g.body.footPos(sd)[1] : root[1]));
    assert(g.p.air > 1 && Math.abs((hd[1] - root[1]) - 1.7) < 0.35, 'his body is up with him: head ' + hd[1].toFixed(2) + ', body ' + root[1].toFixed(2) + ' (ground ' + g.p.body[1].toFixed(2) + ')');
    assert(g.body.flyW > 0.9, 'in the flight pose: ' + (g.body.flyW || 0).toFixed(2)); void feetY;
    // and the others see him there: his body position goes out at flight height, flagged as flying; the host's AI uses it too
    const sent = [], N = g.net, keep = { status: N.status, ws: N.ws, id: N.id, host: N.host }; N.status = 'online'; N.id = N.id || 'me'; N.host = N.id; N.ws = { readyState: 1, send: t => sent.push(JSON.parse(t)) }; g.netT = 1; step(1); Object.assign(N, keep);
    const P = sent.find(m => m.t === 'p'); assert(P && P.fl === 1 && Math.abs(P.b[1] - (g.p.body[1] + g.p.air)) < 0.05, 'sent at ' + (P && P.b[1]) + ' with the flying flag');
  }
  step(72 * 9.5); assert(!g.abil.flying && g.abil.fuel < 0.15, 'the flight runs out after about 10 s');
  assert.equal(g.p.air, 0, 'and he falls back to the ground'); { step(72); const root = g.body.holder.getPositionWorld([0, 0, 0]); assert(g.body.flyW < 0.05 && Math.abs((g.headWorld()[1] - root[1]) - 1.7) < 0.35, 'landed: back in the walking pose under his head (' + g.body.flyW.toFixed(2) + ')'); } step(72 * 2); assert(!g.abil.flying, 'still holding the button: no take-off until a fresh press'); press(SR, 5, false); step(2);
  step(72 * 9); assert(g.abil.fuel > 0.99, 'the meter refills on the ground');
  assert(/FLY/.test(g.abil.label()), 'wrist shows the flight meter');
  { const hp0 = g.p.hp, hurt = n => { const m0 = g.mode; g.mode = 'mission'; g.hurt(n); g.mode = m0; };
    assert(g.stopBtn && !g.abil.stopping, 'a green button on his wrist, bullet time off'); step(1); const sb = g.stopBtn.getPositionWorld([0, 0, 0]); pose.R = { p: toLocal(sb), q: [0, 0, 0, 1] }; step(2); pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; step(2);
    assert(g.abil.stopping, 'touching it starts bullet time'); hurt(30); assert.equal(g.p.hp, hp0, 'in bullet time no bullet hurts him');
    for (let k = 0; k < 72 * 10.2; k++) g.abil.tick(1 / 72); assert(!g.abil.stopping && g.abil.stopCool > 29, 'after 10 s it ends, 30 s to recharge'); hurt(10); assert(g.p.hp < hp0, 'then bullets hurt again'); g.p.hp = hp0;
    assert(g.abil.bars().some(b => b.icon === 'stop' && b.state === 'wait'), 'STOP shows recharging in the strip'); g.abil.stopCool = 0; }
  g.setHero('jcvd'); step(2); assert(g.body.kind === 'hero_jcdam', 'and back to the first hero (the Mixamo ninja)');
}
// every hero: on his pedestal in the dojo, selectable, his rig drives your body (hands at the controllers, fingers rigged), he walks
{
  await g.heroesLoaded; g.enterDojo(); step(3);
  const { HEROES } = await import('../js/game/heroes.js'), { DOJO } = await import('../js/game/levels/dojo.js');
  assert.equal(g.displays.length, DOJO.heroSlots.length, 'a hero on every pedestal: ' + g.displays.length + ' of ' + DOJO.heroSlots.length);
  const report = [];
  for (const D of g.displays) {
    const id = D.slot.id; assert(D.c.ok, id + ' display rig complete');
    // walk up to him and grip him
    const toward = M.norm([D.slot.pos[0] - DOJO.hall.x0, 0, 0]); void toward;
    g.p.body = [D.slot.pos[0] - M.forward(D.slot.yaw)[0] * -1.1, 0, D.slot.pos[2] - M.forward(D.slot.yaw)[2] * -1.1]; g.p.feet = g.p.body.slice(); g.p.yaw = D.slot.yaw + Math.PI; g.placeRig();
    pose.head = { p: [0, 1.7, 0], q: [0, 0, 0, 1] }; step(2);
    if (D.hi) assert(D.c === D.hi && D.hi.visible && (!D.lo || !D.lo.visible), id + ': standing at his pedestal shows the full model');
    assert(g.displays.filter(E => E.hi && E.c === E.hi).length <= 2, 'never more than two full heroes on pedestals');
    const chest = [D.slot.pos[0], 1.55, D.slot.pos[2]]; g.gunId = null; pose.L.p = toLocal(chest); step(1); press(SL, 1); step(1); press(SL, 1, false); step(2);
    if (id !== 'jcvd' || g.heroId !== 'jcvd') assert.equal(g.heroId, id, 'gripping ' + id + ' on his pedestal picks him');
    if (id !== 'jcvd') { const bp = g.heroScreen.obj.getPositionWorld([0, 0, 0]), rt = M.right(g.p.yaw), side = M.dot(M.sub(bp, D.slot.pos), rt), lat = M.dist([bp[0], 0, bp[2]], [D.slot.pos[0], 0, D.slot.pos[2]]);
      assert(g.heroScreen.visible && g.heroScreenOn === id && !g.movesBoard.visible && side > 1.2 && lat < 2.0, id + ': (20 Dec) his wall screen beside him, on your right: ' + side.toFixed(2) + ' / ' + lat.toFixed(2)); }
    g.setHero(id); g.gunId = 'rifle'; step(2);
    const b = g.body; assert(b && b.ok, id + ': body rig complete'); assert(b.Y && b.Y.L.fingers.length >= 3 && b.Y.R.thumb.length === 3, id + ': fingers rigged');
    pose.R = { p: [0.16, 1.38, -0.28], q: [0, 0, 0, 1] }; pose.L = { p: [-0.2, 1.3, -0.35], q: [0, 0, 0, 1] }; step(20);
    let worst = 0; for (const sd of ['L', 'R']) { const h = g.hand(g.input[sd]), sx = sd === 'R' ? 1 : -1;
      worst = Math.max(worst, M.dist(b.fingers[sd].middle[0].getPositionWorld([0, 0, 0]), M.add(h.pos, M.qrot(h.quat, [sx * 0.018, -0.012, -0.01])))); }
    assert(worst < 0.06, id + ': knuckles at the controllers (' + worst.toFixed(3) + ' m)');
    const foot = sd => b.b['foot' + sd].getPositionWorld([0, 0, 0]); let mn = 1e9, mx = -1e9; const fwd = M.forward(b.yaw);
    SL.gamepad.axes[3] = -1; for (let k = 0; k < 90; k++) { step(1); const d = M.dot(M.sub(foot('L'), foot('R')), M.forward(b.yaw)); mn = Math.min(mn, d); mx = Math.max(mx, d); } SL.gamepad.axes[3] = 0; void fwd;
    assert(mx - mn > 0.2, id + ': his legs step when he walks (' + (mx - mn).toFixed(2) + ' m)');
    report.push(id);
  }
  console.log('heroes ok:', report.join(' '));
  g.setHero('jcvd'); step(2);
}
// Rambo's long gun is the machine gun: 150 rounds, no reloading, full auto from the start, both hands on it (grip and the handguard)
{
  const { MG, PISTOL: PISTOLSPEC } = await import('../js/game/wle/chars.js');
  g.setHero('rambo'); step(2);
  assert.equal(g.gunSpec('rifle'), MG, 'Rambo carries the machine gun'); assert.equal(g.guns.rifle.def.name, 'DIESEL MG'); assert.equal(g.guns.rifle.rounds, 150, '150 rounds'); assert.equal(g.guns.rifle.mode, 'auto', 'full auto from the start');
  { const G = g.guns.rifle; assert(!G.ejectMag() && !G.quickReload() && G.rounds === 150, 'no reloading'); let n = 0; for (let k = 0; k < 2000 && G.rounds; k++) n += G.trigger(true, 1 / 72); G.trigger(false, 0); assert.equal(n, 150, 'all 150 on one held trigger'); G.reset(); }
  { const G = g.guns.rifle; for (let k = 0; k < 2000 && G.rounds; k++) G.trigger(true, 1 / 72); G.trigger(false, 0); assert(G.rounds === 0, 'empty'); const m0 = g.mode; g.mode = 'mission'; g.onEvent({ t: 'kill', e: 0, by: g.net.id || 'me' }); g.mode = m0;
    assert(G.rounds === 10 && G.trigger(true, 0.2) === 1, 'a kill feeds ten rounds back into the empty belt: ' + G.rounds); G.trigger(false, 0); G.addRounds(500); assert.equal(G.rounds, 150, 'never more than 150'); G.reset(); }
  g.gunId = 'rifle';
  pose.R = { p: [0.16, 1.38, -0.28], q: [0, 0, 0, 1] }; step(2);
  const fore = gunPoint(g.gunObj.rifle, MG.fore); pose.L = { p: toLocal(fore), q: [0, 0, 0, 1] }; press(SL, 1); step(20);
  assert(g.support, 'the support hand takes the handguard');
  for (const sd of ['L', 'R']) { const h = g.hand(g.input[sd]), sx = sd === 'R' ? 1 : -1;
    const gap = M.dist(g.body.fingers[sd].middle[0].getPositionWorld([0, 0, 0]), M.add(h.pos, M.qrot(h.quat, [sx * 0.018, -0.012, -0.01])));
    assert(gap < 0.06, 'Rambo\'s ' + sd + ' hand on the machine gun (' + gap.toFixed(3) + ' m)'); }
  const m0 = g.guns.rifle.mag; g.guns.rifle.mode = 'auto'; press(SR, 0); step(36); press(SR, 0, false); step(2);
  assert(m0 - g.guns.rifle.mag >= 3, 'holding the trigger, it fires full auto (' + (m0 - g.guns.rifle.mag) + ' rounds)');
  press(SL, 1, false);
  // his sidearm is the knife: drawn, the blade driven into a dummy lands a stab (one stab kills a terrorist), no shot, no magazine
  const { KNIFE } = await import('../js/game/wle/chars.js');
  assert.equal(g.sideSpec(), KNIFE, 'Rambo carries the knife'); g.support = false; g.gunId = 'pistol'; step(2);
  // held as in Jordan's headset photo (23 Dec): the blade straight up, the handle inside the closed fingers, the thumb over them; either hand
  for (const sd of ['R', 'L']) { const m = sd === 'R' ? 1 : -1; g.gunSide = sd; const keep = pose[sd]; pose[sd] = { p: [m * 0.1, 1.4, -0.45], q: M.qmul(M.qmul(M.qaxis([0, 1, 0], m * 0.227), M.qaxis([1, 0, 0], 0.397)), M.qaxis([0, 0, 1], m * 0.28)) }; step(40);
    const kn = g.gunObj.pistol, kq = kn.getRotationWorld([0, 0, 0, 1]), up = M.qrot(kq, [0, 0, -1]), hp = kn.getPositionWorld([0, 0, 0]), F = g.body.fingers[sd], P = o => o.getPositionWorld([0, 0, 0]);
    assert(up[1] > 0.98, sd + ' knife straight up: ' + up.map(v => v.toFixed(2)));
    for (const f of ['index', 'middle', 'ring']) { const off = P(F[f][2]).map((v, i) => v - hp[i]), al = M.dot(off, up), d = Math.hypot(...off.map((v, i) => v - up[i] * al)); assert(d < 0.05, sd + ' ' + f + ' round the handle: ' + d.toFixed(3)); }
    assert(M.dist(P(F.thumb[3]), P(F.index[2])) < 0.045, sd + ' thumb over the fingers: ' + M.dist(P(F.thumb[3]), P(F.index[2])).toFixed(3)); pose[sd] = keep; }
  g.gunSide = 'R'; step(5);
  assert(g.knifeOut, 'knife in hand'); const dm = g.dummies[0]; assert(dm, 'a dummy to stab');
  const at = [dm.pos[0], 1.25, dm.pos[2]], from = M.add(at, [0, 0, 0.75]), yawTo = Math.atan2(-(at[0] - from[0]), -(at[2] - from[2]));
  g.p.feet = [from[0], 0, from[2] + 0.35]; g.p.body = g.p.feet.slice(); g.p.yaw = 0; g.placeRig();
  const q = M.qaxis([0, 1, 0], yawTo); pose.R = { p: toLocal(from), q }; step(3);
  const m1 = g.guns.pistol.mag; press(SR, 0);
  for (let k = 0; k <= 12 && !(g.abil.stabCool > 0); k++) { pose.R = { p: toLocal(M.add(from, M.scale(M.sub(at, from), k / 10))), q }; step(1); }
  press(SR, 0, false);
  assert(g.abil.stabCool > 0, 'the knife stab lands on the dummy'); assert.equal(g.guns.pistol.mag, m1, 'the knife fires nothing');
  { const { gunPoint } = await import('../js/game/wle/chars.js'), h = g.gunObj.pistol.getPositionWorld([0, 0, 0]), tip = gunPoint(g.gunObj.pistol, KNIFE.tip); assert(Math.abs(M.dist(h, tip) - 0.44) < 0.01, 'the big blade');
    // point blank: the point already past him, the middle of the blade in him
    step(60); const near = M.add(at, [0, 0, 0.3]), down = M.qmul(q, M.qaxis([1, 0, 0], -1.13)); pose.R = { p: toLocal(near), q: down }; step(3); g.abil.stabCool = 0;
    for (let k = 0; k <= 8 && !(g.abil.stabCool > 0); k++) { pose.R = { p: toLocal(M.add(near, [0, 0, -0.03 * k])), q: down }; step(1); } assert(g.abil.stabCool > 0, 'a stab point blank lands too'); }
  g.gunId = null; g.setHero('jcvd'); step(2); assert.equal(g.sideSpec(), PISTOLSPEC, 'the others carry the pistol');
  assert.equal(g.gunSpec('rifle').file, 'assets/models/rifle.glb', 'back to the M4 for the others');
}
// CASTOR TRAYS: unarmed, 50 health; the purple left-wrist button turns him into a random hero for 20 s (their guns, his health),
// then back, then 20 s to recharge
{
  g.setHero('noir'); g.gunId = null; step(3);
  assert(g.hero.dual && g.maxHp === 50 && g.p.hp === 50 && !g.gunObj.rifle.active, 'Castor: no long gun, 50 health');
  { const mag = g.rifleMagNode, o0 = Object.getPrototypeOf(mag), d = Object.getOwnPropertyDescriptor(o0, 'active') || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(o0), 'active'); let flips = 0;
    Object.defineProperty(mag, 'active', { get() { return d.get.call(this); }, set(v) { if (d.get.call(this) !== v) flips++; d.set.call(this, v); }, configurable: true });
    step(30); delete mag.active; assert.equal(flips, 0, 'nothing switched off and on every frame (the hidden rifle\'s magazine was: 25 fps)'); }
  // two gold pistols, one on each hip: each hand draws its own, fires it with its own trigger, and holstering refills it
  { const { DEAGLE } = await import('../js/game/wle/chars.js'); assert.equal(g.sideSpec(), DEAGLE, 'his sidearm is the gold Desert Eagle'); assert(g.dual && g.dual.obj.active && !g.dual.out, 'the second one sits on his other hip');
    const lh = g.dualHolster().pos, rh = g.holsterPose('pistol').pos; assert(M.dist(lh, rh) > 0.35, 'on opposite hips: ' + M.dist(lh, rh).toFixed(2));
    pose.R.p = toLocal(rh); step(1); press(SR, 1); step(1); press(SR, 1, false); step(1); assert.equal(g.gunId, 'pistol', 'right hand draws the right one');
    pose.L.p = toLocal(lh); step(1); press(SL, 1); step(1); press(SL, 1, false); step(1); assert(g.dual.out, 'left hand draws the left one');
    pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; pose.L = { p: [-0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; step(2);
    assert(M.dist(g.dual.obj.getPositionWorld([0, 0, 0]), g.hand(g.input.L).pos) < 0.05, 'the left pistol is in the left hand');
    const r0 = g.dual.G.rounds, m0 = g.guns.pistol.rounds; assert.equal(r0, 7, '7 rounds each');
    press(SL, 0); step(1); press(SL, 0, false); step(30); assert.equal(g.dual.G.rounds, r0 - 1, 'the left trigger fires the left pistol'); assert.equal(g.guns.pistol.rounds, m0, '...not the right one'); assert(!g.kickArm && !g.kickLand, 'and is no kick');
    press(SR, 0); step(1); press(SR, 0, false); step(30); assert.equal(g.guns.pistol.rounds, m0 - 1, 'the right trigger fires the right one');
    press(SL, 1); step(1); press(SL, 1, false); step(1); assert(!g.dual.out && g.dual.G.rounds === 7, 'holstered: back on the hip, full again');
    press(SR, 1); step(1); press(SR, 1, false); step(1); assert(!g.gunId && g.guns.pistol.rounds === 7, 'the right one too');
    assert(/GOLD PISTOLS/.test(JSON.stringify((await import('../js/game/heroes.js')).heroMoves('noir'))), 'his moves board explains the pistols'); }
  pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; pose.L = { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1] }; step(3);
  const bp = g.morphBtn.getPositionWorld([0, 0, 0]); pose.R = { p: toLocal(bp), q: [0, 0, 0, 1] }; step(2); pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; step(2);
  assert(g.morphFrom === 'noir' && g.heroId !== 'noir' && g.maxHp === 50 && g.p.hp <= 50, 'the wrist button turns him into ' + g.heroId + ', still on 50 health');
  step(72 * 21); assert(g.heroId === 'noir' && !g.morphFrom && g.morphCool > 18, 'after 20 s he is himself again, recharging');
  g.setHero('jcvd'); step(2);
}
// GP-T800: a pump shotgun only (no pistol); bullets don't hurt him but his power runs down, kills add 10 s; the Predator's run (walking burns power 2x, running 4x)
{
  const { SHOTGUN } = await import('../js/game/wle/chars.js');
  g.setHero('t800'); step(2);
  assert.equal(g.gunSpec('rifle'), SHOTGUN, 'GP-T800 carries the shotgun'); assert(g.hero.sidearm === 'none' && !g.gunObj.pistol.active, 'and no pistol');
  assert.equal(g.hero.sprint.time, 10, 'the Predator\'s 10 s run');
  const G = g.guns.rifle; assert.equal(G.rounds, 2, 'two shells'); assert(!G.ejectMag(), 'no magazine to drop');
  let n = 0; for (let k = 0; k < 200; k++) { n += G.trigger(k % 20 < 2, 1 / 72); } assert.equal(n, 2, 'two shots, then empty'); assert(G.pumpReload() && G.rounds === 2 && G.spare === 9, 'a pump reloads both shells (one of 10 reloads)');
  await g.enterMission(1); step(2);
  assert(g.power > 299.5 && g.power <= 300, 'power starts at 5 minutes'); const hp0 = g.p.hp; g.hurt(40); assert(g.p.hp === hp0, 'bullets don\'t hurt him');
  const sun0 = g.sunToward; g.sunToward = null;   // (in the shade for these)
  step(72 * 2); assert(g.power < 298.5 && g.power > 297, 'power runs down: ' + g.power.toFixed(1));
  { const q0 = g.power; for (let k = 0; k < 72; k++) { g.p.feet = M.add(g.p.feet, [0, 0, -1.5 / 72]); step(1); } assert(q0 - g.power > 1.8 && q0 - g.power < 2.2, 'walking burns power twice as fast: ' + (q0 - g.power).toFixed(2));
    SL.gamepad.axes[3] = -1; step(2); press(SL, 3); step(1); press(SL, 3, false); step(2); const r0 = g.power; step(72); assert(g.abil.sprinting, 'running'); SL.gamepad.axes[3] = 0; step(2); assert(r0 - g.power > 3.6 && r0 - g.power < 4.4, 'running burns 4x: ' + (r0 - g.power).toFixed(2)); }
  const p0 = g.power; g.onEvent({ t: 'kill', e: 0, by: g.net.id || 'me' }); assert(Math.abs(g.power - p0 - 30) < 0.1, 'a kill buys 30 s (18 Dec)');
  // standing still in the sun he charges: 20 s for every 5 s (not while moving, not under cover, not at night: sunToward null)
  { g.sunToward = [0, 1, 0]; g.sunT = 0; g.power = 200; step(72 * 5 + 40); const lit = g.inSun(); console.log('t800 in the sun', lit, g.power.toFixed(1));
    if (lit) assert(g.power > 215 && g.power < 222, 'charging in the sun: ' + g.power.toFixed(1)); else assert(g.power < 200, 'under cover: no charge');
    g.power = 200; for (let k = 0; k < 72; k++) { g.p.feet = M.add(g.p.feet, [0, 0, 1.5 / 72]); step(1); } assert(g.power < 200, 'moving: no charge');
    g.sunToward = null; g.power = 200; step(72); assert(g.power < 200, 'no sun: no charge'); g.sunToward = sun0; }
  // one shot kills within 5 m; at 13 m it barely hurts
  const m = g.mission, live = m.enemies.filter(e => e.alive && e.state !== 'off'), shootFrom = (e, d) => {
    const tgt = [e.pos[0], e.pos[1] + 1.2, e.pos[2]], from = M.add(tgt, [0, 0, d]), obj = g.gunObj.rifle;
    obj.setPositionWorld(M.add(from, [0, -SHOTGUN.muzzle[1], SHOTGUN.muzzle[2]])); obj.setRotationWorld([0, 0, 0, 1]); G.mag = 1; G.chamber = true; g.fireShotgun(obj, SHOTGUN, G); };
  const e1 = live[0]; shootFrom(e1, 4); assert(!e1.alive || e1.hp <= 0, 'one shell at 4 m kills: hp ' + e1.hp);
  const e2 = live[1], h2 = e2.hp; shootFrom(e2, 13); assert(e2.alive && e2.hp > h2 - 45, 'at 13 m the pellets barely hurt: ' + (h2 - e2.hp).toFixed(0));
  step(2); g.sunToward = null; g.power = 0.5; step(72); assert(!g.p.alive, 'out of power: he shuts down');
  g.enterDojo(); g.setHero('jcvd'); step(2);
}
// the Predator: no guns in hand or on the body; tapping a wrist cloaks him; both grips and a trigger fire a dart that drops a
// target; once shot in a mission he bleeds, and a kill heals him and stops it
{
  g.gunId = null; g.setHero('predator'); step(3);
  assert(g.hero.noGuns && !g.gunId && !g.gunObj.rifle.active && !g.gunObj.pistol.active, 'no guns on the Predator');
  assert(g.movesBoard.visible && /CLOAK/.test(g.movesBoard.key) && /DARTS/.test(g.movesBoard.key) && /HEAT VISION/.test(g.movesBoard.key), 'picking him shows his moves and how to do them');
  pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; pose.L = { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1] }; step(3);
  // the right wrist's orange button, touched with the left hand: heat vision for 10 s
  { const hb = g.heatBtn.getPositionWorld([0, 0, 0]); pose.L = { p: toLocal(hb), q: [0, 0, 0, 1] }; step(2);
    assert(g.abil.thermalT > 9 && g.thermalOn, 'the right wrist button turns heat vision on'); pose.L = { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1] }; step(72 * 11);
    assert(!g.thermalOn, 'after 10 s, back to normal vision');
    const sky = () => Array.from(g.engine.scene._clear), sky0 = sky(); assert(sky0[1] > 0.02, 'heat vision off: the level\'s own sky back, not the dark blue: ' + sky0);
    g.abil.thermalT = 10; g.thermalT = 0; step(2); assert(g.thermalOn && sky()[2] === 0.04, 'heat vision on again: dark blue sky');
    g.enterDojo(); g.setHero('predator'); step(3); g.abil.thermalT = 0; step(150); assert(!g.thermalOn && sky().every((v, i) => Math.abs(v - sky0[i]) < 1e-6), 'a new level with heat vision on, then off: that level\'s own sky: ' + sky()); pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; pose.L = { p: [-0.25, 1.2, -0.3], q: [0, 0, 0, 1] }; step(3); }
  // the left wrist's button, touched with the right hand: cloak
  { g.tapCool = 0; const bp = g.cloakBtn.getPositionWorld([0, 0, 0]); pose.R = { p: toLocal(bp), q: [0, 0, 0, 1] }; step(2); assert(g.abil.cloaked, 'the left wrist button cloaks him'); pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; step(2); }
  { const ms = []; const w = o => { for (const m of o.getComponents('mesh')) ms.push(m); o.children.forEach(w); }; w(g.body.root);
    assert(ms.length && ms.every(m => m.material === g.cloakMat), 'cloaked: his own arms and body take the cloak look');
    assert(g.cloakBtn && g.cloakBtn.active && g.cloakBtnM.material === g.cloakBtnMats.on, 'the left wrist button glows cyan while cloaked');
    // the button on the left wrist: touch it with the right hand to drop the cloak, then again (after the recharge) to cloak
    g.tapCool = 0; const bp = g.cloakBtn.getPositionWorld([0, 0, 0]); pose.R = { p: toLocal(bp), q: [0, 0, 0, 1] }; step(2);
    assert(!g.abil.cloaked && ms.every(m => m.material !== g.cloakMat), 'touching the wrist button drops the cloak and his look comes back');
    pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; step(2); }
  // both grips: the red dot shows where he looks; a trigger fires a dart at it (aimed at a range target)
  const tg = g.targets.find(t => !t.mover), tp = tg.o.getPositionWorld([0, 0, 0]); tp[1] += 0.45; tg.up = true; tg.rise = 1;
  g.p.feet = [tp[0], 0, tp[2] + 4]; g.p.body = g.p.feet.slice(); g.p.yaw = 0; g.placeRig(); step(2);
  pose.R = { p: [0.2, 1.3, -0.4], q: [0, 0, 0, 1] }; step(1); aimR(tp); step(1);
  press(SL, 1); press(SR, 1); step(2); assert(g.predDot && g.predDot.active && g.predBeam.active, 'both grips: the laser and its red dot are up');
  { const fo = g.body.b.foreR.getPositionWorld([0, 0, 0]), wr = g.body.b.handR.getPositionWorld([0, 0, 0]), dd = M.norm(M.sub(wr, fo)), dp = M.sub(g.predDot.getPositionWorld([0, 0, 0]), wr), along = M.dot(dp, dd), off = M.len(M.sub(dp, M.scale(dd, along)));
    assert(along > 0.3 && off < 0.06, 'the laser runs along his forearm from the wrist: ' + off.toFixed(3) + ' m off the line'); }
  g.abil.dartCools = {}; press(SR, 0); step(2); press(SR, 0, false); step(2); assert(g.abil.dartsLeftOn('R') === 3 && g.abil.dartsLeftOn('L') === 4 && !g.abil.cloaked, 'the right trigger fires a right-arm dart (3 left, the left arm still 4) and drops the cloak');
  for (let k = 0; k < 3; k++) { g.abil.dartCools = {}; press(SR, 0); step(1); press(SR, 0, false); step(1); }
  assert(g.abil.dartsLeftOn('R') === 0 && g.abil.reloadOn('R') > 39 && !g.abil.dart('R') && g.abil.dart('L'), '4 darts on the right arm, then it reloads (the left arm still fires)'); g.abil.dartCools = {}; step(72 * 41); assert(g.abil.dartsLeftOn('R') === 4, '40 s later, 4 darts again');
  press(SL, 1, false); press(SR, 1, false); step(2); assert(!g.predDot.active, 'let go: no dot');
  pose.head.q = [0, 0, 0, 1];
  { // thermal vision: the pedestal heroes and his own arms glow hot, the dojo turns blue; back to normal as anyone else
    g.abil.thermalT = 10; g.thermalT = 0; step(2); const hot = g.displays.find(D => D.c).c; let any = false; const w = o => { for (const m of o.getComponents('mesh')) if (m.material === g.hotMat) any = true; o.children.forEach(w); }; w(hot.root);
    assert(g.thermalOn && any, 'thermal: the heroes on their pedestals glow'); const [mt] = g.thermalSaved.keys(); assert(mt && mt.params.diffuseColor[2] > mt.params.diffuseColor[0] * 3, 'and the rest turns blue');
    g.setHero('jcvd'); step(2); any = false; w(hot.root); assert(!g.thermalOn && !any && g.thermalSaved.size === 0, 'switching hero puts the colours back'); g.setHero('predator'); step(150);
  }
  // bleeding and healing (on a mission)
  await g.enterMission(4); step(2);
  g.hurt(10); assert(g.bleeding, 'shot: he bleeds'); const hp0 = g.p.hp; step(72 * 3); assert(g.p.hp < hp0 - 5, 'losing about 2 HP a second: ' + hp0.toFixed(0) + ' -> ' + g.p.hp.toFixed(0));
  g.p.hp = 40; const hp1 = g.p.hp; g.onEvent({ t: 'kill', e: 0, by: g.net.id || 'me' }); assert(!g.bleeding && Math.abs(g.p.hp - hp1 - 5) < 0.5, 'a kill heals 5 and stops the bleeding');
  { // a real dart kill heals too: darts into a terrorist until he drops
    const m = g.mission, i = m.enemies.findIndex(e => e.alive && e.state !== 'off'), e = m.enemies[i]; g.p.hp = 40; g.bleeding = true;
    for (let k = 0; k < 6 && e.alive; k++) { const tgt = [e.pos[0], e.pos[1] + 1.2, e.pos[2]], from = M.add(tgt, [0, 0.3, 2]); g.abil.dartCools = {}; g.abil.dartReload = {}; g.fireDart(from, M.norm(M.sub(tgt, from))); step(1); }
    step(2); assert(!e.alive || e.state === 'dead', 'darts drop the terrorist'); assert(g.p.hp >= 44 && !g.bleeding, 'a dart kill heals 5 and stops the bleeding: hp ' + g.p.hp.toFixed(0));
  }
  g.enterDojo(); g.setHero('jcvd'); step(2);
}
// WEST PIPES: a sword on his back (drawn over the shoulder; two slashes kill; swung across a bullet's path it stops it), an SMG on
// his hip (50 rounds, full auto), starts with 100 health and heals 2 every 10 s up to 200
{
  const { SWORD, SMG } = await import('../js/game/wle/chars.js');
  g.setHero('blade'); g.gunId = null; step(3);
  assert(g.hero.name === 'WEST PIPES' && g.maxHp === 200 && g.p.hp === 100 && g.longSpec() === SWORD && g.sideSpec() === SMG && !g.dual, 'West Pipes: sword, SMG, starts at 100 health of 200');
  assert(g.guns.pistol.def.name === 'SMG' && g.guns.pistol.def.magSize === 50 && g.guns.pistol.auto, 'the SMG: 50-round magazines, full auto, on the hip');
  // the sword hangs on his back: hilt over the gun-side shoulder, blade down
  const hp = g.holsterPose('rifle'), head = g.headWorld(); assert(hp.pos[1] > head[1] - 0.3 && hp.pos[1] < head[1], 'the hilt sits at the shoulder, under the eyes');
  const down = M.qrot(hp.quat, [0, 0, -1]); assert(down[1] < -0.8, 'the blade hangs down the back (' + down[1].toFixed(2) + ')');
  pose.R = { p: toLocal(hp.pos), q: [0, 0, 0, 1] }; step(1); assert.equal(g.zoneG, 'rifle', 'reaching over the shoulder lights the sword'); press(SR, 1); step(2); press(SR, 1, false); step(1);
  assert(g.swordOut && g.gunObj.rifle.active, 'drawn: the sword in hand');
  const r0 = g.guns.rifle.rounds; press(SR, 0); step(10); press(SR, 0, false); step(1); assert.equal(g.guns.rifle.rounds, r0, 'the trigger fires nothing with the sword');
  // a swing across a dummy: the edge cuts it
  const dm = g.dummies[0]; g.p.feet = [dm.pos[0], 0, dm.pos[2] + 0.4];   // the blade stands up out of the fist: close in g.p.body = g.p.feet.slice(); g.p.yaw = 0; g.placeRig();
  pose.head = { p: [0, 1.7, 0], q: [0, 0, 0, 1] }; pose.R = { p: [-0.6, 1.0, -0.3], q: [0, 0, 0, 1] }; step(3);
  { const up = M.qrot(g.gunObj.rifle.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]); assert(Math.abs(Math.asin(-up[2]) * 180 / Math.PI - 15) < 1 && up[1] > 0.95, 'the blade stands up out of the fist, leaning 15 degrees forward (' + up.map(v => v.toFixed(2)) + ')'); }
  for (let k = 0; k <= 12; k++) { pose.R = { p: [-0.6 + k * 0.1, 1.0, -0.3], q: [0, 0, 0, 1] }; step(1); }
  assert(g.abil.slashCools && g.abil.slashCools.size > 0, 'the swing cuts the dummy');
  // the cut itself: 50 damage, so two kill (pure logic)
  { const e = { id: 't', pos: [0, 0, -1], alive: true }, hits = g.abil.slash([[0, 1.3, -1.05]], [[4, 0, 0]], [e]); assert(hits.length === 1 && hits[0].dmg === 50, 'a slash: 50 damage');
    assert.equal(g.abil.slash([[0, 1.3, -1.05]], [[4, 0, 0]], [e]).length, 0, 'the same pass doesn\'t cut him twice'); g.abil.slashTick(1); assert.equal(g.abil.slash([[0, 1.3, -1.05]], [[0.5, 0, 0]], [e]).length, 0, 'a slow blade cuts nothing'); }
  // on a mission: a bullet whose path crosses the swinging blade is stopped; a still blade stops nothing; he heals 1 a 10 s
  await g.enterMission(4); g.setHero('blade'); step(2); g.gunId = 'rifle'; step(1); assert(g.swordOut, 'sword out on the mission');
  for (let k = 0; k <= 6; k++) { pose.R = { p: [-0.3 + k * 0.1, 1.25, -0.3], q: [0, 0, 0, 1] }; step(1); }
  const mid = g.edge.pts[2], hp0 = g.p.hp = 100, bl0 = g.blocked || 0;
  g.hurt(8, M.add(mid, [0, 0.1, -12]), M.add(mid, [0, -0.01, 0.4])); assert(g.p.hp === hp0 && g.blocked === bl0 + 1, 'the swinging blade stops the bullet');
  g.hurt(8, M.add(mid, [3, 0.1, -12]), M.add(mid, [3, -0.01, 0.4])); assert(g.p.hp === hp0 - 8, 'a bullet off the blade still hurts');
  step(20); const mid2 = g.edge.pts[2];; const hpS = g.p.hp;
  g.hurt(8, M.add(mid2, [0, 0.1, -12]), M.add(mid2, [0, -0.01, 0.4])); assert(Math.abs(g.p.hp - (hpS - 8)) < 1e-9, 'a blade held still stops nothing');
  g.p.hp = 100; step(72 * 10);
  g.p.hp = 199.9; step(72 * 2); assert.equal(g.p.hp, 200, 'up to 200, no further');
  // the SMG from the right hip in the gun hand, the sword from the back in the other hand: both out; the SMG fires full auto and
  // reloads from the pouch once the sword is back
  g.gunId = null; pose.L = { p: [-0.3, 1.2, -0.3], q: [0, 0, 0, 1] }; step(2);
  pose.R = { p: toLocal(g.holsterPose('pistol').pos), q: [0, 0, 0, 1] }; step(1); press(SR, 1); step(1); press(SR, 1, false); step(1); assert.equal(g.gunId, 'pistol', 'the SMG from the right hip');
  pose.L = { p: toLocal(g.holsterPose('rifle').pos), q: [0, 0, 0, 1] }; step(1); assert.equal(g.zoneO, 'rifle', 'the other hand at the back lights the sword');
  press(SL, 1); step(1); press(SL, 1, false); step(1); assert(g.offBlade && g.swordOut && g.gunId === 'pistol' && g.gunObj.rifle.active, 'sword in the left hand, SMG in the right');
  { const up = M.qrot(g.gunObj.rifle.getRotationWorld([0, 0, 0, 1]), [0, 0, -1]); assert(up[1] > 0.9, 'the left-hand sword stands up out of the fist'); const lh = g.hand(g.offHand).pos; assert(M.dist(lh, g.gunObj.rifle.getPositionWorld([0, 0, 0])) < 0.01, 'in the left hand'); }
  const G = g.guns.pistol, m0 = G.rounds; press(SR, 0); step(36); press(SR, 0, false); step(2);
  assert(m0 - G.rounds >= 5, 'held trigger: full auto (' + (m0 - G.rounds) + ' rounds)');
  pose.L = { p: [-0.3, 1.2, -0.3], q: [0, 0, 0, 1] }; step(1); press(SL, 1); step(1); press(SL, 1, false); step(1); assert(!g.offBlade && !g.swordOut, 'grip again: the sword goes back');
  pose.L = { p: toLocal(g.zonePos('pouch')), q: [0, 0, 0, 1] }; step(1); press(SL, 1); step(2); assert.equal(g.heldMag, 'pistol', 'an SMG magazine from the pouch'); press(SL, 1, false); step(1);
  g.enterDojo(); g.setHero('jcvd'); step(2);
}
// ETHAN PREY: the wrist button makes him one of the map's terrorists until one gets within 4 m or he kills one (then 30 s); only a
// suppressed pistol, heard only by terrorists who can see him
{
  const { SPISTOL, PISTOL } = await import('../js/game/wle/chars.js');
  g.setHero('cruise'); step(2);
  assert(g.hero.name === 'ETHAN PREY' && !g.hasSlot('rifle') && g.sideSpec() === SPISTOL && SPISTOL.silent && SPISTOL.muzzle[2] < -0.3, 'Ethan Prey: the silenced pistol only');
  await g.enterMission(4); g.setHero('cruise'); step(2); const Mi = g.mission, me = g.net.id || 'me';
  const place = (e, d, behind = false) => { const f = M.forward(e.yaw), k = behind ? -d : d; g.p.body = g.world.move(e.pos, f[0] * k, f[2] * k); g.p.feet = g.p.body.slice(); g.placeRig(); g.p.hp = 100; g.p.alive = true; return M.distXZ(g.p.body, e.pos); };
  for (const o of Mi.enemies) { o.state = 'off'; }   // one terrorist at a time
  const e = Mi.enemies.find(o => !o.hvt && o.model === 'thug'); e.state = 'idle'; e.aware = 0; e.patrol = null;
  // the wrist button (desktop: C)
  g.toggleDisguise(); assert(g.abil.disguised && ['hero_thug', 'hero_gunman'].includes(g.bodyRig), 'disguised as one of the terrorists, rigged with hands (' + g.bodyRig + ')');
  { const B = g.body.b; assert(B.handL && B.handR && B.foreR, 'the disguise body has arms and hands to drive'); }
  const d10 = place(e, 10); step(72 * 2); assert(d10 > 8 && e.state !== 'alert' && g.abil.disguised, 'a terrorist looking straight at him from ' + d10.toFixed(1) + ' m takes him for one of theirs');
  const d3 = place(e, 3, true); step(6); assert(d3 < 4 && !g.abil.disguised && g.abil.dgCool > 29, 'within 4 m (even behind him) he is seen through: 30 s to wait (' + d3.toFixed(1) + ' m)');
  assert(g.bodyRig === 'hero_cruise' || !g.prefabs.hero_cruise, 'himself again');
  g.toggleDisguise(); assert(!g.abil.disguised, 'not again until the 30 s are up');
  // a kill gives him away
  e.state = 'off'; g.abil.dgCool = 0; g.toggleDisguise(); assert(g.abil.disguised);
  const v = Mi.enemies.indexOf(Mi.enemies.find(o => o !== e && !o.hvt)); Mi.enemies[v].state = 'idle'; Mi.hitEnemy(v, 'head', 500, me); step(2); assert(!g.abil.disguised, 'a kill drops the disguise');
  // the suppressed shot: a terrorist facing away from him (and not seeing him) isn't alerted; one who sees him is
  const e2 = Mi.enemies.find(o => o.state !== 'dead' && !o.hvt && o !== e && o.model === 'thug'); e2.state = 'idle'; e2.aware = 0; e2.patrol = null; e2.stun = 0;
  place(e2, 6, true); step(1); Mi.heard(g.headWorld(), true, me); step(3); assert(e2.state !== 'alert', 'a silenced shot behind his back: not heard');
  e2.state = 'idle'; place(e2, 8, true); Mi.heard(g.headWorld(), false, me); step(3); assert.equal(e2.state, 'alert', 'a loud shot behind his back is heard'); e2.state = 'idle'; e2.aware = 0;
  g.abil.dgCool = 0; g.toggleDisguise(); place(e2, 6); step(2); assert(g.abil.disguised && e2.state !== 'alert', 'disguised, 6 m in front of him');
  Mi.heard(g.headWorld(), true, me); step(3); assert(e2.state === 'alert' && !g.abil.disguised, 'shooting where a terrorist can see him: noticed, and the disguise is blown');
  // the gun itself: the shot leaves the suppressor's tip
  g.gunId = 'pistol'; step(2); const tip = gunPoint(g.gunObj.pistol, SPISTOL.muzzle), base = gunPoint(g.gunObj.pistol, PISTOL.muzzle); assert(M.dist(tip, base) > 0.18, 'muzzle at the suppressor tip');
  g.enterDojo(); g.setHero('jcvd'); step(2);
}
// JOHN MCELLANS: never dies, slowed by hits (1 m every 2 s at 100 damage) until he frees a hostage; pistol only until his first kill
// (15 Dec: two silver pistols instead, 14 spare rounds and 10 more a kill, refilled by holstering); crouches (off-hand B / Y) into vents and crawl holes nobody else fits through
{
  g.setHero('mcclane'); await g.enterMission(4); g.setHero('mcclane'); step(2); const Mm = g.mission, me = g.net.id || 'me';
  assert(g.hero.name === 'JOHN MCELLANS' && !g.hasSlot('rifle') && g.hasSlot('pistol') && g.dual && g.guns.pistol.def.name === 'SILVER .50' && g.dual.G.def.name === 'SILVER .50', 'John Mcellans: two silver pistols, no rifle');
  assert.equal(g.pool, 14, 'spare rounds to start');
  { const { WEAPONS: W } = await import('../js/game/weapons.js'); assert(W.silver.dmg === W.pistol.dmg && W.silver.headMul === W.pistol.headMul && W.silver.dmg < 100, 'his silver pistols hit like everyone\'s sidearm (no one-shot kills, 16 Dec)'); }
  for (const o of Mm.enemies) o.state = 'off';
  const kill = () => { const i = Mm.enemies.findIndex(o => o.state === 'off' && !o.hvt); Mm.enemies[i].state = 'idle'; Mm.hitEnemy(i, 'head', 500, me); step(2); };
  kill(); assert(!g.hasSlot('rifle') && g.pool === 24, 'every kill: 10 pistol rounds, no rifle (' + g.pool + ')');
  { const P = g.guns.pistol; P.mag = 0; P.chamber = false; g.pool = 3; assert.equal(g.holsterRefill(P), 3, 'holstered: refilled from the spare rounds'); assert(P.rounds === 3 && g.pool === 0, 'only as many as he has');
    assert.equal(g.holsterRefill(P), 0, 'none left: none in'); g.pool = 30; g.holsterRefill(P); assert(P.rounds === 7 && g.pool === 26, 'a full 7 when he has them'); }
  // the wrist panel on the inside of the left wrist: its face along the controller's +x (out of the inner wrist), its top toward the fingers
  { step(1); const W = g.ray(g.input.L), q = g.wrist.obj.getRotationWorld([0, 0, 0, 1]), face = M.qrot(q, [0, 0, 1]), want = M.qrot(W.quat, [1, 0, 0]), up = M.qrot(q, [0, 1, 0]), fing = M.qrot(W.quat, [0, 0, -1]);
    assert(M.dot(face, want) > 0.99 && M.dot(up, fing) > 0.99, 'wrist panel: inside of the wrist, top toward the fingers'); }
  // a hostage's label sits over his head, not inside him
  { const hs = Mm.hostages.find(h => !h.freed && !h.dead); assert(hs, 'a hostage to look at'); { g.p.body = g.world.move([hs.pos[0] + 1.2, hs.pos[1], hs.pos[2]], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); step(3);
    const lp = g.label.obj.getPositionWorld([0, 0, 0]); assert(g.label.visible && lp[1] > hs.pos[1] + 1.9, 'hostage label over his head: ' + (lp[1] - hs.pos[1]).toFixed(2) + ' m'); } }
  // can't die; slower with every hit
  const walk2s = () => { const p0 = g.p.body.slice(); pose.L = { ...pose.L }; SL.gamepad.axes[3] = -1; step(144); SL.gamepad.axes[3] = 0; step(1); return M.distXZ(p0, g.p.body); };
  g.p.body = g.world.move(g.levelDef.start[0], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); step(2);
  const full = walk2s(); g.hurt(500); assert(g.p.alive && g.p.hp === 0, 'shot to pieces: still up');
  g.p.body = g.world.move(g.levelDef.start[0], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); step(2);
  const slow = walk2s(); assert(full > 3 && Math.abs(slow - 1) < 0.15, `at 100 damage: 1 m in 2 s (full speed ${full.toFixed(2)} m, now ${slow.toFixed(2)} m)`);
  const h = Mm.hostages.findIndex(x => !x.freed); Mm.events.push({ t: 'freed', id: h, by: me }); step(2); assert.equal(g.p.hp, g.maxHp, 'freeing a hostage: back on his feet');
  // the vents: standing, you can't get through; crouched, you crawl into the building
  const { DOORS0, PLANT_DZ } = await import('../js/game/levels/dam_layout.js');
  for (const v of DOORS0.filter(d => d.vent)) {
    const z = (v.a + v.b) / 2 + PLANT_DZ, out = [v.at + v.vent * 3.4, 0, z], dir = -v.vent;
    const through = crouch => { if (g.crouched !== crouch) g.setCrouch(crouch); let p = g.world.move([out[0], 45, out[2]], 0, 0); for (let k = 0; k < 60; k++) p = g.world.move(p, dir * 0.1, 0, 0.25, crouch ? 0.75 : 1.7); return dir * (p[0] - v.at); };
    assert(through(false) < -0.2, v.id + ': standing, the duct stops you outside');
    assert(through(true) > 0.8, v.id + ': crouched, you crawl through into the building');
  }
  g.p.body = g.world.move([-280.15 + 0.6, 45, 42 + PLANT_DZ], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); g.crouched = true; step(1);
  const y0 = g.headWorld()[1]; g.setCrouch(false); step(1); assert(!g.crouched && g.headWorld()[1] - y0 > 0.7, 'inside, he stands up again');
  { const Jm = (await import('../js/game/levels/jungle_layout.js')).P; await g.enterMission(5, 'jungle'); g.setHero('mcclane'); step(2);
    for (const [k, sx] of [['crawl_w', 1], ['crawl_e', -1]]) { const c = Jm[k], through = h => { let p = g.world.move([c[0] - sx * 2, 5, c[2]], 0, 0); for (let i = 0; i < 40; i++) p = g.world.move(p, sx * 0.1, 0, 0.25, h); return sx * (p[0] - c[0]); };
      assert(through(1.7) < -0.1, k + ': the palisade stops a standing man'); assert(through(0.75) > 0.6, k + ': crouched, under the logs into the camp'); } }
  // nobody else crouches
  g.enterDojo(); g.setHero('jcvd'); step(2); g.crouched = false; press(SL, 5); step(1); press(SL, 5, false); step(1); assert(!g.crouched, 'other heroes have no crouch');
}
// THE RAPTURE (22 Dec, not released): twice the speed, slashes without a fist, a twin who follows; Y swaps, A points an order, X stay /
// follow; one dies: you're the other; both: down for good
{
  g.opts.heroTest = true; g.setHero('raptor'); for (let k = 0; k < 60 && !(g.body && g.body.raptor); k++) { await new Promise(r => setTimeout(r, 50)); step(1); }
  assert(g.body.raptor && g.maxHp === 300, 'his own body'); step(20); assert(g.twin && g.twinChar, 'the twin is there in the dojo too');
  await g.enterMission(4); step(3); const Mr = g.mission, me = g.net.id || 'me'; assert(g.twin && g.p.hp === 300 && g.twin.hp === 300);
  for (const o of Mr.enemies) o.state = 'off'; pose.head = { p: [0, 1.7, 0], q: [0, 0, 0, 1] }; pose.R = { p: [0.2, 1.35, -0.35], q: [0, 0, 0, 1] }; pose.L = { p: [-0.2, 1.35, -0.35], q: [0, 0, 0, 1] };
  const tap = (S, b) => { press(S, b); step(1); press(S, b, false); step(1); };
  { const p0 = g.p.body.slice(); SL.gamepad.axes[3] = -1; step(72); SL.gamepad.axes[3] = 0; step(1); const d = M.distXZ(p0, g.p.body); assert(d > 4.6 && d < 5.6, 'a second of walking: ' + d.toFixed(1) + ' m (twice anyone else)'); step(150); assert(M.distXZ(g.twin.pos, g.p.body) < 4, 'the twin came along'); }
  // an open hand swung through a terrorist
  { const e = Mr.enemies.find(o => !o.hvt && !o.boss), f = M.forward(g.headYaw()); g.twin.command({ k: 'stay', at: g.twin.pos.slice() }); g.twin.skip.set(Mr.enemies.indexOf(e), 1e9); e.state = 'idle'; e.stun = 9; e.pos = M.addScaled(g.p.feet, f, 0.75); step(1); for (let k = 0; k < 8 && e.alive; k++) { e.pos = M.addScaled(g.p.feet, f, 0.75); pose.R.p = [0.2 - k * 0.03, 1.3, -0.35 - k * 0.05]; step(1); } assert(!e.alive, 'one slash, no fist needed'); pose.R.p = [0.2, 1.35, -0.35]; step(5); }
  // Y: the other one's place, health and view
  { const tp = g.twin.pos.slice(), mp = g.p.body.slice(); g.twin.hp = 210; tap(SL, 5); assert(M.distXZ(g.p.body, tp) < 0.3 && M.distXZ(g.twin.pos, mp) < 1 && g.p.hp === 210 && g.twin.hp === 300, 'changed places'); const h = g.headWorld(); assert(Math.hypot(h[0] - g.p.body[0], h[2] - g.p.body[2]) < 0.05, 'your head over your new feet'); assert(g.blinkMesh && g.blinkMesh[1].active !== false, 'behind a blink of black'); step(40); assert(g.blinkMesh[1].active === false); }
  // the dark edges only for who wants them, with any hero: off to start with
  { const run = () => { SL.gamepad.axes[3] = -1; step(40); const on = g.blinkMesh[0].active !== false; SL.gamepad.axes[3] = 0; step(60); return on; }; assert(!run(), 'no vignette unless asked for'); g.opts.vignette = true; assert(run(), 'SETTINGS > COMFORT VIGNETTE'); assert(g.blinkMesh[0].active === false, 'gone when you stop'); g.opts.vignette = false; g.menuSettings(); assert(g.menu.items.some(i => i.label === 'COMFORT VIGNETTE: OFF')); g.menu.show(false); }
  tap(SL, 4); assert(['follow', 'stay'].includes(g.twin.order.k)); if (g.twin.order.k === 'stay') tap(SL, 4); assert.equal(g.twin.order.k, 'follow');
  // an order: point at the floor ahead, let go of A
  pose.R.q = M.qaxis([1, 0, 0], -0.5); press(SR, 4); step(2); assert(g.twinPick && g.twinMark.active !== false, 'a ring where you point'); press(SR, 4, false); step(2); assert(['go', 'stay'].includes(g.twin.order.k), 'off he goes: ' + g.twin.order.k); g.twin.command({ k: 'follow' }); pose.R.q = [0, 0, 0, 1];
  // shot: your health and his are apart; a dead one stays dead; you go on as the other; then both
  g.onEvent({ t: 'eshot', e: 0, o: [0, 0, 0], to: [0, 0, 0], hit: me + '~t', dmg: 50 }); assert(g.twin.hp === 250 && g.p.hp === 210, 'the twin took it');
  const tp2 = g.twin.pos.slice(); g.hurt(500); assert(g.p.alive && !g.twin && g.p.hp === 250 && M.distXZ(g.p.body, tp2) < 0.3, 'you died: now you are the other'); step(30); assert(!g.twin && g.corpses.length === 1, 'he stays dead, his body where he fell');
  g.hurt(500); assert(!g.p.alive, 'both dead'); step(3);
  g.enterDojo(); step(5); assert(g.twin && g.p.alive !== false, 'both back in the dojo'); g.opts.heroTest = false; g.setHero('jcvd'); step(3); assert(!g.twin && !g.twinChar && !g.body.raptor, 'gone with him');
}
// POLICEBOT (21 Dec, not released): one silver pistol that locks on by itself; A moves the lock; shots hit arms and legs; 4 rounds
// and 20 health a kill; hits only slow him; a hostage in the line holds his fire
{
  g.setHero('jcvd'); assert(!g.prog.heroOpen('policebot') && !g.prefabs.lo_hero_policebot, 'players neither play nor load him');
  g.opts.heroTest = true; g.setHero('policebot'); await g.enterMission(4); g.setHero('policebot'); step(2); const Mp = g.mission, me = g.net.id || 'me';
  assert(g.hero.name === 'POLICEBOT' && !g.dual && !g.hasSlot('rifle') && g.guns.pistol.def.name === 'SILVER .50' && g.pool === 14, 'one silver pistol');
  for (const o of Mp.enemies) o.state = 'off'; for (const h of Mp.hostages) h.safe = true;
  // two terrorists 7 m in front of him, a little apart, frozen
  g.p.body = g.world.move(g.levelDef.start[0], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); pose.head = { p: [0, 1.7, 0], q: [0, 0, 0, 1] }; pose.R = { p: [0.2, 1.35, -0.35], q: [0, 0, 0, 1] }; step(2);
  const [a, b] = Mp.enemies.filter(o => !o.hvt && !o.boss).slice(0, 2), ia = Mp.enemies.indexOf(a), ib = Mp.enemies.indexOf(b), f = M.forward(g.headYaw()), r = M.right(g.headYaw()), at = side => M.add(M.addScaled(M.addScaled(g.p.feet, f, 5), r, side), [0, 0, 0]);
  const los = g.world.los.bind(g.world), wray = g.world.ray.bind(g.world); g.world.los = () => true; g.world.ray = () => null;   // open ground for the shots (the lock's own sight test is covered in policebot.test)
  const stand = () => { for (const [e, s] of [[a, -0.7], [b, 0.7]]) { if (e.state !== 'dead') { e.state = 'idle'; e.stun = 99; e.pos = at(s); e.yaw = g.headYaw() + Math.PI; } } }; stand();
  const S = n => { for (let k = 0; k < n; k++) { stand(); step(1); } };
  g.gunId = null; S(20); assert(!g.lock, 'holstered: no lock');
  g.gunId = 'pistol'; aimR(M.add(at(-0.7), [0, 1.1, 0])); S(12); assert(g.lock && g.lock.id === ia, 'the pistol out: locked onto the one he points at'); assert(g.lockMark.active !== false);
  aimR(M.add(at(0.7), [0, 1.1, 0])); S(12); assert.equal(g.lock.id, ia, 'it stays on him while he is in the cone');
  press(SR, 4); S(1); press(SR, 4, false); S(2); assert.equal(g.lock.id, ib, 'A: the next one'); assert.equal(g.guns.pistol.rounds, 7, 'and no magazine falls out');
  press(SR, 4); S(1); press(SR, 4, false); S(2); assert.equal(g.lock.id, ia, 'A again: back round');
  const shoot = () => { press(SR, 0); S(1); press(SR, 0, false); S(30); };
  // the barrel points between them, at nothing: the shot still finds the limb
  aimR(M.add(at(0), [0, 1.0, 0])); S(2); shoot(); assert(a.limbs === 1 && a.alive && (a.kneeling || a.disarmed) && g.guns.pistol.rounds === 6, 'a locked shot hits a limb');
  g.p.hp = 40; shoot(); assert(a.kneeling || a.disarmed); shoot(); step(2); assert(!a.alive, 'three limb hits');
  assert(g.pool === 18 && g.p.hp === 60, `4 rounds and 20 health (${g.pool}, ${g.p.hp})`); S(15); assert(g.lock && g.lock.id === ib, 'then onto the next by itself');
  // a hostage between them: his gun holds, the round stays in
  const h = Mp.hostages[0]; h.safe = false; h.freed = true; h.dead = false; h.pos = M.addScaled(M.addScaled(g.p.feet, f, 2.5), r, 0.42); const n0 = g.guns.pistol.rounds, t0 = Mp.time; h.yaw = 0;
  { const o = M.addScaled(g.p.feet, f, 0.5); o[1] += 1.35; const LS = (() => { h.pos = M.addScaled(o, M.norm(M.sub(M.add(b.pos, [0, 1.35, 0]), o)), 1.8); h.pos[1] = g.p.feet[1]; return g.lockShot(o, M.norm(M.sub(M.add(b.pos, [0, 1.2, 0]), o))); })(); assert.equal(LS, 'hold', 'no shot through a hostage'); }
  const LK = g.lockShot; g.lockShot = () => 'hold'; shoot(); g.lockShot = LK; assert(g.guns.pistol.rounds === n0 && !h.dead && t0 - Mp.time < 2 && !b.limbs, 'the round stays in'); h.safe = true;
  g.hurt(500); assert(g.p.alive && g.p.hp === 0 && g.woundSpeed() < 0.3, 'never down, only slowed');
  g.world.los = los; g.world.ray = wray;
  { b.kneelT = 3; b.dropT = 3; step(3); b.dropT = 0; step(3); }   // drawn on his knees, with and without his gun
  g.enterDojo(); g.menuDev(); assert(g.menu.items.some(i => i.id === 'htest:policebot' && /STOP/.test(i.label)), 'DEV: stop playing as him'); g.opts.heroTest = false; g.setHero('jcvd'); step(2);
}
// grab practice in the dojo: grip the sparring partner by the chest, it hangs from your hand; swing and let go and it flies (a point);
// grab it again and hold on: 5 s (GRAB_HOLD) and it breaks loose
{
  g.enterDojo(); g.setHero('jcvd'); step(3); g.splitT = null; const S = g.spar; S.reset(); const P = S.partner; step(1);
  g.p.body = g.world.move([P.pos[0], P.pos[1], P.pos[2] + 0.9], 0, 0); g.p.feet = g.p.body.slice(); g.p.yaw = 0; g.placeRig(); step(2);
  const chest = () => [P.pos[0], P.pos[1] + 1.3, P.pos[2]];
  pose.R = { p: toLocal(chest()), q: [0, 0, 0, 1] }; step(2); press(SR, 1); step(2);
  assert(P.held && g.grab && g.grab.spar, 'gripped the sparring partner');
  for (let k = 1; k <= 6; k++) { pose.R.p = toLocal(M.add(chest(), [0.06 * k, 0, 0])); step(1); }
  press(SR, 1, false); step(1); assert(!P.held && P.fly, 'swung and let go: it flies');
  step(72 * 2.5); assert(!P.fly && S.score.you >= 1, 'it landed: a point to you (' + S.score.you + ')');
  step(72 * 2); { const hd = g.sparChar.b.head.getPositionWorld([0, 0, 0]), hip = g.sparChar.b.hips.getPositionWorld([0, 0, 0]); assert(!g.sparRag.rag && hd[1] - P.pos[1] > 1.4 && hip[1] - P.pos[1] > 0.75, 'back on its feet, standing up straight (not walking at you folded on the floor): head ' + (hd[1] - P.pos[1]).toFixed(2)); }
  g.p.body = g.world.move([P.pos[0], P.pos[1], P.pos[2] + 0.9], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); step(2);
  pose.R = { p: toLocal(chest()), q: [0, 0, 0, 1] }; step(2); press(SR, 1); step(2); assert(P.held, 'gripped again');
  step(72 * 5.2); assert(!P.held && !g.grab, 'held on 5 s: it broke loose'); press(SR, 1, false); step(2);
}
// a locked hero (progress.js): gripping him on his pedestal doesn't change your hero; an open one does
{
  g.enterDojo(); g.setHero('rambo'); step(3); g.prog.all = false; const done0 = new Set(g.prog.done); g.prog.done.clear(); g.platesRefresh();
  const grip = D => { g.p.body = g.world.move([D.slot.pos[0], g.p.body[1], D.slot.pos[2]], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); step(2);
    pose.R = { p: toLocal([D.slot.pos[0], 1.55, D.slot.pos[2]]), q: [0, 0, 0, 1] }; step(2); press(SR, 1); step(2); press(SR, 1, false); step(2); };
  const L = g.displays.find(d => !g.prog.heroOpen(d.slot.id)), O = g.displays.find(d => d.slot.id === 'mcclane');
  assert(L && O, 'pedestals for a locked hero and John Mcellans');
  if (L) { grip(L); assert.equal(g.heroId, 'rambo', 'a locked hero can\'t be picked: ' + L.slot.id); }
  if (O) { grip(O); assert.equal(g.heroId, 'mcclane', 'an open one can'); }
  g.prog.all = true; for (const d of done0) g.prog.done.add(d); g.platesRefresh(); g.setHero('jcvd'); step(2); pose.R = { p: [0.2, 1.2, -0.3], q: [0, 0, 0, 1] }; step(2);
}
// the prison's roof ladder: climbed hand over hand (17 Dec): grip a rung, pull down, you rise; over the top onto the roof; let go and you drop
{
  await g.enterMission(8, 'prison'); step(2); const C = g.levelDef.climbs[0], b = C.bottom;
  g.p.body = [b[0], C.y0, b[2]]; g.p.feet = g.p.body.slice(); g.p.air = 0; step(1);
  pose.L = { p: toLocal([C.at[0], C.y0 + 1.6, C.at[2]]), q: [0, 0, 0, 1] }; step(1); press(SL, 1); step(2);
  assert(g.climb, 'gripped the rung');
  let y = pose.L.p[1]; for (let k = 0; k < 20; k++) { y -= 0.03; pose.L = { p: [pose.L.p[0], y, pose.L.p[2]], q: [0, 0, 0, 1] }; step(1); }
  assert(g.p.air > 0.4, 'pulled down: up the ladder (' + g.p.air + ')');
  press(SL, 1, false); step(2); assert(!g.climb, 'let go'); step(72); assert(g.p.air < 0.05, 'and dropped back down');
  pose.L = { p: toLocal([C.at[0], C.y0 + 1.6, C.at[2]]), q: [0, 0, 0, 1] }; step(1); press(SL, 1); step(2);
  for (let k = 0; k < 400 && g.climb; k++) { y = pose.L.p[1] - 0.03; pose.L = { p: [pose.L.p[0], y, pose.L.p[2]], q: [0, 0, 0, 1] }; step(1); }
  assert(!g.climb && Math.abs(g.p.body[1] - C.y1) < 0.05 && Math.hypot(g.p.body[0] - C.top[0], g.p.body[2] - C.top[2]) < 0.3, 'over the top: on the roof');
  press(SL, 1, false); step(2); pose.L = { p: [0.2, 1.2, -0.3], q: [0, 0, 0, 1] }; g.enterDojo(); step(2);
}
// dynamic resolution: late frames shrink each eye's drawn area, steady ones grow it back; the scale reaches the engine's views
{
  const { DynRes } = await import('../js/game/dynres.js');
  class FView { requestViewportScale(s) { this.s = s; } }
  class FFrame { getViewerPose() { return { views: [new FView(), new FView()] }; } }
  const D = new DynRes().install(FFrame, FView); D.setRate(72);
  for (let i = 0; i < 72; i++) D.tick(1 / 36); assert(D.scale < 0.9 && D.scale >= 0.65, 'half-rate frames: resolution drops (' + D.scale + ')');
  const low = D.scale; for (let i = 0; i < 72 * 6; i++) D.tick(1 / 72); assert(D.scale > low, 'steady 72 fps: it grows back (' + D.scale + ')');
  for (let i = 0; i < 72 * 60; i++) D.tick(1 / 72); assert.equal(D.scale, 1, 'up to full');
  for (let i = 0; i < 10; i++) D.tick(1 / 36); const pose = new FFrame().getViewerPose(); assert(pose.views.every(v => v.s === D.scale) && D.scale < 1, 'every eye view gets the scale');
  assert(g.dynres && typeof g.dynres.tick === 'function', 'the game runs it');
  // steady (the PvP maps): hiccups don't blur it; a GPU that can't keep up does, and it settles just under what it can do
  const S = new DynRes(); S.steady = true; S.setRate(72); S.scale = 0.65; for (let i = 0; i < 72 * 30; i++) S.tick(i % 24 === 0 ? 2 / 72 : 1 / 72); assert.equal(S.scale, 1, 'three hiccups a second: full sharpness (' + S.scale + ')');
  const G = new DynRes(); G.steady = true; G.setRate(72); let sum = 0, n = 0, late = 0; for (let i = 0; i < 72 * 90; i++) { const ms = 13.9 * (0.35 + 0.65 * (G.scale / 0.82) ** 2), miss = ms > 13.9 && i % 2 === 0; G.tick(miss ? 2 / 72 : 1 / 72); if (i > 72 * 20) { sum += G.scale; n++; late += miss ? 1 : 0; } } assert(sum / n > 0.7 && sum / n < 0.83 && late / n < 0.06, `it settles: ${(sum / n).toFixed(2)}, missed ${(late / n * 100).toFixed(1)}%`);
}
console.log('ok');
