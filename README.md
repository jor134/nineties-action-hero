# Danger Back: Never Look Back

(Store title, chosen 17 Dec 2026. The repo, Worker and code still use the working name Nineties Action Hero.)

Co-op VR shooter for Quest (1 to 3 players): 90s action heroes and their missions. Built with **Wonderland Engine**,
served by a **Cloudflare Worker**, installable as a web app.

- **The Dojo** – where you start. Tatami floor, firing line with pop-up targets and a moving target, a timed
  10-target drill with a best score, the hero on his pedestal, and the **Matrix terminal** (the main menu) on the west wall.
- **Mission 01: The Dam** – terrorists hold the power plant and the dam above the canyon, with five charges, three engineers
  held hostage and their paymaster, the businessman (300 health, bodyguards), in the last intake tower on the dam. 25 minutes.
  The way runs one direction: from the car park through its north gate into the power plant by the east hall's south door,
  through the halls (racking, pallets, pumps, pipework), the wings and the turbine hall, out of the entrance block toward the
  dam, along the crest past four intake towers to the businessman, and on to the chopper past the dam's east end. Charges and
  hostages move every run (two charges and a hostage always up on the dam; same for all players).
- **Mission 02: The Jungle Base** – leave the jeep and follow the dirt road (about 245 m) through dense jungle to a log-fenced
  camp of five huts on stilts. Free four hostages (bamboo cages in the yard, locked rooms in the HQ or barracks), plant C4 on the
  ammo dump and the radio mast, then lead everyone to the helicopter landing zone. Get spotted while the radio stands and they call
  for backup (it sets off 25 s later unless the mast goes down). Map: `tools/jungle_make.py`.
- **Progression** (`js/game/progress.js`): the Jungle first; it opens the Dam and Downtown; both open the Prison, then Future City, then the Battlefield. Ramon, John
  Mcellans and Ethan Prey to start; the Jungle opens Apex, the Dam Jean-Claude Dam, Downtown West Pipes, the Prison Castor Trays, Future City Key Neo, the Battlefield GP-T800.
  In co-op the host's open missions decide; heroes are each player's own. Saved on the headset and the Worker
  (`/api/progress/<id>`, a random id made on the headset). DEV (in CREDITS, behind the creators' PIN: the Worker secret DEV_PIN, or HANDS_PIN) > UNLOCK EVERYTHING opens it all on that headset (testing).
  Installed from the Meta store, the save follows the player's Meta account ('meta<id>': needs the Data Use Checkup's User ID grant).
- **Mission 04: The Prison** – Castor Trays has seized a round Bentham prison,
  planted bombs and armed the prisoners. In at the ground-floor door, across the hall and up six floors of galleries round an open
  well (each floor's stairs on the far side from the last), cut a bomb low, mid and high, free two captured guards, climb the
  ladder through the roof hatch and fight Castor Trays hand to hand on the roof walkway: knock him over the parapet (beating him unlocks him). The chopper
  hovers off the roof. Bridges cross the well to the inspection tower; take its control room (floor 3) or, once you're spotted,
  the lower block's prisoners come up the stairs after you. By day or night. Map: `tools/prison_make.py`; prisoners: `tools/prisoner_make.py`.
- **Mission 05: Future City** (after the Prison; finishing it opens Key Neo) – a compact downtown of the future held by a crew in
  white and graphite armour: four bombs on the five glass pavilions' balconies and three hostages on their upper floors (Key Neo
  flies straight to them; everyone else takes the stairs), cover across the plazas, hover cars along the avenues. Then the glass
  lift up the landmark to the sky deck and Key Neo hand to hand: he can only be hurt on the deck; three clean hits and he takes
  off, swoops at you and lands again; the third time he's down. By day or night. The towers switch to their full models within
  30 m of you, the cars within 35 m. Map: `tools/futurecity_make.py`; crew: `tools/prisoner_make.py`; cars: `tools/fcar_make.py`.
