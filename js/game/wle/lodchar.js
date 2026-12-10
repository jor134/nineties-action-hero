// Level of detail for the terrorists and hostages: a light copy far away, the full model within `near` metres. Only the copy on
// show is posed each frame; when it changes, the walk cycle carries over so the stride doesn't jump. (The pedestal heroes in the
// dojo do their own LOD in game.js: two full heroes at most.)
export class LodChar {
  constructor(hi, lo, near) {
    this.hi = hi; this.lo = lo || hi; this.near = near; this.c = this.lo; this.isNear = false; this.want = true;
    if (this.hi !== this.lo) this.hi.setVisible(false);
  }
  get kind() { return this.c.kind; } get ok() { return this.c.ok; } get len() { return this.c.len; } get visible() { return this.c.visible; }
  // pick the copy for this distance (0.1 of `near` of slack so it doesn't flicker on the line)
  lod(d) {
    if (this.hi === this.lo) return;
    this.isNear = d < (this.isNear ? this.near * 1.1 : this.near);
    const c = this.isNear ? this.hi : this.lo; if (c === this.c) return;
    if (this.c.gait && c.gait) Object.assign(c.gait, this.c.gait, { last: null });
    if (this.c.animSt && c.animSt) { Object.assign(c.animSt, this.c.animSt); c.lastF = this.c.lastF; }
    this.c.setVisible(false); this.c = c; c.setVisible(this.want);
  }
  setVisible(v) { this.want = v; this.c.setVisible(v); }
  place(p, y) { this.c.place(p, y); } walk(dt, g, o) { this.c.walk(dt, g, o); } legs(...a) { this.c.legs(...a); } kneel() { this.c.kneel(); }
  handsOnHead() { this.c.handsOnHead(); } armsDown() { this.c.armsDown(); } holdGun(g, f) { this.c.holdGun(g, f); } fistsUp(w, s, sd) { this.c.fistsUp(w, s, sd); } resetPose() { this.c.resetPose(); } die(t) { this.c.die(t); }
  animate(dt, g, o) { this.c.animate(dt, g, o); } dieAnim(t, k) { this.c.dieAnim(t, k); } ragOk() { return this.c.ragOk(); } ragFs() { return this.c.ragFs(); } ragPoints() { return this.c.ragPoints(); } applyRag(g) { return this.c.applyRag(g); } reach(s, T, P) { this.c.reach(s, T, P); }
}
