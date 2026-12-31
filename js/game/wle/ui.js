// In-world UI drawn on canvases: the Matrix terminal (main menu), the wrist display, the floating banner and
// small labels over objectives. Each panel is a quad facing its +Z; hit() turns a world ray into canvas pixels.
import { Geo } from '../geo.js';
import { makeCanvas, setActive } from './gfx.js';
import { qrot, qconj, sub, qyaw } from '../math.js';

const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789ABCDEF';
export const GREEN = '#35ff6b', DIM = '#0f7a2c';

export class Panel {

  // key: a panel rebuilt with its level (dojo signs, name plates) takes back the canvas and texture it had last time. Textures are
  // never freed and all share one atlas: making new ones each time the dojo was entered filled it (signs, then the dam's
  // backdrop, went missing)
  constructor(gfx, parent, w, h, px = 1024, name = 'panel', key = null) {
    this.w = w; this.h = h; this.cw = px; this.ch = Math.round(px * h / w);
    const K = key && key + ':' + this.cw + 'x' + this.ch, C = gfx.panelCache || (gfx.panelCache = new Map()), old = K && C.get(K);
    if (old) { this.canvas = old.canvas; this.tex = old.tex; this.mat = old.mat; }
    else { this.canvas = makeCanvas(this.cw, this.ch); this.tex = gfx.canvasTexture(this.canvas); this.mat = this.tex ? gfx.screen(this.tex) : gfx.glow([0, 0.2, 0, 1]); if (K) C.set(K, { canvas: this.canvas, tex: this.tex, mat: this.mat }); }
    this.g = this.canvas.getContext('2d');
    const geo = new Geo(); geo.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], 1, [0, 0, 1, 0, 1, 1, 0, 1]);   // Wonderland uploads canvases bottom row first
    this.obj = gfx.draw(parent, geo, this.mat, name); this.dirty = true; this.visible = true;
  }
  place(pos, yaw) { this.obj.setPositionWorld(pos); this.obj.setRotationWorld(qyaw(yaw)); return this; }
  show(v) {
    if (v !== this.visible) { this.visible = v; setActive(this.obj, v); }
  }
  flush() { if (this.dirty && this.tex) { try { this.tex.update(); } catch (e) { /* texture lost */ } } this.dirty = false; }
  // world ray -> canvas pixel {x, y, t} or null
  hit(o, d) {
    if (!this.visible) return null;
    const q = this.obj.getRotationWorld([0, 0, 0, 1]), p = this.obj.getPositionWorld([0, 0, 0]), iq = qconj(q);
    const lo = qrot(iq, sub(o, p)), ld = qrot(iq, d); if (ld[2] >= -1e-6 || lo[2] <= 0) return null;
    const t = -lo[2] / ld[2], x = lo[0] + ld[0] * t, y = lo[1] + ld[1] * t;
    if (Math.abs(x) > this.w / 2 || Math.abs(y) > this.h / 2) return null;
    return { x: (x / this.w + 0.5) * this.cw, y: (0.5 - y / this.h) * this.ch, t };
  }
  // a text's width at a size (monospace: about 0.6 of the size a character where the canvas can't measure), and the size that fits room
  width(s, size) { const g = this.g; g.font = `bold ${size}px monospace`; const m = g.measureText && g.measureText(s); return m && m.width ? m.width : s.length * size * 0.6; }
  fit(s, size, room) { const w = this.width(s, size); return w > room ? Math.max(10, Math.floor(size * room / w)) : size; }
  text(s, x, y, size, color = GREEN, align = 'left', font = 'monospace') { const g = this.g; g.font = `bold ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
}

// The terminal: green digital rain behind a menu of boxes. pages: main, join (code keypad), result
export class MatrixMenu extends Panel {
  constructor(gfx, parent, w, h) {
    super(gfx, parent, w, h, 1024, 'matrix-menu');
    this.cols = Array.from({ length: Math.ceil(this.cw / 18) }, () => ({ y: Math.random() * -this.ch, v: 60 + Math.random() * 160 }));
    this.rain = makeCanvas(this.cw, this.ch); this.rg = this.rain.getContext('2d'); this.rg.fillStyle = '#000'; this.rg.fillRect(0, 0, this.cw, this.ch);
    this.page = 'main'; this.items = []; this.hover = -1; this.code = ''; this.status = ''; this.title = 'DANGER BACK: NEVER LOOK BACK'; this.sub = 'SELECT YOUR MISSION'; this.acc = 0; this.info = [];
  }
  setItems(items) { this.items = items; this.dirty = true; }
  update(dt) {
    this.acc += dt; if (this.acc < 1 / 15 || !this.visible) return; const step = this.acc; this.acc = 0;
    const g = this.rg; g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, this.cw, this.ch); g.font = 'bold 18px monospace';
    this.cols.forEach((c, i) => {
      c.y += c.v * step; if (c.y > this.ch + 40) { c.y = -Math.random() * 300; c.v = 60 + Math.random() * 160; }
      g.fillStyle = '#c8ffd4'; g.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], i * 18, c.y);
      g.fillStyle = '#1fbf4c'; g.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], i * 18, c.y - 20);
    });
    this.draw();
  }
  layout() {   // item rectangles (cells: an 8-wide keypad grid; rect: where the item says)
    if (this.items.length && this.items[0].rect) return this.items.map(it => it.rect);
    if (this.items.length && this.items[0].cell) { const cols = 8, cw = 96, chh = 64, x0 = (this.cw - cols * (cw + 10)) / 2; return this.items.map((it, i) => ({ x: x0 + (i % cols) * (cw + 10), y: 180 + Math.floor(i / cols) * (chh + 10), w: cw, h: chh })); }
    // big: a taller row (PLAY NOW); half: two share a row (the main menu's small ones, 30 Dec: nine rows were too small to read)
    const R = []; for (const it of this.items) { const l = R.at(-1); if (it.half && l && l.length === 1 && l[0].half) l.push(it); else R.push([it]); }
    const big = 1.4, gap = 12, top = 185, W = this.cw * (R.some(q => q.length > 1) ? 0.72 : 0.62), x0 = (this.cw - W) / 2, bh = Math.min(70, (this.ch - top - 76 - R.length * gap) / Math.max(1, R.reduce((a, q) => a + (q[0].big ? big : 1), 0))), out = []; let y = top;
    for (const q of R) { const h = q[0].big ? bh * big : bh, w = q.length > 1 ? (W - gap) / 2 : W; q.forEach((it, k) => out.push({ x: x0 + k * (w + gap), y, w, h })); y += h + gap; } return out;
  }
  draw() {
    const g = this.g; g.drawImage(this.rain, 0, 0); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, this.cw, this.ch);
    g.shadowColor = GREEN; g.shadowBlur = 14; this.text(this.title, this.cw / 2, 70, 52, '#d8ffe0', 'center'); g.shadowBlur = 0;
    this.text(this.sub, this.cw / 2, 125, this.fit(this.sub, 24, this.cw - 50), GREEN, 'center');
    if (this.page === 'fbkeys' && this.body) this.body.forEach((l, i) => this.text(l, 36, 124 + i * 36, 30, '#ffffff'));   // what's typed so far
    this.layout().forEach((r, i) => {
      const it = this.items[i], hot = i === this.hover && !it.disabled;
      g.fillStyle = hot ? 'rgba(53,255,107,0.28)' : it.big ? 'rgba(20,120,45,0.85)' : 'rgba(0,30,8,0.75)'; g.fillRect(r.x, r.y, r.w, r.h);
      g.strokeStyle = it.disabled ? '#0b4a1b' : hot ? '#c8ffd4' : GREEN; g.lineWidth = hot ? 4 : 2; g.strokeRect(r.x, r.y, r.w, r.h);
      const col = it.disabled ? '#1d6b33' : hot || it.big ? '#ffffff' : GREEN;
      if (it.rect) this.text(it.label, r.x + r.w / 2, r.y + r.h / 2, this.fit(it.label, 38, r.w - 14), it.disabled ? col : hot ? '#ffffff' : GREEN, 'center');
      else if (it.cell) this.text(it.label, r.x + r.w / 2, r.y + r.h / 2, 34, hot ? '#ffffff' : GREEN, 'center');
      else {
        // label left, note right on one line if both fit; if not, label above and note below, each shrunk to the box (no overlaps)
        const lbl = (hot ? '> ' : '') + it.label, room = r.w - 44; let ls = Math.min(30, r.h * 0.5), ns = 20;
        if (!it.note || this.width(lbl, ls) + this.width(it.note, ns) + 30 <= room) {
          this.text(lbl, r.x + 24, r.y + r.h / 2, this.fit(lbl, ls, room), col);
          if (it.note) this.text(it.note, r.x + r.w - 20, r.y + r.h / 2, ns, it.big ? '#b6f5c6' : DIM, 'right');
        } else {
          ls = this.fit(lbl, Math.min(ls, r.h * 0.4), room); ns = this.fit(it.note, Math.min(18, r.h * 0.26), room);
          this.text(lbl, r.x + 24, r.y + r.h * 0.36, ls, col); this.text(it.note, r.x + 24, r.y + r.h * 0.76, ns, it.big ? '#b6f5c6' : DIM);
        }
      }
    });
    this.info.forEach((s, i) => this.text(s, 30, this.ch - 30 - i * 30, this.fit(s, 20, this.cw - 60), DIM));
    if (this.status) this.text(this.status, this.cw - 30, this.ch - 30, 22, GREEN, 'right');
    this.dirty = true;
  }
  // pointer at canvas pixel (or null); click: trigger pressed this frame. Returns the clicked item or null.
  pointer(px, click) {
    let h = -1; if (px) this.layout().forEach((r, i) => { if (px.x >= r.x && px.x <= r.x + r.w && px.y >= r.y && px.y <= r.y + r.h) h = i; });
    if (h !== this.hover) { this.hover = h; this.draw(); }
    if (click && h >= 0 && !this.items[h].disabled) return this.items[h];
    return null;
  }
}

// plain text panel: wrist display, banner, labels
export class TextPanel extends Panel {
  constructor(gfx, parent, w, h, px = 512, name = 'text', key = null) { super(gfx, parent, w, h, px, name, key); this.lines = null; }
  set(lines, { bg = 'rgba(0,12,4,0.88)', color = GREEN, size = 0, bar = null, center = false } = {}) {
    const key = JSON.stringify([lines, bar, color]); if (key === this.lines) return; this.lines = key;
    const g = this.g; g.clearRect(0, 0, this.cw, this.ch); g.fillStyle = bg; g.fillRect(0, 0, this.cw, this.ch);
    g.strokeStyle = color; g.lineWidth = 3; g.strokeRect(2, 2, this.cw - 4, this.ch - 4);
    const n = lines.length, s = size || Math.min(this.ch / (n + 0.6) * 0.72, this.cw / 14);
    const fit = l => { g.font = `bold ${s}px monospace`; const w = (g.measureText && g.measureText(l) || {}).width || 0, room = this.cw - 32; return w > room && w > 0 ? Math.floor(s * room / w) : s; };   // a long line shrinks to fit the box
    lines.forEach((l, i) => this.text(l, center ? this.cw / 2 : 16, (i + 0.8) * this.ch / (n + 0.6), fit(l), i === 0 ? '#d8ffe0' : color, center ? 'center' : 'left'));
    if (bar !== null) { g.fillStyle = '#0b3315'; g.fillRect(16, this.ch - 22, this.cw - 32, 12); g.fillStyle = color; g.fillRect(16, this.ch - 22, (this.cw - 32) * Math.max(0, Math.min(1, bar)), 12); }
    this.dirty = true;
  }
}

// the moves board: a hero's name, then each ability in white with how to do it, wrapped to the panel's width
export class MovesBoard extends Panel {
  // key: share one texture (Panel); big: a sign read from a few metres (bigger type, first size that fits)
  constructor(gfx, parent, w = 1.5, h = 1.2, key = null, big = false) { super(gfx, parent, w, h, 1024, 'moves-board', key); this.key = null; this.sizes = big ? [44, 40, 36, 32, 28, 24] : [24, 22, 20, 18, 16]; this.big = big; }
  set(title, sub, rows) {
    const key = JSON.stringify([title, sub, rows]); if (key === this.key) return; this.key = key;
    const g = this.g, W = this.cw, H = this.ch; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,12,4,0.92)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = GREEN; g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6);
    const tS = this.big ? 64 : 40, sS = this.big ? 30 : 22, top = this.big ? 190 : 128;
    g.shadowColor = GREEN; g.shadowBlur = 12; this.text(title, W / 2, this.big ? 66 : 46, tS, '#d8ffe0', 'center'); g.shadowBlur = 0;
    this.text(sub, W / 2, this.big ? 124 : 86, sS, this.big ? GREEN : DIM, 'center');
    // wrap at the panel's width; shrink everything a step if it doesn't fit
    for (const fs of this.sizes) {
      const lh = fs * 1.25, lines = [];
      g.font = `bold ${fs}px monospace`; const maxW = W - 70;
      for (const [name, how, key] of rows) {
        lines.push({ t: name + (key ? `   [KEY ${key}]` : ''), head: true });
        let cur = '';
        for (const w of how.split(' ')) { const nx = cur ? cur + ' ' + w : w; if (((g.measureText(nx) || {}).width ?? nx.length * fs * 0.6) > maxW && cur) { lines.push({ t: cur }); cur = w; } else cur = nx; }
        if (cur) lines.push({ t: cur });
      }
      const total = lines.length * lh + rows.length * fs * 0.5;
      if (total > H - top - 10 && fs > this.sizes[this.sizes.length - 1]) continue;
      let y = top;
      for (const L of lines) { if (L.head && y > top) y += fs * 0.5; this.text(L.t, L.head ? 30 : 50, y, L.head ? fs + 2 : fs, L.head ? '#ffffff' : GREEN); y += lh; }
      break;
    }
    this.dirty = true;
  }
}

// The mission map (pause menu > MAP & OBJECTIVES): a top-down plan of the level from its colliders (north up), the road, the
// objectives (charges / C4 targets, hostages, the landing zone), you (white arrow) and your teammates (cyan), and the objective
// list with what's done. Terrorists are not shown.
export class MapBoard extends Panel {
  constructor(gfx, parent, w = 1.6, h = 1.0) { super(gfx, parent, w, h, 1024, 'map-board'); }
  draw(d) {
    const g = this.g, W = this.cw, H = this.ch; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,10,4,0.95)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = GREEN; g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6);
    g.shadowColor = GREEN; g.shadowBlur = 12; this.text(d.title, W / 2, 38, 30, '#d8ffe0', 'center'); g.shadowBlur = 0;
    // the plan: fit the level's extent into the left square
    const MX = 20, MY = 64, MS = Math.min(H - MY - 36, 600), [x0, z0, x1, z1] = d.bounds, sc = MS / Math.max(x1 - x0, z1 - z0, 1);
    const px = x => MX + (x - x0) * sc + (MS - (x1 - x0) * sc) / 2, pz = z => MY + (z - z0) * sc + (MS - (z1 - z0) * sc) / 2;
    g.fillStyle = 'rgba(0,30,10,0.9)'; g.fillRect(MX, MY, MS, MS); g.strokeStyle = DIM; g.lineWidth = 2; g.strokeRect(MX, MY, MS, MS);
    if (d.road && d.road.length > 1) { g.strokeStyle = 'rgba(160,130,80,0.8)'; g.lineWidth = Math.max(3, 5 * sc); g.beginPath(); d.road.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, px(p[0]), pz(p[2]))); g.stroke(); }
    for (const l of d.lines || []) { g.strokeStyle = l.color || 'rgba(160,160,150,0.8)'; g.lineWidth = Math.max(3, (l.width || 4) * sc); g.beginPath(); l.pts.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, px(p[0]), pz(p[1]))); g.stroke(); }   // walkways (the dam crest, the road)
    for (const b of d.boxes) { g.fillStyle = b.walk ? 'rgba(50,170,90,0.45)' : 'rgba(90,255,140,0.9)'; g.fillRect(px(b.min[0]), pz(b.min[2]), Math.max(1.5, (b.max[0] - b.min[0]) * sc), Math.max(1.5, (b.max[2] - b.min[2]) * sc)); }
    if (d.areas) for (const a of d.areas) this.text(a.label, px(a.pos[0]), pz(a.pos[2]), 13, '#b8ffcc', a.align || 'center');   // the mission menu's preview: areas by name (align left: from that point rightwards)
    if (d.route && d.route.length > 1) {   // the way through, start to exit
      g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.setLineDash && g.setLineDash([10, 8]); g.beginPath(); d.route.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, px(p[0]), pz(p[2]))); g.stroke(); g.setLineDash && g.setLineDash([]);
    }
    if (d.start) { g.fillStyle = '#ffffff'; g.fillRect(px(d.start[0]) - 7, pz(d.start[2]) - 7, 14, 14); this.text('START', px(d.start[0]) + 11, pz(d.start[2]), 16, '#ffffff'); }
    const mark = (p, col, label, r = 9) => { g.fillStyle = col; g.beginPath(); g.arc(px(p[0]), pz(p[2]), r, 0, Math.PI * 2); g.fill(); if (label) this.text(label, px(p[0]) + r + 4, pz(p[2]), 16, col); };
    if (d.lz) { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(px(d.lz[0]), pz(d.lz[2]), 14, 0, Math.PI * 2); g.stroke(); this.text('LZ', px(d.lz[0]), pz(d.lz[2]), 15, '#ffffff', 'center'); if (d.preview) this.text('EXIT', px(d.lz[0]), pz(d.lz[2]) + 26, 16, '#ffffff', 'center'); }
    d.charges.forEach(c => mark(c.pos, c.done ? '#35ff6b' : '#ff4433', c.short));
    d.hostages.forEach(h => mark(h.pos, h.dead ? '#666666' : h.safe ? '#35ff6b' : h.freed ? '#88ddff' : '#ffcc33', null, 7));
    for (const t of d.targets || []) { if (t.dead) continue; const x = px(t.pos[0]), y = pz(t.pos[2]); g.strokeStyle = '#ff40ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x + 9, y + 9); g.moveTo(x + 9, y - 9); g.lineTo(x - 9, y + 9); g.stroke(); this.text(t.label || 'HVT', x + 13, y, 16, '#ff40ff'); }   // high-value targets
    for (const t of d.team) mark(t.pos, '#40e0ff', null, 7);
    if (d.me) { const x = px(d.me.pos[0]), y = pz(d.me.pos[2]), a = d.me.yaw; g.fillStyle = '#ffffff'; g.beginPath();   // arrow pointing where you face (yaw 0 = north / up)
      const pt = (r, t) => [x - Math.sin(a + t) * r, y - Math.cos(a + t) * r]; const [ax, ay] = pt(14, 0), [bx, by] = pt(9, 2.5), [cx, cy] = pt(9, -2.5); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.closePath(); g.fill(); }
    this.text('N', MX + MS / 2, MY + 14, 16, DIM, 'center');
    // the objectives
    const LX = MX + MS + 26; let y = MY + 16;
    this.text('OBJECTIVES', LX, y, 24, '#ffffff'); y += 40;
    for (const o of d.objectives) {
      if (o.plain) this.text('-', LX + 11, y, 20, GREEN, 'center');   // the preview: what to do, nothing done yet
      else { g.strokeStyle = o.done ? GREEN : '#cfe'; g.lineWidth = 2; g.strokeRect(LX, y - 11, 22, 22); if (o.done) this.text('X', LX + 11, y, 20, GREEN, 'center'); }
      const words = o.text.split(' '); let line = '', yy = y; g.font = 'bold 20px monospace';
      for (const w of words) { const nx = line ? line + ' ' + w : w; if (((g.measureText(nx) || {}).width ?? nx.length * 12) > W - LX - 60 && line) { this.text(line, LX + 34, yy, 20, o.done ? DIM : GREEN); line = w; yy += 26; } else line = nx; }
      this.text(line, LX + 34, yy, 20, o.done ? DIM : GREEN); y = yy + 40;
    }
    y += 6; this.text('KEY', LX, y, 18, '#ffffff'); y += 28;
    for (const [col, t] of d.preview ? [['#ffffff', 'START (SQUARE)'], ['#ffffff', 'THE WAY (DASHES)'], ['#ffffff', 'LZ: THE EXIT']] : [['#ff4433', 'TARGET / BOMB'], ['#ffcc33', 'HOSTAGE'], ['#40e0ff', 'TEAMMATE'], ...(d.targets && d.targets.length ? [['#ff40ff', 'HIGH VALUE TARGET (X)']] : []), ['#ffffff', 'YOU (ARROW) / LZ']]) { g.fillStyle = col; g.beginPath(); g.arc(LX + 8, y, 7, 0, Math.PI * 2); g.fill(); this.text(t, LX + 24, y, 16, DIM); y += 24; }
    this.text(d.footer || '', W / 2, H - 14, 16, DIM, 'center');
    this.dirty = true; this.flush();
  }
}

// Cool-down bars across the top of your view (head-locked, small, above where you look): one row per ability with a label and a
// bar; green = ready, amber = recharging (fills as it comes back), cyan = running (empties as it's used up).
export class HudBars extends Panel {
  // a narrow strip of rows, one per ability: an icon in the ability's colour + a thin bar. Fixed row height; the strip
  // shrinks to the rows in use (rows are drawn stretched and the quad is squashed back, so icons keep their shape)
  constructor(gfx, parent) { super(gfx, parent, 0.13, 0.024 * HudBars.CAP, 512, 'hud-bars'); this.key = ''; this.rows = 1; }
  static get CAP() { return 7; }
  get rowH() { return this.h / HudBars.CAP; }
  draw(rows) {
    rows = rows.slice(0, HudBars.CAP);
    const key = JSON.stringify(rows.map(r => [r.icon, r.color, Math.round(r.frac * 60), r.state])); if (key === this.key) return; this.key = key;
    const g = this.g, W = this.cw, H = this.ch, C = HudBars.CAP, n = Math.max(1, rows.length), rh = H / C;
    if (n !== this.rows) { this.rows = n; this.obj.setScalingLocal([1, n / C, 1]); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#020604'; g.fillRect(0, 0, W, H);
    g.setTransform(1, 0, 0, C / n, 0, 0);   // draw in fixed-height rows; this stretch undoes the squash
    rows.forEach((r, i) => {
      const y = i * rh, cy = y + rh / 2, s = rh * 0.74, col = r.color || GREEN, wait = r.state === 'wait', on = r.state === 'on';
      g.globalAlpha = wait ? 0.5 : 1;
      drawIcon(g, r.icon, 6 + s / 2, cy, s, col);
      const bx = 14 + s, bw = W - bx - 8, bh = Math.max(5, rh * 0.34), by = cy - bh / 2;
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = col; g.fillRect(bx, by, bw * Math.max(0, Math.min(1, r.frac)), bh);
      if (on) { g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(bx - 1, by - 1, bw + 2, bh + 2); }   // running now
      g.globalAlpha = 1;
    });
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.dirty = true; this.flush();
  }
}

// small line icons for the cool-down strip, centred on (x, y), s px across
export function drawIcon(g, icon, x, y, s, col) {
  const h = s / 2; g.save(); g.translate(x, y); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(2, s * 0.11); g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (...p) => { g.beginPath(); g.moveTo(p[0] * h, p[1] * h); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * h, p[i + 1] * h); g.stroke(); };
  const poly = (...p) => { g.beginPath(); g.moveTo(p[0] * h, p[1] * h); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * h, p[i + 1] * h); g.closePath(); g.fill(); };
  switch (icon) {
    case 'run': line(-0.8, -0.7, -0.1, 0, -0.8, 0.7); line(0.1, -0.7, 0.8, 0, 0.1, 0.7); break;                 // >>
    case 'fly': poly(0, -0.9, 0.55, -0.1, -0.55, -0.1); line(0, -0.2, 0, 0.9); line(-0.9, 0.35, 0, 0.05, 0.9, 0.35); break;   // arrow up with wings
    case 'dartL': case 'dartR': {                                                                        // a dart, pointing out from that arm
      const d = icon === 'dartL' ? -1 : 1; line(-0.8 * d, 0, 0.55 * d, 0); poly(0.95 * d, 0, 0.45 * d, -0.35, 0.45 * d, 0.35);
      line(-0.8 * d, 0, -0.95 * d, -0.4); line(-0.8 * d, 0, -0.95 * d, 0.4); break;
    }
    case 'mask': g.beginPath(); g.ellipse(0, 0, 0.62 * h, 0.85 * h, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.ellipse(-0.25 * h, -0.15 * h, 0.16 * h, 0.1 * h, 0, 0, Math.PI * 2); g.ellipse(0.25 * h, -0.15 * h, 0.16 * h, 0.1 * h, 0, 0, Math.PI * 2); g.fill(); line(-0.25, 0.45, 0.25, 0.45); break;   // a face
    case 'cloak': g.beginPath(); g.ellipse(0, 0, 0.9 * h, 0.5 * h, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 0.22 * h, 0, Math.PI * 2); g.fill(); line(-0.8, 0.8, 0.8, -0.8); break;   // crossed-out eye
    case 'heat': g.beginPath(); g.moveTo(0, -0.95 * h); g.bezierCurveTo(0.9 * h, -0.1 * h, 0.75 * h, 0.9 * h, 0, 0.9 * h); g.bezierCurveTo(-0.75 * h, 0.9 * h, -0.9 * h, -0.1 * h, 0, -0.95 * h); g.fill(); break;   // flame
    case 'stop': g.beginPath(); g.moveTo(0, -0.95 * h); g.lineTo(0.8 * h, -0.6 * h); g.lineTo(0.7 * h, 0.2 * h); g.lineTo(0, 0.95 * h); g.lineTo(-0.7 * h, 0.2 * h); g.lineTo(-0.8 * h, -0.6 * h); g.closePath(); g.stroke(); g.beginPath(); g.arc(0, -0.05 * h, 0.22 * h, 0, Math.PI * 2); g.fill(); break;   // shield with a stopped bullet
    case 'power': poly(0.25, -0.95, -0.6, 0.15, -0.05, 0.15, -0.3, 0.95, 0.6, -0.2, 0.05, -0.2); break;     // lightning bolt
    case 'face': g.beginPath(); g.ellipse(0, 0, 0.62 * h, 0.88 * h, 0, 0, Math.PI * 2); g.stroke(); g.save(); g.beginPath(); g.rect(0, -h, h, 2 * h); g.clip(); g.beginPath(); g.ellipse(0, 0, 0.62 * h, 0.88 * h, 0, 0, Math.PI * 2); g.fill(); g.restore();
      g.fillStyle = '#020604'; g.beginPath(); g.arc(0.28 * h, -0.2 * h, 0.12 * h, 0, Math.PI * 2); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(-0.28 * h, -0.2 * h, 0.12 * h, 0, Math.PI * 2); g.fill(); break;   // half-filled mask: the mirror
    default: g.beginPath(); g.arc(0, 0, 0.6 * h, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
