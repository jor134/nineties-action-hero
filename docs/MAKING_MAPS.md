# Making a map (a new mission) for Nineties Action Hero

This guide is for **Claude**, working with someone who has ideas but has never built a game or written code (Jordan's friend, or
Jordan himself). Read `CLAUDE.md` first: its Wonderland gotchas and texture atlas rules apply to every map.

## How to work with them

- **They direct, you build.** They give ideas; you turn them into the map. Never ask them to write or read code. Don't explain code
  or file formats unless they ask.
- **Ask before you build, in stages.** At each stage below, ask that stage's questions (the question tool with clear options where
  you have it, one short round at a time), then **wait for the answers**. Offer a recommended option and say why in a line. Never ask
  more than four questions at once; if a stage needs more, split it.
- **Show, don't describe.** After every build step send pictures: a top-down plan, then views from a player's eye height (1.7 m).
  Use `tools/glb_render.py` (a "top" camera for plans, eye-level cameras for views) and `tools/level_render.py`.
- **Answer first, then the detail.** Be blunt about problems: if an idea won't work in VR, will blow the texture budget, or will be
  boring to play, say so and offer a better version.
- **Test before you say it works.** Never report a fix or a finished step without running the checks.
- **Assume they've never seen how a level is made.** At the start, explain the stages in plain words (below), and at each stage say
  in a sentence what you're about to do and what they'll get to look at.

## The stages

Tell them up front: *"We'll go in 7 steps: the idea, a plan on paper, the models, building the map, the mission, testing, and
putting it in the game. You'll see pictures after each step and can change anything."*

### 1. The idea (questions only, nothing built)
Ask, in up to two rounds:
- What movie or 90s action moment is it inspired by? Where is it (a prison, a ship, an airport, a casino...)? Day, night, or both?
- What do the heroes have to do? Offer the objective types the game already runs (see "Objectives" below): defuse charges, free
  hostages, plant C4 on targets, cut a bomb's wire, take down a boss, reach the helicopter. Pick 2-3; more is usually worse.
- How long should it take: 15, 25 or 35 minutes? (The existing maps: Dam 25, Jungle 25, Downtown 35.)
- The 3-4 big moments ("set pieces") they want: a shootout in a lobby, a sneak through vents, a standoff on a roof...
- Any hero-specific route? (John Mcellans crawls through vents only he fits; Ethan Prey disguises; the Predator cloaks.)

Then write it back as a short brief (5-8 lines) and ask them to confirm it.

### 2. The plan on paper
Draw a top-down plan as a picture (PIL is fine): the route from the start to the landing zone, the named areas, where the objectives
can appear (several slots each: the game picks some at random every run, for replay), the start and the LZ, roughly where the
terrorists are. Scale bar in metres. Keep it **linear**: a clear way through with side rooms, not a maze. Typical size: a route of
200-400 m. Ask them to mark changes.

### 3. The models (where the map's look comes from)
Ask which they prefer:
- **A free asset kit** (Quaternius, Kenney, Sketchfab...). Downtown uses Quaternius's "Downtown City MegaKit" (CC0); the Jungle uses
  a Sketchfab map's textures and a few models. **Licences:** CC0 or CC BY only (CC BY must be credited in `CREDITS.md`). Never
  "NonCommercial" (NC) or "NoDerivatives" (ND): the game is going on the Meta store. If a licence is anything else, ask Jordan.
  **They download it themselves** (you can't sign in to those sites) and send you the file: attach it in the chat, or for a single
  .glb use the game's uploader (`/upload.html` on the live site, the PIN is Jordan's: ask him), then `gh workflow run
  pull-models.yml` and `git pull` brings it into `imports/`.
- **Built in code by you**, like the Jungle's huts and the Downtown tower: boxes, walls, stairs, windows, simple props, textured
  from a kit or plain colours.
Most maps mix the two: a kit for the look, your own walls and floors laid out on the plan.

