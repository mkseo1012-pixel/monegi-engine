// Monegi native CPU renderer, C11. No browser, scene parser or JS engine
// required.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#if defined(_WIN32)
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#else
#include <dlfcn.h>
#include <unistd.h>
#endif
#define W 960
#define H 540
#define NEAR_Z .04f
typedef struct {
  float x, y, z;
} V;
typedef struct {
  V p, n;
} Vertex;
typedef struct {
  Vertex v[3];
  V color;
  float rough;
} Triangle;
typedef struct {
  uint32_t role, count;
  V center;
  float radius;
} Record;
typedef struct {
  Record r;
  Triangle *tris;
  int hidden;
} Object;
_Static_assert(sizeof(Triangle) == 88 && sizeof(Record) == 24, "MNG2 layout");
static Object objects[4096];
static int count, player = -1, score, total, lost;
static V eye, aim, offset, forward, right, up, base;
static float yaw, zoom = 1, depth[W * H];
static uint32_t pixels[W * H];
static V add(V a, V b) { return (V){a.x + b.x, a.y + b.y, a.z + b.z}; }
static V mul(V a, float b) { return (V){a.x * b, a.y * b, a.z * b}; }
static V sub(V a, V b) { return add(a, mul(b, -1)); }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V cross(V a, V b) {
  return (V){a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z,
             a.x * b.y - a.y * b.x};
}
static V unit(V a) { return mul(a, 1 / sqrtf(fmaxf(1e-16f, dot(a, a)))); }
static float sat(float a) { return fminf(1, fmaxf(a, 0)); }
static uint32_t rgb(float r, float g, float b) {
  return ((uint32_t)(255 * sqrtf(sat(r))) << 16) |
         ((uint32_t)(255 * sqrtf(sat(g))) << 8) |
         (uint32_t)(255 * sqrtf(sat(b)));
}
static int valid(V a) {
  return fabsf(a.x) < 1e7f && fabsf(a.y) < 1e7f && fabsf(a.z) < 1e7f;
}
static int load(FILE *f) {
  uint32_t header[2];
  unsigned budget = 1500000;
  if (fread(header, 4, 2, f) != 2 || header[0] != 0x32474e4d || !header[1] ||
      header[1] > 4096)
    return 0;
  if (fread(&eye, 12, 1, f) != 1 || fread(&aim, 12, 1, f) != 1 || !valid(eye) ||
      !valid(aim))
    return 0;
  base = sub(eye, aim);
  if (dot(base, base) < .01f)
    return 0;
  count = header[1];
  for (int i = 0; i < count; i++) {
    Object *o = objects + i;
    if (fread(&o->r, 24, 1, f) != 1 || !o->r.count || o->r.count > budget ||
        o->r.role > 6 || !valid(o->r.center) ||
        !(o->r.radius >= 0 && o->r.radius < 1e7f))
      return 0;
    budget -= o->r.count;
    o->tris = calloc(o->r.count, sizeof(Triangle));
    if (!o->tris || fread(o->tris, 88, o->r.count, f) != o->r.count)
      return 0;
    for (unsigned j = 0; j < o->r.count; j++) {
      Triangle *a = o->tris + j;
      if (!valid(a->color) || !isfinite(a->rough))
        return 0;
      for (int k = 0; k < 3; k++)
        if (!valid(a->v[k].p) || !valid(a->v[k].n))
          return 0;
    }
    if (o->r.role == 1)
      player = i;
    if (o->r.role == 2)
      total++;
  }
  return feof(f) || fgetc(f) == EOF;
}
static void raster(Vertex a, Vertex b, Vertex c, const Triangle *tri,
                   int glow) {
  V p[3] = {a.p, b.p, c.p}, n[3] = {a.n, b.n, c.n};
  float x[3], y[3], z[3];
  for (int i = 0; i < 3; i++) {
    z[i] = 1 / p[i].z;
    x[i] = W * .5f + H * 1.24f * p[i].x * z[i];
    y[i] = H * .5f - H * 1.24f * p[i].y * z[i];
  }
  int xmin = fminf(W, fmaxf(0, floorf(fminf(x[0], fminf(x[1], x[2])))));
  int xmax = fmaxf(-1, fminf(W - 1, ceilf(fmaxf(x[0], fmaxf(x[1], x[2])))));
  int ymin = fminf(H, fmaxf(0, floorf(fminf(y[0], fminf(y[1], y[2])))));
  int ymax = fmaxf(-1, fminf(H - 1, ceilf(fmaxf(y[0], fmaxf(y[1], y[2])))));
  float ax = x[1] - x[0], ay = y[1] - y[0], bx = x[2] - x[0], by = y[2] - y[0];
  float det = ax * by - ay * bx;
  if (fabsf(det) < .00001f || xmin > xmax || ymin > ymax)
    return;
  const V light = {.408f, .816f, .408f}, halfway = unit(sub(light, forward));
  for (int j = ymin; j <= ymax; j++)
    for (int i = xmin; i <= xmax; i++) {
      float dx = i + .5f - x[0], dy = j + .5f - y[0];
      float v = (dx * by - dy * bx) / det, w = (dy * ax - dx * ay) / det,
            u = 1 - v - w;
      if (u < 0 || v < 0 || w < 0)
        continue;
      u *= z[0];
      v *= z[1];
      w *= z[2];
      float inv = u + v + w;
      int id = j * W + i;
      if (inv <= depth[id])
        continue;
      depth[id] = inv;
      V normal = unit(add(mul(n[0], u), add(mul(n[1], v), mul(n[2], w))));
      float lambert = fmaxf(0, dot(normal, light));
      float gloss = 1 - sat(tri->rough);
      float spec = gloss * powf(sat(dot(normal, halfway)), 8 + gloss * 80);
      float diffuse =
          .22f + .17f * normal.y + .78f * lambert + (glow ? .5f : 0);
      V col = add(mul(tri->color, diffuse), (V){spec, spec, spec});
      float fog = sat((1 / inv - 22) * .008f);
      col = add(mul(col, 1 - fog), mul((V){.42f, .55f, .69f}, fog));
      depth[id] = inv;
      pixels[id] = rgb(col.x, col.y, col.z);
    }
}
// Sutherland-Hodgman near-plane clipping in camera coordinates.
static void draw(const Triangle *tri, V shift, int glow) {
  Vertex source[3], poly[4];
  int n = 0;
  for (int k = 0; k < 3; k++) {
    V p = sub(add(tri->v[k].p, shift), eye);
    source[k] =
        (Vertex){{dot(p, right), dot(p, up), dot(p, forward)}, tri->v[k].n};
  }
  for (int k = 0; k < 3; k++) {
    Vertex a = source[k], b = source[(k + 1) % 3];
    int inside = a.p.z >= NEAR_Z;
    if (inside)
      poly[n++] = a;
    if (inside != (b.p.z >= NEAR_Z)) {
      float t = (NEAR_Z - a.p.z) / (b.p.z - a.p.z);
      V p = add(a.p, mul(sub(b.p, a.p), t));
      p.z = NEAR_Z;
      poly[n++] = (Vertex){p, add(a.n, mul(sub(b.n, a.n), t))};
    }
  }
  for (int i = 2; i < n; i++)
    raster(poly[0], poly[i - 1], poly[i], tri, glow);
}
static void frame(void) {
  V delta = mul((V){base.x * cosf(yaw) + base.z * sinf(yaw), base.y,
                    base.z * cosf(yaw) - base.x * sinf(yaw)},
                zoom);
  eye = add(add(aim, offset), delta);
  forward = unit(mul(delta, -1));
  right = unit(cross(forward, (V){0, 1, 0}));
  if (dot(right, right) < .5f)
    right = (V){1, 0, 0};
  up = cross(right, forward);
  memset(depth, 0, sizeof(depth));
  for (int y = 0; y < H; y++) {
    float t = (float)y / H, g = .035f + .14f * (1 - fabsf(2 * t - 1));
    uint32_t color = rgb(g * .67f, g * .89f, g * 1.25f);
    for (int x = 0; x < W; x++)
      pixels[y * W + x] = color;
  }
  for (int i = 0; i < count; i++)
    if (!objects[i].hidden) {
      Object *o = &objects[i];
      for (unsigned j = 0; j < o->r.count; j++)
        draw(&o->tris[j], i == player ? offset : (V){0}, o->r.role == 2);
    }
  if (total)
    for (int y = 12; y < 19; y++)
      for (int x = 14; x < 214; x++)
        pixels[y * W + x] = lost                             ? 0xfc5555
                            : (x - 14) * total < 200 * score ? 0xaff578
                                                             : 0x263345;
}
static void step(float dx, float dz, float turn, float scale, int reset) {
  if (reset) {
    offset = (V){0};
    yaw = 0;
    zoom = 1;
    score = lost = 0;
    for (int i = 0; i < count; i++)
      objects[i].hidden = 0;
    return;
  }
  yaw += turn;
  zoom = fminf(10, fmaxf(.1f, zoom * scale));
  if (lost || (total && score == total))
    return;
  V next = add(offset, (V){cosf(yaw) * dx + sinf(yaw) * dz, 0,
                           cosf(yaw) * dz - sinf(yaw) * dx});
  if (player >= 0) {
    V p = add(objects[player].r.center, next);
    for (int i = 0; i < count; i++)
      if (!objects[i].hidden) {
        Record o = objects[i].r;
        float d = hypotf(p.x - o.center.x, p.z - o.center.z);
        if (d > o.radius + .5f)
          continue;
        if (o.role == 3)
          return;
        if (o.role == 2) {
          objects[i].hidden = 1;
          score++;
        }
        if (o.role == 4)
          lost = 1;
        if (o.role == 6)
          objects[i].hidden = 1;
      }
  }
  offset = next;
}
static int bitmap(FILE *f) {
  uint32_t header[] = {40, W, (uint32_t)-H, 0x00200001, 0, W * H * 4, 0, 0,
                       0,  0};
  uint32_t size = 54 + W * H * 4, zero = 0, start = 54;
  fwrite("BM", 1, 2, f);
  fwrite(&size, 4, 1, f);
  fwrite(&zero, 4, 1, f);
  fwrite(&start, 4, 1, f);
  fwrite(header, 4, 10, f);
  fwrite(pixels, 4, W * H, f);
  return !ferror(f);
}
#include "window.h"
int main(int argc, char **argv) {
  FILE *f = fopen(argc > 1 ? argv[1] : "scene.mng", "rb");
  if (!f || !load(f)) {
    fprintf(stderr, "Expected MNG2 scene. Run in the directory containing "
                    "scene.mng or pass its path.\n");
    return 2;
  }
  fclose(f);
  int result = 0;
  if (argc >= 3) {
    if (argc >= 4)
      for (const char *s = argv[3]; *s; s++)
        step((*s == 'd') * .2f - (*s == 'a') * .2f,
             (*s == 's') * .2f - (*s == 'w') * .2f,
             (*s == 'e') * .1f - (*s == 'q') * .1f, 1, *s == 'r');
    frame();
    FILE *out = fopen(argv[2], "wb");
    if (!out)
      return 3;
    int ok = bitmap(out);
    if (fclose(out) || !ok)
      return 3;
    printf("MNG2 %d objects %d/%d pickups\n", count, score, total);
  } else
    result = windowLoop();
  for (int i = 0; i < count; i++)
    free(objects[i].tris);
  return result;
}
