// The future battlefield (map: tools/battlefield_make.py): you can walk into every place through its way in, and down into the
// trenches by their ramps
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { World, Heightfield } from '../js/game/world.js';
import { buildBattlefield } from '../js/game/levels/battlefield.js';
import { P } from '../js/game/levels/battlefield_layout.js';
const hf = new Heightfield(new Uint8Array(readFileSync(new URL('../static/assets/battlefield_height.bin', import.meta.url))));
const w = new World({ hf, floorY: null }); buildBattlefield(w, 1);
const walk = (from, to) => { let p = [from[0], w.ground(from[0], from[2], (from[1] || 0) + 1.5), from[2]]; for (let i = 0; i < 4000; i++) { const dx = to[0] - p[0], dz = to[2] - p[2], l = Math.hypot(dx, dz); if (l < 0.1) break; p = w.move(p, dx / l * 0.05, dz / l * 0.05, 0.25, 1.7); } return p; };
const at = (p, q, what) => assert(Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.4, `${what}: stuck at ${p.map(v => v.toFixed(2))} short of ${q.map(v => (+v).toFixed(2))}`);
const B = P.bunker, PL = P.places;
// the bunker: in at the south doorway to the hall, through the corridor's doorways into its rooms; in at the east door
let p = walk([B.doors[0][0], B.y, B.doors[0][2] + 3], B.hall); at(p, B.hall, 'into the bunker');
p = walk([B.doors[1][0] + 2, B.y, B.doors[1][2]], [B.box[2] - 2, B.y, B.doors[1][2]]); at(p, [B.box[2] - 2, B.y, B.doors[1][2]], 'in at the east door');
// the POW camp's gate; the compounds' gates (south for the radio, west for the depot)
p = walk([P.pow.gate[0], 0, P.pow.gate[2] + 4], [P.pow.gate[0], 0, P.pow.gate[2] - 8]); at(p, [P.pow.gate[0], 0, P.pow.gate[2] - 8], 'into the POW camp');
p = walk([PL.radio[0], 0, PL.radio[2] + 20], [PL.radio[0], 0, PL.radio[2] + 8]); at(p, [PL.radio[0], 0, PL.radio[2] + 8], 'into the radio compound');
p = walk([PL.depot[0] - 24, 0, PL.depot[2]], [PL.depot[0] - 12, 0, PL.depot[2]]); at(p, [PL.depot[0] - 12, 0, PL.depot[2]], 'into the ammo depot');
// the trenches: from beside each line, find a way down (a ramp): some point on its floor is reached from outside
let down = 0;
for (const path of P.trenches) {
  const a = path[1], b = path[2], m = [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], floorY = w.ground(m[0], m[2], 5);
  const nx = -(b[1] - a[1]), nz = b[0] - a[0], l = Math.hypot(nx, nz);
  for (const s of [-1, 1]) { const q = walk([m[0] + nx / l * s * 6, 0, m[2] + nz / l * s * 6], m); if (Math.abs(q[1] - floorY) < 0.3 && Math.hypot(q[0] - m[0], q[2] - m[2]) < 0.5) { down++; break; } }
}
assert(down >= 1, 'into a trench by a ramp');
console.log('ok (trenches walked into: ' + down + ' of ' + P.trenches.length + ')');

// ---- the mission (stage 4, 17 Dec) ----
import { Mission } from '../js/game/mission.js';
import { SUN_SPOTS, T800_SUN } from '../js/game/levels/battlefield.js';
const W2 = new World({ hf, floorY: null }), R2 = buildBattlefield(W2, 3), D = R2.def;
// everyone stands on something and clear of anything solid; the targets and four POWs are there
for (const e of D.enemies) { assert(Number.isFinite(e.pos[1]) && !W2.blockedAt(e.pos[0], e.pos[2], e.pos[1], 0.3, 1.7), 'terrorist stuck in a wall at ' + e.pos.map(v => v.toFixed(1))); }
assert(D.charges.length === 2 && D.charges.every(c => c.plant) && D.hostages.length === 4 && D.enemies.filter(e => e.hvt).length === 1, 'two targets, four POWs, GP-T800');
assert(D.enemies.filter(e => e.reserve).length === 6, 'a backup squad');
// the sun: through each roof hole onto his spot; the hall's middle and the rooms' far corners are in the shade
const M0 = new Mission(D, W2, 1), T = M0.enemies.find(e => e.hvt), lit = p => { T.pos = p.slice(); return M0.sunLit(T); };
for (const s of SUN_SPOTS) assert(lit(s.at), 'sun on his spot ' + s.at.map(v => v.toFixed(1)));
for (const p of [[3, 0, -106], [-10.5, 0, -119.5], [10.5, 0, -119.5], [6, 0, -111]]) assert(!lit(p), 'shade at ' + p);
assert(lit([0, 0, -95]), 'outside: sun');
// the POWs: freed, every one walks out of the camp to the gate and waits south of it
{ const M = new Mission(D, W2, 1); for (const h of M.hostages) h.freed = true;
  for (let i = 0; i < 60 * 60; i++) M.step(1 / 60, []); M.hostages.forEach((h, i) => assert(h.safe, `POW ${i} (${D.hostages[i].zone}) stuck at ${h.pos.map(v => v.toFixed(1))}`)); }
