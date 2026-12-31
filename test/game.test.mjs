// Runs the real game code (js/game/game.js) on the mock engine: boots the dojo, shoots targets, runs the drill,
// plays the Dam mission (kills, disarms, frees, extracts) and a 2-player co-op session through an in-memory room
// that behaves like the Durable Object in worker/index.js.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { makeEngine, FakeCanvas } from './mock-wle.mjs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async (u) => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
// Jean-Claude Dam has no guns (heroes.js noGuns, 15 Dec). These tests use him as the hero with ordinary guns to test the gun
// handling, so his lock is off here (vr.test.mjs's NO GUNS test switches it back on)
const { HEROES: H0 } = await import('../js/game/heroes.js'); const NOGUNS = H0.jcvd.noGuns; delete H0.jcvd.noGuns; void NOGUNS;
// in-memory co-op room (same rules as worker/index.js Room)
const rooms = new Map();
globalThis.location = { protocol: 'https:', host: 'test' };
globalThis.WebSocket = class {
  constructor(url) {
    const [path, q] = url.split('?'); this.code = path.split('/').pop(); this.role = /(^|&)as=enemy/.test(q || '') ? 'enemy' : 'hero'; this.readyState = 0; const room = rooms.get(this.code) || []; rooms.set(this.code, room);
    setTimeout(() => {
      const heroes = room.filter(w => w.role !== 'enemy'), inv = room.length - heroes.length;   // (21 Dec) 3 heroes + 2 invaders; the host is never an invader
      if (this.role === 'enemy' ? inv >= 2 || !heroes.length : heroes.length >= 3) { this.onclose && this.onclose({ code: 409, reason: 'room full' }); return; }
      this.id = 'p' + Math.random().toString(36).slice(2, 6); this.joined = Date.now() + room.length; room.push(this); this.readyState = 1; this.onopen && this.onopen();
      const hs = room.filter(w => w.role !== 'enemy'), host = hs.length ? hs.reduce((a, b) => a.joined <= b.joined ? a : b).id : null;
      this.deliver({ t: 'welcome', id: this.id, host, players: room.map(w => ({ id: w.id, name: 'HERO', role: w.role })) });
      for (const w of room) if (w !== this) w.deliver({ t: 'join', id: this.id, host, role: this.role });
    }, 0);
  }
  deliver(m) { this.onmessage && this.onmessage({ data: JSON.stringify(m) }); }
  send(s) { const m = JSON.parse(s); m.f = this.id; const room = rooms.get(this.code); if (m.t === 'hello') return; for (const w of room) if (w !== this && (!m.to || m.to === w.id)) w.deliver(m); }
  close() { const room = rooms.get(this.code); const i = room.indexOf(this); if (i >= 0) { room.splice(i, 1); const hs = room.filter(w => w.role !== 'enemy'), host = hs.length ? hs.reduce((a, b) => a.joined <= b.joined ? a : b).id : null; for (const w of room) w.deliver({ t: 'leave', id: this.id, host }); } this.readyState = 3; }
};
const { Game, MISSION_FILMS, ENDING_FILM } = await import('../js/game/game.js');
const { HEROES: HEROES_T } = await import('../js/game/heroes.js');
const DM = (await import('../js/game/levels/dojo.js')).DOJO.menu;   // the Matrix terminal
const { PHASE } = await import('../js/game/mission.js');
const { distXZ, forward, yawOf, norm, sub } = await import('../js/game/math.js');

async function newGame() {
  const engine = makeEngine(ROOT); const s = engine.scene;
  const player = s.addObject(null); player.name = 'Player'; { const sun = s.addObject(null); sun.name = 'Sun'; sun.addComponent('light', { shadows: false, shadowRange: 40 }); } const cam = s.addObject(player); cam.name = 'NonVrCamera';
  const g = new Game(engine, { player, cam, left: s.addObject(player), right: s.addObject(player) }); g.heroId = 'jcvd'; g.prog.all = true; g.arriveMs = 0; await g.boot(); g.guns.rifle.mode = 'auto'; return g;   // the rifle starts on semi; these runs hold the trigger. (These tests start as Jean-Claude Dam with everything open: DEV > UNLOCK EVERYTHING)
}
const step = (g, n = 1, dt = 1 / 72) => { for (let i = 0; i < n; i++) g.tick(dt); };
const lookAt = (g, p) => { const h = g.headWorld(), d = norm(sub(p, h)); g.p.yaw = yawOf(norm([d[0], 0, d[2]])); g.p.pitch = Math.asin(d[1]); g.placeRig(); };
const shootAt = (g, p, frames = 3) => { lookAt(g, p); g.input.mouse.locked = true; g.input.mouse.down = true; step(g, frames); g.input.mouse.down = false; step(g, 2); };

// ---- dojo ----
const g = await newGame();
assert.equal(g.mode, 'dojo'); assert(g.display && g.display.ok, 'hero rig found in hero.glb');
// a hit's smoke faces you (17 Dec: it faced away, so only its shadow showed): its discs' drawn side (+z) toward your eyes
{ const h = g.headWorld(), at = [h[0], h[1], h[2] - 2]; g.smokeAt(at, 1, 0.6); const it = g.pools.smoke.find(x => x.t > 0), q = it.o.getRotationWorld([0, 0, 0, 1]);
  const z = (await import('../js/game/math.js')).qrot(Array.from(q), [0, 0, 1]); assert(z[2] > 0.9, 'smoke faces the viewer: ' + z.map(v => v.toFixed(2))); }
// DEV lives inside CREDITS now (17 Dec): not on the main menu
g.pick({ id: 'main' }); assert(!g.menu.items.some(it => it.id === 'dev') && g.menu.items.some(it => it.id === 'credits'), 'main menu: CREDITS, no DEV');
g.pick({ id: 'credits' }); assert(g.menu.page === 'credits' && g.menu.items.some(it => it.id === 'dev') && g.menu.items.some(it => /MODELS: /.test(it.label)), 'CREDITS: the artists, and DEV at the bottom');
// DEV is locked to the creators (17 Dec): a PIN keypad, checked by the Worker; a wrong PIN stays locked, the right one opens DEV
{ const f0 = globalThis.fetch; globalThis.fetch = async (u, o) => u === '/api/dev' ? { ok: JSON.parse(o.body).pin === '2468', json: async () => ({ ok: JSON.parse(o.body).pin === '2468' }) } : f0(u, o);
  g.pick({ id: 'dev' }); assert(g.menu.page === 'devlock', 'DEV asks for the PIN');
  for (const c of '1111') g.pick({ id: 'p' + c }); await g.devUnlock(); assert(g.menu.page === 'devlock' && g.menu.status === 'WRONG PIN', 'wrong PIN: still locked');
  for (const c of '2468') g.pick({ id: 'p' + c }); await g.devUnlock(); assert(g.menu.page === 'dev', 'right PIN: DEV opens'); assert(!g.menu.items.some(it => /^(mis|htest):/.test(it.id)) && g.menu.items.length <= 8, 'no map or hero test rows (26 Dec)'); g.pick({ id: 'pvp:frames' }); assert(['cave', 'junglepvp', 'battlepvp', 'prisonpvp'].every(k => g.menu.items.some(it => it.id === 'go:' + k)), 'the frame test, in DEV only'); assert(g.menu.items.some(it => it.id === 'dev'), 'back to DEV'); g.pick({ id: 'dev' });
  globalThis.fetch = f0; }
// the player's Meta account: installed from the store, the save moves to 'meta<id>' (this headset's merged into it)
{ const f0 = globalThis.fetch, sent = []; globalThis.fetch = async (u, o) => /^\/api\/progress\//.test(u) ? (sent.push([u, o && o.method]), { ok: true, json: async () => ({ v: 1, done: ['jungle'] }) }) : f0(u, o);
  globalThis.getDigitalGoodsService = async () => ({ getLoggedInUserId: async () => '27411390212345678' });
  await g.linkAccount(); assert(g.pid === 'meta27411390212345678' && sent.some(([u, m]) => u === '/api/progress/meta27411390212345678' && m === 'PUT'), 'save moved onto the Meta account');
  delete globalThis.getDigitalGoodsService; globalThis.fetch = f0; }
// DEV > PEDESTALS: the pedestals' detail (light / mid / full), how many at once, how near; the texture atlas readout
{ for (let k = 0; k < 100 && !Object.keys(g.prefabs).some(k => k.startsWith('mid_') && g.prefabs[k]); k++) await new Promise(r => setTimeout(r, 20));
  g.pick({ id: 'dev' }); g.pick({ id: 'ped' }); assert(g.menu.page === 'ped' && g.menu.info[0].startsWith('TEXTURE ATLAS'), 'the pedestals page');
  assert(g.opts.ped.tier === 'full' && g.opts.ped.near === 5 && g.opts.ped.dist === 3, 'pedestals default: FULL, 5 at once, within 3 m (18 Dec)');
  const d0 = g.opts.ped.dist; g.pick({ id: 'ped:dist' }); assert(g.opts.ped.dist !== d0, 'distance changes'); g.pick({ id: 'ped:near' });
  g.opts.ped.tier = 'full'; await g.pedChange('tier'); assert(g.opts.ped.tier === 'lo' && g.displays.every(D => !D.hi || D.c.raptor), 'light: no detailed copies (the Rapture has one copy only)');
  await g.pedChange('tier'); assert(g.opts.ped.tier === 'mid' && g.displays.some(D => D.hi), 'back to mid');
  g.opts.ped = { tier: 'mid', near: 2, dist: 5 }; g.pick({ id: 'main' }); }
step(g, 30);
// desktop: walk forward with W, the firing line stops you
g.input.keys.add('KeyW'); step(g, 72 * 10); g.input.keys.delete('KeyW');   // from the south end of the hall, over the ring, through the range doorway
assert(g.p.body[2] > -6.0 && g.p.body[2] < -5.0, 'stopped at the firing line, z=' + g.p.body[2].toFixed(2));
// shoot a target in free practice
const t0 = g.targets[2], tp = t0.o.getPositionWorld([0, 0, 0]); tp[1] += 0.45; shootAt(g, tp);
assert(t0.hits >= 1 && !t0.up, 'target hit and knocked down');
// the drill: pick it from the menu, shoot targets as they pop up
g.pick({ id: 'drill' }); assert.equal(g.drill.state, 'run');
for (let k = 0; k < 12000 && g.drill.state === 'run'; k++) {
  const up = g.targets.findIndex((t, i) => t.up && t.rise > 0.9 && i < 8);
  if (up >= 0) { const p = g.targets[up].o.getPositionWorld([0, 0, 0]); p[1] += 0.45; shootAt(g, p, 2); } else step(g, 2);
}
assert.equal(g.drill.state, 'done'); console.log('drill', g.drill.hits, 'hits in', g.drill.t.toFixed(1), 's, score', g.drill.score());
// the menu, as You Can't Hide: LOBBY, MISSIONS, SETTINGS, DEV, each a page of its own with a way back
assert.deepEqual(g.menu.items.map(it => it.id), ['go:dam', 'lobby', 'missions', 'pvp', 'settings', 'credits', 'fb', 'discord'], 'main page: PLAY NOW (the next mission), lobby, missions, settings, credits (DEV inside it), feedback');
g.pick({ id: 'missions' }); assert.equal(g.menu.page, 'missions'); assert(['drill', 'mis:dam', 'mis:jungle', 'mis:city', 'main'].every(k => g.menu.items.some(it => it.id === k)), 'missions: the drill and the three missions');
await g.menuMission('dam'); assert.equal(g.menu.page, 'mission:dam'); assert(g.menu.items.some(it => it.id === 'go:dam'), 'a mission page has START');
assert(g.mapBoard.visible, 'the mission\'s map shows beside the terminal');
{ const d = g.previewData(g.levelDef || (await import('../js/game/levels/dam.js')).DAM, g.previews.dam); assert(d.route.length > 20 && d.areas.some(a => a.label === 'T4 BOSS') && d.lz && d.boxes.length > 50 && d.objectives.some(o => /LZ/.test(o.text)), 'the preview: buildings, areas, the way through, the exit'); }
step(g, 2); assert(g.mapBoard.visible, 'the preview stays up while its page is open');
g.pick({ id: 'missions' }); step(g, 1); assert(!g.mapBoard.visible, 'back: the map goes');
g.pick({ id: 'main' }); g.pick({ id: 'settings' }); assert(['turn', 'fit', 'moves', 'main'].every(k => g.menu.items.some(it => it.id === k)), 'settings: turning, body fit, moves');
g.pick({ id: 'main' }); g.pick({ id: 'dev' }); assert(g.menu.items.some(it => it.id === 'ped') && !['handedit', 'meshedit', 'rig'].some(k => g.menu.items.some(it => it.id === k)), 'dev: pedestals; the rigging tools are retired');
g.pick({ id: 'main' }); g.pick({ id: 'lobby' }); assert(['quick', 'host', 'join'].every(k => g.menu.items.some(it => it.id === k)), 'lobby: quick play, start a room, join with a code');
g.pick({ id: 'main' }); g.pick({ id: 'settings' });
// menu pointer: looking at the terminal and clicking picks an item
g.p.body = [DM.pos[0] + 2.2, 0, DM.pos[2]]; g.p.feet = g.p.body.slice(); g.placeRig();
const rects = g.menu.layout(), r = rects[g.menu.items.findIndex(it => it.id === 'turn')]; const m = g.menu, px = (r.x + r.w / 2) / m.cw - 0.5, py = 0.5 - (r.y + r.h / 2) / m.ch;
lookAt(g, [DM.pos[0], 1.75 + py * m.h, DM.pos[2] - px * m.w]); const turn0 = g.opts.turn; g.input.mouse.locked = true; g.input.mouse.clicked = true; step(g, 1);
assert.notEqual(g.opts.turn, turn0, 'clicking the TURNING item toggles it'); g.pick({ id: 'turn' }); assert.equal(g.menu.page, 'settings', 'still on the settings page');
// BODY FIT: body and gear nudge 2 cm a press, kept, and reset
{ const hp0 = g.holsterPose('pistol').pos, by0 = (g.tick(1 / 72), g.body.root.getPositionWorld([0, 0, 0])[1]);
  g.pick({ id: 'fit' }); assert.equal(g.menu.page, 'fit');
  g.pick({ id: 'fit:up' }); g.pick({ id: 'fit:up' }); g.pick({ id: 'fit:gup' }); g.pick({ id: 'fit:nfwd' });
  assert.deepEqual([g.opts.fit.up, g.opts.fit.gup, g.opts.fit.gear], [0.04, 0.02, 0.02], 'fit values');
  void by0;
  assert(Math.abs(g.holsterPose('pistol').pos[1] - hp0[1] - 0.06) < 0.005, 'gear moved up with it, plus 2 cm');
  g.pick({ id: 'fit:reset' }); assert.deepEqual(g.opts.fit, { d: 0, up: 0, gear: 0, gup: 0 }); g.pick({ id: 'fit:done' }); assert.equal(g.menu.page, 'settings', 'done: back to settings'); g.pick({ id: 'main' }); }

