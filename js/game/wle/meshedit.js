// The mesh editor (dojo menu > DEV: MESH EDITOR): a model uploaded from /upload.html stands in the rig bay at the end of the
// Action Heroes wing, and a slider sets its triangle count live, so you can find the lowest count that still looks right.
// The collapse order is worked out once in a web worker (static/simplify-worker.js); every count after that is a quick replay.
// SAVE writes the reduced .glb to the server (R2, saved/<id>.glb); RIG IT saves and opens the rig room on it.
import { Panel, GREEN, DIM } from './ui.js';
import { qyaw, qrot, qconj, sub } from '../math.js';
import { parseGlb, scenePrims, withIndices } from '../glb.js';
import { prepare, at, weld } from '../mesh-simplify.js';
import { DOJO } from '../levels/dojo.js';

const HEIGHT = 1.8;              // every model is shown 1.8 m tall, whatever units it came in
const BUDGET = [40000, 60000];   // green up to 40k (a hero), amber to 60k, red beyond
const TEX_PX = 1024;             // preview textures are shrunk to this: every texture shares one atlas (CLAUDE.md)

export class MeshEditor {
  constructor(game) {
    this.g = game; this.active = false; this.list = []; this.i = 0; this.status = ''; this.target = 0; this.tris = 0; this.yawOff = 0;
    this.panel = new Panel(game.gfx, null, 1.0, 0.5, 1024, 'meshedit'); this.panel.show(false);
    this.parts = []; this.textures = []; this.root = null; this.M = null; this.S = null; this.busy = false; this.pending = null;
  }
  async open() {
    const g = this.g, B = DOJO.rigBay; this.active = true; this.status = 'LOADING THE MODEL LIST...';
    if (B) { this.panel.place(B.panel, B.yaw + Math.PI - 0.45); const h = g.headWorld(); if (Math.hypot(h[0] - B.pos[0], h[2] - B.pos[2]) > 5) g.say('WALK TO THE ' + B.title + ' WING - THE MESH EDITOR IS IN THE RIG BAY AT THE FAR END'); }
    else { const y = g.headYaw(), h = g.headWorld(); this.panel.place([h[0] - Math.sin(y) * 0.7, h[1] - 0.3, h[2] - Math.cos(y) * 0.7], y); }
    this.panel.show(true); this.draw();
    try { const r = await fetch('/api/models'); this.list = r.ok ? await r.json() : []; } catch (e) { this.list = []; }
    if (!this.active) return;
    if (!this.list.length) { this.status = 'NO MODELS YET - UPLOAD ONE AT ' + location.host.toUpperCase() + '/UPLOAD.HTML'; this.draw(); return; }
    await this.load(this.i % this.list.length);
  }
  close() { this.active = false; this.panel.show(false); this.clear(); if (this.worker) { this.worker.terminate(); this.worker = null; } }
  clear() {
    for (const p of this.parts) p.o.destroy(); this.parts = [];
    for (const t of this.textures) { try { t.destroy(); } catch (e) { /* older runtime */ } } this.textures = [];
    if (this.root) { this.root.destroy(); this.root = null; } this.M = null; this.S = null;
  }
  async load(i) {
    const g = this.g, E = this.list[i]; this.i = i; this.clear(); this.status = 'DOWNLOADING ' + E.name + '...'; this.tris = 0; this.draw();
    let buf; try { const r = await fetch('/api/models/' + E.id + '.glb'); if (!r.ok) throw new Error(r.status); buf = await r.arrayBuffer(); } catch (e) { this.status = 'COULD NOT DOWNLOAD ' + E.name; this.draw(); return; }
    if (!this.active || this.list[this.i] !== E) return;
    try { this.G = parseGlb(buf); this.M = scenePrims(this.G); } catch (e) { console.error(e); this.status = 'COULD NOT READ ' + E.name; this.draw(); return; }
    const M = this.M; M.full = M.I.length / 3; this.target = M.full; this.tris = M.full;
    M.part = new Int32Array(M.P.length / 3); M.prims.forEach((p, k) => M.part.fill(k, p.vbase, p.vbase + p.vcount));
    // one material per part: its texture shrunk to TEX_PX (shared between parts that use the same picture), or its colour
    const shared = new Map(); this.status = 'LOADING TEXTURES...'; this.draw();
    for (const p of M.prims) {
      let mat = null;
      if (p.image) { if (!shared.has(p.image.key)) shared.set(p.image.key, await this.texture(p.image)); const t = shared.get(p.image.key); if (t) mat = g.gfx.textured(t, null, p.color); }
      p.mat = mat || g.gfx.color(p.color);
    }
    if (!this.active || this.list[this.i] !== E) return;
    this.root = g.gfx.node(null, 'meshedit-model'); this.place(); this.build(M.I, null); g.needTune = true;
    this.status = 'WORKING OUT THE SIMPLIFICATION...'; this.draw(); this.prep();
  }
  async texture(im) {   // the picture, shrunk to fit TEX_PX, as an engine texture (canvas: the same path as the game's panels)
    if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return null;
    try {
      const bmp = await createImageBitmap(new Blob([im.bytes], { type: im.mime })), k = Math.min(1, TEX_PX / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); const t = this.g.gfx.canvasTexture(c); if (t) this.textures.push(t); return t;
    } catch (e) { console.warn('mesh editor texture', e); return null; }
  }
  // stand it in the bay, 1.8 m tall, feet on the floor, facing back up the corridor (TURN 90 adds to that)
  place() {
    const M = this.M, B = DOJO.rigBay; if (!this.root || !M) return;
    const s = HEIGHT / Math.max(1e-6, M.hi[1] - M.lo[1]), c = [(M.lo[0] + M.hi[0]) / 2, M.lo[1], (M.lo[2] + M.hi[2]) / 2];
    const base = B ? B.pos : [0, 0, 0], q = qyaw((B ? B.yaw : 0) + this.yawOff);
    this.root.setRotationWorld(q); this.root.setScalingLocal([s, s, s]);
    this.root.setPositionWorld(sub([base[0], 0.01, base[2]], qrot(q, [c[0] * s, c[1] * s, c[2] * s])));
  }
  // the meshes for one index list (keep: which of the original faces it holds, in order; null = all of them)
  build(I, keep) {
    const g = this.g, M = this.M; for (const p of this.parts) p.o.destroy(); this.parts = [];
    const per = M.prims.map(() => []); let n = 0, pi = 0;
    for (let f = 0; f < M.full; f++) {
      if (keep && !keep[f]) continue;
      while (f >= M.prims[pi].start + M.prims[pi].count) pi++;
      per[pi].push(I[n * 3], I[n * 3 + 1], I[n * 3 + 2]); n++;
    }
    this.per = per;
    M.prims.forEach((p, k) => {
      const L = per[k]; if (!L.length) return;
      const map = new Map(), pos = [], nrm = [], uv = [], idx = new Array(L.length);
      L.forEach((v, j) => { let m = map.get(v); if (m === undefined) { m = map.size; map.set(v, m); pos.push(M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]); nrm.push(M.N[v * 3], M.N[v * 3 + 1], M.N[v * 3 + 2]); uv.push(M.UV[v * 2], 1 - M.UV[v * 2 + 1]); } idx[j] = m; });
      const vc = map.size, mesh = g.gfx.mesh({ vertexCount: vc, pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv), idx: vc > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) });
      const o = g.gfx.node(this.root, 'meshedit-part'); o.addComponent('mesh', { mesh, material: p.mat }); this.parts.push({ o, mesh });
    });
    g.needTune = true;
  }
  // the collapse order: in a web worker in the browser (off the frame), inline where there is none (tests)
  prep() {
    const M = this.M, E = this.list[this.i];
    if (typeof Worker !== 'undefined' && typeof location !== 'undefined') {
      if (this.worker) this.worker.terminate();
      const w = this.worker = new Worker('simplify-worker.js', { type: 'module' });
      w.onmessage = (e) => { if (this.worker !== w) return; const m = e.data;
        if (m.t === 'progress') { this.status = 'WORKING OUT THE SIMPLIFICATION... ' + m.live.toLocaleString(); this.draw(); }
        else if (m.t === 'ready') { this.S = { min: m.min, max: m.max }; this.ready(E); }
        else if (m.t === 'mesh') { this.busy = false; this.tris = m.tris; this.build(m.I, m.keep); this.draw(); this.flushPending(); } };
      w.onerror = (e) => { console.error(e); this.status = 'SIMPLIFIER FAILED TO START'; this.draw(); };
      w.postMessage({ t: 'prep', P: M.P, UV: M.UV, I: M.I, part: M.part, floor: 300 });
    } else {
      const I = weld(M.P, M.UV, M.I, M.part), S = prepare(M.P, I, 300);
      this.S = { min: S.live[S.live.length - 1], max: S.live[0], run: t => at(S, I, t) }; this.ready(E);
    }
  }
  ready(E) { if (this.list[this.i] !== E) return; this.status = `${E.name}: ${this.S.min.toLocaleString()} TO ${this.S.max.toLocaleString()} TRIANGLES - SLIDE OR TAP THE BUTTONS`; this.draw(); }
  // ask for a triangle count (one at a time: while one is being built the newest request waits)
  set(t) {
    if (!this.S) return; this.target = Math.round(Math.max(this.S.min, Math.min(this.S.max, t))); this.draw();
    if (this.busy) { this.pending = this.target; return; }
    this.busy = true;
    if (this.S.run) { const r = this.S.run(this.target); this.busy = false; this.tris = r.tris; this.build(r.I, r.keep); this.draw(); }
    else this.worker.postMessage({ t: 'at', target: this.target });
  }
  flushPending() { if (this.pending !== null) { const t = this.pending; this.pending = null; this.set(t); } }
  // the reduced .glb: the original file with each part's new triangle list (vertices, skin and textures as they were)
  glb() {
    const M = this.M, seen = new Set(), idx = [];
    M.prims.forEach((p, k) => { const key = p.mesh + ':' + p.prim; if (seen.has(key)) return; seen.add(key); idx.push({ mesh: p.mesh, prim: p.prim, I: (this.per[k] || []).map(v => v - p.vbase) }); });
    return withIndices(this.G, idx);
  }
  async save(thenRig = false) {
    const E = this.list[this.i]; if (!E || !this.M || !this.S) return;
    const pin = this.g.store.get('handsPin', ''); if (!pin) { this.status = 'SET YOUR PIN ONCE IN THE HAND EDITOR (EXPORT THERE)'; this.draw(); return; }
    this.status = 'SAVING ' + E.name + ' AT ' + this.tris.toLocaleString() + '...'; this.draw();
    try {
      const r = await fetch(`/api/models/${E.id}/saved?tris=${this.tris}`, { method: 'PUT', headers: { 'x-pin': pin, 'content-type': 'model/gltf-binary' }, body: this.glb() });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { this.status = 'SAVE FAILED: ' + String(j.error || r.status).toUpperCase(); this.draw(); return; }
      E.saved = { tris: this.tris }; this.status = `SAVED ${E.name} AT ${this.tris.toLocaleString()} TRIANGLES`; this.draw();
      if (thenRig) this.g.rigImported(E.id);
    } catch (e) { this.status = 'SAVE FAILED: NO CONNECTION'; this.draw(); }
  }
  buttons() {
    const B = [], b = (x, y, w, h, label, act, on = false) => B.push({ x, y, w, h, label, act, on }), n = this.list.length;
    b(20, 76, 150, 56, '< MODEL', () => n && this.load((this.i - 1 + n) % n)); b(180, 76, 150, 56, 'MODEL >', () => n && this.load((this.i + 1) % n));
    b(340, 76, 200, 56, 'ORIGINAL', () => this.S && this.set(this.S.max)); b(550, 76, 200, 56, 'TURN 90', () => { this.yawOff += Math.PI / 2; this.place(); });
    b(760, 76, 244, 56, 'CLOSE', () => this.g.closeMeshEditor());
    [['-10K', -10000], ['-1K', -1000], ['+1K', 1000], ['+10K', 10000]].forEach(([l, d], k) => b(20 + k * 120, 316, 110, 56, l, () => this.set(this.target + d)));
    [5000, 10000, 20000, 40000].forEach((t, k) => b(520 + k * 122, 316, 112, 56, t / 1000 + 'K', () => this.set(t), Math.abs(this.target - t) < 50));
    b(20, 392, 320, 60, 'SAVE', () => this.save(false)); b(352, 392, 320, 60, 'SAVE + RIG IT', () => this.save(true));
    return B;
  }
  // the slider: x along the bar sets the count (min at the left, the original at the right)
  bar() { return { x: 20, y: 236, w: 984, h: 56 }; }
  fromBar(x) { const R = this.bar(), u = Math.max(0, Math.min(1, (x - R.x) / R.w)); return this.S.min + u * (this.S.max - this.S.min); }
  draw() {
    const P = this.panel, g = P.g, W = P.cw, H = P.ch; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,12,4,0.94)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = GREEN; g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6);
    const E = this.list[this.i];
    P.text('MESH EDITOR', 24, 44, 34, '#d8ffe0'); P.text(E ? `${E.name}  (${this.i + 1}/${this.list.length})${E.saved ? '  SAVED ' + E.saved.tris.toLocaleString() : ''}` : '', 300, 44, 22, GREEN);
    if (this.M) {
      const c = this.tris <= BUDGET[0] ? GREEN : this.tris <= BUDGET[1] ? '#ffcc33' : '#ff5544';
      P.text(this.tris.toLocaleString() + ' TRIANGLES', 24, 186, 44, c);
      P.text('OF ' + this.M.full.toLocaleString() + (this.tris > BUDGET[0] ? '   (OVER 40K FOR A HERO)' : ''), 520, 190, 22, DIM);
    }
    const R = this.bar(); g.fillStyle = 'rgba(0,30,8,0.85)'; g.fillRect(R.x, R.y, R.w, R.h); g.strokeStyle = GREEN; g.lineWidth = 2; g.strokeRect(R.x, R.y, R.w, R.h);
    if (this.S) {
      const u = (this.target - this.S.min) / Math.max(1, this.S.max - this.S.min), x = R.x + u * R.w;
      g.fillStyle = 'rgba(53,255,107,0.35)'; g.fillRect(R.x, R.y, u * R.w, R.h); g.fillStyle = '#ffffff'; g.fillRect(x - 5, R.y - 6, 10, R.h + 12);
      for (const t of BUDGET) { if (t <= this.S.min || t >= this.S.max) continue; const bx = R.x + (t - this.S.min) / (this.S.max - this.S.min) * R.w; g.fillStyle = t === BUDGET[0] ? '#ffcc33' : '#ff5544'; g.fillRect(bx - 1, R.y, 3, R.h); }
    }
    this.buttons().forEach(B => { g.fillStyle = B.on ? 'rgba(53,255,107,0.35)' : 'rgba(0,30,8,0.85)'; g.fillRect(B.x, B.y, B.w, B.h); g.strokeStyle = B.on ? '#c8ffd4' : GREEN; g.lineWidth = 2; g.strokeRect(B.x, B.y, B.w, B.h); P.text(B.label, B.x + B.w / 2, B.y + B.h / 2, 22, B.on ? '#ffffff' : GREEN, 'center'); });
    P.text(this.status, W / 2, H - 22, 18, DIM, 'center'); P.dirty = true; P.flush();
  }
  // panel coordinates of a fingertip touching the panel (or null)
  touchXY(p) {
    const o = this.panel.obj, q = o.getRotationWorld([0, 0, 0, 1]), c = o.getPositionWorld([0, 0, 0]), l = qrot(qconj(q), sub(p, c)), P = this.panel;
    if (l[2] > 0.015 || l[2] < -0.04 || Math.abs(l[0]) > P.w / 2 || Math.abs(l[1]) > P.h / 2) return null;
    return { x: (l[0] / P.w + 0.5) * P.cw, y: (0.5 - l[1] / P.h) * P.ch };
  }
  press(px, first) {   // a touch or laser at panel pixel px: the bar drags; buttons fire once per press
    const R = this.bar();
    if (this.S && px.x >= R.x - 10 && px.x <= R.x + R.w + 10 && px.y >= R.y - 14 && px.y <= R.y + R.h + 14) { const t = this.fromBar(px.x); if (Math.abs(t - this.target) > 20) this.set(t); return; }
    if (!first || this.cool > 0) return;
    const k = this.buttons().findIndex(B => px.x >= B.x && px.x <= B.x + B.w && px.y >= B.y && px.y <= B.y + B.h);
    if (k >= 0) { this.buttons()[k].act(); this.cool = 0.25; this.draw(); }
  }
  tick(dt) {
    if (!this.active) return;
    const g = this.g, I = g.input; this.cool = Math.max(0, (this.cool || 0) - dt); this.held = this.held || {};
    for (const s of ['L', 'R']) {
      const t = I[s].tracked; let px = null;
      if (t) px = this.touchXY(g.toWorld(t.tips[1]));
      else if (I.xr && I[s].on && I.down(I[s], 'trigger')) { const h = g.ray(I[s]); px = this.panel.hit(h.pos, qrot(h.quat, [0, 0, -1])); }
      if (px) this.press(px, !this.held[s]);
      this.held[s] = !!px;
    }
  }
}
