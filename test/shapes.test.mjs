import { World } from '../js/game/world.js';
const w = new World({ floorY: 0 }); const P = Math.PI;
// a round wall r 10..10.4 with a door at +z (angle pi/2, 0.2 rad wide), 3 m high
w.addRing([0, 0], 10, 10.4, 0, 3, [[P / 2 - 0.1, 0.2]]);
// a gallery floor at 3 m, r 8..10 with a gap at -x
w.addRing([0, 0], 8, 10, 2.8, 3, [[P - 0.2, 0.4]], 'floor', { solid: true });
// a turned wall along 45 deg
w.addObb([5, 5], [2, 0.1], -P / 4, 0, 3);
const a = []; const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } a.push(m); };
let p = [0, 0, 9.5]; p = w.move(p, 0, 2); ok(p[2] > 10.4, 'walks out through the doorway ' + p);
p = [3, 0, 9]; p = w.move(p, 0, 2); ok(Math.hypot(p[0], p[2]) < 10, 'the wall stops you away from the door ' + p);
ok(w.ground(0, 9, 3) === 3, 'stands on the gallery'); ok(w.ground(-9, 0, 3) === 0, 'not over the gap');
ok(w.ground(0, 9, 1) === 0, 'not from below');
ok(w.ray([0, 1.5, 0], [0, 0, 1], 30) === null || w.ray([0, 1.5, 0], [0, 0, 1], 30).t > 11, 'a shot goes out through the door');
const h = w.ray([0, 1.5, 0], [1, 0, 0], 30); ok(h && Math.abs(h.t - 10) < 0.06, 'a shot meets the wall at 10 m: ' + (h && h.t));
const h2 = w.ray([0, 1.5, 0], [Math.SQRT1_2, 0, Math.SQRT1_2], 30); ok(h2 && Math.abs(h2.t - (Math.hypot(5, 5) - 0.1)) < 0.05, 'and the turned wall: ' + (h2 && h2.t));
p = [3, 0, 4]; p = w.move(p, 2, 2); ok((p[0] - 5) + (p[2] - 5) < 0, 'the turned wall stops you ' + p);
const h3 = w.ray([0, 2, 9], [0, 1, 0], 5); ok(h3 && Math.abs(h3.t - 0.8) < 0.01, 'from under the gallery up into it');
console.log('world shapes ok:', a.length);
// the dojo range targets are person silhouettes: hits count on the figure only
{
  const { inSilhouette, Geo, SILHOUETTE } = await import('../js/game/geo.js');
  const { strict: A } = await import('node:assert');
  for (const [x, y] of [[0, 0.3], [0, 0.75], [0.2, 0.4], [0, 0.62], [-0.24, 0.05]]) A(inSilhouette(x, y), `on the figure ${x},${y}`);
  for (const [x, y] of [[0.2, 0.75], [-0.27, 0.58], [0, 0.9], [0.3, 0.2], [0, -0.01]]) A(!inSilhouette(x, y), `off the figure ${x},${y}`);
  const m = new Geo().silhouette(0.02).finish(); A(m.vertexCount > 100 && m.uv.length === m.vertexCount * 2, 'silhouette mesh with uv');
  A.equal(SILHOUETTE.w, 0.56); A.equal(SILHOUETTE.h, 0.85);
}
