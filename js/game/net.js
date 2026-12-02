// Co-op client: connects to /ws/<CODE> on the same site (the Cloudflare Worker). Up to 3 players.
// The earliest player in the room is the host: it runs the mission and sends snapshots; everyone sends their pose.
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = (r = Math.random) => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(r() * CODE_CHARS.length)]).join('');

export class Net {
  constructor() { this.ws = null; this.id = null; this.host = null; this.code = null; this.peers = new Map(); this.handlers = {}; this.status = 'offline'; }
  get online() { return this.status === 'online'; }
  get isHost() { return !this.online || this.host === this.id; }
  on(t, fn) { this.handlers[t] = fn; return this; }
  connect(code, name = 'HERO') {
    this.close(); this.code = code; this.status = 'connecting';
    const base = typeof location !== 'undefined' ? location : { protocol: 'https:', host: 'localhost' };
    const ws = this.ws = new WebSocket(`${base.protocol === 'http:' ? 'ws' : 'wss'}://${base.host}/ws/${code}`);
    ws.onopen = () => { this.send({ t: 'hello', name }); };
    ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } this.receive(m); };
    ws.onclose = ev => { if (this.ws !== ws) return; this.status = ev.code === 409 || ev.reason === 'room full' ? 'full' : 'offline'; this.peers.clear(); this.emit('status', this.status); };
    ws.onerror = () => { };
  }
  receive(m) {
    if (m.t === 'welcome') { this.id = m.id; this.host = m.host || m.id; this.status = 'online'; for (const p of m.players || []) if (p.id !== m.id) this.peers.set(p.id, { id: p.id, name: p.name }); this.emit('status', 'online'); }
    else if (m.t === 'join') { this.peers.set(m.id, { id: m.id, name: 'HERO' }); this.host = m.host; this.emit('join', m); }
    else if (m.t === 'leave') { this.peers.delete(m.id); this.host = m.host; this.emit('leave', m); }
    else if (m.t === 'roster') { this.host = m.host; for (const p of m.players) if (p.id !== this.id) this.peers.set(p.id, { ...(this.peers.get(p.id) || {}), id: p.id, name: p.name }); this.emit('roster', m); }
    this.emit(m.t, m, true);
  }
  emit(t, m, fromServer = false) { const h = this.handlers[t]; if (h) h(m, fromServer); }
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { if (this.ws) { const w = this.ws; this.ws = null; try { w.close(); } catch (e) { /* ignore */ } } this.status = 'offline'; this.peers.clear(); this.id = null; this.host = null; }
}