// ---- mission ----
await g.enterMission(1); assert.equal(g.mode, 'mission');
// trees: the Grand Prix pines (or the low-poly stand-in) at every spot round the town, trunks you can't walk through
{
  const { TREES } = await import('../js/game/levels/dam_trees.js');
  const count = o => (o.name === 'tree' ? 1 : 0) + o.children.reduce((n, c) => n + count(c), 0);
  assert.equal(count(g.levelRoot), TREES.length, 'a tree at every spot');
  const [tx, tz] = TREES[TREES.length - 1], gy = g.world.ground(tx, tz, 60);
  assert(gy > g.L.floorY + 1.5, 'trunk collider stands at ' + tx + ',' + tz);
  console.log('trees', TREES.length, g.treeCards ? 'cut-out cards' : 'low-poly stand-in');
}
{ const l = g.engine.scene.findByName('Sun')[0].getComponent('light'); assert(l.shadows && l.shadowRange >= 150 && l.cascadeCount >= 3, 'sun shadows reach the tall buildings'); }
{ // the map's shiny materials get their gloss, matte ones stay matte
  const mat = n => g.engine.scene.findByName('dam-' + n)[0].getComponents('mesh')[0].material.params;
  assert(mat('window').specularColor[0] > 0.8 && mat('window').shininess > 60, 'glass is glossy');
  assert(mat('metal').specularColor[0] > 0.5 && mat('water').specularColor[0] > 0.6, 'metal and water shine');
  assert(mat('grass').specularColor[0] < 0.1, 'grass stays matte');
  assert(g.mat.red.params.specularColor[0] > 0.6 && g.mat.red.params.diffuseTexture, 'car paint is textured and glossy');
  const far = mat('far'); assert(far.flatTexture && !far.specularColor, 'the canyon backdrop is drawn unlit with its picture');
  assert(!far.fogColor || far.fogColor[3] === 0, 'no haze on the backdrop: ' + far.fogColor);
}
assert(g.enemyChars.every(e => e.c && e.c.ok), 'terrorist rigs found: ' + g.enemyChars.map(e => e.c && e.c.kind + ':' + e.c.ok));
assert(g.hostageChars.every(c => c && c.ok), 'hostage rigs found');
{ const L = g.hostageChars[0]; assert(L.lo !== L.hi, 'hostages have a light copy');
  L.lod(30); assert(L.c === L.lo && !L.hi.visible, 'far: light copy'); L.lod(5); assert(L.c === L.hi && !L.lo.visible, 'near: full model');
  L.lod(15.5); assert(L.c === L.hi, 'no flicker just past the line'); L.lod(17); assert(L.c === L.lo, 'and back to the light copy');
  assert(g.enemyChars.some(e => e.c && e.c.kind === 'thug' && e.c.lo !== e.c.hi) || !g.enemyChars.some(e => e.c && e.c.kind === 'thug'), 'thugs have a light copy'); }
step(g, 72);
const M = g.mission;
// kill every terrorist from close range (teleport next to each, aim at the head)
for (const e of M.enemies) {
  for (let k = 0; k < 6 && e.alive; k++) {
    const f = forward(e.yaw), spot = [e.pos[0] + f[0] * 4, e.pos[1], e.pos[2] + f[2] * 4];
    g.p.body = g.world.move(e.pos, f[0] * 3.5, f[2] * 3.5); g.p.feet = g.p.body.slice(); g.placeRig(); void spot;
    if (g.inBossArena()) { g.p.body = g.world.move(e.pos, -f[0] * 3.5, -f[2] * 3.5); g.p.feet = g.p.body.slice(); g.placeRig(); }   // not from inside the boss's office: no guns in there
    if (g.guns.rifle.rounds < 3) { g.input.pressedKeys.add('KeyR'); step(g, 72 * 1.5); }
    g.p.hp = 100; g.p.alive = true;   // the test is about our shooting, not theirs
    shootAt(g, [e.pos[0], e.pos[1] + 1.25, e.pos[2]], 4);
  }
}
console.log('kills', M.kills, '/', M.enemies.length, 'hp', g.p.hp.toFixed(0), 'ammo', g.guns.rifle.mag, '+', g.guns.rifle.reserve);
assert(M.enemies.filter(e => e.alive && !e.boss).length <= 2, 'most terrorists down');
assert(M.enemies.some(e => e.boss && e.alive), 'the businessman shrugs off the bullets (hand to hand only)');
{ // step into his office: your guns are gone until he's down; step out and they're back
  const B = M.enemies.find(e => e.boss), A = B.boss.arena, keep = g.p.body.slice();
  g.p.body = [(A.x0 + A.x1) / 2, B.pos[1], A.z1 - 0.8]; g.p.feet = g.p.body.slice(); g.placeRig(); g.gunId = 'rifle'; step(g, 3);
  assert(g.inBossArena() && g.unarmed() && !g.gunId, 'in the office: no guns');
  g.p.body = keep; g.p.feet = keep.slice(); g.placeRig(); step(g, 3); assert(!g.inBossArena() && !g.unarmed(), 'out of it: armed again'); g.p.hp = 100; g.p.alive = true; }
for (const e of M.enemies) if (e.alive) M.hitEnemy(e.id, 'head', 500, 'me', 0, null, null, !!e.boss);   // the boss: hand to hand (150 a blow)
for (const e of M.enemies) while (e.boss && e.alive) M.hitEnemy(e.id, 'body', 1000, 'me', 0, null, null, true);
// reload on desktop
g.input.pressedKeys.add('KeyR'); step(g, 72 * 2); assert(g.guns.rifle.hasMag && g.guns.rifle.mag === 30, 'reloaded');
// disarm charges and free hostages by holding F next to them
const hold = (pos) => { g.p.body = g.world.move([pos[0], pos[1] - 0.6, pos[2]], 0, 0); g.p.feet = g.p.body.slice(); g.placeRig(); lookAt(g, pos); g.input.keys.add('KeyF'); step(g, 72 * 3.4); g.input.keys.delete('KeyF'); };
for (const c of M.charges) { hold([c.pos[0] + Math.sin(c.yaw) * 0.9, c.pos[1], c.pos[2] + Math.cos(c.yaw) * 0.9]); }   // in front of it (its face is its local +z)
console.log('charges', M.charges.map(c => c.armed ? 'ARMED ' + c.prog.toFixed(2) : 'safe'));
assert(M.charges.every(c => !c.armed), 'all charges disarmed');
for (const h of M.hostages) hold([h.pos[0] - 1.0, h.pos[1] + 0.9, h.pos[2]]);
assert(M.hostages.every(h => h.freed), 'hostages freed'); assert.equal(M.phase, PHASE.EXTRACT);
// (18 Dec) every objective done: you're told how far and which way the helicopter is, again every 20 s until you're there
{ const nag = () => g.msgs.filter(x => /GET TO THE HELICOPTER: \d+ M (NORTH|SOUTH|EAST|WEST)/.test(x.text)).length;
  step(g, 2); assert(g.msgs.some(x => /^ALL OBJECTIVES DONE - GET TO THE HELICOPTER/.test(x.text)), 'told to get to the helicopter: ' + g.msgs.map(x => x.text).join(' | '));
  const n0 = nag(); step(g, 72); assert.equal(nag(), n0, 'not every frame'); g.exfilT -= 21000; g.msgs.length = 0; step(g, 2); assert.equal(nag(), 1, 'reminded after 20 s'); }
// (20 Dec) the helicopter is 1.5x (the file shrinks itself to 0.63) and both rotors spin, found by the model's own node names
{ assert(g.heliRotor && g.heliTail, 'Top_Rotor and Back_Rotor found in heli.glb');
  const r0 = g.heliRotor.r ? g.heliRotor.r.slice() : null, t0 = g.heliTail.r ? g.heliTail.r.slice() : null; step(g, 9);
  assert(g.heliRotor.r && JSON.stringify(g.heliRotor.r) !== JSON.stringify(r0) && Math.abs(g.heliRotor.r[1]) > 0 && g.heliRotor.r[0] === 0, 'main rotor turns about the mast');
  assert(g.heliTail.r && JSON.stringify(g.heliTail.r) !== JSON.stringify(t0) && Math.abs(g.heliTail.r[0]) > 0 && g.heliTail.r[1] === 0, 'tail rotor turns about its side axis');
  const hs = g.heli.children[0].s || g.heli.children[0].scale; assert(hs && Math.abs(hs[0] - 1.5) < 1e-6, 'helicopter at 1.5x: ' + hs); }
g.p.body = g.world.move(M.def.lz, 0, 0); g.p.feet = g.p.body.slice(); g.placeRig();
step(g, 72 * 12);
console.log('phase', M.phase, M.reason, 'hostages safe', M.hostages.map(h => h.safe));
assert.equal(M.phase, PHASE.WON); assert.equal(g.menu.page, 'end');
g.pick({ id: 'dojo' }); assert.equal(g.mode, 'dojo');

// ---- co-op: host + client ----
const A = await newGame(), B = await newGame();
A.pick({ id: 'host' }); await new Promise(r => setTimeout(r, 5)); assert(A.net.online && A.net.isHost, 'host online');
B.pick({ id: 'join' }); for (const ch of A.net.code) B.pick({ id: 'k' + ch }); await new Promise(r => setTimeout(r, 5));
assert(B.net.online && !B.net.isHost, 'client joined'); assert.equal(A.net.peers.size, 1);
step(A, 10); step(B, 10);
// the lobby: who's in, the code for friends, the host's switch for strangers
A.pick({ id: 'lobby' }); assert(A.menu.items.some(it => /ROOM CODE: /.test(it.label)) && A.menu.items.filter(it => it.disabled && it.note === 'HOST').length === 1, 'lobby: the code, and who hosts');
assert(A.net.open, 'a room starts open to strangers'); let sentOpen = null; const s0 = A.net.send.bind(A.net); A.net.send = m => { if (m.t === 'open') sentOpen = m.open; s0(m); };
A.pick({ id: 'open' }); assert(sentOpen === false && !A.net.open, 'the host closes it to strangers'); A.pick({ id: 'open' }); assert(sentOpen === true && A.net.open, 'and opens it'); A.net.send = s0;
B.pick({ id: 'missions' }); await B.menuMission('dam'); assert(B.menu.items.find(it => it.id === 'go:dam').disabled, 'only the host starts a mission');
B.pick({ id: 'go:dam' }); assert.equal(B.mode, 'dojo', 'a client can\'t start one');
A.pick({ id: 'missions' }); await A.menuMission('dam'); A.pick({ id: 'go:dam' }); await new Promise(r => setTimeout(r, 30)); await new Promise(r => setTimeout(r, 30));
assert.equal(A.mode, 'mission'); assert.equal(B.mode, 'mission', 'client followed the host into the mission');
for (let k = 0; k < 72 * 2; k++) { A.tick(1 / 72); B.tick(1 / 72); }
assert(A.remotes.size === 1 && [...A.remotes.values()][0].show, 'host sees the client hero');
assert(B.remotes.size === 1 && [...B.remotes.values()][0].show, 'client sees the host hero');
{ B.setHero('mcclane'); assert(!A.prefabs[HEROES_T.mcclane.rig], 'the host hasn\'t loaded him yet'); for (let k = 0; k < 30; k++) { await new Promise(r => setTimeout(r, 10)); A.tick(1 / 72); B.tick(1 / 72); }
  const rk = [...A.remotes.values()][0].show.rk, hr = HEROES_T[B.heroId].rig; assert.equal(rk, hr, 'a friend is his hero\'s full model, not the mid copy: ' + rk); B.setHero('jcvd'); for (let k = 0; k < 5; k++) { A.tick(1 / 72); B.tick(1 / 72); } }
