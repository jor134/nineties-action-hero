// DEV: HAND EDITOR (the Matrix terminal, in the dojo). Put the controllers down and your hero's hands copy your tracked fingers;
// snap your own open hand, fist and gun grip as his; nudge any joint's bend, a finger's twist, where a joint bends from, and
// how the hand sits on the controller. Poke the buttons with a fingertip (or point a controller and pull the trigger).
// SAVE keeps it on this headset; EXPORT sends it to the server (PIN: the Worker secret HANDS_PIN) for everyone.
import { Panel, GREEN, DIM } from './ui.js';
import { qrot, qconj, sub } from '../math.js';
import { HEROES } from '../heroes.js';
import { FINGER_NAMES, handsFor, setHands } from '../hands.js';

const D2R = Math.PI / 180;
export class HandEditor {
  constructor(game) {
    this.g = game; this.panel = new Panel(game.gfx, null, 1.0, 0.75, 1024, 'hand-editor'); this.panel.show(false);
    this.active = false; this.view = 'live'; this.f = 1; this.n = 0; this.page = 'main'; this.pin = ''; this.status = ''; this.poke = {}; this.cool = 0; this.hover = -1;
  }
  get rig() { return (HEROES[this.g.heroId] || {}).rig; }
  open() {
    const g = this.g; this.active = true; this.page = 'main'; this.d = handsFor(this.rig); this.status = 'PUT THE CONTROLLERS DOWN TO USE YOUR OWN HANDS';
    const h = g.headWorld(), y = g.headYaw(), f = [-Math.sin(y), 0, -Math.cos(y)];
    this.panel.place([h[0] + f[0] * 0.55, h[1] - 0.42, h[2] + f[2] * 0.55], y); this.panel.show(true); this.draw();
  }
  close() { this.active = false; this.panel.show(false); }
  hero(step) {
    const ids = Object.keys(HEROES), i = (ids.indexOf(this.g.heroId) + step + ids.length) % ids.length;
    this.g.setHero(ids[i]); if (this.g.movesBoard) this.g.movesBoard.show(false); this.d = handsFor(this.rig); this.status = 'EDITING ' + HEROES[ids[i]].name;
  }
  commit() { setHands(this.rig, this.d); this.dirty = true; }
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
    const B = [], b = (x, y, w, h, label, act, on = false) => B.push({ x, y, w, h, label, act, on });
    if (this.page === 'pin') {
      for (let i = 0; i < 10; i++) b(212 + (i % 5) * 122, 260 + Math.floor(i / 5) * 100, 110, 86, String(i), () => { if (this.pin.length < 8) this.pin += i; });
      b(212, 470, 230, 80, 'DELETE', () => { this.pin = this.pin.slice(0, -1); }); b(456, 470, 230, 80, 'SEND', () => this.export()); b(700, 470, 110, 80, 'BACK', () => { this.page = 'main'; });
      return B;
    }
    b(560, 14, 140, 52, '< HERO', () => this.hero(-1)); b(708, 14, 140, 52, 'HERO >', () => this.hero(1)); b(856, 14, 150, 52, 'CLOSE', () => this.g.closeHandEditor());
    ['live', 'open', 'fist', 'grip'].forEach((v, i) => b(180 + i * 150, 84, 140, 52, v.toUpperCase(), () => { this.view = v; }, this.view === v));
    ['open', 'fist', 'grip'].forEach((v, i) => b(180 + i * 200, 152, 190, 52, 'SNAP ' + v.toUpperCase(), () => this.snap(v)));
    FINGER_NAMES.forEach((nm, i) => b(180 + i * 122, 220, 114, 52, nm, () => { this.f = i; }, this.f === i));
    [0, 1, 2].forEach(i => b(810 + i * 66, 220, 58, 52, String(i + 1), () => { this.n = i; }, this.n === i));
    [-5, -1, 1, 5].forEach((v, i) => b(180 + i * 92 + (i > 1 ? 210 : 0), 288, 84, 52, (v > 0 ? '+' : '') + v, () => this.bend(v)));
    [-5, -1, 1, 5].forEach((v, i) => b(180 + i * 92 + (i > 1 ? 210 : 0), 356, 84, 52, (v > 0 ? '+' : '') + v, () => { this.d.twist[this.f] += v * D2R; this.commit(); }));
    ['ALONG', 'BACK', 'ACROSS'].forEach((nm, k) => [-1, 1].forEach((sg, j) => b(180 + k * 280 + j * 70, 424, 62, 52, sg < 0 ? '-' : '+', () => { this.d.pivot[this.f][this.n][k] += sg * 0.002; this.commit(); })));
    ['FWD', 'UP', 'SIDE'].forEach((nm, k) => [-1, 1].forEach((sg, j) => b(180 + k * 280 + j * 70, 500, 62, 52, sg < 0 ? '-' : '+', () => { const ax = [2, 1, 0][k], s2 = k === 0 ? -sg : sg; this.d.place.kn[ax] += s2 * 0.005; this.commit(); })));
    ['PITCH', 'YAW', 'ROLL'].forEach((nm, k) => [-1, 1].forEach((sg, j) => b(180 + k * 280 + j * 70, 568, 62, 52, sg < 0 ? '-' : '+', () => { this.d.place.rot[k] += sg * 3 * D2R; this.commit(); })));
    b(20, 650, 230, 60, 'RESET FINGER', () => { const z = handsFor('__none__'); for (const t of ['open', 'fist']) this.d[t][this.f] = z[t][this.f]; if (this.d.grip) this.d.grip[this.f] = z.fist[this.f].slice(); this.d.twist[this.f] = 0; this.d.pivot[this.f] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; this.commit(); });
    b(262, 650, 230, 60, 'RESET HERO', () => { this.d = handsFor('__none__'); this.commit(); this.status = 'BACK TO THE BUILT-IN HAND'; });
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
    P.text('HAND EDITOR', 24, 40, 34, '#d8ffe0'); P.text(hero.name || '', 300, 40, 22, GREEN);
    if (this.page === 'pin') { P.text('EXPORT PIN (THE WORKER SECRET HANDS_PIN)', W / 2, 150, 28, '#ffffff', 'center'); P.text('*'.repeat(this.pin.length) || '-', W / 2, 210, 40, GREEN, 'center'); }
    else {
      const lab = (s, y) => P.text(s, 24, y + 26, 20, DIM);
      lab('SHOW', 84); lab('SNAP', 152); lab('FINGER', 220); P.text('JOINT', 800, 246, 18, DIM, 'right');
      lab('BEND', 288); P.text(`${FINGER_NAMES[this.f]} ${this.n + 1} (${this.table().toUpperCase()}): ${deg(d[this.table()] ? d[this.table()][this.f][this.n] : d.open[this.f][this.n] + 0.9 * (d.fist[this.f][this.n] - d.open[this.f][this.n]))}`, 572, 314, 22, '#ffffff', 'center');
      lab('TWIST', 356); P.text(`${FINGER_NAMES[this.f]}: ${deg(d.twist[this.f])}`, 572, 382, 22, '#ffffff', 'center');
      lab('PIVOT', 424); ['ALONG', 'BACK', 'ACROSS'].forEach((nm, k) => P.text(`${nm} ${mm(d.pivot[this.f][this.n][k])}`, 180 + k * 280 + 142, 450, 18, '#ffffff'));
      lab('ON GRIP', 500); ['FWD', 'UP', 'SIDE'].forEach((nm, k) => P.text(`${nm} ${mm(k === 0 ? -d.place.kn[2] : d.place.kn[[2, 1, 0][k]])}`, 180 + k * 280 + 142, 526, 18, '#ffffff'));
      lab('TURN', 568); ['PITCH', 'YAW', 'ROLL'].forEach((nm, k) => P.text(`${nm} ${deg(d.place.rot[k])}`, 180 + k * 280 + 142, 594, 18, '#ffffff'));
    }
    this.buttons().forEach((B, i) => {
      g.fillStyle = B.on ? 'rgba(53,255,107,0.35)' : i === this.hover ? 'rgba(53,255,107,0.2)' : 'rgba(0,30,8,0.85)'; g.fillRect(B.x, B.y, B.w, B.h);
      g.strokeStyle = B.on ? '#c8ffd4' : GREEN; g.lineWidth = 2; g.strokeRect(B.x, B.y, B.w, B.h); P.text(B.label, B.x + B.w / 2, B.y + B.h / 2, Math.min(22, B.h * 0.42), B.on ? '#ffffff' : GREEN, 'center');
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
  }
}
// the tracked wrist as the hand solve wants it (world): position, toward the fingers, out of the back of the hand
export function trackedWrist(game, t) {
  const rq = game.rootQuat(), q = t.quat;
  const f = qrot(rq, qrot(q, [0, 0, -1])), b = qrot(rq, qrot(q, [0, 1, 0]));
  return { pos: game.toWorld(t.wrist), f, b };
}
