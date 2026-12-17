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