assert(Math.abs(B.mission.time - A.mission.time) < 0.5, 'client timer follows the host');
// the client shoots a terrorist: the host applies the damage, the client sees it die through snapshots
const e0 = A.mission.enemies[0];
B.p.body = B.world.move(e0.pos, forward(e0.yaw)[0] * 3, forward(e0.yaw)[2] * 3); B.p.feet = B.p.body.slice(); B.placeRig();
for (let k = 0; k < 8 && A.mission.enemies[0].alive; k++) { lookAt(B, [e0.pos[0], e0.pos[1] + 1.25, e0.pos[2]]); B.input.mouse.locked = true; B.input.mouse.down = true; for (let i = 0; i < 4; i++) { A.tick(1 / 72); B.tick(1 / 72); } B.input.mouse.down = false; for (let i = 0; i < 4; i++) { A.tick(1 / 72); B.tick(1 / 72); } }
for (let k = 0; k < 20; k++) { A.tick(1 / 72); B.tick(1 / 72); }
assert(!A.mission.enemies[0].alive, 'client killed terrorist 0 on the host'); assert(!B.mission.enemies[0].alive, 'client sees it dead');
// the client disarms a charge: work messages reach the host
const c0 = A.mission.charges[0], fx0 = Math.sin(c0.yaw), fz0 = Math.cos(c0.yaw), sx0 = c0.pos[0] + fx0 * 0.7, sz0 = c0.pos[2] + fz0 * 0.7; B.p.body = B.world.move([sx0, B.world.ground(sx0, sz0, c0.pos[1] - 0.8), sz0], 0, 0); B.p.feet = B.p.body.slice(); B.placeRig(); lookAt(B, c0.pos);
console.log('client hp before disarm', B.p.hp.toFixed(0), B.p.alive);
B.input.keys.add('KeyF'); for (let k = 0; k < 72 * 4; k++) { B.p.hp = 100; B.p.alive = true; A.tick(1 / 72); B.tick(1 / 72); } B.input.keys.delete('KeyF');
assert(!A.mission.charges[0].armed && !B.mission.charges[0].armed, 'client disarmed charge 0 (host prog ' + A.mission.charges[0].prog.toFixed(2) + ')');
// the client as Castor with his second pistol out: the host sees a gun in each of his hands
{
  B.setHero('noir'); for (let k = 0; k < 10; k++) { A.tick(1 / 72); B.tick(1 / 72); }
  assert(B.dual, 'Castor has his second pistol'); const dg = B.dualGun; B.dualGun = () => {};   // his hand drawing it is VR-only (vr.test); here: drawn, in his left hand
  B.dual.out = true; B.dual.obj.setPositionWorld([B.p.body[0] - 0.3, B.p.body[1] + 1.1, B.p.body[2] - 0.3]); for (let k = 0; k < 20; k++) { A.tick(1 / 72); B.tick(1 / 72); }
  const rB = [...A.remotes.values()][0]; assert(rB.show.dual && rB.show.dual.active, 'the host sees his left-hand gun');
  const dp = rB.show.dual.getPositionWorld([0, 0, 0]), mp = B.dual.obj.getPositionWorld([0, 0, 0]); assert(Math.hypot(dp[0] - mp[0], dp[1] - mp[1], dp[2] - mp[2]) < 0.05, 'where his hand has it');
  B.dual.out = false; for (let k = 0; k < 20; k++) { A.tick(1 / 72); B.tick(1 / 72); } assert(!rB.show.dual.active, 'and holstered, gone'); B.dualGun = dg;
  // West Pipes with the sword in his free hand beside the SMG (VR only: held here): the host sees the sword too
  { B.setHero('blade'); for (let k = 0; k < 5; k++) { A.tick(1 / 72); B.tick(1 / 72); }
    Object.defineProperty(B, 'offBlade', { configurable: true, get: () => true, set() {} }); B.gunId = 'pistol';
    for (let k = 0; k < 20; k++) { A.tick(1 / 72); B.tick(1 / 72); }
    assert(rB.show.dual && rB.show.dual.active && rB.show.dualKind === 2, 'the host sees his sword in his other hand');
    delete B.offBlade; B.offBlade = false; B.setHero('noir'); for (let k = 0; k < 20; k++) { A.tick(1 / 72); B.tick(1 / 72); } }
  // he goes down: a beacon on the ground at his body for everyone; revived, it goes and his model stands back up
  B.p.body = B.world.move(A.p.body, 4, 0); B.p.feet = B.p.body.slice(); B.placeRig(); for (let k = 0; k < 20; k++) { A.tick(1 / 72); B.tick(1 / 72); }   // close by: his body falls as a ragdoll (within 30 m)
  B.p.hp = 0; B.p.alive = false; for (let k = 0; k < 72; k++) { B.p.alive = false; A.tick(1 / 72); B.tick(1 / 72); }
  assert(rB.beacon && rB.beacon.active, 'a beacon over the downed teammate'); const bp = rB.beacon.getPositionWorld([0, 0, 0]);
  assert(Math.abs(bp[0] - rB.pose.b[0]) < 1.5 && Math.abs(bp[2] - rB.pose.b[2]) < 1.5 && Math.abs(bp[1] - A.world.ground(bp[0], bp[2], bp[1] + 1)) < 0.05, 'on the ground at his body');
  // he crawls away (0.4 m/s down): his body, the beacon and the place to revive him follow
  { for (let k = 0; k < 72 * 2; k++) { B.p.alive = false; A.tick(1 / 72); B.tick(1 / 72); }   // settled
    // (18 Dec) not a ragdoll any more: he falls face-down, then Mixamo's crawl, his hips low on the floor over where he is
    const cc = rB.show.c, hipsAt = () => cc.b.hips.getPositionWorld([0, 0, 0]);
    assert(!rB.rag && cc.downing && cc.downW === 1, 'down: the crawl clip, not a ragdoll (' + cc.downW + ')');
    { const h = hipsAt(), gy = A.world.ground(rB.pose.b[0], rB.pose.b[2], rB.pose.b[1] + 1); assert(h[1] - gy < 0.6 && Math.hypot(h[0] - rB.pose.b[0], h[2] - rB.pose.b[2]) < 0.5, 'his hips on the floor over his body: ' + (h[1] - gy).toFixed(2) + ' m up'); }
    const ct0 = rB.crawlCT; for (let k = 0; k < 36; k++) { B.p.alive = false; A.tick(1 / 72); B.tick(1 / 72); } assert.equal(rB.crawlCT, ct0, 'still: the crawl holds');
    const b0 = rB.beacon.getPositionWorld([0, 0, 0]), f0 = B.p.body.slice(); B.input.keys.add('KeyD');
    for (let k = 0; k < 72 * 6; k++) { B.p.alive = false; A.tick(1 / 72); B.tick(1 / 72); }
    { const d = [B.p.body[0] - f0[0], 0, B.p.body[2] - f0[2]], fw = forward(rB.crawlYaw), l = Math.hypot(d[0], d[2]);
      assert(rB.crawlCT > ct0 + 2, 'crawling: the clip plays (' + (rB.crawlCT - ct0).toFixed(2) + ' s of it)');
      assert((fw[0] * d[0] + fw[2] * d[2]) / l > 0.9, 'he crawls head-first the way he goes');
      const P = r => cc.b[r].getPositionWorld([0, 0, 0]), h = P('hips'), gy = A.world.ground(h[0], h[2], h[1] + 1), hd = P('head'), ahead = (hd[0] - h[0]) * fw[0] + (hd[2] - h[2]) * fw[2];
      const low = ['head', 'handL', 'handR', 'footL', 'footR', 'hips'].map(r => [r, P(r)[1] - gy]);
      assert(ahead > 0.3 && hd[1] - gy < 0.8, 'face-down, head first: head ' + ahead.toFixed(2) + ' m ahead of his hips, ' + (hd[1] - gy).toFixed(2) + ' m up');
      assert(low.every(([, y]) => y > -0.08 && y < 0.8), 'on the floor, not through it: ' + low.map(([r, y]) => r + ' ' + y.toFixed(2)).join(', ')); }
    B.input.keys.delete('KeyD');
    for (let k = 0; k < 72; k++) { B.p.alive = false; A.tick(1 / 72); B.tick(1 / 72); }
    const moved = Math.hypot(B.p.body[0] - f0[0], B.p.body[2] - f0[2]), b1 = rB.beacon.getPositionWorld([0, 0, 0]);
    assert(moved > 1.5, 'he crawled ' + moved.toFixed(2) + ' m');
    assert(Math.hypot(b1[0] - b0[0], b1[2] - b0[2]) > 1.2 && Math.hypot(b1[0] - B.p.body[0], b1[2] - B.p.body[2]) < 0.9, 'the beacon followed him: ' + Math.hypot(b1[0] - B.p.body[0], b1[2] - B.p.body[2]).toFixed(2) + ' m off'); }
  let reset = 0; const c = rB.show.c, rp = c.resetPose; c.resetPose = function () { reset++; return rp && rp.apply(this, arguments); };
  B.p.hp = 100; B.p.alive = true; for (let k = 0; k < 30; k++) { A.tick(1 / 72); B.tick(1 / 72); }
  assert(!rB.beacon.active, 'the beacon goes when he is up'); assert(reset >= 1 && !rB.show.c.downing, 'his model is reset to standing after the crawl');
  // (17 Dec) his connection drops mid-mission (a Worker update restarts the rooms): he's told, isn't left running his own copy,
  // and is back in the same room and mission with the host a moment later
  { const code = A.net.code, ws = B.net.ws, room = rooms.get(code), said = []; const sy = B.say.bind(B); B.say = t => { said.push(t); sy(t); };
    room.splice(room.indexOf(ws), 1); A.net.ws.deliver({ t: 'leave', id: ws.id, host: A.net.id }); ws.onclose({ code: 1006, reason: '' });
    assert.equal(B.net.status, 'reconnecting'); assert(!B.net.isHost, 'a guest stays a guest while it reconnects'); assert(said.some(t => /CONNECTION LOST/.test(t)), 'he is told');
    for (let k = 0; k < 40 && !B.net.online; k++) { await new Promise(r => setTimeout(r, 50)); A.tick(1 / 72); B.tick(1 / 72); }
    assert(B.net.online && B.net.code === code && !B.net.isHost && A.net.peers.size === 1, 'back in the same room, the host still hosting');
    for (let k = 0; k < 10 && B.mode !== 'mission'; k++) await new Promise(r => setTimeout(r, 30));
    for (let k = 0; k < 72; k++) { A.tick(1 / 72); B.tick(1 / 72); }
    assert(B.mode === 'mission' && A.remotes.size === 1 && B.remotes.size === 1, 'in the mission together again'); assert(said.some(t => /RECONNECTED/.test(t)));
    B.say = sy; }
  // leaving on purpose isn't retried
  { const n0 = new (await import('../js/game/net.js')).Net(); n0.connect('ZZZZ'); await new Promise(r => setTimeout(r, 5)); n0.close(); await new Promise(r => setTimeout(r, 400)); assert.equal(n0.status, 'offline'); }
  // he kicks: the host sees his model's leg go out
  B.setHero('jcvd'); for (let k = 0; k < 10; k++) { A.tick(1 / 72); B.tick(1 / 72); }
  const rk = [...A.remotes.values()][0]; let kicked = 0; const ks = A.net.send.bind(A.net);
  B.input.pressedKeys.add('KeyF'); for (let k = 0; k < 20; k++) { A.tick(1 / 72); B.tick(1 / 72); if (rk.show.c.gait && rk.show.c.gait.kick > 0) kicked++; }
  assert(kicked > 0, 'the host sees his kick');
  // (21 Dec) his punch lands: the host sees the dust where it hit (and hears it)
  { const got = [], sa = A.smokeAt.bind(A); A.smokeAt = (p, sz, l) => { got.push([p, sz]); return sa(p, sz, l); };
    const tp = [B.p.body[0] + 1, B.p.body[1], B.p.body[2]]; B.landStrike({ target: { pos: tp, id: 'x' }, dmg: 0, combo: 0 }, 'impact_2');
    for (let k = 0; k < 20 && !got.length; k++) { A.tick(1 / 72); B.tick(1 / 72); await new Promise(r => setTimeout(r, 1)); }
    assert(got.length === 1 && Math.hypot(got[0][0][0] - tp[0], got[0][0][2] - tp[2]) < 0.4 && got[0][1] >= 2, 'the host sees his punch land: ' + JSON.stringify(got));
    A.smokeAt = sa; }
}
// host leaves: client is promoted
A.net.close(); B.net.receive({ t: 'leave', id: A.net.id, host: B.net.id }); assert(B.net.isHost, 'client becomes host');
// the jungle base loads from the menu: the map, its jeep and the blow-up-able parts, terrorists, hostages, C4 hidden until planted
{
  B.pick({ id: 'jungle' }); for (let k = 0; k < 50 && B.mode !== 'mission'; k++) await new Promise(r => setTimeout(r, 20));
  assert.equal(B.mode, 'mission'); assert.equal(B.levelId, 'jungle'); assert.equal(B.mission.def.chargeWord, 'C4');
  for (const n of ['jg-mast', 'jg-dump']) assert(B.mapRoot.findByNameRecursive(n).length === 1, n + ' in the map');
  for (let k = 0; k < 10; k++) B.tick(1 / 72);
  assert(B.p.body[2] > 195, 'you start by the jeep at the road\'s south end');
  assert(B.charges.every(v => !v.o.active), 'no C4 on show before it is planted');
  const backup = B.mission.enemies.filter(e => e.state === 'off'); assert(backup.length === 5 && backup.every(e => !B.enemyChars[e.id].c || !B.enemyChars[e.id].c.visible), 'the backup squad is hidden');
  // plant on the radio mast, it goes off: the mast is gone
  const ri = B.mission.def.charges.findIndex(c => c.zone === 'radio'); B.mission.work('disarm', ri, 'b', 3.1); for (let k = 0; k < 72 * 13; k++) B.tick(1 / 72);
  assert(B.mission.charges[ri].boomed && !B.mapRoot.findByNameRecursive('jg-mast')[0].active, 'the radio mast blew up and is gone');
}
// downtown: by day, then by night from the mission page's TIME button: the lamps' pools and four street lights come on
{
  const C = await newGame(); C.pick({ id: 'mis:city' }); assert(C.menu.items.some(it => it.id === 'tod:city' && it.label === 'TIME: DAY'), 'the city has a DAY / NIGHT button');
  C.pick({ id: 'go:city' }); for (let k = 0; k < 50 && C.mode !== 'mission'; k++) await new Promise(r => setTimeout(r, 20));
  assert.equal(C.levelId, 'city'); assert(!C.night && !C.cityLamps, 'by day: no street lights');
  for (let k = 0; k < 10; k++) C.tick(1 / 72);
  assert(C.p.body[0] > 60 && Math.abs(C.p.body[2] - 132) < 4, 'you start at the quiet east end of the first cross street'); assert(C.mission.enemies.length > 20 && C.mission.charges.length === 5 && C.mission.hostages.length === 10, 'terrorists, five bombs (one in the old boss office), ten hostages (street, club, police HQ, marina, tower)');
  // the tower: the boss on the top floor, the helipad LZ on the roof, the street hostages make for the plaza
  { const M = C.mission, D = C.levelDef, boss = M.enemies.find(e => e.hvt);
    assert(boss && boss.pos[1] > 122 && boss.boss && boss.boss.edges && M.def.lz[1] > 122, 'the boss is on the roof (hand to hand, the edges a drop) and the chopper lands there');
    { // the rooftop finale: knock him against the knee-high parapet and over he goes; nobody catches him: he falls. Caught: pull him
      // up and he's captured; hold on too long and you go over with him (the mission is lost)
      const { Mission: MS, LEDGE } = await import('../js/game/mission.js');
      const run = () => { const m = new MS(M.def, C.world, 5), B = Object.assign(m.enemies.find(e => e.boss), { punchT: 0.3 }), A = B.boss.arena, pl = { id: 'a', feet: [A.x0 + 1.2, A.y0 + 1, B.pos[2]], head: [A.x0 + 1.2, A.y0 + 2.6, B.pos[2]], alive: true };
        pl.feet[1] = B.pos[1]; pl.head[1] = B.pos[1] + 1.6; m.update(0.1, [pl]); B.pos = [A.x0 + 0.5, B.pos[1], B.pos[2]]; return { m, B, A, pl }; };
      let { m, B, pl } = run(); assert(m.hitEnemy(B.id, 'body', 55, 'a', 1.6, [-1.2, 0, 0], null, true) && B.ledge && B.alive, 'kicked against the parapet: over it, hanging on');
      let evs = []; for (let t = 0; t < LEDGE.catch + 0.5; t += 0.1) evs = evs.concat(m.update(0.1, [pl])); assert(!B.alive && B.fell && evs.some(e => e.t === 'kill' && e.fell), 'nobody caught him: he fell');
      ({ m, B, pl } = run()); m.hitEnemy(B.id, 'body', 55, 'a', 1.6, [-1.2, 0, 0], null, true); assert.equal(m.work('ledge-grab', B.id, 'a', 0), 1, 'caught him');
      for (let t = 0; t < 2; t += 0.1) m.update(0.1, [pl]); assert(B.ledge && B.alive, 'held: still hanging on');
      assert.equal(m.work('ledge-up', B.id, 'a', 0), 1); assert(B.captured && !B.alive && B.pos[0] > B.boss.arena.x0, 'pulled up: captured, back on the roof');
      ({ m, B, pl } = run()); m.hitEnemy(B.id, 'body', 55, 'a', 1.6, [-1.2, 0, 0], null, true); m.work('ledge-grab', B.id, 'a', 0);
      evs = []; for (let t = 0; t < LEDGE.hold + 0.5; t += 0.1) evs = evs.concat(m.update(0.1, [pl])); assert(m.phase === PHASE.LOST && evs.some(e => e.t === 'ledgeOver'), 'held on too long: you went over with him, mission lost');
      ({ m, B, pl } = run()); m.hitEnemy(B.id, 'body', 55, 'a', 1.6, [-1.2, 0, 0], null, true); m.work('ledge-grab', B.id, 'a', 0); m.work('ledge-drop', B.id, 'a', 0); assert(!B.alive && B.fell, 'let go: he falls');
      ({ m, B, pl } = run()); m.hitEnemy(B.id, 'body', 55, 'a', 1.6, [-1.2, 0, 0], null, true); { const y0 = B.pos[1]; let top = y0; for (let t = 0; t < 1.6; t += 0.1) { m.update(0.1, [pl]); top = Math.max(top, B.pos[1]); } assert(top > y0 + 0.3 && B.ledge, 'on his own: he pulls himself up to climb back'); }
      for (let t = 0; t < LEDGE.catch + 4; t += 0.1) m.update(0.1, [pl]); assert(!B.alive && B.fell && B.landed, 'and slips: off the roof, all the way down');
      ({ m, B, pl } = run()); m.hitEnemy(B.id, 'body', 55, 'a', 1.6, [-1.2, 0, 0], null, true); assert(m.hitEnemy(B.id, 'body', 30, 'a', 0, null, null, true) && !B.alive && B.fell, 'a kick to the hanging boss: off he goes');
      const sn = m.snapshot(); assert(sn.en[B.id].length >= 14, 'the ledge state goes out in the snapshot');
    }
    { // the same through the game, on a desktop: knock him over, catch him (H), pull him up (hold S): captured and drawn on his knees
      const m = C.mission, B = m.enemies.find(e => e.boss), A = B.boss.arena, keepB = C.p.body.slice(), keepF = C.p.feet.slice();
      C.p.body = [A.x0 + 1.3, B.pos[1], -100]; C.p.feet = C.p.body.slice(); C.placeRig(true); B.pos = [A.x0 + 0.5, B.pos[1], -100]; C.gunId = null;
      for (let k = 0; k < 3; k++) C.tick(1 / 72);
      assert(C.inBossArena() && C.unarmed(), 'on the roof: no guns');
      m.hitEnemy(B.id, 'body', 55, C.net.id || 'me', 1.6, [-1.2, 0, 0], null, true); for (let k = 0; k < 3; k++) C.tick(1 / 72);
      assert(B.ledge, 'over the edge');
      C.input.pressedKeys.add('KeyH'); C.input.keys.add('KeyH'); C.tick(1 / 72); assert(C.ledgeHold && B.ledge.by, 'caught him (H)');
      C.input.keys.add('KeyS'); for (let k = 0; k < 72 * 3.5 && !B.captured; k++) C.tick(1 / 72);
      C.input.keys.delete('KeyS'); C.input.keys.delete('KeyH');
      assert(B.captured && !C.ledgeHold, 'pulled him up: captured'); for (let k = 0; k < 3; k++) C.tick(1 / 72);
      C.p.body = keepB; C.p.feet = keepF; C.placeRig(true); C.tick(1 / 72);
    }
    assert(M.hostages.filter(h => h.end).length === 8 && M.hostages.filter(h => h.pos[1] > 117).length === 2, 'eight hostages walk out to the street, two are held up the tower');
    // a freed tower hostage walks round the core, up the stair and out onto the helipad
    const h = M.hostages.find(q => q.pos[1] > 117), W = C.world, path = h.path.concat([M.def.lz]); let pos = h.pos.slice(), wp = 0;
    for (let k = 0; k < 72 * 60 && wp < path.length; k++) { const to = [path[wp][0] - pos[0], 0, path[wp][2] - pos[2]], d = Math.hypot(to[0], to[2]); if (d < 0.5) { wp++; continue; } const st = Math.min(d, 4 / 72); pos = W.move(pos, to[0] / d * st, to[2] / d * st, 0.25, 1.7); }
    assert(wp === path.length && Math.abs(pos[1] - M.def.lz[1]) < 0.2, 'a tower hostage reaches the helipad: ' + pos.map(v => v.toFixed(1)) + ' wp ' + wp);
    // the lift: stand in the car, after a moment you're on the top floor; step out, step back in, down to the lobby
    const L = D.lifts[0], saved = [C.p.feet.slice(), C.p.body.slice()];
    C.p.feet = L.down.slice(); C.p.body = L.down.slice(); C.placeRig(true); C.lift = null; for (let k = 0; k < 72 * 2; k++) C.liftTick(1 / 72);
    assert(Math.abs(C.p.feet[1] - L.up[1]) < 0.01, 'the lift takes you to the top floor: ' + C.p.feet[1]);
    for (let k = 0; k < 72 * 2; k++) C.liftTick(1 / 72); assert(C.p.feet[1] > 117, 'and you stay there until you step out and back in');
    C.lift.armed = true; C.lift.t = 0; for (let k = 0; k < 72 * 2; k++) C.liftTick(1 / 72); assert(C.p.feet[1] < 1, 'and back down to the lobby');
    // the lobby is open: from the plaza you walk in through the front doors to the lifts
    let q = [33, 0, -80]; for (let k = 0; k < 1000; k++) { const to = [L.down[0] - q[0], L.down[2] - q[2]], d = Math.hypot(...to); if (d < 0.3) break; q = W.move(q, to[0] / d * 0.05, to[1] / d * 0.05, 0.25, 1.7); }
    assert(Math.hypot(q[0] - L.down[0], q[2] - L.down[2]) < 0.5, 'walk in off the plaza to the lift: ' + q.map(v => v.toFixed(1)));
    // John Mcellans' vent: only he fits, crouched (0.75 m tall: the ducts are 0.9 m); a standing hero is stopped at the intake
    { const V = D.vent || {}, walk = (q, to, H, n = 3000) => { for (let k = 0; k < n; k++) { const dx = to[0] - q[0], dz = to[2] - q[2], d = Math.hypot(dx, dz); if (d < 0.15) break; q = W.move(q, dx / d * 0.05, dz / d * 0.05, 0.25, H); } return q; };
      const Vp = (await import('../js/game/levels/city_layout.js')).P.vent, out = [Vp.intake[0] - 1.5, 0, Vp.intake[2]];
      let q = walk(out.slice(), Vp.ladder, 1.7); assert(q[0] < Vp.intake[0] + 0.3, 'standing, you don\'t fit in the vent: ' + q.map(v => v.toFixed(1)));
      q = walk(out.slice(), Vp.ladder, 0.75); assert(Math.hypot(q[0] - Vp.ladder[0], q[2] - Vp.ladder[2]) < 0.3, 'crouched, John Mcellans crawls through to the ladder: ' + q.map(v => v.toFixed(1)));
      C.setHero('mcclane'); C.setCrouch(true); C.lift = null; C.p.feet = Vp.ladder.slice(); C.p.body = Vp.ladder.slice(); C.placeRig(true);
      for (let k = 0; k < 72 * 2; k++) C.liftTick(1 / 72); assert(Math.abs(C.p.feet[1] - Vp.roofDown[1]) < 0.01, 'up the ladder onto the lift\'s roof: ' + C.p.feet[1]);
      for (let k = 0; k < 72 * 4; k++) C.liftTick(1 / 72); assert(Math.abs(C.p.feet[1] - Vp.roofUp[1]) < 0.01, 'riding the roof up the shaft: ' + C.p.feet[1]);
      q = walk(C.p.feet.slice(), [Vp.roofUp[0] - 2.2, Vp.roofUp[1], Vp.roofUp[2] - 0.6], 0.75); q = walk(q, [Vp.roofUp[0] - 5, 0, Vp.roofUp[2] - 0.6], 0.75); q = walk(q, Vp.hatch, 0.75);
      assert(Math.hypot(q[0] - Vp.hatch[0], q[2] - Vp.hatch[2]) < 0.3 && Math.abs(q[1] - Vp.hatch[1]) < 0.05, 'through the plenum to the grille: ' + q.map(v => v.toFixed(2)));
      C.p.feet = q.slice(); C.p.body = q.slice(); C.lift = null; for (let k = 0; k < 72 * 2; k++) C.liftTick(1 / 72);
      const top = C.mission.enemies.filter(e => e.pos[1] > 117 && e.pos[1] < 121 && e.state !== 'dead');   // the top floor (the boss is on the roof)
      assert(Math.abs(C.p.feet[1] - Vp.office[1]) < 0.01 && top.length && top.every(e => e.blind), 'dropped into the boss\'s office; the guards up there don\'t know: ' + C.p.feet[1] + ' ' + top.map(e => e.state + e.blind));
      C.mission.noise.push({ pos: C.p.feet.slice(), src: 'me', t: 1 }); for (const e of top) C.mission.think(e, 0.02, []); assert(top.every(e => !e.blind), 'a shot wakes them');
      C.setCrouch(false); C.setHero('jcvd'); }
    C.p.feet = saved[0]; C.p.body = saved[1]; C.placeRig(true); }
  // ragdolls (ragdoll.js): a terrorist shot dead near you plays 0.2 s of his death clip, then falls limp, pushed by the shot, and settles on the floor
  { const M = C.mission, i = M.enemies.findIndex(e => e.alive && e.pos[1] < 3), e = M.enemies[i], ec = C.enemyChars[i];
    const keep = [C.p.feet.slice(), C.p.body.slice()]; C.p.feet = [e.pos[0] + 4, e.pos[1], e.pos[2]]; C.p.body = C.p.feet.slice(); C.placeRig(true);
    M.hitEnemy(i, 'head', 500, C.net.id || 'me'); step(C, 30); assert(ec.rag, 'his body went limp (a ragdoll)');
    step(C, 72 * 6); const hp = ec.rag.get(0); assert(ec.rag.asleep && hp[1] < e.pos[1] + 0.45 && hp[1] > e.pos[1] - 0.2, 'it settled on the floor: hips at ' + hp.map(v => v.toFixed(2)) + ' (feet ' + e.pos[1].toFixed(2) + ')');
    const hd = ec.c.c.b.head.getPositionWorld([0, 0, 0]); assert(hd[1] < e.pos[1] + 0.6, 'his head is down too: ' + hd[1].toFixed(2));
    C.p.feet = keep[0]; C.p.body = keep[1]; C.placeRig(true); step(C, 40); }
  // stage 3: the club, the police HQ and the marina. Every hostage there walks out to the street; the water can't be walked on
  { const M = C.mission, W = C.world;
    for (const h of M.hostages.filter(q => q.end && q.pos[1] < 3)) {
      const path = h.path.concat([h.end]); let pos = h.pos.slice(), wp = 0;
      for (let k = 0; k < 72 * 120 && wp < path.length; k++) { const to = [path[wp][0] - pos[0], 0, path[wp][2] - pos[2]], d = Math.hypot(to[0], to[2]); if (d < 0.5) { wp++; continue; } const st = Math.min(d, 4 / 72); pos = W.move(pos, to[0] / d * st, to[2] / d * st, 0.25, 1.7); }
      assert(wp === path.length, 'a hostage walks out from ' + h.pos.map(v => v.toFixed(1)) + ': stuck at ' + pos.map(v => v.toFixed(1)) + ' wp ' + wp + '/' + path.length);
    }
    // every street slot (one is picked at random each run) has a clear way to the police line on the plaza
    { const { CITY } = await import('../js/game/levels/city.js'), { wayOut } = await import('../js/game/levels/dam.js');
      const ways = { nodes: Object.fromEntries(Object.entries(CITY.ways.nodes).map(([k, v]) => [k, v.length === 3 ? [v[0], v[2]] : v])), links: CITY.ways.links };
      for (const h of CITY.hostageSlots) { const path = wayOut(h.node, () => 0, ways).concat([[33, 0, -78]]); let pos = h.pos.slice(), wp = 0;
        for (let k = 0; k < 72 * 200 && wp < path.length; k++) { const to = [path[wp][0] - pos[0], 0, path[wp][2] - pos[2]], d = Math.hypot(to[0], to[2]); if (d < 0.5) { wp++; continue; } const st = Math.min(d, 4 / 72); pos = W.move(pos, to[0] / d * st, to[2] / d * st, 0.25, 1.7); }
        assert(wp === path.length, 'street hostage ' + h.node + ' reaches the plaza: stuck at ' + pos.map(v => v.toFixed(1))); } }
    let q = [-90, 0, 10]; for (let k = 0; k < 200; k++) q = W.move(q, -0.1, 0, 0.25, 1.7); assert(q[0] > -97.5, 'the quay edge: no walking on water ' + q[0]);
    q = [-98, 0, 0]; for (let k = 0; k < 300; k++) q = W.move(q, -0.1, 0, 0.25, 1.7); assert(q[0] < -120 && Math.abs(q[1]) < 0.01, 'out along a pier: ' + q.map(v => v.toFixed(1)));
    const kinds = C.hostageChars.map(c => c && c.kind); assert(kinds.includes('cop_m') && kinds.includes('civ_f1') && kinds.filter(k => k && k.startsWith('civ')).length >= 6, 'You Can\'t Hide\'s civilians and police are the hostages: ' + kinds);
    assert(M.charges.filter(c => c.wires).length === 4 && M.enemies.filter(e => e.bomber !== null).length === 4 && C.charges.filter(v => v.wires).every(v => v.bomb && v.wires.length === 3) && C.charges.every(v => v.bomb), 'four bombs with three wires each, four bombers (and the office bomb: hold grip)');
  }

  const pools = () => { const out = []; const w = o => { if ((o.name || '').startsWith('ct-pool-')) out.push(o); o.children.forEach(w); }; w(C.mapRoot); return out; };
  assert(pools().length && pools().every(o => !o.active), 'the pools of light are off by day');
  // levels of detail: full cars and the 3D ground floors only near you
  const near = (l, r) => Math.hypot(l.x - C.p.feet[0], l.z - C.p.feet[2]) < r;
  const cars = C.lods.filter(l => l.o.name.startsWith('car-')), gfs = C.lods.filter(l => l.o.name.startsWith('bld-'));
  assert(cars.length > 100 && gfs.length > 10, 'cars and buildings are level-of-detail items: ' + cars.length + ', ' + gfs.length);
  assert(cars.filter(l => l.o.active).length < 30 && cars.every(l => !l.o.active || near(l, 40)), 'only the cars near you are full models: ' + cars.filter(l => l.o.active).length);
  const los = C.lods.filter(l => l.o.name.startsWith('carlo-')); assert(los.length === cars.length && cars.every((l, i) => l.o.active !== los[i].o.active), 'each car is either its full model or its far copy, never both');
  const pbs = C.lods.filter(l => /^ct-bldg-pb/.test(l.o.name)); assert(gfs.length > 70 && pbs.length === gfs.length && gfs.every((l, i) => l.o.active !== pbs[i].o.active) && gfs.some(l => l.o.active) && gfs.every(l => !l.o.active || near(l, 35)), 'buildings within 30 m are 3D, the rest their picture box: ' + gfs.filter(l => l.o.active).length + ' ' + gfs.length + ' ' + pbs.length + ' ' + gfs.filter((l, i) => l.o.active === pbs[i].o.active).map(l => l.o.name + '|' + pbs[gfs.indexOf(l)].o.name).slice(0, 4) + ' far ' + gfs.filter(l => l.o.active && !near(l, 35)).map(l => l.o.name).slice(0, 3));
  // terrorists: the light model and the far rifle beyond NPC_NEAR, the full ones near
  for (let k = 0; k < 3; k++) C.tick(1 / 72);
  const ecs = C.mission.enemies.map((e, i) => [e, C.enemyChars[i]]).filter(([e, ec]) => ec && ec.gunFar && e.state !== 'off');
  const dd = e => Math.hypot(e.pos[0] - C.headWorld()[0], e.pos[2] - C.headWorld()[2]);
  { const bad = ecs.filter(([e, ec]) => e.state !== 'dead' && !(dd(e) < 14 || (dd(e) > 68 && !ec.gun.active) || (!ec.gunHi.active && ec.gunFar.active))).map(([e, ec]) => [dd(e).toFixed(0), ec.gunHi.active, ec.gunFar.active, ec.gunNear, e.state, ec.gun.active]); assert(ecs.length > 20 && !bad.length, 'far terrorists carry the light rifle ' + ecs.length + JSON.stringify(bad.slice(0, 4))); }
  assert(C.prefabs.lo_gunman && C.mission.enemies.some((e, i) => e.model === 'gunman' && dd(e) > 20 && C.enemyChars[i].c.c !== C.enemyChars[i].c.hi), 'far gunmen are the light model');
  C.enterDojo(); C.pick({ id: 'mis:city' }); C.pick({ id: 'tod:city' }); assert(C.menu.items.some(it => it.label === 'TIME: NIGHT'), 'TIME switches to NIGHT');
  C.pick({ id: 'go:city' }); for (let k = 0; k < 50 && C.mode !== 'mission'; k++) await new Promise(r => setTimeout(r, 20));
  for (let k = 0; k < 40; k++) C.tick(1 / 72);
  assert(C.night && C.cityLamps && C.cityLamps.lights.length === 4, 'by night: four real street lights'); assert(pools().every(o => o.active), 'the pools of light are on');
  const f = C.p.feet, d = C.cityLamps.lights.map(o => { const p = o.getPositionWorld([0, 0, 0]); return Math.hypot(p[0] - f[0], p[2] - f[2]); }); assert(Math.min(...d) < 40, 'a street light near you');
  // night is dark: the city's materials take the night's dim ambient; the pools are one see-through colour (no picture to go missing)
  assert(C.ambient[0] < 0.2 && C.ambient[0] < 0.3 * 0.75, 'the night ambient, dimmer than day (brightened 18 Dec): ' + C.ambient);
  assert(C.poolMat && pools().every(o => o.getComponents('mesh').every(m => m.material === C.poolMat)), 'the pools share the see-through material');
  const all = []; const walkN = o => { all.push(o); o.children.forEach(walkN); }; walkN(C.levelRoot);
  assert(all.filter(o => (o.name || '') === 'prop-lift').length === 4, 'four lift cars (You Can\'t Hide\'s model), two per floor');
  assert(C.glassMat && all.some(o => (o.name || '').startsWith('ct-glassg') && o.getComponents('mesh').every(m => m.material === C.glassMat)), 'the tower lobby\'s glass is see-through');
}
// quick play: an open room's code from the server, else a new room
{
  const f0 = globalThis.fetch; let asked = 0;
  globalThis.fetch = async u => u === '/api/quick' ? (asked++, { ok: true, json: async () => ({ code: null }) }) : f0(u);
  const Q = await newGame(); Q.pick({ id: 'lobby' }); Q.pick({ id: 'quick' }); for (let k = 0; k < 20 && !Q.net.online; k++) await new Promise(r => setTimeout(r, 5));
  assert(asked === 1 && Q.net.online && Q.net.isHost, 'quick play with no open room: opens one (host)');
  const code = Q.net.code; globalThis.fetch = async u => u === '/api/quick' ? { ok: true, json: async () => ({ code }) } : f0(u);
  const R = await newGame(); R.pick({ id: 'quick' }); for (let k = 0; k < 20 && !R.net.online; k++) await new Promise(r => setTimeout(r, 5));
  assert(R.net.online && R.net.code === code && !R.net.isHost, 'quick play finds the open room');
  globalThis.fetch = f0; Q.net.close(); R.net.close();
}
// textures are never freed and share one atlas: going back and forth between the dojo, the dam and the jungle makes no new ones
// (the dojo's signs and name plates were made again on every visit and filled the atlas)
{
  const C = await newGame(); await C.heroesLoaded; let made = 0; const oc = C.engine.textures.create; C.engine.textures.create = c => { made++; return oc(c); };
  const round = async () => { C.enterDojo(); step(C, 3); await C.enterMission(0); step(C, 3); C.pick({ id: 'jungle' }); for (let k = 0; k < 50 && C.levelId !== 'jungle'; k++) await new Promise(r => setTimeout(r, 20)); step(C, 3); };
  await round(); const first = made; await round(); await round();
  assert.equal(made, first, 'no new textures on the second and third visit (' + (made - first) + ' more)');
}
// HOW TO FIGHT over the ring: four faces, one texture, your hero's punch, kick, block and grab; another hero, his words
{
  const G = g; G.enterDojo(); step(G, 3);
  const B = G.ringHowto; assert(B && B.length === 4 && B.every(b => b.tex === B[0].tex), 'four faces sharing one texture');
  const rows = () => JSON.parse(B[0].key)[2].map(r => r[0]);
  assert.deepEqual(rows(), ['PUNCH', 'KICK', 'BLOCK', 'HUMAN SHIELD'], 'punch, kick, block, grab: ' + rows());
  const k0 = B[0].key; G.setHero('predator'); step(G, 3); assert(B[0].key !== k0 && JSON.parse(B[0].key)[1].startsWith('APEX') && rows().join() === 'CLAWS,KICK,BLOCK,HUMAN SHIELD', 'switching hero redraws it with his moves: ' + rows());
  G.setHero('jcvd'); step(G, 2);
}
// the sparring partner's punch: blocked by a forearm across the face (desktop: hold B), no point to him; the arm then cools down
{
  const { RING } = await import('../js/game/levels/dojo.js'), RINGX = RING.x, RINGZ = RING.z;
  const G = g; G.enterDojo(); step(G, 3); const S = G.spar; S.reset(); G.blockCool = { L: 0, R: 0 };
  const P = S.partner; G.p.body = [RINGX, 0.15, RINGZ + 0.6]; G.p.feet = G.p.body.slice(); G.placeRig(true);
  const ev = [], head = [G.p.body[0], 1.85, G.p.body[2]]; P.pos = [RINGX, 0.15, RINGZ - 0.5]; P.next = 0;
  for (let k = 0; k < 72 * 2; k++) for (const e of S.update(1 / 72, { head, body: G.p.body, block: () => 'L' })) ev.push(e.t);
  assert(ev.includes('blocked') && S.score.it === 0, 'a blocked punch scores nothing: ' + ev.join(','));
}
// a map's textures are freed when you leave it (the shared atlas then only holds one map): to the dojo, or to another map
{
  const G = g; await G.enterMission(3, 'jungle'); step(G, 2);
  assert.equal(G.mapLevel, 'jungle'); const tex = [...G.mapTex]; assert(tex.length > 0 && G.prefabs.map_jungle, 'the jungle loaded, its textures noted');
  await G.enterMission(4, 'jungle'); step(G, 2); assert(tex.every(t => !t.destroyed) && G.prefabs.map_jungle, 'replaying the same map keeps it loaded');
  await G.enterMission(5, 'city'); step(G, 2);
  assert(tex.every(t => t.destroyed) && !G.prefabs.map_jungle && G.mapLevel === 'city', 'another map: the jungle\'s textures freed, the city loaded');
  const ct = [...G.mapTex]; G.enterDojo(); step(G, 2);
  assert(ct.every(t => t.destroyed) && !G.prefabs.map_city && !G.prefabs.bld_city && !G.mapLevel, 'to the dojo: the city\'s freed too');
  const used = []; for (const o of G.engine.scene.all) { if (o.destroyed) continue; for (const m of o.getComponents('mesh')) { const t = m.material && m.material.params && m.material.params.diffuseTexture; if (t && t.destroyed) used.push(o.name); } }
  assert(!used.length, 'nothing in the scene still uses a freed texture: ' + used.slice(0, 5).join(', '));
  await G.enterMission(6, 'city'); step(G, 2); assert(G.mapTex.size > 0 && [...G.mapTex].every(t => !t.destroyed), 'and back to the city: loaded fresh');
  // the old boss office's bomb (16 Dec): there every run, no wires (hold grip), in reach from where John Mcellans drops out of the vent,
  // and none of the top floor's guards can see it
  { const { P: CP } = await import('../js/game/levels/city_layout.js'), M_ = G.mission, i = M_.def.charges.findIndex(c => c.zone === 'office'), c = M_.charges[i];
    assert(i >= 0 && !c.wires && G.charges[i] && G.charges[i].bomb, 'a bomb in the old boss office, hold grip to disarm');
    const W = G.world; let p = W.move(CP.vent.office.slice(), 0, 0); for (const q of [[CP.vent.office[0], CP.vent.office[2] + 4.5], [c.pos[0] - 0.7, c.pos[2]]]) for (let k = 0; k < 300 && Math.hypot(p[0] - q[0], p[2] - q[1]) > 0.2; k++) { const dx = q[0] - p[0], dz = q[1] - p[2], l = Math.hypot(dx, dz); p = W.move(p, dx / l * 0.05, dz / l * 0.05); }   // round his desk
    assert(Math.hypot(p[0] - c.pos[0], p[2] - c.pos[2]) < 0.9 && Math.abs(p[1] - CP.top) < 0.05, 'from the vent drop to the bomb: ' + p.map(v => v.toFixed(2)));
    const seen = M_.enemies.filter(e => e.alive && !e.boss && Math.abs(e.pos[1] - CP.top) < 1 && W.los([e.pos[0], e.pos[1] + 1.6, e.pos[2]], [c.pos[0], c.pos[1] + 0.3, c.pos[2]]));
    assert(!seen.length, 'no guard sees the office bomb: ' + seen.map(e => e.pos.map(v => v.toFixed(1))).join(' | '));
    for (let t = 0; t < 3.2; t += 0.1) M_.work('disarm', i, G.net.id || 'me', 0.1); assert(!c.armed, 'held 3 s: disarmed'); }
}
// progression: a new player has the Jungle and three heroes; locked missions greyed, a locked hero's pedestal says what opens him;
// DEV > UNLOCK EVERYTHING opens it all; winning a mission opens the next and sends the save to the Worker
{
  const sent = [], f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { if (String(u).startsWith('/api/progress/')) { sent.push([String(u), o && o.method, o && o.body]); return { ok: true, json: async () => (o && o.body ? JSON.parse(o.body) : { v: 1, done: [] }) }; } return f0(u, o); };
  const N = await newGame(); N.prog.all = false; N.prog.done.clear(); N.enterDojo(); step(N, 3);
  N.pick({ id: 'main' }); N.pick({ id: 'missions' });
  const it = id => N.menu.items.find(x => x.id === 'mis:' + id);
  assert(!it('jungle').disabled && it('dam').disabled && it('city').disabled && it('prison').disabled && /FINISH THE DAM AND DOWNTOWN/.test(it('prison').note), 'only the Jungle open: ' + it('prison').note);
  assert.equal(N.menu.items[1].id, 'mis:jungle', 'the Jungle listed first');
  N.pick({ id: 'go:dam' }); assert.notEqual(N.levelId, 'dam', 'a locked mission won\'t start');
  const D = N.displays.find(d => !N.prog.heroOpen(d.slot.id)), pl = D && N.plates.get(D.slot.id); assert(D && pl, 'a locked hero\'s pedestal and plate');
  assert(/LOCKED: FINISH THE (JUNGLE|DAM|PRISON)|LOCKED: FINISH DOWNTOWN/.test(pl.lines), 'his plate says what opens him: ' + pl.lines);
  const was = N.heroId, chest = null;
  N.pick({ id: 'main' }); N.pick({ id: 'dev' }); N.pick({ id: 'unlockall' }); assert(N.prog.all && N.prog.mapOpen('prison') && N.prog.heroOpen('neo'), 'DEV: unlock everything');
  assert(!/LOCKED/.test(N.plates.get(D.slot.id).lines), 'his plate unlocked too');
  N.pick({ id: 'unlockall' }); assert(!N.prog.all && !N.prog.heroOpen('neo') && /LOCKED/.test(N.plates.get(D.slot.id).lines), 'and off');
  await N.enterMission(4, 'jungle'); step(N, 2); N.onEvent({ t: 'won', msg: 'TEST' }); await new Promise(r => setTimeout(r, 0));
  assert(N.prog.mapOpen('dam') && N.prog.mapOpen('city') && N.prog.heroOpen('predator') && !N.prog.heroOpen('neo'), 'the Jungle won: the Dam, Downtown and Apex open');
  assert(sent.some(([u, m, b]) => m === 'PUT' && u === '/api/progress/' + N.pid && JSON.parse(b).done.includes('jungle')), 'saved to the Worker under this headset\'s id');
  // Castor Trays: 15 health back for every kill, up to his 50, in any face (17 Dec)
  N.setHero('noir'); step(N, 2); const me = N.net.id || 'me', foe = N.mission.enemies.find(e => e.alive).id;
  N.p.hp = 20; N.onEvent({ t: 'kill', e: foe, by: me }); assert.equal(N.p.hp, 35, 'a kill: +15');
  N.p.hp = 45; N.onEvent({ t: 'kill', e: foe, by: me }); assert.equal(N.p.hp, 50, 'never past his 50');
  N.p.hp = 20; N.onEvent({ t: 'kill', e: foe, by: 'someone-else' }); assert.equal(N.p.hp, 20, 'a friend\'s kill: nothing');
  N.enterDojo(); step(N, 2); globalThis.fetch = f0; void was; void chest;
}
// the prison: its prisoners (orange copies of the terrorists) come with the map and go with it; Castor's ring arena; the chopper hovers
{
  { g.pick({ id: 'main' }); g.pick({ id: 'missions' }); assert(g.menu.items.some(it => it.id === 'mis:prison'), 'the prison is in MISSIONS (16 Dec)'); g.pick({ id: 'main' }); }
  const G = g; await G.enterMission(8, 'prison'); step(G, 3);
  assert.equal(G.levelId, 'prison'); assert(G.prefabs.pris_thug && G.prefabs.lo_pris_gunman && G.prefabs.hero_pris_thug, 'the prisoners loaded with the map');
  assert(G.mission.enemies.filter(e => /^pris_/.test(e.model)).length > 30 && G.enemyChars.some(c => c), 'prisoners on every floor');
  assert(G.world.boxes.some(b => b.ring) && G.world.boxes.some(b => b.obb), 'its round walls and turned walls');
  const d = G.mapData(); assert(d && d.boxes.length > 200, 'the pause map draws the round building');
  G.mission.phase = PHASE.EXTRACT; G.mission.extractT = 8; step(G, 1); const hp = G.heli && G.heli.getPositionWorld(); assert(!hp || Math.abs(hp[2] - G.mission.def.heliAt[2]) < 0.1, 'the chopper hovers off the roof');
  G.mission.phase = PHASE.PLAY;
  assert(G.mission.def.charges.some(c => c.lock) && G.charges.filter(c => c.bomb).length === 3, 'three bombs and the control room\'s panel (no bomb on it)');
  await G.enterMission(9, 'prison', true); step(G, 2); assert(G.night && G.cityLamps && G.cityLamps.pos.length > 50, 'by night: floodlights, the galleries\' and the tower\'s lamps');
  const pk = G.prefabs.pris_thug; G.enterDojo(); step(G, 2); assert(!G.prefabs.pris_thug && !G.prefabs.map_prison && !G.mapLevel, 'leaving: the prisoners and the map freed');
}
// Future City (17 Dec): its crew and hover cars come with the map; Key Neo drawn on the deck and in the air; night lights
{
  const G = g; await G.enterMission(10, 'futurecity'); step(G, 3);
  assert.equal(G.levelId, 'futurecity'); assert(G.prefabs.fut_thug && G.prefabs.lo_fut_gunman && G.prefabs.fcars, 'the crew and the hover cars loaded with the map');
  assert(G.mission.def.charges.length === 4 && G.mission.hostages.length === 3, 'four bombs, three hostages');
  const N = G.mission.enemies.find(e => e.boss); assert(N && N.model === 'neo' && G.enemyChars[N.id], 'Key Neo is drawn');
  N.air = { ph: 'circle', t: 0, T: 0, Tmax: 99, ang: 0, swoopT: 99, from: N.pos.slice() }; N.pos[1] += 4; step(G, 3);
  N.punchT = 0.4; step(G, 2); N.air = null; N.pos[1] = N.boss.arena.floor; N.punchT = 0; step(G, 2);
  // Key Neo comes down onto what's under him (17 Dec: he always came down to the street): over a balcony, he lands on it
  { const O = (await import('../js/game/levels/futurecity_layout.js')).P.ours, b = Object.values(O).find(o => o.balconies).balconies[1];
    G.setHero('neo'); step(G, 2); G.p.body = [b[0], 0, b[2]]; G.p.feet = G.p.body.slice(); G.p.air = b[1] + 1.2; G.p.vy = 0; step(G, 72);
    assert(Math.abs(G.p.body[1] - b[1]) < 0.05 && Math.abs(G.p.air) < 0.01, 'landed on the balcony: ' + G.p.body[1].toFixed(2) + ' / ' + b[1]);
    G.p.body = [b[0], b[1], b[2]]; G.p.air = 0; step(G, 2); assert(Math.abs(G.p.body[1] - b[1]) < 0.05, 'and stays there'); G.setHero('jcvd'); step(G, 2); }
  await G.enterMission(11, 'futurecity', true); step(G, 2); assert(G.night && G.cityLamps && G.cityLamps.pos.length >= 20, 'by night: the street lights and the pavilions');
  G.enterDojo(); step(G, 2); assert(!G.prefabs.fut_thug && !G.prefabs.fcars, 'leaving: freed');
  // the Battlefield: its tanks and trucks placed; the skyline under fire - strikes go off, the burning buildings' smoke rises
  await G.enterMission(12, 'battlefield', false); step(G, 2);
  assert(G.barrage && G.barrage.cols.length >= 6, 'the skyline burns');
  const X = G.barrage, y0 = X.cols[0].puffs.map(p => p.o.getPositionLocal()[1]); step(G, 60 * 8);
  assert(X.blasts.some(b => b.t >= 0) || X.missiles.some(m => m.t >= 0), 'something hits the city within 8 s');
  assert(X.cols[0].puffs.some((p, k) => p.o.getPositionLocal()[1] !== y0[k]), 'the smoke moves');
  G.enterDojo(); step(G, 2); assert(!G.barrage, 'leaving: the barrage stops');
}
// the dojo's music: plays in the dojo (quietly), ducks while someone dances, stops when a mission starts
{ const G = g, calls = []; let gainNow = null, stopped = 0;
  const sl = G.sfx.load, sb = G.sfx.bgLoop; G.sfx.load = async n => { calls.push(...n); }; G.sfx.bgLoop = (n, v) => { gainNow = v; return { stop() { stopped++; }, gain(x) { gainNow = x; } }; };
  if (G.music) { G.music.stop(); G.music = null; } G.enterDojo(); await new Promise(r => setTimeout(r, 5)); step(G, 1);
  assert(calls.includes('dojo_music') && G.music && gainNow > 0 && gainNow < 0.5, 'the dojo plays its music, quietly');
  G.dancers = new Map([['x', {}]]); step(G, 1); assert(gainNow < 0.1, 'turned down under a dance'); G.dancers.clear(); step(G, 1); assert(gainNow > 0.2, 'and back up');
  G.pick({ id: 'music' }); assert(!G.opts.music && !G.music && stopped === 1 && G.menu.items.some(it => it.label === 'DOJO MUSIC: OFF'), 'SETTINGS: music off stops it');
  G.enterDojo(); await new Promise(r => setTimeout(r, 5)); assert(!G.music, 'and it stays off in the dojo');
  G.pick({ id: 'music' }); await new Promise(r => setTimeout(r, 5)); assert(G.opts.music && G.music, 'on again: it plays'); stopped = 0;
  G.clearLevel(); assert(stopped === 1 && !G.music, 'leaving the dojo stops it'); G.sfx.load = sl; G.sfx.bgLoop = sb; }
