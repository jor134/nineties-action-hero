// Thin layer over Wonderland Engine for things built in code: meshes from Geo, materials by colour or texture,
// canvas textures, objects. Pipelines come from the project's default set (Phong Opaque, Phong Opaque Textured, Flat ...).
import { MeshAttribute, MeshIndexType } from '@wonderlandengine/api';
import { paintSilhouette } from '../geo.js';

const warned = new Set();
// Object3D.active only switches the object's own components; this does the whole subtree
export function setActive(o, v) { if (!o) return; o.active = v; for (const c of o.children) setActive(c, v); }
const warnOnce = (k, ...a) => { if (!warned.has(k)) { warned.add(k); console.warn(...a); } };

export class Gfx {
  constructor(engine) { this.engine = engine; this.mats = new Map(); this.templates = {}; }
  template(name) {
    if (name in this.templates) return this.templates[name];
    let T = null; try { T = this.engine.materials.getTemplate(name); } catch (e) { warnOnce(name, `pipeline "${name}" missing in the project`, e); }
    return (this.templates[name] = T);
  }
  // set a material parameter if the pipeline has it (names differ between pipelines)
  static set(mat, name, value) {
    try {
      if (mat.hasParameter && !mat.hasParameter(name)) return false;
      const f = mat['set' + name[0].toUpperCase() + name.slice(1)]; if (f) { f.call(mat, value); return true; }
      mat[name] = value; return true;
    } catch (e) { warnOnce('p' + name, 'material parameter failed', name, e); return false; }
  }
  newMat(pipelines) {
    for (const p of pipelines) { const T = this.template(p); if (T) { try { return new T(); } catch (e) { warnOnce('n' + p, 'material create failed', p, e); } } }
    return null;
  }
  // lit solid colour
  color(rgba, { shine = 0.08, key = null } = {}) {
    const k = key || 'c' + rgba.join(','); if (this.mats.has(k)) return this.mats.get(k);
    const m = this.newMat(['Phong Opaque', 'Physical Opaque', 'Flat Opaque']);
    if (m) { Gfx.set(m, 'diffuseColor', rgba) || Gfx.set(m, 'albedoColor', rgba) || Gfx.set(m, 'color', rgba); Gfx.set(m, 'ambientColor', [rgba[0] * 0.35, rgba[1] * 0.35, rgba[2] * 0.35, 1]); Gfx.set(m, 'specularColor', [shine, shine, shine, 1]); Gfx.set(m, 'shininess', 12); }
    this.mats.set(k, m); return m;
  }
  // unlit colour (muzzle flashes, lasers, glowing panels)
  glow(rgba) {
    const k = 'g' + rgba.join(','); if (this.mats.has(k)) return this.mats.get(k);
    const m = this.newMat(['Flat Opaque', 'Phong Opaque']); if (m) { Gfx.set(m, 'color', rgba) || Gfx.set(m, 'diffuseColor', rgba); Gfx.set(m, 'ambientColor', rgba); }
    this.mats.set(k, m); return m;
  }
  // lit textured (canvas or image)
  // shine: specular strength 0..1, gloss: Phong shininess (higher = tighter, glossier highlight)
  textured(tex, key, tint = [1, 1, 1, 1], { shine = 0.05, gloss = 12 } = {}) {
    if (key && this.mats.has(key)) return this.mats.get(key);
    const m = this.newMat(['Phong Opaque Textured', 'Physical Opaque Textured', 'Flat Opaque Textured']);
    if (m) { Gfx.set(m, 'diffuseTexture', tex) || Gfx.set(m, 'albedoTexture', tex) || Gfx.set(m, 'flatTexture', tex); Gfx.set(m, 'diffuseColor', tint); Gfx.set(m, 'ambientColor', [0.45, 0.45, 0.45, 1]); Gfx.gloss(m, shine, gloss); }
    if (key) this.mats.set(key, m); return m;
  }
  static gloss(m, shine, gloss) { Gfx.set(m, 'specularColor', [shine, shine, shine, 1]); Gfx.set(m, 'shininess', gloss); Gfx.set(m, 'roughnessFactor', Math.max(0.05, 1 - shine)); }
  // unlit textured: screens and UI panels
  screen(tex) {
    const m = this.newMat(['Flat Opaque Textured', 'Phong Opaque Textured']);
    if (m) { Gfx.set(m, 'flatTexture', tex) || (Gfx.set(m, 'diffuseTexture', tex) && Gfx.set(m, 'ambientColor', [1, 1, 1, 1])); Gfx.set(m, 'color', [1, 1, 1, 1]); }   // Flat's colour defaults to black
    return m;
  }
  // a texture times the light baked into the mesh's points, no lamps (js/game/bake.js); null if this build lacks the pipeline
  baked(tex, key) {
    if (this.mats.has(key)) return this.mats.get(key); const m = tex && this.newMat(['Baked Textured']);
    if (m) { Gfx.set(m, 'flatTexture', tex); Gfx.set(m, 'color', [1, 1, 1, 1]); } this.mats.set(key, m || null); return m || null;
  }
  // a copy of an imported material that also draws the light baked into the map's points (COLOR_0, tools/bake_map.py), still lit by
  // the sun and lamps; null if this build lacks the pipeline
  bakedLit(src) {
    const get = k => { try { return src.hasParameter && !src.hasParameter(k) ? null : src[k]; } catch (e) { return null; } }, tex = get('diffuseTexture');
    const m = this.newMat([tex ? 'Baked Lit Textured' : 'Baked Lit']); if (!m) return null;
    if (tex) Gfx.set(m, 'diffuseTexture', tex);
    for (const k of ['diffuseColor', 'ambientColor', 'specularColor', 'emissiveColor', 'fogColor', 'shininess']) { const v = get(k); if (v !== null && v !== undefined) Gfx.set(m, k, typeof v === 'number' ? v : Array.from(v)); }
    m.srcName = src.name; return m;
  }
  // a hero's or a gun's model just put in the scene: imported materials have no ambient light of their own (black in the shade) until the
  // game gives them the level's, at the end of the frame (game.js tuneFresh)
  fresh(root) { (this.news = this.news || []).push(root); return root; }
  // canvasTexels: what the canvases take of the texture atlas (each its size plus a 1 px border, in 64 px tiles), for the readout
  canvasTexture(canvas) {
    try { const t = this.engine.textures.create(canvas); this.canvasTexels = (this.canvasTexels || 0) + Math.ceil((canvas.width + 2) / 64) * 64 * Math.ceil((canvas.height + 2) / 64) * 64; return t; }
    catch (e) { warnOnce('tex', 'canvas texture failed', e); return null; }
  }
  mesh(g) {
    const big = g.idx instanceof Uint32Array;
    const m = this.engine.meshes.create({ vertexCount: g.vertexCount, indexData: g.idx, indexType: big ? MeshIndexType.UnsignedInt : MeshIndexType.UnsignedShort });
    m.attribute(MeshAttribute.Position).set(0, g.pos);
    const n = m.attribute(MeshAttribute.Normal); if (n) n.set(0, g.nrm);
    const t = m.attribute(MeshAttribute.TextureCoordinate); if (t) t.set(0, g.uv);
    if (g.col) { const c = m.attribute(MeshAttribute.Color); if (!c) { if (m.destroy) m.destroy(); return null; } c.set(0, g.col); }   // light baked in; null: this build draws no point colours
    m.update(); return m;
  }
  node(parent = null, name = '') { const o = this.engine.scene.addObject(parent); if (name) o.name = name; return o; }
  // object with a mesh component; geo is a Geo or a finished mesh
  draw(parent, geo, mat, name = '') {
    const o = this.node(parent, name); if (!geo || !mat) return o;
    const mesh = geo.finish ? (geo.count ? this.mesh(geo.finish()) : null) : geo;
    if (mesh) o.addComponent('mesh', { mesh, material: mat });
    return o;
  }
}

