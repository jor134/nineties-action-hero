// Mission 01: THE DAM. Terrorists hold the power plant above the canyon dam. They have rigged it with five charges and
// hold three engineers. Fight across the car park, cross the road, clear the power plant (entrance block, turbine hall,
// west and east wings), dash across the yard into the east hall, then get everyone to the chopper south of it.
// Where the charges and hostages are changes every run (picked from slots with the mission seed, the same for every player).
// Coordinates are the map's own (metres, ground at y = 40): see dam_layout.js, tools/dam_make.py and tools/dam_build.py.
import { Geo } from '../geo.js';
import { rng } from '../math.js';
import { FLOOR, SHELLS, DOORS } from './dam_layout.js';

// parked cars: "Generic passenger car pack" by Comrade1280 (CC BY 4.0), as You Can't Hide uses it (models/cars.glb, one node per kind,
// nose toward +z, origin on the ground). Sizes in metres (length, width, height) from You Can't Hide's core/maps/cars.js.
export const CAR_KINDS = { compact: [3.26, 1.61, 1.32], coupe: [4.24, 1.88, 1.28], hatch: [3.96, 1.74, 1.35], minivan: [4.61, 1.87, 1.76], offroad: [3.94, 1.96, 1.57],
  pickup: [5.18, 2.07, 1.70], sedan: [4.36, 1.94, 1.34], sport: [3.91, 1.77, 1.04], suv: [4.61, 2.07, 1.73], wagon: [4.38, 1.95, 1.38] };
const CAR_ORDER = ['sedan', 'suv', 'hatch', 'wagon', 'pickup', 'compact', 'minivan', 'coupe', 'offroad', 'sport'];
const PI = Math.PI, E = -PI / 2, Wst = PI / 2, S = PI, N = 0;   // facing for people: east (+x), west, south (+z), north (-z)
const cE = PI / 2, cW = -PI / 2, cS = 0, cN = PI;              // facing for charges (their front is local +z)
const F = FLOOR, CAT = 45.0, MEZ = 44.0;                        // turbine hall catwalks, east hall control room floor

