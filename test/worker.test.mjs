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
// the Quest app's ownership file: package and key fingerprint match the APK config, or the app opens in a browser tab, not VR
import { readFileSync } from 'node:fs';
const twa = JSON.parse(readFileSync(new URL('../android/twa-manifest.json', import.meta.url)));
const al = await (await W.fetch(new Request('https://x/.well-known/assetlinks.json'), {})).json();
assert.equal(al[0].target.package_name, twa.packageId);
assert.deepEqual(al[0].target.sha256_cert_fingerprints, [twa.fingerprints[0].value]);
// the old address (17 Dec): a visitor gets the store splash page; the Quest app (?app=1, its cookie, or its referrer) gets the game
{
  globalThis.HTMLRewriter = globalThis.HTMLRewriter || class { on() { return this; } transform(r) { return r; } };
  const ASSETS = { fetch: async r => { const p = new URL(r.url).pathname; return new Response(p === '/splash' ? 'SPLASH' : p === '/' || p === '/index.html' ? 'GAME' : 'X', { headers: { 'content-type': 'text/html' } }); } };
  const get = async (path, headers = {}) => W.fetch(new Request('https://x' + path, { headers }), { ASSETS });
  let r = await get('/'); assert.equal(await r.text(), 'SPLASH', 'a visitor gets the splash page');
  r = await get('/index.html'); assert.equal(await r.text(), 'SPLASH', 'by either name');
  r = await get('/?app=1'); assert.equal(await r.text(), 'GAME', 'the app gets the game'); assert.match(r.headers.get('set-cookie') || '', /nah_app=1/, 'and a cookie for next time');
  r = await get('/', { Cookie: 'x=2; nah_app=1' }); assert.equal(await r.text(), 'GAME', 'the cookie lets it back in'); assert.equal(r.headers.get('set-cookie'), null);
  r = await get('/', { Referer: 'android-app://com.jordanbreccia.ninetiesactionhero/' }); assert.equal(await r.text(), 'GAME', 'the app by its referrer');
  r = await get('/upload.html'); assert.equal(await r.text(), 'X', 'other pages untouched');
}
// (21 Dec) in-game feedback: posted to the Discord webhook secret as an embed, mentions off, no name; off without the secret; empty
// refused; 3 in 10 minutes from one address
{
  const posts = [], f0 = globalThis.fetch; globalThis.fetch = async (u, o) => { posts.push([u, JSON.parse(o.body)]); return Response.json({ id: '1', channel_id: '2' }); };
  const fb = (b, env, ip = '1.2.3.4') => W.fetch(new Request('https://x/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(b) }), env).then(r => r.json());
  const env = { DISCORD_FEEDBACK_WEBHOOK: 'https://discord.example/hook' };
  assert.deepEqual(await fb({ text: 'more maps please' }, {}), { ok: false, why: 'off' }, 'no webhook secret: off');
  assert.deepEqual(await fb({ text: ' ' }, env), { ok: false, why: 'empty' });
  assert.deepEqual(await fb({ topic: 'bug', text: 'Fell through the  floor\n@everyone', map: 'dam', hero: 'RAMON', plat: 'Quest app', full: true, coop: false, where: 'end' }, env), { ok: true });
  const [u, body] = posts[0]; assert.equal(u, env.DISCORD_FEEDBACK_WEBHOOK + '?wait=true'); assert.deepEqual(body.allowed_mentions, { parse: [] }, 'mentions off');
  assert.equal(body.content, '**Bug:** Fell through the floor @everyone'); assert.match(body.embeds[0].description, /Map: dam.*Hero: RAMON.*Quest app.*Full game.*Solo.*From: end/);
  await fb({ text: 'two' }, env); await fb({ text: 'three' }, env); assert.deepEqual(await fb({ text: 'four' }, env), { ok: false, why: 'slow' }, 'the fourth in 10 minutes: slow down');
  assert.deepEqual(await fb({ text: 'another player' }, env, '5.6.7.8'), { ok: true }, 'someone else can still send');
  // (28 Dec) "sent" only if Discord shows the message it made; a forum channel gets a thread title; a webhook pasted with quotes or spaces still works
  globalThis.fetch = async () => new Response(null, { status: 204 }); assert.equal((await fb({ text: 'gone?' }, env, '9.0.0.1')).ok, false, 'no message back: not sent');
  globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); return b.thread_name ? Response.json({ id: '3' }) : new Response('{}', { status: 400 }); }; assert.equal((await fb({ text: 'to a forum' }, env, '9.0.0.2')).ok, true);
  globalThis.fetch = async () => new Response('{}', { status: 404 }); assert.deepEqual(await fb({ text: 'deleted hook' }, env, '9.0.0.3'), { ok: false, why: 'discord', code: 404 });
  // DEV > KEYBOARD TEST: its log to the same channel
  { const got = []; globalThis.fetch = async (u, o) => { got.push(JSON.parse(o.body)); return Response.json({ id: '1' }); }; const kb = b => W.fetch(new Request('https://x/api/kbtest', { method: 'POST', body: JSON.stringify(b), headers: { 'cf-connecting-ip': '9.9.9.9' } }), env).then(r => r.json());
    assert.equal((await kb({ way: 2, name: 'x', n: 0, log: ['1 focus', '2 ```@everyone'] })).ok, true); assert(/Way 2/.test(got[0].content) && got[0].content.length < 2000 && got[0].allowed_mentions.parse.length === 0 && got[0].content.split('```').length === 3); assert.equal((await kb({})).ok, false); }
  // opened in a browser: says how it stands, never the address
  let asked = ''; globalThis.fetch = async u => { asked = u; return Response.json({ name: 'In-game feedback', channel_id: '77', token: 'SECRET' }); };
  const say = await (await W.fetch(new Request('https://x/api/feedback'), { DISCORD_FEEDBACK_WEBHOOK: ' "https://discord.example/hook" ' })).text(); assert.equal(asked, 'https://discord.example/hook'); assert(/^WORKING/.test(say) && /77/.test(say) && !/SECRET|discord\.example/.test(say), say);
  globalThis.fetch = f0;
}
// PvP for everyone (28 Dec): no PIN; the lobby answers, a match opens, one address can't open them by the hundred
{ const got = []; const ns = n => ({ idFromName: x => x, get: x => ({ fetch: async r => { got.push([n, x, typeof r === 'string' ? r : r.url]); return new Response('{"code":null}'); } }) }), E = { LOBBY: ns('lobby'), PVP: ns('pvp') }, q = (u, h = {}) => W.fetch(new Request('https://x' + u, { headers: { 'cf-connecting-ip': '5.5.5.5', ...h } }), E);
  assert.equal((await q('/api/pvp/quick')).status, 200); assert.equal((await q('/ws/pvp/ABCD')).status, 426); assert.equal((await q('/ws/pvp/ABCD', { Upgrade: 'websocket' })).status, 200); assert.deepEqual(got.map(g => g.slice(0, 2)), [['lobby', 'pvp'], ['pvp', 'ABCD']]); let last = 0; for (let k = 0; k < 60; k++) last = (await q('/api/pvp/quick')).status; assert.equal(last, 429); }
