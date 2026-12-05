# Pine trees for the maps, from You Can't Hide's Grand Prix circuit model ("Circuit de Spa-Francorchamps 1992 layout" by Dave Love,
# CC BY 4.0): its two pine cut-out textures, each drawn on three crossed cards (60 degrees apart) so it looks solid from every side.
# Writes static/assets/models/trees.glb: nodes 'pine1' and 'pine2', 1 m tall with the base at the origin (the game scales them),
# alpha-masked, double sided. Normals point out from the trunk so the cards light like a round crown, not like flat boards.
# usage: python3 tools/gp_trees.py <You Can't Hide checkout>/public/models/grandprix/spa.blx static/assets/models/trees.glb
import sys, io, json, struct, math
import numpy as np
from PIL import Image

src, out = sys.argv[1:3]
b = open(src, 'rb').read()
assert struct.unpack('>I', b[:4])[0] == 0x424C5831, 'not a BLX1 pack'
n = struct.unpack('<I', b[4:8])[0]; s = np.frombuffer(b, np.uint8, n, 8); key = np.empty(n, np.uint8); x = 0x9E3779B9
for i in range(n):   # the pack's xorshift key stream (You Can't Hide store/obf.js)
    x ^= (x << 13) & 0xFFFFFFFF; x ^= x >> 17; x ^= (x << 5) & 0xFFFFFFFF; key[i] = x & 0xFF
g = (s ^ key).tobytes()
jl = struct.unpack('<I', g[12:16])[0]; J = json.loads(g[20:20 + jl]); B = g[20 + jl + 8:]

def image_of(mat_name):
    m = next(m for m in J['materials'] if m['name'] == mat_name); t = J['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]
    im = J['images'][t['source']]; v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
    I = Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGBA')
    a = np.array(I); a[..., 3] = np.where(a[..., 3] > 127, 255, 0)   # hard edges for the mask
    rgb = a[..., :3].astype(np.float32); rgb[a[..., 3] == 0] = rgb[a[..., 3] > 0].mean(0)   # no bright fringe where it is cut
    a[..., :3] = rgb.astype(np.uint8); bio = io.BytesIO(); Image.fromarray(a).save(bio, 'PNG', optimize=True); return bio.getvalue(), I.size

blob = bytearray(); views, accs, meshes, nodes, mats, imgs, texs = [], [], [], [], [], [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def acc(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1

for k, name in enumerate(['pinepine011Mtl', 'pinepine021Mtl']):
    png, (w, h) = image_of(name); half = 0.5 * w / h   # card width from the picture's aspect, 1 m tall
    imgs.append({'bufferView': view(png), 'mimeType': 'image/png'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    mats.append({'name': 'pine%d' % (k + 1), 'alphaMode': 'MASK', 'alphaCutoff': 0.5, 'doubleSided': True,
                 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}})
    P, N, UV, I = [], [], [], []
    for c in range(3):
        a = c * math.pi / 3; dx, dz = math.cos(a) * half, math.sin(a) * half; base = len(P)
        for (px, py, pz, u, v) in ((-dx, 0, -dz, 0, 1), (dx, 0, dz, 1, 1), (dx, 1, dz, 1, 0), (-dx, 1, -dz, 0, 0)):
            P.append((px, py, pz)); UV.append((u, v)); r = math.hypot(px, pz) or 1; N.append((px / r * 0.8, 0.6, pz / r * 0.8))
        I += [base, base + 1, base + 2, base, base + 2, base + 3]
    P = np.array(P, np.float32); N = np.array(N, np.float32); N /= np.linalg.norm(N, axis=1, keepdims=True)
    prim = {'attributes': {'POSITION': acc(P, 'VEC3'), 'NORMAL': acc(N, 'VEC3'), 'TEXCOORD_0': acc(np.array(UV, np.float32), 'VEC2')},
            'indices': acc(np.array(I, np.uint16), 'SCALAR', 5123, 34963), 'material': len(mats) - 1}
    meshes.append({'name': 'pine%d' % (k + 1), 'primitives': [prim]}); nodes.append({'name': 'pine%d' % (k + 1), 'mesh': len(meshes) - 1})

G = {'asset': {'version': '2.0', 'generator': 'nah gp_trees.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes,
     'meshes': meshes, 'materials': mats, 'images': imgs, 'textures': texs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
     'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
while len(blob) % 4: blob.append(0)
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('trees', out, len(blob) // 1024, 'KB')
