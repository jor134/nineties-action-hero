# Turn a Mixamo auto-rig download as a binary FBX (With Skin, T-pose) into a rigged glb in the form tools/dae_import.py writes:
# joints named mixamorig:<Name>, rest pose as joint positions only, every mesh part skinned to the one skeleton, each part with
# its own embedded colour texture (tools/hero_pack.py then packs them into one texture). No Blender or FBX SDK: tools/fbx_reader.py.
# usage: python3 tools/fbx_import.py model.fbx out.glb [height_m=1.8]
import sys, io, json, struct, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fbx_reader import scene, props70, obj_name

src, dst = sys.argv[1:3]; HEIGHT = float(sys.argv[3]) if len(sys.argv) > 3 else 1.8
R, objs, con, ver = scene(src)
kids_of, parent_of = {}, {}
for kind, c, p, prop in con:
    kids_of.setdefault(p, []).append((c, prop)); parent_of.setdefault(c, []).append((p, prop))
mat44 = lambda a: np.asarray(a, float).reshape(4, 4).T    # FBX matrices are column-major

# ---- skeleton ----
bones = {i: o for i, o in objs.items() if o.name == 'Model' and o.props[2] == 'LimbNode'}
bname = {i: obj_name(o).replace('mixamorig:', '') for i, o in bones.items()}
bpar = {i: next((p for p, _ in parent_of.get(i, []) if p in bones), None) for i in bones}
order = []
def visit(i):
    order.append(i)
    for c, _ in kids_of.get(i, []):
        if c in bones: visit(c)
for i in bones:
    if bpar[i] is None: visit(i)

# ---- each mesh part: geometry, its skin clusters, its texture ----
def layer(g, name, key, idxkey):
    L = g.find(name)
    if L is None: return None, None
    m = L.find('MappingInformationType').props[0]; r = L.find('ReferenceInformationType').props[0]
    data = L.find(key).props[0]; idx = L.find(idxkey).props[0] if r == 'IndexToDirect' and L.find(idxkey) else None
    return (m, data, idx), None

