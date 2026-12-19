import { qmul, qaxis } from '../math.js';
// Controllers and headset from WebXR (read straight from the XR frame, in the player's tracking space),
// plus a keyboard and mouse fallback for testing on a desktop browser.
const blank = () => ({ tracked: null, on: false, pos: [0, 0, 0], quat: [0, 0, 0, 1], trigger: 0, squeeze: 0, a: false, b: false, stickBtn: false, menu: false, stick: [0, 0], prev: {}, src: null });
const BTN = ['trigger', 'squeeze', 'a', 'b', 'stickBtn', 'menu'];

// Hand tracking: each finger's joint bends from the tracked joints, the way the heroes' fingers are posed (radians from straight,
// toward the palm): [thumb, index, middle, ring, pinky] x 3 joints, plus the tips and wrist (world-less: in the tracking space).
const FINGERS = [['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  ...['index', 'middle', 'ring', 'pinky'].map(f => [`${f}-finger-metacarpal`, `${f}-finger-phalanx-proximal`, `${f}-finger-phalanx-intermediate`, `${f}-finger-phalanx-distal`, `${f}-finger-tip`])];
export function flexFrom(P, dorsal) {
  // P: list of joint positions along a finger (metacarpal .. tip); dorsal: the back-of-hand direction. Each joint's bend: the
  // angle between the bone into it and the bone out of it, negative when bent backwards (away from the palm).
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const segs = []; for (let k = 0; k + 1 < P.length; k++) segs.push(nrm(sub(P[k + 1], P[k])));
  const out = []; for (let k = 0; k + 1 < segs.length; k++) { const c = Math.max(-1, Math.min(1, dot(segs[k], segs[k + 1]))), a = Math.acos(c); const x = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; out.push(dot(x(segs[k], segs[k + 1]), x(segs[k], [-dorsal[0], -dorsal[1], -dorsal[2]])) < 0 ? -a : a); }   // toward the palm: positive
  while (out.length < 3) out.unshift(0.15);   // the thumb has one bone fewer: its first bend is a small fixed one
  return out.slice(-3);
}
function readHand(frame, raw, space, fy, side = 'right') {
  if (!frame.getJointPose) return null;
  const jp = n => { const j = raw.get(n); return j ? frame.getJointPose(j, space) : null; }, at = p => [p.transform.position.x, p.transform.position.y + fy, p.transform.position.z];
  const wp = jp('wrist'); if (!wp) return null;
  const pts = [at(wp)], rad = [wp.radius || 0.02], tips = [];
  for (const ch of FINGERS) for (const n of ch) { const p = jp(n); if (!p) return null; pts.push(at(p)); rad.push(p.radius || 0.008); }
  // the hand's frame from the joints themselves (whatever the runtime's joint axes): toward the fingers, out of the back of the hand
  const nz = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, W0 = pts[0], I1 = pts[6], M1 = pts[11], K1 = pts[21];
  const fwd = nz([M1[0] - W0[0], M1[1] - W0[1], M1[2] - W0[2]]), ac = [I1[0] - K1[0], I1[1] - K1[1], I1[2] - K1[2]], sg = side === 'left' ? -1 : 1;
  const back = nz([sg * (fwd[1] * ac[2] - fwd[2] * ac[1]), sg * (fwd[2] * ac[0] - fwd[0] * ac[2]), sg * (fwd[0] * ac[1] - fwd[1] * ac[0])]);
  const flex = []; let k = 1;
  for (const ch of FINGERS) { const P = pts.slice(k, k + ch.length); k += ch.length; flex.push(flexFrom(P, back)); tips.push(P[P.length - 1]); }
  const o = wp.transform.orientation;
  const pinch = Math.hypot(tips[0][0] - tips[1][0], tips[0][1] - tips[1][1], tips[0][2] - tips[1][2]);
  // gap: the skin between thumb and index tips (the joints sit inside the fingertips, about 1 cm in: touching tips read ~2 cm apart)
  return { flex, tips, pts, rad, fwd, back, wrist: pts[0], quat: [o.x, o.y, o.z, o.w], pinch, gap: pinch - (rad[4] || 0.008) - (rad[9] || 0.008) };
}

export class Input {
  constructor(engine) {
    this.engine = engine; this.L = blank(); this.R = blank(); this.head = { pos: [0, 1.7, 0], quat: [0, 0, 0, 1], on: false };
    this.keys = new Set(); this.pressedKeys = new Set(); this.mouse = { dx: 0, dy: 0, down: false, clicked: false, x: 0, y: 0, locked: false };
    this.floorOffset = 0;
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', e => { if (!this.keys.has(e.code)) this.pressedKeys.add(e.code); this.keys.add(e.code); });
      window.addEventListener('keyup', e => this.keys.delete(e.code));
      const cv = engine.canvas;
      if (cv) {
        cv.addEventListener('mousedown', e => { if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; } if (!this.mouse.locked && cv.requestPointerLock && !this.xr) cv.requestPointerLock(); });
        window.addEventListener('mouseup', e => { if (e.button === 0) this.mouse.down = false; });
        window.addEventListener('mousemove', e => { if (this.mouse.locked) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; } this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
        document.addEventListener('pointerlockchange', () => { this.mouse.locked = document.pointerLockElement === cv; });
      }
    }
  }
  get xr() { return !!(this.engine.xr && this.engine.xr.session); }
  update() {
    for (const h of [this.L, this.R]) { for (const k of BTN) h.prev[k] = h[k] > 0.5 || h[k] === true; h.on = false; }
    const xr = this.engine.xr, frame = xr && xr.frame, space = xr && xr.currentReferenceSpace;
    if (!frame || !space) return;
    const vp = frame.getViewerPose(space);
    if (vp) { const t = vp.transform; this.head.pos = [t.position.x, t.position.y + this.floorOffset, t.position.z]; this.head.quat = [t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w]; this.head.on = true; }
    // each eye's position (the red dot shows only while an eye looks through the sight window)
    this.eyes = vp && vp.views ? Array.from(vp.views, v => [v.transform.position.x, v.transform.position.y + this.floorOffset, v.transform.position.z]) : [];
    for (const src of xr.session.inputSources) {
      const h = src.handedness === 'left' ? this.L : src.handedness === 'right' ? this.R : null; if (!h) continue;
      h.src = src; const gp = src.gripSpace && frame.getPose(src.gripSpace, space), rp = frame.getPose(src.targetRaySpace, space);
      const pp = gp || rp; if (!pp) continue; h.on = true;
      h.pos = [pp.transform.position.x, pp.transform.position.y + this.floorOffset, pp.transform.position.z];
      // exactly as You Can't Hide (game.js): position from the grip space, rotation from the target ray, times the player's tilt
      // setting (default 0). The grip space's own rotation is pitched steeply up on Quest: using it pointed the gun at the sky.
      const R = rp || pp, o = R.transform.orientation; h.quat = qmul([o.x, o.y, o.z, o.w], qaxis([1, 0, 0], (this.tilt || 0) * Math.PI / 180)); h.ray = { pos: [R.transform.position.x, R.transform.position.y + this.floorOffset, R.transform.position.z], quat: [R.transform.orientation.x, R.transform.orientation.y, R.transform.orientation.z, R.transform.orientation.w] };
      h.tracked = src.hand ? readHand(frame, src.hand, space, this.floorOffset, src.handedness) : null;   // hand tracking (controllers put down)
      const g = src.gamepad; if (!g) continue; const b = i => !!(g.buttons[i] && g.buttons[i].pressed), v = i => (g.buttons[i] ? g.buttons[i].value : 0);
      h.trigger = v(0); h.squeeze = v(1); h.stickBtn = b(3); h.a = b(4); h.b = b(5); h.menu = b(6) || (src.handedness === 'left' && b(12));
      h.stick = [g.axes[2] || 0, g.axes[3] || 0];
    }
  }
  down(h, k) { return h[k] === true || h[k] > 0.5; }
  pressed(h, k) { return this.down(h, k) && !h.prev[k]; }
  released(h, k) { return !this.down(h, k) && h.prev[k]; }
  key(c) { return this.keys.has(c); }
  keyPressed(c) { return this.pressedKeys.has(c); }
  endFrame() { this.pressedKeys.clear(); this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.clicked = false; }
  haptic(h, v = 0.6, ms = 40) { try { const a = h.src && h.src.gamepad && h.src.gamepad.hapticActuators; if (a && a[0]) a[0].pulse(v, ms); } catch (e) { /* no rumble */ } }
}

// a pinch with some hysteresis: closes when the fingertips touch (gap under 1.2 cm), opens again past 3 cm
export function pinched(t, was) { if (!t) return false; const g = t.gap !== undefined ? t.gap : t.pinch - 0.016; return was ? g < 0.03 : g < 0.012; }
