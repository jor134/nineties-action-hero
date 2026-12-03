// Headless checks of the game logic on the real dam height field: walking the walkway, sight lines, a scripted mission run.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { buildDam, DAM } from '../js/game/levels/dam.js';
import { buildDojo } from '../js/game/levels/dojo.js';
import { Mission, Drill, PHASE } from '../js/game/mission.js';
import { Gun } from '../js/game/weapons.js';
import { dist, distXZ } from '../js/game/math.js';

const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/dam_height.bin', import.meta.url))));
const world = new World({ hf });
const rails = JSON.parse(readFileSync(new URL('../static/assets/dam_rails.json', import.meta.url), 'utf8'));
const L = buildDam(world, rails);
console.log('rail triangles', L.geo.rail.i.length / 3);
console.log('start', L.start[0].map(v => v.toFixed(2)), 'house floor', L.floorY.toFixed(2), 'boxes', world.boxes.length);
for (const k in L.geo) { const g = L.geo[k].finish(); assert(g.pos.length === g.nrm.length && g.idx.length % 3 === 0, k); }
assert(L.start[0][1] > 9.5 && L.start[0][1] < 11.5, 'start on the deck');

// walk the walkway east from the start, weaving round cover, to the house door
let p = L.start[0].slice(), maxStall = 0;
const route = [[-60, 0.2], [-40, 0.2], [-20, 0.1], [0, 0.0], [20, 0.1], [36, 0.3], [44, 2.5], [46, 4.2], [48, 6.3], [53, 6.3], [56.6, 6.3], [56.6, 4.6], [59, 2.5]];
for (const [tx, tz] of route) {
  for (let i = 0; i < 4000 && distXZ(p, [tx, 0, tz]) > 0.3; i++) {
    const dx = tx - p[0], dz = tz - p[2], l = Math.hypot(dx, dz), st = Math.min(l, 0.05);
    let np = world.move(p, dx / l * st, dz / l * st);
    if (distXZ(np, p) < 1e-4) np = world.move(p, 0, (i % 40 < 20 ? 1 : -1) * 0.05);   // sidestep cover
    if (distXZ(np, p) < 1e-4) maxStall++; p = np;
  }
  assert(distXZ(p, [tx, 0, tz]) <= 0.35, `reached ${tx},${tz} (at ${p.map(v => v.toFixed(2))})`);
}
console.log('walked to the door, feet', p.map(v => v.toFixed(2)));
assert(p[1] > L.floorY - 0.3, 'inside at floor level');
// cannot walk off the deck into the reservoir
const edge = world.move([-40, world.ground(-40, 0), 0], 0, -6);
assert(edge[2] > -2, 'parapet stops you: z=' + edge[2].toFixed(2));
// the gatehouse blocks sight from the walkway to the bank behind it
const eye = [-79, L.start[0][1] + 1.6, 0];
console.log('LOS start->first enemy', world.los(eye, [-66, L.def.enemies[0].pos[1] + 1.6, 1.1]));

// mission: player stands at the start, terrorists should not see through the gatehouse; then teleport through objectives
const m = new Mission(L.def, world, 5);
const pl = { id: 'a', head: [eye[0], eye[1], eye[2]], feet: L.start[0].slice(), alive: true };
let shots = 0;
for (let t = 0; t < 5; t += 0.05) for (const ev of m.update(0.05, [pl])) if (ev.t === 'eshot') shots++;
console.log('enemy shots at the start in 5 s:', shots);
for (const [i, e] of m.enemies.entries()) assert(isFinite(e.pos[1]) && e.pos[1] > 5, 'enemy ' + i + ' on ground ' + e.pos);
for (let i = 0; i < m.enemies.length; i++) m.hitEnemy(i, 'head', 200, 'a');
for (const c of m.charges) { for (let t = 0; t < 3.2; t += 0.1) { m.work('disarm', c.id, 'a', 0.1); m.update(0.1, [pl]); } assert(!c.armed, 'charge disarmed'); }
for (const h of m.hostages) { for (let t = 0; t < 1.6; t += 0.1) { m.work('free', h.id, 'a', 0.1); m.update(0.1, [pl]); } assert(h.freed, 'hostage freed'); }
assert.equal(m.phase, PHASE.EXTRACT);
// hostages walk to the LZ
for (let t = 0; t < 40; t += 0.1) m.update(0.1, [pl]);
console.log('hostages', m.hostages.map(h => [h.safe, distXZ(h.pos, L.def.lz).toFixed(1)]));
pl.feet = L.def.lz.slice(); pl.head = [L.def.lz[0], L.def.lz[1] + 1.6, L.def.lz[2]];
for (let t = 0; t < 10 && m.phase !== PHASE.WON; t += 0.1) m.update(0.1, [pl]);
assert.equal(m.phase, PHASE.WON, 'mission won: ' + m.reason);
// snapshot round trip
const m2 = new Mission(L.def, world, 5); m2.applySnapshot(JSON.parse(JSON.stringify(m.snapshot())));
assert.equal(m2.enemies.filter(e => e.state === 'dead').length, m.enemies.length);
// remote work in 10 Hz steps still completes
const m3 = new Mission(L.def, world, 5);
for (let t = 0, k = 0; t < 4; t += 1 / 72, k++) { if (k % 7 === 0) m3.work('disarm', 0, 'b', 0.1); m3.update(1 / 72, []); }
assert(!m3.charges[0].armed, 'remote disarm completes');
// timer runs out
const m4 = new Mission({ ...L.def, time: 1 }, world); for (let t = 0; t < 1.5; t += 0.1) m4.update(0.1, [pl]); assert.equal(m4.phase, PHASE.LOST);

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
console.log('ok');
