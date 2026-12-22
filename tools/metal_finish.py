# A steel finish for a hero whose plates are one flat colour (22 Dec, Policebot; Jordan: "more sheen, like GP-T800's"). The headset
# has no live reflections, so they are painted: bright and dark bands by which way each spot faces (a bright sky, a hard dark horizon,
# a duller ground, streaks round the limbs), darker where parts sit close together (measured from 96 sides). Skin, eyes and mouth are
# left alone; dark rubber gets a little of it. The moving highlight is the material's (heroes.js `gloss`, game.js tuneMaterials).
# Always from the model without the finish: git show a3b8fde:static/assets/models/hero_policebot.glb (and mid/, lo/)
# usage: python3 tools/metal_finish.py in.glb out.glb   (full, mid);   python3 tools/metal_finish.py lo_in.glb full_in.glb lo_out.glb   (the light copy)
import sys, io, json, struct, os, subprocess, tempfile, ctypes
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
C = r'''
#include <math.h>
#include <string.h>
#define MIN3(a,b,c) fminf(a,fminf(b,c))
#define MAX3(a,b,c) fmaxf(a,fmaxf(b,c))
/* triangles (x,y,z in pixels) into a depth map: the nearest z wins; attr: 'na' numbers a corner, laid down with it (may be 0) */
void ras(const float*v,const float*at,int na,int n,int w,int h,float*Z,float*A,int over){
 for(int t=0;t<n;t++){const float*p=v+t*9;float d=(p[3]-p[0])*(p[7]-p[1])-(p[6]-p[0])*(p[4]-p[1]);if(fabsf(d)<1e-9f)continue;
  int x0=fmaxf(0,floorf(MIN3(p[0],p[3],p[6])-over)),x1=fminf(w-1,ceilf(MAX3(p[0],p[3],p[6])+over)),y0=fmaxf(0,floorf(MIN3(p[1],p[4],p[7])-over)),y1=fminf(h-1,ceilf(MAX3(p[1],p[4],p[7])+over));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float X=x+.5f,Y=y+.5f;float b=((X-p[0])*(p[7]-p[1])-(p[6]-p[0])*(Y-p[1]))/d,c=((p[3]-p[0])*(Y-p[1])-(X-p[0])*(p[4]-p[1]))/d,a=1-b-c;
   if(a<0||b<0||c<0)continue; float z=a*p[2]+b*p[5]+c*p[8];int i=y*w+x;if(z<Z[i]){Z[i]=z;for(int k=0;k<na;k++)A[i*na+k]=a*at[t*3*na+k]+b*at[(t*3+1)*na+k]+c*at[(t*3+2)*na+k];}}}}
'''
D = tempfile.mkdtemp(); open(D + '/r.c', 'w').write(C); subprocess.run(['gcc', '-O3', '-march=native', '-shared', '-fPIC', D + '/r.c', '-o', D + '/r.so', '-lm'], check=True); L = ctypes.CDLL(D + '/r.so'); P_ = lambda a: a.ctypes.data_as(ctypes.c_void_p)
def ras(v, at, w, h):   # v (n,3,3), at (n,3,k)
    v = np.ascontiguousarray(v, np.float32); at = np.ascontiguousarray(at, np.float32); k = at.shape[2]; Z = np.full((h, w), 1e9, np.float32); A = np.zeros((h, w, max(k, 1)), np.float32); L.ras(P_(v), P_(at), k, len(v), w, h, P_(Z), P_(A), 1); return Z, A
def load(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]; p = J['meshes'][0]['primitives'][0]
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 0)
        if s and s != k * dt().itemsize: return np.frombuffer(B, np.uint8, s * a['count'], o).reshape(-1, s)[:, :k * dt().itemsize].copy().view(dt).reshape(-1, k)
        return np.frombuffer(B, dt, a['count'] * k, o).reshape(-1, k)
    A = p['attributes']; I = acc(p['indices']).reshape(-1, 3); iv = J['images'][0]['bufferView']; v = J['bufferViews'][iv]; im = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')
    return J, B, acc(A['POSITION']).astype(float), acc(A['NORMAL']).astype(float), acc(A['TEXCOORD_0']).astype(float), I, im, iv
def save(f, J, B, iv, im):
    s = io.BytesIO(); im.save(s, 'JPEG', quality=93, subsampling=0); out = b''; J = json.loads(json.dumps(J))
    for i, v in enumerate(J['bufferViews']):
        d = s.getvalue() if i == iv else B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d + b'\0' * (-len(d) % 4)
    J['buffers'][0]['byteLength'] = len(out); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + out)
