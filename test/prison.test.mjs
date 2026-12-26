// Headless checks of the prison (Mission 04): the whole way on foot from the entrance up every floor's stairs, the ladder onto the
// roof, every bomb and guard slot within reach, the guards' ways out walkable, the terrorists clear of the walls, the round walls
// and railings holding, sight across the well, and Castor Trays on the roof: knocked against the parapet he goes over.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { buildPrison, PRISON, wayDown } from '../js/game/levels/prison.js';
import { P } from '../js/game/levels/prison_layout.js';
import { Mission, LEDGE } from '../js/game/mission.js';
import { distXZ } from '../js/game/math.js';

const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/prison_height.bin', import.meta.url))));
const world = new World({ hf });
const L = buildPrison(world, 5);
console.log('prison: colliders', world.boxes.length, 'enemies', L.def.enemies.length, 'bombs', L.def.charges.map(c => c.zone).join(' '), 'guards', L.def.hostages.map(h => h.zone).join(', '));
const D2R = Math.PI / 180, LV = P.levels, pol3 = (a, r, y = 0) => [r * Math.cos(a * D2R), y, r * Math.sin(a * D2R)];
const walk = (p, pts, label, w = world) => {
  for (const q of pts) {
    for (let i = 0; i < 9000 && distXZ(p, q) > 0.3; i++) {
      const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), st = Math.min(l, 0.05);
      let np = w.move(p, dx / l * st, dz / l * st);
      if (distXZ(np, p) < 1e-4) np = w.move(p, -dz / l * 0.05 * (i % 60 < 30 ? 1 : -1), dx / l * 0.05 * (i % 60 < 30 ? 1 : -1));
      p = np;
    }
    assert(distXZ(p, q) <= 0.35, `${label}: reached ${q.map(v => v.toFixed(1))} (stuck at ${p.map(v => v.toFixed(2))})`);
    if (q.length === 3 && q[1] !== undefined && Math.abs(q[1] - p[1]) > 0.4) assert.fail(`${label}: at ${q.map(v => v.toFixed(1))} on the wrong floor (y ${p[1].toFixed(2)})`);
  }
  return p;
};
const arc = (a0, a1, r, y) => { const d = ((a1 - a0 + 540) % 360) - 180, n = Math.max(1, Math.ceil(Math.abs(d) / 10)); return Array.from({ length: n }, (_, i) => pol3(a0 + d * (i + 1) / n, r, y)); };

// ---- the way up: in at the door, round the hall to the north stair, up; each floor round the gallery to the next stair; the ladder
let p = walk(L.start[1].slice(), [pol3(90, 18, 0), pol3(90, 13, 0), pol3(90, 10.4, 0), ...arc(90, 270, 10.4, 0)], 'the hall');
let a = 270;
for (let i = 0; i < 5; i++) {
  const S = P.stairs[i], b = i % 2 === 0 ? 270 : 90;
  p = walk(p, [...arc(a, b, i ? 10.9 : 10.4, LV[i]), S[0], S[1], S[2], S[3]], `stairs ${i} -> ${i + 1}`);
  assert(Math.abs(p[1] - LV[i + 1]) < 0.05, `up the stairs onto floor ${i + 1}: y ${p[1]}`);
  p = walk(p, [pol3(b, 10.9, LV[i + 1])], `onto gallery ${i + 1}`); a = b;
}
p = walk(p, [...arc(a, 90, 10.9, LV[5]), pol3(90, 12.6, LV[5]), P.hatch.down], 'to the ladder');
const link = PRISON.links[0]; assert(Math.abs(p[0] - link.a[0]) < link.half[0] && Math.abs(p[2] - link.a[2]) < link.half[1] && Math.abs(p[1] - link.a[1]) < link.h, 'at the ladder\'s foot');
p = link.b.slice(); assert(Math.abs(world.ground(p[0], p[2], p[1] + 0.5) - P.deck) < 0.05, 'the ladder comes out on the roof walkway');
p = walk(p, [...arc(84, 270, 15.2, P.deck)], 'round the roof walkway');
console.log('walked the entrance -> 5 floors of stairs -> the ladder -> round the roof to Castor, feet', p.map(v => v.toFixed(2)));
p = walk(P.hatch.up.slice(), [P.lz], 'roof to the LZ');

