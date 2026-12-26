#!/usr/bin/env python3
"""Bake soft light into the maps (25 Dec, Jordan: "just baking the maps", released to everyone).
   python3 tools/bake_map.py [jungle dam city prison futurecity battlefield cave]     (all: about 10 minutes on 2 cores)
Every point of the map gets a colour (COLOR_0) for the light its surroundings leave it: corners, under ledges and between props darker,
tinted by what is next to it, interiors dimmer away from windows and doors, glowing signs and lamps lighting what is near. The game
multiplies it over the live sun and lamps (js/game/game.js bakeMats, pipelines "Baked Lit ..."). Big flat faces are cut finer where the
shading changes across them (at most EXTRA more triangles). Run it again after a map's own build tool: it starts from the file as it is
(an earlier bake is dropped; its cuts stay, so prefer a fresh build). Then: python3 tools/texel_table.py"""
import sys, json, struct, io, os, re, ctypes, subprocess, tempfile, time
import numpy as np
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); A = os.path.join(ROOT, 'static/assets/')
# files baked together (they stand in the same place); 'alone': the city's kit buildings, each used many times, on a floor of their own
MAPS = {'jungle': dict(files=['jungle.glb'], near=1.6, far=9, indoor=.35, sun=(.92, .2, -.25)), 'dam': dict(files=['dam.glb'], near=2.2, far=14, indoor=.45, sun=(-.45, .8, -.4)), 'city': dict(files=['city.glb'], near=1.8, far=12, indoor=.42, sun=(.45, .8, -.4)),
  'city_bld': dict(files=['city_bld.glb'], near=1.8, far=12, indoor=.2, sun=(.45, .8, -.4), alone=True), 'prison': dict(files=['prison.glb'], extra=2500, near=1.6, far=10, indoor=.4, sun=(.35, .85, -.4)), 'prisonpvp': dict(files=['prisonpvp.glb'], extra=2500, near=1.6, far=10, indoor=.4, sun=(.35, .85, -.4)), 'futurecity': dict(files=['futurecity.glb', 'futurecity_near_a.glb', 'futurecity_near_b.glb'], near=1.8, far=14, indoor=.4, sun=(.4, .8, -.35)),
  'battlefield': dict(files=['battlefield.glb'], near=1.8, far=12, indoor=.42, sun=(-.35, .75, .45)), 'cave': dict(files=['cave.glb'], near=2, far=12, indoor=.42, sun=(.45, .8, -.35))}
SKIP = re.compile(r'(^|-)(water|water_far|sky|decals)(-|$)|^dam-far|^far$')   # not baked (the dam's painted mountains, see-through things)
GHOST = re.compile(r'(wire|fence|glass|decals|water|cable|chain|net)')     # lets light through: casts no shade
PLANT = re.compile(r'(banana|veg|palm|tree|leaf|grass|forest|bamboo|camo)')
GLOW = re.compile(r'(glow-([0-9a-f]{6})|lamp_on|-lit(-|$)|neon|fire|lava)')
EXTRA, GAMMA, FLOOR = .09, .85, .3
_d = tempfile.mkdtemp(); subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', '-o', _d + '/b.so', os.path.join(ROOT, 'tools/bake_map.c'), '-lm']); L = ctypes.CDLL(_d + '/b.so')
F = lambda a: a.ctypes.data_as(ctypes.POINTER(ctypes.c_float))
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

