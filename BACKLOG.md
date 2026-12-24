# Backlog: asked for, not done yet

Things Jordan asked for or was offered that didn't go ahead yet, and checks only he can do. When he says "what's next", go through
this list (newest first within each section), then remove items as they're done or dropped. Keep it current every session.

## Waiting on Jordan (a check in the headset or a decision)
- **Downtown at night brighter** *(18 Dec night)*: ambient 0.05 -> 0.16, moon 0.07 -> 0.22, haze 0.014 -> 0.009, building faces' ambient 0.2 -> 0.3. **GP-T800 double-sided** (tools/double_side.py on full, mid and light copies): his metal plates face both ways inside one part, so the hip showed its inside; every triangle now has a back-facing twin (120k triangles full, 8.5 MB). Check both in the headset, and the dojo frame rate with him on a pedestal.
- **Ramon's knife** *(23 Dec, Jordan's headset photo: "sticking straight up, like a real hand holds a knife")*: the angle measured from the photo (hand and pillars): KNIFE.roll -0.28, tilt 1.13; the 18 Dec turn (0.5) was the wrong way. The handle sits in the palm (hold), all fingers and the thumb close round it (fist). Check in the headset, both hands, and that the stab still lands. West Pipes' sword has its own angle and still the pistol hand (index out): not touched. Then 2x bigger (23 Dec, Jordan): blade and guard doubled (tools/knife_extract.py BIG), the handle kept hand-sized so the fist still closes; 42 cm from hand to point, and the middle of the blade counts for a stab at someone very close. Handle then a third bigger too (23 Dec, Jordan: it looked too small in the hand): 16 cm, 3.3 cm thick; 44 cm from hand to point.
- **Pedestals** *(18 Dec night)*: light copies rebuilt from the mid ones (tools/hero_pack.py mid/X.glb lo/X.glb 15000 512): the old ones had collapsed faces (Castor's pointed head, Ethan's, Blade's red lines). Loading: every light copy first, then the near copies nearest pedestal first (was a fixed order, so the far wings waited). New test/pedestals.test.mjs: each pedestal full at 1.5 m, light at 12 m.
- **Get to the helicopter** *(18 Dec)*: every objective done: "ALL OBJECTIVES DONE - GET TO THE HELICOPTER: 85 M NORTH-WEST" with a chime, again every 20 s until you're within 6 m of the LZ (all maps). The teaser now ends on "2 MORE CHARACTERS - TO BE REVEALED SOON".
- **18 Dec evening** : pedestal defaults FULL, 5 at once, within 3 m for everyone (stored as 'ped2'); the Battlefield's two-storey ruins: the gap between the rubble ramp's top step and the upper floor filled (tools/bf_ramp_fix.py, also in battlefield_make.py); GP-T800: 30 s of power per kill (was 10). Check in the headset.
- **Hostage penalty** *(18 Dec)*: a hostage one of you kills takes 5 minutes off the mission clock (never below 10 s) and says so; no failure. Running out of time now ends every mission ("OUT OF TIME - THEY GOT AWAY" once the bombs are safe), and every mission got 5 more minutes: Jungle and Dam 30, Downtown 40, Prison, Future City and Battlefield 35.
- **Buying opens the next two** *(18 Dec)*: the full game now opens the Dam and Downtown (and Jean-Claude Dam and West Pipes) at once, without finishing the Jungle; the Prison onwards still in order. Reviewer notes updated to match. Check with a test purchase.
- **Automatic unlock removed (23 Dec, Jordan)**: a purchase dialog cut short no longer unlocks the full game at the next launch; only Meta's answer does. Headsets already unlocked are left alone unless Meta answers that the account doesn't own it. RESTORE PURCHASE now connects to the store again if it was silent at launch, and says THE STORE DID NOT ANSWER instead of NO PURCHASE FOUND. (Two-press Restore: dropped 22 Dec, never built.)
- **Trailer on the other games' screens (22 Dec)**: the wide launch trailer plays in turn with the old one in Pitside's garage screen (kerbside quest-store 39f7100) and You Can't Hide's theatres and TVs (breachline quest-store 61ba73a, q310). Live; headset check to do.
- **Dev-only pedestals (22 Dec, Jordan)**: with DEV open (PIN) on a headset, the dojo's right-hand wing (ACTION HEROES) also has Policebot (across from GP-T800) and The Rapture (far end), each with a wall screen; grip to play as him. LOCK DEV removes them. Players see nine as before (levels/dojo.js testSlots, game.js testHeroes). The Rapture's film is in (static/media/heroes/raptor.mp4, Jordan's Muse cut; the model was recoloured to match it 22 Dec: charcoal, bronze blotches, dark stripes, amber eyes). Policebot's film is in too (policebot.mp4). Prompts: https://claude.ai/artifact/Q5g7jU4RnUiPJbXG3vmDS9. Headset check: raptor's place and size, the grip, his film, frame rate in that wing.
- **Hero films (20 Dec)**: Ramon's Firefly film arrived but is a photoreal likeness of a real actor (flagged: store review and likeness risk; Muse silhouette version suggested). Built 20 Dec with Claude's picks (Jordan didn't answer the questions): the film plays on the hero's wall screen when you grip him (open heroes only), then his moves; grip again to skip. Also built 20 Dec: the first time a win unlocks a hero, his film plays full view after the mission (after the ending film on the Battlefield), then the end menu; skippable. Films in so far: Ramon, John McEllans, Ethan Prey, Apex, Jean-Claude Dam, Castor Trays, Key Neo, GP-T800, West Pipes: all nine (Ethan's face shows in the last beat: a generic face, not a lookalike; Ramon's photoreal Firefly version replaced 20 Dec). Nine 10 s ability films, prompts in the film prompts doc (Hero films section). Waiting on Jordan's MP4s; then each plays the first time its hero unlocks (the three starting heroes: the first time he's picked), skippable like the mission films.
- **Headset check (20 Dec)**: win a mission that unlocks a hero for the first time (the Jungle: Apex) - his film plays full view, then the end menu. Also the helicopter at 1.5x with spinning main and tail rotors: not clipping the Downtown roof's stair hut, the Future City deck or the Prison walkway, and the rotors spin (the model's Top_Rotor / Back_Rotor nodes have to survive Wonderland's import). (Wall screens, hero films, hit puffs and skylines confirmed in the headset 21 Dec.) In co-op (21 Dec): a teammate's punches and kicks now show their dust (and thud) on your headset too - check with a friend.
- **The Rapture (22 Dec, built, hidden from players)**: DEV > PLAY AS THE RAPTURE (TEST). A raptor and his twin; Jordan agreed to all of these: twice walking speed always (5.2 m/s), one-slash claws (no fist needed), 300 health each, no regen, no guns; the twin follows your path, hunts within 9 m, takes orders (hold A and point: go / kill / free / bomb at half your speed; X stay or follow; Y swaps); one dies: you carry on as the other and he stays dead; both: out, no revive, teammates play on. The twin won't cut a bomb's wire until the note is found, and leaves bosses to you. Charcoal and bronze with dark stripes, to match his film (22 Dec, Jordan; was green and blue). SETTINGS > COMFORT VIGNETTE (off by default, any hero) darkens the view's edges while you move; a blink of black on a swap. Story: not an amusement park (too close to Jurassic Park); tagline "EXTINCT ONCE. NEVER AGAIN." is Claude's. Headset checks: comfort at that speed, claws on your hands, his body when you look down, the swap, pointing, the twin on stairs / lifts / ladders, frame rate with two raptors, tail through walls. To release: as Policebot.
- **PvP built (22 Dec, Jordan: "all under dev lock of course")**: DEV > PVP. Steps 2 to 5 done: the server for 16 (worker/match.js, js/game/pvpmatch.js), hits / scores / respawns, TEAMS (first to 50) and FREE FOR ALL (first to 20), 10 minutes, bots filling up to 0 / 4 / 8 / 12 / 16 (host's choice; they give way to people), quick match, codes, hero change, next round by itself, free players only the three free heroes. The server judges every hit itself and wants the ticket the DEV PIN gives (30 days; a headset already unlocked types the PIN once more). Test-run on the real Worker locally: 16 sockets, a bundle every 68 ms, 25 KB/s each. Numbers in PVP (pvpmatch.js).
  - **The Jungle Base in PvP (23 Dec, Jordan: "keep it under dev")**: the host picks MAP in the lobby, or for the next round in the pause menu; everyone loads it and the round waits for them. levels/junglepvp.js: the camp in the middle, a team from the landing zone in the north, one up the road from the south (80 to 94 m on foot each; neither start sees the other), 52 spots to come back at, outside the fence for teams; a log fence closes the road 62 m south of the gate and the road past it isn't drawn (162 k triangles against the cave's 201 k). Teams change ends every round. Bots see 32 m there (the server doesn't know about leaves). Spots: tools/pvp_points.mjs, run again if the Jungle changes. Headset checks: frame rate with 16 (DEV > MAP IN PROGRESS: PVP: THE JUNGLE BASE runs the 75-second test), how dark it is at dusk, the leaves as cover, whether the camp gets too crowded, spawn spots.
  - **The Future Battlefield in PvP (23 Dec, Jordan; dev lock)**: levels/battlepvp.js: only its middle, 156 x 216 m, inside barbed wire; a team behind each trench line (82 to 104 m on foot to the middle, neither start sees the other); 60 spots. The mission's ground is bare, so cover() adds sandbag walls and HESCO blocks in the map's own materials (enterMission mapMats): spots 90 m or more apart that see each other fell from 33 % to 11 %. Bots see 45 m. War sounds at half volume, no music; the burning skyline stays. Spots: tools/pvp_points.mjs battlefield. Headset checks: frame rate (DEV > MAP IN PROGRESS), too open or too cluttered, the added pieces' look, snipers, GP-T800's strength there. FRAME TEST 1 (23 Dec, Jordan's photo, red sky), screen at 90 a second: 1 player 90 / low 90 / sharpness 91%; 8: 88 / 60 / 83%; 12: 87 / 51 / 65%; 16: 89 / 68 / 65%; 16 light: 89 / 68 / 65%. Another map the same night (the cave or the Jungle: orange ground, not said which), also at 90: 1: 90 / 90 / 97%; 8: 88 / 58 / 69%; 12: 87 / 51 / 65%; 16: 86 / 46 / 65%; 16 light: 89 / 72 / 66%. The cave's pass was at 72 a second. So (24 Dec): PvP maps ask the headset for 72 (arenaRate), full tanks only within 12 m, GP-T800 and West Pipes never the detailed copy and the smallest one from 9 m. Run the test again; the results now show the screen's rate. Open: whether the missions should ask for 72 too (Jordan's call).
  - The next maps (Downtown, the Prison, the Dam, Future City): one entry each in levels/pvpmaps.js, plus spots; those with lifts or doors need them in step for everyone, and a frame test.
  - Claude's own calls, for Jordan to change: back after 4 s, 3 s untouchable; teams come back at the spot nearest the middle on their side with no enemy near (the bases are 35 s away on foot); no grabbing or throwing players; GP-T800 has no power clock; The Rapture without his twin; Ethan Prey's disguise makes the other team see one of their own until he hits someone; one-hit kills (claws, knife, death punch, combo) as in the missions.
  - Headset checks: DEV > PVP alone with bots; then with friends (each types the PIN). Frame rate with 16 fighting, reach of blows on moving people, whether the bots are too good or too bad, reading the team diamonds, one-hit heroes' balance.
  - Before it goes public: take it out of DEV and off the ticket, player names, mute / report / block (strangers), more maps, the store's data and age answers, anti-cheat on what the headset still says for itself (which hero power is on, his own position within a speed limit).
- **PvP mode, 8-16 players, any map (22 Dec, Jordan's plan; BUILT, see above)**: today a room holds 3 heroes + 2 invaders, one player's headset (the host) runs the mission, and every pose goes to everyone 15 times a second through one Durable Object. Needs: the Worker deciding hits and scores (not a player's headset), lighter player models at a distance, spawn points per map, team / free-for-all rules, hero balance (one-hit heroes, can't-die heroes). Jordan's answers (22 Dec): teams AND free-for-all from the start; heroes keep their FULL co-op powers; bots are the host's choice in the lobby; free players get the cave map with the three free heroes only (everything else needs the full game); build the cave map first, straight to 16 players. John, Policebot and GP-T800 CAN die in PvP (they go down, the shooter scores, they respawn; co-op unchanged), and get double health back for each kill (Jordan, 22 Dec: "2x regen health in kills"; Claude's reading: 40 a kill, twice Policebot's 20 - tune in step 3). Order: 1 (BUILT 22 Dec, waiting for the headset numbers). cave map slimmed, with 16 moving heroes on it, to measure the frame rate in the headset; 2. server-run rooms for 16 (one bundled update per player instead of 15); 3. hits, scores, respawns, both modes; 4. bots; 5. lobby and free / paid rules.
- **Cave arena, a PvP-only jungle map (22 Dec, built as the test map)**: DEV > MAP IN PROGRESS: PVP: THE CAVE. 234 x 256 m (doubled each way 22 Dec, Jordan: "2 times bigger"; one number, S in tools/cave_make.py), 201 k triangles, 36 boulders; the bases are exact mirror images (four extra rocks in the north removed), 8 spawns each (none can see into the other base) plus 16 free-for-all; about 90 m, 35 s, from a base to the middle. It starts a 75-second frame test by itself: 1, 8, 12, 16 players, then 16 with light models only; the results are in the pause menu (wanted: 72 or more). Drawing 16: three nearest detailed, the rest light, those behind you not posed, far ones every 2nd / 3rd frame. FIRST RUN (22 Dec, Jordan's video): 1 player 72 fps; 8: 71; 12: 70 to 72, sharpness 86%; 16: 65 to 69, low 49 to 59, sharpness at its 65% floor, GPU 91-98%, CPU fine; light models made no difference. It felt fine to him; it has no room left for a real match. Since then: 5k-triangle copies past 14 m (models/far/), two shadow cascades instead of three. NEXT: run it again. Fixed from the video: open-shell boulders (now closed lumps), gaps in the rock walls (faces kept by what can be seen, tools/ras.c; every face has a back), the floor up to 2 m under the grass on steep banks (now one surface), trees of loose squares (now outlines), square dirt edges. Headset checks also: scale, hills (you can climb them), leaves up close, rocks' look, walking into rock edges. No caves you can walk into: the model's overhangs are solid.
- **Policebot (21 Dec, built, hidden from players)**: play him with DEV > PLAY AS POLICEBOT (TEST) (this headset only; the same row stops it). No pedestal, no download for players, never one of Castor's faces, not opened by UNLOCK EVERYTHING (heroes.js `hidden: true`, progress.js `Progress.test`). One silver pistol (7 + 14 spare, holster to reload); it locks onto the terrorist nearest the barrel while it's out (45 m, 30 degrees), A / X = next target, a red marker on the limb the next shot goes for; shots go to arms and legs (heroes.js lockables / pickLimb, game.js lockTick / lockShot); it won't fire through a hostage. mission.js LIMB: leg = on his knees 6 s, arm = gun on the floor 4 s, the third limb hit kills. Can't be killed, slowed like John; each kill 4 rounds + 20 health. He never runs, only walks (22 Dec, Jordan, to level him off). Steel finish (22 Dec, Jordan: like GP-T800's): tools/metal_finish.py paints steel reflections into his texture and turned his normals, which were front-to-back; the moving highlight is `gloss` in chars.js RIGS. Check in the headset. Headset checks: marker size and look, how the lock feels, the button, the kneeling and gun-dropped poses, his hands round the pistol. To release: drop `hidden`, a mission that unlocks him (progress.js), a pedestal (dojo.js WINGS), a film. Before release: the model is Sketchfab Standard licence (the other heroes' are CC BY) and a close RoboCop likeness: settle both.
- **Invaders (built 21 Dec; ON for everyone since 22 Dec, Jordan: "Let's include the invader settings into the full game"; `INVADE_ON = false` turns them off again; still not tried in a headset)**: play as an enemy (Jordan's picks: invade any open game, hosts can switch invaders off; up to 2; free players can invade any map; a score on the end screen). Switched off with `INVADE_ON = false` until the store approval; to test, DEV > INVADERS (TEST) ON on both the host and the invader (the invader can be the PC browser at /?app=1 with keyboard and mouse). Headset checks: joining, being dropped into a terrorist out of sight, moving and shooting feel (the host corrects you if you run too fast or into a wall), heroes taking damage, coming back after 3 s, the end screen and LEAVE. Not built (ask Jordan): a marker so heroes can tell a player terrorist from the AI; invader punches and kicks; a mic.
- **Feedback to Discord (21 Dec)**: FEEDBACK & IDEAS is in the game (main menu, pause menu, end of a mission) and posts to a Discord channel through the Worker secret `DISCORD_FEEDBACK_WEBHOOK`. Until that secret is set, SEND answers "feedback isn't switched on yet". On approval: set up the Danger Back Discord server (like You Can't Hide's and Pitside's: owned by the studio account vrfuture, hordan84 a manager, Quest player role, a private staff channel for feedback), make a webhook in the staff channel, and Jordan pastes its URL into the Worker secret himself. Jordan said yes (21 Dec): Claude sets up the server, channels, roles and webhook in his browser once the game is approved; only the secret is his to paste (`npx wrangler secret put DISCORD_FEEDBACK_WEBHOOK` or the Cloudflare dashboard). Privacy page updated 21 Dec; the Meta Data Use Checkup may need feedback (user content sent to Discord) added - Jordan submits that.
- **Phone (19 Dec, dropped)**: the game no longer loads on Jordan's iPhone (Safari closes the page for memory, plain `?app=1` link too); it did earlier. Likely last night's pedestal detail (full models, rebuilt light copies, double-sided GP-T800). Touch test mode was built and then removed at his request; testing without a headset is on the PC (keyboard and mouse, E picks a hero). Offered and not taken up yet: game controller support for the PC.
- **Store review (19 Dec)**: the add-on got a change request for VRC.Publishing.8 (Meta Quest brand use). Cause: the trailer end card's "3-PLAYER CO-OP · META QUEST" line. Trailer v5 ends on "3-PLAYER CO-OP" only; it replaced draft 4 on both the add-on and the app submission, and both were resubmitted 19 Dec. Use v5 (or later) for any future store trailer, and keep the Meta Quest name out of store art and video.
- **APK 1.0.3 (code 4)** *(18 Dec)*: built for the store submission (Jordan asked for a new one); upload it to ALPHA and select it in the submission.
- **Mission films: all six** *(18 Dec)*: his 10 s Firefly cuts play the first time that mission is loaded in a launch (same dark room and
  screen as the intro, trigger skips after 1 s); the mission waits while it plays and you arrive when it ends. Check in the
  headset. The ending film (made in another generator) plays once a launch when the Battlefield is won, followed by the 8 s teaser of two new heroes (silhouettes), then the end menu.
- **Downed friends crawl** *(18 Dec)*: a downed friend falls face-down (the rifle pack's "death from back headshot") and, as
  he reaches the floor (2.0-2.6 s), Mixamo's "Crawling" fades in, played as fast as he really moves, held when he stops, turned
  head-first the way he goes. It replaces the dragged ragdoll (still used if the clip ever fails to load). His arms go back to
  his own length first (a friend's are stretched to his reach: the gun hand went 0.4 m through the floor). Check in the headset:
  the fall-to-crawl hand-over, foot/hand slide, and that the revive spot is still on him.
- **Music volume, dead-in-your-grip fix, revive beacon** *(18 Dec)*: SETTINGS has MUSIC - / + (10% steps, a bar; starts at 75%,
  a quarter lower). A terrorist killed while you held him hung upright in the air (his ragdoll kept the pin to your hand): let go
  now. The down beacon hides within 2.5 m (beside him reviving it filled the view with red slabs).
- **Friends in full detail, prison sign, no shots while loading in** *(17 Dec)*: friends were drawn from the pedestals' mid copy
  (30k triangles, 512 px); now each friend is his hero's full model (loaded when first seen; only heroes someone plays stay
  loaded). The prison sign's second triangle kept the 1 m repeat (it fell in another mesh chunk): fixed in prison.glb and in
  tools/prison_make.py. Nobody is seen or shot at for their first 6 s in a mission (from when they've actually loaded in).
  Downtown start moved (17 Dec, his pick) to the quiet east end of the first cross street, facing west.
- **Sending big videos** *(17 Dec)*: /footage.html (PIN = the uploader's) takes any size in 25 MB pieces into R2; pushing to
  the branch footage-pull runs .github/workflows/footage.yml, which copies them onto the branch `footage` in 90 MB pieces.
- **Co-op reconnect** *(17 Dec)*: a friend went down, couldn't be revived, and restarted alone: his connection had dropped (most
  likely a Worker update - every deploy restarts the co-op rooms), so each of you was playing a separate copy with no word of it.
  Now a dropped connection says CONNECTION LOST - RECONNECTING, tries the same room again for about 30 s (the host first so it
  stays host), and the guest is put back in the host's mission; if it can't, it says you're on your own. Revive itself tested fine.
- **Intro film froze** *(17 Dec)*: a new picture is drawn whenever the film's clock moves (the frame callback can stop in VR), and
  it's restarted if the browser pauses it.
- **Wrist panel back, Ramon's belt** *(17 Dec)*: the opening film hid the left-wrist info panel and nothing showed it again;
  it comes back when the film ends or is skipped. Ramon now gets 10 rounds back into the MG per kill (was 1), up to 150.
- **Battlefield sky seam, pedestal defaults, progress reset** *(17 Dec)*: the black line up the sky was where the painted skyline
  wraps (the texture atlas bled its neighbour in at the image's edge): the dome now stays 2 texels in from it. Pedestals default to
  FULL, 2 at once, within 5 m. Mission 6 stayed open after UNLOCK EVERYTHING went off because Future City was finished while it was
  on (a finish always counts): DEV > RESET MY PROGRESS now wipes this player's progress (the Worker's copy too) to test as new.
- **Hit smoke instead of the beige cube** *(17 Dec)*: where a shot lands (or a blade blocks), a puff of soft grey see-through smoke
  that faces you, spreads, drifts up and fades (0.6 s); none right in your own eyes. A C4 blast throws a big cloud instead of a
  5 m beige cube. (First version faced away from you - only its shadow showed; fixed the same day.) Also: store installs go straight into VR at launch. Check: the smoke reads as smoke.
- **Round of fixes** *(17 Dec, after Jordan's headset pass)*: GP-T800 made beatable (he died trying: 70 s of shade outlasted
  you) - now ~40 s, each clean hit costs him 4% power, slower recharge, softer punches (9); a straight fist-fight takes him down
  in ~30 s, his punches 90 damage if none are blocked. Hover cars: the glow layers came off (they looked bad; a real glow needs
  bloom). The Prison's entrance: the plinth ran across the doorway and the floor stopped at the wall - opened and filled. DEV
  moved into a new CREDITS page. Check: beat GP-T800; the entrance.
- **Prison: the roof hatch is a real opening** *(17 Dec)*: a hole through the top floor's ceiling and the roof walkway over the
  ladder, lined with a concrete shaft, the frame a rim round it: look up the ladder and see the sky. Check it from below and above.
- **Battlefield sound, bomb tables; the ability bars moved up** *(17 Dec)*: the war music (Epic War) with the battle sounds
  (Modern War) under it, both looping all over the map (the music off with the MUSIC setting). I took Epic War for the music and
  Modern War for the effects (it's the quieter, burstier one) - swap if it's the other way round. The radio tower and the ammo
  depot each have a table with the city's bomb on it: hold grip on the bomb, 12 s, boom. The cool-down bars at the top of
  your view (the dark strip that shows while sprinting) sit higher: ~28 degrees up (they were at ~21; 45 put them out of view
  altogether - they move with your head). Check: levels; the tables easy to find; the bars out of the way but still readable.
- **Battlefield: red sky, painted skyline under bombardment, real tanks and trucks** *(17 Dec)*: the beige boxes are gone; the
  whole sky is a painted dome (burning red, a ruined city in two layers, smoke columns, fires) with missiles and carpet bombing
  hitting the city every 1.5-5 s (flash, fireball, smoke; a far-off boom), and nine buildings always burning: a flickering
  fire at the foot, smoke puffs rising up a column, spreading and drifting. The drawn wrecks are now the black Cyber Tank and the
  black LPMAC truck (8 of each; full model within 35 m). Check: the sky the right way up and no seam at the top; the haze
  colour meeting the dome's foot; the strikes big/frequent enough; the vehicles' size against the colliders; frame rate.
- **Battlefield mission, stage 4: play it in the headset** *(17 Dec)*: now in MISSIONS after Future City (out of DEV); finishing
  it opens GP-T800 (no longer Future City). Check: GP-T800's fight - his power (his bar, and % POWER on the objectives) runs out
  in ~70 s of shade (+20 s a player), each clean hit costs 1.5%; below 60% he walks to a shaft of sun (hall west, middle room),
  recharges (full in 25 s) with his guard down; a clean hit there knocks him 2.5 m out and dazes him 1.2 s. One player, kept
  out of the sun: ~95 s. Can you see the sun shafts on the bunker floor clearly enough to know where he's going? (If not: a dusty
  light beam through each hole.) Also: the crew (~60, plus a backup squad of 6 from the north while the radio stands); the four
  POWs (cages and huts) walking out of the gate; C4 on the tower and depot; the walk from the bunker to the LZ (~230 m: too far?);
  frame rate with the crew. Also the map itself (stage 3's list): the trenches, ruins, skyline, haze.
- **Progression, in the headset** *(16 Dec)*: new player: only the Jungle open (others greyed with what opens them), Ramon / John /
  Ethan on their pedestals, the rest say LOCKED and what opens them; DEV > UNLOCK EVERYTHING opens it all. Missions renumbered:
  01 the Jungle, 02 the Dam. DEV is now behind the creators' PIN (17 Dec).
- **The Prison, first build** *(16 Dec)*: under DEV > MAP IN PROGRESS (not in MISSIONS yet). Play it through in the headset: the
  door, the hall, the five stairs (each on the far side), the galleries' fights across the well, the bombs (one low, mid, high),
  the two captured guards walking out, the ladder in the top floor's south cell, the general on the roof walkway and the parapet
  knock-off, the chopper hovering off the roof. Light under the roof (more ambient light than outdoors: too dark or too flat?).
  In MISSIONS since 16 Dec (Jordan).
- **Prison round 3** *(16 Dec)*: the galleries have a wall on the well side now (floor to ceiling, a doorway onto each bridge):
  you fight only the floor you're on; the outer wall seen from inside the cells, the window bars, the tower and every round wall
  are solid from both sides (they were wound the wrong way or had only one face). Check in the headset; the hall can still be
  seen into from the bridges (they cross the open middle).
- **Prison round 2, in the headset** *(16 Dec)*: bridges from every gallery (east and west) through the tower's rooms; the
  control room on floor 3 (hold grip on the master panel on its north side: no more prisoners once it's yours); spotted before
  that, a 45 s warning, then six prisoners from the lower block run up the stairs after you (they keep climbing until they're on
  your floor); the night version (floodlights, lamps round the galleries and in the tower: the 4 nearest are real lights).
  57 prisoners plus the 6 is the most of any map: watch the frame rate on the Quest.
- **15 Dec, round 3**: John Mcellans carries two silver pistols (the gold pistols' gun with a steel texture), no rifle: 14 spare
  rounds to start, 10 more off every kill, a holstered pistol refills from them (SPARE on the wrist); the hostage's HOLD GRIP label
  sits over his head; the wrist panel is on the inside of the left wrist (palm up to read it). Check all three in the headset.
- **Menu button (left controller), 15 Dec**: the menu in front of you with your hero's moves beside it, in the dojo and in a
  mission (paused); again, both go (in the dojo the menu goes back on its stand). Keyboard keys dropped from the moves lists and cards.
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
- **The HOW TO FIGHT sign** lowered 11 Dec (Jordan: lower): its bottom edge now 2.2 m over the ring mat (was 2.57 m), just
  over the heads. Check from inside the ring.
- **Texture freeing:** play the Dam, then Downtown, then the Jungle, then the Dam again in one session: every map's textures
  should be intact (before 9 Dec, a session playing every mission could overflow the atlas). *(9 Dec)*
- **Jean-Claude Dam's new moves, in the headset** *(9 Dec)*:
  - Dance healing too stingy or too easy? (head and hand speed thresholds are a guess)
  - Human shield too strong? (it soaks every shot from the front) Fix offered: some shots get past him.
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

## Released (22 Dec 2026)
- **Out on the Meta Horizon Store** (22 Dec, Jordan): https://www.meta.com/experiences/1802225711300215/ (Early Access, free, Full Game add-on approved).
- **Deformed heroes in PvP fixed (22 Dec, Jordan's headset video)**: a match keeps up to three models of each player (near, middle, far). When he came back after dying, only the one on show stood up; the others kept the death pose and showed it (folded, arms stretched to the gun) when you next got close. Every model is now stood up before it is seen alive, and a dead body's arms go back to their own length. To check in the headset.
- **PvP step 1 passed (22 Dec, Jordan's second cave test, bigger map)**: 16 players 72 fps, low 72, sharpness 100%; all light 72 / low 64 / 95%; 12 players 71 / low 58 / 94%; 8: 72 / 67 / 100%. GPU 100% in the overlay at times, so little headroom for effects. Go for 16; next is step 2, the server. Fixed from his video: a thin green line in the dirt (solid-dirt squares sat 2.4 cm low), the raptor's arm through the wrist screen.
- **Discord server set up (22 Dec)**: "Danger Back", owned by vrfuture, hordan84 = Manager, a Quest role, invite https://discord.gg/MDKKxPfyX (never expires), webhook "In-game feedback" in #game-feedback (staff only). Icon uploaded and the webhook secret `DISCORD_FEEDBACK_WEBHOOK` added (both 22 Dec, Jordan); no test message sent (his call). JOIN OUR DISCORD is in the game's main menu (opens beside the game, like You Can't Hide's) and on the studio site (22 Dec): check it in the headset.
- **Launch campaign**: 10 days, one post a day on Instagram and YouTube, 22 Dec 6 pm to 31 Dec (Metricool; loaded as drafts, live once Jordan says yes). Videos are
  in the studio site's /media (danger-back-*.mp4). Stages: opening film, film + gameplay, all the AI films.
- **Still to do after release**: (done 22 Dec, Jordan: a real purchase of the Full Game worked; Instagram bio link checked; he skipped the feedback test message); invaders in a headset (on for everyone since 22 Dec).

## Before the store release
- **Free game + add-on (17 Dec)**: Meta add-on "Full Game: The Whole Crew", SKU `full_game`, durable, US$14.99 (draft). Free: dojo,
  The Jungle Base, Ramon / John McEllans / Ethan Prey. Built 17 Dec (js/game/unlock.js): the purchase check at launch, MENU > UNLOCK
  THE FULL GAME (buy / restore), the locks, and a guest without it leaves the room when the host starts a full-game mission.
  Left: test with a Meta test user on the ALPHA channel; a Worker-side check (the game trusts the headset for now).
  Dashboard done 17 Dec: Full release / free app, Early Access on (as You Can't Hide and PitSide), IARC certificate (M17+ / PEGI 18).
  Still open: 5 gameplay screenshots, a 1080p trailer (then its cover image), the add-on's store images (need the 5 screenshots).
- **Title (17 Dec)**: final name **Danger Back: Never Look Back** (launcher: Danger Back). In-game menu, splash page, web manifest, APK 1.0.2 updated. Still to rename: the Meta dashboard app (created as Walkaway Explosion).
- **Opening film (17 Dec)**: Jordan's intro film plays before the dojo (skippable, fixed in the room). Mission films: all six are in (18 Dec), and the ending film after the Battlefield (ENDING_FILM).
- **Quest APK (17 Dec)**: Meta app "Walkaway Explosion" created (App ID 1802225711300215), package
  com.jordanbreccia.ninetiesactionhero, release key made (alias ninetiesactionhero; Jordan keeps the key files).
  `android/twa-manifest.json` + `.github/workflows/quest-apk.yml` build it; `/.well-known/assetlinks.json` (Worker) proves
  the app owns the site so it opens in VR. **Jordan**: add the ANDROID_KEYSTORE_BASE64 / ANDROID_KEYSTORE_PASSWORD secrets,
  run Actions > Quest APK, upload the APK to an ALPHA channel, check it starts straight in VR.
- **Decided (17 Dec)**: price US$14.99. The Prison and Future City models (Sketchfab Standard) stay: they're heavily modified.
  The heroes' likenesses: submit and see what Meta's review says.
- **The account save needs Meta's User ID grant** (Data Use Checkup submitted 17 Dec: User ID + in-app purchases; data
  handling: Cloudflare as processor, Jordan / Brecciastudio in Canada, request policies "none" for now - waiting on Meta): the game asks Horizon OS for the signed-in player (store installs only) and
  keeps the save on that account - but only once the app's Data Use Checkup in the Meta developer dashboard grants User ID
  (Requirements > Data Use Checkup). Until then (and in the browser) the save stays per headset. Steam: its account id once
  there's a Steam build.
- **DEV's PIN** (DEV_PIN set in Cloudflare 17 Dec): DEV is inside CREDITS (main menu) and asks for a PIN, checked by the Worker against the secret DEV_PIN - or, without it, the uploader's
  HANDS_PIN. Set DEV_PIN in Cloudflare (Worker > Settings > Variables and Secrets) to give it its own.
- **Hero names**: keeping the current names for now (17 Dec, Jordan); cheeky alternatives were offered (THE DETERMINATOR, APEX
  "Big Game Hunter from Space", KEY NEON...) if the store review objects. Names live in js/game/heroes.js.
