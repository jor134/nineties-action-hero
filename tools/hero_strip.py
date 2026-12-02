# Strip parts of a material's mesh by texture region (triangles whose UV centre falls in a drop box are removed).
# Used to take the helmet, goggles and balaclava off the S.W.A.T. Operator head so the hero shows his face.
# usage: python3 tools/hero_strip.py in.glb out.glb MATERIAL "u0,v0,u1,v1;u0,v0,u1,v1;..."
import sys, json, struct
import numpy as np

src, dst, MAT, boxes = sys.argv[1], sys.argv[2], sys.argv[3], [tuple(map(float, b.split(','))) for b in sys.argv[4].split(';') if b]
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
d = open(src, 'rb').read(); L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + L]); b0 = 20 + L + 8
B = bytearray(d[b0:b0 + struct.unpack('<I', d[20 + L:24 + L])[0]])

def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0); isz = np.dtype(dt).itemsize * n
    if stride and stride != isz:
        raw = np.frombuffer(bytes(B), np.uint8, a['count'] * stride, off).reshape(a['count'], stride)[:, :isz]
        return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], n).copy()
    return np.frombuffer(bytes(B), dt, a['count'] * n, off).reshape(a['count'], n).copy()

mi = next(i for i, m in enumerate(j['materials']) if m.get('name', '').startswith(MAT))
cut = 0
for m in j['meshes']:
    for p in m['primitives']:
        if p.get('material') != mi: continue
        I = acc(p['indices']).reshape(-1, 3); uv = acc(p['attributes']['TEXCOORD_0'])
        c = uv[I].mean(1); drop = np.zeros(len(I), bool)
        for u0, v0, u1, v1 in boxes: drop |= (c[:, 0] >= u0) & (c[:, 0] <= u1) & (c[:, 1] >= v0) & (c[:, 1] <= v1)
        keep = I[~drop].astype(np.uint32).ravel(); cut += int(drop.sum())
        while len(B) % 4: B.append(0)
        off = len(B); B.extend(keep.tobytes())
        j['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': keep.nbytes, 'target': 34963})
        j['accessors'].append({'bufferView': len(j['bufferViews']) - 1, 'componentType': 5125, 'count': int(keep.size), 'type': 'SCALAR'})
        p['indices'] = len(j['accessors']) - 1
print('removed', cut, 'triangles from', MAT)
while len(B) % 4: B.append(0)
j['buffers'] = [{'byteLength': len(B)}]
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(B)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