**The texture budget is the hard limit.** Every texture in the game shares one texture atlas: 268 M texels since 13 Dec 2026
(16384 px; it was 67 M). A map's textures are freed when players leave it, so only one map is in the atlas at a time, beside the
heroes, guns, terrorists and signs (about 52 M, always loaded). That leaves room for ~190 M per map, but **aim for 40 M or
less**: every texel is also download time and headset memory, and if the bigger atlas makes headsets crash Jordan may set it
back to 67 M, where only ~19 M per map fits (the Dam uses 13.9 M, Downtown 13.5 M, the Jungle 4.6 M). Run
`python3 tools/texel_table.py` before and after adding anything (it counts the atlas's real cost, padding included) and tell
them the map's total; `npm test` fails a map that doesn't fit. Colour textures only (`tools/slim_textures.py`); many small
textures cost more than they look (a 256 px image takes 320 x 320 in the atlas), so prefer a few 1024 px sheets.

### 4. Building the map
Write `tools/<id>_make.py`, a script that builds the map from the kit and your plan (copy the shape of `tools/jungle_make.py` and
`tools/city_make.py`). It writes:
- `static/assets/<id>.glb`: the map model (split into named chunks so the headset can cull what's behind you)
- `static/assets/<id>_height.bin`: the ground height field (same format as the others)
- `js/game/levels/<id>_layout.js`: generated colliders (walls, floors, stairs, cover) and named points for the level file

Rules: x east, z south, y up, metres. Walls need colliders or players walk through them. Doorways at least 1.2 m wide and 2.2 m
tall. Stairs as ramps of steps no higher than the world's step-up. Both faces of thin things (leaves, cloth). No alpha cut-outs.
First pass is a **grey box** (plain colours): send eye-level pictures, get their OK on the spaces, then texture it.

### 5. The mission (the level file)
Write `js/game/levels/<id>.js`, exporting the level's data (`<ID>`) and its `build<Id>(world, seed)` function. Copy
`levels/jungle.js` (the simplest full mission) or `levels/city.js` (bombs, a boss, vents, lifts, night). Then **register it** in
`js/game/levels/index.js` with one line, with `dev: true` while it's being built (it then shows in the headset only under
not in MISSIONS; try it in the browser: `NAH.enterMission(1, '<id>')`). Run `node tools/map_preview.mjs` to make the mission menu's map picture.

The main fields (look at the three existing levels for every option):

| Field | What it is |
| --- | --- |
| `id`, `title`, `time`, `brief` | key (same as in index.js), menu title ("MISSION 04: ..."), seconds on the clock, the one-line brief |
| `terrain`, `height`, `bld`, `props` | the map model, its height field, optional buildings model, extra models placed by the level |
| `sky`, `fog`, `sun`, `night` | look by day; `night` (optional) lets the host pick night |
| `start`, `startYaw`, `lz` | three player start spots (co-op is 3 players), which way they face, the helicopter landing zone |
| `enemies` | terrorists: `{ pos: [x, z] or [x, z, y], yaw, model: 'gunman' or 'thug', patrol: [...], reserve }` |
| `hostageSlots`, `hostageCount` | where hostages can kneel (each with a `node` on the ways), how many each run |
| `ways` | named points and the links between them: freed hostages walk these to the `LZ` node |
| `chargeSlots`/`chargeCount`, `targets`, `bombSlots` | objectives: charges to defuse (Dam), C4 targets to plant (Jungle), bombs with wires (Downtown) |
| `links` | vents, ladders, lift rides: a move from a to b, optionally `crawl` (John Mcellans only) |
| `backup`, `sight`, `timeoutAny` | backup squad timing, how far terrorists see, whether running out of time fails the mission |
| `areas`, `route` | labels and the way through, drawn on the mission menu's map |
| `winMsg`, `winLossMsg`, `timeoutMsg`, `chargeWord` | the words on the screen |

`build` adds the colliders to the world, picks this run's objectives and hostages from the slots with the seed, places a guard by
each hostage, and returns `{ def, start, startYaw, floorY, cars }` (see `buildJungle`).

Balance: the existing maps have 30-45 terrorists over 25-35 minutes, in groups of 2-4 with some on patrol. Put cover where the
fights are. Objectives must be reachable by every hero (not only the one who crawls).

### 6. Testing
- `npm test` must pass (it ends with `ok` five times). `test/maps.test.mjs` checks every registered map automatically: files exist,
  it builds on several seeds, starts and the LZ are on open ground, every hostage has a way out, the mission runs two minutes
  without an error, the texture atlas fits.
- Write the map's own test, `test/<id>.test.mjs`, like `test/jungle.test.mjs`: walk the whole route on foot from the start to the
  LZ, reach every objective slot and every hostage slot, run the mission through to a win. Add it to `npm test` in `package.json`.
- Pictures again: eye-level views of each area, sent to them.

### 7. Putting it in the game
- Work on a branch: `git checkout -b map/<id>`. Commit small, push often. Opening a pull request runs the tests on GitHub (nothing
  goes live).
- When they want to try it in the headset, merge to `main` (they may do that themselves). Every push to `main` goes live within a
  few minutes, so the tests must pass first: a failing test stops the deploy. With `dev: true` it appears only under DEV > MAP IN
  PROGRESS, so players don't see a half-built map.
- When they're happy, remove `dev: true` and it appears in MISSIONS for everyone.
- Credit every asset in `CREDITS.md` and describe the mission in `README.md` (with its make command).
- Don't change other maps, `mission.js`, `game.js` or the heroes for a map. If the map needs a new kind of objective or a new
  mechanic, stop and ask: tell them it needs Jordan's OK, because it changes shared code he's also working on.

## Round buildings (the prison)
Colliders aren't only boxes: `world.addRing(c, r0, r1, y0, y1, gaps)` is a round wall or floor (an annulus, r0 0 for a disc) with
doorways (gaps: [start, width] radians), and `world.addObb(c, half, angle, y0, y1)` is a box turned in plan (radial walls, stairs that
run toward the middle). `tools/prison_make.py` writes them as `RINGS` and `OBBS` in its layout file; `levels/prison.js` adds them.
A boss's arena can be round too: `arena: { ring: { c, r0, r1 }, y0, y1, top }` (the knock-off edge is its outer circle).
A level's own people (the prison's orange prisoners) go in its `models` list: loaded with the map, freed with it.
