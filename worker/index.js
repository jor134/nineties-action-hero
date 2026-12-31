// Cloudflare Worker for Danger Back: Never Look Back (repo: nineties-action-hero).
// - serves the packaged Wonderland build (./deploy) through the ASSETS binding
// - adds the web-app manifest and service worker to index.html (so the game installs as an app, also on Quest)
// - /ws/<CODE>: a co-op room for up to 3 players (Durable Object). The first player in is the host and runs the mission;
//   the room just relays messages and tells everyone who the host is. A room is open to strangers unless its host closes it.
// - /api/quick: quick play - the code of an open room with space (the fullest first), or null (then the player starts one). Rooms
//   tell the Lobby (Durable Object) how many are in and whether they're open.
// - /api/models: models uploaded from /upload.html (any phone or computer) for the in-game mesh editor and rig room, in the R2
//   bucket nah-models: src/<id>.glb as uploaded, saved/<id>.glb as reduced in the headset. Writing needs the HANDS_PIN too.
// - /api/hands, /api/rigs: the heroes' hand settings and the rig room's joint placements from the in-game hand editor (Durable Object Store). Anyone can read them (the game
//   loads them at start); writing needs the PIN set as the Worker secret HANDS_PIN (Cloudflare dashboard: Worker > Settings >
//   Variables and Secrets). No PIN set: writing is refused.

import { ticket, goodTicket } from './match.js';
import { STEPS } from '../js/game/steps.js';
export { PvpRoom } from './match.js';

const MAX_PLAYERS = 3, MAX_INVADERS = 2;   // heroes; players as terrorists (21 Dec, invade) on top

export const ASSET_LINKS = [{ relation: ['delegate_permission/common.handle_all_urls'],
  target: { namespace: 'android_app', package_name: 'com.jordanbreccia.ninetiesactionhero',
    sha256_cert_fingerprints: ['21:A4:54:8D:14:45:81:71:98:24:07:B7:0F:AA:C0:97:2C:05:8B:46:64:1C:AC:5B:11:A6:4F:1C:F8:71:FE:D9'] } }];

