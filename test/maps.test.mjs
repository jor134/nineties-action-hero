// Checks every map in js/game/levels/index.js, so a new map is tested the moment it is registered (docs/MAKING_MAPS.md):
// its files exist, it builds on several seeds, everyone starts on open ground, the terrorists stand clear of walls, every hostage
// has a way out to the landing zone, the mission runs for two minutes without an error, and every map fits in the texture atlas
// beside everything that's always loaded (maps are freed when you leave them, so only one is in the atlas at a time).
// A map's own deeper checks (walking its route, reaching every objective) go in its own test (test/jungle.test.mjs is the model).
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { Mission } from '../js/game/mission.js';
import { LEVELS } from '../js/game/levels/index.js';

const ROOT = new URL('../', import.meta.url), at = f => new URL('static/' + f, ROOT);
const ATLAS_PX = JSON.parse(readFileSync(new URL('NinetiesActionHero.wlp', ROOT), 'utf8')).settings.rendering.textureAtlasSize[0], ATLAS = ATLAS_PX * ATLAS_PX;   // every texture in the game shares one atlas (CLAUDE.md; the project's setting, 16384 px since 13 Dec): overflow it and textures go missing everywhere

for (const [key, LV] of Object.entries(LEVELS)) {
  const D = LV.L, tag = `map ${key}`;
  // ---- the data ----
  assert(D.id === key, `${tag}: its id is "${D.id}", but it is registered as "${key}" (they must match)`);
  for (const f of ['title', 'time', 'terrain', 'height', 'start', 'lz', 'enemies', 'ways', 'brief']) assert(D[f] !== undefined, `${tag}: missing "${f}"`);
  assert(LV.name && typeof LV.build === 'function', `${tag}: needs a name and a build function in levels/index.js`);
  for (const f of [D.terrain, D.height, D.bld, ...(D.props || []).map(p => p.file), ...Object.values(D.models || {})].filter(Boolean)) assert(existsSync(at(f)), `${tag}: file missing: static/${f}`);
  assert(existsSync(at(`assets/maps/${key}.json`)), `${tag}: no map preview yet: run node tools/map_preview.mjs`);
  // ---- built, on a few seeds (objectives and hostages are picked at random each run) ----
  const hf = new Heightfield(new Uint8Array(readFileSync(at(D.height))));
  for (const seed of [1, 7, 23]) {
    const w = new World({ hf }); let L;
    try { L = LV.build(w, seed); } catch (e) { assert.fail(`${tag}: build failed on seed ${seed}: ${e.stack}`); }
    assert(L && L.def && Array.isArray(L.start) && L.start.length >= 3, `${tag}: build must return { def, start: a spot for each of the 3 players }`);
    const clear = (p, what) => {
      const g = w.ground(p[0], p[2], (p[1] || 0) + 1.0);
      assert(Number.isFinite(g), `${tag}: ${what} at ${p.map(v => (+v).toFixed(1))} has no ground under it`);
      assert(!w.blockedAt(p[0], p[2], g, 0.25, 1.7), `${tag}: ${what} at ${p.map(v => (+v).toFixed(1))} is inside a wall or prop`);
    };
    L.start.forEach((p, i) => clear(p, 'player start ' + (i + 1)));
    clear(D.lz, 'the landing zone (LZ)');
    // terrorists: [x, z] or [x, z, y] on their spot
    (L.def.enemies || D.enemies).forEach((e, i) => { const p = e.pos.length === 2 ? [e.pos[0], 0, e.pos[1]] : e.pos.length === 3 && e.pos[2] !== undefined && D.enemies === L.def.enemies ? [e.pos[0], e.pos[2] || 0, e.pos[1]] : e.pos; if (Array.isArray(p) && p.length === 3) { const g = w.ground(p[0], p[2], 1e4); assert(Number.isFinite(g), `${tag}: terrorist ${i} (${e.model}) has no ground under him`); } });
    // the way out: every hostage slot's node joins the network that reaches the LZ node
    const W = D.ways, adj = {};
    for (const l of W.links.split(/\s+/).filter(Boolean)) {
      const [a, b] = l.split('-'); assert(W.nodes[a] && W.nodes[b], `${tag}: ways link "${l}" names a node that doesn't exist`);
      (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a);
    }
    assert(W.nodes.LZ, `${tag}: ways.nodes needs an "LZ" node (where freed hostages walk to)`);
    const reach = new Set(['LZ']), todo = ['LZ']; while (todo.length) for (const n of adj[todo.pop()] || []) if (!reach.has(n)) { reach.add(n); todo.push(n); }
    for (const h of D.hostageSlots || []) assert(!h.node || reach.has(h.node), `${tag}: hostage slot "${h.node}" has no way out to the LZ (check ways.links)`);
    // the mission itself, two minutes with a player standing at the start (no exceptions, a sane state)
    if (seed === 1) {
      const m = new Mission(L.def, w, seed), pl = { id: 'a', head: [L.start[0][0], L.start[0][1] + 1.6, L.start[0][2]], feet: L.start[0].slice(), alive: true };
      try { for (let t = 0; t < 120; t += 0.1) m.update(0.1, [pl]); } catch (e) { assert.fail(`${tag}: the mission threw while running: ${e.stack}`); }
      assert(m.enemies.length > 0 || D.arena, `${tag}: no terrorists`);
    }
  }
  console.log(`${tag}: ok (${D.title}, ${D.enemies.length} terrorists, ${Math.round(D.time / 60)} min)`);
}

