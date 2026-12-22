// The dojo: where you start. A central hall in the style of the Matrix sparring dojo (dark polished boards, a raised tatami ring with
// a dark border, lit paper walls between heavy posts, beams overhead) with the Matrix terminal (the main menu) on the west wall.
// Off the hall:
//  - the shooting range, its own room to the north through a doorway (pop-up and moving targets, the firing-line counter)
//  - hero wings: each a corridor of alcoves, one pedestal per hero. A wing is laid out from its list of heroes, so adding a hero
//    makes its corridor longer, and a new wing (a decade, a style) is one more entry in WINGS with a free wall to open onto.
// Everything here is plain data plus buildDojo(world); the game draws the geometry and places the heroes on DOJO.heroSlots.
import { Geo } from '../geo.js';

const HALL = { x0: -11, x1: 11, z0: -4, z1: 16, h: 6 };
const RANGE = { x0: -8, x1: 8, z0: -26, z1: -4, h: 5, door: [-1.6, 1.6] };       // north of the hall, the doorway in the shared wall
export const RING = { x: 0, z: 6, half: 3.5, h: 0.15 };                          // raised tatami square, centred in the hall
// Hero wings: side = the hall wall it opens from (east / west / south), at = where the doorway sits along that wall.
// Free wall for another wing: south (x 0, behind the start). The west wing sits at z 4, clear of the menu (z 12).
export const WINGS = [
  { id: 'heroes', side: 'east', at: 6, title: 'ACTION HEROES', heroes: ['jcvd', 'neo', 'rambo', 'mcclane', 't800'], bay: 6 },   // bay: the rig bay at the far end (DEV: RIG A MODEL)
  { id: 'heroes2', side: 'west', at: 4, title: 'MORE ACTION HEROES', heroes: ['noir', 'cruise', 'blade', 'predator'] },
];
const WING = { width: 7, h: 5, door: 3, first: 3, step: 4.5, end: 1.5, min: 9 };   // metres: corridor width, doorway, alcove spacing

// a wing's frame: u = metres along the corridor away from the hall, v = metres across it (+v is to your right walking in)
export function wingFrame(w) {
  const len = Math.max(WING.min, WING.first + Math.ceil(w.heroes.length / 2) * WING.step + WING.end) + (w.bay || 0);
  const o = w.side === 'east' ? [HALL.x1, w.at] : w.side === 'west' ? [HALL.x0, w.at] : [w.at, HALL.z1];
  const U = w.side === 'east' ? [1, 0] : w.side === 'west' ? [-1, 0] : [0, 1], V = [-U[1], U[0]];
  const at = (u, v) => [o[0] + U[0] * u + V[0] * v, o[1] + U[1] * u + V[1] * v];
  const rect = (u0, u1, v0, v1) => { const a = at(u0, v0), b = at(u1, v1); return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; };
  // pedestals: alternating left and right, facing across the corridor
  const slots = w.heroes.map((id, i) => { const u = WING.first + Math.floor(i / 2) * WING.step, v = (i % 2 ? 1 : -1) * (WING.width / 2 - 0.9), p = at(u, v), f = at(u, 0);
    return { id, wing: w.id, pos: [p[0], 0, p[1]], yaw: Math.atan2(-(f[0] - p[0]), -(f[1] - p[1])) }; });
  // the rig bay: an empty stretch past the last pedestal; the model stands near the end wall, facing back up the corridor at you
  // the panel: within arm's reach, a step in front of where you stand and to the right, turned to face you (so fingertips reach it)
  const bay = w.bay ? (() => { const u = len - 2, p = at(u, 0), st = at(u - 2.6, 0), pl = at(u - 2.0, 0.7), n = [st[0] - pl[0], st[1] - pl[1]];
    return { pos: [p[0], 0, p[1]], yaw: Math.atan2(U[0], U[1]), panel: [pl[0], 1.25, pl[1]], panelYaw: Math.atan2(n[0], n[1]), stand: st, title: w.title }; })() : null;
  return { w, len, at, rect, U, slots, bay };
}
const FRAMES = WINGS.map(wingFrame);
// heroes not released yet (22 Dec, Jordan): pedestals only a headset with DEV open sees (game.js testHeroes builds them, not buildDojo,
// so players never see an empty one). In the east wing: Policebot in the free alcove across from GP-T800; The Rapture at the far end
// (4 m long: he stands clear of the end wall, facing you), wall = metres from his pedestal back to his screen's wall
const TEST_SLOTS = (() => {
  const F = FRAMES.find(F => F.bay), n = F.w.heroes.length, u = WING.first + Math.floor(n / 2) * WING.step, v = (n % 2 ? 1 : -1) * (WING.width / 2 - 0.9), p = F.at(u, v), f = F.at(u, 0), e = F.at(F.len - 3, -0.8), yaw = (x, z) => Math.atan2(-x, -z);
  return [{ id: 'policebot', wing: F.w.id, test: true, pos: [p[0], 0, p[1]], yaw: yaw(f[0] - p[0], f[1] - p[1]) },
    { id: 'raptor', wing: F.w.id, test: true, pos: [e[0], 0, e[1]], yaw: yaw(-F.U[0], -F.U[1]), wall: 2.9 }];
})();

