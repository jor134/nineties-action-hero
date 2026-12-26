// Every mission's map. To add one: write js/game/levels/<id>.js (its data and build function: see docs/MAKING_MAPS.md), import it
// here and add one line below. The mission menu, the map previews (tools/map_preview.mjs), co-op and npm test's map checks
// (test/maps.test.mjs) all read this list, so nothing else needs touching.
//   L: the level's data   build: (world, seed) -> its colliders, objectives and this run's picks   name: shown while it loads
//   dev: true while the map is being built: it isn't in MISSIONS (the PvP maps stay so: DEV > PVP; its FRAME TEST page lists them all). Take it out when it's ready.
//   trees: plant the dam's trees (dam only)   lamps: its street lamps and windows light up at night (game.js cityLights)
import { DAM, buildDam } from './dam.js';
import { JUNGLE, buildJungle } from './jungle.js';
import { CITY, buildCity } from './city.js';
import { PRISON, buildPrison } from './prison.js';
import { FUTURECITY, buildFuturecity } from './futurecity.js';
import { BATTLEFIELD, buildBattlefield } from './battlefield.js';
import { CAVE, buildCave } from './cave.js';
import { JUNGLEPVP, buildJunglepvp } from './junglepvp.js';
import { BATTLEPVP, buildBattlepvp } from './battlepvp.js';
import { PRISONPVP, buildPrisonpvp } from './prisonpvp.js';

export const LEVELS = {
  jungle: { L: JUNGLE, build: buildJungle, name: 'THE JUNGLE BASE' },   // in the order they open (progress.js): the Jungle first,
  dam: { L: DAM, build: buildDam, trees: true, name: 'THE DAM' },      // then the Dam and Downtown, then the Prison
  city: { L: CITY, build: buildCity, lamps: true, name: 'DOWNTOWN' },
  prison: { L: PRISON, build: buildPrison, lamps: true, name: 'THE PRISON' },
  futurecity: { L: FUTURECITY, build: buildFuturecity, lamps: true, name: 'FUTURE CITY' },
  battlefield: { L: BATTLEFIELD, build: buildBattlefield, name: 'THE FUTURE BATTLEFIELD' },
  cave: { L: CAVE, build: buildCave, dev: true, name: 'THE CAVE ARENA' },   // PvP only (being built)
  junglepvp: { L: JUNGLEPVP, build: buildJunglepvp, dev: true, name: 'THE JUNGLE BASE' },   // the Jungle without its mission, for PvP (pvpmaps.js)
  battlepvp: { L: BATTLEPVP, build: buildBattlepvp, dev: true, name: 'THE FUTURE BATTLEFIELD' },   // the middle of the Battlefield, for PvP
  prisonpvp: { L: PRISONPVP, build: buildPrisonpvp, dev: true, name: 'THE PRISON' },   // its own building: two doors, two stairwells, four floors
};