const FB_LOOK = { t: 0, say: '' };
const FB_SEEN = new Map(), PV_SEEN = new Map(), ST_SEEN = new Map();   // /api/feedback: when each address last sent (this Worker instance)
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/ws\/([A-Z0-9]{4})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
      const id = env.ROOMS.idFromName(m[1]), r = new Request(req); r.headers.set('x-room', m[1]);
      return env.ROOMS.get(id).fetch(r);
    }
    // PvP (22 Dec; 30 Dec, Jordan: for everyone; free players on the Cave only - worker/match.js, free=1 finds them a match there):
    // /ws/pvp/<CODE>, a match for up to 16 (worker/match.js); /api/pvp/quick, the code of the fullest open match with room. One address can't
    // open them by the hundred
    const pv = url.pathname.match(/^\/(?:ws\/pvp\/([A-Z0-9]{4})|api\/pvp\/(quick))$/);
    if (pv) {
      const ip = req.headers.get('cf-connecting-ip') || '', now = Date.now(), seen = (PV_SEEN.get(ip) || []).filter(t => now - t < 6e4); if (seen.length >= 40) return new Response('{"error":"slow"}', { status: 429, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); seen.push(now); PV_SEEN.set(ip, seen); if (PV_SEEN.size > 5000) PV_SEEN.clear();
      if (pv[2]) return env.LOBBY.get(env.LOBBY.idFromName('pvp')).fetch('https://lobby/quick?max=16' + (url.searchParams.get('free') === '1' ? '&free=1' : ''));
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
      const r = new Request(req); r.headers.set('x-room', pv[1]); return env.PVP.get(env.PVP.idFromName(pv[1])).fetch(r);
    }
    // Digital Asset Links: proves the Quest app (com.jordanbreccia.ninetiesactionhero, signed with the release key) owns this site,
    // so the app opens it full-screen in VR instead of in a browser tab
    if (url.pathname === '/.well-known/assetlinks.json') return Response.json(ASSET_LINKS);
    if (url.pathname === '/api/quick') return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch('https://lobby/quick' + (url.searchParams.get('as') === 'enemy' ? '?as=enemy' : ''));   // as=enemy: a mission in play that lets invaders in
    if (url.pathname.startsWith('/api/models')) return models(req, env, url);
    if (url.pathname.startsWith('/api/footage')) return footage(req, env, url);
    // In-game feedback (21 Dec, Jordan: "I'd rather have people leave feedback in a helpful manner than leave 1 star reviews"), as in
    // You Can't Hide: FEEDBACK & IDEAS in the menus, posted to the game's Discord staff channel through the webhook in the Worker
    // secret DISCORD_FEEDBACK_WEBHOOK (the studio sets it; never in the code). No name sent, mentions off, 3 in 10 minutes and 12 a
    // day from one address (counted per Worker instance: a speed bump, not a wall). Kept nowhere else.
    // Opened in a browser (GET) it says whether the webhook is there and Discord knows it (never the address itself), asked at most once a minute.
    const hook = String(env.DISCORD_FEEDBACK_WEBHOOK || '').trim().replace(/^["'<]+|["'>]+$/g, '').replace(/[?#].*$/, '');
    if (url.pathname === '/api/feedback' && req.method === 'GET') {
      if (Date.now() - FB_LOOK.t > 6e4) {
        FB_LOOK.t = Date.now(); const r = hook && await fetch(hook).catch(() => null), j = r && r.ok ? await r.json().catch(() => null) : null;
        FB_LOOK.say = !hook ? 'NOT WORKING: the Worker has no DISCORD_FEEDBACK_WEBHOOK.' : r && r.ok && j && j.channel_id ? `WORKING: Discord knows the webhook "${String(j.name || '').slice(0, 80)}" (channel ${j.channel_id}).` : `NOT WORKING: DISCORD_FEEDBACK_WEBHOOK is set, but Discord answered ${r ? r.status : 'nothing (is it a full https address?)'}.`;
      }
      return new Response(FB_LOOK.say, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
    }
    // DEV > KEYBOARD TEST (js/game/keyboard.js): what the headset's browser did, to the same channel. No typed words, only how many letters
    if (url.pathname === '/api/kbtest' && req.method === 'POST') {
      const b = await req.json().catch(() => ({})), ip = 'kb' + (req.headers.get('cf-connecting-ip') || ''), now = Date.now(), seen = (FB_SEEN.get(ip) || []).filter(t => now - t < 36e5), out = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
      if (!hook || seen.length >= 24 || !(b.way >= 1 && b.way <= 9)) return out({ ok: false }); seen.push(now); FB_SEEN.set(ip, seen);
      const log = (Array.isArray(b.log) ? b.log : []).slice(0, 60).map(l => String(l).replace(/[`\r\n]/g, ' ').slice(0, 160)).join('\n').slice(0, 1700), send = () => fetch(hook + '?wait=true', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'Danger Back keyboard test', allowed_mentions: { parse: [] }, content: `**Way ${b.way | 0}** ${String(b.name || '').replace(/[`\r\n]/g, ' ').slice(0, 40)}: ${(b.n | 0) ? (b.n | 0) + ' letters came' : 'no text'}\n\`\`\`\n${log}\n\`\`\`` }) }).catch(() => null);
      let r = await send(); if (r && r.status === 429) { await new Promise(x => setTimeout(x, 2000)); r = await send(); } return out({ ok: !!(r && r.ok) });
    }
    if (url.pathname === '/api/feedback' && req.method === 'POST') {
      const h = { 'content-type': 'application/json', 'cache-control': 'no-store' }, out = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: h });
      const b = await req.json().catch(() => ({})), TOPICS = { idea: 'Idea', bug: 'Bug', map: 'Map / hero request', other: 'Other' };
      const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 500), topic = TOPICS[b.topic] || 'Other';
      if (text.length < 3) return out({ ok: false, why: 'empty' });
      if (!hook) return out({ ok: false, why: 'off' });
      const ip = req.headers.get('cf-connecting-ip') || '', now = Date.now(), seen = (FB_SEEN.get(ip) || []).filter(t => now - t < 864e5);
      if (seen.filter(t => now - t < 6e5).length >= 3 || seen.length >= 12) return out({ ok: false, why: 'slow' });
      seen.push(now); FB_SEEN.set(ip, seen); if (FB_SEEN.size > 5000) FB_SEEN.clear();
      const clip = (v, n) => String(v || '').replace(/[\r\n`]/g, ' ').slice(0, n);
      const meta = [clip(b.map, 24) && 'Map: ' + clip(b.map, 24), clip(b.hero, 24) && 'Hero: ' + clip(b.hero, 24), clip(b.plat, 16) && 'On: ' + clip(b.plat, 16), b.full != null && (b.full ? 'Full game' : 'Free'), b.coop ? 'Co-op' : 'Solo', clip(b.where, 12) && 'From: ' + clip(b.where, 12)].filter(Boolean).join('  ·  ');
      // the words as plain text too (some Discord settings hide the coloured box); wait=true: Discord answers with the message it made, the
      // only proof it is there; a forum channel refuses a message without a title for its thread
      const msg = { username: 'Danger Back feedback', allowed_mentions: { parse: [] }, content: `**${topic}:** ${text}`,
        embeds: [{ description: meta.slice(0, 2000), color: { Bug: 0xe05050, Idea: 0x50c878, 'Map / hero request': 0x5090e0, Other: 0xb0b0b0 }[topic], timestamp: new Date().toISOString() }] };
      const post = m => fetch(hook + '?wait=true', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m) }).catch(() => null);
      let res = await post(msg); if (res && res.status === 400) res = await post({ ...msg, thread_name: `${topic}: ${text}`.slice(0, 90) });
      const made = res && res.ok ? await res.json().catch(() => null) : null;
      if (made && made.id) return out({ ok: true });
      console.warn('feedback: Discord answered', res ? res.status : 'nothing'); return out({ ok: false, why: 'discord', code: res ? res.status : 0 });   // code: 401 or 404 = the webhook was deleted or pasted wrong
    }
    // the DEV menu's lock (17 Dec, Jordan): the headset sends the PIN typed on its keypad; the Worker checks it against the secret
    // DEV_PIN (or, without it, the uploader's HANDS_PIN). A wrong PIN waits a second before answering (no fast guessing)
    if (url.pathname === '/api/dev' && req.method === 'POST') {
      const want = env.DEV_PIN || env.HANDS_PIN, h = { 'content-type': 'application/json', 'cache-control': 'no-store' };
      if (!want) return new Response('{"ok":false,"error":"no DEV_PIN or HANDS_PIN secret on the Worker"}', { status: 403, headers: h });
      let pin = ''; try { pin = String((await req.json()).pin || ''); } catch (e) { /* no body */ }
      const enc = new TextEncoder(), x = enc.encode(pin), y = enc.encode(String(want)); let diff = x.length ^ y.length; for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
      if (diff) { await new Promise(r => setTimeout(r, 1000)); return new Response('{"ok":false}', { status: 403, headers: h }); }
      return new Response(JSON.stringify({ ok: true, ticket: await ticket(want) }), { headers: h });   // ticket: proof of the PIN for the server (PvP asked for it until 28 Dec; nothing does now)
    }
    // anonymous play counts (js/game/steps.js): one number a day per step, nothing about who. Read with a ticket the PIN gives (/steps.html)
    if (url.pathname === '/api/steps') {
      const h = { 'content-type': 'application/json', 'cache-control': 'no-store' }, st = () => env.STORE.get(env.STORE.idFromName('steps'));
      if (req.method === 'GET') { if (!await goodTicket(env.DEV_PIN || env.HANDS_PIN, req.headers.get('x-ticket'))) return new Response('{"error":"pin"}', { status: 403, headers: h }); return st().fetch('https://store/', { headers: { 'x-kind': 'steps' } }); }
      if (req.method !== 'POST') return new Response('{"error":"method"}', { status: 405, headers: h });
      const b = await req.json().catch(() => ({})); if (!b || !Object.hasOwn(STEPS, String(b.s))) return new Response('{"ok":false}', { status: 400, headers: h });
      const ip = req.headers.get('cf-connecting-ip') || '', now = Date.now(), seen = (ST_SEEN.get(ip) || []).filter(t => now - t < 36e5); if (seen.length >= 60) return new Response('{"ok":false}', { status: 429, headers: h }); seen.push(now); ST_SEEN.set(ip, seen); if (ST_SEEN.size > 5000) ST_SEEN.clear();   // (in memory only)
      return st().fetch('https://store/', { method: 'POST', headers: { 'x-kind': 'steps' }, body: JSON.stringify({ s: String(b.s), n: b.n ? 1 : 0 }) });
    }
    // a player's progression (js/game/progress.js): which missions they've finished. One Store object per player id (made on the headset)
    const pg = url.pathname.match(/^\/api\/progress\/([a-z0-9]{16,40})$/);
    if (pg) return env.STORE.get(env.STORE.idFromName('progress:' + pg[1])).fetch(new Request(req, { headers: { ...Object.fromEntries(req.headers), 'x-kind': 'progress' } }));
    const api = url.pathname.match(/^\/api\/(hands|rigs)$/);   // hands: the hand editor; rigs: joint placements from the rig room
    if (api) return env.STORE.get(env.STORE.idFromName(api[1])).fetch(new Request(req, { headers: { ...Object.fromEntries(req.headers), 'x-pin-ok': env.HANDS_PIN ? '1' : '0', 'x-pin': env.HANDS_PIN || '' } }));
    // Wonderland's page imports its engine API from /node_modules/..., but the asset uploader skips node_modules
    // folders, so the deploy script copies it to /_wle/ (see package.json "deploy")
    if (url.pathname.startsWith('/node_modules/')) {
      const alt = new URL(req.url); alt.pathname = '/_wle/' + url.pathname.slice('/node_modules/'.length);
      const r = await env.ASSETS.fetch(new Request(alt, req)); if (r.ok) return r;
    }
    // The game page is for the Quest app only (17 Dec, Jordan): anyone else who opens the old address gets the store splash page
    // (static/splash.html). The app opens /?app=1 (android/twa-manifest.json startUrl), which leaves a year-long cookie so its
    // reloads and later launches go straight in; a Trusted Web Activity's android-app:// referrer counts too. Development in a
    // browser: open /?app=1 once.
    let appCookie = null;
    if (url.pathname === '/' || url.pathname === '/index.html') {
      const ck = req.headers.get('Cookie') || '', ref = req.headers.get('Referer') || '', ask = url.searchParams.get('app') === '1';
      const isApp = ask || /(?:^|;\s*)nah_app=1(?:;|$)/.test(ck) || ref.startsWith('android-app://com.jordanbreccia.ninetiesactionhero');
      if (!isApp) {
        const sp = await env.ASSETS.fetch(new Request(new URL('/splash', url), { headers: req.headers }));
        return new Response(sp.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (!/(?:^|;\s*)nah_app=1(?:;|$)/.test(ck)) appCookie = 'nah_app=1; Path=/; Max-Age=31536000; Secure; SameSite=Lax';
    }
    const res = await env.ASSETS.fetch(req);
    const type = res.headers.get('content-type') || '';
    if (!type.includes('text/html')) return res;
    // web-app install: manifest, theme colour, icons, service worker
    const page = new HTMLRewriter().on('head', {
      element(el) {
        el.append(`<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#000000">
<link rel="apple-touch-icon" href="/icons/icon-192.png"><meta name="mobile-web-app-capable" content="yes">
<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));</script>`, { html: true });
      },
    }).transform(res);
    if (!appCookie && !['/', '/index.html'].includes(url.pathname)) return page;
    const out = new Response(page.body, page); out.headers.set('cache-control', 'no-store'); if (appCookie) out.headers.append('set-cookie', appCookie); return out;
  },
};

export class Room {
  constructor(state, env) { this.state = state; this.env = env; }
  players(except = null) { return this.state.getWebSockets().filter(ws => ws !== except).map(ws => ws.deserializeAttachment()).filter(Boolean); }
  heroes(except = null) { return this.players(except).filter(p => p.role !== 'enemy'); }
  // inv: the host lets invaders in (Settings > ALLOW INVADERS); live: a mission is being played (only then can they join)
  async info() { if (this.code === undefined) { this.code = (await this.state.storage.get('code')) || null; const o = await this.state.storage.get('open'); this.open = o === undefined ? true : o; this.inv = !!(await this.state.storage.get('inv')); this.live = !!(await this.state.storage.get('live')); } return { code: this.code, open: this.open, inv: this.inv, live: this.live }; }
  async report(except = null) {   // tell the lobby how many are in and whether strangers may join
    const { code, open, inv, live } = await this.info(); if (!code || !this.env || !this.env.LOBBY) return;
    const n = this.heroes(except).length, e = this.players(except).length - n;
    try { await this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).fetch('https://lobby/update', { method: 'POST', body: JSON.stringify({ code, n, e, open, inv: inv && live && n > 0 }) }); } catch (x) { /* the lobby is best effort */ }
  }
  host() { const ps = this.heroes(); return ps.length ? ps.reduce((a, b) => (a.joined <= b.joined ? a : b)).id : null; }   // never an invader
  async fetch(req) {
    const live = this.state.getWebSockets(), role = new URL(req.url).searchParams.get('as') === 'enemy' ? 'enemy' : 'hero';
    await this.info(); const all = live.map(w => w.deserializeAttachment()).filter(Boolean), nInv = all.filter(p => p.role === 'enemy').length;
    if (role === 'enemy' ? (nInv >= MAX_INVADERS || !this.inv || !this.live || all.length - nInv === 0) : all.length - nInv >= MAX_PLAYERS) return new Response('room full', { status: 409 });
    await this.info(); const code = req.headers.get('x-room'); if (code && code !== this.code) { this.code = code; await this.state.storage.put('code', code); }
    if (live.length === 0) { if (!this.open) { this.open = true; await this.state.storage.put('open', true); } if (this.live) { this.live = false; await this.state.storage.put('live', false); } }   // an empty room starts open again, not in a mission
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    const id = Math.random().toString(36).slice(2, 8);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id, joined: Date.now(), name: 'HERO', role });
    server.send(JSON.stringify({ t: 'welcome', id, host: this.host(), players: this.players(), open: this.open }));
    this.broadcast({ t: 'join', id, host: this.host(), role }, server);
    await this.report();
    return new Response(null, { status: 101, webSocket: client });
  }
  broadcast(msg, except = null) {
    const s = typeof msg === 'string' ? msg : JSON.stringify(msg);
    for (const ws of this.state.getWebSockets()) if (ws !== except) { try { ws.send(s); } catch (e) { /* closing */ } }
  }
  async webSocketMessage(ws, data) {
    const me = ws.deserializeAttachment(); if (!me || typeof data !== 'string' || data.length > 16384) return;
    let msg; try { msg = JSON.parse(data); } catch (e) { return; }
    if (msg.t === 'hello') { me.name = String(msg.name || 'HERO').slice(0, 16); me.hero = String(msg.hero || '').slice(0, 24); ws.serializeAttachment(me); this.broadcast({ t: 'roster', players: this.players(), host: this.host(), open: (await this.info()).open }); return; }
    if (msg.t === 'open') {   // the host opens or closes the room to strangers (quick play); and (invade) whether invaders may come, and whether a mission is on
      if (me.id !== this.host()) return; this.open = !!msg.open; await this.state.storage.put('open', this.open);
      if (msg.inv !== undefined) { this.inv = !!msg.inv; await this.state.storage.put('inv', this.inv); } if (msg.live !== undefined) { this.live = !!msg.live; await this.state.storage.put('live', this.live); }
      await this.report();
      this.broadcast({ t: 'roster', players: this.players(), host: this.host(), open: this.open }); return;
    }
    msg.f = me.id;
    if (msg.to) { for (const o of this.state.getWebSockets()) { const a = o.deserializeAttachment(); if (a && a.id === msg.to) o.send(JSON.stringify(msg)); } return; }
    this.broadcast(JSON.stringify(msg), ws);
  }
  async webSocketClose(ws) { await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const me = ws.deserializeAttachment(); try { ws.close(1000, 'bye'); } catch (e) { /* already closed */ }
    if (me) this.broadcast({ t: 'leave', id: me.id, host: this.host() }, ws);
    await this.report(ws);
  }
}

// quick play: the open rooms with someone in, { code: { n, open, at } }; a room drops out when it empties, closes, or goes quiet
// for 3 hours (a room that died without saying so)
export class Lobby {
  constructor(state) { this.state = state; }
  async fetch(req) {
    const url = new URL(req.url), now = Date.now(), rooms = (await this.state.storage.get('rooms')) || {};
    for (const [c, r] of Object.entries(rooms)) if (now - r.at > 3 * 3600e3) delete rooms[c];
    if (req.method === 'POST' && url.pathname === '/update') {
      let b; try { b = await req.json(); } catch (e) { return new Response('bad', { status: 400 }); }
      if (!/^[A-Z0-9]{4}$/.test(String(b.code))) return new Response('bad', { status: 400 });
      if (b.n > 0 && (b.open || b.inv)) rooms[b.code] = { n: Math.min(b.max === 16 ? 16 : MAX_PLAYERS, +b.n || 0), e: Math.min(MAX_INVADERS, +b.e || 0), open: b.open !== false, inv: !!b.inv, ...(b.free ? { fr: 1 } : {}), at: now }; else delete rooms[b.code];
      await this.state.storage.put('rooms', rooms); return new Response('ok');
    }
    const enemy = url.searchParams.get('as') === 'enemy';   // an invader: a mission on, invaders let in, a slot free; the busiest first
    const best = Object.entries(rooms).filter(([, r]) => enemy ? r.inv && (r.e || 0) < MAX_INVADERS : r.open !== false && (url.searchParams.get('free') !== '1' || r.fr) && r.n < (url.searchParams.get('max') === '16' ? 16 : MAX_PLAYERS)).sort((a, b) => b[1].n - a[1].n || b[1].at - a[1].at)[0];
    return new Response(JSON.stringify({ code: best ? best[0] : null, rooms: Object.keys(rooms).length }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
}

// hand settings: { heroes: { <id>: {...} }, rev, at } in Durable Object storage
export class Store {
  constructor(state) { this.state = state; }
  async fetch(req) {
    const cors = { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
    if (req.headers.get('x-kind') === 'steps') {   // { '2026-12-31': { n: { launch: 4, ... }, o: { ... } } }: n new headsets, o those from before 30 Dec
      const days = (await this.state.storage.get('steps')) || {}; if (req.method !== 'POST') return new Response(JSON.stringify({ steps: STEPS, days }), { headers: cors });
      const b = await req.json(), d = days[new Date().toISOString().slice(0, 10)] ||= { n: {}, o: {} }, g = b.n ? d.n : d.o; g[b.s] = (g[b.s] || 0) + 1;
      for (const k of Object.keys(days).sort().slice(0, -400)) delete days[k]; await this.state.storage.put('steps', days); return new Response('{"ok":true}', { headers: cors });
    }
    if (req.headers.get('x-kind') === 'progress') {   // a player's finished missions: anyone may read or write their own id (nothing to steal: unlocks)
      if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'access-control-allow-methods': 'GET, PUT, DELETE', 'access-control-allow-headers': 'content-type' } });
      const cur = (await this.state.storage.get('progress')) || { v: 1, done: [] };
      if (req.method === 'GET') return new Response(JSON.stringify(cur), { headers: cors });
      if (req.method === 'DELETE') { const doc = { v: 1, done: [], at: Date.now() }; await this.state.storage.put('progress', doc); return new Response(JSON.stringify(doc), { headers: cors }); }   // DEV > RESET MY PROGRESS
      if (req.method !== 'PUT') return new Response('{"error":"method"}', { status: 405, headers: cors });
      let body; try { const t = await req.text(); if (t.length > 4000) throw 0; body = JSON.parse(t); } catch (e) { return new Response('{"error":"bad body"}', { status: 400, headers: cors }); }
      const done = [...new Set([...(cur.done || []), ...((body && Array.isArray(body.done) ? body.done : []).filter(x => /^[a-z0-9_]{1,24}$/.test(String(x))))])].slice(0, 64).sort();   // merged: never lost by an old headset
      const doc = { v: 1, done, at: Date.now() }; await this.state.storage.put('progress', doc);
      return new Response(JSON.stringify(doc), { headers: cors });
    }
    const doc = (await this.state.storage.get('hands')) || { heroes: {}, rev: 0, at: 0 };
    if (req.method === 'GET') return new Response(JSON.stringify(doc), { headers: cors });
    if (req.method !== 'POST') return new Response('{"error":"method"}', { status: 405, headers: cors });
    const pin = req.headers.get('x-pin') || '';
    if (req.headers.get('x-pin-ok') !== '1') return new Response('{"error":"no HANDS_PIN secret set on the Worker"}', { status: 403, headers: cors });
    let body; try { const t = await req.text(); if (t.length > 40000) throw 0; body = JSON.parse(t); } catch (e) { return new Response('{"error":"bad body"}', { status: 400, headers: cors }); }
    if (String(body.pin || '') !== pin) return new Response('{"error":"wrong PIN"}', { status: 401, headers: cors });
    if (!/^[a-z0-9_]{1,24}$/.test(String(body.hero || '')) || typeof body.data !== 'object') return new Response('{"error":"bad hero"}', { status: 400, headers: cors });
    doc.heroes[body.hero] = body.data; doc.rev++; doc.at = Date.now();
    await this.state.storage.put('hands', doc);
    return new Response(JSON.stringify({ ok: true, rev: doc.rev }), { headers: cors });
  }
}

// ---- raw footage for the trailer (R2, footage/<id>-<name>) ----
// (17 Dec, Jordan: headset videos are too big for the chat) /footage.html uploads them in 25 MB parts (an R2 multipart upload:
// a Worker takes at most 100 MB a request), writing needs HANDS_PIN; the list and the files themselves are open (unlisted
// names, and it's footage of the game that becomes the public trailer). .github/workflows/footage.yml copies them to GitHub.
async function footage(req, env, url) {
  if (!env.MODELS) return jres({ error: 'no R2 bucket bound (MODELS)' }, 500);
  const p = url.pathname.slice('/api/footage'.length), q = url.searchParams;
  if (req.method === 'GET' && (p === '' || p === '/')) {
    const out = []; let cur; do { const r = await env.MODELS.list({ prefix: 'footage/', cursor: cur }); for (const o of r.objects) out.push({ key: o.key.slice(8), size: o.size, at: o.uploaded }); cur = r.truncated ? r.cursor : null; } while (cur);
    return jres(out.sort((a, b) => String(b.at).localeCompare(String(a.at))));
  }
  const key = decodeURIComponent(p.slice(1));
  if (!/^[a-z0-9]{6,12}-[A-Za-z0-9._-]{1,80}$/.test(key)) return jres({ error: 'bad name' }, 400);
  if (req.method === 'GET' || req.method === 'HEAD') {
    const o = await env.MODELS.get('footage/' + key, { range: req.headers }); if (!o) return new Response('not found', { status: 404 });
    const h = new Headers({ 'content-type': o.httpMetadata?.contentType || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-store' });
    if (o.range) { const st = o.range.offset ?? 0, len = o.range.length ?? (o.size - st); h.set('content-range', `bytes ${st}-${st + len - 1}/${o.size}`); h.set('content-length', String(len)); return new Response(req.method === 'HEAD' ? null : o.body, { status: 206, headers: h }); }
    h.set('content-length', String(o.size)); return new Response(req.method === 'HEAD' ? null : o.body, { headers: h });
  }
  // either PIN works here (17 Dec, Jordan): the uploader's HANDS_PIN or the DEV menu's DEV_PIN
  const pins = [env.HANDS_PIN, env.DEV_PIN].filter(Boolean), got = req.headers.get('x-pin') || '';
  if (!pins.length) return jres({ error: 'no HANDS_PIN or DEV_PIN secret set on the Worker' }, 403);
  if (!pins.includes(got)) { await new Promise(r => setTimeout(r, 1000)); return jres({ error: 'wrong PIN' }, 401); }
  const k = 'footage/' + key;
  if (req.method === 'DELETE') { await env.MODELS.delete(k); return jres({ ok: true }); }
  const step = q.get('step');
  if (req.method === 'POST' && step === 'start') { const u = await env.MODELS.createMultipartUpload(k, { httpMetadata: { contentType: q.get('type') || 'video/mp4' } }); return jres({ uploadId: u.uploadId }); }
  if (req.method === 'PUT' && step === 'part') {
    const n = +q.get('n'), up = env.MODELS.resumeMultipartUpload(k, q.get('upload') || ''); if (!(n >= 1 && n <= 10000)) return jres({ error: 'bad part' }, 400);
    const part = await up.uploadPart(n, await req.arrayBuffer()); return jres({ partNumber: part.partNumber, etag: part.etag });
  }
  if (req.method === 'POST' && step === 'done') {
    const up = env.MODELS.resumeMultipartUpload(k, q.get('upload') || ''), parts = (await req.json()).parts || [];
    const o = await up.complete(parts); return jres({ ok: true, key, size: o.size });
  }
  if (req.method === 'POST' && step === 'abort') { try { await env.MODELS.resumeMultipartUpload(k, q.get('upload') || '').abort(); } catch (e) { /* gone */ } return jres({ ok: true }); }
  return jres({ error: 'not found' }, 404);
}

// ---- uploaded models (R2) ----
const J = { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
const jres = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: J });
async function models(req, env, url) {
  if (!env.MODELS) return jres({ error: 'no R2 bucket bound (MODELS)' }, 500);
  const p = url.pathname.slice('/api/models'.length);   // '', '/<id>.glb', '/<id>/saved.glb', '/<id>', '/<id>/saved'
  if (req.method === 'GET' && (p === '' || p === '/')) {
    const out = {}, list = async (prefix) => { let cur; do { const r = await env.MODELS.list({ prefix, cursor: cur, include: ['customMetadata'] }); for (const o of r.objects) {
      const id = o.key.slice(prefix.length).replace(/\.glb$/, ''), e = out[id] || (out[id] = { id }), m = o.customMetadata || {};
      if (prefix === 'src/') Object.assign(e, { name: m.name || id, tris: +m.tris || 0, size: o.size, at: o.uploaded }); else e.saved = { tris: +m.tris || 0, size: o.size, at: o.uploaded };
    } cur = r.truncated ? r.cursor : null; } while (cur); };
    await list('src/'); await list('saved/');
    return jres(Object.values(out).filter(e => e.name).sort((a, b) => String(b.at).localeCompare(String(a.at))));
  }
  let m = p.match(/^\/([a-z0-9_]{1,32})(\/saved)?\.glb$/);
  if (req.method === 'GET' && m) {
    const o = await env.MODELS.get((m[2] ? 'saved/' : 'src/') + m[1] + '.glb'); if (!o) return new Response('not found', { status: 404 });
    return new Response(o.body, { headers: { 'content-type': 'model/gltf-binary', 'cache-control': 'no-cache', 'access-control-allow-origin': '*' } });
  }
  m = p.match(/^\/([a-z0-9_]{1,32})(\/saved)?$/);
  if (!m || !['PUT', 'POST', 'DELETE'].includes(req.method)) return jres({ error: 'not found' }, 404);
  if (!env.HANDS_PIN) return jres({ error: 'no HANDS_PIN secret set on the Worker (Cloudflare dashboard: Worker > Settings > Variables and Secrets)' }, 403);
  if ((req.headers.get('x-pin') || '') !== env.HANDS_PIN) return jres({ error: 'wrong PIN' }, 401);
  const key = (m[2] ? 'saved/' : 'src/') + m[1] + '.glb';
  if (req.method === 'DELETE') { await env.MODELS.delete('src/' + m[1] + '.glb'); await env.MODELS.delete('saved/' + m[1] + '.glb'); return jres({ ok: true }); }
  const len = +(req.headers.get('content-length') || 0); if (len > 95e6) return jres({ error: 'over 95 MB' }, 413);
  const body = await req.arrayBuffer(); if (new DataView(body).getUint32(0, true) !== 0x46546C67) return jres({ error: 'not a .glb file' }, 400);
  const meta = { tris: String(Math.round(+(url.searchParams.get('tris') || 0))) }; if (!m[2]) meta.name = String(url.searchParams.get('name') || m[1]).slice(0, 40).toUpperCase();
  await env.MODELS.put(key, body, { httpMetadata: { contentType: 'model/gltf-binary' }, customMetadata: meta });
  return jres({ ok: true, id: m[1], key, size: body.byteLength });
}
