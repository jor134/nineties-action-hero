// Runs before every `wrangler deploy` (wrangler.toml [build]): copies static/ (models, sounds, dam, icons, PWA files)
// next to the editor's packaged output in deploy/, and the runtime module to deploy/_wle (the asset uploader skips node_modules).
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
cpSync('static', 'deploy', { recursive: true });
cpSync('js/game/mesh-simplify.js', 'deploy/mesh-simplify.js');   // the mesh editor's web worker (static/simplify-worker.js) imports it
// a new cache name for every deploy: the service worker keeps models cache-first, so without this a changed model (same file
// name) never reached a headset that had the old one
writeFileSync('deploy/sw.js', readFileSync('deploy/sw.js', 'utf8').replace("'nah-v1'", `'nah-${Date.now().toString(36)}'`));
if (existsSync('deploy/node_modules')) cpSync('deploy/node_modules', 'deploy/_wle', { recursive: true });
console.log('deploy/ ready: static assets copied');
