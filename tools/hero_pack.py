# Pack a rigged hero (from tools/auto_rig.py or tools/neo_rig.py) for the headset:
#  - every part's colour texture into ONE texture (1024 px; space shared out by how much of the body each part covers), the
#    texture coordinates moved into it; parts with only a colour get a swatch. One material, one mesh, one draw call. Normal and
#    other maps are dropped (the game's pipelines use the colour only). Wonderland packs all textures into one 8192 px atlas: the
#    heroes' many separate textures overflowed it and textures went missing everywhere, maps included.
#  - simplified with tools/qem.c in keep + lock mode: corners on open edges (texture seams, part edges) never move, so nothing cracks
#  - each triangle turned to face the way the model's own normals point (instead of doubling every triangle for the back faces)
# usage: python3 tools/hero_pack.py rigged.glb out.glb [triangles=24000] [texture_px=1024] [nolock|seam|weld]   (gcc -O2 -o /tmp/qem tools/qem.c -lm)
import sys, io, json, struct, os, subprocess, tempfile
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]; TRIS = int(sys.argv[3]) if len(sys.argv) > 3 else 24000; W = int(sys.argv[4]) if len(sys.argv) > 4 else 1024
LOCK = 'nolock' not in sys.argv[5:]   # nolock: for models made of separate pieces (no seams to keep shut)
SEAM = 'seam' in sys.argv[5:] or 'weld' in sys.argv[5:]; HOLD = 'seam' in sys.argv[5:]   # weld: the same without holding the seams (far copies: smaller, a little texture smear along seams)
# seam: models cut into many texture islands (a scan's atlas: locked, they barely simplify; unlocked, they crack): simplified as one
# welded surface, then each triangle's corners take the copies whose texture coordinates sit together (the same island)
QEM = os.environ.get('QEM', '/tmp/qem')
d = open(src, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + jl]); B = d[20 + jl + 8:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; sz = np.dtype(dt).itemsize
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0)
    if st and st != n * sz: return np.frombuffer(B, np.uint8, st * a['count'], o).reshape(-1, st)[:, :n * sz].copy().view(dt).reshape(-1, n)
    return np.frombuffer(B, dt, a['count'] * n, o).reshape(-1, n).copy()
def image(ti):
    im = J['images'][J['textures'][ti]['source']]; v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
    return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')

