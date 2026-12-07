// Small vector / quaternion helpers on plain arrays (no dependencies, so the game logic also runs in Node tests).
// Conventions: Y up, right-handed, "forward" is -Z (same as Wonderland Engine's cameras).
// A yaw of θ turns -Z towards -X: forward(θ) = (-sin θ, 0, -cos θ).

export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
export const add = (a, b, o = [0, 0, 0]) => { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; };
export const sub = (a, b, o = [0, 0, 0]) => { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; };
export const scale = (a, s, o = [0, 0, 0]) => { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; };
export const addScaled = (a, b, s, o = [0, 0, 0]) => { o[0] = a[0] + b[0] * s; o[1] = a[1] + b[1] * s; o[2] = a[2] + b[2] * s; return o; };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b, o = [0, 0, 0]) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const distXZ = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const norm = (a, o = [0, 0, 0]) => { const l = len(a) || 1; return scale(a, 1 / l, o); };
export const lerp = (a, b, t, o = [0, 0, 0]) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; return o; };
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const copy = (a, o = [0, 0, 0]) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; };

export const forward = yaw => [-Math.sin(yaw), 0, -Math.cos(yaw)];
export const right = yaw => [Math.cos(yaw), 0, -Math.sin(yaw)];
export const yawOf = dir => Math.atan2(-dir[0], -dir[2]);                 // inverse of forward()
export const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// quaternions [x, y, z, w]
export const qid = () => [0, 0, 0, 1];
export const qyaw = (yaw, o = [0, 0, 0, 1]) => { o[0] = 0; o[1] = Math.sin(yaw / 2); o[2] = 0; o[3] = Math.cos(yaw / 2); return o; };
export const qaxis = (ax, ang, o = [0, 0, 0, 1]) => { const s = Math.sin(ang / 2), l = len(ax) || 1; o[0] = ax[0] / l * s; o[1] = ax[1] / l * s; o[2] = ax[2] / l * s; o[3] = Math.cos(ang / 2); return o; };
export const qmul = (a, b, o = [0, 0, 0, 1]) => {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3];
  o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx;
  o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o;
};
export const qconj = (q, o = [0, 0, 0, 1]) => { o[0] = -q[0]; o[1] = -q[1]; o[2] = -q[2]; o[3] = q[3]; return o; };
export const qnorm = (q, o = q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; o[0] = q[0] / l; o[1] = q[1] / l; o[2] = q[2] / l; o[3] = q[3] / l; return o; };
export const qrot = (q, v, o = [0, 0, 0]) => {           // rotate vector v by quaternion q
  const x = v[0], y = v[1], z = v[2], qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
  o[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy; o[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz; o[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx; return o;
};
// shortest rotation taking unit vector a onto unit vector b
export const qfromTo = (a, b, o = [0, 0, 0, 1]) => {
  const d = dot(a, b);
  if (d < -0.999999) { let ax = cross([1, 0, 0], a); if (len(ax) < 1e-6) ax = cross([0, 1, 0], a); return qaxis(ax, Math.PI, o); }
  const c = cross(a, b); o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 1 + d; return qnorm(o);
};
export const qslerp = (a, b, t, o = [0, 0, 0, 1]) => {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3], c = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (c < 0) { c = -c; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let s0 = 1 - t, s1 = t;
  if (1 - c > 1e-6) { const om = Math.acos(c), so = Math.sin(om); s0 = Math.sin((1 - t) * om) / so; s1 = Math.sin(t * om) / so; }
  o[0] = s0 * a[0] + s1 * bx; o[1] = s0 * a[1] + s1 * by; o[2] = s0 * a[2] + s1 * bz; o[3] = s0 * a[3] + s1 * bw; return qnorm(o);
};
// rotation whose -Z points along fwd and +Y leans towards up
export const qlook = (fwd, up = [0, 1, 0], o = [0, 0, 0, 1]) => {
  const z = norm(scale(fwd, -1)); let x = cross(up, z); if (len(x) < 1e-6) x = cross([1, 0, 0], z); norm(x, x); const y = cross(z, x);
  const m00 = x[0], m11 = y[1], m22 = z[2], tr = m00 + m11 + m22;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; o[3] = s / 4; o[0] = (y[2] - z[1]) / s; o[1] = (z[0] - x[2]) / s; o[2] = (x[1] - y[0]) / s; }
  else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; o[3] = (y[2] - z[1]) / s; o[0] = s / 4; o[1] = (y[0] + x[1]) / s; o[2] = (z[0] + x[2]) / s; }
  else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; o[3] = (z[0] - x[2]) / s; o[0] = (y[0] + x[1]) / s; o[1] = s / 4; o[2] = (z[1] + y[2]) / s; }
  else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; o[3] = (x[1] - y[0]) / s; o[0] = (z[0] + x[2]) / s; o[1] = (z[1] + y[2]) / s; o[2] = s / 4; }
  return qnorm(o);
};
export const qyawOf = q => yawOf(qrot(q, [0, 0, -1]));

// deterministic random numbers (so host and tests agree)
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// Two-bone IK: shoulder S, target T, bone lengths a, b, pole hint P (a point the elbow bends towards). Returns the elbow position.
export function ikElbow(S, T, a, b, P) {
  const d = sub(T, S), L = clamp(len(d), 1e-4, a + b - 1e-4), dn = norm(d);
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  const toP = sub(P, S); const perp = sub(toP, scale(dn, dot(toP, dn))); const pn = len(perp) > 1e-6 ? norm(perp) : norm(cross(dn, [1, 0, 0]));
  return add(addScaled(S, dn, x), scale(pn, h));
}
// the closest approach of segments p0-p1 and q0-q1: { d: the distance, p: the point on the second segment, s, t: 0..1 along each }
export function segSeg(p0, p1, q0, q1) {
  const u = sub(p1, p0), v = sub(q1, q0), w = sub(p0, q0), a = dot(u, u), b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w), D = a * c - b * b;
  let s = D > 1e-12 ? clamp((b * e - c * d) / D, 0, 1) : 0, t = c > 1e-12 ? clamp((b * s + e) / c, 0, 1) : 0;
  s = a > 1e-12 ? clamp((b * t - d) / a, 0, 1) : 0;
  const P = addScaled(p0, u, s), Q = addScaled(q0, v, t); return { d: dist(P, Q), p: Q, s, t };
}
