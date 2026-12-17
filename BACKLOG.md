# Backlog: asked for, not done yet

Things Jordan asked for or was offered that didn't go ahead yet, and checks only he can do. When he says "what's next", go through
this list (newest first within each section), then remove items as they're done or dropped. Keep it current every session.

## Waiting on Jordan (a check in the headset or a decision)
- **The Prison, first build** *(16 Dec)*: under DEV > MAP IN PROGRESS (not in MISSIONS yet). Play it through in the headset: the
  door, the hall, the five stairs (each on the far side), the galleries' fights across the well, the bombs (one low, mid, high),
  the two captured guards walking out, the ladder in the top floor's south cell, the general on the roof walkway and the parapet
  knock-off, the chopper hovering off the roof. Light under the roof (more ambient light than outdoors: too dark or too flat?).
  Say when it can go into MISSIONS (remove `dev: true` in levels/index.js).
- **The general's model** *(16 Dec)*: Jordan is rigging "General Ross" in Mixamo and will send it; until then the general is the
  Downtown boss's model. Then: tools/fbx_import.py or the Mixamo glb, `RIGS.general`, `model: 'general'` in levels/prison.js.
  The model is a fan model of Marvel's General Ross: for the store, give him our own name and check his look isn't Marvel's.
- **The prison model's licence** *(16 Dec)*: "Panopticon: A Round Prison" is Sketchfab Standard (not CC). Using it in a game is
  allowed, but the game serves its maps as downloadable .glb files; ours uses only its wall, bars and arcade, merged into our map
  and retextured. Decide before the store release: keep it (ask the author to be safe) or rebuild those three parts ourselves.
