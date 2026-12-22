// PvP on the headset (js/game/pvp.js) against the real server rules (pvpmatch.js): two real games in one match in simulated headsets, with
// bots - the menus, loading in, seeing each other, a gun, a blow, dying, coming back, changing hero, the end, leaving, and the PIN.
// node --import ./test/stub-loader.mjs test/pvpgame.test.mjs
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { CAVE, buildCave } from '../js/game/levels/cave.js';
import { Match, PVP } from '../js/game/pvpmatch.js';
import { distXZ, norm, sub } from '../js/game/math.js';
import { makeEngine, FakeCanvas } from './mock-wle.mjs';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, ''); globalThis.OffscreenCanvas = FakeCanvas; const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, v) };
let pinOk = true, quick = null; const file = async u => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.fetch = async (u, o) => u.startsWith('/api/pvp/quick') ? (pinOk && /k=T1/.test(u) ? { ok: true, status: 200, json: async () => ({ code: quick }) } : { ok: false, status: 403 }) : u === '/api/dev' ? { ok: JSON.parse(o.body).pin === '2468', json: async () => ({ ok: true, ticket: 'T1' }) } : u.startsWith('/api/') ? { ok: false, status: 404 } : file(u);
const w = new World({ hf: new Heightfield(new Uint8Array(readFileSync(ROOT + '/static/' + CAVE.height))) }); buildCave(w);
let T = 1e6, s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, rooms = new Map(), room = c => { if (!rooms.has(c)) rooms.set(c, new Match(w, { bases: CAVE.bases, points: CAVE.points }, { r, now: () => T })); return rooms.get(c); }; let urls = [];
globalThis.location = { protocol: 'https:', host: 'test' };
globalThis.WebSocket = class { constructor(u) { urls.push(u); this.readyState = 0; this.m = room(/pvp\/(\w{4})/.exec(u)[1]); setTimeout(() => { this.p = this.m.join(t => { if (this.readyState === 1) this.onmessage({ data: t }); }); this.readyState = 1; this.onopen(); this.onmessage({ data: JSON.stringify({ t: 'welcome', slot: this.p.slot, phase: this.m.phase }) }); }, 0); }
  send(t) { this.m.message(this.p, JSON.parse(t)); } close() { this.readyState = 3; this.m.leave(this.p); } drop() { this.readyState = 3; this.m.leave(this.p); this.onclose({ code: 1006 }); } };
const { Game } = await import('../js/game/game.js');
const btn = () => Array.from({ length: 7 }, () => ({ pressed: false, value: 0 })), src = h => ({ handedness: h === 'L' ? 'left' : 'right', gripSpace: { h }, targetRaySpace: { h }, gamepad: { buttons: btn(), axes: [0, 0, 0, 0], hapticActuators: [{ pulse() { } }] } }), tf = (p, q = [0, 0, 0, 1]) => ({ transform: { position: { x: p[0], y: p[1], z: p[2] }, orientation: { x: q[0], y: q[1], z: q[2], w: q[3] } } });
async function newGame(hero) { const engine = makeEngine(ROOT), sc = engine.scene, player = sc.addObject(null); player.name = 'Player'; const g = new Game(engine, { player, cam: sc.addObject(player), left: sc.addObject(player), right: sc.addObject(player) }); await g.boot(); g.prog.all = true; if (g.heroId !== hero) g.setHero(hero);
  const pose = g.testPose = { L: [-0.2, 1.2, -0.3], R: [0.2, 1.2, -0.3] }; engine.xr = { session: { inputSources: [src('L'), src('R')], addEventListener() { } }, currentReferenceSpace: {}, frame: { getViewerPose: () => tf([0, 1.7, 0]), getPose: q => tf(pose[q.h]) } }; await g.heroesLoaded; return g; }
