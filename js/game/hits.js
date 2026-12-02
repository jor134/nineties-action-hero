// Hit boxes for people (made of spheres and capsules around where the posed model is) and ray tests against them.
import { sub, dot, addScaled, forward } from './math.js';

export function raySphere(o, d, c, r) {
  const m = sub(o, c), b = dot(m, d), cc = dot(m, m) - r * r; if (cc > 0 && b > 0) return null;
  const disc = b * b - cc; if (disc < 0) return null; const t = -b - Math.sqrt(disc); return t < 0 ? 0 : t;
}
// capsule = segment a-b with radius r
export function rayCapsule(o, d, a, b, r) {
  const ba = sub(b, a), oa = sub(o, a), baba = dot(ba, ba), bard = dot(ba, d), baoa = dot(ba, oa), rdoa = dot(d, oa), oaoa = dot(oa, oa);
  const A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba, h = B * B - A * C;
  if (h >= 0 && A > 1e-9) { const t = (-B - Math.sqrt(h)) / A, y = baoa + t * bard; if (y > 0 && y < baba && t >= 0) return t; }
  const t1 = raySphere(o, d, a, r), t2 = raySphere(o, d, b, r);
  return t1 === null ? t2 : t2 === null ? t1 : Math.min(t1, t2);
}
// pose: 'stand' | 'kneel'. Returns [{part, t}] nearest hit or null
export function hitPerson(o, d, pos, yaw, pose = 'stand', maxT = 200) {
  const f = forward(yaw), up = (y, fw = 0) => addScaled([pos[0], pos[1] + y, pos[2]], f, fw);
  const parts = pose === 'kneel'
    ? [['head', 'sphere', up(1.12, 0.02), 0.13], ['body', 'cap', up(0.55), up(0.95), 0.22], ['limb', 'cap', up(0.1, -0.25), up(0.45, 0.05), 0.15]]
    : [['head', 'sphere', up(1.64, 0.03), 0.125], ['body', 'cap', up(1.0), up(1.42), 0.22], ['limb', 'cap', up(0.12), up(0.92), 0.17]];
  let best = null;
  for (const p of parts) {
    const t = p[1] === 'sphere' ? raySphere(o, d, p[2], p[3]) : rayCapsule(o, d, p[2], p[3], p[4]);
    if (t !== null && t <= maxT && (!best || t < best.t)) best = { part: p[0], t };
  }
  return best;
}