// ---- the bridges: from a gallery across the well, through the tower's room, out the far side; the control room's panel in reach
for (const lv of [1, 2, 3, 4, 5]) { const q = walk(pol3(0, 10.9, LV[lv]), [pol3(0, 9.0, LV[lv]), pol3(0, 4.0, LV[lv]), [0, LV[lv], 0], pol3(180, 4.0, LV[lv]), pol3(180, 9.0, LV[lv]), pol3(180, 10.9, LV[lv])], 'across the bridges, floor ' + lv); assert(Math.abs(q[1] - LV[lv]) < 0.05, 'same floor across'); }
assert(world.move(pol3(0, 6, LV[2]), 0, 3)[2] < 0.9, 'the bridge\'s railing holds');
{ const C = L.def.charges.find(c => c.lock), st = P.control.stand, g = world.ground(st[0], st[2], st[1] + 0.3); walk(pol3(0, 10.9, LV[3]), [pol3(0, 4, LV[3]), st], 'into the control room');
  assert(Math.abs(g - LV[3]) < 0.05 && distXZ(C.pos, st) < 1.3 && C.pos[1] - g > 0.6 && C.pos[1] - g < 1.4, 'the master panel within reach, at waist height'); }
// ---- spotted while he holds the control room: the lower block opens, its prisoners come up the stairs; taking the room stops it
{
  const m = new Mission(L.def, world, 5), pl = { id: 'a', feet: pol3(90, 10.9, LV[3]), head: pol3(90, 10.9, LV[3] + 1.6), alive: true }, said = [];
  assert(m.enemies.filter(e => e.state === 'off').length === 6, 'six held back');
  m.update(0.1, [pl]); m.enemies.find(e => e.alive && !e.boss).state = 'alert'; m.callT = 1;   // spotted: the call goes out
  for (let t = 0; t < 120; t += 0.1) for (const ev of m.update(0.1, [pl])) if (ev.t === 'say') said.push(ev.msg);
  const up = m.enemies.filter(e => e.hunt && e.alive);
  assert(said.some(x => /COMING UP THE STAIRS/.test(x)) && up.length === 6 && up.some(e => e.pos[1] >= LV[1] - 0.05), 'they came up the stairs: ' + up.map(e => e.pos[1].toFixed(1)).join(' ') + ' | ' + said.join(' | '));
  const m2 = new Mission(L.def, world, 5), ci = L.def.charges.findIndex(c => c.lock); for (let t = 0; t < 3.2; t += 0.1) m2.work('disarm', ci, 'a', 0.1);
  m2.update(0.1, [pl]); m2.enemies.find(e => e.alive && !e.boss).state = 'alert'; for (let t = 0; t < 80; t += 0.1) m2.update(0.1, [pl]);
  assert(!m2.charges[ci].armed && m2.enemies.filter(e => e.state === 'off').length === 6, 'control taken: no wave');
}
// ---- walls and drops hold
assert(world.move([0, LV[2], 10.9], 0, -3)[2] > 9.8, 'the gallery\'s wall stops you falling into the well');
assert(Math.hypot(...[0, 2].map(k => world.move(pol3(45, 15.5, 0), 4 * Math.cos(45 * D2R), 4 * Math.sin(45 * D2R))[k])) < 16.4, 'the outer wall holds');
{ const q = world.move(pol3(80, 10.6, LV[3]), 0.6 * Math.cos(80 * D2R) * 4, 0.6 * Math.sin(80 * D2R) * 4); assert(Math.hypot(q[0], q[2]) < 12 || Math.abs(q[1] - LV[3]) < 0.05, 'cells off the gallery: same floor'); }
{ const q = walk(pol3(15, 10.9, LV[3]), [pol3(15, 14.5, LV[3])], 'into a cell'); assert(Math.abs(q[1] - LV[3]) < 0.05, 'a cell\'s floor'); }
assert(world.move(pol3(7.5, 14, LV[1]), -0.5 * Math.sin(7.5 * D2R) * 6, 0.5 * Math.cos(7.5 * D2R) * 6) && !world.blockedAt(...[pol3(14.9, 14, 0)].map(v => [v[0], v[2]])[0], LV[1], 0.25, 1.7), 'cells open');
{ const s = pol3(0, 14, LV[1]), q = world.move(s, -Math.sin(0) * 4 + 0, 4); assert(Math.atan2(q[2], q[0]) / D2R < 8, 'the party wall between cells holds: ' + q.map(v => v.toFixed(2))); }
assert(world.move([0, 0, 21.5], 0, -12)[2] < 12, 'in through the front door'); assert(world.move(pol3(60, 20, 0), -2, -2), 'the yard');
// sight: across the well from gallery to gallery (over the railings), but not through the outer wall or the tower
assert(!world.los(pol3(0, 10.9, LV[2] + 1.6), pol3(110, 10.9, LV[2] + 1.6)), 'the gallery\'s wall: no shots across the well (16 Dec)');
assert(!world.los(pol3(90, 10.4, 1.6), pol3(200, 10.9, LV[3] + 1.6)), 'nor from the galleries down into the hall');
assert(world.los(pol3(20, 10.9, LV[2] + 1.6), pol3(60, 10.9, LV[2] + 1.6)), 'along your own gallery you see them');
assert(!world.los(pol3(30, 10.9, LV[2] + 1.6), pol3(210, 10.9, LV[2] + 1.6)), 'not through the tower\'s wall');
assert(world.los(pol3(0, 10.9, LV[2] + 1.6), pol3(180, 10.9, LV[2] + 1.6)), 'but straight through its two doors, along the bridges');
assert(!world.los(pol3(0, 14, LV[1] + 1.6), pol3(0, 22, LV[1] + 1.6)), 'not out through the wall');
assert(!world.los(pol3(0, 10.9, LV[2] + 1.6), pol3(0, 10.9, LV[1] + 1.6)), 'not through a floor');

