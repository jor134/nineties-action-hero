// Headless checks of the game logic on the real dam map: walking the whole route, every hostage's way out, every charge
// slot within reach, the random picks, sight lines, a scripted mission run.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { buildDam, DAM, wayOut } from '../js/game/levels/dam.js';
import { FLOOR, SHELLS, TOWERS, PLANT_DZ as DZ } from '../js/game/levels/dam_layout.js';
import { buildDojo } from '../js/game/levels/dojo.js';
import { Mission, Drill, PHASE } from '../js/game/mission.js';
import { Gun } from '../js/game/weapons.js';
import { dist, distXZ, forward } from '../js/game/math.js';

const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/dam_height.bin', import.meta.url))));
const world = new World({ hf });
const L = buildDam(world, 5);
console.log('boxes', world.boxes.length, 'enemies', L.def.enemies.length, 'start', L.start[0].map(v => v.toFixed(2)));
for (const k in L.geo) { const g = L.geo[k].finish(); assert(g.pos.length === g.nrm.length && g.idx.length % 3 === 0, k); assert(g.pos.length / 3 < 65536, k + ' fits 16-bit indices'); }
assert(Math.abs(L.start[0][1] - 40.4) < 0.3, 'start in the car park');

// walker: straight at each point, sidestepping when stuck
const walk = (p, pts, label) => {
  for (const q of pts) {
    for (let i = 0; i < 6000 && distXZ(p, q) > 0.3; i++) {
      const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), st = Math.min(l, 0.05);
      let np = world.move(p, dx / l * st, dz / l * st);
      if (distXZ(np, p) < 1e-4) np = world.move(p, -dz / l * 0.05 * (i % 60 < 30 ? 1 : -1), dx / l * 0.05 * (i % 60 < 30 ? 1 : -1));
      p = np;
    }
    assert(distXZ(p, q) <= 0.35, `${label}: reached ${q.map(v => v.toFixed(1))} (stuck at ${p.map(v => v.toFixed(2))})`);
  }
  return p;
};
const at = (x, z) => [x, 0, z], node = k => { const n = DAM.ways.nodes[k]; return [n[0], 0, n[1]]; };
// the whole route on foot: through the car park and its north gate into the plant by the east hall's south door, through the plant
// (east hall, yard, east wing, turbine hall, entrance block), out to the dam, along the crest into the last tower, on to the LZ
let p = walk(L.start[0].slice(), [at(-240, -58), at(-202, -60), at(-202, -88), at(-202.4, -101), node('E4')], 'route');
assert(p[1] > FLOOR - 0.1 && p[1] < FLOOR + 0.2, 'inside the east hall at floor level');
p = walk(p, ['E3', 'E2', 'E1', 'ehW', 'yard', 'eOut', 'eS2', 'pdS', 'pdN', 'eC', 'eNi', 'eNo', 'hF', 'hE', 'hN', 'aS', 'cor', 'cD', 'lob', 'aN', 'pN', ...Array.from({ length: 17 }, (_, i) => 'k' + i), 'tower4d', 'tower4i'].map(node), 'route');
assert(Math.abs(p[1] - FLOOR) < 0.05, 'in the last tower at ' + p[1]);
p = walk(p, ['tower4d', 'k16', 'k17', 'k18', 'k19', 'k20', 'LZ'].map(node), 'route');
console.log('walked start -> LZ, feet', p.map(v => v.toFixed(2)));
// up the turbine hall's west catwalk stairs, and the east hall's control room stairs
p = walk([-280, FLOOR, 60 + DZ], [at(-285.5, 62.5 + DZ), at(-285.5, 70.2 + DZ), at(-288.5, 70.2 + DZ), at(-288.5, 100 + DZ)], 'west catwalk'); assert(Math.abs(p[1] - 45) < 0.05, 'on the west catwalk at ' + p[1]);
p = walk([-258, FLOOR, 110 + DZ], [at(-257.4, 112.6 + DZ), at(-257.4, 119.4 + DZ), at(-254.4, 119.4 + DZ), at(-254.4, 90 + DZ)], 'east catwalk'); assert(Math.abs(p[1] - 45) < 0.05, 'on the east catwalk at ' + p[1]);
p = walk([-200, FLOOR, 117 + DZ], [node('S0'), node('stTop'), node('land'), node('crIn'), node('cr')], 'control room'); assert(Math.abs(p[1] - 44) < 0.05, 'in the control room at ' + p[1]);
// you can't walk out through the walls or off the map
const wallTest = world.move([-270, FLOOR, 90 + DZ], -40, 0); assert(wallTest[0] > -291, 'hall wall holds: x=' + wallTest[0].toFixed(2));
const road = world.move([-230, 38.15, 18], 0, 10); assert(road[2] < 25, 'road kerb stops you away from the steps');
// every hostage slot has a way out that a walker can follow
for (const h of DAM.hostageSlots) {
  const path = wayOut(h.node, (x, z) => world.ground(x, z, FLOOR + 0.3));
  const q = walk(h.pos.slice(), path, 'hostage ' + h.node); assert(distXZ(q, L.def.lz) < 1.5, 'hostage from ' + h.node + ' reaches the LZ');
}
// every charge slot can be reached: a spot in front of it, on the floor, not inside anything, charge at arm's height
for (const c of DAM.chargeSlots) {
  const f = [Math.sin(c.yaw), Math.cos(c.yaw)], s = [c.pos[0] + f[0] * 0.65, c.pos[2] + f[1] * 0.65], g = world.ground(s[0], s[1], c.pos[1] - 0.8);
  assert(isFinite(g) && c.pos[1] - g > 0.5 && c.pos[1] - g < 1.9 && !world.blockedAt(s[0], s[1], g, 0.25, 1.7), `charge slot ${c.zone} ${c.pos} reachable (ground ${g})`);
}
// random picks: five charges (at most two per zone, one in the turbine hall, one in the east hall), three hostages in different zones
const seen = new Set();
for (let sd = 1; sd <= 60; sd++) {
  const Ls = buildDam(new World({ hf }), sd), z = Ls.def.charges.map(c => c.zone), hz = Ls.def.hostages.map(h => h.zone);
  assert(z.length === 5 && z.includes('hall') && z.includes('ehall') && Object.values(z.reduce((a, k) => (a[k] = (a[k] || 0) + 1, a), {})).every(n => n <= 2), 'charges ' + z);
  assert(hz.length === 3 && new Set(hz).size === 3, 'hostages ' + hz); seen.add(JSON.stringify(Ls.def.charges.map(c => c.pos)) + JSON.stringify(Ls.def.hostages.map(h => h.pos)));
}
assert(seen.size > 30, 'runs differ: ' + seen.size + ' layouts in 60 seeds');
assert.equal(JSON.stringify(buildDam(new World({ hf }), 9).def), JSON.stringify(buildDam(new World({ hf }), 9).def), 'same seed, same layout (co-op)');
// terrorists stand on the floor, not inside anything
for (const [i, e] of L.def.enemies.entries()) assert(isFinite(e.pos[1]) && e.pos[1] >= 38 && !world.blockedAt(e.pos[0], e.pos[2], e.pos[1], 0.25, 1.7), 'enemy ' + i + ' placed ' + e.pos);
// the plant's walls hide its inside from the car park
const eye = [L.start[0][0], L.start[0][1] + 1.6, L.start[0][2]];
assert(!world.los([-262, 41.6, 33 + DZ], [-262, 41.6, 80 + DZ]), 'entrance block wall blocks sight into the hall');
assert(world.los([-262.2, 41.6, 30 + DZ], [-262.2, 41.6, 44 + DZ]), 'you can see into the lobby through the door');