class Glb:
    def __init__(s, f):
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.f, s.j, s.b = f, json.loads(b[20:20 + n]), b[28 + n:]; j = s.j; s.prims = []
        par = {}; [par.setdefault(c, i) for i, nd in enumerate(j['nodes']) for c in nd.get('children', [])]
        def mat(i):
            nd = j['nodes'][i]
            if 'matrix' in nd: M = np.array(nd['matrix'], float).reshape(4, 4).T
            else:
                x, y, z, w = nd.get('rotation', [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
                M = np.eye(4); M[:3, :3] = R * np.array(nd.get('scale', [1, 1, 1])); M[:3, 3] = nd.get('translation', [0, 0, 0])
            return mat(par[i]) @ M if i in par else M
        own = {}
        for i, nd in enumerate(j['nodes']):
            if 'mesh' in nd: assert nd['mesh'] not in own, 'a mesh used twice'; own[nd['mesh']] = i
        for mi, m in enumerate(j['meshes']):
            if mi not in own: continue
            M = mat(own[mi]); nm = j['nodes'][own[mi]].get('name', '')
            for p in m['primitives']:
                a = {k: s.acc(v) for k, v in p['attributes'].items() if k != 'COLOR_0'}; mt = j['materials'][p['material']] if 'material' in p else {}
                W = a['POSITION'] @ M[:3, :3].T + M[:3, 3]; Nw = a['NORMAL'] @ np.linalg.inv(M[:3, :3]); Nw /= np.linalg.norm(Nw, axis=1, keepdims=True) + 1e-12
                s.prims.append(dict(p=p, a=a, idx=s.acc(p['indices']).reshape(-1, 3).astype(np.int64), W=W.astype(np.float32), N=Nw.astype(np.float32), name=nm, mat=mt.get('name', ''), col=s.color(mt), skip=bool(SKIP.search(nm) or SKIP.search(mt.get('name', '')))))
    def acc(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); n = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or t.itemsize * n
        r = np.ndarray((a['count'], n), t, s.b, o, (st, t.itemsize)).copy(); assert 'sparse' not in a
        return (r[:, 0] if n == 1 else r)
    def color(s, m):
        from PIL import Image
        q = m.get('pbrMetallicRoughness', {}); c = np.array(q.get('baseColorFactor', [1, 1, 1, 1])[:3], float); t = q.get('baseColorTexture')
        if t is not None:
            if not hasattr(s, 'tc'): s.tc = {}
            k = s.j['textures'][t['index']]['source']
            if k not in s.tc: v = s.j['bufferViews'][s.j['images'][k]['bufferView']]; o = v.get('byteOffset', 0); s.tc[k] = np.asarray(Image.open(io.BytesIO(s.b[o:o + v['byteLength']])).convert('RGB').resize((64, 64)), float) / 255
            s.pal = s.tc[k]; c = c * s.tc[k].reshape(-1, 3).mean(0)
        g = GLOW.search(m.get('name', '')); s_ = (np.array([int(g[2][i:i + 2], 16) for i in (0, 2, 4)]) / 255 if g and g[2] else np.array([1, .86, .6])) if g else np.zeros(3)
        return c.astype(np.float32), s_.astype(np.float32)
    def save(s):
        j = s.j; out = bytearray(); bv = []; ac = []
        def view(raw, **k):
            while len(out) % 4: out.append(0)
            bv.append(dict(buffer=0, byteOffset=len(out), byteLength=len(raw), **k)); out.extend(raw); return len(bv) - 1
        def put(a, ct, ty, **k): a = np.ascontiguousarray(a.astype(CT[ct])); ac.append(dict(bufferView=view(a.tobytes()), componentType=ct, count=len(a), type=ty, **k)); return len(ac) - 1
        for q in s.prims:
            at = {}
            for k, a in q['a'].items(): at[k] = put(a, 5126, 'VEC%d' % a.shape[1], **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if k == 'POSITION' else {}))
            if q.get('C') is not None: at['COLOR_0'] = put(np.hstack([q['C'], np.full((len(q['C']), 1), 255)]), 5121, 'VEC4', normalized=True)
            q['p']['attributes'] = at; n = len(q['a']['POSITION']); q['p']['indices'] = put(q['idx'].reshape(-1), 5123 if n < 65536 else 5125, 'SCALAR')
        for im in j.get('images', []): v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = view(s.b[o:o + v['byteLength']])
        assert not j.get('animations') and not j.get('skins'); j['bufferViews'], j['accessors'], j['buffers'] = bv, ac, [dict(byteLength=len(out) + (-len(out) % 4))]; out.extend(b'\0' * (-len(out) % 4))
        t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); open(s.f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + out)

def scene(pr, alone):   # what casts shade
    P, C, E = [], [], []
    for q in pr:
        if GHOST.search(q['name']) or GHOST.search(q['mat']) or (q['skip']): continue
        t = q['W'][q['idx']].reshape(-1, 9); P.append(t); c = np.repeat(q['col'][0][None], len(t), 0)
        if q['mat'] in ('fc-pal', 'fc-satin', 'fc-gloss') and 'TEXCOORD_0' in q['a'] and q['pal'] is not None: u = q['a']['TEXCOORD_0'][q['idx'][:, 0]] % 1; c = q['pal'][(u[:, 1] * 63.99).astype(int), (u[:, 0] * 63.99).astype(int)]   # colours from a palette picture
        C.append(c); E.append(np.repeat(q['col'][1][None], len(t), 0))
    if alone: x = 400.; P.append(np.array([[-x, 0, -x, x, 0, x, x, 0, -x], [-x, 0, -x, -x, 0, x, x, 0, x]])); C.append(np.full((2, 3), .4)); E.append(np.zeros((2, 3)))
    P, C, E = (np.ascontiguousarray(np.concatenate(a), np.float32) for a in (P, C, E)); L.build(len(P), F(P), F(C), F(E)); return P, C, E