// ---- everyone placed clear; bombs and guards in reach; every guard's way out walkable on every slot
for (const [i, e] of L.def.enemies.entries()) {
  if (e.boss) { assert(Math.abs(e.pos[1] - P.deck) < 0.01, 'Castor Trays on the roof'); continue; }
  const g = world.ground(e.pos[0], e.pos[2], e.pos[1] + 0.3);
  assert(Math.abs(g - e.pos[1]) < 0.3 && !world.blockedAt(e.pos[0], e.pos[2], g, 0.25, 1.7), `enemy ${i} (${e.model}) placed ${e.pos.map(v => v.toFixed(2))} (ground ${g})`);
}
for (let sd = 1; sd <= 30; sd++) { const b = buildPrison(new World({ hf }), sd).def; assert(b.charges.length === 4 && b.charges.filter(c => c.lock).length === 1 && b.hostages.length === 2 && b.hostages[0].zone !== b.hostages[1].zone, 'seed ' + sd); }
for (const s of PRISON.bombSlots) {
  const c = pol3(s.a, 12.55, LV[s.lv]), st = pol3(s.a, 11.3, LV[s.lv]), g = world.ground(st[0], st[2], LV[s.lv] + 0.3);
  assert(Math.abs(g - LV[s.lv]) < 0.05 && !world.blockedAt(st[0], st[2], g, 0.25, 1.7) && distXZ(c, st) < 1.4 && world.los([st[0], g + 1.4, st[2]], [c[0], c[1] + 0.3, c[2]]), `bomb slot ${s.zone} floor ${s.lv} at ${s.a}: you can kneel at it`);
}
for (const s of PRISON.hostageSlots) { const path = wayDown(s.lv, s.a + 2); const q = walk(pol3(s.a + 2, 14.6, LV[s.lv]), path, `guard from floor ${s.lv} at ${s.a}`); assert(distXZ(q, [0, 0, 24]) < 0.4 && q[1] === 0, 'out in the yard'); }
console.log('every guard slot walks out; every bomb slot in reach');