export const DOJO = {
  id: 'dojo', hall: HALL, range: RANGE, ring: RING,
  size: { x0: Math.min(HALL.x0, RANGE.x0), x1: Math.max(HALL.x1, RANGE.x1), z0: RANGE.z0, z1: HALL.z1, h: HALL.h },
  start: [[0, 0, 13.5], [-1.2, 0, 14.2], [1.2, 0, 14.2]], startYaw: 0,          // south end of the hall, facing the ring
  menu: { pos: [HALL.x0 + 0.3, 1.75, 12], yaw: -Math.PI / 2, w: 3.2, h: 2.0 },   // faces +X (into the hall)
  heroSlots: FRAMES.flatMap(F => F.slots), testSlots: TEST_SLOTS,
  rigBay: (FRAMES.find(F => F.bay) || {}).bay || null,   // (the retired rig bay: an empty stretch now)
  wings: FRAMES.map(F => ({ id: F.w.id, title: F.w.title, side: F.w.side, len: F.len, sign: F.at(0.6, 0) })),
  firingLine: -6.2,
  // pop-up targets [x, z]; the moving target runs along z = -15 between x0 and x1
  targets: [[-5, -11], [-2.2, -13], [0.6, -10.5], [3.4, -12.5], [-3.6, -18], [1.8, -19], [5, -17.5], [-0.8, -23]],
  mover: { z: -15.5, x0: -5.5, x1: 5.5, speed: 2.2 },
  sky: [0.02, 0.03, 0.02, 1],
  // indoor lamps (the roof blocks the sun): four round the ring, four over the range, one per two alcoves in each wing
  // four lamps in the hall, one in the range, one down the middle of each wing: every point light is paid for on every pixel
  // (14 of them helped keep the dojo at 30 frames a second)
  lights: [[-4.5, 4.8, 3.5], [4.5, 4.8, 3.5], [-4.5, 4.8, 10.5], [4.5, 4.8, 10.5], [0, 3.8, -14],
    ...FRAMES.map(F => { const p = F.at(WING.first + Math.ceil(F.slots.length / 2) * WING.step / 2, 0); return [p[0], 4.2, p[1]]; }),
    ...FRAMES.filter(F => F.bay).map(F => [F.bay.stand[0] + (F.bay.pos[0] - F.bay.stand[0]) * 0.4, 4.2, F.bay.stand[1] + (F.bay.pos[2] - F.bay.stand[1]) * 0.4])],   // the rig bay
};
DOJO.hero = DOJO.heroSlots[0] || { pos: [0, 0, 0], yaw: 0 };   // the first hero (the game's single display for now)