export const DAM = {
  id: 'dam', title: 'MISSION 01: THE DAM', time: 1200,
  terrain: 'assets/dam.glb', height: 'assets/dam_height.bin',
  sky: [0.62, 0.72, 0.84, 1], fog: 0.0016, sun: { dir: [0.45, -0.8, 0.4], color: [1, 0.95, 0.85], intensity: 2.2 },
  start: [[-272, 0, -60], [-272, 0, -58.5], [-272, 0, -61.5]], startYaw: E,   // west end of the car park, facing east
  lz: [-202.5, 0, 152],
  chargeCount: 5, hostageCount: 3,
  // charge slots: pos (y absolute), facing, zone. At most two charges per zone; always one in the turbine hall and one in the east hall.
  chargeSlots: [
    { pos: [-231.6, 41.2, -40.2], yaw: cN, zone: 'carpark', prop: [-232.6, -40.1, -230.6, -39.4, 1.9] },   // electrics box by the car park fence
    { pos: [-279.8, 41.2, 41.5], yaw: cE, zone: 'annex' },       // entrance lobby, west wall
    { pos: [-252.6, 41.2, 51.0], yaw: cW, zone: 'annex' },       // annex store room
    { pos: [-275.6, 41.2, 70.0], yaw: cW, zone: 'hall' },        // generator 1, west face
    { pos: [-267.4, 41.2, 106.0], yaw: cE, zone: 'hall' },       // generator 3, east face
    { pos: [-288.5, CAT + 1.2, 119.7], yaw: cN, zone: 'hall' },  // end of the west catwalk
    { pos: [-301.4, 41.2, 70.0], yaw: cE, zone: 'west' },        // locker room
    { pos: [-301.4, 41.2, 112.0], yaw: cE, zone: 'west' },       // store room
    { pos: [-241.4, 41.2, 75.0], yaw: cW, zone: 'east' },        // control room
    { pos: [-245.0, 41.2, 119.7], yaw: cN, zone: 'east' },       // switch room
    { pos: [-220.0, 41.2, 113.4], yaw: cN, zone: 'ehall' },      // switchgear row
    { pos: [-188.1, 41.5, 101.5], yaw: cW, zone: 'ehall' },      // transformer
    { pos: [-175.8, MEZ + 1.2, 125.0], yaw: cW, zone: 'ehall' }, // upstairs control room
  ],
  // hostage slots (on the floor of a room): at most one per zone. node: where they join the way out (WAYS)
  hostageSlots: [
    { pos: [-276, F, 51], yaw: E, zone: 'annex', node: 'aOff' },
    { pos: [-298.5, F, 75], yaw: E, zone: 'west', node: 'r1' },
    { pos: [-298.5, F, 92], yaw: E, zone: 'west', node: 'r2' },
    { pos: [-298.5, F, 114], yaw: E, zone: 'west', node: 'r3' },
    { pos: [-249.5, F, 68], yaw: S, zone: 'east', node: 'eCtl' },
    { pos: [-182.5, MEZ, 127.5], yaw: Wst, zone: 'ehall', node: 'cr' },
    { pos: [-226.5, F, 128.5], yaw: N, zone: 'ehall', node: 'hs' },
  ],
  // the way out for freed hostages: nodes [x, z, floorY] and the walkable links between them (straight lines, clear of walls)
  ways: {
    nodes: {
      aOff: [-275, 51], aOffD: [-268.5, 50], cor: [-266.5, 50], aS: [-266.5, 54.5], hN: [-266.5, 58.5],
      hA: [-280, 60], hB: [-280, 79], hC: [-280, 97], hD: [-280, 115], hE: [-262, 60], hF: [-262, 79], hG: [-262, 97], hH: [-262, 112],
      hW1: [-288.5, 72.5], wD1: [-289.8, 70], wc1: [-292.3, 70], wc2: [-292.3, 90], wc3: [-292.3, 110], hW2: [-288.5, 110],
      r1: [-296.5, 70], r2: [-296.5, 90], r3: [-296.5, 110],
      eNo: [-254, 78.3], eNi: [-250, 78.3], eC: [-247, 80], eCtl: [-249.5, 70], pdN: [-246.6, 87.5], pdS: [-246.6, 92.5], eS2: [-246.6, 100], eSo: [-254, 102.3], eSi: [-250, 102.3],
      eOut: [-243, 106.7], yard: [-237, 106.7], ehW: [-232, 106.7], E1: [-227, 106.7], E2: [-227, 125], hs: [-226.5, 128.5], E3: [-202.5, 126], E4: [-202.5, 130],
      cr: [-183, 127.5, MEZ], crIn: [-190.5, 125.2, MEZ], land: [-193.2, 125.2, MEZ], stTop: [-193.2, 123.0, MEZ], S0: [-193.2, 117.6], S1: [-200, 117],
      out: [-202.5, 134.5], LZ: [-202.5, 152],
    },
    links: 'aOff-aOffD aOffD-cor cor-aS aS-hN hN-hE hN-hA hA-hB hB-hC hC-hD hE-hF hF-hG hG-hH hB-hF hC-hG hD-hH hB-hW1 hW1-wD1 wD1-wc1 wc1-wc2 wc2-wc3 ' +
      'hD-hW2 hW2-wc3 wc1-r1 wc2-r2 wc3-r3 hF-eNo eNo-eNi eNi-eC eC-eCtl eC-pdN pdN-pdS pdS-eS2 hG-eSo eSo-eSi eSi-eS2 eS2-eOut eOut-yard yard-ehW ehW-E1 ' +
      'E1-E2 E2-hs E2-E3 E3-E4 E4-out out-LZ cr-crIn crIn-land land-stTop stTop-S0 S0-S1 S1-E3',
  },
  // terrorists (y: absolute when given, else the ground). Patrols are lists of [x, z] (or [x, z, y]).
  enemies: [
    // car park
    { pos: [-250, -70], yaw: N, model: 'thug' },
    { pos: [-238, -50], yaw: E, model: 'gunman', patrol: [[-238, -50], [-222, -50], [-222, -72]] },
    { pos: [-222, -60], yaw: E, model: 'thug' },
    { pos: [-206, -44], yaw: N, model: 'gunman' },
    { pos: [-204, -20], yaw: N, model: 'thug', accuracy: 0.45 },
    // across the road, in front of the power plant
    { pos: [-245, 31], yaw: N, model: 'gunman', patrol: [[-245, 31], [-226, 31]] },
    { pos: [-268, 33], yaw: N, model: 'thug' },
    // entrance block
    { pos: [-274, F, 40], yaw: E, model: 'thug' },
    { pos: [-262, F, 51.5], yaw: N, model: 'gunman' },
    // turbine hall: on the floor and up on both catwalks
    { pos: [-280, F, 74], yaw: N, model: 'gunman' },
    { pos: [-262, F, 86], yaw: N, model: 'thug', patrol: [[-262, 64], [-262, 112]] },
    { pos: [-279, F, 104], yaw: N, model: 'thug' },
    { pos: [-288.5, CAT, 96], yaw: N, model: 'gunman', accuracy: 0.45 },
    { pos: [-254.4, CAT, 88], yaw: N, model: 'gunman', patrol: [[-254.4, 70, CAT], [-254.4, 110, CAT]] },
    { pos: [-271, F, 96.5], yaw: Wst, model: 'thug' },
    // west wing
    { pos: [-292.3, F, 100], yaw: N, model: 'thug' },
    { pos: [-298, F, 64], yaw: S, model: 'gunman' },
    // east wing
    { pos: [-244, F, 72], yaw: Wst, model: 'gunman' },
    { pos: [-249, F, 112], yaw: N, model: 'thug' },
    // the yard between the wings and the east hall
    { pos: [-235, F, 98], yaw: S, model: 'gunman', accuracy: 0.45 },
    // east hall
    { pos: [-222, F, 100], yaw: Wst, model: 'thug' },
    { pos: [-210, F, 109], yaw: Wst, model: 'gunman' },
    { pos: [-200, F, 118], yaw: Wst, model: 'thug', patrol: [[-200, 118], [-212, 126], [-226, 126]] },
    { pos: [-186, F, 114], yaw: Wst, model: 'gunman' },
    { pos: [-180, MEZ, 121], yaw: Wst, model: 'gunman', accuracy: 0.5 },
    // outside, by the landing zone
    { pos: [-196, 145], yaw: N, model: 'gunman' },
  ],
  // cover outside: [x, z, kind, yaw]
  cover: [
    [-262, -55, 'car', 0.1], [-252, -63, 'car', 1.4], [-245, -45, 'car', -0.2], [-232, -66, 'car', 0.05], [-226, -52, 'barrier', 0], [-218, -74, 'car', 1.6],
    [-214, -56, 'crate', 0], [-196, -60, 'car', 0.2], [-190, -48, 'car', -1.5], [-180, -70, 'car', 0.1],
    [-256, 30, 'barrier', 0], [-236, 33, 'crate', 0], [-222, 30, 'barrier', 0.3], [-275, 30, 'crate', 0],
    [-236, 112, 'crate', 0], [-238, 100, 'barrier', PI / 2], [-208, 142, 'crate', 0], [-196, 150, 'barrier', 0],
  ],
};

