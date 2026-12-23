// dev tool (node --import ./test/stub-loader.mjs tools/hand_pose.mjs [rifle2|rifle1|pistol]; python3 tools/hand_render.py ...): pose the own body holding a gun (VR, mock engine) and dump the world transforms of every glTF node of the hero and the
// gun, for tools-side skinning and rendering (/tmp/pose.json). Not part of npm test.
import { readFileSync, writeFileSync } from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { makeEngine, FakeCanvas } = await import('../test/mock-wle.mjs');
globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async (u) => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Game } = await import('../js/game/game.js');
const M = await import('../js/game/math.js');
const { RIGS: RIGS0 } = await import("../js/game/wle/chars.js");
const engine = makeEngine(ROOT); const s = engine.scene;
const player = s.addObject(null); player.name = 'Player';
const g = new Game(engine, { player, cam: s.addObject(player), left: s.addObject(player), right: s.addObject(player) }); await g.boot();
const mode = process.argv[2] || 'rifle2';
// controllers: right hand at the chest, aiming forward; left hand under the handguard (two hands) or out to the side
const yawQ = a => M.qaxis([0, 1, 0], a), pitch = a => M.qaxis([1, 0, 0], a);
const pose = { head: { p: [0, 1.7, 0], q: [0, 0, 0, 1] }, R: { p: [0.16, 1.38, -0.28], q: M.qmul(yawQ(0.05), pitch(-0.1)) }, L: { p: [0.02, 1.4, -0.62], q: M.qmul(yawQ(-0.3), pitch(0.2)) } };
if (mode === 'pistol' || mode === 'rifle1') pose.L = { p: [-0.3, 1.05, -0.15], q: pitch(0.6) };
const btn = () => Array.from({ length: 7 }, () => ({ pressed: false, value: 0 }));
const src = h => ({ handedness: h === 'L' ? 'left' : 'right', gripSpace: { h }, targetRaySpace: { h }, gamepad: { buttons: btn(), axes: [0, 0, 0, 0], hapticActuators: [{ pulse() { } }] } });
const SL = src('L'), SR = src('R');
const tf = x => ({ transform: { position: { x: x.p[0], y: x.p[1], z: x.p[2] }, orientation: { x: x.q[0], y: x.q[1], z: x.q[2], w: x.q[3] } } });
engine.xr = { session: { inputSources: [SL, SR] }, currentReferenceSpace: {}, frame: { getViewerPose: () => tf(pose.head), getPose: sp => tf(pose[sp.h]) } };
const step = (n = 1) => { for (let i = 0; i < n; i++) g.tick(1 / 72); };
if (process.env.HANDS) { const { loadHands } = await import('../js/game/hands.js'); loadHands(JSON.parse(readFileSync(process.env.HANDS, 'utf8')).heroes, {}); }   // HANDS=imports/hands.json: the server's hand settings
if (process.env.HERO) { await g.heroesLoaded; g.setHero(process.env.HERO); for (let k = 0; k < 40 && g.body.inst.name !== (RIGS0[g.hero.rig] || {}).file?.split("/").pop(); k++) { await new Promise(r => setTimeout(r, 250)); g.tick(1 / 72); if (k === 20) g.setHero(process.env.HERO); } }   // HERO=neo: pose that hero (after the background loading)
g.dpGunsFound = true;   // Jean-Claude Dam earns his guns in a mission (heroes.js dpGuns): posing a gun here, he has it
if (process.env.DISGUISE) { await g.heroesLoaded; g.abil.dg = process.env.DISGUISE; g.makeBody(); }   // DISGUISE=thug: Ethan Prey dressed as that terrorist
g.p.body = [0, 0, -3]; g.p.feet = [0, 0, -3]; g.p.yaw = 0; g.placeRig(); step(5);
if (mode === 'pistol') { g.gunId = 'pistol'; }
if (process.env.CTRL) { const [px, py, pz, pit, yaw, rol] = process.env.CTRL.split(',').map(Number); pose.R = { p: [px, py, pz], q: M.qmul(M.qmul(yawQ(yaw), pitch(pit)), M.qaxis([0, 0, 1], rol)) }; }   // CTRL=x,y,z,pitch,yaw,roll: where the right controller is
if (mode === 'dual') {   // Castor (HERO=noir): a gold pistol in each hand, both aimed forward
  pose.L = { p: [-0.16, 1.38, -0.28], q: M.qmul(yawQ(-0.05), pitch(-0.1)) }; g.gunId = 'pistol'; if (g.dual) g.dual.out = true; }