def light(P, N, o, rays):
    key = np.round(np.hstack([P * 200, N * 20])).astype(np.int64); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); p, n = np.ascontiguousarray(P[i], np.float32), np.ascontiguousarray(N[i], np.float32); r = np.zeros((len(p), 4), np.float32)
    L.trace(len(p), F(p), F(n), rays, ctypes.c_float(o['near']), ctypes.c_float(o['far']), ctypes.c_float(o['indoor']), F(r)); return r[inv.reshape(-1)]

def pulled(q):   # sample a little inside the faces, not on their rims (which sit in walls)
    W, I = q['W'], q['idx']; c = W[I].mean(1); d = np.zeros_like(W); w = np.zeros(len(W))
    for k in range(3): v = c - W[I[:, k]]; l = np.linalg.norm(v, axis=1); np.add.at(d, I[:, k], v / (l[:, None] + 1e-6)); np.add.at(w, I[:, k], 1); q['m'] = np.minimum(q.get('m', np.full(len(W), 9.)) if len(q.get('m', [])) == len(W) else np.full(len(W), 9.), 9.); np.minimum.at(q['m'], I[:, k], l)
    return W + d / np.maximum(w, 1)[:, None] * np.minimum(.07, q['m'] * .3)[:, None]

def split(q, bad):   # cut the marked edges (keys of sorted vertex pairs) in the middle
    I = q['idx']; mid = {}; tri = []; add = []; n0 = len(q['W']); M = lambda a, b: mid.get((a, b) if a < b else (b, a))
    for a, b in bad: mid[(a, b)] = n0 + len(add); add.append((a, b))
    ks = np.array([a * 10**9 + b for a, b in bad]); hit = np.zeros(len(I), bool)
    for x, y in ((0, 1), (1, 2), (2, 0)): lo, hi = np.minimum(I[:, x], I[:, y]), np.maximum(I[:, x], I[:, y]); hit |= np.isin(lo * 10**9 + hi, ks)
    for a, b, c in I[hit].tolist():
        for _ in range(3):   # turn it so the first edge is a marked one and, with two, the last is not
            if M(a, b) is not None and (M(c, a) is None or M(b, c) is not None): break
            a, b, c = b, c, a
        ab, bc, ca = M(a, b), M(b, c), M(c, a)
        if bc is None: tri += [(a, ab, c), (ab, b, c)]
        elif ca is None: tri += [(ab, b, bc), (a, ab, bc), (a, bc, c)]
        else: tri += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
    e = np.array(add); mix = lambda X: np.concatenate([X, (X[e[:, 0]] + X[e[:, 1]]) / 2]).astype(X.dtype)
    for k in q['a']: q['a'][k] = mix(q['a'][k])
    q['W'], q['N'] = mix(q['W']), mix(q['N']); q['N'] /= np.linalg.norm(q['N'], axis=1, keepdims=True) + 1e-12; q['idx'] = np.concatenate([I[~hit], np.array(tri, np.int64)]); q.pop('m', None)

