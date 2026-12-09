# The texture size (texels: width x height, summed) of every model and map under static/assets, for the game's TEXTURE ATLAS readout
# (the dev menu's PEDESTALS page): every texture in the game shares one 8192 px atlas (67 M texels) and is never freed.
#   python3 tools/texel_table.py  ->  static/assets/texels.json
import json, struct, glob, io, os
from PIL import Image
out = {}
for f in sorted(glob.glob('static/assets/**/*.glb', recursive=True)):
    b = open(f, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); B = b[20 + jl + 8:]; t = 0
    for im in J.get('images', []):
        v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); w, h = Image.open(io.BytesIO(B[o:o + v['byteLength']])).size; t += w * h
    out[os.path.relpath(f, 'static')] = t
json.dump(out, open('static/assets/texels.json', 'w'), separators=(',', ':'), sort_keys=True)
print(len(out), 'models,', round(sum(out.values()) / 1e6, 1), 'M texels in all')
