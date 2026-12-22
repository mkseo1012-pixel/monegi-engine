import { Vector3 } from "three";
export function validateEdits(edits = []) {
  if (!Array.isArray(edits) || edits.length > 300)
    throw Error("최대 300회 조각");
  for (let e of edits) {
    if (
      !["vertex", "face", "brush"].includes(e.kind) ||
      ![e.center, e.delta].every(
        (p) =>
          Array.isArray(p) &&
          p.length === 3 &&
          p.every((n) => Number.isFinite(n) && Math.abs(n) <= 100),
      ) ||
      !(Number.isFinite(e.radius) && e.radius > 0 && e.radius <= 20) ||
      !Number.isInteger(e.face) ||
      e.face < 0
    )
      throw Error("Invalid mesh edit");
  }
}
export function stamp(g, e) {
  const p = g.attributes.position,
    v = new Vector3(),
    c = new Vector3(...e.center),
    d = new Vector3(...e.delta);
  const at = (i) =>
    new Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i);
  const corners =
    e.kind === "face" ? [0, 1, 2].map((i) => at(3 * e.face + i)) : [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const distance = v.distanceTo(c);
    const weight =
      e.kind === "brush"
        ? Math.max(0, 1 - (distance / e.radius) ** 2) ** 2
        : e.kind === "vertex"
          ? Number(distance < 0.00001)
          : Number(corners.some((x) => x.distanceToSquared(v) < 1e-10));
    if (weight) {
      v.addScaledVector(d, weight);
      p.setXYZ(i, v.x, v.y, v.z);
    }
  }
  p.needsUpdate = true;
}
export function sculpt(g, edits = []) {
  for (const e of edits) stamp(g, e);
  if (edits.length) {
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
  }
}
export function makeStamp(hit, kind, radius, strength) {
  const o = hit.object,
    p = o.worldToLocal(hit.point.clone()),
    pos = o.geometry.attributes.position;
  const corners = ["a", "b", "c"].map((k) =>
    new Vector3().fromBufferAttribute(pos, hit.face[k]),
  );
  if (kind === "vertex")
    p.copy(corners.sort((a, b) => a.distanceTo(p) - b.distanceTo(p))[0]);
  return {
    kind,
    radius,
    center: p.toArray(),
    face: hit.faceIndex,
    delta: hit.face.normal.clone().multiplyScalar(strength).toArray(),
  };
}
