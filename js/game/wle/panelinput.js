// Pointing at a dev panel (rig room, mesh editor), three ways:
//  - a tracked fingertip touching it (poke)
//  - a controller's laser + trigger
//  - hand tracking from a distance: a ray from your shoulder through your knuckles, pinch to click (as in the Quest menus)
// The game's green laser is drawn while a controller or hand ray is on the panel, so you can see what you're aiming at.
// onPx(px, first): px = canvas pixel; first = this press just started (buttons fire on first, sliders on every frame)
import { setActive } from './gfx.js';
import { qrot, qconj, qlook, sub, add, scale, norm, right } from '../math.js';

export function touchPx(panel, p) {
  const o = panel.obj, q = o.getRotationWorld([0, 0, 0, 1]), c = o.getPositionWorld([0, 0, 0]), l = qrot(qconj(q), sub(p, c));
  if (!panel.visible || l[2] > 0.015 || l[2] < -0.04 || Math.abs(l[0]) > panel.w / 2 || Math.abs(l[1]) > panel.h / 2) return null;
  return { x: (l[0] / panel.w + 0.5) * panel.cw, y: (0.5 - l[1] / panel.h) * panel.ch };
}
export function handRay(g, s, t) {   // a tracked hand's pointing ray (world): shoulder -> index knuckle
  const head = g.headWorld(), sh = add(add(head, scale(right(g.headYaw()), (s === 'R' ? 1 : -1) * 0.17)), [0, -0.22, 0]), k = g.toWorld(t.pts[6]);
  return { pos: k, dir: norm(sub(k, sh)) };
}
export function panelInput(g, panel, st, onPx) {
  const I = g.input; st.held = st.held || {}; st.pinch = st.pinch || {}; st.pointing = st.pointing || {};
  for (const s of ['L', 'R']) {
    const h = I[s], t = h.tracked; let px = null, down = false, ray = null;
    if (t && t.tips && t.pts) {
      const tp = touchPx(panel, g.toWorld(t.tips[1]));
      if (tp) { px = tp; down = true; }
      else {
        st.pinch[s] = t.pinch < 0.02 ? true : t.pinch > 0.035 ? false : !!st.pinch[s];
        const r = handRay(g, s, t), hp = panel.hit(r.pos, r.dir); if (hp) { px = hp; down = st.pinch[s]; ray = r; }
      }
    } else if (I.xr && h.on) {
      const r = g.ray(h), d = qrot(r.quat, [0, 0, -1]), hp = panel.hit(r.pos, d); if (hp) { px = hp; down = I.down(h, 'trigger'); ray = { pos: r.pos, dir: d }; }
    }
    st.pointing[s] = !!px;
    if (ray && g.laser) { setActive(g.laser, true); g.laser.setPositionWorld(ray.pos); g.laser.setRotationWorld(qlook(ray.dir)); g.laser.setScalingLocal([1, 1, px.t]); }
    if (px && down) onPx(px, !st.held[s]);
    st.held[s] = !!(px && down);
  }
}
