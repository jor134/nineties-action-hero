// Dynamic resolution for the headset. The GPU was running at ~90% of its frame budget in the dojo, so anything a little heavier on
// screen (two gold pistols filling half the view) tipped it over and the browser fell back to half rate (36 fps + reprojection).
// This watches how long frames really take and shrinks the part of each eye's image that is drawn (WebXR viewport scale: the
// compositor stretches it back to the full eye) when frames run late, then grows it back slowly once there is room again.
//
// How: every XRView handed out by XRFrame.getViewerPose gets requestViewportScale(scale) before the engine asks the layer for its
// viewport (Wonderland reads getViewSubImage(layer, view).viewport / getViewport(view) right after getViewerPose). Browsers that don't
// support viewport scaling simply ignore it, so this never makes things worse. Plain logic plus one patch; no engine calls.
export const DYNRES = { min: 0.65, max: 1, down: 0.05, up: 0.02, late: 1.2, calm: 1.06, calmFor: 3, cool: 0.6 };

export class DynRes {
  constructor(opts = {}) {
    this.o = { ...DYNRES, ...opts }; this.scale = 1; this.ema = 0; this.calmT = 0; this.coolT = 0; this.hz = 72; this.on = true; this.supported = false;
  }
  // patch XRFrame.getViewerPose once (no XRFrame outside a WebXR browser: nothing to do)
  install(XRFrameClass = globalThis.XRFrame, XRViewClass = globalThis.XRView) {
    if (!XRFrameClass || XRFrameClass.prototype.__dynres) return this;
    this.supported = !!(XRViewClass && 'requestViewportScale' in XRViewClass.prototype);
    const self = this, orig = XRFrameClass.prototype.getViewerPose;
    XRFrameClass.prototype.getViewerPose = function (...a) {
      const pose = orig.apply(this, a);
      if (pose && self.supported) for (const v of pose.views) { try { v.requestViewportScale(self.on ? self.scale : 1); } catch (e) { /* ignored */ } }
      return pose;
    };
    XRFrameClass.prototype.__dynres = true; return this;
  }
  // the display's refresh rate (72 / 90 / 120): the target frame time
  setRate(hz) { if (hz > 30 && hz < 200) this.hz = hz; }
  // dt: seconds since the last frame (one call per rendered frame)
  tick(dt) {
    if (!(dt > 0) || dt > 0.25) return this.scale;   // a pause, a loading hitch: not a measure of load
    const o = this.o, target = 1 / this.hz;
    this.ema = this.ema ? this.ema + (dt - this.ema) * 0.15 : dt; this.coolT = Math.max(0, this.coolT - dt);
    if (this.ema > target * o.late) {
      this.calmT = 0;
      if (this.coolT === 0 && this.scale > o.min) { this.scale = Math.max(o.min, +(this.scale - o.down).toFixed(3)); this.coolT = o.cool; }
    } else if (this.ema < target * o.calm) {
      this.calmT += dt;
      if (this.calmT > o.calmFor && this.scale < o.max) { this.scale = Math.min(o.max, +(this.scale + o.up).toFixed(3)); this.calmT = o.calmFor - 1; }   // then a step a second
    } else this.calmT = 0;
    return this.scale;
  }
}