// GP-T800: you can't hurt him with a gun; left to recharge in the sun he never runs down; kept out of it he shuts down
const fight = (hitInSun, secs) => {
  const M = new Mission(D, W2, 1), e = M.enemies.find(q => q.hvt), id = M.enemies.indexOf(e); M.enemies.forEach(q => { if (!q.hvt) q.state = 'off'; });
  M.charges.forEach(c => { c.armed = false; c.boomed = true; }); M.hostages.forEach(h => { h.freed = true; h.safe = true; });
  const pl = { id: 'me', feet: [0, 0, -106], head: [0, 1.6, -106], alive: true }; let t = 0, inSun = 0, shotOk = true;
  for (; t < secs && e.state !== 'dead'; t += 1 / 30) {
    const f = [Math.sin(e.yaw), 0, Math.cos(e.yaw)];   // (stand just behind him: he's always within reach)
    pl.feet = [e.pos[0] + f[0] * 0.9, e.pos[1], e.pos[2] + f[2] * 0.9]; pl.head = [pl.feet[0], pl.feet[1] + 1.6, pl.feet[2]];
    M.update(1 / 30, [pl]); if (e.sunlit) inSun += 1 / 30;
    if (Math.round(t * 30) % 45 === 0 && e.pow !== undefined) { const h0 = e.pow; M.hitEnemy(id, 'body', 40, 'me'); if (e.pow !== h0) shotOk = false; }
    if (hitInSun && e.sunlit && e.seek && Math.round(t * 30) % 20 === 0) M.hitEnemy(id, 'body', 30, 'me', 0, null, null, true);
  }
  return { dead: e.state === 'dead', t, inSun, shotOk, pow: e.pow };
};
const idle = fight(false, 240); assert(idle.shotOk, 'bullets do nothing to him'); assert(!idle.dead && idle.inSun > 20, `left alone he keeps recharging (power ${idle.pow && idle.pow.toFixed(2)}, ${idle.inSun.toFixed(0)} s in the sun)`);
const won = fight(true, 400); assert(won.dead, `kept out of the sun he shuts down (power ${won.pow && won.pow.toFixed(2)} after ${won.t.toFixed(0)} s)`);
console.log(`ok (GP-T800: shut down after ${won.t.toFixed(0)} s, ${won.inSun.toFixed(1)} s of it in the sun)`);
// low on power in the east room, he finds his way out of it and into the middle room's shaft of sun (the nearer one)
{ const M = new Mission(D, W2, 1), e = M.enemies.find(q => q.hvt); M.enemies.forEach(q => { if (!q.hvt) q.state = 'off'; });
  const pl = { id: 'me', feet: [10, 0, -106], head: [10, 1.6, -106], alive: true }; e.pos = [9.5, 0, -118.5];
  M.update(1 / 30, [pl]); e.pow = 0.3; e.seek = true; let t = 0; for (; t < 30 && !e.sunlit; t += 1 / 30) M.update(1 / 30, [pl]);
  assert(e.sunlit, `from the east room to the sun: stuck at ${e.pos.map(v => v.toFixed(2))}`); console.log(`ok (east room to the middle room's sun in ${t.toFixed(1)} s)`); }
// the targets: a table with the bomb on it, which you can walk up to (a spot within arm's reach of the bomb, clear, on the ground)
for (const c of D.charges) {
  assert(c.table && Math.abs(c.pos[1] - (c.table.y + c.table.top + 0.16)) < 1e-6, 'a table with the bomb on top');
  const ok = [[0, 0.75], [0, -0.75], [0.95, 0], [-0.95, 0]].some(([dx, dz]) => !W2.blockedAt(c.pos[0] + dx, c.pos[2] + dz, c.table.y, 0.25, 1.7) && Math.abs(W2.ground(c.pos[0] + dx, c.pos[2] + dz, c.table.y + 0.5) - c.table.y) < 0.3);
  assert(ok, `you can stand by the ${c.zone} table`);
}
console.log('ok (the bombs on their tables)');
// a straight fist-fight (17 Dec, Jordan died trying): punching him every 0.8 s from in front, he shuts down before his own punches
// (none blocked) could take a 100-health hero down
{ const M = new Mission(D, W2, 1), e = M.enemies.find(q => q.hvt), id = M.enemies.indexOf(e); M.enemies.forEach(q => { if (!q.hvt) q.state = 'off'; });
  M.charges.forEach(c => { c.armed = false; c.boomed = true; }); M.hostages.forEach(h => { h.freed = true; h.safe = true; });
  const pl = { id: 'me', feet: [0, 0, -106], head: [0, 1.6, -106], alive: true }; let t = 0, dmg = 0, sw = 0;
  for (; t < 300 && e.state !== 'dead'; t += 1 / 30) {
    const f = [-Math.sin(e.yaw), 0, -Math.cos(e.yaw)]; pl.feet = [e.pos[0] + f[0] * 0.9, e.pos[1], e.pos[2] + f[2] * 0.9]; pl.head = [pl.feet[0], 1.6 + pl.feet[1], pl.feet[2]];
    for (const x of M.update(1 / 30, [pl])) if (x.t === 'epunch') dmg += x.dmg;
    if ((sw += 1 / 30) > 0.8) { sw = 0; M.hitEnemy(id, 'body', 30, 'me', 0, null, null, true); }
  }
  assert(e.state === 'dead' && dmg < 100, `fist-fight: he shuts down (${e.state}) after ${t.toFixed(0)} s, his punches ${dmg}`);
  console.log(`ok (a straight fist-fight: GP-T800 down in ${t.toFixed(0)} s, his punches ${dmg} damage unblocked)`); }
