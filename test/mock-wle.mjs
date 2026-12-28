// A small stand-in for the parts of the Wonderland Engine API the game uses, so game.js can run headless in Node:
// objects with real parent/child transforms, meshes, materials with per-pipeline parameters, canvas textures,
// glTF "prefabs" built from the real model files' node trees (so the character rigs are checked against real joint names).
import { readFileSync } from 'node:fs';
import { qmul, qrot, qconj, add, sub, scale } from '../js/game/math.js';

let nextId = 1;
export class Obj {
  constructor(scene, parent = null, name = '') { this.scene = scene; this.id = nextId++; this.name = name; this._parent = null; this.children = []; this.comps = []; this.t = [0, 0, 0]; this.r = [0, 0, 0, 1]; this.s = [1, 1, 1]; this.destroyed = false; if (parent) this.parent = parent; scene.all.add(this); }
  get parent() { return this._parent; }
  set parent(p) { if (this._parent) this._parent.children = this._parent.children.filter(c => c !== this); this._parent = p || null; if (p) p.children.push(this); }
  addComponent(type, params = {}) { this.check(); const c = { type, active: true, object: this, ...params }; this.comps.push(c); return c; }
  getComponents(t) { return t ? this.comps.filter(c => c.type === t) : this.comps; }
  getComponent(t) { return this.comps.find(c => c.type === t) || null; }
  set active(b) { this._active = b; for (const c of this.comps) c.active = b; }
  get active() { return this._active !== false; }
  check() { if (this.destroyed) throw new Error('used a destroyed object ' + this.name); }
  wT() { if (!this._parent) return { t: this.t, r: this.r, s: this.s }; const P = this._parent.wT(); return { t: add(P.t, qrot(P.r, [this.t[0] * P.s[0], this.t[1] * P.s[1], this.t[2] * P.s[2]])), r: qmul(P.r, this.r), s: [P.s[0] * this.s[0], P.s[1] * this.s[1], P.s[2] * this.s[2]] }; }
  getPositionWorld(o = [0, 0, 0]) { this.check(); const w = this.wT().t; o[0] = w[0]; o[1] = w[1]; o[2] = w[2]; return o; }
  getRotationWorld(o = [0, 0, 0, 1]) { this.check(); const r = this.wT().r; for (let i = 0; i < 4; i++) o[i] = r[i]; return o; }
  setPositionWorld(v) { this.check(); finite(v); if (!this._parent) this.t = [...v]; else { const P = this._parent.wT(), l = qrot(qconj(P.r), sub(v, P.t)); this.t = [l[0] / P.s[0], l[1] / P.s[1], l[2] / P.s[2]]; } return this; }
  setRotationWorld(q) { this.check(); finite(q); this.r = this._parent ? qmul(qconj(this._parent.wT().r), q) : [...q]; return this; }
  setPositionLocal(v) { finite(v); this.t = [...v]; return this; }
  getPositionLocal(o = [0, 0, 0]) { for (let i = 0; i < 3; i++) o[i] = this.t[i]; return o; }
  getRotationLocal(o = [0, 0, 0, 1]) { for (let i = 0; i < 4; i++) o[i] = this.r[i]; return o; }
  setRotationLocal(q) { finite(q); this.r = [...q]; return this; }
  setScalingLocal(v) { finite(v); this.s = [...v]; return this; }
  getScalingLocal(o = [0, 0, 0]) { o[0] = this.s[0]; o[1] = this.s[1]; o[2] = this.s[2]; return o; }
  getTransformLocal(o = new Float32Array(8)) { o.set([...this.r, ...this.t, 0]); return o; }   // stand-in layout
  setTransformLocal(t) { this.r = [t[0], t[1], t[2], t[3]]; this.t = [t[4], t[5], t[6]]; return this; }
  translateWorld(v) { return this.setPositionWorld(add(this.getPositionWorld(), v)); }
  findByNameRecursive(n) { const out = []; const w = o => { if (o.name === n) out.push(o); o.children.forEach(w); }; this.children.forEach(w); return out; }
  destroy() { for (const c of [...this.children]) c.destroy(); this.parent = null; this.destroyed = true; this.scene.all.delete(this); }
}
const finite = v => { for (const x of v) if (!Number.isFinite(x)) throw new Error('non-finite transform ' + v); };

function decompose(m) {   // column-major 4x4 -> t, r, s
  const sx = Math.hypot(m[0], m[1], m[2]), sy = Math.hypot(m[4], m[5], m[6]), sz = Math.hypot(m[8], m[9], m[10]);
  const r00 = m[0] / sx, r10 = m[1] / sx, r20 = m[2] / sx, r01 = m[4] / sy, r11 = m[5] / sy, r21 = m[6] / sy, r02 = m[8] / sz, r12 = m[9] / sz, r22 = m[10] / sz;
  const tr = r00 + r11 + r22; let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(r21 - r12) / s, (r02 - r20) / s, (r10 - r01) / s, s / 4]; }
  else if (r00 > r11 && r00 > r22) { const s = Math.sqrt(1 + r00 - r11 - r22) * 2; q = [s / 4, (r01 + r10) / s, (r02 + r20) / s, (r21 - r12) / s]; }
  else if (r11 > r22) { const s = Math.sqrt(1 + r11 - r00 - r22) * 2; q = [(r01 + r10) / s, s / 4, (r12 + r21) / s, (r02 - r20) / s]; }
  else { const s = Math.sqrt(1 + r22 - r00 - r11) * 2; q = [(r02 + r20) / s, (r12 + r21) / s, s / 4, (r10 - r01) / s]; }
  return { t: [m[12], m[13], m[14]], r: q, s: [sx, sy, sz] };
}
// node tree of a .glb
function prefabFromGlb(path) {
  const d = readFileSync(path), L = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + L).toString());
  return { kind: 'prefab', j, file: path };
}

