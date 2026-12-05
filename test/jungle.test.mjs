// Headless checks of the jungle base: the road on foot from the jeep to the camp and on to the landing zone, every hostage's way
// out, the C4 spots within reach, terrorists standing clear, the backup call, and a scripted run.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { buildJungle, JUNGLE } from '../js/game/levels/jungle.js';
import { P } from '../js/game/levels/jungle_layout.js';
import { Mission, PHASE } from '../js/game/mission.js';
import { distXZ } from '../js/game/math.js';

const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/jungle_height.bin', import.meta.url))));
const world = new World({ hf });
const L = buildJungle(world, 5);
console.log('jungle: boxes', world.boxes.length, 'enemies', L.def.enemies.length, 'hostages', L.def.hostages.map(h => h.zone).join(' '));
const walk = (p, pts, label, w = world) => {
  for (const q of pts) {
    for (let i = 0; i < 9000 && distXZ(p, q) > 0.3; i++) {
      const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), st = Math.min(l, 0.05);
      let np = w.move(p, dx / l * st, dz / l * st);
      if (distXZ(np, p) < 1e-4) np = w.move(p, -dz / l * 0.05 * (i % 60 < 30 ? 1 : -1), dx / l * 0.05 * (i % 60 < 30 ? 1 : -1));
      p = np;
    }
    assert(distXZ(p, q) <= 0.35, `${label}: reached ${q.map(v => v.toFixed(1))} (stuck at ${p.map(v => v.toFixed(2))})`);
  }
  return p;
};
// the whole road from the jeep to the south gate, through the yard, out of the north gate along the trail to the landing zone
let p = walk(L.start[0].slice(), [...P.road.slice(2), P.gateS, P.gateSin, [8, 0, -54], [8, 0, -88], P.gateNin, P.gateN, ...P.trail, P.lz], 'route');
console.log('walked jeep -> camp -> LZ, feet', p.map(v => v.toFixed(2)));
// up the HQ's steps, through the main room, up the inside stair to the top floor, into the office
p = walk(P.hq_foot.slice(), [P.hq_porch, P.hq_in, P.hq_stair, [-6.1, 0, -79.6], P.hq_main2, P.hq_door2, P.hq_off2], 'HQ');
assert(Math.abs(p[1] - 4.3) < 0.05, 'upstairs in the HQ at ' + p[1]);
p = walk(P.radio_foot.slice(), [P.radio_porch, P.radio_in, P.radio_stair, [19.25, 0, -50.6], P.radio_room2], 'radio hut'); assert(Math.abs(p[1] - 4.3) < 0.05, 'upstairs in the radio hut at ' + p[1]);
for (const k of ['bar', 'mess', 'arm']) { p = walk(P[k + '_foot'].slice(), [P[k + '_porch'], P[k + '_in']], k); assert(Math.abs(p[1] - 1.4) < 0.05, k + ' floor'); }
// the fence holds, and so does the map's edge
assert(world.move([-20, 0, -30.5], 0, 6)[2] < -28, 'the fence stops you');
assert(world.move([0, 0, 150], 80, 0)[0] < 40, 'the jungle wall stops you');
// every hostage slot has a way out that a walker can follow
for (const s of JUNGLE.hostageSlots) {
  const Ls = (() => { for (let sd = 1; sd < 400; sd++) { const w = new World({ hf }), b = buildJungle(w, sd), i = b.def.hostages.findIndex(h => h.pos[0] === s.pos[0] && h.pos[2] === s.pos[2]); if (i >= 0) return { w, h: b.def.hostages[i] }; } })();
  assert(Ls, 'slot ' + s.node + ' gets picked');
  const q = walk(Ls.h.pos.slice(), Ls.h.path, 'hostage ' + s.node, Ls.w); assert(distXZ(q, L.def.lz) < 1.5, 'hostage from ' + s.node + ' reaches the LZ');
}
// the C4 spots: you can stand in front of each, at arm's height
for (const c of L.def.charges) {
  const s = [c.pos[0], c.pos[2] + 0.7], g = world.ground(s[0], s[1], 1);
  assert(isFinite(g) && c.pos[1] - g > 0.4 && c.pos[1] - g < 1.8 && !world.blockedAt(s[0], s[1], g, 0.25, 1.7), `C4 spot ${c.zone} reachable (ground ${g})`);
}
// four hostages, at most two in cages, always one in the HQ; seeds differ, same seed same picks
const seen = new Set();
for (let sd = 1; sd <= 40; sd++) { const z = buildJungle(new World({ hf }), sd).def.hostages.map(h => h.zone); assert(z.length === 4 && z.includes('hq') && z.filter(k => k === 'cage').length <= 2, 'hostages ' + z); seen.add(z.join()); }
assert(seen.size >= 3, 'picks vary');
// terrorists stand clear of everything
for (const [i, e] of L.def.enemies.entries()) assert(isFinite(e.pos[1]) && !world.blockedAt(e.pos[0], e.pos[2], e.pos[1], 0.25, 1.7) && world.ground(e.pos[0], e.pos[2], e.pos[1] + 0.3) > e.pos[1] - 0.3, 'enemy ' + i + ' placed ' + e.pos.map(v => v.toFixed(2)));
// spotted: they radio for backup; the squad comes 25 s later unless the radio goes down
{
  const m = new Mission(L.def, world, 2), pl = { id: 'a', head: [0, 1.6, -45], feet: [0, 0, -45], alive: true };
  assert(m.enemies.some(e => e.state === 'off') && m.enemies.filter(e => e.state === 'off').every(e => !e.alive), 'backup waits off the map');
  let said = []; for (let t = 0; t < 30; t += 0.1) for (const ev of m.update(0.1, [pl])) if (ev.t === 'say') said.push(ev.msg);
  assert(said.some(s => /RADIOING/.test(s)) && said.some(s => /BACKUP INBOUND/.test(s)), 'backup called and sent: ' + said.join(' | '));
  assert(m.enemies.every(e => e.state !== 'off'), 'the backup squad is in play');
  const m2 = new Mission(L.def, world, 2); said = [];
  for (let t = 0; t < 2; t += 0.1) for (const ev of m2.update(0.1, [pl])) if (ev.t === 'say') said.push(ev.msg);
  assert(m2.callT > 0, 'radio call under way');
  const radio = m2.charges.find((c, i) => L.def.charges[i].zone === 'radio');
  for (let t = 0; t < 3.2; t += 0.1) { m2.work('disarm', radio.id, 'a', 0.1); m2.update(0.1, []); }
  for (let t = 0; t < 13; t += 0.1) for (const ev of m2.update(0.1, [])) if (ev.t === 'say') said.push(ev.msg);
  assert(m2.radioDown && radio.boomed && said.some(s => /NO BACKUP/.test(s)), 'radio blown in time: ' + said.join(' | '));
  for (let t = 0; t < 30; t += 0.1) m2.update(0.1, []); assert(m2.enemies.some(e => e.state === 'off'), 'no backup comes');
}
// a run: everyone down, both charges planted and gone off, hostages freed and out, extraction
{
  const m = new Mission(L.def, world, 5), pl = { id: 'a', head: [0, 1.6, 200], feet: [0, 0, 200], alive: true };
  for (let i = 0; i < m.enemies.length; i++) m.hitEnemy(i, 'head', 200, 'a');
  for (const c of m.charges) { for (let t = 0; t < 3.2; t += 0.1) { m.work('disarm', c.id, 'a', 0.1); m.update(0.1, [pl]); } assert(!c.armed, 'C4 planted'); }
  let booms = 0; for (let t = 0; t < 13; t += 0.1) for (const ev of m.update(0.1, [pl])) if (ev.t === 'boom') booms++;
  assert.equal(booms, 2, 'both charges go off');
  for (const h of m.hostages) { for (let t = 0; t < 1.6; t += 0.1) { m.work('free', h.id, 'a', 0.1); m.update(0.1, [pl]); } assert(h.freed, 'hostage freed'); }
  assert.equal(m.phase, PHASE.EXTRACT);
  for (let t = 0; t < 200 && !m.hostages.every(h => h.safe); t += 0.1) m.update(0.1, [pl]);
  assert(m.hostages.every(h => h.safe), 'all hostages reach the LZ: ' + m.hostages.map(h => distXZ(h.pos, L.def.lz).toFixed(1)));
  pl.feet = L.def.lz.slice(); pl.head = [L.def.lz[0], 1.6, L.def.lz[2]];
  for (let t = 0; t < 10 && m.phase !== PHASE.WON; t += 0.1) m.update(0.1, [pl]);
  assert.equal(m.phase, PHASE.WON); assert.equal(m.reason, 'HOSTAGES RESCUED');
  const m2 = new Mission(L.def, world, 5); m2.applySnapshot(JSON.parse(JSON.stringify(m.snapshot()))); assert(m2.charges.every(c => c.boomed) && m2.radioDown, 'snapshot carries the blasts');
  const m4 = new Mission({ ...L.def, time: 1 }, world); for (let t = 0; t < 1.5; t += 0.1) m4.update(0.1, []); assert.equal(m4.phase, PHASE.LOST); assert.equal(m4.reason, 'THE HOSTAGES WERE MOVED');
}
console.log('ok');
