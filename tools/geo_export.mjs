// helper of tools/bake_map.py: a level's pieces made in code (js/game/levels, their Geo), as JSON for the light baker
import { readFileSync } from 'node:fs'; import { World, Heightfield } from '../js/game/world.js'; import { LEVELS } from '../js/game/levels/index.js'; import { geoHash, FIXED } from '../js/game/bake.js';
const LV = LEVELS[process.argv[2]], R = new URL('../static/', import.meta.url), L = LV.build(new World({ hf: new Heightfield(new Uint8Array(readFileSync(new URL(LV.L.height, R)))) }), 1), out = {};
for (const k of FIXED(L.geo)) { const { p, n, t, i } = L.geo[k]; out[k] = { p, n, t, i }; }
process.stdout.write(JSON.stringify({ hash: geoHash(L.geo), geo: out, cars: L.cars || [], hide: LV.L.hide ? LV.L.hide.source : null }));