export function buildDojo(world) {
  const G = { tatami: new Geo(), wood: new Geo(), dark: new Geo(), shoji: new Geo(), red: new Geo(), sand: new Geo(), stone: new Geo() };
  const T = 0.2;   // wall thickness
  // a paper wall from (x0, z0) to (x1, z1) (axis aligned) with doorway gaps [a, b] along it, posts every 2.2 m, rails, collision
  const wall = (x0, z0, x1, z1, h, gaps = []) => {
    const alongX = z0 === z1, A = alongX ? Math.min(x0, x1) : Math.min(z0, z1), B = alongX ? Math.max(x0, x1) : Math.max(z0, z1), c = alongX ? z0 : x0;
    const pieces = []; let s = A; for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (g0 > s) pieces.push([s, g0]); s = Math.max(s, g1); } if (s < B) pieces.push([s, B]);
    const bx = (a, b, y0, y1, d = T / 2) => alongX ? [[a, y0, c - d], [b, y1, c + d]] : [[c - d, y0, a], [c + d, y1, b]];
    for (const [a, b] of pieces) {
      const [mn, mx] = bx(a, b, 0, h); G.shoji.box(mn, mx, 1.8); world.addBox(mn, mx, 'wall');
      for (let p = a; p <= b + 1e-6; p += Math.max(0.5, (b - a) / Math.max(1, Math.round((b - a) / 2.2)))) { const [m0, m1] = bx(p - 0.12, p + 0.12, 0, h, T / 2 + 0.05); G.dark.box(m0, m1, 1); }
      for (const y of [0.9, 2.6, 4.2]) if (y < h - 0.3) { const [m0, m1] = bx(a, b, y, y + 0.08, T / 2 + 0.04); G.dark.box(m0, m1, 1); }
    }
    for (const [g0, g1] of gaps) { const [m0, m1] = bx(g0, g1, h - 0.9, h); G.shoji.box(m0, m1, 1.8); world.addBox(m0, m1, 'wall');   // lintel over the doorway
      for (const p of [g0, g1]) { const [q0, q1] = bx(p - 0.15, p + 0.15, 0, h, T / 2 + 0.08); G.dark.box(q0, q1, 1); } }
  };
  const roof = (x0, x1, z0, z1, h) => {
    for (let z = z0; z <= z1 + 1e-6; z += 3) G.dark.box([x0, h - 0.4, z - 0.17], [x1, h - 0.05, z + 0.17], 1);
    for (let x = x0; x <= x1 + 1e-6; x += 4) G.dark.box([x - 0.12, h - 0.55, z0], [x + 0.12, h - 0.4, z1], 1);
    G.wood.box([x0 - T, h, z0 - T], [x1 + T, h + 0.1, z1 + T], 3);
  };

  // ---- the hall ----
  const H = HALL, gapsOf = side => FRAMES.filter(F => F.w.side === side).map(F => [F.w.at - WING.door / 2, F.w.at + WING.door / 2]);
  G.wood.box([H.x0, -0.1, H.z0], [H.x1, 0, H.z1], 2.2, ['bottom']);                                     // dark polished boards
  wall(H.x0, H.z0, H.x0, H.z1, H.h, gapsOf('west')); wall(H.x1, H.z0, H.x1, H.z1, H.h, gapsOf('east'));
  wall(H.x0, H.z1, H.x1, H.z1, H.h, gapsOf('south')); wall(H.x0, H.z0, H.x1, H.z0, H.h, [RANGE.door]);   // north wall: doorway to the range
  roof(H.x0, H.x1, H.z0, H.z1, H.h);
  // the ring: raised tatami square with a dark wooden border you step up onto (15 cm)
  const R = RING, rx0 = R.x - R.half, rx1 = R.x + R.half, rz0 = R.z - R.half, rz1 = R.z + R.half, bd = 0.3;
  G.dark.box([rx0 - bd, 0, rz0 - bd], [rx1 + bd, R.h, rz1 + bd], 1, ['bottom']); G.tatami.box([rx0, R.h, rz0], [rx1, R.h + 0.01, rz1], 1.8, ['bottom']);
  world.addBox([rx0 - bd, -0.1, rz0 - bd], [rx1 + bd, R.h + 0.01, rz1 + bd], 'tatami');
  // four heavy posts round the ring, under the beams
  for (const [x, z] of [[rx0 - 2, rz0 - 2], [rx1 + 2, rz0 - 2], [rx0 - 2, rz1 + 2], [rx1 + 2, rz1 + 2]]) { G.dark.box([x - 0.22, 0, z - 0.22], [x + 0.22, H.h, z + 0.22], 1); world.addBox([x - 0.22, 0, z - 0.22], [x + 0.22, H.h, z + 0.22], 'wall'); }
  // red hangings on the south wall, either side of where a south wing would open
  for (const x of [-6, 6]) G.red.box([x - 0.6, 1.4, H.z1 - T / 2 - 0.06], [x + 0.6, 4.6, H.z1 - T / 2 - 0.02], 1);
  // the terminal frame round the menu screen
  const m = DOJO.menu; G.dark.box([H.x0, m.pos[1] - m.h / 2 - 0.12, m.pos[2] - m.w / 2 - 0.12], [H.x0 + 0.22, m.pos[1] + m.h / 2 + 0.12, m.pos[2] + m.w / 2 + 0.12], 1);
  G.dark.box([H.x0, 0, m.pos[2] - 0.6], [H.x0 + 0.6, 0.8, m.pos[2] + 0.6], 1);
  // wooden practice dummies in the north corners of the hall (punches and kicks)
  const dummies = [];
  for (const [x, z] of [[-8.5, -1.8], [8.5, -1.8]]) { dummies.push({ id: dummies.length, pos: [x, 0, z], alive: true }); G.wood.cyl([x, 0, z], 0.16, 1.7, 10); G.dark.box([x - 0.45, 1.2, z - 0.05], [x + 0.45, 1.28, z + 0.05], 1); world.addBox([x - 0.18, 0, z - 0.18], [x + 0.18, 1.7, z + 0.18], 'wood'); }

  // ---- the range ----
  const Q = RANGE, fl = DOJO.firingLine;
  G.wood.box([Q.x0, -0.1, fl + 0.6], [Q.x1, 0, Q.z1], 2.4, ['bottom']); G.wood.box([Q.x0, -0.1, Q.z0], [Q.x1, 0, fl + 0.6], 2.4, ['bottom']);
  G.sand.box([Q.x0, 0, Q.z0], [Q.x1, 1.2, Q.z0 + 1.2], 2);                                              // sand berm behind the targets
  wall(Q.x0, Q.z0, Q.x0, Q.z1, Q.h); wall(Q.x1, Q.z0, Q.x1, Q.z1, Q.h); wall(Q.x0, Q.z0, Q.x1, Q.z0, Q.h);
  roof(Q.x0, Q.x1, Q.z0, Q.z1, Q.h);
  G.wood.box([Q.x0, 0, fl - 0.3], [Q.x1, 0.95, fl + 0.3], 1.2); world.addBox([Q.x0, 0, fl - 0.3], [Q.x1, 0.95, fl + 0.3], 'wood', { walk: false });   // firing-line counter
  for (let x = Q.x0 + 4; x < Q.x1; x += 4) G.dark.box([x - 0.05, 0.95, fl - 0.3], [x + 0.05, 2.2, fl - 0.2], 1);   // lane dividers

  // ---- hero wings ----
  for (const F of FRAMES) {
    const [x0, x1, z0, z1] = F.rect(0, F.len, -WING.width / 2, WING.width / 2);
    G.tatami.box([x0, -0.1, z0], [x1, 0, z1], 2, ['bottom']);
    const c = (u, v) => F.at(u, v);
    // side walls and the far end (the hall wall with its doorway is shared)
    const s0 = c(0, -WING.width / 2), s1 = c(F.len, -WING.width / 2), t0 = c(0, WING.width / 2), t1 = c(F.len, WING.width / 2);
    wall(s0[0], s0[1], s1[0], s1[1], WING.h); wall(t0[0], t0[1], t1[0], t1[1], WING.h); wall(s1[0], s1[1], t1[0], t1[1], WING.h);
    roof(x0, x1, z0, z1, WING.h);
    for (const sl of F.slots) { const [x, , z] = sl.pos; G.stone.cyl([x, 0, z], 0.75, 0.25, 24); world.addBox([x - 0.7, 0, z - 0.7], [x + 0.7, 0.25, z + 0.7], 'stone'); }
  }
  return { geo: G, start: DOJO.start, startYaw: DOJO.startYaw, dummies };   // dummies: practice punches and kicks
}
