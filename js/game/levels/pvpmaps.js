// The maps PvP can be played on, in the order the host steps through them (23 Dec, Jordan: the Jungle Base next to the cave). Read by the
// server (worker/match.js: the walls it judges shots by) and the headset (pvp.js). A map's L needs what pvpmatch.js Match.useMap reads.
import { CAVE, buildCave } from './cave.js';
import { JUNGLEPVP, buildJunglepvp } from './junglepvp.js';
export const PVP_MAPS = { cave: { L: CAVE, build: buildCave, name: 'THE CAVE' }, junglepvp: { L: JUNGLEPVP, build: buildJunglepvp, name: 'THE JUNGLE BASE' } };
