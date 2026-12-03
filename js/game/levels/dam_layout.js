// The dam map's building layout (shared by the game and tools/dam_build.py, which cuts the doorways into the model).
// World coordinates are the model's own, in metres: +Y up, the town and power plant stand on ground at y = 40.
// Measured from the model's wall planes.

export const FLOOR = 40.0;

// Footprints of the buildings you can go into: [x0, x1, z0, z1, roofY]. The height field is flat floor inside them and the
// game builds their walls as colliders along these lines (doors left open).
export const SHELLS = {
  annex: [-280.15, -252.25, 36.7, 55.68, 48.7],      // entrance block on the north side of the power plant
  hall: [-290.66, -252.25, 55.68, 120.03, 64.0],     // turbine hall
  west: [-301.78, -290.66, 60.89, 120.03, 58.9],     // west wing (offices)
  east: [-252.25, -241.04, 60.89, 120.03, 58.9],     // east wing (control room, switch room)
  ehall: [-230.0, -175.4, 95.3, 131.7, 62.5],        // east hall (switchgear)
};

// Doorways: a wall plane ('x' or 'z' = that coordinate is constant), its position, the span along the wall and the top.
// The build tool cuts these out of the model; the game leaves them open in the colliders.
export const DOORS = [
  { id: 'annexN', axis: 'z', at: 36.7, a: -263.6, b: -260.9, top: 42.7 },    // way in from the road
  { id: 'annexS', axis: 'z', at: 55.68, a: -268.0, b: -265.0, top: 43.0 },   // annex corridor into the turbine hall
  { id: 'westN', axis: 'x', at: -290.66, a: 68.9, b: 71.1, top: 42.6 },      // hall to the west wing corridor
  { id: 'westS', axis: 'x', at: -290.66, a: 108.9, b: 111.1, top: 42.6 },
  { id: 'eastN', axis: 'x', at: -252.25, a: 77.0, b: 79.6, top: 42.6 },      // hall to the east wing
  { id: 'eastS', axis: 'x', at: -252.25, a: 101.0, b: 103.6, top: 42.6 },
  { id: 'eastOut', axis: 'x', at: -241.04, a: 105.4, b: 108.0, top: 42.6 },  // east wing out to the yard
  { id: 'ehallW', axis: 'x', at: -230.0, a: 105.4, b: 108.0, top: 42.6 },    // into the east hall
  { id: 'ehallS', axis: 'z', at: 131.7, a: -204.0, b: -200.9, top: 42.7 },   // out of the east hall to the landing zone
];

// Breaches: everything in these boxes [x0, x1, z0, z1, topY] is cut out of the model between x0 and x1 (the terrorists' way in
// through the road's kerb barrier and the power plant's perimeter fence, where the steps out of the road cutting are).
export const BREACHES = [
  [-207.5, -200.5, -1.0, 3.0, 42.5],
  [-207.5, -200.5, 28.0, 32.5, 44.5],
];
