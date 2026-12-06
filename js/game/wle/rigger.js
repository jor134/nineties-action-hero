// DEV: RIG A MODEL (the Matrix terminal, in the dojo). A model sent in for a new hero (reduced and given a first-guess skeleton by
// tools/rigroom_add.py, listed in static/assets/rigroom/index.json) stands in the sparring ring with its 65 joints as orange
// dots and its bones in cyan. Pinch a dot (hand tracking) or touch it with a controller and hold the grip, and drag it to where
// that joint really is in the mesh. MIRROR copies each move to the other side; SIZE enlarges the model to place the fingers.
// SAVE keeps the joints on this headset; EXPORT sends them to the server (PIN: HANDS_PIN), and the hero is built from them.
import { Panel, GREEN, DIM } from './ui.js';
import { panelInput } from './panelinput.js';
import { pinched } from './input.js';
import { setActive } from './gfx.js';
import { Geo } from '../geo.js';
import { qrot, qconj, qyaw, sub, add, scale, norm, dist, qfromTo } from '../math.js';
import { parseGlb, skinJoints, sceneMesh } from '../glb.js';
import { RING, DOJO } from '../levels/dojo.js';
import { HEROES } from '../heroes.js';
import { RIGS } from './chars.js';

const MIRROR = n => n.startsWith('Left') ? 'Right' + n.slice(4) : n.startsWith('Right') ? 'Left' + n.slice(5) : null;
export class Rigger {
  constructor(game) {
    this.g = game; this.active = false; this.list = []; this.i = 0; this.zoom = 1; this.mirror = true; this.sel = -1; this.status = ''; this.grab = null;
    this.panel = new Panel(game.gfx, null, 1.0, 0.5, 1024, 'rigger'); this.panel.show(false);
    const G = game.gfx; this.cube = G.mesh(new Geo().box([-0.5, -0.5, -0.5], [0.5, 0.5, 0.5], 1).finish()); this.stick = G.mesh(new Geo().box([-0.5, -0.5, 0], [0.5, 0.5, 1], 1).finish());
    this.mOrange = G.glow([1, 0.55, 0.1, 1]); this.mCyan = G.glow([0.25, 0.95, 1, 1]); this.mWhite = G.glow([1, 1, 1, 1]);
    this.dots = []; this.bones = []; this.k = 1;
  }
  async open(pick = null) {   // pick: an uploaded model's id (the mesh editor's SAVE + RIG IT)
    const g = this.g; this.active = true; this.status = 'LOADING THE MODEL LIST...';
    const B = DOJO.rigBay;
    if (B) {   // everything happens in the rig bay at the end of a hero wing, away from the ring (and its sparring partner)
      this.panel.place(B.panel, B.panelYaw); this.panel.show(true); this.draw();
      const h = g.headWorld(); if (Math.hypot(h[0] - B.pos[0], h[2] - B.pos[2]) > 5) g.say('WALK TO THE ' + B.title + ' WING - THE RIG BAY IS AT THE FAR END');
    } else {
      const y = g.headYaw(), h = g.headWorld(), f = [-Math.sin(y), 0, -Math.cos(y)];
      this.panel.place([h[0] + f[0] * 0.6 - Math.cos(y) * 0.45, h[1] - 0.35, h[2] + f[2] * 0.6 + Math.sin(y) * 0.45], y + 0.5); this.panel.show(true); this.draw();
    }
    try { const r = await fetch('assets/rigroom/index.json'); this.list = r.ok ? await r.json() : []; } catch (e) { this.list = []; }
    // plus the models uploaded at /upload.html and saved in the mesh editor (their reduced copy)
    // the game's own heroes (to re-place their joints)
    for (const [hid, H] of Object.entries(HEROES)) if (H.rig && RIGS[H.rig] && !this.list.some(m => m.id === H.rig)) this.list.push({ id: H.rig, name: hid.toUpperCase() + (H.name && H.name !== 'UNNAMED HERO' ? ' - ' + H.name : ''), file: RIGS[H.rig].file });
    // and the models uploaded at /upload.html, first: the mesh editor's reduced copy if saved, else the upload as it is
    try { const r = await fetch('/api/models'); const L = r.ok ? await r.json() : []; for (const m of L.slice().reverse()) this.list.unshift(m.saved ? { id: m.id, name: m.name, file: '/api/models/' + m.id + '/saved.glb', uploaded: true } : { id: m.id, name: m.name + ' (FULL ' + Math.round(m.tris / 1000) + 'K)', file: '/api/models/' + m.id + '.glb', uploaded: true }); } catch (e) { /* offline: the built-in list */ }
    if (pick) { const k = this.list.findIndex(m => m.id === pick); if (k >= 0) this.i = k; }
    if (!this.list.length) { this.status = 'NO MODELS YET - UPLOAD ONE AT ' + location.host.toUpperCase() + '/UPLOAD.HTML'; this.draw(); return; }
    await this.load(this.i % this.list.length);
  }
  // the hero's 65 Mixamo joints, scaled to the model's height and centred on it: a starting point to drag into place
  async template(lo, hi) {
    if (!this.tpl) { const r = await fetch('assets/models/hero.glb'), G = parseGlb(await r.arrayBuffer()), m = sceneMesh(G); this.tpl = { J: skinJoints(G), lo: m.lo, hi: m.hi }; }
    const T = this.tpl, s = (hi[1] - lo[1]) / (T.hi[1] - T.lo[1]), cx = (lo[0] + hi[0]) / 2, cz = (lo[2] + hi[2]) / 2, tx = (T.lo[0] + T.hi[0]) / 2, tz = (T.lo[2] + T.hi[2]) / 2;
    return T.J.map(j => ({ name: j.name.replace(/_\d+$/, ''), parent: j.parent, pos: [cx + (j.pos[0] - tx) * s, lo[1] + (j.pos[1] - T.lo[1]) * s, cz + (j.pos[2] - tz) * s] }));
  }
  close() { this.active = false; this.panel.show(false); this.clear(); }
  clear() { if (this.model) { this.model.destroy(); this.model = null; } for (const o of [...this.dots, ...this.bones]) o.destroy(); this.dots = []; this.bones = []; }
  async load(i) {
    const g = this.g, M = this.list[i]; this.i = i; this.clear(); this.status = 'LOADING ' + M.name + '...'; this.draw();
    try {
      const r = await fetch(M.file), buf = await r.arrayBuffer(), G = parseGlb(buf), mesh = sceneMesh(G);
      this.lo = mesh.lo; this.hi = mesh.hi; const hgt = this.hi[1] - this.lo[1]; this.k = hgt > 1.2 && hgt < 2.4 ? 1 : 1.8 / Math.max(1e-6, hgt);   // any units: shown 1.8 m tall
      this.joints = G.json.skins && G.json.skins.length ? skinJoints(G).map(j => ({ ...j, pos: j.pos.slice() })) : await this.template(this.lo, this.hi);   // not rigged: the standard skeleton, fitted to it
      const saved = g.store.get('rig_' + M.id, null); if (saved && saved.length === this.joints.length) saved.forEach((p, k) => { this.joints[k].pos = p.slice(); });
      const pf = await g.engine.loadGLTF(M.file); this.model = g.engine.scene.instantiate(pf).root; g.needTune = true;
    } catch (e) { console.error(e); this.status = 'COULD NOT LOAD ' + M.name; this.draw(); return; }
    // stand it in the rig bay; height is whatever the model is (tools/rigroom_add.py makes it 1.8 m)
    const B = DOJO.rigBay;   // in the rig bay facing back up the corridor (no bay: in the ring, facing you)
    if (B) { this.yaw = B.yaw + Math.PI; this.base = B.pos.slice(); }   // glTF models face +Z: this turns them up the corridor, facing you as you come in else { this.yaw = g.headYaw() + Math.PI; this.base = [RING.x, RING.h, RING.z]; }
    for (const j of this.joints) { const o = g.gfx.node(null, 'rig-joint'); o.addComponent('mesh', { mesh: this.cube, material: this.mOrange }); this.dots.push(o); }
    for (const j of this.joints) { const o = g.gfx.node(null, 'rig-bone'); o.addComponent('mesh', { mesh: this.stick, material: this.mCyan }); this.bones.push(o); if (j.parent < 0) setActive(o, false); }
    this.status = M.name + ': PINCH OR GRIP AN ORANGE DOT AND DRAG IT INTO PLACE'; this.place(); this.draw();
  }
  // model space (the .glb's) <-> world: in the ring, turned to face you, times SIZE
  toW(p) { const c = [(this.lo[0] + this.hi[0]) / 2, this.lo[1], (this.lo[2] + this.hi[2]) / 2]; return add(this.base, qrot(qyaw(this.yaw), scale(sub(p, c), this.zoom * this.k))); }
  toM(w) { const c = [(this.lo[0] + this.hi[0]) / 2, this.lo[1], (this.lo[2] + this.hi[2]) / 2]; return add(c, scale(qrot(qconj(qyaw(this.yaw)), sub(w, this.base)), 1 / (this.zoom * this.k))); }
  place() {
    if (!this.model) return;
    const c = [(this.lo[0] + this.hi[0]) / 2, this.lo[1], (this.lo[2] + this.hi[2]) / 2], q = qyaw(this.yaw);
    const z = this.zoom * this.k; this.model.setRotationWorld(q); this.model.setScalingLocal([z, z, z]); this.model.setPositionWorld(sub(this.base, qrot(q, scale(c, z))));
    this.drawJoints();
  }
  drawJoints() {
    const J = this.joints; if (!J) return; const W = J.map(j => this.toW(j.pos));
    J.forEach((j, k) => { const o = this.dots[k], r = (k === this.sel ? 0.016 : 0.009) * Math.max(1, this.zoom * 0.6) * (/Hand.+\d/.test(j.name) ? 0.6 : 1); o.setPositionWorld(W[k]); o.setScalingLocal([r, r, r]); });
    J.forEach((j, k) => { if (j.parent < 0) return; const o = this.bones[k], a = W[j.parent], d = sub(W[k], a), l = Math.hypot(d[0], d[1], d[2]); if (l < 1e-4) { setActive(o, false); return; } setActive(o, true); o.setPositionWorld(a); o.setRotationWorld(qfromTo([0, 0, 1], norm(d))); o.setScalingLocal([0.004, 0.004, l]); });
  }
  moveJoint(k, m) {
    const J = this.joints; J[k].pos = m;
    if (this.mirror) { const mn = MIRROR(J[k].name), cx = (this.lo[0] + this.hi[0]) / 2, mk = mn ? J.findIndex(j => j.name === mn) : -1; if (mk >= 0) J[mk].pos = [2 * cx - m[0], m[1], m[2]]; }
  }
  buttons() {
    const B = [], b = (x, y, w, h, label, act, on = false) => B.push({ x, y, w, h, label, act, on });
    b(20, 80, 150, 60, '< MODEL', () => this.list.length && this.load((this.i - 1 + this.list.length) % this.list.length)); b(180, 80, 150, 60, 'MODEL >', () => this.list.length && this.load((this.i + 1) % this.list.length));
    b(340, 80, 200, 60, this.mirror ? 'MIRROR ON' : 'MIRROR OFF', () => { this.mirror = !this.mirror; }, this.mirror);
    [1, 2, 3].forEach((z, i) => b(560 + i * 90, 80, 80, 60, 'X' + z, () => { this.zoom = z; this.place(); }, this.zoom === z));
    b(840, 80, 164, 60, 'TURN 90', () => { this.yaw += Math.PI / 2; this.place(); });
    b(20, 160, 200, 60, 'RESET JOINTS', () => { if (this.list[this.i]) { this.g.store.set('rig_' + this.list[this.i].id, null); this.load(this.i); } });
    b(240, 160, 200, 60, 'SAVE (HEADSET)', () => { this.save(); this.status = 'SAVED ON THIS HEADSET'; });
    b(460, 160, 260, 60, 'EXPORT TO BUILD', () => this.export());
    b(740, 160, 264, 60, 'CLOSE', () => this.g.closeRigger());
    return B;
  }
  save() { const M = this.list[this.i]; if (M && this.joints) this.g.store.set('rig_' + M.id, this.joints.map(j => j.pos.map(v => Math.round(v * 1e4) / 1e4))); }
  async export() {
    const M = this.list[this.i]; if (!M || !this.joints) return; this.save();
    const pin = this.g.store.get('handsPin', ''); if (!pin) { this.status = 'SET YOUR PIN ONCE IN THE HAND EDITOR (EXPORT THERE)'; this.draw(); return; }
    this.status = 'SENDING...'; this.draw();
    try {
      const r = await fetch('/api/rigs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin, hero: M.id, data: { joints: this.joints.map(j => ({ name: j.name, pos: j.pos.map(v => Math.round(v * 1e4) / 1e4) })) } }) });
      const j = await r.json().catch(() => ({})); this.status = r.ok ? 'EXPORTED - TELL CLAUDE TO BUILD ' + M.name : 'EXPORT FAILED: ' + String(j.error || r.status).toUpperCase();
    } catch (e) { this.status = 'EXPORT FAILED: NO CONNECTION'; }
    this.draw();
  }
  draw() {
    const P = this.panel, g = P.g, W = P.cw, H = P.ch; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,12,4,0.94)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = GREEN; g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6);
    const M = this.list[this.i], sj = this.joints && this.joints[this.sel];
    P.text('RIG A MODEL', 24, 44, 34, '#d8ffe0'); P.text(M ? `${M.name}  (${this.i + 1}/${this.list.length})` : '', 300, 44, 22, GREEN);
    P.text(sj ? 'JOINT: ' + sj.name.toUpperCase() : 'JOINT: -', 24, 268, 22, '#ffffff');
    this.buttons().forEach(B => { g.fillStyle = B.on ? 'rgba(53,255,107,0.35)' : 'rgba(0,30,8,0.85)'; g.fillRect(B.x, B.y, B.w, B.h); g.strokeStyle = B.on ? '#c8ffd4' : GREEN; g.lineWidth = 2; g.strokeRect(B.x, B.y, B.w, B.h); P.text(B.label, B.x + B.w / 2, B.y + B.h / 2, 22, B.on ? '#ffffff' : GREEN, 'center'); });
    P.text(this.status, W / 2, H - 22, 18, DIM, 'center'); P.dirty = true; P.flush();
  }
  touch(p) {
    const o = this.panel.obj, q = o.getRotationWorld([0, 0, 0, 1]), c = o.getPositionWorld([0, 0, 0]), l = qrot(qconj(q), sub(p, c)), P = this.panel;
    if (l[2] > 0.015 || l[2] < -0.04 || Math.abs(l[0]) > P.w / 2 || Math.abs(l[1]) > P.h / 2) return -1;
    const x = (l[0] / P.w + 0.5) * P.cw, y = (0.5 - l[1] / P.h) * P.ch; return this.buttons().findIndex(B => x >= B.x && x <= B.x + B.w && y >= B.y && y <= B.y + B.h);
  }
  tick(dt) {
    if (!this.active) return;
    const g = this.g, I = g.input; this.cool = Math.max(0, (this.cool || 0) - dt); this.poke = this.poke || {};
    // the panel: a fingertip, a controller's laser + trigger, or a hand's ray + pinch (panelinput.js)
    this.pin = this.pin || {};
    panelInput(g, this.panel, this.pin, (px, first) => {
      if (!first || this.cool > 0) return;
      const k = this.buttons().findIndex(B => px.x >= B.x && px.x <= B.x + B.w && px.y >= B.y && px.y <= B.y + B.h);
      if (k >= 0) { this.buttons()[k].act(); this.cool = 0.25; this.draw(); }
    });
    if (!this.joints) return;
    // grab: a pinch (tracked hand) or the grip (controller) within reach of a dot; drag while held
    for (const s of ['L', 'R']) {
      const t = I[s].tracked, held = t ? pinched(t, this.grab && this.grab.s === s) : I.down(I[s], 'squeeze');
      const at = t ? g.toWorld([(t.tips[0][0] + t.tips[1][0]) / 2, (t.tips[0][1] + t.tips[1][1]) / 2, (t.tips[0][2] + t.tips[1][2]) / 2]) : I[s].on ? g.hand(I[s]).pos : null;
      if (this.grab && this.grab.s === s) {
        if (!held || !at) { this.grab = null; this.status = 'DROPPED ' + this.joints[this.sel].name.toUpperCase(); this.draw(); continue; }
        this.moveJoint(this.grab.k, this.toM(add(at, this.grab.off))); this.drawJoints();
      } else if (!this.grab && held && at && !this.wasHeld?.[s] && !this.pin.pointing[s]) {   // not while that hand points at the panel
        let best = -1, bd = 0.035 * Math.max(1, this.zoom * 0.7);
        this.joints.forEach((j, k) => { const d = dist(this.toW(j.pos), at); if (d < bd) { bd = d; best = k; } });
        if (best >= 0) { this.grab = { s, k: best, off: sub(this.toW(this.joints[best].pos), at) }; this.sel = best; this.drawJoints(); this.draw(); }
      }
      (this.wasHeld = this.wasHeld || {})[s] = held;
    }
  }
}
