// Runs before every `wrangler deploy` (wrangler.toml [build]): copies static/ (models, sounds, dam, icons, PWA files)
// next to the editor's packaged output in deploy/, and the runtime module to deploy/_wle (the asset uploader skips node_modules).
import { cpSync, existsSync } from 'node:fs';
cpSync('static', 'deploy', { recursive: true });
if (existsSync('deploy/node_modules')) cpSync('deploy/node_modules', 'deploy/_wle', { recursive: true });
console.log('deploy/ ready: static assets copied');
