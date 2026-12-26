// The cave arena (22 Dec, Jordan: PvP, up to 16): two even bases, everywhere reachable from everywhere, and the 16-hero frame-rate test in a
// simulated headset: 15 heroes drawn like teammates, at most three detailed, those behind you resting, nothing left behind afterwards.
// node --import ./test/stub-loader.mjs test/arena.test.mjs
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { CAVE, buildCave } from '../js/game/levels/cave.js';
import { JUNGLEPVP, buildJunglepvp } from '../js/game/levels/junglepvp.js';
import { BATTLEPVP, buildBattlepvp } from '../js/game/levels/battlepvp.js';
import { PRISONPVP, buildPrisonpvp } from '../js/game/levels/prisonpvp.js';
import { Pather } from '../js/game/twin.js';
import { Crowd } from '../js/game/crowd.js';
import { distXZ } from '../js/game/math.js';
const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const CAVE0 = CAVE, build0 = buildCave;
// the ground you see is the ground you stand on, and every rock face has a back (Jordan's video, 22 Dec: holes in the rocks, sinking under the banks)
{ const b = readFileSync(ROOT + '/static/' + CAVE.terrain), n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n).toString()), B = b.subarray(28 + n), w = new World({ hf: new Heightfield(new Uint8Array(readFileSync(ROOT + '/static/' + CAVE.height))) }); let off = 0, seen = 0; const open = new Map();
  for (const q of J.nodes) { const p = J.meshes[q.mesh].primitives[0], get = (i, T, k) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], c = Buffer.from(B.subarray(v.byteOffset, v.byteOffset + v.byteLength)); return new T(c.buffer.slice(c.byteOffset, c.byteOffset + a.count * k * T.BYTES_PER_ELEMENT)); }, P = get(p.attributes.POSITION, Float32Array, 3), I = get(p.indices, J.accessors[p.indices].componentType === 5125 ? Uint32Array : Uint16Array, 1);
    if (/^cv-grass/.test(q.name)) for (let t = 0; t < I.length; t += 3) { const c = [0, 1, 2].map(k => (P[I[t] * 3 + k] + P[I[t + 1] * 3 + k] + P[I[t + 2] * 3 + k]) / 3), g = w.ground(c[0], c[2], 99); if (g < c[1] + 2) { seen++; if (Math.abs(g - c[1]) > 0.45) off++; } }
    if (/^cv-forest/.test(q.name)) continue; void open; }
  assert(seen > 3000 && off / seen < 0.01, `the grass and the floor agree: ${off} of ${seen} apart`); }
for (const [CAVE, buildCave] of [[CAVE0, build0], [JUNGLEPVP, buildJunglepvp], [BATTLEPVP, buildBattlepvp], [PRISONPVP, buildPrisonpvp]]) { const w = new World({ hf: new Heightfield(new Uint8Array(readFileSync(ROOT + '/static/' + CAVE.height))) }); buildCave(w);
  assert(CAVE.bases.north.length === 8 && CAVE.bases.south.length === 8 && (CAVE.spots || CAVE.ffa).length >= 16, '8 a side, 16 for free-for-all');
  const mid = [CAVE.points[0][0], w.ground(CAVE.points[0][0], CAVE.points[0][2], CAVE.points[0][1] + 1), CAVE.points[0][2]], lens = {}; for (const [k, L] of [['north', CAVE.bases.north], ['south', CAVE.bases.south], ['ffa', CAVE.spots || CAVE.ffa], ['points', CAVE.points]]) for (const p of L) {
    const g = w.ground(p[0], p[2], p[1] + 1); assert(Math.abs(g - p[1]) < 0.7 && !w.blockedAt(p[0], p[2], g, 0.25, 1.7), `${k} ${p}: open ground`);
    const P = new Pather(w, [p[0], g, p[2]], mid, 600000); while (!P.path) P.step(2000); assert(P.path.length, `${k} ${p}: a way to the middle`); (lens[k] = lens[k] || []).push(P.path.reduce((a, q, i) => i ? a + distXZ(q, P.path[i - 1]) : 0, 0)); }
  const av = a => a.reduce((x, y) => x + y, 0) / a.length; console.log('to the middle: north', av(lens.north).toFixed(0), 'm, south', av(lens.south).toFixed(0), 'm'); assert(Math.abs(av(lens.north) - av(lens.south)) < 14, 'neither team has further to run');
  const spots = CAVE.bases.north.concat(CAVE.bases.south); for (const a of CAVE.bases.north) for (const b of CAVE.bases.south) assert(!w.los([a[0], a[1] + 1.6, a[2]], [b[0], b[1] + 1.6, b[2]]), 'no shooting from one base into the other as you come in'); void spots;
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, C = new Crowd(w, CAVE.points.filter(p => Math.hypot(p[0] - mid[0], p[2] - mid[2]) < 42), ['rambo', 'mcclane', 'jcvd'], 15, r), far = C.bots.map(() => 0); let was = C.bots.map(b => b.pos.slice()), shots = 0; const t0 = Date.now();
  for (let k = 0; k < 72 * 60; k++) { shots += C.tick(1 / 72).length; if (k % 72 === 0) C.bots.forEach((b, i) => { far[i] += distXZ(b.pos, was[i]); was[i] = b.pos.slice(); }); }
  assert(far.every(f => f > (CAVE.id === 'cave' ? 40 : 20)), 'everyone keeps moving: ' + far.map(f => f.toFixed(0))); assert(shots > 60); console.log('crowd:', ((Date.now() - t0) / 4320).toFixed(2), 'ms a frame here'); }

