// Cloudflare Worker for Nineties Action Hero.
// - serves the packaged Wonderland build (./deploy) through the ASSETS binding
// - adds the web-app manifest and service worker to index.html (so the game installs as an app, also on Quest)
// - /ws/<CODE>: a co-op room for up to 3 players (Durable Object). The first player in is the host and runs the mission;
//   the room just relays messages and tells everyone who the host is.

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
