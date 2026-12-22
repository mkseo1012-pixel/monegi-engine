import * as T from "three";
// Alpha-tested branches on crossed planes retain a dense silhouette at low triangle counts.
export function needles() {
  let seed = 941;
  const rnd = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d");
  function stroke(x, y, u, v, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  stroke(256, 1024, 256, 85, 19, "#503828");
  for (let i = 0; i < 175; i++) {
    const f = i / 175,
      y = 876 - f * 834,
      a = i * 2.4,
      len = (0.65 + 0.35 * rnd()) * (222 - 185 * f);
    const dx = Math.sin(a) * len,
      dy = (0.08 + rnd() * 0.42) * len;
    const light = Math.round(18 + rnd() * 16 + f * 9);
    stroke(256, y, 256 + dx, y + dy, 6, "#4a392b");
    for (let j = 0; j < 28; j++) {
      const t = j / 28,
        x = 256 + dx * t,
        v = y + dy * t - Math.sin(t * Math.PI) * 9;
      const b = (0.28 + rnd() * 0.42) * (1 - t * 0.6) * len,
        s = rnd() * 2 - 1;
      const color =
        "hsl(" + (100 + rnd() * 42) + ",25%," + (light + rnd() * 9 - 9) + "%)";
      const ex = x + b * s * 0.64,
        ey = v - b * (0.25 + rnd() * 0.6);
      stroke(x, v, ex, ey, 3, color);
      for (let k = 0; k < 18; k++) {
        const m = k / 18,
          h = x + (ex - x) * m,
          l = v + (ey - v) * m;
        stroke(h, l, h + (rnd() - 0.5) * 23, l - 3 - rnd() * 16, 2.3, color);
      }
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
