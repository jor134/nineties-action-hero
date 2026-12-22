// Progression (16 Dec, Jordan). Missions open in order: the Jungle first; finishing it opens the Dam and Downtown (either order);
// finishing both opens the Prison, the Prison Future City, Future City the Battlefield. Three heroes to start (John Mcellans, Ramon, Ethan Prey); each mission
// finished opens more (17 Dec: the Prison Castor Trays, Future City Key Neo, the Battlefield GP-T800). In co-op the HOST's open missions decide where the room goes; heroes are each player's own.
// Saved on the headset and on the Worker (/api/progress/<player id>), merged (anything finished anywhere counts).
// DEV > UNLOCK EVERYTHING opens every mission and hero on this headset (for testing; saved separately, changes nothing above).
// Pure logic, no engine: the tests run it.
import { HEROES } from './heroes.js';

export const START_HEROES = ['rambo', 'mcclane', 'cruise'];   // the first: a new player's hero (a rifle and a pistol: the plainest kit to learn on)
// each mission: what must be finished first, which heroes finishing it opens ('rest': every hero still shut)
export const MISSIONS = {
  jungle: { after: [], heroes: ['predator'] },                 // the jungle's hunter
  dam: { after: ['jungle'], heroes: ['jcvd'] },                // the Dam's own
  city: { after: ['jungle'], heroes: ['blade'] },               // West Pipes (16 Dec, Jordan)
  prison: { after: ['dam', 'city'], heroes: ['noir'] },        // Castor Trays (17 Dec: the new maps open the last two)
  futurecity: { after: ['prison'], heroes: ['neo'] },          // Key Neo, its boss
  battlefield: { after: ['futurecity'], heroes: ['t800'] },     // GP-T800, the bunker's (17 Dec)
};
// the free part (17 Dec, Jordan): the Jungle Base (and the dojo, which isn't a mission) and the three starting heroes. The rest
// needs the full-game add-on (unlock.js) - on top of the progression above, which still applies to it
export const FREE_MAPS = ['jungle'];
// (18 Dec, Jordan) buying the full game opens the next two missions and their heroes straight away (the Dam and Jean-Claude Dam,
// Downtown and West Pipes), without finishing the Jungle first; the rest still opens in order
export const BOUGHT_OPENS = ['dam', 'city'];
const NAMES = { jungle: 'THE JUNGLE', dam: 'THE DAM', city: 'DOWNTOWN', prison: 'THE PRISON', futurecity: 'FUTURE CITY', battlefield: 'THE FUTURE BATTLEFIELD' };

export class Progress {
  // Progress.paid: does this player have the full game? (game.js sets it from unlock.js; true where nothing sets it: the tests)
  static paid = () => true;
  // Progress.bought: the add-on really bought (game.js sets it with paid); false where nothing sets it, so the tests' progression is the plain one
  static bought = () => false;
  // Progress.test(): heroes not released yet (heroes.js hidden) open on this headset (DEV > PLAY AS ...)
  static test = () => false;
  constructor(saved = null) { this.done = new Set(); this.all = false; if (saved) this.merge(saved); }
  // the purchase part alone: free missions and heroes, or the full game (DEV > UNLOCK EVERYTHING counts as owning it)
  mapPaid(id) { return this.all || !MISSIONS[id] || FREE_MAPS.includes(id) || Progress.paid(); }
  heroPaid(id) { return this.all || START_HEROES.includes(id) || Progress.paid(); }
  // why a mission or hero is shut, for menus and signs ('' when it's open)
  mapLock(id) { if (this.mapOpen(id)) return ''; if (!this.mapPaid(id)) return 'FULL GAME'; return 'FINISH ' + this.mapNeed(id).join(' AND '); }
  heroLock(id) { if (this.heroOpen(id)) return ''; if (!this.heroPaid(id)) return 'FULL GAME'; return 'FINISH ' + this.heroFrom(id); }
  merge(s) { for (const id of (s && s.done) || []) if (MISSIONS[id]) this.done.add(id); return this; }
  data() { return { v: 1, done: [...this.done].sort() }; }
  // missions: open if everything before it is finished (missions not in the list, the drill: always open)
  mapOpen(id) { const M = MISSIONS[id]; return this.all || !M || (this.mapPaid(id) && (M.after.every(a => this.done.has(a)) || (BOUGHT_OPENS.includes(id) && Progress.bought()))); }
  mapNeed(id) { const M = MISSIONS[id]; return M ? M.after.filter(a => !this.done.has(a)).map(a => NAMES[a]) : []; }
  // heroes: the three to start, plus every mission's heroes once it's finished
  heroOpen(id) { if (HEROES[id] && HEROES[id].hidden) return Progress.test(); return this.all || (this.heroPaid(id) && this.openHeroes().has(id)); }
  openHeroes() {
    const s = new Set(START_HEROES);
    if (Progress.bought()) for (const m of BOUGHT_OPENS) MISSIONS[m].heroes.forEach(h => s.add(h));
    for (const [m, M] of Object.entries(MISSIONS)) if (this.done.has(m) && M.heroes !== 'rest') M.heroes.forEach(h => s.add(h));
    if ([...Object.entries(MISSIONS)].some(([m, M]) => M.heroes === 'rest' && this.done.has(m))) Object.keys(HEROES).filter(h => !HEROES[h].hidden).forEach(h => s.add(h));
    return s;
  }
  // which mission opens a hero (for his pedestal's sign)
  heroFrom(id) {
    for (const [m, M] of Object.entries(MISSIONS)) if (M.heroes !== 'rest' && M.heroes.includes(id)) return NAMES[m];
    return NAMES[Object.keys(MISSIONS).find(m => MISSIONS[m].heroes === 'rest')];
  }
  // a mission finished: returns what it opened ({ maps: [names], heroes: [ids] }), nothing if it was finished before
  complete(id) {
    if (!MISSIONS[id] || this.done.has(id)) return { maps: [], heroes: [] };
    const all = this.all; this.all = false;
    const maps0 = Object.keys(MISSIONS).filter(m => this.mapOpen(m)), heroes0 = this.openHeroes();
    this.done.add(id);
    const out = { maps: Object.keys(MISSIONS).filter(m => this.mapOpen(m) && !maps0.includes(m)).map(m => NAMES[m]), heroes: [...this.openHeroes()].filter(h => !heroes0.has(h) && this.heroPaid(h)) };
    this.all = all; return out;
  }
}