// mission: teleport through the objectives
const m = new Mission(L.def, world, 5);
const pl = { id: 'a', head: eye.slice(), feet: L.start[0].slice(), alive: true };
let shots = 0;
for (let t = 0; t < 5; t += 0.05) for (const ev of m.update(0.05, [pl])) if (ev.t === 'eshot') shots++;
console.log('enemy shots at the start in 5 s:', shots);
const boss = m.enemies.find(e => e.hvt); assert(boss && boss.hp === 600 && boss.model === 'boss' && boss.boss, 'the businessman: a hand-to-hand boss, 600 health');
assert(L.def.enemies.find(e => e.hvt) && (() => { const T = TOWERS[3].box, b = boss.pos; return b[0] > T[0] && b[0] < T[1] && b[2] > T[2] && b[2] < T[3]; })(), 'he is in the last tower');
for (let i = 0; i < m.enemies.length; i++) if (!m.enemies[i].hvt) m.hitEnemy(i, 'head', 200, 'a');
for (const c of m.charges) { for (let t = 0; t < 3.2; t += 0.1) { m.work('disarm', c.id, 'a', 0.1); m.update(0.1, [pl]); } assert(!c.armed, 'charge disarmed'); }
for (const h of m.hostages) { for (let t = 0; t < 1.6; t += 0.1) { m.work('free', h.id, 'a', 0.1); m.update(0.1, [pl]); } assert(h.freed, 'hostage freed'); }
assert.equal(m.phase, PHASE.PLAY, 'no chopper while the businessman lives'); assert(m.events.some(e => e.t === 'say' && /BUSINESSMAN/.test(e.msg)) || m.hvtNag, 'you are told to find him');
m.hitEnemy(boss.id, 'head', 200, 'a'); assert(boss.alive && boss.hp === 600 && m.events.some(e => e.t === 'immune'), 'a bullet does nothing to him');
// his guard: from in front he blocks (no damage, 'bblock'); as he winds up a punch, or from behind, it lands
{ const f = forward(boss.yaw), p0 = { feet: pl.feet, head: pl.head };
  pl.feet = [boss.pos[0] + f[0], boss.pos[1], boss.pos[2] + f[2]]; pl.head = [pl.feet[0], pl.feet[1] + 1.6, pl.feet[2]]; m.players = [pl];
  assert(!m.hitEnemy(boss.id, 'body', 20, 'a', 0, null, null, true) && boss.hp === 600 && m.events.some(e => e.t === 'bblock'), 'a punch from the front: blocked');
  boss.punchT = 0.3; m.hitEnemy(boss.id, 'body', 20, 'a', 0, null, null, true); assert.equal(boss.hp, 580, 'as he winds up: it lands'); boss.punchT = 0;
  pl.feet = [boss.pos[0] - f[0], boss.pos[1], boss.pos[2] - f[2]]; pl.head = [pl.feet[0], pl.feet[1] + 1.6, pl.feet[2]];
  m.hitEnemy(boss.id, 'body', 20, 'a', 0, null, null, true); assert.equal(boss.hp, 560, 'from behind: it lands'); boss.hp = 600; pl.feet = p0.feet; pl.head = p0.head; }