// Jean-Claude Dam running: nothing hurts him; walking, it does
{ const G = g; G.setHero('jcvd'); await new Promise(r => setTimeout(r, 5)); await G.enterMission(7, 'dam'); step(G, 2); G.p.hp = 100; G.p.alive = true;
  G.abil.sprinting = true; G.hurt(30); assert.equal(G.p.hp, 100, 'running: bullets miss him'); G.blockArm = () => null; G.takePunch(20, G.p.body.slice()); assert.equal(G.p.hp, 80, 'running: a punch still lands'); delete G.blockArm;
  G.p.hp = 100; G.abil.sprinting = false; G.hurt(30); assert(G.p.hp < 100, 'walking: hurt');
  // the menu button: the menu with his moves beside it; again, both gone - in a mission (paused) and in the dojo
  const I = G.input, p0 = I.pressed, menuBtn = () => { I.pressed = (h, k) => (h === I.L && k === 'menu') || p0.call(I, h, k); G.tick(1 / 72); I.pressed = p0; G.tick(1 / 72); };
  G.p.hp = 100; menuBtn(); assert(G.paused && G.menu.visible && G.movesBoard && G.movesBoard.visible, 'mission, menu button: the menu and his moves');
  menuBtn(); assert(!G.paused && !G.menu.visible && !G.movesBoard.visible, 'again: both gone');
  G.enterDojo(); step(G, 2); const stand = G.menu.obj.getPositionWorld([0, 0, 0]); menuBtn(); const near = G.menu.obj.getPositionWorld([0, 0, 0]), hw = G.headWorld();
  assert(G.movesBoard.visible && Math.hypot(near[0] - hw[0], near[2] - hw[2]) < 2.5, 'dojo, menu button: the menu in front of you, his moves beside');
  menuBtn(); const back = G.menu.obj.getPositionWorld([0, 0, 0]); assert(!G.movesBoard.visible && Math.hypot(back[0] - stand[0], back[2] - stand[2]) < 0.01, 'again: moves gone, the menu back on its stand'); }