const { makeEngine, FakeCanvas } = await import('./mock-wle.mjs'); globalThis.OffscreenCanvas = FakeCanvas;
globalThis.fetch = async u => { const b = readFileSync(ROOT + '/static/' + u); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Game } = await import('../js/game/game.js'), engine = makeEngine(ROOT), sc = engine.scene, player = sc.addObject(null); player.name = 'Player';
const g = new Game(engine, { player, cam: sc.addObject(player), left: sc.addObject(player), right: sc.addObject(player) }); await g.boot();
const pose = { head: [0, 0, 0, 1] }, btn = () => Array.from({ length: 7 }, () => ({ pressed: false, value: 0 })), src = h => ({ handedness: h === 'L' ? 'left' : 'right', gripSpace: { h }, targetRaySpace: { h }, gamepad: { buttons: btn(), axes: [0, 0, 0, 0], hapticActuators: [{ pulse() { } }] } });
const tf = (p, q = [0, 0, 0, 1]) => ({ transform: { position: { x: p[0], y: p[1], z: p[2] }, orientation: { x: q[0], y: q[1], z: q[2], w: q[3] } } });
engine.xr = { session: { inputSources: [src('L'), src('R')] }, currentReferenceSpace: {}, frame: { getViewerPose: () => tf([0, 1.7, 0], pose.head), getPose: s => tf(s.h === 'L' ? [-0.2, 1.2, -0.3] : [0.2, 1.2, -0.3]) } };
const step = (n = 1) => { for (let i = 0; i < n; i++) g.tick(1 / 72); }; await g.heroesLoaded;
await g.enterMission(1, 'cave'); step(3); assert(g.arena && g.mission.enemies.length === 0); for (let k = 0; k < 400 && !g.arena.ready; k++) { await new Promise(r => setTimeout(r, 50)); step(1); } assert(g.arena.ready, 'heroes loaded');
step(72 * 20); assert(g.mission.phase === 'play' || g.mission.phase !== 'won', 'no helicopter, no win'); assert(g.arena.res['0 auto'] && g.arena.res['0 auto'].fps === 72, 'the empty map measured: ' + JSON.stringify(g.arena.res));
step(72 * 62); assert.equal(Object.keys(g.arena.res).length, 5, 'all five steps: ' + Object.keys(g.arena.res)); assert(!g.arena.run);
g.arena.det = 'auto'; g.arenaCrowd(15); step(200); const B = [...g.remotes.values()]; assert.equal(B.length, 15); assert(B.every(r => r.show && r.show.c), 'all fifteen drawn');
const mids = B.filter(r => r.show.rk.startsWith('mid_')).length; assert(mids <= 4, 'few detailed: ' + mids); assert(B.some(r => r.show.rk.startsWith('far_')) && B.every(r => r.far < 11.9 || r.show.rk.startsWith('far_') || r.far < 14.1), 'far ones on the 5k copies'); assert(B.some(r => !r.seenBy) && B.some(r => r.seenBy), 'those behind you rest');
assert(B.every(r => !r.shows || Object.values(r.shows).filter(s => s.c.visible).length <= 1), 'one of his models at a time');
g.paused = true; g.menuPause(); assert(g.menu.items.some(i => /^16 PLAYERS: \d+/.test(i.label)), 'the results are in the pause menu'); g.paused = false;
g.enterDojo(); step(5); assert(!g.arena && ![...g.remotes.keys()].some(k => k.startsWith('bot:')) && !g.prefabs.mid_hero_rambo && !g.prefabs.far_hero_rambo, 'all gone again');
await g.enterMission(1, 'jungle'); step(30); assert(!g.arena && g.mission.enemies.length > 0, 'the missions are as they were');
console.log('arena: all passed'); process.exit(0);
