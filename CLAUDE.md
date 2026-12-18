# Nineties Action Hero: notes for Claude

Co-op VR shooter for Quest (1-3 players), Wonderland Engine 1.6, hosted on a Cloudflare Worker.
Two people work on this repo: Jordan (jor134) and his friend. Read README.md for controls and setup.
**Making a new map/mission?** Follow `docs/MAKING_MAPS.md`: it says how to work with someone who doesn't code (staged questions,
pictures at every step) and what a map needs. Maps are registered in `js/game/levels/index.js`; `test/maps.test.mjs` checks them all.

**Backlog:** `BACKLOG.md` lists what Jordan asked for or was offered but didn't go ahead with, and checks only he can do.
Add to it whenever something is deferred, skipped or left for him; remove items once done or dropped. When he says
"what's next", go through it with him.

## How the project is built
- The scene (`NinetiesActionHero.wlp`) is almost empty on purpose: Player rig, Sun, and one object with the
  `nah-game` component. Everything else (levels, characters, guns, UI, co-op) is built in code by `js/game/game.js`.
- Pure game logic, no engine imports (runs in Node tests): `mission.js` (AI, objectives), `world.js` (collision on the
  dam height field + boxes), `weapons.js`, `hits.js`, `net.js`, `math.js`, `geo.js`, `levels/*.js`.
- Engine side: `js/game/wle/` (gfx, chars posing, ui canvases, input, audio) and `js/components/nah-game.js`.
- Co-op: `worker/index.js` Durable Object `Room` relays messages; the earliest player is host and runs the mission.
- Assets in `static/assets/` are built by `tools/*.py` (see README); credits in CREDITS.md must stay current.

## Wonderland gotchas we already hit (don't reintroduce)
- Every material defaults to black fog at full density: `Game.tuneMaterials()` sets fog per level. New materials or
  newly instantiated models need it (call `tuneMaterials(this.fog)` or set `needTune`).
- Imported glTF materials have zero ambient light; `tuneMaterials` fixes that too.
- Canvas textures upload bottom row first: panel UVs are flipped in `ui.js`. Flat material colour defaults to black.
- The glTF importer rejects meshes with no primitives (the slimming tools now drop them).
- `Object3D.active` only affects that object's own components: use `setActive()` from `gfx.js` for subtrees.
- The dojo is indoors: sun shadows off, ceiling lights on.
- Every texture in the game shares ONE texture atlas (Project Settings, 16384 px = 268 Mtexel since 13 Dec 2026, was 8192 px = 67; Jordan's call, knowing
  it reserves about 4x the graphics memory - if the headset starts crashing, set it back to 8192 in NinetiesActionHero.wlp and
  js/game/game.js ATLAS_M, and make sure no map needs more than ~19 M texels). Overflow it and textures go
  missing everywhere, maps included (it happened with 71.8 Mtexel). New models: colour textures only (`tools/slim_textures.py`),
  heroes packed to one 1024 px texture (`tools/hero_pack.py`). Check the total before adding a model.
  The atlas is stored as four 4096 px layers in 64 px tiles: each image costs its size plus a border rounded up to whole tiles
  (`tools/texel_table.py` counts that; keep 10% spare for packing). A map's textures ARE freed when you leave it for the dojo or
  another map (`Texture.destroy()` gives the space back; `game.js dropMap`, measured on the real runtime), so the budget is
  everything always loaded (~42 M) plus one map (room for ~18 M); `test/maps.test.mjs` checks it. Other textures are not freed:
  anything rebuilt with a level (canvas panels: signs, name plates) must reuse its texture (`Panel` key in `ui.js`), or every
  visit adds more (the dojo's signs did: textures went missing after a few trips).

## Gun and hands: copy You Can't Hide, don't reinterpret it
The reference is the code in jor134/breachline (public/js/game.js placeGuns, public/js/actors.js poseSkin), not any write-up of it.
- Controller pose = grip-space POSITION + target-ray ROTATION (times a tilt setting, default 0). Never the grip space's rotation:
  on Quest it is pitched steeply up and the gun points at the sky (`input.js`; a VR test checks this).
- The gun sits at the gun hand's controller; two-handed it looks from there at the support controller minus 2 cm along "up".
- Every hand is drawn at its own controller (`Character.armYCH`), never snapped onto the gun. Our hero's arms are short, so they
  stretch up to 30%, recomputed each frame (never carry pose state between frames: it drifted badly before).
- Check visually with `tools/hand_pose.mjs` + `tools/hand_render.py` (skins the hero in a pose and renders it).

## Body animation (clips)
- Walking, running, sprinting, crouching, idle and deaths come from Mixamo's Pro Rifle Pack, baked by `tools/anim_bake.py` into
  `static/assets/anim/rifle.json` (plus Mixamo's "Crawling" for downed friends: `Character.downAnim`, game.js `downCrawl`) and played by `js/game/anim.js` + `Character.animate / dieAnim` (chars.js), retargeted by role so
  every rig takes them, legs only (terrorists, hostages, the sparring dummy, teammates, your own legs: their upper bodies stay upright, the clips leaned them back); deaths play whole. Feet are planted on the floor after the
  clip; arms are still placed by the hand solve wherever a hand holds something. Without the clip file the old gait (`walk`) runs.
- Deaths are picked by where the killing shot came from (`deathKind`, mission.js `hitEnemy`), with headshot versions.

## Hand settings
- `js/game/hands.js`: per-hero hand settings keyed by rig. `BAKED` is committed; the game also loads `/api/hands` (the
  Worker's `Store` Durable Object). The in-game hand editor, rig room and mesh editor were retired 11 Dec (Jordan: the Mixamo
  rigs made them unnecessary; they cost memory): hand fixes are made in code now. To bake: copy `/api/hands` `heroes` into `BAKED`.

## Rules for working together
- Pull before you start, commit small, push often.
- Only one person edits the scene in the Wonderland Editor at a time (the .wlp merges badly). Say so before you do.
- Publishing is automatic: every push to `main` runs `.github/workflows/deploy.yml` (tests, headless Wonderland Editor
  1.6.1 packages the project, Wrangler deploys the Worker). `deploy/` is generated and not in git; `.autosave/`, `cache/`
  and `.editor/` stay out too. A failing test stops the deploy. Anything pushed to `main` goes live, so test first.
- Settings changed in the editor (Project Settings, scene) only reach the live game once the `.wlp` is saved and pushed.
- If the editor version changes, update the image tag in the workflow to match.
- Split work by file where possible (e.g. one person on `levels/dam.js`, the other on `mission.js`).
- Before pushing: `npm test` (logic on the real dam data, full game on a mock engine, VR input paths) must print ok 5 times.
- The hero's display name is the `HERO` constant in `game.js` (rename before a store release).

## Hero cards
- Whenever a hero is added or changed (model, abilities, numbers), make his card and send it to Jordan:
  `python3 tools/hero_card.py <hero id> /tmp/card_<id>.png` (front, back and head renders + name, tagline, health, guns and
  every move from `heroMoves`, the dojo moves board's text).
  The moves every hero shares (punch/claws, kick, block, sprint/run, human shield) go on ONE line of the card, not a heading each - Jordan's rule (10 Dec).

## Uploaded models
- `/upload.html` (any device) uploads a .glb to the R2 bucket `nah-models` (binding MODELS) through `/api/models` (HANDS_PIN):
  friends send map models this way (docs/MAKING_MAPS.md). `gh workflow run pull-models.yml`, `git pull` brings them into `imports/`.
- The in-headset mesh editor and rig room are retired (11 Dec); new heroes are rigged offline (tools/auto_rig.py, Mixamo).
