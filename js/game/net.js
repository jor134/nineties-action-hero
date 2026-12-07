// Co-op client: connects to /ws/<CODE> on the same site (the Cloudflare Worker). Up to 3 players.
// The earliest player in the room is the host: it runs the mission and sends snapshots; everyone sends their pose.
// Rooms are open to strangers (quick play: /api/quick finds an open room with space) unless the host closes it.
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (r = Math.random) => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(r() * CODE_CHARS.length)]).join('');

export class Net {
  constructor() { this.ws = null; this.id = null; this.host = null; this.code = null; this.peers = new Map(); this.handlers = {}; this.status = 'offline'; this.open = true; }
  get online() { return this.status === 'online'; }
  get isHost() { return !this.online || this.host === this.id; }
  on(t, fn) { this.handlers[t] = fn; return this; }
  connect(code, name = 'HERO', hero = '') {
    this.close(); this.code = code; this.status = 'connecting'; this.open = true;
    const base = typeof location !== 'undefined' ? location : { protocol: 'https:', host: 'localhost' };
    const ws = this.ws = new WebSocket(`${base.protocol === 'http:' ? 'ws' : 'wss'}://${base.host}/ws/${code}`);
    ws.onopen = () => { this.send({ t: 'hello', name, hero }); };
    ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } this.receive(m); };
    ws.onclose = ev => { if (this.ws !== ws) return; this.status = ev.code === 409 || ev.reason === 'room full' ? 'full' : 'offline'; this.peers.clear(); this.emit('status', this.status); };
    ws.onerror = () => { };
  }
  receive(m) {
    if (m.t === 'welcome') { this.id = m.id; this.host = m.host || m.id; this.status = 'online'; if (m.open !== undefined) this.open = !!m.open; for (const p of m.players || []) if (p.id !== m.id) this.peers.set(p.id, { id: p.id, name: p.name }); this.emit('status', 'online'); }
    else if (m.t === 'join') { this.peers.set(m.id, { id: m.id, name: 'HERO' }); this.host = m.host; this.emit('join', m); }
    else if (m.t === 'leave') { this.peers.delete(m.id); this.host = m.host; this.emit('leave', m); }
    else if (m.t === 'roster') { this.host = m.host; if (m.open !== undefined) this.open = !!m.open; for (const p of m.players) if (p.id !== this.id) this.peers.set(p.id, { ...(this.peers.get(p.id) || {}), id: p.id, name: p.name, hero: p.hero }); this.emit('roster', m); }
    this.emit(m.t, m, true);
  }
  emit(t, m, fromServer = false) { const h = this.handlers[t]; if (h) h(m, fromServer); }
  setOpen(open) { this.open = !!open; this.send({ t: 'open', open: this.open }); }   // host: let strangers in (quick play) or not
  // quick play: an open room's code from the server, or null (none open: start one)
  async quick() { try { const r = await fetch('/api/quick', { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return j && /^[A-Z0-9]{4}$/.test(j.code || '') ? j.code : null; } catch (e) { return null; } }
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { if (this.ws) { const w = this.ws; this.ws = null; try { w.close(); } catch (e) { /* ignore */ } } this.status = 'offline'; this.peers.clear(); this.id = null; this.host = null; }
}
