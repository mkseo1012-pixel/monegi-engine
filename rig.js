import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
// Joint position in a four-unit T pose, followed by the parent index.
export const joints = [
  [0, 0, -1],
  [0, 0.7, 0],
  [0, 1.23, 1],
  [-0.38, 1, 1],
  [-1.04, 1, 3],
  [-1.7, 1, 4],
  [0.38, 1, 1],
  [1.04, 1, 6],
  [1.7, 1, 7],
  [-0.23, 0, 0],
  [-0.23, -0.9, 9],
  [-0.23, -1.8, 10],
  [0.23, 0, 0],
  [0.23, -0.9, 12],
  [0.23, -1.8, 13],
];
export const labels =
  "골반 척추 머리 좌어깨 좌팔꿈치 좌손 우어깨 우팔꿈치 우손 좌골반 좌무릎 좌발 우골반 우무릎 우발".split(
    " ",
  );
export function mannequin() {
  const parts = [];
  function oval(x, y, w, h, z = w) {
    parts.push(
      new T.SphereGeometry(1, 24, 16).scale(w, h, z).translate(x, y, 0),
    );
  }
  oval(0, 0.6, 0.47, 0.72, 0.28);
  oval(0, 1.58, 0.34, 0.42, 0.32);
  oval(0, 0, 0.42, 0.28, 0.29);
  for (let s of [-1, 1]) {
    oval(0.71 * s, 1, 0.46, 0.16, 0.16);
    oval(1.37 * s, 1, 0.41, 0.13, 0.13);
    oval(1.82 * s, 1, 0.18, 0.15, 0.11);
    oval(0.23 * s, -0.44, 0.21, 0.58);
    oval(0.23 * s, -1.34, 0.16, 0.54);
    oval(0.23 * s, -1.86, 0.18, 0.14, 0.31);
  }
  return mergeGeometries(parts);
}
function rest(g) {
  const size = g.boundingBox.getSize(new T.Vector3());
  return joints.map(
    ([x, y]) => new T.Vector3((x * size.x) / 4, (y * size.y) / 4, 0),
  );
}
export function humanRig(g, m, a) {
  const points = rest(g),
    bones = points.map((p, i) => {
      let b = new T.Bone();
      b.name = a.id + "_" + i;
      b.position.copy(p);
      return b;
    });
  const mesh = new T.SkinnedMesh(g, m);
  bones.forEach((b, i) => {
    let parent = joints[i][2];
    if (parent >= 0) b.position.sub(points[parent]);
    (bones[parent] || mesh).add(b);
  });
  const p = g.attributes.position,
    v = new T.Vector3(),
    idx = [],
    weights = [],
    near = new T.Vector3();
  const segments = points.map(
    (pt, i) =>
      new T.Line3(
        pt,
        points[[1, 2, 2, 4, 5, 5, 7, 8, 8, 10, 11, 11, 13, 14, 14][i]],
      ),
  );
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.z = 0;
    const scores = segments
      .map((seg, k) => {
        if (seg.start === seg.end) near.copy(seg.start);
        else seg.closestPointToPoint(v, true, near);
        return [k, v.distanceTo(near)];
      })
      .sort((a, b) => a[1] - b[1]);
    const [[j, d], [k, f]] = scores,
      t = Math.min(1, (f - d) / Math.max(0.001, g.boundingBox.max.y * 0.075));
    idx.push(j, k, 0, 0);
    weights.push(0.5 + t * 0.5, 0.5 - t * 0.5, 0, 0);
  }
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(idx, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  mesh.bind(new T.Skeleton(bones));
  pose(mesh, a.pose);
  return mesh;
}
export function solveIK(g, start, x, y, angles = []) {
  const pts = rest(g),
    axis = pts[start + 1].clone().sub(pts[start]),
    len = Math.max(0.0001, axis.length());
  const elbow =
    (start === 3 || start === 12 ? -1 : 1) *
    Math.acos(T.MathUtils.clamp((x * x + y * y) / (2 * len * len) - 1, -1, 1));
  const shoulder = Math.atan2(y, x) - Math.atan2(axis.y, axis.x) - elbow / 2;
  let result = joints.map((_, i) => angles[i] || 0);
  result[start] = T.MathUtils.radToDeg(
    Math.atan2(Math.sin(shoulder), Math.cos(shoulder)),
  );
  result[start + 1] = T.MathUtils.radToDeg(elbow);
  return result;
}
export function pose(o, values) {
  o.skeleton?.bones.forEach(
    (b, i) => (b.rotation.z = T.MathUtils.degToRad(values[i] || 0)),
  );
}
export function sample(keys, t, n) {
  const right = keys.find((k) => k.t >= t) || keys.at(-1),
    left = keys.findLast((k) => k.t <= t) || keys[0];
  const u = right.t === left.t ? 0 : (t - left.t) / (right.t - left.t);
  return Array.from({ length: n }, (_, i) =>
    T.MathUtils.lerp(left.pose[i] || 0, right.pose[i] || 0, u),
  );
}
export function makeClips(scene, list) {
  const clips = [];
  list.forEach((a, i) => {
    const o = scene.children[i];
    if (!o.skeleton || !(a.keys?.length > 1)) return;
    const tracks = o.skeleton.bones.map((b, j) => {
      const angles = a.keys.map((k) => T.MathUtils.degToRad(k.pose[j] || 0));
      const q = angles.flatMap((v) => [0, 0, Math.sin(v / 2), Math.cos(v / 2)]);
      return new T.QuaternionKeyframeTrack(
        b.uuid + ".quaternion",
        a.keys.map((k) => k.t),
        q,
      );
    });
    clips.push(new T.AnimationClip(a.id, -1, tracks));
  });
  return clips;
}
