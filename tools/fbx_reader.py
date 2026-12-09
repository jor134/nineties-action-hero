# Minimal binary FBX (7.x) reader: the node tree, plus helpers for the parts a Mixamo rig download uses
# (meshes, bones, skin clusters, embedded textures, connections). No Blender or FBX SDK needed.
import struct, zlib
import numpy as np

class Node:
    __slots__ = ('name', 'props', 'kids')
    def __init__(s, name, props, kids): s.name, s.props, s.kids = name, props, kids
    def find(s, n): return next((k for k in s.kids if k.name == n), None)
    def all(s, n): return [k for k in s.kids if k.name == n]
    def __repr__(s): return f'<{s.name} {s.props[:3]!r}>'

_ARR = {'f': ('<f4', 4), 'd': ('<f8', 8), 'l': ('<i8', 8), 'i': ('<i4', 4), 'b': ('u1', 1)}
def _prop(d, o):
    t = chr(d[o]); o += 1
    if t == 'Y': return struct.unpack_from('<h', d, o)[0], o + 2
    if t == 'C': return bool(d[o]), o + 1
    if t == 'I': return struct.unpack_from('<i', d, o)[0], o + 4
    if t == 'F': return struct.unpack_from('<f', d, o)[0], o + 4
    if t == 'D': return struct.unpack_from('<d', d, o)[0], o + 8
    if t == 'L': return struct.unpack_from('<q', d, o)[0], o + 8
    if t in 'SR':
        n = struct.unpack_from('<I', d, o)[0]; o += 4; b = d[o:o + n]
        return (b.decode('utf8', 'replace') if t == 'S' else bytes(b)), o + n
    if t in _ARR:
        n, enc, clen = struct.unpack_from('<III', d, o); o += 12; raw = d[o:o + clen]
        if enc: raw = zlib.decompress(raw)
        return np.frombuffer(raw, _ARR[t][0], n).copy(), o + clen
    raise ValueError('FBX property type ' + t)

def read(path):
    d = open(path, 'rb').read(); assert d[:18] == b'Kaydara FBX Binary', 'binary FBX only'
    ver = struct.unpack_from('<I', d, 23)[0]; W = 8 if ver >= 7500 else 4; hdr = 25 if W == 8 else 13
    def node(o):
        end, n_p, _ = struct.unpack_from('<QQQ' if W == 8 else '<III', d, o); o += 3 * W
        if end == 0: return None, o + hdr - 3 * W
        nl = d[o]; o += 1; name = d[o:o + nl].decode(); o += nl
        props = []
        for _ in range(n_p): v, o = _prop(d, o); props.append(v)
        kids = []
        while o < end:
            k, o2 = node(o)
            if k is None: o = o2; break
            kids.append(k); o = o2
        return Node(name, props, kids), end
    o, top = 27, []
    while o < len(d) - hdr:
        k, o2 = node(o)
        if k is None: break
        top.append(k); o = o2
    return Node('root', [], top), ver

def props70(n):
    """Properties70 of an object as {name: values}"""
    p = n.find('Properties70'); out = {}
    if p:
        for q in p.all('P'): out[q.props[0]] = q.props[4:]
    return out

def scene(path):
    R, ver = read(path); objs = {}
    for o in R.find('Objects').kids: objs[o.props[0]] = o
    con = [(c.props[0], c.props[1], c.props[2], c.props[3] if len(c.props) > 3 else None) for c in R.find('Connections').all('C')]
    return R, objs, con, ver

def obj_name(n): return n.props[1].split('\x00')[0]