boss.punchT = 0.3;   // the death punches below land as he winds up
for (let k = 0; k < 3; k++) m.hitEnemy(boss.id, 'body', 1000, 'a', 0, null, null, true);
assert(boss.alive && boss.hp === 150, 'three death punches: 150 each (' + boss.hp + ')'); m.hitEnemy(boss.id, 'body', 1000, 'a', 0, null, null, true); assert(!boss.alive, 'the fourth finishes him'); boss.punchT = 0;
m.update(0.1, [pl]); assert.equal(m.phase, PHASE.EXTRACT);
for (let t = 0; t < 600 && !m.hostages.every(h => h.safe); t += 0.1) m.update(0.1, [pl]);   // from the far towers it is a long walk
console.log('hostages', m.hostages.map(h => [h.safe, distXZ(h.pos, L.def.lz).toFixed(1)]));
assert(m.hostages.every(h => h.safe), 'all hostages reach the LZ');
pl.feet = L.def.lz.slice(); pl.head = [L.def.lz[0], L.def.lz[1] + 1.6, L.def.lz[2]];
for (let t = 0; t < 10 && m.phase !== PHASE.WON; t += 0.1) m.update(0.1, [pl]);
assert.equal(m.phase, PHASE.WON, 'mission won: ' + m.reason);
// the hand-to-hand fight: he waits until someone steps into his office; then his health is set by the team (600, +300 each extra),
// he closes in and punches; he can't be grabbed; when the office empties he goes back to his spot
{
  const mb = new Mission(L.def, world, 5), B = mb.enemies.find(e => e.boss), A = B.boss.arena;
  const at = (x, z) => ({ id: 'a', feet: [x, B.pos[1], z], head: [x, B.pos[1] + 1.6, z], alive: true }), out = at(A.x0 - 8, A.z1 + 6), other = { ...at(0, 0), id: 'b', feet: [0, 40, 0], head: [0, 41.6, 0] };
  for (let t = 0; t < 2; t += 0.1) mb.update(0.1, [out, other]); assert(!B.fightOn && B.hp === 600, 'nobody in his office: he waits');
  const inside = at((A.x0 + A.x1) / 2, A.z1 - 1.0); let punches = 0;
  for (let t = 0; t < 12; t += 1 / 30) for (const ev of mb.update(1 / 30, [inside, other])) if (ev.t === 'epunch' && ev.to === 'a') punches++;
  assert(B.fightOn && B.maxHp === 900, 'two players: 900 health (' + B.maxHp + ')'); assert(punches >= 3, 'he came over and punched: ' + punches);
  assert.equal(mb.work('grab', B.id, 'a', 0), null, 'he can\'t be grabbed');
  const p0 = B.pos.slice(); for (let t = 0; t < 15; t += 0.1) mb.update(0.1, [out, other]); assert(distXZ(B.pos, B.home) < 0.6 && distXZ(p0, B.home) > 0.3 || distXZ(B.pos, B.home) < 0.6, 'the office empty: back to his spot');
}
// snapshot round trip
// (18 Dec) a hostage shot by one of you: five minutes off the clock (never under 10 s), not a lost mission
{ const mh = new Mission(L.def, world, 5), t0 = mh.time; mh.hitHostage(0, 'me'); assert(mh.hostages[0].dead && mh.phase === PHASE.PLAY && Math.abs(mh.time - (t0 - 300)) < 1e-6, 'five minutes off: ' + mh.time);
  assert(mh.events.some(e => /5 MINUTES OFF THE CLOCK/.test(e.msg || '')), 'and you are told'); mh.hitHostage(0, 'me'); assert(Math.abs(mh.time - (t0 - 300)) < 1e-6, 'once per hostage');
  mh.time = 200; mh.hitHostage(1, 'me'); assert.equal(mh.time, 10, 'never below 10 s'); }
