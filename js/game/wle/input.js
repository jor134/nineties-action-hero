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
function readHand(frame, hand, space, fy) {
  if (!frame.getJointPose) return null;
  const pos = n => { const j = hand.get(n), p = j && frame.getJointPose(j, space); return p ? [p.transform.position.x, p.transform.position.y + fy, p.transform.position.z] : null; };
  const wj = hand.get('wrist'), wp = wj && frame.getJointPose(wj, space); if (!wp) return null;
  const o = wp.transform.orientation, q = [o.x, o.y, o.z, o.w], x = q[0], y = q[1], z = q[2], w = q[3];
  const dorsal = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)];   // the wrist joint's +Y: out of the back of the hand
  const flex = [], tips = [], pts = [[wp.transform.position.x, wp.transform.position.y + fy, wp.transform.position.z]], rad = [wp.radius || 0.02];
  for (const ch of FINGERS) {
    const P = ch.map(pos); if (P.some(v => !v)) return null; flex.push(flexFrom(P, dorsal)); tips.push(P[P.length - 1]);
    for (let k = 0; k < ch.length; k++) { pts.push(P[k]); const j = hand.get(ch[k]), jp = j && frame.getJointPose(j, space); rad.push((jp && jp.radius) || 0.008); }
  }
  return { flex, tips, pts, rad, wrist: [wp.transform.position.x, wp.transform.position.y + fy, wp.transform.position.z], quat: q, pinch: Math.hypot(tips[0][0] - tips[1][0], tips[0][1] - tips[1][1], tips[0][2] - tips[1][2]) };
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
        window.addEventListener('mousemove', e => { if (this.mouse.locked) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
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
      h.tracked = src.hand ? readHand(frame, src.hand, space, this.floorOffset) : null;   // hand tracking (controllers put down)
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