const wait = ms => new Promise(q => setTimeout(q, ms)), G = [], step = (n = 1) => { for (let i = 0; i < n; i++) { T += 1000 / 72; for (const g of G) g.tick(1 / 72); if (i % 5 === 0) for (const m of rooms.values()) m.tick(5 / 72); } };
const a = await newGame('rambo'); G.push(a); a.devOk = true; const banner = g => g.msgs.map(q => q.text).join('|'), item = (g, id) => g.menu.items.find(q => q.id === id);
// behind the lock: only in DEV; a headset unlocked before PvP was made types its PIN once more
a.menuMain(); assert(!a.menu.items.some(q => /PVP/.test(q.label))); a.menuDev(); assert(item(a, 'pvp')); a.pick({ id: 'pvp' }); assert.equal(a.menu.page, 'pvp'); a.pick({ id: 'pvp:new' }); await wait(5); assert.equal(a.menu.page, 'devlock', 'no ticket: the PIN'); for (const c of '2468') a.pick({ id: 'p' + c }); a.pick({ id: 'pok' }); await wait(5); assert.equal(a.menu.page, 'pvp', 'and back');
a.pick({ id: 'pvp:new' }); await wait(10); step(10); assert(a.mp && a.mp.host && a.mp.slot === 0 && /k=T1/.test(urls.at(-1)), 'in, as host'); const M = room(a.mp.code); assert.equal(M.all.length, 8, 'seven bots'); assert(/CODE: /.test(a.menu.items.map(q => q.label).join())); a.menuMain(); assert(/PVP/.test(a.menu.sub)); a.pick({ id: 'lobby' }); assert.equal(a.menu.page, 'pvp');
a.pick({ id: 'pvp:fill' }); a.pick({ id: 'pvp:fill' }); a.pick({ id: 'pvp:fill' }); step(10); assert.equal(M.cfg.fill, 0, 'bots off'); assert.equal(M.all.length, 1);
// a friend by code; both load; the countdown; each at his own base
const b = await newGame('neo'); G.push(b); b.devOk = true; b.pick({ id: 'pvp' }); b.pick({ id: 'pvp:join' }); for (const c of a.mp.code) b.pick({ id: 'k' + c }); await wait(10); step(20); assert(b.mp && b.mp.slot === 1 && !b.mp.host && M.humans.length === 2); assert(item(b, 'pvp:start').disabled && !item(a, 'pvp:start').disabled); assert.notEqual(M.P[0].team, M.P[1].team);
b.setHero('predator'); assert.equal(M.P[1].hero, 'predator', 'the server knows who he is'); b.setHero('neo');
a.pick({ id: 'pvp:start' }); step(10); for (let k = 0; k < 600 && !(a.arena && a.arena.ready && b.arena && b.arena.ready && a.mp.inMap && b.mp.inMap); k++) { await wait(20); step(3); } assert(a.mp.inMap && b.mp.inMap && a.mode === 'mission', 'on the map'); step(72 * 7); assert(M.phase === 'play' && a.mp.phase === 'play', M.phase); assert(a.p.alive && b.p.alive && a.p.hp === 150 && distXZ(a.p.body, b.p.body) > 100);
assert(!a.arena.run && !/FRAME/.test(banner(a)), 'no frame test'); assert(a.remotes.get('s1').show && a.remotes.get('s1').pose.hk === 'neo', 'he sees Key Neo');
// face to face on a clear spot
const A = [0, w.ground(0, 0, 9), 0]; let B = null; for (let t = 0; t < 6.28 && !B; t += 0.1) { const x = Math.cos(t) * 5, z = Math.sin(t) * 5, g = w.ground(x, z, 9); if (Math.abs(g - A[1]) < 0.4 && w.los([0, A[1] + 1.5, 0], [x, g + 1.2, z]) && !w.blockedAt(x, z, g, 0.3, 1.7)) B = [x, g, z]; }
const put = (g, at, to) => { const p = M.P[g.mp.slot]; p.at = at.slice(); p.safe = 0; p.poseT = T; g.p.body = at.slice(); g.p.feet = at.slice(); g.p.yaw = Math.atan2(-(to[0] - at[0]), -(to[2] - at[2])); g.placeRig(); }; put(a, A, B); put(b, B, A); step(20);
const E = a.mission.enemies[1]; assert(E.alive && distXZ(E.pos, B) < 0.3 && !a.mission.enemies[0].alive, 'he is a target, you are not'); assert(!a.remotes.get('s1').mark, 'no mark on an enemy');
// the gun, aimed as the game aims it: the server takes his health, he feels it
const gunAt = () => { const o = [A[0], A[1] + 1.4, A[2]], h = [B[0], B[1] + 1.2, B[2]], ht = a.raycastShot(o, norm(sub(h, o)), 100); return { o, h, ht }; }; { const { ht } = gunAt(); assert(ht && ht.kind === 'enemy' && ht.id === 1, JSON.stringify(ht)); }
const shoot = (part = 'body') => { const { o, h } = gunAt(); if (part === 'head') h[1] = B[1] + 1.64; a.net.send({ t: 'shot', o, h, w: 'rifle' }); a.net.send({ t: 'hit', e: 1, part, dmg: 42 }); }; shoot(); step(12); assert.equal(b.p.hp, 58, 'the machine gun: 42'); assert.equal(M.P[1].hp, 58); b.hurt(50); assert.equal(b.p.hp, 58, 'nothing else hurts him here');
b.p.hp = 9999; step(10); assert.equal(b.p.hp, 58, 'the server\'s count stands');
b.abil.stopT = 5; step(12); step(40); shoot(); step(12); assert.equal(b.p.hp, 58, 'bullet time'); b.abil.stopT = 0; step(40);
// dead: down, scored on both sides, no beacon, back in a few seconds at full health; no revive
a.guns.rifle.mag = 50; shoot('head'); step(12); assert(!b.p.alive && /RAMON P1 GOT YOU/.test(banner(b)), banner(b)); assert(/YOU GOT KEY NEO/.test(banner(a)) || a.mp.pl.get(0).k === 1); assert.equal(a.mp.pl.get(0).k, 1); assert.equal(b.mp.pl.get(1).d, 1); assert.equal(b.mp.score[M.P[0].team], 1); assert(a.guns.rifle.mag > 50, 'his belt fed, as for a terrorist'); assert(!a.remotes.get('s1').beacon); step(30); assert(!a.mission.enemies[1].alive);
const at0 = b.p.body.slice(); b.pick({ id: 'pvp:h:blade' }); assert.equal(b.mp.want, 'blade'); step(72 * 5); assert(b.p.alive && b.heroId === 'blade' && Math.abs(b.p.hp - 100.5) < 1.5 && distXZ(b.p.body, at0) > 15, 'back, as West Pipes, somewhere else: ' + [b.p.alive, b.heroId, b.p.hp, distXZ(b.p.body, at0)]); assert.equal(M.P[1].hero, 'blade'); assert(b.mp.safe || M.P[1].safe <= 0);
// a blow from b's sword reaches a
put(a, A, B); put(b, [A[0] + (B[0] - A[0]) * 0.2, A[1], A[2] + (B[2] - A[2]) * 0.2], A); step(20); b.landStrike({ target: b.mission.enemies[0], dmg: 50 }, 'impact_2'); step(10); assert.equal(a.p.hp, 100, 'the sword: 50 of Ramon\'s 150: ' + a.p.hp); b.takeHold(b.mission.enemies[0], 'R'); assert(!b.grab, 'nobody grabs a player');
// Ethan Prey as one of theirs: his enemies see a teammate, mark and all
{ const p = M.P[1]; b.setHero('cruise'); step(3); p.hero = p.hk = 'cruise'; p.want = null; b.toggleDisguise(); assert.equal(b.abil.dg, 'rambo'); step(20); const q = a.remotes.get('s1'); assert(q.pose.hk === 'rambo' && q.fake && q.mark && a.mission.enemies[1].alive, 'he looks like one of yours, and can still be shot'); b.dropDisguise('X'); step(20); assert(q.pose.hk === 'cruise' && !q.fake); }
// the wrist, the pause menu, the scores
assert(/RED|BLUE/.test(a.pvpLines('X')[1]) && /HP/.test(a.pvpLines('X')[0])); a.paused = true; a.menuPause(); assert(item(a, 'pvp:leave') && item(a, 'pvp:lobby') && !item(a, 'restart')); a.pick({ id: 'pvp:mode' }); step(6); assert.equal(M.next.mode, 'ffa'); a.pick({ id: 'pvp:fill' }); step(6); a.pick({ id: 'pvp:score' }); assert(/1 KILLS/.test(a.menu.items[0].note)); a.pick({ id: 'pvp:pause' }); a.pick({ id: 'resume' });
// a dropped connection: back in by itself
{ const ws = b.net.ws; ws.drop(); step(3); assert(b.mp && b.net.status === 'reconnecting' && b.net.online); await wait(700); step(40); assert(b.mp && b.net.status === 'online' && b.mp.inMap && b.p.alive, 'back'); assert.equal(M.humans.length, 2); }
// the round ends: who won, then the next one by itself, free for all with bots
M.score[M.P[a.mp.slot].team] = PVP.modes.teams.score; step(12); assert.equal(a.menu.page, 'pvpend'); assert(/YOUR TEAM WINS/.test(a.menu.title) && /WINS/.test(b.menu.title) && !/YOUR/.test(b.menu.title), a.menu.title + b.menu.title); assert(!a.mission.enemies.some(e => e.alive), 'no shooting now'); step(72 * (PVP.end + PVP.count + 2)); assert(M.phase === 'play' && M.cfg.mode === 'ffa' && !a.menu.visible, M.phase + a.menu.visible); assert.equal(M.all.length, 4, 'two bots'); step(200); assert.equal([...a.remotes.values()].filter(q => q.show).length, 3); assert(![...a.remotes.values()].some(q => q.mark && q.mark.active !== false && q.markRoot === a.levelRoot && a.mp.cfg.mode === 'teams'));
// a minute of it with the bots loose: nothing breaks
step(72 * 60); assert(M.all.some(p => p.bot && (p.k || p.d))); assert(a.mode === 'mission' && b.mode === 'mission');
// one leaves; the host takes everyone back; and the co-op game is as it was
b.pvpLeave(); step(5); assert(!b.mp && b.mode === 'dojo' && b.net.isHost && !b.net.online && M.humans.length === 1 && b.menu.page === 'pvp'); a.pick({ id: 'pvp:lobby' }); step(20); assert(a.mp && a.mode === 'dojo' && a.mp.phase === 'lobby' && a.menu.page === 'pvp'); a.pick({ id: 'devlock' }); assert(!a.mp && !a.net.online && !a.arena && !M.humans.length, 'LOCK DEV: out');
await a.enterMission(1, 'jungle'); step(40); assert(a.mission.enemies.length > 5 && a.net.isHost && a.p.alive); a.hurt(10); assert.equal(a.p.hp, 140, 'and missions hurt again');
console.log('pvp game: all passed'); process.exit(0);