// (18 Dec) out of time ends the mission even with every bomb disarmed
{ const mt = new Mission(L.def, world, 5); for (const c of mt.charges) c.armed = false; mt.time = 0.01; mt.update(0.05, [pl]); assert.equal(mt.phase, PHASE.LOST, 'out of time: lost, bombs or not'); assert.equal(L.def.time, 1800, 'the Dam: 30 minutes (25 + 5)'); }
const m2 = new Mission(L.def, world, 5); m2.applySnapshot(JSON.parse(JSON.stringify(m.snapshot())));
assert.equal(m2.enemies.filter(e => e.state === 'dead').length, m.enemies.length);
// remote work in 10 Hz steps still completes
const m3 = new Mission(L.def, world, 5);
for (let t = 0, k = 0; t < 4; t += 1 / 72, k++) { if (k % 7 === 0) m3.work('disarm', 0, 'b', 0.1); m3.update(1 / 72, []); }
assert(!m3.charges[0].armed, 'remote disarm completes');
// timer runs out
const m4 = new Mission({ ...L.def, time: 1 }, world); for (let t = 0; t < 1.5; t += 0.1) m4.update(0.1, [pl]); assert.equal(m4.phase, PHASE.LOST);
void dist; void SHELLS;

// guns
const g = new Gun('rifle'); let n = 0;
for (let t = 0; t < 1; t += 1 / 72) n += g.trigger(true, 1 / 72); assert.equal(n, 1, 'rifle starts on semi'); g.trigger(false, 0);
assert.equal(g.toggleMode(), 'auto'); n = 0; for (let t = 0; t < 1; t += 1 / 72) n += g.trigger(true, 1 / 72);
assert(n >= 10 && n <= 13, 'rifle ~11.75 rounds/s on auto, got ' + n);
g.trigger(false, 0); assert(g.ejectMag()); assert(g.insertMag()); assert.equal(g.mag, 30);
// You Can't Hide's handling: run dry, bolt locks back; new magazine; bolt release chambers; racking a live round ejects it
const h = new Gun('pistol'); for (let k = 0; k < 40; k++) { h.trigger(true, 1); h.trigger(false, 0); }
assert(h.locked && !h.chamber && h.mag === 0, 'empty: bolt locked back'); h.trigger(true, 1); assert(h.click, 'dry click'); h.trigger(false, 0);
assert(h.ejectMag() && h.insertMag() && !h.chamber, 'new mag, chamber still empty'); assert.equal(h.release(), 'chamber'); assert(h.chamber && h.mag === 16);
assert.equal(h.rack(), 'ejected-live'); assert(h.chamber && h.mag === 15, 'rack ejects the live round');
assert(h.ejectMag() && !h.hasMag && h.chamber, 'mag out, round still chambered'); assert.equal(h.trigger(true, 1), 1, 'fires the chambered round without a mag');
const pi = new Gun('pistol'); let ps = 0; for (let t = 0; t < 1; t += 1 / 72) ps += pi.trigger(true, 1 / 72); assert.equal(ps, 1, 'pistol is semi-auto');

