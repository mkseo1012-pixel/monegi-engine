import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
const cache = new Map();
function hash(x, y) {
  let n = Math.imul(x, 1664525) ^ Math.imul(y, 0x55555555);
  n = Math.imul(n ^ (n >>> 13), 0x85ebca6b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, size) {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = (t) => t * t * (3 - 2 * t),
    u = f(x - i),
    v = f(y - j);
  const row = (j) =>
    T.MathUtils.lerp(
      hash(i % size, j % size),
      hash((i + 1) % size, j % size),
      u,
    );
  return T.MathUtils.lerp(row(j), row(j + 1), v);
}
// Bake tileable multiscale grain and derive tangent normals from centered differences.
export function materialMaps(style) {
  if (cache.has(style)) return cache.get(style);
  const w = 256,
    field = new Float32Array(w * w),
    brushed = style === "alloy";
  for (let i = 0; i < field.length; i++) {
    let x = i % w,
      y = i >> 8,
      sum = 0;
    for (let n = 4; n <= 256; n *= 2)
      sum += noise((x * n) / w, (y * n) / w, n) / n ** 0.4;
    field[i] = brushed
      ? sum * 0.22 + 0.4 * hash(y, 12) + 0.12 * hash(x, y)
      : sum + 0.18 * hash(x, y);
  }
  const color = new Uint8Array(w * w * 4),
    norm = color.slice(),
    rough = color.slice();
  const h = (x, y) => field[(x & 255) + ((y & 255) << 8)];
  for (let i = 0; i < field.length; i++) {
    const x = i % w,
      y = i >> 8,
      d = field[i],
      v = new T.Vector3(
        h(x - 1, y) - h(x + 1, y),
        h(x, y - 1) - h(x, y + 1),
        brushed ? 1.9 : 0.5,
      ).normalize();
    const shade = T.MathUtils.clamp(100 + 115 * d, 0, 255),
      r = T.MathUtils.clamp(120 + 100 * d, 0, 255);
    color.set([shade, shade, shade, 255], i * 4);
    norm.set(
      [127.5 * (v.x + 1), 127.5 * (v.y + 1), 127.5 * (v.z + 1), 255],
      i * 4,
    );
    rough.set([r, r, r, 255], i * 4);
  }
  const map = (data) => {
    const t = new T.DataTexture(data, w, w);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  const maps = {
    map: map(color),
    normalMap: map(norm),
    roughnessMap: map(rough),
  };
  maps.map.colorSpace = T.SRGBColorSpace;
  cache.set(style, maps);
  return maps;
}
const loaded = new Map();
export function attachMaps(o, a) {
  if (!a.surface && !a.maps) return;
  const material = Array.isArray(o.material) ? o.material[0] : o.material;
  if (a.surface) Object.assign(material, materialMaps(a.surface));
  if (a.maps)
    for (const [name, url] of Object.entries(a.maps)) {
      const key = name + url;
      if (!loaded.has(key)) {
        const texture = new T.TextureLoader().load(url);
        texture.colorSpace = name === "map" ? T.SRGBColorSpace : T.NoColorSpace;
        texture.anisotropy = 4;
        loaded.set(key, texture);
      }
      material[name] = loaded.get(key);
    }
  material.needsUpdate = true;
}
export function pruneMaps(list) {
  const used = new Set(
    list.flatMap((a) => Object.entries(a.maps || {}).map(([k, v]) => k + v)),
  );
  for (const [k, t] of loaded)
    if (!used.has(k)) {
      t.dispose();
      loaded.delete(k);
    }
}
export async function prepareImages(scene) {
  for (const o of scene.children)
    for (const m of [o.material].flat())
      for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap"]) {
        const image = m[k]?.image;
        if (m[k]?.isDataTexture) {
          const c = document.createElement("canvas");
          c.width = image.width;
          c.height = image.height;
          c.getContext("2d").putImageData(
            new ImageData(new Uint8ClampedArray(image.data), c.width, c.height),
            0,
            0,
          );
          const texture = new T.CanvasTexture(c);
          texture.flipY = false;
          texture.colorSpace = m[k].colorSpace;
          texture.wrapS = texture.wrapT = T.RepeatWrapping;
          m[k] = texture;
        }
        if (image?.decode) await image.decode();
        if (m[k] && !image)
          throw Error("텍스처 로딩을 기다린 뒤 다시 시도하세요.");
      }
}
export function validMaps(m) {
  return (
    m &&
    typeof m === "object" &&
    Object.entries(m).every(
      ([name, url]) =>
        ["map", "normalMap", "roughnessMap", "metalnessMap"].includes(name) &&
        typeof url === "string" &&
        url.length < 12e6 &&
        /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(url),
    )
  );
}
export function hdrTexture(data) {
  const bytes = Uint8Array.from(atob(data.split(",")[1]), (ch) =>
    ch.charCodeAt(0),
  );
  const header = new TextDecoder().decode(bytes.slice(0, 2048));
  const dims = header.match(/-Y\s+(\d+)\s+\+X\s+(\d+)/);
  if (!dims || +dims[1] > 2048 || +dims[2] > 4096)
    throw Error("HDR 최대 해상도 4096 × 2048");
  const image = new HDRLoader().parse(bytes.buffer);
  const t = new T.DataTexture(
    image.data,
    image.width,
    image.height,
    T.RGBAFormat,
    image.type,
  );
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.LinearSRGBColorSpace;
  t.flipY = true;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export function chooseFile(accept, maxBytes, fn) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.onchange = async () => {
    const f = input.files[0];
    if (!f) return;
    try {
      if (f.size > maxBytes)
        throw Error("파일 크기 제한 " + maxBytes / 1e6 + " MB");
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(f);
      });
      await fn(data);
    } catch (e) {
      alert(e.message);
    }
  };
  input.click();
}
