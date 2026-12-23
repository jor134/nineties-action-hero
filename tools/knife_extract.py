# Rambo's knife: "military knife(WIP)" by masterdome (CC BY 4.0) baked into the game's gun frame.
# The source lies along its own Y (handle -1..-0.25, cross-guard at -0.2, blade -0.15..1), 2 units long, edge toward +Z.
# Written grip at the origin (middle of the handle), blade along +Z (gunModel turns models 180 degrees, so in game it points -Z
# like a muzzle), edge down (-Y), 30 cm long. Colour texture only (512 px), one material, one mesh.
# usage: python3 tools/knife_extract.py military_knifewip.glb static/assets/models/knife.glb
import sys, io, json, struct
import numpy as np
from PIL import Image

src, dst = sys.argv[1:3]
d = open(src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a['componentType']]
    return np.frombuffer(B, dt, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).copy()
p = J['meshes'][0]['primitives'][0]; at = p['attributes']
pos, nor, uv, idx = acc(at['POSITION']), acc(at['NORMAL']), acc(at['TEXCOORD_0']), acc(p['indices']).ravel().astype(np.uint32)
S, GRIP = 0.15, -0.62                                   # 2 units -> 30 cm; the middle of the handle
R = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32)   # (x, y, z) -> (x, -z, y): blade +Z, edge -Y
pos = ((pos - [0, GRIP, 0]) @ R.T * S).astype(np.float32); nor = (nor @ R.T).astype(np.float32)
BIG, HANDLE = 2, 4 / 3; m = pos[:, 2] > 0.0645   # (23 Dec, Jordan) the blade and guard 2x, the handle a third bigger, about the middle of the grip
pos[m] = (pos[m] - [0, 0, 0.065]) * BIG + [0, 0, 0.065 * HANDLE]; pos[~m] *= HANDLE
v = J['bufferViews'][J['images'][J['textures'][J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]
img = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').resize((512, 512), Image.LANCZOS)
jb = io.BytesIO(); img.save(jb, 'JPEG', quality=88); jpg = jb.getvalue()

blob = bytearray(); views = []; accs = []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
ip, inn, iu, ii = put(pos, 'VEC3'), put(nor, 'VEC3'), put(uv.astype(np.float32), 'VEC2'), put(idx, 'SCALAR', 5125, 34963)
G = {'asset': {'version': '2.0', 'extras': {'title': 'military knife(WIP)', 'author': 'masterdome', 'license': 'CC-BY-4.0'}},
     'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'knife', 'mesh': 0}],
     'meshes': [{'primitives': [{'attributes': {'POSITION': ip, 'NORMAL': inn, 'TEXCOORD_0': iu}, 'indices': ii, 'material': 0}]}],
     'materials': [{'name': 'knife', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.5}}],
     'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{}], 'images': [{'bufferView': view(jpg), 'mimeType': 'image/jpeg'}],
     'accessors': accs, 'bufferViews': views}
while len(blob) % 4: blob.append(0)
G['buffers'] = [{'byteLength': len(blob)}]
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('knife', len(idx) // 3, 'triangles, z', pos[:, 2].min().round(3), '..', pos[:, 2].max().round(3), len(open(dst, 'rb').read()) // 1024, 'KB')
