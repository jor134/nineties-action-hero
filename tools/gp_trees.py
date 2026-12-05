# Pine trees for the maps, from You Can't Hide's Grand Prix circuit model ("Circuit de Spa-Francorchamps 1992 layout" by Dave Love,
# CC BY 4.0): its two pine cut-out textures on two crossed cards each. This project's pipelines draw no cut-outs (the cards showed as
# solid green boards), so the cut-out is made in geometry: each card is only the rectangles of the picture that hold the tree (its
# mask on a 48 x 96 grid, rows merged into rectangles), both faces (Wonderland culls back faces), opaque.
# Writes static/assets/models/trees.glb: nodes 'pine1' and 'pine2', 1 m tall with the base at the origin (the game scales them).
# Normals point out from the trunk so the cards light like a round crown, not like flat boards.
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
    a = np.array(I); inside = a[..., 3] > 127
    rgb = a[..., :3].astype(np.float32); rgb[~inside] = rgb[inside].mean(0)   # the cut edges show the tree's own mean green, no fringe
    mask = np.array(Image.fromarray((inside * 255).astype(np.uint8)).resize((GW, GH), Image.BOX)) > 100
    bio = io.BytesIO(); Image.fromarray(rgb.astype(np.uint8)).save(bio, 'JPEG', quality=88); return bio.getvalue(), I.size, mask

GW, GH = 48, 96
def rects(m):   # row runs, merged downward while the same run continues: [x0, x1, y0, y1] in grid cells
    out, open_ = [], {}
    for y in range(m.shape[0] + 1):
        runs, row, x = [], (m[y] if y < m.shape[0] else []), 0
        while x < len(row):
            if row[x]:
                s0 = x
                while x < len(row) and row[x]: x += 1
                runs.append((s0, x))
            else: x += 1
        new = {}
        for r in runs: new[r] = open_.get(r, y)
        for r, y0 in open_.items():
            if r not in new: out.append((r[0], r[1], y0, y))
        open_ = new
    return out

blob = bytearray(); views, accs, meshes, nodes, mats, imgs, texs = [], [], [], [], [], [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def acc(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1

for k, name in enumerate(['pinepine011Mtl', 'pinepine021Mtl']):
    jpg, (w, h), mask = image_of(name); half = 0.5 * w / h   # card width from the picture's aspect, 1 m tall
    imgs.append({'bufferView': view(jpg), 'mimeType': 'image/jpeg'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    mats.append({'name': 'pine%d' % (k + 1), 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0, 'roughnessFactor': 1}})
    P, N, UV, I = [], [], [], []; R = rects(mask)
    for c in range(2):
        a = c * math.pi / 2; ex, ez = math.cos(a), math.sin(a)
        for side in (1, -1):   # both faces
            for (x0, x1, y0, y1) in R:
                base = len(P)
                for (gx, gy) in ((x0, y1), (x1, y1), (x1, y0), (x0, y0)):
                    u, v = gx / GW, gy / GH; t = (u - 0.5) * 2 * half; px, pz = ex * t, ez * t
                    P.append((px, 1 - v, pz)); UV.append((u, v)); r = abs(t) or 1
                    nx, nz = (px / r, pz / r) if abs(t) > 1e-6 else (-ez * side, ex * side); N.append((nx * 0.8, 0.6, nz * 0.8))
                I += [base, base + 1, base + 2, base, base + 2, base + 3] if side == 1 else [base, base + 2, base + 1, base, base + 3, base + 2]
    P = np.array(P, np.float32); N = np.array(N, np.float32); N /= np.linalg.norm(N, axis=1, keepdims=True)
    print(name, len(R), 'rectangles,', len(I) // 3, 'triangles')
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