// the texture atlas in a real session: you try every hero in the dojo, then the city - models and canvases must fit, with the
// 10% spare packing needs (the city's buildings and new heroes came up without textures when it didn't)
{
  const G = g; G.enterDojo(); step(G, 3); const settle = async () => { for (let k = 0; k < 5; k++) { await new Promise(r => setTimeout(r, 5)); step(G, 1); } };
  for (const id of Object.keys(H0)) { G.setHero(id); await settle(); }
  const tried = Object.values(H0).filter(h => h.rig && h.rig !== 'hero' && G.prefabs[h.rig]).length; assert(tried >= 5, 'the heroes tried were loaded');
  G.setHero('noir'); await settle(); await G.enterMission(7, 'city'); step(G, 2);
  const left = Object.values(H0).filter(h => h.rig && h.rig !== 'hero' && h.rig !== G.hero.rig && h.rig !== 'neo' && G.prefabs[h.rig]).map(h => h.rig);
  assert(!left.length, 'the full heroes nobody plays are freed: ' + left.join(', '));
  const T = JSON.parse(readFileSync(ROOT + '/static/assets/texels.json', 'utf8')); G.texels = T; const use = G.atlasUse() * 1e6;
  console.log(`atlas in the city after trying every hero: ${(use / 1e6).toFixed(1)} M (canvases ${(G.gfx.canvasTexels / 1e6).toFixed(1)} M) x1.1 = ${(use * 1.1 / 1e6).toFixed(1)} M`);
  const AP = JSON.parse(readFileSync(ROOT + '/NinetiesActionHero.wlp', 'utf8')).settings.rendering.textureAtlasSize[0];
  assert(use * 1.1 <= AP * AP, 'it all fits the atlas');
  { const dec = []; const walk = o => { if ((o.name || '').startsWith('ct-decals')) dec.push(...o.getComponents('mesh')); o.children.forEach(walk); }; walk(G.mapRoot);
    assert(dec.length && dec.every(m => m.material && m.material.pipeline === 'Phong Ghost Textured'), 'the street markings drawn see-through (their gaps were black)'); }
  G.setHero('blade'); await settle(); assert(G.prefabs.hero_blade || G.body, 'and a hero can still be picked again after');
}
// the opening film (17 Dec, Jordan): only in the headset; held (dark box, LOADING) until the dojo, the heroes and the film are in,
// then it plays on a screen fixed in the room; a trigger skips it and the dojo's menu comes back. The file fits a Worker asset (25 MiB).
{
  const { statSync } = await import('node:fs'); assert(statSync(ROOT + '/static/media/intro_game.mp4').size < 25 * 1024 * 1024, 'the intro film fits a Worker asset');
  assert(/\/media\//.test(readFileSync(ROOT + '/static/sw.js', 'utf8')), 'films bypass the service worker cache');
  const G = await newGame(); assert(!G.intro, 'no film at the start (30 Dec: after the first mission)'); assert.equal(G.introTick(1 / 72), false, 'and nothing held');
  let played = 0, paused = 0; const v = { readyState: 1, duration: 37, currentTime: 5, play: () => { played++; return Promise.resolve(); }, pause: () => { paused++; }, removeAttribute() { }, load() { } };
  G.intro = { v, state: 'load', url: null, t0: 0, settle: 0, xrT: 0, root: null }; G.heroesDone = true;
  Object.defineProperty(G.input, 'xr', { get: () => true, configurable: true });
  step(G, 3); assert(G.introOn() && G.intro.state === 'load', 'held while the film loads'); assert(G.intro.root, 'the dark room and the screen are up');
  assert(!G.menu.visible, 'the dojo menu is out of the way');
  { const lv = []; const w = o => { lv.push(o); o.children.forEach(w); }; w(G.levelRoot); assert(lv.length > 10 && lv.every(o => !o.active), 'the whole dojo (floor included) is switched off'); }
  v.readyState = 4; step(G, 2); G.intro.settle -= 2000; step(G, 1);
  assert.equal(G.intro.state, 'play', 'plays once everything is in'); assert(played === 1 && v.currentTime === 0, 'from the start');
  const pos = G.intro.root.getPositionWorld([]); G.p.yaw += 1; step(G, 5); const pos2 = G.intro.root.getPositionWorld([]);
  assert(Math.hypot(pos[0] - pos2[0], pos[1] - pos2[1], pos[2] - pos2[2]) < 1e-6, 'the screen stays put when you turn');
  { const f0 = G.intro.frames; v.requestVideoFrameCallback = () => { }; G.intro.newFrame = false; v.currentTime = 3; step(G, 1); assert(G.intro.frames > f0, 'a new picture when the film moves on, even with no frame callback'); delete v.requestVideoFrameCallback; }
  { const p0 = played; v.paused = true; G.intro.kick = 0; step(G, 1); assert(played > p0, 'paused by the browser before the end: started again'); v.paused = false; }
  G.intro.t0 -= 2000; G.input.pressedKeys.add('Space'); step(G, 1);
  assert(!G.introOn() && paused === 1, 'a trigger (or space) skips it'); assert(G.menu.visible, 'the menu is back on its stand'); assert(G.wrist.visible === true, 'the wrist panel is back');
  assert(G.levelRoot.active, 'the dojo is back');
  delete G.input.xr;
}
// (18 Dec) the Dam's film: the first time the Dam is loaded in a launch, held until the map is in, then played; you arrive
// (missionAt) when it ends; not again on the next visit. Small enough for a Worker asset.
{ const { statSync } = await import('node:fs'); for (const f of Object.values(MISSION_FILMS)) assert(statSync(ROOT + '/static/' + f).size < 25 * 1024 * 1024, f + ' is there and fits a Worker asset');
  const G = await newGame(); let prep = null; G.introPrep = (src, level) => { prep = [src, level]; let played = 0; const v = { readyState: 4, duration: 10, currentTime: 0, play: () => { played++; return Promise.resolve(); }, pause() { }, removeAttribute() { }, load() { } }; G.intro = { v, state: 'load', url: null, t0: 0, settle: 0, xrT: 0, root: null, level }; };
  Object.defineProperty(G.input, 'xr', { get: () => true, configurable: true });
  const going = G.enterMission(1, 'dam'); assert.deepEqual(prep, ['media/mission_dam.mp4', 'dam'], 'the Dam asks for its film');
  step(G, 2); assert(G.introOn() && G.intro.state === 'load', 'held (LOADING) while the map loads'); await going;
  step(G, 2); G.intro.settle -= 2000; step(G, 1); assert.equal(G.intro.state, 'play', 'played once the Dam is in');
  const t0 = G.mission.time; step(G, 30); assert.equal(G.mission.time, t0, 'the mission waits while it plays');
  const at0 = G.missionAt; G.intro.t0 -= 2000; G.input.pressedKeys.add('Space'); step(G, 1); assert(!G.introOn() && G.missionAt > at0, 'skipped: you arrive now');
  step(G, 30); assert(G.mission.time < t0, 'then the mission clock runs');
  prep = null; G.enterDojo(); await G.enterMission(1, 'dam'); assert.equal(prep, null, 'not again this launch');
  for (const id of ['jungle', 'dam', 'city', 'prison', 'futurecity', 'battlefield']) assert(MISSION_FILMS[id], 'every mission has its film: ' + id);
  delete G.input.xr; }
// (18 Dec) the ending film: the Battlefield won, it plays once, then the end menu; not on a loss, not twice
{ const { statSync } = await import('node:fs'); assert(statSync(ROOT + '/static/' + ENDING_FILM.src).size < 25 * 1024 * 1024, 'the ending film fits a Worker asset');
  const G = await newGame(); let prep = null, ends = 0; G.introPrep = (src, level) => { prep = [src, level]; const v = { readyState: 4, duration: 10, currentTime: 0, play: () => Promise.resolve(), pause() { }, removeAttribute() { }, load() { } }; G.intro = { v, state: 'load', url: null, t0: 0, settle: 0, xrT: 0, root: null, level }; };
  Object.defineProperty(G.input, 'xr', { get: () => true, configurable: true });
  G.filmsSeen = new Set(['battlefield']); await G.enterMission(1, 'battlefield'); const me = G.menuEnd.bind(G); G.menuEnd = (...a) => { ends++; return me(...a); };
  G.onEvent({ t: 'won', msg: 'MISSION COMPLETE' }); assert.deepEqual(prep, ['media/ending.mp4', 'battlefield'], 'the Battlefield won: the ending film'); assert.equal(ends, 0, 'the end menu waits for it');
  step(G, 2); G.intro.settle -= 2000; step(G, 1); assert.equal(G.intro.state, 'play', 'it plays');
  G.intro.t0 -= 2000; G.input.pressedKeys.add('Space'); step(G, 1);
  if (G.introOn()) { assert.equal(prep[0], 'media/heroes/t800.mp4', '(20 Dec) then GP-T800, unlocked by the Battlefield: his film'); step(G, 2); G.intro.settle -= 2000; step(G, 1); G.intro.t0 -= 2000; G.input.pressedKeys.add('Space'); step(G, 1); }
  assert(!G.introOn() && ends === 1, 'skipped (or over): the end menu');
  prep = null; G.onEvent({ t: 'won', msg: 'MISSION COMPLETE' }); assert(prep === null && ends === 2, 'once a launch');
  delete G.input.xr; }
// (20 Dec) a win that unlocks a hero: his ability film, full view, after the mission (after the ending film on the Battlefield),
// then the end menu; only the first time he unlocks; none on a loss or out of the headset
{ const { HERO_FILMS } = await import('../js/game/game.js'), { HEROES } = await import('../js/game/heroes.js');
  const G = await newGame(); const preps = []; let ends = 0;
  G.introPrep = (src, level) => { preps.push(src); const v = { readyState: 4, duration: 10, currentTime: 0, play: () => Promise.resolve(), pause() { }, removeAttribute() { }, load() { } }; G.intro = { v, state: 'load', url: null, t0: 0, settle: 0, xrT: 0, root: null, level }; };
  Object.defineProperty(G.input, 'xr', { get: () => true, configurable: true });
  G.filmsSeen = new Set(['jungle', 'battlefield']); G.prog.all = false;
  const me = G.menuEnd.bind(G); G.menuEnd = (...a) => { ends++; return me(...a); };
  await G.enterMission(1, 'jungle'); const before = new Set(Object.keys(HEROES).filter(h => G.prog.heroOpen(h)));
  G.onEvent({ t: 'won', msg: 'MISSION COMPLETE' });
  const fresh = Object.keys(HEROES).filter(h => G.prog.heroOpen(h) && !before.has(h) && HERO_FILMS[h]);
  const skip = () => { step(G, 2); G.intro.settle -= 2000; step(G, 1); G.intro.t0 -= 2000; G.input.pressedKeys.add('Space'); step(G, 1); };
  assert(fresh.length >= 1, 'the Jungle unlocks a hero with a film: ' + fresh);
  assert.deepEqual(preps, [HERO_FILMS[fresh[0]]], 'his film first'); assert.equal(ends, 0, 'the end menu waits');
  for (let i = 0; i < fresh.length; i++) skip();
  assert(!G.introOn() && ends === 1, 'then the end menu'); console.log('unlock film', fresh);
  preps.length = 0; G.onEvent({ t: 'won', msg: 'MISSION COMPLETE' }); assert(preps.length === 0 && ends === 2, 'won again: he was already open, no film');
  G.onEvent({ t: 'lost', msg: 'OUT OF TIME' }); assert(preps.length === 0 && ends === 3, 'a loss: no film');
  delete G.input.xr; }
// (21 Dec) FEEDBACK & IDEAS: on the main menu, the pause menu and the end of a mission; topic, typed text, SEND (to /api/feedback),
// BACK to where you came from
{ const G = await newGame(), M = G.menu, item = id => M.items.find(i => i.id === id), sent = [], f0 = globalThis.fetch;
  G.menuMain(); assert(item('fb'), 'on the main menu'); G.pick(item('fb')); assert.equal(M.page, 'fb');
  assert.deepEqual(M.items.map(i => i.id), ['fbtopic', 'fbtype', 'fbsend', 'fbback']); assert(item('fbsend').disabled, 'nothing to send yet');
  G.pick(item('fbtopic')); assert.equal(G.fb.topic, 'bug', 'the topic cycles');
  G.fb.text = 'The Dam elevator got me stuck'; G.menuFeedback(); assert(!item('fbsend').disabled && M.info.some(l => /Dam elevator/.test(l)), 'the message shows');
  globalThis.fetch = async (u, o) => { sent.push([u, JSON.parse(o.body)]); return { json: async () => ({ ok: true }) }; };
  await G.pick(item('fbsend')); await new Promise(r => setTimeout(r, 5));
  assert.equal(sent[0][0], '/api/feedback'); assert.equal(sent[0][1].topic, 'bug'); assert.equal(sent[0][1].text, 'The Dam elevator got me stuck'); assert.equal(sent[0][1].where, 'main');
  assert(G.fb.text === '' && /SENT/.test(G.fb.status), 'sent: cleared, thanked');
  globalThis.fetch = async () => ({ json: async () => ({ ok: false, why: 'off' }) }); G.fb.text = 'again'; G.menuFeedback(); await G.pick(item('fbsend')); await new Promise(r => setTimeout(r, 5));
  assert(/ISN'T SWITCHED ON YET/.test(G.fb.status) && G.fb.text === 'again', 'no Discord yet: says so, keeps the text');
  // the headset's keyboard (keyboard.js): not used until DEV > KEYBOARD TEST finds a way that gives its words; then feedback uses it, letters live
  { const d0 = globalThis.document, w0 = globalThis.window, x0 = G.engine.xr, w = t => new Promise(r => setTimeout(r, t || 5)), boxes = [], posts = [], ses = { isSystemKeyboardSupported: true, visibilityState: 'visible', enabledFeatures: ['viewer'] };
    const D = { visibilityState: 'visible', hasFocus: () => true, activeElement: null, createElement: t => { const L = {}, e = { tagName: t, style: {}, value: '', L, n: 0, addEventListener: (k, f) => { (L[k] = L[k] || []).push(f); }, fire: (k, x = {}) => (L[k] || []).forEach(f => f(x)), focus() { this.n++; }, blur() { }, remove() { this.gone = true; } }; if (t === 'iframe') { e.contentDocument = D; e.contentWindow = { focus() { } }; } else boxes.push(e); return e; }, body: { appendChild() { } } };
    const ls0 = globalThis.localStorage, ls = {}; Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } } });
    const store = G.store; globalThis.document = D; globalThis.window = Object.assign(Object.create(w0 || {}), { addEventListener() { }, removeEventListener() { } }); G.engine.xr = { session: ses }; G.fb.text = ''; G.fbOwn = false; store.set('kbWay', 0); globalThis.fetch = async (u, o) => { posts.push([u, JSON.parse(o.body)]); return { json: async () => ({ ok: true }) }; };
    G.menuFeedback('main'); G.pick(item('fbtype')); assert.equal(M.page, 'fbkeys', 'the menu keyboard until a way is known'); G.pick(item('fbdone'));
    G.menuDev(); G.pick(item('kbtest')); assert.equal(M.items.length, 8); const R = M.layout(); assert(R.every(r => r.y + r.h <= M.ch), 'all on the screen');
    const go = async (k, words) => { G.pick(item('kb:' + k)); const b = boxes[boxes.length - 1]; G.keys.select(); if (k === 6) await w(400); assert(b.n > 0, 'way ' + k + ' asks'); G.keys.visibility('visible-blurred'); if (words) { b.value = words; b.fire('input'); assert(M.sub.includes(words.toUpperCase()), 'live'); } G.keys.visibility('visible'); await w(words ? 20 : 900); assert(b.gone, 'tidied'); };
    await go(1, ''); assert(/NO TEXT/.test(M.sub) && !store.get('kbWay', 0)); await go(6, ''); await go(4, 'test'); assert(/WAY 4 WORKS/.test(M.sub)); assert.equal(store.get('kbWay', 0), 4); await go(3, 'test'); assert.equal(store.get('kbWay', 0), 4, 'the first that works stays');
    await G.pick(item('kbsend')); await w(); assert.deepEqual(posts.map(p => [p[0], p[1].way, p[1].n]), [['/api/kbtest', 1, 0], ['/api/kbtest', 3, 4], ['/api/kbtest', 4, 4], ['/api/kbtest', 6, 0]]); assert(posts[0][1].log.some(l => /session visible-blurred/.test(l)) && /SENT/.test(M.sub)); assert(!JSON.stringify(posts).includes('"test"'), 'no typed words');
    G.menuFeedback('main'); G.pick(item('fbtype')); assert.equal(M.page, 'fb'); const b = boxes[boxes.length - 1]; b.value = 'More maps'; b.fire('input'); assert(M.info.some(l => /More maps/i.test(l)), 'letters on the menu as they come'); G.keys.visibility('visible'); await w(20); assert(/PICK SEND/.test(M.sub) && !item('fbsend').disabled);
    await G.pick(item('fbsend')); await w(); assert(/SENT/.test(M.sub) && posts[posts.length - 1][1].text === 'More maps');
    G.pick(item('fbtype')); G.keys.visibility('visible'); await w(900); assert.equal(M.page, 'fbkeys', 'nothing came: the menu keyboard'); G.pick(item('fbdone'));
    store.set('kbWay', 0); G.fbOwn = false; G.engine.xr = x0; globalThis.document = d0; globalThis.window = w0; globalThis.localStorage = ls0; }
  // the menu's own keyboard in the headset (28 Dec): every key hit where it is drawn, by pointing; sent as sentences; Discord's refusal shown
  { const x0 = G.engine.xr, w = () => new Promise(r => setTimeout(r, 5)); G.engine.xr = { session: {} }; sent.length = 0; G.fb.text = '';
    globalThis.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return { json: async () => ({ ok: true }) }; };
    const hit = l => { const k = M.items.findIndex(i => i.label === l), r = M.layout()[k], it = M.pointer({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, true); return it ? G.pick(it) : null; }, type = t => { for (const c of t) hit(c === ' ' ? 'SPACE' : c); };
    G.pick(item('fbtype')); assert.equal(M.page, 'fbkeys'); assert(item('fbsend').disabled); const R = M.layout(); R.forEach((a, i) => { assert(a.x >= 0 && a.y > 200 && a.x + a.w <= M.cw && a.y + a.h <= M.ch, 'on the screen'); R.forEach((b, k) => assert(k <= i || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'keys apart')); });
    type(' MORE  MAPSX'); assert.equal(G.fb.text, 'MORE MAPSX'); hit('DELETE'); type('. I LIKE THE DAMN'); hit('DELETE WORD'); type('DAM!'); assert.equal(G.fb.text, 'MORE MAPS. I LIKE THE DAM!'); assert(M.body.join(' ').includes('THE DAM!_'), 'shown as typed');
    hit('BACK'); assert(M.page === 'fb' && M.info.some(l => /THE DAM!/.test(l)), 'back: the message is kept'); G.pick(item('fbtype')); hit('SEND'); await w(); assert.deepEqual(sent.map(b => b.text), ['More maps. I like the dam!']); assert(M.page === 'fb' && /SENT/.test(M.sub) && !G.fb.text, 'sent, and says so under the title');
    globalThis.fetch = async () => ({ json: async () => ({ ok: false, why: 'discord', code: 404 }) }); G.pick(item('fbtype')); type('A'.repeat(120)); assert.equal(M.body.length <= 3, true); hit('SEND'); await w(); assert(/404/.test(M.sub) && G.fb.text.length === 120, 'Discord refused: says which way, keeps the text'); G.engine.xr = x0; }
  G.pick(item('fbback')); assert.equal(M.page, 'main', 'BACK: the main menu');
  G.menuPause(); assert(item('fb'), 'on the pause menu'); G.pick(item('fb')); G.pick(item('fbback')); assert.equal(M.page, 'pause', 'BACK: the pause menu');
  G.menuEnd(true, 'MISSION COMPLETE'); assert(item('fb'), 'on the end screen'); G.pick(item('fb')); G.pick(item('fbback')); assert(M.page === 'end' && M.title === 'MISSION COMPLETE', 'BACK: the end screen, as it was');
  globalThis.fetch = f0; }
