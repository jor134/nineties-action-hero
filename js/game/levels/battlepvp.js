// The Future Battlefield as a PvP map (23 Dec, Jordan; under the dev lock like all of PvP): no mission, and only its middle, 156 x 216 m:
// the two trench lines, the ruins and the pillboxes between and behind them. One team starts behind the northern trench, the other behind
// the southern one. Barbed wire closes it off (you see and shoot through it; the radio mast, the depot, the camp and the bunker stand
// beyond). The mission's ground is bare between the ruins, so here there are walls of sandbags to crouch behind and HESCO blocks that
// break the long views (cover(): the same on the server and in every headset). The teams change ends every round.
// Spots: node tools/pvp_points.mjs battlefield. The map itself: levels/battlefield.js, tools/battlefield_make.py.
import { Geo } from '../geo.js';
import { rng } from '../math.js';
import { BATTLEFIELD } from './battlefield.js';
import { COLLIDERS, OBBS, P } from './battlefield_layout.js';
import { Q } from './battlepvp_layout.js';

export const MID = [-4, 0, 20], BOX = [-78, -90, 78, 126];   // the middle; the wire: x0, z0, x1, z1
const M = BATTLEFIELD.models;
export const BATTLEPVP = {
  id: 'battlepvp', geoLight: 'assets/battlepvp_geo.bin', title: 'PVP: THE FUTURE BATTLEFIELD', time: 3600, arena: true,
  terrain: BATTLEFIELD.terrain, height: BATTLEFIELD.height, models: { bfveh: M.bfveh, bfveh_lo: M.bfveh_lo }, carModels: BATTLEFIELD.carModels, carNear: 12,   // the full tanks and trucks (18,000 triangles each) only this near: beyond, the light ones
  sky: BATTLEFIELD.sky, fog: BATTLEFIELD.fog, ambient: BATTLEFIELD.ambient, sun: BATTLEFIELD.sun, sunShadow: { range: 60, cascades: 2 }, backdrop: BATTLEFIELD.backdrop, barrage: BATTLEFIELD.barrage,
  loops: [{ name: 'bf_war', gain: 0.25 }],   // the battle all round, at half the mission's volume (you listen for each other), and no music
  mapMats: { hesco: /^bf-hesco/, sack: /^bf-sack/, rust: /^bf-rust/ },   // the added pieces wear the map's own materials
  start: Q.spots.slice(0, 3), startYaw: 0, lz: Q.spots[0],
  bases: { north: Q.north, south: Q.south }, spots: Q.spots, points: Q.spots, mid: MID, reach: 999, fwd: 50, sight: 45, uneven: true,   // fwd: teams come back behind their own trench
  hostageCount: 0, chargeWord: 'NONE', brief: 'FRAME TEST: STAND STILL AND LOOK ROUND SLOWLY', winMsg: '', targets: [], hostageSlots: [], enemies: [], ways: { nodes: { LZ: Q.spots[0] }, links: '' },
};
// the added cover: [x, z, half length, half depth, angle, height, kind], about every 13 m where nothing else stands; some HESCO walls
// have a second leg, so there's a corner to get behind
export function cover(world) {
  const r = rng(23), out = []; let n = 0;
  for (let z = BOX[1] + 12; z < BOX[3] - 8; z += 11.5) for (let x = BOX[0] + 12 + (n++ % 2) * 7; x < BOX[2] - 8; x += 14) {
    const X = x + (r() - 0.5) * 6, Z = z + (r() - 0.5) * 4, tall = r() < 0.62, ang = (r() - 0.5) * 1.3 + (r() < 0.25 ? 1.57 : 0), leg = r() < 0.4 ? (r() < 0.5 ? 1 : -1) : 0, g = world.baseGround(X, Z);
    if (Math.hypot(X - MID[0], Z - MID[2]) < 5 || P.ruins.some(q => Math.abs(X - q[0]) < q[3] / 2 + 3.5 && Math.abs(Z - q[2]) < q[4] / 2 + 3.5)) continue;
    let ok = Number.isFinite(g); for (let a = 0; a < 8 && ok; a++) for (const d of [1.6, 3.4]) { const px = X + Math.cos(a * 0.785) * d, pz = Z + Math.sin(a * 0.785) * d, pg = world.baseGround(px, pz); if (Math.abs(pg - g) > 0.5 || world.blockedAt(px, pz, pg, 0.4, 1.7)) { ok = false; break; } }
    if (!ok) continue;
    if (!tall) { out.push([X, Z, 1.7, 0.32, ang, 1.15, 'sack']); continue; }
    out.push([X, Z, 2.65, 0.53, ang, 2.1, 'hesco']); if (leg) { const cs = Math.cos(ang), sn = Math.sin(ang), a = leg * 2.12, b = 1.59; out.push([X + a * cs - b * sn, Z + a * sn + b * cs, 0.53, 1.06, ang, 2.1, 'hesco']); }
  }
  return out;
}
// what stops you and your bullets: the map's own colliders, the added cover, the wire (you, not bullets)
export function buildWalls(world) {
  for (const [x0, y0, z0, x1, y1, z1, tag, walk, solid, shoot] of COLLIDERS) world.addBox([x0, y0, z0], [x1, y1, z1], tag, { walk, solid, shoot });
  for (const [x, z, hx, hz, ang, y0, y1, tag, walk, solid, shoot] of OBBS) world.addObb([x, z], [hx, hz], ang, y0, y1, tag, { walk, solid, shoot });
  const C = cover(world); for (const [x, z, hx, hz, ang, h, kind] of C) { const g = world.baseGround(x, z); world.addObb([x, z], [hx, hz], ang, g - 0.6, g + h, kind === 'sack' ? 'sandbags' : 'hesco', { walk: false, solid: true, shoot: true }); }
  const [x0, z0, x1, z1] = BOX, T = 0.3; for (const b of [[x0 - T, z0 - T, x1 + T, z0], [x0 - T, z1, x1 + T, z1 + T], [x0 - T, z0, x0, z1], [x1, z0, x1 + T, z1]]) world.addBox([b[0], -10, b[1]], [b[2], 40, b[3]], 'edge', { walk: false, solid: true, shoot: false });
  return C;
}
export function buildBattlepvp(world) {
  const L = BATTLEPVP, C = buildWalls(world), geo = { hesco: new Geo(), sack: new Geo(), rust: new Geo() }, G = (x, z) => world.baseGround(x, z);
  for (const [x, z, hx, hz, ang, h, kind] of C) { const g = G(x, z);
    if (kind === 'hesco') geo.hesco.obox([x, g + h / 2 - 0.3, z], [hx * 2, h + 0.6, hz * 2], -ang, 1.05);
    else for (const [k, a, b] of [[1, -0.6, 0.5], [0.94, 0.5, 0.85], [0.86, 0.85, h]]) geo.sack.obox([x, g + (a + b) / 2, z], [hx * 2 * k, b - a, hz * 2 * k], -ang, 0.6); }   // three courses, each a little narrower
  const [x0, z0, x1, z1] = BOX, runs = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
  for (const [ax, az, bx, bz] of runs) { const n = Math.round(Math.hypot(bx - ax, bz - az) / 4), at = k => { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; return [x, G(x, z), z]; };
    for (let k = 0; k < n; k++) { const p = at(k), q = at(k + 1); geo.rust.cyl([p[0], p[1] - 0.4, p[2]], 0.05, 2, 4, 0.04);
      for (const h of [0.4, 0.85, 1.3]) { const y = [p[1] + h, q[1] + h], w = 0.018;   // a strand: two thin faces, seen from either side
        for (const s of [1, -1]) { const A = [p[0], y[0] - w, p[2]], B = [q[0], y[1] - w, q[2]], D = [q[0], y[1] + w, q[2]], E = [p[0], y[0] + w, p[2]]; s > 0 ? geo.rust.quad(A, B, D, E) : geo.rust.quad(B, A, E, D); } } } }
  const on = p => [p[0], world.ground(p[0], p[2], p[1] + 1), p[2]];
  const cars = P.vehicles.filter(v => Math.abs(v[0]) < BOX[2] + 25 && v[2] > z0 - 25 && v[2] < z1 + 25).map(([x, y, z, yaw, kind]) => ({ kind, pos: [x, y, z], yaw }));
  return { geo, def: { arena: true, time: L.time, lz: on(L.lz), sight: 45, enemies: [], charges: [], hostages: [] }, start: L.start.map(on), startYaw: L.startYaw, floorY: null, cars };
}