// dojo + drill
const dw = new World({ floorY: 0 }); const D = buildDojo(dw);
const dp = dw.move([0, 0, 2.5], 0, -20); assert(dp[2] > -6, 'firing line stops you at z=' + dp[2].toFixed(2));
const targets = Array.from({ length: 8 }, () => ({ up: false })); const dr = new Drill(targets); dr.start();
for (let t = 0; t < 60 && dr.state === 'run'; t += 0.05) { dr.update(0.05); targets.forEach((tg, i) => tg.up && dr.hit(i)); }
assert.equal(dr.state, 'done'); assert.equal(dr.hits, 10); console.log('drill score', dr.score());
// parked cars: real car-pack kinds, each with a collider as long as the car
{
  const { CAR_KINDS } = await import('../js/game/levels/dam.js');
  assert(L.cars.length >= 3, 'car park has cars');
  for (const c of L.cars) {
    assert(CAR_KINDS[c.kind], 'known car kind ' + c.kind);
    assert(world.ground(c.pos[0], c.pos[2], c.pos[1] + 3) > c.pos[1] + 0.9, 'car collider stands up to roof height at ' + c.kind);
  }
}
// hero abilities (JCVD): sprint burst drains and refills; the kick lands in front only, stuns and knocks back
{
  const { Abilities } = await import('../js/game/heroes.js');
  const A = new Abilities('jcvd');
  assert.equal(A.sprint(0.1, true, false), 1, 'no sprint standing still');
  assert(A.sprint(0.1, true, true) > 2.5, 'click while moving sprints (2.6x walk)');
  let t = 0; while (A.sprinting && t < 10) { A.sprint(0.1, false, true); t += 0.1; }
  assert(A.sprint(0, false, true) === 1 && t > 5.5 && t < 6.5, 'burst lasts about 6 s (15 Dec: was 2.5), got ' + t.toFixed(1));
  assert.equal(A.sprint(0.1, true, true), 1, 'empty meter: no sprint');
  for (let i = 0; i < 90; i++) A.sprint(0.1, false, false);
  assert(A.meter > 0.99, 'meter refills');
  A.sprint(0.1, true, true); A.sprint(0.1, false, false); assert(!A.sprinting, 'letting go of the stick stops the sprint');
  const en = [{ id: 0, pos: [0, 0, -1.5], alive: true }, { id: 1, pos: [0, 0, 1.0], alive: true }, { id: 2, pos: [0, 0, -1.0], alive: false }];
  const k = A.kick([0, 0, 0], 0, en); assert.equal(k.target.id, 0, 'kick lands on the one in front, not behind or dead');
  assert.equal(A.kick([0, 0, 0], 0, en), null, 'kick cools down');
  A.tick(2); assert.equal(A.kick([0, 0, 0], Math.PI, [en[0]]).target, null, 'facing away: a whiff');
  assert(/RUN .* KICK/.test(A.label()), 'wrist label');
  // on a real mission: kicked terrorist takes damage, is pushed back and stands still while stunned
  const M = new Mission(L.def, world, 3), e = M.enemies[0], p0 = e.pos.slice();
  M.hitEnemy(0, 'body', 55, 'me', 1.6, [0.8, 0, 0]);
  assert.equal(e.hp, 45, 'kick damage');
  const p1 = e.pos.slice(); M.update(1.0, [{ id: 'me', head: [e.pos[0] + 3, e.pos[1] + 1.7, e.pos[2]], feet: [e.pos[0] + 3, e.pos[1], e.pos[2]], alive: true }]);
  assert.deepEqual(e.pos, p1, 'stunned terrorist does not move'); assert(e.stun > 0, 'still stunned after 1 s');
}
// punches: a fast fist into the body lands, a slow one or one pulling back doesn't; three drop a terrorist; two punches + a kick finish
{
  const { Abilities } = await import('../js/game/heroes.js');
  const A = new Abilities('jcvd'), e = { id: 4, pos: [0, 0, -1], alive: true }, fist = [0, 1.3, -0.8];
  assert.equal(A.punch('R', fist, [0, 0, -0.5], [e]), null, 'slow fist: no punch');
  assert.equal(A.punch('R', fist, [0, 0, 3], [e]), null, 'fist pulling back: no punch');
  assert.equal(A.punch('R', [0, 0.3, -0.8], [0, 0, -3], [e]), null, 'too low (knee height): no punch');
  const p1 = A.punch('R', fist, [0, 0, -3], [e]); assert(p1 && p1.target === e && p1.combo === 1, 'fast fist lands');
  assert.equal(A.punch('R', fist, [0, 0, -3], [e]), null, 'same hand cools down');
  const p2 = A.punch('L', fist, [0, 0, -3], [e]); assert(p2 && p2.combo === 2, 'other hand lands, combo 2');
  const k = A.kick([0, 0, 0], 0, [e]); assert(k.finish && k.dmg >= 100, 'two punches then a kick: finisher');
  A.tick(5); A.punch('R', fist, [0, 0, -3], [e]); A.tick(4); const k2 = A.kick([0, 0, 0], 0, [e]); assert(!k2.finish, 'combo runs out after 3 s');
  const M = new Mission(L.def, world, 4), x = M.enemies[1];
  for (let i = 0; i < 3; i++) M.hitEnemy(1, 'body', A.hero.punch.dmg, 'me');
  assert(!x.alive, 'three punches drop a terrorist');
}
// dojo: the hero wing grows with its heroes; sparring partner rules
{
  const D = await import('../js/game/levels/dojo.js');
  assert(D.DOJO.heroSlots.length === D.WINGS.reduce((n, w) => n + w.heroes.length, 0), 'a pedestal per hero');
  const w = new World({ floorY: 0 }); D.buildDojo(w);
  for (const sl of D.DOJO.heroSlots) assert(w.ground(sl.pos[0], sl.pos[2], 1) >= 0.24, 'pedestal under ' + sl.id);
  const one = D.wingFrame({ side: 'east', at: 6, heroes: ['a'] }), seven = D.wingFrame({ side: 'east', at: 6, heroes: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] });
  assert(seven.len > one.len + 10 && seven.slots.length === 7, 'more heroes, a longer wing: ' + one.len + ' m -> ' + seven.len + ' m');
  assert(new Set(seven.slots.map(q => q.pos.join())).size === 7, 'every hero his own pedestal');
  const west = D.wingFrame({ side: 'west', at: 4, heroes: ['a', 'b'] }); assert(west.slots.every(q => q.pos[0] < D.DOJO.hall.x0), 'a west wing grows west');
  const { Sparring, SPAR } = await import('../js/game/spar.js');
  const S = new Sparring(D.RING, 5), you = { head: [D.RING.x, 1.7, D.RING.z + 0.2], body: [D.RING.x, 0.15, D.RING.z + 0.2] };
  let swings = 0, hits = 0;
  for (let i = 0; i < 72 * 12; i++) for (const e of S.update(1 / 72, you)) { if (e.t === 'swing') swings++; if (e.t === 'hitYou') hits++; }
  assert(swings >= 3 && hits >= 1, 'standing still in the ring, the partner swings and lands: ' + swings + ' swings, ' + hits + ' hits');
  const S2 = new Sparring(D.RING, 5); let dodged = 0;
  for (let i = 0; i < 72 * 12; i++) { const ev = S2.update(1 / 72, you); if (ev.some(e => e.t === 'swing')) you.head = [you.head[0] + 0.4, 1.7, you.head[2]]; if (ev.some(e => e.t === 'miss')) { dodged++; you.head = [D.RING.x, 1.7, D.RING.z + 0.2]; } }
  assert(dodged >= 2 && S2.score.it === 0, 'leaning away when it winds up: every punch misses');
  const S3 = new Sparring(D.RING); for (let i = 0; i < SPAR.win; i++) S3.hit({ push: [0, 0, -0.1] });
  assert(S3.over > 0 && /YOU WIN/.test(S3.label()), 'five hits win the round');
  assert.equal(new Sparring(D.RING).update(1, { head: [0, 1.7, 30], body: [0, 0, 30] }).length, 0, 'outside the ring it waits');
}
// the Predator: cloak (full charge, 10 s, recharge), attacks drop it, darts cool down, claws kill in one slash; cloaked he is unseen
{
  const { Abilities, HEROES } = await import('../js/game/heroes.js');
  const A = new Abilities('predator');
  assert(HEROES.predator.noGuns, 'no guns');
  assert(A.toggleCloak() && A.cloaked, 'cloak on'); A.tick(5); assert(A.cloaked, 'still cloaked at 5 s'); A.tick(5.1); assert(!A.cloaked, 'cloak runs out after 10 s');
  assert(!A.toggleCloak(), 'no cloak until it has recharged'); for (let t = 0; t < 21; t += 0.5) A.tick(0.5); assert(A.toggleCloak(), 'recharged after 20 s');
  assert(A.dart() && !A.cloaked, 'a dart flies and drops the cloak'); assert(!A.dart(), 'darts cool down');
  const e = { id: 0, pos: [0, 0, -1], alive: true }, k = A.punch('R', [0, 1.3, -0.8], [0, 0, -3], [e]); assert(k && k.dmg >= 100, 'the claws kill in one slash');
  const m = new Mission(L.def, world, 6), e0 = m.enemies[0], head = [e0.pos[0] + 0.0, e0.pos[1] + 1.6, e0.pos[2]], f = [Math.sin(e0.yaw) * -6, 0, Math.cos(e0.yaw) * -6];
  const pl = { id: 'p', head: [head[0] + f[0], head[1], head[2] + f[2]], feet: [e0.pos[0] + f[0], e0.pos[1], e0.pos[2] + f[2]], alive: true, cloak: 1.5 };
  for (let t = 0; t < 6; t += 0.1) m.update(0.1, [pl]); assert(e0.state !== 'alert', 'cloaked 6 m in front of him: not spotted');
  pl.cloak = 0; for (let t = 0; t < 6; t += 0.1) m.update(0.1, [pl]); assert.equal(e0.state, 'alert', 'uncloaked: spotted');
}


