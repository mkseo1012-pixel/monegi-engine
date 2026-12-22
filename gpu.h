// OpenGL 3.3 desktop backend. The window owns a single context and all GL
// resources.
#include <stddef.h>
typedef void (*Proc)(void);
typedef Proc (*Lookup)(const char *);
#define GL_FUNCTIONS(F)                                                        \
  F(const unsigned char *, GetString, (unsigned))                              \
  F(void, Finish, (void))                                                      \
  F(unsigned, GetError, (void))                                                \
  F(unsigned, CreateShader, (unsigned))                                        \
  F(void, ShaderSource, (unsigned, int, const char *const *, const int *))     \
  F(void, CompileShader, (unsigned))                                           \
  F(void, GetShaderiv, (unsigned, unsigned, int *))                            \
  F(void, GetShaderInfoLog, (unsigned, int, int *, char *))                    \
  F(unsigned, CreateProgram, (void))                                           \
  F(void, AttachShader, (unsigned, unsigned))                                  \
  F(void, LinkProgram, (unsigned))                                             \
  F(void, GetProgramiv, (unsigned, unsigned, int *))                           \
  F(void, GetProgramInfoLog, (unsigned, int, int *, char *))                   \
  F(void, UseProgram, (unsigned))                                              \
  F(int, GetUniformLocation, (unsigned, const char *))                         \
  F(void, Uniform3f, (int, float, float, float))                               \
  F(void, Uniform1f, (int, float))                                             \
  F(void, GenVertexArrays, (int, unsigned *))                                  \
  F(void, BindVertexArray, (unsigned))                                         \
  F(void, GenBuffers, (int, unsigned *))                                       \
  F(void, BindBuffer, (unsigned, unsigned))                                    \
  F(void, BufferData, (unsigned, ptrdiff_t, const void *, unsigned))           \
  F(void, BufferSubData, (unsigned, ptrdiff_t, ptrdiff_t, const void *))       \
  F(void, VertexAttribPointer,                                                 \
    (unsigned, int, unsigned, unsigned char, int, const void *))               \
  F(void, EnableVertexAttribArray, (unsigned))                                 \
  F(void, Viewport, (int, int, int, int))                                      \
  F(void, Clear, (unsigned))                                                   \
  F(void, ClearColor, (float, float, float, float))                            \
  F(void, Scissor, (int, int, int, int))                                       \
  F(void, Enable, (unsigned))                                                  \
  F(void, Disable, (unsigned))                                                 \
  F(void, DrawArrays, (unsigned, int, int))                                    \
  F(void, MultiDrawArrays, (unsigned, const int *, const int *, int))          \
  F(void, ReadPixels, (int, int, int, int, unsigned, unsigned, void *))
#define DECLARE(ret, name, args) static ret(*g##name) args;
GL_FUNCTIONS(DECLARE)
#undef DECLARE

static const char *vertexSource =
    "#version 330 core\n"
    "layout(location=0) in vec3 position; layout(location=1) in vec3 normal;\n"
    "layout(location=2) in vec4 material; layout(location=3) in float role;\n"
    "uniform vec3 eye, rightAxis, upAxis, front, shift; uniform float aspect, "
    "sky;\n"
    "out vec3 N; flat out vec4 M; flat out float glow;\n"
    "void main(){\n"
    " if(sky>0.){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,"
    "0.,1.);return;}\n"
    " vec3 p=position+(role==1.?shift:vec3(0.))-eye; float z=dot(p,front);\n"
    " gl_Position=vec4(2.48*dot(p,rightAxis)/"
    "aspect,2.48*dot(p,upAxis),z-.08,z);\n"
    " N=normal; M=material; glow=role==2.?.5:0.;\n"
    "}";
static const char *fragmentSource =
    "#version 330 core\n"
    "in vec3 N; flat in vec4 M; flat in float glow; out vec4 pixel;\n"
    "uniform vec3 halfDir; uniform float sky;\n"
    "void main(){\n"
    " vec3 color;\n"
    " if(sky>0.){float t=(gl_FragCoord.y+.5)/sky;\n"
    "  color=vec3(.67,.89,1.25)*(.035+.14*(1.-abs(2.*t-1.)));\n"
    " }else{\n"
    "  vec3 n=N*inversesqrt(max(dot(N,N),1e-16)); float "
    "gloss=1.-clamp(M.a,0.,1.);\n"
    "  float spec=gloss*pow(clamp(dot(n,halfDir),0.,1.),8.+80.*gloss);\n"
    "  float lambert=max(0.,dot(n,vec3(.408,.816,.408)));\n"
    "  color=M.rgb*(.22+.17*n.y+.78*lambert+glow)+spec;\n"
    "  "
    "color=mix(color,vec3(.42,.55,.69),clamp((1./"
    "gl_FragCoord.w-22.)*.008,0.,1.));\n"
    " }pixel=vec4(sqrt(clamp(color,0.,1.)),1.);\n"
    "}";

