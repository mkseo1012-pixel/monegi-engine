import test from "node:test";
import assert from "node:assert/strict";
import { item, model, validate } from "./core.js";
import { Vector3 } from "three";
test("sculpt operations persist on rebuild", () => {
  for (let kind of ["face", "vertex", "brush"]) {
    const a = item("Box", "a"),
      g = model(a).geometry,
      i = g.index.getX(0),
      center = new Vector3()
        .fromBufferAttribute(g.attributes.position, i)
        .toArray();
    a.edits = [{ kind, center, face: 0, radius: 1, delta: [0.3, 0, 0] }];
    assert.ok(
      Math.abs(
        model(a).geometry.attributes.position.getX(i) - center[0] - 0.3,
      ) < 1e-5,
    );
  }
});
import { sample, solveIK } from "./rig.js";
test("right hand IK reaches local target, animation blends angles", () => {
  const o = model(item("Human", "T", { bones: 15, human: true }));
  const a = solveIK(o.geometry, 6, 0.6, -0.6);
  o.skeleton.bones.forEach((b, i) => (b.rotation.z = (a[i] * Math.PI) / 180));
  const w = (i) => o.skeleton.bones[i].getWorldPosition(new Vector3());
  assert.ok(
    w(8)
      .sub(w(6))
      .distanceTo(new Vector3(0.6, -0.6, 0)) < 0.001,
  );
  assert.deepEqual(
    sample(
      [
        { t: 0, pose: [0] },
        { t: 2, pose: [90] },
      ],
      1,
      1,
    ),
    [45],
  );
});
