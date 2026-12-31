// Anonymous play counts (30 Dec, Jordan): how far new players get, so we can see where they stop. Each step is told to the Worker once per
// headset, ever: only the step's name and whether this headset is new since 30 Dec. No id, no hero, no time of day; the Worker keeps one
// number a day per step (/api/steps, read on /steps.html with the PIN). SETTINGS > PLAY COUNTS turns it off; headsets with DEV open
// don't count. The privacy policy (static/privacy.html) says all this: change both together.
export const STEPS = {
  launch: 'Opened the game', menu: 'Reached the menu in the headset', mission: 'Picked a mission', arrive: 'Arrived in it', five: 'Still in it after 5 minutes', won: 'Won a mission', lost: 'Failed a mission',
  pvp: 'Played a PvP match', back: 'Came back on another day', offer: 'Saw the Full Game offer after a win', full: 'Opened the Full Game page', buy: 'Pressed BUY', bought: 'Bought the Full Game',
};
export class Steps {
  // kv: the game's store; off(): true where nothing may be counted; fresh: this headset had never run the game before 30 Dec
  constructor(kv, off, fresh) {
    this.kv = kv; this.off = off; let s = kv.get('steps', null); if (!s || !s.did) kv.set('steps', s = { fresh: !!fresh, day: this.today(), did: [] }); this.s = s;
  }
  today() { return new Date().toISOString().slice(0, 10); }
  step(id) {
    const s = this.s; if (!STEPS[id] || s.did.includes(id) || this.off()) return false; s.did.push(id); this.kv.set('steps', s);
    try { const r = fetch('/api/steps', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ s: id, n: s.fresh ? 1 : 0 }) }); if (r && r.catch) r.catch(() => { /* offline: not counted */ }); } catch (e) { /* no network here */ } return true;
  }
  start() { this.step('launch'); if (this.s.day !== this.today()) this.step('back'); }
}