static int attach(unsigned program, unsigned type, const char *src) {
  unsigned shader = gCreateShader(type);
  if (!shader)
    return 0;
  gShaderSource(shader, 1, &src, NULL);
  gCompileShader(shader);
  int ok = 0;
  gGetShaderiv(shader, 0x8B81, &ok);
  if (!ok) {
    char log[2048] = {0};
    gGetShaderInfoLog(shader, sizeof log, NULL, log);
    fprintf(stderr, "Shader compile failed: %s\n", log);
    return 0;
  }
  gAttachShader(program, shader);
  return 1;
}
typedef struct {
  Vertex vertex;
  V color;
  float rough, role;
} Packed;
static int uEye, uRight, uUp, uFront, uShift, uHalf, uAspect, uSky;
static const char *device;
static int gpuInit(Lookup lookup) {
#define RESOLVE(ret, name, args)                                               \
  g##name = (ret(*) args)lookup("gl" #name);                                   \
  if (!g##name) {                                                              \
    fprintf(stderr, "Missing gl%s\n", #name);                                  \
    return 0;                                                                  \
  }
  GL_FUNCTIONS(RESOLVE)
#undef RESOLVE
  device = (const char *)gGetString(0x1F01);
  if (!device)
    return 0;
  fprintf(stderr, "OpenGL %s | %s\n", gGetString(0x1F02), device);
  unsigned prog = gCreateProgram();
  if (!prog || !attach(prog, 0x8B31, vertexSource) ||
      !attach(prog, 0x8B30, fragmentSource))
    return 0;
  gLinkProgram(prog);
  int ok = 0;
  gGetProgramiv(prog, 0x8B82, &ok);
  if (!ok) {
    char log[2048] = {0};
    gGetProgramInfoLog(prog, sizeof log, NULL, log);
    fprintf(stderr, "Link failed: %s\n", log);
    return 0;
  }
  gUseProgram(prog);
  uEye = gGetUniformLocation(prog, "eye");
  uRight = gGetUniformLocation(prog, "rightAxis");
  uUp = gGetUniformLocation(prog, "upAxis");
  uFront = gGetUniformLocation(prog, "front");
  uShift = gGetUniformLocation(prog, "shift");
  uHalf = gGetUniformLocation(prog, "halfDir");
  uAspect = gGetUniformLocation(prog, "aspect");
  uSky = gGetUniformLocation(prog, "sky");
  unsigned vao, vbo;
  gGenVertexArrays(1, &vao);
  gBindVertexArray(vao);
  gGenBuffers(1, &vbo);
  gBindBuffer(0x8892, vbo);
  gBufferData(0x8892, vertexCount * sizeof(Packed), NULL, 0x88E4);
  if (gGetError())
    return 0;
  // Bounded staging storage, even for scenes at the MNG2 triangle limit.
  static Packed batch[12288];
  int used = 0, sent = 0;
  for (int i = 0; i < count; i++) {
    Object *o = objects + i;
    for (unsigned j = 0; j < o->r.count; j++) {
      Triangle *a = o->tris + j;
      for (int k = 0; k < 3; k++)
        batch[used++] = (Packed){a->v[k], a->color, a->rough,
                                 i == player      ? 1
                                 : o->r.role == 2 ? 2
                                                  : 0};
      if (used == 12288 || sent + used == vertexCount) {
        gBufferSubData(0x8892, sent * sizeof(Packed), used * sizeof(Packed),
                       batch);
        sent += used;
        used = 0;
      }
    }
  }
  size_t offsets[] = {0, offsetof(Vertex, n), offsetof(Packed, color),
                      offsetof(Packed, role)};
  int lengths[] = {3, 3, 4, 1};
  for (int i = 0; i < 4; i++) {
    gVertexAttribPointer(i, lengths[i], 0x1406, 0, sizeof(Packed),
                         (const void *)offsets[i]);
    gEnableVertexAttribArray(i);
  }
  if (gGetError())
    return 0;
  for (int i = 0; i < count; i++) {
    free(objects[i].tris);
    objects[i].tris = NULL;
  }
  return 1;
}
static void vectorUniform(int id, V v) { gUniform3f(id, v.x, v.y, v.z); }
static void gpuFrame(int w, int h) {
  if (w < 1 || h < 1)
    return;
  float aspect = (float)w / h;
  prepare(aspect);
  gViewport(0, 0, w, h);
  gClear(0x100);
  gDisable(0xB71);
  gUniform1f(uSky, (float)h);
  gDrawArrays(4, 0, 3);
  gEnable(0xB71);
  gUniform1f(uSky, 0);
  gUniform1f(uAspect, aspect);
  vectorUniform(uEye, eye);
  vectorUniform(uFront, forward);
  vectorUniform(uRight, right);
  vectorUniform(uUp, up);
  vectorUniform(uShift, offset);
  vectorUniform(uHalf, halfway);
  if (ranges)
    gMultiDrawArrays(4, starts, sizes, ranges);
  if (total) {
    gEnable(0xC11);
    gScissor(14, h - 19, 200, 7);
    gClearColor(38 / 255.f, 51 / 255.f, 69 / 255.f, 1);
    gClear(0x4000);
    gScissor(14, h - 19, lost ? 200 : (200 * score + total - 1) / total, 7);
    if (lost)
      gClearColor(252 / 255.f, 85 / 255.f, 85 / 255.f, 1);
    else
      gClearColor(175 / 255.f, 245 / 255.f, 120 / 255.f, 1);
    gClear(0x4000);
    gDisable(0xC11);
  }
}
static int captureGL(FILE *out) {
  gReadPixels(0, 0, W, H, 0x80E1, 0x1401, pixels);
  if (gGetError())
    return 0;
  for (int y = 0; y < H / 2; y++)
    for (int x = 0; x < W; x++) {
      int i = y * W + x, j = (H - 1 - y) * W + x;
      uint32_t temp = pixels[i];
      pixels[i] = pixels[j] & 0xffffff;
      pixels[j] = temp & 0xffffff;
    }
  return bitmap(out);
}
