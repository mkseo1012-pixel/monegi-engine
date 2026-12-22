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
