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
const NAMES = { jungle: 'THE JUNGLE', dam: 'THE DAM', city: 'DOWNTOWN', prison: 'THE PRISON', futurecity: 'FUTURE CITY', battlefield: 'THE FUTURE BATTLEFIELD' };

export class Progress {
  constructor(saved = null) { this.done = new Set(); this.all = false; if (saved) this.merge(saved); }
  merge(s) { for (const id of (s && s.done) || []) if (MISSIONS[id]) this.done.add(id); return this; }
  data() { return { v: 1, done: [...this.done].sort() }; }
  // missions: open if everything before it is finished (missions not in the list, the drill: always open)
  mapOpen(id) { const M = MISSIONS[id]; return this.all || !M || M.after.every(a => this.done.has(a)); }
  mapNeed(id) { const M = MISSIONS[id]; return M ? M.after.filter(a => !this.done.has(a)).map(a => NAMES[a]) : []; }
  // heroes: the three to start, plus every mission's heroes once it's finished
  heroOpen(id) { return this.all || this.openHeroes().has(id); }
  openHeroes() {
    const s = new Set(START_HEROES);
    for (const [m, M] of Object.entries(MISSIONS)) if (this.done.has(m) && M.heroes !== 'rest') M.heroes.forEach(h => s.add(h));
    if ([...Object.entries(MISSIONS)].some(([m, M]) => M.heroes === 'rest' && this.done.has(m))) Object.keys(HEROES).forEach(h => s.add(h));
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
    const out = { maps: Object.keys(MISSIONS).filter(m => this.mapOpen(m) && !maps0.includes(m)).map(m => NAMES[m]), heroes: [...this.openHeroes()].filter(h => !heroes0.has(h)) };
    this.all = all; return out;
  }
}
