#!/bin/bash
# bake the dojo's light again (after any change to js/game/levels/dojo.js; the test says so if you forget): about 5 minutes on 2 cores
set -e; cd "$(dirname "$0")/.."; T=$(mktemp -d)
gcc -O3 -march=native -ffast-math -fopenmp -o $T/bake tools/bake.c -lm
node tools/bake_export.mjs in $T/dojo.f32; RAYS=${RAYS:-300} $T/bake bake $T/dojo.f32 $T/body; node tools/bake_export.mjs out $T/body static/assets/dojo_light.bin
