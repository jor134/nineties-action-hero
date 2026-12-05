// The dojo: the training hall you start in. Tatami floor, shoji walls, a firing line with pop-up and moving targets,
// the hero on his pedestal and the Matrix terminal (the main menu) on the west wall.
import { Geo } from '../geo.js';

export const DOJO = {
  id: 'dojo', size: { x0: -8, x1: 8, z0: -26, z1: 6, h: 5 },
  start: [[0, 0, 2.5], [-1.2, 0, 3.2], [1.2, 0, 3.2]], startYaw: 0,
  menu: { pos: [-7.7, 1.75, 0.2], yaw: -Math.PI / 2, w: 3.2, h: 2.0 },          // faces +X (into the room)
  hero: { pos: [5.2, 0, -0.5], yaw: Math.PI / 2 + 0.5 },
  firingLine: -6.2,
  // pop-up targets [x, z]; the moving target runs along z = -15 between x0 and x1
  targets: [[-5, -11], [-2.2, -13], [0.6, -10.5], [3.4, -12.5], [-3.6, -18], [1.8, -19], [5, -17.5], [-0.8, -23]],
  mover: { z: -15.5, x0: -5.5, x1: 5.5, speed: 2.2 },
  sky: [0.02, 0.03, 0.02, 1],
  lights: [-4.5, 4.5].flatMap(x => [3, -3, -9, -15, -21].map(z => [x, 3.6, z])),   // indoor: the roof blocks the sun
};

export function buildDojo(world) {
  const S = DOJO.size, G = { tatami: new Geo(), wood: new Geo(), dark: new Geo(), shoji: new Geo(), red: new Geo(), sand: new Geo(), stone: new Geo() };
  // floor: tatami in the hall, dark boards on the range
  G.tatami.box([S.x0, -0.1, DOJO.firingLine + 0.6], [S.x1, 0, S.z1], 2, ['bottom']);
  G.wood.box([S.x0, -0.1, S.z0], [S.x1, 0, DOJO.firingLine + 0.6], 2.4, ['bottom']);
  G.sand.box([S.x0, 0, S.z0], [S.x1, 1.2, S.z0 + 1.2], 2);                       // sand berm behind the targets
  // walls: paper panels between dark posts
  for (const [x0, z0, x1, z1] of [[S.x0 - 0.2, S.z0, S.x0, S.z1], [S.x1, S.z0, S.x1 + 0.2, S.z1], [S.x0, S.z0 - 0.2, S.x1, S.z0], [S.x0, S.z1, S.x1, S.z1 + 0.2]]) {
    G.shoji.box([x0, 0, z0], [x1, S.h, z1], 1.8); world.addBox([x0, 0, z0], [x1, S.h, z1], 'wall');
  }
  for (let z = S.z0; z <= S.z1; z += 2) for (const x of [S.x0 + 0.05, S.x1 - 0.05]) G.dark.box([x - 0.12, 0, z - 0.12], [x + 0.12, S.h, z + 0.12], 1);
  for (let x = S.x0; x <= S.x1; x += 2) for (const z of [S.z0 + 0.05, S.z1 - 0.05]) G.dark.box([x - 0.12, 0, z - 0.12], [x + 0.12, S.h, z + 0.12], 1);
  for (const y of [0.9, 2.6]) {   // horizontal rails on the paper walls
    G.dark.box([S.x0, y, S.z0], [S.x0 + 0.08, y + 0.08, S.z1], 1).box([S.x1 - 0.08, y, S.z0], [S.x1, y + 0.08, S.z1], 1);
  }
  // ceiling beams and roof
  for (let z = S.z0; z <= S.z1; z += 3) G.dark.box([S.x0, S.h - 0.35, z - 0.15], [S.x1, S.h - 0.05, z + 0.15], 1);
  G.wood.box([S.x0 - 0.2, S.h, S.z0 - 0.2], [S.x1 + 0.2, S.h + 0.1, S.z1 + 0.2], 3);
  // firing line counter (you shoot over it)
  const fl = DOJO.firingLine;
  G.wood.box([S.x0, 0, fl - 0.3], [S.x1, 0.95, fl + 0.3], 1.2);
  world.addBox([S.x0, 0, fl - 0.3], [S.x1, 0.95, fl + 0.3], 'wood', { walk: false });
  for (let x = S.x0 + 4; x < S.x1; x += 4) G.dark.box([x - 0.05, 0.95, fl - 0.3], [x + 0.05, 2.2, fl - 0.2], 1);   // lane dividers
  // red banners on the back wall behind the hall
  for (const x of [-4.5, 4.5]) G.red.box([x - 0.6, 1.2, S.z1 - 0.12], [x + 0.6, 4.2, S.z1 - 0.08], 1);
  // hero pedestal
  const hp = DOJO.hero.pos; G.stone.cyl([hp[0], 0, hp[2]], 0.75, 0.25, 24); world.addBox([hp[0] - 0.7, 0, hp[2] - 0.7], [hp[0] + 0.7, 0.25, hp[2] + 0.7], 'stone');
  // the terminal frame around the menu screen
  const m = DOJO.menu; G.dark.box([S.x0, m.pos[1] - m.h / 2 - 0.12, m.pos[2] - m.w / 2 - 0.12], [S.x0 + 0.12, m.pos[1] + m.h / 2 + 0.12, m.pos[2] + m.w / 2 + 0.12], 1);
  G.dark.box([S.x0, 0, m.pos[2] - 0.6], [S.x0 + 0.5, 0.8, m.pos[2] + 0.6], 1);
  // practice dummies (wooden posts with arms) for fun
  const dummies = [];
  for (const [x, z] of [[-5.5, 3.5], [-5.5, -2]]) { dummies.push({ id: dummies.length, pos: [x, 0, z], alive: true }); G.wood.cyl([x, 0, z], 0.16, 1.7, 10); G.dark.box([x - 0.45, 1.2, z - 0.05], [x + 0.45, 1.28, z + 0.05], 1); world.addBox([x - 0.18, 0, z - 0.18], [x + 0.18, 1.7, z + 0.18], 'wood'); }
  return { geo: G, start: DOJO.start, startYaw: DOJO.startYaw, dummies };   // dummies: practice punches and kicks
}
