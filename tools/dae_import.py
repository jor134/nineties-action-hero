# Turn a Mixamo auto-rig download (Collada .dae, With Skin, T-pose; uploaded as tools/mixamo_export.py's zip) into a rigged glb in
# the form tools/auto_rig.py writes: joints named mixamorig:<Name>, rest pose as joint positions only (no joint rotations), one
# skinned mesh, its colour texture. Then pack it as usual: tools/hero_pack.py out.glb final.glb <tris> 1024
# Mixamo's own skin weights and finger joints are kept as they are (no blend_shoulders / fix_hand_weights needed).
# usage: python3 tools/dae_import.py model.dae texture.png out.glb [height_m=1.8]
import sys, io, json, struct
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image

dae, texf, dst = sys.argv[1:4]; HEIGHT = float(sys.argv[4]) if len(sys.argv) > 4 else 1.8
R = ET.parse(dae).getroot(); NS = {'c': R.tag.split('}')[0][1:]}
f = lambda e, p: e.find(p, NS); fa = lambda e, p: e.findall(p, NS)
floats = lambda e: np.array(e.text.split(), float)
def src_arr(geo_or_skin, sid):
    s = next(s for s in fa(geo_or_skin, './/c:source') if s.get('id') == sid.lstrip('#'))
    acc = f(s, './/c:accessor'); stride = int(acc.get('stride', 1)); return floats(f(s, 'c:float_array')).reshape(-1, stride)

# ---- skeleton: world matrices from the scene (the T-pose the download was made in) ----
world, local, parent, order = {}, {}, {}, []
def walk(n, M, par):
    m = f(n, 'c:matrix'); L = floats(m).reshape(4, 4) if m is not None else np.eye(4); W = M @ L
    if n.get('type') == 'JOINT': nm = n.get('sid') or n.get('name'); nm = (n.get('name') or nm).replace('mixamorig_', ''); world[nm] = W; local[nm] = L; parent[nm] = par; order.append(nm); par = nm
    for c in fa(n, 'c:node'): walk(c, W, par)
for n in fa(R, './/c:visual_scene/c:node'): walk(n, np.eye(4), None)

# ---- mesh ----
geo = f(R, './/c:geometry'); mesh = f(geo, 'c:mesh')
vsrc = f(mesh, 'c:vertices'); pos_id = next(i.get('source') for i in fa(vsrc, 'c:input') if i.get('semantic') == 'POSITION')
POS = src_arr(mesh, pos_id)
tris = fa(mesh, 'c:triangles') + fa(mesh, 'c:polylist')
corners = []   # (pos index, normal index, uv index)
NRM = UVS = None
for t in tris:
    ins = fa(t, 'c:input'); stride = max(int(i.get('offset')) for i in ins) + 1; off = {i.get('semantic'): int(i.get('offset')) for i in ins}
    for i in ins:
        if i.get('semantic') == 'NORMAL': NRM = src_arr(mesh, i.get('source'))
        if i.get('semantic') == 'TEXCOORD' and UVS is None: UVS = src_arr(mesh, i.get('source'))
    p = np.array(f(t, 'c:p').text.split(), int).reshape(-1, stride)
    if t.tag.endswith('polylist'):
        vc = np.array(f(t, 'c:vcount').text.split(), int); assert (vc == 3).all(), 'only triangles'
    corners.append(np.stack([p[:, off['VERTEX']], p[:, off['NORMAL']] if 'NORMAL' in off else p[:, off['VERTEX']], p[:, off['TEXCOORD']]], 1))
C = np.concatenate(corners); uniq, I = np.unique(C, axis=0, return_inverse=True); I = I.ravel()
skin = f(R, './/c:controller/c:skin'); BSM = floats(f(skin, 'c:bind_shape_matrix')).reshape(4, 4)
P = (np.c_[POS[uniq[:, 0]], np.ones(len(uniq))] @ BSM.T)[:, :3]; N = NRM[uniq[:, 1]] @ BSM[:3, :3].T; UV = UVS[uniq[:, 2], :2].copy(); UV[:, 1] = 1 - UV[:, 1]
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12