// ---------- building ----------
const doorsOn = (axis, at, a, b, extra = []) => [...DOORS.filter(d => d.axis === axis && Math.abs(d.at - at) < 0.5 && d.b > a && d.a < b), ...extra];

export function buildDam(world, seed = 1) {
  const L = DAM, G = { house: new Geo(), concrete: new Geo(), floor: new Geo(), roof: new Geo(), metal: new Geo(), screen: new Geo(), crate: new Geo(), rail: new Geo(), trim: new Geo(), lz: new Geo(), red: new Geo(), lamp: new Geo() };
  const box = (g, min, max, tile = 1, opts = null, skip = null) => { if (g) G[g].box(min, max, tile, skip); if (opts !== false) world.addBox(min, max, g || 'wall', opts || {}); };
  // a wall along a plane with door gaps. side 0: centred (inside both ways); +1 / -1: lines the model's wall on its + / - side only
  const wall = (axis, at, a, b, y0, y1, side = 0, doors = [], g = 'house', th = 0.3, opts = null) => {
    const lo = side === 0 ? at - th / 2 : side > 0 ? at + 0.02 : at - 0.02 - th, hi = lo + th;
    const skip = side === 0 ? null : axis === 'x' ? [side > 0 ? 'nx' : 'px'] : [side > 0 ? 'nz' : 'pz'];
    const seg = (u0, u1, v0, v1) => { if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return; box(g, axis === 'x' ? [lo, v0, u0] : [u0, v0, lo], axis === 'x' ? [hi, v1, u1] : [u1, v1, hi], 1, opts, skip); };
    const ds = doors.filter(d => d.b > a && d.a < b).sort((p, q) => p.a - q.a); let u = a;
    for (const d of ds) { seg(u, d.a, y0, y1); seg(d.a, d.b, d.top, y1); if (d.sill) seg(d.a, d.b, y0, d.sill); u = d.b; }
    seg(u, b, y0, y1);
  };
  const ceiling = (x0, x1, z0, z1, y) => box('roof', [x0, y, z0], [x1, y + 0.12, z1], 3, { walk: false });
  const floor = (x0, x1, z0, z1) => G.floor.box([x0, F, z0], [x1, F + 0.02, z1], 2, ['bottom', 'px', 'nx', 'pz', 'nz']);
  // stairs along z: n steps of rise r and run t starting at z0 going in direction dir (+1/-1), from floor y0
  const stairs = (x0, x1, z0, dir, n, y0 = F, r = 0.25, t = 0.32) => {
    for (let k = 0; k < n; k++) { const za = z0 + dir * t * k, zb = za + dir * t; box('concrete', [x0, y0 - 0.3, Math.min(za, zb)], [x1, y0 + r * (k + 1), Math.max(za, zb)], 1); }
  };
  const lamp = (x, y, z) => { G.lamp.box([x - 0.6, y, z - 0.15], [x + 0.6, y + 0.08, z + 0.15], 1); G.metal.box([x - 0.65, y + 0.08, z - 0.2], [x + 0.65, y + 0.2, z + 0.2], 1); };
  // a wall between the hall and a low wing / the entrance block: through both up to the wing's ceiling, the hall's side only above
  const shared = (axis, at, a, b, roof, hallSide) => { const ds = doorsOn(axis, at, a, b); wall(axis, at, a, b, F, 44.3, 0, ds); wall(axis, at, a, b, 44.3, roof, hallSide); };

  // --- entrance block (annex) ---
  { const [x0, x1, z0, z1] = SHELLS.annex, top = 44.0;
    floor(x0, x1, z0, z1); ceiling(x0, x1, z0, z1, top);
    wall('z', z0, x0, x1, F, top, +1, doorsOn('z', z0, x0, x1)); wall('x', x0, z0, z1, F, top, +1); wall('x', x1, z0, z1, F, top, -1);
    wall('z', 46, x0, x1, F, top, 0, [{ a: -263.6, b: -260.9, top: 42.6 }], 'house', 0.2);       // lobby | corridor
    wall('x', -270, 46, z1, F, top, 0, [{ a: 49, b: 51, top: 42.4 }], 'house', 0.2);              // office
    wall('x', -258, 46, z1, F, top, 0, [{ a: 49, b: 51, top: 42.4 }], 'house', 0.2);              // store room
    box('metal', [-272, F, 40.6], [-267.5, F + 1.1, 41.6]);                                       // reception desk
    box('crate', [-256, F, 38.5], [-254.8, F + 1.1, 39.6]);
    box('metal', [-279.5, F, 52.5], [-277, F + 0.8, 54.5]); box('crate', [-256, F, 53.5], [-253, F + 1.5, 55.2]);
    for (const x of [-275, -265, -258]) lamp(x, top - 0.2, 41);
  }
  // --- turbine hall ---
  { const [x0, x1, z0, z1, roof] = SHELLS.hall, wx0 = SHELLS.west[2];
    floor(x0, x1, z0, z1); ceiling(x0, x1, z0, z1, roof - 0.4);
    wall('z', z0, x0, SHELLS.annex[0], F, roof, +1); shared('z', z0, SHELLS.annex[0], x1, roof, +1);
    wall('x', x0, z0, wx0, F, roof, +1); shared('x', x0, wx0, z1, roof, +1);
    wall('x', x1, z0, wx0, F, roof, -1); shared('x', x1, wx0, z1, roof, -1);
    wall('z', z1, x0, x1, F, roof, -1);
    for (const c of [70, 88, 106]) {   // generators: concrete plinth, steel housing, a pipe to the wall
      box('concrete', [-275.5, F, c - 4], [-267.5, F + 2.2, c + 4], 2);
      box('metal', [-274.5, F + 2.2, c - 2.5], [-268.5, F + 4.4, c + 2.5], 1);
      G.red.box([-272.2, F + 4.4, c - 0.6], [-270.8, F + 5.2, c + 0.6], 1);
    }
    // catwalks along both long walls, with railings and stairs
    for (const [cx0, cx1, rx, stx0, stx1, st0, dir, gap] of [[x0 + 0.15, -286.5, -286.5, -286.5, -284.5, 64.0, 1, [64.0, 70.5]], [-256.4, x1 - 0.15, -256.4, -258.4, -256.4, 113.2, 1, [113.1, 119.7]]]) {
      box('metal', [cx0, CAT - 0.2, z0 + 1.3], [cx1, CAT, z1 - 0.2], 1);
      const rail = (za, zb) => { if (zb - za < 0.1) return; G.rail.box([rx - 0.05, CAT + 0.98, za], [rx + 0.05, CAT + 1.05, zb], 1); world.addBox([rx - 0.05, CAT, za], [rx + 0.05, CAT + 1.05, zb], 'rail', { shoot: false }); for (let z = za; z < zb; z += 2) G.rail.box([rx - 0.04, CAT, z], [rx + 0.04, CAT + 1.0, z + 0.08], 1); };
      rail(z0 + 1.3, gap[0]); rail(gap[1], z1 - 0.2);
      stairs(stx0, stx1, st0, dir, 20);
    }
    G.metal.box([x0 + 0.3, 57, 94.6], [x1 - 0.3, 58.2, 95.4], 1).box([-272, 55.5, 94], [-270, 57, 96], 1);   // gantry crane
    for (const z of [62, 76, 90, 104, 116]) for (const x of [-282, -262]) lamp(x, roof - 1.2, z);
    box('crate', [-283.5, F, 84], [-282.4, F + 1.1, 85.1]); box('crate', [-259, F, 70], [-257.6, F + 1.3, 71.4]); box('crate', [-284, F, 106], [-282.6, F + 1.1, 107.2]);
    box('concrete', [-264.5, F, 94], [-263.5, F + 1.0, 100], 1.5);
  }
  // --- west wing: corridor along the hall, three rooms ---
  { const [x0, x1, z0, z1] = SHELLS.west, top = 44.0;
    floor(x0, x1, z0, z1); ceiling(x0, x1, z0, z1, top);
    wall('x', x0, z0, z1, F, top, +1); wall('z', z0, x0, x1, F, top, +1); wall('z', z1, x0, x1, F, top, -1);
    wall('x', -294, z0, z1, F, top, 0, [69, 89, 109].map(a => ({ a, b: a + 2, top: 42.4 })), 'house', 0.2);
    wall('z', 80, x0, -294, F, top, 0, [], 'house', 0.2); wall('z', 100, x0, -294, F, top, 0, [], 'house', 0.2);
    for (let z = 62; z < 68; z += 1.2) box('metal', [x0 + 0.3, F, z], [x0 + 0.9, F + 2.0, z + 1.1]);                    // lockers
    box('metal', [-298.5, F, 84], [-296.5, F + 0.8, 86]); box('metal', [-300.5, F, 94], [-298.5, F + 0.8, 96]);       // desks
    box('crate', [-301.2, F, 102], [-299.8, F + 1.4, 103.4]); box('crate', [-297.5, F, 117.5], [-296, F + 1.1, 119]);   // store
    for (const z of [70, 90, 110]) { lamp(-298, top - 0.2, z); lamp(-292.3, top - 0.2, z); }
  }
  // --- east wing: control room (north), switch room (south) ---
  { const [x0, x1, z0, z1] = SHELLS.east, top = 44.0;
    floor(x0, x1, z0, z1); ceiling(x0, x1, z0, z1, top);
    wall('x', x1, z0, z1, F, top, -1, doorsOn('x', x1, z0, z1)); wall('z', z0, x0, x1, F, top, +1); wall('z', z1, x0, x1, F, top, -1);
    wall('z', 90, x0, x1, F, top, 0, [{ a: -247.6, b: -245.6, top: 42.4 }], 'house', 0.2);
    for (let x = x0 + 0.6; x < x1 - 1; x += 1.8) { box('metal', [x, F, z0 + 0.3], [x + 1.6, F + 1.0, z0 + 1.3]); G.screen.box([x + 0.2, F + 1.0, z0 + 0.4], [x + 1.4, F + 1.6, z0 + 0.55], 1); }
    box('metal', [-251.5, F, 74], [-249.3, F + 0.8, 75.2]);
    for (let z = 112; z < 119; z += 1.6) box('metal', [x0 + 0.3, F, z], [x0 + 1.1, F + 2.1, z + 1.4]);
    for (const z of [70, 82, 98, 112]) lamp(-246.6, top - 0.2, z);
  }
  // --- east hall: switchgear rows, transformers, a raised control room in the south-east corner ---
  { const [x0, x1, z0, z1, roof] = SHELLS.ehall;
    floor(x0, x1, z0, z1); ceiling(x0, x1, z0, z1, roof - 0.4);
    wall('x', x0, z0, z1, F, roof, +1, doorsOn('x', x0, z0, z1)); wall('x', x1, z0, z1, F, roof, -1); wall('z', z0, x0, x1, F, roof, +1); wall('z', z1, x0, x1, F, roof, -1, doorsOn('z', z1, x0, x1));
    for (const [za, xs] of [[104, [[-224, -212], [-206, -196]]], [113.5, [[-226, -214], [-208, -198]]], [121.5, [[-224, -206]]]]) for (const [a, b] of xs) { box('metal', [a, F, za], [b, F + 2.2, za + 0.8]); G.screen.box([a + 0.3, F + 1.3, za - 0.02], [b - 0.3, F + 1.5, za], 1); }
    for (const z of [99, 106]) { box('concrete', [-188, F, z], [-184, F + 3.5, z + 5], 1.5); G.red.box([-187.5, F + 3.5, z + 1], [-184.5, F + 3.9, z + 4], 1); }
    // control room: solid base, floor at MEZ, walls with a window band onto the hall, stairs up its west side
    const cx0 = -192, cz0 = 118, ctop = MEZ + 3.0;
    box('concrete', [cx0, F, cz0], [x1 - 0.02, MEZ, z1 - 0.02], 2);
    wall('z', cz0, cx0, x1, MEZ, ctop, 0, [{ a: cx0 + 1, b: x1 - 1, top: MEZ + 2.2, sill: MEZ + 1.0 }], 'house', 0.2);
    for (let x = cx0 + 1; x < x1 - 1; x += 3.2) box('house', [x, MEZ + 1.0, cz0 - 0.1], [x + 0.2, MEZ + 2.2, cz0 + 0.1]);
    wall('x', cx0, cz0, z1, MEZ, ctop, 0, [{ a: 124.3, b: 126.2, top: MEZ + 2.2 }], 'house', 0.2);
    ceiling(cx0, x1, cz0, z1, ctop);
    stairs(-194.5, -192.1, 118.5, 1, 16);
    box('concrete', [-194.5, MEZ - 0.3, 118.5 + 0.32 * 16], [-191.9, MEZ, 127.0], 1);   // landing (meets the room's floor)
    for (let x = cx0 + 1.5; x < x1 - 2; x += 2.6) { box('metal', [x, MEZ, z1 - 1.3], [x + 2.2, MEZ + 1.0, z1 - 0.3]); G.screen.box([x + 0.3, MEZ + 1.0, z1 - 0.6], [x + 1.9, MEZ + 1.6, z1 - 0.45], 1); }
    for (const z of [100, 112, 124]) for (const x of [-220, -205, -190]) lamp(x, roof - 1.0, z);
    lamp(-184, ctop - 0.2, 124);
  }
  // --- outside: steps out of the road cutting (in the road, rising to each retaining wall), cover, the landing zone ---
  for (const [z0, dir, base] of [[23.0, 1, 38.15], [15.5, -1, 38.15]]) for (let k = 0; k < 4; k++) { const za = z0 + dir * 0.5 * k, zb = za + dir * 0.5; box('concrete', [-207, base - 0.3, Math.min(za, zb)], [-201, base + 0.55 * (k + 1), Math.max(za, zb)], 1); }
  const gnd = (x, z) => { const g = world.ground(x, z, 60); return g === -Infinity ? F : g; }, cars = [];
  for (const [x, z, kind, yaw = 0] of L.cover) {
    const g = gnd(x, z), c = Math.cos(yaw), s = Math.sin(yaw), ext = (hx, hz) => [Math.abs(c) * hx + Math.abs(s) * hz, Math.abs(s) * hx + Math.abs(c) * hz];
    if (kind === 'crate') box('crate', [x - 0.55, g - 0.3, z - 0.45], [x + 0.55, g + 1.05, z + 0.45], 1.1);
    else if (kind === 'barrier') { G.concrete.obox([x, g + 0.15, z], [2.0, 0.3, 0.6], yaw, 1.5).obox([x, g + 0.575, z], [2.0, 0.55, 0.24], yaw, 1.5); const [ex, ez] = ext(1.0, 0.3); world.addBox([x - ex, g - 0.3, z - ez], [x + ex, g + 0.85, z + ez], 'concrete'); }
    else {   // a parked car from the car pack (drawn by the game from cars.glb), its length along the old box's x; collider: its bounding box
      const kind = CAR_ORDER[cars.length % CAR_ORDER.length], [l, w, h] = CAR_KINDS[kind];
      cars.push({ kind, pos: [x, g, z], yaw: yaw + PI / 2 });
      const [ex, ez] = ext(l / 2, w / 2); world.addBox([x - ex, g - 0.3, z - ez], [x + ex, g + h, z + ez], 'car');
    }
  }
  const lz = [L.lz[0], gnd(L.lz[0], L.lz[2]) + 0.03, L.lz[2]];
  G.lz.ring(lz, 3.6, 4.0, 40).box([lz[0] - 0.2, lz[1], lz[2] - 1.4], [lz[0] + 0.2, lz[1] + 0.01, lz[2] + 1.4], 1).box([lz[0] - 1.0, lz[1], lz[2] - 0.15], [lz[0] + 1.0, lz[1] + 0.01, lz[2] + 0.15], 1);

  // ---------- this run's charges and hostages ----------
  const r = rng(seed * 7919 + 13), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const charges = [], perZone = {};
  const takeC = s => { charges.push(s); perZone[s.zone] = (perZone[s.zone] || 0) + 1; };
  takeC(shuffle(L.chargeSlots.filter(s => s.zone === 'hall'))[0]); takeC(shuffle(L.chargeSlots.filter(s => s.zone === 'ehall'))[0]);
  for (const s of shuffle(L.chargeSlots)) { if (charges.length >= L.chargeCount) break; if (!charges.includes(s) && (perZone[s.zone] || 0) < 2) takeC(s); }
  const hostages = [], hz = new Set();
  for (const s of shuffle(L.hostageSlots)) { if (hostages.length >= L.hostageCount) break; if (!hz.has(s.zone)) { hostages.push(s); hz.add(s.zone); } }
  for (const s of charges) if (s.prop) { const [a, b, c, d, h] = s.prop, g = gnd((a + c) / 2, (b + d) / 2); box('metal', [a, g - 0.2, b], [c, g + h, d]); }
  // order charges along the route (start to finish) so the HUD lists them in the order you'll meet them
  const order = ['carpark', 'annex', 'hall', 'west', 'east', 'ehall']; charges.sort((p, q) => order.indexOf(p.zone) - order.indexOf(q.zone));

  // a terrorist guards each hostage
  const guards = hostages.map(h => ({ pos: [h.pos[0] + (h.zone === 'west' ? 2.2 : 1.8), h.pos[1], h.pos[2] + 1.6], yaw: h.yaw, model: 'thug' }));
  const place = p => p.length === 3 ? p.slice() : [p[0], gnd(p[0], p[1]), p[1]];
  const def = {
    time: L.time, lz,
    enemies: [...L.enemies, ...guards].map(e => ({ ...e, pos: place(e.pos), patrol: e.patrol && e.patrol.map(place) })),
    charges: charges.map(c => ({ pos: c.pos.slice(), yaw: c.yaw, zone: c.zone })),
    hostages: hostages.map(h => ({ pos: h.pos.slice(), yaw: h.yaw, zone: h.zone, path: wayOut(h.node, (x, z) => { const g = world.ground(x, z, F + 0.3); return g === -Infinity ? F : g; }) })),
  };
  const start = L.start.map(p => [p[0], gnd(p[0], p[2]), p[2]]);
  return { geo: G, def, start, startYaw: L.startYaw, floorY: F, cars };
}

// shortest way from a node to the landing zone over DAM.ways (positions with their floor height)
export function wayOut(from, gnd) {
  const W = DAM.ways, nodes = W.nodes, adj = {};
  for (const l of W.links.split(/\s+/).filter(Boolean)) { const [a, b] = l.split('-'); (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); }
  const d2 = (a, b) => Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
  const dist = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) {
    let u = null; for (const k of open) if (u === null || dist[k] < dist[u]) u = k; open.delete(u);
    if (u === 'LZ') break;
    for (const v of adj[u] || []) { const nd = dist[u] + d2(u, v); if (dist[v] === undefined || nd < dist[v]) { dist[v] = nd; prev[v] = u; open.add(v); } }
  }
  const path = []; for (let k = 'LZ'; k !== undefined; k = prev[k]) path.unshift(k);
  if (path[0] !== from) throw new Error('no way out from ' + from);
  return path.slice(1).map(k => { const n = nodes[k]; return [n[0], n.length > 2 ? n[2] : gnd(n[0], n[1]), n[1]]; });
}