# ---- the parts, each with its colour picture ----
parts = []; pics = {}
for nd in J['nodes']:
    if 'mesh' not in nd or 'skin' not in nd: continue
    for p in J['meshes'][nd['mesh']]['primitives']:
        a = p['attributes']; m = J['materials'][p['material']] if 'material' in p else {}; pb = m.get('pbrMetallicRoughness', {})
        sg = m.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness')   # older Sketchfab exports: the colour is the diffuse texture
        if sg and 'baseColorTexture' not in pb: pb = {'baseColorTexture': sg['diffuseTexture'], 'baseColorFactor': sg.get('diffuseFactor', [1, 1, 1, 1])} if 'diffuseTexture' in sg else {'baseColorFactor': sg.get('diffuseFactor', [1, 1, 1, 1])}
        f = pb.get('baseColorFactor', [1, 1, 1, 1])
        if 'baseColorTexture' in pb: key = ('t', pb['baseColorTexture']['index'], tuple(np.round(f[:3], 3)))
        else: key = ('c', tuple(np.round(f[:3], 3)))
        if key not in pics:
            if key[0] == 't':
                img = image(key[1]);
                if any(c < 0.999 for c in f[:3]): img = Image.fromarray((np.asarray(img, np.float32) * np.array(f[:3])).clip(0, 255).astype(np.uint8))
            else: img = Image.new('RGB', (8, 8), tuple(int(c * 255) for c in f[:3]))
            pics[key] = {'img': img, 'area': 0.0}
        P = acc(a['POSITION']).astype(np.float64); I = acc(p['indices']).ravel().astype(np.int64)
        tri = P[I.reshape(-1, 3)]; area = 0.5 * np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1).sum()
        pics[key]['area'] += area if key[0] == 't' else 0
        parts.append({'key': key, 'P': P, 'N': acc(a['NORMAL']).astype(np.float64), 'UV': acc(a['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in a else np.zeros((len(P), 2)),
                      'J': acc(a['JOINTS_0']).astype(np.uint16), 'W': acc(a['WEIGHTS_0']).astype(np.float32), 'I': I})

# ---- shelf-pack the pictures into one texture, space by surface area ----
keys = list(pics); tot = sum(pics[k]['area'] for k in keys) or 1
want = {k: (16 if k[0] == 'c' else int(np.clip(np.sqrt(max(pics[k]['area'] / tot, 0.004)) * W, 32, min(W, max(pics[k]['img'].size))))) for k in keys}
scale = 1.0
while True:
    sz = {k: max(8, int(want[k] * scale)) for k in keys}; order = sorted(keys, key=lambda k: -sz[k]); x = y = rowh = 0; place = {}; ok = True
    for k in order:
        s_ = sz[k]
        if x + s_ > W: x = 0; y += rowh; rowh = 0
        if y + s_ > W: ok = False; break
        place[k] = (x, y, s_); x += s_; rowh = max(rowh, s_)
    if ok: break
    scale *= 0.93
atlas = Image.new('RGB', (W, W), (40, 40, 40))
for k, (x, y, s_) in place.items(): atlas.paste(pics[k]['img'].resize((s_, s_), Image.LANCZOS), (x, y))
print('texture', W, 'px:', len(keys), 'pictures packed at', round(scale, 2), 'of their share')

# ---- each part facing out, decided per part (never per triangle: good models came out with 30% of their triangles turned) ----
# out = away from the nearest bone. A part whose triangles mostly face in is turned over; a part whose normals mostly disagree with
# its triangles gets its normals turned. Parts that already agree are left exactly as made. (Predator's and the Terminator's normals
# pointed inward, which showed as see-through patches.)
sk0 = J['skins'][0]; IB = acc(sk0['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); jp = {j: np.linalg.inv(IB[k])[:3, 3] for k, j in enumerate(sk0['joints'])}
segs = [(jp[j], jp[c]) for j in sk0['joints'] for c in J['nodes'][j].get('children', []) if c in jp]
def outward(X):
    best = np.full(len(X), 1e9); out = np.zeros_like(X)
    for a_, b_ in segs:
        ab = b_ - a_; t = np.clip(((X - a_) @ ab) / max(1e-12, ab @ ab), 0, 1); q_ = a_ + t[:, None] * ab; dd = np.linalg.norm(X - q_, axis=1); m_ = dd < best; best[m_] = dd[m_]; out[m_] = (X - q_)[m_]
    return out
turned = 0
for q in parts:
    t3 = q['I'].reshape(-1, 3); Pq = q['P']; fn = np.cross(Pq[t3[:, 1]] - Pq[t3[:, 0]], Pq[t3[:, 2]] - Pq[t3[:, 0]]); c_ = Pq[t3].mean(1)
    if len(t3) == 0: continue
    if ((fn * outward(c_)).sum(1) > 0).mean() < 0.35: q['I'] = t3[:, [0, 2, 1]].ravel(); fn = -fn; turned += 1
    if ((fn * q['N'][t3].sum(1)).sum(1) > 0).mean() < 0.5: q['N'] = -q['N']
print('parts turned over:', turned, 'of', len(parts))

# ---- one mesh: texture coordinates into the packed picture, then weld ----
allP, allN, allUV, allJ, allW, allI = [], [], [], [], [], []; base = 0
for q in parts:
    x, y, s_ = place[q['key']]; uv = q['UV'].copy()
    if q['key'][0] == 'c': uv[:] = 0.5
    elif uv.min() < -0.01 or uv.max() > 1.01: uv = np.mod(uv, 1.0)   # tiling texture: wrapped per vertex (rare on characters)
    pad = 1.5 / s_; uv = np.clip(uv, pad, 1 - pad)
    allUV.append(np.c_[(x + uv[:, 0] * s_) / W, (y + uv[:, 1] * s_) / W]); allP.append(q['P']); allN.append(q['N']); allJ.append(q['J']); allW.append(q['W']); allI.append(q['I'] + base); base += len(q['P'])
P = np.vstack(allP); N = np.vstack(allN); UV = np.vstack(allUV); Jn = np.vstack(allJ); Wt = np.vstack(allW); I = np.concatenate(allI)
key = np.c_[np.round(P / 1e-5), np.round(UV / 1e-6)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
Nw = np.zeros((len(first), 3)); np.add.at(Nw, inv, N); P, UV, Jn, Wt, I = P[first], UV[first], Jn[first], Wt[first], inv[I]
N = Nw / np.maximum(1e-9, np.linalg.norm(Nw, axis=1, keepdims=True))
t3 = I.reshape(-1, 3); I = t3[(t3[:, 0] != t3[:, 1]) & (t3[:, 1] != t3[:, 2]) & (t3[:, 0] != t3[:, 2])].ravel()

# ---- simplify (seams locked) ----
nt0 = len(I) // 3
if nt0 > TRIS:
    with tempfile.TemporaryDirectory() as td:
        fi, fo = os.path.join(td, 'in.bin'), os.path.join(td, 'out.bin')
        if SEAM:
            _, gfirst, ginv = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_index=True, return_inverse=True); ginv = ginv.ravel()
            ok = ~((ginv[I].reshape(-1, 3)[:, [0, 1, 2]] == ginv[I].reshape(-1, 3)[:, [1, 2, 0]]).any(1)); I3 = I.reshape(-1, 3)[ok]
            GP, GI = P[gfirst], ginv[I3].ravel()
            # seams: an edge of the welded surface where the copies differ (each copy's edge used by one face, the welded edge by two)
            oe = np.sort(np.c_[I3.ravel(), np.roll(I3, -1, 1).ravel()], 1); ge = np.sort(ginv[oe], 1)
            ok_, oc = np.unique(oe, axis=0, return_counts=True); open_o = set(map(tuple, ok_[oc == 1]))
            gk, gc = np.unique(ge, axis=0, return_counts=True); two = set(map(tuple, gk[gc == 2]))
            seams = np.array(sorted({tuple(g) for o, g in zip(map(tuple, oe), map(tuple, ge)) if o in open_o and g in two}), np.int64).reshape(-1, 2)
            deg = np.bincount(seams.ravel(), minlength=len(GP)); flag = np.where(deg == 0, 0, np.where(deg == 2, 1, 2)).astype(np.uint8)
            print('seam edges', len(seams), 'corners', int((flag == 2).sum()))
        else: GP, GI = P, I
        with open(fi, 'wb') as f:
            f.write(struct.pack('<ii', len(GP), len(GI) // 3)); f.write(GP.astype(np.float64).tobytes()); f.write(GI.astype(np.int32).tobytes())
            if HOLD: f.write(flag.tobytes()); f.write(struct.pack('<i', len(seams))); f.write(seams.astype(np.int32).tobytes())
        subprocess.run([QEM, fi, fo, str(TRIS), 'keep'] + (['seam'] if HOLD else [] if SEAM else ['lock'] if LOCK else []), check=True, stderr=subprocess.DEVNULL)
        r = open(fo, 'rb').read(); nv2, nt2 = struct.unpack('<ii', r[:8]); o = 8
        P2 = np.frombuffer(r, np.float64, nv2 * 3, o).reshape(-1, 3); o += nv2 * 24; I2 = np.frombuffer(r, np.int32, nt2 * 3, o).astype(np.int64); o += nt2 * 12
        orig = np.frombuffer(r, np.int32, nv2, o).astype(np.int64)
    if SEAM:   # each corner: the copy at that point (among the welded group's members) that keeps the triangle in one texture island
        import itertools
        order = np.argsort(ginv, kind='stable'); starts = np.searchsorted(ginv[order], np.arange(len(gfirst) + 1))
        mem = lambda g: order[starts[g]:starts[g + 1]]
        T2 = I2.reshape(-1, 3); out = np.empty_like(T2)
        for t, (a_, b_, c_) in enumerate(orig[T2]):
            A, Bm, Cm = mem(a_), mem(b_), mem(c_)
            if len(A) == 1 and len(Bm) == 1 and len(Cm) == 1: out[t] = (A[0], Bm[0], Cm[0]); continue
            best, bc = None, 1e9
            for x, y, z in itertools.product(A, Bm, Cm):
                c = np.abs(UV[x] - UV[y]).sum() + np.abs(UV[y] - UV[z]).sum() + np.abs(UV[z] - UV[x]).sum()
                if c < bc: bc, best = c, (x, y, z)
            out[t] = best
        used, I = np.unique(out.ravel(), return_inverse=True); I = I.ravel()
        P, N, UV, Jn, Wt = P[used], N[used], UV[used], Jn[used], Wt[used]
    else: P, N, UV, Jn, Wt, I = P2, N[orig], UV[orig], Jn[orig], Wt[orig], I2
print('triangles', nt0, '->', len(I) // 3)

# ---- write: same skeleton, one skinned mesh, one material ----
blob = bytearray(); views, accs = [], []
def view(data, target=None):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), **({'target': target} if target else {})}); blob.extend(data); return len(views) - 1
def put(arr, typ, comp=5126, target=34962):
    a = {'bufferView': view(np.ascontiguousarray(arr).tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3' and comp == 5126: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
nodes = [dict(n) for n in J['nodes']]; skin = dict(J['skins'][0])
ib = acc(skin['inverseBindMatrices']).astype(np.float32); skin['inverseBindMatrices'] = put(ib, 'MAT4')
Wt = Wt / np.maximum(1e-9, Wt.sum(1, keepdims=True))
big = len(P) > 65535
prim = {'attributes': {'POSITION': put(P.astype(np.float32), 'VEC3'), 'NORMAL': put(N.astype(np.float32), 'VEC3'), 'TEXCOORD_0': put(UV.astype(np.float32), 'VEC2'),
                       'JOINTS_0': put(Jn.astype(np.uint16), 'VEC4', 5123), 'WEIGHTS_0': put(Wt.astype(np.float32), 'VEC4')},
        'indices': put(I.astype(np.uint32 if big else np.uint16), 'SCALAR', 5125 if big else 5123, 34963), 'material': 0}
mesh_nodes = [i for i, n in enumerate(nodes) if 'mesh' in n]
for i in mesh_nodes: nodes[i].pop('mesh', None); nodes[i].pop('skin', None)
nodes[mesh_nodes[0]]['mesh'] = 0; nodes[mesh_nodes[0]]['skin'] = 0; nodes[mesh_nodes[0]]['name'] = 'body'
bio = io.BytesIO(); atlas.save(bio, 'JPEG', quality=90)
G = {'asset': {'version': '2.0', 'generator': 'nah hero_pack.py'}, 'scene': 0, 'scenes': J['scenes'], 'nodes': nodes, 'meshes': [{'name': 'body', 'primitives': [prim]}], 'skins': [skin],
     'materials': [{'name': 'hero', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.8}}],
     'images': [{'bufferView': view(bio.getvalue()), 'mimeType': 'image/jpeg'}], 'textures': [{'source': 0, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
     'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
while len(blob) % 4: blob.append(0)
G['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('packed', dst, round(len(blob) / 1e6, 2), 'MB')
