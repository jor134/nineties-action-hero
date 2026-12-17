/* Which way should each triangle face? For models made to be drawn double-sided (Sketchfab's are) whose faces the headset culls
   from behind (Wonderland draws one side): rays from each triangle's middle over the half-sphere on its front (NR of them, spread
   evenly) and over the half-sphere behind it, against the model's own triangles. Many directions, so a face seen only through a
   gap (the inside of a car body through its vents, of the landmark through its lattice) is found too. A side whose rays get out (miss everything) can be seen from outside.
     0 keep: its front gets out (or neither side does: inside, never seen)
     1 flip: only its back gets out
     2 both: both sides get out (a thin sheet: draw it both ways)
   Reads  in.bin: int32 nt, float32[nt*9]     Writes out.bin: uint8[nt]
   build: gcc -O3 -o face_out tools/face_out.c -lm      usage: ./face_out in.bin out.bin   (tools/futurecity_make.py, tools/fcar_make.py) */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>

static int nt; static float *T; static float mn[3], mx[3], cs[3]; static int G = 96; static int *cstart, *clist;
static int cell(int x, int y, int z) { return (z * G + y) * G + x; }
static int hit(const float *o, const float *d, int skip) {
  /* walk the grid cells along the ray (3D DDA); any triangle hit beyond a hair's breadth stops it */
  float t0 = 0, t1 = 1e30f;
  for (int k = 0; k < 3; k++) {
    if (fabsf(d[k]) < 1e-12f) { if (o[k] < mn[k] || o[k] > mx[k]) return 0; continue; }
    float a = (mn[k] - o[k]) / d[k], b = (mx[k] - o[k]) / d[k]; if (a > b) { float t = a; a = b; b = t; }
    if (a > t0) t0 = a; if (b < t1) t1 = b;
  }
  if (t0 > t1) return 0;
  float p[3]; int c[3], st[3]; float tm[3], td[3];
  for (int k = 0; k < 3; k++) {
    p[k] = o[k] + d[k] * (t0 + 1e-6f); c[k] = (int)((p[k] - mn[k]) / cs[k]); if (c[k] < 0) c[k] = 0; if (c[k] >= G) c[k] = G - 1;
    if (d[k] > 0) { st[k] = 1; tm[k] = t0 + ((mn[k] + (c[k] + 1) * cs[k]) - p[k]) / d[k]; td[k] = cs[k] / d[k]; }
    else if (d[k] < 0) { st[k] = -1; tm[k] = t0 + ((mn[k] + c[k] * cs[k]) - p[k]) / d[k]; td[k] = -cs[k] / d[k]; }
    else { st[k] = 0; tm[k] = 1e30f; td[k] = 1e30f; }
  }
  for (;;) {
    int ci = cell(c[0], c[1], c[2]);
    for (int j = cstart[ci]; j < cstart[ci + 1]; j++) {
      int f = clist[j]; if (f == skip) continue;
      const float *a = T + f * 9, *b = a + 3, *cc = a + 6;
      float e1[3] = { b[0] - a[0], b[1] - a[1], b[2] - a[2] }, e2[3] = { cc[0] - a[0], cc[1] - a[1], cc[2] - a[2] };
      float pv[3] = { d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0] };
      float det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2]; if (fabsf(det) < 1e-14f) continue;
      float inv = 1 / det, tv[3] = { o[0] - a[0], o[1] - a[1], o[2] - a[2] };
      float u = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) * inv; if (u < 0 || u > 1) continue;
      float qv[3] = { tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0] };
      float v = (d[0] * qv[0] + d[1] * qv[1] + d[2] * qv[2]) * inv; if (v < 0 || u + v > 1) continue;
      float t = (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]) * inv; if (t > 1e-4f) return 1;
    }
    int k = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2);
    if (tm[k] > t1) return 0;
    c[k] += st[k]; if (c[k] < 0 || c[k] >= G) return 0; tm[k] += td[k];
  }
}
int main(int argc, char **argv) {
  FILE *f = fopen(argv[1], "rb"); if (!f || fread(&nt, 4, 1, f) != 1) return 1;
  T = malloc((size_t)nt * 36); if (fread(T, 4, (size_t)nt * 9, f) != (size_t)nt * 9) return 1; fclose(f);
  for (int k = 0; k < 3; k++) { mn[k] = 1e30f; mx[k] = -1e30f; }
  for (long i = 0; i < (long)nt * 3; i++) for (int k = 0; k < 3; k++) { float v = T[i * 3 + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
  for (int k = 0; k < 3; k++) { mn[k] -= 0.01f; mx[k] += 0.01f; cs[k] = (mx[k] - mn[k]) / G; }
  int NC = G * G * G; int *cnt = calloc(NC + 1, sizeof(int));
  for (int pass = 0; pass < 2; pass++) {
    if (pass) { cstart = calloc(NC + 1, sizeof(int)); for (int i = 0; i < NC; i++) cstart[i + 1] = cstart[i] + cnt[i]; clist = malloc((size_t)cstart[NC] * sizeof(int)); memset(cnt, 0, NC * sizeof(int)); }
    for (int t = 0; t < nt; t++) {
      int lo[3], hi[3];
      for (int k = 0; k < 3; k++) {
        float a = fminf(T[t * 9 + k], fminf(T[t * 9 + 3 + k], T[t * 9 + 6 + k])), b = fmaxf(T[t * 9 + k], fmaxf(T[t * 9 + 3 + k], T[t * 9 + 6 + k]));
        lo[k] = (int)((a - mn[k]) / cs[k]); hi[k] = (int)((b - mn[k]) / cs[k]); if (lo[k] < 0) lo[k] = 0; if (hi[k] >= G) hi[k] = G - 1;
      }
      for (int z = lo[2]; z <= hi[2]; z++) for (int y = lo[1]; y <= hi[1]; y++) for (int x = lo[0]; x <= hi[0]; x++) {
        int ci = cell(x, y, z); if (pass) clist[cstart[ci] + cnt[ci]] = t; cnt[ci]++;
      }
    }
  }
  unsigned char *out = malloc(nt);
  enum { NR = 40 }; float J[NR][3];   /* directions on the half-sphere (z up): a Fibonacci spiral, cosine-weighted */
  for (int i = 0; i < NR; i++) { float r = sqrtf((i + 0.5f) / NR), a = i * 2.39996323f; J[i][0] = r * cosf(a); J[i][1] = r * sinf(a); J[i][2] = sqrtf(fmaxf(0.f, 1 - r * r)); }
  for (int t = 0; t < nt; t++) {
    const float *a = T + t * 9, *b = a + 3, *c = a + 6;
    float e1[3] = { b[0] - a[0], b[1] - a[1], b[2] - a[2] }, e2[3] = { c[0] - a[0], c[1] - a[1], c[2] - a[2] };
    float n[3] = { e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0] };
    float l = sqrtf(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]); if (l < 1e-20f) { out[t] = 0; continue; }
    for (int k = 0; k < 3; k++) n[k] /= l;
    float u[3] = { e1[0], e1[1], e1[2] }; float ul = sqrtf(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]); for (int k = 0; k < 3; k++) u[k] /= ul;
    float w[3] = { n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0] };
    float o[3] = { (a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3 };
    int front = 0, back = 0;
    for (int s = 0; s < 2; s++) {
      float sg = s ? -1.f : 1.f; int got = 0;
      for (int j = 0; j < NR && !got; j++) {
        float d[3]; for (int k = 0; k < 3; k++) d[k] = sg * n[k] * J[j][2] + J[j][0] * u[k] + J[j][1] * w[k];
        float o2[3]; for (int k = 0; k < 3; k++) o2[k] = o[k] + sg * n[k] * 1e-3f;
        if (!hit(o2, d, t)) got = 1;
      }
      if (s) back = got; else front = got;
    }
    out[t] = (front || !back) ? (front && back ? 2 : 0) : 1;
  }
  FILE *g = fopen(argv[2], "wb"); fwrite(out, 1, nt, g); fclose(g);
  return 0;
}
