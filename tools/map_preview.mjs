// The mission menu's map previews: each level built headless (as in the game, any seed: the layout doesn't change), its plan saved
// to static/assets/maps/<level>.json (js/game/mapplan.js). Run after changing a level; npm test checks they're up to date.
// usage: node tools/map_preview.mjs [--check]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Heightfield, World } from '../js/game/world.js';
import { DAM, buildDam } from '../js/game/levels/dam.js';
import { JUNGLE, buildJungle } from '../js/game/levels/jungle.js';
import { CITY, buildCity } from '../js/game/levels/city.js';
import { previewOf } from '../js/game/mapplan.js';
const ROOT = new URL('../', import.meta.url), check = process.argv.includes('--check'); let stale = 0;
mkdirSync(new URL('static/assets/maps/', ROOT), { recursive: true });
for (const [L, build] of [[DAM, buildDam], [JUNGLE, buildJungle], [CITY, buildCity]]) {
  const hf = new Heightfield(new Uint8Array(readFileSync(new URL('static/' + L.height, ROOT))));
  const w = new World({ hf }); build(w, 1);
  const out = JSON.stringify(previewOf(L, w)), f = new URL(`static/assets/maps/${L.id}.json`, ROOT);
  let old = ''; try { old = readFileSync(f, 'utf8'); } catch (e) { /* new */ }
  if (old === out) continue;
  if (check) { stale++; console.log('stale:', f.pathname); } else { writeFileSync(f, out); console.log('wrote', f.pathname, out.length, 'bytes'); }
}
if (check && stale) { console.log('run: node tools/map_preview.mjs'); process.exit(1); }