// procedural canvas textures for the dojo and props (no image files needed)
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
export function paint(kind, size = 256) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), r = (a, b) => a + Math.random() * (b - a);
  const fill = (col) => { g.fillStyle = col; g.fillRect(0, 0, size, size); };
  if (kind === 'tatami') {
    fill('#b9ad74'); for (let y = 0; y < size; y += 2) { g.fillStyle = `rgba(${r(90, 130) | 0},${r(90, 120) | 0},${r(40, 60) | 0},${r(0.15, 0.35)})`; g.fillRect(0, y, size, 1); }
    g.fillStyle = '#2b2a1e'; g.fillRect(0, 0, size, 10); g.fillRect(0, size - 10, size, 10);
  } else if (kind === 'wood' || kind === 'dark' || kind === 'crate') {
    const base = kind === 'dark' ? [48, 32, 22] : kind === 'crate' ? [122, 94, 58] : [132, 96, 60]; fill(`rgb(${base})`);
    for (let y = 0; y < size; y++) { const k = Math.sin(y * 0.21 + Math.sin(y * 0.05) * 3) * 0.5 + 0.5; g.fillStyle = `rgba(0,0,0,${0.06 + k * 0.12})`; g.fillRect(0, y, size, 1); }
    if (kind !== 'dark') { g.fillStyle = 'rgba(0,0,0,0.45)'; for (let y = 0; y < size; y += size / 4) g.fillRect(0, y, size, 3); }
    if (kind === 'crate') { g.strokeStyle = 'rgba(40,25,10,0.8)'; g.lineWidth = 14; g.strokeRect(7, 7, size - 14, size - 14); g.beginPath(); g.moveTo(7, 7); g.lineTo(size - 7, size - 7); g.stroke(); }
  } else if (kind === 'shoji') {
    fill('#e9e4d4'); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(160,150,120,${r(0.02, 0.06)})`; g.fillRect(r(0, size), r(0, size), r(2, 12), r(2, 12)); }
    g.fillStyle = '#3b2a1c'; const n = 4; for (let k = 0; k <= n; k++) { g.fillRect(k * size / n - 3, 0, 6, size); g.fillRect(0, k * size / n - 3, size, 6); }
  } else if (kind === 'sand') {
    fill('#8a7350'); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${r(60, 160) | 0},${r(50, 130) | 0},${r(30, 90) | 0},0.5)`; g.fillRect(r(0, size), r(0, size), 2, 2); }
  } else if (kind === 'concrete' || kind === 'house' || kind === 'floor' || kind === 'stone') {
    fill(kind === 'house' ? '#bdb6a5' : kind === 'floor' ? '#7f7b72' : kind === 'stone' ? '#5a5853' : '#9c9a92');
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r(40, 90) | 0},${r(40, 85) | 0},${r(35, 75) | 0},${r(0.03, 0.08)})`; const s = r(20, 90); g.fillRect(r(0, size), r(0, size), s, s * r(0.4, 1.6)); }   // stains
    for (let i = 0; i < size * 14; i++) { const v = r(-50, 50) | 0; g.fillStyle = `rgba(${128 + v},${126 + v},${122 + v},0.16)`; g.fillRect(r(0, size), r(0, size), r(1, 3), r(1, 3)); }   // aggregate
    if (kind === 'house') { for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(70,64,52,0.06)'; g.fillRect(r(0, size), 0, r(2, 8), size); } g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, size / 2 - 1, size, 2); g.fillRect(size / 2 - 1, 0, 2, size); }   // painted block, rain streaks, panel joints
    else { g.fillStyle = 'rgba(0,0,0,0.32)'; for (const k of [0, size / 2]) { g.fillRect(0, k, size, 2); g.fillRect(k, 0, 2, size); } }   // saw-cut joints
    if (kind === 'floor') { g.fillStyle = 'rgba(230,200,40,0.85)'; g.fillRect(0, size - 14, size, 7); }   // painted walkway line
  } else if (kind === 'metal' || kind === 'rail') {
    fill(kind === 'rail' ? '#2f3a32' : '#555b62');
    for (let y = 0; y < size; y++) { g.fillStyle = `rgba(${r(150, 210) | 0},${r(150, 210) | 0},${r(155, 215) | 0},${r(0.02, 0.09)})`; g.fillRect(0, y, size, 1); }   // brushed grain
    g.strokeStyle = 'rgba(200,205,210,0.25)'; g.lineWidth = 1; for (let i = 0; i < 25; i++) { const x = r(0, size), y = r(0, size); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r(-30, 30), y + r(-8, 8)); g.stroke(); }   // scratches
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0, size, 2); g.fillRect(0, size / 2, size, 2);
    g.fillStyle = 'rgba(190,195,200,0.6)'; for (let x = 8; x < size; x += size / 8) { g.fillRect(x, 5, 3, 3); g.fillRect(x, size / 2 + 5, 3, 3); }   // rivets
  } else if (kind === 'roof') {
    fill('#3a3835'); for (let i = 0; i < size * 30; i++) { const v = r(-40, 40) | 0; g.fillStyle = `rgba(${90 + v},${88 + v},${84 + v},0.35)`; g.fillRect(r(0, size), r(0, size), 1, 1); }
    g.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < size; y += size / 4) g.fillRect(0, y, size, 2);
  } else if (kind === 'carpaint' || kind === 'trim' || kind === 'hazard' || kind === 'plastic') {
    fill({ carpaint: '#9e1410', trim: '#8a1f14', hazard: '#e8bd16', plastic: '#2c2a26' }[kind]);
    for (let i = 0; i < size * 4; i++) { g.fillStyle = `rgba(255,255,255,${r(0, 0.05)})`; g.fillRect(r(0, size), r(0, size), 1, 1); }   // flake / orange peel
    for (let y = 0; y < size; y += 4) { g.fillStyle = `rgba(0,0,0,${0.03 + 0.03 * Math.sin(y * 0.07)})`; g.fillRect(0, y, size, 4); }
    if (kind === 'hazard') { g.fillStyle = 'rgba(20,20,20,0.9)'; for (let x = -size; x < size; x += 48) { g.beginPath(); g.moveTo(x, size); g.lineTo(x + 24, size); g.lineTo(x + 24 + size * 0.4, size * 0.6); g.lineTo(x + size * 0.4, size * 0.6); g.fill(); } }
    if (kind === 'trim' || kind === 'carpaint') { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, size * 0.7, size, 2); }
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(60,55,50,0.5)'; g.fillRect(r(0, size), r(0, size), r(2, 6), r(1, 3)); }   // chips
  } else if (kind === 'target') {
    paintSilhouette(g, size);   // the range target's person silhouette (geo.js)
  }
  return c;
}
