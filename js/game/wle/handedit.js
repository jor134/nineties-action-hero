// DEV: HAND EDITOR (the Matrix terminal, in the dojo). Put the controllers down and your hero's hands copy your tracked fingers;
// snap your own open hand, fist and gun grip as his; nudge any joint's bend, a finger's twist, where a joint bends from, and
// how the hand sits on the controller. Poke the buttons with a fingertip (or point a controller and pull the trigger).
// SAVE keeps it on this headset; EXPORT sends it to the server (PIN: the Worker secret HANDS_PIN) for everyone.
import { Panel, GREEN, DIM } from './ui.js';
import { qrot, qconj, sub, add, scale, norm, qfromTo, dist, dot, cross, qmul, qaxis, qnorm } from '../math.js';
import { setActive } from './gfx.js';
import { Geo } from '../geo.js';
import { HEROES } from '../heroes.js';
import { FINGER_NAMES, handsFor, setHands, MODEL_REV } from '../hands.js';
import { pinched } from './input.js';

const D2R = Math.PI / 180;
// one colour per finger, thumb to pinky in rainbow order: his dots, your fitted hand's bones and the FINGER buttons all match
export const FINGER_COLS = [[1, 0.22, 0.22], [1, 0.62, 0.1], [1, 0.95, 0.2], [0.25, 1, 0.35], [0.35, 0.6, 1]];
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;
// WebXR's 25 hand joints: 0 wrist, then the thumb (4), index, middle, ring, little finger (5 each); bones between them and across the knuckles
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [8, 9], [0, 10], [10, 11], [11, 12], [12, 13], [13, 14], [0, 15], [15, 16], [16, 17], [17, 18], [18, 19], [0, 20], [20, 21], [21, 22], [22, 23], [23, 24], [6, 11], [11, 16], [16, 21]];
export class HandEditor {
  constructor(game) {
    this.g = game; this.panel = new Panel(game.gfx, null, 1.0, 0.75, 1024, 'hand-editor'); this.panel.show(false);
    // the ghost hands (as in PitSide): your tracked hand as joints and bones in cyan, laid over the hero's hand, with the hero's own
    // joints (where each bends from) as dots coloured by finger, so you can line his up with yours
    const G = game.gfx, cube = G.mesh(new Geo().box([-0.5, -0.5, -0.5], [0.5, 0.5, 0.5], 1).finish()), stick = G.mesh(new Geo().box([-0.5, -0.5, 0], [0.5, 0.5, 1], 1).finish());
    const cyan = G.glow([0.25, 0.95, 1, 1]), tip = G.glow([1, 1, 1, 1]), fcol = FINGER_COLS.map(c => G.glow([...c, 1]));
    this.mats = { cyan, fcol };
    const mk = (mesh, mat) => { const o = G.node(null, 'ghost'); o.addComponent('mesh', { mesh, material: mat }); setActive(o, false); return o; };
    this.ghost = ['L', 'R'].map(() => ({ joints: Array.from({ length: 25 }, (_, k) => mk(cube, [4, 9, 14, 19, 24].includes(k) ? tip : cyan)), bones: BONES.map(() => mk(stick, cyan)), hero: Array.from({ length: 16 }, () => mk(cube, cyan)) }));
    this.ghostOn = true; this.clear = true; this.side = 'R';   // clear: his hands turn see-through while the ghost shows
    this.dots = []; this.grab = null;   // side: the hand you're fitting (the other one is mirrored); the other hand pinches his coloured dots
    this.active = false; this.view = 'live'; this.f = 1; this.n = 0; this.page = 'main'; this.pin = ''; this.status = ''; this.poke = {}; this.cool = 0; this.hover = -1;
  }
  get rig() { return (HEROES[this.g.heroId] || {}).rig; }
  open() {
    const g = this.g; this.active = true; this.page = 'main'; this.d = handsFor(this.rig); this.status = 'PUT THE CONTROLLERS DOWN TO USE YOUR OWN HANDS';
    const h = g.headWorld(), y = g.headYaw(), f = [-Math.sin(y), 0, -Math.cos(y)];
    this.panel.place([h[0] + f[0] * 0.55, h[1] - 0.42, h[2] + f[2] * 0.55], y); this.panel.show(true); this.draw();
  }
  close() { this.active = false; this.panel.show(false); this.hideGhost(); }
  hideGhost() { for (const H of this.ghost) for (const o of [...H.joints, ...H.bones, ...H.hero]) setActive(o, false); }
  hero(step) {
    const ids = Object.keys(HEROES), i = (ids.indexOf(this.g.heroId) + step + ids.length) % ids.length;
    this.g.setHero(ids[i]); if (this.g.movesBoard) this.g.movesBoard.show(false); this.d = handsFor(this.rig); this.status = 'EDITING ' + HEROES[ids[i]].name;
  }
  commit() { setHands(this.rig, this.d); this.dirty = true; }
  tracking() { return !!(this.g.input[this.side] && this.g.input[this.side].tracked); }
  // MATCH MY HAND: hold the fitted hand open and flat; his hand is turned and moved so his knuckles sit on your tracked knuckles,
  // pointing the way your hand points (wrist to middle knuckle, across the knuckles), and that offset is kept as his `track` (SAVE / EXPORT to keep it)
  match() {
    const g = this.g, s = this.side, t = g.input[s].tracked, B = g.body, W = B && B.wrist0 && B.wrist0[s];
    if (!t || !t.pts || t.pts.length < 22) { this.status = 'PUT THE CONTROLLERS DOWN: MATCH NEEDS YOUR TRACKED ' + (s === 'R' ? 'RIGHT' : 'LEFT') + ' HAND'; return; }
    if (!W || !W.f1) { this.view = 'live'; this.status = 'SHOWING LIVE - PRESS MATCH HAND AGAIN'; return; }
    const F = B.fingers[s], P = o => o.getPositionWorld([0, 0, 0]), names = ['index', 'middle', 'ring', 'pinky'].filter(n => F[n]), idx = { index: 6, middle: 11, ring: 16, pinky: 21 };
    const hp = [P(B.b['hand' + s]), ...names.map(n => P(F[n][0]))], tp = [g.toWorld(t.pts[0]), ...names.map(n => g.toWorld(t.pts[idx[n]]))];
    const ctr = a => scale(a.reduce((u, v) => add(u, v), [0, 0, 0]), 1 / a.length), ch = ctr(hp.slice(1)), ct = ctr(tp.slice(1));   // the knuckles on yours (his palm may be longer: the wrist gives way)
    const frame = a => { const fw = sub(a[1 + names.indexOf('middle')], a[0]), ac = sub(a[a.length - 1], a[1]); return [fw, ac]; };
    const [fh, ah] = frame(hp), [ft, at] = frame(tp), R = alignTo(fh, ah, ft, at);
    const nf = qrot(R, W.f1), nb = qrot(R, W.b1), npos = add(ct, qrot(R, sub(hp[0], ch)));
    const co = v => [dot(v, W.f), dot(v, W.b), dot(v, W.c)], c1 = co(nf), c2 = co(nb);
    this.d.track = { pos: co(sub(npos, W.p)).map(v => Math.round(v * 2000) / 2000), rot: matQuat(c1, c2, cross(c1, c2)) };
    this.commit(); this.status = 'MATCHED TO YOUR HAND - CHECK IT, NUDGE WITH ON WRIST / TURN, SAVE TO KEEP';
  }
  table() { return this.view === 'fist' ? 'fist' : this.view === 'grip' ? 'grip' : 'open'; }
  // what each hand of the hero shows: your tracked fingers (LIVE) or one of his tables
  wantFor(tracked) {
    if (this.view === 'live') return tracked ? { live: tracked.flex } : { table: 'open' };
    return { table: this.view };
  }
  snap(which) {
    const I = this.g.input, other = this.lastPoke === 'L' ? I.R : I.L, t = (other.tracked || I.R.tracked || I.L.tracked);
    if (!t) { this.status = 'NO TRACKED HAND: PUT THE CONTROLLERS DOWN'; return; }
    const tbl = t.flex.map(r => r.slice());
    if (which === 'grip') this.d.grip = tbl; else this.d[which] = tbl;
    this.commit(); this.view = which; this.status = 'SNAPPED YOUR ' + which.toUpperCase() + ' FROM YOUR ' + (t === I.R.tracked ? 'RIGHT' : 'LEFT') + ' HAND';
  }
  bend(dd) {
    const tb = this.table();
    if (tb === 'grip' && !this.d.grip) this.d.grip = this.d.open.map((o, f) => o.map((v, k) => v + 0.9 * (this.d.fist[f][k] - v)));
    this.d[tb][this.f][this.n] += dd * D2R; this.commit();
  }
  buttons() {
    const B = [], b = (x, y, w, h, label, act, on = false, col = null) => B.push({ x, y, w, h, label, act, on, col });
    if (this.page === 'pin') {
      for (let i = 0; i < 10; i++) b(212 + (i % 5) * 122, 260 + Math.floor(i / 5) * 100, 110, 86, String(i), () => { if (this.pin.length < 8) this.pin += i; });
      b(212, 470, 230, 80, 'DELETE', () => { this.pin = this.pin.slice(0, -1); }); b(456, 470, 230, 80, 'SEND', () => this.export()); b(700, 470, 110, 80, 'BACK', () => { this.page = 'main'; });
      return B;
    }
    b(400, 14, 152, 52, !this.ghostOn ? 'GHOST OFF' : this.clear ? 'GHOST+CLEAR' : 'GHOST ON', () => { if (!this.ghostOn) { this.ghostOn = true; this.clear = true; } else if (this.clear) this.clear = false; else { this.ghostOn = false; this.hideGhost(); } }, this.ghostOn);
    b(560, 14, 140, 52, '< HERO', () => this.hero(-1)); b(708, 14, 140, 52, 'HERO >', () => this.hero(1)); b(856, 14, 150, 52, 'CLOSE', () => this.g.closeHandEditor());
    ['live', 'open', 'fist', 'grip'].forEach((v, i) => b(180 + i * 150, 84, 140, 52, v.toUpperCase(), () => { this.view = v; }, this.view === v));
    b(790, 84, 214, 52, this.side === 'R' ? 'FIT: RIGHT HAND' : 'FIT: LEFT HAND', () => { this.side = this.side === 'R' ? 'L' : 'R'; this.hideGhost(); this.status = 'FITTING YOUR ' + (this.side === 'R' ? 'RIGHT' : 'LEFT') + ' HAND - PINCH HIS COLOURED DOTS WITH THE OTHER'; });
    ['open', 'fist', 'grip'].forEach((v, i) => b(180 + i * 148, 152, 142, 52, 'SNAP ' + v.toUpperCase(), () => this.snap(v)));
    b(624, 152, 158, 52, 'MATCH HAND', () => this.match());
    // WRIST TWIST: rolls his hand about its length to match yours under hand tracking (kept on this headset, all heroes)
    [-1, 1].forEach((sg, j) => b(790 + j * 110, 152, 104, 52, 'TWIST ' + (sg < 0 ? '-' : '+'), () => { const r = Math.round(this.g.store.get('trackRoll', 0) / D2R) + sg * 5; this.g.store.set('trackRoll', r * D2R); this.status = 'WRIST TWIST ' + r + '° (HAND TRACKING)'; }));
    FINGER_NAMES.forEach((nm, i) => b(180 + i * 122, 220, 114, 52, nm, () => { this.f = i; }, this.f === i, css(FINGER_COLS[i])));
    [0, 1, 2].forEach(i => b(810 + i * 66, 220, 58, 52, String(i + 1), () => { this.n = i; }, this.n === i));
    [-5, -1, 1, 5].forEach((v, i) => b(180 + i * 92 + (i > 1 ? 210 : 0), 288, 84, 52, (v > 0 ? '+' : '') + v, () => this.bend(v)));
    [-5, -1, 1, 5].forEach((v, i) => b(180 + i * 92 + (i > 1 ? 210 : 0), 356, 84, 52, (v > 0 ? '+' : '') + v, () => { this.d.twist[this.f] += v * D2R; this.commit(); }));
    ['ALONG', 'BACK', 'ACROSS'].forEach((nm, k) => [-1, 1].forEach((sg, j) => b(180 + k * 280 + j * 70, 424, 62, 52, sg < 0 ? '-' : '+', () => { this.d.pivot[this.f][this.n][k] += sg * 0.002; this.commit(); })));
    // ON GRIP / TURN: with your fitted hand tracked they move his hand against your wrist (track), else on the controller (place)
    ['FWD', 'UP', 'SIDE'].forEach((nm, k) => [-1, 1].forEach((sg, j) => b(180 + k * 280 + j * 70, 500, 62, 52, sg < 0 ? '-' : '+', () => { if (this.tracking()) { this.d.track.pos[k] += sg * 0.005; this.commit(); return; } const ax = [2, 1, 0][k], s2 = k === 0 ? -sg : sg; this.d.place.kn[ax] += s2 * 0.005; this.commit(); })));
    ['PITCH', 'YAW', 'ROLL'].forEach((nm, k) => [-1, 1].forEach((sg, j) => b(180 + k * 280 + j * 70, 568, 62, 52, sg < 0 ? '-' : '+', () => { if (this.tracking()) { this.d.track.rot = qnorm(qmul(this.d.track.rot, qaxis([[0, 0, 1], [0, 1, 0], [1, 0, 0]][k], sg * 3 * D2R))); this.commit(); return; } this.d.place.rot[k] += sg * 3 * D2R; this.commit(); })));
    b(20, 650, 230, 60, 'RESET FINGER', () => { const z = handsFor('__none__'); for (const t of ['open', 'fist']) this.d[t][this.f] = z[t][this.f]; if (this.d.grip) this.d.grip[this.f] = z.fist[this.f].slice(); this.d.twist[this.f] = 0; this.d.pivot[this.f] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; this.commit(); });
    b(262, 650, 230, 60, 'RESET HERO', () => { this.d = handsFor('__none__'); this.d.rev = MODEL_REV[this.rig] || 0; this.commit(); this.status = 'BACK TO THE BUILT-IN HAND'; });
    b(504, 650, 230, 60, 'SAVE (HEADSET)', () => { this.g.saveHandsLocal(this.rig, this.d); this.status = 'SAVED ON THIS HEADSET'; });
    b(746, 650, 258, 60, 'EXPORT (ALL)', () => { this.pin = this.g.store.get('handsPin', ''); if (this.pin) this.export(); else this.page = 'pin'; });
    return B;
  }
  async export() {
    this.page = 'main'; this.status = 'SENDING...'; this.draw();
    try {
      const r = await fetch('/api/hands', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: this.pin, hero: this.rig, data: this.d }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { this.g.store.set('handsPin', this.pin); this.g.saveHandsLocal(this.rig, null); this.status = 'EXPORTED - EVERYONE GETS THIS HAND (REV ' + j.rev + ')'; }
      else { this.status = 'EXPORT FAILED: ' + String(j.error || r.status).toUpperCase(); if (r.status === 401) this.g.store.set('handsPin', ''); }
    } catch (e) { this.status = 'EXPORT FAILED: NO CONNECTION'; }
    this.draw();
  }
  draw() {
    const P = this.panel, g = P.g, W = P.cw, H = P.ch; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,12,4,0.94)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = GREEN; g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6);
    const hero = HEROES[this.g.heroId] || {}, d = this.d, deg = v => Math.round(v / D2R) + '°', mm = v => Math.round(v * 1000) + 'MM';
    P.text('HAND EDITOR', 24, 40, 34, '#d8ffe0'); P.text(hero.name || '', 245, 40, 18, GREEN);
    if (this.page === 'pin') { P.text('EXPORT PIN (THE WORKER SECRET HANDS_PIN)', W / 2, 150, 28, '#ffffff', 'center'); P.text('*'.repeat(this.pin.length) || '-', W / 2, 210, 40, GREEN, 'center'); }
    else {
      const lab = (s, y) => P.text(s, 24, y + 26, 20, DIM);
      lab('SHOW', 84); lab('SNAP', 152); lab('FINGER', 220); P.text('JOINT', 800, 246, 18, DIM, 'right'); P.text('1 KNUCKLE  3 TIP', 1004, 290, 14, DIM, 'right');
      lab('BEND', 288); P.text(`${FINGER_NAMES[this.f]} ${this.n + 1} (${this.table().toUpperCase()}): ${deg(d[this.table()] ? d[this.table()][this.f][this.n] : d.open[this.f][this.n] + 0.9 * (d.fist[this.f][this.n] - d.open[this.f][this.n]))}`, 572, 314, 22, '#ffffff', 'center');
      lab('TWIST', 356); P.text(`${FINGER_NAMES[this.f]}: ${deg(d.twist[this.f])}`, 572, 382, 22, '#ffffff', 'center');
      lab('PIVOT', 424); ['ALONG', 'BACK', 'ACROSS'].forEach((nm, k) => P.text(`${nm} ${mm(d.pivot[this.f][this.n][k])}`, 180 + k * 280 + 142, 450, 18, '#ffffff'));
      if (this.tracking()) {   // his hand against your tracked wrist
        const T = d.track, ang = 2 * Math.acos(Math.min(1, Math.abs(T.rot[3])));
        lab('ON WRIST', 500); ['FWD', 'UP', 'SIDE'].forEach((nm, k) => P.text(`${nm} ${mm(T.pos[k])}`, 180 + k * 280 + 142, 526, 18, '#ffffff'));
        lab('TURN', 568); P.text(`PITCH  YAW  ROLL   (TURNED ${deg(ang)} IN ALL)`, 180 + 142, 594, 18, '#ffffff');
      } else {
        lab('ON GRIP', 500); ['FWD', 'UP', 'SIDE'].forEach((nm, k) => P.text(`${nm} ${mm(k === 0 ? -d.place.kn[2] : d.place.kn[[2, 1, 0][k]])}`, 180 + k * 280 + 142, 526, 18, '#ffffff'));
        lab('TURN', 568); ['PITCH', 'YAW', 'ROLL'].forEach((nm, k) => P.text(`${nm} ${deg(d.place.rot[k])}`, 180 + k * 280 + 142, 594, 18, '#ffffff'));
      }
      if (this.g.seeInfo) P.text(this.g.seeInfo, 245, 62, 14, DIM);
    }
    this.buttons().forEach((B, i) => {
      g.fillStyle = B.on ? 'rgba(53,255,107,0.35)' : i === this.hover ? 'rgba(53,255,107,0.2)' : 'rgba(0,30,8,0.85)'; g.fillRect(B.x, B.y, B.w, B.h);
      g.strokeStyle = B.col || (B.on ? '#c8ffd4' : GREEN); g.lineWidth = B.col ? (B.on ? 5 : 3) : 2; g.strokeRect(B.x, B.y, B.w, B.h);
      if (B.col) { g.fillStyle = B.col; g.fillRect(B.x + 4, B.y + B.h - 10, B.w - 8, 6); }
      P.text(B.label, B.x + B.w / 2, B.y + B.h / 2 - (B.col ? 3 : 0), Math.min(22, B.h * 0.42), B.col || (B.on ? '#ffffff' : GREEN), 'center');
    });
    P.text(this.status, W / 2, H - 22, 18, GREEN, 'center'); P.dirty = true; P.flush();
  }
  press(i) { const B = this.buttons()[i]; if (!B) return; this.g.sfx.play('ui_1', null, 0.5); B.act(); this.draw(); }
  // canvas pixel under a world point near the panel's face (a fingertip), or null
  touch(p) {
    const o = this.panel.obj, q = o.getRotationWorld([0, 0, 0, 1]), c = o.getPositionWorld([0, 0, 0]), l = qrot(qconj(q), sub(p, c)), P = this.panel;
    if (l[2] > 0.015 || l[2] < -0.04 || Math.abs(l[0]) > P.w / 2 || Math.abs(l[1]) > P.h / 2) return null;
    return { x: (l[0] / P.w + 0.5) * P.cw, y: (0.5 - l[1] / P.h) * P.ch };
  }
  at(px) { return px ? this.buttons().findIndex(B => px.x >= B.x && px.x <= B.x + B.w && px.y >= B.y && px.y <= B.y + B.h) : -1; }
  tick(dt) {
    if (!this.active) return;
    const g = this.g, I = g.input; this.cool = Math.max(0, this.cool - dt);
    // fingertips: a press when a tip moves onto a button
    for (const s of ['L', 'R']) {
      const t = I[s].tracked, tip = t ? g.toWorld(t.tips[1]) : null, i = tip ? this.at(this.touch(tip)) : -1;
      if (i >= 0 && i !== this.poke[s] && this.cool <= 0) { this.lastPoke = s; this.press(i); this.cool = 0.25; }
      this.poke[s] = i;
    }
    // a controller: point and pull the trigger
    const h = g.ray ? g.ray(g.gunHand) : null;
    if (h && I.xr && I.R.on && !I.R.tracked) {
      const px = this.panel.hit(h.pos, qrot(h.quat, [0, 0, -1])), i = this.at(px);
      if (i !== this.hover) { this.hover = i; this.draw(); }
      if (i >= 0 && I.pressed(g.gunHand, 'trigger')) { this.lastPoke = g.gunSide; this.press(i); }
    }
    if (this.dirty) { this.dirty = false; this.draw(); }
    this.g.seeThrough(this.ghostOn && this.clear);
    if (this.ghostOn) this.drawGhost();
    this.pinchDrag();
  }
  // the other hand: pinch a coloured dot (thumb and index tips together, within 4.5 cm of it) and drag it; the joint then bends from
  // there. Release to drop it. Clamped to 3 cm from the joint.
  pinchDrag() {
    const g = this.g, other = this.side === 'R' ? 'L' : 'R', t = g.input[other].tracked;
    if (!t) { this.grab = null; return; }
    const p = g.toWorld([(t.tips[0][0] + t.tips[1][0]) / 2, (t.tips[0][1] + t.tips[1][1]) / 2, (t.tips[0][2] + t.tips[1][2]) / 2]);
    if (!this.grab) {
      // the nearest dot within 4.5 cm of the pinch grows; close the pinch on it to grab it
      let best = null, bd = 0.045;
      for (const D of this.dots) { const d = dist(D.pos, p); if (d < bd) { bd = d; best = D; } }
      if (best && best.o) best.o.setScalingLocal([0.014, 0.014, 0.014]);   // grows to show it's in reach
      const now = pinched(t, this.pinchHeld), start = now && !this.pinchHeld; this.pinchHeld = now;
      if (!start || !best) return;
      this.grab = best; this.f = best.f5; this.n = best.n; this.status = 'MOVING ' + FINGER_NAMES[best.f5] + ' ' + (best.n + 1) + ' - LET GO TO DROP IT'; this.dirty = true;
      return;
    }
    if (!pinched(t, true)) { this.grab = null; this.pinchHeld = false; this.status = 'DROPPED - BEND YOUR FINGER TO CHECK, SAVE TO KEEP'; this.dirty = true; return; }
    const D = this.grab, J = D.J, jw = J.j.getPositionWorld([0, 0, 0]), pq = qconj(J.par.getRotationWorld([0, 0, 0, 1])), v = qrot(pq, sub(p, jw));
    let d = [v[0] * J.bf[0] + v[1] * J.bf[1] + v[2] * J.bf[2], v[0] * J.bb[0] + v[1] * J.bb[1] + v[2] * J.bb[2], v[0] * J.bc[0] + v[1] * J.bc[1] + v[2] * J.bc[2]];
    const l = Math.hypot(d[0], d[1], d[2]); if (l > 0.03) d = d.map(x => x * 0.03 / l);
    this.d.pivot[D.f5][D.n] = d.map(x => Math.round(x * 2000) / 2000); setHands(this.rig, this.d); this.dirty = true;
  }
  drawGhost() {
    const g = this.g, I = g.input, mat = (o, m) => { const c = o.getComponent('mesh'); if (c && c.material !== m) c.material = m; };
    this.dots = [];
    ['L', 'R'].forEach((s, hi) => {
      const H = this.ghost[hi], t = I[s].tracked;
      // both hands show as skeletons (you need to see the pinching hand to aim it); only the hand being fitted gets the hero's coloured dots
      if (!t || !t.pts) { for (const o of [...H.joints, ...H.bones]) setActive(o, false); }
      else {
        const W = t.pts.map(p => g.toWorld(p));
        W.forEach((p, k) => { const o = H.joints[k], r = Math.min(0.009, Math.max(0.004, (t.rad[k] || 0.008) * 0.8)); setActive(o, true); o.setPositionWorld(p); o.setScalingLocal([r, r, r]); });
        BONES.forEach(([a, b], k) => { const o = H.bones[k], fi = s === this.side && k < 24 ? (k < 4 ? 0 : 1 + Math.floor((k - 4) / 5)) : -1, d = sub(W[b], W[a]), l = Math.hypot(d[0], d[1], d[2]); mat(o, fi < 0 ? this.mats.cyan : this.mats.fcol[fi]); if (l < 1e-4) { setActive(o, false); return; } setActive(o, true); o.setPositionWorld(W[a]); o.setRotationWorld(qfromTo([0, 0, 1], norm(d))); o.setScalingLocal([fi < 0 ? 0.004 : 0.005, fi < 0 ? 0.004 : 0.005, l]); });
      }
      if (s !== this.side) { for (const o of H.hero) setActive(o, false); return; }
      // the hero's joints: where each one bends from now (moved pivots included)
      const Y = g.body && g.body.Y && g.body.Y[s], hj = Y ? [...Y.thumb, ...Y.fingers.flat()] : [];
      H.hero.forEach((o, k) => {
        const J = hj[k]; if (!J) { setActive(o, false); return; }
        const f5 = k < Y.thumb.length ? 0 : 1 + Math.floor((k - Y.thumb.length) / 3), n = k < Y.thumb.length ? k : (k - Y.thumb.length) % 3, d = this.d && this.d.pivot[f5] && this.d.pivot[f5][n];
        let p = J.j.getPositionWorld([0, 0, 0]);
        if (d && (d[0] || d[1] || d[2]) && J.par) p = add(p, qrot(J.par.getRotationWorld([0, 0, 0, 1]), scale(add(add(scale(J.bf, d[0]), scale(J.bb, d[1])), scale(J.bc, d[2])), 1)));
        const sel = f5 === this.f && n === this.n, r = sel ? (this.grab ? 0.012 : 0.01) : 0.0075 - n * 0.001; mat(o, this.mats.fcol[f5]); setActive(o, true); o.setPositionWorld(p); o.setScalingLocal([r, r, r]);
        this.dots.push({ f5, n, J, pos: p, o });
      });
    });
  }
}
// the rotation turning direction a (and the plane of a, b) onto c (and the plane of c, d)
function alignTo(a, b, c, d) {
  a = norm(a); c = norm(c); const q1 = qfromTo(a, c), p = qrot(q1, b);
  const x = norm(sub(p, scale(c, dot(p, c)))), y = norm(sub(d, scale(c, dot(d, c))));
  return qmul(qaxis(c, Math.atan2(dot(cross(x, y), c), dot(x, y))), q1);
}
// a quaternion from a rotation matrix given as its three columns
function matQuat(X, Y, Z) {
  const m00 = X[0], m10 = X[1], m20 = X[2], m01 = Y[0], m11 = Y[1], m21 = Y[2], m02 = Z[0], m12 = Z[1], m22 = Z[2], tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const S = Math.sqrt(tr + 1) * 2; q = [(m21 - m12) / S, (m02 - m20) / S, (m10 - m01) / S, 0.25 * S]; }
  else if (m00 > m11 && m00 > m22) { const S = Math.sqrt(1 + m00 - m11 - m22) * 2; q = [0.25 * S, (m01 + m10) / S, (m02 + m20) / S, (m21 - m12) / S]; }
  else if (m11 > m22) { const S = Math.sqrt(1 + m11 - m00 - m22) * 2; q = [(m01 + m10) / S, 0.25 * S, (m12 + m21) / S, (m02 - m20) / S]; }
  else { const S = Math.sqrt(1 + m22 - m00 - m11) * 2; q = [(m02 + m20) / S, (m12 + m21) / S, 0.25 * S, (m10 - m01) / S]; }
  return qnorm(q).map(v => Math.round(v * 1e5) / 1e5);
}
// the tracked wrist as the hand solve wants it (world): position, toward the fingers, out of the back of the hand
export function trackedWrist(game, t) {
  const rq = game.rootQuat(), f = qrot(rq, t.fwd), b = qrot(rq, t.back);   // the frame from the tracked joints (not the joint axes)
  // length: your wrist to middle fingertip along the bones (WebXR joints 0, 11-14; any pose gives the same), so the hero's hand
  // can be sized to yours
  const d = (a, c) => Math.hypot(t.pts[a][0] - t.pts[c][0], t.pts[a][1] - t.pts[c][1], t.pts[a][2] - t.pts[c][2]);
  const length = t.pts && t.pts.length >= 15 ? d(0, 11) + d(11, 12) + d(12, 13) + d(13, 14) : 0;
  return { pos: game.toWorld(t.wrist), f, b, length, roll: game.store ? game.store.get('trackRoll', 0) : 0 };
}