def occlusion(P, N, I, dirs=96, S=700):   # how much of the open sky each corner sees, by depth maps from all round
    g = (1 + 5 ** .5) / 2; k = np.arange(dirs) + .5; ph = np.arccos(1 - 2 * k / dirs); th = 2 * np.pi * k / g; W = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1)
    c = (P.min(0) + P.max(0)) / 2; r = np.linalg.norm(P - c, axis=1).max(); s = S / 2 / r; see, tot = np.zeros(len(P)), np.zeros(len(P))
    for d in W:   # d: toward the light
        u = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); q = np.stack([(P - c) @ u * s + S / 2, (P - c) @ v * s + S / 2, -(P - c) @ d], 1); Z, _ = ras(q[I], np.zeros((len(I), 3, 0)), S, S)
        n = N @ d; o = P + N * r * .006; X = np.clip(((o - c) @ u * s + S / 2).astype(int), 0, S - 1); Y = np.clip(((o - c) @ v * s + S / 2).astype(int), 0, S - 1); f = np.clip(n, 0, None); tot += f; see += f * (-(o - c) @ d <= Z[Y, X] + r * .006)
    return see / np.maximum(tot, 1e-6)
EL, EV = [-1, -.55, -.12, -.03, .05, .22, .5, .8, 1.3], [.34, .46, .2, .12, .9, 1, .66, .78, .95]   # ground, horizon, sky
def steel(n):   # 0..1: what polished steel facing that way would show. The same left and right (mirrored parts share their picture)
    n = n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6); az = np.arctan2(np.abs(n[..., 0]), n[..., 2]); e = n[..., 1] + .5 * np.cos(4.4 * (az - .5)) * np.sqrt(np.clip(1 - n[..., 1] ** 2, 0, 1))
    return np.interp(e, EL, EV)
def finish(src, dst):
    J, B, P, N, U, I, im, iv = load(src); W = im.size[0]
    # his normals came with front and back swapped (z): light from the front lit his back. Turned to agree with the triangles
    g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); fit = lambda n: (g * n[I].mean(1)).sum() / np.linalg.norm(g, axis=1).sum()
    if fit(N * [1, 1, -1]) > fit(N) + .3:
        N = N * [1, 1, -1]; a = J['accessors'][J['meshes'][0]['primitives'][0]['attributes']['NORMAL']]; v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); B = bytearray(B)
        assert not v.get('byteStride') or v['byteStride'] == 12; B[o:o + 12 * a['count']] = N.astype(np.float32).tobytes(); B = bytes(B); print('normals turned: agree', round(float(fit(N)), 2))
    T = np.asarray(im).astype(float) / 255; ao = occlusion(P, N, I)
    uv = np.concatenate([U * W, np.zeros((len(U), 1))], 1); Z, A = ras(uv[I], np.concatenate([N, ao[:, None]], 1)[I], W, W); on = Z < 1e8
    from scipy.ndimage import distance_transform_edt
    ix = distance_transform_edt(~on, return_distances=False, return_indices=True); A = A[ix[0], ix[1]]   # carried out past the islands' edges
    s = steel(A[..., :3]); s = gaussian_filter(s, W / 700); a = np.clip(A[..., 3], 0, 1) ** 1.25
    lum = T.max(-1); y, x = np.mgrid[0:W, 0:W] / W; skin = (y > .5) & (y < .66) & (x > .588); metal = np.clip((lum - .3) / .14, 0, 1) * ~skin; dark = (1 - metal) * ~skin
    rng = np.random.default_rng(3); br = gaussian_filter(rng.normal(size=(W, W)), [.4, W / 90]); br /= br.std()
    hue = T / np.maximum(lum[..., None], 1e-3); hue = hue ** 1.15; m = (.19 + .68 * s) * (.3 + .7 * a) * (.8 + .2 * np.clip(lum / .6, 0, 1.2)) * (1 + .018 * br)
    k = (.62 + .75 * s ** 2) * (.45 + .55 * a); out = T * (skin[..., None]) + metal[..., None] * hue * m[..., None] + dark[..., None] * T * k[..., None]
    save(dst, J, B, iv, Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))); print(dst, W, 'px, plates', round(float(metal[on].mean()) * 100), '% of the skin')