# ---- skin weights (per position), the joints' bind matrices ----
jin = {i.get('semantic'): i.get('source') for i in fa(skin, 'c:joints/c:input')}
jnames = [n.replace('mixamorig_', '') for n in f(skin, f"c:source[@id='{jin['JOINT'].lstrip('#')}']/c:Name_array").text.split()]
IBM = src_arr(skin, jin['INV_BIND_MATRIX']).reshape(-1, 4, 4)
vw = f(skin, 'c:vertex_weights'); vin = {i.get('semantic'): (i.get('source'), int(i.get('offset'))) for i in fa(vw, 'c:input')}
WTS = src_arr(skin, vin['WEIGHT'][0]).ravel(); vc = np.array(f(vw, 'c:vcount').text.split(), int); v = np.array(f(vw, 'c:v').text.split(), int).reshape(-1, 2)
pj = np.zeros((len(POS), 4), int); pw = np.zeros((len(POS), 4)); k = 0
for vi, n in enumerate(vc):
    e = sorted(((WTS[v[k + q, 1]], v[k + q, 0]) for q in range(n)), reverse=True)[:4]; k += n
    for q, (w, j) in enumerate(e): pj[vi, q] = j; pw[vi, q] = w
pw /= np.maximum(1e-9, pw.sum(1, keepdims=True))
# the skin's bind pose is where the mesh was rigged: joint positions from it (skinned joints), the scene for the rest (finger tips)
# (Mixamo's T-pose download moves the fingers off their bind pose a little: the bind matrices are what the mesh was skinned in;
# unskinned ends (finger tips, head top, toe ends) hang off their parent's bind matrix by their own local matrix)
BW = {n: np.linalg.inv(IBM[i]) for i, n in enumerate(jnames)}
for n in order:
    if n not in BW: BW[n] = (BW[parent[n]] if parent[n] else np.eye(4)) @ local[n]
drift = max(np.linalg.norm(BW[n][:3, 3] - world[n][:3, 3]) for n in jnames); print('scene vs bind, worst joint', round(drift, 4), '(model units)')
JP = {n: BW[n][:3, 3] for n in order}

# ---- metres, feet on the ground, centred ----
s = HEIGHT / (P[:, 1].max() - P[:, 1].min()); o = np.array([(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2])
P = (P - o) * s; JP = {n: (p - o) * s for n, p in JP.items()}

# ---- write (joint order = scene order; the mesh's joint indices remapped to it) ----
remap = np.array([order.index(n) for n in jnames])
Jn = remap[pj[uniq[:, 0]]]; Wt = pw[uniq[:, 0]]
blob = bytearray(); views, accs = [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(np.ascontiguousarray(arr).tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3' and comp == 5126: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
nodes = [{'name': 'Armature', 'children': []}]; idx = {}
for n in order: idx[n] = len(nodes); nodes.append({'name': 'mixamorig:' + n, 'translation': (JP[n] - (JP[parent[n]] if parent[n] else 0)).tolist()})
for n in order:
    kids = [idx[c] for c in order if parent[c] == n]
    if kids: nodes[idx[n]]['children'] = kids
nodes[0]['children'] = [idx[n] for n in order if not parent[n]]
ibm = np.stack([np.eye(4) for _ in order]); ibm[:, :3, 3] = -np.array([JP[n] for n in order]); ibm = ibm.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)
sk = {'joints': [idx[n] for n in order], 'inverseBindMatrices': put(ibm, 'MAT4', target=None), 'skeleton': idx[order[0]]}
big = len(P) > 65535
prim = {'attributes': {'POSITION': put(P.astype(np.float32), 'VEC3'), 'NORMAL': put(N.astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(UV.astype(np.float32), 'VEC2'),
                       'JOINTS_0': put(Jn.astype(np.uint16), 'VEC4', 5123), 'WEIGHTS_0': put(Wt.astype(np.float32), 'VEC4')},
        'indices': put(I.astype(np.uint32 if big else np.uint16), 'SCALAR', 5125 if big else 5123, 34963), 'material': 0}
nodes.append({'name': 'body', 'mesh': 0, 'skin': 0}); nodes[0]['children'].append(len(nodes) - 1)
bio = io.BytesIO(); Image.open(texf).convert('RGB').save(bio, 'PNG')
G = {'asset': {'version': '2.0', 'generator': 'nah dae_import.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': [{'name': 'body', 'primitives': [prim]}], 'skins': [sk],
     'materials': [{'name': 'hero', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.8}}],
     'images': [{'bufferView': view(bio.getvalue()), 'mimeType': 'image/png'}], 'textures': [{'source': 0}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
while len(blob) % 4: blob.append(0)
G['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print(dst, len(order), 'joints', len(I) // 3, 'triangles', len(P), 'vertices, scale', round(s, 5))
