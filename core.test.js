import test from "node:test";
import assert from "node:assert/strict";
import { demo, model, apply, validate, item, types } from "./core.js";
import { Vector3 } from "three";
test("demo is a valid playable scene", () =>
  assert.equal(validate(demo).filter((x) => x.role === "Player").length, 1));
test("invalid command rolls back the entire batch", () => {
  assert.throws(() =>
    apply(demo, [
      { op: "remove", id: "Nova 01" },
      { op: "remove", id: "missing" },
    ]),
  );
  assert.equal(demo[0].id, "Nova 01");
});
test("invalid transforms and duplicate names are rejected", () => {
  for (let values of [
    { sx: -1 },
    { x: Infinity },
    { id: demo[1].id },
    { bones: 11 },
    { color: "red" },
  ])
    assert.throws(() => apply(demo, { op: "set", id: demo[0].id, values }));
});
test("each geometry produces finite vertices and normalized weights", () => {
  for (let type of types) {
    const g = model(
      item(type, "asset", {
        bones: 5,
        points: [
          [0, -1],
          [1, 0],
          [0.3, 1],
        ],
      }),
    ).geometry;
    const { position, skinIndex, skinWeight } = g.attributes;
    assert.ok(position.count > 0 && position.array.every(Number.isFinite));
    for (let i = 0; i < position.count; i++) {
      assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-6);
      assert.ok(skinIndex.getY(i) < 5);
    }
  }
});
test("pose deforms vertices", () => {
  const o = model(item("Box", "box", { bones: 4, pose: [0, 30] }));
  o.updateMatrixWorld();
  let p = o.geometry.attributes.position;
  assert.ok(
    Array.from({ length: p.count }, (_, i) => i).some(
      (i) =>
        o
          .getVertexPosition(i, new Vector3())
          .distanceTo(new Vector3().fromBufferAttribute(p, i)) > 0.1,
    ),
  );
});
test("batch edit and serialize", () => {
  let scene = apply(
    [],
    [
      { op: "add", type: "Box", id: "block" },
      { op: "set", id: "block", values: { x: 2 } },
    ],
  );
  assert.equal(validate(JSON.parse(JSON.stringify(scene)))[0].x, 2);
});