# The light copy is welded: its texture coordinates smear across islands (one flat grey hid it), so a painted plate comes out in
# blotches. Its picture is a table instead: across, how bright a mirror that corner is (steel()'s own number); down, how open it is; one
# table a colour (steel, blue, rubber, black), the skin keeping its own picture. Colours come from the full model, not its own texture
def light(src, full, dst):
    from scipy.spatial import cKDTree
    J, B, P, N, U, I, im, iv = load(src); JF, BF, PF, NF, UF, IF, imF, _ = load(full); g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); fit = lambda n: (g * n[I].mean(1)).sum()
    if fit(N * [1, 1, -1]) > fit(N): N = N * [1, 1, -1]
    T = np.asarray(imF).astype(float) / 255; S = T.shape[0]; bc = np.array([[1 / 3] * 3, [.7, .15, .15], [.15, .7, .15], [.15, .15, .7]]); cu = np.einsum('kj,ijd->kid', bc, UF[IF]).reshape(-1, 2); cp = np.einsum('kj,ijd->kid', bc, PF[IF]).reshape(-1, 3)
    c = T[np.clip((cu[:, 1] * S).astype(int), 0, S - 1), np.clip((cu[:, 0] * S).astype(int), 0, S - 1)]; lum = c.max(1); skin = (cu[:, 1] > .5) & (cu[:, 1] < .66) & (cu[:, 0] > .588)
    K = np.where(skin, 4, np.where(lum > .36, np.where(c[:, 2] - c[:, 0] > .07, 1, 0), np.where(lum > .1, 2, 3))); own = cKDTree(cp).query(P[I].mean(1), k=5)[1]; kt = np.array([np.bincount(r, minlength=5).argmax() for r in K[own]])
    col = [np.median(c[K == k], 0) if (K == k).any() else np.array([.6] * 3) for k in range(4)]; ao = occlusion(P, N, I); W = 512; pic = np.asarray(im.resize((W, W), Image.LANCZOS)).astype(float) / 255; pic[:240] = 0
    n = N / np.linalg.norm(N, axis=1, keepdims=True); az = np.arctan2(np.abs(n[:, 0]), n[:, 2]); e = n[:, 1] + .5 * np.cos(4.4 * (az - .5)) * np.sqrt(np.clip(1 - n[:, 1] ** 2, 0, 1)); D_ = 116; ee, aa = np.meshgrid(np.linspace(-1.2, 1.2, D_), np.linspace(0, 1, D_))
    ss = np.interp(ee, EL, EV); a = aa ** 1.25
    for k in range(4):
        h = col[k] / max(col[k].max(), 1e-3); l = col[k].max(); t = h ** 1.15 * ((.19 + .68 * ss) * (.3 + .7 * a) * (.8 + .2 * min(l / .6, 1.2)))[..., None] if k < 2 else col[k] * ((.62 + .75 * ss ** 2) * (.45 + .55 * a))[..., None]
        x0 = k * 128 + 6; pic[6:6 + D_, x0:x0 + D_] = t; pic[:6, x0:x0 + D_] = t[0]; pic[6 + D_:12 + D_, x0:x0 + D_] = t[-1]; pic[:12 + D_, x0 - 6:x0] = pic[:12 + D_, x0:x0 + 1]; pic[:12 + D_, x0 + D_:x0 + D_ + 6] = pic[:12 + D_, x0 + D_ - 1:x0 + D_]
    key = np.stack([I.ravel(), np.repeat(kt, 3)], 1); uq, inv = np.unique(key, axis=0, return_inverse=True); v, k = uq[:, 0], uq[:, 1]; u2 = U[v].copy(); q = k < 4
    u2[q] = np.stack([(k[q] * 128 + 6 + .5 + (np.clip(e[v[q]], -1.2, 1.2) + 1.2) / 2.4 * (D_ - 1)) / W, (6 + .5 + np.clip(ao[v[q]], 0, 1) * (D_ - 1)) / W], 1)
    # skin corners whose own coordinates smear out of the face's picture: the full model's nearest
    f = np.where(~q)[0]; fs = np.unique(IF[(K[:len(IF)] == 4)]); u2[f] = UF[fs[cKDTree(PF[fs]).query(P[v[f]])[1]]]
    A = J['meshes'][0]['primitives'][0]['attributes']; idx = J['meshes'][0]['primitives'][0]['indices']; new = {}
    for nm, i in A.items():
        a_ = J['accessors'][i]; w = J['bufferViews'][a_['bufferView']]; sz = {5126: 4, 5123: 2, 5125: 4, 5121: 1}[a_['componentType']] * {'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a_['type']]; assert w.get('byteStride', sz) == sz; o = w.get('byteOffset', 0) + a_.get('byteOffset', 0)
        new[a_['bufferView']] = {'NORMAL': N[v].astype(np.float32), 'TEXCOORD_0': u2.astype(np.float32)}.get(nm, np.frombuffer(B, np.uint8, sz * a_['count'], o).reshape(-1, sz)[v]).tobytes(); a_['count'] = len(v); a_['byteOffset'] = 0
    a_ = J['accessors'][idx]; a_['componentType'] = 5125 if len(v) > 65535 else 5123; a_['byteOffset'] = 0; new[a_['bufferView']] = inv.ravel().astype(np.uint32 if len(v) > 65535 else np.uint16).tobytes(); assert len(new) == len(A) + 1
    out = b''
    for i, w in enumerate(J['bufferViews']):
        d = new[i] if i in new else B[w.get('byteOffset', 0):w.get('byteOffset', 0) + w['byteLength']]; w['byteOffset'] = len(out); w['byteLength'] = len(d); out += d + b'\0' * (-len(d) % 4)
    save(dst, J, out, iv, Image.fromarray((np.clip(pic, 0, 1) * 255).astype(np.uint8))); print(dst, 'corners', len(P), '->', len(v), 'triangles by colour', np.bincount(kt, minlength=5))
if __name__ == '__main__': light(*sys.argv[1:4]) if len(sys.argv) > 3 else finish(sys.argv[1], sys.argv[2])
