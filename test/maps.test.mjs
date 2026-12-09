// Checks every map in js/game/levels/index.js, so a new map is tested the moment it is registered (docs/MAKING_MAPS.md):
// its files exist, it builds on several seeds, everyone starts on open ground, the terrorists stand clear of walls, every hostage
// has a way out to the landing zone, the mission runs for two minutes without an error, and the shared texture atlas still fits.
// A map's own deeper checks (walking its route, reaching every objective) go in its own test (test/jungle.test.mjs is the model).
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { Heightfield, World } from '../js/game/world.js';
import { Mission } from '../js/game/mission.js';
import { LEVELS } from '../js/game/levels/index.js';

const ROOT = new URL('../', import.meta.url), at = f => new URL('static/' + f, ROOT);
const ATLAS = 8192 * 8192;   // every texture in the game shares one atlas (CLAUDE.md): overflow it and textures go missing everywhere

for (const [key, LV] of Object.entries(LEVELS)) {
  const D = LV.L, tag = `map ${key}`;
  // ---- the data ----
  assert(D.id === key, `${tag}: its id is "${D.id}", but it is registered as "${key}" (they must match)`);
  for (const f of ['title', 'time', 'terrain', 'height', 'start', 'lz', 'enemies', 'ways', 'brief']) assert(D[f] !== undefined, `${tag}: missing "${f}"`);
  assert(LV.name && typeof LV.build === 'function', `${tag}: needs a name and a build function in levels/index.js`);
  for (const f of [D.terrain, D.height, D.bld, ...(D.props || []).map(p => p.file)].filter(Boolean)) assert(existsSync(at(f)), `${tag}: file missing: static/${f}`);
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
      assert(m.enemies.length > 0, `${tag}: no terrorists`);
    }
  }
  console.log(`${tag}: ok (${D.title}, ${D.enemies.length} terrorists, ${Math.round(D.time / 60)} min)`);
}

// ---- the shared texture atlas: every model's textures counted (tools/texel_table.py keeps static/assets/texels.json) ----
const T = JSON.parse(readFileSync(at('assets/texels.json'), 'utf8')), cost = v => (typeof v === 'number' ? v : (v.texels ?? v.total ?? 0));
const glbs = []; const walk = d => { for (const f of readdirSync(d)) { const p = d + '/' + f; if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.glb')) glbs.push(p); } };
walk(new URL('static/assets', ROOT).pathname);
const base = new URL('static/', ROOT).pathname;
const missing = glbs.map(p => p.slice(base.length)).filter(f => !(f in T) && !/(^|\/)(lo|mid)\//.test(f) && !f.startsWith('assets/anim'));
assert(!missing.length, `models not counted in the texture atlas yet: ${missing.join(', ')} - run python3 tools/texel_table.py`);
const total = Object.values(T).reduce((a, v) => a + cost(v), 0);
assert(total <= ATLAS * 0.97, `the shared texture atlas would overflow: ${(total / 1e6).toFixed(1)} M texels of ${(ATLAS / 1e6).toFixed(1)} M (keep 3% spare). Shrink textures (tools/slim_textures.py) or drop some`);
console.log(`texture atlas: ${(total / 1e6).toFixed(1)} M of ${(ATLAS / 1e6).toFixed(1)} M texels`);
console.log('ok');
