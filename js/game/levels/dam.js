// Mission 01: THE DAM. Terrorists have rigged the spillway dam with three charges and hold the dam engineers
// in the control house on the east bank. Disarm the charges, free the hostages, get to the chopper.
// Coordinates are in the re-oriented scan (tools/dam_build.py): the walkway runs along +X at z ~ 0, deck ~10 m up.
import { Geo } from '../geo.js';

export const DAM = {
  id: 'dam', title: 'MISSION 01: THE DAM', time: 600,
  terrain: 'assets/dam.glb', parts: 'assets/dam_parts.json', height: 'assets/dam_height.bin', rails: 'assets/dam_rails.json',
  sky: [0.55, 0.68, 0.82, 1], sun: { dir: [0.5, -0.75, 0.35], color: [1, 0.95, 0.85], intensity: 2.2 },   // from behind the start, shining east along the walkway
  start: [[-79.5, 0, 0.0], [-79.5, 0, 1.0], [-79.5, 0, -0.9]], startYaw: -Math.PI / 2,   // facing east along the walkway
  lz: [43, 0, 3],
  exitPath: [[58.5, 0, 3.6], [56.6, 0, 4.6], [56.6, 0, 6.4], [53, 0, 6.4], [48, 0, 6.3], [46, 0, 4.4]],   // how freed hostages leave the house
  house: { x0: 54.6, x1: 63.5, z0: -0.5, z1: 5.4, door: [56.0, 57.2] },  // control house behind the bank wall; door in its +Z wall (x range), reached round the wall's end at z ~ 6
  charges: [
    { pos: [-52, 0, -1.3], yaw: 0, up: 0.95 },             // on the inside of the north parapet (heights from the walkway centre)
    { pos: [-8, 0, 1.6], yaw: Math.PI, up: 0.95 },         // south parapet
    { pos: [24.5, 0, -1.45], yaw: 0, up: 1.25 },           // gatehouse wall
  ],
  hostages: [{ pos: [61.2, 0, 1.0], yaw: Math.PI / 2 }, { pos: [61.2, 0, 3.4], yaw: Math.PI / 2 }],
  // walkway guards mostly look out along the walkway or over the water; yaw -PI/2 faces east (away from the start)
  enemies: [
    { pos: [-66, 0, 1.1], yaw: -Math.PI / 2, model: 'thug' },
    { pos: [-56, 0, -0.8], yaw: 0.2, model: 'gunman' },
    { pos: [-44, 0, 0.3], yaw: Math.PI / 2, model: 'thug', patrol: [[-44, 0, 0.3], [-31, 0, 0.3]] },
    { pos: [-24, 0, 1.0], yaw: Math.PI, model: 'gunman' },
    { pos: [-14, 0, -0.9], yaw: Math.PI / 2, model: 'thug' },
    { pos: [0, 0, 0.3], yaw: Math.PI / 2, model: 'gunman', patrol: [[0, 0, 0.3], [13, 0, 0.3]] },
    { pos: [19, 0, 1.0], yaw: Math.PI / 2, model: 'thug', accuracy: 0.5 },
    { pos: [33, 0, 0.9], yaw: Math.PI / 2, model: 'gunman' },
    { pos: [46, 0, -2.5], yaw: Math.PI / 2, model: 'thug' },
    { pos: [49, 0, 5.0], yaw: Math.PI / 2, model: 'gunman', patrol: [[49, 0, 5.0], [49, 0, -0.5], [44, 0, 2]] },
    { pos: [58.4, 0, 2.2], yaw: 0, model: 'thug', accuracy: 0.5 },
    { pos: [58, 0, 8.6], yaw: Math.PI / 2, model: 'gunman', patrol: [[64, 0, 7.6], [50, 0, 7.6]] },
  ],
  // cover on the walkway: [x, z, kind]
  cover: [[-64, 1.1, 'crate'], [-58.5, -0.95, 'barrier'], [-50, 1.15, 'barrier'], [-38, -0.9, 'crate'], [-26, 1.1, 'barrier'], [-16.5, -0.95, 'crate'],
    [-5, 1.15, 'crate'], [6, -0.95, 'barrier'], [17, 1.1, 'crate'], [31, -0.9, 'barrier'], [40, 2.5, 'crate'], [44, -2.8, 'barrier'], [47, 4.2, 'crate']],
};

