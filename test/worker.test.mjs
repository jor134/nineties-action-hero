// the Worker's progression save (Store, x-kind progress): read, write, merge (an old headset never loses what another finished), junk ignored
import { strict as assert } from 'node:assert';
import { Store } from '../worker/index.js';
const mem = new Map(), st = new Store({ storage: { get: async k => mem.get(k), put: async (k, v) => mem.set(k, v) } });
const req = (m, b) => new Request('https://x/api/progress/abc', { method: m, headers: { 'x-kind': 'progress', 'content-type': 'application/json' }, body: b });
assert.deepEqual((await (await st.fetch(req('GET'))).json()).done, []);
assert.deepEqual((await (await st.fetch(req('PUT', JSON.stringify({ done: ['jungle', 'BAD!'] })))).json()).done, ['jungle']);
assert.deepEqual((await (await st.fetch(req('PUT', JSON.stringify({ done: ['dam'] })))).json()).done, ['dam', 'jungle']);
console.log('ok');
