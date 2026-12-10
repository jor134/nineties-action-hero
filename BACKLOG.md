# Backlog: asked for, not done yet

Things Jordan asked for or was offered that didn't go ahead yet, and checks only he can do. When he says "what's next", go through
this list (newest first within each section), then remove items as they're done or dropped. Keep it current every session.

## In progress
- **Hand-to-hand bosses and blocking** (asked 9 Dec), in 3 stages: (1) blocking for every hero (forearm across the face, no damage,
  that arm can't block for 5 s) + punches to block from terrorists up close, the sparring partner and friends in the ring;
  (2) boss fights hand-to-hand: guns vanish in his arena (Downtown roof, the Dam office), no guns for him, 600 HP + 300 per extra
  player; (3) Downtown: boss on the roof, parapet ~0.5 m, push him over, catch him: pull him up (captured) or let go (falls),
  both win; hold ~8 s and you go over too (lost).

## Waiting on Jordan (a check in the headset or a decision)
- **Neo's flight:** your body should rise with you, legs together hanging back, and land back into walking; a friend should
  see you up there. *(9 Dec)*
- **See-through glass, hand editor ghost hands, night light pools:** the see-through pipelines were never in a build until
  9 Dec; all three should now be see-through. *(9 Dec)*
- **Grab in the dojo:** the HOW TO FIGHT sign over the ring teaches the grab, but grabbing only works on terrorists in a mission,
  not on the sparring dummy. Offered: make the sparring dummy grabbable (shield / throw practice). *(9 Dec)*
- **Every hero can grab** (human shield, throw) and the HOW TO FIGHT sign hangs over the ring: check its height and size from
  inside the ring in the headset. *(9 Dec)*
- **Jean-Claude Dam earns his guns:** no guns until a death-punch kill (then a magazine each), 10 rifle rounds per death-punch
  kill after. Check it in the headset: is he too weak before the first death punch (20 s cool-down, 3 s to arm)? *(9 Dec)*
- **Texture freeing:** play the Dam, then Downtown, then the Jungle, then the Dam again in one session: every map's textures
  should be intact (before 9 Dec, a session playing every mission could overflow the atlas). *(9 Dec)*
- **Jean-Claude Dam's new moves, in the headset** *(9 Dec)*:
  - Death punch arming by accident (hand near the shoulder 3 s, e.g. adjusting the headset)? Fix offered: require a closed fist.
  - Dance healing too stingy or too easy? (head and hand speed thresholds are a guess)
  - Human shield too strong? (it soaks every shot from the front) Fix offered: some shots get past him.
- **Jean-Claude Dam's new model** *(9 Dec)*: re-tune his hands in the hand editor (new skeleton: old settings don't apply);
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