// the city's bombs: kill the bomber for the note; the right wire disarms, a wrong one halves the clock, a second sets it off
{
  const { buildCity } = await import('../js/game/levels/city.js'); const { World } = await import('../js/game/world.js');
  const W = new World({ floorY: 0 }), L = buildCity(W, 5), M = new Mission(L.def, W, 5);
  const c = M.charges[1], b = M.enemies.find(e => e.bomber === 1); assert(c.wires && b, 'a wired bomb and its bomber');
  M.hitEnemy(b.id, 'head', 500, 'me'); assert(c.clue && M.events.some(e => e.t === 'say' && /HIS NOTE: CUT THE (RED|BLUE|YELLOW) WIRE/.test(e.msg)), 'the bomber\'s note');
  const wrong = [0, 1, 2].find(w => w !== c.right), t0 = M.time;
  for (let k = 0; k < 10; k++) M.work('cut', 1 * 3 + wrong, 'me', 0.1);
  assert(c.armed && c.cut[wrong] && Math.abs(M.time - t0 / 2) < 1e-6, 'a wrong wire halves the clock');
  for (let k = 0; k < 10; k++) M.work('cut', 1 * 3 + c.right, 'me', 0.1); assert(!c.armed, 'the right wire disarms it');
  const d = M.charges[2], w1 = [0, 1, 2].filter(w => w !== d.right);
  for (const w of w1) for (let k = 0; k < 10; k++) M.work('cut', 2 * 3 + w, 'me', 0.1);
  assert(M.phase === PHASE.LOST && M.reason === 'THE BOMB WENT OFF', 'two wrong wires: it goes off');
  const s = M.snapshot(), M2 = new Mission(L.def, W, 5); M2.applySnapshot(s); assert(M2.charges[1].clue && !M2.charges[1].armed && M2.charges[2].wrong === 2, 'wire state reaches the clients');
}
// a grabbed terrorist breaks loose after GRAB_HOLD (10) s, on his feet and after you; the dojo's sparring partner too, and a throw scores
{
  const { GRAB_HOLD } = await import('../js/game/mission.js'), { Sparring } = await import('../js/game/spar.js');
  const w = new World({ hf: new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/dam_height.bin', import.meta.url)))) }), L = buildDam(w, 3), M = new Mission(L.def, w, 3);
  const e = M.enemies.find(x => x.alive && !x.boss && !x.hvt), hand = [e.pos[0] + 0.5, e.pos[1] + 1.35, e.pos[2]], pl = { id: 'me', feet: [e.pos[0] + 0.9, e.pos[1], e.pos[2]], head: [e.pos[0] + 0.9, e.pos[1] + 1.6, e.pos[2]], hand, alive: true };
  assert.equal(M.work('grab', e.id, 'me', 0), 1); let loose = null;
  for (let t = 0; t < GRAB_HOLD - 0.2; t += 0.1) for (const ev of M.update(0.1, [pl])) if (ev.t === 'loose') loose = t;
  assert(e.held === 'me' && loose === null, 'held for nearly 10 s');
  for (let t = 0; t < 0.5; t += 0.1) for (const ev of M.update(0.1, [pl])) if (ev.t === 'loose') loose = ev;
  assert(loose && loose.by === 'me' && !e.held && e.state === 'alert', 'after 10 s he breaks loose, alert');
  const S = new Sparring({ x: 0, z: 0, half: 3, h: 0.3 }), P = S.partner; P.pos = [0, 0.3, 0];
  assert(S.grab() && P.held, 'the sparring partner can be grabbed');
  let ev = []; for (let t = 0; t < GRAB_HOLD + 0.2; t += 0.1) ev.push(...S.update(0.1, { head: [0.8, 1.9, 0], body: [0.8, 0.3, 0] }));
  assert(!P.held && ev.some(x => x.t === 'loose'), 'and breaks loose after 10 s');
  P.stun = 0; S.grab(); S.release([4, 1.5, 0], 1.6); ev = []; for (let t = 0; t < 2.5; t += 0.05) ev.push(...S.update(0.05, { head: [0.8, 1.9, 0], body: [0.8, 0.3, 0] }));
  assert(ev.some(x => x.t === 'thrown') && S.score.you === 1 && P.pos[0] > 0.8 && Math.abs(P.pos[0]) <= 2.6, 'thrown: it flies (stopped by the ropes), a point to you: ' + P.pos[0].toFixed(2));
}
console.log('ok');
