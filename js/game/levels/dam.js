// Mission 01: THE DAM. Terrorists hold the power plant and the dam above the canyon. They have rigged both with five charges,
// hold three engineers, and their paymaster - the businessman - is up in the last intake tower on the dam. One way through:
// from the car park through its north gate into the power plant by the east hall's south door, through the east hall, the
// yard, the east wing, the turbine hall (the west wing off it) and out of the entrance block toward the dam; then along the
// crest, tower by tower, to the businessman, and on to the chopper past the dam's east end.
import { Geo } from '../geo.js';
import { rng } from '../math.js';
import { FLOOR, PLANT0, DOORS0, PLANT_DZ, CREST, TOWERS, crestPt } from './dam_layout.js';

// parked cars: "Generic passenger car pack" by Comrade1280 (CC BY 4.0), as You Can't Hide uses it (models/cars.glb, one node per kind,
// nose toward +z, origin on the ground). Sizes in metres (length, width, height) from You Can't Hide's core/maps/cars.js.
export const CAR_KINDS = { compact: [3.26, 1.61, 1.32], coupe: [4.24, 1.88, 1.28], hatch: [3.96, 1.74, 1.35], minivan: [4.61, 1.87, 1.76], offroad: [3.94, 1.96, 1.57],
  pickup: [5.18, 2.07, 1.70], sedan: [4.36, 1.94, 1.34], sport: [3.91, 1.77, 1.04], suv: [4.61, 2.07, 1.73], wagon: [4.38, 1.95, 1.38] };
const CAR_ORDER = ['sedan', 'suv', 'hatch', 'wagon', 'pickup', 'compact', 'minivan', 'coupe', 'offroad', 'sport'];
const PI = Math.PI, E = -PI / 2, Wst = PI / 2, S = PI, N = 0;   // facing for people: east (+x), west, south (+z), north (-z)
const cE = PI / 2, cW = -PI / 2, cS = 0, cN = PI;              // facing for charges (their front is local +z)
const F = FLOOR, CAT = 45.0, MEZ = 44.0;                        // turbine hall catwalks, east hall control room floor

// a hand-to-hand boss's punch (mission.js MELEE's fields): longer reach, quicker, 20 damage and a shove back
export const BOSS_MELEE = { reach: 1.15, wind: 0.55, dmg: 20, cool: 1.2, push: 0.5 };

export const DAM = {
  id: 'dam', geoLight: 'assets/dam_geo.bin', title: 'MISSION 02: THE DAM', time: 1800, brief: 'KILL THE BUSINESSMAN ON THE DAM - DISARM 5 CHARGES - FREE 3 HOSTAGES',
  terrain: 'assets/dam.glb', height: 'assets/dam_height.bin',
  sky: [0.62, 0.72, 0.84, 1], fog: 0.0016, sun: { dir: [0.45, -0.8, 0.4], color: [1, 0.95, 0.85], intensity: 2.2 },
  start: [[-272, 0, -60], [-272, 0, -58.5], [-272, 0, -61.5]], startYaw: E,   // west end of the car park, facing east
  lz: [318, 0, -160],   // the chopper: past the dam's east end, on the far plateau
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
      cD: [-262.2, 48.2], lob: [-262.2, 42.5], aN: [-262.2, 34.6], yN: [-235.5, 96], yS: [-235.5, 37], pN: [-200, 34.6],   // out of the plant's north side, toward the dam
    },
    links: 'aOff-aOffD aOffD-cor cor-aS aS-hN hN-hE hN-hA hA-hB hB-hC hC-hD hE-hF hF-hG hG-hH hB-hF hC-hG hD-hH hB-hW1 hW1-wD1 wD1-wc1 wc1-wc2 wc2-wc3 ' +
      'hD-hW2 hW2-wc3 wc1-r1 wc2-r2 wc3-r3 hF-eNo eNo-eNi eNi-eC eC-eCtl eC-pdN pdN-pdS pdS-eS2 hG-eSo eSo-eSi eSi-eS2 eS2-eOut eOut-yard yard-ehW ehW-E1 ' +
      'E1-E2 E2-hs E2-E3 E3-E4 cr-crIn crIn-land land-stTop stTop-S0 S0-S1 S1-E3 ' +
      'cor-cD cD-lob lob-aN aN-pN yard-yN yN-yS yS-pN',
  },
  // terrorists (y: absolute when given, else the ground). Positions and patrol points are [x, z] or [x, y, z].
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
    { pos: [-254.4, CAT, 88], yaw: N, model: 'gunman', patrol: [[-254.4, CAT, 70], [-254.4, CAT, 110]] },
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
    // outside, south of the east hall
    { pos: [-196, 145], yaw: N, model: 'gunman' },
    // the field between the plant and the dam
    { pos: [-150, -135], yaw: N, model: 'gunman', patrol: [[-150, -135], [-125, -140]] },
  ],
  // cover outside: [x, z, kind, yaw]
  cover: [
    [-262, -55, 'car', 0.1], [-252, -63, 'car', 1.4], [-245, -45, 'car', -0.2], [-232, -66, 'car', 0.05], [-226, -52, 'barrier', 0], [-218, -74, 'car', 1.6],
    [-214, -56, 'crate', 0], [-196, -60, 'car', 0.2], [-190, -48, 'car', -1.5], [-180, -70, 'car', 0.1],
    [-256, 30, 'barrier', 0], [-236, 33, 'crate', 0], [-222, 30, 'barrier', 0.3], [-275, 30, 'crate', 0],
    [-236, 112, 'crate', 0], [-238, 100, 'barrier', PI / 2], [-208, 142, 'crate', 0], [-196, 150, 'barrier', 0],
  ],
};

