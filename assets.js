import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { item } from "./core.js";
function pack(a) {
  const bytes = new Uint8Array(new Float32Array(a).buffer);
  let str = "";
  for (let i = 0; i < bytes.length; i += 16384)
    str += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(str);
}
function snapshot(texture) {
  const image = texture.image;
  const canvas = document.createElement("canvas");
  const factor = Math.min(1, 2048 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, image.width * factor);
  canvas.height = Math.max(1, image.height * factor);
  const ctx = canvas.getContext("2d");
  if (!texture.flipY) {
    ctx.translate(0, canvas.height);
    ctx.scale(1, -1);
  }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}
export async function importGLB(bytes, existing) {
  if (bytes.byteLength > 32e6) throw Error("GLB 최대 32 MB");
  const view = new DataView(bytes);
  if (view.getUint32(0, true) !== 0x46546c67)
    throw Error("GLB 파일을 선택하세요.");
  const manifest = JSON.parse(
    new TextDecoder().decode(
      new Uint8Array(bytes, 20, view.getUint32(12, true)),
    ),
  );
  if (
    [...(manifest.buffers || []), ...(manifest.images || [])].some(
      (e) => e.uri !== undefined,
    )
  )
    throw Error("외부 리소스 없는 GLB만 지원합니다.");
  const manager = new T.LoadingManager().setURLModifier((url) => {
    if (!url.startsWith("blob:")) throw Error("외부 리소스 차단");
    return url;
  });
  const gltf = await new GLTFLoader(manager).parseAsync(bytes, "");
  gltf.scene.updateMatrixWorld(true);
  const meshes = [];
  let count = 0;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (
      o.isSkinnedMesh ||
      o.isInstancedMesh ||
      o.morphTargetInfluences?.length ||
      Array.isArray(o.material)
    )
      throw Error("일반 정적 메시만 지원합니다.");
    count += (o.geometry.index || o.geometry.attributes.position).count;
    meshes.push(o);
  });
  if (count > 600000 || !count || meshes.length > 64)
    throw Error("정적 GLB · 최대 20만 삼각형, 64개 부분");
  const box = new T.Box3().setFromObject(gltf.scene),
    center = box.getCenter(new T.Vector3());
  let seq = 0;
  return meshes.map((o) => {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (o.matrixWorld.determinant() < 0) {
      for (let attr of Object.values(g.attributes)) {
        for (let i = 0; i < attr.count; i += 3)
          for (let j = 0; j < attr.itemSize; j++) {
            const v = attr.getComponent(i, j);
            attr.setComponent(i, j, attr.getComponent(i + 2, j));
            attr.setComponent(i + 2, j, v);
          }
      }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    g.computeBoundingBox();
    const mid = g.boundingBox.getCenter(new T.Vector3());
    g.translate(-mid.x, -mid.y, -mid.z);
    const raw = {};
    for (let k of ["position", "normal", "uv"]) {
      const attr = g.attributes[k];
      if (!attr) continue;
      const output = new Float32Array(attr.count * attr.itemSize);
      for (let i = 0; i < output.length; i++)
        output[i] = attr.getComponent(
          Math.floor(i / attr.itemSize),
          i % attr.itemSize,
        );
      raw[k] = pack(output);
    }
    const m = o.material,
      maps = {};
    for (let k of ["map", "normalMap", "roughnessMap", "metalnessMap"])
      if (m[k] && raw.uv) maps[k] = snapshot(m[k]);
    let id;
    do {
      id = "GLB " + ++seq;
    } while (existing.some((a) => a.id === id));
    mid.sub(center);
    return item("Box", id, {
      raw,
      maps,
      color: "#" + m.color.getHexString(),
      metal: m.metalness ?? 0,
      rough: m.roughness ?? 0.8,
      x: mid.x,
      y: mid.y,
      z: mid.z,
    });
  });
}
