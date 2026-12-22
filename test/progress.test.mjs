// Progression (progress.js): the order missions open in, the heroes each opens, DEV's unlock-everything, merging saves.
import { strict as assert } from 'node:assert';
import { Progress, START_HEROES, MISSIONS } from '../js/game/progress.js';
import { HEROES } from '../js/game/heroes.js';
import { LEVELS } from '../js/game/levels/index.js';

const P = new Progress();
assert.deepEqual(START_HEROES, ['rambo', 'mcclane', 'cruise'], 'Ramon, John Mcellans and Ethan Prey to start');
assert(Object.keys(MISSIONS).every(id => LEVELS[id]) && Object.keys(LEVELS).every(id => MISSIONS[id] || LEVELS[id].dev), 'every mission in the progression, and only those (maps in progress aside)');
assert(P.mapOpen('jungle') && !P.mapOpen('dam') && !P.mapOpen('city') && !P.mapOpen('prison'), 'only the Jungle at first');
assert.deepEqual([...P.openHeroes()].sort(), ['cruise', 'mcclane', 'rambo']);
let got = P.complete('jungle'); assert.deepEqual(got.maps.sort(), ['DOWNTOWN', 'THE DAM']); assert.deepEqual(got.heroes, ['predator']);
assert(P.mapOpen('dam') && P.mapOpen('city') && !P.mapOpen('prison') && P.mapNeed('prison').length === 2, 'the Jungle opens the Dam and Downtown');
got = P.complete('city'); assert.deepEqual(got, { maps: [], heroes: ['blade'] }, 'Downtown: West Pipes, the Prison still shut');
assert.deepEqual(P.mapNeed('prison'), ['THE DAM']);
got = P.complete('dam'); assert.deepEqual(got.maps, ['THE PRISON']); assert.deepEqual(got.heroes, ['jcvd']);
assert(!P.heroOpen('neo') && !P.heroOpen('t800') && !P.heroOpen('noir') && P.heroFrom('neo') === 'FUTURE CITY' && P.heroFrom('noir') === 'THE PRISON');
got = P.complete('prison'); assert.deepEqual(got.heroes.sort(), ['noir'], 'the Prison opens Castor Trays (17 Dec)'); assert(got.maps.includes('FUTURE CITY') || P.mapOpen('futurecity'), 'and Future City');
got = P.complete('futurecity'); assert.deepEqual(got.heroes, ['neo'], 'Future City opens Key Neo'); assert(got.maps.includes('THE FUTURE BATTLEFIELD'), 'and the Battlefield');
assert(P.heroFrom('t800') === 'THE FUTURE BATTLEFIELD' && !P.heroOpen('t800'));
assert.deepEqual(P.complete('battlefield').heroes, ['t800'], 'the Battlefield opens GP-T800 (17 Dec)');
assert(Object.keys(HEROES).filter(h => !HEROES[h].hidden).every(h => P.heroOpen(h)), 'all nine');
assert.deepEqual(P.complete('prison'), { maps: [], heroes: [] }, 'again: nothing new');
// DEV > UNLOCK EVERYTHING: opens it all, saves nothing; off again: back as it was
const Q = new Progress(); Q.all = true; assert(Q.mapOpen('prison') && Q.heroOpen('neo')); Q.all = false; assert(!Q.mapOpen('dam'));
Q.all = true; const g2 = Q.complete('jungle'); assert(g2.heroes.includes('predator') && Q.all && Q.data().done.join() === 'jungle', 'finishing with everything open still counts');
// saves merge: finished on one headset, finished on the Worker: both count; junk ignored
const R = new Progress({ done: ['jungle', 'bogus'] }).merge({ done: ['dam'] }); assert.deepEqual(R.data(), { v: 1, done: ['dam', 'jungle'] });
console.log('ok');