- **Prison round 2, in the headset** *(16 Dec)*: bridges from every gallery (east and west) through the tower's rooms; the
  control room on floor 3 (hold grip on the master panel on its north side: no more prisoners once it's yours); spotted before
  that, a 45 s warning, then six prisoners from the lower block run up the stairs after you (they keep climbing until they're on
  your floor); the night version (floodlights, lamps round the galleries and in the tower: the 4 nearest are real lights).
  57 prisoners plus the 6 is the most of any map: watch the frame rate on the Quest.
- **15 Dec, round 3**: John Mcellans carries two silver pistols (the gold pistols' gun with a steel texture), no rifle: 14 spare
  rounds to start, 10 more off every kill, a holstered pistol refills from them (SPARE on the wrist); the hostage's HOLD GRIP label
  sits over his head; the wrist panel is on the inside of the left wrist (palm up to read it). Check all three in the headset.
- **Jean-Claude Dam, 15 Dec**: no guns at all (fists and feet; was earn-your-guns); bullets and blasts miss him while he runs,
  punches still land; runs 2.6x for 6 s (was 2.1x for 2.5 s), 8 s to refill; the music starts by holding his left hand up in the
  air (above his head) for 3 s (still 3 s: it stops); the death punch now charges only at shoulder-to-head height, so the two
  don't mix. Check both in the headset.
- **Menu button (left controller), 15 Dec**: the menu in front of you with your hero's moves beside it, in the dojo and in a
  mission (paused); again, both go (in the dojo the menu goes back on its stand). Keyboard keys dropped from the moves lists and cards.
- **Dojo music** *(15 Dec)*: the trailer's synthwave track loops quietly in the dojo, turned down while someone dances, off in
  missions; SETTINGS > DOJO MUSIC turns it off or on (kept on the headset). Check the level (too loud over the voices and tips?).
- **The texture atlas is 16384 px now** *(13 Dec, Jordan's call)*: 268 M texels, was 67 M; about 4x the graphics memory reserved.
  Check in the headset: the game starts, a whole session (dojo, Downtown, the Dam, two players, hero switches) without a crash,
  and the Quest's memory numbers. If it crashes: set NinetiesActionHero.wlp textureAtlasSize and game.js ATLAS_M back to 8192
  (one commit), but only while no map needs more than ~19 M. Quest 2 players: unknown if it fits their memory.
- **Downtown fixes** *(11 Dec)*: the club and station bombs now sit 3 cm in from the stage's and table's edge (were 0.4-0.55 m in),
  and a VR hand reaches a bomb within 0.6 m (was 0.45), a wire within 0.18 m (was 0.12); the street markings (crosswalks,
  arrows) draw see-through over the road (their gaps were black); the tower's curtain wall has a bolder sky-reflecting
  pattern so it reads as glass from afar (it was flat grey-blue panes, nothing to do with memory). Check all three; the
  marina bomb is still on the boat's deck floor and the street bombs on the pavement (floor level).
- **Multiplayer round 2, in a two-headset game** *(10 Dec evening)*: Jordan confirmed Downtown loads, the revived teammate stands,
  the beacon shows, Castor's two guns and the kick show. Now check:
  - Downtown's 3D buildings keep their textures, and a friend switching heroes comes up textured (not beige). Cause found: every
    full hero tried in the dojo stayed in the texture atlas, plus 13.7 M of canvases nobody counted; now the full heroes nobody plays
    are freed before each mission, friends are drawn from the mid copies, the developer panels load only when opened and the
    nameplates are half size (a whole session: 60 M of 67 M). Castor taking on many heroes in one mission still loads each one.
  - a downed friend crawling: his body (dragged by the chest), the beacon and the place to revive him follow him.
  - West Pipes' sword in his free hand shows beside his SMG for the others.
- **Blocking and hand-to-hand bosses** *(9 Dec)*: in the headset check that
  - a forearm across your face blocks (terrorists up close wind up with the rifle drawn back; the sparring partner; friends in
    the ring), and the 5 s per arm feels right;
  - the Dam's businessman (his office, his 2 guards now outside the door) and Downtown's boss (now on the roof, not the corner
    office) take only fists and feet, 600 HP + 300 per extra player. 11 Dec, Jordan: the fight needs to be ~3x longer, so he
    now blocks every punch and kick from in front except while he winds up his own punch (about a third of the time) - or
    from behind (a friend's flank). Check: does it feel 3x longer, and is the BLOCKED knock and tip clear?
  - Downtown's roof (parapet lower: confirmed 10 Dec): knee-high parapet, knock him into it and he goes over; grab his hands (grip) within 3 s, pull up and back
    (about a metre of pulling) to capture him, or let go; 8 s and you go over. Desktop: H to grab, hold S to pull.
  - the vent route (Downtown, not the Dam) still drops into the corner office, which is now empty (the boss is on the roof): keep
    it, or change it? Not seen yet (10 Dec).
- **Grab in the dojo:** the HOW TO FIGHT sign over the ring teaches the grab, but grabbing only works on terrorists in a mission,
  not on the sparring dummy. Offered: make the sparring dummy grabbable (shield / throw practice). *(9 Dec)*
- **The HOW TO FIGHT sign** lowered 11 Dec (Jordan: lower): its bottom edge now 2.2 m over the ring mat (was 2.57 m), just
  over the heads. Check from inside the ring.
- **Texture freeing:** play the Dam, then Downtown, then the Jungle, then the Dam again in one session: every map's textures
  should be intact (before 9 Dec, a session playing every mission could overflow the atlas). *(9 Dec)*
- **Jean-Claude Dam's new moves, in the headset** *(9 Dec)*:
  - Death punch arming by accident (hand near the shoulder 3 s, e.g. adjusting the headset)? Fix offered: require a closed fist.
  - Dance healing too stingy or too easy? (head and hand speed thresholds are a guess)
  - Human shield too strong? (it soaks every shot from the front) Fix offered: some shots get past him.
- **Jean-Claude Dam's new model** *(9 Dec)*:
  soften the hair texture's stripes? headband thinner/thicker/other colour? (3.6 cm, deep red now)
- **Jean-Claude Dam's tagline** is still "THE SPLITS FROM THE SPILLWAY" (from the Dam): a new one for the beach version? *(9 Dec)*
- **Hero cards:** if the earlier cards had a different look, send one and `tools/hero_card.py` will match it. *(9 Dec)*
- **Downtown checks not reported back yet:** glass in the office tower lobby and upstairs (a442359), the night look (darker
  ground, more street lamps), the message banner 2 m ahead, GP-T800's solar charge, DEV > PEDESTALS. *(Dec)*

## Friends adding maps
- Invites to the repo sent to roybasso12@gmail.com and cousteils7@gmail.com: they must accept by ~16 Dec (GitHub invites expire
  after 7 days), then follow `docs/FRIEND_START.md`. *(9 Dec)*
- The in-game uploader (`/upload.html`) needs the PIN: share it with them or not? *(9 Dec)*

## Decided against for now (revisit when)
- **Compressed textures:** only work for maps packaged by the Wonderland Editor, not our runtime-loaded .glb maps (tested on the
  real runtime 9 Dec). Revisit if a map needs more than ~18.9 M atlas texels (the room left per map).
- **Bigger texture atlas (16384 px):** ~1 GB of texture memory on a Quest; not tried. Map freeing solved the budget instead.

## Before the store release
- Rename the hero display name (`HERO` constant in `game.js`).