- **Mission 06: The Future Battlefield** (after Future City; finishing it opens GP-T800) – an open wasteland after the war, ~300 m
  square, taken in any order: C4 on the radio tower and the ammo depot (while the tower stands, being spotted brings backup from
  the north), four POWs to free from the wire camp's cages and huts, a crew in future armour in the trenches, ruins and behind the
  pillboxes and wrecks. Then GP-T800 in the concrete bunker, fists only: hits don't hurt him, his power does. It runs down in the
  shade; low, he heads for the shafts of sun under the roof's two holes to recharge with his guard down - knock him out of the
  light. Out of power, he shuts down; the chopper's at the LZ (south-west). Under a burning red sky: a painted skyline of a ruined
  city on a dome round the map (`tools/battlefield_sky.py`) with bombs and missiles falling on it (game.js barrage); black cyber
  tanks and military trucks on the plain (`tools/bf_vehicles.py`). Map: `tools/battlefield_make.py`.
- **Hero: Jean-Claude Dam** – the S.W.A.T. Operator model restyled: no helmet or goggles, buzz cut, red headband,
  90s woodland camo, olive vest (`tools/hero_restyle.py`). The name is one constant: `HERO` in `js/game/game.js`.


**Adding a map:** non-coders start at `docs/FRIEND_START.md`; Claude follows `docs/MAKING_MAPS.md`. Maps are registered in
`js/game/levels/index.js` (`dev: true` keeps one out of MISSIONS until it's ready; the PvP maps stay so).

## Controls

| VR (draw a gun with either hand) | Desktop test (click the view to capture the mouse) |
|---|---|
| Left stick: walk · Right stick: snap turn (or smooth) | WASD + mouse |
| Trigger: shoot / pick a menu item (point at the terminal) | Left click |
| Gun handling is the same as You Can't Hide: | |
| Right grip with the gun: holster it · empty right hand at the chest (rifle) or right hip (pistol), grip: draw | Q |
| Left grip on the fore-grip: two-handed aim | – |
| A: drop the magazine · left grip at the left belt pouch: take one · push it into the mag well | R (whole reload) |
| B: bolt release (after a new magazine on an empty gun) · left grip on the charging handle / slide and pull back: rack | – |
| Right stick click: semi / full auto (rifle starts on semi) | V |
| Left stick click while moving: sprint burst (JCVD; meter on the wrist, refills when you stop) | Shift |
| Trigger of the hand without the gun (grip open): karate kick (close range, knocks back and stuns) | F |
| Empty hand, grip + trigger (a fist), swing it into a terrorist: punch. 3 punches drop one; 2 punches then a kick is a finishing combo. Try it on the dojo dummies | G |
| Jean-Claude Dam: empty hand's grip (no trigger) on a terrorist's chest: grab him as a human shield (his friends' shots hit him). Swing and let go to throw him into the others | H |
| Jean-Claude Dam: hold a hand up over your shoulder for 3 s to arm the DEATH PUNCH; the next punch kills outright (20 s cooldown) | J |
| Jean-Claude Dam: tap the left wrist button to play music and DANCE (move head and hands): heals you, but every terrorist hears it and comes looking. Tap again to stop | N (hold M to dance) |
| Every hero: when you pick him (grip his pedestal) a board in front of you lists his moves and how to do them; it's also on the terminal and the pause menu as YOUR HERO'S MOVES | |
| Neo only: hold B (right controller) to fly (about 5 s, refills on the ground): fly where you look with the move stick, hover without it | hold Space |
| Rambo only: the knife instead of the pistol (draw it from the hip): drive the blade into a terrorist, one stab kills, silently | G or click with the knife out |
| Predator only (no guns): tap a wrist with the other hand to cloak for 10 s (recharges in 20 s; a dart or a slash drops it), hold both grips for the shoulder cannon's red dot (where you look) and pull a trigger to fire a dart, make a fist and swing to slash (one hit kills). Shot, he bleeds about 2 HP a second until he kills (+35 HP) | C cloak, click dart, G slash |
| Pick your hero: in the dojo's hero wing, grip a hero on his pedestal (any grip, even on your own or a locked hero, lights the black screen on the wall beside him: his ability film first if he has one (`HERO_FILMS` in game.js, `static/media/heroes/`; grip again to skip), then his moves; walk 3 m away and it goes black. The first time a mission win unlocks a hero, his film also plays full view after the mission, before the end menu) | E (standing at his pedestal) |
| Left A: weapon light (the lens lights up) | T |
| A green marker and label show what your hand will grab; the red dot shows through the sight when you aim down it | |
| Grip next to a charge (3 s) or a hostage (1.5 s); grip on a downed teammate (2 s) revives | hold F |
| Left menu button: pause | Esc / P |


**Play as an enemy (invaders, 21 Dec):** LOBBY > PLAY AS AN ENEMY drops you into a stranger's mission in progress inside one of the
terrorists (as Ramon's body with his machine gun), up to 2 invaders a mission on top of the 3 heroes; free players can invade any map.
The host's mission (`mission.js` INVADE) drives the terrorist from your moves (`ep`) and decides your shots (`ef`), so no cheating
past walls or speed; you can't touch hostages or bombs; downed, you come back in another terrorist out of the heroes' sight after
3 s; the end screen shows your score. Hosts can turn it off: SETTINGS > ALLOW INVADERS. On for
everyone since 22 Dec (`INVADE_ON` in game.js; `false` turns it off again).

**Feedback:** FEEDBACK & IDEAS (main menu, pause menu, end of a mission) posts to the game's Discord staff channel through `/api/feedback` on the Worker, which needs the secret `DISCORD_FEEDBACK_WEBHOOK` (a Discord webhook URL; without it the game says feedback isn't on yet). 3 messages per 10 minutes and 12 a day per address.

## Set up (once, on Jordans_LeGO)

1. Install the **Wonderland Editor** (wonderlandengine.com, free account) and clone this repo (GitHub Desktop).
2. Open `NinetiesActionHero.wlp` in the editor. It installs the npm packages itself. If it offers to upgrade the
   project to your editor version, say yes.
3. Check **Project Settings**: *Runtime > Enable Runtime glTF* is on, and under *WebXR* the optional feature
   `local-floor` is ticked (both are set in the .wlp; the editor may reset them when it upgrades the project).
4. **Play** in the editor previews it in your desktop browser.
5. Commit and push your changes. Publishing happens in the cloud (below); packaging locally is only for previewing.

## Hosting on Cloudflare (Worker, not Pages)

`wrangler.toml` serves `./deploy` as static assets and runs `worker/index.js`, which:
- adds the web-app manifest and service worker to `index.html` (install as an app, also on Quest),
- runs the co-op rooms at `/ws/<CODE>` in a Durable Object (`Room`, max 3 players, the first player in is host).

Publishing is automatic: every push to `main` runs `.github/workflows/deploy.yml` on GitHub Actions:
1. `npm test` (a failing test stops the deploy),
2. the Wonderland Editor 1.6.1 Docker image packages the project headless (under `xvfb-run`: even windowless it needs a
   display, else it crashes at start),
3. Wrangler deploys the Worker and `deploy/` to Cloudflare (Cloudflare's own Git connection is removed, so this is the only deploy path).

Repository secrets: `WLE_CREDENTIALS` (a Wonderland API-Token from the account page; current one expires 2027-06-01) and
`CLOUDFLARE_API_TOKEN` ("Edit Cloudflare Workers" template; current one expires 2027-12-03). Renew them before they
expire or deploys fail. Run it by hand from the Actions tab (*Package and deploy > Run workflow*).

## Co-op

Menu > **CO-OP: HOST A ROOM** shows a 4-letter code; friends pick **JOIN A ROOM** and type it on the keypad.
The host starts the mission and runs the terrorists, charges, hostages and timer; everyone sends their head and
hands 15 times a second, so teammates see each other's arms and guns. Hits on terrorists go to the host.

## Code

```
NinetiesActionHero.wlp   the scene: Player rig (eyes, hands, desktop camera), Sun, and one object with nah-game
js/components/nah-game.js  the only component; starts js/game/game.js
js/game/
  game.js        the game: levels, player, weapons, objectives, UI, co-op
  mission.js     terrorist AI, charges, hostages, timer, win/lose (host only); the dojo drill
  world.js       collision: the dam's height field + boxes; rays for bullets and sight lines
  levels/        dojo.js, dam.js (+ dam_layout.js: buildings, doorways), jungle.js (+ jungle_layout.js, generated): layouts, interiors, cover, spawns, random objective slots
  weapons.js hits.js math.js geo.js net.js
  wle/           engine side: gfx (meshes, materials, canvas textures), chars (posing the rigged models),
                 ui (Matrix terminal, wrist display, banners), input (WebXR + desktop), audio
worker/index.js  Cloudflare Worker + Room Durable Object
static/          copied into deploy/: assets (models, dam terrain + height field, sounds), manifest, sw.js, icons
tools/           asset builders (Python): dam_make.py, dam_build.py, hero_restyle.py, rig_glb.py, slim_static.py, double_side.py, clear_sight.py, qem.c
test/            Node tests: npm test (logic on the real dam, the full game on a mock engine, VR input paths)
```

## Rebuilding assets

```
gcc -O2 -o /tmp/qem tools/qem.c -lm
python3 tools/dam_make.py /tmp/dam_src.glb      # the dam map, made from scratch on js/game/levels/dam_layout.js
python3 tools/dam_build.py /tmp/dam_src.glb static/assets/dam.glb static/assets/dam_height.bin   # doorways, breaches, walkable height field
python3 tools/rig_build.py <id> model.glb joints.json static/assets/models/hero_<id>.glb   # the hero from the joints placed in the headset (/api/rigs)
python3 tools/jungle_make.py forest_map_low_poly_off_road_jungle.glb   # the jungle base: jungle.glb, jungle_height.bin, levels/jungle_layout.js
python3 tools/gp_trees.py <You Can't Hide>/public/models/grandprix/spa.blx static/assets/models/trees.glb   # the pines (dam_make.py writes their spots)
python3 tools/pistol9.py <You Can't Hide>/public/models/pistol/pistol9.blx static/assets/models/pistol.glb   # the sidearm (prints its points for chars.js)
python3 tools/mg_extract.py terminatorlewis-dieselgun.glb static/assets/models/mg.glb   # Rambo's machine gun (prints its points for chars.js MG)
JOINTS_FILE=imports/neo_joints.json python3 tools/neo_rig.py neo_pintura.glb static/assets/models/hero.glb /tmp/neo_rigged.glb && python3 tools/hero_pack.py /tmp/neo_rigged.glb static/assets/models/neo.glb   # Neo
python3 tools/slim_textures.py in.glb out.glb 512   # colour textures only, capped: everything shares Wonderland's 16384 px texture atlas (268 Mtexel)
python3 tools/auto_rig.py <id> <model>.glb static/assets/models/hero.glb /tmp/r.glb && python3 tools/hero_pack.py /tmp/r.glb static/assets/models/hero_<id>.glb 24000 1024 [nolock]   # the other heroes: one texture, seams locked
python3 tools/auto_rig.py blade mcu_blade_coat_no_sunglasses.glb static/assets/models/hero.glb /tmp/r.glb && python3 tools/hero_pack.py /tmp/r.glb static/assets/models/hero_blade.glb 70000 1024 seam && python3 tools/hero_pack.py /tmp/r.glb static/assets/models/lo/hero_blade.glb 15000 512 weld   # West Pipes (a scan-style atlas: seams held / welded)
# Mixamo instead (its own finger joints and weights): tools/mixamo_export.py static/assets/models/hero_<id>.glb <id>.zip, upload to Mixamo's auto-rigger
# (Standard Skeleton 65), download Collada With Skin T-pose, then (bump MODEL_REV for the rig in js/game/hands.js):
python3 tools/dae_import.py <id>.dae textures/<id>.png /tmp/r.glb && python3 tools/hero_pack.py /tmp/r.glb static/assets/models/hero_<id>.glb 60000 1024 && python3 tools/hero_pack.py /tmp/r.glb static/assets/models/lo/hero_<id>.glb 10000 512   # John Mcellans, Ramon, Ethan Prey, the Predator, Neo, Castor Trays
python3 tools/fbx_import.py <id>.fbx /tmp/r.glb && python3 tools/add_headband.py /tmp/r.glb /tmp/rb.glb 0.5,0.05,0.04 0.036 && python3 tools/hero_pack.py /tmp/rb.glb static/assets/models/hero_jcdam.glb 60000 1024   # Jean-Claude Dam: Mixamo's FBX download (binary FBX, no Blender needed), the headband fitted to his hairline; mid/ and lo/ as below
python3 tools/fbx_import.py policebot.fbx /tmp/r.glb   # Policebot: then his sharp 2048 px texture back in, and hero_pack: full 70000 1024 seam, mid 45000 512 seam, lo 25000 512 weld (fewer, or without seam, collapses his helmet); last, tools/metal_finish.py: full and mid, then the light copy with the full one beside it (steel reflections, normals turned)
python3 tools/raptor_make.py the_raptor.glb /tmp/raptor.glb && python3 tools/hero_pack.py /tmp/raptor.glb static/assets/models/hero_raptor.glb 33238 1024   # The Rapture: his own skeleton and clips (js/game/wle/raptor.js; his twin: js/game/twin.js); poses: tools/raptor_pose.mjs
python3 tools/cave_make.py a_hidden_cave_diorama_low_poly_semi_realistic.glb forest_map_low_poly_off_road_jungle.glb && node tools/map_preview.mjs && python3 tools/texel_table.py   # the PvP cave arena (js/game/levels/cave.js; its 16-hero frame test: game.js arena*, js/game/crowd.js)
# body animation clips (Mixamo Pro Rifle Pack, Collada; each clip zipped or not, plus its character .dae for the rest pose):
python3 tools/anim_bake.py <clips folder> <clips folder>/Rocketbox.dae static/assets/anim/rifle.json
# a single Mixamo clip (Collada, With Skin, 30 fps; e.g. the downed crawl): baked against its own T-pose, then added to rifle.json
mkdir -p /tmp/c && cp Crawling.dae /tmp/c/crawling.dae && REST=bind python3 tools/anim_bake.py /tmp/c Crawling.dae /tmp/c.json && python3 tools/anim_merge.py /tmp/c.json static/assets/anim/rifle.json
# the city (Mission 03): Quaternius's Downtown City MegaKit (Standard), unzipped
python3 tools/cars_lo.py 600   # the far cars (all levels; the city bakes them into its map)
VOX=40 python3 tools/prop_lo.py static/assets/models/rifle_lo.glb static/assets/models/rifle_far.glb   # the terrorists' far rifle (voxels)
python3 tools/hero_pack.py static/assets/models/gunman.glb static/assets/models/lo/gunman.glb 3000 512 seam   # the light gunman
python3 tools/city_make.py "<kit>/Exports/glTF (Godot)" "<kit>/Textures" <breachline>/assets-src/club-kit.glb && node tools/map_preview.mjs   # (stage 3 set pieces: tools/city_sets.py)
# the prison (Mission 04): the Sketchfab model's glb, then the prisoners (orange copies of the terrorists)
python3 tools/prison_make.py panopticon_a_round_prison.glb && python3 tools/prisoner_make.py && node tools/map_preview.mjs
# Future City (Mission 05): the Sketchfab model's glb (golukumar's "Future City")
python3 tools/futurecity_make.py future_city.glb && python3 tools/texel_table.py && node tools/map_preview.mjs
python3 tools/fcar_make.py whaler_future_cars_pack.glb   # its hover cars (Smileyhisart, CC BY 4.0)
# the future battlefield (Mission 06): the Battlefield Pack's glb (Blenderust, CC BY 4.0)
python3 tools/battlefield_make.py battlefield_pack.glb && python3 tools/texel_table.py && node tools/map_preview.mjs
python3 tools/bomb_import.py bomb.glb static/assets/models/bomb.glb   # the bomb (heedongq, CC BY 4.0)
python3 tools/lift_import.py <breachline>/public/models/lift/elevator.glb static/assets/models/lift.glb   # the tower's lifts (ART_LOLL, CC BY 4.0)
# the city's hostages, You Can't Hide's public/models/civ/<model>.glb (quest-store branch): rigged and packed
for m in civ_m1 ...; do python3 tools/auto_rig.py civ <model>.glb static/assets/models/hero.glb /tmp/r.glb && python3 tools/hero_pack.py /tmp/r.glb static/assets/models/$m.glb 9000 512 seam && python3 tools/hero_pack.py /tmp/r.glb static/assets/models/lo/$m.glb 2500 256 seam; done
python3 tools/obf_audio.py in.mp3 static/assets/sfx/<name>.blx   # Pixabay clips (hostage voices, club music)
python3 tools/prop_import.py blades_daywalker_sword.glb static/assets/models/sword.glb imports/sword_import.json   # (the SMG: prop_import to /tmp/s.glb, then LOCK=1 python3 tools/slim_static.py /tmp/s.glb static/assets/models/smg.glb 1.0 64)   # West Pipes' sword (imports/smg_import.json for the SMG)
python3 tools/blend_shoulders.py static/assets/models/hero_<id>.glb && python3 tools/fix_hand_weights.py static/assets/models/hero_<id>.glb   # then: no gaps at the shoulders, no arm weight in the fingers
python3 tools/double_side.py m4.glb /tmp/r.glb && python3 tools/double_side.py pistol.glb /tmp/p.glb   # full-detail guns, then clear_sight.py below
python3 tools/hero_restyle.py swat_remaster.glb /tmp/hero_full.glb && python3 tools/rig_glb.py /tmp/hero_full.glb static/assets/models/hero.glb 1.0 1024
# after double_side.py on the guns: take the glass out of the red-dot sights (Wonderland draws it solid and it hid the dot)
python3 tools/clear_sight.py /tmp/r.glb static/assets/models/rifle.glb 0.0085 0 0.055 -0.16 -0.02 0.02 0.158 0.199 -0.16 -0.055
python3 tools/clear_sight.py /tmp/p.glb static/assets/models/pistol.glb 0.0085 0 0.034 -0.026 -0.0075 0.0075 0.0562 0.0685 -0.03 0.03
```

Credits and licences: [CREDITS.md](CREDITS.md).

**Baked light** (for everyone; DEV > BAKED LIGHT switches it off on one headset). The dojo: `bash tools/bake_dojo.sh` traces it (tools/bake.c, 5 minutes) into `static/assets/dojo_light.bin`, read by js/game/bake.js; run it after any change to js/game/levels/dojo.js, or the game falls back to the live lamps and `npm test` says so. The PvP prison is its own building: `python3 tools/prison_make.py <model> --pvp`, `node tools/pvp_points.mjs prison`, `python3 tools/bake_map.py prisonpvp`, `node tools/map_preview.mjs`, `python3 tools/texel_table.py`. After building the prison, `python3 tools/prison_holes.py` counts see-through gaps. The maps: `python3 tools/bake_map.py [map]` (tools/bake_map.c, 15 minutes for all) writes a colour on every point of the map's .glb; run it on a freshly built map, then `python3 tools/texel_table.py`. The game swaps those pieces to the "Baked Lit" pipelines (game.js bakeMats). `tools/engine_check.mjs` (GitHub Actions, before every deploy) loads the packaged build in Chrome with the real engine and checks that baked light draws: a build that fails is not deployed.

## Pedestal detail (DEV > PEDESTALS)
The dojo's hero pedestals show a light copy (10k triangles, 512 px, `models/lo/`) and, near you, a detailed one: MID (30k triangles,
512 px, `models/mid/`: the same texture cost as the light one), FULL (the played model, 1024 px: about 1 M texels each, kept in the
shared texture atlas until the game restarts) or none. Also how many at once and how near. The page shows the texture atlas in use
(`static/assets/texels.json`, made by `python3 tools/texel_table.py`; run it after changing models). Build the mid copies with
`python3 tools/hero_pack.py static/assets/models/<hero>.glb static/assets/models/mid/<hero>.glb 30000 512 seam`.

## Quest app (APK)
The store app is a thin Meta Bubblewrap wrapper (Trusted Web Activity) that opens this site in immersive VR, so game updates
need no new APK. `android/twa-manifest.json` holds the app settings (package com.jordanbreccia.ninetiesactionhero, Meta App ID,
app name "Danger Back: Never Look Back", launcher name "Danger Back", key fingerprint); GitHub Actions > **Quest APK** builds and signs it with the release key from
the ANDROID_KEYSTORE_BASE64 / ANDROID_KEYSTORE_PASSWORD secrets. Rebuild only when the manifest changes, and bump appVersionCode and
appVersion first. The Worker serves `/.well-known/assetlinks.json` with the same package and fingerprint: without it the app opens
in a browser tab instead of VR. Losing the release key means the store app can never be updated.

## Opening film
Since 30 Dec it plays once, after a new player's first mission (back in the dojo), not at launch; CREDITS > WATCH THE OPENING FILM shows it again. How the game starts now (what loads before the menu and what follows): `loadRest`, `needModels` in js/game/game.js. Anonymous play counts: js/game/steps.js, read on `/steps.html` with the DEV PIN.

`static/media/intro_game.mp4` (Jordan's Firefly cut, 37 s + the last frame held 2.5 s under the title card tools/intro_title.png, faded in at 35.6 s; re-encoded to 720p H.264 ~2.9 Mbit/s with fast start) plays once per
launch in the headset, before the dojo (game.js `introPrep` / `introTick`). It's downloaded whole and played from memory, and only
starts once the dojo, every hero and the film are loaded (+1 s), with nothing else running while it plays. The screen is fixed in the
room (a dark box hides the dojo); any trigger skips it after its first second. Replace the file to change the film (keep it under
25 MiB, a Worker asset's limit). /media/ bypasses the service worker.

Mission films (`MISSION_FILMS` in game.js) play the same way, the first time each mission is loaded in a launch: held (LOADING) until the map
is in, the mission waiting while it plays, you arriving when it ends. `static/media/mission_jungle.mp4`, `mission_dam.mp4`, `mission_city.mp4`, `mission_prison.mp4`, `mission_futurecity.mp4`, `mission_battlefield.mp4`: Jordan's Firefly cuts
(10 s each, 720p 24 fps); `static/media/ending.mp4` (`ENDING_FILM`: the crew walking away, 10 s, then the teaser of two new heroes in silhouette, 8 s, one file) plays once a launch when the Battlefield is won, before its end menu. Re-encoded: `ffmpeg -i in.mp4 -c:v libx264 -profile:v high -crf 20 -maxrate 4M -bufsize 8M -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart static/media/mission_<id>.mp4`.

## Who gets the game
The game page (`/`) is for the Quest app only. Anyone else opening the address gets `static/splash.html`: the title, a still from
the intro film and a "Get it on the Meta Horizon Store" button. The app opens `/?app=1` (twa-manifest `startUrl`), which sets a
year-long `nah_app` cookie; a TWA's `android-app://` referrer also counts, and the splash page forwards itself to the game inside the
Quest app. To play in a browser while developing, open `/?app=1` once. Everything else (assets, APIs, rooms, upload.html) is open.

**PvP (everyone, 30 Dec; the free game plays the Cave with its three heroes, other maps come with the full game):** main menu > PVP: PLAY NOW joins or opens a match of 16, bots in the empty places, starts by itself on any map and moves to the next one every round (with a free player in, it stays on the Cave); CUSTOM MATCH (by its code only) lets its host pick 2 to 16 players, bots or none, map and mode (1 Jan), on the cave map, the Jungle Base or the middle of the Future Battlefield (the host picks: `js/game/levels/pvpmaps.js`), teams (take and hold areas A, B, C: `node tools/pvp_zones.mjs`; at 0 health you go down and a teammate can revive you) or free for all, bots. `worker/match.js` (one Durable Object `PvpRoom` a match, binding `PVP`, `/ws/pvp/<CODE>`) runs `js/game/pvpmatch.js` 15 times a second: it judges every hit, keeps health and scores and plays the bots; `js/game/pvp.js` is the headset's side. Needs the ticket `/api/dev` gives for the right PIN. Tests: `test/pvp.test.mjs`, `test/pvpgame.test.mjs`.

## Free game + full-game add-on
The store app is free: the dojo, The Jungle Base and Ramon / John McEllans / Ethan Prey (progress.js `FREE_MAPS`, `START_HEROES`).
The durable add-on `full_game` ("Full Game: The Whole Crew", US$14.99) opens the rest; the progression order still applies on top.
`js/game/unlock.js` asks Meta at launch (Digital Goods API `listPurchases`), opens Meta's purchase dialog (PaymentRequest) from
MENU > UNLOCK THE FULL GAME, and has RESTORE PURCHASE
(connects to the store again). Only Meta's answer unlocks it; the last answer stands while Meta can't be reached. Outside the store app (a browser) only the free part plays unless DEV >
UNLOCK EVERYTHING is on. In co-op, a guest without the full game leaves the room when the host starts a full-game mission.

## Sending big videos (trailer footage)
Open `/footage.html` (headset browser, phone or computer), enter the uploader PIN, pick the videos. They go to the R2 bucket
`nah-models` under `footage/` in 25 MB pieces. Push anything to the branch `footage-pull` and the *Footage to GitHub* workflow copies
them onto the branch `footage` (90 MB pieces; join with `cat name.part* > name`).