bind = {}       # bone id -> bind world matrix (TransformLink)
parts = []
for mid, mo in objs.items():
    if mo.name != 'Model' or mo.props[2] != 'Mesh': continue
    gid = next(c for c, _ in kids_of.get(mid, []) if objs.get(c) is not None and objs[c].name == 'Geometry'); g = objs[gid]
    V = g.find('Vertices').props[0].reshape(-1, 3).astype(float); PVI = g.find('PolygonVertexIndex').props[0].astype(np.int64)
    (nm_, nd_, ni_), _ = layer(g, 'LayerElementNormal', 'Normals', 'NormalsIndex')
    (um_, ud_, ui_), _ = layer(g, 'LayerElementUV', 'UV', 'UVIndex')
    ND = nd_.reshape(-1, 3); UD = ud_.reshape(-1, 2)
    # corners -> (vertex, normal, uv) ; polygons fan-triangulated
    cv = np.where(PVI < 0, ~PVI, PVI); ends = np.where(PVI < 0)[0]
    nrm_c = (ni_ if ni_ is not None else np.arange(len(cv))) if nm_ == 'ByPolygonVertex' else cv
    uv_c = (ui_ if ui_ is not None else np.arange(len(cv))) if um_ == 'ByPolygonVertex' else cv
    corners = []; st = 0
    for e in ends:
        for k in range(st + 1, e): corners += [st, k, k + 1]
        st = e + 1
    corners = np.array(corners)
    C = np.stack([cv[corners], nrm_c[corners], uv_c[corners]], 1)
    uniq, I = np.unique(C, axis=0, return_inverse=True); I = I.ravel()
    # skin
    sk = next(c for c, _ in kids_of.get(gid, []) if objs.get(c) is not None and objs[c].name == 'Deformer' and objs[c].props[2] == 'Skin')
    pj = np.zeros((len(V), 8), int); pw = np.zeros((len(V), 8)); T = None
    for cl, _ in kids_of.get(sk, []):
        co = objs[cl]; b = next(c for c, _ in kids_of.get(cl, []) if c in bones)
        bind[b] = mat44(co.find('TransformLink').props[0]); T = bind[b] @ mat44(co.find('Transform').props[0])   # the file's Transform is relative to the bone: the mesh's own bind placement is TransformLink x Transform
        ix = co.find('Indexes'); wt = co.find('Weights')
        if ix is None: continue
        for vi, w in zip(ix.props[0], wt.props[0]):
            q = np.argmin(pw[vi]);
            if w > pw[vi, q]: pw[vi, q] = w; pj[vi, q] = order.index(b)
    top = np.argsort(-pw, 1)[:, :4]; pj = np.take_along_axis(pj, top, 1); pw = np.take_along_axis(pw, top, 1)
    pw /= np.maximum(1e-9, pw.sum(1, keepdims=True))
    T = T if T is not None else np.eye(4)
    P = (np.c_[V[uniq[:, 0]], np.ones(len(uniq))] @ T.T)[:, :3]; N = ND[uniq[:, 1]] @ T[:3, :3].T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    UV = UD[uniq[:, 2]].copy(); UV[:, 1] = 1 - UV[:, 1]
    # texture: material -> texture -> video content
    img = None
    for c, _ in kids_of.get(mid, []):
        if objs.get(c) is not None and objs[c].name == 'Material':
            for t, prop in kids_of.get(c, []):
                if objs.get(t) is not None and objs[t].name == 'Texture' and prop in ('DiffuseColor', None):
                    for vdo, _ in kids_of.get(t, []):
                        ct = objs[vdo].find('Content') if objs.get(vdo) is not None else None
                        if ct is not None and ct.props and isinstance(ct.props[0], bytes) and len(ct.props[0]): img = Image.open(io.BytesIO(ct.props[0])).convert('RGB')
    parts.append({'name': obj_name(mo), 'P': P, 'N': N, 'UV': UV, 'J': pj[uniq[:, 0]], 'W': pw[uniq[:, 0]], 'I': I, 'img': img})
    print(obj_name(mo), len(I) // 3, 'tris', 'texture', img.size if img else None)

# unskinned bones (ends): parent's bind world @ own local translation
for i in order:
    if i not in bind:
        lt = props70(bones[i]).get('Lcl Translation', [0, 0, 0]); L = np.eye(4); L[:3, 3] = lt[:3]
        bind[i] = (bind[bpar[i]] if bpar[i] is not None else np.eye(4)) @ L
JP = {i: bind[i][:3, 3] for i in order}

# ---- metres, feet on the ground, centred ----
AP = np.concatenate([p['P'] for p in parts])
s = HEIGHT / (AP[:, 1].max() - AP[:, 1].min()); o = np.array([(AP[:, 0].min() + AP[:, 0].max()) / 2, AP[:, 1].min(), (AP[:, 2].min() + AP[:, 2].max()) / 2])
for p in parts: p['P'] = (p['P'] - o) * s
JP = {i: (q - o) * s for i, q in JP.items()}

# ---- write ----
blob = bytearray(); views, accs = [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(np.ascontiguousarray(arr).tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3' and comp == 5126: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
nodes = [{'name': 'Armature', 'children': []}]; idx = {}
for i in order: idx[i] = len(nodes); nodes.append({'name': 'mixamorig:' + bname[i], 'translation': (JP[i] - (JP[bpar[i]] if bpar[i] is not None else 0)).tolist()})
for i in order:
    kids = [idx[c] for c in order if bpar[c] == i]
    if kids: nodes[idx[i]]['children'] = kids
nodes[0]['children'] = [idx[i] for i in order if bpar[i] is None]
ibm = np.stack([np.eye(4) for _ in order]); ibm[:, :3, 3] = -np.array([JP[i] for i in order]); ibm = ibm.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)
skin = {'joints': [idx[i] for i in order], 'inverseBindMatrices': put(ibm, 'MAT4', target=None), 'skeleton': idx[order[0]]}
meshes, mats, images, texs = [], [], [], []
for p in parts:
    big = len(p['P']) > 65535
    if p['img'] is not None:
        bio = io.BytesIO(); p['img'].save(bio, 'PNG'); images.append({'bufferView': view(bio.getvalue()), 'mimeType': 'image/png'}); texs.append({'source': len(images) - 1})
        mats.append({'name': p['name'], 'pbrMetallicRoughness': {'baseColorTexture': {'index': len(texs) - 1}, 'metallicFactor': 0.0, 'roughnessFactor': 0.8}})
    else: mats.append({'name': p['name'], 'pbrMetallicRoughness': {'baseColorFactor': [0.6, 0.6, 0.6, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.8}})
    prim = {'attributes': {'POSITION': put(p['P'].astype(np.float32), 'VEC3'), 'NORMAL': put(p['N'].astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(p['UV'].astype(np.float32), 'VEC2'),
                           'JOINTS_0': put(p['J'].astype(np.uint16), 'VEC4', 5123), 'WEIGHTS_0': put(p['W'].astype(np.float32), 'VEC4')},
            'indices': put(p['I'].astype(np.uint32 if big else np.uint16), 'SCALAR', 5125 if big else 5123, 34963), 'material': len(mats) - 1}
    meshes.append({'name': p['name'], 'primitives': [prim]}); nodes.append({'name': p['name'], 'mesh': len(meshes) - 1, 'skin': 0}); nodes[0]['children'].append(len(nodes) - 1)
G = {'asset': {'version': '2.0', 'generator': 'nah fbx_import.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': meshes, 'skins': [skin],
     'materials': mats, 'images': images, 'textures': texs, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
if not images: del G['images'], G['textures']
while len(blob) % 4: blob.append(0)
G['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print(dst, len(order), 'joints', sum(len(p['I']) for p in parts) // 3, 'triangles, scale', round(s, 5))