// open / fist: no gun, both hands up in front of the chest, palms in (fist: grip and trigger held on both)
if (mode === 'open' || mode === 'fist') {
  g.gunId = null; pose.R = { p: [0.2, 1.3, -0.45], q: M.qmul(yawQ(0.2), M.qaxis([0, 0, 1], 0.3)) }; pose.L = { p: [-0.2, 1.3, -0.45], q: M.qmul(yawQ(-0.2), M.qaxis([0, 0, 1], -0.3)) };
  if (mode === 'fist') for (const S of [SL, SR]) for (const b of [0, 1]) { S.gamepad.buttons[b].pressed = true; S.gamepad.buttons[b].value = 1; }
}
if (mode === 'rifle2') {   // put the support controller on the long gun's fore-grip zone, then grip it
  step(5); const sp = g.gunSpec('rifle'), fw = (await import('../js/game/wle/chars.js')).gunPoint(g.gunObj.rifle, sp.fore);
  const loc = M.qrot(M.qconj(M.qyaw(g.p.yaw)), M.sub(fw, g.p.feet)); pose.L = { p: [loc[0], loc[1] + (sp.supportDrop ? 0.02 : -0.01), loc[2]], q: pose.L.q }; step(2);
  SL.gamepad.buttons[1].pressed = true; SL.gamepad.buttons[1].value = 1; }   // grip the handguard
// reach: rifle two-handed with the arms out straight (stretched), rolled 60 degrees; kick: mid karate kick
if (mode === 'reach') { pose.R = { p: [0.16, 1.4, -0.62], q: M.qaxis([0, 0, 1], -1.0) }; pose.L = { p: [0.03, 1.42, -1.0], q: M.qaxis([0, 0, 1], -1.0) }; SL.gamepad.buttons[1].pressed = true; SL.gamepad.buttons[1].value = 1; }
step(40);
if (mode === 'walk') { SL.gamepad.axes[3] = -1; step(+(process.env.WALKF || 37)); }
if (mode === 'kick') { g.body.kickLeg(); g.hopT = 0.55; step(+(process.env.KICKF || 24)); }
// DISPLAY=<hero id>: dump that hero as he stands on his pedestal in the dojo (instead of your own body)
if (process.env.DISPLAY_HERO) { await g.heroesLoaded; g.enterDojo(); const D = g.displays.find(x => x.slot.id === process.env.DISPLAY_HERO); g.p.feet = [D.slot.pos[0] + 1.5, 0, D.slot.pos[2] + 1.5]; g.p.body = g.p.feet.slice(); g.placeRig(); step(8); g.body = D.hi || D.c; g.gunId = 'rifle'; console.log('SLOT', JSON.stringify(D.slot.pos), D.slot.yaw); }
// NPC=<rig> CLIP=walk|run|sprint|crouch|idle|death T=<s> [DK=<death kind>] [DIR=<deg, 0 forward, 90 his left>]: a character on the clips
// (anim.js) instead of your own body, at [0, 0, -3.1] facing the camera of the full-body render
if (process.env.NPC) {
  const { Character, RIGS } = await import('../js/game/wle/chars.js'); await g.heroesLoaded; const k = process.env.NPC;
  if (!process.env.LO && !g.prefabs[k] && RIGS[k]) g.prefabs[k] = await g.engine.loadGLTF(RIGS[k].file);   // only your own hero's full model is loaded up front
  const c = new Character(g.gfx, g.prefabs[(process.env.LO ? 'lo_' : '') + k], k);   // LO=1: its light copy
  const clip = process.env.CLIP || 'idle', T = +(process.env.T || 0.4), dir = (+(process.env.DIR || 0)) * Math.PI / 180, sp = { idle: 0, walk: 1.3, run: 4.2, sprint: 6, crouch: 1.0 }[clip] ?? 0;
  const hipH = c.A.hipH, v = sp * hipH, f = M.forward(0), r = M.right(0), vel = [f[0] * Math.cos(dir) - r[0] * Math.sin(dir), 0, f[2] * Math.cos(dir) - r[2] * Math.sin(dir)];
  let p = [0, 0, -3.1]; const dt = 1 / 60;
  if (clip === 'rag') {   // RAG: a ragdoll death on a flat floor (DIR: the push, m/s along +x), shown T seconds in (default 3)
    const { Rag } = await import('../js/game/ragdoll.js'), { World } = await import('../js/game/world.js'), w = new World({ floorY: 0 });
    c.place([0, 0, -3.1], 0); c.animate(1 / 72, 0, {}); const r = new Rag(c.ragPoints(), w, { fs: c.ragFs() }); r.hit(1, [Number(process.env.DIR || 2.5), 0, 0], Math.abs(Number(process.env.DIR || 2.5)));
    const T = Number(process.env.T || 3); for (let k = 0; k < T * 72; k++) r.tick(1 / 72); c.applyRag(i => r.get(i)); console.log('rag asleep', r.asleep, 'hips', r.get(0).map(v => v.toFixed(2)).join(','));
  } else if (clip === 'fly') { for (let t = 0; t < 1; t += dt) { c.place([0, 1.2, -3.1], 0); c.animate(dt, 1.2, { parts: 'legs', fly: true, air: true, aim: false }); } c.armsDown && c.armsDown();   // FLY: Neo's flight pose, 1.2 m up
  } else   if (clip === 'kneel') { for (let i = 0; i < 30; i++) { c.place([0, -(c.len.legL ? c.len.legL[1] * 0.92 : 0.45), -3.1], 0); c.kneel(); c.handsOnHead(); } }
  else if (clip === 'death') { for (let t = 0; t < 0.5; t += dt) { c.place(p, 0); c.animate(dt, 0, { parts: 'all' }); } for (let t = 0; t <= T; t += dt) { c.place(p, 0); c.dieAnim(t, +(process.env.DK || 0)); } }
  else { const n = Math.round((1 + T) / dt); for (let i = 0; i < n; i++) { p = M.addScaled(p, vel, v * dt); c.place(i === n - 1 ? [0, 0, -3.1] : M.addScaled([0, 0, -3.1], vel, -v * (n - 1 - i) * dt), 0); c.animate(dt, 0, { parts: 'all', crouch: clip === 'crouch' ? 1 : 0, aim: true }); } }
  g.body = c; g.gunId = null;
}
const mat = o => { const w = o.wT(); return { t: w.t, r: w.r, s: w.s }; };
function dump(rootObj, file) {
  const d = readFileSync(ROOT + '/static/' + file), L = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + L).toString()), out = {};
  const kids = o => o.children;
  const walk = (i, o) => { if (!o) return; out[i] = mat(o); const n = j.nodes[i], ch = kids(o); (n.children || []).forEach((c, k) => walk(c, ch[k])); };
  const roots = j.scenes[j.scene || 0].nodes, top = kids(rootObj);
  roots.forEach((r, k) => walk(r, top[k]));
  return { file, nodes: out };
}
const gun = g.gunObj[g.gunId || 'rifle'], gunInst = gun.children.find(c => c.children.length) || gun;
// the gun model's glTF instance root: the object made by instantiate (named after the file)
const findInst = (o, name) => { if ((o.name || '') === name) return o; for (const c of o.children) { const r = findInst(c, name); if (r) return r; } return null; };
const gFile = g.gunSpec(g.gunId || 'rifle').file, gInst = g.gunId ? findInst(gun, gFile.split('/').pop()) : null;   // the hero's long gun (Rambo: mg.glb)
if (process.env.DBG) { const I = g.body.inst; console.log("inst", I && I.name, I && I.children.map(c => c.name + ":" + c.children.length)); }
const out = { hero: dump(g.body.inst, (f => process.env.LO ? f.replace('models/', 'models/lo/') : f)((await import('../js/game/wle/chars.js')).RIGS[g.body.kind].file)), gun: gInst ? dump(gInst, gFile) : null,
  head: g.headWorld ? g.headWorld() : [0, 1.7, -3], twoHand: !!g.support, gunId: g.gunId, gun2: g.dual && g.dual.out ? dump(findInst(g.dual.obj, gFile.split('/').pop()), gFile) : null };
