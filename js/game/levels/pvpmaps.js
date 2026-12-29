// The maps PvP can be played on, in the order the host steps through them (23 Dec, Jordan: the Jungle Base next to the cave, then the Battlefield; 26 Dec: the Prison). Read by the
// server (worker/match.js: the walls it judges shots by) and the headset (pvp.js). A map's L needs what pvpmatch.js Match.useMap reads.
import { CAVE, buildCave } from './cave.js';
import { JUNGLEPVP, buildJunglepvp } from './junglepvp.js';
import { BATTLEPVP, buildBattlepvp } from './battlepvp.js';
import { PRISONPVP, buildPrisonpvp } from './prisonpvp.js';
import { ZONES } from './pvp_zones.js';
export const PVP_MAPS = { cave: { L: CAVE, build: buildCave, name: 'THE CAVE' }, junglepvp: { L: JUNGLEPVP, build: buildJunglepvp, name: 'THE JUNGLE BASE' },
  battlepvp: { L: BATTLEPVP, build: buildBattlepvp, name: 'THE FUTURE BATTLEFIELD' }, prisonpvp: { L: PRISONPVP, build: buildPrisonpvp, name: 'THE PRISON' } };
for (const [id, m] of Object.entries(PVP_MAPS)) if (ZONES[id]) { m.L.zones = ZONES[id].at; m.L.way = ZONES[id].way; }   // the areas teams fight over (tools/pvp_zones.mjs)
