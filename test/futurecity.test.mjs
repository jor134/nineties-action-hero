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
console.log('ok');
