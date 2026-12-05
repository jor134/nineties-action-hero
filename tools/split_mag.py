# Cut the magazine out of the rifle model so it can drop out, be held, and go back in (as You Can't Hide does in m4.js):
# triangles of the 'lambert1' meshes whose centre lies below the mag well (model units, cm: y < 0.6, -7.2 < z < 6.5) move into a
# sibling node named 'rifle-mag' (same vertex data, own index list), shown or hidden by the game. Also writes a loose magazine
# (rifle_mag.glb) in the gun's frame, centred, its top at y = 0.065, for the one in your hand and the ones you drop.
# usage: python3 tools/split_mag.py static/assets/models/rifle.glb static/assets/models/rifle_mag.glb   (rewrites the rifle in place)
import sys, json, struct
import numpy as np

src, mag_out = sys.argv[1:3]
d = open(src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); off = 20 + jl
BIN = bytearray(d[off + 8:off + 8 + struct.unpack('<I', d[off:off + 4])[0]])
if any(n.get('name') == 'rifle-mag' for n in J['nodes']): sys.exit('already split')
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a['componentType']]; st = v.get('byteStride', 0); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); sz = np.dtype(dt).itemsize
    if st and st != n * sz: return np.frombuffer(bytes(BIN), np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(bytes(BIN), dt, n * a['count'], o).reshape(-1, n).copy()
def mat4(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    t = np.array(nd.get('translation', [0, 0, 0]), float); x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); s = np.array(nd.get('scale', [1, 1, 1]), float)
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M
parent = {c: i for i, n in enumerate(J['nodes']) for c in n.get('children', [])}
def world(i): M = mat4(J['nodes'][i]); return world(parent[i]) @ M if i in parent else M
def add_view(b, target):
    while len(BIN) % 4: BIN.append(0)
    J['bufferViews'].append({'buffer': 0, 'byteOffset': len(BIN), 'byteLength': len(b), 'target': target}); BIN.extend(b); return len(J['bufferViews']) - 1
loose_p, loose_n, loose_t, loose_i, mag_mat = [], [], [], [], None
for ni, nd in list(enumerate(J['nodes'])):
    if 'mesh' not in nd: continue
    mesh = J['meshes'][nd['mesh']]; prs = [p for p in mesh['primitives'] if J['materials'][p['material']]['name'] == 'lambert1']
    if not prs: continue
    W = world(ni)
    for pr in prs:
        P = acc(pr['attributes']['POSITION']).astype(float); I = acc(pr['indices']).ravel().reshape(-1, 3)
        Pw = (W @ np.c_[P, np.ones(len(P))].T).T[:, :3]; c = Pw[I].mean(1)
        inmag = (c[:, 1] < 0.6) & (c[:, 2] > -7.2) & (c[:, 2] < 6.5)
        if not inmag.any(): continue
        keep, mag = I[~inmag], I[inmag]; it = J['accessors'][pr['indices']]['componentType']; dt = np.uint16 if it == 5123 else np.uint32
        J['accessors'].append({'bufferView': add_view(keep.astype(dt).tobytes(), 34963), 'componentType': it, 'count': int(keep.size), 'type': 'SCALAR'}); pr['indices'] = len(J['accessors']) - 1
        J['accessors'].append({'bufferView': add_view(mag.astype(dt).tobytes(), 34963), 'componentType': it, 'count': int(mag.size), 'type': 'SCALAR'})
        J['meshes'].append({'name': 'rifle-mag', 'primitives': [{'attributes': dict(pr['attributes']), 'indices': len(J['accessors']) - 1, 'material': pr['material']}]})
        J['nodes'].append({'name': 'rifle-mag', 'mesh': len(J['meshes']) - 1, **({k: nd[k] for k in ('matrix', 'translation', 'rotation', 'scale') if k in nd})})
        par = parent.get(ni); (J['nodes'][par].setdefault('children', []) if par is not None else J['scenes'][0]['nodes']).append(len(J['nodes']) - 1)
        # loose copy, in the gun frame: (-x, y, -z) * 0.01 + (0, 0, -0.143)
        used = np.unique(mag); remap = {int(v): k for k, v in enumerate(used)}
        g = Pw[used] * np.array([-0.01, 0.01, -0.01]) + np.array([0, 0, -0.143])
        Nn = acc(pr['attributes']['NORMAL']).astype(float)[used] if 'NORMAL' in pr['attributes'] else np.zeros_like(g)
        Nn = (W[:3, :3] @ Nn.T).T * np.array([-1, 1, -1]); Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-9
        T = acc(pr['attributes']['TEXCOORD_0']).astype(float)[used] if 'TEXCOORD_0' in pr['attributes'] else np.zeros((len(used), 2))
        base = sum(len(x) for x in loose_p); loose_p.append(g); loose_n.append(Nn); loose_t.append(T); loose_i.append(np.vectorize(remap.get)(mag) + base); mag_mat = pr['material']
print('rifle: magazine split into', sum(1 for n in J['nodes'] if n.get('name') == 'rifle-mag'), 'node(s)')
while len(BIN) % 4: BIN.append(0)
J['buffers'] = [{'byteLength': len(BIN)}]
def write(path, G, blob):
    js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
write(src, J, BIN)
# loose magazine file: same material and textures as the rifle's receiver
P = np.concatenate(loose_p); Nn = np.concatenate(loose_n); T = np.concatenate(loose_t); I = np.concatenate(loose_i).ravel().astype(np.uint32)
mn, mx = P.min(0), P.max(0); P = P - np.array([(mn[0] + mx[0]) / 2, mx[1] - 0.065, (mn[2] + mx[2]) / 2])
P, Nn, T = P.astype(np.float32), Nn.astype(np.float32), T.astype(np.float32)
blob = bytearray(); views = []; accs = []
def v(b, t=None):
    while len(blob) % 4: blob.append(0)
    e = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}; e.update({'target': t} if t else {}); blob.extend(b); views.append(e); return len(views) - 1
m0 = J['materials'][mag_mat]; mat = {'name': 'rifle-mag', 'pbrMetallicRoughness': {k: val for k, val in m0.get('pbrMetallicRoughness', {}).items() if k in ('baseColorFactor', 'metallicFactor', 'roughnessFactor')}}
imgs, texs = [], []
bct = m0.get('pbrMetallicRoughness', {}).get('baseColorTexture')
if bct:
    im = J['images'][J['textures'][bct['index']]['source']]; bv = J['bufferViews'][im['bufferView']]
    imgs.append({'bufferView': v(bytes(BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])), 'mimeType': im['mimeType']}); texs.append({'source': 0, 'sampler': 0})
    mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': 0}
accs = [{'bufferView': v(P.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()},
        {'bufferView': v(Nn.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC3'},
        {'bufferView': v(T.tobytes(), 34962), 'componentType': 5126, 'count': len(P), 'type': 'VEC2'},
        {'bufferView': v(I.tobytes(), 34963), 'componentType': 5125, 'count': len(I), 'type': 'SCALAR'}]
while len(blob) % 4: blob.append(0)
G = {'asset': {'version': '2.0', 'generator': 'nah split_mag.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'rifle-mag-loose', 'mesh': 0}],
     'meshes': [{'name': 'rifle-mag', 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}], 'materials': [mat],
     'textures': texs, 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
write(mag_out, G, blob)
print('loose magazine', mag_out, len(I) // 3, 'triangles, size', np.round(P.max(0) - P.min(0), 3))
