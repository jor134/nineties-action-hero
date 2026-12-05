// In-world UI drawn on canvases: the Matrix terminal (main menu), the wrist display, the floating banner and
// small labels over objectives. Each panel is a quad facing its +Z; hit() turns a world ray into canvas pixels.
import { Geo } from '../geo.js';
import { makeCanvas, setActive } from './gfx.js';
import { qrot, qconj, sub, qyaw } from '../math.js';

const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789ABCDEF';
export const GREEN = '#35ff6b', DIM = '#0f7a2c';

export class Panel {
  constructor(gfx, parent, w, h, px = 1024, name = 'panel') {
    this.w = w; this.h = h; this.cw = px; this.ch = Math.round(px * h / w);
    this.canvas = makeCanvas(this.cw, this.ch); this.g = this.canvas.getContext('2d');
    this.tex = gfx.canvasTexture(this.canvas); this.mat = this.tex ? gfx.screen(this.tex) : gfx.glow([0, 0.2, 0, 1]);
    const geo = new Geo(); geo.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], 1, [0, 0, 1, 0, 1, 1, 0, 1]);   // Wonderland uploads canvases bottom row first
    this.obj = gfx.draw(parent, geo, this.mat, name); this.dirty = true; this.visible = true;
  }
  place(pos, yaw) { this.obj.setPositionWorld(pos); this.obj.setRotationWorld(qyaw(yaw)); return this; }
  show(v) { if (v !== this.visible) { this.visible = v; setActive(this.obj, v); } }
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
  text(s, x, y, size, color = GREEN, align = 'left', font = 'monospace') { const g = this.g; g.font = `bold ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
}

// The terminal: green digital rain behind a menu of boxes. pages: main, join (code keypad), result
export class MatrixMenu extends Panel {
  constructor(gfx, parent, w, h) {
    super(gfx, parent, w, h, 1024, 'matrix-menu');
    this.cols = Array.from({ length: Math.ceil(this.cw / 18) }, () => ({ y: Math.random() * -this.ch, v: 60 + Math.random() * 160 }));
    this.rain = makeCanvas(this.cw, this.ch); this.rg = this.rain.getContext('2d'); this.rg.fillStyle = '#000'; this.rg.fillRect(0, 0, this.cw, this.ch);
    this.page = 'main'; this.items = []; this.hover = -1; this.code = ''; this.status = ''; this.title = 'NINETIES ACTION HERO'; this.sub = 'SELECT YOUR MISSION'; this.acc = 0; this.info = [];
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
  layout() {   // item rectangles (cells: an 8-wide keypad grid)
    if (this.items.length && this.items[0].cell) { const cols = 8, cw = 96, chh = 64, x0 = (this.cw - cols * (cw + 10)) / 2; return this.items.map((it, i) => ({ x: x0 + (i % cols) * (cw + 10), y: 180 + Math.floor(i / cols) * (chh + 10), w: cw, h: chh })); }
    const n = this.items.length, top = 190, bw = this.cw * 0.62, bh = Math.min(70, (this.ch - top - 80) / Math.max(1, n) - 12);
    return this.items.map((it, i) => ({ x: (this.cw - bw) / 2, y: top + i * (bh + 12), w: bw, h: bh }));
  }
  draw() {
    const g = this.g; g.drawImage(this.rain, 0, 0); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, this.cw, this.ch);
    g.shadowColor = GREEN; g.shadowBlur = 14; this.text(this.title, this.cw / 2, 70, 52, '#d8ffe0', 'center'); g.shadowBlur = 0;
    this.text(this.sub, this.cw / 2, 125, 24, GREEN, 'center');
    this.layout().forEach((r, i) => {
      const it = this.items[i], hot = i === this.hover && !it.disabled;
      g.fillStyle = hot ? 'rgba(53,255,107,0.28)' : 'rgba(0,30,8,0.75)'; g.fillRect(r.x, r.y, r.w, r.h);
      g.strokeStyle = it.disabled ? '#0b4a1b' : hot ? '#c8ffd4' : GREEN; g.lineWidth = hot ? 4 : 2; g.strokeRect(r.x, r.y, r.w, r.h);
      if (it.cell) this.text(it.label, r.x + r.w / 2, r.y + r.h / 2, 34, hot ? '#ffffff' : GREEN, 'center');
      else this.text((hot ? '> ' : '') + it.label, r.x + 24, r.y + r.h / 2, Math.min(30, r.h * 0.5), it.disabled ? '#1d6b33' : hot ? '#ffffff' : GREEN);
      if (it.note) this.text(it.note, r.x + r.w - 20, r.y + r.h / 2, 20, DIM, 'right');
    });
    this.info.forEach((s, i) => this.text(s, 30, this.ch - 30 - i * 30, 20, DIM));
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
  constructor(gfx, parent, w, h, px = 512, name = 'text') { super(gfx, parent, w, h, px, name); this.lines = null; }
  set(lines, { bg = 'rgba(0,12,4,0.88)', color = GREEN, size = 0, bar = null, center = false } = {}) {
    const key = JSON.stringify([lines, bar, color]); if (key === this.lines) return; this.lines = key;
    const g = this.g; g.clearRect(0, 0, this.cw, this.ch); g.fillStyle = bg; g.fillRect(0, 0, this.cw, this.ch);
    g.strokeStyle = color; g.lineWidth = 3; g.strokeRect(2, 2, this.cw - 4, this.ch - 4);
    const n = lines.length, s = size || Math.min(this.ch / (n + 0.6) * 0.72, this.cw / 14);
    lines.forEach((l, i) => this.text(l, center ? this.cw / 2 : 16, (i + 0.8) * this.ch / (n + 0.6), s, i === 0 ? '#d8ffe0' : color, center ? 'center' : 'left'));
    if (bar !== null) { g.fillStyle = '#0b3315'; g.fillRect(16, this.ch - 22, this.cw - 32, 12); g.fillStyle = color; g.fillRect(16, this.ch - 22, (this.cw - 32) * Math.max(0, Math.min(1, bar)), 12); }
    this.dirty = true;
  }
}

// the moves board: a hero's name, then each ability in white with how to do it, wrapped to the panel's width
export class MovesBoard extends Panel {
  constructor(gfx, parent, w = 1.5, h = 1.2) { super(gfx, parent, w, h, 1024, 'moves-board'); this.key = null; }
  set(title, sub, rows) {
    const key = JSON.stringify([title, sub, rows]); if (key === this.key) return; this.key = key;
    const g = this.g, W = this.cw, H = this.ch; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(0,12,4,0.92)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = GREEN; g.lineWidth = 4; g.strokeRect(3, 3, W - 6, H - 6);
    g.shadowColor = GREEN; g.shadowBlur = 12; this.text(title, W / 2, 46, 40, '#d8ffe0', 'center'); g.shadowBlur = 0;
    this.text(sub, W / 2, 86, 22, DIM, 'center');
    // wrap at the panel's width; shrink everything a step if it doesn't fit
    for (const fs of [24, 22, 20, 18, 16]) {
      const lh = fs * 1.25, lines = [];
      g.font = `bold ${fs}px monospace`; const maxW = W - 70;
      for (const [name, how, key] of rows) {
        lines.push({ t: name + (key ? `   [KEY ${key}]` : ''), head: true });
        let cur = '';
        for (const w of how.split(' ')) { const nx = cur ? cur + ' ' + w : w; if (((g.measureText(nx) || {}).width ?? nx.length * fs * 0.6) > maxW && cur) { lines.push({ t: cur }); cur = w; } else cur = nx; }
        if (cur) lines.push({ t: cur });
      }
      const total = lines.length * lh + rows.length * fs * 0.5;
      if (total > H - 130 && fs > 16) continue;
      let y = 128;
      for (const L of lines) { if (L.head && y > 128) y += fs * 0.5; this.text(L.t, L.head ? 30 : 50, y, L.head ? fs + 2 : fs, L.head ? '#ffffff' : GREEN); y += lh; }
      break;
    }
    this.dirty = true;
  }
}
