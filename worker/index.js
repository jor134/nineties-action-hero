// Cloudflare Worker for Nineties Action Hero.
// - serves the packaged Wonderland build (./deploy) through the ASSETS binding
// - adds the web-app manifest and service worker to index.html (so the game installs as an app, also on Quest)
// - /ws/<CODE>: a co-op room for up to 3 players (Durable Object). The first player in is the host and runs the mission;
//   the room just relays messages and tells everyone who the host is.
// - /api/hands, /api/rigs: the heroes' hand settings and the rig room's joint placements from the in-game hand editor (Durable Object Store). Anyone can read them (the game
//   loads them at start); writing needs the PIN set as the Worker secret HANDS_PIN (Cloudflare dashboard: Worker > Settings >
//   Variables and Secrets). No PIN set: writing is refused.

const MAX_PLAYERS = 3;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/ws\/([A-Z0-9]{4})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
      const id = env.ROOMS.idFromName(m[1]);
      return env.ROOMS.get(id).fetch(req);
    }
    const api = url.pathname.match(/^\/api\/(hands|rigs)$/);   // hands: the hand editor; rigs: joint placements from the rig room
    if (api) return env.STORE.get(env.STORE.idFromName(api[1])).fetch(new Request(req, { headers: { ...Object.fromEntries(req.headers), 'x-pin-ok': env.HANDS_PIN ? '1' : '0', 'x-pin': env.HANDS_PIN || '' } }));
    // Wonderland's page imports its engine API from /node_modules/..., but the asset uploader skips node_modules
    // folders, so the deploy script copies it to /_wle/ (see package.json "deploy")
    if (url.pathname.startsWith('/node_modules/')) {
      const alt = new URL(req.url); alt.pathname = '/_wle/' + url.pathname.slice('/node_modules/'.length);
      const r = await env.ASSETS.fetch(new Request(alt, req)); if (r.ok) return r;
    }
    const res = await env.ASSETS.fetch(req);
    const type = res.headers.get('content-type') || '';
    if (!type.includes('text/html')) return res;
    // web-app install: manifest, theme colour, icons, service worker
    return new HTMLRewriter().on('head', {
      element(el) {
        el.append(`<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#000000">
<link rel="apple-touch-icon" href="/icons/icon-192.png"><meta name="mobile-web-app-capable" content="yes">
<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));</script>`, { html: true });
      },
    }).transform(res);
  },
};

export class Room {
  constructor(state) { this.state = state; }
  players() { return this.state.getWebSockets().map(ws => ws.deserializeAttachment()).filter(Boolean); }
  host() { const ps = this.players(); return ps.length ? ps.reduce((a, b) => (a.joined <= b.joined ? a : b)).id : null; }
  async fetch(req) {
    const live = this.state.getWebSockets();
    if (live.length >= MAX_PLAYERS) return new Response('room full', { status: 409 });
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    const id = Math.random().toString(36).slice(2, 8);
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id, joined: Date.now(), name: 'HERO' });
    server.send(JSON.stringify({ t: 'welcome', id, host: this.host(), players: this.players() }));
    this.broadcast({ t: 'join', id, host: this.host() }, server);
    return new Response(null, { status: 101, webSocket: client });
  }
  broadcast(msg, except = null) {
    const s = typeof msg === 'string' ? msg : JSON.stringify(msg);
    for (const ws of this.state.getWebSockets()) if (ws !== except) { try { ws.send(s); } catch (e) { /* closing */ } }
  }
  async webSocketMessage(ws, data) {
    const me = ws.deserializeAttachment(); if (!me || typeof data !== 'string' || data.length > 16384) return;
    let msg; try { msg = JSON.parse(data); } catch (e) { return; }
    if (msg.t === 'hello') { me.name = String(msg.name || 'HERO').slice(0, 16); ws.serializeAttachment(me); this.broadcast({ t: 'roster', players: this.players(), host: this.host() }); return; }
    msg.f = me.id;
    if (msg.to) { for (const o of this.state.getWebSockets()) { const a = o.deserializeAttachment(); if (a && a.id === msg.to) o.send(JSON.stringify(msg)); } return; }
    this.broadcast(JSON.stringify(msg), ws);
  }
  async webSocketClose(ws) { this.gone(ws); }
  async webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const me = ws.deserializeAttachment(); try { ws.close(1000, 'bye'); } catch (e) { /* already closed */ }
    if (me) this.broadcast({ t: 'leave', id: me.id, host: this.host() }, ws);
  }
}

// hand settings: { heroes: { <id>: {...} }, rev, at } in Durable Object storage
export class Store {
  constructor(state) { this.state = state; }
  async fetch(req) {
    const cors = { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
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
