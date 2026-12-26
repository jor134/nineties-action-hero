# Adding maps to Nineties Action Hero: getting started

You don't need to code. You tell your Claude your ideas; it asks you questions step by step, shows you pictures as it builds, and
puts the map in the game.

## One-time setup
1. **GitHub:** make a free GitHub account if you don't have one and send Jordan your username. He adds you to the project
   (github.com/jor134/nineties-action-hero > Settings > Collaborators). Accept the invite email.
2. **Claude:** open **Claude Code** on the web (claude.ai/code), sign in to GitHub when it asks, and choose the repository
   `jor134/nineties-action-hero`.
3. **The headset:** play the live game at https://nineties-action-hero.jor134.workers.dev. Maps you're building show up under
   the code only (`dev: true`, not in MISSIONS) until you say they're ready.

## Start a map
Paste this as your first message to Claude Code (change the idea):

> Read CLAUDE.md and docs/MAKING_MAPS.md. I want to make a new map for the game. I've never built a game or a map and I don't code,
> so walk me through it step by step, ask me questions at each stage and show me pictures. My idea: *a prison break on an island
> fortress, like The Rock.*

## Things to know
- **Downloading models:** if you pick a free model pack (Sketchfab, Quaternius...), you download it and give it to Claude; it can't
  sign in to those sites. Free packs must be CC0 or CC BY (not "NonCommercial"): Claude will check.
- **What you see:** pictures from above and from a player's eye height after each step. Ask for changes any time.
- **Going live:** when you want to play it in the headset, tell Claude to put it in the game. It only goes live if the game's
  checks pass, and only under DEV until you say it's ready for everyone.
- Your Claude can't change the other maps or the heroes; if your idea needs something new in the game itself, it will say so and
  you check with Jordan.