void gunInst;
writeFileSync('/tmp/pose.json', JSON.stringify(out)); console.log('pose dumped', mode, 'twoHand', out.twoHand, 'gun', !!out.gun, 'head', out.head.map(v => v.toFixed(2)).join(','));
if (process.env.FINGERS) {
  const c = g.body;
  for (const sd of ['R', 'L']) { const f = c.handFrame(sd), P = o => o.getPositionWorld([0, 0, 0]);
    for (const fn of ['index', 'middle', 'pinky', 'thumb']) { const ch = c.fingers[sd][fn]; const segs = [0, 1, 2].map(i => M.norm(M.sub(P(ch[i + 1]), P(ch[i]))));
      const bend = [0, 1].map(i => (Math.acos(Math.max(-1, Math.min(1, M.dot(segs[i], segs[i + 1])))) * 180 / Math.PI).toFixed(0));
      const tipSide = M.dot(M.norm(M.sub(P(ch[3]), P(ch[0]))), f.palm).toFixed(2), b0 = (Math.acos(Math.max(-1, Math.min(1, M.dot(segs[0], f.fwd)))) * 180 / Math.PI).toFixed(0);
      console.log(sd, fn, 'base vs hand fwd', b0, 'joint bends', bend.join('/'), 'tip toward palm', tipSide, 'cur', JSON.stringify(c.cur && c.cur[sd])); } }
}
