// PvP's match rooms (22 Dec, Jordan): one Durable Object per match code, up to 16 players. The rules, the hits, the bots and the scores are
// js/game/pvpmatch.js; this holds the sockets, runs its clock (PVP.hz times a second while a match is on, twice a second in the lobby) and
// tells the PvP lobby how full it is. For everyone (30 Dec, Jordan): a headset without the full game plays the Cave with the three free heroes, and is let go from a match on another map.
// Unlike the co-op rooms these sockets don't hibernate: the clock runs as long as someone is in, and stops with the last one out.
import { Match, PVP, FREE_PVP } from '../js/game/pvpmatch.js';
import { Heightfield, World } from '../js/game/world.js';
import { PVP_MAPS } from '../js/game/levels/pvpmaps.js';

export class PvpRoom {
  constructor(state, env) { this.env = env; this.m = null; this.timer = null; this.fast = false; this.said = ''; this.code = null; }
  // the maps as the server needs them: their ground and colliders (the same files the headset loads)
  async match() {
    if (!this.loading) this.loading = (async () => { const maps = {}; await Promise.all(Object.entries(PVP_MAPS).map(async ([id, { L, build }]) => { const r = await this.env.ASSETS.fetch(new Request('https://assets/' + L.height)); if (!r.ok) throw new Error('no map ' + id); const world = new World({ hf: new Heightfield(new Uint8Array(await r.arrayBuffer())) }); build(world); maps[id] = { world, map: L }; }));
      return this.m = new Match(maps.cave.world, maps.cave.map, { maps }); })().catch(e => { this.loading = null; throw e; });
    return this.loading;
  }
  async fetch(req) {
    this.code = req.headers.get('x-room') || this.code; let m; try { m = await this.match(); } catch (e) { return new Response('map', { status: 503 }); }
    if (m.humans.length >= PVP.max) return new Response('match full', { status: 409 });
    const [client, server] = Object.values(new WebSocketPair()); server.accept(); let gone = false;
    const p = m.join(s => { try { server.send(s); } catch (e) { /* closing */ } }); if (!p) { server.close(1013, 'match full'); return new Response(null, { status: 101, webSocket: client }); }
    let n = 0, sec = 0; p.seen = Date.now();
    server.addEventListener('message', ev => {
      const t = Date.now(); if (t - sec > 1000) { sec = t; n = 0; } if (++n > 90 || typeof ev.data !== 'string' || ev.data.length > 2048) return;   // nobody floods it
      p.seen = t; let d; try { d = JSON.parse(ev.data); } catch (e) { return; } if (d && d.t === 'hello' && !d.paid && m.cfg.map !== FREE_PVP) { bye(); try { server.close(1008, 'full game map'); } catch (e) { /* closed */ } return; }
      const key = () => [m.priv, m.cfg.map, m.next && m.next.map].join(), pr = key(); try { m.message(p, d); } catch (e) { console.error('pvp message', d && d.t, e); } if (key() !== pr) this.report(); this.clock();
    });
    const bye = () => { if (gone) return; gone = true; m.leave(p); this.clock(); this.report(); };
    server.addEventListener('close', () => { bye(); try { server.close(1000, 'bye'); } catch (e) { /* closed */ } }); server.addEventListener('error', bye); p.bye = () => { bye(); try { server.close(1000, 'quiet'); } catch (e) { /* closed */ } };
    this.clock(); this.report(); return new Response(null, { status: 101, webSocket: client });
  }
  clock() {
    const m = this.m, on = m.humans.length > 0, fast = m.phase !== 'lobby'; if (this.timer && (!on || fast !== this.fast)) { clearInterval(this.timer); this.timer = null; } if (!on || this.timer) return;
    this.fast = fast; let last = Date.now();
    this.timer = setInterval(() => {
      const t = Date.now(), dt = Math.min(0.25, (t - last) / 1000); last = t; for (const p of m.humans) if (t - p.seen > 20000 && p.bye) p.bye();   // a headset that went quiet (taken off, out of range)
      const was = m.phase; try { m.tick(dt); } catch (e) { console.error('pvp tick', e); } if (m.phase !== was || t - (this.told || 0) > 60000) { this.told = t; this.report(); } this.clock();
    }, fast ? 1000 / PVP.hz : 500);
  }
  async report() {   // quick match: how many people are in (a bot gives up its place)
    const n = this.m.humans.length; if (!this.code || !this.env.LOBBY) return; try { await this.env.LOBBY.get(this.env.LOBBY.idFromName('pvp')).fetch('https://lobby/update', { method: 'POST', body: JSON.stringify({ code: this.code, n, max: PVP.max, open: n < PVP.max && !this.m.priv, free: this.m.cfg.map === FREE_PVP && (!this.m.next || this.m.next.map === FREE_PVP) }) }); } catch (e) { /* best effort */ }
  }
}

// ---- the dev lock, on the server too: a ticket the right PIN gives (/api/dev), good for 30 days, signed with the PIN's secret ----
const enc = new TextEncoder(), DAYS = 30;
async function sign(secret, text) { const k = await crypto.subtle.importKey('raw', enc.encode('pvp-ticket:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join(''); }
export async function ticket(secret, now = Date.now()) { const till = (now + DAYS * 864e5).toString(36); return till + '.' + await sign(secret, till); }
export async function goodTicket(secret, t, now = Date.now()) { const m = /^([a-z0-9]{6,12})\.([0-9a-f]{32})$/.exec(String(t || '')); if (!secret || !m || !(parseInt(m[1], 36) > now)) return false; const s = await sign(secret, m[1]); let d = 0; for (let i = 0; i < 32; i++) d |= s.charCodeAt(i) ^ m[2].charCodeAt(i); return d === 0; }