// ---- the shared texture atlas: every model's textures counted (tools/texel_table.py keeps static/assets/texels.json) ----
const T = JSON.parse(readFileSync(at('assets/texels.json'), 'utf8')), cost = v => (typeof v === 'number' ? v : (v.texels ?? v.total ?? 0));
const glbs = []; const walk = d => { for (const f of readdirSync(d)) { const p = d + '/' + f; if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.glb')) glbs.push(p); } };
walk(new URL('static/assets', ROOT).pathname);
const base = new URL('static/', ROOT).pathname;
const missing = glbs.map(p => p.slice(base.length)).filter(f => !(f in T) && !/(^|\/)(lo|mid|far)\//.test(f) && !f.startsWith('assets/anim'));
assert(!missing.length, `models not counted in the texture atlas yet: ${missing.join(', ')} - run python3 tools/texel_table.py`);
// a map's textures are freed when you leave it (game.js dropMap), so the atlas holds everything else plus ONE map at a time
// (texels.json counts the atlas's 64 px tiles and borders; 10% more is kept spare for packing, as measured on the runtime)
const mapFiles = new Set(), perMap = {};
for (const [k, LV] of Object.entries(LEVELS)) { const D = LV.L, fs = [D.terrain, D.bld, ...(D.props || []).map(p => p.file), ...Object.values(D.models || {})].filter(Boolean); fs.forEach(f => mapFiles.add(f)); perMap[k] = fs.reduce((a, f) => a + cost(T[f] || 0), 0); }
const always = Object.entries(T).filter(([f]) => !mapFiles.has(f)).reduce((a, [, v]) => a + cost(v), 0);
const [worst, worstT] = Object.entries(perMap).sort((a, b) => b[1] - a[1])[0], room = ATLAS / 1.1 - always;
for (const [k, t] of Object.entries(perMap)) assert(t <= room, `map ${k} needs ${(t / 1e6).toFixed(1)} M atlas texels but only ${(room / 1e6).toFixed(1)} M are free for a map (the rest: heroes, guns, terrorists). Shrink its textures (tools/slim_textures.py)`);
console.log(`texture atlas: ${(always / 1e6).toFixed(1)} M always loaded + the biggest map (${worst}) ${(worstT / 1e6).toFixed(1)} M = ${((always + worstT) * 1.1 / 1e6).toFixed(1)} M with packing, of ${(ATLAS / 1e6).toFixed(1)} M. Room for a map: ${(room / 1e6).toFixed(1)} M`);
// every pipeline the game asks for by name must be in the project AND used by a material there: packaging leaves out unused
// pipelines, so a material made at runtime on one silently fails (the tower glass and the hand editor's see-through hands stayed
// solid for days because 'Phong Ghost' was never shipped)
{
  const W = JSON.parse(readFileSync(new URL('NinetiesActionHero.wlp', ROOT), 'utf8')), names = {};
  for (const [id, p] of Object.entries(W.pipelines)) names[p.name || (p.link && p.link.name)] = id;
  const used = new Set(Object.values(W.materials).map(m => m.pipeline).filter(Boolean));
  const src = []; const walkJs = d => { for (const f of readdirSync(d)) { const p = d + '/' + f; if (statSync(p).isDirectory()) walkJs(p); else if (f.endsWith('.js')) src.push(readFileSync(p, 'utf8')); } };
  walkJs(new URL('js', ROOT).pathname);
  const asked = new Set(); for (const s of src) for (const m of s.matchAll(/newMat\(([^)]*)\)/g)) for (const n of m[1].matchAll(/'([^']+)'/g)) asked.add(n[1]);
  const defaults = /Opaque/;   // the default opaque pipelines are always packaged (every build has had them)
  for (const n of asked) if (!defaults.test(n)) assert(names[n] && used.has(names[n]), `pipeline "${n}" is asked for in code but no material in NinetiesActionHero.wlp uses it, so the build leaves it out`);
  console.log('pipelines asked for in code, all shipped:', [...asked].join(', '));
}
// every model's file header must match its size (the Quest's runtime refuses a .glb whose header says otherwise: 'Internal gltf
// loading error'; it happened to Downtown after an in-place edit, and the mock engine here never noticed)
for (const p of glbs) {
  const b = readFileSync(p), total = b.readUInt32LE(8), jl = b.readUInt32LE(12), bl = b.length >= 28 + jl ? b.readUInt32LE(20 + jl) : 0;
  assert(b.readUInt32LE(0) === 0x46546C67 && total === b.length && (b.length === 20 + jl || 28 + jl + bl === b.length), `${p.slice(base.length)}: a broken .glb header (says ${total} bytes, the file is ${b.length})`);
}
console.log('ok');
// (21 Dec) the skylines: every map with a backdrop has its panorama (and its night one) on disk, at the height its rows are for
{ const { readFileSync: rf, existsSync } = await import('node:fs');
  const png = f => { const b = rf(new URL('static/' + f, ROOT)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  let n = 0;
  for (const [id, E] of Object.entries(LEVELS)) { const D = E.L || E, B = D.backdrop; if (!B) continue;
    for (const f of [B.tex, B.night].filter(Boolean)) { assert(existsSync(new URL('static/' + f, ROOT)), id + ': ' + f + ' is there'); const [w, h] = png(f); assert.equal(h, B.H, id + ': ' + f + ' is ' + B.H + ' rows'); assert(w <= 4096, f + ' fits an atlas layer'); n++; }
    if (D.night) assert(B.night || id === 'battlefield', id + ' has a night run: its night skyline'); }
  for (const id of ['city', 'prison', 'futurecity', 'battlefield']) assert((LEVELS[id].L || LEVELS[id]).backdrop, id + ' has a skyline');
  console.log('skylines ok:', n, 'panoramas'); }
