# Some Sketchfab files wire a part's ID/mask map (flat blue/green blocks) into its colour slot. This repaints those materials' colour
# textures dark gunmetal, keeping the mask's light/dark pattern faintly as surface detail. Used for Policebot (21 Dec, materials 9
# "Plastic" and 11 "Plastic_material.146": his under-suit, gloves and torso band came out bright blue and green).
# usage: python3 tools/fix_mask_textures.py in.glb out.glb 9,11
import json, struct, io, sys
import numpy as np
from PIL import Image
src, dst, mats = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(',')]
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = bytearray(b[20 + n + 8:20 + n + 8 + struct.unpack('<I', b[20 + n:24 + n])[0]])
fix = {j['textures'][j['materials'][i]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'] for i in mats}
for s in sorted(fix):
    v = j['bufferViews'][j['images'][s]['bufferView']]; o = v.get('byteOffset', 0)
    a = np.asarray(Image.open(io.BytesIO(bytes(B[o:o + v['byteLength']]))).convert('L')).astype(np.float32) / 255
    g = (34 + 28 * (a - a.min()) / max(1e-3, a.max() - a.min())).astype(np.uint8); rgb = np.stack([g, g, (g * 1.08).clip(0, 255).astype(np.uint8)], -1)
    buf = io.BytesIO(); Image.fromarray(rgb).save(buf, 'PNG'); data = buf.getvalue()
    while len(B) % 4: B.append(0)
    off = len(B); B += data; j['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}); j['images'][s] = {'bufferView': len(j['bufferViews']) - 1, 'mimeType': 'image/png'}
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); js = json.dumps(j).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
print('fixed', dst, sorted(fix))
