// The dam map's building layout (shared by the game and tools/dam_build.py, which cuts the doorways into the model).
// World coordinates are the model's own, in metres: +Y up, the town and power plant stand on ground at y = 40.
// Measured from the model's wall planes.

export const FLOOR = 40.0;

// Footprints of the buildings you can go into: [x0, x1, z0, z1, roofY]. The height field is flat floor inside them and the
// game builds their walls as colliders along these lines (doors left open).
// The power plant was designed south of the road (these 'designed' numbers, also used throughout levels/dam.js and
// tools/dam_make.py); it now stands north of the car park, on the way to the dam: everything of it is moved PLANT_DZ metres
// along z (north). You go in through the east hall's south door from the car park and out of the entrance block's north
// door toward the dam.
export const PLANT_DZ = -235.0;
export const PLANT0 = {
  annex: [-280.15, -252.25, 36.7, 55.68, 48.7],      // entrance block (its door faces the dam)
  hall: [-290.66, -252.25, 55.68, 120.03, 64.0],     // turbine hall
  west: [-301.78, -290.66, 60.89, 120.03, 58.9],     // west wing (offices)
  east: [-252.25, -241.04, 60.89, 120.03, 58.9],     // east wing (control room, switch room)
  ehall: [-230.0, -175.4, 95.3, 131.7, 62.5],        // east hall (switchgear; its south door faces the car park)
};
export const SHELLS = Object.fromEntries(Object.entries(PLANT0).map(([k, [x0, x1, z0, z1, y]]) => [k, [x0, x1, z0 + PLANT_DZ, z1 + PLANT_DZ, y]]));

// The dam: an arch across the canyon (centre cx, cz downstream; the crest road runs between radius r0 and r0 + 10, at plateau level y
// so it joins the plateau at its west end), parapets either side, four intake towers on its upstream (north) edge. Arc parameter t
// 0..1 runs west to east. Shared with tools/dam_make.py (the model) so the towers you enter are where the model has them.
const CRX = 105.0, CRZ = 60.0, CR0 = 320.0;
const CTH = Math.asin((400 / 2 + 12) / CR0);
export const CREST = { cx: CRX, cz: CRZ, r0: CR0, r1: CR0 + 10, th: CTH, y: FLOOR };
export const crestPt = (t, r = CR0 + 5) => { const a = (t - 0.5) * 2 * CTH; return [CRX + r * Math.sin(a), CRZ - r * Math.cos(a)]; };
const edgeZ = (x, r) => CRZ - Math.sqrt(r * r - (x - CRX) ** 2);
// intake towers, 10 x 9 m, roof 9 m over the crest, standing in the reservoir against the crest's north edge: the middle of the south
// face 1 m into the crest road (the door there opens onto it), the rest in the water
export const TOWERS = [0.2, 0.4, 0.6, 0.8].map((t, i) => {
  const xc = crestPt(t, CR0 + 14)[0], z1 = edgeZ(xc, CR0 + 10) + 1.0;
  return { id: 'tower' + (i + 1), t, box: [+(xc - 5).toFixed(2), +(xc + 5).toFixed(2), +(z1 - 9).toFixed(2), +z1.toFixed(2), FLOOR + 9], door: +xc.toFixed(2) };
});
for (const T of TOWERS) SHELLS[T.id] = T.box;

// Doorways: a wall plane ('x' or 'z' = that coordinate is constant), its position, the span along the wall and the top.
// The build tool cuts these out of the model; the game leaves them open in the colliders.
export const DOORS0 = [
  { id: 'annexN', axis: 'z', at: 36.7, a: -263.6, b: -260.9, top: 42.7 },    // way in from the road
  { id: 'annexS', axis: 'z', at: 55.68, a: -268.0, b: -265.0, top: 43.0 },   // annex corridor into the turbine hall
  { id: 'westN', axis: 'x', at: -290.66, a: 68.9, b: 71.1, top: 42.6 },      // hall to the west wing corridor
  { id: 'westS', axis: 'x', at: -290.66, a: 108.9, b: 111.1, top: 42.6 },
  { id: 'eastN', axis: 'x', at: -252.25, a: 77.0, b: 79.6, top: 42.6 },      // hall to the east wing
  { id: 'eastS', axis: 'x', at: -252.25, a: 101.0, b: 103.6, top: 42.6 },
  { id: 'eastOut', axis: 'x', at: -241.04, a: 105.4, b: 108.0, top: 42.6 },  // east wing out to the yard
  { id: 'ehallW', axis: 'x', at: -230.0, a: 105.4, b: 108.0, top: 42.6 },    // into the east hall
  { id: 'ehallS', axis: 'z', at: 131.7, a: -204.0, b: -200.9, top: 42.7 },   // the east hall's south door: the way in from the car park
  // vents (vent: a duct outside): 1 m wide, 0.9 m high - only John Mcellans, crouched, fits through (levels/dam.js builds the ducts)
  { id: 'ventAnnex', axis: 'x', at: -280.15, a: 41.5, b: 42.5, top: 40.9, vent: -1 },   // into the entrance lobby from the west
  { id: 'ventEhall', axis: 'x', at: -175.4, a: 105.0, b: 106.0, top: 40.9, vent: 1 },     // into the east hall from the field to its east
];
export const DOORS = [
  ...DOORS0.map(d => d.axis === 'z' ? { ...d, at: d.at + PLANT_DZ } : { ...d, a: d.a + PLANT_DZ, b: d.b + PLANT_DZ }),
  ...TOWERS.map(T => ({ id: T.id, axis: 'z', at: T.box[3], a: T.door - 1.3, b: T.door + 1.3, top: 42.6 })),   // each tower onto the crest
];

// Breaches: everything in these boxes [x0, x1, z0, z1, topY] is cut out of the model between x0 and x1 (the terrorists' way in
// through the road's kerb barrier and the power plant's perimeter fence, where the steps out of the road cutting are).
export const BREACHES = [
  [-207.5, -200.5, -1.0, 3.0, 42.5],
  [-207.5, -200.5, 28.0, 32.5, 44.5],
];
