# Export a packed hero (static/assets/models/hero_<id>.glb, neo.glb) as a ZIP for Mixamo's Auto-Rigger: the mesh in its rest
# pose (T/A-pose, 1.80 m, facing +Z), as OBJ + MTL + its one colour texture. Mixamo rigs it again with its own skeleton and finger
# weights; the result comes back through tools/mixamo_import.py and tools/hero_pack.py.
# usage: python3 tools/mixamo_export.py static/assets/models/hero_<id>.glb out.zip
import sys, io, json, struct, zipfile, os
import numpy as np
from PIL import Image

src, dst = sys.argv[1:3]; name = os.path.splitext(os.path.basename(dst))[0]
b = open(src, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); B = b[20 + jl + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
    return np.frombuffer(B, dt, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).astype(np.float64)
def q2m(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
N = J['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
def wm(i):
    n = N[i]; M = np.eye(4); M[:3, :3] = q2m(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
    return wm(par[i]) @ M if i in par else M
mn = next(i for i, n in enumerate(N) if 'mesh' in n); M = wm(mn); p = J['meshes'][N[mn]['mesh']]['primitives'][0]
P = acc(p['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3]; Nr = acc(p['attributes']['NORMAL']) @ M[:3, :3].T; UV = acc(p['attributes']['TEXCOORD_0']); I = acc(p['indices']).astype(int).reshape(-1, 3)
Nr /= np.linalg.norm(Nr, axis=1, keepdims=True) + 1e-12
P -= [(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2]   # feet on the ground, centred
im = J['images'][J['textures'][J['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = J['bufferViews'][im['bufferView']]
tex = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'); tb = io.BytesIO(); tex.save(tb, 'PNG')
o = io.StringIO(); o.write(f'mtllib {name}.mtl\no {name}\n')
o.write(''.join(f'v {x:.5f} {y:.5f} {z:.5f}\n' for x, y, z in P)); o.write(''.join(f'vt {u:.5f} {1 - w:.5f}\n' for u, w in UV)); o.write(''.join(f'vn {x:.4f} {y:.4f} {z:.4f}\n' for x, y, z in Nr))
o.write('usemtl skin\n' + ''.join(f'f {a + 1}/{a + 1}/{a + 1} {c + 1}/{c + 1}/{c + 1} {d + 1}/{d + 1}/{d + 1}\n' for a, c, d in I))
mtl = f'newmtl skin\nKd 1 1 1\nmap_Kd {name}.png\n'
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z: z.writestr(name + '.obj', o.getvalue()); z.writestr(name + '.mtl', mtl); z.writestr(name + '.png', tb.getvalue())
print(dst, len(I), 'triangles, height', round(P[:, 1].max(), 2), 'm,', os.path.getsize(dst) // 1024, 'KB')