// ---------- the plant moved north of the car park (dam_layout.js PLANT_DZ) ----------
// Its slots, terrorists, cover and ways above are written where it was designed (south of the road, z > 25); they move with it.
{
  const mv = p => p.length === 2 ? [p[0], p[1] + PLANT_DZ] : [p[0], p[1], p[2] + PLANT_DZ], zOf = p => p.length === 2 ? p[1] : p[2];
  DAM.chargeSlots = DAM.chargeSlots.map(c => c.zone === 'carpark' ? c : { ...c, pos: mv(c.pos) });
  DAM.hostageSlots = DAM.hostageSlots.map(h => ({ ...h, pos: mv(h.pos) }));
  DAM.enemies = DAM.enemies.map(e => zOf(e.pos) > 25 ? { ...e, pos: mv(e.pos), patrol: e.patrol && e.patrol.map(mv) } : e);
  DAM.cover = DAM.cover.map(c => c[1] > 25 ? [c[0], c[1] + PLANT_DZ, ...c.slice(2)] : c);
  for (const n of Object.values(DAM.ways.nodes)) n[1] += PLANT_DZ;
}

// ---------- the dam crest and its intake towers (dam_layout.js CREST, TOWERS) ----------
// Each of the first three towers holds a charge slot and a hostage slot, a terrorist inside and one at the door; the fourth is
// the businessman's (300 health, two bodyguards inside). Terrorists hold the crest's west end and patrol it; cars and barriers
// on the road are the cover. Freed hostages walk the crest back to its west end and across the field to the landing zone.
{
  const at = (t, r) => crestPt(t, CREST.r0 + r), ang = t => (t - 0.5) * 2 * CREST.th, P = (t, r) => { const p = at(t, r); return [+p[0].toFixed(2), +p[1].toFixed(2)]; };
  const W = DAM.ways, K = 20;
  DAM.mapLines = [{ pts: Array.from({ length: 41 }, (_, i) => P(i / 40, 5)), width: 10 }, { pts: [[-340, 19.2], [330, 19.2]], width: 11, color: 'rgba(160,130,80,0.8)' }];   // the crest and the road on the pause-menu map
  for (let i = 0; i <= K; i++) W.nodes['k' + i] = P(i / K, 5);
  W.nodes.LZ = [DAM.lz[0], DAM.lz[2]];
  W.links += ' ' + Array.from({ length: K }, (_, i) => `k${i}-k${i + 1}`).join(' ') + ` pN-k0 k${K}-LZ`;   // out of the plant along the crest to the chopper at its east end
  TOWERS.forEach((T, i) => {
    const [, , z0, z1] = T.box, dx = T.door, zone = T.id, kn = 'k' + Math.round(T.t * K);
    W.nodes[zone + 'i'] = [dx, z1 - 2.5]; W.nodes[zone + 'd'] = [dx, z1 + 1.6];
    W.links += ` ${zone}i-${zone}d ${zone}d-${kn}`;
    DAM.enemies.push({ pos: [dx + 2.4, F, z1 + 1.7], yaw: S, model: 'thug' });                        // at the door
    if (i < 3) {
      DAM.chargeSlots.push({ pos: [dx - 2.6, F + 1.2, z0 + 0.55], yaw: cS, zone });                  // on the north wall
      W.nodes[zone + 'h'] = [dx - 3.0, z0 + 5.0]; W.links += ` ${zone}h-${zone}i`;
      DAM.hostageSlots.push({ pos: [dx - 3.0, F, z0 + 5.0], yaw: S, zone, node: zone + 'h' });
      DAM.enemies.push({ pos: [dx + 0.4, F, z0 + 6.4], yaw: S, model: 'gunman' });
    } else {
      // the businessman: a hand-to-hand boss (no guns in his office: yours vanish when you step in, his never were), 600 health and
      // 300 more for each extra player; his two bodyguards wait outside the door now (they used to stand in the office with him)
      const [bx0, bx1] = T.box;
      DAM.enemies.push({ pos: [dx, F, z0 + 4.6], yaw: S, model: 'boss', hp: 600, hvt: true, hearing: 20,
        boss: { arena: { x0: bx0 + 0.3, x1: bx1 - 0.3, z0: z0 + 0.3, z1: z1 - 0.2, y0: F - 1, y1: F + 3 }, hp: 600, perPlayer: 300 }, melee: BOSS_MELEE });
      DAM.enemies.push({ pos: [dx - 1.8, F, z1 + 2.2], yaw: S, model: 'gunman', accuracy: 0.5 }, { pos: [dx + 1.8, F, z1 + 2.2], yaw: S, model: 'gunman', accuracy: 0.5 });
      DAM.enemies.push({ pos: [dx - 2.4, F, z1 + 1.7], yaw: S, model: 'gunman' });
    }
    DAM.cover.push([...P(T.t + 0.012, 8.0), 'crate', -ang(T.t)]);
  });
  const PT = (t, r) => { const p = P(t, r); return [p[0], F, p[1]]; };
  DAM.enemies.push(
    { pos: [...P(0.035, 3)], yaw: Wst, model: 'gunman' }, { pos: [...P(0.045, 7.5)], yaw: Wst, model: 'thug' },   // the checkpoint at the west end
    { pos: [...P(0.1, 5)], yaw: E, model: 'thug', patrol: [PT(0.1, 5), PT(0.2, 4), PT(0.3, 5)] },
    { pos: [...P(0.45, 5)], yaw: E, model: 'gunman', patrol: [PT(0.45, 5), PT(0.55, 5), PT(0.68, 5)] },
    { pos: [...P(0.74, 5)], yaw: E, model: 'thug', patrol: [PT(0.74, 5), PT(0.82, 4), PT(0.92, 5)] },
    { pos: [...P(0.97, 5)], yaw: Wst, model: 'gunman' },
  );
  for (const [t, r, kind] of [[0.03, 2.0, 'barrier'], [0.05, 8.0, 'barrier'], [0.12, 2.5, 'car'], [0.26, 7.2, 'car'], [0.36, 2.2, 'barrier'], [0.5, 2.6, 'car'], [0.62, 7.5, 'barrier'], [0.67, 7.0, 'car'], [0.86, 2.6, 'car'], [0.9, 7.6, 'barrier']])
    DAM.cover.push([...P(t, r), kind, -ang(t)]);
}

