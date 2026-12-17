/* Orthographic flat-colour rasteriser, for baking a model's facades into pictures (tools/futurecity_make.py).
   Reads  in.bin:  int32 nt; float32[nt*9] triangle corners; uint8[nt*3] colours (already shaded); then the view:
                   float32 o[3], u[3], v[3], d[3]: the image's origin, its right and up axes (unit) and the way it looks (unit);
                   float32 px (metres a pixel); int32 W, H; float32 dmin, dmax (only what lies between these depths along d is drawn)
   Writes out.bin: uint8[W*H*3] colours (row 0 at the top), float32[W*H] depth along d (1e30 where nothing was drawn).
   A pixel (i, j) is the point o + u * (i + 0.5) * px + v * (H - j - 0.5) * px; the nearest triangle along d wins.
   build: gcc -O2 -o /tmp/ortho_bake tools/ortho_bake.c -lm      usage: ./ortho_bake in.bin out.bin */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

static float dot(const float *a, const float *b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

int main(int argc, char **argv) {
  if (argc < 3) { fprintf(stderr, "usage: ortho_bake in.bin out.bin\n"); return 1; }
  FILE *f = fopen(argv[1], "rb"); if (!f) return 1;
  int nt; if (fread(&nt, 4, 1, f) != 1) return 1;
  float *T = malloc((size_t)nt * 9 * 4); unsigned char *C = malloc((size_t)nt * 3);
  if (fread(T, 4, (size_t)nt * 9, f) != (size_t)nt * 9 || fread(C, 1, (size_t)nt * 3, f) != (size_t)nt * 3) return 1;
  float o[3], u[3], v[3], d[3], px, dmin, dmax; int W, H;
  if (fread(o, 4, 3, f) != 3 || fread(u, 4, 3, f) != 3 || fread(v, 4, 3, f) != 3 || fread(d, 4, 3, f) != 3 || fread(&px, 4, 1, f) != 1 ||
      fread(&W, 4, 1, f) != 1 || fread(&H, 4, 1, f) != 1 || fread(&dmin, 4, 1, f) != 1 || fread(&dmax, 4, 1, f) != 1) return 1;
  fclose(f);
  unsigned char *img = calloc((size_t)W * H * 3, 1); float *Z = malloc((size_t)W * H * 4);
  for (size_t k = 0; k < (size_t)W * H; k++) Z[k] = 1e30f;
  for (int t = 0; t < nt; t++) {
    float sx[3], sy[3], sz[3];
    for (int k = 0; k < 3; k++) {
      float p[3] = { T[t * 9 + k * 3] - o[0], T[t * 9 + k * 3 + 1] - o[1], T[t * 9 + k * 3 + 2] - o[2] };
      sx[k] = dot(p, u) / px; sy[k] = H - dot(p, v) / px; sz[k] = dot(p, d);
    }
    if (sz[0] < dmin && sz[1] < dmin && sz[2] < dmin) continue;
    if (sz[0] > dmax && sz[1] > dmax && sz[2] > dmax) continue;
    float minx = fminf(sx[0], fminf(sx[1], sx[2])), maxx = fmaxf(sx[0], fmaxf(sx[1], sx[2]));
    float miny = fminf(sy[0], fminf(sy[1], sy[2])), maxy = fmaxf(sy[0], fmaxf(sy[1], sy[2]));
    int x0 = (int)floorf(minx), x1 = (int)ceilf(maxx), y0 = (int)floorf(miny), y1 = (int)ceilf(maxy);
    if (x1 < 0 || y1 < 0 || x0 >= W || y0 >= H) continue;
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > W - 1) x1 = W - 1; if (y1 > H - 1) y1 = H - 1;
    float area = (sx[1] - sx[0]) * (sy[2] - sy[0]) - (sx[2] - sx[0]) * (sy[1] - sy[0]);
    if (fabsf(area) < 1e-9f) continue;
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      float qx = x + 0.5f, qy = y + 0.5f;
      float w0 = ((sx[1] - qx) * (sy[2] - qy) - (sx[2] - qx) * (sy[1] - qy)) / area;
      float w1 = ((sx[2] - qx) * (sy[0] - qy) - (sx[0] - qx) * (sy[2] - qy)) / area;
      float w2 = 1 - w0 - w1;
      if (w0 < -1e-4f || w1 < -1e-4f || w2 < -1e-4f) continue;
      float z = w0 * sz[0] + w1 * sz[1] + w2 * sz[2];
      if (z < dmin || z > dmax) continue;
      size_t k = (size_t)y * W + x;
      if (z < Z[k]) { Z[k] = z; img[k * 3] = C[t * 3]; img[k * 3 + 1] = C[t * 3 + 1]; img[k * 3 + 2] = C[t * 3 + 2]; }
    }
  }
  FILE *g = fopen(argv[2], "wb"); fwrite(img, 1, (size_t)W * H * 3, g); fwrite(Z, 4, (size_t)W * H, g); fclose(g);
  return 0;
}
