import * as T from "three";
import { roles } from "./core.js";
// Little endian MNG2, 32 byte header, records with 24 byte object headers.
// Each triangle has 3 (position + unit normal) vertices followed by RGB and roughness.
export function encodeScene(objects, list, eye, target) {
  const entries = objects
    .map((o, i) => ({ o, a: list[i] }))
    .filter((e) => e.o.visible && e.o.isMesh && !e.o.isInstancedMesh);
  const total = entries.reduce(
    (n, { o }) =>
      n + (o.geometry.index || o.geometry.attributes.position).count / 3,
    0,
  );
  if (
    !Number.isInteger(total) ||
    total < 1 ||
    total > 1500000 ||
    entries.length > 4096
  )
    throw Error("네이티브 출력 범위 · 1~150만 삼각형, 최대 4096개 메시");
  const buffer = new ArrayBuffer(32 + 24 * entries.length + 88 * total);
  const f = new Float32Array(buffer),
    u = new Uint32Array(buffer);
  u[0] = 0x32474e4d;
  u[1] = entries.length;
  eye.toArray(f, 2);
  target.toArray(f, 5);
  const p = new T.Vector3(),
    v = new T.Vector3(),
    color = new T.Color();
  let offset = 8;
  for (const { o, a } of entries) {
    o.updateWorldMatrix(true, true);
    const g = o.geometry,
      n = (g.index || g.attributes.position).count;
    g.computeBoundingBox();
    const normalMatrix = new T.Matrix3().getNormalMatrix(o.matrixWorld);
    const bounds = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    u[offset++] = Math.max(0, roles.indexOf(a?.role));
    u[offset++] = n / 3;
    bounds.getCenter(v).toArray(f, offset);
    offset += 3;
    const size = bounds.getSize(v);
    f[offset++] = Math.max(0.08, Math.max(size.x, size.z) * 0.5);
    let gi = 0;
    for (let i = 0; i < n; i += 3) {
      while (gi + 1 < g.groups.length && i >= g.groups[gi + 1].start) gi++;
      const mat = Array.isArray(o.material)
        ? o.material[g.groups[gi]?.materialIndex || 0]
        : o.material;
      for (let c = 0; c < 3; c++) {
        const id = g.index ? g.index.getX(i + c) : i + c;
        o.getVertexPosition(id, p)
          .applyMatrix4(o.matrixWorld)
          .toArray(f, offset);
        offset += 3;
        v.fromBufferAttribute(g.attributes.normal, id)
          .applyNormalMatrix(normalMatrix)
          .toArray(f, offset);
        offset += 3;
      }
      color.copy(mat.color);
      if (g.attributes.color)
        color.multiply(
          new T.Color().fromBufferAttribute(
            g.attributes.color,
            g.index ? g.index.getX(i) : i,
          ),
        );
      color.toArray(f, offset);
      offset += 3;
      f[offset++] = mat.roughness ?? 0.65;
    }
  }
  return buffer;
}
