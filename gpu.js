import { WebGPURenderer, PMREMGenerator } from "three/webgpu";
async function boot() {
  let fallback = location.hash === "#webgl";
  try {
    const adapter = await navigator.gpu?.requestAdapter();
    fallback ||= !adapter || adapter.info?.isFallbackAdapter;
  } catch {
    fallback = true;
  }
  if (!fallback) {
    const canvas = document.getElementById("view");
    const renderer = new WebGPURenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    renderer.onDeviceLost = () => {
      const el = document.getElementById("status");
      el.textContent = "GPU 연결 끊김 · 저장 후 WebGL로 다시 열기";
      el.style.cursor = "pointer";
      el.onclick = () => {
        if (confirm("저장하지 않은 편집 내용은 사라집니다. 계속할까요?")) {
          location.hash = "webgl";
          location.reload();
        }
      };
    };
    try {
      await renderer.init();
      globalThis.monegiGraphics = { renderer, PMREMGenerator };
    } catch {
      canvas.replaceWith(canvas.cloneNode());
    }
  }
  await import("./studio.js");
}
boot().catch((e) => {
  document.getElementById("hint").textContent =
    "GPU 오류 · 기본 Monegi.html을 사용하세요 · " + e.message;
});