export function makeEngine(root) {
  const scene = { all: new Set(), _clear: null, set clearColor(c) { this._clear = c; } };   // like the engine: clearColor can be set, never read
  scene.addObject = (parent = null) => new Obj(scene, parent);
  Object.defineProperty(scene, 'children', { get: () => [...scene.all].filter(o => !o.parent) });
  scene.findByName = (n) => [...scene.all].filter(o => o.name === n);
  scene.instantiate = (pf) => {
    if (!pf || pf.kind !== 'prefab') throw new Error('instantiate needs a loaded prefab');
    const top = new Obj(scene, null, pf.file.split('/').pop()), j = pf.j;
    // (glTF materials get their base-colour texture, as the real loader gives them)
    const texs = {}, texOf = k => texs[k] || (texs[k] = { gltfMesh: k, destroyed: false, destroy() { if (this.destroyed) throw new Error('texture destroyed twice'); this.destroyed = true; globalThis.__texDestroyed = (globalThis.__texDestroyed || 0) + 1; } });
    const make = (i, parent) => { const n = j.nodes[i], o = new Obj(scene, parent, n.name || ''); if (n.matrix) { const D = decompose(n.matrix); o.t = D.t; o.r = D.r; o.s = D.s; } else { if (n.translation) o.t = [...n.translation]; if (n.rotation) o.r = [...n.rotation]; if (n.scale) o.s = [...n.scale]; } if (n.mesh !== undefined) o.addComponent('mesh', { mesh: { gltf: n.mesh }, skin: n.skin, material: (() => { const m = new templates['Phong Opaque Textured'](); m.params.diffuseTexture = texOf(n.mesh); m.params.ambientColor = [0, 0, 0, 1]; /* as the engine imports them: no light in the shade */ return m; })() }); for (const c of n.children || []) make(c, o); };
    for (const i of j.scenes[j.scene || 0].nodes) make(i, top);
    return { root: top };
  };
  const templates = {};
  const pipelines = { 'Phong Opaque': ['diffuseColor', 'ambientColor', 'specularColor', 'shininess', 'fogColor'], 'Phong Opaque Textured': ['diffuseTexture', 'diffuseColor', 'ambientColor', 'specularColor', 'shininess', 'fogColor'], 'Flat Opaque': ['color'], 'Flat Opaque Textured': ['flatTexture', 'color'], 'Baked Textured': ['flatTexture', 'color'], 'Baked Lit Textured': ['diffuseTexture', 'diffuseColor', 'ambientColor', 'specularColor', 'emissiveColor', 'shininess', 'fogColor'], 'Baked Lit': ['diffuseColor', 'ambientColor', 'specularColor', 'emissiveColor', 'shininess', 'fogColor'], 'Phong Ghost': ['diffuseColor', 'ambientColor', 'specularColor', 'shininess', 'fogColor'], 'Phong Ghost Textured': ['diffuseTexture', 'diffuseColor', 'ambientColor', 'specularColor', 'shininess', 'fogColor'] };
  for (const [name, params] of Object.entries(pipelines)) {
    templates[name] = class { constructor() { this.pipeline = name; this.params = {}; } hasParameter(p) { return params.includes(p); } };
    for (const p of params) templates[name].prototype['set' + p[0].toUpperCase() + p.slice(1)] = function (v) { if (v === undefined || v === null) throw new Error('bad material value ' + p); this.params[p] = v; };
    for (const p of params) Object.defineProperty(templates[name].prototype, p, { get() { return this.params[p] ?? (/Color$/.test(p) ? [1, 1, 1, 1] : undefined); }, configurable: true });   // reading a parameter (Wonderland: material.diffuseColor)
  }
  const engine = {
    scene, canvas: null, xr: null,
    meshes: { create: ({ vertexCount, indexData }) => { if (!vertexCount) throw new Error('vertexCount'); if (indexData && Math.max(...indexData.slice(0, 50000)) >= vertexCount) throw new Error('index out of range'); const attrs = {}; return { attribute: a => ({ set: (o, v) => { if (v.some(x => !Number.isFinite(x))) throw new Error('nan in mesh'); attrs[a] = v; } }), update() { }, attrs }; } },
    materials: { getTemplate: n => { if (!templates[n]) throw new Error('no pipeline ' + n); return templates[n]; } },
    textures: { create: c => ({ canvas: c, updates: 0, update() { this.updates++; } }) },
    loadGLTF: async (url) => prefabFromGlb(root + '/static/' + (typeof url === 'string' ? url : url.url)),
    onXRSessionStart: { add() { } },
  };
  return engine;
}

// 2D canvas that accepts every drawing call
class Ctx2D { constructor() { return new Proxy(this, { get: (t, k) => k in t ? t[k] : (() => { }), set: (t, k, v) => { t[k] = v; return true; } }); } }
export class FakeCanvas { constructor(w, h) { this.width = w; this.height = h; } getContext() { return new Ctx2D(); } }