// (21 Dec) play as a terrorist, end to end: host A on the Dam (a full-game map) with invaders allowed; B, a free player, picks PLAY AS AN
// ENEMY, Quick Play finds A's mission, B gets a terrorist (out of A's sight), sees through him (his model hidden), moves him, and his
// rifle's shots go to A's mission, which hits A; at the end B's screen shows his score; he leaves back to the dojo as his own hero
// JOIN OUR DISCORD: the menu's button opens the invite (or shows the address when the browser blocks it)
{ const G = await newGame(), had = 'window' in globalThis, old = globalThis.window; G.menuMain(); assert(G.menu.items.some(i => i.id === 'discord')); let got = '';
  globalThis.window = { open: u => { got = u; return {}; } }; G.linkOpen('https://discord.gg/x'); assert.equal(got, 'https://discord.gg/x'); assert(/OWN WINDOW/.test(G.menu.status));
  globalThis.window = { open: () => null }; G.linkOpen('https://discord.gg/x'); assert(/discord\.gg\/x/.test(G.menu.status), 'blocked: shows the address'); if (had) globalThis.window = old; else delete globalThis.window; }
{ const A = await newGame(), B = await newGame(); A.opts.invTest = true; B.opts.invTest = true; B.prog.all = false; B.heroId = 'jcvd';
  const f0 = globalThis.fetch; let code = null; globalThis.fetch = async (u, o) => String(u).startsWith('/api/quick') ? { ok: true, json: async () => ({ code }) } : f0(u, o);
  const settle = async (n = 6) => { for (let k = 0; k < n; k++) { A.tick(1 / 72); B.tick(1 / 72); await new Promise(r => setTimeout(r, 1)); } };
  A.menuLobby(); A.pick(A.menu.items.find(i => i.id === 'host')); await settle(); code = A.net.code; assert(A.net.online && A.net.isHost, 'A hosts');
  await A.enterMission(3, 'dam'); await settle();
  B.menuLobby(); assert(B.menu.items.some(i => i.id === 'invade'), 'PLAY AS AN ENEMY in the lobby (switched on for the test)');
  await B.invadeStart(); await settle(20); assert(B.invader && B.net.online && B.net.role === 'enemy', 'B joins as an enemy');
  for (let k = 0; k < 60 && !(B.mode === 'mission' && B.mission); k++) await settle(2);
  assert(B.mode === 'mission' && B.levelId === 'dam', 'B (free) goes into the Dam as an invader');
  assert(!A.net.isHost === false && B.net.isHost === false, 'an invader is never the host');
  for (let k = 0; k < 60 && B.invader.e < 0; k++) await settle(2);
  const k0 = B.invader.e, me = A.mission.enemies[k0]; assert(k0 >= 0 && me.pc === B.net.id, 'B has a terrorist: ' + k0);
  assert.equal(B.heroId, 'rambo', 'as Ramon\'s body and machine gun');
  assert(B.enemyChars[k0] && B.enemyChars[k0].c && !B.enemyChars[k0].c.visible, 'his own terrorist is hidden from his eyes');
  assert(!A.remotes.has(B.net.id) || !A.remotes.get(B.net.id).show, 'no hero model for him on A');
  // he walks a step: A's mission moves his terrorist
  const p0 = me.pos.slice(), way = [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].map(([x, z]) => B.world.move(p0, x, z, 0.3, 1.8)).sort((a, b) => distXZ(b, p0) - distXZ(a, p0))[0]; B.p.body = way; await settle(60);
  // he shoots: straight at A from his terrorist (A stands in front of him in the open)
  const eye = me.eye(); A.p.body = [me.pos[0] + 3, me.pos[1], me.pos[2]]; A.placeRig(); await settle(4);
  const hp0 = A.p.hp, aim = norm(sub([A.p.body[0], A.p.body[1] + 1.1, A.p.body[2]], [eye[0], eye[1] - 0.25, eye[2]]));
  if (A.world.los([eye[0], eye[1] - 0.25, eye[2]], A.headWorld())) {
    for (let k = 0; k < 6; k++) { B.net.send({ t: 'ef', d: aim }); A.mission.clock += 0.2; await settle(3); }
    assert(A.p.hp < hp0, 'his shots hit the host: ' + hp0 + ' -> ' + A.p.hp); console.log('invader shot the host', hp0, '->', A.p.hp);
  } else console.log('(no clear line here: shot check skipped)');
  // no hostages or bombs for him
  assert.equal(B.sendWork('hostage', 0, 0.5), false, 'an invader can\'t work hostages or bombs');
  // the end: his score
  A.mission.end(true, 'DAM SAVED'); await settle(10);
  assert(B.menu.page === 'end' && B.menu.title === 'THE HEROES WON' && B.invader.score && B.invader.score.lives >= 1, 'his end screen, with his score: ' + JSON.stringify(B.invader && B.invader.score));
  B.pick(B.menu.items.find(i => i.id === 'invleave')); await settle(4);
  assert(!B.invader && B.mode === 'dojo' && B.heroId === 'jcvd' && !B.net.online, 'left: back in the dojo as his own hero');
  globalThis.fetch = f0; A.net.close(); }
// (17 Dec) just arrived in a mission (still loading in): the terrorists don't see or shoot you for the first seconds
{ const G = await newGame(); G.arriveMs = 60000; await G.enterMission(2, 'city'); const m = G.mission, e = m.enemies.find(x => x.state !== 'off');
  e.pos = G.world.move(G.p.body, 0, -8); e.yaw = yawOf(norm(sub(G.p.body, e.pos))); const hp0 = G.p.hp; for (let k = 0; k < 72 * 3; k++) G.tick(1 / 72);
  assert(G.p.hp === hp0 && e.state !== 'alert', 'not shot at while arriving'); G.arriveMs = 0; for (let k = 0; k < 72 * 4; k++) G.tick(1 / 72); assert(e.state === 'alert' || G.p.hp < hp0, 'then seen'); }
console.log('ok');
process.exit(0);
