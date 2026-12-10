// Animation clips (Mixamo "Pro Rifle Pack", baked by tools/anim_bake.py into assets/anim/rifle.json) and the blending that turns
// a character's movement into one pose a frame. Pure maths, no engine: chars.js applies a pose to a rig (Character.applyAnim).
// A pose ("frame") is a Float32Array, all in the model frame (+Y up, +Z the way he faces, +X his left), lengths in hip heights:
//   [0..2]   hips offset from rest
//   then per AIM role: the bone's direction to the next role bone (3) and its pole (3)
//   then per DELTA role: the bone's world rotation relative to its rest (quaternion, 4)
//   then the two ankles' heights above the floor
// Locomotion clips are in place (the game moves the body): their speed (hip heights a second, from how fast a planted foot slides)
// sets how fast they play, so feet don't skate, and which way they go picks and blends the two nearest of eight directions.

const SETS = { walk: 'walk ', run: 'run ', sprint: 'sprint ', crouch: 'walk crouching ' };

export class AnimSet {
  constructor(J) {
    this.fps = J.fps; this.stride = J.stride; this.aim = J.aim; this.delta = J.delta; this.ankle0 = J.ankle0;
    this.oAim = 3; this.oDelta = 3 + 6 * J.aim.length; this.oAnkle = this.oDelta + 4 * J.delta.length;
    this.clips = {};
    for (const [name, c] of Object.entries(J.clips)) {
      const bin = typeof atob === 'function' ? Uint8Array.from(atob(c.data), ch => ch.charCodeAt(0)) : Uint8Array.from(Buffer.from(c.data, 'base64'));
      const i16 = new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2), f = new Float32Array(i16.length);
      for (let k = 0; k < i16.length; k++) f[k] = i16[k] / J.scale;
      const sp = c.speed, mag = Math.hypot(sp[0], sp[2]);
      this.clips[name] = { name, dur: c.dur, loop: c.loop, n: c.n, f, speed: sp, mag, ang: Math.atan2(sp[0], sp[2]) };
    }
    // the locomotion sets: their clips by direction, and the set's typical speed
    this.sets = {};
    for (const [k, pre] of Object.entries(SETS)) {
      const list = Object.values(this.clips).filter(c => c.name.startsWith(pre) && (k !== 'walk' || !c.name.startsWith('walk crouching')) && c.mag > 0.2).sort((a, b) => a.ang - b.ang);
      if (list.length) this.sets[k] = { list, speed: list.reduce((s, c) => s + c.mag, 0) / list.length };
    }
    // mirror table (a death from the left is the one from the right, mirrored)
    const sw = n => n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n;
    this.mAim = this.aim.map(n => this.aim.indexOf(sw(n))); this.mDelta = this.delta.map(n => this.delta.indexOf(sw(n)));
  }
  has(name) { return !!this.clips[name]; }
  // the pose of clip `name` at time t (clamped for one-offs, wrapped for loops), into out
  frame(name, t, out = new Float32Array(this.stride)) {
    const c = this.clips[name], S = this.stride; if (!c) return null;
    let u = t * this.fps; const last = c.n - 1;
    if (c.loop) { u = ((u % last) + last) % last; } else u = Math.max(0, Math.min(last, u));
    const i = Math.min(last - 1, Math.floor(u)), w = u - i, a = i * S, b = (i + 1) * S;
    for (let k = 0; k < S; k++) out[k] = c.f[a + k] * (1 - w) + c.f[b + k] * w;
    return this.tidy(out);
  }
  // after blending: unit directions, poles and quaternions
  tidy(F) {
    for (let r = 0; r < this.aim.length; r++) for (const o of [0, 3]) { const k = this.oAim + r * 6 + o, l = Math.hypot(F[k], F[k + 1], F[k + 2]) || 1; F[k] /= l; F[k + 1] /= l; F[k + 2] /= l; }
    for (let r = 0; r < this.delta.length; r++) { const k = this.oDelta + r * 4, l = Math.hypot(F[k], F[k + 1], F[k + 2], F[k + 3]) || 1; for (let j = 0; j < 4; j++) F[k + j] /= l; }
    return F;
  }
  // weighted sum of poses (quaternions sign-matched to the first)
  mix(list, out = new Float32Array(this.stride)) {
    out.fill(0); const S = this.stride, ref = list[0][0];
    for (const [F, w] of list) {
      if (w <= 0) continue;
      for (let k = 0; k < this.oDelta; k++) out[k] += F[k] * w;
      for (let r = 0; r < this.delta.length; r++) { const k = this.oDelta + r * 4, s = (F[k] * ref[k] + F[k + 1] * ref[k + 1] + F[k + 2] * ref[k + 2] + F[k + 3] * ref[k + 3]) < 0 ? -w : w; for (let j = 0; j < 4; j++) out[k + j] += F[k + j] * s; }
      for (let k = this.oAnkle; k < S; k++) out[k] += F[k] * w;
    }
    const tw = list.reduce((s, [, w]) => s + Math.max(0, w), 0) || 1;
    for (let k = 0; k < this.oDelta; k++) out[k] /= tw;
    for (let k = this.oAnkle; k < S; k++) out[k] /= tw;
    return this.tidy(out);
  }
  // the pose mirrored left to right (X flipped, left and right bones swapped)
  mirror(F, out = new Float32Array(this.stride)) {
    out[0] = -F[0]; out[1] = F[1]; out[2] = F[2];
    this.aim.forEach((n, r) => { const s = this.oAim + this.mAim[r] * 6, d = this.oAim + r * 6; for (const o of [0, 3]) { out[d + o] = -F[s + o]; out[d + o + 1] = F[s + o + 1]; out[d + o + 2] = F[s + o + 2]; } });
    this.delta.forEach((n, r) => { const s = this.oDelta + this.mDelta[r] * 4, d = this.oDelta + r * 4; out[d] = F[s]; out[d + 1] = -F[s + 1]; out[d + 2] = -F[s + 2]; out[d + 3] = F[s + 3]; });
    out[this.oAnkle] = F[this.oAnkle + 1]; out[this.oAnkle + 1] = F[this.oAnkle];
    return out;
  }
  // one locomotion set at a speed (hip heights/s) and heading (radians, 0 = forward, +PI/2 = his left): the two nearest clips
  setPose(key, ang, u, out) {
    const S = this.sets[key]; if (!S) return null; const L = S.list;
    let i = L.findIndex(c => c.ang > ang); if (i < 0) i = 0;
    const b = L[i], a = L[(i - 1 + L.length) % L.length];
    let span = b.ang - a.ang; if (span <= 0) span += 2 * Math.PI; let off = ang - a.ang; if (off < 0) off += 2 * Math.PI;
    const w = Math.min(1, Math.max(0, off / span));
    return this.mix([[this.frame(a.name, u * a.dur, new Float32Array(this.stride)), 1 - w], [this.frame(b.name, u * b.dur, new Float32Array(this.stride)), w]], out);
  }
  // Flying (Neo): the standing frame with both legs straight, together and hanging ~15 degrees back (thigh and shin on one line,
  // knees facing forward), drifting a little with t so they don't look frozen. (The rifle pack's 'jump loop' tucks the knees up.)
  fly(t, out = new Float32Array(this.stride)) {
    const F = this.frame('idle', 0, out); if (!F) return null;
    const back = 0.26 + 0.04 * Math.sin(t * 1.7);
    for (const [n, x] of [['thighL', -0.09], ['shinL', 0.0], ['thighR', 0.09], ['shinR', 0.0]]) {
      const r = this.aim.indexOf(n); if (r < 0) continue; const k = this.oAim + r * 6, b = n.startsWith('shin') ? back + 0.05 : back;
      const d = [x, -Math.cos(b), -Math.sin(b)], l = Math.hypot(...d); for (let j = 0; j < 3; j++) d[j] /= l;
      // the bone's own side axis from the standing frame, squared up to the new direction (so the leg doesn't twist)
      const q = [F[k + 3], F[k + 4], F[k + 5]], dq = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; for (let j = 0; j < 3; j++) q[j] -= dq * d[j];
      F[k] = d[0]; F[k + 1] = d[1]; F[k + 2] = d[2]; F[k + 3] = q[0]; F[k + 4] = q[1]; F[k + 5] = q[2];
    }
    return this.tidy(F);
  }
  // The walking pose: st { u: cycle phase 0..1, idle: idle clip time, cw: crouch weight } carried between frames.
  // v: [x, z] velocity in the model frame (hip heights/s); crouch 0..1; aim: rifle up (terrorists, armed players)
  locomotion(st, dt, v, crouch = 0, aim = true) {
    const spd = Math.hypot(v[0], v[1]), ang = Math.atan2(v[0], v[1]);
    st.cw = (st.cw ?? crouch) + (crouch - (st.cw ?? crouch)) * Math.min(1, dt * 6); st.idle = (st.idle || 0) + dt; st.u = st.u || 0;
    const stance = (keys, idleName) => {
      // speed levels: idle (0), then each set's typical speed; blend the two around spd
      const lv = [[null, 0], ...keys.filter(k => this.sets[k]).map(k => [k, this.sets[k].speed])];
      let j = lv.length - 1; for (let k = 1; k < lv.length; k++) if (spd < lv[k][1]) { j = k; break; }
      const [ka, sa] = lv[j - 1] || lv[0], [kb, sb] = lv[j], w = spd >= sb ? 1 : Math.max(0, Math.min(1, (spd - sa) / Math.max(1e-6, sb - sa)));
      const parts = [], rate = [];
      for (const [k, s, wt] of [[ka, sa, 1 - w], [kb, sb, w]]) {
        if (wt <= 1e-3) continue;
        if (!k) { parts.push([this.frame(idleName, st.idle, new Float32Array(this.stride)), wt]); continue; }
        parts.push([this.setPose(k, ang, st.u, new Float32Array(this.stride)), wt]);
        const d = this.sets[k].list[0].dur; rate.push([(spd / Math.max(0.3, s)) / d, wt]);
      }
      return { F: parts.length ? this.mix(parts) : this.frame(idleName, st.idle), rate };
    };
    const A = stance(['walk', 'run', 'sprint'], aim && this.has('idle aiming') ? 'idle aiming' : 'idle');
    let F = A.F, rate = A.rate;
    if (st.cw > 0.02 && this.sets.crouch) {
      const C = stance(['crouch'], aim && this.has('idle crouching aiming') ? 'idle crouching aiming' : 'idle crouching');
      F = this.mix([[A.F, 1 - st.cw], [C.F, st.cw]]); rate = [...A.rate.map(([r, w]) => [r, w * (1 - st.cw)]), ...C.rate.map(([r, w]) => [r, w * st.cw])];
    }
    const tw = rate.reduce((s, [, w]) => s + w, 0);
    if (tw > 0) st.u = (st.u + dt * rate.reduce((s, [r, w]) => s + r * w, 0) / tw) % 1;
    return F;
  }
  // a death: kind 0 front, 1 back, 2 from his right, 3 from his left (mirrored); +4 headshot
  death(kind, t) {
    const side = kind & 3, head = kind >= 4;
    const name = side === 0 ? (head ? 'death from front headshot' : 'death from the front') : side === 1 ? (head ? 'death from back headshot' : 'death from the back') : 'death from right';
    const F = this.frame(this.has(name) ? name : 'death from the front', t); if (!F) return null;
    return side === 3 ? this.mirror(F) : F;
  }
}
// which death: where the shot came from relative to where he faces (yaw: game yaw, forward = (-sin, 0, -cos)), and a headshot
export function deathKind(pos, yaw, from, headshot) {
  let k = 0;
  if (from) {
    const dx = from[0] - pos[0], dz = from[2] - pos[2], f = -dx * Math.sin(yaw) - dz * Math.cos(yaw), r = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    k = Math.abs(f) >= Math.abs(r) ? (f >= 0 ? 0 : 1) : (r >= 0 ? 2 : 3);
  }
  return k + (headshot ? 4 : 0);
}
