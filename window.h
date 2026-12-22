// Timed run excludes asset upload, shader warmup, swaps and file I/O.
static int benchmarkGL(double (*seconds)(void)) {
  for (int i = 0; i < 8; i++)
    gpuFrame(W, H);
  gFinish();
  double start = seconds();
  for (int i = 0; i < 240; i++) {
    yaw = ((i % 40) - 20) * .0125f;
    gpuFrame(W, H);
  }
  gFinish();
  double elapsed = seconds() - start;
  if (gGetError() || elapsed <= 0)
    return 10;
  printf("OpenGL | %s | %dx%d | 240 frames | %.3f ms/frame | %.1f fps "
         "(offscreen, no swap)\n",
         device, W, H, elapsed * 1000 / 240, 240 / elapsed);
  return 0;
}
#define TITLE "Monegi 2.1 | WASD move | QE orbit | ZX zoom | R reset"
static int saveGL(const char *path) {
  gpuFrame(W, H);
  FILE *f = fopen(path, "wb");
  if (!f)
    return 3;
  int ok = captureGL(f);
  return fclose(f) || !ok ? 3 : 0;
}
// Integrate controls at 60 Hz, independently of presentation speed.
static void controls(uint32_t now, int dx, int dz, int turn, int scale,
                     int reset) {
  static uint32_t last;
  static unsigned pending;
  unsigned elapsed = last ? now - last : 16;
  last = now;
  pending += 60 * (elapsed > 100 ? 100 : elapsed);
  while (pending >= 1000) {
    pending -= 1000;
    if (dx || dz || turn || scale || reset)
      step(.15f * dx, .15f * dz, .035f * turn, 1 + .035f * scale, reset);
  }
}
#ifdef _WIN32
static double nowWin(void) {
  LARGE_INTEGER t, f;
  QueryPerformanceFrequency(&f);
  QueryPerformanceCounter(&t);
  return (double)t.QuadPart / f.QuadPart;
}
static Proc resolveGL(const char *name) {
  PROC fn = wglGetProcAddress(name);
  if ((uintptr_t)fn <= 3 || (intptr_t)fn == -1)
    fn = GetProcAddress(GetModuleHandleA("opengl32.dll"), name);
  return (Proc)fn;
}
static int down(int key) { return !!(GetAsyncKeyState(key) & 0x8000); }
static int windowLoop(const char *mode, const char *capture) {
  WNDCLASSA wc = {0};
  wc.style = CS_OWNDC;
  wc.hInstance = GetModuleHandleA(NULL);
  wc.lpfnWndProc = DefWindowProcA;
  wc.hCursor = LoadCursorA(NULL, IDC_ARROW);
  wc.lpszClassName = "Monegi21";
  if (!RegisterClassA(&wc) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS)
    return 4;
  RECT area = {0, 0, W, H};
  AdjustWindowRect(&area, WS_OVERLAPPEDWINDOW, FALSE);
  HWND w =
      CreateWindowA(wc.lpszClassName, TITLE, WS_OVERLAPPEDWINDOW, CW_USEDEFAULT,
                    CW_USEDEFAULT, area.right - area.left,
                    area.bottom - area.top, NULL, NULL, wc.hInstance, NULL);
  if (!w)
    return 4;
  HDC dc = GetDC(w);
  HGLRC ctx = NULL;
  int gpu = 0, result = 0;
  if (strcmp(mode, "cpu")) {
    PIXELFORMATDESCRIPTOR pfd = {0};
    pfd.nSize = sizeof pfd;
    pfd.nVersion = 1;
    pfd.dwFlags = PFD_DRAW_TO_WINDOW | PFD_SUPPORT_OPENGL | PFD_DOUBLEBUFFER;
    pfd.iPixelType = PFD_TYPE_RGBA;
    pfd.cColorBits = 24;
    pfd.cDepthBits = 24;
    int format = ChoosePixelFormat(dc, &pfd);
    if (format && SetPixelFormat(dc, format, &pfd)) {
      ctx = wglCreateContext(dc);
      gpu = ctx && wglMakeCurrent(dc, ctx) && gpuInit(resolveGL);
    }
    if (!gpu) {
      if (ctx) {
        wglMakeCurrent(NULL, NULL);
        wglDeleteContext(ctx);
        ctx = NULL;
      }
      if (!strcmp(mode, "gpu")) {
        fprintf(stderr, "OpenGL initialization failed\n");
        result = 5;
        goto done;
      }
      // A double-buffered OpenGL pixel format can prevent GDI presentation.
      ReleaseDC(w, dc);
      DestroyWindow(w);
      return windowLoop("cpu", NULL);
    }
  }
  if (gpu && getenv("MONEGI_BENCH")) {
    result = benchmarkGL(nowWin);
    goto done;
  }
  if (capture) {
    result = saveGL(capture);
    goto done;
  }
  char title[512];
  snprintf(title, sizeof title, "%s | %s", TITLE, gpu ? device : "CPU");
  SetWindowTextA(w, title);
  ShowWindow(w, SW_SHOW);
  BITMAPINFO info = {0};
  info.bmiHeader.biSize = 40;
  info.bmiHeader.biWidth = W;
  info.bmiHeader.biHeight = -H;
  info.bmiHeader.biPlanes = 1;
  info.bmiHeader.biBitCount = 32;
  MSG msg;
  while (IsWindow(w)) {
    DWORD start = GetTickCount();
    while (PeekMessageA(&msg, NULL, 0, 0, PM_REMOVE)) {
      TranslateMessage(&msg);
      DispatchMessageA(&msg);
    }
    if (!IsWindow(w))
      break;
    if (GetForegroundWindow() == w) {
      if (down(VK_ESCAPE))
        break;
      controls(start, down('D') - down('A'), down('S') - down('W'),
               down('E') - down('Q'), down('X') - down('Z'), down('R'));
    }
    GetClientRect(w, &area);
    if (IsIconic(w)) {
      Sleep(60);
      continue;
    }
    if (gpu) {
      gpuFrame(area.right, area.bottom);
      SwapBuffers(dc);
    } else {
      frame();
      StretchDIBits(dc, 0, 0, area.right, area.bottom, 0, 0, W, H, pixels,
                    &info, DIB_RGB_COLORS, SRCCOPY);
    }
    if (getenv("MONEGI_ONE_FRAME"))
      break;
    DWORD spent = GetTickCount() - start;
    if (spent < 16)
      Sleep(16 - spent);
  }
done:
  if (ctx) {
    wglMakeCurrent(NULL, NULL);
    wglDeleteContext(ctx);
  }
  if (IsWindow(w)) {
    ReleaseDC(w, dc);
    DestroyWindow(w);
  }
  return result;
}
#else
static uint64_t (*counter)(void), (*frequency)(void);
static double nowSDL(void) { return (double)counter() / frequency(); }
static int windowLoop(const char *mode, const char *capture) {
#ifdef __APPLE__
  const char *paths[] = {"libSDL2.dylib", "/opt/homebrew/lib/libSDL2.dylib",
                         "/usr/local/lib/libSDL2.dylib",
                         "/Library/Frameworks/SDL2.framework/SDL2", NULL};
#else
  const char *paths[] = {"libSDL2-2.0.so.0", "libSDL2.so", NULL};
#endif
  void *lib = NULL;
  for (int i = 0; paths[i] && !lib; i++)
    lib = dlopen(paths[i], RTLD_NOW);
  if (!lib) {
    fprintf(stderr, "Install SDL2 for an interactive window or pass an output "
                    ".bmp path.\n");
    return 4;
  }
#define API(ret, name, args)                                                   \
  ret(*name) args = (ret(*) args)dlsym(lib, "SDL_" #name);                     \
  if (!name)                                                                   \
  return 5
  API(int, Init, (uint32_t));
  API(void *, CreateWindow, (const char *, int, int, int, int, uint32_t));
  API(void *, CreateRenderer, (void *, int, uint32_t));
  API(void *, CreateTexture, (void *, uint32_t, int, int, int));
  API(int, PollEvent, (void *));
  API(const uint8_t *, GetKeyboardState, (int *));
  API(int, UpdateTexture, (void *, const void *, const void *, int));
  API(int, RenderCopy, (void *, void *, const void *, const void *));
  API(void, RenderPresent, (void *));
  API(void, Delay, (uint32_t));
  API(void, Quit, (void));
  API(int, GL_SetAttribute, (int, int));
  API(void *, GL_CreateContext, (void *));
  API(void, GL_DeleteContext, (void *));
  API(Proc, GL_GetProcAddress, (const char *));
  API(void, GL_SwapWindow, (void *));
  API(int, GL_SetSwapInterval, (int));
  API(void, GL_GetDrawableSize, (void *, int *, int *));
  API(void, DestroyWindow, (void *));
  API(void, SetWindowTitle, (void *, const char *));
  API(uint32_t, GetTicks, (void));
  API(const char *, GetError, (void));
#undef API
  if (Init(32)) {
    fprintf(stderr, "SDL: %s\n", GetError());
    return 6;
  }
  void *win = NULL, *ctx = NULL, *renderer = NULL, *texture = NULL;
  int result = 0, gpu = 0;
  if (strcmp(mode, "cpu")) {
#ifdef __APPLE__
    GL_SetAttribute(17, 4);
    GL_SetAttribute(18, 1);
    GL_SetAttribute(20, 2);
#else
    GL_SetAttribute(17, 3);
    GL_SetAttribute(18, 3);
#endif
    GL_SetAttribute(21, 1);
    GL_SetAttribute(5, 1);
    GL_SetAttribute(6, 24);
    win = CreateWindow(TITLE, 0x2fff0000, 0x2fff0000, W, H,
                       2 | (capture ? 8 : 36));
    if (win)
      ctx = GL_CreateContext(win);
    gpu = ctx && gpuInit(GL_GetProcAddress);
    if (!gpu) {
      fprintf(stderr, "OpenGL unavailable: %s\n", GetError());
      if (!strcmp(mode, "gpu")) {
        result = 5;
        goto done;
      }
      if (ctx)
        GL_DeleteContext(ctx);
      if (win)
        DestroyWindow(win);
      win = ctx = NULL;
    } else {
      char title[512];
      snprintf(title, sizeof title, "%s | %s", TITLE, device);
      SetWindowTitle(win, title);
      if (getenv("MONEGI_BENCH")) {
        counter = (uint64_t (*)(void))dlsym(lib, "SDL_GetPerformanceCounter");
        frequency =
            (uint64_t (*)(void))dlsym(lib, "SDL_GetPerformanceFrequency");
        result = counter && frequency ? benchmarkGL(nowSDL) : 10;
        goto done;
      }
      if (capture) {
        result = saveGL(capture);
        goto done;
      }
      GL_SetSwapInterval(1);
    }
  }
  if (!gpu) {
    fprintf(stderr, "CPU renderer\n");
    win = CreateWindow(TITLE " | CPU", 0x2fff0000, 0x2fff0000, W, H, 36);
    if (win)
      renderer = CreateRenderer(win, -1, 1);
    if (renderer)
      texture = CreateTexture(renderer, 0x16161804, 1, W, H);
    if (!texture) {
      fprintf(stderr, "SDL: %s\n", GetError());
      result = 8;
      goto done;
    }
  }
  uint64_t event[16];
  for (;;) {
    uint32_t start = GetTicks();
    while (PollEvent(event))
      if ((uint32_t)event[0] == 0x100)
        goto done;
    const uint8_t *k = GetKeyboardState(NULL);
    if (k[41])
      break;
    controls(start, k[7] - k[4], k[22] - k[26], k[8] - k[20], k[27] - k[29],
             k[21]);
    if (gpu) {
      int w, h;
      GL_GetDrawableSize(win, &w, &h);
      gpuFrame(w, h);
      GL_SwapWindow(win);
    } else {
      frame();
      UpdateTexture(texture, NULL, pixels, W * 4);
      RenderCopy(renderer, texture, NULL, NULL);
      RenderPresent(renderer);
    }
    if (getenv("MONEGI_ONE_FRAME"))
      break;
    uint32_t elapsed = GetTicks() - start;
    if (elapsed < 16)
      Delay(16 - elapsed);
  }
done:
  if (ctx)
    GL_DeleteContext(ctx);
  if (win)
    DestroyWindow(win);
  Quit();
  dlclose(lib);
  return result;
}
#endif
