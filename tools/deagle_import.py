# Castor Trays' gold pistols: "Golden Desert Eagle - Game Ready Asset" by azoz@toji (Sketchfab, CC BY 4.0), slimmed and baked into
# this game's gun frame like tools/shotgun_import.py: the Sketchfab node transforms applied, scaled to a real Desert Eagle (26.9 cm
# long), the hand (origin) 2.2 cm in front of the middle of the grip and 4 cm under the bore (the sidearm layout, tools/pistol9.py),
# turned to face +Z in the file (gunModel turns every gun 180 degrees). Base colour only, two-sided. Prints DEAGLE for chars.js.
# usage: LOCK=1 python3 tools/slim_static.py golden_desert_eagle.glb /tmp/de.glb 0.16 512 && python3 tools/deagle_import.py /tmp/de.glb static/assets/models/deagle.glb
import sys, json, struct
import numpy as np
src, dst = sys.argv[1:3]
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + L]); B = bytearray(d[20 + L + 8:20 + L + 8 + struct.unpack('<I', d[20 + L:24 + L])[0]])
def M(n): return np.array(n['matrix']).reshape(4, 4).T if 'matrix' in n else np.eye(4)
mesh_node = next(i for i, n in enumerate(J['nodes']) if 'mesh' in n); par = {c: i for i, n in enumerate(J['nodes']) for c in n.get('children', [])}
T = np.eye(4); k = mesh_node
while k is not None: T = M(J['nodes'][k]) @ T; k = par.get(k)
R3 = np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float)     # Sketchfab's world (muzzle toward -X) -> game frame (x right, y up, muzzle -Z)
def view(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; off = v.get('byteOffset', 0) + a.get('byteOffset', 0); return a, off
pa, po = view(J['meshes'][0]['primitives'][0]['attributes']['POSITION'])
P = np.frombuffer(bytes(B[po:po + pa['count'] * 12]), np.float32).reshape(-1, 3).astype(float)
G = (R3 @ ((T[:3, :3] @ P.T).T + T[:3, 3]).T).T
K = 0.269 / (G[:, 2].max() - G[:, 2].min()); G *= K
G[:, 0] -= (G[:, 0].min() + G[:, 0].max()) / 2
grip = G[(G[:, 1] < -0.03)]; gz = float(np.median(grip[:, 2]))                 # the middle of the grip (below the trigger guard)
front = G[G[:, 2] < G[:, 2].min() + 0.006]; bore = float((front[:, 1].min() + front[:, 1].max()) / 2)
G -= [0, bore - 0.04, gz - 0.022]
F = G * [-1, 1, -1]                                                         # the file faces +Z
B[po:po + pa['count'] * 12] = F.astype(np.float32).tobytes(); pa['min'] = F.min(0).tolist(); pa['max'] = F.max(0).tolist()
ni = J['meshes'][0]['primitives'][0]['attributes'].get('NORMAL')
if ni is not None:
    na, no = view(ni); N = np.frombuffer(bytes(B[no:no + na['count'] * 12]), np.float32).reshape(-1, 3).astype(float)
    N = (R3 @ (T[:3, :3] @ N.T)).T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; N *= [-1, 1, -1]
    B[no:no + na['count'] * 12] = N.astype(np.float32).tobytes()
J['nodes'] = [{'name': 'deagle', 'mesh': 0}]; J['scenes'] = [{'nodes': [0]}]; J['scene'] = 0
for mt in J.get('materials', []):
    for x in ('emissiveFactor', 'emissiveTexture', 'alphaMode', 'normalTexture', 'occlusionTexture'): mt.pop(x, None)
    mt['doubleSided'] = True; mt['pbrMetallicRoughness'].pop('metallicRoughnessTexture', None)   # two-sided as made: the engraved parts are single sheets (one-sided, they showed holes)
for sm in J.get('samplers', []): sm['minFilter'] = 9987   # mipmapped (it had none: shimmer and slow sampling at a distance)
J.pop('extensionsUsed', None); J.pop('extensionsRequired', None)
bt = J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']; tex = J['textures'][bt['index']]   # only the colour picture (the normal map's would still go into the texture atlas)
J['images'] = [J['images'][tex['source']]]; tex['source'] = 0; J['textures'] = [tex]; bt['index'] = 0
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4); B += b'\0' * ((4 - len(B) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + B)
G = F * [-1, 1, -1]
print("DEAGLE muzzle", [0, 0.04, round(float(G[:, 2].min()), 4)], 'extent', G.min(0).round(4).tolist(), G.max(0).round(4).tolist(), 'grip z', round(gz, 4), 'bore', round(bore, 4))