// ---- Castor Trays (the boss): on the roof walkway, hand to hand; pushed into the parapet he goes over the edge and hangs
{
  const m = new Mission(L.def, world, 5), g = m.enemies.find(e => e.boss); assert(g && g.boss.arena.ring, 'a round arena');
  const near = (aD, r) => ({ id: 'a', feet: pol3(aD, r, P.deck), head: pol3(aD, r, P.deck + 1.6), alive: true });
  let ev = []; for (let t = 0; t < 2; t += 0.1) ev.push(...m.update(0.1, [near(275, 15.0)]));
  assert(ev.some(e => e.t === 'boss'), 'he squares up when you step onto the walkway');
  for (let t = 0; t < 6 && !m.enemies[g.id].ledge; t += 0.1) m.update(0.1, [near(275, 15.0)]);
  g.pos = pol3(268, P.r.outer - 0.42 - 0.4, P.deck);
  const n = [Math.cos(268 * D2R), 0, Math.sin(268 * D2R)];
  assert(m.overEdge(g, n), 'knocked against the parapet he goes over');
  const S = m.ledgeSpot(g, g.ledge.side); assert(Math.abs(Math.hypot(S.top[0], S.top[2]) - (P.r.outer - 0.42 + 0.15)) < 0.05 && S.body[1] < P.deck, 'hanging off the outside of the parapet');
  { const m2 = new Mission(L.def, world, 5); m2.applySnapshot(JSON.parse(JSON.stringify(m.snapshot()))); const g2 = m2.enemies[g.id];   // a friend's headset sees him on the same spot of the edge
    assert(g2.ledge && g2.ledge.side === g.ledge.side && g.ledge.side >= 4 && !g2.captured, 'the ledge side reaches the other players: ' + (g2.ledge && g2.ledge.side)); }
  m.update(LEDGE.catch + 0.5, [near(90, 15)]); assert(m.enemies[g.id].state === 'dead' && m.enemies[g.id].fell, 'nobody caught him: he fell');
}
// every stair, in the middle and close to either wall, up and down again; nowhere on a landing drops you (26 Dec: the steps and
// landings run out to the bays' walls, no slot left beside them)
{
  const { World: W_ } = await import('../js/game/world.js'), { buildPrison: B_ } = await import('../js/game/levels/prison.js'), LV_ = [0, 3, 6, 9.2, 12.2, 15.4], w_ = new W_({ floorY: 0 }); B_(w_, 1);
  for (let i = 0; i < 5; i++) for (const t of [0.4, 0.7, 1.0]) {
    const s = i % 2 ? 1 : -1, at = (r, k) => [-s * k, s * r], go = (p, r, k) => { const [x, z] = at(r, k); for (let n = 0; n < 500; n++) { const dx = x - p[0], dz = z - p[2], l = Math.hypot(dx, dz); if (l < 0.05) break; const q = Math.min(0.05, l); p = w_.move(p, dx / l * q, dz / l * q, 0.25, 1.7); } return p; };
    const [x0, z0] = at(11.2, -t); let p = [x0, LV_[i], z0]; for (const [r, k] of [[15, -t], [15, t], [11.2, t]]) p = go(p, r, k);
    assert.ok(Math.abs(p[1] - LV_[i + 1]) < 0.06, `stair ${i}, ${t} m out: up to the next floor (got to ${p.map(v => v.toFixed(2))})`);
    for (const [r, k] of [[15, t], [15, -t], [11.2, -t]]) p = go(p, r, k); assert.ok(Math.abs(p[1] - LV_[i]) < 0.06, `stair ${i}: and down again (${p.map(v => v.toFixed(2))})`);
    const y = (LV_[i] + LV_[i + 1]) / 2; for (const k of [-1.6, -0.8, 0, 0.8, 1.6]) for (const r of [14.4, 15.2, 16]) { const [x, z] = at(r, k); assert.ok(Math.abs(w_.ground(x, z, y + 0.4) - y) < 0.05, `stair ${i}: a floor all over the landing`); }
  }
}
console.log('ok');