// (30 Dec) quick match for a free player: only matches on the Cave, now and next round
{ const { Lobby, Store } = await import('../worker/index.js'), mem = () => { const M = new Map(); return { storage: { get: async k => structuredClone(M.get(k)), put: async (k, v) => { M.set(k, structuredClone(v)); } } }; }, L = new Lobby(mem()), up = b => L.fetch(new Request('https://l/update', { method: 'POST', body: JSON.stringify({ max: 16, open: true, ...b }) })), q = async s => (await (await L.fetch(new Request('https://l/quick?max=16' + s))).json()).code;
  await up({ code: 'JUNG', n: 9 }); assert.equal(await q('&free=1'), null); await up({ code: 'CAVE', n: 2, free: true }); assert.equal(await q('&free=1'), 'CAVE'); assert.equal(await q(''), 'JUNG', 'the fullest, for the full game');
  // anonymous play counts: known steps only, one number a day, read only with the PIN's ticket, nothing else kept
  const { ticket } = await import('../worker/match.js'), S = new Store(mem()), E = { DEV_PIN: '2468', STORE: { idFromName: x => x, get: () => ({ fetch: (u, o) => S.fetch(new Request(u, o)) }) } }, post = (b, ip = '7.7.7.7') => W.fetch(new Request('https://x/api/steps', { method: 'POST', body: JSON.stringify(b), headers: { 'cf-connecting-ip': ip } }), E), get = t => W.fetch(new Request('https://x/api/steps', { headers: t ? { 'x-ticket': t } : {} }), E);
  assert.equal((await post({ s: 'launch', n: 1, pid: 'meta123' })).status, 200); await post({ s: 'launch', n: 1 }); await post({ s: 'won', n: 0 }); assert.equal((await post({ s: '__proto__' })).status, 400); assert.equal((await post(null)).status, 400);
  assert.equal((await get()).status, 403); assert.equal((await get('zzzzzz.' + '0'.repeat(32))).status, 403); const j = await (await get(await ticket('2468'))).json(); assert.deepEqual(Object.values(j.days), [{ n: { launch: 2 }, o: { won: 1 } }]); assert(!/meta123|7\.7/.test(JSON.stringify(j)));
  let last = 0; for (let k = 0; k < 70; k++) last = (await post({ s: 'menu', n: 1 }, '8.8.8.8')).status; assert.equal(last, 429); }
console.log('ok');
