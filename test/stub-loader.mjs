// node --import ./test/stub-loader.mjs ... : maps '@wonderlandengine/api' to the test stub (no npm install needed).
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === '@wonderlandengine/api') return { url: ${JSON.stringify(new URL('./wle-stub.mjs', import.meta.url).href)}, shortCircuit: true };
  return next(spec, ctx);
}`));
