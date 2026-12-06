# Make materials of a .glb opaque (alphaMode BLEND/MASK -> default). This project's pipelines draw no see-through
# materials: an imported BLEND material comes out flat white (the rifle's holographic sight). Rewrites the JSON chunk only.
# usage: python3 tools/opaque.py model.glb <material index> [...]
import sys, json, struct
p, idx = sys.argv[1], [int(a) for a in sys.argv[2:]]
d = open(p, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); rest = d[20 + L:]
for i in idx: j['materials'][i].pop('alphaMode', None); j['materials'][i].pop('alphaCutoff', None)
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest
open(p, 'wb').write(out); print('opaque', p, idx)
