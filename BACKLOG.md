# Backlog: asked for, not done yet

Things Jordan asked for or was offered that didn't go ahead yet, and checks only he can do. When he says "what's next", go through
this list (newest first within each section), then remove items as they're done or dropped. Keep it current every session.

## Waiting on Jordan (a check in the headset or a decision)
- **Prison: the roof hatch is a real opening** *(17 Dec)*: a hole through the top floor's ceiling and the roof walkway over the
  ladder, lined with a concrete shaft, the frame a rim round it: look up the ladder and see the sky. Check it from below and above.
- **The Prison's boss is now Castor Trays** *(17 Dec)*: the general is gone (his model and credit removed); Castor waits on the
  roof walkway, same fight (knock him over the parapet; he hangs, tries twice to climb back, falls). Beating the Prison still
  unlocks him. Check: he looks right as the boss (no guns), the ledge hang and fall on his model.
- **GP-T800's fingers: try a fist in the headset** *(17 Dec)*: his finger joints were up to 1.7 cm from where the metal pieces
  meet, so closing the hand pulled the pieces apart; each joint now sits where its piece meets the one before (tools/t800_hands.py,
  all three copies of him). The thumb's first two pieces were stuck to the hand: the pieces lying along it now move with it, but
  some of it is one piece with the palm and may still not bend fully. Check: a fist, a gun grip, the thumb.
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
- **Future City: glow on the cars' head and tail lights** *(17 Dec)*: three see-through layers in each light's own shape (2.5, 6 and
  12 cm round it), fainter outward, on its outer face; the lights themselves at full brightness. The far cars get the widest layer
  only. Check by day and night: strong enough? (The layers are flat on the light's face: from straight side-on they thin out.)
- **Battlefield mission, stage 4: play it in the headset** *(17 Dec)*: now in MISSIONS after Future City (out of DEV); finishing
  it opens GP-T800 (no longer Future City). Check: GP-T800's fight - his power (his bar, and % POWER on the objectives) runs out
  in ~70 s of shade (+20 s a player), each clean hit costs 1.5%; below 60% he walks to a shaft of sun (hall west, middle room),
  recharges (full in 25 s) with his guard down; a clean hit there knocks him 2.5 m out and dazes him 1.2 s. One player, kept
  out of the sun: ~95 s. Can you see the sun shafts on the bunker floor clearly enough to know where he's going? (If not: a dusty
  light beam through each hole.) Also: the crew (~60, plus a backup squad of 6 from the north while the radio stands); the four
  POWs (cages and huts) walking out of the gate; C4 on the tower and depot; the walk from the bunker to the LZ (~230 m: too far?);
  frame rate with the crew. Also the map itself (stage 3's list): the trenches, ruins, skyline, haze.
- **Future City: Neo on the balconies, and the cars** *(17 Dec, 2nd)*: flying (and any fall) now moves you at your real height and
  sets you down on whatever floor is under you - a balcony, a pavilion roof, the sky deck - instead of the street below. Hover cars:
  every face drawn both ways (no facing guess can leave a hole), 11,000 source triangles (was 6,500), and the glass is smoked blue
  instead of the pack's pure black, which read as holes. Check in the headset: land on a balcony, walk in; look over a car up close.
- **Future City mission, stage 2: play it in the headset** *(17 Dec)*: now in MISSIONS after the Prison. Check: Key Neo's fight
  (opens in the air ~6 s, swoops every ~3 s for 15, lands for you to land 3 clean hits, 3 rounds: too easy, too long?); the crew's
  numbers (~50) and where they stand; the bombs on the balconies (Neo flying in, the others up the stairs); the hostages walking
  out; the night version; frame rate with the crew.
- **Prison fixes to check in the headset** *(17 Dec)*: gallery and roof-walkway floors now solid (they were drawn only from
  below); the gallery wall 30 cm thick; the frame rate (was 52-70 fps: one shadow cascade, prisoners behind walls not drawn);
  the ladder to the roof climbed with your hands; the boss hanging off the roof pulls himself up twice, slips and falls to the
  yard (or kick him off).
- **Future City, stage 1: walk it in the headset** *(17 Dec)*: DEV > MAP IN PROGRESS > FUTURE CITY (a dozen terrorists, no
  objectives yet). Check: how long it takes to load (45 MB in three files, the biggest map yet); the frame rate at the landmark's
  foot and on the sky deck (the landmark's full model is 133 k triangles); whether the towers' switch at 30 m from their walls is
  noticeable; the five glass pavilions' stairs; the glass lift on the landmark's west face up to the sky deck (stand in it 1.5 s); the 51 hover cars (full within 35 m, light
  beyond, as Downtown's), whether 3 m wide is right and whether their colours read (no glow on their lights yet).
- **Castor Trays: kills heal** *(17 Dec)*: +15 health a kill, up to his 50 (in any face). Check the balance in the headset.
- **Progression, in the headset** *(16 Dec)*: new player: only the Jungle open (others greyed with what opens them), Ramon / John /
  Ethan on their pedestals, the rest say LOCKED and what opens them; DEV > UNLOCK EVERYTHING opens it all. Missions renumbered:
  01 the Jungle, 02 the Dam. DEV is now behind the creators' PIN (17 Dec).
- **John Mcellans's silver pistols hit like a sidearm** *(16 Dec)*: 25 a body shot, 4x to the head (were 100: a body shot killed).
  Still 6 + 1 rounds a pistol and 10 spare rounds a kill: about 4 body shots a kill now, so he reloads (holsters) a lot more.
  Offered: a bigger magazine (17, like the sidearm). Check in the headset.
- **Grab practice and the grab's 10 s** *(16 Dec)*: grip the dojo's sparring partner by the chest like a terrorist: it hangs from your
  hand; swing and let go and it flies (stopped by the ropes) and a landed throw is a point to you; slower, it drops dazed. Every grab
  (the partner and terrorists) breaks loose after 5 s (Jordan, 16 Dec: was 10): "HE'S BREAKING LOOSE - 3 S" and a shake in that hand
  3 s before, then he's on his feet and after you. Check both in the headset.
- **Jean-Claude Dam's splits** *(16 Dec)*: off-hand Y (B left-handed) drops you into the splits (the view down to the floor and back
  up in about 1.4 s; your legs and your friends' view of you do the splits); then your next punch, either hand, is the death punch,
  and nothing hurts you for 15 s; 20 s from the splits to the next. The wrist button is gone (the dance starts with the left hand
  up). Check: is the drop to the floor comfortable (it can be just the body, without the view moving), and is 15 s too strong?
  Tagline now "SPLITS THE GROIN". Confirmed 16 Dec: dance, bullet-proof run, dojo music, 16384 atlas, grabbing.
- **Downtown's office bomb** *(16 Dec)*: a fifth bomb, always in the old boss office on the top floor (east wall, by the door):
  John Mcellans drops in from the vent and holds grip 3 s to disarm it (no wires), out of the guards' sight. Others reach it by the
  lift and the office door. Check in the headset.
- **The Prison, first build** *(16 Dec)*: under DEV > MAP IN PROGRESS (not in MISSIONS yet). Play it through in the headset: the
  door, the hall, the five stairs (each on the far side), the galleries' fights across the well, the bombs (one low, mid, high),
  the two captured guards walking out, the ladder in the top floor's south cell, the general on the roof walkway and the parapet
  knock-off, the chopper hovering off the roof. Light under the roof (more ambient light than outdoors: too dark or too flat?).
  In MISSIONS since 16 Dec (Jordan).
- **Prison round 3** *(16 Dec)*: the galleries have a wall on the well side now (floor to ceiling, a doorway onto each bridge):
  you fight only the floor you're on; the outer wall seen from inside the cells, the window bars, the tower and every round wall
  are solid from both sides (they were wound the wrong way or had only one face). Check in the headset; the hall can still be
  seen into from the bridges (they cross the open middle).
- **Getting up after a throw** *(16 Dec)*: the sparring partner (and a thrown terrorist) stands back up straight when he gets up
  (he walked at you folded on the floor). Check in the dojo.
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

## Before the store release
- **Decided (17 Dec)**: price US$14.99. The Prison and Future City models (Sketchfab Standard) stay: they're heavily modified.
  The heroes' likenesses: submit and see what Meta's review says.
- **The account save needs Meta's User ID grant**: the game asks Horizon OS for the signed-in player (store installs only) and
  keeps the save on that account - but only once the app's Data Use Checkup in the Meta developer dashboard grants User ID
  (Requirements > Data Use Checkup). Until then (and in the browser) the save stays per headset. Steam: its account id once
  there's a Steam build.
- **DEV's PIN**: the DEV menu asks for a PIN, checked by the Worker against the secret DEV_PIN - or, without it, the uploader's
  HANDS_PIN. Set DEV_PIN in Cloudflare (Worker > Settings > Variables and Secrets) to give it its own.
- **Hero names**: Jordan to pick from the cheeky name options (17 Dec); the names live in js/game/heroes.js (the `HERO` constant in
  game.js is a leftover, used nowhere).
