# What every model and map under static/assets costs in the texture atlas, for the game's TEXTURE ATLAS readout (DEV > PEDESTALS)
# and npm test's budget check (test/maps.test.mjs). Every texture in the game shares one atlas: 16384 px since 13 Dec (was 8192), stored as 4096 px
# layers in 64 px tiles (the runtime's own log). Each image takes its size plus a 1 px border all round, rounded up to whole tiles
# (a 256 px image costs 320 x 320), so this counts that, not the bare width x height. Checked against the real runtime: Downtown's
# 43 images, 7.3 M bare, come to 9.4 M here and measured ~10.3 M (the rest: packing), so budgets keep 10% spare.
# A map's textures are freed when you leave it (game.js dropMap); heroes, guns and terrorists stay.
#   python3 tools/texel_table.py  ->  static/assets/texels.json
import json, struct, glob, io, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from PIL import Image
out = {}
for f in sorted(glob.glob('static/assets/**/*.glb', recursive=True)):
    b = open(f, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); B = b[20 + jl + 8:]; t = 0
    for im in J.get('images', []):
        v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); w, h = Image.open(io.BytesIO(B[o:o + v['byteLength']])).size
        t += (-(-(w + 2) // 64) * 64) * (-(-(h + 2) // 64) * 64) if max(w, h) < 4096 else w * h   # whole 64 px tiles with the border (4096 px images go in bare)
    out[os.path.relpath(f, 'static')] = t
json.dump(out, open('static/assets/texels.json', 'w'), separators=(',', ':'), sort_keys=True)
print(len(out), 'models,', round(sum(out.values()) / 1e6, 1), 'M atlas texels in all')