def refine(pr, o, budget):
    used = 0
    for it in range(6):
        cand = []
        for qi, q in enumerate(pr):
            if q['skip'] or len(q['W']) > 60000 or PLANT.search(q['name']): continue   # (leaves are small and many: their own points will do)
            I = q['idx']; e = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0); W, N = q['W'], q['N']; l = np.linalg.norm(W[e[:, 0]] - W[e[:, 1]], axis=1); e = e[l > 1.1]; l = l[l > 1.1]
            if len(e): cand.append((qi, e, l))
        if not cand: break
        P = [];Nn = []
        for qi, e, l in cand:
            W, N = pr[qi]['Wp'] if False else pr[qi]['W'], pr[qi]['N']
            for f in (0.03, .25, .5, .75, .97): P.append(W[e[:, 0]] * (1 - f) + W[e[:, 1]] * f); Nn.append(N[e[:, 0]] * (1 - f) + N[e[:, 1]] * f)
        r = light(np.concatenate(P), np.concatenate(Nn), o, 49); g = r[:, 1].clip(0, 1); at = 0; allc = []
        for qi, e, l in cand:
            n = len(e); v = [g[at + k * n:at + k * n + n] for k in range(5)]; bk = [r[at + k * n:at + k * n + n, 3] > .3 for k in range(5)]; at += 5 * n; er = np.zeros(n)
            for k, f in ((1, .25), (2, .5), (3, .75)): er = np.maximum(er, np.where(bk[k] | (bk[0] & bk[4]), 0, abs(v[k] - (v[0] * (1 - f) + v[4] * f))))
            ok = er > .075; allc += [(float(er[i] * min(l[i], 8) ** .7), qi, int(e[i, 0]), int(e[i, 1])) for i in np.nonzero(ok)[0]]
        allc.sort(reverse=True); room = int((budget - used) / 2 / max(1, 1.0)); allc = allc[:room]
        if len(allc) < 12: break
        by = {}; [by.setdefault(qi, []).append((a, b)) for _, qi, a, b in allc]; t0 = sum(len(q['idx']) for q in pr)
        for qi, b in by.items(): split(pr[qi], b)
        used += sum(len(q['idx']) for q in pr) - t0
    return used

def shade(pr, o, rays):
    todo = [q for q in pr if not q['skip']]; r = light(np.concatenate([pulled(q) for q in todo]), np.concatenate([q['N'] for q in todo]), o, rays); at = 0; mean = []
    for q in todo:
        n = len(q['W']); c, bad = r[at:at + n, :3].copy(), r[at:at + n, 3] > .35; at += n; I = q['idx']; e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
        for _ in range(30):   # points inside something take their seen neighbours'
            if not bad.any() or bad.all(): break
            u = e[bad[e[:, 0]] & ~bad[e[:, 1]]]
            if not len(u): break
            s = np.zeros((n, 3)); w = np.zeros(n); np.add.at(s, u[:, 0], c[u[:, 1]]); np.add.at(w, u[:, 0], 1); k = w > 0; c[k] = s[k] / w[k][:, None]; bad[k] = False
        g = GLOW.search(q['mat']); c = np.ones_like(c) if g else np.maximum(c, FLOOR).clip(0, 1) ** GAMMA; q['C'] = np.round(c * 255 / 3).astype(int) * 3; q['C'] = q['C'].clip(0, 255); mean.append(c.mean() * n)
    return sum(mean) / at

def bake(name, rays=324):
    o = MAPS[name]; t = time.time(); L.sun(*[ctypes.c_float(x) for x in o['sun']]); G = [Glb(A + f) for f in o['files']]
    for g in G:
        for q, p in zip(g.prims, g.prims): t_ = g.j['materials'][q['p']['material']].get('pbrMetallicRoughness', {}).get('baseColorTexture') if 'material' in q['p'] else None; q['pal'] = g.tc[g.j['textures'][t_['index']]['source']] if t_ else None
    pr = [q for g in G for q in g.prims]; n0 = sum(len(q['idx']) for q in pr); far = [q for q in pr if q['name'].startswith('fc-far')]; near = [q for q in pr if q['name'].startswith('fc-near')]; rest = [q for q in pr if not q['name'].startswith(('fc-far', 'fc-near'))] if near else pr
    if o.get('alone'):   # each kind of building by itself
        kinds = {}; [kinds.setdefault(q['name'].split('-bld-')[-1], []).append(q) for q in pr]; m = []
        for k, ps in kinds.items(): keep = scene(ps, True); refine(ps, o, EXTRA * sum(len(q['idx']) for q in ps)); m.append(shade(ps, o, rays))
        m = float(np.mean(m))
    elif near: keep = scene(rest + near, False); refine(rest, o, EXTRA * sum(len(q['idx']) for q in rest)); m = shade(rest + near, o, rays); keep = scene(rest + far, False); refine(far, o, len(sum([q['idx'].tolist() for q in far], []))); shade(far, o, rays)
    else: keep = scene(pr, False); refine(pr, o, o.get('extra') or max(6000, EXTRA * n0)); m = shade(pr, o, rays)
    for g in G: g.save()
    print(name, 'triangles', n0, '->', sum(len(q['idx']) for q in pr), 'mean light %.2f' % m, '%.0f s' % (time.time() - t), flush=True)
if __name__ == '__main__':
    ns = sys.argv[1:] or list(MAPS)
    for n in ns + (['city_bld'] if 'city' in ns and 'city_bld' not in ns else []): bake(n)
