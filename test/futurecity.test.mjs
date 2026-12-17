// Future City: the glass pavilions' stairs can be walked from the ground floor to the top (17 Dec: a gap at each slab's edge
// stopped everyone at the first floor)
import assert from 'node:assert';
import { World } from '../js/game/world.js';
import { buildFuturecity } from '../js/game/levels/futurecity.js';
import { P } from '../js/game/levels/futurecity_layout.js';
const w = new World({ floorY: 0 }); buildFuturecity(w, 1);
for (const [k, O] of Object.entries(P.ours)) {
  if (!O.floors) continue;
  const [x0, z0] = O.box, sa = x0 + 0.9, sb = x0 + 2.1, S0 = z0 + 1.4; let p = [sa, 0, S0 - 1.0];
  const go = (tx, tz) => { for (let i = 0; i < 300; i++) { const dx = tx - p[0], dz = tz - p[2], l = Math.hypot(dx, dz); if (l < 0.05) break; const s = Math.min(0.05, l); p = w.move(p, dx / l * s, dz / l * s, 0.25, 1.7); } };
  for (let f = 1; f < O.floors.length; f++) { go(sa, S0 + 3.4); go(sb, S0 + 3.4); go(sb, S0 - 0.8); go(sa, S0 - 0.8); }
  assert(Math.abs(p[1] - O.floors[O.floors.length - 1]) < 0.05, `pavilion ${k}: up the stairs to the top floor (got to ${p[1].toFixed(2)} m)`);
}
// a freed hostage's way out from every upper floor: walked point to point, he reaches the door outside
for (const [k, O] of Object.entries(P.ours)) {
  if (!O.floors) continue;
  O.down.forEach((path, i) => {
    let p = O.hostage[i].slice(); p[1] = O.floors[i + 1];
    for (const q of path) { for (let n = 0; n < 600; n++) { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz); if (l < 0.08) break; const s = Math.min(0.05, l); p = w.move(p, dx / l * s, dz / l * s, 0.25, 1.7); }
      assert(Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.3 && Math.abs(q[1] - p[1]) < 0.3, `pavilion ${k}, floor ${i + 1}: stuck on the way out at ${p.map(v => v.toFixed(2))} going to ${q}`); }
  });
}
// the glass lift's top (17 Dec: no floor where the car arrives - you dropped back to the street): you stand there and walk to the deck
{
  const U = P.ours.lift.up, D = P.ours.deck; assert(Math.abs(w.ground(U[0], U[2], U[1] + 0.5) - U[1]) < 0.05, 'a floor where the lift arrives');
  let p = [U[0], U[1], U[2]]; for (let i = 0; i < 400; i++) { const dx = D.pad[0] - p[0], dz = D.pad[2] - p[2], l = Math.hypot(dx, dz); if (l < 0.1) break; p = w.move(p, dx / l * 0.05, dz / l * 0.05, 0.25, 1.7); }
  assert(Math.hypot(p[0] - D.pad[0], p[2] - D.pad[2]) < 0.3 && Math.abs(p[1] - D.y) < 0.1, 'and walk from it onto the sky deck: ' + p.map(v => v.toFixed(2)));
  // the landmark tower (ours, 17 Dec) is solid: you can't walk into it from the street
  const T = P.ours.tower.box, c = [(T[0] + T[2]) / 2, 0, (T[1] + T[3]) / 2]; let q = [c[0], 0, T[3] + 4];
  for (let i = 0; i < 300; i++) q = w.move(q, 0, -0.05, 0.25, 1.7); assert(q[2] > c[2] + 8, 'the tower stops you at its glass: ' + q[2].toFixed(2));
}
// cover: every piece stands clear of the others' colliders it shouldn't touch (just: some exist, in the open)
assert(P.cover.length >= 30, 'cover in the plazas: ' + P.cover.length);
// Key Neo (mission.js flyTick): opens in the air, swoops at you, lands; only hurt on the deck; 3 clean hits a round, 3 rounds
{
  const { Mission } = await import('../js/game/mission.js');
  const w2 = new World({ floorY: 0 }); const L = buildFuturecity(w2, 3), m = new Mission(L.def, w2, 3);
  const N = m.enemies.find(e => e.boss), A = N.boss.arena, D = P.ours.deck;
  const pl = { id: 'a', feet: [D.pad[0] + 3, D.y, D.pad[2]], head: [D.pad[0] + 3, D.y + 1.6, D.pad[2]], alive: true };
  let evs = [], top = 0; for (let t = 0; t < 3; t += 0.05) { evs = evs.concat(m.update(0.05, [pl])); top = Math.max(top, N.pos[1]); }
  assert(top > A.floor + 3 && N.air, 'the fight starts: he takes off (' + top.toFixed(1) + ')');
  assert(!m.hitEnemy(N.id, 'body', 30, 'a', 0, null, null, true), 'in the air he can\'t be hurt');
  let swoops = 0; for (let t = 0; t < 12 && N.air; t += 0.05) { const e = m.update(0.05, [pl]); swoops += e.filter(x => x.t === 'epunch').length; }
  assert(!N.air && Math.abs(N.pos[1] - A.floor) < 0.3, 'he lands on the deck'); assert(swoops >= 1, 'he swooped at you (' + swoops + ')');
  const hit = () => { N.punchT = 0.3; return m.hitEnemy(N.id, 'body', 30, 'a', 0, null, null, true); };   // in his wind-up: his guard is down
  for (let round = 0; round < 3; round++) {
    if (N.air) { for (let t = 0; t < 20 && N.air; t += 0.05) m.update(0.05, [pl]); }
    assert(!N.air, 'round ' + (round + 1) + ': down on the deck');
    for (let k = 0; k < 3; k++) assert(hit(), 'a clean hit counts');
    if (round < 2) assert(N.air && N.alive, 'three hits: up he goes again'); else assert(!N.alive, 'the third round\'s third hit: he\'s down');
  }
}
console.log('ok');
