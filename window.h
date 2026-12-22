#ifdef _WIN32
static int down(int key) { return !!(GetAsyncKeyState(key) & 0x8000); }
static int windowLoop(void) {
  HWND w = CreateWindowW(
      L"STATIC", L"Monegi Native | WASD move | Q E orbit | Z X zoom | R reset",
      WS_OVERLAPPEDWINDOW | WS_VISIBLE, CW_USEDEFAULT, CW_USEDEFAULT, W + 16,
      H + 39, NULL, NULL, GetModuleHandleW(NULL), NULL);
  if (!w)
    return 4;
  BITMAPINFO info = {0};
  info.bmiHeader.biSize = 40;
  info.bmiHeader.biWidth = W;
  info.bmiHeader.biHeight = -H;
  info.bmiHeader.biPlanes = 1;
  info.bmiHeader.biBitCount = 32;
  MSG msg;
  while (IsWindow(w)) {
    while (PeekMessageW(&msg, NULL, 0, 0, PM_REMOVE)) {
      TranslateMessage(&msg);
      DispatchMessageW(&msg);
    }
    if (!IsWindow(w))
      break;
    if (GetForegroundWindow() == w) {
      if (down(VK_ESCAPE))
        break;
      step(.15f * (down('D') - down('A')), .15f * (down('S') - down('W')),
           .035f * (down('E') - down('Q')), 1 + .035f * (down('X') - down('Z')),
           down('R'));
    }
    frame();
    RECT rect;
    GetClientRect(w, &rect);
    HDC dc = GetDC(w);
    StretchDIBits(dc, 0, 0, rect.right, rect.bottom, 0, 0, W, H, pixels, &info,
                  DIB_RGB_COLORS, SRCCOPY);
    ReleaseDC(w, dc);
    Sleep(12);
  }
  return 0;
}
#else
// Load the platform SDL2 runtime when present. File rendering has no SDL
// dependency.
static int windowLoop(void) {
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
  if (Init(32))
    return 6;
  void *win =
      CreateWindow("Monegi Native | WASD move | Q E orbit | Z X zoom | R reset",
                   0x2fff0000, 0x2fff0000, W, H, 36);
  if (!win)
    return 7;
  void *renderer = CreateRenderer(win, -1, 0);
  if (!renderer)
    return 8;
  void *texture = CreateTexture(renderer, 0x16161804, 1, W, H);
  if (!texture)
    return 9;
  int alive = 1;
  uint64_t event[16];
  while (alive) {
    while (PollEvent(event))
      if ((uint32_t)event[0] == 0x100)
        alive = 0;
    const uint8_t *k = GetKeyboardState(NULL);
    if (k[41])
      break;
    step(.15f * (k[7] - k[4]), .15f * (k[22] - k[26]), .035f * (k[8] - k[20]),
         1 + .035f * (k[27] - k[29]), k[21]);
    frame();
    UpdateTexture(texture, NULL, pixels, W * 4);
    RenderCopy(renderer, texture, NULL, NULL);
    RenderPresent(renderer);
    Delay(12);
    if (getenv("MONEGI_ONE_FRAME"))
      break;
  }
  Quit();
  dlclose(lib);
  return 0;
}
#endif
