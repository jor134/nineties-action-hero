// the Worker's progression save (Store, x-kind progress): read, write, merge (an old headset never loses what another finished), junk ignored
import { strict as assert } from 'node:assert';
import W, { Store } from '../worker/index.js';
const mem = new Map(), st = new Store({ storage: { get: async k => mem.get(k), put: async (k, v) => mem.set(k, v) } });
const req = (m, b) => new Request('https://x/api/progress/abc', { method: m, headers: { 'x-kind': 'progress', 'content-type': 'application/json' }, body: b });
assert.deepEqual((await (await st.fetch(req('GET'))).json()).done, []);
assert.deepEqual((await (await st.fetch(req('PUT', JSON.stringify({ done: ['jungle', 'BAD!'] })))).json()).done, ['jungle']);
assert.deepEqual((await (await st.fetch(req('PUT', JSON.stringify({ done: ['dam'] })))).json()).done, ['dam', 'jungle']);
assert.deepEqual((await (await st.fetch(req('DELETE'))).json()).done, [], 'reset (DEV > RESET MY PROGRESS)');
// the DEV lock: the right PIN opens it, a wrong one doesn't (and waits); no secret set: locked
const dev = (pin, env) => W.fetch(new Request('https://x/api/dev', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) }), env);
assert.equal((await (await dev('2468', { DEV_PIN: '2468' })).json()).ok, true);
const t0 = Date.now(), bad = await dev('1111', { DEV_PIN: '2468' }); assert(bad.status === 403 && Date.now() - t0 >= 900, 'wrong PIN: refused after a wait');
assert.equal((await (await dev('9999', { HANDS_PIN: '9999' })).json()).ok, true, 'falls back to the uploader PIN');
assert.equal((await dev('', {})).status, 403, 'no secret: locked');
console.log('ok');