// ---------- building ----------
const doorsOn = (axis, at, a, b, extra = []) => [...DOORS0.filter(d => d.axis === axis && Math.abs(d.at - at) < 0.5 && d.b > a && d.a < b), ...extra];

// the mission menu's map (tools/map_preview.mjs -> static/assets/maps/dam.json): the areas by name, and the way through, start to
// the LZ (the ways the route test walks)
{
  const c = b => [(b[0] + b[1]) / 2, 0, (b[2] + b[3]) / 2], n = k => { const q = DAM.ways.nodes[k]; return [q[0], 0, q[1]]; };
  DAM.areas = [{ label: 'CAR PARK', pos: [-190, 0, -50] }, { label: 'EAST HALL', pos: [-168, 0, -121], align: 'left' }, { label: 'TURBINE HALL', pos: [-300, 0, -158], align: 'left' },
    { label: 'ANNEX', pos: [-266, 0, -205] }, ...TOWERS.map((T, i) => { const p = c(T.box); return { label: i === 3 ? 'T4 BOSS' : 'T' + (i + 1), pos: [p[0], 0, p[2] - 16] }; }), { label: 'DAM CREST', pos: (() => { const p = crestPt(0.5, CREST.r0 + 5); return [p[0], 0, p[1] + 30]; })() }];
  DAM.route = [DAM.start[0], [-240, 0, -58], [-202, 0, -60], [-202, 0, -88], [-202.4, 0, -101], ...['E4', 'E3', 'E2', 'E1', 'ehW', 'yard', 'eOut', 'eS2', 'pdS', 'pdN', 'eC', 'eNi', 'eNo', 'hF', 'hE', 'hN', 'aS', 'cor', 'cD', 'lob', 'aN', 'pN', ...Array.from({ length: 21 }, (_, i) => 'k' + i), 'LZ'].map(n)];
}
export function buildDam(world, seed = 1) {
  PR = rng(4242);
  const L = DAM, G = { loose: new Geo(), house: new Geo(), concrete: new Geo(), floor: new Geo(), roof: new Geo(), metal: new Geo(), screen: new Geo(), crate: new Geo(), rail: new Geo(), trim: new Geo(), lz: new Geo(), red: new Geo(), lamp: new Geo(), dark: new Geo(), yellow: new Geo(), blue: new Geo(), green: new Geo(), orange: new Geo(), wood: new Geo() };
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

  // the plant, built where it was designed and then moved PLANT_DZ north (geometry and colliders added from here on)
  const SHELLS = PLANT0, gmark = Object.fromEntries(Object.entries(G).map(([k, g]) => [k, g.p.length])), bmark = world.boxes.length;
  // --- entrance block (annex) ---
  { const [x0, x1, z0, z1] = SHELLS.annex, top = 44.0;
    floor(x0, x1, z0, z1); ceiling(x0, x1, z0, z1, top);
    wall('z', z0, x0, x1, F, top, +1, doorsOn('z', z0, x0, x1)); wall('x', x0, z0, z1, F, top, +1, doorsOn('x', x0, z0, z1)); wall('x', x1, z0, z1, F, top, -1);
    wall('z', 46, x0, x1, F, top, 0, [{ a: -263.6, b: -260.9, top: 42.6 }], 'house', 0.2);       // lobby | corridor
    wall('x', -270, 46, z1, F, top, 0, [{ a: 49, b: 51, top: 42.4 }], 'house', 0.2);              // office
    wall('x', -258, 46, z1, F, top, 0, [{ a: 49, b: 51, top: 42.4 }], 'house', 0.2);              // store room
    box('metal', [-272, F, 40.6], [-267.5, F + 1.1, 41.6]);                                       // reception desk
    box('crate', [-256, F, 38.5], [-254.8, F + 1.1, 39.6]);
    box('metal', [-279.5, F, 52.5], [-277, F + 0.8, 54.5]); box('crate', [-256, F, 53.5], [-253, F + 1.5, 55.2]);
    for (const x of [-275, -265, -258]) lamp(x, top - 0.2, 41);
  }
  // --- vents: a sheet-metal duct 2.6 m out from the wall, 1 m wide inside and 0.9 m high: standing, you can't get in; crouched
  // (John Mcellans) you crawl through to the opening in the wall (DOORS0 vent entries)
  for (const v of DOORS0.filter(d => d.vent)) {
    const x0 = v.vent < 0 ? v.at - 0.32 - 2.6 : v.at + 0.32, x1 = x0 + 2.6, za = v.a - 0.08, zb = v.b + 0.08, top = v.top;
    box('metal', [x0, F, za], [x1, top + 0.08, v.a], 1); box('metal', [x0, F, v.b], [x1, top + 0.08, zb], 1);   // sides
    box('metal', [x0, top, za], [x1, top + 0.08, zb], 1, { walk: false });                                      // roof
    G.dark.box([v.vent < 0 ? x0 + 0.02 : x1 - 0.06, F + 0.02, v.a + 0.02], [v.vent < 0 ? x0 + 0.06 : x1 - 0.02, top - 0.02, v.a + 0.08], 1);   // the opening's frame
    G.dark.box([v.vent < 0 ? x0 + 0.02 : x1 - 0.06, F + 0.02, v.b - 0.08], [v.vent < 0 ? x0 + 0.06 : x1 - 0.02, top - 0.02, v.b - 0.02], 1);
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
    wall('x', x0, z0, z1, F, roof, +1, doorsOn('x', x0, z0, z1)); wall('x', x1, z0, z1, F, roof, -1, doorsOn('x', x1, z0, z1)); wall('z', z0, x0, x1, F, roof, +1); wall('z', z1, x0, x1, F, roof, -1, doorsOn('z', z1, x0, x1));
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
  furnish(G, box, world, wall, lamp, ceiling, floor, 'plant');
  for (const [k, g] of Object.entries(G)) for (let i = gmark[k] + 2; i < g.p.length; i += 3) g.p[i] += PLANT_DZ;
  { const seen = new Set(); for (const bx of world.boxes.slice(bmark)) for (const v of [bx.min, bx.max]) if (!seen.has(v)) { seen.add(v); v[2] += PLANT_DZ; } }
  furnish(G, box, world, wall, lamp, ceiling, floor, 'towers');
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
  for (const s of shuffle(L.chargeSlots.filter(s => s.zone.startsWith('tower'))).slice(0, 2)) takeC(s);   // two up on the dam
  for (const s of shuffle(L.chargeSlots)) { if (charges.length >= L.chargeCount) break; if (!charges.includes(s) && (perZone[s.zone] || 0) < 2) takeC(s); }
  const hostages = [], hz = new Set();
  { const s = shuffle(L.hostageSlots.filter(s => s.zone.startsWith('tower')))[0]; if (s) { hostages.push(s); hz.add(s.zone); } }   // one up on the dam
  for (const s of shuffle(L.hostageSlots)) { if (hostages.length >= L.hostageCount) break; if (!hz.has(s.zone)) { hostages.push(s); hz.add(s.zone); } }
  for (const s of charges) if (s.prop) { const [a, b, c, d, h] = s.prop, g = gnd((a + c) / 2, (b + d) / 2); G.loose.box([a, g - 0.2, b], [c, g + h, d], 1); world.addBox([a, g - 0.2, b], [c, g + h, d], 'metal', {}); }   // (its own kind: not in the baked light, it changes with the seed)
  // order charges along the route (start to finish) so the HUD lists them in the order you'll meet them
  const order = ['carpark', 'ehall', 'east', 'hall', 'west', 'annex', 'tower1', 'tower2', 'tower3'];   // the way you meet them: in at the east hall, out of the entrance block, along the dam charges.sort((p, q) => order.indexOf(p.zone) - order.indexOf(q.zone));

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
export function wayOut(from, gnd, W = DAM.ways) {
  const nodes = W.nodes, adj = {};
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

// ---------- furnishing: storage and plant machinery in the big halls, the intake towers' rooms ----------
// Everything at floor level is cover (solid, stops bullets); pipes and trays overhead are only drawn. Placed clear of the routes
// in DAM.ways, the patrols and the charge and hostage slots.
let PR = rng(4242);   // the same crates for every player, every time: started again for each build (28 Dec: it ran on from the last visit, so two players could have different crates)
function furnish(G, box, world, wall, lamp, ceiling, floor, part) {
  const F_ = FLOOR, solid = (min, max) => world.addBox(min, max, 'prop', { walk: false });
  // pallet racking: uprights every 2.7 m along its length, orange beams at each level, a pallet of boxes on most bays
  const rack = (x0, x1, z0, z1, levels = 3, lh = 1.45) => {
    const alongX = x1 - x0 > z1 - z0, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, d0 = alongX ? z0 : x0, d1 = alongX ? z1 : x1;
    const P = (a, d) => alongX ? [a, d] : [d, a], n = Math.max(1, Math.round((a1 - a0) / 2.7)), bay = (a1 - a0) / n, top = F_ + levels * lh + 0.1;
    const bx = (g, aA, aB, dA, dB, y0, y1) => { const [xa, za] = P(aA, dA), [xb, zb] = P(aB, dB); G[g].box([Math.min(xa, xb), y0, Math.min(za, zb)], [Math.max(xa, xb), y1, Math.max(za, zb)], 1); };
    for (let k = 0; k <= n; k++) { const a = a0 + k * bay; for (const d of [d0, d1 - 0.08]) bx('blue', a - 0.04, a + 0.04, d, d + 0.08, F_, top); }
    for (let l = 0; l < levels; l++) {
      const y = F_ + 0.15 + l * lh;
      for (const d of [d0, d1 - 0.1]) bx('orange', a0, a1, d, d + 0.1, y, y + 0.12);
      bx('wood', a0 + 0.05, a1 - 0.05, d0 + 0.1, d1 - 0.1, y + 0.12, y + 0.16);
      for (let k = 0; k < n; k++) { if (PR() < 0.18) continue; const aA = a0 + k * bay + 0.15, aB = aA + bay - 0.3, h = 0.6 + PR() * 0.6; bx(PR() < 0.5 ? 'crate' : 'wood', aA, aB, d0 + 0.15, d1 - 0.15, y + 0.16, y + 0.16 + Math.min(h, lh - 0.3)); }
    }
    solid([x0, F_, z0], [x1, top, z1]);
  };
  const pallet = (x, z, w = 1.2, d = 1.0, h = 1.1) => {   // a pallet with a stack of boxes, shrink-wrapped
    G.wood.box([x - w / 2, F_, z - d / 2], [x + w / 2, F_ + 0.14, z + d / 2], 1);
    G.crate.box([x - w / 2 + 0.05, F_ + 0.14, z - d / 2 + 0.05], [x + w / 2 - 0.05, F_ + h, z + d / 2 - 0.05], 1);
    solid([x - w / 2, F_, z - d / 2], [x + w / 2, F_ + h, z + d / 2]);
  };
  const drums = (x0, z0, nx, nz) => {   // oil drums in a block
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = [x0 + 0.3 + i * 0.65, F_, z0 + 0.3 + j * 0.65]; G.blue.cyl(c, 0.29, 0.88, 10); G.metal.cyl([c[0], F_ + 0.88, c[2]], 0.27, 0.02, 10); }
    solid([x0, F_, z0], [x0 + nx * 0.65, F_ + 0.9, z0 + nz * 0.65]);
  };
  const forklift = (x, z, alongX = true, dir = 1) => {   // body, cab cage, mast and forks; facing +/- its long axis
    const B = (g, a0, a1, y0, y1, w0, w1) => { const [p, q] = alongX ? [[x + a0 * dir, z + w0], [x + a1 * dir, z + w1]] : [[x + w0, z + a0 * dir], [x + w1, z + a1 * dir]]; G[g].box([Math.min(p[0], q[0]), F_ + y0, Math.min(p[1], q[1])], [Math.max(p[0], q[0]), F_ + y1, Math.max(p[1], q[1])], 1); };
    B('yellow', -1.1, 0.9, 0.25, 1.15, -0.55, 0.55); B('dark', -1.25, -0.85, 0.25, 1.3, -0.5, 0.5);                 // body, counterweight
    for (const w of [-0.55, 0.45]) for (const a of [-0.8, 0.55]) B('dark', a - 0.25, a + 0.25, 0, 0.5, w, w + 0.1);  // wheels
    for (const w of [-0.5, 0.45]) { B('dark', -0.4, -0.35, 1.15, 2.2, w, w + 0.05); B('dark', 0.35, 0.4, 1.15, 2.2, w, w + 0.05); }   // cab posts
    B('dark', -0.4, 0.4, 2.2, 2.26, -0.5, 0.5);                                                                      // roof guard
    for (const w of [-0.45, 0.35]) B('metal', 0.95, 1.05, 0.05, 2.6, w, w + 0.1);                                    // mast
    for (const w of [-0.4, 0.25]) B('metal', 1.05, 2.15, 0.08, 0.14, w, w + 0.15);                                   // forks
    const [p, q] = alongX ? [[x - 1.3 * dir, z - 0.6], [x + 2.2 * dir, z + 0.6]] : [[x - 0.6, z - 1.3 * dir], [x + 0.6, z + 2.2 * dir]];
    solid([Math.min(p[0], q[0]), F_, Math.min(p[1], q[1])], [Math.max(p[0], q[0]), F_ + 2.3, Math.max(p[1], q[1])]);
  };
  // a horizontal pipe along x or z: an 8-sided tube (drawn only)
  const pipe = (g, axis, a, b, y, c, r) => {
    const pt = (u, ang) => { const dy = Math.sin(ang) * r, dc = Math.cos(ang) * r; return axis === 'x' ? [u, y + dy, c + dc] : [c + dc, y + dy, u]; };
    for (let k = 0; k < 8; k++) {
      const t0 = k / 8 * Math.PI * 2, t1 = (k + 1) / 8 * Math.PI * 2, q = [pt(a, t0), pt(b, t0), pt(b, t1), pt(a, t1)];
      const m = (t0 + t1) / 2, out = axis === 'x' ? [0, Math.sin(m), Math.cos(m)] : [Math.cos(m), Math.sin(m), 0];
      const e1 = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], e2 = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) q.reverse();
      G[g].quad(q[0], q[1], q[2], q[3], 1);
    }
    for (let u = Math.min(a, b) + 0.6; u < Math.max(a, b); u += 6) { const p0 = pt(u, 0); G.dark.box(axis === 'x' ? [u - 0.06, y - r - 0.03, c - r - 0.03] : [c - r - 0.03, y - r - 0.03, u - 0.06], axis === 'x' ? [u + 0.06, y + r + 0.03, c + r + 0.03] : [c + r + 0.03, y + r + 0.03, u + 0.06], 1); void p0; }   // flanges
  };
  const riser = (x, z, y0, y1, r = 0.18, g = 'metal') => G[g].cyl([x, y0, z], r, y1 - y0, 8);
  const valve = (x, y, z) => { G.red.cyl([x, y, z], 0.22, 0.05, 10); G.dark.box([x - 0.03, y - 0.15, z - 0.03], [x + 0.03, y + 0.05, z + 0.03], 1); };
  const pumpSkid = (x0, z0, alongX = false) => {   // concrete base, a green pump, its motor, pipes in and out, a valve
    const [w, d] = alongX ? [4, 2.2] : [2.2, 4], x1 = x0 + w, z1 = z0 + d, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    G.concrete.box([x0, F_, z0], [x1, F_ + 0.3, z1], 1);
    if (alongX) { G.green.box([x0 + 0.3, F_ + 0.3, cz - 0.5], [cx, F_ + 1.3, cz + 0.5], 1); G.green.box([cx + 0.1, F_ + 0.3, cz - 0.4], [x1 - 0.3, F_ + 1.1, cz + 0.4], 1); pipe('metal', 'x', x0, x0 + 0.6, F_ + 0.9, cz, 0.2); riser(x0 + 0.5, cz, F_ + 1.1, F_ + 2.6, 0.18); valve(x0 + 0.5, F_ + 2.0, cz + 0.25); }
    else { G.green.box([cx - 0.5, F_ + 0.3, z0 + 0.3], [cx + 0.5, F_ + 1.3, cz], 1); G.green.box([cx - 0.4, F_ + 0.3, cz + 0.1], [cx + 0.4, F_ + 1.1, z1 - 0.3], 1); pipe('metal', 'z', z0, z0 + 0.6, F_ + 0.9, cx, 0.2); riser(cx, z0 + 0.5, F_ + 1.1, F_ + 2.6, 0.18); valve(cx + 0.25, F_ + 2.0, z0 + 0.5); }
    solid([x0, F_, z0], [x1, F_ + 1.35, z1]);
  };
  const cabinets = (x0, x1, z0, z1, h = 2.1) => {   // electrical cabinets in a row, lit panel strips
    G.metal.box([x0, F_, z0], [x1, F_ + h, z1], 1); const alongX = x1 - x0 > z1 - z0;
    for (let u = (alongX ? x0 : z0) + 0.3; u < (alongX ? x1 : z1) - 0.4; u += 0.9) {
      if (alongX) G.screen.box([u, F_ + 1.5, z1], [u + 0.5, F_ + 1.6, z1 + 0.02], 1); else G.screen.box([x0 - 0.02, F_ + 1.5, u], [x0, F_ + 1.6, u + 0.5], 1);
    }
    solid([x0, F_, z0], [x1, F_ + h, z1]);
  };
  const tray = (axis, a, b, y, c) => G.metal.box(axis === 'x' ? [a, y, c - 0.3] : [c - 0.3, y, a], axis === 'x' ? [b, y + 0.1, c + 0.3] : [c + 0.3, y + 0.1, b], 1);   // cable tray overhead

  if (part === 'plant') {
  // --- turbine hall [x -290.66 .. -252.25, z 55.68 .. 120.03] ---
  rack(-290.35, -289.15, 76.5, 92.0); rack(-290.35, -289.15, 94.0, 106.0);          // racking along the west wall, under the catwalk
  rack(-285.6, -284.4, 80.5, 92.0); rack(-285.6, -284.4, 94.5, 103.0);              // and a second row: an aisle between them
  pallet(-287.3, 93.2, 1.0, 1.2, 0.9);
  drums(-290.2, 56.4, 4, 3);                                                      // oil drums in the north-west corner
  forklift(-273.0, 117.6, true, 1); pallet(-268.6, 118.4); pallet(-277.6, 118.6, 1.0, 1.2, 0.8);
  pumpSkid(-255.9, 83.0); pumpSkid(-255.9, 92.4);                                  // cooling-water pumps between the east doors
  for (const y of [F_ + 1.2, F_ + 2.0]) pipe('green', 'z', 81.0, 99.5, y, -252.6, 0.16);   // their manifold on the wall
  for (const z of [81.4, 99.0]) riser(-252.6, z, F_, F_ + 6.5, 0.16, 'green');
  cabinets(-253.3, -252.45, 61.5, 74.5);                                            // switch cabinets in the north-east corner
  for (const [x, w] of [[-289.8, 1], [-253.1, -1]]) { pipe('metal', 'z', 56.5, 119.5, 50.0, x, 0.4); pipe('red', 'z', 56.5, 119.5, 51.2, x + w * 0.1, 0.25); }   // big pipes high on both long walls
  for (const z of [66, 84, 102]) { riser(-271.5, z + 3.2, F_ + 4.4, 50.0, 0.25); pipe('metal', 'x', -289.4, -271.5, 50.0, z + 3.2, 0.25); }   // each generator's pipe up to the west main
  for (const x of [-283.0, -259.0]) tray('z', 57, 119, 47.5, x);
  // --- east hall [x -230 .. -175.4, z 95.3 .. 131.7] ---
  rack(-229.75, -228.55, 110.0, 122.5);                                             // racking along the west wall
  pallet(-219.6, 97.2); pallet(-215.4, 97.0, 1.2, 1.0, 1.4); pallet(-206.0, 97.6, 1.0, 1.2, 0.9); pallet(-192.6, 97.4);
  forklift(-200.2, 98.6, true, -1);
  pumpSkid(-183.5, 112.4, true); pumpSkid(-179.0, 112.4, true);                      // pumps by the transformers
  drums(-222.0, 129.2, 6, 3);
  for (const [z, w] of [[95.8, 1], [131.2, -1]]) { pipe('metal', 'x', -229.5, -176.0, 50.0, z, 0.35); pipe('green', 'x', -229.5, -176.0, 51.0, z + w * 0.05, 0.2); }
  for (const z of [104.4, 113.9]) tray('x', -226, -196, 45.0, z);
  return; }
  // --- the intake towers: a pump room each at crest level (shaft hatch, pump, control panel), lit, door onto the crest ---
  for (const T of TOWERS) {
    const [x0, x1, z0, z1, roof] = T.box, top = F_ + 4.8, dx = T.door;
    floor(x0, x1, z0, z1); ceiling(x0, x1, z0, z1, top);
    wall('z', z1, x0, x1, F_, top, -1, [{ a: dx - 1.3, b: dx + 1.3, top: 42.6 }]); wall('z', z0, x0, x1, F_, top, +1); wall('x', x0, z0, z1, F_, top, +1); wall('x', x1, z0, z1, F_, top, -1);
    G.metal.box([dx + 1.2, F_, z0 + 1.0], [dx + 3.8, F_ + 0.06, z0 + 3.6], 1);                 // shaft hatch
    G.green.box([dx + 1.6, F_ + 0.06, z0 + 1.6], [dx + 3.4, F_ + 1.2, z0 + 3.0], 1); riser(dx + 2.5, z0 + 2.3, F_ + 1.2, top, 0.3);
    valve(dx + 2.5, F_ + 1.8, z0 + 2.65); solid([dx + 1.2, F_, z0 + 1.0], [dx + 3.8, F_ + 1.3, z0 + 3.6]);
    cabinets(x1 - 0.85, x1 - 0.05, z0 + 4.2, z0 + 7.4);
    pipe('metal', 'x', x0 + 0.3, x1 - 0.3, top - 0.6, z0 + 0.5, 0.2); tray('x', x0 + 0.5, x1 - 0.5, top - 0.3, z0 + 6.0);
    pallet(x0 + 1.0, z1 - 1.2, 1.0, 1.0, 0.9);
    lamp(dx - 1.5, top - 0.2, z0 + 4.5);
  }
}