// Ground height a little above the scan at (x, z), searching nearby cells so a pin-hole does not drop things through.
function groundNear(world, x, z) { let g = world.baseGround(x, z); for (const [a, b] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (g === -Infinity) g = world.baseGround(x + a, z + b); return g === -Infinity ? 9 : g; }

// Builds the props and the control house into world (colliders) and returns geometry per material, plus the resolved mission def.
export function buildDam(world, rails = null) {
  const L = DAM, G = { rail: new Geo(), crate: new Geo(), concrete: new Geo(), house: new Geo(), floor: new Geo(), roof: new Geo(), metal: new Geo(), screen: new Geo(), lz: new Geo(), trim: new Geo() };
  const at = (p, up = 0) => [p[0], groundNear(world, p[0], p[2]) + up, p[2]];
  // railings along both walkway edges (the scan's own rails were cut away by tools/dam_build.py: too torn to keep)
  if (rails) {
    const rows = rails.rows, ok = (a, b, c) => Math.abs(a[c]) < 3 && Math.abs(b[c]) < 3 && Math.abs(a[c] - b[c]) < 0.3;
    for (const [c, off] of [[2, -0.04], [3, 0.04]]) {
      for (let k = 0; k + 1 < rows.length; k++) {
        const a = rows[k], b = rows[k + 1]; if (!ok(a, b, c)) continue;
        if (world.baseGround(a[0], a[c] + off * 10) - a[1] > 2) continue;           // against the gatehouse wall: no rail needed
        const za = a[c] + off, zb = b[c] + off;
        for (const h of [0.55, 1.05]) G.rail.quad([a[0], a[1] + h - 0.03, za], [b[0], b[1] + h - 0.03, zb], [b[0], b[1] + h + 0.03, zb], [a[0], a[1] + h + 0.03, za], 1)
          .quad([b[0], b[1] + h - 0.03, zb], [a[0], a[1] + h - 0.03, za], [a[0], a[1] + h + 0.03, za], [b[0], b[1] + h + 0.03, zb], 1)
          .quad([a[0], a[1] + h + 0.03, za - 0.03], [a[0], a[1] + h + 0.03, za + 0.03], [b[0], b[1] + h + 0.03, zb + 0.03], [b[0], b[1] + h + 0.03, zb - 0.03], 1);
        if (k % 3 === 0) G.rail.box([a[0] - 0.035, a[1] - 0.05, za - 0.035], [a[0] + 0.035, a[1] + 1.08, za + 0.035], 1);
      }
    }
  }
  // cover
  for (const [x, z, kind] of L.cover) {
    const g = groundNear(world, x, z);
    if (kind === 'crate') { G.crate.box([x - 0.55, g, z - 0.45], [x + 0.55, g + 1.05, z + 0.45], 1.1); world.addBox([x - 0.55, g - 0.5, z - 0.45], [x + 0.55, g + 1.05, z + 0.45], 'crate'); }
    else {   // jersey barrier: wide base, narrow top
      G.concrete.box([x - 1.0, g, z - 0.3], [x + 1.0, g + 0.3, z + 0.3], 1.5).box([x - 1.0, g + 0.3, z - 0.12], [x + 1.0, g + 0.85, z + 0.12], 1.5);
      world.addBox([x - 1.0, g - 0.5, z - 0.3], [x + 1.0, g + 0.85, z + 0.3], 'concrete');
    }
  }
  // control house
  const H = L.house, T = 0.2, wallH = 3.0, samples = [];
  for (let x = H.x0; x <= H.x1; x += 0.5) for (let z = H.z0; z <= H.z1; z += 0.5) samples.push(groundNear(world, x, z));
  samples.sort((a, b) => a - b); const low = samples[0], fy = samples[Math.floor(samples.length * 0.9)] + 0.05, top = fy + wallH;   // 90th percentile: ignore scan spikes
  G.floor.box([H.x0, low - 0.6, H.z0], [H.x1, fy, H.z1], 2);                                     // slab / plinth
  world.addBox([H.x0, low - 0.6, H.z0], [H.x1, fy, H.z1], 'floor', { solid: false });
  const wall = (x0, z0, x1, z1, y0 = fy, y1 = top) => { G.house.box([x0, y0, z0], [x1, y1, z1], 2); world.addBox([x0, y0, z0], [x1, y1, z1], 'wall'); };
  const [dx0, dx1] = H.door;
  wall(H.x0, H.z0, H.x0 + T, H.z1); wall(H.x1 - T, H.z0, H.x1, H.z1);                     // west and east walls
  // the long walls have a window band (1.1 m to 2.0 m) you can shoot through; the +Z one also has the door
  for (const [za, zb, door] of [[H.z0, H.z0 + T, false], [H.z1 - T, H.z1, true]]) {
    const runs = door ? [[H.x0, dx0], [dx1, H.x1]] : [[H.x0, H.x1]];
    for (const [xa, xb] of runs) {
      wall(xa, za, xb, zb, fy, fy + 1.1); wall(xa, za, xb, zb, fy + 2.0, top);
      for (let x = xa; x <= xb - 0.2; x += 2.2) wall(x, za, x + 0.2, zb, fy + 1.1, fy + 2.0);
      wall(xb - 0.2, za, xb, zb, fy + 1.1, fy + 2.0);
      G.metal.box([xa, fy + 1.08, za - 0.02], [xb, fy + 1.12, zb + 0.02], 1);
    }
    if (door) wall(dx0, za, dx1, zb, fy + 2.15, top);   // lintel
  }
  G.roof.box([H.x0 - 0.3, top, H.z0 - 0.3], [H.x1 + 0.3, top + 0.25, H.z1 + 0.3], 3);
  world.addBox([H.x0 - 0.3, top, H.z0 - 0.3], [H.x1 + 0.3, top + 0.25, H.z1 + 0.3], 'roof', { walk: false });
  G.trim.box([H.x0 - 0.05, top - 0.25, H.z0 - 0.05], [H.x1 + 0.05, top, H.z1 + 0.05], 1, ['top', 'bottom']);
  // consoles along the east wall
  for (let z = H.z0 + 0.6; z < H.z1 - 1; z += 1.6) {
    G.metal.box([H.x1 - 0.9, fy, z], [H.x1 - T, fy + 0.95, z + 1.4], 1);
    G.screen.box([H.x1 - 0.45, fy + 0.95, z + 0.15], [H.x1 - 0.3, fy + 1.45, z + 1.25], 1);
    world.addBox([H.x1 - 0.9, fy, z], [H.x1 - T, fy + 0.95, z + 1.4], 'metal');
  }
  // door step so you can walk in from the bank
  G.floor.box([dx0, low - 0.4, H.z1], [dx1, fy - 0.18, H.z1 + 1.0], 1);
  world.addBox([dx0, low - 0.4, H.z1], [dx1, fy - 0.18, H.z1 + 1.0], 'floor', { solid: false });
  // landing zone ring
  const lz = at(L.lz, 0.03); G.lz.ring(lz, 3.6, 4.0, 40).box([lz[0] - 0.2, lz[1], lz[2] - 1.4], [lz[0] + 0.2, lz[1] + 0.01, lz[2] + 1.4], 1).box([lz[0] - 1.0, lz[1], lz[2] - 0.15], [lz[0] + 1.0, lz[1] + 0.01, lz[2] + 0.15], 1);

  const def = {
    time: L.time, lz, exitPath: L.exitPath.map(p => inHouse(L.house, p) ? [p[0], fy, p[2]] : at(p)),
    enemies: L.enemies.map(e => ({ ...e, pos: inHouse(L.house, e.pos) ? [e.pos[0], fy, e.pos[2]] : at(e.pos), patrol: e.patrol && e.patrol.map(p => at(p)) })),
    charges: L.charges.map(c => ({ ...c, pos: [c.pos[0], groundNear(world, c.pos[0], 0.2) + c.up, c.pos[2]] })),
    hostages: L.hostages.map(h => ({ ...h, pos: [h.pos[0], fy, h.pos[2]] })),
  };
  const start = L.start.map(p => at(p));
  return { geo: G, def, start, startYaw: L.startYaw, floorY: fy };
}
const inHouse = (h, p) => p[0] > h.x0 && p[0] < h.x1 && p[2] > h.z0 && p[2] < h.z1;
